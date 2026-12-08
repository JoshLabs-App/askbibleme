import { useSyncExternalStore } from "react";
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

export async function loadBookCompanionChapter(
  bookId: string,
  chapter: number,
): Promise<CompanionChapterEntry | null> {
  const normBook = String(bookId || "").trim().toUpperCase();
  if (!normBook || !Number.isInteger(chapter) || chapter < 1) return null;
  let pending = bookCompanionCache.get(normBook);
  if (!pending) {
    pending = fetch(`/read/companion/${encodeURIComponent(normBook)}.json`, { cache: "default" })
      .then((res) => (res.ok ? (res.json() as Promise<Record<string, CompanionChapterEntry>>) : null))
      .catch(() => null);
    bookCompanionCache.set(normBook, pending);
  }
  const bookMap = await pending;
  return bookMap?.[String(chapter)] ?? null;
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
