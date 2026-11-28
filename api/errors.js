import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { body, isDate, json, only, sameOrigin, timestamp } from "../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["POST", "DELETE"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    if (req.method === "DELETE") {
      const clientId = String(req.query?.client_id || "").slice(0, 100);
      if (!clientId) return json(res, 400, { error: "client_id" });
      await sql`delete from public.wrong_answers where user_id = ${user.user_id} and client_id = ${clientId}`;
      return json(res, 200, { ok: true });
    }

    const input = body(req);
    const clientId = String(input.client_id || "").slice(0, 100);
    const date = input.date;
    const discipline = String(input.discipline || "").slice(0, 120);
    const question = String(input.question || "").slice(0, 500);
    if (!clientId || !isDate(date) || !discipline || !question) return json(res, 400, { error: "payload" });

    const reason = typeof input.reason === "string" ? input.reason.slice(0, 120) : null;
    const note = typeof input.note === "string" ? input.note.slice(0, 4000) : null;
    const updated = timestamp(input.updated_at);
    const chosen = Number.isInteger(input.chosen) ? input.chosen : null;
    const answer = Number.isInteger(input.answer) ? input.answer : null;

    await sql`
      insert into public.wrong_answers
        (user_id, client_id, date, discipline, question, chosen, answer, explanation, reason, note, updated_at)
      values
        (${user.user_id}, ${clientId}, ${date}, ${discipline}, ${question}, ${chosen}, ${answer}, ${note}, ${reason}, ${note}, ${updated})
      on conflict (user_id, client_id) do update
        set date = excluded.date, discipline = excluded.discipline, question = excluded.question,
            chosen = excluded.chosen, answer = excluded.answer, explanation = excluded.explanation,
            reason = excluded.reason, note = excluded.note, updated_at = excluded.updated_at
      where excluded.updated_at > wrong_answers.updated_at
    `;
    json(res, 200, { ok: true });
  } catch (err) {
    console.error("errors", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}
