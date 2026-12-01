import React, { useMemo, useState } from 'react';
import {
  Edit2,
  Eye,
  EyeOff,
  Film,
  MapPin,
  Plus,
  Search,
  Star,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import {
  CharacterModal,
  CharacterModalSavePayload,
} from '../components/characters/CharacterModal';
import { CustomSelect } from '../components/ui/CustomSelect';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { MEDIA_TYPE_ORDER } from '../types/media';
import { Character } from '../types/schema';
import {
  buildActivityLogEntry,
  deleteCharacterCascade,
  resolveSafeCoverUrl,
} from '../utils/mediaHelpers';

export const CharactersView: React.FC = () => {
  const { db, updateDatabase, openItemDetail, showToast, confirm } = useApp();
  const { t, lang, mediaTypeName } = useI18n();

  const [searchQuery, setSearchQuery] = useState('');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<string>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('UPDATED_DESC');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(
    null,
  );
  const [revealedSecretsIds, setRevealedSecretsIds] = useState<number[]>([]);

  const itemsById = useMemo(() => {
    const map = new Map<number, (typeof db.items)[number]>();
    db.items.forEach((item) => map.set(item.id, item));
    return map;
  }, [db.items]);

  const tagsById = useMemo(() => {
    const map = new Map<number, (typeof db.tags)[number]>();
    db.tags.forEach((tag) => map.set(tag.id, tag));
    return map;
  }, [db.tags]);

  const locationsById = useMemo(() => {
    const map = new Map<number, (typeof db.locations)[number]>();
    db.locations.forEach((loc) => map.set(loc.id, loc));
    return map;
  }, [db.locations]);

  const projectsByCharacterId = useMemo(() => {
    const map = new Map<number, (typeof db.characterProjects)[number][]>();
    db.characterProjects.forEach((cp) => {
      const list = map.get(cp.characterId) || [];
      list.push(cp);
      map.set(cp.characterId, list);
    });
    return map;
  }, [db.characterProjects]);

  const tagsByCharacterId = useMemo(() => {
    const map = new Map<number, number[]>();
    db.characterTags.forEach((ct) => {
      const list = map.get(ct.characterId) || [];
      list.push(ct.tagId);
      map.set(ct.characterId, list);
    });
    return map;
  }, [db.characterTags]);

  const locationsByCharacterId = useMemo(() => {
    const map = new Map<number, (typeof db.characterLocations)[number][]>();
    db.characterLocations.forEach((cl) => {
      const list = map.get(cl.characterId) || [];
      list.push(cl);
      map.set(cl.characterId, list);
    });
    return map;
  }, [db.characterLocations]);

  const filteredCharacters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return db.characters
      .filter((char) => {
        const charProjects = projectsByCharacterId.get(char.id) || [];

        if (projectFilter !== 'ALL') {
          const pid = Number(projectFilter);
          if (!charProjects.some((cp) => cp.mediaItemId === pid)) return false;
        }

        if (mediaTypeFilter !== 'ALL') {
          const matchesType = charProjects.some((cp) => {
            const item = itemsById.get(cp.mediaItemId);
            return item?.mediaType === mediaTypeFilter;
          });
          if (!matchesType) return false;
        }

        if (q) {
          const nameMatch = char.name.toLowerCase().includes(q);
          const altMatch = (char.alternativeName || '')
            .toLowerCase()
            .includes(q);
          const descMatch = (char.description || '').toLowerCase().includes(q);
          const projMatch = charProjects.some((cp) => {
            const item = itemsById.get(cp.mediaItemId);
            return item?.title.toLowerCase().includes(q);
          });
          if (!nameMatch && !altMatch && !descMatch && !projMatch) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'NAME_ASC') return a.name.localeCompare(b.name, lang);
        if (sortBy === 'RATING_DESC') return (b.rating ?? -1) - (a.rating ?? -1);
        return b.updatedAt - a.updatedAt;
      });
  }, [
    db.characters,
    searchQuery,
    projectFilter,
    mediaTypeFilter,
    sortBy,
    projectsByCharacterId,
    itemsById,
    lang,
  ]);

  const handleSaveCharacter = async (payload: CharacterModalSavePayload) => {
    const isEditing = Boolean(editingCharacter);
    await updateDatabase((prev) => {
      const exists = prev.characters.some((c) => c.id === payload.character.id);
      const nextCharacters = exists
        ? prev.characters.map((c) =>
            c.id === payload.character.id ? payload.character : c,
          )
        : [payload.character, ...prev.characters];

      const nextCharacterProjects = [
        ...prev.characterProjects.filter(
          (cp) => cp.characterId !== payload.character.id,
        ),
        ...payload.projects,
      ];

      const nextCharacterTags = [
        ...prev.characterTags.filter(
          (ct) => ct.characterId !== payload.character.id,
        ),
        ...payload.tags,
      ];

      const nextCharacterLocations = [
        ...prev.characterLocations.filter(
          (cl) => cl.characterId !== payload.character.id,
        ),
        ...payload.locations,
      ];

      const nextTags = [...prev.tags, ...payload.newInlineTags];

      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: exists ? 'CHARACTER_UPDATED' : 'CHARACTER_CREATED',
        targetId: payload.character.id,
        targetTitle: payload.character.name,
        newValue: payload.character.name,
        description: exists
          ? `Оновлено персонажа «${payload.character.name}»`
          : `Створено персонажа «${payload.character.name}»`,
      });

      return {
        ...prev,
        characters: nextCharacters,
        characterProjects: nextCharacterProjects,
        characterTags: nextCharacterTags,
        characterLocations: nextCharacterLocations,
        tags: nextTags,
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });

    showToast(
      'success',
      isEditing
        ? t('toasts.characterUpdated', { name: payload.character.name })
        : t('toasts.characterCreated', { name: payload.character.name }),
    );
  };

  const handleConfirmDelete = async (target: Character) => {
    const ok = await confirm({
      title: t('characters.deleteTitle'),
      message: t('characters.deleteMessage', { name: target.name }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await updateDatabase((prev) => deleteCharacterCascade(prev, target));
    showToast('info', t('toasts.characterDeleted', { name: target.name }));
  };

  const toggleRevealSecret = (charId: number) => {
    setRevealedSecretsIds((prev) =>
      prev.includes(charId)
        ? prev.filter((id) => id !== charId)
        : [...prev, charId],
    );
  };

  const mediaTypeOptions = [
    { value: 'ALL', label: t('characters.allCategories') },
    ...MEDIA_TYPE_ORDER.map((mt) => ({
      value: mt,
      label: mediaTypeName(mt),
    })),
  ];

  const projectOptions = [
    { value: 'ALL', label: t('characters.allProjects') },
    ...db.items.map((item) => ({
      value: String(item.id),
      label: item.title,
    })),
  ];

  const sortOptions = [
    { value: 'UPDATED_DESC', label: t('characters.sortRecent') },
    { value: 'NAME_ASC', label: t('characters.sortNameAsc') },
    { value: 'RATING_DESC', label: t('characters.sortRatingDesc') },
  ];

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5" style={{ color: 'var(--pt-accent)' }} />
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('characters.title')}
            </h1>
            <span
              className="font-mono-tech rounded-[3px] border px-2 py-0.5 text-xs"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {filteredCharacters.length} / {db.characters.length}
            </span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('characters.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCharacter(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-95"
          style={{
            backgroundColor: 'var(--pt-accent)',
            color: 'var(--pt-accent-text)',
          }}
        >
          <Plus className="h-4 w-4" />
          {t('characters.addBtn')}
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
            placeholder={t('characters.searchPlaceholder')}
            className="w-full rounded-[4px] border py-1.5 pr-3 pl-8 text-xs outline-none"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          />
        </div>

        <CustomSelect
          value={mediaTypeFilter}
          onChange={setMediaTypeFilter}
          options={mediaTypeOptions}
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

      {filteredCharacters.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-[4px] border py-16 text-center"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <User
            className="mb-3 h-10 w-10 opacity-30"
            style={{ color: 'var(--pt-muted)' }}
          />
          <h3
            className="text-sm font-semibold"
            style={{ color: 'var(--pt-text)' }}
          >
            {db.characters.length === 0
              ? t('characters.emptyAllTitle')
              : t('characters.emptyFilteredTitle')}
          </h3>
          <p
            className="mt-1 max-w-md text-xs"
            style={{ color: 'var(--pt-muted)' }}
          >
            {db.characters.length === 0
              ? t('characters.emptyAllDesc')
              : t('characters.emptyFilteredDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredCharacters.map((char) => {
            const avatar = resolveSafeCoverUrl(char.imageUrl);
            const charProjects = projectsByCharacterId.get(char.id) || [];
            const charTagIds = tagsByCharacterId.get(char.id) || [];
            const charLocations = locationsByCharacterId.get(char.id) || [];
            const isSecretRevealed = revealedSecretsIds.includes(char.id);

            return (
              <div
                key={char.id}
                className="flex flex-col justify-between rounded-[4px] border p-4 transition-colors"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                }}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[4px] border"
                        style={{
                          backgroundColor: 'var(--pt-bg)',
                          borderColor: 'var(--pt-border)',
                        }}
                      >
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={char.name}
                            className="h-full w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <User
                            className="h-6 w-6 opacity-40"
                            style={{ color: 'var(--pt-muted)' }}
                          />
                        )}
                      </div>

                      <div>
                        <h3
                          className="text-sm font-bold"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          {char.name}
                        </h3>
                        {char.alternativeName && (
                          <p
                            className="text-xs"
                            style={{ color: 'var(--pt-muted)' }}
                          >
                            {char.alternativeName}
                          </p>
                        )}
                        {char.rating !== null && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-[3px] bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-amber-400">
                            <Star className="h-3 w-3 fill-amber-400" />
                            <span className="font-mono-tech">
                              {char.rating}/5
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCharacter(char);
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
                        onClick={() => void handleConfirmDelete(char)}
                        className="rounded-[4px] p-1.5 text-red-400 transition-colors hover:bg-red-500/10"
                        title={t('common.delete')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {char.description && (
                    <p
                      className="line-clamp-3 text-xs leading-relaxed"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {char.description}
                    </p>
                  )}

                  {char.review && (
                    <div
                      className="rounded-[4px] border px-2.5 py-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--pt-bg)',
                        borderColor: 'var(--pt-border)',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      <span
                        className="font-semibold"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {t('characters.reviewPrefix')}{' '}
                      </span>
                      {char.review}
                    </div>
                  )}

                  {char.secrets && (
                    <div
                      className="rounded-[4px] border px-2.5 py-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--pt-bg)',
                        borderColor: 'var(--pt-border)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="font-semibold"
                          style={{ color: 'var(--pt-muted)' }}
                        >
                          {t('characters.secretsLabel')}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleRevealSecret(char.id)}
                          className="inline-flex items-center gap-1 text-[11px]"
                          style={{ color: 'var(--pt-accent)' }}
                        >
                          {isSecretRevealed ? (
                            <>
                              <EyeOff className="h-3 w-3" />{' '}
                              {t('characters.hideSecret')}
                            </>
                          ) : (
                            <>
                              <Eye className="h-3 w-3" />{' '}
                              {t('characters.showSecret')}
                            </>
                          )}
                        </button>
                      </div>
                      {isSecretRevealed && (
                        <p
                          className="mt-1 text-xs"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          {char.secrets}
                        </p>
                      )}
                    </div>
                  )}

                  {charProjects.length > 0 && (
                    <div className="space-y-1">
                      <span
                        className="block text-[11px] font-medium"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {t('characters.linkedProjectsLabel')}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {charProjects.map((cp) => {
                          const item = itemsById.get(cp.mediaItemId);
                          if (!item) return null;
                          return (
                            <button
                              key={`${cp.characterId}-${cp.mediaItemId}`}
                              type="button"
                              onClick={() => openItemDetail(item.id)}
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
                              <span className="font-medium">{item.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {charLocations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {charLocations.map((cl) => {
                        const loc = locationsById.get(cl.locationId);
                        if (!loc) return null;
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
                            <MapPin
                              className="h-3 w-3"
                              style={{ color: 'var(--pt-accent)' }}
                            />
                            {loc.name}
                            {cl.relationType ? ` (${cl.relationType})` : ''}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {charTagIds.length > 0 && (
                  <div
                    className="mt-3 flex flex-wrap gap-1 border-t pt-2.5"
                    style={{ borderColor: 'var(--pt-border)' }}
                  >
                    {charTagIds.map((tid) => {
                      const tag = tagsById.get(tid);
                      if (!tag) return null;
                      return (
                        <span
                          key={tid}
                          className="rounded-[3px] px-1.5 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: 'var(--pt-accent-soft)',
                            color: 'var(--pt-accent)',
                          }}
                        >
                          #{tag.name}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CharacterModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialCharacter={editingCharacter}
        allCharacters={db.characters}
        allItems={db.items}
        allTags={db.tags}
        allLocations={db.locations}
        existingProjects={db.characterProjects}
        existingTags={db.characterTags}
        existingLocations={db.characterLocations}
        onSave={handleSaveCharacter}
      />
    </div>
  );
};
