/* All application screens below are illustrative local state. No network calls,
   application integrations, source edits, or real writes occur in this preview. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const demo = $("demo");
  const workspace = demo.querySelector(".demo-workspace");
  const stages = [
    {
      caption: "Describe the outcome",
      duration: 3800,
      status: "Ready",
      verdict: "UNTESTED",
      result: "Your objective. A reviewable plan.\nEvidence before confidence.",
      action: "Review workflow",
      next: 1,
    },
    {
      caption: "Prepare a reviewable workflow",
      duration: 3100,
      status: "Preparing",
      verdict: "UNTESTED",
      result: "Create one task. Refresh the UI.\nRead saved state separately.",
      action: "Review execution approval",
      next: 2,
    },
    {
      caption: "Developer approves execution",
      duration: 3600,
      status: "Approval",
      verdict: "UNTESTED",
      result: "One synthetic submission.\nBoth required evidence sources.",
      action: "Approve simulated execution",
      next: 3,
    },
    {
      caption: "The application reports success",
      duration: 4200,
      status: "Checking",
      verdict: "CHECKING",
      result:
        "The screen looks successful.\nSaved-state evidence is still pending.",
      action: "Inspect independent evidence",
      next: 4,
    },
    {
      caption: "Independently read saved state",
      duration: 3800,
      status: "Reading",
      verdict: "CHECKING",
      result:
        "Refresh observed: one visible task.\nIndependent observer: reading records…",
      action: "Reveal saved-state result",
      next: 5,
    },
    {
      caption: "Two saved records. Verification fails.",
      duration: 6500,
      status: "Mismatch",
      verdict: "FAIL",
      result:
        "Expected 1 record. Observed 2.\nThe saved count violates the contract.",
      action: "See developer repair",
      next: 6,
    },
    {
      caption: "Developer repairs the extra insert",
      duration: 5000,
      status: "Repair",
      verdict: "FAIL",
      result:
        "The developer repairs the app.\nThe expected outcome stays unchanged.",
      action: "Retest the same contract",
      next: 7,
    },
    {
      caption: "Retest. Same contract, fresh fixture.",
      duration: 4300,
      status: "Retesting",
      verdict: "CHECKING",
      result:
        "Fresh fixture and separate approval.\nStill expecting exactly one record.",
      action: "Review fresh retest evidence",
      next: 8,
    },
    {
      caption: "Required evidence matches. Verification passes.",
      duration: 7000,
      status: "Verified",
      verdict: "PASS",
      result:
        "1 visible task. 1 matching saved record.\nPASS for this declared workflow.",
      action: "Replay the walkthrough",
      next: 0,
    },
  ];
  let stage = 0;
  let elapsed = 0;
  let playing = false;
  let started = false;
  let lastFrame = 0;
  let userPaused = reducedMotion.matches;
  let autoSuspended = false;
  let animationFrame;
  const taskTitle = "Publish launch notes";
  const objective = "Create one task. Verify it saves exactly once.";
  const fullDuration = stages.reduce((sum, item) => sum + item.duration, 0);

  function animateText() {
    const objectiveLength =
      stage === 0 && !reducedMotion.matches
        ? Math.min(
            objective.length,
            Math.floor(Math.max(0, elapsed - 150) / 43),
          )
        : objective.length;
    $("objective-text").textContent =
      objective.slice(0, objectiveLength) || "\u00a0";
    $("objective-text").classList.toggle(
      "typing-caret",
      playing && stage === 0 && objectiveLength < objective.length,
    );
    if (stage === 3 && !reducedMotion.matches) {
      const length = Math.min(
        taskTitle.length,
        Math.floor(Math.max(0, elapsed - 100) / 45),
      );
      $("typed-task").textContent = taskTitle.slice(0, length) || "\u00a0";
      $("typed-task").classList.toggle(
        "typing-caret",
        playing && length < taskTitle.length,
      );
      const submitted = elapsed >= 1450;
      $("task-list").hidden = !submitted;
      $("app-toast").hidden = !submitted;
      $("sidebar-count").textContent = submitted ? "1" : "0";
    }
    const prior = stages
      .slice(0, stage)
      .reduce((sum, item) => sum + item.duration, 0);
    $("playback-progress").style.width =
      `${Math.min(100, ((prior + elapsed) / fullDuration) * 100)}%`;
  }

  function setCheck(id, state) {
    const node = $(id);
    node.className = state;
    const index = ["check-plan", "check-ui", "check-saved"].indexOf(id);
    node.querySelector(".check-node").textContent =
      state === "done" ? "✓" : state === "failed" ? "!" : String(index + 1);
  }

  function render() {
    const current = stages[stage];
    workspace.dataset.stage = String(stage);
    $("stage-number").textContent =
      `${String(stage + 1).padStart(2, "0")} / 09`;
    $("stage-caption").textContent = current.caption;
    $("panel-status").textContent = current.status;
    $("verdict").textContent = current.verdict;
    $("verdict").className =
      `verdict ${current.verdict === "FAIL" ? "fail" : current.verdict === "PASS" ? "pass" : "neutral"}`;
    $("result-description").textContent = current.result;
    $("result-description").style.whiteSpace = "pre-line";
    $("approval-button").firstChild.textContent = `${current.action} `;
    $("approval-note").textContent =
      stage === 2
        ? "Simulated approval. No real writes occur."
        : stage === 7
          ? "Fresh synthetic marker · create-task.v1"
          : stage === 8
            ? "Checks passed. Broader app health is untested."
            : "Simulation only. No application writes.";
    $("typed-task").textContent =
      stage >= 3 ? taskTitle : "What needs to get done?";
    $("typed-task").classList.remove("typing-caret");
    const hasTask = stage >= 3;
    $("task-list").hidden = false;
    $("task-list").innerHTML = hasTask
      ? '<div class="saved-task-row"><span class="task-checkbox" aria-hidden="true"></span>Publish launch notes<span class="task-owner">HJ</span></div>'
      : '<div class="empty-tasks"><span class="empty-check" aria-hidden="true">✓</span><p>A clean slate.</p><span>Your next big thing starts with one task.</span></div>';
    $("sidebar-count").textContent = hasTask ? "1" : "0";
    $("app-toast").hidden = stage !== 3;
    const savedPeek = $("saved-state-peek");
    savedPeek.hidden = ![4, 5, 7, 8].includes(stage);
    savedPeek.classList.toggle("has-mismatch", stage === 5);
    savedPeek.innerHTML = `<div class="saved-peek-header"><svg aria-hidden="true"><use href="#i-db"/></svg> UserX evidence read <span>${stage === 5 ? "2 RECORDS" : stage === 8 ? "1 RECORD" : "READING"}</span></div><div class="saved-peek-body">${stage === 5 || stage === 8 ? `<div><code>${stage === 8 ? "fresh_01" : "task_01"}</code><span>Publish launch notes</span><b>saved</b></div>${stage === 5 ? '<div class="duplicate-record"><code>task_02</code><span>Publish launch notes</span><b>extra</b></div>' : ""}` : "<p>Reading separately authorized saved state…</p>"}</div>`;
    $("repair-editor").hidden = stage !== 6;
    $("app-footnote").textContent =
      stage >= 7
        ? "Fresh fixture · unchanged logical contract"
        : "Disposable app · synthetic data";
    $("app-add").disabled = stage >= 3 && stage !== 7;
    setCheck("check-plan", stage >= 2 ? "done" : stage === 1 ? "active" : "");
    setCheck(
      "check-ui",
      stage >= 4 && stage !== 7
        ? "done"
        : stage === 3 || stage === 7
          ? "active"
          : "",
    );
    setCheck(
      "check-saved",
      stage === 8
        ? "done"
        : stage === 5 || stage === 6
          ? "failed"
          : stage === 4 || stage === 7
            ? "active"
            : "",
    );
    $("ui-description").textContent =
      stage >= 4 && stage !== 7
        ? "MATCH · 1 visible task after refresh"
        : stage === 7
          ? "Refresh the new fixture"
          : "Expect exactly one task";
    $("saved-description").textContent =
      stage === 8
        ? "MATCH · 1 matching saved record"
        : stage === 5 || stage === 6
          ? "MISMATCH · 2 saved records, expected 1"
          : stage === 4 || stage === 7
            ? "Separate authorized read in progress…"
            : "Expect exactly one matching record";
    const cursorLabel = workspace.querySelector(".demo-cursor span");
    cursorLabel.textContent = [0, 2, 3, 6, 7].includes(stage)
      ? "Developer"
      : "UserX";
    positionCursor();
    animateText();
  }

  function positionCursor() {
    // Position against rendered controls so the cursor also lands correctly on mobile.
    const targets = [
      "objective-text",
      "check-plan",
      "approval-button",
      "app-add",
      "saved-state-peek",
      "saved-state-peek",
      "repair-editor",
      "approval-button",
      "verdict",
    ];
    const bounds = workspace.getBoundingClientRect();
    const target = $(targets[stage]).getBoundingClientRect();
    const cursor = workspace.querySelector(".demo-cursor");
    cursor.style.left = `${Math.min(bounds.width - 65, Math.max(10, target.left - bounds.left + target.width * 0.72))}px`;
    cursor.style.top = `${Math.min(bounds.height - 35, Math.max(10, target.top - bounds.top + target.height * 0.5))}px`;
  }

  window.addEventListener("resize", () =>
    requestAnimationFrame(positionCursor),
  );

  function updatePlayback() {
    demo.classList.toggle("is-paused", !playing);
    $("play-pause").setAttribute(
      "aria-label",
      playing ? "Pause demonstration" : "Play demonstration",
    );
    $("play-pause").innerHTML = playing
      ? '<span class="pause-glyph" aria-hidden="true">Ⅱ</span>'
      : '<svg aria-hidden="true"><use href="#i-play"/></svg>';
    for (const animation of demo.getAnimations({ subtree: true })) {
      if (playing) animation.play();
      else animation.pause();
    }
  }

  function pause(fromUser = false) {
    playing = false;
    if (fromUser) userPaused = true;
    cancelAnimationFrame(animationFrame);
    updatePlayback();
    $("objective-text").classList.remove("typing-caret");
    $("typed-task").classList.remove("typing-caret");
  }

  function play() {
    if (stage === 8 && elapsed >= stages[8].duration) {
      stage = 0;
      elapsed = 0;
      render();
    }
    started = true;
    userPaused = false;
    autoSuspended = false;
    playing = true;
    lastFrame = performance.now();
    updatePlayback();
    cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame(tick);
  }

  function showStage(next, manual = false) {
    if (manual) pause(true);
    stage = next;
    elapsed = manual ? Math.min(2000, stages[next].duration) : 0;
    render();
    if (!playing) {
      // Freeze stage entrances too, so paused playback is completely still.
      requestAnimationFrame(() => {
        if (!playing)
          for (const animation of demo.getAnimations({ subtree: true }))
            animation.finish();
      });
    }
  }

  function tick(now) {
    if (!playing) return;
    elapsed += Math.min(now - lastFrame, 100);
    lastFrame = now;
    if (elapsed >= stages[stage].duration) {
      if (stage === 8) {
        elapsed = stages[8].duration;
        animateText();
        pause();
        return;
      }
      showStage(stage + 1);
    }
    animateText();
    animationFrame = requestAnimationFrame(tick);
  }

  $("play-pause").addEventListener("click", () =>
    playing ? pause(true) : play(),
  );
  $("replay").addEventListener("click", () => {
    pause();
    showStage(0);
    if (!reducedMotion.matches) play();
    else {
      elapsed = 2000;
      render();
    }
  });
  $("next-step").addEventListener("click", () =>
    showStage((stage + 1) % stages.length, true),
  );
  $("approval-button").addEventListener("click", () =>
    showStage(stages[stage].next, true),
  );
  $("app-add").addEventListener("click", () =>
    showStage(stage === 7 ? 8 : stage >= 2 ? 3 : 2, true),
  );
  $("watch-demo").addEventListener("click", () => {
    demo.scrollIntoView({
      behavior: reducedMotion.matches ? "instant" : "smooth",
      block: "center",
    });
    demo.focus({ preventScroll: true });
    showStage(0);
    play();
  });
  reducedMotion.addEventListener("change", (event) => {
    if (event.matches) {
      pause(true);
      elapsed = 2000;
      render();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) {
      autoSuspended = true;
      pause();
    } else if (!document.hidden && autoSuspended && !userPaused) play();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          !started &&
          !reducedMotion.matches &&
          !userPaused
        )
          play();
        else if (!entry.isIntersecting && playing) {
          autoSuspended = true;
          pause();
        } else if (
          entry.isIntersecting &&
          autoSuspended &&
          !userPaused &&
          !document.hidden
        )
          play();
      },
      { threshold: 0.25 },
    ).observe(demo);
  }
  elapsed = reducedMotion.matches ? 2000 : 0;
  render();
  updatePlayback();

  const menuButton = document.querySelector(".menu-toggle");
  const menu = $("mobile-nav");
  function closeMenu(returnFocus = false) {
    menu.hidden = true;
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open menu");
    if (returnFocus) menuButton.focus();
  }
  menuButton.addEventListener("click", () => {
    const open = menu.hidden;
    menu.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) closeMenu(true);
  });
  document.addEventListener("click", (event) => {
    if (!menu.hidden && !event.target.closest(".site-header")) closeMenu();
  });
  window
    .matchMedia("(min-width: 821px)")
    .addEventListener("change", (event) => {
      if (event.matches) closeMenu();
    });

  const cases = {
    duplicate: {
      label: "THE HIDDEN DUPLICATE",
      title: "One click.<br>Two records.",
      description:
        "The task appears once. The success message looks good. An independent saved-state read reveals the extra record.",
      scope: "Included synthetic task demo · controlled duplicate mode",
      anchor: "duplicates",
      toast: "Task created successfully",
      task: "Publish launch notes",
      records: [
        ["task_01", "saved"],
        ["task_02", "duplicate"],
      ],
      expected: "count = 1",
      observed: "observed = 2",
      conclusion: "Two saved records. One expected.",
      query: "READ / tasks · fresh fixture",
    },
    data: {
      label: "THE WRONG SAVED VALUE",
      title: "Right screen.<br>Wrong data.",
      description:
        "A task was created, but the stored fields do not meet the contract. Compare the actual saved value with the expected title, owner or project.",
      scope: "Synthetic saved-field controls · reviewed application adapters",
      anchor: "saved-data",
      toast: "Task created successfully",
      task: "Publish launch notes",
      records: [
        ["expected", "project_A"],
        ["saved", "project_B"],
      ],
      expected: "project = A",
      observed: "observed = B",
      conclusion: "The saved project does not match.",
      query: "READ / tasks · scoped observer",
    },
    trace: {
      label: "THE PROCESSING MISMATCH",
      title: "Processed.<br>But saved wrong.",
      description:
        "Trace completes a meeting-processing workflow. A separate saved-state observer finds a summary that contradicts the declared expectation.",
      scope: "Trace local founder evaluation · controlled summary fault",
      anchor: "trace",
      toast: "Meeting processing complete",
      task: "Launch planning meeting",
      records: [
        ["expected", "summary_A"],
        ["saved", "summary_B"],
      ],
      expected: "summary = A",
      observed: "observed = B",
      conclusion: "Saved summary contradicts the contract.",
      query: "READ / extraction · authorized probe",
    },
  };
  let selectedCase = "duplicate";
  let evidenceView = true;
  function renderCase() {
    const data = cases[selectedCase];
    $("case-label").textContent = data.label;
    $("case-title").innerHTML = data.title;
    $("case-description").textContent = data.description;
    $("case-scope").textContent = data.scope;
    $("case-source").href = `evidence.html#${data.anchor}`;
    $("case-panel").setAttribute("aria-labelledby", `tab-${selectedCase}`);
    document.querySelectorAll("[data-case]").forEach((tab) => {
      const selected = tab.dataset.case === selectedCase;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    $("view-ui").setAttribute("aria-pressed", String(!evidenceView));
    $("view-evidence").setAttribute("aria-pressed", String(evidenceView));
    $("case-visual").innerHTML =
      `<div class="mini-sources"><div class="mini-source"><div class="mini-source-top"><svg aria-hidden="true"><use href="#i-window"/></svg>Refreshed screen</div><div class="mini-ui"><div class="mini-toast">✓ ${data.toast}</div><div class="mini-task"><span aria-hidden="true"></span>${data.task}</div></div></div><div class="mini-source ${evidenceView ? "fault" : "muted-source"}"><div class="mini-source-top"><svg aria-hidden="true"><use href="#i-db"/></svg>Saved-state evidence</div>${evidenceView ? `<div class="mini-data">${data.records.map(([key, value], index) => `<div class="mini-data-line"><span>${key}</span><span${index === 1 ? ' class="wrong"' : ""}>${value}</span></div>`).join("")}<p>${data.expected}<br>${data.observed}</p></div>` : '<div class="obscured-state">Not checked</div>'}</div></div><div class="comparison-result"><span class="${evidenceView ? "fail-stamp" : ""}">${evidenceView ? "FAIL" : "UI ONLY"}</span><b>${evidenceView ? data.conclusion : "Looks successful. Saved state is unknown."}</b></div>`;
  }
  const tabs = [...document.querySelectorAll("[data-case]")];
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      selectedCase = tab.dataset.case;
      renderCase();
    });
    tab.addEventListener("keydown", (event) => {
      let target;
      if (event.key === "ArrowRight") target = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft")
        target = (index + tabs.length - 1) % tabs.length;
      if (event.key === "Home") target = 0;
      if (event.key === "End") target = tabs.length - 1;
      if (target !== undefined) {
        event.preventDefault();
        tabs[target].click();
        tabs[target].focus();
      }
    });
  });
  $("view-ui").addEventListener("click", () => {
    evidenceView = false;
    renderCase();
  });
  $("view-evidence").addEventListener("click", () => {
    evidenceView = true;
    renderCase();
  });
  renderCase();

  $("copy-checksum").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(
        "cc13bbbb5f547972e88448edaba11cfff16d5104aabc1f11f16bb173ca58650f",
      );
      $("copy-status").textContent = "Copied.";
    } catch {
      $("copy-status").textContent = "Select and copy the hash above.";
    }
  });
})();
