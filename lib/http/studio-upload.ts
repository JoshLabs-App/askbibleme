import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { isStudioDiskSaveAllowed } from "@/lib/studio-disk-save";
import { readMultipartForm, type MultipartForm } from "@/lib/http/multipart-form";

/**
 * 后台「上传文件写 public/」接口共用部分（自然视频 / 环境声 / 封面、音乐背景、金句背景同源，准则 A+）。只在服务端用。
 */

export function studioDiskSaveDenied(req: Request): NextResponse | null {
  if (isStudioDiskSaveAllowed(req)) return null;
  return NextResponse.json(
    {
      error:
        "未允许写磁盘：开发环境默认可写；生产请设置 STUDIO_ALLOW_DISK_SAVE=1、STUDIO_WRITE_SECRET，并携带 Authorization: Bearer …",
    },
    { status: 403 },
  );
}

/**
 * 读 multipart 的 `file` 字段并查大小。出错直接返回要回给前端的响应。
 * `largeFile`：大文件接口（视频 / 音频）给出更具体的 Content-Type 与解析失败提示。
 */
export async function readStudioUploadFile(
  req: Request,
  opts: { maxBytes?: number; largeFile?: boolean } = {},
): Promise<File | NextResponse> {
  let form: MultipartForm;
  if (opts.largeFile) {
    const rawCt = req.headers.get("content-type")?.trim().toLowerCase() ?? "";
    if (!rawCt.startsWith("multipart/form-data")) {
      return NextResponse.json(
        { error: "请求体须为 multipart/form-data（请选择文件后直接上传，不要手动改 Content-Type）。" },
        { status: 400 },
      );
    }
    try {
      form = await readMultipartForm(req);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return NextResponse.json(
        { error: `multipart 解析失败：${msg}。若为大文件，请确认代理层/部署平台的请求体上限已放宽。` },
        { status: 400 },
      );
    }
  } else {
    try {
      form = await readMultipartForm(req);
    } catch {
      return NextResponse.json({ error: "请求体须为 multipart/form-data。" }, { status: 400 });
    }
  }

  const file = form.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "缺少 file 字段。" }, { status: 400 });
  }
  if (opts.maxBytes != null && file.size > opts.maxBytes) {
    return NextResponse.json(
      { error: `文件过大（上限 ${Math.round(opts.maxBytes / 1024 / 1024)} MB）。` },
      { status: 400 },
    );
  }
  return file;
}

/** 小写扩展名（含点），没有则空串。 */
export function uploadExtFromName(name: string): string {
  const n = name.toLowerCase();
  const i = n.lastIndexOf(".");
  if (i < 0) return "";
  return n.slice(i);
}

export function unsupportedExtResponse(ext: string, allowed: Set<string>): NextResponse {
  return NextResponse.json(
    { error: `不支持的扩展名 ${ext || "（无）"}。允许：${[...allowed].join(" ")}` },
    { status: 400 },
  );
}

/** 把上传文件原样写进 `dir/filename`（先校验不越出目录）。失败返回错误响应，成功返回 null。 */
export async function writeStudioUploadFile(dir: string, filename: string, file: File): Promise<NextResponse | null> {
  const outPath = path.resolve(dir, filename);
  const rel = path.relative(dir, outPath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    return NextResponse.json({ error: "路径校验失败。" }, { status: 500 });
  }
  try {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(outPath, Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: `写入失败：${msg}` }, { status: 500 });
  }
  return null;
}
