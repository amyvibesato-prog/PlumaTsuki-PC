import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  ExternalLink,
  Film,
  Focus,
  GitBranch,
  MapPin,
  Maximize2,
  Search,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CustomSelect } from '../components/ui/CustomSelect';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { MEDIA_TYPE_ORDER, MediaType } from '../types/media';
import {
  buildRelationGraph,
  RelationGraphNode,
} from '../utils/relationMapBuilder';

export const RelationMapView: React.FC = () => {
  const {
    db,
    settings,
    relationMapFocusItemId,
    openItemDetail,
    setActiveRoute,
  } = useApp();
  const { t, lang, mediaTypeName } = useI18n();

  const [focusKey, setFocusKey] = useState<string | null>(
    relationMapFocusItemId ? `MEDIA:${relationMapFocusItemId}` : null,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'ALL' | MediaType>(
    'ALL',
  );
  const [showSeriesParts, setShowSeriesParts] = useState(true);
  const [showCustomRelations, setShowCustomRelations] = useState(true);
  const [showCharacters, setShowCharacters] = useState(true);
  const [showLocations, setShowLocations] = useState(true);
  const [collapsedAnchors, setCollapsedAnchors] = useState<Set<string>>(
    () => new Set(),
  );
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);

  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });
  const canvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (relationMapFocusItemId) {
      const k = `MEDIA:${relationMapFocusItemId}`;
      setFocusKey(k);
      setSelectedNodeKey(k);
    }
  }, [relationMapFocusItemId]);

  const graph = useMemo(
    () =>
      buildRelationGraph(db, {
        focusKey,
        searchQuery,
        mediaTypeFilter,
        showSeriesParts,
        showCustomRelations,
        showCharacters,
        showLocations,
        collapsedAnchorKeys: collapsedAnchors,
        lang,
      }),
    [
      db,
      focusKey,
      searchQuery,
      mediaTypeFilter,
      showSeriesParts,
      showCustomRelations,
      showCharacters,
      showLocations,
      collapsedAnchors,
      lang,
    ],
  );

  const nodesByKey = useMemo(() => {
    const map = new Map<string, RelationGraphNode>();
    graph.nodes.forEach((n) => map.set(n.key, n));
    return map;
  }, [graph.nodes]);

  const selectedNode = selectedNodeKey
    ? nodesByKey.get(selectedNodeKey) || null
    : null;

  const toggleCollapseAnchor = (anchorKey: string) => {
    setCollapsedAnchors((prev) => {
      const next = new Set(prev);
      if (next.has(anchorKey)) {
        next.delete(anchorKey);
      } else {
        next.add(anchorKey);
      }
      return next;
    });
  };

  const handleResetView = () => {
    setZoom(0.85);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDownCanvas = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-graph-node="true"]')) return;
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleMouseMoveCanvas = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPan({
      x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
      y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
    });
  };

  const handleMouseUpCanvas = () => {
    setIsPanning(false);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setZoom((z) => Math.max(0.35, Math.min(1.8, Number((z + delta).toFixed(2)))));
  };

  const mediaTypeOptions = [
    { value: 'ALL', label: t('relationMap.allCategories') },
    ...MEDIA_TYPE_ORDER.map((mt) => ({
      value: mt,
      label: mediaTypeName(mt),
    })),
  ];

  const isAnimated = settings.motionMode !== 'reduced';

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <GitBranch
            className="h-5 w-5"
            style={{ color: 'var(--pt-accent)' }}
          />
          <div>
            <h1
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('relationMap.title')}
            </h1>
            <p className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
              {t('relationMap.statsLine', {
                nodes: graph.nodes.length,
                edges: graph.edges.length,
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--pt-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('relationMap.searchPlaceholder')}
              className="w-full rounded-[4px] border py-1.5 pr-2.5 pl-8 text-xs outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <div className="w-40">
            <CustomSelect
              value={mediaTypeFilter}
              onChange={(v) => setMediaTypeFilter(v as 'ALL' | MediaType)}
              options={mediaTypeOptions}
            />
          </div>

          <div className="flex items-center gap-1">
            {[
              {
                key: 'series',
                label: t('relationMap.layerSeries'),
                active: showSeriesParts,
                toggle: () => setShowSeriesParts((v) => !v),
              },
              {
                key: 'relations',
                label: t('relationMap.layerRelations'),
                active: showCustomRelations,
                toggle: () => setShowCustomRelations((v) => !v),
              },
              {
                key: 'chars',
                label: t('relationMap.layerCharacters'),
                active: showCharacters,
                toggle: () => setShowCharacters((v) => !v),
              },
              {
                key: 'locs',
                label: t('relationMap.layerLocations'),
                active: showLocations,
                toggle: () => setShowLocations((v) => !v),
              },
            ].map((layer) => (
              <button
                key={layer.key}
                type="button"
                onClick={layer.toggle}
                className="rounded-[4px] border px-2 py-1 text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: layer.active
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                  borderColor: layer.active
                    ? 'var(--pt-accent)'
                    : 'var(--pt-border)',
                  color: layer.active ? 'var(--pt-accent)' : 'var(--pt-muted)',
                }}
              >
                {layer.label}
              </button>
            ))}
          </div>

          {focusKey && (
            <button
              type="button"
              onClick={() => setFocusKey(null)}
              className="inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--pt-accent-soft)',
                borderColor: 'var(--pt-accent)',
                color: 'var(--pt-accent)',
              }}
            >
              <Crosshair className="h-3 w-3" />
              {t('relationMap.clearFocus')}
            </button>
          )}
        </div>
      </div>

      <div className="relative flex flex-1 overflow-hidden">
        <div
          ref={canvasRef}
          onMouseDown={handleMouseDownCanvas}
          onMouseMove={handleMouseMoveCanvas}
          onMouseUp={handleMouseUpCanvas}
          onMouseLeave={handleMouseUpCanvas}
          onWheel={handleWheel}
          className="relative flex-1 cursor-grab overflow-hidden active:cursor-grabbing"
          style={{
            backgroundColor: 'var(--pt-bg)',
            backgroundImage:
              'radial-gradient(circle, var(--pt-border) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          {graph.nodes.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <GitBranch
                className="mb-3 h-10 w-10 opacity-30"
                style={{ color: 'var(--pt-muted)' }}
              />
              <h3
                className="text-sm font-semibold"
                style={{ color: 'var(--pt-text)' }}
              >
                {t('relationMap.emptyTitle')}
              </h3>
              <p
                className="mt-1 max-w-md text-xs"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('relationMap.emptyDesc')}
              </p>
            </div>
          ) : (
            <div
              className="origin-top-left"
              style={{
                width: graph.width,
                height: graph.height,
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transition: isPanning
                  ? 'none'
                  : isAnimated
                    ? 'transform 160ms ease-out'
                    : 'none',
              }}
            >
              <svg
                width={graph.width}
                height={graph.height}
                className="pointer-events-none absolute inset-0"
              >
                {graph.edges.map((edge) => {
                  const fromNode = nodesByKey.get(edge.fromKey);
                  const toNode = nodesByKey.get(edge.toKey);
                  if (!fromNode || !toNode) return null;
                  const x1 = fromNode.x + fromNode.width / 2;
                  const y1 = fromNode.y + fromNode.height / 2;
                  const x2 = toNode.x + toNode.width / 2;
                  const y2 = toNode.y + toNode.height / 2;
                  const mx = (x1 + x2) / 2;
                  const my = (y1 + y2) / 2;

                  return (
                    <g key={edge.id}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={edge.color}
                        strokeWidth={1.8}
                        strokeOpacity={0.65}
                        strokeDasharray={edge.dashed ? '5,4' : undefined}
                      />
                      <rect
                        x={mx - 48}
                        y={my - 10}
                        width={96}
                        height={20}
                        rx={3}
                        fill="var(--pt-surface)"
                        stroke={edge.color}
                        strokeOpacity={0.5}
                      />
                      <text
                        x={mx}
                        y={my + 4}
                        textAnchor="middle"
                        fontSize={10}
                        fill="var(--pt-text)"
                      >
                        {edge.label.length > 16
                          ? `${edge.label.slice(0, 15)}…`
                          : edge.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {graph.nodes.map((node) => {
                const isSelected = selectedNodeKey === node.key;
                return (
                  <div
                    key={node.key}
                    data-graph-node="true"
                    onClick={() => setSelectedNodeKey(node.key)}
                    onDoubleClick={() => setFocusKey(node.key)}
                    className={`absolute flex cursor-pointer flex-col justify-between rounded-[4px] border p-2.5 shadow-lg ${
                      isAnimated
                        ? 'transition-all duration-200 ease-out'
                        : ''
                    }`}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: node.width,
                      height: node.height,
                      backgroundColor: 'var(--pt-surface)',
                      borderColor:
                        isSelected || node.isFocus
                          ? 'var(--pt-accent)'
                          : 'var(--pt-border)',
                      boxShadow: node.isFocus
                        ? '0 0 0 2px var(--pt-accent-soft)'
                        : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 truncate rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: `${node.accentColor}22`,
                          color: node.accentColor,
                        }}
                      >
                        {node.nodeType === 'MEDIA' && (
                          <Film className="h-2.5 w-2.5" />
                        )}
                        {node.nodeType === 'CHARACTER' && (
                          <Users className="h-2.5 w-2.5" />
                        )}
                        {node.nodeType === 'LOCATION' && (
                          <MapPin className="h-2.5 w-2.5" />
                        )}
                        <span className="truncate">{node.badgeText}</span>
                      </span>

                      {node.hasCollapsibleChildren && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCollapseAnchor(node.key);
                          }}
                          className="inline-flex items-center gap-0.5 rounded-[3px] border px-1 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--pt-bg)',
                            borderColor: 'var(--pt-border)',
                            color: 'var(--pt-accent)',
                          }}
                          title={
                            node.isCollapsed
                              ? t('relationMap.expandBranch')
                              : t('relationMap.collapseBranch')
                          }
                        >
                          {node.isCollapsed ? (
                            <>
                              <ChevronRight className="h-3 w-3" />+
                              {node.hiddenChildrenCount}
                            </>
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div
                        className="truncate text-xs font-bold"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {node.title}
                      </div>
                      <div
                        className="truncate text-[10px]"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {node.subtitle}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div
            className="absolute right-4 bottom-4 flex items-center gap-1 rounded-[4px] border p-1 shadow-lg"
            style={{
              backgroundColor: 'var(--pt-surface)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.35, z - 0.15))}
              className="rounded-[3px] p-1.5 hover:bg-white/5"
              style={{ color: 'var(--pt-text)' }}
              title={t('relationMap.zoomOut')}
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span
              className="font-mono-tech px-1.5 text-[11px]"
              style={{ color: 'var(--pt-muted)' }}
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, z + 0.15))}
              className="rounded-[3px] p-1.5 hover:bg-white/5"
              style={{ color: 'var(--pt-text)' }}
              title={t('relationMap.zoomIn')}
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="rounded-[3px] p-1.5 hover:bg-white/5"
              style={{ color: 'var(--pt-text)' }}
              title={t('relationMap.resetView')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {selectedNode && (
          <div
            className="flex w-72 shrink-0 flex-col justify-between border-l p-4"
            style={{
              backgroundColor: 'var(--pt-surface)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <div className="space-y-3">
              <div
                className="inline-block rounded-[3px] px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: `${selectedNode.accentColor}22`,
                  color: selectedNode.accentColor,
                }}
              >
                {selectedNode.badgeText}
              </div>
              <h3
                className="text-sm font-bold"
                style={{ color: 'var(--pt-text)' }}
              >
                {selectedNode.title}
              </h3>
              <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
                {selectedNode.subtitle}
              </p>

              <div className="space-y-1.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFocusKey(selectedNode.key)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                >
                  <Focus className="h-3.5 w-3.5" />
                  {t('relationMap.focusNodeBtn')}
                </button>

                {selectedNode.nodeType === 'MEDIA' && (
                  <button
                    type="button"
                    onClick={() => openItemDetail(selectedNode.entityId)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-accent)',
                      color: 'var(--pt-accent-text)',
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {t('relationMap.openCardBtn')}
                  </button>
                )}

                {selectedNode.nodeType === 'CHARACTER' && (
                  <button
                    type="button"
                    onClick={() => setActiveRoute('characters')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-accent)',
                      color: 'var(--pt-accent-text)',
                    }}
                  >
                    <Users className="h-3.5 w-3.5" />
                    {t('relationMap.openCharactersBtn')}
                  </button>
                )}

                {selectedNode.nodeType === 'LOCATION' && (
                  <button
                    type="button"
                    onClick={() => setActiveRoute('locations')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-accent)',
                      color: 'var(--pt-accent-text)',
                    }}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {t('relationMap.openLocationsBtn')}
                  </button>
                )}
              </div>
            </div>

            <div
              className="border-t pt-3 text-[11px]"
              style={{
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {t('relationMap.doubleClickHint')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
