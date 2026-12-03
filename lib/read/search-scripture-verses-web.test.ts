import { afterEach, describe, expect, it, vi } from "vitest";
import {
  __resetScriptureSearchWebCacheForTests,
  isScriptureSearchIndexWarm,
  preloadScriptureSearchWeb,
  searchScriptureVersesWeb,
} from "@/lib/read/search-scripture-verses-web";

describe("searchScriptureVersesWeb", () => {
  afterEach(() => {
    __resetScriptureSearchWebCacheForTests();
    vi.unstubAllGlobals();
  });

  it("原生壳内直查 /local-db/search（含译本别名归一与本章参数），不再发 66 次公网请求", async () => {
    vi.stubGlobal("window", {
      location: { protocol: "https:", hostname: "appassets.androidplatform.net" },
    });

    const fetchMock = vi.fn(async (url: string) => {
      const u = new URL(url, "https://appassets.androidplatform.net");
      expect(u.pathname).toBe("/local-db/search");
      expect(u.searchParams.get("t")).toBe("cuv-simp");
      expect(u.searchParams.get("q")).toBe("爱");
      expect(u.searchParams.get("scope")).toBe("chapter");
      expect(u.searchParams.get("b")).toBe("JHN");
      expect(u.searchParams.get("c")).toBe("3");
      return new Response(
        JSON.stringify({
          translationId: "cuv-simp",
          total: 1,
          hits: [{ bookId: "JHN", chapter: 3, verse: 16, text: "神爱世人，甚至将他的独生子赐给他们" }],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await searchScriptureVersesWeb("cunpss-zh-hans", " 爱 ", "chapter", {
      bookId: "JHN",
      chapter: 3,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.total).toBe(1);
    expect(res.hits).toEqual([
      {
        bookId: "JHN",
        bookName: "约翰福音",
        chapter: 3,
        verse: 16,
        text: "神爱世人，甚至将他的独生子赐给他们",
      },
    ]);
  });

  it("iOS 原生壳在联网搜索未内置译本（如 kjv 回退成 web-en）时自动走紧凑静态索引", async () => {
    vi.stubGlobal("window", {
      location: { protocol: "askbible-pack:", hostname: "app" },
    });
    vi.stubGlobal("navigator", { onLine: true });

    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith("/local-db/search")) {
        return new Response(
          JSON.stringify({
            translationId: "web-en",
            total: 1,
            hits: [{ bookId: "JHN", chapter: 3, verse: 16, text: "For God so loved the world" }],
          }),
          { status: 200 },
        );
      }
      expect(url).toBe("/scripture/_search/kjv.json");
      return new Response(
        JSON.stringify({
          v: 1,
          b: {
            JHN: [[], [], ["", "", "begotten Son"]],
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await searchScriptureVersesWeb("kjv", "Begotten", "all");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.total).toBe(1);
    expect(res.hits[0]?.text).toBe("begotten Son");
  });

  it("Web 端单次拉取 /scripture/_search/{tid}.json 并按圣经卷序返回（预热后二次搜索零网络）", async () => {
    vi.stubGlobal("window", {
      location: { protocol: "https:", hostname: "askbible.me" },
    });

    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe("/scripture/_search/cuv-simp.json");
      return new Response(
        JSON.stringify({
          v: 1,
          b: {
            "1CO": [[], [], [], [], [], [], [], [], [], [], [], [], ["爱是恒久忍耐，又有恩慈"]],
            GEN: [["起初，神创造天地"], ["你所爱的独生子以撒"]],
            JHN: [[], [], ["神爱世人"]],
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    preloadScriptureSearchWeb("cuv-simp");
    preloadScriptureSearchWeb("cuv-simp");

    const allRes = await searchScriptureVersesWeb("cuv-simp", "爱", "all");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(isScriptureSearchIndexWarm("cuv-simp")).toBe(true);
    expect(allRes.total).toBe(3);
    // 创世记 → 约翰福音 → 哥林多前书（非字母序 1CO 在前）
    expect(allRes.hits.map((h) => `${h.bookId}:${h.chapter}:${h.verse}`)).toEqual([
      "GEN:2:1",
      "JHN:3:1",
      "1CO:13:1",
    ]);

    const ntRes = await searchScriptureVersesWeb("cuv-simp", "爱", "new");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ntRes.hits.map((h) => h.bookId)).toEqual(["JHN", "1CO"]);
  });

  it("Web 端未预热时搜本章（scope=chapter）只拉取当前单卷 JSON，不等整本索引", async () => {
    vi.stubGlobal("window", {
      location: { protocol: "https:", hostname: "askbible.me" },
    });

    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe("/scripture/web-en/PSA.json");
      return new Response(
        JSON.stringify({
          v: 1,
          c: {
            "23": ["Yahweh is my shepherd: I shall lack nothing.", "He makes me lie down in green pastures."],
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await searchScriptureVersesWeb("web-en", "SHEPHERD", "chapter", {
      bookId: "PSA",
      chapter: 23,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.total).toBe(1);
    expect(res.hits[0]?.verse).toBe(1);
  });
});
