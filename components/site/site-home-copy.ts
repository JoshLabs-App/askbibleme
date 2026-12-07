/**
 * 官网（`askbible.me/`）自己的文案：首屏、理念引子、各版本入口、页脚。
 *
 * 四条原则、「这会如何陪伴你」、「我们不是什么」三块**不在这里**，直接复用
 * `components/about/about-page-copy.ts`——那是已经对外的定稿，官网和「关于」页说的必须是同一套话。
 * 这里新增的句子只从 `docs/01-vision.md`、`04-ux-philosophy.md`、`05-emotional-design.md` 提炼，
 * 不另编卖点（`docs/DECISIONS.md` D-10）。繁体由 `toZhTwText` 从简体转。
 *
 * 「同系列工具」三张卡（D-21）的介绍也不是新编的：听到、查到照 joshlabs.app 首页上已经对外的那两段，
 * 诗歌（TovCore）照它自己官网的说明和下载页那句「像电影评级一样，看一首诗歌的神学」。
 * 2026-10-21 小小圣经换成诗歌、听到 / 查到补 App Store（D-42，和 App 内「更多 App」同一份清单 data/sibling-apps/apps.json）。
 */
export type SiteHomeVersionCopy = {
  title: string;
  body: string;
  action: string;
};

/** 首屏切到别的软件时换上的那一套（D-22）。`entries` 的顺序和 `SiteHome` 里各软件的入口一一对应 */
type SiteHomeAppHeroCopy = {
  /** 切换条上的名字 */
  tab: string;
  title: string;
  sub: string;
  /** 手机模型里画面的说明（读屏用） */
  phoneAlt: string;
  entries: { name: string; sub: string }[];
  /** 入口下方的一行轻提示（如添加到桌面当 App 用的指引） */
  note?: string;
};

type SiteHomeCopy = {
  /** 首屏软件切换条（读屏用的名字） */
  appsLabel: string;
  appTabAskbible: string;
  heroTingdao: SiteHomeAppHeroCopy;
  heroChadao: SiteHomeAppHeroCopy;
  heroKandao: SiteHomeAppHeroCopy;
  heroTovcore: SiteHomeAppHeroCopy;
  heroTitle: string;
  heroSub: string;
  ctaWeb: string;
  storeWebSub: string;
  /** 首屏手机模型里那张图的说明（读屏用） */
  phoneAlt: string;
  storeIosSub: string;
  storePlaySub: string;
  storeApkName: string;
  storeApkSub: string;
  /** 首屏入口下面的一行小字：安卓两个版本二选一 */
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
  siblingsHeading: string;
  siblingsIntro: string;
  siblingTingdao: SiteHomeVersionCopy;
  siblingChadao: SiteHomeVersionCopy;
  siblingKandao: SiteHomeVersionCopy;
  siblingTovcore: SiteHomeVersionCopy;
  footerAbout: string;
  languageLabel: string;
};

export const SITE_HOME_COPY: Record<"zh-CN" | "en", SiteHomeCopy> = {
  "zh-CN": {
    appsLabel: "选择软件",
    appTabAskbible: "寻到",
    heroTingdao: {
      tab: "听到",
      title: "世界各地的讲道，用中文听。",
      sub: "世界各地的查经与主日讲道，按圣经书卷编排，可边听边读。",
      phoneAlt: "听到 App 里的画面",
      entries: [
        { name: "App Store", sub: "iPhone / iPad" },
        { name: "打开网页版", sub: "无需安装" },
        { name: "安卓下载", sub: "Android" },
      ],
    },
    heroChadao: {
      tab: "查到",
      title: "小组查经，一套做完。",
      sub: "给小组长用的归纳法查经工具：读经、备课、带组、排期。工具只做参考，理念与方法全部公开。",
      phoneAlt: "查到 App 里的画面",
      entries: [
        { name: "App Store", sub: "iPhone / iPad" },
        { name: "安卓下载", sub: "Android" },
      ],
    },
    heroKandao: {
      tab: "看到",
      title: "跟着经文，走进 3D 圣地现场。",
      sub: "看到 · 3D 圣经地图（SeeBible · 3D Bible Atlas）：真实 3D 圣地高程、全圣经 32 条历史路线与 7 大时代微缩实景。",
      phoneAlt: "看到 · 3D 圣经地图里的 3D 圣地画面",
      entries: [{ name: "打开看到", sub: "可添加到桌面当 App 用" }],
      note: "手机浏览器打开后，点分享 / 菜单 →「添加到主屏幕」，即可像原生 App 一样从桌面直开。",
    },
    heroTovcore: {
      tab: "诗歌",
      title: "像电影评级一样，看一首诗歌的神学。",
      sub: "TovCore 基督教歌评：逐首给诗歌的神学打分；电台只放神学分 7 分以上的诗歌，越听越懂你。",
      phoneAlt: "诗歌（TovCore）网页版里的画面",
      entries: [{ name: "打开网页版", sub: "可添加到主屏幕当完整版 App 用" }],
      note: "因苹果商店限制，苹果用户推荐直接用 Safari 打开网页版，点分享 →「添加到主屏幕」即可当作完整版 App 使用。",
    },
    heroTitle: "安静地，回到经文。",
    heroSub: "安静地读经，在圣经全景中认识每卷书的位置；字号可按需要调大。",
    ctaWeb: "进入网页版",
    storeWebSub: "无需安装",
    phoneAlt: "寻到 App 打开后的画面",
    storeIosSub: "iPhone / iPad",
    storePlaySub: "Android 商店版",
    storeApkName: "安卓下载",
    storeApkSub: "最新版",
    storesAndroidNote: "安卓的商店版和最新版二选一，不能互相覆盖安装。",
    quote: "「我进去待一下。」",
    quoteNote: "而不是「我要开始学习」。",
    beliefsHeading: "我们的理念",
    beliefsIntro:
      "很多人不是不想读经，而是怕读不完、读不懂，怕中断之后的那种失败感。寻到（AskBible.me）不堆功能，只想把进入经文的门槛放低一点。",
    versionsHeading: "选择你的版本",
    versionsIntro: "网页、iPhone、iPad、Android 都可以用。",
    versionWeb: {
      title: "网页版",
      body: "浏览器里直接打开，不用安装。",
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
      action: "下载最新版",
    },
    siblingsHeading: "同系列工具",
    siblingsIntro: "我们做的另外几样，也都围着圣经。",
    siblingTingdao: {
      title: "听到 · 中文讲道",
      body: "世界各地的查经与主日讲道，用中文听；按圣经书卷编排，可边听边读。",
      action: "打开网页版",
    },
    siblingChadao: {
      title: "查到 · 小组查经",
      body: "给小组长用的归纳法查经工具：读经、备课、带组、排期，一套做完。工具只做参考，理念与方法全部公开。iPhone 和安卓都有。",
      action: "下载",
    },
    siblingKandao: {
      title: "看到 · 3D 圣经地图",
      body: "真实 3D 圣地高程、全圣经 32 条历史路线与 7 大时代微缩实景，打开后点「添加到主屏幕」即可当手机 App 使用。",
      action: "打开网页版",
    },
    siblingTovcore: {
      title: "诗歌",
      body: "TovCore 基督教歌评：像电影评级一样，逐首看一首诗歌的神学；电台只放神学分 7 分以上的诗歌。因苹果商店限制，苹果用户推荐直接用 Safari 打开网页版并「添加到主屏幕」当作完整版 App 使用。",
      action: "打开网页版",
    },
    footerAbout: "关于",
    languageLabel: "语言",
  },
  en: {
    appsLabel: "Choose an app",
    appTabAskbible: "AskBible",
    heroTingdao: {
      tab: "Tingdao",
      title: "Sermons from around the world, in Chinese.",
      sub: "Bible studies and Sunday sermons, arranged by book of the Bible, with text to read along.",
      phoneAlt: "Inside the Tingdao app",
      entries: [
        { name: "App Store", sub: "iPhone & iPad" },
        { name: "Open the web app", sub: "Nothing to install" },
        { name: "Android APK", sub: "Android" },
      ],
    },
    heroChadao: {
      tab: "Chadao",
      title: "Group Bible study, all in one place.",
      sub: "An inductive Bible study tool for small-group leaders: read, prepare, lead and schedule. Tools are for reference only — our convictions and method are open to all.",
      phoneAlt: "Inside the Chadao app",
      entries: [
        { name: "App Store", sub: "iPhone & iPad" },
        { name: "Android APK", sub: "Android" },
      ],
    },
    heroKandao: {
      tab: "SeeBible",
      title: "Step into the 3D world of Scripture.",
      sub: "SeeBible · 3D Bible Atlas: real 3D biblical terrain, 32 historical routes, and miniature dioramas across 7 eras.",
      phoneAlt: "Inside SeeBible 3D Bible Atlas",
      entries: [{ name: "Open SeeBible", sub: "Add to Home Screen as an App" }],
      note: "Open in your phone browser, then tap Share / Menu → Add to Home Screen to launch it like a native app.",
    },
    heroTovcore: {
      tab: "TovCore",
      title: "Worship songs, rated for their theology.",
      sub: "Like film ratings, song by song. The radio only plays songs with a theology score of 7 or higher, and learns your taste.",
      phoneAlt: "Inside the TovCore web app",
      entries: [{ name: "Open the web app", sub: "Add to Home Screen as a full App" }],
      note: "Due to App Store restrictions, iPhone and iPad users are recommended to open the web version in Safari and tap Share → Add to Home Screen to use it as a full app.",
    },
    heroTitle: "Quietly, back to Scripture.",
    heroSub: "Read quietly, explore each book in the Bible panorama, and choose a comfortable text size.",
    ctaWeb: "Open the web app",
    storeWebSub: "Nothing to install",
    phoneAlt: "The AskBible.me app when you open it",
    storeIosSub: "iPhone / iPad",
    storePlaySub: "Android · store",
    storeApkName: "Android APK",
    storeApkSub: "Latest version",
    storesAndroidNote: "On Android, pick the store version or the latest version. One can't be installed over the other.",
    quote: "“I’ll just step in for a while.”",
    quoteNote: "Not “I have to start studying.”",
    beliefsHeading: "What we believe",
    beliefsIntro:
      "Many people don’t stay away from Scripture because they don’t care. They fear not finishing, not understanding, and the sense of failure after stopping. AskBible.me doesn’t pile on features; it simply lowers the threshold to begin again.",
    versionsHeading: "Choose your version",
    versionsIntro: "Available on the web, iPhone, iPad and Android.",
    versionWeb: {
      title: "Web",
      body: "Open it in your browser. Nothing to install.",
      action: "Open the web app",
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
      body: "Download and install it directly. New releases land here first and the app tells you when to update. It can't be installed over the store version.",
      action: "Download the latest",
    },
    siblingsHeading: "More from us",
    siblingsIntro: "A few other things we make, all around Scripture.",
    siblingTingdao: {
      title: "Tingdao · Chinese Sermons",
      body: "Bible studies and Sunday sermons from around the world, in Chinese. Arranged by book of the Bible, with text to read along.",
      action: "Open the web app",
    },
    siblingChadao: {
      title: "Chadao · Group Bible Study",
      body: "An inductive Bible study tool for small-group leaders: read, prepare, lead and schedule in one place. Tools are for reference only; our convictions and method are open to all. On iPhone and Android.",
      action: "Download",
    },
    siblingKandao: {
      title: "SeeBible · 3D Bible Atlas",
      body: "Real 3D biblical terrain, 32 historical routes, and miniature dioramas. Tap Add to Home Screen in your phone browser to use it like an app.",
      action: "Open the web app",
    },
    siblingTovcore: {
      title: "TovCore",
      body: "Worship songs rated for their theology, like film ratings. The radio only plays songs scoring 7 or higher. Due to App Store restrictions, Apple users are recommended to open the web version in Safari and Add to Home Screen as a full app.",
      action: "Open the web app",
    },
    footerAbout: "About",
    languageLabel: "Language",
  },
};
