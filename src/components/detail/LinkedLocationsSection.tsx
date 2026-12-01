import { Link2, MapPin, Plus, Unlink, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import type { Location, MediaItem } from '../../types/schema';
import { buildActivityLogEntry, getNextId } from '../../utils/mediaHelpers';
import { CustomSelect, type CustomSelectOption } from '../ui/CustomSelect';

interface LinkedLocationsSectionProps {
  item: MediaItem;
}

export function LinkedLocationsSection({ item }: LinkedLocationsSectionProps) {
  const { db, updateDatabase, showToast, confirm } = useApp();
  const { lang, t } = useI18n();

  const [mode, setMode] = useState<'none' | 'attach' | 'create'>('none');
  const [selectedLocIdStr, setSelectedLocIdStr] = useState('');
  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState('');
  const [locDescription, setLocDescription] = useState('');

  const linkedLocations = useMemo(() => {
    return db.locations
      .filter((loc) => loc.mediaItemId === item.id)
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }, [db.locations, item.id, lang]);

  const unlinkedLocations = useMemo(() => {
    return db.locations
      .filter((loc) => loc.mediaItemId === null)
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }, [db.locations, lang]);

  const unlinkedOptions = useMemo<CustomSelectOption<string>[]>(
    () =>
      unlinkedLocations.map((loc) => ({
        value: String(loc.id),
        label: loc.name,
        meta: loc.type || undefined,
      })),
    [unlinkedLocations],
  );

  const handleAttachExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    const locId = Number(selectedLocIdStr);
    const target = unlinkedLocations.find((l) => l.id === locId);
    if (!target) return;

    const now = Date.now();
    await updateDatabase((prev) => ({
      ...prev,
      locations: prev.locations.map((loc) =>
        loc.id === locId
          ? { ...loc, mediaItemId: item.id, updatedAt: now }
          : loc,
      ),
      items: prev.items.map((it) =>
        it.id === item.id ? { ...it, updatedAt: now } : it,
      ),
    }));

    setMode('none');
    setSelectedLocIdStr('');
    showToast(
      'success',
      t('detail.locations.attachedTitle'),
      t('detail.locations.attachedDesc', {
        name: target.name,
        title: item.title,
      }),
    );
  };

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = locName.trim();
    if (!trimmedName) {
      showToast(
        'warning',
        t('detail.locations.nameRequiredTitle'),
        t('detail.locations.nameRequiredDesc'),
      );
      return;
    }

    const now = Date.now();
    await updateDatabase((prev) => {
      const newLocation: Location = {
        id: getNextId(prev.locations),
        name: trimmedName,
        type: locType.trim(),
        description: locDescription.trim(),
        notes: '',
        rating: null,
        imageUrls: [],
        mediaItemId: item.id,
        createdAt: now,
        updatedAt: now,
      };
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: 'LOCATION_LINKED',
        targetId: item.id,
        targetTitle: item.title,
        newValue: trimmedName,
        description: `Створено й прикріплено локацію «${trimmedName}» до «${item.title}».`,
      });
      return {
        ...prev,
        locations: [...prev.locations, newLocation],
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, updatedAt: now } : it,
        ),
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });

    setLocName('');
    setLocType('');
    setLocDescription('');
    setMode('none');
    showToast(
      'success',
      t('detail.locations.createdTitle'),
      t('detail.locations.createdDesc', { name: trimmedName }),
    );
  };

  const handleUnlink = async (loc: Location) => {
    const ok = await confirm({
      title: t('detail.locations.unlinkConfirmTitle', { name: loc.name }),
      message: t('detail.locations.unlinkConfirmMsg'),
      confirmLabel: t('detail.locations.unlinkConfirmBtn'),
      cancelLabel: t('common.cancel'),
      tone: 'default',
    });
    if (!ok) return;

    const now = Date.now();
    await updateDatabase((prev) => ({
      ...prev,
      locations: prev.locations.map((entry) =>
        entry.id === loc.id
          ? { ...entry, mediaItemId: null, updatedAt: now }
          : entry,
      ),
      items: prev.items.map((it) =>
        it.id === item.id ? { ...it, updatedAt: now } : it,
      ),
    }));
    showToast(
      'info',
      t('detail.locations.unlinkedTitle'),
      t('detail.locations.unlinkedDesc', { name: loc.name }),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
          {t('detail.locations.subtitle', { title: item.title })}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {unlinkedLocations.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setSelectedLocIdStr(String(unlinkedLocations[0].id));
                setMode((prev) => (prev === 'attach' ? 'none' : 'attach'));
              }}
              className="flex h-9 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            >
              <Link2 size={13} style={{ color: 'var(--pt-accent)' }} />
              {t('detail.locations.attachExistingBtn')}
            </button>
          ) : null}

          <button
            type="button"
            onClick={() =>
              setMode((prev) => (prev === 'create' ? 'none' : 'create'))
            }
            className="flex h-9 items-center gap-1.5 px-3.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)]"
            style={{
              backgroundColor: 'var(--pt-accent)',
              color: 'var(--pt-accent-text)',
              borderRadius: 'var(--pt-radius-sm)',
            }}
          >
            <Plus size={14} strokeWidth={2.5} />
            {t('detail.locations.newBtn')}
          </button>
        </div>
      </div>

      {mode === 'attach' ? (
        <form onSubmit={handleAttachExisting} className="pt-card-accent p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--pt-accent)' }}>
              {t('detail.locations.attachFormTitle')}
            </span>
            <button
              type="button"
              onClick={() => setMode('none')}
              aria-label={t('common.closeForm')}
              className="p-1 hover:bg-[var(--pt-surface-3)]"
              style={{ borderRadius: '3px', color: 'var(--pt-muted)' }}
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <CustomSelect
                label={t('detail.locations.selectLabel')}
                options={unlinkedOptions}
                value={selectedLocIdStr}
                onChange={setSelectedLocIdStr}
              />
            </div>
            <button
              type="submit"
              className="h-10 shrink-0 px-4 text-xs font-bold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              {t('detail.locations.attachBtn')}
            </button>
          </div>
        </form>
      ) : null}

      {mode === 'create' ? (
        <form onSubmit={handleQuickCreate} className="pt-card-accent p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--pt-accent)' }}>
              {t('detail.locations.createFormTitle')}
            </span>
            <button
              type="button"
              onClick={() => setMode('none')}
              aria-label={t('common.closeForm')}
              className="p-1 hover:bg-[var(--pt-surface-3)]"
              style={{ borderRadius: '3px', color: 'var(--pt-muted)' }}
            >
              <X size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={locName}
              onChange={(e) => setLocName(e.target.value)}
              placeholder={t('detail.locations.namePlaceholder')}
              className="h-9 px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            />
            <input
              type="text"
              value={locType}
              onChange={(e) => setLocType(e.target.value)}
              placeholder={t('detail.locations.typePlaceholder')}
              className="h-9 px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <textarea
            rows={2}
            value={locDescription}
            onChange={(e) => setLocDescription(e.target.value)}
            placeholder={t('detail.locations.descPlaceholder')}
            className="w-full resize-y px-3 py-2 text-xs leading-relaxed focus:border-[var(--pt-accent)] focus:outline-none"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setMode('none')}
              className="h-8 px-3 text-xs font-medium hover:bg-[var(--pt-surface-3)]"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="h-8 px-3.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              {t('detail.locations.createAttachBtn')}
            </button>
          </div>
        </form>
      ) : null}

      {linkedLocations.length === 0 ? (
        <div className="pt-card flex flex-col items-center px-6 py-10 text-center">
          <MapPin size={24} style={{ color: 'var(--pt-muted)', opacity: 0.7 }} />
          <p className="mt-3 text-sm font-medium" style={{ color: 'var(--pt-text)' }}>
            {t('detail.locations.emptyTitle')}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('detail.locations.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {linkedLocations.map((loc) => (
            <div key={loc.id} className="pt-card flex items-start gap-3 p-3.5">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center"
                style={{
                  backgroundColor: 'var(--pt-accent-soft)',
                  border: '1px solid var(--pt-accent-border)',
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-accent)',
                }}
              >
                <MapPin size={17} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4
                    className="truncate text-sm font-semibold"
                    style={{ color: 'var(--pt-text)' }}
                  >
                    {loc.name}
                  </h4>
                  {loc.rating !== null ? (
                    <span
                      className="font-mono-tech shrink-0 text-[11px] font-semibold"
                      style={{ color: 'var(--pt-star-gold)' }}
                    >
                      ★ {loc.rating}
                    </span>
                  ) : null}
                </div>
                {loc.type ? (
                  <div
                    className="text-[11px]"
                    style={{ color: 'var(--pt-accent)' }}
                  >
                    {loc.type}
                  </div>
                ) : null}
                {loc.description ? (
                  <p
                    className="mt-1 line-clamp-2 text-xs leading-relaxed"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {loc.description}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => void handleUnlink(loc)}
                aria-label={t('detail.locations.unlinkAria', {
                  name: loc.name,
                })}
                title={t('detail.locations.unlinkTitle')}
                className="flex h-7 w-7 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                style={{
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-muted)',
                }}
              >
                <Unlink size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
