import React, { useMemo, useState } from 'react';
import {
  Activity,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Film,
  Palette,
  Plus,
  Trash2,
} from 'lucide-react';
import { CalendarEventModal } from '../components/calendar/CalendarEventModal';
import { DateStyleModal } from '../components/calendar/DateStyleModal';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { CalendarDateStyle, CalendarEvent } from '../types/schema';
import {
  buildActivityLogEntry,
  resolveSafeCoverUrl,
} from '../utils/mediaHelpers';

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const CalendarView: React.FC = () => {
  const { db, updateDatabase, openItemDetail, showToast, confirm } = useApp();
  const {
    t,
    monthName,
    weekdaysShort,
    formatFullDate,
    calendarEventTypeLabel,
  } = useI18n();

  const today = useMemo(() => new Date(), []);
  const todayStr = toIsoDate(today);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);

  const itemsById = useMemo(
    () => new Map(db.items.map((i) => [i.id, i])),
    [db.items],
  );

  const stylesByDate = useMemo(() => {
    const map = new Map<string, CalendarDateStyle>();
    db.calendarDateStyles.forEach((s) => map.set(s.dateString, s));
    return map;
  }, [db.calendarDateStyles]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    db.calendarEvents.forEach((ev) => {
      const list = map.get(ev.dateString) || [];
      list.push(ev);
      map.set(ev.dateString, list);
    });
    return map;
  }, [db.calendarEvents]);

  const logsByDate = useMemo(() => {
    const map = new Map<string, (typeof db.activityLogs)[number][]>();
    db.activityLogs.forEach((log) => {
      const key = toIsoDate(new Date(log.timestamp));
      const list = map.get(key) || [];
      list.push(log);
      map.set(key, list);
    });
    return map;
  }, [db.activityLogs]);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{
      dateStr: string;
      dayNum: number;
      inCurrentMonth: boolean;
    }> = [];

    const prevMonthLastDate = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthLastDate - i);
      cells.push({
        dateStr: toIsoDate(d),
        dayNum: d.getDate(),
        inCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({
        dateStr: toIsoDate(d),
        dayNum: day,
        inCurrentMonth: true,
      });
    }

    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const d = new Date(viewYear, viewMonth + 1, nextDay++);
      cells.push({
        dateStr: toIsoDate(d),
        dayNum: d.getDate(),
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateStr(todayStr);
  };

  const handleSaveEvent = async (event: CalendarEvent) => {
    const isEditing = Boolean(editingEvent);
    await updateDatabase((prev) => {
      const exists = prev.calendarEvents.some((e) => e.id === event.id);
      const nextEvents = exists
        ? prev.calendarEvents.map((e) => (e.id === event.id ? event : e))
        : [...prev.calendarEvents, event];
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: exists ? 'CALENDAR_EVENT_UPDATED' : 'CALENDAR_EVENT_ADDED',
        targetId: event.mediaItemId,
        targetTitle: event.title,
        newValue: event.dateString,
        description: exists
          ? `Оновлено подію календаря «${event.title}» (${event.dateString})`
          : `Додано подію календаря «${event.title}» (${event.dateString})`,
      });
      return {
        ...prev,
        calendarEvents: nextEvents,
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });
    showToast(
      'success',
      isEditing
        ? t('toasts.calendarEventUpdated')
        : t('toasts.calendarEventCreated'),
    );
  };

  const handleDeleteEvent = async (target: CalendarEvent) => {
    const ok = await confirm({
      title: t('calendar.deleteEventTitle'),
      message: t('calendar.deleteEventMessage', { title: target.title }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await updateDatabase((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((e) => e.id !== target.id),
    }));
    showToast('info', t('toasts.calendarEventDeleted'));
  };

  const handleSaveDateStyle = async (style: CalendarDateStyle) => {
    await updateDatabase((prev) => {
      const exists = prev.calendarDateStyles.some(
        (s) => s.dateString === style.dateString,
      );
      return {
        ...prev,
        calendarDateStyles: exists
          ? prev.calendarDateStyles.map((s) =>
              s.dateString === style.dateString ? style : s,
            )
          : [...prev.calendarDateStyles, style],
      };
    });
    showToast('success', t('toasts.dateStyleSaved'));
  };

  const handleResetDateStyle = async (dateString: string) => {
    await updateDatabase((prev) => ({
      ...prev,
      calendarDateStyles: prev.calendarDateStyles.filter(
        (s) => s.dateString !== dateString,
      ),
    }));
    showToast('info', t('toasts.dateStyleReset'));
  };

  const selectedDateEvents = eventsByDate.get(selectedDateStr) || [];
  const selectedDateLogs = logsByDate.get(selectedDateStr) || [];
  const selectedDateStyle = stylesByDate.get(selectedDateStr) || null;
  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedDateStr.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }, [selectedDateStr]);

  const weekdays = weekdaysShort();

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-6 lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarIcon
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {monthName(viewMonth)} {viewYear}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToday}
              className="rounded-[4px] border px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            >
              {t('calendar.todayBtn')}
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              className="rounded-[4px] border p-1.5"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="rounded-[4px] border p-1.5"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          className="overflow-hidden rounded-[4px] border"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <div
            className="grid grid-cols-7 border-b"
            style={{ borderColor: 'var(--pt-border)' }}
          >
            {weekdays.map((wd) => (
              <div
                key={wd}
                className="py-2 text-center text-[11px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--pt-muted)' }}
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {calendarDays.map((cell) => {
              const isSelected = cell.dateStr === selectedDateStr;
              const isToday = cell.dateStr === todayStr;
              const dayEvents = eventsByDate.get(cell.dateStr) || [];
              const dayLogs = logsByDate.get(cell.dateStr) || [];
              const style = stylesByDate.get(cell.dateStr);
              const bgImg = resolveSafeCoverUrl(style?.imageUrl);

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDateStr(cell.dateStr)}
                  className="relative flex min-h-[86px] flex-col justify-between border-r border-b p-2 text-left transition-colors"
                  style={{
                    borderColor: isSelected
                      ? 'var(--pt-accent)'
                      : 'var(--pt-border)',
                    backgroundColor: isSelected
                      ? 'var(--pt-accent-soft)'
                      : 'transparent',
                    opacity: cell.inCurrentMonth ? 1 : 0.45,
                  }}
                >
                  {bgImg && (
                    <div
                      className="pointer-events-none absolute inset-0 bg-cover bg-center"
                      style={{
                        backgroundImage: `url("${bgImg}")`,
                        opacity: style?.imageAlpha ?? 0.35,
                      }}
                    />
                  )}

                  <div className="relative z-10 flex items-center justify-between">
                    <span
                      className="font-mono-tech flex h-6 w-6 items-center justify-center rounded-[3px] text-xs font-bold"
                      style={{
                        backgroundColor: isToday
                          ? 'var(--pt-accent)'
                          : 'transparent',
                        color: isToday
                          ? 'var(--pt-accent-text)'
                          : 'var(--pt-text)',
                      }}
                    >
                      {cell.dayNum}
                    </span>

                    {dayLogs.length > 0 && (
                      <span
                        className="font-mono-tech rounded-[3px] px-1 text-[10px]"
                        style={{
                          backgroundColor: 'var(--pt-bg)',
                          color: 'var(--pt-muted)',
                        }}
                      >
                        {dayLogs.length}
                      </span>
                    )}
                  </div>

                  <div className="relative z-10 mt-1 space-y-0.5">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className="truncate rounded-[2px] px-1 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--pt-accent-soft)',
                          color: 'var(--pt-accent)',
                        }}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <div
                        className="text-[10px] font-semibold"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        +{dayEvents.length - 2}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        className="flex w-full shrink-0 flex-col space-y-4 rounded-[4px] border p-4 lg:w-80"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div
          className="border-b pb-3"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                className="text-sm font-bold"
                style={{ color: 'var(--pt-text)' }}
              >
                {formatFullDate(selectedDateObj).title}
              </h2>
              <p
                className="text-[11px] capitalize"
                style={{ color: 'var(--pt-muted)' }}
              >
                {formatFullDate(selectedDateObj).weekday}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsStyleModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-[4px] border px-2 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
              title={t('calendar.styleDayBtn')}
            >
              <Palette
                className="h-3.5 w-3.5"
                style={{ color: 'var(--pt-accent)' }}
              />
              {t('calendar.styleDayBtn')}
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('calendar.eventsSectionTitle')} ({selectedDateEvents.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingEvent(null);
                setIsEventModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              <Plus className="h-3 w-3" />
              {t('calendar.addEventBtn')}
            </button>
          </div>

          {selectedDateEvents.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('calendar.noEventsForDay')}
            </p>
          ) : (
            <div className="space-y-2">
              {selectedDateEvents.map((ev) => {
                const linkedItem =
                  ev.mediaItemId !== null
                    ? itemsById.get(ev.mediaItemId)
                    : undefined;
                return (
                  <div
                    key={ev.id}
                    className="rounded-[4px] border p-2.5"
                    style={{
                      backgroundColor: 'var(--pt-bg)',
                      borderColor: 'var(--pt-border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className="inline-block rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--pt-accent-soft)',
                            color: 'var(--pt-accent)',
                          }}
                        >
                          {calendarEventTypeLabel(ev.eventType)}
                        </span>
                        <div
                          className="mt-1 text-xs font-bold"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          {ev.title}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(ev);
                            setIsEventModalOpen(true);
                          }}
                          className="rounded-[3px] p-1 hover:bg-white/5"
                          style={{ color: 'var(--pt-muted)' }}
                        >
                          <Edit2 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEvent(ev)}
                          className="rounded-[3px] p-1 text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {linkedItem && (
                      <button
                        type="button"
                        onClick={() => openItemDetail(linkedItem.id)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                        style={{ color: 'var(--pt-accent)' }}
                      >
                        <Film className="h-3 w-3" />
                        {linkedItem.title}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="space-y-2 border-t pt-3"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex items-center gap-1.5">
            <Activity
              className="h-3.5 w-3.5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h3
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('calendar.activitySectionTitle')} ({selectedDateLogs.length})
            </h3>
          </div>

          {selectedDateLogs.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('calendar.noActivityForDay')}
            </p>
          ) : (
            <div className="max-h-60 space-y-1.5 overflow-y-auto">
              {selectedDateLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-[4px] border px-2.5 py-1.5 text-[11px]"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                >
                  {log.description || log.targetTitle}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <CalendarEventModal
        isOpen={isEventModalOpen}
        onClose={() => setIsEventModalOpen(false)}
        defaultDateString={selectedDateStr}
        initialEvent={editingEvent}
        allEvents={db.calendarEvents}
        allItems={db.items}
        onSave={handleSaveEvent}
      />

      <DateStyleModal
        isOpen={isStyleModalOpen}
        onClose={() => setIsStyleModalOpen(false)}
        dateString={selectedDateStr}
        initialStyle={selectedDateStyle}
        onSave={handleSaveDateStyle}
        onReset={handleResetDateStyle}
      />
    </div>
  );
};
