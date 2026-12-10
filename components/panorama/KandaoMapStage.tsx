"use client";

import Link from "next/link";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import {
  pauseNativeShellAudioStreams,
  useNativeScripturePlayback,
  useShellScriptureNowPlaying,
} from "@/hooks/useShellScriptureNowPlaying";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import {
  isKandaoMessageOrigin,
  parseKandaoOpenScriptureMessage,
  resolveKandaoTarget,
} from "@/lib/read/kandao-index";
import { measureAppShellSafeTopPx } from "@/lib/read/measure-app-shell-safe-top";
import { ScriptureMapCaption } from "@/components/bible/ScriptureMapCaption";
import { readLastReadPosition } from "@/lib/read/read-last-position";
import {
  decorateSiblingAppSsoUrl,
  readStoredAskbibleWebSession,
  subscribeAskbibleWebAuth,
} from "@/lib/askbible-web-auth-client";
import { markReadChapterCompleted } from "@/lib/read/read-chapter-completion";
import { markTodayReadingChapterVisit } from "@/lib/read/today-reading-done";
import { flushMemberReadingSyncWebNow } from "@/lib/member-reading-sync/client/run-member-reading-sync-web";

type Props = {
  bookId?: string;
  chapter?: number;
  refSource?: string;
  fullScreen?: boolean;
  hideTopControls?: boolean;
  seamlessRead?: boolean;
  defaultTab?: "journey" | "read";
  onSelectChapter?: (bookId: string, chapter: number) => void;
  onSwitchToPanorama?: () => void;
};

function pickCopy(zh: string, en: string, locale: string): string {
  if (locale === "en") return en;
  return locale === "zh-TW" ? toZhTwText(zh) : zh;
}

export function resolveKandaoEmbedTopOffsetPx(): number {
  if (typeof window === "undefined") return 0;
  const measured = measureAppShellSafeTopPx();
  if (measured > 0) return Math.min(120, measured);
  const rootStyle = getComputedStyle(document.documentElement);
  const customRaw =
    rootStyle.getPropertyValue("--askbible-safe-top").trim() ||
    rootStyle.getPropertyValue("--askbible-top-inset").trim();
  const customPx = Math.round(Number.parseFloat(customRaw) || 0);
  return customPx > 0 ? Math.min(120, customPx) : 0;
}

function readSafeAreaBottomPx(): number {
  // 外壳（手机模型等）显式传入的安全区优先；读不到再量 env(safe-area-inset-bottom)
  const passed = Number.parseFloat(
    document.documentElement?.style?.getPropertyValue?.("--askbible-safe-bottom")?.trim() ?? "",
  );
  if (Number.isFinite(passed) && passed > 0) return Math.round(passed);
  if (!document.body) return 0;
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  const px = Math.round(probe.getBoundingClientRect().height || 0);
  probe.remove();
  return px;
}

export function resolveKandaoEmbedBottomOffsetPx(seamlessRead: boolean): number {
  if (!seamlessRead || typeof window === "undefined") return 0;
  const root = document.documentElement;
  const rawClearance = getComputedStyle(root)
    .getPropertyValue("--shell-bottom-dock-clearance")
    .trim();
  const clearancePx = Math.round(Number.parseFloat(rawClearance) || 0);
  // 原生壳优先按原生底栏算：网页的 --shell-bottom-dock-clearance 在 App 里不代表原生悬浮底栏高度
  const isNative = root.getAttribute("data-native-shell") === "1";
  if (!isNative && clearancePx > 0) return Math.min(320, clearancePx);

  if (isNative) {
    // 新版 App 实测悬浮栏顶边到屏幕最底的距离（含安全区）：卡片外层自带抬高 6 + 内边距 8，减 6 后卡片底边距悬浮栏顶约 8
    const chromeBottom = Number.parseFloat(root.style.getPropertyValue("--askbible-chrome-bottom").trim());
    if (Number.isFinite(chromeBottom) && chromeBottom > 0) return Math.min(320, Math.max(0, Math.round(chromeBottom) - 6));
    // 旧版 App：只有估算的 bottomInset，按估算拼
    const winAny = window as unknown as {
      __ASKBIBLE_INIT__?: { bottomInset?: unknown };
      __ASKBIBLE_INIT_STATE__?: { bottomInset?: unknown };
    };
    const initBottom = Number(
      winAny.__ASKBIBLE_INIT__?.bottomInset ??
        winAny.__ASKBIBLE_INIT_STATE__?.bottomInset ??
        0,
    );
    const cssBottom = Number.parseFloat(
      root.style.getPropertyValue("--askbible-bottom-inset").trim(),
    );
    const rawNative =
      Number.isFinite(initBottom) && initBottom > 0
        ? Math.round(initBottom)
        : Number.isFinite(cssBottom) && cssBottom > 0
          ? Math.round(cssBottom)
          : 0;
    // 原生壳报的 bottomInset 不含手机底部安全区（iPhone 约 34），悬浮底栏要再加上，否则地图卡片被底栏压住
    const safeBottom = readSafeAreaBottomPx();
    if (rawNative > 0) {
      // bottomInset = 底栏 60 + 20 余量；卡片自身再抬 6：减 18 后卡片底边距底栏顶约 8
      return Math.min(320, Math.max(76, rawNative + safeBottom - 18));
    }
    return Math.min(320, 86 + safeBottom);
  }
  return 72;
}

export const KandaoMapStage = memo(function KandaoMapStage({
  bookId,
  chapter,
  refSource = "askbible-panorama",
  fullScreen = false,
  hideTopControls = false,
  seamlessRead = false,
  defaultTab = "read",
  onSelectChapter,
  onSwitchToPanorama,
}: Props) {
  const { locale } = useLocale();
  const router = useRouter();
  /** 每次回到地图页都重新对齐当前读经章（地图页常驻不卸载，地图内自己点过别的章也要拉回来） */
  const pathname = usePathname() ?? "";
  const onMapPath = /^\/(?:(?:zh-TW|en)\/)?(panorama|journey)(\/|$)/.test(pathname);
  /** 正在播经时（例如在今日读经开播后切回地图），地图开在正在播的那一章，不回到上次停留的章 */
  const shellNowEarly = useShellScriptureNowPlaying({ translationId: "", needText: false });
  const shellPlayingPos =
    shellNowEarly ? { bookId: shellNowEarly.bookId, chapter: shellNowEarly.chapter } : null;
  const [fallbackPos, setFallbackPos] = useState<{ bookId: string; chapter: number }>(
    () => shellPlayingPos ?? { bookId: bookId || "GEN", chapter: chapter ?? 1 },
  );
  const shellPlayingAtMountRef = useRef(shellPlayingPos !== null);
  const [frameState, setFrameState] = useState<"loading" | "ready" | "offline">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  /** 和地图互相让声音（D-317 配合）：地图读经时暂停壳层音乐 / 灵修；壳层在放声音时让地图压低背景声 */
  const shell = useMusicShellPlayback();
  const shellRef = useRef(shell);
  shellRef.current = shell;
  const nativeScripture = useNativeScripturePlayback();
  const nativePlayingRef = useRef(false);
  nativePlayingRef.current = nativeScripture.isPlaying;
  const effectivePlaying = shell.playing || nativeScripture.isPlaying;
  /** 仅首次挂载或切换语言/reloadKey 时重建 iframe；同页面切换章节走 postMessage 无刷新平滑定位 */
  const mountedSrcRef = useRef<string | null>(null);
  const mountedKeyRef = useRef<string>("");
  const lastNavigatedRef = useRef<string>("");

  useEffect(() => {
    if (shellPlayingAtMountRef.current) {
      shellPlayingAtMountRef.current = false;
      return;
    }
    if (bookId) {
      setFallbackPos({ bookId, chapter: chapter ?? 1 });
      return;
    }
    const last = readLastReadPosition();
    if (last) {
      setFallbackPos({ bookId: last.bookId, chapter: last.chapter });
    }
  }, [bookId, chapter]);

  const [embedBottomOffset, setEmbedBottomOffset] = useState(() =>
    resolveKandaoEmbedBottomOffsetPx(seamlessRead),
  );
  const initialBottomOffsetRef = useRef<number>(embedBottomOffset);
  const [embedTopOffset, setEmbedTopOffset] = useState(() => resolveKandaoEmbedTopOffsetPx());

  useEffect(() => {
    const syncOffsets = () => {
      const nextTop = resolveKandaoEmbedTopOffsetPx();
      const nextBottom = resolveKandaoEmbedBottomOffsetPx(seamlessRead);
      setEmbedTopOffset((prev) => (Math.abs(prev - nextTop) >= 4 ? nextTop : prev));
      setEmbedBottomOffset((prev) => (Math.abs(prev - nextBottom) >= 4 ? nextBottom : prev));
    };
    syncOffsets();
    window.addEventListener("askbible:shell.stateChanged", syncOffsets);
    window.addEventListener("resize", syncOffsets);
    return () => {
      window.removeEventListener("askbible:shell.stateChanged", syncOffsets);
      window.removeEventListener("resize", syncOffsets);
    };
  }, [seamlessRead]);

  const initialMountTab = shellPlayingPos !== null ? "read" : defaultTab;

  const target = useMemo(() => {
    const resolved = resolveKandaoTarget(fallbackPos.bookId, fallbackPos.chapter, locale, refSource);
    let url = resolved.embedUrl;
    if (hideTopControls) url += "&hud=0";
    if (seamlessRead) {
      url = url.replace("&audio=muted", "").replace("&scene=creation", "") + `&seamless=1&tab=${initialMountTab}`;
      if (initialBottomOffsetRef.current > 0) {
        url += `&bottomOffset=${initialBottomOffsetRef.current}`;
      }
    }
    if ((fullScreen || seamlessRead) && embedTopOffset > 0) {
      url += `&topOffset=${embedTopOffset}`;
    }
    return {
      ...resolved,
      embedUrl: url,
    };
  }, [embedTopOffset, fallbackPos.bookId, fallbackPos.chapter, fullScreen, hideTopControls, initialMountTab, locale, refSource, seamlessRead]);

  const baseMountKey = `${locale}|${hideTopControls ? "1" : "0"}|${seamlessRead ? "1" : "0"}|${embedTopOffset}|${refSource}|${reloadKey}`;
  if (mountedKeyRef.current !== baseMountKey) {
    mountedKeyRef.current = baseMountKey;
    mountedSrcRef.current = target.embedUrl;
    lastNavigatedRef.current = `${target.book?.kandaoId || target.bookId}|${target.chapter}`;
  }
  const iframeSrc = mountedSrcRef.current ?? target.embedUrl;
  /** index.html 冷开时先起的地图 iframe（#ab-kd-early）：全屏模式直接接管，不再新建、不重载（D-304） */
  const [earlyFrame] = useState<HTMLIFrameElement | null>(() =>
    fullScreen && typeof document !== "undefined"
      ? (document.getElementById("ab-kd-early") as HTMLIFrameElement | null)
      : null,
  );
  const adoptEarly = Boolean(earlyFrame) && reloadKey === 0;

  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setFrameState("offline");
      return;
    }
    setFrameState((cur) => (cur === "ready" ? "ready" : "loading"));
    const timer = window.setTimeout(() => {
      setFrameState((cur) => (cur === "loading" ? "offline" : cur));
    }, 20000);
    return () => window.clearTimeout(timer);
  }, [iframeSrc, reloadKey]);

  useEffect(() => {
    if (frameState !== "ready") return;
    const navKey = `${target.book?.kandaoId || target.bookId}|${target.chapter}`;
    if (lastNavigatedRef.current === navKey) return;
    lastNavigatedRef.current = navKey;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const domain = target.embedUrl.startsWith("https://") ? new URL(target.embedUrl).origin : "https://kd.askbible.me";
    win.postMessage(
      {
        type: "askbible:navigate",
        bookId: target.book?.kandaoId || target.bookId,
        chapter: target.chapter,
        tab: shellRef.current.playing ? "read" : defaultTab,
      },
      domain,
    );
  }, [defaultTab, frameState, target.book?.kandaoId, target.bookId, target.chapter, target.embedUrl]);

  useEffect(() => {
    if (frameState !== "ready") return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const domain = target.embedUrl.startsWith("https://") ? new URL(target.embedUrl).origin : "https://kd.askbible.me";
    const postAuth = () => {
      win.postMessage(
        {
          type: "askbible:auth-sync",
          session: readStoredAskbibleWebSession(),
        },
        domain,
      );
    };
    postAuth();
    return subscribeAskbibleWebAuth(() => {
      postAuth();
    });
  }, [frameState, target.embedUrl]);

  useEffect(() => {
    if (frameState !== "ready") return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const domain = target.embedUrl.startsWith("https://") ? new URL(target.embedUrl).origin : "https://kd.askbible.me";
    win.postMessage({ type: "askbible:reading-audio", playing: effectivePlaying }, domain);
  }, [effectivePlaying, frameState, target.embedUrl]);

  /**
   * 统一播放坞在播经时告诉地图（D-320 下一步 1）：地图隐藏自带播放条 / 朗读，节号跟外壳走点亮地名；
   * 外壳换章时地图跟着换章。
   */
  const shellNow = useShellScriptureNowPlaying({ translationId: "", needText: false });
  const shellNowRef = useRef(shellNow);
  shellNowRef.current = shellNow;
  const shellActive = effectivePlaying && shellNow !== null;
  /** 跳章跟随播放坞里的经文（播放或暂停都跟）；外壳接管底部播放坞（active 恒为 true，playing 区分播/停） */
  const navBook = shellNow ? resolveKandaoTarget(shellNow.bookId, shellNow.chapter, locale, refSource).book : null;
  const navKandaoId = shellNow ? navBook?.kandaoId || shellNow.bookId : null;
  const navChapter = shellNow ? shellNow.chapter : null;
  useEffect(() => {
    if (!onMapPath) return;
    lastNavigatedRef.current = "";
    if (shellNowRef.current || bookId) return;
    const last = readLastReadPosition();
    if (last) setFallbackPos({ bookId: last.bookId, chapter: last.chapter });
  }, [onMapPath, bookId]);
  useEffect(() => {
    if (frameState !== "ready") return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const domain = target.embedUrl.startsWith("https://") ? new URL(target.embedUrl).origin : "https://kd.askbible.me";
    win.postMessage({ type: "askbible:bottom-offset", bottomOffset: embedBottomOffset }, domain);
    // 冷开预建的 kd iframe 地址不带 topOffset、接管后也不重载，所以运行中把安全区顶部也推过去，免得顶栏撞刘海（kd D-372）
    if (embedTopOffset > 0) {
      win.postMessage({ type: "askbible:top-offset", topOffset: embedTopOffset }, domain);
    }
  }, [embedBottomOffset, embedTopOffset, frameState, target.embedUrl]);

  useEffect(() => {
    if (frameState !== "ready" || !onMapPath) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const domain = target.embedUrl.startsWith("https://") ? new URL(target.embedUrl).origin : "https://kd.askbible.me";
    let retryTimer: number | undefined;
    if (navKandaoId && navChapter) {
      const navKey = `${navKandaoId}|${navChapter}`;
      if (lastNavigatedRef.current !== navKey) {
        lastNavigatedRef.current = navKey;
        const msg = {
          type: "askbible:navigate",
          bookId: navKandaoId,
          chapter: navChapter,
          tab: shellActive ? "read" : defaultTab,
        };
        win.postMessage(msg, domain);
        // 地图刚加载完时可能还没挂上消息监听，过一会儿再发一次（同章重复跳转无副作用）
        retryTimer = window.setTimeout(() => win.postMessage(msg, domain), 1200);
      }
    }
    const effectiveKandaoId = navKandaoId || target.book?.kandaoId || target.bookId;
    const effectiveChapter = navChapter || target.chapter;
    const playerMsg = {
      type: "askbible:shell-player",
      active: true,
      playing: shellActive,
      bookId: effectiveKandaoId,
      chapter: effectiveChapter,
      verse: shellActive ? (shellNow.verse ?? 1) : null,
      bottomOffset: embedBottomOffset,
      ...(embedTopOffset > 0 ? { topOffset: embedTopOffset } : {}),
    };
    win.postMessage(playerMsg, domain);
    const syncRetryTimer = window.setTimeout(() => win.postMessage(playerMsg, domain), 600);
    return () => {
      window.clearTimeout(retryTimer);
      window.clearTimeout(syncRetryTimer);
    };
  }, [defaultTab, embedBottomOffset, embedTopOffset, frameState, onMapPath, navKandaoId, navChapter, shellActive, shellNow?.verse, target.book?.kandaoId, target.bookId, target.chapter, target.embedUrl]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!isKandaoMessageOrigin(ev.origin)) return;
      const raw = ev.data as { type?: string; bookId?: string; chapter?: number; tone?: string } | null;
      if (raw?.type === "kandao:narration") {
        if ((raw as { playing?: boolean }).playing) {
          if (shellRef.current.playing) shellRef.current.pausePlayback();
          if (nativePlayingRef.current) pauseNativeShellAudioStreams();
        }
        return;
      }
      if (raw?.type === "kandao:stage-tone") {
        const root = document.documentElement;
        if (raw.tone === "cosmic") {
          root.setAttribute("data-shell-bottom-tone", "cosmic");
        } else {
          root.removeAttribute("data-shell-bottom-tone");
        }
        return;
      }
      if (raw?.type === "kandao:chapter-completed" && typeof raw.bookId === "string" && typeof raw.chapter === "number") {
        const bid = raw.bookId.trim().toUpperCase();
        const ch = Math.floor(raw.chapter);
        if (bid && ch >= 1) {
          markReadChapterCompleted(bid, ch);
          void markTodayReadingChapterVisit(bid, ch).then(() => {
            flushMemberReadingSyncWebNow("kandao-embed");
          });
        }
        return;
      }
      const parsed = parseKandaoOpenScriptureMessage(ev.data);
      if (!parsed) return;
      if (onSelectChapter) {
        onSelectChapter(parsed.bookId, parsed.chapter);
        return;
      }
      router.push(`/read/${encodeURIComponent(parsed.bookId)}/${parsed.chapter}`);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      document.documentElement.removeAttribute("data-shell-bottom-tone");
    };
  }, [onSelectChapter, router]);

  const externalUrl = `https://kd.askbible.me/?book=${encodeURIComponent(target.book?.kandaoId || target.bookId)}&ch=${target.chapter}&ref=${encodeURIComponent(refSource)}`;
  const openExternalWithSso = (ev: React.MouseEvent<HTMLAnchorElement>) => {
    if (!readStoredAskbibleWebSession()) return;
    ev.preventDefault();
    void decorateSiblingAppSsoUrl(externalUrl).then((url) => {
      window.open(url, "_blank", "noopener,noreferrer");
    });
  };

  useEffect(() => {
    if (!earlyFrame) return;
    if (!adoptEarly) {
      earlyFrame.remove();
      return;
    }
    iframeRef.current = earlyFrame;
    lastNavigatedRef.current = "GEN|1"; // 冷开 iframe 停在创世记；下面的外壳同步会再跳到正在播的章
    // 先起的 iframe 在 body 层：放到外壳下面，外壳在地图页的背景层透明、只留底栏可点
    earlyFrame.style.zIndex = "0";
    const css = document.createElement("style");
    css.textContent =
      ".app-shell-parchment-backdrop{display:none!important}.app-shell-fixed-chrome-outer{pointer-events:none}[data-kandao-early-stage]{background:transparent!important;pointer-events:none}";
    document.head.appendChild(css);
    const onLoad = () => setFrameState("ready");
    if (earlyFrame.hasAttribute("data-loaded") || earlyFrame.hasAttribute("data-frame-loaded")) onLoad();
    else {
      earlyFrame.addEventListener("load", onLoad);
      earlyFrame.addEventListener("ab-ready", onLoad);
    }
    // 外壳挂上前「看到」已发过的底色消息存在 data-tone 上
    if (earlyFrame.getAttribute("data-tone") === "cosmic") {
      document.documentElement.setAttribute("data-shell-bottom-tone", "cosmic");
    }
    return () => {
      earlyFrame.removeEventListener("load", onLoad);
      earlyFrame.removeEventListener("ab-ready", onLoad);
      css.remove();
    };
  }, [adoptEarly, earlyFrame]);

  useEffect(() => () => earlyFrame?.remove(), [earlyFrame]);

  if (fullScreen) {
    return (
      <div
        data-shell-swipe-nav-exclude
        data-kandao-early-stage={adoptEarly ? "" : undefined}
        className="fixed inset-0 z-10 h-[100dvh] w-full overflow-hidden bg-[var(--ab-c-ink-900)]"
      >
        {onMapPath && !seamlessRead ? <ScriptureMapCaption topPx={hideTopControls ? 50 : 60} /> : null}
        {!hideTopControls ? (
          <div className="pointer-events-none fixed right-3 top-[calc(var(--askbible-safe-top,env(safe-area-inset-top,0px))+12px)] z-30 flex max-w-[calc(100vw-88px)] items-center gap-2">
            <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-full border border-[var(--ab-c-tan-200)] bg-ab-paper-50/[0.94] py-1.5 pl-3 pr-1.5 shadow-sm dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800/[0.94]">
              <span className="truncate text-[12px] font-semibold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-100)]">
                {target.subtitle}
              </span>
              <a
                href={externalUrl}
                onClick={openExternalWithSso}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={pickCopy("新窗口全屏打开", "Open Full", locale)}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ab-c-amber-800)] text-[var(--ab-c-paper-50)] no-underline transition hover:opacity-90"
              >
                <ShellMaterialIcon name="fullscreen" size={15} color="currentColor" />
              </a>
            </div>
          </div>
        ) : null}

        {frameState !== "offline" && !adoptEarly ? (
          <iframe
            ref={iframeRef}
            key={baseMountKey}
            src={iframeSrc}
            title={pickCopy("看到 · 3D 圣经地图", "SeeBible · 3D Bible Atlas", locale)}
            className="h-full w-full border-0"
            allow="fullscreen; autoplay"
            onLoad={() => setFrameState("ready")}
          />
        ) : null}

        {frameState === "loading" ? (
          <div
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--ab-c-paper-50)]/95 px-6 text-center dark:bg-[var(--ab-c-ink-900)]/95"
          >
            <p className="m-0 text-[14px] font-semibold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-100)]">
              {pickCopy("正在载入 3D 圣经地图…", "Loading 3D Bible Atlas…", locale)}
            </p>
            <p className="m-0 text-[12.5px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
              {target.subtitle}
            </p>
          </div>
        ) : null}

        {frameState === "offline" ? (
          <div
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--ab-c-paper-50)] px-6 text-center dark:bg-[var(--ab-c-ink-900)]"
          >
            <p className="m-0 text-[15px] font-bold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-100)]">
              {pickCopy("当前处于离线或弱网环境", "3D Atlas requires an internet connection", locale)}
            </p>
            <p className="m-0 max-w-xs text-[13px] leading-relaxed text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
              {pickCopy(
                "3D 圣地高程与实景需要联网加载；救赎全景与圣经全文仍可完整离线阅读。",
                "3D terrain and scenes load online; Redemption Story and full Scripture remain available offline.",
                locale,
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setFrameState("loading");
                  setReloadKey((k) => k + 1);
                }}
                className="rounded-xl bg-[var(--ab-c-amber-800)] px-4 py-2 text-[13px] font-semibold text-[var(--ab-c-paper-50)]"
              >
                {pickCopy("重新加载", "Retry", locale)}
              </button>
              <Link
                href="/read?tab=panorama"
                className="rounded-xl border border-[var(--ab-c-tan-200)] bg-transparent px-4 py-2 text-[13px] font-semibold text-[var(--ab-c-amber-800)] no-underline dark:border-[var(--ab-c-bark-700)] dark:text-[var(--ab-c-gold)]"
              >
                {pickCopy("前往圣经与全景", "Go to Bible & Story", locale)}
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ab-c-tan-200)] bg-ab-paper-50/90 px-3.5 py-2.5 dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800/[0.90]">
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-gold)]">
            {pickCopy(
              target.scene ? "看到 · 本章含 3D 历史实景" : "看到 · 3D 圣地高程与路线",
              target.scene ? "SeeBible · 3D Historical Scene" : "SeeBible · 3D Terrain & Routes",
              locale,
            )}
          </div>
          <div className="truncate text-[13.5px] font-medium text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-100)]">
            {target.subtitle}
          </div>
        </div>
        <a
          href={`https://kd.askbible.me/?book=${encodeURIComponent(target.book?.kandaoId || target.bookId)}&ch=${target.chapter}&ref=${encodeURIComponent(refSource)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--ab-c-tan-200)] bg-transparent px-2.5 py-1 text-[12px] font-semibold text-[var(--ab-c-amber-800)] no-underline transition hover:bg-[var(--ab-c-cream-200)] dark:border-[var(--ab-c-bark-700)] dark:text-[var(--ab-c-gold)]"
        >
          <span>{pickCopy("全屏打开", "Open Full", locale)}</span>
        </a>
      </div>

      <div
        data-shell-swipe-nav-exclude
        className="relative h-[68vh] min-h-[440px] w-full overflow-hidden rounded-[var(--ab-radius-card)] border border-[var(--ab-c-tan-200)] bg-[var(--ab-c-ink-900)] shadow-sm dark:border-[var(--ab-c-bark-700)]"
      >
        {frameState !== "offline" ? (
          <iframe
            ref={iframeRef}
            key={baseMountKey}
            src={iframeSrc}
            title={pickCopy("看到 · 3D 圣经世界", "SeeBible · 3D Bible Atlas", locale)}
            className="h-full w-full border-0"
            allow="fullscreen; autoplay"
            onLoad={() => setFrameState("ready")}
          />
        ) : null}

        {frameState === "loading" ? (
          <div
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--ab-c-paper-50)]/95 px-6 text-center dark:bg-[var(--ab-c-ink-900)]/95"
          >
            <p className="m-0 text-[14px] font-semibold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-100)]">
              {pickCopy("正在载入 3D 圣经世界…", "Loading 3D Bible Atlas…", locale)}
            </p>
            <p className="m-0 text-[12.5px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
              {target.subtitle}
            </p>
          </div>
        ) : null}

        {frameState === "offline" ? (
          <div
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--ab-c-paper-50)] px-6 text-center dark:bg-[var(--ab-c-ink-900)]"
          >
            <p className="m-0 text-[15px] font-bold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-100)]">
              {pickCopy("当前处于离线或弱网环境", "3D Atlas requires an internet connection", locale)}
            </p>
            <p className="m-0 max-w-xs text-[13px] leading-relaxed text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
              {pickCopy(
                "3D 圣地高程与实景需要联网加载；救赎全景与圣经全文仍可完整离线阅读。",
                "3D terrain and scenes load online; Redemption Story and full Scripture remain available offline.",
                locale,
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setFrameState("loading");
                  setReloadKey((k) => k + 1);
                }}
                className="rounded-xl bg-[var(--ab-c-amber-800)] px-4 py-2 text-[13px] font-semibold text-[var(--ab-c-paper-50)]"
              >
                {pickCopy("重新加载", "Retry", locale)}
              </button>
              {onSwitchToPanorama ? (
                <button
                  type="button"
                  onClick={onSwitchToPanorama}
                  className="rounded-xl border border-[var(--ab-c-tan-200)] bg-transparent px-4 py-2 text-[13px] font-semibold text-[var(--ab-c-amber-800)] dark:border-[var(--ab-c-bark-700)] dark:text-[var(--ab-c-gold)]"
                >
                  {pickCopy("切回救赎全景", "Switch to Story", locale)}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
});
