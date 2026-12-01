import React, { useRef, useState } from 'react';
import {
  Archive,
  Download,
  History,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import {
  createBackupSnapshot,
  downloadJsonBackupFile,
} from '../../storage/backupStore';
import {
  analyzeBackupDiff,
  BackupDiffSummary,
  buildBackupFilename,
  exportDatabaseToJsonV3,
  importJsonV3Database,
  parseBackupJsonV3,
  ParsedBackupV3,
} from '../../utils/backupJsonV3';
import { BackupDiffModal } from './BackupDiffModal';

interface BackupManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BackupManagerModal: React.FC<BackupManagerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    db,
    settings,
    backups,
    replaceDatabase,
    refreshBackups,
    createManualBackup,
    restoreSnapshot,
    deleteSnapshot,
    downloadSnapshot,
    showToast,
    confirm,
  } = useApp();
  const { t, formatDateTime, backupTypeLabel } = useI18n();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingParsed, setPendingParsed] = useState<ParsedBackupV3 | null>(
    null,
  );
  const [pendingFileName, setPendingFileName] = useState('');
  const [pendingDiff, setPendingDiff] = useState<BackupDiffSummary | null>(
    null,
  );

  if (!isOpen) return null;

  const handleExportJson = () => {
    const json = exportDatabaseToJsonV3(db, 'manual');
    downloadJsonBackupFile(json, buildBackupFilename(new Date()));
    showToast('success', t('toasts.backupExported'));
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBackupJsonV3(text);
      const diff = analyzeBackupDiff(db, parsed);
      setPendingParsed(parsed);
      setPendingFileName(file.name);
      setPendingDiff(diff);
    } catch (err) {
      console.error('JSON v3 parse failed:', err);
      showToast('error', t('toasts.importParseError'));
    }
  };

  const handleConfirmFileImport = async (replaceAll: boolean) => {
    if (!pendingParsed) return;
    await createBackupSnapshot(db, 'emergency', settings.maxBackupCount);
    const { database: nextDb, report } = importJsonV3Database(
      db,
      pendingParsed,
      { replaceAll },
    );
    await replaceDatabase(nextDb);
    await refreshBackups();
    setPendingParsed(null);
    setPendingDiff(null);
    showToast(
      'success',
      t('toasts.importSuccess', {
        added: report.importedItems,
        skipped: report.skippedItems,
      }),
    );
  };

  const handleRestoreClick = async (id: string, replaceAll: boolean) => {
    const ok = await confirm({
      title: t('backup.restoreConfirmTitle'),
      message: replaceAll
        ? t('backup.restoreReplaceConfirmMsg')
        : t('backup.restoreMergeConfirmMsg'),
      confirmLabel: t('backup.restoreBtn'),
      cancelLabel: t('common.cancel'),
      tone: replaceAll ? 'danger' : 'default',
    });
    if (!ok) return;
    await restoreSnapshot(id, replaceAll);
  };

  const handleDeleteClick = async (id: string) => {
    const ok = await confirm({
      title: t('backup.deleteSnapshotTitle'),
      message: t('backup.deleteSnapshotMsg'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;
    await deleteSnapshot(id);
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{
          backgroundColor: 'var(--pt-overlay)',
          backdropFilter: 'blur(2px)',
        }}
        onClick={onClose}
      >
        <div
          className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-[6px] border shadow-2xl"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="flex items-center justify-between border-b px-5 py-4"
            style={{ borderColor: 'var(--pt-border)' }}
          >
            <div className="flex items-center gap-2.5">
              <Archive
                className="h-5 w-5"
                style={{ color: 'var(--pt-accent)' }}
              />
              <div>
                <h2
                  className="text-base font-bold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {t('backup.title')}
                </h2>
                <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
                  {t('backup.subtitle')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] p-1.5 hover:bg-white/5"
              style={{ color: 'var(--pt-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            className="flex flex-wrap items-center gap-2 border-b p-4"
            style={{ borderColor: 'var(--pt-border)' }}
          >
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              <Download className="h-3.5 w-3.5" />
              {t('backup.exportJsonBtn')}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              {t('backup.importJsonBtn')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleSelectFile(e)}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => void createManualBackup()}
              className="inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('backup.createSnapshotBtn')}
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
            <div className="flex items-center gap-2">
              <History
                className="h-4 w-4"
                style={{ color: 'var(--pt-accent)' }}
              />
              <h3
                className="text-xs font-semibold tracking-wider uppercase"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('backup.snapshotsHeading')} ({backups.length})
              </h3>
            </div>

            {backups.length === 0 ? (
              <div
                className="rounded-[4px] border py-10 text-center text-xs"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-muted)',
                }}
              >
                {t('backup.noSnapshots')}
              </div>
            ) : (
              backups.map((snap) => (
                <div
                  key={snap.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border p-3"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                  }}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: 'var(--pt-accent-soft)',
                          color: 'var(--pt-accent)',
                        }}
                      >
                        {backupTypeLabel(snap.backupType)}
                      </span>
                      <span
                        className="font-mono-tech text-xs font-bold"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {formatDateTime(snap.createdAt)}
                      </span>
                    </div>
                    <div
                      className="font-mono-tech mt-1 text-[11px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {t('backup.snapshotMeta', {
                        items: snap.itemsCount,
                        records: snap.totalRecords,
                        size: formatBytes(snap.sizeBytes),
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleRestoreClick(snap.id, false)}
                      className="inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--pt-surface)',
                        borderColor: 'var(--pt-border)',
                        color: 'var(--pt-text)',
                      }}
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t('backup.mergeBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRestoreClick(snap.id, true)}
                      className="rounded-[4px] border px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--pt-surface)',
                        borderColor: 'var(--pt-border)',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      {t('backup.replaceBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void downloadSnapshot(snap.id)}
                      className="rounded-[4px] p-1.5 hover:bg-white/5"
                      style={{ color: 'var(--pt-muted)' }}
                      title={t('backup.downloadBtn')}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteClick(snap.id)}
                      className="rounded-[4px] p-1.5 text-red-400 hover:bg-red-500/10"
                      title={t('common.delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <BackupDiffModal
        isOpen={Boolean(pendingDiff)}
        onClose={() => {
          setPendingDiff(null);
          setPendingParsed(null);
        }}
        fileName={pendingFileName}
        diff={pendingDiff}
        onConfirmImport={handleConfirmFileImport}
      />
    </>
  );
};
