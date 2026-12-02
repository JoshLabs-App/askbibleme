const DB_NAME = "selah-device-music-v1";
const DB_VERSION = 1;
const STORE = "tracks";

type DeviceMusicTrackMeta = {
  id: string;
  name: string;
  mime: string;
  size: number;
  addedAt: number;
};

type DeviceMusicTrackRow = DeviceMusicTrackMeta & { blob: Blob };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("indexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error ?? new Error("indexedDB open failed"));
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
  });
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("idb request failed"));
  });
}


export async function getDeviceTrackBlob(id: string): Promise<Blob | null> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readonly");
  const row = (await idbReq(tx.objectStore(STORE).get(id))) as DeviceMusicTrackRow | undefined;
  db.close();
  return row?.blob ?? null;
}

const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|opus|webm|flac)$/i;

