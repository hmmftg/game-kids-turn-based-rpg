# Phase 7.3 — Tactical gameplay and character progression

Status: in progress, baseline stabilization only. Tactical content is not implemented or accepted.

## Baseline and entry gate

Reviewed main `23c86340ff41121eb6c737ba3c63f917bef4b63d`, the merge of PR #133. The independent Garden, Mahalle and framework consumers passed. Garden development Strict Mode passed eight browser tests. Creator, roadmap and Pages passed. Both the root rollback acceptance and sample capture failed on the published collection navigation intercepting Mahalle's pause button. Other root shards were still running.

This first increment reserves the navigation height at the actual React mount, rather than at an unused wrapper; constrains the overlay and short viewport rail to the remaining game area; and adds an ordinary pointer regression test in both existing mobile projects. The immutable old release is exercised by its actual keyboard pause control during the upgrade; candidate rollback and the new regression still require real pointer interaction. No force clicks, skips, or changes to save data are introduced.

- [x] Review exact merged source and recorded workflow failure.
- [ ] Verify navigation layout, screenshot capture and actual upgrade/rollback.
- [ ] Reconcile Phase 7.2 optional-story acceptance, renderer and historical save evidence.
- [ ] Freeze tactical content and compatibility contracts.
- [ ] Implement a new playable post-Shrine friendly trial.
- [ ] Implement data-driven board, ability selection and equipment progression.
- [ ] Verify migration, retries, rewards, browser input and rendered evidence.

## Tactical milestone design

### 7.3.1 — Establish a green baseline

Run the root mobile navigation and release-rollback specs, Garden and Mahalle consumers, screenshot capture and full verification. Complete the Phase 7.2 evidence ledger with real results. Measure at least five equivalent settled Garden–Shrine–Garden cycles in each available asset mode; investigate growth, not just cold allocations. Retain the five original private GLBs byte-for-byte; report unavailable private evidence explicitly.

### 7.3.2 — Author the friendly advanced trial

Keep one continuous Garden game, existing three maps, two terminal chapter narratives and one optional quest narrative. The completed spring unlocks a friendly advanced guardian trial at an existing reachable Garden landmark. No new chapter, standalone game or paid assets.

Use one additional authored encounter (proposed ID `advanced-guardian-trial`) on a proposed 6-by-6 board with distinct obstacles and two readable guardian opponents. Use nonviolent Persian light-game framing. Each opponent's deterministic behavior comes from the existing package and authored abilities, not renderer logic. Preserve the original `guardian-trial`, its 5-by-5 board, participant IDs, ability behavior and historical rewards. Balance the new encounter for both original story outcomes and full inventory.

Design movement, range, status, resource recovery and ability cooldown decisions that are materially different from repeating the highest-damage ability. Use supported `restore-resource`, `heal` and cooldown effects. Prove a winning strategy and at least one losing/withdrawal path with deterministic tests; tune numbers from actual execution instead of declaring speculative balance complete.

### 7.3.3 — Make tactical presentation encounter-driven

The current BattlePanel assumes `hero-seat`, one `guardian-seat`, a fixed 5-column board and fixed health maxima, and issues hard-coded ability targets. The current runtime only accepts `guardian-trial` and its outcome triggers.

Derive board dimensions, participants, effective attributes, health/resource maxima, ability labels, costs, cooldowns and selectable targets from the compiled encounter. Keep package transitions authoritative for legality. Provide keyboard and touch targeting, an explicit selected ability, visible valid targets, a cancel action, understandable invalid-action feedback and a responsive board. Preserve original selectors and direct-action interactions for the historical trial where needed. Keep right-to-left Persian text, stable coordinate IDs and current child-sized controls; no geometry edits.

### 7.3.4 — Progression and rewards

The current hero is capped at level 2 (20 XP threshold), with a two-stack inventory and one charm slot. Both Chapter 1 paths grant 24 XP and the spring adds 12. Propose a level-3 threshold of 48 XP, reached after one 12-XP advanced trial victory. Treat this as a balance candidate, not an accepted value. Add one meaningful ability unlock and one alternative charm with a different supported modifier. Preserve the original lantern charm, original 36 XP after the spring and existing unlocks. If a third occupied stack is needed, explicitly migrate capacity to three; do not make an old full inventory prevent a valid victory. Preserve previous item quantities and equipment and ensure the new item is owned once.

Rewards must be atomic, exactly once per playthrough, independent of repeated encounter instances. Derive completion from validated outcome markers and the reward ledger, not a second Boolean. Defeat, withdrawal and turn limit allow safe retries without awarding XP or changing either terminal chapter or optional quest history. Completed trial is non-repeatable unless a later explicit replay mode is approved.

### 7.3.5 — Versioned compatibility

Inspect the strict gameplay codec before changing the definition. It checks compatibility keys, character-progress keys, equipment ownership, status/ability IDs, encounter definitions, resources, outcome markers and reward IDs. New characters require explicit default-progress migration; old active guardian encounters must remain decodable with the old authored board and values. Do not change old facts, ending cursors or historical reward markers.

If structural changes require a new gameplay compatibility key, retain a frozen prior definition and implement a game-owned explicit migration with old-codec validation, deterministic additive transformation and new-codec validation. Bump the Garden envelope to v5 when required; preserve the same localStorage key, v1/v2/v3/v4 input, all optional story progress, the same playthrough identity and original saved map/anchor. Do not manufacture rewards or overwrite unsupported bytes. Preserve the old app's recovery behavior and write migrated state only after settled rendered readiness. Test a genuine old installed app and offline resume, including active and terminal old/new trials.

### 7.3.6 — Verification and evidence

Run all package and independent consumer gates; Garden unit, dev and production E2E; root format/lint/typecheck/verify; release rollback; asset/security checks; and capture actual source-rendered gameplay. Cover both paths, optional quests ignored and complete, every new targeting mode, stale revisions and tokens, reload mid-turn, defeat, withdrawal, repeated victory rejection, full inventory and alternative gear. Verify deterministic behavior and no shared-package renderer dependency. Capture the advanced trial before and after equipment changes, a tactical action, victory, retry, and resumed combat in mobile and desktop. Preserve source SHA and preview provenance. Do not publish private model binaries or private screenshots. Phase 8 asset approval remains independent.

## Execution limits

This environment has working GitHub connector access but cannot resolve github.com from the local container and has no locked Prettier/toolchain checkout. Only the baseline layout fix, browser regression, historical keyboard path and this plan are authored in the initial increment. No tests have been executed locally. CI must validate the candidate; do not mark the draft ready or the tactical phase complete before the actual gates pass.

## Shahnameh narrative alignment and voice pilot

Before adding the advanced trial, obtain approval of the [design bible](../docs/SHAHNAMEH-DESIGN-BIBLE.md) and the eight-line Persian pilot. The authoring manifest and offline review generator are implemented; the existing production story, state contracts and assets remain unchanged. The draft supports an eSpeak scratch recording and an optional local Piper voice-model adapter. CI produces a review artifact without publishing new game audio. User literary and voice review, neural voice evaluation, game playback integration and the remaining tactical milestones are pending. Do not mark the phase complete until these gates pass.
