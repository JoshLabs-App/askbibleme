import { shellPlaybackUrlsEqual } from "@/lib/music-companion/shell-playback-storage";
import { DEFAULT_MUSIC_ALBUM, inferTrackAlbumFromCompanionTrack } from "@/lib/music/album-playback";
import type { MusicCompanionStore, Scene } from "./types";


/**
 * Stable quiet-album default. A catalog refresh must not change an un-overridden song.
 * Other albums are reached through the user's selection, including a saved selection.
 */
export function getShellDefaultAudioSrc(store: MusicCompanionStore): string | null {
  const tracksWithSrc = store.audioTracks.filter((t) => t.src?.trim() && inferTrackAlbumFromCompanionTrack(t) === DEFAULT_MUSIC_ALBUM);
  if (tracksWithSrc.length === 0) return null;
  return tracksWithSrc[0].src?.trim() ?? null;
}

/**
 * 从曲库随机选一条可播 URL；多曲时尽量避开 `exceptUrl`（用于「下一首随机」）。
 */
export function pickRandomShellAudioTrackSrc(
  store: MusicCompanionStore,
  exceptUrl: string | null | undefined,
): string | null {
  const tracks = store.audioTracks.filter((t) => Boolean(t.src?.trim()));
  if (tracks.length === 0) return null;
  const ex = (exceptUrl ?? "").trim();
  if (tracks.length === 1) {
    const u = tracks[0]!.src!.trim();
    return u || null;
  }
  let pick = tracks[Math.floor(Math.random() * tracks.length)]!;
  for (let g = 0; g < 40; g++) {
    const u = (pick.src ?? "").trim();
    if (!ex || !shellPlaybackUrlsEqual(u, ex)) break;
    pick = tracks[Math.floor(Math.random() * tracks.length)]!;
  }
  return (pick.src ?? "").trim() || null;
}
