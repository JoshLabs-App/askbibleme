import type { FigureScriptureRef } from "./types";


export function verseListFromFigureRef(ref: FigureScriptureRef): number[] {
  const end = ref.verseEnd ?? ref.verseStart;
  const values: number[] = [];
  for (let v = ref.verseStart; v <= end; v += 1) values.push(v);
  return values;
}

export function figureRefKey(ref: FigureScriptureRef): string {
  const end = ref.verseEnd ?? ref.verseStart;
  if (end === ref.verseStart) {
    return `${ref.bookId}:${ref.chapter}:${ref.verseStart}`;
  }
  return `${ref.bookId}:${ref.chapter}:${ref.verseStart}-${end}`;
}

export function formatFigureRefCitation(ref: FigureScriptureRef, bookName: string): string {
  const end = ref.verseEnd ?? ref.verseStart;
  const verseLabel = end === ref.verseStart ? String(ref.verseStart) : `${ref.verseStart}-${end}`;
  return `${bookName} ${ref.chapter}:${verseLabel}`;
}
