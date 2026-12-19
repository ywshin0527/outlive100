// OUTLIVE 100 — 플레이어: 이동, 소음, 생존 수치, 공격, 아이템 사용
import { ITEMS, SKILLS, WEATHER, TILE, LOOT, LOOT_AMOUNT } from './data.js';
import { G, josa, rand, randi, clamp, dist, angDiff, makeNoise, toast, addItem, removeItem, countItem, pickWeighted, logEvent } from './state.js';
import { sfx } from './audio.js';
import { damageZombie } from './zombies.js';
import { throwItem, spawnDrop, burst } from './fx.js';
import { PROPS } from './world.js';

export function makePlayer(x, y) {
  return {
    x, y, r: 5, passBar: true, aim: Math.PI / 2, dir: 'down', moving: false, anim: 0, frame: 0,
    hp: 100, maxHp: 100, food: 85, water: 85, fatigue: 10, infection: 0,
    inv: [], sel: 0, atkCd: 0, invuln: 0, flash: 0, kvx: 0, kvy: 0, stepT: 0,
    run: false, crouch: false, light: false, lightAuto: true, grabbed: 0,
    action: null, sleeping: false, dead: false, reload: null,
  };
}

export function gainXp(k, n) {
  const s = G.skills[k];
  if (s.lv >= 10) return;
  s.xp += n;
  const need = 20 + s.lv * 15;
  if (s.xp >= need) { s.xp -= need; s.lv++; toast(`${SKILLS[k].ko} 기술 레벨 ${s.lv}!`, '#ffd84a', 2.5); sfx.day(); }
}

export function hurtPlayer(dmg, src, knock = 110) {
  const p = G.player;
  if (p.invuln > 0 || p.dead) return;
  p.hp -= dmg; p.invuln = 0.35; p.flash = 0.2; G.shake = Math.max(G.shake, 4); sfx.hurt();
  G.hurtVignette = 0.6;
  if (src) { const a = Math.atan2(p.y - src.y, p.x - src.x); p.kvx += Math.cos(a) * knock; p.kvy += Math.sin(a) * knock; }
  if (src && src.def && Math.random() < 0.3) p.infection = Math.min(100, p.infection + randi(2, 5));
  if (p.action) { p.action = null; }
}

export function aimDirName(a) {
  const d = ((a + Math.PI * 2) % (Math.PI * 2));
  if (d > Math.PI * 0.25 && d <= Math.PI * 0.75) return 'down';
  if (d > Math.PI * 0.75 && d <= Math.PI * 1.25) return 'left';
  if (d > Math.PI * 1.25 && d <= Math.PI * 1.75) return 'up';
  return 'right';
}

export function updatePlayer(dt, inp) {
  const p = G.player;
  if (p.dead || p.hp <= 0) return;
  p.atkCd -= dt; p.invuln -= dt; p.flash -= dt; if (p.grabbed > 0) p.grabbed -= dt;
  if (p.kvx || p.kvy) { G.world.move(p, p.kvx * dt, p.kvy * dt); p.kvx *= 0.8; p.kvy *= 0.8; if (Math.abs(p.kvx) + Math.abs(p.kvy) < 3) p.kvx = p.kvy = 0; }
  if (p.sleeping) return;

  // 이동
  let mx = inp.mx, my = inp.my;
  const ml = Math.hypot(mx, my);
  if (ml > 1) { mx /= ml; my /= ml; }
  p.moving = ml > 0.15;
  p.crouch = inp.crouch;
  p.run = inp.run && !p.crouch && p.fatigue < 92 && p.moving;
  let sp = p.crouch ? 30 : p.run ? 92 : 62;
  if (p.fatigue > 80) sp *= 0.8;
  if (p.grabbed > 0) sp *= 0.45;
  if (p.food <= 0 || p.water <= 0) sp *= 0.85;
  if (p.moving) {
    if (p.action) p.action = null;
    G.world.move(p, mx * sp * dt, my * sp * dt);
    p.anim += dt * (p.run ? 12 : 8);
    p.frame = [1, 0, 2, 0][Math.floor(p.anim) % 4];
    if (!inp.aiming) p.aim = Math.atan2(my, mx);
    p.stepT -= dt;
    if (p.stepT <= 0) {
      p.stepT = p.run ? 0.28 : 0.42;
      const w = WEATHER[G.weather] || {};
      const r = (p.crouch ? 12 : p.run ? 110 : 42) * (1 - 0.06 * G.skills.stealth.lv) * (w.noise || 1);
      makeNoise(p.x, p.y, r, 'player'); p.noiseLv = r;
      if (!p.crouch) sfx.step();
      if (p.crouch) { G.crouchT = (G.crouchT || 0) + 1; if (G.crouchT % 25 === 0) gainXp('stealth', 2); }
    }
  } else { p.frame = 0; p.noiseLv = Math.max(0, (p.noiseLv || 0) - dt * 80); }
  if (inp.aiming) p.aim = inp.aim;
  p.dir = aimDirName(p.aim);
  G.dist += p.moving ? sp * dt : 0;

  // 생존 수치 (하루 300초 기준)
  const k = G.diff.drain / 300;
  p.food = Math.max(0, p.food - 55 * k * dt);
  p.water = Math.max(0, p.water - 70 * k * dt);
  p.fatigue = Math.min(100, p.fatigue + 45 * k * dt * (p.run ? 2.5 : 1));
  if (p.food <= 0 || p.water <= 0) p.hp -= 0.6 * dt;
  if (p.infection >= 100) p.hp -= 0.8 * dt;
  if (p.food > 40 && p.water > 40 && p.infection < 50 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 0.25 * dt);

  // 재장전
  if (p.reload) {
    const r = p.reload;
    if (p.inv[p.sel] !== r.slot) p.reload = null;
    else if ((r.t += dt) >= r.dur) finishReload(p);
  }
  // 진행 중인 행동 (뒤지기·수리)
  if (p.action) updateAction(p, dt);
}

// ---------- 공격·사용 ----------
export function useSelected(tx, ty) {
  const p = G.player;
  if (p.dead || p.sleeping || p.atkCd > 0) return;
  const slot = p.inv[p.sel];
  const def = slot ? ITEMS[slot.id] : null;
  p.aim = Math.atan2(ty - p.y, tx - p.x);
  if (!def || def.type === 'res' || def.type === 'ammo') return melee(null);
  switch (def.type) {
    case 'melee': return melee(slot);
    case 'gun': return shoot(slot, def);
    case 'throw': if (removeItem(slot.id, 1)) { throwItem(slot.id, tx, ty); p.atkCd = 0.5; sfx.swing(); } return;
    case 'food': case 'drink': case 'med': return consume(p.sel);
    case 'place': return placeTrap();
  }
}

function melee(slot) {
  const p = G.player, def = slot ? ITEMS[slot.id] : { dmg: 5, rate: 0.4, reach: 14 };
  p.atkCd = def.rate; sfx.swing();
  G.effects.push({ kind: 'swing', x: p.x, y: p.y, r: def.reach, a: p.aim, t: 0.15 });
  let hits = 0;
  const targets = G.zombies.filter(z => z.state !== 'dead').map(z => ({ z, d: dist(z, p) })).filter(o => o.d < def.reach + o.z.r + 2).sort((a, b) => a.d - b.d);
  for (const { z } of targets) {
    if (hits >= 3) break;
    const a = Math.atan2(z.y - p.y, z.x - p.x);
    if (Math.abs(angDiff(a, p.aim)) > 1.0 && dist(z, p) > 8) continue;
    let dmg = def.dmg * (1 + 0.05 * G.skills.melee.lv) * rand(0.9, 1.1);
    let src = 'melee';
    const unaware = z.state !== 'chase' && z.state !== 'shelter';
    if (unaware) { dmg *= z.state === 'sleep' ? 3 : 2.5; src = 'sneak'; gainXp('stealth', 4); G.effects.push({ kind: 'num', x: z.x, y: z.y - 20, text: '기습!', t: 0.8, col: '#ffd84a' }); }
    else if (z.def.armor) { const front = Math.abs(angDiff(z.face, Math.atan2(p.y - z.y, p.x - z.x))) < 1.2; if (front) { dmg *= 0.35; G.effects.push({ kind: 'num', x: z.x, y: z.y - 20, text: '막힘', t: 0.6, col: '#9aa0a8' }); } }
    damageZombie(z, dmg, Math.cos(a) * 130, Math.sin(a) * 130, src);
    burst(z.x, z.y, '#8a9a6a', 4, 40);
    hits++; gainXp('melee', 2);
  }
  if (hits) { sfx.hit(); makeNoise(p.x, p.y, 60, 'melee'); G.shake = Math.max(G.shake, 1.5); }
  if (hits && slot) { slot.dur -= 1; if (slot.dur <= 0) { toast(`${josa(ITEMS[slot.id].ko, '이', '가')} 부서졌어요!`, '#ffb0a0', 2.5); sfx.break(); p.inv[p.sel] = null; } }
}

export function startReload() {
  const p = G.player, slot = p.inv[p.sel], def = slot && ITEMS[slot.id];
  if (!def || def.type !== 'gun' || p.reload) return false;
  if ((slot.mag ?? 0) >= def.mag) return false;
  if (countItem(def.ammo) <= 0) { toast(`${josa(ITEMS[def.ammo].ko, '이', '가')} 없어요! 상자를 뒤지거나 좀비가 떨어뜨린 걸 주워요`, '#ffb0a0', 1.6); sfx.empty(); return false; }
  p.reload = { slot, t: 0, dur: def.reload * (1 - 0.04 * G.skills.shoot.lv) };
  sfx.reload();
  return true;
}
function finishReload(p) {
  const slot = p.reload.slot, def = ITEMS[slot.id];
  const take = Math.min(def.mag - (slot.mag ?? 0), countItem(def.ammo));
  removeItem(def.ammo, take); slot.mag = (slot.mag ?? 0) + take;
  p.reload = null; sfx.cock();
}

function shoot(slot, def) {
  const p = G.player;
  if (p.reload) return;
  slot.mag ??= 0;
  if (slot.mag <= 0) { if (!startReload()) p.atkCd = 0.3; return; }
  slot.mag--;
  p.atkCd = def.rate;
  (def.pellets ? sfx.shotgun : def.rate < 0.1 ? sfx.smg : sfx.gun)();
  makeNoise(p.x, p.y, def.noise, 'gun');
  G.shake = Math.max(G.shake, def.pellets ? 6 : def.rate < 0.1 ? 2.2 : 3);
  const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
  G.kick = { x: -ca * (def.pellets ? 5 : 2.5), y: -sa * (def.pellets ? 5 : 2.5) };
  p.kvx -= ca * (def.pellets ? 60 : 14); p.kvy -= sa * (def.pellets ? 60 : 14);
  G.effects.push({ kind: 'flash', x: p.x + ca * 9, y: p.y - 3 + sa * 9, r: def.pellets ? 14 : 9, t: 0.06 });
  G.effects.push({ kind: 'shell', x: p.x, y: p.y - 3, vx: -sa * rand(30, 60) - ca * 10, vy: ca * rand(30, 60) - 40, t: 0.5, col: def.pellets ? '#c84a3a' : '#e0b84a' });
  G.muzzle = 0.08;
  const n = def.pellets || 1, spread = def.spread * (1 - 0.06 * G.skills.shoot.lv) * (p.moving ? 1.3 : 1);
  for (let k = 0; k < n; k++) {
    const a = p.aim + rand(-spread, spread), dx = Math.cos(a), dy = Math.sin(a);
    const step = 3, hitSet = new Set(); let ex = p.x, ey = p.y, left = def.pierce || 1, wall = false;
    for (let s = 6; s < def.range; s += step) {
      ex = p.x + dx * s; ey = p.y - 3 + dy * s;
      if (G.world.solidAt(ex, ey) && G.world.opaque[G.world.idx(Math.floor(ex / TILE), Math.floor(ey / TILE))]) { wall = true; break; }
      const z = G.zombies.find(z => z.state !== 'dead' && !hitSet.has(z) && Math.hypot(z.x - ex, z.y - 4 - ey) < z.r + 4);
      if (!z) continue;
      hitSet.add(z);
      const crit = Math.random() < 0.12 + 0.01 * G.skills.shoot.lv;
      let dmg = def.dmg * (1 + 0.04 * G.skills.shoot.lv) * rand(0.9, 1.1) * (crit ? 2 : 1);
      if (z.def.armor && Math.abs(angDiff(z.face, Math.atan2(p.y - z.y, p.x - z.x))) < 1.2) dmg *= 0.5;
      const kb = def.pellets ? 70 : 110;
      damageZombie(z, dmg, dx * kb, dy * kb, 'gun');
      if (crit) G.effects.push({ kind: 'num', x: z.x, y: z.y - 22, text: '치명타!', t: 0.7, col: '#ffd84a' });
      blood(z, dx, dy);
      gainXp('shoot', 1);
      if (--left <= 0) break;
    }
    G.projectiles.push({ kind: 'tracer', x: p.x + dx * 8, y: p.y - 3 + dy * 8, ex, ey, t: 0 });
    if (wall) for (let q = 0; q < 3; q++) G.effects.push({ kind: 'part', x: ex - dx * 2, y: ey - dy * 2, vx: -dx * rand(20, 70) + rand(-30, 30), vy: -dy * rand(20, 70) + rand(-30, 30), t: rand(0.1, 0.25), col: '#ffe9a0' });
  }
  if (slot.mag <= 0 && countItem(def.ammo) > 0) startReload();
}

function blood(z, dx, dy) {
  const col = z.def.fog ? '#c4d6de' : z.def.gas ? '#9ab83a' : '#7a2a24';
  for (let q = 0; q < 5; q++) G.effects.push({ kind: 'part', x: z.x, y: z.y - 4, vx: dx * rand(40, 120) + rand(-40, 40), vy: dy * rand(40, 120) + rand(-40, 40), t: rand(0.2, 0.5), col });
  G.splats.push({ x: z.x + dx * rand(4, 12), y: z.y + dy * rand(4, 12), r: rand(1.5, 3.5), col, t: 25 });
  if (G.splats.length > 220) G.splats.shift();
}

export function consume(i) {
  const p = G.player, s = p.inv[i]; if (!s) return;
  const d = ITEMS[s.id];
  if (d.type === 'med' && d.heal && p.hp >= p.maxHp && !d.cure) { toast('체력이 이미 가득해요', '#ccc', 1.2); return; }
  if (d.food) p.food = clamp(p.food + d.food, 0, 100);
  if (d.water) p.water = clamp(p.water + d.water, 0, 100);
  if (d.rest) p.fatigue = clamp(p.fatigue - d.rest, 0, 100);
  if (d.heal) p.hp = clamp(p.hp + d.heal, 0, p.maxHp);
  if (d.cure) p.infection = clamp(p.infection - d.cure, 0, 100);
  s.n--; if (s.n <= 0) p.inv[i] = null;
  d.type === 'med' ? sfx.pickup() : sfx.eat();
  toast(`${d.ko} 사용`, '#cfe8b0', 1.2);
  p.atkCd = 0.4;
}

function placeTrap() {
  const p = G.player;
  const x = p.x + Math.cos(p.aim) * 12, y = p.y + Math.sin(p.aim) * 12;
  if (G.world.solidAt(x, y)) return;
  removeItem('trap', 1); G.traps.push({ x, y, uses: 3 }); sfx.wood(); toast('함정을 설치했어요', '#cfe8b0', 1.2); p.atkCd = 0.4;
}

// ---------- 상호작용 ----------
export function findInteract() {
  const p = G.player, W = G.world;
  let best = null, bd = 22;
  const consider = (o, d, kind, label) => { if (d < bd) { bd = d; best = { o, kind, label }; } };
  for (const c of G.companions) if (c.hp > 0 && c.state !== 'dead') consider(c, dist(c, p), 'comp', c.state === 'trapped' ? `${c.name} 구출하기` : `${josa(c.name, '과', '와')} 이야기`);
  if (G.trader && G.trader.here) consider(G.trader, dist(G.trader, p), 'trader', '상인과 거래');
  for (const b of W.barricades) { const cx = (b.x + b.w / 2) * TILE, cy = (b.y + b.h / 2) * TILE; consider(b, Math.hypot(cx - p.x, cy - p.y) - 4, 'barricade', b.hp >= b.max ? '바리케이드 (튼튼함)' : '바리케이드 수리'); }
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  for (const pr of W.props) {
    if (Math.abs(pr.x - tx) > 4 || Math.abs(pr.y - ty) > 4) continue;
    const def = PROPS[pr.type];
    if (!def.search && !def.use) continue;
    if (def.search && pr.looted) continue;
    if (pr.hidden && def.use !== 'radio' && !def.fac) continue;
    if (pr.hidden) continue;
    const cx = Math.max(pr.x * TILE, Math.min(p.x, (pr.x + pr.w) * TILE)), cy = Math.max(pr.y * TILE, Math.min(p.y, (pr.y + pr.h) * TILE));
    const d = Math.hypot(cx - p.x, cy - p.y) + 4;
    const labels = { bed: '침대 (잠자기)', bench: '작업대 (제작)', storage: '보관함', plan: '은신처 계획표 (업그레이드)', radio: '무전기', garden: '텃밭', rain: '빗물 받이', generator: '발전기', tower: '감시탑' };
    consider(pr, d, def.search ? 'search' : 'use', def.search ? '뒤지기' : labels[def.use]);
  }
  return best;
}

export function startSearch(pr) {
  const p = G.player;
  p.action = { kind: 'search', o: pr, t: 0, dur: PROPS[pr.type].search * (pr.type === 'drop' ? 1 : 1) };
  makeNoise(p.x, p.y, 28, 'search');
}
export function startRepair(b) {
  const p = G.player;
  if (b.hp >= b.max) { toast('바리케이드가 튼튼해요', '#ccc', 1.2); return; }
  if (countItem('wood', true) + countItem('board', true) <= 0) { toast('나무판자나 보강 판자가 필요해요', '#ffb0a0', 1.5); return; }
  p.action = { kind: 'repair', o: b, t: 0, dur: 0.8 };
}

function updateAction(p, dt) {
  const a = p.action;
  a.t += dt;
  if (a.kind === 'search' && a.t >= a.dur) { finishSearch(a.o); p.action = null; }
  if (a.kind === 'repair' && a.t >= a.dur) {
    const b = a.o; a.t = 0;
    if (countItem('board', true) > 0) { removeItem('board', 1, true); b.hp = Math.min(b.max, b.hp + 80); }
    else if (countItem('wood', true) > 0) { removeItem('wood', 1, true); b.hp = Math.min(b.max, b.hp + 25); }
    else { p.action = null; toast('재료가 떨어졌어요', '#ffb0a0', 1.2); return; }
    sfx.wood(); makeNoise(p.x, p.y, 50, 'repair');
    G.world.refreshBlock(G.chapter); G.flowShelterDirty = true;
    G.tutFlags.barricade = true;
    if (b.hp >= b.max) { p.action = null; toast('바리케이드 수리 완료!', '#cfe8b0', 1.5); }
  }
}

function finishSearch(pr) {
  pr.looted = true; G.looted.add(pr.id);
  const table = LOOT[pr.loot] || LOOT.house;
  let n = pr.type === 'drop' ? 4 : randi(0, 2) + (Math.random() < 0.5 ? 1 : 0);
  n = Math.round(n * G.diff.loot);
  if (pr.type === 'drop') { makeNoise(pr.x * TILE, pr.y * TILE, 380, 'gun'); toast('보급 상자를 열었어요! 신호탄 소리에 좀비가 몰려와요', '#ffd84a', 3); G.drop = null; }
  if (n <= 0) { toast('아무것도 없어요', '#aaa', 1.2); G.tutFlags.loot = true; return; }
  const got = [];
  for (let k = 0; k < n; k++) {
    const list = table.filter(([id]) => !(id === 'radio' && G.chapter < 9));
    const id = pickWeighted(list);
    const [a, b] = LOOT_AMOUNT[id] || [1, 1];
    const cnt = randi(a, b);
    const left = addItem(id, cnt);
    if (left > 0) spawnDrop(id, G.player.x + rand(-6, 6), G.player.y + rand(-6, 6), left);
    got.push(`${ITEMS[id].ko}${cnt > 1 ? '×' + cnt : ''}`);
  }
  sfx.pickup(); toast('획득: ' + got.join(', '), '#cfe8b0', 2.5);
  G.tutFlags.loot = true;
}

export { logEvent };
