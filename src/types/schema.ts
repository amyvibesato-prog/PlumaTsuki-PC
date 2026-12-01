import type { MediaType } from './media';

export type TagCategory = 'PROJECT' | 'RELATION';

export interface Tag {
  id: number;
  name: string;
  category: TagCategory;
  colorHex: string;
  createdAt: number;
  updatedAt: number;
}

export interface ExternalId {
  platform: string;
  customPlatformName: string;
  externalId: string;
  url: string;
  addedAt: number;
}

export interface MediaItem {
  id: number;
  mediaType: MediaType;
  title: string;
  creator: string;
  description: string;
  imageUrl: string;
  externalUrl: string;
  steamAppId: number | null;
  externalIds: ExternalId[];
  genres: string[];
  steamTags: string[];
  status: string;
  isFavorite: boolean;
  isHidden: boolean;
  isProtected: boolean;
  isSyncProtected: boolean;
  currentProgress: number;
  totalProgress: number;
  hasNoTargetUnits: boolean;
  completionCount: number;
  releaseYear: number | null;
  ageRating: string;
  partNumber: number | null;
  partType: string;
  eventDate: number | null;
  eventLabel: string;
  customBgUriOrPreset: string;
  customBgDimming: number;
  customBgOpacity: number;
  createdAt: number;
  updatedAt: number;
  steamUpdatedAt: number | null;
}

export interface Review {
  id: number;
  mediaItemId: number;
  rating: number | null;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface Note {
  id: number;
  mediaItemId: number;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface Tip {
  id: number;
  mediaItemId: number;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface ItemTag {
  itemId: number;
  tagId: number;
}

export interface NoteTag {
  noteId: number;
  tagId: number;
}

export interface TipTag {
  tipId: number;
  tagId: number;
}

export interface PlayOrderGroup {
  id: number;
  title: string;
  description: string;
  createdAt: number;
}

export interface PlayOrderItem {
  id: number;
  groupId: number;
  mediaItemId: number;
  position: number;
  stepNote: string;
}

export interface MediaRelation {
  id: number;
  sourceItemId: number;
  targetItemId: number;
  relationType: string;
  createdAt: number;
}

export interface CalendarEvent {
  id: number;
  mediaItemId: number | null;
  dateString: string;
  title: string;
  eventType: string;
  createdAt: number;
}

export interface ActivityLog {
  id: number;
  eventType: string;
  timestamp: number;
  targetId: number | null;
  targetTitle: string;
  oldValue: string;
  newValue: string;
  description: string;
}

export interface PersonalNote {
  id: number;
  title: string;
  content: string;
  attachedItemIds: number[];
  isPinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CalendarDateStyle {
  dateString: string;
  imageUrl: string;
  imageAlpha: number;
  updatedAt: number;
}

export interface Character {
  id: number;
  name: string;
  alternativeName: string;
  imageUrl: string;
  description: string;
  rating: number | null;
  review: string;
  notes: string;
  secrets: string;
  createdAt: number;
  updatedAt: number;
}

export interface CharacterProject {
  characterId: number;
  mediaItemId: number;
  createdAt: number;
}

export interface CharacterTag {
  characterId: number;
  tagId: number;
}

export interface CharacterLocation {
  characterId: number;
  locationId: number;
  relationType: string;
  createdAt: number;
}

export interface Location {
  id: number;
  name: string;
  type: string;
  description: string;
  notes: string;
  rating: number | null;
  imageUrls: string[];
  mediaItemId: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Collection {
  id: number;
  name: string;
  description: string;
  imageUrl: string;
  icon: string;
  createdAt: number;
  updatedAt: number;
}

export interface CollectionItem {
  collectionId: number;
  itemType: string;
  itemId: number;
  createdAt: number;
}

export interface SavedFilter {
  id: number;
  name: string;
  mediaType: MediaType | null;
  statuses: string[];
  genres: string[];
  tags: number[];
  onlyFavorites: boolean;
  sortBy: string;
  createdAt: number;
}

export interface PlumaTsukiDatabase {
  schemaVersion: 3;
  // 1. Tags
  tags: Tag[];
  // 2. Media items
  items: MediaItem[];
  // 3. Reviews
  reviews: Review[];
  // 4. Notes
  notes: Note[];
  // 5. Tips
  tips: Tip[];
  // 6. Tag links
  itemTags: ItemTag[];
  noteTags: NoteTag[];
  tipTags: TipTag[];
  // 7. Play order
  playOrderGroups: PlayOrderGroup[];
  playOrderItems: PlayOrderItem[];
  // 8. Media relations
  mediaRelations: MediaRelation[];
  // 9. Calendar events
  calendarEvents: CalendarEvent[];
  // 10. Activity logs
  activityLogs: ActivityLog[];
  // 11. Personal notes
  personalNotes: PersonalNote[];
  // 12. Calendar date styles
  calendarDateStyles: CalendarDateStyle[];
  // 13. Characters & links
  characters: Character[];
  characterProjects: CharacterProject[];
  characterTags: CharacterTag[];
  characterLocations: CharacterLocation[];
  // 14. Locations
  locations: Location[];
  // 15. Collections & items
  collections: Collection[];
  collectionItems: CollectionItem[];
  // 16. Saved filters
  savedFilters: SavedFilter[];
}

export function createEmptyDatabase(): PlumaTsukiDatabase {
  return {
    schemaVersion: 3,
    tags: [],
    items: [],
    reviews: [],
    notes: [],
    tips: [],
    itemTags: [],
    noteTags: [],
    tipTags: [],
    playOrderGroups: [],
    playOrderItems: [],
    mediaRelations: [],
    calendarEvents: [],
    activityLogs: [],
    personalNotes: [],
    calendarDateStyles: [],
    characters: [],
    characterProjects: [],
    characterTags: [],
    characterLocations: [],
    locations: [],
    collections: [],
    collectionItems: [],
    savedFilters: [],
  };
}

export function normalizeDatabase(raw: unknown): PlumaTsukiDatabase {
  const empty = createEmptyDatabase();
  if (!raw || typeof raw !== 'object') {
    return empty;
  }

  const data = raw as Partial<PlumaTsukiDatabase>;
  return {
    schemaVersion: 3,
    tags: Array.isArray(data.tags) ? data.tags : [],
    items: Array.isArray(data.items) ? data.items : [],
    reviews: Array.isArray(data.reviews) ? data.reviews : [],
    notes: Array.isArray(data.notes) ? data.notes : [],
    tips: Array.isArray(data.tips) ? data.tips : [],
    itemTags: Array.isArray(data.itemTags) ? data.itemTags : [],
    noteTags: Array.isArray(data.noteTags) ? data.noteTags : [],
    tipTags: Array.isArray(data.tipTags) ? data.tipTags : [],
    playOrderGroups: Array.isArray(data.playOrderGroups) ? data.playOrderGroups : [],
    playOrderItems: Array.isArray(data.playOrderItems) ? data.playOrderItems : [],
    mediaRelations: Array.isArray(data.mediaRelations) ? data.mediaRelations : [],
    calendarEvents: Array.isArray(data.calendarEvents) ? data.calendarEvents : [],
    activityLogs: Array.isArray(data.activityLogs) ? data.activityLogs : [],
    personalNotes: Array.isArray(data.personalNotes) ? data.personalNotes : [],
    calendarDateStyles: Array.isArray(data.calendarDateStyles) ? data.calendarDateStyles : [],
    characters: Array.isArray(data.characters) ? data.characters : [],
    characterProjects: Array.isArray(data.characterProjects) ? data.characterProjects : [],
    characterTags: Array.isArray(data.characterTags) ? data.characterTags : [],
    characterLocations: Array.isArray(data.characterLocations) ? data.characterLocations : [],
    locations: Array.isArray(data.locations) ? data.locations : [],
    collections: Array.isArray(data.collections) ? data.collections : [],
    collectionItems: Array.isArray(data.collectionItems) ? data.collectionItems : [],
    savedFilters: Array.isArray(data.savedFilters) ? data.savedFilters : [],
  };
}
