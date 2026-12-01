import { PlumaTsukiDatabase, MediaItem } from '../types/schema';
import { MediaType } from '../types/media';
import { AppLanguage } from '../i18n/types';
import {
  getLocalizedLocationType,
  getLocalizedMediaTypeMeta,
  getLocalizedPartType,
  getLocalizedRelationType,
} from '../i18n/helpers';
import { t } from '../i18n';

export type RelationGraphNodeType = 'MEDIA' | 'CHARACTER' | 'LOCATION';

export type RelationEdgeKind =
  | 'SERIES_PART'
  | 'CUSTOM_RELATION'
  | 'CHARACTER_PROJECT'
  | 'LOCATION_PROJECT'
  | 'CHARACTER_LOCATION';

export interface RelationGraphNode {
  key: string; // e.g. "MEDIA:12", "CHARACTER:5", "LOCATION:3"
  entityId: number;
  nodeType: RelationGraphNodeType;
  title: string;
  subtitle: string;
  badgeText: string;
  accentColor: string;
  imageUrl?: string;
  mediaType?: MediaType;
  seriesName?: string;
  status?: string;
  isFocus?: boolean;
  isSeriesAnchor?: boolean;
  hasCollapsibleChildren?: boolean;
  isCollapsed?: boolean;
  hiddenChildrenCount?: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RelationGraphEdge {
  id: string;
  fromKey: string;
  toKey: string;
  kind: RelationEdgeKind;
  label: string;
  color: string;
  dashed?: boolean;
}

export interface BuildRelationGraphOptions {
  focusKey: string | null;
  searchQuery: string;
  mediaTypeFilter: 'ALL' | MediaType;
  showSeriesParts: boolean;
  showCustomRelations: boolean;
  showCharacters: boolean;
  showLocations: boolean;
  collapsedAnchorKeys?: ReadonlySet<string>;
  lang?: AppLanguage;
}

export interface RelationGraphResult {
  nodes: RelationGraphNode[];
  edges: RelationGraphEdge[];
  width: number;
  height: number;
}

const NODE_WIDTH = 228;
const NODE_HEIGHT = 82;

function extractSeriesBaseTitle(item: MediaItem): string {
  const raw = item.title.trim();
  const colonIdx = raw.indexOf(':');
  if (colonIdx > 2) {
    return raw.slice(0, colonIdx).trim();
  }
  return '';
}

export function buildRelationGraph(
  db: PlumaTsukiDatabase,
  options: BuildRelationGraphOptions,
): RelationGraphResult {
  const {
    focusKey,
    searchQuery,
    mediaTypeFilter,
    showSeriesParts,
    showCustomRelations,
    showCharacters,
    showLocations,
    collapsedAnchorKeys,
    lang = 'uk',
  } = options;

  const rawNodesMap = new Map<
    string,
    Omit<RelationGraphNode, 'x' | 'y' | 'width' | 'height'>
  >();
  const rawEdges: RelationGraphEdge[] = [];
  const edgeSet = new Set<string>();

  const itemsById = new Map<number, MediaItem>();
  db.items.forEach((item) => itemsById.set(item.id, item));

  // Helper to add a Media node
  const ensureMediaNode = (item: MediaItem) => {
    const key = `MEDIA:${item.id}`;
    if (!rawNodesMap.has(key)) {
      const meta = getLocalizedMediaTypeMeta(item.mediaType, lang);
      const partSuffix =
        item.partNumber !== null && item.partNumber !== undefined
          ? ` • #${item.partNumber}`
          : '';
      const localizedPartType = item.partType
        ? getLocalizedPartType(item.partType, lang)
        : '';
      const baseSeries = extractSeriesBaseTitle(item);
      rawNodesMap.set(key, {
        key,
        entityId: item.id,
        nodeType: 'MEDIA',
        title: item.title,
        subtitle: `${item.creator || meta.singularLabel}${partSuffix}`,
        badgeText: `${meta.singularLabel}${localizedPartType ? ` (${localizedPartType})` : ''}`,
        accentColor: meta.accentColor,
        imageUrl: item.imageUrl || undefined,
        mediaType: item.mediaType,
        seriesName: baseSeries || undefined,
        status: item.status,
      });
    }
    return key;
  };

  // 1. Add Media nodes that match filter
  db.items.forEach((item) => {
    if (mediaTypeFilter !== 'ALL' && item.mediaType !== mediaTypeFilter) {
      return;
    }
    ensureMediaNode(item);
  });

  // 2. Series / Anchor links (shared base title with partNumber or sequel relations)
  const anchorToChildMediaIds = new Map<number, number[]>();

  if (showSeriesParts) {
    const seriesGroups = new Map<string, MediaItem[]>();
    db.items.forEach((item) => {
      const base = extractSeriesBaseTitle(item);
      if (!base) return;
      const list = seriesGroups.get(base.toLowerCase()) || [];
      list.push(item);
      seriesGroups.set(base.toLowerCase(), list);
    });

    seriesGroups.forEach((group) => {
      if (group.length < 2) return;
      const sorted = [...group].sort((a, b) => {
        const pa = a.partNumber ?? 9999;
        const pb = b.partNumber ?? 9999;
        if (pa !== pb) return pa - pb;
        return a.id - b.id;
      });
      const anchor = sorted[0];
      for (let i = 1; i < sorted.length; i++) {
        const member = sorted[i];
        if (
          mediaTypeFilter !== 'ALL' &&
          anchor.mediaType !== mediaTypeFilter &&
          member.mediaType !== mediaTypeFilter
        ) {
          continue;
        }
        const fromKey = ensureMediaNode(anchor);
        const toKey = ensureMediaNode(member);
        const edgeId = `SERIES:${fromKey}->${toKey}`;
        if (!edgeSet.has(edgeId)) {
          edgeSet.add(edgeId);
          const children = anchorToChildMediaIds.get(anchor.id) || [];
          if (!children.includes(member.id)) children.push(member.id);
          anchorToChildMediaIds.set(anchor.id, children);

          const localizedPart = member.partType
            ? getLocalizedPartType(member.partType, lang)
            : t(lang, 'relationMap.edgeSeries');

          rawEdges.push({
            id: edgeId,
            fromKey,
            toKey,
            kind: 'SERIES_PART',
            label:
              member.partNumber !== null && member.partNumber !== undefined
                ? `${localizedPart} #${member.partNumber}`
                : localizedPart,
            color: '#84CC16',
          });
        }
      }
    });
  }

  // 3. Custom MediaRelations (also track anchor children for collapsible series branches)
  if (showCustomRelations) {
    db.mediaRelations.forEach((rel) => {
      const fromItem = itemsById.get(rel.sourceItemId);
      const toItem = itemsById.get(rel.targetItemId);
      if (!fromItem || !toItem) return;
      if (
        mediaTypeFilter !== 'ALL' &&
        fromItem.mediaType !== mediaTypeFilter &&
        toItem.mediaType !== mediaTypeFilter
      ) {
        return;
      }
      const fromKey = ensureMediaNode(fromItem);
      const toKey = ensureMediaNode(toItem);
      const pairKey =
        [fromKey, toKey].sort().join('<->') + `:${rel.relationType}`;
      if (!edgeSet.has(pairKey)) {
        edgeSet.add(pairKey);

        const children = anchorToChildMediaIds.get(fromItem.id) || [];
        if (!children.includes(toItem.id)) children.push(toItem.id);
        anchorToChildMediaIds.set(fromItem.id, children);

        rawEdges.push({
          id: `REL:${rel.id}`,
          fromKey,
          toKey,
          kind: 'CUSTOM_RELATION',
          label: getLocalizedRelationType(
            rel.relationType || t(lang, 'relationMap.edgeRelationFallback'),
            lang,
          ),
          color: '#38BDF8',
        });
      }
    });
  }

  // Mark series anchors and handle collapsed state
  anchorToChildMediaIds.forEach((childIds, anchorId) => {
    const anchorKey = `MEDIA:${anchorId}`;
    const anchorNode = rawNodesMap.get(anchorKey);
    if (anchorNode && childIds.length > 0) {
      const isCollapsed = Boolean(collapsedAnchorKeys?.has(anchorKey));
      anchorNode.isSeriesAnchor = true;
      anchorNode.hasCollapsibleChildren = true;
      anchorNode.isCollapsed = isCollapsed;
      anchorNode.hiddenChildrenCount = childIds.length;
    }
  });

  if (collapsedAnchorKeys && collapsedAnchorKeys.size > 0) {
    const hiddenChildKeys = new Set<string>();
    anchorToChildMediaIds.forEach((childIds, anchorId) => {
      const anchorKey = `MEDIA:${anchorId}`;
      if (collapsedAnchorKeys.has(anchorKey)) {
        childIds.forEach((cid) => {
          const childKey = `MEDIA:${cid}`;
          if (childKey !== focusKey) {
            hiddenChildKeys.add(childKey);
          }
        });
      }
    });

    if (hiddenChildKeys.size > 0) {
      hiddenChildKeys.forEach((k) => rawNodesMap.delete(k));
      for (let i = rawEdges.length - 1; i >= 0; i--) {
        if (
          hiddenChildKeys.has(rawEdges[i].fromKey) ||
          hiddenChildKeys.has(rawEdges[i].toKey)
        ) {
          rawEdges.splice(i, 1);
        }
      }
    }
  }

  // 4. Characters & CharacterProjects
  if (showCharacters) {
    const charsById = new Map(db.characters.map((c) => [c.id, c]));
    db.characterProjects.forEach((cp) => {
      const char = charsById.get(cp.characterId);
      const item = itemsById.get(cp.mediaItemId);
      if (!char || !item) return;
      if (!rawNodesMap.has(`MEDIA:${item.id}`)) return;

      const charKey = `CHARACTER:${char.id}`;
      if (!rawNodesMap.has(charKey)) {
        rawNodesMap.set(charKey, {
          key: charKey,
          entityId: char.id,
          nodeType: 'CHARACTER',
          title: char.name,
          subtitle:
            char.alternativeName ||
            char.description ||
            t(lang, 'relationMap.nodeCharacterSubtitle'),
          badgeText: t(lang, 'relationMap.nodeCharacterBadge'),
          accentColor: '#F472B6',
          imageUrl: char.imageUrl || undefined,
        });
      }

      const edgeId = `CHAR_PROJ:${charKey}->MEDIA:${item.id}`;
      if (!edgeSet.has(edgeId)) {
        edgeSet.add(edgeId);
        rawEdges.push({
          id: edgeId,
          fromKey: charKey,
          toKey: `MEDIA:${item.id}`,
          kind: 'CHARACTER_PROJECT',
          label: t(lang, 'relationMap.edgeCharacterFallback'),
          color: '#F472B6',
          dashed: true,
        });
      }
    });
  }

  // 5. Locations & CharacterLocations
  if (showLocations) {
    db.locations.forEach((loc) => {
      const hasMediaLink =
        loc.mediaItemId !== null && rawNodesMap.has(`MEDIA:${loc.mediaItemId}`);
      const hasCharLink =
        showCharacters &&
        db.characterLocations.some(
          (cl) =>
            cl.locationId === loc.id &&
            rawNodesMap.has(`CHARACTER:${cl.characterId}`),
        );

      if (!hasMediaLink && !hasCharLink && focusKey !== `LOCATION:${loc.id}`) {
        return;
      }

      const locKey = `LOCATION:${loc.id}`;
      if (!rawNodesMap.has(locKey)) {
        rawNodesMap.set(locKey, {
          key: locKey,
          entityId: loc.id,
          nodeType: 'LOCATION',
          title: loc.name,
          subtitle: getLocalizedLocationType(loc.type || 'Локація', lang),
          badgeText: t(lang, 'relationMap.nodeLocationBadge'),
          accentColor: '#F59E0B',
          imageUrl: loc.imageUrls?.[0],
        });
      }

      if (loc.mediaItemId !== null) {
        const mediaKey = `MEDIA:${loc.mediaItemId}`;
        if (rawNodesMap.has(mediaKey)) {
          const edgeId = `LOC_PROJ:${locKey}->${mediaKey}`;
          if (!edgeSet.has(edgeId)) {
            edgeSet.add(edgeId);
            rawEdges.push({
              id: edgeId,
              fromKey: locKey,
              toKey: mediaKey,
              kind: 'LOCATION_PROJECT',
              label: getLocalizedLocationType(loc.type || 'Локація', lang),
              color: '#F59E0B',
              dashed: true,
            });
          }
        }
      }
    });

    if (showCharacters) {
      db.characterLocations.forEach((cl) => {
        const charKey = `CHARACTER:${cl.characterId}`;
        const locKey = `LOCATION:${cl.locationId}`;
        if (!rawNodesMap.has(charKey) || !rawNodesMap.has(locKey)) return;
        const edgeId = `CHAR_LOC:${charKey}->${locKey}`;
        if (!edgeSet.has(edgeId)) {
          edgeSet.add(edgeId);
          rawEdges.push({
            id: edgeId,
            fromKey: charKey,
            toKey: locKey,
            kind: 'CHARACTER_LOCATION',
            label:
              cl.relationType || t(lang, 'relationMap.edgeLocationFallback'),
            color: '#A855F7',
            dashed: true,
          });
        }
      });
    }
  }

  // 6. Filter by searchQuery or focusKey neighborhood
  const q = searchQuery.trim().toLowerCase();
  let visibleKeys = new Set<string>(rawNodesMap.keys());

  if (focusKey && rawNodesMap.has(focusKey)) {
    const hop1 = new Set<string>([focusKey]);
    rawEdges.forEach((e) => {
      if (e.fromKey === focusKey) hop1.add(e.toKey);
      if (e.toKey === focusKey) hop1.add(e.fromKey);
    });
    const hop2 = new Set<string>(hop1);
    rawEdges.forEach((e) => {
      if (hop1.has(e.fromKey)) hop2.add(e.toKey);
      if (hop1.has(e.toKey)) hop2.add(e.fromKey);
    });
    visibleKeys = hop2;
  } else if (q) {
    const matched = new Set<string>();
    rawNodesMap.forEach((node, key) => {
      if (
        node.title.toLowerCase().includes(q) ||
        node.subtitle.toLowerCase().includes(q)
      ) {
        matched.add(key);
      }
    });
    rawEdges.forEach((e) => {
      if (matched.has(e.fromKey)) matched.add(e.toKey);
      if (matched.has(e.toKey)) matched.add(e.fromKey);
    });
    visibleKeys = matched;
  } else {
    const connectedKeys = new Set<string>();
    rawEdges.forEach((e) => {
      connectedKeys.add(e.fromKey);
      connectedKeys.add(e.toKey);
    });
    if (connectedKeys.size > 0) {
      visibleKeys = connectedKeys;
    }
  }

  const filteredEdges = rawEdges.filter(
    (e) => visibleKeys.has(e.fromKey) && visibleKeys.has(e.toKey),
  );

  const filteredNodesList = Array.from(visibleKeys)
    .map((k) => rawNodesMap.get(k))
    .filter((n): n is NonNullable<typeof n> => Boolean(n));

  // 7. Deterministic Layered / Radial Layout
  const laidOutNodes: RelationGraphNode[] = [];
  const canvasWidth = 1800;
  const canvasHeight = 1100;
  const centerX = canvasWidth / 2;
  const centerY = canvasHeight / 2;

  if (focusKey && visibleKeys.has(focusKey)) {
    const focusRaw = rawNodesMap.get(focusKey)!;
    laidOutNodes.push({
      ...focusRaw,
      isFocus: true,
      x: centerX - NODE_WIDTH / 2,
      y: centerY - NODE_HEIGHT / 2,
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    });

    const ring1Keys: string[] = [];
    const ring2Keys: string[] = [];

    const directNeighbors = new Set<string>();
    filteredEdges.forEach((e) => {
      if (e.fromKey === focusKey) directNeighbors.add(e.toKey);
      if (e.toKey === focusKey) directNeighbors.add(e.fromKey);
    });

    filteredNodesList.forEach((n) => {
      if (n.key === focusKey) return;
      if (directNeighbors.has(n.key)) {
        ring1Keys.push(n.key);
      } else {
        ring2Keys.push(n.key);
      }
    });

    const placeRing = (keys: string[], radiusX: number, radiusY: number) => {
      const count = keys.length;
      keys.forEach((key, idx) => {
        const angle = (2 * Math.PI * idx) / Math.max(1, count) - Math.PI / 2;
        const x = centerX + Math.cos(angle) * radiusX - NODE_WIDTH / 2;
        const y = centerY + Math.sin(angle) * radiusY - NODE_HEIGHT / 2;
        const raw = rawNodesMap.get(key)!;
        laidOutNodes.push({
          ...raw,
          isFocus: false,
          x: Math.round(x),
          y: Math.round(y),
          width: NODE_WIDTH,
          height: NODE_HEIGHT,
        });
      });
    };

    placeRing(ring1Keys, 350, 250);
    placeRing(ring2Keys, 650, 440);
  } else {
    const cols = Math.max(
      2,
      Math.min(5, Math.ceil(Math.sqrt(filteredNodesList.length))),
    );
    const spacingX = 320;
    const spacingY = 150;
    const totalRows = Math.ceil(filteredNodesList.length / cols);
    const startX = Math.max(
      80,
      centerX - ((cols - 1) * spacingX) / 2 - NODE_WIDTH / 2,
    );
    const startY = Math.max(
      80,
      centerY - ((totalRows - 1) * spacingY) / 2 - NODE_HEIGHT / 2,
    );

    filteredNodesList.forEach((raw, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const staggerY = col % 2 === 1 ? 35 : 0;
      laidOutNodes.push({
        ...raw,
        isFocus: false,
        x: Math.round(startX + col * spacingX),
        y: Math.round(startY + row * spacingY + staggerY),
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
      });
    });
  }

  return {
    nodes: laidOutNodes,
    edges: filteredEdges,
    width: canvasWidth,
    height: canvasHeight,
  };
}
