import type { PlumaTsukiDatabase } from '../types/schema';
import { FileSystemAdapter } from './FileSystemAdapter';
import { IndexedDBAdapter } from './IndexedDBAdapter';
import type {
  AppSettings,
  StorageAdapter,
  StorageAdapterInfo,
} from './StorageAdapter';

class StorageManager implements StorageAdapter {
  private readonly fallbackAdapter = new IndexedDBAdapter();
  private activeAdapter: StorageAdapter;

  constructor() {
    this.activeAdapter = this.fallbackAdapter;
  }

  /**
   * Allows future native desktop shells (Electron / Tauri NativeFsAdapter)
   * to replace the active adapter without changing any UI code.
   */
  registerAdapter(adapter: StorageAdapter): void {
    this.activeAdapter = adapter;
  }

  async connectLocalFolder(): Promise<{
    db: PlumaTsukiDatabase;
    settings: AppSettings;
    info: StorageAdapterInfo;
  }> {
    const dirHandle = await FileSystemAdapter.pickDirectory();
    const fsAdapter = new FileSystemAdapter(dirHandle);
    const db = await fsAdapter.loadDatabase();
    const settings = await fsAdapter.loadSettings();
    this.activeAdapter = fsAdapter;
    return {
      db,
      settings,
      info: fsAdapter.getAdapterInfo(),
    };
  }

  async disconnectLocalFolder(): Promise<{
    db: PlumaTsukiDatabase;
    settings: AppSettings;
    info: StorageAdapterInfo;
  }> {
    this.activeAdapter = this.fallbackAdapter;
    const db = await this.fallbackAdapter.loadDatabase();
    const settings = await this.fallbackAdapter.loadSettings();
    return {
      db,
      settings,
      info: this.fallbackAdapter.getAdapterInfo(),
    };
  }

  loadDatabase(): Promise<PlumaTsukiDatabase> {
    return this.activeAdapter.loadDatabase();
  }

  saveDatabase(db: PlumaTsukiDatabase): Promise<void> {
    return this.activeAdapter.saveDatabase(db);
  }

  loadSettings(): Promise<AppSettings> {
    return this.activeAdapter.loadSettings();
  }

  saveSettings(settings: AppSettings): Promise<void> {
    return this.activeAdapter.saveSettings(settings);
  }

  async writeBackupFileIfLocalFolder(
    filename: string,
    jsonContent: string,
  ): Promise<boolean> {
    if (this.activeAdapter instanceof FileSystemAdapter) {
      await this.activeAdapter.writeBackupFile(filename, jsonContent);
      return true;
    }
    return false;
  }

  getAdapterInfo(): StorageAdapterInfo {
    return this.activeAdapter.getAdapterInfo();
  }
}

export const storageManager = new StorageManager();
