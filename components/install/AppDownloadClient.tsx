"use client";

import { useEffect, useState } from "react";
import { MediaLinkRebaser } from "@/components/install/MediaLinkRebaser";
import { ShellMaterialCommunityIcon } from "@/components/shell/ShellMaterialCommunityIcon";
import { APP_INSTALL_ANDROID_VERSION_PATH, DEFAULT_APP_INSTALL_ANDROID_APK_URL } from "@/lib/app-install-urls";
import { ASKBIBLE_PRODUCT_NAME, getAskBibleBrandName } from "@/lib/askbible-product-name";
import { endpointCandidates } from "@/lib/endpoints";

type VersionInfo = {
  version?: string;
  versionCode?: number;
  apkUrl?: string;
  notes?: string;
  date?: string;
};

export function AppDownloadClient() {
  const [info, setInfo] = useState<VersionInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const host of endpointCandidates("media")) {
        try {
          const res = await fetch(host + APP_INSTALL_ANDROID_VERSION_PATH, { cache: "no-store" });
          if (!res.ok) continue;
          const json = (await res.json()) as VersionInfo;
          if (!cancelled) setInfo(json);
          return;
        } catch {
          // Try next endpoint
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const apk = info?.apkUrl || DEFAULT_APP_INSTALL_ANDROID_APK_URL;

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-[18px] bg-canvas px-5 py-12 text-center font-sans text-ink">
      <img
        src="/branding/icon-512.png"
        alt={ASKBIBLE_PRODUCT_NAME}
        width={104}
        height={104}
        className="rounded-[24px]"
      />

      <h1 className="m-0 text-[30px] font-bold">{getAskBibleBrandName("zh-CN")}</h1>
      <p className="m-0 max-w-[420px] text-[15px] leading-[1.7] text-muted">
        读经、听读，在安静中重新进入圣经。
      </p>

      <a
        href={apk}
        className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-border bg-ink px-11 py-[15px] text-[17px] font-semibold text-surface no-underline"
      >
        <ShellMaterialCommunityIcon name="android" size={22} />
        下载安卓版
      </a>

      <p className="m-0 text-[13px] text-muted">
        {info?.version ? `版本 ${info.version}` : "最新版"}
        {info?.versionCode ? ` (${info.versionCode})` : ""} · Android 8.0+
      </p>

      {info?.notes ? (
        <p className="mt-1 max-w-[420px] rounded-[14px] border border-border bg-surface px-4 py-3 text-[13px] leading-[1.7] text-muted">
          {info.notes}
        </p>
      ) : null}

      <p className="mt-3.5 text-[13px] leading-[1.8] text-muted">
        已装旧版可直接下载覆盖安装，阅读进度与登录自动保留；安装后日常更新将在后台静默完成。
        <br />
        iPhone / iPad 请到 App Store 搜索「寻到」或「AskBible」。
      </p>

      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-4 text-[13px] text-muted">
        <a href="/" className="underline">
          返回寻到说明页
        </a>
        <a href="/web" className="underline">
          进入网页版
        </a>
        <a href="https://askbible.me/" className="underline">
          AskBible 信仰平台
        </a>
      </div>
      <MediaLinkRebaser />
    </main>
  );
}
