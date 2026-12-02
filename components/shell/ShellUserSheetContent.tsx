"use client";

import { useContext, useMemo, useState, type ReactNode } from "react";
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
import { readTranslationsHref } from "@/lib/read/read-translations-route";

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

export function ShellUserAvatarButton({ className }: { className?: string }) {
  const { locale } = useLocale();
  return (
    <button
      type="button"
      className={["shell-user-avatar-btn", className].filter(Boolean).join(" ")}
      aria-label={locale === "en" ? "Account and settings" : locale === "zh-TW" ? "帳號與設定" : "账户与设置"}
      aria-haspopup="dialog"
      onClick={() => window.dispatchEvent(new Event(OPEN_USER_SHEET_EVENT))}
    >
      <ShellUserAvatarGlyph />
    </button>
  );
}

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

export function ShellUserSheetContent({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { locale, setLocale, t } = useLocale();
  const tx = useUiText();
  const { bootstrapped, user, logout, deleteAccount } = useAskbibleUser();
  const { size, setSize } = useContext(AppTextSizeContext);
  const { translation, translationCatalog } = useReadBibleTranslationSettings();
  const inNativeShell = isNativeAppShellRuntime();
  const [view, setView] = useState<"main" | "language">("main");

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

  const sizeLabels: Record<AppTextSize, string> = {
    system: tx("跟随系统", "System"),
    standard: tx("标准", "Standard"),
    large: tx("大", "Large"),
    extra: tx("特大", "Extra"),
  };

  return (
    <div className="shell-user-sheet__body">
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

      <div className="shell-user-sheet__tiles">
        <Tile label={tx("圣经版本", "Bible version")} value={versionLabel} onClick={() => go(readTranslationsHref())} />
        <Tile label={tx("语言", "Language")} value={getLocalePickerLabel(locale)} onClick={() => setView("language")} />
        <Tile label={t("feedback.menuAction")} value={tx("写给我们", "Write to us")} onClick={() => go("/feedback")} />
        {!inNativeShell ? (
          <Tile label={tx("安装", "Install")} value={t("install.menuAction")} onClick={() => go("/install")} />
        ) : null}
      </div>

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

      {!inNativeShell ? (
        // 回官网主页（askbible.me/）：网页版首页是 /web，这里故意写 "/"
        <button type="button" className="shell-user-sheet__link" onClick={() => go("/")}>
          {tx("回主页", "Back to homepage")} · askbible.me
        </button>
      ) : null}
    </div>
  );
}
