// AskBible Sync Worker (Pure JS, ~20KB, Zero Rust/WASM/Supabase bloat, D-44)
// Supports:
// - 6-digit Email OTP via Resend
// - 只留邮箱登录（JOSHUA 2026-12-01「全部只留邮箱」）：Apple / Google 登录与 JWKS 校验已删
// - Multi-device sessions, profile update, atomic account deletion
// - Authoritative single-point server-side reading sync merge
// - Anonymous/authenticated feedback & content corrections

import { mergeSyncBlobs } from "./merge.js";
import { confirmLinkWithEmail, createEmailLink, describeDevice, linkInfo, pollLink } from "./email-link-login.js";
import { renderEmailLinkConfirmPage } from "./email-link-confirm-page.js";
import {
  appendClearSsoSessionCookies,
  appendSsoSessionCookies,
  buildCorsHeaders,
  consumeSsoTicket,
  createSsoTicket,
  ensureSsoTicketsTable,
  readSsoCookieToken,
  sanitizeSsoReturnUrl,
} from "./sso.js";
import { buildCompleteChapterPatch, computeReadingPlanSummary } from "./reading-plan-summary.js";

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 45 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const DISPLAY_NAME_MAX_LEN = 24;

let mcpProposalsTableReady = false;
let chadaoSyncTableReady = false;

// 查到（chadao）同步文档：独立表，不和 AskBible 的 reading_sync_docs 混用（AskBible D-52 / 查到 D-46）。
// 查到客户端自己合并后整份写回（与原 Supabase chadao_sync_documents upsert 同语义），服务端不解析 blobs。
const CHADAO_SYNC_MAX_BYTES = 2 * 1024 * 1024;
async function ensureChadaoSyncTable(env) {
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
async function ensureMcpProposalsTable(env) {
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

function json(data, status = 200, request = null, mutateHeaders = null) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...buildCorsHeaders(request),
  });
  if (typeof mutateHeaders === "function") mutateHeaders(headers);
  return new Response(JSON.stringify(data), { status, headers });
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(byteLength = 32) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateOtpCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1000000).padStart(6, "0");
}

function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getReviewerDemoConfig(env) {
  const email = normalizeEmail(env?.REVIEWER_DEMO_EMAIL || "");
  const otp = String(env?.REVIEWER_DEMO_OTP || "").replace(/\D/g, "");
  if (!isValidEmail(email) || otp.length !== 6) return null;
  return { email, otp };
}

function normalizeDisplayName(raw) {
  return String(raw || "").trim().replace(/\s+/g, " ");
}

function isValidDisplayName(raw) {
  const n = normalizeDisplayName(raw);
  const len = [...n].length;
  return len >= 1 && len <= DISPLAY_NAME_MAX_LEN;
}

function formatUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.display_name || row.email.split("@")[0] || row.email,
    locale: row.locale || null,
    isAdmin: Number(row.is_admin || 0) === 1,
    createdAt: new Date(Number(row.created_at || Date.now())).toISOString(),
  };
}

async function ensureUserAndCreateSession(env, { email, preferredName, locale, deviceId, deviceName, platform }) {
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
const APP_BRANDS = {
  askbible: "AskBible.me",
  kandao: "看到 · 圣经世界",
  chadao: "查到",
  tingdao: "听到",
  tovcore: "诗歌 · TovCore",
  selah: "Selah",
};
function appBrand(raw) {
  const key = String(raw || "").toLowerCase();
  return Object.hasOwn(APP_BRANDS, key) ? key : "askbible";
}

async function sendOtpEmail(env, email, code, locale, confirmUrl, app = "askbible") {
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

async function verifyRawToken(token, env) {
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

async function authenticate(request, env, { allowCookie = true } = {}) {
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

function normalizePath(pathname) {
  return pathname.startsWith("/api/sync/") ? pathname.slice("/api/sync".length) : pathname;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
    }
    const url = new URL(request.url);
    const path = normalizePath(url.pathname);
    const respond = (data, status = 200, mutateHeaders = null) => json(data, status, request, mutateHeaders);

    try {
      if (request.method === "GET" && (path === "/healthz.txt" || path === "/health" || path === "/")) {
        return new Response("ok\n", {
          status: 200,
          headers: { "Content-Type": "text/plain; charset=utf-8", ...buildCorsHeaders(request) },
        });
      }

      // 1. Send 6-digit Email OTP / Link
      if (request.method === "POST" && path === "/v1/auth/otp/send") {
        const body = await request.json().catch(() => ({}));
        const email = normalizeEmail(body.email);
        if (!isValidEmail(email)) {
          return respond({ ok: false, code: "invalid_email", error: "请输入有效的邮箱地址。" }, 400);
        }
        const demo = getReviewerDemoConfig(env);
        if (demo && email === demo.email) {
          return respond({
            ok: true,
            email,
            expiresInSec: Math.floor(OTP_TTL_MS / 1000),
          });
        }
        const now = Date.now();
        const existing = await env.DB.prepare("SELECT created_at FROM otp_codes WHERE email = ?")
          .bind(email)
          .first();
        if (existing && now - Number(existing.created_at || 0) < OTP_COOLDOWN_MS) {
          const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - Number(existing.created_at))) / 1000);
          return respond({ ok: false, code: "rate_limited", error: `发送过于频繁，请 ${waitSec} 秒后再试。` }, 429);
        }
        // 新客户端带 link:true → 不发验证码；库里存一个猜不中的非数字串占冷却位（旧版 App 仍走 6 位码）
        const linkOnly = body.link === true;
        const code = linkOnly ? `x-${crypto.randomUUID()}` : generateOtpCode();
        const codeHash = await sha256Hex(`${email}:${code}`);
        await env.DB.prepare(
          `INSERT INTO otp_codes (email, code_hash, expires_at, attempts, created_at)
           VALUES (?, ?, ?, 0, ?)
           ON CONFLICT(email) DO UPDATE SET
             code_hash = excluded.code_hash,
             expires_at = excluded.expires_at,
             attempts = 0,
             created_at = excluded.created_at`
        )
          .bind(email, codeHash, now + OTP_TTL_MS, now)
          .run();

        const link = await createEmailLink(env.DB, email, describeDevice(request));
        const confirmBase = `${url.origin}${url.pathname.startsWith("/api/sync/") ? "/api/sync" : ""}`;
        const app = appBrand(body.app);
        const confirmUrl = `${confirmBase}/v1/auth/confirm#t=${link.linkToken}${app === "askbible" ? "" : `&app=${app}`}`;
        const delivery = await sendOtpEmail(env, email, linkOnly ? null : code, body.locale, confirmUrl, app);
        return respond({
          ok: true,
          email,
          expiresInSec: Math.floor(OTP_TTL_MS / 1000),
          pendingId: link.pendingId,
          pick: link.pick,
          ...(delivery.dev ? { ...(delivery.devCode ? { devCode: delivery.devCode } : {}), devLinkToken: link.linkToken } : {}),
        });
      }

      // 1b. 邮件「确认登录」：确认页 / 取三个数 / 点一个（点对时同步在确认浏览器种下 .askbible.me 根域 SSO Cookie）
      if (request.method === "GET" && path === "/v1/auth/confirm") {
        return renderEmailLinkConfirmPage();
      }
      if (request.method === "POST" && path === "/v1/auth/link-info") {
        const body = await request.json().catch(() => ({}));
        return respond(await linkInfo(env.DB, String(body.token ?? "")));
      }
      if (request.method === "POST" && path === "/v1/auth/link-confirm") {
        const body = await request.json().catch(() => ({}));
        const confirmed = await confirmLinkWithEmail(env.DB, String(body.token ?? ""), Number(body.pick));
        if (confirmed.result === "ok" && confirmed.email) {
          const ssoSession = await ensureUserAndCreateSession(env, {
            email: confirmed.email,
            deviceName: describeDevice(request),
            platform: "web-sso",
          });
          return respond({ result: "ok" }, 200, (h) => appendSsoSessionCookies(h, request.url, ssoSession.sessionToken));
        }
        return respond({ result: confirmed.result });
      }

      // 2. Verify 6-digit Email OTP / Poll Link
      if (request.method === "POST" && path === "/v1/auth/otp/verify") {
        const body = await request.json().catch(() => ({}));
        const rawCode = String(body.code || body.token || "").replace(/\D/g, "");
        if (!rawCode && typeof body.pendingId === "string" && body.pendingId) {
          const polled = await pollLink(env.DB, body.pendingId);
          if (polled === "pending") return respond({ ok: false, code: "link_pending", error: "等待在邮件里确认。" }, 409);
          if (polled === "expired") return respond({ ok: false, code: "link_login_expired", error: "确认链接已失效，请输入验证码或重发。" }, 401);
          const session = await ensureUserAndCreateSession(env, {
            email: polled.email,
            preferredName: body.displayName || body.name || "",
            locale: body.locale,
            deviceId: body.deviceId,
            deviceName: body.deviceName,
            platform: body.platform || "web",
          });
          return respond({ ok: true, ...session }, 200, (h) =>
            appendSsoSessionCookies(h, request.url, session.sessionToken)
          );
        }
        const email = normalizeEmail(body.email);
        const code = rawCode;
        if (!isValidEmail(email) || code.length !== 6) {
          return respond({ ok: false, code: "invalid_otp", error: "请输入有效的邮箱与 6 位数字验证码。" }, 400);
        }
        const demo = getReviewerDemoConfig(env);
        if (demo && email === demo.email) {
          const expectedDemoHash = await sha256Hex(`demo:${demo.email}:${demo.otp}`);
          const actualDemoHash = await sha256Hex(`demo:${email}:${code}`);
          if (actualDemoHash !== expectedDemoHash) {
            return respond({ ok: false, code: "invalid_otp", error: "验证码不正确，请核对后重试。" }, 401);
          }
          const session = await ensureUserAndCreateSession(env, {
            email,
            preferredName: body.displayName || body.name || "App Reviewer",
            locale: body.locale || "en",
            deviceId: body.deviceId,
            deviceName: body.deviceName,
            platform: body.platform || "android",
          });
          return respond({ ok: true, ...session }, 200, (h) =>
            appendSsoSessionCookies(h, request.url, session.sessionToken)
          );
        }
        const now = Date.now();
        const otpRow = await env.DB.prepare(
          "SELECT code_hash, expires_at, attempts FROM otp_codes WHERE email = ?"
        )
          .bind(email)
          .first();
        if (!otpRow || Number(otpRow.expires_at || 0) < now) {
          return respond({ ok: false, code: "otp_expired", error: "验证码已过期，请重新获取。" }, 400);
        }
        if (Number(otpRow.attempts || 0) >= MAX_OTP_ATTEMPTS) {
          await env.DB.prepare("DELETE FROM otp_codes WHERE email = ?").bind(email).run();
          return respond({ ok: false, code: "otp_too_many_attempts", error: "尝试次数过多，请重新获取验证码。" }, 400);
        }
        const expectedHash = await sha256Hex(`${email}:${code}`);
        if (expectedHash !== otpRow.code_hash) {
          await env.DB.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE email = ?")
            .bind(email)
            .run();
          return respond({ ok: false, code: "invalid_otp", error: "验证码不正确，请核对后重试。" }, 401);
        }
        await env.DB.prepare("DELETE FROM otp_codes WHERE email = ?").bind(email).run();

        const session = await ensureUserAndCreateSession(env, {
          email,
          preferredName: body.displayName || body.name || "",
          locale: body.locale,
          deviceId: body.deviceId,
          deviceName: body.deviceName,
          platform: body.platform || "web",
        });
        return respond({ ok: true, ...session }, 200, (h) =>
          appendSsoSessionCookies(h, request.url, session.sessionToken)
        );
      }

      // 3. 跨子域 / 跨应用统一通行证 SSO 探测、一次性免登票据与跨域顶层授权跳转
      if (request.method === "GET" && path === "/v1/auth/sso") {
        const cookieToken = readSsoCookieToken(request);
        const cookieAuth = cookieToken ? await verifyRawToken(cookieToken, env) : null;
        const authHeader = request.headers.get("Authorization") || "";
        const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
        const bearerAuth = bearerToken ? await verifyRawToken(bearerToken, env) : null;

        // 优先使用根域共享 Cookie（保证另一站切换账号时全矩阵同步切换）；若尚无 Cookie 则把存量本机 Bearer 回种进根域 Cookie
        const active = cookieAuth || bearerAuth;
        if (!active) {
          const hadStaleToken = Boolean(cookieToken || bearerToken);
          return respond(
            { ok: true, signedIn: false, ...(hadStaleToken ? { revoked: true } : {}) },
            200,
            cookieToken ? (h) => appendClearSsoSessionCookies(h, request.url) : null
          );
        }
        return respond(
          {
            ok: true,
            signedIn: true,
            sessionToken: active.rawToken,
            expiresAt: active.expiresAt,
            user: formatUser(active.userRow),
          },
          200,
          (h) => appendSsoSessionCookies(h, request.url, active.rawToken)
        );
      }

      if (request.method === "POST" && path === "/v1/auth/sso/ticket") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        const issued = await createSsoTicket(env, {
          userId: auth.userRow.id,
          email: auth.userRow.email,
        });
        return respond({ ok: true, ...issued });
      }

      if (request.method === "POST" && path === "/v1/auth/sso/exchange") {
        const body = await request.json().catch(() => ({}));
        const consumed = await consumeSsoTicket(env, body.ticket);
        if (!consumed) {
          return respond({ ok: false, code: "invalid_sso_ticket", error: "免登票据已过期或已使用。" }, 401);
        }
        const session = await ensureUserAndCreateSession(env, {
          email: consumed.email,
          locale: body.locale,
          deviceId: body.deviceId,
          deviceName: body.deviceName || describeDevice(request),
          platform: body.platform || "web-sso",
        });
        return respond({ ok: true, ...session }, 200, (h) =>
          appendSsoSessionCookies(h, request.url, session.sessionToken)
        );
      }

      if (request.method === "GET" && path === "/v1/auth/sso/authorize") {
        const returnUrl = sanitizeSsoReturnUrl(url.searchParams.get("return_to") || "");
        if (!returnUrl) {
          return respond({ ok: false, code: "invalid_return_to", error: "不支持的回跳地址。" }, 400);
        }
        const cookieToken = readSsoCookieToken(request);
        const cookieAuth = cookieToken ? await verifyRawToken(cookieToken, env) : null;
        const hashParams = new URLSearchParams(returnUrl.hash.replace(/^#/, ""));
        if (cookieAuth) {
          const issued = await createSsoTicket(env, {
            userId: cookieAuth.userRow.id,
            email: cookieAuth.userRow.email,
          });
          hashParams.set("sso", issued.ticket);
        } else {
          hashParams.set("sso", "none");
        }
        returnUrl.hash = hashParams.toString();
        return new Response(null, {
          status: 302,
          headers: {
            Location: returnUrl.toString(),
            "Cache-Control": "private, no-store",
          },
        });
      }

      // 4. Get Current Session
      if (request.method === "GET" && path === "/v1/auth/session") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "登录已失效。" }, 401);
        return respond(
          { ok: true, expiresAt: auth.expiresAt, user: formatUser(auth.userRow) },
          200,
          (h) => appendSsoSessionCookies(h, request.url, auth.rawToken)
        );
      }

      // 5. Update Profile Display Name / Locale
      if (request.method === "PATCH" && path === "/v1/auth/profile") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        const body = await request.json().catch(() => ({}));
        let nextName = auth.userRow.display_name;
        if (typeof body.name === "string") {
          if (!isValidDisplayName(body.name)) {
            return respond({ ok: false, code: "invalid_name", error: "昵称长度需在 1–24 个字符之间。" }, 400);
          }
          nextName = normalizeDisplayName(body.name);
        }
        const nextLocale =
          typeof body.locale === "string" && body.locale.trim()
            ? body.locale.trim().slice(0, 24)
            : auth.userRow.locale;
        await env.DB.prepare("UPDATE users SET display_name = ?, locale = ?, updated_at = ? WHERE id = ?")
          .bind(nextName, nextLocale, Date.now(), auth.userRow.id)
          .run();
        return respond({
          ok: true,
          user: formatUser({ ...auth.userRow, display_name: nextName, locale: nextLocale }),
        });
      }

      // 6. Logout Current Device & Root-Domain SSO Cookie
      if (request.method === "POST" && path === "/v1/auth/logout") {
        const cookieToken = readSsoCookieToken(request);
        const authHeader = request.headers.get("Authorization") || "";
        const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
        const hashes = new Set();
        if (bearerToken) hashes.add(await sha256Hex(bearerToken));
        if (cookieToken) hashes.add(await sha256Hex(cookieToken));
        for (const h of hashes) {
          await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(h).run();
        }
        return respond({ ok: true }, 200, (h) => appendClearSsoSessionCookies(h, request.url));
      }

      // 7. Atomic Account Deletion
      if (request.method === "DELETE" && path === "/v1/auth/account") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        if (Number(auth.userRow.is_admin || 0) === 1) {
          return respond({ ok: false, code: "admin_protected", error: "管理员账号不支持在此注销。" }, 403);
        }
        const uid = auth.userRow.id;
        await ensureChadaoSyncTable(env);
        await ensureSsoTicketsTable(env);
        await env.DB.batch([
          env.DB.prepare("DELETE FROM sso_tickets WHERE user_id = ?").bind(uid),
          env.DB.prepare("DELETE FROM chadao_sync_docs WHERE user_id = ?").bind(uid),
          env.DB.prepare("DELETE FROM mcp_proposals WHERE user_id = ?").bind(uid),
          env.DB.prepare("DELETE FROM reading_sync_docs WHERE user_id = ?").bind(uid),
          env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid),
          env.DB.prepare("DELETE FROM users WHERE id = ?").bind(uid),
        ]);
        return respond({ ok: true }, 200, (h) => appendClearSsoSessionCookies(h, request.url));
      }

      // 8a. 权威读经计划与进度摘要（供看到 / 查到 / 听到 / AskBible 全矩阵读取同一套读经计划）
      if (request.method === "GET" && path === "/v1/sync/reading/summary") {
        const tzDate = url.searchParams.get("tzDate") || undefined;
        const auth = await authenticate(request, env);
        if (!auth) {
          // 未登录时也可取当日默认循环计划只读预览（signedIn: false）
          if (url.searchParams.get("preview") === "1") {
            const summary = await computeReadingPlanSummary({}, { tzDate });
            return respond({ ok: true, signedIn: false, summary });
          }
          return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        }
        const uid = auth.userRow.id;
        const row = await env.DB.prepare(
          "SELECT schema_version, revision, blobs_json, updated_at FROM reading_sync_docs WHERE user_id = ?"
        )
          .bind(uid)
          .first();
        const blobs = row ? JSON.parse(row.blobs_json || "{}") : {};
        const summary = await computeReadingPlanSummary(blobs, { tzDate });
        return respond({
          ok: true,
          signedIn: true,
          user: formatUser(auth.userRow),
          revision: row?.revision || null,
          updatedAt: row ? new Date(Number(row.updated_at || Date.now())).toISOString() : null,
          summary,
        });
      }

      // 8a-2. 权威单章读完打卡（AskBible 与「看到」读完/听完双向自动打卡，联动今日计划与习惯日历）
      if (request.method === "POST" && path === "/v1/sync/reading/complete-chapter") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        const body = await request.json().catch(() => ({}));
        const uid = auth.userRow.id;
        const tzDate = typeof body.tzDate === "string" ? body.tzDate : undefined;

        const MAX_CAS_ATTEMPTS = 5;
        for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
          const existing = await env.DB.prepare(
            "SELECT schema_version, revision, blobs_json FROM reading_sync_docs WHERE user_id = ?"
          )
            .bind(uid)
            .first();
          const baseBlobs = existing ? JSON.parse(existing.blobs_json || "{}") : {};
          const now = Date.now();
          const patchBlobs = await buildCompleteChapterPatch(baseBlobs, {
            bookId: body.bookId,
            chapter: body.chapter,
            tzDate,
            nowMs: now,
            updateLastPosition: body.updateLastPosition !== false,
          });
          if (!patchBlobs) {
            return respond({ ok: false, code: "invalid_chapter", error: "无效的书卷或章号。" }, 400);
          }
          const mergedBlobs = mergeSyncBlobs(baseBlobs, patchBlobs, now);
          const revision = `${now}-${randomHex(4)}`;
          const blobsJson = JSON.stringify(mergedBlobs);
          const res = existing
            ? await env.DB.prepare(
                "UPDATE reading_sync_docs SET revision = ?, blobs_json = ?, updated_at = ? WHERE user_id = ? AND revision = ?"
              )
                .bind(revision, blobsJson, now, uid, existing.revision)
                .run()
            : await env.DB.prepare(
                "INSERT INTO reading_sync_docs (user_id, schema_version, revision, blobs_json, updated_at) VALUES (?, 1, ?, ?, ?) ON CONFLICT(user_id) DO NOTHING"
              )
                .bind(uid, revision, blobsJson, now)
                .run();

          if (Number(res?.meta?.changes || 0) > 0) {
            const summary = await computeReadingPlanSummary(mergedBlobs, { tzDate, nowMs: now });
            return respond({
              ok: true,
              revision,
              updatedAt: new Date(now).toISOString(),
              summary,
            });
          }
        }
        return respond({ ok: false, code: "sync_conflict", error: "并发同步冲突，请重试。" }, 409);
      }

      // 8. Authoritative Single-Point Reading Sync
      if (path === "/v1/sync/reading") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        const uid = auth.userRow.id;

        if (request.method === "GET") {
          const row = await env.DB.prepare(
            "SELECT schema_version, revision, blobs_json, updated_at FROM reading_sync_docs WHERE user_id = ?"
          )
            .bind(uid)
            .first();
          if (!row) return respond({ ok: true, doc: null });
          return respond({
            ok: true,
            doc: {
              schemaVersion: Number(row.schema_version || 1),
              userId: uid,
              revision: row.revision,
              updatedAt: new Date(Number(row.updated_at || Date.now())).toISOString(),
              blobs: JSON.parse(row.blobs_json || "{}"),
            },
          });
        }

        if (request.method === "POST") {
          const body = await request.json().catch(() => ({}));
          const incomingBlobs = body && typeof body.blobs === "object" && body.blobs ? body.blobs : {};
          const MAX_CAS_ATTEMPTS = 5;
          for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
            const existing = await env.DB.prepare(
              "SELECT schema_version, revision, blobs_json FROM reading_sync_docs WHERE user_id = ?"
            )
              .bind(uid)
              .first();
            const baseBlobs =
              body.replace === true || !existing ? {} : JSON.parse(existing.blobs_json || "{}");
            const now = Date.now();
            const mergedBlobs = mergeSyncBlobs(baseBlobs, incomingBlobs, now);
            const revision = `${now}-${randomHex(4)}`;
            const blobsJson = JSON.stringify(mergedBlobs);
            const res = existing
              ? await env.DB.prepare(
                  "UPDATE reading_sync_docs SET revision = ?, blobs_json = ?, updated_at = ? WHERE user_id = ? AND revision = ?"
                )
                  .bind(revision, blobsJson, now, uid, existing.revision)
                  .run()
              : await env.DB.prepare(
                  "INSERT INTO reading_sync_docs (user_id, schema_version, revision, blobs_json, updated_at) VALUES (?, 1, ?, ?, ?) ON CONFLICT(user_id) DO NOTHING"
                )
                  .bind(uid, revision, blobsJson, now)
                  .run();

            if (Number(res?.meta?.changes || 0) > 0) {
              return respond({
                ok: true,
                doc: {
                  schemaVersion: Number(existing?.schema_version || 1),
                  userId: uid,
                  revision,
                  updatedAt: new Date(now).toISOString(),
                  blobs: mergedBlobs,
                },
              });
            }
          }
          return respond({ ok: false, code: "sync_conflict", error: "并发同步冲突，请重试。" }, 409);
        }
      }

      // 8b. 查到同步文档（客户端合并后整份写回，最后写入为准）
      if (path === "/v1/sync/chadao") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        const uid = auth.userRow.id;
        await ensureChadaoSyncTable(env);
        if (request.method === "GET") {
          const row = await env.DB.prepare(
            "SELECT schema_version, revision, blobs_json, updated_at FROM chadao_sync_docs WHERE user_id = ?"
          )
            .bind(uid)
            .first();
          if (!row) return respond({ ok: true, doc: null });
          return respond({
            ok: true,
            doc: {
              schemaVersion: Number(row.schema_version || 1),
              userId: uid,
              revision: row.revision,
              updatedAt: new Date(Number(row.updated_at || Date.now())).toISOString(),
              blobs: JSON.parse(row.blobs_json || "{}"),
            },
          });
        }
        if (request.method === "PUT" || request.method === "POST") {
          const body = await request.json().catch(() => null);
          const blobs = body && typeof body.blobs === "object" && body.blobs && !Array.isArray(body.blobs) ? body.blobs : null;
          if (!blobs) return respond({ ok: false, code: "invalid_body", error: "缺少 blobs。" }, 400);
          const blobsJson = JSON.stringify(blobs);
          if (blobsJson.length > CHADAO_SYNC_MAX_BYTES) {
            return respond({ ok: false, code: "too_large", error: "同步数据过大。" }, 413);
          }
          const now = Date.now();
          const revision =
            typeof body.revision === "string" && body.revision.trim() ? body.revision.trim().slice(0, 64) : `${now}-${randomHex(4)}`;
          await env.DB.prepare(
            `INSERT INTO chadao_sync_docs (user_id, schema_version, revision, blobs_json, updated_at) VALUES (?, 1, ?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET revision = excluded.revision, blobs_json = excluded.blobs_json, updated_at = excluded.updated_at`
          )
            .bind(uid, revision, blobsJson, now)
            .run();
          return respond({
            ok: true,
            doc: { schemaVersion: 1, userId: uid, revision, updatedAt: new Date(now).toISOString(), blobs },
          });
        }
        return respond({ ok: false, code: "method_not_allowed" }, 405);
      }

      // 9. Feedback & Content Corrections
      if (request.method === "POST" && (path === "/v1/feedback" || path === "/v1/corrections")) {
        const body = await request.json().catch(() => ({}));
        const message = String(body.message || "").trim();
        if (!message || message.length > 8000) {
          return respond({ ok: false, error: "内容不能为空且不超过 8000 字。" }, 400);
        }
        const kind = path === "/v1/feedback" ? "feedback" : "correction";
        const id = crypto.randomUUID();
        const now = Date.now();
        const email = typeof body.email === "string" ? body.email.trim().slice(0, 160) : null;
        const locale = typeof body.locale === "string" ? body.locale.trim().slice(0, 24) : null;
        await env.DB.prepare(
          "INSERT INTO feedback_items (id, kind, email, locale, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)"
        )
          .bind(id, kind, email, locale, JSON.stringify(body), now)
          .run();
        return respond({ ok: true, id });
      }

      // 10. Open MCP Personal Summary & Two-Stage Write Proposal Inbox
      // Read: Tier 1 (authenticated user only). Write: Tier 2 (pending proposal -> in-app confirm).
      if (request.method === "GET" && path === "/v1/mcp/summary") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        await ensureMcpProposalsTable(env);
        const uid = auth.userRow.id;
        const docRow = await env.DB.prepare(
          "SELECT revision, blobs_json, updated_at FROM reading_sync_docs WHERE user_id = ?"
        )
          .bind(uid)
          .first();
        const blobs = docRow ? JSON.parse(docRow.blobs_json || "{}") : {};
        const bookmarksMap = blobs.bookmarks?.value && typeof blobs.bookmarks.value === "object"
          ? blobs.bookmarks.value
          : blobs.bookmarks && typeof blobs.bookmarks === "object" ? blobs.bookmarks : {};
        const activeBookmarks = Object.entries(bookmarksMap)
          .filter(([, v]) => v && typeof v === "object" && v.deleted !== true)
          .map(([key, v]) => ({
            key,
            bookId: v.bookId || key.split(":")[0] || "",
            chapter: Number(v.chapter || key.split(":")[1] || 0),
            verse: v.verse ? Number(v.verse) : null,
            note: typeof v.note === "string" ? v.note.slice(0, 200) : "",
            savedAt: Number(v.savedAt || 0),
          }))
          .sort((a, b) => b.savedAt - a.savedAt)
          .slice(0, 10);

        const pendingRes = await env.DB.prepare(
          "SELECT COUNT(*) AS cnt FROM mcp_proposals WHERE user_id = ? AND status = 'pending'"
        )
          .bind(uid)
          .first()
          .catch(() => ({ cnt: 0 }));

        const completionVal = blobs.chapterCompletion?.value ?? blobs.chapterCompletion;
        const completedCount = Array.isArray(completionVal?.completed)
          ? completionVal.completed.length
          : completionVal && typeof completionVal === "object"
            ? Object.values(completionVal).filter((v) => v && typeof v === "object" && v.done !== false).length
            : 0;

        return respond({
          ok: true,
          user: { id: uid, name: auth.userRow.display_name },
          lastPosition: blobs.lastPosition?.value || blobs.lastPosition || null,
          readTranslation: blobs.readTranslation?.value || blobs.readTranslation || "cuv-simp",
          readingPlanPrefs: blobs.readingPlanPrefs?.value || blobs.readingPlanPrefs || null,
          todayReadingDone: blobs.todayReadingDone?.value || blobs.todayReadingDone || null,
          completedChaptersCount: completedCount,
          recentBookmarks: activeBookmarks,
          pendingProposalsCount: Number(pendingRes?.cnt || 0),
          updatedAt: docRow ? new Date(Number(docRow.updated_at || Date.now())).toISOString() : null,
        });
      }

      if (path === "/v1/mcp/proposals") {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        await ensureMcpProposalsTable(env);
        const uid = auth.userRow.id;

        if (request.method === "GET") {
          const statusFilter = url.searchParams.get("status") || "pending";
          const rows =
            statusFilter === "all"
              ? await env.DB.prepare(
                  "SELECT id, action, payload_json, summary, source_agent, status, created_at, resolved_at FROM mcp_proposals WHERE user_id = ? ORDER BY created_at DESC LIMIT 30"
                )
                  .bind(uid)
                  .all()
              : await env.DB.prepare(
                  "SELECT id, action, payload_json, summary, source_agent, status, created_at, resolved_at FROM mcp_proposals WHERE user_id = ? AND status = ? ORDER BY created_at DESC LIMIT 30"
                )
                  .bind(uid, statusFilter)
                  .all();

          const proposals = (rows?.results || []).map((r) => ({
            id: r.id,
            action: r.action,
            payload: JSON.parse(r.payload_json || "{}"),
            summary: r.summary,
            sourceAgent: r.source_agent,
            status: r.status,
            createdAt: new Date(Number(r.created_at || Date.now())).toISOString(),
            resolvedAt: r.resolved_at ? new Date(Number(r.resolved_at)).toISOString() : null,
          }));
          return respond({ ok: true, proposals });
        }

        if (request.method === "POST") {
          const body = await request.json().catch(() => ({}));
          const action = String(body.action || "").trim();
          const allowed = new Set(["add_bookmark", "switch_reading_plan", "mark_chapter_read"]);
          if (!allowed.has(action)) {
            return respond({ ok: false, code: "invalid_action", error: "不支持的提案动作。" }, 400);
          }
          const payload = body.payload && typeof body.payload === "object" ? body.payload : {};
          const summary = String(body.summary || action).trim().slice(0, 200);
          const sourceAgent = String(body.sourceAgent || "External AI").trim().slice(0, 48);
          const id = crypto.randomUUID();
          const now = Date.now();
          await env.DB.prepare(
            `INSERT INTO mcp_proposals (id, user_id, action, payload_json, summary, source_agent, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
          )
            .bind(id, uid, action, JSON.stringify(payload), summary, sourceAgent, now)
            .run();

          return respond({
            ok: true,
            proposal: {
              id,
              action,
              payload,
              summary,
              sourceAgent,
              status: "pending",
              createdAt: new Date(now).toISOString(),
            },
          });
        }
      }

      const proposalActionMatch = path.match(/^\/v1\/mcp\/proposals\/([a-zA-Z0-9-]+)\/(approve|reject)$/);
      if (request.method === "POST" && proposalActionMatch) {
        const auth = await authenticate(request, env);
        if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
        await ensureMcpProposalsTable(env);
        const uid = auth.userRow.id;
        const [, proposalId, decision] = proposalActionMatch;

        const row = await env.DB.prepare(
          "SELECT id, action, payload_json, summary, source_agent, status FROM mcp_proposals WHERE id = ? AND user_id = ?"
        )
          .bind(proposalId, uid)
          .first();
        if (!row) return respond({ ok: false, code: "not_found", error: "提案不存在。" }, 404);
        if (row.status !== "pending") {
          return respond({ ok: true, status: row.status, alreadyResolved: true });
        }

        const now = Date.now();
        if (decision === "reject") {
          await env.DB.prepare("UPDATE mcp_proposals SET status = 'rejected', resolved_at = ? WHERE id = ? AND user_id = ?")
            .bind(now, proposalId, uid)
            .run();
          return respond({ ok: true, id: proposalId, status: "rejected" });
        }

        // Approve: build minimal sync patch and merge atomically into reading_sync_docs
        const nowIso = new Date(now).toISOString();
        const payload = JSON.parse(row.payload_json || "{}");
        const patchBlobs = {};
        if (row.action === "add_bookmark" && payload.bookId && payload.chapter) {
          const bKey = payload.verse
            ? `${String(payload.bookId).toUpperCase()}:${Number(payload.chapter)}:${Number(payload.verse)}`
            : `${String(payload.bookId).toUpperCase()}:${Number(payload.chapter)}`;
          patchBlobs.bookmarks = {
            updatedAt: nowIso,
            value: {
              [bKey]: {
                bookId: String(payload.bookId).toUpperCase(),
                chapter: Number(payload.chapter),
                ...(payload.verse ? { verse: Number(payload.verse) } : {}),
                ...(payload.note ? { note: String(payload.note).slice(0, 500) } : {}),
                savedAt: now,
                source: "mcp_proposal",
              },
            },
          };
        } else if (row.action === "mark_chapter_read" && payload.bookId && payload.chapter) {
          const cKey = `${String(payload.bookId).toUpperCase()}:${Number(payload.chapter)}`;
          patchBlobs.chapterCompletion = {
            updatedAt: nowIso,
            value: { version: 1, completed: [cKey] },
          };
        } else if (row.action === "switch_reading_plan" && payload.planId) {
          patchBlobs.readingPlanPrefs = {
            updatedAt: nowIso,
            value: {
              version: 1,
              planId: String(payload.planId),
              anchor: "from-today",
              startedOn: nowIso.slice(0, 10),
              chosen: true,
              selectedAt: nowIso,
            },
          };
        }

        const existing = await env.DB.prepare(
          "SELECT schema_version, revision, blobs_json FROM reading_sync_docs WHERE user_id = ?"
        )
          .bind(uid)
          .first();
        const baseBlobs = existing ? JSON.parse(existing.blobs_json || "{}") : {};
        const mergedBlobs = mergeSyncBlobs(baseBlobs, patchBlobs, now);
        const revision = `${now}-${randomHex(4)}`;
        const blobsJson = JSON.stringify(mergedBlobs);

        if (existing) {
          await env.DB.prepare(
            "UPDATE reading_sync_docs SET revision = ?, blobs_json = ?, updated_at = ? WHERE user_id = ?"
          )
            .bind(revision, blobsJson, now, uid)
            .run();
        } else {
          await env.DB.prepare(
            "INSERT INTO reading_sync_docs (user_id, schema_version, revision, blobs_json, updated_at) VALUES (?, 1, ?, ?, ?)"
          )
            .bind(uid, revision, blobsJson, now)
            .run();
        }

        await env.DB.prepare("UPDATE mcp_proposals SET status = 'approved', resolved_at = ? WHERE id = ? AND user_id = ?")
          .bind(now, proposalId, uid)
          .run();

        return respond({ ok: true, id: proposalId, status: "approved", revision });
      }

      return respond({ ok: false, error: "Not Found" }, 404);
    } catch (err) {
      return respond({ ok: false, error: err instanceof Error ? err.message : String(err) }, 500);
    }
  },
};
