import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit2,
  GitMerge,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CustomSelect } from '../components/ui/CustomSelect';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { MEDIA_TYPE_ORDER, MediaType } from '../types/media';
import {
  buildRatingsMap,
  deleteGenreFromDatabase,
  deriveGenreAnalytics,
  mergeGenreInDatabase,
  renameGenreInDatabase,
} from '../utils/tasteProfileCalculator';

export const GenresView: React.FC = () => {
  const { db, updateDatabase, showToast, confirm } = useApp();
  const { t, lang, mediaTypeName } = useI18n();

  const [searchQuery, setSearchQuery] = useState('');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'ALL' | MediaType>(
    'ALL',
  );
  const [sortBy, setSortBy] = useState<'COUNT_DESC' | 'NAME_ASC' | 'RATING_DESC'>(
    'COUNT_DESC',
  );

  const [renamingGenre, setRenamingGenre] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const [mergingSourceGenre, setMergingSourceGenre] = useState<string | null>(
    null,
  );
  const [mergeTargetGenre, setMergeTargetGenre] = useState<string>('');

  const ratingsMap = useMemo(
    () => buildRatingsMap(db.items, db.reviews),
    [db.items, db.reviews],
  );

  const allGenres = useMemo(
    () =>
      deriveGenreAnalytics(db.items, ratingsMap, {
        mediaTypeFilter,
        includeHidden: true,
      }),
    [db.items, ratingsMap, mediaTypeFilter],
  );

  const filteredGenres = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...allGenres]
      .filter((g) => !q || g.name.toLowerCase().includes(q))
      .sort((a, b) => {
        if (sortBy === 'NAME_ASC') return a.name.localeCompare(b.name, lang);
        if (sortBy === 'RATING_DESC') {
          return (b.averageRating ?? -1) - (a.averageRating ?? -1);
        }
        return b.count - a.count;
      });
  }, [allGenres, searchQuery, sortBy, lang]);

  const handleRenameSubmit = async (oldName: string) => {
    const nextName = renameDraft.trim();
    if (!nextName || nextName === oldName) {
      setRenamingGenre(null);
      return;
    }

    let affected = 0;
    await updateDatabase((prev) => {
      const res = renameGenreInDatabase(prev, oldName, nextName);
      affected = res.affectedCount;
      return res.db;
    });
    setRenamingGenre(null);
    showToast(
      'success',
      t('toasts.genreRenamed', {
        oldName,
        newName: nextName,
        count: affected,
      }),
    );
  };

  const handleMergeSubmit = async () => {
    if (!mergingSourceGenre || !mergeTargetGenre) return;
    if (mergingSourceGenre === mergeTargetGenre) return;

    let affected = 0;
    await updateDatabase((prev) => {
      const res = mergeGenreInDatabase(
        prev,
        mergingSourceGenre,
        mergeTargetGenre,
      );
      affected = res.affectedCount;
      return res.db;
    });
    showToast(
      'success',
      t('toasts.genreMerged', {
        source: mergingSourceGenre,
        target: mergeTargetGenre,
        count: affected,
      }),
    );
    setMergingSourceGenre(null);
    setMergeTargetGenre('');
  };

  const handleDeleteGenre = async (genreName: string) => {
    const ok = await confirm({
      title: t('genres.deleteTitle'),
      message: t('genres.deleteMessage', { name: genreName }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    let affected = 0;
    await updateDatabase((prev) => {
      const res = deleteGenreFromDatabase(prev, genreName);
      affected = res.affectedCount;
      return res.db;
    });
    showToast(
      'info',
      t('toasts.genreDeleted', { name: genreName, count: affected }),
    );
  };

  const mediaTypeOptions = [
    { value: 'ALL', label: t('genres.allCategories') },
    ...MEDIA_TYPE_ORDER.map((mt) => ({
      value: mt,
      label: mediaTypeName(mt),
    })),
  ];

  const sortOptions = [
    { value: 'COUNT_DESC', label: t('genres.sortCountDesc') },
    { value: 'NAME_ASC', label: t('genres.sortNameAsc') },
    { value: 'RATING_DESC', label: t('genres.sortRatingDesc') },
  ];

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Sparkles
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('genres.title')}
            </h1>
            <span
              className="font-mono-tech rounded-[3px] border px-2 py-0.5 text-xs"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {filteredGenres.length}
            </span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('genres.subtitle')}
          </p>
        </div>
      </div>

      <div
        className="grid grid-cols-1 gap-3 rounded-[4px] border p-3 md:grid-cols-3"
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
            placeholder={t('genres.searchPlaceholder')}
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
          onChange={(v) => setMediaTypeFilter(v as 'ALL' | MediaType)}
          options={mediaTypeOptions}
        />

        <CustomSelect
          value={sortBy}
          onChange={(v) =>
            setSortBy(v as 'COUNT_DESC' | 'NAME_ASC' | 'RATING_DESC')
          }
          options={sortOptions}
        />
      </div>

      {filteredGenres.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-[4px] border py-16 text-center"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <Sparkles
            className="mb-3 h-10 w-10 opacity-30"
            style={{ color: 'var(--pt-muted)' }}
          />
          <h3
            className="text-sm font-semibold"
            style={{ color: 'var(--pt-text)' }}
          >
            {t('genres.emptyTitle')}
          </h3>
          <p
            className="mt-1 max-w-md text-xs"
            style={{ color: 'var(--pt-muted)' }}
          >
            {t('genres.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredGenres.map((genre) => {
            const isRenaming = renamingGenre === genre.name;
            const isMerging = mergingSourceGenre === genre.name;
            const mergeOptions = allGenres
              .filter((g) => g.name !== genre.name)
              .map((g) => ({ value: g.name, label: `${g.name} (${g.count})` }));

            return (
              <div
                key={genre.name}
                className="space-y-3 rounded-[4px] border p-4"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  {isRenaming ? (
                    <div className="flex flex-1 gap-1.5">
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        className="flex-1 rounded-[4px] border px-2 py-1 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--pt-bg)',
                          borderColor: 'var(--pt-accent)',
                          color: 'var(--pt-text)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenameSubmit(genre.name)}
                        className="rounded-[4px] px-2 py-1 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--pt-accent)',
                          color: 'var(--pt-accent-text)',
                        }}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingGenre(null)}
                        className="rounded-[4px] border px-2 py-1 text-xs"
                        style={{
                          borderColor: 'var(--pt-border)',
                          color: 'var(--pt-muted)',
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <h3
                        className="text-sm font-bold"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {genre.name}
                      </h3>
                      <div className="mt-1 flex items-center gap-2.5 text-xs">
                        <span
                          className="font-mono-tech"
                          style={{ color: 'var(--pt-accent)' }}
                        >
                          {t('genres.itemsCount', { count: genre.count })}
                        </span>
                        {genre.averageRating !== null && (
                          <span className="font-mono-tech inline-flex items-center gap-1 text-amber-400">
                            <Star className="h-3 w-3 fill-amber-400" />
                            {genre.averageRating.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {!isRenaming && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingGenre(genre.name);
                          setRenameDraft(genre.name);
                          setMergingSourceGenre(null);
                        }}
                        className="rounded-[4px] p-1.5 hover:bg-white/5"
                        style={{ color: 'var(--pt-muted)' }}
                        title={t('genres.renameTooltip')}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      {mergeOptions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setMergingSourceGenre(
                              isMerging ? null : genre.name,
                            );
                            setMergeTargetGenre(mergeOptions[0]?.value || '');
                            setRenamingGenre(null);
                          }}
                          className="rounded-[4px] p-1.5 hover:bg-white/5"
                          style={{ color: 'var(--pt-muted)' }}
                          title={t('genres.mergeTooltip')}
                        >
                          <GitMerge className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteGenre(genre.name)}
                        className="rounded-[4px] p-1.5 text-red-400 hover:bg-red-500/10"
                        title={t('common.delete')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {isMerging && (
                  <div
                    className="space-y-2 rounded-[4px] border p-2.5"
                    style={{
                      backgroundColor: 'var(--pt-bg)',
                      borderColor: 'var(--pt-accent-border)',
                    }}
                  >
                    <div
                      className="text-[11px] font-medium"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {t('genres.mergeIntoLabel')}
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <CustomSelect
                          value={mergeTargetGenre}
                          onChange={setMergeTargetGenre}
                          options={mergeOptions}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleMergeSubmit()}
                        className="rounded-[4px] px-3 py-1.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--pt-accent)',
                          color: 'var(--pt-accent-text)',
                        }}
                      >
                        {t('genres.mergeConfirmBtn')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-1">
                  {genre.mediaTypes.map((mt) => (
                    <span
                      key={mt}
                      className="rounded-[3px] border px-1.5 py-0.5 text-[10px]"
                      style={{
                        backgroundColor: 'var(--pt-bg)',
                        borderColor: 'var(--pt-border)',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      {mediaTypeName(mt)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
