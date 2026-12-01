import type { GraphSource, WorldMap } from 'waypoint-rpg-core';
import { gardenGraphs, gardenMaps, type GardenMapId } from '../world/world.js';

export interface GardenSceneDefinition {
  readonly map: WorldMap;
  readonly graph: GraphSource;
  readonly camera: 'orthographic';
}

/** Stable scene object names used by catalog facts and rendered-consequence probes. */
export const GARDEN_SCENE_OBJECT_IDS = Object.freeze({
  grownTree: 'garden-grown-tree',
  litLantern: 'lantern-warm-light',
  restoredSpring: 'shrine-water-channel',
  secondaryIrrigation: 'garden-secondary-irrigation',
} as const);

export const gardenSceneRegistry: Readonly<Record<GardenMapId, GardenSceneDefinition>> = {
  village: { map: gardenMaps.village, graph: gardenGraphs.village, camera: 'orthographic' },
  garden: { map: gardenMaps.garden, graph: gardenGraphs.garden, camera: 'orthographic' },
  'forgotten-shrine': {
    map: gardenMaps['forgotten-shrine'],
    graph: gardenGraphs['forgotten-shrine'],
    camera: 'orthographic',
  },
};

export function sceneForMap(mapId: GardenMapId): GardenSceneDefinition {
  return gardenSceneRegistry[mapId];
}
