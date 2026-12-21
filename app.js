// Raga Drone — Classical Audio Engine, Samay Chakra Auto-Controller & Tactile Instrument Wiring
(function () {
  "use strict";

  const {
    ROOTS,
    SWARA_META,
    JUST_CENTS,
    PRAHARS,
    RAGA_CATALOG,
    TAALS,
    TABLA_ORNAMENTS,
    getPraharForHour,
    getDefaultRagaForHour,
    RagaTapestry,
  } = window;

  const TEMPOS = [48, 56, 62, 68, 76, 84, 92, 100, 112, 124, 140, 160, 180];
  const ALAP_LABELS = [
    "1 · Drone Only",
    "2 · Meditative",
    "3 · Alap Flow",
    "4 · Flowing Jor",
    "5 · Expressive Gat",
  ];
  const VOICES = [
    { id: "sitar", name: "Sitar / Veena", harmonicity: 2.5, modIdx: 5.5, attack: 0.015, decay: 0.42, sustain: 0.48, release: 2.1, portamento: 0.11, cutoff: 3400 },
    { id: "bansuri", name: "Bansuri Flute", harmonicity: 1.0, modIdx: 1.4, attack: 0.14, decay: 0.22, sustain: 0.82, release: 1.3, portamento: 0.2, cutoff: 2100 },
    { id: "esraj", name: "Esraj Bowed", harmonicity: 1.5, modIdx: 2.8, attack: 0.2, decay: 0.28, sustain: 0.78, release: 1.5, portamento: 0.24, cutoff: 1950 },
    { id: "harmonium", name: "Harmonium", harmonicity: 2.0, modIdx: 3.4, attack: 0.05, decay: 0.2, sustain: 0.75, release: 1.25, portamento: 0.04, cutoff: 2300 },
  ];
  const TABLA_EXPRESSION_HINTS = [
    { short: "Theka", desc: "Steady theka" },
    { short: "Tinted", desc: "Light bol colour" },
    { short: "Khartal", desc: "Gentle rela & teka" },
    { short: "Baithak", desc: "Human solo phrasing" },
    { short: "Gat", desc: "Phrases & mukhra" },
    { short: "Kaidaa", desc: "Denser clusters" },
    { short: "Layakari", desc: "Full cadence" },
  ];
  const ORNAMENT_IDS = ["ornRela", "ornChakkardar", "ornTeka", "ornMukhra", "ornTihai", "ornPhrase", "ornVariation", "ornKhali"];

  const TIMBRE_MULT = {
    bright: 1.2,
    mellow: 1.0,
    dark: 0.78,
  };

  // Application State
  const state = {
    samayAuto: true,
    currentHour: new Date().getHours(),
    praharId: getPraharForHour(new Date().getHours()).id,
    ragaId: getDefaultRagaForHour(new Date().getHours()).id,
    ragaFilter: "samay", // "samay" | "Hindustani" | "Carnatic"
    rootIdx: 1, // Default C# (Kali 1 — classic concert sitar/vocal root)
    bpm: 80,
    alapLevel: 3, // 1..5
    voiceIdx: 0, // 0..3
    taalId: "teentaal",
    droneOn: true,
    ragaOn: true,
    tablaOn: true,
    droneVol: 62,
    loopVol: 85,
    tablaVol: 68,
    tablaDynamic: true,
    tablaExpression: 4,
    unlinkTablaTempo: false,
    tablaBpm: 120,
    playing: true,
    tabActive: true,
    audioAwake: false,
    audioReady: false,
    lastSemitone: 0,
    phraseQueue: [],
    phraseStepTimer: null,
    tanpuraTimer: null,
    tanpuraIdx: 0,
    dynamicCycle: null,
    matraIdx: 0,
  };

  // Audio Graph Handles
  let masterGain, reverb, droneGain, loopGain, tablaGain;
  let dronePadOscs = [], dronePadEnv, dronePadFilter, tanpuraStrings = [], tanpuraFilter;
  let melodySynth, melodyFilter, andolanLfo;
  let bayan, dayan, dayanPing, tik, tablaSeq = null;
  let pmReady = false, pmTanpura = [], pmVoice = null, pmTarab = null, pmTarabGain = null, pmDrum = null;
  let phraseArcStep = 0;
  let soundFadeTimeout = null;
  let ensureAudioPromise = null;

  // Tapestry Instance
  const tapestry = RagaTapestry.create(document.getElementById("tapestry"));

  // DOM Elements
  const clockReadout = document.getElementById("clockReadout");
  const praharReadout = document.getElementById("praharReadout");
  const samayBtn = document.getElementById("samayBtn");
  const samayLabel = document.getElementById("samayLabel");
  const audioChip = document.getElementById("audioChip");
  const audioChipText = document.getElementById("audioChipText");
  const gestureVeil = document.getElementById("gestureVeil");
  const rosetteBtn = document.getElementById("rosetteBtn");
  const rosetteRaga = document.getElementById("rosetteRaga");
  const rosetteAction = document.getElementById("rosetteAction");
  const jawariReadout = document.getElementById("jawariReadout");
  const tumbaBowl = document.getElementById("tumbaBowl");
  const samayChakraSvg = document.getElementById("samayChakraSvg");
  const pardaRail = document.getElementById("pardaRail");
  const liveSwaraBadge = document.getElementById("liveSwaraBadge");
  const plaqueRagaName = document.getElementById("plaqueRagaName");
  const plaqueRagaScript = document.getElementById("plaqueRagaScript");
  const plaqueMeta = document.getElementById("plaqueMeta");
  const plaqueRasa = document.getElementById("plaqueRasa");
  const plaqueSwaras = document.getElementById("plaqueSwaras");
  const droneStringBadge = document.getElementById("droneStringBadge");
  const voiceBusBadge = document.getElementById("voiceBusBadge");
  const taalBusBadge = document.getElementById("taalBusBadge");
  const ragaListEl = document.getElementById("ragaList");
  const taalSelectEl = document.getElementById("taalSelect");
  const bolRibbonEl = document.getElementById("bolRibbon");
  const bayanBtn = document.getElementById("bayanBtn");
  const dayanBtn = document.getElementById("dayanBtn");
  const bayanExprLabel = document.getElementById("bayanExprLabel");
  const bayanCaption = document.getElementById("bayanCaption");
  const dayanMatraCounter = document.getElementById("dayanMatraCounter");
  const dayanBol = document.getElementById("dayanBol");
  const dayanCaption = document.getElementById("dayanCaption");
  const ornamentDrawer = document.getElementById("ornamentDrawer");
  const ornamentsBtn = document.getElementById("ornamentsBtn");
  const gramArohana = document.getElementById("gramArohana");
  const gramAvarohana = document.getElementById("gramAvarohana");
  const gramPakad = document.getElementById("gramPakad");
  const gramVadi = document.getElementById("gramVadi");
  const gramShruti = document.getElementById("gramShruti");

  // Cached interactive & animated DOM references (avoids repeated querySelector scans & reflows)
  const bayanPudi = bayanBtn.querySelector(".drum-pudi");
  const dayanPudi = dayanBtn.querySelector(".drum-pudi");
  const tumbaStringEls = [0, 1, 2, 3].map((i) => document.querySelector(`.t-str[data-tstr="${i}"]`));
  const dandStringEls = [0, 1, 2, 3].map((i) => document.querySelector(`.string-line[data-str="${i}"]`));
  const pegSa = document.querySelector('.khunti-unit[data-peg="sa"]');
  const pegLaya = document.querySelector('.khunti-unit[data-peg="laya"]');
  const pegAlap = document.querySelector('.khunti-unit[data-peg="alap"]');
  const pegVoice = document.querySelector('.khunti-unit[data-peg="voice"]');
  const valSaEl = document.getElementById("valSa");
  const knobSaEl = document.getElementById("knobSa");
  const valLayaEl = document.getElementById("valLaya");
  const knobLayaEl = document.getElementById("knobLaya");
  const valAlapEl = document.getElementById("valAlap");
  const knobAlapEl = document.getElementById("knobAlap");
  const valVoiceEl = document.getElementById("valVoice");
  const knobVoiceEl = document.getElementById("knobVoice");
  const toggleDroneBtn = document.getElementById("toggleDrone");
  const toggleRagaBtn = document.getElementById("toggleRaga");
  const toggleTablaBtn = document.getElementById("toggleTabla");
  const traditionTabEls = Array.from(document.querySelectorAll("#traditionTabs .tab-btn"));

  let pardaFretEls = [];
  let praharArcEls = [];
  let chakraClockDot = null;
  let lastRagaListKey = "";

  // Zero-reflow Web Animations API helper
  const activeAnims = new WeakMap();
  function restartAnim(el, keyframes, timing) {
    if (!el || typeof el.animate !== "function") return;
    const prev = activeAnims.get(el);
    if (prev) {
      try { prev.cancel(); } catch {}
    }
    const anim = el.animate(keyframes, timing);
    activeAnims.set(el, anim);
  }

  // ─── Pitch & 22-Shruti Just Intonation Helpers ─────────────────────────────
  function currentRaga() {
    return RAGA_CATALOG[state.ragaId] || RAGA_CATALOG.yaman;
  }

  function currentPrahar() {
    return PRAHARS.find((p) => p.id === state.praharId) || getPraharForHour(state.currentHour);
  }

  function currentVoice() {
    return VOICES[state.voiceIdx] || VOICES[0];
  }

  function currentTaal() {
    return TAALS[state.taalId] || TAALS.teentaal;
  }

  function rootMidi() {
    return 48 + state.rootIdx; // C3..B3 concert register
  }

  function swaraLabel(semitone) {
    const m = ((semitone % 12) + 12) % 12;
    const label = SWARA_META[m] ? SWARA_META[m].short : "Sa";
    if (semitone < 0) return label + "̣";
    if (semitone >= 12) return label + "'";
    return label;
  }

  function swaraCents(semitoneFromSa, raga) {
    const mod = ((semitoneFromSa % 12) + 12) % 12;
    if (raga && raga.shruti && typeof raga.shruti[mod] === "number") {
      return raga.shruti[mod];
    }
    return JUST_CENTS[mod] || 0;
  }

  function noteFreq(semitoneFromSa, octaveAdd = 0, extraCents = 0, tempered = false) {
    const r = currentRaga();
    const midi = rootMidi() + semitoneFromSa + octaveAdd;
    const cents = (tempered ? 0 : swaraCents(semitoneFromSa, r)) + extraCents;
    return 440 * Math.pow(2, (midi - 69 + cents / 100) / 12);
  }

  function effectiveTablaBpm() {
    return state.unlinkTablaTempo ? state.tablaBpm : state.bpm;
  }

  // ─── Tapestry Focal Alignment behind Tumba ─────────────────────────────────
  function syncTapestryFocal() {
    if (!tumbaBowl || !window.innerWidth || !window.innerHeight) return;
    const rect = tumbaBowl.getBoundingClientRect();
    if (rect.width > 0) {
      const nx = Math.max(0.15, Math.min(0.85, (rect.left + rect.width * 0.5) / window.innerWidth));
      const ny = Math.max(0.15, Math.min(0.85, (rect.top + rect.height * 0.5) / window.innerHeight));
      tapestry.setFocalNormalized(nx, ny);
    }
  }
  let focalResizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(focalResizeTimer);
    focalResizeTimer = setTimeout(syncTapestryFocal, 150);
  });

  // ─── Dynamic Tabla Ornaments Generator (Canonical Theka + Baithak) ──────────
  function vibhagEnds(taal) {
    const parts = taal.vibhag.split("+").map(Number);
    const starts = [0];
    let pos = 0;
    for (let i = 0; i < parts.length - 1; i++) {
      pos += parts[i];
      starts.push(pos);
    }
    return starts.map((s, i, arr) => ((arr[i + 1] == null ? taal.matras : arr[i + 1]) - 1));
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function weightedPick(weights, keys) {
    const total = keys.reduce((s, k) => s + (weights[k] || 0), 0);
    if (total <= 0) return null;
    let roll = Math.random() * total;
    for (const k of keys) {
      roll -= weights[k] || 0;
      if (roll <= 0) return k;
    }
    return keys[keys.length - 1];
  }

  function buildTablaWeights() {
    const level = state.tablaExpression;
    const t = (level - 1) / 6;
    const on = (id, amount) => amount * (document.getElementById(id).checked ? 1 : 0);
    const raw = {
      rela: on("ornRela", 0.02 + t * 0.2),
      chakkardar: on("ornChakkardar", t > 0.65 ? (t - 0.65) * 0.45 : 0),
      teka: on("ornTeka", 0.04 + t * 0.18),
      phrase: on("ornPhrase", t > 0.35 ? (t - 0.35) * 0.22 : 0),
      mukhra: on("ornMukhra", t > 0.45 ? (t - 0.45) * 0.28 : 0),
      tihai: on("ornTihai", t > 0.55 ? (t - 0.55) * 0.22 : 0),
      variation: on("ornVariation", 0.08 + t * 0.22),
      rest: on("ornKhali", 0.02 + t * 0.1),
    };
    const bpm = effectiveTablaBpm();
    const f = bpm <= 120 ? 1 : Math.max(0.35, 1 - (bpm - 120) / 160);
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      out[k] = k === "rest" ? v * (1 + (1 - f) * 0.5) : v * f;
    }
    return out;
  }

  function generateDynamicCycle(taalId) {
    const t = TAALS[taalId] || TAALS.teentaal;
    const orn = TABLA_ORNAMENTS[taalId] || TABLA_ORNAMENTS.teentaal;
    const lightSet = new Set(t.light || []);
    const vibEnds = new Set(vibhagEnds(t));
    const weights = buildTablaWeights();
    const cycle = [];
    for (let i = 0; i < t.matras; i++) {
      const baseBol = t.bols[i];
      const isSam = i === 0;
      const isLight = lightSet.has(i);
      const isEnd = vibEnds.has(i);
      if (isSam) {
        cycle.push({ type: "bol", bol: baseBol });
        continue;
      }
      if (isLight && weights.rest > 0 && Math.random() < weights.rest * 0.35) {
        cycle.push({ type: "rest" });
        continue;
      }
      const body = !isEnd && !isSam;
      const w = body ? weights : { ...weights, mukhra: 0, tihai: 0, phrase: 0 };
      const choice = weightedPick(w, ["rela", "chakkardar", "teka", "phrase", "mukhra", "tihai", "variation"]);
      if (choice === "rela" && orn.relas.length) cycle.push({ type: "rela", strokes: pickRandom(orn.relas).slice() });
      else if (choice === "chakkardar" && orn.relas.length) cycle.push({ type: "chakkardar", strokes: pickRandom(orn.relas).slice() });
      else if (choice === "teka" && orn.tekas.length) cycle.push({ type: "teka", strokes: pickRandom(orn.tekas).slice() });
      else if (choice === "variation" && orn.variations[baseBol]) cycle.push({ type: "bol", bol: pickRandom(orn.variations[baseBol]) });
      else cycle.push({ type: "bol", bol: baseBol });
    }
    return cycle;
  }

  function bolSequenceLabel(cycle) {
    return cycle.map((ev) => (ev.type === "bol" ? ev.bol : ev.type === "rest" ? "·" : `(${ev.strokes.join("-")})`)).join(" ");
  }

  // ─── Tone.js Classical Synthesis Engine ─────────────────────────────────────
  function isRagaTabActive() {
    if (window.RagaAudioBus && typeof window.RagaAudioBus.getActiveTab === "function") {
      return window.RagaAudioBus.getActiveTab() === "raga";
    }
    return state.tabActive;
  }

  async function resumeAudioContext() {
    if (window.RagaAudioBus && typeof window.RagaAudioBus.ensureContext === "function") {
      return window.RagaAudioBus.ensureContext();
    }
    if (typeof Tone === "undefined") return false;
    try {
      const startP = Tone.start();
      if (Tone.context && Tone.context.rawContext && Tone.context.rawContext.state !== "running") {
        Tone.context.rawContext.resume().catch(() => {});
      }
      await Promise.race([startP, new Promise((r) => setTimeout(r, 1200))]);
    } catch {}
    return Boolean(Tone.context && Tone.context.state === "running");
  }

  async function ensureAudio() {
    if (typeof Tone === "undefined") return false;
    const running = await resumeAudioContext();
    if (!running) {
      state.audioAwake = false;
      return false;
    }
    if (state.audioReady) {
      state.audioAwake = true;
      return true;
    }
    if (ensureAudioPromise) return ensureAudioPromise;

    ensureAudioPromise = (async () => {
      try {
        const ragaOut = window.RagaAudioBus && typeof window.RagaAudioBus.getBus === "function"
          ? window.RagaAudioBus.getBus("raga")
          : new Tone.Limiter(-2.5).toDestination();
        masterGain = new Tone.Gain(state.playing ? 0.72 : 0).connect(ragaOut);

        // Warm stereo baithak convolution room (1.15s acoustic chamber; tighter send on drums)
        const rawCtx = Tone.context.rawContext;
        const melReverbSend = new Tone.Gain(0.24);
        const drumReverbSend = new Tone.Gain(0.11);
        try {
          const irLen = Math.round(rawCtx.sampleRate * 1.15);
          const irBuf = rawCtx.createBuffer(2, irLen, rawCtx.sampleRate);
          for (let ch = 0; ch < 2; ch++) {
            const d = irBuf.getChannelData(ch);
            let lp = 0;
            for (let i = 0; i < irLen; i++) {
              const t = i / rawCtx.sampleRate;
              const env = Math.exp(-t * 4.4) * (1 - Math.exp(-t * 110));
              const w = (Math.random() * 2 - 1) * env;
              lp = lp * 0.72 + w * 0.28; // warm wooden-room high-frequency damping
              d[i] = lp * (i < rawCtx.sampleRate * 0.03 ? 0.5 : 0.34);
            }
          }
          const conv = rawCtx.createConvolver();
          conv.buffer = irBuf;
          melReverbSend.connect(conv);
          drumReverbSend.connect(conv);
          conv.connect(masterGain.input);
          reverb = conv;
        } catch {
          reverb = new Tone.Reverb({ decay: 1.5, preDelay: 0.02, wet: 1 }).connect(masterGain);
          melReverbSend.connect(reverb);
          drumReverbSend.connect(reverb);
        }

        droneGain = new Tone.Gain(0).connect(masterGain);
        loopGain = new Tone.Gain(0).connect(masterGain);
        tablaGain = new Tone.Gain(0).connect(masterGain);
        droneGain.connect(melReverbSend);
        loopGain.connect(melReverbSend);
        tablaGain.connect(drumReverbSend);

        // 1. Persistent Miraj Tanpura Drone Bed (4 detuned oscillators provide organic chorus beating directly)
        dronePadFilter = new Tone.Filter({ frequency: 1180, type: "lowpass", rolloff: -24, Q: 1.4 }).connect(droneGain);
        dronePadEnv = new Tone.Gain(0).connect(dronePadFilter);
        const rInit = currentRaga();
        const initPadFreqs = [
          { hz: noteFreq(0, 0), detune: 0 },
          { hz: noteFreq(0, 0), detune: 5 },
          { hz: noteFreq(rInit.droneString, 0), detune: -3 },
          { hz: noteFreq(0, 12), detune: 4 },
        ];
        dronePadOscs = initPadFreqs.map(({ hz, detune }) =>
          new Tone.Oscillator({ frequency: hz, type: "sawtooth", detune, volume: -14 }).connect(dronePadEnv).start()
        );

        // 4 Dedicated Physical Tanpura Pluck Strings (zero PolySynth voice churn)
        tanpuraFilter = new Tone.Filter({ frequency: 2100, type: "lowpass", rolloff: -12, Q: 2.2 }).connect(droneGain);
        const jivariPeak = new Tone.Filter({ frequency: 920, type: "bandpass", Q: 1.1 }).connect(tanpuraFilter);
        tanpuraStrings = [0, 1, 2, 3].map(() => {
          const s = new Tone.Synth({
            oscillator: { type: "sawtooth" },
            envelope: { attack: 0.025, decay: 1.2, sustain: 0.12, release: 1.0 },
            volume: -6,
          }).connect(tanpuraFilter);
          s.connect(jivariPeak);
          return s;
        });

        // 2. Expressive Monophonic Melodic Voice (supports meend portamento + andolan)
        melodyFilter = new Tone.Filter({ frequency: 2800, type: "lowpass", rolloff: -24, Q: 1.6 }).connect(loopGain);
        const melChorus = new Tone.Chorus({ frequency: 1.1, delayTime: 3.8, depth: 0.25, wet: 0.18 }).start().connect(melodyFilter);
        melodySynth = new Tone.MonoSynth({
          oscillator: { type: "sawtooth" },
          filter: { Q: 2.0, type: "lowpass", rolloff: -12 },
          envelope: { attack: 0.03, decay: 0.32, sustain: 0.48, release: 1.6 },
          filterEnvelope: { attack: 0.02, decay: 0.38, sustain: 0.55, release: 1.1, baseFrequency: 480, octaves: 3.2 },
          portamento: 0.12,
          volume: -2,
        }).connect(melChorus);

        andolanLfo = new Tone.LFO({ frequency: 0.7, min: -10, max: 10 }).start();
        andolanLfo.connect(melodySynth.detune);
        andolanLfo.amplitude.value = 0;

        // 3. Sa-Tuned Tabla / Mridangam Trio (lightweight 2-node pitched Dayan instead of 6-osc FM MetalSynth)
        bayan = new Tone.MembraneSynth({
          pitchDecay: 0.04,
          octaves: 3.8,
          oscillator: { type: "sine" },
          envelope: { attack: 0.002, decay: 0.34, sustain: 0, release: 0.16 },
          volume: -1,
        }).connect(tablaGain);

        dayan = new Tone.MembraneSynth({
          pitchDecay: 0.012,
          octaves: 1.4,
          oscillator: { type: "sine" },
          envelope: { attack: 0.001, decay: 0.14, sustain: 0, release: 0.04 },
          volume: -6,
        }).connect(tablaGain);

        dayanPing = new Tone.Synth({
          oscillator: { type: "triangle" },
          envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.03 },
          volume: -15,
        }).connect(tablaGain);

        tik = new Tone.NoiseSynth({
          noise: { type: "white" },
          envelope: { attack: 0.001, decay: 0.035, sustain: 0 },
          volume: -8,
        }).connect(tablaGain);

        // 4. Load Pure Physical-Model AudioWorklet (Karplus-Strong Jawari Tanpura/Sitar, Tarab, Bowed Esraj, Bansuri, Reed Harmonium, Modal Tabla/Mridangam)
        if (Tone.context && typeof Tone.context.addAudioWorkletModule === "function") {
          try {
            if (window.RagaAudioBus && typeof window.RagaAudioBus.ensureWorklet === "function") {
              await window.RagaAudioBus.ensureWorklet("physical-models.js");
            } else {
              await Tone.context.addAudioWorkletModule("physical-models.js");
            }
            pmTanpura = [0, 1, 2, 3].map(() => {
              const n = Tone.context.createAudioWorkletNode("orion-string", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
              n.port.postMessage({ type: "config", preset: "tanpura" });
              Tone.connect(n, tanpuraFilter);
              return n;
            });
            pmVoice = Tone.context.createAudioWorkletNode("orion-voice", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
            Tone.connect(pmVoice, melodyFilter);
            pmTarab = Tone.context.createAudioWorkletNode("orion-tarab", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
            pmTarabGain = new Tone.Gain(0.28).connect(melodyFilter);
            Tone.connect(pmVoice, pmTarab);
            Tone.connect(pmTarab, pmTarabGain);
            pmDrum = Tone.context.createAudioWorkletNode("orion-drum", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
            Tone.connect(pmDrum, tablaGain);
            pmReady = true;
            console.log("🎵 Physical-model AudioWorklet active (Tanpura, Sitar+Tarab, Esraj, Bansuri, Harmonium, Modal Tabla/Mridangam)");
          } catch (pmErr) {
            console.warn("Physical-model AudioWorklet unavailable; using Tone.js fallback:", pmErr);
            pmReady = false;
          }
        }

        state.audioReady = true;
        state.audioAwake = Tone.context.state === "running";
        applyVoiceAndRagaTimbre();
        tuneTablaToSa();
        setVolumes();
        safeRampParam(masterGain.gain, state.playing ? 0.72 : 0, 0.25);
        return state.audioAwake;
      } finally {
        ensureAudioPromise = null;
      }
    })();
    return ensureAudioPromise;
  }

  function tuneTarabToRaga() {
    if (!pmReady || !pmTarab) return;
    const r = currentRaga();
    const freqs = [];
    for (const st of r.notes) freqs.push(noteFreq(st, 12));
    for (const st of r.notes) {
      if (freqs.length >= 13) break;
      freqs.push(noteFreq(st, 24));
    }
    try { pmTarab.port.postMessage({ type: "tune", freqs }); } catch {}
  }

  function applyVoiceAndRagaTimbre() {
    if (!state.audioReady) return;
    const r = currentRaga();
    const v = currentVoice();
    const tMult = TIMBRE_MULT[r.timbre] || 1.0;

    melodyFilter.frequency.rampTo(Math.round(v.cutoff * tMult * (pmReady ? 1.45 : 1.0)), 0.35);
    dronePadFilter.frequency.rampTo(r.timbre === "dark" ? 950 : r.timbre === "bright" ? 1380 : 1180, 0.35);
    tanpuraFilter.frequency.rampTo(r.timbre === "dark" ? 2600 : r.timbre === "bright" ? 3800 : 3200, 0.35);

    if (pmReady && pmVoice) {
      try {
        pmVoice.port.postMessage({ type: "model", id: v.id, portamento: v.id === "harmonium" ? 0 : v.portamento });
        if (pmTarabGain) {
          const hasTarab = v.id === "sitar" || v.id === "esraj";
          safeRampParam(pmTarabGain.gain, hasTarab ? (v.id === "sitar" ? 0.32 : 0.22) : 0, 0.15);
        }
        tuneTarabToRaga();
      } catch {}
    }

    const oscType = v.id === "bansuri" ? "triangle" : "sawtooth";
    melodySynth.set({
      oscillator: { type: oscType },
      portamento: v.id === "harmonium" ? 0 : v.portamento,
      envelope: { attack: v.attack, decay: v.decay, sustain: v.sustain, release: v.release },
      filterEnvelope: {
        baseFrequency: Math.round(480 * tMult),
        octaves: v.id === "sitar" ? 3.4 : v.id === "bansuri" ? 2.2 : 2.8,
        sustain: 0.55,
      },
    });
  }

  function tuneTablaToSa() {
    // Dayan pitch is computed dynamically from dayanSaHz() on every strike
    state.dayanHz = dayanSaHz();
  }

  function bayanSaHz(semitoneOffset = 0) {
    return Math.max(55, Math.min(140, noteFreq(semitoneOffset, -12)));
  }

  function dayanSaHz() {
    return Math.max(180, Math.min(440, noteFreq(0, 12)));
  }

  function strikeDayan(hz, dur, time, vel) {
    const t = safeDrumTime("dayan", time);
    dayan.triggerAttackRelease(hz, dur, t, vel);
    if (dayanPing) {
      dayanPing.triggerAttackRelease(hz * 2.0, "32n", t, vel * 0.55);
    }
  }

  function safeRampParam(param, target, durationSec = 0.2) {
    if (!param || typeof Tone === "undefined") return;
    const now = Tone.now();
    const cur = Math.max(0, Number(param.value) || 0);
    const dst = Math.max(0, Number(target) || 0);
    param.cancelScheduledValues(now);
    param.setValueAtTime(cur, now);
    if (durationSec > 0) {
      param.linearRampToValueAtTime(dst, now + durationSec);
    } else {
      param.setValueAtTime(dst, now);
    }
  }

  function setVolumes() {
    if (!state.audioReady) return;
    safeRampParam(droneGain.gain, state.droneOn ? (state.droneVol / 100) * 0.85 : 0, 0.2);
    safeRampParam(loopGain.gain, state.ragaOn ? (state.loopVol / 100) * 0.72 : 0, 0.2);
    safeRampParam(tablaGain.gain, state.tablaOn ? (state.tablaVol / 100) * 0.82 : 0, 0.2);
  }

  // ─── Monotonic Tone.js Scheduling Guard ─────────────────────────────────────
  let lastMelTime = 0;
  let lastDroneTime = 0;
  const lastDrumTime = { bayan: 0, dayan: 0, tik: 0 };
  let melodyReleaseTimer = null;

  function safeAudioNow(kind = "mel") {
    if (typeof Tone === "undefined") return 0;
    const now = Tone.now() + 0.015;
    if (kind === "drone") {
      lastDroneTime = Math.max(lastDroneTime + 0.003, now);
      return lastDroneTime;
    }
    lastMelTime = Math.max(lastMelTime + 0.003, now);
    return lastMelTime;
  }

  function safeDrumTime(drum, requestedTime) {
    const nowMin = typeof Tone !== "undefined" ? Tone.now() + 0.002 : 0;
    const req = Number(requestedTime);
    const base = Number.isFinite(req) && req >= nowMin ? req : nowMin;
    const t = Math.max(lastDrumTime[drum] + 0.003, base);
    lastDrumTime[drum] = t;
    return t;
  }

  // ─── 4-String Cyclic Miraj Tanpura Engine ──────────────────────────────────
  function stopTanpura() {
    clearTimeout(state.tanpuraTimer);
    state.tanpuraTimer = null;
    if (dronePadEnv) {
      try { safeRampParam(dronePadEnv.gain, 0, 0.16); } catch {}
    }
    if (pmReady && pmTanpura.length) {
      const now = Tone.context.rawContext.currentTime;
      pmTanpura.forEach((n) => {
        try { n.port.postMessage({ type: "damp", time: now }); } catch {}
      });
    } else {
      tanpuraStrings.forEach((s) => {
        try { s.triggerRelease(safeAudioNow("drone")); } catch {}
      });
    }
  }

  function syncDrone() {
    clearTimeout(state.tanpuraTimer);
    state.tanpuraTimer = null;
    if (!state.playing || !state.droneOn) {
      stopTanpura();
      return;
    }
    const r = currentRaga();
    const strSemitones = [r.droneString, 12, 12, 0]; // Pa/Ma/Ni -> Upper Sa' -> Upper Sa' -> Low Sa
    const gapsMs = [1220, 960, 1220, 1780]; // Natural slow Miraj tanpura cycle (~5.2s) with 6-9s overlapping ring

    if (state.audioReady && state.audioAwake && dronePadOscs.length === 4 && dronePadEnv) {
      if (pmReady) {
        // Pure physical tanpura: silence the synthetic sawtooth pad completely
        try { safeRampParam(dronePadEnv.gain, 0, 0.25); } catch {}
      } else {
        const targetFreqs = [noteFreq(0, 0), noteFreq(0, 0), noteFreq(r.droneString, 0), noteFreq(0, 12)];
        dronePadOscs.forEach((osc, i) => {
          try { osc.frequency.rampTo(targetFreqs[i], 0.3); } catch {}
        });
        try { safeRampParam(dronePadEnv.gain, 0.42, 0.85); } catch {}
      }
    }
    tuneTarabToRaga();

    state.tanpuraIdx = 0;
    const stepPluck = () => {
      if (!state.playing || !state.droneOn) return;
      const idx = state.tanpuraIdx % 4;
      const semi = strSemitones[idx];
      if (state.audioReady && state.audioAwake) {
        if (pmReady && pmTanpura[idx]) {
          try {
            // Subtle organic human pluck nuance: slight +/-1.2c tuning warmth on duplicate Joda Sa' strings & velocity variation
            const jodaOffset = idx === 1 ? -0.9 : idx === 2 ? 0.9 : 0;
            const hz = noteFreq(semi, 0, jodaOffset);
            const vel = (idx === 3 ? 0.92 : 0.72) * (0.94 + Math.random() * 0.12);
            pmTanpura[idx].port.postMessage({ type: "pluck", freq: hz, vel, time: Tone.context.rawContext.currentTime + 0.015 });
          } catch {}
        } else if (tanpuraStrings[idx]) {
          try {
            tanpuraStrings[idx].triggerAttackRelease(noteFreq(semi, 0), 1.3, safeAudioNow("drone"), idx === 3 ? 0.92 : 0.74);
          } catch {}
        }
      }
      flashStringUI(idx);
      tapestry.triggerDronePluck(idx);
      state.tanpuraIdx++;
      const jitterMs = Math.round((Math.random() - 0.5) * 70);
      state.tanpuraTimer = setTimeout(stepPluck, Math.max(400, gapsMs[idx] + jitterMs));
    };
    stepPluck();
  }

  function flashStringUI(strIdx) {
    const idx = strIdx & 3;
    const tStr = tumbaStringEls[idx];
    const dStr = dandStringEls[idx];
    if (tStr) {
      restartAnim(
        tStr,
        [
          { transform: "translateX(-1.5px)", boxShadow: "0 0 8px #ffd98a", background: "#fff2cc" },
          { transform: "translateX(1.5px)", boxShadow: "0 0 7px #ffd98a", offset: 0.25 },
          { transform: "translateX(-1px)", offset: 0.5 },
          { transform: "translateX(0.8px)", offset: 0.75 },
          { transform: "translateX(0)", boxShadow: "none" },
        ],
        { duration: 460, easing: "ease-out" }
      );
    }
    if (dStr) {
      restartAnim(
        dStr,
        [
          { transform: "translateY(-1.6px)", boxShadow: "0 0 8px rgba(255, 220, 130, 0.85)" },
          { transform: "translateY(1.6px)", offset: 0.25 },
          { transform: "translateY(-1px)", offset: 0.5 },
          { transform: "translateY(0.8px)", offset: 0.75 },
          { transform: "translateY(0)", boxShadow: "none" },
        ],
        { duration: 380, easing: "ease-out" }
      );
    }
  }

  // ─── Expressive Arohana / Avarohana / Pakad Melodic Phrase Sequencer ───────
  function buildNextPhrase(r) {
    let p = buildNextPhraseRaw(r);
    const durbal = new Set(r.durbal || []);
    const alpa = new Set(r.alpa || []);
    if (durbal.size || alpa.size) {
      p = p.filter((st) => {
        const m = ((st % 12) + 12) % 12;
        if (durbal.has(m)) return Math.random() < 0.3;
        if (alpa.has(m)) return Math.random() < 0.5;
        return true;
      });
      if (!p.length) p = [r.vadi];
    }
    return p;
  }

  // ─── Per-Raga Grammar Transition Graph + Alap Arc Phrase Generator ─────────
  const ragaGraphCache = new Map();
  function getRagaGraph(r) {
    if (ragaGraphCache.has(r.id)) return ragaGraphCache.get(r.id);
    const edges = new Map();
    const addSeq = (seq, weight) => {
      for (let i = 0; i < seq.length - 1; i++) {
        const a = seq[i], b = seq[i + 1];
        if (!edges.has(a)) edges.set(a, []);
        for (let w = 0; w < weight; w++) edges.get(a).push(b);
      }
    };
    addSeq(r.arohana, 2);
    addSeq(r.avarohana, 2);
    (r.pakad || []).forEach((p) => addSeq(p, 4)); // pakad transitions strongly favoured
    ragaGraphCache.set(r.id, edges);
    return edges;
  }

  function buildNextPhraseRaw(r) {
    phraseArcStep = (phraseArcStep + 1) % 6;
    const roll = Math.random();
    // 45% canonical pakad/sanchara motif
    if (roll < 0.45 && r.pakad && r.pakad.length) {
      return pickRandom(r.pakad).slice();
    }
    // 55% grammar-legal random walk along the raga's directed chalan graph (guided by Alap register arc)
    const edges = getRagaGraph(r);
    const nyasList = Array.isArray(r.nyas) && r.nyas.length ? r.nyas : [0, r.vadi, r.samvadi];
    const startPool = phraseArcStep <= 1
      ? r.arohana.filter((x) => x <= 5)
      : phraseArcStep <= 3
        ? [r.vadi, ...nyasList]
        : r.avarohana.filter((x) => x >= 5);
    let cur = startPool.length ? pickRandom(startPool) : r.arohana[0];
    const targetLen = 4 + Math.floor(Math.random() * 4);
    const out = [cur];
    for (let i = 1; i < targetLen; i++) {
      const nexts = edges.get(cur);
      if (!nexts || !nexts.length) break;
      const nxt = pickRandom(nexts);
      out.push(nxt);
      cur = nxt;
      if (i >= 3 && nyasList.includes(((cur % 12) + 12) % 12) && Math.random() < 0.45) break;
    }
    return out;
  }

  function stopRagaLoop() {
    clearTimeout(state.phraseStepTimer);
    state.phraseStepTimer = null;
    clearTimeout(melodyReleaseTimer);
    melodyReleaseTimer = null;
    state.melNoteOn = false;
    if (pmReady && pmVoice) {
      const now = Tone.context.rawContext.currentTime;
      try {
        pmVoice.port.postMessage({ type: "andolan", depth: 0, rate: 0.7, time: now });
        pmVoice.port.postMessage({ type: "noteOff", time: now });
      } catch {}
    }
    if (andolanLfo) {
      try { safeRampParam(andolanLfo.amplitude, 0, 0.04); } catch {}
    }
    if (melodySynth) {
      try { melodySynth.triggerRelease(safeAudioNow("mel")); } catch {}
    }
  }

  function soundSwara(semitone, durationSec, velocity = 0.76, adHoc = false) {
    const r = currentRaga();
    const mod = ((semitone % 12) + 12) % 12;
    const isVadi = mod === r.vadi;
    const isSamvadi = mod === r.samvadi;
    const prev = state.lastSemitone;
    state.lastSemitone = mod;

    if (state.audioReady && state.audioAwake && (pmReady || melodySynth)) {
      const v = currentVoice();
      const isHarmonium = v.id === "harmonium"; // fixed-pitch reeds: tempered, no meend/andolan
      const hasAndolan = !isHarmonium && Array.isArray(r.andolan) && r.andolan.includes(mod);
      const depth = r.andolanDepth || 18;
      // Andolan swings DOWN toward the lower neighbour and back (asymmetric), slowly
      const hz = noteFreq(semitone, 12, hasAndolan ? -depth / 2 : 0, isHarmonium);
      const prevAbs = state.lastSemitoneAbs;
      const interval = typeof prevAbs === "number" ? Math.abs(semitone - prevAbs) : 99;
      const legatoVoice = v.id === "bansuri" || v.id === "esraj";
      const sitarMeend = v.id === "sitar" && interval > 0 && interval <= 3 && Math.random() < 0.45;
      const doMeend = state.melNoteOn && !adHoc && !isHarmonium && (legatoVoice || sitarMeend);

      clearTimeout(melodyReleaseTimer);
      if (pmReady && pmVoice) {
        const now = Tone.context.rawContext.currentTime + 0.015;
        try {
          pmVoice.port.postMessage({ type: "andolan", depth: hasAndolan ? depth : 0, rate: r.andolanRate || 0.7, time: now });
          if (doMeend) {
            pmVoice.port.postMessage({ type: "glide", freq: hz, time: now });
          } else {
            pmVoice.port.postMessage({ type: "noteOn", freq: hz, vel: velocity, time: now });
          }
          state.melNoteOn = true;
          state.lastSemitoneAbs = semitone;
          const holdMs = Math.max(220, durationSec * 920);
          melodyReleaseTimer = setTimeout(() => {
            state.melNoteOn = false;
            try { if (pmVoice) pmVoice.port.postMessage({ type: "noteOff", time: Tone.context.rawContext.currentTime + 0.01 }); } catch {}
          }, holdMs);
        } catch {}
      } else {
        const t = safeAudioNow("mel");
        if (andolanLfo) {
          try {
            andolanLfo.min = -depth / 2;
            andolanLfo.max = depth / 2;
            andolanLfo.frequency.value = r.andolanRate || 0.7;
            safeRampParam(andolanLfo.amplitude, hasAndolan ? 1 : 0, 0.3);
          } catch {}
        }
        try {
          if (doMeend) {
            melodySynth.setNote(hz, t);
          } else {
            melodySynth.triggerAttack(hz, t, velocity);
          }
          state.melNoteOn = true;
          state.lastSemitoneAbs = semitone;
          const holdMs = Math.max(220, durationSec * 920);
          melodyReleaseTimer = setTimeout(() => {
            state.melNoteOn = false;
            try { if (melodySynth) melodySynth.triggerRelease(safeAudioNow("mel")); } catch {}
          }, holdMs);
        } catch {}
      }
    }

    highlightFret(mod, adHoc);
    flashStringUI(1);
    liveSwaraBadge.textContent = swaraLabel(semitone);
    tapestry.triggerSwara(mod, isVadi, isSamvadi, prev, velocity);
  }

  function scheduleRagaPhraseLoop() {
    stopRagaLoop();
    if (!state.playing || !state.ragaOn || state.alapLevel <= 1) {
      return;
    }

    const stepNext = () => {
      if (!state.playing || !state.ragaOn || state.alapLevel <= 1) return;
      const r = currentRaga();
      if (state.phraseQueue.length === 0) {
        state.phraseQueue = buildNextPhrase(r);
      }
      const st = state.phraseQueue.shift();
      const mod = ((st % 12) + 12) % 12;
      const nyasSet = Array.isArray(r.nyas) ? r.nyas.map((x) => ((x % 12) + 12) % 12) : [0, r.vadi, r.samvadi];
      const isRestingNyasa = nyasSet.includes(mod) || state.phraseQueue.length === 0;
      const beatSec = 60 / state.bpm;
      const densityScale = (6.4 - state.alapLevel) * 0.5;
      const durSec = beatSec * densityScale * (isRestingNyasa ? 1.55 : 0.85) * (0.9 + Math.random() * 0.25);

      soundSwara(st, durSec, isRestingNyasa ? 0.82 : 0.68, false);

      // Brief breath between classical phrases
      const breathMs = state.phraseQueue.length === 0 ? beatSec * 1000 * (1.2 + (5 - state.alapLevel) * 0.45) : durSec * 1000 * 0.88;
      state.phraseStepTimer = setTimeout(stepNext, Math.max(260, breathMs));
    };

    stepNext();
  }

  // ─── Tabla / Mridangam Scheduler ───────────────────────────────────────────
  function playBol(bol, time, matraIndex, { ornament = false, accent = 1 } = {}) {
    if (!state.audioReady || !state.audioAwake) return;
    const t = currentTaal();
    const isLight = Array.isArray(t.light) && t.light.includes(matraIndex);
    const isSam = matraIndex === 0;
    let vel = (isSam ? 0.94 : isLight ? 0.44 : 0.72) * accent;
    if (ornament) vel *= 0.82;

    const dHz = dayanSaHz();
    const bLo = bayanSaHz(0);
    const bHi = bayanSaHz(2);

    // Pure Physical-Model Modal Tabla (Hindustani) & Mridangam (Carnatic)
    if (pmReady && pmDrum) {
      const isCarnatic = t.tradition === "Carnatic";
      const treble = isCarnatic ? "valanthalai" : "dayan";
      const bass = isCarnatic ? "thoppi" : "bayan";
      const fire = (kind, freq, v, dur, at = time) => {
        const atSec = Math.max(Tone.context.rawContext.currentTime + 0.002, Number(at) || 0);
        try { pmDrum.port.postMessage({ type: "strike", kind, freq, vel: v, dur, time: atSec }); } catch {}
      };
      switch (bol) {
        case "dha":
          fire(bass, bLo, vel, 0.14);
          fire(treble, dHz, vel * 0.72, 0.22);
          break;
        case "dhin":
        case "dhi":
          fire(bass, bHi, vel * 0.9, 0.16);
          fire(treble, dHz, vel * 0.8, 0.28);
          break;
        case "ge":
        case "ka":
          fire(bass, bLo * 1.08, vel * 0.65, 0.12);
          break;
        case "tin":
        case "tun":
        case "tu":
          fire(treble, dHz, vel * 0.78, 0.34); // open, ringing syahi stroke
          break;
        case "ta":
          fire(treble, dHz, vel * 0.76, 0.2);
          fire("tik", 0, vel * 0.22, 0.02);
          break;
        case "na":
          fire(treble, dHz, vel * 0.82, 0.26);
          break;
        case "ti":
        case "ki":
          fire("tik", 0, vel * 0.55, 0.03);
          fire(treble, dHz, vel * 0.38, 0.05); // damped
          break;
        case "dhage":
          fire(bass, bLo, vel, 0.16);
          fire(treble, dHz, vel * 0.68, 0.18);
          break;
        case "tirakita": {
          const sub = (typeof Tone !== "undefined" ? Tone.Time("4n").toSeconds() : 0.5) / 4;
          ["ti", "ra", "ki", "ta"].forEach((s, j) => {
            const tt = time + j * sub;
            if (s === "ki") fire(bass, bLo * 1.08, vel * 0.48, 0.04, tt);
            else {
              fire("tik", 0, vel * 0.42, 0.02, tt);
              fire(treble, dHz, vel * 0.34, 0.04, tt);
            }
          });
          break;
        }
        case "kat":
          fire(bass, bLo * 1.45, vel * 0.65, 0.03); // closed palm slap
          fire("tik", 0, vel * 0.32, 0.02);
          break;
        case "ke":
          fire(bass, bLo * 1.15, vel * 0.48, 0.04);
          break;
        default:
          break;
      }
      return;
    }

    switch (bol) {
      case "dha":
        bayan.triggerAttackRelease(bLo, "16n", safeDrumTime("bayan", time), vel);
        strikeDayan(dHz, "32n", time, vel * 0.48);
        break;
      case "dhin":
      case "dhi":
        bayan.triggerAttackRelease(bHi, "16n", safeDrumTime("bayan", time), vel * 0.85);
        strikeDayan(dHz, "16n", time, vel * 0.62);
        break;
      case "ge":
      case "ka":
        bayan.triggerAttackRelease(bLo * 1.12, "32n", safeDrumTime("bayan", time), vel * 0.52);
        break;
      case "tin":
      case "tun":
      case "tu":
        strikeDayan(dHz, "8n", time, vel * 0.7); // open, ringing syahi stroke
        break;
      case "ta":
        strikeDayan(dHz, "16n", time, vel * 0.72);
        tik.triggerAttackRelease("64n", safeDrumTime("tik", time), vel * 0.22);
        break;
      case "ti":
      case "ki":
        tik.triggerAttackRelease("32n", safeDrumTime("tik", time), vel * 0.6); // damped
        strikeDayan(dHz, "64n", time, vel * 0.32);
        break;
      case "dhage":
        bayan.triggerAttackRelease(bLo, "8n", safeDrumTime("bayan", time), vel);
        strikeDayan(dHz, "32n", time, vel * 0.5);
        break;
      case "tirakita": {
        const sub = (typeof Tone !== "undefined" ? Tone.Time("4n").toSeconds() : 0.5) / 4;
        ["ti", "ra", "ki", "ta"].forEach((s, j) => {
          const tt = time + j * sub;
          if (s === "ki") {
            bayan.triggerAttackRelease(bLo * 1.06, "64n", safeDrumTime("bayan", tt), vel * 0.4);
          } else {
            tik.triggerAttackRelease("64n", safeDrumTime("tik", tt), vel * 0.45);
            strikeDayan(dHz, "64n", tt, vel * 0.3);
          }
        });
        break;
      }
      case "na":
        strikeDayan(dHz, "16n", time, vel * 0.78);
        break;
      case "kat": // closed, non-resonant bayan slap
        bayan.triggerAttackRelease(bLo * 1.5, "64n", safeDrumTime("bayan", time), vel * 0.5);
        tik.triggerAttackRelease("64n", safeDrumTime("tik", time), vel * 0.35);
        break;
      case "ke":
        bayan.triggerAttackRelease(bLo * 1.06, "32n", safeDrumTime("bayan", time), vel * 0.45);
        break;
      default:
        break;
    }
  }

  function playMatraEvent(event, time, matraIndex) {
    if (event.type === "bol") {
      playBol(event.bol, time, matraIndex);
      return event.bol;
    }
    if (event.type === "rest") return "·";
    const strokes = event.strokes;
    const matraDur = typeof Tone !== "undefined" ? Tone.Time("4n").toSeconds() : 0.5;
    const sub = matraDur / strokes.length;
    const accent = event.type === "rela" ? 0.94 : event.type === "chakkardar" ? 0.9 : 0.88;
    strokes.forEach((bol, j) => {
      const jitter = j === 0 ? Math.random() * 0.004 : Math.max(-sub * 0.15, (Math.random() - 0.5) * 0.008);
      playBol(bol, time + j * sub + jitter, matraIndex, { ornament: true, accent });
    });
    return strokes.join("-");
  }

  function triggerMatraVisual(matraIndex, matras, bolText, isSam, isKhali) {
    dayanMatraCounter.textContent = `${matraIndex + 1} / ${matras}`;
    let compactBol = bolText ? bolText.charAt(0).toUpperCase() + bolText.slice(1) : "·";
    if (compactBol.includes("-")) {
      const lead = compactBol.split("-")[0];
      compactBol = `${lead}✦`;
    }
    dayanBol.textContent = compactBol;

    // Zero-reflow WAAPI pulse directly on the drum head (no void offsetWidth layout flush)
    if (isSam) {
      const samFrames = [
        { transform: "scale(1.045)", boxShadow: "0 0 26px rgba(255, 212, 110, 0.78), inset 0 0 14px rgba(120, 68, 14, 0.55)" },
        { transform: "scale(1)", boxShadow: "0 10px 24px rgba(0, 0, 0, 0.62), inset 0 0 12px rgba(90, 50, 15, 0.45)" },
      ];
      restartAnim(dayanPudi, samFrames, { duration: 240, easing: "ease-out" });
      restartAnim(bayanPudi, samFrames, { duration: 240, easing: "ease-out" });
    } else if (isKhali) {
      const khaliFrames = [
        { transform: "scale(1.015)", boxShadow: "0 0 18px rgba(176, 212, 255, 0.55), inset 0 0 12px rgba(60, 70, 90, 0.35)" },
        { transform: "scale(1)", boxShadow: "0 10px 24px rgba(0, 0, 0, 0.62), inset 0 0 12px rgba(90, 50, 15, 0.45)" },
      ];
      restartAnim(dayanPudi, khaliFrames, { duration: 200, easing: "ease-out" });
      restartAnim(bayanPudi, khaliFrames, { duration: 200, easing: "ease-out" });
    } else {
      restartAnim(
        dayanPudi,
        [
          { transform: "scale(1.02)", boxShadow: "0 0 16px rgba(234, 185, 95, 0.45), inset 0 0 12px rgba(90, 50, 15, 0.45)" },
          { transform: "scale(1)", boxShadow: "0 10px 24px rgba(0, 0, 0, 0.62), inset 0 0 12px rgba(90, 50, 15, 0.45)" },
        ],
        { duration: 160, easing: "ease-out" }
      );
    }

    if (isSam || isKhali || matraIndex % 2 === 0) {
      tapestry.triggerBeat(isSam, isKhali, isSam ? 1 : 0.7);
    }
  }

  function stopTablaSeq(haltTransport = false) {
    if (haltTransport && typeof Tone !== "undefined" && Tone.Transport) {
      try { Tone.Transport.stop(); } catch {}
    }
  }

  function rebuildTablaSeq() {
    if (!state.playing || !state.tablaOn || typeof Tone === "undefined") {
      stopTablaSeq(true);
      return;
    }
    const t = currentTaal();
    Tone.Transport.bpm.value = effectiveTablaBpm();
    if (state.tablaDynamic && !state.dynamicCycle) {
      state.dynamicCycle = generateDynamicCycle(state.taalId);
    }
    state.activeSeqData = state.tablaDynamic && state.dynamicCycle
      ? state.dynamicCycle
      : t.bols.map((bol) => ({ type: "bol", bol }));
    state.matraIdx = 0;

    if (!tablaSeq) {
      tablaSeq = new Tone.Loop((time) => {
        if (!state.playing || !state.tablaOn) return;
        const taal = currentTaal();
        const data = state.activeSeqData && state.activeSeqData.length
          ? state.activeSeqData
          : taal.bols.map((bol) => ({ type: "bol", bol }));
        const i = state.matraIdx % data.length;
        const event = data[i];
        const bolStr = playMatraEvent(event, time, i);
        const isSam = i === 0;
        const isKhali = Array.isArray(taal.light) && taal.light.includes(i);
        Tone.Draw.schedule(() => {
          if (!state.playing || !state.tablaOn) return;
          triggerMatraVisual(i, taal.matras, bolStr, isSam, isKhali);
        }, time);
        state.matraIdx = (i + 1) % data.length;
      }, "4n");
      tablaSeq.humanize = false;
      tablaSeq.start(0);
    }

    if (state.audioAwake && Tone.context.state === "running") {
      if (Tone.Transport.state !== "started") {
        Tone.Transport.position = 0;
        Tone.Transport.start();
      }
    }
  }

  // ─── UI Construction: 12 Brass Parda Frets + 8-Prahar Samay Chakra + Catalog ─
  function buildPardaFrets() {
    pardaRail.innerHTML = "";
    pardaFretEls = [];
    for (let st = 0; st < 12; st++) {
      const meta = SWARA_META[st];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "parda-fret";
      btn.dataset.st = String(st);
      btn.title = `Pluck ${meta.name} (${meta.carnatic})`;
      btn.innerHTML = `<span class="fret-gem"></span><span class="fret-swara">${meta.short}</span><span class="fret-tag" data-fret-tag="${st}">${meta.name.split(" ").pop()}</span>`;
      btn.addEventListener("click", async () => {
        markAdHoc("Ad-hoc swara pluck");
        await awakenAudioFromGesture();
        soundSwara(st, 1.35, 0.9, true);
      });
      pardaRail.appendChild(btn);
      pardaFretEls.push({ el: btn, st, tagEl: btn.querySelector("[data-fret-tag]") });
    }
  }

  let highlightTimer = null;
  function highlightFret(mod, flashString) {
    for (let i = 0; i < pardaFretEls.length; i++) {
      const item = pardaFretEls[i];
      item.el.classList.toggle("is-sounding", item.st === mod);
    }
    if (flashString) flashStringUI(1);
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => {
      for (let i = 0; i < pardaFretEls.length; i++) {
        pardaFretEls[i].el.classList.remove("is-sounding");
      }
    }, 520);
  }

  function polarPoint(cx, cy, r, deg) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  function arcPath(cx, cy, rIn, rOut, startDeg, endDeg) {
    const [x1, y1] = polarPoint(cx, cy, rOut, startDeg);
    const [x2, y2] = polarPoint(cx, cy, rOut, endDeg);
    const [x3, y3] = polarPoint(cx, cy, rIn, endDeg);
    const [x4, y4] = polarPoint(cx, cy, rIn, startDeg);
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOut} ${rOut} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rIn} ${rIn} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
  }

  function buildSamayChakra() {
    samayChakraSvg.innerHTML = "";
    praharArcEls = [];
    const cx = 170;
    const cy = 170;
    const rIn = 112;
    const rOut = 158;
    const ns = "http://www.w3.org/2000/svg";

    const ringBg = document.createElementNS(ns, "circle");
    ringBg.setAttribute("cx", cx);
    ringBg.setAttribute("cy", cy);
    ringBg.setAttribute("r", 136);
    ringBg.setAttribute("fill", "none");
    ringBg.setAttribute("stroke", "rgba(234,185,95,0.22)");
    ringBg.setAttribute("stroke-width", "1");
    samayChakraSvg.appendChild(ringBg);

    PRAHARS.forEach((p, idx) => {
      const a0 = idx * 45 + 1.8;
      const a1 = (idx + 1) * 45 - 1.8;
      const mid = idx * 45 + 22.5;
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", arcPath(cx, cy, rIn, rOut, a0, a1));
      path.setAttribute("class", "prahar-arc");
      path.setAttribute("data-prahar", p.id);
      path.setAttribute("fill", "rgba(38, 20, 10, 0.72)");
      path.setAttribute("stroke", "rgba(234, 185, 95, 0.28)");
      path.setAttribute("stroke-width", "1");
      path.setAttribute("opacity", "0.78");
      const title = document.createElementNS(ns, "title");
      title.textContent = `${p.name} (${p.hoursLabel}) — Default: ${RAGA_CATALOG[p.defaultRaga].name}`;
      path.appendChild(title);
      path.addEventListener("click", async () => {
        await awakenAudioFromGesture();
        selectPraharManually(p.id);
      });
      samayChakraSvg.appendChild(path);
      praharArcEls.push({ el: path, id: p.id });

      const [lx, ly] = polarPoint(cx, cy, (rIn + rOut) * 0.5, mid);
      const txt = document.createElementNS(ns, "text");
      txt.setAttribute("x", lx.toFixed(1));
      txt.setAttribute("y", (ly + 3).toFixed(1));
      txt.setAttribute("text-anchor", "middle");
      txt.setAttribute("fill", "#efe3c8");
      txt.setAttribute("font-size", "9.5");
      txt.setAttribute("font-weight", "600");
      txt.setAttribute("letter-spacing", "0.04em");
      txt.setAttribute("pointer-events", "none");
      txt.textContent = `${String(p.startHour).padStart(2, "0")}–${String(p.endHour % 24).padStart(2, "0")}`;
      samayChakraSvg.appendChild(txt);
    });

    // Live local time jewel dot
    const clockDotSvg = document.createElementNS(ns, "circle");
    clockDotSvg.setAttribute("id", "chakraClockHand");
    clockDotSvg.setAttribute("r", "4.5");
    clockDotSvg.setAttribute("fill", "#ffd98a");
    clockDotSvg.setAttribute("stroke", "#241106");
    clockDotSvg.setAttribute("stroke-width", "1.5");
    samayChakraSvg.appendChild(clockDotSvg);
    chakraClockDot = clockDotSvg;
  }

  function populateTaalSelect() {
    taalSelectEl.innerHTML = "";
    Object.entries(TAALS).forEach(([id, t]) => {
      const opt = new Option(`${t.name} (${t.matras} · ${t.tradition})`, id);
      taalSelectEl.appendChild(opt);
    });
    taalSelectEl.value = state.taalId;
  }

  function renderRagaList() {
    const livePraharId = getPraharForHour(state.currentHour).id;
    const listKey =
      state.ragaFilter === "samay"
        ? `samay|${state.praharId}|${livePraharId}`
        : `${state.ragaFilter}|${livePraharId}`;

    // Fast path: when filter & prahar haven't changed, toggle active state in place without DOM teardown
    if (listKey === lastRagaListKey && ragaListEl.childElementCount > 0) {
      const rows = ragaListEl.children;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const isActive = row.dataset.ragaId === state.ragaId;
        row.classList.toggle("active", isActive);
        row.setAttribute("aria-selected", String(isActive));
      }
      return;
    }

    lastRagaListKey = listKey;
    const all = Object.values(RAGA_CATALOG);
    let items = all;
    if (state.ragaFilter === "samay") {
      items = all.filter((r) => r.prahar === state.praharId);
      if (!items.length) items = all;
    } else if (state.ragaFilter === "Hindustani" || state.ragaFilter === "Carnatic") {
      items = all.filter((r) => r.tradition === state.ragaFilter);
    }

    const frag = document.createDocumentFragment();
    items.forEach((r) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.ragaId = r.id;
      btn.className = "raga-row" + (r.id === state.ragaId ? " active" : "");
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(r.id === state.ragaId));
      const isNowSamay = r.prahar === livePraharId;
      btn.innerHTML = `
        <span class="raga-row-main">
          <span class="raga-row-name">
            ${isNowSamay ? '<span class="samay-mini-dot" title="Current local Prahar"></span>' : ""}
            <span>${r.name}</span>
          </span>
          <span class="raga-row-sub">${r.thaat} · ${r.swaras}</span>
        </span>
        <span class="trad-tag">${r.tradition}</span>
      `;
      btn.addEventListener("click", async () => {
        await awakenAudioFromGesture();
        selectRaga(r.id, false);
      });
      frag.appendChild(btn);
    });
    ragaListEl.replaceChildren(frag);
  }

  // ─── Full UI Sync ──────────────────────────────────────────────────────────
  const SAMAY_AUTO_LABEL = "SAMAY AUTO · SYNCED";
  const SAMAY_ADHOC_LABEL = "AD-HOC · RETURN TO SAMAY";

  function layaDescriptor(bpm) {
    if (bpm < 64) return "Ati-Vilambit";
    if (bpm < 84) return "Vilambit";
    if (bpm < 118) return "Madhya";
    return "Drut";
  }

  function renderAllUI() {
    const r = currentRaga();
    const p = currentPrahar();
    const v = currentVoice();
    const t = currentTaal();
    const rootObj = ROOTS[state.rootIdx];

    // Header clock & Samay pill
    const now = new Date();
    clockReadout.textContent = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const liveP = getPraharForHour(state.currentHour);
    praharReadout.textContent = `${liveP.name} (${liveP.hoursLabel})`;

    samayBtn.classList.toggle("is-auto", state.samayAuto);
    samayBtn.classList.toggle("is-adhoc", !state.samayAuto);
    samayLabel.textContent = state.samayAuto ? SAMAY_AUTO_LABEL : SAMAY_ADHOC_LABEL;

    audioChip.classList.toggle("is-live", state.audioAwake && state.playing);
    audioChipText.textContent = !state.audioAwake ? "Awaken Sound" : state.playing ? "Sound Live" : "Paused";
    gestureVeil.classList.toggle("hidden", state.audioAwake);

    // 4 Khunti Tuning Pegs
    valSaEl.textContent = `${rootObj.label} · ${rootObj.sub}`;
    knobSaEl.style.transform = `rotate(${(state.rootIdx * 30 - 150)}deg)`;
    pegSa.setAttribute("aria-valuenow", String(state.rootIdx));

    valLayaEl.textContent = `${state.bpm} BPM · ${layaDescriptor(state.bpm)}`;
    const tIdx = TEMPOS.indexOf(state.bpm);
    const layaDeg = ((state.bpm - 48) / (180 - 48)) * 270 - 135;
    knobLayaEl.style.transform = `rotate(${layaDeg}deg)`;
    pegLaya.setAttribute("aria-valuenow", String(tIdx >= 0 ? state.bpm : 80));

    valAlapEl.textContent = ALAP_LABELS[state.alapLevel - 1];
    knobAlapEl.style.transform = `rotate(${((state.alapLevel - 3) * 42)}deg)`;
    pegAlap.setAttribute("aria-valuenow", String(state.alapLevel));

    valVoiceEl.textContent = v.name;
    knobVoiceEl.style.transform = `rotate(${(state.voiceIdx * 65 - 95)}deg)`;
    pegVoice.setAttribute("aria-valuenow", String(state.voiceIdx));

    // 12 Brass Parda Frets
    const noteSet = new Set(r.notes);
    for (let i = 0; i < pardaFretEls.length; i++) {
      const { el, st, tagEl } = pardaFretEls[i];
      const inR = noteSet.has(st);
      el.classList.toggle("in-raga", inR);
      el.classList.toggle("is-varjya", !inR);
      el.classList.toggle("is-vadi", st === r.vadi);
      el.classList.toggle("is-samvadi", st === r.samvadi);
      if (tagEl) {
        tagEl.textContent = st === r.vadi ? "Vadi" : st === r.samvadi ? "Samv" : inR ? (r.tradition === "Carnatic" ? SWARA_META[st].carnatic : SWARA_META[st].solfa) : "·";
      }
    }

    // Samay Chakra Arcs & Live Clock Jewel
    for (let i = 0; i < praharArcEls.length; i++) {
      const { el: arc, id: pid } = praharArcEls[i];
      const active = pid === r.prahar;
      arc.setAttribute("fill", active ? "rgba(234, 185, 95, 0.38)" : pid === liveP.id ? "rgba(128, 86, 36, 0.55)" : "rgba(30, 15, 7, 0.72)");
      arc.setAttribute("stroke", active ? "#ffd98a" : "rgba(234, 185, 95, 0.28)");
      arc.setAttribute("opacity", active ? "1" : "0.78");
    }

    if (chakraClockDot) {
      const fracHour = (now.getHours() + now.getMinutes() / 60);
      // Map hours 03:00 -> angle 0 deg (since PRAHARS[0] starts at 03:00)
      const relH = ((fracHour - 3 + 24) % 24) / 24;
      const [hx, hy] = polarPoint(170, 170, 162, relH * 360);
      chakraClockDot.setAttribute("cx", hx.toFixed(1));
      chakraClockDot.setAttribute("cy", hy.toFixed(1));
    }

    // Tumba & Plaque
    rosetteBtn.classList.toggle("is-playing", state.playing);
    rosetteRaga.textContent = r.name;
    rosetteAction.textContent = state.playing ? "PLAYING" : "PAUSED";
    const drLabel = SWARA_META[r.droneString] ? SWARA_META[r.droneString].short : "P";
    jawariReadout.textContent = `Sa · ${drLabel}`;
    droneStringBadge.textContent = `Sa–${drLabel}`;
    voiceBusBadge.textContent = v.name.split(" ")[0];
    taalBusBadge.textContent = t.name;

    plaqueRagaName.innerHTML = `${r.name} <span class="plaque-script">${r.script || ""}</span>`;
    const ragaP = PRAHARS.find((x) => x.id === r.prahar) || p;
    plaqueMeta.textContent = `${r.tradition} · ${r.thaat} · ${ragaP.name} (${ragaP.hoursLabel})`;
    plaqueRasa.textContent = r.rasa;
    plaqueSwaras.textContent = r.swaras;

    // Langot Draw-Stops
    const setCap = (btn, active) => {
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    };
    setCap(toggleDroneBtn, state.droneOn);
    setCap(toggleRagaBtn, state.ragaOn);
    setCap(toggleTablaBtn, state.tablaOn);

    // Companion Tabla & Tradition Tabs
    for (let i = 0; i < traditionTabEls.length; i++) {
      const tb = traditionTabEls[i];
      tb.classList.toggle("active", tb.dataset.filter === state.ragaFilter);
    }
    renderRagaList();

    const exprMeta = TABLA_EXPRESSION_HINTS[state.tablaExpression - 1];
    bayanExprLabel.textContent = state.tablaDynamic ? exprMeta.short : "Static";
    bayanCaption.textContent = state.tablaDynamic ? `Expr ${state.tablaExpression}/7 · ${exprMeta.desc}` : "Steady theka";
    dayanCaption.textContent = `${t.name} · ${t.matras}m`;
    taalSelectEl.value = state.taalId;
    if (state.tablaDynamic && state.dynamicCycle) {
      bolRibbonEl.textContent = `${t.matras} matras (${t.vibhag}) · ${bolSequenceLabel(state.dynamicCycle)}`;
    } else {
      bolRibbonEl.textContent = `${t.matras} matras (${t.vibhag}) · ${t.display}`;
    }

    // Manka Grammar Drawer
    gramArohana.textContent = r.arohana.map((s) => swaraLabel(s)).join("  ");
    gramAvarohana.textContent = r.avarohana.map((s) => swaraLabel(s)).join("  ");
    gramPakad.textContent = r.pakad.map((seq) => seq.map((s) => swaraLabel(s)).join(" ")).join("  ·  ");
    gramVadi.textContent = `Vadi: ${swaraLabel(r.vadi)} · Samvadi: ${swaraLabel(r.samvadi)} · Tanpura 1st String: ${drLabel}`;
    gramShruti.textContent = r.notes
      .map((st) => {
        const c = swaraCents(st, r);
        return `${swaraLabel(st)} (${c >= 0 ? "+" : ""}${c.toFixed(1)}¢)`;
      })
      .join(" · ");

    tapestry.setRaga(r, ragaP);
    tapestry.setPlaybackState({ playing: state.playing, bpm: state.bpm });
  }

  // ─── Selection & State Controllers ─────────────────────────────────────────
  function selectRaga(ragaId, keepAutoFlag = false) {
    const r = RAGA_CATALOG[ragaId];
    if (!r) return;
    if (!keepAutoFlag) state.samayAuto = false;
    state.ragaId = r.id;
    state.praharId = r.prahar;
    state.taalId = r.defaultTaal || state.taalId;
    state.bpm = r.defaultBpm || state.bpm;
    state.phraseQueue = [];
    state.dynamicCycle = state.tablaDynamic ? generateDynamicCycle(state.taalId) : null;

    applyVoiceAndRagaTimbre();
    if (state.playing) {
      syncDrone();
      scheduleRagaPhraseLoop();
      rebuildTablaSeq();
    }
    renderAllUI();
  }

  function selectPraharManually(praharId) {
    const p = PRAHARS.find((x) => x.id === praharId);
    if (!p) return;
    state.samayAuto = false;
    state.praharId = p.id;
    if (state.ragaFilter === "samay") state.ragaFilter = "samay";
    selectRaga(p.defaultRaga, true);
  }

  function returnToSamayAuto() {
    state.currentHour = new Date().getHours();
    const p = getPraharForHour(state.currentHour);
    const r = getDefaultRagaForHour(state.currentHour);
    state.samayAuto = true;
    state.ragaFilter = "samay";
    state.praharId = p.id;
    selectRaga(r.id, true);
    ragaListEl.scrollTop = 0;
  }

  function markAdHoc() {
    if (state.samayAuto) {
      state.samayAuto = false;
      samayBtn.classList.remove("is-auto");
      samayBtn.classList.add("is-adhoc");
      samayLabel.textContent = SAMAY_ADHOC_LABEL;
    }
  }

  function stepPeg(pegName, dir) {
    markAdHoc();
    if (pegName === "sa") {
      state.rootIdx = (state.rootIdx + dir + ROOTS.length) % ROOTS.length;
      tuneTablaToSa();
      if (state.playing) syncDrone();
    } else if (pegName === "laya") {
      const nearest = TEMPOS.reduce((bestIdx, val, idx) =>
        Math.abs(val - state.bpm) < Math.abs(TEMPOS[bestIdx] - state.bpm) ? idx : bestIdx, 0);
      const nextIdx = Math.max(0, Math.min(TEMPOS.length - 1, nearest + dir));
      state.bpm = TEMPOS[nextIdx];
      if (state.playing) {
        scheduleRagaPhraseLoop();
        if (state.tablaOn) rebuildTablaSeq();
      }
    } else if (pegName === "alap") {
      state.alapLevel = Math.max(1, Math.min(5, state.alapLevel + dir));
      if (state.playing) scheduleRagaPhraseLoop();
    } else if (pegName === "voice") {
      state.voiceIdx = (state.voiceIdx + dir + VOICES.length) % VOICES.length;
      applyVoiceAndRagaTimbre();
    }
    renderAllUI();
  }

  function wireKhuntiPegs() {
    document.querySelectorAll(".khunti-unit").forEach((unit) => {
      const pegName = unit.dataset.peg;
      unit.querySelectorAll(".peg-step").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          await awakenAudioFromGesture();
          stepPeg(pegName, Number(btn.dataset.dir));
        });
      });

      const knob = unit.querySelector(".khunti-knob");
      let dragStartY = null;
      let dragged = false;

      knob.addEventListener("pointerdown", async (e) => {
        await awakenAudioFromGesture();
        dragStartY = e.clientY;
        dragged = false;
        knob.setPointerCapture(e.pointerId);
      });

      knob.addEventListener("pointermove", (e) => {
        if (dragStartY === null) return;
        const dy = dragStartY - e.clientY;
        if (Math.abs(dy) >= 18) {
          stepPeg(pegName, dy > 0 ? 1 : -1);
          dragStartY = e.clientY;
          dragged = true;
        }
      });

      knob.addEventListener("pointerup", () => {
        if (!dragged) stepPeg(pegName, 1);
        dragStartY = null;
      });

      unit.addEventListener("wheel", async (e) => {
        e.preventDefault();
        await awakenAudioFromGesture();
        stepPeg(pegName, e.deltaY < 0 ? 1 : -1);
      }, { passive: false });

      unit.addEventListener("keydown", async (e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowRight") {
          e.preventDefault();
          await awakenAudioFromGesture();
          stepPeg(pegName, 1);
        } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
          e.preventDefault();
          await awakenAudioFromGesture();
          stepPeg(pegName, -1);
        }
      });
    });
  }

  // ─── Playback & Seamless Autoplay Awakening ────────────────────────────────
  let awakenPromise = null;
  let justAwokeAt = 0;

  async function awakenAudioFromGesture() {
    if (!isRagaTabActive()) return false;
    if (state.audioAwake && state.audioReady && typeof Tone !== "undefined" && Tone.context.state === "running") {
      return true;
    }
    if (awakenPromise) return awakenPromise;
    awakenPromise = (async () => {
      try {
        const ok = await ensureAudio();
        if (ok && isRagaTabActive()) {
          justAwokeAt = performance.now();
          clearTimeout(soundFadeTimeout);
          state.playing = true;
          state.audioAwake = true;
          if (window.RagaAudioBus) window.RagaAudioBus.setTabPlaying("raga", true);
          setVolumes();
          if (masterGain) safeRampParam(masterGain.gain, 0.72, 0.25);
          syncDrone();
          scheduleRagaPhraseLoop();
          rebuildTablaSeq();
          renderAllUI();
        }
        return ok;
      } finally {
        awakenPromise = null;
      }
    })();
    return awakenPromise;
  }

  function wasJustAwakenedByThisGesture() {
    return performance.now() - justAwokeAt < 650;
  }

  async function setPlaying(shouldPlay, { suspendContext = true } = {}) {
    state.playing = shouldPlay;
    clearTimeout(soundFadeTimeout);
    if (window.RagaAudioBus) {
      window.RagaAudioBus.setTabPlaying("raga", Boolean(shouldPlay));
    }
    if (shouldPlay && typeof Tone !== "undefined" && Tone.context && Tone.context.state !== "running") {
      await resumeAudioContext();
      state.audioAwake = Tone.context.state === "running";
    }
    if (state.audioReady && masterGain) {
      if (shouldPlay) setVolumes();
      safeRampParam(masterGain.gain, shouldPlay ? 0.72 : 0, shouldPlay ? 0.25 : 0.15);
    }
    if (shouldPlay) {
      syncDrone();
      scheduleRagaPhraseLoop();
      rebuildTablaSeq();
    } else {
      stopTanpura();
      stopRagaLoop();
      stopTablaSeq(true);
      if (suspendContext) {
        const waitSilenceThenSuspend = () => {
          if (state.playing) return;
          if (window.RagaAudioBus && window.RagaAudioBus.isAnyOtherTabPlaying("raga")) return;
          const remaining = masterGain ? masterGain.gain.value : 0;
          if (remaining > 0.002) {
            soundFadeTimeout = setTimeout(waitSilenceThenSuspend, 40);
            return;
          }
          soundFadeTimeout = setTimeout(() => {
            if (window.RagaAudioBus && window.RagaAudioBus.isAnyOtherTabPlaying("raga")) return;
            if (!state.playing && typeof Tone !== "undefined" && Tone.context && Tone.context.rawContext && Tone.context.rawContext.state === "running") {
              Tone.context.rawContext.suspend().catch(() => {});
            }
          }, 180);
        };
        soundFadeTimeout = setTimeout(waitSilenceThenSuspend, 180);
      }
    }
    renderAllUI();
  }

  function wireControls() {
    wireKhuntiPegs();

    // Rosette Master Play/Pause + Gesture Veil
    rosetteBtn.addEventListener("click", async () => {
      if (!state.audioReady) {
        await awakenAudioFromGesture();
        return;
      }
      if (wasJustAwakenedByThisGesture()) return;
      await setPlaying(!state.playing);
    });

    gestureVeil.addEventListener("click", awakenAudioFromGesture);

    audioChip.addEventListener("click", async () => {
      if (!state.audioReady) {
        await awakenAudioFromGesture();
        return;
      }
      if (wasJustAwakenedByThisGesture()) return;
      await setPlaying(!state.playing);
    });

    // Global first-gesture auto-awakening scoped strictly to #raga tab (valid click/touchend/keydown only)
    const oneTimeAwaken = async () => {
      if (!isRagaTabActive()) return;
      if (state.audioAwake && state.audioReady && typeof Tone !== "undefined" && Tone.context.state === "running") {
        document.removeEventListener("click", oneTimeAwaken);
        document.removeEventListener("touchend", oneTimeAwaken);
        document.removeEventListener("keydown", oneTimeAwaken);
        return;
      }
      await awakenAudioFromGesture();
      if (state.audioAwake && state.audioReady && typeof Tone !== "undefined" && Tone.context.state === "running") {
        document.removeEventListener("click", oneTimeAwaken);
        document.removeEventListener("touchend", oneTimeAwaken);
        document.removeEventListener("keydown", oneTimeAwaken);
      }
    };
    document.addEventListener("click", oneTimeAwaken);
    document.addEventListener("touchend", oneTimeAwaken, { passive: true });
    document.addEventListener("keydown", oneTimeAwaken);

    // Samay Auto return pill
    samayBtn.addEventListener("click", async () => {
      await awakenAudioFromGesture();
      if (!state.samayAuto) {
        returnToSamayAuto();
      }
    });

    // Langot Draw-Stop Toggles & Faders
    document.getElementById("toggleDrone").addEventListener("click", async () => {
      await awakenAudioFromGesture();
      if (wasJustAwakenedByThisGesture()) return;
      state.droneOn = !state.droneOn;
      setVolumes();
      if (state.playing) syncDrone();
      renderAllUI();
    });

    document.getElementById("toggleRaga").addEventListener("click", async () => {
      await awakenAudioFromGesture();
      if (wasJustAwakenedByThisGesture()) return;
      state.ragaOn = !state.ragaOn;
      setVolumes();
      if (state.playing) {
        if (state.ragaOn) scheduleRagaPhraseLoop();
        else stopRagaLoop();
      }
      renderAllUI();
    });

    document.getElementById("toggleTabla").addEventListener("click", async () => {
      await awakenAudioFromGesture();
      if (wasJustAwakenedByThisGesture()) return;
      state.tablaOn = !state.tablaOn;
      setVolumes();
      if (state.playing) rebuildTablaSeq();
      renderAllUI();
    });

    document.getElementById("droneVol").addEventListener("input", (e) => {
      state.droneVol = +e.target.value;
      setVolumes();
    });
    document.getElementById("loopVol").addEventListener("input", (e) => {
      state.loopVol = +e.target.value;
      setVolumes();
    });
    document.getElementById("tablaVol").addEventListener("input", (e) => {
      state.tablaVol = +e.target.value;
      setVolumes();
    });

    // Canonical Raga Granth Tradition Tabs
    document.querySelectorAll("#traditionTabs .tab-btn").forEach((tb) => {
      tb.addEventListener("click", () => {
        state.ragaFilter = tb.dataset.filter;
        renderAllUI();
        ragaListEl.scrollTop = 0;
      });
    });

    // Companion Tabla Pair & Ornaments Drawer
    dayanBtn.addEventListener("click", async () => {
      await awakenAudioFromGesture();
      if (wasJustAwakenedByThisGesture()) return;
      markAdHoc();
      const ids = Object.keys(TAALS);
      const next = ids[(ids.indexOf(state.taalId) + 1) % ids.length];
      state.taalId = next;
      state.dynamicCycle = state.tablaDynamic ? generateDynamicCycle(next) : null;
      if (state.playing) rebuildTablaSeq();
      renderAllUI();
    });

    bayanBtn.addEventListener("click", async () => {
      await awakenAudioFromGesture();
      if (wasJustAwakenedByThisGesture()) return;
      if (!state.tablaDynamic) state.tablaDynamic = true;
      else state.tablaExpression = (state.tablaExpression % 7) + 1;
      document.getElementById("tablaDynamic").checked = state.tablaDynamic;
      document.getElementById("tablaExpression").value = String(state.tablaExpression);
      state.dynamicCycle = generateDynamicCycle(state.taalId);
      if (state.playing) rebuildTablaSeq();
      renderAllUI();
    });

    ornamentsBtn.addEventListener("click", () => {
      const open = ornamentDrawer.classList.toggle("hidden");
      ornamentsBtn.setAttribute("aria-expanded", String(!open));
    });

    taalSelectEl.addEventListener("change", async (e) => {
      await awakenAudioFromGesture();
      markAdHoc();
      state.taalId = e.target.value;
      state.dynamicCycle = state.tablaDynamic ? generateDynamicCycle(state.taalId) : null;
      if (state.playing) rebuildTablaSeq();
      renderAllUI();
    });

    document.getElementById("tablaExpression").addEventListener("input", (e) => {
      state.tablaExpression = +e.target.value;
      state.tablaDynamic = true;
      document.getElementById("tablaDynamic").checked = true;
      state.dynamicCycle = generateDynamicCycle(state.taalId);
      if (state.playing) rebuildTablaSeq();
      renderAllUI();
    });

    document.getElementById("tablaDynamic").addEventListener("change", (e) => {
      state.tablaDynamic = e.target.checked;
      state.dynamicCycle = state.tablaDynamic ? generateDynamicCycle(state.taalId) : null;
      if (state.playing) rebuildTablaSeq();
      renderAllUI();
    });

    document.getElementById("unlinkTablaTempo").addEventListener("change", (e) => {
      state.unlinkTablaTempo = e.target.checked;
      document.getElementById("tablaTempo").classList.toggle("hidden", !state.unlinkTablaTempo);
      if (state.playing) rebuildTablaSeq();
    });

    document.getElementById("tablaTempo").addEventListener("change", (e) => {
      state.tablaBpm = +e.target.value;
      state.dynamicCycle = state.tablaDynamic ? generateDynamicCycle(state.taalId) : null;
      if (state.playing) rebuildTablaSeq();
      renderAllUI();
    });

    ORNAMENT_IDS.forEach((id) => {
      document.getElementById(id).addEventListener("change", () => {
        state.dynamicCycle = state.tablaDynamic ? generateDynamicCycle(state.taalId) : null;
        if (state.playing) rebuildTablaSeq();
        renderAllUI();
      });
    });
  }

  // ─── Initialize Time-of-Day Samay Auto Session & Background Clock Monitor ──
  async function init() {
    buildPardaFrets();
    buildSamayChakra();
    populateTaalSelect();
    wireControls();

    // Select current local time-of-day canonical raga by default
    returnToSamayAuto();
    requestAnimationFrame(syncTapestryFocal);

    // Respect initial URL hash: defer Tab 1 visual/audio loops if another tab is targeted
    const initHash = (location.hash || "").replace(/^#\/?/, "").toLowerCase();
    const startingOnOtherTab = initHash.startsWith("classical") || initHash.startsWith("chants");
    if (startingOnOtherTab) {
      state.tabActive = false;
      state.playing = false;
      if (tapestry && typeof tapestry.setActive === "function") {
        tapestry.setActive(false);
      }
      renderAllUI();
    } else {
      // Start visual synthesis motion immediately; awaken audio automatically if browser policy allows
      syncDrone();
      scheduleRagaPhraseLoop();

      if (typeof Tone !== "undefined" && Tone.context && Tone.context.state === "running") {
        await awakenAudioFromGesture();
      }
    }

    // Monitor local clock every 60s for automatic Prahar rollover in SAMAY AUTO mode
    setInterval(() => {
      const now = new Date();
      const h = now.getHours();
      clockReadout.textContent = `${String(h).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      if (state.samayAuto) {
        const newPrahar = getPraharForHour(h);
        if (newPrahar.id !== state.praharId) {
          returnToSamayAuto();
        } else {
          renderAllUI();
        }
      }
    }, 30_000);
  }

  // Expose Tab 1 lifecycle hooks for shell.js
  window.RagaDroneApp = {
    pause: (opts = {}) => setPlaying(false, { suspendContext: Boolean(opts.suspendContext) }),
    resume: async () => {
      if (!state.audioReady) return awakenAudioFromGesture();
      return setPlaying(true);
    },
    isPlaying: () => Boolean(state.playing && state.audioAwake),
    getContext: () => (typeof Tone !== "undefined" ? Tone.context : null),
    setActive: (active) => {
      state.tabActive = Boolean(active);
      if (tapestry && typeof tapestry.setActive === "function") {
        tapestry.setActive(state.tabActive);
      }
      if (state.tabActive) {
        requestAnimationFrame(syncTapestryFocal);
      }
    },
  };

  init();
})();
