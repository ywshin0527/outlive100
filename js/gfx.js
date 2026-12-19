// OUTLIVE 100 — 타일, 소품, 아이콘, 캐릭터 스프라이트 그리기
import { TILE, COMPANION_NAMES } from './data.js';
import { T, PROPS } from './world.js';
import { Grid, shade, mix, rng, topView, flipX, CHARS, drawGrid } from './art.js';

const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const px = (c, x, y, col, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

// ---------- 지면 ----------
function noise(c, ox, oy, tx, ty, cols, n) {
  for (let k = 0; k < n; k++) px(c, ox + Math.floor(hash(tx, ty, k) * 16), oy + Math.floor(hash(ty, tx, k + 7) * 16), cols[k % cols.length]);
}
const FLOORS = [
  (c, x, y, tx, ty) => { for (let r = 0; r < 4; r++) { px(c, x, y + r * 4, (r + ty) % 2 ? '#8a6a48' : '#80613f', 16, 4); px(c, x, y + r * 4 + 3, '#664c33', 16, 1); px(c, x + ((r * 7 + tx * 5) % 16), y + r * 4, '#664c33', 1, 3); } },
  (c, x, y, tx, ty) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { px(c, x + i * 8, y + j * 8, (i + j + tx + ty) % 2 ? '#b9b6ae' : '#aeaba2', 8, 8); px(c, x + i * 8, y + j * 8 + 7, '#9a978e', 8, 1); px(c, x + i * 8 + 7, y + j * 8, '#9a978e', 1, 8); } },
  (c, x, y, tx, ty) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { px(c, x + i * 8, y + j * 8, (i + j + tx + ty) % 2 ? '#dfe4e6' : '#d2d8db', 8, 8); px(c, x + i * 8, y + j * 8 + 7, '#bfc6ca', 8, 1); } },
  (c, x, y, tx, ty) => { px(c, x, y, '#7d7f7a', 16, 16); noise(c, x, y, tx, ty, ['#737570', '#868882'], 10); if (tx % 4 === 0) px(c, x, y, '#6a6c67', 1, 16); },
  (c, x, y, tx, ty) => { px(c, x, y, '#7a7a52', 16, 16); noise(c, x, y, tx, ty, ['#6e6e48', '#86865c'], 8); },
];

function groundOf(world, d) { // 울타리 아래 깔 바닥
  if (d < 0) return T.ROAD;
  const g = ['dock', null, 'dirt', null, null, null, 'grass', null, null][d];
  return g === 'grass' ? T.GRASS : g === 'dirt' ? T.DIRT : T.PLAZA;
}

export function paintTile(c, world, tx, ty) {
  const x = tx * TILE, y = ty * TILE, i = world.idx(tx, ty);
  let t = world.t[i];
  if (t === T.FENCE || t === T.GATE) { paintBase(c, groundOf(world, world.dist[i]), x, y, tx, ty, world); if (t === T.GATE) { paintBase(c, T.ROAD, x, y, tx, ty, world); return; } }
  else paintBase(c, t, x, y, tx, ty, world);
  if (t === T.FENCE) {
    const vert = world.get(tx, ty - 1) === T.FENCE || world.get(tx, ty + 1) === T.FENCE;
    const horiz = world.get(tx - 1, ty) === T.FENCE || world.get(tx + 1, ty) === T.FENCE || world.get(tx - 1, ty) === T.GATE || world.get(tx + 1, ty) === T.GATE;
    c.fillStyle = 'rgba(40,44,52,0.55)';
    if (horiz) { for (let k = 0; k < 16; k += 3) { c.fillRect(x + k, y + 4, 1, 8); } px(c, x, y + 4, '#5a5f68', 16, 1); px(c, x, y + 11, '#3a3e46', 16, 1); }
    if (vert) { for (let k = 0; k < 16; k += 3) { c.fillRect(x + 4, y + k, 8, 1); } px(c, x + 4, y, '#5a5f68', 1, 16); px(c, x + 11, y, '#3a3e46', 1, 16); }
    if ((tx + ty) % 4 === 0) { px(c, x + 6, y + 6, '#2a2d33', 4, 4); px(c, x + 6, y + 6, '#7a808a', 3, 1); }
  }
}

function paintBase(c, t, x, y, tx, ty, world) {
  switch (t) {
    case T.GRASS: px(c, x, y, '#4f7a3f', 16, 16); noise(c, x, y, tx, ty, ['#5a8747', '#466e38', '#5f8c4a'], 14); if (hash(tx, ty, 3) < 0.25) { px(c, x + 5, y + 6, '#6f9c56', 1, 2); px(c, x + 6, y + 5, '#6f9c56', 1, 3); } if (hash(tx, ty, 9) < 0.06) { px(c, x + 9, y + 9, '#e8d86a', 2, 2); } break;
    case T.ROAD: {
      px(c, x, y, '#3f4249', 16, 16); noise(c, x, y, tx, ty, ['#45484f', '#383a40'], 12);
      if (hash(tx, ty, 5) < 0.05) { px(c, x + 3, y + 7, '#2c2e33', 6, 1); px(c, x + 8, y + 8, '#2c2e33', 3, 1); }
      const R = (a, b) => world.get(a, b) === T.ROAD || world.get(a, b) === T.GATE;
      if (R(tx, ty - 1) && !R(tx, ty - 2) && R(tx, ty + 1) && R(tx, ty + 2) && !R(tx, ty + 3) && tx % 2 === 0) px(c, x + 2, y + 15, '#d9c65a', 10, 2);
      if (R(tx - 1, ty) && !R(tx - 2, ty) && R(tx + 1, ty) && R(tx + 2, ty) && !R(tx + 3, ty) && ty % 2 === 0) px(c, x + 15, y + 2, '#d9c65a', 2, 10);
      break;
    }
    case T.WALK: for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { px(c, x + i * 8, y + j * 8, (i + j) % 2 ? '#7f817d' : '#878985', 8, 8); px(c, x + i * 8, y + j * 8 + 7, '#6f716d', 8, 1); px(c, x + i * 8 + 7, y + j * 8, '#6f716d', 1, 8); } break;
    case T.PLAZA: px(c, x, y, '#8a8c86', 16, 16); noise(c, x, y, tx, ty, ['#82847e', '#92948e'], 8); px(c, x, y + 15, '#787a74', 16, 1); px(c, x + 15, y, '#787a74', 1, 16); break;
    case T.FLOOR: FLOORS[world.fs[world.idx(tx, ty)]](c, x, y, tx, ty); break;
    case T.WATER: px(c, x, y, '#2b5f78', 16, 16); noise(c, x, y, tx, ty, ['#326b86', '#285870'], 6); if (hash(tx, ty, 2) < 0.4) px(c, x + Math.floor(hash(tx, ty, 4) * 10), y + Math.floor(hash(tx, ty, 6) * 14), '#4b88a3', 4, 1);
      if (world.get(tx, ty - 1) !== T.WATER && world.get(tx, ty - 1) !== T.RUBBLE) px(c, x, y, '#9fd3e6', 16, 2);
      break;
    case T.DOCK: for (let r = 0; r < 4; r++) { px(c, x, y + r * 4, r % 2 ? '#8a6a48' : '#7d5f40', 16, 4); px(c, x, y + r * 4 + 3, '#5e4630', 16, 1); } px(c, x + 2, y + 1, '#4a3a2a', 1, 1); px(c, x + 13, y + 9, '#4a3a2a', 1, 1); break;
    case T.DIRT: px(c, x, y, '#7a6346', 16, 16); noise(c, x, y, tx, ty, ['#6e583d', '#866e50', '#8f7a5a'], 14); break;
    case T.RUBBLE: px(c, x, y, '#2a2a30', 16, 16); for (let k = 0; k < 5; k++) { const a = Math.floor(hash(tx, ty, k) * 12), b = Math.floor(hash(ty, tx, k) * 12); px(c, x + a, y + b, '#4a4a52', 4, 3); px(c, x + a, y + b, '#5c5c66', 4, 1); } break;
    case T.WALL: {
      const below = world.get(tx, ty + 1) !== T.WALL;
      const b = world.buildings[world.bid[world.idx(tx, ty)]];
      const topc = b && b.type === 'tent' ? '#6b7a4a' : b && b.type === 'hospital' ? '#e6e8ea' : '#d2c8b6';
      const facec = b && b.type === 'tent' ? '#4f5a36' : b && (b.type === 'factory' || b.type === 'military' || b.type === 'port') ? '#6a6e72' : b && b.type === 'hospital' ? '#a9b3ba' : '#8a5f4a';
      if (below) { px(c, x, y, topc, 16, 8); px(c, x, y, shade(topc, 0.12), 16, 1); px(c, x, y + 8, facec, 16, 8); for (let r = 0; r < 2; r++) { px(c, x, y + 11 + r * 4, shade(facec, -0.2), 16, 1); px(c, x + ((tx + r) % 2) * 8 + 3, y + 8 + r * 4, shade(facec, -0.2), 1, 3); } px(c, x, y + 8, shade(facec, -0.35), 16, 1); }
      else { px(c, x, y, topc, 16, 16); px(c, x + 15, y, shade(topc, -0.1), 1, 16); }
      break;
    }
    case T.CONT: {
      const cols = ['#a33b3b', '#3b6aa3', '#3b8a5a', '#c9832f'];
      let ox = tx; while (world.get(ox - 1, ty) === T.CONT) ox--;
      const col = cols[Math.floor(hash(ox, ty, 1) * 4)];
      px(c, x, y, col, 16, 16); for (let k = 0; k < 16; k += 3) px(c, x + k, y, shade(col, -0.2), 1, 16); px(c, x, y, shade(col, 0.25), 16, 1); px(c, x, y + 15, shade(col, -0.4), 16, 1);
      break;
    }
    case T.SAND: paintBase(c, T.DIRT, x, y, tx, ty, world); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const bx = x + i * 8 + (j ? 4 : 0) - (j && i ? 8 : 0), by = y + j * 7 + 1; px(c, bx, by, '#6a5a3a', 9, 7); px(c, bx + 1, by + 1, '#b5a27a', 7, 5); px(c, bx + 1, by + 1, '#cdbb92', 7, 1); } break;
  }
}

export function renderGround(world) {
  const cv = document.createElement('canvas'); cv.width = world.w * TILE; cv.height = world.h * TILE;
  const c = cv.getContext('2d');
  for (let ty = 0; ty < world.h; ty++) for (let tx = 0; tx < world.w; tx++) paintTile(c, world, tx, ty);
  return cv;
}

// ---------- 지붕 ----------
export function drawRoof(c, b, alpha) {
  const x = b.x * TILE, y = b.y * TILE, w = b.w * TILE, h = b.h * TILE;
  c.save(); c.globalAlpha = alpha;
  px(c, x - 1, y - 2, '#16151c', w + 2, h + 3);
  px(c, x, y - 1, b.roof, w, h);
  px(c, x, y - 1, shade(b.roof, 0.18), w, 2);
  px(c, x, y + h - 4, shade(b.roof, -0.28), w, 3);
  if (b.type === 'house' || b.type === 'shelter') { px(c, x, y + h / 2 - 1, shade(b.roof, -0.15), w, 2); for (let k = 8; k < w; k += 8) px(c, x + k, y, shade(b.roof, -0.08), 1, h - 4); }
  else { px(c, x + 3, y + 3, shade(b.roof, -0.1), w - 6, 1); const r = rng(b.id * 31 + 7); for (let k = 0; k < Math.max(1, Math.floor(w * h / 4000)); k++) { const ax = x + 6 + Math.floor(r() * (w - 22)), ay = y + 6 + Math.floor(r() * (h - 20)); px(c, ax - 1, ay - 1, '#16151c', 12, 9); px(c, ax, ay, '#a9adb5', 10, 7); px(c, ax + 1, ay + 1, '#7a7e86', 8, 5); } }
  if (b.type === 'hospital') { px(c, x + w / 2 - 6, y + h / 2 - 14, '#e0503f', 12, 28); px(c, x + w / 2 - 14, y + h / 2 - 6, '#e0503f', 28, 12); }
  if (b.type === 'shelter') { px(c, x + w / 2 - 10, y + 8, '#f2e6c8', 20, 3); }
  c.restore();
}

// ---------- 소품 ----------
const CAR_COLS = ['#a33b3b', '#3b6aa3', '#d9d4c5', '#4a4a4a', '#c9a23f', '#4a7a5a'];
function carShape(c, x, y, w, h, col, vert, extra) {
  const W = vert ? h : w, H = vert ? w : h;
  c.save(); c.translate(x, y); if (vert) { c.translate(16, 0); c.rotate(Math.PI / 2); }
  px(c, 1, 0, '#1a1a1a', 5, 2); px(c, 24, 0, '#1a1a1a', 5, 2); px(c, 1, 14, '#1a1a1a', 5, 2); px(c, 24, 14, '#1a1a1a', 5, 2);
  px(c, 0, 1, '#16151c', 32, 14); px(c, 1, 2, col, 30, 12); px(c, 1, 2, shade(col, 0.22), 30, 1); px(c, 1, 12, shade(col, -0.3), 30, 2);
  px(c, 8, 3, '#2c3e5a', 6, 10); px(c, 21, 4, '#2c3e5a', 5, 8); px(c, 8, 3, '#6f8fb5', 2, 3);
  if (extra) extra(c);
  c.restore();
}
export function drawProp(c, p, t) {
  const x = p.x * TILE, y = p.y * TILE, lt = p.looted;
  switch (p.type) {
    case 'car': case 'carv': carShape(c, x, y, 32, 16, CAR_COLS[p.id % CAR_COLS.length], p.type === 'carv', lt ? (cc) => { px(cc, 27, 4, '#16151c', 3, 8); } : null); break;
    case 'police_car': carShape(c, x, y, 32, 16, '#e8e8e8', false, (cc) => { px(cc, 1, 2, '#1d1d22', 6, 12); px(cc, 26, 2, '#1d1d22', 5, 12); px(cc, 15, 5, '#e0503f', 3, 3); px(cc, 15, 8, '#3b6ae0', 3, 3); }); break;
    case 'ambulance': carShape(c, x, y, 32, 16, '#f2f2f2', false, (cc) => { px(cc, 16, 6, '#e0503f', 6, 2); px(cc, 18, 4, '#e0503f', 2, 6); }); break;
    case 'tree': c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x + 8, y + 14, 8, 3, 0, 0, 7); c.fill(); px(c, x + 6, y + 9, '#5a3e2a', 4, 6); c.fillStyle = '#1e3320'; c.beginPath(); c.arc(x + 8, y + 5, 9, 0, 7); c.fill(); c.fillStyle = '#3f6b34'; c.beginPath(); c.arc(x + 8, y + 5, 8, 0, 7); c.fill(); c.fillStyle = '#4f8240'; c.beginPath(); c.arc(x + 6, y + 3, 5, 0, 7); c.fill(); px(c, x + 4, y + 0, '#6a9c55', 3, 2); break;
    case 'bush': c.fillStyle = '#2e4f2a'; c.beginPath(); c.arc(x + 8, y + 9, 6, 0, 7); c.fill(); c.fillStyle = '#4a7a3a'; c.beginPath(); c.arc(x + 7, y + 8, 5, 0, 7); c.fill(); px(c, x + 5, y + 6, '#6a9c55', 2, 1); break;
    case 'trash': px(c, x + 2, y + 2, '#16151c', 12, 13); px(c, x + 3, y + 3, '#3e5a3a', 10, 11); px(c, x + 3, y + 3, lt ? '#2a2a2a' : '#4f6e4a', 10, 3); break;
    case 'fridge': px(c, x + 1, y, '#16151c', 14, 16); px(c, x + 2, y + 1, '#e8ecee', 12, 14); px(c, x + 2, y + 6, '#c4cacd', 12, 1); px(c, x + 11, y + 3, '#8a9094', 1, 2); if (lt) px(c, x + 3, y + 8, '#3a3e42', 10, 6); break;
    case 'cabinet': px(c, x + 1, y + 1, '#16151c', 14, 14); px(c, x + 2, y + 2, '#8a5f3a', 12, 12); px(c, x + 2, y + 7, '#6a4428', 12, 1); px(c, x + 7, y + 4, '#d9b24c', 2, 1); px(c, x + 7, y + 10, '#d9b24c', 2, 1); if (lt) { px(c, x + 2, y + 8, '#3a2a1a', 12, 5); } break;
    case 'shelf': px(c, x, y + 1, '#16151c', 16, 14); px(c, x + 1, y + 2, '#a9a49a', 14, 12); px(c, x + 1, y + 7, '#7a766e', 14, 1); if (!lt) { const r = rng(p.id); for (let k = 0; k < 6; k++) px(c, x + 2 + k * 2, y + 3 + (k % 2) * 5, ['#e0503f', '#4aa3e0', '#e8a33a', '#7fd06a'][Math.floor(r() * 4)], 2, 3); } break;
    case 'locker': px(c, x + 1, y, '#16151c', 14, 16); px(c, x + 2, y + 1, '#5a6a80', 12, 14); px(c, x + 7, y + 1, '#3a4658', 1, 14); for (let k = 0; k < 3; k++) { px(c, x + 3, y + 3 + k * 2, '#7a8aa0', 3, 1); px(c, x + 9, y + 3 + k * 2, '#7a8aa0', 3, 1); } if (lt) px(c, x + 2, y + 1, '#2a2e38', 5, 14); break;
    case 'desk': px(c, x, y + 3, '#16151c', 16, 11); px(c, x + 1, y + 4, '#9a7046', 14, 9); px(c, x + 1, y + 4, '#b08458', 14, 1); if (!lt) { px(c, x + 3, y + 6, '#f2f2ea', 5, 4); px(c, x + 10, y + 6, '#4a4a52', 3, 3); } break;
    case 'medcab': px(c, x + 1, y + 1, '#16151c', 14, 14); px(c, x + 2, y + 2, '#f2f2f2', 12, 12); px(c, x + 7, y + 4, '#e0503f', 2, 8); px(c, x + 4, y + 7, '#e0503f', 8, 2); if (lt) px(c, x + 3, y + 3, '#c9cfd6', 3, 3); break;
    case 'hbed': px(c, x + 1, y + 1, '#16151c', 14, 30); px(c, x + 2, y + 2, '#e6e8ea', 12, 28); px(c, x + 3, y + 3, '#ffffff', 10, 5); px(c, x + 2, y + 12, lt ? '#9ab0c8' : '#7a9ac8', 12, 17); break;
    case 'crate': px(c, x + 1, y + 1, '#16151c', 14, 14); px(c, x + 2, y + 2, '#b08a4a', 12, 12); px(c, x + 2, y + 7, '#7d6030', 12, 1); px(c, x + 7, y + 2, '#7d6030', 1, 12); if (lt) px(c, x + 3, y + 3, '#4a3a20', 10, 4); break;
    case 'ammo': px(c, x + 1, y + 3, '#16151c', 14, 11); px(c, x + 2, y + 4, '#55623e', 12, 9); px(c, x + 2, y + 4, '#6e7d52', 12, 1); px(c, x + 6, y + 7, '#d9c65a', 4, 2); if (lt) px(c, x + 3, y + 5, '#2a3020', 10, 3); break;
    case 'boat': px(c, x, y + 1, '#16151c', 48, 14); px(c, x + 1, y + 2, '#e8eef2', 46, 12); px(c, x + 1, y + 11, '#2c4a7a', 46, 3); px(c, x + 14, y + 4, '#8a6a48', 14, 6); break;
    case 'bed': px(c, x + 1, y + 1, '#16151c', 14, 30); px(c, x + 2, y + 2, '#6a4a32', 12, 28); px(c, x + 3, y + 3, '#f2ecdc', 10, 6); px(c, x + 3, y + 11, '#c8423a', 10, 17); px(c, x + 3, y + 11, '#e05a50', 10, 2); break;
    case 'bench': px(c, x, y + 2, '#16151c', 32, 13); px(c, x + 1, y + 3, '#8a6440', 30, 10); px(c, x + 1, y + 3, '#a77d52', 30, 2); px(c, x + 5, y + 6, '#9aa0a8', 8, 2); px(c, x + 18, y + 5, '#c8423a', 3, 5); px(c, x + 23, y + 7, '#5a5e66', 6, 3); break;
    case 'storage': px(c, x + 1, y + 2, '#16151c', 14, 13); px(c, x + 2, y + 3, '#7d5530', 12, 11); px(c, x + 2, y + 3, '#9a6a3e', 12, 3); px(c, x + 7, y + 6, '#d9b24c', 2, 2); break;
    case 'board_plan': px(c, x + 1, y + 1, '#16151c', 14, 14); px(c, x + 2, y + 2, '#b0844e', 12, 12); px(c, x + 3, y + 3, '#f2f2ea', 4, 5); px(c, x + 8, y + 4, '#f7e27a', 5, 4); px(c, x + 4, y + 9, '#9fd0ef', 6, 3); px(c, x + 5, y + 3, '#e0503f', 1, 1); break;
    case 'radio': if (p.hidden) { ghost(c, x, y, 16, 16); break; } px(c, x + 1, y + 4, '#16151c', 14, 11); px(c, x + 2, y + 5, '#4a4e58', 12, 9); px(c, x + 3, y + 6, '#7fd06a', 5, 3); px(c, x + 10, y + 7, '#9aa0a8', 2, 2); px(c, x + 12, y, '#2a2a2a', 1, 5); if (Math.floor(t * 2) % 2) px(c, x + 12, y, '#e0503f', 1, 1); break;
    case 'garden': if (p.hidden) { ghost(c, x, y, 48, 32); break; } px(c, x, y, '#4a3624', 48, 32); for (let r = 0; r < 4; r++) { px(c, x + 2, y + 3 + r * 7, '#3a2a1a', 44, 2); for (let k = 0; k < 6; k++) { px(c, x + 5 + k * 7, y + 1 + r * 7, '#5fa04a', 2, 3); px(c, x + 4 + k * 7, y + 2 + r * 7, '#7fd06a', 1, 1); } } break;
    case 'rain': if (p.hidden) { ghost(c, x, y, 16, 16); break; } px(c, x + 2, y + 3, '#16151c', 12, 12); px(c, x + 3, y + 4, '#3b6aa3', 10, 10); px(c, x + 3, y + 4, '#5a8ac3', 10, 2); px(c, x + 1, y + 1, '#9aa0a8', 14, 3); break;
    case 'generator': if (p.hidden) { ghost(c, x, y, 32, 16); break; } px(c, x + 1, y + 2, '#16151c', 30, 13); px(c, x + 2, y + 3, '#d9a83a', 28, 11); px(c, x + 2, y + 3, '#f2c45a', 28, 2); px(c, x + 6, y + 7, '#3a3a3a', 8, 5); px(c, x + 20, y + 6, '#7fd06a', 2, 2); break;
    case 'tower': if (p.hidden) { ghost(c, x, y, 32, 32); break; } px(c, x + 2, y + 10, '#5a3e2a', 3, 22); px(c, x + 27, y + 10, '#5a3e2a', 3, 22); px(c, x, y - 6, '#16151c', 32, 18); px(c, x + 1, y - 5, '#8a6440', 30, 16); px(c, x + 1, y - 5, '#a77d52', 30, 2); px(c, x + 4, y - 2, '#5a3e2a', 24, 1); px(c, x, y - 12, '#7a2a2a', 32, 6); break;
    case 'tent': break;
    case 'drop': if (lt) { px(c, x + 2, y + 4, '#4a3a20', 12, 10); break; } px(c, x - 4, y - 10, '#e8e8e8', 24, 6); px(c, x - 4, y - 10, '#e0503f', 6, 6); px(c, x + 8, y - 10, '#e0503f', 6, 6); px(c, x - 3, y - 4, '#9aa0a8', 1, 6); px(c, x + 18, y - 4, '#9aa0a8', 1, 6); px(c, x + 1, y + 2, '#16151c', 14, 13); px(c, x + 2, y + 3, '#55623e', 12, 11); px(c, x + 2, y + 7, '#ffd84a', 12, 2); break;
  }
  if (p.loot && !lt && PROPS[p.type].search) { // 반짝임
    const s = Math.sin(t * 3 + p.id) > 0.6;
    if (s) { const gx = x + (p.w * 16) - 4, gy = y + 1; px(c, gx, gy - 1, '#fff8c0', 1, 3); px(c, gx - 1, gy, '#fff8c0', 3, 1); }
  }
}
function ghost(c, x, y, w, h) { c.save(); c.strokeStyle = 'rgba(255,255,255,0.25)'; c.setLineDash([2, 2]); c.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); c.restore(); }

export function drawBarricade(c, b) {
  for (const [tx, ty] of b.tiles) {
    const x = tx * TILE, y = ty * TILE;
    if (b.hp <= 0) { px(c, x + 2, y + 10, '#5a3e2a', 4, 2); px(c, x + 9, y + 4, '#5a3e2a', 5, 2); continue; }
    const r = b.hp / b.max;
    px(c, x, y, '#2a1e14', 16, 16);
    const n = r > 0.66 ? 3 : r > 0.33 ? 2 : 1;
    for (let k = 0; k < n; k++) { const yy = y + 2 + k * 5; px(c, x, yy, '#16151c', 16, 4); px(c, x + 1, yy, k % 2 ? '#9a7246' : '#8a6440', 14, 3); px(c, x + 1, yy, '#b08458', 14, 1); px(c, x + 3, yy + 1, '#c0c0c0', 1, 1); px(c, x + 12, yy + 1, '#c0c0c0', 1, 1); }
  }
}

export function drawGate(c, g, t) {
  if (!g.locked) return;
  const x = g.x * TILE, y = g.y * TILE, w = g.w * TILE, h = g.h * TILE;
  px(c, x, y, '#16151c', w, h);
  if (g.w > g.h) { for (let k = 0; k < w; k += 8) px(c, x + k, y + 4, (k / 8) % 2 ? '#f2c22a' : '#1d1d22', 8, 8); px(c, x, y + 3, '#5a5e66', w, 1); }
  else { for (let k = 0; k < h; k += 8) px(c, x + 4, y + k, (k / 8) % 2 ? '#f2c22a' : '#1d1d22', 8, 8); px(c, x + 3, y, '#5a5e66', 1, h); }
}

// ---------- 아이콘 ----------
const ICON = {};
const ic = (id, f) => { ICON[id] = f; };
ic('wood', g => { g.box(1, 3, 10, 3, '#a77d52'); g.box(2, 7, 9, 3, '#8a6440'); });
ic('cloth', g => { g.box(2, 3, 8, 7, '#d8d0c0'); g.rect(3, 5, 6, 1, '#b0a890'); g.rect(3, 8, 6, 1, '#b0a890'); });
ic('nails', g => { for (const x of [3, 6, 9]) { g.rect(x - 1, 2, 3, 1, '#9aa0a8'); g.rect(x, 3, 1, 7, '#c8ccd2'); } });
ic('scrap', g => { g.box(1, 5, 6, 5, '#7a7e86'); g.box(5, 2, 6, 4, '#9aa0a8'); g.set(3, 7, '#a05a3a'); });
ic('parts', g => { g.box(3, 3, 6, 6, '#9aa0a8'); g.rect(5, 1, 2, 10, '#9aa0a8'); g.rect(1, 5, 10, 2, '#9aa0a8'); g.rect(5, 5, 2, 2, '#4a4e58'); });
ic('fuel', g => { g.box(2, 3, 8, 8, '#c8423a'); g.box(6, 1, 3, 2, '#3a3a3a'); g.rect(3, 6, 6, 1, '#f2c45a'); });
ic('seeds', g => { g.box(2, 2, 8, 9, '#d8c08a'); g.set(4, 5, '#5fa04a'); g.set(7, 6, '#5fa04a'); g.set(5, 8, '#5fa04a'); g.rect(4, 3, 4, 1, '#a08850'); });
ic('elec', g => { g.box(1, 3, 10, 7, '#3a8a5a'); g.rect(3, 5, 2, 2, '#1d1d22'); g.rect(7, 5, 2, 3, '#d9b24c'); g.rect(2, 8, 8, 1, '#d9b24c'); });
ic('radio', g => { g.box(2, 4, 8, 7, '#4a4e58'); g.rect(3, 5, 3, 2, '#7fd06a'); g.rect(8, 1, 1, 4, '#2a2a2a'); g.set(8, 1, '#e0503f'); });
ic('canned', g => { g.box(3, 2, 6, 9, '#c8ccd2'); g.rect(3, 4, 6, 4, '#e0503f'); g.rect(4, 5, 4, 1, '#f2f2ea'); });
ic('snack', g => { g.box(2, 2, 8, 9, '#e8a33a'); g.rect(3, 5, 6, 3, '#f7e27a'); g.rect(2, 1, 8, 1, '#c8882a'); });
ic('veg', g => { g.box(3, 4, 6, 7, '#e8782a'); g.rect(5, 1, 2, 3, '#5fa04a'); g.set(4, 2, '#7fd06a'); });
ic('water', g => { g.box(4, 3, 5, 8, '#7fc6f0'); g.box(5, 1, 3, 2, '#e8f6ff'); g.rect(5, 5, 1, 4, '#c8ecff'); });
ic('soda', g => { g.box(3, 2, 6, 9, '#3b6ae0'); g.rect(4, 4, 4, 3, '#f2f2ea'); });
ic('coffee', g => { g.box(3, 4, 6, 7, '#f2f2ea'); g.rect(4, 5, 4, 2, '#6a4428'); g.rect(9, 6, 2, 3, '#f2f2ea'); g.set(5, 2, '#c0c0c0'); g.set(6, 1, '#c0c0c0'); });
ic('bandage', g => { g.box(1, 4, 10, 5, '#f2ecdc'); g.rect(5, 4, 2, 5, '#e0503f'); });
ic('medkit', g => { g.box(1, 2, 10, 9, '#e0503f'); g.rect(5, 4, 2, 5, '#ffffff'); g.rect(3, 6, 6, 1, '#ffffff'); });
ic('pills', g => { g.box(3, 2, 6, 9, '#f2f2f2'); g.rect(3, 2, 6, 2, '#3a8a5a'); g.rect(4, 6, 4, 2, '#3a8a5a'); });
ic('bat', g => { for (let k = 0; k < 8; k++) g.rect(2 + k, 9 - k, 2, 2, k < 3 ? '#5a3a20' : '#a77d52'); });
ic('nailbat', g => { for (let k = 0; k < 8; k++) g.rect(2 + k, 9 - k, 2, 2, k < 3 ? '#5a3a20' : '#a77d52'); g.set(7, 3, '#e8e8e8'); g.set(10, 4, '#e8e8e8'); g.set(8, 1, '#e8e8e8'); });
ic('pipe', g => { for (let k = 0; k < 9; k++) g.rect(1 + k, 10 - k, 2, 2, '#9aa0a8'); g.set(9, 1, '#c8ccd2'); });
ic('axe', g => { for (let k = 0; k < 8; k++) g.rect(2 + k, 10 - k, 1, 1, '#8a5a30'); g.box(7, 1, 4, 4, '#c8423a'); g.rect(10, 1, 1, 4, '#e8e8e8'); });
ic('machete', g => { for (let k = 0; k < 7; k++) g.rect(4 + k, 7 - k, 2, 2, '#c8ccd2'); g.rect(1, 9, 3, 2, '#3a2a1a'); });
ic('spear', g => { for (let k = 0; k < 9; k++) g.set(1 + k, 10 - k, '#a77d52'); g.box(9, 1, 2, 2, '#c8ccd2'); });
ic('pistol', g => { g.box(2, 3, 8, 3, '#3a3a40'); g.box(3, 5, 3, 5, '#2a2a30'); g.set(9, 3, '#6a6a70'); });
ic('shotgun', g => { g.box(1, 4, 10, 2, '#3a3a40'); g.box(1, 6, 4, 3, '#8a5a30'); });
ic('rifle', g => { g.box(1, 4, 10, 2, '#3f4a2a'); g.box(1, 6, 3, 3, '#55623e'); g.rect(6, 6, 2, 3, '#2a2a30'); });
ic('smg', g => { g.box(1, 4, 9, 2, '#2e2e36'); g.box(5, 6, 2, 4, '#1f1f26'); g.box(2, 6, 2, 2, '#4a4a54'); g.set(10, 4, '#6a6a70'); });
ic('ammo9', g => { for (const x of [2, 5, 8]) { g.box(x, 4, 2, 6, '#d4b14a'); g.set(x, 3, '#c87a3a'); } });
ic('shells', g => { for (const x of [2, 6]) { g.box(x, 3, 3, 7, '#c8423a'); g.rect(x, 8, 3, 2, '#d4b14a'); } });
ic('ammo556', g => { for (const x of [2, 5, 8]) { g.box(x, 2, 2, 8, '#d4b14a'); g.set(x, 1, '#9a7a3a'); } });
ic('bottle', g => { g.box(4, 4, 4, 7, '#5aa05a'); g.box(5, 1, 2, 3, '#5aa05a'); g.set(5, 5, '#a0e0a0'); });
ic('molotov', g => { g.box(4, 4, 4, 7, '#5aa05a'); g.box(5, 2, 2, 2, '#d8d0c0'); g.set(5, 1, '#f2c45a'); g.set(6, 0, '#e8782a'); });
ic('grenade', g => { g.box(3, 4, 6, 7, '#55623e'); g.rect(5, 2, 3, 2, '#9aa0a8'); g.set(8, 2, '#9aa0a8'); });
ic('trap', g => { g.box(1, 7, 10, 3, '#8a6440'); for (const x of [2, 5, 8]) { g.rect(x, 4, 1, 3, '#c8ccd2'); } });
ic('board', g => { g.box(1, 2, 10, 3, '#a77d52'); g.box(1, 7, 10, 3, '#a77d52'); g.set(2, 3, '#c0c0c0'); g.set(9, 8, '#c0c0c0'); });
ic('hand', g => { g.box(3, 4, 6, 6, '#f2c9a1'); g.rect(3, 2, 1, 2, '#f2c9a1'); g.rect(5, 1, 1, 3, '#f2c9a1'); g.rect(7, 2, 1, 2, '#f2c9a1'); });

const iconCache = {};
export function icon(id) {
  if (iconCache[id]) return iconCache[id];
  const g = new Grid(13, 13);
  (ICON[id] || ICON.cloth)(g);
  g.outline();
  const cv = document.createElement('canvas'); cv.width = 13; cv.height = 13;
  drawGrid(cv.getContext('2d'), g, 0, 0, 1);
  return (iconCache[id] = cv);
}
const iconUrlCache = {};
export function iconURL(id, s = 3) {
  const k = id + s; if (iconUrlCache[k]) return iconUrlCache[k];
  const src = icon(id), cv = document.createElement('canvas'); cv.width = 13 * s; cv.height = 13 * s;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(src, 0, 0, 13 * s, 13 * s);
  return (iconUrlCache[k] = cv.toDataURL());
}

// ---------- 캐릭터 스프라이트 ----------
const SPEC = Object.fromEntries(CHARS.map(c => [c.id, c]));
export function specOf(id) {
  if (SPEC[id]) return SPEC[id];
  if (id === 'trader') return (SPEC[id] = { ...SPEC.player, hair: '#5a4030', hairStyle: 'cap', badge: '#e8c06a', shirt: '#7a5a3a', pants: '#3a3a3a', skin: '#e0b088', eyes: 'normal', front: null, topFront: null, blush: false });
  if (id.startsWith('comp')) {
    const k = +id.slice(4), base = SPEC.player, look = COMPANION_NAMES[k].look;
    return (SPEC[id] = { ...base, ...look, eyes: 'normal', front: null, topFront: null, blush: false });
  }
  return SPEC.wanderer;
}
const sprCache = {};
function gridToCanvas(g, white) {
  const cv = document.createElement('canvas'); cv.width = g.w; cv.height = g.h;
  const c = cv.getContext('2d');
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const col = g.get(x, y); if (col) { c.fillStyle = white ? '#ffffff' : col; c.fillRect(x, y, 1, 1); } }
  return cv;
}
// dir: down/up/left/right, frame 0..2, mode: '' | 'flash' | 'lie'
export function sprite(id, dir = 'down', frame = 0, mode = '') {
  const k = `${id}|${dir}|${frame}|${mode}`;
  if (sprCache[k]) return sprCache[k];
  const spec = specOf(id);
  const d = dir === 'left' || dir === 'right' ? 'side' : dir;
  let { g } = topView(spec, { dir: d, frame });
  if (dir === 'left') g = flipX(g);
  if (mode === 'lie') g = g.rotate90();
  const cv = gridToCanvas(g, mode === 'flash');
  return (sprCache[k] = cv);
}
export function eyeGlowColor(id) { const s = specOf(id); return s.eyes === 'glow' ? s.eyeColor : null; }

export { px, shade, mix };
