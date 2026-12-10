import type {
  AskBibleBridge,
  AskBibleBridgeEventMap,
  BridgeEventName,
  BridgeMethodName,
  AskBibleBridgeMethodMap,
  PlatformKind,
} from "./contracts";
import { createBibleRepo } from "./bible-repo";
import { createWebFallbackBridge } from "./web-fallback";

declare const __ASKBIBLE_BUNDLE_ID__: string;
declare const __ASKBIBLE_BUILT_AT__: string;

const CURRENT_BUNDLE_ID =
  typeof __ASKBIBLE_BUNDLE_ID__ === "string" ? __ASKBIBLE_BUNDLE_ID__ : "dev-local";
const CURRENT_BUILT_AT =
  typeof __ASKBIBLE_BUILT_AT__ === "string" ? __ASKBIBLE_BUILT_AT__ : new Date().toISOString();

type Listener<E extends BridgeEventName> = (payload: AskBibleBridgeEventMap[E]) => void;

const eventListeners = new Map<BridgeEventName, Set<Listener<BridgeEventName>>>();
const pendingCalls = new Map<
  string,
  { resolve: (value: unknown) => void; reject: (err: Error) => void }
>();

let callSeq = 0;

function emitBridgeEvent<E extends BridgeEventName>(
  event: E,
  payload: AskBibleBridgeEventMap[E],
): void {
  const set = eventListeners.get(event);
  if (set) {
    for (const fn of set) {
      try {
        (fn as Listener<E>)(payload);
      } catch {
        // Never break bridge event loop
      }
    }
  }
}

if (typeof window !== "undefined") {
  const prevEmit = window.__askbibleEmit;
  const wrappedEmit = <E extends BridgeEventName>(
    event: E,
    payload: AskBibleBridgeEventMap[E],
  ): void => {
    emitBridgeEvent(event, payload);
    if (prevEmit && prevEmit !== wrappedEmit) {
      try {
        prevEmit(event, payload);
      } catch {
        // Ignore host bridge listener error
      }
    } else if (typeof CustomEvent !== "undefined") {
      window.dispatchEvent(new CustomEvent(`askbible:${event}`, { detail: payload }));
    }
  };
  window.__askbibleEmit = wrappedEmit;

  const prevResolve = window.__askbibleResolve;
  window.__askbibleResolve = (id: string, ok: boolean, dataOrError: unknown) => {
    const pending = pendingCalls.get(id);
    if (pending) {
      pendingCalls.delete(id);
      if (ok) {
        pending.resolve(dataOrError);
      } else {
        const msg =
          typeof dataOrError === "string"
            ? dataOrError
            : (dataOrError as { message?: string } | null)?.message || "Native bridge error";
        pending.reject(new Error(msg));
      }
      return;
    }
    prevResolve?.(id, ok, dataOrError);
  };
}

export function detectPlatform(): PlatformKind {
  if (typeof window === "undefined") return "web";
  if (window.AskBibleBridge?.platform === "ios" || window.AskBibleBridge?.platform === "android") {
    return window.AskBibleBridge.platform;
  }
  const win = window as Window & {
    askbibleNativeBridge?: unknown;
    webkit?: { messageHandlers?: { askbibleBridge?: unknown; askbible?: unknown } };
  };
  if (win.webkit?.messageHandlers?.askbibleBridge || win.webkit?.messageHandlers?.askbible) {
    return "ios";
  }
  if (window.AskBibleNative || win.askbibleNativeBridge) return "android";
  if (window.location?.protocol === "askbible-pack:") return "ios";
  if (window.location?.hostname === "pack.askbible.local") return "android";
  if (window.AskBibleBridge) {
    const ua = navigator.userAgent.toLowerCase();
    return ua.includes("iphone") || ua.includes("ipad") ? "ios" : "android";
  }
  return "web";
}

export function isNativeShell(): boolean {
  return detectPlatform() !== "web";
}

function createNativeBridgeAdapter(): AskBibleBridge | null {
  if (typeof window === "undefined") return null;
  if (window.AskBibleBridge) return window.AskBibleBridge;

  if (window.webkit?.messageHandlers?.askbible) {
    return {
      call(method, ...rest) {
        const id = `ab_${++callSeq}_${Date.now()}`;
        return new Promise((resolve, reject) => {
          pendingCalls.set(id, {
            resolve: resolve as (v: unknown) => void,
            reject,
          });
          window.webkit!.messageHandlers!.askbible!.postMessage({
            id,
            method,
            args: rest[0] ?? {},
          });
        });
      },
    };
  }

  if (window.AskBibleNative) {
    return {
      async call(method, ...rest) {
        const raw = await window.AskBibleNative!.call(method, JSON.stringify(rest[0] ?? {}));
        return typeof raw === "string" ? JSON.parse(raw) : raw;
      },
    };
  }

  return null;
}

let capabilitiesPromise: Promise<Set<string> | null> | null = null;

function isUnsupportedMethodError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /unsupported_method|unknown_method/.test(msg);
}

const webFallback = createWebFallbackBridge(emitBridgeEvent, CURRENT_BUNDLE_ID, CURRENT_BUILT_AT);

export const platformBridge = {
  getPlatform: detectPlatform,
  isNativeShell,
  getBundleId: () => CURRENT_BUNDLE_ID,
  getBuiltAt: () => CURRENT_BUILT_AT,

  async call<M extends BridgeMethodName>(
    method: M,
    ...args: AskBibleBridgeMethodMap[M]["args"] extends undefined
      ? [args?: AskBibleBridgeMethodMap[M]["args"]]
      : [args: AskBibleBridgeMethodMap[M]["args"]]
  ): Promise<AskBibleBridgeMethodMap[M]["result"]> {
    const native = createNativeBridgeAdapter();
    if (native) {
      try {
        return await native.call(method, ...(args as [never]));
      } catch (err) {
        // O-71：壳是「最后一版」，网页以后新增的桥接方法老壳都没有——没有就退回网页实现，不让功能直接报错
        if (isUnsupportedMethodError(err)) return webFallback.call(method, ...(args as [never]));
        throw err;
      }
    }
    return webFallback.call(method, ...(args as [never]));
  },

  /** 当前壳是否真正实现了某个方法（老壳没有 shell.capabilities 时只能返回 null = 不确定，调用时靠自动回退兜底） */
  async supports(method: BridgeMethodName): Promise<boolean | null> {
    if (!createNativeBridgeAdapter()) return true;
    capabilitiesPromise ??= (async () => {
      try {
        const res = (await createNativeBridgeAdapter()!.call("shell.capabilities")) as { methods?: string[] };
        return new Set(res?.methods ?? []);
      } catch (err) {
        // 老壳没有 shell.capabilities：缓存「不确定」，别每次都跨桥白问；其他临时失败不缓存，下次再问
        if (!isUnsupportedMethodError(err)) capabilitiesPromise = null;
        return null;
      }
    })();
    const set = await capabilitiesPromise;
    return set ? set.has(method) : null;
  },

  on<E extends BridgeEventName>(event: E, listener: Listener<E>): () => void {
    let set = eventListeners.get(event);
    if (!set) {
      set = new Set();
      eventListeners.set(event, set);
    }
    const wrapped = listener as Listener<BridgeEventName>;
    set.add(wrapped);
    return () => {
      set?.delete(wrapped);
    };
  },
};

export const bibleRepo = createBibleRepo(isNativeShell);
