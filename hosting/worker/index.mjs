const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function respond(result, status, origin) {
  const response = Response.json(result, {
    status,
    headers: { "Cache-Control": "no-store", "Vary": "Origin" }
  });
  return response;
}

const field = (data, name, limit) => (data.get(name) || "").trim().slice(0, limit);

async function inquiry(db, data, id) {
  const name = field(data, "name", 100);
  const email = field(data, "email", 160);
  const company = field(data, "company", 100);
  const service = field(data, "service", 100);
  const details = field(data, "details", 1500);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !service || !details || data.get("website")) return false;

  const view = data.get("view");
  await db.prepare(`INSERT INTO inquiries
    (id, received_at, name, email, company, service, details, source, medium, campaign, view_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`)
    .bind(id, new Date().toISOString(), name, email, company, service, details,
      field(data, "source", 100) || "Portfolio", field(data, "medium", 100),
      field(data, "campaign", 100), uuid.test(view || "") ? view : null).run();
  return true;
}

async function pageView(db, data, id, origin) {
  const session = data.get("session");
  if (!uuid.test(session || "")) return false;
  const seconds = Math.max(0, Math.min(1800, Math.floor(Number(data.get("seconds")) || 0)));
  await db.prepare(`INSERT INTO page_views (id, session, received_at, site, page, seconds)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET seconds = MAX(page_views.seconds, excluded.seconds)
    WHERE page_views.session = excluded.session`)
    .bind(id, session, new Date().toISOString(), new URL(origin).hostname, field(data, "page", 150), seconds).run();
  return true;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const path = new URL(request.url).pathname;
    if (path === "/admin/") return Response.redirect(new URL("/admin", request.url), 302);
    if (path === "/admin" || path.startsWith("/admin/") || path === "/content") {
      return handleEditor(request, env, path, origin);
    }
    if (path === "/" && request.method === "GET") return respond({ ok: true, service: "portfolio-intake" }, 200, origin);
    if (path !== "/collect" || request.method !== "POST") return respond({ ok: false }, 404, origin);
    if (origin !== env.publicUrl.origin) return respond({ ok: false }, 403, origin);
    if (!request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded")
        || Number(request.headers.get("Content-Length")) > 12000) return respond({ ok: false }, 400, origin);

    try {
      const body = await request.text();
      if (body.length > 12000) return respond({ ok: false }, 400, origin);
      const data = new URLSearchParams(body);
      const id = data.get("id");
      if (!uuid.test(id || "")) return respond({ ok: false }, 400, origin);
      const kind = data.get("kind");
      const saved = kind === "inquiry" ? await inquiry(env.DB, data, id)
        : kind === "view" && await pageView(env.DB, data, id, origin);
      return respond({ ok: Boolean(saved) }, saved ? 200 : 400, origin);
    } catch {
      return respond({ ok: false }, 503, origin);
    }
  }
};
