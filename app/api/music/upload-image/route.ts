import { randomUUID } from "node:crypto";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  readStudioUploadFile,
  studioDiskSaveDenied,
  unsupportedExtResponse,
  uploadExtFromName,
  writeStudioUploadFile,
} from "@/lib/http/studio-upload";

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

/**
 * 上传背景图 → 保存到 public/music/bg-uploads/，返回同源 URL。
 */
export async function POST(req: Request) {
  const denied = studioDiskSaveDenied(req);
  if (denied) return denied;
  const file = await readStudioUploadFile(req, { maxBytes: MAX_BYTES });
  if (file instanceof NextResponse) return file;

  const ext = uploadExtFromName(file.name || "image");
  if (!ALLOWED_EXT.has(ext)) return unsupportedExtResponse(ext, ALLOWED_EXT);

  const outName = `${randomUUID().replace(/-/g, "")}${ext}`;
  const uploadsDir = path.resolve(process.cwd(), "public", "music", "bg-uploads");
  const failed = await writeStudioUploadFile(uploadsDir, outName, file);
  if (failed) return failed;

  return NextResponse.json({
    ok: true,
    url: `/music/bg-uploads/${outName}`,
    filename: outName,
  });
}
