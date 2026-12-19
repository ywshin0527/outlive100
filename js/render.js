// OUTLIVE 100 — 화면 그리기
import { VW, VH, WEAPONS, WEAPON_ORDER, TOTAL_DAYS } from './data.js';
import { GY } from './level.js';
import { CHARS, side, shade } from './art.js';
import { G, magSize, xpNeed, stat } from './game.js';
import { touchLayout, isTouch, IN } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH;
const b = buf.getContext('2d');
export const view = { s: 1, ox: 0, oy: 0, W: 0, H: 0, dpr: 1 };

export function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.dpr = dpr; view.W = window.innerWidth; view.H = window.innerHeight;
  canvas.width = Math.round(view.W * dpr); canvas.height = Math.round(view.H * dpr);
  view.s = Math.min(view.W / VW, view.H / VH);
  view.ox = (view.W - VW * view.s) / 2; view.oy = (view.H - VH * view.s) / 2;
}

// ---------- 스프라이트 캐시 ----------
const SPR = {};
function toCanvas(g, tint) {
  const c = document.createElement('canvas'); c.width = g.w; c.height = g.h;
  const x = c.getContext('2d');
  for (let y = 0; y < g.h; y++) for (let i = 0; i < g.w; i++) { const col = g.get(i, y); if (col) { x.fillStyle = tint || col; x.fillRect(i, y, 1, 1); } }
  return c;
}
function flip(c) { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; const x = n.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return n; }
export function sprite(id, frame, face, white) {
  const key = id + frame + (white ? 'w' : '');
  if (!SPR[key]) {
    const ch = CHARS.find(c => c.id === id) || CHARS[1];
    const g = side(ch, { frame, noArm: id === 'player' });
    const c = toCanvas(g, white ? '#ffffff' : null);
    SPR[key] = [c, flip(c)];
  }
  return SPR[key][face < 0 ? 1 : 0];
}
export function spriteURL(id, scale = 3) {
  const c = sprite(id, 0, 1), n = document.createElement('canvas'); n.width = c.width * scale; n.height = c.height * scale;
  const x = n.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, n.width, n.height); return n.toDataURL();
}
function drawSpr(img, x, y, sc = 1, alpha = 1) {
  const w = img.width * sc, h = img.height * sc;
  if (alpha < 1) b.globalAlpha = alpha;
  b.drawImage(img, Math.round(x - w / 2), Math.round(y - h + sc), Math.round(w), Math.round(h));
  b.globalAlpha = 1;
}

// ---------- 지형 ----------
function drawSolid(s) {
  const x = Math.round(s.x), y = Math.round(s.y);
  if (s.wall) return;
  if (s.kind === 'car') {
    const c = s.col, w = s.w;
    b.fillStyle = shade(c, -0.3); b.fillRect(x, y + 6, w, 10);
    b.fillStyle = c; b.fillRect(x + 1, y + 6, w - 2, 8);
    b.fillStyle = shade(c, 0.15); b.fillRect(x + 10, y, w - 22, 7); b.fillRect(x + 1, y + 6, w - 2, 1);
    b.fillStyle = '#2a3a4a'; b.fillRect(x + 12, y + 1, (w - 26) / 2 - 1, 5); b.fillRect(x + 12 + (w - 26) / 2 + 1, y + 1, (w - 26) / 2 - 1, 5);
    b.fillStyle = '#5a7a8a'; b.fillRect(x + 13, y + 1, 2, 3);
    b.fillStyle = '#1a1a1e'; b.fillRect(x + 6, y + 13, 9, 7); b.fillRect(x + w - 15, y + 13, 9, 7);
    b.fillStyle = '#6a6a70'; b.fillRect(x + 9, y + 15, 3, 3); b.fillRect(x + w - 12, y + 15, 3, 3);
    b.fillStyle = '#ffe9a0'; b.fillRect(x + w - 2, y + 8, 2, 2); b.fillStyle = '#c03030'; b.fillRect(x, y + 8, 2, 2);
    b.fillStyle = 'rgba(0,0,0,0.25)'; b.fillRect(x + 20, y + 9, 6, 1);
  } else if (s.kind === 'dumpster') {
    b.fillStyle = '#2f5a3a'; b.fillRect(x, y + 2, s.w, s.h - 2); b.fillStyle = '#3f7a4a'; b.fillRect(x, y, s.w, 3);
    b.fillStyle = '#244630'; for (let i = 3; i < s.w; i += 6) b.fillRect(x + i, y + 4, 1, s.h - 6);
    b.fillStyle = '#1a1a1e'; b.fillRect(x + 2, y + s.h - 1, 3, 1); b.fillRect(x + s.w - 5, y + s.h - 1, 3, 1);
  } else if (s.kind === 'crate' || s.kind === 'container') {
    const cont = s.kind === 'container', col = cont ? ['#b8433a', '#3a6aa8', '#c89a3a'][Math.floor(s.x) % 3] : '#9a7040';
    b.fillStyle = shade(col, -0.25); b.fillRect(x, y, s.w, s.h);
    b.fillStyle = col; b.fillRect(x + 1, y + 1, s.w - 2, s.h - 2);
    b.fillStyle = shade(col, -0.15);
    if (cont) for (let i = 4; i < s.w - 2; i += 4) b.fillRect(x + i, y + 2, 1, s.h - 4);
    else { for (let i = 0; i < s.w; i += 16) { b.fillRect(x + i, y, 1, s.h); } b.fillRect(x, y + Math.floor(s.h / 2), s.w, 1); }
    b.fillStyle = shade(col, 0.2); b.fillRect(x, y, s.w, 1);
  }
}
function drawPlat(p) {
  const x = Math.round(p.x), y = Math.round(p.y), w = Math.round(p.w);
  if (p.kind === 'awning') {
    for (let i = 0; i < w; i += 8) { b.fillStyle = (i / 8) % 2 ? '#f2efe6' : '#c8423a'; b.fillRect(x + i, y, Math.min(8, w - i), 5); }
    b.fillStyle = 'rgba(0,0,0,0.25)'; b.fillRect(x, y + 5, w, 2);
  } else if (p.kind === 'fire') {
    b.fillStyle = '#2a2a30'; b.fillRect(x, y, w, 3); b.fillRect(x, y - 8, 1, 8); b.fillRect(x + w - 1, y - 8, 1, 8); b.fillRect(x, y - 8, w, 1);
    b.fillStyle = '#4a4a54'; for (let i = 3; i < w; i += 4) b.fillRect(x + i, y - 7, 1, 7);
  } else {
    b.fillStyle = '#8a6a3a'; b.fillRect(x, y, w, 4); b.fillStyle = '#a8844a'; b.fillRect(x, y, w, 1);
    b.fillStyle = '#5a5a64'; for (let i = 4; i < w; i += Math.max(30, w / 3)) b.fillRect(x + i, y + 4, 2, Math.min(GY - y - 4, 200));
    b.fillStyle = '#4a4a54'; if (GY - y > 20) for (let i = 4; i + 30 < w; i += Math.max(30, w / 3)) { b.save(); b.translate(x + i + 1, y + 6); b.rotate(Math.atan2(GY - y - 10, Math.max(30, w / 3))); b.fillRect(0, 0, Math.hypot(GY - y - 10, Math.max(30, w / 3)), 1); b.restore(); }
  }
}
function drawExit(x) {
  x = Math.round(x);
  b.fillStyle = '#3a3a44'; b.fillRect(x, GY - 54, 3, 54);
  b.fillStyle = '#2f9a4a'; b.fillRect(x - 14, GY - 54, 32, 14);
  b.fillStyle = '#f2efe6'; b.fillRect(x - 8, GY - 48, 16, 2); b.fillRect(x + 4, GY - 51, 2, 8); b.fillRect(x + 6, GY - 50, 2, 6); b.fillRect(x + 8, GY - 49, 1, 4);
  b.fillStyle = 'rgba(120,255,160,0.18)'; b.fillRect(x - 30, GY - 70, 60, 70);
}

// ---------- 월드 ----------
function drawWorld() {
  const lv = G.lv, cam = G.cam;
  const sh = G.shake, kx = (cam.kx || 0) + (Math.random() - 0.5) * sh, ky = (cam.ky || 0) + (Math.random() - 0.5) * sh;
  const cx = Math.round(cam.x + kx), cy = Math.round(ky);
  b.drawImage(lv.bgSky, 0, 0);
  b.drawImage(lv.bgFar, -Math.round(cam.x * 0.2), cy * 0.3);
  b.drawImage(lv.bgMid, -Math.round(cam.x * 0.55), cy * 0.6);
  b.save(); b.translate(-cx, -cy);
  // 땅
  const gt = lv.bgGround;
  for (let x = Math.floor(cx / 64) * 64; x < cx + VW + 64; x += 64) b.drawImage(gt, x, GY);
  for (const d of G.decals) { b.globalAlpha = Math.min(1, d.t / 3) * 0.8; b.fillStyle = d.col; b.fillRect(Math.round(d.x - d.w / 2), GY, Math.round(d.w), 2); }
  b.globalAlpha = 1;
  const vis = (x0, x1) => x1 > cx - 20 && x0 < cx + VW + 20;
  for (const p of lv.plats) if (vis(p.x, p.x + p.w)) drawPlat(p);
  for (const s of lv.solids) if (vis(s.x, s.x + s.w)) drawSolid(s);
  if (lv.exit < lv.L && vis(lv.exit - 30, lv.exit + 30)) drawExit(lv.exit);
  // 표지판
  for (const sg of lv.signs) if (vis(sg.x - 40, sg.x + 40)) { b.fillStyle = '#5a4a3a'; b.fillRect(sg.x - 1, GY - 30, 2, 30); b.fillStyle = '#e8dcc0'; b.fillRect(sg.x - 30, GY - 44, 60, 16); b.fillStyle = '#8a7a5a'; b.fillRect(sg.x - 30, GY - 30, 60, 2); }
  // 가스
  for (const g of G.gas) { b.globalAlpha = Math.min(1, g.t) * 0.35; b.fillStyle = g.enemy ? '#9a6ab8' : '#9ab83a'; for (let i = 0; i < 4; i++) { b.beginPath(); b.arc(g.x + Math.sin(G.t * 2 + i * 2) * g.r * 0.4, g.y + Math.cos(G.t * 1.7 + i) * g.r * 0.25, g.r * (0.55 + i * 0.1), 0, 7); b.fill(); } }
  b.globalAlpha = 1;
  // 잠긴 구역 경계
  if (G.lock && !G.arena?.a.boss) for (const x of [G.lock.x0 + 2, G.lock.x1 - 4]) { for (let y = GY - 80; y < GY; y += 8) { b.fillStyle = ((y / 8) | 0) % 2 ? '#ffd84a' : '#1a1a1e'; b.fillRect(x, y, 3, 8); } b.fillStyle = 'rgba(255,80,60,0.12)'; b.fillRect(x - 4, GY - 80, 10, 80); }
  // 줍기 물건
  for (const k of G.pickups) {
    const bob = k.mag ? 0 : Math.sin(k.t * 6) * 1;
    const x = Math.round(k.x), y = Math.round(k.y - 2 + bob);
    if (k.kind === 'coin') { b.fillStyle = '#8a6a1a'; b.fillRect(x - 2, y - 2, 4, 4); b.fillStyle = (k.t * 8 | 0) % 4 === 0 ? '#fff6c0' : '#ffd84a'; b.fillRect(x - 1, y - 2, 2, 4); }
    if (k.kind === 'med') { b.fillStyle = '#f2efe6'; b.fillRect(x - 4, y - 4, 8, 7); b.fillStyle = '#d0343a'; b.fillRect(x - 1, y - 3, 2, 5); b.fillRect(x - 3, y - 1, 6, 2); }
    if (k.kind === 'nade') { b.fillStyle = '#4a5a3a'; b.fillRect(x - 3, y - 4, 6, 6); b.fillStyle = '#8a8a8a'; b.fillRect(x - 1, y - 6, 3, 2); }
  }
  // 좀비
  for (const z of G.zs) drawZombie(z);
  // 플레이어
  if (G.p) drawPlayer();
  // 수류탄
  for (const n of G.nadesL) { b.fillStyle = n.owner === 'p' ? '#4a5a3a' : '#5a4a3a'; b.fillRect(Math.round(n.x - 2), Math.round(n.y - 4), 4, 4); if ((n.t * 10 | 0) % 2) { b.fillStyle = '#ff4a3a'; b.fillRect(Math.round(n.x), Math.round(n.y - 5), 1, 1); } }
  // 총알
  for (const bl of G.bullets) {
    if (bl.flame) { const k = 1 - bl.life / 0.42; b.fillStyle = k < 0.3 ? '#fff3a0' : k < 0.6 ? '#ff9a3a' : '#c8402a'; b.globalAlpha = 0.9 - k * 0.6; const r = 2 + k * 5; b.fillRect(Math.round(bl.x - r / 2), Math.round(bl.y - r / 2), Math.round(r), Math.round(r)); b.globalAlpha = 1; continue; }
    if (bl.boom) { b.fillStyle = '#5a6a4a'; b.fillRect(Math.round(bl.x - 3), Math.round(bl.y - 1), 6, 3); b.fillStyle = '#ffb04a'; b.fillRect(Math.round(bl.x - 3 - Math.sign(bl.vx) * 3), Math.round(bl.y - 1), 3, 3); continue; }
    b.strokeStyle = bl.crit ? '#ffd84a' : '#fff3c0'; b.lineWidth = bl.crit ? 2 : 1.4;
    b.beginPath(); b.moveTo(bl.x, bl.y); b.lineTo(bl.x - bl.vx * 0.018, bl.y - bl.vy * 0.018); b.stroke();
  }
  // 적 투사체
  for (const e of G.eshots) {
    if (e.kind === 'wave') { b.fillStyle = '#c8b890'; b.fillRect(Math.round(e.x - 4), GY - 10, 8, 10); b.fillStyle = '#8a7a5a'; b.fillRect(Math.round(e.x - 6), GY - 4, 12, 4); continue; }
    b.fillStyle = e.reflected ? '#ffffff' : '#5ad0c0'; b.fillRect(Math.round(e.x - 2), Math.round(e.y - 2), 5, 5); b.fillStyle = '#2a8a8a'; b.fillRect(Math.round(e.x - 1), Math.round(e.y - 1), 2, 2);
  }
  // 파티클
  for (const q of G.parts) drawPart(q);
  b.restore();
}

function drawZombie(z) {
  const sc = z.sc || 1, frame = z.atk > 0 ? 0 : z.frame;
  const img = sprite(z.type, frame, z.face, z.flash > 0);
  let x = z.x, y = z.y;
  if (z.atk > 0) x -= z.face * 2; // 공격 준비: 몸을 뒤로 젖힘
  if (z.stun > 0 && !z.boss) x += Math.sin(G.t * 40) * 0.8;
  // 그림자
  b.fillStyle = 'rgba(0,0,0,0.25)'; b.fillRect(Math.round(z.x - z.w / 2), GY, Math.round(z.w), 2);
  let alpha = z.alpha ?? 1;
  drawSpr(img, x, y, sc, alpha);
  if (z.burn > 0 && Math.random() < 0.5) { b.fillStyle = '#ff9a3a'; b.fillRect(Math.round(z.x + (Math.random() - 0.5) * z.w), Math.round(z.y - Math.random() * z.h), 2, 2); }
  if (z.d.shield && !z.boss) { // 방패
    const sx = Math.round(z.x + z.face * 6 - 2), sy = Math.round(z.y - 22);
    b.fillStyle = '#2a3a5a'; b.fillRect(sx, sy, 4, 18); b.fillStyle = '#9ab0d0'; b.fillRect(sx + (z.face > 0 ? 2 : 0), sy + 1, 2, 16); b.fillStyle = '#e8eef0'; b.fillRect(sx + (z.face > 0 ? 2 : 0), sy + 4, 2, 3);
  }
  if (z.atk > 0) { b.fillStyle = '#ff4a3a'; b.fillRect(Math.round(z.x - 1), Math.round(z.y - z.h - 8), 2, 4); b.fillRect(Math.round(z.x - 1), Math.round(z.y - z.h - 3), 2, 1); }
  if (z.tele) { b.fillStyle = (G.t * 10 | 0) % 2 ? '#ff4a3a' : '#ffd84a'; const tx = Math.round(z.x - 2), ty = Math.round(z.y - z.h - 16); b.fillRect(tx, ty, 4, 9); b.fillRect(tx, ty + 11, 4, 3); }
  if (!z.boss && z.hp < z.maxHp && !z.hidden) { const w = Math.max(10, z.w + 2); b.fillStyle = 'rgba(0,0,0,0.6)'; b.fillRect(Math.round(z.x - w / 2), Math.round(z.y - z.h - 5), w, 2); b.fillStyle = '#e0503f'; b.fillRect(Math.round(z.x - w / 2), Math.round(z.y - z.h - 5), Math.round(w * Math.max(0, z.hp / z.maxHp)), 2); }
}

function drawPlayer() {
  const p = G.p;
  if (p.inv > 0 && p.hurtT < 0 && p.dash <= 0 && (G.t * 20 | 0) % 2) b.globalAlpha = 0.45;
  b.fillStyle = 'rgba(0,0,0,0.3)'; b.fillRect(Math.round(p.x - 5), GY, 10, 2);
  const img = sprite('player', p.dead ? 0 : p.frame, p.face, p.hurtT > 0);
  const bob = p.frame >= 1 && p.frame <= 4 ? (p.frame % 2 ? -1 : 0) : 0;
  // 뒷팔·총
  const shX = p.x - p.face * 1, shY = p.y - 15 + bob;
  const w = WEAPONS[G.run.wpn];
  const drawGun = () => {
    b.save(); b.translate(Math.round(shX), Math.round(shY)); b.rotate(p.aim); if (p.face < 0) b.scale(1, -1);
    const rk = -p.recoil;
    b.fillStyle = '#4a6030'; b.fillRect(0 + rk, -1, 5, 3); // 소매
    b.fillStyle = '#f2c9a1'; b.fillRect(4 + rk, -1, 2, 3); // 손
    b.fillStyle = shade(w.col, -0.3); b.fillRect(3 + rk, -2, w.len + 1, 4);
    b.fillStyle = w.col; b.fillRect(4 + rk, -2, w.len, 3);
    b.fillStyle = shade(w.col, 0.3); b.fillRect(4 + rk, -2, w.len, 1);
    b.fillStyle = shade(w.col, -0.3); b.fillRect(5 + rk, 1, 2, 3); // 손잡이
    if (w.pellets || G.run.wpn === 'rifle') { b.fillStyle = '#8a5a30'; b.fillRect(1 + rk, -1, 3, 3); }
    if (G.run.wpn === 'minigun') { b.fillStyle = '#2a2a30'; for (let i = 0; i < 3; i++) b.fillRect(4 + w.len - 5 + rk, -2 + i, 6, 1); }
    if (G.run.wpn === 'rocket') { b.fillStyle = '#3a4a2a'; b.fillRect(1 + rk, -3, w.len + 4, 5); b.fillStyle = '#c84a3a'; b.fillRect(w.len + 2 + rk, -3, 2, 5); }
    if (G.run.wpn === 'flame') { b.fillStyle = '#c8402a'; b.fillRect(-2 + rk, 1, 4, 5); if (Math.random() < 0.6) { b.fillStyle = '#5ab0ff'; b.fillRect(4 + w.len + rk, -1, 1, 1); } }
    b.restore();
  };
  drawSpr(img, p.x, p.y + bob * 0 + (p.dash > 0 ? 0 : 0), 1);
  if (!p.dead) drawGun();
  // 발차기 다리
  if (p.kickT > 0) { b.fillStyle = '#34486b'; b.fillRect(Math.round(p.x + (p.face > 0 ? 2 : -14)), Math.round(p.y - 9), 12, 3); b.fillStyle = '#2b2b2f'; b.fillRect(Math.round(p.x + (p.face > 0 ? 12 : -15)), Math.round(p.y - 10), 3, 5); }
  // 재장전 바
  if (p.reload > 0) { const k = 1 - p.reload / p.reloadMax; b.fillStyle = 'rgba(0,0,0,0.6)'; b.fillRect(Math.round(p.x - 9), Math.round(p.y - 36), 18, 3); b.fillStyle = '#ffd84a'; b.fillRect(Math.round(p.x - 8), Math.round(p.y - 35), Math.round(16 * k), 1); }
  b.globalAlpha = 1;
}

function drawPart(q) {
  if (q.ghost) { b.globalAlpha = q.t / 0.18 * 0.4; const img = sprite('player', q.frame, q.face, true); drawSpr(img, q.x, q.y); b.globalAlpha = 1; return; }
  if (q.flash) { b.fillStyle = '#fff3a0'; b.beginPath(); b.arc(q.x, q.y, q.r * (q.t / 0.05), 0, 7); b.fill(); b.fillStyle = '#ffffff'; b.fillRect(Math.round(q.x - 1), Math.round(q.y - 1), 3, 3); return; }
  if (q.boom) { const k = 1 - q.t / 0.35; b.globalAlpha = 1 - k; b.fillStyle = k < 0.3 ? '#fff6c0' : '#ff9a3a'; b.beginPath(); b.arc(q.x, q.y, q.r * (0.4 + k * 0.7), 0, 7); b.fill(); b.globalAlpha = 1; return; }
  if (q.ring) { const k = 1 - q.t / 0.7; b.strokeStyle = `rgba(220,180,255,${1 - k})`; b.lineWidth = 2; b.beginPath(); b.arc(q.x, q.y, q.r + k * 90, 0, 7); b.stroke(); return; }
  if (q.corpse) {
    b.save(); b.globalAlpha = Math.min(1, q.t * 2); b.translate(q.x, q.y - 8); b.rotate(Math.min(Math.PI / 2, Math.abs(q.rot)) * -q.face);
    const img = sprite(q.type, 0, q.face); const s = q.sc || 1; b.drawImage(img, -img.width * s / 2, -img.height * s + 8, img.width * s, img.height * s); b.restore(); return;
  }
  b.globalAlpha = Math.min(1, q.t * 4);
  b.fillStyle = q.col; const sz = q.big ? 3 : q.shell ? 2 : 2;
  b.fillRect(Math.round(q.x), Math.round(q.y), sz, q.shell ? 1 : sz);
  b.globalAlpha = 1;
}

// ---------- HUD (고해상도) ----------
function W2S(x, y) { return [view.ox + (x - G.cam.x) * view.s, view.oy + y * view.s]; }
function txt(t, x, y, size, col = '#fff', align = 'left', bold = true, stroke = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","WenQuanYi Zen Hei",sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = Math.max(2, size / 6); ctx.strokeStyle = 'rgba(10,10,16,0.85)'; ctx.strokeText(t, x, y); }
  ctx.fillStyle = col; ctx.fillText(t, x, y);
}
function bar(x, y, w, h, k, col, bg = 'rgba(0,0,0,0.55)') { ctx.fillStyle = bg; ctx.fillRect(x - 2, y - 2, w + 4, h + 4); ctx.fillStyle = '#2a2a34'; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, k)), h); }

function drawHUD() {
  const s = view.s, L = view.ox, T = view.oy, R = view.ox + VW * s, B = view.oy + VH * s;
  const u = Math.max(0.6, Math.min(1.4, s / 2.6)); // UI 크기
  const p = G.p, run = G.run, st = stat();
  // 표지판 글씨
  const touch = isTouch();
  for (const sg of G.lv.signs) { const [x, y] = W2S(sg.x, GY - 36); if (x > L - 200 && x < R + 200) txt(touch ? sg.tc : sg.pc, x, y, 6.5 * s / 2.2 * 1.4, '#3a2a1a', 'center', true, false); }
  // 출구
  if (G.lv.exit < G.lv.L) { const [x, y] = W2S(G.lv.exit + 2, GY - 76); if (x > L && x < R) txt('출구', x, y, 14 * u, '#9ff0b0', 'center'); }
  // 데미지 숫자
  for (const n of G.nums) { const [x, y] = W2S(n.x, n.y); ctx.globalAlpha = Math.min(1, n.t * 3); txt(n.text, x, y, (n.big ? 18 : 13) * u, n.col, 'center'); ctx.globalAlpha = 1; }
  // 체력
  const pad = 14 * u;
  txt(`DAY ${run.day}`, L + pad, T + pad + 8 * u, 22 * u, '#f2efe6');
  txt(`${G.lv.area.ko}`, L + pad + 92 * u, T + pad + 9 * u, 14 * u, '#c8c4b8');
  bar(L + pad, T + pad + 26 * u, 190 * u, 14 * u, p.hp / p.hpMax, p.hp / p.hpMax < 0.3 ? '#ff5a4a' : '#e0503f');
  txt(`${Math.ceil(p.hp)} / ${p.hpMax}`, L + pad + 95 * u, T + pad + 33 * u, 11 * u, '#fff', 'center');
  bar(L + pad, T + pad + 46 * u, 190 * u, 6 * u, run.xp / xpNeed(), '#6ac0ff');
  txt(`Lv ${run.lvl}`, L + pad + 200 * u, T + pad + 49 * u, 12 * u, '#9fd8ff');
  // 돈·수류탄
  txt(`● ${run.coins}`, L + pad, T + pad + 68 * u, 15 * u, '#ffd84a');
  txt(`💣 ${run.nades}/${st.nadeMax}`, L + pad + 90 * u, T + pad + 68 * u, 14 * u, '#d8e0c0');
  // 진행 막대
  const pw = Math.min(300 * u, VW * s * 0.36), px0 = (L + R) / 2 - pw / 2, py = T + pad + 4 * u;
  if (!G.lv.boss) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(px0 - 3, py - 3, pw + 6, 10 * u + 6);
    ctx.fillStyle = '#3a3a44'; ctx.fillRect(px0, py + 3 * u, pw, 4 * u);
    for (const a of G.lv.arenas) { const ax = px0 + pw * (a.x0 + VW / 2) / G.lv.L; ctx.fillStyle = a.done ? '#5a8a5a' : '#e0503f'; ctx.fillRect(ax - 3 * u, py, 6 * u, 10 * u); }
    ctx.fillStyle = '#9ff0b0'; ctx.fillRect(px0 + pw - 3 * u, py - 2 * u, 4 * u, 14 * u);
    const kx = px0 + pw * Math.min(1, p.x / G.lv.L); ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(kx, py + 5 * u, 5 * u, 0, 7); ctx.fill();
    txt(`${run.day} / ${TOTAL_DAYS}일`, (L + R) / 2, py + 22 * u, 11 * u, '#aab', 'center');
  }
  // 보스 체력
  if (G.bossE && !G.bossE.dead) {
    const z = G.bossE, bw = Math.min(420 * u, VW * s * 0.6);
    txt(z.name, (L + R) / 2, T + pad + 6 * u, 18 * u, '#ff9a8a', 'center');
    bar((L + R) / 2 - bw / 2, T + pad + 20 * u, bw, 10 * u, z.hp / z.maxHp, '#c8303a');
  }
  // 무기
  const w = WEAPONS[run.wpn], mm = magSize(run.wpn), mag = G.mag[run.wpn] ?? mm;
  const wx = R - pad, wy = B - pad - (touch ? 150 * u : 10 * u);
  if (!touch) {
    txt(w.ko, wx, wy - 40 * u, 16 * u, '#f2efe6', 'right');
    txt(p.reload > 0 ? '재장전…' : `${mag} / ${mm}`, wx, wy - 16 * u, (p.reload > 0 ? 18 : 26) * u, p.reload > 0 ? '#ffd84a' : mag / mm < 0.25 ? '#ff7a6a' : '#fff', 'right');
    let sx = wx;
    const own = WEAPON_ORDER.filter(id => run.weapons.includes(id));
    for (let i = own.length - 1; i >= 0; i--) { const id = own[i]; const on = id === run.wpn; txt(`${WEAPON_ORDER.indexOf(id) + 1}`, sx - 8 * u, wy - 64 * u, 12 * u, on ? '#ffd84a' : '#667', 'center'); sx -= 18 * u; }
  } else {
    txt(`${w.ko}  ${p.reload > 0 ? '재장전…' : mag + '/' + mm}`, (L + R) / 2, B - 14 * u, 14 * u, '#fff', 'center');
  }
  // 콤보
  if (G.combo >= 3) { const k = 1 + (G.comboPop || 0) * 0.4; txt(`${G.combo} 콤보!`, R - pad, T + pad + 14 * u, 22 * u * k, G.combo >= 20 ? '#ff7a6a' : G.combo >= 10 ? '#ffd84a' : '#fff', 'right'); }
  // GO →
  if (G.go > 0 && (G.t * 3 | 0) % 2 === 0) txt('GO ▶', R - pad - 30 * u, (T + B) / 2, 34 * u, '#ffd84a', 'right');
  // 안내 배너
  if (G.banner) { const bn = G.banner, a = Math.min(1, bn.t * 2); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(L, (T + B) / 2 - 70 * u, VW * s, bn.small ? 86 * u : 60 * u); txt(bn.big, (L + R) / 2, (T + B) / 2 - 42 * u, 38 * u, '#f2efe6', 'center'); if (bn.small) txt(bn.small, (L + R) / 2, (T + B) / 2 + 2 * u, 16 * u, '#ffd84a', 'center'); ctx.globalAlpha = 1; }
  // 저체력 경고
  if (p.hp / p.hpMax < 0.3 && !p.dead) { const g = ctx.createRadialGradient((L + R) / 2, (T + B) / 2, VH * s * 0.3, (L + R) / 2, (T + B) / 2, VW * s * 0.7); g.addColorStop(0, 'rgba(200,0,0,0)'); g.addColorStop(1, `rgba(200,0,0,${0.25 + 0.12 * Math.sin(G.t * 6)})`); ctx.fillStyle = g; ctx.fillRect(L, T, VW * s, VH * s); }
  // 조준점
  if (!touch && !p.dead) { const mx = IN.sx, my = IN.sy; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, my, 7, 0, 7); ctx.moveTo(mx - 12, my); ctx.lineTo(mx - 4, my); ctx.moveTo(mx + 4, my); ctx.lineTo(mx + 12, my); ctx.moveTo(mx, my - 12); ctx.lineTo(mx, my - 4); ctx.moveTo(mx, my + 4); ctx.lineTo(mx, my + 12); ctx.stroke(); }
  if (touch) drawTouch();
}

function drawTouch() {
  const Lo = touchLayout();
  const j = Lo.joy;
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(j.x, j.y, j.r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalAlpha = 0.8; ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(j.x + IN.joyX * j.r * 0.6, j.y + IN.joyY * j.r * 0.6, j.r * 0.4, 0, 7); ctx.fill();
  for (const bt of Lo.btns) {
    ctx.globalAlpha = IN.btnHeld[bt.id] ? 0.75 : 0.45;
    ctx.fillStyle = bt.id === 'fire' ? '#a02a2a' : '#000'; ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.globalAlpha = 1;
    txt(bt.label, bt.x, bt.y, Math.max(11, bt.r * 0.42), '#fff', 'center');
  }
  ctx.globalAlpha = 1;
}

// ---------- 메인 ----------
export function render() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#07070c'; ctx.fillRect(0, 0, view.W, view.H);
  if (!G.lv || !G.p) return;
  b.imageSmoothingEnabled = false;
  drawWorld();
  // 화면 가장자리 어둡게
  const vg = b.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, VW * 0.65); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)'); b.fillStyle = vg; b.fillRect(0, 0, VW, VH);
  if (G.p.hurtT > 0) { b.fillStyle = `rgba(200,20,20,${G.p.hurtT})`; b.fillRect(0, 0, VW, VH); }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, view.ox, view.oy, VW * view.s, VH * view.s);
  if (!G.noHud) drawHUD();
}
