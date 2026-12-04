import kandaoIndexRaw from "@/data/kandao-chapter-index.json";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";

export type KandaoSceneMeta = {
  sceneId: string;
  title: string;
  titleEn: string;
};

export type KandaoBookEntry = {
  kandaoId?: string;
  era: string;
  place: string;
  year: string;
  world: string;
  routes: number;
  scenes?: Record<string, string>;
};

export const KANDAO_INDEX = kandaoIndexRaw as {
  domain: string;
  scenes: Record<string, KandaoSceneMeta>;
  books: Record<string, KandaoBookEntry>;
};

export type ResolvedKandaoTarget = {
  bookId: string;
  chapter: number;
  book: KandaoBookEntry | null;
  scene: KandaoSceneMeta | null;
  embedUrl: string;
  subtitle: string;
};

function normalizeChapter(chapter: number): number {
  return Number.isFinite(chapter) && chapter >= 1 ? Math.floor(chapter) : 1;
}

export function resolveKandaoTarget(
  bookId: string,
  chapter: number,
  locale: string,
  refSource = "askbible",
): ResolvedKandaoTarget {
  const normBookUpper = (bookId || "GEN").trim().toUpperCase();
  const safeChapter = normalizeChapter(chapter);
  const book = KANDAO_INDEX.books[normBookUpper] ?? KANDAO_INDEX.books.GEN ?? null;
  const sceneId = book?.scenes?.[String(safeChapter)] ?? null;
  const scene = sceneId ? KANDAO_INDEX.scenes[sceneId] ?? null : null;
  const targetBook = book?.kandaoId || normBookUpper;
  const sceneParam = scene ? `&scene=${encodeURIComponent(scene.sceneId)}` : "";
  const domain = KANDAO_INDEX.domain || "kd.askbible.me";
  const embedUrl = `https://${domain}/?book=${encodeURIComponent(targetBook)}&ch=${safeChapter}${sceneParam}&embed=1&audio=muted&ref=${encodeURIComponent(refSource)}&lang=${encodeURIComponent(locale)}`;

  const zhText = (s: string) => (locale === "zh-TW" ? toZhTwText(s) : s);
  const subtitle = scene
    ? locale === "en"
      ? scene.titleEn
      : zhText(scene.title)
    : book
      ? locale === "en"
        ? `${book.place} (${book.year})`
        : zhText(`${book.place} · ${book.year}`)
      : locale === "en"
        ? "3D Bible Atlas"
        : zhText("看到 · 3D 圣经世界");

  return {
    bookId: normBookUpper,
    chapter: safeChapter,
    book,
    scene,
    embedUrl,
    subtitle,
  };
}

export function isKandaoMessageOrigin(origin: string): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" && (parsed.hostname === "kd.askbible.me" || parsed.hostname.endsWith(".askbible.me"));
  } catch {
    return false;
  }
}

export function parseKandaoOpenScriptureMessage(
  data: unknown,
): { bookId: string; chapter: number } | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  if (record.type !== "kandao:open-scripture") return null;
  const rawBook = typeof record.bookId === "string" ? record.bookId.trim().toUpperCase() : "";
  if (!rawBook || !KANDAO_INDEX.books[rawBook]) return null;
  const rawCh = typeof record.chapter === "number" ? record.chapter : Number(record.chapter);
  return {
    bookId: rawBook,
    chapter: normalizeChapter(rawCh),
  };
}
