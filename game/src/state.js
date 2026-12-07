// state.js — VITRUM: The Glassblower's Alibi
// Single source of truth for game state. Deterministic: seeded RNG only.
// No Math.random / Date.now anywhere in game logic.

export const SEED = 20261206;

// mulberry32 — small deterministic PRNG.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Item catalog. Icons are drawn procedurally (see main.js stub renderer;
// Phase 2B uiRenderer.js draws the painted versions).
export const ITEMS = {
  lens:   { id: 'lens',   name: 'Shattered Lens', desc: 'A cracked lens from the kiln. It still bends light.' },
  key:    { id: 'key',    name: 'Kiln Key',       desc: 'Heavy brass key to the cooling vault cabinet.' },
  tongs:  { id: 'tongs',  name: 'Brass Tongs',    desc: 'Long tongs, strong enough to pry a nailed crate.' },
  ledger: { id: 'ledger', name: 'Signed Ledger',  desc: 'The vault ledger. One signature does not match Aldo.' },
};

export const SCENE_ORDER = ['furnace_hall', 'cooling_vault', 'canal_courtyard'];

export const SCENE_INFO = {
  furnace_hall:   { name: 'Furnace Hall',   sub: 'The glassworks, midnight' },
  cooling_vault:  { name: 'Cooling Vault',  sub: 'Moonlight on cold glass' },
  canal_courtyard:{ name: 'Canal Courtyard',sub: 'Emerald night, still water' },
};

// Hotspot geometry is in logical 960x540 canvas coordinates.
// Scene area: y 40..435. Dialogue box: y 440..498. Inventory strip: y 500..540.
export const SCENES = {
  furnace_hall: {
    hotspots: [
      { id: 'kiln',         label: 'Annealing Kiln',  verb: 'look', x: 90,  y: 120, w: 180, h: 200, approach: { x: 200, y: 392 } },
      { id: 'aldo',         label: 'Master Aldo',     verb: 'talk', x: 640, y: 150, w: 110, h: 230, approach: { x: 640, y: 392 } },
      { id: 'workbench',    label: 'Blowpipe Table',  verb: 'look', x: 330, y: 230, w: 190, h: 120, approach: { x: 420, y: 392 } },
      { id: 'rack',         label: 'Bottle Rack',     verb: 'look', x: 800, y: 90,  w: 120, h: 180, approach: { x: 830, y: 392 } },
      { id: 'furnace_door', label: 'Furnace Door',    verb: 'look', x: 300, y: 80,  w: 120, h: 110, approach: { x: 360, y: 392 } },
    ],
  },
  cooling_vault: {
    hotspots: [
      { id: 'cabinet',     label: 'Locked Glass Cabinet', verb: 'use',  x: 110, y: 110, w: 170, h: 220, approach: { x: 200, y: 392 } },
      { id: 'lens_table',  label: 'Prismatic Lens Table', verb: 'use',  x: 360, y: 240, w: 200, h: 110, approach: { x: 460, y: 392 } },
      { id: 'clara',       label: 'Clara',                verb: 'talk', x: 660, y: 140, w: 110, h: 240, approach: { x: 660, y: 392 } },
      { id: 'moon_window', label: 'Moon Window',          verb: 'look', x: 820, y: 70,  w: 100, h: 130, approach: { x: 850, y: 392 } },
    ],
  },
  canal_courtyard: {
    hotspots: [
      { id: 'crate',   label: 'Shipping Crate', verb: 'use',  x: 120, y: 260, w: 170, h: 110, approach: { x: 210, y: 400 } },
      { id: 'lantern', label: 'Oil Lantern',    verb: 'look', x: 360, y: 120, w: 80,  h: 120, approach: { x: 400, y: 392 } },
      { id: 'dock',    label: 'Canal Dock',     verb: 'look', x: 560, y: 300, w: 220, h: 90,  approach: { x: 660, y: 400 } },
      { id: 'cart',    label: 'Delivery Cart',  verb: 'look', x: 800, y: 240, w: 120, h: 120, approach: { x: 840, y: 392 } },
    ],
  },
};

export function createGameState() {
  const rng = mulberry32(SEED);
  // Precomputed dust motes: fixed positions from the seeded RNG, so every
  // run renders the same scene. Motes drift by tick, never by Math.random.
  const motes = [];
  for (let i = 0; i < 42; i++) {
    motes.push({ x: rng() * 960, y: 40 + rng() * 390, r: 0.8 + rng() * 2.0, s: 0.12 + rng() * 0.35, p: rng() * 6.283 });
  }
  return {
    screen: 'title', // title | play | victory
    sceneId: 'furnace_hall',
    inventory: [],   // item ids, in pickup order
    selectedItem: null,
    flags: {},       // story flags: inspected_kiln, got_key, ...
    memory: [],      // [{seq, npc, action, detail}] — NPC memory log
    memSeq: 0,
    dialogue: null,  // {speaker, text, choices?: [{id, label}]}
    player: { x: 480, y: 392, tx: 480, ty: 392, walking: false, face: 1, stepAlt: 0 },
    cursor: { x: 0, y: 0, hover: null, mode: 'look' },
    pendingAction: null, // {hotspotId, verb} resolved on arrival
    pulseUntilTick: -1,
    muted: false,
    hintsUsed: 0,
    actionsTaken: 0,
    cluesFound: 0,
    victory: false,
    rng,
    motes,
    tick: 0,
  };
}

// ---- state helpers (appended) ----
export function hasItem(state, id) {
  return state.inventory.indexOf(id) !== -1;
}

export function addItem(state, id) {
  if (!hasItem(state, id)) state.inventory.push(id);
  return state.inventory;
}

export function removeItem(state, id) {
  const i = state.inventory.indexOf(id);
  if (i !== -1) state.inventory.splice(i, 1);
  return state.inventory;
}

export function setFlag(state, key, value) {
  state.flags[key] = value === undefined ? true : value;
  return state.flags[key];
}

export function getFlag(state, key) {
  return state.flags[key] === true;
}

// How many of the four alibi clues the player has secured.
export function countClues(state) {
  let n = 0;
  if (getFlag(state, 'inspected_kiln')) n += 1; // kiln cold at midnight
  if (getFlag(state, 'got_ledger')) n += 1;     // forged signature
  if (getFlag(state, 'lens_revealed')) n += 1;  // etching "V. 11:40 PM"
  if (getFlag(state, 'manifest_found')) n += 1; // night shipment manifest
  return n;
}

// All four clues -> the confrontation unlocks.
export function refreshAlibiReady(state) {
  if (countClues(state) >= 4) setFlag(state, 'alibi_ready');
  state.cluesFound = countClues(state);
  return getFlag(state, 'alibi_ready');
}

// True once the final deduction has been solved.
export function isVictory(state) {
  return state.victory === true;
}
