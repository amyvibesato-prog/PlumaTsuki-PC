import {
  FolderKanban,
  HardDrive,
  History,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import { NAV_GROUPS } from '../../types/navigation';

export function TopBar() {
  const {
    activeRoute,
    sidebarCollapsed,
    toggleSidebar,
    adapterInfo,
    openActivityHistory,
  } = useApp();
  const { t, routeLabel, navGroupLabel } = useI18n();

  const currentGroupId =
    NAV_GROUPS.find((group) =>
      group.items.some((item) => item.id === activeRoute),
    )?.id ?? 'core';

  return (
    <header
      className="flex h-14 shrink-0 items-center justify-between gap-4 px-5"
      style={{
        backgroundColor: 'var(--pt-topbar)',
        borderBottom: '1px solid var(--pt-border)',
      }}
    >
      {/* Left: Sidebar toggle + current section title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={
            sidebarCollapsed
              ? t('nav.sidebar.expand')
              : t('nav.sidebar.collapse')
          }
          title={
            sidebarCollapsed
              ? t('nav.sidebar.expandHint')
              : t('nav.sidebar.collapseHint')
          }
          className="flex h-9 w-9 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-2)]"
          style={{
            borderRadius: 'var(--pt-radius-sm)',
            border: '1px solid var(--pt-border)',
            backgroundColor: 'var(--pt-surface)',
            color: 'var(--pt-text)',
          }}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen size={15} />
          ) : (
            <PanelLeftClose size={15} />
          )}
        </button>

        <div className="flex min-w-0 items-baseline gap-2">
          <h1
            className="truncate text-[15px] font-semibold tracking-tight whitespace-nowrap"
            style={{ color: 'var(--pt-text)' }}
          >
            {routeLabel(activeRoute)}
          </h1>
          <span
            className="hidden truncate text-xs sm:inline"
            style={{ color: 'var(--pt-muted)' }}
          >
            / {navGroupLabel(currentGroupId)}
          </span>
        </div>
      </div>

      {/* Right: Activity History button + Active storage badge + Ctrl+B shortcut hint */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => openActivityHistory('week')}
          aria-label={t('nav.sidebar.historyTitle')}
          title={t('nav.sidebar.historyTitle')}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center transition-colors duration-150 hover:border-[var(--pt-accent-border)] hover:bg-[var(--pt-surface-2)] hover:text-[var(--pt-accent-ink)]"
          style={{
            backgroundColor: 'var(--pt-surface)',
            border: '1px solid var(--pt-border)',
            borderRadius: 'var(--pt-radius-sm)',
            color: 'var(--pt-text)',
          }}
        >
          <History size={16} />
        </button>

        <div
          className="inline-flex h-9 items-center gap-1.5 px-2.5 text-xs whitespace-nowrap"
          style={{
            backgroundColor: 'var(--pt-surface)',
            border: `1px solid ${
              adapterInfo.type === 'filesystem'
                ? 'var(--pt-accent-border)'
                : 'var(--pt-border)'
            }`,
            borderRadius: 'var(--pt-radius-sm)',
            color:
              adapterInfo.type === 'filesystem'
                ? 'var(--pt-accent-ink)'
                : 'var(--pt-text)',
          }}
          title={`${t('nav.sidebar.activeStorage')}: ${adapterInfo.location}`}
        >
          {adapterInfo.type === 'filesystem' ? (
            <FolderKanban size={13} className="shrink-0" />
          ) : (
            <HardDrive
              size={13}
              className="shrink-0"
              style={{ color: 'var(--pt-muted)' }}
            />
          )}
          <span className="font-mono-tech text-[11px]">{adapterInfo.label}</span>
        </div>

        <button
          type="button"
          onClick={toggleSidebar}
          className="font-mono-tech hidden h-9 items-center px-2.5 text-[11px] whitespace-nowrap transition-colors duration-150 hover:border-[var(--pt-border-strong)] sm:inline-flex"
          style={{
            backgroundColor: 'var(--pt-surface)',
            border: '1px solid var(--pt-border)',
            borderRadius: 'var(--pt-radius-sm)',
            color: 'var(--pt-muted)',
          }}
          title={t('nav.sidebar.toggleHint')}
        >
          Ctrl+B
        </button>
      </div>
    </header>
  );
}
