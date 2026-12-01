import { Link2, Plus, Unlink, User, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import type { Character, MediaItem } from '../../types/schema';
import {
  buildActivityLogEntry,
  getNextId,
  resolveSafeCoverUrl,
} from '../../utils/mediaHelpers';
import { CustomSelect, type CustomSelectOption } from '../ui/CustomSelect';

interface LinkedCharactersSectionProps {
  item: MediaItem;
}

export function LinkedCharactersSection({ item }: LinkedCharactersSectionProps) {
  const { db, updateDatabase, showToast, confirm } = useApp();
  const { lang, t } = useI18n();

  const [mode, setMode] = useState<'none' | 'attach' | 'create'>('none');
  const [selectedCharIdStr, setSelectedCharIdStr] = useState('');
  const [charName, setCharName] = useState('');
  const [charAltName, setCharAltName] = useState('');
  const [charDescription, setCharDescription] = useState('');

  const linkedCharacterIds = useMemo(() => {
    return new Set(
      db.characterProjects
        .filter((cp) => cp.mediaItemId === item.id)
        .map((cp) => cp.characterId),
    );
  }, [db.characterProjects, item.id]);

  const linkedCharacters = useMemo(() => {
    return db.characters
      .filter((c) => linkedCharacterIds.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }, [db.characters, linkedCharacterIds, lang]);

  const unlinkedCharacters = useMemo(() => {
    return db.characters
      .filter((c) => !linkedCharacterIds.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }, [db.characters, linkedCharacterIds, lang]);

  const unlinkedOptions = useMemo<CustomSelectOption<string>[]>(
    () =>
      unlinkedCharacters.map((c) => ({
        value: String(c.id),
        label: c.name,
        meta: c.alternativeName || undefined,
      })),
    [unlinkedCharacters],
  );

  const handleAttachExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    const charId = Number(selectedCharIdStr);
    const target = unlinkedCharacters.find((c) => c.id === charId);
    if (!target) return;

    const now = Date.now();
    await updateDatabase((prev) => {
      const exists = prev.characterProjects.some(
        (cp) => cp.characterId === charId && cp.mediaItemId === item.id,
      );
      if (exists) return prev;
      return {
        ...prev,
        characterProjects: [
          ...prev.characterProjects,
          { characterId: charId, mediaItemId: item.id, createdAt: now },
        ],
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, updatedAt: now } : it,
        ),
      };
    });

    setMode('none');
    setSelectedCharIdStr('');
    showToast(
      'success',
      t('detail.characters.attachedTitle'),
      t('detail.characters.attachedDesc', {
        name: target.name,
        title: item.title,
      }),
    );
  };

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = charName.trim();
    if (!trimmedName) {
      showToast(
        'warning',
        t('detail.characters.nameRequiredTitle'),
        t('detail.characters.nameRequiredDesc'),
      );
      return;
    }

    const now = Date.now();
    await updateDatabase((prev) => {
      const newId = getNextId(prev.characters);
      const newChar: Character = {
        id: newId,
        name: trimmedName,
        alternativeName: charAltName.trim(),
        imageUrl: '',
        description: charDescription.trim(),
        rating: null,
        review: '',
        notes: '',
        secrets: '',
        createdAt: now,
        updatedAt: now,
      };
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: 'CHARACTER_LINKED',
        targetId: item.id,
        targetTitle: item.title,
        newValue: trimmedName,
        description: `Створено й прикріплено персонажа «${trimmedName}» до «${item.title}».`,
      });
      return {
        ...prev,
        characters: [...prev.characters, newChar],
        characterProjects: [
          ...prev.characterProjects,
          { characterId: newId, mediaItemId: item.id, createdAt: now },
        ],
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, updatedAt: now } : it,
        ),
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });

    setCharName('');
    setCharAltName('');
    setCharDescription('');
    setMode('none');
    showToast(
      'success',
      t('detail.characters.createdTitle'),
      t('detail.characters.createdDesc', { name: trimmedName }),
    );
  };

  const handleUnlink = async (char: Character) => {
    const ok = await confirm({
      title: t('detail.characters.unlinkConfirmTitle', { name: char.name }),
      message: t('detail.characters.unlinkConfirmMsg'),
      confirmLabel: t('detail.characters.unlinkConfirmBtn'),
      cancelLabel: t('common.cancel'),
      tone: 'default',
    });
    if (!ok) return;

    const now = Date.now();
    await updateDatabase((prev) => ({
      ...prev,
      characterProjects: prev.characterProjects.filter(
        (cp) => !(cp.characterId === char.id && cp.mediaItemId === item.id),
      ),
      items: prev.items.map((it) =>
        it.id === item.id ? { ...it, updatedAt: now } : it,
      ),
    }));
    showToast(
      'info',
      t('detail.characters.unlinkedTitle'),
      t('detail.characters.unlinkedDesc', { name: char.name }),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
          {t('detail.characters.subtitle', { title: item.title })}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {unlinkedCharacters.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setSelectedCharIdStr(String(unlinkedCharacters[0].id));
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
              {t('detail.characters.attachExistingBtn')}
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
            {t('detail.characters.newBtn')}
          </button>
        </div>
      </div>

      {mode === 'attach' ? (
        <form onSubmit={handleAttachExisting} className="pt-card-accent p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--pt-accent)' }}>
              {t('detail.characters.attachFormTitle')}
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
                label={t('detail.characters.selectLabel')}
                options={unlinkedOptions}
                value={selectedCharIdStr}
                onChange={setSelectedCharIdStr}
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
              {t('detail.characters.attachBtn')}
            </button>
          </div>
        </form>
      ) : null}

      {mode === 'create' ? (
        <form onSubmit={handleQuickCreate} className="pt-card-accent p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--pt-accent)' }}>
              {t('detail.characters.createFormTitle')}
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
              value={charName}
              onChange={(e) => setCharName(e.target.value)}
              placeholder={t('detail.characters.namePlaceholder')}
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
              value={charAltName}
              onChange={(e) => setCharAltName(e.target.value)}
              placeholder={t('detail.characters.altNamePlaceholder')}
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
            value={charDescription}
            onChange={(e) => setCharDescription(e.target.value)}
            placeholder={t('detail.characters.descPlaceholder')}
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
              {t('detail.characters.createAttachBtn')}
            </button>
          </div>
        </form>
      ) : null}

      {linkedCharacters.length === 0 ? (
        <div className="pt-card flex flex-col items-center px-6 py-10 text-center">
          <Users size={24} style={{ color: 'var(--pt-muted)', opacity: 0.7 }} />
          <p className="mt-3 text-sm font-medium" style={{ color: 'var(--pt-text)' }}>
            {t('detail.characters.emptyTitle')}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('detail.characters.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {linkedCharacters.map((char) => {
            const avatarUrl = resolveSafeCoverUrl(char.imageUrl);
            return (
              <div
                key={char.id}
                className="pt-card flex items-start gap-3 p-3.5"
              >
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                  }}
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={char.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User size={18} style={{ color: 'var(--pt-muted)' }} />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h4
                      className="truncate text-sm font-semibold"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {char.name}
                    </h4>
                    {char.rating !== null ? (
                      <span
                        className="font-mono-tech shrink-0 text-[11px] font-semibold"
                        style={{ color: 'var(--pt-star-gold)' }}
                      >
                        ★ {char.rating}
                      </span>
                    ) : null}
                  </div>
                  {char.alternativeName ? (
                    <div
                      className="truncate text-[11px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {char.alternativeName}
                    </div>
                  ) : null}
                  {char.description ? (
                    <p
                      className="mt-1 line-clamp-2 text-xs leading-relaxed"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {char.description}
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => void handleUnlink(char)}
                  aria-label={t('detail.characters.unlinkAria', {
                    name: char.name,
                  })}
                  title={t('detail.characters.unlinkTitle')}
                  className="flex h-7 w-7 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                  style={{
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-muted)',
                  }}
                >
                  <Unlink size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
