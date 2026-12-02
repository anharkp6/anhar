const fieldMap = new Map(editorFields.map((field) => [field.key, field]));

function isEditor(env) {
  return env.editorAuthorized;
}

function editorHtml(body, status = 200) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Portfolio editor</title><link rel="stylesheet" href="/admin/style.css"><body>${body}</body></html>`, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

async function loadPortfolioContent(db) {
  const row = await db.prepare("SELECT revision, values_json FROM portfolio_content WHERE id = 1").first();
  return row ? { revision: row.revision, values: JSON.parse(row.values_json) } : { revision: "initial", values: {} };
}

function validContentValue(field, value, publicSite) {
  if (typeof value !== "string") return false;
  if (field.kind === "text" || field.kind === "alt") return value.length <= 2400;
  if (!value || value.length > 1600 || /[\u0000-\u0020\\]/.test(value)) return false;
  try {
    const url = new URL(value, publicSite);
    if (url.username || url.password || value.startsWith("//")) return false;
    if (field.kind === "image") return url.protocol === "https:";
    return ["https:", "mailto:", "tel:"].includes(url.protocol);
  } catch {
    return false;
  }
}

async function handleEditor(request, env, path, origin) {
  if (path === "/content" && request.method === "GET") {
    try {
      const { values } = await loadPortfolioContent(env.DB);
      return respond({ values }, 200, origin);
    } catch {
      return respond({ ok: false }, 503, origin);
    }
  }
  if (path === "/admin/style.css" && request.method === "GET") {
    return new Response(editorCss, { headers: { "Content-Type": "text/css; charset=utf-8", "X-Content-Type-Options": "nosniff" } });
  }
  if (path === "/admin" && request.method === "GET") {
    if (!isEditor(env)) return respond({ ok: false }, 403);
    return editorHtml(`<main><header><div><h1>Portfolio editor</h1><p>Edit the content shown on your public portfolio.</p></div><a href="${env.publicUrl.href}" target="_blank" rel="noopener">View portfolio</a> · <a href="/admin/leads.csv">Export leads</a> · <a href="/admin/traffic.json">Traffic report</a></header><form id="editor">
<label for="section">Section</label><select id="section" disabled></select><div id="fields"></div>
<div class="publish"><button type="submit" disabled>Save and publish</button><p role="status" id="save-status">Loading content…</p></div>
</form></main><script src="/admin/app.js" defer></script>`);
  }
  if (path === "/admin/app.js") {
    if (!isEditor(env)) return respond({ ok: false }, 403);
    if (request.method !== "GET") return respond({ ok: false }, 405);
    return new Response(editorJs, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  if (path !== "/admin/content") return respond({ ok: false }, 404);
  if (!isEditor(env)) return respond({ ok: false }, 403);
  try {
    if (request.method === "GET") {
      return respond({ fields: editorFields, ...await loadPortfolioContent(env.DB) }, 200);
    }
    if (request.method !== "POST") return respond({ ok: false }, 405);
    if (origin !== env.publicUrl.origin || !request.headers.get("Content-Type")?.startsWith("application/json")) {
      return respond({ ok: false }, 403);
    }
    if (Number(request.headers.get("Content-Length")) > 400000) return respond({ ok: false }, 413);
    const raw = await request.text();
    if (raw.length > 400000) return respond({ ok: false }, 413);
    let data;
    try { data = JSON.parse(raw); } catch { return respond({ ok: false }, 400); }
    if (!data || typeof data.revision !== "string" || !data.values || typeof data.values !== "object" || Array.isArray(data.values)) {
      return respond({ ok: false }, 400);
    }
    const changes = Object.create(null);
    for (const [key, value] of Object.entries(data.values)) {
      const field = fieldMap.get(key);
      if (!field || !validContentValue(field, value, env.publicUrl.href)) return respond({ ok: false, error: "Check the highlighted section’s text or URLs." }, 400);
      if (value !== field.value) changes[key] = value;
    }
    const revision = crypto.randomUUID();
    const json = JSON.stringify(changes);
    const write = data.revision === "initial"
      ? env.DB.prepare("INSERT INTO portfolio_content (id, revision, values_json) VALUES (1, ?, ?) ON CONFLICT(id) DO NOTHING").bind(revision, json)
      : env.DB.prepare("UPDATE portfolio_content SET revision = ?, values_json = ? WHERE id = 1 AND revision = ?").bind(revision, json, data.revision);
    const updated = await write.run();
    if (updated.meta.changes !== 1) return respond({ ok: false, error: "Content changed in another tab. Reload before saving." }, 409);
    return respond({ ok: true, revision, values: changes }, 200);
  } catch {
    return respond({ ok: false, error: "Content could not be saved or loaded." }, 503);
  }
}
