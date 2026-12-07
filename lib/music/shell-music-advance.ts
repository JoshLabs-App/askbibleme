import {
  DEFAULT_MUSIC_ALBUM,
  defaultRepeatModeForAlbum,
  findCompanionTrackIndexBySrc,
  inferTrackAlbumFromCompanionTrack,
  normalizeMusicAlbumLabel,
  type MusicAlbumRepeatMode,
} from "@/lib/music/album-playback";
import {
  advanceAlbumShuffleBag,
  retreatAlbumShuffleBag,
} from "@/lib/music/music-shuffle-bag";
import { shellPlaybackUrlsEqual } from "@/lib/music-companion/shell-playback-storage";
import type { MusicCompanionStore } from "@/lib/music-companion/types";

type ShellMusicEndedAction =
  | { kind: "loop_same"; src: string }
  | { kind: "advance"; src: string }
  | { kind: "stop" };

function resolveAlbumTracks(store: MusicCompanionStore, album: string) {
  const normalized = normalizeMusicAlbumLabel(album);
  return store.audioTracks.filter(
    (t) => Boolean(t.src?.trim()) && inferTrackAlbumFromCompanionTrack(t) === normalized,
  );
}

export function resolveShellMusicEndedAction(args: {
  store: MusicCompanionStore;
  currentSrc: string;
  repeatModeOverride?: MusicAlbumRepeatMode | null;
}): ShellMusicEndedAction {
  const cur = args.currentSrc.trim();
  if (!cur) return { kind: "stop" };

  const tracks = args.store.audioTracks.filter((t) => Boolean(t.src?.trim()));
  const idx = findCompanionTrackIndexBySrc(tracks, cur, shellPlaybackUrlsEqual);
  const track = idx >= 0 ? tracks[idx] : null;
  const album = track ? inferTrackAlbumFromCompanionTrack(track) : DEFAULT_MUSIC_ALBUM;
  const repeatMode =
    args.repeatModeOverride ?? defaultRepeatModeForAlbum(album) ?? "all";

  if (repeatMode === "one") {
    return { kind: "loop_same", src: cur };
  }

  const albumTracks = resolveAlbumTracks(args.store, album);
  if (albumTracks.length === 0) return { kind: "stop" };

  const nextId = advanceAlbumShuffleBag(
    album,
    albumTracks.map((t) => t.id),
    { wrap: repeatMode === "all" },
  );
  if (!nextId) return { kind: "stop" };
  const nextSrc = albumTracks.find((t) => t.id === nextId)?.src?.trim() ?? "";
  return nextSrc ? { kind: "advance", src: nextSrc } : { kind: "stop" };
}

export function advanceShellMusicTrackSrcInAlbum(
  store: MusicCompanionStore,
  currentUrl: string | null | undefined,
): string | null {
  const tracks = store.audioTracks.filter((t) => Boolean(t.src?.trim()));
  if (tracks.length === 0) return null;
  const cur = (currentUrl ?? "").trim();
  const idx = cur ? findCompanionTrackIndexBySrc(tracks, cur, shellPlaybackUrlsEqual) : -1;
  const album = idx >= 0 ? inferTrackAlbumFromCompanionTrack(tracks[idx]!) : DEFAULT_MUSIC_ALBUM;
  const albumTracks = resolveAlbumTracks(store, album);
  if (albumTracks.length === 0) return null;
  const nextId = advanceAlbumShuffleBag(
    album,
    albumTracks.map((t) => t.id),
    { wrap: true },
  );
  return albumTracks.find((t) => t.id === nextId)?.src?.trim() ?? null;
}

export function retreatShellMusicTrackSrcInAlbum(
  store: MusicCompanionStore,
  currentUrl: string | null | undefined,
): string | null {
  const tracks = store.audioTracks.filter((t) => Boolean(t.src?.trim()));
  if (tracks.length === 0) return null;
  const cur = (currentUrl ?? "").trim();
  const idx = cur ? findCompanionTrackIndexBySrc(tracks, cur, shellPlaybackUrlsEqual) : -1;
  const album = idx >= 0 ? inferTrackAlbumFromCompanionTrack(tracks[idx]!) : DEFAULT_MUSIC_ALBUM;
  const albumTracks = resolveAlbumTracks(store, album);
  if (albumTracks.length === 0) return null;
  const prevId = retreatAlbumShuffleBag(
    album,
    albumTracks.map((t) => t.id),
  );
  return albumTracks.find((t) => t.id === prevId)?.src?.trim() ?? null;
}
