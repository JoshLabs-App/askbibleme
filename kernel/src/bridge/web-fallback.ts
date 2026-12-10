import type {
  AskBibleBridge,
  AskBibleBridgeEventMap,
  AskBibleBridgeMethodMap,
  AudioStateSnapshot,
  AudioStreamKind,
  AuthSession,
  BridgeEventName,
  BridgeMethodName,
  PackStatus,
  ThemeMode,
} from "./contracts";
import { createBibleRepo } from "./bible-repo";
import { isWebOpfsReady } from "./opfs-sqlite-client";
import { SCRIPTURE_BOOKS } from "../data/books";
import { advanceAlbumShuffleBag } from "@/lib/music/music-shuffle-bag";

const THEME_STORAGE_KEY = "askbible-theme-mode";
const SESSION_STORAGE_KEY = "askbible-web-session";
const REMINDER_STORAGE_KEY = "askbible-reminder-config";
const R2_MEDIA_PRIMARY = "https://media.askbible.me";
const R2_MEDIA_FALLBACK = "https://pub-f30fb48025d841f09c37bb9b52df5354.r2.dev";

// 严格遵守互斥表：音乐↔读经互斥，读经↔金句互斥，音乐与金句可同响
const EXCLUSIVE_WITH: Record<AudioStreamKind, AudioStreamKind[]> = {
  music: ["scripture"],
  scripture: ["music", "verse"],
  verse: ["scripture"],
};

// 默认只播「安静」专辑，绝不混入其它专辑（通过 R2 边缘域名下发，禁止走主站 askbible.me）
export const QUIET_ALBUM_TRACKS = [
  { id: "track-mt391okyjj4i", title: "安静 · 安息在祢恩典中", key: "music/uploads/0e63e309c5fd4e518174ed84ee74b391.mp3" },
  { id: "track-mt4vkhb4aom4", title: "安静 · 柔光之下", key: "music/uploads/60704b4a1e6f4b5cace44946a7a5e7a7.mp3" },
  { id: "track-mt4vkhbu1wrw", title: "安静 · 我来到祢面前", key: "music/uploads/8e06e21df4874da29bf327add75e6ff9.mp3" },
  { id: "track-mt4vkhcg5zla", title: "安静 · 轻柔盼望", key: "music/uploads/248371d04d8c41caab390a6ef34256a0.mp3" },
  { id: "track-mt4vkhd762ua", title: "安静 · 听我的祷告", key: "music/uploads/1f260d08aac74d3c9a0f01459c99232b.mp3" },
  { id: "track-mt4w1bwhs1qa", title: "安静 · 我心依靠祢", key: "music/uploads/3861d48db2a14350a5cb98a749f2346a.mp3" },
] as const;

export function resolveR2MediaUrl(objectKeyOrUrl: string, useFallback = false): string {
  const trimmed = objectKeyOrUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.hostname === "askbible.me" || u.hostname.endsWith(".askbible.me")) {
        if (u.hostname === "media.askbible.me" || u.hostname === "td-audio.askbible.me") {
          return trimmed;
        }
        const cleanKey = u.pathname.replace(/^\/+/, "");
        return `${useFallback ? R2_MEDIA_FALLBACK : R2_MEDIA_PRIMARY}/${cleanKey}`;
      }
      return trimmed;
    } catch {
      return trimmed;
    }
  }
  const cleanKey = trimmed.replace(/^\/+/, "");
  return `${useFallback ? R2_MEDIA_FALLBACK : R2_MEDIA_PRIMARY}/${cleanKey}`;
}

function resolveScriptureAudioUrl(bookId: string, chapter: number, translationId?: string): string {
  const idx = SCRIPTURE_BOOKS.findIndex((b) => b.bookId === bookId.toUpperCase());
  const bookNum = idx >= 0 ? idx + 1 : 43;
  const ch3 = String(Math.max(1, chapter)).padStart(3, "0");
  if (translationId && !translationId.startsWith("cuv")) {
    const book = SCRIPTURE_BOOKS[idx >= 0 ? idx : 42];
    const ord2 = String(bookNum).padStart(2, "0");
    const safeEn = book.bookNameEn.replace(/\s+/g, "");
    if (chapter === 1 && ["PHM", "2JN", "3JN", "JUD"].includes(book.bookId)) {
      return `https://www.audiotreasure.com/content/KJV_AT/${ord2}_${safeEn}.mp3`;
    }
    const stem =
      book.bookId === "JOB"
        ? "18_Job"
        : book.bookId === "SNG"
          ? "22_Song_of_Soloman"
          : `${ord2}_${safeEn}`;
    return `https://www.audiotreasure.com/content/KJV_AT/${stem}${ch3}.mp3`;
  }
  return `https://media.fhl.net/unvdavid/${bookNum}/${bookNum}_${ch3}.mp3`;
}

function createEmptyStream(title: string) {
  return {
    wantPlaying: false,
    isPlaying: false,
    title,
    positionSec: 0,
    durationSec: 0,
  };
}

/** 明暗主题解析：支持 "light" / "dark" / "system"（跟随 prefers-color-scheme）。 */
export function resolveThemeMode(mode: ThemeMode): "light" | "dark" {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export function applyThemeToDocument(mode: ThemeMode): "light" | "dark" {
  const resolved = resolveThemeMode(mode);
  if (typeof document !== "undefined") {
    const isDark = resolved === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.style.colorScheme = resolved;
    const themeBg = getComputedStyle(document.documentElement).getPropertyValue("--ab-bg").trim();
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    for (let i = 0; i < metas.length; i++) {
      const cur = metas[i].getAttribute("content") || "";
      if (cur === "transparent" || /00$/.test(cur)) continue;
      if (themeBg) metas[i].setAttribute("content", themeBg);
    }
  }
  return resolved;
}

export function isDevBundleId(id: string | null | undefined): boolean {
  const v = (id ?? "").trim();
  return !v || v === "dev-local" || v === "development" || v === "unknown" || v.endsWith("-dev");
}

export function createWebFallbackBridge(
  emit: <E extends BridgeEventName>(event: E, payload: AskBibleBridgeEventMap[E]) => void,
  bundleId: string,
  builtAt: string,
): AskBibleBridge {
  if (typeof window !== "undefined") {
    const readSavedMode = (): ThemeMode => {
      try {
        const raw = localStorage.getItem(THEME_STORAGE_KEY);
        if (raw === "dark" || raw === "light" || raw === "system") return raw;
      } catch {
        // Ignore storage errors
      }
      return "system";
    };
    applyThemeToDocument(readSavedMode());
    if (typeof window.matchMedia === "function") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", () => {
        if (readSavedMode() === "system") applyThemeToDocument("system");
      });
    }
  }
  const repo = createBibleRepo(() => false);
  let pendingBundleId: string | null = null;
  let lastCheckedAt: string | null = null;
  let quietTrackIndex = (() => {
    const nextId = advanceAlbumShuffleBag(
      "安静",
      QUIET_ALBUM_TRACKS.map((t) => t.id),
      { wrap: true },
    );
    const idx = nextId ? QUIET_ALBUM_TRACKS.findIndex((t) => t.id === nextId) : -1;
    return idx >= 0 ? idx : 0;
  })();

  function advanceQuietTrackIndex(): number {
    const nextId = advanceAlbumShuffleBag(
      "安静",
      QUIET_ALBUM_TRACKS.map((t) => t.id),
      { wrap: true },
    );
    const idx = nextId ? QUIET_ALBUM_TRACKS.findIndex((t) => t.id === nextId) : -1;
    quietTrackIndex = idx >= 0 ? idx : (quietTrackIndex + 1) % QUIET_ALBUM_TRACKS.length;
    return quietTrackIndex;
  }

  const audioState: AudioStateSnapshot = {
    audibleStreams: [],
    music: createEmptyStream(QUIET_ALBUM_TRACKS[quietTrackIndex].title),
    scripture: createEmptyStream("圣经朗读"),
    verse: createEmptyStream("每日金句"),
    updatedAt: Date.now(),
  };

  // Web 端真实三路独立 HTMLAudioElement（惰性创建，首屏不绑定 src 抢内存）
  const players: Partial<Record<AudioStreamKind, HTMLAudioElement>> = {};

  function recomputeAudibleAndEmit() {
    const order: AudioStreamKind[] = ["music", "scripture", "verse"];
    audioState.audibleStreams = order.filter((k) => audioState[k].isPlaying);
    audioState.updatedAt = Date.now();
    emit("audio.state", {
      audibleStreams: [...audioState.audibleStreams],
      music: { ...audioState.music },
      scripture: { ...audioState.scripture },
      verse: { ...audioState.verse },
      updatedAt: audioState.updatedAt,
    });
  }

  function ensurePlayer(stream: AudioStreamKind): HTMLAudioElement | null {
    if (typeof Audio === "undefined") return null;
    const existing = players[stream];
    if (existing) return existing;
    const el = new Audio();
    el.preload = "metadata";
    el.addEventListener("timeupdate", () => {
      const st = audioState[stream];
      st.positionSec = Number.isFinite(el.currentTime) ? el.currentTime : 0;
      st.durationSec = Number.isFinite(el.duration) ? el.duration : st.durationSec;
      recomputeAudibleAndEmit();
    });
    el.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(el.duration)) {
        audioState[stream].durationSec = el.duration;
        recomputeAudibleAndEmit();
      }
    });
    el.addEventListener("ended", () => {
      if (stream === "music" && audioState.music.wantPlaying) {
        const nextTrack = QUIET_ALBUM_TRACKS[advanceQuietTrackIndex()];
        audioState.music.title = nextTrack.title;
        el.src = resolveR2MediaUrl(nextTrack.key, false);
        void el.play().catch(() => {});
        recomputeAudibleAndEmit();
        return;
      }
      audioState[stream].isPlaying = false;
      audioState[stream].wantPlaying = false;
      recomputeAudibleAndEmit();
    });
    el.addEventListener("error", () => {
      // 若首选 media.askbible.me 波动，自动回落至 r2.dev 公网桶
      if (el.src.includes(R2_MEDIA_PRIMARY)) {
        el.src = el.src.replace(R2_MEDIA_PRIMARY, R2_MEDIA_FALLBACK);
        if (audioState[stream].wantPlaying) {
          void el.play().catch(() => {});
        }
      }
    });
    players[stream] = el;
    return el;
  }

  async function checkManifestUpdate(): Promise<{
    hasUpdate: boolean;
    bundleId: string;
    pendingBundleId: string | null;
  }> {
    lastCheckedAt = new Date().toISOString();
    if (isDevBundleId(bundleId)) {
      return { hasUpdate: false, bundleId, pendingBundleId: null };
    }
    try {
      const res = await fetch("/pack-manifest.json", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { bundleId?: string };
        const remoteId = (data.bundleId ?? "").trim();
        if (remoteId && !isDevBundleId(remoteId) && remoteId !== bundleId) {
          pendingBundleId = remoteId;
          emit("pack.readyToSwap", { bundleId: remoteId });
          return { hasUpdate: true, bundleId, pendingBundleId };
        }
      }
    } catch {
      // Offline: stay completely silent
    }
    return { hasUpdate: false, bundleId, pendingBundleId };
  }

  const handlers: {
    [K in BridgeMethodName]: (
      args: AskBibleBridgeMethodMap[K]["args"],
    ) => Promise<AskBibleBridgeMethodMap[K]["result"]>;
  } = {
    async "audio.intent"(req) {
      if (req.stream === "ambient") {
        return { ...audioState };
      }
      const target = audioState[req.stream];
      const player = ensurePlayer(req.stream);

      if (req.action === "play" || req.action === "resume") {
        for (const conflict of EXCLUSIVE_WITH[req.stream]) {
          audioState[conflict].wantPlaying = false;
          audioState[conflict].isPlaying = false;
          players[conflict]?.pause();
        }
        target.wantPlaying = true;
        target.isPlaying = true;
        if (req.payload?.title) target.title = req.payload.title;
        if (req.payload?.bookId) target.bookId = req.payload.bookId;
        if (req.payload?.chapter) target.chapter = req.payload.chapter;
        if (req.payload?.verse) target.verse = req.payload.verse;

        let nextUrl = req.payload?.url ? resolveR2MediaUrl(req.payload.url) : undefined;
        if (!nextUrl && req.stream === "music") {
          const track = QUIET_ALBUM_TRACKS[quietTrackIndex];
          target.title = req.payload?.title || track.title;
          nextUrl = resolveR2MediaUrl(track.key);
        } else if (!nextUrl && req.stream === "scripture" && target.bookId && target.chapter) {
          nextUrl = resolveScriptureAudioUrl(
            target.bookId,
            target.chapter,
            req.payload?.translationId,
          );
        }

        if (nextUrl) target.url = nextUrl;
        if (player && target.url && req.action === "play") {
          if (player.src !== target.url) {
            player.src = target.url;
            target.positionSec = 0;
          }
          void player.play().catch(() => {});
        } else if (player && req.action === "resume") {
          void player.play().catch(() => {});
        }
      } else if (req.action === "pause" || req.action === "stop") {
        target.wantPlaying = false;
        target.isPlaying = false;
        player?.pause();
        if (req.action === "stop") {
          target.positionSec = 0;
          if (player) player.currentTime = 0;
        }
      } else if (req.action === "seek" && typeof req.payload?.positionSec === "number") {
        target.positionSec = req.payload.positionSec;
        if (player) player.currentTime = req.payload.positionSec;
      } else if (req.action === "next" && req.stream === "music") {
        const track = QUIET_ALBUM_TRACKS[advanceQuietTrackIndex()];
        target.title = track.title;
        target.url = resolveR2MediaUrl(track.key);
        target.wantPlaying = true;
        target.isPlaying = true;
        if (player) {
          player.src = target.url;
          void player.play().catch(() => {});
        }
      }

      recomputeAudibleAndEmit();
      return { ...audioState };
    },

    async "shell.setTab"(args) {
      emit("shell.tabSelected", { tab: args.tab, route: args.route });
      return { ok: true };
    },

    async "reader.openChapter"(args) {
      return { ok: true, bookId: args.bookId, chapter: args.chapter };
    },

    async "shell.setChromeHidden"(args) {
      return { ok: true, hidden: args.hidden };
    },

    async "shell.setTheme"(args) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, args.mode);
      } catch {
        // Ignore storage quota errors
      }
      const resolved = applyThemeToDocument(args.mode);
      return { ok: true, resolved };
    },

    async "shell.haptic"(args) {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        const ms = args.style === "success" ? 18 : args.style === "medium" ? 12 : 6;
        navigator.vibrate(ms);
      }
      return { ok: true };
    },

    async "pack.status"(): Promise<PackStatus> {
      const downloadedTranslations = await repo.getDownloadedTranslationIds();
      return {
        bundleId,
        builtAt,
        pendingBundleId,
        readyToSwap: Boolean(pendingBundleId),
        platform: "web",
        downloadedTranslations,
        lastCheckedAt,
        opfsReady: isWebOpfsReady(),
      };
    },

    async "pack.checkNow"() {
      return checkManifestUpdate();
    },

    async "pack.downloadTranslation"(args) {
      const ids = await repo.markTranslationDownloaded(args.id);
      return { ok: true, id: args.id, cachedCount: ids.length };
    },

    async "pack.commitSwap"() {
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: "SKIP_WAITING" });
        }
      }
      return { ok: true };
    },

    async "pack.bootHealthy"() {
      return { ok: true, verified: true, bundleId };
    },

    async "pack.bootFailed"(args) {
      return { ok: true, reason: args?.reason || "kernel_boot_failed" };
    },

    async "pack.setChannel"(args) {
      const downloadedTranslations = await repo.getDownloadedTranslationIds();
      return {
        bundleId,
        builtAt,
        pendingBundleId,
        readyToSwap: Boolean(pendingBundleId),
        platform: "web",
        downloadedTranslations,
        lastCheckedAt,
        opfsReady: isWebOpfsReady(),
        channel: args?.channel || "stable",
      } as PackStatus;
    },

    async "auth.signIn"(args): Promise<AuthSession> {
      if (args.provider === "email" && args.email && args.code) {
        try {
          const res = await fetch("/api/sync/auth/otp/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: args.email, code: args.code }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              token?: string;
              user?: { id?: string; email?: string };
            };
            const verified: AuthSession = {
              signedIn: true,
              userId: data.user?.id || `email-${args.email}`,
              email: data.user?.email || args.email,
              displayName: (data.user?.email || args.email).split("@")[0],
              provider: "email",
              token: data.token,
            };
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(verified));
            return verified;
          }
        } catch {
          // Fall through to offline local session
        }
      }
      const session: AuthSession = {
        signedIn: true,
        userId: `web-${args.provider}-local`,
        email: args.email || "reader@askbible.me",
        displayName: args.email ? args.email.split("@")[0] : "AskBible 读者",
        provider: args.provider,
      };
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } catch {
        // Ignore
      }
      return session;
    },

    async "auth.setSession"(args): Promise<AuthSession> {
      const session: AuthSession = {
        signedIn: true,
        userId: args.user.id,
        email: args.user.email,
        displayName: args.user.name || args.user.email.split("@")[0] || args.user.email,
        provider: "email",
        token: args.sessionToken,
      };
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } catch {
        // Ignore
      }
      return session;
    },

    async "auth.getSession"(): Promise<AuthSession> {
      try {
        const raw = localStorage.getItem(SESSION_STORAGE_KEY);
        if (raw) return JSON.parse(raw) as AuthSession;
      } catch {
        // Ignore
      }
      return { signedIn: false };
    },

    async "auth.signOut"() {
      try {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      } catch {
        // Ignore
      }
      return { ok: true };
    },

    async "sys.getReminder"() {
      try {
        const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { enabled?: boolean; hour?: number; minute?: number };
          return {
            ok: true,
            enabled: Boolean(parsed.enabled),
            hour: typeof parsed.hour === "number" ? parsed.hour : 7,
            minute: typeof parsed.minute === "number" ? parsed.minute : 0,
          };
        }
      } catch {
        // Ignore
      }
      return { ok: true, enabled: false, hour: 7, minute: 0 };
    },

    async "sys.setReminder"(args) {
      try {
        localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(args));
      } catch {
        // Ignore
      }
      return { ok: true, ...args };
    },

    async "sys.syncWidget"() {
      return { ok: true };
    },

    async "sys.shareImage"(args) {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        try {
          if (args.dataUrl) {
            const blob = await (await fetch(args.dataUrl)).blob();
            const file = new File([blob], "askbible-verse.png", { type: "image/png" });
            if (navigator.canShare?.({ files: [file] })) {
              await navigator.share({ files: [file], text: args.text, title: "AskBible.me" });
              return { ok: true, method: "web-share" };
            }
          }
          await navigator.share({ text: args.text, title: "AskBible.me" });
          return { ok: true, method: "web-share" };
        } catch {
          // User cancelled or unsupported
        }
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(args.text).catch(() => {});
        return { ok: true, method: "clipboard" };
      }
      return { ok: true, method: "clipboard" };
    },

    // O-71：网页版没有远程推送（以后要做走 Web Push，再在这里接）
    async "push.register"() {
      return { status: "unsupported", platform: "web" };
    },

    async "push.getToken"() {
      return { permission: "unsupported", platform: "web" };
    },

    async "sys.notificationPermission"(args) {
      if (typeof Notification === "undefined") return { granted: false };
      if (args?.request && Notification.permission === "default") {
        const res = await Notification.requestPermission().catch(() => "denied" as NotificationPermission);
        return { granted: res === "granted" };
      }
      return { granted: Notification.permission === "granted" };
    },

    async "shell.capabilities"() {
      return { platform: "web", methods: Object.keys(handlers) };
    },
  };

  return {
    call(method, ...rest) {
      const fn = handlers[method] as (arg: unknown) => Promise<unknown>;
      return fn(rest[0]) as ReturnType<AskBibleBridge["call"]>;
    },
  };
}
