// OUTLIVE 100 — 화면 그리기: 월드, 조명, 날씨, HUD, 미니맵, 모바일 버튼
import { TILE, ITEMS, CHAPTERS, WEATHER, TUTORIAL, DISTRICTS, TOTAL_DAYS } from './data.js';
import { G, darkness, clockText, isNight, countItem } from './state.js';
import { T, PROPS } from './world.js';
import { drawProp, drawRoof, drawBarricade, drawGate, sprite, icon, eyeGlowColor } from './gfx.js';
import { drawFxGround, drawFxTop, drawNumbers } from './fx.js';
import { findInteract } from './player.js';
import { roundRect } from './art.js';

export const FONT = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","WenQuanYi Zen Hei",sans-serif';
let cv, ctx, low, lc, dark, dc;
const roofAlpha = new Map();
export const HUD = { slots: [], buttons: [], skip: null, joy: null };

export function initRender(canvas) {
  cv = canvas; ctx = cv.getContext('2d');
  low = document.createElement('canvas'); lc = low.getContext('2d');
  dark = document.createElement('canvas'); dc = dark.getContext('2d');
}
export function screenInfo() { return { W: cv.width, H: cv.height, S: G.S || 3, dpr: window.devicePixelRatio || 1 }; }

function resize() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const S = Math.max(2, Math.floor(Math.min(W / 440, H / 250)));
  G.S = S; G.dpr = dpr;
  const lw = Math.ceil(W / S), lh = Math.ceil(H / S);
  if (low.width !== lw || low.height !== lh) { low.width = lw; low.height = lh; dark.width = lw; dark.height = lh; }
  return { W, H, S, lw, lh, dpr };
}

// ---------- 미니맵 ----------
const MINI_COL = { [T.GRASS]: '#3d5a32', [T.ROAD]: '#4a4c54', [T.WALK]: '#6a6c68', [T.FLOOR]: '#8a7a64', [T.WALL]: '#c9bfae', [T.WATER]: '#2b5f78', [T.DOCK]: '#7d5f40', [T.FENCE]: '#3a3e46', [T.GATE]: '#4a4c54', [T.DIRT]: '#6e583d', [T.RUBBLE]: '#222', [T.CONT]: '#8a4a3a', [T.SAND]: '#a08a60', [T.PLAZA]: '#74766f' };
let mini = null, miniT = 0;
export function resetMini() { mini = null; }
function updateMini(force) {
  const W = G.world;
  if (!mini || mini.width !== W.w) { mini = document.createElement('canvas'); mini.width = W.w; mini.height = W.h; force = true; }
  const m = mini.getContext('2d');
  const paint = (x, y) => { const i = W.idx(x, y); m.fillStyle = W.pblock[i] === 1 && W.t[i] !== T.FLOOR ? '#5a5560' : MINI_COL[W.t[i]] || '#444'; m.fillRect(x, y, 1, 1); };
  if (force) { m.fillStyle = '#0d0d12'; m.fillRect(0, 0, W.w, W.h); for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) if (G.explored[W.idx(x, y)]) paint(x, y); return; }
  const tx = Math.floor(G.player.x / TILE), ty = Math.floor(G.player.y / TILE);
  for (let j = -10; j <= 10; j++) for (let i = -13; i <= 13; i++) { const x = tx + i, y = ty + j; if (W.inb(x, y) && G.explored[W.idx(x, y)]) paint(x, y); }
}
export function drawMapMarkers(c, ox, oy, sc, full) {
  const W = G.world, sb = W.shelter;
  const dot = (x, y, col, r = 3) => { c.fillStyle = '#000'; c.fillRect(ox + x * sc - r - 1, oy + y * sc - r - 1, r * 2 + 2, r * 2 + 2); c.fillStyle = col; c.fillRect(ox + x * sc - r, oy + y * sc - r, r * 2, r * 2); };
  const k = full ? 2 : 1;
  for (const g of W.gates) if (g.locked) { c.fillStyle = '#f2c22a'; c.fillRect(ox + g.x * sc, oy + g.y * sc, Math.max(2, g.w * sc), Math.max(2, g.h * sc)); }
  dot(sb.x + sb.w / 2, sb.y + sb.h / 2, '#ff8a3a', 4 * k);
  if (G.drop) dot(G.drop.tx + 0.5, G.drop.ty + 0.5, '#ffd84a', 3 * k);
  for (const cc of G.companions) if (cc.state === 'trapped') dot(cc.x / TILE, cc.y / TILE, '#5ab0ff', 3 * k);
  const tower = G.shelter.lv.tower > 0;
  for (const z of G.zombies) if (z.state !== 'dead' && (z.state === 'chase' || (tower && z.horde && isNight()) || z.def.boss)) dot(z.x / TILE, z.y / TILE, z.def.boss ? '#ff7ad9' : '#ff4a3a', (z.def.boss ? 3 : 1.5) * k);
  dot(G.player.x / TILE, G.player.y / TILE, '#ffffff', 2.5 * k);
}

// ---------- 메인 렌더 ----------
export function render(t, inp) {
  const { W, H, S, lw, lh, dpr } = resize();
  G.S = S;
  if (!G.world || G.mode === 'title' || G.mode === 'boot') { ctx.fillStyle = '#0d0d12'; ctx.fillRect(0, 0, W, H); return; }
  const p = G.player, Wd = G.world;
  // 카메라
  let camX = p.x - lw / 2, camY = p.y - lh / 2;
  camX = Math.max(0, Math.min(Wd.w * TILE - lw, camX)); camY = Math.max(0, Math.min(Wd.h * TILE - lh, camY));
  if (G.shake > 0) { camX += (Math.random() - 0.5) * G.shake; camY += (Math.random() - 0.5) * G.shake; }
  if (G.kick) { camX += G.kick.x; camY += G.kick.y; }
  camX = Math.round(camX); camY = Math.round(camY);
  G.view = { x: camX, y: camY, w: lw, h: lh }; G.cam = { x: camX, y: camY };

  const c = lc;
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#0d0d12'; c.fillRect(0, 0, lw, lh);
  c.drawImage(G.ground, camX, camY, lw, lh, 0, 0, lw, lh);
  c.save(); c.translate(-camX, -camY);
  const inV = (x, y, m = 32) => x > camX - m && x < camX + lw + m && y > camY - m && y < camY + lh + m;
  for (const g of Wd.gates) if (inV(g.x * TILE, g.y * TILE, 80)) drawGate(c, g, t);
  // 시체
  for (const cp of G.corpses) if (inV(cp.x, cp.y)) { const s = sprite(cp.type, 'down', 0, 'lie'); c.globalAlpha = Math.min(0.55, cp.t / 4); c.drawImage(s, Math.round(cp.x - s.width / 2), Math.round(cp.y - s.height / 2)); c.globalAlpha = 1; }
  // 소품
  const pb = Wd.buildingAt(p.x, p.y);
  for (const pr of Wd.props) if (inV(pr.x * TILE, pr.y * TILE, 48)) { const bi = Wd.bid[Wd.idx(pr.x, pr.y)]; if (bi >= 0 && bi !== pb && (roofAlpha.get(bi) ?? 1) > 0.95) continue; drawProp(c, pr, t); }
  for (const b of Wd.barricades) drawBarricade(c, b);
  drawFxGround(c, t);
  // 엔티티 (y 정렬)
  const ents = [];
  for (const z of G.zombies) if (z.state !== 'dead' && inV(z.x, z.y)) { const bi = Wd.buildingAt(z.x, z.y); if (bi >= 0 && bi !== pb && (roofAlpha.get(bi) ?? 1) > 0.6) continue; ents.push(z); }
  for (const cc of G.companions) if (cc.hp > 0 && inV(cc.x, cc.y)) { const bi = Wd.buildingAt(cc.x, cc.y); if (bi >= 0 && bi !== pb && (roofAlpha.get(bi) ?? 1) > 0.6) continue; ents.push(cc); }
  if (G.trader && inV(G.trader.x, G.trader.y)) ents.push({ trader: true, x: G.trader.x, y: G.trader.y });
  if (!p.sleeping) ents.push(p);
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) drawEntity(c, e, t);
  // 지붕
  for (const b of Wd.buildings) {
    const x = b.x * TILE, y = b.y * TILE;
    if (x > camX + lw || y > camY + lh || x + b.w * TILE < camX || y + b.h * TILE < camY) continue;
    const target = b.id === pb ? 0 : 1;
    const a = roofAlpha.get(b.id) ?? 1, na = a + (target - a) * 0.2;
    roofAlpha.set(b.id, na);
    if (na > 0.02) drawRoof(c, b, na);
  }
  drawFxTop(c);
  // 머리 위 아이콘
  for (const z of G.zombies) if (z.iconT > 0 && z.state !== 'dead' && inV(z.x, z.y) && z.alpha > 0.4) icon2(c, Math.round(z.x), Math.round(z.y - 22 - (z.def.boss ? 10 : 0)), z.icon);
  for (const cc of G.companions) if (cc.state === 'trapped' && inV(cc.x, cc.y)) { if (Math.floor(t * 2) % 2) { c.fillStyle = '#5ab0ff'; c.font = 'bold 9px monospace'; c.fillText('SOS', cc.x - 8, cc.y - 18); } }
  if (p.sleeping) { const bed = Wd.props.find(q => q.type === 'bed'); c.fillStyle = '#e8f0ff'; c.font = 'bold 8px monospace'; c.fillText('z', bed.x * TILE + 14 + Math.sin(t * 2) * 2, bed.y * TILE - 2 - (t * 6 % 8)); c.fillText('Z', bed.x * TILE + 18, bed.y * TILE - 10 - (t * 5 % 8)); }
  drawNumbers(c);
  // 손전등 조준선 (총)
  c.restore();

  // 날씨
  if (G.weather === 'rain' || G.weather === 'storm') {
    c.strokeStyle = 'rgba(170,200,230,0.45)'; c.lineWidth = 1; c.beginPath();
    const n = G.weather === 'storm' ? 140 : 80;
    for (let k = 0; k < n; k++) { const x = ((k * 97 + t * 260) % (lw + 40)) - 20, y = ((k * 53 + t * 520 + k * k) % (lh + 20)) - 10; c.moveTo(x, y); c.lineTo(x - 3, y + 7); }
    c.stroke();
    if (G.weather === 'storm' && Math.sin(t * 0.7) > 0.995) { c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(0, 0, lw, lh); }
  }
  // 조명
  const L = darkness();
  if (L > 0.01) drawLighting(L, camX, camY, lw, lh, t);
  if (G.weather === 'fog') {
    const px0 = p.x - camX, py0 = p.y - camY;
    const g = c.createRadialGradient(px0, py0, 20, px0, py0, Math.max(lw, lh) * 0.55);
    g.addColorStop(0, 'rgba(200,210,220,0)'); g.addColorStop(1, `rgba(200,210,220,${0.75 - L * 0.4})`);
    c.fillStyle = g; c.fillRect(0, 0, lw, lh);
  }
  // 어둠 속 빛나는 눈
  if (L > 0.3) for (const z of G.zombies) {
    if (z.state === 'dead' || !inV(z.x, z.y) || z.alpha < 0.3) continue;
    const bi = Wd.buildingAt(z.x, z.y); if (bi >= 0 && bi !== pb) continue;
    const col = eyeGlowColor(z.type) || (z.state === 'chase' ? '#ff6a5a' : null); if (!col) continue;
    const ex = Math.round(z.x - camX), ey = Math.round(z.y - camY - (z.def.boss ? 8 : 4));
    c.fillStyle = col; c.globalAlpha = 0.9; c.fillRect(ex - 2, ey - 4, 1, 1); c.fillRect(ex + 1, ey - 4, 1, 1); c.globalAlpha = 1;
  }

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, lw * S, lh * S);
  drawHUD(W, H, S, dpr, t, inp);
}

function icon2(c, x, y, kind) {
  const col = kind === '!' ? '#ff4a3a' : '#ffd84a';
  c.fillStyle = '#1d1b26'; c.fillRect(x - 3, y - 1, 7, 9);
  c.fillStyle = '#ffffff'; c.fillRect(x - 2, y, 5, 7);
  c.fillStyle = col;
  if (kind === '!') { c.fillRect(x, y + 1, 1, 3); c.fillRect(x, y + 5, 1, 1); }
  else { c.fillRect(x - 1, y + 1, 3, 1); c.fillRect(x + 1, y + 2, 1, 1); c.fillRect(x, y + 3, 1, 1); c.fillRect(x, y + 5, 1, 1); }
}

function drawEntity(c, e, t) {
  let id, dir = 'down', frame = 0, flash = false, alpha = 1, mode = '';
  if (e === G.player) { id = 'player'; dir = e.dir; frame = e.frame; flash = e.flash > 0; if (e.invuln > 0 && Math.floor(t * 20) % 2) alpha = 0.6; }
  else if (e.trader) { id = 'trader'; }
  else if (e.def) {
    id = e.type; const f = e.face;
    dir = Math.abs(Math.cos(f)) > Math.abs(Math.sin(f)) ? (Math.cos(f) > 0 ? 'right' : 'left') : (Math.sin(f) > 0 ? 'down' : 'up');
    const moving = e.state !== 'sleep' && e.state !== 'lurk' && e.stun <= 0;
    frame = moving ? [1, 0, 2, 0][Math.floor(e.anim * (e.state === 'chase' ? 8 : 4)) % 4] : 0;
    flash = e.flash > 0; alpha = e.alpha;
    if (e.state === 'sleep') mode = 'lie';
  } else { id = e.id; dir = e.dir; frame = e.frame; flash = e.flash > 0; }
  const s = sprite(id, mode ? 'down' : dir, frame, flash ? 'flash' : mode);
  const x = Math.round(e.x - s.width / 2), y = Math.round(e.y - s.height + 4 + (mode ? 6 : 0));
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(e.x, e.y + 2, s.width * 0.32, 2.2, 0, 0, 7); c.fill();
  c.globalAlpha = alpha;
  if (e.def && e.stun > 0) { c.fillStyle = '#ffd84a'; for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.1; c.fillRect(e.x + Math.cos(a) * 8, y - 2 + Math.sin(a) * 2, 2, 2); } }
  if (e.def && e.windup > 0) { c.fillStyle = 'rgba(255,60,60,0.5)'; c.fillRect(x - 1, y - 1, s.width + 2, s.height + 2); }
  const held = e === G.player && e.inv[e.sel] && ITEMS[e.inv[e.sel].id];
  const gunBehind = held && held.type === 'gun' && Math.sin(e.aim) < -0.3;
  if (gunBehind) drawGun(c, e, held);
  c.drawImage(s, x, y);
  if (held && held.type === 'gun' && !gunBehind) drawGun(c, e, held);
  c.globalAlpha = 1;
  if (e.state === 'sleep') { c.fillStyle = '#e8f0ff'; c.font = 'bold 7px monospace'; c.fillText('z', e.x + 6, e.y - 12 - (t * 4 % 6)); }
  // 무기 표시 (플레이어)
  if (e === G.player) {
    const sl = e.inv[e.sel];
    if (sl && (ITEMS[sl.id].type === 'melee' || ITEMS[sl.id].type === 'gun')) {
      const ic = icon(sl.id); c.save(); c.translate(e.x + Math.cos(e.aim) * 7, e.y - 5 + Math.sin(e.aim) * 5); c.rotate(e.aim + (ITEMS[sl.id].type === 'melee' ? -0.6 : -0.3) + (Math.cos(e.aim) < 0 ? 0 : 0)); c.scale(0.7, Math.cos(e.aim) < 0 ? -0.7 : 0.7); c.drawImage(ic, -3, -6); c.restore();
    }
  }
  if (e.def && (e.state === 'chase' || e.state === 'shelter') && e.hp < e.maxHp && !e.def.boss) { c.fillStyle = '#16151c'; c.fillRect(e.x - 7, y - 4, 14, 3); c.fillStyle = '#e0503f'; c.fillRect(e.x - 6, y - 3, 12 * e.hp / e.maxHp, 1); }
  if (!e.def && e !== G.player && !e.trader && e.hp < e.maxHp) { c.fillStyle = '#16151c'; c.fillRect(e.x - 7, y - 4, 14, 3); c.fillStyle = '#7fd06a'; c.fillRect(e.x - 6, y - 3, 12 * e.hp / e.maxHp, 1); }
}

function drawLighting(L, camX, camY, lw, lh, t) {
  const p = G.player, d = dc;
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, lw, lh);
  const h = G.time / 300;
  d.fillStyle = L < 0.5 && !isNight() ? `rgba(40,16,40,${L})` : `rgba(8,12,34,${L})`;
  d.fillRect(0, 0, lw, lh);
  d.globalCompositeOperation = 'destination-out';
  const light = (x, y, R, a) => { const g = d.createRadialGradient(x - camX, y - camY, 0, x - camX, y - camY, R); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.beginPath(); d.arc(x - camX, y - camY, R, 0, 7); d.fill(); };
  light(p.x, p.y - 4, 34, 0.85);
  if (p.light && !p.sleeping) {
    d.save(); d.beginPath(); d.moveTo(p.x - camX, p.y - 4 - camY); d.arc(p.x - camX, p.y - 4 - camY, 150, p.aim - 0.42, p.aim + 0.42); d.closePath(); d.clip();
    const g = d.createRadialGradient(p.x - camX, p.y - camY, 0, p.x - camX, p.y - camY, 150); g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.7, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g; d.fillRect(0, 0, lw, lh); d.restore();
  }
  const sb = G.world.shelter;
  if (G.shelter.lv.generator) light((sb.x + sb.w / 2) * TILE, (sb.y + sb.h / 2) * TILE, 150, 0.8);
  else light((sb.x + sb.w / 2) * TILE, (sb.y + sb.h / 2) * TILE, 60, 0.45);
  for (const f of G.fires) light(f.x, f.y, f.r * 2.2, f.kind === 'fire' ? 0.9 : 0.4);
  for (const e of G.effects) if (e.kind === 'flash') light(e.x, e.y, e.r * 3, 0.9);
  if (G.drop) light(G.drop.tx * TILE + 8, G.drop.ty * TILE, 50 + Math.sin(t * 6) * 6, 0.8);
  if (G.trader) light(G.trader.x, G.trader.y, 40, 0.8);
  for (const c of G.companions) if (c.state === 'home' && c.hp > 0) light(c.x, c.y, 22, 0.4);
  lc.drawImage(dark, 0, 0);
  // 따뜻한 빛
  lc.globalCompositeOperation = 'lighter';
  const warm = (x, y, R, col) => { const g = lc.createRadialGradient(x - camX, y - camY, 0, x - camX, y - camY, R); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); lc.fillStyle = g; lc.beginPath(); lc.arc(x - camX, y - camY, R, 0, 7); lc.fill(); };
  for (const f of G.fires) if (f.kind === 'fire') warm(f.x, f.y, f.r * 1.8, 'rgba(255,150,60,0.25)');
  if (G.drop) warm(G.drop.tx * TILE + 8, G.drop.ty * TILE, 40, 'rgba(255,60,40,0.25)');
  if (G.shelter.lv.generator) warm((sb.x + sb.w / 2) * TILE, (sb.y + sb.h / 2) * TILE, 120, `rgba(255,200,120,${0.12 * L})`);
  lc.globalCompositeOperation = 'source-over';
  void h;
}

// ---------- HUD ----------
function bar(x, y, w, h, v, col, label, k) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, v)), h);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, v)), h * 0.3);
  if (v < 0.2 && Math.floor(performance.now() / 300) % 2) { ctx.strokeStyle = col; ctx.lineWidth = 2 * k; ctx.strokeRect(x - 1, y - 1, w + 2, h + 2); }
}
function text(s, x, y, size, col = '#fff', align = 'left', bold = false) {
  ctx.font = `${bold ? 'bold ' : ''}${Math.round(size)}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(s, x + size * 0.06, y + size * 0.08);
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}

export function isTouch() { return G.touch; }

function drawHUD(W, H, S, dpr, t, inp) {
  const p = G.player;
  const k = Math.max(0.7, Math.min(2.2, Math.min(W, H * 1.6) / 1100));
  const pad = 14 * k;
  // 피격·위험 효과
  if (G.hurtVignette > 0 || p.hp < 30) {
    const a = Math.max(G.hurtVignette || 0, p.hp < 30 ? 0.25 + Math.sin(t * 5) * 0.1 : 0);
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(200,0,0,0)'); g.addColorStop(1, `rgba(200,20,20,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (p.infection > 50) { ctx.fillStyle = `rgba(120,180,40,${(p.infection - 50) / 400})`; ctx.fillRect(0, 0, W, H); }
  if (p.sleeping) { ctx.fillStyle = 'rgba(5,8,20,0.55)'; ctx.fillRect(0, 0, W, H); text('잠자는 중... Zz', W / 2, H / 2, 34 * k, '#c8d8ff', 'center', true); text(`${clockText()}  ·  아무 키나 누르면 깨요`, W / 2, H / 2 + 40 * k, 18 * k, '#aab', 'center'); }

  // 왼쪽 위: 날짜·수치
  const pw = 300 * k, ph = (p.infection > 0 ? 188 : 166) * k;
  ctx.fillStyle = 'rgba(10,10,20,0.6)'; roundRect(ctx, pad, pad, pw, ph, 10 * k); ctx.fill();
  const dayStr = G.endless ? `DAY ${G.day}` : `DAY ${G.day}`;
  text(dayStr, pad + 16 * k, pad + 40 * k, 30 * k, '#fff', 'left', true);
  ctx.font = `bold ${Math.round(30 * k)}px ${FONT}`; const dw = ctx.measureText(dayStr).width;
  text(G.endless ? '무한' : `/ ${TOTAL_DAYS}`, pad + 22 * k + dw, pad + 40 * k, 15 * k, '#99a');
  text(`${isNight() ? '밤' : '낮'} ${clockText()}`, pad + pw - 14 * k, pad + 26 * k, 16 * k, isNight() ? '#9fb7ff' : '#ffe0a0', 'right', true);
  text(`${G.endless ? '무한 모드' : `${G.chapter}장 ${CHAPTERS[G.chapter].ko}`} · ${WEATHER[G.weather].ko}`, pad + pw - 14 * k, pad + 46 * k, 13 * k, '#aab', 'right');
  const bars = [['체력', '#e0503f', p.hp / p.maxHp], ['배고픔', '#e8a33a', p.food / 100], ['목마름', '#4aa3e0', p.water / 100], ['피로', '#9a6ad0', 1 - p.fatigue / 100]];
  if (p.infection > 0) bars.push(['감염', '#8fd04a', p.infection / 100]);
  bars.forEach(([n, col, v], i) => { const y = pad + 62 * k + i * 22 * k; text(n, pad + 16 * k, y + 12 * k, 13 * k, '#ddd'); bar(pad + 74 * k, y + 1 * k, pw - 92 * k, 12 * k, v, col, n, k); });

  // 오른쪽 위: 미니맵
  miniT -= 1 / 60; if (miniT <= 0 || !mini) { updateMini(!mini); miniT = 0.3; }
  const ms = 170 * k, mx = W - ms - pad, my = pad;
  ctx.fillStyle = 'rgba(10,10,20,0.7)'; roundRect(ctx, mx - 6 * k, my - 6 * k, ms + 12 * k, ms + 34 * k, 10 * k); ctx.fill();
  const range = 56, sc = ms / range;
  const ptx = p.x / TILE, pty = p.y / TILE;
  ctx.save(); ctx.beginPath(); ctx.rect(mx, my, ms, ms); ctx.clip();
  ctx.fillStyle = '#0d0d12'; ctx.fillRect(mx, my, ms, ms);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(mini, ptx - range / 2, pty - range / 2, range, range, mx, my, ms, ms);
  drawMapMarkers(ctx, mx - (ptx - range / 2) * sc, my - (pty - range / 2) * sc, sc, false);
  ctx.restore();
  const di = G.world.districtAt(p.x, p.y);
  text(di >= 0 ? DISTRICTS[di].ko : '도로', mx + ms / 2, my + ms + 21 * k, 14 * k, '#ccd', 'center', true);
  HUD.minimap = { x: mx, y: my, w: ms, h: ms };

  // 보스 체력
  if (G.boss && G.boss.state !== 'dead') {
    const bw = Math.min(W * 0.5, 600 * k), bx = W / 2 - bw / 2, by = pad + 10 * k;
    text(G.boss.type === 'giant' ? '거인' : '변이체', W / 2, by + 4 * k, 18 * k, '#ff9ad9', 'center', true);
    bar(bx, by + 12 * k, bw, 14 * k, G.boss.hp / G.boss.maxHp, '#c84a8a', '', k);
  }

  // 아래: 핫바
  const ss = 58 * k, gap = 8 * k, hbw = 6 * ss + 5 * gap, hx = W / 2 - hbw / 2, hy = H - ss - pad - (G.touch ? 4 * k : 0);
  HUD.slots = [];
  for (let i = 0; i < 6; i++) {
    const x = hx + i * (ss + gap), s = p.inv[i], sel = i === p.sel;
    ctx.fillStyle = sel ? 'rgba(255,216,74,0.3)' : 'rgba(10,10,20,0.65)'; roundRect(ctx, x, hy, ss, ss, 8 * k); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd84a' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2 * k; roundRect(ctx, x, hy, ss, ss, 8 * k); ctx.stroke();
    if (!G.touch) text(String(i + 1), x + 6 * k, hy + 15 * k, 11 * k, '#888');
    if (s) {
      ctx.imageSmoothingEnabled = false; const is = 39 * k; ctx.drawImage(icon(s.id), x + (ss - is) / 2, hy + 5 * k, is, is);
      const d = ITEMS[s.id];
      if (s.n > 1) text(String(s.n), x + ss - 6 * k, hy + ss - 6 * k, 13 * k, '#fff', 'right', true);
      if (d.dur) { ctx.fillStyle = '#333'; ctx.fillRect(x + 6 * k, hy + ss - 7 * k, ss - 12 * k, 3 * k); ctx.fillStyle = s.dur / d.dur > 0.3 ? '#7fd06a' : '#e0503f'; ctx.fillRect(x + 6 * k, hy + ss - 7 * k, (ss - 12 * k) * s.dur / d.dur, 3 * k); }
      if (d.type === 'gun') text(`${s.mag ?? 0}`, x + ss - 6 * k, hy + ss - 6 * k, 13 * k, (s.mag ?? 0) > 0 ? '#ffd84a' : '#ff6a5a', 'right', true);
    }
    HUD.slots.push({ x, y: hy, w: ss, h: ss, i });
  }
  const sl = p.inv[p.sel], sd = sl && ITEMS[sl.id];
  text(sl ? sd.ko : '맨손', W / 2, hy - 8 * k, 14 * k, '#dde', 'center', true);
  // 탄약 표시
  if (sd && sd.type === 'gun') {
    const ax = hx + hbw + 16 * k, ay = hy + ss / 2, mag = sl.mag ?? 0, res = countItem(sd.ammo);
    ctx.fillStyle = 'rgba(10,10,20,0.65)'; roundRect(ctx, ax, hy, 150 * k, ss, 8 * k); ctx.fill();
    text(String(mag), ax + 64 * k, ay + 12 * k, 34 * k, mag > 0 ? (mag <= sd.mag * 0.25 ? '#ffb04a' : '#fff') : '#ff6a5a', 'right', true);
    text(`/ ${res}`, ax + 70 * k, ay + 12 * k, 17 * k, res > 0 ? '#bbc' : '#ff6a5a', 'left', true);
    text(ITEMS[sd.ammo].ko, ax + 140 * k, hy + 16 * k, 11 * k, '#889', 'right');
    if (p.reload) { ctx.fillStyle = '#ffd84a'; ctx.fillRect(ax + 8 * k, hy + ss - 8 * k, (150 * k - 16 * k) * p.reload.t / p.reload.dur, 4 * k); text('재장전 중', ax + 8 * k, hy + 16 * k, 11 * k, '#ffd84a'); }
    else if (mag === 0) text(res > 0 ? (G.touch ? '재장전!' : 'R 재장전') : '탄약 없음', ax + 8 * k, hy + 16 * k, 11 * k, '#ff6a5a', 'left', true);
  }
  // 연속 처치
  if (G.combo >= 2) {
    const cs = (26 + 10 * (G.comboPop || 0)) * k, cx = W - pad - 20 * k, cy = H * 0.42;
    ctx.globalAlpha = Math.min(1, G.comboT * 1.5);
    text(`${G.combo} 연속 처치`, cx, cy, cs, G.combo >= 10 ? '#ff8a4a' : '#ffd84a', 'right', true);
    text(`총 ${G.stats.kills}마리`, cx, cy + 24 * k, 13 * k, '#ccd', 'right', true);
    ctx.globalAlpha = 1;
  }

  // 소음 게이지
  if (!G.touch) {
    const nx = pad, ny = H - 66 * k - pad;
    ctx.fillStyle = 'rgba(10,10,20,0.6)'; roundRect(ctx, nx, ny, 230 * k, 66 * k, 10 * k); ctx.fill();
    text('소음', nx + 14 * k, ny + 24 * k, 14 * k, '#ddd', 'left', true);
    text(p.crouch ? '웅크려 걷기' : p.run ? '달리는 중' : p.moving ? '걷는 중' : '가만히', nx + 60 * k, ny + 24 * k, 12 * k, '#aab');
    text(p.light ? '손전등 ON' : '손전등 OFF', nx + 216 * k, ny + 24 * k, 12 * k, p.light ? '#ffe680' : '#778', 'right');
    const lv = Math.min(8, Math.round((p.noiseLv || 0) / 14));
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i < lv ? (i < 3 ? '#7fd06a' : i < 6 ? '#e8a33a' : '#e0503f') : 'rgba(255,255,255,0.13)'; ctx.fillRect(nx + 14 * k + i * 25 * k, ny + 36 * k, 20 * k, 14 * k); }
  }

  // 상호작용 안내
  const it = !p.sleeping && G.mode === 'play' ? findInteract() : null;
  G.interact = it;
  const sx = (p.x - G.cam.x) * S, sy = (p.y - G.cam.y) * S;
  if (p.action) {
    const w = 90 * k, v = p.action.t / p.action.dur;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(sx - w / 2, sy - 40 * S / 3 - 30 * k, w, 10 * k);
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(sx - w / 2, sy - 40 * S / 3 - 30 * k, w * v, 10 * k);
    text(p.action.kind === 'search' ? '뒤지는 중...' : '수리 중...', sx, sy - 40 * S / 3 - 36 * k, 13 * k, '#fff', 'center');
  } else if (it) {
    const label = `${G.touch ? '[손]' : '[E]'} ${it.label}`;
    ctx.font = `bold ${Math.round(14 * k)}px ${FONT}`; const tw = ctx.measureText(label).width + 20 * k;
    ctx.fillStyle = 'rgba(10,10,20,0.75)'; roundRect(ctx, sx - tw / 2, sy - 22 * S - 4 * k, tw, 26 * k, 6 * k); ctx.fill();
    text(label, sx, sy - 22 * S + 14 * k, 14 * k, '#ffd84a', 'center', true);
  }

  // 토스트
  G.toasts.forEach((tt, i) => {
    const y = H * 0.2 + i * 30 * k; ctx.globalAlpha = Math.min(1, tt.t * 2);
    ctx.font = `bold ${Math.round(16 * k)}px ${FONT}`; const tw = Math.min(W - 40, ctx.measureText(tt.text).width + 28 * k);
    ctx.fillStyle = 'rgba(10,10,20,0.72)'; roundRect(ctx, W / 2 - tw / 2, y - 20 * k, tw, 28 * k, 8 * k); ctx.fill();
    text(tt.text, W / 2, y, 16 * k, tt.color, 'center', true); ctx.globalAlpha = 1;
  });

  // 장 배너
  if (G.banner && G.banner.t > 0) {
    const a = Math.min(1, G.banner.t, (7 - G.banner.t) * 2 + 0.2);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = 'rgba(5,5,12,0.7)'; ctx.fillRect(0, H * 0.36, W, 130 * k);
    if (G.banner.cp) text('✔ 체크포인트 저장됨', W / 2, H * 0.36 + 28 * k, 14 * k, '#7fd06a', 'center', true);
    text(G.banner.title, W / 2, H * 0.36 + 70 * k, 38 * k, '#fff', 'center', true);
    text(G.banner.sub, W / 2, H * 0.36 + 106 * k, 16 * k, '#ccd', 'center');
    ctx.globalAlpha = 1;
  }

  // 튜토리얼
  HUD.skip = null;
  if (G.tut >= 0 && G.tut < TUTORIAL.length && G.mode === 'play') {
    let msg = TUTORIAL[G.tut].text;
    if (G.touch) msg = msg.replace('WASD(모바일은 왼쪽 조이스틱)', '왼쪽 조이스틱').replace('E(모바일은 [손] 버튼)', '[손] 버튼').replace('E를', '[손]을').replace('클릭(모바일은 [공격])', '[공격] 버튼').replace('(Tab)', '([가방])');
    else msg = msg.replace('(모바일은 왼쪽 조이스틱)', '').replace('(모바일은 [손] 버튼)', '').replace('(모바일은 [공격])', '');
    const bw = Math.min(W - 40 * k, 640 * k), bx = W / 2 - bw / 2, by = hy - 110 * k;
    ctx.fillStyle = 'rgba(20,30,50,0.85)'; roundRect(ctx, bx, by, bw, 70 * k, 10 * k); ctx.fill();
    ctx.strokeStyle = '#5ab0ff'; ctx.lineWidth = 2 * k; roundRect(ctx, bx, by, bw, 70 * k, 10 * k); ctx.stroke();
    text(`튜토리얼 ${G.tut + 1}/${TUTORIAL.length}`, bx + 14 * k, by + 22 * k, 12 * k, '#9fd0ef', 'left', true);
    wrapHud(msg, bx + 14 * k, by + 46 * k, bw - 120 * k, 15 * k, 20 * k);
    const sw = 84 * k; HUD.skip = { x: bx + bw - sw - 10 * k, y: by + 10 * k, w: sw, h: 26 * k };
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; roundRect(ctx, HUD.skip.x, HUD.skip.y, HUD.skip.w, HUD.skip.h, 6 * k); ctx.fill();
    text('건너뛰기', HUD.skip.x + sw / 2, HUD.skip.y + 18 * k, 12 * k, '#ccd', 'center');
  }

  // 모바일 버튼
  HUD.buttons = [];
  const btn = (id, label, x, y, r, col = 'rgba(255,255,255,0.14)', on = false) => {
    ctx.fillStyle = on ? 'rgba(255,216,74,0.35)' : col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = on ? '#ffd84a' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2 * k; ctx.stroke();
    text(label, x, y + r * 0.18, r * 0.5, '#fff', 'center', true);
    HUD.buttons.push({ id, x, y, r });
  };
  const mk = Math.max(k, 1);
  if (G.touch && G.mode === 'play') {
    const bx = W - 110 * mk, by = H - 150 * mk;
    const gunHeld = sd && sd.type === 'gun';
    btn('use', gunHeld ? '사격' : '공격', bx, by, 54 * mk, 'rgba(224,80,63,0.35)');
    if (gunHeld) btn('reload', '장전', bx + 20 * mk, by + 88 * mk, 26 * mk, undefined, !!p.reload);
    btn('interact', '손', bx - 108 * mk, by + 40 * mk, 36 * mk, 'rgba(90,176,255,0.3)');
    btn('run', '달리기', bx - 12 * mk, by - 96 * mk, 32 * mk, undefined, inp.runToggle);
    btn('crouch', '웅크림', bx - 92 * mk, by - 56 * mk, 32 * mk, undefined, p.crouch);
    btn('light', '빛', bx + 56 * mk, by - 92 * mk, 26 * mk, undefined, p.light);
    const mb = pad + 170 * k + 34 * k;
    btn('map', '지도', W - 46 * mk, mb + 44 * mk, 28 * mk);
    btn('inv', '가방', W - 46 * mk, mb + 112 * mk, 28 * mk);
    btn('pause', 'II', W / 2, 34 * mk, 24 * mk);
    if (inp.joy) {
      const j = inp.joy;
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.arc(j.ox, j.oy, 70 * mk, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(j.ox + j.dx * 70 * mk, j.oy + j.dy * 70 * mk, 30 * mk, 0, 7); ctx.fill();
    } else { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.arc(150 * mk, H - 150 * mk, 70 * mk, 0, 7); ctx.fill(); text('이동', 150 * mk, H - 145 * mk, 16 * mk, 'rgba(255,255,255,0.4)', 'center'); }
  }
  // 조준점 (PC)
  const cvs = ctx.canvas, wantCursor = !G.touch && G.mode === 'play' ? 'none' : 'default';
  if (cvs.style.cursor !== wantCursor) cvs.style.cursor = wantCursor;
  if (!G.touch && G.mode === 'play' && inp.target) {
    const cx = (inp.target.x - G.cam.x) * S, cy = (inp.target.y - G.cam.y) * S;
    const gun = sd && sd.type === 'gun', gap = (gun ? 6 + sd.spread * 60 * (p.moving ? 1.3 : 1) : 4) * k, len = 8 * k;
    ctx.lineWidth = 3 * k; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    const cross = () => { ctx.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(cx + dx * gap, cy + dy * gap); ctx.lineTo(cx + dx * (gap + len), cy + dy * (gap + len)); } ctx.stroke(); };
    cross(); ctx.lineWidth = 1.5 * k; ctx.strokeStyle = p.reload ? '#ffd84a' : gun && (sl.mag ?? 0) === 0 ? '#ff6a5a' : '#ffffff'; cross();
    ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(cx - 1 * k, cy - 1 * k, 2 * k, 2 * k);
  }
  HUD.k = k;
}

// 플레이어 손에 든 총
function drawGun(c, e, d) {
  const len = d.id === 'pistol' ? 6 : d.id === 'smg' ? 8 : 10, a = e.aim, ca = Math.cos(a), sa = Math.sin(a);
  const hx = e.x + ca * 3, hy = e.y - 5 + sa * 2;
  const kick = e.atkCd > d.rate * 0.5 ? 1.5 : 0;
  c.lineCap = 'butt';
  c.strokeStyle = '#16151c'; c.lineWidth = 3.2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + ca * (len - kick), hy + sa * (len - kick)); c.stroke();
  c.strokeStyle = d.id === 'rifle' ? '#55623e' : d.id === 'shotgun' ? '#8a5a30' : '#5a5a64'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + ca * (len - kick), hy + sa * (len - kick)); c.stroke();
}

function wrapHud(s, x, y, maxW, size, lh) {
  ctx.font = `${Math.round(size)}px ${FONT}`;
  let line = '', yy = y;
  for (const ch of s) { if (ctx.measureText(line + ch).width > maxW && line) { text(line, x, yy, size, '#fff'); yy += lh; line = ch; } else line += ch; }
  if (line) text(line, x, yy, size, '#fff');
}

// 전체 지도 (M)
export function drawFullMap(c, W, H) {
  updateMini(true);
  const Wd = G.world, sc = Math.min((W - 80) / Wd.w, (H - 140) / Wd.h);
  const ox = W / 2 - Wd.w * sc / 2, oy = 90;
  c.fillStyle = 'rgba(5,5,12,0.92)'; c.fillRect(0, 0, W, H);
  c.imageSmoothingEnabled = false; c.drawImage(mini, ox, oy, Wd.w * sc, Wd.h * sc);
  for (const d of DISTRICTS) {
    const r = d.rect, locked = d.ch > G.chapter;
    if (locked) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(ox + r.x * sc, oy + r.y * sc, r.w * sc, r.h * sc); }
    c.font = `bold ${Math.round(sc * 4)}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = locked ? '#777' : '#fff';
    c.fillText(d.ko + (locked ? ` (${d.ch}장)` : ''), ox + (r.x + r.w / 2) * sc, oy + (r.y + 4) * sc);
  }
  drawMapMarkers(c, ox, oy, sc, true);
  c.textAlign = 'left';
  c.font = `bold ${Math.round(28)}px ${FONT}`; c.fillStyle = '#fff'; c.fillText('지도', 40, 50);
  c.font = `${16}px ${FONT}`; c.fillStyle = '#aab';
  c.fillText('흰색: 나  ·  주황: 은신처  ·  노랑: 보급품  ·  파랑: 구조 요청  ·  빨강: 쫓아오는 좀비  ·  노란 선: 잠긴 문', 140, 48);
  c.fillText('아무 곳이나 누르거나 M / Esc로 닫기', 40, H - 24);
}
