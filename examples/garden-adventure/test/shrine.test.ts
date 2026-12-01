import { getCharacterLevel } from 'waypoint-rpg-gameplay';
import { getDialogueView, getFact, getQuestStatus } from 'waypoint-rpg-narrative';
import { describe, expect, it } from 'vitest';
import {
  getGardenChapterProgress,
  createGardenRuntime,
  type GardenRuntime,
} from '../src/game/runtime.js';
import { decodeGardenSave, encodeGardenSave } from '../src/persistence/garden-save.js';
import type { GardenTargetId } from '../src/world/world.js';
import type { OptionalActionId } from '../src/content/optional-story.js';
import { getOptionalQuestJournal } from '../src/game/optional-quests.js';

function reach(runtime: GardenRuntime, targetId: GardenTargetId) {
  runtime.dispatch({ type: 'MOVE_TO', targetId });
  let walk = runtime.getState().walk;
  while (walk) {
    const anchorId = walk.path[walk.nextIndex];
    if (!anchorId) throw new Error(`Route to ${targetId} has no next anchor.`);
    runtime.dispatch({ type: 'ARRIVE', routeId: walk.routeId, anchorId });
    walk = runtime.getState().walk;
  }
}

function interact(runtime: GardenRuntime, targetId: GardenTargetId) {
  reach(runtime, targetId);
  runtime.dispatch({ type: 'INTERACT', targetId });
  return runtime.getState();
}

function choose(runtime: GardenRuntime, choiceId: string) {
  runtime.dispatch({ type: 'DIALOGUE_CHOICE', choiceId });
  return runtime.getState();
}

function openGardenerChapterOne() {
  const runtime = createGardenRuntime({ createPlaythroughId: () => 'shrine-tree-path' });
  runtime.dispatch({ type: 'NEW_GAME' });
  interact(runtime, 'gardener');
  choose(runtime, 'listen-gardener');
  choose(runtime, 'help-gardener');
  interact(runtime, 'seed-basket');
  interact(runtime, 'garden-gate');
  return runtime;
}

function finishGardenerChapterOne(runtime: GardenRuntime) {
  interact(runtime, 'planting-bed');
  return runtime.getState();
}

function openLanternChapterOne() {
  const runtime = createGardenRuntime({ createPlaythroughId: () => 'shrine-lantern-path' });
  runtime.dispatch({ type: 'NEW_GAME' });
  interact(runtime, 'traveler');
  choose(runtime, 'meet-traveler');
  choose(runtime, 'follow-light');
  interact(runtime, 'garden-gate');
  interact(runtime, 'clue-stone');
  interact(runtime, 'guardian');
  choose(runtime, 'challenge-guardian');
  runtime.dispatch({
    type: 'BATTLE_ACTION',
    playthroughId: runtime.getState().gameplay.playthroughId,
    expectedRevision: runtime.getState().gameplay.revision,
    encounterInstanceId: runtime.getState().gameplay.encounter!.instanceId,
    intent: { type: 'move', participantId: 'hero-seat', destination: { x: 2, y: 2 } },
  });
  for (const abilityId of ['gentle-ward', 'light-ray', 'light-ray'] as const) {
    const state = runtime.getState();
    runtime.dispatch({
      type: 'BATTLE_ACTION',
      playthroughId: state.gameplay.playthroughId,
      expectedRevision: state.gameplay.revision,
      encounterInstanceId: state.gameplay.encounter!.instanceId,
      intent:
        abilityId === 'gentle-ward'
          ? {
              type: 'use-ability',
              participantId: 'hero-seat',
              abilityId,
              targetParticipantId: 'hero-seat',
            }
          : {
              type: 'use-ability',
              participantId: 'hero-seat',
              abilityId,
              targetParticipantId: 'guardian-seat',
            },
    });
  }
  return runtime;
}

function enterShrine(runtime: GardenRuntime) {
  const entered = interact(runtime, 'shrine-gate');
  expect(entered.mapId).toBe('forgotten-shrine');
  expect(entered.shrineNarrative).not.toBeNull();
  return entered;
}

function choosePuzzle(runtime: GardenRuntime, symbol: string) {
  runtime.dispatch({
    type: 'SHRINE_PUZZLE_CHOICE',
    symbol,
    attemptId: runtime.getState().puzzleAttemptId,
  });
  return runtime.getState();
}

describe('Garden chapter progression and Forgotten Shrine', () => {
  it('keeps the gate closed before Chapter 1 is complete', () => {
    const runtime = createGardenRuntime({ createPlaythroughId: () => 'shrine-gate-locked' });
    runtime.dispatch({ type: 'NEW_GAME' });
    interact(runtime, 'garden-gate');
    reach(runtime, 'shrine-gate');
    const locked = runtime.dispatch({ type: 'INTERACT', targetId: 'shrine-gate' });

    expect(locked.mapId).toBe('garden');
    expect(locked.shrineNarrative).toBeNull();
    expect(locked.interactionNotice).toBe('shrine-locked');
    runtime.dispose();
  });

  it.each([
    ['tree', openGardenerChapterOne, finishGardenerChapterOne, 'ending-garden'],
    [
      'lantern',
      openLanternChapterOne,
      (runtime: GardenRuntime) => runtime.getState(),
      'ending-lantern',
    ],
  ] as const)(
    'unlocks the same continuous Shrine chapter after the %s outcome',
    (_path, makeRuntime, finish, endingId) => {
      const runtime = makeRuntime();
      const chapterOne = finish(runtime);
      expect(chapterOne.narrative.endingId).toBe(endingId);
      expect(getGardenChapterProgress(chapterOne).unlockedChapterIds).toContain(
        'chapter-forgotten-shrine',
      );

      const entered = enterShrine(runtime);
      const intro = getDialogueView(
        runtime.compiledShrineNarrative,
        entered.shrineNarrative!,
        'fa',
      );
      expect(intro?.text).toContain(_path === 'tree' ? 'درخت' : 'فانوس');
      runtime.dispatch({ type: 'DIALOGUE_EXIT' });
      expect(runtime.getState().shrineNarrative?.activeDialogue).toBeNull();
      expect(runtime.getState().shrineNarrative?.suspendedDialogue).toBeNull();
      expect(runtime.getState().narrative.endingId).toBe(endingId);
      expect(runtime.getState().gameplay.playthroughId).toBe(chapterOne.gameplay.playthroughId);
      expect(getGardenChapterProgress(runtime.getState()).activeChapterId).toBe(
        'chapter-forgotten-shrine',
      );
      runtime.dispose();
    },
  );

  it('reveals three clues, retries gently, restores the spring once, and preserves both outcomes', () => {
    let runtime = openGardenerChapterOne();
    const chapterOne = finishGardenerChapterOne(runtime);
    const oldItems = { ...chapterOne.gameplay.inventory };
    enterShrine(runtime);
    runtime.dispatch({ type: 'DIALOGUE_EXIT' });
    const waterState = interact(runtime, 'water-inscription');
    expect(waterState.lastInteractionTarget).toBe('water-inscription');
    expect(getFact(waterState.shrineNarrative!, 'water-clue-found')).toBe(true);
    runtime.dispatch({ type: 'DIALOGUE_EXIT' });

    const beforeMechanism = runtime.getState();
    const partialSave = encodeGardenSave(
      {
        mapId: beforeMechanism.mapId,
        anchorId: beforeMechanism.anchorId,
        narrative: beforeMechanism.narrative,
        shrineNarrative: beforeMechanism.shrineNarrative,
        optionalNarrative: beforeMechanism.optionalNarrative,
        gameplay: beforeMechanism.gameplay,
      },
      runtime.compiledNarrative,
      runtime.compiledGameplay,
    );
    const partialReload = decodeGardenSave(
      partialSave,
      runtime.compiledNarrative,
      runtime.compiledGameplay,
    );
    expect(partialReload).toMatchObject({
      status: 'ready',
      snapshot: { mapId: 'forgotten-shrine' },
    });
    if (partialReload.status === 'ready')
      expect(getFact(partialReload.snapshot.shrineNarrative!, 'water-clue-found')).toBe(true);
    if (partialReload.status !== 'ready') return;
    const resumed = createGardenRuntime({ createPlaythroughId: () => 'different-session-id' });
    resumed.dispatch({ type: 'RESTORE_GAME', ...partialReload.snapshot });
    expect(resumed.getState().narrative.endingId).toBe('ending-garden');
    expect(getFact(resumed.getState().shrineNarrative!, 'water-clue-found')).toBe(true);
    runtime.dispose();
    runtime = resumed;
    interact(runtime, 'light-inscription');
    runtime.dispatch({ type: 'DIALOGUE_EXIT' });
    interact(runtime, 'growth-inscription');
    runtime.dispatch({ type: 'DIALOGUE_EXIT' });

    const allClues = runtime.getState().shrineNarrative!;
    expect(
      ['water', 'light', 'growth'].map((clue) => getFact(allClues, `${clue}-clue-found`)),
    ).toEqual([true, true, true]);
    expect(
      getQuestStatus(runtime.compiledShrineNarrative, allClues, 'forgotten-spring-quest'),
    ).toBe('active');

    interact(runtime, 'spring-mechanism');
    const retry = choosePuzzle(runtime, 'light');
    expect(retry.puzzleProgress).toBe(0);
    expect(retry.puzzleFeedback).toBe('retry');
    expect(retry.shrineNarrative?.endingId).toBeNull();
    expect(retry.gameplay.appliedRewardIds).not.toContain('shrine-restoration');

    choosePuzzle(runtime, 'water');
    choosePuzzle(runtime, 'light');
    const complete = choosePuzzle(runtime, 'growth');
    expect(getFact(complete.shrineNarrative!, 'spring-restored')).toBe(true);
    expect(complete.shrineNarrative?.endingId).toBe('ending-spring-restored');
    expect(complete.shrineNarrative?.quests['forgotten-spring-quest']).toBe('completed');
    expect(complete.gameplay.appliedRewardIds).toEqual([
      'garden-seed',
      'garden-restoration',
      'shrine-restoration',
    ]);
    expect(complete.gameplay.inventory).toEqual(oldItems);
    expect(complete.gameplay.characterProgress['garden-hero']?.experience).toBe(36);
    expect(getCharacterLevel(runtime.compiledGameplay, complete.gameplay, 'garden-hero')).toBe(2);
    expect(complete.narrative.endingId).toBe('ending-garden');
    expect(getGardenChapterProgress(complete).completedChapters).toEqual([
      { chapterId: 'chapter-garden-awakening', outcomeId: 'ending-garden' },
      { chapterId: 'chapter-forgotten-shrine', outcomeId: 'ending-spring-restored' },
    ]);

    const completedSave = encodeGardenSave(
      {
        mapId: complete.mapId,
        anchorId: complete.anchorId,
        narrative: complete.narrative,
        shrineNarrative: complete.shrineNarrative,
        optionalNarrative: complete.optionalNarrative,
        gameplay: complete.gameplay,
      },
      runtime.compiledNarrative,
      runtime.compiledGameplay,
    );
    const completedReload = decodeGardenSave(
      completedSave,
      runtime.compiledNarrative,
      runtime.compiledGameplay,
    );
    expect(completedReload.status).toBe('ready');
    if (completedReload.status !== 'ready') return;
    const afterCompletion = createGardenRuntime({ createPlaythroughId: () => 'after-reload' });
    afterCompletion.dispatch({ type: 'RESTORE_GAME', ...completedReload.snapshot });
    expect(getFact(afterCompletion.getState().shrineNarrative!, 'spring-restored')).toBe(true);
    expect(afterCompletion.getState().gameplay.appliedRewardIds).toContain('shrine-restoration');
    expect(afterCompletion.getState().gameplay.characterProgress['garden-hero']?.experience).toBe(
      36,
    );
    runtime.dispose();
    runtime = afterCompletion;

    const beforeStale = runtime.getState();
    const stale = runtime.dispatch({
      type: 'SHRINE_PUZZLE_CHOICE',
      symbol: 'growth',
      attemptId: complete.puzzleAttemptId - 1,
    });
    expect(stale).toBe(beforeStale);
    expect(
      runtime.getState().gameplay.appliedRewardIds.filter((id) => id === 'shrine-restoration'),
    ).toHaveLength(1);

    interact(runtime, 'shrine-return-gate');
    expect(runtime.getState().mapId).toBe('garden');
    const returned = interact(runtime, 'shrine-gate');
    expect(returned.mapId).toBe('forgotten-shrine');
    expect(returned.shrineNarrative?.endingId).toBe('ending-spring-restored');
    expect(
      returned.gameplay.appliedRewardIds.filter((id) => id === 'shrine-restoration'),
    ).toHaveLength(1);
    runtime.dispose();
  });
});

function optionalAction(
  runtime: GardenRuntime,
  targetId: GardenTargetId,
  actionId: OptionalActionId,
) {
  const interaction = interact(runtime, targetId).optionalInteraction;
  if (!interaction) throw new Error('Expected optional conversation at ' + targetId);
  const chosen = runtime.dispatch({ type: 'OPTIONAL_CHOICE', token: interaction.token, actionId });
  expect(chosen.optionalInteraction?.acknowledgment).toBe(actionId);
  expect(chosen.optionalNarrative.activeDialogue).toBeNull();
  expect(chosen.optionalNarrative.suspendedDialogue).toBeNull();
  expect(runtime.dispatch({ type: 'OPTIONAL_CHOICE', token: interaction.token, actionId })).toBe(
    chosen,
  );
  runtime.dispatch({ type: 'OPTIONAL_DISMISS', token: chosen.optionalInteraction!.token });
}

describe('Phase 7.2 optional exploration', () => {
  it.each(['tree', 'lantern'] as const)(
    'completes optional stories after %s without changing either chapter or rewards',
    (path) => {
      const runtime = path === 'tree' ? openGardenerChapterOne() : openLanternChapterOne();
      if (path === 'tree') finishGardenerChapterOne(runtime);
      expect(getOptionalQuestJournal(runtime.getState()).map((quest) => quest.id)).toEqual([
        'gardeners-keepsake',
      ]);
      enterShrine(runtime);
      runtime.dispatch({ type: 'DIALOGUE_EXIT' });
      for (const clue of [
        'water-inscription',
        'light-inscription',
        'growth-inscription',
      ] as const) {
        interact(runtime, clue);
        runtime.dispatch({ type: 'DIALOGUE_EXIT' });
      }
      interact(runtime, 'spring-mechanism');
      for (const symbol of ['water', 'light', 'growth']) choosePuzzle(runtime, symbol);
      const main = runtime.getState();
      expect(main.shrineNarrative?.endingId).toBe('ending-spring-restored');
      expect(getOptionalQuestJournal(main)).toHaveLength(3);
      const old = interact(runtime, 'shrine-keeper').optionalInteraction!;
      runtime.dispatch({ type: 'OPTIONAL_DISMISS', token: old.token });
      const reopened = interact(runtime, 'shrine-keeper');
      expect(
        runtime.dispatch({ type: 'OPTIONAL_CHOICE', token: old.token, actionId: 'accept-water' }),
      ).toBe(reopened);
      runtime.dispatch({ type: 'OPTIONAL_DISMISS', token: reopened.optionalInteraction!.token });
      optionalAction(runtime, 'shrine-keeper', 'accept-water');
      optionalAction(runtime, 'shrine-history-inscription', 'start-history');
      optionalAction(runtime, 'shrine-carved-bowl', 'read-bowl');
      optionalAction(runtime, 'shrine-water-outlet', 'inspect-outlet');
      optionalAction(runtime, 'shrine-carved-gate', 'read-gate');
      optionalAction(
        runtime,
        'shrine-keeper',
        path === 'tree' ? 'interpret-welcome' : 'interpret-water',
      );
      interact(runtime, 'shrine-return-gate');
      optionalAction(runtime, 'garden-water-channel', 'inspect-channel');
      optionalAction(runtime, 'garden-water-channel', 'clear-channel');
      interact(runtime, 'village-gate');
      optionalAction(runtime, 'gardener', 'accept-keepsake');
      interact(runtime, 'garden-gate');
      optionalAction(runtime, 'keepsake-marker', 'discover-keepsake');
      interact(runtime, 'village-gate');
      optionalAction(runtime, 'gardener', 'report-keepsake');
      const complete = runtime.getState();
      expect(complete.narrative).toBe(main.narrative);
      expect(complete.shrineNarrative).toBe(main.shrineNarrative);
      expect(complete.gameplay).toBe(main.gameplay);
      expect(complete.optionalNarrative.endingId).toBeNull();
      expect(getOptionalQuestJournal(complete).every((quest) => quest.status === 'completed')).toBe(
        true,
      );
      expect(getFact(complete.optionalNarrative, 'stone-interpretation')).toBe(
        path === 'tree' ? 'welcome' : 'sharing',
      );
      expect(getGardenChapterProgress(complete).activeChapterId).toBe('chapter-forgotten-shrine');
      expect(getGardenChapterProgress(complete).localChapterId).toBe('chapter-garden-awakening');
      const raw = encodeGardenSave(complete, runtime.compiledNarrative, runtime.compiledGameplay);
      const decode = (value: string) =>
        decodeGardenSave(value, runtime.compiledNarrative, runtime.compiledGameplay);
      const decoded = decode(raw);
      expect(decoded.status).toBe('ready');
      if (decoded.status !== 'ready') throw new Error('Expected saved quests');
      runtime.dispatch({ type: 'RESTORE_GAME', ...decoded.snapshot });
      expect(runtime.getState().optionalNarrative).toEqual(complete.optionalNarrative);
      expect(runtime.getState().optionalInteraction).toBeNull();

      const v3 = JSON.parse(raw);
      delete v3.optionalNarrative;
      v3.schemaVersion = 3;
      v3.contentVersion = '3.0.0';
      const migrated = decode(JSON.stringify(v3));
      expect(migrated).toMatchObject({ status: 'ready', migratedFrom: 3 });
      if (migrated.status === 'ready')
        expect(migrated.snapshot.optionalNarrative.appliedChoiceIds).toEqual([]);

      const invalid = JSON.parse(raw);
      invalid.optionalNarrative.facts['stone-interpretation'] = 'unearned';
      expect(decode(JSON.stringify(invalid))).toEqual({ status: 'corrupt' });
      runtime.dispose();
    },
  );

  it('recognises a legacy v1 completion without replaying the reward or manufacturing an ending', () => {
    const runtime = openGardenerChapterOne();
    const complete = finishGardenerChapterOne(runtime);
    const historical = JSON.stringify({
      schemaVersion: 1,
      gameId: 'garden-adventure',
      contentVersion: '1.0.0',
      mapId: complete.mapId,
      anchorId: complete.anchorId,
      narrative: {
        ...complete.narrative,
        endingId: null,
        activeDialogue: null,
        suspendedDialogue: null,
      },
    });
    const migrated = decodeGardenSave(
      historical,
      runtime.compiledNarrative,
      runtime.compiledGameplay,
    );
    expect(migrated.status).toBe('ready');
    if (migrated.status !== 'ready') throw new Error('Expected historical migration');
    runtime.dispatch({ type: 'RESTORE_GAME', ...migrated.snapshot });
    expect(runtime.getState().narrative.endingId).toBeNull();
    expect(getGardenChapterProgress(runtime.getState()).completedChapters).toContainEqual({
      chapterId: 'chapter-garden-awakening',
      outcomeId: 'ending-garden',
    });
    expect(runtime.getState().gameplay.appliedRewardIds).toContain('legacy-gardener-ending');
    enterShrine(runtime);
    expect(runtime.getState().narrative.endingId).toBeNull();
    runtime.dispose();
  });
});
