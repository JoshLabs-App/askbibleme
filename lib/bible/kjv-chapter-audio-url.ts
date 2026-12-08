import { SCRIPTURE_BOOK_NAME_EN } from "@/lib/bible/scripture-book-names-en";
import { scriptureBooks } from "@/lib/bible/scripture-books";

export const KJV_CHAPTER_AUDIO_REMOTE_BASE =
  "https://www.audiotreasure.com/content/KJV_AT";

/** audiotreasure 文件名里的书卷名：英文书名去空格（雅歌用 KJV 的「SongofSolomon」）。 */
function audioTreasureBookName(id: string): string | undefined {
  if (id === "SNG") return "SongofSolomon";
  return SCRIPTURE_BOOK_NAME_EN[id]?.replace(/\s+/g, "");
}

const BOOK_NUMBER = new Map(scriptureBooks.map((b) => [b.bookId, b.bookNumber]));

export function buildAudioTreasureKjvChapterUrl(bookId: string, chapter: number): string {
  const id = String(bookId || "").trim().toUpperCase();
  const ordinal = BOOK_NUMBER.get(id);
  if (!ordinal || !Number.isInteger(chapter) || chapter < 1) return "";
  if (chapter === 1 && ["PHM", "2JN", "3JN", "JUD"].includes(id)) {
    return `${KJV_CHAPTER_AUDIO_REMOTE_BASE}/${String(ordinal).padStart(2, "0")}_${audioTreasureBookName(id)}.mp3`;
  }
  const stem =
    id === "JOB"
      ? "18_Job"
      : id === "SNG"
        ? "22_Song_of_Soloman"
        : `${String(ordinal).padStart(2, "0")}_${audioTreasureBookName(id) ?? id}`;
  return `${KJV_CHAPTER_AUDIO_REMOTE_BASE}/${stem}${String(chapter).padStart(3, "0")}.mp3`;
}
