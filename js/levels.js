/**
 * Two distinct, balanced single-screen levels for G1111: Coral Manometer.
 * Virtual coordinate space: 1280 x 720.
 */
window.CORAL_LEVELS = [
  {
    id: 1,
    name: "Reef Equilibrium",
    sector: "01 / 02",
    objective: "Equalize Tanks A & B (within 6 BAR) to dissolve the calcifying barrier and reach the Airlock.",
    tolerance: 6,
    safeMin: 25,
    safeMax: 85,
    spawn: { x: 110, y: 540 },
    exit: { x: 1140, y: 205, w: 64, h: 95 },
    tanks: [
      { id: "A", label: "Tank A", x: 170, y: 150, pressure: 74, drift: 0.35, color: "#2cf6e8" },
      { id: "B", label: "Tank B", x: 640, y: 135, pressure: 32, drift: -0.25, color: "#ff7e88" },
    ],
    links: [
      { from: "A", to: "B", rate: 0.08 },
    ],
    nodes: [
      {
        id: "valve-a",
        label: "A",
        x: 280,
        y: 558,
        tankId: "A",
        pumpDelta: 8,
        ventDelta: -10,
        kind: "valve",
      },
      {
        id: "valve-b",
        label: "B",
        x: 560,
        y: 418,
        tankId: "B",
        pumpDelta: 10,
        ventDelta: -8,
        kind: "valve",
      },
      {
        id: "valve-ab",
        label: "A⇄B",
        x: 840,
        y: 558,
        tankId: "BALANCE",
        pumpDelta: 0,
        ventDelta: 0,
        kind: "equalizer",
      },
    ],
    platforms: [
      // Reef floor
      { x: 0, y: 610, w: 1280, h: 110, kind: "coral" },
      // Left ledge
      { x: 60, y: 470, w: 220, h: 28, kind: "coral" },
      // Center raised ledge (valve B)
      { x: 430, y: 470, w: 240, h: 28, kind: "coral" },
      // Dynamic buoyancy platform driven by average tank pressure
      { x: 740, y: 390, w: 160, h: 24, kind: "dynamic", baseY: 440, minY: 290, maxY: 495, tankId: "B" },
      // Exit upper ledge
      { x: 1010, y: 300, w: 230, h: 30, kind: "coral" },
      // Right stepping stone
      { x: 930, y: 470, w: 160, h: 26, kind: "coral" },
    ],
    rails: [
      // Rail track bridging left ledge to center ledge (drains suit rail charge)
      { x: 280, y: 468, w: 150, h: 12, drainRate: 28 },
    ],
    chargePearls: [
      { x: 140, y: 430 },
      { x: 635, y: 430 },
    ],
    barriers: [
      // Calcifying tide barrier blocking the exit ledge until tanks are equalized
      { x: 1045, y: 190, w: 26, h: 112, condition: "balanced", label: "CALCIFIED" },
    ],
    hazards: [
      // Thermal vent on floor between center and right
      { x: 675, y: 582, w: 100, h: 28, kind: "vent", damage: 22 },
    ],
    tide: {
      baseY: 690,
      amplitude: 28,
      speed: 0.9,
      active: false,
    },
  },
  {
    id: 2,
    name: "Abyssal Conduit",
    sector: "02 / 02",
    objective: "Balance Tanks A, B & C (within 5 BAR), survive the rising tide, and cross the charged conduit to the Airlock.",
    tolerance: 5,
    safeMin: 25,
    safeMax: 85,
    spawn: { x: 95, y: 540 },
    exit: { x: 1150, y: 175, w: 64, h: 95 },
    tanks: [
      { id: "A", label: "Tank A", x: 190, y: 128, pressure: 78, drift: 0.48, color: "#2cf6e8" },
      { id: "B", label: "Tank B", x: 520, y: 120, pressure: 30, drift: -0.38, color: "#ffb84d" },
      { id: "C", label: "Tank C", x: 850, y: 128, pressure: 62, drift: 0.30, color: "#ff7e88" },
    ],
    links: [
      { from: "A", to: "B", rate: 0.06 },
      { from: "B", to: "C", rate: 0.06 },
    ],
    nodes: [
      { id: "valve-a2", label: "A", x: 220, y: 558, tankId: "A", pumpDelta: 9, ventDelta: -11, kind: "valve" },
      { id: "valve-b2", label: "B", x: 530, y: 398, tankId: "B", pumpDelta: 11, ventDelta: -9, kind: "valve" },
      { id: "valve-c2", label: "C", x: 920, y: 458, tankId: "C", pumpDelta: 9, ventDelta: -10, kind: "valve" },
      { id: "valve-eq2", label: "EQ", x: 710, y: 558, tankId: "BALANCE", pumpDelta: 0, ventDelta: 0, kind: "equalizer" },
    ],
    platforms: [
      { x: 0, y: 610, w: 1280, h: 110, kind: "coral" },
      { x: 60, y: 470, w: 190, h: 26, kind: "coral" },
      { x: 430, y: 450, w: 200, h: 26, kind: "coral" },
      // Dynamic elevator driven by Tank B
      { x: 650, y: 360, w: 150, h: 24, kind: "dynamic", baseY: 420, minY: 265, maxY: 480, tankId: "B" },
      { x: 850, y: 510, w: 170, h: 26, kind: "coral" },
      { x: 1020, y: 270, w: 220, h: 30, kind: "coral" },
      { x: 140, y: 325, w: 165, h: 24, kind: "coral" },
    ],
    rails: [
      { x: 250, y: 452, w: 180, h: 12, drainRate: 30 },
      { x: 800, y: 276, w: 220, h: 12, drainRate: 32 },
    ],
    chargePearls: [
      { x: 190, y: 288 },
      { x: 590, y: 412 },
      { x: 960, y: 472 },
    ],
    barriers: [
      { x: 1055, y: 160, w: 26, h: 112, condition: "balanced", label: "CALCIFIED" },
      { x: 830, y: 400, w: 22, h: 112, condition: "tide", label: "TIDE GATE" },
    ],
    hazards: [
      { x: 350, y: 582, w: 130, h: 28, kind: "vent", damage: 24 },
      { x: 785, y: 582, w: 120, h: 28, kind: "vent", damage: 24 },
    ],
    tide: {
      baseY: 595,
      amplitude: 52,
      speed: 1.05,
      active: true,
    },
  },
];
