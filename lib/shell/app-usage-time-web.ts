/** Web：累计前台使用秒数（localStorage），与 App `app-usage-time.ts` 同键。 */

const STORAGE_KEY = "askbible-app-usage-time-v1";

const listeners = new Set<() => void>();
let cachedTotalSec = 0;
let hydrated = false;
let sessionStartedAtMs: number | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let dirty = false;

function emit(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      /* ignore */
    }
  }
}

function liveSessionSec(): number {
  if (sessionStartedAtMs == null) return 0;
  return Math.max(0, (Date.now() - sessionStartedAtMs) / 1000);
}

function hydrate(): void {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { version?: number; totalSec?: number };
    if (parsed.version !== 1) return;
    const n = Number(parsed.totalSec);
    if (Number.isFinite(n) && n >= 0) cachedTotalSec = Math.floor(n);
  } catch {
    /* ignore */
  }
}

function persistNow(): void {
  dirty = false;
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, totalSec: Math.floor(cachedTotalSec) }));
  } catch {
    /* ignore */
  }
}

function schedulePersist(): void {
  dirty = true;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    if (!dirty) return;
    persistNow();
  }, 2500);
}

export function clearAppUsageTimeForAccountSwitch(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
  dirty = false;
  cachedTotalSec = 0;
  hydrated = true;
  if (sessionStartedAtMs != null) sessionStartedAtMs = Date.now();
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage can be disabled */
  }
  emit();
}

function noteAppUsageForeground(): void {
  hydrate();
  if (sessionStartedAtMs != null) return;
  sessionStartedAtMs = Date.now();
  emit();
}

function noteAppUsageBackground(): void {
  if (sessionStartedAtMs == null) return;
  cachedTotalSec += liveSessionSec();
  sessionStartedAtMs = null;
  emit();
  schedulePersist();
}

function flushAppUsageTick(): void {
  if (sessionStartedAtMs == null) return;
  const now = Date.now();
  cachedTotalSec += Math.max(0, (now - sessionStartedAtMs) / 1000);
  sessionStartedAtMs = now;
  emit();
  schedulePersist();
}

if (typeof window !== "undefined") {
  hydrate();
  noteAppUsageForeground();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") noteAppUsageForeground();
    else noteAppUsageBackground();
  });
  window.addEventListener("pagehide", noteAppUsageBackground);
  window.setInterval(flushAppUsageTick, 30_000);
}
