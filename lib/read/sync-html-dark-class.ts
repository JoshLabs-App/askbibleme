/**
 * 全端锁浅色（D-289）：不再跟随系统深色。开机时摘掉可能残留的 `html.dark`，
 * Tailwind `darkMode: "class"` 与羊皮卷 `.dark` 自定义 CSS 因此全部不生效。
 */
export const SYNC_HTML_DARK_CLASS_BOOT_SCRIPT = `
(function () {
  var root = document.documentElement;
  root.classList.remove("dark");
  root.style.colorScheme = "light";
})();
`.trim();
