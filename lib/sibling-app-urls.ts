/**
 * 信仰平台（askbible.me）与 App 内「更多 App」互链真源（data/sibling-apps/apps.json）。
 * 统一规范见 docs/PLATFORM-DIRECTORY-SPEC.md；换了域名要同步更新两边。
 */

/** 寻到（AskBible） */
export const SIBLING_ASKBIBLE_URL = "https://xd.askbible.me/" as const;
export const SIBLING_ASKBIBLE_WEB_URL = "https://xd.askbible.me/web" as const;

/** 听到：说明页 + 网页版 App（03听到，Cloudflare Pages；旧域 class.joshlabs.app 同时可用） */
export const SIBLING_TINGDAO_URL = "https://td.askbible.me/" as const;
export const SIBLING_TINGDAO_WEB_URL = "https://td.askbible.me/web" as const;

/** 听到：安卓下载页 */
export const SIBLING_TINGDAO_ANDROID_URL = "https://td.askbible.me/download" as const;

/** 听到：App Store */
export const SIBLING_TINGDAO_IOS_URL = "https://apps.apple.com/app/id6812104595" as const;

/** 查到：App Store（2026-09 上架） */
export const SIBLING_CHADAO_IOS_URL = "https://apps.apple.com/app/id6815240486" as const;

/** 查到：说明页 + 网页版 App（01查到） */
export const SIBLING_CHADAO_URL = "https://cd.askbible.me/" as const;
export const SIBLING_CHADAO_WEB_URL = "https://cd.askbible.me/web/" as const;
export const SIBLING_CHADAO_ANDROID_URL = "https://cd.askbible.me/download" as const;

/** 看到（SeeBible · 3D Bible Atlas）：说明页 + 网页版 + 安卓 APK */
export const SIBLING_KANDAO_URL = "https://kd.askbible.me/" as const;
export const SIBLING_KANDAO_WEB_URL = "https://kd.askbible.me/web" as const;
export const SIBLING_KANDAO_ANDROID_URL = "https://kd.askbible.me/download" as const;

/** 诗歌（TovCore，01TovCore）：主域 tovcore.com + 平台别名 sg.askbible.me */
export const SIBLING_TOVCORE_URL = "https://sg.askbible.me/" as const;
export const SIBLING_TOVCORE_WEB_URL = "https://sg.askbible.me/web/" as const;
export const SIBLING_TOVCORE_ANDROID_URL = "https://sg.askbible.me/download" as const;
