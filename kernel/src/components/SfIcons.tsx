/**
 * AskBible.me 苹果 SF Symbols 风格统一单色内联 SVG 图标真源
 * 100% 遵循全局图标规范（零 Emoji、零裸 Unicode 符号、零外链图标字体、currentColor 自适应明暗令牌）
 */
import type { CSSProperties } from "react";

export type SfIconName =
  | "chevron-left"
  | "chevron-right"
  | "chevron-up"
  | "chevron-down"
  | "home"
  | "compass"
  | "clock"
  | "book-open"
  | "sparkles"
  | "play"
  | "pause"
  | "settings"
  | "user"
  | "search"
  | "share"
  | "pencil"
  | "plus"
  | "minus"
  | "xmark"
  | "check"
  | "star"
  | "star-fill"
  | "ellipsis"
  | "sun"
  | "moon"
  | "music"
  | "volume"
  | "volume-off"
  | "bookmark"
  | "bookmark-fill"
  | "copy"
  | "refresh"
  | "download"
  | "globe"
  | "calendar"
  | "headphones"
  | "list"
  | "columns"
  | "link"
  | "tv"
  | "lineage";

export interface SfIconProps {
  name: SfIconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export function SfIcon({ name, size = 20, className, style }: SfIconProps) {
  const baseStyle: CSSProperties = {
    display: "inline-block",
    flexShrink: 0,
    verticalAlign: "middle",
    ...style,
  };

  if (
    name === "play" ||
    name === "pause" ||
    name === "star-fill" ||
    name === "bookmark-fill" ||
    name === "ellipsis"
  ) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className={className}
        style={baseStyle}
      >
        {name === "play" && (
          <path d="M7.5 5.4c0-1.15 1.25-1.86 2.24-1.28l9.8 5.6c1 .57 1 2 0 2.56l-9.8 5.6c-.99.58-2.24-.13-2.24-1.28V5.4Z" />
        )}
        {name === "pause" && (
          <>
            <rect x="6" y="4.5" width="4.2" height="15" rx="1.4" />
            <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" />
          </>
        )}
        {name === "star-fill" && (
          <path d="m12 3.2 2.7 5.47 6.03.88-4.36 4.25 1.03 6L12 16.97 6.6 19.8l1.03-6L3.27 9.55l6.03-.88L12 3.2Z" />
        )}
        {name === "bookmark-fill" && (
          <path d="M6.5 3.8h11a1.5 1.5 0 0 1 1.5 1.5v15.2l-7-4.2-7 4.2V5.3a1.5 1.5 0 0 1 1.5-1.5Z" />
        )}
        {name === "ellipsis" && (
          <>
            <circle cx="5.5" cy="12" r="1.75" />
            <circle cx="12" cy="12" r="1.75" />
            <circle cx="18.5" cy="12" r="1.75" />
          </>
        )}
      </svg>
    );
  }

  const sw =
    name === "chevron-left" ||
    name === "chevron-right" ||
    name === "chevron-up" ||
    name === "chevron-down" ||
    name === "plus" ||
    name === "minus" ||
    name === "xmark" ||
    name === "check"
      ? 2
      : 1.85;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={baseStyle}
    >
      {name === "chevron-left" && <path d="M15 5.5 8.5 12 15 18.5" />}
      {name === "chevron-right" && <path d="M9 5.5 15.5 12 9 18.5" />}
      {name === "chevron-up" && <path d="M6 14.5 12 8.5l6 6" />}
      {name === "chevron-down" && <path d="M6 9.5 12 15.5l6-6" />}
      {name === "home" && (
        <>
          <path d="M3.5 10.8 12 4l8.5 6.8" />
          <path d="M5.5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9.5" />
        </>
      )}
      {name === "compass" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z" />
        </>
      )}
      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.2 2" />
        </>
      )}
      {name === "book-open" && (
        <path d="M12 6.5c-1.8-1.3-4.6-1.8-7.5-1.5v13c2.9-.3 5.7.2 7.5 1.5m0-13c1.8-1.3 4.6-1.8 7.5-1.5v13c-2.9-.3-5.7.2-7.5 1.5m0-13v13" />
      )}
      {name === "sparkles" && (
        <>
          <path d="M12 3.5 13.7 8.8 19 10.5l-5.3 1.7L12 17.5l-1.7-5.3L5 10.5l5.3-1.7L12 3.5Z" />
          <path d="M18.5 15.5l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1Z" />
        </>
      )}
      {name === "settings" && (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </>
      )}
      {name === "user" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="9.5" r="2.8" />
          <path d="M6.8 18.4a6.2 6.2 0 0 1 10.4 0" />
        </>
      )}
      {name === "search" && (
        <>
          <circle cx="11" cy="11" r="6.8" />
          <path d="m20 20-4.2-4.2" />
        </>
      )}
      {name === "share" && (
        <>
          <path d="M12 3.5v11M8 7.5 12 3.5l4 4" />
          <path d="M5.5 11.5v6.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-6.5" />
        </>
      )}
      {name === "pencil" && (
        <>
          <path d="M16.86 3.94a2.25 2.25 0 0 1 3.18 3.18L8.4 18.76 4 20l1.24-4.4L16.86 3.94Z" />
          <path d="m14.5 6.3 3.2 3.2" />
        </>
      )}
      {name === "plus" && <path d="M12 5v14M5 12h14" />}
      {name === "minus" && <path d="M5 12h14" />}
      {name === "xmark" && <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />}
      {name === "check" && <path d="M5 12.5 9.8 17.2 19 7.5" />}
      {name === "star" && (
        <path d="m12 3.6 2.55 5.17 5.7.83-4.12 4.02.97 5.68L12 16.62 6.9 19.3l.97-5.68-4.12-4.02 5.7-.83L12 3.6Z" />
      )}
      {name === "sun" && (
        <>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.8v2.2M12 19v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.8 12H5M19 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
        </>
      )}
      {name === "moon" && (
        <path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z" />
      )}
      {name === "music" && (
        <>
          <path d="M9 18V5.8l11-2v12.2" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="17.5" cy="16" r="2.5" />
        </>
      )}
      {name === "volume" && (
        <>
          <path d="M11 5.5 6.5 9H3.5v6h3L11 18.5v-13Z" />
          <path d="M15.2 8.8a4.6 4.6 0 0 1 0 6.4M18.2 6.2a8.2 8.2 0 0 1 0 11.6" />
        </>
      )}
      {name === "volume-off" && (
        <>
          <path d="M11 5.5 6.5 9H3.5v6h3L11 18.5v-13Z" />
          <path d="m16 9.5 4.5 5M20.5 9.5l-4.5 5" />
        </>
      )}
      {name === "bookmark" && (
        <path d="M6.5 4h11A1.5 1.5 0 0 1 19 5.5v15l-7-4.2-7 4.2v-15A1.5 1.5 0 0 1 6.5 4Z" />
      )}
      {name === "copy" && (
        <>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      )}
      {name === "refresh" && (
        <>
          <path d="M20 11a8 8 0 0 0-14.5-4.6L4 8" />
          <path d="M4 4v4h4" />
          <path d="M4 13a8 8 0 0 0 14.5 4.6L20 16" />
          <path d="M20 20v-4h-4" />
        </>
      )}
      {name === "download" && (
        <>
          <path d="M12 4v11M8 11l4 4 4-4" />
          <path d="M4.5 17.5v1.5a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-1.5" />
        </>
      )}
      {name === "globe" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.4 12h17.2M12 3a13.5 13.5 0 0 1 3.6 9 13.5 13.5 0 0 1-3.6 9 13.5 13.5 0 0 1-3.6-9A13.5 13.5 0 0 1 12 3Z" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M8 3.2v3.2M16 3.2v3.2M3.5 9.5h17" />
        </>
      )}
      {name === "headphones" && (
        <>
          <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
          <rect x="3.5" y="13.5" width="3.8" height="6" rx="1.6" />
          <rect x="16.7" y="13.5" width="3.8" height="6" rx="1.6" />
        </>
      )}
      {name === "list" && (
        <>
          <path d="M8.5 6.5h11.5M8.5 12h11.5M8.5 17.5h11.5" />
          <circle cx="4.5" cy="6.5" r="1" />
          <circle cx="4.5" cy="12" r="1" />
          <circle cx="4.5" cy="17.5" r="1" />
        </>
      )}
      {name === "columns" && (
        <>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
          <path d="M12 4.5v15" />
        </>
      )}
      {name === "link" && (
        <>
          <path d="M10 13a4.5 4.5 0 0 0 6.36.36l2.3-2.3a4.5 4.5 0 0 0-6.36-6.36l-1.3 1.3" />
          <path d="M14 11a4.5 4.5 0 0 0-6.36-.36l-2.3 2.3a4.5 4.5 0 0 0 6.36 6.36l1.3-1.3" />
        </>
      )}
      {name === "tv" && (
        <>
          <rect x="3" y="5" width="18" height="12.5" rx="2" />
          <path d="M8.5 20.5h7M12 17.5v3" />
        </>
      )}
      {name === "lineage" && (
        <>
          <circle cx="6" cy="6" r="2.2" />
          <circle cx="18" cy="6" r="2.2" />
          <circle cx="12" cy="18" r="2.2" />
          <path d="M6 8.2v2.3a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V8.2M12 13.5v2.3" />
        </>
      )}
    </svg>
  );
}
