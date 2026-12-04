import { describe, expect, it } from "vitest";
import { isTvBrowser } from "./is-tv-browser";

describe("isTvBrowser", () => {
  it("detects common smart TV and TV box user agents", () => {
    expect(isTvBrowser("Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36")).toBe(true);
    expect(isTvBrowser("Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36")).toBe(true);
    expect(isTvBrowser("Mozilla/5.0 (Linux; Android 11; BRAVIA 4K VH2) AppleWebKit/537.36")).toBe(true);
    expect(isTvBrowser("Mozilla/5.0 (Linux; Android 11; AFTMM) AppleWebKit/537.36 Silk/108.3")).toBe(true);
    expect(isTvBrowser("Mozilla/5.0 (Linux; Android 11; MIBOX4) AppleWebKit/537.36")).toBe(true);
    expect(isTvBrowser("Mozilla/5.0 (Linux; Android TV 12) AppleWebKit/537.36")).toBe(true);
    expect(isTvBrowser("Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 CrKey/1.56")).toBe(true);
    expect(isTvBrowser("Mozilla/5.0 (Linux; VIDAA; U; zh-CN) AppleWebKit/537.36")).toBe(true);
  });

  it("does not match desktop or mobile browsers", () => {
    expect(
      isTvBrowser(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      ),
    ).toBe(false);
    expect(
      isTvBrowser(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
    expect(
      isTvBrowser(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe(false);
  });
});
