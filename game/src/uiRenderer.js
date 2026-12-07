// uiRenderer.js — VITRUM: The Glassblower's Alibi
// All 2D interface chrome: top bar, dialogue box, inventory strip with
// painted vector item icons, title & victory screens. Layout coordinates
// MUST match main.js hit-testing (navHit / inventoryHit / choiceRows):
//   nav: y 8..34, prev x 12..44, next x 916..948, ledger x 760..900
//   inventory slots: y 502..538, 4 slots at x 336+i*76, 72 wide
//   dialogue box: x 40..920, y 420..498; choice rows 246..714, pitch 38
//   ledger panel (when open): x 540..935, y 46..215
// Text is >=18px in the dialogue body so it reads at 300px thumbnails.
import { SCENE_INFO, ITEMS, countClues } from './state.js';
import { currentStep } from './puzzles.js';

export const W = 960;
export const H = 540;

export function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---- top bar ----

export function drawTopBar(ctx, state, audio) {
  ctx.fillStyle = '#0d0a06';
  ctx.fillRect(0, 0, W, 36);
  ctx.strokeStyle = 'rgba(232,196,120,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 36); ctx.lineTo(W, 36); ctx.stroke();
  ctx.fillStyle = '#e8c478';
  ctx.font = '600 15px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('‹', 28, 19);
  ctx.fillText('›', 932, 19);
  ctx.fillStyle = '#f4e2b0';
  ctx.font = '600 16px Georgia, serif';
  const info = SCENE_INFO[state.sceneId];
  ctx.fillText(info.name + '  —  ' + info.sub, 480, 19);
  // Case Ledger button (top-right, never covers the scene).
  ctx.fillStyle = 'rgba(232,196,120,0.14)';
  ctx.strokeStyle = '#e8c478'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(760, 6, 140, 24, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f4e2b0';
  ctx.font = '600 13px Georgia, serif';
  ctx.fillText('Case Ledger  ' + countClues(state) + '/4', 830, 19);
  // Mute state.
  ctx.fillStyle = audio.muted ? '#c66' : '#8a8';
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(audio.muted ? 'MUTED (M)' : 'SOUND (M)', 56, 19);
  ctx.textAlign = 'center';
}

// ---- painted item icons (distinct silhouette + palette per item) ----

export function drawItemIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.lineCap = 'round';
  if (id === 'lens') {
    // Shattered lens: cyan glass ring, crack, bright glint.
    const g = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 13);
    g.addColorStop(0, 'rgba(190,230,255,0.95)');
    g.addColorStop(1, 'rgba(90,140,200,0.85)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#2a4a6a'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 8); ctx.lineTo(cx + 1, cy + 1); ctx.lineTo(cx + 8, cy + 8);
    ctx.moveTo(cx + 1, cy + 1); ctx.lineTo(cx - 4, cy + 7);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - 4, cy - 5, 2, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'key') {
    // Kiln Key: heavy brass, round bow + toothed shaft.
    const g = ctx.createLinearGradient(cx - 12, cy, cx + 14, cy);
    g.addColorStop(0, '#8a6a2a');
    g.addColorStop(0.5, '#e8c478');
    g.addColorStop(1, '#a8823a');
    ctx.strokeStyle = g; ctx.fillStyle = g;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx - 7, cy, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 1, cy); ctx.lineTo(cx + 14, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 9, cy); ctx.lineTo(cx + 9, cy + 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 13, cy + 6); ctx.stroke();
    ctx.fillStyle = '#f4e2b0';
    ctx.beginPath(); ctx.arc(cx - 7, cy, 2, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'tongs') {
    // Brass Tongs: two crossing arms, hinge rivet, hooked tips.
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 10, cy - 12); ctx.lineTo(cx + 3, cy + 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 10, cy - 12); ctx.lineTo(cx - 3, cy + 11); ctx.stroke();
    ctx.strokeStyle = '#e8c478'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + 3, cy + 11); ctx.lineTo(cx + 8, cy + 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 3, cy + 11); ctx.lineTo(cx - 8, cy + 6); ctx.stroke();
    ctx.fillStyle = '#f4e2b0';
    ctx.beginPath(); ctx.arc(cx, cy - 1, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a2a';
    ctx.beginPath(); ctx.arc(cx, cy - 1, 1.4, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'ledger') {
    // Signed Ledger: oxblood book, gold spine, page lines, wax seal.
    const g = ctx.createLinearGradient(cx - 10, cy - 13, cx + 10, cy + 13);
    g.addColorStop(0, '#8a2a1e');
    g.addColorStop(1, '#5a1a12');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(cx - 10, cy - 13, 20, 26, 2); ctx.fill();
    ctx.strokeStyle = '#e8c478'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(cx - 10, cy - 13, 20, 26, 2); ctx.stroke();
    ctx.strokeStyle = '#f4e2b0'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 6); ctx.lineTo(cx + 5, cy - 6);
    ctx.moveTo(cx - 5, cy - 1); ctx.lineTo(cx + 5, cy - 1);
    ctx.moveTo(cx - 5, cy + 4); ctx.lineTo(cx + 1, cy + 4);
    ctx.stroke();
    // Wax seal on the corner.
    ctx.fillStyle = '#c03a2a';
    ctx.beginPath(); ctx.arc(cx + 7, cy + 10, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---- inventory strip ----

export function drawInventory(ctx, state) {
  ctx.fillStyle = '#0d0a06';
  ctx.fillRect(0, 500, W, 40);
  ctx.strokeStyle = 'rgba(232,196,120,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 500); ctx.lineTo(W, 500); ctx.stroke();
  ctx.fillStyle = '#c9a86a';
  ctx.font = '600 12px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('INVENTORY', 16, 520);
  ctx.textAlign = 'center';
  for (let i = 0; i < 4; i++) {
    const sx = 336 + i * 76;
    const id = state.inventory[i];
    ctx.fillStyle = 'rgba(232,196,120,0.08)';
    ctx.strokeStyle = state.selectedItem === id && id ? '#ffd97a' : 'rgba(232,196,120,0.45)';
    ctx.lineWidth = state.selectedItem === id && id ? 2.5 : 1;
    ctx.beginPath(); ctx.roundRect(sx, 502, 72, 36, 6); ctx.fill(); ctx.stroke();
    if (id) {
      drawItemIcon(ctx, id, sx + 18, 520);
      // Label centred in the slot's free half: "Ledger" (~33px at 11px)
      // sits at sx+30..sx+64 inside the 72px box — safe margins both sides.
      const SHORT = { lens: 'Lens', key: 'Key', tongs: 'Tongs', ledger: 'Ledger' };
      ctx.fillStyle = '#f4e2b0';
      ctx.font = '600 11px Georgia, serif';
      ctx.fillText(SHORT[id] || ITEMS[id].name, sx + 47, 520);
    } else {
      ctx.fillStyle = 'rgba(244,226,176,0.3)';
      ctx.font = '11px Georgia, serif';
      ctx.fillText('—', sx + 36, 520);
    }
  }
  // Hint line (current objective) on the right.
  const step = currentStep(state);
  ctx.fillStyle = '#c9a86a';
  ctx.font = 'italic 12px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(step ? 'Next: ' + step.title : 'Case closed', 944, 520);
  ctx.textAlign = 'center';
}

// ---- dialogue box (body text >= 18px, always readable at 300px) ----

export function drawDialogue(ctx, state, rows) {
  const d = state.dialogue;
  if (!d) return;
  ctx.save();
  // Box overlaps the scene bottom (y 420..498); no hotspot sits below y 390.
  ctx.fillStyle = 'rgba(10,8,6,0.94)';
  ctx.strokeStyle = '#e8c478'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(40, 420, 880, 78, 8); ctx.fill(); ctx.stroke();
  // Speaker name in a contrasting colour, with a memory tag when the NPC
  // is recalling something the player did.
  const speakerColor = d.speaker === 'Clara' ? '#9fc6ff'
    : d.speaker === 'Master Aldo' ? '#e8a34c'
    : d.speaker.indexOf('Case Ledger') === 0 ? '#c9a86a' : '#e8c478';
  ctx.fillStyle = speakerColor;
  ctx.font = '700 14px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(d.speaker, 58, 436);
  // Memory indicator: a small brass dot + "remembers" tag, only when THIS
  // NPC actually has a memory entry for the player.
  const npcId = d.speaker === 'Master Aldo' ? 'aldo' : d.speaker === 'Clara' ? 'clara' : null;
  const npcRemembers = npcId && state.memory.some((m) => m.npc === npcId);
  if (npcRemembers) {
    const w = ctx.measureText(d.speaker).width;
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(58 + w + 12, 436, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.font = 'italic 11px Georgia, serif';
    ctx.fillText('remembers', 58 + w + 22, 436);
  }
  ctx.fillStyle = '#f7ecd2';
  ctx.font = '18px Georgia, serif';
  const lines = wrapText(ctx, d.text, 844);
  if (lines[0]) ctx.fillText(lines[0], 58, 458);
  if (lines[1]) ctx.fillText(lines[1], 58, 478);
  ctx.restore();
  // Choice panel (centered overlay) when the dialogue offers choices.
  if (d.choices && rows && rows.length) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 36, W, 404);
    const panelTop = rows[0].y - 26;
    const panelH = (rows.length - 1) * 38 + 68;
    ctx.fillStyle = 'rgba(10,8,6,0.96)';
    ctx.strokeStyle = '#e8c478'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(230, panelTop, 500, panelH, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8c478';
    ctx.font = '700 13px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('CHOOSE YOUR ACCUSATION', 250, rows[0].y - 8);
    rows.forEach((r, i) => {
      ctx.fillStyle = 'rgba(232,196,120,0.10)';
      ctx.beginPath(); ctx.roundRect(246, r.y, 468, 30, 6); ctx.fill();
      ctx.fillStyle = '#f7ecd2';
      ctx.font = '16px Georgia, serif';
      ctx.fillText(d.choices[i].label, 258, r.y + 15);
    });
    ctx.restore();
  }
}

// ---- Case Ledger panel (top-right, only while state.ledgerOpen) ----
// Zone x 540..935, y 46..215: above the figures (Detective hat top ~y 289,
// Aldo head top ~y 286), above the dialogue box and the inventory strip.
// Four evidence lines, gold-checked when the clue is found, dimmed when not.
export function drawLedgerPanel(ctx, state) {
  if (!state.ledgerOpen) return;
  const found = [
    !!state.flags.inspected_kiln,
    !!state.flags.got_ledger,
    !!state.flags.lens_revealed,
    !!state.flags.manifest_found,
  ];
  const lines = [
    'Kiln cold at midnight',
    'Forged ledger signature',
    'Lens etched "V. 11:40 PM"',
    'Canal shipment 11 PM',
  ];
  const n = found.filter(Boolean).length;
  ctx.save();
  // Dark gold-framed card, semi-opaque so the scene still breathes through.
  ctx.fillStyle = 'rgba(14,10,5,0.93)';
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(540, 46, 395, 169, 10); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,196,120,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(546, 52, 383, 157, 8); ctx.stroke();
  // Title + count.
  ctx.fillStyle = '#e8c478';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('CASE LEDGER', 558, 68);
  ctx.fillStyle = '#f4e2b0';
  ctx.font = '600 13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(n + '/4 clues', 917, 68);
  ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgba(232,196,120,0.4)';
  ctx.beginPath(); ctx.moveTo(558, 82); ctx.lineTo(917, 82); ctx.stroke();
  // Evidence rows.
  ctx.font = '14px Georgia, serif';
  for (let i = 0; i < 4; i++) {
    const cy = 100 + i * 28;
    if (found[i]) {
      ctx.fillStyle = '#e8c478';
      ctx.beginPath(); ctx.arc(566, cy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1a1206'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(562, cy); ctx.lineTo(565, cy + 3); ctx.lineTo(571, cy - 3);
      ctx.stroke();
      ctx.fillStyle = '#f7ecd2';
    } else {
      ctx.strokeStyle = 'rgba(244,226,176,0.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(566, cy, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(244,226,176,0.45)';
    }
    ctx.fillText(lines[i], 582, cy);
  }
  ctx.restore();
}

// ---- title & victory (painted backdrop + framed text) ----

export function drawTitle(ctx, state, drawSceneFn) {
  drawSceneFn(ctx, state);
  ctx.fillStyle = 'rgba(5,3,2,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8c478';
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText('V I T R U M', 480, 190);
  ctx.fillStyle = '#f4e2b0';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('The Glassblower’s Alibi', 480, 232);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#c9a86a';
  ctx.fillText('A point-and-click mystery in three painted rooms. Six clues. One lie.', 480, 268);
  ctx.fillStyle = 'rgba(232,196,120,0.16)';
  ctx.strokeStyle = '#e8c478'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(320, 400, 320, 48, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f4e2b0';
  ctx.font = '600 20px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('ENTER THE GLASSWORKS', 480, 425);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#c9a86a';
  ctx.fillText('Click to walk · 1–4 select items · H hint · Space reveals hotspots · M mute', 480, 480);
  ctx.textBaseline = 'alphabetic';
}

export function drawVictory(ctx, state, drawSceneFn) {
  drawSceneFn(ctx, state);
  ctx.fillStyle = 'rgba(5,3,2,0.66)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('THE ALIBI HOLDS', 480, 170);
  ctx.fillStyle = '#f4e2b0';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('The courier swapped the lens at 11:40 PM. Aldo never left his kiln.', 480, 208);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#e8c478';
  const secs = Math.floor(state.tick / 60);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  ctx.fillText('Time  ' + mm + ':' + ss + '    ·    Clues  4/4    ·    Hints used  ' + state.hintsUsed + '    ·    Actions  ' + state.actionsTaken, 480, 260);
  ctx.fillStyle = 'rgba(232,196,120,0.16)';
  ctx.strokeStyle = '#e8c478'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(380, 440, 200, 44, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f4e2b0';
  ctx.font = '600 18px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('PLAY AGAIN', 480, 463);
  ctx.textBaseline = 'alphabetic';
}
