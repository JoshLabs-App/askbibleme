import { scriptureBooks } from "@/lib/bible/scripture-books";

/** 正序下一章（跨卷）；已是全书末章则返回 null。 */
export function getNextScriptureChapter(
  bookId: string,
  chapter: number,
): { bookId: string; chapter: number } | null {
  const id = String(bookId || "").trim().toUpperCase();
  const idx = scriptureBooks.findIndex((b) => b.bookId === id);
  if (idx < 0 || !Number.isInteger(chapter) || chapter < 1) return null;

  const meta = scriptureBooks[idx]!;
  if (chapter < meta.chapters) {
    return { bookId: id, chapter: chapter + 1 };
  }
  if (idx + 1 >= scriptureBooks.length) return null;
  const next = scriptureBooks[idx + 1]!;
  return { bookId: next.bookId, chapter: 1 };
}

/** 本卷内下一章；末章则回到第 1 章。 */
export function getNextScriptureChapterInBook(
  bookId: string,
  chapter: number,
): { bookId: string; chapter: number } | null {
  const id = String(bookId || "").trim().toUpperCase();
  const meta = scriptureBooks.find((b) => b.bookId === id);
  if (!meta || !Number.isInteger(chapter) || chapter < 1) return null;
  const nextCh = chapter < meta.chapters ? chapter + 1 : 1;
  return { bookId: id, chapter: nextCh };
}

/** 正序上一章（跨卷）；已是全书首章则返回 null。 */
export function getPrevScriptureChapter(
  bookId: string,
  chapter: number,
): { bookId: string; chapter: number } | null {
  const id = String(bookId || "").trim().toUpperCase();
  const idx = scriptureBooks.findIndex((b) => b.bookId === id);
  if (idx < 0 || !Number.isInteger(chapter) || chapter < 1) return null;
  if (chapter > 1) return { bookId: id, chapter: chapter - 1 };
  if (idx === 0) return null;
  const prev = scriptureBooks[idx - 1]!;
  return { bookId: prev.bookId, chapter: prev.chapters };
}
