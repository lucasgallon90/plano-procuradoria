import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { json, only } from "../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["GET"])) return;
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const [progress, errors, sims] = await Promise.all([
      sql`select to_char(date, 'YYYY-MM-DD') as date, blocks_done, minutes, notes, checkin, updated_at from public.day_progress where user_id = ${user.user_id} order by date`,
      sql`select client_id, to_char(date, 'YYYY-MM-DD') as date, discipline, question, reason, note, updated_at from public.wrong_answers where user_id = ${user.user_id} order by date`,
      sql`select client_id, to_char(date, 'YYYY-MM-DD') as date, title, total, hits, seconds, updated_at from public.study_sessions where user_id = ${user.user_id} order by date`,
    ]);

    const payload = {
      format: "prumo-export-v1",
      exported_at: new Date().toISOString(),
      user: { email: user.email },
      day_progress: progress,
      wrong_answers: errors,
      study_sessions: sims,
    };

    json(res, 200, payload, {
      "Content-Disposition": 'attachment; filename="prumo-dados.json"',
    });
  } catch (err) {
    console.error("export", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}
