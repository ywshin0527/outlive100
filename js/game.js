// OUTLIVE 100 — 게임 핵심: 플레이어, 좀비, 총알, 보스, 전투 구역, 하루 진행
import { VW, VH, GRAV, TOTAL_DAYS, DIFFICULTY, ZOMBIES, WEAPONS, WEAPON_ORDER, UPGRADES, PERKS } from './data.js';
import { makeLevel, GY, areaOf } from './level.js';
import { sfx } from './audio.js';

export const G = { mode: 'title', t: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- 저장 ----------
const SAVE = 'o100a_run', META = 'o100a_meta';
export function loadMeta() { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch (e) { return {}; } }
export function saveMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) { } }
export function hasSave() { try { return !!localStorage.getItem(SAVE); } catch (e) { return false; } }
function persist() { try { localStorage.setItem(SAVE, JSON.stringify({ run: G.run, cp: G.cp, dayStart: G.dayStart })); } catch (e) { } }
const snap = o => JSON.parse(JSON.stringify(o));

export function newRun(diffKey) {
  G.run = { diffKey, day: 1, coins: 0, weapons: ['pistol'], wpn: 'pistol', up: {}, perks: {}, lvl: 1, xp: 0, kills: 0, best: 0, time: 0, nades: 3, endless: false };
  G.cp = snap(G.run); G.dayStart = snap(G.run);
  persist();
}
export function loadRun() {
  try { const s = JSON.parse(localStorage.getItem(SAVE)); G.run = s.run; G.cp = s.cp; G.dayStart = s.dayStart; return true; } catch (e) { return false; }
}
export function clearRun() { try { localStorage.removeItem(SAVE); } catch (e) { } }

// ---------- 능력치 ----------
const P = k => G.run.perks[k] || 0, U = k => G.run.up[k] || 0;
export function stat() {
  return {
    dmg: (1 + 0.1 * U('dmg')) * (1 + 0.15 * P('power')),
    rate: 1 / (1 + 0.12 * P('rapid')),
    mag: 1 + 0.35 * P('mag'),
    reload: Math.pow(0.75, P('reload')),
    hpMax: 100 + 15 * U('hp') + 25 * P('heart'),
    speed: 118 * (1 + 0.1 * P('boots')),
    airJumps: 1 + P('jump'),
    nadeMax: 3 + U('nade') + P('nade'),
    dashCd: 0.75 * (1 - 0.12 * U('dash')),
    magnet: 48 * (1 + 0.4 * U('magnet')) * (1 + 0.9 * P('magnet')),
    crit: 0.06 + 0.08 * P('crit'),
  };
}
export function magSize(id) { return Math.round(WEAPONS[id].mag * stat().mag); }

// ---------- 하루 시작 ----------
export function startDay() {
  const run = G.run, diff = DIFFICULTY[run.diffKey];
  G.diff = diff;
  G.lv = makeLevel(run.day, diff, 1);
  const st = stat();
  G.p = { x: 40, y: GY, vx: 0, vy: 0, w: 10, h: 26, onGround: true, face: 1, aim: 0, hp: st.hpMax, hpMax: st.hpMax, inv: 0, jumps: 0, coyote: 0, jbuf: 0, dash: 0, dashCd: 0, dashDir: 1, kickCd: 0, kickT: 0, fireCd: 0, reload: 0, drop: 0, anim: 0, frame: 0, hurtT: 0, dead: false, recoil: 0 };
  G.mag = {}; for (const id of run.weapons) G.mag[id] = magSize(id);
  run.nades = Math.min(run.nades ?? 3, st.nadeMax);
  G.zs = []; G.bullets = []; G.eshots = []; G.pickups = []; G.parts = []; G.decals = []; G.nums = []; G.gas = []; G.nadesL = [];
  G.cam = { x: 0, y: 0 }; G.lock = null; G.arena = null; G.shake = 0; G.hitstop = 0; G.slow = 0; G.combo = 0; G.comboT = 0;
  G.banner = { t: 2.6, big: `DAY ${run.day}`, small: `${areaOf(run.day)}장 · ${G.lv.area.ko}${G.lv.boss ? ' — 보스' : ''}` };
  G.go = 0; G.dayT = 0; G.dayKills = 0; G.dayCoins = 0; G.clearT = 0;
  G.bossE = null; G.bossIntro = G.lv.boss ? 1.6 : 0;
  G.levelUps = 0;
  G.mode = 'play';
}

// ---------- 물리 ----------
function solidsNear(x0, x1) { return G.lv.solids.filter(s => s.x < x1 && s.x + s.w > x0); }
function moveBody(b, dt, opt = {}) {
  // 가로
  b.x += b.vx * dt;
  const half = b.w / 2;
  for (const s of solidsNear(b.x - half - 2, b.x + half + 2)) {
    if (b.y > s.y + 1 && b.y - b.h < s.y + s.h) {
      if (b.x < s.x + s.w / 2 && b.x + half > s.x) { b.x = s.x - half; b.hitWall = 1; if (b.vx > 0) b.vx = 0; }
      else if (b.x >= s.x + s.w / 2 && b.x - half < s.x + s.w) { b.x = s.x + s.w + half; b.hitWall = -1; if (b.vx < 0) b.vx = 0; }
    }
  }
  if (opt.lock) { b.x = clamp(b.x, opt.lock.x0 + half, opt.lock.x1 - half); }
  // 세로
  const oy = b.y;
  b.vy = Math.min(b.vy + GRAV * (b.grav ?? 1) * dt, 620);
  b.y += b.vy * dt;
  b.onGround = false;
  if (b.y >= GY) { b.y = GY; b.vy = 0; b.onGround = true; }
  for (const s of solidsNear(b.x - half + 1, b.x + half - 1)) {
    if (b.vy >= 0 && oy <= s.y + 0.5 && b.y >= s.y) { b.y = s.y; b.vy = 0; b.onGround = true; }
    else if (b.vy < 0 && b.y - b.h < s.y + s.h && oy - b.h >= s.y + s.h - 1) { b.y = s.y + s.h + b.h; b.vy = 0; }
  }
  if (!(b.drop > 0) && b.vy >= 0) for (const pl of G.lv.plats) {
    if (b.x + half > pl.x && b.x - half < pl.x + pl.w && oy <= pl.y + 0.5 && b.y >= pl.y) { b.y = pl.y; b.vy = 0; b.onGround = true; b.onPlat = pl; }
  }
}

// ---------- 플레이어 ----------
function curW() { return WEAPONS[G.run.wpn]; }
export function switchWeapon(dirOrId) {
  const run = G.run, list = WEAPON_ORDER.filter(id => run.weapons.includes(id));
  let id = typeof dirOrId === 'string' ? dirOrId : list[(list.indexOf(run.wpn) + dirOrId + list.length) % list.length];
  if (!run.weapons.includes(id) || id === run.wpn) return;
  run.wpn = id; G.p.reload = 0; G.p.fireCd = Math.max(G.p.fireCd, 0.12); sfx.cock();
}
export function startReload() {
  const p = G.p, id = G.run.wpn;
  if (p.reload > 0 || G.mag[id] >= magSize(id)) return;
  p.reload = WEAPONS[id].reload * stat().reload; p.reloadMax = p.reload; sfx.reload();
}

function updatePlayer(dt, inp) {
  const p = G.p, st = stat(), run = G.run;
  p.inv -= dt; p.dashCd -= dt; p.kickCd -= dt; p.kickT -= dt; p.fireCd -= dt; p.drop -= dt; p.hurtT -= dt; p.recoil *= 0.8;
  if (P('regen')) p.hp = Math.min(p.hpMax, p.hp + 0.6 * P('regen') * dt);
  // 조준
  p.aim = inp.aim; p.face = Math.cos(p.aim) >= 0 ? 1 : -1;
  const w = curW();
  // 대시
  if (inp.dash && p.dashCd <= 0) {
    p.dash = 0.17; p.dashCd = st.dashCd; p.dashDir = inp.mx ? Math.sign(inp.mx) : p.face; p.inv = Math.max(p.inv, 0.28); sfx.dash(); p.dashHit = new Set();
    for (let i = 0; i < 6; i++) G.parts.push({ x: p.x, y: p.y - rand(2, 20), vx: -p.dashDir * rand(20, 80), vy: rand(-10, 10), t: 0.3, col: '#e8e0d0', g: 0 });
  }
  if (p.dash > 0) {
    p.dash -= dt; p.vx = p.dashDir * 340; p.vy = 0;
    if (P('dashhit')) for (const z of G.zs) if (!z.dead && !p.dashHit.has(z) && Math.abs(z.x - p.x) < 14 && Math.abs((z.y - z.h / 2) - (p.y - 13)) < 20) { p.dashHit.add(z); hurtZ(z, 30 * P('dashhit') * st.dmg, p.dashDir * 120, -60, {}); }
    p.ghost = (p.ghost || 0) + dt; if (p.ghost > 0.03) { p.ghost = 0; G.parts.push({ ghost: true, x: p.x, y: p.y, face: p.face, frame: p.frame, t: 0.18 }); }
  } else {
    let sp = st.speed * (w.slow && inp.fire ? w.slow : 1);
    const target = inp.mx * sp, acc = p.onGround ? 1500 : 1000;
    p.vx += clamp(target - p.vx, -acc * dt, acc * dt);
  }
  // 점프
  if (inp.jumpPress) p.jbuf = 0.13; else p.jbuf -= dt;
  if (p.onGround) { p.coyote = 0.1; p.jumps = 0; } else p.coyote -= dt;
  if (inp.down && inp.jumpPress && p.onPlat && p.onGround) { p.drop = 0.25; p.jbuf = 0; }
  else if (p.jbuf > 0) {
    if (p.coyote > 0) { p.vy = -335; p.coyote = 0; p.jbuf = 0; sfx.jump(); }
    else if (p.jumps < st.airJumps) { p.vy = -300; p.jumps++; p.jbuf = 0; sfx.jump(); for (let i = 0; i < 6; i++) G.parts.push({ x: p.x + rand(-5, 5), y: p.y, vx: rand(-40, 40), vy: rand(10, 40), t: 0.25, col: '#f2efe6', g: 0 }); }
  }
  if (!inp.jumpHeld && p.vy < -120 && p.dash <= 0) p.vy *= 0.86;
  if (inp.downPress && p.onPlat && p.onGround) p.drop = 0.25;
  p.onPlat = null; p.hitWall = 0;
  if (p.dash > 0) p.grav = 0; else p.grav = 1;
  moveBody(p, dt, { lock: G.lock });
  // 애니메이션
  if (!p.onGround) p.frame = 5;
  else if (Math.abs(p.vx) > 20) { p.anim += dt * Math.abs(p.vx) / 11; p.frame = 1 + Math.floor(p.anim) % 4; }
  else p.frame = 0;
  // 재장전
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) { G.mag[run.wpn] = magSize(run.wpn); sfx.cock(); } }
  // 사격
  if (inp.fire && p.fireCd <= 0 && p.reload <= 0) {
    if (G.mag[run.wpn] > 0) fire();
    else startReload();
  }
  if (inp.reload) startReload();
  // 발차기
  if (inp.kick && p.kickCd <= 0) kick();
  // 수류탄
  if (inp.nade && run.nades > 0) { run.nades--; throwNade(p.x, p.y - 18, p.aim, 'p'); }
  // 줍기
  for (const pk of G.pickups) {
    const d = Math.hypot(pk.x - p.x, pk.y - (p.y - 12));
    if (d < st.magnet || pk.vac) { pk.vx += (p.x - pk.x) * 14 * dt; pk.vy += (p.y - 12 - pk.y) * 14 * dt; pk.mag = true; }
    if (d < 14) { pk.taken = true; collect(pk); }
  }
  G.pickups = G.pickups.filter(k => !k.taken);
}

function collect(pk) {
  const p = G.p, run = G.run;
  if (pk.kind === 'coin') { run.coins += pk.v; G.dayCoins += pk.v; sfx.coin(); }
  if (pk.kind === 'med') { p.hp = Math.min(p.hpMax, p.hp + 25); num(p.x, p.y - 30, '+25', '#7fe07a'); sfx.pickup(); }
  if (pk.kind === 'nade') { if (run.nades < stat().nadeMax) { run.nades++; num(p.x, p.y - 30, '수류탄 +1', '#ffd84a'); } else { run.coins += 5; } sfx.pickup(); }
}

function gunTip() {
  const p = G.p, w = curW(), ca = Math.cos(p.aim), sa = Math.sin(p.aim);
  const sx = p.x + p.face * 1, sy = p.y - 15;
  return { x: sx + ca * (w.len + 3), y: sy + sa * (w.len + 3), ca, sa };
}

function fire() {
  const p = G.p, run = G.run, w = curW(), st = stat();
  G.mag[run.wpn]--;
  p.fireCd = w.rate * st.rate;
  const tip = gunTip();
  const n = (w.pellets || 1) + P('multi');
  for (let i = 0; i < n; i++) {
    const spread = (w.pellets ? w.spread : w.spread + (n > 1 ? 0.07 * (i - (n - 1) / 2) : 0));
    const a = p.aim + (w.pellets ? rand(-spread, spread) : (n > 1 ? 0.06 * (i - (n - 1) / 2) : 0) + rand(-w.spread, w.spread));
    const sp = w.speed * (w.pellets ? rand(0.85, 1.1) : 1) * (w.flame ? rand(0.8, 1.2) : 1);
    const crit = Math.random() < st.crit;
    G.bullets.push({ x: tip.x, y: tip.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: w.dmg * st.dmg * (crit ? 2.5 : 1), crit, pierce: (w.pierce || 1) + P('pierce'), life: w.flame ? w.life : 0.9, flame: w.flame, boom: w.boom, knock: w.knock || 1, hit: new Set(), px: tip.x, py: tip.y });
  }
  // 반동·이펙트
  const kick = w.pellets ? 60 : w.boom ? 90 : w.flame ? 2 : 14;
  if (p.onGround) p.vx -= tip.ca * kick * 0.6; else p.vx -= tip.ca * kick;
  p.recoil = w.flame ? 0.5 : 2.5;
  G.shake = Math.max(G.shake, w.pellets ? 3.5 : w.boom ? 4 : w.flame ? 0.6 : 1.2);
  G.cam.kx = -tip.ca * (w.pellets ? 4 : 1.5); G.cam.ky = -tip.sa * (w.pellets ? 4 : 1.5);
  if (!w.flame) {
    G.parts.push({ flash: true, x: tip.x, y: tip.y, t: 0.05, r: w.pellets ? 9 : 6 });
    G.parts.push({ x: p.x, y: p.y - 15, vx: -p.face * rand(30, 70), vy: rand(-110, -60), t: 1.2, col: w.pellets ? '#c84a3a' : '#e8c050', g: 1, shell: true });
  }
  (w.pellets ? sfx.shotgun : w.boom ? sfx.rocket : w.flame ? sfx.flame : w.rate < 0.08 ? sfx.smg : sfx.gun)();
  if (G.mag[run.wpn] <= 0) startReload();
}

function kick() {
  const p = G.p, st = stat(), lv = P('kick');
  p.kickCd = 0.38; p.kickT = 0.16; sfx.kick();
  const reach = 26 + lv * 6, dmg = 22 * (1 + 0.6 * lv) * st.dmg;
  const hx = p.x + p.face * reach / 2;
  let hit = false;
  for (const z of G.zs) {
    if (z.dead) continue;
    if (Math.abs(z.x - hx) < reach / 2 + z.w / 2 && Math.abs((z.y - z.h / 2) - (p.y - 13)) < 18 + z.h / 2) {
      hurtZ(z, dmg, p.face * (z.boss ? 60 : 260), -120, { kick: true }); hit = true;
      if (!z.boss) z.stun = 0.5;
    }
  }
  // 침·수류탄 튕겨내기
  for (const e of G.eshots) if (Math.abs(e.x - hx) < reach && Math.abs(e.y - (p.y - 13)) < 22) { e.vx = p.face * Math.max(240, Math.abs(e.vx) * 1.4); e.vy = -60; e.reflected = true; hit = true; }
  for (let i = 0; i < 5; i++) G.parts.push({ x: hx, y: p.y - 12, vx: p.face * rand(40, 120), vy: rand(-60, 20), t: 0.2, col: '#f2efe6', g: 0 });
  if (hit) { G.hitstop = 0.06; G.shake = Math.max(G.shake, 3); }
}

function throwNade(x, y, a, owner) {
  let ang = a; if (owner === 'p') { const up = Math.min(Math.sin(a), -0.35); ang = Math.atan2(up, Math.cos(a)); }
  const sp = owner === 'p' ? 300 : 240;
  G.nadesL.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: owner === 'p' ? 1.0 : 1.3, owner, w: 4, h: 4, grav: 1 });
}

export function explode(x, y, r, dmg, owner) {
  sfx.boom(); G.shake = Math.max(G.shake, 7); G.hitstop = Math.max(G.hitstop, 0.04);
  G.parts.push({ boom: true, x, y, t: 0.35, r });
  for (let i = 0; i < 26; i++) { const a = rand(0, 6.3), s = rand(60, 260); G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, t: rand(0.3, 0.7), col: ['#ffd84a', '#ff8a3a', '#e04a3a', '#5a5a5a'][randi(0, 3)], g: 0.6, big: true }); }
  G.decals.push({ x, y: GY, w: r * 1.1, col: 'rgba(20,18,20,0.5)', t: 30 });
  if (owner !== 'e') for (const z of G.zs) { if (z.dead) continue; const d = Math.hypot(z.x - x, z.y - z.h / 2 - y); if (d < r + z.w / 2) { const k = 1 - d / (r + z.w); hurtZ(z, dmg * (0.4 + 0.6 * k), Math.sign(z.x - x || 1) * 220 * k, -200 * k, { boom: true }); } }
  if (owner !== 'p') { const p = G.p, d = Math.hypot(p.x - x, p.y - 13 - y); if (d < r) hurtP(dmg * 0.35 * (1 - d / r / 2), x); }
}

export function hurtP(dmg, fromX) {
  const p = G.p;
  if (p.inv > 0 || p.dead) return;
  dmg *= G.diff.dmg;
  p.hp -= dmg; p.inv = 0.7; p.hurtT = 0.25; G.shake = Math.max(G.shake, 5); G.hitstop = 0.05; sfx.hurt();
  p.vx = Math.sign(p.x - fromX || 1) * 180; p.vy = -170;
  G.combo = 0;
  if (P('thorns')) for (const z of G.zs) if (!z.dead && Math.abs(z.x - p.x) < 40) hurtZ(z, 25 * P('thorns'), Math.sign(z.x - p.x) * 200, -80, {});
  for (let i = 0; i < 8; i++) G.parts.push({ x: p.x, y: p.y - 14, vx: rand(-90, 90), vy: rand(-120, 0), t: 0.4, col: '#c8303a', g: 1 });
  if (p.hp <= 0) { p.hp = 0; p.dead = true; G.slow = 1.2; G.deadT = 1.6; }
}

// ---------- 좀비 ----------
export function spawnZ(type, x, y = GY, opt = {}) {
  const d = ZOMBIES[type], diff = G.diff, day = G.run.day;
  const sc = opt.scale || 1, scaleHp = (1 + Math.min(day, 100) * 0.022) * (day > 100 ? 1 + (day - 100) * 0.03 : 1);
  const z = {
    type, d, x, y, vx: 0, vy: 0, w: (type === 'fat' ? 16 : 11) * sc, h: (d.low ? 9 : type === 'fat' ? 26 : 26) * sc, sc,
    hp: d.hp * diff.hp * scaleHp, face: -1, onGround: false, anim: rand(0, 4), frame: 1, atk: 0, atkCd: rand(0.3, 1), flash: 0, stun: 0, burn: 0, t: rand(0, 5),
    spCd: rand(1.5, 3), alpha: d.blink ? 0.45 : 1, hidden: d.ambush, arena: opt.arena || false, speedMul: rand(0.9, 1.15),
  };
  if (opt.boss) Object.assign(z, opt.boss);
  z.maxHp = z.hp;
  G.zs.push(z);
  return z;
}

export function hurtZ(z, dmg, kx, ky, o = {}) {
  if (z.dead) return;
  // 경찰 방패: 앞에서 오는 총알은 막힘
  if (z.d.shield && o.bullet && !o.boom && !o.flame && Math.sign(o.vx) === -z.face && Math.abs(o.vy) < Math.abs(o.vx) * 0.9) {
    sfx.block(); G.parts.push({ x: z.x + z.face * 6, y: o.y, vx: -Math.sign(o.vx) * 60, vy: rand(-60, 0), t: 0.15, col: '#ffe9a0', g: 0 }); num(z.x, z.y - z.h - 6, '막힘', '#aab'); return 'block';
  }
  z.hp -= dmg; z.flash = 0.08;
  const heavy = z.boss ? 0.08 : z.d.heavy ? 0.3 : 1;
  z.vx += kx * heavy; if (ky && z.onGround && !z.boss) z.vy += ky * heavy;
  if (z.hidden) { z.hidden = false; }
  num(z.x + rand(-4, 4), z.y - z.h - 4, String(Math.round(dmg)), o.crit ? '#ffd84a' : '#ffffff', o.crit);
  if (!o.flame) sfx.zhit();
  const col = z.type === 'plague' ? '#9ab83a' : z.type === 'fog' ? '#c4d6de' : '#8a2a2a';
  for (let i = 0; i < (o.flame ? 1 : 4); i++) G.parts.push({ x: z.x, y: z.y - z.h * 0.6, vx: Math.sign(kx || 1) * rand(20, 120), vy: rand(-110, 10), t: rand(0.3, 0.6), col, g: 1, blood: true });
  if (z.hp <= 0) killZ(z, o);
}

function killZ(z, o) {
  z.dead = true;
  const run = G.run, p = G.p;
  run.kills++; G.dayKills++;
  G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 2.6; G.comboPop = 1; run.best = Math.max(run.best || 0, G.combo);
  if (P('vamp')) p.hp = Math.min(p.hpMax, p.hp + P('vamp'));
  // 시체가 날아감
  G.parts.push({ corpse: true, type: z.type, x: z.x, y: z.y, vx: z.vx * 0.6 + (o.kick ? Math.sign(z.vx) * 80 : 0), vy: -rand(80, 160), t: 1.2, face: z.face, sc: z.sc, rot: 0, g: 1 });
  const col = z.type === 'plague' ? '#9ab83a' : '#7a2424';
  for (let i = 0; i < 12; i++) G.parts.push({ x: z.x, y: z.y - z.h / 2, vx: rand(-140, 140), vy: rand(-200, -20), t: rand(0.4, 0.8), col, g: 1, blood: true });
  G.decals.push({ x: z.x + rand(-6, 6), y: GY, w: rand(8, 16), col, t: 25 });
  if (z.d.gas) G.gas.push({ x: z.x, y: z.y - 10, r: 30, t: 3 });
  if (P('boom') && Math.random() < 0.12 * P('boom') && !o.boom) explode(z.x, z.y - 10, 34, 40, 'p');
  // 보상
  const coins = Math.max(1, Math.round(z.d.coin * G.diff.coin * (z.boss ? 60 : 1)));
  for (let i = 0; i < Math.min(coins, 12); i++) drop('coin', z.x, z.y - 10, Math.ceil(coins / Math.min(coins, 12)));
  if (Math.random() < (z.boss ? 1 : 0.035)) drop('med', z.x, z.y - 10);
  if (Math.random() < (z.type === 'soldier' ? 0.4 : z.boss ? 1 : 0.03)) drop('nade', z.x, z.y - 10);
  gainXp(z.boss ? 60 : z.d.xp);
  if (z.boss) bossDown(z);
  if (z.type === 'leader') for (const o2 of G.zs) if (!o2.dead && Math.abs(o2.x - z.x) < 160) { o2.stun = 1.2; }
}

function drop(kind, x, y, v = 1) { G.pickups.push({ kind, x, y, vx: rand(-80, 80), vy: rand(-200, -100), v, t: 0, w: 4, h: 4 }); }
function num(x, y, text, col, big) { G.nums.push({ x, y, text, col, t: 0.7, big }); }

export function gainXp(n) {
  const run = G.run;
  run.xp += n;
  while (run.xp >= xpNeed()) { run.xp -= xpNeed(); run.lvl++; G.levelUps++; sfx.level(); }
}
export function xpNeed() { return 12 + G.run.lvl * 9; }
export function perkChoices() {
  const keys = Object.keys(PERKS).filter(k => P(k) < PERKS[k].max);
  for (let i = keys.length - 1; i > 0; i--) { const j = randi(0, i); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  return keys.slice(0, 3);
}
export function takePerk(k) {
  G.run.perks[k] = P(k) + 1;
  const st = stat(), p = G.p;
  p.hpMax = st.hpMax;
  if (k === 'heart') p.hp = p.hpMax;
  if (k === 'nade') G.run.nades = st.nadeMax;
  if (k === 'mag') for (const id of G.run.weapons) G.mag[id] = magSize(id);
}

function updateZ(z, dt) {
  const p = G.p;
  z.t += dt; z.flash -= dt; z.atkCd -= dt; z.spCd -= dt; z.drop -= dt;
  if (z.burn > 0) { z.burn -= dt; z.burnT = (z.burnT || 0) - dt; if (z.burnT <= 0) { z.burnT = 0.25; hurtZ(z, 3 * stat().dmg, 0, 0, { flame: true }); if (Math.random() < 0.6) G.parts.push({ x: z.x + rand(-4, 4), y: z.y - rand(4, z.h), vx: 0, vy: -40, t: 0.4, col: '#ff9a3a', g: 0 }); } if (z.dead) return; }
  if (z.boss) return updateBoss(z, dt);
  const dx = p.x - z.x, adx = Math.abs(dx);
  // 대장 버프
  let buff = 1;
  for (const l of G.leaders || []) if (l !== z && !l.dead && Math.abs(l.x - z.x) < 120) buff = 1.35;
  if (z.hidden) { z.alpha = 0.18; if (adx < 80 && Math.abs(p.y - z.y) < 60) { z.hidden = false; z.vy = -260; z.vx = Math.sign(dx) * 200; } moveBody(z, dt); return; }
  if (z.d.blink) { z.alpha = 0.45 + 0.1 * Math.sin(z.t * 6); if (z.spCd <= 0 && adx > 70) { z.spCd = rand(3, 5); for (let i = 0; i < 8; i++) G.parts.push({ x: z.x, y: z.y - rand(0, 24), vx: rand(-40, 40), vy: rand(-40, 0), t: 0.3, col: '#c4d6de', g: 0 }); z.x = p.x - Math.sign(dx) * rand(50, 70); z.y = Math.min(z.y, GY); } }
  if (z.stun > 0) { z.stun -= dt; z.vx *= 0.85; moveBody(z, dt); z.frame = 0; return; }
  const aggro = z.arena || adx < 280;
  let want = 0;
  if (aggro) {
    z.face = Math.sign(dx) || z.face;
    if (z.d.scream || z.d.spit) {
      // 거리를 두는 좀비
      const keep = z.d.scream ? 150 : 120;
      want = adx > keep + 20 ? z.face : adx < keep - 30 ? -z.face : 0;
      if (z.spCd <= 0 && adx < 300) {
        z.spCd = z.d.scream ? 6 : rand(2.2, 3);
        if (z.d.scream) { sfx.scream(); G.parts.push({ ring: true, x: z.x, y: z.y - 20, t: 0.6, r: 10 }); if (G.zs.length < 30) for (let i = 0; i < 2; i++) spawnZ('wanderer', G.cam.x + (i ? -20 : VW + 20), GY, { arena: true }); }
        else { const vx = Math.sign(dx) * clamp(adx * 1.1, 120, 260); G.eshots.push({ x: z.x + z.face * 6, y: z.y - 20, vx, vy: -160 - Math.abs(p.y - z.y) * 0.8, dmg: 9 * z.d.dmg / 8, kind: 'spit', t: 3 }); sfx.glass(); }
      }
    } else want = adx > 8 ? z.face : 0;
  } else { // 어슬렁
    if (z.spCd <= 0) { z.spCd = rand(1.5, 3.5); z.wander = randi(-1, 1); }
    want = z.wander || 0; if (want) z.face = want;
  }
  const sp = z.d.sp * z.speedMul * buff * (aggro ? 1 : 0.4);
  if (z.atk > 0) want = 0;
  z.vx += clamp(want * sp - z.vx, -600 * dt, 600 * dt);
  // 막히면 점프
  z.hitWall = 0;
  moveBody(z, dt);
  if (z.onGround && z.hitWall && want) z.vy = -290;
  if (z.d.jumper && z.onGround && aggro && p.y < z.y - 40 && adx < 110 && Math.random() < dt * 3) z.vy = -380;
  // 공격
  if (z.d.dmg > 0 && !z.d.spit && !z.d.scream) {
    const inRange = adx < 12 + z.w / 2 && Math.abs((p.y - 13) - (z.y - z.h / 2)) < 20 + z.h / 2;
    if (z.atk > 0) { z.atk -= dt; if (z.atk <= 0) { if (inRange) hurtP(z.d.dmg * buff, z.x); z.atkCd = 0.9; z.vx = z.face * 90; } }
    else if (inRange && z.atkCd <= 0) z.atk = 0.32;
  }
  // 애니메이션
  if (!z.onGround) z.frame = 5; else if (Math.abs(z.vx) > 6) { z.anim += dt * Math.abs(z.vx) / 9; z.frame = 1 + Math.floor(z.anim) % 4; } else z.frame = 0;
  if (z.y > VH + 50) z.dead = true;
}

// ---------- 보스 ----------
function bossDown(z) {
  G.slow = 1.4; G.shake = 12; sfx.boom();
  G.banner = { t: 2.4, big: `${z.name} 처치!`, small: '' };
  for (const o of G.zs) if (!o.dead && o !== z) { o.dead = true; G.parts.push({ corpse: true, type: o.type, x: o.x, y: o.y, vx: rand(-60, 60), vy: -120, t: 1, face: o.face, sc: o.sc, rot: 0, g: 1 }); }
  G.arena && (G.arena.bossDead = true);
  setTimeout(() => { for (const k of G.pickups) k.vac = k.mag = true; }, 900);
}

function spawnBoss() {
  const b = G.lv.boss, day = G.run.day;
  const base = b.id === 'giant' || b.id === 'mutant' ? 'wanderer' : b.id;
  const z = spawnZ(base, G.lv.L - 120, 0, { arena: true, scale: b.scale });
  z.type = b.id; z.boss = true; z.name = b.ko; z.pats = b.pats; z.d = { ...ZOMBIES[base], dmg: 22 + day * 0.15 };
  z.hp = z.maxHp = b.hp * G.diff.hp * (day > 100 ? 1 + (day - 100) * 0.04 : 1);
  z.w = 12 * b.scale; z.h = (b.id === 'crawler' ? 9 : 26) * b.scale;
  z.patCd = 2; z.state = 'walk'; z.y = -20;
  G.bossE = z;
  G.banner = { t: 2.4, big: b.ko, small: `DAY ${day} 보스` };
  sfx.scream(); G.shake = 8;
}

function updateBoss(z, dt) {
  const p = G.p, dx = p.x - z.x, adx = Math.abs(dx), phase = z.hp < z.maxHp * 0.5 ? 2 : 1, speed = phase === 2 ? 1.35 : 1;
  z.patCd -= dt * speed;
  if (z.stun > 0) { z.stun -= dt; z.vx *= 0.9; moveBody(z, dt); z.frame = 0; return; }
  const contact = () => adx < z.w / 2 + 6 && Math.abs((p.y - 13) - (z.y - z.h / 2)) < z.h / 2 + 10;
  switch (z.state) {
    case 'walk': {
      z.face = Math.sign(dx) || z.face;
      z.vx += clamp(z.face * 40 * speed - z.vx, -400 * dt, 400 * dt);
      if (contact() && z.atkCd <= 0) { hurtP(z.d.dmg, z.x); z.atkCd = 1; }
      if (z.patCd <= 0 && z.onGround) { z.state = z.pats[randi(0, z.pats.length - 1)]; z.st = 0; z.vx = 0; }
      break;
    }
    case 'charge': case 'dash': {
      z.st += dt;
      if (z.st < 0.55) { z.tele = 1; z.vx = 0; z.face = Math.sign(dx) || z.face; }
      else { z.tele = 0; z.vx = z.face * (z.state === 'dash' ? 340 : 280) * speed; if (contact()) hurtP(z.d.dmg * 1.2, z.x); G.parts.push({ x: z.x - z.face * z.w / 2, y: z.y - rand(0, 10), vx: -z.face * 60, vy: -20, t: 0.3, col: '#c8b8a0', g: 0 }); }
      if (z.st > 0.6 && z.hitWall) { G.shake = 9; sfx.boom(); if (z.state === 'charge') { z.stun = 1.6; num(z.x, z.y - z.h - 8, '기절!', '#ffd84a', true); } z.state = 'walk'; z.patCd = 1.6; z.vx = -z.face * 80; }
      if (z.st > 2.4) { z.state = 'walk'; z.patCd = 1.4; }
      break;
    }
    case 'slam': {
      z.st += dt;
      if (z.st < 0.05) { z.vy = -420; z.vx = clamp(dx, -120, 120); }
      if (z.st > 0.3 && z.onGround) {
        G.shake = 10; sfx.boom();
        for (const s of [-1, 1]) G.eshots.push({ x: z.x, y: GY - 6, vx: s * 230, vy: 0, dmg: z.d.dmg * 0.8, kind: 'wave', t: 1.8, nograv: true });
        for (let i = 0; i < 16; i++) G.parts.push({ x: z.x + rand(-20, 20), y: GY, vx: rand(-150, 150), vy: rand(-180, -40), t: 0.5, col: '#8a7a6a', g: 1 });
        z.state = 'walk'; z.patCd = 1.8;
      }
      break;
    }
    case 'leap': {
      z.st += dt;
      if (z.st < 0.05) { z.vy = -460; z.vx = clamp(dx * 1.3, -260, 260); }
      if (z.st > 0.3 && z.onGround) { G.shake = 8; sfx.boom(); if (adx < 40) hurtP(z.d.dmg, z.x); z.state = 'walk'; z.patCd = 1.6; z.vx = 0; }
      break;
    }
    case 'spit': {
      z.st += dt; z.face = Math.sign(dx) || z.face;
      if (z.st > 0.4 && !z.done1) { z.done1 = true; const n = phase === 2 ? 7 : 5; for (let i = 0; i < n; i++) G.eshots.push({ x: z.x + z.face * z.w / 2, y: z.y - z.h * 0.7, vx: z.face * rand(110, 280), vy: rand(-320, -120), dmg: 10, kind: 'spit', t: 3 }); sfx.glass(); }
      if (z.st > 1) { z.done1 = false; z.state = 'walk'; z.patCd = 1.5; }
      break;
    }
    case 'summon': case 'scream': {
      z.st += dt;
      if (!z.done1) {
        z.done1 = true; sfx.scream(); G.parts.push({ ring: true, x: z.x, y: z.y - z.h / 2, t: 0.8, r: 14 });
        const ch = areaOf(G.run.day), n = (phase === 2 ? 5 : 3) + Math.floor(ch / 3);
        const types = Object.keys(ZOMBIES).filter(k => ZOMBIES[k].from <= ch && ZOMBIES[k].w > 0 && !ZOMBIES[k].scream);
        for (let i = 0; i < n; i++) spawnZ(types[randi(0, types.length - 1)], i % 2 ? -10 : G.lv.L + 10, GY, { arena: true });
        if (z.state === 'scream' && adx < 140) { p.vx = Math.sign(dx || 1) * 260; p.vy = -150; }
      }
      if (z.st > 1.1) { z.done1 = false; z.state = 'walk'; z.patCd = 2.2; }
      break;
    }
    case 'gas': {
      z.st += dt;
      if (!z.done1) { z.done1 = true; for (let i = 0; i < 3; i++) G.gas.push({ x: p.x + rand(-80, 80), y: GY - 12, r: 28, t: 4, enemy: true }); }
      if (z.st > 0.8) { z.done1 = false; z.state = 'walk'; z.patCd = 1.6; }
      break;
    }
    case 'grenade': {
      z.st += dt;
      if (!z.done1) { z.done1 = true; for (let i = 0; i < 3; i++) { const a = Math.atan2(-1, Math.sign(dx)) + (i - 1) * 0.25 + rand(-0.1, 0.1); const nd = { x: z.x, y: z.y - z.h, vx: Math.cos(a) * rand(160, 260) * (Math.sign(dx) || 1) * (Math.cos(a) < 0 ? -1 : 1), vy: -rand(220, 300), t: 1.4, owner: 'e', w: 4, h: 4, grav: 1 }; G.nadesL.push(nd); } }
      if (z.st > 1) { z.done1 = false; z.state = 'walk'; z.patCd = 1.6; }
      break;
    }
  }
  z.hitWall = 0;
  moveBody(z, dt);
  if (!z.onGround) z.frame = 5; else if (Math.abs(z.vx) > 6) { z.anim += dt * Math.abs(z.vx) / 14; z.frame = 1 + Math.floor(z.anim) % 4; } else z.frame = 0;
}

// ---------- 투사체·효과 ----------
function updateShots(dt) {
  const lv = G.lv;
  for (const b of G.bullets) {
    b.px = b.x; b.py = b.y;
    if (b.flame) { b.vx *= 0.96; b.vy = b.vy * 0.96 - 30 * dt; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.y >= GY) { b.dead = true; }
    for (const s of solidsNear(b.x - 2, b.x + 2)) if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h) b.dead = true;
    if (b.dead && !b.flame) { for (let i = 0; i < 3; i++) G.parts.push({ x: b.x, y: Math.min(b.y, GY - 1), vx: -b.vx * rand(0.05, 0.2) + rand(-40, 40), vy: rand(-80, -10), t: 0.2, col: '#ffe9a0', g: 1 }); if (b.boom) explode(b.x, b.y, b.boom, b.dmg * 0.8, 'p'); continue; }
    for (const z of G.zs) {
      if (z.dead || b.hit.has(z)) continue;
      if (Math.abs(b.x - z.x) < z.w / 2 + 2 && b.y > z.y - z.h - 2 && b.y < z.y + 1) {
        b.hit.add(z);
        if (b.boom) { explode(b.x, b.y, b.boom, b.dmg, 'p'); b.dead = true; break; }
        const r = hurtZ(z, b.dmg, Math.sign(b.vx) * 55 * b.knock, -10 * b.knock, { bullet: true, vx: b.vx, vy: b.vy, y: b.y, crit: b.crit, flame: b.flame });
        if (b.flame) z.burn = 2;
        if (r === 'block') { b.dead = true; break; }
        if (--b.pierce <= 0) { b.dead = true; break; }
      }
    }
    if (b.life <= 0) b.dead = true;
  }
  G.bullets = G.bullets.filter(b => !b.dead);
  // 적 투사체
  const p = G.p;
  for (const e of G.eshots) {
    e.t -= dt;
    if (!e.nograv) e.vy += GRAV * 0.6 * dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.kind === 'wave') { if (Math.random() < 0.6) G.parts.push({ x: e.x, y: GY - rand(0, 8), vx: 0, vy: -rand(20, 80), t: 0.3, col: '#a8987a', g: 1 }); }
    if (e.y >= GY && e.kind !== 'wave') { e.dead = true; for (let i = 0; i < 4; i++) G.parts.push({ x: e.x, y: GY - 1, vx: rand(-50, 50), vy: rand(-60, -10), t: 0.3, col: '#7ad0e0', g: 1 }); }
    if (e.reflected) { for (const z of G.zs) if (!z.dead && Math.abs(e.x - z.x) < z.w / 2 + 3 && e.y > z.y - z.h && e.y < z.y) { hurtZ(z, 40 * stat().dmg, Math.sign(e.vx) * 120, -60, {}); e.dead = true; break; } }
    else if (Math.abs(e.x - p.x) < 7 && e.y > p.y - 26 && e.y < p.y + 2 && !(e.kind === 'wave' && !p.onGround)) { hurtP(e.dmg, e.x - e.vx); e.dead = true; }
    if (e.t <= 0 || e.x < -50 || e.x > G.lv.L + 50) e.dead = true;
  }
  G.eshots = G.eshots.filter(e => !e.dead);
  // 수류탄
  for (const n of G.nadesL) {
    n.t -= dt;
    const ovy = n.vy; moveBody(n, dt);
    if (n.onGround) { n.vx *= 0.7; if (Math.abs(ovy) > 80) n.vy = -ovy * 0.35; }
    if (n.hitWall) n.vx = -n.vx * 0.5;
    if (n.owner === 'p') for (const z of G.zs) if (!z.dead && Math.abs(n.x - z.x) < z.w / 2 + 3 && n.y > z.y - z.h && n.y < z.y + 2) n.t = 0;
    if (n.t <= 0) { explode(n.x, n.y - 4, n.owner === 'p' ? 56 : 44, n.owner === 'p' ? 140 * stat().dmg : 26, n.owner); n.dead = true; }
  }
  G.nadesL = G.nadesL.filter(n => !n.dead);
  // 가스
  for (const g of G.gas) { g.t -= dt; if (Math.abs(p.x - g.x) < g.r && Math.abs(p.y - 13 - g.y) < g.r) { if (p.inv <= 0) { p.hp -= 9 * G.diff.dmg * dt; if (p.hp <= 0 && !p.dead) { p.hp = 0; p.dead = true; G.slow = 1.2; G.deadT = 1.6; } } } }
  G.gas = G.gas.filter(g => g.t > 0);
  // 줍기 물건
  for (const k of G.pickups) {
    k.t += dt;
    if (k.mag) { k.x += k.vx * dt; k.y += k.vy * dt; k.vx *= 0.9; k.vy *= 0.9; }
    else { moveBody(k, dt); if (k.onGround) k.vx *= 0.85; }
    if (k.t > 30) k.taken = true;
  }
  G.pickups = G.pickups.filter(k => !k.taken);
  // 파티클
  for (const q of G.parts) {
    q.t -= dt;
    if (q.vx !== undefined) { q.x += q.vx * dt; q.y += q.vy * dt; if (q.g) q.vy += GRAV * q.g * dt; if (q.y > GY && q.g) { q.y = GY; q.vy *= -0.3; q.vx *= 0.6; if (q.blood && !q.stain) { q.stain = true; if (Math.random() < 0.3) G.decals.push({ x: q.x, y: GY, w: rand(2, 5), col: q.col, t: 20 }); } } }
    if (q.corpse) q.rot += dt * 6 * Math.sign(q.vx || 1);
  }
  G.parts = G.parts.filter(q => q.t > 0);
  if (G.parts.length > 900) G.parts.splice(0, G.parts.length - 900);
  for (const d of G.decals) d.t -= dt;
  G.decals = G.decals.filter(d => d.t > 0);
  if (G.decals.length > 300) G.decals.splice(0, G.decals.length - 300);
  for (const n of G.nums) { n.t -= dt; n.y -= 26 * dt; }
  G.nums = G.nums.filter(n => n.t > 0);
}

// ---------- 전투 구역 ----------
function updateArenas(dt) {
  const lv = G.lv, p = G.p;
  // 떠도는 좀비
  for (const r of lv.roams) if (!r.done && p.x > r.x - 330) { r.done = true; spawnZ(r.type, r.x, GY); }
  if (!G.arena) {
    const a = lv.arenas.find(a => !a.done && p.x > a.x0 + (a.boss ? -999 : 140));
    if (a) {
      G.arena = { a, wave: 0, next: a.boss ? 0 : 0.6, alive: 0 };
      G.lock = { x0: a.x0, x1: a.x1 };
      if (!a.boss) { G.banner = { t: 1.6, big: '좀비 떼!', small: `${a.waves.length}번 몰려와요` }; sfx.scream(); }
    }
  }
  const A = G.arena;
  if (!A) return;
  const a = A.a;
  if (a.boss) {
    if (G.bossIntro > 0) { G.bossIntro -= dt; if (G.bossIntro <= 0) spawnBoss(); return; }
    if (A.bossDead) { A.doneT = (A.doneT || 0) + dt; if (A.doneT > 2.2) finishDay(); }
    return;
  }
  // 줄지어 몰려오기
  if (A.queue && A.queue.length) {
    for (const q of A.queue) q.at -= dt;
    while (A.queue.length && A.queue[0].at <= 0) {
      const q = A.queue.shift(), side = Math.random() < 0.5 ? -1 : 1, x = side > 0 ? a.x1 + 14 : a.x0 - 14;
      const z = spawnZ(q.t, x, GY, { arena: true });
      if (Math.random() < 0.2) { z.y = -10; z.x = a.x0 + rand(40, VW - 40); } // 위에서 떨어짐
    }
  }
  const alive = G.zs.filter(z => !z.dead && z.arena).length + (A.queue ? A.queue.length : 0);
  A.next -= dt;
  if (A.wave < a.waves.length && (A.next <= 0 || (alive <= 1 && A.next < 9))) {
    const list = a.waves[A.wave++];
    A.queue = (A.queue || []).concat(list.map((t, i) => ({ t, at: i * 0.32 })));
    A.next = 11 + list.length * 0.32;
    if (A.wave > 1) G.banner = { t: 1, big: `${A.wave} / ${a.waves.length}`, small: '' };
  }
  if (A.wave >= a.waves.length && alive === 0) {
    a.done = true; G.arena = null; G.lock = null; G.go = 2.5; sfx.day();
    for (const k of G.pickups) k.mag = true, k.vx = 0, k.vy = 0, k.vac = true; // 구역을 치우면 돈이 빨려 들어옴
  }
}

function finishDay() {
  if (G.mode !== 'play') return;
  const run = G.run;
  G.mode = 'clear'; G.clearT = 0;
  G.clearInfo = { day: run.day, kills: G.dayKills, coins: G.dayCoins, boss: !!G.lv.boss };
  run.nades = Math.max(run.nades, Math.min(stat().nadeMax, run.nades + 1));
}

// 결과 화면이 끝나면 다음 날로
export function advanceDay() {
  const run = G.run, wasBoss = run.day % 10 === 0;
  if (run.day >= TOTAL_DAYS && !run.endless) {
    const m = loadMeta(); m.cleared = true; m.best = Math.max(m.best || 0, run.day); saveMeta(m);
    G.mode = 'ending'; persist(); return 'ending';
  }
  run.day++;
  G.dayStart = snap(run);
  if (wasBoss) { G.cp = snap(run); persist(); return 'shelter'; }
  persist();
  startDay();
  return 'next';
}
export function afterShelter() { G.cp = snap(G.run); G.dayStart = snap(G.run); persist(); startDay(); }
export function continueEndless() { G.run.endless = true; G.run.day++; G.dayStart = snap(G.run); G.cp = snap(G.run); persist(); startDay(); }

export function retry(mode) {
  const lossy = G.diff.death === 'cp-loss';
  if (mode === 'day') G.run = snap(G.dayStart);
  else { G.run = snap(G.cp); if (lossy) G.run.coins = Math.floor(G.run.coins / 2); }
  G.dayStart = snap(G.run);
  persist(); startDay();
}

export function buy(kind, id) {
  const run = G.run;
  if (kind === 'wpn') { const w = WEAPONS[id]; if (run.weapons.includes(id) || run.coins < w.price) return false; run.coins -= w.price; run.weapons.push(id); run.wpn = id; if (G.mag) G.mag[id] = magSize(id); sfx.pickup(); return true; }
  if (kind === 'up') { const u = UPGRADES[id], lv = U(id); if (lv >= u.max) return false; const cost = u.base + u.step * lv; if (run.coins < cost) return false; run.coins -= cost; run.up[id] = lv + 1; sfx.craft(); if (id === 'nade') run.nades = stat().nadeMax; return true; }
  if (kind === 'nades') { const cost = 40; if (run.coins < cost || run.nades >= stat().nadeMax) return false; run.coins -= cost; run.nades++; sfx.pickup(); return true; }
  return false;
}
export function upCost(id) { const u = UPGRADES[id]; return u.base + u.step * U(id); }

// ---------- 메인 업데이트 ----------
export function update(dt, inp) {
  if (G.mode === 'clear') { G.clearT += dt; return; }
  if (G.mode !== 'play') return;
  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  if (G.slow > 0) { G.slow -= dt; dt *= 0.35; }
  G.dayT += dt; G.run.time += dt;
  const p = G.p;
  if (!p.dead) updatePlayer(dt, inp);
  else { G.deadT -= dt / 0.35; p.vx *= 0.9; moveBody(p, dt); if (G.deadT <= 0) { G.mode = 'dead'; persist(); } }
  G.leaders = G.zs.filter(z => !z.dead && z.d.buff);
  for (const z of G.zs) if (!z.dead) updateZ(z, dt);
  G.zs = G.zs.filter(z => !z.dead);
  updateShots(dt);
  updateArenas(dt);
  // 출구
  if (!G.arena && !p.dead && p.x >= G.lv.exit) finishDay();
  // 카메라
  const look = Math.cos(p.aim) * 50;
  let tx = p.x - VW / 2 + look;
  const lo = G.lock ? G.lock.x0 : 0, hi = G.lock ? G.lock.x1 - VW : G.lv.L - VW;
  tx = clamp(tx, lo, Math.max(lo, hi));
  G.cam.x += (tx - G.cam.x) * Math.min(1, dt * 7);
  G.cam.kx = (G.cam.kx || 0) * 0.8; G.cam.ky = (G.cam.ky || 0) * 0.8;
  G.shake = Math.max(0, G.shake - dt * 22);
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  G.comboPop = Math.max(0, (G.comboPop || 0) - dt * 4);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  if (G.go > 0) G.go -= dt;
}
