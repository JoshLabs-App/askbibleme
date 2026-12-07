import { DARK_THEME_TOKENS, LIGHT_THEME_TOKENS } from "../theme-palette";

const DARK_BG = DARK_THEME_TOKENS["--ab-bg"];
const LIGHT_BG = LIGHT_THEME_TOKENS["--ab-bg"];

/**
 * 明暗双模主题启动同步：读取 `askbible-theme-mode`（"dark" | "light" | "system"，默认 "system"）
 * 与系统 `prefers-color-scheme: dark`，首帧即同步 `html.dark`、`colorScheme` 与 `theme-color`，
 * 并挂接系统主题监听与全局切换函数 `window.__abSyncThemeMode`。
 */
export const SYNC_HTML_DARK_CLASS_BOOT_SCRIPT = `
(function () {
  var KEY = "askbible-theme-mode";
  var DARK_BG = ${JSON.stringify(DARK_BG)};
  var LIGHT_BG = ${JSON.stringify(LIGHT_BG)};
  var root = document.documentElement;
  function readMode() {
    try {
      var m = localStorage.getItem(KEY);
      if (m === "dark" || m === "light" || m === "system") return m;
    } catch (e) {}
    return "system";
  }
  function isSystemDark() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    } catch (e) {
      return false;
    }
  }
  function sync(overrideMode) {
    var mode = overrideMode || readMode();
    var dark = mode === "dark" || (mode !== "light" && isSystemDark());
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
    if (root.dataset && root.dataset.appShellSafeFill === "parchment") {
      root.style.backgroundColor = dark ? DARK_BG : LIGHT_BG;
    }
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      var cur = metas[i].getAttribute("content") || "";
      if (cur === "transparent" || /00$/.test(cur)) continue;
      metas[i].setAttribute("content", dark ? DARK_BG : LIGHT_BG);
    }
    try {
      window.dispatchEvent(new CustomEvent("ab-theme-mode-change", { detail: { mode: mode, dark: dark } }));
    } catch (e) {}
    return dark;
  }
  window.__abSyncThemeMode = sync;
  sync();
  try {
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onChange = function () {
        if (readMode() === "system") sync("system");
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
    window.addEventListener("storage", function (ev) {
      if (ev.key === KEY) sync();
    });
  } catch (e) {}
})();
`.trim();
