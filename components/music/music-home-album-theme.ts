export const MUSIC_HOME_DEFAULT_ALBUM = "安静";

export const MUSIC_HOME_ALBUM_SWATCH: Record<string, string> = {
  安静: "#8EEBFF",
  下午茶: "#F3DFC8",
  专注: "#A9C3EE",
  睡眠: "#B8D2F8",
};

export type MusicHomeAlbumIcon = "calm" | "coffee" | "work" | "sleep" | "album";

export function musicHomeAlbumIcon(album: string): MusicHomeAlbumIcon {
  if (album === "安静") return "calm";
  if (album === "下午茶") return "coffee";
  if (album === "专注" || album === "专注工作") return "work";
  if (album === "睡眠") return "sleep";
  return "album";
}

export function musicHomeAlbumCssKey(album: string): string {
  const known: Record<string, string> = {
    安静: "calm",
    下午茶: "coffee",
    专注: "work",
    专注工作: "work",
    睡眠: "sleep",
  };
  return known[album] ?? "custom";
}
