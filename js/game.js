// OUTLIVE 100 — 게임 핵심 (3D 판): 낮에는 기지 건설·생존자 구출, 밤에는 탐조등으로 몰려오는 좀비와 싸우기
import { TILE, MAP, TOTAL_NIGHTS, DIFFICULTY, ZOMBIES, BOSSES, MATS, PARTS, MELEES, LEGENDS, GUN_SLOTS, UPGRADES, PERKS, lightR, nightLen, STRUCTS, BUILD_R, MAX_LAMPS, ROLES, ROLE_ORDER, MAX_SURVIVORS, NAMES } from './data.js';
import { World, CENTER } from './world.js';
import { sfx } from './audio.js';

export const G = { mode: 'title', t: 0, flashes: [] };
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const snap = o => JSON.parse(JSON.stringify(o));
export const GEN = { x: CENTER, y: CENTER };

// ---------- 저장 ----------
const SAVE = 'o100x3d_run', META = 'o100x_meta';
export function loadMeta() { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch (e) { return {}; } }
export function saveMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) { } }
export function hasSave() { try { return !!localStorage.getItem(SAVE); } catch (e) { return false; } }
function persist() { try { localStorage.setItem(SAVE, JSON.stringify({ cp: G.cp, dayStart: G.dayStart })); } catch (e) { } }
export function clearRun() { try { localStorage.removeItem(SAVE); } catch (e) { } }
export function loadRun() { try { const s = JSON.parse(localStorage.getItem(SAVE)); G.cp = s.cp; G.dayStart = s.dayStart; G.run = snap(s.dayStart); return true; } catch (e) { return false; } }
export function resume() { if (G.run.phase === 'night') startNight(); else startDay(); }

export function newRun(diffKey) {
  G.run = { diffKey, seed: randi(1, 1e9), night: 1, mats: { scrap: 0, powder: 0, wire: 0, crystal: 0 },
    own: { body: ['pistol'], barrel: ['std'], ammo: ['normal'], att: ['none'], melee: ['bat'] },
    guns: [{ body: 'pistol', barrel: 'std', ammo: 'normal', att: 'none' }, null, null], melee: 'bat', wpn: 0, up: {}, perks: {}, lvl: 1, xp: 0, kills: 0, best: 0, time: 0,
    phase: 'day', structs: [], survivors: [], nextSid: 1 };
  G.run.mats.scrap = 150;
  G.cp = snap(G.run); G.dayStart = snap(G.run); persist();
}

// ---------- 능력치 ----------
const U = k => G.run.up[k] || 0, P = k => G.run.perks[k] || 0;
export function stat() {
  return {
    hpMax: 100 + 20 * U('vest') + 25 * P('heart'), speed: 82 * (1 + 0.08 * U('boots')) * (1 + 0.1 * P('boots')),
    dmg: (1 + 0.1 * U('dmg')) * (1 + 0.15 * P('power')), rate: 1 / (1 + 0.12 * P('rapid')), mag: 1 + 0.35 * P('mag'), reload: Math.pow(0.75, P('reload')),
    crit: 0.06 + 0.08 * P('crit'), rollCd: 0.8 * (1 - 0.1 * U('boots')) * Math.pow(0.75, P('roll')), magnet: 40 * (1 + 0.9 * P('magnet')),
    genMax: 300 + 150 * U('armor'), lightR: lightR(U('light')), nades: 2 + U('nade') + 2 * P('nade'), nadeR: 50 * (1 + 0.2 * P('nade')), torchLen: 120,
  };
}
// ---------- 조립식 총 ----------
const KINDS = ['body', 'barrel', 'ammo', 'att'];
export function legendOf(g) { return g ? LEGENDS.find(L => KINDS.every(k => !L[k] || L[k] === g[k])) || null : null; }
export function gunName(g) {
  if (!g) return '비어 있음';
  const L = legendOf(g); if (L) return L.ko;
  return [PARTS.ammo[g.ammo].pre, PARTS.barrel[g.barrel].pre, PARTS.body[g.body].ko].filter(Boolean).join(' ');
}
export function gunStat(g) {
  const b = PARTS.body[g.body], br = PARTS.barrel[g.barrel], am = PARTS.ammo[g.ammo], at = PARTS.att[g.att], L = legendOf(g) || {};
  return {
    ko: gunName(g), legend: L.ko ? L : null, body: g.body, len: b.len,
    dmg: b.dmg * (br.dmg || 1) * (L.dmg || 1), rate: b.rate * (br.rate || 1) * (am.rate || 1) * (L.rate || 1),
    mag: Math.max(1, Math.round(b.mag * (br.mag || 1) * (at.mag || 1))), reload: b.reload * (at.reload || 1),
    spread: b.spread * (br.spread || 1) * (at.spread || 1), speed: b.speed * (br.speed || 1) * (L.speed || 1),
    pellets: b.pellets ? b.pellets + (L.pellets || 0) : 0, extra: br.extra || 0, knock: b.knock || 40,
    pierce: (b.pierce || 1) + (am.pierce || 0), ap: g.ammo === 'ap', blast: b.blast ? b.blast * (L.blast || 1) : 0, flame: !!b.flame,
    slow: L.noslow ? 0 : b.slow || 0, crit: at.crit || 0, vamp: (at.vamp || 0) + (L.vamp || 0),
    burn: g.ammo === 'fire', shock: g.ammo === 'shock' ? 2 + (L.chain || 0) : 0, boomAmmo: g.ammo === 'boom' ? 20 * (L.blast || 1) : 0, ice: g.ammo === 'ice',
  };
}
export function curW() {
  const r = G.run, g = r.wpn === 'm' ? null : r.guns[r.wpn];
  return g ? gunStat(g) : { ...MELEES[r.melee], melee: true, id: r.melee };
}
export function slotList() { const r = G.run, l = []; r.guns.forEach((g, i) => { if (g) l.push(i); }); l.push('m'); return l; }
export function magSize(slot) { const g = slot === 'm' ? null : G.run.guns[slot]; return g ? Math.round(gunStat(g).mag * stat().mag) : 0; }
export const canPay = c => !c || Object.entries(c).every(([k, v]) => (G.run.mats[k] || 0) >= v);
function pay(c) { for (const [k, v] of Object.entries(c || {})) G.run.mats[k] -= v; }
export function craftPart(kind, id) {
  const run = G.run, def = kind === 'melee' ? MELEES[id] : PARTS[kind][id];
  if (run.own[kind].includes(id)) return null;
  if (!canPay(def.cost)) return '재료가 부족해요';
  pay(def.cost); run.own[kind].push(id); sfx.craft(); persistShop(); return null;
}
export function setPart(slot, kind, id) {
  const run = G.run;
  if (kind === 'melee') { if (run.own.melee.includes(id)) run.melee = id; persistShop(); return null; }
  if (!run.own[kind].includes(id)) return null;
  const g = run.guns[slot] || (run.guns[slot] = { body: 'pistol', barrel: 'std', ammo: 'normal', att: 'none' });
  const was = legendOf(g); g[kind] = id; sfx.cock();
  const L = legendOf(g); let msg = null;
  if (L && L !== was) {
    const m = loadMeta(); m.legends = m.legends || []; const isNew = !m.legends.includes(L.id);
    if (isNew) { m.legends.push(L.id); saveMeta(m); } sfx.level();
    msg = `★ 전설 무기${isNew ? ' 발견' : ''}! 「${L.ko}」 — ${L.desc}`;
  }
  persistShop(); return msg;
}
export function clearSlot(slot) { const run = G.run; if (slot === 0) return; run.guns[slot] = null; if (run.wpn === slot) run.wpn = 0; persistShop(); }
export function genLightR() { return G.genHp > 0 ? stat().lightR : 36; }
export const LAMP_R = 72;
export function inLight(x, y, pad = 0) {
  if (G.phase === 'day') return false;
  if (dist(x, y, GEN.x, GEN.y) < genLightR() + pad) return true;
  if (G.lamps) for (const l of G.lamps) if (dist(x, y, l.x, l.y) < LAMP_R + pad) return true;
  return false;
}
export const upCost = id => UPGRADES[id].base + UPGRADES[id].step * U(id);

// ---------- 공통 준비 ----------
function ensureWorld() {
  const run = G.run;
  G.diff = DIFFICULTY[run.diffKey];
  if (!G.world || G.world.seed !== run.seed) { G.world = new World(run.seed); G.world.paint(); G.explored = new Uint8Array(MAP * MAP); G.worldVer = (G.worldVer || 0) + 1; }
  run.structs ||= []; run.survivors ||= []; run.nextSid ||= 1;
  applyStructs();
}
function resetActors() {
  const st = stat();
  G.p = { x: CENTER + 8, y: CENTER + 40, vx: 0, vy: 0, face: 1, dir: 'down', aim: -Math.PI / 2, inv: 0, roll: 0, rollCd: 0, rx: 0, ry: 0, atkCd: 0, swing: 0, reload: 0, frame: 0, anim: 0, hurtT: 0, dead: false, recoil: 0, r: 5, hp: st.hpMax, mvA: Math.PI / 2 };
  const run = G.run;
  if (run.wpn !== 'm' && !run.guns[run.wpn]) run.wpn = slotList()[0];
  G.mag = {}; run.guns.forEach((g, i) => { if (g) G.mag[i] = magSize(i); });
  G.nades = st.nades; G.genHp = st.genMax;
  G.zs = []; G.bullets = []; G.eshots = []; G.items = []; G.parts = []; G.nums = []; G.gas = []; G.decals = []; G.nadesL = []; G.flashes = []; G.booms = [];
  G.shadow = null; G.bossE = null; G.bossSpawned = false; G.rescue = []; G.lost = [];
  G.shake = 0; G.hitstop = 0; G.slow = 0; G.combo = 0; G.comboT = 0; G.flowT = 0; G.levelUps = 0; G.bossWeak = false; G.warned = false; G.endT = 0;
  G.nightKills = 0; G.nightMats = { scrap: 0, powder: 0, wire: 0, crystal: 0 }; G.pField = null;
  G.allies = run.survivors.map((s, i) => makeAlly(s, i));
  G.cam = { x: G.p.x, y: G.p.y };
}
function makeAlly(s, i) {
  const a = i * 2.39996 + 0.4, R = s.role === 'gunner' ? 40 + (i % 2) * 8 : 26 + (i % 3) * 6;
  const px = GEN.x + Math.cos(a) * R, py = GEN.y + Math.sin(a) * R;
  return { s, x: px, y: py, post: [px, py], r: 5, vx: 0, vy: 0, hp: allyMax(), cd: Math.random(), aim: a + Math.PI, anim: 0, flash: 0 };
}
export const allyMax = () => 60 + 2 * Math.min(100, G.run.night);

// ---------- 낮 시작 (건설 · 구출) ----------
export function startDay() {
  const run = G.run;
  run.phase = 'day'; G.phase = 'day';
  ensureWorld(); resetActors();
  G.phaseT = 0; G.len = 1; G.red = false; G.spawnT = 2; G.build = null;
  // 오늘 구할 생존자
  const room = MAX_SURVIVORS - run.survivors.length;
  const n = Math.min(room, run.night <= 2 ? 1 : Math.random() < 0.35 ? 2 : 1);
  for (let k = 0; k < n; k++) placeRescue(run.night === 1 && k === 0);
  // 낮에 돌아다니는 좀비
  const cnt = Math.min(22, 7 + Math.floor(run.night / 5));
  for (let k = 0; k < cnt; k++) { const a = rand(0, 6.28), R = rand(260, 820); const [x, y] = findSpawn(GEN.x + Math.cos(a) * R, GEN.y + Math.sin(a) * R); if (dist(x, y, GEN.x, GEN.y) > 230) spawnZ(pickType(Math.max(1, run.night - 2)), x, y); }
  G.banner = { t: 3.5, big: run.night === 1 ? '첫 번째 아침' : `${run.night}번째 날 아침`, small: G.rescue.length ? '기지를 짓고, 생존자를 구해 오세요!' : '기지를 정비하고 밤을 준비하세요' };
  G.mode = 'play';
  sfx.day();
}
function placeRescue(near) {
  const w = G.world, run = G.run;
  for (let tries = 0; tries < 200; tries++) {
    const a = rand(0, 6.28), R = near ? rand(260, 330) : rand(380, 800);
    const tx = Math.floor((GEN.x + Math.cos(a) * R) / TILE), ty = Math.floor((GEN.y + Math.sin(a) * R) / TILE);
    if (!w.inb(tx, ty) || w.solid[w.i(tx, ty)] || !(G.genField[w.i(tx, ty)] >= 0)) continue;
    const x = tx * TILE + 8, y = ty * TILE + 8;
    if (G.rescue.some(r => dist(r.x, r.y, x, y) < 200)) continue;
    const used = run.survivors.map(s => s.name).concat(G.rescue.map(r => r.s.name));
    const role = near ? 'gunner' : ROLE_ORDER[randi(0, ROLE_ORDER.length - 1)];
    const name = NAMES.filter(nm => !used.includes(nm))[randi(0, 9)] || '이름 없음';
    const r = { s: { id: run.nextSid++, name, role }, x, y, r: 5, vx: 0, vy: 0, hp: allyMax(), state: 'wait', anim: 0, flash: 0, aim: 0 };
    G.rescue.push(r);
    const guards = near ? 2 : 3 + Math.floor(run.night / 12);
    for (let k = 0; k < guards; k++) { const [gx, gy] = findSpawn(x + rand(-60, 60), y + rand(-60, 60)); spawnZ(pickType(Math.max(1, run.night - 1)), gx, gy); }
    return;
  }
}

// ---------- 밤 시작 ----------
export function startNight() {
  const run = G.run;
  run.phase = 'night'; G.phase = 'night';
  ensureWorld();
  G.dayStart = snap(run); persist();
  resetActors();
  G.phaseT = 0; G.len = nightLen(run.night); G.red = run.night % 10 === 0;
  G.spawnT = 1.5; G.dark = 0.88;
  G.banner = { t: 3, big: `${run.night}번째 밤`, small: G.red ? '붉은 밤 — 보스가 온다!' : run.night === 1 ? '탐조등으로 몰려오는 좀비를 막아라!' : `${Math.round(G.len)}초 버티기` };
  G.mode = 'play';
  sfx.night();
}

// ---------- 설치물 ----------
export function applyStructs() {
  const run = G.run, w = G.world;
  w.rebuildSolid(run.structs);
  G.structAt = new Map(); for (const s of run.structs) G.structAt.set(w.i(s.tx, s.ty), s);
  G.lamps = run.structs.filter(s => s.type === 'lamp').map(s => ({ x: s.tx * TILE + 8, y: s.ty * TILE + 8, s }));
  G.genField = w.flowTo(61, 61, G.genField); G.pField = null; G.flowT = 0;
  G.structVer = (G.structVer || 0) + 1;
}
const engineers = () => (G.allies || []).filter(a => a.s.role === 'engineer').length;
export function structCost(type) {
  const c = STRUCTS[type].cost, k = engineers() ? 0.8 : 1, o = {};
  for (const [m, v] of Object.entries(c)) o[m] = Math.max(1, Math.round(v * k));
  return o;
}
export function buildCheck(type, tx, ty) {
  const w = G.world, run = G.run;
  if (!w.inb(tx, ty)) return '여긴 지을 수 없어요';
  const gx = GEN.x / TILE, gy = GEN.y / TILE;
  if (Math.hypot(tx + 0.5 - gx, ty + 0.5 - gy) > BUILD_R) return '탐조등에서 너무 멀어요';
  if (G.structAt.has(w.i(tx, ty))) return '이미 설치물이 있어요';
  if (w.solid[w.i(tx, ty)]) return '막힌 칸이에요';
  if (tx >= 60 && tx <= 63 && ty >= 60 && ty <= 63) return '탐조등에 너무 붙었어요';
  if (STRUCTS[type].solid) {
    const p = G.p, cx = tx * TILE + 8, cy = ty * TILE + 8;
    if (Math.abs(p.x - cx) < 14 && Math.abs(p.y - cy) < 14) return '내가 서 있는 칸이에요';
    if (G.allies.some(a => Math.abs(a.x - cx) < 12 && Math.abs(a.y - cy) < 12)) return '생존자가 서 있어요';
  }
  if (type === 'lamp' && G.lamps.length >= MAX_LAMPS) return `조명탑은 ${MAX_LAMPS}개까지예요`;
  if (!canPay(structCost(type))) return '재료가 부족해요';
  return null;
}
export function buildAt(type, tx, ty) {
  const err = buildCheck(type, tx, ty); if (err) { sfx.block(); return err; }
  pay(structCost(type));
  G.run.structs.push({ type, tx, ty, hp: STRUCTS[type].hp });
  applyStructs(); sfx.craft(); persistShop();
  for (let i = 0; i < 8; i++) G.parts.push({ x: tx * TILE + 8, y: ty * TILE + 8, vx: rand(-60, 60), vy: rand(-60, 60), t: 0.4, col: '#c8b8a0', fr: 5 });
  return null;
}
export function removeAt(tx, ty) {
  const w = G.world, s = G.structAt.get(w.i(tx, ty)); if (!s) return '철거할 게 없어요';
  const c = STRUCTS[s.type].cost, k = s.hp / STRUCTS[s.type].hp * 0.5;
  for (const [m, v] of Object.entries(c)) G.run.mats[m] += Math.floor(v * k);
  G.run.structs = G.run.structs.filter(o => o !== s);
  applyStructs(); sfx.break(); persistShop();
  return null;
}
export function structAtTile(tx, ty) { return G.structAt?.get(G.world.i(tx, ty)) || null; }
function hurtStruct(s, dmg) {
  s.hp -= dmg; s.hit = 0.15;
  if (s.hp <= 0) destroyStruct(s);
  else if (Math.random() < 0.3) sfx.wood();
}
function destroyStruct(s) {
  if (s.gone) return; s.gone = true;
  G.run.structs = G.run.structs.filter(o => o !== s);
  const x = s.tx * TILE + 8, y = s.ty * TILE + 8;
  for (let i = 0; i < 14; i++) G.parts.push({ x, y, vx: rand(-120, 120), vy: rand(-120, 120), t: rand(0.3, 0.7), col: s.type === 'barricade' ? '#8a6a44' : '#8a8a92', fr: 4 });
  sfx.break(); G.shake = Math.max(G.shake, 2);
  applyStructs();
}
function updateStructs(dt) {
  const n = G.run.night;
  for (const s of G.run.structs) {
    if (s.gone) continue;
    s.hit = (s.hit || 0) - dt; s.cd = (s.cd || 0) - dt;
    const x = s.tx * TILE + 8, y = s.ty * TILE + 8;
    if (s.type === 'turret') {
      if (s.cd > 0) continue;
      let best = null, bd = 150; for (const z of G.zs) { if (z.dead) continue; const d = dist(x, y, z.x, z.y); if (d < bd) { bd = d; best = z; } }
      if (!best) { s.cd = 0.2; continue; }
      s.cd = 0.32; s.a = Math.atan2(best.y - y, best.x - x);
      G.bullets.push({ x, y, vx: Math.cos(s.a) * 460, vy: Math.sin(s.a) * 460, dmg: 12 * (1 + 0.025 * n) * (1 + 0.1 * U('dmg')), pierce: 1, life: 0.45, knock: 30, hit: new Set(), col: '#ffe08a' });
      G.flashes.push({ x: x + Math.cos(s.a) * 8, y: y + Math.sin(s.a) * 8, t: 0.05 }); sfx.smg();
    } else if (s.type === 'spikes') {
      if (s.cd > 0) continue;
      let hit = false;
      for (const z of G.zs) if (!z.dead && Math.abs(z.x - x) < 10 && Math.abs(z.y - y) < 10) { hurtZ(z, 10 * (1 + 0.03 * n), 0, 0, { quiet: true }); z.slowT = Math.max(z.slowT || 0, 0.5); hit = true; }
      if (hit) { s.cd = 0.4; hurtStruct(s, 5); } else s.cd = 0.1;
    } else if (s.type === 'mine') {
      if (G.zs.some(z => !z.dead && dist(z.x, z.y, x, y) < 11)) { destroyStruct(s); explode(x, y, 52, 160 * (1 + 0.03 * n)); }
    }
  }
}

// ---------- 생존자 ----------
function updateAllies(dt) {
  const n = G.run.night, p = G.p, night = G.phase === 'night';
  for (const a of G.allies) {
    a.cd -= dt; a.flash -= dt;
    // 자리로 돌아가기
    const [px, py] = a.post, dp = dist(a.x, a.y, px, py);
    let mx = 0, my = 0;
    if (dp > 4) { mx = (px - a.x) / dp; my = (py - a.y) / dp; }
    a.vx += (mx * 55 - a.vx) * Math.min(1, dt * 8); a.vy += (my * 55 - a.vy) * Math.min(1, dt * 8);
    moveC(a, dt);
    a.moving = dp > 4; if (a.moving) { a.anim += dt * 8; a.aim = Math.atan2(my, mx); }
    if (!night) continue;
    const role = a.s.role;
    if (role === 'gunner' && a.cd <= 0) {
      let best = null, bd = 170; for (const z of G.zs) { if (z.dead) continue; const d = dist(a.x, a.y, z.x, z.y); if (d < bd && los(a.x, a.y, z.x, z.y)) { bd = d; best = z; } }
      if (best) {
        a.cd = 0.45; a.aim = Math.atan2(best.y - a.y, best.x - a.x);
        G.bullets.push({ x: a.x, y: a.y - 3, vx: Math.cos(a.aim) * 480, vy: Math.sin(a.aim) * 480, dmg: 11 * (1 + 0.03 * n), pierce: 1, life: 0.45, knock: 40, hit: new Set(), col: '#ffd0a0' });
        G.flashes.push({ x: a.x + Math.cos(a.aim) * 8, y: a.y + Math.sin(a.aim) * 8, t: 0.05 }); sfx.gun();
      } else a.cd = 0.2;
    }
    if (role === 'medic') {
      if (!p.dead && dist(a.x, a.y, p.x, p.y) < 90) { const mx2 = stat().hpMax; if (p.hp < mx2) { p.hp = Math.min(mx2, p.hp + 4 * dt); if (Math.random() < dt * 4) G.parts.push({ x: p.x + rand(-5, 5), y: p.y, vx: 0, vy: -20, t: 0.6, col: '#7fe07a', fr: 1, h: 10 }); } }
      for (const o of G.allies) if (o.hp < allyMax() && dist(a.x, a.y, o.x, o.y) < 90) o.hp = Math.min(allyMax(), o.hp + 3 * dt);
    }
    if (role === 'engineer') {
      let best = null, bd = 130; for (const s of G.run.structs) { const mx2 = STRUCTS[s.type].hp; if (s.hp >= mx2 || s.type === 'mine') continue; const d = dist(a.x, a.y, s.tx * TILE + 8, s.ty * TILE + 8); if (d < bd) { bd = d; best = s; } }
      if (best) { best.hp = Math.min(STRUCTS[best.type].hp, best.hp + 10 * dt); a.fix = best; } else a.fix = null;
    }
  }
}
function hurtAlly(a, dmg, fx, fy) {
  a.hp -= dmg; a.flash = 0.12; sfx.hurt();
  for (let i = 0; i < 5; i++) G.parts.push({ x: a.x, y: a.y - 4, vx: rand(-80, 80), vy: rand(-80, 80), t: 0.35, col: '#c8303a', fr: 5 });
  if (a.hp <= 0) {
    a.dead = true;
    G.allies = G.allies.filter(o => o !== a); G.rescue = G.rescue.filter(o => o !== a);
    G.run.survivors = G.run.survivors.filter(o => o.id !== a.s.id);
    G.lost.push(a.s); G.parts.push({ corpse: true, type: 'ally', role: a.s.role, x: a.x, y: a.y, t: 8, sc: 1, face: 1 });
    G.banner = { t: 2.5, big: `${a.s.name}(${ROLES[a.s.role].ko})이(가) 쓰러졌다…`, small: '' };
  }
}
function updateRescue(dt) {
  const p = G.p;
  for (const r of G.rescue) {
    r.flash -= dt;
    const d = dist(r.x, r.y, p.x, p.y);
    if (r.state === 'wait') {
      r.anim += dt * 2; r.aim = Math.atan2(p.y - r.y, p.x - r.x);
      if (d < 22 && !p.dead) { r.state = 'follow'; sfx.pickup(); G.banner = { t: 2.5, big: `${r.s.name} (${ROLES[r.s.role].ko})`, small: '"고마워요! 기지까지 따라갈게요!"' }; }
      continue;
    }
    // 따라오기
    let mx = 0, my = 0;
    if (d > 24) {
      const dir = d < 70 && los(r.x, r.y, p.x, p.y) ? [(p.x - r.x) / d, (p.y - r.y) / d] : flowDir(G.pField, r.x, r.y);
      if (dir) { mx = dir[0]; my = dir[1]; }
    }
    const sp = stat().speed * 0.95;
    r.vx += (mx * sp - r.vx) * Math.min(1, dt * 8); r.vy += (my * sp - r.vy) * Math.min(1, dt * 8);
    moveC(r, dt);
    r.moving = Math.abs(r.vx) + Math.abs(r.vy) > 8; if (r.moving) { r.anim += dt * 8; r.aim = Math.atan2(r.vy, r.vx); }
    if (dist(r.x, r.y, GEN.x, GEN.y) < 110) {
      r.joined = true; G.run.survivors.push(r.s);
      const a = makeAlly(r.s, G.allies.length); a.x = r.x; a.y = r.y; a.hp = r.hp; G.allies.push(a);
      G.banner = { t: 3, big: `${r.s.name} 합류!`, small: `${ROLES[r.s.role].ko}: ${ROLES[r.s.role].desc}` }; sfx.level(); gainXp(15);
      persistShop();
    }
  }
  G.rescue = G.rescue.filter(r => !r.joined);
}
export function endDay() { if (G.phase !== 'day') return; startNight(); }

export function pickType(night) {
  const pool = Object.entries(ZOMBIES).filter(([, z]) => z.from <= night && z.w > 0);
  let sum = 0; for (const [, z] of pool) sum += z.w;
  let v = Math.random() * sum; for (const [k, z] of pool) { v -= z.w; if (v <= 0) return k; }
  return 'wanderer';
}

// ---------- 좀비 ----------
export function spawnZ(type, x, y, opt = {}) {
  const d = ZOMBIES[type] || ZOMBIES.wanderer, night = G.run.night;
  const hp = d.hp * G.diff.zhp * (1 + Math.min(night, 100) * 0.025) * (night > 100 ? 1 + (night - 100) * 0.03 : 1);
  const z = { type, d, x, y, vx: 0, vy: 0, hp, maxHp: hp, r: type === 'fat' ? 7 : type === 'crawler' ? 5 : 6, sc: 1, face: 1, dir: 'down', anim: rand(0, 3), frame: 0, atk: 0, atkCd: rand(0.3, 1), flash: 0, stun: 0, t: rand(0, 6), spCd: rand(2, 5), speedMul: rand(0.9, 1.12), burn: 0, ...opt };
  G.zs.push(z);
  return z;
}

export function hurtZ(z, dmg, kx = 0, ky = 0, o = {}) {
  if (z.dead) return;
  if (z.d.armor && !o.pierce && !o.boom) dmg *= 1 - z.d.armor;
  if (o.ice) z.slowT = z.boss ? 0.8 : 2;
  if (inLight(z.x, z.y)) dmg *= 1 + 0.04 * U('light') + 0.1;
  if (z.boss && G.phaseT >= G.len) dmg *= 3; // 새벽빛에 약해진 보스
  z.hp -= dmg; z.flash = 0.08;
  const heavy = z.boss ? 0.08 : z.d.heavy ? 0.35 : 1;
  z.vx += kx * heavy; z.vy += ky * heavy;
  if (!o.quiet) num(z.x + rand(-3, 3), z.y - 14, String(Math.round(dmg)), o.crit ? '#ffd84a' : '#fff', o.crit);
  if (!o.quiet) sfx.zhit();
  const col = z.type === 'plague' ? '#9ab83a' : '#8a2a2a';
  for (let i = 0; i < (o.quiet ? 1 : 4); i++) G.parts.push({ x: z.x, y: z.y - 4, vx: (kx ? Math.sign(kx) * rand(20, 110) : rand(-60, 60)), vy: (ky ? Math.sign(ky) * rand(20, 110) : rand(-60, 60)), t: rand(0.25, 0.5), col, fr: 4 });
  if (o.burn) z.burn = 2.5;
  if (z.hp <= 0) killZ(z, o);
}
function killZ(z, o = {}) {
  z.dead = true;
  const run = G.run;
  run.kills++; G.nightKills++;
  G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 2.5; G.comboPop = 1; run.best = Math.max(run.best || 0, G.combo);
  if (P('vamp') || o.vamp) G.p.hp = Math.min(stat().hpMax, G.p.hp + P('vamp') + (o.vamp || 0));
  G.parts.push({ corpse: true, type: z.type, x: z.x, y: z.y, t: 8, sc: z.sc, face: z.face });
  for (let i = 0; i < 12; i++) G.parts.push({ x: z.x, y: z.y - 4, vx: rand(-130, 130), vy: rand(-130, 130), t: rand(0.3, 0.6), col: z.type === 'plague' ? '#9ab83a' : '#7a2424', fr: 5 });
  G.decals.push({ x: z.x, y: z.y, r: rand(4, 8) * z.sc, col: z.type === 'plague' ? 'rgba(120,150,40,0.5)' : 'rgba(110,20,20,0.5)', t: 60 });
  if (z.d.gas) G.gas.push({ x: z.x, y: z.y, r: 26, t: 4 });
  if (P('boom') && !o.boom && Math.random() < 0.12 * P('boom')) explode(z.x, z.y, 36, 40 * stat().dmg);
  const sc = Math.max(1, Math.round((z.boss ? 150 : z.d.hp / 20) * G.diff.coin)), k = Math.min(sc, 8);
  for (let i = 0; i < k; i++) drop('scrap', Math.ceil(sc / k), z.x, z.y);
  const tough = z.type === 'police' || z.type === 'soldier' || z.type === 'fat';
  if (z.boss) { drop('powder', 25, z.x, z.y); drop('wire', 25, z.x, z.y); drop('crystal', 3, z.x, z.y); }
  else {
    if (Math.random() < (tough ? 0.45 : 0.1)) drop('powder', tough ? randi(1, 3) : 1, z.x, z.y);
    if (Math.random() < (z.type === 'drowned' || z.type === 'screamer' ? 0.5 : 0.1)) drop('wire', randi(1, 2), z.x, z.y);
    if (Math.random() < (z.type === 'leader' ? 1 : 0.004)) drop('crystal', 1, z.x, z.y);
  }
  if (Math.random() < (z.boss ? 1 : 0.025)) G.items.push({ res: 'med', x: z.x, y: z.y, vx: rand(-40, 40), vy: rand(-40, 40), t: 0 });
  if (Math.random() < (z.type === 'soldier' ? 0.3 : 0.02)) G.items.push({ res: 'nade', x: z.x, y: z.y, vx: rand(-40, 40), vy: rand(-40, 40), t: 0 });
  gainXp(z.boss ? 80 : Math.max(1, Math.round(z.d.hp / 18)));
  if (z.boss) bossDown(z);
}
function drop(res, v, x, y) { G.items.push({ res, v, x, y, vx: rand(-80, 80), vy: rand(-80, 80), t: 0 }); }
export function gainXp(n) { const run = G.run; run.xp += n; while (run.xp >= xpNeed()) { run.xp -= xpNeed(); run.lvl++; G.levelUps++; sfx.level(); } }
export function xpNeed() { return 10 + G.run.lvl * 8; }
export function perkChoices() {
  const keys = Object.keys(PERKS).filter(k => P(k) < PERKS[k].max);
  for (let i = keys.length - 1; i > 0; i--) { const j = randi(0, i); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  return keys.slice(0, 3);
}
export function takePerk(k) {
  G.run.perks[k] = P(k) + 1;
  if (k === 'heart') G.p.hp = stat().hpMax;
  if (k === 'nade') G.nades += 2;
  if (k === 'mag') G.run.guns.forEach((g, i) => { if (g) G.mag[i] = magSize(i); });
}

function updateZ(z, dt) {
  const p = G.p, day = G.phase === 'day';
  z.t += dt; z.flash -= dt; z.atkCd -= dt; z.spCd -= dt; if (z.slowT > 0) z.slowT -= dt;
  if (z.burn > 0) { z.burn -= dt; z.burnT = (z.burnT || 0) - dt; if (z.burnT <= 0) { z.burnT = 0.3; hurtZ(z, 4 * stat().dmg, 0, 0, { quiet: true }); if (Math.random() < 0.7) G.parts.push({ x: z.x + rand(-4, 4), y: z.y - rand(0, 10), vx: 0, vy: -30, t: 0.4, col: '#ff9a3a', fr: 1 }); } if (z.dead) return; }
  if (z.stun > 0) { z.stun -= dt; z.vx *= 0.85; z.vy *= 0.85; moveC(z, dt); return; }
  const dp = dist(z.x, z.y, p.x, p.y);
  // 목표: 가까운 플레이어 > 가까운 생존자 > 탐조등(밤) / 어슬렁(낮)
  const range = z.boss ? 80 : day ? 110 : 150;
  let tgt = null, td = 1e9;
  if (!p.dead && (dp < range || (z.aggro || 0) > z.t)) { tgt = p; td = dp; }
  if (!tgt || td > 40) for (const a of G.allies.concat(G.rescue)) { const d = dist(z.x, z.y, a.x, a.y); if (d < 70 && d < td) { tgt = a; td = d; } }
  let mx = 0, my = 0;
  if (tgt) {
    if (td < 90 && los(z.x, z.y, tgt.x, tgt.y)) { mx = (tgt.x - z.x) / (td || 1); my = (tgt.y - z.y) / (td || 1); }
    else { const dir = flowDir(tgt === p ? G.pField : null, z.x, z.y); if (dir) { mx = dir[0]; my = dir[1]; } else { mx = (tgt.x - z.x) / (td || 1); my = (tgt.y - z.y) / (td || 1); } }
  } else if (!day) {
    const dir = flowDir(G.genField, z.x, z.y); if (dir) { mx = dir[0]; my = dir[1]; } else { const d = dist(z.x, z.y, GEN.x, GEN.y) || 1; mx = (GEN.x - z.x) / d; my = (GEN.y - z.y) / d; }
  } else {
    // 낮: 천천히 어슬렁
    if (!z.wx || z.t > (z.wt || 0)) { z.wx = z.x + rand(-60, 60); z.wy = z.y + rand(-60, 60); z.wt = z.t + rand(3, 7); }
    const d = dist(z.x, z.y, z.wx, z.wy); if (d > 6) { mx = (z.wx - z.x) / d * 0.4; my = (z.wy - z.y) / d * 0.4; }
  }
  // 설치물이 길을 막으면 부순다
  let reach = false, sTgt = null;
  if (mx || my) {
    const ml = Math.hypot(mx, my) || 1, ax = z.x + mx / ml * (z.r + 7), ay = z.y + my / ml * (z.r + 7);
    const w = G.world, tx = Math.floor(ax / TILE), ty = Math.floor(ay / TILE);
    if (w.inb(tx, ty) && w.solid[w.i(tx, ty)] === 3) { sTgt = G.structAt.get(w.i(tx, ty)); if (sTgt) reach = true; }
  }
  const genT = !tgt && !day && !sTgt;
  if (tgt && td < z.r + 9) reach = true;
  if (genT && dist(z.x, z.y, GEN.x, GEN.y) < 22 + z.r && G.genHp > 0) reach = true;
  if (z.d.spit && dp < 140 && dp > 45 && !p.dead) { mx *= 0.2; my *= 0.2; if (z.spCd <= 0) { z.spCd = rand(2.2, 3.2); const a = Math.atan2(p.y - z.y, p.x - z.x); G.eshots.push({ x: z.x, y: z.y - 4, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, dmg: 8, t: 1.6 }); sfx.glass(); } }
  if (z.d.scream && z.spCd <= 0 && dp < 220) { z.spCd = 7; sfx.scream(); G.parts.push({ ring: true, x: z.x, y: z.y, t: 0.7, r: 6 }); if (G.zs.length < 90) for (let i = 0; i < 2; i++) spawnZ('wanderer', z.x + rand(-30, 30), z.y + rand(-30, 30)).aggro = z.t + 8; }
  if (z.atk > 0) {
    z.atk -= dt; mx = my = 0;
    if (z.atk <= 0) {
      z.atkCd = 1;
      const dmg = z.d.dmg * G.diff.zdmg * (z.boss ? 2.2 : 1);
      const t = z.atkT;
      if (t && t.type && t.tx !== undefined) { if (!t.gone) hurtStruct(t, dmg * (z.d.heavy || z.boss ? 2.5 : 1.2)); }
      else if (t === p) { if (dist(z.x, z.y, p.x, p.y) < z.r + 13) hurtP(dmg, z.x, z.y); }
      else if (t && t.s) { if (!t.dead && dist(z.x, z.y, t.x, t.y) < z.r + 13) hurtAlly(t, dmg, z.x, z.y); }
      else if (t === 'gen' && dist(z.x, z.y, GEN.x, GEN.y) < 28 + z.r) hurtGen(dmg * (z.d.heavy || z.boss ? 1.6 : 0.6));
    }
  } else if (reach && z.atkCd <= 0 && z.d.dmg > 0) { z.atk = 0.4; z.atkT = sTgt || tgt || 'gen'; }
  let buff = 1; for (const l of G.leaders) if (l !== z && dist(l.x, l.y, z.x, z.y) < 90) buff = 1.35;
  const sp = z.d.sp * z.speedMul * buff * (inLight(z.x, z.y) ? 0.8 : 1) * (G.genHp <= 0 && !day ? 1.2 : 1) * (z.boss ? 1.3 : 1) * (z.slowT > 0 ? 0.45 : 1) * (day ? 0.8 : 1);
  if (reach && !z.atk) { mx *= 0.2; my *= 0.2; }
  for (const o of G.zs) { if (o === z || o.dead) continue; const dx = z.x - o.x, dy = z.y - o.y, d2 = dx * dx + dy * dy, rr = z.r + o.r; if (d2 < rr * rr && d2 > 0.01) { const d = Math.sqrt(d2); z.x += dx / d * (rr - d) * 0.3; z.y += dy / d * (rr - d) * 0.3; } }
  z.vx += (mx * sp - z.vx) * Math.min(1, dt * 8); z.vy += (my * sp - z.vy) * Math.min(1, dt * 8);
  moveC(z, dt);
  if (Math.abs(z.vx) + Math.abs(z.vy) > 5) { z.anim += dt * 6; z.frame = 1 + (Math.floor(z.anim) % 2); setDir(z, z.vx, z.vy); z.face2 = Math.atan2(z.vy, z.vx); } else z.frame = 0;
  if (z.atk > 0 && z.atkT) { const t = z.atkT, tx = t === 'gen' ? GEN.x : t.tx !== undefined ? t.tx * TILE + 8 : t.x, ty = t === 'gen' ? GEN.y : t.tx !== undefined ? t.ty * TILE + 8 : t.y; z.face2 = Math.atan2(ty - z.y, tx - z.x); }
}
function los(x1, y1, x2, y2) { const d = dist(x1, y1, x2, y2), n = Math.ceil(d / 6); for (let k = 1; k < n; k++) if (G.world.blocked(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n)) return false; return true; }
function setDir(o, vx, vy) { if (Math.abs(vx) > Math.abs(vy) * 1.1) { o.dir = 'side'; o.face = vx > 0 ? 1 : -1; } else o.dir = vy > 0 ? 'down' : 'up'; }
function flowDir(field, x, y) {
  if (!field) return null;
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
function moveC(b, dt) {
  const w = G.world, r = b.r || 5;
  const ok = (nx, ny) => { for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) if (w.blocked(nx + ox * 0.9, ny + oy * 0.6)) return false; return true; };
  const nx = b.x + b.vx * dt; if (ok(nx, b.y)) b.x = nx; else { b.hitWall = true; b.vx *= -0.1; }
  const ny = b.y + b.vy * dt; if (ok(b.x, ny)) b.y = ny; else { b.hitWall = true; b.vy *= -0.1; }
}

// ---------- 보스 ----------
function spawnBoss() {
  const b = BOSSES[G.run.night] || BOSSES[((Math.floor(G.run.night / 10) - 1) % 10 + 1) * 10];
  const a = rand(0, Math.PI * 2), [x, y] = findSpawn(GEN.x + Math.cos(a) * 330, GEN.y + Math.sin(a) * 330);
  const base = ZOMBIES[b.id] ? b.id : 'wanderer';
  const z = spawnZ(base, x, y, { boss: true, name: b.ko, sc: b.scale, r: 6 * b.scale });
  z.type = b.id; z.hp = z.maxHp = b.hp * G.diff.zhp * 1.3 * (G.run.night > 100 ? 1 + (G.run.night - 100) * 0.04 : 1);
  z.d = { ...ZOMBIES[base], dmg: 14, armor: 0, spit: false, scream: false };
  G.bossE = z; G.bossCd = 5;
  G.banner = { t: 3, big: b.ko, small: '보스를 쓰러뜨려야 아침이 와요' }; sfx.scream(); G.shake = 6;
}
function bossPattern(z, dt) {
  G.bossCd -= dt; if (G.bossCd > 0) return;
  G.bossCd = z.hp < z.maxHp / 2 ? 3.8 : 5.5;
  const p = G.p, k = Math.random();
  if (k < 0.35) { sfx.scream(); G.parts.push({ ring: true, x: z.x, y: z.y, t: 0.8, r: 10 }); for (let i = 0; i < 4 + Math.floor(G.run.night / 20); i++) spawnZ(pickType(G.run.night), z.x + rand(-40, 40), z.y + rand(-40, 40)).aggro = z.t + 8; }
  else if (k < 0.7) { const a = Math.atan2(p.y - z.y, p.x - z.x); z.vx = Math.cos(a) * 280; z.vy = Math.sin(a) * 280; z.aggro = z.t + 3; num(z.x, z.y - 30, '돌진!', '#ff7a6a', true); G.shake = 4; }
  else { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; G.eshots.push({ x: z.x, y: z.y - 6, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, dmg: 10, t: 2.2 }); } sfx.glass(); num(z.x, z.y - 30, '독침!', '#5ad0c0', true); }
}
function bossDown(z) { G.shake = 12; G.hitstop = 0.1; G.slow = 1.2; sfx.boom(); G.banner = { t: 3, big: `${z.name} 처치!`, small: '' }; G.bossE = null; setTimeout(() => { for (const it of G.items) it.vac = true; }, 800); }

// ---------- 플레이어 ----------
export function hurtP(dmg, fx, fy) {
  const p = G.p;
  if (p.inv > 0 || p.dead || G.mode !== 'play') return;
  p.hp -= dmg; p.inv = 0.6; p.hurtT = 0.25; G.shake = Math.max(G.shake, 5); G.hitstop = 0.04; sfx.hurt(); G.combo = 0;
  const d = dist(p.x, p.y, fx, fy) || 1; p.vx += (p.x - fx) / d * 170; p.vy += (p.y - fy) / d * 170;
  if (P('thorns')) for (const z of G.zs) if (!z.dead && dist(z.x, z.y, p.x, p.y) < 40) hurtZ(z, 25 * P('thorns'), (z.x - p.x) * 4, (z.y - p.y) * 4);
  for (let i = 0; i < 8; i++) G.parts.push({ x: p.x, y: p.y - 4, vx: rand(-90, 90), vy: rand(-90, 90), t: 0.4, col: '#c8303a', fr: 5 });
  if (p.hp <= 0) { p.hp = 0; p.dead = true; G.deadT = 1.6; G.slow = 1.2; sfx.scream(); }
}
function hurtGen(dmg) {
  if (G.genHp <= 0) return;
  G.genHp -= dmg; G.genHit = 0.2; sfx.break();
  if (G.genHp <= 0) { G.genHp = 0; G.banner = { t: 3, big: '발전기가 부서졌다!', small: '빛이 꺼졌어요. 좀비가 빨라져요 — 끝까지 버텨요!' }; G.shake = 8; sfx.boom(); }
}
export function switchWeapon(dir) {
  const run = G.run, list = slotList(), i = list.indexOf(run.wpn);
  selectSlot(list[((i < 0 ? 0 : i) + dir + list.length) % list.length], true);
}
export function selectSlot(slot, raw) {
  const run = G.run; if (!raw) slot = slot === 4 ? 'm' : slot - 1;
  if (slot !== 'm' && !run.guns[slot]) return;
  if (slot === run.wpn) return;
  run.wpn = slot; G.p.reload = 0; G.p.atkCd = Math.max(G.p.atkCd, 0.12); sfx.cock();
}
export function startReload() {
  const p = G.p, id = G.run.wpn, w = curW(); if (w.melee || p.reload > 0 || G.mag[id] >= magSize(id)) return;
  p.reload = w.reload * stat().reload; p.reloadMax = p.reload; sfx.reload();
}

function updatePlayer(dt, inp) {
  const p = G.p, run = G.run, st = stat();
  p.inv -= dt; p.rollCd -= dt; p.atkCd -= dt; p.hurtT -= dt; p.swing -= dt; p.recoil *= 0.8;
  p.aim = inp.aim;
  if (P('regen')) p.hp = Math.min(st.hpMax, p.hp + 0.6 * P('regen') * dt);
  if (inp.dash && p.rollCd <= 0) {
    let dx = inp.mx, dy = inp.my; if (!dx && !dy) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
    const d = Math.hypot(dx, dy) || 1; p.rx = dx / d; p.ry = dy / d; p.roll = 0.24; p.rollCd = st.rollCd; p.inv = Math.max(p.inv, 0.3); sfx.dash(); p.rollHit = new Set();
  }
  const w = curW();
  if (p.roll > 0) {
    p.roll -= dt; p.vx = p.rx * 220; p.vy = p.ry * 220;
    G.parts.push({ x: p.x, y: p.y + 4, vx: 0, vy: 0, t: 0.25, col: '#c8c0b0', fr: 1 });
    if (P('roll')) for (const z of G.zs) if (!z.dead && !p.rollHit.has(z) && dist(z.x, z.y, p.x, p.y) < z.r + 8) { p.rollHit.add(z); hurtZ(z, 25 * P('roll') * st.dmg, p.rx * 150, p.ry * 150); }
  } else {
    const sp = st.speed * (w.slow && inp.fire ? w.slow : 1), len = Math.hypot(inp.mx, inp.my) || 1, k = Math.min(1, Math.hypot(inp.mx, inp.my));
    p.vx += ((inp.mx / len) * sp * k - p.vx) * Math.min(1, dt * 14); p.vy += ((inp.my / len) * sp * k - p.vy) * Math.min(1, dt * 14);
  }
  moveC(p, dt);
  if (Math.abs(p.vx) + Math.abs(p.vy) > 10) { p.anim += dt * 8; p.frame = 1 + (Math.floor(p.anim) % 2); if (inp.mx || inp.my) p.mvA = Math.atan2(inp.my, inp.mx); } else p.frame = 0;
  setDir(p, Math.cos(p.aim), Math.sin(p.aim));
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) { G.mag[run.wpn] = magSize(run.wpn); sfx.cock(); } }
  if (inp.fire && p.atkCd <= 0 && p.roll <= 0 && !G.build) {
    if (w.melee) swing(w);
    else if (G.mag[run.wpn] > 0 && p.reload <= 0) shoot(w);
    else startReload();
  }
  if (inp.reload) startReload();
  if (inp.nade) { if (G.nades > 0) { G.nades--; throwNade(); } else num(p.x, p.y - 20, '수류탄 없음', '#ff9a8a'); }
  // 줍기
  for (const it of G.items) {
    const d = dist(it.x, it.y, p.x, p.y);
    if (d < st.magnet || it.vac) { const k = it.vac ? 10 : 6; it.vx += (p.x - it.x) * k * dt * 4; it.vy += (p.y - it.y) * k * dt * 4; }
    if (d < 11) {
      it.taken = true;
      if (MATS[it.res]) { const v = Math.round(it.v * (1 + 0.25 * Math.min(2, G.allies.filter(a => a.s.role === 'scout').length))); run.mats[it.res] += v; G.nightMats[it.res] += v; sfx.coin(); if (it.res === 'crystal') num(p.x, p.y - 20, '변이 결정!', '#d090ff', true); }
      if (it.res === 'med') { p.hp = Math.min(st.hpMax, p.hp + 30); num(p.x, p.y - 20, '+30', '#7fe07a'); sfx.pickup(); }
      if (it.res === 'nade') { G.nades++; num(p.x, p.y - 20, '수류탄 +1', '#ffd84a'); sfx.pickup(); }
    }
  }
  G.items = G.items.filter(i => !i.taken);
}

function swing(w) {
  const p = G.p, st = stat(); p.atkCd = w.rate * st.rate; p.swing = 0.16; p.swingA = p.aim; sfx.swing();
  let hit = 0;
  for (const z of G.zs) {
    if (z.dead) continue;
    const d = dist(p.x, p.y, z.x, z.y); if (d > w.range + z.r) continue;
    let da = Math.atan2(z.y - p.y, z.x - p.x) - p.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > w.arc / 2 && d > z.r + 4) continue;
    const crit = Math.random() < st.crit;
    hurtZ(z, w.dmg * st.dmg * (crit ? 2.5 : 1), Math.cos(p.aim) * w.knock, Math.sin(p.aim) * w.knock, { crit, burn: P('fire') && Math.random() < 0.3 * P('fire') }); if (!z.boss) z.stun = 0.3; hit++;
  }
  if (hit) { G.hitstop = 0.05; G.shake = Math.max(G.shake, 3); sfx.hit(); }
}
function shoot(w) {
  const p = G.p, run = G.run, st = stat();
  G.mag[run.wpn]--; p.atkCd = w.rate * st.rate; p.recoil = w.blast ? 4 : 2;
  const tx = p.x + Math.cos(p.aim) * 10, ty = p.y - 3 + Math.sin(p.aim) * 10;
  const n = (w.pellets || 1) + P('multi') + w.extra, fan = w.pellets ? 0 : 0.08;
  for (let i = 0; i < n; i++) {
    const a = p.aim + fan * (i - (n - 1) / 2) + rand(-w.spread, w.spread), crit = Math.random() < st.crit + w.crit;
    const sp = w.speed * rand(0.9, 1.05);
    G.bullets.push({ x: tx, y: ty, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: w.dmg * st.dmg * (crit ? 2.5 : 1), crit, pierce: w.blast ? 1 : w.pierce + P('pierce'),
      life: w.flame ? 0.45 * (w.speed / 220) : w.pellets ? 0.35 : w.blast ? 1 : 0.8, knock: w.knock, hit: new Set(), flame: w.flame,
      burn: w.flame || w.burn || (P('fire') && Math.random() < 0.15 * P('fire')), ap: w.ap, shock: w.shock, ice: w.ice, boomAmmo: w.boomAmmo, blast: w.blast, vamp: w.vamp,
      col: w.legend ? '#ffd84a' : w.ice ? '#9ae8ff' : w.shock ? '#7ad0ff' : w.burn ? '#ff8a3a' : null });
  }
  if (!w.flame) { G.flashes.push({ x: tx, y: ty, t: 0.06 }); if (!w.blast) G.parts.push({ x: p.x, y: p.y - 3, vx: -Math.sin(p.aim) * 50 + rand(-20, 20), vy: Math.cos(p.aim) * 50 + rand(-20, 20), t: 0.5, col: '#e8c050', fr: 8, shell: true }); }
  G.shake = Math.max(G.shake, w.pellets || w.blast ? 3.5 : w.flame ? 0.5 : 1.2);
  (w.blast ? sfx.rocket : w.pellets ? sfx.shotgun : w.flame ? sfx.flame : w.rate < 0.1 ? sfx.smg : sfx.gun)();
  if (G.mag[run.wpn] <= 0) startReload();
}
function throwNade() {
  const p = G.p, a = p.aim; sfx.swing();
  G.nadesL.push({ x: p.x, y: p.y - 4, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, t: 0.9 });
}
export function explode(x, y, r, dmg, small) {
  if (small) { G.parts.push({ boom: true, x, y, t: 0.25, r }); for (const z of G.zs) { if (z.dead) continue; const d = dist(z.x, z.y, x, y); if (d < r + z.r) hurtZ(z, dmg, (z.x - x) * 3, (z.y - y) * 3, { boom: true, quiet: true }); } return; }
  sfx.boom(); G.shake = Math.max(G.shake, 7); G.hitstop = Math.max(G.hitstop, 0.04);
  G.parts.push({ boom: true, x, y, t: 0.35, r }); G.booms.push({ x, y, t: 0.35, r });
  for (let i = 0; i < 22; i++) { const a = rand(0, 6.3), s = rand(60, 240); G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rand(0.3, 0.6), col: ['#ffd84a', '#ff8a3a', '#e04a3a', '#5a5a5a'][randi(0, 3)], fr: 4 }); }
  G.decals.push({ x, y, r: r * 0.6, col: 'rgba(20,18,20,0.5)', t: 40 });
  for (const z of G.zs) { if (z.dead) continue; const d = dist(z.x, z.y, x, y); if (d < r + z.r) { const k = 1 - d / (r + z.r); hurtZ(z, dmg * (0.4 + 0.6 * k), (z.x - x) / (d || 1) * 220 * k, (z.y - y) / (d || 1) * 220 * k, { boom: true }); } }
}

// ---------- 그림자 (어둠 속에서 다가오는 괴물, 조준한 쪽 손전등에 비치면 도망) ----------
function updateShadow(dt) {
  const p = G.p, run = G.run;
  if (run.night < 3 || p.dead || G.phase !== 'night') { G.shadow = null; return; }
  if (!G.shadow) G.shadow = { state: 'wait', t: rand(15, 25), x: 0, y: 0, exp: 0 };
  const s = G.shadow; s.t -= dt;
  if (s.state === 'wait') { if (s.t <= 0 && !inLight(p.x, p.y, 20)) { const a = p.aim + Math.PI + rand(-0.8, 0.8); s.x = p.x + Math.cos(a) * 200; s.y = p.y + Math.sin(a) * 200; s.state = 'stalk'; s.exp = 0; G.shadowWarn = 2.5; sfx.groan(); } else if (s.t <= 0) s.t = 3; return; }
  if (s.state === 'flee') { s.x += s.vx * dt; s.y += s.vy * dt; if (s.t <= 0) { s.state = 'wait'; s.t = rand(18, 30); } return; }
  const d = dist(s.x, s.y, p.x, p.y), a = Math.atan2(s.y - p.y, s.x - p.x);
  let da = a - p.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
  const lit = (d < stat().torchLen + 10 && Math.abs(da) < 0.45) || inLight(s.x, s.y);
  if (lit) { s.exp += dt; if (s.exp > 0.6) { s.state = 'flee'; s.t = 1.2; s.vx = Math.cos(a) * 220; s.vy = Math.sin(a) * 220; sfx.scream(); num(s.x, s.y - 30, '끼에에!', '#c8b8ff', true); gainXp(10); G.run.mats.scrap += 20; G.nightMats.scrap += 20; num(p.x, p.y - 24, '고철 +20', '#ddd'); } }
  if (inLight(p.x, p.y, 10)) { s.state = 'flee'; s.t = 1; s.vx = Math.cos(a) * 160; s.vy = Math.sin(a) * 160; return; }
  const sp = lit ? 15 : 60 + Math.min(40, run.night * 0.4);
  s.x -= Math.cos(a) * sp * dt; s.y -= Math.sin(a) * sp * dt;
  if (d < 12) { hurtP(30 * G.diff.zdmg, s.x, s.y); s.state = 'flee'; s.t = 1; s.vx = Math.cos(a) * 160; s.vy = Math.sin(a) * 160; }
}

// ---------- 투사체·효과 ----------
function updateShots(dt) {
  const w = G.world;
  for (const b of G.bullets) {
    if (b.flame) { b.vx *= 0.95; b.vy *= 0.95; }
    b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    const tx = Math.floor(b.x / TILE), ty = Math.floor(b.y / TILE), s = w.inb(tx, ty) ? w.solid[w.i(tx, ty)] : 1;
    if (s === 1) { b.dead = true; if (b.blast) explode(b.px, b.py, b.blast, b.dmg); if (!b.flame) for (let i = 0; i < 3; i++) G.parts.push({ x: b.px, y: b.py, vx: rand(-60, 60), vy: rand(-60, 60), t: 0.15, col: '#ffe9a0', fr: 5 }); continue; }
    for (const z of G.zs) {
      if (z.dead || b.hit.has(z)) continue;
      if (dist(b.x, b.y, z.x, z.y - 2) < z.r + (b.flame ? 5 : 2)) {
        b.hit.add(z); const d = Math.hypot(b.vx, b.vy) || 1;
        if (b.blast) { explode(b.x, b.y, b.blast, b.dmg); b.dead = true; break; }
        hurtZ(z, b.dmg, b.vx / d * b.knock, b.vy / d * b.knock, { crit: b.crit, pierce: b.ap || (b.pierce || 1) > 1, burn: b.burn, quiet: b.flame, ice: b.ice, vamp: b.vamp });
        if (b.shock) chain(z, b.dmg * 0.5, b.shock, b.hit);
        if (b.boomAmmo) explode(b.x, b.y, b.boomAmmo, b.dmg * 0.5, true);
        if (--b.pierce <= 0) { b.dead = true; break; }
      }
    }
    if (b.life <= 0) { b.dead = true; if (b.blast) explode(b.x, b.y, b.blast, b.dmg); }
  }
  G.bullets = G.bullets.filter(b => !b.dead);
  const p = G.p;
  for (const e of G.eshots) { e.t -= dt; e.x += e.vx * dt; e.y += e.vy * dt; if (w.blocked(e.x, e.y)) e.dead = true; if (dist(e.x, e.y, p.x, p.y) < 7) { hurtP(e.dmg * G.diff.zdmg, e.x - e.vx, e.y - e.vy); e.dead = true; } for (const a of G.allies) if (!e.dead && dist(e.x, e.y, a.x, a.y) < 7) { hurtAlly(a, e.dmg * G.diff.zdmg, e.x, e.y); e.dead = true; } if (e.t <= 0) e.dead = true; }
  G.eshots = G.eshots.filter(e => !e.dead);
  for (const n of G.nadesL) {
    n.t -= dt; n.vx *= 0.96; n.vy *= 0.96; const ox = n.x, oy = n.y; n.x += n.vx * dt; n.y += n.vy * dt;
    if (w.blocked(n.x, n.y)) { n.x = ox; n.y = oy; n.vx *= -0.4; n.vy *= -0.4; }
    if (G.zs.some(z => !z.dead && dist(z.x, z.y, n.x, n.y) < z.r + 3)) n.t = 0;
    if (n.t <= 0) { explode(n.x, n.y, stat().nadeR, 130 * stat().dmg); n.dead = true; }
  }
  G.nadesL = G.nadesL.filter(n => !n.dead);
  for (const g of G.gas) { g.t -= dt; if (dist(p.x, p.y, g.x, g.y) < g.r && p.inv <= 0 && !p.dead) { p.hp -= 8 * G.diff.zdmg * dt; if (p.hp <= 0) { p.hp = 0; p.dead = true; G.deadT = 1.6; } } }
  G.gas = G.gas.filter(g => g.t > 0);
  for (const it of G.items) { it.t += dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= 0.88; it.vy *= 0.88; if (it.t > 40) it.taken = true; }
  G.items = G.items.filter(i => !i.taken);
  for (const q of G.parts) { q.t -= dt; if (q.vx !== undefined && !q.corpse) { q.x += q.vx * dt; q.y += q.vy * dt; if (q.fr) { q.vx *= 1 - Math.min(1, q.fr * dt); q.vy *= 1 - Math.min(1, q.fr * dt); } } }
  G.parts = G.parts.filter(q => q.t > 0); if (G.parts.length > 800) G.parts.splice(0, G.parts.length - 800);
  for (const d of G.decals) d.t -= dt; G.decals = G.decals.filter(d => d.t > 0); if (G.decals.length > 200) G.decals.splice(0, G.decals.length - 200);
  for (const n of G.nums) { n.t -= dt; n.y -= 22 * dt; } G.nums = G.nums.filter(n => n.t > 0);
  for (const f of G.flashes) f.t -= dt; G.flashes = G.flashes.filter(f => f.t > 0);
  for (const f of G.booms) f.t -= dt; G.booms = G.booms.filter(f => f.t > 0);
}
function chain(from, dmg, n, hit) {
  let cur = from;
  for (let k = 0; k < n; k++) {
    let best = null, bd = 64; for (const z of G.zs) { if (z.dead || z === cur || hit.has(z)) continue; const d = dist(z.x, z.y, cur.x, cur.y); if (d < bd) { bd = d; best = z; } }
    if (!best) return;
    hit.add(best); G.parts.push({ bolt: true, x: cur.x, y: cur.y - 4, x2: best.x, y2: best.y - 4, t: 0.12 });
    hurtZ(best, dmg, 0, 0, { quiet: true }); best.stun = Math.max(best.stun || 0, 0.15); cur = best;
  }
}
export function num(x, y, text, col, big) { G.nums.push({ x, y, text, col, t: 0.9, big }); }

function findSpawn(x, y) {
  const w = G.world;
  for (let k = 0; k < 30; k++) {
    const tx = Math.floor((x + rand(-40, 40) * k / 5) / TILE), ty = Math.floor((y + rand(-40, 40) * k / 5) / TILE);
    if (w.inb(tx, ty) && w.solid[w.i(tx, ty)] === 0 && G.genField[w.i(tx, ty)] >= 0 && !(tx > 50 && tx < 74 && ty > 50 && ty < 74)) return [tx * TILE + 8, ty * TILE + 8];
  }
  return [GEN.x + 340, GEN.y];
}

// ---------- 밤 진행 ----------
function updateNight(dt) {
  const run = G.run, d = G.diff, p = G.p;
  G.phaseT += dt;
  const end = G.phaseT >= G.len;
  if (!end) {
    G.spawnT -= dt;
    const n = run.night, cap = Math.min(140, Math.round((20 + n * 1.3) * d.count * (G.red ? 1.3 : 1)));
    // 시간이 갈수록 더 빨리 (밤 후반 몰아치기)
    const surge = G.phaseT > G.len * 0.7 ? 1.6 : 1;
    if (G.spawnT <= 0 && G.zs.length < cap) {
      G.spawnT = Math.max(0.12, (1.0 - n * 0.008) / d.count / surge / (G.red ? 1.3 : 1));
      const group = G.phaseT > 6 && Math.random() < 0.25 ? randi(3, 7) : 1;
      const a = rand(0, Math.PI * 2);
      for (let i = 0; i < group; i++) {
        const cx = Math.random() < 0.7 ? GEN.x : p.x, cy = Math.random() < 0.7 ? GEN.y : p.y;
        const R = rand(290, 360), [x, y] = findSpawn(cx + Math.cos(a + i * 0.1) * R, cy + Math.sin(a + i * 0.1) * R);
        if (dist(x, y, p.x, p.y) > 200) spawnZ(pickType(n), x, y);
      }
    }
    if (G.red && !G.bossSpawned && G.phaseT > 8) { G.bossSpawned = true; spawnBoss(); }
  }
  if (G.phaseT > G.len - 10 && !G.warned && !G.red) { G.warned = true; G.banner = { t: 2, big: '10초 남았다!', small: '' }; }
  if (G.red && end && G.bossE && !G.bossE.dead && !G.bossWeak) { G.bossWeak = true; G.banner = { t: 2.5, big: '새벽빛이 보스를 약하게 만든다!', small: '지금이야, 몰아쳐라!' }; }
  if (end && !(G.bossE && !G.bossE.dead)) {
    if (!G.endT) { G.endT = 1.6; G.banner = { t: 2, big: '해가 뜬다!', small: '' }; sfx.day(); for (const z of G.zs) { z.dead = true; G.parts.push({ x: z.x, y: z.y - 6, vx: 0, vy: -30, t: 0.8, col: '#ffe9a0', fr: 1 }); } G.zs = []; for (const it of G.items) it.vac = true; }
    G.endT -= dt; if (G.endT <= 0) dawn();
  }
}
function dawn() {
  const run = G.run, survived = run.night;
  G.warned = false; G.endT = 0;
  run.night++; run.phase = 'day';
  // 아침 정비: 설치물 수리, 생존자 회복
  const eng = engineers();
  for (const s of run.structs) s.hp = Math.min(STRUCTS[s.type].hp, s.hp + STRUCTS[s.type].hp * (eng ? 1 : 0.5));
  G.dawnInfo = { night: survived, kills: G.nightKills, mats: G.nightMats, gen: Math.round(G.genHp / stat().genMax * 100), lost: G.lost.slice(), structs: run.structs.length, eng };
  const m = loadMeta(); m.best = Math.max(m.best || 0, survived);
  if (survived >= TOTAL_NIGHTS && !run.endless) { m.cleared = true; saveMeta(m); G.mode = 'ending'; clearRun(); return; }
  saveMeta(m);
  G.dayStart = snap(run);
  if (survived % 10 === 0) { G.cp = snap(run); G.dawnInfo.cp = true; }
  persist();
  G.mode = 'dawn';
}
export function nextNight() { startNight(); }
export function continueEndless() { G.run.endless = true; G.run.phase = 'day'; G.dayStart = snap(G.run); G.cp = snap(G.run); persist(); startDay(); }
export function retry() {
  const mode = G.diff.death;
  if (mode === 'day') G.run = snap(G.dayStart);
  else { G.run = snap(G.cp); if (mode === 'cp-loss') for (const k in G.run.mats) G.run.mats[k] = Math.floor(G.run.mats[k] / 2); }
  G.dayStart = snap(G.run); persist(); resume();
}
export function buyUpgrade(id) {
  const run = G.run, u = UPGRADES[id], lv = U(id);
  if (lv >= u.max) return '최대예요';
  const c = upCost(id); if (run.mats.scrap < c) return '고철이 부족해요';
  run.mats.scrap -= c; run.up[id] = lv + 1; sfx.level(); persistShop(); return null;
}
function persistShop() { if (G.phase === 'night') return; G.dayStart = snap(G.run); persist(); }

// ---------- 메인 업데이트 ----------
export function update(dt, inp) {
  if (G.mode !== 'play') return;
  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  if (G.slow > 0) { G.slow -= dt; dt *= 0.4; }
  const p = G.p, day = G.phase === 'day';
  G.run.time += dt;
  if (!p.dead) updatePlayer(dt, inp);
  else { G.deadT -= dt / 0.4; if (G.deadT <= 0) { G.mode = 'dead'; return; } }
  G.flowT -= dt; if (G.flowT <= 0) { G.flowT = 0.4; G.pField = G.world.flowTo(Math.floor(p.x / TILE), Math.floor(p.y / TILE), G.pField); }
  G.leaders = G.zs.filter(z => !z.dead && z.d.buff);
  for (const z of G.zs) if (!z.dead) updateZ(z, dt);
  if (G.bossE && !G.bossE.dead) bossPattern(G.bossE, dt);
  G.zs = G.zs.filter(z => !z.dead);
  updateAllies(dt);
  updateStructs(dt);
  if (day) { updateRescue(dt); updateDay(dt); }
  else { updateShadow(dt); updateNight(dt); }
  updateShots(dt);
  const ex = Math.floor(p.x / TILE), ey = Math.floor(p.y / TILE);
  for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const x = ex + i, y = ey + j; if (x >= 0 && y >= 0 && x < MAP && y < MAP && i * i + j * j < 81) G.explored[y * MAP + x] = 1; }
  G.shake = Math.max(0, G.shake - dt * 20);
  G.genHit = (G.genHit || 0) - dt;
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  G.comboPop = Math.max(0, (G.comboPop || 0) - dt * 4);
  G.shadowWarn = (G.shadowWarn || 0) - dt;
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
}
function updateDay(dt) {
  G.phaseT += dt;
  // 낮에도 가끔 좀비가 나타나요 (기지 밖)
  G.spawnT -= dt;
  const cap = Math.min(26, 9 + Math.floor(G.run.night / 5));
  if (G.spawnT <= 0) {
    G.spawnT = 3.5;
    if (G.zs.length < cap) { const p = G.p, a = rand(0, 6.28), [x, y] = findSpawn(p.x + Math.cos(a) * 330, p.y + Math.sin(a) * 330); if (dist(x, y, p.x, p.y) > 240 && dist(x, y, GEN.x, GEN.y) > 230) spawnZ(pickType(Math.max(1, G.run.night - 2)), x, y); }
  }
}
