import React, { useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  Check,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  FolderX,
  Globe,
  HardDrive,
  Info,
  KeyRound,
  Keyboard,
  Loader2,
  Palette,
  Save,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CustomSelect } from '../components/ui/CustomSelect';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { AppLanguage } from '../i18n/types';
import type { AutoBackupMode } from '../storage/StorageAdapter';
import {
  hasElectronLoginBridge,
  type ElectronLoginProvider,
} from '../types/electron';
import { createEmptyDatabase } from '../types/schema';
import { countDatabaseRecords } from '../utils/backupJsonV3';
import { buildDemoSeedDatabase } from '../utils/seedDemoData';

export const SettingsView: React.FC = () => {
  const {
    db,
    settings,
    adapterInfo,
    updateSettings,
    replaceDatabase,
    connectLocalFolder,
    disconnectLocalFolder,
    openBackupModal,
    openOnboardingModal,
    openImportModal,
    setActiveRoute,
    showToast,
    confirm,
  } = useApp();
  const { t } = useI18n();

  const totalRecords = countDatabaseRecords(db);
  const electronLoginAvailable = hasElectronLoginBridge();

  const [tmdbApiKeyInput, setTmdbApiKeyInput] = useState(
    settings.tmdbApiKey ?? '',
  );
  const [steamApiKeyInput, setSteamApiKeyInput] = useState(
    settings.steamApiKey ?? '',
  );
  const [steamIdInput, setSteamIdInput] = useState(settings.steamId ?? '');
  const [cdnlibsTokenInput, setCdnlibsTokenInput] = useState(
    settings.cdnlibsToken ?? '',
  );
  const [animelibTokenInput, setAnimelibTokenInput] = useState(
    settings.animelibToken ?? '',
  );
  const [mangalibTokenInput, setMangalibTokenInput] = useState(
    settings.mangalibToken ?? '',
  );
  const [showTmdbKey, setShowTmdbKey] = useState(false);
  const [showSteamKey, setShowSteamKey] = useState(false);
  const [showCdnlibsToken, setShowCdnlibsToken] = useState(false);
  const [showAnimelibToken, setShowAnimelibToken] = useState(false);
  const [showMangalibToken, setShowMangalibToken] = useState(false);
  const [signingInProvider, setSigningInProvider] =
    useState<ElectronLoginProvider | null>(null);
  const [webLoginNoticeProvider, setWebLoginNoticeProvider] =
    useState<ElectronLoginProvider | null>(null);

  useEffect(() => {
    setTmdbApiKeyInput(settings.tmdbApiKey ?? '');
    setSteamApiKeyInput(settings.steamApiKey ?? '');
    setSteamIdInput(settings.steamId ?? '');
    setCdnlibsTokenInput(settings.cdnlibsToken ?? '');
    setAnimelibTokenInput(settings.animelibToken ?? '');
    setMangalibTokenInput(settings.mangalibToken ?? '');
  }, [
    settings.tmdbApiKey,
    settings.steamApiKey,
    settings.steamId,
    settings.cdnlibsToken,
    settings.animelibToken,
    settings.mangalibToken,
  ]);

  const handleSaveIntegrations = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      tmdbApiKey: tmdbApiKeyInput.trim() || undefined,
      steamApiKey: steamApiKeyInput.trim() || undefined,
      steamId: steamIdInput.trim() || undefined,
      cdnlibsToken: cdnlibsTokenInput.trim() || undefined,
      animelibToken: animelibTokenInput.trim() || undefined,
      mangalibToken: mangalibTokenInput.trim() || undefined,
    });
    showToast('success', t('toasts.integrationsSaved'));
  };

  const handleClearIntegrations = async () => {
    setTmdbApiKeyInput('');
    setSteamApiKeyInput('');
    setSteamIdInput('');
    setCdnlibsTokenInput('');
    setAnimelibTokenInput('');
    setMangalibTokenInput('');
    await updateSettings({
      tmdbApiKey: undefined,
      steamApiKey: undefined,
      steamId: undefined,
      steamSessionCookies: undefined,
      cdnlibsToken: undefined,
      animelibToken: undefined,
      mangalibToken: undefined,
    });
    showToast('info', t('toasts.integrationsCleared'));
  };

  const handleWindowLogin = async (provider: ElectronLoginProvider) => {
    if (!window.electronAPI?.loginProvider) {
      setWebLoginNoticeProvider(provider);
      return;
    }

    setWebLoginNoticeProvider(null);
    setSigningInProvider(provider);
    try {
      const result = await window.electronAPI.loginProvider(provider);
      if (!result.success) {
        showToast(
          'error',
          t('toasts.windowLoginFailed', {
            provider:
              provider === 'steam'
                ? 'Steam'
                : provider === 'animelib'
                  ? 'AnimeLib'
                  : 'MangaLib',
          }),
          result.error,
        );
        return;
      }

      if (provider === 'steam') {
        await updateSettings({
          steamId: result.steamId?.trim() || settings.steamId,
          steamSessionCookies: result.cookies?.trim() || settings.steamSessionCookies,
        });
      } else if (provider === 'animelib') {
        await updateSettings({
          animelibToken: result.token?.trim() || settings.animelibToken,
        });
      } else if (provider === 'mangalib') {
        await updateSettings({
          mangalibToken: result.token?.trim() || settings.mangalibToken,
        });
      }

      showToast(
        'success',
        t('toasts.windowLoginSuccess', {
          provider:
            provider === 'steam'
              ? 'Steam'
              : provider === 'animelib'
                ? 'AnimeLib'
                : 'MangaLib',
        }),
      );
    } catch (err) {
      showToast(
        'error',
        t('toasts.windowLoginFailed', {
          provider:
            provider === 'steam'
              ? 'Steam'
              : provider === 'animelib'
                ? 'AnimeLib'
                : 'MangaLib',
        }),
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setSigningInProvider(null);
    }
  };

  const handleLanguageChange = async (lang: AppLanguage) => {
    await updateSettings({ language: lang });
    showToast(
      'success',
      lang === 'en' ? 'Language switched to English' : 'Мову змінено на українську',
    );
  };

  const handleLoadDemoData = async () => {
    const ok = await confirm({
      title: t('settings.loadDemoConfirmTitle'),
      message: t('settings.loadDemoConfirmMsg'),
      confirmLabel: t('settings.loadDemoBtn'),
      cancelLabel: t('common.cancel'),
      tone: 'default',
    });
    if (!ok) return;

    const seeded = buildDemoSeedDatabase(db);
    await replaceDatabase(seeded);
    showToast('success', t('toasts.demoDataLoaded'));
  };

  const handleClearDatabase = async () => {
    const ok = await confirm({
      title: t('settings.clearDbConfirmTitle'),
      message: t('settings.clearDbConfirmMsg'),
      confirmLabel: t('settings.clearDbBtn'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await replaceDatabase(createEmptyDatabase());
    showToast('info', t('toasts.dbCleared'));
  };

  const shortcuts = [
    { keys: 'Ctrl / ⌘ + K', desc: t('settings.shortcutSearch') },
    { keys: 'N', desc: t('settings.shortcutNewItem') },
    { keys: 'Esc', desc: t('settings.shortcutCloseModal') },
    { keys: '1 – 6', desc: t('settings.shortcutCategories') },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <div className="flex items-center gap-2.5">
          <Settings className="h-5 w-5" style={{ color: 'var(--pt-accent)' }} />
          <h1 className="text-xl font-bold" style={{ color: 'var(--pt-text)' }}>
            {t('settings.title')}
          </h1>
        </div>
        <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
          {t('settings.subtitle')}
        </p>
      </div>

      {/* 1. Language */}
      <section
        className="space-y-3 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4" style={{ color: 'var(--pt-accent)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--pt-text)' }}>
            {t('language.title')}
          </h2>
        </div>
        <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
          {t('language.subtitle')}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                id: 'uk',
                label: t('language.ukLabel'),
                native: 'Українська',
              },
              {
                id: 'en',
                label: t('language.enLabel'),
                native: 'English',
              },
            ] as const
          ).map((opt) => {
            const active = settings.language === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleLanguageChange(opt.id)}
                className="flex items-center justify-between rounded-[4px] border px-4 py-3 text-left transition-colors"
                style={{
                  backgroundColor: active
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                  borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                }}
              >
                <div>
                  <div
                    className="text-xs font-bold"
                    style={{
                      color: active ? 'var(--pt-accent)' : 'var(--pt-text)',
                    }}
                  >
                    {opt.label}
                  </div>
                  <div
                    className="text-[11px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {opt.native}
                  </div>
                </div>
                <span
                  className="font-mono-tech rounded-[3px] px-2 py-0.5 text-[10px] font-bold uppercase"
                  style={{
                    backgroundColor: active
                      ? 'var(--pt-accent)'
                      : 'var(--pt-surface-2)',
                    color: active
                      ? 'var(--pt-accent-text)'
                      : 'var(--pt-muted)',
                  }}
                >
                  {opt.id}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Storage & Local Folder */}
      <section
        className="space-y-4 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive
              className="h-4 w-4"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('settings.storageTitle')}
            </h2>
          </div>
          <span
            className="font-mono-tech rounded-[3px] border px-2 py-0.5 text-[11px]"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-accent)',
            }}
          >
            {adapterInfo.label}
          </span>
        </div>

        <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
          {adapterInfo.location}
        </p>

        <div className="flex flex-wrap gap-2">
          {adapterInfo.type === 'filesystem' ? (
            <button
              type="button"
              onClick={() => void disconnectLocalFolder()}
              className="inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            >
              <FolderX className="h-3.5 w-3.5" />
              {t('settings.disconnectFolderBtn')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void connectLocalFolder()}
              className="inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              {t('settings.connectFolderBtn')}
            </button>
          )}

          <button
            type="button"
            onClick={openBackupModal}
            className="inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          >
            <Archive className="h-3.5 w-3.5" />
            {t('settings.openBackupManagerBtn')}
          </button>
        </div>

        <div className="max-w-xs">
          <CustomSelect<AutoBackupMode>
            label={t('settings.autoBackupLabel')}
            size="sm"
            value={settings.autoBackupMode}
            onChange={(mode) => void updateSettings({ autoBackupMode: mode })}
            options={[
              { value: 'off', label: t('settings.freqOff') },
              { value: 'daily', label: t('settings.freqDaily') },
              { value: 'weekly', label: t('settings.freqWeekly') },
              { value: 'on_item_created', label: t('settings.freqOnItemCreated') },
            ]}
          />
        </div>
      </section>

      {/* 2b. Integrations, Auth Hooks & Bulk Library Import */}
      <section
        className="space-y-4 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound
              className="h-4 w-4"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('settings.integrationsTitle')}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openImportModal('steam')}
              className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--pt-surface-2)]"
              style={{
                backgroundColor: 'var(--pt-accent-soft)',
                borderColor: 'var(--pt-accent-border)',
                color: 'var(--pt-accent-ink)',
              }}
            >
              <Download className="h-3.5 w-3.5" />
              {t('settings.importLibrariesBtn')}
            </button>
          </div>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: 'var(--pt-muted)' }}>
          {t('settings.integrationsSubtitle')}
        </p>

        {/* Window Sign-in Hooks (Electron .exe) */}
        <div
          className="space-y-2.5 rounded-[4px] border p-3.5"
          style={{
            backgroundColor: 'var(--pt-bg)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('settings.windowLoginTitle')}
            </span>
            <span
              className="font-mono-tech rounded-[3px] px-1.5 py-0.5 text-[10px]"
              style={{
                backgroundColor: electronLoginAvailable
                  ? 'var(--pt-accent-soft)'
                  : 'var(--pt-surface-2)',
                color: electronLoginAvailable
                  ? 'var(--pt-accent-ink)'
                  : 'var(--pt-muted)',
              }}
            >
              {electronLoginAvailable
                ? t('settings.electronBridgeReady')
                : t('settings.electronBridgeWebMode')}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                {
                  id: 'steam' as const,
                  label: 'Steam',
                  connected: Boolean(settings.steamSessionCookies || settings.steamId),
                },
                {
                  id: 'animelib' as const,
                  label: 'AnimeLib',
                  connected: Boolean(settings.animelibToken || settings.cdnlibsToken),
                },
                {
                  id: 'mangalib' as const,
                  label: 'MangaLib',
                  connected: Boolean(settings.mangalibToken || settings.cdnlibsToken),
                },
              ] as const
            ).map((prov) => {
              const isBusy = signingInProvider === prov.id;
              return (
                <button
                  key={prov.id}
                  type="button"
                  disabled={signingInProvider !== null}
                  onClick={() => void handleWindowLogin(prov.id)}
                  className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--pt-surface-2)] disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--pt-surface)',
                    borderColor: prov.connected
                      ? 'var(--pt-accent-border)'
                      : 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ExternalLink
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--pt-accent)' }}
                    />
                  )}
                  <span>
                    {t('settings.signInViaWindowBtn', { provider: prov.label })}
                  </span>
                  {prov.connected ? (
                    <Check
                      className="h-3 w-3"
                      style={{ color: 'var(--pt-accent)' }}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {!electronLoginAvailable ? (
            <div
              className="flex items-start gap-2 rounded-[4px] border px-3 py-2 text-[11px] leading-relaxed"
              style={{
                backgroundColor:
                  webLoginNoticeProvider !== null
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-surface)',
                borderColor:
                  webLoginNoticeProvider !== null
                    ? 'var(--pt-accent-border)'
                    : 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              <Info
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--pt-accent)' }}
              />
              <span>{t('settings.webLoginInlineHint')}</span>
            </div>
          ) : null}
        </div>

        <form onSubmit={(e) => void handleSaveIntegrations(e)} className="space-y-4">
          {/* TMDB API Key */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="pt-settings-tmdb-key"
                className="text-xs font-medium"
                style={{ color: 'var(--pt-text)' }}
              >
                {t('settings.tmdbKeyLabel')}
              </label>
              {settings.tmdbApiKey ? (
                <span
                  className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--pt-accent-soft)',
                    color: 'var(--pt-accent-ink)',
                  }}
                >
                  <Check className="h-3 w-3" />
                  {t('settings.keyConfiguredBadge')}
                </span>
              ) : null}
            </div>
            <div className="flex gap-2">
              <input
                id="pt-settings-tmdb-key"
                type={showTmdbKey ? 'text' : 'password'}
                autoComplete="off"
                value={tmdbApiKeyInput}
                onChange={(e) => setTmdbApiKeyInput(e.target.value)}
                placeholder={t('settings.tmdbKeyPlaceholder')}
                className="font-mono-tech h-9 flex-1 rounded-[4px] border px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowTmdbKey((v) => !v)}
                aria-label={
                  showTmdbKey
                    ? t('settings.hideSecretAria')
                    : t('settings.showSecretAria')
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border transition-colors hover:bg-[var(--pt-surface-2)]"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-muted)',
                }}
              >
                {showTmdbKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
              {t('settings.tmdbKeyHint')}
            </p>
          </div>

          {/* Steam Credentials: SteamID64 / Profile URL + Steam Web API Key */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pt-settings-steam-id"
                  className="text-xs font-medium"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {t('settings.steamIdLabel')}
                </label>
                {settings.steamId ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-accent-soft)',
                      color: 'var(--pt-accent-ink)',
                    }}
                  >
                    <Check className="h-3 w-3" />
                    {t('settings.keyConfiguredBadge')}
                  </span>
                ) : null}
              </div>
              <input
                id="pt-settings-steam-id"
                type="text"
                autoComplete="off"
                value={steamIdInput}
                onChange={(e) => setSteamIdInput(e.target.value)}
                placeholder={t('settings.steamIdPlaceholder')}
                className="font-mono-tech h-9 w-full rounded-[4px] border px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <p className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
                {t('settings.steamIdHint')}
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pt-settings-steam-key"
                  className="text-xs font-medium"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {t('settings.steamKeyLabel')}
                </label>
                {settings.steamApiKey ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-accent-soft)',
                      color: 'var(--pt-accent-ink)',
                    }}
                  >
                    <Check className="h-3 w-3" />
                    {t('settings.keyConfiguredBadge')}
                  </span>
                ) : null}
              </div>
              <div className="flex gap-2">
                <input
                  id="pt-settings-steam-key"
                  type={showSteamKey ? 'text' : 'password'}
                  autoComplete="off"
                  value={steamApiKeyInput}
                  onChange={(e) => setSteamApiKeyInput(e.target.value)}
                  placeholder={t('settings.steamKeyPlaceholder')}
                  className="font-mono-tech h-9 flex-1 rounded-[4px] border px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowSteamKey((v) => !v)}
                  aria-label={
                    showSteamKey
                      ? t('settings.hideSecretAria')
                      : t('settings.showSecretAria')
                  }
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border transition-colors hover:bg-[var(--pt-surface-2)]"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-muted)',
                  }}
                >
                  {showSteamKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
                {t('settings.steamKeyHint')}
              </p>
            </div>
          </div>

          {/* AnimeLib / MangaLib Shared Token + Optional Separate Tokens */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="pt-settings-cdnlibs-token"
                className="text-xs font-medium"
                style={{ color: 'var(--pt-text)' }}
              >
                {t('settings.cdnlibsTokenLabel')}
              </label>
              {settings.cdnlibsToken ? (
                <span
                  className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--pt-accent-soft)',
                    color: 'var(--pt-accent-ink)',
                  }}
                >
                  <Check className="h-3 w-3" />
                  {t('settings.keyConfiguredBadge')}
                </span>
              ) : null}
            </div>
            <div className="flex gap-2">
              <input
                id="pt-settings-cdnlibs-token"
                type={showCdnlibsToken ? 'text' : 'password'}
                autoComplete="off"
                value={cdnlibsTokenInput}
                onChange={(e) => setCdnlibsTokenInput(e.target.value)}
                placeholder={t('settings.cdnlibsTokenPlaceholder')}
                className="font-mono-tech h-9 flex-1 rounded-[4px] border px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowCdnlibsToken((v) => !v)}
                aria-label={
                  showCdnlibsToken
                    ? t('settings.hideSecretAria')
                    : t('settings.showSecretAria')
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border transition-colors hover:bg-[var(--pt-surface-2)]"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-muted)',
                }}
              >
                {showCdnlibsToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
              {t('settings.cdnlibsTokenHint')}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {/* Separate AnimeLib Token */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pt-settings-animelib-token"
                  className="text-xs font-medium"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {t('settings.animelibTokenLabel')}
                </label>
                {settings.animelibToken ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-accent-soft)',
                      color: 'var(--pt-accent-ink)',
                    }}
                  >
                    <Check className="h-3 w-3" />
                    {t('settings.keyConfiguredBadge')}
                  </span>
                ) : null}
              </div>
              <div className="flex gap-2">
                <input
                  id="pt-settings-animelib-token"
                  type={showAnimelibToken ? 'text' : 'password'}
                  autoComplete="off"
                  value={animelibTokenInput}
                  onChange={(e) => setAnimelibTokenInput(e.target.value)}
                  placeholder={t('settings.animelibTokenPlaceholder')}
                  className="font-mono-tech h-9 flex-1 rounded-[4px] border px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowAnimelibToken((v) => !v)}
                  aria-label={
                    showAnimelibToken
                      ? t('settings.hideSecretAria')
                      : t('settings.showSecretAria')
                  }
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border transition-colors hover:bg-[var(--pt-surface-2)]"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-muted)',
                  }}
                >
                  {showAnimelibToken ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Separate MangaLib Token */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pt-settings-mangalib-token"
                  className="text-xs font-medium"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {t('settings.mangalibTokenLabel')}
                </label>
                {settings.mangalibToken ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-accent-soft)',
                      color: 'var(--pt-accent-ink)',
                    }}
                  >
                    <Check className="h-3 w-3" />
                    {t('settings.keyConfiguredBadge')}
                  </span>
                ) : null}
              </div>
              <div className="flex gap-2">
                <input
                  id="pt-settings-mangalib-token"
                  type={showMangalibToken ? 'text' : 'password'}
                  autoComplete="off"
                  value={mangalibTokenInput}
                  onChange={(e) => setMangalibTokenInput(e.target.value)}
                  placeholder={t('settings.mangalibTokenPlaceholder')}
                  className="font-mono-tech h-9 flex-1 rounded-[4px] border px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowMangalibToken((v) => !v)}
                  aria-label={
                    showMangalibToken
                      ? t('settings.hideSecretAria')
                      : t('settings.showSecretAria')
                  }
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border transition-colors hover:bg-[var(--pt-surface-2)]"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-muted)',
                  }}
                >
                  {showMangalibToken ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              <Save className="h-3.5 w-3.5" />
              {t('settings.saveIntegrationsBtn')}
            </button>
            {(settings.tmdbApiKey ||
              settings.steamApiKey ||
              settings.steamId ||
              settings.steamSessionCookies ||
              settings.cdnlibsToken ||
              settings.animelibToken ||
              settings.mangalibToken) ? (
              <button
                type="button"
                onClick={() => void handleClearIntegrations()}
                className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-muted)',
                }}
              >
                {t('common.clear')}
              </button>
            ) : null}
          </div>
        </form>
      </section>

      {/* 3. Appearance & Guide */}
      <section
        className="space-y-3 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4" style={{ color: 'var(--pt-accent)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--pt-text)' }}>
            {t('settings.appearanceGuideTitle')}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveRoute('customization')}
            className="inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          >
            <Palette className="h-3.5 w-3.5" />
            {t('settings.openCustomizationBtn')}
          </button>

          <button
            type="button"
            onClick={openOnboardingModal}
            className="inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          >
            <BookOpen className="h-3.5 w-3.5" />
            {t('settings.openGuideBtn')}
          </button>
        </div>
      </section>

      {/* 4. Keyboard Shortcuts */}
      <section
        className="space-y-3 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Keyboard
            className="h-4 w-4"
            style={{ color: 'var(--pt-accent)' }}
          />
          <h2 className="text-sm font-bold" style={{ color: 'var(--pt-text)' }}>
            {t('settings.shortcutsTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {shortcuts.map((sc) => (
            <div
              key={sc.keys}
              className="flex items-center justify-between rounded-[4px] border px-3 py-2 text-xs"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
              }}
            >
              <span style={{ color: 'var(--pt-muted)' }}>{sc.desc}</span>
              <kbd
                className="font-mono-tech rounded-[3px] border px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              >
                {sc.keys}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Database Management */}
      <section
        className="space-y-3 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database
              className="h-4 w-4"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('settings.databaseTitle')}
            </h2>
          </div>
          <span
            className="font-mono-tech text-xs"
            style={{ color: 'var(--pt-muted)' }}
          >
            {t('settings.recordsCount', {
              items: db.items.length,
              total: totalRecords,
            })}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleLoadDemoData()}
            className="inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t('settings.loadDemoBtn')}
          </button>

          <button
            type="button"
            onClick={() => void handleClearDatabase()}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('settings.clearDbBtn')}
          </button>
        </div>
      </section>

      {/* 6. About */}
      <section
        className="flex items-center justify-between rounded-[4px] border px-5 py-3.5 text-xs"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
          color: 'var(--pt-muted)',
        }}
      >
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4" style={{ color: 'var(--pt-accent)' }} />
          <span>{t('settings.aboutLine')}</span>
        </div>
        <span className="font-mono-tech">JSON v3 • Offline-First</span>
      </section>
    </div>
  );
};
