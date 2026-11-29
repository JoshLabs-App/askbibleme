import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isPageSafeForSilentReload } from "@/lib/pwa/check-app-update";
import {
  DARK_THEME_TOKENS,
  LIGHT_THEME_TOKENS,
  PIGMENT_HIGHLIGHT_PALETTE,
  STATUS_PALETTE,
  renderTokensCss,
} from "@/lib/theme-palette";

const REPO_ROOT = resolve(__dirname, "../..");

describe("Standard 1: Single System Color Palette & Zero Hardcoded Color Gate", () => {
  it("keeps app/tokens.css 100% synced with lib/theme-palette.ts", () => {
    const expected = renderTokensCss();
    const actual = readFileSync(resolve(REPO_ROOT, "app/tokens.css"), "utf8");
    expect(actual).toBe(expected);
  });

  it("defines paired light and dark semantic tokens plus 4 status & 4 pigment colors", () => {
    expect(Object.keys(DARK_THEME_TOKENS).length).toBeGreaterThanOrEqual(25);
    for (const key of Object.keys(DARK_THEME_TOKENS)) {
      expect(LIGHT_THEME_TOKENS).toHaveProperty(key);
    }
    expect(Object.keys(STATUS_PALETTE)).toEqual(["ok", "warn", "danger", "disabled"]);
    expect(Object.keys(PIGMENT_HIGHLIGHT_PALETTE)).toEqual([
      "lampGold",
      "oliveGreen",
      "slateBlue",
      "garnetRed",
    ]);
  });
});

// 2026-11-29：底部版本戳 / 定位探针 / 1:1 手机模型已去掉（仅 Cabinet-X 保留），静默热更新保留。
describe("Standard 2: Silent Auto-Update", () => {
  it("blocks silent reload when audio is playing, input is focused or a modal is open", () => {
    const baseDoc = (overrides: {
      activeTag?: string;
      hasModal?: boolean;
      playingAudio?: boolean;
    }) =>
      ({
        documentElement: { dataset: {} },
        activeElement: {
          tagName: overrides.activeTag ?? "BODY",
          getAttribute: () => null,
        },
        querySelector: () => (overrides.hasModal ? {} : null),
        querySelectorAll: () =>
          overrides.playingAudio ? [{ paused: false, ended: false }] : [{ paused: true, ended: false }],
      }) as unknown as Document;

    expect(isPageSafeForSilentReload(baseDoc({}))).toBe(true);
    expect(isPageSafeForSilentReload(baseDoc({ playingAudio: true }))).toBe(false);
    expect(isPageSafeForSilentReload(baseDoc({ activeTag: "INPUT" }))).toBe(false);
    expect(isPageSafeForSilentReload(baseDoc({ hasModal: true }))).toBe(false);
  });
});
