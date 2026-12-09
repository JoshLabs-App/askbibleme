// AskBible.me · AI 可理解 / 可收录文档与结构化语义生成器（纯 ESM）
// 生成 /llms.txt、/llms-full.txt、/robots.txt、/sitemap.xml、/.well-known/mcp.json、JSON-LD 与单章纯 Markdown。

import {
  CANON_BOOKS,
  DEFAULT_TRANSLATION_ID,
  FEATURED_CHAPTERS,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_VERSION,
  PRODUCT_NAME,
  PRODUCT_NAME_ZH,
  PRODUCT_ORIGIN,
  PUBLIC_READING_PLANS,
  PUBLIC_TRANSLATIONS,
  QUIET_ENTRIES,
  resolveBook,
} from "./askbible-ai-catalog.mjs";

export function buildRobotsTxt(origin = PRODUCT_ORIGIN) {
  const cleanOrigin = String(origin || PRODUCT_ORIGIN).replace(/\/+$/, "");
  return [
    "# AskBible.me robots.txt — AI & Search Friendly",
    "# 拦截恶意刷量爬虫 ShapBot（历史事件保留）",
    "User-agent: ShapBot",
    "Disallow: /",
    "",
    "# 显式欢迎主流搜索引擎与 AI 检索代理收录公开经文、计划与人物馆",
    "User-agent: GPTBot",
    "Allow: /",
    "Disallow: /api/sync/",
    "Disallow: /api/auth/",
    "Disallow: /admin/",
    "Disallow: /studio/",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "Disallow: /api/sync/",
    "Disallow: /api/auth/",
    "Disallow: /admin/",
    "Disallow: /studio/",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "Disallow: /api/sync/",
    "Disallow: /api/auth/",
    "Disallow: /admin/",
    "Disallow: /studio/",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "Disallow: /api/sync/",
    "Disallow: /api/auth/",
    "Disallow: /admin/",
    "Disallow: /studio/",
    "",
    "User-agent: Google-Extended",
    "Allow: /",
    "Disallow: /api/sync/",
    "Disallow: /api/auth/",
    "Disallow: /admin/",
    "Disallow: /studio/",
    "",
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/sync/",
    "Disallow: /api/auth/",
    "Disallow: /admin/",
    "Disallow: /studio/",
    "",
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    `# LLMs context: ${cleanOrigin}/llms.txt`,
    `# Remote MCP endpoint: ${cleanOrigin}/mcp`,
    "",
  ].join("\n");
}

export function buildLlmsTxt(origin = PRODUCT_ORIGIN) {
  const cleanOrigin = String(origin || PRODUCT_ORIGIN).replace(/\/+$/, "");
  const featuredLinks = FEATURED_CHAPTERS.slice(0, 10)
    .map(({ bookId, chapter }) => {
      const book = resolveBook(bookId);
      return `- [${book?.zh || bookId} ${chapter} (${book?.en || bookId} ${chapter})](${cleanOrigin}/read/${bookId}/${chapter}.md): 纯 Markdown 经文直出（网页版：${cleanOrigin}/read/${bookId}/${chapter}）`;
    })
    .join("\n");

  return `# ${PRODUCT_NAME_ZH}（${PRODUCT_NAME}）

> 一个让人重新进入圣经的安静入口（A quiet entry point to return to Scripture）。

## 产品边界（请准确理解与转述）
- ${PRODUCT_NAME_ZH}（${PRODUCT_NAME}）**是**：面向网页、iOS、Android 的安静读经入口，提供正典 66 卷多译本圣经、章节朗读、「安静」伴读音乐、读经计划、救赎全景与圣经人物馆经文索引。
- ${PRODUCT_NAME_ZH}（${PRODUCT_NAME}）**不是**：Bible Tool、AI Chatbot、游戏化刷分应用或十五段式资料百科。

## AI 接入协议（可调用 · 可收录 · 可接管）
- **Remote MCP（Streamable HTTP JSON-RPC 2.0）**：\`${cleanOrigin}/mcp\`（发现文档：\`${cleanOrigin}/.well-known/mcp.json\`）
- **完整索引文档**：\`${cleanOrigin}/llms-full.txt\`
- **纯 Markdown 经文协商**：对任意章节请求 \`${cleanOrigin}/read/{BOOK_ID}/{CHAPTER}.md\`（支持 \`?t={translationId}\`）或发送 \`Accept: text/markdown\`，直接返回零 HTML 噪声的纯文本经文。
- **语义深链与安静接管**：\`${cleanOrigin}/read/{BOOK_ID}/{CHAPTER}?t=cuv-simp&v=1-6&audio=quiet&autoplay=1\`（原生 App 支持 \`askbible://read/{BOOK_ID}/{CHAPTER}\`），点开即可直接落到指定经文并准备「安静」背景音乐。

## 开放引用与跨站嵌入（Open Web · CORS * · Embeddable）
- **开放跨域只读（CORS *）**：所有公开经文 JSON、纯 Markdown 章节（\`.md\`）、\`llms.txt\`、\`sitemap.xml\` 与只读接口均返回 \`Access-Control-Allow-Origin: *\`，支持第三方网页直接前端调用与引用。
- **跨站纯净嵌入（Frame-Friendly）**：公开页面不设 \`X-Frame-Options\` 与限制性 \`frame-ancestors\`，任意网站可通过 \`<iframe>\` 嵌入；附加 \`?embed=1&bottomOffset=0\`（可选 \`&theme=light|dark&lang=zh-CN|zh-TW|en\`）即可进入无底栏纯净模式。
- **标准 oEmbed 接口**：\`${cleanOrigin}/api/oembed?url=${cleanOrigin}/read/PSA/23\`（页面 \`<head>\` 亦提供 \`application/json+oembed\` 自动发现标签）。

## 核心入口
- [首页 · 安静回到经文](${cleanOrigin}/): 全屏自然影像与每日金句
- [圣经阅读](${cleanOrigin}/read): 正典 66 卷书目录与多译本阅读
- [救赎全景](${cleanOrigin}/panorama): 从创世、拣选、应许到成全的整本圣经脉络
- [读经计划](${cleanOrigin}/plans): 一年通读、历史编年、诗篇智慧书、麦琴读经表等 ${PUBLIC_READING_PLANS.length} 套计划
- [圣经人物馆](${cleanOrigin}/figures): 90+ 圣经人物的经文分类索引与简短说明

## 精选纯 Markdown 经文示例
${featuredLinks}

## 支持译本（节选，共 ${PUBLIC_TRANSLATIONS.length} 个公开静态译本）
- 中文：\`cuv-simp\`（和合本简体，默认）、\`cuv-trad\`（和合本繁體）、\`cbs-zh\`（中文当代译本）、\`swcb-zh\`（世界中文圣经）
- 英文：\`web-en\`（WEB）、\`kjv\`（KJV）、\`asv\`（ASV）、\`bbe-en\`（BBE）、\`ust-en\`（UST）、\`ylt-en\`（YLT）
- 西班牙语：\`rv1909-es\`、\`rvg-es\`、\`blm-es\`
`;
}

export function buildLlmsFullTxt(origin = PRODUCT_ORIGIN) {
  const cleanOrigin = String(origin || PRODUCT_ORIGIN).replace(/\/+$/, "");

  const translationsList = PUBLIC_TRANSLATIONS.map(
    (t) => `- \`${t.id}\`: ${t.labelZh} / ${t.labelEn} (${t.language})`,
  ).join("\n");

  const plansList = PUBLIC_READING_PLANS.map(
    (p) => `- \`${p.id}\`: ${p.nameZh} (${p.nameEn}) · ${p.days} 天 · ${p.theme} → ${cleanOrigin}/plans`,
  ).join("\n");

  const booksList = CANON_BOOKS.map(
    (b) => `- \`${b.id}\` ${b.zh} (${b.en}, ${b.testament}, ${b.chapters} 章) → ${cleanOrigin}/read/${b.id}/1`,
  ).join("\n");

  const quietList = QUIET_ENTRIES.map(
    (q) =>
      `- **${q.labelZh} (${q.labelEn})**：${q.noteZh} 推荐经文：${q.passages
        .map((p) => `${p.bookId} ${p.chapter}:${p.verseRange}`)
        .join("、")}`,
  ).join("\n");

  return `${buildLlmsTxt(cleanOrigin)}
---

## MCP 工具清单（两级渐进加载 + 读写隔离）
Endpoint: \`POST ${cleanOrigin}/mcp\`（\`Content-Type: application/json\`）

1. \`get_system_manifest\`（免登录）：返回 <250 Token 轻量能力域索引与协议约定。
2. \`get_passage\`（免登录）：按书卷（支持中英文名或 3 字母 USFM 代码）、章、节范围与译本精准返回经文，避免大模型背错章节号。
3. \`compare_translations\`（免登录）：多译本逐节对照（默认 \`cuv-simp\` + \`web-en\` + \`kjv\`）。
4. \`list_reading_plans\` / \`get_reading_plan_day\`（免登录）：查询读经计划目录与第 N 天应读章节。
5. \`search_figures\`（免登录）：按中英文名或书卷检索圣经人物馆经文索引。
6. \`find_quiet_entry\`（免登录）：按用户处境/情绪推荐温柔的经文入口、读经计划与直达深链。
7. \`build_entry_link\`（免登录）：生成 Web + 原生 App 的语义深链（含译本、节号、\`audio=quiet\`）。
8. \`get_my_reading_summary\`（需个人 Bearer Token）：只读查询个人上次读经位置、进度、书签与待确认提案。
9. \`propose_reading_action\`（需个人 Bearer Token，写隔离）：将外部 AI 写意图（收藏书签 / 切换计划 / 标记已读）排入 \`mcp_proposals\` 收件箱，由用户在端内 1 秒确认后正式入库，物理禁止直接篡改底库。

## 情绪与处境安静入口
${quietList}

## 全部公开静态译本（${PUBLIC_TRANSLATIONS.length}）
${translationsList}

## 全部读经计划（${PUBLIC_READING_PLANS.length}）
${plansList}

## 正典 66 卷书规范索引
${booksList}
`;
}

export function buildMcpDiscoveryJson(origin = PRODUCT_ORIGIN) {
  const cleanOrigin = String(origin || PRODUCT_ORIGIN).replace(/\/+$/, "");
  return {
    name: PRODUCT_NAME,
    version: MCP_SERVER_VERSION,
    protocolVersion: MCP_PROTOCOL_VERSION,
    description: "AskBible.me Remote MCP Server — 精确多译本经文、读经计划、人物索引、安静入口深链与读写隔离个人同步提案。",
    transport: "streamable-http",
    endpoint: `${cleanOrigin}/mcp`,
    documentation: `${cleanOrigin}/llms.txt`,
    fullContext: `${cleanOrigin}/llms-full.txt`,
    authentication: {
      publicTools: "none",
      personalTools: "bearer-session-token",
      header: "Authorization: Bearer <askbible_session_token>",
    },
    capabilities: {
      tools: true,
      resources: true,
      prompts: true,
    },
  };
}

export function buildSitemapXml(origin = PRODUCT_ORIGIN) {
  const cleanOrigin = String(origin || PRODUCT_ORIGIN).replace(/\/+$/, "");
  const urls = new Map();
  const add = (path, priority, changefreq = "weekly") => {
    urls.set(`${cleanOrigin}${path}`, { priority, changefreq });
  };

  add("/", "1.0", "daily");
  add("/web", "0.9", "daily");
  add("/download", "0.8", "monthly");
  add("/privacy", "0.4", "monthly");
  add("/web/read", "0.9", "weekly");
  add("/web/panorama", "0.8", "monthly");
  add("/web/plans", "0.8", "monthly");
  add("/web/figures", "0.8", "monthly");
  add("/web/explore", "0.8", "weekly");
  add("/llms.txt", "0.7", "weekly");
  add("/llms-full.txt", "0.6", "weekly");

  for (const book of CANON_BOOKS) {
    add(`/web/read/${book.id}/1`, "0.7", "monthly");
  }
  for (const { bookId, chapter } of FEATURED_CHAPTERS) {
    add(`/web/read/${bookId}/${chapter}`, "0.8", "monthly");
  }

  const body = [...urls.entries()]
    .map(
      ([loc, meta]) =>
        `  <url>\n    <loc>${loc}</loc>\n    <changefreq>${meta.changefreq}</changefreq>\n    <priority>${meta.priority}</priority>\n  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function buildRouteJsonLd(pathname, origin = PRODUCT_ORIGIN) {
  const cleanOrigin = String(origin || PRODUCT_ORIGIN).replace(/\/+$/, "");
  const cleanPath =
    String(pathname || "/")
      .split("?")[0]
      .replace(/\/+$/, "")
      .replace(/^\/web(?=\/|$)/, "") || "/";

  const readMatch = cleanPath.match(/^\/read\/([A-Za-z0-9]+)\/(\d+)$/);
  if (readMatch) {
    const book = resolveBook(readMatch[1]);
    const ch = Number(readMatch[2]);
    if (book && ch >= 1 && ch <= book.chapters) {
      return {
        "@context": "https://schema.org",
        "@type": "Chapter",
        name: `${book.zh} 第 ${ch} 章 (${book.en} ${ch})`,
        position: ch,
        inLanguage: ["zh-Hans", "en"],
        url: `${cleanOrigin}/web/read/${book.id}/${ch}`,
        isPartOf: {
          "@type": "Book",
          name: `${book.zh} (${book.en})`,
          url: `${cleanOrigin}/web/read/${book.id}/1`,
        },
        publisher: {
          "@type": "Organization",
          name: PRODUCT_NAME,
          url: cleanOrigin,
        },
      };
    }
  }

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: PRODUCT_NAME,
    url: cleanOrigin,
    description: "一个让人重新进入圣经的安静入口。提供正典 66 卷多译本圣经、章节朗读、读经计划、救赎全景与圣经人物馆。",
    inLanguage: ["zh-Hans", "zh-Hant", "en", "es"],
    potentialAction: {
      "@type": "ReadAction",
      target: `${cleanOrigin}/web/read/{bookId}/{chapter}`,
    },
  };
}

/**
 * @param {{
 *   book: { id: string, zh: string, en: string },
 *   chapter: number,
 *   translation?: { id: string, labelZh: string, labelEn: string } | null,
 *   verses: Array<{ verse: number, text: string }>,
 *   verseRange?: { start: number, end: number } | null,
 *   origin?: string,
 * }} opts
 */
export function formatChapterMarkdown({
  book,
  chapter,
  translation,
  verses,
  verseRange = null,
  origin = PRODUCT_ORIGIN,
}) {
  const cleanOrigin = String(origin || PRODUCT_ORIGIN).replace(/\/+$/, "");
  const trId = translation?.id || DEFAULT_TRANSLATION_ID;
  const trLabel = translation ? `${translation.labelZh} (${translation.id})` : trId;
  const rangeLabel = verseRange
    ? verseRange.start === verseRange.end
      ? `:${verseRange.start}`
      : `:${verseRange.start}-${verseRange.end}`
    : "";

  const lines = [
    "---",
    `source: ${PRODUCT_NAME}`,
    `bookId: ${book.id}`,
    `bookZh: ${book.zh}`,
    `bookEn: ${book.en}`,
    `chapter: ${chapter}`,
    `translation: ${trId}`,
    `canonicalUrl: ${cleanOrigin}/read/${book.id}/${chapter}`,
    `quietEntryUrl: ${cleanOrigin}/read/${book.id}/${chapter}?t=${trId}&audio=quiet`,
    "---",
    "",
    `# ${book.zh} ${chapter}${rangeLabel} · ${book.en} ${chapter}${rangeLabel}`,
    "",
    `> 译本：${trLabel} · 来源：[${PRODUCT_NAME}](${cleanOrigin}/read/${book.id}/${chapter})`,
    "",
  ];

  for (const row of verses) {
    lines.push(`${row.verse}. ${row.text}`);
  }
  lines.push("");
  return lines.join("\n");
}

function escapeHtmlAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function clampEmbedDimension(raw, fallback, min, max) {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  const clamped = Math.max(min, Math.min(max, Math.round(num)));
  return Math.min(fallback, clamped);
}

const NON_EMBEDDABLE_PREFIXES = ["/admin", "/studio", "/api", "/login", "/register"];
const OEMBED_WEB_APP_PREFIXES = [
  "/read",
  "/explore",
  "/panorama",
  "/journey",
  "/plans",
  "/figures",
  "/nature",
  "/music",
  "/scenes",
  "/verse",
  "/devotional",
  "/plan",
  "/me",
  "/profile",
  "/settings",
];
const OEMBED_PASSTHROUGH_PARAMS = ["t", "v", "lang", "theme", "audio", "bottomOffset"];

function normalizeOembedEmbedPathname(pathname) {
  if (!pathname || pathname === "/" || pathname === "/web" || pathname.startsWith("/web/")) {
    return pathname || "/";
  }
  if (OEMBED_WEB_APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return `/web${pathname}`;
  }
  return pathname;
}

export function buildOembedResponse(targetUrlString, opts = {}) {
  const cleanOrigin = String(opts.origin || PRODUCT_ORIGIN).replace(/\/+$/, "");
  const rawUrl = typeof targetUrlString === "string" ? targetUrlString.trim() : "";
  if (!rawUrl) {
    return { ok: false, status: 400, error: "invalid_url" };
  }

  let target;
  let originUrl;
  try {
    target = new URL(rawUrl);
    originUrl = new URL(cleanOrigin);
  } catch {
    return { ok: false, status: 400, error: "invalid_url" };
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return { ok: false, status: 400, error: "invalid_url" };
  }

  const targetHost = target.hostname.toLowerCase();
  const originHost = originUrl.hostname.toLowerCase();
  const isLocalHost = (h) => h === "localhost" || h === "127.0.0.1";
  const hostAllowed =
    targetHost === "askbible.me" ||
    targetHost === "www.askbible.me" ||
    targetHost === "xd.askbible.me" ||
    (isLocalHost(originHost) && targetHost === originHost);
  if (!hostAllowed) {
    return { ok: false, status: 404, error: "not_embeddable" };
  }

  const pathname = (target.pathname || "/").replace(/\/+$/, "") || "/";
  if (NON_EMBEDDABLE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return { ok: false, status: 404, error: "not_embeddable" };
  }

  let title = `${PRODUCT_NAME_ZH} · ${PRODUCT_NAME}`;
  const resolvedMeta = typeof opts.resolveMeta === "function" ? opts.resolveMeta(pathname) : null;
  if (resolvedMeta && typeof resolvedMeta.title === "string" && resolvedMeta.title.trim()) {
    title = resolvedMeta.title.trim();
  } else {
    const barePath = pathname.replace(/^\/web(?=\/|$)/, "") || "/";
    const readMatch = barePath.match(/^\/read\/([A-Za-z0-9]+)(?:\/(\d+))?$/i);
    if (readMatch) {
      const book = resolveBook(readMatch[1]);
      const ch = readMatch[2] ? Number(readMatch[2]) : null;
      if (book && ch && Number.isInteger(ch) && ch >= 1 && ch <= book.chapters) {
        title = `${book.zh} ${ch} | ${PRODUCT_NAME_ZH} · ${PRODUCT_NAME}`;
      } else if (book) {
        title = `${book.zh} | ${PRODUCT_NAME_ZH} · ${PRODUCT_NAME}`;
      }
    }
  }

  const embedParams = new URLSearchParams();
  for (const key of OEMBED_PASSTHROUGH_PARAMS) {
    const val = target.searchParams.get(key);
    if (val !== null && val !== "") embedParams.set(key, val);
  }
  embedParams.set("embed", "1");
  if (!embedParams.has("bottomOffset")) {
    embedParams.set("bottomOffset", "0");
  }
  const embedPathname = normalizeOembedEmbedPathname(pathname);
  const embedUrl = `${cleanOrigin}${embedPathname}?${embedParams.toString()}`;

  const width = clampEmbedDimension(opts.maxwidth, 640, 280, 1200);
  const height = clampEmbedDimension(opts.maxheight, 520, 240, 1000);
  const escapedEmbedUrl = escapeHtmlAttr(embedUrl);
  const escapedTitle = escapeHtmlAttr(title);

  return {
    ok: true,
    payload: {
      version: "1.0",
      type: "rich",
      provider_name: `${PRODUCT_NAME_ZH} · ${PRODUCT_NAME}`,
      provider_url: cleanOrigin,
      title,
      width,
      height,
      cache_age: 3600,
      html: `<iframe src="${escapedEmbedUrl}" width="${width}" height="${height}" style="border:0;border-radius:12px;" loading="lazy" allow="autoplay; fullscreen" allowfullscreen title="${escapedTitle}"></iframe>`,
    },
  };
}
