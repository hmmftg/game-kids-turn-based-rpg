# Phase 7.1 — Garden of Stories: The Shrine's Secret

## Baseline

- Reviewed main SHA: `619e4b5dd780500578bfc9c0fae8a6b2f34a39d6` (PR #130).
- Branch: `codex/phase7-1-garden-shrine-chapter`.
- The local `main` ref is `ca8b0cca9541ec0f8989596c1c64ca007eedf061` (PR #129), while `origin/main` and `origin/HEAD` are `619e4b5dd780500578bfc9c0fae8a6b2f34a39d6` (PR #130). The isolated worktree uses the newer tracked remote baseline; the root checkout and its worktree remain untouched.
- A live `git ls-remote origin refs/heads/main` check could not connect to GitHub from this environment, so no claim is made that the local `origin/main` tracking ref is fresher than the recorded #130 baseline.
- Private Meshy originals are in the source checkout's ignored `models/` directory; their five SHA-256 values match `docs/meshy-glb-pilot.md`.
- The native `update_plan` tracker is unavailable in this environment. This ledger tracks execution milestones.

## Milestones

- [x] 1. Establish baseline and chapter/save contracts.
- [x] 2. Implement v1/v2 migration to v3 and progression validation.
- [x] 3. Implement Shrine world, Persian quest, clues, and retryable puzzle.
- [x] 4. Integrate exactly-once reward, persistent world outcome, and cinematic.
- [x] 5. Extend catalog validation, browser coverage, and screenshot provenance.
- [x] 6. Update README/roadmaps and run implementation, consumer, and release gates.
- [x] 7. Review the final scoped diff and commit all remaining changes locally.

## Contract and rulings

- One gameplay state spans both chapters. Independent narrative states keep Chapter 1 terminal endings intact and maintain a separate Shrine ending.
- Save namespace remains `waypoint-rpg:garden-adventure:save`. V3 encodes chapter narratives while v1/v2 decode through deterministic, non-writing migrations.
- No progress flags are duplicated in the save envelope. Chapter unlock and completion derive from validated narrative facts and gameplay reward evidence.
- The 12 XP Shrine reward is applied with reward ID `shrine-restoration`; it does not change gameplay definitions or inventory capacity.
- Phase 8 independent release approval remains its own gate.

## Content and migration notes

- Chapter IDs are `chapter-garden-awakening` and `chapter-forgotten-shrine`; the additional map is `forgotten-shrine`.
- Chapter 1's `ending-garden` and `ending-lantern` remain terminal narrative outcomes. A second, independently decoded Garden-owned narrative state drives the Shrine quest and retains `ending-spring-restored`.
- The existing shrine target is a conditional gate from the garden. The new map includes `shrine-entry`, the keeper, water/light/growth inscriptions, the mechanism, and a return gate. Scene registration validates authored objects and transitions against the world graph.
- V3 uses the existing save namespace and stores the two narrative snapshots beside the gameplay package's encoded state. V1 reward reconstruction uses stable legacy reward IDs; v2 preserves gameplay snapshots, including active encounters. Migration reads never write storage.
- The Shrine's order is taught in Persian by the keeper and each inscription. Wrong input resets only transient puzzle progress and gives retry copy. The successful transition commits the terminal fact, quest completion, and 12 XP grant together before the cinematic is requested.
- Meshy models remain optional. The private shrine visual is associated with the Shrine map and one existing target; the existing sage binding stays with its original traveler. No private asset or screenshot was copied into public files.

## Evidence

- Baseline `npm run verify` initially stopped at a formatting failure in `tools/creator/src/cli.mjs`. The final complete `npm run verify` passed after formatting the edited roadmap document.
- The first focused Garden baseline had 38 tests in 10 files. The Phase 7.1 focused Garden suite passed 50 tests across 13 files.
- Garden development browser acceptance passed 8 tests; production browser acceptance passed 23 tests. The Shrine browser cases cover the locked entrance, both chapter outcomes, clue order, wrong-answer retry, exact-once reward, save/reload, cancellation, skip, and portrait layout.
- Garden production build passed. The existing Three.js bundle-size warning remains non-fatal.
- Garden asset-check passed with the Shrine binding and per-map budget. Asset policy passed all 6 tests; private-file/security checks passed all 9 tests.
- The five private Meshy source hashes match their records in `docs/meshy-glb-pilot.md`; every staged output hash matches its original. The final optional private browser suite passed all 5 Chromium cases, including the actual Shrine model, fallback paths, reload, guardian encounter, and private mobile capture. Private screenshots and provenance remain under `%TEMP%\\waypoint-rpg-meshy-pilot-phase7-1-garden\\screenshots`, outside the repository.
- Private renderer measurements show the Shrine at 41 geometries / 265,782 triangles on first entry, 46 / 266,098 on the second, and the same 46 / 266,098 on a third visit; all three report 3 textures. Counts settle after the first revisit and do not keep growing on the tested repeat. The first-revisit increase of 5 geometries / 316 triangles remains unexplained and is recorded rather than hidden.
- Production screenshot workflow passed and captured 22 source-rendered states in `docs/previews/garden-adventure/`. `provenance.json` records source commit `4fa36e771eedca5f2ed632e4f13893bbfb1cb8fd`, Chromium/ANGLE SwiftShader, viewport, map/scene state, image dimensions, and SHA-256 for each screenshot. Public captures use bundled or procedural assets.
- `npm run verify` passed end to end: format, roadmap check, lint (0 errors; 9 existing warnings), importer tests (20), asset tests (6), security tests (9), package tests (Core 15, Narrative 40, Gameplay 35, Three 61), Garden tests (50), root tests (600), Mahalle migration, and root/Garden/Hello World/scene-demo builds. Existing root validation reports 48 draft-content warnings and 5 placeholder-asset warnings; existing large Three.js chunks warn without failing.
- Explicit acceptance commands passed: Garden development E2E (8), production E2E (23), production previews (22 captures), asset-check, asset-test, security:test, Garden build, `framework:garden-consumer`, `framework:scene-consumer`, `framework:mahalle-consumer`, `framework:generated-games`, `framework:test`, `roadmap:sync`, `sample:gallery`, and `roadmap:check`. The private-source integrity check `models:meshy:test` passed for all five originals.
- `npm run sample:garden:release:check` stopped on missing independent release approval for the exact `phase5-animated-guardian` and `phase5-textured-static` hashes. This Phase 8 release gate is intentionally separate; no approval was fabricated.
- Live GitHub `main` verification was unavailable because `git ls-remote origin refs/heads/main` could not connect. The isolated worktree was based on the recorded local `origin/main`/`origin/HEAD` SHA `619e4b5dd780500578bfc9c0fae8a6b2f34a39d6` (PR #130); the root checkout and all other worktrees were preserved.
- Browser and build processes require elevated local process spawning in this Windows environment. Initial sandbox runs return `spawn EPERM`; the approved commands ran successfully when launched with the required process permission.

## Remaining Phase 7 scope

Phase 7.1 is complete; Phase 7 remains in progress. Phase 7.2 should deepen Garden's exploration with authored optional paths, short quest chains, and NPC exchanges that respond to the saved Chapter 1 outcome and restored spring. It should continue using the existing chapter, narrative, gameplay, and world contracts; it must not start the tactical expansion or final adventure outcomes planned for 7.3 and 7.5.
