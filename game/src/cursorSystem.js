// cursorSystem.js — VITRUM: The Glassblower's Alibi
// Contextual cursor: Look / Take / Talk / Use / Walk + hotspot pill label.
// The OS cursor is hidden over the canvas (CSS cursor:none); this module
// draws the cursor inside the canvas so it reads identically in screenshots.

export const CURSOR_MODES = ['look', 'take', 'talk', 'use', 'walk'];

const MODE_GLYPH = { look: 'eye', take: 'hand', talk: 'chat', use: 'tool', walk: 'boot' };
const MODE_LABEL = { look: 'Look', take: 'Take', talk: 'Talk', use: 'Use', walk: 'Walk' };

// Human-readable verb label for a cursor mode (used by the pill + hints).
export function modeLabel(mode) {
  return MODE_LABEL[mode] || 'Look';
}

// Find the hotspot under (x, y) in the current scene. Returns hotspot or null.
export function hotspotAt(hotspots, x, y) {
  for (const h of hotspots) {
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

// Recompute cursor state from the mouse position. `selectedItem` forces Use mode.
export function updateCursor(state, hotspots, x, y, selectedItem) {
  const hover = hotspotAt(hotspots, x, y);
  let mode = 'walk';
  if (hover) mode = selectedItem ? 'use' : hover.verb;
  state.cursor.x = x;
  state.cursor.y = y;
  state.cursor.hover = hover;
  state.cursor.mode = mode;
  return state.cursor;
}

// Draw the custom cursor + pill label at the cursor position.
export function renderCustomCursor(ctx, cursor, tick) {
  const { x, y, hover, mode } = cursor;
  const glyph = MODE_GLYPH[mode] || 'eye';
  // Soft glow ring (pulses gently with the deterministic tick).
  const pulse = 1 + 0.08 * Math.sin(tick * 0.06);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 15 * pulse, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(232, 196, 120, 0.16)';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#e8c478';
  ctx.stroke();
  // Glyph.
  ctx.strokeStyle = '#f4e2b0';
  ctx.fillStyle = '#f4e2b0';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (glyph === 'eye') {
    ctx.ellipse(x, y, 7, 4.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (glyph === 'hand') {
    ctx.moveTo(x - 5, y + 5); ctx.lineTo(x - 5, y - 1); ctx.lineTo(x - 2, y - 1);
    ctx.lineTo(x - 2, y - 5); ctx.lineTo(x + 1, y - 5); ctx.lineTo(x + 1, y - 1);
    ctx.lineTo(x + 5, y - 1); ctx.lineTo(x + 5, y + 4); ctx.quadraticCurveTo(x + 5, y + 7, x, y + 7);
    ctx.quadraticCurveTo(x - 5, y + 7, x - 5, y + 5); ctx.stroke();
  } else if (glyph === 'chat') {
    ctx.rect(x - 7, y - 6, 14, 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 3, y + 4); ctx.lineTo(x - 5, y + 8); ctx.lineTo(x + 1, y + 4); ctx.stroke();
  } else if (glyph === 'tool') {
    ctx.moveTo(x - 6, y + 6); ctx.lineTo(x + 6, y - 6); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 6, y - 6, 2.4, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.moveTo(x - 6, y + 6); ctx.lineTo(x + 6, y + 6); ctx.lineTo(x + 4, y - 2); ctx.lineTo(x - 4, y - 2); ctx.closePath(); ctx.stroke();
  }
  // Hotspot pill label.
  if (hover) {
    const label = MODE_LABEL[mode] + '  ·  ' + hover.label;
    ctx.font = '600 13px Georgia, serif';
    const w = ctx.measureText(label).width + 18;
    const bx = Math.min(Math.max(x + 18, 8), 960 - w - 8);
    // Pill must never cover a face or the dialogue box (y 420..498):
    // flip above the cursor when low, and clamp inside the scene band.
    let by = y + 18;
    if (by + 22 > 416) by = y - 40;
    if (by < 40) by = 40;
    ctx.fillStyle = 'rgba(12, 10, 8, 0.88)';
    ctx.strokeStyle = '#e8c478';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 22, 11);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f4e2b0';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + 9, by + 11.5);
  }
  ctx.restore();
}

// ---- hotspot pulse (appended) ----
// Space (or the eye button) pulses every active hotspot in the current room.
export function pulseHotspots(ctx, hotspots, tick, pulseUntilTick) {
  if (tick > pulseUntilTick) return;
  ctx.save();
  for (const h of hotspots) {
    const cx = h.x + h.w / 2;
    const cy = h.y + h.h / 2;
    const a = 0.55 + 0.35 * Math.sin(tick * 0.25);
    ctx.beginPath();
    ctx.arc(cx, cy, 12 + 3 * Math.sin(tick * 0.25), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 196, 120, ' + a.toFixed(2) + ')';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#f4e2b0';
    ctx.fill();
  }
  ctx.restore();
}
