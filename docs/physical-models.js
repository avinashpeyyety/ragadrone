/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)

  Raga Drone — Pure Physical-Model Instruments (AudioWorklet)
  -----------------------------------------------------------
  • orion-string : Karplus–Strong string with jawari (displacement-dependent bridge length) — Tanpura
  • orion-voice  : melodic voice with 4 physical models + meend glide + slow asymmetric andolan
                     sitar     → jawari plucked string (mizrab excitation, post-pluck meend)
                     esraj     → bowed-string waveguide (bow friction table, body formants)
                     bansuri   → jet-driven flute waveguide (breath noise, growing vibrato)
                     harmonium → free-reed source (band-limited pulse reeds) + chamber resonance
  • orion-tarab  : bank of sympathetic (tarab) string resonators tuned to the raga
  • orion-drum   : modal tabla (harmonic dayan 1:2:3:4:5, gliding bayan) & mridangam
  The DSP classes are plain JS so they can be unit-tested offline in Node.
*/
(function () {
  "use strict";
  const TWO_PI = Math.PI * 2;

  // ─── Primitives ──────────────────────────────────────────────────────────────
  class DelayLine {
    constructor(len) {
      this.len = Math.max(8, len | 0);
      this.buf = new Float32Array(this.len);
      this.w = 0;
    }
    read(d) {
      if (d > this.len - 2) d = this.len - 2;
      if (d < 1) d = 1;
      let rp = this.w - d;
      if (rp < 0) rp += this.len;
      const i = rp | 0;
      const f = rp - i;
      const a = this.buf[i];
      const b = this.buf[i + 1 >= this.len ? 0 : i + 1];
      return a + (b - a) * f;
    }
    write(x) {
      this.buf[this.w] = x;
      if (++this.w >= this.len) this.w = 0;
    }
    clear() {
      this.buf.fill(0);
    }
  }

  class Biquad {
    constructor() {
      this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
      this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0;
    }
    peaking(sr, f0, q, gainDb) {
      const A = Math.pow(10, gainDb / 40);
      const w = TWO_PI * f0 / sr;
      const alpha = Math.sin(w) / (2 * q);
      const cs = Math.cos(w);
      const a0 = 1 + alpha / A;
      this.b0 = (1 + alpha * A) / a0; this.b1 = (-2 * cs) / a0; this.b2 = (1 - alpha * A) / a0;
      this.a1 = (-2 * cs) / a0; this.a2 = (1 - alpha / A) / a0;
      return this;
    }
    lowpass(sr, f0, q) {
      const w = TWO_PI * f0 / sr;
      const alpha = Math.sin(w) / (2 * q);
      const cs = Math.cos(w);
      const a0 = 1 + alpha;
      this.b0 = ((1 - cs) / 2) / a0; this.b1 = (1 - cs) / a0; this.b2 = ((1 - cs) / 2) / a0;
      this.a1 = (-2 * cs) / a0; this.a2 = (1 - alpha) / a0;
      return this;
    }
    tick(x) {
      const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
      this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
      return y;
    }
  }

  // Chamberlin state-variable bandpass (for strike / breath noise)
  class SVF {
    constructor(sr, fc, q) {
      this.f = 2 * Math.sin(Math.PI * Math.min(fc, sr * 0.2) / sr);
      this.q = 1 / q;
      this.low = 0; this.band = 0;
    }
    tick(x) {
      this.low += this.f * this.band;
      const high = x - this.low - this.q * this.band;
      this.band += this.f * high;
      return this.band;
    }
  }

  const noise = () => Math.random() * 2 - 1;
  const expCoef = (sec, sr) => 1 - Math.exp(-1 / Math.max(1, sec * sr));

  // ─── Karplus–Strong string with jawari bridge ───────────────────────────────
  // Jawari: the curved bridge makes the vibrating length depend on displacement.
  // We modulate the loop delay by the instantaneous (positive) string displacement,
  // which spreads energy into upper partials (the shimmering "buzz") and fades
  // naturally as the string decays — with almost no added energy loss.
  const STRING_PRESETS = {
    tanpura: { t60: 14.0, bright: 0.96, jawari: 30, thresh: 0.0, pos: 0.07, gain: 0.52, tune: 0 },
    sitar: { t60: 4.2, bright: 0.93, jawari: 18, thresh: 0.015, pos: 0.11, gain: 0.62, tune: 0 },
  };

  class PluckString {
    constructor(sr, preset = "sitar") {
      this.sr = sr;
      this.dl = new DelayLine(Math.ceil(sr / 24) + 16);
      this.freq = 220; this.target = 220; this.glide = 0;
      this.prev = 0; this.last = 0; this.loss = 0.999;
      this.ex = null; this.exPos = 0; this.exScale = 0;
      this.dcx = 0; this.dcy = 0; this.dampMul = 1; this.counter = 0;
      this.configure(preset);
    }
    configure(name) {
      Object.assign(this, STRING_PRESETS[name] || STRING_PRESETS.sitar);
      this.updateLoss();
    }
    updateLoss() {
      this.loss = Math.pow(10, -3 / (Math.max(20, this.freq) * this.t60 * this.dampMul));
    }
    pluck(freq, vel = 0.8) {
      this.freq = this.target = freq;
      this.dampMul = 1;
      this.updateLoss();
      const N = Math.max(4, Math.round(this.sr / freq));
      const raw = new Float32Array(N);
      let lp = 0;
      const k = 0.35 + 0.6 * vel; // harder strike → brighter excitation
      for (let i = 0; i < N; i++) {
        lp += k * (noise() - lp);
        raw[i] = lp;
      }
      // pluck-position comb (node at pos·L) + a short mizrab/finger transient
      const P = Math.max(1, Math.round(N * this.pos));
      const ex = new Float32Array(N);
      let peak = 1e-9;
      for (let i = 0; i < N; i++) {
        ex[i] = raw[i] - (i >= P ? raw[i - P] : 0);
        peak = Math.max(peak, Math.abs(ex[i]));
      }
      this.ex = ex;
      this.exPos = 0;
      this.exScale = (0.5 * vel) / peak;
    }
    glideTo(freq, sec) {
      this.target = freq;
      this.glide = expCoef(Math.max(0.005, sec / 3), this.sr);
    }
    damp(mul = 0.25) {
      this.dampMul = mul;
      this.updateLoss();
    }
    tick(pm = 1) {
      if (this.freq !== this.target) {
        this.freq += (this.target - this.freq) * this.glide;
        if (Math.abs(this.freq - this.target) < 1e-4) this.freq = this.target;
      }
      if ((++this.counter & 63) === 0) this.updateLoss();
      const s = this.bright;
      const base = this.sr / (this.freq * pm) - (1 - s) + this.tune;
      const disp = this.last > this.thresh ? this.last - this.thresh : 0;
      const x = this.dl.read(base - this.jawari * disp);
      let y = (s * x + (1 - s) * this.prev) * this.loss;
      this.prev = x;
      if (this.ex) {
        y += this.ex[this.exPos++] * this.exScale;
        if (this.exPos >= this.ex.length) this.ex = null;
      }
      if (!Number.isFinite(y)) { this.dl.clear(); y = 0; this.prev = 0; }
      this.dl.write(y);
      this.last = y;
      const out = y - this.dcx + 0.995 * this.dcy;
      this.dcx = y; this.dcy = out;
      return out * this.gain;
    }
  }

  // ─── Bowed string physical model — Esraj ───────────────────────────────────
  // Stick-slip Helmholtz bow excitation driving a tuned string waveguide +
  // esraj goat-skin & wooden resonator body formants. Guarantees exact pitch
  // lock across 3 octaves (no octave-flipping) with authentic bow-hair friction.
  class BowedString {
    constructor(sr) {
      this.sr = sr;
      this.dl = new DelayLine(Math.ceil(sr / 24) + 16);
      this.freq = 220; this.target = 220; this.glide = 0;
      this.ph = 0; this.prev = 0; this.dcx = 0; this.dcy = 0;
      this.env = 0; this.envTarget = 0; this.atk = expCoef(0.14, sr); this.rel = expCoef(0.22, sr);
      this.vel = 0.8; this.bowPhase = 0;
      this.rosinBp = new SVF(sr, 2600, 1.4);
      // Esraj body: parchment-covered resonator formants
      this.body = [
        new Biquad().peaking(sr, 280, 1.5, 5.5),
        new Biquad().peaking(sr, 980, 1.8, 4.0),
        new Biquad().peaking(sr, 2550, 2.0, 2.5),
        new Biquad().lowpass(sr, 4400, 0.7),
      ];
    }
    noteOn(freq, vel = 0.8, legato = false) {
      if (!legato || this.env < 0.05) this.freq = freq;
      this.target = freq;
      this.vel = 0.45 + 0.55 * vel;
      this.envTarget = 1;
    }
    glideTo(freq, sec) {
      this.target = freq;
      this.glide = expCoef(Math.max(0.005, sec / 3), this.sr);
    }
    noteOff() {
      this.envTarget = 0;
    }
    tick(pm = 1) {
      if (this.freq !== this.target) {
        this.freq += (this.target - this.freq) * this.glide;
        if (Math.abs(this.freq - this.target) < 1e-4) this.freq = this.target;
      }
      this.env += (this.envTarget - this.env) * (this.envTarget > this.env ? this.atk : this.rel);
      const f = Math.max(40, this.freq * pm);
      const dt = f / this.sr;
      this.ph += dt;
      if (this.ph >= 1) this.ph -= 1;
      // Helmholtz stick-slip sawtooth with bow-position notch + subtle bow-hair rosin
      let ph2 = this.ph + 0.13;
      if (ph2 >= 1) ph2 -= 1;
      const slip = (blepSaw(this.ph, dt) - 0.65 * blepSaw(ph2, dt)) * 0.55;
      const rosin = this.rosinBp.tick(noise()) * 0.07;
      this.bowPhase += 0.35 / this.sr;
      if (this.bowPhase > 1) this.bowPhase -= 1;
      const bowMod = 1 + 0.04 * Math.sin(TWO_PI * this.bowPhase);
      const drive = (slip + rosin) * this.env * this.vel * bowMod * 0.14;

      // Feed tuned string waveguide (resonant sympathetic sustain + smooth glide)
      const s = 0.88;
      const d = this.sr / f - (1 - s);
      const x = this.dl.read(d);
      let y = (s * x + (1 - s) * this.prev) * 0.84 + drive;
      this.prev = x;
      if (!Number.isFinite(y)) { this.dl.clear(); y = 0; this.prev = 0; }
      this.dl.write(y);

      const dc = y - this.dcx + 0.995 * this.dcy;
      this.dcx = y; this.dcy = dc;
      let out = dc;
      for (const b of this.body) out = b.tick(out);
      return out * 0.42;
    }
  }

  // ─── Bamboo Bansuri physical model (open air-column + breath jet) ──────────
  // Open-cylinder bamboo bore waveguide excited by a soft nonlinear embouchure
  // jet + pitch-tracked breath turbulence and gradual vibrato on sustained notes.
  class Flute {
    constructor(sr) {
      this.sr = sr;
      this.bore = new DelayLine(Math.ceil(sr / 24) + 16);
      this.freq = 440; this.target = 440; this.glide = 0;
      this.ph = 0; this.prev = 0; this.dcx = 0; this.dcy = 0;
      this.env = 0; this.envTarget = 0; this.atk = expCoef(0.11, sr); this.rel = expCoef(0.08, sr);
      this.vel = 0.8; this.noteT = 0;
      this.breathBp = new SVF(sr, 2200, 1.1);
      this.warmLp = new Biquad().lowpass(sr, 2800, 0.75);
    }
    noteOn(freq, vel = 0.8, legato = false) {
      if (!legato || this.env < 0.05) { this.freq = freq; this.noteT = 0; }
      this.target = freq;
      this.vel = 0.5 + 0.5 * vel;
      this.envTarget = 1;
    }
    glideTo(freq, sec) {
      this.target = freq;
      this.glide = expCoef(Math.max(0.005, sec / 3), this.sr);
    }
    noteOff() {
      this.envTarget = 0;
    }
    tick(pm = 1) {
      if (this.freq !== this.target) {
        this.freq += (this.target - this.freq) * this.glide;
        if (Math.abs(this.freq - this.target) < 1e-4) this.freq = this.target;
      }
      this.env += (this.envTarget - this.env) * (this.envTarget > this.env ? this.atk : this.rel);
      if (this.env < 1e-5 && this.envTarget === 0) return 0;
      this.noteT++;
      const tSec = this.noteT / this.sr;
      // Gentle natural breath vibrato blooms after 0.35s on held notes
      const vibCents = Math.min(1, Math.max(0, (tSec - 0.25) / 0.75)) * 7.5 * Math.sin(TWO_PI * 4.8 * tSec);
      const f = Math.max(60, this.freq * pm * Math.pow(2, vibCents / 1200));
      const dt = f / this.sr;
      this.ph += dt;
      if (this.ph >= 1) this.ph -= 1;

      // Soft embouchure jet (fundamental + warm 2nd & subtle 3rd harmonic, velocity-sensitive)
      const w = TWO_PI * this.ph;
      const jet = Math.sin(w) + (0.24 * this.vel) * Math.sin(2 * w) + (0.07 * this.vel) * Math.sin(3 * w);
      // Bamboo air-column resonance (short feedback waveguide adds wood warmth)
      const s = 0.82;
      const d = this.sr / f - (1 - s);
      const x = this.bore.read(d);
      let y = (s * x + (1 - s) * this.prev) * 0.62 + jet * this.env * this.vel * 0.18;
      this.prev = x;
      if (!Number.isFinite(y)) { this.bore.clear(); y = 0; this.prev = 0; }
      this.bore.write(y);

      const dc = y - this.dcx + 0.995 * this.dcy;
      this.dcx = y; this.dcy = dc;
      // Attack puff + continuous embouchure air turbulence
      const puff = Math.exp(-tSec * 14) * 0.14;
      const air = this.breathBp.tick(noise()) * (0.045 + puff) * this.env * this.vel;
      return this.warmLp.tick(dc * 0.72 + air);
    }
  }

  // ─── Free-reed source (harmonium) ───────────────────────────────────────────
  // A free reed chops the airflow into narrow pulses; 3 reed banks
  // (unison, +4¢ "beating" bank, octave) feed a wooden chamber resonance.
  function polyBlep(t, dt) {
    if (t < dt) { t /= dt; return t + t - t * t - 1; }
    if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
    return 0;
  }
  function blepSaw(ph, dt) {
    return 2 * ph - 1 - polyBlep(ph, dt);
  }
  class Reed {
    constructor(sr) {
      this.sr = sr;
      this.freq = 261.6; this.target = 261.6;
      this.ph = [0, 0.37, 0.71]; this.det = [1, Math.pow(2, 4 / 1200), 2]; this.amp = [1, 0.62, 0.3];
      this.duty = 0.22;
      this.env = 0; this.envTarget = 0; this.atk = expCoef(0.045, sr); this.rel = expCoef(0.11, sr);
      this.bellows = 0; this.gain = 0.7;
      this.chamber = [new Biquad().peaking(sr, 820, 1.1, 4), new Biquad().peaking(sr, 2300, 1.6, 2.5), new Biquad().lowpass(sr, 4200, 0.7)];
    }
    noteOn(freq, vel = 0.8) {
      this.freq = this.target = freq;
      this.gain = 0.45 + 0.4 * vel;
      this.envTarget = 1;
    }
    glideTo(freq) {
      this.freq = this.target = freq; // fixed-pitch reeds: no meend
    }
    noteOff() {
      this.envTarget = 0;
    }
    tick(pm = 1) {
      this.env += (this.envTarget - this.env) * (this.envTarget > this.env ? this.atk : this.rel);
      if (this.env < 1e-5) return 0;
      this.bellows += 0.45 / this.sr;
      if (this.bellows > 1) this.bellows -= 1;
      let s = 0;
      for (let i = 0; i < 3; i++) {
        const dt = (this.freq * this.det[i]) / this.sr;
        let ph = this.ph[i] + dt;
        if (ph >= 1) ph -= 1;
        this.ph[i] = ph;
        let ph2 = ph + this.duty;
        if (ph2 >= 1) ph2 -= 1;
        s += this.amp[i] * (blepSaw(ph, dt) - blepSaw(ph2, dt));
      }
      for (const b of this.chamber) s = b.tick(s);
      const press = this.env * (1 + 0.035 * Math.sin(TWO_PI * this.bellows));
      return s * press * this.gain * 0.22;
    }
  }

  // ─── Sympathetic tarab strings ──────────────────────────────────────────────
  class TarabBank {
    constructor(sr) {
      this.sr = sr;
      this.strings = [];
      this.inGain = 0.035;
    }
    tune(freqs) {
      const prev = new Map(this.strings.map((s) => [s.f.toFixed(3), s]));
      this.strings = (freqs || []).slice(0, 13).map((f) => {
        const key = f.toFixed(3);
        if (prev.has(key)) return prev.get(key);
        return { f, dl: new DelayLine(Math.ceil(this.sr / f) + 8), lp: 0, g: Math.pow(10, -3 / (f * 2.6)) };
      });
    }
    tick(x) {
      let out = 0;
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        const y0 = s.dl.read(this.sr / s.f - 1);
        s.lp = 0.5 * y0 + 0.5 * s.lp;
        s.dl.write(x * this.inGain + s.g * s.lp);
        out += y0;
      }
      return out * 0.5;
    }
  }

  // ─── Modal drums: tabla (dayan/bayan) & mridangam (valanthalai/thoppi) ──────
  // C.V. Raman showed the loaded (syahi) heads produce near-harmonic modes 1:2:3:4:5.
  class ModalDrum {
    constructor(sr) {
      this.sr = sr;
      this.modes = [];
      this.bursts = [];
      this.counter = 0;
    }
    addMode(f, amp, t60, glideTo = 0, glideSec = 0) {
      if (f <= 20 || f >= this.sr * 0.45 || amp <= 0) return;
      const w = TWO_PI * f / this.sr;
      this.modes.push({
        x: amp, y: 0,
        r: Math.pow(10, -3 / (Math.max(0.01, t60) * this.sr)),
        w, c: Math.cos(w), s: Math.sin(w),
        wTarget: glideTo > 0 ? TWO_PI * glideTo / this.sr : w,
        gc: glideTo > 0 ? expCoef(Math.max(0.01, glideSec / 3), this.sr) : 0,
      });
      if (this.modes.length > 96) this.modes.splice(0, this.modes.length - 96);
    }
    addBurst(ms, fc, q, amp) {
      const n = Math.max(8, Math.round(ms * this.sr / 1000));
      this.bursts.push({ n, total: n, f: new SVF(this.sr, fc, q), amp });
      if (this.bursts.length > 24) this.bursts.shift();
    }
    strike(kind, freq, vel = 0.8, dur = 0.1) {
      const v = Math.max(0.05, Math.min(1.2, vel));
      if (kind === "tik") {
        this.addBurst(14 + 14 * Math.min(1, dur / 0.12), 3200, 1.3, 0.55 * v);
        return;
      }
      if (kind === "dayan" || kind === "valanthalai") {
        const open = dur >= 0.12;
        const ratios = [1, 2, 3, 4, 5, 2.71];
        const amps = kind === "dayan" ? [1, 0.58, 0.4, 0.24, 0.14, 0.07] : [0.85, 0.7, 0.5, 0.32, 0.2, 0.09];
        const ring = open ? Math.min(1.4, 0.6 + dur * 1.6) : 0;
        const t60o = [1.0, 0.75, 0.55, 0.4, 0.28, 0.12];
        const t60d = [0.09, 0.065, 0.05, 0.04, 0.03, 0.025];
        for (let i = 0; i < ratios.length; i++) {
          this.addMode(freq * ratios[i], amps[i] * v * (open ? 1 : 0.65), open ? t60o[i] * ring * (kind === "valanthalai" ? 0.8 : 1) : t60d[i]);
        }
        this.addBurst(5, kind === "dayan" ? 4200 : 3600, 1.1, 0.16 * v);
        return;
      }
      if (kind === "bayan") {
        const open = dur >= 0.06;
        const ratios = [1, 1.5, 2.0, 2.45];
        const amps = [1, 0.32, 0.2, 0.1];
        if (open) {
          const ghissa = Math.random() < 0.3; // palm-pressure pitch glide ("Ge" meend)
          const t60 = [0.9, 0.42, 0.3, 0.18];
          for (let i = 0; i < 4; i++) {
            const f = freq * ratios[i];
            this.addMode(f, amps[i] * v, t60[i], ghissa ? f * Math.pow(2, 3 / 12) : 0, 0.2);
          }
          this.addBurst(6, 900, 0.9, 0.14 * v);
        } else {
          const t60 = [0.06, 0.04, 0.03, 0.02];
          for (let i = 0; i < 4; i++) this.addMode(freq * ratios[i], amps[i] * v * 0.8, t60[i]);
          this.addBurst(9, 320, 0.8, 0.5 * v); // closed palm slap (Kat / Ke)
        }
        return;
      }
      if (kind === "thoppi") {
        const open = dur >= 0.06;
        const f = freq * 0.92;
        if (open) {
          this.addMode(f, 0.9 * v, 0.35, f * 0.94, 0.15); // "Thom" with slight downward settle
          this.addMode(f * 1.6, 0.25 * v, 0.12);
        } else {
          this.addMode(f, 0.7 * v, 0.14);
          this.addMode(f * 1.6, 0.2 * v, 0.06);
        }
        this.addBurst(10, 260, 0.8, 0.45 * v);
      }
    }
    tick() {
      let out = 0;
      const modes = this.modes;
      for (let i = 0; i < modes.length; i++) {
        const m = modes[i];
        if (m.gc && m.w !== m.wTarget) {
          m.w += (m.wTarget - m.w) * m.gc;
          m.c = Math.cos(m.w); m.s = Math.sin(m.w);
        }
        const x = m.r * (m.x * m.c - m.y * m.s);
        const y = m.r * (m.x * m.s + m.y * m.c);
        m.x = x; m.y = y;
        out += y;
      }
      for (let i = 0; i < this.bursts.length; i++) {
        const b = this.bursts[i];
        const e = b.n / b.total;
        out += b.f.tick(noise()) * b.amp * e * e;
        b.n--;
      }
      if ((++this.counter & 127) === 0) {
        this.modes = modes.filter((m) => m.x * m.x + m.y * m.y > 1e-9);
        this.bursts = this.bursts.filter((b) => b.n > 0);
      }
      return out * 0.42;
    }
  }

  // ─── Melodic voice wrapper: model switching, meend, andolan ─────────────────
  class Voice {
    constructor(sr) {
      this.sr = sr;
      this.model = "sitar";
      this.sitar = new PluckString(sr, "sitar");
      this.esraj = new BowedString(sr);
      this.bansuri = new Flute(sr);
      this.harmonium = new Reed(sr);
      this.portamento = 0.11;
      this.andDepth = 0; this.andRate = 0.7; this.andPhase = 0; this.andAmt = 0; this.andTarget = 0;
      this.andCoef = expCoef(0.25, sr);
      this.sounding = false;
    }
    engine() {
      return this[this.model] || this.sitar;
    }
    setModel(id, portamento) {
      if (id !== this.model) {
        const e = this.engine();
        if (e.noteOff) e.noteOff();
        if (e.damp) e.damp(0.05);
        this.model = this[id] ? id : "sitar";
      }
      if (typeof portamento === "number") this.portamento = portamento;
    }
    noteOn(freq, vel) {
      const e = this.engine();
      if (this.model === "sitar") e.pluck(freq, vel);
      else e.noteOn(freq, vel, false);
      this.sounding = true;
    }
    glide(freq) {
      const e = this.engine();
      if (this.model === "harmonium" || this.portamento <= 0) { e.glideTo(freq, 0.005); return; }
      // meend: slower, expressive slide for larger intervals
      const ratio = Math.abs(Math.log2(freq / Math.max(1, e.target || freq))) * 12;
      e.glideTo(freq, this.portamento * (1 + Math.min(2, ratio * 0.25)));
      if (!this.sounding && e.noteOn) e.noteOn(freq, 0.7, true);
      this.sounding = true;
    }
    noteOff() {
      const e = this.engine();
      if (this.model === "sitar") e.damp(0.4);
      else e.noteOff();
      this.sounding = false;
    }
    setAndolan(depthCents, rate) {
      if (depthCents > 0) {
        this.andDepth = depthCents;
        this.andTarget = 1;
      } else {
        this.andTarget = 0;
      }
      if (rate > 0) this.andRate = rate;
    }
    tick() {
      this.andAmt += (this.andTarget - this.andAmt) * this.andCoef;
      let pm = 1;
      if (this.andAmt > 1e-4) {
        this.andPhase += this.andRate / this.sr;
        if (this.andPhase > 1) this.andPhase -= 1;
        pm = Math.pow(2, (this.andAmt * this.andDepth * 0.5 * Math.sin(TWO_PI * this.andPhase)) / 1200);
      }
      return this.engine().tick(pm);
    }
  }

  const api = { DelayLine, Biquad, PluckString, BowedString, Flute, Reed, TarabBank, ModalDrum, Voice, STRING_PRESETS };

  // ─── AudioWorklet processors (sample-accurate event scheduling) ─────────────
  if (typeof registerProcessor === "function" && typeof AudioWorkletProcessor !== "undefined") {
    class Scheduled extends AudioWorkletProcessor {
      constructor() {
        super();
        this.queue = [];
        this.port.onmessage = (e) => {
          const m = e.data || {};
          m.time = Number(m.time) || 0;
          let i = this.queue.length;
          while (i > 0 && this.queue[i - 1].time > m.time) i--;
          this.queue.splice(i, 0, m);
        };
      }
      process(inputs, outputs) {
        const out = outputs[0] && outputs[0][0];
        if (!out) return true;
        const inp = inputs[0] && inputs[0][0];
        const n = out.length;
        for (let i = 0; i < n; i++) {
          if (this.queue.length) {
            const t = currentTime + i / sampleRate;
            while (this.queue.length && this.queue[0].time <= t) this.handle(this.queue.shift());
          }
          out[i] = this.render(inp ? inp[i] : 0);
        }
        for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
        return true;
      }
    }

    registerProcessor("orion-string", class extends Scheduled {
      constructor() { super(); this.s = new PluckString(sampleRate, "tanpura"); }
      handle(m) {
        if (m.type === "config") this.s.configure(m.preset || "tanpura");
        else if (m.type === "pluck") this.s.pluck(m.freq, m.vel);
        else if (m.type === "damp") this.s.damp(0.08);
      }
      render() { return this.s.tick(1); }
    });

    registerProcessor("orion-voice", class extends Scheduled {
      constructor() { super(); this.v = new Voice(sampleRate); }
      handle(m) {
        const v = this.v;
        if (m.type === "model") v.setModel(m.id, m.portamento);
        else if (m.type === "noteOn") v.noteOn(m.freq, m.vel);
        else if (m.type === "glide") v.glide(m.freq);
        else if (m.type === "noteOff") v.noteOff();
        else if (m.type === "andolan") v.setAndolan(m.depth, m.rate);
      }
      render() { return this.v.tick(); }
    });

    registerProcessor("orion-tarab", class extends Scheduled {
      constructor() { super(); this.b = new TarabBank(sampleRate); }
      handle(m) {
        if (m.type === "tune") this.b.tune(m.freqs);
      }
      render(x) { return this.b.tick(x); }
    });

    registerProcessor("orion-drum", class extends Scheduled {
      constructor() { super(); this.d = new ModalDrum(sampleRate); }
      handle(m) {
        if (m.type === "strike") this.d.strike(m.kind, m.freq || 0, m.vel, m.dur || 0.1);
      }
      render() { return this.d.tick(); }
    });
  }

  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
