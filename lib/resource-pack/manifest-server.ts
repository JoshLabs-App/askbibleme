import { createHash } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { readPublicAssetJson } from "@/lib/read-public-asset";

/**
 * 手机资源包 manifest 接口共用部分（音乐 / 自然 / 读经音频三个 route 同源，准则 A+）。只在服务端用。
 */

export type ResourcePackAsset = {
  path: string;
  size: number;
  md5: string;
};

/** 只收 `prefix` 开头、不含 `..` 的站内路径。 */
export function normalizePublicAssetPath(raw: string | undefined, prefix: string): string | null {
  const s = String(raw ?? "").trim();
  if (!s.startsWith(prefix)) return null;
  if (s.includes("..")) return null;
  return s;
}

export async function md5ForFile(absPath: string): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const hash = createHash("md5");
    const stream = fs.createReadStream(absPath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

export function readResourcePackAssetStats(cwd: string) {
  return readPublicAssetJson<{ assets?: Record<string, ResourcePackAsset> }>("/data/resource-packs/asset-stats.json", cwd);
}

/** 按路径（去重后）读 public 下文件的大小与 md5；本机没有文件时用预先算好的 asset-stats.json。 */
export async function statPublicAssets(cwd: string, candidates: (string | null)[]): Promise<ResourcePackAsset[]> {
  const picked = Array.from(new Set(candidates.filter((p): p is string => Boolean(p))));
  const precomputed = await readResourcePackAssetStats(cwd);
  const publicRoot = path.resolve(cwd, "public");
  const assets: ResourcePackAsset[] = [];
  for (const relPath of picked) {
    const absPath = path.resolve(publicRoot, relPath.slice(1));
    const rel = path.relative(publicRoot, absPath);
    if (rel.startsWith("..") || path.isAbsolute(rel)) continue;
    try {
      const stat = await fsp.stat(absPath);
      if (!stat.isFile()) continue;
      const md5 = await md5ForFile(absPath);
      assets.push({ path: relPath, size: stat.size, md5 });
    } catch {
      const cached = precomputed?.assets?.[relPath];
      if (cached) assets.push(cached);
    }
  }
  return assets.sort((a, b) => a.path.localeCompare(b.path));
}

/** 资源包版本号：`<prefix>-<md5 前 16 位>`，由数据 JSON（可无）+ 每个文件的路径 / 大小 / md5 算出。 */
export function resourcePackVersion(prefix: string, assets: ResourcePackAsset[], data?: unknown): string {
  const hash = createHash("md5");
  if (data !== undefined) {
    hash.update(JSON.stringify(data));
    hash.update("\n---assets---\n");
  }
  for (const asset of assets) {
    hash.update(asset.path);
    hash.update("|");
    hash.update(String(asset.size));
    hash.update("|");
    hash.update(asset.md5);
    hash.update("\n");
  }
  return `${prefix}-${hash.digest("hex").slice(0, 16)}`;
}
