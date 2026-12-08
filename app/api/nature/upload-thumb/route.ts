import { randomUUID } from "node:crypto";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  readStudioUploadFile,
  studioDiskSaveDenied,
  uploadExtFromName,
  writeStudioUploadFile,
} from "@/lib/http/studio-upload";

const MAX_BYTES = 3 * 1024 * 1024;

const EXT_BY_MIME = new Map<string, string>([
  ["image/jpeg", ".jpg"],
  ["image/jpg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

/** 自然页影片正方形封面 → `public/nature/thumbs/` */
export async function POST(req: Request) {
  const denied = studioDiskSaveDenied(req);
  if (denied) return denied;
  const file = await readStudioUploadFile(req, { maxBytes: MAX_BYTES });
  if (file instanceof NextResponse) return file;

  const mime = (file.type || "").toLowerCase();
  const extFromMime = EXT_BY_MIME.get(mime);
  const extFromFile = uploadExtFromName(file.name || "thumb");
  const allowedFileExt = new Set([".jpg", ".jpeg", ".png", ".webp"]);
  const ext =
    extFromMime ??
    (allowedFileExt.has(extFromFile) ? (extFromFile === ".jpeg" ? ".jpg" : extFromFile) : "");

  if (!ext) {
    return NextResponse.json(
      { error: "请上传 jpg / png / webp 图片（或由画布导出的 jpeg）。" },
      { status: 400 },
    );
  }

  const filename = `${randomUUID().replace(/-/g, "")}${ext}`;
  const thumbsDir = path.resolve(process.cwd(), "public", "nature", "thumbs");
  const failed = await writeStudioUploadFile(thumbsDir, filename, file);
  if (failed) return failed;

  return NextResponse.json({
    ok: true,
    url: `/nature/thumbs/${filename}`,
    filename,
  });
}
