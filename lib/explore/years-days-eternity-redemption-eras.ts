import type { AppLocale } from "@/lib/i18n/config";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";



export function getRedemptionTimelineCaption(locale: AppLocale): string {
  if (locale === "en") return "History of Redemption";
  return toZhTwText("救赎史");
}
