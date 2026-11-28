import { sql } from "../../lib/db.js";
import {
  createSession,
  hashPassword,
  normalizeEmail,
  passwordProblem,
  setSessionCookie,
  validEmail,
} from "../../lib/auth.js";
import { body, json, only, sameOrigin } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });

  const input = body(req);
  const setupToken = String(req.headers["x-setup-token"] || input.setup_token || "");
  if (!process.env.SETUP_TOKEN || setupToken !== process.env.SETUP_TOKEN) {
    return json(res, 403, { error: "setup_fechado", message: "A criação da conta é feita no primeiro acesso assistido." });
  }
  const email = normalizeEmail(input.email);
  const password = String(input.password || "");

  if (!validEmail(email)) return json(res, 400, { error: "email_invalido" });
  const problem = passwordProblem(password);
  if (problem) return json(res, 400, { error: "senha_fraca", message: problem });

  try {
    const hash = await hashPassword(password);
    const rows = await sql`
      insert into public.users (email, password_hash)
      select ${email}, ${hash}
      where not exists (select 1 from public.users)
      returning id, email
    `;
    if (!rows.length) return json(res, 409, { error: "ja_configurado" });

    const token = await createSession(rows[0].id);
    setSessionCookie(res, token);
    json(res, 201, { ok: true, email: rows[0].email });
  } catch (err) {
    console.error("setup", err.message);
    json(res, 500, { error: "setup_failed" });
  }
}
