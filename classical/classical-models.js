/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)

  Raga Drone — Western Classical Physical-Model AudioWorklet (isolated from Tab 1 physical-models.js)
  Processor: "classical-instrument" (16-voice polyphonic)
  Models:
    - harpsichord : bright plucked string + subtle 4' octave coupling + crisp damper release
    - fortepiano  : struck string with velocity brightness, mild inharmonicity, damper & sustain pedal
    - strings     : bowed chamber strings (dual detuned saw + body resonance + gentle vibrato)
    - flute       : transverse flute (air-column fundamental + breath chiff + soft vibrato)
    - organ       : baroque chamber flue organ (8' + 4' + 2-2/3' ranks + subtle chiff)
*/
(function () {
  "use strict";
  const TWO_PI = Math.PI * 2;
  const MAX_VOICES = 16;

  class ClassicalVoice {
    constructor(sr) {
      this.sr = sr;
      this.active = false;
      this.held = false;
      this.sustained = false;
      this.noteId = -1;
      this.model = "harpsichord";
      this.freq = 440;
      this.vel = 0.7;
      this.age = 0;
      this.phase1 = 0;
      this.phase2 = 0;
      this.phase3 = 0;
      this.vibPhase = 0;
      this.env = 0;
      this.releasing = false;
      this.lp = 0;
      this.lp2 = 0;
      // Compact Karplus-Strong delay buffer for harpsichord
      this.ksLen = Math.ceil(sr / 27.5) + 8;
      this.ksBuf = new Float32Array(this.ksLen);
      this.ksW = 0;
      this.ksPrev = 0;
      this.ksDelay = 100;
      this.ksLoss = 0.996;
    }

    noteOn(noteId, freq, vel, model) {
      this.active = true;
      this.held = true;
      this.sustained = false;
      this.releasing = false;
      this.noteId = noteId;
      this.model = model || "harpsichord";
      this.freq = Math.max(27.5, Math.min(4200, freq));
      this.vel = Math.max(0.05, Math.min(1, vel || 0.7));
      this.age = 0;
      this.phase1 = 0;
      this.phase2 = 0;
      this.phase3 = 0;
      this.vibPhase = Math.random();
      this.env = this.model === "harpsichord" || this.model === "fortepiano" ? 1.0 : 0.001;
      this.lp = 0;
      this.lp2 = 0;

      if (this.model === "harpsichord") {
        this.ksDelay = Math.max(4, Math.min(this.ksLen - 4, this.sr / this.freq));
        const len = Math.ceil(this.ksDelay) + 2;
        this.ksW = 0;
        this.ksPrev = 0;
        // Bright plectrum pluck excitation with mild comb shaping
        const pluckPos = Math.max(2, Math.floor(len * 0.14));
        for (let i = 0; i < len; i++) {
          const n = Math.random() * 2 - 1;
          this.ksBuf[i] = n * 0.62 * this.vel;
        }
        for (let i = len - 1; i >= pluckPos; i--) {
          this.ksBuf[i] -= this.ksBuf[i - pluckPos] * 0.35;
        }
        // Shorter decay on treble strings, fuller on bass
        const t60 = Math.max(0.9, Math.min(3.4, 2.8 * Math.pow(220 / this.freq, 0.35)));
        this.ksLoss = Math.pow(0.001, this.ksDelay / (t60 * this.sr));
      }
    }

    noteOff(pedalDown) {
      this.held = false;
      if (pedalDown && (this.model === "fortepiano" || this.model === "harpsichord")) {
        this.sustained = true;
        return;
      }
      this.releasing = true;
    }

    releaseSustain() {
      if (this.sustained && !this.held) {
        this.sustained = false;
        this.releasing = true;
      }
    }

    kill() {
      this.active = false;
      this.held = false;
      this.sustained = false;
      this.releasing = false;
      this.env = 0;
    }

    tick() {
      if (!this.active) return 0;
      this.age++;
      const dt = 1 / this.sr;
      const tSec = this.age * dt;

      if (this.model === "harpsichord") {
        // Karplus-Strong plucked string + subtle 4' octave coupling
        let rp = this.ksW - this.ksDelay;
        if (rp < 0) rp += this.ksLen;
        const i0 = rp | 0;
        const frac = rp - i0;
        const i1 = i0 + 1 >= this.ksLen ? 0 : i0 + 1;
        const s = this.ksBuf[i0] + (this.ksBuf[i1] - this.ksBuf[i0]) * frac;
        const filtered = (s * 0.72 + this.ksPrev * 0.28) * this.ksLoss;
        this.ksPrev = s;
        this.ksBuf[this.ksW] = filtered;
        if (++this.ksW >= this.ksLen) this.ksW = 0;

        // Subtle 4' register octave shimmer during initial 0.45s
        this.phase2 += (this.freq * 2) * dt;
        if (this.phase2 > 1) this.phase2 -= 1;
        const oct4 = Math.sin(TWO_PI * this.phase2) * Math.exp(-tSec * 7.5) * 0.14 * this.vel;

        if (this.releasing) {
          this.env *= 1 - 1 / (0.045 * this.sr); // crisp jack damper
        } else {
          this.env *= 1 - 1 / (3.2 * this.sr);
        }
        if (this.env < 0.0005) {
          this.active = false;
          return 0;
        }
        return (filtered + oct4) * this.env * 0.65;
      }

      if (this.model === "fortepiano") {
        // Struck-string physical model with mild inharmonicity & velocity-mapped hammer brightness
        const B = 0.00028 * Math.min(4, this.freq / 261.63);
        const f1 = this.freq;
        const f2 = this.freq * 2 * Math.sqrt(1 + 4 * B);
        const f3 = this.freq * 3 * Math.sqrt(1 + 9 * B);

        this.phase1 += f1 * dt;
        this.phase2 += f2 * dt;
        this.phase3 += f3 * dt;
        if (this.phase1 > 1) this.phase1 -= 1;
        if (this.phase2 > 1) this.phase2 -= 1;
        if (this.phase3 > 1) this.phase3 -= 1;

        const bright = 0.25 + this.vel * 0.75;
        const p1 = Math.sin(TWO_PI * this.phase1);
        const p2 = Math.sin(TWO_PI * this.phase2) * 0.48 * bright * Math.exp(-tSec * 2.1);
        const p3 = Math.sin(TWO_PI * this.phase3) * 0.24 * bright * Math.exp(-tSec * 4.4);
        const p4 = Math.sin(TWO_PI * (this.phase2 * 2)) * 0.12 * bright * Math.exp(-tSec * 8.0);
        // Short felt hammer thump
        const hammer = tSec < 0.012 ? (Math.random() * 2 - 1) * (1 - tSec / 0.012) * 0.16 * this.vel : 0;

        const decayRate = this.releasing ? 16.0 : Math.max(0.55, Math.min(2.6, 0.75 * Math.pow(this.freq / 220, 0.42)));
        this.env *= Math.exp(-decayRate * dt);
        const atk = tSec < 0.004 ? tSec / 0.004 : 1;
        if (this.env < 0.0006) {
          this.active = false;
          return 0;
        }
        const raw = (p1 + p2 + p3 + p4 + hammer) * atk * this.env * this.vel;
        // Warm wooden soundboard lowpass
        const cut = Math.min(0.45, (1400 + this.vel * 3200 * Math.exp(-tSec * 2.5)) / this.sr);
        this.lp += cut * (raw - this.lp);
        return this.lp * 0.44;
      }

      if (this.model === "strings") {
        this.vibPhase += 5.1 * dt;
        if (this.vibPhase > 1) this.vibPhase -= 1;
        const vib = tSec > 0.22 ? Math.sin(TWO_PI * this.vibPhase) * 0.0038 * Math.min(1, (tSec - 0.22) * 2.5) : 0;
        const f = this.freq * (1 + vib);
        this.phase1 += f * dt;
        this.phase2 += f * 1.0032 * dt;
        if (this.phase1 > 1) this.phase1 -= 1;
        if (this.phase2 > 1) this.phase2 -= 1;

        // Dual detuned bowed-string sawtooth waves
        const s1 = 2 * this.phase1 - 1;
        const s2 = 2 * this.phase2 - 1;
        const raw = (s1 + s2) * 0.5;
        const cut = Math.min(0.32, (950 + this.vel * 1650) / this.sr);
        this.lp += cut * (raw - this.lp);
        this.lp2 += cut * 0.85 * (this.lp - this.lp2);

        if (this.releasing) {
          this.env *= 1 - 1 / (0.28 * this.sr);
        } else {
          this.env += (1 - this.env) * (1 / (0.095 * this.sr));
        }
        if (this.releasing && this.env < 0.0006) {
          this.active = false;
          return 0;
        }
        return this.lp2 * this.env * this.vel * 0.34;
      }

      if (this.model === "flute") {
        this.vibPhase += 4.8 * dt;
        if (this.vibPhase > 1) this.vibPhase -= 1;
        const vib = tSec > 0.25 ? Math.sin(TWO_PI * this.vibPhase) * 0.0045 : 0;
        const f = this.freq * (1 + vib);
        this.phase1 += f * dt;
        if (this.phase1 > 1) this.phase1 -= 1;

        const chiff = tSec < 0.045 ? (Math.random() * 2 - 1) * (1 - tSec / 0.045) * 0.22 : (Math.random() * 2 - 1) * 0.025;
        const tone = Math.sin(TWO_PI * this.phase1) * 0.78 + Math.sin(TWO_PI * 2 * this.phase1) * 0.22;

        if (this.releasing) {
          this.env *= 1 - 1 / (0.14 * this.sr);
        } else {
          this.env += (1 - this.env) * (1 / (0.055 * this.sr));
        }
        if (this.releasing && this.env < 0.0006) {
          this.active = false;
          return 0;
        }
        const raw = (tone + chiff) * this.env * this.vel;
        this.lp += 0.25 * (raw - this.lp);
        return this.lp * 0.42;
      }

      // Baroque chamber organ (8' + 4' + 2-2/3' flue ranks)
      this.phase1 += this.freq * dt;
      this.phase2 += this.freq * 2 * dt;
      this.phase3 += this.freq * 3 * dt;
      if (this.phase1 > 1) this.phase1 -= 1;
      if (this.phase2 > 1) this.phase2 -= 1;
      if (this.phase3 > 1) this.phase3 -= 1;

      const chiff = tSec < 0.02 ? (Math.random() * 2 - 1) * (1 - tSec / 0.02) * 0.12 : 0;
      const rank =
        Math.sin(TWO_PI * this.phase1) * 0.56 +
        Math.sin(TWO_PI * this.phase2) * 0.28 +
        Math.sin(TWO_PI * this.phase3) * 0.14 +
        chiff;

      if (this.releasing) {
        this.env *= 1 - 1 / (0.09 * this.sr);
      } else {
        this.env += (1 - this.env) * (1 / (0.025 * this.sr));
      }
      if (this.releasing && this.env < 0.0006) {
        this.active = false;
        return 0;
      }
      return rank * this.env * this.vel * 0.36;
    }
  }

  if (typeof registerProcessor === "function" && typeof AudioWorkletProcessor !== "undefined") {
    registerProcessor(
      "classical-instrument",
      class extends AudioWorkletProcessor {
        constructor() {
          super();
          this.voices = Array.from({ length: MAX_VOICES }, () => new ClassicalVoice(sampleRate));
          this.queue = [];
          this.pedalDown = false;
          this.model = "harpsichord";
          this.port.onmessage = (e) => {
            const m = e.data || {};
            if (m.type === "allNotesOff") {
              this.queue.length = 0;
              this.pedalDown = false;
              for (let i = 0; i < this.voices.length; i++) this.voices[i].kill();
              return;
            }
            m.time = Number(m.time) || 0;
            let idx = this.queue.length;
            while (idx > 0 && this.queue[idx - 1].time > m.time) idx--;
            this.queue.splice(idx, 0, m);
          };
        }

        allocVoice() {
          for (let i = 0; i < this.voices.length; i++) {
            if (!this.voices[i].active) return this.voices[i];
          }
          // Steal oldest releasing voice first, else oldest active voice
          let best = this.voices[0];
          for (let i = 1; i < this.voices.length; i++) {
            const v = this.voices[i];
            if (v.releasing && !best.releasing) best = v;
            else if (v.releasing === best.releasing && v.age > best.age) best = v;
          }
          return best;
        }

        handle(m) {
          if (m.type === "instrument") {
            this.model = m.model || "harpsichord";
          } else if (m.type === "noteOn") {
            const v = this.allocVoice();
            v.noteOn(m.noteId, m.freq, m.vel, m.model || this.model);
          } else if (m.type === "noteOff") {
            for (let i = 0; i < this.voices.length; i++) {
              const v = this.voices[i];
              if (v.active && v.noteId === m.noteId && v.held) {
                v.noteOff(this.pedalDown);
              }
            }
          } else if (m.type === "pedal") {
            this.pedalDown = Boolean(m.down);
            if (!this.pedalDown) {
              for (let i = 0; i < this.voices.length; i++) this.voices[i].releaseSustain();
            }
          }
        }

        process(_inputs, outputs) {
          const outL = outputs[0] && outputs[0][0];
          if (!outL) return true;
          const outR = outputs[0][1];
          const n = outL.length;

          for (let i = 0; i < n; i++) {
            if (this.queue.length) {
              const t = currentTime + i / sampleRate;
              while (this.queue.length && this.queue[0].time <= t) {
                this.handle(this.queue.shift());
              }
            }
            let sum = 0;
            for (let v = 0; v < this.voices.length; v++) {
              if (this.voices[v].active) sum += this.voices[v].tick();
            }
            // Gentle soft saturation to prevent polyphonic clipping
            const y = Math.tanh(sum * 0.9);
            outL[i] = y;
            if (outR) outR[i] = y;
          }
          return true;
        }
      }
    );
  }
})();
