// Aviso do canal para o Orquestrador (webhook assinado, best-effort).
// Sem OPENBOT_WEBHOOK_URL/SECRET o recurso fica desligado em silêncio.
// Nunca logue a URL, o segredo ou o corpo.

import { createHmac } from "node:crypto";

const TIMEOUT_MS = 2000;

export function webhookConfigured(env = process.env) {
  return Boolean(env.OPENBOT_WEBHOOK_URL && env.OPENBOT_WEBHOOK_SECRET);
}

export function buildWebhookBody({ messageId, userId, occurredAt }) {
  return JSON.stringify({
    type: "agent_message",
    occurredAt,
    data: { messageId, userId },
  });
}

// String assinada: "<timestamp>.<delivery-id>.<corpo bruto>".
export function webhookSignature(secret, timestamp, deliveryId, body) {
  return "sha256=" + createHmac("sha256", secret).update(`${timestamp}.${deliveryId}.${body}`).digest("hex");
}

export function deliveryIdFor(messageId) {
  return "msg-" + messageId;
}

export async function notifyAgentMessage({ messageId, userId, occurredAt, fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS }) {
  const url = process.env.OPENBOT_WEBHOOK_URL;
  const secret = process.env.OPENBOT_WEBHOOK_SECRET;
  if (!url || !secret) return { skipped: true };

  const body = buildWebhookBody({ messageId, userId, occurredAt });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const deliveryId = deliveryIdFor(messageId);
  const headers = {
    "content-type": "application/json",
    "x-openbot-timestamp": timestamp,
    "x-openbot-delivery-id": deliveryId,
    "x-openbot-signature": webhookSignature(secret, timestamp, deliveryId, body),
  };

  const attempt = async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, { method: "POST", headers, body, signal: ctrl.signal });
      return response.status;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let status = await attempt();
    if (status >= 500) {
      console.log("agent_webhook", status);
      status = await attempt();
    }
    console.log("agent_webhook", status);
    return { ok: status >= 200 && status < 300, status };
  } catch (err) {
    // Uma nova tentativa só em falha de rede; depois desiste em silêncio.
    try {
      const status = await attempt();
      console.log("agent_webhook", status);
      return { ok: status >= 200 && status < 300, status };
    } catch (err2) {
      console.log("agent_webhook", "falhou");
      return { ok: false, status: 0 };
    }
  }
}
