import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { t } from '../i18n';
import type { BackupSnapshotMeta } from '../storage/backupStore';
import {
  createBackupSnapshot,
  deleteBackupSnapshot,
  downloadJsonBackupFile,
  getBackupSnapshot,
  listBackupSnapshots,
  shouldTriggerScheduledAutoBackup,
} from '../storage/backupStore';
import {
  type AppSettings,
  DEFAULT_APP_SETTINGS,
  type LibraryViewMode,
  type StorageAdapterInfo,
} from '../storage/StorageAdapter';
import { storageManager } from '../storage/storageManager';
import type { ImportProvider } from '../services/libraryImport';
import type { MediaType } from '../types/media';
import type { RouteId } from '../types/navigation';
import {
  createEmptyDatabase,
  type PlumaTsukiDatabase,
} from '../types/schema';
import { findDesignStyleMeta } from '../types/theme';
import {
  importJsonV3Database,
  parseBackupJsonV3,
} from '../utils/backupJsonV3';
import { buildActivityLogEntry } from '../utils/mediaHelpers';
import {
  applyAccentColorToDocument,
  applyCustomBaseColorToDocument,
  applyDesignStyleToDocument,
  applyMotionModeToDocument,
  applyThemeModeToDocument,
  clearAccentColorOverridesOnDocument,
  resolveActiveAccentHex,
  subscribeToSystemThemeChange,
} from '../utils/themeEngine';

function applyThemeToDocument(s: AppSettings): void {
  const style = applyDesignStyleToDocument(s.appDesignStyle);
  applyMotionModeToDocument(s.motionMode);
  const effectiveMode = applyThemeModeToDocument(s.themeMode, style);
  const styleMeta = findDesignStyleMeta(style);

  if (!styleMeta.allowsColorCustomization) {
    applyCustomBaseColorToDocument(null, effectiveMode);
    clearAccentColorOverridesOnDocument();
    return;
  }

  const surfaceMode = applyCustomBaseColorToDocument(
    s.customBaseColorHex,
    effectiveMode,
  );
  const accentHex = resolveActiveAccentHex(s.accentPresetId, s.customAccentHex);
  applyAccentColorToDocument(accentHex, surfaceMode);
}

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
}

export interface ConfirmRequest extends ConfirmOptions {
  id: string;
}

export interface LibraryCategoryRequest {
  mediaType: MediaType;
  seq: number;
}

export type ActivityPeriodFilter = 'day' | 'week' | 'month' | 'all';

export interface AppContextValue {
  db: PlumaTsukiDatabase;
  settings: AppSettings;
  isLoading: boolean;
  activeRoute: RouteId;
  setActiveRoute: (route: RouteId) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  libraryViewMode: LibraryViewMode;
  setLibraryViewMode: (mode: LibraryViewMode) => void;
  selectedItemId: number | null;
  openItemDetail: (itemId: number) => void;
  closeItemDetail: () => void;
  relationMapFocusItemId: number | null;
  openRelationMap: (focusItemId?: number | null) => void;
  libraryCategoryRequest: LibraryCategoryRequest | null;
  openLibraryCategory: (mediaType: MediaType) => void;
  isActivityHistoryOpen: boolean;
  activityHistoryInitialPeriod: ActivityPeriodFilter;
  openActivityHistory: (period?: ActivityPeriodFilter) => void;
  closeActivityHistory: () => void;
  isBackupModalOpen: boolean;
  openBackupModal: () => void;
  closeBackupModal: () => void;
  isOnboardingModalOpen: boolean;
  openOnboardingModal: () => void;
  closeOnboardingModal: () => void;
  isImportModalOpen: boolean;
  importModalInitialProvider: ImportProvider;
  openImportModal: (provider?: ImportProvider) => void;
  closeImportModal: () => void;
  updateDatabase: (
    updater: (prev: PlumaTsukiDatabase) => PlumaTsukiDatabase,
  ) => Promise<void>;
  replaceDatabase: (nextDb: PlumaTsukiDatabase) => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  adapterInfo: StorageAdapterInfo;
  connectLocalFolder: () => Promise<void>;
  disconnectLocalFolder: () => Promise<void>;
  backups: BackupSnapshotMeta[];
  refreshBackups: () => Promise<void>;
  createManualBackup: () => Promise<void>;
  restoreSnapshot: (snapshotId: string, replaceAll: boolean) => Promise<void>;
  deleteSnapshot: (snapshotId: string) => Promise<void>;
  downloadSnapshot: (snapshotId: string) => Promise<void>;
  toasts: ToastMessage[];
  showToast: (variant: ToastVariant, title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  confirmRequest: ConfirmRequest | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  resolveConfirm: (confirmed: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [db, setDb] = useState<PlumaTsukiDatabase>(() => createEmptyDatabase());
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_APP_SETTINGS,
  }));
  const [isLoading, setIsLoading] = useState(true);
  const [activeRoute, setActiveRouteState] = useState<RouteId>('library');
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [relationMapFocusItemId, setRelationMapFocusItemId] = useState<
    number | null
  >(null);
  const [libraryCategoryRequest, setLibraryCategoryRequest] =
    useState<LibraryCategoryRequest | null>(null);

  const [isActivityHistoryOpen, setIsActivityHistoryOpen] = useState(false);
  const [activityHistoryInitialPeriod, setActivityHistoryInitialPeriod] =
    useState<ActivityPeriodFilter>('all');
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isOnboardingModalOpen, setIsOnboardingModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importModalInitialProvider, setImportModalInitialProvider] =
    useState<ImportProvider>('steam');

  const [adapterInfo, setAdapterInfo] = useState<StorageAdapterInfo>(() =>
    storageManager.getAdapterInfo(),
  );
  const [backups, setBackups] = useState<BackupSnapshotMeta[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(
    null,
  );

  const dbRef = useRef(db);
  dbRef.current = db;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const confirmResolverRef = useRef<((confirmed: boolean) => void) | null>(
    null,
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, variant, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    [],
  );

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmRequest({
        ...options,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      });
    });
  }, []);

  const resolveConfirm = useCallback((confirmed: boolean) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmRequest(null);
    if (resolver) {
      resolver(confirmed);
    }
  }, []);

  const refreshBackups = useCallback(async () => {
    try {
      const list = await listBackupSnapshots();
      setBackups(list);
    } catch (err) {
      console.error('Failed to list backup snapshots:', err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const [loadedDb, loadedSettings] = await Promise.all([
          storageManager.loadDatabase(),
          storageManager.loadSettings(),
        ]);
        if (cancelled) return;
        setDb(loadedDb);
        dbRef.current = loadedDb;
        setSettings(loadedSettings);
        settingsRef.current = loadedSettings;
        setAdapterInfo(storageManager.getAdapterInfo());
        applyThemeToDocument(loadedSettings);
        if (!loadedSettings.hasSeenOnboarding) {
          setIsOnboardingModalOpen(true);
        }
        await refreshBackups();

        // Check scheduled auto-backup if enabled
        if (
          shouldTriggerScheduledAutoBackup(
            loadedSettings.autoBackupMode,
            loadedSettings.lastAutoBackupAt,
            loadedDb.items.length,
          )
        ) {
          await createBackupSnapshot(
            loadedDb,
            'auto',
            loadedSettings.maxBackupCount,
          );
          const nextSettings: AppSettings = {
            ...loadedSettings,
            lastAutoBackupAt: Date.now(),
          };
          setSettings(nextSettings);
          settingsRef.current = nextSettings;
          await storageManager.saveSettings(nextSettings);
          await refreshBackups();
        }
      } catch (err) {
        console.error('Failed to initialize PlumaTsuki storage:', err);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [refreshBackups]);

  useEffect(() => {
    applyThemeToDocument(settings);
  }, [settings]);

  useEffect(() => {
    if (settings.themeMode !== 'system') return;
    return subscribeToSystemThemeChange(() => {
      applyThemeToDocument(settingsRef.current);
    });
  }, [settings.themeMode]);

  const updateDatabase = useCallback(
    async (updater: (prev: PlumaTsukiDatabase) => PlumaTsukiDatabase) => {
      const next = updater(dbRef.current);
      dbRef.current = next;
      setDb(next);
      try {
        await storageManager.saveDatabase(next);
      } catch (err) {
        console.error('Failed to save database:', err);
        showToast(
          'error',
          t(settingsRef.current.language, 'toasts.dbSaveError'),
        );
      }
    },
    [showToast],
  );

  const replaceDatabase = useCallback(
    async (nextDb: PlumaTsukiDatabase) => {
      dbRef.current = nextDb;
      setDb(nextDb);
      try {
        await storageManager.saveDatabase(nextDb);
      } catch (err) {
        console.error('Failed to save replaced database:', err);
        showToast(
          'error',
          t(settingsRef.current.language, 'toasts.dbSaveError'),
        );
      }
    },
    [showToast],
  );

  const updateSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      const next: AppSettings = {
        ...settingsRef.current,
        ...partial,
      };
      settingsRef.current = next;
      setSettings(next);
      applyThemeToDocument(next);
      try {
        await storageManager.saveSettings(next);
      } catch (err) {
        console.error('Failed to save settings:', err);
        showToast('error', t(next.language, 'toasts.settingsSaveError'));
      }
    },
    [showToast],
  );

  const setActiveRoute = useCallback((route: RouteId) => {
    setActiveRouteState(route);
    setSelectedItemId(null);
  }, []);

  const toggleSidebar = useCallback(() => {
    void updateSettings({
      sidebarCollapsed: !settingsRef.current.sidebarCollapsed,
    });
  }, [updateSettings]);

  const setLibraryViewMode = useCallback(
    (mode: LibraryViewMode) => {
      void updateSettings({ libraryViewMode: mode });
    },
    [updateSettings],
  );

  const openItemDetail = useCallback((itemId: number) => {
    setSelectedItemId(itemId);
  }, []);

  const closeItemDetail = useCallback(() => {
    setSelectedItemId(null);
  }, []);

  const openRelationMap = useCallback((focusItemId?: number | null) => {
    setRelationMapFocusItemId(focusItemId ?? null);
    setSelectedItemId(null);
    setActiveRouteState('relation_map');
  }, []);

  const openLibraryCategory = useCallback((mediaType: MediaType) => {
    setSelectedItemId(null);
    setActiveRouteState('library');
    setLibraryCategoryRequest((prev) => ({
      mediaType,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const openActivityHistory = useCallback(
    (period: ActivityPeriodFilter = 'all') => {
      setActivityHistoryInitialPeriod(period);
      setIsActivityHistoryOpen(true);
    },
    [],
  );

  const closeActivityHistory = useCallback(() => {
    setIsActivityHistoryOpen(false);
  }, []);

  const openBackupModal = useCallback(() => {
    void refreshBackups();
    setIsBackupModalOpen(true);
  }, [refreshBackups]);

  const closeBackupModal = useCallback(() => {
    setIsBackupModalOpen(false);
  }, []);

  const openOnboardingModal = useCallback(() => {
    setIsOnboardingModalOpen(true);
  }, []);

  const closeOnboardingModal = useCallback(() => {
    setIsOnboardingModalOpen(false);
    if (!settingsRef.current.hasSeenOnboarding) {
      void updateSettings({ hasSeenOnboarding: true });
    }
  }, [updateSettings]);

  const openImportModal = useCallback((provider: ImportProvider = 'steam') => {
    setImportModalInitialProvider(provider);
    setIsImportModalOpen(true);
  }, []);

  const closeImportModal = useCallback(() => {
    setIsImportModalOpen(false);
  }, []);

  const connectLocalFolder = useCallback(async () => {
    const lang = settingsRef.current.language;
    if (typeof window === 'undefined' || !('showDirectoryPicker' in window)) {
      showToast('warning', t(lang, 'settings.fsNotSupported'));
      return;
    }
    try {
      const result = await storageManager.connectLocalFolder();
      setDb(result.db);
      dbRef.current = result.db;
      setSettings(result.settings);
      settingsRef.current = result.settings;
      setAdapterInfo(result.info);
      applyThemeToDocument(result.settings);
      showToast(
        'success',
        t(result.settings.language, 'toasts.folderConnected', {
          name: result.info.location,
        }),
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      console.error('Failed to connect local folder:', err);
      showToast('error', t(lang, 'toasts.folderConnectFailed'));
    }
  }, [showToast]);

  const disconnectLocalFolder = useCallback(async () => {
    const lang = settingsRef.current.language;
    try {
      const {
        db: loadedDb,
        settings: loadedSettings,
        info,
      } = await storageManager.disconnectLocalFolder();
      setDb(loadedDb);
      dbRef.current = loadedDb;
      setSettings(loadedSettings);
      settingsRef.current = loadedSettings;
      setAdapterInfo(info);
      applyThemeToDocument(loadedSettings);
      showToast('info', t(loadedSettings.language, 'toasts.folderDisconnected'));
    } catch (err) {
      console.error('Failed to disconnect local folder:', err);
      showToast('error', t(lang, 'toasts.dbSaveError'));
    }
  }, [showToast]);

  const createManualBackup = useCallback(async () => {
    const lang = settingsRef.current.language;
    try {
      const meta = await createBackupSnapshot(
        dbRef.current,
        'manual',
        settingsRef.current.maxBackupCount,
      );
      await refreshBackups();
      showToast(
        'success',
        t(lang, 'toasts.snapshotCreated'),
        meta.filename,
      );
    } catch (err) {
      console.error('Failed to create manual backup:', err);
      showToast('error', t(lang, 'toasts.dbSaveError'));
    }
  }, [refreshBackups, showToast]);

  const restoreSnapshot = useCallback(
    async (snapshotId: string, replaceAll: boolean) => {
      const lang = settingsRef.current.language;
      try {
        const snapshot = await getBackupSnapshot(snapshotId);
        if (!snapshot) {
          showToast('error', t(lang, 'toasts.importParseError'));
          return;
        }
        // Create safety emergency snapshot first
        await createBackupSnapshot(
          dbRef.current,
          'emergency',
          settingsRef.current.maxBackupCount,
        );
        const parsed = parseBackupJsonV3(snapshot.json);
        const { database: merged } = importJsonV3Database(dbRef.current, parsed, {
          replaceAll,
        });
        const logEntry = buildActivityLogEntry(merged.activityLogs, {
          eventType: 'BACKUP_RESTORED',
          targetId: null,
          targetTitle: snapshot.filename,
          oldValue: replaceAll ? 'REPLACE' : 'MERGE',
          newValue: String(merged.items.length),
          description: replaceAll
            ? 'Відновлено базу даних зі знімка (повна заміна).'
            : 'Об’єднано базу даних зі знімком резервної копії.',
        });
        const finalDb: PlumaTsukiDatabase = {
          ...merged,
          activityLogs: [...merged.activityLogs, logEntry],
        };
        await replaceDatabase(finalDb);
        await refreshBackups();
        showToast('success', t(lang, 'toasts.snapshotRestored'));
      } catch (err) {
        console.error('Failed to restore snapshot:', err);
        showToast('error', t(lang, 'toasts.importParseError'));
      }
    },
    [refreshBackups, replaceDatabase, showToast],
  );

  const deleteSnapshot = useCallback(
    async (snapshotId: string) => {
      const lang = settingsRef.current.language;
      try {
        await deleteBackupSnapshot(snapshotId);
        await refreshBackups();
        showToast('info', t(lang, 'toasts.snapshotDeleted'));
      } catch (err) {
        console.error('Failed to delete snapshot:', err);
      }
    },
    [refreshBackups, showToast],
  );

  const downloadSnapshot = useCallback(
    async (snapshotId: string) => {
      const lang = settingsRef.current.language;
      try {
        const snapshot = await getBackupSnapshot(snapshotId);
        if (!snapshot) return;
        downloadJsonBackupFile(snapshot.json, snapshot.filename);
        showToast('success', t(lang, 'toasts.backupExported'));
      } catch (err) {
        console.error('Failed to download snapshot:', err);
      }
    },
    [showToast],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      db,
      settings,
      isLoading,
      activeRoute,
      setActiveRoute,
      sidebarCollapsed: settings.sidebarCollapsed,
      toggleSidebar,
      libraryViewMode: settings.libraryViewMode,
      setLibraryViewMode,
      selectedItemId,
      openItemDetail,
      closeItemDetail,
      relationMapFocusItemId,
      openRelationMap,
      libraryCategoryRequest,
      openLibraryCategory,
      isActivityHistoryOpen,
      activityHistoryInitialPeriod,
      openActivityHistory,
      closeActivityHistory,
      isBackupModalOpen,
      openBackupModal,
      closeBackupModal,
      isOnboardingModalOpen,
      openOnboardingModal,
      closeOnboardingModal,
      isImportModalOpen,
      importModalInitialProvider,
      openImportModal,
      closeImportModal,
      updateDatabase,
      replaceDatabase,
      updateSettings,
      adapterInfo,
      connectLocalFolder,
      disconnectLocalFolder,
      backups,
      refreshBackups,
      createManualBackup,
      restoreSnapshot,
      deleteSnapshot,
      downloadSnapshot,
      toasts,
      showToast,
      dismissToast,
      confirmRequest,
      confirm,
      resolveConfirm,
    }),
    [
      db,
      settings,
      isLoading,
      activeRoute,
      setActiveRoute,
      toggleSidebar,
      setLibraryViewMode,
      selectedItemId,
      openItemDetail,
      closeItemDetail,
      relationMapFocusItemId,
      openRelationMap,
      libraryCategoryRequest,
      openLibraryCategory,
      isActivityHistoryOpen,
      activityHistoryInitialPeriod,
      openActivityHistory,
      closeActivityHistory,
      isBackupModalOpen,
      openBackupModal,
      closeBackupModal,
      isOnboardingModalOpen,
      openOnboardingModal,
      closeOnboardingModal,
      isImportModalOpen,
      importModalInitialProvider,
      openImportModal,
      closeImportModal,
      updateDatabase,
      replaceDatabase,
      updateSettings,
      adapterInfo,
      connectLocalFolder,
      disconnectLocalFolder,
      backups,
      refreshBackups,
      createManualBackup,
      restoreSnapshot,
      deleteSnapshot,
      downloadSnapshot,
      toasts,
      showToast,
      dismissToast,
      confirmRequest,
      confirm,
      resolveConfirm,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}

export const useAppContext = useApp;
