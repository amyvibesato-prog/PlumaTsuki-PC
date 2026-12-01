import React, { useState } from 'react';
import {
  AlertTriangle,
  Database,
  FileJson,
  GitMerge,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { BackupDiffSummary } from '../../utils/backupJsonV3';

interface BackupDiffModalProps {
  isOpen: boolean;
  onClose: () => void;
  fileName: string;
  diff: BackupDiffSummary | null;
  onConfirmImport: (replaceAll: boolean) => Promise<void>;
}

export const BackupDiffModal: React.FC<BackupDiffModalProps> = ({
  isOpen,
  onClose,
  fileName,
  diff,
  onConfirmImport,
}) => {
  const { t, formatDateTime, backupTypeLabel } = useI18n();
  const [replaceAll, setReplaceAll] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  if (!isOpen || !diff) return null;

  const handleConfirm = async () => {
    setIsImporting(true);
    try {
      await onConfirmImport(replaceAll);
      onClose();
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'var(--pt-overlay)',
        backdropFilter: 'blur(2px)',
      }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-[6px] border shadow-2xl"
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
            <FileJson
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <div>
              <h2
                className="text-base font-bold"
                style={{ color: 'var(--pt-text)' }}
              >
                {t('backup.diffModal.title')}
              </h2>
              <p
                className="font-mono-tech text-xs"
                style={{ color: 'var(--pt-muted)' }}
              >
                {fileName}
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

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div
            className="grid grid-cols-2 gap-3 rounded-[4px] border p-3.5 text-xs"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <div>
              <span style={{ color: 'var(--pt-muted)' }}>
                {t('backup.diffModal.schemaLabel')}:
              </span>{' '}
              <span
                className="font-mono-tech font-bold"
                style={{ color: 'var(--pt-accent)' }}
              >
                v{diff.meta.schemaVersion}
              </span>
            </div>
            <div>
              <span style={{ color: 'var(--pt-muted)' }}>
                {t('backup.diffModal.typeLabel')}:
              </span>{' '}
              <span className="font-semibold" style={{ color: 'var(--pt-text)' }}>
                {backupTypeLabel(diff.meta.backupType)}
              </span>
            </div>
            <div className="col-span-2">
              <span style={{ color: 'var(--pt-muted)' }}>
                {t('backup.diffModal.exportedAtLabel')}:
              </span>{' '}
              <span
                className="font-mono-tech"
                style={{ color: 'var(--pt-text)' }}
              >
                {formatDateTime(diff.meta.exportedAt)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            {[
              {
                label: t('backup.diffModal.countItems'),
                value: diff.backupCounts.items,
              },
              {
                label: t('backup.diffModal.countCharacters'),
                value: diff.backupCounts.characters,
              },
              {
                label: t('backup.diffModal.countLocations'),
                value: diff.backupCounts.locations,
              },
              {
                label: t('backup.diffModal.countCollections'),
                value: diff.backupCounts.collections,
              },
              {
                label: t('backup.diffModal.countTags'),
                value: diff.backupCounts.tags,
              },
              {
                label: t('backup.diffModal.countTotal'),
                value: diff.backupCounts.totalRecords,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-[4px] border p-2.5"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                }}
              >
                <div
                  className="font-mono-tech text-base font-bold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {stat.value}
                </div>
                <div
                  className="text-[11px]"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <label
              className="block text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('backup.diffModal.modeLabel')}
            </label>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setReplaceAll(false)}
                className="rounded-[4px] border p-3 text-left transition-colors"
                style={{
                  backgroundColor: !replaceAll
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                  borderColor: !replaceAll
                    ? 'var(--pt-accent)'
                    : 'var(--pt-border)',
                }}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <GitMerge
                    className="h-4 w-4"
                    style={{
                      color: !replaceAll
                        ? 'var(--pt-accent)'
                        : 'var(--pt-muted)',
                    }}
                  />
                  <span style={{ color: 'var(--pt-text)' }}>
                    {t('backup.diffModal.mergeTitle')}
                  </span>
                </div>
                <p
                  className="mt-1 text-[11px]"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t('backup.diffModal.mergeDesc', {
                    added: diff.mergePreview.addedItems.length,
                    existing: diff.mergePreview.existingMatchedItems.length,
                  })}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setReplaceAll(true)}
                className="rounded-[4px] border p-3 text-left transition-colors"
                style={{
                  backgroundColor: replaceAll
                    ? 'rgba(239, 68, 68, 0.12)'
                    : 'var(--pt-bg)',
                  borderColor: replaceAll ? '#EF4444' : 'var(--pt-border)',
                }}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <RefreshCw
                    className="h-4 w-4"
                    style={{
                      color: replaceAll ? '#EF4444' : 'var(--pt-muted)',
                    }}
                  />
                  <span style={{ color: 'var(--pt-text)' }}>
                    {t('backup.diffModal.replaceTitle')}
                  </span>
                </div>
                <p
                  className="mt-1 text-[11px]"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t('backup.diffModal.replaceDesc', {
                    deleted: diff.replacePreview.toBeDeletedItems.length,
                    added: diff.replacePreview.addedItems.length,
                  })}
                </p>
              </button>
            </div>
          </div>

          {diff.mergePreview.syncProtectedItems.length > 0 && !replaceAll && (
            <div
              className="flex items-start gap-2 rounded-[4px] border px-3 py-2 text-xs"
              style={{
                backgroundColor: 'var(--pt-accent-soft)',
                borderColor: 'var(--pt-accent-border)',
                color: 'var(--pt-text)',
              }}
            >
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{ color: 'var(--pt-accent)' }}
              />
              <span>
                {t('backup.diffModal.syncProtectedNotice', {
                  count: diff.mergePreview.syncProtectedItems.length,
                })}
              </span>
            </div>
          )}

          {replaceAll && (
            <div className="flex items-start gap-2 rounded-[4px] border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{t('backup.diffModal.replaceWarning')}</span>
            </div>
          )}
        </div>

        <div
          className="flex items-center justify-end gap-2 border-t px-5 py-3.5"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] border px-4 py-1.5 text-xs font-medium"
            style={{
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-muted)',
            }}
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={isImporting}
            className="inline-flex items-center gap-1.5 rounded-[4px] px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
            style={{
              backgroundColor: replaceAll ? '#EF4444' : 'var(--pt-accent)',
              color: replaceAll ? '#FFFFFF' : 'var(--pt-accent-text)',
            }}
          >
            <Database className="h-3.5 w-3.5" />
            {replaceAll
              ? t('backup.diffModal.confirmReplaceBtn')
              : t('backup.diffModal.confirmMergeBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
