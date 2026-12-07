import { MediaLinkRebaser } from "@/components/install/MediaLinkRebaser";
import { APP_INSTALL_ANDROID_VERSION_PATH, DEFAULT_APP_INSTALL_ANDROID_APK_URL } from "@/lib/app-install-urls";
import { endpointCandidates } from "@/lib/endpoints";
import type { Metadata } from "next";
import { sitePageTitle } from "@/lib/site-metadata-defaults";
import { ASKBIBLE_PRODUCT_NAME, getAskBibleBrandName } from "@/lib/askbible-product-name";

/**
 * 下载页：`askbible.me/app`。
 *
 * **为什么放在自己站上**（Josh 2026-09-23）：成就分享图、口头传播都要带这个地址，
 * `media.askbible.me/download.html` 又长又不像自家的。
 * APK 本体仍然放 R2（几十兆，不走 Render），页面归我们。
 *
 * 版本号从 R2 的 `version.json` 现取（`deploy_android.py` 每次发版都会写），
 * 所以发安卓版**不需要**重新部署网站。
 */
export const metadata: Metadata = {
  title: sitePageTitle("下载"),
  description: `寻到（${ASKBIBLE_PRODUCT_NAME}）安卓版下载。iPhone / iPad 请到 App Store。`,
};

export const dynamic = "force-dynamic";

/** 版本信息和安装包都在 R2 桶里，域名走 `media` 角色（防封换线，lib/endpoints）——不再单独写死一个域 */
const APK_URL = DEFAULT_APP_INSTALL_ANDROID_APK_URL;

type VersionInfo = { version?: string; versionCode?: number; apkUrl?: string; notes?: string; date?: string };

async function loadVersion(): Promise<VersionInfo | null> {
  // 两条 media 线路是同一个桶，挨个试；都取不到就退回静态直链 —— 页面照常能下，只是不显示版本号
  for (const host of endpointCandidates("media")) {
    try {
      const res = await fetch(host + APP_INSTALL_ANDROID_VERSION_PATH, { cache: "no-store" });
      if (res.ok) return (await res.json()) as VersionInfo;
    } catch {
      /* 试下一条 */
    }
  }
  return null;
}

export default async function AppDownloadPage() {
  const info = await loadVersion();
  const apk = info?.apkUrl || APK_URL;

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        padding: "48px 20px",
        background: "linear-gradient(160deg,var(--ab-c-paper-50) 0%,var(--ab-c-cream-100) 55%,#ECD9B9 100%)",
        color: "var(--ab-c-ink-900)",
        fontFamily:
          'ui-sans-serif,system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
        textAlign: "center",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/branding/icon-512.png"
        alt={ASKBIBLE_PRODUCT_NAME}
        width={104}
        height={104}
        style={{ borderRadius: 24, boxShadow: "0 8px 28px rgb(var(--ab-c-umber-700-rgb) / 0.22)" }}
      />

      <h1 style={{ fontSize: 30, fontWeight: 700, margin: 0 }}>{getAskBibleBrandName("zh-CN")}</h1>
      <p style={{ margin: 0, fontSize: 15, color: "var(--ab-c-umber-700)", maxWidth: 420, lineHeight: 1.7 }}>
        读经、听读，在安静中重新进入圣经。
      </p>

      <a
        href={apk}
        style={{
          marginTop: 10,
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          padding: "15px 44px",
          borderRadius: 999,
          background: "var(--ab-c-amber-600)",
          color: "var(--ab-c-white)",
          fontSize: 17,
          fontWeight: 600,
          textDecoration: "none",
          boxShadow: "0 6px 20px rgb(var(--ab-c-amber-600-rgb) / 0.32)",
        }}
      >
        <span className="mdi mdi-android" style={{ fontSize: 22, lineHeight: 1 }} aria-hidden />
        下载安卓版
      </a>

      <p style={{ margin: 0, fontSize: 13, color: "var(--ab-c-umber-500)" }}>
        {info?.version ? `版本 ${info.version}` : "最新版"}
        {info?.versionCode ? ` (${info.versionCode})` : ""} · Android 8.0+
      </p>

      {info?.notes ? (
        <p
          style={{
            margin: "4px 0 0",
            fontSize: 13,
            color: "var(--ab-c-umber-700)",
            maxWidth: 420,
            lineHeight: 1.7,
            background: "rgb(var(--ab-c-white-rgb) / 0.55)",
            border: "1px solid rgb(var(--ab-c-amber-600-rgb) / 0.22)",
            borderRadius: 14,
            padding: "12px 16px",
          }}
        >
          {info.notes}
        </p>
      ) : null}

      <p style={{ margin: "14px 0 0", fontSize: 13, color: "var(--ab-c-umber-500)", lineHeight: 1.8 }}>
        装完之后有新版会在 App 里提示，点一下就更新。
        <br />
        这里是最新版，和 Google Play 商店版二选一；已经装了商店版的，请继续在商店里更新。
        <br />
        iPhone / iPad 请到 App Store 搜「寻到」或「AskBible」。
      </p>

      <a href="https://askbible.me" style={{ marginTop: 6, fontSize: 13, color: "var(--ab-c-amber-600)" }}>
        askbible.me
      </a>
      {/* 下载链接跟着当前通的 media 线路走 */}
      <MediaLinkRebaser />
    </main>
  );
}
