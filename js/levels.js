/**
 * Two distinct, solvable single-screen levels for G1111: Coral Manometer.
 * Virtual coordinate space: 1280 x 720.
 *
 * Level 1: Two-node U-tube equalization, pressure-driven platforms, blowout prevention.
 *          NO active calcifying tide barriers.
 * Level 2: Multi-node manometer network (3 tanks), dual pressure-driven platforms,
 *          rail charge restrictions, and active moving calcifying tide barriers.
 */
window.CORAL_LEVELS = [
  {
    id: 1,
    name: "U-Tube Sanctuary",
    sector: "01 / 02",
    objective: "Equalize the two U-tube columns (Tanks A & B within 6 BAR) to lift the platforms and unlock the Airlock.",
    tolerance: 6,
    safeMin: 25,
    safeMax: 85,
    uTube: { from: "A", to: "B", x1: 310, x2: 530, topY: 96, bottomY: 205 },
    spawn: { x: 105, y: 540 },
    exit: { x: 1125, y: 215, w: 68, h: 95 },
    tanks: [
      { id: "A", label: "Tank A", x: 220, y: 148, pressure: 76, drift: 0.30, color: "#2cf6e8" },
      { id: "B", label: "Tank B", x: 620, y: 148, pressure: 30, drift: -0.22, color: "#ff7e88" },
    ],
    links: [
      { from: "A", to: "B", rate: 0.05 },
    ],
    nodes: [
      {
        id: "valve-a",
        label: "A",
        x: 265,
        y: 558,
        tankId: "A",
        pumpDelta: 8,
        ventDelta: -10,
        kind: "valve",
        charge: "+",
      },
      {
        id: "valve-b",
        label: "B",
        x: 645,
        y: 448,
        tankId: "B",
        pumpDelta: 10,
        ventDelta: -8,
        kind: "valve",
        charge: "-",
      },
    ],
    platforms: [
      // Reef floor
      { x: 0, y: 610, w: 1280, h: 110, kind: "coral" },
      // Left starting shelf
      { x: 75, y: 495, w: 200, h: 26, kind: "coral" },
      // Pressure-driven platform #1 (driven by Tank A)
      { x: 325, y: 440, w: 155, h: 24, kind: "dynamic", baseY: 460, minY: 360, maxY: 515, tankId: "A" },
      // Center coral deck with Valve B
      { x: 525, y: 500, w: 245, h: 26, kind: "coral" },
      // Pressure-driven platform #2 (driven by Tank B, leads to exit)
      { x: 825, y: 390, w: 155, h: 24, kind: "dynamic", baseY: 430, minY: 305, maxY: 485, tankId: "B" },
      // Exit upper ledge (no calcifying barrier in Level 1!)
      { x: 1020, y: 310, w: 230, h: 30, kind: "coral" },
    ],
    rails: [],
    chargePearls: [],
    // Level 1 intentionally has NO active calcifying tide barriers
    barriers: [],
    hazards: [
      { x: 785, y: 584, w: 120, h: 26, kind: "vent", damage: 20 },
    ],
    tide: {
      baseY: 695,
      amplitude: 14,
      speed: 0.65,
      active: false,
    },
  },
  {
    id: 2,
    name: "Abyssal Conduit",
    sector: "02 / 02",
    objective: "Balance Tanks A, B & C (within 5 BAR), manage rail charge, and dodge moving calcifying tide barriers to reach the Airlock.",
    tolerance: 5,
    safeMin: 25,
    safeMax: 85,
    uTube: null,
    spawn: { x: 85, y: 410 },
    exit: { x: 1150, y: 155, w: 66, h: 95 },
    tanks: [
      { id: "A", label: "Tank A", x: 195, y: 124, pressure: 79, drift: 0.45, color: "#2cf6e8" },
      { id: "B", label: "Tank B", x: 525, y: 116, pressure: 29, drift: -0.36, color: "#ffb84d" },
      { id: "C", label: "Tank C", x: 855, y: 124, pressure: 63, drift: 0.28, color: "#ff7e88" },
    ],
    links: [
      { from: "A", to: "B", rate: 0.06 },
      { from: "B", to: "C", rate: 0.06 },
    ],
    nodes: [
      { id: "valve-a2", label: "A", x: 180, y: 558, tankId: "A", pumpDelta: 9, ventDelta: -11, kind: "valve", charge: "+", railId: "rail-1" },
      { id: "valve-b2", label: "B", x: 525, y: 398, tankId: "B", pumpDelta: 11, ventDelta: -9, kind: "valve", charge: "+", railId: "rail-1" },
      { id: "valve-c2", label: "C", x: 925, y: 448, tankId: "C", pumpDelta: 9, ventDelta: -10, kind: "valve", charge: "-", railId: "rail-2" },
      { id: "valve-eq2", label: "EQ", x: 695, y: 558, tankId: "BALANCE", pumpDelta: 0, ventDelta: 0, kind: "equalizer", charge: "N" },
    ],
    platforms: [
      // Reef floor
      { x: 0, y: 610, w: 1280, h: 110, kind: "coral" },
      // Elevated left entry deck
      { x: 40, y: 465, w: 185, h: 26, kind: "coral" },
      // Upper-left recharge shelf
      { x: 145, y: 315, w: 155, h: 24, kind: "coral" },
      // Center valve hub
      { x: 415, y: 450, w: 220, h: 26, kind: "coral" },
      // Dynamic elevator driven by Tank B
      { x: 665, y: 365, w: 145, h: 24, kind: "dynamic", baseY: 420, minY: 255, maxY: 485, tankId: "B" },
      // Right lower node platform (Tank C)
      { x: 845, y: 500, w: 180, h: 26, kind: "coral" },
      // Exit upper ledge
      { x: 1030, y: 250, w: 220, h: 30, kind: "coral" },
    ],
    rails: [
      // Charged rail from left entry to center hub (shared by nodes A & B)
      { id: "rail-1", x: 225, y: 452, w: 190, h: 12, drainRate: 30 },
      // High-altitude charged rail from elevator to exit ledge
      { id: "rail-2", x: 810, y: 262, w: 220, h: 12, drainRate: 34 },
    ],
    chargePearls: [
      { x: 190, y: 278 },
      { x: 605, y: 412 },
      { x: 965, y: 462 },
    ],
    barriers: [
      // Static calcifying seal guarding the exit until balanced
      { x: 1062, y: 140, w: 24, h: 112, condition: "balanced", label: "CALCIFIED" },
      // Active moving calcifying tide barrier sweeping horizontally across the center deck
      { x: 450, y: 350, w: 24, h: 100, condition: "moving", baseX: 525, rangeX: 110, speed: 1.5, label: "MOVING TIDE" },
      // Active moving vertical tide gate near Tank C
      { x: 840, y: 390, w: 22, h: 110, condition: "tide", label: "TIDE GATE" },
    ],
    hazards: [
      { x: 310, y: 582, w: 140, h: 28, kind: "vent", damage: 24 },
      { x: 775, y: 582, w: 130, h: 28, kind: "vent", damage: 24 },
    ],
    tide: {
      baseY: 590,
      amplitude: 56,
      speed: 1.1,
      active: true,
    },
  },
];
