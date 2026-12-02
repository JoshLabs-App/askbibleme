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
}
