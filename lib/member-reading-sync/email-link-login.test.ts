/**
 * 邮箱登录标准（JOSHUA 2026-12-01）：邮件「确认登录」+ 确认页三选一配对数字 + 原窗口轮询。
 * 内存 SQLite 装成 D1，按 workers/askbible-sync/schema.sql 建表，真跑 Worker fetch。
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import worker from "../../workers/askbible-sync/src/index.js";
import { pickNumbers } from "../../workers/askbible-sync/src/email-link-login.js";

// vite 2.x 不认 node:sqlite，用 require 加载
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
const post = (env: object, p: string, body: unknown) =>
  worker.fetch(new Request(`${BASE}${p}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), env as never);
const newEnv = () => ({ DB: createSqliteD1(), DEV_MODE: "1" });

async function start(env: object, email = "reader@example.com") {
  const r = await post(env, "/v1/auth/otp/send", { email });
  expect(r.status).toBe(200);
  return (await r.json()) as { pendingId: string; pick: number; devLinkToken: string; devCode: string };
}

describe("email link login", () => {
  it("三个数互不相同，要点的那个在其中", () => {
    for (let i = 0; i < 50; i++) {
      const { pick, choices } = pickNumbers();
      expect(new Set(choices).size).toBe(3);
      expect(choices).toContain(pick);
      for (const n of choices) expect(n >= 10 && n <= 99).toBe(true);
    }
  });

  it("打开确认页不确认；点对后原窗口登进，且只能登一次", async () => {
    const env = newEnv();
    const s = await start(env);
    const page = await worker.fetch(new Request(`${BASE}/v1/auth/confirm`), env as never);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    const html = await page.text();
    expect(html).toContain("/link-confirm");
    expect(html).toContain("chadao:'查到'");
    // 2026-12-02 白屏回归：模板字符串吃掉 \/ 让正则变成 // 注释，整段脚本语法错误
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? "";
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain("replace(/\\/confirm\\/?$/,'')");
    const prefixed = await worker.fetch(new Request(`${BASE}/api/sync/v1/auth/confirm`), env as never);
    expect(prefixed.status).toBe(200);

    const info = (await (await post(env, "/v1/auth/link-info", { token: s.devLinkToken })).json()) as { state: string; choices: number[]; email: string };
    expect(info.state).toBe("pending");
    expect(info.choices).toContain(s.pick);
    expect(info.email).toBe("r***@example.com");
    expect(JSON.stringify(info)).not.toContain('"pick"');

    expect((await post(env, "/v1/auth/otp/verify", { pendingId: s.pendingId })).status).toBe(409);
    const ok = (await (await post(env, "/v1/auth/link-confirm", { token: s.devLinkToken, pick: s.pick })).json()) as { result: string };
    expect(ok.result).toBe("ok");
    expect(((await (await post(env, "/v1/auth/link-info", { token: s.devLinkToken })).json()) as { state: string }).state).toBe("done");

    const signed = await post(env, "/v1/auth/otp/verify", { pendingId: s.pendingId });
    expect(signed.status).toBe(200);
    const j = (await signed.json()) as { ok: boolean; sessionToken: string; user: { email: string } };
    expect(j.ok).toBe(true);
    expect(j.sessionToken).toBeTruthy();
    expect(j.user.email).toBe("reader@example.com");

    expect((await post(env, "/v1/auth/otp/verify", { pendingId: s.pendingId })).status).toBe(401);
    const again = (await (await post(env, "/v1/auth/link-confirm", { token: s.devLinkToken, pick: s.pick })).json()) as { result: string };
    expect(again.result).toBe("expired");
  });

  it("点错数字整条作废，之后点对也不行", async () => {
    const env = newEnv();
    const s = await start(env);
    const info = (await (await post(env, "/v1/auth/link-info", { token: s.devLinkToken })).json()) as { choices: number[] };
    const wrong = info.choices.find((n) => n !== s.pick)!;
    expect(((await (await post(env, "/v1/auth/link-confirm", { token: s.devLinkToken, pick: wrong })).json()) as { result: string }).result).toBe("wrong");
    expect(((await (await post(env, "/v1/auth/link-confirm", { token: s.devLinkToken, pick: s.pick })).json()) as { result: string }).result).toBe("expired");
    expect((await post(env, "/v1/auth/otp/verify", { pendingId: s.pendingId })).status).toBe(401);
  });

  it("重发后旧链接作废；验证码兜底照常能用", async () => {
    const env = newEnv();
    const first = await start(env);
    // 重发冷却 45 秒：把旧验证码时间往前挪
    await (env.DB as any).prepare("UPDATE otp_codes SET created_at = created_at - 60000").run();
    const second = await start(env);
    const old = (await (await post(env, "/v1/auth/link-confirm", { token: first.devLinkToken, pick: first.pick })).json()) as { result: string };
    expect(old.result).toBe("expired");
    expect(second.pendingId).not.toBe(first.pendingId);
    const byCode = await post(env, "/v1/auth/otp/verify", { email: "reader@example.com", code: second.devCode });
    expect(byCode.status).toBe(200);
  });

  it("新客户端 link:true 不发验证码，也没法靠猜 6 位码登进；只能确认登录（O-58）", async () => {
    const env = newEnv();
    const r = await post(env, "/v1/auth/otp/send", { email: "n@example.com", link: true });
    const s = (await r.json()) as { pendingId: string; pick: number; devLinkToken: string; devCode?: string };
    expect(s.devCode).toBeUndefined();
    expect(s.devLinkToken).toBeTruthy();
    expect((await post(env, "/v1/auth/otp/verify", { email: "n@example.com", code: "000000" })).status).toBe(401);
    expect(((await (await post(env, "/v1/auth/link-confirm", { token: s.devLinkToken, pick: s.pick })).json()) as { result: string }).result).toBe("ok");
    expect((await post(env, "/v1/auth/otp/verify", { pendingId: s.pendingId })).status).toBe(200);
  });

  it("兄弟 App（app=chadao）共用同一套确认流程", async () => {
    const env = newEnv();
    const r = await post(env, "/v1/auth/otp/send", { email: "c@example.com", app: "chadao" });
    const s = (await r.json()) as { pendingId: string; pick: number; devLinkToken: string };
    expect(((await (await post(env, "/v1/auth/link-confirm", { token: s.devLinkToken, pick: s.pick })).json()) as { result: string }).result).toBe("ok");
    expect((await post(env, "/v1/auth/otp/verify", { pendingId: s.pendingId })).status).toBe(200);
  });

  it("乱码 / 空码不报错", async () => {
    const env = newEnv();
    expect(((await (await post(env, "/v1/auth/link-info", { token: "x" })).json()) as { state: string }).state).toBe("expired");
    expect(((await (await post(env, "/v1/auth/link-confirm", {})).json()) as { result: string }).result).toBe("expired");
    expect((await post(env, "/v1/auth/otp/verify", { pendingId: "nope" })).status).toBe(401);
  });
});

describe("查到同步文档 /v1/sync/chadao（D-52）", () => {
  async function signIn(env: object, email = "chadao@example.com") {
    const s = await start(env, email);
    await post(env, "/v1/auth/link-confirm", { token: s.devLinkToken, pick: s.pick });
    const j = (await (await post(env, "/v1/auth/otp/verify", { pendingId: s.pendingId })).json()) as { sessionToken: string };
    return j.sessionToken;
  }
  const call = (env: object, method: string, token: string | null, body?: unknown, p = "/v1/sync/chadao") =>
    worker.fetch(
      new Request(`${BASE}${p}`, {
        method,
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      env as never,
    );

  it("未登录 401；空文档 null；整份写回后读到；与 reading 表互不影响；注销一并删", async () => {
    const env = newEnv();
    expect((await call(env, "GET", null)).status).toBe(401);
    const token = await signIn(env);
    expect(((await (await call(env, "GET", token)).json()) as { doc: unknown }).doc).toBeNull();
    const put = await call(env, "PUT", token, { revision: "r1", blobs: { userdata: "abc" } });
    expect(put.status).toBe(200);
    const got = (await (await call(env, "GET", token)).json()) as { doc: { revision: string; blobs: { userdata: string } } };
    expect(got.doc.revision).toBe("r1");
    expect(got.doc.blobs.userdata).toBe("abc");
    await call(env, "PUT", token, { revision: "r2", blobs: { userdata: "xyz" } });
    const got2 = (await (await call(env, "GET", token)).json()) as { doc: { revision: string; blobs: { userdata: string } } };
    expect(got2.doc).toMatchObject({ revision: "r2", blobs: { userdata: "xyz" } });
    expect(((await (await call(env, "GET", token, undefined, "/v1/sync/reading")).json()) as { doc: unknown }).doc).toBeNull();
    expect((await call(env, "PUT", token, { blobs: [] })).status).toBe(400);
    expect((await call(env, "DELETE", token, undefined, "/v1/auth/account")).status).toBe(200);
    const token2 = await signIn(env, "chadao@example.com".replace("chadao", "chadao2"));
    expect((await call(env, "GET", token, undefined, "/v1/auth/session")).status).toBe(401);
    expect(((await (await call(env, "GET", token2)).json()) as { doc: unknown }).doc).toBeNull();
  });

  it("另一个用户看不到别人的文档", async () => {
    const env = newEnv();
    const a = await signIn(env, "a@example.com");
    const b = await signIn(env, "b@example.com");
    await call(env, "PUT", a, { blobs: { userdata: "a" } });
    expect(((await (await call(env, "GET", b)).json()) as { doc: unknown }).doc).toBeNull();
  });
});
