import type { BibleSearchHit, BibleVerse, PostReadingEditionData } from "./contracts";
import { runWhenIdle } from "../utils/view-transition";

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let callSeq = 0;
let opfsWarmReady = false;
const pendingMap = new Map<string, PendingCall>();

function getWorker(): Worker | null {
  if (workerFailed || typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }
  if (workerInstance) return workerInstance;
  try {
    const w = new Worker("/opfs-sqlite-worker.js");
    w.onmessage = (e: MessageEvent<{ id?: string; ok?: boolean; result?: unknown; error?: string }>) => {
      const msg = e.data;
      if (!msg?.id) return;
      const entry = pendingMap.get(msg.id);
      if (!entry) return;
      pendingMap.delete(msg.id);
      if (msg.ok) entry.resolve(msg.result);
      else entry.reject(new Error(msg.error || "opfs_worker_error"));
    };
    w.onerror = () => {
      workerFailed = true;
      workerInstance = null;
    };
    workerInstance = w;
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

function callOpfsWorker<T>(method: string, params: Record<string, unknown>, timeoutMs = 12000): Promise<T | null> {
  const w = getWorker();
  if (!w) return Promise.resolve(null);
  const id = `opfs_${++callSeq}`;
  return new Promise<T | null>((resolve) => {
    const timer = window.setTimeout(() => {
      pendingMap.delete(id);
      resolve(null);
    }, timeoutMs);

    pendingMap.set(id, {
      resolve: (val) => {
        window.clearTimeout(timer);
        resolve((val as T) ?? null);
      },
      reject: () => {
        window.clearTimeout(timer);
        resolve(null);
      },
    });
    w.postMessage({ id, method, params });
  });
}

export function scheduleWebOpfsWarmup(translationId = "cuv-simp"): void {
  if (typeof window === "undefined") return;
  runWhenIdle(() => {
    void callOpfsWorker<{ ready?: boolean }>("warmup", { translationId }, 45000).then((res) => {
      if (res?.ready) opfsWarmReady = true;
    });
  }, 1800);
}

export function isWebOpfsReady(): boolean {
  return opfsWarmReady;
}

export async function opfsGetChapter(
  translationId: string,
  bookId: string,
  chapter: number,
  allowDownload = false,
): Promise<BibleVerse[] | null> {
  const res = await callOpfsWorker<{ verses?: BibleVerse[] }>(
    "getChapter",
    { translationId, bookId, chapter, allowDownload },
    allowDownload ? 25000 : 1200,
  );
  return res?.verses?.length ? res.verses : null;
}

export async function opfsSearch(
  translationId: string,
  keyword: string,
  limit = 50,
): Promise<BibleSearchHit[] | null> {
  const res = await callOpfsWorker<{ hits?: BibleSearchHit[] }>(
    "search",
    { translationId, keyword, limit },
    20000,
  );
  return res?.hits ?? null;
}

export async function opfsDownloadTranslation(translationId: string): Promise<boolean> {
  const res = await callOpfsWorker<{ ok?: boolean }>("downloadDb", { id: translationId }, 60000);
  if (res?.ok) opfsWarmReady = true;
  return Boolean(res?.ok);
}

export async function opfsGetInfoEdition(
  bookId: string,
  chapter: number,
  allowDownload = false,
): Promise<PostReadingEditionData | null> {
  return callOpfsWorker<PostReadingEditionData>(
    "getInfoEdition",
    { bookId, chapter, allowDownload },
    allowDownload ? 25000 : 1200,
  );
}
