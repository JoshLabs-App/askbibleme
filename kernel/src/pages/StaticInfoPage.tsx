import { SfIcon } from "../components/SfIcons";

export type StaticInfoKind = "app" | "privacy" | "about" | "feedback";

export default function StaticInfoPage({
  kind,
  onNavigate,
}: {
  kind: StaticInfoKind;
  onNavigate: (path: string) => void;
}) {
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

            <a
              href="https://play.google.com/store/apps/details?id=me.askbible"
              target="_blank"
              rel="noopener noreferrer"
              className="ab-card ab-stack"
            >
              <div className="ab-card-title">Android 版</div>
              <div className="ab-muted">前往 Google Play 安装，内置离线经文库与后台持续朗读。</div>
              <span className="ab-btn ab-btn-primary" style={{ alignSelf: "flex-start" }}>
                Google Play 下载
              </span>
            </a>
          </div>

          <div className="ab-card">
            <div className="ab-card-title">Mac / Windows 桌面离线窗口</div>
            <p className="ab-muted" style={{ margin: "4px 0 0" }}>
              在 Safari、Chrome 或 Edge 地址栏点击「安装应用 / 添加到程序坞」，即可作为独立桌面离线窗口运行，后台自动缓存整本圣经。
            </p>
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
