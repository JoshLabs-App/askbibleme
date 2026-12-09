/**
 * D-47 零弹窗全自动无感更新引擎
 *
 * 铁律：
 * 1. 严禁弹出任何更新提示弹窗或顶部横幅。
 * 2. 切入后台（document.hidden）或桌面窗口失焦闲置满 15 秒且无弹窗/无输入时，自动静默切换。
 * 3. 切换前将当前路由、书卷章号与滚动位置写入 sessionStorage，重载后原地恢复。
 */

import { isNativeShell, platformBridge } from "../bridge/platform-adapter";

const RESTORE_STATE_KEY = "askbible:restore-state:v1";
const LAST_SWAP_TARGET_KEY = "askbible:last-swap-target:v1";
const CHUNK_RELOAD_KEY = "askbible-chunk-reload";
const SWAP_DEDUP_WINDOW_MS = 30 * 60 * 1000;
const DESKTOP_IDLE_SWAP_MS = 5 * 60 * 1000;
const POLL_INTERVAL_MS = 30 * 60 * 1000;

export function tryAutoChunkReload(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const now = Date.now();
    const raw = window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || "[]";
    const parsed = JSON.parse(raw);
    const log = (Array.isArray(parsed) ? parsed : []).filter(
      (t): t is number => typeof t === "number" && now - t < 60_000,
    );
    if (log.length >= 2) return false;
    log.push(now);
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, JSON.stringify(log));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export interface RestorableViewState {
  route: string;
  bookId?: string;
  chapter?: number;
  translationId?: string;
  scrollY: number;
  savedAt: number;
}

export interface UpdaterSnapshot {
  bundleId: string;
  builtAt: string;
  pendingBundleId: string | null;
  readyToSwap: boolean;
  lastCheckedAt: string | null;
  checking: boolean;
}

type SnapshotListener = (snapshot: UpdaterSnapshot) => void;

const listeners = new Set<SnapshotListener>();
let state: UpdaterSnapshot = {
  bundleId: platformBridge.getBundleId(),
  builtAt: platformBridge.getBuiltAt(),
  pendingBundleId: null,
  readyToSwap: false,
  lastCheckedAt: null,
  checking: false,
};

let blurIdleTimer: number | null = null;
let started = false;
let hasAudibleBridgeAudio = false;
let currentViewGetter: () => Omit<RestorableViewState, "scrollY" | "savedAt"> = () => ({
  route: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/",
});

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn({ ...state });
    } catch {
      // Ignore subscriber error
    }
  }
}

export function setCurrentViewSnapshotProvider(
  getter: () => Omit<RestorableViewState, "scrollY" | "savedAt">,
): void {
  currentViewGetter = getter;
}

function isUserTyping(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return el.isContentEditable;
}

function hasOpenModal(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.querySelector('[role="dialog"][aria-modal="true"], [data-modal-open="true"]'),
  );
}

function hasActiveAudio(): boolean {
  if (hasAudibleBridgeAudio) return true;
  if (typeof document === "undefined") return false;
  const audios = Array.from(document.querySelectorAll("audio"));
  return audios.some((a) => !a.paused && !a.ended);
}

function canSwapSafely(): boolean {
  if (!state.readyToSwap) return false;
  if (isUserTyping()) return false;
  if (hasOpenModal()) return false;
  if (hasActiveAudio()) return false;
  return true;
}

export function hasAlreadyAttemptedSwap(
  fromBundleId: string,
  targetBundleId: string,
  now = Date.now(),
): boolean {
  if (typeof window === "undefined" || !targetBundleId) return false;
  try {
    const raw = sessionStorage.getItem(LAST_SWAP_TARGET_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { from?: string; target?: string; at?: number };
    if (typeof parsed.at !== "number" || now - parsed.at > SWAP_DEDUP_WINDOW_MS) {
      sessionStorage.removeItem(LAST_SWAP_TARGET_KEY);
      return false;
    }
    return parsed.from === fromBundleId && parsed.target === targetBundleId;
  } catch {
    return false;
  }
}

export function recordSwapAttempt(
  fromBundleId: string,
  targetBundleId: string,
  now = Date.now(),
): void {
  if (typeof window === "undefined" || !targetBundleId) return;
  try {
    sessionStorage.setItem(
      LAST_SWAP_TARGET_KEY,
      JSON.stringify({ from: fromBundleId, target: targetBundleId, at: now }),
    );
  } catch {
    // Ignore storage quota failure
  }
}

export function clearSwapAttempt(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(LAST_SWAP_TARGET_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function saveViewStateForSwap(): void {
  if (typeof window === "undefined") return;
  try {
    const view = currentViewGetter();
    const payload: RestorableViewState = {
      ...view,
      scrollY: window.scrollY || 0,
      savedAt: Date.now(),
    };
    sessionStorage.setItem(RESTORE_STATE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota failure
  }
}

export function consumeRestoredViewState(): RestorableViewState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(RESTORE_STATE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(RESTORE_STATE_KEY);
    const parsed = JSON.parse(raw) as RestorableViewState;
    if (Date.now() - parsed.savedAt > 120_000) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function executeSilentSwap(force = false): Promise<void> {
  if (!force && !canSwapSafely()) return;
  const pending = state.pendingBundleId ?? undefined;
  if (!force && pending && hasAlreadyAttemptedSwap(state.bundleId, pending)) {
    state = { ...state, readyToSwap: false };
    notifyListeners();
    return;
  }
  state = { ...state, readyToSwap: false };
  notifyListeners();

  if (force) {
    clearSwapAttempt();
  } else if (pending) {
    recordSwapAttempt(state.bundleId, pending);
  }
  saveViewStateForSwap();
  await platformBridge.call("pack.commitSwap", pending ? { bundleId: pending } : undefined);
  if (!isNativeShell() && "serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      reg?.waiting?.postMessage({ type: "SELAH_SKIP_WAITING" });
    } catch {
      // Ignore SW error
    }
  }
  window.location.reload();
}

function clearBlurTimer(): void {
  if (blurIdleTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(blurIdleTimer);
    blurIdleTimer = null;
  }
}

function scheduleBlurSwapIfIdle(): void {
  clearBlurTimer();
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!state.readyToSwap) return;
  if (document.hasFocus()) return;

  blurIdleTimer = window.setTimeout(() => {
    blurIdleTimer = null;
    if (!document.hasFocus() && canSwapSafely()) {
      void executeSilentSwap();
    }
  }, DESKTOP_IDLE_SWAP_MS);
}

export async function manualCheckForUpdate(forceImmediateReload = false): Promise<UpdaterSnapshot> {
  state = { ...state, checking: true };
  notifyListeners();
  try {
    const res = await platformBridge.call("pack.checkNow");
    const hasNew = Boolean(res.hasUpdate || res.pendingBundleId);
    state = {
      ...state,
      checking: false,
      lastCheckedAt: new Date().toISOString(),
      pendingBundleId: res.pendingBundleId ?? state.pendingBundleId,
      readyToSwap: hasNew,
    };
    if (hasNew) {
      // 严禁在当前页面运行期间提前 commitSwap 覆盖活跃沙盒目录（会导致未加载的懒分包 404 白屏）；
      // 仅在切入后台/失焦闲置时经由 executeSilentSwap() 原子切换并同步重载，或下次冷启动时激活。
      if (forceImmediateReload || (document.hidden && canSwapSafely())) {
        notifyListeners();
        void executeSilentSwap(forceImmediateReload);
        return { ...state };
      }
      if (!document.hasFocus()) {
        scheduleBlurSwapIfIdle();
      }
    } else if (forceImmediateReload && !isNativeShell()) {
      window.location.reload();
    }
  } catch {
    state = { ...state, checking: false, lastCheckedAt: new Date().toISOString() };
  }
  notifyListeners();
  return { ...state };
}

export function getUpdaterSnapshot(): UpdaterSnapshot {
  return { ...state };
}

export function subscribeUpdater(listener: SnapshotListener): () => void {
  listeners.add(listener);
  listener({ ...state });
  return () => listeners.delete(listener);
}

export function startSilentUpdater(): () => void {
  if (started || typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }
  started = true;

  const offAudio = platformBridge.on("audio.state", (snap) => {
    hasAudibleBridgeAudio = snap.audibleStreams.length > 0;
  });

  const offReady = platformBridge.on("pack.readyToSwap", ({ bundleId }) => {
    state = {
      ...state,
      pendingBundleId: bundleId,
      readyToSwap: true,
    };
    notifyListeners();
    if (document.hidden && canSwapSafely()) {
      void executeSilentSwap();
    } else if (!document.hasFocus()) {
      scheduleBlurSwapIfIdle();
    }
  });

  const onManualEvent = () => {
    void manualCheckForUpdate(true);
  };
  window.addEventListener("askbible:manual-check-updates", onManualEvent);

  const onVisibilityChange = () => {
    if (document.hidden) {
      if (canSwapSafely()) {
        void executeSilentSwap();
      }
    } else {
      clearBlurTimer();
      void manualCheckForUpdate();
    }
  };

  const onWindowBlur = () => scheduleBlurSwapIfIdle();
  const onWindowFocus = () => clearBlurTimer();

  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("blur", onWindowBlur);
  window.addEventListener("focus", onWindowFocus);

  const pollId = window.setInterval(() => {
    void manualCheckForUpdate();
  }, POLL_INTERVAL_MS);

  // Web 环境：监听 SW waiting 状态（原生壳严禁注册 SW）
  if (!isNativeShell() && "serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      if (reg.waiting) {
        state = { ...state, readyToSwap: true, pendingBundleId: state.pendingBundleId ?? "sw-waiting" };
        notifyListeners();
      }
      reg.addEventListener("updatefound", () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) {
            state = { ...state, readyToSwap: true, pendingBundleId: state.pendingBundleId ?? "sw-ready" };
            notifyListeners();
            if (document.hidden && canSwapSafely()) {
              void executeSilentSwap();
            } else if (!document.hasFocus()) {
              scheduleBlurSwapIfIdle();
            }
          }
        });
      });
    }).catch(() => {});
  }

  // 启动后延迟 800ms 静默巡检一次
  const bootTimer = window.setTimeout(() => {
    void manualCheckForUpdate();
  }, 800);

  return () => {
    started = false;
    hasAudibleBridgeAudio = false;
    offAudio();
    offReady();
    clearBlurTimer();
    window.clearTimeout(bootTimer);
    window.clearInterval(pollId);
    window.removeEventListener("askbible:manual-check-updates", onManualEvent);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("blur", onWindowBlur);
    window.removeEventListener("focus", onWindowFocus);
  };
}
