const memoryFallback: Record<string, string> = {};

const IDB_NAME = 'gitstream_mv_store';
const IDB_STORE = 'kv';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbRemove(key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function safeStorageGet(key: string, fallback = ''): string {
  try {
    const val = window.localStorage.getItem(key);
    if (val !== null) return val;
  } catch {
    // localStorage unavailable in sandboxed context
  }
  try {
    const sval = window.sessionStorage.getItem(key);
    if (sval !== null) return sval;
  } catch {
    // sessionStorage unavailable
  }
  return key in memoryFallback ? memoryFallback[key] : fallback;
}

export function safeStorageSet(key: string, value: string): void {
  memoryFallback[key] = value;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore
  }
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // ignore
  }
  void idbSet(key, value);
}

export function safeStorageRemove(key: string): void {
  delete memoryFallback[key];
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
  void idbRemove(key);
}

export async function safeStorageGetAsync(key: string, fallback = ''): Promise<string> {
  const syncVal = safeStorageGet(key, '');
  if (syncVal) return syncVal;
  const idbVal = await idbGet(key);
  if (idbVal !== null) {
    memoryFallback[key] = idbVal;
    return idbVal;
  }
  return fallback;
}
