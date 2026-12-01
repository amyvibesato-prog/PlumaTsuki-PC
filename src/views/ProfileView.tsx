import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Check,
  Edit2,
  Heart,
  RotateCcw,
  Star,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import {
  calculateTasteProfile,
  getTopCreators,
} from '../utils/tasteProfileCalculator';
import { MEDIA_TYPE_ORDER, MediaType } from '../types/media';

export const ProfileView: React.FC = () => {
  const {
    db,
    settings,
    updateSettings,
    openItemDetail,
    openLibraryCategory,
    openActivityHistory,
    showToast,
  } = useApp();
  const { t, mediaTypeName, mediaTypeSingular } = useI18n();

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(settings.profileName || '');
  const [bioDraft, setBioDraft] = useState(settings.profileBio || '');
  const [creatorCategory, setCreatorCategory] = useState<MediaType | 'ALL'>(
    'ALL',
  );

  const profile = useMemo(() => calculateTasteProfile(db), [db]);

  const filteredTopCreators = useMemo(
    () =>
      getTopCreators(
        db.items,
        profile.ratingsMap,
        creatorCategory,
        8,
      ),
    [db.items, profile.ratingsMap, creatorCategory],
  );

  const handleSaveProfile = async () => {
    await updateSettings({
      profileName: nameDraft.trim() || t('profile.defaultName'),
      profileBio: bioDraft.trim(),
    });
    setIsEditingProfile(false);
    showToast('success', t('toasts.profileUpdated'));
  };

  return (
    <div className="space-y-6 p-6">
      <div
        className="flex flex-wrap items-start justify-between gap-4 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-start gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[4px] border"
            style={{
              backgroundColor: 'var(--pt-accent-soft)',
              borderColor: 'var(--pt-accent-border)',
            }}
          >
            <User className="h-8 w-8" style={{ color: 'var(--pt-accent)' }} />
          </div>

          {isEditingProfile ? (
            <div className="w-full max-w-md space-y-2">
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder={t('profile.namePlaceholder')}
                className="w-full rounded-[4px] border px-3 py-1.5 text-sm font-bold outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <textarea
                rows={2}
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                placeholder={t('profile.bioPlaceholder')}
                className="w-full rounded-[4px] border px-3 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveProfile()}
                  className="inline-flex items-center gap-1 rounded-[4px] px-3 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--pt-accent)',
                    color: 'var(--pt-accent-text)',
                  }}
                >
                  <Check className="h-3.5 w-3.5" />
                  {t('common.save')}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="inline-flex items-center gap-1 rounded-[4px] border px-3 py-1 text-xs"
                  style={{
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-muted)',
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2">
                <h1
                  className="text-xl font-bold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {settings.profileName || t('profile.defaultName')}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(
                      settings.profileName || t('profile.defaultName'),
                    );
                    setBioDraft(settings.profileBio || '');
                    setIsEditingProfile(true);
                  }}
                  className="rounded-[4px] p-1 hover:bg-white/5"
                  style={{ color: 'var(--pt-muted)' }}
                  title={t('common.edit')}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p
                className="mt-1 max-w-xl text-xs"
                style={{ color: 'var(--pt-muted)' }}
              >
                {settings.profileBio || t('profile.defaultBio')}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => openActivityHistory('all')}
          className="inline-flex items-center gap-2 rounded-[4px] border px-3.5 py-2 text-xs font-semibold transition-colors hover:border-[var(--pt-accent)]"
          style={{
            backgroundColor: 'var(--pt-bg)',
            borderColor: 'var(--pt-border)',
            color: 'var(--pt-text)',
          }}
        >
          <Activity
            className="h-4 w-4"
            style={{ color: 'var(--pt-accent)' }}
          />
          {t('profile.openHistoryBtn')}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: t('profile.kpiTotal'),
            value: profile.stats.totalItems,
          },
          {
            label: t('profile.kpiCompleted'),
            value: profile.stats.completedCount,
          },
          {
            label: t('profile.kpiActive'),
            value: profile.stats.inProgressCount,
          },
          {
            label: t('profile.kpiFavorites'),
            value: profile.stats.favoritesCount,
          },
          {
            label: t('profile.kpiAvgRating'),
            value:
              profile.stats.overallAverageRating !== null
                ? profile.stats.overallAverageRating.toFixed(2)
                : '—',
          },
          {
            label: t('profile.kpiCompletions'),
            value: `${profile.stats.totalCompletions}×`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-[4px] border p-3.5"
            style={{
              backgroundColor: 'var(--pt-surface)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <div className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
              {kpi.label}
            </div>
            <div
              className="font-mono-tech mt-1 text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div
          className="space-y-4 rounded-[4px] border p-5"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <BarChart3
              className="h-4 w-4"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('profile.categoryBreakdownTitle')}
            </h2>
          </div>

          <div className="space-y-3">
            {profile.categoryBreakdown.map((cat) => (
              <button
                key={cat.type}
                type="button"
                onClick={() => openLibraryCategory(cat.type)}
                className="block w-full text-left transition-opacity hover:opacity-90"
              >
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span
                    className="font-medium"
                    style={{ color: 'var(--pt-text)' }}
                  >
                    {mediaTypeName(cat.type)}
                  </span>
                  <div className="flex items-center gap-3">
                    {cat.averageRating !== null && (
                      <span className="font-mono-tech inline-flex items-center gap-1 text-[11px] text-amber-400">
                        <Star className="h-3 w-3 fill-amber-400" />
                        {cat.averageRating.toFixed(1)}
                      </span>
                    )}
                    <span
                      className="font-mono-tech text-[11px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {cat.count} ({Math.round(cat.percentage)}%)
                    </span>
                  </div>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--pt-bg)' }}
                >
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${cat.percentage}%`,
                      backgroundColor: 'var(--pt-accent)',
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div
          className="space-y-4 rounded-[4px] border p-5"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4" style={{ color: 'var(--pt-accent)' }} />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('profile.topGenresTitle')}
            </h2>
          </div>

          {profile.topGenres.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('profile.noGenresYet')}
            </p>
          ) : (
            <div className="space-y-2.5">
              {profile.topGenres.map((g) => (
                <div key={g.name}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span
                      className="font-medium"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {g.name}
                    </span>
                    <div className="flex items-center gap-3">
                      {g.averageRating !== null && (
                        <span className="font-mono-tech inline-flex items-center gap-1 text-[11px] text-amber-400">
                          <Star className="h-3 w-3 fill-amber-400" />
                          {g.averageRating.toFixed(1)}
                        </span>
                      )}
                      <span
                        className="font-mono-tech text-[11px]"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {g.count} ({Math.round(g.percentage)}%)
                      </span>
                    </div>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--pt-bg)' }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, g.percentage)}%`,
                        backgroundColor: 'var(--pt-accent)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className="space-y-4 rounded-[4px] border p-5"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('profile.topCreatorsTitle')}
            </h2>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setCreatorCategory('ALL')}
                className="rounded-[3px] border px-2 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor:
                    creatorCategory === 'ALL'
                      ? 'var(--pt-accent-soft)'
                      : 'var(--pt-bg)',
                  borderColor:
                    creatorCategory === 'ALL'
                      ? 'var(--pt-accent)'
                      : 'var(--pt-border)',
                  color:
                    creatorCategory === 'ALL'
                      ? 'var(--pt-accent)'
                      : 'var(--pt-muted)',
                }}
              >
                {t('common.all')}
              </button>
              {MEDIA_TYPE_ORDER.map((mt) => (
                <button
                  key={mt}
                  type="button"
                  onClick={() => setCreatorCategory(mt)}
                  className="rounded-[3px] border px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    backgroundColor:
                      creatorCategory === mt
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-bg)',
                    borderColor:
                      creatorCategory === mt
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                    color:
                      creatorCategory === mt
                        ? 'var(--pt-accent)'
                        : 'var(--pt-muted)',
                  }}
                >
                  {mediaTypeName(mt)}
                </button>
              ))}
            </div>
          </div>

          {filteredTopCreators.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('profile.noCreatorsYet')}
            </p>
          ) : (
            <div className="space-y-2">
              {filteredTopCreators.map((c, idx) => (
                <div
                  key={c.name}
                  className="flex items-center justify-between rounded-[4px] border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="font-mono-tech text-[11px] font-bold"
                      style={{ color: 'var(--pt-accent)' }}
                    >
                      #{idx + 1}
                    </span>
                    <span
                      className="font-medium"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {c.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {c.averageRating !== null && (
                      <span className="font-mono-tech inline-flex items-center gap-1 text-[11px] text-amber-400">
                        <Star className="h-3 w-3 fill-amber-400" />
                        {c.averageRating.toFixed(1)}
                      </span>
                    )}
                    <span
                      className="font-mono-tech text-[11px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {t('profile.creatorItemsCount', { count: c.count })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className="space-y-4 rounded-[4px] border p-5"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-rose-400" />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('profile.topRatedTitle')}
            </h2>
          </div>

          {profile.topFavoritesAndRated.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('profile.noTopRatedYet')}
            </p>
          ) : (
            <div className="space-y-2">
              {profile.topFavoritesAndRated.map(({ item, rating }) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openItemDetail(item.id)}
                  className="flex w-full items-center justify-between rounded-[4px] border px-3 py-2 text-left text-xs transition-colors hover:border-[var(--pt-accent)]"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                  }}
                >
                  <div className="min-w-0">
                    <div
                      className="truncate font-semibold"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {item.title}
                    </div>
                    <div
                      className="text-[11px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {mediaTypeSingular(item.mediaType)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.completionCount > 1 && (
                      <span
                        className="font-mono-tech inline-flex items-center gap-0.5 text-[11px]"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        <RotateCcw className="h-3 w-3" />
                        {item.completionCount}×
                      </span>
                    )}
                    {item.isFavorite && (
                      <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                    )}
                    {rating !== null && (
                      <span className="font-mono-tech inline-flex items-center gap-1 rounded-[3px] bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-amber-400">
                        <Star className="h-3 w-3 fill-amber-400" />
                        {rating}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
