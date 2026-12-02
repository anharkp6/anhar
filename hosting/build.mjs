import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { githubPagesUrl, intakeOrigin, publicUrl } from "./config.mjs";

const root = new URL("../", import.meta.url);
const target = new URL("./public/", import.meta.url);
const worker = new URL("./worker/", import.meta.url);
const read = (name) => readFileSync(new URL(name, worker), "utf8");
const base = publicUrl();
mkdirSync(new URL("hubspot-cms-development/", target), { recursive: true });
mkdirSync(new URL("projects/", target), { recursive: true });

for (const entry of ["index.html", "hubspot-cms-development/index.html", "projects/index.html", "projects.js", "style.css", "motion.js", "navigation.js", "chat.js", "contact.js", "content.js", "sitemap.xml", "fonts", "images"]) {
  const source = new URL(entry, root);
  const output = new URL(entry, target);
  if (entry.endsWith(".html") || entry === "sitemap.xml" || entry === "content.js") {
    const body = readFileSync(source, "utf8").replaceAll(githubPagesUrl, base.href).replaceAll(intakeOrigin, "");
    writeFileSync(output, body);
  } else {
    cpSync(source, output, { recursive: true });
  }
}
writeFileSync(new URL("robots.txt", target), `User-agent: *\nAllow: /\nDisallow: /admin\n\nUser-agent: OAI-SearchBot\nAllow: /\nDisallow: /admin\n\nSitemap: ${base.href}sitemap.xml\n`);

const vars = [
  ["editorFields", JSON.parse(read("content-schema.json"))],
  ["editorCss", read("editor.css")],
  ["editorJs", read("editor-client.js")]
].map(([key, value]) => `const ${key} = ${JSON.stringify(value)};`).join("\n");
writeFileSync(new URL("runtime-worker.mjs", import.meta.url), [
  vars,
  read("editor.mjs"),
  read("index.mjs")
].join("\n"));
