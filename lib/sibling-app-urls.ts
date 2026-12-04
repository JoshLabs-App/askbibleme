/**
 * 官网首屏的软件切换（DECISIONS D-22）和「同系列工具」一节（D-21）链出去的地址。
 * App 内「更多 App」用的是 data/sibling-apps/apps.json（D-42），两边改链接要一起改。都是别的项目的入口，换了域名要来这里改。
 */

/** 听到：网页版主入口（03MyClass，Cloudflare Pages；旧域 class.joshlabs.app 同时可用） */
export const SIBLING_TINGDAO_URL = "https://td.askbible.me/" as const;

/** 听到：安卓下载页 */
export const SIBLING_TINGDAO_ANDROID_URL = "https://td-media.askbible.me/download.html" as const;

/** 听到：App Store */
export const SIBLING_TINGDAO_IOS_URL = "https://apps.apple.com/app/id6812104595" as const;

/** 查到：App Store（2026-09 上架） */
export const SIBLING_CHADAO_IOS_URL = "https://apps.apple.com/app/id6815240486" as const;

/** 查到：官网 + 安卓下载页（01查经；2026-10-01 起用新域，旧地址 chadao-media.joshlabs.app/download.html 照常可用） */
export const SIBLING_CHADAO_URL = "https://cd.askbible.me/" as const;

/** 看到（SeeBible · 3D Bible Atlas）：网页版 + 安卓 APK */
export const SIBLING_KANDAO_URL = "https://kd.askbible.me/" as const;
export const SIBLING_KANDAO_ANDROID_URL = "https://kd.askbible.me/downloads/seebible-android.apk" as const;

/** 诗歌（TovCore，01TovCore）：安卓安装 + 网页版（一律不推荐苹果 App Store 版） */
export const SIBLING_TOVCORE_URL = "https://tovcore.com/" as const;
export const SIBLING_TOVCORE_ANDROID_URL = "https://tovcore.com/install/" as const;
