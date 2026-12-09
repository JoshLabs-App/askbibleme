"use client";

import { endpointBase } from "@/lib/endpoints";

export type AskbibleWebUser = {
  id: string;
  email: string;
  name: string;
  locale?: string | null;
  isAdmin: boolean;
  createdAt: string | null;
};

type AskbibleWebSession = {
  sessionToken: string;
  expiresAt: string;
  user: AskbibleWebUser;
};

const SESSION_STORAGE_KEY = "askbible.web.member-session.v2";
const DEVICE_ID_KEY = "askbible.web.device-id.v1";
const SSO_TICKET_RE = /^[a-f0-9]{64}$/i;

let memorySession: AskbibleWebSession | null = null;
let pendingNativeSessionSync: Promise<void> | null = null;
const authListeners = new Set<(event: "SIGNED_IN" | "SIGNED_OUT", session: AskbibleWebSession | null) => void>();

type BridgeWindow = Window & {
  AskBibleBridge?: {
    call?: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
  };
};

function syncSessionToNativeBridge(session: AskbibleWebSession): void {
  if (typeof window === "undefined") return;
  const bridgeCall = (window as BridgeWindow).AskBibleBridge?.call;
  if (typeof bridgeCall !== "function") return;
  const task = bridgeCall("auth.setSession", {
    sessionToken: session.sessionToken,
    expiresAt: session.expiresAt,
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      locale: session.user.locale ?? null,
      isAdmin: Boolean(session.user.isAdmin),
      createdAt: session.user.createdAt ?? null,
    },
  })
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      if (pendingNativeSessionSync === task) {
        pendingNativeSessionSync = null;
      }
    });
  pendingNativeSessionSync = task;
}

export async function flushPendingNativeSessionSync(): Promise<void> {
  if (pendingNativeSessionSync) {
    await pendingNativeSessionSync;
  }
}

function syncApiBase(): string {
  return endpointBase("api").replace(/\/+$/, "");
}

function ssoCookieApiBase(): string {
  return "https://sync.askbible.me";
}

function extractAndStripUrlSsoTicket(): string | null {
  if (typeof window === "undefined" || !window.location) return null;
  try {
    let ticket: string | null = null;
    const rawHash = typeof window.location.hash === "string" ? window.location.hash : "";
    if (rawHash.includes("sso=")) {
      const hp = new URLSearchParams(rawHash.replace(/^#/, ""));
      const val = hp.get("sso");
      if (val) {
        hp.delete("sso");
        const nextHash = hp.toString();
        window.history?.replaceState?.(
          null,
          "",
          `${window.location.pathname || "/"}${window.location.search || ""}${nextHash ? `#${nextHash}` : ""}`,
        );
        if (SSO_TICKET_RE.test(val)) ticket = val.toLowerCase();
      }
    }
    const rawSearch = typeof window.location.search === "string" ? window.location.search : "";
    if (!ticket && rawSearch.includes("sso=")) {
      const sp = new URLSearchParams(rawSearch);
      const val = sp.get("sso");
      if (val) {
        sp.delete("sso");
        const nextSearch = sp.toString();
        window.history?.replaceState?.(
          null,
          "",
          `${window.location.pathname || "/"}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash || ""}`,
        );
        if (SSO_TICKET_RE.test(val)) ticket = val.toLowerCase();
      }
    }
    return ticket;
  } catch {
    return null;
  }
}

export async function decorateSiblingAppSsoUrl(targetUrl: string): Promise<string> {
  const stored = readStoredAskbibleWebSession();
  if (!stored?.sessionToken) return targetUrl;
  try {
    const u = new URL(targetUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return targetUrl;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 1500) : undefined;
    const res = await fetch(`${syncApiBase()}/v1/auth/sso/ticket`, {
      method: "POST",
      credentials: "include",
      headers: {
        Authorization: `Bearer ${stored.sessionToken}`,
        Accept: "application/json",
      },
      ...(ctrl ? { signal: ctrl.signal } : {}),
    }).finally(() => {
      if (timer) clearTimeout(timer);
    });
    if (!res.ok) return targetUrl;
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; ticket?: string };
    if (!data?.ok || !data.ticket || !SSO_TICKET_RE.test(data.ticket)) return targetUrl;
    const hp = new URLSearchParams(u.hash.replace(/^#/, ""));
    hp.set("sso", data.ticket);
    u.hash = hp.toString();
    return u.toString();
  } catch {
    return targetUrl;
  }
}

function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return "web-ephemeral";
  }
}

export function readStoredAskbibleWebSession(): AskbibleWebSession | null {
  if (memorySession) return memorySession;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AskbibleWebSession> | null;
    if (!parsed?.sessionToken || !parsed.user?.id || !parsed.user?.email) return null;
    const expMs = Date.parse(parsed.expiresAt || "");
    if (Number.isFinite(expMs) && expMs <= Date.now()) {
      clearStoredAskbibleWebSession(false);
      return null;
    }
    return {
      sessionToken: parsed.sessionToken,
      expiresAt: parsed.expiresAt || new Date(Date.now() + 86400_000).toISOString(),
      user: {
        id: parsed.user.id,
        email: parsed.user.email,
        name: parsed.user.name || parsed.user.email.split("@")[0] || parsed.user.email,
        locale: parsed.user.locale ?? null,
        isAdmin: Boolean(parsed.user.isAdmin),
        createdAt: parsed.user.createdAt ?? null,
      },
    };
  } catch {
    return null;
  }
}

function writeStoredAskbibleWebSession(session: AskbibleWebSession, emit = true, syncNative = true): void {
  memorySession = session;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Keep in-memory session when browser storage quota is full
    }
  }
  if (emit && syncNative) {
    syncSessionToNativeBridge(session);
  }
  if (emit) {
    authListeners.forEach((fn) => fn("SIGNED_IN", session));
  }
}

function clearStoredAskbibleWebSession(emit = true): void {
  memorySession = null;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  if (emit) {
    authListeners.forEach((fn) => fn("SIGNED_OUT", null));
  }
}

/**
 * 原生壳（iOS / Android）登录后，把原生会话同步成网页会话：WebView 里的读经同步只认网页会话令牌，
 * 不接过来就会「登录了但没有同步」。令牌没变时不发事件，避免 refresh 循环。
 */
export function adoptNativeAskbibleSession(input: {
  sessionToken: string;
  expiresAt?: string | null;
  user: { id: string; email: string; name?: string; locale?: string | null; isAdmin?: boolean; createdAt?: string | null };
}): void {
  const current = readStoredAskbibleWebSession();
  const changed = current?.sessionToken !== input.sessionToken || current?.user.id !== input.user.id;
  writeStoredAskbibleWebSession(
    {
      sessionToken: input.sessionToken,
      expiresAt: input.expiresAt || current?.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
      user: {
        id: input.user.id,
        email: input.user.email,
        name: input.user.name || input.user.email.split("@")[0] || input.user.email,
        locale: input.user.locale ?? null,
        isAdmin: Boolean(input.user.isAdmin),
        createdAt: input.user.createdAt ?? null,
      },
    },
    changed,
    false,
  );
}

/** 原生已退出时清掉网页会话（本来就没有则不发事件） */
export function dropNativeAskbibleSession(): void {
  if (readStoredAskbibleWebSession()) clearStoredAskbibleWebSession(true);
}

export function subscribeAskbibleWebAuth(
  fn: (event: "SIGNED_IN" | "SIGNED_OUT", session: AskbibleWebSession | null) => void,
): () => void {
  authListeners.add(fn);
  return () => {
    authListeners.delete(fn);
  };
}

export async function fetchAskbibleWebSessionUser(): Promise<{
  configured: boolean;
  user: AskbibleWebUser | null;
}> {
  const urlTicket = extractAndStripUrlSsoTicket();
  if (urlTicket) {
    try {
      const exRes = await fetch(`${ssoCookieApiBase()}/v1/auth/sso/exchange`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          ticket: urlTicket,
          deviceId: getOrCreateDeviceId(),
          deviceName: typeof navigator !== "undefined" ? navigator.platform || "Browser" : "Browser",
          platform: "web-sso",
        }),
      });
      if (exRes.ok) {
        const exData = (await exRes.json().catch(() => ({}))) as {
          ok?: boolean;
          sessionToken?: string;
          expiresAt?: string;
          user?: AskbibleWebUser;
        };
        if (exData?.ok && exData.sessionToken && exData.user?.id) {
          const prev = readStoredAskbibleWebSession();
          const changed = prev?.sessionToken !== exData.sessionToken || prev?.user.id !== exData.user.id;
          const nextSess: AskbibleWebSession = {
            sessionToken: exData.sessionToken,
            expiresAt: exData.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
            user: {
              id: exData.user.id,
              email: exData.user.email,
              name: exData.user.name || exData.user.email.split("@")[0] || exData.user.email,
              locale: exData.user.locale ?? null,
              isAdmin: Boolean(exData.user.isAdmin),
              createdAt: exData.user.createdAt ?? null,
            },
          };
          writeStoredAskbibleWebSession(nextSess, changed);
          return { configured: true, user: nextSess.user };
        }
      }
    } catch {
      // Fall through to normal SSO / stored session check
    }
  }

  const stored = readStoredAskbibleWebSession();
  const isNativeWebView =
    typeof document !== "undefined" && document.documentElement?.getAttribute("data-native-shell") === "1";

  if (!stored) {
    if (!isNativeWebView && typeof window !== "undefined" && window.location) {
      try {
        const ssoRes = await fetch(`${ssoCookieApiBase()}/v1/auth/sso`, {
          method: "GET",
          credentials: "include",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (ssoRes.ok) {
          const ssoData = (await ssoRes.json().catch(() => ({}))) as {
            ok?: boolean;
            signedIn?: boolean;
            sessionToken?: string;
            expiresAt?: string;
            user?: AskbibleWebUser;
          };
          if (ssoData?.ok && ssoData.signedIn && ssoData.sessionToken && ssoData.user?.id) {
            const adopted: AskbibleWebSession = {
              sessionToken: ssoData.sessionToken,
              expiresAt: ssoData.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
              user: {
                id: ssoData.user.id,
                email: ssoData.user.email,
                name: ssoData.user.name || ssoData.user.email.split("@")[0] || ssoData.user.email,
                locale: ssoData.user.locale ?? null,
                isAdmin: Boolean(ssoData.user.isAdmin),
                createdAt: ssoData.user.createdAt ?? null,
              },
            };
            writeStoredAskbibleWebSession(adopted, true);
            return { configured: true, user: adopted.user };
          }
        }
      } catch {
        // Offline or non-browser test mock: stay signed out quietly
      }
    }
    return { configured: true, user: null };
  }

  try {
    const res = await fetch(`${syncApiBase()}/v1/auth/session`, {
      method: "GET",
      credentials: "include",
      headers: {
        Authorization: `Bearer ${stored.sessionToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (res.status === 401 || res.status === 403) {
      // Only clear if the active stored token hasn't been replaced by a newer login while in flight
      if (readStoredAskbibleWebSession()?.sessionToken === stored.sessionToken) {
        clearStoredAskbibleWebSession(true);
      }
      return { configured: true, user: null };
    }

    if (!res.ok) {
      // Transient 429 / 5xx network hiccup: keep cached local session alive
      return { configured: true, user: stored.user };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      expiresAt?: string;
      user?: AskbibleWebUser;
    };
    if (!data?.ok || !data.user?.id) {
      return { configured: true, user: stored.user };
    }
    const updated: AskbibleWebSession = {
      sessionToken: stored.sessionToken,
      expiresAt: data.expiresAt || stored.expiresAt,
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name || stored.user.name,
        locale: data.user.locale ?? stored.user.locale ?? null,
        isAdmin: Boolean(data.user.isAdmin),
        createdAt: data.user.createdAt ?? stored.user.createdAt ?? null,
      },
    };
    if (readStoredAskbibleWebSession()?.sessionToken === stored.sessionToken) {
      writeStoredAskbibleWebSession(updated, false);
      if (!isNativeWebView && typeof window !== "undefined" && window.location) {
        void fetch(`${ssoCookieApiBase()}/v1/auth/sso`, {
          method: "GET",
          credentials: "include",
          headers: { Authorization: `Bearer ${stored.sessionToken}`, Accept: "application/json" },
          cache: "no-store",
        }).catch(() => {});
      }
    }
    return { configured: true, user: updated.user };
  } catch {
    // Offline or DNS issue: keep local session so user stays signed in offline
    return { configured: true, user: stored.user };
  }
}

export async function signInAskbibleWebWithOtp(
  email: string,
  locale?: string,
): Promise<{ ok: true; pendingId?: string; pick?: number } | { ok: false; error: string; status?: number }> {
  const trimmed = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { ok: false, error: "invalid_email", status: 400 };
  }
  try {
    const res = await fetch(`${syncApiBase()}/v1/auth/otp/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: trimmed, locale, link: true }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      error?: string;
      pendingId?: string;
      pick?: number;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.code === "invalid_email" ? "invalid_email" : data.error || "otp_send_failed",
        status: res.status,
      };
    }
    return {
      ok: true,
      ...(typeof data.pendingId === "string" ? { pendingId: data.pendingId } : {}),
      ...(typeof data.pick === "number" ? { pick: data.pick } : {}),
    };
  } catch {
    return { ok: false, error: "network_error" };
  }
}

export async function verifyAskbibleWebOtp(input: {
  email: string;
  token: string;
  locale?: string;
}): Promise<{ ok: true } | { ok: false; error: string; status?: number }> {
  const email = input.email.trim().toLowerCase();
  const code = input.token.trim().replace(/\D/g, "");
  if (!email || code.length !== 6) {
    return { ok: false, error: "invalid_otp", status: 400 };
  }
  try {
    const res = await fetch(`${syncApiBase()}/v1/auth/otp/verify`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        email,
        code,
        locale: input.locale,
        deviceId: getOrCreateDeviceId(),
        deviceName: typeof navigator !== "undefined" ? navigator.platform || "Browser" : "Browser",
        platform: "web",
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sessionToken?: string;
      expiresAt?: string;
      user?: AskbibleWebUser;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.sessionToken || !data.user?.id) {
      return { ok: false, error: data.error || "invalid_otp", status: res.status };
    }
    writeStoredAskbibleWebSession({
      sessionToken: data.sessionToken,
      expiresAt: data.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name || data.user.email.split("@")[0] || data.user.email,
        locale: data.user.locale ?? null,
        isAdmin: Boolean(data.user.isAdmin),
        createdAt: data.user.createdAt ?? null,
      },
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "network_error" };
  }
}

/**
 * 邮件「确认登录」后原窗口轮询（JoshLabs 邮箱登录标准）：每 2 秒调一次。
 * 409 link_pending → "pending"；401 link_login_expired → "expired"（停止轮询，提示输验证码或重发）。
 */
export async function pollAskbibleWebEmailLink(input: {
  pendingId: string;
  locale?: string;
}): Promise<"ok" | "pending" | "expired" | "network_error"> {
  try {
    const res = await fetch(`${syncApiBase()}/v1/auth/otp/verify`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        pendingId: input.pendingId,
        locale: input.locale,
        deviceId: getOrCreateDeviceId(),
        deviceName: typeof navigator !== "undefined" ? navigator.platform || "Browser" : "Browser",
        platform: "web",
      }),
    });
    if (res.status === 409) return "pending";
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sessionToken?: string;
      expiresAt?: string;
      user?: AskbibleWebUser;
    };
    if (!res.ok || !data.ok || !data.sessionToken || !data.user?.id) return "expired";
    writeStoredAskbibleWebSession({
      sessionToken: data.sessionToken,
      expiresAt: data.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name || data.user.email.split("@")[0] || data.user.email,
        locale: data.user.locale ?? null,
        isAdmin: Boolean(data.user.isAdmin),
        createdAt: data.user.createdAt ?? null,
      },
    });
    return "ok";
  } catch {
    return "network_error";
  }
}

export async function signOutAskbibleWeb(expectedUserId?: string): Promise<void> {
  const stored = readStoredAskbibleWebSession();
  if (!stored) return;
  if (expectedUserId && stored.user.id !== expectedUserId) return;
  clearStoredAskbibleWebSession(true);
  try {
    await fetch(`${ssoCookieApiBase()}/v1/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: { Authorization: `Bearer ${stored.sessionToken}` },
    });
  } catch {
    // Local session is already cleared; remote token can expire naturally
  }
}

export async function deleteAskbibleWebAccount(): Promise<
  { ok: true } | { ok: false; error: string; code?: string }
> {
  const stored = readStoredAskbibleWebSession();
  if (!stored) {
    return { ok: false, error: "未登录或登录已过期。", code: "unauthorized" };
  }
  try {
    const res = await fetch(`${syncApiBase()}/v1/auth/account`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${stored.sessionToken}`,
        Accept: "application/json",
      },
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || "注销失败，请稍后重试。",
        code: data.code,
      };
    }
    if (readStoredAskbibleWebSession()?.sessionToken === stored.sessionToken) {
      clearStoredAskbibleWebSession(true);
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "网络异常，未能连接服务器。", code: "network_error" };
  }
}
