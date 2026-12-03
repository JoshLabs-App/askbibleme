import { afterEach, describe, expect, it, vi } from "vitest";

describe("kernel platform-adapter native preload preservation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("preserves preload __askbibleResolve and __askbibleEmit so auth.getSession & shell.stateChanged work", async () => {
    const pending: Record<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }> = {};
    let seq = 0;
    const dispatched: Array<{ type: string; detail: unknown }> = [];
    const target = new EventTarget();

    const win: Record<string, unknown> = {
      location: { protocol: "https:", hostname: "pack.askbible.local", origin: "https://pack.askbible.local" },
      navigator: { userAgent: "Mozilla/5.0 (Linux; Android 15)" },
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      dispatchEvent: (ev: Event) => {
        dispatched.push({ type: ev.type, detail: (ev as CustomEvent).detail });
        return target.dispatchEvent(ev);
      },
      __askbibleResolve: (id: string, ok: boolean, val: unknown) => {
        const entry = pending[id];
        if (!entry) return;
        delete pending[id];
        if (ok) entry.resolve(val);
        else entry.reject(new Error(String(val)));
      },
      __askbibleEmit: (event: string, payload: unknown) => {
        (win.dispatchEvent as (ev: Event) => boolean)(new CustomEvent(`askbible:${event}`, { detail: payload }));
      },
      AskBibleBridge: {
        platform: "android",
        call: (method: string) =>
          new Promise((resolve, reject) => {
            const id = `cb_${++seq}`;
            pending[id] = { resolve, reject };
            queueMicrotask(() => {
              const resolver = win.__askbibleResolve as (id: string, ok: boolean, val: unknown) => void;
              resolver(id, true, { signedIn: true, method, user: { id: "u1", email: "a@b.c" } });
            });
          }),
      },
    };

    vi.stubGlobal("window", win);

    const mod = await import("../../kernel/src/bridge/platform-adapter");
    expect(mod.detectPlatform()).toBe("android");

    const session = await (win.AskBibleBridge as { call: (m: string) => Promise<unknown> }).call("auth.getSession");
    expect(session).toEqual({ signedIn: true, method: "auth.getSession", user: { id: "u1", email: "a@b.c" } });

    const emit = win.__askbibleEmit as (event: string, payload: unknown) => void;
    emit("shell.stateChanged", { userId: "u1" });
    expect(dispatched).toEqual([{ type: "askbible:shell.stateChanged", detail: { userId: "u1" } }]);
  });
});
