import type { AppLocale } from "@/lib/i18n/config";

export type LocalizedMap = Record<string, string>;

export type SiblingAppEntry = {
  id: string;
  icon?: string;
  name: LocalizedMap;
  tagline: LocalizedMap;
  ios?: string;
  googlePlay?: string;
  android?: string;
  androidPackage?: string;
  androidVersionUrl?: string;
  androidApkUrl?: string;
  web?: string;
};

export type AndroidSiblingActionKind = "install" | "update" | "open";

export type AndroidSiblingStatusItem = {
  installed: boolean;
  localVersionCode: number | null;
  localVersionName: string | null;
  remoteVersionCode: number | null;
  remoteVersionName: string | null;
  apkUrl: string | null;
  apkSize: number;
  apkSha256: string | null;
  downloadUrl: string | null;
  action: AndroidSiblingActionKind;
  downloading: boolean;
  progress: number;
};

export type AndroidSiblingProgressEvent = {
  id: string;
  phase: "downloading" | "verifying" | "installing" | "error";
  progress: number;
};

export type ResolvedAndroidSiblingButton = {
  kind: AndroidSiblingActionKind | "web";
  label: string;
  mode: "direct-install" | "open-app" | "external";
  href?: string;
  primary: boolean;
  disabled?: boolean;
};

export type ResolvedAndroidSiblingView = {
  badgeText: string | null;
  buttons: ResolvedAndroidSiblingButton[];
  busy: boolean;
};

function isSimpleVersionLabel(version: string | null | undefined): string | null {
  const trimmed = (version ?? "").trim();
  if (!trimmed) return null;
  if (trimmed.length > 16 || /\s/.test(trimmed)) return null;
  return trimmed.startsWith("v") || trimmed.startsWith("V") ? trimmed : `v${trimmed}`;
}

function localizedText(locale: AppLocale, zhCN: string, zhTW: string, en: string): string {
  if (locale === "en") return en;
  if (locale === "zh-TW") return zhTW;
  return zhCN;
}

export function resolveSiblingExternalAndroidUrl(
  app: SiblingAppEntry,
  status?: AndroidSiblingStatusItem,
): string | null {
  const raw = app.googlePlay || status?.downloadUrl || app.android || app.web || null;
  if (!raw) return null;
  if (
    (app.id === "tingdao" || app.id === "chadao" || app.id === "kandao") &&
    !raw.includes("play.google.com") &&
    !raw.includes("from=")
  ) {
    return `${raw}${raw.includes("?") ? "&" : "?"}from=askbible`;
  }
  return raw;
}

export function resolveSiblingWebUrl(app: SiblingAppEntry): string | null {
  const raw = app.web;
  if (!raw) return null;
  if (
    (app.id === "tingdao" || app.id === "chadao" || app.id === "kandao") &&
    !raw.includes("from=")
  ) {
    return `${raw}${raw.includes("?") ? "&" : "?"}from=askbible`;
  }
  return raw;
}

/**
 * 计算安卓原生壳内探索页「系列软件」单行展示状态：
 * - 官网直装版 (`canDirectInstall === true`)：安装 / 更新 / 打开直接触发应用内下载安装或唤起；
 * - Google Play 版 (`canDirectInstall === false`)：保持合规检测本机状态，安装/更新跳转合规外链，已装且最新直接「打开」；
 * - 无独立安卓包（或无包名）：退回网页版外链按钮。
 */
export function resolveAndroidSiblingAction(
  app: SiblingAppEntry,
  status: AndroidSiblingStatusItem | undefined,
  progress: AndroidSiblingProgressEvent | undefined,
  canDirectInstall: boolean,
  locale: AppLocale,
): ResolvedAndroidSiblingView {
  const webHref = resolveSiblingWebUrl(app);
  const webLabel = localizedText(locale, "网页版", "網頁版", "Web");

  if (!app.androidPackage || !status) {
    const extHref = resolveSiblingExternalAndroidUrl(app, status);
    const buttons: ResolvedAndroidSiblingButton[] = [];
    if (extHref && extHref !== webHref) {
      buttons.push({
        kind: "install",
        label: localizedText(locale, "安装", "安裝", "Install"),
        mode: "external",
        href: extHref,
        primary: true,
      });
    }
    if (webHref) {
      buttons.push({
        kind: "web",
        label: webLabel,
        mode: "external",
        href: webHref,
        primary: buttons.length === 0,
      });
    }
    return { badgeText: null, buttons, busy: false };
  }

  const activePhase =
    progress && progress.phase !== "error" && progress.phase !== "installing"
      ? progress.phase
      : status.downloading
        ? "downloading"
        : null;
  const activePct = progress?.progress ?? status.progress ?? 0;

  if (activePhase) {
    const label =
      activePhase === "verifying"
        ? localizedText(locale, "校验中", "校驗中", "Verifying")
        : activePct > 0
          ? localizedText(locale, `下载中 ${activePct}%`, `下載中 ${activePct}%`, `${activePct}%`)
          : localizedText(locale, "下载中", "下載中", "Downloading");
    const buttons: ResolvedAndroidSiblingButton[] = [
      {
        kind: status.action === "update" ? "update" : "install",
        label,
        mode: "direct-install",
        primary: true,
        disabled: true,
      },
    ];
    if (status.installed) {
      buttons.push({
        kind: "open",
        label: localizedText(locale, "打开", "打開", "Open"),
        mode: "open-app",
        primary: false,
      });
    }
    return {
      badgeText: status.action === "update" ? localizedText(locale, "有新版", "有新版", "Update") : null,
      buttons,
      busy: true,
    };
  }

  if (status.action === "open") {
    return {
      badgeText: null,
      busy: false,
      buttons: [
        {
          kind: "open",
          label: localizedText(locale, "打开", "打開", "Open"),
          mode: "open-app",
          primary: true,
        },
      ],
    };
  }

  if (status.action === "update") {
    const verLabel = isSimpleVersionLabel(status.remoteVersionName);
    const badgeText = verLabel
      ? localizedText(locale, `有新版 ${verLabel}`, `有新版 ${verLabel}`, `Update ${verLabel}`)
      : localizedText(locale, "有新版", "有新版", "Update");
    const extHref = resolveSiblingExternalAndroidUrl(app, status) ?? undefined;
    const canInstallInApp = canDirectInstall && Boolean(status.apkUrl || app.androidApkUrl || app.androidVersionUrl);
    return {
      badgeText,
      busy: false,
      buttons: [
        {
          kind: "update",
          label: localizedText(locale, "更新", "更新", "Update"),
          mode: canInstallInApp ? "direct-install" : "external",
          href: canInstallInApp ? undefined : extHref,
          primary: true,
        },
        {
          kind: "open",
          label: localizedText(locale, "打开", "打開", "Open"),
          mode: "open-app",
          primary: false,
        },
      ],
    };
  }

  // status.action === "install"
  const extHref = resolveSiblingExternalAndroidUrl(app, status) ?? undefined;
  const canInstallInApp = canDirectInstall && Boolean(status.apkUrl || app.androidApkUrl || app.androidVersionUrl);
  const buttons: ResolvedAndroidSiblingButton[] = [
    {
      kind: "install",
      label: localizedText(locale, "安装", "安裝", "Install"),
      mode: canInstallInApp ? "direct-install" : "external",
      href: canInstallInApp ? undefined : extHref,
      primary: true,
    },
  ];
  if (webHref) {
    buttons.push({
      kind: "web",
      label: webLabel,
      mode: "external",
      href: webHref,
      primary: false,
    });
  }
  return { badgeText: null, buttons, busy: false };
}
