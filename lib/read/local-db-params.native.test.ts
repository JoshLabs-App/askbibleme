import { afterEach, describe, expect, it, vi } from "vitest";
import { loadReadChapterXrefsClient } from "@/lib/read/read-chapter-client";
import { fetchStaticInfoEditionChapter } from "@/lib/read/static-info-edition-client";

/**
 * 回归（D-270）：iOS LocalDBRouter 与 Android NativeMediaBridge 的 /local-db/xrefs、
 * /local-db/info-edition 只认 `b` / `c`。网页端曾发 `book` / `ch`，两端一律 400，
 * 章末「陪你探索 / 查找资料」与交叉引用只能退回联网取数，离线时为空。
 */
describe("原生壳 /local-db 参数统一为 b / c", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubNative(expectPath: string, body: unknown) {
    vi.stubGlobal("window", { location: { protocol: "https:", hostname: "appassets.androidplatform.net" } });
    const fetchMock = vi.fn(async (url: string) => {
      const u = new URL(url, "https://appassets.androidplatform.net");
      expect(u.pathname).toBe(expectPath);
      expect(u.searchParams.get("b")).toBe("JHN");
      expect(u.searchParams.get("c")).toBe("3");
      expect(u.searchParams.has("book")).toBe(false);
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("交叉引用走 /local-db/xrefs?b=&c=", async () => {
    const fetchMock = stubNative("/local-db/xrefs", {
      xrefs: [
        { verse: 16, outgoing: [{ bookId: "ROM", chapter: 5, verseStart: 8, verseEnd: 8, priority: 1 }] },
      ],
    });
    const rows = await loadReadChapterXrefsClient("JHN", 3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(rows?.[0]?.verse).toBe(16);
    expect(rows?.[0]?.outgoing[0]?.bookId).toBe("ROM");
  });

  it("陪你探索走 /local-db/info-edition?b=&c=", async () => {
    const fetchMock = stubNative("/local-db/info-edition", { exploreMarkdown: "## 陪你探索\n正文" });
    const ch = await fetchStaticInfoEditionChapter("JHN", 3, "guide");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ch?.markdown).toContain("陪你探索");
  });
});
