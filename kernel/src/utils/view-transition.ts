import { SCRIPTURE_BOOKS, findBook } from "../data/books";

/**
 * 纸页级克制过渡（原生 View Transitions API，遵循系统减弱动态效果偏好）
 */
export function withPaperTransition(updateDom: () => void): void {
  if (typeof document === "undefined") {
    updateDom();
    return;
  }
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };

  if (!prefersReduced && typeof docWithVT.startViewTransition === "function") {
    try {
      docWithVT.startViewTransition(() => {
        updateDom();
      });
      return;
    } catch {
      // Fallback to synchronous update
    }
  }
  updateDom();
}

/**
 * 计算全本 66 卷 1,189 章的前一章 / 后一章坐标（支持跨卷无缝翻页）
 */
export function getAdjacentChapter(
  bookId: string,
  chapter: number,
  delta: -1 | 1,
): { bookId: string; bookName: string; chapter: number } | null {
  const current = findBook(bookId);
  const bookIndex = SCRIPTURE_BOOKS.findIndex((b) => b.bookId === current.bookId);
  if (bookIndex < 0) return null;

  if (delta === -1) {
    if (chapter > 1) {
      return { bookId: current.bookId, bookName: current.bookName, chapter: chapter - 1 };
    }
    if (bookIndex > 0) {
      const prevBook = SCRIPTURE_BOOKS[bookIndex - 1];
      return {
        bookId: prevBook.bookId,
        bookName: prevBook.bookName,
        chapter: prevBook.chapters,
      };
    }
    return null;
  }

  if (chapter < current.chapters) {
    return { bookId: current.bookId, bookName: current.bookName, chapter: chapter + 1 };
  }
  if (bookIndex < SCRIPTURE_BOOKS.length - 1) {
    const nextBook = SCRIPTURE_BOOKS[bookIndex + 1];
    return { bookId: nextBook.bookId, bookName: nextBook.bookName, chapter: 1 };
  }
  return null;
}

/**
 * D-48 经文节号范围格式化：连续节写 `2:3-5`，跳节写 `2:1,3,5`
 */
export function formatSelectedVerseRange(chapter: number, selectedVerses: Iterable<number>): string {
  const sorted = [...new Set(selectedVerses)].sort((a, b) => a - b);
  if (sorted.length === 0) return `${chapter}`;
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);
    start = cur;
    prev = cur;
  }
  return `${chapter}:${parts.join(",")}`;
}

export function runWhenIdle(fn: () => void, timeoutMs = 450): () => void {
  if (typeof window === "undefined") return () => {};
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === "function") {
    const id = win.requestIdleCallback(fn, { timeout: timeoutMs });
    return () => win.cancelIdleCallback?.(id);
  }
  const timer = window.setTimeout(fn, 80);
  return () => window.clearTimeout(timer);
}
