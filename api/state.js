import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { json, only } from "../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["GET"])) return;
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const [progress, errors, sims] = await Promise.all([
      sql`
        select to_char(date, 'YYYY-MM-DD') as date, blocks_done, minutes, notes, checkin,
               extract(epoch from updated_at) * 1000 as updated_ms
        from public.day_progress where user_id = ${user.user_id}
      `,
      sql`
        select client_id, to_char(date, 'YYYY-MM-DD') as date, discipline, question,
               chosen, answer, explanation, reason, note,
               extract(epoch from updated_at) * 1000 as updated_ms
        from public.wrong_answers where user_id = ${user.user_id}
      `,
      sql`
        select client_id, to_char(date, 'YYYY-MM-DD') as date, title, total, hits, seconds,
               extract(epoch from updated_at) * 1000 as updated_ms
        from public.study_sessions where user_id = ${user.user_id} and kind = 'simulado'
      `,
    ]);

    json(res, 200, {
      progress: progress.map((r) => ({ ...r, updated_ms: Number(r.updated_ms) })),
      errors: errors.map((r) => ({ ...r, updated_ms: Number(r.updated_ms) })),
      sims: sims.map((r) => ({ ...r, updated_ms: Number(r.updated_ms) })),
    });
  } catch (err) {
    console.error("state", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}
