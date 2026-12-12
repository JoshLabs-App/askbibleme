import { afterEach, describe, expect, it, vi } from "vitest";
import { isNativePackRuntime } from "@/lib/read/native-pack-runtime";
import { loadReadChapterTranslationClient } from "@/lib/read/read-chapter-client";
import type { BibleTranslationsIndex } from "@/lib/bible/translations-types";

/** 回归（D-381）：新安卓壳在 pack.askbible.local，之前被当成网页，读经正文绕开自带的本地库。 */
describe("isNativePackRuntime", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("认安卓 pack.askbible.local、iOS askbible-pack:、旧安卓 appassets 域名", () => {
    vi.stubGlobal("window", { location: { protocol: "https:", hostname: "pack.askbible.local" } });
    expect(isNativePackRuntime()).toBe(true);
    vi.stubGlobal("window", { location: { protocol: "askbible-pack:", hostname: "" } });
    expect(isNativePackRuntime()).toBe(true);
    vi.stubGlobal("window", { location: { protocol: "https:", hostname: "appassets.androidplatform.net" } });
    expect(isNativePackRuntime()).toBe(true);
  });

  it("网页（askbible.me）不算原生壳", () => {
    vi.stubGlobal("window", { location: { protocol: "https:", hostname: "askbible.me" } });
    expect(isNativePackRuntime()).toBe(false);
  });

  it("安卓 pack.askbible.local 读经正文先走本地库 /local-db/chapter", async () => {
    vi.stubGlobal("window", { location: { protocol: "https:", hostname: "pack.askbible.local" } });
    const fetchMock = vi.fn(async (url: string) => {
      const u = new URL(url, "https://pack.askbible.local");
      expect(u.pathname).toBe("/local-db/chapter");
      return new Response(JSON.stringify({ verses: [{ verse: 1, text: "起初，神创造天地。" }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const index = {
      translations: [{ id: "cunpss-zh-hans", labelZh: "和合本", labelEn: "CUV", enabled: true }],
      defaultTranslationId: null,
    } as unknown as BibleTranslationsIndex;
    const ch = await loadReadChapterTranslationClient(index, "cunpss-zh-hans", "GEN", 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ch?.verses.length).toBe(1);
  });
});
