export const ASKBIBLE_SHELL_VIEWPORT_ID = "askbible-shell-viewport";

export function isMobileModelActive(): boolean {
  return false;
}

export function isEmbeddedPreviewFrame(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getEffectiveShellViewportSize(): { width: number; height: number } {
  if (typeof window === "undefined") {
    return { width: 390, height: 844 };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

export function getAppShellPortalRoot(): HTMLElement {
  if (typeof document === "undefined") {
    throw new Error("getAppShellPortalRoot called during SSR");
  }
  return document.body;
}

export function subscribeMobileModelChange(_onChange: () => void): () => void {
  return () => {};
}
