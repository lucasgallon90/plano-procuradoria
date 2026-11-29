#!/usr/bin/env node
// Teste dos endpoints do canal "Fale com o Prumo" contra o Neon, sem deploy:
// 401 sem sessão, 403 para não-admin, 201 admin, 500, client_id idempotente, thread e rate limit.
// Uso (de deploy-prumo): node --env-file=.env.local db/manual/agent_test.mjs
// Cria usuários temporários e apaga tudo no fim; não altera contas existentes.
import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import postMessage from "../../api/agent/message.js";
import getThread from "../../api/agent/thread.js";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const db = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await db.connect();

const sha = (v) => createHash("sha256").update(v).digest("hex");
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? "ok" : "FALHOU"} · ${msg}`); };

const mkRes = () => ({
  statusCode: 200, headers: {}, body: "",
  setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
  end(t) { this.body = t; },
});
const call = async (handler, method, token, payload, query) => {
  const res = mkRes();
  await handler({ method, headers: token ? { cookie: `prumo_session=${token}` } : {}, query: query || {}, body: payload }, res);
  let data = {};
  try { data = JSON.parse(res.body || "{}"); } catch {}
  return { status: res.statusCode, data, headers: res.headers };
};

const realAdmins = await db.query("select id from public.users where role = 'admin'");
const conc = await db.query("select id from public.concursos where slug = 'caxias-procuradoria-2027' limit 1");
if (!conc.rowCount) { console.error("concurso de Caxias ausente"); process.exit(1); }
const concursoId = conc.rows[0].id;

const stamp = Date.now();
const ids = {};
const tokens = {};
for (const kind of ["admin", "user"]) {
  const u = await db.query(
    "insert into public.users (email, password_hash, concurso_id, role) values ($1,'x',$2,$3) returning id",
    [`teste.agente.${kind}.${stamp}@example.invalid`, concursoId, kind === "admin" ? "admin" : "user"]
  );
  ids[kind] = u.rows[0].id;
  tokens[kind] = randomUUID();
  await db.query("insert into public.sessions (user_id, token_hash, expires_at) values ($1,$2, now() + interval '1 hour')", [ids[kind], sha(tokens[kind])]);
}

try {
  let r = await call(postMessage, "POST", null, { body: "oi", client_id: "abcdefgh-1" });
  check(r.status === 401, "POST sem sessão -> 401");

  r = await call(postMessage, "POST", tokens.user, { body: "oi", client_id: "abcdefgh-1" });
  check(r.status === 403 && r.data.error === "somente_admin", "POST de conta comum -> 403");

  r = await call(getThread, "GET", tokens.user);
  check(r.status === 403, "GET thread de conta comum -> 403");

  r = await call(postMessage, "POST", tokens.admin, { body: "   ", client_id: "abcdefgh-1" });
  check(r.status === 400 && r.data.error === "mensagem_vazia", "mensagem vazia -> 400");

  r = await call(postMessage, "POST", tokens.admin, { body: "x".repeat(501), client_id: "abcdefgh-1" });
  check(r.status === 400 && r.data.error === "mensagem_longa", "501 caracteres -> 400 (não trunca)");

  r = await call(postMessage, "POST", tokens.admin, { body: "oi", client_id: "" });
  check(r.status === 400 && r.data.error === "client_id_invalido", "sem client_id -> 400");

  const cid = randomUUID();
  r = await call(postMessage, "POST", tokens.admin, { body: "Primeira mensagem", client_id: cid });
  check(r.status === 201 && r.data.message?.author === "user", "admin envia -> 201");

  r = await call(postMessage, "POST", tokens.admin, { body: "Primeira mensagem", client_id: cid });
  check(r.status === 200 && r.data.duplicate === true, "mesmo client_id -> 200 idempotente");
  const count1 = await db.query("select count(*)::int n from public.agent_messages where user_id = $1", [ids.admin]);
  check(count1.rows[0].n === 1, "reenvio não duplicou");

  r = await call(getThread, "GET", tokens.admin);
  check(r.status === 200 && r.data.messages?.length === 1, "thread tem 1 mensagem");
  check(Array.isArray(r.data.requests) && r.data.requests.length === 0, "thread traz quadro vazio");

  await db.query("insert into public.agent_messages (user_id, author, body) values ($1,'agent','Resposta do Prumo')", [ids.admin]);
  await db.query("insert into public.agent_messages (user_id, author, body) values ($1,'user','Mensagem de outra pessoa')", [ids.user]);

  r = await call(getThread, "GET", tokens.admin);
  const bodies = (r.data.messages || []).map((m) => m.body);
  check(r.data.messages?.length === 2, "thread mostra a resposta do agente");
  check(bodies.includes("Resposta do Prumo") && !bodies.includes("Mensagem de outra pessoa"), "thread não vaza outra pessoa");

  await db.query(
    "insert into public.agent_requests (user_id, title, what_changes, status, link_target) values ($1,'Lista de leis','Imprimir a lista','doing','erros')",
    [ids.admin]
  );
  r = await call(getThread, "GET", tokens.admin);
  check(r.data.requests?.length === 1 && r.data.requests[0].status === "doing", "thread devolve pedido com status");

  for (let i = 2; i <= 10; i++) {
    r = await call(postMessage, "POST", tokens.admin, { body: `Mensagem ${i}`, client_id: randomUUID() });
    if (r.status !== 201) { check(false, `mensagem ${i} deveria ser 201, veio ${r.status}`); break; }
  }
  r = await call(postMessage, "POST", tokens.admin, { body: "Mensagem 11", client_id: randomUUID() });
  check(r.status === 429 && r.data.error === "limite_mensagens", "11ª em 10 min -> 429");
  check(Number(r.headers["retry-after"]) > 0, "429 traz Retry-After");

  r = await call(postMessage, "POST", tokens.admin, { body: "Primeira mensagem", client_id: cid });
  check(r.status === 200 && r.data.duplicate === true, "reenvio idempotente não bate no limite");

  const checkin = await db.query("select count(*)::int n from public.agent_messages where user_id = $1 and author = 'user'", [ids.admin]);
  check(checkin.rows[0].n === 10, "banco tem 10 mensagens da admin de teste");
} catch (err) {
  check(false, err.message);
} finally {
  await db.query("delete from public.users where id = any($1::uuid[])", [[ids.admin, ids.user]]);
  const leftovers = await db.query("select count(*)::int n from public.agent_messages where user_id = any($1::uuid[])", [[ids.admin, ids.user]]);
  check(leftovers.rows[0].n === 0, "mensagens/pedidos temporários removidos");
  const counts = (await db.query(`select
    (select count(*)::int from public.lessons) lessons,
    (select count(*)::int from public.lesson_sections) sections,
    (select count(*)::int from public.lesson_questions) questions,
    (select count(*)::int from public.day_progress) dayp,
    (select count(*)::int from public.lesson_progress) lessp`)).rows[0];
  check(counts.lessons === 14 && counts.sections === 101 && counts.questions === 190 && counts.dayp === 1 && counts.lessp === 1,
    `contagens de Caxias intactas (${counts.lessons}/${counts.sections}/${counts.questions}/${counts.dayp}/${counts.lessp})`);
  const admins = await db.query("select id from public.users where role = 'admin'");
  const same = admins.rowCount === realAdmins.rowCount && admins.rows.every((x) => realAdmins.rows.some((y) => y.id === x.id));
  check(same, "papéis das contas reais não mudaram");
  await db.end();
}

console.log(failures ? `${failures} falha(s)` : "tudo ok");
process.exit(failures ? 1 : 0);
