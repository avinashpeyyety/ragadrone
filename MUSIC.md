# Raga Drone — Classical Musicology, Synthesis & Living Tapestry Design

This document explains how **Raga Drone** implements canonical Hindustani and Carnatic raga synthesis, 8-Prahar *Samay* automation, tactile concert instrument controls, and a fluid Ragamala silk tapestry in the browser.

**Live app:** https://avinashpeyyety.github.io/ragadrone/

---

## 1. Core Classical Architecture

Raga Drone is built around **automatic time-of-day immersion** paired with **strictly canonical classical grammar** (zero fusion or experimental ragas):

1. **8-Prahar `Samay Chakra` Time-of-Day Engine:** Reads the listener's local hour (`00:00–23:59`) into eight 3-hour traditional watches (*Brahma Muhurta*, *Pratah*, *Purvahna*, *Madhyahna*, *Aparahna*, *Sandhiprakash*, *Ratri*, *Nishitha*), automatically selecting the befitting canonical raga, tempo, taal, and visual Ragamala atmosphere — and rolling over smoothly at Prahar boundaries unless the user initiates ad-hoc synthesis.
2. **Fluid Ragamala Silk & Zari Tapestry (`tapestry.js`):** A 60 fps full-viewport Canvas 2D woven Banarasi brocade backdrop whose color dye, celestial horizon motif, lotus petal *Jati* symmetry (`Audav`/`Shadav`/`Sampurna`), *meend* silk filaments, and swara ripples respond continuously to both the time of day and every synthesized note, pluck, and beat.
3. **Sculpted Concert Sitar–Tanpura & Tabla Console (`index.html`, `styles.css`, `app.js`):**
   - **4 `Khunti` Rotary Tuning Pegs:** *Sa Root* (`C`–`B`, Safed/Kali), *Laya Tempo* (`48–180 BPM`), *Alap Density* (`1 Drone Only` → `5 Expressive Gat`), and *Naad Voice* (`Sitar / Veena`, `Bansuri Flute`, `Esraj Bowed`, `Harmonium`).
   - **12 Brass `Parda` Frets:** Show active swaras, *Vadi* (vermilion gem), and *Samvadi* (pearl); click any fret to pluck/bow that swara ad-hoc.
   - **8-Prahar `Samay Chakra` Collar + `Tabli` Rosette:** Audition any Prahar directly around the *Tumba* bowl, or return to `SAMAY AUTO` with one click.
   - **3 Brass Draw-Stop Mixers & Companion `Tabla` Pair (`Bayan` & `Dayan`):** Individual bus toggles/levels, dynamic `Baithak` tabla ornamentation (`Rela`, `Chakkardar`, `Teka`, `Mukhra`, `Tihai`, `Phrases`, `Bol Tint`, `Khali Space`), 9 canonical *Taals/Talas*, and a *Dayan* tuned dynamically to the active tonic **Sa**.

---

## 2. Canonical Catalog (`ragas.js`) — Strictly Hindustani (21) & Carnatic (10)

Every raga in `RAGA_CATALOG` belongs strictly to accepted classical Hindustani or Carnatic canons (zero fusion or experimental scales):

- **Hindustani (21):** *Lalit*, *Sohni*, *Bhairav*, *Ahir Bhairav*, *Alhaiya Bilawal*, *Miyan ki Todi*, *Jaunpuri*, *Deshkar*, *Bhimpalasi*, *Brindavani Sarang*, *Multani*, *Patdeep*, *Yaman*, *Marwa*, *Bhupali*, *Darbari Kanada*, *Bageshri*, *Desh*, *Kafi*, *Malkauns*, *Bhairavi*.
- **Carnatic (10):** *Bhupalam*, *Mayamalavagowla*, *Shankarabharanam*, *Kharaharapriya*, *Madhyamavati*, *Kalyani*, *Hamsadhwani*, *Mohanam*, *Kambhoji*, *Hindolam*.

---

## 3. 22-Shruti Just Intonation & Authentic Per-Raga Drone

### 3.1 Just-Intonation Tuning (`JUST_CENTS` + per-raga `shruti`)
Every swara is calculated in exact Hz relative to the active tonic **Sa**:

```
freq = 440 * 2 ^ ((rootMidi + semitone - 69 + cents / 100) / 12)
```

Base Just-Intonation intervals align cleanly with the Tanpura overtone series (`P = +2.0¢`, `G = -13.7¢`, `m = -2.0¢`, `R = +3.9¢`, etc.), with idiomatic microtonal inflections layered per raga (such as *atikomal* `g`/`d` in *Darbari Kanada* and *Todi*, open `M♯` in *Yaman*, and komal `r`/`d` in *Bhairav*).

### 3.2 Cyclic 4-String Miraj Tanpura (`Pa` / `Ma` / `Ni`)
Rather than a static `Sa–Pa` chord everywhere, each raga declares its canonical `droneString`:
- **Pancham (`P`, +7):** Standard ragas where Pancham is present.
- **Madhyam (`m`, +5):** *Lalit*, *Bageshri*, *Malkauns*, *Hindolam* (where `Pa` is omitted).
- **Nishad (`N`, +11):** *Marwa*, *Sohni* (where both `Pa` and `m` are omitted).

The cyclic synth plucks `[droneString → Sa' → Sa' → Sa]` across an acoustic *jawari* resonant filter over a soft low-register tonic bed.

---

## 4. Phrasing (*Arohana*, *Avarohana*, *Pakad*, *Meend*, *Andolan*)

- **Melodic Phrase Generator:** Instead of memoryless random notes, each phrase draws from the raga's canonical *Pakad/Sanchara* motifs and *Arohana* / *Avarohana* contour segments, resting longer on **Nyasa** swaras (`Sa`, *Vadi*, *Samvadi*).
- **Portamento *Meend* & *Andolan*:** Monophonic voice synthesis slides smoothly across stepwise intervals (`portamento`) and modulates a gentle `1.8 Hz` pitch oscillation (*andolan*) on designated delicate swaras such as `g` and `d` in *Darbari* or *Malkauns*.

---

## 5. Canonical Taal & Tuned Tabla / Mridangam (`TAALS`)

- **9 Cycles:** Hindustani *Teentaal (16)*, *Ektaal (12)*, *Jhaptal (10)*, *Rupak (7)*, *Dadra (6)*, *Keherwa (8)*, *Deepchandi (14)*, plus Carnatic *Adi Tala (8)* and *Rupaka Tala (6)*.
- **Sa-Tuned Dayan & Expressive Bayan:** Both drums harmonize dynamically with the chosen **Sa** root (`noteFreq(0, +12)` for Dayan treble, low tonic fundamental for Bayan bass), synchronized sample-accurately to the visual *Bayan/Dayan* drum heads via `Tone.Draw.schedule()`.

---

## 6. Browser Audio Policy & Local/Pages Architecture

- **Automatic Time-of-Day Start:** Resolves local time immediately on load and starts synthesis + visual tapestry; if the browser suspends Web Audio prior to a user gesture, any tap or keypress anywhere smoothly awakens audio cleanly without cutting or glitching.
- **Files & Deployment:** Root files (`index.html`, `styles.css`, `ragas.js`, `tapestry.js`, `app.js`, `MUSIC.md`) mirror identically into `docs/` via `.github/workflows/deploy-pages.yml` on push to `main`.

---

## 7. Fidelity Revision (Nov 2026)

- **Just-Intonation fix:** komal `r`/`g`/`d` now sit at their intended 16:15 / 6:5 / 8:5 (111.7¢ / 315.6¢ / 813.7¢); ati-komal shades live only in per-raga `shruti` overrides (Darbari, Todi, Multani, Marwa).
- **Raga grammar:** per-raga `nyas`, `durbal` and `alpa` swaras (Marwa's weak Sa, Deshkar's weak Re & uttarang focus, Multani's sparing r/d); vakra fixes for Darbari (`S' d n P`) and Alhaiya Bilawal (`G R G P`, `G m R S`); Bhairavi moved to morning.
- **Andolan & meend:** slow (0.5–0.7 Hz) asymmetric andolan that swings below the swara (Darbari deepest); true legato meend on Bansuri/Esraj and post-pluck meend on Sitar; Harmonium is fixed-pitch (12-TET, no meend/andolan).
- **Taal thekas:** corrected Teentaal (matras 9/13), Ektaal (`Dhin Dhin | DhaGe TiRaKiTa | Tu Na | Kat Ta | DhaGe TiRaKiTa | Dhin Na`), Deepchandi (3+4+3+4) and khali placement for Dadra, Keherwa, Rupak; ringing *Tin/Tun*, damped *Ti/Ki*, closed bayan *Kat*.
- **Pure Physical-Model Instruments (`physical-models.js` AudioWorklet):**
  - **Tanpura:** 4 independent Karplus–Strong strings with displacement-dependent *jawari* bridge shimmer ringing 6–9 s with organic timing/velocity nuance (synthetic sawtooth pad silenced).
  - **Sitar + Tarab:** Karplus–Strong jawari pluck + 11–13 sympathetic *tarab* resonator strings dynamically tuned to the active raga's Just-Intonation notes.
  - **Esraj:** Stick-slip Helmholtz bowed string waveguide + goat-skin resonator body formants + sympathetic tarab.
  - **Bansuri:** Open bamboo air-column waveguide with embouchure breath turbulence, soft attack puff, and blooming vibrato on sustained notes.
  - **Harmonium:** 3-bank band-limited free-reed model (unison, +4¢ beating bank, octave) with wooden chamber formants and bellows breathing (fixed-pitch 12-TET).
  - **Modal Tabla & Mridangam:** C.V. Raman harmonic 1:2:3:4:5 *dayan* modes, palm-glide *ghissa* *bayan*, and dedicated Carnatic *valanthalai* / *thoppi* mridangam modes for *Adi* and *Rupaka* talas.
  - **Baithak Room & Grammar Graph:** Synthesized 1.15 s stereo wooden-room convolution reverb (tighter send on drums) + per-raga directed chalan transition graph with Alap register arc.
