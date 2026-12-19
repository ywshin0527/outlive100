// OUTLIVE 100 — 좀비 AI: 시야·청각·후각, 상태(배회→의심→추격→수색)
import { ZOMBIES, TILE, WEATHER, ITEMS, LOOT } from './data.js';
import { G, josa, rand, randi, dist, angDiff, clamp, makeNoise, toast, isNight, logEvent, pickWeighted, inShelter } from './state.js';
import { sfx } from './audio.js';
import { hurtPlayer, gainXp } from './player.js';
import { spawnDrop, burst } from './fx.js';

let nextId = 1;
export function makeZombie(type, x, y, state = 'wander') {
  const def = ZOMBIES[type];
  const scale = 1 + Math.max(0, G.day - 1) * 0.012;
  const hp = Math.round(def.hp * G.diff.zHp * (def.boss ? 1 : scale));
  const z = {
    id: nextId++, type, def, x, y, r: def.r || (def.small ? 4 : 5), hp, maxHp: hp,
    state, face: rand(0, Math.PI * 2), tx: x, ty: y, timer: rand(1, 4), atkCd: 0, iconT: 0, icon: '', flash: 0, stun: 0,
    kvx: 0, kvy: 0, anim: rand(0, 10), lostT: 0, seen: false, alpha: 1, homeX: x, homeY: y, screamCd: 0, chargeT: 0, phase: 1,
  };
  if (def.sleep && state === 'wander') z.state = 'sleep';
  if (def.lurk && state === 'wander') z.state = 'lurk';
  G.zombies.push(z);
  return z;
}

function senseMul() { const w = WEATHER[G.weather] || {}; return G.diff.senses * (w.sight || 1); }

// 플레이어가 보이는가
function canSee(z, p) {
  if (p.dead || p.sleeping) return false;
  const d = dist(z, p);
  let range = z.def.sight * senseMul();
  if (z.def.fog && G.weather === 'fog') range = z.def.sight * 1.2;
  if (isNight()) range *= p.light ? 1.35 : 0.6;
  if (p.crouch) range *= 0.6;
  if (z.state === 'chase') range *= 1.4;
  if (d > range) return false;
  if (d > 14 && z.state !== 'chase') {
    const a = Math.atan2(p.y - z.y, p.x - z.x);
    const fov = (z.def.fov * Math.PI / 180) * (z.state === 'sus' ? 1.3 : 1);
    if (Math.abs(angDiff(a, z.face)) > fov) return false;
  }
  // 다른 건물 안에 있으면 벽으로 막힘
  return G.world.los(z.x, z.y, p.x, p.y);
}

export function alertZombie(z, x, y, chase) {
  if (z.state === 'dead') return;
  if (chase) { if (z.state !== 'chase') { z.state = 'chase'; z.icon = '!'; z.iconT = 1.2; } z.tx = x; z.ty = y; z.lostT = 0; return; }
  if (z.state === 'chase' || z.state === 'lurk') return;
  if (z.state === 'sleep') { z.state = 'sus'; }
  z.state = z.state === 'shelter' ? 'shelter' : 'sus'; z.tx = x + rand(-10, 10); z.ty = y + rand(-10, 10); z.timer = 6; z.icon = '?'; z.iconT = 1.2;
}

function hearNoises(z) {
  for (const n of G.noises) {
    if (!n.fresh) continue;
    const d = Math.hypot(n.x - z.x, n.y - z.y);
    let r = n.r * z.def.hear * G.diff.senses;
    if (z.state === 'sleep') r *= 0.45;
    if (d < r) {
      if (z.state === 'sleep' && n.src === 'player' && n.r < 20) continue;
      if (n.src === 'scream') alertZombie(z, G.player.x, G.player.y, true);
      else if (z.state === 'shelter' && n.src !== 'gun') continue;
      else alertZombie(z, n.x, n.y, false);
    }
  }
}

function moveToward(z, x, y, speed, dt) {
  const dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy);
  if (d < 1) return true;
  z.face = Math.atan2(dy, dx);
  const s = Math.min(d, speed * dt);
  z.blocked = false;
  G.world.move(z, dx / d * s, dy / d * s);
  return false;
}

function followFlow(z, field, speed, dt) {
  const W = G.world.w, tx = Math.floor(z.x / TILE), ty = Math.floor(z.y / TILE), i = ty * W + tx;
  const cur = field[i];
  if (cur < 0) return false;
  let best = null, bd = cur;
  for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = tx + ox, ny = ty + oy, j = ny * W + nx, v = field[j];
    if (v < 0 || v >= bd) continue;
    if (ox && oy && (field[ty * W + nx] < 0 || field[ny * W + tx] < 0)) continue;
    bd = v; best = [nx, ny];
  }
  if (!best) return false;
  moveToward(z, best[0] * TILE + TILE / 2, best[1] * TILE + TILE / 2, speed, dt);
  return true;
}

export function updateZombie(z, dt) {
  const p = G.player, def = z.def;
  z.anim += dt;
  if (z.flash > 0) z.flash -= dt;
  if (z.iconT > 0) z.iconT -= dt;
  if (z.atkCd > 0) z.atkCd -= dt;
  if (z.screamCd > 0) z.screamCd -= dt;
  // 넉백
  if (z.kvx || z.kvy) { G.world.move(z, z.kvx * dt, z.kvy * dt); z.kvx *= 0.82; z.kvy *= 0.82; if (Math.abs(z.kvx) + Math.abs(z.kvy) < 4) z.kvx = z.kvy = 0; }
  if (z.stun > 0) { z.stun -= dt; return; }
  // 함정
  for (const tr of G.traps) if (tr.uses > 0 && Math.hypot(tr.x - z.x, tr.y - z.y) < 9 && !(z.trapCd > 0)) { damageZombie(z, 40, 0, 0, 'trap'); tr.uses--; z.trapCd = 1; z.stun = 0.5; }
  if (z.trapCd > 0) z.trapCd -= dt;
  // 불
  for (const f of G.fires) if (Math.hypot(f.x - z.x, f.y - z.y) < f.r) damageZombie(z, 22 * dt, 0, 0, 'fire', true);
  if (z.state === 'dead') return;

  // 투명도 (안개쟁이·잠복꾼·기어다니미)
  const lit = inBeam(z);
  const dp = dist(z, p);
  if (def.fog) z.alpha = lit || dp < 30 ? 0.85 : 0.18;
  else if (def.lurk) z.alpha = lit || dp < 50 || z.state === 'chase' ? 1 : 0.22;
  else if (def.small) z.alpha = lit || dp < 70 ? 1 : 0.55;
  else z.alpha = 1;

  hearNoises(z);
  const sees = canSee(z, p);
  // 후각
  if (!sees && def.smell && p.hp < 40 && dp < 110 && z.state !== 'chase' && z.state !== 'sleep') { z.state = 'sus'; z.tx = p.x; z.ty = p.y; z.timer = 4; }
  if (sees && z.state !== 'chase' && z.state !== 'flee') {
    if (z.state === 'sleep' && dp > 18) { /* 자는 중엔 눈 감고 있음 */ }
    else {
      alertZombie(z, p.x, p.y, true);
      if (!def.scream) { sfx.groan(); makeNoise(z.x, z.y, 70, 'groan'); }
      if (def.lurk) z.lunge = 0.7;
    }
  }
  if (z.state === 'sleep' && dp < (p.crouch ? 9 : 18)) alertZombie(z, p.x, p.y, true);

  // 대장 버프
  let spMul = 1;
  for (const l of G.leaders) if (l !== z && l.state !== 'dead' && Math.hypot(l.x - z.x, l.y - z.y) < 90) { spMul = 1.3; break; }
  if (z.boss && z.phase >= 2) spMul *= 1.25;

  switch (z.state) {
    case 'sleep': case 'lurk': break;
    case 'wander': {
      z.timer -= dt;
      if (z.timer <= 0) { z.timer = rand(2, 6); if (Math.random() < 0.35) { z.tx = z.x; z.ty = z.y; } else { const a = rand(0, Math.PI * 2), r = rand(16, 70); z.tx = z.homeX + Math.cos(a) * r; z.ty = z.homeY + Math.sin(a) * r; } }
      moveToward(z, z.tx, z.ty, def.sp * spMul, dt);
      break;
    }
    case 'sus': {
      z.timer -= dt;
      const arrived = moveToward(z, z.tx, z.ty, def.sp * 1.5 * spMul, dt) || z.blocked && Math.random() < 0.02;
      if (arrived) { z.face += dt * 2; }
      if (z.timer <= 0) { z.state = 'wander'; z.homeX = z.x; z.homeY = z.y; }
      break;
    }
    case 'chase': {
      if (sees) { z.tx = p.x; z.ty = p.y; z.lostT = 0; } else z.lostT += dt;
      if (z.lostT > 3) { z.state = 'search'; z.timer = 4; z.icon = '?'; z.iconT = 1; break; }
      let sp = def.chase * spMul * (z.lunge > 0 ? 2.2 : 1);
      if (z.lunge > 0) z.lunge -= dt;
      if (def.scream && sees) { // 울보: 비명
        if (z.screamCd <= 0) { z.screamCd = 6; sfx.scream(); makeNoise(z.x, z.y, 240, 'scream'); toast('울보가 비명을 질렀어요! 좀비가 몰려와요', '#ff8a7a'); G.effects.push({ kind: 'ring', x: z.x, y: z.y, r: 4, max: 120, t: 0.8, col: '255,120,120' }); }
        z.face = Math.atan2(p.y - z.y, p.x - z.x);
        break;
      }
      if (def.charge) { if (updateCharge(z, dt, sees)) break; }
      if (def.final) updateMutant(z, dt, sees);
      if (sees || dp < 40) moveToward(z, z.tx, z.ty, sp, dt);
      else if (!followFlow(z, G.flowPlayer, sp, dt)) moveToward(z, z.tx, z.ty, sp, dt);
      { const bar = nearBarricade(z); if (bar && z.atkCd <= 0 && inShelter(p)) { hitBarricade(bar.b, def.dmg * 0.6 * (def.barricade || 1) * G.diff.zDmg, z); z.atkCd = 1.2; } }
      tryAttackPlayer(z);
      break;
    }
    case 'search': {
      z.timer -= dt;
      if (moveToward(z, z.tx, z.ty, def.sp * 1.2, dt)) { z.face += dt * 3; }
      if (z.timer <= 0) { z.state = 'wander'; z.homeX = z.x; z.homeY = z.y; }
      break;
    }
    case 'flee': {
      z.timer -= dt;
      const a = Math.atan2(z.y - p.y, z.x - p.x);
      moveToward(z, z.x + Math.cos(a) * 30, z.y + Math.sin(a) * 30, def.chase, dt);
      if (z.timer <= 0) { z.state = 'wander'; z.homeX = z.x; z.homeY = z.y; }
      break;
    }
    case 'shelter': { // 밤 습격: 은신처로 향함
      if (def.charge && sees && updateCharge(z, dt, sees)) break;
      if (def.final) updateMutant(z, dt, sees);
      const sp = def.chase * 0.7 * spMul;
      const bar = nearBarricade(z);
      if (bar) { z.face = Math.atan2(bar.cy - z.y, bar.cx - z.x); if (z.atkCd <= 0) { hitBarricade(bar.b, def.dmg * 0.6 * (def.barricade || 1) * G.diff.zDmg, z); z.atkCd = 1.2; } }
      else if (inShelter(z) || !followFlow(z, G.flowShelter, sp, dt)) {
        // 은신처 안이거나 길이 없으면 플레이어나 동료를 노림
        const tgt = nearestTarget(z);
        moveToward(z, tgt.x, tgt.y, sp, dt);
      }
      tryAttackPlayer(z);
      break;
    }
  }
  if (z.state !== 'shelter') tryAttackCompanions(z);
}

function inBeam(z) {
  const p = G.player; if (!p.light) return false;
  const d = dist(z, p); if (d > 140) return false;
  return Math.abs(angDiff(Math.atan2(z.y - p.y, z.x - p.x), p.aim)) < 0.42;
}

function nearestTarget(z) {
  let best = G.player, bd = G.player.sleeping ? 1e9 : dist(z, G.player);
  for (const c of G.companions) if (c.state === 'home' && c.hp > 0) { const d = dist(z, c); if (d < bd) { bd = d; best = c; } }
  return best;
}

function nearBarricade(z) {
  for (const b of G.world.barricades) {
    if (b.hp <= 0) continue;
    for (const [tx, ty] of b.tiles) {
      const cx = tx * TILE + 8, cy = ty * TILE + 8;
      if (Math.abs(cx - z.x) < 8 + z.r + 3 && Math.abs(cy - z.y) < 8 + z.r + 3) return { b, cx, cy };
    }
  }
  return null;
}

export function hitBarricade(b, dmg, z) {
  b.hp -= dmg; sfx.wood();
  G.effects.push({ kind: 'chip', x: b.x * TILE + 8, y: b.y * TILE + 8, t: 0.4 });
  if (b.hp <= 0) { b.hp = 0; G.world.refreshBlock(G.chapter); sfx.break(); toast(b.kind === 'door' ? '문 바리케이드가 부서졌어요!' : '창문 바리케이드가 부서졌어요!', '#ff6a5a'); G.flowShelterDirty = true; if (G.player.sleeping) G.wake = '바리케이드가 부서졌어요!'; }
}

function tryAttackPlayer(z) {
  const p = G.player;
  if (z.def.dmg <= 0 || p.dead || p.sleeping) return;
  const d = dist(z, p);
  if (d < z.r + p.r + 5 && z.atkCd <= 0) {
    z.atkCd = 1.1;
    const dmg = z.def.dmg * G.diff.zDmg * (1 + Math.max(0, G.day - 1) * 0.006);
    hurtPlayer(dmg, z);
    if (z.def.grab) { p.grabbed = 1.6; toast('물귀신에게 붙잡혔어요!', '#9fd3e6', 1.5); }
  }
}
function tryAttackCompanions(z) {
  if (z.def.dmg <= 0 || z.atkCd > 0) return;
  for (const c of G.companions) {
    if (c.hp <= 0 || c.state === 'trapped' && z.state !== 'chase') continue;
    if (dist(z, c) < z.r + 10 && (c.state === 'follow' || c.state === 'home' || c.state === 'trapped')) { z.atkCd = 1.2; c.hp -= z.def.dmg * G.diff.zDmg; c.flash = 0.15; if (c.hp <= 0) companionDied(c); return; }
  }
}
export function companionDied(c) {
  c.hp = 0; c.state = 'dead'; toast(`${josa(c.name, '이', '가')} 쓰러졌어요...`, '#ff6a5a', 4); logEvent(`${josa(c.name, '을', '를')} 잃었다`);
}

// 거인: 돌진
function updateCharge(z, dt, sees) {
  const p = G.player;
  if (z.chargeT > 0) { // 돌진 중
    z.chargeT -= dt; z.blocked = false;
    G.world.move(z, Math.cos(z.chargeA) * 170 * dt, Math.sin(z.chargeA) * 170 * dt);
    if (dist(z, p) < z.r + p.r + 4 && !z.chargeHit) { z.chargeHit = true; hurtPlayer(z.def.dmg * 1.3 * G.diff.zDmg, z, 260); }
    if (z.blocked) { z.chargeT = 0; z.stun = 2.5; G.shake = 8; sfx.boom(); toast('거인이 벽에 부딪혀 기절했어요! 지금이에요!', '#ffd84a', 2); }
    return true;
  }
  if (z.windup > 0) { z.windup -= dt; if (z.windup <= 0) { z.chargeT = 1.1; z.chargeHit = false; z.chargeA = Math.atan2(p.y - z.y, p.x - z.x); } return true; }
  z.chargeCd = (z.chargeCd ?? 3) - dt;
  const d = dist(z, p);
  if (sees && z.chargeCd <= 0 && d > 40 && d < 170) { z.windup = 0.7; z.chargeCd = 5; z.icon = '!'; z.iconT = 0.7; return true; }
  return false;
}
// 변이체: 체력에 따라 변신
function updateMutant(z, dt, sees) {
  const r = z.hp / z.maxHp;
  if (z.phase === 1 && r < 0.66) { z.phase = 2; toast('변이체가 변신했어요! 작은 좀비들을 불러냅니다', '#ff7ad9', 3); G.shake = 10; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; makeZombie(pickWeighted([['runner', 2], ['wanderer', 2], ['crawler', 1]]), z.x + Math.cos(a) * 24, z.y + Math.sin(a) * 24, 'chase'); } }
  if (z.phase === 2 && r < 0.33) { z.phase = 3; toast('변이체가 마지막 모습으로 변했어요! 독을 뱉어요', '#ff7ad9', 3); G.shake = 12; }
  if (z.phase === 3 && sees) {
    z.spitCd = (z.spitCd ?? 2) - dt;
    if (z.spitCd <= 0) { z.spitCd = 1.8; const a = Math.atan2(G.player.y - z.y, G.player.x - z.x); for (const o of [-0.25, 0, 0.25]) G.projectiles.push({ kind: 'spit', x: z.x, y: z.y, vx: Math.cos(a + o) * 110, vy: Math.sin(a + o) * 110, t: 2.2 }); }
  }
}

// ---------- 피해와 죽음 ----------
export function damageZombie(z, dmg, kx, ky, src, quiet) {
  if (z.state === 'dead') return;
  z.hp -= dmg; z.flash = quiet ? z.flash : 0.12;
  if (kx || ky) { const k = z.def.boss ? 0.15 : 1; z.kvx += kx * k; z.kvy += ky * k; }
  if (!quiet) G.effects.push({ kind: 'num', x: z.x, y: z.y - 12, text: String(Math.round(dmg)), t: 0.7, col: dmg >= 40 ? '#ffd84a' : '#ffffff' });
  if (z.state === 'sleep' || z.state === 'lurk' || z.state === 'wander' || z.state === 'sus') alertZombie(z, G.player.x, G.player.y, true);
  if (z.hp <= 0) killZombie(z, src);
}

export function killZombie(z, src) {
  z.state = 'dead'; z.hp = 0;
  G.corpses.push({ type: z.type, x: z.x, y: z.y, t: 20 });
  burst(z.x, z.y, z.def.fog ? '#c4d6de' : '#6a7a5a', 8);
  G.stats.kills = (G.stats.kills || 0) + 1; G.stats.byType[z.type] = (G.stats.byType[z.type] || 0) + 1;
  G.chapterKills = (G.chapterKills || 0) + 1;
  if (src === 'melee' || src === 'sneak') gainXp('melee', 5);
  if (src === 'gun') gainXp('shoot', 5);
  if (z.def.gas) { G.fires.push({ kind: 'gas', x: z.x, y: z.y, r: 28, t: 5 }); toast('독가스! 피하세요', '#c9e66a', 1.5); }
  if (z.def.leader) { toast('무리 대장을 쓰러뜨렸어요! 무리가 흩어집니다', '#ffd84a', 3); for (const o of G.zombies) if (o.state !== 'dead' && !o.def.boss && dist(o, z) < 160) { o.state = 'flee'; o.timer = 5; } logEvent('무리 대장을 쓰러뜨렸다'); }
  if (z.def.boss) { logEvent(z.type === 'giant' ? '거인을 쓰러뜨렸다' : '변이체를 쓰러뜨렸다'); toast(z.type === 'giant' ? '거인을 쓰러뜨렸어요!' : '변이체를 쓰러뜨렸어요!', '#ffd84a', 4); G.shake = 14; sfx.boom(); }
  // 연속 처치
  G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 3; G.comboPop = 1;
  if ([10, 25, 50, 100].includes(G.combo)) { toast(`${G.combo}연속 처치!`, '#ffd84a', 2); sfx.day(); }
  burst(z.x, z.y, z.def.gas ? '#9ab83a' : '#7a2a24', 10, 90);
  // 탄약: 들고 있는 총의 탄약을 자주 떨어뜨린다
  if (src !== 'guard' && Math.random() < (z.def.boss ? 1 : 0.32)) {
    const hold = G.player.inv[G.player.sel], hd = hold && ITEMS[hold.id];
    const ammo = hd && hd.type === 'gun' ? hd.ammo : 'ammo9';
    const amt = ammo === 'shells' ? randi(2, 4) : randi(5, 11);
    spawnDrop(ammo, z.x + rand(-5, 5), z.y + rand(-5, 5), z.def.boss ? amt * 4 : amt);
  }
  // 떨어뜨리는 물자
  let chance = z.def.rich ? 0.75 : z.def.boss ? 1 : 0.12;
  if (Math.random() < chance) {
    const table = z.def.rich ? LOOT.military : z.def.boss ? LOOT.drop : [['bandage', 2], ['snack', 2], ['cloth', 3], ['bottle', 2], ['ammo9', G.chapter >= 5 ? 1 : 0], ['nails', 2]];
    const n = z.def.boss ? 5 : 1;
    for (let k = 0; k < n; k++) { const id = pickWeighted(table.filter(([i]) => i !== 'radio' || z.def.rich)); spawnDrop(id, z.x + rand(-8, 8), z.y + rand(-8, 8)); }
  }
}
