import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import natureSettings from "@/data/nature-settings.json";
import { pickNatureVideoPrefetchUrls } from "@/lib/nature/pick-nature-video-prefetch-urls";
import { resolveNaturePlayback } from "@/lib/nature/resolve-nature-playback";
import type { NatureSettingsV2 } from "@/lib/nature/types";
import {
  buildFragmentShader,
  createNoiseLut256,
  getSceneFxPreset,
  SCENE_FX_PRESETS,
} from "@/lib/scene-fx";

const ROOT = process.cwd();

describe("lib/scene-fx 独立微动效模块", () => {
  it("256×256 LUT 噪声图尺寸正确且可复现", () => {
    const lutA = createNoiseLut256();
    const lutB = createNoiseLut256();
    expect(lutA.size).toBe(256);
    expect(lutA.data.length).toBe(256 * 256 * 4);
    expect(lutA.data[0]).toBe(lutB.data[0]);
    expect(lutA.data[1024]).toBe(lutB.data[1024]);
  });

  it("全部 9 个首页场景均有对应预设、真实 1080p WebP，且总大小 <= 2.0 MB", () => {
    const cfg = natureSettings as unknown as NatureSettingsV2;
    expect(cfg.videos.length).toBe(9);

    let totalBytes = 0;
    for (const v of cfg.videos) {
      expect(v.stillSrc).toBeTruthy();
      expect(v.fxPresetId).toBeTruthy();

      const preset = getSceneFxPreset(v.fxPresetId);
      expect(preset).not.toBeNull();

      const absWebp = path.join(ROOT, "public", v.stillSrc!.replace(/^\//, ""));
      expect(fs.existsSync(absWebp)).toBe(true);
      const size = fs.statSync(absWebp).size;
      expect(size).toBeGreaterThan(5_000);
      expect(size).toBeLessThan(350_000);
      totalBytes += size;
    }

    expect(totalBytes).toBeLessThan(2 * 1024 * 1024);
  });

  it("每个预设生成的片元着色器均包含 u_noise、coverUv 且无玻璃雨滴逻辑", () => {
    const ids = Object.keys(SCENE_FX_PRESETS) as (keyof typeof SCENE_FX_PRESETS)[];
    expect(ids.length).toBe(9);

    for (const id of ids) {
      const glsl = buildFragmentShader(SCENE_FX_PRESETS[id]);
      expect(glsl).toContain("uniform sampler2D u_noise;");
      expect(glsl).toContain("vec2 coverUv(");
      expect(glsl).toContain("return vec2(screenUv.x * scale, screenUv.y);");
      expect(glsl).toContain("gl_FragColor =");
      expect(glsl).not.toContain("rainDropLayer");
      expect(glsl).not.toContain("evalGlassRain");
    }
  });

  it("启用独立微动效的场景不再预取大体积 MP4，并优先解析 1080p stillSrc", () => {
    const cfg = natureSettings as unknown as NatureSettingsV2;
    expect(pickNatureVideoPrefetchUrls(cfg)).toEqual([]);

    const playback = resolveNaturePlayback(cfg);
    expect(playback.fxPresetId).toBe("snow-lake");
    expect(playback.posterSrc).toBe("/nature/stills/snow-lake.webp");
  });
});
