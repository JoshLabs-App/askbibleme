"use client";

import { useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppTextSizeContext, type AppTextSize } from "@/components/app-shell/AppTextSizeProvider";
import { useAskbibleUser } from "@/components/auth/AskbibleUserProvider";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ShellNavDrawerReadingSyncSection } from "@/components/shell/ShellNavDrawerReadingSyncSection";
import { isNativeAppShellRuntime, openAskBibleSignIn } from "@/lib/auth/native-shell-auth";
import type { AppLocale } from "@/lib/i18n/config";
import { getLocalePickerLabel } from "@/lib/i18n/locale-display-labels";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import { fetchRemoteBuildMeta, getLoadedBuildId } from "@/lib/pwa/check-app-update";
import { readTranslationsHref } from "@/lib/read/read-translations-route";
import shellTabsData from "@/data/shell-tabs.json";

type ConfiguredDrawerLink = {
  id: string;
  route: string;
  section?: string;
  label?: Record<string, string>;
};

/**
 * 用户菜单（D-291，O-55 方案 B）：探索页右上头像点开，底部弹卡。
 * 账户卡 + 字号 + 宫格（圣经版本 / 语言 / 反馈；网页另有安装 App；欢迎页已下线、金句停顿不放（JOSHUA「停几秒也不需要放出来」））；登录后列读经同步、退出、删除账户。
 * 挪走：音乐（底栏已有）、金句停顿（按已存值 / 默认值走）、章末伴读开关（章末卡片就地开关）、检查更新与版本号（后台静默更新）。
 */

const TEXT_SIZES: AppTextSize[] = ["system", "standard", "large", "extra"];
const LOCALES: AppLocale[] = ["zh-CN", "zh-TW", "en"];

function useUiText() {
  const { locale } = useLocale();
  return (zh: string, en: string) => (locale === "en" ? en : locale === "zh-TW" ? toZhTwText(zh) : zh);
}

/** 打开用户弹卡的事件：头像按钮在探索页大标题行和顶部小标题栏各一个，弹卡本身挂在 AppShellTopBar（D-294） */
export const OPEN_USER_SHEET_EVENT = "askbible:open-user-sheet";

function ShellUserAvatarGlyph() {
  const { user } = useAskbibleUser();
  const initial = user ? (user.name || user.email || "").trim().charAt(0).toUpperCase() : "";
  if (initial) return <span className="shell-user-avatar-initial">{initial}</span>;
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <circle cx="12" cy="8" r="4" fill="currentColor" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="currentColor" />
    </svg>
  );
}

function Tile({ label, value, onClick }: { label: string; value: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="shell-user-sheet__tile" onClick={onClick}>
      <small>{label}</small>
      <b>{value}</b>
    </button>
  );
}

function Row({ label, detail, onClick }: { label: string; detail?: string; onClick: () => void }) {
  return (
    <button type="button" className="shell-user-sheet__row" onClick={onClick}>
      <span>{label}</span>
      {detail ? <span className="shell-user-sheet__row-detail">{detail}</span> : null}
    </button>
  );
}

type NativeBridgeHandle = {
  call?: (method: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>;
};

function getNativeBridge(): NativeBridgeHandle | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AskBibleBridge?: NativeBridgeHandle };
  return w.AskBibleBridge && typeof w.AskBibleBridge.call === "function" ? w.AskBibleBridge : null;
}

function shortPackCode(raw: string | null | undefined): string {
  const clean = String(raw ?? "").trim();
  if (!clean) return "";
  const parts = clean.split("-");
  const tail = parts[parts.length - 1] || clean;
  return tail.slice(0, 7);
}

function formatLocalUpdateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function SfRefreshIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

/**
 * part：弹层里用 "all"（默认）；探索页拆成两段——"top" 放页顶（账户、字号、版本、语言、账户操作），
 * "bottom" 放页底（反馈、安装、检查更新、回主页）（JOSHUA 2026-12-10）。
 * "prefs"：只有字号 / 译本 / 语言三项，放在圣经页右上角设置图标的小卡片里（JOSHUA 2026-12-10）。
 */
export function ShellUserSheetContent({
  onClose,
  part = "all",
}: {
  onClose: () => void;
  part?: "all" | "top" | "prefs" | "bottom";
}) {
  const showTop = part !== "bottom";
  const showBottom = part !== "top";
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { locale, setLocale, t } = useLocale();
  const tx = useUiText();
  const { bootstrapped, user, logout, deleteAccount } = useAskbibleUser();
  const { size, setSize } = useContext(AppTextSizeContext);
  const { translation, translationCatalog } = useReadBibleTranslationSettings();
  const inNativeShell = isNativeAppShellRuntime();
  const [view, setView] = useState<"main" | "language">("main");
  const [versionMeta, setVersionMeta] = useState<{
    appVersion: string;
    versionCode: number;
    bundleId: string;
    updatedAt: string;
    isHotPack: boolean;
  }>(() => ({
    appVersion: "",
    versionCode: 0,
    bundleId: typeof window !== "undefined" ? getLoadedBuildId() : "",
    updatedAt: "",
    isHotPack: false,
  }));
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateHint, setUpdateHint] = useState("");
  const [reminderState, setReminderState] = useState<{ enabled: boolean; hour: number; minute: number; denied: boolean }>({
    enabled: false,
    hour: 7,
    minute: 0,
    denied: false,
  });

  useEffect(() => {
    const bridge = getNativeBridge();
    if (!inNativeShell || !bridge?.call) return;
    let cancelled = false;
    void bridge
      .call("sys.getReminder")
      .then((res) => {
        if (cancelled || !res) return;
        setReminderState({
          enabled: Boolean(res.enabled),
          hour: typeof res.hour === "number" ? res.hour : 7,
          minute: typeof res.minute === "number" ? res.minute : 0,
          denied: Boolean(res.denied),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [inNativeShell]);

  const applyNativeReminder = (nextEnabled: boolean, nextHour: number, nextMinute: number) => {
    const bridge = getNativeBridge();
    if (!bridge?.call) return;
    setReminderState((prev) => ({ ...prev, enabled: nextEnabled, hour: nextHour, minute: nextMinute }));
    void bridge
      .call("sys.setReminder", {
        enabled: nextEnabled,
        hour: nextHour,
        minute: nextMinute,
        title: tx("读经提醒", "Reading reminder"),
        body: tx("今天可以安静读一会儿经。", "Take a quiet moment to read today."),
        route: "/read",
      })
      .then((res) => {
        if (!res) return;
        setReminderState({
          enabled: Boolean(res.enabled),
          hour: typeof res.hour === "number" ? res.hour : nextHour,
          minute: typeof res.minute === "number" ? res.minute : nextMinute,
          denied: Boolean(res.denied),
        });
      })
      .catch(() => {});
  };

  const drawerLinks = useMemo(() => {
    const list = (shellTabsData as { drawerLinks?: ConfiguredDrawerLink[] }).drawerLinks;
    return Array.isArray(list) ? list.filter((x) => x?.id && x?.route) : [];
  }, []);

  useEffect(() => {
    let cancelled = false;
    const bridge = getNativeBridge();
    if (bridge?.call) {
      void bridge
        .call("pack.status")
        .then((res) => {
          if (cancelled || !res) return;
          const appVer = typeof res.appVersion === "string" ? res.appVersion : "";
          const verCode = typeof res.versionCode === "number" ? res.versionCode : 0;
          const bId =
            typeof res.bundleId === "string"
              ? res.bundleId
              : typeof res.activeBundleId === "string"
                ? res.activeBundleId
                : getLoadedBuildId();
          const ts =
            (typeof res.activatedAt === "string" && res.activatedAt) ||
            (typeof res.builtAt === "string" && res.builtAt) ||
            "";
          setVersionMeta({
            appVersion: appVer,
            versionCode: verCode,
            bundleId: bId,
            updatedAt: ts,
            isHotPack: Boolean(res.isHotPack),
          });
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    void fetch("/pack-manifest.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { bundleId?: string; builtAt?: string } | null) => {
        if (cancelled || !data) return;
        setVersionMeta((prev) => ({
          ...prev,
          bundleId: data.bundleId || prev.bundleId || getLoadedBuildId(),
          updatedAt: data.builtAt || prev.updatedAt,
        }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleManualCheckUpdate = () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    setUpdateHint(tx("正在检查更新…", "Checking for updates…"));
    const nowHm = () => {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    };

    const bridge = getNativeBridge();
    if (bridge?.call) {
      void bridge
        .call("pack.checkNow")
        .then(async (res) => {
          const apkAvail = Boolean(res?.apkUpdateAvailable);
          const apkVer = typeof res?.apkNewVersion === "string" ? res.apkNewVersion : "";
          const hasPackUpdate = Boolean(res?.hasUpdate || res?.readyToSwap || res?.pendingBundleId);
          const reachable = res?.reachable !== false;
          if (!reachable) {
            setUpdateHint(tx("暂未连上更新服务器，请检查网络", "Cannot reach update server right now"));
            return;
          }
          if (apkAvail) {
            setUpdateHint(
              tx(
                `发现新版安装包 v${apkVer}，正在后台下载…`,
                `New app v${apkVer} found, downloading in background…`,
              ),
            );
          }
          if (hasPackUpdate) {
            const nextBundle =
              typeof res?.pendingBundleId === "string"
                ? res.pendingBundleId
                : typeof res?.bundleId === "string"
                  ? res.bundleId
                  : "";
            await bridge.call?.("pack.commitSwap", nextBundle ? { bundleId: nextBundle } : undefined).catch(() => {});
            setUpdateHint(tx("已更新至最新内容，正在刷新…", "Updated to latest content, refreshing…"));
            window.setTimeout(() => window.location.reload(), 300);
            return;
          }
          if (!apkAvail) {
            setUpdateHint(tx(`已是最新版本（${nowHm()} 检查）`, `Up to date (checked ${nowHm()})`));
          }
        })
        .catch(() => {
          setUpdateHint(tx("检查更新失败，请稍后重试", "Update check failed, please try again"));
        })
        .finally(() => {
          setCheckingUpdate(false);
        });
      return;
    }

    void fetchRemoteBuildMeta()
      .then((remote) => {
        const loaded = getLoadedBuildId();
        if (!remote) {
          setUpdateHint(tx("暂未连上更新服务器，请检查网络", "Cannot reach update server right now"));
          return;
        }
        if (remote.id && loaded && remote.id !== loaded) {
          setUpdateHint(tx("发现新版本，正在刷新…", "New version found, refreshing…"));
          window.dispatchEvent(new Event("askbible:manual-check-updates"));
          window.setTimeout(() => window.location.reload(), 350);
          return;
        }
        setUpdateHint(tx(`已是最新版本（${nowHm()} 检查）`, `Up to date (checked ${nowHm()})`));
      })
      .finally(() => {
        setCheckingUpdate(false);
      });
  };

  const versionLabel = useMemo(() => {
    const meta = translationCatalog.find((item) => item.id === translation.primaryTranslationId);
    if (!meta) return translation.primaryTranslationId;
    return locale === "en" ? meta.labelEn : locale === "zh-TW" ? toZhTwText(meta.labelZh) : meta.labelZh;
  }, [locale, translation.primaryTranslationId, translationCatalog]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const signIn = () => {
    onClose();
    openAskBibleSignIn((href) => router.push(href), pathname);
  };

  const removeAccount = () => {
    onClose();
    if (!window.confirm(`${t("auth.deleteAccountTitle")}\n\n${t("auth.deleteAccountMessage")}`)) return;
    void (async () => {
      const result = await deleteAccount();
      if (result.ok) return;
      const message =
        result.code === "admin_account"
          ? t("auth.deleteAccountAdminBlocked")
          : result.code === "network"
            ? t("auth.errorNetwork")
            : t("auth.deleteAccountFailedMessage");
      window.alert(`${t("auth.deleteAccountFailedTitle")}\n\n${message}`);
    })();
  };

  if (view === "language") {
    return (
      <div className="shell-user-sheet__body">
        <div className="shell-user-sheet__subhead">
          <button type="button" className="shell-user-sheet__back" onClick={() => setView("main")} aria-label={tx("返回", "Back")}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden>
              <path d="M14.5 6 9 12l5.5 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <strong>{tx("语言", "Language")}</strong>
        </div>
        <div className="shell-user-sheet__list">
          {LOCALES.map((item) => (
            <button
              key={item}
              type="button"
              className="shell-user-sheet__row"
              aria-pressed={locale === item}
              onClick={() => {
                if (item !== locale) setLocale(item);
                setView("main");
              }}
            >
              <span>{getLocalePickerLabel(item)}</span>
              {locale === item ? (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden className="shell-user-sheet__check">
                  <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : null}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const feedbackTile = (
    <Tile label={t("feedback.menuAction")} value={tx("写给我们", "Write to us")} onClick={() => go("/feedback")} />
  );
  const installTile = !inNativeShell ? (
    <Tile label={tx("安装", "Install")} value={t("install.menuAction")} onClick={() => go("/install")} />
  ) : null;

  const sizeLabels: Record<AppTextSize, string> = {
    system: tx("跟随系统", "System"),
    standard: tx("标准", "Standard"),
    large: tx("大", "Large"),
    extra: tx("特大", "Extra"),
  };

  // 圣经页右上角设置卡片：字号（点按轮换）· 译本 · 语言
  if (part === "prefs") {
    const nextSize = TEXT_SIZES[(TEXT_SIZES.indexOf(size) + 1) % TEXT_SIZES.length]!;
    return (
      <div className="shell-user-sheet__mini-pills">
        <button
          type="button"
          className="shell-user-sheet__mini-pill"
          onClick={() => setSize(nextSize)}
          aria-label={tx("全局字号", "App text size")}
        >
          {tx("字号", "Text")} · {sizeLabels[size]}
        </button>
        <button type="button" className="shell-user-sheet__mini-pill" onClick={() => go(readTranslationsHref())}>
          {versionLabel}
        </button>
        <button type="button" className="shell-user-sheet__mini-pill" onClick={() => setView("language")}>
          {getLocalePickerLabel(locale)}
        </button>
      </div>
    );
  }

  // 探索页页顶极简版（JOSHUA 2026-12-10「上部，设置极简」）：只一行账户
  if (part === "top") {
    return (
      <div className="shell-user-sheet__mini">
        <button
          type="button"
          className="shell-user-sheet__mini-account"
          onClick={user ? undefined : signIn}
          disabled={!bootstrapped}
          aria-disabled={user ? true : undefined}
        >
          <span className="shell-user-sheet__mini-avatar">
            <ShellUserAvatarGlyph />
          </span>
          <span className="shell-user-sheet__mini-text">
            <b>{user ? (user.name !== user.email ? user.name : user.email) : t("auth.drawerLogin")}</b>
            <span>{user ? user.email : tx("同步收藏、笔记与读经进度", "Sync favorites, notes and reading progress")}</span>
          </span>
          {!user ? <span className="shell-user-sheet__mini-chevron" aria-hidden>›</span> : null}
        </button>
      </div>
    );
  }

  return (
    <div className="shell-user-sheet__body">
      {showTop ? (
      <>
      <button
        type="button"
        className="shell-user-sheet__account"
        onClick={user ? undefined : signIn}
        disabled={!bootstrapped}
        aria-disabled={user ? true : undefined}
      >
        <span className="shell-user-sheet__avatar">
          <ShellUserAvatarGlyph />
        </span>
        <span className="shell-user-sheet__account-text">
          <b>{user ? (user.name !== user.email ? user.name : user.email) : t("auth.drawerLogin")}</b>
          <span>{user ? user.email : tx("同步收藏、笔记与读经进度", "Sync favorites, notes and reading progress")}</span>
        </span>
      </button>

      {bootstrapped && !user ? (
        <button type="button" className="shell-user-sheet__signin" onClick={signIn}>
          {t("auth.drawerLogin")}
        </button>
      ) : null}

      <div className="shell-user-sheet__seg" role="radiogroup" aria-label={tx("全局字号", "App text size")}>
        {TEXT_SIZES.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={size === value}
            className={size === value ? "is-on" : undefined}
            onClick={() => setSize(value)}
          >
            {sizeLabels[value]}
          </button>
        ))}
      </div>

      {part === "all" ? (
        <div className="shell-user-sheet__tiles">
          <Tile label={tx("圣经版本", "Bible version")} value={versionLabel} onClick={() => go(readTranslationsHref())} />
          <Tile label={tx("语言", "Language")} value={getLocalePickerLabel(locale)} onClick={() => setView("language")} />
          {feedbackTile}
          {installTile}
        </div>
      ) : (
        <div className="shell-user-sheet__tiles">
          <Tile label={tx("圣经版本", "Bible version")} value={versionLabel} onClick={() => go(readTranslationsHref())} />
          <Tile label={tx("语言", "Language")} value={getLocalePickerLabel(locale)} onClick={() => setView("language")} />
        </div>
      )}

      </>
      ) : null}

      {showBottom ? (
      <>
      {bootstrapped && user ? (
        <div className="shell-user-sheet__list">
          <ShellNavDrawerReadingSyncSection />
          <Row
            label={t("auth.drawerLogout")}
            onClick={() => {
              onClose();
              void logout();
            }}
          />
          <Row label={t("auth.deleteAccount")} onClick={removeAccount} />
        </div>
      ) : null}

      {(inNativeShell || drawerLinks.length > 0) ? (
        <div className="shell-user-sheet__list">
          {inNativeShell ? (
            <div className="shell-user-sheet__row shell-user-sheet__reminder-row">
              <button
                type="button"
                className="shell-user-sheet__reminder-toggle"
                aria-pressed={reminderState.enabled}
                onClick={() => applyNativeReminder(!reminderState.enabled, reminderState.hour, reminderState.minute)}
              >
                <span>{tx("每日读经提醒", "Daily reminder")}</span>
                <span className={`shell-user-sheet__badge ${reminderState.enabled ? "is-on" : ""}`}>
                  {reminderState.enabled ? tx("已开启", "On") : tx("已关闭", "Off")}
                </span>
              </button>
              <input
                type="time"
                aria-label={tx("提醒时间", "Reminder time")}
                className="shell-user-sheet__time-input"
                value={`${String(reminderState.hour).padStart(2, "0")}:${String(reminderState.minute).padStart(2, "0")}`}
                onChange={(e) => {
                  const [hh, mm] = e.target.value.split(":").map(Number);
                  if (Number.isInteger(hh) && Number.isInteger(mm)) {
                    applyNativeReminder(true, hh, mm);
                  }
                }}
              />
            </div>
          ) : null}
          {drawerLinks.map((link) => {
            const labelMap = link.label || {};
            const labelText = labelMap[locale] || (locale === "zh-TW" ? labelMap["zh-CN"] : undefined) || labelMap["zh-CN"] || labelMap.en || link.id;
            const isExt = /^https?:\/\//i.test(link.route);
            return (
              <Row
                key={link.id}
                label={labelText}
                detail="›"
                onClick={() => {
                  onClose();
                  if (isExt) {
                    window.open(link.route, "_blank", "noopener,noreferrer");
                  } else {
                    go(link.route);
                  }
                }}
              />
            );
          })}
        </div>
      ) : null}

      {part === "bottom" ? (
        <div className="shell-user-sheet__tiles">
          {feedbackTile}
          {installTile}
        </div>
      ) : null}
      <div className="shell-user-sheet__version-card">
        <div className="shell-user-sheet__version-meta">
          <span className="shell-user-sheet__version-title">
            {versionMeta.appVersion
              ? `${tx("版本", "Version")} ${versionMeta.appVersion}${versionMeta.versionCode > 0 ? ` (${versionMeta.versionCode})` : ""}${shortPackCode(versionMeta.bundleId) ? ` · ${shortPackCode(versionMeta.bundleId)}` : ""}`
              : `${tx("网页版", "Web")}${shortPackCode(versionMeta.bundleId) ? ` · ${shortPackCode(versionMeta.bundleId)}` : ""}`}
          </span>
          {formatLocalUpdateTime(versionMeta.updatedAt) ? (
            <span className="shell-user-sheet__version-time">
              {tx("更新时间", "Updated")} {formatLocalUpdateTime(versionMeta.updatedAt)}
            </span>
          ) : null}
          {updateHint ? <span className="shell-user-sheet__version-hint">{updateHint}</span> : null}
        </div>
        <button
          type="button"
          className="shell-user-sheet__update-btn"
          disabled={checkingUpdate}
          onClick={handleManualCheckUpdate}
        >
          <SfRefreshIcon />
          <span>{checkingUpdate ? tx("检查中…", "Checking…") : tx("检查更新", "Check update")}</span>
        </button>
      </div>

      {!inNativeShell ? (
        // 回官网主页（askbible.me/）：网页版首页是 /web，这里故意写 "/"
        <button type="button" className="shell-user-sheet__link" onClick={() => go("/")}>
          {tx("回主页", "Back to homepage")} · askbible.me
        </button>
      ) : null}
      </>
      ) : null}
    </div>
  );
}
