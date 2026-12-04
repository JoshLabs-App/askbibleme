import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./tokens/tokens.css";
import "@/app/tokens.css";
import "@/app/globals.css";
import "@/app/(app-shell)/read/read-parchment-background.css";
import "@/app/(app-shell)/read/read-parchment-shell-chrome.css";
import "./tokens/page-titles.css";
import "./tokens/native-shell-overrides.css";
import { installKernelRuntimePatches } from "./shims/native-api-shim";
import { App } from "./App";

installKernelRuntimePatches();

const rootEl = document.getElementById("root");
if (rootEl) {
  document.body.classList.add("min-h-screen", "font-sans", "text-[15px]", "leading-relaxed");
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  // 通知原生壳热更包首帧已健康挂载，解除 NativeMediaBridge 看门狗（避免 3s 超时误判回滚并拉黑 bundleId）
  const reportBootHealthy = () => {
    const w = window as unknown as {
      AskBibleBridge?: { call?: (method: string, params?: Record<string, unknown>) => Promise<unknown> };
    };
    void w.AskBibleBridge?.call?.("pack.bootHealthy", { mounted: true })?.catch?.(() => {});
  };
  requestAnimationFrame(() => {
    reportBootHealthy();
    window.setTimeout(reportBootHealthy, 350);
  });
}
