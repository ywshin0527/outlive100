// OUTLIVE 100 — 효과, 바닥 아이템, 투척물, 불·가스
import { G, rand, dist, makeNoise, toast, addItem } from './state.js';
import { ITEMS } from './data.js';
import { sfx } from './audio.js';
import { icon } from './gfx.js';
import { damageZombie } from './zombies.js';
import { hurtPlayer } from './player.js';

export function burst(x, y, col, n = 6, sp = 60) {
  for (let k = 0; k < n; k++) { const a = rand(0, Math.PI * 2), s = rand(sp * 0.3, sp); G.effects.push({ kind: 'part', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rand(0.25, 0.6), col }); }
}

export function spawnDrop(id, x, y, n) {
  const def = ITEMS[id];
  const amt = n ?? 1;
  G.drops.push({ id, n: amt, x, y, t: 0, dur: def.dur });
}

export function pickupDrops() {
  const p = G.player;
  for (let i = G.drops.length - 1; i >= 0; i--) {
    const d = G.drops[i];
    if (Math.hypot(d.x - p.x, d.y - p.y) < 14) {
      const left = addItem(d.id, d.n, { dur: d.dur });
      if (left < d.n) { sfx.pickup(); toast(`+ ${ITEMS[d.id].ko}${d.n - left > 1 ? ' ×' + (d.n - left) : ''}`, '#cfe8b0', 1.5); }
      if (left <= 0) G.drops.splice(i, 1); else { d.n = left; if (!d.fullWarn) { toast('가방이 가득 찼어요', '#ffb0a0', 1.5); d.fullWarn = true; } }
    }
  }
}

export function throwItem(id, tx, ty) {
  const p = G.player, a = Math.atan2(ty - p.y, tx - p.x);
  const d = Math.min(140, Math.hypot(tx - p.x, ty - p.y));
  G.projectiles.push({ kind: 'throw', id, x: p.x, y: p.y, sx: p.x, sy: p.y, ex: p.x + Math.cos(a) * d, ey: p.y + Math.sin(a) * d, t: 0, dur: 0.25 + d / 260 });
}

function landThrow(pr) {
  const x = pr.ex, y = pr.ey;
  if (pr.id === 'bottle') { sfx.glass(); makeNoise(x, y, ITEMS.bottle.noise, 'bottle'); burst(x, y, '#a0e0a0', 8, 50); G.effects.push({ kind: 'ring', x, y, r: 4, max: 60, t: 0.6, col: '255,255,255' }); }
  if (pr.id === 'molotov') { sfx.glass(); G.fires.push({ kind: 'fire', x, y, r: 26, t: 6 }); makeNoise(x, y, 120, 'fire'); }
  if (pr.id === 'grenade') {
    sfx.boom(); G.shake = 10; makeNoise(x, y, 400, 'gun'); burst(x, y, '#ffb04a', 20, 120);
    G.effects.push({ kind: 'flash', x, y, r: 60, t: 0.25 });
    for (const z of G.zombies) { const d = Math.hypot(z.x - x, z.y - y); if (d < 48) { const k = 1 - d / 48; damageZombie(z, 130 * k + 20, (z.x - x) / (d || 1) * 200 * k, (z.y - y) / (d || 1) * 200 * k, 'boom'); } }
    if (Math.hypot(G.player.x - x, G.player.y - y) < 40) hurtPlayer(25, { x, y });
  }
}

export function updateFx(dt) {
  for (const e of G.effects) {
    e.t -= dt;
    if (e.kind === 'part') { e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= 0.9; e.vy *= 0.9; }
    if (e.kind === 'num') e.y -= 20 * dt;
    if (e.kind === 'shell') { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 260 * dt; e.vx *= 0.96; }
    if (e.kind === 'ring') e.r += (e.max - e.r) * dt * 6;
  }
  G.effects = G.effects.filter(e => e.t > 0);
  for (const n of G.noises) { n.fresh = false; n.t -= dt; }
  G.noises = G.noises.filter(n => n.t > 0);
  for (const pr of G.projectiles) {
    pr.t += dt;
    if (pr.kind === 'throw') { if (pr.t >= pr.dur) { landThrow(pr); pr.done = true; } }
    if (pr.kind === 'spit') {
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (G.world.solidAt(pr.x, pr.y) || pr.t > 2.2) pr.done = true;
      if (Math.hypot(pr.x - G.player.x, pr.y - G.player.y) < 8) { hurtPlayer(12, pr); G.player.infection = Math.min(100, G.player.infection + 6); pr.done = true; }
    }
    if (pr.kind === 'tracer') { if (pr.t > 0.09) pr.done = true; }
  }
  G.projectiles = G.projectiles.filter(p => !p.done);
  for (const f of G.fires) {
    f.t -= dt;
    const p = G.player, d = Math.hypot(p.x - f.x, p.y - f.y);
    if (d < f.r && !p.sleeping) {
      if (f.kind === 'gas') { p.infection = Math.min(100, p.infection + 10 * dt); p.hp -= 2 * dt; }
      else { p.hp -= 8 * dt; }
    }
    if (Math.random() < dt * 12) G.effects.push({ kind: 'part', x: f.x + rand(-f.r, f.r) * 0.7, y: f.y + rand(-f.r, f.r) * 0.7, vx: 0, vy: -20, t: 0.5, col: f.kind === 'gas' ? '#b5d24a' : '#ff9a3a' });
  }
  G.fires = G.fires.filter(f => f.t > 0);
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  G.comboPop = Math.max(0, (G.comboPop || 0) - dt * 4);
  if (G.kick) { G.kick.x *= 0.7; G.kick.y *= 0.7; }
  for (const s of G.splats || []) s.t -= dt;
  if (G.splats) G.splats = G.splats.filter(s => s.t > 0);
  for (const c of G.corpses) c.t -= dt;
  G.corpses = G.corpses.filter(c => c.t > 0);
  G.traps = G.traps.filter(t => t.uses > 0);
}

export function drawFxGround(c, t) {
  for (const s of G.splats || []) { c.globalAlpha = Math.min(1, s.t / 5) * 0.75; c.fillStyle = s.col; c.fillRect(Math.round(s.x - s.r), Math.round(s.y - s.r * 0.6), Math.ceil(s.r * 2), Math.ceil(s.r * 1.2)); }
  c.globalAlpha = 1;
  for (const f of G.fires) {
    const a = Math.min(1, f.t);
    c.save(); c.globalAlpha = 0.45 * a;
    const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    g.addColorStop(0, f.kind === 'gas' ? '#c9e66a' : '#ffcf5a'); g.addColorStop(1, f.kind === 'gas' ? 'rgba(150,190,60,0)' : 'rgba(255,90,30,0)');
    c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); c.restore();
  }
  for (const tr of G.traps) { c.fillStyle = '#16151c'; c.fillRect(tr.x - 6, tr.y - 3, 12, 6); c.fillStyle = '#8a6440'; c.fillRect(tr.x - 5, tr.y - 2, 10, 4); c.fillStyle = '#c8ccd2'; for (let k = -4; k <= 4; k += 4) c.fillRect(tr.x + k, tr.y - 4, 1, 3); }
  for (const d of G.drops) {
    const bob = Math.sin(t * 4 + d.x) * 1;
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(d.x - 4, d.y + 4, 9, 2);
    c.drawImage(icon(d.id), Math.round(d.x - 6), Math.round(d.y - 7 + bob));
  }
}

export function drawFxTop(c) {
  for (const pr of G.projectiles) {
    if (pr.kind === 'throw') { const k = pr.t / pr.dur, x = pr.sx + (pr.ex - pr.sx) * k, y = pr.sy + (pr.ey - pr.sy) * k - Math.sin(k * Math.PI) * 18; c.drawImage(icon(pr.id), Math.round(x - 6), Math.round(y - 6)); }
    if (pr.kind === 'spit') { c.fillStyle = '#ff7ad9'; c.fillRect(pr.x - 2, pr.y - 2, 4, 4); c.fillStyle = '#ffd0f0'; c.fillRect(pr.x - 1, pr.y - 1, 2, 2); }
    if (pr.kind === 'tracer') {
      const k = 1 - pr.t / 0.09, mx = pr.x + (pr.ex - pr.x) * Math.min(1, pr.t / 0.03);
      const my = pr.y + (pr.ey - pr.y) * Math.min(1, pr.t / 0.03);
      c.strokeStyle = `rgba(255,210,120,${0.35 * k})`; c.lineWidth = 3; c.beginPath(); c.moveTo(mx, my); c.lineTo(pr.ex, pr.ey); c.stroke();
      c.strokeStyle = `rgba(255,250,220,${k})`; c.lineWidth = 1; c.beginPath(); c.moveTo(mx, my); c.lineTo(pr.ex, pr.ey); c.stroke();
    }
  }
  for (const e of G.effects) {
    if (e.kind === 'part') { c.fillStyle = e.col; c.fillRect(Math.round(e.x), Math.round(e.y), 2, 2); }
    if (e.kind === 'shell') { c.fillStyle = e.col; c.fillRect(Math.round(e.x), Math.round(e.y), 2, 1); }
    if (e.kind === 'ring') { c.strokeStyle = `rgba(${e.col},${Math.min(1, e.t) * 0.6})`; c.lineWidth = 1; c.beginPath(); c.arc(e.x, e.y, e.r, 0, 7); c.stroke(); }
    if (e.kind === 'chip') { c.fillStyle = '#a77d52'; c.fillRect(e.x + rand(-6, 6), e.y + rand(-6, 6), 2, 2); }
    if (e.kind === 'swing') { c.strokeStyle = `rgba(255,255,255,${e.t * 3})`; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, e.r, e.a - 0.9, e.a + 0.9); c.stroke(); }
    if (e.kind === 'flash') { c.fillStyle = `rgba(255,220,150,${e.t * 2})`; c.beginPath(); c.arc(e.x, e.y, e.r, 0, 7); c.fill(); }
  }
}

export function drawNumbers(c) {
  c.font = 'bold 8px monospace'; c.textAlign = 'center';
  for (const e of G.effects) if (e.kind === 'num') { c.fillStyle = '#16151c'; c.fillText(e.text, Math.round(e.x) + 1, Math.round(e.y) + 1); c.fillStyle = e.col; c.fillText(e.text, Math.round(e.x), Math.round(e.y)); }
  c.textAlign = 'left';
}
export { dist };
