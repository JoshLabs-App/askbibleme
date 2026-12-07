import type { LocalizedField } from "@/lib/i18n/localized-text";
import type { AudioTrack } from "@/lib/music-companion/types";

export const MUSIC_ALBUMS = ["安静", "下午茶", "专注", "睡眠"] as const;
type MusicAlbumLabel = (typeof MUSIC_ALBUMS)[number] | string;
export const DEFAULT_MUSIC_ALBUM: MusicAlbumLabel = "安静";

export type MusicAlbumRepeatMode = "off" | "one" | "all";

function remarkText(remark?: LocalizedField): string {
  if (!remark) return "";
  if (typeof remark === "string") return remark;
  return remark["zh-CN"] ?? remark.en ?? "";
}

/** 与 App `normalizeMusicAlbumLabel` 对齐：保留「安静」「下午茶」「专注」「睡眠」，其余回落「安静」 */
export function normalizeMusicAlbumLabel(rawAlbum: string | null | undefined): string {
  const input = (rawAlbum || "").trim();
  if (!input || input === "安静" || input === "放松") return "安静";
  if (input === "下午茶" || input === "快乐" || input === "休闲") return "下午茶";
  if (input === "专注" || input === "专注工作" || input === "工作") return "专注";
  if (input === "睡眠") return "睡眠";
  return DEFAULT_MUSIC_ALBUM;
}

/** 从曲库条目推断专辑（Web / 壳层共用） */
export function inferTrackAlbumFromCompanionTrack(track: AudioTrack): string {
  const tags = Array.isArray(track.tags) ? track.tags : [];
  for (const album of MUSIC_ALBUMS) {
    if (tags.includes(album)) return album;
  }
  if (tags.includes("放松")) return "安静";
  if (tags.includes("快乐") || tags.includes("休闲")) return "下午茶";
  if (tags.includes("专注工作") || tags.includes("工作")) return "专注";
  const remarkRaw = remarkText(track.remark);
  if (remarkRaw.includes("专注工作") || remarkRaw.includes("专注") || remarkRaw.includes("工作")) return "专注";
  for (const album of MUSIC_ALBUMS) {
    if (remarkRaw.includes(album)) return album;
  }
  return DEFAULT_MUSIC_ALBUM;
}

/** 安静 / 下午茶 / 专注 / 睡眠：统一整专辑洗牌轮播（不默认单首重复） */
export function defaultRepeatModeForAlbum(_album: string): MusicAlbumRepeatMode | null {
  return "all";
}

export function defaultMusicGainForAlbum(_album: string): number {
  return 1;
}

export function pickRandomNextTrackIndexInAlbum(
  tracks: AudioTrack[],
  currentIndex: number,
  albumLabel?: string | null,
): number {
  if (tracks.length === 0) return 0;
  const current = tracks[currentIndex];
  const albumKey = normalizeMusicAlbumLabel(albumLabel ?? (current ? inferTrackAlbumFromCompanionTrack(current) : ""));
  const sameAlbumIndices = tracks
    .map((tr, idx) => ({ tr, idx }))
    .filter(({ tr }) => normalizeMusicAlbumLabel(inferTrackAlbumFromCompanionTrack(tr)) === albumKey)
    .map(({ idx }) => idx);
  if (sameAlbumIndices.length <= 1) return currentIndex >= 0 ? currentIndex : 0;
  const currentPos = sameAlbumIndices.findIndex((idx) => idx === currentIndex);
  if (currentPos < 0) return sameAlbumIndices[0] ?? currentIndex;
  let nextPos = currentPos;
  for (let i = 0; i < 8 && nextPos === currentPos; i += 1) {
    nextPos = Math.floor(Math.random() * sameAlbumIndices.length);
  }
  if (nextPos === currentPos) {
    nextPos = (currentPos + 1) % sameAlbumIndices.length;
  }
  return sameAlbumIndices[nextPos] ?? currentIndex;
}

export function findCompanionTrackIndexBySrc(
  tracks: AudioTrack[],
  src: string,
  urlsEqual: (a: string, b: string) => boolean,
): number {
  const want = src.trim();
  if (!want) return -1;
  return tracks.findIndex((t) => urlsEqual((t.src ?? "").trim(), want));
}
