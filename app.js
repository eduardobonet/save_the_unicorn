/* ==========================================================================
   THE SILVER ATLAS — Full-Viewport Single-View Controller (Paths OR Map)
   Bottom single-line control dock, clickable map paths, & portrait mobile support.
   ========================================================================== */

(function () {
  const CONFIG = window.GAME_CONFIG;
  const STEPS = window.GAME_STEPS;
  const AUDIO = window.GAME_AUDIO;

  const state = {
    started: false,
    finished: false,
    pausedForModal: false,
    activeView: "map", // "map" (default main view) | "paths"
    currentStepId: 1,
    visitedSteps: new Set(),
    completedSteps: new Set(),
    revisitedStepId: null,

    remainingSeconds: CONFIG.totalSeconds,
    timerInterval: null,

    claimedRunes: new Map(),
    truthRevealed: false,
    sawPathsCount: 0,

    mapFollowedCount: 0,
    mapDefiedCount: 0,
    loopsCount: 0,
    inspectCount: 0,
    inspectStartMs: null,
    inspectTotalSeconds: 0,
    cluesFound: new Set(),

    inspectedChoice: null,
    pendingLoopTargetId: null,
    lastToast: ""
  };

  // DOM References
  const dom = {
    appShell: document.getElementById("app-shell"),
    fatigueVignette: document.getElementById("fatigue-vignette"),

    regionTag: document.getElementById("region-tag"),
    sceneTitle: document.getElementById("scene-title"),
    scenePrompt: document.getElementById("scene-prompt"),
    mapAdviceInline: document.getElementById("map-advice-inline"),
    adviceText: document.getElementById("advice-text"),
    journeyToast: document.getElementById("journey-toast"),
    journeyToastText: document.getElementById("journey-toast-text"),
    choicesGrid: document.getElementById("choices-grid"),

    mapSvg: document.getElementById("map-svg"),

    dockMain: document.getElementById("dock-main"),
    timerWrap: document.getElementById("timer-wrap"),
    timerLabel: document.getElementById("timer-label"),
    timerValue: document.getElementById("timer-value"),
    audioToggleBtn: document.getElementById("audio-toggle-btn"),
    audioToggleIcon: document.getElementById("audio-toggle-icon"),

    introOverlay: document.getElementById("intro-overlay"),
    introSeal: document.getElementById("intro-seal"),
    introHeading: document.getElementById("intro-heading"),
    introBody: document.getElementById("intro-body"),
    introSubhint: document.getElementById("intro-subhint"),
    startBtn: document.getElementById("start-btn"),

    inspectOverlay: document.getElementById("inspect-overlay"),
    inspectDirection: document.getElementById("inspect-direction"),
    inspectTitle: document.getElementById("inspect-title"),
    inspectTimerValue: document.getElementById("inspect-timer-value"),
    inspectImage: document.getElementById("inspect-image"),
    inspectHotspotLayer: document.getElementById("inspect-hotspot-layer"),
    inspectMapClaim: document.getElementById("inspect-map-claim"),
    inspectCloseBtn: document.getElementById("inspect-close-btn"),
    inspectChooseBtn: document.getElementById("inspect-choose-btn"),

    runeOverlay: document.getElementById("rune-overlay"),
    runeModalNumeral: document.getElementById("rune-modal-numeral"),
    runeModalKicker: document.getElementById("rune-modal-kicker"),
    runeModalTitle: document.getElementById("rune-modal-title"),
    runeModalInscription: document.getElementById("rune-modal-inscription"),
    runeContinueBtn: document.getElementById("rune-continue-btn"),

    loopOverlay: document.getElementById("loop-overlay"),
    loopHeadline: document.getElementById("loop-headline"),
    loopMessage: document.getElementById("loop-message"),
    loopPenaltyTag: document.getElementById("loop-penalty-tag"),
    loopContinueBtn: document.getElementById("loop-continue-btn"),

    endOverlay: document.getElementById("end-overlay"),
    endKicker: document.getElementById("end-kicker"),
    endTitle: document.getElementById("end-title"),
    endNarrative: document.getElementById("end-narrative"),
    ledgerGrid: document.getElementById("ledger-grid"),
    ledgerClues: document.getElementById("ledger-clues"),
    restartBtn: document.getElementById("restart-btn")
  };

  /* -------------------- HELPERS -------------------- */

  function getStepById(id) {
    return STEPS.find((s) => s.id === id) || STEPS[0];
  }

  function hasAllRunes() {
    return state.claimedRunes.size >= CONFIG.requiredRunesToDefeat;
  }

  function canWalkAway() {
    return state.loopsCount <= 2 && state.sawPathsCount >= 1;
  }

  function getVisibleChoices(step) {
    return step.choices.filter((choice) => {
      if (choice.requiresAllRunes) return hasAllRunes();
      if (step.archetype === "finale" && choice.id === "center") return canWalkAway();
      return true;
    });
  }

  function formatTime(totalSec) {
    const clamped = Math.max(0, Math.ceil(totalSec));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function svgEl(tag, attrs = {}, textContent = null) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, String(val));
    }
    if (textContent !== null) {
      el.textContent = textContent;
    }
    return el;
  }

  function getDockButtonLabel(choice, isFinale) {
    if (isFinale) {
      if (choice.id === "west") return "Silver Light";
      if (choice.id === "center") return "Walk Away";
      return "Burn Atlas";
    }
    if (choice.id === "west") return "← Go West";
    if (choice.id === "east") return "Go East →";
    return choice.direction;
  }

  /* -------------------- VIEW SWITCHING (EITHER MAP OR PATHS) -------------------- */

  function setView(view, userInitiated = false) {
    const next = view === "paths" ? "paths" : "map";
    if (userInitiated && next === "paths") {
      state.sawPathsCount += 1;
    }
    state.activeView = next;
    dom.appShell.setAttribute("data-view", next);
    renderDockControls(getStepById(state.currentStepId));
  }

  function toggleView() {
    const next = state.activeView === "map" ? "paths" : "map";
    setView(next, true);
    // If clicking "Look at the Paths" on Step 12 just unlocked Walk Away, refresh cards & map!
    if (state.currentStepId === 12) {
      renderStep();
    }
  }

  /* -------------------- TIMER -------------------- */

  function updateTimerUI() {
    const formatted = formatTime(state.remainingSeconds);
    dom.timerValue.textContent = formatted;
    dom.inspectTimerValue.textContent = formatted;

    const isUrgent = state.remainingSeconds <= 90;
    dom.timerWrap.classList.toggle("is-urgent", isUrgent);
    dom.timerWrap.classList.toggle("truth-revealed", state.truthRevealed);
    dom.timerLabel.textContent = state.truthRevealed ? "Strength" : "Dragon";
    dom.timerWrap.title = state.truthRevealed
      ? "Your Remaining Strength"
      : "Before the Dragon Strikes";
  }

  function startTimer() {
    stopTimer();
    let lastTick = performance.now();
    state.timerInterval = window.setInterval(() => {
      if (!state.started || state.finished || state.pausedForModal) {
        lastTick = performance.now();
        return;
      }
      const now = performance.now();
      const dt = (now - lastTick) / 1000;
      lastTick = now;

      state.remainingSeconds = Math.max(0, state.remainingSeconds - dt);
      updateTimerUI();

      if (state.remainingSeconds <= 0) {
        triggerEnding("exhausted");
      }
    }, 120);
  }

  function stopTimer() {
    if (state.timerInterval !== null) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function applyTimePenalty(seconds) {
    state.remainingSeconds = Math.max(0, state.remainingSeconds - seconds);
    updateTimerUI();
    dom.timerWrap.classList.remove("is-penalty");
    void dom.timerWrap.offsetWidth;
    dom.timerWrap.classList.add("is-penalty");
  }

  /* -------------------- WARD-RUNES MECHANIC -------------------- */

  function createRuneHotspot(rune, isLarge) {
    const claimed = state.claimedRunes.has(rune.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "rune-hotspot" +
      (isLarge ? " rune-hotspot--large" : "") +
      (claimed ? " is-claimed" : "");
    btn.style.left = `${rune.x}%`;
    btn.style.top = `${rune.y}%`;
    btn.setAttribute(
      "aria-label",
      claimed
        ? `Re-read carved inscription: ${rune.name}`
        : "Examine glowing carving in the stone"
    );

    const tag = document.createElement("span");
    tag.className = "rune-hotspot-tag";
    tag.textContent = claimed ? `✓ ${rune.name}` : "Read Carving";
    btn.appendChild(tag);

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      claimRune(rune);
    });

    return btn;
  }

  function claimRune(rune) {
    if (!state.started || state.finished) return;
    const isNew = !state.claimedRunes.has(rune.id);
    if (isNew) {
      state.claimedRunes.set(rune.id, rune);
      state.cluesFound.add(`Carving read: ${rune.name}.`);
      if (AUDIO) AUDIO.playRuneChime();
      if (rune.id === "rune_false_flame") {
        state.truthRevealed = true;
        updateTimerUI();
      }
    }
    openRuneModal(rune);
    renderStep();
    if (state.inspectedChoice) {
      renderInspectHotspot(state.inspectedChoice);
    }
  }

  function openRuneModal(rune) {
    state.pausedForModal = true;
    dom.runeModalNumeral.innerHTML = `<span>${rune.numeral}</span>`;
    dom.runeModalKicker.textContent = "Carved into Ancient Stone";
    dom.runeModalTitle.textContent = rune.name;
    dom.runeModalInscription.textContent = rune.inscription;
    dom.runeOverlay.hidden = false;
  }

  function closeRuneModal() {
    dom.runeOverlay.hidden = true;
    state.pausedForModal = false;
  }

  /* -------------------- RENDERING -------------------- */

  function updateFatigueUI() {
    const level = Math.min(3, state.loopsCount);
    dom.fatigueVignette.className = "fatigue-vignette" + (level > 0 ? ` level-${level}` : "");
  }

  function createDockChoiceBtn(choice, isFinale) {
    const isFireUnlocked = Boolean(choice.requiresAllRunes && hasAllRunes());
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "dock-btn dock-choice-btn" + (isFireUnlocked ? " is-fire-unlocked" : "");
    btn.textContent = getDockButtonLabel(choice, isFinale);
    btn.title = `${choice.direction}: ${choice.mapLabel}`;
    btn.addEventListener("click", () => handleChoice(choice));
    return btn;
  }

  function createViewToggleBtn() {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btn-toggle-view";
    btn.className = "dock-btn dock-toggle-btn";
    const isMap = state.activeView === "map";
    btn.innerHTML = isMap
      ? `<span class="dock-icon" aria-hidden="true">◈</span><span>Look at the Paths</span>`
      : `<span class="dock-icon" aria-hidden="true">✦</span><span>Back to Map</span>`;
    btn.addEventListener("click", toggleView);
    return btn;
  }

  function renderDockControls(step) {
    dom.dockMain.innerHTML = "";
    const visibleChoices = getVisibleChoices(step);
    const isFinale = step.archetype === "finale";
    const toggleBtn = createViewToggleBtn();

    if (visibleChoices.length === 2) {
      // Symmetrical: Go West | Look at the Paths (↔ Back to Map) | Go East
      dom.dockMain.appendChild(createDockChoiceBtn(visibleChoices[0], isFinale));
      dom.dockMain.appendChild(toggleBtn);
      dom.dockMain.appendChild(createDockChoiceBtn(visibleChoices[1], isFinale));
    } else if (visibleChoices.length === 1) {
      dom.dockMain.appendChild(createDockChoiceBtn(visibleChoices[0], isFinale));
      dom.dockMain.appendChild(toggleBtn);
    } else {
      // 3-choice unlocked finale: Choice 1 | Choice 2 | Toggle | Choice 3
      dom.dockMain.appendChild(createDockChoiceBtn(visibleChoices[0], isFinale));
      dom.dockMain.appendChild(createDockChoiceBtn(visibleChoices[1], isFinale));
      dom.dockMain.appendChild(toggleBtn);
      dom.dockMain.appendChild(createDockChoiceBtn(visibleChoices[2], isFinale));
    }
  }

  function renderStep() {
    const step = getStepById(state.currentStepId);
    const isRevisit = state.revisitedStepId === step.id;

    if (AUDIO) {
      if (step.id >= 12) AUDIO.setMood("finale");
      else if (step.id >= 7) AUDIO.setMood("mystery");
      else AUDIO.setMood("trust");
    }

    if (step.id === 12 && !state.truthRevealed) {
      state.truthRevealed = true;
      updateTimerUI();
    }

    updateFatigueUI();

    // Scene narrative header
    dom.regionTag.textContent = step.region;
    dom.sceneTitle.textContent = step.title;
    dom.scenePrompt.textContent = isRevisit ? step.revisitPrompt : step.prompt;
    dom.scenePrompt.classList.toggle("is-revisit", isRevisit);

    // Map advice shown in the shared title section across both views
    dom.adviceText.textContent = step.mapNote;
    dom.mapAdviceInline.className = `map-advice-inline urgency-${step.mapUrgency}`;

    if (state.lastToast) {
      dom.journeyToast.hidden = false;
      dom.journeyToastText.textContent = state.lastToast;
    } else {
      dom.journeyToast.hidden = true;
    }

    // Bottom Dock travel + toggle buttons
    renderDockControls(step);

    // Side-by-Side Path Cards — ALL info overlaid INSIDE the image; clicking goes that path!
    const visibleChoices = getVisibleChoices(step);
    dom.choicesGrid.innerHTML = "";
    dom.choicesGrid.classList.toggle("choices-grid--1", visibleChoices.length === 1);
    dom.choicesGrid.classList.toggle("choices-grid--3", visibleChoices.length >= 3);

    visibleChoices.forEach((choice) => {
      const isFireUnlocked = Boolean(choice.requiresAllRunes && hasAllRunes());

      const card = document.createElement("article");
      card.className =
        "choice-card" +
        (choice.mapRecommended ? " is-recommended" : "") +
        (isFireUnlocked ? " is-rune-unlocked" : "");
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", `Take ${choice.direction}: ${choice.mapLabel}`);

      const img = document.createElement("img");
      img.className = "choice-image";
      img.src = choice.image;
      img.alt = choice.imageAlt;
      // On narrow portrait screens, keep rune-bearing monolith framed visibly
      if (choice.rune) {
        img.style.objectPosition = `${choice.rune.x}% 50%`;
      }

      // Top overlay INSIDE image: "West Path: Old Cobble Road" + "✦ Map points this way"
      const topOverlay = document.createElement("div");
      topOverlay.className = "choice-overlay-top";

      const heading = document.createElement("h2");
      heading.className = "choice-inline-heading";
      heading.innerHTML = `<span class="choice-inline-dir">${choice.direction}:</span> ${choice.mapLabel}`;
      topOverlay.appendChild(heading);

      const statusPill = document.createElement("span");
      if (choice.mapRecommended) {
        statusPill.className = "choice-inline-status is-rec";
        statusPill.textContent = "✦ Map points this way";
      } else if (choice.mapWarning) {
        statusPill.className = "choice-inline-status is-warn";
        statusPill.textContent = "⚠ Map warns against this";
      } else {
        statusPill.className = "choice-inline-status is-neutral";
        statusPill.textContent = `Map: ${choice.mapSublabel}`;
      }
      topOverlay.appendChild(statusPill);

      // Bottom overlay INSIDE image: Look Closer
      const bottomOverlay = document.createElement("div");
      bottomOverlay.className = "choice-overlay-bottom";

      const inspectBtn = document.createElement("button");
      inspectBtn.type = "button";
      inspectBtn.className = "inspect-btn";
      inspectBtn.innerHTML = `<span aria-hidden="true">⌕</span> Look Closer`;

      const openZoom = (e) => {
        e.stopPropagation();
        openInspectModal(choice);
      };

      // Clicking the path card travels that path; Look Closer & Ward-Runes stopPropagation!
      card.addEventListener("click", () => handleChoice(choice));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleChoice(choice);
        }
      });
      inspectBtn.addEventListener("click", openZoom);

      bottomOverlay.appendChild(inspectBtn);

      card.appendChild(img);
      card.appendChild(topOverlay);
      card.appendChild(bottomOverlay);

      // Clickable Ward-Rune directly on the card (exact position in desktop landscape; always exact in Look Closer)
      if (choice.rune) {
        const layer = document.createElement("div");
        layer.className = "hotspot-layer";
        layer.appendChild(createRuneHotspot(choice.rune, false));
        card.appendChild(layer);
      }

      dom.choicesGrid.appendChild(card);
    });

    renderParchmentMap(step);
  }

  /* -------------------- CLICKABLE TOLKIEN MAP SVG OVERLAY -------------------- */

  function renderParchmentMap(currentStep) {
    const svg = dom.mapSvg;
    svg.innerHTML = "";

    const defs = svgEl("defs");
    defs.innerHTML = `
      <filter id="silverGlow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="4" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    `;
    svg.appendChild(defs);

    const gRoutes = svgEl("g", { class: "map-routes" });
    const gNodes = svgEl("g", { class: "map-nodes" });
    const gLabels = svgEl("g", { class: "map-labels" });

    // 1. Winding ink road up the parchment
    for (let i = 0; i < STEPS.length - 1; i++) {
      const from = STEPS[i].mapNode;
      const to = STEPS[i + 1].mapNode;
      const isDone = STEPS[i].id < currentStep.id;
      const midX = (from.x + to.x) / 2 + (i % 2 === 0 ? -12 : 12);
      const midY = (from.y + to.y) / 2;

      const d = `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;
      gRoutes.appendChild(
        svgEl("path", {
          d,
          fill: "none",
          stroke: isDone ? "#4a321d" : "rgba(77, 53, 31, 0.34)",
          "stroke-width": isDone ? "3.2" : "2.1",
          "stroke-dasharray": isDone ? "none" : "4 6",
          "stroke-linecap": "round"
        })
      );
    }

    // 2. Current branching trails & CLICKABLE plaques right on the map!
    const origin = currentStep.mapNode;
    const visibleChoices = getVisibleChoices(currentStep);
    const isThreeWayFinale = visibleChoices.length >= 3;
    const isTwoWayFinale = currentStep.archetype === "finale" && visibleChoices.length === 2;
    const isOneWayFinale = currentStep.archetype === "finale" && visibleChoices.length === 1;

    visibleChoices.forEach((choice, choiceIdx) => {
      const bp = choice.mapBranchPoint;
      const ctrlX = (origin.x + bp.x) / 2 + (bp.x < origin.x ? -18 : bp.x > origin.x ? 18 : 0);
      const ctrlY = (origin.y + bp.y) / 2 + 8;
      const branchD = `M ${origin.x} ${origin.y} Q ${ctrlX} ${ctrlY} ${bp.x} ${bp.y}`;

      if (choice.mapRecommended) {
        gRoutes.appendChild(
          svgEl("path", {
            d: branchD,
            fill: "none",
            stroke: "#72b7d4",
            "stroke-width": "8",
            "stroke-opacity": "0.42",
            "stroke-linecap": "round",
            filter: "url(#silverGlow)"
          })
        );
        gRoutes.appendChild(
          svgEl("path", {
            d: branchD,
            fill: "none",
            stroke: "#18465c",
            "stroke-width": "3.4",
            "stroke-dasharray": "6 5",
            "stroke-linecap": "round"
          })
        );
      } else {
        gRoutes.appendChild(
          svgEl("path", {
            d: branchD,
            fill: "none",
            stroke: choice.mapWarning ? "#8f2e22" : "#61462c",
            "stroke-width": "2.4",
            "stroke-dasharray": "5 5",
            "stroke-linecap": "round"
          })
        );
      }

      // Clickable group wrapping marker + plaque so players can choose directly on the map!
      const hitGroup = svgEl("g", {
        class: "map-choice-hit",
        role: "button",
        tabindex: "0",
        "aria-label": `Travel ${choice.direction}: ${choice.mapLabel}`
      });

      hitGroup.addEventListener("click", () => handleChoice(choice));
      hitGroup.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleChoice(choice);
        }
      });

      // Waypoint marker
      if (choice.mapRecommended) {
        hitGroup.appendChild(
          svgEl("circle", {
            cx: bp.x,
            cy: bp.y,
            r: "16",
            fill: "rgba(159, 212, 232, 0.56)",
            stroke: "#18465c",
            "stroke-width": "2.4",
            filter: "url(#silverGlow)"
          })
        );
        hitGroup.appendChild(
          svgEl(
            "text",
            {
              x: bp.x,
              y: bp.y + 6.5,
              "text-anchor": "middle",
              "font-size": "20",
              fill: "#103244",
              "font-weight": "700"
            },
            "✦"
          )
        );
      } else if (choice.mapWarning) {
        hitGroup.appendChild(
          svgEl("circle", {
            cx: bp.x,
            cy: bp.y,
            r: "12.5",
            fill: "rgba(181, 59, 42, 0.22)",
            stroke: "#8f2e22",
            "stroke-width": "2.2"
          })
        );
        hitGroup.appendChild(
          svgEl(
            "text",
            {
              x: bp.x,
              y: bp.y + 5,
              "text-anchor": "middle",
              "font-size": "14.5",
              fill: "#8f2e22",
              "font-weight": "700"
            },
            "✕"
          )
        );
      } else {
        hitGroup.appendChild(
          svgEl("circle", {
            cx: bp.x,
            cy: bp.y,
            r: "7.5",
            fill: "#e8d8b7",
            stroke: "#5c4228",
            "stroke-width": "2.4"
          })
        );
      }

      // Callout plaque
      const isFinale = isThreeWayFinale;
      const isRec = Boolean(choice.mapRecommended);
      const boxW = isThreeWayFinale ? 190 : isRec ? 286 : 262;
      const boxH = isThreeWayFinale ? 68 : isRec ? 84 : 70;
      let boxX;
      if (isOneWayFinale) {
        boxX = (600 - boxW) / 2;
      } else if (isThreeWayFinale) {
        boxX =
          choice.id === "west"
            ? 8
            : choice.id === "east"
              ? 600 - boxW - 8
              : (600 - boxW) / 2;
      } else if (isTwoWayFinale) {
        boxX = choiceIdx === 0 ? 12 : 600 - boxW - 12;
      } else {
        boxX =
          choice.id === "west"
            ? Math.max(10, Math.min(294 - boxW, bp.x - boxW / 2))
            : Math.min(600 - boxW - 10, Math.max(306, bp.x - boxW / 2));
      }

      const placeBelow = bp.y < 160;
      let boxY = placeBelow ? bp.y + 22 : bp.y - boxH - 18;
      if (isThreeWayFinale && choice.id === "center") {
        boxY = bp.y + 106;
      } else if (isTwoWayFinale || isOneWayFinale) {
        boxY = 172;
      }

      hitGroup.appendChild(
        svgEl("rect", {
          x: boxX,
          y: boxY,
          width: boxW,
          height: boxH,
          rx: "10",
          fill: isRec
            ? "rgba(232, 248, 255, 0.98)"
            : choice.mapWarning
              ? "rgba(252, 232, 224, 0.96)"
              : "rgba(247, 237, 215, 0.96)",
          stroke: isRec ? "#1a5673" : choice.mapWarning ? "#942b1e" : "#6e5130",
          "stroke-width": isRec ? "3.4" : "2.1",
          filter: isRec ? "url(#silverGlow)" : "none"
        })
      );

      const dirTag = choice.id === "west" ? "W" : choice.id === "east" ? "E" : "C";

      if (isRec && !isFinale) {
        hitGroup.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 21,
              "text-anchor": "middle",
              "font-family": "Cinzel, Georgia, serif",
              "font-size": "14.5",
              "font-weight": "700",
              "letter-spacing": "1.2",
              fill: "#175673"
            },
            "✦ RECOMMENDED PATH ✦"
          )
        );
        hitGroup.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 47,
              "text-anchor": "middle",
              "font-family": "Cinzel, Georgia, serif",
              "font-size": "19.5",
              "font-weight": "700",
              fill: "#0d2e3d"
            },
            `${dirTag}: ${choice.mapLabel}`
          )
        );
        hitGroup.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 72,
              "text-anchor": "middle",
              "font-family": "Crimson Pro, Georgia, serif",
              "font-size": "20",
              "font-weight": "700",
              "font-style": "italic",
              fill: "#184f69"
            },
            `${choice.mapSublabel} · Click to go`
          )
        );
      } else {
        hitGroup.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 28,
              "text-anchor": "middle",
              "font-family": "Cinzel, Georgia, serif",
              "font-size": isFinale ? "15.5" : "18",
              "font-weight": "700",
              fill: isRec ? "#0f3345" : choice.mapWarning ? "#751d14" : "#24170c"
            },
            `${dirTag}: ${choice.mapLabel}`
          )
        );
        hitGroup.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 55,
              "text-anchor": "middle",
              "font-family": "Crimson Pro, Georgia, serif",
              "font-size": isFinale ? "16" : "18",
              "font-weight": "700",
              "font-style": "italic",
              fill: isRec ? "#184f69" : choice.mapWarning ? "#8c261b" : "#4a3420"
            },
            isRec ? `✦ ${choice.mapSublabel}` : choice.mapSublabel
          )
        );
      }

      gLabels.appendChild(hitGroup);
    });

    // 3. Draw nodes (pure place name for current location)
    STEPS.forEach((step) => {
      const { x, y, name } = step.mapNode;
      const isCurrent = step.id === currentStep.id;
      const isDone = step.id < currentStep.id;

      if (isCurrent) {
        gNodes.appendChild(
          svgEl("circle", {
            cx: x,
            cy: y,
            r: "19",
            fill: "#326d88",
            opacity: "0.38",
            class: "map-player-pulse"
          })
        );
        gNodes.appendChild(
          svgEl("circle", {
            cx: x,
            cy: y,
            r: "9.5",
            fill: "#e9f6fb",
            stroke: "#1d4f66",
            "stroke-width": "3.2"
          })
        );
        const tagText = name.toUpperCase();
        const pillW = Math.max(150, tagText.length * 12 + 30);
        const pillX = Math.max(12, Math.min(600 - pillW - 12, x - pillW / 2));
        const pillY = y + 18;
        gLabels.appendChild(
          svgEl("rect", {
            x: pillX,
            y: pillY,
            width: pillW,
            height: 32,
            rx: "16",
            fill: "rgba(248, 240, 222, 0.96)",
            stroke: "#1d4f66",
            "stroke-width": "2"
          })
        );
        gLabels.appendChild(
          svgEl(
            "text",
            {
              x: pillX + pillW / 2,
              y: pillY + 21.5,
              "text-anchor": "middle",
              "font-family": "Cinzel, Georgia, serif",
              "font-size": "16",
              "font-weight": "700",
              fill: "#102b38"
            },
            tagText
          )
        );
      } else {
        gNodes.appendChild(
          svgEl("circle", {
            cx: x,
            cy: y,
            r: isDone ? "5.5" : "4.8",
            fill: isDone ? "#4a331e" : "#e9dab8",
            stroke: "#4a331e",
            "stroke-width": "1.8"
          })
        );
      }
    });

    // 4. Ash-Spire crown marker
    if (currentStep.id < 12) {
      const goal = CONFIG.goalNode;
      gNodes.appendChild(
        svgEl("circle", {
          cx: goal.x,
          cy: goal.y,
          r: "14",
          fill: "rgba(232, 243, 247, 0.6)",
          stroke: "#2d5c73",
          "stroke-width": "1.8",
          "stroke-dasharray": "3 3"
        })
      );
      gNodes.appendChild(
        svgEl(
          "text",
          {
            x: goal.x,
            y: goal.y + 5.5,
            "text-anchor": "middle",
            "font-size": "16",
            fill: "#1c485e"
          },
          "✦"
        )
      );
      gLabels.appendChild(
        svgEl("rect", {
          x: goal.x - 98,
          y: goal.y - 48,
          width: 196,
          height: 30,
          rx: "7",
          fill: "rgba(248, 240, 222, 0.94)",
          stroke: "#6e5130",
          "stroke-width": "1.6"
        })
      );
      gLabels.appendChild(
        svgEl(
          "text",
          {
            x: goal.x,
            y: goal.y - 27.5,
            "text-anchor": "middle",
            "font-family": "Cinzel, Georgia, serif",
            "font-size": "16.5",
            "font-weight": "700",
            fill: "#24170c"
          },
          goal.label.toUpperCase()
        )
      );
    }

    svg.appendChild(gRoutes);
    svg.appendChild(gNodes);
    svg.appendChild(gLabels);
  }

  /* -------------------- CHOICE HANDLING & LOOP-BACK -------------------- */

  function handleChoice(choice) {
    if (!state.started || state.finished) return;
    if (choice.requiresAllRunes && !hasAllRunes()) return;

    closeInspectModal();

    if (choice.mapRecommended) {
      state.mapFollowedCount += 1;
    } else {
      state.mapDefiedCount += 1;
    }

    if (choice.clueDiscovered) {
      state.cluesFound.add(choice.clueDiscovered);
    }

    state.visitedSteps.add(state.currentStepId);

    if (choice.outcome === "loop") {
      state.loopsCount += 1;
      if (AUDIO) AUDIO.playLoopSigh();
      applyTimePenalty(CONFIG.wrongChoiceTimePenalty);

      if (state.remainingSeconds <= 0) {
        triggerEnding("exhausted");
        return;
      }

      const targetStep = getStepById(choice.loopToStepId);
      state.pendingLoopTargetId = targetStep.id;
      state.pausedForModal = true;

      dom.loopHeadline.textContent = choice.loopHeadline;
      dom.loopMessage.textContent = choice.loopMessage;
      dom.loopPenaltyTag.textContent = `Returned to ${targetStep.region}`;
      dom.loopOverlay.hidden = false;
      updateFatigueUI();
      return;
    }

    if (choice.outcome === "advance") {
      state.completedSteps.add(state.currentStepId);
      state.currentStepId = choice.nextStepId;
      state.revisitedStepId = null;
      state.lastToast = choice.advanceToast || "";
      setView("map");
      renderStep();
      return;
    }

    if (choice.outcome === "ending") {
      state.completedSteps.add(state.currentStepId);
      if (choice.endingId === "shatteredAtlas" && AUDIO) {
        AUDIO.playVictoryChord();
      }
      triggerEnding(choice.endingId);
    }
  }

  function continueAfterLoop() {
    dom.loopOverlay.hidden = true;
    state.pausedForModal = false;

    const targetId = state.pendingLoopTargetId || 1;
    state.currentStepId = targetId;
    state.revisitedStepId = targetId;
    state.lastToast = "Your legs ache from the detour. Compare the parchment against what your own eyes see.";
    setView("map");
    renderStep();
  }

  /* -------------------- INSPECT ZOOM MODAL -------------------- */

  function renderInspectHotspot(choice) {
    dom.inspectHotspotLayer.innerHTML = "";
    if (choice.rune) {
      dom.inspectHotspotLayer.appendChild(createRuneHotspot(choice.rune, true));
    }
  }

  function openInspectModal(choice) {
    if (!state.started || state.finished) return;
    state.inspectedChoice = choice;
    state.inspectCount += 1;
    state.inspectStartMs = performance.now();

    const isLocked = Boolean(choice.requiresAllRunes && !hasAllRunes());

    dom.inspectDirection.textContent = choice.direction;
    dom.inspectTitle.textContent = `${choice.direction}: ${choice.mapLabel}`;
    dom.inspectImage.src = choice.image;
    dom.inspectImage.alt = choice.imageAlt;

    const claimPrefix = choice.mapRecommended
      ? "Map points this way:"
      : choice.mapWarning
        ? "Map warns against this:"
        : "Map calls this:";
    dom.inspectMapClaim.textContent = `${claimPrefix} “${choice.mapLabel} — ${choice.mapSublabel}”`;

    dom.inspectChooseBtn.disabled = isLocked;
    dom.inspectChooseBtn.textContent = isLocked
      ? "The Hearth Remains Cold"
      : `${choice.actionLabel || (choice.id === "west" ? "Go West" : "Go East")} →`;

    renderInspectHotspot(choice);
    dom.inspectOverlay.hidden = false;
  }

  function closeInspectModal() {
    if (dom.inspectOverlay.hidden) return;
    if (state.inspectStartMs !== null) {
      state.inspectTotalSeconds += (performance.now() - state.inspectStartMs) / 1000;
      state.inspectStartMs = null;
    }
    state.inspectedChoice = null;
    dom.inspectOverlay.hidden = true;
  }

  /* -------------------- ENDINGS & CARTOGRAPHER'S LEDGER -------------------- */

  function populateLedger() {
    const stats = [
      { label: "Strength Remaining", value: formatTime(state.remainingSeconds) },
      { label: "Stone Carvings Read", value: `${state.claimedRunes.size} of ${CONFIG.requiredRunesToDefeat}` },
      { label: "Obeyed the Map", value: `${state.mapFollowedCount} time${state.mapFollowedCount === 1 ? "" : "s"}` },
      { label: "Trusted Your Eyes", value: `${state.mapDefiedCount} time${state.mapDefiedCount === 1 ? "" : "s"}` },
      { label: "Circles Walked", value: state.loopsCount === 0 ? "None" : `${state.loopsCount}` },
      { label: "Close Inspections", value: `${state.inspectCount} (${Math.round(state.inspectTotalSeconds)}s looking)` }
    ];

    dom.ledgerGrid.innerHTML = "";
    stats.forEach((item) => {
      const box = document.createElement("div");
      box.className = "ledger-stat";
      box.innerHTML = `
        <span class="ledger-stat-label">${item.label}</span>
        <span class="ledger-stat-value">${item.value}</span>
      `;
      dom.ledgerGrid.appendChild(box);
    });

    if (state.cluesFound.size > 0) {
      dom.ledgerClues.hidden = false;
      const itemsHtml = Array.from(state.cluesFound)
        .map((c) => `<li>${c}</li>`)
        .join("");
      dom.ledgerClues.innerHTML = `<strong>Signs noticed along the road:</strong><ul>${itemsHtml}</ul>`;
    } else {
      dom.ledgerClues.hidden = true;
    }
  }

  function triggerEnding(endingId) {
    state.finished = true;
    stopTimer();
    closeInspectModal();
    dom.loopOverlay.hidden = true;
    dom.runeOverlay.hidden = true;

    const ending = CONFIG.endings[endingId] || CONFIG.endings.clearEyes;
    dom.endKicker.textContent = ending.kicker;
    dom.endTitle.textContent = ending.title;
    dom.endNarrative.textContent = ending.narrative;

    populateLedger();
    dom.endOverlay.hidden = false;
  }

  /* -------------------- LIFECYCLE -------------------- */

  function resetGame() {
    stopTimer();
    state.started = true;
    state.finished = false;
    state.pausedForModal = false;
    state.currentStepId = 1;
    state.visitedSteps = new Set();
    state.completedSteps = new Set();
    state.revisitedStepId = null;
    state.remainingSeconds = CONFIG.totalSeconds;
    state.claimedRunes = new Map();
    state.truthRevealed = false;
    state.sawPathsCount = 0;
    state.mapFollowedCount = 0;
    state.mapDefiedCount = 0;
    state.loopsCount = 0;
    state.inspectCount = 0;
    state.inspectStartMs = null;
    state.inspectTotalSeconds = 0;
    state.cluesFound = new Set();
    state.inspectedChoice = null;
    state.pendingLoopTargetId = null;
    state.lastToast = "";

    dom.introOverlay.hidden = true;
    dom.endOverlay.hidden = true;
    dom.loopOverlay.hidden = true;
    dom.runeOverlay.hidden = true;
    dom.inspectOverlay.hidden = true;

    if (AUDIO) {
      AUDIO.setMood("trust");
      AUDIO.start();
    }

    updateTimerUI();
    setView("map");
    renderStep();
    startTimer();
  }

  function initIntro() {
    dom.introSeal.textContent = CONFIG.intro.sealText;
    dom.introHeading.textContent = CONFIG.intro.heading;
    dom.introBody.innerHTML = CONFIG.intro.body.map((p) => `<p>${p}</p>`).join("");
    dom.introSubhint.textContent =
      "Your map is open before you. Click Look at the Paths whenever you wish to look up at the road ahead—and watch the stones as well as the silver ink.";
    dom.startBtn.textContent = CONFIG.intro.cta;

    updateTimerUI();
    setView("map");
    renderStep();
  }

  // Controls
  dom.audioToggleBtn.addEventListener("click", () => {
    if (!AUDIO) return;
    if (!AUDIO.running && state.started) AUDIO.start();
    const isMuted = AUDIO.toggleMute();
    dom.audioToggleBtn.classList.toggle("is-muted", isMuted);
    dom.audioToggleIcon.textContent = isMuted ? "✕" : "♪";
  });

  dom.startBtn.addEventListener("click", resetGame);
  dom.restartBtn.addEventListener("click", resetGame);
  dom.loopContinueBtn.addEventListener("click", continueAfterLoop);
  dom.runeContinueBtn.addEventListener("click", closeRuneModal);

  dom.inspectCloseBtn.addEventListener("click", closeInspectModal);
  dom.inspectChooseBtn.addEventListener("click", () => {
    if (state.inspectedChoice) {
      handleChoice(state.inspectedChoice);
    }
  });
  dom.inspectOverlay.addEventListener("click", (e) => {
    if (e.target === dom.inspectOverlay) {
      closeInspectModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!dom.runeOverlay.hidden) {
        closeRuneModal();
      } else if (!dom.inspectOverlay.hidden) {
        closeInspectModal();
      }
    }
  });

  initIntro();
})();
