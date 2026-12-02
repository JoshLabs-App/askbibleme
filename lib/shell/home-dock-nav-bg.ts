
/**
 * 自然页底部 fixed 压层请用 `bottom` 避让叠在画面上的导航/控件。
 * `readAppShellScrollContentBoxClientHeight`：量 `[data-app-shell-scroll]` 时扣除其 padding（底栏槽已取消，多为 0）。
 */
export function readAppShellScrollContentBoxClientHeight(root: HTMLElement): number {
  const cs = getComputedStyle(root);
  const pt = parseFloat(cs.paddingTop) || 0;
  const pb = parseFloat(cs.paddingBottom) || 0;
  return Math.max(0, Math.round(root.clientHeight - pt - pb));
}
