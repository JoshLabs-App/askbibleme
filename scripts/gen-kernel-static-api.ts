#!/usr/bin/env node
/**
 * 构建期生成唯一纯静态内核（kernel/）所需的首屏静态载荷与无后端 API 静态 JSON：
 * 1. kernel/src/generated/bootstrap-shell.json（首屏 0ms 同步渲染，零白闪）
 * 2. public/api-static/*（替代原 Next.js /api/* 只读路由，Web 与原生离线壳同源直读）
 * 3. 同步羊皮纸底纹、读后双卡插画、勋章印鉴等轻量静态纹理至 kernel/public/，确保原生离线沙盒 0ms 渲染
 */
import fs from "node:fs";
import path from "node:path";
import { buildHomeVerseRotationByLocale } from "../lib/bible/home-verse-ref-rotation";
import { LOCAL_SUBSTITUTE_TRANSLATION_IDS } from "../lib/bible/local-substitute-translation-ids";
import { readBibleTranslationRegistry } from "../lib/bible/providers/registry";
import { readReadingPlanRegistrySync } from "../lib/bible/reading-plans/reading-plans-store";
import { readExploreFeaturedArticles } from "../lib/explore/explore-featured-articles";
import { readExploreModulesBundleSync } from "../lib/explore/explore-modules-bundle-store";
import { EMPTY_EXPLORE_MODULES_BUNDLE } from "../lib/explore/explore-modules-bundle-types";
import { loadExploreRefVerseTextsAllLocales } from "../lib/explore/explore-scripture-ref";
import { loadYearsDaysEternityEnScriptureOverrides } from "../lib/explore/load-years-days-eternity-en-scriptures";
import {
  NARROW_GATE_BOOK_ABBR_TO_ID,
  NARROW_GATE_CATEGORIES,
  NARROW_GATE_TITLES_EN,
} from "../lib/explore/narrow-gate-content";
import {
  PRAISE_WORSHIP_BOOK_ABBR_TO_ID,
  PRAISE_WORSHIP_CATEGORIES,
  PRAISE_WORSHIP_TITLES_EN,
} from "../lib/explore/praise-worship-content";
import {
  PRAYER_SCRIPTURE_BOOK_ABBR_TO_ID,
  PRAYER_SCRIPTURE_SCENARIOS,
} from "../lib/explore/prayer-scripture-content";
import { loadAllYearDayCountScriptureTexts } from "../lib/explore/year-day-count-scriptures";
import { readGoldenVersesSettings } from "../lib/golden-verses/settings-file";
import { mergeMusicCompanionTrackDisplay } from "../lib/music-companion/merge-track-display";
import { filterPublicMusicCompanionStore } from "../lib/music-companion/public-store";
import { shippedMusicCompanionStore } from "../lib/music-companion/shipped-store";
import { readMusicCompanionStore } from "../lib/music-companion/store-file";
import { pickNatureVideoPrefetchUrls } from "../lib/nature/pick-nature-video-prefetch-urls";
import { readNatureSettings } from "../lib/nature/read-nature-settings";
import { loadReadHomeVerses } from "../lib/read/read-home-verse-rotation";
import { readLegacyFiguresTimelineBookRows } from "../lib/read-legacy-figures-timeline";
import { readRelaxSettings } from "../lib/relax/read-relax-settings";
import { getResolvedBrandColors, getResolvedLogoBackground } from "../lib/site-branding";

const cwd = process.cwd();

function writeJsonIfChanged(absPath: string, data: unknown) {
  const content = `${JSON.stringify(data)}\n`;
  if (fs.existsSync(absPath)) {
    try {
      if (fs.readFileSync(absPath, "utf8") === content) return;
    } catch {
      // Fall through
    }
  }
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, content, "utf8");
}

function copyFileIfChanged(src: string, dst: string) {
  if (!fs.existsSync(src)) return;
  const srcBuf = fs.readFileSync(src);
  if (fs.existsSync(dst)) {
    const dstBuf = fs.readFileSync(dst);
    if (Buffer.compare(srcBuf, dstBuf) === 0) return;
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, srcBuf);
}

function copyDirShallow(srcDir: string, dstDir: string, filterFn?: (name: string, st: fs.Stats) => boolean) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcAbs = path.join(srcDir, entry.name);
    const dstAbs = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyDirShallow(srcAbs, dstAbs, filterFn);
    } else if (entry.isFile()) {
      const st = fs.statSync(srcAbs);
      if (filterFn && !filterFn(entry.name, st)) continue;
      copyFileIfChanged(srcAbs, dstAbs);
    }
  }
}

async function main() {
  const [
    brandColors,
    logoBackground,
    verseFallbackByLocale,
    natureSettings,
    relaxSettings,
    rawMusicStore,
    goldenSettings,
    homeVersesZhCn,
    homeVersesZhTw,
    homeVersesEn,
  ] = await Promise.all([
    getResolvedBrandColors(),
    getResolvedLogoBackground(),
    buildHomeVerseRotationByLocale(cwd),
    readNatureSettings(cwd),
    readRelaxSettings(cwd),
    readMusicCompanionStore(cwd),
    readGoldenVersesSettings(cwd, { syncDisk: false }).catch(() => ({ backgrounds: [] })),
    loadReadHomeVerses(cwd, { locale: "zh-CN", translationId: "cuv-simp" }),
    loadReadHomeVerses(cwd, { locale: "zh-TW", translationId: "cuv-trad" }),
    loadReadHomeVerses(cwd, { locale: "en", translationId: "web-en" }),
  ]);

  const readingPlanRegistry = readReadingPlanRegistrySync(cwd)?.plans ?? [];
  const translationRegistry = readBibleTranslationRegistry(cwd);
  const translationsCatalogPayload = {
    version: 1 as const,
    translations: translationRegistry.translations.map((t) => ({
      id: t.id,
      labelZh: t.labelZh,
      labelEn: t.labelEn,
      language: t.language,
      provider: t.provider,
      remoteId: t.remoteId ?? null,
      delivery: t.delivery,
      enabled: t.enabled,
      copyright: t.copyright ?? null,
      publisherUrl: t.publisherUrl ?? null,
    })),
    defaultTranslationId: translationRegistry.defaultTranslationId,
  };

  const musicStore = filterPublicMusicCompanionStore(
    mergeMusicCompanionTrackDisplay(rawMusicStore, shippedMusicCompanionStore),
  );
  const naturePrefetchUrls = pickNatureVideoPrefetchUrls(natureSettings, 5);
  const exploreModulesBundle = readExploreModulesBundleSync(cwd) ?? EMPTY_EXPLORE_MODULES_BUNDLE;
  const featuredByLocale = {
    "zh-CN": readExploreFeaturedArticles("zh-CN"),
    "zh-TW": readExploreFeaturedArticles("zh-TW"),
    en: readExploreFeaturedArticles("en"),
  };
  const legacyFiguresBookRows = readLegacyFiguresTimelineBookRows();

  const narrowCategories = NARROW_GATE_CATEGORIES.map((c, idx) => ({
    title: c.title,
    titleEn: NARROW_GATE_TITLES_EN[idx],
    refs: c.refs,
  }));
  const praiseCategories = PRAISE_WORSHIP_CATEGORIES.map((c, idx) => ({
    title: c.title,
    titleEn: PRAISE_WORSHIP_TITLES_EN[idx],
    refs: c.refs,
  }));
  const prayerCategories = PRAYER_SCRIPTURE_SCENARIOS.map((s) => ({
    title: s.title,
    titleTw: s.titleTw,
    titleEn: s.titleEn,
    refs: s.refs,
  }));

  const [
    narrowTexts,
    praiseTexts,
    prayerTexts,
    ydcZhCn,
    ydcZhTw,
    ydcEn,
    ydcEnOverrides,
  ] = await Promise.all([
    loadExploreRefVerseTextsAllLocales({
      refs: narrowCategories.flatMap((c) => c.refs),
      bookAbbrMap: NARROW_GATE_BOOK_ABBR_TO_ID,
    }),
    loadExploreRefVerseTextsAllLocales({
      refs: praiseCategories.flatMap((c) => c.refs),
      bookAbbrMap: PRAISE_WORSHIP_BOOK_ABBR_TO_ID,
    }),
    loadExploreRefVerseTextsAllLocales({
      refs: prayerCategories.flatMap((c) => c.refs),
      bookAbbrMap: PRAYER_SCRIPTURE_BOOK_ABBR_TO_ID,
    }),
    loadAllYearDayCountScriptureTexts("zh-CN"),
    loadAllYearDayCountScriptureTexts("zh-TW"),
    loadAllYearDayCountScriptureTexts("en"),
    loadYearsDaysEternityEnScriptureOverrides("en"),
  ]);

  const exploreSubpagesPayload = {
    narrowGate: { categories: narrowCategories, bookAbbrMap: NARROW_GATE_BOOK_ABBR_TO_ID, verseTextsByLocale: narrowTexts },
    praiseWorship: { categories: praiseCategories, bookAbbrMap: PRAISE_WORSHIP_BOOK_ABBR_TO_ID, verseTextsByLocale: praiseTexts },
    prayer: { categories: prayerCategories, bookAbbrMap: PRAYER_SCRIPTURE_BOOK_ABBR_TO_ID, verseTextsByLocale: prayerTexts },
    yearDayCount: {
      textsByLocale: { "zh-CN": ydcZhCn, "zh-TW": ydcZhTw, en: ydcEn },
      enOverrides: ydcEnOverrides,
    },
  };

  const bootstrapShell = {
    brandColors,
    logoBackground,
    verseFallbackByLocale,
    readingPlanRegistry,
    homeVersesByLocale: {
      "zh-CN": homeVersesZhCn,
      "zh-TW": homeVersesZhTw,
      en: homeVersesEn,
    },
    natureSettings,
    relaxSettings,
    tvTranslations: translationRegistry.translations
      .filter((t) => {
        if (t.enabled === false || !/^(zh|en)/.test(t.language)) return false;
        const dataId = LOCAL_SUBSTITUTE_TRANSLATION_IDS[t.id] ?? t.id;
        return fs.existsSync(path.join(cwd, "public", "scripture", dataId));
      })
      .map(({ id, labelZh, labelEn, language }) => ({ id, labelZh, labelEn, language })),
  };

  const exploreHomePayload = {
    exploreModulesBundle,
    featuredByLocale: {
      "zh-CN": featuredByLocale["zh-CN"].map(({ slug, title, exploreLabel }) => ({
        slug,
        title,
        exploreLabel,
        body: "",
        sections: [],
      })),
      "zh-TW": featuredByLocale["zh-TW"].map(({ slug, title, exploreLabel }) => ({
        slug,
        title,
        exploreLabel,
        body: "",
        sections: [],
      })),
      en: featuredByLocale.en.map(({ slug, title, exploreLabel }) => ({
        slug,
        title,
        exploreLabel,
        body: "",
        sections: [],
      })),
    },
  };

  // 1. Write synchronous shell bootstrap for kernel
  writeJsonIfChanged(path.join(cwd, "kernel", "src", "generated", "bootstrap-brand.json"), {
    brandColors,
    logoBackground,
  });
  writeJsonIfChanged(path.join(cwd, "kernel", "src", "generated", "bootstrap-shell.json"), bootstrapShell);
  // 曲库只有音乐页用，单独成文件，不进开场外壳代码（D-304）
  writeJsonIfChanged(path.join(cwd, "kernel", "src", "generated", "bootstrap-music.json"), { musicStore });

  // 2. Write static API payloads into public/api-static/ AND kernel/public/api-static/
  const shellTabsPath = path.join(cwd, "data", "shell-tabs.json");
  const shellTabsPayload = fs.existsSync(shellTabsPath)
    ? JSON.parse(fs.readFileSync(shellTabsPath, "utf8"))
    : { schemaVersion: 1, showLabel: false, tabs: {} };

  const apiStaticFiles: Record<string, unknown> = {
    "shell-tabs.json": shellTabsPayload,
    "music-companion.json": musicStore,
    "nature-settings.json": natureSettings,
    "nature-prefetch-srcs.json": { urls: naturePrefetchUrls },
    "bible-translations-catalog.json": translationsCatalogPayload,
    "golden-verse-backgrounds.json": { backgrounds: goldenSettings.backgrounds ?? [] },
    "explore-home.json": exploreHomePayload,
    "explore-figures.json": { legacyFiguresBookRows },
    "explore-articles.zh-CN.json": { articles: featuredByLocale["zh-CN"] },
    "explore-articles.zh-TW.json": { articles: featuredByLocale["zh-TW"] },
    "explore-articles.en.json": { articles: featuredByLocale.en },
    "explore-modules.json": exploreModulesBundle,
    "explore-subpage-narrow-gate.json": exploreSubpagesPayload.narrowGate,
    "explore-subpage-praise-worship.json": exploreSubpagesPayload.praiseWorship,
    "explore-subpage-prayer.json": exploreSubpagesPayload.prayer,
    "explore-subpage-year-day-count.json": exploreSubpagesPayload.yearDayCount,
  };

  for (const [name, payload] of Object.entries(apiStaticFiles)) {
    writeJsonIfChanged(path.join(cwd, "public", "api-static", name), payload);
    writeJsonIfChanged(path.join(cwd, "kernel", "public", "api-static", name), payload);
  }
  fs.rmSync(path.join(cwd, "public", "api-static", "explore-subpages.json"), { force: true });
  fs.rmSync(path.join(cwd, "kernel", "public", "api-static", "explore-subpages.json"), { force: true });

  // 3. Mirror lightweight visual textures & icons (< 300 KB per file) into kernel/public/ for 0ms offline native WebView rendering
  copyDirShallow(path.join(cwd, "public", "branding"), path.join(cwd, "kernel", "public", "branding"));
  copyDirShallow(path.join(cwd, "public", "images"), path.join(cwd, "kernel", "public", "images"));
  copyDirShallow(path.join(cwd, "public", "auth"), path.join(cwd, "kernel", "public", "auth"));
  fs.rmSync(path.join(cwd, "kernel", "public", "read", "post-reading"), { recursive: true, force: true });
  for (const bgName of [
    "parchment-scroll-bg.webp",
    "parchment-scroll-bg-wide.webp",
  ]) {
    copyFileIfChanged(
      path.join(cwd, "public", "read", bgName),
      path.join(cwd, "kernel", "public", "read", bgName),
    );
  }
  for (const musicImg of [
    "fish-shape.png",
    "coffee-bean-shape.png",
    "sleep-crescent-moon.png",
  ]) {
    copyFileIfChanged(
      path.join(cwd, "public", "music", musicImg),
      path.join(cwd, "kernel", "public", "music", musicImg),
    );
  }
  const kernelStillsDir = path.join(cwd, "kernel", "public", "nature", "stills");
  const activeNatureVideo =
    natureSettings.videos.find((v) => v.id.trim() === natureSettings.activeVideoId.trim()) ??
    natureSettings.videos[0];
  const defaultStillRel = activeNatureVideo?.stillSrc?.trim().replace(/^\/+/, "") ?? "";
  let keepStillFilename = "";
  if (defaultStillRel.startsWith("nature/stills/")) {
    const srcAbs = path.join(cwd, "public", defaultStillRel);
    if (fs.existsSync(srcAbs) && fs.statSync(srcAbs).size <= 300_000) {
      keepStillFilename = path.basename(defaultStillRel);
      copyFileIfChanged(srcAbs, path.join(cwd, "kernel", "public", defaultStillRel));
    }
  }
  if (fs.existsSync(kernelStillsDir)) {
    for (const name of fs.readdirSync(kernelStillsDir)) {
      if (name !== keepStillFilename) {
        fs.rmSync(path.join(kernelStillsDir, name), { force: true });
      }
    }
  }
  copyDirShallow(path.join(cwd, "public", "site"), path.join(cwd, "kernel", "public", "site"), (name, st) =>
    st.size <= 100_000 && /^sibling-/i.test(name),
  );
  copyFileIfChanged(
    path.join(cwd, "public", "endpoints.json"),
    path.join(cwd, "kernel", "public", "endpoints.json"),
  );
  copyFileIfChanged(
    path.join(cwd, "data", "youversion-language-names.json"),
    path.join(cwd, "public", "api-static", "youversion-language-names.json"),
  );

  console.log("[gen-kernel-static-api] ok: bootstrap-shell + 7 api-static endpoints + offline kernel assets synced");
}

main().catch((err) => {
  console.error("[gen-kernel-static-api] failed:", err);
  process.exit(1);
});
