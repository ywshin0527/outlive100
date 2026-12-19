// OUTLIVE 100 — 화면 그리기 (위에서 보기 + 빛과 어둠)
import { VW, VH, TILE, MAP, WEAPONS, RES, SURVIVORS, TOTAL_NIGHTS } from './data.js';
import { CHARS, topView, shade } from './art.js';
import { G, GEN, stat, bagUsed, genLightR, inLight, has, magSize } from './game.js';
import { NESTS, blockRect } from './world.js';
import { touchLayout, isTouch, IN } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH;
const b = buf.getContext('2d');
const dk = document.createElement('canvas'); dk.width = VW; dk.height = VH;
const d = dk.getContext('2d');
export const view = { s: 1, ox: 0, oy: 0, W: 0, H: 0, dpr: 1 };

export function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.dpr = dpr; view.W = innerWidth; view.H = innerHeight;
  canvas.width = Math.round(view.W * dpr); canvas.height = Math.round(view.H * dpr);
  view.s = Math.min(view.W / VW, view.H / VH);
  view.ox = (view.W - VW * view.s) / 2; view.oy = (view.H - VH * view.s) / 2;
}

// ---------- 스프라이트 ----------
const SPR = {};
function charOf(id) {
  if (id.startsWith('surv_')) {
    const s = SURVIVORS.find(o => o.id === id.slice(5)), base = CHARS[0];
    return { ...base, shirt: s.shirt, hair: s.hair, topFront: null, id };
  }
  return CHARS.find(c => c.id === id) || CHARS[1];
}
export function sprite(id, dir, frame, face, white) {
  const key = `${id}|${dir}|${frame}|${white ? 1 : 0}`;
  if (!SPR[key]) {
    const g = topView(charOf(id), { dir, frame }).g;
    const c = document.createElement('canvas'); c.width = g.w; c.height = g.h; const x = c.getContext('2d');
    for (let y = 0; y < g.h; y++) for (let i = 0; i < g.w; i++) { const col = g.get(i, y); if (col) { x.fillStyle = white ? '#fff' : col; x.fillRect(i, y, 1, 1); } }
    const f = document.createElement('canvas'); f.width = c.width; f.height = c.height; const fx = f.getContext('2d'); fx.translate(c.width, 0); fx.scale(-1, 1); fx.drawImage(c, 0, 0);
    SPR[key] = [c, f];
  }
  return SPR[key][dir === 'side' && face < 0 ? 1 : 0];
}
export function spriteURL(id, scale = 4) {
  const c = sprite(id, 'down', 0, 1), n = document.createElement('canvas'); n.width = c.width * scale; n.height = c.height * scale;
  const x = n.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, n.width, n.height); return n.toDataURL();
}
function drawChar(id, o, sc = 1, white = false, alpha = 1) {
  const img = sprite(id, o.dir || 'down', o.frame || 0, o.face || 1, white);
  const w = img.width * sc, h = img.height * sc;
  b.fillStyle = 'rgba(0,0,0,0.28)'; b.beginPath(); b.ellipse(Math.round(o.x), Math.round(o.y + 4 * sc), 5 * sc, 2.2 * sc, 0, 0, 7); b.fill();
  if (alpha < 1) b.globalAlpha = alpha;
  b.drawImage(img, Math.round(o.x - w / 2), Math.round(o.y - h * 0.7), Math.round(w), Math.round(h));
  b.globalAlpha = 1;
}

// ---------- 소품 ----------
function px(x, y, col, w = 1, h = 1) { b.fillStyle = col; b.fillRect(Math.round(x), Math.round(y), w, h); }
function drawItem(it) {
  const bob = Math.sin(it.t * 4) * 1, x = Math.round(it.x), y = Math.round(it.y + bob);
  b.fillStyle = 'rgba(255,240,160,0.18)'; b.beginPath(); b.arc(x, y, 7, 0, 7); b.fill();
  if (it.res === 'fuel') { px(x - 4, y - 6, '#8a2a20', 8, 10); px(x - 3, y - 6, '#d84a3a', 6, 9); px(x - 3, y - 4, '#f0d060', 6, 2); px(x + 1, y - 8, '#4a4a50', 2, 2); }
  else if (it.res === 'scrap') { px(x - 4, y - 2, '#6a6e76', 8, 4); px(x - 2, y - 4, '#9aa0aa', 5, 3); px(x + 1, y - 1, '#c0c6d0', 3, 1); }
  else if (it.res === 'plank') { px(x - 5, y - 3, '#7a5030', 10, 3); px(x - 5, y - 3, '#b08050', 10, 2); px(x - 3, y, '#8a6040', 9, 2); }
  else if (it.res === 'food') { px(x - 3, y - 4, '#8a8a90', 6, 7); px(x - 3, y - 2, '#e0b84a', 6, 3); px(x - 3, y - 4, '#c8c8d0', 6, 1); }
  else if (it.res === 'ammo') { px(x - 4, y - 3, '#4a5a3a', 8, 6); px(x - 4, y - 3, '#6a7a4a', 8, 1); px(x - 2, y - 1, '#e8c050', 1, 2); px(x, y - 1, '#e8c050', 1, 2); px(x + 2, y - 1, '#e8c050', 1, 2); }
}
function drawCrate(c) {
  const x = c.tx * TILE, y = c.ty * TILE;
  b.fillStyle = 'rgba(0,0,0,0.3)'; b.fillRect(x + 2, y + 4, 14, 13);
  px(x + 1, y + 1, c.flash > 0 ? '#fff' : '#6a4a28', 14, 14); px(x + 2, y + 2, '#a07040', 12, 12); px(x + 2, y + 2, '#b88a50', 12, 1);
  px(x + 2, y + 7, '#7a5530', 12, 1); px(x + 7, y + 2, '#7a5530', 1, 12);
  c.flash = (c.flash || 0) - 0.016;
}
function drawProp(p) {
  const x = p.tx * TILE, y = p.ty * TILE;
  if (p.type === 'car' && !p.searched) { b.fillStyle = `rgba(255,230,120,${0.35 + 0.25 * Math.sin(G.t * 4)})`; b.fillRect(x + 14, y - 3, 4, 2); }
  if (p.type === 'gen') {
    const run = G.run, hit = G.genHit > 0;
    px(x + 1, y + 6, hit ? '#fff' : '#3a3e46', 30, 24); px(x + 2, y + 7, '#5a6270', 28, 20); px(x + 2, y + 7, '#6a7484', 28, 2);
    px(x + 4, y + 12, '#2a2e36', 10, 10); for (let k = 0; k < 4; k++) px(x + 5, y + 13 + k * 2, '#4a5260', 8, 1);
    px(x + 17, y + 12, run.fuel > 0 ? '#3ad06a' : '#c8303a', 3, 3); px(x + 22, y + 12, '#e0b84a', 6, 8);
    // 탐조등 기둥과 머리
    px(x + 14, y - 10, '#2a2e36', 4, 18); px(x + 8, y - 18, '#3a3e46', 16, 9); px(x + 9, y - 17, run.fuel > 0 && run.genHp > 0 ? '#fff6c0' : '#5a5a60', 14, 6);
    // 체력바
    if (run.genHp < stat().genMax) { px(x - 2, y + 32, '#000', 36, 4); px(x - 1, y + 33, run.genHp > 0 ? '#e07a3a' : '#555', Math.round(34 * run.genHp / stat().genMax), 2); }
  } else if (p.type === 'bench') {
    px(x, y + 2, '#5a3a24', 32, 12); px(x + 1, y + 1, '#8a5a34', 30, 9); px(x + 1, y + 1, '#a06a40', 30, 2);
    px(x + 4, y + 3, '#9aa0aa', 6, 3); px(x + 14, y + 3, '#4a4a52', 3, 5); px(x + 20, y + 2, '#c8423a', 7, 4);
  } else if (p.type === 'pot') {
    px(x + 2, y + 6, '#4a4a52', 12, 9); px(x + 1, y + 5, '#6a6a72', 14, 3);
    if (G.run.stock.food > 0) for (let k = 0; k < Math.min(4, G.run.stock.food); k++) px(x + 3 + k * 3, y + 2, '#e0b84a', 2, 4);
    b.fillStyle = 'rgba(255,140,60,0.6)'; b.fillRect(x + 4, y + 14, 8, 2);
  } else if (p.type === 'cage') {
    const done = has(SURVIVORS[p.nest].id) || G.followers.some(f => f.i === p.nest);
    px(x, y, '#2a2a30', 32, 32); px(x + 1, y + 1, '#4a4050', 30, 30);
    if (!done) drawChar('surv_' + SURVIVORS[p.nest].id, { x: x + 16, y: y + 18, dir: 'down', frame: 0 });
    for (let k = 0; k < 32; k += 4) px(x + k, y, done ? '#5a5a60' : '#9aa0aa', 1, 32);
    px(x, y, '#9aa0aa', 32, 2); px(x, y + 30, '#6a6e76', 32, 2);
    if (!done) { b.fillStyle = `rgba(255,216,74,${0.5 + 0.4 * Math.sin(G.t * 5)})`; b.fillRect(x + 14, y - 10, 4, 6); b.fillRect(x + 14, y - 3, 4, 2); }
  }
}
function drawStruct(s) {
  const x = s.tx * TILE, y = s.ty * TILE;
  if (s.type === 'wall') { px(x, y + 2, '#5a3a20', 16, 14); for (let k = 0; k < 3; k++) { px(x, y + 3 + k * 4, '#a07040', 16, 3); px(x, y + 3 + k * 4, '#b88a50', 16, 1); } px(x + 3, y + 1, '#6a6a72', 2, 15); px(x + 11, y + 1, '#6a6a72', 2, 15); if (s.hp < 140) { px(x, y + 16, '#000', 16, 2); px(x, y + 16, '#e0b84a', Math.round(16 * s.hp / 140), 2); } }
  if (s.type === 'spike') { for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) { px(x + 2 + k * 4, y + 3 + j * 4, '#5a5a62', 2, 2); px(x + 2 + k * 4, y + 3 + j * 4, '#c0c6d0', 1, 1); } }
  if (s.type === 'lamp') { px(x + 7, y - 6, '#3a3e46', 2, 20); px(x + 4, y - 9, '#4a4e56', 8, 4); px(x + 5, y - 6, '#fff3b0', 6, 2); }
  if (s.type === 'turret') {
    px(x + 2, y + 6, '#3a3e46', 12, 9); px(x + 4, y + 4, s.on ? '#5a6a4a' : '#4a4a50', 8, 8);
    b.save(); b.translate(x + 8, y + 8); b.rotate(s.a || 0); px(0, -1, '#2a2a30', 10, 3); b.restore();
    px(x + 7, y + 6, s.on ? '#3ad06a' : '#c8303a', 2, 2);
  }
}

// ---------- 월드 ----------
function drawWorld() {
  const sh = G.shake, cx = Math.round(G.cam.x + (Math.random() - 0.5) * sh), cy = Math.round(G.cam.y + (Math.random() - 0.5) * sh);
  b.fillStyle = '#111'; b.fillRect(0, 0, VW, VH);
  b.drawImage(G.world.canvas, cx, cy, VW, VH, 0, 0, VW, VH);
  b.save(); b.translate(-cx, -cy);
  const vis = (x, y, m = 40) => x > cx - m && x < cx + VW + m && y > cy - m && y < cy + VH + m;
  for (const dc of G.decals) if (vis(dc.x, dc.y)) { b.globalAlpha = Math.min(1, dc.t / 5); b.fillStyle = dc.col; b.beginPath(); b.ellipse(dc.x, dc.y + 3, dc.r, dc.r * 0.6, 0, 0, 7); b.fill(); }
  b.globalAlpha = 1;
  for (const s of G.run.structs) if (s.type === 'spike' && vis(s.tx * TILE, s.ty * TILE)) drawStruct(s);
  for (const it of G.items) if (vis(it.x, it.y)) drawItem(it);
  for (const q of G.parts) if (q.corpse && vis(q.x, q.y)) { b.globalAlpha = Math.min(1, q.t / 2) * 0.85; const img = sprite(q.type, 'side', 0, q.face || 1); b.save(); b.translate(q.x, q.y + 2); b.rotate(Math.PI / 2 * (q.face || 1)); const s = q.sc || 1; b.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s); b.restore(); b.globalAlpha = 1; }
  for (const g of G.gas) { b.globalAlpha = Math.min(1, g.t) * 0.35; b.fillStyle = '#9ab83a'; for (let i = 0; i < 3; i++) { b.beginPath(); b.arc(g.x + Math.sin(G.t * 2 + i * 2) * 8, g.y + Math.cos(G.t * 1.7 + i) * 6, g.r * (0.6 + i * 0.15), 0, 7); b.fill(); } b.globalAlpha = 1; }
  // y 순서로 그리기
  const list = [];
  for (const c of G.crates) if (vis(c.tx * TILE, c.ty * TILE)) list.push([c.ty * TILE + 15, () => drawCrate(c)]);
  for (const p of G.world.props) if (p.type === 'gen' || p.type === 'bench' || p.type === 'pot' || p.type === 'cage' || p.type === 'car') if (vis(p.tx * TILE, p.ty * TILE, 60)) list.push([(p.ty + p.h) * TILE, () => drawProp(p)]);
  for (const s of G.run.structs) if (s.type !== 'spike' && vis(s.tx * TILE, s.ty * TILE)) list.push([s.ty * TILE + 15, () => drawStruct(s)]);
  for (const z of G.zs) if (vis(z.x, z.y)) list.push([z.y, () => drawZombie(z)]);
  for (const f of G.followers) list.push([f.y, () => drawChar('surv_' + f.id, f)]);
  // 구출한 동료들은 탐조등 옆에
  G.run.rescued.forEach((id, i) => { const o = { x: GEN.x + [-34, 34, -30, 30][i], y: GEN.y + [26, 26, -6, -6][i], dir: 'down', frame: 0 }; if (G.phase === 'night' && id === 'cop') { o.x = GEN.x - 20; o.y = GEN.y + 4; } list.push([o.y, () => drawChar('surv_' + id, o)]); });
  if (!G.p.dead || G.deadT > 0) list.push([G.p.y, drawPlayer]);
  list.sort((a, c) => a[0] - c[0]); for (const [, fn] of list) fn();
  // 총알·효과
  for (const bl of G.bullets) { b.strokeStyle = bl.crit ? '#ffd84a' : '#fff3c0'; b.lineWidth = 1.3; b.beginPath(); b.moveTo(bl.x, bl.y); b.lineTo(bl.x - bl.vx * 0.02, bl.y - bl.vy * 0.02); b.stroke(); }
  for (const e of G.eshots) { px(e.x - 2, e.y - 2, '#5ad0c0', 4, 4); px(e.x - 1, e.y - 1, '#2a8a8a', 2, 2); }
  for (const f of G.flashes) { b.fillStyle = '#fff3a0'; b.beginPath(); b.arc(f.x, f.y, 4, 0, 7); b.fill(); }
  for (const q of G.parts) {
    if (q.corpse) continue;
    if (q.ring) { const k = 1 - q.t / 0.7; b.strokeStyle = `rgba(220,180,255,${1 - k})`; b.lineWidth = 2; b.beginPath(); b.arc(q.x, q.y, q.r + k * 80, 0, 7); b.stroke(); continue; }
    b.globalAlpha = Math.min(1, q.t * 4); px(q.x, q.y, q.col, 2, q.shell ? 1 : 2); b.globalAlpha = 1;
  }
  // 근접 공격 궤적
  const p = G.p;
  if (p.swing > 0) { b.strokeStyle = `rgba(255,255,255,${p.swing / 0.16})`; b.lineWidth = 2; b.beginPath(); b.arc(p.x, p.y - 2, WEAPONS[G.run.wpn].range || 22, p.swingA - 0.8, p.swingA + 0.8); b.stroke(); }
  // 그림자 (어둠 위에도 눈만 보이게 따로)
  b.restore();
  return [cx, cy];
}

function drawZombie(z) {
  drawChar(z.type, z, z.sc || 1, z.flash > 0);
  if (z.atk > 0) px(z.x - 1, z.y - 16 * (z.sc || 1), '#ff4a3a', 2, 4);
  if (!z.boss && z.hp < z.maxHp) { const w = 12; px(z.x - w / 2, z.y - 14 * (z.sc || 1), 'rgba(0,0,0,0.6)', w, 2); px(z.x - w / 2, z.y - 14 * (z.sc || 1), '#e0503f', Math.max(0, Math.round(w * z.hp / z.maxHp)), 2); }
  if (z.burn > 0) px(z.x + (Math.random() - 0.5) * 8, z.y - Math.random() * 10, '#ff9a3a', 2, 2);
}
function drawPlayer() {
  const p = G.p, w = WEAPONS[G.run.wpn];
  if (p.inv > 0 && p.hurtT < 0 && p.roll <= 0 && (G.t * 20 | 0) % 2) b.globalAlpha = 0.5;
  const behind = Math.sin(p.aim) < -0.2;
  const gun = () => {
    b.save(); b.translate(Math.round(p.x), Math.round(p.y - 3)); b.rotate(p.swing > 0 ? p.swingA + (0.16 - p.swing) * 10 - 0.8 : p.aim);
    const rk = -p.recoil;
    if (w.melee) { px(3, -1, '#5a3a24', 12, 2); px(12, -2, G.run.wpn === 'axe' ? '#c8303a' : '#8a5a34', 5, 4); if (G.run.wpn === 'axe') px(13, -3, '#c0c6d0', 3, 6); }
    else { const len = { pistol: 7, smg: 9, shotgun: 11, rifle: 12 }[G.run.wpn] || 8; px(3 + rk, -1, '#2a2a30', len, 3); px(3 + rk, -1, '#5a5a64', len, 1); if (G.run.wpn === 'shotgun' || G.run.wpn === 'rifle') px(1 + rk, 0, '#8a5a30', 3, 2); }
    b.restore();
  };
  if (behind) gun();
  drawChar('player', p, 1, p.hurtT > 0);
  if (!behind) gun();
  b.globalAlpha = 1;
  if (p.reload > 0) { px(p.x - 8, p.y - 18, '#000', 16, 3); px(p.x - 7, p.y - 17, '#ffd84a', Math.round(14 * (1 - p.reload / p.reloadMax)), 1); }
  if (p.search) { px(p.x - 10, p.y - 20, '#000', 20, 4); px(p.x - 9, p.y - 19, '#7fe07a', Math.round(18 * (1 - p.search.t / p.search.max)), 2); }
}

// ---------- 빛과 어둠 ----------
function drawDark(cx, cy) {
  const a = G.dark || 0;
  if (a <= 0.01) return;
  d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, VW, VH);
  d.fillStyle = G.red ? `rgba(30,4,10,${a})` : `rgba(6,8,22,${a})`; d.fillRect(0, 0, VW, VH);
  d.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, k = 1) => { const g = d.createRadialGradient(x - cx, y - cy, 0, x - cx, y - cy, r); g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(0.6, `rgba(0,0,0,${k * 0.85})`); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.beginPath(); d.arc(x - cx, y - cy, r, 0, 7); d.fill(); };
  const R = genLightR();
  if (R > 0) hole(GEN.x, GEN.y - 6, R * (1 + 0.02 * Math.sin(G.t * 9) * (G.run.fuel < 20 ? 3 : 1)), 1);
  for (const s of G.run.structs) if (s.type === 'lamp') hole(s.tx * TILE + 8, s.ty * TILE, 52, 0.95);
  for (const s of G.run.structs) if (s.type === 'turret' && s.on) hole(s.tx * TILE + 8, s.ty * TILE + 8, 14, 0.6);
  const p = G.p;
  hole(p.x, p.y, 26, 0.55);
  for (const f of G.flashes) hole(f.x, f.y, 40, 0.9);
  for (const it of G.items) hole(it.x, it.y, 8, 0.35);
  if (p.torch && !p.dead) {
    const L = stat().torchLen, x = p.x - cx, y = p.y - 3 - cy, a0 = p.aim, hw = 0.42;
    const g = d.createRadialGradient(x, y, 4, x, y, L); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.7, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g; d.beginPath(); d.moveTo(x, y); d.arc(x, y, L, a0 - hw, a0 + hw); d.closePath(); d.fill();
  }
  d.globalCompositeOperation = 'source-over';
  b.drawImage(dk, 0, 0);
  // 손전등 빛깔
  if (p.torch && !p.dead) { const L = stat().torchLen, x = p.x - cx, y = p.y - 3 - cy; const g = b.createRadialGradient(x, y, 4, x, y, L); g.addColorStop(0, 'rgba(255,240,180,0.18)'); g.addColorStop(1, 'rgba(255,240,180,0)'); b.fillStyle = g; b.beginPath(); b.moveTo(x, y); b.arc(x, y, L, p.aim - 0.42, p.aim + 0.42); b.closePath(); b.fill(); }
  if (R > 0) { const g = b.createRadialGradient(GEN.x - cx, GEN.y - cy, 0, GEN.x - cx, GEN.y - cy, R); g.addColorStop(0, 'rgba(255,230,160,0.14)'); g.addColorStop(1, 'rgba(255,230,160,0)'); b.fillStyle = g; b.beginPath(); b.arc(GEN.x - cx, GEN.y - cy, R, 0, 7); b.fill(); }
  // 어둠 속 좀비 눈
  for (const z of G.zs) { const x = z.x - cx, y = z.y - cy - 9 * (z.sc || 1); if (x < -10 || y < -10 || x > VW + 10 || y > VH + 10) continue; b.fillStyle = z.boss ? '#ff5a3a' : 'rgba(255,90,60,0.85)'; b.fillRect(Math.round(x - 2), Math.round(y), 1, 1); b.fillRect(Math.round(x + 1), Math.round(y), 1, 1); }
}
function drawShadowMonster(cx, cy) {
  const s = G.shadow; if (!s || s.state === 'wait') return;
  const x = Math.round(s.x - cx), y = Math.round(s.y - cy);
  if (x < -30 || y < -50 || x > VW + 30 || y > VH + 30) return;
  const lit = s.exp > 0 || inLight(s.x, s.y, 20);
  b.globalAlpha = s.state === 'flee' ? Math.max(0, s.t) : lit ? 0.95 : 0.55;
  b.fillStyle = '#07060c'; b.fillRect(x - 4, y - 34, 8, 30); b.fillRect(x - 6, y - 26, 12, 14); b.fillRect(x - 3, y - 40, 6, 7);
  b.fillRect(x - 9, y - 24, 3, 20); b.fillRect(x + 6, y - 24, 3, 20); b.fillRect(x - 4, y - 4, 3, 6); b.fillRect(x + 1, y - 4, 3, 6);
  b.fillStyle = s.exp > 0 ? '#ff5a5a' : '#f2f2ff'; b.fillRect(x - 2, y - 37, 1, 2); b.fillRect(x + 1, y - 37, 1, 2);
  b.globalAlpha = 1;
}

// ---------- HUD ----------
function txt(t, x, y, size, col = '#fff', align = 'left', bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","WenQuanYi Zen Hei",sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 5); ctx.strokeStyle = 'rgba(8,8,14,0.85)'; ctx.strokeText(t, x, y);
  ctx.fillStyle = col; ctx.fillText(t, x, y);
}
function bar(x, y, w, h, k, col, label, u) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4); ctx.fillStyle = '#2a2a34'; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, k)), h); if (label) txt(label, x + 5, y + h / 2 + 1, Math.max(10, h * 0.85), '#fff', 'left'); }
function W2S(x, y) { return [view.ox + (x - G.cam.x) * view.s, view.oy + (y - G.cam.y) * view.s]; }

function drawHUD() {
  const s = view.s, L = view.ox, T = view.oy, R = view.ox + VW * s, B = view.oy + VH * s;
  const u = Math.max(0.6, Math.min(1.3, s / 2.6)), pad = 12 * u;
  const run = G.run, st = stat(), p = G.p, touch = isTouch();
  for (const n of G.nums) { const [x, y] = W2S(n.x, n.y); ctx.globalAlpha = Math.min(1, n.t * 3); txt(n.text, x, y, (n.big ? 17 : 12) * u, n.col, 'center'); ctx.globalAlpha = 1; }
  // 왼쪽 위: 날짜·체력·배고픔·배터리
  const night = G.phase === 'night', len = night ? G.diff.night : G.diff.day;
  txt(`${run.night}일째 ${night ? '밤' : '낮'}`, L + pad, T + pad + 8 * u, 20 * u, night ? (G.red ? '#ff7a6a' : '#9fb7ff') : '#ffe7a0');
  const left = Math.max(0, Math.ceil(len - G.phaseT));
  txt(night ? `해 뜨기까지 ${left}초` : `해 지기까지 ${left}초`, L + pad + 112 * u, T + pad + 9 * u, 12 * u, '#c8c4b8');
  bar(L + pad, T + pad + 24 * u, 170 * u, 12 * u, run.hp / st.hpMax, run.hp / st.hpMax < 0.3 ? '#ff5a4a' : '#e0503f', `체력 ${Math.ceil(run.hp)}`);
  bar(L + pad, T + pad + 42 * u, 170 * u, 9 * u, run.hunger / 100, run.hunger < 25 ? '#ff9a3a' : '#e0b84a', `배고픔`);
  bar(L + pad, T + pad + 57 * u, 170 * u, 9 * u, run.battery / st.batMax, p.torch ? '#fff3a0' : '#8a8a70', `손전등 ${p.torch ? '켜짐' : '꺼짐'}`);
  // 가운데 위: 탐조등 연료
  const fw = Math.min(260 * u, VW * s * 0.34), fx = (L + R) / 2 - fw / 2;
  bar(fx, T + pad + 2 * u, fw, 12 * u, run.fuel / st.fuelMax, run.fuel < 25 ? '#ff7a3a' : '#ffd84a', `탐조등 연료 ${Math.ceil(run.fuel)}`);
  if (run.genHp < st.genMax) bar(fx, T + pad + 19 * u, fw, 7 * u, run.genHp / st.genMax, '#e07a3a', '');
  if (G.bossE && !G.bossE.dead) { txt(G.bossE.name, (L + R) / 2, T + pad + 40 * u, 16 * u, '#ff9a8a', 'center'); bar(fx - 40 * u, T + pad + 52 * u, fw + 80 * u, 8 * u, G.bossE.hp / G.bossE.maxHp, '#c8303a', ''); }
  // 오른쪽 위: 지도 + 창고
  const mm = Math.round(118 * u), mx = R - pad - mm - (touch ? 56 * u : 0), my = T + pad;
  drawMinimap(mx, my, mm);
  const stx = mx, sty = my + mm + 12 * u;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(stx - 4, sty - 8 * u, mm + 8, 34 * u);
  txt('창고', stx, sty, 11 * u, '#aab');
  const sto = [['fuel', '기름'], ['scrap', '고철'], ['plank', '판자'], ['food', '통조림']];
  sto.forEach(([k, n], i) => txt(`${n} ${run.stock[k] || 0}`, stx + 34 * u + (i % 2) * (mm / 2 - 16 * u), sty + Math.floor(i / 2) * 13 * u, 11 * u, RES[k].col));
  // 왼쪽 아래: 가방
  const by = touch ? T + pad + 96 * u : B - pad - 8 * u;
  const items = Object.entries(run.bag).filter(([, n]) => n > 0).map(([k, n]) => `${RES[k].ko} ${n}`).join(' · ');
  txt(`가방 ${bagUsed()}/${st.bag}`, L + pad, by - 16 * u, 14 * u, bagUsed() >= st.bag ? '#ff9a8a' : '#f2efe6');
  txt(items || '비어 있음', L + pad, by, 12 * u, '#ccd');
  // 오른쪽 아래: 무기
  const w = WEAPONS[run.wpn], wy = B - pad - (touch ? 180 * u : 8 * u);
  if (!touch) {
    txt(w.ko, R - pad, wy - 36 * u, 15 * u, '#f2efe6', 'right');
    txt(w.melee ? '근접 무기' : (p.reload > 0 ? '재장전…' : `${run.mags[run.wpn] || 0} / ${magSize(run.wpn)}   (탄약 ${run.ammo})`), R - pad, wy - 16 * u, (w.melee ? 13 : 16) * u, p.reload > 0 ? '#ffd84a' : '#fff', 'right');
    txt(`구급상자 ${run.meds} (H) · 설치: ${placeLabel()} (B, V 바꾸기)`, R - pad, wy, 11 * u, '#aab', 'right');
  } else txt(`${w.ko} ${w.melee ? '' : (run.mags[run.wpn] || 0) + '/' + run.ammo} · 구급 ${run.meds} · 설치 ${placeLabel()}`, (L + R) / 2, B - 14 * u, 13 * u, '#fff', 'center');
  // 상호작용 안내
  if (G.hint && !p.dead) txt(`${touch ? '[E 버튼]' : '[E]'} ${G.hint.label}`, (L + R) / 2, B - (touch ? 38 : 40) * u, 15 * u, '#ffd84a', 'center');
  // 은신처 방향 화살표 (밤이 다가오거나 밤일 때, 멀리 있으면)
  const dg = Math.hypot(GEN.x - p.x, GEN.y - p.y);
  if (dg > 200 && (night || G.phaseT > G.diff.day - 40)) {
    const a = Math.atan2(GEN.y - p.y, GEN.x - p.x), cxs = (L + R) / 2, cys = (T + B) / 2, rr = Math.min(R - L, B - T) * 0.4;
    const ax = cxs + Math.cos(a) * rr, ay = cys + Math.sin(a) * rr;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.moveTo(14 * u, 0); ctx.lineTo(-8 * u, -9 * u); ctx.lineTo(-8 * u, 9 * u); ctx.fill(); ctx.restore();
    txt(`은신처 ${Math.round(dg / TILE)}m`, ax, ay + 18 * u, 11 * u, '#ffd84a', 'center');
  }
  // 콤보·배너
  if (G.combo >= 3) txt(`${G.combo} 연속 처치!`, (L + R) / 2, T + pad + 70 * u, 16 * u * (1 + (G.comboPop || 0) * 0.4), G.combo >= 15 ? '#ff7a6a' : '#ffd84a', 'center');
  if (G.shadowWarn > 0) txt('그림자가 깨어났다… 손전등(F)을 비춰 쫓아내요!', (L + R) / 2, T + pad + 88 * u, 14 * u, '#c8b8ff', 'center');
  if (G.banner) { const bn = G.banner; ctx.globalAlpha = Math.min(1, bn.t * 2); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(L, (T + B) / 2 - 64 * u, VW * s, bn.small ? 80 * u : 56 * u); txt(bn.big, (L + R) / 2, (T + B) / 2 - 38 * u, 32 * u, '#f2efe6', 'center'); if (bn.small) txt(bn.small, (L + R) / 2, (T + B) / 2 + 2 * u, 15 * u, '#ffd84a', 'center'); ctx.globalAlpha = 1; }
  if (run.hp / st.hpMax < 0.3 && !p.dead) { const g = ctx.createRadialGradient((L + R) / 2, (T + B) / 2, VH * s * 0.3, (L + R) / 2, (T + B) / 2, VW * s * 0.7); g.addColorStop(0, 'rgba(200,0,0,0)'); g.addColorStop(1, `rgba(200,0,0,${0.22 + 0.1 * Math.sin(G.t * 6)})`); ctx.fillStyle = g; ctx.fillRect(L, T, VW * s, VH * s); }
  if (!touch && !p.dead) { const x = IN.sx, y = IN.sy; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.moveTo(x - 11, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 11, y); ctx.moveTo(x, y - 11); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 11); ctx.stroke(); }
  if (touch) drawTouch();
}
function placeLabel() { const r = G.run, n = { wall: '바리케이드', spike: '함정', lamp: '가로등', turret: '포탑' }; return r.place[r.sel] > 0 ? `${n[r.sel]} ${r.place[r.sel]}` : '없음'; }

let mini = null;
function drawMinimap(x, y, size) {
  const w = G.world;
  if (!mini || mini.seed !== w.seed) {
    mini = { seed: w.seed, c: document.createElement('canvas') }; mini.c.width = MAP; mini.c.height = MAP;
    const m = mini.c.getContext('2d');
    for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) { const t = w.get(i, j); m.fillStyle = ['#3f6a32', '#3a3c42', '#6a6c66', '#a8a498', '#8a6a5a', '#4a4c52', '#2a2a30', '#6a5a40', '#6a3a5a'][t]; m.fillRect(i, j, 1, 1); }
    mini.fog = document.createElement('canvas'); mini.fog.width = MAP; mini.fog.height = MAP; mini.done = new Uint8Array(MAP * MAP);
  }
  const f = mini.fog.getContext('2d');
  // 안개: 가 본 곳만 보이게
  const img = f.getImageData(0, 0, MAP, MAP);
  for (let k = 0; k < MAP * MAP; k++) { img.data[k * 4 + 3] = G.explored[k] ? 0 : 255; img.data[k * 4] = 10; img.data[k * 4 + 1] = 10; img.data[k * 4 + 2] = 16; }
  f.putImageData(img, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 3, y - 3, size + 6, size + 6);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(mini.c, x, y, size, size); ctx.drawImage(mini.fog, x, y, size, size);
  const k = size / (MAP * TILE);
  // 빛 반경
  const r = genLightR(); ctx.strokeStyle = 'rgba(255,216,74,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + GEN.x * k, y + GEN.y * k, Math.max(3, r * k), 0, 7); ctx.stroke();
  // 생존자 우리
  NESTS.forEach(([bx, by], i) => { if (has(SURVIVORS[i].id)) return; const bb = blockRect(bx, by); ctx.fillStyle = '#ffd84a'; ctx.font = `bold ${Math.round(size / 11)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', x + (bb.x + 4) * TILE * k, y + (bb.y + 4) * TILE * k); });
  if (G.bossE) { ctx.fillStyle = '#ff4a3a'; ctx.fillRect(x + G.bossE.x * k - 2, y + G.bossE.y * k - 2, 4, 4); }
  ctx.fillStyle = '#7fe0ff'; ctx.beginPath(); ctx.arc(x + G.p.x * k, y + G.p.y * k, 2.5, 0, 7); ctx.fill();
}

function drawTouch() {
  const Lo = touchLayout(), j = Lo.joy;
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(j.x, j.y, j.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalAlpha = 0.75; ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(j.x + IN.joyX * j.r * 0.6, j.y + IN.joyY * j.r * 0.6, j.r * 0.4, 0, 7); ctx.fill();
  for (const bt of Lo.btns) {
    ctx.globalAlpha = IN.btnHeld[bt.id] ? 0.75 : 0.42;
    ctx.fillStyle = bt.id === 'fire' ? '#a02a2a' : bt.id === 'use' && G.hint ? '#8a6a10' : '#000'; ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.globalAlpha = 1; txt(bt.label, bt.x, bt.y, Math.max(11, bt.r * 0.42), '#fff', 'center');
  }
  ctx.globalAlpha = 1;
}

// ---------- 메인 ----------
export function render() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#07070c'; ctx.fillRect(0, 0, view.W, view.H);
  if (!G.world || !G.p || !G.world.canvas) return;
  b.imageSmoothingEnabled = false;
  const [cx, cy] = drawWorld();
  drawDark(cx, cy);
  drawShadowMonster(cx, cy);
  if (G.p.hurtT > 0) { b.fillStyle = `rgba(200,20,20,${G.p.hurtT})`; b.fillRect(0, 0, VW, VH); }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, view.ox, view.oy, VW * view.s, VH * view.s);
  if (!G.noHud) drawHUD();
}
