"use client";

import type { CSSProperties, ReactNode } from "react";

/**
 * Apple SF Symbols 风格统一单色内联矢量图标真源（替代原 Material Icons / MDI Webfont，零 .woff2 字体下载、0ms 离线直绘、100% 继承 currentColor）。
 */
export function renderSfVectorGlyph(
  rawName: string,
  size: number,
  color = "currentColor",
  className = "",
  style?: CSSProperties,
): ReactNode {
  const key = rawName.trim().toLowerCase().replace(/_/g, "-");
  const sw = size <= 15 ? 1.95 : 1.85;

  const glyph = (): ReactNode => {
    switch (key) {
      case "home":
        return (
          <path
            d="M4 10.6 12 4l8 6.6V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-5.2a1.3 1.3 0 0 0-1.3-1.3h-2a1.3 1.3 0 0 0-1.3 1.3v5.2H5.5A1.5 1.5 0 0 1 4 19v-8.4Z"
            fill="currentColor"
          />
        );
      case "layers":
      case "map-outline":
      case "chart-timeline-variant":
      case "plan-anchor":
        return (
          <>
            <path d="M12 3.8 3.5 8.5 12 13.2l8.5-4.7L12 3.8Z" fill="currentColor" />
            <path d="m3.8 12.8 8.2 4.5 8.2-4.5" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="m3.8 16.5 8.2 4.5 8.2-4.5" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "today":
      case "calendar":
      case "timeline-clock-outline":
        return (
          <>
            <rect x="3.5" y="5" width="17" height="15.5" rx="2.6" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="M3.5 9.5h17M8 3.2v3.2M16 3.2v3.2" stroke="currentColor" strokeWidth={sw} fill="none" />
            <rect x="7.5" y="12.5" width="4" height="4" rx="0.8" fill="currentColor" />
          </>
        );
      case "menu-book":
      case "book-open-page-variant-outline":
      case "book":
      case "bookshelf":
        return (
          <>
            <path
              d="M3.5 5.8c2.6-.7 5.6-.5 8.5 1v12.4c-2.9-1.5-5.9-1.7-8.5-1V5.8Zm17 0c-2.6-.7-5.6-.5-8.5 1v12.4c2.9-1.5 5.9-1.7 8.5-1V5.8Z"
              stroke="currentColor"
              strokeWidth={sw}
              fill="none"
            />
            <path d="M6.2 9.4h3.4M6.2 12.4h3.4M14.4 9.4h3.4M14.4 12.4h3.4" stroke="currentColor" strokeWidth={1.5} fill="none" />
          </>
        );
      case "auto-stories":
      case "book-multiple-outline":
      case "explore":
        return (
          <>
            <path
              d="M4 6.2c2.5-.8 5.3-.6 8 .9V19c-2.7-1.4-5.5-1.6-8-.8V6.2Zm16 0c-2.5-.8-5.3-.6-8 .9V19c2.7-1.4 5.5-1.6 8-.8V6.2Z"
              fill="currentColor"
            />
          </>
        );
      case "music-note":
      case "queue-music":
        return (
          <>
            <path d="M9 17.5V6.2l10-2v11.3" stroke="currentColor" strokeWidth={sw} fill="none" />
            <circle cx="6.8" cy="17.8" r="2.6" fill="currentColor" />
            <circle cx="16.8" cy="15.8" r="2.6" fill="currentColor" />
          </>
        );
      case "play":
      case "play-arrow":
        return <path d="M7.5 5.3c0-.8.9-1.3 1.6-.8l10.2 6.7c.6.4.6 1.2 0 1.6L9.1 19.5c-.7.5-1.6 0-1.6-.8V5.3Z" fill="currentColor" />;
      case "pause":
        return (
          <>
            <rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" />
            <rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" />
          </>
        );
      case "stop":
        return <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />;
      case "skip-next":
        return (
          <>
            <path d="M5.5 5.8c0-.7.8-1.1 1.4-.7l8.6 6.2c.5.4.5 1 0 1.4l-8.6 6.2c-.6.4-1.4 0-1.4-.7V5.8Z" fill="currentColor" />
            <rect x="17" y="5.5" width="2.2" height="13" rx="1" fill="currentColor" />
          </>
        );
      case "chevron-left":
      case "arrow-back-ios-new":
        return <path d="m14.8 5.5-6.5 6.5 6.5 6.5" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "chevron-right":
        return <path d="m9.2 5.5 6.5 6.5-6.5 6.5" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "chevron-up":
        return <path d="m5.5 14.8 6.5-6.5 6.5 6.5" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "chevron-down":
      case "expand-more":
        return <path d="m5.5 9.2 6.5 6.5 6.5-6.5" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "menu":
      case "subject":
      case "notes":
      case "format-list-bulleted":
      case "script-text-outline":
        return <path d="M4.5 7h15M4.5 12h15M4.5 17h10.5" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "close":
        return <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "search":
      case "magnify":
        return (
          <>
            <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="m15.5 15.5 4.3 4.3" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "settings":
      case "tune":
        return (
          <>
            <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path
              d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18"
              stroke="currentColor"
              strokeWidth={sw}
              fill="none"
            />
          </>
        );
      case "bookmark":
        return <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.5L12 16l-6.5 4V5.5a1 1 0 0 1 1-1Z" fill="currentColor" />;
      case "bookmark-border":
      case "bookmark-outline":
      case "tag-text-outline":
        return <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.5L12 16l-6.5 4V5.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "check":
        return <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "check-circle":
        return (
          <>
            <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="m8.3 12.2 2.5 2.5 5-5" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "checkbox-blank-circle-outline":
        return <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "plus":
      case "add":
        return <path d="M12 5.5v13M5.5 12h13" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "minus":
      case "remove":
        return <path d="M5.5 12h13" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "volume-up":
      case "account-voice":
      case "record-voice-over":
        return (
          <>
            <path d="M5 9.5h3.5L13 5.5v13l-4.5-4H5v-5Z" fill="currentColor" />
            <path d="M16 9a4.5 4.5 0 0 1 0 6M18.5 6.8a7.8 7.8 0 0 1 0 10.4" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "volume-off":
        return (
          <>
            <path d="M5 9.5h3.5L13 5.5v13l-4.5-4H5v-5Z" fill="currentColor" />
            <path d="m16 9.5 4.5 5M20.5 9.5l-4.5 5" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "timer":
      case "history":
      case "nt-deep-repeat-pace":
        return (
          <>
            <circle cx="12" cy="12.5" r="8" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="M12 8.2v4.5l3 2M9.5 3.2h5" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "account-group":
      case "account-group-outline":
        return (
          <>
            <circle cx="9.2" cy="8.5" r="3" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="M3.8 18.5c.6-2.9 2.8-4.6 5.4-4.6s4.8 1.7 5.4 4.6" stroke="currentColor" strokeWidth={sw} fill="none" />
            <circle cx="16.4" cy="9.2" r="2.3" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="M15.2 14.3c2.1.3 3.8 1.6 4.4 4" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "heart":
        return <path d="M12 19.6s-7-4.4-7-9.6A4.2 4.2 0 0 1 12 6.8 4.2 4.2 0 0 1 19 10c0 5.2-7 9.6-7 9.6Z" fill="currentColor" />;
      case "heart-outline":
      case "hands-pray":
      case "hand-wave-outline":
        return <path d="M12 19.6s-7-4.4-7-9.6A4.2 4.2 0 0 1 12 6.8 4.2 4.2 0 0 1 19 10c0 5.2-7 9.6-7 9.6Z" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "coffee":
        return (
          <>
            <path d="M5 8.5h10.5v5.2a4.8 4.8 0 0 1-4.8 4.8H9.8A4.8 4.8 0 0 1 5 13.7V8.5Z" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="M15.5 9.5h2a2.2 2.2 0 0 1 0 4.4h-2M4.5 20.2h12" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "fire":
      case "candle":
        return <path d="M12 4.2c2.5 3 4.8 5.4 4.8 8.6a4.8 4.8 0 1 1-9.6 0c0-2 .9-3.8 2.2-5.4.2 1.6 1 2.5 2.6 2.8-.4-2 .1-4.1 0-6Z" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "water":
      case "waves":
      case "weather-rainy":
        return <path d="M3.5 10.5c2-1.6 4-1.6 6 0s4 1.6 6 0 3.5-1.6 5 0M3.5 15.2c2-1.6 4-1.6 6 0s4 1.6 6 0 3.5-1.6 5 0" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "weather-windy":
      case "leaf":
      case "sprout":
      case "bird":
        return <path d="M4 12h11.5a2.5 2.5 0 1 0-2.3-3.5M4 16h13.5a2.2 2.2 0 1 1-2 3.1M4 8h7.5a2 2 0 1 0-1.8-2.8" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "weather-lightning":
        return <path d="M13 3.5 6.5 13h5l-1 7.5 7-9.8h-5L13 3.5Z" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "crown":
        return <path d="m4 17.5 1.5-9 4.5 3.8L12 7l2 5.3L18.5 8.5l1.5 9H4Z" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "door-closed":
        return (
          <>
            <rect x="6.5" y="4" width="11" height="16" rx="1.4" stroke="currentColor" strokeWidth={sw} fill="none" />
            <circle cx="14.6" cy="12" r="0.9" fill="currentColor" />
          </>
        );
      case "theme-color":
      case "blur":
        return (
          <>
            <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="M12 3.8a8.2 8.2 0 0 1 0 16.4V3.8Z" fill="currentColor" />
          </>
        );
      case "apple":
      case "ios":
        return (
          <path
            d="M16.4 12.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8-.7 0-1.7-.8-2.8-.7-1.4 0-2.7.8-3.5 2.1-1.5 2.6-.4 6.4 1.1 8.5.7 1 1.6 2.1 2.7 2.1 1.1 0 1.5-.7 2.8-.7 1.3 0 1.7.7 2.8.7 1.2 0 1.9-1 2.6-2 .8-1.2 1.2-2.3 1.2-2.4-.1 0-2.6-1-2.6-3.5ZM14.3 6.2c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2Z"
            fill="currentColor"
          />
        );
      case "google-play":
        return <path d="M5.5 4.3c-.3.3-.5.8-.5 1.4v12.6c0 .6.2 1.1.5 1.4l7.2-7.7-7.2-7.7Zm8.4 8.9 2.3 2.4-8.8 5 6.5-7.4Zm2.3-4.8-2.3 2.4-6.5-7.4 8.8 5Zm1.2.7 2.1 1.2c.7.4.7 1.1 0 1.5l-2.1 1.2-2.5-2 2.5-1.9Z" fill="currentColor" />;
      case "android":
      case "apk":
        return (
          <>
            <path d="M5.2 16a6.8 6.8 0 0 1 13.6 0H5.2Z" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="m8.2 6.2 1.6 2.6M15.8 6.2l-1.6 2.6" stroke="currentColor" strokeWidth={1.7} fill="none" />
            <circle cx="9.4" cy="13" r="0.9" fill="currentColor" />
            <circle cx="14.6" cy="13" r="0.9" fill="currentColor" />
          </>
        );
      case "format-size":
      case "text-fields":
        return <path d="M4 6.5h10M9 6.5v11.5M14.5 11.5h5.5M17.2 11.5V18" stroke="currentColor" strokeWidth={sw} fill="none" />;
      case "comment-question-outline":
      case "question":
        return (
          <>
            <path
              d="M5.5 5.2h13A2 2 0 0 1 20.5 7.2v8.2a2 2 0 0 1-2 2H10l-4.2 3.1v-3.1h-.3a2 2 0 0 1-2-2V7.2a2 2 0 0 1 2-2Z"
              stroke="currentColor"
              strokeWidth={sw}
              fill="none"
            />
            <path d="M10.2 9.4a2 2 0 1 1 2.7 1.8c-.6.3-.9.7-.9 1.4" stroke="currentColor" strokeWidth={sw} fill="none" />
            <circle cx="12" cy="14.9" r="0.9" fill="currentColor" />
          </>
        );
      case "book-search-outline":
        return (
          <>
            <path
              d="M4.2 6c2.4-.6 5-.4 7.6.9v11.6c-2.6-1.3-5.2-1.5-7.6-.9V6Zm15.6 0c-2.4-.6-5-.4-7.6.9v3.8"
              stroke="currentColor"
              strokeWidth={sw}
              fill="none"
            />
            <circle cx="15.8" cy="15.5" r="3.1" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="m18.1 17.8 2.4 2.4" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "compass-outline":
        return (
          <>
            <circle cx="12" cy="12" r="8.4" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="m15.6 8.4-2.2 5-5 2.2 2.2-5 5-2.2Z" stroke="currentColor" strokeWidth={sw} fill="none" />
            <circle cx="12" cy="12" r="0.9" fill="currentColor" />
          </>
        );
      case "bookmark-check-outline":
        return (
          <>
            <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.5L12 16l-6.5 4V5.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="m9.2 10.6 2 2 3.8-3.8" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "file-document-outline":
        return (
          <>
            <path d="M6.5 3.8h7.4l4.1 4.1v11.6a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 19.5V5.3a1.5 1.5 0 0 1 1.5-1.5Z" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="M13.8 3.8v4.2H18M8.5 12h7M8.5 15.5h5" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "radio-tower":
        return (
          <>
            <circle cx="12" cy="8.5" r="1.5" fill="currentColor" />
            <path d="M8.5 5.5a5 5 0 0 0 0 6M15.5 5.5a5 5 0 0 1 0 6M6 3.5a8.4 8.4 0 0 0 0 10M18 3.5a8.4 8.4 0 0 1 0 10M12 10v10.2M8.2 20.2h7.6M9.6 15.6h4.8" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "web":
        return (
          <>
            <circle cx="12" cy="12" r="8.4" stroke="currentColor" strokeWidth={sw} fill="none" />
            <path d="M3.8 12h16.4M12 3.6c2.3 2.3 3.5 5.2 3.5 8.4s-1.2 6.1-3.5 8.4c-2.3-2.3-3.5-5.2-3.5-8.4S9.7 5.9 12 3.6Z" stroke="currentColor" strokeWidth={sw} fill="none" />
          </>
        );
      case "circle-outline":
      default:
        return <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth={sw} fill="none" />;
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`inline-block shrink-0 select-none ${className}`}
      style={{ color, ...style }}
      aria-hidden="true"
    >
      {glyph()}
    </svg>
  );
}
