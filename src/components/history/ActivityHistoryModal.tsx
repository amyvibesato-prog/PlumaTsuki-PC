import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ExternalLink, Search, Trash2, X } from 'lucide-react';
import { ActivityPeriodFilter, useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import {
  ActivityEventCategory,
  classifyActivityEvent,
  getActivityBadgeStyle,
  groupLogsByDay,
} from './activityHistoryHelpers';

interface ActivityHistoryModalProps {
  isOpen: boolean;
  initialPeriod?: ActivityPeriodFilter;
  onClose: () => void;
}

export const ActivityHistoryModal: React.FC<ActivityHistoryModalProps> = ({
  isOpen,
  initialPeriod = 'all',
  onClose,
}) => {
  const { db, updateDatabase, openItemDetail, showToast, confirm } = useApp();
  const { t, lang } = useI18n();

  const [period, setPeriod] = useState<ActivityPeriodFilter>(initialPeriod);
  const [category, setCategory] = useState<ActivityEventCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPeriod(initialPeriod);
    }
  }, [isOpen, initialPeriod]);

  const itemsById = useMemo(
    () => new Map(db.items.map((i) => [i.id, i])),
    [db.items],
  );

  const filteredLogs = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const cutoff =
      period === 'day'
        ? now - dayMs
        : period === 'week'
          ? now - 7 * dayMs
          : period === 'month'
            ? now - 30 * dayMs
            : 0;
    const q = searchQuery.trim().toLowerCase();

    return [...db.activityLogs]
      .filter((log) => {
        if (cutoff > 0 && log.timestamp < cutoff) return false;
        if (
          category !== 'ALL' &&
          classifyActivityEvent(log.eventType) !== category
        ) {
          return false;
        }
        if (q) {
          const text =
            `${log.description || ''} ${log.targetTitle || ''} ${log.eventType || ''}`.toLowerCase();
          if (!text.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [db.activityLogs, period, category, searchQuery]);

  const groupedLogs = useMemo(
    () => groupLogsByDay(filteredLogs, lang),
    [filteredLogs, lang],
  );

  if (!isOpen) return null;

  const handleClearHistory = async () => {
    const ok = await confirm({
      title: t('history.clearTitle'),
      message: t('history.clearMessage'),
      confirmLabel: t('history.clearConfirmBtn'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await updateDatabase((prev) => ({
      ...prev,
      activityLogs: [],
    }));
    showToast('info', t('toasts.historyCleared'));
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
            <Activity
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <div>
              <h2
                className="text-base font-bold"
                style={{ color: 'var(--pt-text)' }}
              >
                {t('history.title')}
              </h2>
              <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
                {t('history.countLine', {
                  shown: filteredLogs.length,
                  total: db.activityLogs.length,
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {db.activityLogs.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearHistory()}
                className="inline-flex items-center gap-1 rounded-[4px] border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('history.clearBtn')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] p-1.5 hover:bg-white/5"
              style={{ color: 'var(--pt-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          className="space-y-3 border-b p-4"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'day', label: t('history.periodDay') },
                  { id: 'week', label: t('history.periodWeek') },
                  { id: 'month', label: t('history.periodMonth') },
                  { id: 'all', label: t('history.periodAll') },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className="rounded-[4px] border px-2.5 py-1 text-xs font-medium"
                  style={{
                    backgroundColor:
                      period === p.id
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-bg)',
                    borderColor:
                      period === p.id ? 'var(--pt-accent)' : 'var(--pt-border)',
                    color:
                      period === p.id ? 'var(--pt-accent)' : 'var(--pt-muted)',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'ALL', label: t('history.catAll') },
                  { id: 'STATUS', label: t('history.catStatus') },
                  { id: 'PROGRESS', label: t('history.catProgress') },
                  { id: 'RATING', label: t('history.catRating') },
                  { id: 'CREATED', label: t('history.catCreated') },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className="rounded-[4px] border px-2 py-1 text-[11px] font-medium"
                  style={{
                    backgroundColor:
                      category === c.id
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-bg)',
                    borderColor:
                      category === c.id
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                    color:
                      category === c.id
                        ? 'var(--pt-accent)'
                        : 'var(--pt-muted)',
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--pt-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('history.searchPlaceholder')}
              className="w-full rounded-[4px] border py-1.5 pr-3 pl-8 text-xs outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {groupedLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Activity
                className="mb-2 h-8 w-8 opacity-30"
                style={{ color: 'var(--pt-muted)' }}
              />
              <p
                className="text-sm font-semibold"
                style={{ color: 'var(--pt-text)' }}
              >
                {t('history.emptyTitle')}
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
                {t('history.emptyDesc')}
              </p>
            </div>
          ) : (
            groupedLogs.map((group) => (
              <div key={group.dateKey} className="space-y-2">
                <h3
                  className="text-xs font-semibold tracking-wider uppercase"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {group.heading}
                </h3>
                <div className="space-y-1.5">
                  {group.entries.map((log) => {
                    const badge = getActivityBadgeStyle(log.eventType);
                    const timeStr = new Date(log.timestamp).toLocaleTimeString(
                      lang === 'en' ? 'en-US' : 'uk-UA',
                      { hour: '2-digit', minute: '2-digit' },
                    );
                    const linkedItem =
                      log.targetId !== null
                        ? itemsById.get(log.targetId)
                        : undefined;

                    return (
                      <div
                        key={log.id}
                        className="flex items-start justify-between gap-3 rounded-[4px] border px-3 py-2"
                        style={{
                          backgroundColor: 'var(--pt-bg)',
                          borderColor: 'var(--pt-border)',
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: `${badge.color}22`,
                                color: badge.color,
                              }}
                            >
                              {t(badge.labelKey)}
                            </span>
                            <span
                              className="font-mono-tech text-[11px]"
                              style={{ color: 'var(--pt-muted)' }}
                            >
                              {timeStr}
                            </span>
                          </div>
                          <p
                            className="mt-1 text-xs"
                            style={{ color: 'var(--pt-text)' }}
                          >
                            {log.description || log.targetTitle}
                          </p>
                        </div>

                        {linkedItem && (
                          <button
                            type="button"
                            onClick={() => {
                              openItemDetail(linkedItem.id);
                              onClose();
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border px-2 py-1 text-[11px] hover:border-[var(--pt-accent)]"
                            style={{
                              backgroundColor: 'var(--pt-surface)',
                              borderColor: 'var(--pt-border)',
                              color: 'var(--pt-accent)',
                            }}
                          >
                            <ExternalLink className="h-3 w-3" />
                            {t('history.openItemBtn')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
