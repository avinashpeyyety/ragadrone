/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)
*/
// Raga Drone — Shared AudioContext, Per-Tab Output Buses & Worklet Registry
(function (global) {
  "use strict";

  let sharedLimiter = null;
  const tabBuses = new Map();
  const workletPromises = new Map();
  const playingTabs = new Set();
  let activeTabId = "raga";
  let unlockPromise = null;

  function hasTone() {
    return typeof global.Tone !== "undefined";
  }

  function getContext() {
    return hasTone() && global.Tone.context ? global.Tone.context : null;
  }

  function getRawContext() {
    const ctx = getContext();
    return ctx && ctx.rawContext ? ctx.rawContext : null;
  }

  async function ensureContext() {
    if (!hasTone()) return false;
    const ctx = getContext();
    if (ctx && ctx.state === "running") return true;
    if (unlockPromise) return unlockPromise;

    unlockPromise = (async () => {
      try {
        const startP = global.Tone.start();
        const raw = getRawContext();
        if (raw && raw.state !== "running") {
          raw.resume().catch(() => {});
        }
        await Promise.race([startP, new Promise((r) => setTimeout(r, 1200))]);
      } catch {
        // Ignore autoplay rejection until next user gesture
      }
      const c = getContext();
      return Boolean(c && c.state === "running");
    })();

    try {
      return await unlockPromise;
    } finally {
      unlockPromise = null;
    }
  }

  function ensureLimiter() {
    if (!hasTone()) return null;
    if (!sharedLimiter) {
      sharedLimiter = new global.Tone.Limiter(-2.5).toDestination();
    }
    return sharedLimiter;
  }

  function getBus(tabId) {
    if (!hasTone()) return null;
    const key = String(tabId || "raga");
    if (!tabBuses.has(key)) {
      const limiter = ensureLimiter();
      const gain = new global.Tone.Gain(1).connect(limiter);
      tabBuses.set(key, gain);
    }
    return tabBuses.get(key);
  }

  function rampBus(tabId, target, durationSec = 0.2) {
    if (!hasTone()) return;
    const bus = tabBuses.get(String(tabId || "raga"));
    if (!bus || !bus.gain) return;
    const param = bus.gain;
    const now = global.Tone.now();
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

  async function ensureWorklet(url) {
    const ctx = getContext();
    if (!ctx || typeof ctx.addAudioWorkletModule !== "function") {
      return false;
    }
    if (!workletPromises.has(url)) {
      const p = ctx
        .addAudioWorkletModule(url)
        .then(() => true)
        .catch((err) => {
          workletPromises.delete(url);
          throw err;
        });
      workletPromises.set(url, p);
    }
    return workletPromises.get(url);
  }

  function setTabPlaying(tabId, isPlaying) {
    const key = String(tabId || "raga");
    if (isPlaying) playingTabs.add(key);
    else playingTabs.delete(key);
  }

  function isAnyOtherTabPlaying(excludeTabId) {
    const excl = String(excludeTabId || "");
    for (const id of playingTabs) {
      if (id !== excl) return true;
    }
    return false;
  }

  function isAnyTabPlaying() {
    return playingTabs.size > 0;
  }

  function setActiveTab(tabId) {
    activeTabId = String(tabId || "raga");
  }

  function getActiveTab() {
    return activeTabId;
  }

  global.RagaAudioBus = {
    ensureContext,
    getContext,
    getRawContext,
    ensureLimiter,
    getBus,
    rampBus,
    ensureWorklet,
    setTabPlaying,
    isAnyOtherTabPlaying,
    isAnyTabPlaying,
    setActiveTab,
    getActiveTab,
  };
})(typeof window !== "undefined" ? window : globalThis);
