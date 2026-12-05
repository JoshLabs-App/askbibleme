// 共享工具：常量、JSON 响应、哈希/随机、邮箱/用户、发信、会话校验（从 index.js 搬出，D-303 拆分）
import { buildCorsHeaders, readSsoCookieToken } from "./sso.js";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_COOLDOWN_MS = 45 * 1000;
export const MAX_OTP_ATTEMPTS = 5;
export const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
export const DISPLAY_NAME_MAX_LEN = 24;

let mcpProposalsTableReady = false;
let chadaoSyncTableReady = false;

// 查到（chadao）同步文档：独立表，不和 AskBible 的 reading_sync_docs 混用（AskBible D-52 / 查到 D-46）。
// 查到客户端自己合并后整份写回（与原 Supabase chadao_sync_documents upsert 同语义），服务端不解析 blobs。
export const CHADAO_SYNC_MAX_BYTES = 2 * 1024 * 1024;
export async function ensureChadaoSyncTable(env) {
  if (chadaoSyncTableReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS chadao_sync_docs (
      user_id TEXT PRIMARY KEY,
      schema_version INTEGER NOT NULL DEFAULT 1,
      revision TEXT NOT NULL,
      blobs_json TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL
    )`
  ).run();
  chadaoSyncTableReady = true;
}
export async function ensureMcpProposalsTable(env) {
  if (mcpProposalsTableReady) return;
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS mcp_proposals (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        action TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        summary TEXT NOT NULL,
        source_agent TEXT NOT NULL DEFAULT 'External AI',
        status TEXT NOT NULL DEFAULT 'pending',
        created_at INTEGER NOT NULL,
        resolved_at INTEGER
      )`
    ),
    env.DB.prepare(
      `CREATE INDEX IF NOT EXISTS idx_mcp_proposals_user_status ON mcp_proposals(user_id, status, created_at DESC)`
    ),
  ]);
  mcpProposalsTableReady = true;
}

export function json(data, status = 200, request = null, mutateHeaders = null) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...buildCorsHeaders(request),
  });
  if (typeof mutateHeaders === "function") mutateHeaders(headers);
  return new Response(JSON.stringify(data), { status, headers });
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomHex(byteLength = 32) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function generateOtpCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1000000).padStart(6, "0");
}

export function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function getReviewerDemoConfig(env) {
  const email = normalizeEmail(env?.REVIEWER_DEMO_EMAIL || "");
  const otp = String(env?.REVIEWER_DEMO_OTP || "").replace(/\D/g, "");
  if (!isValidEmail(email) || otp.length !== 6) return null;
  return { email, otp };
}

export function normalizeDisplayName(raw) {
  return String(raw || "").trim().replace(/\s+/g, " ");
}

export function isValidDisplayName(raw) {
  const n = normalizeDisplayName(raw);
  const len = [...n].length;
  return len >= 1 && len <= DISPLAY_NAME_MAX_LEN;
}

export function formatUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.display_name || row.email.split("@")[0] || row.email,
    locale: row.locale || null,
    isAdmin: Number(row.is_admin || 0) === 1,
    createdAt: new Date(Number(row.created_at || Date.now())).toISOString(),
  };
}

export async function ensureUserAndCreateSession(env, { email, preferredName, locale, deviceId, deviceName, platform }) {
  const now = Date.now();
  let userRow = await env.DB.prepare(
    "SELECT id, email, display_name, locale, is_admin, created_at, updated_at FROM users WHERE email = ?"
  )
    .bind(email)
    .first();

  const cleanLocale = typeof locale === "string" && locale.trim() ? locale.trim().slice(0, 24) : null;
  const cleanName = isValidDisplayName(preferredName)
    ? normalizeDisplayName(preferredName)
    : email.split("@")[0] || email;

  if (!userRow) {
    const userId = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO users (id, email, display_name, locale, is_admin, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`
    )
      .bind(userId, email, cleanName, cleanLocale, now, now)
      .run();
    userRow = {
      id: userId,
      email,
      display_name: cleanName,
      locale: cleanLocale,
      is_admin: 0,
      created_at: now,
      updated_at: now,
    };
  } else if (cleanLocale && !userRow.locale) {
    await env.DB.prepare("UPDATE users SET locale = ?, updated_at = ? WHERE id = ?")
      .bind(cleanLocale, now, userRow.id)
      .run();
    userRow.locale = cleanLocale;
  }

  const sessionToken = randomHex(32);
  const tokenHash = await sha256Hex(sessionToken);
  const expiresAtMs = now + SESSION_TTL_MS;
  await env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, email, device_id, device_name, platform, expires_at, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      tokenHash,
      userRow.id,
      email,
      String(deviceId || "").slice(0, 64),
      String(deviceName || "").slice(0, 64),
      String(platform || "web").slice(0, 24),
      expiresAtMs,
      now,
      now
    )
    .run();

  return {
    sessionToken,
    expiresAt: new Date(expiresAtMs).toISOString(),
    user: formatUser(userRow),
  };
}

// 同一后台服务的五款圣经应用矩阵：只换邮件与确认页上的名字，账号与会话 100% 互通
export const APP_BRANDS = {
  askbible: "AskBible.me",
  kandao: "看到 · 圣经世界",
  chadao: "查到",
  tingdao: "听到",
  tovcore: "诗歌 · TovCore",
  selah: "Selah",
};
export function appBrand(raw) {
  const key = String(raw || "").toLowerCase();
  return Object.hasOwn(APP_BRANDS, key) ? key : "askbible";
}

export async function sendOtpEmail(env, email, code, locale, confirmUrl, app = "askbible") {
  const brand = APP_BRANDS[app];
  if (!env.EMAIL && !env.RESEND_API_KEY) {
    if (env.DEV_MODE === "1") return { sent: true, dev: true, devCode: code };
    throw new Error("邮件服务尚未配置 RESEND_API_KEY");
  }
  const isEn = typeof locale === "string" && locale.toLowerCase().startsWith("en");
  // code 为 null：新客户端只走「确认登录」，邮件里不放验证码（JOSHUA 2026-12-02 O-58）
  const subject = isEn
    ? (code ? `Sign in to ${brand} · code ${code}` : `Sign in to ${brand}`)
    : (code ? `登录 ${brand} · 验证码 ${code}` : `登录 ${brand}`);
  const codeBox = code
    ? `<div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px;background:#f0e8d8;border-radius:10px;text-align:center;margin:18px 0;">${code}</div>`
    : "";
  const html = isEn
    ? `<div style="font-family:Georgia,-apple-system,sans-serif;max-width:440px;margin:0 auto;padding:28px;background:#faf6ee;color:#2c241b;border-radius:12px;">
         <h2 style="margin:0 0 12px;font-weight:600;">${brand}</h2>
         <p style="color:#5c5042;font-size:14px;line-height:1.6;">No password needed. Valid for 10 minutes.</p>
         ${confirmUrl ? `<a href="${confirmUrl}" style="display:block;text-align:center;background:#8a5a2b;color:#fff;text-decoration:none;font-size:17px;font-weight:600;padding:14px;border-radius:10px;margin:18px 0 6px;">Confirm sign-in</a>
         <p style="color:#5c5042;font-size:13px;text-align:center;">Then tap the number shown on your sign-in screen.${code ? " Or enter this code:" : ""}</p>` : ""}
         ${codeBox}
         <p style="color:#888;font-size:12px;">If you did not request this, you may ignore this email.</p>
       </div>`
    : `<div style="font-family:-apple-system,BlinkMacSystemFont,serif;max-width:440px;margin:0 auto;padding:28px;background:#faf6ee;color:#2c241b;border-radius:12px;">
         <h2 style="margin:0 0 12px;font-weight:600;">登录 ${brand}</h2>
         <p style="color:#5c5042;font-size:14px;line-height:1.6;">不用设密码，在邮件里点确认就能登录（10 分钟内有效）。</p>
         ${confirmUrl ? `<a href="${confirmUrl}" style="display:block;text-align:center;background:#8a5a2b;color:#fff;text-decoration:none;font-size:17px;font-weight:600;padding:14px;border-radius:10px;margin:18px 0 6px;">确认登录</a>
         <p style="color:#5c5042;font-size:13px;text-align:center;">点开后选和登录屏幕上一样的数字。${code ? "或者输入验证码：" : ""}</p>` : ""}
         ${codeBox}
         <p style="color:#888;font-size:12px;">如果不是您本人操作，请忽略此邮件。</p>
       </div>`;

  // 信仰类 App（AskBible / 查到 / Selah）一律用 askbible.me 发信：走 Cloudflare Email Sending 绑定（不需要 API Key）。
  // 其它工具才用 joshlabs.app（Resend 共用 Key，见 infrastructure-email.md）。
  if (env.EMAIL) {
    try {
      await env.EMAIL.send({
        to: email,
        from: { email: env.FROM_ADDRESS || "login@askbible.me", name: brand },
        subject,
        html,
        text: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
      });
    } catch (e) {
      throw new Error(`发送验证码失败 (Email Sending): ${e?.message || e}`);
    }
    return { sent: true };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `${brand} <login@joshlabs.app>`,
      to: [email],
      subject,
      html,
    }),
  });
  if (!res.ok) {
    throw new Error(`发送验证码失败 (${res.status}): ${await res.text()}`);
  }
  return { sent: true };
}

export async function verifyRawToken(token, env) {
  const clean = String(token || "").trim();
  if (!clean) return null;
  const tokenHash = await sha256Hex(clean);
  const now = Date.now();
  const sess = await env.DB.prepare(
    "SELECT token_hash, user_id, email, expires_at FROM sessions WHERE token_hash = ?"
  )
    .bind(tokenHash)
    .first();
  if (!sess) return null;
  if (Number(sess.expires_at || 0) <= now) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  const userRow = await env.DB.prepare(
    "SELECT id, email, display_name, locale, is_admin, created_at, updated_at FROM users WHERE id = ?"
  )
    .bind(sess.user_id)
    .first();
  if (!userRow) return null;

  const newExpiresAt = now + SESSION_TTL_MS;
  await env.DB.prepare("UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE token_hash = ?")
    .bind(now, newExpiresAt, tokenHash)
    .run();

  return {
    rawToken: clean,
    tokenHash,
    expiresAt: new Date(newExpiresAt).toISOString(),
    userRow,
  };
}

export async function authenticate(request, env, { allowCookie = true } = {}) {
  const auth = request.headers.get("Authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const bearer = auth.slice(7).trim();
    if (bearer) {
      const verified = await verifyRawToken(bearer, env);
      if (verified) return verified;
      // 显式传了失效 Bearer 时不静默回退旧 Cookie，以便客户端准确感知原令牌已注销
      return null;
    }
  }
  if (allowCookie) {
    const cookieToken = readSsoCookieToken(request);
    if (cookieToken) {
      return verifyRawToken(cookieToken, env);
    }
  }
  return null;
}

export function normalizePath(pathname) {
  return pathname.startsWith("/api/sync/") ? pathname.slice("/api/sync".length) : pathname;
}
