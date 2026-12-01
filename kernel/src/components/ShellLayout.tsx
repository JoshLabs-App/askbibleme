import type { ReactNode } from "react";
import type { AudioStateSnapshot, ShellTabId } from "../bridge/contracts";
import { SfIcon, type SfIconName } from "./SfIcons";

export interface ShellLayoutProps {
  activeTab: ShellTabId;
  isNative: boolean;
  audioState: AudioStateSnapshot | null;
  onSelectTab: (tab: ShellTabId) => void;
  onNavigate: (path: string) => void;
  onToggleAudioPause: (stream: "music" | "scripture" | "verse") => void;
  children: ReactNode;
}

const TABS: Array<{ id: ShellTabId; label: string; icon: SfIconName }> = [
  { id: "home", label: "首页", icon: "home" },
  { id: "panorama", label: "全景", icon: "compass" },
  { id: "plan", label: "今日", icon: "clock" },
  { id: "read", label: "圣经", icon: "book-open" },
  { id: "explore", label: "书房", icon: "sparkles" },
];

export function ShellLayout({
  activeTab,
  isNative,
  audioState,
  onSelectTab,
  onNavigate,
  onToggleAudioPause,
  children,
}: ShellLayoutProps) {
  const activeStream = audioState?.audibleStreams[0];
  const activeAudio = activeStream ? audioState?.[activeStream] : null;

  return (
    <div className="ab-shell">
      {!isNative && (
        <header className="ab-header">
          <div className="ab-header-inner">
            <button
              type="button"
              className="ab-btn-ghost ab-brand"
              onClick={() => onSelectTab("home")}
            >
              <span className="ab-brand-dot" aria-hidden="true" />
              <span>AskBible.me</span>
            </button>
            <div className="ab-row" style={{ gap: 6 }}>
              <button
                type="button"
                className="ab-icon-btn"
                aria-label="切换浅色或深色主题"
                title="切换明暗外观"
                onClick={() => {
                  const isDark = document.documentElement.classList.contains("dark");
                  const next = isDark ? "light" : "dark";
                  document.documentElement.classList.toggle("dark", !isDark);
                  try {
                    localStorage.setItem("askbible-theme-mode", next);
                  } catch {
                    // Ignore
                  }
                }}
              >
                <SfIcon name="moon" size={16} />
              </button>
              <button
                type="button"
                className="ab-icon-btn"
                aria-label="打开设置"
                title="设置"
                onClick={() => onNavigate("/settings")}
              >
                <SfIcon name="settings" size={16} />
              </button>
            </div>
          </div>
        </header>
      )}

      <main className={isNative ? "ab-main ab-main--native" : "ab-main"}>
        {children}
      </main>

      {!isNative && activeStream && activeAudio?.isPlaying && (
        <div className="ab-audio-dock" role="region" aria-label="正在播放">
          <div>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{activeAudio.title}</div>
            <div style={{ fontSize: 11, opacity: 0.78 }}>
              {activeStream === "music" ? "安静背景乐" : activeStream === "scripture" ? "圣经朗读" : "每日金句"}
            </div>
          </div>
          <button
            type="button"
            className="ab-btn ab-btn-primary"
            onClick={() => onToggleAudioPause(activeStream)}
          >
            暂停
          </button>
        </div>
      )}

      {!isNative && (
        <nav className="ab-tabbar" aria-label="主导航">
          <div className="ab-tabbar-inner">
            {TABS.map((t) => {
              const active = t.id === activeTab;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={active ? "ab-tab-item ab-tab-item--active" : "ab-tab-item"}
                  aria-current={active ? "page" : undefined}
                  aria-label={t.label}
                  title={t.label}
                  style={{ minHeight: 46 }}
                  onClick={() => onSelectTab(t.id)}
                >
                  <SfIcon name={t.icon} size={26} />
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
