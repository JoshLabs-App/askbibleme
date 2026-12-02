import { scriptureBooks } from "@/lib/bible/scripture-books";
import {
  EXPLORE_CURATED_700_TARGET_COUNT,
} from "@/lib/scripture/explore-curated-pool-scope-id";
import {
  HOME_VERSE_POOL_SCOPE_KEYS,
  homeVersePoolAllPriority,
} from "@/lib/explore/explore-home-verse-pool-scopes";

export { EXPLORE_CURATED_700_EXTRA_VERSE_KEY } from "@/lib/scripture/explore-curated-pool-scope-id";



/** 与探索「全部」范围一致：按子库优先级排序（`all` scope 轮播顺序）。 */
function sortExploreCurated700VerseKeysForRotation(keys: Iterable<string>): string[] {
  return [...keys]
    .map((key, idx) => ({ key, idx, p: homeVersePoolAllPriority(key) }))
    .sort((a, b) => (a.p !== b.p ? a.p - b.p : a.idx - b.idx))
    .map((row) => row.key);
}

export const EXPLORE_CURATED_700_VERSE_KEYS = sortExploreCurated700VerseKeysForRotation(
  HOME_VERSE_POOL_SCOPE_KEYS.all,
);

if (EXPLORE_CURATED_700_VERSE_KEYS.length !== EXPLORE_CURATED_700_TARGET_COUNT) {
  throw new Error(
    `EXPLORE_CURATED_700_VERSE_KEYS expected ${EXPLORE_CURATED_700_TARGET_COUNT}, got ${EXPLORE_CURATED_700_VERSE_KEYS.length}`,
  );
}
