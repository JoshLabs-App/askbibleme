import type { CSSProperties, ReactNode } from "react";

/** 整页提示的主按钮样式（金色实底胶囊）。 */
export const FULL_PAGE_NOTICE_PRIMARY_STYLE: CSSProperties = {
  display: "inline-flex",
  minHeight: 48,
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 999,
  padding: "0 24px",
  fontSize: 15,
  fontWeight: 700,
  letterSpacing: "0.02em",
  color: "var(--ab-c-paper-50)",
  backgroundColor: "var(--ab-c-gold)",
};

/**
 * 全屏居中提示页（404、出错页同一份，准则 A+）。`children` 放按钮。
 * 只用内联样式：出错时全局 CSS 可能还没加载。
 */
export function FullPageNotice({
  eyebrow,
  title,
  body,
  children,
}: {
  eyebrow: string;
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "1rem",
        padding: "2rem",
        textAlign: "center",
        backgroundColor: "var(--ab-c-tan-150)",
        color: "var(--ab-c-bark-850)",
      }}
    >
      <p
        style={{
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "rgb(var(--ab-c-umber-700-rgb) / 0.62)",
        }}
      >
        {eyebrow}
      </p>
      <h1 style={{ fontSize: "1.35rem", fontWeight: 500, margin: 0 }}>{title}</h1>
      <p style={{ fontSize: 15, lineHeight: 1.7, color: "rgb(var(--ab-c-bark-850-rgb) / 0.76)", maxWidth: 360 }}>
        {body}
      </p>
      {children}
    </div>
  );
}
