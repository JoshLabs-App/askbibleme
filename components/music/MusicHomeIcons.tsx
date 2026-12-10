import type { CSSProperties } from "react";
import type { MusicHomeAlbumIcon } from "@/components/music/music-home-album-theme";

type AlbumGlyphProps = {
  kind: MusicHomeAlbumIcon;
  color?: string;
  active?: boolean;
  variant?: "icon" | "stage";
  className?: string;
  style?: CSSProperties;
};

type IconProps = {
  className?: string;
  style?: CSSProperties;
};

/**
 * 音乐与首页音频控件唯一 SF Symbols 风格单色内联矢量图标库。
 * 统一 24×24 视口、round 端点与拐点、1.75–1.85 光学线宽、100% 继承 currentColor。
 */
export function MusicHomeAlbumIconGlyph({
  kind,
  color,
  active = false,
  variant = "icon",
  className = "h-5 w-5",
  style,
}: AlbumGlyphProps) {
  const mergedStyle: CSSProperties | undefined = color ? { color, ...style } : style;

  switch (kind) {
    case "calm":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={mergedStyle}
          aria-hidden
        >
          <path
            d="M12 4.2c1.85 2.05 2.75 4.4 2.75 6.85 0 2.15-.95 4.1-2.75 5.3-1.8-1.2-2.75-3.15-2.75-5.3 0-2.45.9-4.8 2.75-6.85Z"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.22 : undefined}
            stroke="currentColor"
            strokeWidth={1.75}
          />
          <path
            d="M9.6 15.8C6.65 15.1 4.4 12.95 3.6 9.85c2.7.25 4.95 1.3 6.35 3.05"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.16 : undefined}
            stroke="currentColor"
            strokeWidth={1.75}
          />
          <path
            d="M14.4 15.8c2.95-.7 5.2-2.85 6-5.95-2.7.25-4.95 1.3-6.35 3.05"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.16 : undefined}
            stroke="currentColor"
            strokeWidth={1.75}
          />
          <path d="M5.5 19.2c2.1.7 4.25 1 6.5 1s4.4-.3 6.5-1" stroke="currentColor" strokeWidth={1.75} />
        </svg>
      );
    case "coffee":
      if (variant === "stage") {
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            style={mergedStyle}
            aria-hidden
          >
            <path
              d="M9.2 3.6c0 1.05.95 1.55.95 2.6M13.8 3.6c0 1.05.95 1.55.95 2.6"
              stroke="currentColor"
              strokeWidth={1.6}
              opacity={0.78}
            />
            <path
              d="M5 9.2h11.2v4.8a5.6 5.6 0 0 1-5.6 5.6h0A5.6 5.6 0 0 1 5 14V9.2Z"
              fill="currentColor"
              fillOpacity={0.94}
            />
            <path
              d="M16.2 10.4h1.7a2.35 2.35 0 0 1 0 4.7h-1.7"
              stroke="currentColor"
              strokeWidth={1.9}
            />
            <path d="M4.5 21h12.2" stroke="currentColor" strokeWidth={1.85} opacity={0.9} />
          </svg>
        );
      }
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={mergedStyle}
          aria-hidden
        >
          <path
            d="M9.2 4.2c0 .95.85 1.35.85 2.3M13.2 4.2c0 .95.85 1.35.85 2.3"
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M4.8 9.2h11.4v4.4a5.2 5.2 0 0 1-5.2 5.2H10a5.2 5.2 0 0 1-5.2-5.2V9.2Z"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.22 : undefined}
            stroke="currentColor"
            strokeWidth={1.75}
          />
          <path d="M16.2 10.4h1.65a2.15 2.15 0 0 1 0 4.3H16.2" stroke="currentColor" strokeWidth={1.75} />
          <path d="M4.8 20.8h11.4" stroke="currentColor" strokeWidth={1.75} />
        </svg>
      );
    case "work":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={mergedStyle}
          aria-hidden
        >
          <circle
            cx="12"
            cy="12"
            r="6.9"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.16 : undefined}
            stroke="currentColor"
            strokeWidth={1.75}
          />
          <path
            d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6"
            stroke="currentColor"
            strokeWidth={1.75}
          />
          <circle cx="12" cy="12" r="2.1" fill="currentColor" />
        </svg>
      );
    case "sleep":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={mergedStyle}
          aria-hidden
        >
          <path
            d="M19.8 14.3a7.9 7.9 0 0 1-10.1-10.1 8.15 8.15 0 1 0 10.1 10.1Z"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.24 : undefined}
            stroke="currentColor"
            strokeWidth={1.75}
          />
          <path d="M17.2 4.3v2.8M15.8 5.7h2.8" stroke="currentColor" strokeWidth={1.65} />
          <circle cx="19.6" cy="8.8" r="0.9" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={mergedStyle}
          aria-hidden
        >
          <circle
            cx="12"
            cy="12"
            r="8.2"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.16 : undefined}
            stroke="currentColor"
            strokeWidth={1.75}
          />
          <circle cx="12" cy="12" r="2.3" fill="currentColor" />
        </svg>
      );
  }
}

/** SF `music.note` 风格双连音符 */
function IconMusicNote({ className = "h-6 w-6", style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      <path d="M9.2 16.6V6.4l9.6-2.1v10.2" stroke="currentColor" strokeWidth={1.8} />
      <path d="M9.2 9.4 18.8 7.3" stroke="currentColor" strokeWidth={1.7} />
      <ellipse cx="7" cy="17.2" rx="2.6" ry="2" transform="rotate(-16 7 17.2)" fill="currentColor" />
      <ellipse cx="16.6" cy="15.2" rx="2.6" ry="2" transform="rotate(-16 16.6 15.2)" fill="currentColor" />
    </svg>
  );
}

/** SF `speaker.wave.2` 风格朗读扬声器 */
function IconSpeakerWave({
  active = false,
  solid = false,
  className = "h-6 w-6",
  style,
}: IconProps & { active?: boolean; /** 实心喇叭（对齐 iOS speaker.wave.2.fill） */ solid?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      <path
        d="M4.2 10.1a1.3 1.3 0 0 1 1.3-1.3h2.3l4.1-3.3a.85.85 0 0 1 1.4.66v11.68a.85.85 0 0 1-1.4.66L7.8 15.2H5.5a1.3 1.3 0 0 1-1.3-1.3v-3.8Z"
        fill={active || solid ? "currentColor" : "none"}
        fillOpacity={solid ? 1 : active ? 0.24 : undefined}
        stroke="currentColor"
        strokeWidth={1.75}
      />
      <path
        d="M16.2 9.2a4.3 4.3 0 0 1 0 5.6M18.9 6.8a7.6 7.6 0 0 1 0 10.4"
        stroke="currentColor"
        strokeWidth={1.75}
      />
    </svg>
  );
}

/** SF `music.note.list` 风格选曲队列图标 */
function IconMusicList({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      <path d="M4.5 7.2h8.2M4.5 12h8.2M4.5 16.8h6" stroke="currentColor" strokeWidth={1.8} />
      <path d="M16.8 16V6.6l3.4-1" stroke="currentColor" strokeWidth={1.8} />
      <ellipse cx="14.9" cy="16.5" rx="2.2" ry="1.7" transform="rotate(-16 14.9 16.5)" fill="currentColor" />
    </svg>
  );
}

/** SF `backward.end.fill` 风格上一首 */
function IconSkipPrev({ className = "h-6 w-6", style }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} style={style} aria-hidden>
      <rect x="4.6" y="5.6" width="2.2" height="12.8" rx="1.1" />
      <path d="M8.7 12c0 .52.27 1 .74 1.28l8.15 4.82a1.35 1.35 0 0 0 2.04-1.16V7.06a1.35 1.35 0 0 0-2.04-1.16l-8.15 4.82A1.48 1.48 0 0 0 8.7 12Z" />
    </svg>
  );
}

/** SF `forward.end.fill` 风格下一首 */
function IconSkipNext({ className = "h-6 w-6", style }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} style={style} aria-hidden>
      <path d="M15.3 12c0 .52-.27 1-.74 1.28L6.41 18.1a1.35 1.35 0 0 1-2.04-1.16V7.06a1.35 1.35 0 0 1 2.04-1.16l8.15 4.82c.47.28.74.76.74 1.28Z" />
      <rect x="17.2" y="5.6" width="2.2" height="12.8" rx="1.1" />
    </svg>
  );
}

function IconRepeatGlyph({
  showOne = false,
  className = "h-[22px] w-[22px]",
  style,
}: IconProps & { showOne?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      <path d="M16.8 4.4 19.6 7l-2.8 2.6" stroke="currentColor" strokeWidth={1.8} />
      <path d="M4.6 11.4v-.8A3.6 3.6 0 0 1 8.2 7h11.1" stroke="currentColor" strokeWidth={1.8} />
      <path d="M7.2 19.6 4.4 17l2.8-2.6" stroke="currentColor" strokeWidth={1.8} />
      <path d="M19.4 12.6v.8a3.6 3.6 0 0 1-3.6 3.6H4.7" stroke="currentColor" strokeWidth={1.8} />
      {showOne ? <path d="M11.2 10.3 12.4 9.5v5" stroke="currentColor" strokeWidth={1.75} /> : null}
    </svg>
  );
}

/** SF `repeat.1` 风格单曲循环（纯几何数字 1） */
function IconRepeatOne(props: IconProps) {
  return <IconRepeatGlyph showOne {...props} />;
}

/** SF `repeat` 风格列表循环 */
function IconRepeatAll(props: IconProps) {
  return <IconRepeatGlyph {...props} />;
}

/** SF `timer` 风格睡眠定时 */
function IconTimer({ className = "h-[22px] w-[22px]", style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      <circle cx="12" cy="13.2" r="7.2" stroke="currentColor" strokeWidth={1.8} />
      <path d="M12 9.4v3.9l2.6 1.5M9.8 3.6h4.4M17.4 6.8l1.2-1.2" stroke="currentColor" strokeWidth={1.8} />
    </svg>
  );
}

/** SF `chevron.left` 风格返回尖角 */
function IconChevronLeft({ className = "h-[18px] w-[18px]", style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      <path d="M14.8 5.5 8.3 12l6.5 6.5" stroke="currentColor" strokeWidth={2.1} />
    </svg>
  );
}

/** SF `xmark` 风格关闭图标 */
function IconClose({ className = "h-5 w-5", style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" stroke="currentColor" strokeWidth={2} />
    </svg>
  );
}

/** SF `slider.horizontal.3` 风格「境况」调节图标（对齐 iOS 首页） */
function IconSliders({ className = "h-6 w-6", style }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" className={className} style={style} aria-hidden>
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth={1.7} strokeOpacity={0.55} />
      <circle cx="15" cy="7" r="2.3" fill="currentColor" />
      <circle cx="8.5" cy="12" r="2.3" fill="currentColor" />
      <circle cx="13" cy="17" r="2.3" fill="currentColor" />
    </svg>
  );
}

export {
  IconChevronLeft,
  IconClose,
  IconMusicList,
  IconMusicNote,
  IconRepeatAll,
  IconRepeatOne,
  IconSkipNext,
  IconSkipPrev,
  IconSliders,
  IconSpeakerWave,
  IconTimer,
};
