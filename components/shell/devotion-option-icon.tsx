import { ShellMaterialCommunityIcon } from "@/components/shell/ShellMaterialCommunityIcon";

/** 关于页 / 欢迎页选项卡的单色图标（D-270：替换原先的 Emoji 与裸 Unicode 符号）。 */
const DEVOTION_OPTION_ICON: Record<string, string> = {
  search: "magnify",
  book: "book-open-page-variant-outline",
  candle: "candle",
  leaf: "leaf",
  heart: "heart-outline",
  calendar: "calendar",
  question: "comment-question-outline",
  sprout: "sprout",
};

export function DevotionOptionIcon({ icon }: { icon: string }) {
  return (
    <ShellMaterialCommunityIcon
      name={DEVOTION_OPTION_ICON[icon] ?? "circle-outline"}
      size={20}
      color="var(--ab-accent-ink)"
    />
  );
}
