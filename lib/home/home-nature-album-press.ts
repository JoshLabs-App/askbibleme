import { normalizeMusicAlbumLabel } from "@/lib/music/album-playback";

type AlbumPickTrack = {
  album?: string | null;
  localReady?: boolean;
};

/** Reopening an album resumes its current song; only explicit next/selection changes songs. */
export function resolveHomeAlbumPlayIndex(
  tracks: readonly AlbumPickTrack[],
  albumName: string,
  currentIndex: number,
  isPlayable: (track: AlbumPickTrack, index: number) => boolean,
): number | null {
  const key = normalizeMusicAlbumLabel(albumName);
  const local: number[] = [];
  const playable: number[] = [];
  const any: number[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    const track = tracks[i];
    if (!track || normalizeMusicAlbumLabel(track.album) !== key) continue;
    any.push(i);
    if (!isPlayable(track, i)) continue;
    playable.push(i);
    if (track.localReady) local.push(i);
  }
  const pool = local.length > 0 ? local : playable.length > 0 ? playable : any;
  if (pool.length === 0) return null;
  if (pool.includes(currentIndex)) return currentIndex;
  return pool[0]!;
}
