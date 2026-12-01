import React, { useEffect, useState } from 'react';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { CalendarEvent, MediaItem } from '../../types/schema';
import { getNextId } from '../../utils/mediaHelpers';
import { CustomSelect } from '../ui/CustomSelect';

const EVENT_TYPE_KEYS = ['RELEASE', 'REMINDER', 'SESSION', 'CUSTOM'] as const;

interface CalendarEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDateString: string;
  initialEvent: CalendarEvent | null;
  allEvents: CalendarEvent[];
  allItems: MediaItem[];
  onSave: (event: CalendarEvent) => Promise<void>;
}

export const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
  isOpen,
  onClose,
  defaultDateString,
  initialEvent,
  allEvents,
  allItems,
  onSave,
}) => {
  const { t, calendarEventTypeLabel, mediaTypeSingular } = useI18n();
  const [title, setTitle] = useState('');
  const [dateString, setDateString] = useState(defaultDateString);
  const [eventType, setEventType] = useState<string>('RELEASE');
  const [mediaItemIdStr, setMediaItemIdStr] = useState<string>('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialEvent) {
      setTitle(initialEvent.title);
      setDateString(initialEvent.dateString);
      setEventType(initialEvent.eventType || 'RELEASE');
      setMediaItemIdStr(
        initialEvent.mediaItemId !== null
          ? String(initialEvent.mediaItemId)
          : '',
      );
    } else {
      setTitle('');
      setDateString(defaultDateString);
      setEventType('RELEASE');
      setMediaItemIdStr('');
    }
  }, [isOpen, initialEvent, defaultDateString]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError(t('calendar.eventModal.titleError'));
      return;
    }

    setIsSaving(true);
    try {
      const now = Date.now();
      const parsedItemId = mediaItemIdStr ? Number(mediaItemIdStr) : null;
      const event: CalendarEvent = {
        id: initialEvent ? initialEvent.id : getNextId(allEvents),
        title: trimmedTitle,
        dateString,
        eventType,
        mediaItemId:
          parsedItemId && Number.isFinite(parsedItemId) ? parsedItemId : null,
        createdAt: initialEvent ? initialEvent.createdAt : now,
      };
      await onSave(event);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const eventTypeOptions = EVENT_TYPE_KEYS.map((et) => ({
    value: et,
    label: calendarEventTypeLabel(et),
  }));

  const projectOptions = [
    { value: '', label: t('calendar.eventModal.noProjectOption') },
    ...allItems.map((item) => ({
      value: String(item.id),
      label: `${item.title} (${mediaTypeSingular(item.mediaType)})`,
    })),
  ];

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
        className="w-full max-w-md overflow-hidden rounded-[6px] border shadow-2xl"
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
            <CalendarIcon
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {initialEvent
                ? t('calendar.eventModal.editTitle')
                : t('calendar.eventModal.createTitle')}
            </h2>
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

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-[4px] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('calendar.eventModal.titleLabel')}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('calendar.eventModal.titlePlaceholder')}
              className="w-full rounded-[4px] border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('calendar.eventModal.dateLabel')}
              </label>
              <input
                type="date"
                value={dateString}
                onChange={(e) => setDateString(e.target.value)}
                className="font-mono-tech w-full rounded-[4px] border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('calendar.eventModal.typeLabel')}
              </label>
              <CustomSelect
                value={eventType}
                onChange={setEventType}
                options={eventTypeOptions}
              />
            </div>
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('calendar.eventModal.projectLabel')}
            </label>
            <CustomSelect
              value={mediaItemIdStr}
              onChange={setMediaItemIdStr}
              options={projectOptions}
            />
          </div>

          <div
            className="flex items-center justify-end gap-2 border-t pt-4"
            style={{ borderColor: 'var(--pt-border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] border px-4 py-2 text-xs font-medium"
              style={{
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-[4px] px-4 py-2 text-xs font-semibold disabled:opacity-50"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              {initialEvent
                ? t('common.saveChanges')
                : t('calendar.eventModal.submitCreate')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
