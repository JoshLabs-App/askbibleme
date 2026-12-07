export const MUSIC_HOME_DEFAULT_ALBUM = "安静";

export const MUSIC_HOME_ALBUM_SWATCH: Record<string, string> = {
  安静: "#10C0DF",
  下午茶: "#f0ddca",
};

export type MusicHomeAlbumIcon = "calm" | "coffee" | "album";

export function musicHomeAlbumIcon(album: string): MusicHomeAlbumIcon {
  if (album === "安静") return "calm";
  if (album === "下午茶") return "coffee";
  return "album";
}

export function musicHomeAlbumCssKey(album: string): string {
  const known: Record<string, string> = {
    安静: "calm",
    下午茶: "coffee",
  };
  return known[album] ?? "custom";
}
