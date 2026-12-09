import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BUNDLED_DEFAULT_NATURE_STILL_PATHS,
  isLocalAppPackOrigin,
  resolveNatureAssetUrl,
} from "./resolve-nature-asset-url";

describe("resolveNatureAssetUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("普通网页端原样保留 /nature/ 相对路径", () => {
    expect(resolveNatureAssetUrl("/nature/stills/snow-lake.webp")).toBe("/nature/stills/snow-lake.webp");
    expect(resolveNatureAssetUrl("/nature/stills/rain-night.webp")).toBe("/nature/stills/rain-night.webp");
    expect(resolveNatureAssetUrl("/nature/thumbs/abc.jpg")).toBe("/nature/thumbs/abc.jpg");
  });

  it("识别 Android pack.askbible.local 与 iOS askbible-pack: 协议", () => {
    expect(isLocalAppPackOrigin()).toBe(false);

    vi.stubGlobal("window", { location: { hostname: "pack.askbible.local", protocol: "https:" } });
    expect(isLocalAppPackOrigin()).toBe(true);

    vi.stubGlobal("window", { location: { hostname: "app", protocol: "askbible-pack:" } });
    expect(isLocalAppPackOrigin()).toBe(true);

    vi.stubGlobal("window", { location: { hostname: "askbible.me", protocol: "https:" } });
    expect(isLocalAppPackOrigin()).toBe(false);
  });

  it("原生壳下默认首场景底图保持相对路径以便 0ms 离线秒开", () => {
    expect(BUNDLED_DEFAULT_NATURE_STILL_PATHS.has("/nature/stills/snow-lake.webp")).toBe(true);
    expect(
      resolveNatureAssetUrl("/nature/stills/snow-lake.webp", {
        forceLocalPackOrigin: true,
        mediaBase: "https://media.askbible.me/",
      }),
    ).toBe("/nature/stills/snow-lake.webp");
  });

  it("原生壳下非内置静态底图/缩略图/预览图/音频/视频拼接去尾斜杠的 mediaBase", () => {
    const cases = [
      "/nature/stills/rain-night.webp",
      "/nature/thumbs/aaf87b9fcc864378a8b0cd099cb9a5c5.jpg",
      "/nature/preview-posters/aaf87b9fcc864378a8b0cd099cb9a5c5.jpg",
      "/nature/audio-uploads/scene-water-lake-120.mp3",
      "/nature/uploads/9a090c2be6a34caa9536861005726781-720.mp4",
    ];
    for (const rel of cases) {
      expect(
        resolveNatureAssetUrl(rel, {
          forceLocalPackOrigin: true,
          mediaBase: "https://media.askbible.me/",
        }),
      ).toBe(`https://media.askbible.me${rel}`);
    }
  });

  it("已是绝对 URL 或空字符串时不重复拼接", () => {
    expect(resolveNatureAssetUrl("", { forceLocalPackOrigin: true })).toBe("");
    expect(resolveNatureAssetUrl("   ", { forceLocalPackOrigin: true })).toBe("");
    expect(
      resolveNatureAssetUrl("https://media.askbible.me/nature/stills/rain-night.webp", {
        forceLocalPackOrigin: true,
        mediaBase: "https://media.askbible.me",
      }),
    ).toBe("https://media.askbible.me/nature/stills/rain-night.webp");
    expect(
      resolveNatureAssetUrl("blob:https://pack.askbible.local/123", {
        forceLocalPackOrigin: true,
      }),
    ).toBe("blob:https://pack.askbible.local/123");
  });
});
