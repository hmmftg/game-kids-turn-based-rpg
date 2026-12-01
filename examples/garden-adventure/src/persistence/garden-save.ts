import type { AnchorId } from 'waypoint-rpg-core';
import {
  applyGameplayGrant,
  createGameplayState,
  decodeGameplayState,
  encodeGameplayState,
  type CompiledGameplay,
  type GameplayState,
} from 'waypoint-rpg-gameplay';
import {
  decodeNarrativeState,
  getFact,
  compileNarrative,
  type CompiledNarrative,
  type NarrativeState,
} from 'waypoint-rpg-narrative';
import { resolveChapterOneOutcome } from '../game/chapter-outcome.js';
import { createOptionalNarrative, decodeOptionalNarrative } from '../game/optional-quests.js';
import { gardenGraphs, type GardenMapId } from '../world/world.js';
import { gardenShrineNarrativeDefinition } from '../content/shrine-story.js';

export const GARDEN_SAVE_KEY = 'waypoint-rpg:garden-adventure:save';

export interface GardenStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface GardenSaveSnapshot {
  readonly mapId: GardenMapId;
  readonly anchorId: AnchorId;
  readonly narrative: NarrativeState;
  readonly shrineNarrative: NarrativeState | null;
  readonly optionalNarrative: NarrativeState;
  readonly gameplay: GameplayState;
}

export type GardenSaveInspection =
  | { readonly status: 'empty' }
  | {
      readonly status: 'ready';
      readonly snapshot: GardenSaveSnapshot;
      readonly migratedFrom?: 1 | 2 | 3;
    }
  | { readonly status: 'corrupt' | 'incompatible' | 'unsupported' | 'unavailable' };

type LegacyGardenSaveInspection =
  | Exclude<GardenSaveInspection, { readonly status: 'ready' }>
  | {
      readonly status: 'ready';
      readonly snapshot: Omit<GardenSaveSnapshot, 'optionalNarrative'>;
      readonly migratedFrom?: 1 | 2;
    };

interface GardenSaveEnvelopeV1 {
  readonly schemaVersion: 1;
  readonly gameId: 'garden-adventure';
  readonly contentVersion: string;
  readonly mapId: GardenMapId;
  readonly anchorId: string;
  readonly narrative: unknown;
}

interface GardenSaveEnvelopeV3 {
  readonly schemaVersion: 3;
  readonly gameId: 'garden-adventure';
  readonly contentVersion: string;
  readonly playthroughId: string;
  readonly mapId: GardenMapId;
  readonly anchorId: string;
  readonly chapterNarratives: {
    readonly 'chapter-garden-awakening': NarrativeState;
    readonly 'chapter-forgotten-shrine': NarrativeState | null;
  };
  readonly gameplay: string;
}

interface GardenSaveEnvelopeV4 extends Omit<GardenSaveEnvelopeV3, 'schemaVersion'> {
  readonly schemaVersion: 4;
  readonly optionalNarrative: NarrativeState;
}

const v1Keys = [
  'anchorId',
  'contentVersion',
  'gameId',
  'mapId',
  'narrative',
  'schemaVersion',
].sort();
const v2Keys = [
  'anchorId',
  'contentVersion',
  'gameId',
  'gameplay',
  'mapId',
  'narrative',
  'playthroughId',
  'schemaVersion',
].sort();
const v3Keys = [
  'anchorId',
  'chapterNarratives',
  'contentVersion',
  'gameId',
  'gameplay',
  'mapId',
  'playthroughId',
  'schemaVersion',
].sort();
const v4Keys = [...v3Keys, 'optionalNarrative'].sort();
const compiledShrineNarrative = compileNarrative(gardenShrineNarrativeDefinition);

export function encodeGardenSave(
  snapshot: GardenSaveSnapshot,
  compiledNarrative: CompiledNarrative,
  compiledGameplay: CompiledGameplay,
): string {
  const narrative = decodeNarrativeState(compiledNarrative, snapshot.narrative);
  if (!narrative.ok) throw new TypeError(narrative.message);
  const gameplay = decodeGameplayState(compiledGameplay, snapshot.gameplay);
  if (!gameplay.ok) throw new TypeError(gameplay.reason.message);
  if (!isMapAnchor(snapshot.mapId, snapshot.anchorId))
    throw new TypeError('Garden save map and anchor do not match.');
  if (narrative.state.playthroughId !== gameplay.state.playthroughId)
    throw new TypeError('Garden save packages must share one playthrough identity.');
  if (!isConsistent(snapshot.mapId, narrative.state, gameplay.state))
    throw new TypeError('Garden save has inconsistent story and gameplay consequences.');
  const shrineNarrative = snapshot.shrineNarrative
    ? decodeNarrativeState(compiledShrineNarrative, snapshot.shrineNarrative)
    : null;
  if (shrineNarrative && !shrineNarrative.ok) throw new TypeError(shrineNarrative.message);
  if (
    shrineNarrative?.ok &&
    (shrineNarrative.state.playthroughId !== gameplay.state.playthroughId ||
      !resolveChapterOneOutcome(narrative.state, gameplay.state) ||
      !isShrineConsistent(shrineNarrative.state, gameplay.state))
  )
    throw new TypeError('Garden save has inconsistent shrine progression.');
  if (
    !isShrineLocationConsistent(
      snapshot.mapId,
      narrative.state,
      shrineNarrative?.ok ? shrineNarrative.state : null,
      gameplay.state,
    )
  )
    throw new TypeError('Garden save has an unavailable or inconsistent chapter unlock.');

  const optionalNarrative = decodeOptionalNarrative(snapshot.optionalNarrative, {
    narrative: narrative.state,
    shrineNarrative: shrineNarrative?.ok ? shrineNarrative.state : null,
    gameplay: gameplay.state,
  });
  if (!optionalNarrative) throw new TypeError('Garden save has inconsistent optional quest progress.');
  const envelope: GardenSaveEnvelopeV4 = {
    schemaVersion: 4,
    gameId: 'garden-adventure',
    contentVersion: '4.0.0',
    playthroughId: narrative.state.playthroughId,
    mapId: snapshot.mapId,
    anchorId: snapshot.anchorId,
    chapterNarratives: {
      'chapter-garden-awakening': narrative.state,
      'chapter-forgotten-shrine': shrineNarrative?.ok ? shrineNarrative.state : null,
    },
    optionalNarrative,
    gameplay: encodeGameplayState(compiledGameplay, gameplay.state),
  };
  return JSON.stringify(envelope);
}

export function decodeGardenSave(
  raw: string,
  compiledNarrative: CompiledNarrative,
  compiledGameplay: CompiledGameplay,
): GardenSaveInspection {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'corrupt' };
  }
  if (!isRecord(parsed)) return { status: 'corrupt' };
  if (parsed.schemaVersion === 4) {
    if (Object.keys(parsed).sort().join('\0') !== v4Keys.join('\0'))
      return { status: 'corrupt' };
    const { optionalNarrative, ...rest } = parsed;
    const legacy = decodeLegacyGardenSave(
      JSON.stringify({ ...rest, schemaVersion: 3 }),
      compiledNarrative,
      compiledGameplay,
    );
    if (legacy.status !== 'ready') return legacy;
    const optional = decodeOptionalNarrative(optionalNarrative, legacy.snapshot);
    if (!optional) return { status: 'corrupt' };
    return { status: 'ready', snapshot: { ...legacy.snapshot, optionalNarrative: optional } };
  }
  const legacy = decodeLegacyGardenSave(raw, compiledNarrative, compiledGameplay);
  if (legacy.status !== 'ready') return legacy;
  return {
    status: 'ready',
    migratedFrom: legacy.migratedFrom ?? 3,
    snapshot: {
      ...legacy.snapshot,
      optionalNarrative: createOptionalNarrative(legacy.snapshot.gameplay.playthroughId),
    },
  };
}

function decodeLegacyGardenSave(
  raw: string,
  compiledNarrative: CompiledNarrative,
  compiledGameplay: CompiledGameplay,
): LegacyGardenSaveInspection {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'corrupt' };
  }
  if (!isRecord(parsed)) return { status: 'corrupt' };
  if (!Number.isSafeInteger(parsed.schemaVersion)) return { status: 'corrupt' };
  if (parsed.schemaVersion === 1)
    return decodeV1(parsed as unknown as GardenSaveEnvelopeV1, compiledNarrative, compiledGameplay);
  if (parsed.schemaVersion === 2) return decodeV2(parsed, compiledNarrative, compiledGameplay);
  if (parsed.schemaVersion !== 3) return { status: 'unsupported' };
  if (
    Object.keys(parsed).sort().join('\0') !== v3Keys.join('\0') ||
    parsed.gameId !== 'garden-adventure' ||
    typeof parsed.contentVersion !== 'string' ||
    typeof parsed.playthroughId !== 'string' ||
    !isMapId(parsed.mapId) ||
    typeof parsed.anchorId !== 'string' ||
    typeof parsed.gameplay !== 'string' ||
    !isRecord(parsed.chapterNarratives) ||
    Object.keys(parsed.chapterNarratives).sort().join('\0') !==
      ['chapter-forgotten-shrine', 'chapter-garden-awakening'].join('\0')
  ) {
    return { status: 'corrupt' };
  }

  const mapId = parsed.mapId;
  if (!isMapAnchor(mapId, parsed.anchorId)) return { status: 'corrupt' };
  const chapterNarratives = parsed.chapterNarratives as GardenSaveEnvelopeV3['chapterNarratives'];
  const narrative = decodeNarrativeState(
    compiledNarrative,
    chapterNarratives['chapter-garden-awakening'],
  );
  if (!narrative.ok) return narrativeFailure(narrative.reason);
  let shrineNarrative: NarrativeState | null = null;
  if (chapterNarratives['chapter-forgotten-shrine'] !== null) {
    const decodedShrine = decodeNarrativeState(
      compiledShrineNarrative,
      chapterNarratives['chapter-forgotten-shrine'],
    );
    if (!decodedShrine.ok) return narrativeFailure(decodedShrine.reason);
    shrineNarrative = decodedShrine.state;
  }

  let gameplayPayload: unknown;
  try {
    gameplayPayload = JSON.parse(parsed.gameplay);
  } catch {
    return { status: 'corrupt' };
  }
  const gameplay = decodeGameplayState(compiledGameplay, gameplayPayload);
  if (!gameplay.ok) {
    if (gameplay.reason.code === 'incompatible-definition') return { status: 'incompatible' };
    if (gameplay.reason.code === 'unsupported-schema') return { status: 'unsupported' };
    return { status: 'corrupt' };
  }
  if (
    parsed.playthroughId !== narrative.state.playthroughId ||
    parsed.playthroughId !== gameplay.state.playthroughId ||
    (shrineNarrative !== null && shrineNarrative.playthroughId !== gameplay.state.playthroughId) ||
    !isConsistent(mapId, narrative.state, gameplay.state) ||
    !isShrineLocationConsistent(mapId, narrative.state, shrineNarrative, gameplay.state) ||
    (shrineNarrative !== null && !isShrineConsistent(shrineNarrative, gameplay.state))
  )
    return { status: 'corrupt' };

  return {
    status: 'ready',
    snapshot: {
      mapId,
      anchorId: parsed.anchorId as AnchorId,
      narrative: narrative.state,
      shrineNarrative,
      gameplay: gameplay.state,
    },
  };
}

function decodeV2(
  input: Record<string, unknown>,
  compiledNarrative: CompiledNarrative,
  compiledGameplay: CompiledGameplay,
): LegacyGardenSaveInspection {
  if (
    Object.keys(input).sort().join('\0') !== v2Keys.join('\0') ||
    input.gameId !== 'garden-adventure' ||
    typeof input.contentVersion !== 'string' ||
    typeof input.playthroughId !== 'string' ||
    !isMapId(input.mapId) ||
    typeof input.anchorId !== 'string' ||
    typeof input.gameplay !== 'string'
  )
    return { status: 'corrupt' };
  if (input.mapId === 'forgotten-shrine') return { status: 'corrupt' };
  if (!isMapAnchor(input.mapId, input.anchorId)) return { status: 'corrupt' };
  const narrative = decodeNarrativeState(compiledNarrative, input.narrative);
  if (!narrative.ok) return narrativeFailure(narrative.reason);
  const gameplay = decodeGameplayPayload(compiledGameplay, input.gameplay);
  if (!gameplay.ok) return gameplay.failure;
  if (
    input.playthroughId !== narrative.state.playthroughId ||
    input.playthroughId !== gameplay.state.playthroughId ||
    !isConsistent(input.mapId, narrative.state, gameplay.state)
  )
    return { status: 'corrupt' };
  return {
    status: 'ready',
    migratedFrom: 2,
    snapshot: {
      mapId: input.mapId,
      anchorId: input.anchorId as AnchorId,
      narrative: narrative.state,
      shrineNarrative: null,
      gameplay: gameplay.state,
    },
  };
}

function decodeGameplayPayload(compiled: CompiledGameplay, value: string) {
  let payload: unknown;
  try {
    payload = JSON.parse(value);
  } catch {
    return { ok: false as const, failure: { status: 'corrupt' as const } };
  }
  const result = decodeGameplayState(compiled, payload);
  if (result.ok) return { ok: true as const, state: result.state };
  if (result.reason.code === 'incompatible-definition')
    return { ok: false as const, failure: { status: 'incompatible' as const } };
  if (result.reason.code === 'unsupported-schema')
    return { ok: false as const, failure: { status: 'unsupported' as const } };
  return { ok: false as const, failure: { status: 'corrupt' as const } };
}

export function inspectGardenSave(
  storage: GardenStorage,
  compiledNarrative: CompiledNarrative,
  compiledGameplay: CompiledGameplay,
): GardenSaveInspection {
  let raw: string | null;
  try {
    raw = storage.getItem(GARDEN_SAVE_KEY);
  } catch {
    return { status: 'unavailable' };
  }
  return raw === null
    ? { status: 'empty' }
    : decodeGardenSave(raw, compiledNarrative, compiledGameplay);
}

export function writeGardenSave(
  storage: GardenStorage,
  snapshot: GardenSaveSnapshot,
  compiledNarrative: CompiledNarrative,
  compiledGameplay: CompiledGameplay,
): void {
  storage.setItem(GARDEN_SAVE_KEY, encodeGardenSave(snapshot, compiledNarrative, compiledGameplay));
}

export function removeGardenSave(storage: GardenStorage): void {
  storage.removeItem(GARDEN_SAVE_KEY);
}

function decodeV1(
  parsed: GardenSaveEnvelopeV1,
  compiledNarrative: CompiledNarrative,
  compiledGameplay: CompiledGameplay,
): LegacyGardenSaveInspection {
  if (
    Object.keys(parsed).sort().join('\0') !== v1Keys.join('\0') ||
    parsed.gameId !== 'garden-adventure' ||
    typeof parsed.contentVersion !== 'string' ||
    !isMapId(parsed.mapId) ||
    typeof parsed.anchorId !== 'string'
  )
    return { status: 'corrupt' };
  if (parsed.mapId === 'forgotten-shrine') return { status: 'corrupt' };
  if (!isMapAnchor(parsed.mapId, parsed.anchorId)) return { status: 'corrupt' };
  const narrative = decodeNarrativeState(compiledNarrative, parsed.narrative);
  if (!narrative.ok) return narrativeFailure(narrative.reason);

  let gameplay = createGameplayState(compiledGameplay, narrative.state.playthroughId);
  const seedFound = getFact(narrative.state, 'seed-found') === true;
  const treeGrown = getFact(narrative.state, 'tree-grown') === true;
  const lanternLit = getFact(narrative.state, 'lantern-lit') === true;
  if (seedFound && !treeGrown && !lanternLit) {
    const migrated = grantMigration(compiledGameplay, gameplay, 'legacy-special-seed', {
      items: [{ itemId: 'special-seed', quantity: 1 }],
    });
    if (!migrated) return { status: 'corrupt' };
    gameplay = migrated;
  }
  if (treeGrown || lanternLit) {
    const consequence = treeGrown ? 'legacy-gardener-ending' : 'legacy-lantern-ending';
    const migrated = grantMigration(compiledGameplay, gameplay, consequence, {
      experience: [{ characterId: 'garden-hero', amount: 24 }],
      items: [
        { itemId: 'garden-reward', quantity: 1 },
        { itemId: 'lantern-charm', quantity: 1 },
      ],
      equipment: [{ characterId: 'garden-hero', itemId: 'lantern-charm', slotId: 'charm' }],
    });
    if (!migrated) return { status: 'corrupt' };
    gameplay = migrated;
  }

  if (!isConsistent(parsed.mapId, narrative.state, gameplay)) return { status: 'corrupt' };

  return {
    status: 'ready',
    migratedFrom: 1,
    snapshot: {
      mapId: parsed.mapId,
      anchorId: parsed.anchorId as AnchorId,
      narrative: narrative.state,
      shrineNarrative: null,
      gameplay,
    },
  };
}

function grantMigration(
  compiled: CompiledGameplay,
  state: GameplayState,
  rewardId: string,
  reward: {
    readonly experience?: readonly { readonly characterId: string; readonly amount: number }[];
    readonly items?: readonly { readonly itemId: string; readonly quantity: number }[];
    readonly equipment?: readonly {
      readonly characterId: string;
      readonly itemId: string;
      readonly slotId: string;
    }[];
  },
): GameplayState | null {
  const result = applyGameplayGrant(compiled, state, {
    playthroughId: state.playthroughId,
    expectedRevision: state.revision,
    rewardId,
    ...reward,
  });
  return result.accepted ? result.state : null;
}

function isConsistent(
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

function isShrineLocationConsistent(
  mapId: GardenMapId,
  chapterOne: NarrativeState,
  shrineNarrative: NarrativeState | null,
  gameplay: GameplayState,
): boolean {
  if (mapId === 'forgotten-shrine' && shrineNarrative === null) return false;
  if (shrineNarrative !== null && !resolveChapterOneOutcome(chapterOne, gameplay)) return false;
  return shrineNarrative !== null || !gameplay.appliedRewardIds.includes('shrine-restoration');
}

function isShrineConsistent(narrative: NarrativeState, gameplay: GameplayState): boolean {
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


function narrativeFailure(reason: string): GardenSaveInspection {
  if (reason === 'incompatible-definition' || reason === 'story-mismatch')
    return { status: 'incompatible' };
  if (reason === 'unsupported-schema') return { status: 'unsupported' };
  return { status: 'corrupt' };
}

function isMapId(value: unknown): value is GardenMapId {
  return value === 'village' || value === 'garden' || value === 'forgotten-shrine';
}

function isMapAnchor(mapId: GardenMapId, anchorId: string): boolean {
  return gardenGraphs[mapId].anchors.some((anchor) => anchor.id === anchorId);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
