import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import worker from "../../workers/askbible-sync/src/index.js";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

function createSqliteD1() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(fs.readFileSync(path.resolve(__dirname, "../../workers/askbible-sync/schema.sql"), "utf8"));
  const stmt = (sql: string, bound: unknown[] = []): any => ({
    bind: (...v: unknown[]) => stmt(sql, v),
    first: async () => (sqlite.prepare(sql).get(...(bound as never[])) as object) ?? null,
    run: async () => {
      const r = sqlite.prepare(sql).run(...(bound as never[]));
      return { success: true, meta: { changes: Number(r.changes) } };
    },
    all: async () => ({ success: true, results: sqlite.prepare(sql).all(...(bound as never[])) }),
  });
  return {
    prepare: (sql: string) => stmt(sql),
    async batch(list: any[]) {
      sqlite.exec("BEGIN");
      try {
        const out = [];
        for (const s of list) out.push(await s.run());
        sqlite.exec("COMMIT");
        return out;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

const BASE = "https://sync.askbible.me";
const newEnv = () => ({ DB: createSqliteD1(), DEV_MODE: "1" });

function extractCookieValue(res: Response, name: string): string | null {
  const raw = res.headers.get("set-cookie") || "";
  const m = new RegExp(`${name}=([a-f0-9]{64})`).exec(raw);
  return m ? m[1]! : null;
}

describe("统一通行证 SSO 与五应用读经计划同步", () => {
  it("一处登录种下 .askbible.me 共享 Cookie，看到/查到/听到免登即通，一处退出同步清空", async () => {
    const env = newEnv();
    const sendRes = await worker.fetch(
      new Request(`${BASE}/v1/auth/otp/send`, {
        method: "POST",
        headers: { "content-type": "application/json", Origin: "https://askbible.me" },
        body: JSON.stringify({ email: "pilgrim@example.com", app: "kandao", link: true }),
      }),
      env as never,
    );
    expect(sendRes.status).toBe(200);
    expect(sendRes.headers.get("access-control-allow-origin")).toBe("https://askbible.me");
    expect(sendRes.headers.get("access-control-allow-credentials")).toBe("true");
    const sent = (await sendRes.json()) as { pendingId: string; pick: number; devLinkToken: string };

    const confirmRes = await worker.fetch(
      new Request(`${BASE}/v1/auth/link-confirm`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: sent.devLinkToken, pick: sent.pick }),
      }),
      env as never,
    );
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.headers.get("set-cookie")).toContain("Domain=.askbible.me");

    const verifyRes = await worker.fetch(
      new Request(`${BASE}/v1/auth/otp/verify`, {
        method: "POST",
        headers: { "content-type": "application/json", Origin: "https://askbible.me" },
        body: JSON.stringify({ pendingId: sent.pendingId }),
      }),
      env as never,
    );
    expect(verifyRes.status).toBe(200);
    const cookieToken = extractCookieValue(verifyRes, "ab_sso");
    expect(cookieToken).toBeTruthy();

    // 在 kd.askbible.me 仅凭根域 Cookie 自动登录
    const ssoRes = await worker.fetch(
      new Request(`${BASE}/v1/auth/sso`, {
        method: "GET",
        headers: { Origin: "https://kd.askbible.me", Cookie: `ab_sso=${cookieToken}` },
      }),
      env as never,
    );
    expect(ssoRes.status).toBe(200);
    const ssoJson = (await ssoRes.json()) as { signedIn: boolean; sessionToken: string; user: { email: string } };
    expect(ssoJson.signedIn).toBe(true);
    expect(ssoJson.user.email).toBe("pilgrim@example.com");

    // 跨域名 tovcore.com 走 authorize 换单次票据并兑换会话，票据二次使用立即拒绝
    const authzRes = await worker.fetch(
      new Request(`${BASE}/v1/auth/sso/authorize?return_to=${encodeURIComponent("https://tovcore.com/?from=askbible")}`, {
        method: "GET",
        headers: { Cookie: `ab_sso=${cookieToken}` },
      }),
      env as never,
    );
    expect(authzRes.status).toBe(302);
    const loc = new URL(authzRes.headers.get("location")!);
    const ticket = new URLSearchParams(loc.hash.slice(1)).get("sso");
    expect(ticket).toMatch(/^[a-f0-9]{64}$/);

    const exRes = await worker.fetch(
      new Request(`${BASE}/v1/auth/sso/exchange`, {
        method: "POST",
        headers: { "content-type": "application/json", Origin: "https://tovcore.com" },
        body: JSON.stringify({ ticket, platform: "tovcore-web" }),
      }),
      env as never,
    );
    expect(exRes.status).toBe(200);
    const exJson = (await exRes.json()) as { ok: boolean; sessionToken: string; user: { email: string } };
    expect(exJson.ok).toBe(true);
    expect(exJson.user.email).toBe("pilgrim@example.com");

    const replayRes = await worker.fetch(
      new Request(`${BASE}/v1/auth/sso/exchange`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ticket }),
      }),
      env as never,
    );
    expect(replayRes.status).toBe(401);

    // 在看到退出登录 -> Cookie 清除且原会话令牌在 AskBible 侧立即失效
    const outRes = await worker.fetch(
      new Request(`${BASE}/v1/auth/logout`, {
        method: "POST",
        headers: { Origin: "https://kd.askbible.me", Cookie: `ab_sso=${cookieToken}` },
      }),
      env as never,
    );
    expect(outRes.headers.get("set-cookie")).toContain("Max-Age=0");

    const afterOut = await worker.fetch(
      new Request(`${BASE}/v1/auth/session`, {
        method: "GET",
        headers: { Authorization: `Bearer ${cookieToken}` },
      }),
      env as never,
    );
    expect(afterOut.status).toBe(401);
  });

  it("看到与 AskBible 双向自动打卡同一份读经计划，查到/听到拉取完全一致的今日进度", async () => {
    const env = newEnv();
    const sent = (await (
      await worker.fetch(
        new Request(`${BASE}/v1/auth/otp/send`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: "reader2@example.com" }),
        }),
        env as never,
      )
    ).json()) as { devCode: string };

    const signed = (await (
      await worker.fetch(
        new Request(`${BASE}/v1/auth/otp/verify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: "reader2@example.com", code: sent.devCode }),
        }),
        env as never,
      )
    ).json()) as { sessionToken: string };

    const authHeaders = {
      Authorization: `Bearer ${signed.sessionToken}`,
      "content-type": "application/json",
    };

    // 2026-04-05 为三轨历元第 1 天：MAT 1、JOB 1、GEN 1
    const sum1 = (await (
      await worker.fetch(
        new Request(`${BASE}/v1/sync/reading/summary?tzDate=2026-04-05`, { headers: authHeaders }),
        env as never,
      )
    ).json()) as any;
    expect(sum1.ok).toBe(true);
    expect(sum1.summary.todayPlan.planId).toBe("triple-loop");
    expect(sum1.summary.todayPlan.doneCount).toBe(0);
    expect(sum1.summary.todayPlan.items.map((x: any) => `${x.bookId}:${x.startChapter}`)).toEqual([
      "MAT:1",
      "JOB:1",
      "GEN:1",
    ]);

    // 在「看到」读完创世记 1 章（用 kandao 小写别名 gen 调用）
    const compRes = await worker.fetch(
      new Request(`${BASE}/v1/sync/reading/complete-chapter`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ bookId: "gen", chapter: 1, tzDate: "2026-04-05" }),
      }),
      env as never,
    );
    expect(compRes.status).toBe(200);
    const compJson = (await compRes.json()) as any;
    expect(compJson.summary.todayPlan.doneCount).toBe(1);
    expect(compJson.summary.completedByBook.gen).toEqual([1]);
    expect(compJson.summary.lastPosition.bookId).toBe("GEN");

    // AskBible 主站拉取完整同步文档：chapterCompletion、todayReadingDone、tripleLoopProgress 全数对齐
    const fullDoc = (await (
      await worker.fetch(new Request(`${BASE}/v1/sync/reading`, { headers: authHeaders }), env as never)
    ).json()) as any;
    expect(fullDoc.doc.blobs.chapterCompletion.value.completed).toContain("GEN:1");
    expect(fullDoc.doc.blobs.todayReadingDone.value.doneKeys).toContain("ot:GEN:1");
    expect(fullDoc.doc.blobs.tripleLoopProgress.value.chaptersReadKeys.ot).toContain("GEN:1");
  });
});
