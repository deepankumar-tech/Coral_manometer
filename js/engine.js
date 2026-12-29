/**
 * G1111: Coral Manometer - Core Game Engine & Renderer
 * Handles physics, AABB collisions, linked tank pressure simulation,
 * rail charge restrictions, calcifying tide barriers, particles, and rendering.
 */
class CoralEngine {
  constructor(canvas, audio, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.audio = audio;
    this.callbacks = callbacks || {};

    this.W = 1280;
    this.H = 720;
    this.time = 0;

    this.levelIndex = 0;
    this.level = null;
    this.state = "MENU"; // MENU, INSTRUCTIONS, PLAYING, PAUSED, LEVEL_COMPLETE, VICTORY, GAME_OVER

    // Player physics state
    this.player = {
      x: 100,
      y: 500,
      w: 32,
      h: 46,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      onRail: false,
      charge: 100,
      hull: 100,
      invuln: 0,
      bobPhase: 0,
      walkPhase: 0,
      interactTimer: 0,
    };

    this.keys = new Set();
    this.mouse = { x: 0, y: 0, hoveredNode: null };

    // Dynamic runtime copies
    this.tanks = [];
    this.nodes = [];
    this.platforms = [];
    this.barriers = [];
    this.chargePearls = [];
    this.bubbles = [];
    this.particles = [];
    this.plankton = [];
    this.kelp = [];
    this.shockwaves = [];
    this.shake = 0;
    this.balanced = false;
    this.wasBalanced = false;
    this.criticalAlert = false;
    this.railConflict = false;
    this.conflictRails = new Set();
    this.warningTimer = 0;
    this.tideY = 700;
    this.tideClosed = false;
    this.elapsed = 0;

    this._initAmbientBubbles();
    this._initReefDecor();
    this._bindInputs();
  }

  _initReefDecor() {
    this.plankton = [];
    for (let i = 0; i < 36; i++) {
      this.plankton.push({
        x: Math.random() * this.W,
        y: Math.random() * (this.H - 90),
        r: 1 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        speed: 6 + Math.random() * 14,
        color: i % 3 === 0 ? "#4dffb8" : i % 3 === 1 ? "#2cf6e8" : "#ff9aa2",
      });
    }
    this.kelp = [
      { x: 48, h: 120, color: "#159a8a" },
      { x: 160, h: 95, color: "#18b5a0" },
      { x: 390, h: 110, color: "#127a7a" },
      { x: 560, h: 85, color: "#1db89f" },
      { x: 895, h: 115, color: "#158f88" },
      { x: 1090, h: 130, color: "#1cc2a8" },
      { x: 1230, h: 105, color: "#147a7d" },
    ];
  }

  _initAmbientBubbles() {
    this.bubbles = [];
    for (let i = 0; i < 42; i++) {
      this.bubbles.push({
        x: Math.random() * this.W,
        y: Math.random() * this.H,
        r: 1.5 + Math.random() * 4.5,
        speed: 14 + Math.random() * 34,
        drift: Math.random() * Math.PI * 2,
        alpha: 0.14 + Math.random() * 0.28,
      });
    }
  }

  _bindInputs() {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);

      if (code === "KeyP" || code === "Escape") {
        if (this.callbacks.onPauseToggle) this.callbacks.onPauseToggle();
      } else if (code === "KeyR" && this.state === "PLAYING") {
        if (this.callbacks.onRestart) this.callbacks.onRestart();
      } else if ((code === "KeyE" || code === "KeyF") && this.state === "PLAYING") {
        this.interactNearestNode(false);
      } else if (code === "KeyQ" && this.state === "PLAYING") {
        this.interactNearestNode(true);
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
    });

    this.canvas.addEventListener("mousemove", (e) => {
      const pt = this._toCanvasCoords(e);
      this.mouse.x = pt.x;
      this.mouse.y = pt.y;
      this.mouse.hoveredNode = this._findNodeAt(pt.x, pt.y, 38);
    });

    this.canvas.addEventListener("mousedown", (e) => {
      this.audio.unlock();
      if (this.state !== "PLAYING") return;
      const pt = this._toCanvasCoords(e);
      const node = this._findNodeAt(pt.x, pt.y, 44);
      if (node) {
        this.activateNode(node, e.button === 2);
      }
    });

    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  _toCanvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.W,
      y: ((e.clientY - rect.top) / rect.height) * this.H,
    };
  }

  _findNodeAt(x, y, radius) {
    if (!this.nodes) return null;
    for (const node of this.nodes) {
      const dx = x - node.x;
      const dy = y - node.y;
      if (Math.hypot(dx, dy) <= radius) return node;
    }
    return null;
  }

  loadLevel(index) {
    this.levelIndex = Math.max(0, Math.min(window.CORAL_LEVELS.length - 1, index));
    const src = window.CORAL_LEVELS[this.levelIndex];
    this.level = src;

    this.tanks = src.tanks.map((t) => ({ ...t }));
    this.nodes = src.nodes.map((n) => ({ ...n }));
    this.platforms = src.platforms.map((p) => ({ ...p }));
    this.barriers = src.barriers.map((b) => ({ ...b, open: false, alpha: 1 }));
    this.chargePearls = src.chargePearls.map((p) => ({ ...p, active: true, respawn: 0 }));
    this.particles = [];
    this.balanced = false;
    this.wasBalanced = false;
    this.criticalAlert = false;
    this.railConflict = false;
    this.conflictRails = new Set();
    this.elapsed = 0;
    this.warningTimer = 0;
    this.tideY = src.tide.baseY;
    this.tideClosed = false;

    this.player.x = src.spawn.x;
    this.player.y = src.spawn.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = 1;
    this.player.onGround = false;
    this.player.onRail = false;
    this.player.charge = 100;
    this.player.hull = 100;
    this.player.invuln = 0;

    this._emitHUD();
  }

  setState(newState) {
    this.state = newState;
  }

  interactNearestNode(isVent) {
    if (!this.level) return;
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;
    let best = null;
    let bestDist = 96;
    for (const node of this.nodes) {
      const d = Math.hypot(px - node.x, py - node.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    if (best) this.activateNode(best, isVent);
  }

  activateNode(node, isVent) {
    this.player.interactTimer = 0.28;
    if (node.kind === "equalizer") {
      const avg = this.tanks.reduce((s, t) => s + t.pressure, 0) / this.tanks.length;
      this.tanks.forEach((t) => {
        t.pressure += (avg - t.pressure) * 0.55;
      });
      this.audio.balanced();
      this._spawnBurst(node.x, node.y, "#4dffb8", 18);
      return;
    }

    // Venting/right-clicking also flips node polarity (+ <-> -) to resolve rail conflicts
    if (isVent && (node.charge === "+" || node.charge === "-")) {
      node.charge = node.charge === "+" ? "-" : "+";
    }

    const tank = this.tanks.find((t) => t.id === node.tankId);
    if (!tank) return;
    const delta = isVent ? node.ventDelta : node.pumpDelta;
    tank.pressure = Math.max(0, Math.min(100, tank.pressure + delta));
    if (isVent) {
      this.audio.vent();
      this._spawnBurst(node.x, node.y, "#ff7e88", 12);
    } else {
      this.audio.pump();
      this._spawnBurst(node.x, node.y, "#2cf6e8", 12);
    }
  }

  _spawnBurst(x, y, color, count) {
    if (this.particles.length > 140) return;
    const n = Math.min(count, 160 - this.particles.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 25,
        r: 2 + Math.random() * 3.5,
        life: 0.4 + Math.random() * 0.45,
        maxLife: 0.85,
        color,
      });
    }
  }

  update(dt) {
    this.time += dt;
    this._updateAmbientBubbles(dt);
    this._updateParticles(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 18);
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += 240 * dt;
      sw.alpha -= 1.6 * dt;
      if (sw.alpha <= 0) this.shockwaves.splice(i, 1);
    }

    if (this.state !== "PLAYING" || !this.level) return;

    this.elapsed += dt;
    this._updateTanks(dt);
    this._updateRailConflicts();
    this._updateTide(dt);
    this._updateDynamicPlatforms(dt);
    this._updateBarriers(dt);
    this._updatePearls(dt);
    this._updatePlayer(dt);
    this._checkExitAndHazards(dt);
    this._emitHUD();
  }

  _updateAmbientBubbles(dt) {
    for (const b of this.bubbles) {
      b.y -= b.speed * dt;
      b.x += Math.sin(this.time * 0.9 + b.drift) * 10 * dt;
      if (b.y < -12) {
        b.y = this.H + 12;
        b.x = Math.random() * this.W;
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 18 * dt; // subtle buoyancy
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  _updateTanks(dt) {
    // Natural drift
    for (const t of this.tanks) {
      t.pressure += t.drift * dt;
    }
    // Linked equalization conduit flow
    for (const link of this.level.links) {
      const a = this.tanks.find((t) => t.id === link.from);
      const b = this.tanks.find((t) => t.id === link.to);
      if (a && b) {
        const diff = a.pressure - b.pressure;
        const flow = diff * link.rate * dt;
        a.pressure -= flow;
        b.pressure += flow;
      }
    }
    // Check safety limits & equalization
    let minP = Infinity;
    let maxP = -Infinity;
    let warn = false;
    for (const t of this.tanks) {
      minP = Math.min(minP, t.pressure);
      maxP = Math.max(maxP, t.pressure);
      if (t.pressure < this.level.safeMin - 5 || t.pressure > this.level.safeMax + 5) {
        this._spawnBurst(t.x, t.y, "#ff4466", 36);
        this.shockwaves.push({ x: t.x, y: t.y, r: 16, alpha: 0.95, color: "#ff4466" });
        this.shake = 12;
        this._triggerGameOver(
          "Pressure Blowout",
          `${t.label} reached ${Math.round(t.pressure)} BAR — exceeded blowout threshold (${this.level.safeMin - 5}–${this.level.safeMax + 5} BAR).`
        );
        return;
      }
      if (t.pressure < this.level.safeMin + 5 || t.pressure > this.level.safeMax - 5) {
        warn = true;
      }
    }

    this.criticalAlert = warn;

    if (warn) {
      this.warningTimer -= dt;
      if (this.warningTimer <= 0) {
        this.audio.warning();
        this.warningTimer = 1.4;
      }
    }

    this.balanced = (maxP - minP) <= this.level.tolerance;
    if (this.balanced && !this.wasBalanced) {
      this.audio.balanced();
      this._spawnBurst(this.level.exit.x + 30, this.level.exit.y + 45, "#4dffb8", 22);
    }
    this.wasBalanced = this.balanced;
  }

  _updateRailConflicts() {
    this.conflictRails.clear();
    const byRail = {};
    for (const node of this.nodes) {
      if (!node.railId || (node.charge !== "+" && node.charge !== "-")) continue;
      if (!byRail[node.railId]) byRail[node.railId] = [];
      byRail[node.railId].push(node.charge);
    }
    for (const [railId, charges] of Object.entries(byRail)) {
      if (charges.length >= 2) {
        const seen = new Set();
        for (const c of charges) {
          if (seen.has(c)) {
            this.conflictRails.add(railId);
            break;
          }
          seen.add(c);
        }
      }
    }
    this.railConflict = this.conflictRails.size > 0;
  }

  _updateTide(dt) {
    const tide = this.level.tide;
    if (tide.active) {
      this.tideY = tide.baseY - Math.sin(this.time * tide.speed) * tide.amplitude;
      this.tideClosed = Math.sin(this.time * tide.speed) > 0.45;
    } else {
      this.tideY = tide.baseY + Math.sin(this.time * 0.7) * 8;
      this.tideClosed = false;
    }
  }

  _updateDynamicPlatforms(dt) {
    for (const p of this.platforms) {
      if (p.kind !== "dynamic") continue;
      const tank = this.tanks.find((t) => t.id === p.tankId);
      const ratio = tank ? Math.max(0, Math.min(1, (tank.pressure - 20) / 70)) : 0.5;
      const targetY = p.maxY - ratio * (p.maxY - p.minY);
      p.y += (targetY - p.y) * Math.min(1, dt * 3.5);
    }
  }

  _updateBarriers(dt) {
    for (const b of this.barriers) {
      if (b.condition === "balanced") {
        b.open = this.balanced;
      } else if (b.condition === "tide") {
        b.open = !this.tideClosed;
      } else if (b.condition === "moving") {
        b.open = false;
        b.x = b.baseX + Math.sin(this.time * b.speed) * b.rangeX;
      }
      const targetAlpha = b.open ? 0.14 : 1;
      b.alpha += (targetAlpha - b.alpha) * Math.min(1, dt * 5);
    }
  }

  _updatePearls(dt) {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;
    for (const pearl of this.chargePearls) {
      if (!pearl.active) {
        pearl.respawn -= dt;
        if (pearl.respawn <= 0) pearl.active = true;
        continue;
      }
      if (Math.hypot(px - pearl.x, py - pearl.y) < 32) {
        pearl.active = false;
        pearl.respawn = 6;
        this.player.charge = 100;
        this.audio.charge();
        this._spawnBurst(pearl.x, pearl.y, "#2cf6e8", 14);
      }
    }
  }

  _updatePlayer(dt) {
    const p = this.player;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.interactTimer > 0) p.interactTimer = Math.max(0, p.interactTimer - dt);
    p.bobPhase += dt * 3.2;
    if (p.onGround && Math.abs(p.vx) > 20) {
      p.walkPhase += dt * (Math.abs(p.vx) * 0.045);
    } else {
      p.walkPhase = 0;
    }

    const moveLeft = this.keys.has("KeyA") || this.keys.has("ArrowLeft");
    const moveRight = this.keys.has("KeyD") || this.keys.has("ArrowRight");
    const jumpPressed = this.keys.has("Space") || this.keys.has("KeyW") || this.keys.has("ArrowUp");

    const speed = p.onRail ? 330 : 255;
    let targetVx = 0;
    if (moveLeft) { targetVx = -speed; p.facing = -1; }
    if (moveRight) { targetVx = speed; p.facing = 1; }
    p.vx += (targetVx - p.vx) * Math.min(1, dt * 14);

    if (jumpPressed && p.onGround) {
      p.vy = -515;
      p.onGround = false;
      this.audio.jump();
      this._spawnBurst(p.x + p.w / 2, p.y + p.h, "#7ef9ff", 7);
    }

    // Underwater slightly buoyant gravity
    p.vy += 1080 * dt;
    if (p.vy > 620) p.vy = 620;

    // Horizontal move + barrier collision
    p.x += p.vx * dt;
    if (p.x < 8) p.x = 8;
    if (p.x + p.w > this.W - 8) p.x = this.W - 8 - p.w;

    for (const b of this.barriers) {
      if (b.open) continue;
      if (this._overlap(p.x, p.y + 2, p.w, p.h - 4, b.x, b.y, b.w, b.h)) {
        if (p.vx > 0) p.x = b.x - p.w;
        else if (p.vx < 0) p.x = b.x + b.w;
        p.vx = 0;
      }
    }

    // Vertical move + platform collision
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.onGround = false;
    p.onRail = false;

    for (const plat of this.platforms) {
      if (
        p.x + p.w > plat.x + 2 &&
        p.x < plat.x + plat.w - 2 &&
        p.vy >= 0 &&
        prevBottom <= plat.y + 24 &&
        p.y + p.h >= plat.y
      ) {
        p.y = plat.y - p.h;
        p.vy = 0;
        p.onGround = true;
      }
    }

    // Charged rail tracks (require suit charge & opposite node polarity!)
    for (const rail of this.level.rails) {
      const conflicted = rail.id && this.conflictRails.has(rail.id);
      if (
        p.x + p.w > rail.x &&
        p.x < rail.x + rail.w &&
        p.vy >= 0 &&
        prevBottom <= rail.y + 18 &&
        p.y + p.h >= rail.y
      ) {
        if (conflicted) {
          p.vy = -290;
          p.charge = Math.max(0, p.charge - 14);
          this.audio.hurt();
          this._spawnBurst(p.x + p.w / 2, rail.y, "#ff4466", 12);
          continue;
        }
        if (p.charge > 4) {
          p.y = rail.y - p.h;
          p.vy = 0;
          p.onGround = true;
          p.onRail = true;
          p.charge = Math.max(0, p.charge - rail.drainRate * dt);
          if (Math.random() < 0.35) {
            this._spawnBurst(p.x + p.w / 2, rail.y, "#2cf6e8", 1);
          }
        }
      }
    }

    if (p.onGround && !p.onRail) {
      p.charge = Math.min(100, p.charge + 24 * dt);
    }

    if (p.y > this.H + 40) {
      this._triggerGameOver("Lost in the Trench", "You slipped below the reef platform.");
    }
  }

  _checkExitAndHazards(dt) {
    const p = this.player;
    // Hazards (slight forgiveness inset so grazing visual steam feels fair)
    for (const h of this.level.hazards) {
      if (this._overlap(p.x + 3, p.y + 4, p.w - 6, p.h - 4, h.x + 4, h.y + 2, h.w - 8, h.h - 2) && p.invuln <= 0) {
        p.hull = Math.max(0, p.hull - h.damage);
        p.vy = -380;
        p.invuln = 1.05;
        this.shake = 7;
        this.shockwaves.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, r: 10, alpha: 0.85, color: "#ff6e7a" });
        this.audio.hurt();
        this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, "#ff4466", 16);
        if (p.hull <= 0) {
          this._triggerGameOver("Hull Ruptured", "Thermal vent damage collapsed your dive suit.");
          return;
        }
      }
    }

    // Exit Airlock
    const ex = this.level.exit;
    if (this.balanced && this._overlap(p.x, p.y, p.w, p.h, ex.x, ex.y, ex.w, ex.h)) {
      this.audio.victory();
      if (this.levelIndex < window.CORAL_LEVELS.length - 1) {
        this.state = "LEVEL_COMPLETE";
        if (this.callbacks.onLevelComplete) this.callbacks.onLevelComplete(this.level, this.elapsed);
      } else {
        this.state = "VICTORY";
        if (this.callbacks.onVictory) this.callbacks.onVictory(this.elapsed);
      }
    }
  }

  _triggerGameOver(title, reason) {
    this.audio.fail();
    this.state = "GAME_OVER";
    if (this.callbacks.onGameOver) this.callbacks.onGameOver(title, reason);
  }

  _overlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  _emitHUD() {
    if (!this.callbacks.onHUDUpdate || !this.level) return;
    this.callbacks.onHUDUpdate({
      level: this.level,
      tanks: this.tanks,
      charge: this.player.charge,
      hull: this.player.hull,
      balanced: this.balanced,
      safeMin: this.level.safeMin,
      safeMax: this.level.safeMax,
    });
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    ctx.clearRect(0, 0, this.W, this.H);

    // 1. Deep-sea bioluminescent gradient backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, this.H);
    bg.addColorStop(0, "#072844");
    bg.addColorStop(0.55, "#05192b");
    bg.addColorStop(1, "#020c16");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.W, this.H);

    // 2. Caustic god-rays & floating bioluminescent plankton
    this._drawGodRays(ctx);
    this._drawPlankton(ctx);

    // 3. Ambient coral silhouettes & swaying kelp
    this._drawBackdropCorals(ctx);
    this._drawKelpAndCorals(ctx);

    if (this.level) {
      this._drawPipesAndTanks(ctx);
      this._drawUTube(ctx);
      this._drawLevel1Guides(ctx);
      this._drawLevel2Guides(ctx);
      this._drawPlatforms(ctx);
      this._drawRails(ctx);
      this._drawHazards(ctx);
      this._drawPearls(ctx);
      this._drawNodes(ctx);
      this._drawBarriers(ctx);
      this._drawExitAirlock(ctx);
      this._drawPlayer(ctx);
      this._drawTideOverlay(ctx);
    }

    this._drawBubbles(ctx);
    this._drawParticles(ctx);

    // Expanding blowout / hazard shockwave rings
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.criticalAlert) {
      const pulse = 0.14 + 0.12 * Math.sin(this.time * 8);
      const vg = ctx.createRadialGradient(this.W / 2, this.H / 2, 260, this.W / 2, this.H / 2, 760);
      vg.addColorStop(0, "rgba(255, 68, 102, 0)");
      vg.addColorStop(1, `rgba(255, 68, 102, ${pulse})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, this.W, this.H);
    }
    ctx.restore();
  }

  _drawPlankton(ctx) {
    ctx.save();
    for (const pl of this.plankton) {
      const px = pl.x + Math.sin(this.time * 0.5 + pl.phase) * 18;
      const py = pl.y + Math.cos(this.time * 0.4 + pl.phase) * 10;
      const glow = 0.35 + 0.35 * Math.sin(this.time * 2.2 + pl.phase);
      ctx.globalAlpha = glow;
      ctx.fillStyle = pl.color;
      ctx.shadowColor = pl.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(px, py, pl.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawKelpAndCorals(ctx) {
    ctx.save();
    for (const k of this.kelp) {
      const sway = Math.sin(this.time * 1.4 + k.x * 0.02) * 18;
      ctx.strokeStyle = k.color;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(k.x, 616);
      ctx.quadraticCurveTo(k.x + sway, 616 - k.h * 0.55, k.x + sway * 1.3, 616 - k.h);
      ctx.stroke();

      // Bioluminescent bulb tip
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "#4dffb8";
      ctx.shadowColor = "#4dffb8";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(k.x + sway * 1.3, 616 - k.h, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  _drawGodRays(ctx) {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const x = 140 + i * 260 + Math.sin(this.time * 0.35 + i) * 35;
      const g = ctx.createLinearGradient(x, 0, x - 90, this.H);
      g.addColorStop(0, "rgba(44, 246, 232, 0.08)");
      g.addColorStop(1, "rgba(44, 246, 232, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 45, 0);
      ctx.lineTo(x + 65, 0);
      ctx.lineTo(x - 40, this.H);
      ctx.lineTo(x - 190, this.H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBackdropCorals(ctx) {
    ctx.save();
    // Distant misty abyssal ridge for depth parallax
    ctx.fillStyle = "rgba(4, 20, 34, 0.55)";
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(180, 440);
    ctx.lineTo(390, 515);
    ctx.lineTo(620, 415);
    ctx.lineTo(860, 490);
    ctx.lineTo(1090, 430);
    ctx.lineTo(1280, 480);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();

    // Mid-ground reef silhouette
    ctx.fillStyle = "rgba(8, 34, 52, 0.78)";
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.lineTo(140, 520);
    ctx.lineTo(290, 590);
    ctx.lineTo(480, 495);
    ctx.lineTo(680, 575);
    ctx.lineTo(920, 480);
    ctx.lineTo(1140, 555);
    ctx.lineTo(1280, 500);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();

    // Soft caustic surface shimmer along the top edge
    const shimmer = ctx.createLinearGradient(0, 0, 0, 54);
    shimmer.addColorStop(0, "rgba(110, 250, 240, 0.16)");
    shimmer.addColorStop(1, "rgba(44, 246, 232, 0)");
    ctx.fillStyle = shimmer;
    ctx.fillRect(0, 0, this.W, 54);
    ctx.restore();
  }

  _drawPipesAndTanks(ctx) {
    // Draw linking conduits
    for (const link of this.level.links) {
      const a = this.tanks.find((t) => t.id === link.from);
      const b = this.tanks.find((t) => t.id === link.to);
      if (!a || !b) continue;
      ctx.save();
      ctx.strokeStyle = this.balanced ? "rgba(77, 255, 184, 0.55)" : "rgba(44, 246, 232, 0.3)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Dual flow pulses for smoother conduit readability
      const pulseColor = this.balanced ? "#4dffb8" : "#2cf6e8";
      ctx.fillStyle = pulseColor;
      ctx.shadowColor = pulseColor;
      ctx.shadowBlur = 10;
      for (let k = 0; k < 2; k++) {
        const t = (this.time * 0.65 + k * 0.5) % 1;
        const fx = a.x + (b.x - a.x) * t;
        const fy = a.y + (b.y - a.y) * t;
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // Draw manometer gauges for each tank
    for (const tank of this.tanks) {
      const r = 42;
      ctx.save();
      ctx.translate(tank.x, tank.y);

      // Outer brass/coral rim
      ctx.fillStyle = "rgba(5, 22, 36, 0.9)";
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      const isDanger = tank.pressure < this.level.safeMin || tank.pressure > this.level.safeMax;
      const isWarn = !isDanger && (tank.pressure < this.level.safeMin + 6 || tank.pressure > this.level.safeMax - 6);
      const statusColor = isDanger ? "#ff4466" : isWarn ? "#ffd166" : "#4dffb8";
      ctx.strokeStyle = statusColor;
      ctx.shadowColor = statusColor;
      ctx.shadowBlur = isDanger ? 18 : isWarn ? 12 : 8;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Pressure arc
      const startA = Math.PI * 0.75;
      const endA = Math.PI * 2.25;
      ctx.lineWidth = 7;
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, startA, endA);
      ctx.stroke();

      const frac = Math.max(0, Math.min(1, tank.pressure / 100));
      ctx.strokeStyle = statusColor;
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, startA, startA + (endA - startA) * frac);
      ctx.stroke();

      // Needle
      const needleA = startA + (endA - startA) * frac;
      ctx.strokeStyle = "#e8f8fb";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(needleA) * (r - 12), Math.sin(needleA) * (r - 12));
      ctx.stroke();

      ctx.fillStyle = "#e8f8fb";
      ctx.font = "bold 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(tank.label, 0, -10);
      ctx.fillStyle = statusColor;
      ctx.font = "bold 13px Segoe UI, sans-serif";
      ctx.fillText(`${Math.round(tank.pressure)}`, 0, 22);
      ctx.restore();
    }
  }

  _drawUTube(ctx) {
    const u = this.level.uTube;
    if (!u) return;
    const a = this.tanks.find((t) => t.id === u.from);
    const b = this.tanks.find((t) => t.id === u.to);
    if (!a || !b) return;

    const colW = 24;
    const h = u.bottomY - u.topY;
    const fracA = Math.max(0.05, Math.min(0.95, a.pressure / 100));
    const fracB = Math.max(0.05, Math.min(0.95, b.pressure / 100));
    const waveA = Math.sin(this.time * 4.2) * (this.balanced ? 0.8 : 2.2);
    const waveB = Math.sin(this.time * 4.2 + Math.PI) * (this.balanced ? 0.8 : 2.2);
    const lvlA = u.bottomY - fracA * (h - 10) + waveA;
    const lvlB = u.bottomY - fracB * (h - 10) + waveB;

    ctx.save();
    // Glass U-tube outline
    ctx.lineWidth = colW + 6;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(44, 246, 232, 0.22)";
    ctx.beginPath();
    ctx.moveTo(u.x1, u.topY);
    ctx.lineTo(u.x1, u.bottomY);
    ctx.lineTo(u.x2, u.bottomY);
    ctx.lineTo(u.x2, u.topY);
    ctx.stroke();

    // Inner dark cavity
    ctx.lineWidth = colW;
    ctx.strokeStyle = "rgba(3, 14, 24, 0.88)";
    ctx.beginPath();
    ctx.moveTo(u.x1, u.topY);
    ctx.lineTo(u.x1, u.bottomY);
    ctx.lineTo(u.x2, u.bottomY);
    ctx.lineTo(u.x2, u.topY);
    ctx.stroke();

    // Animated bioluminescent fluid
    const fluidColor = this.balanced ? "#4dffb8" : "#2cf6e8";
    ctx.lineWidth = colW - 8;
    ctx.strokeStyle = fluidColor;
    ctx.shadowColor = fluidColor;
    ctx.shadowBlur = this.balanced ? 18 : 8;
    ctx.beginPath();
    ctx.moveTo(u.x1, lvlA);
    ctx.lineTo(u.x1, u.bottomY);
    ctx.lineTo(u.x2, u.bottomY);
    ctx.lineTo(u.x2, lvlB);
    ctx.stroke();

    // Glowing meniscus caps on each U-tube column
    ctx.fillStyle = "#e8ffff";
    ctx.beginPath();
    ctx.ellipse(u.x1, lvlA, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(u.x2, lvlB, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Equalization reference line
    ctx.shadowBlur = 0;
    const midY = (lvlA + lvlB) / 2;
    ctx.strokeStyle = this.balanced ? "rgba(77,255,184,0.85)" : "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(u.x1 - 24, midY);
    ctx.lineTo(u.x2 + 24, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = this.balanced ? "#4dffb8" : "#90bac9";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    const deltaP = Math.abs(a.pressure - b.pressure);
    const deltaH = (deltaP * 1.02).toFixed(1); // approx cm H2O head difference
    ctx.fillText(
      this.balanced
        ? `U-TUBE EQUALIZED (ΔP: ${deltaP.toFixed(1)} BAR · Δh: ${deltaH} cm)`
        : `ΔP: ${deltaP.toFixed(1)} BAR · Δh: ${deltaH} cm H₂O`,
      (u.x1 + u.x2) / 2,
      u.bottomY + 26
    );
    ctx.restore();
  }

  _drawLevel1Guides(ctx) {
    if (!this.level || this.level.id !== 1) return;
    ctx.save();
    // Soft ambient spotlight behind the U-tube for crisp readability
    const spot = ctx.createRadialGradient(420, 150, 24, 420, 150, 230);
    spot.addColorStop(0, "rgba(44, 246, 232, 0.11)");
    spot.addColorStop(1, "rgba(44, 246, 232, 0)");
    ctx.fillStyle = spot;
    ctx.fillRect(190, 20, 460, 250);

    // Subtle in-world tutorial hints
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(180, 240, 248, 0.72)";
    ctx.fillText("E / Click: Pump  ·  Q / R-Click: Vent", 265, 520);
    ctx.fillText(
      this.balanced ? "Airlock Unlocked →" : "Equalize A & B to Unlock",
      1120,
      195
    );
    ctx.restore();
  }

  _drawLevel2Guides(ctx) {
    if (!this.level || this.level.id !== 2) return;
    ctx.save();
    // Subtle spotlight behind the 3-tank abyssal conduit network
    const spot = ctx.createRadialGradient(525, 124, 30, 525, 124, 380);
    spot.addColorStop(0, "rgba(255, 184, 77, 0.09)");
    spot.addColorStop(1, "rgba(255, 184, 77, 0)");
    ctx.fillStyle = spot;
    ctx.fillRect(100, 10, 860, 220);

    // Subtle in-world callouts
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255, 224, 166, 0.72)";
    ctx.fillText("E / Click: Equalize A, B & C", 695, 522);
    ctx.fillStyle = this.balanced ? "rgba(77, 255, 184, 0.9)" : "rgba(255, 140, 160, 0.78)";
    ctx.fillText(
      this.balanced ? "Airlock Unlocked →" : "Balance A, B & C",
      1155,
      135
    );
    ctx.restore();
  }

  _drawPlatforms(ctx) {
    for (const p of this.platforms) {
      ctx.save();
      const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      if (p.kind === "dynamic") {
        grad.addColorStop(0, "#1c8f9c");
        grad.addColorStop(1, "#0b3648");
      } else {
        grad.addColorStop(0, "#164963");
        grad.addColorStop(1, "#0a2233");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.fill();

      // Bioluminescent glowing top rim
      const rimColor = p.kind === "dynamic"
        ? (this.balanced ? "#4dffb8" : "#ffb84d")
        : "rgba(44, 246, 232, 0.65)";
      ctx.strokeStyle = rimColor;
      ctx.shadowColor = rimColor;
      ctx.shadowBlur = p.kind === "dynamic" ? 14 : 7;
      ctx.lineWidth = p.kind === "dynamic" ? 3 : 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x + 6, p.y + 1);
      ctx.lineTo(p.x + p.w - 6, p.y + 1);
      ctx.stroke();

      // Subtle animated thruster beacons on dynamic pressure-driven platforms
      if (p.kind === "dynamic") {
        const pulse = 0.45 + 0.45 * Math.sin(this.time * 5);
        ctx.fillStyle = this.balanced ? `rgba(77, 255, 184, ${pulse})` : `rgba(255, 184, 77, ${pulse})`;
        ctx.beginPath();
        ctx.arc(p.x + 14, p.y + p.h - 6, 3.2, 0, Math.PI * 2);
        ctx.arc(p.x + p.w - 14, p.y + p.h - 6, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawRails(ctx) {
    for (const r of this.level.rails) {
      const conflicted = r.id && this.conflictRails.has(r.id);
      const hasCharge = this.player.charge > 4;
      const color = conflicted ? "#ff4466" : hasCharge ? "#2cf6e8" : "#ffd166";
      ctx.save();
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = conflicted ? 18 : 10;
      ctx.lineWidth = conflicted ? 6 : 5;
      ctx.setLineDash([12, 6]);
      ctx.lineDashOffset = -this.time * (conflicted ? 90 : hasCharge ? 42 : 0);
      ctx.beginPath();
      ctx.moveTo(r.x, r.y + 4);
      ctx.lineTo(r.x + r.w, r.y + 4);
      ctx.stroke();
      ctx.setLineDash([]);

      // Glowing rail anchor end-caps
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(r.x, r.y + 4, 5, 0, Math.PI * 2);
      ctx.arc(r.x + r.w, r.y + 4, 5, 0, Math.PI * 2);
      ctx.fill();

      // Clear status messages above rail
      ctx.shadowBlur = 0;
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      if (conflicted) {
        const pulse = 0.65 + 0.35 * Math.sin(this.time * 10);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = "#ff6b84";
        ctx.fillText("SAME-CHARGE CONFLICT · FLIP NODE (Q / R-CLICK)", r.x + r.w / 2, r.y - 10);
      } else if (!hasCharge) {
        ctx.fillStyle = "#ffd166";
        ctx.fillText("RAIL CHARGE DEPLETED", r.x + r.w / 2, r.y - 10);
      } else {
        ctx.fillStyle = "rgba(44, 246, 232, 0.72)";
        ctx.fillText("ACTIVE RAIL", r.x + r.w / 2, r.y - 10);
      }
      ctx.restore();
    }
  }

  _drawHazards(ctx) {
    for (const h of this.level.hazards) {
      ctx.save();
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 6);
      const grad = ctx.createLinearGradient(h.x, h.y + h.h, h.x, h.y - 24);
      grad.addColorStop(0, "rgba(255, 68, 102, 0.96)");
      grad.addColorStop(0.5, `rgba(255, 130, 77, ${0.42 * pulse})`);
      grad.addColorStop(1, "rgba(255, 184, 77, 0)");
      ctx.shadowColor = "#ff4466";
      ctx.shadowBlur = 14 * pulse;
      ctx.fillStyle = grad;
      ctx.fillRect(h.x, h.y - 16, h.w, h.h + 16);
      ctx.restore();
    }
  }

  _drawPearls(ctx) {
    for (const pearl of this.chargePearls) {
      if (!pearl.active) continue;
      const py = pearl.y + Math.sin(this.time * 3 + pearl.x) * 4;
      ctx.save();
      ctx.shadowColor = "#2cf6e8";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#b8ffff";
      ctx.beginPath();
      ctx.arc(pearl.x, py, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawNodes(ctx) {
    for (const node of this.nodes) {
      const hovered = this.mouse.hoveredNode === node;
      const conflicted = node.railId && this.conflictRails.has(node.railId);
      const color = conflicted ? "#ff4466" : node.kind === "equalizer" ? "#4dffb8" : node.charge === "-" ? "#ffb84d" : "#2cf6e8";
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.shadowColor = color;
      ctx.shadowBlur = hovered ? 24 : 12;
      ctx.fillStyle = "rgba(6, 28, 44, 0.92)";
      ctx.strokeStyle = color;
      ctx.lineWidth = hovered ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#e8f8fb";
      ctx.font = "bold 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const chargeTag = node.charge === "+" || node.charge === "-" ? ` ${node.charge}` : "";
      ctx.fillText(`${node.label}${chargeTag}`, 0, 0);

      if (hovered) {
        ctx.fillStyle = color;
        ctx.font = "bold 10px Segoe UI, sans-serif";
        const hint = node.kind === "equalizer"
          ? "CLICK / E: EQUALIZE"
          : "L-CLICK/E: PUMP  R-CLICK/Q: VENT + FLIP CHARGE";
        ctx.fillText(hint, 0, -32);
      }
      ctx.restore();
    }
  }

  _drawBarriers(ctx) {
    for (const b of this.barriers) {
      ctx.save();
      ctx.globalAlpha = b.alpha;
      const color = b.condition === "tide" ? "#ffb84d" : b.condition === "moving" ? "#ff8c66" : "#ff6e7a";
      ctx.shadowColor = color;
      ctx.shadowBlur = b.open ? 0 : 14;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle crystalline horizontal striations
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
      ctx.lineWidth = 1;
      for (let yy = b.y + 12; yy < b.y + b.h - 6; yy += 14) {
        ctx.beginPath();
        ctx.moveTo(b.x + 3, yy);
        ctx.lineTo(b.x + b.w - 3, yy);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawExitAirlock(ctx) {
    const ex = this.level.exit;
    ctx.save();
    const color = this.balanced ? "#4dffb8" : "#ff7e88";
    ctx.shadowColor = color;
    ctx.shadowBlur = this.balanced ? 26 : 10;
    ctx.fillStyle = this.balanced ? "rgba(77, 255, 184, 0.22)" : "rgba(255, 110, 122, 0.14)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(ex.x, ex.y, ex.w, ex.h, 12);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = "bold 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.balanced ? "AIRLOCK OPEN" : "LOCKED", ex.x + ex.w / 2, ex.y - 10);
    ctx.restore();
  }

  _drawPlayer(ctx) {
    const p = this.player;
    ctx.save();
    if (p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0) ctx.globalAlpha = 0.5;
    const cx = p.x + p.w / 2;
    const isMoving = p.onGround && Math.abs(p.vx) > 20;
    const isJumping = !p.onGround && p.vy < -20;
    const isFalling = !p.onGround && p.vy > 20;
    const idleBob = p.onGround && !isMoving ? Math.sin(p.bobPhase) * 1.8 : 0;
    const stride = isMoving ? Math.sin(p.walkPhase) * 6 : 0;
    const lean = isMoving ? p.facing * 0.08 : 0;
    const scaleX = isJumping ? 0.92 : isFalling ? 0.95 : 1;
    const scaleY = isJumping ? 1.08 : isFalling ? 1.04 : 1;

    // Interaction pulse ring
    if (p.interactTimer > 0) {
      const t = 1 - p.interactTimer / 0.28;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = "#4dffb8";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, p.y + p.h / 2, 18 + t * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.translate(cx, p.y + p.h + idleBob);
    ctx.rotate(lean);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-cx, -(p.y + p.h));

    // Articulated legs (walk stride / jump / fall)
    ctx.strokeStyle = "#16506b";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 5, p.y + p.h - 10);
    ctx.lineTo(cx - 5 + (isJumping ? -3 : isFalling ? -4 : stride), p.y + p.h - (isJumping ? 2 : 0));
    ctx.moveTo(cx + 5, p.y + p.h - 10);
    ctx.lineTo(cx + 5 + (isJumping ? 3 : isFalling ? 4 : -stride), p.y + p.h - (isJumping ? 4 : 0));
    ctx.stroke();

    // Upward thruster glow while jumping
    if (isJumping) {
      ctx.save();
      ctx.fillStyle = "rgba(44, 246, 232, 0.45)";
      ctx.shadowColor = "#2cf6e8";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(cx, p.y + p.h + 2, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Suit body
    ctx.fillStyle = "#16506b";
    ctx.beginPath();
    ctx.roundRect(p.x + 4, p.y + 16, p.w - 8, p.h - 20, 8);
    ctx.fill();
    ctx.strokeStyle = p.interactTimer > 0 ? "#4dffb8" : "#2cf6e8";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Helmet & glowing visor + light cone
    ctx.fillStyle = "#0e3145";
    ctx.beginPath();
    ctx.arc(cx, p.y + 12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.onRail ? "#ffb84d" : "#2cf6e8";
    ctx.stroke();

    // Soft underwater headlamp cone
    ctx.save();
    const beamGrad = ctx.createLinearGradient(cx, p.y + 11, cx + p.facing * 95, p.y + 11);
    beamGrad.addColorStop(0, "rgba(126, 249, 255, 0.22)");
    beamGrad.addColorStop(1, "rgba(126, 249, 255, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(cx + p.facing * 6, p.y + 8);
    ctx.lineTo(cx + p.facing * 95, p.y - 16);
    ctx.lineTo(cx + p.facing * 95, p.y + 38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#7ef9ff";
    ctx.shadowColor = "#2cf6e8";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx + p.facing * 4, p.y + 11, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawTideOverlay(ctx) {
    ctx.save();
    const g = ctx.createLinearGradient(0, this.tideY, 0, this.H);
    g.addColorStop(0, "rgba(44, 246, 232, 0.22)");
    g.addColorStop(1, "rgba(6, 48, 72, 0.45)");
    ctx.fillStyle = g;
    ctx.fillRect(0, this.tideY, this.W, this.H - this.tideY);
    ctx.strokeStyle = "rgba(126, 249, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, this.tideY);
    ctx.lineTo(this.W, this.tideY);
    ctx.stroke();
    ctx.restore();
  }

  _drawBubbles(ctx) {
    ctx.save();
    for (const b of this.bubbles) {
      ctx.strokeStyle = `rgba(180, 250, 255, ${b.alpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle specular glint
      ctx.fillStyle = `rgba(225, 255, 255, ${b.alpha * 1.15})`;
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.7, b.r * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawParticles(ctx) {
    ctx.save();
    for (const p of this.particles) {
      const ratio = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = ratio;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.8, p.r * ratio), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

window.CoralEngine = CoralEngine;
