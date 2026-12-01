import type { GameplayState } from 'waypoint-rpg-gameplay';
import { getFact, type NarrativeState } from 'waypoint-rpg-narrative';
import type { GardenMapId } from '../world/world.js';
import { resolveChapterOneOutcome } from './chapter-outcome.js';

export function isConsistent(
  mapId: GardenMapId,
  narrative: NarrativeState,
  gameplay: GameplayState,
): boolean {
  const activeEncounter = gameplay.encounter?.outcome === null;
  if (activeEncounter && (mapId !== 'garden' || getFact(narrative, 'story-path') !== 'lantern'))
    return false;
  if (getFact(narrative, 'tree-grown') === true) {
    if (
      gameplay.inventory['special-seed'] !== undefined ||
      !gameplay.appliedRewardIds.some((id) =>
        ['garden-restoration', 'legacy-gardener-ending'].includes(id),
      ) ||
      gameplay.inventory['garden-reward'] !== 1 ||
      gameplay.inventory['lantern-charm'] !== 1
    )
      return false;
  }
  if (getFact(narrative, 'lantern-lit') === true) {
    const victory = gameplay.outcomeMarkers.find(
      (marker) => marker.consequenceId === 'guardian-victory' && marker.outcome === 'victory',
    );
    const migratedLegacyEnding = gameplay.appliedRewardIds.includes('legacy-lantern-ending');
    if (
      (!migratedLegacyEnding &&
        (!victory ||
          !gameplay.appliedRewardIds.includes(
            `encounter:${victory.encounterInstanceId}:victory`,
          ))) ||
      gameplay.inventory['garden-reward'] !== 1 ||
      gameplay.inventory['lantern-charm'] !== 1
    )
      return false;
  }
  if (narrative.endingId === 'ending-garden' && getFact(narrative, 'tree-grown') !== true)
    return false;
  if (narrative.endingId === 'ending-lantern' && getFact(narrative, 'lantern-lit') !== true)
    return false;
  if (
    gameplay.appliedRewardIds.includes('shrine-restoration') &&
    getFact(narrative, 'tree-grown') !== true &&
    getFact(narrative, 'lantern-lit') !== true
  )
    return false;
  return true;
}

export function isShrineLocationConsistent(
  mapId: GardenMapId,
  chapterOne: NarrativeState,
  shrineNarrative: NarrativeState | null,
  gameplay: GameplayState,
): boolean {
  if (mapId === 'forgotten-shrine' && shrineNarrative === null) return false;
  if (shrineNarrative !== null && !resolveChapterOneOutcome(chapterOne, gameplay)) return false;
  return shrineNarrative !== null || !gameplay.appliedRewardIds.includes('shrine-restoration');
}

export function isShrineConsistent(narrative: NarrativeState, gameplay: GameplayState): boolean {
  const restored = getFact(narrative, 'spring-restored') === true;
  const hasReward = gameplay.appliedRewardIds.includes('shrine-restoration');
  const questStatus = narrative.quests['forgotten-spring-quest'];
  const hasAllClues = ['water', 'light', 'growth'].every(
    (clue) => getFact(narrative, `${clue}-clue-found`) === true,
  );
  if (
    getFact(narrative, 'shrine-journey-started') !== true ||
    (!restored && questStatus !== 'active') ||
    (restored && questStatus !== 'completed') ||
    (restored && !hasAllClues)
  )
    return false;
  const experience = gameplay.characterProgress['garden-hero']?.experience ?? 0;
  if (restored !== hasReward || (restored && experience < 36)) return false;
  if (restored !== (narrative.endingId === 'ending-spring-restored')) return false;
  if (!restored && narrative.endingId !== null) return false;
  if (restored && narrative.quests['forgotten-spring-quest'] !== 'completed') return false;
  return true;
}
