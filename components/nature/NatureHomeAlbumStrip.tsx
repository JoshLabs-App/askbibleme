"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { MusicAlbumGlyph } from "@/components/music/MusicAlbumGlyph";
import { IconSliders, IconSpeakerWave } from "@/components/music/MusicHomeIcons";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { isShellMusicOnWeb, resolveCurrentMusicAlbumWeb, startHomeAlbumPlaybackWeb } from "@/lib/home/home-nature-album-playback";
import { musicAlbumShortLabelEn } from "@/lib/music/music-album-catalog-ui";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";

const ALBUMS = ["安静", "下午茶", "专注", "睡眠"];
type Props = {
  goldenVersePlaying: boolean;
  goldenVerseAudible?: boolean;
  goldenVersePreparing?: boolean;
  onToggleGoldenVerse: () => void;
  onPauseVerseTransport?: () => void;
  onResumeVerseTransport?: () => void;
  optionsOnly?: boolean;
  onOptionsOpenChange?: (open: boolean) => void;
  /** 「境况」：打开场景 / 环境音 / 专辑 / 字号定时面板 */
  onOpenAmbience?: () => void;
  ambienceActive?: boolean;
};

/** 短按播放，长按选择专辑；选专辑保持原来的播放/暂停意图。 */
export function NatureHomeAlbumStrip({ goldenVersePlaying, goldenVersePreparing, onToggleGoldenVerse, onResumeVerseTransport, optionsOnly = false, onOptionsOpenChange, onOpenAmbience, ambienceActive = false }: Props) {
  const { locale } = useLocale();
  const router = useRouter();
  const playback = useMusicShellPlayback();
  const playing = isShellMusicOnWeb(playback);
  const currentAlbum = resolveCurrentMusicAlbumWeb(playback);
  const [selected, setSelected] = useState("安静");
  const priorAlbum = useRef(currentAlbum);
  useEffect(() => {
    if (currentAlbum && (playing || currentAlbum !== priorAlbum.current)) setSelected(currentAlbum);
    priorAlbum.current = currentAlbum;
  }, [currentAlbum, playing]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const start = useRef<{x: number; y: number} | null>(null);
  const cancel = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => { onOptionsOpenChange?.(open); }, [open, onOptionsOpenChange]);
  const text = (zh: string, en: string) => locale === "en" ? en : locale === "zh-TW" ? toZhTwText(zh) : zh;
  const choose = (album: string) => {
    setSelected(album);
    startHomeAlbumPlaybackWeb(playback, album, { duckForVerse: goldenVersePlaying, autoPlay: playing });
    if (goldenVersePlaying) onResumeVerseTransport?.();
    setOpen(false);
  };
  const options = <div className="nature-home-album-options" aria-label={text("音乐专辑", "Music albums")}>
    {ALBUMS.map(album => <button type="button" key={album} aria-pressed={selected === album} onClick={() => choose(album)}>
      <MusicAlbumGlyph album={album} size={24} active={selected === album} color={selected === album ? "var(--ab-accent-ink)" : "currentColor"} />
      <span>{text(album, musicAlbumShortLabelEn(album))}</span>
    </button>)}
  </div>;
  if (optionsOnly) return options;
  const albumLabel = text(selected, musicAlbumShortLabelEn(selected));
  // 与 iOS HomeView 同一套：单排三触点 音乐（文字是当前专辑，点文字选专辑）· 朗读 · 境况
  return <div className="nature-home-sound-controls" data-shell-swipe-nav-exclude>
    {open && <div className="nature-home-album-popup parchment-control-sheet">{options}<button type="button" onClick={() => setOpen(false)}>{text("关闭", "Close")}</button></div>}
    <div className="nature-home-album-strip">
      <div className="nature-home-album-strip__btn">
        <button type="button" className="nature-home-control-hit" aria-label={`${text("音乐", "Music")} · ${albumLabel}`} aria-pressed={playing}
          onPointerDown={e => { cancel(); held.current = false; start.current = {x:e.clientX,y:e.clientY}; timer.current = setTimeout(() => { held.current = true; setOpen(true); }, 500); }}
          onPointerMove={e => { if (start.current && Math.hypot(e.clientX-start.current.x,e.clientY-start.current.y)>12) { cancel(); held.current=true; } }}
          onPointerUp={cancel} onPointerCancel={() => { cancel(); held.current=true; }} onPointerLeave={cancel}
          onContextMenu={e => { e.preventDefault(); cancel(); held.current = true; setOpen(true); }}
          onKeyDown={e => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } }}
          onClick={() => { if (held.current) { held.current = false; return; } if (playing) playback.pausePlayback(); else startHomeAlbumPlaybackWeb(playback, selected, {duckForVerse:goldenVersePlaying}); if (goldenVersePlaying) onResumeVerseTransport?.(); }}>
          <span className={["nature-home-control-glyph", playing ? "nature-home-control-glyph--active" : ""].filter(Boolean).join(" ")}>
            <MusicAlbumGlyph album={selected} size={22} active={playing} preferMusicNoteForCalm color="currentColor" />
          </span>
        </button>
        {/* 点专辑名进音乐页（JOSHUA 2026-12-10「点这里，要进入音乐界面里」）；长按上面的图标仍可就地换专辑 */}
        <button type="button" className="nature-home-control-label nature-home-control-label--picker"
          aria-label={text("打开音乐", "Open music")} onClick={() => router.push("/music")}>
          {albumLabel}<svg viewBox="0 0 10 6" width="8" height="5" aria-hidden><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <button type="button" className="nature-home-album-strip__btn" aria-label={text("朗读", "Read aloud")} aria-pressed={goldenVersePlaying} onClick={onToggleGoldenVerse}>
        <span className={["nature-home-control-glyph", goldenVersePlaying ? "nature-home-control-glyph--active" : ""].filter(Boolean).join(" ")}>
          {goldenVersePreparing ? <span className="nature-home-verse-spinner" /> : <IconSpeakerWave solid className="h-[22px] w-[22px]" />}
        </span>
        <span className="nature-home-control-label">{text("朗读", "Read aloud")}</span>
      </button>
      <button type="button" className="nature-home-album-strip__btn" aria-label={text("境况", "Ambience")} aria-pressed={ambienceActive} onClick={onOpenAmbience}>
        <span className={["nature-home-control-glyph", ambienceActive ? "nature-home-control-glyph--active" : ""].filter(Boolean).join(" ")}>
          <IconSliders className="h-[22px] w-[22px]" />
        </span>
        <span className="nature-home-control-label">{text("境况", "Ambience")}</span>
      </button>
    </div>
  </div>;
}
