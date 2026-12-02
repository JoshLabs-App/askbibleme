const ASKBIBLE_SHELL_VIEWPORT_ID = "askbible-shell-viewport";
const ASKBIBLE_MOBILE_MODEL_CHANGE_EVENT = "askbible:mobile-model-change";

const PHONE_VIEWPORT_WIDTH = 390;
const PHONE_VIEWPORT_HEIGHT = 844;

export function isMobileModelActive(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.abMobileModel === "1";
}


export function getEffectiveShellViewportSize(): { width: number; height: number } {
  if (isMobileModelActive()) {
    return { width: PHONE_VIEWPORT_WIDTH, height: PHONE_VIEWPORT_HEIGHT };
  }
  if (typeof window === "undefined") {
    return { width: PHONE_VIEWPORT_WIDTH, height: PHONE_VIEWPORT_HEIGHT };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

export function getAppShellPortalRoot(): HTMLElement {
  if (typeof document === "undefined") {
    throw new Error("getAppShellPortalRoot called during SSR");
  }
  if (isMobileModelActive()) {
    const el = document.getElementById(ASKBIBLE_SHELL_VIEWPORT_ID);
    if (el) return el;
  }
  return document.body;
}

export function subscribeMobileModelChange(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(ASKBIBLE_MOBILE_MODEL_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(ASKBIBLE_MOBILE_MODEL_CHANGE_EVENT, onChange);
}
