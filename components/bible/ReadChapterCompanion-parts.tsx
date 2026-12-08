"use client";

import { useRef, useState } from "react";
import { useMusicShellPlaybackProgress } from "@/components/music/MusicShellPlaybackContext";
import type { CompanionModuleKey } from "@/lib/read/companion-modules-prefs";

export type Props = {
  bookId: string;
  chapter: number;
  mode?: "inline" | "sidebar";
};

export type CompanionModuleToggleItem = {
  key: CompanionModuleKey;
  optInLabel: string;
  toolbarLabel: string;
};

export function getCompanionModuleItems(
  locale: string,
  zhText: (text: string) => string,
): CompanionModuleToggleItem[] {
  const en = locale === "en";
  return [
    {
      key: "guide",
      optInLabel: en ? "Discover" : zhText("发现"),
      toolbarLabel: en ? "Discover" : zhText("发现"),
    },
    {
      key: "info",
      optInLabel: en ? "Notes" : zhText("资料"),
      toolbarLabel: en ? "Notes" : zhText("资料"),
    },
    {
      key: "chadao",
      optInLabel: en ? "Chadao Questions" : zhText("查到查经"),
      toolbarLabel: en ? "Chadao" : zhText("查到查经"),
    },
    {
      key: "tingdao",
      optInLabel: en ? "Tingdao Sermons" : zhText("听到讲道"),
      toolbarLabel: en ? "Tingdao" : zhText("听到讲道"),
    },
    {
      key: "kandao",
      optInLabel: en ? "SeeBible 3D Atlas" : zhText("看到地图"),
      toolbarLabel: en ? "SeeBible" : zhText("看到地图"),
    },
  ];
}

/** 「发现 资料 | 查到查经 听到讲道 看到地图」：本应用内容与兄弟 App 之间的分组竖线，画在这一项前面 */
export function isCompanionGroupStart(key: CompanionModuleKey) {
  return key === "chadao";
}

export function CompanionGroupDivider() {
  return <span className="read-companion-pill-divider" aria-hidden="true" />;
}

export function SfPlusIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function SfCheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function SfPlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8.2 5.4c-.7-.45-1.6.05-1.6.88v11.44c0 .83.9 1.33 1.6.88l9.4-5.72a1.03 1.03 0 0 0 0-1.76L8.2 5.4Z" />
    </svg>
  );
}

export function SfPauseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
    </svg>
  );
}

export function SfDocIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  );
}

export function SfSkipIcon({ forward, seconds }: { forward: boolean; seconds: number }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {forward ? (
        <>
          <path d="M20.5 12a8.5 8.5 0 1 1-2.8-6.3" />
          <path d="M20.5 3.5v4.5H16" />
        </>
      ) : (
        <>
          <path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3" />
          <path d="M3.5 3.5v4.5H8" />
        </>
      )}
      <text x="12" y="15.2" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="currentColor" stroke="none">
        {seconds}
      </text>
    </svg>
  );
}

export const SERMON_RATES = [1, 1.25, 1.5, 2, 0.75] as const;
/** 默认各只展示前面一部分，其余点「展开更多」（查到「观察」环节每章通常 7–8 道，默认全展示；个别超长章才折叠） */
export const CHADAO_PREVIEW = 8;
export const SERMON_PREVIEW = 2;

/** 正在播放（或暂停中）的那篇讲道下方展开的控制条（D-286，O-54 方案 A） */
export function SermonPlaybackBar({
  playing,
  rate,
  locale,
  onToggle,
  onSeekRatio,
  onSkip,
  onCycleRate,
}: {
  playing: boolean;
  rate: number;
  locale: string;
  onToggle: () => void;
  onSeekRatio: (ratio: number) => void;
  onSkip: (deltaSec: number) => void;
  onCycleRate: () => void;
}) {
  const { currentSec, durationSec } = useMusicShellPlaybackProgress();
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const durOk = durationSec > 0;
  const fraction = drag ?? (durOk ? Math.min(1, Math.max(0, currentSec / durationSec)) : 0);
  const ratioAt = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 ? Math.min(1, Math.max(0, (clientX - r.left) / r.width)) : null;
  };
  const en = locale === "en";
  return (
    <div className="read-companion-sermon-bar">
      <div className="read-companion-sermon-bar__scrub">
        <span>{formatClock(durOk ? fraction * durationSec : currentSec)}</span>
        <div
          ref={trackRef}
          role="slider"
          tabIndex={durOk ? 0 : -1}
          aria-label={en ? "Seek" : "拖动进度"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fraction * 100)}
          className="read-companion-sermon-bar__track"
          onPointerDown={(e) => {
            if (!durOk) return;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              /* ignore */
            }
            const v = ratioAt(e.clientX);
            if (v != null) setDrag(v);
          }}
          onPointerMove={(e) => {
            if (drag == null) return;
            const v = ratioAt(e.clientX);
            if (v != null) setDrag(v);
          }}
          onPointerUp={(e) => {
            const v = ratioAt(e.clientX) ?? drag;
            setDrag(null);
            if (durOk && v != null) onSeekRatio(v);
          }}
          onPointerCancel={() => setDrag(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") onSkip(-15);
            if (e.key === "ArrowRight") onSkip(30);
          }}
        >
          <i style={{ width: `${fraction * 100}%` }} />
          <b style={{ left: `${fraction * 100}%` }} />
        </div>
        <span>{durOk ? formatClock(durationSec) : "—:—"}</span>
      </div>
      <div className="read-companion-sermon-bar__btns">
        <button type="button" className="read-companion-sermon-bar__rate" aria-label={en ? "Playback speed" : "语速"} onClick={onCycleRate}>
          {rate}x
        </button>
        <button type="button" className="read-companion-sermon-bar__icon" aria-label={en ? "Back 15 seconds" : "后退 15 秒"} onClick={() => onSkip(-15)}>
          <SfSkipIcon forward={false} seconds={15} />
        </button>
        <button
          type="button"
          className="read-companion-sermon-bar__play"
          aria-label={playing ? (en ? "Pause sermon" : "暂停讲道") : en ? "Play sermon" : "播放讲道"}
          onClick={onToggle}
        >
          {playing ? <SfPauseIcon /> : <SfPlayIcon />}
        </button>
        <button type="button" className="read-companion-sermon-bar__icon" aria-label={en ? "Forward 30 seconds" : "前进 30 秒"} onClick={() => onSkip(30)}>
          <SfSkipIcon forward seconds={30} />
        </button>
        <span className="read-companion-sermon-bar__spacer" aria-hidden />
      </div>
    </div>
  );
}

export function SfArrowUpRightIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

export function SfExpandIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  );
}

export function SfChevronLeftIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

export function SfChevronVerticalIcon({ up }: { up: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {up ? <path d="m18 15-6-6-6 6" /> : <path d="m6 9 6 6 6-6" />}
    </svg>
  );
}

export const TINGDAO_ANDROID_INSTALL_URL = "https://td-media.askbible.me/download.html";
export const CHADAO_DOWNLOAD_URL = "https://cd.askbible.me/download";

export function isAndroidUa(): boolean {
  return typeof navigator !== "undefined" && /\bAndroid\b/i.test(navigator.userAgent);
}

export function isIosUa(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function buildTingdaoAppOrDownloadHref(queryWithoutLeadingQuestionMark: string): string {
  if (isAndroidUa()) {
    return `intent://open?${queryWithoutLeadingQuestionMark}#Intent;scheme=tingdao;package=app.joshlabs.tingdao;S.browser_fallback_url=${encodeURIComponent(TINGDAO_ANDROID_INSTALL_URL)};end`;
  }
  if (isIosUa()) {
    return `https://td.askbible.me/?${queryWithoutLeadingQuestionMark}&install_if_missing=1`;
  }
  return TINGDAO_ANDROID_INSTALL_URL;
}

export function buildChadaoAppOrDownloadHref(bookId: string, chapter: number, refParam: string): string {
  if (isAndroidUa()) {
    return `intent://auth?from=askbible&book=${encodeURIComponent(bookId)}&ch=${chapter}#Intent;scheme=chadao;package=app.joshlabs.chadao;S.browser_fallback_url=${encodeURIComponent(CHADAO_DOWNLOAD_URL)};end`;
  }
  return `${CHADAO_DOWNLOAD_URL}?from=askbible&ref=${encodeURIComponent(refParam)}`;
}

export type CompanionSheetSpec = {
  module: "kandao" | "chadao" | "tingdao";
  key: string;
  brand: string;
  subtitle: string;
  iframeUrl: string;
  iframeTitle: string;
  loadingText: string;
  offlineTitle: string;
  offlineDesc: string;
  appBar?: {
    icon: string;
    title: string;
    hint: string;
    ctaLabel: string;
    href: string;
    resolveClickHref: () => string;
    pauseAudioBeforeOpen?: boolean;
  };
};

/** 伴读卡片头：兄弟 App 图标 + 名称 + 「App」标签，让人一眼认出这是另一个 App 的内容 */
export function AppIdentityHead({ icon, name, sub, appLabel }: { icon: string; name: string; sub: string; appLabel: string }) {
  return (
    <div className="read-companion-app-head">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={icon} alt="" width={40} height={40} className="read-companion-app-icon" />
      <span className="read-companion-app-text">
        <span className="read-companion-app-name">
          {name}
          <em>{appLabel}</em>
        </span>
        <span className="read-companion-app-sub">{sub}</span>
      </span>
    </div>
  );
}

export function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

