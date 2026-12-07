import { normalizeMusicAlbumLabel } from "@/lib/music/album-playback";

export const MUSIC_SHUFFLE_BAG_STORAGE_KEY = "askbible.music.shuffle-bag.v1";

export type MusicShuffleAlbumBag = {
  order: string[];
  cursor: number;
  lastPlayedId?: string;
};

export type MusicShuffleBagStoreV1 = {
  v: 1;
  albums: Record<string, MusicShuffleAlbumBag>;
};

export type ShuffleRng = () => number;

function cleanIds(trackIds: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of trackIds) {
    const id = raw.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function fisherYates(items: readonly string[], rng: ShuffleRng): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const r = Math.min(Math.max(0, rng()), 0.999999999);
    const j = Math.floor(r * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function shuffleAvoidingFirst(
  items: readonly string[],
  avoidFirstId: string | undefined,
  rng: ShuffleRng,
): string[] {
  const arr = fisherYates(items, rng);
  if (arr.length >= 2 && avoidFirstId && arr[0] === avoidFirstId) {
    const r = Math.min(Math.max(0, rng()), 0.999999999);
    const swapIdx = 1 + Math.floor(r * (arr.length - 1));
    const tmp = arr[0]!;
    arr[0] = arr[swapIdx]!;
    arr[swapIdx] = tmp;
  }
  return arr;
}

export function reconcileShuffleBagEntry(
  trackIds: readonly string[],
  entry: MusicShuffleAlbumBag | undefined,
  rng: ShuffleRng = Math.random,
): MusicShuffleAlbumBag {
  const validIds = cleanIds(trackIds);
  if (validIds.length === 0) {
    return {
      order: [],
      cursor: -1,
      ...(entry?.lastPlayedId ? { lastPlayedId: entry.lastPlayedId } : {}),
    };
  }
  const validSet = new Set(validIds);
  const rawOrder = Array.isArray(entry?.order) ? entry.order : [];
  let cursor =
    typeof entry?.cursor === "number" && Number.isInteger(entry.cursor) ? entry.cursor : -1;

  const seenInOrder = new Set<string>();
  const keptOrder: string[] = [];
  let nextCursor = cursor;

  for (let i = 0; i < rawOrder.length; i += 1) {
    const id = typeof rawOrder[i] === "string" ? rawOrder[i]!.trim() : "";
    if (!id || !validSet.has(id) || seenInOrder.has(id)) {
      if (i <= cursor) nextCursor -= 1;
      continue;
    }
    seenInOrder.add(id);
    keptOrder.push(id);
  }

  if (keptOrder.length === 0) {
    const order = shuffleAvoidingFirst(validIds, entry?.lastPlayedId, rng);
    return {
      order,
      cursor: -1,
      ...(entry?.lastPlayedId ? { lastPlayedId: entry.lastPlayedId } : {}),
    };
  }

  cursor = Math.max(-1, Math.min(nextCursor, keptOrder.length - 1));
  const missingIds = validIds.filter((id) => !seenInOrder.has(id));
  for (const id of missingIds) {
    const minInsert = Math.min(Math.max(cursor + 1, 0), keptOrder.length);
    const span = keptOrder.length - minInsert + 1;
    const r = Math.min(Math.max(0, rng()), 0.999999999);
    const insertAt = minInsert + Math.floor(r * span);
    keptOrder.splice(insertAt, 0, id);
  }

  return {
    order: keptOrder,
    cursor,
    ...(entry?.lastPlayedId ? { lastPlayedId: entry.lastPlayedId } : {}),
  };
}

export function advanceShuffleBagEntry(
  trackIds: readonly string[],
  entry: MusicShuffleAlbumBag | undefined,
  opts: { wrap: boolean },
  rng: ShuffleRng = Math.random,
): { trackId: string | null; entry: MusicShuffleAlbumBag } {
  const bag = reconcileShuffleBagEntry(trackIds, entry, rng);
  if (bag.order.length === 0) {
    return { trackId: null, entry: bag };
  }
  const nextCursor = bag.cursor + 1;
  if (nextCursor < bag.order.length) {
    const trackId = bag.order[nextCursor]!;
    return {
      trackId,
      entry: {
        order: bag.order,
        cursor: nextCursor,
        lastPlayedId: trackId,
      },
    };
  }
  if (!opts.wrap) {
    return { trackId: null, entry: bag };
  }
  if (bag.order.length === 1) {
    const trackId = bag.order[0]!;
    return {
      trackId,
      entry: {
        order: bag.order,
        cursor: 0,
        lastPlayedId: trackId,
      },
    };
  }
  const avoidFirst = bag.lastPlayedId ?? bag.order[bag.order.length - 1];
  const newOrder = shuffleAvoidingFirst(bag.order, avoidFirst, rng);
  const trackId = newOrder[0]!;
  return {
    trackId,
    entry: {
      order: newOrder,
      cursor: 0,
      lastPlayedId: trackId,
    },
  };
}

export function retreatShuffleBagEntry(
  trackIds: readonly string[],
  entry: MusicShuffleAlbumBag | undefined,
  rng: ShuffleRng = Math.random,
): { trackId: string | null; entry: MusicShuffleAlbumBag } {
  const bag = reconcileShuffleBagEntry(trackIds, entry, rng);
  if (bag.order.length === 0) {
    return { trackId: null, entry: bag };
  }
  const prevCursor = bag.cursor > 0 ? bag.cursor - 1 : bag.order.length - 1;
  const trackId = bag.order[prevCursor]!;
  return {
    trackId,
    entry: {
      order: bag.order,
      cursor: prevCursor,
      lastPlayedId: trackId,
    },
  };
}

export function syncSelectedShuffleBagEntry(
  trackIds: readonly string[],
  entry: MusicShuffleAlbumBag | undefined,
  selectedId: string,
  rng: ShuffleRng = Math.random,
): MusicShuffleAlbumBag {
  const bag = reconcileShuffleBagEntry(trackIds, entry, rng);
  const cleanSelected = selectedId.trim();
  if (!cleanSelected || bag.order.length === 0) return bag;
  const pos = bag.order.indexOf(cleanSelected);
  if (pos < 0) return bag;
  return {
    order: bag.order,
    cursor: pos,
    lastPlayedId: cleanSelected,
  };
}

export function peekNextShuffleBagEntry(
  trackIds: readonly string[],
  entry: MusicShuffleAlbumBag | undefined,
): string | null {
  if (!entry || !Array.isArray(entry.order)) return null;
  const validSet = new Set(cleanIds(trackIds));
  const cursor = typeof entry.cursor === "number" && Number.isInteger(entry.cursor) ? entry.cursor : -1;
  const nextCursor = cursor + 1;
  if (nextCursor < 0 || nextCursor >= entry.order.length) return null;
  const nextId = typeof entry.order[nextCursor] === "string" ? entry.order[nextCursor]!.trim() : "";
  if (!nextId || !validSet.has(nextId)) return null;
  return nextId;
}

export function readMusicShuffleBagStore(): MusicShuffleBagStoreV1 {
  if (typeof window === "undefined") return { v: 1, albums: {} };
  try {
    const raw = window.localStorage.getItem(MUSIC_SHUFFLE_BAG_STORAGE_KEY);
    if (!raw) return { v: 1, albums: {} };
    const parsed = JSON.parse(raw) as Partial<MusicShuffleBagStoreV1>;
    if (parsed.v !== 1 || !parsed.albums || typeof parsed.albums !== "object") {
      return { v: 1, albums: {} };
    }
    const albums: Record<string, MusicShuffleAlbumBag> = {};
    for (const [k, v] of Object.entries(parsed.albums)) {
      if (!v || typeof v !== "object" || !Array.isArray(v.order)) continue;
      albums[k] = {
        order: v.order.filter((id): id is string => typeof id === "string" && Boolean(id.trim())),
        cursor: typeof v.cursor === "number" && Number.isInteger(v.cursor) ? v.cursor : -1,
        ...(typeof v.lastPlayedId === "string" && v.lastPlayedId.trim()
          ? { lastPlayedId: v.lastPlayedId.trim() }
          : {}),
      };
    }
    return { v: 1, albums };
  } catch {
    return { v: 1, albums: {} };
  }
}

export function writeMusicShuffleBagStore(store: MusicShuffleBagStoreV1): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUSIC_SHUFFLE_BAG_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* ignore storage quota / private mode */
  }
}

export function advanceAlbumShuffleBag(
  album: string,
  trackIds: readonly string[],
  opts: { wrap: boolean } = { wrap: true },
): string | null {
  const key = normalizeMusicAlbumLabel(album);
  const store = readMusicShuffleBagStore();
  const { trackId, entry } = advanceShuffleBagEntry(trackIds, store.albums[key], opts);
  store.albums[key] = entry;
  writeMusicShuffleBagStore(store);
  return trackId;
}

export function retreatAlbumShuffleBag(
  album: string,
  trackIds: readonly string[],
): string | null {
  const key = normalizeMusicAlbumLabel(album);
  const store = readMusicShuffleBagStore();
  const { trackId, entry } = retreatShuffleBagEntry(trackIds, store.albums[key]);
  store.albums[key] = entry;
  writeMusicShuffleBagStore(store);
  return trackId;
}

export function syncSelectedInAlbumShuffleBag(
  album: string,
  trackIds: readonly string[],
  selectedId: string,
): void {
  const key = normalizeMusicAlbumLabel(album);
  const store = readMusicShuffleBagStore();
  store.albums[key] = syncSelectedShuffleBagEntry(trackIds, store.albums[key], selectedId);
  writeMusicShuffleBagStore(store);
}

export function peekNextInAlbumShuffleBag(
  album: string,
  trackIds: readonly string[],
): string | null {
  const key = normalizeMusicAlbumLabel(album);
  const store = readMusicShuffleBagStore();
  return peekNextShuffleBagEntry(trackIds, store.albums[key]);
}
