// pathing.js — VITRUM: The Glassblower's Alibi
// Smooth character movement. Click a hotspot -> the detective walks to its
// approach point first, then the action resolves (classic point-and-click).
// Movement is framerate-independent (dt seconds) and deterministic in
// outcome: same clicks always end at the same approach point.

export const WALK_SPEED = 260; // logical px per second

// Start walking toward (x, y). Returns true if already there.
export function walkCharacterTo(state, x, y) {
  const p = state.player;
  p.tx = x;
  p.ty = y;
  const dx = x - p.x;
  const dy = y - p.y;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) {
    p.walking = false;
    return true;
  }
  p.walking = true;
  p.face = dx < 0 ? -1 : 1;
  return false;
}

// Advance the walk by dt seconds. Returns true on arrival this frame.
export function updateCharacterMovement(state, dt) {
  const p = state.player;
  if (!p.walking) return false;
  const dx = p.tx - p.x;
  const dy = p.ty - p.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const step = WALK_SPEED * dt;
  if (dist <= step) {
    p.x = p.tx;
    p.y = p.ty;
    p.walking = false;
    return true;
  }
  p.x += (dx / dist) * step;
  p.y += (dy / dist) * step;
  // Footstep tick: alternate feet every ~26px of travel (deterministic).
  p.stepAlt = (p.stepAlt + step) % 52;
  return false;
}

export function isWalking(state) {
  return state.player.walking;
}

// Straight-line distance from the player to a point (logical px).
export function distanceTo(state, x, y) {
  const dx = state.player.x - x;
  const dy = state.player.y - y;
  return Math.sqrt(dx * dx + dy * dy);
}

// ---- movement helpers (appended) ----

// Cancel the current walk (e.g. player clicked elsewhere).
export function stopWalking(state) {
  state.player.walking = false;
  state.player.tx = state.player.x;
  state.player.ty = state.player.y;
}

// True when the player stands within `radius` px of a point.
export function isNear(state, x, y, radius) {
  return distanceTo(state, x, y) <= (radius || 30);
}

// Turn the detective to face a point without moving.
export function faceToward(state, x) {
  state.player.face = x < state.player.x ? -1 : 1;
}
