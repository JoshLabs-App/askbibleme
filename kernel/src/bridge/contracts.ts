/**
 * D-47 / D-50 统一内核 <-> 原生轻壳 5 组最小双向契约（Contract First）
 * 所有业务代码与原生桥接统一走此契约定义。
 */

export const LOCAL_DB_ROUTES = {
  chapter: "/local-db/chapter",
  search: "/local-db/search",
  translations: "/local-db/translations",
  xrefs: "/local-db/xrefs",
  infoEdition: "/local-db/info-edition",
  verseTimings: "/local-db/verse-timings",
} as const;

export type PlatformKind = "ios" | "android" | "web";

/* -------------------------------------------------------------------------- */
/* 1. 本地经文库与伴读数据 (bible)                                            */
/* -------------------------------------------------------------------------- */

export interface BibleVerse {
  verse: number;
  text: string;
  redLetter?: boolean;
  refCount?: number;
}

export interface BibleChapterPayload {
  translationId: string;
  bookId: string;
  chapter: number;
  verses: BibleVerse[];
  source: "sqlite" | "opfs-sqlite" | "indexeddb" | "memory" | "network" | "bundled";
}

export interface BibleSearchHit {
  translationId: string;
  bookId: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface BibleTranslationInfo {
  id: string;
  name: string;
  shortName: string;
  language: "zh-Hans" | "zh-Hant" | "en" | "es";
  bundled?: boolean;
  downloaded?: boolean;
  sizeBytes?: number;
}

export interface VerseTimingCue {
  verse: number;
  start: number;
  end: number;
}

export interface XrefTarget {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  priority?: number;
}

export interface ChapterVerseXrefs {
  verse: number;
  outgoing: XrefTarget[];
}

export interface PostReadingEditionData {
  exploreMarkdown?: string | null;
  infoMarkdown?: string | null;
  infoEnMarkdown?: string | null;
}

export interface SermonLessonItem {
  k: string;
  t: string;
  s: string;
  u: string;
  b?: string;
}

export interface CompanionChapterEntry {
  cd?: {
    t: string;
    qs: string[];
  };
  td?: {
    bk: string;
    total: number;
    ls: SermonLessonItem[];
  };
}

/* -------------------------------------------------------------------------- */
/* 2. 三路音频 (audio)                                                        */
/* -------------------------------------------------------------------------- */

export type AudioStreamKind = "music" | "scripture" | "verse";

export type AudioAction =
  | "play"
  | "pause"
  | "resume"
  | "stop"
  | "toggle"
  | "seek"
  | "next"
  | "prev"
  | "setQueue"
  | "setsleeptimer"
  | "setvolume";

export interface AudioIntentRequest {
  stream: AudioStreamKind | "ambient";
  action: AudioAction;
  payload?: {
    trackId?: string;
    albumId?: string;
    album?: string;
    title?: string;
    artist?: string;
    url?: string;
    bookId?: string;
    chapter?: number;
    verse?: number;
    verseKey?: string;
    translationId?: string;
    positionSec?: number;
    slotId?: string;
    volume?: number;
    gain?: number;
    minutes?: number;
    queue?: Array<{
      url: string;
      title?: string;
      bookId?: string;
      chapter?: number;
      translationId?: string;
    }>;
  };
  origin?: string;
}

export interface AudioStreamState {
  wantPlaying: boolean;
  isPlaying: boolean;
  title: string;
  subtitle?: string;
  url?: string;
  bookId?: string;
  chapter?: number;
  verse?: number;
  positionSec: number;
  durationSec: number;
}

export interface AudioStateSnapshot {
  audibleStreams: AudioStreamKind[];
  music: AudioStreamState;
  scripture: AudioStreamState;
  verse: AudioStreamState;
  updatedAt: number;
}

/* -------------------------------------------------------------------------- */
/* 3. 导航壳联动 (shell)                                                      */
/* -------------------------------------------------------------------------- */

export type ShellTabId = "home" | "panorama" | "plan" | "read" | "explore" | (string & {});

export type ThemeMode = "light" | "dark" | "system";

export type HapticStyle = "light" | "medium" | "success";

/* -------------------------------------------------------------------------- */
/* 4. 离线包与热更 (pack)                                                     */
/* -------------------------------------------------------------------------- */

export interface PackStatus {
  bundleId: string;
  builtAt: string;
  activatedAt?: string | null;
  appVersion?: string;
  versionCode?: number;
  isHotPack?: boolean;
  pendingBundleId?: string | null;
  readyToSwap: boolean;
  platform: PlatformKind;
  downloadedTranslations: string[];
  lastCheckedAt?: string | null;
  opfsReady?: boolean;
}

export interface PackReadyToSwapPayload {
  bundleId: string;
}

/* -------------------------------------------------------------------------- */
/* 5. 账号与系统 (auth / sys)                                                 */
/* -------------------------------------------------------------------------- */

export type AuthProvider = "apple" | "google" | "email";

export interface AuthSession {
  signedIn: boolean;
  userId?: string;
  email?: string;
  displayName?: string;
  provider?: AuthProvider;
  token?: string;
}

export interface ReminderConfig {
  enabled: boolean;
  hour: number;
  minute: number;
  title?: string;
  body?: string;
  route?: string;
}

/* -------------------------------------------------------------------------- */
/* 统一双向 Method & Event 映射                                               */
/* -------------------------------------------------------------------------- */

export interface AskBibleBridgeMethodMap {
  "audio.intent": {
    args: AudioIntentRequest;
    result: AudioStateSnapshot;
  };
  "shell.setTab": {
    args: { tab: ShellTabId; route?: string };
    result: { ok: boolean };
  };
  /** 内核开到某一章时告诉原生壳（壳据此设当前章、出原生播放坞、记阅读进度）。iOS / 安卓壳都已实现。 */
  "reader.openChapter": {
    args: { bookId: string; chapter: number };
    result: { ok?: boolean; bookId: string; chapter: number };
  };
  /** 章页纯读模式时让原生底栏淡出 / 回来（D-305 / O-61）。iOS / 安卓壳已实现。 */
  "shell.setChromeHidden": {
    args: { hidden: boolean };
    result: { ok?: boolean; hidden: boolean };
  };
  "shell.setTheme": {
    args: { mode: ThemeMode };
    result: { ok: boolean; resolved: "light" | "dark" };
  };
  "shell.haptic": {
    args: { style: HapticStyle };
    result: { ok: boolean };
  };
  "pack.status": {
    args: undefined;
    result: PackStatus;
  };
  "pack.checkNow": {
    args: undefined;
    result: {
      hasUpdate: boolean;
      bundleId: string;
      builtAt?: string | null;
      activatedAt?: string | null;
      pendingBundleId?: string | null;
      reachable?: boolean;
      apkUpdateAvailable?: boolean;
      apkNewVersion?: string | null;
    };
  };
  "pack.downloadTranslation": {
    args: { id: string; downloadUrl?: string };
    result: { ok: boolean; id: string; cachedCount?: number };
  };
  "pack.commitSwap": {
    args: { bundleId?: string } | undefined;
    result: { ok: boolean };
  };
  "pack.bootHealthy": {
    args: { mounted?: boolean; route?: string } | undefined;
    result: { ok: boolean; verified?: boolean; bundleId?: string };
  };
  "pack.bootFailed": {
    args: { reason?: string; route?: string } | undefined;
    result: { ok: boolean; reason?: string };
  };
  "pack.setChannel": {
    args: { channel: "stable" | "preview" };
    result: PackStatus;
  };
  "auth.signIn": {
    args: { provider: AuthProvider; email?: string; code?: string };
    result: AuthSession;
  };
  "auth.setSession": {
    args: {
      sessionToken: string;
      expiresAt?: string;
      user: {
        id: string;
        email: string;
        name?: string;
        locale?: string | null;
        isAdmin?: boolean;
        createdAt?: string | null;
      };
    };
    result: AuthSession;
  };
  "auth.getSession": {
    args: undefined;
    result: AuthSession;
  };
  "auth.signOut": {
    args: undefined;
    result: { ok: boolean };
  };
  "sys.getReminder": {
    args: undefined;
    result: { ok: boolean; enabled: boolean; hour: number; minute: number; denied?: boolean };
  };
  "sys.setReminder": {
    args: ReminderConfig;
    result: { ok: boolean; enabled: boolean; hour: number; minute: number };
  };
  "sys.syncWidget": {
    args: { verse: { ref: string; text: string; bookId: string; chapter: number } };
    result: { ok: boolean };
  };
  "sys.shareImage": {
    args: { dataUrl?: string; text: string };
    result: { ok: boolean; method: "native" | "web-share" | "clipboard" };
  };
  /**
   * O-71 远程推送预埋：壳只负责申请权限 + 交出令牌（iOS APNs / 安卓 FCM），
   * 令牌存哪、推什么、何时推全由网页 + 服务端决定。推送 data 带 `route`（站内路径）时点通知直达该页；
   * data `action: "pack.check"` 的静默推送会让壳立即拉一次热更包。
   */
  "push.register": {
    args: undefined;
    result: PushRegistration;
  };
  "push.getToken": {
    args: undefined;
    result: {
      permission: "granted" | "denied" | "notDetermined" | "unsupported";
      token?: string;
      platform: PushPlatform;
      environment?: "sandbox" | "production";
    };
  };
  "sys.notificationPermission": {
    args: { request?: boolean } | undefined;
    result: { granted: boolean };
  };
  /** 壳实际支持的方法清单（老壳没有这个方法时，platformBridge.supports 按「调用失败就退回网页实现」处理） */
  "shell.capabilities": {
    args: undefined;
    result: { platform: PlatformKind; methods: string[] };
  };
}

export type PushPlatform = "apns" | "fcm" | "web";

export interface PushRegistration {
  status: "granted" | "denied" | "unsupported";
  token?: string;
  platform: PushPlatform;
  environment?: "sandbox" | "production";
}

export type BridgeMethodName = keyof AskBibleBridgeMethodMap;

export interface AskBibleBridgeEventMap {
  "audio.state": AudioStateSnapshot;
  "shell.tabSelected": { tab: ShellTabId; route?: string };
  "shell.backPressed": { timestamp?: number };
  "shell.keyboardHeight": { height: number };
  "pack.readyToSwap": PackReadyToSwapPayload;
  "push.token": { token: string; platform: PushPlatform; environment?: "sandbox" | "production" };
}

export type BridgeEventName = keyof AskBibleBridgeEventMap;

export interface AskBibleBridge {
  call<M extends BridgeMethodName>(
    method: M,
    ...args: AskBibleBridgeMethodMap[M]["args"] extends undefined
      ? [args?: AskBibleBridgeMethodMap[M]["args"]]
      : [args: AskBibleBridgeMethodMap[M]["args"]]
  ): Promise<AskBibleBridgeMethodMap[M]["result"]>;
}

declare global {
  interface Window {
    AskBibleBridge?: AskBibleBridge & { platform?: PlatformKind };
    AskBibleNative?: {
      call(method: string, argsJson: string): Promise<string> | string;
    };
    webkit?: {
      messageHandlers?: {
        askbible?: {
          postMessage(payload: { id: string; method: string; args: unknown }): void;
        };
      };
    };
    __askbibleEmit?: <E extends BridgeEventName>(
      event: E,
      payload: AskBibleBridgeEventMap[E],
    ) => void;
    __askbibleResolve?: (id: string, ok: boolean, dataOrError: unknown) => void;
  }
}
