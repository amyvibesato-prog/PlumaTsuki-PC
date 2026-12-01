export type RouteId =
  | 'library'
  | 'active_now'
  | 'profile'
  | 'characters'
  | 'locations'
  | 'collections'
  | 'relation_map'
  | 'play_order'
  | 'calendar'
  | 'personal_notes'
  | 'genres'
  | 'tag_manager'
  | 'customization'
  | 'settings';

export interface NavItemConfig {
  id: RouteId;
  label: string;
  groupLabel: string;
  stageLabel: string;
  description: string;
}

export interface NavGroupConfig {
  id: string;
  label: string;
  items: NavItemConfig[];
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'core',
    label: 'Основне',
    items: [
      {
        id: 'library',
        label: 'Бібліотека',
        groupLabel: 'Основне',
        stageLabel: 'Етап 2',
        description:
          'Головний каталог ігор, книг, фільмів, серіалів, аніме та манги з фільтрацією, пошуком і швидким керуванням прогресом.',
      },
      {
        id: 'active_now',
        label: 'Зараз',
        groupLabel: 'Основне',
        stageLabel: 'Етап 2',
        description:
          'Фокусний простір для тайтлів у активному процесі проходження, читання або перегляду.',
      },
      {
        id: 'profile',
        label: 'Профіль',
        groupLabel: 'Основне',
        stageLabel: 'Етап 9',
        description:
          'Статистика архіву, розподіл за категоріями, оцінки та журнал активності.',
      },
    ],
  },
  {
    id: 'worlds',
    label: 'Світи та зв’язки',
    items: [
      {
        id: 'characters',
        label: 'Персонажі',
        groupLabel: 'Світи та зв’язки',
        stageLabel: 'Етап 6',
        description:
          'Картки персонажів із прив’язкою до проєктів, локацій, тегів, нотаток і секретів.',
      },
      {
        id: 'locations',
        label: 'Локації',
        groupLabel: 'Світи та зв’язки',
        stageLabel: 'Етап 6',
        description:
          'Довідник світів і локацій із галереями, описами та зв’язками з персонажами й медіа.',
      },
      {
        id: 'collections',
        label: 'Колекції',
        groupLabel: 'Світи та зв’язки',
        stageLabel: 'Етап 7',
        description:
          'Тематичні добірки з обкладинками та довільним поєднанням записів архіву.',
      },
      {
        id: 'relation_map',
        label: 'Карта зв’язків',
        groupLabel: 'Світи та зв’язки',
        stageLabel: 'Етап 7',
        description:
          'Візуалізація зв’язків між тайтлами, сіквелами, спін-офами та спільними всесвітами.',
      },
    ],
  },
  {
    id: 'planning',
    label: 'Планування',
    items: [
      {
        id: 'play_order',
        label: 'Порядок',
        groupLabel: 'Планування',
        stageLabel: 'Етап 8',
        description:
          'Хронологічні та авторські списки порядку проходження, читання або перегляду.',
      },
      {
        id: 'calendar',
        label: 'Календар',
        groupLabel: 'Планування',
        stageLabel: 'Етап 8',
        description:
          'Події релізів, переглядів і власні фони дат із прив’язкою до записів бібліотеки.',
      },
      {
        id: 'personal_notes',
        label: 'Особисті нотатки',
        groupLabel: 'Планування',
        stageLabel: 'Етап 5',
        description:
          'Окремі нотатки з закріпленням і прикріпленням пов’язаних медіа-записів.',
      },
    ],
  },
  {
    id: 'system',
    label: 'Довідники й система',
    items: [
      {
        id: 'genres',
        label: 'Жанри',
        groupLabel: 'Довідники й система',
        stageLabel: 'Етап 5',
        description:
          'Огляд усіх жанрів бібліотеки з групуванням і швидким переходом до тайтлів.',
      },
      {
        id: 'tag_manager',
        label: 'Менеджер тегів',
        groupLabel: 'Довідники й система',
        stageLabel: 'Етап 5',
        description:
          'Керування кольоровими тегами проєктів і зв’язків, редагування та очищення.',
      },
      {
        id: 'customization',
        label: 'Кастомізація',
        groupLabel: 'Довідники й система',
        stageLabel: 'Етап 10',
        description:
          'Стиль інтерфейсу та тема додатку: темна, світла або системна.',
      },
      {
        id: 'settings',
        label: 'Налаштування',
        groupLabel: 'Довідники й система',
        stageLabel: 'Етап 4',
        description:
          'Імпорт та експорт JSON v3 для двосторонньої синхронізації з Android PlumaTsuki, сховище й параметри.',
      },
    ],
  },
];

export const NAV_ITEMS_BY_ID: Record<RouteId, NavItemConfig> = NAV_GROUPS.flatMap(
  (group) => group.items,
).reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<RouteId, NavItemConfig>,
);
