#!/usr/bin/env node
/**
 * 重构 AskBible 读后两版（陪你探索 + 查找资料）全库 4,756 篇数据：
 * 1. 右卡「查找资料」（info_edition_v1 / info_edition_v1_en）：
 *    剥离与左卡重复的「神学解释 / 关键主题 / 今日默想」，保留纯粹的「本章概览 + 历史背景 + 关键画面 + 相关经文 + 经文回应」。
 * 2. 左卡中文「陪你探索」（role_356f0ffb）：
 *    从净源精修后的 `01查到` 1,189 课提取个人安静研读版（本章脉络 + 精选观察/解释/应用核心题 + 参考线索 + 全章主旨），
 *    彻底剥离小组长控场词与虚拟打样故事。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const chadaoLessonsDir = path.resolve(repoRoot, "..", "01查到", "ios", "ChaDao", "Resources", "lessons");
const publishedJsonPath = path.join(repoRoot, "data", "bible", "info-edition-v1-published.json");

const CN_BOOK_TO_CODE = {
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

function stripSectionsByHeading(markdown, patterns) {
  if (!markdown.trim()) return markdown;
  const lines = markdown.split(/\r?\n/);
  const keep = [];
  let i = 0;

  const parseHeading = (line) => {
    const m = line.match(/^(#{1,6})\s+(.*\S)\s*$/);
    if (!m) return null;
    return { level: m[1].length, text: m[2].trim() };
  };

  while (i < lines.length) {
    const h = parseHeading(lines[i] ?? "");
    if (h && h.level <= 3 && patterns.some((re) => re.test(h.text))) {
      const startLevel = h.level;
      i += 1;
      while (i < lines.length) {
        const nh = parseHeading(lines[i] ?? "");
        if (nh && nh.level <= startLevel) break;
        i += 1;
      }
      continue;
    }
    keep.push(lines[i] ?? "");
    i += 1;
  }

  return keep.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function cleanPersonalText(raw, isQuestion = false) {
  if (!raw) return "";
  let s = String(raw).trim();

  // Strip HTML bold/br tags sometimes present in ChaDao JSON
  s = s.replace(/<\/?b>/gi, "").replace(/<br\s*\/?>/gi, " ");

  // Strip leading group facilitation tags
  s = s.replace(/^[（(]开放[^）)]*[）)]\s*[：:]?\s*/u, "");
  s = s.replace(/^[（(]示例[）)]\s*[：:]?\s*/u, "");

  // Clean curriculum grading / group-leader meta remarks
  s = s.replace(/[（(][ABC]\s*级([，、\s]*[^）)]*)?[）)]/gu, "");
  s = s.replace(/是\s*[ABC]\s*级真理/gu, "是核心基要真理");
  s = s.replace(/属\s*[ABC]\s*级/gu, "");
  s = s.replace(/[，、；。]?\s*(?:多解并陈[、，]\s*)?(?:本课不定案|不在本课定案|不在组里定案|小组不必定案|小组不需定案|小组不宜定案)/gu, "，可并列参考");
  s = s.replace(/(?:理解并列|并列几种(?:主要)?(?:理解|读法))[，、]\s*(?:不定案|不在组里定案|小组不需定案)/gu, "几种主要理解可并列参考");
  s = s.replace(/[；。]\s*带领者[^\n。；]*[。]?/gu, "。");
  s = s.replace(/[；。]\s*带查(?:时|者|提醒)[^\n。；]*[。]?/gu, "。");
  s = s.replace(/[；。]\s*组里带领时[^\n。；]*[。]?/gu, "。");
  s = s.replace(/[；。]\s*讨论时[^\n。；]*[。]?/gu, "。");
  s = s.replace(/[；。]\s*小组(?:宜|应|可|不必)[^\n。；]*[。]?/gu, "。");
  s = s.replace(/[，、；]\s*可会后谈/gu, "");
  s = s.replace(/[，、；]\s*别让讨论卡在这里/gu, "");
  s = s.replace(/[，、]\s*愿意的?可以说出来/gu, "");
  s = s.replace(/可以引导组员看见[：:]?/gu, "从中可以看见：");
  s = s.replace(/引导组员看见/gu, "让我们看见");
  s = s.replace(/带查时/gu, "研读时");
  s = s.replace(/小组可以?并列[，、]\s*不必定案/gu, "不同理解可并列参考");
  s = s.replace(/小组可并列/gu, "可并列参考");
  s = s.replace(/小组里?不必定案/gu, "不必强求定论");
  s = s.replace(/小组尊重不同良心[，、]\s*不定案/gu, "在良心领受上可彼此尊重");
  s = s.replace(/不必在小组里争出定论/gu, "不必争执定论");
  s = s.replace(/本课(?:顺带|兼作回顾课[，、]\s*|也)?回看/gu, "可一并回看");

  if (isQuestion) {
    // Soften group-specific prompts in application/interpretation questions for solo quiet readers
    s = s.replace(/我们小组或教会/gu, "你或所在的教会群体");
    s = s.replace(/小组或教会/gu, "教会与日常生活");
    s = s.replace(/在小组里/gu, "在神面前");
    s = s.replace(/跟哪一位组员|向一位组员|告诉一位组员|请一位组员/gu, "向一位信任的主内同伴");
    s = s.replace(/组员/gu, "主内同伴");
    s = s.replace(/下次分享一个具体的发现[。.]?/gu, "");
    s = s.replace(/愿意说的可以说出来/gu, "可以在神面前安静定下来");
    s = s.replace(/我们（和我在其中）/gu, "你");
  }

  s = s
    .replace(/，，+/g, "，")
    .replace(/。。+/g, "。")
    .replace(/^[，、；。]\s*/u, "")
    .replace(/\s+/g, " ")
    .trim();

  return s;
}

function pickQuestions(questions, maxCount) {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  const coreQs = questions.filter((q) => q.core === true);
  if (coreQs.length >= maxCount) return coreQs.slice(0, maxCount);
  const picked = [...coreQs];
  for (const q of questions) {
    if (picked.length >= maxCount) break;
    if (!picked.includes(q)) picked.push(q);
  }
  return picked;
}

function buildPersonalGuideMarkdown(primaryH1, lesson) {
  const lines = [primaryH1];
  const rawTitle = cleanPersonalText(lesson.title || "");
  const h1Plain = primaryH1.replace(/^#\s+/, "").replace(/\s+/g, "");
  if (rawTitle && rawTitle.replace(/\s+/g, "") !== h1Plain) {
    lines.push(`## ${rawTitle}`);
  } else {
    lines.push("## 回到经文，自己看见");
  }
  lines.push("");
  lines.push("请先安静阅读本章经文。带着下面的问题回到字里行间，先自己察看与思想，再对照下方的经文线索。");
  lines.push("");

  // 1. 本章脉络
  if (Array.isArray(lesson.structure) && lesson.structure.length > 0) {
    lines.push("## 本章脉络");
    lines.push("");
    for (const seg of lesson.structure) {
      const verses = String(seg.verses || "").trim();
      const label = cleanPersonalText(seg.label || "");
      const summary = cleanPersonalText(seg.summary || "").replace(/[。.]$/, "");
      const prefix = verses && label ? `**${verses} · ${label}**` : `**${verses || label}**`;
      lines.push(`- ${prefix}：${summary}。`);
    }
    lines.push("");
  }

  const byKind = new Map();
  for (const step of lesson.flow || []) {
    const k = step.kind;
    if (!byKind.has(k)) byKind.set(k, []);
    if (Array.isArray(step.questions)) {
      byKind.get(k).push(...step.questions);
    }
  }

  // 2. 一、观察
  const obsQs = pickQuestions(byKind.get("观察") || [], 3);
  lines.push("## 一、观察：经文让我看见什么？");
  lines.push("");
  obsQs.forEach((q, idx) => {
    const qText = cleanPersonalText(q.text, true);
    const ans = cleanPersonalText(q.expectedAnswer || "");
    const basis = String(q.textualBasis || "").trim();
    lines.push(`### ${idx + 1}. ${qText}`);
    lines.push("");
    if (ans) {
      const label = basis ? `**经文线索（${basis}）**` : "**经文线索**";
      const endPunct = /[。.！!？?」』”]$/.test(ans) ? "" : "。";
      lines.push(`> ${label}：${ans}${endPunct}`);
      lines.push("");
    }
  });

  // 3. 二、解释（2 道核心解释题 + 1 道神学综合题）
  const interpQs = pickQuestions(byKind.get("解释") || [], 2);
  const theoQs = pickQuestions([...(byKind.get("神学综合") || []), ...(byKind.get("神学") || [])], 1);
  const deepQs = [...interpQs, ...theoQs];

  lines.push("## 二、解释：这些观察说明什么？");
  lines.push("");
  deepQs.forEach((q, idx) => {
    const qText = cleanPersonalText(q.text, true);
    const ans = cleanPersonalText(q.expectedAnswer || "");
    const basis = String(q.textualBasis || "").trim();
    lines.push(`### ${idx + 1}. ${qText}`);
    lines.push("");
    if (ans) {
      const label = basis ? `**参考思路（${basis}）**` : "**参考思路**";
      const endPunct = /[。.！!？?」』”]$/.test(ans) ? "" : "。";
      lines.push(`> ${label}：${ans}${endPunct}`);
      lines.push("");
    }
  });

  // 4. 三、应用（只留扎心真问题，不放虚拟第一人称打样故事，留白默想）
  const appQs = pickQuestions(byKind.get("应用") || [], 2);
  lines.push("## 三、应用：这段经文照出我什么？");
  lines.push("");
  appQs.forEach((q, idx) => {
    const qText = cleanPersonalText(q.text, true);
    if (appQs.length === 1) {
      lines.push(qText);
    } else {
      lines.push(`${idx + 1}. ${qText}`);
    }
    lines.push("");
  });

  // 5. 四、一句话总结（全章主旨收束）
  const bigIdea = cleanPersonalText(lesson.bigIdea || "");
  lines.push("## 四、一句话总结");
  lines.push("");
  lines.push(bigIdea);

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

// Load all 1,189 ChaDao lessons
const lessonFiles = fs.readdirSync(chadaoLessonsDir).filter((f) => f.endsWith(".json")).sort();
const chadaoByBookCh = new Map();
for (const file of lessonFiles) {
  const d = JSON.parse(fs.readFileSync(path.join(chadaoLessonsDir, file), "utf8"));
  const code = CN_BOOK_TO_CODE[d.passage.book];
  if (!code) throw new Error(`Unknown book name: ${d.passage.book} in ${file}`);
  const ch = Number(d.passage.start.chapter);
  chadaoByBookCh.set(`${code}:${ch}`, d);
}
if (chadaoByBookCh.size !== 1189) {
  throw new Error(`Expected 1189 ChaDao lessons, got ${chadaoByBookCh.size}`);
}

const published = JSON.parse(fs.readFileSync(publishedJsonPath, "utf8"));
const chapters = published.chapters || {};
const nowIso = new Date().toISOString();

const ZH_STRIP = [/^神学解释$/, /^关键主题$/, /^今日默想$/];
const EN_STRIP = [/^Theological\s+Insight$/i, /^Key\s+Themes$/i, /^Today['’]s\s+Reflection$/i];

let guideUpdated = 0;
let infoZhSlimmed = 0;
let infoEnSlimmed = 0;

for (const entry of Object.values(chapters)) {
  const bookId = String(entry.bookId || "").toUpperCase();
  const chapter = Number(entry.chapter);
  const roleId = entry.roleId;

  if (roleId === "info_edition_v1") {
    entry.markdown = stripSectionsByHeading(entry.markdown || "", ZH_STRIP)
      .replace(/^##\s+关键画面\s*$/gm, "## 经文画面")
      .replace("加固这种父权结构", "停留在罗马家主制的世俗权柄观念中")
      .replace("当时的父权社会中", "古代宗族社会中")
      .replace("古代父权社会中", "古代近东宗族承袭惯例中")
      .replace("父权社会的家庭结构", "古代宗族家长代表制")
      .replace("指出圣灵是基督徒得胜的秘诀。", "显明在基督里借着圣灵赐生命、不再定罪的救恩根基。")
      .replace(/\n>\s*——\s*$/u, "");
    entry.charCount = entry.markdown.length;
    entry.publishedAt = nowIso;
    infoZhSlimmed += 1;
  } else if (roleId === "info_edition_v1_en") {
    entry.markdown = stripSectionsByHeading(entry.markdown || "", EN_STRIP).replace(
      /\n>\s*(?:—|--)\s*$/u,
      "",
    );
    entry.charCount = entry.markdown.length;
    entry.publishedAt = nowIso;
    infoEnSlimmed += 1;
  } else if (roleId === "role_356f0ffb") {
    const lesson = chadaoByBookCh.get(`${bookId}:${chapter}`);
    if (!lesson) throw new Error(`Missing ChaDao lesson for ${bookId}:${chapter}`);
    const firstLine =
      (entry.markdown || "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.startsWith("# ")) || `# ${lesson.passage.book} ${chapter}章`;
    entry.markdown = buildPersonalGuideMarkdown(firstLine, lesson);
    entry.charCount = entry.markdown.length;
    entry.profileId = "chadao:claude-refined";
    entry.profileName = "ChaDao";
    entry.publishedAt = nowIso;
    guideUpdated += 1;
  }
}

published.updatedAt = nowIso;
fs.writeFileSync(publishedJsonPath, JSON.stringify(published, null, 2) + "\n", "utf8");

console.log(
  `[rebuild-post-reading-editions] OK: guideUpdated=${guideUpdated}, infoZhSlimmed=${infoZhSlimmed}, infoEnSlimmed=${infoEnSlimmed}`,
);
