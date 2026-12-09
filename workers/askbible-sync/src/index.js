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

import {
  APP_BRANDS,
  CHADAO_SYNC_MAX_BYTES,
  DISPLAY_NAME_MAX_LEN,
  MAX_OTP_ATTEMPTS,
  OTP_COOLDOWN_MS,
  OTP_TTL_MS,
  SESSION_TTL_MS,
  appBrand,
  authenticate,
  ensureChadaoSyncTable,
  ensureMcpProposalsTable,
  ensureUserAndCreateSession,
  formatUser,
  generateOtpCode,
  getReviewerDemoConfig,
  isValidDisplayName,
  isValidEmail,
  json,
  normalizeDisplayName,
  normalizeEmail,
  normalizePath,
  randomHex,
  sendOtpEmail,
  sha256Hex,
  verifyRawToken,
} from "./shared.js";
import { handleMcpProposalRoutes } from "./mcp-proposals.js";

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
    }
    const url = new URL(request.url);
    const path = normalizePath(url.pathname);
    const respond = (data, status = 200, mutateHeaders = null) => json(data, status, request, mutateHeaders);

    try {
      if ((request.method === "GET" || request.method === "HEAD") && (path === "/healthz.txt" || path === "/health" || path === "/")) {
        return new Response(request.method === "HEAD" ? null : "ok\n", {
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

      const mcpResponse = await handleMcpProposalRoutes(request, env, url, path, respond);
      if (mcpResponse) return mcpResponse;

      return respond({ ok: false, error: "Not Found" }, 404);
    } catch (err) {
      return respond({ ok: false, error: err instanceof Error ? err.message : String(err) }, 500);
    }
  },
};
