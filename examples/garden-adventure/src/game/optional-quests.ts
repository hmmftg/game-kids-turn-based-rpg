import type { GameplayState } from 'waypoint-rpg-gameplay';
import {
  compileNarrative,
  createNarrativeState,
  decodeNarrativeState,
  evaluateCondition,
  getFact,
  transitionNarrative,
  type NarrativeCommand,
  type NarrativeState,
  type QuestStatus,
} from 'waypoint-rpg-narrative';
import { optionalCopy } from '../content/fa/optional.js';
import {
  gardenOptionalNarrativeDefinition,
  optionalActions,
  optionalQuestIds,
  type OptionalActionId,
  type OptionalQuestId,
} from '../content/optional-story.js';
import type { GardenMapId, GardenTargetId } from '../world/world.js';
import { resolveChapterOneOutcome } from './chapter-outcome.js';

export interface OptionalContext {
  readonly narrative: NarrativeState;
  readonly shrineNarrative: NarrativeState | null;
  readonly gameplay: GameplayState;
  readonly optionalNarrative: NarrativeState;
}

export interface OptionalInteraction {
  readonly token: string;
  readonly targetId: GardenTargetId;
  readonly mapId: GardenMapId;
  readonly anchorId: string;
  readonly playthroughId: string;
  readonly revision: number;
  readonly acknowledgment: OptionalActionId | null;
}

export const compiledOptionalNarrative = compileNarrative(gardenOptionalNarrativeDefinition);

export function createOptionalNarrative(playthroughId: string): NarrativeState {
  return createNarrativeState(compiledOptionalNarrative, playthroughId);
}

export function optionalQuestUnlocked(context: OptionalContext, id: OptionalQuestId): boolean {
  if (!resolveChapterOneOutcome(context.narrative, context.gameplay)) return false;
  return (
    id === 'gardeners-keepsake' ||
    (context.shrineNarrative?.endingId === 'ending-spring-restored' &&
      getFact(context.shrineNarrative, 'spring-restored') === true)
  );
}

function transition(
  state: NarrativeState,
  intent:
    | { readonly type: 'open-dialogue'; readonly dialogueId: string }
    | { readonly type: 'choose'; readonly choiceId: string }
    | { readonly type: 'close-dialogue' },
): NarrativeState | null {
  const result = transitionNarrative(compiledOptionalNarrative, state, {
    ...intent,
    playthroughId: state.playthroughId,
    expectedRevision: state.revision,
  } as NarrativeCommand);
  return result.accepted ? result.state : null;
}

/** All cursors are local to the transaction; only the closed result can become durable. */
export function applyOptionalAction(
  context: OptionalContext,
  actionId: string,
  targetId?: GardenTargetId,
): NarrativeState | null {
  const action = optionalActions.find((candidate) => candidate.id === actionId);
  const state = context.optionalNarrative;
  if (
    !action ||
    (targetId !== undefined && action.targetId !== targetId) ||
    !optionalQuestUnlocked(context, action.questId) ||
    state.playthroughId !== context.gameplay.playthroughId ||
    state.activeDialogue ||
    state.suspendedDialogue ||
    state.endingId ||
    state.appliedChoiceIds.includes(actionId) ||
    !evaluateCondition(action.when, state)
  )
    return null;
  const opened = transition(state, {
    type: 'open-dialogue',
    dialogueId: 'optional-' + action.id,
  });
  const chosen = opened ? transition(opened, { type: 'choose', choiceId: action.id }) : null;
  return chosen ? transition(chosen, { type: 'close-dialogue' }) : null;
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  if (value !== null && typeof value === 'object')
    return (
      '{' +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => JSON.stringify(key) + ':' + stableJson(item))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}

/** Replay the finite, ordered one-time actions to reject impossible facts or quest history. */
export function decodeOptionalNarrative(
  value: unknown,
  context: Omit<OptionalContext, 'optionalNarrative'>,
): NarrativeState | null {
  const decoded = decodeNarrativeState(compiledOptionalNarrative, value);
  if (!decoded.ok || decoded.state.playthroughId !== context.gameplay.playthroughId) return null;
  let replayed = createOptionalNarrative(context.gameplay.playthroughId);
  for (const actionId of decoded.state.appliedChoiceIds) {
    const next = applyOptionalAction({ ...context, optionalNarrative: replayed }, actionId);
    if (!next) return null;
    replayed = next;
  }
  return stableJson(replayed) === stableJson(decoded.state) ? decoded.state : null;
}

export function getOptionalConversation(context: OptionalContext, targetId: GardenTargetId) {
  const state = context.optionalNarrative;
  const outcome = resolveChapterOneOutcome(context.narrative, context.gameplay);
  const restored = optionalQuestUnlocked(context, 'trail-of-water');
  const status = (id: OptionalQuestId) => state.quests[id];
  const found = (key: string) => getFact(state, key) === true;
  const actions = optionalActions
    .filter(
      (action) =>
        action.targetId === targetId &&
        optionalQuestUnlocked(context, action.questId) &&
        !state.appliedChoiceIds.includes(action.id) &&
        evaluateCondition(action.when, state),
    )
    .map((action) => ({ id: action.id, label: optionalCopy.actions[action.id] }));
  const outcomeText =
    outcome === 'ending-garden'
      ? optionalCopy.tree
      : outcome === 'ending-lantern'
        ? optionalCopy.lantern
        : '';
  const interpretation = getFact(state, 'stone-interpretation');
  const remembered =
    interpretation === 'welcome'
      ? optionalCopy.welcome
      : interpretation === 'sharing'
        ? optionalCopy.sharing
        : '';
  let text: string;
  switch (targetId) {
    case 'gardener':
      if (!outcome) return null;
      text =
        outcomeText +
        ' ' +
        (status('gardeners-keepsake') === 'completed'
          ? optionalCopy.keepsakeThanks
          : status('gardeners-keepsake') === 'active'
            ? found('keepsake-found')
              ? optionalCopy.keepsakeFound
              : optionalCopy.keepsakeSearch
            : optionalCopy.keepsakeOffer);
      break;
    case 'traveler':
      if (!outcome) return null;
      text = [outcomeText, restored ? optionalCopy.spring : optionalCopy.traveler, remembered]
        .filter(Boolean)
        .join(' ');
      break;
    case 'guardian':
      if (!outcome) return null;
      text = outcome === 'ending-lantern' ? optionalCopy.guardian : optionalCopy.guardianOther;
      break;
    case 'shrine-keeper':
      if (!restored) return null;
      text = [
        status('trail-of-water') === 'completed' ? optionalCopy.watered : optionalCopy.keeper,
        actions.some((action) => action.id === 'interpret-welcome')
          ? optionalCopy.interpret
          : remembered,
      ]
        .filter(Boolean)
        .join(' ');
      break;
    case 'keepsake-marker':
      text =
        !outcome || !status('gardeners-keepsake')
          ? optionalCopy.locked
          : optionalCopy.keepsakeFound;
      break;
    case 'shrine-water-outlet':
      text = restored && status('trail-of-water') ? optionalCopy.outlet : optionalCopy.locked;
      break;
    case 'garden-water-channel':
      text = !restored
        ? optionalCopy.locked
        : found('secondary-channel-restored')
          ? optionalCopy.watered
          : optionalCopy.channel;
      break;
    case 'shrine-history-inscription':
      text = restored ? optionalCopy.history : optionalCopy.locked;
      break;
    case 'shrine-carved-gate':
      text = restored && status('message-of-stones') ? optionalCopy.gate : optionalCopy.locked;
      break;
    case 'shrine-carved-bowl':
      text = restored && status('message-of-stones') ? optionalCopy.bowl : optionalCopy.locked;
      break;
    default:
      return null;
  }
  return { text, actions };
}

export interface OptionalQuestJournalEntry {
  readonly id: OptionalQuestId;
  readonly title: string;
  readonly status: QuestStatus;
  readonly objective: string;
}

export function getOptionalQuestJournal(
  context: OptionalContext,
): readonly OptionalQuestJournalEntry[] {
  const state = context.optionalNarrative;
  const found = (key: string) => getFact(state, key) === true;
  return optionalQuestIds
    .filter((id) => optionalQuestUnlocked(context, id))
    .map((id) => {
      const status: QuestStatus = state.quests[id] ?? 'available';
      const objective =
        status === 'completed'
          ? optionalCopy.objectives.completed
          : id === 'gardeners-keepsake'
            ? status === 'available'
              ? optionalCopy.objectives.keepsakeAvailable
              : found('keepsake-found')
                ? optionalCopy.objectives.keepsakeReturn
                : optionalCopy.objectives.keepsakeActive
            : id === 'trail-of-water'
              ? status === 'available'
                ? optionalCopy.objectives.waterAvailable
                : !found('outlet-read')
                  ? optionalCopy.objectives.waterOutlet
                  : !found('channel-read')
                    ? optionalCopy.objectives.waterChannel
                    : optionalCopy.objectives.waterClear
              : status === 'available'
                ? optionalCopy.objectives.stonesAvailable
                : found('gate-read') && found('bowl-read')
                  ? optionalCopy.objectives.stonesReturn
                  : optionalCopy.objectives.stonesRead;
      return { id, title: optionalCopy.quests[id], status, objective };
    });
}
