/**
 * G1111: Coral Manometer - Bootstrap & State Controller
 */
(() => {
  const canvas = document.getElementById("game-canvas");
  const hud = document.getElementById("hud");
  const hudBottom = document.getElementById("hud-bottom");
  const hudLevel = document.getElementById("hud-level");
  const hudObjective = document.getElementById("hud-objective");
  const hudChargeBar = document.getElementById("hud-charge-bar");
  const hudChargeText = document.getElementById("hud-charge-text");
  const hudHullBar = document.getElementById("hud-hull-bar");
  const hudHullText = document.getElementById("hud-hull-text");
  const hudTanks = document.getElementById("hud-tanks");
  const hudEqPill = document.getElementById("hud-eq-pill");
  const hudEqStatus = document.getElementById("hud-eq-status");

  const overlays = {
    menu: document.getElementById("menu-overlay"),
    instructions: document.getElementById("instructions-overlay"),
    pause: document.getElementById("pause-overlay"),
    levelComplete: document.getElementById("level-complete-overlay"),
    victory: document.getElementById("victory-overlay"),
    gameover: document.getElementById("gameover-overlay"),
  };

  const lcTitle = document.getElementById("lc-title");
  const lcStats = document.getElementById("lc-stats");
  const victoryStats = document.getElementById("victory-stats");
  const goTitle = document.getElementById("go-title");
  const goReason = document.getElementById("go-reason");

  const btnSelect1 = document.getElementById("btn-select-1");
  const btnSelect2 = document.getElementById("btn-select-2");
  const btnAudio = document.getElementById("btn-audio");

  const audio = new window.CoralAudio();
  const UNLOCK_KEY = "coral_manometer_unlocked_level";
  let unlockedLevel = Math.max(0, parseInt(localStorage.getItem(UNLOCK_KEY) || "0", 10) || 0);
  let selectedLevel = 0;
  let instructionsReturnState = "MENU";

  function hideAllOverlays() {
    Object.values(overlays).forEach((el) => el.classList.add("hidden"));
  }

  function showHUD(visible) {
    hud.classList.toggle("hidden", !visible);
    hudBottom.classList.toggle("hidden", !visible);
  }

  function updateLevelSelectUI() {
    const level2Locked = unlockedLevel < 1;
    btnSelect1.classList.toggle("active", selectedLevel === 0);
    btnSelect2.classList.toggle("active", selectedLevel === 1 && !level2Locked);
    btnSelect2.disabled = level2Locked;
    btnSelect2.classList.toggle("locked", level2Locked);
    btnSelect2.textContent = level2Locked
      ? "🔒 02 · Abyssal Conduit (Clear 01)"
      : "02 · Abyssal Conduit";
  }

  let lastTanksHTML = "";
  let lastObjective = "";

  function updateHUD(data) {
    hudLevel.textContent = data.level.sector;
    if (lastObjective !== data.level.objective) {
      lastObjective = data.level.objective;
      hudObjective.textContent = lastObjective;
    }

    const chargePct = Math.round(data.charge);
    hudChargeBar.style.width = `${chargePct}%`;
    hudChargeText.textContent = `${chargePct}%`;

    const hullPct = Math.round(data.hull);
    hudHullBar.style.width = `${hullPct}%`;
    hudHullText.textContent = `${hullPct}%`;

    hudEqPill.classList.toggle("balanced", data.balanced);
    hudEqStatus.textContent = data.balanced ? "BALANCED" : "UNBALANCED";

    const nextTanksHTML = data.tanks
      .map((t) => {
        const p = Math.round(t.pressure);
        const danger = p < data.safeMin || p > data.safeMax;
        const warn = !danger && (p < data.safeMin + 6 || p > data.safeMax - 6);
        const cls = danger ? "danger" : warn ? "warn" : "";
        return `<div class="tank-chip ${cls}"><span class="tank-dot" style="background:${t.color}"></span>${t.id}: ${p} BAR</div>`;
      })
      .join("");
    if (nextTanksHTML !== lastTanksHTML) {
      lastTanksHTML = nextTanksHTML;
      hudTanks.innerHTML = nextTanksHTML;
    }
  }

  const engine = new window.CoralEngine(canvas, audio, {
    onHUDUpdate: updateHUD,
    onPauseToggle: () => {
      if (engine.state === "PLAYING") pauseGame();
      else if (engine.state === "PAUSED") resumeGame();
    },
    onRestart: () => restartLevel(),
    onLevelComplete: (level, elapsed) => {
      if (level.id === 1 && unlockedLevel < 1) {
        unlockedLevel = 1;
        localStorage.setItem(UNLOCK_KEY, "1");
        updateLevelSelectUI();
      }
      hideAllOverlays();
      lcTitle.textContent = `Sector 0${level.id} Cleared`;
      lcStats.textContent = `${level.name} equalized in ${elapsed.toFixed(1)}s. Sector 02 unlocked!`;
      overlays.levelComplete.classList.remove("hidden");
    },
    onVictory: (elapsed) => {
      hideAllOverlays();
      engine._spawnBurst(640, 320, "#4dffb8", 40);
      engine._spawnBurst(640, 320, "#2cf6e8", 35);
      engine.shockwaves.push({ x: 640, y: 320, r: 24, alpha: 0.95, color: "#4dffb8" });
      victoryStats.textContent = `Successfully completed all levels in ${elapsed.toFixed(1)}s! Both Coral Manometer sectors are stabilized.`;
      overlays.victory.classList.remove("hidden");
    },
    onGameOver: (title, reason) => {
      hideAllOverlays();
      goTitle.textContent = title;
      goReason.textContent = reason;
      overlays.gameover.classList.remove("hidden");
    },
  });

  function startGame(index = selectedLevel) {
    audio.unlock();
    selectedLevel = index;
    updateLevelSelectUI();
    engine.loadLevel(index);
    engine.setState("PLAYING");
    hideAllOverlays();
    showHUD(true);
  }

  function pauseGame() {
    engine.setState("PAUSED");
    hideAllOverlays();
    overlays.pause.classList.remove("hidden");
  }

  function resumeGame() {
    engine.setState("PLAYING");
    hideAllOverlays();
    showHUD(true);
  }

  function restartLevel() {
    audio.unlock();
    engine.loadLevel(engine.levelIndex);
    engine.setState("PLAYING");
    hideAllOverlays();
    showHUD(true);
  }

  function showMenu() {
    engine.setState("MENU");
    hideAllOverlays();
    showHUD(false);
    overlays.menu.classList.remove("hidden");
  }

  function showInstructions(fromState) {
    instructionsReturnState = fromState;
    engine.setState("INSTRUCTIONS");
    hideAllOverlays();
    overlays.instructions.classList.remove("hidden");
  }

  // Bind UI buttons
  document.getElementById("btn-play").addEventListener("click", () => startGame(selectedLevel));
  document.getElementById("btn-instructions").addEventListener("click", () => showInstructions("MENU"));
  document.getElementById("btn-inst-back").addEventListener("click", () => {
    if (instructionsReturnState === "PAUSED") pauseGame();
    else showMenu();
  });
  document.getElementById("btn-inst-play").addEventListener("click", () => startGame(selectedLevel));

  btnSelect1.addEventListener("click", () => { selectedLevel = 0; updateLevelSelectUI(); });
  btnSelect2.addEventListener("click", () => {
    if (unlockedLevel < 1) return;
    selectedLevel = 1;
    updateLevelSelectUI();
  });

  document.getElementById("btn-pause").addEventListener("click", () => {
    if (engine.state === "PLAYING") pauseGame();
  });
  document.getElementById("btn-restart").addEventListener("click", restartLevel);
  document.getElementById("btn-resume").addEventListener("click", resumeGame);
  document.getElementById("btn-pause-restart").addEventListener("click", restartLevel);
  document.getElementById("btn-pause-instructions").addEventListener("click", () => showInstructions("PAUSED"));
  document.getElementById("btn-pause-menu").addEventListener("click", showMenu);

  document.getElementById("btn-next-level").addEventListener("click", () => startGame(engine.levelIndex + 1));
  document.getElementById("btn-lc-replay").addEventListener("click", restartLevel);
  document.getElementById("btn-victory-replay").addEventListener("click", () => startGame(0));
  document.getElementById("btn-victory-menu").addEventListener("click", showMenu);
  document.getElementById("btn-retry").addEventListener("click", restartLevel);
  document.getElementById("btn-go-menu").addEventListener("click", showMenu);

  btnAudio.addEventListener("click", () => {
    audio.unlock();
    const muted = audio.toggleMute();
    btnAudio.textContent = muted ? "🔇" : "🔊";
  });

  // Load level 0 in background so menu shows a live bioluminescent reef
  updateLevelSelectUI();
  engine.loadLevel(0);

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    engine.update(dt);
    engine.render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
