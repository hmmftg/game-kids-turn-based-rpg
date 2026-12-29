# Vajin Persian narration integration roadmap

Status: proposed; implementation and listening tests pending.
Assessment date: 2026-12-29.
Scope: Garden of Stories flagship sample first; reusable authoring tooling later. This is a supporting workstream for the existing framework roadmap, not a renumbering or completion claim for its phases.

## Decision

Use [Vajin](https://github.com/mahandevix/vajin) as an optional local authoring-time Persian TTS engine. Never require Vajin, Python, a model download, a remote service, microphone access, or a network request during gameplay. Ship only approved, permissioned, locally bundled clips. Preserve the existing narrative, gameplay, persistence and framework boundaries in AGENTS.md. Mahalle remains a separate product.

## Verified baseline

- [Narration manifest](../examples/garden-adventure/src/content/voice/narration.json): eight draft Persian lines, revision shahnameh-pilot-1, stable IDs, narrator (نقال) and simurgh (سیمرغ), original/retelling classifications and literary references.
- [Generator](../examples/garden-adventure/scripts/generate-voices.py): none, espeak and piper engines; per-line WAV, SHA-256 text/audio hashes, manifest copy, provenance and self-contained HTML review. Output is draft-only and must be a fresh directory.
- [Review instructions](../examples/garden-adventure/scripts/VOICE-REVIEW.md) and [CI workflow](../.github/workflows/narrative-review.yml): existing scratch-voice review and artifact validation; preserve these.
- [Audio policy](../docs/AUDIO.md): offline assets, licensing, asset validation and transfer budgets. Root audio service currently has music and SFX buses only; Garden-specific playback integration must be assessed separately rather than assuming root service reuse.
- [Vajin v0.6.0](https://github.com/mahandevix/vajin/releases/tag/v0.6.0): local FastAPI studio, Chatterbox Persian Expressive V2.5 and OmniVoice; WAV/MP3 export, reference voices, pronunciation dictionary. Python 3.11/3.12; setup requires internet. See [model integration](https://github.com/mahandevix/vajin/blob/main/docs/model-integration.md) and [API implementation](https://github.com/mahandevix/vajin/blob/main/backend/app.py). Pin and verify the actual release/API before implementation; main may drift.

## Architecture

Manifest → local Python Vajin adapter → loopback Vajin API and installed model → per-line draft WAV and provenance → human listening and rights review → explicit approved-asset promotion → offline game playback.

Use the existing generator and review format, not a parallel content database. No fork, submodule or bundled inference runtime is required initially.

### API contract

- GET /api/health and GET /api/status: version, token, active model, readiness and generation state.
- GET /api/voices: discover saved voice UUIDs; validate explicit speaker mappings.
- POST /api/generate: text, optional voice_id, options (Chatterbox), omni_options (OmniVoice). Active model is selected in Vajin preferences, not in this request.
- Poll GET /api/status and match generation.id to the submitted job; handle running, done, error and cancelled. Never download an unrelated history entry.
- GET /api/history/{id}/audio?format=wav: download individual completed clip. POST /api/narration/export is available for combined WAV but unnecessary for per-line game assets.
- Mutating requests require x-studio-token from status and valid Content-Length. Host and origin restrictions intentionally prevent cross-origin browser calls. Keep the adapter loopback-only, reject redirects/non-loopback targets, never log or commit tokens, never weaken Vajin security.
- Generate sequentially, with bounded timeouts, clear errors and no silent fallback. Do not cancel or overwrite another user's job. Check model and voice configuration before generation. Validate WAV structure and nonzero duration; record actual model and options. Record pronunciation dictionary snapshot/hash where practical, because it affects spoken text.

## Implementation milestones

### N1 — Local adapter

- [ ] Add vajin to existing --engine choices; preserve none/espeak/piper.
- [ ] Add local URL, timeout and explicit model/voice configuration; document Windows setup and sample command.
- [ ] Mock HTTP tests for token, readiness, busy state, job identity, polling, timeout, malformed responses, download validation and failures. No live model required in normal CI.
- [ ] Preserve existing draft manifest and output semantics.

Proposed CLI (not implemented):

```powershell
python examples/garden-adventure/scripts/generate-voices.py `
  --engine vajin `
  --vajin-url http://127.0.0.1:8000 `
  --output "D:\narration-review\vajin-001"
```

### N2 — Speaker profiles and reproducibility

- [ ] Map narrator and simurgh to explicit voice profiles, using consented references only; allow model defaults for scratch evaluation.
- [ ] Configure model-specific seed, speed, guidance and expressive settings; record actual values, Vajin version, model ID/version, reference identity/hash where permitted, text and audio hashes.
- [ ] Compare Chatterbox and OmniVoice on actual hardware; do not assume seed guarantees byte-identical audio across devices.
- [ ] Keep reference recordings and private review output outside public assets and Git.

### N3 — Eight-line pilot

- [ ] Generate all eight existing draft lines; verify exact ID coverage, duration, valid audio, hashes and source manifest.
- [ ] Benchmark cold start, elapsed time, memory and storage. Vajin documents OmniVoice ONNX INT4 at 0.84 GB download / estimated 6 GiB runtime memory; Chatterbox model files approximately 3.21 GB. These are upstream estimates, not measured game-project results.
- [ ] Produce the existing self-contained review artifact and compare pronunciation, pacing, speaker consistency and age-appropriate delivery. No claim of listening quality until human review.

### N4 — Approval and review

- [ ] Extend review to compare candidate recordings and record text, pronunciation, delivery and recording approval separately.
- [ ] Bind approvals to revision, text hash and audio hash; stale approvals must fail.
- [ ] Verify model/output redistribution terms, source text rights and reference voice consent. Vajin MIT code license alone does not establish these rights.
- [ ] Require explicit human approval before asset promotion; no automatic publishing.

### N5 — Offline playback

- [ ] Promote only approved clips to Garden-owned local assets, preferably compact mono MP3 after quality review; preserve master WAV privately.
- [ ] Add narration ID mapping and provenance, validate assets, precache/offline behavior and measured transfer budgets. Do not silently relax existing budgets.
- [ ] Add independent narration volume/mute, replay/skip, interruption on scene change, no overlapping narration, music ducking/restoration and graceful silent fallback. Assess Garden-specific audio ownership first; do not couple the framework to application services.
- [ ] Respect gesture unlock, visibility and accessibility; text remains available and gameplay never waits on audio.
- [ ] Test mobile/desktop, offline reload, mute, missing/corrupt audio, rapid transitions and unchanged gameplay/save semantics.

### N6 — Content expansion

- [ ] Inventory NPC dialogue, quest guidance, cinematic narration and accessible prompts; assign stable IDs and speaker profiles.
- [ ] Generate incrementally based on content/settings hashes; review changed clips only, with full release validation.
- [ ] Keep the pilot separate from production until approved; expand Mahalle only through a separately scoped decision.

### N7 — Optional dedicated generation CI

- [ ] Consider manual workflow on a dedicated, pre-provisioned self-hosted runner after local pilot succeeds.
- [ ] Keep ordinary PR checks lightweight and existing espeak/text validation intact. No multi-GB model downloads on standard CI, no public exposure of Vajin, no unapproved asset commits.
- [ ] Use restricted artifacts and explicit retention/approval policies for voice data.

## Exit gates and tracking

Each milestone should be implemented in a focused PR with tests, evidence, and updated checklist status. Follow AGENTS.md and the canonical framework roadmap; do not mark a milestone complete until its acceptance checks pass. N1–N4 are authoring/review work, N5 requires explicit production asset approval, and N6–N7 are subsequent scope. This document does not approve any draft text or voice, claim a successful synthesis, or authorize a production release.
