// Testes do aviso de webhook do canal (node --test), com segredo fictício.
// Uso (de deploy-prumo): node --env-file=.env.local --test db/manual/agent_webhook.test.mjs
// Cria uma conta admin temporária e apaga no fim; não usa a conta da Mariana.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createHash, createHmac, randomUUID } from "node:crypto";
import pg from "pg";
import postMessage from "../../api/agent/message.js";
import {
  buildWebhookBody, deliveryIdFor, notifyAgentMessage, webhookSignature,
} from "../../lib/agent-webhook.js";

const SECRET = "segredo-ficticio-de-teste-nao-usar";
const env = process.env;
const saved = { url: env.OPENBOT_WEBHOOK_URL, secret: env.OPENBOT_WEBHOOK_SECRET };

let replyStatus = 202;
let requests = [];
const hook = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  requests.push({ headers: req.headers, body: Buffer.concat(chunks).toString("utf8") });
  res.statusCode = replyStatus;
  res.end("{}");
});
await new Promise((resolve) => hook.listen(0, "127.0.0.1", resolve));
const hookUrl = `http://127.0.0.1:${hook.address().port}/v1/webhooks/teste`;

const db = new pg.Client({
  connectionString: env.DATABASE_URL_UNPOOLED || env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
await db.connect();
const conc = await db.query("select id from public.concursos where slug='caxias-procuradoria-2027' limit 1");
const email = `teste.webhook.${Date.now()}@example.invalid`;
const user = await db.query(
  "insert into public.users (email,password_hash,concurso_id,role) values ($1,'x',$2,'admin') returning id",
  [email, conc.rows[0].id]
);
const userId = user.rows[0].id;
const token = randomUUID().replace(/-/g, "");
await db.query(
  "insert into public.sessions (user_id, token_hash, expires_at) values ($1,$2, now() + interval '1 hour')",
  [userId, createHash("sha256").update(token).digest("hex")]
);

const mkRes = () => ({
  statusCode: 200, headers: {}, body: "",
  setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
  end(t) { this.body = t; },
});
const call = async (payload) => {
  const res = mkRes();
  await postMessage({ method: "POST", headers: { cookie: `prumo_session=${token}` }, query: {}, body: payload }, res);
  return { status: res.statusCode, data: JSON.parse(res.body || "{}") };
};

test("assinatura HMAC-SHA256 sobre timestamp.delivery.corpo", () => {
  const body = buildWebhookBody({ messageId: "abc", userId: "u1", occurredAt: "2026-11-30T00:00:00.000Z" });
  const ts = "1795999999";
  const did = deliveryIdFor("abc");
  const expected = "sha256=" + createHmac("sha256", SECRET).update(`${ts}.${did}.${body}`).digest("hex");
  assert.equal(webhookSignature(SECRET, ts, did, body), expected);
  assert.match(did, /^msg-/);
  assert.deepEqual(JSON.parse(body), {
    type: "agent_message",
    occurredAt: "2026-11-30T00:00:00.000Z",
    data: { messageId: "abc", userId: "u1" },
  });
});

test("sem as variáveis não há requisição", async () => {
  delete env.OPENBOT_WEBHOOK_URL;
  delete env.OPENBOT_WEBHOOK_SECRET;
  let called = false;
  const result = await notifyAgentMessage({
    messageId: "m1", userId: "u1", occurredAt: new Date().toISOString(),
    fetchImpl: async () => { called = true; return { status: 202 }; },
  });
  assert.equal(called, false);
  assert.equal(result.skipped, true);
});

test("envia os bytes assinados e o delivery-id", async () => {
  env.OPENBOT_WEBHOOK_URL = hookUrl;
  env.OPENBOT_WEBHOOK_SECRET = SECRET;
  replyStatus = 202;
  requests = [];
  const occurredAt = new Date().toISOString();
  const result = await notifyAgentMessage({ messageId: "id-123", userId: "user-9", occurredAt });
  assert.equal(result.status, 202);
  assert.equal(requests.length, 1);
  const { headers, body } = requests[0];
  const expected = "sha256=" + createHmac("sha256", SECRET)
    .update(`${headers["x-openbot-timestamp"]}.${headers["x-openbot-delivery-id"]}.${body}`).digest("hex");
  assert.equal(headers["x-openbot-signature"], expected);
  assert.equal(headers["x-openbot-delivery-id"], "msg-id-123");
  assert.match(headers["x-openbot-timestamp"], /^\d+$/);
  assert.match(headers["content-type"], /^application\/json/);
  assert.deepEqual(JSON.parse(body), {
    type: "agent_message",
    occurredAt,
    data: { messageId: "id-123", userId: "user-9" },
  });
});

test("500 do webhook tenta uma vez mais e não lança", async () => {
  replyStatus = 500;
  requests = [];
  const result = await notifyAgentMessage({ messageId: "id-500", userId: "u", occurredAt: new Date().toISOString() });
  assert.equal(result.ok, false);
  assert.equal(requests.length, 2);
});

test("API responde 201 mesmo com webhook 500 e duplicate não dispara", async () => {
  replyStatus = 500;
  requests = [];
  const clientId = randomUUID();
  const first = await call({ body: "Teste do webhook", client_id: clientId });
  assert.equal(first.status, 201);
  assert.equal(requests.length, 2, "201 com webhook 500 e uma nova tentativa");
  const second = await call({ body: "Teste do webhook", client_id: clientId });
  assert.equal(second.status, 200);
  assert.equal(second.data.duplicate, true);
  assert.equal(requests.length, 2, "duplicate não dispara webhook");
  const rows = await db.query("select count(*)::int n from public.agent_messages where user_id=$1", [userId]);
  assert.equal(rows.rows[0].n, 1);
});

after(async () => {
  await db.query("delete from public.users where id=$1", [userId]);
  await db.end();
  await new Promise((resolve) => hook.close(resolve));
  if (saved.url === undefined) delete env.OPENBOT_WEBHOOK_URL; else env.OPENBOT_WEBHOOK_URL = saved.url;
  if (saved.secret === undefined) delete env.OPENBOT_WEBHOOK_SECRET; else env.OPENBOT_WEBHOOK_SECRET = saved.secret;
});
