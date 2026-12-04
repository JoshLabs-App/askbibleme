// 圣经应用矩阵统一通行证 SSO 层（AskBible + 看到 + 查到 + 听到 + 诗歌 TovCore）
// 1. 同根域 *.askbible.me 共享 HttpOnly Cookie（Lax + None 双轨，兼顾 Safari ITP 与 Chrome 跨域）
// 2. 跨域名（tovcore.com）/ 原生 App 互跳 60 秒单次即焚免登票据（sso_tickets）
// 3. 动态受信 Origin 凭证级 CORS 响应头

const SSO_COOKIE_MAX_AGE_SEC = 365 * 24 * 60 * 60;
const SSO_TICKET_TTL_MS = 60 * 1000;
const SSO_COOKIE_LAX = "ab_sso";
const SSO_COOKIE_NONE = "ab_sso_x";
const HEX_TOKEN_RE = /^[a-f0-9]{64}$/;
const TICKET_TOKEN_RE = /^[a-f0-9]{64}$/;

let ssoTicketsTableReady = false;

export async function ensureSsoTicketsTable(env) {
  if (ssoTicketsTableReady) return;
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS sso_tickets (
        ticket_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        email TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      )`
    ),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_sso_tickets_user_id ON sso_tickets(user_id)`),
  ]);
  ssoTicketsTableReady = true;
}

export function isTrustedCredentialOrigin(origin) {
  if (!origin || typeof origin !== "string") return false;
  try {
    const u = new URL(origin);
    const h = u.hostname.toLowerCase();
    if (u.protocol === "https:") {
      return (
        h === "askbible.me" ||
        h.endsWith(".askbible.me") ||
        h === "tovcore.com" ||
        h.endsWith(".tovcore.com") ||
        h === "joshlabs.app" ||
        h.endsWith(".joshlabs.app")
      );
    }
    if (u.protocol === "http:") {
      return h === "localhost" || h === "127.0.0.1";
    }
    return false;
  } catch {
    return false;
  }
}

export function buildCorsHeaders(request) {
  const origin = request?.headers?.get("Origin") || "";
  if (isTrustedCredentialOrigin(origin)) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Device-Id, X-Platform",
      Vary: "Origin",
    };
  }
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Device-Id, X-Platform",
  };
}

function resolveCookieDomainAttr(requestUrl) {
  try {
    const h = new URL(requestUrl).hostname.toLowerCase();
    if (h === "askbible.me" || h.endsWith(".askbible.me")) {
      return "; Domain=.askbible.me";
    }
  } catch {
    // ignore
  }
  return "";
}

export function appendSsoSessionCookies(headers, requestUrl, sessionToken) {
  if (!sessionToken || !HEX_TOKEN_RE.test(sessionToken)) return;
  const domainAttr = resolveCookieDomainAttr(requestUrl);
  const isHttps = String(requestUrl || "").startsWith("https:");
  const secureAttr = isHttps ? "; Secure" : "";
  headers.append(
    "Set-Cookie",
    `${SSO_COOKIE_LAX}=${sessionToken}${domainAttr}; Path=/; Max-Age=${SSO_COOKIE_MAX_AGE_SEC}; HttpOnly${secureAttr}; SameSite=Lax`
  );
  if (isHttps) {
    headers.append(
      "Set-Cookie",
      `${SSO_COOKIE_NONE}=${sessionToken}${domainAttr}; Path=/; Max-Age=${SSO_COOKIE_MAX_AGE_SEC}; HttpOnly; Secure; SameSite=None`
    );
  }
}

export function appendClearSsoSessionCookies(headers, requestUrl) {
  const domainAttr = resolveCookieDomainAttr(requestUrl);
  const isHttps = String(requestUrl || "").startsWith("https:");
  const secureAttr = isHttps ? "; Secure" : "";
  headers.append(
    "Set-Cookie",
    `${SSO_COOKIE_LAX}=${domainAttr}; Path=/; Max-Age=0; HttpOnly${secureAttr}; SameSite=Lax`
  );
  if (isHttps) {
    headers.append(
      "Set-Cookie",
      `${SSO_COOKIE_NONE}=${domainAttr}; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None`
    );
  }
}

export function readSsoCookieToken(request) {
  const raw = request?.headers?.get("Cookie") || "";
  if (!raw) return null;
  let laxVal = null;
  let noneVal = null;
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === SSO_COOKIE_LAX && HEX_TOKEN_RE.test(v)) laxVal = v;
    else if (k === SSO_COOKIE_NONE && HEX_TOKEN_RE.test(v)) noneVal = v;
  }
  return laxVal || noneVal;
}

export function sanitizeSsoReturnUrl(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    const u = new URL(raw);
    if (!isTrustedCredentialOrigin(u.origin)) return null;
    return u;
  } catch {
    return null;
  }
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(byteLength = 32) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createSsoTicket(env, { userId, email }, now = Date.now()) {
  await ensureSsoTicketsTable(env);
  const ticket = randomHex(32);
  const ticketHash = await sha256Hex(ticket);
  const expiresAt = now + SSO_TICKET_TTL_MS;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sso_tickets WHERE expires_at < ?").bind(now - SSO_TICKET_TTL_MS),
    env.DB.prepare(
      "INSERT INTO sso_tickets (ticket_hash, user_id, email, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(ticketHash, userId, email, expiresAt, now),
  ]);
  return { ticket, expiresInSec: Math.floor(SSO_TICKET_TTL_MS / 1000) };
}

export async function consumeSsoTicket(env, rawTicket, now = Date.now()) {
  const clean = String(rawTicket || "").trim().toLowerCase();
  if (!TICKET_TOKEN_RE.test(clean)) return null;
  await ensureSsoTicketsTable(env);
  const ticketHash = await sha256Hex(clean);
  const row = await env.DB.prepare(
    "SELECT ticket_hash, user_id, email, expires_at FROM sso_tickets WHERE ticket_hash = ?"
  )
    .bind(ticketHash)
    .first();
  if (!row) return null;
  const del = await env.DB.prepare("DELETE FROM sso_tickets WHERE ticket_hash = ?").bind(ticketHash).run();
  if (Number(del?.meta?.changes || 0) !== 1) return null;
  if (Number(row.expires_at || 0) < now) return null;
  return { userId: row.user_id, email: row.email };
}
