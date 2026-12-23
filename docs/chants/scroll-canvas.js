/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)
*/
// Raga Drone — Atmospheric Temple-Night Canvas Backdrop for Sacred Chants ("Enigmatic Scrolls")
(function (global) {
  "use strict";

  const ACCENTS = {
    vedic: { top: [26, 17, 9], mid: [44, 24, 10], glow: [232, 168, 66], smoke: [240, 210, 160] },
    "adi-shankaracharya": { top: [18, 16, 16], mid: [34, 26, 22], glow: [212, 196, 168], smoke: [224, 216, 204] },
    "puranic-devi": { top: [28, 11, 12], mid: [52, 18, 16], glow: [228, 92, 68], smoke: [242, 194, 178] },
    markandeya: { top: [26, 12, 11], mid: [48, 20, 14], glow: [234, 120, 62], smoke: [240, 200, 174] },
    sahasranamas: { top: [11, 14, 28], mid: [22, 28, 56], glow: [232, 188, 96], smoke: [204, 212, 240] },
  };

  function rgba(rgb, a) {
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  }

  function createScrollCanvas(canvas) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const reducedMotion = Boolean(
      global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    const MIN_FRAME_MS = 33; // ~30 fps serene cadence

    let w = global.innerWidth || 1280;
    let h = global.innerHeight || 720;
    let isActive = false;
    let rafId = null;
    let lastDrawNow = 0;
    let accent = ACCENTS.vedic;
    let voiceGlow = 0;

    // Floating lamplight dust motes
    const motes = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 59 + 17) % 100) / 100,
      y: ((i * 37 + 11) % 100) / 100,
      r: 0.8 + (i % 4) * 0.45,
      vy: 0.004 + (i % 5) * 0.0018,
      drift: 0.008 + (i % 3) * 0.004,
      phase: i * 1.13,
    }));

    // Soft incense smoke ribbons
    const wisps = Array.from({ length: 5 }, (_, i) => ({
      xBase: 0.14 + i * 0.18,
      phase: i * 1.4,
      amp: 28 + (i % 3) * 14,
      width: 44 + (i % 2) * 26,
    }));

    function resize() {
      w = Math.max(1, global.innerWidth || 1280);
      h = Math.max(1, global.innerHeight || 720);
      canvas.width = w;
      canvas.height = h;
      if (isActive && reducedMotion) renderFrame(0);
    }

    function drawMandala(t) {
      const cx = w * 0.5;
      const cy = h * 0.42;
      const baseR = Math.min(w, h) * 0.34;
      const breathe = reducedMotion ? 1 : 1 + Math.sin(t * 0.45) * 0.025;
      const r = baseR * breathe;

      ctx.save();
      ctx.translate(cx, cy);
      if (!reducedMotion) ctx.rotate(t * 0.015);
      ctx.strokeStyle = rgba(accent.glow, 0.065 + voiceGlow * 0.04);
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      // 8-petal lotus / yantra spokes
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();
    }

    function renderFrame(t) {
      // Deep temple-night radial gradient
      const bg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.34,
        Math.min(w, h) * 0.06,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.9
      );
      bg.addColorStop(0, rgba(accent.mid, 1));
      bg.addColorStop(0.55, rgba(accent.top, 1));
      bg.addColorStop(1, "rgba(7,5,6,1)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle warm lamplight halo behind scroll
      const halo = ctx.createRadialGradient(w * 0.5, h * 0.38, 10, w * 0.5, h * 0.38, Math.min(w, h) * 0.55);
      halo.addColorStop(0, rgba(accent.glow, 0.13 + voiceGlow * 0.07));
      halo.addColorStop(1, rgba(accent.glow, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      drawMandala(t);

      // Incense smoke wisps
      for (let i = 0; i < wisps.length; i++) {
        const wp = wisps[i];
        ctx.save();
        ctx.strokeStyle = rgba(accent.smoke, 0.028);
        ctx.lineWidth = wp.width;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let step = 0; step <= 8; step++) {
          const frac = step / 8;
          const y = h * (1.05 - frac * 1.1);
          const x = w * wp.xBase + Math.sin(t * 0.35 + wp.phase + frac * 3.2) * wp.amp;
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Floating lamplight dust motes
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const y = reducedMotion ? m.y * h : ((m.y - t * m.vy) % 1 + 1) % 1 * h;
        const x = (m.x + Math.sin(t * 0.4 + m.phase) * m.drift) * w;
        const alpha = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(t * 0.9 + m.phase));
        ctx.fillStyle = rgba(accent.glow, alpha);
        ctx.beginPath();
        ctx.arc(x, y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(now) {
      rafId = null;
      if (!isActive || document.hidden) return;
      if (lastDrawNow && now - lastDrawNow < MIN_FRAME_MS) {
        rafId = requestAnimationFrame(loop);
        return;
      }
      lastDrawNow = now;
      renderFrame(now / 1000);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(loop);
      }
    }

    function setActive(active) {
      isActive = Boolean(active);
      canvas.style.display = isActive ? "" : "none";
      if (!isActive) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        return;
      }
      resize();
      if (reducedMotion) {
        renderFrame(0);
      } else if (!document.hidden && rafId === null) {
        lastDrawNow = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    function setAccent(groupId) {
      accent = ACCENTS[groupId] || ACCENTS.vedic;
      if (isActive && reducedMotion) renderFrame(0);
    }

    function setVoiceEnergy(level) {
      voiceGlow = Math.max(0, Math.min(1, Number(level) || 0));
    }

    global.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (isActive && !reducedMotion && rafId === null) {
        lastDrawNow = 0;
        rafId = requestAnimationFrame(loop);
      }
    });

    resize();
    canvas.style.display = "none";

    return { setActive, setAccent, setVoiceEnergy };
  }

  global.RagaScrollCanvas = { create: createScrollCanvas };
})(typeof window !== "undefined" ? window : globalThis);
