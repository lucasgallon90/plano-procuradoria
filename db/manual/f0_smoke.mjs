#!/usr/bin/env node
// Smoke da F0: login público, aula 30/11, simulado 29/11 e import idempotente.
// Rodar de deploy-prumo: node --env-file=.env.local db/manual/f0_smoke.mjs
import pg from "pg";
import http from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const BASE = "https://prumo-estudos.vercel.app";
const cwd = process.cwd();
const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();
const out = { checks: {}, ok: true };
const fail = (k, v) => { out.checks[k] = { ok: false, value: v }; out.ok = false; };
const pass = (k, v) => { out.checks[k] = { ok: true, value: v }; };

const email = "teste.f0@example.com";
const password = "F0Smoke-2026!";
const bcrypt = (await import("bcryptjs")).default;
await c.query("delete from public.users where email=$1", [email]);
const u = (await c.query("insert into public.users (email,password_hash) values ($1,$2) returning id", [email, bcrypt.hashSync(password, 10)])).rows[0];
const token = randomBytes(32).toString("hex");
await c.query("insert into public.sessions (user_id, token_hash, expires_at) values ($1,$2, now() + interval '1 hour')", [u.id, createHash("sha256").update(token).digest("hex")]);
const cookie = "prumo_session=" + token;

const count8 = async () => {
  const t = ["lessons", "lesson_sections", "lesson_questions", "day_progress", "lesson_progress", "study_sessions", "question_attempts", "wrong_answers"];
  const o = {};
  for (const x of t) o[x] = (await c.query(`select count(*)::int n from public.${x}`)).rows[0].n;
  return o;
};

try {
  const login = await fetch(BASE + "/login.html");
  const html = await login.text();
  (login.status === 200 && html.includes("theme.js")) ? pass("login_publico", login.status) : fail("login_publico", login.status);

  const lesson = await fetch(BASE + "/api/app?action=lesson&date=2026-11-30", { headers: { cookie, accept: "application/json" } });
  const ld = lesson.ok ? await lesson.json() : null;
  const secs = ld ? ld.modules.reduce((n, m) => n + m.sections.length, 0) : 0;
  (lesson.status === 200 && ld && ld.prepared && ld.modules.length === 2 && secs === 15 && ld.questions.length === 20)
    ? pass("aula_30_11", { status: lesson.status, modulos: ld.modules.length, secoes: secs, questoes: ld.questions.length })
    : fail("aula_30_11", { status: lesson.status, prepared: ld && ld.prepared });

  const sim = await fetch(BASE + "/api/app?action=simulado&date=2026-11-29", { headers: { cookie, accept: "application/json" } });
  const sd = sim.ok ? await sim.json() : null;
  (sim.status === 200 && sd && sd.prepared && sd.questions.length === 50)
    ? pass("simulado_29_11", { status: sim.status, questoes: sd.questions.length })
    : fail("simulado_29_11", { status: sim.status, prepared: sd && sd.prepared });

  const before = await count8();
  const q30 = async () => (await c.query("select count(*)::int n from public.lesson_questions where date='2026-11-30' and active")).rows[0].n;
  const qBefore = await q30();

  // import idempotente pelo mesmo handler da API, local, contra o mesmo banco
  const importToken = (process.env.IMPORT_TOKEN || readFileSync(resolve(cwd, "../import-token"), "utf8")).trim();
  const { default: handler } = await import(pathToFileURL(resolve(cwd, "api/app.js")).href);
  const server = http.createServer((req, res) => {
    const u2 = new URL(req.url, "http://localhost");
    req.query = Object.fromEntries(u2.searchParams);
    let data = "";
    req.on("data", (d) => (data += d));
    req.on("end", async () => { if (data) req.body = data; try { await handler(req, res); } catch (e) { res.statusCode = 500; res.end(String(e && e.message)); } });
  });
  await new Promise((r) => server.listen(3211, r));
  const payload = readFileSync(resolve(cwd, "../conteudo/2026-11-30.json"), "utf8");
  const post = await fetch("http://127.0.0.1:3211/api/app?action=import", { method: "POST", headers: { "content-type": "application/json", "x-import-token": importToken }, body: payload });
  const pj = post.ok ? await post.json() : null;
  server.close();
  const qAfter = await q30();
  (post.status === 200 && pj && pj.ok && qAfter === qBefore)
    ? pass("import_idempotente", { questoes_antes: qBefore, depois: qAfter })
    : fail("import_idempotente", { status: post.status, body: pj, antes: qBefore, depois: qAfter });

  const after = await count8();
  (JSON.stringify(before) === JSON.stringify(after)) ? pass("contagens_8_tabelas", after) : fail("contagens_8_tabelas", { before, after });
} finally {
  await c.query("delete from public.users where email=$1", [email]).catch(() => {});
  await c.end();
}
console.log(JSON.stringify(out, null, 1));
process.exit(out.ok ? 0 : 5);
