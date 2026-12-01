import { gardenNarrativeDefinition } from '../story.js';
import { gardenGameplayDefinition } from '../gameplay.js';
import {
  gardenOptionalNarrativeDefinition,
  optionalActions,
  optionalQuestIds,
} from '../optional-story.js';
import { gardenShrineNarrativeDefinition } from '../shrine-story.js';
import {
  GARDEN_MODEL_BINDING_VALIDATION,
  GARDEN_MODEL_BINDINGS,
  gardenModelBudgetPolicy,
  gardenModelRecords,
  type GardenModelInstanceId,
} from '../../models/asset-records.js';
import { gardenEndingTimelineIds } from '../../presentation/ending-cinematic.js';
import { GARDEN_SCENE_OBJECT_IDS } from '../../scenes/registry.js';
import { findPath } from 'waypoint-rpg-core';
import {
  gardenGraphs,
  gardenMaps,
  gardenTargets,
  mapTransitions,
  type GardenMapId,
} from '../../world/world.js';

export interface GardenAdventureChapter {
  readonly id: string;
  readonly mapIds: readonly GardenMapId[];
  readonly unlockRequirements: readonly {
    readonly chapterId: string;
    /** Any one recorded outcome from this chapter unlocks this chapter. */
    readonly outcomeIds: readonly string[];
  }[];
  readonly questChains: readonly {
    readonly id: string;
    readonly alternativeQuestIds: readonly string[];
  }[];
  readonly npcIds: readonly string[];
  readonly dialogueIds: readonly string[];
  readonly inventoryItemIds: readonly string[];
  readonly equipmentSlotIds: readonly string[];
  readonly abilityIds: readonly string[];
  readonly encounterIds: readonly string[];
  readonly cinematicIds: readonly string[];
  readonly conditionalSceneObjects: Readonly<Record<string, string>>;
  readonly assetBindings: Readonly<Record<string, string>>;
}

const narrativesByChapter = {
  'chapter-garden-awakening': gardenNarrativeDefinition,
  'chapter-forgotten-shrine': gardenShrineNarrativeDefinition,
} as const;

/** Game-owned index of implemented content; chapter unlocks derive from outcomes. */
export const gardenAdventureCatalog = Object.freeze({
  schemaVersion: 2,
  gameId: 'garden-of-stories',
  mapConnections: mapTransitions.map((transition) => ({
    id: transition.id,
    fromMap: transition.fromMap,
    toMap: transition.toMap,
  })),
  chapters: [
    {
      id: 'chapter-garden-awakening',
      mapIds: ['village', 'garden'],
      unlockRequirements: [],
      questChains: [
        {
          id: 'choose-how-to-help-the-garden',
          alternativeQuestIds: ['gardener-quest', 'lantern-quest'],
        },
      ],
      npcIds: gardenTargets
        .filter(
          (target) =>
            target.kind === 'gardener' || target.kind === 'traveler' || target.kind === 'guardian',
        )
        .map((target) => target.id),
      dialogueIds: gardenNarrativeDefinition.dialogues.map((dialogue) => dialogue.id),
      inventoryItemIds: gardenGameplayDefinition.items.map((item) => item.id),
      equipmentSlotIds: gardenGameplayDefinition.equipmentSlots.map((slot) => slot.id),
      abilityIds: gardenGameplayDefinition.abilities.map((ability) => ability.id),
      encounterIds: gardenGameplayDefinition.encounters.map((encounter) => encounter.id),
      cinematicIds: gardenEndingTimelineIds,
      conditionalSceneObjects: {
        'tree-grown': GARDEN_SCENE_OBJECT_IDS.grownTree,
        'lantern-lit': GARDEN_SCENE_OBJECT_IDS.litLantern,
      },
      assetBindings: Object.fromEntries(
        Object.entries(GARDEN_MODEL_BINDINGS).map(([instanceId, binding]) => [
          instanceId,
          binding.assetId,
        ]),
      ),
    } satisfies GardenAdventureChapter,
    {
      id: 'chapter-forgotten-shrine',
      mapIds: ['forgotten-shrine'],
      unlockRequirements: [
        {
          chapterId: 'chapter-garden-awakening',
          outcomeIds: ['ending-garden', 'ending-lantern'],
        },
      ],
      questChains: [
        {
          id: 'restore-the-forgotten-spring',
          alternativeQuestIds: ['forgotten-spring-quest'],
        },
      ],
      npcIds: gardenTargets
        .filter((target) => target.mapId === 'forgotten-shrine' && target.kind === 'shrine-keeper')
        .map((target) => target.id),
      dialogueIds: gardenShrineNarrativeDefinition.dialogues.map((dialogue) => dialogue.id),
      inventoryItemIds: [],
      equipmentSlotIds: [],
      abilityIds: [],
      encounterIds: [],
      cinematicIds: gardenEndingTimelineIds.filter((id) => id === 'forgotten-spring-ending'),
      conditionalSceneObjects: {
        'spring-restored': GARDEN_SCENE_OBJECT_IDS.restoredSpring,
      },
      assetBindings: Object.fromEntries(
        Object.entries(GARDEN_MODEL_BINDINGS)
          .filter(([, binding]) => binding.mapIds.includes('forgotten-shrine'))
          .map(([instanceId, binding]) => [instanceId, binding.assetId]),
      ),
    } satisfies GardenAdventureChapter,
  ],
  optionalQuests: optionalQuestIds.map((id) => ({
    id,
    prerequisite: id === 'gardeners-keepsake' ? 'chapter-one' : 'spring-restored',
    targetIds: [
      ...new Set(
        optionalActions.filter((action) => action.questId === id).map((action) => action.targetId),
      ),
    ],
    dialogueIds: optionalActions
      .filter((action) => action.questId === id)
      .map((action) => 'optional-' + action.id),
    conditionalSceneObjects:
      id === 'trail-of-water'
        ? { 'secondary-channel-restored': GARDEN_SCENE_OBJECT_IDS.secondaryIrrigation }
        : {},
  })),
  localization: {
    defaultLocale: 'fa-IR',
    locales: ['fa-IR'],
    contentModule: 'src/content/fa/ui.ts',
  },
  accessibility: {
    reducedMotion: 'skip-camera-movement-and-use-static-semantic-poses',
    interaction: 'touch-keyboard-and-screen-reader-supported',
    minimumTouchTargetCssVariable: '--touch-min',
  },
  persistence: {
    schemaVersion: 4,
    chapterDerivedFrom: 'chapter-outcomes-and-saved-map-id',
  },
});

export type GardenChapterId = (typeof gardenAdventureCatalog.chapters)[number]['id'];

export function gardenChapterIdForMap(mapId: GardenMapId): GardenChapterId {
  const chapter = gardenAdventureCatalog.chapters.find((entry) =>
    (entry.mapIds as readonly GardenMapId[]).includes(mapId),
  );
  if (!chapter) throw new Error(`Garden map ${mapId} has no chapter owner.`);
  return chapter.id;
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function collectNarrativeWriteKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectNarrativeWriteKeys(item, keys);
    return keys;
  }
  if (!value || typeof value !== 'object') return keys;

  const record = value as { readonly op?: unknown; readonly key?: unknown };
  if (
    (record.op === 'set-fact' || record.op === 'set-flag' || record.op === 'increment-fact') &&
    typeof record.key === 'string'
  )
    keys.add(record.key);
  for (const item of Object.values(value)) collectNarrativeWriteKeys(item, keys);
  return keys;
}

export function validateGardenAdventureCatalog(
  catalog: typeof gardenAdventureCatalog = gardenAdventureCatalog,
): readonly string[] {
  const errors: string[] = [];
  const narrativeQuestIds = new Set(
    Object.values(narrativesByChapter).flatMap((narrative) =>
      (narrative.quests ?? []).map((quest) => quest.id),
    ),
  );
  const inventoryItemIds = new Set(gardenGameplayDefinition.items.map((item) => item.id));
  const equipmentSlotIds = new Set(gardenGameplayDefinition.equipmentSlots.map((slot) => slot.id));
  const abilityIds = new Set(gardenGameplayDefinition.abilities.map((ability) => ability.id));
  const encounterIds = new Set(
    gardenGameplayDefinition.encounters.map((encounter) => encounter.id),
  );
  const modelIds = new Set(gardenModelRecords.map((record) => record.id));
  const dialogueIds = new Set(
    Object.values(narrativesByChapter).flatMap((narrative) =>
      narrative.dialogues.map((dialogue) => dialogue.id),
    ),
  );
  const cinematicIds = new Set(gardenEndingTimelineIds);
  const mapKeys = new Set(Object.keys(gardenMaps));
  const mapIds = new Set(Object.values(gardenMaps).map((map) => map.id));
  const npcTargets = gardenTargets.filter((target) =>
    ['gardener', 'traveler', 'guardian', 'shrine-keeper'].includes(target.kind),
  );
  const npcIds = new Set(npcTargets.map((target) => target.id));
  const writtenFactIds = Object.values(narrativesByChapter).reduce(
    (keys, narrative) => collectNarrativeWriteKeys(narrative, keys),
    new Set<string>(),
  );
  const sceneObjectIds = new Set(Object.values(GARDEN_SCENE_OBJECT_IDS));
  const outcomeIdsByChapter = new Map(
    Object.entries(narrativesByChapter).map(([chapterId, narrative]) => [
      chapterId,
      new Set(
        narrative.dialogues
          .flatMap((dialogue) => dialogue.nodes)
          .flatMap((node) => (node.endingId ? [node.endingId] : [])),
      ),
    ]),
  );
  const chapterIds = new Set<string>();
  const chapterByMap = new Map<string, string>();
  const targetIds = new Set<string>();
  for (const target of gardenTargets) {
    if (targetIds.has(target.id)) errors.push(`Duplicate target ID ${target.id}.`);
    targetIds.add(target.id);
    const graph = gardenGraphs[target.mapId];
    const anchor = graph.anchors.find((candidate) => candidate.id === target.anchorId);
    if (!anchor) errors.push(`Target ${target.id} references unknown anchor ${target.anchorId}.`);
    else if (anchor.targetId !== target.id)
      errors.push(`Target ${target.id} is not registered at its scene anchor.`);
    if (!target.position.every(Number.isFinite))
      errors.push(`Target ${target.id} has a non-finite scene position.`);
    if (findPath(graph, gardenMaps[target.mapId].spawnAnchorId, target.anchorId).length === 0)
      errors.push(`Target ${target.id} is unreachable in map ${target.mapId}.`);
  }

  const optionalDialogueIds = new Set(
    gardenOptionalNarrativeDefinition.dialogues.map((dialogue) => dialogue.id),
  );
  const optionalIds = new Set<string>();
  for (const quest of catalog.optionalQuests) {
    if (optionalIds.has(quest.id) || !optionalQuestIds.includes(quest.id))
      errors.push('Invalid optional quest ' + quest.id);
    optionalIds.add(quest.id);
    const actions = optionalActions.filter((action) => action.questId === quest.id);
    if (
      quest.prerequisite !== (quest.id === 'gardeners-keepsake' ? 'chapter-one' : 'spring-restored')
    )
      errors.push('Invalid optional prerequisite ' + quest.id);
    if (
      stableJson([...quest.dialogueIds].sort()) !==
      stableJson(actions.map((action) => 'optional-' + action.id).sort())
    )
      errors.push('Optional dialogue ownership does not match ' + quest.id);
    if (
      stableJson([...quest.targetIds].sort()) !==
      stableJson([...new Set(actions.map((action) => action.targetId))].sort())
    )
      errors.push('Optional quest target ownership does not match ' + quest.id);
    for (const target of quest.targetIds)
      if (!targetIds.has(target)) errors.push('Unknown optional target ' + target);
    const expectedSceneObjects =
      quest.id === 'trail-of-water'
        ? { 'secondary-channel-restored': GARDEN_SCENE_OBJECT_IDS.secondaryIrrigation }
        : {};
    if (stableJson(quest.conditionalSceneObjects) !== stableJson(expectedSceneObjects))
      errors.push('Optional scene ownership does not match ' + quest.id);
    for (const dialogue of quest.dialogueIds)
      if (!optionalDialogueIds.has(dialogue)) errors.push('Unknown optional dialogue ' + dialogue);
  }
  if (optionalIds.size !== optionalQuestIds.length)
    errors.push('Missing optional quest definitions.');
  errors.push(...GARDEN_MODEL_BINDING_VALIDATION.errors);

  for (const mapId of mapKeys) {
    const mapPolicy =
      gardenModelBudgetPolicy.maps[mapId as keyof typeof gardenModelBudgetPolicy.maps];
    if (!mapPolicy) errors.push(`Map ${mapId} has no model budget policy.`);
    else if (
      stableJson(GARDEN_MODEL_BINDING_VALIDATION.modelInstancesByMap[mapId] ?? {}) !==
      stableJson(mapPolicy.modelInstances)
    )
      errors.push(`Map ${mapId}: model policy counts do not match actual scene placements.`);
  }

  for (const chapter of catalog.chapters) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(chapter.id) || !chapter.mapIds.length)
      errors.push('Every chapter needs a stable ID and map.');
    if (chapterIds.has(chapter.id)) errors.push(`Duplicate chapter ID ${chapter.id}.`);
    chapterIds.add(chapter.id);

    for (const mapId of chapter.mapIds) {
      if (!mapKeys.has(mapId)) {
        errors.push(`${chapter.id}: unknown map ${mapId}.`);
        continue;
      }
      const existingOwner = chapterByMap.get(mapId);
      if (existingOwner) errors.push(`Map ${mapId} belongs to multiple chapters.`);
      else chapterByMap.set(mapId, chapter.id);
    }

    const chapterLists: readonly (readonly string[])[] = [
      chapter.mapIds,
      chapter.npcIds,
      chapter.dialogueIds,
      chapter.inventoryItemIds,
      chapter.equipmentSlotIds,
      chapter.abilityIds,
      chapter.encounterIds,
      chapter.cinematicIds,
    ];
    for (const values of chapterLists)
      if (new Set(values).size !== values.length)
        errors.push(`${chapter.id}: a catalog reference is listed more than once.`);

    const chapterNarrative = narrativesByChapter[chapter.id as keyof typeof narrativesByChapter];
    const chapterQuestIds = new Set((chapterNarrative?.quests ?? []).map((quest) => quest.id));
    const chapterDialogueIds = new Set(chapterNarrative?.dialogues.map((dialogue) => dialogue.id));
    const chainIds = new Set<string>();
    for (const chain of chapter.questChains) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(chain.id) || chainIds.has(chain.id))
        errors.push(`${chapter.id}: quest chain IDs must be stable and unique.`);
      chainIds.add(chain.id);
      for (const questId of chain.alternativeQuestIds)
        if (!narrativeQuestIds.has(questId) || !chapterQuestIds.has(questId))
          errors.push(`${chapter.id}: unknown quest ${questId}.`);
    }
    for (const dialogueId of chapter.dialogueIds)
      if (!dialogueIds.has(dialogueId) || !chapterDialogueIds?.has(dialogueId))
        errors.push(`${chapter.id}: unknown dialogue ${dialogueId}.`);

    for (const requirement of chapter.unlockRequirements) {
      if (requirement.chapterId === chapter.id || !chapterIds.has(requirement.chapterId))
        errors.push(`${chapter.id}: unlock requirement references an unknown or self chapter.`);
      const validOutcomes = outcomeIdsByChapter.get(requirement.chapterId);
      if (!requirement.outcomeIds.length)
        errors.push(`${chapter.id}: unlock requirement must name at least one outcome.`);
      for (const outcomeId of requirement.outcomeIds)
        if (!validOutcomes?.has(outcomeId))
          errors.push(`${chapter.id}: unknown unlock outcome ${outcomeId}.`);
    }

    const categories: readonly [string, readonly string[], ReadonlySet<string>][] = [
      ['NPC', chapter.npcIds, npcIds],
      ['inventory item', chapter.inventoryItemIds, inventoryItemIds],
      ['equipment slot', chapter.equipmentSlotIds, equipmentSlotIds],
      ['ability', chapter.abilityIds, abilityIds],
      ['encounter', chapter.encounterIds, encounterIds],
      ['cinematic', chapter.cinematicIds, cinematicIds],
    ] as const;
    for (const [category, ids, validIds] of categories)
      for (const id of ids)
        if (!validIds.has(id)) errors.push(`${chapter.id}: unknown ${category} ${id}.`);

    for (const npcId of chapter.npcIds) {
      const target = npcTargets.find((candidate) => candidate.id === npcId);
      if (target && !(chapter.mapIds as readonly GardenMapId[]).includes(target.mapId))
        errors.push(`${chapter.id}: NPC ${npcId} is outside its chapter map ownership.`);
    }
    for (const npc of npcTargets) {
      const owner = chapterByMap.get(npc.mapId);
      if (owner === chapter.id && !chapter.npcIds.includes(npc.id))
        errors.push(`${chapter.id}: NPC ${npc.id} is missing from its owning chapter.`);
    }

    for (const [factId, sceneObjectId] of Object.entries(chapter.conditionalSceneObjects)) {
      if (!writtenFactIds.has(factId))
        errors.push(`${chapter.id}: conditional scene object ${factId} references unknown fact.`);
      if (!sceneObjectIds.has(sceneObjectId))
        errors.push(
          `${chapter.id}: conditional scene object ${sceneObjectId} has no scene placement.`,
        );
    }

    const expectedBindings = Object.fromEntries(
      Object.entries(GARDEN_MODEL_BINDINGS)
        .filter(([, binding]) =>
          binding.mapIds.some((mapId) =>
            (chapter.mapIds as readonly GardenMapId[]).includes(mapId as GardenMapId),
          ),
        )
        .map(([instanceId, binding]) => [instanceId, binding.assetId]),
    );
    for (const [owner, assetId] of Object.entries(chapter.assetBindings)) {
      const binding = GARDEN_MODEL_BINDINGS[owner as GardenModelInstanceId];
      if (!binding) errors.push(`${chapter.id}: unknown model binding ${owner}.`);
      else {
        if (binding.assetId !== assetId)
          errors.push(`${chapter.id}: asset binding ${owner} does not match its model policy.`);
        if (!modelIds.has(assetId)) errors.push(`${chapter.id}: unknown model ${assetId}.`);
        if (
          !binding.mapIds.some((mapId) =>
            (chapter.mapIds as readonly GardenMapId[]).includes(mapId as GardenMapId),
          )
        )
          errors.push(`${chapter.id}: asset binding ${owner} is outside chapter map ownership.`);
      }
    }
    if (stableJson(chapter.assetBindings) !== stableJson(expectedBindings))
      errors.push(`${chapter.id}: asset bindings do not match the model policy for its maps.`);
  }

  for (const mapId of mapKeys)
    if (!chapterByMap.has(mapId)) errors.push(`Map ${mapId} has no chapter owner.`);

  const connectionIds = new Set<string>();
  const reachableMaps = new Set<string>([gardenMaps.village.id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const connection of catalog.mapConnections)
      if (reachableMaps.has(connection.fromMap) && !reachableMaps.has(connection.toMap)) {
        reachableMaps.add(connection.toMap);
        changed = true;
      }
  }
  for (const mapId of mapIds)
    if (!reachableMaps.has(mapId)) errors.push(`Map ${mapId} is unreachable from the village.`);

  const chapterReachable = new Set<string>(['chapter-garden-awakening']);
  changed = true;
  while (changed) {
    changed = false;
    for (const chapter of catalog.chapters)
      if (
        chapter.unlockRequirements.some((requirement) =>
          chapterReachable.has(requirement.chapterId),
        ) &&
        !chapterReachable.has(chapter.id)
      ) {
        chapterReachable.add(chapter.id);
        changed = true;
      }
  }
  for (const chapter of catalog.chapters)
    if (!chapterReachable.has(chapter.id))
      errors.push(`${chapter.id}: no outcome-based path from the first chapter.`);

  for (const connection of catalog.mapConnections) {
    if (connectionIds.has(connection.id)) errors.push(`Duplicate map connection ${connection.id}.`);
    connectionIds.add(connection.id);
    if (!mapIds.has(connection.fromMap) || !mapIds.has(connection.toMap))
      errors.push(`Map connection ${connection.id} references an unknown map.`);
    const transition = mapTransitions.find((candidate) => candidate.id === connection.id);
    if (
      !transition ||
      transition.fromMap !== connection.fromMap ||
      transition.toMap !== connection.toMap
    )
      errors.push(`Map connection ${connection.id} has no matching world transition.`);
    else {
      const fromMap = [...Object.entries(gardenMaps)].find(
        ([, map]) => map.id === transition.fromMap,
      )?.[0] as GardenMapId | undefined;
      const toMap = [...Object.entries(gardenMaps)].find(
        ([, map]) => map.id === transition.toMap,
      )?.[0] as GardenMapId | undefined;
      const fromAnchorExists = fromMap
        ? gardenGraphs[fromMap].anchors.some((anchor) => anchor.id === transition.fromAnchor)
        : false;
      const toAnchorExists = toMap
        ? gardenGraphs[toMap].anchors.some((anchor) => anchor.id === transition.toAnchor)
        : false;
      if (!fromAnchorExists || !toAnchorExists)
        errors.push(`Map connection ${connection.id} references an unknown transition anchor.`);
      if (
        fromMap &&
        findPath(gardenGraphs[fromMap], gardenMaps[fromMap].spawnAnchorId, transition.fromAnchor)
          .length === 0
      )
        errors.push(`Map connection ${connection.id} is unreachable from its source spawn.`);
      if (
        toMap &&
        findPath(gardenGraphs[toMap], gardenMaps[toMap].spawnAnchorId, transition.toAnchor)
          .length === 0
      )
        errors.push(`Map connection ${connection.id} arrives at an unreachable anchor.`);
    }
  }
  return errors;
}
