import { normalizeMusicAlbumLabel } from "@/lib/music/album-playback";

const MUSIC_ALBUM_ICON: Record<string, string> = {
  安静: "music-note-outline",
  下午茶: "coffee-outline",
  专注: "work-outline",
  睡眠: "dark-mode",
};

const COMMUNITY_ALBUM_ICONS = new Set(["安静", "下午茶"]);

const MUSIC_ALBUM_SHORT_LABEL_EN: Record<string, string> = {
  安静: "Calm",
  下午茶: "Cafe",
  专注: "Focus",
  睡眠: "Sleep",
};

export function musicAlbumIconName(album: string): string {
  return MUSIC_ALBUM_ICON[normalizeMusicAlbumLabel(album)] ?? "album";
}

export function musicAlbumIconIsCommunity(album: string): boolean {
  return COMMUNITY_ALBUM_ICONS.has(normalizeMusicAlbumLabel(album));
}

export function musicAlbumShortLabelEn(album: string): string {
  return MUSIC_ALBUM_SHORT_LABEL_EN[normalizeMusicAlbumLabel(album)] ?? album;
}
