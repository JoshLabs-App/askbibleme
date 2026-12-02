import { afterEach, describe, expect, it, vi } from "vitest";
import { loadReadChapterTranslationClient } from "@/lib/read/read-chapter-client";
import type { BibleTranslationsIndex } from "@/lib/bible/translations-types";

/**
 * 回归：1.0.68 网页端发 `translation/book/ch`，而安卓 / iOS 原生壳只认 `t/b/c`，
 * 导致原生 App 读经页一律显示「暂时无法取得本章经文」。
 */
describe("loadReadChapterTranslationClient · 原生壳 /local-db/chapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("用 t / b / c 参数请求本地库并解析经文", async () => {
    vi.stubGlobal("window", { location: { protocol: "https:", hostname: "appassets.androidplatform.net" } });
    const fetchMock = vi.fn(async (url: string) => {
      const u = new URL(url, "https://appassets.androidplatform.net");
      expect(u.pathname).toBe("/local-db/chapter");
      expect(u.searchParams.get("t")).toBe("cuv-simp");
      expect(u.searchParams.get("b")).toBe("JHN");
      expect(u.searchParams.get("c")).toBe("3");
      return new Response(JSON.stringify({ verses: [{ verse: 16, text: "神爱世人" }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const index = {
      translations: [{ id: "cunpss-zh-hans", labelZh: "和合本", labelEn: "CUV", enabled: true }],
      defaultTranslationId: null,
    } as unknown as BibleTranslationsIndex;

    const ch = await loadReadChapterTranslationClient(index, "cunpss-zh-hans", "JHN", 3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ch?.verses.length).toBe(1);
  });
});
