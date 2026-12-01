import type {
  Anchor,
  AnchorId,
  AreaId,
  Edge,
  GraphSource,
  LandmarkId,
  MapId,
  MapTransition,
  NpcId,
  TransitionId,
  WorldMap,
} from 'waypoint-rpg-core';

export type GardenMapId = 'village' | 'garden' | 'forgotten-shrine';

export type GardenTargetId =
  | 'fountain'
  | 'market'
  | 'seed-basket'
  | 'gardener'
  | 'traveler'
  | 'garden-gate'
  | 'planting-bed'
  | 'clue-stone'
  | 'guardian'
  | 'ancient-lantern'
  | 'recap-bench'
  | 'village-gate'
  | 'shrine-gate'
  | 'shrine-return-gate'
  | 'shrine-keeper'
  | 'water-inscription'
  | 'light-inscription'
  | 'growth-inscription'
  | 'spring-mechanism'
  | 'keepsake-marker'
  | 'garden-water-channel'
  | 'shrine-water-outlet'
  | 'shrine-history-inscription'
  | 'shrine-carved-gate'
  | 'shrine-carved-bowl';

export type GardenTargetKind =
  | 'fountain'
  | 'market'
  | 'basket'
  | 'gardener'
  | 'traveler'
  | 'gate'
  | 'bed'
  | 'stone'
  | 'guardian'
  | 'lantern'
  | 'bench'
  | 'shrine-keeper'
  | 'inscription'
  | 'mechanism'
  | 'optional-landmark';

export interface GardenTarget {
  readonly id: GardenTargetId;
  readonly mapId: GardenMapId;
  readonly anchorId: AnchorId;
  readonly kind: GardenTargetKind;
  readonly position: readonly [number, number, number];
}

export type GardenAnchor = Anchor & { readonly targetId?: GardenTargetId };

const mapId = (id: GardenMapId): MapId =>
  (id === 'village'
    ? 'map-village'
    : id === 'garden'
      ? 'map-garden'
      : 'map-forgotten-shrine') as MapId;
const anchorId = (id: string): AnchorId => id as AnchorId;

function anchor(
  id: string,
  map: GardenMapId,
  x: number,
  z: number,
  targetId?: GardenTargetId,
): GardenAnchor {
  const npcId: NpcId | null =
    targetId === 'gardener'
      ? ('npc-gardener' as NpcId)
      : targetId === 'traveler'
        ? ('npc-traveler' as NpcId)
        : null;

  return {
    id: anchorId(id),
    x,
    z,
    walkable: true,
    areaId: `${map}-area` as AreaId,
    mapId: mapId(map),
    npcId,
    landmarkId: targetId ? (targetId as LandmarkId) : null,
    ...(targetId === 'garden-gate'
      ? { transitionId: 'transition-to-garden' as TransitionId }
      : targetId === 'village-gate'
        ? { transitionId: 'transition-to-village' as TransitionId }
        : targetId === 'shrine-return-gate'
          ? { transitionId: 'transition-to-garden-from-shrine' as TransitionId }
          : {}),
    ...(targetId ? { targetId } : {}),
  };
}

export const gardenMaps: Readonly<Record<GardenMapId, WorldMap>> = {
  village: {
    id: mapId('village'),
    bounds: { minX: -8, maxX: 8, minZ: -7, maxZ: 7 },
    spawnAnchorId: anchorId('village-square'),
    cameraZoom: 1,
  },
  garden: {
    id: mapId('garden'),
    bounds: { minX: -8, maxX: 8, minZ: -7, maxZ: 7 },
    spawnAnchorId: anchorId('garden-village-gate'),
    cameraZoom: 1,
  },
  'forgotten-shrine': {
    id: mapId('forgotten-shrine'),
    bounds: { minX: -8, maxX: 8, minZ: -7, maxZ: 7 },
    spawnAnchorId: anchorId('shrine-entry'),
    cameraZoom: 1,
  },
};

const villageAnchors: readonly GardenAnchor[] = [
  anchor('village-square', 'village', 0, 2),
  anchor('village-fountain', 'village', -4, 0, 'fountain'),
  anchor('village-market', 'village', 3, 0, 'market'),
  anchor('village-basket', 'village', 4, -3, 'seed-basket'),
  anchor('village-gardener', 'village', -2, -4, 'gardener'),
  anchor('village-traveler', 'village', 2, -4, 'traveler'),
  anchor('village-garden-gate', 'village', 0, 5, 'garden-gate'),
];

const gardenAnchors: readonly GardenAnchor[] = [
  anchor('garden-village-gate', 'garden', 0, 5, 'village-gate'),
  anchor('garden-bed', 'garden', -4, 0, 'planting-bed'),
  anchor('garden-clue', 'garden', 3, -1, 'clue-stone'),
  anchor('garden-guardian', 'garden', 0, -3, 'guardian'),
  anchor('garden-lantern', 'garden', 4, 2, 'ancient-lantern'),
  anchor('garden-bench', 'garden', 0, -4, 'recap-bench'),
  anchor('garden-shrine-gate', 'garden', 6.5, -1.5, 'shrine-gate'),
  anchor('garden-keepsake', 'garden', -5, 1.6, 'keepsake-marker'),
  anchor('garden-secondary-channel', 'garden', 2, 3.3, 'garden-water-channel'),
];

const shrineAnchors: readonly GardenAnchor[] = [
  anchor('shrine-entry', 'forgotten-shrine', 0, 5, 'shrine-return-gate'),
  anchor('shrine-central', 'forgotten-shrine', 0, 2),
  anchor('shrine-keeper', 'forgotten-shrine', 0, 0, 'shrine-keeper'),
  anchor('shrine-water', 'forgotten-shrine', -4, 0, 'water-inscription'),
  anchor('shrine-light', 'forgotten-shrine', 4, 0, 'light-inscription'),
  anchor('shrine-growth', 'forgotten-shrine', 0, -3, 'growth-inscription'),
  anchor('shrine-mechanism', 'forgotten-shrine', 0, -5, 'spring-mechanism'),
  anchor('shrine-outlet', 'forgotten-shrine', -4.8, -3.2, 'shrine-water-outlet'),
  anchor('shrine-history', 'forgotten-shrine', 4.8, -3.2, 'shrine-history-inscription'),
  anchor('shrine-carving-gate', 'forgotten-shrine', -4.3, 2.7, 'shrine-carved-gate'),
  anchor('shrine-carving-bowl', 'forgotten-shrine', 4.3, 2.7, 'shrine-carved-bowl'),
];

const edge = (from: string, to: string): Edge => ({
  from: anchorId(from),
  to: anchorId(to),
});

export const gardenGraphs: Readonly<Record<GardenMapId, GraphSource<GardenAnchor>>> = {
  village: {
    anchors: villageAnchors,
    edges: [
      edge('village-square', 'village-fountain'),
      edge('village-square', 'village-market'),
      edge('village-square', 'village-gardener'),
      edge('village-square', 'village-garden-gate'),
      edge('village-market', 'village-basket'),
      edge('village-market', 'village-traveler'),
      edge('village-gardener', 'village-traveler'),
      edge('village-traveler', 'village-basket'),
      edge('village-basket', 'village-garden-gate'),
    ],
  },
  garden: {
    anchors: gardenAnchors,
    edges: [
      edge('garden-village-gate', 'garden-bed'),
      edge('garden-village-gate', 'garden-clue'),
      edge('garden-clue', 'garden-guardian'),
      edge('garden-guardian', 'garden-lantern'),
      edge('garden-village-gate', 'garden-bench'),
      edge('garden-clue', 'garden-lantern'),
      edge('garden-lantern', 'garden-bench'),
      edge('garden-bed', 'garden-bench'),
      edge('garden-lantern', 'garden-shrine-gate'),
      edge('garden-bed', 'garden-keepsake'),
      edge('garden-village-gate', 'garden-secondary-channel'),
    ],
  },
  'forgotten-shrine': {
    anchors: shrineAnchors,
    edges: [
      edge('shrine-entry', 'shrine-central'),
      edge('shrine-central', 'shrine-keeper'),
      edge('shrine-central', 'shrine-water'),
      edge('shrine-central', 'shrine-light'),
      edge('shrine-central', 'shrine-growth'),
      edge('shrine-growth', 'shrine-mechanism'),
      edge('shrine-mechanism', 'shrine-entry'),
      edge('shrine-water', 'shrine-outlet'),
      edge('shrine-light', 'shrine-history'),
      edge('shrine-water', 'shrine-carving-gate'),
      edge('shrine-light', 'shrine-carving-bowl'),
    ],
  },
};

export const gardenTargets: readonly GardenTarget[] = [
  {
    id: 'fountain',
    mapId: 'village',
    anchorId: anchorId('village-fountain'),
    kind: 'fountain',
    position: [-4, 0, -1],
  },
  {
    id: 'market',
    mapId: 'village',
    anchorId: anchorId('village-market'),
    kind: 'market',
    position: [3, 0, -2],
  },
  {
    id: 'seed-basket',
    mapId: 'village',
    anchorId: anchorId('village-basket'),
    kind: 'basket',
    position: [4.7, 0, -4],
  },
  {
    id: 'gardener',
    mapId: 'village',
    anchorId: anchorId('village-gardener'),
    kind: 'gardener',
    position: [-2.8, 0, -5.2],
  },
  {
    id: 'traveler',
    mapId: 'village',
    anchorId: anchorId('village-traveler'),
    kind: 'traveler',
    position: [2.8, 0, -5.2],
  },
  {
    id: 'garden-gate',
    mapId: 'village',
    anchorId: anchorId('village-garden-gate'),
    kind: 'gate',
    position: [0, 0, 6.4],
  },
  {
    id: 'village-gate',
    mapId: 'garden',
    anchorId: anchorId('garden-village-gate'),
    kind: 'gate',
    position: [0, 0, 6.4],
  },
  {
    id: 'planting-bed',
    mapId: 'garden',
    anchorId: anchorId('garden-bed'),
    kind: 'bed',
    position: [-4, 0, -1],
  },
  {
    id: 'clue-stone',
    mapId: 'garden',
    anchorId: anchorId('garden-clue'),
    kind: 'stone',
    position: [3, 0, -2],
  },
  {
    id: 'guardian',
    mapId: 'garden',
    anchorId: anchorId('garden-guardian'),
    kind: 'guardian',
    position: [0, 0, -4],
  },
  {
    id: 'ancient-lantern',
    mapId: 'garden',
    anchorId: anchorId('garden-lantern'),
    kind: 'lantern',
    position: [4.5, 0, 3],
  },
  {
    id: 'recap-bench',
    mapId: 'garden',
    anchorId: anchorId('garden-bench'),
    kind: 'bench',
    position: [0, 0, -5.5],
  },
  {
    id: 'shrine-gate',
    mapId: 'garden',
    anchorId: anchorId('garden-shrine-gate'),
    kind: 'gate',
    position: [6.5, 0, -2.2],
  },
  {
    id: 'shrine-return-gate',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-entry'),
    kind: 'gate',
    position: [0, 0, 6.3],
  },
  {
    id: 'shrine-keeper',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-keeper'),
    kind: 'shrine-keeper',
    position: [0, 0, -0.7],
  },
  {
    id: 'water-inscription',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-water'),
    kind: 'inscription',
    position: [-4, 0, -0.8],
  },
  {
    id: 'light-inscription',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-light'),
    kind: 'inscription',
    position: [4, 0, -0.8],
  },
  {
    id: 'growth-inscription',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-growth'),
    kind: 'inscription',
    position: [0, 0, -3.8],
  },
  {
    id: 'spring-mechanism',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-mechanism'),
    kind: 'mechanism',
    position: [0, 0, -5.8],
  },
  {
    id: 'keepsake-marker',
    mapId: 'garden',
    anchorId: anchorId('garden-keepsake'),
    kind: 'optional-landmark',
    position: [-4.9, 0, 2.4],
  },
  {
    id: 'garden-water-channel',
    mapId: 'garden',
    anchorId: anchorId('garden-secondary-channel'),
    kind: 'optional-landmark',
    position: [2.2, 0, 4],
  },
  {
    id: 'shrine-water-outlet',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-outlet'),
    kind: 'optional-landmark',
    position: [-5.3, 0, -3.9],
  },
  {
    id: 'shrine-history-inscription',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-history'),
    kind: 'optional-landmark',
    position: [5.3, 0, -3.9],
  },
  {
    id: 'shrine-carved-gate',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-carving-gate'),
    kind: 'optional-landmark',
    position: [-4.8, 0, 3.6],
  },
  {
    id: 'shrine-carved-bowl',
    mapId: 'forgotten-shrine',
    anchorId: anchorId('shrine-carving-bowl'),
    kind: 'optional-landmark',
    position: [4.8, 0, 3.6],
  },
];

export const mapTransitions: readonly MapTransition[] = [
  {
    id: 'transition-to-garden' as TransitionId,
    fromMap: gardenMaps.village.id,
    fromAnchor: anchorId('village-garden-gate'),
    toMap: gardenMaps.garden.id,
    toAnchor: gardenMaps.garden.spawnAnchorId,
  },
  {
    id: 'transition-to-village' as TransitionId,
    fromMap: gardenMaps.garden.id,
    fromAnchor: gardenMaps.garden.spawnAnchorId,
    toMap: gardenMaps.village.id,
    toAnchor: anchorId('village-garden-gate'),
  },
  {
    id: 'transition-to-garden-from-shrine' as TransitionId,
    fromMap: gardenMaps['forgotten-shrine'].id,
    fromAnchor: anchorId('shrine-entry'),
    toMap: gardenMaps.garden.id,
    toAnchor: anchorId('garden-shrine-gate'),
  },
  {
    id: 'transition-to-shrine' as TransitionId,
    fromMap: gardenMaps.garden.id,
    fromAnchor: anchorId('garden-shrine-gate'),
    toMap: gardenMaps['forgotten-shrine'].id,
    toAnchor: anchorId('shrine-entry'),
  },
];

export function getGardenTarget(id: string): GardenTarget | null {
  return gardenTargets.find((target) => target.id === id) ?? null;
}

export function gardenMapName(id: string): GardenMapId | null {
  if (id === 'map-village') return 'village';
  if (id === 'map-garden') return 'garden';
  if (id === 'map-forgotten-shrine') return 'forgotten-shrine';
  return null;
}
