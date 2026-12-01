import type { GameplayState } from 'waypoint-rpg-gameplay';
import { getFact, type NarrativeState } from 'waypoint-rpg-narrative';

export type ChapterOneOutcome = 'ending-garden' | 'ending-lantern';

/** A historical completion may lack a terminal cursor; never rewrite it or replay a grant. */
export function resolveChapterOneOutcome(
  narrative: NarrativeState,
  gameplay: GameplayState,
): ChapterOneOutcome | null {
  if (narrative.playthroughId !== gameplay.playthroughId) return null;
  const tree = getFact(narrative, 'tree-grown') === true;
  const lantern = getFact(narrative, 'lantern-lit') === true;
  if (tree === lantern) return null;
  const path = getFact(narrative, 'story-path');
  const outcome = getFact(narrative, 'garden-outcome');
  if (tree) {
    if (
      path !== 'gardener' ||
      outcome !== 'tree' ||
      narrative.quests['gardener-quest'] !== 'completed' ||
      !gameplay.appliedRewardIds.some((id) =>
        ['garden-restoration', 'legacy-gardener-ending'].includes(id),
      )
    )
      return null;
    if (narrative.endingId === 'ending-garden') return 'ending-garden';
    if (
      narrative.endingId === null &&
      narrative.appliedTriggerIds.includes('plant-garden-seed') &&
      gameplay.appliedRewardIds.includes('legacy-gardener-ending')
    )
      return 'ending-garden';
    return null;
  }
  if (
    path !== 'lantern' ||
    !['guardian', 'lantern'].includes(String(outcome)) ||
    narrative.quests['lantern-quest'] !== 'completed'
  )
    return null;
  const legacy = gameplay.appliedRewardIds.includes('legacy-lantern-ending');
  const victory = gameplay.outcomeMarkers.some(
    (marker) =>
      marker.consequenceId === 'guardian-victory' &&
      marker.outcome === 'victory' &&
      gameplay.appliedRewardIds.includes('encounter:' + marker.encounterInstanceId + ':victory'),
  );
  if (!legacy && !victory) return null;
  if (narrative.endingId === 'ending-lantern') return 'ending-lantern';
  if (
    narrative.endingId === null &&
    legacy &&
    narrative.appliedTriggerIds.includes('light-ancient-lantern')
  )
    return 'ending-lantern';
  return null;
}
