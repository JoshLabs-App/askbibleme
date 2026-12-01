/* AskBible.me · Web 端后台 OPFS + SQLite WASM 全离线引擎 Worker
 * - 运行于独立 Web Worker 线程，主线程零内存与帧率阻塞；
 * - 优先使用现代浏览器 Origin Private File System (OPFS) 持久化 .sqlite 二进制库，无痕模式自动回退 IndexedDB；
 * - 严格校验 SQLite 16 字节魔数头 ("SQLite format 3\0") 防截断损坏；
 * - 媒体与离线包严格从 R2 (media.askbible.me / r2.dev) 拉取，不压主站带宽。
 */

/* global importScripts, initSqlJs */

const R2_BASES = [
  "https://media.askbible.me",
  "https://pub-f30fb48025d841f09c37bb9b52df5354.r2.dev",
];

const DB_FILE_MAP = {
  "cuv-simp": "bible/cuv-simp.sqlite",
  "cuv-trad": "bible/cuv-trad.sqlite",
  "web-en": "bible/web-en.sqlite",
  "ust-en": "bible/ust-en.sqlite",
  "info-edition": "bible/info-edition.sqlite",
};

const IDB_NAME = "askbible-opfs-fallback-v1";
const IDB_STORE = "sqlite-blobs";

let sqlPromise = null;
const openDbs = new Map();
const loadingPromises = new Map();

function hasValidSqliteHeader(bytes) {
  if (!bytes || bytes.byteLength < 100) return false;
  const magic = "SQLite format 3\0";
  for (let i = 0; i < magic.length; i++) {
    if (bytes[i] !== magic.charCodeAt(i)) return false;
  }
  return true;
}

async function ensureSqlEngine() {
  if (!sqlPromise) {
    sqlPromise = (async () => {
      importScripts("/vendor/sql-wasm-browser.js");
      return initSqlJs({
        locateFile: () => "/vendor/sql-wasm-browser.wasm",
      });
    })();
  }
  return sqlPromise;
}

async function readFromOpfs(fileName) {
  if (!self.navigator?.storage?.getDirectory) return null;
  try {
    const root = await self.navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle("askbible-sqlite", { create: true });
    const fh = await dir.getFileHandle(fileName, { create: false });
    const file = await fh.getFile();
    const buf = new Uint8Array(await file.arrayBuffer());
    return hasValidSqliteHeader(buf) ? buf : null;
  } catch {
    return null;
  }
}

async function writeToOpfs(fileName, bytes) {
  if (!self.navigator?.storage?.getDirectory) return false;
  try {
    const root = await self.navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle("askbible-sqlite", { create: true });
    const fh = await dir.getFileHandle(fileName, { create: true });
    if (typeof fh.createWritable === "function") {
      const writable = await fh.createWritable();
      await writable.write(bytes);
      await writable.close();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function openIdb() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readFromIdb(fileName) {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(fileName);
      req.onsuccess = () => {
        const res = req.result;
        if (res instanceof Uint8Array && hasValidSqliteHeader(res)) {
          resolve(res);
        } else if (res instanceof ArrayBuffer) {
          const arr = new Uint8Array(res);
          resolve(hasValidSqliteHeader(arr) ? arr : null);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIdb(fileName, bytes) {
  const db = await openIdb();
  if (!db) return;
  await new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(bytes, fileName);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function fetchSqliteBytes(relPath) {
  for (const base of R2_BASES) {
    try {
      const res = await fetch(`${base}/${relPath}`, { mode: "cors" });
      if (!res.ok) continue;
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (hasValidSqliteHeader(bytes)) return bytes;
    } catch {
      // Try fallback R2 endpoint
    }
  }
  return null;
}

async function loadDatabase(dbId, allowNetworkDownload = true) {
  if (openDbs.has(dbId)) return openDbs.get(dbId);
  if (loadingPromises.has(dbId)) return loadingPromises.get(dbId);

  const relPath = DB_FILE_MAP[dbId];
  if (!relPath) return null;
  const safeName = `${dbId}.sqlite`;

  const job = (async () => {
    const SQL = await ensureSqlEngine();
    let bytes = (await readFromOpfs(safeName)) || (await readFromIdb(safeName));
    if (!bytes && allowNetworkDownload) {
      bytes = await fetchSqliteBytes(relPath);
      if (bytes) {
        const wroteOpfs = await writeToOpfs(safeName, bytes);
        if (!wroteOpfs) {
          await writeToIdb(safeName, bytes);
        }
      }
    }
    if (!bytes) return null;
    const db = new SQL.Database(bytes);
    openDbs.set(dbId, db);
    return db;
  })();

  loadingPromises.set(dbId, job);
  try {
    return await job;
  } finally {
    loadingPromises.delete(dbId);
  }
}

async function handleRequest(method, params) {
  if (method === "warmup") {
    const id = params?.translationId || "cuv-simp";
    const db = await loadDatabase(id, true);
    void loadDatabase("info-edition", true);
    return { ready: Boolean(db), translationId: id };
  }

  if (method === "hasDb") {
    const id = params?.id || "cuv-simp";
    const db = await loadDatabase(id, false);
    return { ready: Boolean(db) };
  }

  if (method === "downloadDb") {
    const id = params?.id || "cuv-simp";
    const db = await loadDatabase(id, true);
    return { ok: Boolean(db), id };
  }

  if (method === "getChapter") {
    const db = await loadDatabase(params.translationId, Boolean(params.allowDownload));
    if (!db) return null;
    const stmt = db.prepare(
      "SELECT verse, text, flags, theme_repeat_count FROM verse WHERE book_id = ? AND chapter = ? ORDER BY verse ASC",
    );
    stmt.bind([String(params.bookId).toUpperCase(), Number(params.chapter)]);
    const verses = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      verses.push({
        verse: Number(row.verse),
        text: String(row.text || ""),
        redLetter: (Number(row.flags || 0) & 1) !== 0,
      });
    }
    stmt.free();
    return verses.length > 0 ? { verses } : null;
  }

  if (method === "search") {
    const db = await loadDatabase(params.translationId, true);
    if (!db) return { hits: [] };
    const q = `%${String(params.keyword || "").trim()}%`;
    const limit = Math.max(1, Math.min(100, Number(params.limit) || 50));
    const stmt = db.prepare(
      "SELECT book_id, chapter, verse, text FROM verse WHERE text LIKE ? LIMIT ?",
    );
    stmt.bind([q, limit]);
    const hits = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      hits.push({
        translationId: params.translationId,
        bookId: String(row.book_id),
        chapter: Number(row.chapter),
        verse: Number(row.verse),
        text: String(row.text || ""),
      });
    }
    stmt.free();
    return { hits };
  }

  if (method === "getInfoEdition") {
    const db = await loadDatabase("info-edition", Boolean(params.allowDownload));
    if (!db) return null;
    const stmt = db.prepare(
      "SELECT role_id, payload FROM chapter WHERE book_id = ? AND chapter = ?",
    );
    stmt.bind([String(params.bookId).toUpperCase(), Number(params.chapter)]);
    const out = {};
    while (stmt.step()) {
      const row = stmt.getAsObject();
      const roleId = String(row.role_id || "");
      try {
        const parsed = JSON.parse(String(row.payload || "{}"));
        if (roleId === "role_356f0ffb") out.exploreMarkdown = parsed.markdown || null;
        if (roleId === "info_edition_v1") out.infoMarkdown = parsed.markdown || null;
        if (roleId === "info_edition_v1_en") out.infoEnMarkdown = parsed.markdown || null;
      } catch {
        // Ignore malformed row
      }
    }
    stmt.free();
    return Object.keys(out).length > 0 ? out : null;
  }

  return null;
}

self.onmessage = async (event) => {
  const { id, method, params } = event.data || {};
  if (!id || !method) return;
  try {
    const result = await handleRequest(method, params || {});
    self.postMessage({ id, ok: true, result });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
