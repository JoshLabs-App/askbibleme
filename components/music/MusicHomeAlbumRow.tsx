"use client";

import { useLocale } from "@/components/i18n/LocaleProvider";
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
  const { locale } = useLocale();

  return (
    <div className="music-home-album-row" role="tablist" aria-label={locale === "en" ? "Music albums" : "音乐专辑"}>
      {albumNames.map((albumName) => {
        const selected = albumName === album;
        const icon = musicHomeAlbumIcon(albumName);
        const swatch = MUSIC_HOME_ALBUM_SWATCH[albumName];
        return (
          <button
            key={albumName}
            type="button"
            role="tab"
            aria-selected={selected}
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
              active={selected}
              color={selected && swatch ? swatch : undefined}
              className="h-6 w-6 shrink-0"
            />
            {selected ? (
              <span
                className="music-home-album-dot"
                style={swatch ? { backgroundColor: swatch } : undefined}
                aria-hidden
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
