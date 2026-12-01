# Shahnameh design bible — draft v1

## Creative identity

Working title: **میراث سیمرغ — پیش‌درآمد باغ قصه‌ها** (Legacy of the Simurgh).
Garden of Stories remains the sole flagship sample. It is an original,
Persian-first, family-friendly adventure about an unnamed young traveler
discovering heroic memories, not a reconstruction of Ferdowsi's chronology.
The narrator opens memories of different eras; the game does not claim that
all the heroes coexist in the same historical moment.

Themes: خرد، داد، دلیری، مهر، وفاداری. Courage includes asking for help,
accepting a mistake, protecting others and exercising restraint. Do not equate
virtue with combat or treat cultural identity as enemy affiliation.

## Literary anchors

- [Zāl, Encyclopaedia Iranica](https://www.iranicaonline.org/articles/zal/):
  Sām abandons his white-haired infant on Alborz; Simurgh raises him; Sām later
  repents and retrieves him.
- [Simorḡ, Encyclopaedia Iranica](https://www.iranicaonline.org/articles/simorg/):
  the protective Simurgh gives Zāl a feather through which he can seek her
  aid. The benevolent bird is distinct in this adaptation from the adverse
  Simurgh episode in Esfandiyār's exploits.
- [Haft Ḵᵛān, Encyclopaedia Iranica](https://www.iranicaonline.org/articles/haft-kan/):
  a wild ram guides Rostam to water in his second trial. The Garden shrine,
  ordered water/light/growth puzzle and irrigation quests remain original
  fiction, not a claim about the original episode.

Read the primary Persian text and obtain a Persian literary review before
approving further episodes. Use prose retellings or explicitly original
dialogue; do not fabricate Ferdowsi quotations. Sources listed above support
the draft retellings, not the invented wording.

## Initial narrative placement (pending approval)

| Scene                        | Draft lines                             | Intended role                                                               |
| ---------------------------- | --------------------------------------- | --------------------------------------------------------------------------- |
| New adventure prologue       | prologue-01, zal-01, zal-02, simurgh-01 | Introduce the fictional story garden and a legendary memory of Zāl.         |
| Existing village choice      | garden-01                               | Preserve either original Chapter 1 path.                                    |
| Shrine discovery             | spring-01, spring-02                    | Connect the fictional spring with Rostam's second trial without conflation. |
| Post-Shrine trial invitation | simurgh-02                              | Motivate the future tactical trial through wisdom and aid.                  |

This is a review-only proposal, not a gameplay hook implementation. Do not
change the existing story IDs, chapter outcomes, optional quest facts, saves,
geometry or original reward contracts for the pilot. Siyavash, Kaveh,
Gordafarid and additional episodes are later research candidates, not approved
content. Persian manuscript-inspired color and ornament guide Phase 7.4;
external model rights and actual asset budgets remain separate gates.

## Voice direction

Narrator (نقال): deliberate, clear Persian, warm oral storytelling, pauses
between ideas; avoid shouting and exaggerated archaic diction. Simurgh:
unhurried, protective, majestic, distinct but intelligible. The draft uses
synthetic eSpeak Persian with different rates and pitches, not professional
performances or cloned voices. The optional local Piper adapter permits two
supplied voice models. Check model cards, source dataset terms and rights
before approving any audio for distribution; no neural model or license is
approved by this pilot.

## Approval contract

The manifest is the single source for the draft text. Stable line IDs, source
references, text hashes and audio hashes tie the review to its revision.
Review the literary accuracy, wording, pronunciation, pacing and age
suitability. The review page exports feedback, not production approval.
After revisions and explicit content/voice approval, implement game-owned
narration hooks, bundled reviewed audio, subtitles, user-triggered playback,
mute/volume, skip/cancel on scene changes and offline cache validation. No
runtime TTS calls, remote inference, analytics, new account or paid dependency.
Never commit the unapproved WAVs to public game assets.
