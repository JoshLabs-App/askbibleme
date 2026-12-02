import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import staticTranslationsIndex from "@/data/bible/translations.json";
import type { BibleTranslationMeta, BibleTranslationsIndex } from "@/lib/bible/translations-types";

const DATA_DIR = "data/bible";
const INDEX_FILE = "translations.json";
const UPLOADS_DIR = "uploads";

function indexPath(cwd: string): string {
  return path.join(cwd, DATA_DIR, INDEX_FILE);
}

function uploadsDir(cwd: string): string {
  return path.join(cwd, DATA_DIR, UPLOADS_DIR);
}

function parseTranslationsIndexJson(raw: string): BibleTranslationsIndex {
  const j = JSON.parse(raw) as BibleTranslationsIndex;
  if (!j || typeof j !== "object" || !Array.isArray(j.translations)) {
    return { translations: [], defaultTranslationId: null };
  }
  const translations = j.translations
    .filter((t): t is BibleTranslationMeta => Boolean(t?.id))
    .map((t) => ({
      ...t,
      id: String(t.id || "").trim(),
      labelZh: String(t.labelZh || "").trim(),
      labelEn: String(t.labelEn || "").trim(),
      language: String(t.language || "").trim(),
    }))
    .filter((t) => Boolean(t.id));
  const defaultId =
    typeof j.defaultTranslationId === "string" && j.defaultTranslationId.trim()
      ? j.defaultTranslationId.trim()
      : null;
  return {
    translations,
    defaultTranslationId: defaultId && translations.some((t) => t.id === defaultId) ? defaultId : null,
  };
}

/** 同步读索引（供 RSC / 服务端同步加载经文用）。 */
export function readTranslationsIndexSync(cwd: string): BibleTranslationsIndex {
  if (cwd === process.cwd()) {
    return parseTranslationsIndexJson(JSON.stringify(staticTranslationsIndex));
  }
  const p = indexPath(cwd);
  try {
    const raw = fsSync.readFileSync(p, "utf-8");
    return parseTranslationsIndexJson(raw);
  } catch {
    return { translations: [], defaultTranslationId: null };
  }
}

export async function readTranslationsIndex(cwd: string): Promise<BibleTranslationsIndex> {
  if (cwd === process.cwd()) {
    return parseTranslationsIndexJson(JSON.stringify(staticTranslationsIndex));
  }
  const p = indexPath(cwd);
  try {
    const raw = await fs.readFile(p, "utf-8");
    return parseTranslationsIndexJson(raw);
  } catch {
    return { translations: [], defaultTranslationId: null };
  }
}


export function resolveTranslationAbsolutePath(cwd: string, id: string): string {
  const dir = uploadsDir(cwd);
  const finalPath = path.resolve(dir, `${id}.json`);
  const rel = path.relative(dir, finalPath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("非法路径。");
  }
  return finalPath;
}
