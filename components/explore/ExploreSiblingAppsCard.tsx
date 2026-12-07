"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import siblingCatalog from "@/data/sibling-apps/apps.json";
import { decorateSiblingAppSsoUrl, readStoredAskbibleWebSession } from "@/lib/askbible-web-auth-client";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { AppLocale } from "@/lib/i18n/config";
import {
  resolveAndroidSiblingAction,
  resolveSiblingWebUrl,
  type AndroidSiblingProgressEvent,
  type AndroidSiblingStatusItem,
  type LocalizedMap,
  type ResolvedAndroidSiblingButton,
  type SiblingAppEntry,
} from "@/lib/explore/sibling-apps-state";

type SiblingStatusResponse = {
  canDirectInstall?: boolean;
  apps?: Record<string, AndroidSiblingStatusItem>;
};

type SiblingActionResult = {
  ok?: boolean;
  reason?: string;
};

type AndroidSiblingBridgeHandle = {
  platform?: string;
  call: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
};

const LOCAL_SIBLING_ICONS: Record<string, string> = {
  tingdao: "/site/sibling-tingdao.png",
  chadao: "/site/sibling-chadao.png",
  kandao: "/site/sibling-kandao.png",
  tovcore: "/site/sibling-tovcore.png",
};

function getAndroidBridge(): AndroidSiblingBridgeHandle | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AskBibleBridge?: AndroidSiblingBridgeHandle };
  const b = w.AskBibleBridge;
  if (!b || b.platform !== "android" || typeof b.call !== "function") return null;
  return b;
}

function pickLocalized(map: LocalizedMap | undefined, locale: AppLocale): string {
  if (!map) return "";
  return map[locale] ?? map["zh-CN"] ?? map.en ?? "";
}

function openExternalUrlWithSso(href: string) {
  if (readStoredAskbibleWebSession() && !href.includes("apps.apple.com") && !href.includes("play.google.com")) {
    void decorateSiblingAppSsoUrl(href).then((url) => {
      window.open(url, "_blank", "noopener,noreferrer");
    });
    return;
  }
  window.open(href, "_blank", "noopener,noreferrer");
}

/**
 * 探索页「同系列软件推荐下载」轻模块：
 * - 真源复用 `data/sibling-apps/apps.json`（遵守 D-42 过滤掉 askbible 自身），图标优先读本地 `/site/sibling-*.png`；
 * - 在安卓原生壳内自动检测本机安装态与远端版本（官网直装版支持应用内下载安装/更新，Play 版合规外链跳转）；
 * - Web / iOS / 老版本安卓壳保持原有外链展示，无报错降级。
 */
export function ExploreSiblingAppsCard() {
  const { locale } = useLocale();
  const page = siblingCatalog.page as Record<string, LocalizedMap>;
  const apps = (siblingCatalog.apps as SiblingAppEntry[]).filter((item) => item.id !== "askbible");

  const [nativeStatuses, setNativeStatuses] = useState<Record<string, AndroidSiblingStatusItem> | null>(null);
  const [canDirectInstall, setCanDirectInstall] = useState(false);
  const [progressById, setProgressById] = useState<Record<string, AndroidSiblingProgressEvent>>({});
  const [hintById, setHintById] = useState<Record<string, string>>({});
  const lastFetchAtRef = useRef(0);

  const fetchNativeStatuses = useCallback(
    async (forceRefresh = false) => {
      const bridge = getAndroidBridge();
      if (!bridge) return;
      const now = Date.now();
      if (!forceRefresh && now - lastFetchAtRef.current < 1500) return;
      lastFetchAtRef.current = now;
      try {
        const payload = apps
          .filter((a) => Boolean(a.androidPackage))
          .map((a) => ({
            id: a.id,
            androidPackage: a.androidPackage,
            androidVersionUrl: a.androidVersionUrl ?? "",
            androidApkUrl: a.androidApkUrl ?? "",
          }));
        if (payload.length === 0) return;
        const res = (await bridge.call("sys.siblingStatus", {
          apps: payload,
          forceRefresh,
        })) as SiblingStatusResponse | null;
        if (res && res.apps) {
          setCanDirectInstall(Boolean(res.canDirectInstall));
          setNativeStatuses(res.apps);
        }
      } catch {
        // 老版本安卓壳不支持 sys.siblingStatus 时静默保持外链模式
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    const bridge = getAndroidBridge();
    if (!bridge) return;

    void fetchNativeStatuses(false);

    const onProgress = (ev: Event) => {
      const detail = (ev as CustomEvent<AndroidSiblingProgressEvent | undefined>).detail;
      if (!detail || !detail.id) return;
      setProgressById((prev) => ({ ...prev, [detail.id]: detail }));
      if (detail.phase === "installing") {
        setHintById((prev) => {
          if (!(detail.id in prev)) return prev;
          const next = { ...prev };
          delete next[detail.id];
          return next;
        });
      }
    };

    const onResumed = () => {
      setHintById({});
      setProgressById({});
      void fetchNativeStatuses(false);
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") onResumed();
    };

    window.addEventListener("askbible:sibling.progress", onProgress);
    window.addEventListener("askbible:shell.resumed", onResumed);
    window.addEventListener("focus", onResumed);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("askbible:sibling.progress", onProgress);
      window.removeEventListener("askbible:shell.resumed", onResumed);
      window.removeEventListener("focus", onResumed);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchNativeStatuses]);

  const handleAndroidButtonClick = useCallback(
    async (app: SiblingAppEntry, btn: ResolvedAndroidSiblingButton, status?: AndroidSiblingStatusItem) => {
      const bridge = getAndroidBridge();
      if (!bridge) {
        if (btn.href) openExternalUrlWithSso(btn.href);
        return;
      }

      if (btn.mode === "external") {
        if (btn.href) openExternalUrlWithSso(btn.href);
        return;
      }

      if (btn.mode === "open-app" && app.androidPackage) {
        try {
          const res = (await bridge.call("sys.siblingOpen", {
            packageName: app.androidPackage,
          })) as SiblingActionResult | null;
          if (res?.ok) return;
        } catch {
          // 唤起失败时回退外链
        }
        const fallbackHref = btn.href || resolveSiblingWebUrl(app) || app.android;
        if (fallbackHref) openExternalUrlWithSso(fallbackHref);
        return;
      }

      if (btn.mode === "direct-install") {
        setHintById((prev) => {
          if (!(app.id in prev)) return prev;
          const next = { ...prev };
          delete next[app.id];
          return next;
        });
        setProgressById((prev) => ({
          ...prev,
          [app.id]: { id: app.id, phase: "downloading", progress: 0 },
        }));
        try {
          const res = (await bridge.call("sys.siblingInstall", {
            id: app.id,
            androidPackage: app.androidPackage ?? "",
            androidVersionUrl: app.androidVersionUrl ?? "",
            androidApkUrl: app.androidApkUrl ?? "",
            apkUrl: status?.apkUrl ?? "",
            apkSize: status?.apkSize ?? 0,
            apkSha256: status?.apkSha256 ?? "",
            remoteVersionCode: status?.remoteVersionCode ?? 0,
          })) as SiblingActionResult | null;

          if (res?.ok) {
            setProgressById((prev) => {
              const next = { ...prev };
              delete next[app.id];
              return next;
            });
            return;
          }

          setProgressById((prev) => {
            const next = { ...prev };
            delete next[app.id];
            return next;
          });

          if (res?.reason === "need_install_permission") {
            const msg =
              locale === "en"
                ? "Allow app installs in system settings, then tap again."
                : locale === "zh-TW"
                  ? "請在系統設定開啟允許安裝權限後，再點一次。"
                  : "请在系统设置开启允许安装权限后，再点一次。";
            setHintById((prev) => ({ ...prev, [app.id]: msg }));
            return;
          }

          if (res?.reason === "play_channel") {
            const extHref = app.googlePlay || status?.downloadUrl || app.android || app.web;
            if (extHref) openExternalUrlWithSso(extHref);
            return;
          }

          if (res?.reason !== "already_downloading") {
            const errMsg =
              locale === "en"
                ? "Download incomplete. Tap to try again."
                : locale === "zh-TW"
                  ? "下載未完成，請重試。"
                  : "下载未完成，请重试。";
            setHintById((prev) => ({ ...prev, [app.id]: errMsg }));
          }
        } catch {
          setProgressById((prev) => {
            const next = { ...prev };
            delete next[app.id];
            return next;
          });
          const errMsg =
            locale === "en"
              ? "Download incomplete. Tap to try again."
              : locale === "zh-TW"
                ? "下載未完成，請重試。"
                : "下载未完成，请重试。";
          setHintById((prev) => ({ ...prev, [app.id]: errMsg }));
        }
      }
    },
    [locale],
  );

  if (apps.length === 0) return null;

  const heading =
    locale === "en"
      ? "More Apps"
      : locale === "zh-TW"
        ? "系列軟體"
        : "系列软件";
  const iosLabel = pickLocalized(page.appStore, locale) || "App Store";
  const playLabel = pickLocalized(page.googlePlay, locale) || "Google Play";
  const androidLabel = pickLocalized(page.android, locale) || "Android";
  const webLabel = pickLocalized(page.web, locale) || "Web";

  return (
    <section className="explore-light-module" aria-label={heading}>
      <div className="explore-light-module-head">
        <h2 className="explore-light-module-title">{heading}</h2>
      </div>

      <div className="explore-sibling-card">
        {apps.map((app, index) => {
          const name = pickLocalized(app.name, locale);
          const tagline = pickLocalized(app.tagline, locale);
          const iconSrc = LOCAL_SIBLING_ICONS[app.id] ?? app.icon ?? "";
          const nativeStatus = nativeStatuses ? nativeStatuses[app.id] : undefined;
          const isAndroidDetected = nativeStatuses !== null;

          if (isAndroidDetected) {
            const resolved = resolveAndroidSiblingAction(
              app,
              nativeStatus,
              progressById[app.id],
              canDirectInstall,
              locale,
            );
            const hint = hintById[app.id];

            return (
              <div
                key={app.id}
                className={[
                  "explore-sibling-row",
                  index > 0 ? "explore-sibling-row--divided" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {iconSrc ? (
                  <img
                    src={iconSrc}
                    alt=""
                    width={42}
                    height={42}
                    loading="lazy"
                    decoding="async"
                    className="explore-sibling-icon"
                  />
                ) : null}

                <div className="explore-sibling-body">
                  <div className="explore-sibling-title-row">
                    <span className="explore-sibling-title">{name}</span>
                    {resolved.badgeText ? (
                      <span className="explore-sibling-badge">{resolved.badgeText}</span>
                    ) : null}
                  </div>
                  <p className="explore-sibling-desc">{tagline}</p>

                  {resolved.buttons.length > 0 ? (
                    <div className="explore-sibling-actions">
                      {resolved.buttons.map((btn) => (
                        <button
                          key={`${app.id}-${btn.kind}-${btn.label}`}
                          type="button"
                          disabled={btn.disabled}
                          onClick={() => void handleAndroidButtonClick(app, btn, nativeStatus)}
                          className={[
                            "explore-sibling-pill",
                            btn.primary ? "explore-sibling-pill--primary" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {hint ? <p className="explore-sibling-hint">{hint}</p> : null}
                </div>
              </div>
            );
          }

          const links: { label: string; href: string; primary?: boolean }[] = [];
          if (app.ios) links.push({ label: iosLabel, href: app.ios, primary: true });
          if (app.googlePlay) links.push({ label: playLabel, href: app.googlePlay, primary: links.length === 0 });
          if (app.android) links.push({ label: androidLabel, href: app.android, primary: links.length === 0 });
          if (app.web) {
            const webHref = resolveSiblingWebUrl(app) ?? app.web;
            links.push({ label: webLabel, href: webHref, primary: links.length === 0 });
          }

          return (
            <div
              key={app.id}
              className={[
                "explore-sibling-row",
                index > 0 ? "explore-sibling-row--divided" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {iconSrc ? (
                <img
                  src={iconSrc}
                  alt=""
                  width={42}
                  height={42}
                  loading="lazy"
                  decoding="async"
                  className="explore-sibling-icon"
                />
              ) : null}

              <div className="explore-sibling-body">
                <div className="explore-sibling-title">{name}</div>
                <p className="explore-sibling-desc">{tagline}</p>
                {links.length > 0 ? (
                  <div className="explore-sibling-actions">
                    {links.map((link) => (
                      <a
                        key={`${app.id}-${link.label}`}
                        href={link.href}
                        onClick={(ev) => {
                          if (!readStoredAskbibleWebSession()) return;
                          if (link.href.includes("apps.apple.com") || link.href.includes("play.google.com")) return;
                          ev.preventDefault();
                          void decorateSiblingAppSsoUrl(link.href).then((url) => {
                            window.open(url, "_blank", "noopener,noreferrer");
                          });
                        }}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={[
                          "explore-sibling-pill",
                          link.primary ? "explore-sibling-pill--primary" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {link.label}
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
