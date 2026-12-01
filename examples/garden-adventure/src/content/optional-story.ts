import type {
  NarrativeCondition,
  NarrativeDefinition,
  NarrativeEffect,
} from 'waypoint-rpg-narrative';
import type { GardenTargetId } from '../world/world.js';
import { optionalCopy } from './fa/optional.js';

export const optionalQuestIds = [
  'gardeners-keepsake',
  'trail-of-water',
  'message-of-stones',
] as const;
export type OptionalQuestId = (typeof optionalQuestIds)[number];
export type OptionalActionId = keyof typeof optionalCopy.actions;

interface OptionalAction {
  readonly id: OptionalActionId;
  readonly questId: OptionalQuestId;
  readonly targetId: GardenTargetId;
  readonly when: NarrativeCondition;
  readonly effects: readonly NarrativeEffect[];
}

const active = (questId: OptionalQuestId): NarrativeCondition => ({
  op: 'quest-status',
  questId,
  status: 'active',
});
const completed = (questId: OptionalQuestId): NarrativeCondition => ({
  op: 'quest-status',
  questId,
  status: 'completed',
});
const not = (condition: NarrativeCondition): NarrativeCondition => ({ op: 'not', condition });
const all = (...conditions: NarrativeCondition[]): NarrativeCondition => ({
  op: 'all',
  conditions,
});
const flag = (key: string, equals = true): NarrativeCondition => ({ op: 'flag', key, equals });
const start = (questId: OptionalQuestId): NarrativeEffect => ({ op: 'start-quest', questId });
const finish = (questId: OptionalQuestId): NarrativeEffect => ({ op: 'complete-quest', questId });
const mark = (key: string): NarrativeEffect => ({ op: 'set-flag', key, value: true });
const available = (id: OptionalQuestId) => all(not(active(id)), not(completed(id)));

export const optionalActions: readonly OptionalAction[] = [
  {
    id: 'accept-keepsake',
    questId: 'gardeners-keepsake',
    targetId: 'gardener',
    when: available('gardeners-keepsake'),
    effects: [start('gardeners-keepsake')],
  },
  {
    id: 'discover-keepsake',
    questId: 'gardeners-keepsake',
    targetId: 'keepsake-marker',
    when: all(active('gardeners-keepsake'), flag('keepsake-found', false)),
    effects: [mark('keepsake-found')],
  },
  {
    id: 'report-keepsake',
    questId: 'gardeners-keepsake',
    targetId: 'gardener',
    when: all(active('gardeners-keepsake'), flag('keepsake-found')),
    effects: [finish('gardeners-keepsake')],
  },
  {
    id: 'accept-water',
    questId: 'trail-of-water',
    targetId: 'shrine-keeper',
    when: available('trail-of-water'),
    effects: [start('trail-of-water')],
  },
  {
    id: 'inspect-outlet',
    questId: 'trail-of-water',
    targetId: 'shrine-water-outlet',
    when: all(active('trail-of-water'), flag('outlet-read', false)),
    effects: [mark('outlet-read')],
  },
  {
    id: 'inspect-channel',
    questId: 'trail-of-water',
    targetId: 'garden-water-channel',
    when: all(active('trail-of-water'), flag('outlet-read'), flag('channel-read', false)),
    effects: [mark('channel-read')],
  },
  {
    id: 'clear-channel',
    questId: 'trail-of-water',
    targetId: 'garden-water-channel',
    when: all(active('trail-of-water'), flag('outlet-read'), flag('channel-read')),
    effects: [mark('secondary-channel-restored'), finish('trail-of-water')],
  },
  {
    id: 'start-history',
    questId: 'message-of-stones',
    targetId: 'shrine-history-inscription',
    when: available('message-of-stones'),
    effects: [start('message-of-stones')],
  },
  {
    id: 'read-gate',
    questId: 'message-of-stones',
    targetId: 'shrine-carved-gate',
    when: all(active('message-of-stones'), flag('gate-read', false)),
    effects: [mark('gate-read')],
  },
  {
    id: 'read-bowl',
    questId: 'message-of-stones',
    targetId: 'shrine-carved-bowl',
    when: all(active('message-of-stones'), flag('bowl-read', false)),
    effects: [mark('bowl-read')],
  },
  {
    id: 'interpret-welcome',
    questId: 'message-of-stones',
    targetId: 'shrine-keeper',
    when: all(active('message-of-stones'), flag('gate-read'), flag('bowl-read')),
    effects: [
      { op: 'set-fact', key: 'stone-interpretation', value: 'welcome' },
      finish('message-of-stones'),
    ],
  },
  {
    id: 'interpret-water',
    questId: 'message-of-stones',
    targetId: 'shrine-keeper',
    when: all(active('message-of-stones'), flag('gate-read'), flag('bowl-read')),
    effects: [
      { op: 'set-fact', key: 'stone-interpretation', value: 'sharing' },
      finish('message-of-stones'),
    ],
  },
];

export const gardenOptionalNarrativeDefinition: NarrativeDefinition = {
  schemaVersion: 1,
  id: 'garden-optional-stories',
  contentVersion: '1.0.0',
  compatibilityVersion: 'garden-optional-v1',
  defaultLocale: 'fa',
  entryDialogueId: 'optional-accept-keepsake',
  facts: [
    ...[
      'keepsake-found',
      'outlet-read',
      'channel-read',
      'secondary-channel-restored',
      'gate-read',
      'bowl-read',
    ].map((key) => ({ key, type: 'boolean' as const, default: false })),
    { key: 'stone-interpretation', type: 'string', default: '' },
  ],
  quests: optionalQuestIds.map((id) => ({ id })),
  dialogues: optionalActions.map((action) => ({
    id: 'optional-' + action.id,
    entryNodeId: action.id + '-offer',
    exitPolicy: 'allowed',
    nodes: [
      {
        id: action.id + '-offer',
        speakerId: action.targetId,
        text: { fa: optionalCopy.actions[action.id] },
        choices: [
          {
            id: action.id,
            label: { fa: optionalCopy.actions[action.id] },
            targetNodeId: action.id + '-done',
            when: action.when,
            effects: action.effects,
          },
        ],
      },
      {
        id: action.id + '-done',
        speakerId: action.targetId,
        text: { fa: optionalCopy.responses[action.id] },
        closesDialogue: true,
      },
    ],
  })),
};
