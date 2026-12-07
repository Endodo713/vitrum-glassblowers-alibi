// paintedScenes.js — VITRUM: The Glassblower's Alibi
// Gouache / storybook procedural painting, Canvas 2D only, zero network.
// Each scene is painted ONCE into an offscreen cache canvas (deterministic:
// grain + brushwork come from mulberry32(SEED + scene salt), never from the
// live state RNG). Per-frame overlays (flicker, shimmer, motes, hotspot
// glow, state changes) are drawn on top of the cached painting.
// Logical canvas is 960x540; scene area y 36..440, floor line y ~392.
import { SEED, mulberry32, SCENES } from './state.js';
import { pulseHotspots } from './cursorSystem.js';

const W = 960;
const H = 540;
const cache = new Map();

// ---- painter helpers (deterministic, seeded) ----

function dab(c, rng, x, y, rx, ry, color, alpha) {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.9, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// Layered gouache strokes: many soft overlapping dabs in a palette.
function brushField(c, rng, x, y, w, h, palette, n, rMin, rMax, aMin, aMax) {
  for (let i = 0; i < n; i++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    const col = palette[Math.floor(rng() * palette.length)];
    dab(c, rng, px, py, rMin + rng() * (rMax - rMin), (rMin + rng() * (rMax - rMin)) * 0.6,
      col, aMin + rng() * (aMax - aMin));
  }
}

// Deterministic paper grain over the whole scene.
function grain(c, rng, alpha) {
  c.save();
  for (let i = 0; i < 2600; i++) {
    const x = rng() * W;
    const y = 36 + rng() * 404;
    const v = rng();
    c.fillStyle = v > 0.5 ? 'rgba(255,240,210,' + (alpha * rng()).toFixed(3) + ')'
                          : 'rgba(0,0,0,' + (alpha * rng()).toFixed(3) + ')';
    c.fillRect(x, y, 1 + rng() * 1.6, 1 + rng() * 1.2);
  }
  c.restore();
}

function vignette(c) {
  const g = c.createRadialGradient(480, 240, 180, 480, 240, 640);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  c.fillStyle = g;
  c.fillRect(0, 36, W, 404);
}

// Soft radial light pool.
function lightPool(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 6, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// Stone floor with perspective slab lines + brush texture.
function floorSlabs(c, rng, base, line, palette) {
  c.fillStyle = base;
  c.fillRect(0, 392, W, 48);
  brushField(c, rng, 0, 392, W, 48, palette, 90, 6, 26, 0.05, 0.16);
  c.strokeStyle = line;
  c.lineWidth = 1;
  for (let y = 402; y < 440; y += 9) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
  }
  // Perspective joints.
  c.beginPath();
  c.moveTo(180, 392); c.lineTo(120, 440);
  c.moveTo(480, 392); c.lineTo(480, 440);
  c.moveTo(780, 392); c.lineTo(840, 440);
  c.stroke();
}

// ---- FURNACE HALL (warm amber, kiln focal point) ----

function buildFurnaceHall(c, rng) {
  // Wall: warm brown gradient + gouache field.
  const sky = c.createLinearGradient(0, 36, 0, 440);
  sky.addColorStop(0, '#241609');
  sky.addColorStop(0.55, '#3a2410');
  sky.addColorStop(1, '#1c1108');
  c.fillStyle = sky;
  c.fillRect(0, 36, W, 404);
  brushField(c, rng, 0, 36, W, 360, ['#4a2f16', '#2e1c0b', '#573a1a', '#1e1206'], 220, 8, 34, 0.05, 0.14);
  // Timber beams.
  c.fillStyle = '#170d05';
  c.fillRect(0, 36, W, 14);
  c.fillRect(0, 150, W, 8);
  c.fillStyle = 'rgba(232,196,120,0.10)';
  c.fillRect(0, 50, W, 2);
  // Big stone kiln (hotspot kiln 90,120,180x200): arched furnace, glowing mouth.
  c.save();
  c.fillStyle = '#4c3a28';
  c.beginPath();
  c.moveTo(90, 330); c.lineTo(90, 180);
  c.quadraticCurveTo(90, 110, 180, 110);
  c.quadraticCurveTo(270, 110, 270, 180);
  c.lineTo(270, 330); c.closePath(); c.fill();
  // Stone courses.
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2;
  for (let y = 150; y < 330; y += 34) {
    c.beginPath(); c.moveTo(92, y); c.lineTo(268, y); c.stroke();
  }
  c.beginPath(); c.moveTo(180, 112); c.lineTo(180, 330); c.stroke();
  // Kiln mouth: dark arch with molten core.
  const mouth = c.createRadialGradient(180, 250, 6, 180, 250, 62);
  mouth.addColorStop(0, '#ffd97a');
  mouth.addColorStop(0.45, '#ff7a1e');
  mouth.addColorStop(1, '#3a0d00');
  c.fillStyle = mouth;
  c.beginPath();
  c.moveTo(128, 320); c.lineTo(128, 250);
  c.quadraticCurveTo(128, 205, 180, 205);
  c.quadraticCurveTo(232, 205, 232, 250);
  c.lineTo(232, 320); c.closePath(); c.fill();
  // Ash bed + a pale lens shard glinting in the ash (step-1 clue).
  c.fillStyle = '#191008';
  c.beginPath(); c.ellipse(180, 322, 58, 10, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(190,220,255,0.85)';
  c.beginPath(); c.ellipse(196, 318, 7, 4, -0.5, 0, Math.PI * 2); c.fill();
  c.restore();
  // Furnace door (hotspot 300,80,120x110): chained iron door, upper wall.
  c.save();
  c.fillStyle = '#241a12';
  c.beginPath(); c.roundRect(300, 80, 120, 110, 8); c.fill();
  c.strokeStyle = '#0d0906'; c.lineWidth = 3;
  c.strokeRect(308, 88, 104, 94);
  c.strokeStyle = 'rgba(190,170,140,0.5)'; c.lineWidth = 2;
  c.beginPath();
  c.moveTo(310, 120); c.lineTo(410, 150);
  c.moveTo(410, 120); c.lineTo(310, 150);
  c.stroke();
  c.fillStyle = '#c9a86a';
  c.beginPath(); c.arc(360, 168, 5, 0, Math.PI * 2); c.fill();
  c.restore();
  // Bottle rack (hotspot 800,90,120x180): three shelves, coloured glass.
  c.save();
  c.fillStyle = '#2a1c0e';
  c.fillRect(796, 86, 128, 190);
  const bottleCols = ['#3f7a4a', '#3a5a8a', '#b07a2a', '#5a3a6a', '#2a6a5a'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = 108 + shelf * 56;
    c.fillStyle = '#4a2f16';
    c.fillRect(802, sy + 34, 116, 6);
    for (let b = 0; b < 4; b++) {
      const bx = 810 + b * 28;
      const col = bottleCols[(shelf * 4 + b) % bottleCols.length];
      c.fillStyle = col;
      c.beginPath(); c.roundRect(bx, sy, 18, 34, 5); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(bx + 3, sy + 5, 3, 22);
    }
  }
  c.restore();
  // Blowpipe table (hotspot 330,230,190x120): wooden bench, rods, glass blobs.
  c.save();
  c.fillStyle = '#33220f';
  c.beginPath(); c.roundRect(330, 300, 190, 18, 4); c.fill();
  c.fillRect(342, 318, 12, 74);
  c.fillRect(496, 318, 12, 74);
  // Blowpipes: long rods leaning on the bench.
  c.strokeStyle = '#8a6b42'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(350, 300); c.lineTo(392, 238); c.stroke();
  c.beginPath(); c.moveTo(372, 300); c.lineTo(414, 244); c.stroke();
  c.beginPath(); c.moveTo(440, 300); c.lineTo(404, 252); c.stroke();
  // Molten glass blobs on rod tips.
  c.fillStyle = '#ff9a2a';
  c.beginPath(); c.arc(392, 236, 7, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(414, 242, 6, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,190,90,0.9)';
  c.beginPath(); c.arc(404, 250, 5, 0, Math.PI * 2); c.fill();
  // Cold pipes racked below.
  c.strokeStyle = '#5a4630'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(348, 344); c.lineTo(500, 344); c.stroke();
  c.restore();
  // Warm light pool from the kiln mouth.
  lightPool(c, 180, 250, 230, 'rgba(255,140,40,0.30)');
  lightPool(c, 180, 250, 110, 'rgba(255,190,90,0.28)');
  floorSlabs(c, rng, '#2a1a0c', 'rgba(255,255,255,0.05)', ['#3a2410', '#1e1206', '#4a2f16']);
  grain(c, rng, 0.10);
  vignette(c);
}

// ---- COOLING VAULT (blue-silver moonlight, diagonal shaft) ----

function buildCoolingVault(c, rng) {
  // Wall: deep blue gradient + gouache field.
  const sky = c.createLinearGradient(0, 36, 0, 440);
  sky.addColorStop(0, '#0a1226');
  sky.addColorStop(0.55, '#14264a');
  sky.addColorStop(1, '#0a0f1e');
  c.fillStyle = sky;
  c.fillRect(0, 36, W, 404);
  brushField(c, rng, 0, 36, W, 360, ['#1a3058', '#0c142e', '#22386a', '#081020'], 220, 8, 34, 0.05, 0.14);
  // Stone columns.
  c.fillStyle = '#0c1428';
  c.fillRect(40, 36, 26, 356);
  c.fillRect(894, 36, 26, 356);
  c.fillStyle = 'rgba(180,200,255,0.10)';
  c.fillRect(44, 36, 3, 356);
  c.fillRect(898, 36, 3, 356);
  // Moon window (hotspot 820,70,100x130): tall round-arched window, moon disc.
  c.save();
  c.fillStyle = '#060a18';
  c.beginPath();
  c.moveTo(820, 200); c.lineTo(820, 110);
  c.quadraticCurveTo(820, 70, 870, 70);
  c.quadraticCurveTo(920, 70, 920, 110);
  c.lineTo(920, 200); c.closePath(); c.fill();
  c.strokeStyle = '#2a3a5e'; c.lineWidth = 4; c.stroke();
  // Moon + halo.
  lightPool(c, 870, 118, 60, 'rgba(200,220,255,0.55)');
  c.fillStyle = '#e8f0ff';
  c.beginPath(); c.arc(870, 118, 22, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(160,180,220,0.6)';
  c.beginPath(); c.arc(862, 112, 4, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(878, 126, 3, 0, Math.PI * 2); c.fill();
  // Mullion cross.
  c.strokeStyle = '#2a3a5e'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(870, 72); c.lineTo(870, 200); c.stroke();
  c.beginPath(); c.moveTo(822, 138); c.lineTo(918, 138); c.stroke();
  c.restore();
  // Diagonal moonlight shaft: window -> floor pool (painted, static).
  c.save();
  c.fillStyle = 'rgba(170,200,255,0.10)';
  c.beginPath();
  c.moveTo(830, 140); c.lineTo(910, 140); c.lineTo(760, 392); c.lineTo(600, 392);
  c.closePath(); c.fill();
  c.fillStyle = 'rgba(190,215,255,0.07)';
  c.beginPath();
  c.moveTo(850, 140); c.lineTo(890, 140); c.lineTo(720, 392); c.lineTo(650, 392);
  c.closePath(); c.fill();
  c.restore();
  // Locked glass cabinet (hotspot 110,110,170x220): brass frame, shelves.
  c.save();
  c.fillStyle = '#1a2438';
  c.beginPath(); c.roundRect(110, 110, 170, 220, 6); c.fill();
  c.strokeStyle = '#c9a86a'; c.lineWidth = 4;
  c.beginPath(); c.roundRect(110, 110, 170, 220, 6); c.stroke();
  // Glass panes (cool sheen).
  c.fillStyle = 'rgba(140,180,230,0.12)';
  c.fillRect(122, 122, 146, 196);
  c.fillStyle = 'rgba(220,235,255,0.20)';
  c.beginPath();
  c.moveTo(140, 122); c.lineTo(170, 122); c.lineTo(140, 318); c.lineTo(122, 318);
  c.closePath(); c.fill();
  // Shelves with glassware.
  for (let s = 0; s < 3; s++) {
    const sy = 150 + s * 56;
    c.fillStyle = '#2a3a5e';
    c.fillRect(122, sy + 30, 146, 4);
    for (let b = 0; b < 4; b++) {
      const bx = 132 + b * 36;
      c.fillStyle = 'rgba(180,210,250,0.75)';
      c.beginPath(); c.roundRect(bx, sy, 16, 30, 4); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillRect(bx + 3, sy + 4, 2, 20);
    }
  }
  // Brass lock + ledger spine visible on the middle shelf.
  c.fillStyle = '#e8c478';
  c.beginPath(); c.arc(268, 220, 8, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#0d0a06';
  c.beginPath(); c.arc(268, 220, 3.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#7a2a1e';
  c.fillRect(196, 206, 10, 28);
  c.restore();
  // Prismatic lens table (hotspot 360,240,200x110): dark table, prism, caustics.
  c.save();
  c.fillStyle = '#0e1626';
  c.beginPath(); c.roundRect(360, 290, 200, 16, 4); c.fill();
  c.fillRect(374, 306, 12, 86);
  c.fillRect(534, 306, 12, 86);
  // Prism: glass triangle catching moonlight.
  const prism = c.createLinearGradient(430, 250, 500, 290);
  prism.addColorStop(0, 'rgba(190,220,255,0.9)');
  prism.addColorStop(0.5, 'rgba(140,170,240,0.75)');
  prism.addColorStop(1, 'rgba(90,120,200,0.8)');
  c.fillStyle = prism;
  c.beginPath();
  c.moveTo(430, 290); c.lineTo(465, 240); c.lineTo(500, 290);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(240,245,255,0.8)'; c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(430, 290); c.lineTo(465, 240); c.lineTo(500, 290);
  c.closePath(); c.stroke();
  // Faint spectrum fan on the table.
  c.save();
  c.globalAlpha = 0.5;
  const spec = ['#ff5a4a', '#ffb02a', '#7ad06a', '#4aa8e8', '#8a6ad0'];
  for (let i = 0; i < 5; i++) {
    c.strokeStyle = spec[i];
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(465, 288);
    c.lineTo(480 + i * 12, 306);
    c.stroke();
  }
  c.restore();
  // A cracked lens resting beside the prism: short zigzag chip in the
  // lower-left quadrant only (a full-diameter crack reads as a "no" sign).
  c.strokeStyle = 'rgba(200,225,255,0.9)'; c.lineWidth = 2;
  c.beginPath(); c.arc(520, 278, 11, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.moveTo(512, 282); c.lineTo(517, 286); c.lineTo(514, 289); c.stroke();
  c.restore();
  lightPool(c, 870, 118, 190, 'rgba(160,190,255,0.28)');
  lightPool(c, 680, 392, 130, 'rgba(170,200,255,0.16)');
  floorSlabs(c, rng, '#101a30', 'rgba(180,200,255,0.07)', ['#16243e', '#0a1226', '#1c2c4a']);
  grain(c, rng, 0.10);
  vignette(c);
}

// ---- CANAL COURTYARD (emerald night, gold lantern reflections) ----

function buildCanalCourtyard(c, rng) {
  // Sky: emerald night + gouache field + stars.
  const sky = c.createLinearGradient(0, 36, 0, 440);
  sky.addColorStop(0, '#04120d');
  sky.addColorStop(0.55, '#0a2e22');
  sky.addColorStop(1, '#03100b');
  c.fillStyle = sky;
  c.fillRect(0, 36, W, 404);
  brushField(c, rng, 0, 36, W, 300, ['#0e3a2a', '#062015', '#123f2e', '#04160e'], 200, 8, 34, 0.05, 0.14);
  // Stars (seeded, deterministic).
  for (let i = 0; i < 60; i++) {
    const sx = rng() * W;
    const sy = 40 + rng() * 150;
    c.fillStyle = 'rgba(220,240,255,' + (0.25 + rng() * 0.55).toFixed(2) + ')';
    c.beginPath(); c.arc(sx, sy, 0.7 + rng() * 1.1, 0, Math.PI * 2); c.fill();
  }
  // Distant rooftops + a domed tower silhouette.
  c.fillStyle = '#03100b';
  c.beginPath();
  c.moveTo(0, 240);
  c.lineTo(120, 240); c.lineTo(150, 190); c.lineTo(180, 240);
  c.lineTo(330, 240); c.lineTo(360, 205); c.lineTo(390, 240);
  c.lineTo(700, 240); c.lineTo(730, 175); c.lineTo(760, 240);
  c.lineTo(960, 240); c.lineTo(960, 330); c.lineTo(0, 330); c.closePath(); c.fill();
  // Stone bridge arc (background right).
  c.fillStyle = '#0a241a';
  c.beginPath();
  c.moveTo(640, 340); c.lineTo(640, 300);
  c.quadraticCurveTo(780, 230, 920, 300);
  c.lineTo(920, 340);
  c.quadraticCurveTo(780, 285, 640, 340);
  c.closePath(); c.fill();
  // Quay wall + canal water.
  c.fillStyle = '#0a2018';
  c.fillRect(0, 330, W, 62);
  const water = c.createLinearGradient(0, 360, 0, 440);
  water.addColorStop(0, '#0d3325');
  water.addColorStop(1, '#04120d');
  c.fillStyle = water;
  c.fillRect(0, 360, W, 80);
  // Mooring posts.
  c.fillStyle = '#1c2a22';
  c.fillRect(540, 330, 14, 46);
  c.fillRect(880, 330, 14, 46);
  // Oil lantern post (hotspot 360,120,80x120): iron post + hanging lantern.
  c.save();
  c.strokeStyle = '#141a16'; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(400, 340); c.lineTo(400, 140); c.stroke();
  c.beginPath(); c.moveTo(400, 140); c.quadraticCurveTo(430, 130, 448, 148); c.stroke();
  // Lantern: brass cage, warm glass.
  c.fillStyle = '#2a1c0e';
  c.beginPath(); c.roundRect(436, 148, 26, 40, 6); c.fill();
  const lampGlow = c.createRadialGradient(449, 168, 2, 449, 168, 16);
  lampGlow.addColorStop(0, '#ffe9a8');
  lampGlow.addColorStop(0.6, '#ffb02a');
  lampGlow.addColorStop(1, 'rgba(255,140,40,0.15)');
  c.fillStyle = lampGlow;
  c.beginPath(); c.ellipse(449, 168, 11, 15, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#c9a86a'; c.lineWidth = 1.5;
  c.beginPath(); c.roundRect(436, 148, 26, 40, 6); c.stroke();
  c.restore();
  lightPool(c, 449, 168, 150, 'rgba(255,190,90,0.30)');
  // Shipping crate (hotspot 120,260,170x110): nailed wood, VETRI stencil.
  c.save();
  c.fillStyle = '#5a3d1e';
  c.beginPath(); c.roundRect(120, 260, 170, 110, 4); c.fill();
  c.strokeStyle = '#3a2810'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(120, 296); c.lineTo(290, 296); c.stroke();
  c.beginPath(); c.moveTo(120, 332); c.lineTo(290, 332); c.stroke();
  c.beginPath(); c.moveTo(205, 260); c.lineTo(205, 370); c.stroke();
  // Corner nails.
  c.fillStyle = '#1e1408';
  for (const [nx, ny] of [[132, 272], [278, 272], [132, 358], [278, 358], [205, 272], [205, 358]]) {
    c.beginPath(); c.arc(nx, ny, 3, 0, Math.PI * 2); c.fill();
  }
  // Stencil.
  c.fillStyle = 'rgba(240,220,180,0.85)';
  c.font = '700 20px Georgia, serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('VETRI', 205, 312);
  c.font = '11px Georgia, serif';
  c.fillText('NIGHT SHIPMENT', 205, 348);
  c.restore();
  // Delivery cart (hotspot 800,240,120x120): bed, wheel, sacks.
  c.save();
  c.fillStyle = '#3a2810';
  c.beginPath(); c.roundRect(800, 300, 120, 20, 4); c.fill();
  c.fillStyle = '#4a3016';
  c.fillRect(806, 270, 40, 32);
  c.fillRect(850, 274, 40, 28);
  c.fillStyle = '#2a1c0e';
  c.beginPath(); c.arc(860, 330, 18, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#8a6b42'; c.lineWidth = 3;
  c.beginPath(); c.arc(860, 330, 18, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.moveTo(860, 330); c.lineTo(800, 300); c.stroke();
  c.strokeStyle = '#5a4630'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(800, 300); c.lineTo(770, 262); c.stroke();
  c.restore();
  // Canal dock planks (hotspot 560,300,220x90) over the water.
  c.save();
  c.fillStyle = '#241a10';
  c.beginPath(); c.roundRect(560, 330, 220, 26, 4); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 2;
  for (let x = 580; x < 780; x += 28) {
    c.beginPath(); c.moveTo(x, 330); c.lineTo(x, 356); c.stroke();
  }
  c.restore();
  grain(c, rng, 0.10);
  vignette(c);
}

// ---- cache + dynamic scene drawing ----

const BUILDERS = {
  furnace_hall: buildFurnaceHall,
  cooling_vault: buildCoolingVault,
  canal_courtyard: buildCanalCourtyard,
};

function getSceneCache(sceneId) {
  let cv = cache.get(sceneId);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  const salt = { furnace_hall: 11, cooling_vault: 47, canal_courtyard: 83 }[sceneId] || 1;
  const rng = mulberry32(SEED + salt * 7919);
  BUILDERS[sceneId](c, rng);
  cache.set(sceneId, cv);
  return cv;
}

// Draw the current scene: cached painting + deterministic dynamic overlays
// (flicker, shimmer, motes, hotspot glow, state changes).
export function drawScene(ctx, state) {
  ctx.drawImage(getSceneCache(state.sceneId), 0, 0);
  const t = state.tick;
  // Furnace flicker: breathing amber glow over the kiln mouth.
  if (state.sceneId === 'furnace_hall') {
    const f = 0.24 + 0.07 * Math.sin(t * 0.05) + 0.03 * Math.sin(t * 0.13 + 1.7);
    lightPool(ctx, 180, 250, 200, 'rgba(255,140,40,' + f.toFixed(3) + ')');
  }
  // Moonbeam shimmer in the vault.
  if (state.sceneId === 'cooling_vault') {
    const a = 0.05 + 0.02 * Math.sin(t * 0.02);
    ctx.fillStyle = 'rgba(180,210,255,' + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(840, 140); ctx.lineTo(900, 140); ctx.lineTo(740, 392); ctx.lineTo(630, 392);
    ctx.closePath(); ctx.fill();
  }
  // Canal water shimmer + golden lantern reflection.
  if (state.sceneId === 'canal_courtyard') {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const yy = 366 + i * 12;
      ctx.strokeStyle = 'rgba(255,190,90,' + (0.22 - i * 0.025).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const wob = 26 * Math.sin(t * 0.03 + i * 1.3);
      ctx.moveTo(449 + wob - 14, yy);
      ctx.lineTo(449 + wob + 14, yy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120,220,180,0.16)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const yy = 400 + i * 9;
      ctx.beginPath();
      ctx.moveTo(560, yy);
      ctx.lineTo(560 + 170 + 24 * Math.sin(t * 0.02 + i), yy);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Dust motes (deterministic positions from state, drift by tick).
  ctx.fillStyle = 'rgba(232,196,120,0.5)';
  for (const m of state.motes) {
    const yy = m.y + 8 * Math.sin(t * 0.01 * m.s + m.p);
    ctx.beginPath(); ctx.arc(m.x, yy, m.r, 0, Math.PI * 2); ctx.fill();
  }
  // State overlays: cabinet swung open / crate lid ajar / lens etching glow.
  if (state.sceneId === 'cooling_vault' && state.flags.cabinet_open) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,30,52,0.95)';
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(110, 110); ctx.lineTo(52, 130); ctx.lineTo(52, 330); ctx.lineTo(110, 330);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (state.sceneId === 'cooling_vault' && state.flags.lens_revealed) {
    ctx.save();
    const pulse = 0.55 + 0.25 * Math.sin(t * 0.04);
    ctx.fillStyle = 'rgba(190,230,255,' + pulse.toFixed(2) + ')';
    ctx.font = '700 13px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('V. 11:40 PM', 465, 262);
    ctx.restore();
  }
  if (state.sceneId === 'canal_courtyard' && state.flags.crate_open) {
    ctx.save();
    ctx.fillStyle = '#5a3d1e';
    ctx.strokeStyle = '#3a2810'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 260); ctx.lineTo(196, 214); ctx.lineTo(266, 260); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9a86a';
    drawStraw(ctx);
    ctx.restore();
  }
  // Hotspot markers: warm glow dots, part of the painting.
  for (const h of SCENES[state.sceneId].hotspots) {
    const cx = h.x + h.w / 2;
    const cy = h.y + h.h / 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 14);
    g.addColorStop(0, 'rgba(255,214,120,0.75)');
    g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244,226,176,0.9)'; ctx.fill();
  }
  // Hover highlight: warm outline + glow on the hovered hotspot.
  if (state.cursor.hover) {
    const h = state.cursor.hover;
    ctx.save();
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2;
    ctx.shadowColor = '#e8c478'; ctx.shadowBlur = 14;
    ctx.strokeRect(h.x, h.y, h.w, h.h);
    ctx.restore();
  }
  pulseHotspots(ctx, SCENES[state.sceneId].hotspots, t, state.pulseUntilTick);
}

// Straw spilling from the open crate (tiny deterministic strokes).
function drawStraw(ctx) {
  ctx.strokeStyle = 'rgba(220,190,120,0.9)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    const x = 150 + i * 18;
    ctx.beginPath();
    ctx.moveTo(x, 262); ctx.lineTo(x + 6 - (i % 3) * 6, 250);
    ctx.stroke();
  }
}

// ---- figures ----

// The detective: dark cloak, wide-brim hat, rim light on the side facing
// the room's key light. Walk cycle bobs the cloak and swings the hem.
export function drawDetective(ctx, state) {
  const p = state.player;
  const x = p.x;
  const feetY = p.y + 8;
  const rim = state.sceneId === 'cooling_vault' ? '#9fc6ff'
    : state.sceneId === 'canal_courtyard' ? '#ffd97a' : '#ffb25e';
  const rimSide = state.sceneId === 'cooling_vault' ? 1 : -1; // moon right, kiln/lantern left
  const walking = p.walking;
  const phase = (p.stepAlt / 52) * Math.PI * 2;
  const bob = walking ? Math.abs(Math.sin(phase)) * 3 : 0;
  const sway = walking ? Math.sin(phase) * 4 : 0;
  ctx.save();
  // Cloak.
  ctx.fillStyle = '#101014';
  ctx.beginPath();
  ctx.moveTo(x - 17, feetY);
  ctx.lineTo(x - 10 + sway * 0.4, feetY - 76 - bob);
  ctx.lineTo(x + 10 + sway * 0.4, feetY - 76 - bob);
  ctx.lineTo(x + 17, feetY);
  ctx.closePath(); ctx.fill();
  // Legs while walking (two dark strides under the hem).
  if (walking) {
    ctx.strokeStyle = '#0a0a0e';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    const s1 = Math.sin(phase) * 9;
    const s2 = Math.sin(phase + Math.PI) * 9;
    ctx.beginPath(); ctx.moveTo(x - 4, feetY - 4); ctx.lineTo(x - 4 + s1, feetY + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 4, feetY - 4); ctx.lineTo(x + 4 + s2, feetY + 2); ctx.stroke();
  }
  // Head + wide-brim hat.
  ctx.fillStyle = '#101014';
  ctx.beginPath(); ctx.arc(x, feetY - 88 - bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, feetY - 94 - bob, 21, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - 9, feetY - 111 - bob, 18, 17);
  // Sharper hat: a dark band across the crown + a defined brim edge.
  ctx.fillStyle = '#000000';
  ctx.fillRect(x - 9, feetY - 106 - bob, 18, 4);
  ctx.strokeStyle = '#4a4a58'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x, feetY - 94 - bob, 21, 5, 0, 0, Math.PI); ctx.stroke();
  ctx.strokeStyle = 'rgba(201,168,106,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - 9, feetY - 101 - bob); ctx.lineTo(x + 9, feetY - 101 - bob); ctx.stroke();
  // Raised coat collar: two pointed flaps framing the neck.
  ctx.fillStyle = '#20202a';
  ctx.beginPath();
  ctx.moveTo(x - 12, feetY - 70 - bob); ctx.lineTo(x - 3, feetY - 90 - bob); ctx.lineTo(x - 1, feetY - 70 - bob);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 12, feetY - 70 - bob); ctx.lineTo(x + 3, feetY - 90 - bob); ctx.lineTo(x + 1, feetY - 70 - bob);
  ctx.closePath(); ctx.fill();
  // Belt breaks the cone: brass-buckled line across the waist.
  ctx.strokeStyle = 'rgba(201,168,106,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 13, feetY - 38); ctx.lineTo(x + 13, feetY - 38); ctx.stroke();
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(x - 3, feetY - 41, 6, 6);
  // Right arm, bent forward, holding a magnifier low in front of the coat.
  ctx.strokeStyle = '#141419'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 9, feetY - 70 - bob); ctx.lineTo(x - 4, feetY - 48); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 4, feetY - 48); ctx.lineTo(x + 2, feetY - 40); ctx.stroke();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 2, feetY - 40); ctx.lineTo(x + 2, feetY - 36); ctx.stroke();
  ctx.fillStyle = 'rgba(150,200,255,0.4)';
  ctx.beginPath(); ctx.arc(x + 2, feetY - 29, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8c478'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + 2, feetY - 29, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, feetY - 31, 1.6, 0, Math.PI * 2); ctx.fill();
  // Rim light on the light-facing edge.
  ctx.strokeStyle = rim; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + rimSide * 10, feetY - 76 - bob);
  ctx.lineTo(x + rimSide * 16, feetY - 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, feetY - 88 - bob, 11, rimSide > 0 ? -1.2 : Math.PI - 1.2, rimSide > 0 ? 1.2 : Math.PI + 1.2);
  ctx.stroke();
  // Faint coat collar glint.
  ctx.strokeStyle = 'rgba(232,196,120,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - 6, feetY - 74 - bob); ctx.lineTo(x + 6, feetY - 74 - bob); ctx.stroke();
  ctx.restore();
}

// NPCs: Master Aldo (furnace hall, leather apron) and Clara (cooling vault).
export function drawNpc(ctx, state) {
  if (state.sceneId === 'furnace_hall') {
    const x = 695, feetY = 380;
    ctx.save();
    // Leather apron over a work shirt.
    ctx.fillStyle = '#6a4a22';
    ctx.beginPath();
    ctx.moveTo(x - 20, feetY); ctx.lineTo(x - 12, feetY - 84);
    ctx.lineTo(x + 12, feetY - 84); ctx.lineTo(x + 20, feetY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6b42';
    ctx.fillRect(x - 12, feetY - 84, 24, 40);
    // Shoulders + upper arms: rounded caps, then sleeves down to the
    // folded forearms, so the figure reads as a man, not a cone.
    ctx.fillStyle = '#5a3d1e';
    ctx.beginPath(); ctx.ellipse(x - 13, feetY - 80, 7, 5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 13, feetY - 80, 7, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3d1e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 14, feetY - 78); ctx.lineTo(x - 10, feetY - 58); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 14, feetY - 78); ctx.lineTo(x + 10, feetY - 58); ctx.stroke();
    // Arms folded: two horizontal bars.
    ctx.fillStyle = '#5a3d1e';
    ctx.beginPath(); ctx.roundRect(x - 16, feetY - 58, 32, 9, 4); ctx.fill();
    // Head: grey beard + cap.
    ctx.fillStyle = '#c9a586';
    ctx.beginPath(); ctx.arc(x, feetY - 94, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8d0c0';
    ctx.beginPath();
    ctx.moveTo(x - 9, feetY - 88); ctx.lineTo(x + 9, feetY - 88);
    ctx.lineTo(x + 6, feetY - 76); ctx.lineTo(x - 6, feetY - 76);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath(); ctx.ellipse(x, feetY - 102, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Warm rim light from the kiln (left).
    ctx.strokeStyle = '#ffb25e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x - 12, feetY - 82); ctx.lineTo(x - 19, feetY - 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, feetY - 94, 12, Math.PI - 1.1, Math.PI + 1.1); ctx.stroke();
    ctx.restore();
  }
  if (state.sceneId === 'cooling_vault') {
    const x = 715, feetY = 384;
    ctx.save();
    // Pale blue-grey dress, high collar.
    ctx.fillStyle = '#8fa8cc';
    ctx.beginPath();
    ctx.moveTo(x - 18, feetY); ctx.lineTo(x - 11, feetY - 88);
    ctx.lineTo(x + 11, feetY - 88); ctx.lineTo(x + 18, feetY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b8c8e8';
    ctx.beginPath(); ctx.roundRect(x - 11, feetY - 88, 22, 34, 5); ctx.fill();
    // Shoulders + long sleeves at the sides, with pale hands.
    ctx.fillStyle = '#7a94b8';
    ctx.beginPath(); ctx.ellipse(x - 12, feetY - 84, 6, 5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 12, feetY - 84, 6, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 14, feetY - 84); ctx.lineTo(x - 18, feetY - 44);
    ctx.lineTo(x - 11, feetY - 44); ctx.lineTo(x - 8, feetY - 84);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 14, feetY - 84); ctx.lineTo(x + 18, feetY - 44);
    ctx.lineTo(x + 11, feetY - 44); ctx.lineTo(x + 8, feetY - 84);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8c8b8';
    ctx.beginPath(); ctx.arc(x - 14, feetY - 42, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 14, feetY - 42, 3.5, 0, Math.PI * 2); ctx.fill();
    // Hair bun + pale face.
    ctx.fillStyle = '#d8c8b8';
    ctx.beginPath(); ctx.arc(x, feetY - 98, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2018';
    ctx.beginPath(); ctx.arc(x, feetY - 106, 9, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(x, feetY - 110, 5, 0, Math.PI * 2); ctx.fill();
    // Cool rim light from the moon window (right).
    ctx.strokeStyle = '#9fc6ff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x + 11, feetY - 86); ctx.lineTo(x + 17, feetY - 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, feetY - 98, 11, -1.1, 1.1); ctx.stroke();
    ctx.restore();
  }
}
