"use client";

import type { CSSProperties } from "react";
import { IconMusicNote, MusicHomeAlbumIconGlyph } from "@/components/music/MusicHomeIcons";
import { musicHomeAlbumIcon } from "@/components/music/music-home-album-theme";
import { normalizeMusicAlbumLabel } from "@/lib/music/album-playback";

type Props = {
  album: string;
  size: number;
  color?: string;
  active?: boolean;
  preferMusicNoteForCalm?: boolean;
  className?: string;
  style?: CSSProperties;
};

export function MusicAlbumGlyph({
  album,
  size,
  color,
  active = false,
  preferMusicNoteForCalm = false,
  className = "",
  style,
}: Props) {
  const normalized = normalizeMusicAlbumLabel(album);
  const glyphStyle: CSSProperties = {
    width: size,
    height: size,
    ...(color ? { color } : {}),
    ...style,
  };

  if (preferMusicNoteForCalm && normalized === "安静") {
    return <IconMusicNote className={`shrink-0 ${className}`.trim()} style={glyphStyle} />;
  }

  return (
    <MusicHomeAlbumIconGlyph
      kind={musicHomeAlbumIcon(normalized)}
      active={active}
      className={`shrink-0 ${className}`.trim()}
      style={glyphStyle}
    />
  );
}
