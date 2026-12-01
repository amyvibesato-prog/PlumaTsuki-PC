import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  Gamepad2,
  Loader2,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Tv,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import {
  runBulkLibraryImport,
  type ImportPhase,
  type ImportProgress,
  type ImportProvider,
} from '../../services/libraryImport';
import { hasElectronNetBridge } from '../../types/electron';

interface ImportLibraryModalProps {
  isOpen: boolean;
  initialProvider?: ImportProvider;
  onClose: () => void;
}

interface ImportReport {
  provider: ImportProvider;
  added: number;
  updated: number;
  skipped: number;
  errors: string[];
  cancelled: boolean;
}

export const ImportLibraryModal: React.FC<ImportLibraryModalProps> = ({
  isOpen,
  initialProvider = 'steam',
  onClose,
}) => {
  const { db, settings, replaceDatabase, setActiveRoute, showToast } = useApp();
  const { t, mediaTypeName } = useI18n();

  const [provider, setProvider] = useState<ImportProvider>(initialProvider);
  const [enrichSteamDetails, setEnrichSteamDetails] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (isOpen && !isRunning) {
      setProvider(initialProvider);
      setProgress(null);
      setReport(null);
    }
  }, [isOpen, initialProvider, isRunning]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !isRunning) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isRunning, onClose]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const electronNetAvailable = hasElectronNetBridge();

  const providerReadiness = useMemo(() => {
    const steamReady = Boolean(
      settings.steamId?.trim() &&
        (settings.steamApiKey?.trim() ||
          (settings.steamSessionCookies?.trim() && electronNetAvailable)),
    );
    const animelibReady = Boolean(
      (settings.animelibToken || settings.cdnlibsToken || '').trim(),
    );
    const mangalibReady = Boolean(
      (settings.mangalibToken || settings.cdnlibsToken || '').trim(),
    );
    return {
      steam: steamReady,
      animelib: animelibReady,
      mangalib: mangalibReady,
    };
  }, [
    settings.steamId,
    settings.steamApiKey,
    settings.steamSessionCookies,
    settings.animelibToken,
    settings.mangalibToken,
    settings.cdnlibsToken,
    electronNetAvailable,
  ]);

  if (!isOpen) return null;

  const isCurrentReady = providerReadiness[provider];

  const getPhaseLabel = (phase: ImportPhase): string => {
    switch (phase) {
      case 'connecting':
        return t('libraryImport.phaseConnecting');
      case 'fetching_list':
        return t('libraryImport.phaseFetchingList');
      case 'enriching':
        return t('libraryImport.phaseEnriching');
      case 'merging':
        return t('libraryImport.phaseMerging');
      case 'cancelled':
        return t('libraryImport.phaseCancelled');
      case 'done':
        return t('libraryImport.phaseDone');
    }
  };

  const handleOpenSettings = () => {
    if (isRunning) return;
    onClose();
    setActiveRoute('settings');
  };

  const handleStartImport = async () => {
    if (isRunning) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsRunning(true);
    setReport(null);
    setProgress({
      current: 0,
      total: 0,
      currentTitle: '',
      phase: 'connecting',
    });

    try {
      const result = await runBulkLibraryImport(provider, {
        settings,
        currentDb: db,
        enrichDetails: provider === 'steam' ? enrichSteamDetails : false,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      if (result.nextDb !== db) {
        await replaceDatabase(result.nextDb);
      }

      setReport({
        provider,
        added: result.added,
        updated: result.updated,
        skipped: result.skipped,
        errors: result.errors,
        cancelled: result.cancelled,
      });

      const providerName =
        provider === 'steam'
          ? 'Steam'
          : provider === 'animelib'
            ? 'AnimeLib'
            : 'MangaLib';

      if (result.cancelled) {
        showToast(
          'info',
          t('toasts.libraryImportCancelled', { provider: providerName }),
        );
      } else if (result.errors.length > 0 && result.added === 0 && result.updated === 0) {
        showToast(
          'error',
          t('toasts.libraryImportFailed', { provider: providerName }),
        );
      } else {
        showToast(
          'success',
          t('toasts.libraryImportDone', {
            provider: providerName,
            added: result.added,
            updated: result.updated,
          }),
        );
      }
    } catch (err) {
      setReport({
        provider,
        added: 0,
        updated: 0,
        skipped: 0,
        errors: [err instanceof Error ? err.message : 'Unexpected import error'],
        cancelled: false,
      });
    } finally {
      abortControllerRef.current = null;
      setIsRunning(false);
    }
  };

  const handleCancelImport = () => {
    abortControllerRef.current?.abort();
  };

  const progressPercent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : null;

  const providerCards: Array<{
    id: ImportProvider;
    name: string;
    categoryLabel: string;
    Icon: typeof Gamepad2;
    ready: boolean;
  }> = [
    {
      id: 'steam',
      name: 'Steam',
      categoryLabel: mediaTypeName('GAME'),
      Icon: Gamepad2,
      ready: providerReadiness.steam,
    },
    {
      id: 'animelib',
      name: 'AnimeLib',
      categoryLabel: mediaTypeName('ANIME'),
      Icon: Tv,
      ready: providerReadiness.animelib,
    },
    {
      id: 'mangalib',
      name: 'MangaLib',
      categoryLabel: mediaTypeName('MANGA'),
      Icon: BookOpen,
      ready: providerReadiness.mangalib,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.72)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isRunning) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('libraryImport.title')}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden border shadow-2xl"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
          borderRadius: 'var(--pt-radius-md)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <Download className="h-5 w-5" style={{ color: 'var(--pt-accent)' }} />
            <div>
              <h2
                className="text-sm font-bold"
                style={{ color: 'var(--pt-text)' }}
              >
                {t('libraryImport.title')}
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
                {t('libraryImport.subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isRunning}
            onClick={onClose}
            aria-label={t('common.closeWindow')}
            className="flex h-8 w-8 items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--pt-surface-2)] disabled:opacity-40"
            style={{ color: 'var(--pt-muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Provider Picker */}
          <div className="space-y-2">
            <label
              className="text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('libraryImport.selectProviderLabel')}
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {providerCards.map((card) => {
                const active = provider === card.id;
                const Icon = card.Icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={isRunning}
                    onClick={() => {
                      setProvider(card.id);
                      setReport(null);
                      setProgress(null);
                    }}
                    className="flex flex-col gap-2 rounded-[4px] border p-3 text-left transition-colors disabled:opacity-60"
                    style={{
                      backgroundColor: active
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-bg)',
                      borderColor: active
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon
                        size={16}
                        style={{
                          color: active ? 'var(--pt-accent)' : 'var(--pt-muted)',
                        }}
                      />
                      <span
                        className="font-mono-tech rounded-[3px] px-1.5 py-0.5 text-[10px]"
                        style={{
                          backgroundColor: 'var(--pt-surface-2)',
                          color: 'var(--pt-muted)',
                        }}
                      >
                        {card.categoryLabel}
                      </span>
                    </div>
                    <div>
                      <div
                        className="text-xs font-bold"
                        style={{
                          color: active ? 'var(--pt-accent)' : 'var(--pt-text)',
                        }}
                      >
                        {card.name}
                      </div>
                      <div
                        className="mt-0.5 text-[10px]"
                        style={{
                          color: card.ready
                            ? 'var(--pt-status-completed)'
                            : 'var(--pt-muted)',
                        }}
                      >
                        {card.ready
                          ? t('libraryImport.statusReady')
                          : t('libraryImport.statusNeedsSetup')}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Missing Credentials Prompt */}
          {!isCurrentReady ? (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border p-3.5"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-accent-border)',
              }}
            >
              <div className="flex items-start gap-2.5 text-xs">
                <AlertCircle
                  size={15}
                  className="mt-0.5 shrink-0"
                  style={{ color: 'var(--pt-accent)' }}
                />
                <span style={{ color: 'var(--pt-text)' }}>
                  {provider === 'steam'
                    ? t('libraryImport.missingSteamCreds')
                    : provider === 'animelib'
                      ? t('libraryImport.missingAnimeLibToken')
                      : t('libraryImport.missingMangaLibToken')}
                </span>
              </div>
              <button
                type="button"
                onClick={handleOpenSettings}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--pt-accent)',
                  color: 'var(--pt-accent-text)',
                }}
              >
                <Settings size={13} />
                {t('libraryImport.openSettingsBtn')}
              </button>
            </div>
          ) : null}

          {/* Steam Enrichment Option */}
          {provider === 'steam' ? (
            <label
              className="flex cursor-pointer items-start gap-2.5 rounded-[4px] border p-3.5 select-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
              }}
            >
              <input
                type="checkbox"
                disabled={isRunning}
                checked={enrichSteamDetails}
                onChange={(e) => setEnrichSteamDetails(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--pt-accent)]"
              />
              <div className="space-y-0.5">
                <div
                  className="flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  <Sparkles size={13} style={{ color: 'var(--pt-accent)' }} />
                  {t('libraryImport.steamEnrichLabel')}
                </div>
                <p className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
                  {t('libraryImport.steamEnrichHint')}
                </p>
              </div>
            </label>
          ) : null}

          {/* Local Field Protection Reminder */}
          <div
            className="flex items-start gap-2.5 rounded-[4px] border px-3.5 py-2.5 text-[11px]"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-muted)',
            }}
          >
            <ShieldCheck
              size={15}
              className="mt-0.5 shrink-0"
              style={{ color: 'var(--pt-status-completed)' }}
            />
            <span>{t('libraryImport.protectionNotice')}</span>
          </div>

          {/* Live Progress Bar */}
          {isRunning && progress ? (
            <div
              className="space-y-2.5 rounded-[4px] border p-4"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-accent-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div
                  className="flex items-center gap-2 font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  <Loader2
                    size={14}
                    className="animate-spin"
                    style={{ color: 'var(--pt-accent)' }}
                  />
                  <span>{getPhaseLabel(progress.phase)}</span>
                </div>
                <span
                  className="font-mono-tech text-[11px]"
                  style={{ color: 'var(--pt-accent)' }}
                >
                  {progress.total > 0
                    ? `${progress.current} / ${progress.total} (${progressPercent ?? 0}%)`
                    : progress.current > 0
                      ? String(progress.current)
                      : '...'}
                </span>
              </div>

              <div
                className="h-2 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--pt-surface-2)' }}
              >
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width:
                      progressPercent !== null
                        ? `${Math.max(4, progressPercent)}%`
                        : '35%',
                    backgroundColor: 'var(--pt-accent)',
                  }}
                />
              </div>

              {progress.currentTitle ? (
                <p
                  className="truncate text-[11px]"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {progress.currentTitle}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Final Report */}
          {report ? (
            <div
              className="space-y-3 rounded-[4px] border p-4"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor:
                  report.errors.length > 0 && report.added === 0 && report.updated === 0
                    ? 'rgba(248, 113, 113, 0.4)'
                    : 'var(--pt-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {report.errors.length > 0 &&
                  report.added === 0 &&
                  report.updated === 0 ? (
                    <AlertCircle
                      size={16}
                      style={{ color: 'var(--pt-status-dropped)' }}
                    />
                  ) : (
                    <CheckCircle2
                      size={16}
                      style={{ color: 'var(--pt-status-completed)' }}
                    />
                  )}
                  <span
                    className="text-xs font-bold"
                    style={{ color: 'var(--pt-text)' }}
                  >
                    {report.cancelled
                      ? t('libraryImport.reportCancelledTitle')
                      : t('libraryImport.reportTitle')}
                  </span>
                </div>
                <span
                  className="font-mono-tech text-[11px] uppercase"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {report.provider}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  {
                    label: t('libraryImport.statAdded'),
                    value: report.added,
                    color: 'var(--pt-status-completed)',
                  },
                  {
                    label: t('libraryImport.statUpdated'),
                    value: report.updated,
                    color: 'var(--pt-accent)',
                  },
                  {
                    label: t('libraryImport.statSkipped'),
                    value: report.skipped,
                    color: 'var(--pt-muted)',
                  },
                  {
                    label: t('libraryImport.statErrors'),
                    value: report.errors.length,
                    color:
                      report.errors.length > 0
                        ? 'var(--pt-status-dropped)'
                        : 'var(--pt-muted)',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-[4px] border p-2.5 text-center"
                    style={{
                      backgroundColor: 'var(--pt-surface)',
                      borderColor: 'var(--pt-border)',
                    }}
                  >
                    <div
                      className="font-mono-tech text-base font-bold"
                      style={{ color: stat.color }}
                    >
                      {stat.value}
                    </div>
                    <div
                      className="text-[10px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              {report.errors.length > 0 ? (
                <div
                  className="max-h-32 space-y-1 overflow-y-auto rounded-[4px] border p-2.5 text-[11px]"
                  style={{
                    backgroundColor: 'var(--pt-surface)',
                    borderColor: 'rgba(248, 113, 113, 0.35)',
                    color: 'var(--pt-text)',
                  }}
                >
                  {report.errors.map((errMsg, idx) => (
                    <div key={idx} className="leading-relaxed">
                      • {errMsg}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between gap-2 border-t px-5 py-3.5"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <button
            type="button"
            disabled={isRunning}
            onClick={handleOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-medium transition-colors hover:bg-[var(--pt-surface-2)] disabled:opacity-40"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-muted)',
            }}
          >
            <Settings size={13} />
            {t('libraryImport.configureKeysBtn')}
          </button>

          <div className="flex items-center gap-2">
            {isRunning ? (
              <button
                type="button"
                onClick={handleCancelImport}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-red-500/40 bg-red-500/15 px-4 py-2 text-xs font-semibold text-red-400"
              >
                <Square size={12} />
                {t('libraryImport.cancelImportBtn')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-[4px] border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--pt-surface-2)]"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                >
                  {t('common.close')}
                </button>
                <button
                  type="button"
                  disabled={!isCurrentReady}
                  onClick={() => void handleStartImport()}
                  className="inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-bold transition-opacity disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--pt-accent)',
                    color: 'var(--pt-accent-text)',
                  }}
                >
                  <Download size={14} />
                  {report
                    ? t('libraryImport.runAgainBtn')
                    : t('libraryImport.startImportBtn')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
