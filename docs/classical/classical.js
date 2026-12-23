/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)
*/
// Raga Drone — Western Classical Synthesizer Tab (Dedicated Lookahead Scheduler, ZERO Tone.Transport usage)
(function (global) {
  "use strict";

  const rep = global.RagaClassicalRepertoire;
  const scoreCache = new Map();

  const LOOKAHEAD_MS = 25;
  const SCHEDULE_AHEAD_SEC = 0.14;

  let containerEl = null;
  let isActive = false;

  // Audio nodes (isolated on busClassical)
  let audioInitPromise = null;
  let audioReady = false;
  let workletReady = false;
  let workletNode = null;
  let localVolGain = null;
  let reverbSend = null;
  let reverbConv = null;

  // Fallback polyphonic WebAudio oscillators when AudioWorklet is unavailable
  const fallbackVoices = new Map();

  // Playback scheduler state (never uses Tone.Transport)
  let currentScore = null;
  let flatEvents = []; // sorted [{ tick, durTicks, midi, vel, trackId, noteId }]
  let nextEventIdx = 0;
  let isPlaying = false;
  let currentTick = 0;
  let lastWallCtxTime = 0;
  let schedulerTimer = null;
  let rafId = null;
  let noteIdSeq = 1;

  const persisted = (global.RagaShell && global.RagaShell.getTabState("classical")) || {};
  const state = {
    workId: persisted.workId || (rep && rep.CATALOG[0] ? rep.CATALOG[0].id : "bach-wtc1-prelude-c"),
    instrument: persisted.instrument || "harpsichord",
    tempoPct: Number(persisted.tempoPct) || 100,
    a4Hz: Number(persisted.a4Hz) || 440,
    volume: persisted.volume !== undefined ? Number(persisted.volume) : 82,
    reverb: persisted.reverb !== undefined ? Number(persisted.reverb) : 28,
    repeatMode: persisted.repeatMode || "off", // "off" | "one" | "all"
    loopAB: false,
    loopA: 0,
    loopB: 0,
    mutedTracks: new Set(),
  };

  function persistState() {
    if (global.RagaShell && typeof global.RagaShell.setTabState === "function") {
      global.RagaShell.setTabState("classical", {
        workId: state.workId,
        instrument: state.instrument,
        tempoPct: state.tempoPct,
        a4Hz: state.a4Hz,
        volume: state.volume,
        reverb: state.reverb,
        repeatMode: state.repeatMode,
      });
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function midiToFreq(midi) {
    return state.a4Hz * Math.pow(2, (midi - 69) / 12);
  }

  function effectiveBpm() {
    const base = (currentScore && currentScore.tempoBpm) || 90;
    return base * (state.tempoPct / 100);
  }

  function ticksPerSec() {
    const ppq = (currentScore && currentScore.ppq) || 480;
    return (effectiveBpm() / 60) * ppq;
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  // ─── Audio Setup (Shared AudioContext → busClassical) ─────────────────────
  async function ensureAudio() {
    if (!global.RagaAudioBus) return false;
    const awake = await global.RagaAudioBus.ensureContext();
    if (!awake) return false;
    if (audioReady) return true;
    if (audioInitPromise) return audioInitPromise;

    audioInitPromise = (async () => {
      const bus = global.RagaAudioBus.getBus("classical");
      const rawCtx = global.RagaAudioBus.getRawContext();
      if (!bus || !rawCtx) return false;

      localVolGain = rawCtx.createGain();
      localVolGain.gain.value = (state.volume / 100) * 0.85;

      // Connect native GainNode into Tone.Gain busClassical
      if (typeof global.Tone !== "undefined" && typeof global.Tone.connect === "function") {
        global.Tone.connect(localVolGain, bus);
      } else if (bus.input) {
        localVolGain.connect(bus.input);
      }

      // Synthesized chamber room impulse response (0.95s warm hall)
      reverbSend = rawCtx.createGain();
      reverbSend.gain.value = (state.reverb / 100) * 0.45;
      try {
        const irLen = Math.round(rawCtx.sampleRate * 0.95);
        const irBuf = rawCtx.createBuffer(2, irLen, rawCtx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const d = irBuf.getChannelData(ch);
          let lp = 0;
          for (let i = 0; i < irLen; i++) {
            const t = i / rawCtx.sampleRate;
            const env = Math.exp(-t * 5.2) * (1 - Math.exp(-t * 95));
            lp = lp * 0.74 + (Math.random() * 2 - 1) * env * 0.26;
            d[i] = lp * 0.36;
          }
        }
        reverbConv = rawCtx.createConvolver();
        reverbConv.buffer = irBuf;
        reverbSend.connect(reverbConv);
        reverbConv.connect(localVolGain);
      } catch {
        reverbConv = null;
      }

      // Load isolated Western Classical AudioWorklet
      try {
        await global.RagaAudioBus.ensureWorklet("classical/classical-models.js");
        const toneCtx = global.RagaAudioBus.getContext();
        workletNode = toneCtx.createAudioWorkletNode("classical-instrument", {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        });
        workletNode.connect(localVolGain);
        workletNode.connect(reverbSend);
        workletNode.port.postMessage({ type: "instrument", model: state.instrument, time: 0 });
        workletReady = true;
      } catch (err) {
        console.warn("Classical AudioWorklet unavailable; using WebAudio fallback:", err);
        workletReady = false;
      }

      audioReady = true;
      return true;
    })();

    try {
      return await audioInitPromise;
    } finally {
      audioInitPromise = null;
    }
  }

  function scheduleNoteOn(noteId, freq, vel, atSec) {
    if (!audioReady) return;
    if (workletReady && workletNode) {
      workletNode.port.postMessage({
        type: "noteOn",
        noteId,
        freq,
        vel,
        model: state.instrument,
        time: atSec,
      });
      return;
    }

    // Native WebAudio fallback
    const rawCtx = global.RagaAudioBus && global.RagaAudioBus.getRawContext();
    if (!rawCtx || !localVolGain) return;
    const osc = rawCtx.createOscillator();
    const gain = rawCtx.createGain();
    osc.type = state.instrument === "flute" ? "sine" : state.instrument === "fortepiano" ? "triangle" : "sawtooth";
    osc.frequency.setValueAtTime(freq, atSec);
    gain.gain.setValueAtTime(0.0001, atSec);
    gain.gain.linearRampToValueAtTime(vel * 0.22, atSec + 0.01);
    osc.connect(gain);
    gain.connect(localVolGain);
    if (reverbSend) gain.connect(reverbSend);
    osc.start(atSec);
    fallbackVoices.set(noteId, { osc, gain });
  }

  function scheduleNoteOff(noteId, atSec) {
    if (!audioReady) return;
    if (workletReady && workletNode) {
      workletNode.port.postMessage({ type: "noteOff", noteId, time: atSec });
      return;
    }
    const v = fallbackVoices.get(noteId);
    if (!v) return;
    fallbackVoices.delete(noteId);
    try {
      v.gain.gain.cancelScheduledValues(atSec);
      v.gain.gain.setValueAtTime(Math.max(0.0001, v.gain.gain.value), atSec);
      v.gain.gain.exponentialRampToValueAtTime(0.0001, atSec + 0.08);
      v.osc.stop(atSec + 0.1);
    } catch {
      // Ignore already stopped oscillators
    }
  }

  function allNotesOff() {
    if (workletReady && workletNode) {
      try {
        workletNode.port.postMessage({ type: "allNotesOff" });
      } catch {
        // Ignore
      }
    }
    const rawCtx = global.RagaAudioBus && global.RagaAudioBus.getRawContext();
    const now = rawCtx ? rawCtx.currentTime : 0;
    fallbackVoices.forEach((v) => {
      try {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setValueAtTime(0.0001, now);
        v.osc.stop(now + 0.02);
      } catch {
        // Ignore
      }
    });
    fallbackVoices.clear();
  }

  // ─── Score Loading & Flattening ──────────────────────────────────────────
  async function loadScore(workId) {
    if (scoreCache.has(workId)) return scoreCache.get(workId);
    const resp = await fetch(`classical/scores/${encodeURIComponent(workId)}.json`);
    if (!resp.ok) throw new Error(`Failed to load score (${resp.status})`);
    const data = await resp.json();
    scoreCache.set(workId, data);
    return data;
  }

  function flattenScore(score) {
    const list = [];
    for (const track of score.tracks || []) {
      for (const n of track.notes || []) {
        list.push({
          tick: n.t,
          durTicks: n.d,
          midi: n.midi,
          vel: n.vel != null ? n.vel : 0.72,
          trackId: track.id,
        });
      }
    }
    list.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
    return list;
  }

  function syncNextEventIdx(fromTick) {
    let lo = 0;
    let hi = flatEvents.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (flatEvents[mid].tick < fromTick) lo = mid + 1;
      else hi = mid;
    }
    nextEventIdx = lo;
  }

  // ─── Dedicated Lookahead Scheduler (Never touches Tone.Transport) ────────
  function schedulerStep() {
    if (!isPlaying || !currentScore) return;
    const rawCtx = global.RagaAudioBus && global.RagaAudioBus.getRawContext();
    if (!rawCtx) return;

    const now = rawCtx.currentTime;
    const dt = Math.max(0, now - lastWallCtxTime);
    lastWallCtxTime = now;

    const tps = ticksPerSec();
    currentTick += dt * tps;

    const loopEnd = state.loopAB && state.loopB > state.loopA ? state.loopB : currentScore.durationTicks;
    const loopStart = state.loopAB && state.loopB > state.loopA ? state.loopA : 0;

    if (currentTick >= loopEnd) {
      if (state.loopAB || state.repeatMode === "one") {
        allNotesOff();
        currentTick = loopStart;
        syncNextEventIdx(currentTick);
      } else if (state.repeatMode === "all" && rep) {
        const idx = rep.CATALOG.findIndex((w) => w.id === state.workId);
        const nextWork = rep.CATALOG[(idx + 1) % rep.CATALOG.length];
        selectWork(nextWork.id, { autoPlay: true, updateHash: true });
        return;
      } else {
        stopPlayback();
        return;
      }
    }

    const horizonTick = currentTick + SCHEDULE_AHEAD_SEC * tps;
    while (nextEventIdx < flatEvents.length && flatEvents[nextEventIdx].tick <= horizonTick) {
      const ev = flatEvents[nextEventIdx++];
      if (state.loopAB && state.loopB > state.loopA && ev.tick >= state.loopB) continue;
      if (state.mutedTracks.has(ev.trackId)) continue;

      const startSec = Math.max(now + 0.005, now + (ev.tick - currentTick) / tps);
      const durSec = Math.max(0.04, ev.durTicks / tps);
      const nid = noteIdSeq++;
      scheduleNoteOn(nid, midiToFreq(ev.midi), ev.vel, startSec);
      scheduleNoteOff(nid, startSec + durSec * 0.96);
    }

    updateSeekUI();
  }

  async function startPlayback() {
    if (!currentScore) return;
    const ok = await ensureAudio();
    if (!ok) return;
    if (global.RagaAudioBus) {
      global.RagaAudioBus.rampBus("classical", 1, 0.06);
      global.RagaAudioBus.setTabPlaying("classical", true);
    }
    const rawCtx = global.RagaAudioBus.getRawContext();
    if (currentTick >= currentScore.durationTicks) {
      currentTick = 0;
    }
    syncNextEventIdx(currentTick);
    lastWallCtxTime = rawCtx.currentTime;
    isPlaying = true;
    clearInterval(schedulerTimer);
    schedulerTimer = setInterval(schedulerStep, LOOKAHEAD_MS);
    schedulerStep();
    startPianoRollLoop();
    updateTransportUI();
  }

  function pausePlayback() {
    isPlaying = false;
    clearInterval(schedulerTimer);
    schedulerTimer = null;
    allNotesOff();
    if (global.RagaAudioBus) {
      global.RagaAudioBus.setTabPlaying("classical", false);
    }
    updateTransportUI();
  }

  function stopPlayback() {
    pausePlayback();
    currentTick = 0;
    syncNextEventIdx(0);
    updateSeekUI();
    drawPianoRoll();
  }

  function seekToTick(tick) {
    if (!currentScore) return;
    const wasPlaying = isPlaying;
    allNotesOff();
    currentTick = Math.max(0, Math.min(currentScore.durationTicks, tick));
    syncNextEventIdx(currentTick);
    if (wasPlaying) {
      const rawCtx = global.RagaAudioBus && global.RagaAudioBus.getRawContext();
      if (rawCtx) lastWallCtxTime = rawCtx.currentTime;
    }
    updateSeekUI();
    drawPianoRoll();
  }

  // ─── Piano-Roll Manuscript Canvas ────────────────────────────────────────
  function drawPianoRoll() {
    const canvas = containerEl && containerEl.querySelector("#classicalPianoRoll");
    if (!canvas || !currentScore) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 640));
    const h = Math.max(160, Math.round(rect.height || 220));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");

    // Warm cream manuscript paper background
    ctx.fillStyle = "#f4e8cb";
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal staff-like pitch guide lines
    ctx.strokeStyle = "rgba(110, 74, 34, 0.14)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const y = (h / 8) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const ppq = currentScore.ppq || 480;
    const windowTicks = ppq * 16; // 4 measures visible
    const playheadX = w * 0.22;
    const leftTick = currentTick - windowTicks * 0.22;
    const rightTick = leftTick + windowTicks;

    // Measure barlines
    const beatsPerBar = (currentScore.timeSignature && currentScore.timeSignature[0]) || 4;
    const barTicks = ppq * beatsPerBar;
    const firstBar = Math.max(0, Math.floor(leftTick / barTicks) * barTicks);
    ctx.strokeStyle = "rgba(130, 82, 32, 0.24)";
    for (let bt = firstBar; bt <= rightTick; bt += barTicks) {
      const x = ((bt - leftTick) / windowTicks) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // A-B loop highlight region
    if (state.loopAB && state.loopB > state.loopA) {
      const ax = ((state.loopA - leftTick) / windowTicks) * w;
      const bx = ((state.loopB - leftTick) / windowTicks) * w;
      ctx.fillStyle = "rgba(214, 152, 48, 0.16)";
      ctx.fillRect(ax, 0, bx - ax, h);
    }

    // Pitch range 36..88 (C2..E6)
    const minMidi = 36;
    const maxMidi = 88;
    const noteH = Math.max(4, h / (maxMidi - minMidi + 2));

    for (let i = 0; i < flatEvents.length; i++) {
      const ev = flatEvents[i];
      if (ev.tick + ev.durTicks < leftTick) continue;
      if (ev.tick > rightTick) break;
      const muted = state.mutedTracks.has(ev.trackId);
      const x = ((ev.tick - leftTick) / windowTicks) * w;
      const nw = Math.max(4, (ev.durTicks / windowTicks) * w);
      const normY = 1 - (Math.max(minMidi, Math.min(maxMidi, ev.midi)) - minMidi) / (maxMidi - minMidi);
      const y = 8 + normY * (h - 16 - noteH);
      const sounding = currentTick >= ev.tick && currentTick <= ev.tick + ev.durTicks;

      if (muted) ctx.fillStyle = "rgba(120, 96, 68, 0.26)";
      else if (sounding) ctx.fillStyle = "#b83a28";
      else ctx.fillStyle = ev.trackId === "lh" || ev.trackId === "bass" ? "#4b3622" : "#24160b";

      ctx.fillRect(x, y, nw, noteH);
    }

    // Vermilion playhead cursor
    ctx.strokeStyle = "#b83a28";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playheadX, 0);
    ctx.lineTo(playheadX, h);
    ctx.stroke();
  }

  function startPianoRollLoop() {
    const reducedMotion = Boolean(
      global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    if (reducedMotion) {
      drawPianoRoll();
      return;
    }
    if (rafId !== null) return;
    const tick = () => {
      rafId = null;
      if (!isActive || document.hidden) return;
      drawPianoRoll();
      if (isPlaying) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  // ─── UI Rendering & Wiring ───────────────────────────────────────────────
  function updateSeekUI() {
    if (!containerEl || !currentScore) return;
    const slider = containerEl.querySelector("#clSeekSlider");
    const readout = containerEl.querySelector("#clTimeReadout");
    const tps = ticksPerSec();
    if (slider) {
      slider.max = String(currentScore.durationTicks);
      slider.value = String(Math.round(currentTick));
    }
    if (readout) {
      readout.textContent = `${formatSec(currentTick / tps)} / ${formatSec(currentScore.durationTicks / tps)}`;
    }
  }

  function updateTransportUI() {
    if (!containerEl) return;
    const playBtn = containerEl.querySelector("#clPlayBtn");
    if (playBtn) {
      playBtn.textContent = isPlaying ? "❚❚ Pause" : "▶ Play";
      playBtn.setAttribute("aria-pressed", String(isPlaying));
    }
    const repeatBtn = containerEl.querySelector("#clRepeatBtn");
    if (repeatBtn) {
      repeatBtn.textContent =
        state.repeatMode === "one" ? "Repeat: One" : state.repeatMode === "all" ? "Repeat: All" : "Repeat: Off";
      repeatBtn.classList.toggle("is-active", state.repeatMode !== "off");
    }
    const abBtn = containerEl.querySelector("#clLoopABBtn");
    if (abBtn) {
      abBtn.classList.toggle("is-active", state.loopAB);
      abBtn.textContent = state.loopAB ? "Loop A–B: On" : "Loop A–B";
    }
  }

  function renderLibrary() {
    if (!containerEl || !rep) return;
    const listWrap = containerEl.querySelector("#classicalLibraryGroups");
    if (!listWrap) return;

    const byComposer = new Map();
    for (const w of rep.CATALOG) {
      if (!byComposer.has(w.composer)) byComposer.set(w.composer, []);
      byComposer.get(w.composer).push(w);
    }

    let html = "";
    for (const [composer, works] of byComposer.entries()) {
      html += `<div class="composer-group"><div class="composer-heading">${escapeHtml(composer)}</div>`;
      for (const w of works) {
        html += `
          <button class="work-item-btn ${w.id === state.workId ? "is-selected" : ""}" type="button" data-work-id="${escapeHtml(w.id)}">
            <span class="work-item-title">${escapeHtml(w.title)}</span>
            <span class="work-item-meta">${escapeHtml(w.era)} · ${escapeHtml(w.catalogue)} · ${escapeHtml(w.key)}</span>
          </button>`;
      }
      html += `</div>`;
    }
    listWrap.innerHTML = html;

    listWrap.querySelectorAll(".work-item-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectWork(btn.dataset.workId, { autoPlay: false, updateHash: true });
      });
    });
  }

  function renderTrackChips() {
    if (!containerEl || !currentScore) return;
    const row = containerEl.querySelector("#clTracksRow");
    if (!row) return;
    row.innerHTML = (currentScore.tracks || [])
      .map(
        (tr) => `
      <button class="cl-track-chip ${state.mutedTracks.has(tr.id) ? "is-muted" : ""}" type="button" data-track-id="${escapeHtml(tr.id)}">
        <span>${state.mutedTracks.has(tr.id) ? "🔇" : "♪"}</span>
        <span>${escapeHtml(tr.name)}</span>
      </button>`
      )
      .join("");

    row.querySelectorAll(".cl-track-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const tid = chip.dataset.trackId;
        if (state.mutedTracks.has(tid)) state.mutedTracks.delete(tid);
        else state.mutedTracks.add(tid);
        allNotesOff();
        renderTrackChips();
        drawPianoRoll();
      });
    });
  }

  async function selectWork(workId, { autoPlay = false, updateHash = false } = {}) {
    if (!rep) return;
    const meta = rep.getById(workId) || rep.CATALOG[0];
    if (!meta) return;

    pausePlayback();
    state.workId = meta.id;
    state.instrument = meta.defaultInstrument;
    state.mutedTracks.clear();
    state.loopAB = false;
    persistState();
    renderLibrary();

    if (updateHash && global.RagaShell && global.RagaShell.getActiveTab() === "classical") {
      try {
        global.history.replaceState(null, "", `#classical/${encodeURIComponent(meta.id)}`);
      } catch {
        // Ignore
      }
    }

    try {
      currentScore = await loadScore(meta.id);
      flatEvents = flattenScore(currentScore);
      currentTick = 0;
      state.loopA = 0;
      state.loopB = Math.round(currentScore.durationTicks * 0.5);
      syncNextEventIdx(0);

      if (workletReady && workletNode) {
        workletNode.port.postMessage({ type: "instrument", model: state.instrument, time: 0 });
      }

      const titleEl = containerEl.querySelector("#clWorkTitle");
      const subEl = containerEl.querySelector("#clWorkSub");
      const provEl = containerEl.querySelector("#clProvenance");
      const instSel = containerEl.querySelector("#clInstrumentSelect");
      if (titleEl) titleEl.textContent = currentScore.title;
      if (subEl) {
        subEl.textContent = `${currentScore.composer} · ${currentScore.era} · Key of ${currentScore.keySignature} · ${currentScore.tempoBpm} BPM`;
      }
      if (provEl) {
        const src = currentScore.source || {};
        provEl.textContent = `Provenance: ${src.edition || "Public-domain score"} (${src.license || "Public domain"}) · Pure browser synthesis (zero audio files).`;
      }
      if (instSel && rep) {
        const allowed = new Set(currentScore.allowedInstruments || rep.INSTRUMENTS.map((i) => i.id));
        instSel.innerHTML = rep.INSTRUMENTS.filter((i) => allowed.has(i.id))
          .map((i) => `<option value="${escapeHtml(i.id)}" ${i.id === state.instrument ? "selected" : ""}>${escapeHtml(i.label)}</option>`)
          .join("");
      }

      renderTrackChips();
      updateSeekUI();
      updateTransportUI();
      drawPianoRoll();

      if (autoPlay) await startPlayback();
    } catch (err) {
      const titleEl = containerEl && containerEl.querySelector("#clWorkTitle");
      if (titleEl) titleEl.textContent = `Unable to load score: ${err.message}`;
    }
  }

  async function mount(container, deepLinkId) {
    containerEl = container;
    containerEl.innerHTML = `
      <div class="classical-stage" id="classicalStage">
        <aside class="classical-card classical-library" aria-label="Western Classical Repertoire">
          <div class="classical-lib-head">
            <h2>Repertoire</h2>
            <span class="classical-lib-badge">Bach · Mozart · 9 Works</span>
          </div>
          <div id="classicalLibraryGroups"></div>
        </aside>

        <section class="classical-card classical-player" aria-label="Western Classical Synthesizer Player">
          <div class="classical-work-header">
            <div>
              <h2 class="classical-work-title" id="clWorkTitle">Loading score…</h2>
              <p class="classical-work-sub" id="clWorkSub"></p>
            </div>
            <span class="classical-synth-badge">100% Pure Synthesis · 12-TET</span>
          </div>

          <div class="piano-roll-frame">
            <canvas id="classicalPianoRoll" aria-label="Manuscript piano-roll visualization"></canvas>
          </div>

          <div class="classical-transport-row">
            <button class="cl-btn is-primary" id="clPlayBtn" type="button" aria-pressed="false">▶ Play</button>
            <button class="cl-btn" id="clStopBtn" type="button">■ Stop</button>
            <button class="cl-btn" id="clLoopABBtn" type="button" title="Toggle A-B loop between first half of work or custom markers">Loop A–B</button>
            <button class="cl-btn" id="clSetABtn" type="button" title="Set loop point A to current position">Set A</button>
            <button class="cl-btn" id="clSetBBtn" type="button" title="Set loop point B to current position">Set B</button>
            <button class="cl-btn" id="clRepeatBtn" type="button">Repeat: Off</button>
          </div>

          <div class="cl-seek-wrap">
            <input class="cl-seek-slider" id="clSeekSlider" type="range" min="0" max="1000" value="0" aria-label="Seek position" />
            <span class="cl-time-readout" id="clTimeReadout">0:00 / 0:00</span>
          </div>

          <div class="classical-controls-grid">
            <div class="cl-control-box">
              <label class="cl-control-label" for="clInstrumentSelect"><span>Instrument</span></label>
              <select class="cl-select" id="clInstrumentSelect"></select>
            </div>

            <div class="cl-control-box">
              <label class="cl-control-label" for="clTuningSelect"><span>A4 Tuning</span><strong>${state.a4Hz} Hz</strong></label>
              <select class="cl-select" id="clTuningSelect">
                <option value="415" ${state.a4Hz === 415 ? "selected" : ""}>415 Hz · Baroque</option>
                <option value="430" ${state.a4Hz === 430 ? "selected" : ""}>430 Hz · Classical</option>
                <option value="440" ${state.a4Hz === 440 ? "selected" : ""}>440 Hz · Modern Standard</option>
                <option value="442" ${state.a4Hz === 442 ? "selected" : ""}>442 Hz · Concert Hall</option>
              </select>
            </div>

            <div class="cl-control-box">
              <label class="cl-control-label" for="clTempoRange"><span>Tempo</span><strong id="clTempoVal">${state.tempoPct}%</strong></label>
              <input class="cl-range" id="clTempoRange" type="range" min="50" max="150" value="${state.tempoPct}" />
            </div>

            <div class="cl-control-box">
              <label class="cl-control-label" for="clVolRange"><span>Master Level</span><strong id="clVolVal">${state.volume}%</strong></label>
              <input class="cl-range" id="clVolRange" type="range" min="0" max="100" value="${state.volume}" />
            </div>

            <div class="cl-control-box">
              <label class="cl-control-label" for="clReverbRange"><span>Chamber Reverb</span><strong id="clReverbVal">${state.reverb}%</strong></label>
              <input class="cl-range" id="clReverbRange" type="range" min="0" max="100" value="${state.reverb}" />
            </div>

            <div class="cl-control-box">
              <span class="cl-control-label"><span>Track Mute (Hands / Parts)</span></span>
              <div class="cl-tracks-row" id="clTracksRow"></div>
            </div>
          </div>

          <p class="cl-provenance" id="clProvenance"></p>
        </section>
      </div>
    `;

    // Wire transport & controls
    containerEl.querySelector("#clPlayBtn").addEventListener("click", () => {
      if (isPlaying) pausePlayback();
      else startPlayback();
    });
    containerEl.querySelector("#clStopBtn").addEventListener("click", stopPlayback);

    containerEl.querySelector("#clLoopABBtn").addEventListener("click", () => {
      state.loopAB = !state.loopAB;
      if (state.loopAB && state.loopB <= state.loopA && currentScore) {
        state.loopA = 0;
        state.loopB = currentScore.durationTicks;
      }
      updateTransportUI();
      drawPianoRoll();
    });
    containerEl.querySelector("#clSetABtn").addEventListener("click", () => {
      state.loopA = currentTick;
      if (state.loopB <= state.loopA && currentScore) state.loopB = currentScore.durationTicks;
      state.loopAB = true;
      updateTransportUI();
      drawPianoRoll();
    });
    containerEl.querySelector("#clSetBBtn").addEventListener("click", () => {
      if (currentTick > state.loopA) {
        state.loopB = currentTick;
        state.loopAB = true;
        updateTransportUI();
        drawPianoRoll();
      }
    });
    containerEl.querySelector("#clRepeatBtn").addEventListener("click", () => {
      const order = ["off", "one", "all"];
      state.repeatMode = order[(order.indexOf(state.repeatMode) + 1) % order.length];
      persistState();
      updateTransportUI();
    });

    containerEl.querySelector("#clSeekSlider").addEventListener("input", (e) => {
      seekToTick(Number(e.target.value));
    });

    containerEl.querySelector("#clInstrumentSelect").addEventListener("change", (e) => {
      state.instrument = e.target.value;
      persistState();
      allNotesOff();
      if (workletReady && workletNode) {
        workletNode.port.postMessage({ type: "instrument", model: state.instrument, time: 0 });
      }
    });

    containerEl.querySelector("#clTuningSelect").addEventListener("change", (e) => {
      state.a4Hz = Number(e.target.value) || 440;
      persistState();
      const label = containerEl.querySelector('label[for="clTuningSelect"] strong');
      if (label) label.textContent = `${state.a4Hz} Hz`;
    });

    containerEl.querySelector("#clTempoRange").addEventListener("input", (e) => {
      state.tempoPct = Number(e.target.value) || 100;
      persistState();
      const el = containerEl.querySelector("#clTempoVal");
      if (el) el.textContent = `${state.tempoPct}%`;
      updateSeekUI();
    });

    containerEl.querySelector("#clVolRange").addEventListener("input", (e) => {
      state.volume = Number(e.target.value);
      persistState();
      const el = containerEl.querySelector("#clVolVal");
      if (el) el.textContent = `${state.volume}%`;
      if (localVolGain) localVolGain.gain.value = (state.volume / 100) * 0.85;
    });

    containerEl.querySelector("#clReverbRange").addEventListener("input", (e) => {
      state.reverb = Number(e.target.value);
      persistState();
      const el = containerEl.querySelector("#clReverbVal");
      if (el) el.textContent = `${state.reverb}%`;
      if (reverbSend) reverbSend.gain.value = (state.reverb / 100) * 0.45;
    });

    // Scoped Space shortcut for Play/Pause when #classical is active
    document.addEventListener("keydown", (e) => {
      if (!isActive || e.code !== "Space") return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      e.preventDefault();
      if (isPlaying) pausePlayback();
      else startPlayback();
    });

    global.addEventListener("resize", () => {
      if (isActive) drawPianoRoll();
    });

    const initialId = deepLinkId && rep && rep.getById(deepLinkId) ? deepLinkId : state.workId;
    await selectWork(initialId, { autoPlay: false, updateHash: false });
  }

  const controller = {
    mount,
    setActive(active) {
      isActive = Boolean(active);
      if (!isActive) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        drawPianoRoll();
        if (isPlaying) startPianoRollLoop();
      }
    },
    onDeepLink(id) {
      if (id && rep && rep.getById(id)) {
        selectWork(id, { autoPlay: false, updateHash: false });
      }
    },
    pause() {
      pausePlayback();
      return Promise.resolve();
    },
    resume() {
      return startPlayback();
    },
    isPlaying() {
      return isPlaying;
    },
  };

  if (global.RagaShell && typeof global.RagaShell.registerTab === "function") {
    global.RagaShell.registerTab("classical", controller);
  }
  global.RagaClassicalApp = controller;
})(typeof window !== "undefined" ? window : globalThis);
