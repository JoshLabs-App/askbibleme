// 权威服务端读经计划摘要与章节打卡计算器（AskBible + 看到 + 查到 + 听到 全矩阵唯一真源）
// 与 lib/bible/reading-plans/* 及 lib/read/today-reading-* 算法 100% 对齐，避免跨仓手抄五套计划逻辑。

export const EASTER_EPOCH_DATE = "2026-04-05";

export const BOOKS_CATALOG = [
  { usfm: "GEN", kandao: "gen", ch: 50, zhCN: "创世记", zhTW: "創世記", en: "Genesis" },
  { usfm: "EXO", kandao: "exod", ch: 40, zhCN: "出埃及记", zhTW: "出埃及記", en: "Exodus" },
  { usfm: "LEV", kandao: "lev", ch: 27, zhCN: "利未记", zhTW: "利未記", en: "Leviticus" },
  { usfm: "NUM", kandao: "num", ch: 36, zhCN: "民数记", zhTW: "民數記", en: "Numbers" },
  { usfm: "DEU", kandao: "deut", ch: 34, zhCN: "申命记", zhTW: "申命記", en: "Deuteronomy" },
  { usfm: "JOS", kandao: "josh", ch: 24, zhCN: "约书亚记", zhTW: "約書亞記", en: "Joshua" },
  { usfm: "JDG", kandao: "judg", ch: 21, zhCN: "士师记", zhTW: "士師記", en: "Judges" },
  { usfm: "RUT", kandao: "ruth", ch: 4, zhCN: "路得记", zhTW: "路得記", en: "Ruth" },
  { usfm: "1SA", kandao: "1sam", ch: 31, zhCN: "撒母耳记上", zhTW: "撒母耳記上", en: "1 Samuel" },
  { usfm: "2SA", kandao: "2sam", ch: 24, zhCN: "撒母耳记下", zhTW: "撒母耳記下", en: "2 Samuel" },
  { usfm: "1KI", kandao: "1kgs", ch: 22, zhCN: "列王纪上", zhTW: "列王紀上", en: "1 Kings" },
  { usfm: "2KI", kandao: "2kgs", ch: 25, zhCN: "列王纪下", zhTW: "列王紀下", en: "2 Kings" },
  { usfm: "1CH", kandao: "1chr", ch: 29, zhCN: "历代志上", zhTW: "歷代志上", en: "1 Chronicles" },
  { usfm: "2CH", kandao: "2chr", ch: 36, zhCN: "历代志下", zhTW: "歷代志下", en: "2 Chronicles" },
  { usfm: "EZR", kandao: "ezra", ch: 10, zhCN: "以斯拉记", zhTW: "以斯拉記", en: "Ezra" },
  { usfm: "NEH", kandao: "neh", ch: 13, zhCN: "尼希米记", zhTW: "尼希米記", en: "Nehemiah" },
  { usfm: "EST", kandao: "esth", ch: 10, zhCN: "以斯帖记", zhTW: "以斯帖記", en: "Esther" },
  { usfm: "JOB", kandao: "job", ch: 42, zhCN: "约伯记", zhTW: "約伯記", en: "Job" },
  { usfm: "PSA", kandao: "ps", ch: 150, zhCN: "诗篇", zhTW: "詩篇", en: "Psalms" },
  { usfm: "PRO", kandao: "prov", ch: 31, zhCN: "箴言", zhTW: "箴言", en: "Proverbs" },
  { usfm: "ECC", kandao: "eccl", ch: 12, zhCN: "传道书", zhTW: "傳道書", en: "Ecclesiastes" },
  { usfm: "SNG", kandao: "song", ch: 8, zhCN: "雅歌", zhTW: "雅歌", en: "Song of Songs" },
  { usfm: "ISA", kandao: "isa", ch: 66, zhCN: "以赛亚书", zhTW: "以賽亞書", en: "Isaiah" },
  { usfm: "JER", kandao: "jer", ch: 52, zhCN: "耶利米书", zhTW: "耶利米書", en: "Jeremiah" },
  { usfm: "LAM", kandao: "lam", ch: 5, zhCN: "耶利米哀歌", zhTW: "耶利米哀歌", en: "Lamentations" },
  { usfm: "EZK", kandao: "ezek", ch: 48, zhCN: "以西结书", zhTW: "以西結書", en: "Ezekiel" },
  { usfm: "DAN", kandao: "dan", ch: 12, zhCN: "但以理书", zhTW: "但以理書", en: "Daniel" },
  { usfm: "HOS", kandao: "hos", ch: 14, zhCN: "何西阿书", zhTW: "何西阿書", en: "Hosea" },
  { usfm: "JOL", kandao: "joel", ch: 3, zhCN: "约珥书", zhTW: "約珥書", en: "Joel" },
  { usfm: "AMO", kandao: "amos", ch: 9, zhCN: "阿摩司书", zhTW: "阿摩司書", en: "Amos" },
  { usfm: "OBA", kandao: "obad", ch: 1, zhCN: "俄巴底亚书", zhTW: "俄巴底亞書", en: "Obadiah" },
  { usfm: "JON", kandao: "jonah", ch: 4, zhCN: "约拿书", zhTW: "約拿書", en: "Jonah" },
  { usfm: "MIC", kandao: "mic", ch: 7, zhCN: "弥迦书", zhTW: "彌迦書", en: "Micah" },
  { usfm: "NAM", kandao: "nah", ch: 3, zhCN: "那鸿书", zhTW: "那鴻書", en: "Nahum" },
  { usfm: "HAB", kandao: "hab", ch: 3, zhCN: "哈巴谷书", zhTW: "哈巴谷書", en: "Habakkuk" },
  { usfm: "ZEP", kandao: "zeph", ch: 3, zhCN: "西番雅书", zhTW: "西番雅書", en: "Zephaniah" },
  { usfm: "HAG", kandao: "hag", ch: 2, zhCN: "哈该书", zhTW: "哈該書", en: "Haggai" },
  { usfm: "ZEC", kandao: "zech", ch: 14, zhCN: "撒迦利亚书", zhTW: "撒迦利亞書", en: "Zechariah" },
  { usfm: "MAL", kandao: "mal", ch: 4, zhCN: "玛拉基书", zhTW: "瑪拉基書", en: "Malachi" },
  { usfm: "MAT", kandao: "matt", ch: 28, zhCN: "马太福音", zhTW: "馬太福音", en: "Matthew" },
  { usfm: "MRK", kandao: "mark", ch: 16, zhCN: "马可福音", zhTW: "馬可福音", en: "Mark" },
  { usfm: "LUK", kandao: "luke", ch: 24, zhCN: "路加福音", zhTW: "路加福音", en: "Luke" },
  { usfm: "JHN", kandao: "john", ch: 21, zhCN: "约翰福音", zhTW: "約翰福音", en: "John" },
  { usfm: "ACT", kandao: "acts", ch: 28, zhCN: "使徒行传", zhTW: "使徒行傳", en: "Acts" },
  { usfm: "ROM", kandao: "rom", ch: 16, zhCN: "罗马书", zhTW: "羅馬書", en: "Romans" },
  { usfm: "1CO", kandao: "1cor", ch: 16, zhCN: "哥林多前书", zhTW: "哥林多前書", en: "1 Corinthians" },
  { usfm: "2CO", kandao: "2cor", ch: 13, zhCN: "哥林多后书", zhTW: "哥林多後書", en: "2 Corinthians" },
  { usfm: "GAL", kandao: "gal", ch: 6, zhCN: "加拉太书", zhTW: "加拉太書", en: "Galatians" },
  { usfm: "EPH", kandao: "eph", ch: 6, zhCN: "以弗所书", zhTW: "以弗所書", en: "Ephesians" },
  { usfm: "PHP", kandao: "phil", ch: 4, zhCN: "腓立比书", zhTW: "腓立比書", en: "Philippians" },
  { usfm: "COL", kandao: "col", ch: 4, zhCN: "歌罗西书", zhTW: "歌羅西書", en: "Colossians" },
  { usfm: "1TH", kandao: "1thess", ch: 5, zhCN: "帖撒罗尼迦前书", zhTW: "帖撒羅尼迦前書", en: "1 Thessalonians" },
  { usfm: "2TH", kandao: "2thess", ch: 3, zhCN: "帖撒罗尼迦后书", zhTW: "帖撒羅尼迦後書", en: "2 Thessalonians" },
  { usfm: "1TI", kandao: "1tim", ch: 6, zhCN: "提摩太前书", zhTW: "提摩太前書", en: "1 Timothy" },
  { usfm: "2TI", kandao: "2tim", ch: 4, zhCN: "提摩太后书", zhTW: "提摩太後書", en: "2 Timothy" },
  { usfm: "TIT", kandao: "titus", ch: 3, zhCN: "提多书", zhTW: "提多書", en: "Titus" },
  { usfm: "PHM", kandao: "phlm", ch: 1, zhCN: "腓利门书", zhTW: "腓利門書", en: "Philemon" },
  { usfm: "HEB", kandao: "heb", ch: 13, zhCN: "希伯来书", zhTW: "希伯來書", en: "Hebrews" },
  { usfm: "JAS", kandao: "jas", ch: 5, zhCN: "雅各书", zhTW: "雅各書", en: "James" },
  { usfm: "1PE", kandao: "1pet", ch: 5, zhCN: "彼得前书", zhTW: "彼得前書", en: "1 Peter" },
  { usfm: "2PE", kandao: "2pet", ch: 3, zhCN: "彼得后书", zhTW: "彼得後書", en: "2 Peter" },
  { usfm: "1JN", kandao: "1john", ch: 5, zhCN: "约翰一书", zhTW: "約翰一書", en: "1 John" },
  { usfm: "2JN", kandao: "2john", ch: 1, zhCN: "约翰二书", zhTW: "約翰二書", en: "2 John" },
  { usfm: "3JN", kandao: "3john", ch: 1, zhCN: "约翰三书", zhTW: "約翰三書", en: "3 John" },
  { usfm: "JUD", kandao: "jude", ch: 1, zhCN: "犹大书", zhTW: "猶大書", en: "Jude" },
  { usfm: "REV", kandao: "rev", ch: 22, zhCN: "启示录", zhTW: "啟示錄", en: "Revelation" },
];

const BY_USFM = new Map(BOOKS_CATALOG.map((b) => [b.usfm, b]));
const ALIAS_TO_USFM = new Map();
for (const b of BOOKS_CATALOG) {
  ALIAS_TO_USFM.set(b.usfm.toLowerCase(), b.usfm);
  ALIAS_TO_USFM.set(b.kandao.toLowerCase(), b.usfm);
}
for (const [alias, usfm] of [
  ["exo", "EXO"], ["deu", "DEU"], ["jos", "JOS"], ["jdg", "JDG"], ["rut", "RUT"],
  ["1sa", "1SA"], ["2sa", "2SA"], ["1ki", "1KI"], ["2ki", "2KI"], ["1ch", "1CH"], ["2ch", "2CH"],
  ["ezr", "EZR"], ["est", "EST"], ["psa", "PSA"], ["pro", "PRO"], ["ecc", "ECC"], ["sng", "SNG"],
  ["ezk", "EZK"], ["jol", "JOL"], ["amo", "AMO"], ["oba", "OBA"], ["jon", "JON"], ["nam", "NAM"],
  ["zep", "ZEP"], ["zec", "ZEC"], ["mat", "MAT"], ["mrk", "MRK"], ["luk", "LUK"], ["jhn", "JHN"],
  ["act", "ACT"], ["1co", "1CO"], ["2co", "2CO"], ["php", "PHP"], ["1th", "1TH"], ["2th", "2TH"],
  ["1ti", "1TI"], ["2ti", "2TI"], ["tit", "TIT"], ["phm", "PHM"], ["1pe", "1PE"], ["2pe", "2PE"],
  ["1jn", "1JN"], ["2jn", "2JN"], ["3jn", "3JN"], ["jud", "JUD"],
]) {
  ALIAS_TO_USFM.set(alias, usfm);
}

export function normalizeBookUsfm(raw) {
  if (!raw || typeof raw !== "string") return null;
  return ALIAS_TO_USFM.get(raw.trim().toLowerCase()) || null;
}

export function getBookMeta(raw) {
  const usfm = normalizeBookUsfm(raw);
  return usfm ? BY_USFM.get(usfm) || null : null;
}

const WISDOM_SET = new Set(["JOB", "PSA", "PRO", "ECC", "SNG"]);
const OT_ALL = BOOKS_CATALOG.slice(0, 39).map((b) => b.usfm);
const NT_ALL = BOOKS_CATALOG.slice(39).map((b) => b.usfm);
const TRIPLE_OT = OT_ALL.filter((id) => !WISDOM_SET.has(id));
const TRIPLE_WISDOM = ["JOB", "PSA", "PRO", "ECC", "SNG"];

const CURRICULUM_UNITS = [
  { bookIds: ["1JN"], segmentSizes: [5] },
  { bookIds: ["JHN"], segmentSizes: [5, 5, 5, 6] },
  { bookIds: ["PHP", "COL"], segmentSizes: [4, 4] },
  { bookIds: ["MAT"], segmentSizes: [4, 4, 4, 4, 4, 4, 4] },
  { bookIds: ["ACT"], segmentSizes: [4, 4, 4, 4, 4, 4, 4] },
  { bookIds: ["MRK"], segmentSizes: [5, 5, 6] },
  { bookIds: ["ROM"], segmentSizes: [5, 5, 6] },
  { bookIds: ["GAL"], segmentSizes: [6] },
  { bookIds: ["EPH"], segmentSizes: [6] },
  { bookIds: ["1TH", "2TH"], segmentSizes: [5, 3] },
  { bookIds: ["1CO"], segmentSizes: [5, 5, 6] },
  { bookIds: ["2CO"], segmentSizes: [5, 5, 3] },
  { bookIds: ["1TI"], segmentSizes: [6] },
  { bookIds: ["2TI", "TIT", "PHM"], segmentSizes: [4, 4] },
  { bookIds: ["HEB"], segmentSizes: [5, 5, 3] },
  { bookIds: ["1PE", "2PE"], segmentSizes: [5, 3] },
  { bookIds: ["JAS", "2JN", "3JN", "JUD"], segmentSizes: [5, 3] },
  { bookIds: ["REV"], segmentSizes: [5, 5, 5, 4, 3] },
];

const NT_DEEP_CURRICULUM = (() => {
  const out = [];
  for (const u of CURRICULUM_UNITS) {
    let absStart = 1;
    for (const sz of u.segmentSizes) {
      const absEnd = absStart + sz - 1;
      const ranges = [];
      let offset = 0;
      for (const bid of u.bookIds) {
        const ch = BY_USFM.get(bid)?.ch || 0;
        const bStart = offset + 1;
        const bEnd = offset + ch;
        const oStart = Math.max(absStart, bStart);
        const oEnd = Math.min(absEnd, bEnd);
        if (oStart <= oEnd) ranges.push({ bookId: bid, startChapter: oStart - offset, endChapter: oEnd - offset });
        offset += ch;
      }
      out.push(ranges);
      absStart = absEnd + 1;
    }
  }
  return out;
})();

const NT_DEEP_SET = new Set(CURRICULUM_UNITS.flatMap((u) => u.bookIds));

function isPlainObj(v) {
  return Boolean(v && typeof v === "object" && !Array.isArray(v));
}

export function normalizeTzDate(raw, nowMs = Date.now()) {
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return new Date(nowMs).toISOString().slice(0, 10);
}

function parseDateUtcMs(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").trim());
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function localDaysBetween(fromIso, toIso) {
  const a = parseDateUtcMs(fromIso);
  const b = parseDateUtcMs(toIso);
  if (a === null || b === null) return 0;
  return Math.round((b - a) / 86_400_000);
}

function getEpochDay(tzDate) {
  return Math.max(1, localDaysBetween(EASTER_EPOCH_DATE, tzDate) + 1);
}

function advancePtr(ptr, order) {
  const meta = BY_USFM.get(ptr.bookId);
  const idx = order.indexOf(ptr.bookId);
  const safeIdx = idx >= 0 ? idx : 0;
  if (meta && ptr.chapter < meta.ch) return { bookId: ptr.bookId, chapter: ptr.chapter + 1 };
  return { bookId: order[(safeIdx + 1) % order.length], chapter: 1 };
}

function tripleLoopPointersForDay(planDay) {
  let ot = { bookId: "GEN", chapter: 1 };
  let nt = { bookId: "MAT", chapter: 1 };
  let wisdom = { bookId: "JOB", chapter: 1 };
  const steps = Math.max(0, Math.floor(planDay) - 1);
  for (let i = 0; i < steps; i++) {
    ot = advancePtr(ot, TRIPLE_OT);
    nt = advancePtr(nt, NT_ALL);
    wisdom = advancePtr(wisdom, TRIPLE_WISDOM);
  }
  return { ot, nt, wisdom };
}

function trackForTripleBook(bookId) {
  if (TRIPLE_OT.includes(bookId)) return "ot";
  if (NT_ALL.includes(bookId)) return "nt";
  if (TRIPLE_WISDOM.includes(bookId)) return "wisdom";
  return null;
}

function formatChapterLabel(meta, startCh, endCh) {
  const unitZh = meta.usfm === "PSA" ? "篇" : "章";
  const rangeStr = startCh === endCh ? `${startCh}` : `${startCh}–${endCh}`;
  return {
    zhCN: startCh === endCh ? `${meta.zhCN} 第 ${startCh} ${unitZh}` : `${meta.zhCN} ${rangeStr} ${unitZh}`,
    zhTW: startCh === endCh ? `${meta.zhTW} 第 ${startCh} ${unitZh}` : `${meta.zhTW} ${rangeStr} ${unitZh}`,
    en: `${meta.en} ${rangeStr}`,
  };
}

const staticPlanBundleCache = new Map();

export async function defaultStaticPlanLoader(planId) {
  if (!/^[a-zA-Z0-9_-]+$/.test(planId)) return null;
  if (staticPlanBundleCache.has(planId)) return staticPlanBundleCache.get(planId);
  try {
    const res = await fetch(`https://askbible.me/data/bible-reading-plans/${encodeURIComponent(planId)}.json`, {
      cf: { cacheTtl: 86400, cacheEverything: true },
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json && Array.isArray(json.days)) {
      staticPlanBundleCache.set(planId, json);
      return json;
    }
  } catch {
    // ignore offline/test fetch failure
  }
  return null;
}

function extractCompletedChapters(blobs) {
  const raw = blobs?.chapterCompletion?.value;
  const set = new Set();
  if (isPlainObj(raw) && Array.isArray(raw.completed)) {
    for (const entry of raw.completed) {
      if (typeof entry !== "string") continue;
      const [b, c] = entry.split(":");
      const meta = getBookMeta(b);
      const ch = Number(c);
      if (meta && Number.isInteger(ch) && ch >= 1 && ch <= meta.ch) {
        set.add(`${meta.usfm}:${ch}`);
      }
    }
  } else if (isPlainObj(raw)) {
    // 兼容历史提案键值格式 { "GEN:1": { done: true } }
    for (const [k, v] of Object.entries(raw)) {
      if (isPlainObj(v) && v.done !== false) {
        const [b, c] = k.split(":");
        const meta = getBookMeta(b);
        const ch = Number(c);
        if (meta && Number.isInteger(ch) && ch >= 1 && ch <= meta.ch) {
          set.add(`${meta.usfm}:${ch}`);
        }
      }
    }
  }
  return set;
}

export async function computeReadingPlanSummary(blobsInput, opts = {}) {
  const blobs = isPlainObj(blobsInput) ? blobsInput : {};
  const tzDate = normalizeTzDate(opts.tzDate, opts.nowMs);
  const loader = opts.staticPlanLoader || defaultStaticPlanLoader;

  const completedSet = extractCompletedChapters(blobs);
  const completedByBook = {};
  const completedByUsfm = {};
  for (const key of completedSet) {
    const [usfm, chStr] = key.split(":");
    const ch = Number(chStr);
    const meta = BY_USFM.get(usfm);
    if (!meta) continue;
    (completedByUsfm[usfm] ||= []).push(ch);
    (completedByBook[meta.kandao] ||= []).push(ch);
  }
  for (const arr of Object.values(completedByUsfm)) arr.sort((a, b) => a - b);
  for (const arr of Object.values(completedByBook)) arr.sort((a, b) => a - b);

  const rawPrefs = isPlainObj(blobs.readingPlanPrefs?.value) ? blobs.readingPlanPrefs.value : null;
  const planId = typeof rawPrefs?.planId === "string" && rawPrefs.planId.trim() ? rawPrefs.planId.trim() : "triple-loop";
  const aheadDays =
    typeof rawPrefs?.aheadDays === "number" && Number.isFinite(rawPrefs.aheadDays) && rawPrefs.aheadDays > 0
      ? Math.floor(rawPrefs.aheadDays)
      : 0;

  let scopeKey = "";
  let planName = { zhCN: "轻松循环读经计划", zhTW: "輕鬆循環讀經計畫", en: "Three-Track Loop Plan" };
  const rawItems = [];

  if (planId === "triple-loop") {
    const epochDay = getEpochDay(tzDate) + aheadDays;
    scopeKey = `triple-loop:epoch:${epochDay}`;
    const ptrs = tripleLoopPointersForDay(epochDay);
    const trackTitles = {
      nt: { zhCN: "新约", zhTW: "新約", en: "NT" },
      wisdom: { zhCN: "智慧诗", zhTW: "智慧詩", en: "Wisdom" },
      ot: { zhCN: "旧约", zhTW: "舊約", en: "OT" },
    };
    for (const track of ["nt", "wisdom", "ot"]) {
      const ptr = ptrs[track];
      const meta = BY_USFM.get(ptr.bookId) || BOOKS_CATALOG[0];
      const chLabels = formatChapterLabel(meta, ptr.chapter, ptr.chapter);
      const tTitle = trackTitles[track];
      rawItems.push({
        itemKey: `${track}:${meta.usfm}:${ptr.chapter}`,
        track,
        bookId: meta.usfm,
        kandaoId: meta.kandao,
        bookName: { zhCN: meta.zhCN, zhTW: meta.zhTW, en: meta.en },
        startChapter: ptr.chapter,
        endChapter: ptr.chapter,
        label: {
          zhCN: `${tTitle.zhCN} · ${chLabels.zhCN}`,
          zhTW: `${tTitle.zhTW} · ${chLabels.zhTW}`,
          en: `${tTitle.en} · ${chLabels.en}`,
        },
      });
    }
  } else if (planId === "nt-deep-repeat") {
    planName = { zhCN: "新约深读 · 旧约通读", zhTW: "新約深讀 · 舊約通讀", en: "NT Deep Repeat & OT" };
    const startIso = typeof rawPrefs?.startedOn === "string" && rawPrefs.startedOn.trim() ? rawPrefs.startedOn.trim() : tzDate;
    const epochDay = Math.max(1, localDaysBetween(startIso, tzDate) + 1) + aheadDays;
    scopeKey = `nt-deep-repeat:epoch:${epochDay}`;
    const ndr = isPlainObj(blobs.ntDeepRepeatProgress?.value) ? blobs.ntDeepRepeatProgress.value : {};
    const cIdx =
      typeof ndr.curriculumIndex === "number" && Number.isFinite(ndr.curriculumIndex)
        ? ((Math.floor(ndr.curriculumIndex) % NT_DEEP_CURRICULUM.length) + NT_DEEP_CURRICULUM.length) % NT_DEEP_CURRICULUM.length
        : 0;
    const segRanges = NT_DEEP_CURRICULUM[cIdx] || NT_DEEP_CURRICULUM[0];
    for (const r of segRanges) {
      const meta = BY_USFM.get(r.bookId) || BOOKS_CATALOG[39];
      const chLabels = formatChapterLabel(meta, r.startChapter, r.endChapter);
      rawItems.push({
        itemKey: `ndr:nt:${meta.usfm}:${r.startChapter}:${r.endChapter}`,
        track: "nt",
        bookId: meta.usfm,
        kandaoId: meta.kandao,
        bookName: { zhCN: meta.zhCN, zhTW: meta.zhTW, en: meta.en },
        startChapter: r.startChapter,
        endChapter: r.endChapter,
        label: {
          zhCN: `新约深读 · ${chLabels.zhCN}`,
          zhTW: `新約深讀 · ${chLabels.zhTW}`,
          en: `NT Deep · ${chLabels.en}`,
        },
      });
    }
    const otMeta = getBookMeta(ndr.ot?.bookId) || BOOKS_CATALOG[0];
    const otCh = Math.min(Math.max(1, Math.floor(Number(ndr.ot?.chapter) || 1)), otMeta.ch);
    const otLabels = formatChapterLabel(otMeta, otCh, otCh);
    rawItems.push({
      itemKey: `ndr:ot:${otMeta.usfm}:${otCh}`,
      track: "ot",
      bookId: otMeta.usfm,
      kandaoId: otMeta.kandao,
      bookName: { zhCN: otMeta.zhCN, zhTW: otMeta.zhTW, en: otMeta.en },
      startChapter: otCh,
      endChapter: otCh,
      label: {
        zhCN: `旧约通读 · ${otLabels.zhCN}`,
        zhTW: `舊約通讀 · ${otLabels.zhTW}`,
        en: `OT Read · ${otLabels.en}`,
      },
    });
  } else {
    const bundle = await loader(planId);
    if (bundle && Array.isArray(bundle.days) && bundle.days.length > 0) {
      const dayCount = bundle.days.length;
      const anchor = rawPrefs?.anchor || "calendar-jan1";
      const baseDate =
        anchor === "from-today" && rawPrefs?.startedOn
          ? rawPrefs.startedOn
          : anchor === "calendar-easter"
            ? EASTER_EPOCH_DATE
            : `${tzDate.slice(0, 4)}-01-01`;
      const calIdx = ((localDaysBetween(baseDate, tzDate) % dayCount) + dayCount) % dayCount;
      const dayIndex = Math.max(0, Math.min(dayCount - 1, calIdx + aheadDays));
      scopeKey = `${planId}:day:${dayIndex}`;
      planName = { zhCN: bundle.name || planId, zhTW: bundle.name || planId, en: bundle.name || planId };
      const dayObj = bundle.days[dayIndex] || bundle.days[0];
      for (const r of dayObj?.readings || []) {
        const meta = getBookMeta(r.bookId);
        if (!meta) continue;
        const sCh = Math.max(1, Number(r.startChapter) || 1);
        const eCh = Math.max(sCh, Number(r.endChapter) || sCh);
        const track = trackForTripleBook(meta.usfm);
        const itemKey = track ? `${track}:${meta.usfm}:${sCh}` : `${meta.usfm}:${sCh}-${eCh}`;
        rawItems.push({
          itemKey,
          track: track || "reading",
          bookId: meta.usfm,
          kandaoId: meta.kandao,
          bookName: { zhCN: meta.zhCN, zhTW: meta.zhTW, en: meta.en },
          startChapter: sCh,
          endChapter: eCh,
          label: formatChapterLabel(meta, sCh, eCh),
        });
      }
    } else {
      // 静态包不可达时安全回落三轨计划
      return computeReadingPlanSummary(
        { ...blobs, readingPlanPrefs: { updatedAt: new Date().toISOString(), value: { version: 1, planId: "triple-loop", anchor: "calendar-easter" } } },
        opts
      );
    }
  }

  const doneRec = isPlainObj(blobs.todayReadingDone?.value) ? blobs.todayReadingDone.value : null;
  const doneKeySet =
    doneRec && doneRec.scopeKey === scopeKey && Array.isArray(doneRec.doneKeys)
      ? new Set(doneRec.doneKeys)
      : new Set();
  const fracRec = isPlainObj(blobs.todayReadingFraction?.value) ? blobs.todayReadingFraction.value : null;
  const fracMap = fracRec && fracRec.scopeKey === scopeKey && isPlainObj(fracRec.fractions) ? fracRec.fractions : {};

  const items = rawItems.map((it) => {
    let done = doneKeySet.has(it.itemKey);
    if (!done && it.endChapter > it.startChapter) {
      let allDone = true;
      for (let c = it.startChapter; c <= it.endChapter; c++) {
        const f = Number(fracMap[`${it.bookId}:${c}`] || 0);
        if (f < 0.85) {
          allDone = false;
          break;
        }
      }
      done = allDone;
    }
    return { ...it, done };
  });

  const lpRaw = isPlainObj(blobs.lastPosition?.value) ? blobs.lastPosition.value : null;
  const lpMeta = lpRaw?.bookId ? getBookMeta(lpRaw.bookId) : null;
  const lastPosition = lpMeta
    ? {
        bookId: lpMeta.usfm,
        kandaoId: lpMeta.kandao,
        bookName: { zhCN: lpMeta.zhCN, zhTW: lpMeta.zhTW, en: lpMeta.en },
        chapter: Math.min(Math.max(1, Math.floor(Number(lpRaw.chapter) || 1)), lpMeta.ch),
      }
    : null;

  const habitDates = Array.isArray(blobs.habitStats?.value?.completedDates)
    ? blobs.habitStats.value.completedDates.filter((d) => typeof d === "string")
    : [];

  return {
    tzDate,
    completedChaptersCount: completedSet.size,
    completedDaysCount: habitDates.length,
    completedByBook,
    completedByUsfm,
    lastPosition,
    todayPlan: {
      planId,
      planName,
      scopeKey,
      doneCount: items.filter((i) => i.done).length,
      totalCount: items.length,
      items,
    },
  };
}

export async function buildCompleteChapterPatch(baseBlobs, { bookId, chapter, tzDate, nowMs = Date.now(), updateLastPosition = true, staticPlanLoader }) {
  const meta = getBookMeta(bookId);
  const ch = Math.floor(Number(chapter) || 0);
  if (!meta || ch < 1 || ch > meta.ch) return null;

  const cleanTzDate = normalizeTzDate(tzDate, nowMs);
  const nowIso = new Date(nowMs).toISOString();
  const cKey = `${meta.usfm}:${ch}`;

  const summary = await computeReadingPlanSummary(baseBlobs, {
    tzDate: cleanTzDate,
    nowMs,
    staticPlanLoader,
  });

  const patch = {
    chapterCompletion: {
      updatedAt: nowIso,
      value: { version: 1, completed: [cKey] },
    },
    habitStats: {
      updatedAt: nowIso,
      value: { version: 1, completedDates: [cleanTzDate] },
    },
    recentChapters: {
      updatedAt: nowIso,
      value: {
        version: 1,
        items: [{ bookId: meta.usfm, chapter: ch, bookName: meta.zhCN, at: nowMs }],
      },
    },
  };

  if (updateLastPosition !== false) {
    patch.lastPosition = {
      updatedAt: nowIso,
      value: { bookId: meta.usfm, chapter: ch, updatedAt: nowIso },
    };
  }

  const matchedItems = summary.todayPlan.items.filter(
    (it) => it.bookId === meta.usfm && ch >= it.startChapter && ch <= it.endChapter
  );

  if (matchedItems.length > 0) {
    const scopeKey = summary.todayPlan.scopeKey;
    const prevDoneRec = isPlainObj(baseBlobs?.todayReadingDone?.value) ? baseBlobs.todayReadingDone.value : null;
    const doneKeys = new Set(
      prevDoneRec && prevDoneRec.scopeKey === scopeKey && Array.isArray(prevDoneRec.doneKeys) ? prevDoneRec.doneKeys : []
    );
    const prevFracRec = isPlainObj(baseBlobs?.todayReadingFraction?.value) ? baseBlobs.todayReadingFraction.value : null;
    const fractions = {
      ...(prevFracRec && prevFracRec.scopeKey === scopeKey && isPlainObj(prevFracRec.fractions) ? prevFracRec.fractions : {}),
    };

    for (const it of matchedItems) {
      if (it.startChapter === it.endChapter) {
        doneKeys.add(it.itemKey);
      } else {
        fractions[cKey] = 1;
        let allDone = true;
        for (let c = it.startChapter; c <= it.endChapter; c++) {
          if (Number(fractions[`${it.bookId}:${c}`] || 0) < 0.85) {
            allDone = false;
            break;
          }
        }
        if (allDone) doneKeys.add(it.itemKey);
      }

      if (summary.todayPlan.planId === "triple-loop") {
        const track = trackForTripleBook(meta.usfm);
        if (track) {
          const prevTl = isPlainObj(baseBlobs?.tripleLoopProgress?.value) ? baseBlobs.tripleLoopProgress.value : {};
          patch.tripleLoopProgress = {
            updatedAt: nowIso,
            value: {
              ot: prevTl.ot || { bookId: "GEN", chapter: 1 },
              nt: prevTl.nt || { bookId: "MAT", chapter: 1 },
              wisdom: prevTl.wisdom || { bookId: "JOB", chapter: 1 },
              chaptersReadKeys: {
                ot: [...(prevTl.chaptersReadKeys?.ot || []), ...(track === "ot" ? [cKey] : [])],
                nt: [...(prevTl.chaptersReadKeys?.nt || []), ...(track === "nt" ? [cKey] : [])],
                wisdom: [...(prevTl.chaptersReadKeys?.wisdom || []), ...(track === "wisdom" ? [cKey] : [])],
              },
              ...(prevTl.startedAt ? { startedAt: prevTl.startedAt } : {}),
            },
          };
        }
      } else if (summary.todayPlan.planId === "nt-deep-repeat") {
        const prevNdr = isPlainObj(baseBlobs?.ntDeepRepeatProgress?.value) ? baseBlobs.ntDeepRepeatProgress.value : {};
        const isNt = NT_DEEP_SET.has(meta.usfm);
        patch.ntDeepRepeatProgress = {
          updatedAt: nowIso,
          value: {
            ...prevNdr,
            ot: prevNdr.ot || { bookId: "GEN", chapter: 1 },
            chaptersReadKeys: {
              ot: [...(prevNdr.chaptersReadKeys?.ot || []), ...(!isNt ? [cKey] : [])],
              nt: [...(prevNdr.chaptersReadKeys?.nt || []), ...(isNt ? [cKey] : [])],
            },
          },
        };
      }
    }

    if (Object.keys(fractions).length > 0) {
      patch.todayReadingFraction = {
        updatedAt: nowIso,
        value: { version: 1, scopeKey, fractions },
      };
    }
    if (doneKeys.size > 0) {
      patch.todayReadingDone = {
        updatedAt: nowIso,
        value: { version: 1, scopeKey, doneKeys: [...doneKeys].sort() },
      };
    }
  }

  return patch;
}
