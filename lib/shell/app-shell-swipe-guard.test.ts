import { describe, expect, it } from "vitest";
import { routeSwipeIndex } from "@/components/app-shell/AppShellScrollArea";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";

describe("AppShellScrollArea swipe navigation guards", () => {
  it("disables shell route swipe on /read/search so horizontal keyword drags never switch pages", () => {
    expect(routeSwipeIndex("/read/search")).toBeNull();
    expect(routeSwipeIndex("/read/search/")).toBeNull();
  });

  it("keeps route swipe order for primary tabs", () => {
    expect(routeSwipeIndex("/panorama")).toBe(1);
    expect(routeSwipeIndex("/read")).toBe(2);
    expect(routeSwipeIndex("/explore")).toBe(3);
  });

  it("converts 印鉴墙 cleanly to Traditional Chinese", () => {
    expect(toZhTwText("印鉴墙")).toBe("印鑑牆");
    expect(toZhTwText("书卷印鉴")).toBe("書卷印鑑");
  });
});
