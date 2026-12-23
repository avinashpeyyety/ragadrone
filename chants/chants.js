/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)
*/
// Raga Drone — Sacred Chants & Sahasranamas ("Enigmatic Scrolls") Tab Controller
(function (global) {
  "use strict";

  const rep = global.RagaChantsRepertoire;
  const textCache = new Map();

  let containerEl = null;
  let stageEl = null;
  let backdropCtrl = null;
  let isActive = false;

  const persisted = (global.RagaShell && global.RagaShell.getTabState("chants")) || {};
  const state = {
    groupFilter: persisted.groupFilter || "all",
    chantId: persisted.chantId || (rep && rep.CATALOG[0] ? rep.CATALOG[0].id : "gayatri-mantra"),
    showDeva: persisted.showDeva !== false,
    showIast: persisted.showIast !== false,
    showMeaning: persisted.showMeaning !== false,
  };

  function persistState() {
    if (global.RagaShell && typeof global.RagaShell.setTabState === "function") {
      global.RagaShell.setTabState("chants", {
        groupFilter: state.groupFilter,
        chantId: state.chantId,
        showDeva: state.showDeva,
        showIast: state.showIast,
        showMeaning: state.showMeaning,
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

  function ensureBackdropCanvas() {
    if (backdropCtrl) return backdropCtrl;
    let canvas = document.getElementById("scrollBackdropCanvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "scrollBackdropCanvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.prepend(canvas);
    }
    if (global.RagaScrollCanvas) {
      backdropCtrl = global.RagaScrollCanvas.create(canvas);
    }
    return backdropCtrl;
  }

  async function fetchChantText(id) {
    if (textCache.has(id)) return textCache.get(id);
    const resp = await fetch(`chants/texts/${encodeURIComponent(id)}.json`);
    if (!resp.ok) throw new Error(`Failed to load chant text (${resp.status})`);
    const data = await resp.json();
    textCache.set(id, data);
    return data;
  }

  function applyScriptClasses() {
    if (!stageEl) return;
    stageEl.classList.toggle("hide-deva", !state.showDeva);
    stageEl.classList.toggle("hide-iast", !state.showIast);
    stageEl.classList.toggle("hide-meaning", !state.showMeaning);

    const btnDeva = stageEl.querySelector('[data-script="deva"]');
    const btnIast = stageEl.querySelector('[data-script="iast"]');
    const btnMean = stageEl.querySelector('[data-script="meaning"]');
    if (btnDeva) btnDeva.setAttribute("aria-pressed", String(state.showDeva));
    if (btnIast) btnIast.setAttribute("aria-pressed", String(state.showIast));
    if (btnMean) btnMean.setAttribute("aria-pressed", String(state.showMeaning));
  }

  function renderLibrary() {
    if (!stageEl || !rep) return;
    const pillsEl = stageEl.querySelector("#chantsGroupPills");
    const listEl = stageEl.querySelector("#chantsCatalogList");
    const countEl = stageEl.querySelector("#chantsLibCount");
    if (!pillsEl || !listEl) return;

    pillsEl.innerHTML = rep.GROUPS.map(
      (g) =>
        `<button class="chants-group-btn ${g.id === state.groupFilter ? "is-active" : ""}" type="button" data-group-id="${escapeHtml(g.id)}">${escapeHtml(g.label)}</button>`
    ).join("");

    pillsEl.querySelectorAll(".chants-group-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.groupFilter = btn.dataset.groupId;
        persistState();
        renderLibrary();
      });
    });

    const items = rep.filterByGroup(state.groupFilter);
    if (countEl) countEl.textContent = `${items.length} Scroll${items.length === 1 ? "" : "s"}`;

    listEl.innerHTML = items
      .map(
        (c) => `
      <button class="chant-item-btn ${c.id === state.chantId ? "is-selected" : ""}" type="button" data-chant-id="${escapeHtml(c.id)}">
        <span class="chant-item-top">
          <span class="chant-item-en">${escapeHtml(c.title.en)}</span>
          <span class="chant-item-badge">${c.audioStatus === "ready" ? "Orion Audio" : "Scroll Text"}</span>
        </span>
        <span class="chant-item-deva">${escapeHtml(c.title.deva)}</span>
        <span class="chant-item-meta">${escapeHtml(c.attributedTo)}</span>
      </button>`
      )
      .join("");

    listEl.querySelectorAll(".chant-item-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectChant(btn.dataset.chantId, { updateHash: true });
      });
    });
  }

  function renderScrollDocument(doc) {
    if (!stageEl) return;
    const scrollTarget = stageEl.querySelector("#enigmaticScrollContent");
    if (!scrollTarget) return;

    const accentGroup = doc.group || "vedic";
    stageEl.dataset.group = accentGroup;
    if (backdropCtrl) backdropCtrl.setAccent(accentGroup);

    const proofBadge = doc.proofread
      ? "Devanagari & IAST Proofread"
      : "Draft Text · Pending Proofread Sign-off";

    const headerHtml = `
      <header class="scroll-header">
        <div class="scroll-medallion" aria-hidden="true">ॐ</div>
        <h2 class="scroll-title-deva">${escapeHtml(doc.title.deva)}</h2>
        <div class="scroll-title-en">${escapeHtml(doc.title.en)}</div>
        <div class="scroll-title-iast">${escapeHtml(doc.title.iast)}</div>
        <div class="scroll-attribution">${escapeHtml(doc.attributedTo)} · ${escapeHtml(doc.source)}</div>
        <div class="scroll-notices">
          <span class="scroll-notice-chip">${escapeHtml(proofBadge)}</span>
          <span class="scroll-notice-chip">${doc.sections.length} Verses / Sections</span>
          <span class="scroll-notice-chip">Orion Voice Recitation: Coming Soon (P3/P4)</span>
        </div>
      </header>
    `;

    scrollTarget.innerHTML = headerHtml;

    const versesWrap = document.createElement("div");
    versesWrap.className = "scroll-verses";
    const frag = document.createDocumentFragment();

    for (let i = 0; i < doc.sections.length; i++) {
      const sec = doc.sections[i];
      const article = document.createElement("article");
      article.className = "scroll-verse";
      article.dataset.sectionId = sec.id;

      const devaLines = (sec.deva || []).map((l) => `<p>${escapeHtml(l)}</p>`).join("");
      const iastLines = (sec.iast || []).map((l) => `<p>${escapeHtml(l)}</p>`).join("");

      article.innerHTML = `
        <div class="scroll-verse-head">
          <span class="verse-roundel">${escapeHtml(String(sec.n))}</span>
          <span class="verse-kind-tag">${escapeHtml(sec.kind || "verse")}</span>
        </div>
        <div class="verse-deva" lang="sa">${devaLines}</div>
        <div class="verse-iast">${iastLines}</div>
        <div class="verse-meaning">${escapeHtml(sec.meaning || "")}</div>
      `;
      frag.appendChild(article);
    }

    versesWrap.appendChild(frag);
    scrollTarget.appendChild(versesWrap);

    const colophon = document.createElement("footer");
    colophon.className = "scroll-colophon";
    colophon.innerHTML = `<strong>॥ इति ${escapeHtml(doc.title.deva)} ॥</strong><br/>Original concise English paraphrases · Public-domain Sanskrit source text`;
    scrollTarget.appendChild(colophon);
  }

  async function selectChant(chantId, { updateHash = false } = {}) {
    if (!rep) return;
    const entry = rep.getById(chantId) || rep.CATALOG[0];
    if (!entry) return;
    state.chantId = entry.id;
    persistState();
    renderLibrary();

    if (updateHash && global.RagaShell && global.RagaShell.getActiveTab() === "chants") {
      try {
        global.history.replaceState(null, "", `#chants/${encodeURIComponent(entry.id)}`);
      } catch {
        // Ignore history restrictions
      }
    }

    const scrollTarget = stageEl && stageEl.querySelector("#enigmaticScrollContent");
    if (scrollTarget) {
      scrollTarget.innerHTML = `<p style="text-align:center;padding:28px 0;color:#5a3c22;">Unrolling scroll…</p>`;
    }

    try {
      const doc = await fetchChantText(entry.id);
      if (state.chantId === entry.id) {
        renderScrollDocument(doc);
        applyScriptClasses();
      }
    } catch (err) {
      if (scrollTarget) {
        scrollTarget.innerHTML = `<p style="text-align:center;padding:28px 0;color:#8c2418;">Unable to load scroll text: ${escapeHtml(err.message)}</p>`;
      }
    }
  }

  async function mount(container, deepLinkId) {
    containerEl = container;
    ensureBackdropCanvas();

    containerEl.innerHTML = `
      <div class="chants-stage" id="chantsStage" data-group="vedic">
        <aside class="chants-library" aria-label="Sacred Chants Library">
          <div class="chants-lib-head">
            <h2>Sacred Scrolls</h2>
            <span class="chants-lib-count" id="chantsLibCount"></span>
          </div>
          <div class="chants-group-pills" id="chantsGroupPills" role="group" aria-label="Chant tradition filters"></div>
          <div class="chants-catalog-list" id="chantsCatalogList" role="listbox" aria-label="Sacred Chants Selection"></div>
        </aside>

        <section class="chants-reader-col" aria-label="Illuminated Chant Scroll Reader">
          <div class="chants-control-bar">
            <div class="chants-script-toggles" role="group" aria-label="Script display toggles">
              <button class="script-toggle-btn" type="button" data-script="deva" aria-pressed="true">देवनागरी Devanagari</button>
              <button class="script-toggle-btn" type="button" data-script="iast" aria-pressed="true">IAST</button>
              <button class="script-toggle-btn" type="button" data-script="meaning" aria-pressed="true">English Meaning</button>
            </div>
            <div class="chants-audio-pill" title="Offline xAI Orion TTS recitation will be wired in Phases P3–P4">
              <span class="chants-audio-dot" aria-hidden="true"></span>
              <span>Audio Coming Soon · Orion Voice (P3/P4)</span>
            </div>
          </div>

          <div class="enigmatic-scroll-wrap">
            <div class="scroll-roller" aria-hidden="true"></div>
            <div class="enigmatic-scroll-body">
              <div class="scroll-inner-frame" id="enigmaticScrollContent"></div>
            </div>
            <div class="scroll-roller" aria-hidden="true"></div>
          </div>
        </section>
      </div>
    `;

    stageEl = containerEl.querySelector("#chantsStage");
    stageEl.querySelectorAll(".script-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.script;
        if (key === "deva") state.showDeva = !state.showDeva;
        else if (key === "iast") state.showIast = !state.showIast;
        else if (key === "meaning") state.showMeaning = !state.showMeaning;
        // Never allow all 3 scripts to be hidden simultaneously
        if (!state.showDeva && !state.showIast && !state.showMeaning) {
          state.showDeva = true;
        }
        persistState();
        applyScriptClasses();
      });
    });

    applyScriptClasses();
    const initialId = deepLinkId && rep && rep.getById(deepLinkId) ? deepLinkId : state.chantId;
    await selectChant(initialId, { updateHash: false });
  }

  const controller = {
    mount,
    setActive(active) {
      isActive = Boolean(active);
      if (backdropCtrl) backdropCtrl.setActive(isActive);
    },
    onDeepLink(id) {
      if (id && rep && rep.getById(id)) {
        selectChant(id, { updateHash: false });
      }
    },
    pause() {
      // Phase P4 will wire audio pause here
      return Promise.resolve();
    },
    isPlaying() {
      return false;
    },
  };

  if (global.RagaShell && typeof global.RagaShell.registerTab === "function") {
    global.RagaShell.registerTab("chants", controller);
  }
  global.RagaChantsApp = controller;
})(typeof window !== "undefined" ? window : globalThis);
