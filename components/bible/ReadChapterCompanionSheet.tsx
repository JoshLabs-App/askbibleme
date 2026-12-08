"use client";

import { useCallback } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import {
  SfArrowUpRightIcon,
  SfChevronLeftIcon,
  isIosUa,
  type CompanionSheetSpec,
} from "@/components/bible/ReadChapterCompanion-parts";

type Props = {
  sheet: CompanionSheetSpec;
  /** true：宽屏右侧伴读栏里就地展开；false：外层用 portal 包成整页浮层 */
  inline: boolean;
  frameState: "loading" | "ready" | "offline";
  reloadKey: number;
  onClose: () => void;
  onFrameLoad: () => void;
  onRetry: () => void;
  /** 跳去兄弟 App 前（如听到讲道）先停掉本页正在播的声音 */
  onBeforeOpenApp: () => void;
};

/** 伴读模块的内嵌页面（查到讲义 / 听到讲道 / 看到地图）：浮层与栏内展开共用这一份 */
export function CompanionSheetPanel({
  sheet,
  inline,
  frameState,
  reloadKey,
  onClose,
  onFrameLoad,
  onRetry,
  onBeforeOpenApp,
}: Props) {
  const { locale } = useLocale();
  const zhText = useCallback(
    (text: string) => (locale === "zh-TW" ? toZhTwText(text) : text),
    [locale],
  );
  return (
              <div
                className={inline ? "read-kandao-sheet read-kandao-sheet--inline" : "read-kandao-sheet"}
                role={inline ? "region" : "dialog"}
                aria-modal={inline ? undefined : true}
                aria-label={sheet.iframeTitle}
                data-kandao-sheet="open"
                data-companion-sheet={sheet.module}
              >
                <div className="read-kandao-sheet-head">
                  <button
                    type="button"
                    className="read-kandao-sheet-back"
                    onClick={onClose}
                  >
                    <SfChevronLeftIcon />
                    <span>
                      {inline
                        ? locale === "en"
                          ? "Back to companion"
                          : zhText("返回伴读")
                        : locale === "en"
                          ? "Back to Scripture"
                          : zhText("收起回到经文")}
                    </span>
                  </button>
                  <div className="read-kandao-sheet-titles">
                    <span className="read-kandao-sheet-brand">{sheet.brand}</span>
                    <span className="read-kandao-sheet-sub">{sheet.subtitle}</span>
                  </div>
                </div>
                <div className="read-kandao-sheet-stage">
                  {frameState !== "offline" ? (
                    <iframe
                      key={`${sheet.key}-${reloadKey}`}
                      src={sheet.iframeUrl}
                      title={sheet.iframeTitle}
                      className="read-kandao-sheet-iframe"
                      allow="fullscreen; autoplay"
                      onLoad={onFrameLoad}
                    />
                  ) : null}
                  {frameState === "loading" ? (
                    <div className="read-kandao-sheet-state" role="status">
                      <p className="read-kandao-sheet-state-title">{sheet.loadingText}</p>
                    </div>
                  ) : null}
                  {frameState === "offline" ? (
                    <div className="read-kandao-sheet-state" role="status">
                      <p className="read-kandao-sheet-state-title">{sheet.offlineTitle}</p>
                      <p className="read-kandao-sheet-state-desc">{sheet.offlineDesc}</p>
                      <button
                        type="button"
                        className="read-companion-foot-link read-companion-foot-btn"
                        onClick={onRetry}
                      >
                        <span>{locale === "en" ? "Retry" : zhText("重试加载")}</span>
                      </button>
                    </div>
                  ) : null}
                </div>
                {sheet.appBar ? (
                  <div className="read-kandao-sheet-foot">
                    <div className="read-kandao-sheet-foot-meta">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sheet.appBar.icon}
                        alt=""
                        width={28}
                        height={28}
                        className="read-kandao-sheet-foot-icon"
                      />
                      <div className="read-kandao-sheet-foot-text">
                        <span className="read-kandao-sheet-foot-title">{sheet.appBar.title}</span>
                        <span className="read-kandao-sheet-foot-hint">{sheet.appBar.hint}</span>
                      </div>
                    </div>
                    <a
                      href={sheet.appBar.href}
                      className="read-companion-foot-link read-kandao-sheet-foot-cta"
                      onClick={(ev) => {
                        const bar = sheet.appBar;
                        if (!bar) return;
                        if (bar.pauseAudioBeforeOpen) onBeforeOpenApp();
                        const targetHref = bar.resolveClickHref();
                        const isNativeShell =
                          typeof document !== "undefined" &&
                          document.documentElement.dataset.nativeShell === "1";
                        if (isNativeShell || targetHref.startsWith("intent://") || isIosUa()) {
                          if (targetHref !== bar.href) {
                            ev.preventDefault();
                            window.location.href = targetHref;
                          }
                          return;
                        }
                        ev.preventDefault();
                        window.open(targetHref, "_blank", "noopener,noreferrer");
                      }}
                    >
                      <span>{sheet.appBar.ctaLabel}</span>
                      <SfArrowUpRightIcon />
                    </a>
                  </div>
                ) : null}
              </div>
  );
}
