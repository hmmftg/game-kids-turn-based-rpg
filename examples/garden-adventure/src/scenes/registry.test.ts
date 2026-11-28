import { describe, expect, it } from 'vitest';
import { gardenGraphs, gardenMaps } from '../world/world.js';
import { gardenSceneRegistry, sceneForMap } from './registry.js';

describe('Garden scene registry', () => {
  it('registers a navigable orthographic scene for every Garden map', () => {
    for (const [mapId, definition] of Object.entries(gardenSceneRegistry)) {
      expect(definition.map.id).toBe(gardenMaps[mapId as keyof typeof gardenMaps].id);
      expect(definition.graph).toBe(gardenGraphs[mapId as keyof typeof gardenGraphs]);
      expect(definition.camera).toBe('orthographic');
      expect(definition.graph.anchors.length).toBeGreaterThan(0);
    }
  });

  it('resolves the Forgotten Shrine map, graph, and arrival anchor together', () => {
    const shrine = sceneForMap('forgotten-shrine');

    expect(shrine.map.id).toBe(gardenMaps['forgotten-shrine'].id);
    expect(shrine.graph).toBe(gardenGraphs['forgotten-shrine']);
    expect(shrine.graph.anchors.some((anchor) => String(anchor.id) === 'shrine-entry')).toBe(true);
  });
});
