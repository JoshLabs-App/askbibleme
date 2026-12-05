import type { AppLocale } from "@/lib/i18n/config";
import zhCN from "@/locales/zh-CN.json";

export type Messages = typeof zhCN;

/**
 * 英文文案 93KB，只在选英文时按需加载，不进开场外壳代码（D-304）。
 * zh-CN 已含 en 的全部条目，中文用户不需要 en 兜底；加载前 en 为空对象，翻译回落中文。
 */
const enMessages = {} as Messages;

export const MESSAGES: Record<AppLocale, Messages> = {
  "zh-CN": zhCN,
  "zh-TW": zhCN,
  en: enMessages,
};

let enPromise: Promise<void> | null = null;
export function ensureEnMessages(): Promise<void> {
  enPromise ??= import("@/locales/en.json").then((mod) => {
    Object.assign(enMessages, (mod as { default?: unknown }).default ?? mod);
  });
  return enPromise;
}

export function enMessagesLoaded(): boolean {
  return Object.keys(enMessages).length > 0;
}

export function getMessages(locale: AppLocale): Messages {
  return MESSAGES[locale];
}
