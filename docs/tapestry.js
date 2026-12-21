// Raga Drone — Fluid Audio-Reactive Ragamala Silk & Zari Tapestry Engine (Canvas 2D)
(function (global) {
  "use strict";

  const PALETTE_KEYS = ["bgDeep", "bgMid", "bgHorizon", "silkA", "silkB", "zari", "glow"];

  function hexToRgb(hex) {
    const clean = (hex || "#000000").replace("#", "");
    const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgba(rgb, a) {
    return `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  }

  function lerpRgb(cur, dst, t) {
    return [
      cur[0] + (dst[0] - cur[0]) * t,
      cur[1] + (dst[1] - cur[1]) * t,
      cur[2] + (dst[2] - cur[2]) * t,
    ];
  }

  function makeSilkPattern() {
    const off = document.createElement("canvas");
    off.width = 96;
    off.height = 96;
    const g = off.getContext("2d");
    g.clearRect(0, 0, 96, 96);
    // Crisp micro warp & weft weave texture
    for (let y = 0; y < 96; y += 3) {
      g.fillStyle = y % 6 === 0 ? "rgba(255,244,214,0.045)" : "rgba(0,0,0,0.06)";
      g.fillRect(0, y, 96, 1);
    }
    for (let x = 0; x < 96; x += 3) {
      g.fillStyle = x % 9 === 0 ? "rgba(235,190,105,0.032)" : "rgba(255,255,255,0.02)";
      g.fillRect(x, 0, 1, 96);
    }
    return off;
  }

  function createTapestry(canvas) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const silkTile = makeSilkPattern();
    let staticOverlay = null;
    const reducedMotion = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = window.innerWidth;
    let h = window.innerHeight;
    // Soft woven silk backdrop renders smoothly at 1x CSS resolution (4x fewer pixels on Retina)
    const dpr = 1;
    const MIN_FRAME_MS = 33; // ~30 fps serene tapestry cadence

    // Subtle floating dust motes / nakshatra sparks on the tapestry
    const sparks = Array.from({ length: 30 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 37) % 100) / 100,
      r: 0.7 + (i % 4) * 0.45,
      speed: 0.008 + (i % 5) * 0.003,
      phase: i * 1.37,
    }));

    const ripples = [];
    const filaments = [];
    const beats = [];
    let ribbonXs = [];
    let ribbonYs = [];

    const state = {
      celestial: "night-arch",
      swaraCount: 7,
      notes: [0, 2, 4, 6, 7, 9, 11],
      noteSet: new Set([0, 2, 4, 6, 7, 9, 11]),
      vadi: 4,
      samvadi: 11,
      activeSwara: 0,
      bpm: 80,
      playing: true,
      melodyEnergy: 0.15,
      droneEnergy: 0.25,
      beatEnergy: 0,
      pluckIndex: -1,
      pluckTimer: 0,
      focalX: 0.34,
      focalY: 0.56,
      curPal: {},
      dstPal: {},
    };

    const defaultPal = {
      bgDeep: "#090c1c",
      bgMid: "#161d40",
      bgHorizon: "#3c4b8c",
      silkA: "#5868b8",
      silkB: "#252f66",
      zari: "#f0c264",
      glow: "#9cb5ff",
    };
    PALETTE_KEYS.forEach((k) => {
      state.curPal[k] = hexToRgb(defaultPal[k]);
      state.dstPal[k] = hexToRgb(defaultPal[k]);
    });

    function buildStaticOverlay() {
      const off = document.createElement("canvas");
      off.width = Math.max(1, w);
      off.height = Math.max(1, h);
      const g = off.getContext("2d");
      const pat = g.createPattern(silkTile, "repeat");
      if (pat) {
        g.fillStyle = pat;
        g.fillRect(0, 0, w, h);
      }
      const vig = g.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.38, w * 0.5, h * 0.5, Math.max(w, h) * 0.82);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(4,4,10,0.48)");
      g.fillStyle = vig;
      g.fillRect(0, 0, w, h);
      staticOverlay = off;
    }

    function resize() {
      w = Math.max(1, window.innerWidth);
      h = Math.max(1, window.innerHeight);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStaticOverlay();
    }
    resize();
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 120);
    });

    function setRaga(raga, prahar) {
      if (!raga) return;
      if (prahar && prahar.celestial) state.celestial = prahar.celestial;
      state.notes = Array.isArray(raga.notes) ? raga.notes : state.notes;
      state.noteSet = new Set(state.notes);
      state.swaraCount = Math.max(5, Math.min(8, state.notes.length));
      state.vadi = typeof raga.vadi === "number" ? raga.vadi : 4;
      state.samvadi = typeof raga.samvadi === "number" ? raga.samvadi : 0;
      const pal = raga.palette || defaultPal;
      PALETTE_KEYS.forEach((k) => {
        if (pal[k]) state.dstPal[k] = hexToRgb(pal[k]);
      });
    }

    function setPlaybackState({ playing, bpm }) {
      if (typeof playing === "boolean") state.playing = playing;
      if (typeof bpm === "number" && Number.isFinite(bpm)) state.bpm = bpm;
    }

    function setFocalNormalized(nx, ny) {
      if (Number.isFinite(nx) && Number.isFinite(ny)) {
        state.focalX = nx;
        state.focalY = ny;
      }
    }

    function swaraAngle(semitone) {
      const m = ((semitone % 12) + 12) % 12;
      return -Math.PI / 2 + (m / 12) * Math.PI * 2;
    }

    function triggerSwara(semitone, isVadi, isSamvadi, prevSemitone, intensity = 0.8) {
      const mod = ((semitone % 12) + 12) % 12;
      state.activeSwara = mod;
      state.melodyEnergy = Math.min(1, state.melodyEnergy + 0.35 + intensity * 0.25);

      const cx = w * state.focalX;
      const cy = h * state.focalY;
      const baseR = Math.min(w, h) * 0.23;
      const ang = swaraAngle(mod);
      const x = cx + Math.cos(ang) * baseR;
      const y = cy + Math.sin(ang) * baseR;

      ripples.push({
        x,
        y,
        r: 4,
        maxR: isVadi ? 140 : isSamvadi ? 115 : 88,
        alpha: isVadi ? 0.92 : isSamvadi ? 0.78 : 0.62,
        isVadi: Boolean(isVadi),
        isSamvadi: Boolean(isSamvadi),
      });

      if (typeof prevSemitone === "number" && ((prevSemitone % 12 + 12) % 12) !== mod) {
        const pAng = swaraAngle(prevSemitone);
        filaments.push({
          x1: cx + Math.cos(pAng) * baseR,
          y1: cy + Math.sin(pAng) * baseR,
          x2: x,
          y2: y,
          cx: cx + Math.cos((pAng + ang) * 0.5) * (baseR * 0.48),
          cy: cy + Math.sin((pAng + ang) * 0.5) * (baseR * 0.48),
          alpha: 0.75,
        });
      }
      if (ripples.length > 28) ripples.shift();
      if (filaments.length > 14) filaments.shift();
    }

    function triggerBeat(isSam, isKhali, accent = 0.75) {
      state.beatEnergy = Math.min(1, state.beatEnergy + (isSam ? 0.65 : isKhali ? 0.25 : 0.35));
      beats.push({
        r: Math.min(w, h) * 0.08,
        maxR: Math.min(w, h) * (isSam ? 0.62 : 0.44),
        alpha: (isSam ? 0.52 : isKhali ? 0.28 : 0.32) * accent,
        isSam: Boolean(isSam),
        isKhali: Boolean(isKhali),
      });
      if (beats.length > 12) beats.shift();
    }

    function triggerDronePluck(strIdx) {
      state.droneEnergy = Math.min(1, state.droneEnergy + 0.28);
      state.pluckIndex = strIdx % 4;
      state.pluckTimer = 1.0;
    }

    function drawCelestial(t, cx, cy, pal) {
      const mode = state.celestial;
      ctx.save();
      if (mode === "crescent-dawn" || mode === "midnight-moon") {
        const mx = w * 0.78;
        const my = h * 0.19;
        const mr = Math.min(w, h) * 0.055;
        const halo = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 4.5);
        halo.addColorStop(0, rgba(pal.zari, mode === "midnight-moon" ? 0.24 : 0.18));
        halo.addColorStop(0.45, rgba(pal.glow, 0.08));
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 4.5, 0, Math.PI * 2);
        ctx.fill();

        if (mode === "crescent-dawn") {
          ctx.fillStyle = rgba(pal.zari, 0.34);
          ctx.beginPath();
          ctx.arc(mx, my, mr * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = rgba(pal.bgDeep, 0.96);
          ctx.beginPath();
          ctx.arc(mx + mr * 0.28, my - mr * 0.16, mr * 0.66, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = rgba(pal.glow, 0.18);
          ctx.beginPath();
          ctx.arc(mx, my, mr * 0.66, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === "sunrise" || mode === "amber-west") {
        const sx = mode === "sunrise" ? w * 0.74 : w * 0.8;
        const sy = mode === "sunrise" ? h * 0.78 : h * 0.28;
        const sr = Math.min(w, h) * 0.42;
        const sunGrad = ctx.createRadialGradient(sx, sy, 8, sx, sy, sr);
        sunGrad.addColorStop(0, rgba(pal.glow, 0.34));
        sunGrad.addColorStop(0.35, rgba(pal.bgHorizon, 0.22));
        sunGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (mode === "morning-sun" || mode === "zenith") {
        const sx = w * 0.56;
        const sy = mode === "zenith" ? h * 0.08 : h * 0.18;
        const sr = Math.min(w, h) * 0.55;
        const g = ctx.createRadialGradient(sx, sy, 12, sx, sy, sr);
        g.addColorStop(0, rgba(pal.zari, 0.22));
        g.addColorStop(0.5, rgba(pal.silkA, 0.09));
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else {
        // twilight / night-arch: Mughal / Ragamala carved cusp horizon band
        const archW = Math.min(w * 0.88, 920);
        const ax = cx;
        const ay = h * 0.06;
        ctx.strokeStyle = rgba(pal.zari, 0.12 + 0.04 * Math.sin(t * 0.6));
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ax - archW * 0.46, h);
        ctx.quadraticCurveTo(ax - archW * 0.38, ay + h * 0.12, ax, ay);
        ctx.quadraticCurveTo(ax + archW * 0.38, ay + h * 0.12, ax + archW * 0.46, h);
        ctx.stroke();
      }

      // Soft starlight / silk zari dust across deep night & twilight skies
      for (const s of sparks) {
        const twinkle = 0.22 + 0.28 * Math.sin(t * 1.4 + s.phase);
        const sx = ((s.x + t * s.speed * (reducedMotion ? 0.1 : 0.4)) % 1) * w;
        const sy = s.y * h * 0.78;
        ctx.fillStyle = rgba(pal.zari, twinkle * (mode === "zenith" ? 0.35 : 0.75));
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawRibbons(t, pal) {
      const flowSpeed = (reducedMotion ? 0.12 : 0.38) * (0.65 + (state.bpm / 140) * 0.65) * (state.playing ? 1 : 0.35);
      const ampScale = 1 + state.melodyEnergy * 0.45 + state.droneEnergy * 0.3;
      const step = 36;
      const bandDepth = Math.min(h * 0.24, 190);

      ctx.save();
      const ribbonCount = 4;
      for (let i = 0; i < ribbonCount; i++) {
        const yBase = h * (0.18 + i * 0.19);
        const amp = (20 + i * 8) * ampScale;
        const freq = 0.0022 + i * 0.00055;
        const phase = t * flowSpeed * (i % 2 === 0 ? 1 : -0.78) + i * 1.25;
        const color = i % 2 === 0 ? pal.silkA : pal.silkB;

        // Compute crest points once and reuse for both bounded silk band fill and zari selvedge stroke
        let count = 0;
        for (let x = 0; x <= w + step; x += step) {
          const cx = x > w ? w : x;
          ribbonXs[count] = cx;
          ribbonYs[count] =
            yBase +
            Math.sin(cx * freq + phase) * amp +
            Math.cos(cx * freq * 0.55 - phase * 0.7) * (amp * 0.42);
          count++;
          if (cx === w) break;
        }

        const g = ctx.createLinearGradient(0, yBase - amp, 0, yBase + bandDepth);
        g.addColorStop(0, rgba(color, 0.15 + state.droneEnergy * 0.07));
        g.addColorStop(0.55, rgba(i % 2 === 0 ? pal.glow : color, 0.065));
        g.addColorStop(1, "rgba(0,0,0,0)");

        ctx.beginPath();
        ctx.moveTo(ribbonXs[0], ribbonYs[0]);
        for (let k = 1; k < count; k++) {
          ctx.lineTo(ribbonXs[k], ribbonYs[k]);
        }
        for (let k = count - 1; k >= 0; k--) {
          ctx.lineTo(ribbonXs[k], ribbonYs[k] + bandDepth);
        }
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();

        // Fine zari selvedge crest along each silk fold
        ctx.beginPath();
        ctx.moveTo(ribbonXs[0], ribbonYs[0]);
        for (let k = 1; k < count; k++) {
          ctx.lineTo(ribbonXs[k], ribbonYs[k]);
        }
        ctx.strokeStyle = rgba(pal.zari, 0.095 + (i === 1 ? state.melodyEnergy * 0.14 : 0));
        ctx.lineWidth = i === 1 ? 1.3 : 0.85;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawLotusMandala(t, pal) {
      const cx = w * state.focalX;
      const cy = h * state.focalY;
      const baseR = Math.min(w, h) * 0.23;
      const petals = state.swaraCount * 2;
      const rot = reducedMotion ? 0 : t * (state.playing ? 0.045 : 0.015);

      ctx.save();
      ctx.translate(cx, cy);

      // Soft warm glow behind instrument Tumba
      const glowR = baseR * (1.55 + state.droneEnergy * 0.25 + state.beatEnergy * 0.15);
      const rad = ctx.createRadialGradient(0, 0, baseR * 0.15, 0, 0, glowR);
      rad.addColorStop(0, rgba(pal.zari, 0.18 + state.droneEnergy * 0.12));
      rad.addColorStop(0.55, rgba(pal.silkA, 0.14));
      rad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Rotating lotus zari petals shaped to raga jati (incremental rotation avoids per-petal save/restore)
      ctx.save();
      ctx.rotate(rot);
      const petalStep = (Math.PI * 2) / petals;
      const pWid = baseR * (0.24 * (12 / petals));
      const fillEven = rgba(pal.silkA, 0.065);
      const fillOdd = rgba(pal.zari, 0.045);
      ctx.strokeStyle = rgba(pal.zari, 0.16);
      ctx.lineWidth = 0.8;
      for (let i = 0; i < petals; i++) {
        ctx.beginPath();
        const pLen = baseR * (1.18 + 0.05 * Math.sin(t * 1.1 + i));
        ctx.moveTo(baseR * 0.38, 0);
        ctx.quadraticCurveTo(baseR * 0.82, -pWid, pLen, 0);
        ctx.quadraticCurveTo(baseR * 0.82, pWid, baseR * 0.38, 0);
        ctx.fillStyle = i % 2 === 0 ? fillEven : fillOdd;
        ctx.fill();
        ctx.stroke();
        ctx.rotate(petalStep);
      }
      ctx.restore();

      // Concentric zari rings
      ctx.strokeStyle = rgba(pal.zari, 0.22);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, baseR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rgba(pal.glow, 0.12);
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 1.28, 0, Math.PI * 2);
      ctx.stroke();

      // 12 Swara station jewels on the mandala perimeter (cached noteSet)
      const noteSet = state.noteSet;
      for (let st = 0; st < 12; st++) {
        const ang = swaraAngle(st);
        const sx = Math.cos(ang) * baseR;
        const sy = Math.sin(ang) * baseR;
        const inRaga = noteSet.has(st);
        const isCur = state.activeSwara === st;
        const isVadi = st === state.vadi;
        if (!inRaga) {
          ctx.fillStyle = rgba(pal.glow, 0.1);
          ctx.beginPath();
          ctx.arc(sx, sy, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = rgba(isVadi ? pal.glow : pal.zari, isCur ? 0.95 : 0.45);
          ctx.beginPath();
          ctx.arc(sx, sy, isCur ? 6 : isVadi ? 4.2 : 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    function drawWarpStrings(pal) {
      // Subtle 4 Tanpura warp shimmering lines behind center stage
      const cx = w * state.focalX;
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const x = cx + (i - 1.5) * 14;
        const isPlucked = i === state.pluckIndex && state.pluckTimer > 0.02;
        ctx.strokeStyle = rgba(pal.zari, isPlucked ? 0.18 * state.pluckTimer : 0.045);
        ctx.lineWidth = isPlucked ? 1.5 : 0.7;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawEvents(dt, pal) {
      // Expanding swara ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * (rp.isVadi ? 68 : 54);
        rp.alpha *= Math.exp(-dt * 1.45);
        if (rp.alpha < 0.02 || rp.r > rp.maxR) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = rgba(rp.isVadi ? pal.glow : pal.zari, rp.alpha);
        ctx.lineWidth = rp.isVadi ? 2.1 : 1.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Curved silk meend glide filaments between swaras
      for (let i = filaments.length - 1; i >= 0; i--) {
        const f = filaments[i];
        f.alpha *= Math.exp(-dt * 0.9);
        if (f.alpha < 0.02) {
          filaments.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = rgba(pal.zari, f.alpha * 0.65);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(f.x1, f.y1);
        ctx.quadraticCurveTo(f.cx, f.cy, f.x2, f.y2);
        ctx.stroke();
      }

      // Sam & Khali tala horizon rings
      const cx = w * state.focalX;
      const cy = h * state.focalY;
      for (let i = beats.length - 1; i >= 0; i--) {
        const b = beats[i];
        b.r += dt * (b.isSam ? 210 : 160);
        b.alpha *= Math.exp(-dt * 2.1);
        if (b.alpha < 0.015 || b.r > b.maxR) {
          beats.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = rgba(b.isKhali ? pal.glow : pal.zari, b.alpha);
        ctx.lineWidth = b.isSam ? 2.2 : 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, b.r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    let rafId = null;
    let lastDrawNow = 0;
    let isActive = true;
    function frame(now) {
      rafId = null;
      if (document.hidden || !isActive) return;
      if (lastDrawNow && now - lastDrawNow < MIN_FRAME_MS) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      const dt = lastDrawNow ? Math.min(0.1, Math.max(0.001, (now - lastDrawNow) / 1000)) : 0.033;
      lastDrawNow = now;
      const t = now / 1000;

      // Smooth crossfade toward target Ragamala palette
      const lerpRate = 1 - Math.exp(-dt * 1.45);
      PALETTE_KEYS.forEach((k) => {
        state.curPal[k] = lerpRgb(state.curPal[k], state.dstPal[k], lerpRate);
      });
      state.melodyEnergy *= Math.exp(-dt * 1.8);
      state.droneEnergy = Math.max(0.16, state.droneEnergy * Math.exp(-dt * 0.85));
      state.beatEnergy *= Math.exp(-dt * 3.0);
      state.pluckTimer = Math.max(0, state.pluckTimer - dt * 1.2);

      const pal = state.curPal;

      // Rich silk ground gradient
      const bgGrad = ctx.createRadialGradient(
        w * state.focalX,
        h * (state.focalY * 0.85),
        Math.min(w, h) * 0.08,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.92
      );
      bgGrad.addColorStop(0, rgba(pal.bgHorizon, 1));
      bgGrad.addColorStop(0.42, rgba(pal.bgMid, 1));
      bgGrad.addColorStop(1, rgba(pal.bgDeep, 1));
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      drawCelestial(t, w * state.focalX, h * state.focalY, pal);
      drawRibbons(t, pal);
      drawWarpStrings(pal);
      drawLotusMandala(t, pal);
      drawEvents(dt, pal);

      // Pre-baked Banarasi silk weave grain + vignette frame (single composite pass)
      if (staticOverlay) {
        ctx.drawImage(staticOverlay, 0, 0, w, h);
      }

      rafId = requestAnimationFrame(frame);
    }

    function setActive(active) {
      isActive = Boolean(active);
      if (!isActive) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!document.hidden && rafId === null) {
        lastDrawNow = 0;
        rafId = requestAnimationFrame(frame);
      }
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (isActive) {
        lastDrawNow = 0;
        if (rafId === null) rafId = requestAnimationFrame(frame);
      }
    });

    if (!document.hidden && isActive) {
      rafId = requestAnimationFrame(frame);
    }

    return {
      setRaga,
      setPlaybackState,
      setFocalNormalized,
      setActive,
      triggerSwara,
      triggerBeat,
      triggerDronePluck,
    };
  }

  global.RagaTapestry = { create: createTapestry };
})(typeof window !== "undefined" ? window : globalThis);
