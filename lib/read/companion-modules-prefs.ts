import { useSyncExternalStore } from "react";
import { isNativeAppShellRuntime } from "@/lib/auth/native-shell-auth";
import { shellPlaybackUrlsEqual } from "@/lib/music-companion/shell-playback-storage";

export type CompanionModuleKey = "guide" | "info" | "chadao" | "tingdao" | "kandao";

export type CompanionModulesPrefs = {
  guide: boolean;
  info: boolean;
  chadao: boolean;
  tingdao: boolean;
  kandao: boolean;
  discoverHintDismissed: boolean;
};

type CompanionChadaoChapter = {
  t: string;
  qs: string[];
};

export type CompanionTingdaoLesson = {
  k: string;
  t: string;
  s: string;
  u: string;
  ts?: number;
  b?: string;
};

type CompanionTingdaoChapter = {
  bk: string;
  total: number;
  ls: CompanionTingdaoLesson[];
};

export type CompanionChapterEntry = {
  cd?: CompanionChadaoChapter;
  td?: CompanionTingdaoChapter;
};

const STORAGE_KEY = "selah-companion-modules-v1";
const CHANGE_EVENT = "askbible:companion-modules-prefs-changed";

const DEFAULT_PREFS: CompanionModulesPrefs = {
  guide: false,
  info: false,
  chadao: false,
  tingdao: false,
  kandao: false,
  discoverHintDismissed: false,
};

let cachedRaw: string | null | undefined;
let cachedSnapshot: CompanionModulesPrefs = DEFAULT_PREFS;

export function getCompanionModulesPrefsSnapshot(): CompanionModulesPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = DEFAULT_PREFS;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<CompanionModulesPrefs>;
    cachedSnapshot = {
      guide: Boolean(parsed.guide),
      info: Boolean(parsed.info),
      chadao: Boolean(parsed.chadao),
      tingdao: Boolean(parsed.tingdao),
      kandao: Boolean(parsed.kandao),
      discoverHintDismissed: Boolean(parsed.discoverHintDismissed),
    };
    return cachedSnapshot;
  } catch {
    return DEFAULT_PREFS;
  }
}

function getCompanionModulesPrefsServerSnapshot(): CompanionModulesPrefs {
  return DEFAULT_PREFS;
}

export function writeCompanionModulesPrefs(patch: Partial<CompanionModulesPrefs>): void {
  if (typeof window === "undefined") return;
  const cur = getCompanionModulesPrefsSnapshot();
  const next: CompanionModulesPrefs = {
    guide: patch.guide ?? cur.guide,
    info: patch.info ?? cur.info,
    chadao: patch.chadao ?? cur.chadao,
    tingdao: patch.tingdao ?? cur.tingdao,
    kandao: patch.kandao ?? cur.kandao,
    discoverHintDismissed: patch.discoverHintDismissed ?? cur.discoverHintDismissed,
  };
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedSnapshot = next;
  } catch {
    cachedSnapshot = next;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function toggleCompanionModule(key: CompanionModuleKey): boolean {
  const cur = getCompanionModulesPrefsSnapshot();
  const nextVal = !cur[key];
  writeCompanionModulesPrefs({ [key]: nextVal });
  return nextVal;
}

function subscribeCompanionModulesPrefs(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function useCompanionModulesPrefs(): CompanionModulesPrefs {
  return useSyncExternalStore(
    subscribeCompanionModulesPrefs,
    getCompanionModulesPrefsSnapshot,
    getCompanionModulesPrefsServerSnapshot,
  );
}

/**
 * 宽屏伴读栏：模块是「切换标签」不是「叠加开关」——一次只看一个，点哪个切到哪个（JOSHUA 2026-12-08，D-329）。
 * 记住上次看的标签；与手机端的叠加开关（上面的 prefs）互不影响。
 */
const SIDEBAR_TAB_KEY = "askbible.read.wide.companionTab";
const SIDEBAR_TAB_EVENT = "askbible:companion-sidebar-tab";
const SIDEBAR_TABS: readonly CompanionModuleKey[] = ["guide", "info", "chadao", "tingdao", "kandao"];

function getCompanionSidebarTabSnapshot(): CompanionModuleKey {
  try {
    const v = window.localStorage.getItem(SIDEBAR_TAB_KEY) as CompanionModuleKey | null;
    return v && SIDEBAR_TABS.includes(v) ? v : "guide";
  } catch {
    return "guide";
  }
}

export function writeCompanionSidebarTab(tab: CompanionModuleKey): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_TAB_KEY, tab);
  } catch {
    /* 写不进就只改本次 */
  }
  window.dispatchEvent(new Event(SIDEBAR_TAB_EVENT));
}

function subscribeCompanionSidebarTab(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SIDEBAR_TAB_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(SIDEBAR_TAB_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function useCompanionSidebarTab(): CompanionModuleKey {
  return useSyncExternalStore(subscribeCompanionSidebarTab, getCompanionSidebarTabSnapshot, () => "guide");
}

const bookCompanionCache = new Map<string, Promise<Record<string, CompanionChapterEntry> | null>>();

function hasCompanionContent(entry: CompanionChapterEntry | null | undefined): entry is CompanionChapterEntry {
  return Boolean(entry && (entry.cd?.qs?.length || entry.td?.ls?.length));
}

/**
 * 原生壳（iOS askbible-pack: / 安卓 pack.askbible.local）安装包里自带整份伴读索引，
 * `/local-db/info-edition?b=&c=` 直接带回本章 `companion`，离线 0 网络。
 * 以前章末卡只走远程按卷分片：那一次取数失败（断网、跨域、线上缺分片）整卷就一直空着，
 * 安卓上使徒行传章末「听到讲道」只剩外跳按钮就是这样（D-379）。
 * 远程分片随热更更新、比安装包里的新，所以仍以远程为准，远程取不到才用本地。
 */
async function loadNativeCompanionChapter(
  bookId: string,
  chapter: number,
): Promise<CompanionChapterEntry | null> {
  if (!isNativeAppShellRuntime()) return null;
  try {
    const qs = new URLSearchParams({ b: bookId, c: String(chapter) });
    const res = await fetch(`/local-db/info-edition?${qs.toString()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const body = (await res.json()) as { companion?: CompanionChapterEntry | null };
    return hasCompanionContent(body.companion) ? body.companion : null;
  } catch {
    return null;
  }
}

/** 远程分片最多等这么久，过了就用本地索引，不让章末卡一直空着 */
const SHARD_TIMEOUT_MS = 6000;

/**
 * 分片地址带上本次发布的构建号（D-380）：边缘缓存一天、浏览器 / WebView 缓存一小时，
 * 不带版本号时新发布的讲道最长要一天才出现，WebView 里早年缺跨域头的旧缓存也会一直被复用。
 */
function companionShardUrl(normBook: string): string {
  let rev = "";
  try {
    // 必须写成完整的 process.env.NEXT_PUBLIC_APP_BUILD_ID：内核构建时按原文整体替换成发布号
    rev = String(process.env.NEXT_PUBLIC_APP_BUILD_ID || "").trim();
  } catch {
    rev = "";
  }
  const base = `/read/companion/${encodeURIComponent(normBook)}.json`;
  return rev ? `${base}?v=${encodeURIComponent(rev)}` : base;
}

function loadBookCompanionShard(normBook: string): Promise<Record<string, CompanionChapterEntry> | null> {
  const hit = bookCompanionCache.get(normBook);
  if (hit) return hit;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), SHARD_TIMEOUT_MS) : null;
  const pending = fetch(companionShardUrl(normBook), {
    cache: "default",
    ...(controller ? { signal: controller.signal } : {}),
  })
    .then((res) => (res.ok ? (res.json() as Promise<Record<string, CompanionChapterEntry>>) : null))
    .then((map) => (map && typeof map === "object" ? map : null))
    .catch(() => null)
    .then((map) => {
      if (timer) clearTimeout(timer);
      // 失败不记住：下次翻章 / 重开章页再取，不让一次失败把整卷讲道卡永久清空
      if (!map) bookCompanionCache.delete(normBook);
      return map;
    });
  bookCompanionCache.set(normBook, pending);
  return pending;
}

export async function loadBookCompanionChapter(
  bookId: string,
  chapter: number,
): Promise<CompanionChapterEntry | null> {
  const normBook = String(bookId || "").trim().toUpperCase();
  if (!normBook || !Number.isInteger(chapter) || chapter < 1) return null;
  // 两路同时起：远程分片为准（热更随时更新），远程失败 / 超时再用原生壳本地索引
  const localPromise = loadNativeCompanionChapter(normBook, chapter);
  const bookMap = await loadBookCompanionShard(normBook);
  const remote = bookMap?.[String(chapter)];
  if (bookMap) return remote ?? (await localPromise);
  return localPromise;
}

/** 仅测试用：清掉按卷缓存 */
export function __resetBookCompanionCacheForTest(): void {
  bookCompanionCache.clear();
}

type CompanionSermonMeta = {
  title: string;
  speaker: string;
  bookId: string;
  chapter: number;
};

const sermonMetaByUrl = new Map<string, CompanionSermonMeta>();

export function registerCompanionSermonAudio(src: string, meta: CompanionSermonMeta): void {
  const clean = src.trim();
  if (!clean) return;
  sermonMetaByUrl.set(clean, meta);
}

export function getCompanionSermonMeta(src: string): CompanionSermonMeta | null {
  const clean = src.trim();
  if (!clean) return null;
  const direct = sermonMetaByUrl.get(clean);
  if (direct) return direct;
  for (const [k, v] of sermonMetaByUrl.entries()) {
    if (shellPlaybackUrlsEqual(k, clean)) return v;
  }
  return null;
}

export function isCompanionSermonAudio(src: string): boolean {
  const clean = src.trim();
  if (!clean) return false;
  if (sermonMetaByUrl.has(clean)) return true;
  if (/^https?:\/\/td-audio\.askbible\.me\//i.test(clean)) return true;
  return getCompanionSermonMeta(clean) !== null;
}
