import {
  READ_VERSE_SCROLL_AUDIO_DOCK_INSET_RATIO,
  READ_VERSE_SCROLL_BOTTOM_INSET_RATIO,
  readVerseScrollFocusRatio,
} from "@/lib/read/read-chapter-verse-scroll-focus";

type ScrollReadChapterVerseOpts = {
  topInsetPx?: number;
  bottomInsetPx?: number;
  audioDockVisible?: boolean;
  behavior?: ScrollBehavior;
  /** 按这几个元素的合并区域居中（例如跟读时正在读的那一句），不传就按整节 */
  focusEls?: readonly HTMLElement[];
  /** 目标与当前位置差不到这么多像素就不动，免得逐句微抖 */
  minDeltaPx?: number;
};

function defaultTopInsetPx(): number {
  if (typeof window === "undefined") return 88;
  const root = document.documentElement;
  const raw = getComputedStyle(root).getPropertyValue("--read-chapter-verse-scroll-margin-top").trim();
  const parsed = Number.parseFloat(raw);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return 88;
}

function defaultBottomInsetPx(audioDockVisible: boolean): number {
  if (typeof window === "undefined") return audioDockVisible ? 160 : 120;
  const vh = window.innerHeight || 800;
  const ratio =
    READ_VERSE_SCROLL_BOTTOM_INSET_RATIO +
    (audioDockVisible ? READ_VERSE_SCROLL_AUDIO_DOCK_INSET_RATIO : 0);
  return Math.round(vh * ratio);
}

function findReadChapterScrollContainer(from: HTMLElement): HTMLElement | null {
  let el: HTMLElement | null = from;
  while (el) {
    if (el.classList.contains("read-bible-parchment-scroll")) return el;
    const style = getComputedStyle(el);
    if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 2) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}

/** 用户手滑后多久内不自动居中（跟读 D-378：12 秒太久，改 6 秒后自动回到正在读的那句） */
export const READ_VERSE_MANUAL_SCROLL_PAUSE_MS = 6_000;

let lastUserManualScrollAt = 0;
let manualListenersInstalled = false;

function ensureManualScrollListeners() {
  if (manualListenersInstalled || typeof window === "undefined") return;
  manualListenersInstalled = true;
  const mark = () => {
    lastUserManualScrollAt = Date.now();
  };
  window.addEventListener("touchmove", mark, { passive: true });
  window.addEventListener("wheel", mark, { passive: true });
}

/** 距离手滑让位结束还剩多少毫秒；0 = 可以自动居中 */
export function readVerseManualScrollPauseRemainingMs(): number {
  ensureManualScrollListeners();
  return Math.max(0, lastUserManualScrollAt + READ_VERSE_MANUAL_SCROLL_PAUSE_MS - Date.now());
}

/** 将经节滚到羊皮卷可读区垂直中心（避开顶栏与底栏音频条；用户手滑屏幕后 6 秒内自动让位不抢手）。 */
export function scrollReadChapterVerseIntoView(
  verseEl: HTMLElement,
  opts?: ScrollReadChapterVerseOpts,
): void {
  ensureManualScrollListeners();
  const behavior = opts?.behavior ?? "smooth";
  if (behavior === "smooth" && readVerseManualScrollPauseRemainingMs() > 0) {
    return;
  }
  const container = findReadChapterScrollContainer(verseEl);
  if (!container) {
    (opts?.focusEls?.[0] ?? verseEl).scrollIntoView({ block: "center", inline: "nearest", behavior });
    return;
  }

  const topInset = opts?.topInsetPx ?? defaultTopInsetPx();
  const bottomInset =
    opts?.bottomInsetPx ?? defaultBottomInsetPx(Boolean(opts?.audioDockVisible));
  const focusRatio = readVerseScrollFocusRatio({
    topInsetRatio: topInset / Math.max(container.clientHeight, 1),
    bottomInsetRatio: bottomInset / Math.max(container.clientHeight, 1),
  });

  const containerRect = container.getBoundingClientRect();
  const rects = (opts?.focusEls?.length ? opts.focusEls : [verseEl]).map((el) =>
    el.getBoundingClientRect(),
  );
  const focusTop = Math.min(...rects.map((r) => r.top));
  const focusBottom = Math.max(...rects.map((r) => r.bottom));
  const verseCenter =
    (focusTop + focusBottom) / 2 - containerRect.top + container.scrollTop;
  const targetScrollTop = verseCenter - container.clientHeight * focusRatio;
  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  const next = Math.max(0, Math.min(targetScrollTop, maxScroll));
  if (Math.abs(next - container.scrollTop) < (opts?.minDeltaPx ?? 0)) return;

  container.scrollTo({ top: next, behavior });
}
