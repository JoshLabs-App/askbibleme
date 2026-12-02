import { scriptureBooks, type ScriptureBook } from "@/lib/bible/scripture-books";
import {
  TRIPLE_LOOP_NT_BOOK_IDS,
  TRIPLE_LOOP_OT_BOOK_IDS,
  TRIPLE_LOOP_WISDOM_BOOK_IDS,
  type TripleLoopPointer,
  type TripleLoopTrack,
} from "@/lib/bible/reading-plans/triple-loop-reading";

function orderForTripleLoopTrack(track: TripleLoopTrack): string[] {
  if (track === "ot") return TRIPLE_LOOP_OT_BOOK_IDS;
  if (track === "nt") return TRIPLE_LOOP_NT_BOOK_IDS;
  return TRIPLE_LOOP_WISDOM_BOOK_IDS;
}

function bookMeta(bookId: string): ScriptureBook | undefined {
  return scriptureBooks.find((b) => b.bookId === bookId);
}

/** 该轨（旧约 / 新约 / 智慧书）经卷总章数 */
function totalChaptersInTripleLoopTrack(track: TripleLoopTrack): number {
  return orderForTripleLoopTrack(track).reduce((sum, bookId) => {
    return sum + (bookMeta(bookId)?.chapters ?? 0);
  }, 0);
}

/** 三环读经各轨总章数（构建计划时写入，不在 UI 层重复计算）。 */
export const TRIPLE_LOOP_TRACK_CHAPTER_TOTALS: Record<TripleLoopTrack, number> = {
  ot: totalChaptersInTripleLoopTrack("ot"),
  nt: totalChaptersInTripleLoopTrack("nt"),
  wisdom: totalChaptersInTripleLoopTrack("wisdom"),
};

