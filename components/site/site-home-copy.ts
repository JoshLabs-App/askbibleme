/**
 * 寻到单项目说明页（`xd.askbible.me/`）文案：首屏、理念引子、各版本入口、平台回链、页脚。
 *
 * 四条原则、「这会如何陪伴你」、「我们不是什么」直接复用 `components/about/about-page-copy.ts`。
 * 繁体由 `toZhTwText` 从简体转。
 */
export type SiteHomeVersionCopy = {
  title: string;
  body: string;
  action: string;
};

type SiteHomeCopy = {
  platformBadge: string;
  heroTitle: string;
  heroSub: string;
  ctaWeb: string;
  storeWebSub: string;
  phoneAlt: string;
  storeIosSub: string;
  storePlaySub: string;
  storeApkName: string;
  storeApkSub: string;
  storesAndroidNote: string;
  quote: string;
  quoteNote: string;
  beliefsHeading: string;
  beliefsIntro: string;
  versionsHeading: string;
  versionsIntro: string;
  versionWeb: SiteHomeVersionCopy;
  versionIos: SiteHomeVersionCopy;
  versionPlay: SiteHomeVersionCopy;
  versionApk: SiteHomeVersionCopy;
  platformHeading: string;
  platformIntro: string;
  platformCard: SiteHomeVersionCopy;
  footerPlatform: string;
  footerDownload: string;
  footerAbout: string;
  languageLabel: string;
};

export const SITE_HOME_COPY: Record<"zh-CN" | "en", SiteHomeCopy> = {
  "zh-CN": {
    platformBadge: "AskBible 信仰平台 · 寻到",
    heroTitle: "安静地，回到经文。",
    heroSub: "安静地读经，在圣经全景中认识每卷书的位置；网页、iPhone、iPad、Android 同步可用，字号可按需要调大。",
    ctaWeb: "网页版直接使用",
    storeWebSub: "手机 App 同款体验",
    phoneAlt: "寻到网页版打开后的画面",
    storeIosSub: "iPhone / iPad",
    storePlaySub: "Android 商店版",
    storeApkName: "安卓下载",
    storeApkSub: "最新版 APK",
    storesAndroidNote: "安卓的商店版和最新版二选一，不能互相覆盖安装。",
    quote: "「我进去待一下。」",
    quoteNote: "而不是「我要开始学习」。",
    beliefsHeading: "我们的理念",
    beliefsIntro:
      "很多人不是不想读经，而是怕读不完、读不懂，怕中断之后的那种失败感。寻到（AskBible）不堆功能，只想把进入经文的门槛放低一点。",
    versionsHeading: "选择你的版本",
    versionsIntro: "网页、iPhone、iPad、Android 都可以用。",
    versionWeb: {
      title: "网页版（/web）",
      body: "浏览器里直接打开，无需安装，与手机端体验一致，也可添加到主屏幕。",
      action: "进入网页版",
    },
    versionIos: {
      title: "iPhone / iPad",
      body: "在 App Store 下载。",
      action: "前往 App Store",
    },
    versionPlay: {
      title: "Android 商店版",
      body: "在 Google Play 下载，由商店推送更新。和最新版二选一。",
      action: "前往 Google Play",
    },
    versionApk: {
      title: "Android 最新版",
      body: "直接下载安装，新版最先到，App 里会提示更新。和商店版二选一，不能互相覆盖安装。",
      action: "前往下载页",
    },
    platformHeading: "AskBible 信仰平台",
    platformIntro: "寻到属于 AskBible 信仰平台矩阵，一个账号通行全系列圣经应用。",
    platformCard: {
      title: "回到 AskBible 平台总站",
      body: "统一查看寻到、听到、查到、看到与诗歌（TovCore）五款应用。",
      action: "进入平台总站",
    },
    footerPlatform: "信仰平台",
    footerDownload: "下载",
    footerAbout: "关于",
    languageLabel: "语言",
  },
  en: {
    platformBadge: "AskBible Platform · AskBible",
    heroTitle: "Quietly, back to Scripture.",
    heroSub: "Read quietly, explore each book in the Bible panorama, and choose a comfortable text size across Web, iPhone, iPad, and Android.",
    ctaWeb: "Open Web App",
    storeWebSub: "App-like web experience",
    phoneAlt: "The AskBible web app screen",
    storeIosSub: "iPhone / iPad",
    storePlaySub: "Android · store",
    storeApkName: "Android APK",
    storeApkSub: "Latest version",
    storesAndroidNote: "On Android, pick the store version or the latest version. One can't be installed over the other.",
    quote: "“I’ll just step in for a while.”",
    quoteNote: "Not “I have to start studying.”",
    beliefsHeading: "What we believe",
    beliefsIntro:
      "Many people don’t stay away from Scripture because they don’t care. They fear not finishing, not understanding, and the sense of failure after stopping. AskBible doesn’t pile on features; it simply lowers the threshold to begin again.",
    versionsHeading: "Choose your version",
    versionsIntro: "Available on the web, iPhone, iPad and Android.",
    versionWeb: {
      title: "Web App (/web)",
      body: "Open it directly in your browser with the same quiet phone-app flow. Nothing to install.",
      action: "Open Web App",
    },
    versionIos: {
      title: "iPhone / iPad",
      body: "Download on the App Store.",
      action: "Go to the App Store",
    },
    versionPlay: {
      title: "Android · store version",
      body: "Get it on Google Play; updates come through the store. Choose this or the latest version, not both.",
      action: "Go to Google Play",
    },
    versionApk: {
      title: "Android · latest version",
      body: "Download and install it directly. New releases land here first and the app tells you when to update.",
      action: "Open download page",
    },
    platformHeading: "AskBible Faith Platform",
    platformIntro: "Part of the AskBible family of quiet Scripture apps, sharing one unified account.",
    platformCard: {
      title: "Visit AskBible Platform Hub",
      body: "Explore AskBible, Tingdao, Chadao, SeeBible, and TovCore in one place.",
      action: "Visit platform hub",
    },
    footerPlatform: "Platform",
    footerDownload: "Download",
    footerAbout: "About",
    languageLabel: "Language",
  },
};
