import { NextResponse } from "next/server";
import { saveGoldenVerseBackgroundFile } from "@/lib/golden-verses/background-uploads";
import { addGoldenVerseBackground } from "@/lib/golden-verses/settings-file";
import { readStudioUploadFile, studioDiskSaveDenied } from "@/lib/http/studio-upload";

/**
 * 金句页背景图 → `public/golden-verses/bg-uploads/`，追加到 `data/golden-verses-settings.json` 目录。
 * 推荐在后台「金句页背景」集中管理；本路由保留供脚本或旧入口调用。
 */
export async function POST(req: Request) {
  const denied = studioDiskSaveDenied(req);
  if (denied) return denied;
  const file = await readStudioUploadFile(req);
  if (file instanceof NextResponse) return file;

  const cwd = process.cwd();
  try {
    const saved = await saveGoldenVerseBackgroundFile(cwd, file);
    const item = { ...saved, addedAt: new Date().toISOString() };
    await addGoldenVerseBackground(cwd, item);
    return NextResponse.json({
      ok: true,
      url: saved.url,
      filename: saved.filename,
      id: saved.id,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = msg.includes("过大") || msg.includes("扩展名") ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
