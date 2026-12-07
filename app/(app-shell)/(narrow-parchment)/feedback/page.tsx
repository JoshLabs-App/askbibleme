import { FeedbackPageClient } from "@/components/feedback/FeedbackPageClient";
import { NarrowParchmentChrome } from "@/components/shell/NarrowParchmentChrome";
import { getAskBibleBrandName } from "@/lib/askbible-product-name";

const BRAND = getAskBibleBrandName("zh-CN");

export const metadata = {
  title: `反馈 | ${BRAND}`,
  description: "把问题、想法或建议发给寻到（AskBible.me）。",
};

export default function FeedbackPage() {
  return (
    <NarrowParchmentChrome>
      <FeedbackPageClient />
    </NarrowParchmentChrome>
  );
}
