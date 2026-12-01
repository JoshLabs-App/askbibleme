/**
 * 羊皮卷藏书签分享卡生成器（纯本地 Canvas 合成，100% 读取宿主 CSS 令牌变量，零硬编码色值）
 */

function readTokenColor(varName: string): string {
  if (typeof document === "undefined") return "";
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const rawPara of text.split("\n")) {
    const para = rawPara.trim();
    if (!para) continue;
    let line = "";
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function renderVerseBookmarkDataUrl(refLabel: string, verseBody: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas");
  const width = 960;
  const paddingX = 88;
  const maxTextW = width - paddingX * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  const fontSerif = readTokenColor("--ab-font-serif") || "serif";
  const fontSans = readTokenColor("--ab-font-sans") || "sans-serif";
  ctx.font = `500 38px ${fontSerif}`;
  const lines = wrapLines(ctx, verseBody, maxTextW).slice(0, 14);
  const lineHeight = 66;
  const height = Math.max(680, 280 + lines.length * lineHeight + 140);

  canvas.width = width;
  canvas.height = height;

  const bg = readTokenColor("--ab-bg") || "Canvas";
  const paper = readTokenColor("--ab-surface-elevated") || "Canvas";
  const border = readTokenColor("--ab-border-strong") || "CanvasText";
  const ink = readTokenColor("--ab-ink") || "CanvasText";
  const muted = readTokenColor("--ab-ink-secondary") || "CanvasText";
  const accent = readTokenColor("--ab-accent") || "CanvasText";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = paper;
  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(40, 40, width - 80, height - 80, 28);
  ctx.fill();
  ctx.stroke();

  // 顶部细书签金线
  ctx.fillStyle = accent;
  ctx.fillRect(paddingX, 108, 72, 5);

  // 正文
  ctx.fillStyle = ink;
  ctx.font = `500 38px ${fontSerif}`;
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, paddingX, 190 + idx * lineHeight);
  });

  // 经文出处与产品安静落款
  const footerY = height - 110;
  ctx.fillStyle = muted;
  ctx.font = `600 28px ${fontSans}`;
  ctx.fillText(refLabel, paddingX, footerY);

  ctx.font = `500 22px ${fontSans}`;
  const brand = "AskBible.me";
  const brandW = ctx.measureText(brand).width;
  ctx.fillText(brand, width - paddingX - brandW, footerY);

  try {
    return canvas.toDataURL("image/png");
  } catch {
    return undefined;
  }
}
