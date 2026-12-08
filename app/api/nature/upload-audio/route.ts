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

const MAX_BYTES = 80 * 1024 * 1024;
const ALLOWED_EXT = new Set([
  ".mp3",
  ".wav",
  ".ogg",
  ".m4a",
  ".aac",
  ".opus",
  ".webm",
  ".flac",
]);

/** 上传自然场景环境声原文件（不转码），用于 App 场景音效选择。 */
export async function POST(req: Request) {
  const denied = studioDiskSaveDenied(req);
  if (denied) return denied;
  const file = await readStudioUploadFile(req, { maxBytes: MAX_BYTES, largeFile: true });
  if (file instanceof NextResponse) return file;

  const ext = uploadExtFromName(file.name || "audio");
  if (!ALLOWED_EXT.has(ext)) return unsupportedExtResponse(ext, ALLOWED_EXT);

  const filename = `${randomUUID().replace(/-/g, "")}${ext}`;
  const uploadsDir = path.resolve(process.cwd(), "public", "nature", "audio-uploads");
  const failed = await writeStudioUploadFile(uploadsDir, filename, file);
  if (failed) return failed;

  return NextResponse.json({
    ok: true,
    url: `/nature/audio-uploads/${filename}`,
    filename,
  });
}
