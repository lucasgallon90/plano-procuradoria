import { sql } from "../lib/db.js";
import { clearSessionCookie, hashPassword, passwordProblem, requireUser } from "../lib/auth.js";
import { body, json, only, sameOrigin } from "../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["DELETE", "PUT"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const user = await requireUser(req, res);
  if (!user) return;

  if (req.method === "PUT") {
    const input = body(req);
    const problem = passwordProblem(input.password);
    if (problem) return json(res, 400, { error: "senha_fraca", message: problem });
    try {
      const hash = await hashPassword(String(input.password));
      await sql`update public.users set password_hash = ${hash}, updated_at = now() where id = ${user.user_id}`;
      return json(res, 200, { ok: true });
    } catch (err) {
      console.error("password", err.message);
      return json(res, 503, { error: "database_unavailable" });
    }
  }

  if (body(req).confirm !== "APAGAR") {
    return json(res, 400, { error: "confirmacao", message: 'Envie {"confirm":"APAGAR"} para apagar a conta.' });
  }

  try {
    await sql`delete from public.users where id = ${user.user_id}`;
    clearSessionCookie(res);
    json(res, 200, { ok: true });
  } catch (err) {
    console.error("account", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}
