#!/usr/bin/env node
// Teste da F1 (rodar depois da F0): concurso de teste, isolamento, 403 e limpeza.
// Rodar de deploy-prumo: node --env-file=.env.local db/manual/f1_test.mjs
import pg from "pg";
import http from "node:http";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const cwd = process.cwd();
const TOKEN = (process.env.IMPORT_TOKEN || readFileSync(resolve(cwd, "../import-token"), "utf8")).trim();
const CAX = "5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35";
const TEST_ID = "9e8f7d6c-5b4a-4392-8c1d-2e3f4a5b6c7d";
const TEST_SLUG = "concurso-teste";
const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();
const out = { checks: {}, ok: true };
const pass = (k, v) => { out.checks[k] = { ok: true, value: v }; };
const fail = (k, v) => { out.checks[k] = { ok: false, value: v }; out.ok = false; };

const countCax = async () => {
  const o = {};
  for (const t of ["lessons", "lesson_questions", "day_progress", "lesson_progress", "study_sessions", "question_attempts", "wrong_answers"]) {
    o[t] = (await c.query(`select count(*)::int n from public.${t} where concurso_id=$1`, [CAX])).rows[0].n;
  }
  return o;
};

async function mkUser(email, links) {
  await c.query("delete from public.users where email=$1", [email]);
  const u = (await c.query("insert into public.users (email,password_hash) values ($1,$2) returning id", [email, bcrypt.hashSync("TesteF1-2026!", 10)])).rows[0];
  const t = randomBytes(32).toString("hex");
  await c.query("insert into public.sessions (user_id,token_hash,expires_at) values ($1,$2, now()+interval '1 hour')", [u.id, createHash("sha256").update(t).digest("hex")]);
  for (const cid of links) await c.query("insert into public.user_concursos (user_id,concurso_id) values ($1,$2) on conflict do nothing", [u.id, cid]);
  await c.query("update public.users set concurso_id=$2 where id=$1", [u.id, links[0]]);
  return { id: u.id, cookie: "prumo_session=" + t };
}

let userA, userB, caxBefore = null;
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  req.query = Object.fromEntries(u.searchParams);
  let data = "";
  req.on("data", (d) => (data += d));
  req.on("end", async () => { if (data) req.body = data; try { await (await import(pathToFileURL(resolve(cwd, "api/app.js")).href)).default(req, res); } catch (e) { res.statusCode = 500; res.end(String(e)); } });
});
const listen = () => new Promise((r) => server.listen(3222, r));
const api = async (p, opt = {}) => {
  const r = await fetch("http://127.0.0.1:3222" + p, { method: opt.method || "GET", headers: { accept: "application/json", ...(opt.cookie ? { cookie: opt.cookie } : {}), ...(opt.body ? { "content-type": "application/json" } : {}) }, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json };
};

try {
  await c.query("delete from public.concursos where slug=$1", [TEST_SLUG]).catch(() => {});
  await c.query("insert into public.concursos (id,slug,name,orgao,banca,exam_date,status) values ($1,$2,'Concurso Teste','Orgao Teste','Banca Teste','2027-03-01','active') on conflict (id) do nothing", [TEST_ID, TEST_SLUG]);
  userA = await mkUser("teste.f1a@example.com", [CAX, TEST_ID]);
  userB = await mkUser("teste.f1b@example.com", [CAX]);
  await listen();

  const before = await countCax();
  caxBefore = before;

  // importa a aula de 04/12 no concurso de teste, sob a data 09/12
  const payload = JSON.parse(readFileSync(resolve(cwd, "../conteudo/2026-12-04.json"), "utf8"));
  payload.date = "2026-12-09";
  payload.concurso = TEST_SLUG;
  // import usa token, não cookie
  const imp2 = await fetch("http://127.0.0.1:3222/api/app?action=import", { method: "POST", headers: { "content-type": "application/json", "x-import-token": TOKEN }, body: JSON.stringify(payload) });
  const impJson = await imp2.json().catch(() => null);
  const afterImport = await countCax();
  (imp2.status === 200 && JSON.stringify(afterImport) === JSON.stringify(before))
    ? pass("import_nao_muda_caxias", { antes: before, depois: afterImport })
    : fail("import_nao_muda_caxias", { status: imp2.status, impJson, antes: before, depois: afterImport });

  const st = await api("/api/app?action=state", { cookie: userA.cookie });
  const stT = await api("/api/app?action=state&concurso=" + TEST_SLUG, { cookie: userA.cookie });
  (st.status === 200 && st.json.concurso.slug === "caxias-procuradoria-2027" && st.json.concursos.length === 2 && stT.status === 200 && stT.json.concurso.slug === TEST_SLUG)
    ? pass("state_por_concurso", { caxias: st.json.concurso.slug, teste: stT.json.concurso.slug, vinculos: st.json.concursos.length })
    : fail("state_por_concurso", { st: st.status, stT: stT.status, body: st.json });

  const lCax = await api("/api/app?action=lesson&date=2026-11-30", { cookie: userA.cookie });
  const secs = lCax.json ? lCax.json.modules.reduce((n, m) => n + m.sections.length, 0) : 0;
  (lCax.status === 200 && lCax.json.prepared && lCax.json.modules.length === 2 && secs === 15 && lCax.json.questions.length === 20)
    ? pass("aula_caxias_30_11", { secoes: secs, questoes: lCax.json.questions.length })
    : fail("aula_caxias_30_11", lCax.status);

  const lTest = await api("/api/app?action=lesson&date=2026-12-09&concurso=" + TEST_SLUG, { cookie: userA.cookie });
  (lTest.status === 200 && lTest.json.prepared && lTest.json.questions.length === 20)
    ? pass("aula_teste_09_12", { questoes: lTest.json.questions.length })
    : fail("aula_teste_09_12", lTest.status);

  const lTestCaxDate = await api("/api/app?action=lesson&date=2026-11-30&concurso=" + TEST_SLUG, { cookie: userA.cookie });
  (lTestCaxDate.status === 200 && lTestCaxDate.json.prepared === false)
    ? pass("teste_sem_aula_30_11", lTestCaxDate.json.prepared)
    : fail("teste_sem_aula_30_11", lTestCaxDate.status);

  const b403 = await api("/api/app?action=lesson&date=2026-12-09&concurso=" + TEST_SLUG, { cookie: userB.cookie });
  (b403.status === 403) ? pass("slug_sem_vinculo_403", b403.status) : fail("slug_sem_vinculo_403", b403.status);

  await api("/api/app?action=progress", { method: "POST", cookie: userA.cookie, body: { date: "2026-12-09", blocks_done: { "2026-12-09#0": true }, minutes: 5, updated_at: new Date().toISOString() } });
  await api("/api/app?action=progress&concurso=" + TEST_SLUG, { method: "POST", cookie: userA.cookie, body: { date: "2026-12-09", blocks_done: { "2026-12-09#1": true }, minutes: 7, updated_at: new Date().toISOString() } });
  const s1 = await api("/api/app?action=state", { cookie: userA.cookie });
  const s2 = await api("/api/app?action=state&concurso=" + TEST_SLUG, { cookie: userA.cookie });
  const b1 = s1.json.progress.find((p) => p.date === "2026-12-09");
  const b2 = s2.json.progress.find((p) => p.date === "2026-12-09");
  (b1 && b1.blocks_done["2026-12-09#0"] && !b1.blocks_done["2026-12-09#1"] && b2 && b2.blocks_done["2026-12-09#1"] && !b2.blocks_done["2026-12-09#0"])
    ? pass("progresso_separado", { caxias: Object.keys(b1.blocks_done), teste: Object.keys(b2.blocks_done) })
    : fail("progresso_separado", { b1, b2 });

  const qTest = lTest.json.questions[0];
  const ans = await api("/api/app?action=answer&concurso=" + TEST_SLUG, { method: "POST", cookie: userA.cookie, body: { question_id: qTest.id, choice: 0, seconds: 30 } });
  const att = (await c.query("select concurso_id from public.question_attempts where user_id=$1 and question_id=$2", [userA.id, qTest.id])).rows;
  const ansCax = await api("/api/app?action=answer", { method: "POST", cookie: userA.cookie, body: { question_id: qTest.id, choice: 0, seconds: 30 } });
  (ans.status === 200 && att.length === 1 && att[0].concurso_id === TEST_ID && ansCax.status === 404)
    ? pass("resposta_isolada", { status: ans.status, concurso: att[0] && att[0].concurso_id, caxias: ansCax.status })
    : fail("resposta_isolada", { status: ans.status, att, caxias: ansCax.status });

  for (const q of [null, TEST_SLUG]) {
    await api("/api/app?action=sims" + (q ? "&concurso=" + q : ""), { method: "POST", cookie: userA.cookie, body: { date: "2026-12-09", total: 10, hits: 5, seconds: 600, updated_at: new Date().toISOString() } });
  }
  const sims = (await c.query("select concurso_id, client_id from public.study_sessions where user_id=$1 and date='2026-12-09' order by client_id", [userA.id])).rows;
  (sims.length === 2 && sims.some((x) => x.concurso_id === TEST_ID) && sims.some((x) => x.concurso_id === CAX))
    ? pass("simulados_separados", sims)
    : fail("simulados_separados", sims);
} catch (err) {
  fail("excecao", String(err && err.message));
} finally {
  server.close();
  try {
    for (const u of [userA, userB]) if (u) {
      await c.query("delete from public.wrong_answers where user_id=$1", [u.id]);
      await c.query("delete from public.question_attempts where user_id=$1", [u.id]);
      await c.query("delete from public.study_sessions where user_id=$1", [u.id]);
      await c.query("delete from public.lesson_progress where user_id=$1", [u.id]);
      await c.query("delete from public.day_progress where user_id=$1", [u.id]);
      await c.query("delete from public.sessions where user_id=$1", [u.id]);
      await c.query("delete from public.user_concursos where user_id=$1", [u.id]);
    }
    await c.query("delete from public.lessons where concurso_id=$1", [TEST_ID]);
    await c.query("delete from public.user_concursos where concurso_id=$1", [TEST_ID]);
    await c.query("delete from public.concursos where id=$1", [TEST_ID]);
    for (const u of [userA, userB]) if (u) await c.query("delete from public.users where id=$1", [u.id]);
    const after = await countCax();
    (JSON.stringify(after) === JSON.stringify(caxBefore || after))
      ? pass("caxias_igual_apos_limpeza", after)
      : fail("caxias_igual_apos_limpeza", after);
  } catch (e) {
    fail("limpeza", String(e.message));
  }
  await c.end();
}
console.log(JSON.stringify(out, null, 1));
process.exit(out.ok ? 0 : 7);
