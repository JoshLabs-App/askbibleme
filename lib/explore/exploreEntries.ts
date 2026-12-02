/** 探索页图标入口；与 iOS `exploreEntries.ts` 对齐 */
type ExploreEntryHref = `/explore/${string}` | "/welcome";

export type ExploreEntry = {
  id: string;
  href: ExploreEntryHref;
  iconSet: "material-community";
  icon: string;
  labelKey: string;
};
