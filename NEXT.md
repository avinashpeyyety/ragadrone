# NEXT — ragadrone

> Shipped browser riyaz companion: harmonium drone + raga loop + synthetic tabla.
> New direction (2026-12-20): tabbed sub-applications — Raga Drone · Western Classical · Sacred Chants ("Enigmatic Scrolls", Orion voice).
> Full AGY handoff spec: [specs/RAGADRONE_PIPELINE_SPEC.md](specs/RAGADRONE_PIPELINE_SPEC.md)

## Now

- [x] Review `specs/RAGADRONE_PIPELINE_SPEC.md` and answer its open product decisions (§7) before relaying to AGY (D1–D8 approved 2026-12-20)
- [x] Epic 1 — Tabbed shell (#raga / #classical / #chants) + shared audio bus + Tab 1 pause hook that does not suspend the shared AudioContext + deploy workflow copy list (implemented & verified locally 2026-12-20, uncommitted)
- [ ] Optional: add one more raga with correct komal/tivra offsets (user-chosen)

## Later

- [ ] Epic 4 (P3) — Orion voice rendering for chants: offline xAI TTS `voice_id: "orion"` batch render (Radio Orion stack) + verse-timestamped manifest + Sanskrit `hi` vs `sa` language listening test
- [ ] Epic 3B (P4) — Chants audio playback, ±150 ms verse sync, auto-unroll/manual scroll override, Media Session, optional live tanpura bed
- [ ] Epic 5 — Lightweight shruti fine-tune UI (cents offset per swara) without breaking default 12-TET Sa
- [ ] Epic 5 — Export short practice loop as WAV (offline render)
- [ ] Epic 5 — Mobile layout polish for phone practice (all tabs)

## Done

- [x] Epic 3A (P2) — Sacred Chants & Sahasranamas "Enigmatic Scrolls" tab UI, atmospheric `scroll-canvas.js`, 10 launch-set texts (`proofread: false`), and `tools/validate-chants.mjs` (implemented & verified locally 2026-12-22, uncommitted)
- [x] Epic 2 (P5) — Western Classical synthesizer tab: isolated `classical-models.js` AudioWorklet, dedicated lookahead scheduler (zero `Tone.Transport` usage), 9 Bach & Mozart starter scores, manuscript piano-roll canvas, and `tools/validate-scores.mjs` (implemented & verified locally 2026-12-22, uncommitted)

- [x] Landing “What this is / isn’t” blurb listing the known musical limits from MUSIC.md §9 (2026-11-12)
- [x] Live site: Sa–Pa drone, scale-locked loops, tabla taals (Teentaal / Ektaal / Jhaptal)
- [x] Ragas: Yaman, Bhairav, Malkauns, Kafi, Darbari
- [x] MUSIC.md technical + classical documentation
- [x] Feature pipeline spec for tabbed sub-applications drafted for AGY: `specs/RAGADRONE_PIPELINE_SPEC.md` (moved out of `docs/` 2026-12-20)
