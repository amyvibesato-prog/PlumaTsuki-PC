import type { PlumaTsukiDatabase } from '../types/schema';
import {
  buildBackupFilename,
  countDatabaseRecords,
  exportDatabaseToJsonV3,
  type BackupType,
} from '../utils/backupJsonV3';
import { BACKUPS_STORE_NAME, openPlumaTsukiIDB } from './IndexedDBAdapter';
import { clampMaxBackupCount, type AutoBackupMode } from './StorageAdapter';
import { storageManager } from './storageManager';

export interface BackupSnapshot {
  id: string;
  createdAt: number;
  backupType: BackupType;
  filename: string;
  sizeBytes: number;
  itemsCount: number;
  totalRecords: number;
  json: string;
}

export type BackupSnapshotMeta = Omit<BackupSnapshot, 'json'>;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export function shouldTriggerScheduledAutoBackup(
  mode: AutoBackupMode,
  lastAutoBackupAt: number,
  itemsCount: number,
): boolean {
  if (itemsCount <= 0) return false;
  if (mode === 'off' || mode === 'on_item_created') return false;
  const elapsed = Date.now() - lastAutoBackupAt;
  if (mode === 'daily') return lastAutoBackupAt === 0 || elapsed >= DAY_MS;
  if (mode === 'weekly') return lastAutoBackupAt === 0 || elapsed >= WEEK_MS;
  return false;
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

export function downloadJsonBackupFile(json: string, filename?: string): string {
  const finalName = filename ?? buildBackupFilename();
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = finalName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return finalName;
}

async function getAllSnapshotsRaw(): Promise<BackupSnapshot[]> {
  const idb = await openPlumaTsukiIDB();
  return new Promise<BackupSnapshot[]>((resolve, reject) => {
    const tx = idb.transaction(BACKUPS_STORE_NAME, 'readonly');
    const store = tx.objectStore(BACKUPS_STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = Array.isArray(req.result) ? (req.result as BackupSnapshot[]) : [];
      rows.sort((a, b) => b.createdAt - a.createdAt);
      resolve(rows);
    };
    req.onerror = () =>
      reject(req.error ?? new Error('Не вдалося зчитати список резервних копій.'));
  });
}

export async function listBackupSnapshots(): Promise<BackupSnapshotMeta[]> {
  const all = await getAllSnapshotsRaw();
  return all.map(({ json: _json, ...meta }) => meta);
}

export async function getBackupSnapshot(id: string): Promise<BackupSnapshot | null> {
  const idb = await openPlumaTsukiIDB();
  return new Promise<BackupSnapshot | null>((resolve, reject) => {
    const tx = idb.transaction(BACKUPS_STORE_NAME, 'readonly');
    const store = tx.objectStore(BACKUPS_STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => resolve((req.result as BackupSnapshot | undefined) ?? null);
    req.onerror = () =>
      reject(req.error ?? new Error('Не вдалося завантажити резервну копію.'));
  });
}

export async function deleteBackupSnapshot(id: string): Promise<void> {
  const idb = await openPlumaTsukiIDB();
  return new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(BACKUPS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(BACKUPS_STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('Не вдалося видалити резервну копію.'));
  });
}

export async function pruneBackupSnapshots(maxCount: number): Promise<void> {
  const limit = clampMaxBackupCount(maxCount);
  const all = await getAllSnapshotsRaw();
  if (all.length <= limit) return;

  const toDelete = all.slice(limit);
  const idb = await openPlumaTsukiIDB();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(BACKUPS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(BACKUPS_STORE_NAME);
    for (const snap of toDelete) {
      store.delete(snap.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('Не вдалося очистити застарілі резервні копії.'));
  });
}

export async function createBackupSnapshot(
  db: PlumaTsukiDatabase,
  backupType: BackupType,
  maxBackupCount: number,
): Promise<BackupSnapshotMeta> {
  const now = new Date();
  const timestamp = now.getTime();
  const json = exportDatabaseToJsonV3(db, backupType);
  const sizeBytes = new TextEncoder().encode(json).byteLength;
  const filename = buildBackupFilename(now);

  const snapshot: BackupSnapshot = {
    id: `${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: timestamp,
    backupType,
    filename,
    sizeBytes,
    itemsCount: db.items.length,
    totalRecords: countDatabaseRecords(db),
    json,
  };

  const idb = await openPlumaTsukiIDB();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(BACKUPS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(BACKUPS_STORE_NAME);
    store.put(snapshot);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('Не вдалося зберегти резервну копію в IndexedDB.'));
  });

  await pruneBackupSnapshots(maxBackupCount);

  // If a local folder is connected via FileSystemAdapter, mirror snapshot there too
  try {
    await storageManager.writeBackupFileIfLocalFolder(filename, json);
  } catch (error) {
    console.warn('Не вдалося продублювати бекап у локальну теку:', error);
  }

  const { json: _omitted, ...meta } = snapshot;
  return meta;
}
