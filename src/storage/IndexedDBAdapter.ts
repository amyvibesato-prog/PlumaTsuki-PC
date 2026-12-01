import {
  createEmptyDatabase,
  normalizeDatabase,
  type PlumaTsukiDatabase,
} from '../types/schema';
import {
  DEFAULT_APP_SETTINGS,
  normalizeAppSettings,
  type AppSettings,
  type StorageAdapter,
  type StorageAdapterInfo,
} from './StorageAdapter';

export const PLUMATSUKI_IDB_NAME = 'plumatsuki_pc_db';
export const PLUMATSUKI_IDB_VERSION = 2;
export const KV_STORE_NAME = 'kv_store';
export const BACKUPS_STORE_NAME = 'backups';

const KEY_DATABASE = 'database_v3';
const KEY_SETTINGS = 'app_settings';
const KEY_LAST_SAVED = 'last_saved_at';

let sharedDbPromise: Promise<IDBDatabase> | null = null;

export function openPlumaTsukiIDB(): Promise<IDBDatabase> {
  if (sharedDbPromise) {
    return sharedDbPromise;
  }

  sharedDbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB недоступний у поточному середовищі.'));
      return;
    }

    const request = indexedDB.open(PLUMATSUKI_IDB_NAME, PLUMATSUKI_IDB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(KV_STORE_NAME)) {
        db.createObjectStore(KV_STORE_NAME);
      }
      if (!db.objectStoreNames.contains(BACKUPS_STORE_NAME)) {
        db.createObjectStore(BACKUPS_STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      sharedDbPromise = null;
      reject(request.error ?? new Error('Не вдалося відкрити IndexedDB.'));
    };
  });

  return sharedDbPromise;
}

export class IndexedDBAdapter implements StorageAdapter {
  private lastSavedAt: number | null = null;

  private openDB(): Promise<IDBDatabase> {
    return openPlumaTsukiIDB();
  }

  private async getRecord<T>(key: string): Promise<T | undefined> {
    const db = await this.openDB();
    return new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(KV_STORE_NAME, 'readonly');
      const store = tx.objectStore(KV_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error ?? new Error(`Помилка читання ключа ${key}`));
    });
  }

  private async putRecord<T>(key: string, value: T): Promise<void> {
    const db = await this.openDB();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KV_STORE_NAME, 'readwrite');
      const store = tx.objectStore(KV_STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error(`Помилка запису ключа ${key}`));
    });
  }

  async loadDatabase(): Promise<PlumaTsukiDatabase> {
    const savedAt = await this.getRecord<number>(KEY_LAST_SAVED);
    if (typeof savedAt === 'number') {
      this.lastSavedAt = savedAt;
    }

    const existing = await this.getRecord<unknown>(KEY_DATABASE);
    if (!existing) {
      const initial = createEmptyDatabase();
      await this.saveDatabase(initial);
      return initial;
    }

    return normalizeDatabase(existing);
  }

  async saveDatabase(database: PlumaTsukiDatabase): Promise<void> {
    const normalized = normalizeDatabase(database);
    const now = Date.now();
    await this.putRecord(KEY_DATABASE, normalized);
    await this.putRecord(KEY_LAST_SAVED, now);
    this.lastSavedAt = now;
  }

  async loadSettings(): Promise<AppSettings> {
    const existing = await this.getRecord<unknown>(KEY_SETTINGS);
    if (!existing) {
      const defaults: AppSettings = { ...DEFAULT_APP_SETTINGS, updatedAt: Date.now() };
      await this.saveSettings(defaults);
      return defaults;
    }
    return normalizeAppSettings(existing);
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const normalized = normalizeAppSettings({
      ...settings,
      updatedAt: Date.now(),
    });
    await this.putRecord(KEY_SETTINGS, normalized);
  }

  getAdapterInfo(): StorageAdapterInfo {
    return {
      type: 'indexeddb',
      label: 'IndexedDB',
      location: PLUMATSUKI_IDB_NAME,
      isPersistent: true,
      isConnected: true,
      lastSavedAt: this.lastSavedAt,
    };
  }
}
