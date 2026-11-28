import { sql } from "../../lib/db.js";
import {
  clearAttempts,
  createSession,
  normalizeEmail,
  recordAttempt,
  setSessionCookie,
  tooMany,
  verifyPassword,
} from "../../lib/auth.js";
import { body, ip, json, only, sameOrigin } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });

  const input = body(req);
  const email = normalizeEmail(input.email);
  const password = String(input.password || "");
  const address = ip(req);

  if (!email || !password) return json(res, 400, { error: "credenciais" });

  try {
    if (await tooMany(email, address)) {
      return json(res, 429, { error: "muitas_tentativas", message: "Muitas tentativas. Tente de novo em 15 minutos." }, { "Retry-After": "900" });
    }

    const rows = await sql`
      select id, email, password_hash from public.users where lower(email) = lower(${email}) limit 1
    `;
    const user = rows[0];
    const ok = user ? await verifyPassword(password, user.password_hash) : false;
    if (!ok) {
      await recordAttempt(email, address);
      return json(res, 401, { error: "credenciais", message: "E-mail ou senha incorretos." });
    }

    await clearAttempts(email, address);
    const token = await createSession(user.id);
    setSessionCookie(res, token);
    json(res, 200, { ok: true, email: user.email });
  } catch (err) {
    console.error("login", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}
