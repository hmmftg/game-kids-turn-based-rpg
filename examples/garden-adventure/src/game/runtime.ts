import { createGameRuntime, findPath, type AnchorId, type GameRuntime } from 'waypoint-rpg-core';
import {
  applyGameplayGrant,
  compileGameplay,
  createGameplayState,
  decodeGameplayState,
  getCharacterLevel,
  getCharacterAttributes,
  getUnlockedAbilityIds,
  transitionGameplay,
  type GameplayPlayerIntent,
  type GameplayState,
  type GameplayCommand,
} from 'waypoint-rpg-gameplay';
import {
  compileNarrative,
  createNarrativeState,
  decodeNarrativeState,
  getFact,
  getDialogueView,
  getQuestStatus,
  transitionNarrative,
  type NarrativeDefinition,
  type NarrativeCommand,
  type NarrativeState,
  validateNarrative,
} from 'waypoint-rpg-narrative';
import { resolveChapterOneOutcome } from './chapter-outcome.js';
import {
  applyOptionalAction,
  createOptionalNarrative,
  decodeOptionalNarrative,
  getOptionalConversation,
  type OptionalInteraction,
} from './optional-quests.js';
import type { OptionalActionId } from '../content/optional-story.js';
import { gardenGameplayDefinition } from '../content/gameplay.js';
import { gardenNarrativeDefinition } from '../content/story.js';
import { gardenShrineNarrativeDefinition } from '../content/shrine-story.js';
import {
  gardenGraphs,
  gardenMaps,
  gardenMapName,
  getGardenTarget,
  mapTransitions,
  type GardenMapId,
  type GardenTargetId,
} from '../world/world.js';

export interface GardenWalk {
  readonly routeId: string;
  readonly path: readonly AnchorId[];
  readonly nextIndex: number;
}

export interface GardenState {
  readonly phase: 'title' | 'playing';
  readonly mapId: GardenMapId;
  readonly anchorId: AnchorId;
  readonly lastAnchorId: AnchorId | null;
  readonly walk: GardenWalk | null;
  readonly lastInteractionTarget: GardenTargetId | null;
  readonly interactionNotice: 'shrine-locked' | 'read-shrine-clues' | null;
  readonly narrative: NarrativeState;
  readonly shrineNarrative: NarrativeState | null;
  readonly optionalNarrative: NarrativeState;
  readonly optionalInteraction: OptionalInteraction | null;
  readonly puzzleProgress: number;
  readonly puzzleFeedback: 'retry' | null;
  readonly puzzleAttemptId: number;
  readonly gameplay: GameplayState;
}

export type GardenCommand =
  | { readonly type: 'NEW_GAME' }
  | {
      readonly type: 'RESTORE_GAME';
      readonly mapId: GardenMapId;
      readonly anchorId: AnchorId;
      readonly narrative: unknown;
      readonly shrineNarrative?: unknown;
      readonly optionalNarrative?: unknown;
      readonly gameplay: unknown;
    }
  | { readonly type: 'MOVE_TO'; readonly targetId: GardenTargetId }
  | { readonly type: 'ARRIVE'; readonly routeId: string; readonly anchorId: AnchorId }
  | { readonly type: 'INTERACT'; readonly targetId: GardenTargetId }
  | { readonly type: 'DIALOGUE_CHOICE'; readonly choiceId: string }
  | { readonly type: 'DIALOGUE_EXIT' }
  | { readonly type: 'OPTIONAL_CHOICE'; readonly token: string; readonly actionId: OptionalActionId }
  | { readonly type: 'OPTIONAL_DISMISS'; readonly token: string }
  | { readonly type: 'SHRINE_PUZZLE_CHOICE'; readonly symbol: string; readonly attemptId: number }
  | { readonly type: 'SHRINE_PUZZLE_EXIT' }
  | {
      readonly type: 'BATTLE_ACTION';
      readonly playthroughId: string;
      readonly expectedRevision: number;
      readonly encounterInstanceId: string;
      readonly intent: Extract<
        GameplayPlayerIntent,
        { type: 'move' | 'use-ability' | 'wait' | 'withdraw' }
      >;
    }
  | { readonly type: 'TOGGLE_CHARM' };

export interface GardenRuntime extends GameRuntime<GardenState, GardenCommand> {
  readonly compiledNarrative: ReturnType<typeof compileNarrative>;
  readonly compiledShrineNarrative: ReturnType<typeof compileNarrative>;
  readonly compiledGameplay: ReturnType<typeof compileGameplay>;
}

export interface GardenRuntimeOptions {
  readonly createPlaythroughId?: () => string;
  readonly definition?: NarrativeDefinition;
}

function compileNarrativeDefinition(definition: NarrativeDefinition) {
  const validation = validateNarrative(definition);
  if (!validation.ok) {
    throw new Error(
      validation.diagnostics
        .filter((diagnostic) => diagnostic.severity === 'error')
        .map((diagnostic) => `${diagnostic.path}: ${diagnostic.message}`)
        .join('\n'),
    );
  }
  return compileNarrative(definition);
}

function compileGameplayDefinition() {
  return compileGameplay(gardenGameplayDefinition);
}

type NarrativeIntent =
  | { readonly type: 'open-dialogue'; readonly dialogueId: string }
  | { readonly type: 'choose'; readonly choiceId: string }
  | { readonly type: 'exit-dialogue' }
  | { readonly type: 'close-dialogue' }
  | { readonly type: 'advance' }
  | { readonly type: 'finish' }
  | { readonly type: 'trigger'; readonly triggerId: string };

function applyNarrativeIntent(
  compiled: ReturnType<typeof compileNarrative>,
  state: NarrativeState,
  intent: NarrativeIntent,
): NarrativeState | null {
  const result = transitionNarrative(compiled, state, {
    ...intent,
    playthroughId: state.playthroughId,
    expectedRevision: state.revision,
  } as NarrativeCommand);
  return result.accepted ? result.state : null;
}

function finishAvailableEnding(
  compiled: ReturnType<typeof compileNarrative>,
  state: NarrativeState,
): NarrativeState | null {
  const path = getFact(state, 'story-path');
  const expectedNode = path === 'gardener' ? 'gardener-wait' : 'traveler-wait';
  if (
    state.endingId ||
    state.activeDialogue ||
    state.suspendedDialogue?.dialogueId !== 'village-story' ||
    state.suspendedDialogue.nodeId !== expectedNode
  ) {
    return null;
  }

  const opened = transitionNarrative(compiled, state, {
    type: 'open-dialogue',
    dialogueId: 'village-story',
    playthroughId: state.playthroughId,
    expectedRevision: state.revision,
  });
  if (!opened.accepted) return null;
  const advanced = transitionNarrative(compiled, opened.state, {
    ...(path === 'lantern'
      ? { type: 'choose' as const, choiceId: 'hear-guardian-ending' }
      : { type: 'advance' as const }),
    playthroughId: state.playthroughId,
    expectedRevision: opened.state.revision,
  });
  if (!advanced.accepted) return null;
  const finished = transitionNarrative(compiled, advanced.state, {
    type: 'finish',
    playthroughId: state.playthroughId,
    expectedRevision: advanced.state.revision,
  });
  return finished.accepted ? finished.state : null;
}

function createStartingGrant(
  compiledGameplay: ReturnType<typeof compileGameplay>,
  gameplay: GameplayState,
  rewardId: string,
  bundle: {
    readonly experience?: readonly { readonly characterId: string; readonly amount: number }[];
    readonly items?: readonly { readonly itemId: string; readonly quantity: number }[];
    readonly equipment?: readonly {
      readonly characterId: string;
      readonly itemId: string;
      readonly slotId: string;
    }[];
  },
): GameplayState | null {
  const result = applyGameplayGrant(compiledGameplay, gameplay, {
    playthroughId: gameplay.playthroughId,
    expectedRevision: gameplay.revision,
    rewardId,
    ...bundle,
  });
  return result.accepted ? result.state : null;
}

const consequenceTriggers: Readonly<Record<string, string>> = {
  'guardian-victory': 'guardian-victory',
  'guardian-retry': 'guardian-retry',
};

export function createGardenRuntime(options: GardenRuntimeOptions = {}): GardenRuntime {
  const compiledNarrative = compileNarrativeDefinition(
    options.definition ?? gardenNarrativeDefinition,
  );
  const compiledShrineNarrative = compileNarrativeDefinition(gardenShrineNarrativeDefinition);
  const compiledGameplay = compileGameplayDefinition();
  let generatedPlaythrough = 0;
  let generatedRoute = 0;
  let generatedConversation = 0;
  const createPlaythroughId =
    options.createPlaythroughId ?? (() => `garden-${Date.now()}-${++generatedPlaythrough}`);

  const createNewGame = (): GardenState => {
    const playthroughId = createPlaythroughId();
    return {
      phase: 'playing',
      mapId: 'village',
      anchorId: gardenMaps.village.spawnAnchorId,
      lastAnchorId: null,
      walk: null,
      lastInteractionTarget: null,
      interactionNotice: null,
      narrative: createNarrativeState(compiledNarrative, playthroughId),
      shrineNarrative: null,
      optionalNarrative: createOptionalNarrative(playthroughId),
      optionalInteraction: null,
      puzzleProgress: 0,
      puzzleFeedback: null,
      puzzleAttemptId: 0,
      gameplay: createGameplayState(compiledGameplay, playthroughId),
    };
  };

  const runtime = createGameRuntime<GardenState, GardenCommand>({
    createInitialState: () => ({ ...createNewGame(), phase: 'title' }),
    reducer(state, command) {
      if (command.type === 'NEW_GAME') return createNewGame();
      if (command.type === 'RESTORE_GAME') {
        if (!gardenGraphs[command.mapId]?.anchors.some((anchor) => anchor.id === command.anchorId))
          return state;
        const narrative = decodeNarrativeState(compiledNarrative, command.narrative);
        const gameplay = decodeGameplayState(compiledGameplay, command.gameplay);
        const shrineNarrative = command.shrineNarrative
          ? decodeNarrativeState(compiledShrineNarrative, command.shrineNarrative)
          : null;
        if (
          !narrative.ok ||
          !gameplay.ok ||
          (shrineNarrative !== null && !shrineNarrative.ok) ||
          narrative.state.playthroughId !== gameplay.state.playthroughId ||
          (shrineNarrative?.ok &&
            (shrineNarrative.state.playthroughId !== gameplay.state.playthroughId ||
              !resolveChapterOneOutcome(narrative.state, gameplay.state) ||
              !isShrineStateConsistent(shrineNarrative.state, gameplay.state))) ||
          (!shrineNarrative?.ok &&
            gameplay.state.appliedRewardIds.includes('shrine-restoration')) ||
          (command.mapId === 'forgotten-shrine' &&
            (!shrineNarrative?.ok || !resolveChapterOneOutcome(narrative.state, gameplay.state)))
        )
          return state;
        const optionalContext = {
          narrative: narrative.state,
          shrineNarrative: shrineNarrative?.ok ? shrineNarrative.state : null,
          gameplay: gameplay.state,
        };
        const optionalNarrative =
          command.optionalNarrative === undefined
            ? createOptionalNarrative(gameplay.state.playthroughId)
            : decodeOptionalNarrative(command.optionalNarrative, optionalContext);
        if (!optionalNarrative) return state;
        return {
          ...state,
          phase: 'playing',
          mapId: command.mapId,
          anchorId: command.anchorId,
          lastAnchorId: null,
          walk: null,
          lastInteractionTarget: null,
          interactionNotice: null,
          narrative: narrative.state,
          shrineNarrative: shrineNarrative?.ok ? shrineNarrative.state : null,
          optionalNarrative,
          optionalInteraction: null,
          puzzleProgress: 0,
          puzzleFeedback: null,
          puzzleAttemptId: state.puzzleAttemptId + 1,
          gameplay: gameplay.state,
        };
      }
      if (state.phase !== 'playing') return state;

      if (state.optionalInteraction) {
        const interaction = state.optionalInteraction;
        if (command.type !== 'OPTIONAL_CHOICE' && command.type !== 'OPTIONAL_DISMISS')
          return state;
        if (
          command.token !== interaction.token ||
          interaction.playthroughId !== state.gameplay.playthroughId ||
          interaction.revision !== state.optionalNarrative.revision ||
          interaction.mapId !== state.mapId ||
          interaction.anchorId !== state.anchorId ||
          state.walk ||
          state.gameplay.encounter?.outcome === null
        )
          return state;
        if (command.type === 'OPTIONAL_DISMISS')
          return { ...state, optionalInteraction: null };
        if (interaction.acknowledgment) return state;
        const conversation = getOptionalConversation(state, interaction.targetId);
        if (!conversation?.actions.some((action) => action.id === command.actionId)) return state;
        const next = applyOptionalAction(state, command.actionId, interaction.targetId);
        if (!next) return state;
        return {
          ...state,
          optionalNarrative: next,
          optionalInteraction: {
            ...interaction,
            token: 'optional-' + ++generatedConversation,
            revision: next.revision,
            acknowledgment: command.actionId,
          },
        };
      }
      if (command.type === 'OPTIONAL_CHOICE' || command.type === 'OPTIONAL_DISMISS') return state;

      if (command.type === 'BATTLE_ACTION')
        return applyBattleAction(compiledNarrative, compiledGameplay, state, command);
      if (state.gameplay.encounter?.outcome === null) return state;

      if (command.type === 'TOGGLE_CHARM') {
        const equipped = state.gameplay.equipment['garden-hero']?.charm === 'lantern-charm';
        const intent: GameplayCommand = equipped
          ? {
              type: 'unequip-item',
              characterId: 'garden-hero',
              slotId: 'charm',
              playthroughId: state.gameplay.playthroughId,
              expectedRevision: state.gameplay.revision,
            }
          : {
              type: 'equip-item',
              characterId: 'garden-hero',
              slotId: 'charm',
              itemId: 'lantern-charm',
              playthroughId: state.gameplay.playthroughId,
              expectedRevision: state.gameplay.revision,
            };
        const result = transitionGameplay(compiledGameplay, state.gameplay, intent);
        return result.accepted ? { ...state, gameplay: result.state } : state;
      }

      if (command.type === 'DIALOGUE_EXIT') {
        if (state.mapId === 'forgotten-shrine' && state.shrineNarrative) {
          const closeAllowed =
            getDialogueView(compiledShrineNarrative, state.shrineNarrative, 'fa')?.closeAllowed ??
            false;
          const narrative = applyNarrativeIntent(compiledShrineNarrative, state.shrineNarrative, {
            type: closeAllowed ? 'close-dialogue' : 'exit-dialogue',
          });
          return narrative ? { ...state, shrineNarrative: narrative } : state;
        }
        if (resolveChapterOneOutcome(state.narrative, state.gameplay)) return state;
        const narrative = applyNarrativeIntent(compiledNarrative, state.narrative, {
          type: 'exit-dialogue',
        });
        return narrative ? { ...state, narrative } : state;
      }

      if (command.type === 'SHRINE_PUZZLE_EXIT')
        return {
          ...state,
          puzzleProgress: 0,
          puzzleFeedback: null,
          lastInteractionTarget: null,
          interactionNotice: null,
          puzzleAttemptId: state.puzzleAttemptId + 1,
        };

      if (command.type === 'SHRINE_PUZZLE_CHOICE')
        return chooseShrinePuzzle(compiledShrineNarrative, compiledGameplay, state, command);

      if (command.type === 'DIALOGUE_CHOICE') {
        if (state.mapId === 'forgotten-shrine' && state.shrineNarrative) return state;
        if (resolveChapterOneOutcome(state.narrative, state.gameplay)) return state;
        const chosen = applyNarrativeIntent(compiledNarrative, state.narrative, {
          type: 'choose',
          choiceId: command.choiceId,
        });
        if (!chosen) return state;

        if (command.choiceId === 'challenge-guardian') {
          const guardian = getGardenTarget('guardian');
          if (
            state.mapId !== 'garden' ||
            !guardian ||
            state.anchorId !== guardian.anchorId ||
            state.lastInteractionTarget !== 'guardian' ||
            getFact(state.narrative, 'story-path') !== 'lantern' ||
            getFact(state.narrative, 'clue-found') !== true ||
            getQuestStatus(compiledNarrative, state.narrative, 'lantern-quest') !== 'active'
          )
            return state;
          const exited = applyNarrativeIntent(compiledNarrative, chosen, {
            type: 'exit-dialogue',
          });
          if (!exited) return state;
          const instanceId = `guardian-trial-${state.gameplay.revision + 1}`;
          const started = transitionGameplay(compiledGameplay, state.gameplay, {
            type: 'start-encounter',
            encounterId: 'guardian-trial',
            instanceId,
            playthroughId: state.gameplay.playthroughId,
            expectedRevision: state.gameplay.revision,
          });
          if (!started.accepted) return state;
          return { ...state, narrative: exited, gameplay: started.state };
        }

        const narrative =
          command.choiceId === 'help-gardener' || command.choiceId === 'follow-light'
            ? applyNarrativeIntent(compiledNarrative, chosen, { type: 'exit-dialogue' })
            : chosen;
        return narrative ? { ...state, narrative } : state;
      }

      if (
        (state.narrative.activeDialogue &&
          !resolveChapterOneOutcome(state.narrative, state.gameplay)) ||
        (state.mapId === 'forgotten-shrine' && state.shrineNarrative?.activeDialogue)
      )
        return state;

      if (command.type === 'MOVE_TO') {
        const target = getGardenTarget(command.targetId);
        if (!target || target.mapId !== state.mapId || state.walk) return state;
        const path = findPath(gardenGraphs[state.mapId], state.anchorId, target.anchorId);
        if (path.length < 2) return state;
        generatedRoute += 1;
        return {
          ...state,
          walk: { routeId: `route-${generatedRoute}`, path, nextIndex: 1 },
          lastInteractionTarget: null,
          interactionNotice: null,
        };
      }

      if (command.type === 'ARRIVE') {
        const walk = state.walk;
        if (!walk || command.routeId !== walk.routeId) return state;
        const expectedAnchor = walk.path[walk.nextIndex];
        if (!expectedAnchor || command.anchorId !== expectedAnchor) return state;
        const nextIndex = walk.nextIndex + 1;
        return {
          ...state,
          anchorId: expectedAnchor,
          lastAnchorId: state.anchorId,
          walk: nextIndex === walk.path.length ? null : { ...walk, nextIndex },
        };
      }

      if (command.type === 'INTERACT') {
        const target = getGardenTarget(command.targetId);
        if (
          !target ||
          state.walk ||
          target.mapId !== state.mapId ||
          target.anchorId !== state.anchorId
        ) {
          return state;
        }

        const optionalConversation = getOptionalConversation(state, target.id);
        if (optionalConversation) {
          return {
            ...state,
            lastInteractionTarget: target.id,
            interactionNotice: null,
            optionalInteraction: {
              token: 'optional-' + ++generatedConversation,
              targetId: target.id,
              mapId: state.mapId,
              anchorId: state.anchorId,
              playthroughId: state.gameplay.playthroughId,
              revision: state.optionalNarrative.revision,
              acknowledgment: null,
            },
          };
        }

        if (target.id === 'shrine-gate') {
          if (!resolveChapterOneOutcome(state.narrative, state.gameplay))
            return {
              ...state,
              interactionNotice: 'shrine-locked',
              lastInteractionTarget: target.id,
            };
          const playthroughId = state.narrative.playthroughId;
          let shrineNarrative =
            state.shrineNarrative ?? createNarrativeState(compiledShrineNarrative, playthroughId);
          if (shrineNarrative.playthroughId !== playthroughId) return state;
          const firstEntry = state.shrineNarrative === null;
          if (firstEntry) {
            const begun = applyNarrativeIntent(compiledShrineNarrative, shrineNarrative, {
              type: 'trigger',
              triggerId: 'begin-forgotten-spring-quest',
            });
            if (!begun) return state;
            shrineNarrative = begun;
          }
          const opened = firstEntry
            ? applyNarrativeIntent(compiledShrineNarrative, shrineNarrative, {
                type: 'open-dialogue',
                dialogueId:
                  resolveChapterOneOutcome(state.narrative, state.gameplay) === 'ending-garden'
                    ? 'shrine-introduction'
                    : 'shrine-introduction-lantern',
              })
            : shrineNarrative;
          if (!opened) return state;
          return {
            ...state,
            mapId: 'forgotten-shrine',
            anchorId: gardenMaps['forgotten-shrine'].spawnAnchorId,
            lastAnchorId: null,
            walk: null,
            lastInteractionTarget: null,
            interactionNotice: null,
            shrineNarrative: opened,
            puzzleProgress: 0,
            puzzleFeedback: null,
            puzzleAttemptId: state.puzzleAttemptId + 1,
          };
        }

        if (
          state.mapId === 'forgotten-shrine' &&
          target.id === 'shrine-return-gate' &&
          state.shrineNarrative
        ) {
          const gardenGate = getGardenTarget('shrine-gate');
          if (!gardenGate) return state;
          return {
            ...state,
            mapId: 'garden',
            anchorId: gardenGate.anchorId,
            lastAnchorId: null,
            lastInteractionTarget: null,
            walk: null,
            puzzleProgress: 0,
            puzzleFeedback: null,
            interactionNotice: null,
            puzzleAttemptId: state.puzzleAttemptId + 1,
          };
        }

        if (state.mapId === 'forgotten-shrine' && state.shrineNarrative) {
          const shrineDialogues: Partial<Record<GardenTargetId, string>> = {
            'shrine-keeper': 'shrine-keeper',
            'water-inscription': 'water-inscription',
            'light-inscription': 'light-inscription',
            'growth-inscription': 'growth-inscription',
          };
          const dialogueId = shrineDialogues[target.id];
          if (dialogueId) {
            const triggerIds: Partial<Record<GardenTargetId, string>> = {
              'water-inscription': 'record-water-inscription',
              'light-inscription': 'record-light-inscription',
              'growth-inscription': 'record-growth-inscription',
            };
            const triggerId = triggerIds[target.id];
            let shrineNarrative = state.shrineNarrative;
            if (triggerId) {
              const factName = triggerId.replace('record-', '').replace('-inscription', '');
              const found = getFact(shrineNarrative, `${factName}-clue-found`) === true;
              if (!found) {
                const recorded = applyNarrativeIntent(compiledShrineNarrative, shrineNarrative, {
                  type: 'trigger',
                  triggerId,
                });
                if (!recorded) return state;
                shrineNarrative = recorded;
              }
            }
            const opened = applyNarrativeIntent(compiledShrineNarrative, shrineNarrative, {
              type: 'open-dialogue',
              dialogueId,
            });
            return opened
              ? {
                  ...state,
                  shrineNarrative: opened,
                  lastInteractionTarget: target.id,
                  interactionNotice: null,
                }
              : state;
          }

          if (target.id === 'spring-mechanism') {
            const allClues = ['water', 'light', 'growth'].every(
              (clue) => getFact(state.shrineNarrative!, `${clue}-clue-found`) === true,
            );
            return allClues
              ? {
                  ...state,
                  puzzleProgress: 0,
                  puzzleFeedback: null,
                  puzzleAttemptId: state.puzzleAttemptId + 1,
                  lastInteractionTarget: target.id,
                  interactionNotice: null,
                }
              : {
                  ...state,
                  lastInteractionTarget: target.id,
                  puzzleFeedback: null,
                  interactionNotice: 'read-shrine-clues',
                };
          }
        }

        const transition = mapTransitions.find(
          (candidate) =>
            candidate.fromMap === gardenMaps[state.mapId].id &&
            candidate.fromAnchor === state.anchorId &&
            candidate.fromAnchor === target.anchorId,
        );
        const nextMapId = transition ? gardenMapName(transition.toMap) : null;
        if (transition && nextMapId)
          return {
            ...state,
            mapId: nextMapId,
            anchorId: transition.toAnchor,
            lastAnchorId: null,
            walk: null,
            lastInteractionTarget: null,
          };

        if (target.id === 'gardener' || target.id === 'traveler') {
          if (state.mapId !== 'village' || state.narrative.endingId) return state;
          const narrative = applyNarrativeIntent(compiledNarrative, state.narrative, {
            type: 'open-dialogue',
            dialogueId: 'village-story',
          });
          return narrative ? { ...state, narrative, lastInteractionTarget: target.id } : state;
        }

        if (target.id === 'guardian') {
          if (
            state.mapId !== 'garden' ||
            state.narrative.endingId ||
            getFact(state.narrative, 'story-path') !== 'lantern' ||
            getFact(state.narrative, 'clue-found') !== true ||
            getQuestStatus(compiledNarrative, state.narrative, 'lantern-quest') !== 'active'
          )
            return state;
          const opened = applyNarrativeIntent(compiledNarrative, state.narrative, {
            type: 'open-dialogue',
            dialogueId: 'village-story',
          });
          if (!opened) return state;
          const narrative = applyNarrativeIntent(compiledNarrative, opened, {
            type: 'choose',
            choiceId: 'visit-guardian',
          });
          return narrative ? { ...state, narrative, lastInteractionTarget: 'guardian' } : state;
        }

        const triggerByTarget: Partial<Record<GardenTargetId, string>> = {
          'seed-basket': 'find-garden-seed',
          'planting-bed': 'plant-garden-seed',
          'clue-stone': 'find-lantern-clue',
        };
        const triggerId = triggerByTarget[target.id];
        if (triggerId === 'find-garden-seed') {
          if (
            getFact(state.narrative, 'story-path') !== 'gardener' ||
            getQuestStatus(compiledNarrative, state.narrative, 'gardener-quest') !== 'active'
          )
            return state;
          const narrative = applyNarrativeIntent(compiledNarrative, state.narrative, {
            type: 'trigger',
            triggerId,
          });
          if (!narrative) return state;
          const gameplay = createStartingGrant(compiledGameplay, state.gameplay, 'garden-seed', {
            items: [{ itemId: 'special-seed', quantity: 1 }],
          });
          return gameplay
            ? { ...state, narrative, gameplay, lastInteractionTarget: target.id }
            : state;
        }

        if (triggerId === 'plant-garden-seed') {
          if (
            getFact(state.narrative, 'story-path') !== 'gardener' ||
            getFact(state.narrative, 'seed-found') !== true ||
            getQuestStatus(compiledNarrative, state.narrative, 'gardener-quest') !== 'active'
          )
            return state;
          const narrativeResult = transitionNarrative(compiledNarrative, state.narrative, {
            type: 'trigger',
            triggerId,
            playthroughId: state.narrative.playthroughId,
            expectedRevision: state.narrative.revision,
          });
          if (!narrativeResult.accepted) return state;
          const consumed = transitionGameplay(compiledGameplay, state.gameplay, {
            type: 'consume-item',
            itemId: 'special-seed',
            quantity: 1,
            playthroughId: state.gameplay.playthroughId,
            expectedRevision: state.gameplay.revision,
          });
          if (!consumed.accepted) return state;
          const rewarded = createStartingGrant(
            compiledGameplay,
            consumed.state,
            'garden-restoration',
            {
              experience: [{ characterId: 'garden-hero', amount: 24 }],
              items: [
                { itemId: 'garden-reward', quantity: 1 },
                { itemId: 'lantern-charm', quantity: 1 },
              ],
              equipment: [{ characterId: 'garden-hero', itemId: 'lantern-charm', slotId: 'charm' }],
            },
          );
          if (!rewarded) return state;
          const narrative = finishAvailableEnding(compiledNarrative, narrativeResult.state);
          if (!narrative) return state;
          return {
            ...state,
            narrative,
            gameplay: rewarded,
            lastInteractionTarget: target.id,
          };
        }

        if (triggerId === 'find-lantern-clue') {
          if (
            getFact(state.narrative, 'story-path') !== 'lantern' ||
            getQuestStatus(compiledNarrative, state.narrative, 'lantern-quest') !== 'active'
          )
            return state;
          const narrative = applyNarrativeIntent(compiledNarrative, state.narrative, {
            type: 'trigger',
            triggerId,
          });
          return narrative ? { ...state, narrative, lastInteractionTarget: target.id } : state;
        }

        return { ...state, lastInteractionTarget: target.id, interactionNotice: null };
      }

      return state;
    },
  });

  return Object.assign(runtime, { compiledNarrative, compiledShrineNarrative, compiledGameplay });
}

function chooseShrinePuzzle(
  compiledNarrative: ReturnType<typeof compileNarrative>,
  compiledGameplay: ReturnType<typeof compileGameplay>,
  state: GardenState,
  command: Extract<GardenCommand, { type: 'SHRINE_PUZZLE_CHOICE' }>,
): GardenState {
  const mechanism = getGardenTarget('spring-mechanism');
  const narrative = state.shrineNarrative;
  const allClues = narrative
    ? ['water', 'light', 'growth'].every(
        (clue) => getFact(narrative, `${clue}-clue-found`) === true,
      )
    : false;
  if (
    state.mapId !== 'forgotten-shrine' ||
    !mechanism ||
    state.anchorId !== mechanism.anchorId ||
    state.lastInteractionTarget !== 'spring-mechanism' ||
    !narrative ||
    !allClues ||
    narrative.endingId ||
    command.attemptId !== state.puzzleAttemptId ||
    !['water', 'light', 'growth'].includes(command.symbol)
  )
    return state;

  const sequence = ['water', 'light', 'growth'];
  if (command.symbol !== sequence[state.puzzleProgress])
    return {
      ...state,
      puzzleProgress: 0,
      puzzleFeedback: 'retry',
      puzzleAttemptId: state.puzzleAttemptId + 1,
    };

  const nextProgress = state.puzzleProgress + 1;
  if (nextProgress < sequence.length)
    return {
      ...state,
      puzzleProgress: nextProgress,
      puzzleFeedback: null,
      puzzleAttemptId: state.puzzleAttemptId + 1,
    };

  const restored = applyNarrativeIntent(compiledNarrative, narrative, {
    type: 'trigger',
    triggerId: 'restore-forgotten-spring',
  });
  if (!restored) return state;
  const opened = applyNarrativeIntent(compiledNarrative, restored, {
    type: 'open-dialogue',
    dialogueId: 'spring-restored',
  });
  if (!opened) return state;
  const completed = applyNarrativeIntent(compiledNarrative, opened, { type: 'finish' });
  if (!completed) return state;

  const reward = applyGameplayGrant(compiledGameplay, state.gameplay, {
    playthroughId: state.gameplay.playthroughId,
    expectedRevision: state.gameplay.revision,
    rewardId: 'shrine-restoration',
    experience: [{ characterId: 'garden-hero', amount: 12 }],
  });
  if (!reward.accepted) return state;

  return {
    ...state,
    shrineNarrative: completed,
    gameplay: reward.state,
    puzzleProgress: sequence.length,
    puzzleFeedback: null,
    puzzleAttemptId: state.puzzleAttemptId + 1,
  };
}

function isShrineStateConsistent(narrative: NarrativeState, gameplay: GameplayState): boolean {
  const restored = getFact(narrative, 'spring-restored') === true;
  const hasReward = gameplay.appliedRewardIds.includes('shrine-restoration');
  if (restored !== hasReward) return false;
  if (!restored && narrative.endingId !== null) return false;
  if (restored && narrative.quests['forgotten-spring-quest'] !== 'completed') return false;
  if (restored !== (narrative.endingId === 'ending-spring-restored')) return false;
  if (restored && (gameplay.characterProgress['garden-hero']?.experience ?? 0) < 36) return false;
  return true;
}

function applyBattleAction(
  compiledNarrative: ReturnType<typeof compileNarrative>,
  compiledGameplay: ReturnType<typeof compileGameplay>,
  state: GardenState,
  command: Extract<GardenCommand, { type: 'BATTLE_ACTION' }>,
): GardenState {
  const encounter = state.gameplay.encounter;
  if (
    state.mapId !== 'garden' ||
    command.playthroughId !== state.gameplay.playthroughId ||
    command.playthroughId !== state.narrative.playthroughId ||
    command.expectedRevision !== state.gameplay.revision ||
    !encounter ||
    encounter.outcome !== null ||
    encounter.instanceId !== command.encounterInstanceId ||
    encounter.definitionId !== 'guardian-trial'
  )
    return state;

  const intent = command.intent;
  const gameplayCommand: GameplayCommand = {
    ...intent,
    playthroughId: state.gameplay.playthroughId,
    expectedRevision: state.gameplay.revision,
    encounterInstanceId: encounter.instanceId,
  };
  const result = transitionGameplay(compiledGameplay, state.gameplay, gameplayCommand);
  if (!result.accepted) return state;

  if (result.state.encounter?.outcome === null || result.state.encounter === null)
    return { ...state, gameplay: result.state };

  const marker = result.state.outcomeMarkers.find(
    (candidate) => candidate.encounterInstanceId === encounter.instanceId,
  );
  const priorMarker = state.gameplay.outcomeMarkers.some(
    (candidate) => candidate.encounterInstanceId === encounter.instanceId,
  );
  const encounterDefinition = compiledGameplay.definition.encounters.find(
    (candidate) => candidate.id === 'guardian-trial',
  );
  if (!marker || priorMarker || !encounterDefinition) return state;
  const authoredMapping = encounterDefinition.outcomeMappings.find(
    (candidate) => candidate.outcome === marker.outcome,
  );
  if (authoredMapping?.consequenceId !== marker.consequenceId) return state;
  const triggerId = consequenceTriggers[marker.consequenceId];
  if (!triggerId) return state;

  const narrativeResult = transitionNarrative(compiledNarrative, state.narrative, {
    type: 'trigger',
    triggerId,
    playthroughId: state.narrative.playthroughId,
    expectedRevision: state.narrative.revision,
  });
  if (!narrativeResult.accepted) return state;

  let narrative = narrativeResult.state;
  if (marker.outcome === 'victory') {
    const finished = finishAvailableEnding(compiledNarrative, narrative);
    if (!finished) return state;
    narrative = finished;
  }
  return { ...state, narrative, gameplay: result.state };
}

export function getGardenProgress(runtime: GardenRuntime, state: GardenState) {
  return {
    level: getCharacterLevel(runtime.compiledGameplay, state.gameplay, 'garden-hero'),
    abilities: getUnlockedAbilityIds(runtime.compiledGameplay, state.gameplay, 'garden-hero'),
    attributes: getCharacterAttributes(runtime.compiledGameplay, state.gameplay, 'garden-hero'),
  };
}

export interface GardenChapterProgress {
  readonly activeChapterId: 'chapter-garden-awakening' | 'chapter-forgotten-shrine';
  readonly localChapterId: 'chapter-garden-awakening' | 'chapter-forgotten-shrine';
  readonly quest: {
    readonly id: 'gardener-quest' | 'lantern-quest' | 'forgotten-spring-quest' | null;
    readonly status: 'active' | 'completed' | 'failed' | 'cancelled' | null;
  };
  readonly completedChapters: readonly {
    readonly chapterId: 'chapter-garden-awakening' | 'chapter-forgotten-shrine';
    readonly outcomeId: 'ending-garden' | 'ending-lantern' | 'ending-spring-restored';
  }[];
  readonly unlockedChapterIds: readonly ('chapter-garden-awakening' | 'chapter-forgotten-shrine')[];
  readonly nextChapterId: 'chapter-forgotten-shrine' | null;
  readonly finalAdventureCompleted: boolean;
}

/** Derives durable chapter progression from the two terminal narrative contracts. */
export function getGardenChapterProgress(state: GardenState): GardenChapterProgress {
  const chapterOneOutcome = resolveChapterOneOutcome(state.narrative, state.gameplay);
  const shrineOutcome = state.shrineNarrative?.endingId ?? null;
  const completedChapters: GardenChapterProgress['completedChapters'][number][] = [];
  if (chapterOneOutcome === 'ending-garden' || chapterOneOutcome === 'ending-lantern')
    completedChapters.push({
      chapterId: 'chapter-garden-awakening',
      outcomeId: chapterOneOutcome,
    });
  if (shrineOutcome === 'ending-spring-restored')
    completedChapters.push({
      chapterId: 'chapter-forgotten-shrine',
      outcomeId: shrineOutcome,
    });

  const storyPath = getFact(state.narrative, 'story-path');
  const chapterOneQuestId: 'gardener-quest' | 'lantern-quest' | null =
    storyPath === 'gardener' ? 'gardener-quest' : storyPath === 'lantern' ? 'lantern-quest' : null;
  const activeChapterId = state.shrineNarrative ? 'chapter-forgotten-shrine' : 'chapter-garden-awakening';
  const localChapterId =
    state.mapId === 'forgotten-shrine' ? 'chapter-forgotten-shrine' : 'chapter-garden-awakening';
  const quest =
    activeChapterId === 'chapter-forgotten-shrine'
      ? {
          id: state.shrineNarrative ? ('forgotten-spring-quest' as const) : null,
          status: (state.shrineNarrative?.quests['forgotten-spring-quest'] ?? null) as
            'active' | 'completed' | 'failed' | 'cancelled' | null,
        }
      : {
          id: chapterOneQuestId,
          status: chapterOneQuestId ? (state.narrative.quests[chapterOneQuestId] ?? null) : null,
        };
  const unlockedChapterIds: GardenChapterProgress['unlockedChapterIds'][number][] = [
    'chapter-garden-awakening',
  ];
  if (resolveChapterOneOutcome(state.narrative, state.gameplay)) unlockedChapterIds.push('chapter-forgotten-shrine');

  return {
    activeChapterId,
    localChapterId,
    quest,
    completedChapters,
    unlockedChapterIds,
    nextChapterId:
      resolveChapterOneOutcome(state.narrative, state.gameplay) && !state.shrineNarrative
        ? 'chapter-forgotten-shrine'
        : null,
    finalAdventureCompleted: false,
  };
}
