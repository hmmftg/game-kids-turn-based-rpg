import type { NarrativeDefinition } from 'waypoint-rpg-narrative';

/** Persian-first dialogue and committed clues for the Forgotten Shrine chapter. */
export const gardenShrineNarrativeDefinition: NarrativeDefinition = {
  schemaVersion: 1,
  id: 'forgotten-shrine-adventure',
  contentVersion: '1.0.0',
  compatibilityVersion: 'garden-shrine-v1',
  defaultLocale: 'fa',
  entryDialogueId: 'shrine-introduction',
  dialogues: [
    {
      id: 'shrine-introduction',
      entryNodeId: 'first-spring',
      exitPolicy: 'allowed',
      nodes: [
        {
          id: 'first-spring',
          speakerId: 'village-guide',
          text: {
            fa: 'درختی که در باغ رویید، یاد چشمه را بیدار کرده است. رد باریکی از آب به این نیایشگاه می‌رسد؛ شاید راز آن راهی تازه برای زندگی باغ نشان دهد.',
          },
          closesDialogue: true,
        },
      ],
    },
    {
      id: 'shrine-introduction-lantern',
      entryNodeId: 'lantern-remembers-water',
      exitPolicy: 'allowed',
      nodes: [
        {
          id: 'lantern-remembers-water',
          speakerId: 'village-guide',
          text: {
            fa: 'نور فانوسی که در باغ روشن شد، راه این نیایشگاه را نشان می‌دهد. شاید راز چشمه بتواند باغ را برای همیشه سیراب کند.',
          },
          closesDialogue: true,
        },
      ],
    },
    {
      id: 'shrine-keeper',
      entryNodeId: 'keeper-welcome',
      exitPolicy: 'allowed',
      nodes: [
        {
          id: 'keeper-welcome',
          speakerId: 'shrine-keeper',
          text: {
            fa: 'خوش آمدی. این چشمه روزگاری باغ را سیراب می‌کرد. نشانه‌ها می‌گویند: آب، نور، رویش؛ این ترتیب راه چشمه است.',
          },
          closesDialogue: true,
        },
      ],
    },
    {
      id: 'water-inscription',
      entryNodeId: 'water-clue',
      exitPolicy: 'allowed',
      nodes: [
        {
          id: 'water-clue',
          speakerId: 'shrine-inscription',
          text: { fa: 'نخستین نشانه از آب می‌گوید: هر راه زندگی از قطره‌ای روشن آغاز می‌شود.' },
          closesDialogue: true,
        },
      ],
    },
    {
      id: 'light-inscription',
      entryNodeId: 'light-clue',
      exitPolicy: 'allowed',
      nodes: [
        {
          id: 'light-clue',
          speakerId: 'shrine-inscription',
          text: { fa: 'دومین نشانه می‌گوید: نور، آب را به سوی بذرهای چشم‌به‌راه راهنمایی می‌کند.' },
          closesDialogue: true,
        },
      ],
    },
    {
      id: 'growth-inscription',
      entryNodeId: 'growth-clue',
      exitPolicy: 'allowed',
      nodes: [
        {
          id: 'growth-clue',
          speakerId: 'shrine-inscription',
          text: { fa: 'سومین نشانه می‌گوید: پس از آب و نور، رویش باغ را دوباره سرسبز می‌کند.' },
          closesDialogue: true,
        },
      ],
    },
    {
      id: 'spring-restored',
      entryNodeId: 'spring-ending',
      exitPolicy: 'allowed',
      nodes: [
        {
          id: 'spring-ending',
          speakerId: 'shrine-keeper',
          text: {
            fa: 'چشمه دوباره جاری شد. آب، نور و رویش کنار هم راه خانه را به سوی باغ پیدا کردند.',
          },
          when: { op: 'flag', key: 'spring-restored', equals: true },
          terminal: true,
          endingId: 'ending-spring-restored',
        },
      ],
    },
  ],
  quests: [
    {
      id: 'forgotten-spring-quest',
      prerequisites: { op: 'flag', key: 'shrine-journey-started', equals: true },
      stepIds: ['water-clue', 'light-clue', 'growth-clue', 'spring-restored'],
    },
  ],
  triggers: [
    {
      id: 'begin-forgotten-spring-quest',
      effects: [
        { op: 'set-flag', key: 'shrine-journey-started', value: true },
        { op: 'start-quest', questId: 'forgotten-spring-quest' },
      ],
    },
    {
      id: 'record-water-inscription',
      when: { op: 'quest-status', questId: 'forgotten-spring-quest', status: 'active' },
      effects: [{ op: 'set-flag', key: 'water-clue-found', value: true }],
    },
    {
      id: 'record-light-inscription',
      when: { op: 'quest-status', questId: 'forgotten-spring-quest', status: 'active' },
      effects: [{ op: 'set-flag', key: 'light-clue-found', value: true }],
    },
    {
      id: 'record-growth-inscription',
      when: { op: 'quest-status', questId: 'forgotten-spring-quest', status: 'active' },
      effects: [{ op: 'set-flag', key: 'growth-clue-found', value: true }],
    },
    {
      id: 'restore-forgotten-spring',
      when: {
        op: 'all',
        conditions: [
          { op: 'flag', key: 'water-clue-found', equals: true },
          { op: 'flag', key: 'light-clue-found', equals: true },
          { op: 'flag', key: 'growth-clue-found', equals: true },
          { op: 'quest-status', questId: 'forgotten-spring-quest', status: 'active' },
        ],
      },
      effects: [
        { op: 'set-flag', key: 'spring-restored', value: true },
        { op: 'complete-quest', questId: 'forgotten-spring-quest' },
      ],
    },
  ],
};
