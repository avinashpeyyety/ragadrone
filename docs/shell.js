/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)
*/
// Raga Drone — Tabbed Sub-Application Shell (#raga | #classical | #chants)
(function (global) {
  "use strict";

  const STORAGE_KEY = "ragadrone-shell-v1";
  const FADE_MS = 200;

  const TABS = [
    {
      id: "raga",
      label: "Raga Drone",
      panelId: "panel-raga",
      tabId: "tab-raga",
      css: null,
      scripts: [],
    },
    {
      id: "classical",
      label: "Western Classical",
      panelId: "panel-classical",
      tabId: "tab-classical",
      css: "classical/classical.css",
      scripts: ["classical/repertoire.js", "classical/classical.js"],
      placeholder: {
        kicker: "SUB-APPLICATION · PHASE 5",
        title: "Western Classical Synthesizer",
        desc: "Pure browser-synthesized Bach & Mozart repertoire rendered via AudioWorklet physical models (Harpsichord, Fortepiano, Strings, Flute) with a dedicated lookahead scheduler.",
      },
    },
    {
      id: "chants",
      label: "Sacred Chants",
      panelId: "panel-chants",
      tabId: "tab-chants",
      css: "chants/scrolls.css",
      scripts: ["chants/repertoire.js", "chants/scroll-canvas.js", "chants/chants.js"],
      placeholder: {
        kicker: "SUB-APPLICATION · PHASES 2–4",
        title: "Sacred Chants & Sahasranamas",
        desc: "Vedic, Puranic, Adi Shankaracharya, Markandeya, Vishnu Sahasranama, and Lalitha Sahasranama in an illuminated Enigmatic Scrolls reader with offline Orion voice recitation.",
      },
    },
  ];

  const TAB_MAP = new Map(TABS.map((t) => [t.id, t]));
  const controllers = new Map();
  const loadedTabs = new Set(["raga"]);
  const loadingTabs = new Map();
  const wasPlayingOnLeave = new Map();

  let currentTabId = null;
  let currentDeepLink = null;
  let switchToken = 0;

  function loadStorage() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { lastTab: "raga", resumeOnReturn: false, tabs: {} };
      const parsed = JSON.parse(raw);
      return {
        lastTab: TAB_MAP.has(parsed.lastTab) ? parsed.lastTab : "raga",
        resumeOnReturn: Boolean(parsed.resumeOnReturn),
        tabs: parsed.tabs && typeof parsed.tabs === "object" ? parsed.tabs : {},
      };
    } catch {
      return { lastTab: "raga", resumeOnReturn: false, tabs: {} };
    }
  }

  let persisted = loadStorage();

  function saveStorage() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  function parseHash(rawHash) {
    const clean = String(rawHash || "").replace(/^#\/?/, "").trim();
    if (!clean) return { tabId: null, deepLink: null };
    const slash = clean.indexOf("/");
    const head = (slash === -1 ? clean : clean.slice(0, slash)).toLowerCase();
    const rest = slash === -1 ? null : decodeURIComponent(clean.slice(slash + 1));
    if (TAB_MAP.has(head)) {
      return { tabId: head, deepLink: rest || null };
    }
    return { tabId: "raga", deepLink: null, unknown: true };
  }

  function loadStylesheet(href) {
    return new Promise((resolve) => {
      if (!href || document.querySelector(`link[data-shell-css="${href}"]`)) {
        resolve(true);
        return;
      }
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.dataset.shellCss = href;
      link.onload = () => resolve(true);
      link.onerror = () => {
        link.remove();
        resolve(false);
      };
      document.head.appendChild(link);
    });
  }

  function loadScript(src) {
    return new Promise((resolve) => {
      if (!src || document.querySelector(`script[data-shell-js="${src}"]`)) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.dataset.shellJs = src;
      script.onload = () => resolve(true);
      script.onerror = () => {
        script.remove();
        resolve(false);
      };
      document.body.appendChild(script);
    });
  }

  function renderPlaceholder(tab) {
    const panel = document.getElementById(tab.panelId);
    if (!panel || panel.dataset.mounted === "true") return;
    const p = tab.placeholder || {};
    panel.innerHTML = `
      <div class="subapp-placeholder" role="region" aria-label="${tab.label}">
        <span class="subapp-placeholder-kicker">${p.kicker || "SUB-APPLICATION"}</span>
        <h2 class="subapp-placeholder-title">${p.title || tab.label}</h2>
        <p class="subapp-placeholder-desc">${p.desc || ""}</p>
        <p class="subapp-placeholder-status">Shared AudioContext &amp; per-tab audio bus ready · awaiting module build.</p>
        <button class="subapp-placeholder-btn" type="button" data-return-raga>Return to Raga Drone</button>
      </div>
    `;
    const btn = panel.querySelector("[data-return-raga]");
    if (btn) {
      btn.addEventListener("click", () => navigate("raga"));
    }
  }

  async function ensureTabLoaded(tabId) {
    if (loadedTabs.has(tabId)) return true;
    if (loadingTabs.has(tabId)) return loadingTabs.get(tabId);

    const tab = TAB_MAP.get(tabId);
    if (!tab) return false;

    const p = (async () => {
      if (tab.css) await loadStylesheet(tab.css);
      let allOk = true;
      for (const src of tab.scripts) {
        const ok = await loadScript(src);
        if (!ok) {
          allOk = false;
          break;
        }
      }
      if (allOk && controllers.has(tabId)) {
        const panel = document.getElementById(tab.panelId);
        const ctrl = controllers.get(tabId);
        if (panel && ctrl && typeof ctrl.mount === "function") {
          panel.dataset.mounted = "true";
          await ctrl.mount(panel, currentDeepLink);
        }
        loadedTabs.add(tabId);
        return true;
      }
      renderPlaceholder(tab);
      return false;
    })();

    loadingTabs.set(tabId, p);
    try {
      return await p;
    } finally {
      loadingTabs.delete(tabId);
    }
  }

  function updateTabBarUI(activeId) {
    const buttons = document.querySelectorAll('#subappRail [role="tab"]');
    buttons.forEach((btn) => {
      const id = btn.dataset.tab;
      const isActive = id === activeId;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
      btn.setAttribute("tabindex", isActive ? "0" : "-1");
    });

    TABS.forEach((t) => {
      const panel = document.getElementById(t.panelId);
      if (panel) {
        panel.hidden = t.id !== activeId;
      }
    });

    document.body.dataset.activeTab = activeId;

    // Hide #tapestry canvas when another sub-application is active
    const tapestryEl = document.getElementById("tapestry");
    if (tapestryEl) {
      tapestryEl.style.display = activeId === "raga" ? "" : "none";
    }
  }

  async function pauseLeavingTab(prevId) {
    if (!prevId) return;
    const ctrl = controllers.get(prevId);
    const bus = global.RagaAudioBus;
    const playing = ctrl && typeof ctrl.isPlaying === "function" ? Boolean(ctrl.isPlaying()) : false;
    wasPlayingOnLeave.set(prevId, playing);

    if (playing) {
      if (bus) bus.rampBus(prevId, 0, FADE_MS / 1000);
      await new Promise((r) => setTimeout(r, FADE_MS));
      if (ctrl && typeof ctrl.pause === "function") {
        await ctrl.pause({ suspendContext: false });
      }
    } else if (ctrl && typeof ctrl.pause === "function" && prevId === "raga") {
      // Ensure any silent visual timers stop without suspending AudioContext
      await ctrl.pause({ suspendContext: false });
    }

    if (ctrl && typeof ctrl.setActive === "function") {
      ctrl.setActive(false);
    } else if (ctrl && typeof ctrl.deactivate === "function") {
      ctrl.deactivate();
    }
    if (bus) bus.setTabPlaying(prevId, false);
  }

  async function activateTab(tabId, deepLink = null, { updateHash = true } = {}) {
    const targetId = TAB_MAP.has(tabId) ? tabId : "raga";
    const token = ++switchToken;
    const prevId = currentTabId;

    if (prevId === targetId) {
      currentDeepLink = deepLink;
      const ctrl = controllers.get(targetId);
      if (deepLink && ctrl && typeof ctrl.onDeepLink === "function") {
        ctrl.onDeepLink(deepLink);
      }
      if (updateHash) syncHash(targetId, deepLink);
      return;
    }

    if (global.RagaAudioBus) {
      global.RagaAudioBus.setActiveTab(targetId);
    }

    // Update UI immediately so tab switch feels crisp
    updateTabBarUI(targetId);

    if (updateHash) {
      syncHash(targetId, deepLink);
    }

    persisted.lastTab = targetId;
    saveStorage();

    // Fade & pause the leaving tab (non-suspending)
    if (prevId) {
      await pauseLeavingTab(prevId);
      if (token !== switchToken) return;
    }

    currentTabId = targetId;
    currentDeepLink = deepLink;

    // Lazy-load Tab 2 / Tab 3 on first visit
    await ensureTabLoaded(targetId);
    if (token !== switchToken) return;

    // Restore target tab's bus gain to unity (silent until user plays)
    if (global.RagaAudioBus) {
      global.RagaAudioBus.rampBus(targetId, 1, 0.05);
    }

    const nextCtrl = controllers.get(targetId);
    if (nextCtrl) {
      if (typeof nextCtrl.setActive === "function") {
        nextCtrl.setActive(true);
      } else if (typeof nextCtrl.activate === "function") {
        nextCtrl.activate(deepLink);
      }
      if (deepLink && typeof nextCtrl.onDeepLink === "function") {
        nextCtrl.onDeepLink(deepLink);
      }
      if (persisted.resumeOnReturn && wasPlayingOnLeave.get(targetId) && typeof nextCtrl.resume === "function") {
        await nextCtrl.resume();
      }
    }
  }

  function syncHash(tabId, deepLink) {
    const desired = deepLink ? `#${tabId}/${encodeURIComponent(deepLink)}` : `#${tabId}`;
    if (global.location.hash !== desired) {
      try {
        global.history.replaceState(null, "", desired);
      } catch {
        global.location.hash = desired;
      }
    }
  }

  function navigate(tabId, deepLink = null) {
    const targetId = TAB_MAP.has(tabId) ? tabId : "raga";
    const desired = deepLink ? `#${targetId}/${encodeURIComponent(deepLink)}` : `#${targetId}`;
    if (global.location.hash !== desired) {
      global.location.hash = desired;
    } else {
      activateTab(targetId, deepLink, { updateHash: false });
    }
  }

  function wireTabBar() {
    const rail = document.getElementById("subappRail");
    if (!rail) return;
    const buttons = Array.from(rail.querySelectorAll('[role="tab"]'));

    buttons.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        if (global.RagaAudioBus) global.RagaAudioBus.ensureContext().catch(() => {});
        navigate(btn.dataset.tab);
      });

      btn.addEventListener("keydown", (e) => {
        let nextIdx = null;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % buttons.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + buttons.length) % buttons.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = buttons.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          const target = buttons[nextIdx];
          target.focus();
          if (global.RagaAudioBus) global.RagaAudioBus.ensureContext().catch(() => {});
          navigate(target.dataset.tab);
        }
      });
    });
  }

  function wireUnifiedGestureUnlock() {
    const unlock = async () => {
      if (!global.RagaAudioBus) return;
      const ok = await global.RagaAudioBus.ensureContext();
      if (ok) {
        document.removeEventListener("click", unlock);
        document.removeEventListener("touchend", unlock);
        document.removeEventListener("keydown", unlock);
      }
    };
    document.addEventListener("click", unlock);
    document.addEventListener("touchend", unlock, { passive: true });
    document.addEventListener("keydown", unlock);
  }

  function registerTab(tabId, controller) {
    if (!TAB_MAP.has(tabId) || !controller) return;
    controllers.set(tabId, controller);
  }

  function getTabState(tabId) {
    return (persisted.tabs && persisted.tabs[tabId]) || {};
  }

  function setTabState(tabId, patch) {
    if (!persisted.tabs) persisted.tabs = {};
    persisted.tabs[tabId] = Object.assign({}, persisted.tabs[tabId] || {}, patch);
    saveStorage();
  }

  function getActiveTab() {
    return currentTabId || "raga";
  }

  function init() {
    if (global.RagaDroneApp) {
      registerTab("raga", global.RagaDroneApp);
    }

    wireTabBar();
    wireUnifiedGestureUnlock();

    global.addEventListener("hashchange", () => {
      const parsed = parseHash(global.location.hash);
      activateTab(parsed.tabId || "raga", parsed.deepLink, { updateHash: Boolean(parsed.unknown) });
    });

    const initial = parseHash(global.location.hash);
    const startTab = initial.tabId || persisted.lastTab || "raga";
    activateTab(startTab, initial.deepLink, { updateHash: Boolean(initial.unknown || !initial.tabId) });
  }

  global.RagaShell = {
    registerTab,
    navigate,
    getActiveTab,
    getTabState,
    setTabState,
    TABS,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : globalThis);
