import { describe, expect, it } from 'vitest';
import { compileNarrative, validateNarrative } from 'waypoint-rpg-narrative';
import { gardenShrineNarrativeDefinition } from './shrine-story.js';

describe('Forgotten Shrine narrative', () => {
  it('validates and compiles the Persian chapter definition', () => {
    const validation = validateNarrative(gardenShrineNarrativeDefinition);
    expect(validation).toMatchObject({ ok: true, diagnostics: [] });
    expect(() => compileNarrative(gardenShrineNarrativeDefinition)).not.toThrow();
  });

  it('uses stable chapter identifiers and tells the water, light, growth order', () => {
    const definition = gardenShrineNarrativeDefinition;
    expect(definition.id).toBe('forgotten-shrine-adventure');
    expect(definition.compatibilityVersion).toBe('garden-shrine-v1');
    expect(definition.entryDialogueId).toBe('shrine-introduction');
    expect(definition.quests.map((quest) => quest.id)).toEqual(['forgotten-spring-quest']);

    const authoredText = definition.dialogues
      .flatMap((dialogue) => dialogue.nodes)
      .flatMap((node) => [node.text.fa, ...(node.choices ?? []).map((choice) => choice.label.fa)])
      .join(' ');
    expect(authoredText).toContain('آب');
    expect(authoredText).toContain('نور');
    expect(authoredText).toContain('رویش');
    expect(authoredText).toContain('آب، نور، رویش');

    const endings = definition.dialogues
      .flatMap((dialogue) => dialogue.nodes)
      .filter((node) => node.terminal)
      .map((node) => node.endingId);
    expect(endings).toEqual(['ending-spring-restored']);
    expect(definition.triggers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'record-water-inscription' }),
        expect.objectContaining({ id: 'record-light-inscription' }),
        expect.objectContaining({ id: 'record-growth-inscription' }),
        expect.objectContaining({ id: 'restore-forgotten-spring' }),
      ]),
    );
  });
});
