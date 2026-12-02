import { createServer } from "node:http";
import { scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, createReadStream, statSync } from "node:fs";
import { dirname, extname, isAbsolute, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { publicUrl } from "./config.mjs";
import worker from "./runtime-worker.mjs";

const base = publicUrl();
const root = fileURLToPath(new URL("./public/", import.meta.url));
const sitemap = readFileSync(resolve(root, "sitemap.xml"), "utf8");
if (!sitemap.includes(`<loc>${base.href}</loc>`)) throw Error("Run npm run build with the same PUBLIC_SITE_URL.");
const dbPath = process.env.PORTFOLIO_DB_PATH || fileURLToPath(new URL("./data/portfolio.sqlite", import.meta.url));
if (!isAbsolute(dbPath) || resolve(dbPath).startsWith(root)) throw Error("PORTFOLIO_DB_PATH must be absolute and outside the public directory.");
if (base.protocol === "https:" && !process.env.PORTFOLIO_DB_PATH) throw Error("Set PORTFOLIO_DB_PATH to persistent storage.");
mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
const sqlite = new DatabaseSync(dbPath);
sqlite.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
const migrationDirectory = new URL("./migrations/", import.meta.url);
for (const file of readdirSync(migrationDirectory).filter((name) => name.endsWith(".sql")).sort()) {
  sqlite.exec(readFileSync(new URL(file, migrationDirectory), "utf8"));
}
const DB = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    return {
      first: () => statement.get(),
      bind: (...args) => ({ run: () => ({ meta: { changes: Number(statement.run(...args).changes) } }) })
    };
  }
};

const passwordHash = process.env.ADMIN_PASSWORD_HASH || "";
if (passwordHash && !/^[a-f0-9]{32}:[a-f0-9]{64}$/i.test(passwordHash)) {
  throw Error("ADMIN_PASSWORD_HASH must be generated with npm run --silent password:hash.");
}
const [salt, digest] = passwordHash.split(":").map((value) => Buffer.from(value, "hex"));
const adminName = process.env.ADMIN_USERNAME || "anhar";
let failed = 0;
let retryAt = 0;

function authorize(req) {
  if (!passwordHash) return 503;
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Basic ") || auth.length > 1200) return 401;
  if (Date.now() >= retryAt) {
    retryAt = Date.now() + 30000;
    failed = 0;
  }
  if (failed >= 30) return 429;
  const pair = Buffer.from(auth.slice(6), "base64").toString("utf8");
  const separator = pair.indexOf(":");
  const name = pair.slice(0, separator);
  const pass = pair.slice(separator + 1);
  if (separator >= 0 && name === adminName && pass.length <= 200 &&
      timingSafeEqual(scryptSync(pass, salt, 32), digest)) return 200;
  failed++;
  return 401;
}

const mime = new Map([
  [".html", "text/html; charset=utf-8"], [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"], [".txt", "text/plain; charset=utf-8"],
  [".xml", "application/xml; charset=utf-8"], [".svg", "image/svg+xml"],
  [".png", "image/png"], [".webp", "image/webp"], [".jpg", "image/jpeg"], [".woff2", "font/woff2"]
]);

function reply(res, status, content, headers = {}) {
  res.writeHead(status, { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers });
  res.end(content);
}

function csvValue(value) {
  let text = String(value ?? "");
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

function exportLeads(res) {
  const fields = ["id", "received_at", "name", "email", "company", "service", "details", "source", "medium", "campaign"];
  const rows = sqlite.prepare(`SELECT ${fields.join(", ")} FROM inquiries ORDER BY received_at DESC`).all();
  const csv = [fields, ...rows.map((row) => fields.map((field) => row[field]))]
    .map((row) => row.map(csvValue).join(",")).join("\r\n");
  reply(res, 200, csv, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="portfolio-leads.csv"'
  });
}

function trafficReport(res) {
  const result = sqlite.prepare(`WITH sessions AS (
    SELECT session, COUNT(*) AS views, SUM(seconds) AS visible_seconds,
      MAX(EXISTS(SELECT 1 FROM inquiries WHERE view_id = page_views.id)) AS converted
    FROM page_views GROUP BY session
  )
  SELECT COALESCE(SUM(views),0) AS pageViews, COUNT(*) AS sessions,
    COALESCE(ROUND(AVG(visible_seconds),1),0) AS averageVisibleSeconds,
    COALESCE(AVG(views = 1 AND visible_seconds < 10 AND converted = 0),0) AS bounceRate,
    COALESCE(SUM(converted),0) AS sessionsWithInquiry
  FROM sessions`).get();
  reply(res, 200, JSON.stringify({ ...result, coverage: "Opt-in traffic", bounceRateUnit: "fraction" }, null, 2), {
    "Content-Type": "application/json; charset=utf-8"
  });
}

async function apiRequest(req, res, url, editorAuthorized) {
  let body;
  if (req.method === "POST") {
    const limit = url.pathname === "/collect" ? 12000 : 400000;
    const chunks = [];
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > limit) {
        reply(res, 413, "Request too large");
        req.resume();
        return;
      }
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks);
  }
  const headers = new Headers();
  for (const name of ["origin", "content-type", "content-length"]) {
    if (typeof req.headers[name] === "string") headers.set(name, req.headers[name]);
  }
  const response = await worker.fetch(new Request(url, { method: req.method, headers, body }), {
    DB,
    editorAuthorized,
    publicUrl: base
  });
  const output = {...Object.fromEntries(response.headers), "X-Content-Type-Options": "nosniff"};
  if (editorAuthorized) output["X-Robots-Tag"] = "noindex, nofollow";
  res.writeHead(response.status, output);
  res.end(Buffer.from(await response.arrayBuffer()));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, base);
    if (url.origin !== base.origin) return reply(res, 400, "Invalid request URL");
    const path = url.pathname;
    const editing = path === "/admin" || path.startsWith("/admin/");
    if (editing) {
      const status = authorize(req);
      if (status !== 200) {
        const headers = { "X-Robots-Tag": "noindex, nofollow" };
        if (status === 401) headers["WWW-Authenticate"] = 'Basic realm="Portfolio editor", charset="UTF-8"';
        if (status === 429) headers["Retry-After"] = "30";
        return reply(res, status, status === 503 ? "Portfolio editor has not been configured." : "Portfolio editor access required.", headers);
      }
      if (path === "/admin/leads.csv" && req.method === "GET") return exportLeads(res);
      if (path === "/admin/traffic.json" && req.method === "GET") return trafficReport(res);
    }
    if (editing || path === "/content" || path === "/collect") {
      return await apiRequest(req, res, url, editing);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return reply(res, 405, "Method not allowed");
    if (path === "/index.html") return reply(res, 301, "", { Location: "/" });
    if (["/hubspot-cms-development", "/hubspot-cms-development/index.html"].includes(path)) {
      return reply(res, 301, "", { Location: "/hubspot-cms-development/" + url.search });
    }
    if (["/projects", "/projects/index.html"].includes(path)) {
      return reply(res, 301, "", { Location: "/projects/" + url.search });
    }
    const filename = path.endsWith("/") ? decodeURIComponent(path.slice(1)) + "index.html" : decodeURIComponent(path.slice(1));
    const file = resolve(root, filename);
    const type = mime.get(extname(file));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || !type ||
        !statSync(file, { throwIfNoEntry: false })?.isFile()) return reply(res, 404, "Not found");
    const stat = statSync(file);
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": stat.size,
      "Cache-Control": /\.(html|xml|txt)$/.test(file) ? "no-cache" : "public, max-age=3600",
      "X-Content-Type-Options": "nosniff"
    });
    if (req.method === "HEAD") return res.end();
    const stream = createReadStream(file);
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } catch {
    if (!res.headersSent) reply(res, 500, "Request could not be completed.");
    else res.destroy();
  }
});
server.listen(Number(process.env.PORT || 3000), "0.0.0.0");
