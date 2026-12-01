import { Check, MessageSquareText, Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import type { MediaItem, Review } from '../../types/schema';
import { buildActivityLogEntry, getNextId } from '../../utils/mediaHelpers';
import { StarRating } from '../ui/StarRating';
import { CustomTagsSection } from './CustomTagsSection';

interface ReviewSectionProps {
  item: MediaItem;
}

export function ReviewSection({ item }: ReviewSectionProps) {
  const { db, updateDatabase, showToast } = useApp();
  const { dateLocale, t } = useI18n();

  const existingReview = useMemo<Review | null>(() => {
    const matches = db.reviews.filter((r) => r.mediaItemId === item.id);
    if (matches.length === 0) return null;
    return matches.reduce((latest, cur) =>
      cur.updatedAt >= latest.updatedAt ? cur : latest,
    );
  }, [db.reviews, item.id]);

  const [reviewText, setReviewText] = useState(existingReview?.content ?? '');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setReviewText(existingReview?.content ?? '');
  }, [item.id, existingReview?.id, existingReview?.content]);

  const isDirty = reviewText.trim() !== (existingReview?.content ?? '').trim();

  const handleRatingChange = async (nextRating: number | null) => {
    const now = Date.now();
    await updateDatabase((prev) => {
      const currentReview = prev.reviews.find((r) => r.mediaItemId === item.id);
      let nextReviews: Review[];

      if (currentReview) {
        nextReviews = prev.reviews.map((r) =>
          r.id === currentReview.id
            ? { ...r, rating: nextRating, updatedAt: now }
            : r,
        );
      } else {
        const created: Review = {
          id: getNextId(prev.reviews),
          mediaItemId: item.id,
          rating: nextRating,
          content: reviewText.trim(),
          createdAt: now,
          updatedAt: now,
        };
        nextReviews = [...prev.reviews, created];
      }

      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: 'RATING_UPDATED',
        targetId: item.id,
        targetTitle: item.title,
        oldValue:
          currentReview?.rating !== null && currentReview?.rating !== undefined
            ? `${currentReview.rating}/10`
            : '',
        newValue: nextRating !== null ? `${nextRating}/10` : 'без оцінки',
        description:
          nextRating !== null
            ? `Встановлено оцінку ${nextRating}/10 для «${item.title}».`
            : `Знято оцінку для «${item.title}».`,
      });

      return {
        ...prev,
        reviews: nextReviews,
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, updatedAt: now } : it,
        ),
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });

    showToast(
      'success',
      nextRating !== null
        ? t('detail.review.ratingSavedToast', { rating: nextRating })
        : t('detail.review.ratingClearedToast'),
      t('detail.review.cardUpdatedDesc', { title: item.title }),
    );
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const trimmed = reviewText.trim();
    const now = Date.now();

    try {
      await updateDatabase((prev) => {
        const currentReview = prev.reviews.find((r) => r.mediaItemId === item.id);
        let nextReviews: Review[];

        if (currentReview) {
          nextReviews = prev.reviews.map((r) =>
            r.id === currentReview.id
              ? { ...r, content: trimmed, updatedAt: now }
              : r,
          );
        } else {
          const created: Review = {
            id: getNextId(prev.reviews),
            mediaItemId: item.id,
            rating: null,
            content: trimmed,
            createdAt: now,
            updatedAt: now,
          };
          nextReviews = [...prev.reviews, created];
        }

        const logEntry = buildActivityLogEntry(prev.activityLogs, {
          eventType: 'REVIEW_UPDATED',
          targetId: item.id,
          targetTitle: item.title,
          newValue: trimmed ? 'оновлено відгук' : 'очищено відгук',
          description: trimmed
            ? `Оновлено особистий відгук для «${item.title}».`
            : `Очищено особистий відгук для «${item.title}».`,
        });

        return {
          ...prev,
          reviews: nextReviews,
          items: prev.items.map((it) =>
            it.id === item.id ? { ...it, updatedAt: now } : it,
          ),
          activityLogs: [...prev.activityLogs, logEntry],
        };
      });

      showToast(
        'success',
        t('detail.review.reviewSavedTitle'),
        t('detail.review.reviewSavedDesc', { title: item.title }),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Description & Genres */}
      <section className="pt-card p-5 space-y-4">
        <div>
          <h3
            className="text-sm font-semibold"
            style={{ color: 'var(--pt-text)' }}
          >
            {t('detail.review.descTitle')}
          </h3>
          <p
            className="mt-2 text-sm leading-relaxed whitespace-pre-wrap"
            style={{
              color: item.description ? 'var(--pt-text)' : 'var(--pt-muted)',
            }}
          >
            {item.description || t('detail.review.noDesc')}
          </p>
        </div>

        <div
          className="pt-4"
          style={{ borderTop: '1px solid var(--pt-border)' }}
        >
          <div
            className="mb-2 text-xs font-semibold"
            style={{ color: 'var(--pt-text)' }}
          >
            {t('detail.review.genresTitle')}
          </div>
          {item.genres.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {item.genres.map((genre) => (
                <span
                  key={genre}
                  className="px-2.5 py-1 text-xs"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-text)',
                  }}
                >
                  {genre}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('detail.review.noGenres')}
            </p>
          )}
        </div>

        <div
          className="pt-4"
          style={{ borderTop: '1px solid var(--pt-border)' }}
        >
          <CustomTagsSection item={item} />
        </div>
      </section>

      {/* Rating & Personal Review */}
      <section className="pt-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareText size={15} style={{ color: 'var(--pt-accent)' }} />
            <h3
              className="text-sm font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('detail.review.sectionTitle')}
            </h3>
          </div>
          {existingReview?.updatedAt ? (
            <span
              className="font-mono-tech text-[11px]"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('detail.review.updatedAt', {
                date: new Intl.DateTimeFormat(dateLocale, {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                }).format(new Date(existingReview.updatedAt)),
              })}
            </span>
          ) : null}
        </div>

        <div>
          <div className="mb-2 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('detail.review.yourRating')}
          </div>
          <StarRating
            value={existingReview?.rating ?? null}
            onChange={(next) => void handleRatingChange(next)}
          />
        </div>

        <form onSubmit={handleSaveReview} className="space-y-3 pt-2">
          <div>
            <label
              htmlFor="pt-personal-review"
              className="mb-1.5 block text-xs"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('detail.review.reviewLabel')}
            </label>
            <textarea
              id="pt-personal-review"
              rows={6}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder={t('detail.review.reviewPlaceholder')}
              className="w-full resize-y px-3.5 py-2.5 text-sm leading-relaxed transition-colors duration-150 focus:border-[var(--pt-accent)] focus:outline-none"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {isDirty ? (
                t('detail.review.unsavedChanges')
              ) : (
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--pt-status-completed)' }}>
                  <Check size={12} /> {t('common.saved')}
                </span>
              )}
            </span>

            <button
              type="submit"
              disabled={isSaving || !isDirty}
              className="inline-flex h-9 items-center gap-1.5 px-4 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)] disabled:opacity-45"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              <Save size={13} />
              {t('detail.review.saveReviewBtn')}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
