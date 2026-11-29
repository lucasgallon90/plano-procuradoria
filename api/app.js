import { timingSafeEqual } from "node:crypto";
import pg from "pg";
import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { body, isDate, json, only, sameOrigin, timestamp } from "../lib/http.js";

const arr = (v) => (Array.isArray(v) ? v : typeof v === "string" ? JSON.parse(v) : []);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

function actionOf(req) {
  const a = req.query?.action;
  return String(Array.isArray(a) ? a[0] : a || "");
}

function importAllowed(req) {
  const expected = process.env.IMPORT_TOKEN;
  if (!expected) return { ok: false, status: 503 };
  const header = req.headers["x-import-token"] || String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(String(header));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, status: 401 };
  return { ok: true };
}

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function cleanText(value) {
  return String(value || "").split(/"\s*data-/)[0].trim();
}

async function resolveConcurso(req, res, user) {
  const input = (() => { try { return body(req); } catch { return {}; } })();
  const slug = String(req.query?.concurso || input.concurso || "").trim();
  if (slug) {
    const rows = await sql`
      select c.id, c.slug, c.name, c.status
      from public.concursos c
      join public.user_concursos uc on uc.concurso_id = c.id and uc.user_id = ${user.user_id}
      where c.slug = ${slug}
      limit 1
    `;
    if (!rows.length) { json(res, 403, { error: "concurso_sem_vinculo" }); return null; }
    return rows[0];
  }
  const rows = await sql`
    select c.id, c.slug, c.name, c.status
    from public.users u join public.concursos c on c.id = u.concurso_id
    where u.id = ${user.user_id}
    limit 1
  `;
  if (!rows.length) { json(res, 403, { error: "concurso_nao_definido" }); return null; }
  return rows[0];
}

function sessionClientId(conc, kind, date) {
  return conc.slug === "caxias-procuradoria-2027" ? kind + "-" + date : kind + "-" + conc.slug + "-" + date;
}

async function getState(req, res, user) {
  if (!only(req, res, ["GET"])) return;
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  try {
    const [progress, errors, sims, lessons, lessonDays, concursos, me] = await Promise.all([
      sql`
        select to_char(date, 'YYYY-MM-DD') as date, blocks_done, minutes, notes, checkin,
               extract(epoch from updated_at) * 1000 as updated_ms
        from public.day_progress where user_id = ${user.user_id} and concurso_id = ${conc.id}
      `,
      sql`
        select client_id, to_char(date, 'YYYY-MM-DD') as date, discipline, question,
               chosen, answer, explanation, reason, note,
               extract(epoch from updated_at) * 1000 as updated_ms
        from public.wrong_answers where user_id = ${user.user_id} and concurso_id = ${conc.id}
      `,
      sql`
        select client_id, to_char(date, 'YYYY-MM-DD') as date, title, total, hits, seconds,
               extract(epoch from updated_at) * 1000 as updated_ms
        from public.study_sessions
        where user_id = ${user.user_id} and concurso_id = ${conc.id} and kind = 'simulado'
      `,
      sql`
        select to_char(date, 'YYYY-MM-DD') as date, hits, total, seconds, title,
               extract(epoch from updated_at) * 1000 as updated_ms
        from public.study_sessions
        where user_id = ${user.user_id} and concurso_id = ${conc.id} and kind = 'lesson'
      `,
      sql`
        select to_char(date, 'YYYY-MM-DD') as date, sections_read,
               completed_at is not null as completed,
               extract(epoch from updated_at) * 1000 as updated_ms
        from public.lesson_progress where user_id = ${user.user_id} and concurso_id = ${conc.id}
      `,
      sql`
        select c.slug, c.name, c.orgao, c.banca, to_char(c.exam_date, 'YYYY-MM-DD') as exam_date, c.status
        from public.concursos c join public.user_concursos uc on uc.concurso_id = c.id
        where uc.user_id = ${user.user_id}
        order by c.exam_date nulls last, c.slug
      `,
      sql`select role from public.users where id = ${user.user_id} limit 1`,
    ]);
    json(res, 200, {
      progress: progress.map((r) => ({ ...r, updated_ms: Number(r.updated_ms) })),
      errors: errors.map((r) => ({ ...r, updated_ms: Number(r.updated_ms) })),
      sims: sims.map((r) => ({ ...r, updated_ms: Number(r.updated_ms) })),
      lessons: lessons.map((r) => ({ ...r, updated_ms: Number(r.updated_ms) })),
      lessonDays: lessonDays.map((r) => ({ ...r, updated_ms: Number(r.updated_ms) })),
      concurso: { slug: conc.slug, name: conc.name, status: conc.status },
      concursos,
      admin: me[0]?.role === "admin",
    });
  } catch (err) {
    console.error("state", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function postProgress(req, res, user) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  const input = body(req);
  const done = obj(input.blocks_done);
  if (!isDate(input.date) || !input.blocks_done || Array.isArray(input.blocks_done)) return json(res, 400, { error: "payload" });
  const filtered = {};
  for (const [k, v] of Object.entries(done)) {
    if (v === true && /^\d{4}-\d{2}-\d{2}#\d+$/.test(k) && k.length < 80) filtered[k] = true;
  }
  const minutes = Math.max(0, Math.min(10000, parseInt(input.minutes, 10) || 0));
  const notes = typeof input.notes === "string" ? input.notes.slice(0, 20000) : "";
  const checkin = input.checkin === true;
  const updated = timestamp(input.updated_at);
  try {
    await sql`
      insert into public.day_progress (user_id, concurso_id, date, blocks_done, minutes, notes, checkin, updated_at)
      values (${user.user_id}, ${conc.id}, ${input.date}, ${JSON.stringify(filtered)}::jsonb, ${minutes}, ${notes}, ${checkin}, ${updated})
      on conflict (user_id, concurso_id, date) do update
        set blocks_done = excluded.blocks_done, minutes = excluded.minutes, notes = excluded.notes,
            checkin = excluded.checkin, updated_at = excluded.updated_at
      where excluded.updated_at > public.day_progress.updated_at
    `;
    json(res, 200, { ok: true });
  } catch (err) {
    console.error("progress", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function handleErrors(req, res, user) {
  if (!only(req, res, ["POST", "DELETE"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  try {
    if (req.method === "DELETE") {
      const clientId = String(req.query?.client_id || "").slice(0, 100);
      if (!clientId) return json(res, 400, { error: "client_id" });
      await sql`delete from public.wrong_answers where user_id = ${user.user_id} and concurso_id = ${conc.id} and client_id = ${clientId}`;
      return json(res, 200, { ok: true });
    }
    const input = body(req);
    const clientId = String(input.client_id || "").slice(0, 100);
    const discipline = String(input.discipline || "").slice(0, 120);
    const question = String(input.question || "").slice(0, 500);
    if (!clientId || !isDate(input.date) || !discipline || !question) return json(res, 400, { error: "payload" });
    const reason = typeof input.reason === "string" ? input.reason.slice(0, 120) : null;
    const note = typeof input.note === "string" ? input.note.slice(0, 4000) : null;
    const updated = timestamp(input.updated_at);
    const chosen = Number.isInteger(input.chosen) ? input.chosen : null;
    const answer = Number.isInteger(input.answer) ? input.answer : null;
    await sql`
      insert into public.wrong_answers
        (user_id, concurso_id, client_id, date, discipline, question, chosen, answer, explanation, reason, note, updated_at)
      values
        (${user.user_id}, ${conc.id}, ${clientId}, ${input.date}, ${discipline}, ${question}, ${chosen}, ${answer}, ${note}, ${reason}, ${note}, ${updated})
      on conflict (user_id, client_id) do update
        set date = excluded.date, discipline = excluded.discipline, question = excluded.question,
            chosen = excluded.chosen, answer = excluded.answer, explanation = excluded.explanation,
            reason = excluded.reason, note = excluded.note, updated_at = excluded.updated_at
      where excluded.updated_at > public.wrong_answers.updated_at
    `;
    json(res, 200, { ok: true });
  } catch (err) {
    console.error("errors", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function postSim(req, res, user) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  const input = body(req);
  if (!isDate(input.date)) return json(res, 400, { error: "date" });
  const total = Math.max(1, Math.min(100, parseInt(input.total, 10) || 50));
  const hits = Math.max(0, Math.min(total, parseInt(input.hits, 10) || 0));
  const seconds = Math.max(0, Math.min(86400, parseInt(input.seconds, 10) || 0));
  const updated = timestamp(input.updated_at);
  try {
    await sql`
      insert into public.study_sessions (user_id, concurso_id, client_id, date, kind, title, total, hits, seconds, updated_at)
      values (${user.user_id}, ${conc.id}, ${sessionClientId(conc, "sim", input.date)}, ${input.date}, 'simulado', 'Simulado', ${total}, ${hits}, ${seconds}, ${updated})
      on conflict (user_id, client_id) do update
        set total = excluded.total, hits = excluded.hits, seconds = excluded.seconds, updated_at = excluded.updated_at
      where excluded.updated_at > public.study_sessions.updated_at
    `;
    json(res, 200, { ok: true });
  } catch (err) {
    console.error("sims", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function getExport(req, res, user) {
  if (!only(req, res, ["GET"])) return;
  try {
    const [progress, errors, sims, lessons, attempts, lessonDays] = await Promise.all([
      sql`select to_char(date, 'YYYY-MM-DD') as date, blocks_done, minutes, notes, checkin, updated_at from public.day_progress where user_id = ${user.user_id} order by date`,
      sql`select client_id, to_char(date, 'YYYY-MM-DD') as date, discipline, question, reason, note, updated_at from public.wrong_answers where user_id = ${user.user_id} order by date`,
      sql`select client_id, to_char(date, 'YYYY-MM-DD') as date, kind, title, total, hits, seconds, updated_at from public.study_sessions where user_id = ${user.user_id} order by date`,
      sql`select to_char(l.date, 'YYYY-MM-DD') as date, l.module_slug, l.title, l.discipline from public.lessons l order by l.date, l.module_slug`,
      sql`
        select to_char(q.date, 'YYYY-MM-DD') as date, q.number, q.discipline, a.attempts, a.last_choice,
               a.last_correct, a.history, a.updated_at
        from public.question_attempts a join public.lesson_questions q on q.id = a.question_id
        where a.user_id = ${user.user_id} order by q.date, q.number
      `,
      sql`select to_char(date, 'YYYY-MM-DD') as date, sections_read, completed_at, updated_at from public.lesson_progress where user_id = ${user.user_id} order by date`,
    ]);
    json(res, 200, {
      format: "prumo-export-v1",
      exported_at: new Date().toISOString(),
      user: { email: user.email },
      day_progress: progress,
      wrong_answers: errors,
      study_sessions: sims,
      lessons,
      question_attempts: attempts,
      lesson_progress: lessonDays,
    }, { "Content-Disposition": 'attachment; filename="prumo-dados.json"' });
  } catch (err) {
    console.error("export", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function handleAccount(req, res, user) {
  if (!only(req, res, ["DELETE", "PUT"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  if (req.method === "PUT") {
    const input = body(req);
    const problem = (await import("../lib/auth.js")).passwordProblem(input.password);
    if (problem) return json(res, 400, { error: "senha_fraca", message: problem });
    try {
      const { hashPassword } = await import("../lib/auth.js");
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
    const { clearSessionCookie } = await import("../lib/auth.js");
    clearSessionCookie(res);
    json(res, 200, { ok: true });
  } catch (err) {
    console.error("account", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function getLesson(req, res, user) {
  if (!only(req, res, ["GET"])) return;
  const date = String(req.query?.date || "");
  if (!isDate(date)) return json(res, 400, { error: "date" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;

  try {
    const [lessons, sections, questions, progress, session] = await Promise.all([
      sql`select id, module_slug, title, discipline, jurisprudence from public.lessons where date = ${date} and concurso_id = ${conc.id} order by position, module_slug`,
      sql`
        select s.id, s.lesson_id, s.position, s.heading, s.body, s.example, s.law, s.trap
        from public.lesson_sections s join public.lessons l on l.id = s.lesson_id
        where l.date = ${date} and l.concurso_id = ${conc.id} and s.active = true
        order by l.position, s.position
      `,
      sql`
        select q.id, q.number, q.discipline, q.stem, q.alternatives, q.answer_index, q.explanation, q.law,
               a.last_choice, a.last_correct, a.attempts
        from public.lesson_questions q
        left join public.question_attempts a on a.question_id = q.id and a.user_id = ${user.user_id}
        where q.date = ${date} and q.concurso_id = ${conc.id} and q.active = true
        order by q.number
      `,
      sql`select sections_read, completed_at from public.lesson_progress where user_id = ${user.user_id} and concurso_id = ${conc.id} and date = ${date}`,
      sql`select hits, total, seconds from public.study_sessions where user_id = ${user.user_id} and client_id = ${sessionClientId(conc, "lesson", date)}`,
    ]);

    const modules = lessons.map((l) => ({
      id: l.id,
      slug: l.module_slug,
      title: l.title,
      discipline: l.discipline,
      jurisprudence: arr(l.jurisprudence),
      sections: sections.filter((s) => s.lesson_id === l.id).map((s) => ({
        id: s.id, position: s.position, heading: s.heading, body: s.body,
        example: s.example || "", law: s.law || "", trap: s.trap || "",
      })),
    }));

    const qs = questions.map((q) => {
      const answered = q.last_choice !== null && q.last_choice !== undefined;
      const out = {
        id: q.id, number: q.number, discipline: q.discipline, stem: q.stem,
        alternatives: arr(q.alternatives), answered,
      };
      if (answered) {
        out.attempt = { choice: q.last_choice, correct: q.last_correct, attempts: q.attempts };
        out.answer_index = q.answer_index;
        out.explanation = q.explanation;
        out.law = q.law || "";
      }
      return out;
    });

    json(res, 200, {
      date,
      prepared: modules.length > 0 && qs.length > 0,
      modules,
      questions: qs,
      progress: progress[0] || null,
      session: session[0] || null,
    });
  } catch (err) {
    console.error("lesson_get", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function postLessonProgress(req, res, user) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  const input = body(req);
  if (!isDate(input.date) || !input.section_id) return json(res, 400, { error: "payload" });
  try {
    const section = await sql`
      select s.id from public.lesson_sections s join public.lessons l on l.id = s.lesson_id
      where s.id = ${input.section_id} and l.date = ${input.date} and l.concurso_id = ${conc.id} and s.active = true
    `;
    if (!section.length) return json(res, 404, { error: "section" });

    const current = await sql`select sections_read from public.lesson_progress where user_id = ${user.user_id} and concurso_id = ${conc.id} and date = ${input.date}`;
    const read = obj(current[0]?.sections_read);
    if (input.read === true) read[input.section_id] = true; else delete read[input.section_id];

    await sql`
      insert into public.lesson_progress (user_id, concurso_id, date, sections_read, updated_at)
      values (${user.user_id}, ${conc.id}, ${input.date}, ${JSON.stringify(read)}::jsonb, now())
      on conflict (user_id, concurso_id, date) do update set sections_read = excluded.sections_read, updated_at = now()
    `;
    json(res, 200, { ok: true, sections_read: read });
  } catch (err) {
    console.error("lesson_progress", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function postAnswer(req, res, user) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  const input = body(req);
  const choice = parseInt(input.choice, 10);
  const seconds = Math.max(0, Math.min(86400, parseInt(input.seconds, 10) || 0));
  if (!input.question_id || choice < 0 || choice > 3) return json(res, 400, { error: "payload" });

  try {
    const rows = await sql`
      select id, to_char(date, 'YYYY-MM-DD') as date, discipline, stem, answer_index, explanation, law
      from public.lesson_questions where id = ${input.question_id} and concurso_id = ${conc.id} and active = true
    `;
    if (!rows.length) return json(res, 404, { error: "question" });
    const q = rows[0];
    const correct = choice === q.answer_index;
    const sid = sessionClientId(conc, "lesson", q.date);

    const existing = await sql`
      select attempts, history from public.question_attempts where user_id = ${user.user_id} and question_id = ${q.id}
    `;
    const history = arr(existing[0]?.history || []);
    history.push({ choice, correct, at: new Date().toISOString() });
    const attempts = (existing[0]?.attempts || 0) + 1;

    await sql`
      insert into public.question_attempts (user_id, concurso_id, question_id, attempts, last_choice, last_correct, history, updated_at)
      values (${user.user_id}, ${conc.id}, ${q.id}, ${attempts}, ${choice}, ${correct}, ${JSON.stringify(history)}::jsonb, now())
      on conflict (user_id, question_id) do update
        set attempts = excluded.attempts, last_choice = excluded.last_choice, last_correct = excluded.last_correct,
            history = excluded.history, updated_at = now()
    `;

    const totalRows = await sql`select count(*)::int as n from public.lesson_questions where date = ${q.date} and concurso_id = ${conc.id} and active = true`;
    const total = totalRows[0]?.n || 0;

    const sessionRows = await sql`
      insert into public.study_sessions (user_id, concurso_id, client_id, date, kind, title, total, hits, seconds, updated_at)
      values (${user.user_id}, ${conc.id}, ${sid}, ${q.date}, 'lesson', 'Aula', ${total}, 0, ${seconds}, now())
      on conflict (user_id, client_id) do update
        set total = excluded.total, seconds = greatest(public.study_sessions.seconds, excluded.seconds), updated_at = now()
      returning id
    `;
    const sessionId = sessionRows[0].id;

    const hitRows = await sql`
      select count(*)::int as n
      from public.question_attempts a join public.lesson_questions l on l.id = a.question_id
      where a.user_id = ${user.user_id} and l.date = ${q.date} and l.concurso_id = ${conc.id} and l.active = true and a.last_correct = true
    `;
    const hits = hitRows[0]?.n || 0;
    await sql`
      update public.study_sessions set hits = ${hits}, updated_at = now()
      where user_id = ${user.user_id} and client_id = ${sid}
    `;

    if (!correct) {
      await sql`
        insert into public.wrong_answers
          (user_id, client_id, session_id, date, discipline, question, chosen, answer, explanation, reason, note, updated_at)
        values
          (${user.user_id}, ${q.id}, ${sessionId}, ${q.date}, ${q.discipline}, ${q.stem}, ${choice}, ${q.answer_index}, ${q.explanation}, 'Questão da aula', ${q.law || ""}, now())
        on conflict (user_id, client_id) do update
          set chosen = excluded.chosen, answer = excluded.answer, explanation = excluded.explanation,
              note = excluded.note, updated_at = now()
      `;
    }

    const answeredRows = await sql`
      select count(*)::int as n
      from public.question_attempts a join public.lesson_questions l on l.id = a.question_id
      where a.user_id = ${user.user_id} and l.date = ${q.date} and l.concurso_id = ${conc.id} and l.active = true
    `;
    const answered = answeredRows[0]?.n || 0;
    const completed = total > 0 && answered >= total;

    if (completed) {
      await sql`
        insert into public.lesson_progress (user_id, concurso_id, date, completed_at, updated_at)
        values (${user.user_id}, ${conc.id}, ${q.date}, now(), now())
        on conflict (user_id, concurso_id, date) do update
          set completed_at = coalesce(public.lesson_progress.completed_at, now()), updated_at = now()
      `;
      await sql`
        insert into public.day_progress (user_id, concurso_id, date, blocks_done, minutes, notes, checkin, updated_at)
        values (${user.user_id}, ${conc.id}, ${q.date}, '{}'::jsonb, 0, '', true, now())
        on conflict (user_id, concurso_id, date) do update set checkin = true, updated_at = now()
      `;
    }

    json(res, 200, {
      correct, answer_index: q.answer_index, explanation: q.explanation, law: q.law || "",
      attempts, hits, total, answered, completed,
    });
  } catch (err) {
    console.error("answer", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function getSimulado(req, res, user) {
  if (!only(req, res, ["GET"])) return;
  const date = String(req.query?.date || "");
  if (!isDate(date)) return json(res, 400, { error: "date" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  try {
    const [rows, sessionRows] = await Promise.all([
      sql`
        select q.id, q.number, q.discipline, q.stem, q.alternatives, q.answer_index, q.explanation, q.law,
               a.last_choice, a.last_correct, a.attempts
        from public.lesson_questions q
        left join public.question_attempts a on a.question_id = q.id and a.user_id = ${user.user_id}
        where q.date = ${date} and q.concurso_id = ${conc.id} and q.active = true
        order by q.number
      `,
      sql`
        select hits, total, seconds, breakdown, finished_at
        from public.study_sessions
        where user_id = ${user.user_id} and client_id = ${sessionClientId(conc, "sim", date)}
      `,
    ]);
    const session = sessionRows[0] || null;
    const finished = Boolean(session && session.finished_at);
    const questions = rows.map((q) => {
      const choice = q.last_choice === null || q.last_choice === undefined ? null : q.last_choice;
      const out = {
        id: q.id, number: q.number, discipline: q.discipline, stem: q.stem,
        alternatives: arr(q.alternatives), choice, answered: choice !== null, attempts: q.attempts || 0,
      };
      if (finished) {
        out.answer_index = q.answer_index;
        out.explanation = q.explanation;
        out.law = q.law || "";
        out.correct = Boolean(q.last_correct);
      }
      return out;
    });
    json(res, 200, {
      date, prepared: questions.length > 0, finished, totalQuestions: questions.length,
      questions, session,
    });
  } catch (err) {
    console.error("simulado_get", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function postSimAnswer(req, res, user) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  const input = body(req);
  const choice = parseInt(input.choice, 10);
  if (!input.question_id || choice < 0 || choice > 3) return json(res, 400, { error: "payload" });
  try {
    const rows = await sql`
      select id, to_char(date, 'YYYY-MM-DD') as date, answer_index
      from public.lesson_questions where id = ${input.question_id} and concurso_id = ${conc.id} and active = true
    `;
    if (!rows.length) return json(res, 404, { error: "question" });
    const q = rows[0];
    const session = await sql`
      select finished_at from public.study_sessions
      where user_id = ${user.user_id} and client_id = ${sessionClientId(conc, "sim", q.date)}
    `;
    if (session[0] && session[0].finished_at) return json(res, 409, { error: "finalizado" });

    const existing = await sql`
      select attempts, history from public.question_attempts where user_id = ${user.user_id} and question_id = ${q.id}
    `;
    const history = arr(existing[0]?.history || []);
    const correct = choice === q.answer_index;
    history.push({ choice, correct, at: new Date().toISOString() });
    const attempts = (existing[0]?.attempts || 0) + 1;
    await sql`
      insert into public.question_attempts (user_id, concurso_id, question_id, attempts, last_choice, last_correct, history, updated_at)
      values (${user.user_id}, ${conc.id}, ${q.id}, ${attempts}, ${choice}, ${correct}, ${JSON.stringify(history)}::jsonb, now())
      on conflict (user_id, question_id) do update
        set attempts = excluded.attempts, last_choice = excluded.last_choice, last_correct = excluded.last_correct,
            history = excluded.history, updated_at = now()
    `;
    json(res, 200, { ok: true, choice });
  } catch (err) {
    console.error("sim_answer", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function postSimFinish(req, res, user) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const conc = await resolveConcurso(req, res, user);
  if (!conc) return;
  const input = body(req);
  if (!isDate(input.date)) return json(res, 400, { error: "date" });
  const seconds = Math.max(0, Math.min(86400, parseInt(input.seconds, 10) || 0));

  try {
    const questions = await sql`
      select id, number, discipline, stem, alternatives, answer_index, explanation, law
      from public.lesson_questions
      where date = ${input.date} and concurso_id = ${conc.id} and active = true
      order by number
    `;
    if (!questions.length) return json(res, 404, { error: "sem_questoes" });

    const attempts = await sql`
      select question_id, last_choice, last_correct, attempts, history from public.question_attempts where user_id = ${user.user_id}
    `;
    const map = new Map(attempts.map((a) => [a.question_id, a]));
    const provided = Array.isArray(input.answers)
      ? new Map(input.answers.map((a) => [String(a.question_id), parseInt(a.choice, 10)]))
      : null;
    const breakdown = {};
    let hits = 0;
    const corrections = questions.map((q) => {
      const a = map.get(q.id);
      const providedChoice = provided && provided.has(q.id) ? provided.get(q.id) : undefined;
      const choice = providedChoice !== undefined ? providedChoice : (a ? a.last_choice : null);
      const valid = choice !== null && choice !== undefined && choice >= 0 && choice <= 3;
      const correct = valid && choice === q.answer_index;
      if (correct) hits++;
      if (!breakdown[q.discipline]) breakdown[q.discipline] = { total: 0, hits: 0 };
      breakdown[q.discipline].total++;
      if (correct) breakdown[q.discipline].hits++;
      return {
        id: q.id, number: q.number, discipline: q.discipline, stem: q.stem,
        alternatives: arr(q.alternatives), answer_index: q.answer_index, explanation: q.explanation, law: q.law || "",
        choice: valid ? choice : null, correct,
      };
    });

    const total = questions.length;
    const rows = await sql`
      insert into public.study_sessions
        (user_id, concurso_id, client_id, date, kind, title, total, hits, seconds, breakdown, finished_at, updated_at)
      values
        (${user.user_id}, ${conc.id}, ${sessionClientId(conc, "sim", input.date)}, ${input.date}, 'simulado', 'Simulado', ${total}, ${hits}, ${seconds}, ${JSON.stringify(breakdown)}::jsonb, now(), now())
      on conflict (user_id, client_id) do update
        set total = excluded.total, hits = excluded.hits, seconds = excluded.seconds,
            breakdown = excluded.breakdown, finished_at = coalesce(public.study_sessions.finished_at, now()),
            updated_at = now()
      returning id, finished_at
    `;
    const sessionId = rows[0].id;

    for (const q of corrections) {
      if (q.choice === null || q.choice === undefined) continue;
      const existing = map.get(q.id);
      const history = arr(existing?.history || []);
      history.push({ choice: q.choice, correct: q.correct, at: new Date().toISOString() });
      await sql`
        insert into public.question_attempts (user_id, concurso_id, question_id, attempts, last_choice, last_correct, history, updated_at)
        values (${user.user_id}, ${conc.id}, ${q.id}, ${(existing?.attempts || 0) + 1}, ${q.choice}, ${q.correct}, ${JSON.stringify(history)}::jsonb, now())
        on conflict (user_id, question_id) do update
          set attempts = excluded.attempts, last_choice = excluded.last_choice, last_correct = excluded.last_correct,
              history = excluded.history, updated_at = now()
      `;
    }

    for (const q of corrections) {
      if (q.choice === null || q.choice === undefined || q.correct) continue;
      await sql`
        insert into public.wrong_answers
          (user_id, concurso_id, client_id, session_id, date, discipline, question, chosen, answer, explanation, reason, note, updated_at)
        values
          (${user.user_id}, ${conc.id}, ${q.id}, ${sessionId}, ${input.date}, ${q.discipline}, ${q.stem}, ${q.choice}, ${q.answer_index},
           ${q.explanation}, 'Simulado', ${(q.explanation + (q.law ? "\n\nBase legal: " + q.law : ""))}, now())
        on conflict (user_id, client_id) do update
          set chosen = excluded.chosen, answer = excluded.answer, explanation = excluded.explanation,
              note = excluded.note, updated_at = now()
      `;
    }

    json(res, 200, {
      ok: true, hits, total, seconds, breakdown, questions: corrections,
      finished_at: rows[0].finished_at,
    });
  } catch (err) {
    console.error("sim_finish", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}

async function importLesson(req, res) {
  if (!only(req, res, ["POST"])) return;
  const allowed = importAllowed(req);
  if (!allowed.ok) return json(res, allowed.status, { error: allowed.status === 503 ? "import_desativado" : "unauthorized" });

  const input = body(req);
  const slug = String(input.concurso || req.query?.concurso || "caxias-procuradoria-2027").trim();
  const concRows = await sql`select id, slug from public.concursos where slug = ${slug} limit 1`;
  if (!concRows.length) return json(res, 400, { error: "concurso_invalido" });
  const conc = concRows[0];
  const isSim = input.kind === "simulado" || (!Array.isArray(input.modules) && Array.isArray(input.questions));
  if (!isDate(input.date) || !Array.isArray(input.questions)) {
    return json(res, 400, { error: "payload" });
  }
  if (isSim && !input.questions.length) return json(res, 400, { error: "questions" });
  if (!isSim && !Array.isArray(input.modules)) return json(res, 400, { error: "modules" });
  if (!isSim && !input.modules.length) return json(res, 400, { error: "modules" });

  const modules = isSim ? [] : input.modules.map((m, i) => ({
    slug: m.slug ? slugify(m.slug) : slugify(m.title),
    discipline: String(m.discipline || "").slice(0, 120),
    title: String(m.title || "").slice(0, 200),
    jurisprudence: Array.isArray(m.jurisprudence) ? m.jurisprudence.slice(0, 20) : [],
    sections: Array.isArray(m.sections) ? m.sections : [],
    position: i,
  }));
  if (!isSim && modules.some((m) => !m.slug || !m.title || !m.discipline || !m.sections.length)) {
    return json(res, 400, { error: "module_invalido" });
  }

  const questions = input.questions.map((q) => ({
    number: parseInt(q.number, 10),
    discipline: String(q.discipline || "").slice(0, 120),
    stem: String(q.stem || "").trim(),
    alternatives: Array.isArray(q.alternatives) ? q.alternatives.map((x) => String(x)) : [],
    answer_index: parseInt(q.answer_index, 10),
    explanation: cleanText(q.explanation),
    law: q.law ? String(q.law).slice(0, 1000) : null,
  }));
  if (questions.some((q) => !q.number || !q.stem || q.alternatives.length !== 4 || !(q.answer_index >= 0 && q.answer_index <= 3) || !q.explanation)) {
    return json(res, 400, { error: "questao_invalida" });
  }

  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    await client.query("begin");
    for (const m of modules) {
      const lesson = await client.query(
        `insert into public.lessons (concurso_id, date, module_slug, title, discipline, jurisprudence, position, updated_at)
         values ($1, $2, $3, $4, $5, $6::jsonb, $7, now())
         on conflict (concurso_id, date, module_slug) do update
           set title = excluded.title, discipline = excluded.discipline, position = excluded.position,
               jurisprudence = excluded.jurisprudence, updated_at = now()
         returning id`,
        [conc.id, input.date, m.slug, m.title, m.discipline, JSON.stringify(m.jurisprudence), m.position]
      );
      const lessonId = lesson.rows[0].id;
      await client.query("update public.lesson_sections set active = false where lesson_id = $1", [lessonId]);
      for (let i = 0; i < m.sections.length; i++) {
        const s = m.sections[i];
        await client.query(
          `insert into public.lesson_sections (lesson_id, position, heading, body, example, law, trap, active, updated_at)
           values ($1, $2, $3, $4, $5, $6, $7, true, now())
           on conflict (lesson_id, position) do update
             set heading = excluded.heading, body = excluded.body, example = excluded.example,
                 law = excluded.law, trap = excluded.trap, active = true, updated_at = now()`,
          [lessonId, i, String(s.heading || ""), String(s.body || ""), s.example ? String(s.example) : null,
           s.law ? String(s.law) : null, s.trap ? String(s.trap) : null]
        );
      }
    }

    await client.query("update public.lesson_questions set active = false where date = $1 and concurso_id = $2", [input.date, conc.id]);
    for (const q of questions) {
      await client.query(
        `insert into public.lesson_questions
           (concurso_id, date, number, discipline, stem, alternatives, answer_index, explanation, law, active, updated_at)
         values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, true, now())
         on conflict (concurso_id, date, number) do update
           set discipline = excluded.discipline, stem = excluded.stem, alternatives = excluded.alternatives,
               answer_index = excluded.answer_index, explanation = excluded.explanation,
               law = excluded.law, active = true, updated_at = now()`,
        [conc.id, input.date, q.number, q.discipline, q.stem, JSON.stringify(q.alternatives), q.answer_index, q.explanation, q.law]
      );
    }
    await client.query("commit");
    json(res, 200, {
      ok: true, date: input.date, kind: isSim ? "simulado" : "aula",
      modules: modules.length,
      sections: modules.reduce((n, m) => n + m.sections.length, 0),
      questions: questions.length,
    });
  } catch (err) {
    await client.query("rollback").catch(() => {});
    console.error("import", err.message);
    json(res, 400, { error: "import_failed", message: err.message });
  } finally {
    await client.end();
  }
}

export default async function handler(req, res) {
  const action = actionOf(req);

  if (action === "import") return importLesson(req, res);

  const user = await requireUser(req, res);
  if (!user) return;

  switch (action) {
    case "state": return getState(req, res, user);
    case "progress": return postProgress(req, res, user);
    case "errors": return handleErrors(req, res, user);
    case "sims": return postSim(req, res, user);
    case "export": return getExport(req, res, user);
    case "account": return handleAccount(req, res, user);
    case "lesson": return getLesson(req, res, user);
    case "lesson-progress": return postLessonProgress(req, res, user);
    case "answer": return postAnswer(req, res, user);
    case "simulado": return getSimulado(req, res, user);
    case "sim-answer": return postSimAnswer(req, res, user);
    case "sim-finish": return postSimFinish(req, res, user);
    default: return json(res, 404, { error: "action" });
  }
}
