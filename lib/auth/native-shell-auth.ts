"use client";

import { sanitizeAuthNextPath } from "@/lib/auth/safe-auth-redirect";

type NativeBridgeWindow = Window & {
  AskBibleBridge?: {
    platform?: string;
    call: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
  };
  AskBibleNative?: {
    call: (method: string, paramsJson?: string) => Promise<string | unknown> | string | unknown;
  };
  askbibleNativeBridge?: {
    callBridge?: (id: string, method: string, paramsJson: string) => void;
  };
  webkit?: {
    messageHandlers?: {
      askbibleBridge?: unknown;
      askbible?: unknown;
    };
  };
};

export function isNativeAppShellRuntime(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof document !== "undefined" && document.documentElement.dataset.nativeShell === "1") {
    return true;
  }
  const w = window as NativeBridgeWindow;
  if (w.AskBibleBridge?.platform === "ios" || w.AskBibleBridge?.platform === "android") {
    return true;
  }
  if (
    w.AskBibleNative ||
    w.askbibleNativeBridge ||
    w.webkit?.messageHandlers?.askbibleBridge ||
    w.webkit?.messageHandlers?.askbible
  ) {
    return true;
  }
  if (
    window.location?.protocol === "askbible-pack:" ||
    window.location?.hostname === "pack.askbible.local"
  ) {
    return true;
  }
  return false;
}

export async function callNativeBridgeMethod<T = Record<string, unknown>>(
  method: string,
  params: Record<string, unknown> = {},
): Promise<T | null> {
  if (typeof window === "undefined" || !isNativeAppShellRuntime()) return null;
  const w = window as NativeBridgeWindow;
  try {
    if (w.AskBibleBridge?.call) {
      return (await w.AskBibleBridge.call(method, params)) as T;
    }
    if (w.AskBibleNative?.call) {
      const raw = await w.AskBibleNative.call(method, JSON.stringify(params));
      return (typeof raw === "string" ? JSON.parse(raw) : raw) as T;
    }
  } catch {
    return null;
  }
  return null;
}

export function buildLoginHrefForCurrentPath(rawPath?: string | null): string {
  const path =
    rawPath ??
    (typeof window !== "undefined"
      ? `${window.location.pathname || "/"}${window.location.search || ""}`
      : "/explore");
  const safeNext = sanitizeAuthNextPath(path, "/explore");
  return `/login?next=${encodeURIComponent(safeNext)}`;
}

/**
 * 统一登录入口：
 * - iOS / Android 原生轻壳内优先通过 `auth.signIn` 拉起原生全屏登录页（支持 iOS 原生 Apple 一键登录 + 6 位验证码），避免掉进 WebView 内部的网页 `/login`；
 * - Web 浏览器 / PWA 内携带当前路由 `next=` 跳转至 `/login`，登录或点返回都能精确回到原页面（如 `/explore`）。
 */
export function openAskBibleSignIn(
  pushRoute: (href: string) => void,
  currentPath?: string | null,
): void {
  const fallbackHref = buildLoginHrefForCurrentPath(currentPath);
  if (typeof document !== "undefined" && document.documentElement.dataset.pureWebShell === "1") {
    pushRoute(fallbackHref);
    return;
  }
  if (isNativeAppShellRuntime()) {
    void callNativeBridgeMethod<{ ok?: boolean; started?: boolean; openedNativeAuth?: boolean }>(
      "auth.signIn",
      { provider: "email" },
    ).then((res) => {
      if (!res) {
        pushRoute(fallbackHref);
      }
    });
    return;
  }
  pushRoute(fallbackHref);
}
