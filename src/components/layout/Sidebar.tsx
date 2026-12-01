import {
  BookOpen,
  Calendar,
  FolderKanban,
  GitBranch,
  HardDrive,
  Layers,
  ListOrdered,
  MapPin,
  Palette,
  Play,
  Settings,
  Shapes,
  StickyNote,
  Tags,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import { NAV_GROUPS, type RouteId } from '../../types/navigation';
import { isActiveStatus } from '../../utils/mediaHelpers';
import { PlumaTsukiLogo } from '../ui/PlumaTsukiLogo';

export const ROUTE_ICONS: Record<RouteId, LucideIcon> = {
  library: BookOpen,
  active_now: Play,
  profile: User,
  characters: Users,
  locations: MapPin,
  collections: Layers,
  relation_map: GitBranch,
  play_order: ListOrdered,
  calendar: Calendar,
  personal_notes: StickyNote,
  genres: Shapes,
  tag_manager: Tags,
  customization: Palette,
  settings: Settings,
};

export function Sidebar() {
  const {
    db,
    activeRoute,
    setActiveRoute,
    sidebarCollapsed,
    adapterInfo,
    backups,
    openBackupModal,
  } = useApp();
  const { t, routeLabel, navGroupLabel } = useI18n();

  const routeCounts = useMemo<Partial<Record<RouteId, number>>>(() => {
    const visibleItems = db.items.filter((item) => !item.isHidden);
    const activeItemsCount = visibleItems.filter((item) =>
      isActiveStatus(item.status),
    ).length;

    const uniqueGenres = new Set<string>();
    for (const item of visibleItems) {
      for (const genre of item.genres) {
        const trimmed = genre.trim();
        if (trimmed) uniqueGenres.add(trimmed);
      }
    }

    return {
      library: visibleItems.length,
      active_now: activeItemsCount,
      characters: db.characters.length,
      locations: db.locations.length,
      collections: db.collections.length,
      relation_map: db.mediaRelations.length,
      play_order: db.playOrderGroups.length,
      calendar: db.calendarEvents.length,
      personal_notes: db.personalNotes.length,
      genres: uniqueGenres.size,
      tag_manager: db.tags.length,
    };
  }, [db]);

  return (
    <aside
      aria-label={t('nav.ariaLabel')}
      className="flex h-full shrink-0 flex-col select-none"
      style={{
        width: sidebarCollapsed ? '68px' : '240px',
        backgroundColor: 'var(--pt-sidebar)',
        borderRight: '1px solid var(--pt-border)',
      }}
    >
      {/* Top Brand Block */}
      <div
        className={`flex h-14 shrink-0 items-center ${
          sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3.5'
        }`}
        style={{ borderBottom: '1px solid var(--pt-border)' }}
      >
        <PlumaTsukiLogo size={32} />
        {!sidebarCollapsed ? (
          <div className="min-w-0 flex-1">
            <div
              className="truncate text-sm font-semibold leading-tight tracking-tight"
              style={{ color: 'var(--pt-text)' }}
            >
              PlumaTsuki
            </div>
            <div
              className="font-mono-tech mt-0.5 truncate text-[10px] tracking-wider"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('nav.brandSubtitle')}
            </div>
          </div>
        ) : null}
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <div className="flex flex-col gap-4">
          {NAV_GROUPS.map((group) => {
            const localizedGroupLabel = navGroupLabel(group.id);
            return (
              <div key={group.id}>
                {!sidebarCollapsed ? (
                  <div
                    className="mb-1.5 px-2 text-[11px] font-medium tracking-wide"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {localizedGroupLabel}
                  </div>
                ) : (
                  <div
                    className="mx-auto mb-2 h-px w-6"
                    style={{ backgroundColor: 'var(--pt-border)' }}
                    aria-hidden="true"
                  />
                )}

                <ul className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const Icon = ROUTE_ICONS[item.id];
                    const isActive = activeRoute === item.id;
                    const count = routeCounts[item.id];
                    const localizedLabel = routeLabel(item.id);

                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setActiveRoute(item.id)}
                          title={
                            sidebarCollapsed
                              ? count !== undefined
                                ? `${localizedLabel} (${count})`
                                : localizedLabel
                              : undefined
                          }
                          aria-current={isActive ? 'page' : undefined}
                        className={`group flex h-9 w-full items-center transition-colors duration-150 ${
                          sidebarCollapsed
                            ? 'justify-center px-0'
                            : 'justify-between gap-2 px-2.5'
                        }`}
                        style={{
                          borderRadius: 'var(--pt-radius-sm)',
                          backgroundColor: isActive
                            ? 'var(--pt-accent-soft)'
                            : 'transparent',
                          border: `1px solid ${
                            isActive ? 'var(--pt-accent-border)' : 'transparent'
                          }`,
                          color: isActive ? 'var(--pt-accent-ink)' : 'var(--pt-text)',
                        }}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            size={16}
                            className="shrink-0 transition-colors duration-150"
                            style={{
                              color: isActive
                                ? 'var(--pt-accent-ink)'
                                : 'var(--pt-muted)',
                            }}
                          />
                          {!sidebarCollapsed ? (
                            <span
                              className={`truncate text-[13px] whitespace-nowrap ${
                                isActive ? 'font-semibold' : 'font-medium'
                              }`}
                            >
                              {localizedLabel}
                            </span>
                          ) : null}
                        </span>

                        {!sidebarCollapsed && count !== undefined ? (
                          <span
                            className="font-mono-tech shrink-0 text-[11px]"
                            style={{
                              color: isActive
                                ? 'var(--pt-accent-ink)'
                                : 'var(--pt-muted)',
                            }}
                          >
                            {count}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
                </ul>
              </div>
            );
          })}
        </div>
      </nav>

      {/* Bottom Footer: Local storage status, offline indicator, JSON v3 backup button */}
      <div
        className={`shrink-0 ${sidebarCollapsed ? 'px-2 py-2.5' : 'px-3 py-2.5'}`}
        style={{
          borderTop: '1px solid var(--pt-border)',
          backgroundColor: 'var(--pt-sidebar)',
        }}
      >
        {sidebarCollapsed ? (
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="flex h-8 w-8 items-center justify-center"
              title={`${t('nav.sidebar.storagePrefix')}: ${adapterInfo.label} · ${t('nav.sidebar.offline')}`}
              style={{
                backgroundColor: 'var(--pt-surface)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-accent-ink)',
              }}
            >
              {adapterInfo.type === 'filesystem' ? (
                <FolderKanban size={15} />
              ) : (
                <HardDrive size={15} />
              )}
            </div>
            <button
              type="button"
              onClick={openBackupModal}
              title={t('nav.sidebar.backupButton', { count: backups.length })}
              className="font-mono-tech px-1.5 py-0.5 text-[9px] font-semibold transition-colors duration-150 hover:bg-[var(--pt-accent-soft)]"
              style={{
                backgroundColor: 'var(--pt-accent-soft)',
                border: '1px solid var(--pt-accent-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-accent-ink)',
              }}
            >
              v3·{backups.length}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {adapterInfo.type === 'filesystem' ? (
                <FolderKanban
                  size={14}
                  className="shrink-0"
                  style={{ color: 'var(--pt-accent-ink)' }}
                />
              ) : (
                <HardDrive
                  size={14}
                  className="shrink-0"
                  style={{ color: 'var(--pt-muted)' }}
                />
              )}
              <span
                className="font-mono-tech truncate text-xs"
                style={{ color: 'var(--pt-text)' }}
                title={adapterInfo.location}
              >
                {adapterInfo.label}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span
                className="font-mono-tech text-[11px] whitespace-nowrap"
                style={{ color: 'var(--pt-status-completed)' }}
              >
                {t('nav.sidebar.offlinePill')}
              </span>
              <button
                type="button"
                onClick={openBackupModal}
                title={t('nav.sidebar.backupTitle')}
                className="font-mono-tech px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap transition-colors duration-150 hover:brightness-110"
                style={{
                  backgroundColor: 'var(--pt-accent-soft)',
                  border: '1px solid var(--pt-accent-border)',
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-accent-ink)',
                }}
              >
                {t('nav.sidebar.backupButton', { count: backups.length })}
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
