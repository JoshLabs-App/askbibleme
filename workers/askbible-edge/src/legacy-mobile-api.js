/**
 * 已上架 iOS / Android 客户端与在线译本音频代理兼容路由（纯 Web 标准，零 Node fs 依赖）：
 * 1. GET /api/read/chapter-audio?translationId=...&bookId=...&chapter=...
 * 2. GET /api/mobile/bible/youversion/catalog
 * 3. GET /api/mobile/bible/youversion/books?versionId=...
 * 4. GET /api/mobile/bible/youversion/chapter?versionId=...&bookId=...&chapter=...
 */

const YOUVERSION_API_BASE = "https://api.youversion.com/v1";
const YOUVERSION_AUDIO_BASE_URL = "https://www.bible.com/audio-bible";
const ESV_AUDIO_ENDPOINT = "https://api.esv.org/v3/passage/audio/";

const YOUVERSION_AUDIO_VERSION_IDS = {
  asv: "12",
  esv: "59",
  "ccb-zh-hans": "36",
  "ccb-zh-hant": "1392",
  "cnv-zh-hant": "40",
  "cnvs-zh-hans": "41",
  "csbs-zh-hans": "43",
  "csbt-zh-hant": "312",
  "cunp-zh-hant": "46",
  "cunp-zh-hant-god": "414",
  "cunpss-zh-hans": "48",
  "cunpss-zh-hant": "47",
  "rcuv-zh-hant": "139",
  "rcuvss-zh-hans": "140",
  niv: "111",
  nlt: "116",
  nkjv: "114",
  kjv: "1",
};

const YOUVERSION_AUDIO_ABBREVIATIONS = {
  asv: "ASV",
  esv: "ESV",
  "ccb-zh-hans": "CCB",
  "ccb-zh-hant": "CCB",
  "cnv-zh-hant": "CNV",
  "cnvs-zh-hans": "CNVS",
  "csbs-zh-hans": "CSBS",
  "csbt-zh-hant": "CSBT",
  "cunp-zh-hant": "CUNP-Shen",
  "cunp-zh-hant-god": "CUNP-Shangti",
  "cunpss-zh-hans": "CUNPSS-Shen",
  "cunpss-zh-hant": "CUNPSS-Shangti",
  "rcuv-zh-hant": "RCUV",
  "rcuvss-zh-hans": "RCUVSS",
  niv: "NIV",
  nlt: "NLT",
  nkjv: "NKJV",
  kjv: "KJV",
};

const YOUVERSION_AUDIO_LOCALES = {
  "ccb-zh-hans": "zh-CN",
  "ccb-zh-hant": "zh-TW",
  "cnv-zh-hant": "zh-TW",
  "cnvs-zh-hans": "zh-CN",
  "csbs-zh-hans": "zh-CN",
  "csbt-zh-hant": "zh-TW",
  "cunp-zh-hant": "zh-TW",
  "cunp-zh-hant-god": "zh-TW",
  "cunpss-zh-hans": "zh-CN",
  "cunpss-zh-hant": "zh-CN",
  "rcuv-zh-hant": "zh-TW",
  "rcuvss-zh-hans": "zh-CN",
};

const ESV_BOOK_NAMES = {
  GEN: "Genesis", EXO: "Exodus", LEV: "Leviticus", NUM: "Numbers", DEU: "Deuteronomy",
  JOS: "Joshua", JDG: "Judges", RUT: "Ruth", "1SA": "1 Samuel", "2SA": "2 Samuel",
  "1KI": "1 Kings", "2KI": "2 Kings", "1CH": "1 Chronicles", "2CH": "2 Chronicles",
  EZR: "Ezra", NEH: "Nehemiah", EST: "Esther", JOB: "Job", PSA: "Psalms",
  PRO: "Proverbs", ECC: "Ecclesiastes", SNG: "Song of Solomon", ISA: "Isaiah",
  JER: "Jeremiah", LAM: "Lamentations", EZK: "Ezekiel", DAN: "Daniel", HOS: "Hosea",
  JOL: "Joel", AMO: "Amos", OBA: "Obadiah", JON: "Jonah", MIC: "Micah",
  NAM: "Nahum", HAB: "Habakkuk", ZEP: "Zephaniah", HAG: "Haggai", ZEC: "Zechariah",
  MAL: "Malachi", MAT: "Matthew", MRK: "Mark", LUK: "Luke", JHN: "John",
  ACT: "Acts", ROM: "Romans", "1CO": "1 Corinthians", "2CO": "2 Corinthians",
  GAL: "Galatians", EPH: "Ephesians", PHP: "Philippians", COL: "Colossians",
  "1TH": "1 Thessalonians", "2TH": "2 Thessalonians", "1TI": "1 Timothy",
  "2TI": "2 Timothy", TIT: "Titus", PHM: "Philemon", HEB: "Hebrews",
  JAS: "James", "1PE": "1 Peter", "2PE": "2 Peter", "1JN": "1 John",
  "2JN": "2 John", "3JN": "3 John", JUD: "Jude", REV: "Revelation",
};

/** 和合本公版译本数字 versionId 直接读 ASSETS 内置分片（48=简体神版，47/46=繁体神版） */
const LOCAL_SUBSTITUTE_BY_VERSION_ID = {
  "48": "cuv-simp",
  "47": "cuv-trad",
  "46": "cuv-trad",
};

const YOUVERSION_LICENSED_VERSION_IDS = new Set([
  "1588", "12", "3034", "42", "1932", "2163", "2660", "100", "2692",
  "110", "111", "113", "3427", "130", "206", "1209", "1207",
  "36", "43", "3354", "1392", "312",
]);

const resolvedAudioCache = new Map();
const catalogCache = { at: 0, payload: null };
const booksCache = new Map();
const chapterCache = new Map();
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

function getSecret(env, name) {
  const fromEnv = env && typeof env[name] === "string" ? env[name].trim() : "";
  if (fromEnv) return fromEnv;
  const fromProc =
    typeof globalThis.process !== "undefined" && globalThis.process?.env?.[name]
      ? String(globalThis.process.env[name]).trim()
      : "";
  return fromProc;
}

function jsonOut(payload, status = 200, cacheControl = "no-store") {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
      "Access-Control-Allow-Origin": "*",
    },
  });
}

function extractYouVersionAudioMp3Url(html) {
  const raw = String(html || "")
    .replace(/\\\//g, "/")
    .replace(/\\"/g, '"');
  const m1 = raw.match(
    /"format_mp3_32k"\s*:\s*"((?:https?:)?\/\/(?:audio-bible-cdn|api-cdn)\.youversionapi\.com\/[^"]+?\.mp3(?:\?[^"]*)?)"/i,
  );
  const src =
    m1?.[1] ??
    raw.match(
      /"contentUrl"\s*:\s*"((?:https?:)?\/\/(?:audio-bible-cdn|api-cdn)\.youversionapi\.com\/[^"]+?\.mp3(?:\?[^"]*)?)"/i,
    )?.[1];
  if (!src) return null;
  return src.startsWith("//") ? `https:${src}` : src;
}

async function resolveEsvDirectUrl(env, bookId, chapter) {
  const key = getSecret(env, "ESV_API_KEY");
  const bookName = ESV_BOOK_NAMES[bookId];
  if (!key || !bookName) return null;
  const q = `${bookName} ${chapter}`;
  try {
    const res = await fetch(`${ESV_AUDIO_ENDPOINT}?q=${encodeURIComponent(q)}`, {
      headers: { Authorization: `Token ${key}` },
      redirect: "manual",
    });
    const loc = (res.headers.get("location") || "").trim();
    return loc.startsWith("https://") ? loc : null;
  } catch {
    return null;
  }
}

async function resolveYouVersionAudioDirectUrl(translationId, bookId, chapter) {
  const cacheKey = `${translationId}:${bookId}:${chapter}`;
  const hit = resolvedAudioCache.get(cacheKey);
  if (hit) return hit;

  const versionId = YOUVERSION_AUDIO_VERSION_IDS[translationId];
  const abbr = YOUVERSION_AUDIO_ABBREVIATIONS[translationId];
  if (!versionId || !abbr) return null;

  const fallback = `${YOUVERSION_AUDIO_BASE_URL}/${versionId}/${bookId}.${chapter}.${abbr}`;
  const locale = YOUVERSION_AUDIO_LOCALES[translationId];
  const urls = locale
    ? [fallback.replace("https://www.bible.com/", `https://www.bible.com/${locale}/`), fallback]
    : [fallback];

  for (const pageUrl of urls) {
    try {
      const res = await fetch(pageUrl, {
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "User-Agent": "Mozilla/5.0",
        },
      });
      if (!res.ok) continue;
      const html = await res.text();
      const src = extractYouVersionAudioMp3Url(html);
      if (src) {
        resolvedAudioCache.set(cacheKey, src);
        return src;
      }
    } catch {
      // Try next URL
    }
  }
  return null;
}

export async function handleChapterAudioRequest(url, env) {
  const translationId = (url.searchParams.get("translationId") || "").trim().toLowerCase();
  const bookId = (url.searchParams.get("bookId") || "").trim().toUpperCase();
  const chapter = Number(url.searchParams.get("chapter"));

  const isEsv = translationId === "esv";
  const hasYv = Boolean(YOUVERSION_AUDIO_VERSION_IDS[translationId]);
  if (
    (!isEsv && !hasYv) ||
    !/^[A-Z0-9]{2,8}$/.test(bookId) ||
    !Number.isInteger(chapter) ||
    chapter < 1 ||
    chapter > 176
  ) {
    return jsonOut({ error: "invalid_chapter_audio_request" }, 400);
  }

  const src = isEsv
    ? await resolveEsvDirectUrl(env, bookId, chapter)
    : await resolveYouVersionAudioDirectUrl(translationId, bookId, chapter);

  if (!src) {
    return jsonOut({ error: "chapter_audio_unavailable" }, 404);
  }
  return jsonOut({ src }, 200, "public, max-age=3600, stale-while-revalidate=86400");
}

async function loadLanguageNamesMap(env, origin) {
  if (!env?.ASSETS || typeof env.ASSETS.fetch !== "function") return {};
  try {
    const res = await env.ASSETS.fetch(new Request(`${origin}/api-static/youversion-language-names.json`));
    if (!res.ok) return {};
    const doc = await res.json();
    return doc?.names && typeof doc.names === "object" ? doc.names : {};
  } catch {
    return {};
  }
}

export async function handleYouVersionCatalogRequest(url, env) {
  const key = getSecret(env, "YVP_APP_KEY");
  if (!key) {
    return jsonOut({ ok: false, error: "youversion_not_configured", translations: [] }, 503);
  }
  if (catalogCache.payload && Date.now() - catalogCache.at < SIX_HOURS_MS) {
    return jsonOut(catalogCache.payload, 200, "public, s-maxage=21600, stale-while-revalidate=86400");
  }

  try {
    const languageNames = await loadLanguageNamesMap(env, url.origin);
    const translations = [];
    let nextPageToken = "";
    for (let page = 0; page < 100; page += 1) {
      const params = new URLSearchParams();
      params.append("language_ranges[]", "*");
      if (nextPageToken) params.set("page_token", nextPageToken);
      const res = await fetch(`${YOUVERSION_API_BASE}/bibles?${params.toString()}`, {
        headers: { "X-YVP-App-Key": key, Accept: "application/json" },
      });
      if (!res.ok) {
        if (catalogCache.payload) return jsonOut(catalogCache.payload, 200, "public, s-maxage=600");
        return jsonOut({ ok: false, error: `youversion_http_${res.status}`, translations: [] }, 502);
      }
      const body = await res.json();
      for (const item of body?.data || []) {
        const language = item?.language || {};
        const code = String(language.iso_639_1 ?? language.code ?? item.language_tag ?? "und");
        const directName = languageNames[code] || languageNames[code.split("-")[0]];
        translations.push({
          id: String(item.id ?? ""),
          labelZh: String(item.localized_title ?? item.title ?? item.name ?? item.abbreviation ?? ""),
          labelEn: String(item.title ?? item.name ?? item.abbreviation ?? ""),
          language: code,
          languageName: directName?.zh ?? code,
          languageNameZh: directName?.zh ?? code,
          languageNameEn: directName?.en ?? code,
          abbreviation: String(item.abbreviation ?? item.localized_abbreviation ?? ""),
          provider: "youversion",
          remoteId: String(item.id ?? ""),
          enabled: true,
          copyright: typeof item.copyright === "string" ? item.copyright : null,
          deepLink: String(item.youversion_deep_link ?? ""),
        });
      }
      nextPageToken = String(body?.next_page_token ?? "");
      if (!nextPageToken) break;
    }
    const filtered = translations.filter((t) => t.id && t.language && t.language !== "und");
    const payload = { ok: true, translations: filtered };
    catalogCache.at = Date.now();
    catalogCache.payload = payload;
    return jsonOut(payload, 200, "public, s-maxage=21600, stale-while-revalidate=86400");
  } catch {
    if (catalogCache.payload) return jsonOut(catalogCache.payload, 200, "public, s-maxage=600");
    return jsonOut({ ok: false, error: "youversion_request_failed", translations: [] }, 502);
  }
}

export async function handleYouVersionBooksRequest(url, env) {
  const key = getSecret(env, "YVP_APP_KEY");
  if (!key) {
    return jsonOut({ ok: false, error: "youversion_not_configured", books: [] }, 503);
  }
  const versionId = (url.searchParams.get("versionId") || "").trim();
  if (!/^\d{1,7}$/.test(versionId)) {
    return jsonOut({ ok: false, error: "invalid_version_id", books: [] }, 400);
  }
  const hit = booksCache.get(versionId);
  if (hit && Date.now() - hit.at < SIX_HOURS_MS) {
    return jsonOut(hit.payload, 200, "public, s-maxage=21600, stale-while-revalidate=86400");
  }

  try {
    const res = await fetch(`${YOUVERSION_API_BASE}/bibles/${versionId}/books`, {
      headers: { "X-YVP-App-Key": key, Accept: "application/json" },
    });
    if (!res.ok) {
      if (hit) return jsonOut(hit.payload, 200, "public, s-maxage=600");
      return jsonOut({ ok: false, error: `youversion_http_${res.status}`, books: [] }, 502);
    }
    const body = await res.json();
    const books = (body?.data || [])
      .map((b) => ({
        id: String(b.id ?? "").trim().toUpperCase(),
        title: String(b.title ?? b.full_title ?? "").trim(),
        abbreviation: String(b.abbreviation ?? "").trim(),
        chapters: Array.isArray(b.chapters) ? b.chapters.length : 0,
      }))
      .filter((b) => b.id && b.title);
    if (!books.length) return jsonOut({ ok: false, error: "books_unavailable", books: [] }, 404);
    const payload = { ok: true, versionId, books };
    booksCache.set(versionId, { at: Date.now(), payload });
    return jsonOut(payload, 200, "public, s-maxage=21600, stale-while-revalidate=86400");
  } catch {
    if (hit) return jsonOut(hit.payload, 200, "public, s-maxage=600");
    return jsonOut({ ok: false, error: "youversion_request_failed", books: [] }, 502);
  }
}

function stripSimpleHtml(raw) {
  return String(raw || "")
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|div|section|article|header|footer|h[1-6]|li|tr|table)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractYvText(raw, depth = 0) {
  if (depth > 3 || raw == null) return null;
  if (typeof raw === "string" && raw.trim()) return stripSimpleHtml(raw);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const hit = extractYvText(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof raw !== "object") return null;
  for (const k of ["content", "text", "passage", "body"]) {
    const hit = extractYvText(raw[k], depth + 1);
    if (hit) return hit;
  }
  return null;
}

export async function handleYouVersionChapterRequest(url, env, loadStaticChapter) {
  const versionId = (url.searchParams.get("versionId") || "").trim();
  const bookId = (url.searchParams.get("bookId") || "").trim().toUpperCase();
  const chapter = Number(url.searchParams.get("chapter"));
  if (!versionId || !/^[A-Z0-9]{2,8}$/.test(bookId) || !Number.isInteger(chapter) || chapter < 1) {
    return jsonOut({ ok: false, error: "invalid_params" }, 400);
  }

  // 1. 和合本数字 versionId 优先走静态内置分片（零延迟）
  const localSub = LOCAL_SUBSTITUTE_BY_VERSION_ID[versionId];
  if (localSub && typeof loadStaticChapter === "function") {
    const localRows = await loadStaticChapter(localSub, bookId, chapter);
    if (Array.isArray(localRows) && localRows.length > 0) {
      return jsonOut(
        { ok: true, verses: localRows.map((v) => ({ verse: v.verse, text: v.text })) },
        200,
        "public, max-age=3600",
      );
    }
  }

  const cKey = `${versionId}:${bookId}:${chapter}`;
  const cHit = chapterCache.get(cKey);
  if (cHit && Date.now() - cHit.at < SIX_HOURS_MS) {
    return jsonOut({ ok: true, verses: cHit.rows }, 200, "public, max-age=3600");
  }

  // 2. 官方授权 API
  const appKey = getSecret(env, "YVP_APP_KEY");
  if (appKey && YOUVERSION_LICENSED_VERSION_IDS.has(versionId)) {
    try {
      const listUrl = `${YOUVERSION_API_BASE}/bibles/${encodeURIComponent(versionId)}/books/${encodeURIComponent(bookId)}/chapters/${chapter}/verses`;
      const listRes = await fetch(listUrl, {
        headers: { "X-YVP-App-Key": appKey, Accept: "application/json" },
      });
      if (listRes.ok) {
        const listJson = await listRes.json();
        const targets = (listJson?.data || []).map((r, idx) => ({
          verse: Number(String(r.title || r.id || "").trim()) || idx + 1,
          passageId: String(r.passage_id || `${bookId}.${chapter}.${idx + 1}`).trim(),
        }));
        const texts = new Array(targets.length).fill(null);
        let cursor = 0;
        const worker = async () => {
          for (;;) {
            const i = cursor++;
            if (i >= targets.length) return;
            const pUrl = `${YOUVERSION_API_BASE}/bibles/${encodeURIComponent(versionId)}/passages/${encodeURIComponent(targets[i].passageId)}`;
            const pRes = await fetch(pUrl, {
              headers: { "X-YVP-App-Key": appKey, Accept: "application/json" },
            }).catch(() => null);
            if (pRes?.ok) {
              const pJson = await pRes.json().catch(() => null);
              texts[i] = extractYvText(pJson?.data ?? pJson);
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(10, targets.length) }, worker));
        const rows = [];
        for (let i = 0; i < targets.length; i += 1) {
          if (texts[i]) rows.push({ verse: targets[i].verse, text: texts[i] });
        }
        if (rows.length > 0) {
          chapterCache.set(cKey, { at: Date.now(), rows });
          return jsonOut({ ok: true, verses: rows }, 200, "public, max-age=3600");
        }
      }
    } catch {
      // Fall through
    }
  }

  return jsonOut({ ok: false, error: "chapter_not_found" }, 404);
}
