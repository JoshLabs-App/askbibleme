"use client";

import { MusicHomeAlbumIconGlyph } from "@/components/music/MusicHomeIcons";
import { MUSIC_HOME_ALBUM_SWATCH, musicHomeAlbumIcon } from "@/components/music/music-home-album-theme";

export function MusicHomeAlbumRow({
  albumNames,
  album,
  albumCounts,
  selectAlbum,
}: {
  albumNames: string[];
  album: string;
  albumCounts: Record<string, number>;
  selectAlbum: (albumName: string) => void;
}) {
  return (
    <div className="music-home-album-row">
      {albumNames.map((albumName) => {
        const selected = albumName === album;
        const icon = musicHomeAlbumIcon(albumName);
        const swatch = MUSIC_HOME_ALBUM_SWATCH[albumName];
        return (
          <button
            key={albumName}
            type="button"
            className={[
              "music-home-album-btn",
              selected ? "music-home-album-btn--active" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-pressed={selected}
            aria-label={`${albumName}（${albumCounts[albumName] ?? 0}）`}
            onClick={() => selectAlbum(albumName)}
          >
            <MusicHomeAlbumIconGlyph
              kind={icon}
              color={selected && swatch ? swatch : undefined}
              className="h-[30px] w-[30px]"
            />
          </button>
        );
      })}
    </div>
  );
}
