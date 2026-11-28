import { neon } from "@neondatabase/serverless";

const COOKIE = "prumo_session";
const PUBLIC = new Set([
  "/login.html",
  "/setup.html",
  "/theme.js",
  "/robots.txt",
  "/favicon.ico",
  "/api/auth/status",
  "/api/auth/setup",
  "/api/auth/login",
  "/api/auth/logout",
]);

const encoder = new TextEncoder();
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function cookieToken(request) {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === COOKIE) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return "";
}

function isHtml(request) {
  return (request.headers.get("accept") || "").includes("text/html");
}

function withHeaders(response) {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function next() {
  return new Response(null, {
    headers: {
      "x-middleware-next": "1",
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-store",
    },
  });
}

function redirect(request, path) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL(path, request.url).toString(),
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-store",
    },
  });
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico).*)"],
};

export default async function middleware(request) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/login" || path === "/setup") {
    return redirect(request, `/${path.slice(1)}.html`);
  }

  if (PUBLIC.has(path)) return next();

  if (path.startsWith("/lib/") || path.startsWith("/db/") || path === "/package.json" ||
      path === "/package-lock.json" || path === "/middleware.js" || path === "/vercel.json") {
    return withHeaders(new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
  }

  const token = cookieToken(request);
  let valid = false;

  try {
    if (token && process.env.DATABASE_URL) {
      const sql = neon(process.env.DATABASE_URL);
      const hash = await sha256(token);
      const rows = await sql`
        select 1 from public.sessions where token_hash = ${hash} and expires_at > now() limit 1
      `;
      valid = rows.length > 0;
    }
  } catch (err) {
    console.error("middleware_db", err.message);
    if (isHtml(request)) {
      return withHeaders(new Response("Prumo temporariamente indisponível. Tente de novo em instantes.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
    }
    return withHeaders(Response.json({ error: "database_unavailable" }, { status: 503 }));
  }

  if (path.startsWith("/api/")) return next();

  if (!valid) {
    if (isHtml(request)) {
      let login = "/login";
      if (path !== "/") login += "?next=" + encodeURIComponent(path);
      return redirect(request, login);
    }
    return withHeaders(Response.json({ error: "unauthorized" }, { status: 401 }));
  }

  return next();
}
