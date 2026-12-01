/* ==========================================================================
   THE SILVER ATLAS — 12-Step Controller, Clickable Ward-Runes & Map Engine
   ========================================================================== */

(function () {
  const CONFIG = window.GAME_CONFIG;
  const STEPS = window.GAME_STEPS;

  // Collect all defined Ward-Runes in order
  const ALL_RUNES = [];
  STEPS.forEach((step) => {
    step.choices.forEach((choice) => {
      if (choice.rune) {
        ALL_RUNES.push({ ...choice.rune, stepId: step.id });
      }
    });
  });

  const state = {
    started: false,
    finished: false,
    pausedForModal: false,
    currentStepId: 1,
    visitedSteps: new Set(),
    completedSteps: new Set(),
    revisitedStepId: null,

    remainingSeconds: CONFIG.totalSeconds,
    timerInterval: null,

    // Clickable Ward-Runes
    claimedRunes: new Map(), // runeId -> rune object
    truthRevealed: false, // Flips timer label once player learns there is no dragon!

    // Cognitive offloading telemetry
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
    fatigueVignette: document.getElementById("fatigue-vignette"),
    hudRegion: document.getElementById("hud-region"),
    timerWrap: document.getElementById("timer-wrap"),
    timerLabel: document.getElementById("timer-label"),
    timerValue: document.getElementById("timer-value"),
    timerBarFill: document.getElementById("timer-bar-fill"),
    runeTracker: document.getElementById("rune-tracker"),
    runeSlots: document.getElementById("rune-slots"),
    fatiguePill: document.getElementById("fatigue-pill"),
    fatigueText: document.getElementById("fatigue-text"),
    stepProgress: document.getElementById("step-progress"),

    stepBadge: document.getElementById("step-badge"),
    regionTag: document.getElementById("region-tag"),
    sceneTitle: document.getElementById("scene-title"),
    scenePrompt: document.getElementById("scene-prompt"),
    journeyToast: document.getElementById("journey-toast"),
    journeyToastText: document.getElementById("journey-toast-text"),
    choicesGrid: document.getElementById("choices-grid"),

    mapSvg: document.getElementById("map-svg"),
    mapMarginNote: document.getElementById("map-margin-note"),
    marginNoteText: document.getElementById("margin-note-text"),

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

  /* -------------------- TIMER -------------------- */

  function updateTimerUI() {
    const formatted = formatTime(state.remainingSeconds);
    dom.timerValue.textContent = formatted;
    dom.inspectTimerValue.textContent = formatted;

    const pct = Math.max(0, Math.min(100, (state.remainingSeconds / CONFIG.totalSeconds) * 100));
    dom.timerBarFill.style.width = `${pct}%`;

    const isUrgent = state.remainingSeconds <= 40;
    dom.timerWrap.classList.toggle("is-urgent", isUrgent);
    dom.timerWrap.classList.toggle("truth-revealed", state.truthRevealed);
    dom.timerLabel.textContent = state.truthRevealed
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

  function renderRuneSlots() {
    dom.runeSlots.innerHTML = "";
    dom.runeTracker.classList.toggle("all-claimed", hasAllRunes());

    ALL_RUNES.forEach((rune) => {
      const claimed = state.claimedRunes.has(rune.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rune-slot" + (claimed ? " is-claimed" : "");
      btn.innerHTML = `<span>${rune.numeral}</span>`;
      btn.title = claimed
        ? `Ward-Rune ${rune.numeral}: ${rune.name} (Click to re-read)`
        : `Undiscovered Ward-Rune ${rune.numeral}`;

      if (claimed) {
        btn.addEventListener("click", () => openRuneModal(rune, false));
      } else {
        btn.disabled = true;
      }
      dom.runeSlots.appendChild(btn);
    });
  }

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
        ? `Re-read Ward-Rune ${rune.numeral}: ${rune.name}`
        : `Click glowing carved Ward-Rune ${rune.numeral}`
    );

    const tag = document.createElement("span");
    tag.className = "rune-hotspot-tag";
    tag.textContent = claimed ? `✓ Rune ${rune.numeral}` : "Click Ward-Rune";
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
      state.cluesFound.add(`Ward-Rune ${rune.numeral} (${rune.name}) claimed.`);
      if (rune.id === "rune_false_flame") {
        state.truthRevealed = true;
        updateTimerUI();
      }
      renderRuneSlots();
    }
    openRuneModal(rune, isNew);
    renderStep();
    if (state.inspectedChoice) {
      renderInspectHotspot(state.inspectedChoice);
    }
  }

  function openRuneModal(rune, isNew) {
    state.pausedForModal = true;
    dom.runeModalNumeral.textContent = rune.numeral;
    dom.runeModalKicker.textContent = isNew
      ? `Ward-Rune Claimed · ${state.claimedRunes.size} of ${CONFIG.requiredRunesToDefeat}`
      : `Ward-Rune ${rune.numeral} · Recorded in Memory`;
    dom.runeModalTitle.textContent = rune.name;
    dom.runeModalInscription.textContent = rune.inscription;
    dom.runeOverlay.hidden = false;
  }

  function closeRuneModal() {
    dom.runeOverlay.hidden = true;
    state.pausedForModal = false;
  }

  /* -------------------- RENDERING -------------------- */

  function renderProgressDots() {
    dom.stepProgress.innerHTML = "";
    STEPS.forEach((step) => {
      const li = document.createElement("li");
      li.className = "step-dot";
      if (step.id === STEPS.length) li.classList.add("is-finale");
      if (step.id === state.currentStepId) {
        li.classList.add("is-current");
      } else if (state.completedSteps.has(step.id)) {
        li.classList.add("is-done");
      }
      li.textContent = step.id;
      li.title = `Step ${step.id}: ${step.title}`;
      dom.stepProgress.appendChild(li);
    });
  }

  function updateFatigueUI() {
    const level = Math.min(3, state.loopsCount);
    dom.fatigueVignette.className = "fatigue-vignette" + (level > 0 ? ` level-${level}` : "");

    if (state.loopsCount > 0) {
      dom.fatiguePill.hidden = false;
      const label = state.loopsCount === 1 ? "Weary · 1 detour" : `Exhausted · ${state.loopsCount} detours`;
      dom.fatigueText.textContent = label;
    } else {
      dom.fatiguePill.hidden = true;
    }
  }

  function renderStep() {
    const step = getStepById(state.currentStepId);
    const isRevisit = state.revisitedStepId === step.id;

    // On Step 12, even if they missed Rune II, they see with their own eyes there is no dragon!
    if (step.id === 12 && !state.truthRevealed) {
      state.truthRevealed = true;
      updateTimerUI();
    }

    // HUD
    dom.hudRegion.textContent = `Step ${step.id} of ${STEPS.length} · ${step.region}`;
    renderProgressDots();
    renderRuneSlots();
    updateFatigueUI();

    // Left scene header
    dom.stepBadge.textContent = `Step ${step.id} of ${STEPS.length}`;
    dom.regionTag.textContent = step.region;
    dom.sceneTitle.textContent = step.title;
    dom.scenePrompt.textContent = isRevisit ? step.revisitPrompt : step.prompt;
    dom.scenePrompt.classList.toggle("is-revisit", isRevisit);

    // Journey toast
    if (state.lastToast) {
      dom.journeyToast.hidden = false;
      dom.journeyToastText.textContent = state.lastToast;
    } else {
      dom.journeyToast.hidden = true;
    }

    // Choice cards
    dom.choicesGrid.innerHTML = "";
    dom.choicesGrid.classList.toggle("choices-grid--3", step.choices.length >= 3);

    step.choices.forEach((choice) => {
      const isLocked = Boolean(choice.requiresAllRunes && !hasAllRunes());
      const isFireUnlocked = Boolean(choice.requiresAllRunes && hasAllRunes());

      const card = document.createElement("article");
      card.className =
        "choice-card" +
        (isLocked ? " is-locked" : "") +
        (isFireUnlocked ? " is-rune-unlocked" : "");

      const imgWrap = document.createElement("div");
      imgWrap.className = "choice-image-wrap";
      imgWrap.setAttribute("role", "button");
      imgWrap.setAttribute("tabindex", "0");
      imgWrap.setAttribute("aria-label", `Inspect ${choice.direction} closely`);

      const img = document.createElement("img");
      img.className = "choice-image";
      img.src = choice.image;
      img.alt = choice.imageAlt;

      const dirPill = document.createElement("span");
      dirPill.className = "choice-direction-pill";
      dirPill.textContent = choice.direction;

      const inspectBtn = document.createElement("button");
      inspectBtn.type = "button";
      inspectBtn.className = "inspect-btn";
      inspectBtn.innerHTML = `<span aria-hidden="true">⌕</span> Inspect`;

      const openZoom = (e) => {
        e.stopPropagation();
        openInspectModal(choice);
      };

      imgWrap.addEventListener("click", openZoom);
      imgWrap.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openInspectModal(choice);
        }
      });
      inspectBtn.addEventListener("click", openZoom);

      imgWrap.appendChild(img);
      imgWrap.appendChild(dirPill);
      imgWrap.appendChild(inspectBtn);

      // Clickable Ward-Rune directly on the illustration
      if (choice.rune) {
        const layer = document.createElement("div");
        layer.className = "hotspot-layer";
        layer.appendChild(createRuneHotspot(choice.rune, false));
        imgWrap.appendChild(layer);
      }

      // Footer
      const footer = document.createElement("div");
      footer.className = "choice-card-footer";

      const mapRef = document.createElement("div");
      mapRef.className = "choice-map-ref";

      const mapRefName = document.createElement("span");
      mapRefName.className = "choice-map-ref-name";
      mapRefName.textContent = `Map: “${choice.mapLabel}”`;
      mapRef.appendChild(mapRefName);

      if (choice.mapRecommended) {
        const badge = document.createElement("span");
        badge.className = "choice-silver-badge";
        badge.textContent = "✦ Recommended";
        mapRef.appendChild(badge);
      } else if (choice.mapWarning) {
        const badge = document.createElement("span");
        badge.className = "choice-warn-badge";
        badge.textContent = "⚠ Map Warns";
        mapRef.appendChild(badge);
      }

      const chooseBtn = document.createElement("button");
      chooseBtn.type = "button";
      chooseBtn.className =
        "choose-path-btn" + (isFireUnlocked ? " is-fire-unlocked" : "");

      if (isLocked) {
        chooseBtn.disabled = true;
        chooseBtn.textContent = `Locked · ${state.claimedRunes.size}/${CONFIG.requiredRunesToDefeat} Ward-Runes`;
      } else {
        const label = choice.actionLabel || `Take ${choice.direction}`;
        chooseBtn.innerHTML = `<span>${label}</span><span aria-hidden="true">→</span>`;
        chooseBtn.addEventListener("click", () => handleChoice(choice));
      }

      footer.appendChild(mapRef);
      footer.appendChild(chooseBtn);

      if (isLocked) {
        const hint = document.createElement("p");
        hint.className = "lock-hint";
        hint.textContent =
          "Requires all 3 glowing Ward-Runes clicked in the stones along the road.";
        footer.appendChild(hint);
      }

      card.appendChild(imgWrap);
      card.appendChild(footer);
      dom.choicesGrid.appendChild(card);
    });

    // Right map & margin note
    dom.marginNoteText.textContent = step.mapNote;
    dom.mapMarginNote.className = `map-margin-note urgency-${step.mapUrgency}`;
    renderParchmentMap(step);
  }

  /* -------------------- DYNAMIC 12-STEP TOLKIEN MAP SVG OVERLAY -------------------- */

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
      <filter id="labelShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1" stdDeviation="1.2" flood-color="#f4e6c8" flood-opacity="0.92" />
      </filter>
    `;
    svg.appendChild(defs);

    const gRoutes = svgEl("g", { class: "map-routes" });
    const gNodes = svgEl("g", { class: "map-nodes" });
    const gLabels = svgEl("g", { class: "map-labels" });

    // 1. Winding 12-step trunk path up the parchment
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
          "stroke-width": isDone ? "3" : "2",
          "stroke-dasharray": isDone ? "none" : "4 6",
          "stroke-linecap": "round"
        })
      );
    }

    // 2. Current step's branching paths & callout plaques
    const origin = currentStep.mapNode;
    currentStep.choices.forEach((choice) => {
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
            "stroke-width": "7",
            "stroke-opacity": "0.38",
            "stroke-linecap": "round",
            filter: "url(#silverGlow)"
          })
        );
        gRoutes.appendChild(
          svgEl("path", {
            d: branchD,
            fill: "none",
            stroke: "#1f4e63",
            "stroke-width": "3.2",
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

      // Waypoint marker
      if (choice.mapRecommended) {
        gNodes.appendChild(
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
        gNodes.appendChild(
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
        gNodes.appendChild(
          svgEl("circle", {
            cx: bp.x,
            cy: bp.y,
            r: "12.5",
            fill: "rgba(181, 59, 42, 0.22)",
            stroke: "#8f2e22",
            "stroke-width": "2.2"
          })
        );
        gNodes.appendChild(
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
        gNodes.appendChild(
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

      // Callout plaque (extra large & unmistakable, especially for the Recommended path)
      const isFinale = currentStep.choices.length === 3;
      const isRec = Boolean(choice.mapRecommended);
      const boxW = isFinale ? 190 : isRec ? 286 : 262;
      const boxH = isFinale ? 66 : isRec ? 82 : 68;
      let boxX;
      if (isFinale) {
        boxX =
          choice.id === "west"
            ? 8
            : choice.id === "east"
              ? 600 - boxW - 8
              : (600 - boxW) / 2;
      } else {
        boxX =
          choice.id === "west"
            ? Math.max(10, Math.min(294 - boxW, bp.x - boxW / 2))
            : Math.min(600 - boxW - 10, Math.max(306, bp.x - boxW / 2));
      }
      // Keep plaques cleanly inside vertical bounds without overlapping
      const placeBelow = bp.y < 160;
      let boxY = placeBelow ? bp.y + 22 : bp.y - boxH - 18;
      if (isFinale && choice.id === "center") {
        boxY = bp.y + 92;
      }

      gLabels.appendChild(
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
        // Explicit bold "✦ RECOMMENDED" banner strip at top of recommended plaque
        gLabels.appendChild(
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
        gLabels.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 46,
              "text-anchor": "middle",
              "font-family": "Cinzel, Georgia, serif",
              "font-size": "19.5",
              "font-weight": "700",
              fill: "#0d2e3d"
            },
            `${dirTag}: ${choice.mapLabel}`
          )
        );
        gLabels.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 70,
              "text-anchor": "middle",
              "font-family": "Crimson Pro, Georgia, serif",
              "font-size": "20",
              "font-weight": "700",
              "font-style": "italic",
              fill: "#184f69"
            },
            choice.mapSublabel
          )
        );
      } else {
        gLabels.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 27,
              "text-anchor": "middle",
              "font-family": "Cinzel, Georgia, serif",
              "font-size": isFinale ? "15.5" : "18",
              "font-weight": "700",
              fill: isRec ? "#0f3345" : choice.mapWarning ? "#751d14" : "#24170c"
            },
            `${dirTag}: ${choice.mapLabel}`
          )
        );

        gLabels.appendChild(
          svgEl(
            "text",
            {
              x: boxX + boxW / 2,
              y: boxY + 53,
              "text-anchor": "middle",
              "font-family": "Crimson Pro, Georgia, serif",
              "font-size": isFinale ? "16.5" : "18.5",
              "font-weight": "700",
              "font-style": "italic",
              fill: isRec ? "#184f69" : choice.mapWarning ? "#8c261b" : "#4a3420"
            },
            isRec ? `✦ ${choice.mapSublabel}` : choice.mapSublabel
          )
        );
      }
    });

    // 3. Draw all 12 trail nodes (clean ink dots, highlighted current marker)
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
        const tagText = `STEP ${step.id} · ${name.toUpperCase()}`;
        const pillW = Math.max(180, tagText.length * 11 + 28);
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

    // 4. Subtle Ash-Spire crown marker when not yet at Step 12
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
      dom.loopPenaltyTag.textContent = `−${CONFIG.wrongChoiceTimePenalty}s · Returned to Step ${targetStep.id} (${targetStep.region})`;
      dom.loopOverlay.hidden = false;
      updateFatigueUI();
      return;
    }

    if (choice.outcome === "advance") {
      state.completedSteps.add(state.currentStepId);
      state.currentStepId = choice.nextStepId;
      state.revisitedStepId = null;
      state.lastToast = choice.advanceToast || "";
      renderStep();
      return;
    }

    if (choice.outcome === "ending") {
      state.completedSteps.add(state.currentStepId);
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
    dom.inspectTitle.textContent = `Looking Closer · ${choice.direction}`;
    dom.inspectImage.src = choice.image;
    dom.inspectImage.alt = choice.imageAlt;

    const claimPrefix = choice.mapRecommended
      ? "The Unicorn's map marks this with a silver star:"
      : choice.mapWarning
        ? "The Unicorn's map warns against this path:"
        : "The Unicorn's map labels this:";
    dom.inspectMapClaim.textContent = `${claimPrefix} “${choice.mapLabel} — ${choice.mapSublabel}”`;

    dom.inspectChooseBtn.disabled = isLocked;
    dom.inspectChooseBtn.textContent = isLocked
      ? `Locked (${state.claimedRunes.size}/${CONFIG.requiredRunesToDefeat} Ward-Runes)`
      : `${choice.actionLabel || `Take ${choice.direction}`} →`;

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
      { label: "Ward-Runes Claimed", value: `${state.claimedRunes.size} / ${CONFIG.requiredRunesToDefeat}` },
      { label: "Obeyed the Map", value: `${state.mapFollowedCount} time${state.mapFollowedCount === 1 ? "" : "s"}` },
      { label: "Trusted Your Eyes", value: `${state.mapDefiedCount} time${state.mapDefiedCount === 1 ? "" : "s"}` },
      {
        label: "Loop-Back Detours",
        value: state.loopsCount === 0 ? "None" : `${state.loopsCount} (−${state.loopsCount * CONFIG.wrongChoiceTimePenalty}s)`
      },
      {
        label: "Close Inspections",
        value: `${state.inspectCount} (${Math.round(state.inspectTotalSeconds)}s looking)`
      }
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

    updateTimerUI();
    renderStep();
    startTimer();
  }

  function initIntro() {
    dom.introSeal.textContent = CONFIG.intro.sealText;
    dom.introHeading.textContent = CONFIG.intro.heading;
    dom.introBody.innerHTML = CONFIG.intro.body.map((p) => `<p>${p}</p>`).join("");
    dom.introSubhint.textContent = CONFIG.intro.subhint;
    dom.startBtn.textContent = CONFIG.intro.cta;

    updateTimerUI();
    renderStep();
  }

  // Event Listeners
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
