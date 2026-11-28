import { sql } from "../../lib/db.js";
import { clearSessionCookie, currentUser, sha256, cookies, COOKIE } from "../../lib/auth.js";
import { json, only, sameOrigin } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });

  try {
    const raw = cookies(req)[COOKIE];
    if (raw) {
      const hash = await sha256(raw);
      await sql`delete from public.sessions where token_hash = ${hash}`;
    }
    clearSessionCookie(res);
    res.statusCode = 204;
    res.end();
  } catch (err) {
    console.error("logout", err.message);
    clearSessionCookie(res);
    res.statusCode = 204;
    res.end();
  }
}
