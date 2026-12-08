import {
  exploreVerseKey as verseKey,
  parseExploreRef,
  parseZhRefParts,
} from "@/lib/explore/explore-scripture-ref-parse";
import { WORD_OF_GOD_BOOK_ABBR_TO_ID, WORD_OF_GOD_CATEGORIES } from "@/lib/explore/word-of-god-content";
import {
  YEAR_DAY_COUNT_LEAD_REF,
  YEAR_DAY_COUNT_SCRIPTURES,
} from "@/lib/explore/year-day-count-refs";
import { YEARS_DAYS_ETERNITY_ZH } from "@/lib/explore/years-days-eternity-content";
import type { YearsDaysEternityBlock } from "@/lib/explore/years-days-eternity-types";

function collectWordOfGodVerseKeys(target: Set<string>) {
  for (const category of WORD_OF_GOD_CATEGORIES) {
    for (const ref of category.refs) {
      const parsed = parseExploreRef(ref, WORD_OF_GOD_BOOK_ABBR_TO_ID);
      if (!parsed) continue;
      for (const v of parsed.verseList) {
        target.add(verseKey(parsed.bookId, parsed.chapter, v));
      }
    }
  }
}

function collectYearDayCountVerseKeys(target: Set<string>) {
  const refs = [YEAR_DAY_COUNT_LEAD_REF, ...YEAR_DAY_COUNT_SCRIPTURES];
  for (const ref of refs) {
    const end = ref.verseEnd ?? ref.verseStart;
    for (let v = ref.verseStart; v <= end; v += 1) {
      target.add(verseKey(ref.bookId, ref.chapter, v));
    }
  }
}

/** 「岁月与永恒」中文正文里出现的全部经节。 */
export function collectYearsDaysEternityVerseKeys(target: Set<string>) {
  const scriptureRefs: string[] = [];
  const collectBlockRef = (blocks: YearsDaysEternityBlock[]) => {
    for (const block of blocks) {
      if (block.type === "scripture") scriptureRefs.push(block.ref);
    }
  };
  collectBlockRef(YEARS_DAYS_ETERNITY_ZH.intro);
  for (const section of YEARS_DAYS_ETERNITY_ZH.sections) collectBlockRef(section.blocks);
  scriptureRefs.push(YEARS_DAYS_ETERNITY_ZH.finale.scripture.ref);

  for (const rawRef of scriptureRefs) {
    const parsed = parseZhRefParts(rawRef);
    if (!parsed) continue;
    for (const part of parsed.parts) {
      for (let v = part.start; v <= part.end; v += 1) {
        target.add(verseKey(parsed.bookId, part.chapter, v));
      }
    }
  }
}

function collectExploreHomeVersePoolVerseKeys(): Set<string> {
  const out = new Set<string>();
  collectWordOfGodVerseKeys(out);
  collectYearDayCountVerseKeys(out);
  collectYearsDaysEternityVerseKeys(out);
  return out;
}

export const EXPLORE_HOME_VERSE_POOL_VERSE_KEYS = collectExploreHomeVersePoolVerseKeys();
