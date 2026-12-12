import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __resetBookCompanionCacheForTest,
  getCompanionModulesPrefsSnapshot,
  getCompanionSermonMeta,
  isCompanionSermonAudio,
  loadBookCompanionChapter,
  registerCompanionSermonAudio,
  toggleCompanionModule,
  writeCompanionModulesPrefs,
} from "./companion-modules-prefs";

function createMockWindow() {
  const store = new Map<string, string>();
  const listeners = new Map<string, Set<() => void>>();
  return {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
    addEventListener: (type: string, fn: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    },
    removeEventListener: (type: string, fn: () => void) => {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent: (ev: Event) => {
      for (const fn of listeners.get(ev.type) ?? []) fn();
      return true;
    },
  };
}

describe("companion-modules-prefs", () => {
  beforeEach(() => {
    vi.stubGlobal("window", createMockWindow());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults all 5 companion modules to false and toggles independently", () => {
    const initial = getCompanionModulesPrefsSnapshot();
    expect(initial).toEqual({
      guide: false,
      info: false,
      chadao: false,
      tingdao: false,
      kandao: false,
      discoverHintDismissed: false,
    });

    expect(toggleCompanionModule("guide")).toBe(true);
    expect(toggleCompanionModule("info")).toBe(true);
    writeCompanionModulesPrefs({ chadao: true });

    expect(getCompanionModulesPrefsSnapshot()).toEqual({
      guide: true,
      info: true,
      chadao: true,
      tingdao: false,
      kandao: false,
      discoverHintDismissed: false,
    });

    expect(toggleCompanionModule("guide")).toBe(false);
    expect(getCompanionModulesPrefsSnapshot().guide).toBe(false);
    expect(getCompanionModulesPrefsSnapshot().info).toBe(true);
  });

  it("registers and resolves companion sermon audio urls and metadata", () => {
    const url = "https://td-audio.askbible.me/audio/macarthur/john-024.m4a";
    expect(isCompanionSermonAudio(url)).toBe(true);
    expect(isCompanionSermonAudio("https://media.askbible.me/music/quiet-01.mp3")).toBe(false);

    registerCompanionSermonAudio(url, {
      title: "第1课 耶稣为何偏在安息日医治38年的瘫子？",
      speaker: "麦克阿瑟",
      bookId: "JHN",
      chapter: 5,
    });
    const meta = getCompanionSermonMeta(url);
    expect(meta).toEqual({
      title: "第1课 耶稣为何偏在安息日医治38年的瘫子？",
      speaker: "麦克阿瑟",
      bookId: "JHN",
      chapter: 5,
    });
  });
});

describe("loadBookCompanionChapter (D-379)", () => {
  const remoteShard = {
    "2": { cd: { t: "圣灵浇灌", qs: ["q"] }, td: { bk: "b", total: 1, ls: [{ k: "r", t: "remote", s: "s", u: "https://x/r.m4a" }] } },
  };
  const localEntry = { cd: { t: "圣灵浇灌", qs: ["q"] }, td: { bk: "b", total: 1, ls: [{ k: "l", t: "local", s: "s", u: "https://x/l.m4a" }] } };

  function stubRuntime(hostname: string, shard: () => Promise<Response>) {
    vi.stubGlobal("window", { ...createMockWindow(), location: { protocol: "https:", hostname } });
    vi.stubGlobal("document", { documentElement: { dataset: {} } });
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith("/local-db/info-edition")) return new Response(JSON.stringify({ companion: localEntry }));
      return shard();
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  beforeEach(() => {
    __resetBookCompanionCacheForTest();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("native shell falls back to the bundled index when the remote shard fails", async () => {
    stubRuntime("pack.askbible.local", async () => {
      throw new TypeError("network");
    });
    const entry = await loadBookCompanionChapter("act", 2);
    expect(entry?.td?.ls[0]?.t).toBe("local");
  });

  it("does not remember a failed shard, so the next chapter retries remote", async () => {
    let fail = true;
    const fetchMock = stubRuntime("xd.askbible.me", async () =>
      fail ? new Response("nf", { status: 404 }) : new Response(JSON.stringify(remoteShard)),
    );
    expect(await loadBookCompanionChapter("ACT", 2)).toBeNull();
    fail = false;
    expect((await loadBookCompanionChapter("ACT", 2))?.td?.ls[0]?.t).toBe("remote");
    await loadBookCompanionChapter("ACT", 2);
    const shardCalls = fetchMock.mock.calls.filter(([u]) => String(u).startsWith("/read/companion/"));
    expect(shardCalls).toHaveLength(2);
  });

  it("adds the release build id to the shard url so a new release skips stale caches (D-380)", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_BUILD_ID", "20261212-abc1234");
    const fetchMock = stubRuntime("xd.askbible.me", async () => new Response(JSON.stringify(remoteShard)));
    await loadBookCompanionChapter("ACT", 2);
    vi.unstubAllEnvs();
    const shardCall = fetchMock.mock.calls.find(([u]) => String(u).startsWith("/read/companion/"));
    expect(shardCall?.[0]).toBe("/read/companion/ACT.json?v=20261212-abc1234");
  });

  it("prefers the remote shard in the native shell when it loads", async () => {
    stubRuntime("pack.askbible.local", async () => new Response(JSON.stringify(remoteShard)));
    expect((await loadBookCompanionChapter("ACT", 2))?.td?.ls[0]?.t).toBe("remote");
  });
});
