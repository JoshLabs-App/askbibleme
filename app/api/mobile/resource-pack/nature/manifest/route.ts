import { NextResponse } from "next/server";
import { readNatureSettings } from "@/lib/nature/nature-settings-store";
import {
  normalizePublicAssetPath,
  resourcePackVersion,
  statPublicAssets,
} from "@/lib/resource-pack/manifest-server";

export async function GET() {
  try {
    const cwd = process.cwd();
    const settings = await readNatureSettings(cwd);
    const assets = await statPublicAssets(
      cwd,
      settings.videos.flatMap((row) =>
        [row.src, row.src1080, row.previewFrameSrc, row.thumbSrc].map((p) => normalizePublicAssetPath(p, "/nature/")),
      ),
    );
    const packVersion = resourcePackVersion("nature-v1", assets, settings);

    return NextResponse.json(
      {
        packType: "nature",
        packVersion,
        settings,
        assets,
        generatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, must-revalidate" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
