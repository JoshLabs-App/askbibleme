import { afterEach, describe, expect, it } from "vitest";
import {
  resolveKandaoEmbedBottomOffsetPx,
  resolveKandaoEmbedTopOffsetPx,
} from "@/components/panorama/KandaoMapStage";

describe("KandaoMapStage embed safe-area & bottom-dock offsets", () => {
  const winAny = globalThis as unknown as {
    window?: Record<string, unknown>;
    document?: unknown;
    getComputedStyle?: unknown;
  };
  const origWindow = winAny.window;
  const origDocument = winAny.document;
  const origGetComputedStyle = winAny.getComputedStyle;

  afterEach(() => {
    winAny.window = origWindow;
    winAny.document = origDocument;
    winAny.getComputedStyle = origGetComputedStyle;
  });

  it("reads native bottomInset on native shell instead of returning 0", () => {
    const attrs = new Map<string, string>([["data-native-shell", "1"]]);
    const styleProps = new Map<string, string>([["--askbible-bottom-inset", "98px"]]);
    const rootEl = {
      getAttribute: (k: string) => attrs.get(k) ?? null,
      style: {
        getPropertyValue: (k: string) => styleProps.get(k) ?? "",
      },
      appendChild: () => {},
    };
    winAny.window = {
      __ASKBIBLE_INIT__: { topInset: 38, bottomInset: 98 },
      matchMedia: () => ({ matches: false }),
    };
    winAny.document = {
      documentElement: rootEl,
      createElement: () => ({
        style: { cssText: "" },
        getBoundingClientRect: () => ({ height: 0 }),
        remove: () => {},
      }),
    };
    winAny.getComputedStyle = () => ({
      getPropertyValue: () => "",
    });

    expect(resolveKandaoEmbedTopOffsetPx()).toBe(38);
    expect(resolveKandaoEmbedBottomOffsetPx(true)).toBe(80);
    // 新版 App 传入实测悬浮栏高度：直接用，减 6 后卡片底边距悬浮栏顶约 8
    styleProps.set("--askbible-chrome-bottom", "110px");
    expect(resolveKandaoEmbedBottomOffsetPx(true)).toBe(104);
    // 常驻播放坞 + 底栏在三星等设备上总高约 210px：不得被旧 140/160 上限截断
    styleProps.set("--askbible-chrome-bottom", "210px");
    expect(resolveKandaoEmbedBottomOffsetPx(true)).toBe(204);
    styleProps.delete("--askbible-chrome-bottom");
    expect(resolveKandaoEmbedBottomOffsetPx(false)).toBe(0);
  });

  it("falls back to 72px bottom clearance on web when CSS var is not yet measured", () => {
    const rootEl = {
      getAttribute: () => null,
      style: { getPropertyValue: () => "" },
      appendChild: () => {},
    };
    winAny.window = {
      matchMedia: () => ({ matches: false }),
    };
    winAny.document = {
      documentElement: rootEl,
      createElement: () => ({
        style: { cssText: "" },
        getBoundingClientRect: () => ({ height: 0 }),
        remove: () => {},
      }),
    };
    winAny.getComputedStyle = () => ({
      getPropertyValue: () => "",
    });

    expect(resolveKandaoEmbedBottomOffsetPx(true)).toBe(72);
  });
});
