import { useEffect, useState } from "react";
import { SfIcon } from "../components/SfIcons";

export type StaticInfoKind = "app" | "privacy" | "about" | "feedback";

const MEDIA_HOSTS = [
  "https://media.askbible.me",
  "https://askbible-media.joshlabs.app",
  "https://pub-f30fb48025d841f09c37bb9b52df5354.r2.dev",
];
const DEFAULT_APK_URL = `${MEDIA_HOSTS[0]}/downloads/android/AskBible-latest.apk`;

export default function StaticInfoPage({
  kind,
  onNavigate,
}: {
  kind: StaticInfoKind;
  onNavigate: (path: string) => void;
}) {
  const [apkUrl, setApkUrl] = useState(DEFAULT_APK_URL);
  const [apkNotes, setApkNotes] = useState<string | null>(null);

  useEffect(() => {
    if (kind !== "app") return;
    let cancelled = false;
    (async () => {
      for (const host of MEDIA_HOSTS) {
        try {
          const res = await fetch(`${host}/version.json`, { cache: "no-store" });
          if (!res.ok) continue;
          const info = (await res.json()) as { apkUrl?: string; notes?: string };
          if (cancelled) return;
          const resolved = info.apkUrl
            ? info.apkUrl.replace(/^https:\/\/media\.askbible\.me/i, host)
            : `${host}/downloads/android/AskBible-latest.apk`;
          setApkUrl(resolved);
          if (info.notes) setApkNotes(info.notes);
          return;
        } catch {
          // Try next R2 endpoint
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kind]);

  return (
    <div className="ab-stack">
      <div className="ab-parchment-backdrop" aria-hidden="true" />

      <div className="ab-row-between" style={{ position: "relative", zIndex: 1 }}>
        <button type="button" className="ab-btn" onClick={() => onNavigate("/")}>
          <SfIcon name="chevron-left" size={16} />
          <span>返回首页</span>
        </button>
      </div>

      {kind === "app" && (
        <section className="ab-reader-paper ab-stack">
          <h1 className="ab-page-title">下载 AskBible.me 客户端</h1>
          <p className="ab-page-subtitle">
            全平台共用同一套羊皮卷阅读体验，内置核心圣经译本，飞行模式照常秒开阅读 · 免费使用。
          </p>

          <div className="ab-card ab-stack">
            <div className="ab-card-title">Android 安装包直接下载（覆盖升级保留进度）</div>
            <div className="ab-muted">
              无需商店账号，下载最新 APK 直接覆盖安装即可升级；安装本版后，日常界面与内容更新将在后台全自动静默生效。
            </div>
            {apkNotes && (
              <div className="ab-muted" style={{ fontSize: 13 }}>
                本版更新：{apkNotes}
              </div>
            )}
            <div className="ab-row" style={{ gap: 10, flexWrap: "wrap" }}>
              <a href={apkUrl} className="ab-btn ab-btn-primary">
                <SfIcon name="download" size={16} />
                <span>下载安卓最新版 APK</span>
              </a>
              <a
                href="https://play.google.com/store/apps/details?id=me.askbible"
                target="_blank"
                rel="noopener noreferrer"
                className="ab-btn"
              >
                <span>Google Play 商店版</span>
              </a>
            </div>
          </div>

          <div className="ab-grid-2">
            <a
              href="https://apps.apple.com/app/askbible-me/id6749860081"
              target="_blank"
              rel="noopener noreferrer"
              className="ab-card ab-stack"
            >
              <div className="ab-card-title">iPhone / iPad 版</div>
              <div className="ab-muted">前往 Apple App Store 获取官方版，支持锁屏三路音频与桌面每日金句小组件。</div>
              <span className="ab-btn ab-btn-primary" style={{ alignSelf: "flex-start" }}>
                App Store 下载
              </span>
            </a>

            <div className="ab-card ab-stack">
              <div className="ab-card-title">Mac / Windows 桌面离线窗口</div>
              <div className="ab-muted">
                在 Safari、Chrome 或 Edge 地址栏点击「安装应用 / 添加到程序坞」，即可作为独立桌面离线窗口运行，后台自动缓存整本圣经。
              </div>
            </div>
          </div>
        </section>
      )}

      {kind === "privacy" && (
        <section className="ab-reader-paper ab-stack ab-edition-prose">
          <h1 className="ab-page-title">隐私说明与服务条款</h1>
          <p className="ab-md-p">
            AskBible.me 是一个让人安静回到圣经的入口，免费使用，无广告追踪，不出售任何个人数据。
          </p>
          <p className="ab-md-p">
            1. 本地优先：未登录时，你的阅读进度、荧光笔划重点与收藏全部保存在你自己的设备本地存储中。
          </p>
          <p className="ab-md-p">
            2. 账号同步：当你选择使用邮箱验证码、Apple 或 Google 登录同步时，我们仅存储用于跨设备同步读经状态所需的最小凭证与阅读记录。
          </p>
          <p className="ab-md-p">
            3. 联系与删除数据：如需导出或删除云端同步记录，请随时致信 hello@askbible.me。在适用法律允许范围内，服务按现状提供，累计责任上限不超过 100 美元（\$100）。
          </p>
        </section>
      )}

      {(kind === "about" || kind === "feedback") && (
        <section className="ab-reader-paper ab-stack ab-edition-prose">
          <h1 className="ab-page-title">关于 AskBible.me 与联系我们</h1>
          <p className="ab-md-p">
            AskBible.me 不是繁杂的查经工具箱，也不是游戏化打卡软件，而是为你保留一处安静翻开经文、聆听朗读与默想的地方。
          </p>
          <p className="ab-md-p">
            若在使用中遇到任何排版错漏、音频问题或建议，欢迎发邮件至：
          </p>
          <div>
            <a href="mailto:hello@askbible.me" className="ab-btn ab-btn-primary">
              hello@askbible.me
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
