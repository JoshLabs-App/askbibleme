import { describe, expect, it } from "vitest";
import { computeShellBottomDockClearancePx } from "./shell-bottom-dock-clearance";

describe("computeShellBottomDockClearancePx", () => {
  it("returns 0 when bottom nav is hidden", () => {
    expect(
      computeShellBottomDockClearancePx({
        viewportHeight: 844,
        scrollBottom: 844,
        navTop: 844,
        navBottom: 844,
        navHeight: 0,
      }),
    ).toBe(0);
  });

  it("measures full scripture playback dock + tab bar height on standard mobile viewport", () => {
    expect(
      computeShellBottomDockClearancePx({
        viewportHeight: 844,
        scrollBottom: 844,
        navTop: 659,
        navBottom: 844,
        navHeight: 185,
      }),
    ).toBe(185);
  });

  it("includes Android browser toolbar offset when scroll container extends to layout viewport", () => {
    // 安卓浏览器展开顶/底栏（共 106px）：可视高 738，固定底栏贴在 553..738，而内层滚动框底边若仍在 844，需补齐 291px
    expect(
      computeShellBottomDockClearancePx({
        viewportHeight: 738,
        scrollBottom: 844,
        navTop: 553,
        navBottom: 738,
        navHeight: 185,
      }),
    ).toBe(291);
  });

  it("rounds fractional pixels up so subpixel borders never clip bottom text", () => {
    expect(
      computeShellBottomDockClearancePx({
        viewportHeight: 800,
        scrollBottom: 800.4,
        navTop: 612.2,
        navBottom: 800,
        navHeight: 187.8,
      }),
    ).toBe(189);
  });
});
