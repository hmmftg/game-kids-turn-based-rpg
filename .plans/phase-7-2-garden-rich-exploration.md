# Phase 7.2 — Garden exploration

Status: implementation in progress; draft, not accepted.

Baseline: 8147a4a432404e2ecdbedff4413e9477567f1ba3 (PR #132). Phase 7.1 is merged; no Phase 7.2 branch previously existed. The baseline's E2E and screenshot workflows failed on repository-private navigation imports in isolated Garden/scene consumers; the rollback job also reported a historical build/typecheck failure. Creator, roadmap and Pages passed.

- [x] Inspect baseline, repository instructions and relevant code.
- [ ] Verify equivalent settled renderer samples before/after content (private originals unavailable here).
- [ ] Implement optional narrative and v4 saves.
- [ ] Author quests, responsive conversations and persistent world changes.
- [ ] Execute compatibility, browser, independent consumer and full verify gates.
- [ ] Capture actual gameplay and update public evidence and roadmaps.

Execution limitation: the GitHub connector can read/write the repository; the local execution container cannot resolve github.com or install the locked dependency tree. No native implementation tracker is available. The branch is created at the exact reviewed SHA; user explicitly requested a PR. Use draft status until the full required verification has actually passed. No private binaries or screenshots are uploaded.

Navigation prerequisite: keep navigation assembly in the published site, not in independent consumer entry points. Preserve the canonical navigation component and its public routes. CI must assemble the routes before navigation acceptance.

Implementation draft: optional narrative actions are authored nonterminal choices executed atomically through the package. A replay validator reconstructs the finite action history before accepting optional snapshots. Chapter outcome recognition uses historical reward/trigger evidence without changing the existing narrative cursor. V4 is explicit; conversations and tokens are transient. All optional rewards are narrative/environmental, with no new inventory or gameplay grants. World placement, renderer, full verification, offline upgrade, and screenshots still require actual execution.

## Implementation follow-up

- Added shared snapshot validation for restore and persistence, optional scene references and visible irrigation, and tests for both chapter outcomes, stale tokens, v3 migration, tampered optional facts, a synthetic v1 historical completion and the complete browser quest flow.
- These tests are authored, not executed. The synthetic historical fixture is not a genuine historical-writer capture. The five warmed renderer cycles, private asset integrity, offline upgrade, golden historical fixtures, public screenshot capture and full verification remain unverified. Keep the PR draft until acceptance; do not mark the roadmap phase complete.

## CI follow-up

The first CI run reported TS7053 in the optional journal and Prettier differences in 12 files. The quest journal now exposes an explicit `QuestStatus` return contract. Formatting was adjusted against the repository configuration; the locked Prettier executable and full test suite are unavailable in this environment, so CI must confirm formatting and runtime verification.
