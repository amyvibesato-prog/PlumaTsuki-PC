import { t } from '../../i18n';
import { AppLanguage } from '../../i18n/types';
import { ActivityLog } from '../../types/schema';

export type ActivityEventCategory =
  | 'ALL'
  | 'STATUS'
  | 'PROGRESS'
  | 'RATING'
  | 'CREATED'
  | 'OTHER';

export function classifyActivityEvent(
  eventType: string,
): Exclude<ActivityEventCategory, 'ALL'> {
  const upper = (eventType || '').toUpperCase();
  if (upper.includes('STATUS')) return 'STATUS';
  if (upper.includes('PROGRESS')) return 'PROGRESS';
  if (upper.includes('RATING') || upper.includes('REVIEW')) return 'RATING';
  if (upper.includes('ADDED') || upper.includes('CREATED')) return 'CREATED';
  return 'OTHER';
}

export function getActivityBadgeStyle(eventType: string): {
  labelKey: string;
  color: string;
} {
  const cat = classifyActivityEvent(eventType);
  switch (cat) {
    case 'STATUS':
      return { labelKey: 'history.badgeStatus', color: '#38BDF8' };
    case 'PROGRESS':
      return { labelKey: 'history.badgeProgress', color: '#84CC16' };
    case 'RATING':
      return { labelKey: 'history.badgeRating', color: '#F59E0B' };
    case 'CREATED':
      return { labelKey: 'history.badgeCreated', color: '#A855F7' };
    default:
      return { labelKey: 'history.badgeOther', color: '#94A3B8' };
  }
}

export function formatActivityGroupHeading(
  timestamp: number,
  lang: AppLanguage,
): string {
  const date = new Date(timestamp);
  const now = new Date();

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (isSameDay(date, now)) {
    return t(lang, 'history.today');
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) {
    return t(lang, 'history.yesterday');
  }

  return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function groupLogsByDay(
  logs: ActivityLog[],
  lang: AppLanguage,
): Array<{ dateKey: string; heading: string; entries: ActivityLog[] }> {
  const groups = new Map<
    string,
    { heading: string; entries: ActivityLog[] }
  >();

  logs.forEach((log) => {
    const d = new Date(log.timestamp);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const existing = groups.get(key);
    if (existing) {
      existing.entries.push(log);
    } else {
      groups.set(key, {
        heading: formatActivityGroupHeading(log.timestamp, lang),
        entries: [log],
      });
    }
  });

  return Array.from(groups.entries()).map(([dateKey, value]) => ({
    dateKey,
    heading: value.heading,
    entries: value.entries,
  }));
}
