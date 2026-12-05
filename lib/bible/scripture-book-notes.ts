import { SCRIPTURE_BOOK_NOTES_NT } from "./scripture-book-notes-nt";
import { SCRIPTURE_BOOK_NOTES_OT } from "./scripture-book-notes-ot";
import type { ScriptureBookNote } from "./scripture-book-notes-types";

/** 66 卷导读（旧约 / 新约分两个文件维护） */
export const scriptureBookNotes: ScriptureBookNote[] = [...SCRIPTURE_BOOK_NOTES_OT, ...SCRIPTURE_BOOK_NOTES_NT];
