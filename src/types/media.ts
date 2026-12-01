export type MediaType = 'GAME' | 'BOOK' | 'MOVIE' | 'SERIES' | 'ANIME' | 'MANGA';

export type StatusCategory =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REPLAYED'
  | 'PAUSED'
  | 'DROPPED';

export interface MediaTypeMetadata {
  type: MediaType;
  label: string;
  singularLabel: string;
  creatorLabel: string;
  unitLabel: string;
  statuses: readonly string[];
  activeStatuses: readonly string[];
}

export const MEDIA_TYPE_ORDER: readonly MediaType[] = [
  'GAME',
  'BOOK',
  'MOVIE',
  'SERIES',
  'ANIME',
  'MANGA',
];

export const MEDIA_TYPE_META: Record<MediaType, MediaTypeMetadata> = {
  GAME: {
    type: 'GAME',
    label: 'Ігри',
    singularLabel: 'Гра',
    creatorLabel: 'Розробник',
    unitLabel: 'Годин гри',
    statuses: [
      'Не грав',
      'В процесі',
      'Пройдено',
      'Пройдено повторно',
      'На паузі',
      'Кинуто',
    ],
    activeStatuses: ['В процесі'],
  },
  BOOK: {
    type: 'BOOK',
    label: 'Книги',
    singularLabel: 'Книга',
    creatorLabel: 'Автор',
    unitLabel: 'Сторінок',
    statuses: [
      'Не читав',
      'Читаю',
      'Прочитано',
      'Перечитую',
      'Відкладено',
      'Кинуто',
    ],
    activeStatuses: ['Читаю', 'Перечитую'],
  },
  MOVIE: {
    type: 'MOVIE',
    label: 'Фільми',
    singularLabel: 'Фільм',
    creatorLabel: 'Режисер',
    unitLabel: 'Хвилин',
    statuses: [
      'Заплановано',
      'В процесі',
      'Переглянуто',
      'Переглянуто повторно',
      'Кинуто',
    ],
    activeStatuses: ['В процесі'],
  },
  SERIES: {
    type: 'SERIES',
    label: 'Серіали',
    singularLabel: 'Серіал',
    creatorLabel: 'Режисер / Шоуранер',
    unitLabel: 'Серій',
    statuses: [
      'Заплановано',
      'Дивлюсь',
      'Переглянуто',
      'Переглянуто повторно',
      'На паузі',
      'Кинуто',
    ],
    activeStatuses: ['Дивлюсь'],
  },
  ANIME: {
    type: 'ANIME',
    label: 'Аніме',
    singularLabel: 'Аніме',
    creatorLabel: 'Студія',
    unitLabel: 'Серій',
    statuses: [
      'Заплановано',
      'Дивлюсь',
      'Переглянуто',
      'Переглянуто повторно',
      'На паузі',
      'Кинуто',
    ],
    activeStatuses: ['Дивлюсь'],
  },
  MANGA: {
    type: 'MANGA',
    label: 'Манга',
    singularLabel: 'Манга',
    creatorLabel: 'Манґака / Автор',
    unitLabel: 'Розділів',
    statuses: [
      'Заплановано',
      'Читаю',
      'Прочитано',
      'Перечитую',
      'На паузі',
      'Кинуто',
    ],
    activeStatuses: ['Читаю', 'Перечитую'],
  },
};

const STATUS_CATEGORY_MAP: Record<string, StatusCategory> = {
  'Не грав': 'NOT_STARTED',
  'Не читав': 'NOT_STARTED',
  'Заплановано': 'PAUSED',
  'В процесі': 'IN_PROGRESS',
  'Читаю': 'IN_PROGRESS',
  'Дивлюсь': 'IN_PROGRESS',
  'Пройдено': 'COMPLETED',
  'Прочитано': 'COMPLETED',
  'Переглянуто': 'COMPLETED',
  'Пройдено повторно': 'REPLAYED',
  'Перечитую': 'REPLAYED',
  'Переглянуто повторно': 'REPLAYED',
  'На паузі': 'PAUSED',
  'Відкладено': 'PAUSED',
  'Кинуто': 'DROPPED',
};

export const STATUS_COLOR_VAR: Record<StatusCategory, string> = {
  NOT_STARTED: 'var(--pt-status-not-started)',
  IN_PROGRESS: 'var(--pt-status-in-progress)',
  COMPLETED: 'var(--pt-status-completed)',
  REPLAYED: 'var(--pt-status-replayed)',
  PAUSED: 'var(--pt-status-paused)',
  DROPPED: 'var(--pt-status-dropped)',
};

export function getStatusCategory(status: string): StatusCategory {
  return STATUS_CATEGORY_MAP[status] ?? 'NOT_STARTED';
}

export function getStatusColorVar(status: string): string {
  return STATUS_COLOR_VAR[getStatusCategory(status)];
}

export function isActiveMediaStatus(mediaType: MediaType, status: string): boolean {
  return MEDIA_TYPE_META[mediaType].activeStatuses.includes(status);
}
