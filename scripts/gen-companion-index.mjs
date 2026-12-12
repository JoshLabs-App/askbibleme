#!/usr/bin/env node
/**
 * 构建跨端圣经伴读轻模块静态索引（data/companion/companion-index.json）
 *
 * 数据真源：
 * - 01查到：01查到/cd-site/public/data/lessons-index.json（1,189 章核心主题 + 零剧透观察/思考题）
 * - 03听到：03听到/public/data/v2/catalog-zh.json（书卷 chapterView + 主日/系列/笔记经文出处匹配）
 *          + 03听到/public/data/v2/catalog-en.json（无中文单章讲道时补入麦克阿瑟英文原声单章讲道）
 *
 * 用法：
 *   node scripts/gen-companion-index.mjs                # 生成 data/companion/companion-index.json（并同步安卓 assets）
 *   node scripts/gen-companion-index.mjs --emit-public  # 拆分 66 卷至 public/read/companion/*.json
 *   node scripts/gen-companion-index.mjs --check        # 校验索引完整性
 *   node scripts/gen-companion-index.mjs --remote       # 听到讲道改从线上已发布的目录取（td.askbible.me），查到题目沿用已提交索引
 *                                                       # 不需要 Mac 上的同级仓库：定时同步任务和发布时都用它（D-380）
 *   加 --keep-on-fail：线上目录取不到 / 结果比现有索引少了讲道章节时不报错，原样保留已提交的索引
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_FILE = path.join(ROOT, "data", "companion", "companion-index.json");
const IOS_RESOURCE_FILE = path.join(ROOT, "apps", "askbible-ios", "AskBible", "Resources", "companion-index.json");
const REMOTE_TD_CATALOG_ZH = "https://td.askbible.me/data/v2/catalog-zh.json";
const REMOTE_TD_CATALOG_EN = "https://td.askbible.me/data/v2/catalog-en.json";
const REMOTE = process.argv.includes("--remote");
const KEEP_ON_FAIL = process.argv.includes("--keep-on-fail");
const ANDROID_ASSET_FILE = path.join(
  ROOT,
  "apps",
  "askbible-android",
  "app",
  "src",
  "main",
  "assets",
  "companion-index.json",
);

function findSourceFile(relFromProjectsRoot) {
  const candidates = [
    path.resolve(ROOT, "..", relFromProjectsRoot),
    process.env.BIBLE_PROJECTS_ROOT ? path.resolve(process.env.BIBLE_PROJECTS_ROOT, relFromProjectsRoot) : "",
    path.resolve("/Users/joshua/Desktop/APP/圣经项目", relFromProjectsRoot),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

const CHADAO_INDEX = findSourceFile("01查到/cd-site/public/data/lessons-index.json");
const TINGDAO_CATALOG_ZH = findSourceFile("03听到/public/data/v2/catalog-zh.json");
const TINGDAO_CATALOG_EN = findSourceFile("03听到/public/data/v2/catalog-en.json");
const TD_AUDIO_BASE = "https://td-audio.askbible.me/";

const BOOK_NAME_TO_OSIS = {
  创世记: "GEN", 出埃及记: "EXO", 利未记: "LEV", 民数记: "NUM", 申命记: "DEU",
  约书亚记: "JOS", 士师记: "JDG", 路得记: "RUT", 撒母耳记上: "1SA", 撒母耳记下: "2SA",
  列王纪上: "1KI", 列王纪下: "2KI", 历代志上: "1CH", 历代志下: "2CH", 以斯拉记: "EZR",
  尼希米记: "NEH", 以斯帖记: "EST", 约伯记: "JOB", 诗篇: "PSA", 箴言: "PRO",
  传道书: "ECC", 雅歌: "SNG", 以赛亚书: "ISA", 耶利米书: "JER", 耶利米哀歌: "LAM",
  以西结书: "EZK", 但以理书: "DAN", 何西阿书: "HOS", 约珥书: "JOL", 阿摩司书: "AMO",
  俄巴底亚书: "OBA", 约拿书: "JON", 弥迦书: "MIC", 那鸿书: "NAM", 哈巴谷书: "HAB",
  西番雅书: "ZEP", 哈该书: "HAG", 撒迦利亚书: "ZEC", 玛拉基书: "MAL",
  马太福音: "MAT", 马可福音: "MRK", 路加福音: "LUK", 约翰福音: "JHN", 使徒行传: "ACT",
  罗马书: "ROM", 哥林多前书: "1CO", 哥林多后书: "2CO", 加拉太书: "GAL", 以弗所书: "EPH",
  腓立比书: "PHP", 歌罗西书: "COL", 帖撒罗尼迦前书: "1TH", 帖撒罗尼迦后书: "2TH",
  提摩太前书: "1TI", 提摩太后书: "2TI", 提多书: "TIT", 腓利门书: "PHM", 希伯来书: "HEB",
  雅各书: "JAS", 彼得前书: "1PE", 彼得后书: "2PE", 约翰一书: "1JN", 约翰二书: "2JN",
  约翰三书: "3JN", 犹大书: "JUD", 启示录: "REV",
};

const BOOK_ABBREV_PAIRS = [
  ["撒母耳记上", "1SA"], ["撒母耳记下", "2SA"], ["列王纪上", "1KI"], ["列王纪下", "2KI"],
  ["历代志上", "1CH"], ["历代志下", "2CH"], ["帖撒罗尼迦前书", "1TH"], ["帖撒罗尼迦后书", "2TH"],
  ["哥林多前书", "1CO"], ["哥林多后书", "2CO"], ["提摩太前书", "1TI"], ["提摩太后书", "2TI"],
  ["彼得前书", "1PE"], ["彼得后书", "2PE"], ["约翰一书", "1JN"], ["约翰二书", "2JN"], ["约翰三书", "3JN"],
  ["耶利米哀歌", "LAM"], ["马太福音", "MAT"], ["马可福音", "MRK"], ["路加福音", "LUK"], ["约翰福音", "JHN"],
  ["使徒行传", "ACT"], ["撒迦利亚书", "ZEC"], ["西番雅书", "ZEP"], ["哈巴谷书", "HAB"], ["俄巴底亚书", "OBA"],
  ["以西结书", "EZK"], ["但以理书", "DAN"], ["何西阿书", "HOS"], ["阿摩司书", "AMO"], ["以赛亚书", "ISA"],
  ["耶利米书", "JER"], ["约书亚记", "JOS"], ["以斯拉记", "EZR"], ["尼希米记", "NEH"], ["以斯帖记", "EST"],
  ["创世记", "GEN"], ["出埃及记", "EXO"], ["利未记", "LEV"], ["民数记", "NUM"], ["申命记", "DEU"],
  ["士师记", "JDG"], ["路得记", "RUT"], ["约伯记", "JOB"], ["传道书", "ECC"], ["约珥书", "JOL"],
  ["约拿书", "JON"], ["弥迦书", "MIC"], ["那鸿书", "NAM"], ["哈该书", "HAG"], ["玛拉基书", "MAL"],
  ["罗马书", "ROM"], ["加拉太书", "GAL"], ["以弗所书", "EPH"], ["腓立比书", "PHP"], ["歌罗西书", "COL"],
  ["提多书", "TIT"], ["腓利门书", "PHM"], ["希伯来书", "HEB"], ["雅各书", "JAS"], ["犹大书", "JUD"], ["启示录", "REV"],
  ["诗篇", "PSA"], ["箴言", "PRO"], ["雅歌", "SNG"],
  ["撒上", "1SA"], ["撒下", "2SA"], ["王上", "1KI"], ["王下", "2KI"], ["代上", "1CH"], ["代下", "2CH"],
  ["林前", "1CO"], ["林后", "2CO"], ["帖前", "1TH"], ["帖后", "2TH"], ["提前", "1TI"], ["提后", "2TI"],
  ["彼前", "1PE"], ["彼后", "2PE"], ["约一", "1JN"], ["约二", "2JN"], ["约三", "3JN"],
  ["创", "GEN"], ["出", "EXO"], ["利", "LEV"], ["民", "NUM"], ["申", "DEU"], ["书", "JOS"], ["士", "JDG"],
  ["得", "RUT"], ["拉", "EZR"], ["尼", "NEH"], ["斯", "EST"], ["伯", "JOB"], ["诗", "PSA"], ["箴", "PRO"],
  ["传", "ECC"], ["歌", "SNG"], ["赛", "ISA"], ["耶", "JER"], ["哀", "LAM"], ["结", "EZK"], ["但", "DAN"],
  ["何", "HOS"], ["珥", "JOL"], ["摩", "AMO"], ["俄", "OBA"], ["拿", "JON"], ["弥", "MIC"], ["鸿", "NAM"],
  ["哈", "HAB"], ["番", "ZEP"], ["该", "HAG"], ["亚", "ZEC"], ["玛", "MAL"], ["太", "MAT"], ["可", "MRK"],
  ["路", "LUK"], ["约", "JHN"], ["徒", "ACT"], ["罗", "ROM"], ["加", "GAL"], ["弗", "EPH"], ["腓", "PHP"],
  ["西", "COL"], ["多", "TIT"], ["门", "PHM"], ["来", "HEB"], ["雅", "JAS"], ["犹", "JUD"], ["启", "REV"],
];

function resolveAudioUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return `${TD_AUDIO_BASE}${s.replace(/^\/+/, "")}`;
}

function cleanLessonTitle(lesson, seriesTeacher) {
  const raw = String(lesson.title || "").trim();
  if (!raw || /^第\s*\d+\s*课$/.test(raw)) {
    const st = String(seriesTeacher || lesson.teacherName || "").trim();
    return st ? `${st} · ${raw || `第 ${lesson.idx || 1} 课`}` : raw || `第 ${lesson.idx || 1} 课`;
  }
  return raw;
}

function pickTopLessons(candidates, limit = 2) {
  const valid = candidates.filter((c) => c.u);
  if (valid.length <= limit) return valid;
  const sorted = [...valid].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const picked = [];
  const seenSpeakers = new Set();
  for (const item of sorted) {
    if (picked.length >= limit) break;
    if (item.s && !seenSpeakers.has(item.s)) {
      seenSpeakers.add(item.s);
      picked.push(item);
    }
  }
  for (const item of sorted) {
    if (picked.length >= limit) break;
    if (!picked.some((p) => p.k === item.k)) picked.push(item);
  }
  return picked;
}

function extractRefChapterFromTitle(title) {
  const s = String(title || "");
  for (const [label, osis] of BOOK_ABBREV_PAIRS) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?:^|[（(\\[\\s·])${escaped}\\s*(\\d{1,3})\\s*(?:[:：章篇节\\-—~]|$)`);
    const m = re.exec(s);
    if (m) return `${osis}.${Number(m[1])}`;
  }
  return null;
}

function checkExistingIndex() {
  if (!fs.existsSync(OUT_FILE)) {
    console.error(`[companion-index] 缺少 ${OUT_FILE}`);
    process.exit(1);
  }
  const parsed = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
  const count = Object.keys(parsed?.chapters || {}).length;
  if (count < 1189) {
    console.error(`[companion-index] 章节数量异常：${count} < 1189`);
    process.exit(1);
  }
  console.log(`[companion-index] check PASS (${count} chapters)`);
}

function emitSplitPublicFromIndex() {
  const parsed = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
  const chapters = parsed?.chapters || {};
  const byBook = new Map();
  for (const [chKey, val] of Object.entries(chapters)) {
    const dot = chKey.indexOf(".");
    if (dot <= 0) continue;
    const bookId = chKey.slice(0, dot);
    const chNum = chKey.slice(dot + 1);
    if (!byBook.has(bookId)) byBook.set(bookId, {});
    byBook.get(bookId)[chNum] = val;
  }
  const outDir = path.join(ROOT, "public", "read", "companion");
  fs.mkdirSync(outDir, { recursive: true });
  for (const [bookId, data] of byBook.entries()) {
    const target = path.join(outDir, `${bookId}.json`);
    const next = `${JSON.stringify(data)}\n`;
    if (fs.existsSync(target) && fs.readFileSync(target, "utf8") === next) continue;
    fs.writeFileSync(target, next, "utf8");
  }
  console.log(`[companion-index] 已拆分 ${byBook.size} 卷按需轻索引 → public/read/companion/*.json`);
}

if (process.argv.includes("--check")) {
  checkExistingIndex();
  process.exit(0);
}

if (process.argv.includes("--emit-public")) {
  checkExistingIndex();
  emitSplitPublicFromIndex();
  process.exit(0);
}

function countTdChapters(chaptersObj) {
  let n = 0;
  for (const val of Object.values(chaptersObj || {})) if (val?.td?.ls?.length) n++;
  return n;
}

function keepCommittedOrExit(reason) {
  if (KEEP_ON_FAIL && fs.existsSync(OUT_FILE)) {
    console.warn(`[companion-index] ⚠️ ${reason}；保留已提交的 companion-index.json 不变`);
    checkExistingIndex();
    process.exit(0);
  }
  console.error(`[companion-index] ${reason}`);
  process.exit(1);
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

let committedIndex = null;
if (REMOTE) {
  if (!fs.existsSync(OUT_FILE)) {
    console.error("[companion-index] --remote 需要已提交的 companion-index.json（查到题目沿用它）");
    process.exit(1);
  }
  committedIndex = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
} else if (!fs.existsSync(CHADAO_INDEX) || !fs.existsSync(TINGDAO_CATALOG_ZH)) {
  if (fs.existsSync(OUT_FILE)) {
    console.log("[companion-index] 同级源仓库不在当前构建目录，直接复用已提交的 companion-index.json");
    checkExistingIndex();
    process.exit(0);
  }
  console.error("[companion-index] 未找到同级 01查到 / 03听到 数据文件且无存量索引");
  process.exit(1);
}

let chadaoList = [];
let tingdaoZh;
let tingdaoEn = null;
if (REMOTE) {
  try {
    tingdaoZh = await fetchJson(REMOTE_TD_CATALOG_ZH);
  } catch (err) {
    keepCommittedOrExit(`取不到线上听到目录 ${REMOTE_TD_CATALOG_ZH}（${err?.message || err}）`);
  }
  if (!Array.isArray(tingdaoZh?.books) || tingdaoZh.books.length === 0) {
    keepCommittedOrExit("线上听到目录没有书卷数据");
  }
  try {
    tingdaoEn = await fetchJson(REMOTE_TD_CATALOG_EN);
  } catch (err) {
    keepCommittedOrExit(`取不到线上听到英文目录 ${REMOTE_TD_CATALOG_EN}（${err?.message || err}）`);
  }
} else {
  chadaoList = JSON.parse(fs.readFileSync(CHADAO_INDEX, "utf8"));
  tingdaoZh = JSON.parse(fs.readFileSync(TINGDAO_CATALOG_ZH, "utf8"));
  tingdaoEn = fs.existsSync(TINGDAO_CATALOG_EN)
    ? JSON.parse(fs.readFileSync(TINGDAO_CATALOG_EN, "utf8"))
    : null;
}

const lessonsByKey = new Map();
for (const book of tingdaoZh.books || []) {
  for (const series of book.series || []) {
    for (const lesson of series.lessons || []) {
      if (lesson.key) {
        lessonsByKey.set(lesson.key, {
          book,
          lesson,
          seriesTeacher: series.shortTeacher || series.teacher || lesson.speakerName || "",
        });
      }
    }
  }
}

// 查到「观察」环节完整题目（lessons-index.json 只截取前 6 道且每道截断到 90 字；这里直接读课件原文）
function loadChadaoObservationQs() {
  const dir = path.resolve(path.dirname(CHADAO_INDEX), "..", "..", "..", "ios", "ChaDao", "Resources", "lessons");
  const out = new Map();
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".json")) continue;
    let L;
    try {
      L = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    } catch {
      continue;
    }
    const osis = BOOK_NAME_TO_OSIS[L?.passage?.book || ""];
    const ch = Number(L?.passage?.start?.chapter || 0);
    if (!osis || ch < 1) continue;
    const obs = (L.flow || []).find((st) => st.kind === "观察");
    const qs = (obs?.questions || []).map((q) => String(q.text || "").trim()).filter(Boolean);
    if (qs.length) out.set(`${osis}.${ch}`, qs);
  }
  return out;
}
const chadaoObservationQs = REMOTE ? new Map() : loadChadaoObservationQs();

const chapters = {};
if (REMOTE) {
  // 查到题目（含课件原文的完整观察题）只在 Mac 同级仓库里有，线上 lessons-index 是截断版：沿用已提交索引的 cd
  for (const [key, val] of Object.entries(committedIndex?.chapters || {})) {
    chapters[key] = { cd: val?.cd || { t: "", qs: [] } };
  }
}
for (const row of chadaoList) {
  const key = `${String(row.b).toUpperCase()}.${Number(row.c)}`;
  const qs =
    chadaoObservationQs.get(key) ||
    (Array.isArray(row.qs) ? row.qs.map((q) => String(q).trim()).filter(Boolean) : []);
  chapters[key] = {
    cd: {
      t: String(row.t || "").trim(),
      qs,
    },
  };
}

// 1) 中文旧约/新约书卷精确 chapterView 与整卷回退
const zhCandidatesByChapter = new Map();
const zhBookKeyByOsis = new Map();

function pushCandidate(map, chKey, item) {
  if (!chapters[chKey]) return;
  if (!map.has(chKey)) map.set(chKey, []);
  const list = map.get(chKey);
  if (!list.some((x) => x.k === item.k)) list.push(item);
}

for (const book of tingdaoZh.books || []) {
  if (book.category !== "旧约" && book.category !== "新约") continue;
  const osis = BOOK_NAME_TO_OSIS[book.name];
  if (!osis) continue;
  zhBookKeyByOsis.set(osis, book.key);

  const cv = book.chapterView;
  if (cv && Array.isArray(cv.chapters) && cv.chapters.length > 0) {
    for (const [chNum, entries] of cv.chapters) {
      const chKey = `${osis}.${Number(chNum)}`;
      for (const entry of entries || []) {
        const lk = entry[0];
        const badge = entry[2] || null;
        const hit = lessonsByKey.get(lk);
        if (!hit) continue;
        const audioUrl = resolveAudioUrl(hit.lesson.audioUrl);
        if (!audioUrl) continue;
        pushCandidate(zhCandidatesByChapter, chKey, {
          k: hit.lesson.key,
          t: cleanLessonTitle(hit.lesson, hit.seriesTeacher),
          s: String(hit.lesson.speakerName || hit.seriesTeacher || "").trim(),
          u: audioUrl,
          ...(hit.lesson.tsv ? { ts: 1 } : {}),
          ...(badge ? { b: String(badge) } : {}),
        });
      }
    }
  } else {
    const allBookLessons = [];
    for (const series of book.series || []) {
      for (const lesson of series.lessons || []) {
        const audioUrl = resolveAudioUrl(lesson.audioUrl);
        if (!audioUrl) continue;
        allBookLessons.push({
          k: lesson.key,
          t: cleanLessonTitle(lesson, series.shortTeacher || series.teacher),
          s: String(lesson.speakerName || series.shortTeacher || "").trim(),
          u: audioUrl,
          ...(lesson.tsv ? { ts: 1 } : {}),
          b: "整卷讲道",
        });
      }
    }
    for (const chKey of Object.keys(chapters)) {
      if (chKey.startsWith(`${osis}.`)) {
        for (const item of allBookLessons) pushCandidate(zhCandidatesByChapter, chKey, item);
      }
    }
  }
}

// 2) 主日 / 专题系列 / 听道笔记标题带明确章号出处的中文课补充（如登山宝训 太5-7、诗篇23 等）
for (const book of tingdaoZh.books || []) {
  if (book.category === "旧约" || book.category === "新约") continue;
  for (const series of book.series || []) {
    for (const lesson of series.lessons || []) {
      const audioUrl = resolveAudioUrl(lesson.audioUrl);
      if (!audioUrl) continue;
      const chKey =
        extractRefChapterFromTitle(lesson.title) ||
        extractRefChapterFromTitle(`${book.name} ${lesson.title}`);
      if (!chKey) continue;
      pushCandidate(zhCandidatesByChapter, chKey, {
        k: lesson.key,
        t: cleanLessonTitle(lesson, series.shortTeacher || series.teacher),
        s: String(lesson.speakerName || series.shortTeacher || "").trim(),
        u: audioUrl,
        ...(lesson.tsv ? { ts: 1 } : {}),
        ...(book.category === "笔记" ? { b: "听道笔记" } : {}),
      });
    }
  }
}

for (const [chKey, list] of zhCandidatesByChapter.entries()) {
  const osis = chKey.split(".")[0];
  chapters[chKey].td = {
    bk: zhBookKeyByOsis.get(osis) || "",
    total: list.length,
    ls: pickTopLessons(list, 24),
  };
}

// 3) 对尚无中文单章讲道的书卷/章节，补入麦克阿瑟英文原声讲道（catalog-en.json）
if (tingdaoEn && Array.isArray(tingdaoEn.books) && Array.isArray(tingdaoEn.lessons)) {
  const enBookOsis = (tingdaoEn.books || []).map((b) => {
    const zhPart = String(b.title || "").split(/[–—-]/).pop()?.trim() || "";
    return { osis: BOOK_NAME_TO_OSIS[zhPart] || null, key: b.key };
  });
  const enCandidatesByChapter = new Map();
  for (const tuple of tingdaoEn.lessons) {
    const [key, rawId, bookIdx, , title, , audioRaw] = tuple;
    const bookMeta = enBookOsis[bookIdx];
    if (!bookMeta?.osis || !key || !audioRaw) continue;
    const chMatch = /第(\d+)章/.exec(String(rawId || "")) || /\b(\d{1,3}):\d+/.exec(String(title || ""));
    if (!chMatch) continue;
    const chKey = `${bookMeta.osis}.${Number(chMatch[1])}`;
    if (chapters[chKey]?.td) continue;
    pushCandidate(enCandidatesByChapter, chKey, {
      k: String(key),
      t: String(title || "").replace(/^\d+\.\s*/, "").trim(),
      s: "John MacArthur",
      u: resolveAudioUrl(audioRaw),
      b: "英文原声",
    });
  }
  for (const [chKey, list] of enCandidatesByChapter.entries()) {
    if (chapters[chKey] && !chapters[chKey].td) {
      const osis = chKey.split(".")[0];
      const enBk = enBookOsis.find((x) => x.osis === osis)?.key || "";
      chapters[chKey].td = {
        bk: zhBookKeyByOsis.get(osis) || enBk,
        total: list.length,
        ls: pickTopLessons(list, 24),
      };
    }
  }
}

let tdMatchedChapters = 0;
for (const val of Object.values(chapters)) {
  if (val.td?.ls?.length) tdMatchedChapters++;
}

const output = {
  v: 1,
  chapters,
};

// 防止上游目录出错把讲道冲掉：新结果的讲道章数比已提交的少，就不覆盖（D-380）
if (fs.existsSync(OUT_FILE) && !process.argv.includes("--allow-shrink")) {
  const prevTd = countTdChapters(JSON.parse(fs.readFileSync(OUT_FILE, "utf8"))?.chapters);
  if (tdMatchedChapters < prevTd) {
    keepCommittedOrExit(`新生成的讲道只覆盖 ${tdMatchedChapters} 章，少于已提交的 ${prevTd} 章（确认无误可加 --allow-shrink）`);
  }
}

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
const serialized = `${JSON.stringify(output)}\n`;
const prevSerialized = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, "utf8") : "";
fs.writeFileSync(OUT_FILE, serialized, "utf8");
// 两端 App 自带的离线兜底索引与仓库同一份（安卓 assets、iOS Resources）
for (const nativeFile of [ANDROID_ASSET_FILE, IOS_RESOURCE_FILE]) {
  if (fs.existsSync(path.dirname(nativeFile))) fs.writeFileSync(nativeFile, serialized, "utf8");
}
const kb = (Buffer.byteLength(serialized, "utf8") / 1024).toFixed(1);
console.log(
  `[companion-index] 已生成 ${OUT_FILE} (${kb} KB, 查到 ${Object.keys(chapters).length} 章, 听到直接覆盖 ${tdMatchedChapters} 章${REMOTE ? "，讲道取自线上听到目录" : ""}, 已同步安卓 / iOS 自带索引)${prevSerialized === serialized ? "，内容无变化" : "，内容有更新"}`,
);
