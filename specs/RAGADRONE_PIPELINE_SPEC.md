# Raga Drone — Tabbed Sub-Applications Feature Pipeline Specification (AGY handoff)

**Repo:** \`https://github.com/avinashpeyyety/ragadrone\` (\`main\`, \`HEAD\`: \`133fc49\`, clean at spec time) · **Live:** https://avinashpeyyety.github.io/ragadrone/
**Owner:** Avinash Peyyety · **Pipeline owner:** Raga Drone bot (gather + spec) · **Implementation:** Antigravity (AGY)
**Status:** Draft spec for Avinash's review — nothing in this document has been implemented yet.
**Requested (Dec 20, 2026):** *"the raga drone should have tabbed sub applications — one with synthesized western classic like mozart, bach etc. another tab will be the most important chants from vedic and puranas, especially adi shankaracharya and markandeya included. also great mantras alike the vishnu and lalitha sahasranamas in an enigmatic scrolls type visual aesthetic. also with orion voice rendering"*

---

## 0. Current Baseline (verified from files on the MacBook Air)

**Stack:** 100% static client-side site, no build step, no service worker. Tone.js \`14.8.49\` loaded from cdnjs. Google Fonts: Cinzel, Cormorant Garamond, **Noto Serif Devanagari**, Plus Jakarta Sans. License: PolyForm Noncommercial 1.0.0 (\`LICENSE\`, \`NOTICE\`).

| File | Lines | Role |
|------|------:|------|
| \`index.html\` | 363 | Single console: \`#tapestry\` canvas, \`.atelier-bar\` header (clock/Prahar pill, Samay pill, audio chip), \`main.concert-stage\` sitar console (4 Khunti pegs: Sa / Laya / Alap / Naad Voice; Parda frets; Samay Chakra + Tabli rosette; gesture veil; now-playing plaque; 3 draw-stop mixers), raga "granth" card with \`#traditionTabs\` filter (Now / Hindustani 21 / Carnatic 10), Tabla·Mridangam card, footer. Inline anti-mirror/anti-iframe guard script. |
| \`app.js\` | 1909 | One IIFE. Reads globals from \`ragas.js\`/\`tapestry.js\`. \`ensureAudio()\` builds the graph on the shared \`Tone.context\`; \`setPlaying()\`, Samay auto engine, raga phrase loop, tabla sequencer, UI wiring, \`init()\`. |
| \`physical-models.js\` | 644 | AudioWorklet module loaded by \`Tone.context.addAudioWorkletModule("physical-models.js")\`. Processors: \`orion-string\` (tanpura / Karplus–Strong pluck), \`orion-voice\` (sitar, esraj bowed, bansuri, harmonium reed — chosen via \`model\` messages), \`orion-tarab\` (sympathetic strings), \`orion-drum\` (modal tabla/mridangam). Scheduled message queue (\`noteOn\`, \`noteOff\`, \`pluck\`, \`glide\`, \`andolan\`, \`damp\`, \`tune\`, \`strike\`, \`config\`, \`model\`). Falls back to Tone.js synths if the worklet fails. |
| \`ragas.js\` | 1237 | Globals \`ROOTS\`, \`SWARA_META\`, \`JUST_CENTS\`, \`PRAHARS\`, \`RAGA_CATALOG\` (31 ragas: 21 Hindustani + 10 Carnatic), \`TAALS\` (9), \`TABLA_ORNAMENTS\`, \`getPraharForHour\`, \`getDefaultRagaForHour\`. |
| \`tapestry.js\` | 593 | \`window.RagaTapestry.create(canvas)\` → \`{ setRaga, setPlaybackState, setFocalNormalized, triggerSwara, triggerBeat, triggerDronePluck }\`. Canvas 2D, DPR 1, ~30 fps cadence, pauses on \`document.hidden\`, honours \`prefers-reduced-motion\`. |
| \`styles.css\` | 1373 | Wood/ivory/brass concert-console theme; breakpoints at 1140 / 1060 / 720 px. |
| \`MUSIC.md\` | 87 | Musicology + synthesis documentation. |
| \`NEXT.md\` | 20 | Backlog (see Epic 5). |

**Audio graph (as built):** \`Tone.Limiter(-2.5)\` → destination. \`masterGain\` (0.72 when playing) feeds the limiter. Buses \`droneGain\`, \`loopGain\`, \`tablaGain\` feed \`masterGain\`, plus a synthesized 1.15 s stereo Baithak convolution reverb (melody send 0.24, drum send 0.11).

**Behaviours the new shell must respect:**
1. **Shared context:** everything uses \`Tone.context\` (Tone's global context). There is only one AudioContext.
2. **Stop suspends the context:** \`setPlaying(false)\` fades \`masterGain\` to 0, stops tanpura/loop/tabla, calls \`Tone.Transport.stop()\`, and then **suspends \`Tone.context.rawContext\`**. Any other tab playing audio on the same context would be cut off by that suspend.
3. **Gesture awakening:** audio starts after the first click/touch/key anywhere; the gesture veil covers the console until then.
4. **No persistence / no routing:** \`app.js\` uses no \`localStorage\` and no URL hash today.
5. **Deploy:** \`.github/workflows/deploy-pages.yml\` (on push to \`main\`) copies \`index.html\`, \`styles.css\`, \`ragas.js\`, \`tapestry.js\`, \`app.js\`, \`MUSIC.md\` from root into \`docs/\` and publishes \`docs/\`. \`physical-models.js\` is **not** in that copy list (root and \`docs/\` copies are currently identical, but a root-only edit would not ship). Root and \`docs/\` copies of all site files are identical today.

---

## 1. Target Architecture — Tabbed Sub-Application Shell

\`\`\`
Raga Drone (one static site, GitHub Pages /docs)
├─ Shared: atelier header · sub-app tab bar · shared audio bus (one AudioContext) · footer/licence guard
├─ Tab 1  #raga      Raga Drone        (existing console, unchanged behaviour)        ← default
├─ Tab 2  #classical Western Classical (synthesized Bach, Mozart, …)
└─ Tab 3  #chants    Sacred Chants & Sahasranamas ("Enigmatic Scrolls", Orion voice)
\`\`\`

### 1.1 Proposed file layout (new files; AGY keeps edits to existing files minimal)

| New file | Purpose |
|----------|---------|
| \`shell.js\`, \`shell.css\` | Tab bar, hash routing, sub-app lifecycle, shared audio bus, persistence |
| \`audio-bus.js\` | Thin shared-context helper (see §1.3) |
| \`classical/classical.js\`, \`classical/classical.css\`, \`classical/repertoire.js\`, \`classical/scores/*.json\` | Western Classical tab |
| \`chants/chants.js\`, \`chants/scrolls.css\`, \`chants/scroll-canvas.js\`, \`chants/repertoire.js\`, \`chants/texts/<id>.json\` | Chants tab (texts + scroll UI) |
| \`chants/audio/<id>.m4a\`, \`chants/audio/<id>.manifest.json\`, \`chants/audio/index.json\` | Pre-rendered Orion voice audio + verse timings |
| \`tools/orion-chant-render.mjs\` | Offline batch renderer (Node ≥ 18 + FFmpeg), run only on the MacBook Air |
| \`tools/validate-*.mjs\` | Data validators (scores, chant texts, manifests) |

Existing \`index.html\`, \`app.js\`, \`styles.css\` change only as far as mounting the shell and exposing the Tab 1 lifecycle hooks (§1.3). \`docs/\` mirrors must stay identical.

### 1.2 Routing, state, accessibility
- Tabs are a WAI-ARIA tablist (\`role="tablist"\` / \`role="tab"\` / \`role="tabpanel"\`), arrow-key navigable, visible focus ring.
- Route by URL hash: \`#raga\`, \`#classical\`, \`#chants\`; optional deep links such as \`#chants/vishnu-sahasranama\` and \`#classical/bach-wtc1-prelude-c\`. Unknown hash → \`#raga\`.
- Remember the last tab and per-tab settings in \`localStorage\` key \`ragadrone-shell-v1\` (new; existing app stores nothing).
- Existing \`#traditionTabs\` (raga filter) stays inside Tab 1. To avoid confusion, label the new bar "Sub-applications" in \`aria-label\` and style it as a top-level brass rail under the atelier header.
- Mobile (≤ 720 px): tab bar becomes a horizontally scrollable segmented control; must not regress the existing phone layout.

### 1.3 Shared audio bus & AudioContext handoff / isolation rules
1. **One AudioContext for the whole site:** \`Tone.context\`. New tabs reuse it (via \`Tone.getContext().rawContext\` or the native context behind it). Never create a second AudioContext.
2. **Per-tab output buses:** create \`busRaga\`, \`busClassical\`, \`busChants\` GainNodes feeding the existing \`Tone.Limiter(-2.5)\`. Tab 1's \`masterGain\` is re-routed to \`busRaga\` (instead of directly to the limiter) — the only graph change inside Tab 1.
3. **Tab 1 lifecycle hooks:** expose \`window.RagaDroneApp = { pause(), resume(), isPlaying(), getContext() }\` from the \`app.js\` IIFE.
   - \`pause()\` = the stop path of \`setPlaying(false)\` **minus** the \`rawContext.suspend()\` call, so the context stays alive for other tabs.
   - Today \`setPlaying(false)\` suspends the context; AGY must split that so the user-pressed Stop on Tab 1 may still suspend only when no other tab is active.
4. **Switch policy (default):** leaving a tab pauses that tab's audio with a 150–250 ms fade of its bus; entering a tab does **not** auto-start audio unless the user had it playing and the setting "Resume on return" is on (default off). Only one tab produces sound at a time.
5. **Transport isolation:** \`Tone.Transport\` is global. Tab 2 must not drive \`Tone.Transport\` (which Tab 1 uses for tabla); schedule Tab 2 with its own lookahead scheduler on the context clock. Tab 3 uses an \`HTMLAudioElement\`/\`AudioBufferSourceNode\` timeline.
6. **Worklet reuse:** Tab 2 may reuse the already-registered \`orion-*\` processors from \`physical-models.js\` (the module is loaded once per context). Add new processors in a separate \`classical/classical-models.js\` worklet module rather than editing the raga processors, so Tab 1 timbre cannot regress.
7. **Canvas isolation:** \`#tapestry\` is paused (\`display:none\` + no RAF) while another tab is visible; the Chants scroll canvas and any Classical visual run only while their tab is visible and the document is not hidden.
8. **Gesture policy:** the first user gesture (including clicking a tab) awakens audio for all tabs.
9. **Media Session (optional):** Tab 3 sets \`navigator.mediaSession\` metadata (chant title, "Orion voice · Raga Drone") and play/pause handlers.

---

## Epic 1 — Tabbed Shell & Shared Audio Bus

**Goal:** three sub-application tabs with Tab 1 behaving exactly as today.

Scope:
- Tab bar in the atelier header area; hash routing; ARIA; persistence; mobile layout.
- \`audio-bus.js\` + \`window.RagaDroneApp\` hooks; per-tab buses; switch policy.
- Lazy-load Tab 2 / Tab 3 scripts and data on first visit (keeps first paint of Tab 1 unchanged).
- Update \`.github/workflows/deploy-pages.yml\`: add \`physical-models.js\`, \`shell.*\`, \`audio-bus.js\`, \`classical/**\`, \`chants/**\` (including \`.m4a\` and \`.json\`) to the trigger \`paths\` and copy them into \`docs/\`.

Acceptance:
- [ ] Tab 1 audio, Samay auto, pegs, frets, tabla, ornaments behave identically to \`133fc49\` (manual regression checklist from MUSIC.md).
- [ ] Switching tabs never leaves two tabs sounding; switching away from Tab 1 does not suspend the shared context while another tab is active.
- [ ] Back/forward buttons and reload restore the tab from the hash.
- [ ] Keyboard-only navigation works; screen reader announces tab names.
- [ ] Deployed \`docs/\` contains every new file (checked on the live Pages URL after AGY's push).

---

## Epic 2 — Western Classical Synthesizer Tab (Bach, Mozart, …)

**Goal:** a listening/practice player for curated public-domain Western classical works, rendered entirely by browser synthesis / physical modelling — no recorded audio, no sampled soundfonts, no CDN audio.

### 2.1 Instruments (synthesis plan)
| Instrument | Approach | Reuse |
|-----------|----------|-------|
| Harpsichord | Karplus–Strong plucked string, short decay, bright spectrum, optional 4′ register doubling | \`orion-string\` plucked preset (tune parameters) |
| Fortepiano / Piano | Struck-string model (inharmonic partials, hammer velocity → brightness), damper release, sustain pedal events | New processor in \`classical/classical-models.js\` |
| Violin / Viola / Cello | Bowed-string waveguide + body formants | \`orion-voice\` esraj bowed model as starting point |
| Flute | Air-column waveguide + breath noise | \`orion-voice\` bansuri model, re-voiced for transverse flute |
| Chamber organ (optional) | Free-reed / flue pipe banks | \`orion-voice\` harmonium reed model |
| Fallback | Tone.js \`PolySynth\` voices if AudioWorklet is unavailable (same pattern as Tab 1's \`pmReady\` fallback) | — |

Tuning: **12-TET, A4 = 440 Hz** by default (Western convention), with an optional A4 selector (415 Hz Baroque / 430 / 440 / 442). Just-intonation shruti logic from Tab 1 is not applied here.

### 2.2 Score data format — note-event JSON (\`classical/scores/<id>.json\`)
\`\`\`json
{
  "schema": "ragadrone-score-v1",
  "id": "bach-wtc1-prelude-c",
  "title": "Prelude in C major, BWV 846",
  "composer": "Johann Sebastian Bach",
  "catalogue": "BWV 846",
  "era": "Baroque",
  "defaultInstrument": "harpsichord",
  "allowedInstruments": ["harpsichord", "fortepiano"],
  "ppq": 480,
  "tempoBpm": 72,
  "timeSignature": [4, 4],
  "keySignature": "C",
  "durationTicks": 67200,
  "tracks": [
    {
      "id": "rh",
      "name": "Right hand",
      "instrument": "harpsichord",
      "notes": [
        { "t": 0,   "d": 120, "midi": 60, "vel": 0.7 },
        { "t": 120, "d": 120, "midi": 64, "vel": 0.7 }
      ],
      "pedal": []
    }
  ],
  "sections": [{ "label": "A", "t": 0 }],
  "source": { "edition": "Public-domain score / transcription", "url": "", "license": "Public domain", "transcribedBy": "" },
  "license": "Score data: public domain composition"
}
\`\`\`
- \`t\`/\`d\` in ticks (\`ppq\`); \`midi\` 21–108; \`vel\` 0–1; optional \`articulation\` (\`staccato\`, \`legato\`, \`trill\`) and \`tie\`.
- Provenance rule: compositions by Bach, Mozart and contemporaries are public domain, but **specific modern editions, typeset scores and MIDI transcriptions can carry their own rights**. Prefer hand transcription from public-domain editions (e.g. IMSLP public-domain scans) or clearly public-domain/CC0 MIDI; record the source in \`source\`. Do not bundle audio recordings.
- Validator \`tools/validate-scores.mjs\`: schema fields present, notes sorted by \`t\`, ranges valid, \`durationTicks\` ≥ last note end, tracks non-empty.

### 2.3 Curated starter repertoire (proposal — Avinash to confirm)
| # | Work | Suggested instrument |
|---|------|---------------------|
| 1 | Bach — Prelude in C major, BWV 846 (Well-Tempered Clavier I) | Harpsichord / Fortepiano |
| 2 | Bach — Minuet in G major, BWV Anh. 114 | Harpsichord |
| 3 | Bach — Jesu, Joy of Man's Desiring, BWV 147 | Piano / Organ |
| 4 | Bach — Air on the G String (Orchestral Suite No. 3, BWV 1068), keyboard reduction | Strings / Piano |
| 5 | Bach — Invention No. 1 in C major, BWV 772 | Harpsichord |
| 6 | Mozart — Piano Sonata No. 16 in C, K. 545, I. Allegro | Fortepiano |
| 7 | Mozart — Rondo alla Turca (Sonata K. 331, III) | Fortepiano |
| 8 | Mozart — Eine kleine Nachtmusik, K. 525, I. Allegro (string parts) | String ensemble |
| 9 | Mozart — Twelve Variations on "Ah vous dirai-je, maman", K. 265 (theme + first variations) | Fortepiano |

Later candidates: Beethoven (Für Elise, Moonlight I), Chopin nocturnes, Vivaldi — all public-domain compositions; same provenance rule.

### 2.4 UI & controls
- Library panel grouped by composer (Bach / Mozart / …) with era, catalogue number, duration.
- Transport: play / pause / stop, seek bar with measure markers, loop A–B (optional), repeat one / repeat all.
- Tempo: 50–150 % of \`tempoBpm\` (pitch-preserving, since it is synthesized).
- Instrument / voice selector (per work \`allowedInstruments\`), plus optional per-track mute and a left/right-hand split view for keyboard works.
- Volume, reverb amount (reuse a short synthesized room IR similar to the Baithak IR), A4 tuning selector.
- Visual: a "manuscript score" strip — procedural staves/notation scrolling with the playhead is out of scope for v1; v1 shows a piano-roll / falling-note view drawn on canvas, styled as ink on cream paper. Optional later: engraved notation.
- Space = play/pause; respects reduced motion.

Acceptance:
- [ ] Each starter work plays start-to-finish with correct pitches, durations and polyphony; no stuck notes on pause/seek/stop.
- [ ] Tempo change mid-playback is smooth and does not change pitch.
- [ ] Works on desktop Chrome/Safari and iOS Safari after a user gesture.
- [ ] No network audio requests; synthesis only.
- [ ] Validator passes for every score; every score has a \`source\` entry.
- [ ] Tab 1 unaffected; Tab 2 never calls \`Tone.Transport\`.

---

## Epic 3 — Sacred Chants & Sahasranamas Tab ("Enigmatic Scrolls")

**Goal:** a contemplative reader-player for the most important Vedic and Puranic chants, Adi Shankaracharya's stotras, Markandeya-associated texts, and the great sahasranamas, presented as an ancient illuminated manuscript / palm-leaf scroll, recited by the Orion voice (Epic 4).

### 3.1 Curated repertoire (proposal — Avinash to confirm and order)
| Group | Works |
|-------|-------|
| **Vedic** | Gayatri Mantra (Rigveda 3.62.10) · Maha Mrityunjaya Mantra (Rigveda 7.59.12) · Purusha Suktam · Sri Rudram (Namakam & Chamakam) · Nasadiya Suktam (Rigveda 10.129) · Shanti mantras (e.g. *Om Saha Nāv Avatu*) · Medha Suktam |
| **Puranic / Devi** | Devi Mahatmyam (Durga Saptashati, from the Markandeya Purana) — Argala Stotram, Kilakam, Devi Kavacham, and the 13 chapters · Madhurashtakam (optional) |
| **Adi Shankaracharya** | Nirvana Shatakam · Bhaja Govindam (Mohamudgara) · Dakshinamurthy Stotram · Soundarya Lahari (100 verses) · Kanakadhara Stotram · Shivananda Lahari · Govindashtakam · Bhaja Govindam refrain + 31 verses |
| **Markandeya** | Maha Mrityunjaya Mantra (the legend of sage Markandeya and Shiva) · Markandeya Purana → Devi Mahatmyam and its Angas (Argala, Kilaka, Kavacha) |
| **Great Mantras & Sahasranamas** | **Vishnu Sahasranama** (Mahabharata, Anushasana Parva; ~108 shlokas + dhyana/phalashruti) · **Lalitha Sahasranama** (Brahmanda Purana; dhyanam, ~182–183 namavali shlokas, phalashruti) · Shiva Tandava Stotram · Hanuman Chalisa (optional) · Aditya Hridayam |

Note: the Maha Mrityunjaya is a Rigvedic mantra traditionally linked to sage Markandeya; the spec lists it under both Vedic and Markandeya groupings but stores it once.

Launch set (v1, short enough to review carefully): Gayatri, Maha Mrityunjaya, Nirvana Shatakam, Bhaja Govindam, Dakshinamurthy Stotram, Argala Stotram, Vishnu Sahasranama, Lalitha Sahasranama. Long works ship in sections if audio size requires it (§4.5).

### 3.2 Text data format (\`chants/texts/<id>.json\`)
\`\`\`json
{
  "schema": "ragadrone-chant-v1",
  "id": "nirvana-shatakam",
  "title": { "deva": "निर्वाणषट्कम्", "iast": "Nirvāṇaṣaṭkam", "en": "Nirvana Shatakam" },
  "group": "adi-shankaracharya",
  "attributedTo": "Adi Shankaracharya",
  "source": "Traditional text; public domain",
  "sections": [
    {
      "id": "v1",
      "kind": "verse",
      "n": 1,
      "deva": ["मनोबुद्ध्यहङ्कारचित्तानि नाहं", "…"],
      "iast": ["manobuddhyahaṅkāracittāni nāhaṃ", "…"],
      "meaning": "Concise original English paraphrase.",
      "repeat": 1
    }
  ]
}
\`\`\`
- Kinds: \`dhyanam\`, \`viniyoga\`, \`verse\`, \`refrain\`, \`nama\` (sahasranama shloka), \`phalashruti\`, \`shanti\`.
- Text provenance: Sanskrit source texts are public domain; **English translations usually are not**. Meanings must be concise original paraphrases written for this project (or from a public-domain translation with attribution), never copied from modern copyrighted translations or websites.
- Text accuracy: Devanagari and IAST must be proofread against a reliable edition before rendering audio, because the TTS is rendered from the stored text. Each text file carries \`"proofread": false\` until Avinash (or a designated reviewer) signs off; the renderer refuses unproofread texts unless \`--allow-unproofread\` is passed.
- Script display toggles: Devanagari on/off, IAST on/off, English meaning on/off. (Optional later: Telugu script, given the family's Telugu background — open decision.)

### 3.3 "Enigmatic Scrolls" visual aesthetic
- **Surface:** vertical palm-leaf / aged parchment scroll centred on screen, with rolled ends (top and bottom rollers) and deckled, fibre-textured edges; warm lamplight falloff at the edges; subtle foxing and fibre grain generated procedurally (no image assets required).
- **Illumination:** gold-leaf and vermilion ornamental borders, small illuminated initial/mandala medallion at each section start, a colophon cartouche at the end. Group-specific accent: Vedic = saffron/gold; Shankaracharya = ash-white/rudraksha brown; Devi/Markandeya = vermilion/crimson; Sahasranamas = deep indigo/gold.
- **Typography:** Devanagari in *Noto Serif Devanagari* (already loaded), IAST in *Cormorant Garamond* italic, meanings in *Cormorant Garamond*; verse numbers in a small Devanagari numeral or brass roundel. Large line-height for chant readability.
- **Verse sync:** the active verse is fully lit with a soft gold glow and an ink "underline" that progresses with playback position inside the verse; past verses dim slightly; upcoming verses are slightly faded. The scroll auto-unrolls so the active verse stays around 40 % of viewport height; manual scroll pauses auto-follow for ~6 s and shows a "Return to recitation" pill. Tapping/clicking a verse seeks to its start.
- **Controls (brass/wood, matching the console language):** play/pause, previous/next verse, speed 0.75×/1×/1.25× (via \`playbackRate\`, with \`preservesPitch\`), repeat verse, repeat section, loop whole chant, volume, optional tanpura bed toggle + level, script toggles, chant library drawer.
- **Library drawer:** grouped list as in §3.1, showing duration and a "rendered / coming soon" state for chants whose audio is not yet available (text still readable).

### 3.4 Atmospheric procedural canvas (\`chants/scroll-canvas.js\`)
- Canvas 2D behind the scroll: deep temple-night gradient, slow drifting incense smoke (layered noise / soft particles), floating dust motes in lamplight, faint yantra/mandala linework that breathes slowly.
- Same discipline as \`tapestry.js\`: DPR 1, ~30 fps, stop on \`document.hidden\` and when the tab is inactive, static frame under \`prefers-reduced-motion\`.
- Optional subtle reaction to playback (lamp glow brightens slightly while the voice is active), driven by an \`AnalyserNode\` on \`busChants\` or simply by play state.

Acceptance:
- [ ] All launch-set texts render correctly in Devanagari (conjuncts, anusvara, visarga, avagraha) and IAST (diacritics) on desktop and mobile.
- [ ] Active verse highlight and scroll follow stay in sync with audio within ±150 ms, including after seek, speed change and verse tap.
- [ ] Manual scrolling is never fought by auto-follow.
- [ ] Script toggles work and persist.
- [ ] Reduced-motion mode shows a static backdrop.
- [ ] Chants without rendered audio remain readable with playback disabled.

---

## Epic 4 — Orion Voice Rendering Pipeline for Chants

### 4.1 What Radio Orion actually uses (verified in \`radio-orion\` on the MacBook Air)
| Aspect | Verified fact | Source |
|--------|---------------|--------|
| Engine / provider | **xAI Text-to-Speech**, \`POST https://api.x.ai/v1/tts\`, \`Authorization: Bearer $XAI_API_KEY\` | \`scripts/produce-full-day-60m.mjs\` (\`synthesizeChunk\`), \`scripts/translate-edition-hi-zh.mjs\`, \`ingest/produce-radio.mjs\` |
| Voice | **\`voice_id: "orion"\`** for every language — "never switch voices" | same + \`docs/ORCHESTRATOR_CONTRACT.md\` |
| Request body | \`{ text, voice_id: "orion", language: lang }\` | same |
| Languages in use | \`en\`, \`hi\`, \`zh\` (Hindi scripts are written in Devanagari). Bumper set also has \`ar\`, \`es\`, \`te\` IDs (paused channels). **No Sanskrit (\`sa\`) usage exists anywhere in the repo.** | \`translate-edition-hi-zh.mjs\` \`LANG_CONFIG\`, bumpers manifest |
| Caching | SHA-256 content cache \`.cache/tts-sha256/<hash>.mp3\`, \`hash = sha256("orion:" + lang + ":" + text.trim())\` | same |
| Limits / cost | Hard 5,400-char ceiling per request; translation path chunks Hindi at ~2,200 chars (zh ~1,200); dry-run estimates at $15 / 1M chars | \`produce-full-day-60m.mjs\`, \`translate-edition-hi-zh.mjs\` |
| Mastering | FFmpeg \`highpass=f=75,acompressor=threshold=-18dB:ratio=2.4:attack=15:release=180,loudnorm=I=-16:TP=-1.5:LRA=11\`, to 24 kHz mono PCM | same |
| Encode (lean mode) | **24 kbps mono 24 kHz AAC \`.m4a\`**, \`-c:a aac -b:a 24k -ar 24000 -ac 1 -movflags +faststart\` (~1.05 MB per ~5.5 min block) | same, \`docs/ORION_PRODUCTION_PIPELINE_SPEC.md\` |
| Secrets | \`loadScopedEnv('production')\` reads \`~/.config/radio-orion/production.env\` (\`XAI_API_KEY\`), outside OneDrive; \`.env\` gitignored | \`scripts/lib/load-env.mjs\` |
| Runtime vs pre-render | Speech is **pre-rendered offline** into \`.m4a\` blocks; the browser only plays files. Station music (\`orion-theme.mp3\`) is added at runtime as bridges, never baked into speech files. | \`docs/ORION_PRODUCTION_PIPELINE_SPEC.md\` §3 |
| Manifest shape | Per-block entries: \`id\`, \`blockNum\`, \`slotRange\`, \`title\`, \`audioUrl\`, \`durationSec\`, \`bridgeSec\`, \`synthesizedOn\`, \`transcript[]\`; archive \`manifest.json\` lists channels/segments/blocks. **No word- or sentence-level timestamps exist.** | \`content/intake/2026-11-28/ch-hi.json\`, \`content/archive/2026-11-28/manifest.json\` |
| Audio in git | Daily speech reels are gitignored in radio-orion (\`content/intake/**/audio/\`, \`apps/web/public/radio/audio/editions/\`); R2 upload only when the user authorizes it | \`radio-orion/.gitignore\`, pipeline spec |

Local tooling on the MacBook Air: \`node\`, \`ffmpeg 8.1.2\`, \`ffprobe\` (Homebrew).

### 4.2 Architecture decision: offline pre-render, browser playback
Follow Radio Orion's model: **render chants offline with the Orion voice, commit/ship the \`.m4a\` files and a timing manifest, and play them in the browser.** Reasons: the API key must never reach the browser or GitHub Pages; identical output for every listener; works offline once cached; zero per-play cost. There is no runtime TTS in the chant tab.

### 4.3 Offline batch renderer — \`tools/orion-chant-render.mjs\` (MacBook Air only)
1. Input: \`chants/texts/<id>.json\` (proofread) + \`tools/orion-chant.config.json\` (voice settings, pauses, encode settings).
2. **Render one audio clip per section/verse** (a section is well under the 5,400-char ceiling). Per-verse rendering is what gives exact verse timestamps without any alignment model, since Orion's pipeline has no timestamp output.
3. TTS text: Devanagari by default (\`language\` per §4.6 decision), optionally a pronunciation-tuned variant field \`ttsText\` per section for sandhi or Vedic accent hints. Keep the same SHA-256 cache scheme (\`orion:<lang>:<text>\`) in a local \`tools/.cache/tts-sha256/\` (gitignored) so re-renders cost nothing.
4. Request: \`POST https://api.x.ai/v1/tts\` with \`{ text, voice_id: "orion", language }\` — same as Radio Orion. Never use another voice.
5. Per-clip mastering: Radio Orion chain (\`highpass=f=75,acompressor=…,loudnorm=I=-16:TP=-1.5:LRA=11\`), 24 kHz mono PCM. For long chants, apply loudnorm per clip carefully (two-pass or consistent gain) so verse loudness stays even.
6. Assemble: concatenate clips with configurable silence — e.g. 1.2 s between verses, 2.5 s between sections, 0.8 s lead-in, 2.0 s tail. Record each clip's measured start/end with \`ffprobe\`.
7. Encode final: \`24k\` mono \`24 kHz\` AAC \`.m4a\` \`+faststart\` (Radio Orion lean format). Optionally also keep a 48–64 kbps variant if listening tests find 24 kbps dull on sustained chant vowels (open decision).
8. Write \`chants/audio/<id>.manifest.json\` and update \`chants/audio/index.json\`.
9. Modes: \`--dry-run\` (character count + cost estimate, no API calls), \`--only=<id>\`, \`--section=<id>\`, \`--force\`. Default is dry-run.
10. **Spending rule:** any real TTS render spends xAI credits. AGY/Raga Drone bot runs renders only after Avinash approves the dry-run estimate.

### 4.4 Verse-timestamped manifest (\`chants/audio/<id>.manifest.json\`)
\`\`\`json
{
  "schema": "ragadrone-chant-audio-v1",
  "id": "nirvana-shatakam",
  "audio": "chants/audio/nirvana-shatakam.m4a",
  "durationSec": 312.4,
  "format": { "codec": "aac", "bitrateKbps": 24, "sampleRate": 24000, "channels": 1 },
  "voice": { "provider": "xai-tts", "voice_id": "orion", "language": "<decided>" },
  "renderedOn": "YYYY-MM-DD",
  "textSha256": "<hash of the proofread text file>",
  "sections": [
    { "id": "v1", "n": 1, "startSec": 0.8, "endSec": 14.6 },
    { "id": "v2", "n": 2, "startSec": 15.8, "endSec": 29.9 }
  ]
}
\`\`\`
- \`textSha256\` lets a validator flag audio that is stale relative to an edited text.
- Playback sync: on \`timeupdate\`/\`requestAnimationFrame\`, find the section whose \`[startSec, endSec)\` contains \`audio.currentTime\`; intra-verse progress = \`(t - startSec) / (endSec - startSec)\`.
- \`index.json\`: \`[{ id, title, group, audio, manifest, durationSec, bytes, status }]\`.

### 4.5 Hosting, size budget & offline use
- Size at 24 kbps mono ≈ 0.18 MB/min. Estimate: short stotras 3–8 min (~0.5–1.5 MB); Vishnu Sahasranama ~20–30 min (~4–5.5 MB); Lalitha Sahasranama similar or longer; Devi Mahatmyam full ~1.5–2 h (~16–22 MB). Durations are estimates until rendered.
- Hosting options (open decision):
  1. **Commit into the repo** under \`chants/audio/\` and publish via Pages \`docs/\` — simplest, works offline after first load, but grows the git repo. Fine for the launch set; reconsider for full Devi Mahatmyam.
  2. **Cloudflare R2** (Radio Orion already has \`radio:upload-r2\` guarded by \`r2-guard.mjs\`) — only if Avinash authorizes; adds a cross-origin dependency.
- Offline: optional service worker \`sw.js\` caching shell + chant audio on demand ("Save for offline" per chant). Not present today; v2 item.
- Deploy workflow must include \`.m4a\` files (see Epic 1).

### 4.6 Pronunciation & language — must be tested
- Radio Orion uses Orion for Hindi (\`language: "hi"\`) with Devanagari input; **Sanskrit has never been rendered in Radio Orion**, and whether xAI TTS accepts \`language: "sa"\` is unverified.
- Plan: render the same 2–3 test verses (one Vedic mantra, one Shankaracharya verse, one sahasranama shloka) with \`language: "hi"\` and, if accepted, \`"sa"\`; Avinash listens and picks. Record the choice in \`tools/orion-chant.config.json\`.
- Vedic svara (udātta/anudātta/svarita) accents are not expected from a TTS voice; the tab should not claim Vedic accent fidelity. Optional note in the chant info panel.

### 4.7 Optional subtle tanpura drone bed
- Not baked into the audio (same principle as Radio Orion's runtime bridges). Generate live in the browser with the existing \`orion-string\` tanpura preset from \`physical-models.js\`, routed to \`busChants\`, default **off**, low level (e.g. −24 dB relative to voice).
- Sa defaults to C♯ (Tab 1 default) — or match the chant's recitation pitch if measurable (open decision). Drone string: Sa–Pa by default.

Acceptance:
- [ ] Renderer dry-run reports characters and estimated cost without any API call.
- [ ] Rendered files are 24 kHz mono AAC \`.m4a\` (or the approved variant), loudness ≈ −16 LUFS, no clipping.
- [ ] Manifest section timings match audible verse boundaries within ±100 ms (spot-check 5 verses per chant).
- [ ] Re-running the renderer with unchanged text makes zero TTS calls (cache hit).
- [ ] No API key or secret appears in the repo, in \`docs/\`, or in browser code.
- [ ] Every rendered chant's \`textSha256\` matches its proofread text.

---

## Epic 5 — Existing Backlog & Polish (preserved from \`NEXT.md\`)

- [ ] Optional: add one more raga with correct komal/tivra offsets (user-chosen) — *Now*
- [ ] Lightweight shruti fine-tune UI (cents offset per swara) without breaking default 12-TET Sa — *Later*
- [ ] Export short practice loop as WAV (offline render) — *Later*
- [ ] Mobile layout polish for phone practice — *Later* (extend to all three tabs)
- New polish: offline caching of chant audio; Media Session controls; Telugu-script display (if wanted).

---

## 6. Phased AGY Delivery Order

| Phase | Deliverable | Depends on | Notes |
|------:|-------------|-----------|-------|
| P0 | Decisions in §7 answered by Avinash | — | Especially tab-switch audio policy, Sanskrit TTS language test, hosting |
| P1 | Epic 1 shell + audio bus + Tab 1 hooks + deploy workflow update | P0 | No visual change to Tab 1 content |
| P2 | Epic 3 scroll UI with texts only (no audio), launch-set texts proofread | P1 | Lets Avinash review the Enigmatic Scrolls look early |
| P3 | Epic 4 renderer + TTS language listening test + render launch set | P2 texts proofread, Avinash approval of cost | Offline, MacBook Air |
| P4 | Epic 3 playback + verse sync + tanpura bed | P3 | Manifests from P3 |
| P5 | Epic 2 Western Classical tab + starter scores | P1 | Can run in parallel with P2–P4 |
| P6 | Remaining repertoire, Epic 5 backlog, mobile polish, optional offline SW | P4, P5 | |

Each phase: AGY implements on the MacBook Air, runs validators, verifies locally via \`python3 -m http.server 8766\`, and reports back; commits/pushes only when Avinash approves.

## 7. Open Product Decisions for Avinash

1. **Tab names & order:** proposed "Raga Drone · Western Classical · Sacred Chants". OK?
2. **Audio on tab switch:** pause the leaving tab (proposed default) vs allow Tab 1 drone to continue under other tabs.
3. **Western repertoire:** confirm the 9 starter works (§2.3) and preferred default instrument (harpsichord vs fortepiano).
4. **Chant launch set & order:** confirm §3.1 v1 list; include Hanuman Chalisa / Aditya Hridayam?
5. **Sanskrit voice:** approve a small paid TTS test of Orion with \`hi\` vs \`sa\` language codes; who proofreads Sanskrit texts.
6. **Audio hosting:** commit \`.m4a\` to the repo/Pages vs Cloudflare R2 (R2 only with your authorization).
7. **Bitrate:** keep Radio Orion's 24 kbps mono, or use a higher bitrate for chant quality.
8. **Tanpura bed:** default off (proposed) and Sa pitch.
9. **Extra scripts:** add Telugu script display for chants?
10. **Meanings:** confirm concise original English paraphrases are acceptable (no copied modern translations).
