import {
  collectYearsDaysEternityVerseKeys,
  EXPLORE_HOME_VERSE_POOL_VERSE_KEYS,
} from "@/lib/explore/explore-home-verse-pool-verse-keys";
import { exploreVerseKey as verseKey, parseExploreRef } from "@/lib/explore/explore-scripture-ref-parse";
import {
  NARROW_GATE_BOOK_ABBR_TO_ID,
  NARROW_GATE_CATEGORIES,
} from "@/lib/explore/narrow-gate-content";
import {
  PRAYER_SCRIPTURE_BOOK_ABBR_TO_ID,
  PRAYER_SCRIPTURE_SCENARIOS,
} from "@/lib/explore/prayer-scripture-content";
import {
  PRAISE_WORSHIP_BOOK_ABBR_TO_ID,
  PRAISE_WORSHIP_CATEGORIES,
} from "@/lib/explore/praise-worship-content";
import {
  WORD_OF_GOD_BOOK_ABBR_TO_ID,
  WORD_OF_GOD_CATEGORIES,
} from "@/lib/explore/word-of-god-content";
import {
  DEFAULT_HOME_VERSE_POOL_MENU_SCOPE,
  resolveHomeVersePoolMenuLabel,
} from "@/lib/home-prayer-pools/home-verse-pool-menu-scopes";
import {
  EXPLORE_CURATED_700_EXTRA_VERSE_KEY,
  EXPLORE_CURATED_700_REPLACEMENT_VERSE_KEY,
} from "@/lib/scripture/explore-curated-pool-scope-id";

export type HomeVersePoolScopeId =
  | "comprehensive"
  | "praise_worship"
  | "word_of_god"
  | "years_days_eternity"
  | "narrow_gate"
  | "prayer_scripture"
  | "all";


export const DEFAULT_HOME_VERSE_POOL_SCOPE: HomeVersePoolScopeId = "all";

function collectByCategories(
  categories: { refs: string[] }[],
  bookMap: Record<string, string>,
): Set<string> {
  const out = new Set<string>();
  for (const category of categories) {
    for (const ref of category.refs) {
      const parsed = parseExploreRef(ref, bookMap);
      if (!parsed) continue;
      for (const verse of parsed.verseList) {
        out.add(verseKey(parsed.bookId, parsed.chapter, verse));
      }
    }
  }
  return out;
}

function collectPrayerScriptureVerseWeights(): Map<string, number> {
  const weights = new Map<string, number>();
  for (const scenario of PRAYER_SCRIPTURE_SCENARIOS) {
    for (const ref of scenario.refs) {
      const parsed = parseExploreRef(ref, PRAYER_SCRIPTURE_BOOK_ABBR_TO_ID);
      if (!parsed) continue;
      for (const verse of parsed.verseList) {
        const key = verseKey(parsed.bookId, parsed.chapter, verse);
        weights.set(key, (weights.get(key) ?? 0) + 1);
      }
    }
  }
  return weights;
}

function unionSets(...sets: Set<string>[]): Set<string> {
  const out = new Set<string>();
  for (const oneSet of sets) {
    for (const key of oneSet) out.add(key);
  }
  return out;
}

const CUV_MERGED_PLACEHOLDER_VERSE_KEYS = new Set<string>(["EPH.6.3"]);

function filterOutMergedPlaceholders(keys: Set<string>): Set<string> {
  for (const key of CUV_MERGED_PLACEHOLDER_VERSE_KEYS) {
    keys.delete(key);
  }
  return keys;
}

const praiseWorshipKeys = filterOutMergedPlaceholders(
  collectByCategories(PRAISE_WORSHIP_CATEGORIES, PRAISE_WORSHIP_BOOK_ABBR_TO_ID),
);
const wordOfGodKeys = filterOutMergedPlaceholders(
  collectByCategories(WORD_OF_GOD_CATEGORIES, WORD_OF_GOD_BOOK_ABBR_TO_ID),
);
const yearsDaysEternityKeys = new Set<string>();
collectYearsDaysEternityVerseKeys(yearsDaysEternityKeys);
filterOutMergedPlaceholders(yearsDaysEternityKeys);
const narrowGateKeys = filterOutMergedPlaceholders(
  collectByCategories(NARROW_GATE_CATEGORIES, NARROW_GATE_BOOK_ABBR_TO_ID),
);
const prayerScriptureWeights = collectPrayerScriptureVerseWeights();
for (const key of CUV_MERGED_PLACEHOLDER_VERSE_KEYS) {
  prayerScriptureWeights.delete(key);
}
const prayerScriptureKeys = new Set(prayerScriptureWeights.keys());
const comprehensiveKeys = filterOutMergedPlaceholders(new Set(EXPLORE_HOME_VERSE_POOL_VERSE_KEYS));
const allKeys = filterOutMergedPlaceholders(
  unionSets(
    comprehensiveKeys,
    praiseWorshipKeys,
    wordOfGodKeys,
    yearsDaysEternityKeys,
    narrowGateKeys,
    prayerScriptureKeys,
  ),
);
allKeys.add(EXPLORE_CURATED_700_EXTRA_VERSE_KEY);
allKeys.add(EXPLORE_CURATED_700_REPLACEMENT_VERSE_KEY);

const allScopePriorityOrder: HomeVersePoolScopeId[] = [
  "comprehensive",
  "praise_worship",
  "word_of_god",
  "years_days_eternity",
  "narrow_gate",
  "prayer_scripture",
];

const allPriorityLookup = new Map<string, number>();
allScopePriorityOrder.forEach((scopeId, idx) => {
  const keys =
    scopeId === "comprehensive"
      ? comprehensiveKeys
      : scopeId === "praise_worship"
        ? praiseWorshipKeys
        : scopeId === "word_of_god"
          ? wordOfGodKeys
          : scopeId === "years_days_eternity"
            ? yearsDaysEternityKeys
            : scopeId === "narrow_gate"
              ? narrowGateKeys
              : prayerScriptureKeys;
  for (const key of keys) {
    if (!allPriorityLookup.has(key)) allPriorityLookup.set(key, idx);
  }
});

const prayerPriorityLookup = new Map<string, number>();
Array.from(prayerScriptureWeights.entries())
  .sort((a, b) => (a[1] !== b[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
  .forEach(([key], idx) => {
    prayerPriorityLookup.set(key, idx);
  });

export function homeVersePoolAllPriority(verseKey: string): number {
  return allPriorityLookup.get(verseKey) ?? 9999;
}

export const HOME_VERSE_POOL_SCOPE_KEYS: Record<HomeVersePoolScopeId, Set<string>> = {
  comprehensive: comprehensiveKeys,
  praise_worship: praiseWorshipKeys,
  word_of_god: wordOfGodKeys,
  years_days_eternity: yearsDaysEternityKeys,
  narrow_gate: narrowGateKeys,
  prayer_scripture: prayerScriptureKeys,
  all: allKeys,
};

export function isHomeVersePoolScopeId(v: string): v is HomeVersePoolScopeId {
  return v in HOME_VERSE_POOL_SCOPE_KEYS;
}

/** 用户菜单「主页经文池」：默认池展示文案。 */
export function resolveDefaultHomeVersePoolMenuLabel(locale: "en" | "zh-CN" | "zh-TW"): string {
  return resolveHomeVersePoolMenuLabel(DEFAULT_HOME_VERSE_POOL_MENU_SCOPE, locale);
}
