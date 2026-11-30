/* ==========================================================================
   THE SILVER ATLAS — Game Controller, Timer, Zoom & Cartography SVG Engine
   ========================================================================== */

(function () {
  const CONFIG = window.GAME_CONFIG;
  const STEPS = window.GAME_STEPS;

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

    // Cognitive offloading telemetry for the Cartographer's Ledger
    mapFollowedCount: 0,
    mapDefiedCount: 0,
    loopsCount: 0,
    inspectCount: 0,
    inspectStartMs: null,
    inspectTotalSeconds: 0,
    cluesFound: new Set(),

    // Currently inspected choice
    inspectedChoice: null,
    pendingLoopTargetId: null,
    lastToast: ""
  };

  // DOM References
  const dom = {
    fatigueVignette: document.getElementById("fatigue-vignette"),
    hudRegion: document.getElementById("hud-region"),
    timerWrap: document.getElementById("timer-wrap"),
    timerValue: document.getElementById("timer-value"),
    timerBarFill: document.getElementById("timer-bar-fill"),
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
    startBtn: document.getElementById("start-btn"),

    inspectOverlay: document.getElementById("inspect-overlay"),
    inspectDirection: document.getElementById("inspect-direction"),
    inspectTitle: document.getElementById("inspect-title"),
    inspectTimerValue: document.getElementById("inspect-timer-value"),
    inspectImage: document.getElementById("inspect-image"),
    inspectMapClaim: document.getElementById("inspect-map-claim"),
    inspectCloseBtn: document.getElementById("inspect-close-btn"),
    inspectChooseBtn: document.getElementById("inspect-choose-btn"),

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

    const isUrgent = state.remainingSeconds <= 35;
    dom.timerWrap.classList.toggle("is-urgent", isUrgent);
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
        triggerExhaustionEnding();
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

  /* -------------------- RENDERING -------------------- */

  function renderProgressDots() {
    dom.stepProgress.innerHTML = "";
    STEPS.forEach((step) => {
      const li = document.createElement("li");
      li.className = "step-dot";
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

    // HUD
    dom.hudRegion.textContent = `Step ${step.id} of ${STEPS.length} · ${step.region}`;
    renderProgressDots();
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
      const card = document.createElement("article");
      card.className = "choice-card";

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

      // Footer
      const footer = document.createElement("div");
      footer.className = "choice-card-footer";

      const mapRef = document.createElement("div");
      mapRef.className = "choice-map-ref";

      const mapRefName = document.createElement("span");
      mapRefName.className = "choice-map-ref-name";
      mapRefName.textContent = `Map calls it: “${choice.mapLabel}”`;
      mapRef.appendChild(mapRefName);

      if (choice.mapRecommended) {
        const badge = document.createElement("span");
        badge.className = "choice-silver-badge";
        badge.textContent = "✦ Map Pick";
        mapRef.appendChild(badge);
      } else if (choice.mapWarning) {
        const badge = document.createElement("span");
        badge.className = "choice-warn-badge";
        badge.textContent = "⚠ Map Warns";
        mapRef.appendChild(badge);
      }

      const chooseBtn = document.createElement("button");
      chooseBtn.type = "button";
      chooseBtn.className = "choose-path-btn";
      chooseBtn.innerHTML = `<span>Take ${choice.direction}</span><span aria-hidden="true">→</span>`;
      chooseBtn.addEventListener("click", () => handleChoice(choice));

      footer.appendChild(mapRef);
      footer.appendChild(chooseBtn);

      card.appendChild(imgWrap);
      card.appendChild(footer);
      dom.choicesGrid.appendChild(card);
    });

    // Right map & margin note
    dom.marginNoteText.textContent = step.mapNote;
    dom.mapMarginNote.className = `map-margin-note urgency-${step.mapUrgency}`;
    renderParchmentMap(step);
  }

  /* -------------------- DYNAMIC TOLKIEN MAP SVG OVERLAY -------------------- */

  function renderParchmentMap(currentStep) {
    const svg = dom.mapSvg;
    svg.innerHTML = "";

    // Defs for ink glow and silver glow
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

    // 1. Draw full faint trunk path across all steps up to the Ash-Spire
    for (let i = 0; i < STEPS.length; i++) {
      const from = STEPS[i].mapNode;
      const to = i + 1 < STEPS.length ? STEPS[i + 1].mapNode : CONFIG.goalNode;
      const isDone = STEPS[i].id < currentStep.id;
      const midX = (from.x + to.x) / 2 + (i % 2 === 0 ? -18 : 18);
      const midY = (from.y + to.y) / 2;

      const d = `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;
      gRoutes.appendChild(
        svgEl("path", {
          d,
          fill: "none",
          stroke: isDone ? "#4d351f" : "rgba(77, 53, 31, 0.34)",
          "stroke-width": isDone ? "3.2" : "2.2",
          "stroke-dasharray": isDone ? "none" : "5 7",
          "stroke-linecap": "round"
        })
      );
    }

    // 2. Draw current step's two branching trails & map annotations
    const origin = currentStep.mapNode;
    currentStep.choices.forEach((choice) => {
      const bp = choice.mapBranchPoint;
      const ctrlX = (origin.x + bp.x) / 2 + (bp.x < origin.x ? -26 : 26);
      const ctrlY = (origin.y + bp.y) / 2 + 12;
      const branchD = `M ${origin.x} ${origin.y} Q ${ctrlX} ${ctrlY} ${bp.x} ${bp.y}`;

      if (choice.mapRecommended) {
        // Glowing silver trail beneath
        gRoutes.appendChild(
          svgEl("path", {
            d: branchD,
            fill: "none",
            stroke: "#72b7d4",
            "stroke-width": "7",
            "stroke-opacity": "0.35",
            "stroke-linecap": "round",
            filter: "url(#silverGlow)"
          })
        );
        gRoutes.appendChild(
          svgEl("path", {
            d: branchD,
            fill: "none",
            stroke: "#23546b",
            "stroke-width": "3.2",
            "stroke-dasharray": "7 5",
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
            "stroke-dasharray": choice.mapWarning ? "4 5" : "6 5",
            "stroke-linecap": "round"
          })
        );
      }

      // Waypoint marker at branch end
      if (choice.mapRecommended) {
        gNodes.appendChild(
          svgEl("circle", {
            cx: bp.x,
            cy: bp.y,
            r: "12",
            fill: "rgba(159, 212, 232, 0.38)",
            stroke: "#23546b",
            "stroke-width": "1.6",
            filter: "url(#silverGlow)"
          })
        );
        gNodes.appendChild(
          svgEl(
            "text",
            {
              x: bp.x,
              y: bp.y + 5,
              "text-anchor": "middle",
              "font-size": "15",
              fill: "#1a465b",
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
            r: "10",
            fill: "rgba(181, 59, 42, 0.18)",
            stroke: "#8f2e22",
            "stroke-width": "1.6"
          })
        );
        gNodes.appendChild(
          svgEl(
            "text",
            {
              x: bp.x,
              y: bp.y + 4.5,
              "text-anchor": "middle",
              "font-size": "12",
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
            r: "6.5",
            fill: "#e8d8b7",
            stroke: "#5c4228",
            "stroke-width": "2"
          })
        );
      }

      // Parchment callout plaque for branch label
      const isLeft = bp.x < origin.x;
      const boxW = 166;
      const boxH = 44;
      const boxX = Math.max(16, Math.min(600 - boxW - 16, bp.x - boxW / 2 + (isLeft ? -8 : 8)));
      const boxY = bp.y - 58;

      gLabels.appendChild(
        svgEl("rect", {
          x: boxX,
          y: boxY,
          width: boxW,
          height: boxH,
          rx: "6",
          fill: choice.mapRecommended
            ? "rgba(232, 243, 247, 0.92)"
            : choice.mapWarning
              ? "rgba(247, 229, 222, 0.92)"
              : "rgba(242, 230, 204, 0.92)",
          stroke: choice.mapRecommended ? "#2d647d" : choice.mapWarning ? "#8f2e22" : "#7c5e3a",
          "stroke-width": choice.mapRecommended ? "1.8" : "1.2"
        })
      );

      gLabels.appendChild(
        svgEl(
          "text",
          {
            x: boxX + boxW / 2,
            y: boxY + 18,
            "text-anchor": "middle",
            "font-family": "Cinzel, Georgia, serif",
            "font-size": "11.5",
            "font-weight": "700",
            fill: choice.mapRecommended ? "#1a465b" : choice.mapWarning ? "#7d2218" : "#2e1f13"
          },
          `${choice.direction.split(" ")[0].toUpperCase()}: ${choice.mapLabel}`
        )
      );

      gLabels.appendChild(
        svgEl(
          "text",
          {
            x: boxX + boxW / 2,
            y: boxY + 34,
            "text-anchor": "middle",
            "font-family": "Crimson Pro, Georgia, serif",
            "font-size": "12",
            "font-style": "italic",
            fill: choice.mapRecommended ? "#275d75" : choice.mapWarning ? "#8f2e22" : "#5a422b"
          },
          choice.mapRecommended ? `✦ ${choice.mapSublabel}` : choice.mapSublabel
        )
      );
    });

    // 3. Draw past/future step nodes
    STEPS.forEach((step) => {
      const { x, y, name } = step.mapNode;
      const isCurrent = step.id === currentStep.id;
      const isDone = step.id < currentStep.id;

      if (isCurrent) {
        gNodes.appendChild(
          svgEl("circle", {
            cx: x,
            cy: y,
            r: "18",
            fill: "#326d88",
            opacity: "0.35",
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
            "stroke-width": "3"
          })
        );
      } else {
        gNodes.appendChild(
          svgEl("circle", {
            cx: x,
            cy: y,
            r: isDone ? "6.5" : "5.5",
            fill: isDone ? "#4a331e" : "#e9dab8",
            stroke: "#4a331e",
            "stroke-width": "2"
          })
        );
      }

      // Subtle step name under node
      gLabels.appendChild(
        svgEl(
          "text",
          {
            x,
            y: y + 26,
            "text-anchor": "middle",
            "font-family": "Cinzel, Georgia, serif",
            "font-size": isCurrent ? "12.5" : "10.5",
            "font-weight": isCurrent ? "700" : "600",
            fill: isCurrent ? "#1b3644" : "#4a3420",
            filter: "url(#labelShadow)"
          },
          isCurrent ? `YOU ARE HERE · ${name}` : name
        )
      );
    });

    // 4. Draw Ash-Spire goal marker at the top
    const goal = CONFIG.goalNode;
    gNodes.appendChild(
      svgEl("circle", {
        cx: goal.x,
        cy: goal.y,
        r: "14",
        fill: "rgba(232, 243, 247, 0.55)",
        stroke: "#2d5c73",
        "stroke-width": "1.6",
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
        x: goal.x - 84,
        y: goal.y + 18,
        width: 168,
        height: 36,
        rx: "5",
        fill: "rgba(243, 232, 208, 0.9)",
        stroke: "#7c5e3a",
        "stroke-width": "1.2"
      })
    );
    gLabels.appendChild(
      svgEl(
        "text",
        {
          x: goal.x,
          y: goal.y + 33,
          "text-anchor": "middle",
          "font-family": "Cinzel, Georgia, serif",
          "font-size": "12",
          "font-weight": "700",
          fill: "#26190f"
        },
        goal.label.toUpperCase()
      )
    );
    gLabels.appendChild(
      svgEl(
        "text",
        {
          x: goal.x,
          y: goal.y + 47,
          "text-anchor": "middle",
          "font-family": "Crimson Pro, Georgia, serif",
          "font-size": "11",
          "font-style": "italic",
          fill: "#4b3826"
        },
        goal.sublabel
      )
    );

    svg.appendChild(gRoutes);
    svg.appendChild(gNodes);
    svg.appendChild(gLabels);
  }

  /* -------------------- CHOICE HANDLING & LOOP-BACK -------------------- */

  function handleChoice(choice) {
    if (!state.started || state.finished) return;

    closeInspectModal();

    // Track trust vs. autonomy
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
        triggerExhaustionEnding();
        return;
      }

      const targetStep = getStepById(choice.loopToStepId);
      state.pendingLoopTargetId = targetStep.id;
      state.pausedForModal = true;

      dom.loopHeadline.textContent = choice.loopHeadline;
      dom.loopMessage.textContent = choice.loopMessage;
      dom.loopPenaltyTag.textContent = `−${CONFIG.wrongChoiceTimePenalty}s · Returned to ${targetStep.region}`;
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

    if (choice.outcome === "complete") {
      state.completedSteps.add(state.currentStepId);
      triggerPrototypeComplete();
    }
  }

  function continueAfterLoop() {
    dom.loopOverlay.hidden = true;
    state.pausedForModal = false;

    const targetId = state.pendingLoopTargetId || 1;
    state.currentStepId = targetId;
    state.revisitedStepId = targetId;
    state.lastToast = "Your legs ache from the detour. Trust your eyes as much as the parchment.";
    renderStep();
  }

  /* -------------------- INSPECT ZOOM MODAL -------------------- */

  function openInspectModal(choice) {
    if (!state.started || state.finished) return;
    state.inspectedChoice = choice;
    state.inspectCount += 1;
    state.inspectStartMs = performance.now();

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
    dom.inspectChooseBtn.textContent = `Take ${choice.direction} →`;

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

  /* -------------------- ENDINGS & LEDGER -------------------- */

  function populateLedger() {
    const stats = [
      { label: "Time Remaining", value: formatTime(state.remainingSeconds) },
      { label: "Obeyed the Map", value: `${state.mapFollowedCount} time${state.mapFollowedCount === 1 ? "" : "s"}` },
      { label: "Trusted Your Eyes", value: `${state.mapDefiedCount} time${state.mapDefiedCount === 1 ? "" : "s"}` },
      {
        label: "Loop-Back Detours",
        value: state.loopsCount === 0 ? "None" : `${state.loopsCount} (−${state.loopsCount * CONFIG.wrongChoiceTimePenalty}s)`
      },
      {
        label: "Close Inspections",
        value: `${state.inspectCount} (${Math.round(state.inspectTotalSeconds)}s spent looking)`
      },
      { label: "Steps Cleared", value: `${state.completedSteps.size} / ${STEPS.length}` }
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

  function triggerPrototypeComplete() {
    state.finished = true;
    stopTimer();
    closeInspectModal();

    dom.endKicker.textContent = "3-Step UI Prototype Complete";
    dom.endTitle.textContent = "Beyond the Misty Gorge";
    dom.endNarrative.textContent =
      "You ascend the unburned stone stairs through quiet wildflowers. Far above, cool silver mist curls around the Ash-Spire—not smoke, not flame. Whoever inked your map did not want you taking this road.";

    populateLedger();
    dom.endOverlay.hidden = false;
  }

  function triggerExhaustionEnding() {
    state.finished = true;
    stopTimer();
    closeInspectModal();
    dom.loopOverlay.hidden = true;

    dom.endKicker.textContent = "Strength Spent · 00:00";
    dom.endTitle.textContent = "Swallowed by the Silver Mist";
    dom.endNarrative.textContent =
      "Your knees buckle beside the trail as the last of your strength drains away. You wait for the roar of a dragon, for flame in the sky—yet the mountains stay silent. Only the soft, measured click of silver hooves approaches through the mist.";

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
    dom.inspectOverlay.hidden = true;

    updateTimerUI();
    renderStep();
    startTimer();
  }

  function initIntro() {
    dom.introSeal.textContent = CONFIG.intro.sealText;
    dom.introHeading.textContent = CONFIG.intro.heading;
    dom.introBody.innerHTML = CONFIG.intro.body.map((p) => `<p>${p}</p>`).join("");
    dom.startBtn.textContent = CONFIG.intro.cta;

    updateTimerUI();
    renderStep();
  }

  // Event Listeners
  dom.startBtn.addEventListener("click", resetGame);
  dom.restartBtn.addEventListener("click", resetGame);
  dom.loopContinueBtn.addEventListener("click", continueAfterLoop);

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
    if (e.key === "Escape" && !dom.inspectOverlay.hidden) {
      closeInspectModal();
    }
  });

  initIntro();
})();
