import { gzipSync } from "node:zlib";
import { createHash, randomUUID } from "node:crypto";
import { put, del } from "@vercel/blob";
import pg from "pg";
import { sql } from "../../lib/db.js";
import { only } from "../../lib/http.js";
import { BACKUP_DDL, BACKUP_FORMAT, BACKUP_TABLES, COLUMN_QUERY, SEQUENCE_FIX, columnSignature } from "../../lib/backup-schema.js";

export const config = { maxDuration: 60 };

function brDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(date);
}

function brWeekday(date = new Date()) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Sao_Paulo" }).format(date);
}

function brDay(date = new Date()) {
  return Number(new Intl.DateTimeFormat("en-CA", { day: "2-digit", timeZone: "America/Sao_Paulo" }).format(date));
}

function authorized(req) {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && req.headers.authorization === `Bearer ${secret}`;
}

export async function readTables() {
  const [
    concursos, users, userConcursos, lessons, lessonSections, lessonQuestions, questionAttempts,
    lessonProgress, sessions, studySessions, wrongAnswers, dayProgress, backups,
    loginAttempts, schemaMigrations, agentMessages, agentRequests,
  ] = await Promise.all([
    sql`select id, slug, name, orgao, banca, to_char(exam_date, 'YYYY-MM-DD') as exam_date, edital_url, status, created_at, updated_at from public.concursos order by slug`,
    sql`select id, email, password_hash, created_at, updated_at, concurso_id, role from public.users order by id`,
    sql`select user_id, concurso_id, role, created_at from public.user_concursos order by user_id, concurso_id`,
    sql`select id, to_char(date, 'YYYY-MM-DD') as date, module_slug, title, discipline, jurisprudence, created_at, updated_at, position, concurso_id from public.lessons order by date, module_slug`,
    sql`select id, lesson_id, position, heading, body, example, law, trap, active, created_at, updated_at from public.lesson_sections order by lesson_id, position`,
    sql`select id, to_char(date, 'YYYY-MM-DD') as date, number, discipline, stem, alternatives, answer_index, explanation, law, active, created_at, updated_at, concurso_id from public.lesson_questions order by date, number`,
    sql`select id, user_id, question_id, attempts, last_choice, last_correct, history, created_at, updated_at, concurso_id from public.question_attempts order by id`,
    sql`select user_id, to_char(date, 'YYYY-MM-DD') as date, sections_read, completed_at, updated_at, concurso_id from public.lesson_progress order by date`,
    sql`select id, user_id, token_hash, expires_at, created_at from public.sessions order by id`,
    sql`select id, user_id, client_id, to_char(date, 'YYYY-MM-DD') as date, kind, title, total, hits, seconds, created_at, updated_at, breakdown, finished_at, concurso_id from public.study_sessions order by id`,
    sql`select id, user_id, client_id, session_id, to_char(date, 'YYYY-MM-DD') as date, discipline, question, chosen, answer, explanation, reason, note, created_at, updated_at, concurso_id from public.wrong_answers order by id`,
    sql`select user_id, to_char(date, 'YYYY-MM-DD') as date, blocks_done, minutes, notes, checkin, updated_at, concurso_id from public.day_progress order by date`,
    sql`select id, created_at, kind, bytes, sha256, location, restored_at from public.backups order by created_at`,
    sql`select id, email, ip, at from public.login_attempts order by id`,
    sql`select version, applied_at from public.schema_migrations order by version`,
    sql`select id, user_id, author, body, client_id, created_at from public.agent_messages order by created_at`,
    sql`select id, user_id, title, what_changes, status, reason, link_target, created_at, updated_at, done_at from public.agent_requests order by created_at`,
  ]);
  return {
    concursos, users, user_concursos: userConcursos, lessons, lesson_sections: lessonSections,
    lesson_questions: lessonQuestions, question_attempts: questionAttempts,
    lesson_progress: lessonProgress, sessions, study_sessions: studySessions,
    wrong_answers: wrongAnswers, day_progress: dayProgress, backups,
    login_attempts: loginAttempts, schema_migrations: schemaMigrations,
    agent_messages: agentMessages, agent_requests: agentRequests,
  };
}

async function backup(kind, tables) {
  const payload = {
    format: BACKUP_FORMAT,
    created_at: new Date().toISOString(),
    kind,
    tables,
  };
  const raw = Buffer.from(JSON.stringify(payload));
  const gz = gzipSync(raw, { level: 9 });
  const sha256 = createHash("sha256").update(gz).digest("hex");
  const path = `backups/${brDate()}-${kind}.json.gz`;

  const blob = await put(path, gz, {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/gzip",
    cacheControlMaxAge: 60,
  });

  const rows = await sql`
    insert into public.backups (kind, bytes, sha256, location)
    values (${kind}, ${gz.length}, ${sha256}, ${blob.url})
    returning id
  `;
  return { id: rows[0].id, path, bytes: gz.length, sha256 };
}

async function prune(kind, days) {
  const old = await sql`
    select id, location from public.backups
    where kind = ${kind} and created_at < now() - make_interval(days => ${days})
  `;
  for (const row of old) {
    try { await del(row.location); } catch (err) { console.error("blob_delete", row.id, err.message); }
    await sql`delete from public.backups where id = ${row.id}`;
  }
  return old.length;
}

export async function restoreTest(tables, backupId) {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  const schema = "restore_test_" + randomUUID().replace(/-/g, "").slice(0, 12);
  try {
    await client.query(`create schema ${schema}`);
    await client.query(`set search_path to ${schema}`);
    await client.query(BACKUP_DDL);

    for (const table of BACKUP_TABLES) {
      const rows = tables[table] || [];
      if (!rows.length) continue;
      await client.query(
        `insert into ${table} select * from json_populate_recordset(null::${schema}.${table}, $1::json)`,
        [JSON.stringify(rows)]
      );
    }
    await client.query(SEQUENCE_FIX);

    for (const table of BACKUP_TABLES) {
      const expected = (tables[table] || []).length;
      const got = (await client.query(`select count(*)::int as n from ${table}`)).rows[0].n;
      if (got !== expected) throw new Error(`contagem divergente em ${table}: ${got} != ${expected}`);
    }

    const publicCols = (await client.query(COLUMN_QUERY, ["public", BACKUP_TABLES])).rows;
    const testCols = (await client.query(COLUMN_QUERY, [schema, BACKUP_TABLES])).rows;
    const expectedSig = columnSignature(publicCols, "public");
    const gotSig = columnSignature(testCols, schema);
    if (expectedSig !== gotSig) {
      throw new Error("esquema divergente entre public e restore:\n" + gotSig + "\n!= public:\n" + expectedSig);
    }

    await sql`update public.backups set restored_at = now() where id = ${backupId}`;
    return { ok: true, schema, tables: BACKUP_TABLES.length, columns: publicCols.length };
  } finally {
    try { await client.query(`drop schema if exists ${schema} cascade`); } catch (err) { console.error("drop_schema", err.message); }
    await client.end();
  }
}

export default async function handler(req, res) {
  if (!only(req, res, ["GET"])) return;
  if (!authorized(req)) {
    res.statusCode = process.env.CRON_SECRET ? 401 : 503;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: process.env.CRON_SECRET ? "unauthorized" : "cron_secret_ausente" }));
    return;
  }

  const started = Date.now();
  const result = { ok: true, backups: [], pruned: 0, restore: null };
  const forceRestore = new URL(req.url, "http://localhost").searchParams.get("restore") === "1";

  try {
    const tables = await readTables();
    const kinds = ["daily"].concat(brWeekday() === "Sun" ? ["weekly"] : []);

    for (const kind of kinds) {
      const info = await backup(kind, tables);
      result.backups.push(info);
      result.pruned += await prune(kind, kind === "weekly" ? 28 : 7);
    }

    if (forceRestore || (brWeekday() === "Sun" && brDay() <= 7)) {
      const target = result.backups.find((b) => b.path.endsWith("-weekly.json.gz")) || result.backups[0];
      if (target) result.restore = await restoreTest(JSON.parse(JSON.stringify(tables)), target.id);
    }

    result.ms = Date.now() - started;
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(result));
  } catch (err) {
    console.error("backup", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: "backup_failed", message: err.message }));
  }
}
