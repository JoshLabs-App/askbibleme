import { describe, expect, it } from "vitest";
import {
  resolveAndroidSiblingAction,
  type AndroidSiblingStatusItem,
  type SiblingAppEntry,
} from "./sibling-apps-state";

const tingdaoApp: SiblingAppEntry = {
  id: "tingdao",
  name: { "zh-CN": "听到", "zh-TW": "聽到", en: "Tingdao" },
  tagline: { "zh-CN": "查经与讲道", "zh-TW": "查經與講道", en: "Sermons" },
  ios: "https://apps.apple.com/app/id6812104595",
  android: "https://td-media.askbible.me/download.html",
  androidPackage: "app.joshlabs.tingdao",
  androidVersionUrl: "https://td-media.askbible.me/version.json",
  web: "https://td.askbible.me/",
};

const kandaoApp: SiblingAppEntry = {
  id: "kandao",
  name: { "zh-CN": "看到", "zh-TW": "看到", en: "SeeBible" },
  tagline: { "zh-CN": "圣经世界", "zh-TW": "聖經世界", en: "Atlas" },
  android: "https://kd.askbible.me/downloads/seebible-android.apk",
  androidPackage: "me.askbible.seebible",
  androidApkUrl: "https://kd.askbible.me/downloads/seebible-android.apk",
  web: "https://kd.askbible.me/",
};

function makeStatus(overrides: Partial<AndroidSiblingStatusItem>): AndroidSiblingStatusItem {
  return {
    installed: false,
    localVersionCode: null,
    localVersionName: null,
    remoteVersionCode: 62,
    remoteVersionName: "2.0.11",
    apkUrl: "https://td-media.askbible.me/downloads/android/tingdao-latest.apk",
    apkSize: 11264354,
    apkSha256: "021756f24e6dfb2b1f34afa683323c1eae581b37abddacd3f53189db1c45ba4e",
    downloadUrl: "https://td-media.askbible.me/download.html",
    action: "install",
    downloading: false,
    progress: 0,
    ...overrides,
  };
}

describe("resolveAndroidSiblingAction", () => {
  it("shows direct install and web fallback when not installed on web channel", () => {
    const view = resolveAndroidSiblingAction(
      tingdaoApp,
      makeStatus({ installed: false, action: "install" }),
      undefined,
      true,
      "zh-CN",
    );
    expect(view.badgeText).toBeNull();
    expect(view.buttons).toEqual([
      { kind: "install", label: "安装", mode: "direct-install", href: undefined, primary: true },
      { kind: "web", label: "网页版", mode: "external", href: "https://td.askbible.me/?from=askbible", primary: false },
    ]);
  });

  it("shows update badge, direct update button, and secondary open button when outdated", () => {
    const view = resolveAndroidSiblingAction(
      tingdaoApp,
      makeStatus({ installed: true, localVersionCode: 60, action: "update", remoteVersionName: "2.0.11" }),
      undefined,
      true,
      "zh-CN",
    );
    expect(view.badgeText).toBe("有新版 v2.0.11");
    expect(view.buttons).toEqual([
      { kind: "update", label: "更新", mode: "direct-install", href: undefined, primary: true },
      { kind: "open", label: "打开", mode: "open-app", primary: false },
    ]);
  });

  it("routes install/update to external link on Google Play channel while keeping native open", () => {
    const view = resolveAndroidSiblingAction(
      tingdaoApp,
      makeStatus({ installed: true, localVersionCode: 60, action: "update" }),
      undefined,
      false,
      "en",
    );
    expect(view.badgeText).toBe("Update v2.0.11");
    expect(view.buttons[0]).toEqual({
      kind: "update",
      label: "Update",
      mode: "external",
      href: "https://td-media.askbible.me/download.html?from=askbible",
      primary: true,
    });
    expect(view.buttons[1]).toEqual({
      kind: "open",
      label: "Open",
      mode: "open-app",
      primary: false,
    });
  });

  it("shows open only when installed and up to date, including apps without version.json", () => {
    const view = resolveAndroidSiblingAction(
      kandaoApp,
      makeStatus({
        installed: true,
        localVersionCode: 1,
        remoteVersionCode: null,
        remoteVersionName: null,
        apkUrl: "https://kd.askbible.me/downloads/seebible-android.apk",
        action: "open",
      }),
      undefined,
      true,
      "zh-TW",
    );
    expect(view.badgeText).toBeNull();
    expect(view.buttons).toEqual([
      { kind: "open", label: "打開", mode: "open-app", primary: true },
    ]);
  });

  it("shows live download percentage when downloading", () => {
    const view = resolveAndroidSiblingAction(
      tingdaoApp,
      makeStatus({ installed: false, action: "install", downloading: true, progress: 10 }),
      { id: "tingdao", phase: "downloading", progress: 42 },
      true,
      "zh-CN",
    );
    expect(view.busy).toBe(true);
    expect(view.buttons[0]).toMatchObject({
      label: "下载中 42%",
      disabled: true,
      primary: true,
    });
  });
});
