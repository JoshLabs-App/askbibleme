/**
 * 对外产品名与域名（用户可见文案、PWA、App 显示名请与此一致）。
 * 中文名：寻到（繁：尋到）；英文名：AskBible / AskBible.me（域名 askbible.me）。
 * 站点默认标题见 `site-metadata-defaults.ts`。
 */
export const ASKBIBLE_PRODUCT_NAME = "AskBible.me" as const;
export const ASKBIBLE_PRODUCT_NAME_ZH = "寻到" as const;
export const ASKBIBLE_PRODUCT_NAME_ZH_TW = "尋到" as const;
export const ASKBIBLE_PRODUCT_NAME_EN = "AskBible" as const;
/** 安装后手机桌面（主屏）图标显示名：中文显示「圣经 / 聖經」，英文为 AskBible；商店与品牌名仍为「寻到」。 */
export const ASKBIBLE_HOME_ICON_NAME_ZH = "圣经" as const;
export const ASKBIBLE_HOME_ICON_NAME_ZH_TW = "聖經" as const;
export const ASKBIBLE_HOME_ICON_NAME_EN = "AskBible" as const;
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
