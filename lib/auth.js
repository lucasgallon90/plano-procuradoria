import bcrypt from "bcryptjs";
import { sql } from "./db.js";
import { json } from "./http.js";

export const COOKIE = "prumo_session";
export const SESSION_DAYS = 30;
const MAX_ATTEMPTS = 5;
const WINDOW_MINUTES = 15;

const encoder = new TextEncoder();

export async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function token() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

export function cookies(req) {
  const out = {};
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function cookie(value, maxAge) {
  const secure = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "development" ? "; Secure" : "";
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function setSessionCookie(res, value) {
  res.setHeader("Set-Cookie", cookie(value, SESSION_DAYS * 86400));
}

export function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", cookie("", 0));
}

export async function createSession(userId) {
  const raw = token();
  const hash = await sha256(raw);
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await sql`insert into public.sessions (user_id, token_hash, expires_at) values (${userId}, ${hash}, ${expires})`;
  return raw;
}

export async function currentUser(req) {
  const raw = cookies(req)[COOKIE];
  if (!raw) return null;
  const hash = await sha256(raw);
  const rows = await sql`
    select s.id as session_id, u.id as user_id, u.email
    from public.sessions s
    join public.users u on u.id = s.user_id
    where s.token_hash = ${hash} and s.expires_at > now()
    limit 1
  `;
  return rows[0] || null;
}

export async function requireUser(req, res) {
  const user = await currentUser(req);
  if (!user) {
    json(res, 401, { error: "unauthorized" });
    return null;
  }
  return user;
}

export function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

export function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function passwordProblem(value) {
  const password = String(value || "");
  if (password.length < 10) return "A senha precisa ter pelo menos 10 caracteres.";
  if (password.length > 200) return "A senha é longa demais.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Use pelo menos uma letra e um número.";
  return null;
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

export async function tooMany(email, address) {
  const rows = await sql`
    select count(*)::int as n
    from public.login_attempts
    where at > now() - (${WINDOW_MINUTES} * interval '1 minute')
      and (lower(email) = lower(${email}) or ip = ${address})
  `;
  return (rows[0]?.n || 0) >= MAX_ATTEMPTS;
}

export async function recordAttempt(email, address) {
  await sql`insert into public.login_attempts (email, ip) values (${email}, ${address})`;
  await sql`delete from public.login_attempts where at < now() - interval '2 days'`;
}

export async function clearAttempts(email, address) {
  await sql`delete from public.login_attempts where lower(email) = lower(${email}) or ip = ${address}`;
}

export async function userCount() {
  const rows = await sql`select count(*)::int as n from public.users`;
  return rows[0]?.n || 0;
}

export function secureChannel(req) {
  return req.headers["x-forwarded-proto"] === "https" || process.env.VERCEL_ENV === "production";
}
