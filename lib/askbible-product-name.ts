/**
 * 对外产品名与域名（用户可见文案、PWA、App 显示名请与此一致）。
 * 中文名：寻到（繁：尋到）；英文名：AskBible / AskBible.me（域名 askbible.me）。
 * 站点默认标题见 `site-metadata-defaults.ts`。
 */
export const ASKBIBLE_PRODUCT_NAME = "AskBible.me" as const;
export const ASKBIBLE_PRODUCT_NAME_ZH = "寻到" as const;
export const ASKBIBLE_PRODUCT_NAME_ZH_TW = "尋到" as const;
export const ASKBIBLE_PRODUCT_NAME_EN = "AskBible" as const;
const ASKBIBLE_PRODUCT_DOMAIN = "askbible.me" as const;
export const ASKBIBLE_PRODUCT_URL = `https://${ASKBIBLE_PRODUCT_DOMAIN}` as const;

export function getAskBibleShortName(locale: string): string {
  if (locale === "en") return ASKBIBLE_PRODUCT_NAME_EN;
  if (locale === "zh-TW") return ASKBIBLE_PRODUCT_NAME_ZH_TW;
  return ASKBIBLE_PRODUCT_NAME_ZH;
}

export function getAskBibleBrandName(locale: string): string {
  if (locale === "en") return ASKBIBLE_PRODUCT_NAME;
  if (locale === "zh-TW") return `${ASKBIBLE_PRODUCT_NAME_ZH_TW} · ${ASKBIBLE_PRODUCT_NAME}`;
  return `${ASKBIBLE_PRODUCT_NAME_ZH} · ${ASKBIBLE_PRODUCT_NAME}`;
}
