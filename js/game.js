// OUTLIVE 100 — 게임 핵심: 낮/밤, 플레이어, 좀비, 탐조등, 그림자, 설치물, 저장
import { TILE, MAP, TOTAL_NIGHTS, DIFFICULTY, ZOMBIES, BOSSES, WEAPONS, WEAPON_ORDER, RES, CRAFTS, UPGRADES, SURVIVORS, lightR } from './data.js';
import { World, T, CENTER, NESTS, blockRect, ringAt } from './world.js';
import { sfx } from './audio.js';

export const G = { mode: 'title', t: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const snap = o => JSON.parse(JSON.stringify(o));
const PLAZA = { x0: 52 * TILE, y0: 52 * TILE, x1: 72 * TILE, y1: 72 * TILE };
export const GEN = { x: CENTER, y: CENTER };

// ---------- 저장 ----------
const SAVE = 'o100n_run', META = 'o100n_meta';
export function loadMeta() { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch (e) { return {}; } }
export function saveMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) { } }
export function hasSave() { try { return !!localStorage.getItem(SAVE); } catch (e) { return false; } }
function persist() { try { localStorage.setItem(SAVE, JSON.stringify({ cp: G.cp, dayStart: G.dayStart })); } catch (e) { } }
export function clearRun() { try { localStorage.removeItem(SAVE); } catch (e) { } }
export function loadRun() { try { const s = JSON.parse(localStorage.getItem(SAVE)); G.cp = s.cp; G.dayStart = s.dayStart; G.run = snap(s.dayStart); return true; } catch (e) { return false; } }

export function newRun(diffKey) {
  G.run = {
    diffKey, seed: randi(1, 1e9), night: 1, ammo: 60, mags: { pistol: 12 }, weapons: ['bat', 'pistol'], wpn: 'pistol', up: {},
    stock: { fuel: 1, scrap: 2, plank: 2, food: 2 }, bag: {}, hp: 100, hunger: 100, battery: 60, fuel: 60, genHp: 300,
    rescued: [], structs: [], place: { wall: 0, spike: 0, lamp: 0, turret: 0 }, sel: 'wall', meds: 1, kills: 0, time: 0,
  };
  G.cp = snap(G.run); G.dayStart = snap(G.run); persist();
}

// ---------- 능력치 ----------
const U = k => G.run.up[k] || 0;
export const has = id => G.run.rescued.includes(id);
export function stat() {
  return {
    hpMax: 100 + 25 * U('vest'), speed: 72 * (1 + 0.08 * U('boots')), bag: 8 + 4 * U('bag'),
    batMax: 60 + 30 * U('torch'), torchLen: 105 + 22 * U('torch'), fuelMax: 100 + 40 * U('tank'), genMax: 300 + 150 * U('armor'),
    lightR: lightR(U('light')),
  };
}
export function bagUsed() { let n = 0; for (const [k, v] of Object.entries(G.run.bag)) n += v * RES[k].size; return n; }
export function magSize(id) { return WEAPONS[id].mag || 0; }
export function genLightR() {
  const run = G.run; if (run.fuel <= 0 || run.genHp <= 0) return 0;
  return stat().lightR * (0.55 + 0.45 * Math.min(1, run.fuel / 35));
}
export function inLight(x, y, pad = 0) {
  const r = genLightR(); if (r > 0 && dist(x, y, GEN.x, GEN.y) < r + pad) return true;
  for (const s of G.run.structs) if (s.type === 'lamp' && dist(x, y, s.tx * TILE + 8, s.ty * TILE + 8) < 48 + pad) return true;
  return false;
}
export const inPlaza = (x, y) => x > PLAZA.x0 && x < PLAZA.x1 && y > PLAZA.y0 && y < PLAZA.y1;
export function costOf(cost) { const c = { ...cost }; if (has('mech') && c.scrap) c.scrap = Math.max(1, Math.ceil(c.scrap * 0.75)); return c; }
export function canPay(cost) { const s = G.run.stock; return Object.entries(costOf(cost)).every(([k, v]) => (s[k] || 0) >= v); }
function pay(cost) { for (const [k, v] of Object.entries(costOf(cost))) G.run.stock[k] -= v; }

// ---------- 하루 시작 ----------
export function startDay() {
  const run = G.run;
  G.diff = DIFFICULTY[run.diffKey];
  if (!G.world || G.world.seed !== run.seed) { G.world = new World(run.seed); G.world.paint(); G.explored = new Uint8Array(MAP * MAP); }
  G.world.props.forEach(p => { p.searched = false; });
  G.world.rebuildSolid(run.structs);
  const st = stat();
  run.hp = Math.min(run.hp, st.hpMax);
  G.p = { x: CENTER + 8, y: CENTER + 40, vx: 0, vy: 0, face: 1, dir: 'down', aim: Math.PI / 2, inv: 0, roll: 0, rollCd: 0, rx: 0, ry: 0, atkCd: 0, swing: 0, reload: 0, frame: 0, anim: 0, hurtT: 0, dead: false, torch: false, search: null, recoil: 0 };
  G.zs = []; G.bullets = []; G.eshots = []; G.items = []; G.crates = []; G.parts = []; G.nums = []; G.gas = []; G.decals = [];
  G.followers = []; G.shadow = null; G.bossE = null;
  G.cam = { x: G.p.x - 240, y: G.p.y - 135 };
  G.phase = 'day'; G.phaseT = 0; G.dark = 0.85; G.shake = 0; G.hitstop = 0; G.combo = 0; G.comboT = 0; G.spawnT = 3; G.copT = 0; G.flowT = 0; G.panel = null;
  G.nightKills = 0;
  G.genField = G.world.flowTo(61, 61); G.pField = null;
  spawnLoot();
  spawnDayZombies();
  if (has('cook')) { run.stock.food += 2; }
  G.banner = { t: 3, big: `${run.night}일째 아침`, small: run.night === 1 ? '낮에 기름과 고철을 모아 오세요. 해가 지면 탐조등 빛 안으로!' : `오늘 밤은 ${run.night}번째 밤${run.night % 10 === 0 ? ' — 붉은 밤!' : ''}` };
  G.mode = 'play';
}

function freeTile(tx, ty) { return G.world.inb(tx, ty) && G.world.solid[G.world.i(tx, ty)] === 0 && !G.crates.some(c => c.tx === tx && c.ty === ty); }
function spot(b, tries = 20) { for (let k = 0; k < tries; k++) { const tx = b.x + randi(0, 7), ty = b.y + randi(0, 7); if (freeTile(tx, ty)) return [tx, ty]; } return null; }
function addItem(res, x, y, n = 1, pop) { G.items.push({ res, x, y, n, t: 0, vx: pop ? rand(-50, 50) : 0, vy: pop ? rand(-50, 50) : 0 }); }

function spawnLoot() {
  const w = G.world, night = G.run.night;
  for (const b of w.blocks) {
    if (b.ring === 0 || b.kind === 'nest') continue;
    const rich = 0.6 + b.ring * 0.25;
    const put = (fn, chance) => { if (Math.random() < chance) { const s = spot(b); if (s) fn(s); } };
    const crate = s => G.crates.push({ tx: s[0], ty: s[1], hp: 30, ring: b.ring });
    const item = (res, n) => s => addItem(res, s[0] * TILE + 8, s[1] * TILE + 8, n);
    if (b.kind === 'building') { put(crate, 0.75 * rich); put(crate, 0.35 * rich); put(item('scrap', 1), 0.3); }
    if (b.kind === 'lot') { put(item('fuel', 1), 0.25 + b.ring * 0.15); put(item('scrap', 1), 0.5); }
    if (b.kind === 'park') { put(item('food', 1), 0.55); put(item('plank', 1), 0.5); put(crate, 0.3); }
    if (b.kind === 'ruin') { put(item('plank', 1), 0.7); put(item('scrap', 1), 0.6 * rich); put(item('ammo', 8), 0.25 * rich); }
  }
  for (const c of G.crates) w.solid[w.i(c.tx, c.ty)] = 2;
  // 생존자 둥지
  NESTS.forEach(([bx, by], i) => {
    if (has(SURVIVORS[i].id)) return;
    const b = blockRect(bx, by), n = Math.round((4 + night * 0.12) * G.diff.count);
    for (let k = 0; k < n; k++) { const z = spawnZ(pickType(Math.min(night + 6, 100)), (b.x + rand(0.5, 7.5)) * TILE, (b.y + rand(0.5, 7.5)) * TILE); z.guard = { x: (b.x + 4) * TILE, y: (b.y + 4) * TILE }; }
    addItem('fuel', (b.x + 0.5) * TILE + 8, (b.y + 7) * TILE + 8, 1); addItem('scrap', (b.x + 7) * TILE + 8, (b.y + 0.5) * TILE + 8, 3);
  });
}
function spawnDayZombies() {
  const w = G.world, night = G.run.night;
  for (const b of w.blocks) {
    if (b.ring < 2 || b.kind === 'nest') continue;
    const n = Math.random() < 0.11 * b.ring * G.diff.count ? randi(1, 1 + Math.floor(b.ring / 3)) : 0;
    for (let k = 0; k < n; k++) { const s = spot(b); if (s) spawnZ(pickType(night), s[0] * TILE + 8, s[1] * TILE + 8); }
  }
}
export function pickType(night) {
  const pool = Object.entries(ZOMBIES).filter(([, z]) => z.from <= night && z.w > 0);
  let sum = 0; for (const [, z] of pool) sum += z.w;
  let v = Math.random() * sum; for (const [k, z] of pool) { v -= z.w; if (v <= 0) return k; }
  return 'wanderer';
}

// ---------- 좀비 ----------
export function spawnZ(type, x, y, opt = {}) {
  const d = ZOMBIES[type] || ZOMBIES.wanderer, night = G.run.night;
  const hp = d.hp * G.diff.zhp * (1 + Math.min(night, 100) * 0.02);
  const z = { home: { x, y }, type, d, x, y, vx: 0, vy: 0, hp, maxHp: hp, r: type === 'fat' ? 7 : type === 'crawler' ? 5 : 6, sc: 1, face: 1, dir: 'down', anim: rand(0, 3), frame: 0, atk: 0, atkCd: rand(0.3, 1), flash: 0, stun: 0, t: rand(0, 6), spCd: rand(2, 5), wander: 0, wT: 0, speedMul: rand(0.9, 1.12), burn: 0, ...opt };
  G.zs.push(z);
  return z;
}

export function hurtZ(z, dmg, kx = 0, ky = 0, o = {}) {
  if (z.dead) return;
  if (z.d.armor && !o.pierce) dmg *= 1 - z.d.armor;
  z.hp -= dmg; z.flash = 0.08; z.alert = 3;
  const heavy = z.boss ? 0.1 : z.d.heavy ? 0.35 : 1;
  z.vx += kx * heavy; z.vy += ky * heavy;
  num(z.x + rand(-3, 3), z.y - 14, String(Math.round(dmg)), o.crit ? '#ffd84a' : '#fff', o.crit);
  sfx.zhit();
  const col = z.type === 'plague' ? '#9ab83a' : '#8a2a2a';
  for (let i = 0; i < 4; i++) G.parts.push({ x: z.x, y: z.y - 4, vx: (kx ? Math.sign(kx) * rand(20, 90) : rand(-60, 60)), vy: (ky ? Math.sign(ky) * rand(20, 90) : rand(-60, 60)), t: rand(0.25, 0.5), col, fr: 4 });
  if (z.hp <= 0) killZ(z);
}
function killZ(z) {
  z.dead = true;
  const run = G.run;
  run.kills++; G.nightKills++;
  G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 2.5; G.comboPop = 1;
  G.parts.push({ corpse: true, type: z.type, x: z.x, y: z.y, t: 8, sc: z.sc, face: z.face });
  for (let i = 0; i < 10; i++) G.parts.push({ x: z.x, y: z.y - 4, vx: rand(-110, 110), vy: rand(-110, 110), t: rand(0.3, 0.6), col: z.type === 'plague' ? '#9ab83a' : '#7a2424', fr: 5 });
  G.decals.push({ x: z.x, y: z.y, r: rand(4, 8) * z.sc, col: z.type === 'plague' ? 'rgba(120,150,40,0.5)' : 'rgba(110,20,20,0.5)', t: 60 });
  if (z.d.gas) G.gas.push({ x: z.x, y: z.y, r: 26, t: 4 });
  // 떨어뜨리는 것
  const ch = Math.random();
  if (z.boss) { addItem('scrap', z.x, z.y, 8, true); addItem('fuel', z.x, z.y, 1, true); addItem('fuel', z.x, z.y, 1, true); addItem('ammo', z.x, z.y, 40, true); }
  else if (ch < (z.type === 'soldier' ? 0.5 : 0.12)) addItem('ammo', z.x, z.y, randi(5, 10), true);
  else if (ch < 0.2) addItem('scrap', z.x, z.y, 1, true);
  else if (ch < 0.23) addItem('food', z.x, z.y, 1, true);
  if (z.boss) bossDown(z);
  if (z.guard && !G.zs.some(o => !o.dead && o.guard && dist(o.guard.x, o.guard.y, z.guard.x, z.guard.y) < 4)) G.banner = { t: 2.5, big: '둥지를 정리했다!', small: '우리 안의 생존자에게 가서 E를 눌러 구출하세요' };
}

function updateZ(z, dt) {
  const p = G.p, night = G.phase === 'night';
  z.t += dt; z.flash -= dt; z.atkCd -= dt; z.spCd -= dt; z.alert = (z.alert || 0) - dt;
  if (z.burn > 0) { z.burn -= dt; if ((z.t * 4 | 0) !== ((z.t - dt) * 4 | 0)) hurtZ(z, 3, 0, 0); if (z.dead) return; }
  if (z.stun > 0) { z.stun -= dt; z.vx *= 0.85; z.vy *= 0.85; moveC(z, dt); return; }
  // 목표 정하기
  const dp = dist(z.x, z.y, p.x, p.y);
  const lit = G.dark < 0.4 || inLight(p.x, p.y) || p.torch;
  const see = !p.dead && (dp < (night ? (lit ? 190 : 110) : 120) || z.alert > 0 || z.boss && dp < 90);
  let tx = null, ty = null, field = null, target = null;
  if (z.boss && !(see && dp < 90)) { target = 'gen'; field = G.genField; }
  else if (see && !(z.home && !z.toGen && !z.guard && !z.boss && dist(z.x, z.y, z.home.x, z.home.y) > 200)) { target = 'p'; if (dp < 80 && los(z.x, z.y, p.x, p.y)) { tx = p.x; ty = p.y; } else field = G.pField; }
  else if (!z.toGen && !z.guard && !night && dist(z.x, z.y, z.home.x, z.home.y) > 60) { tx = z.home.x; ty = z.home.y; }
  else if (z.guard) { if (dist(z.x, z.y, z.guard.x, z.guard.y) > 50) { tx = z.guard.x; ty = z.guard.y; } }
  else if (night || z.toGen) { target = 'gen'; field = G.genField; }
  let mx = 0, my = 0;
  if (field) { const dir = flowDir(field, z.x, z.y); if (dir) { mx = dir[0]; my = dir[1]; } else if (target === 'p') { tx = p.x; ty = p.y; } }
  if (tx !== null) { const d = dist(z.x, z.y, tx, ty) || 1; mx = (tx - z.x) / d; my = (ty - z.y) / d; }
  if (!target && tx === null) { // 어슬렁
    z.wT -= dt; if (z.wT <= 0) { z.wT = rand(1.5, 3.5); const a = rand(0, 7); z.wander = Math.random() < 0.4 ? 0 : 1; z.wa = a; }
    if (z.wander) { mx = Math.cos(z.wa) * 0.4; my = Math.sin(z.wa) * 0.4; }
  }
  // 공격 범위
  let reach = false, tgtX = 0, tgtY = 0;
  if (target === 'p' && dp < z.r + 9) { reach = true; tgtX = p.x; tgtY = p.y; }
  if (target === 'gen' && dist(z.x, z.y, GEN.x, GEN.y) < 20 + z.r && G.run.genHp > 0) { reach = true; tgtX = GEN.x; tgtY = GEN.y; }
  // 막는 바리케이드
  const ahead = G.world.solid[G.world.i(Math.floor((z.x + mx * 10) / TILE), Math.floor((z.y + my * 10) / TILE))];
  let wallS = null;
  if (ahead === 3) { const ttx = Math.floor((z.x + mx * 10) / TILE), tty = Math.floor((z.y + my * 10) / TILE); wallS = G.run.structs.find(s => s.tx === ttx && s.ty === tty); if (wallS) { reach = true; tgtX = ttx * TILE + 8; tgtY = tty * TILE + 8; } }
  if (z.d.spit && target === 'p' && dp < 130 && dp > 40) { mx *= 0.2; my *= 0.2; if (z.spCd <= 0) { z.spCd = rand(2.2, 3.2); const a = Math.atan2(p.y - z.y, p.x - z.x); G.eshots.push({ x: z.x, y: z.y - 4, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, dmg: 8, t: 1.6 }); sfx.glass(); } }
  if (z.d.scream && (night || see) && z.spCd <= 0 && dp < 220) { z.spCd = 7; sfx.scream(); G.parts.push({ ring: true, x: z.x, y: z.y, t: 0.7, r: 6 }); if (G.zs.length < 70) for (let i = 0; i < 2; i++) spawnZ('wanderer', z.x + rand(-30, 30), z.y + rand(-30, 30)).alert = 6; }
  if (z.atk > 0) {
    z.atk -= dt; mx = my = 0;
    if (z.atk <= 0) {
      z.atkCd = 1;
      const dmg = z.d.dmg * G.diff.zdmg * (z.boss ? 3 : 1);
      if (wallS || z.atkWall) { const s = z.atkWall || wallS; s.hp -= dmg * 1.5; G.shake = Math.max(G.shake, 1); sfx.wood(); if (s.hp <= 0) breakStruct(s); }
      else if (target === 'p' && dist(z.x, z.y, p.x, p.y) < z.r + 13) hurtP(dmg, z.x, z.y);
      else if (target === 'gen' && dist(z.x, z.y, GEN.x, GEN.y) < 26 + z.r) hurtGen(dmg * (z.d.heavy ? 1.5 : 0.5));
      z.atkWall = null;
    }
  } else if (reach && z.atkCd <= 0 && z.d.dmg > 0) { z.atk = 0.42; z.atkWall = wallS; }
  // 이동
  let buff = 1; for (const l of G.leaders) if (l !== z && dist(l.x, l.y, z.x, z.y) < 90) buff = 1.35;
  const sp = z.d.sp * z.speedMul * buff * (inLight(z.x, z.y) ? 0.8 : 1) * (z.boss ? 1.3 : 1);
  if (reach && !z.atk) { mx *= 0.2; my *= 0.2; }
  // 서로 밀어내기
  for (const o of G.zs) { if (o === z || o.dead) continue; const dx = z.x - o.x, dy = z.y - o.y, d2 = dx * dx + dy * dy, rr = z.r + o.r; if (d2 < rr * rr && d2 > 0.01) { const d = Math.sqrt(d2); z.x += dx / d * (rr - d) * 0.3; z.y += dy / d * (rr - d) * 0.3; } }
  z.vx += (mx * sp - z.vx) * Math.min(1, dt * 8); z.vy += (my * sp - z.vy) * Math.min(1, dt * 8);
  moveC(z, dt);
  // 함정
  const ti = G.world.i(Math.floor(z.x / TILE), Math.floor(z.y / TILE));
  if (!z.boss) for (const s of G.run.structs) if (s.type === 'spike' && G.world.i(s.tx, s.ty) === ti && (z.spikeT || 0) <= z.t) { z.spikeT = z.t + 0.6; hurtZ(z, 18, 0, 0); s.uses--; if (s.uses <= 0) breakStruct(s); break; }
  if (Math.abs(z.vx) + Math.abs(z.vy) > 5) { z.anim += dt * 6; z.frame = 1 + (Math.floor(z.anim) % 2); setDir(z, z.vx, z.vy); } else z.frame = 0;
}
function los(x1, y1, x2, y2) { const d = dist(x1, y1, x2, y2), n = Math.ceil(d / 6); for (let k = 1; k < n; k++) if (G.world.blocked(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n)) return false; return true; }
function setDir(o, vx, vy) { if (Math.abs(vx) > Math.abs(vy) * 1.1) { o.dir = 'side'; o.face = vx > 0 ? 1 : -1; } else o.dir = vy > 0 ? 'down' : 'up'; }
function flowDir(field, x, y) {
  const w = G.world, tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const c = field[w.i(tx, ty)];
  let best = null, bd = c < 0 ? 1e9 : c;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nx = tx + dx, ny = ty + dy; if (!w.inb(nx, ny)) continue;
    const v = field[w.i(nx, ny)]; if (v < 0) continue;
    if (dx && dy && (field[w.i(tx + dx, ty)] < 0 || field[w.i(tx, ty + dy)] < 0)) continue;
    if (v < bd) { bd = v; best = [dx, dy]; }
  }
  if (!best) return null;
  const gx = (tx + best[0]) * TILE + 8, gy = (ty + best[1]) * TILE + 8, d = dist(x, y, gx, gy) || 1;
  return [(gx - x) / d, (gy - y) / d];
}
// 원형 몸 + 타일 충돌
function moveC(b, dt) {
  const w = G.world, r = b.r || 5;
  const tryAxis = (nx, ny) => {
    for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) if (w.blocked(nx + ox * 0.9, ny + oy * 0.6)) return false;
    return true;
  };
  const nx = b.x + b.vx * dt; if (tryAxis(nx, b.y)) b.x = nx; else { b.hitWall = true; b.vx *= -0.1; }
  const ny = b.y + b.vy * dt; if (tryAxis(b.x, ny)) b.y = ny; else { b.hitWall = true; b.vy *= -0.1; }
}

// ---------- 보스 · 붉은 밤 ----------
function spawnBoss() {
  const b = BOSSES[G.run.night] || BOSSES[((Math.floor(G.run.night / 10) - 1) % 10 + 1) * 10];
  const a = rand(0, Math.PI * 2), [x, y] = findSpawn(GEN.x + Math.cos(a) * 380, GEN.y + Math.sin(a) * 380);
  const base = ZOMBIES[b.id] ? b.id : 'wanderer';
  const z = spawnZ(base, x, y, { boss: true, name: b.ko, sc: b.scale, r: 6 * b.scale });
  z.type = b.id; z.hp = z.maxHp = b.hp * G.diff.zhp * (G.run.night > 100 ? 1 + (G.run.night - 100) * 0.04 : 1);
  z.d = { ...ZOMBIES[base], dmg: 14, armor: 0, spit: false, scream: false, gas: base === 'plague' };
  G.bossE = z; G.bossCd = 6;
  G.banner = { t: 3, big: b.ko, small: '보스가 탐조등을 노려요! 발전기를 지켜요' }; sfx.scream(); G.shake = 6;
}
function bossPattern(z, dt) {
  G.bossCd -= dt;
  if (G.bossCd > 0) return;
  G.bossCd = z.hp < z.maxHp / 2 ? 4.5 : 6.5;
  if (Math.random() < 0.5) { sfx.scream(); G.parts.push({ ring: true, x: z.x, y: z.y, t: 0.8, r: 10 }); for (let i = 0; i < 4 + Math.floor(G.run.night / 20); i++) spawnZ(pickType(G.run.night), z.x + rand(-40, 40), z.y + rand(-40, 40)).alert = 5; }
  else { const p = G.p, a = Math.atan2(p.y - z.y, p.x - z.x); z.vx = Math.cos(a) * 260; z.vy = Math.sin(a) * 260; z.stun = 0; num(z.x, z.y - 30, '돌진!', '#ff7a6a', true); G.shake = 4; }
}
function bossDown(z) {
  G.shake = 12; G.hitstop = 0.15; sfx.boom();
  G.banner = { t: 3, big: `${z.name} 처치!`, small: '고철·기름·탄약을 떨어뜨렸어요' };
  G.bossE = null;
}

// ---------- 플레이어 ----------
export function hurtP(dmg, fx, fy) {
  const p = G.p, run = G.run;
  if (p.inv > 0 || p.dead || G.mode !== 'play') return;
  run.hp -= dmg; p.inv = 0.6; p.hurtT = 0.25; G.shake = Math.max(G.shake, 5); G.hitstop = 0.04; sfx.hurt(); G.combo = 0;
  const d = dist(p.x, p.y, fx, fy) || 1; p.vx += (p.x - fx) / d * 160; p.vy += (p.y - fy) / d * 160;
  for (let i = 0; i < 8; i++) G.parts.push({ x: p.x, y: p.y - 4, vx: rand(-90, 90), vy: rand(-90, 90), t: 0.4, col: '#c8303a', fr: 5 });
  if (run.hp <= 0) { run.hp = 0; p.dead = true; G.deadT = 1.6; sfx.scream(); }
}
function hurtGen(dmg) {
  const run = G.run; if (run.genHp <= 0) return;
  run.genHp -= dmg; G.genHit = 0.2; sfx.break();
  if (run.genHp <= 0) { run.genHp = 0; G.banner = { t: 3, big: '발전기가 부서졌다!', small: '빛이 꺼졌어요. 고철 5개로 고칠 수 있어요 (E)' }; G.shake = 8; sfx.boom(); }
}
function breakStruct(s) {
  G.run.structs = G.run.structs.filter(o => o !== s);
  for (let i = 0; i < 8; i++) G.parts.push({ x: s.tx * TILE + 8, y: s.ty * TILE + 8, vx: rand(-80, 80), vy: rand(-80, 80), t: 0.4, col: '#8a6a3a', fr: 5 });
  G.world.rebuildSolid(G.run.structs); for (const c of G.crates) G.world.solid[G.world.i(c.tx, c.ty)] = 2;
  G.genField = G.world.flowTo(61, 61);
}

export function curW() { return WEAPONS[G.run.wpn]; }
export function switchWeapon(dirOrId) {
  const run = G.run, list = WEAPON_ORDER.filter(id => run.weapons.includes(id));
  const id = typeof dirOrId === 'string' ? dirOrId : list[(list.indexOf(run.wpn) + dirOrId + list.length) % list.length];
  if (!run.weapons.includes(id) || id === run.wpn) return;
  run.wpn = id; G.p.reload = 0; G.p.atkCd = Math.max(G.p.atkCd, 0.15); sfx.cock();
}
export function startReload() {
  const p = G.p, run = G.run, w = curW(); if (w.melee || p.reload > 0) return;
  if ((run.mags[run.wpn] || 0) >= w.mag) return;
  if (run.ammo <= 0) { num(p.x, p.y - 20, '탄약 없음!', '#ff9a8a'); sfx.empty(); return; }
  p.reload = w.reload; p.reloadMax = w.reload; sfx.reload();
}

function updatePlayer(dt, inp) {
  const p = G.p, run = G.run, st = stat();
  p.inv -= dt; p.rollCd -= dt; p.atkCd -= dt; p.hurtT -= dt; p.swing -= dt; p.recoil *= 0.8;
  p.aim = inp.aim;
  // 구르기
  if (inp.dash && p.rollCd <= 0 && !p.search) {
    let dx = inp.mx, dy = inp.my; if (!dx && !dy) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
    const d = Math.hypot(dx, dy) || 1; p.rx = dx / d; p.ry = dy / d; p.roll = 0.24; p.rollCd = 0.85; p.inv = Math.max(p.inv, 0.3); sfx.dash();
  }
  if (p.roll > 0) { p.roll -= dt; p.vx = p.rx * 200; p.vy = p.ry * 200; if (Math.random() < 0.5) G.parts.push({ x: p.x, y: p.y + 4, vx: 0, vy: 0, t: 0.3, col: '#c8c0b0', fr: 1 }); }
  else {
    let sp = st.speed * (run.hunger <= 0 ? 0.8 : 1) * (p.search ? 0 : 1);
    const len = Math.hypot(inp.mx, inp.my) || 1, k = Math.min(1, Math.hypot(inp.mx, inp.my));
    p.vx += ((inp.mx / len) * sp * k - p.vx) * Math.min(1, dt * 14); p.vy += ((inp.my / len) * sp * k - p.vy) * Math.min(1, dt * 14);
  }
  p.r = 5; moveC(p, dt);
  if (Math.abs(p.vx) + Math.abs(p.vy) > 10) { p.anim += dt * 8; p.frame = 1 + (Math.floor(p.anim) % 2); if ((p.anim | 0) % 4 === 0 && ((p.anim - dt * 8) | 0) % 4 !== 0) sfx.step(); } else p.frame = 0;
  const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
  setDir(p, ca, sa);
  // 공격
  const w = curW();
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) { const need = w.mag - (run.mags[run.wpn] || 0), n = Math.min(need, run.ammo); run.mags[run.wpn] = (run.mags[run.wpn] || 0) + n; run.ammo -= n; sfx.cock(); } }
  if (inp.fire && p.atkCd <= 0 && !p.search && p.roll <= 0) {
    if (w.melee) swing(w);
    else if ((run.mags[run.wpn] || 0) > 0 && p.reload <= 0) shoot(w);
    else if (p.reload <= 0) startReload();
  }
  if (inp.reload) startReload();
  // 손전등
  if (inp.torch) { if (run.battery > 1) { p.torch = !p.torch; sfx.ui(); } else num(p.x, p.y - 20, '배터리 없음', '#ff9a8a'); }
  if (p.torch && G.dark > 0.3) { run.battery -= dt; if (run.battery <= 0) { run.battery = 0; p.torch = false; num(p.x, p.y - 20, '손전등 꺼짐', '#ff9a8a'); } }
  if (inLight(p.x, p.y)) run.battery = Math.min(st.batMax, run.battery + dt * 6);
  // 배고픔
  run.hunger -= dt * 0.2; if (run.hunger <= 0) { run.hunger = 0; run.hp -= dt * 1; if (run.hp <= 0 && !p.dead) { p.dead = true; G.deadT = 1.6; } }
  if (inp.eat) eat();
  if (inp.med) useMed();
  if (has('medic') && inLight(p.x, p.y)) run.hp = Math.min(st.hpMax, run.hp + dt * 1.2);
  // 물건 줍기
  for (const it of G.items) {
    const d = dist(it.x, it.y, p.x, p.y);
    if (d < 13) {
      if (it.res === 'ammo') { run.ammo += it.n; it.taken = true; num(it.x, it.y - 8, `탄약 +${it.n}`, '#ffe9a0'); sfx.pickup(); continue; }
      const sz = RES[it.res].size;
      if (bagUsed() + sz <= st.bag) { run.bag[it.res] = (run.bag[it.res] || 0) + 1; it.n--; num(it.x, it.y - 8, `${RES[it.res].ko} +1`, RES[it.res].col); sfx.pickup(); if (it.n <= 0) it.taken = true; }
      else if ((it.full || 0) <= G.t) { it.full = G.t + 2; num(p.x, p.y - 22, '가방이 꽉 찼어요! 은신처로', '#ff9a8a'); }
    }
  }
  G.items = G.items.filter(i => !i.taken);
  // 은신처에 들어오면 가방 비우기
  if (inPlaza(p.x, p.y) && bagUsed() > 0) {
    let k = 0;
    for (const [r, n] of Object.entries(run.bag)) if (n > 0) { run.stock[r] = (run.stock[r] || 0) + n; num(p.x, p.y - 22 - k * 9, `창고에 ${RES[r].ko} +${n}`, RES[r].col); k++; }
    run.bag = {}; sfx.craft();
  }
  // 상호작용
  G.hint = interactTarget();
  if (p.search) { p.search.t -= dt; if (p.search.t <= 0) { finishSearch(p.search.car); p.search = null; } else if (inp.mx || inp.my) p.search = null; }
  if (inp.use && G.hint) G.hint.act();
  // 설치
  if (inp.cycle) cyclePlace();
  if (inp.place) placeStruct(inp.px, inp.py);
}

function interactTarget() {
  const p = G.p, run = G.run, w = G.world;
  if (dist(p.x, p.y, GEN.x, GEN.y) < 30) {
    if (run.genHp <= 0) return { label: '발전기 고치기 (고철 5)', act: () => { if (run.stock.scrap >= 5) { run.stock.scrap -= 5; run.genHp = Math.round(stat().genMax * 0.5); sfx.craft(); G.banner = { t: 2, big: '빛이 다시 켜졌다!', small: '' }; } else num(p.x, p.y - 20, '창고에 고철이 부족해요', '#ff9a8a'); } };
    return { label: '탐조등 (기름 넣기·강화)', act: () => openPanel('light') };
  }
  if (dist(p.x, p.y, 59 * TILE, 64.5 * TILE) < 26) return { label: '작업대 (제작·강화)', act: () => openPanel('bench') };
  if (dist(p.x, p.y, 65.5 * TILE, 64.5 * TILE) < 22) return { label: `냄비: 통조림 먹기 (창고 ${run.stock.food})`, act: () => eat(true) };
  for (const pr of w.props) {
    const cx = (pr.tx + pr.w / 2) * TILE, cy = (pr.ty + pr.h / 2) * TILE;
    if (dist(p.x, p.y, cx, cy) > 24 + pr.w * 4) continue;
    if (pr.type === 'car' && !pr.searched) return { label: '자동차 뒤지기', act: () => { p.search = { t: 1.2, max: 1.2, car: pr }; sfx.swing(); } };
    if (pr.type === 'cage' && !has(SURVIVORS[pr.nest].id) && !G.followers.some(f => f.i === pr.nest)) return { label: `${SURVIVORS[pr.nest].ko} 구출하기`, act: () => rescue(pr) };
  }
  return null;
}
function finishSearch(car) {
  car.searched = true; sfx.pickup();
  addItem('scrap', (car.tx + 1) * TILE, (car.ty + 1) * TILE + 6, randi(1, 2), true);
  if (Math.random() < 0.35) addItem('fuel', (car.tx + 1) * TILE, (car.ty + 1) * TILE + 6, 1, true);
  if (Math.random() < 0.3) addItem('ammo', (car.tx + 1) * TILE, (car.ty + 1) * TILE + 6, randi(4, 10), true);
}
function rescue(cage) {
  const near = G.zs.filter(z => !z.dead && z.guard && dist(z.x, z.y, G.p.x, G.p.y) < 90).length;
  if (near > 0) { num(G.p.x, G.p.y - 22, `근처 좀비 ${near}마리를 먼저 처치하세요`, '#ff9a8a'); return; }
  const s = SURVIVORS[cage.nest];
  G.followers.push({ i: cage.nest, id: s.id, x: (cage.tx + 1) * TILE, y: (cage.ty + 1) * TILE + 14, face: 1, dir: 'down', frame: 0, anim: 0 });
  G.banner = { t: 3, big: `${s.ko} 구출!`, small: '은신처(광장)까지 데려가면 동료가 돼요' }; sfx.level();
}
function eat(fromStock) {
  const run = G.run;
  if (run.hunger > 92) { num(G.p.x, G.p.y - 20, '배불러요', '#ccd'); return; }
  if (!fromStock && run.bag.food > 0) run.bag.food--;
  else if ((fromStock || inPlaza(G.p.x, G.p.y)) && run.stock.food > 0) run.stock.food--;
  else { num(G.p.x, G.p.y - 20, '먹을 게 없어요', '#ff9a8a'); return; }
  run.hunger = Math.min(100, run.hunger + 40); run.hp = Math.min(stat().hpMax, run.hp + 5); sfx.eat(); num(G.p.x, G.p.y - 20, '배고픔 +40', '#e0b84a');
}
function useMed() {
  const run = G.run; if (run.meds <= 0) { num(G.p.x, G.p.y - 20, '구급상자 없음', '#ff9a8a'); return; }
  if (run.hp >= stat().hpMax) return;
  run.meds--; run.hp = Math.min(stat().hpMax, run.hp + 50); sfx.pickup(); num(G.p.x, G.p.y - 20, '+50', '#7fe07a');
}

function swing(w) {
  const p = G.p; p.atkCd = w.rate; p.swing = 0.16; p.swingA = p.aim; sfx.swing();
  let hit = 0;
  for (const z of G.zs) {
    if (z.dead) continue;
    const d = dist(p.x, p.y, z.x, z.y); if (d > w.range + z.r) continue;
    let da = Math.atan2(z.y - p.y, z.x - p.x) - p.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > w.arc / 2 && d > z.r + 4) continue;
    const crit = Math.random() < 0.1;
    hurtZ(z, w.dmg * (crit ? 2 : 1), Math.cos(p.aim) * w.knock, Math.sin(p.aim) * w.knock, { crit }); z.stun = 0.25; hit++;
  }
  for (const c of G.crates) {
    const cx = c.tx * TILE + 8, cy = c.ty * TILE + 8; if (dist(p.x, p.y, cx, cy) > w.range + 8) continue;
    let da = Math.atan2(cy - p.y, cx - p.x) - p.aim; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > w.arc / 2 + 0.3) continue;
    hitCrate(c, w.dmg); hit++;
  }
  if (hit) { G.hitstop = 0.05; G.shake = Math.max(G.shake, 2.5); sfx.hit(); }
}
function hitCrate(c, dmg) {
  c.hp -= dmg; c.flash = 0.1; sfx.wood();
  for (let i = 0; i < 4; i++) G.parts.push({ x: c.tx * TILE + 8, y: c.ty * TILE + 8, vx: rand(-70, 70), vy: rand(-70, 70), t: 0.35, col: '#a07040', fr: 5 });
  if (c.hp > 0) return;
  c.dead = true; G.crates = G.crates.filter(o => o !== c); G.world.solid[G.world.i(c.tx, c.ty)] = 0; sfx.break();
  const x = c.tx * TILE + 8, y = c.ty * TILE + 8, rr = Math.random();
  const n = 1 + (Math.random() < 0.2 * c.ring ? 1 : 0);
  for (let k = 0; k < n; k++) { const q = Math.random(); addItem(q < 0.35 ? 'scrap' : q < 0.55 ? 'plank' : q < 0.72 ? 'food' : q < 0.84 + c.ring * 0.03 ? 'fuel' : 'scrap', x, y, 1, true); }
  if (rr < 0.4) addItem('ammo', x, y, randi(6, 14), true);
}
function shoot(w) {
  const p = G.p, run = G.run;
  run.mags[run.wpn]--; p.atkCd = w.rate; p.recoil = 2;
  const tx = p.x + Math.cos(p.aim) * 10, ty = p.y - 3 + Math.sin(p.aim) * 10;
  const n = w.pellets || 1;
  for (let i = 0; i < n; i++) {
    const a = p.aim + rand(-w.spread, w.spread), crit = Math.random() < 0.08;
    G.bullets.push({ x: tx, y: ty, vx: Math.cos(a) * w.speed * rand(0.9, 1.05), vy: Math.sin(a) * w.speed * rand(0.9, 1.05), dmg: w.dmg * (crit ? 2 : 1), crit, pierce: w.pierce || 1, life: w.pellets ? 0.35 : 0.8, knock: w.knock || 40, hit: new Set(), pierceArmor: !!w.pierce });
  }
  G.flashes.push({ x: tx, y: ty, t: 0.06 });
  G.parts.push({ x: p.x, y: p.y - 3, vx: -Math.sin(p.aim) * 50 + rand(-20, 20), vy: Math.cos(p.aim) * 50 + rand(-20, 20), t: 0.5, col: '#e8c050', fr: 8, shell: true });
  G.shake = Math.max(G.shake, w.pellets ? 3 : 1.2);
  (w.pellets ? sfx.shotgun : w.rate < 0.1 ? sfx.smg : sfx.gun)();
  if (run.mags[run.wpn] <= 0) startReload();
}

// ---------- 설치 ----------
export function cyclePlace() {
  const run = G.run, order = ['wall', 'spike', 'lamp', 'turret'];
  for (let k = 1; k <= 4; k++) { const n = order[(order.indexOf(run.sel) + k) % 4]; if (run.place[n] > 0) { run.sel = n; sfx.ui(); return; } }
}
function placeStruct(px, py) {
  const run = G.run, p = G.p, w = G.world;
  if (!(run.place[run.sel] > 0)) { cyclePlace(); if (!(run.place[run.sel] > 0)) { num(p.x, p.y - 20, '설치물이 없어요 (작업대에서 제작)', '#ff9a8a'); return; } }
  let tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  if (dist(px, py, p.x, p.y) > 56) { tx = Math.floor((p.x + Math.cos(p.aim) * 18) / TILE); ty = Math.floor((p.y + Math.sin(p.aim) * 18) / TILE); }
  const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
  if (!freeTile(tx, ty) || run.structs.some(s => s.tx === tx && s.ty === ty) || (tx === ptx && ty === pty && run.sel !== 'spike') || (tx >= 60 && tx <= 63 && ty >= 60 && ty <= 63)) { num(p.x, p.y - 20, '여기엔 못 놓아요', '#ff9a8a'); return; }
  run.place[run.sel]--;
  run.structs.push({ type: run.sel, tx, ty, hp: run.sel === 'wall' ? 140 : 80, uses: 12, cd: 0 });
  w.rebuildSolid(run.structs); for (const c of G.crates) w.solid[w.i(c.tx, c.ty)] = 2;
  G.genField = w.flowTo(61, 61); sfx.wood();
}

// ---------- 패널 (탐조등·작업대) ----------
export function openPanel(kind) { G.panel = kind; G.mode = 'panel'; }
export function feedFuel() {
  const run = G.run, st = stat();
  if (run.stock.fuel <= 0) return '창고에 기름이 없어요';
  if (run.fuel >= st.fuelMax - 5) return '탱크가 가득 찼어요';
  run.stock.fuel--; run.fuel = Math.min(st.fuelMax, run.fuel + 30); sfx.craft(); return null;
}
export function craft(id) {
  const c = CRAFTS.find(x => x.id === id), run = G.run;
  let cost = c.cost; if (id === 'med' && has('medic')) cost = { scrap: 1 };
  if (!canPay(cost)) return '재료가 부족해요';
  if (c.weapon && run.weapons.includes(id)) return '이미 있어요';
  pay(cost); sfx.craft();
  if (id === 'ammo') run.ammo += 30;
  else if (id === 'med') run.meds++;
  else if (c.weapon) { run.weapons.push(id); run.wpn = id; run.mags[id] = 0; }
  else if (c.place) { run.place[id] = (run.place[id] || 0) + 1; run.sel = id; }
  return null;
}
export function upgrade(id) {
  const u = UPGRADES[id], run = G.run, lv = run.up[id] || 0;
  if (lv >= u.max) return '최대예요';
  if (!canPay(u.cost(lv))) return '재료가 부족해요';
  pay(u.cost(lv)); run.up[id] = lv + 1; sfx.level();
  if (id === 'armor') run.genHp = stat().genMax;
  return null;
}

// ---------- 그림자 ----------
function updateShadow(dt) {
  const p = G.p, run = G.run;
  if (G.phase !== 'night' || run.night < 2) { G.shadow = null; return; }
  if (!G.shadow) G.shadow = { state: 'wait', t: 14, x: 0, y: 0, exp: 0 };
  const s = G.shadow;
  s.t -= dt;
  if (s.state === 'wait') { if (s.t <= 0) { const a = rand(0, 7); s.x = p.x + Math.cos(a) * 240; s.y = p.y + Math.sin(a) * 240; s.state = 'stalk'; s.exp = 0; G.shadowWarn = 2; sfx.groan(); } return; }
  if (s.state === 'flee') { s.x += s.vx * dt; s.y += s.vy * dt; if (s.t <= 0) { s.state = 'wait'; s.t = rand(18, 28); } return; }
  // 손전등에 비치면 쌓임
  const d = dist(s.x, s.y, p.x, p.y), a = Math.atan2(s.y - p.y, s.x - p.x);
  let da = a - p.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
  const lit = (p.torch && d < stat().torchLen + 10 && Math.abs(da) < 0.45) || inLight(s.x, s.y, 0);
  if (lit) { s.exp += dt; if (s.exp > 0.9) { s.state = 'flee'; s.t = 1.2; s.vx = Math.cos(a) * 200; s.vy = Math.sin(a) * 200; sfx.scream(); num(s.x, s.y - 30, '끼에에!', '#c8b8ff', true); run.kills += 0; } }
  else s.exp = Math.max(0, s.exp - dt * 0.5);
  if (inLight(p.x, p.y, 10)) { // 빛 안의 사람은 못 건드림: 빛 가장자리에서 맴돎
    const cx = GEN.x, cy = GEN.y, ang = Math.atan2(s.y - cy, s.x - cx) + dt * 0.3, R = genLightR() + 40;
    s.x += (cx + Math.cos(ang) * R - s.x) * dt; s.y += (cy + Math.sin(ang) * R - s.y) * dt; return;
  }
  const sp = (lit ? 20 : 46 + Math.min(30, run.night * 0.3));
  s.x += Math.cos(a + Math.PI) * sp * dt; s.y += Math.sin(a + Math.PI) * sp * dt;
  if (d < 12) { hurtP(30 * G.diff.zdmg, s.x, s.y); s.state = 'flee'; s.t = 1; s.vx = -Math.cos(a + Math.PI) * 160; s.vy = -Math.sin(a + Math.PI) * 160; }
}

// ---------- 투사체·효과 ----------
function updateShots(dt) {
  const w = G.world;
  for (const b of G.bullets) {
    b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    const s = w.inb(Math.floor(b.x / TILE), Math.floor(b.y / TILE)) ? w.solid[w.i(Math.floor(b.x / TILE), Math.floor(b.y / TILE))] : 1;
    const c = s === 2 ? G.crates.find(c => c.tx === Math.floor(b.x / TILE) && c.ty === Math.floor(b.y / TILE)) : null;
    if (s === 1 || c) {
      if (c) hitCrate(c, b.dmg * 0.5);
      b.dead = true; for (let i = 0; i < 3; i++) G.parts.push({ x: b.px, y: b.py, vx: rand(-60, 60), vy: rand(-60, 60), t: 0.15, col: '#ffe9a0', fr: 5 }); continue;
    }
    for (const z of G.zs) {
      if (z.dead || b.hit.has(z)) continue;
      if (dist(b.x, b.y, z.x, z.y - 2) < z.r + 2) {
        b.hit.add(z); const d = Math.hypot(b.vx, b.vy);
        hurtZ(z, b.dmg, b.vx / d * b.knock, b.vy / d * b.knock, { crit: b.crit, pierce: b.pierceArmor });
        if (--b.pierce <= 0) { b.dead = true; break; }
      }
    }
    if (b.life <= 0) b.dead = true;
  }
  G.bullets = G.bullets.filter(b => !b.dead);
  const p = G.p;
  for (const e of G.eshots) { e.t -= dt; e.x += e.vx * dt; e.y += e.vy * dt; if (w.blocked(e.x, e.y)) e.dead = true; if (dist(e.x, e.y, p.x, p.y) < 7) { hurtP(e.dmg * G.diff.zdmg, e.x - e.vx, e.y - e.vy); e.dead = true; } if (e.t <= 0) e.dead = true; }
  G.eshots = G.eshots.filter(e => !e.dead);
  for (const g of G.gas) { g.t -= dt; if (dist(p.x, p.y, g.x, g.y) < g.r && p.inv <= 0) { G.run.hp -= 8 * G.diff.zdmg * dt; if (G.run.hp <= 0 && !p.dead) { G.run.hp = 0; p.dead = true; G.deadT = 1.6; } } }
  G.gas = G.gas.filter(g => g.t > 0);
  for (const it of G.items) { it.t += dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= 0.9; it.vy *= 0.9; }
  for (const q of G.parts) { q.t -= dt; if (q.vx !== undefined && !q.corpse) { q.x += q.vx * dt; q.y += q.vy * dt; if (q.fr) { q.vx *= 1 - Math.min(1, q.fr * dt); q.vy *= 1 - Math.min(1, q.fr * dt); } } }
  G.parts = G.parts.filter(q => q.t > 0); if (G.parts.length > 700) G.parts.splice(0, G.parts.length - 700);
  for (const d of G.decals) d.t -= dt; G.decals = G.decals.filter(d => d.t > 0); if (G.decals.length > 200) G.decals.splice(0, G.decals.length - 200);
  for (const n of G.nums) { n.t -= dt; n.y -= 22 * dt; } G.nums = G.nums.filter(n => n.t > 0);
  for (const f of G.flashes) f.t -= dt; G.flashes = G.flashes.filter(f => f.t > 0);
}
export function num(x, y, text, col, big) { G.nums.push({ x, y, text, col, t: 0.9, big }); }

// ---------- 동료·설치물 ----------
function updateAllies(dt) {
  const p = G.p, run = G.run;
  for (const f of G.followers) {
    const d = dist(f.x, f.y, p.x, p.y);
    if (d > 22) { const sp = d > 80 ? 110 : 75; f.x += (p.x - f.x) / d * sp * dt; f.y += (p.y - f.y) / d * sp * dt; f.anim += dt * 8; f.frame = 1 + (Math.floor(f.anim) % 2); setDir(f, p.x - f.x, p.y - f.y); } else f.frame = 0;
    if (inPlaza(f.x, f.y)) { run.rescued.push(f.id); f.done = true; G.banner = { t: 3.5, big: `${SURVIVORS[f.i].ko}가 동료가 됐다!`, small: SURVIVORS[f.i].perk }; sfx.level(); persistNow(); }
  }
  G.followers = G.followers.filter(f => !f.done);
  // 경찰 동료: 밤에 탐조등 옆에서 사격
  if (has('cop') && G.phase === 'night') {
    G.copT -= dt;
    if (G.copT <= 0) {
      const cx = GEN.x - 20, cy = GEN.y + 4;
      const z = nearestZ(cx, cy, 150);
      if (z) { G.copT = 0.55; const a = Math.atan2(z.y - cy, z.x - cx); G.bullets.push({ x: cx, y: cy, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, dmg: 16, pierce: 1, life: 0.6, knock: 40, hit: new Set() }); G.flashes.push({ x: cx + Math.cos(a) * 8, y: cy + Math.sin(a) * 8, t: 0.05 }); sfx.gun(); } else G.copT = 0.3;
    }
  }
  for (const s of run.structs) {
    if (s.type !== 'turret') continue;
    s.cd -= dt;
    const x = s.tx * TILE + 8, y = s.ty * TILE + 8;
    s.on = inLight(x, y, 4);
    if (!s.on || s.cd > 0) continue;
    const z = nearestZ(x, y, 130);
    if (z) { s.cd = 0.4; s.a = Math.atan2(z.y - y, z.x - x); G.bullets.push({ x, y, vx: Math.cos(s.a) * 430, vy: Math.sin(s.a) * 430, dmg: 12, pierce: 1, life: 0.5, knock: 30, hit: new Set() }); G.flashes.push({ x: x + Math.cos(s.a) * 8, y: y + Math.sin(s.a) * 8, t: 0.05 }); sfx.smg(); }
  }
}
function nearestZ(x, y, r) { let best = null, bd = r; for (const z of G.zs) { if (z.dead) continue; const d = dist(x, y, z.x, z.y); if (d < bd) { bd = d; best = z; } } return best; }
function findSpawn(x, y) {
  const w = G.world;
  for (let k = 0; k < 30; k++) {
    const tx = Math.floor((x + rand(-40, 40) * k / 5) / TILE), ty = Math.floor((y + rand(-40, 40) * k / 5) / TILE);
    if (freeTile(tx, ty) && G.genField[w.i(tx, ty)] >= 0) return [tx * TILE + 8, ty * TILE + 8];
  }
  return [GEN.x + 400, GEN.y];
}

// ---------- 낮/밤 ----------
function updateCycle(dt) {
  const run = G.run, d = G.diff, red = run.night % 10 === 0;
  G.phaseT += dt;
  const len = G.phase === 'day' ? d.day : d.night;
  // 어둠 정도
  if (G.phase === 'day') G.dark = G.phaseT < 6 ? 0.85 * (1 - G.phaseT / 6) : G.phaseT > len - 20 ? 0.85 * (G.phaseT - (len - 20)) / 20 : 0;
  else G.dark = 0.88;
  G.red = red && G.phase === 'night';
  // 탐조등 연료
  const drain = (G.phase === 'night' ? 0.34 : 0.1) * (1 + 0.08 * U('light'));
  if (run.genHp > 0 && run.fuel > 0) { run.fuel = Math.max(0, run.fuel - drain * dt); if (run.fuel <= 0) { G.banner = { t: 3, big: '탐조등이 꺼졌다!', small: '창고의 기름을 탐조등에 넣으세요 (E)' }; sfx.night(); } }
  if (G.phase === 'day' && G.phaseT > len - 20 && !G.duskWarned) { G.duskWarned = true; G.banner = { t: 3, big: '해가 진다', small: '탐조등 빛 안으로 돌아가세요!' }; sfx.night(); }
  if (G.phaseT >= len) {
    if (G.phase === 'day') {
      G.phase = 'night'; G.phaseT = 0; G.duskWarned = false; G.spawnT = 2; G.bossSpawned = false;
      G.banner = { t: 3, big: `${run.night}번째 밤`, small: red ? '붉은 밤 — 보스가 와요!' : '빛을 지켜요' };
      for (const z of G.zs) if (!z.guard && dist(z.x, z.y, GEN.x, GEN.y) < 450) z.toGen = true;
    } else return dawn();
  }
  if (G.phase === 'night') {
    // 밤 좀비
    G.spawnT -= dt;
    const cap = Math.min(80, Math.round((7 + run.night * 0.6) * d.count * (red ? 1.4 : 1)));
    const alive = G.zs.filter(z => z.toGen).length;
    if (G.spawnT <= 0 && alive < cap) {
      G.spawnT = Math.max(0.35, (3.4 - run.night * 0.03) / d.count / (red ? 1.6 : 1));
      const p = G.p, nearBase = dist(p.x, p.y, GEN.x, GEN.y) < 300;
      const cx = nearBase ? GEN.x : p.x, cy = nearBase ? GEN.y : p.y;
      const a = rand(0, Math.PI * 2), R = nearBase ? rand(300, 380) : rand(230, 290);
      const [x, y] = findSpawn(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      if (dist(x, y, p.x, p.y) > 170) { const z = spawnZ(pickType(run.night), x, y); z.toGen = true; }
    }
    if (red && !G.bossSpawned && G.phaseT > 10) { G.bossSpawned = true; spawnBoss(); }
  }
}
function dawn() {
  const run = G.run;
  if (G.bossE && !G.bossE.dead) { G.phaseT = G.diff.night - 0.01; if (!G.bossWait) { G.bossWait = true; G.banner = { t: 3, big: '보스를 쓰러뜨려야 아침이 와요', small: '' }; } return; }
  G.bossWait = false;
  const survived = run.night;
  run.night++;
  // 다음 아침 저장
  G.mode = 'dawn';
  G.dawnInfo = { night: survived, kills: G.nightKills };
  G.zs = G.zs.filter(z => z.guard); // 해가 뜨면 길거리 좀비는 흩어짐
  if (survived >= TOTAL_NIGHTS && !run.endless) { const m = loadMeta(); m.cleared = true; saveMeta(m); G.mode = 'ending'; clearRun(); return; }
  const m = loadMeta(); m.best = Math.max(m.best || 0, survived); saveMeta(m);
  G.dayStart = snap(run);
  if (survived % 10 === 0) { G.cp = snap(run); G.dawnInfo.cp = true; }
  persist();
}
export function persistNow() { persist(); }
export function nextMorning() { startDay(); }
export function continueEndless() { G.run.endless = true; G.dayStart = snap(G.run); G.cp = snap(G.run); persist(); startDay(); }
export function retry() {
  const mode = G.diff.death;
  if (mode === 'day') G.run = snap(G.dayStart);
  else { G.run = snap(G.cp); if (mode === 'cp-loss') for (const k of Object.keys(G.run.stock)) G.run.stock[k] = Math.floor(G.run.stock[k] / 2); }
  G.dayStart = snap(G.run); persist(); startDay();
}

// ---------- 메인 업데이트 ----------
export function update(dt, inp) {
  if (G.mode !== 'play') return;
  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  const p = G.p;
  G.run.time += dt;
  if (!p.dead) updatePlayer(dt, inp);
  else { G.deadT -= dt; if (G.deadT <= 0) { G.mode = 'dead'; return; } }
  // 길찾기 지도 (플레이어 쪽)
  G.flowT -= dt; if (G.flowT <= 0) { G.flowT = 0.5; G.pField = G.world.flowTo(Math.floor(p.x / TILE), Math.floor(p.y / TILE), G.pField); }
  G.leaders = G.zs.filter(z => !z.dead && z.d.buff);
  for (const z of G.zs) if (!z.dead) updateZ(z, dt);
  if (G.bossE && !G.bossE.dead) bossPattern(G.bossE, dt);
  G.zs = G.zs.filter(z => !z.dead);
  updateShadow(dt);
  updateAllies(dt);
  updateShots(dt);
  updateCycle(dt);
  // 탐험 기록 (지도)
  const ex = Math.floor(p.x / TILE), ey = Math.floor(p.y / TILE);
  for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const x = ex + i, y = ey + j; if (x >= 0 && y >= 0 && x < MAP && y < MAP && i * i + j * j < 81) G.explored[y * MAP + x] = 1; }
  // 카메라
  const look = 28;
  const tx = p.x - 240 + Math.cos(p.aim) * look, ty = p.y - 135 + Math.sin(p.aim) * look;
  G.cam.x += (tx - G.cam.x) * Math.min(1, dt * 6); G.cam.y += (ty - G.cam.y) * Math.min(1, dt * 6);
  G.cam.x = clamp(G.cam.x, 0, MAP * TILE - 480); G.cam.y = clamp(G.cam.y, 0, MAP * TILE - 270);
  G.shake = Math.max(0, G.shake - dt * 20);
  G.genHit = (G.genHit || 0) - dt;
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  G.comboPop = Math.max(0, (G.comboPop || 0) - dt * 4);
  G.shadowWarn = (G.shadowWarn || 0) - dt;
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
}
G.flashes = [];
