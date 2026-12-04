/** 电视自带浏览器（LG webOS、三星 Tizen、索尼 / 飞利浦 / Fire TV / Android TV 等）。遥控器操作不了界面，要自动进入电视模式。 */
export const TV_BROWSER_UA_RE =
  /Web0S|webOS|SMART-TV|SmartTV|Tizen|BRAVIA|HbbTV|NetCast|GoogleTV|Android TV|MIBOX|AFT[A-Z0-9]+|CrKey|VIDAA/i;

export function isTvBrowser(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  return ua ? TV_BROWSER_UA_RE.test(ua) : false;
}
