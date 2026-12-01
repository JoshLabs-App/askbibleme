import staticLegacyFigurePreview from "@/data/legacy-figure-preview.json";
import {
  formatBibleBookHistoryEraAriaZh,
  formatBibleBookHistoryEraCompact,
} from "@/lib/bible/bible-book-history-era";
import {
  resolveLegacyFigureDisplayBookIds,
  sortLegacyFiguresByBookAppearance,
} from "@/lib/legacy-figure-book-appearance-order";
import {
  OLD_TESTAMENT_MAX_BOOK_NUMBER,
  scriptureBooks,
  testamentForBookNumber,
} from "@/lib/bible/scripture-books";

export type LegacyFigureArticle = {
  slug: string;
  title: string;
  summary: string;
  body: string;
  authorName: string;
  updatedAt: string;
};

export type LegacyFigureProfile = {
  id: string;
  slug: string;
  displayNameZh: string;
  englishName: string;
  aliasesZh: string[];
  identityType: string;
  importanceTier: string;
  profileStatus: string;
  primaryBookId: string;
  bookIds: string[];
  characterRoleZh: string;
  scripturePersonalityZh: string;
  periodLabelZh: string;
  lifespanZh: string;
  managementNoteZh: string;
  linkedArticleSlug: string;
  article: LegacyFigureArticle | null;
};

type LegacyFigurePreviewRoot = {
  schemaVersion: number;
  exportedAt: string;
  note: string;
  sources: { profiles: string; articles: string };
  stats: {
    profileCount: number;
    linkedCount: number;
    unlinkedProfileCount: number;
    articleCount: number;
    orphanArticleCount: number;
  };
  profiles: LegacyFigureProfile[];
  orphanArticles: LegacyFigureArticle[];
};

let cache: LegacyFigurePreviewRoot | null = null;

function readRoot(_cwd = process.cwd()): LegacyFigurePreviewRoot {
  if (cache) return cache;
  cache = staticLegacyFigurePreview as LegacyFigurePreviewRoot;
  return cache;
}

export function readLegacyFigurePreviewStats(cwd = process.cwd()) {
  return readRoot(cwd).stats;
}

export function readLegacyFigureProfiles(cwd = process.cwd()): LegacyFigureProfile[] {
  return readRoot(cwd).profiles;
}

export function readLegacyFigureOrphanArticles(cwd = process.cwd()): LegacyFigureArticle[] {
  return readRoot(cwd).orphanArticles;
}

export function readLegacyFigureProfileBySlug(
  slug: string,
  cwd = process.cwd(),
): LegacyFigureProfile | null {
  const needle = decodeURIComponent(slug).trim().replace(/^figure-/, "");
  const profiles = buildLegacyFiguresForBookTable(cwd);
  return (
    profiles.find(
      (item) =>
        item.slug === needle
        || item.slug === `figure-${needle}`
        || item.id === needle,
    ) ?? null
  );
}

export function readLegacyFigureOrphanArticleBySlug(
  slug: string,
  cwd = process.cwd(),
): LegacyFigureArticle | null {
  const needle = decodeURIComponent(slug).trim();
  return readLegacyFigureOrphanArticles(cwd).find((item) => item.slug === needle) ?? null;
}

/** 孤儿文章 slug → 已有 V2 档案 id / slug（补绑文章）。 */
const ORPHAN_ARTICLE_PROFILE_BINDINGS: Record<string, string> = {
  "figure-abraham": "abraham",
  "figure-moses": "moses",
  "figure-david": "david",
};

/** 无 V2 档案的孤儿文章 → 归属书卷、主次与基础时代/英文名。 */
const ORPHAN_ARTICLE_BOOK_ASSIGNMENTS: Record<
  string,
  { bookId: string; characterRoleZh: "主人物" | "相关人物"; englishName: string; periodLabelZh: string }
> = {
  "figure-abel": { bookId: "GEN", characterRoleZh: "相关人物", englishName: "Abel", periodLabelZh: "族长时期" },
  "figure-cain": { bookId: "GEN", characterRoleZh: "相关人物", englishName: "Cain", periodLabelZh: "族长时期" },
  "figure-potiphar": { bookId: "GEN", characterRoleZh: "相关人物", englishName: "Potiphar", periodLabelZh: "族长时期" },
  "figure-potiphar-s-wife": { bookId: "GEN", characterRoleZh: "相关人物", englishName: "Potiphar's Wife", periodLabelZh: "族长时期" },
};

function displayNameFromArticleTitle(title: string) {
  const colon = title.indexOf("：");
  return (colon > 0 ? title.slice(0, colon) : title).trim();
}

function profileFromOrphanArticle(
  article: LegacyFigureArticle,
  assignment: { bookId: string; characterRoleZh: "主人物" | "相关人物"; englishName: string; periodLabelZh: string },
): LegacyFigureProfile {
  const bookId = assignment.bookId.trim().toUpperCase();
  const displayNameZh = displayNameFromArticleTitle(article.title);
  return {
    id: article.slug,
    slug: article.slug.replace(/^figure-/, ""),
    displayNameZh,
    englishName: assignment.englishName,
    aliasesZh: [],
    identityType: "article_only",
    importanceTier: "supporting",
    profileStatus: "article_only",
    primaryBookId: bookId,
    bookIds: [bookId],
    characterRoleZh: assignment.characterRoleZh,
    scripturePersonalityZh: article.summary || "",
    periodLabelZh: assignment.periodLabelZh,
    lifespanZh: "",
    managementNoteZh: "仅文章、无 V2 档案",
    linkedArticleSlug: article.slug,
    article,
  };
}

function makeLegacyFigureArticle(
  slug: string,
  title: string,
  summary: string,
  body: string,
): LegacyFigureArticle {
  return {
    slug,
    title,
    summary,
    body,
    authorName: "AskBible",
    updatedAt: "2026-11-30T00:00:00.000Z",
  };
}

const JUDAH_OT_ARTICLE = makeLegacyFigureArticle(
  "figure-judah-ot",
  "旧约·犹大",
  "雅各的第四子、犹大支派始祖；与约瑟叙事、他玛事件及大卫与弥赛亚君王应许的谱系紧密相连。",
  `## 核心经文索引
- 创世记 29:35 — 利亚生犹大并归赞美于耶和华
- 创世记 37:26-27 — 提议将约瑟卖给以实玛利人而免于流血
- 创世记 38:1-30 — 与他玛的叙事及承认“她比我更有义”
- 创世记 44:18-34 — 在埃及为便雅悯向宰相恳切代求、甘愿替罪作仆
- 创世记 49:8-12 — 雅各临终预言圭必不离犹大，直等细罗来到`,
);

const JUDE_AUTHOR_ARTICLE = makeLegacyFigureArticle(
  "figure-jude-author",
  "犹大书·犹大",
  "《犹大书》署名作者，自称耶稣基督的仆人、雅各的兄弟，劝勉信徒为一次交付圣徒的真道竭力争辩。",
  `## 核心经文索引
- 犹大书 1:1-4 — 自称耶稣基督的仆人、雅各的兄弟，劝勉为真道竭力争辩
- 犹大书 1:5-16 — 引旧约鉴戒警示潜入教会、把恩典变作放纵机会的假师傅
- 犹大书 1:20-25 — 在至圣真道上造就自己、保守在神爱中，归荣耀予独一救主神`,
);

function isMergedJudahProfile(profile: LegacyFigureProfile): boolean {
  return profile.id === "犹大" || profile.slug === "figure-犹大" || profile.slug === "犹大";
}

function expandJudahProfiles(profiles: LegacyFigureProfile[]): LegacyFigureProfile[] {
  const merged = profiles.find(isMergedJudahProfile);
  const rest = profiles.filter((profile) => !isMergedJudahProfile(profile));
  const judasArticle =
    merged?.article
    ?? makeLegacyFigureArticle(
      "figure-judah",
      "卖主的犹大：背叛者的象征",
      "卖主的犹大是耶稣十二门徒之一，因出卖主而臭名昭著，主要见于四部福音书。",
      "（见原 figure-judah 文章。）",
    );

  const judasIscariot: LegacyFigureProfile = {
    id: "judas-iscariot",
    slug: "judas-iscariot",
    displayNameZh: "卖主的犹大",
    englishName: "Judas Iscariot",
    aliasesZh: ["加略人犹大"],
    identityType: "split",
    importanceTier: "supporting",
    profileStatus: "legacy_imported",
    primaryBookId: "MAT",
    bookIds: ["MAT", "MRK", "LUK", "JHN", "ACT"],
    characterRoleZh: "主人物",
    scripturePersonalityZh: "耶稣十二门徒之一，因出卖主而臭名昭著，仅见于新约福音书与使徒行传。",
    periodLabelZh: "福音书时代",
    lifespanZh: "不详",
    managementNoteZh: "自旧 V2「犹大」档案拆分；绑定原 figure-judah 文章。",
    linkedArticleSlug: judasArticle.slug,
    article: {
      ...judasArticle,
      title: "卖主的犹大：背叛者的象征",
      summary:
        "卖主的犹大是耶稣十二门徒之一，因贪婪与背叛而出卖主；他的故事见于四福音书，是警戒与悔改的提醒。",
    },
  };

  const otJudah: LegacyFigureProfile = {
    id: "judah-ot",
    slug: "judah-ot",
    displayNameZh: "旧约·犹大",
    englishName: "Judah",
    aliasesZh: ["雅各的儿子"],
    identityType: "split",
    importanceTier: "core",
    profileStatus: "legacy_imported",
    primaryBookId: "GEN",
    bookIds: ["GEN", "1CH", "2CH"],
    characterRoleZh: "主人物",
    scripturePersonalityZh: "雅各的儿子、犹大支派始祖；与约瑟叙事、他玛事件及雅各祝福密切相关。",
    periodLabelZh: "族长时期",
    lifespanZh: "不详",
    managementNoteZh: "自旧 V2「犹大」档案拆分；旧约人物。",
    linkedArticleSlug: JUDAH_OT_ARTICLE.slug,
    article: JUDAH_OT_ARTICLE,
  };

  const judeAuthor: LegacyFigureProfile = {
    id: "jude-author",
    slug: "jude-author",
    displayNameZh: "犹大书·犹大",
    englishName: "Jude",
    aliasesZh: ["雅各的兄弟"],
    identityType: "split",
    importanceTier: "core",
    profileStatus: "legacy_imported",
    primaryBookId: "JUD",
    bookIds: ["JUD"],
    characterRoleZh: "主人物",
    scripturePersonalityZh: "《犹大书》作者，劝勉信徒为真道竭力争辩。",
    periodLabelZh: "使徒时代",
    lifespanZh: "不详",
    managementNoteZh: "自旧 V2「犹大」档案拆分；犹大书作者。",
    linkedArticleSlug: JUDE_AUTHOR_ARTICLE.slug,
    article: JUDE_AUTHOR_ARTICLE,
  };

  return [...rest, judasIscariot, otJudah, judeAuthor];
}

function isMergedPharaohProfile(profile: LegacyFigureProfile): boolean {
  return profile.id === "pharaoh" || profile.slug === "figure-pharaoh";
}

function expandPharaohProfiles(
  profiles: LegacyFigureProfile[],
  cwd = process.cwd(),
): LegacyFigureProfile[] {
  const merged = profiles.find(isMergedPharaohProfile);
  const rest = profiles.filter((profile) => !isMergedPharaohProfile(profile));

  const josephOrphan =
    readLegacyFigureOrphanArticles(cwd).find((item) => item.slug === "figure-pharaoh-670b") ?? null;

  const exodusArticle =
    merged?.article
    ?? makeLegacyFigureArticle(
      "figure-pharaoh",
      "出埃及·法老：傲慢无礼的压迫者",
      "出埃及·法老是《出埃及记》中的主要反派，以刚硬心肠对抗摩西，十灾与红海审判显明神的权能。",
      "（见原 figure-pharaoh 文章。）",
    );

  const josephArticle =
    josephOrphan
    ?? makeLegacyFigureArticle(
      "figure-pharaoh-joseph",
      "约瑟时代的法老",
      "《创世记》约瑟叙事中的埃及君王；因梦召约瑟解梦并立他为宰相，后在饥荒中收留雅各全家。",
      "## 核心经文索引\n- 创世记 41:14-44 — 因河边肥瘦七牛与七穗之梦召约瑟出监，立他治理埃及全地\n- 创世记 47:1-10 — 接见雅各与约瑟众兄长，准以色列家寄居歌珊佳美之地",
    );

  const pharaohExodus: LegacyFigureProfile = {
    id: "pharaoh-exodus",
    slug: "pharaoh-exodus",
    displayNameZh: "出埃及·法老",
    englishName: "Pharaoh of the Exodus",
    aliasesZh: ["法老"],
    identityType: "split",
    importanceTier: "supporting",
    profileStatus: "legacy_imported",
    primaryBookId: "EXO",
    bookIds: ["EXO"],
    characterRoleZh: "主人物",
    scripturePersonalityZh:
      "出埃及叙事中的关键王权象征，常与刚硬、压迫和神审判权能有关；与摩西、十灾、红海相关。",
    periodLabelZh: "出埃及与律法时代",
    lifespanZh: "不详",
    managementNoteZh: "自旧 V2「法老」档案拆分；出埃及记人物。",
    linkedArticleSlug: exodusArticle.slug,
    article: {
      ...exodusArticle,
      title: "出埃及·法老：傲慢无礼的压迫者",
      summary:
        "出埃及·法老是《出埃及记》中的主要反派，以刚硬心肠压迫以色列人、对抗摩西；十灾与红海显明神的权能。",
    },
  };

  const pharaohJoseph: LegacyFigureProfile = {
    id: "pharaoh-joseph",
    slug: "pharaoh-joseph",
    displayNameZh: "约瑟时代的法老",
    englishName: "Pharaoh (Joseph's Era)",
    aliasesZh: ["法老"],
    identityType: "split",
    importanceTier: "supporting",
    profileStatus: "legacy_imported",
    primaryBookId: "GEN",
    bookIds: ["GEN"],
    characterRoleZh: "相关人物",
    scripturePersonalityZh:
      "《创世记》约瑟叙事中的埃及君王；因梦召约瑟解梦、立他为宰相，后在饥荒中接待雅各全家。",
    periodLabelZh: "族长时期",
    lifespanZh: "不详",
    managementNoteZh: "自旧 V2「法老」档案与 figure-pharaoh-670b 孤儿文章拆分；约瑟时代。",
    linkedArticleSlug: josephArticle.slug,
    article: {
      ...josephArticle,
      title: "约瑟时代的法老",
      summary:
        "《创世记》约瑟叙事中的埃及君王；因梦召约瑟解梦并立他为宰相，后在饥荒中收留雅各全家。",
    },
  };

  return [...rest, pharaohExodus, pharaohJoseph];
}

function isMergedJosephProfile(profile: LegacyFigureProfile): boolean {
  return profile.id === "joseph" || profile.slug === "figure-joseph";
}

const GOSPEL_JOSEPH_ARTICLE = makeLegacyFigureArticle(
  "figure-joseph-gospel",
  "福音·约瑟",
  "大卫家的后裔、马利亚的丈夫；在耶稣降生与童年叙事中安静顺服主的引导，护卫马利亚与婴孩耶稣。",
  `## 核心经文索引
- 马太福音 1:18-25 — 天使梦中指示娶过马利亚，并给婴孩起名叫耶稣
- 马太福音 2:13-23 — 顺从梦中指示携母子避往埃及，后归居拿撒勒
- 路加福音 2:1-7 — 自拿撒勒上大卫的城伯利恒报名上册，耶稣降生
- 路加福音 2:21-52 — 按律法奉婴孩上圣殿献祭，并在逾越节带少年耶稣上耶路撒冷`,
);

function expandJosephProfiles(profiles: LegacyFigureProfile[]): LegacyFigureProfile[] {
  const merged = profiles.find(isMergedJosephProfile);
  const rest = profiles.filter((profile) => !isMergedJosephProfile(profile));

  const patriarchArticle =
    merged?.article
    ?? makeLegacyFigureArticle(
      "figure-joseph",
      "创世·约瑟：有远见的忠诚者",
      "创世·约瑟是雅各的儿子，被卖至埃及后升高，保全家族，是受苦与信靠的典范。",
      "（见原 figure-joseph 文章。）",
    );

  const josephGenesis: LegacyFigureProfile = {
    id: "joseph-genesis",
    slug: "joseph-genesis",
    displayNameZh: "创世·约瑟",
    englishName: "Joseph (son of Jacob)",
    aliasesZh: ["雅各的儿子"],
    identityType: "split",
    importanceTier: "core",
    profileStatus: "legacy_imported",
    primaryBookId: "GEN",
    bookIds: ["GEN", "1CH", "EXO", "NUM", "DEU", "JOS"],
    characterRoleZh: "主人物",
    scripturePersonalityZh: "创世记后半的重要人物，受苦、升高和家族进入埃及的叙事都围绕他展开。",
    periodLabelZh: "族长时期",
    lifespanZh: merged?.lifespanZh ?? "活了110岁",
    managementNoteZh: "自旧 V2「约瑟」档案拆分；创世记人物。",
    linkedArticleSlug: patriarchArticle.slug,
    article: {
      ...patriarchArticle,
      title: "创世·约瑟：有远见的忠诚者",
      summary:
        "创世·约瑟是雅各的儿子，被兄弟们卖至埃及后升高为宰相，在饥荒中保全家族，显明信靠与宽恕。",
    },
  };

  const josephGospel: LegacyFigureProfile = {
    id: "joseph-gospel",
    slug: "joseph-gospel",
    displayNameZh: "福音·约瑟",
    englishName: "Joseph (husband of Mary)",
    aliasesZh: ["马利亚的丈夫"],
    identityType: "split",
    importanceTier: "supporting",
    profileStatus: "legacy_imported",
    primaryBookId: "MAT",
    bookIds: ["MAT", "LUK"],
    characterRoleZh: "相关人物",
    scripturePersonalityZh: "大卫后裔、马利亚的丈夫；在耶稣降生叙事中顺服神，抚养神子。",
    periodLabelZh: "福音书时代",
    lifespanZh: "不详",
    managementNoteZh: "自旧 V2「约瑟」档案拆分；福音书人物。",
    linkedArticleSlug: GOSPEL_JOSEPH_ARTICLE.slug,
    article: GOSPEL_JOSEPH_ARTICLE,
  };

  return [...rest, josephGenesis, josephGospel];
}

function isMergedZechariahProfile(profile: LegacyFigureProfile): boolean {
  return profile.id === "zechariah" || profile.slug === "figure-zechariah";
}

const ZECHARIAH_LUKE_ARTICLE = makeLegacyFigureArticle(
  "figure-zechariah-luke",
  "路加·撒迦利亚",
  "亚比雅班的祭司、伊利莎白之夫与施洗约翰之父；在圣殿供职时蒙天使预告得子，后被圣灵充满发出撒迦利亚之颂。",
  `## 核心经文索引
- 路加福音 1:5-25 — 在圣殿烧香时天使加百列显现预告生约翰，因疑惑暂时失语
- 路加福音 1:57-66 — 遵神指示写下孩子名字“约翰”，口舌立时舒展称颂神
- 路加福音 1:67-79 — 被圣灵充满发出预言颂歌，称颂神眷顾救赎祂的百姓`,
);

function expandZechariahProfiles(profiles: LegacyFigureProfile[]): LegacyFigureProfile[] {
  const merged = profiles.find(isMergedZechariahProfile);
  const rest = profiles.filter((profile) => !isMergedZechariahProfile(profile));

  const prophetArticle =
    merged?.article
    ?? makeLegacyFigureArticle(
      "figure-zechariah",
      "先知·撒迦利亚：信靠神的启示先知",
      "先知·撒迦利亚是《撒迦利亚书》作者，在被掳归回时代传达复兴与弥赛亚盼望。",
      "（见原 figure-zechariah 文章。）",
    );

  const zechariahProphet: LegacyFigureProfile = {
    id: "zechariah-prophet",
    slug: "zechariah-prophet",
    displayNameZh: "先知·撒迦利亚",
    englishName: "Zechariah the prophet",
    aliasesZh: [],
    identityType: "split",
    importanceTier: "supporting",
    profileStatus: "legacy_imported",
    primaryBookId: "ZEC",
    bookIds: ["ZEC"],
    characterRoleZh: "主人物",
    scripturePersonalityZh: "被掳归回后的关键先知人物，与异象、安慰和将来盼望有关。",
    periodLabelZh: "小先知时期",
    lifespanZh: merged?.lifespanZh ?? "不详",
    managementNoteZh: "自旧 V2「撒迦利亚」档案拆分；先知书作者。",
    linkedArticleSlug: prophetArticle.slug,
    article: {
      ...prophetArticle,
      title: "先知·撒迦利亚：信靠神的启示先知",
      summary:
        "先知·撒迦利亚是《撒迦利亚书》作者，在被掳归回时代传达复兴、重建与弥赛亚盼望。",
    },
  };

  const zechariahLuke: LegacyFigureProfile = {
    id: "zechariah-luke",
    slug: "zechariah-luke",
    displayNameZh: "路加·撒迦利亚",
    englishName: "Zechariah (father of John)",
    aliasesZh: ["施洗约翰的父亲"],
    identityType: "split",
    importanceTier: "supporting",
    profileStatus: "legacy_imported",
    primaryBookId: "LUK",
    bookIds: ["LUK"],
    characterRoleZh: "相关人物",
    scripturePersonalityZh: "亚比雅班祭司，施洗约翰之父；路加 1 章的降生叙事核心人物之一。",
    periodLabelZh: "福音书时代",
    lifespanZh: "不详",
    managementNoteZh: "自旧 V2「撒迦利亚」档案拆分；路加福音人物。",
    linkedArticleSlug: ZECHARIAH_LUKE_ARTICLE.slug,
    article: ZECHARIAH_LUKE_ARTICLE,
  };

  return [...rest, zechariahProphet, zechariahLuke];
}

function isMergedJacobProfile(profile: LegacyFigureProfile): boolean {
  return profile.id === "jacob" || profile.slug === "figure-jacob";
}

const JAMES_APOSTLE_ARTICLE = makeLegacyFigureArticle(
  "figure-james-apostle",
  "雅各书·雅各",
  "耶路撒冷教会柱石领袖，《雅各书》作者，主的兄弟；在耶路撒冷大会中见证外邦人因恩得救的真理。",
  `## 核心经文索引
- 马太福音 13:55 — 福音书记载耶稣肉身的弟兄雅各（参哥林多前书 15:7 复活主向雅各显现）
- 使徒行传 12:17 — 彼得获救后嘱咐把消息报告给雅各和众弟兄
- 使徒行传 15:13-21 — 在耶路撒冷大会引先知书总结陈词，见证神接纳外邦人归主
- 加拉太书 1:19 — 保罗称其为“主的兄弟雅各”，与矶法、约翰同列教会柱石（加 2:9）
- 雅各书 1:1-27 — 自称“神和主耶稣基督的仆人”，教导听道行道相称的信心`,
);

function expandJacobProfiles(profiles: LegacyFigureProfile[]): LegacyFigureProfile[] {
  const merged = profiles.find(isMergedJacobProfile);
  const rest = profiles.filter((profile) => !isMergedJacobProfile(profile));

  const patriarchArticle =
    merged?.article
    ?? makeLegacyFigureArticle(
      "figure-jacob",
      "族长·雅各：以奋斗为名的族长",
      "族长·雅各是以撒的儿子，后改名以色列，十二支派始祖。",
      "（见原 figure-jacob 文章。）",
    );

  const jacobPatriarch: LegacyFigureProfile = {
    id: "jacob-patriarch",
    slug: "jacob-patriarch",
    displayNameZh: "族长·雅各",
    englishName: "Jacob",
    aliasesZh: ["以色列"],
    identityType: "split",
    importanceTier: "core",
    profileStatus: "legacy_imported",
    primaryBookId: "GEN",
    bookIds: ["GEN", "1CH", "2CH", "ISA", "JER", "HOS", "OBA"],
    characterRoleZh: "主人物",
    scripturePersonalityZh: "族长时代的核心人物，改名以色列、家族扩展和十二支派主线都与他相关。",
    periodLabelZh: "族长时期",
    lifespanZh: merged?.lifespanZh ?? "活了147岁",
    managementNoteZh: "自旧 V2「雅各」档案拆分；创世记族长。",
    linkedArticleSlug: patriarchArticle.slug,
    article: {
      ...patriarchArticle,
      title: "族长·雅各：以奋斗为名的族长",
      summary:
        "族长·雅各是以撒的儿子，后改名以色列；其家族叙事贯穿《创世记》，是以色列十二支派的始祖。",
    },
  };

  const jamesApostle: LegacyFigureProfile = {
    id: "james-apostle",
    slug: "james-apostle",
    displayNameZh: "雅各书·雅各",
    englishName: "James (brother of the Lord)",
    aliasesZh: ["主的兄弟"],
    identityType: "split",
    importanceTier: "core",
    profileStatus: "legacy_imported",
    primaryBookId: "JAS",
    bookIds: ["JAS", "ACT", "GAL"],
    characterRoleZh: "主人物",
    scripturePersonalityZh: "耶路撒冷教会领袖，《雅各书》作者；传统上视为耶稣的兄弟。",
    periodLabelZh: "使徒时代",
    lifespanZh: "不详",
    managementNoteZh: "自旧 V2「雅各」档案拆分；新约人物。",
    linkedArticleSlug: JAMES_APOSTLE_ARTICLE.slug,
    article: JAMES_APOSTLE_ARTICLE,
  };

  return [...rest, jacobPatriarch, jamesApostle];
}

function applyLegacyFigurePreviewPatches(profiles: LegacyFigureProfile[]): LegacyFigureProfile[] {
  return profiles.map((profile) => {
    if (
      isMergedJudahProfile(profile)
      || isMergedPharaohProfile(profile)
      || isMergedJosephProfile(profile)
      || isMergedZechariahProfile(profile)
      || isMergedJacobProfile(profile)
    ) {
      return profile;
    }

    const isApostleJohn = profile.id === "约翰" || profile.slug === "figure-约翰";
    if (isApostleJohn) {
      const johnBookIds = ["JHN", "ACT", "1JN", "2JN", "3JN", "REV"] as const;
      const otherBookIds = profile.bookIds.filter(
        (bookId) => !johnBookIds.includes(bookId as (typeof johnBookIds)[number]),
      );

      return {
        ...profile,
        primaryBookId: "JHN",
        bookIds: [...johnBookIds, ...otherBookIds],
        periodLabelZh: "福音书时代",
        scripturePersonalityZh:
          "使徒约翰，耶稣所爱的门徒；传统上视为约翰福音、书信与启示录的作者。",
      };
    }

    if (profile.id === "jesus" || profile.slug === "figure-jesus") {
      return {
        ...profile,
        importanceTier: "core",
        primaryBookId: "MAT",
        bookIds: ["MAT", "MRK", "LUK", "JHN", "ACT", "REV"],
      };
    }

    if (profile.id === "joshua" || profile.slug === "figure-joshua") {
      return {
        ...profile,
        importanceTier: "core",
        primaryBookId: "JOS",
        bookIds: ["NUM", "DEU", "JOS"],
      };
    }

    return profile;
  });
}

/** 合并孤儿文章：补绑已有档案，或按书卷生成仅文章条目。 */
export function buildLegacyFiguresForBookTable(cwd = process.cwd()): LegacyFigureProfile[] {
  const profiles = expandJacobProfiles(
    expandZechariahProfiles(
      expandJosephProfiles(
        expandPharaohProfiles(
          expandJudahProfiles(
            applyLegacyFigurePreviewPatches(
              readLegacyFigureProfiles(cwd).map((profile) => ({ ...profile })),
            ),
          ),
          cwd,
        ),
      ),
    ),
  );
  const orphans = readLegacyFigureOrphanArticles(cwd);

  for (const orphan of orphans) {
    const bindTarget = ORPHAN_ARTICLE_PROFILE_BINDINGS[orphan.slug];
    if (bindTarget) {
      const profile = profiles.find(
        (item) => item.id === bindTarget || item.slug === bindTarget,
      );
      if (profile && !profile.linkedArticleSlug) {
        profile.linkedArticleSlug = orphan.slug;
        profile.article = orphan;
      }
      continue;
    }

    const assignment = ORPHAN_ARTICLE_BOOK_ASSIGNMENTS[orphan.slug];
    if (assignment) {
      profiles.push(profileFromOrphanArticle(orphan, assignment));
    }
  }

  return profiles;
}

export function legacyFigureEntryHref(
  profile: Pick<LegacyFigureProfile, "profileStatus" | "linkedArticleSlug" | "slug">,
): string {
  if (profile.profileStatus === "article_only") {
    return `/explore/figures/article/${profile.linkedArticleSlug}`;
  }
  return `/explore/figures/${profile.slug}`;
}

export function groupLegacyFigureProfiles(profiles: LegacyFigureProfile[]): Array<{
  groupId: string;
  groupLabel: string;
  items: LegacyFigureProfile[];
}> {
  const linked = profiles.filter((p) => p.linkedArticleSlug);
  const unlinked = profiles.filter((p) => !p.linkedArticleSlug);
  const groups: Array<{ groupId: string; groupLabel: string; items: LegacyFigureProfile[] }> = [];

  if (linked.length) {
    groups.push({
      groupId: "linked",
      groupLabel: "已绑文章",
      items: linked,
    });
  }
  if (unlinked.length) {
    groups.push({
      groupId: "unlinked",
      groupLabel: "档案在、未绑文章",
      items: unlinked,
    });
  }
  return groups;
}

export type LegacyFigureBookRow = {
  bookNumber: number;
  bookId: string;
  bookName: string;
  testament: "old" | "new";
  eraCompact: string;
  eraAria: string;
  /** 主、次人物合并，按本卷出现顺序排列 */
  figures: LegacyFigureProfile[];
};

export function isLegacyFigurePrimary(
  profile: Pick<LegacyFigureProfile, "characterRoleZh">,
) {
  return profile.characterRoleZh !== "相关人物";
}

function profileBelongsToBook(
  profile: LegacyFigureProfile,
  bookId: string,
  displayBookIds?: ReadonlySet<string>,
): boolean {
  const normalizedBookId = bookId.trim().toUpperCase();
  const bookIds = displayBookIds ?? new Set(resolveLegacyFigureDisplayBookIds(profile));
  return bookIds.has(normalizedBookId);
}

/** 按正典书卷顺序列出各卷人物（首次出现 + 各卷主人物；按出现顺序排序）。 */
export function groupLegacyFiguresByBook(
  profiles: LegacyFigureProfile[],
): LegacyFigureBookRow[] {
  const displayBookIdsByProfileId = new Map<string, ReadonlySet<string>>(
    profiles.map((profile) => [
      profile.id,
      new Set(resolveLegacyFigureDisplayBookIds(profile)),
    ]),
  );

  return scriptureBooks.map((book) => {
    const bookProfiles = profiles.filter((profile) =>
      profileBelongsToBook(
        profile,
        book.bookId,
        displayBookIdsByProfileId.get(profile.id),
      ),
    );
    const figures = sortLegacyFiguresByBookAppearance(bookProfiles, book.bookId);

    return {
      bookNumber: book.bookNumber,
      bookId: book.bookId,
      bookName: book.bookName,
      testament: testamentForBookNumber(book.bookNumber),
      eraCompact: formatBibleBookHistoryEraCompact(book.bookId),
      eraAria: formatBibleBookHistoryEraAriaZh(book.bookId),
      figures,
    };
  });
}

export function legacyFigureBookRowsWithCharacters(rows: LegacyFigureBookRow[]) {
  return rows.filter((row) => row.figures.length > 0);
}

export { OLD_TESTAMENT_MAX_BOOK_NUMBER };
