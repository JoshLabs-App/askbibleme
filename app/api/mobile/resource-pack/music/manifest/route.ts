import { NextResponse } from "next/server";
import { mergeMusicCompanionTrackDisplay } from "@/lib/music-companion/merge-track-display";
import { filterPublicMusicCompanionStore } from "@/lib/music-companion/public-store";
import { readMusicCompanionStore } from "@/lib/music-companion/store-file";
import { shippedMusicCompanionStore } from "@/lib/music-companion/shipped-store";
import {
  normalizePublicAssetPath,
  resourcePackVersion,
  statPublicAssets,
} from "@/lib/resource-pack/manifest-server";

export async function GET() {
  try {
    const cwd = process.cwd();
    const store = filterPublicMusicCompanionStore(
      mergeMusicCompanionTrackDisplay(
        await readMusicCompanionStore(cwd),
        shippedMusicCompanionStore,
      ),
    );
    const assets = await statPublicAssets(
      cwd,
      (store.audioTracks ?? []).flatMap((track) => [
        normalizePublicAssetPath(track.src, "/music/"),
        track.analysisSrc?.trim() ? normalizePublicAssetPath(track.analysisSrc, "/music/") : null,
      ]),
    );
    const packVersion = resourcePackVersion("music-v1", assets, store);

    return NextResponse.json(
      {
        packType: "music",
        packVersion,
        store,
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
