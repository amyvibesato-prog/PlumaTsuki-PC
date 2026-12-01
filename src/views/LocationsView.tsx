import React, { useMemo, useState } from 'react';
import {
  Edit2,
  Film,
  MapPin,
  Plus,
  Search,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import {
  LOCATION_TYPE_PRESETS,
  LocationModal,
} from '../components/locations/LocationModal';
import { CustomSelect } from '../components/ui/CustomSelect';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { Location } from '../types/schema';
import {
  buildActivityLogEntry,
  deleteLocationCascade,
  resolveSafeCoverUrl,
} from '../utils/mediaHelpers';

export const LocationsView: React.FC = () => {
  const { db, updateDatabase, openItemDetail, showToast, confirm } = useApp();
  const { t, lang, locationTypeLabel } = useI18n();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('UPDATED_DESC');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);

  const itemsById = useMemo(() => {
    const map = new Map<number, (typeof db.items)[number]>();
    db.items.forEach((item) => map.set(item.id, item));
    return map;
  }, [db.items]);

  const charactersById = useMemo(() => {
    const map = new Map<number, (typeof db.characters)[number]>();
    db.characters.forEach((c) => map.set(c.id, c));
    return map;
  }, [db.characters]);

  const charsByLocationId = useMemo(() => {
    const map = new Map<number, (typeof db.characterLocations)[number][]>();
    db.characterLocations.forEach((cl) => {
      const list = map.get(cl.locationId) || [];
      list.push(cl);
      map.set(cl.locationId, list);
    });
    return map;
  }, [db.characterLocations]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return db.locations
      .filter((loc) => {
        if (typeFilter !== 'ALL' && loc.type !== typeFilter) return false;
        if (projectFilter !== 'ALL') {
          const pid = Number(projectFilter);
          if (loc.mediaItemId !== pid) return false;
        }
        if (q) {
          const nameMatch = loc.name.toLowerCase().includes(q);
          const descMatch = (loc.description || '').toLowerCase().includes(q);
          const typeMatch = (loc.type || '').toLowerCase().includes(q);
          if (!nameMatch && !descMatch && !typeMatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'NAME_ASC') return a.name.localeCompare(b.name, lang);
        if (sortBy === 'RATING_DESC') return (b.rating ?? -1) - (a.rating ?? -1);
        return b.updatedAt - a.updatedAt;
      });
  }, [db.locations, searchQuery, typeFilter, projectFilter, sortBy, lang]);

  const handleSaveLocation = async (location: Location) => {
    const isEditing = Boolean(editingLocation);
    await updateDatabase((prev) => {
      const exists = prev.locations.some((l) => l.id === location.id);
      const nextLocations = exists
        ? prev.locations.map((l) => (l.id === location.id ? location : l))
        : [location, ...prev.locations];

      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: exists ? 'LOCATION_UPDATED' : 'LOCATION_CREATED',
        targetId: location.id,
        targetTitle: location.name,
        newValue: location.name,
        description: exists
          ? `Оновлено локацію «${location.name}»`
          : `Створено локацію «${location.name}»`,
      });

      return {
        ...prev,
        locations: nextLocations,
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });

    showToast(
      'success',
      isEditing
        ? t('toasts.locationUpdated', { name: location.name })
        : t('toasts.locationCreated', { name: location.name }),
    );
  };

  const handleConfirmDelete = async (target: Location) => {
    const ok = await confirm({
      title: t('locations.deleteTitle'),
      message: t('locations.deleteMessage', { name: target.name }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await updateDatabase((prev) => deleteLocationCascade(prev, target));
    showToast('info', t('toasts.locationDeleted', { name: target.name }));
  };

  const typeOptions = [
    { value: 'ALL', label: t('locations.allTypes') },
    ...LOCATION_TYPE_PRESETS.map((tp) => ({
      value: tp,
      label: locationTypeLabel(tp),
    })),
  ];

  const projectOptions = [
    { value: 'ALL', label: t('locations.allProjects') },
    ...db.items.map((item) => ({
      value: String(item.id),
      label: item.title,
    })),
  ];

  const sortOptions = [
    { value: 'UPDATED_DESC', label: t('locations.sortRecent') },
    { value: 'NAME_ASC', label: t('locations.sortNameAsc') },
    { value: 'RATING_DESC', label: t('locations.sortRatingDesc') },
  ];

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <MapPin className="h-5 w-5" style={{ color: 'var(--pt-accent)' }} />
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('locations.title')}
            </h1>
            <span
              className="font-mono-tech rounded-[3px] border px-2 py-0.5 text-xs"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {filteredLocations.length} / {db.locations.length}
            </span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('locations.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingLocation(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-95"
          style={{
            backgroundColor: 'var(--pt-accent)',
            color: 'var(--pt-accent-text)',
          }}
        >
          <Plus className="h-4 w-4" />
          {t('locations.addBtn')}
        </button>
      </div>

      <div
        className="grid grid-cols-1 gap-3 rounded-[4px] border p-3 md:grid-cols-4"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--pt-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('locations.searchPlaceholder')}
            className="w-full rounded-[4px] border py-1.5 pr-3 pl-8 text-xs outline-none"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          />
        </div>

        <CustomSelect
          value={typeFilter}
          onChange={setTypeFilter}
          options={typeOptions}
        />

        <CustomSelect
          value={projectFilter}
          onChange={setProjectFilter}
          options={projectOptions}
        />

        <CustomSelect
          value={sortBy}
          onChange={setSortBy}
          options={sortOptions}
        />
      </div>

      {filteredLocations.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-[4px] border py-16 text-center"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <MapPin
            className="mb-3 h-10 w-10 opacity-30"
            style={{ color: 'var(--pt-muted)' }}
          />
          <h3
            className="text-sm font-semibold"
            style={{ color: 'var(--pt-text)' }}
          >
            {db.locations.length === 0
              ? t('locations.emptyAllTitle')
              : t('locations.emptyFilteredTitle')}
          </h3>
          <p
            className="mt-1 max-w-md text-xs"
            style={{ color: 'var(--pt-muted)' }}
          >
            {db.locations.length === 0
              ? t('locations.emptyAllDesc')
              : t('locations.emptyFilteredDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredLocations.map((loc) => {
            const cover = resolveSafeCoverUrl(loc.imageUrls?.[0]);
            const linkedChars = charsByLocationId.get(loc.id) || [];
            const linkedItem =
              loc.mediaItemId !== null
                ? itemsById.get(loc.mediaItemId)
                : undefined;

            return (
              <div
                key={loc.id}
                className="flex flex-col justify-between overflow-hidden rounded-[4px] border"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                }}
              >
                <div>
                  {cover && (
                    <div
                      className="h-32 w-full overflow-hidden border-b"
                      style={{ borderColor: 'var(--pt-border)' }}
                    >
                      <img
                        src={cover}
                        alt={loc.name}
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}

                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className="inline-block rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--pt-accent-soft)',
                            color: 'var(--pt-accent)',
                          }}
                        >
                          {locationTypeLabel(loc.type || 'Локація')}
                        </span>
                        <h3
                          className="mt-1 text-sm font-bold"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          {loc.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1">
                        {loc.rating !== null && (
                          <div className="mr-1 inline-flex items-center gap-1 rounded-[3px] bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-amber-400">
                            <Star className="h-3 w-3 fill-amber-400" />
                            <span className="font-mono-tech">
                              {loc.rating}/5
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLocation(loc);
                            setIsModalOpen(true);
                          }}
                          className="rounded-[4px] p-1.5 transition-colors hover:bg-white/5"
                          style={{ color: 'var(--pt-muted)' }}
                          title={t('common.edit')}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConfirmDelete(loc)}
                          className="rounded-[4px] p-1.5 text-red-400 transition-colors hover:bg-red-500/10"
                          title={t('common.delete')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {loc.description && (
                      <p
                        className="line-clamp-3 text-xs leading-relaxed"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {loc.description}
                      </p>
                    )}

                    {loc.notes && (
                      <div
                        className="rounded-[4px] border px-2.5 py-1.5 text-xs"
                        style={{
                          backgroundColor: 'var(--pt-bg)',
                          borderColor: 'var(--pt-border)',
                          color: 'var(--pt-muted)',
                        }}
                      >
                        {loc.notes}
                      </div>
                    )}

                    {linkedItem && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => openItemDetail(linkedItem.id)}
                          className="inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-[11px] transition-colors hover:border-[var(--pt-accent)]"
                          style={{
                            backgroundColor: 'var(--pt-bg)',
                            borderColor: 'var(--pt-border)',
                            color: 'var(--pt-text)',
                          }}
                        >
                          <Film
                            className="h-3 w-3"
                            style={{ color: 'var(--pt-accent)' }}
                          />
                          {linkedItem.title}
                        </button>
                      </div>
                    )}

                    {linkedChars.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {linkedChars.map((cl) => {
                          const char = charactersById.get(cl.characterId);
                          if (!char) return null;
                          return (
                            <span
                              key={`${cl.characterId}-${cl.locationId}`}
                              className="inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-[11px]"
                              style={{
                                backgroundColor: 'var(--pt-bg)',
                                borderColor: 'var(--pt-border)',
                                color: 'var(--pt-muted)',
                              }}
                            >
                              <Users
                                className="h-3 w-3"
                                style={{ color: 'var(--pt-accent)' }}
                              />
                              {char.name}
                              {cl.relationType ? ` (${cl.relationType})` : ''}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <LocationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialLocation={editingLocation}
        allLocations={db.locations}
        allItems={db.items}
        onSave={handleSaveLocation}
      />
    </div>
  );
};
