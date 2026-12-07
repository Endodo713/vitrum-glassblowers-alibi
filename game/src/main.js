// main.js — VITRUM: The Glassblower's Alibi
// Game loop, mouse/keyboard input, state coordination.
// Rendering is Phase 2B: paintedScenes.js (gouache scenes, figures) +
// uiRenderer.js (top bar, dialogue, inventory, title/victory).
// Game logic is unchanged from 2A.
import { createGameState, SCENES, SCENE_ORDER, countClues } from './state.js';
import { resolveHotspotAction, useItemOnHotspot, resolveChoice, currentStep, nextHint } from './puzzles.js';
import { updateCursor, renderCustomCursor } from './cursorSystem.js';
import { drawScene, drawDetective, drawNpc } from './paintedScenes.js';
import { drawTopBar, drawInventory, drawDialogue, drawLedgerPanel, drawTitle, drawVictory } from './uiRenderer.js';
import { walkCharacterTo, updateCharacterMovement } from './pathing.js';
import { audio } from './audio.js';

export const W = 960;
export const H = 540;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = createGameState();

function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (W / r.width),
    y: (e.clientY - r.top) * (H / r.height),
  };
}

function sceneHotspots() {
  return SCENES[state.sceneId].hotspots;
}

function navHit(x, y) {
  if (y < 8 || y > 34) return null;
  if (x >= 12 && x <= 44) return 'prev';
  if (x >= 916 && x <= 948) return 'next';
  if (x >= 760 && x <= 900) return 'ledger';
  return null;
}

function changeScene(dir) {
  const i = SCENE_ORDER.indexOf(state.sceneId);
  const n = (i + dir + SCENE_ORDER.length) % SCENE_ORDER.length;
  state.sceneId = SCENE_ORDER[n];
  state.dialogue = null;
  state.pendingAction = null;
  state.ledgerOpen = false;
  state.player.x = dir > 0 ? 60 : 900;
  state.player.tx = state.player.x;
  state.player.walking = false;
  audio.playClickSfx();
}

function inventoryHit(x, y) {
  if (y < 502 || y > 538) return -1;
  for (let i = 0; i < 4; i++) {
    const sx = 336 + i * 76;
    if (x >= sx && x <= sx + 72) return i;
  }
  return -1;
}

// Choice rows: centered panel, 38px pitch, 30px tall rows. The renderer
// (drawDialogue) uses these exact rects, so clicks always match visuals.
function choiceRows() {
  const d = state.dialogue;
  if (!d || !d.choices) return [];
  const n = d.choices.length;
  const baseY = 250 - n * 19 + 14;
  return d.choices.map((c, i) => ({ y: baseY + i * 38, h: 30, id: c.id }));
}

// Click routing: title -> start; dialogue -> choose/dismiss; nav; inventory;
// hotspot -> walk to approach, then resolve on arrival.
function handleClick(x, y) {
  audio.ensure();
  audio.startAmbient();
  if (state.screen === 'title') {
    if (x >= 320 && x <= 640 && y >= 400 && y <= 448) {
      state.screen = 'play';
      audio.playDiscoveryChime();
    }
    return;
  }
  if (state.screen === 'victory') {
    if (x >= 380 && x <= 580 && y >= 440 && y <= 484) {
      const fresh = createGameState();
      Object.assign(state, fresh);
      state.ledgerOpen = false;
      state.screen = 'title';
    }
    return;
  }
  // Dialogue open: choice rows first, else dismiss.
  if (state.dialogue) {
    if (state.dialogue.choices) {
      const rows = choiceRows();
      for (let i = 0; i < rows.length; i++) {
        if (y >= rows[i].y && y <= rows[i].y + rows[i].h && x >= 246 && x <= 714) {
          audio.playClickSfx();
          resolveChoice(state, state.dialogue.choices[i].id);
          return;
        }
      }
    }
    state.dialogue = null;
    state.ledgerOpen = false;
    audio.playClickSfx();
    return;
  }
  const nav = navHit(x, y);
  if (nav === 'prev') { changeScene(-1); return; }
  if (nav === 'next') { changeScene(1); return; }
  if (nav === 'ledger') {
    // Toggle the Case Ledger panel. Opening it also shows the evidence
    // dialogue; closing it clears that dialogue too.
    if (state.ledgerOpen) {
      state.ledgerOpen = false;
      if (state.dialogue && state.dialogue.speaker.indexOf('Case Ledger') === 0) state.dialogue = null;
      audio.playClickSfx();
      return;
    }
    state.ledgerOpen = true;
    const lines = [];
    if (state.flags.inspected_kiln) lines.push('Kiln stone-cold at midnight.');
    if (state.flags.got_ledger) lines.push('Ledger signature forged.');
    if (state.flags.lens_revealed) lines.push('Lens etched "V. 11:40 PM".');
    if (state.flags.manifest_found) lines.push('Night shipment left by canal at 11 PM.');
    state.dialogue = {
      speaker: 'Case Ledger — ' + countClues(state) + '/4 clues',
      text: lines.length ? lines.join(' ') : 'No clues yet. Start at the Annealing Kiln.',
    };
    audio.playClickSfx();
    return;
  }
  const slot = inventoryHit(x, y);
  if (slot >= 0 && slot < state.inventory.length) {
    const id = state.inventory[slot];
    state.selectedItem = state.selectedItem === id ? null : id;
    audio.playClickSfx();
    return;
  }
  // Hotspot click: walk first, act on arrival.
  const hs = sceneHotspots();
  for (const h of hs) {
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
      const verb = state.selectedItem ? 'use' : h.verb;
      const arrived = walkCharacterTo(state, h.approach.x, h.approach.y);
      state.pendingAction = { hotspotId: h.id, verb };
      if (arrived) resolvePending();
      audio.playClickSfx();
      return;
    }
  }
  // Empty floor: just walk there.
  walkCharacterTo(state, x, Math.min(y, 430));
  audio.playFootstep();
}

function resolvePending() {
  const p = state.pendingAction;
  if (!p) return;
  state.pendingAction = null;
  if (p.verb === 'use' && state.selectedItem) {
    const item = state.selectedItem;
    state.selectedItem = null;
    const before = state.flags.cabinet_open || state.flags.lens_revealed || state.flags.crate_open;
    useItemOnHotspot(state, item, p.hotspotId);
    const after = state.flags.cabinet_open || state.flags.lens_revealed || state.flags.crate_open;
    if (after !== before) audio.playDiscoveryChime();
  } else {
    const before = !!state.flags.inspected_kiln;
    resolveHotspotAction(state, p.hotspotId, p.verb);
    if (!before && state.flags.inspected_kiln) audio.playDiscoveryChime();
  }
}

canvas.addEventListener('mousemove', (e) => {
  const p = toLogical(e);
  updateCursor(state, sceneHotspots(), p.x, p.y, state.selectedItem);
});
canvas.addEventListener('mousedown', (e) => {
  const p = toLogical(e);
  handleClick(p.x, p.y);
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    if (state.screen === 'title') {
      state.screen = 'play';
      audio.ensure(); audio.startAmbient(); audio.playDiscoveryChime();
      return;
    }
    if (state.screen === 'victory') {
      const fresh = createGameState();
      Object.assign(state, fresh);
      state.ledgerOpen = false;
      state.screen = 'title';
      return;
    }
  }
  if (e.key === 'Escape') { state.dialogue = null; state.selectedItem = null; state.ledgerOpen = false; }
  if (e.key === 'm' || e.key === 'M') audio.toggleMute();
  if (e.key === ' ') {
    e.preventDefault();
    state.pulseUntilTick = state.tick + 50;
  }
  if (e.key >= '1' && e.key <= '4') {
    const i = Number(e.key) - 1;
    if (i < state.inventory.length) {
      const id = state.inventory[i];
      state.selectedItem = state.selectedItem === id ? null : id;
      audio.playClickSfx();
    }
  }
  if (e.key === 'h' || e.key === 'H') {
    state.dialogue = { speaker: 'Journal', text: nextHint(state) };
  }
});

// ---- game loop ----
let lastT = 0;
let lastStepMark = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  state.tick += 1;
  if (state.screen === 'play') {
    const arrived = updateCharacterMovement(state, dt);
    if (arrived && state.pendingAction) resolvePending();
    // Footstep sound on alternating steps (deterministic toggle).
    const mark = Math.floor(state.player.stepAlt / 26);
    if (state.player.walking && mark !== lastStepMark) {
      lastStepMark = mark;
      audio.playFootstep();
    }
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks (used by the automated playtest; harmless in production).
window.__vitrum = {
  state: () => state,
  hotspot: (id) => {
    const h = sceneHotspots().find((k) => k.id === id);
    if (!h) return null;
    return { x: h.x + h.w / 2, y: h.y + h.h / 2 };
  },
  step: () => (currentStep(state) ? currentStep(state).id : null),
  hint: () => nextHint(state),
  ready: true,
};

// ---- RENDERER (Phase 2B: paintedScenes.js + uiRenderer.js) ----
// Game logic above is unchanged from 2A; only the painting layer changed.

function render() {
  ctx.clearRect(0, 0, W, H);
  if (state.screen === 'title') { drawTitle(ctx, state, drawScene); return; }
  if (state.screen === 'victory') {
    drawVictory(ctx, state, drawScene);
    renderCustomCursor(ctx, state.cursor, state.tick);
    return;
  }
  drawScene(ctx, state);
  drawNpc(ctx, state);
  // The detective: dark cloak, wide hat, room-matched rim light.
  // Figures are drawn after the scene but before UI so no chrome ever
  // covers a face, and the dialogue box never covers a figure's head.
  drawDetective(ctx, state);
  drawTopBar(ctx, state, audio);
  drawLedgerPanel(ctx, state);
  drawDialogue(ctx, state, choiceRows());
  drawInventory(ctx, state);
  renderCustomCursor(ctx, state.cursor, state.tick);
}
