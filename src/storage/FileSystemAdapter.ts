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

const DATA_FILENAME = 'plumatsuki_data.json';
const SETTINGS_FILENAME = 'settings.json';

interface LocalWritableStream {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface LocalFileHandle {
  getFile(): Promise<File>;
  createWritable(): Promise<LocalWritableStream>;
}

export interface LocalDirectoryHandle {
  readonly name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<LocalFileHandle>;
  getDirectoryHandle?: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<LocalDirectoryHandle>;
}

interface WindowWithDirectoryPicker extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
  }) => Promise<LocalDirectoryHandle>;
}

export interface FileSystemSupportStatus {
  supported: boolean;
  inIframe: boolean;
  reason?: string;
}

export function getFileSystemSupportStatus(): FileSystemSupportStatus {
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const win = window as WindowWithDirectoryPicker;
  if (typeof win.showDirectoryPicker !== 'function') {
    return {
      supported: false,
      inIframe,
      reason:
        'Цей браузер не підтримує File System Access API. Використовується локальне сховище IndexedDB.',
    };
  }

  if (inIframe) {
    return {
      supported: true,
      inIframe: true,
      reason:
        'Застосунок відкрито у вбудованому вікні (iframe), де браузер може блокувати вибір локальної теки.',
    };
  }

  return { supported: true, inIframe: false };
}

export class FileSystemAdapter implements StorageAdapter {
  private dirHandle: LocalDirectoryHandle;
  private lastSavedAt: number | null = null;

  constructor(dirHandle: LocalDirectoryHandle) {
    this.dirHandle = dirHandle;
  }

  static async pickDirectory(): Promise<LocalDirectoryHandle> {
    const win = window as WindowWithDirectoryPicker;
    if (typeof win.showDirectoryPicker !== 'function') {
      throw new Error(
        'File System Access API недоступний у цьому браузері. Дані продовжують зберігатися в IndexedDB.',
      );
    }

    try {
      return await win.showDirectoryPicker({
        id: 'plumatsuki-pc-archive',
        mode: 'readwrite',
      });
    } catch (error) {
      if (error instanceof DOMException) {
        if (error.name === 'AbortError') {
          throw new Error('Вибір теки скасовано користувачем.');
        }
        if (error.name === 'SecurityError') {
          throw new Error(
            'Доступ до локальної теки заблоковано політикою iframe або пісочниці. Активним залишається IndexedDB.',
          );
        }
      }
      throw new Error(
        error instanceof Error
          ? `Не вдалося підключити теку: ${error.message}`
          : 'Не вдалося підключити локальну теку. Активним залишається IndexedDB.',
      );
    }
  }

  private async readJsonFile<T>(filename: string): Promise<T | null> {
    try {
      const fileHandle = await this.dirHandle.getFileHandle(filename, { create: false });
      const file = await fileHandle.getFile();
      const text = await file.text();
      if (!text.trim()) {
        return null;
      }
      return JSON.parse(text) as T;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') {
        return null;
      }
      throw error;
    }
  }

  private async writeJsonFile(filename: string, payload: unknown): Promise<void> {
    const fileHandle = await this.dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(payload, null, 2));
    await writable.close();
  }

  async loadDatabase(): Promise<PlumaTsukiDatabase> {
    const raw = await this.readJsonFile<unknown>(DATA_FILENAME);
    if (!raw) {
      const initial = createEmptyDatabase();
      await this.saveDatabase(initial);
      return initial;
    }
    return normalizeDatabase(raw);
  }

  async saveDatabase(database: PlumaTsukiDatabase): Promise<void> {
    const normalized = normalizeDatabase(database);
    await this.writeJsonFile(DATA_FILENAME, normalized);
    this.lastSavedAt = Date.now();
  }

  async loadSettings(): Promise<AppSettings> {
    const raw = await this.readJsonFile<unknown>(SETTINGS_FILENAME);
    if (!raw) {
      const defaults: AppSettings = { ...DEFAULT_APP_SETTINGS, updatedAt: Date.now() };
      await this.saveSettings(defaults);
      return defaults;
    }
    return normalizeAppSettings(raw);
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const normalized = normalizeAppSettings({
      ...settings,
      updatedAt: Date.now(),
    });
    await this.writeJsonFile(SETTINGS_FILENAME, normalized);
  }

  async writeBackupFile(filename: string, jsonContent: string): Promise<void> {
    const targetDir = this.dirHandle.getDirectoryHandle
      ? await this.dirHandle.getDirectoryHandle('backups', { create: true })
      : this.dirHandle;
    const fileHandle = await targetDir.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(jsonContent);
    await writable.close();
  }

  getAdapterInfo(): StorageAdapterInfo {
    return {
      type: 'filesystem',
      label: this.dirHandle.name,
      location: `${this.dirHandle.name}/${DATA_FILENAME}`,
      isPersistent: true,
      isConnected: true,
      lastSavedAt: this.lastSavedAt,
    };
  }
}
