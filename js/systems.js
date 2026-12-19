// OUTLIVE 100 — 시간 흐름, 스폰, 밤 습격, 은신처, 동료, 이벤트, 저장, 죽음, 엔딩
import { TILE, DAY_SECONDS, TOTAL_DAYS, CHECKPOINT_EVERY, DIFFICULTY, DISTRICTS, ZOMBIES, ITEMS, RECIPES, UPGRADES, COMPANION_NAMES, CHAPTERS, TUTORIAL, WEATHER } from './data.js';
import { G, josa, rand, randi, dist, toast, logEvent, addItem, removeItem, countItem, hasAll, payAll, addStorage, ensureInv, pickWeighted, isNight, inShelter, DAY_PART, makeNoise } from './state.js';
import { World, T, PROPS, MAP_W, MAP_H } from './world.js';
import { renderGround } from './gfx.js';
import { makeZombie, updateZombie, companionDied, damageZombie, alertZombie } from './zombies.js';
import { makePlayer, updatePlayer, gainXp } from './player.js';
import { updateFx, pickupDrops, burst } from './fx.js';
import { sfx, setAmbient } from './audio.js';

PROPS.drop = { w: 1, h: 1, solid: 1, loot: 'drop', search: 2.5 };

const SAVE_DAY = 'o100_day', SAVE_CP = 'o100_cp', META = 'o100_meta';

export function loadMeta() { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch (e) { return {}; } }
export function saveMeta(m) { localStorage.setItem(META, JSON.stringify(m)); }
export function hasSave() { return !!localStorage.getItem(SAVE_DAY); }
export function saveInfo() { try { const s = JSON.parse(localStorage.getItem(SAVE_DAY)); return s && { day: s.day, diff: DIFFICULTY[s.diffKey].ko, endless: s.endless }; } catch (e) { return null; } }

// ---------- 새 게임 ----------
function baseState(diffKey, seed, endless) {
  G.diffKey = diffKey; G.diff = DIFFICULTY[diffKey]; G.endless = !!endless;
  G.seed = seed;
  G.world = new World(seed);
  G.day = 1; G.time = 4; G.chapter = endless ? 10 : 1; G.weather = 'clear';
  G.zombies = []; G.drops = []; G.projectiles = []; G.fires = []; G.corpses = []; G.splats = []; G.combo = 0; G.comboT = 0; G.raidT = 75; G.traps = []; G.effects = []; G.noises = []; G.toasts = []; G.leaders = [];
  G.companions = []; G.trader = null; G.drop = null;
  G.shelter = { lv: Object.fromEntries(Object.entries(UPGRADES).map(([k, u]) => [k, u.start])), storage: {} };
  G.skills = { melee: { lv: 1, xp: 0 }, shoot: { lv: 1, xp: 0 }, craft: { lv: 1, xp: 0 }, stealth: { lv: 1, xp: 0 } };
  G.stats = { kills: 0, byType: {}, crafted: 0, rescued: 0 };
  G.seen = new Set(); G.looted = new Set(); G.journal = []; G.chapterLog = []; G.chapterKills = 0;
  G.flags = { radioSent: false }; G.tutFlags = {}; G.tut = -1; G.dist = 0;
  G.explored = new Uint8Array(MAP_W * MAP_H);
  G.player = makePlayer(G.world.shelterSpawn.x, G.world.shelterSpawn.y);
  G.hordeT = 5; G.spawnT = 0; G.flowT = 0; G.bossSpawned = {};
}

export function newGame(diffKey, endless = false) {
  baseState(diffKey, (Math.random() * 1e9) | 0, endless);
  const p = G.player; ensureInv();
  addItem('pistol', 1); addItem('bat', 1); addItem('water', 1); addItem('canned', 1); addItem('bandage', 1); addItem('ammo9', 72);
  Object.assign(G.shelter.storage, { wood: 6, cloth: 2, nails: 4, canned: 1, water: 2 });
  if (endless) { addItem('smg', 1); addItem('ammo9', 90); Object.assign(G.shelter.storage, { wood: 12, nails: 8, scrap: 4 }); }
  setupWorldState({ barHp: [60, 100, 100] });
  const meta = loadMeta();
  G.tut = endless || meta.tutorialDone ? -1 : 0;
  G.weather = 'clear';
  G.mode = 'play';
  saveGame(SAVE_DAY); localStorage.removeItem(SAVE_CP);
  saveGame(SAVE_CP);
  p.light = false;
}

function setupWorldState(o = {}) {
  const W = G.world;
  const maxHp = [0, 100, 180, 280][G.shelter.lv.barricade];
  W.barricades.forEach((b, i) => { b.max = maxHp; b.hp = o.barHp ? Math.min(maxHp, o.barHp[i]) : maxHp; });
  for (const pr of W.props) {
    const def = PROPS[pr.type];
    if (def.fac) { pr.hidden = !(G.shelter.lv[def.fac] > 0); W.setProp(pr); }
    if (G.looted.has(pr.id)) pr.looted = true;
  }
  W.refreshBlock(G.chapter);
  G.ground = renderGround(W);
  G.flowShelterDirty = true; G.flowPlayer = W.flow([[0, 0]], 1);
}

// ---------- 저장 ----------
function packBits(a) { let s = ''; for (let i = 0; i < a.length; i += 8) { let v = 0; for (let k = 0; k < 8; k++) if (a[i + k]) v |= 1 << k; s += String.fromCharCode(v); } return btoa(s); }
function unpackBits(str, n) { const s = atob(str), a = new Uint8Array(n); for (let i = 0; i < s.length; i++) { const v = s.charCodeAt(i); for (let k = 0; k < 8; k++) if (v & (1 << k) && i * 8 + k < n) a[i * 8 + k] = 1; } return a; }

export function serialize() {
  const p = G.player;
  return {
    v: 1, seed: G.seed, diffKey: G.diffKey, endless: G.endless, day: G.day, time: G.time, chapter: G.chapter, weather: G.weather,
    player: { x: p.x, y: p.y, hp: p.hp, food: p.food, water: p.water, fatigue: p.fatigue, infection: p.infection, inv: p.inv, sel: p.sel },
    skills: G.skills, shelter: G.shelter, barHp: G.world.barricades.map(b => b.hp), looted: [...G.looted],
    companions: G.companions.map(c => ({ k: c.k, name: c.name, state: c.state, role: c.role, hp: c.hp, x: c.x, y: c.y })),
    stats: G.stats, seen: [...G.seen], journal: G.journal, flags: G.flags, explored: packBits(G.explored),
    drop: G.drop, chapterLog: G.chapterLog, chapterKills: G.chapterKills, tut: G.tut, dist: G.dist, bossSpawned: G.bossSpawned,
  };
}
export function saveGame(key = SAVE_DAY) { try { localStorage.setItem(key, JSON.stringify(serialize())); } catch (e) { console.warn(e); } }

export function loadGame(key = SAVE_DAY) {
  const s = JSON.parse(localStorage.getItem(key));
  if (!s) return false;
  applySave(s);
  return true;
}
function applySave(s) {
  baseState(s.diffKey, s.seed, s.endless);
  G.day = s.day; G.time = s.time; G.chapter = s.chapter; G.weather = s.weather;
  G.skills = s.skills; G.shelter = s.shelter; G.looted = new Set(s.looted);
  G.stats = s.stats; G.seen = new Set(s.seen); G.journal = s.journal; G.flags = s.flags; G.dist = s.dist || 0;
  G.explored = unpackBits(s.explored, MAP_W * MAP_H); G.chapterLog = s.chapterLog || []; G.chapterKills = s.chapterKills || 0; G.tut = s.tut ?? -1; G.bossSpawned = s.bossSpawned || {};
  const p = G.player; Object.assign(p, s.player); ensureInv();
  setupWorldState({ barHp: s.barHp });
  if (G.world.solidAt(p.x, p.y)) { p.x = G.world.shelterSpawn.x; p.y = G.world.shelterSpawn.y; }
  G.companions = s.companions.filter(c => c.state !== 'dead').map(c => makeCompanion(c.k, c.state === 'trapped' ? 'trapped' : 'home', c));
  if (s.drop) { G.drop = s.drop; const pr = G.world.addProp('drop', s.drop.tx, s.drop.ty); if (pr) G.drop.prop = pr.id; }
  G.mode = 'play';
}

// ---------- 죽음 ----------
export function deathInfo() {
  if (G.endless) return { text: '무한 모드는 다시 살아날 수 없어요.', btn: '타이틀로' };
  const d = G.diff.death;
  if (d === 'day') return { text: `오늘(${G.day}일) 아침으로 돌아가요.`, btn: '다시 하기' };
  const cp = JSON.parse(localStorage.getItem(SAVE_CP) || 'null');
  const day = cp ? cp.day : 1;
  return { text: `${day}일 체크포인트로 돌아가요.${d === 'checkpoint-loss' ? ' 가방 속 물건 일부를 잃어요.' : ''}`, btn: '체크포인트에서 다시' };
}
export function respawn() {
  if (G.endless) { endRun(); return 'title'; }
  const d = G.diff.death;
  if (d === 'day') loadGame(SAVE_DAY);
  else {
    if (!loadGame(SAVE_CP)) newGame(G.diffKey);
    if (d === 'checkpoint-loss') {
      let lost = 0;
      for (let i = 0; i < G.player.inv.length; i++) { const s = G.player.inv[i]; if (s && Math.random() < 0.3) { if (s.n > 1) { const k = Math.ceil(s.n / 2); s.n -= k; } else G.player.inv[i] = null; lost++; } }
      if (lost) toast(`물건 ${lost}가지를 잃어버렸어요`, '#ffb0a0', 3);
    }
    saveGame(SAVE_DAY);
  }
  toast(`${G.day}일째. 다시 살아남자.`, '#fff', 3);
  return 'play';
}
function endRun() {
  const meta = loadMeta(); meta.best ||= {};
  if (G.endless) meta.best[G.diffKey] = Math.max(meta.best[G.diffKey] || 0, G.day);
  saveMeta(meta); localStorage.removeItem(SAVE_DAY); localStorage.removeItem(SAVE_CP);
}

// ---------- 동료 ----------
export function makeCompanion(k, state, o = {}) {
  const c = { k, id: 'comp' + k, name: COMPANION_NAMES[k].name, x: o.x ?? 0, y: o.y ?? 0, r: 5, passBar: true, hp: o.hp ?? 60, maxHp: 60, state, role: o.role || 'farmer', dir: 'down', frame: 0, anim: 0, flash: 0, shootCd: 0, wx: 0, wy: 0, wt: 0 };
  if (state === 'home') { c.x = G.world.shelterSpawn.x + rand(-30, 30); c.y = G.world.shelterSpawn.y + rand(-10, 10); }
  return c;
}
function updateCompanions(dt) {
  const p = G.player, W = G.world;
  for (const c of G.companions) {
    if (c.hp <= 0) continue;
    c.flash -= dt;
    let mx = 0, my = 0, sp = 0;
    if (c.state === 'follow') {
      const d = dist(c, p);
      if (d > 220) { c.x = p.x - Math.cos(p.aim) * 14; c.y = p.y - Math.sin(p.aim) * 14; }
      if (d > 24) { mx = p.x - c.x; my = p.y - c.y; sp = d > 60 ? 80 : 55; }
      if (inShelter(c)) { c.state = 'home'; c.role = 'farmer'; toast(`${josa(c.name, '이', '가')} 은신처에 합류했어요! 말을 걸어 역할을 정할 수 있어요`, '#cfe8b0', 4); logEvent(`${josa(c.name, '을', '를')} 구출했다`); G.stats.rescued++; G.survivor = null; sfx.day(); }
    } else if (c.state === 'home') {
      c.wt -= dt;
      const sb = W.shelter;
      if (c.wt <= 0) { c.wt = rand(2, 5); c.wx = (sb.x + 2 + Math.random() * (sb.w - 4)) * TILE; c.wy = (sb.y + 3 + Math.random() * (sb.h - 5)) * TILE; }
      if (Math.hypot(c.wx - c.x, c.wy - c.y) > 3) { mx = c.wx - c.x; my = c.wy - c.y; sp = 22; }
      // 경비: 밤에 쏘기
      if (c.role === 'guard' && isNight()) {
        c.shootCd -= dt;
        const tower = G.shelter.lv.tower > 0, range = tower ? 180 : 110;
        if (c.shootCd <= 0) {
          const cx = (sb.x + sb.w / 2) * TILE, cy = (sb.y + sb.h / 2) * TILE;
          const z = G.zombies.filter(z => z.state !== 'dead' && Math.hypot(z.x - cx, z.y - cy) < range).sort((a, b) => dist(a, c) - dist(b, c))[0];
          if (z) {
            c.shootCd = tower ? 1.0 : 1.4;
            const sx = tower ? (W.props.find(pp => pp.type === 'tower').x + 1) * TILE : c.x, sy = tower ? (W.props.find(pp => pp.type === 'tower').y) * TILE : c.y;
            G.projectiles.push({ kind: 'tracer', x: sx, y: sy, ex: z.x, ey: z.y, t: 0 });
            damageZombie(z, tower ? 24 : 18, 0, 0, 'guard');
            sfx.gun();
          }
        }
      }
    } else if (c.state === 'trapped') { c.anim += dt; }
    if (sp) { const l = Math.hypot(mx, my); W.move(c, mx / l * sp * dt, my / l * sp * dt); c.anim += dt * 8; c.frame = [1, 0, 2, 0][Math.floor(c.anim) % 4]; c.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up'); } else c.frame = 0;
  }
  G.companions = G.companions.filter(c => c.state !== 'dead');
}

export function setRole(c, role) { c.role = role; toast(`${c.name}: 이제 ${{ farmer: '농부', guard: '경비', maker: '제작자' }[role]} 일을 할게요!`, '#cfe8b0', 2); }
export function rescue(c) { c.state = 'follow'; toast(`${c.name}: "고마워요! 따라갈게요." 은신처까지 데려가세요`, '#cfe8b0', 3); sfx.pickup(); }

// ---------- 제작·업그레이드 ----------
export function canCraft(r) { return G.shelter.lv.bench >= r.lv && hasAll(r.need, true); }
export function craft(r) {
  if (!canCraft(r)) return false;
  const save = Math.random() < 0.04 * G.skills.craft.lv;
  const need = { ...r.need };
  if (save) { const k = Object.keys(need).find(k => need[k] > 1); if (k) need[k]--; }
  payAll(need, true);
  const left = addItem(r.out, r.n);
  if (left > 0) addStorage(r.out, left);
  sfx.craft(); gainXp('craft', 6); G.stats.crafted++; G.tutFlags.craft = true;
  toast(`${ITEMS[r.out].ko}${r.n > 1 ? ' ×' + r.n : ''} 제작 완료${save ? ' (재료 절약!)' : ''}${left > 0 ? ' — 가방이 가득해 보관함에 넣었어요' : ''}`, '#cfe8b0', 2.5);
  return true;
}
export function upgradeCost(key) { const u = UPGRADES[key], lv = G.shelter.lv[key]; return lv >= u.max ? null : u.cost[lv + 1]; }
export function buildUpgrade(key) {
  const cost = upgradeCost(key);
  if (!cost || !hasAll(cost, true)) return false;
  payAll(cost, true);
  G.shelter.lv[key]++;
  const W = G.world;
  if (key === 'barricade') { const m = [0, 100, 180, 280][G.shelter.lv.barricade]; W.barricades.forEach(b => { b.max = m; b.hp = Math.max(b.hp, Math.min(m, b.hp + 80)); }); W.refreshBlock(G.chapter); }
  if (key === 'bag') ensureInv();
  const fac = W.props.find(p => PROPS[p.type].fac === key);
  if (fac) { fac.hidden = false; W.setProp(fac); W.refreshBlock(G.chapter); }
  sfx.craft(); logEvent(`${UPGRADES[key].ko} ${G.shelter.lv[key] > 1 ? '레벨 ' + G.shelter.lv[key] : '건설'}`);
  toast(`${UPGRADES[key].ko} ${G.shelter.lv[key] > 1 ? '레벨 ' + G.shelter.lv[key] + '!' : '완성!'}`, '#ffd84a', 2.5);
  G.flowShelterDirty = true;
  return true;
}
export function useRadio() {
  if (G.shelter.lv.radio <= 0) return;
  if (G.endless) { toast('무전기에서 잡음만 들려요...', '#ccc', 2); return; }
  if (G.day < 91) { toast('아직 응답이 없어요. 91일부터 구조 신호가 닿아요', '#ccc', 2.5); return; }
  if (G.flags.radioSent) { toast('"신호 확인. 100일째 밤이 지나면 헬기가 갑니다. 버텨 주세요!"', '#9fd0ef', 3.5); return; }
  G.flags.radioSent = true; sfx.heli(); logEvent('구조 신호를 보냈다');
  toast('"생존자 확인! 100일째 밤이 지나면 헬기가 도착합니다. 반드시 버텨 주세요!"', '#9fd0ef', 5);
}

// ---------- 잠 ----------
export function canSleep() { const p = G.player; return isNight() || p.fatigue > 40; }
export function startSleep() { const p = G.player; p.sleeping = true; p.action = null; G.wake = null; const bed = G.world.props.find(q => q.type === 'bed'); p.prevX = p.x; p.prevY = p.y; p.x = (bed.x + 0.5) * TILE; p.y = (bed.y + 1.2) * TILE; toast('잠자는 중... (아무 키나 누르면 깨요)', '#9fb7ff', 2); }
export function stopSleep(msg) { const p = G.player; if (!p.sleeping) return; p.sleeping = false; p.x = (G.world.props.find(q => q.type === 'bed').x + 1.6) * TILE; if (msg) toast(msg, '#ff8a7a', 3); }

// ---------- 스폰 ----------
const DENSITY = { home: 14, market: 19, school: 19, hospital: 21, police: 21, factory: 21, port: 21, downtown: 28, military: 26 };
function typePool(maxFrom, opts = {}) {
  const list = Object.entries(ZOMBIES).filter(([k, d]) => d.from <= maxFrom && (d.weight > 0 || (k === 'fog' && G.weather === 'fog') || (k === 'drowned' && opts.water))).map(([k, d]) => [k, k === 'fog' ? 6 : k === 'drowned' ? 7 : d.weight]);
  return list.length ? list : [['wanderer', 1]];
}
function freeSpot(cx, cy, rMin, rMax, avoidView = true) {
  const W = G.world, v = G.view;
  for (let k = 0; k < 12; k++) {
    const a = rand(0, Math.PI * 2), r = rand(rMin, rMax) * TILE;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (!W.inb(tx, ty) || W.block[W.idx(tx, ty)]) continue;
    const di = W.dist[W.idx(tx, ty)];
    if (di >= 0 && DISTRICTS[di].ch > G.chapter) continue;
    if (W.bid[W.idx(tx, ty)] === W.shelter.id) continue;
    if (avoidView && v && x > v.x - 24 && x < v.x + v.w + 24 && y > v.y - 24 && y < v.y + v.h + 24) continue;
    return { x: tx * TILE + 8, y: ty * TILE + 8, di, tx, ty };
  }
  return null;
}
function spawnAmbient() {
  const p = G.player, W = G.world;
  const di = W.districtAt(p.x, p.y);
  const dname = di >= 0 ? DISTRICTS[di].id : null;
  let target = (dname ? DENSITY[dname] : 8) * G.diff.zCount * (0.8 + G.chapter * 0.04);
  if (isNight()) target *= 1.3;
  const sc = G.world.shelterSpawn;
  if (Math.hypot(p.x - sc.x, p.y - sc.y) < 16 * TILE && !isNight()) target = Math.min(target, G.tut >= 0 ? 0 : 3);
  if (G.tut >= 0 && G.tut < 4) target = 0;
  let count = 0;
  for (const z of G.zombies) if (!z.horde && Math.hypot(z.x - p.x, z.y - p.y) < 30 * TILE) count++;
  if (count >= target) return;
  const s = freeSpot(p.x, p.y, 14, 26);
  if (!s) return;
  const sd = s.di >= 0 ? DISTRICTS[s.di] : null;
  const maxFrom = G.endless ? 9 : Math.max(sd ? sd.ch : 1, G.chapter - 2, 1);
  const water = W.nearWater(s.x, s.y, 3);
  let type = pickWeighted(typePool(Math.min(maxFrom, G.chapter), { water }));
  if (type === 'lurker' && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => W.get(s.tx + a, s.ty + b) === T.WALL)) type = 'wanderer';
  makeZombie(type, s.x, s.y, 'wander');
}
// 낮 습격: 일정 시간마다 좀비 무리가 플레이어에게 몰려온다
function updateRaid(dt) {
  if (G.tut >= 0 || isNight() || inShelter(G.player)) return;
  G.raidT -= dt;
  if (G.raidT > 0) return;
  G.raidT = rand(55, 85);
  const p = G.player, n = Math.round((4 + Math.min(G.day, 60) * 0.12) * G.diff.zCount);
  let made = 0;
  for (let q = 0; q < n * 3 && made < n; q++) {
    const s = freeSpot(p.x, p.y, 13, 20); if (!s) continue;
    const di = s.di >= 0 ? DISTRICTS[s.di] : null;
    const type = pickWeighted(typePool(Math.min(Math.max(di ? di.ch : 1, G.chapter - 2, 1), G.chapter), {}));
    const z = makeZombie(type, s.x, s.y, 'wander'); alertZombie(z, p.x, p.y, true); made++;
  }
  if (made) { toast(`좀비 ${made}마리가 몰려와요!`, '#ff8a6a', 2.5); sfx.scream(); }
}
function despawn() {
  const p = G.player;
  G.zombies = G.zombies.filter(z => z.state !== 'dead' && (z.horde || z.def.boss || Math.hypot(z.x - p.x, z.y - p.y) < 42 * TILE));
}
function spawnHorde() {
  const sc = G.world.shelterSpawn;
  const alive = G.zombies.filter(z => z.horde).length;
  const cap = Math.min(60, (10 + G.day * 0.45) * G.diff.horde);
  if (alive >= cap) return;
  const n = Math.max(1, Math.round((1.5 + G.day * 0.16) * G.diff.horde));
  const pool = typePool(G.chapter).filter(([k]) => k !== 'sleeper' && k !== 'lurker' && k !== 'screamer');
  for (let k = 0; k < n; k++) {
    const s = freeSpot(sc.x, sc.y, 20, 28); if (!s) continue;
    const z = makeZombie(pickWeighted(pool), s.x, s.y, 'shelter'); z.horde = true;
  }
}
function spawnBoss(type) {
  const sc = G.world.shelterSpawn;
  const s = freeSpot(sc.x, sc.y, 18, 24, false) || { x: sc.x, y: sc.y + 300 };
  const z = makeZombie(type, s.x, s.y, 'shelter'); z.horde = true; z.boss = true;
  G.boss = z; G.shake = 10; sfx.boom();
  toast(type === 'giant' ? '땅이 울린다... 거인이 은신처로 오고 있어요!' : '변이체가 나타났어요! 마지막 밤을 버티세요!', '#ff7ad9', 5);
}

// ---------- 하루 흐름 ----------
function onNight() {
  toast('밤이 왔어요. 좀비들이 은신처로 몰려와요!', '#9fb7ff', 4); sfx.night();
  if (G.player.lightAuto) G.player.light = true;
  G.flowShelterDirty = true; G.hordeT = 4;
  if (G.tut >= 0) G.tutFlags.night = true;
}
function onMorning() {
  G.time -= DAY_SECONDS; G.day++;
  G.boss = null;
  for (const z of G.zombies) if (z.horde && !z.def.boss) { z.horde = false; z.state = 'wander'; z.homeX = z.x; z.homeY = z.y; }
  G.player.light = false;
  if (G.player.sleeping) { G.player.fatigue = 0; stopSleep(); }
  // 수확
  const got = [];
  const farmer = G.companions.some(c => c.state === 'home' && c.role === 'farmer') ? 2 : 1;
  const g = G.shelter.lv.garden; if (g) { const n = (g === 1 ? 2 : 4) * farmer; addStorage('veg', n); got.push(`채소 ${n}`); }
  const r = G.shelter.lv.rain; if (r) { const wet = G.weather === 'rain' || G.weather === 'storm'; const n = r + (wet ? r + 1 : 0); addStorage('water', n); got.push(`물 ${n}`); }
  for (const c of G.companions) if (c.state === 'home' && c.role === 'maker') { if (Math.random() < 0.5) { addStorage('bandage', 2); got.push('붕대 2'); } else { addStorage('board', 1); got.push('보강 판자 1'); } }
  for (const c of G.companions) if (c.state === 'home') c.hp = c.maxHp;
  if (got.length) toast('아침 수확 (보관함): ' + got.join(', '), '#cfe8b0', 4);
  // 엔딩
  if (!G.endless && G.day > TOTAL_DAYS) { G.mode = 'ending'; G.ending = G.flags.radioSent ? 'rescue' : 'missed'; const meta = loadMeta(); meta.endless = true; meta.cleared ||= {}; if (G.ending === 'rescue') meta.cleared[G.diffKey] = true; saveMeta(meta); localStorage.removeItem(SAVE_DAY); localStorage.removeItem(SAVE_CP); return; }
  // 날씨·이벤트
  G.weather = G.day < 3 ? 'clear' : pickWeighted([['clear', 55], ['rain', 20], ['fog', G.chapter >= 2 ? 15 : 0], ['storm', G.chapter >= 3 ? 10 : 0]]);
  setAmbient(G.weather === 'rain' || G.weather === 'storm' ? 'rain' : 'wind');
  if (G.weather !== 'clear') toast(`오늘 날씨: ${WEATHER[G.weather].ko}${G.weather === 'fog' && G.chapter >= 7 ? ' — 안개쟁이를 조심하세요' : ''}`, '#c8d8e8', 3);
  if (G.trader) G.trader = null;
  rollEvents();
  // 장 변경 → 체크포인트
  const ch = G.endless ? 10 : Math.min(10, Math.floor((G.day - 1) / CHECKPOINT_EVERY) + 1);
  if (ch !== G.chapter) {
    G.journal.push({ ch: G.chapter, day: G.day - 1, kills: G.chapterKills, log: G.chapterLog.slice(-8), title: CHAPTERS[G.chapter].ko });
    G.chapterLog = []; G.chapterKills = 0;
    G.chapter = ch; G.world.refreshBlock(ch); G.flowShelterDirty = true;
    G.banner = { title: `${ch}장 · ${CHAPTERS[ch].ko}`, sub: CHAPTERS[ch].intro, t: 7, cp: true };
    G.showJournal = true;
    saveGame(SAVE_CP);
  }
  if (G.endless && (G.day - 1) % 10 === 0) G.banner = { title: `무한 모드 ${G.day}일`, sub: '좀비가 점점 강해져요.', t: 4 };
  saveGame(SAVE_DAY);
  sfx.day();
  if (!G.banner || G.banner.t <= 0) toast(`${G.day}일째 아침. 자동 저장됨`, '#fff', 3);
}

function rollEvents() {
  if (G.day < 3) return;
  const W = G.world;
  if (!G.drop && Math.random() < 0.3) {
    for (let k = 0; k < 40; k++) {
      const tx = randi(4, W.w - 5), ty = randi(4, W.h - 5), i = W.idx(tx, ty);
      const di = W.dist[i];
      if (W.t[i] !== T.ROAD && W.t[i] !== T.PLAZA && W.t[i] !== T.WALK) continue;
      if (W.block[i] || di < 0 || DISTRICTS[di].ch > G.chapter || (DISTRICTS[di].id === 'home' && G.chapter > 1)) continue;
      const pr = W.addProp('drop', tx, ty); if (!pr) continue;
      W.refreshBlock(G.chapter);
      G.drop = { tx, ty, prop: pr.id };
      toast(`보급품이 ${DISTRICTS[di].ko}에 떨어졌어요! 지도(M)에 표시됨`, '#ffd84a', 4); logEvent('보급품 투하');
      break;
    }
  }
  const used = new Set(G.companions.map(c => c.k));
  const free = [0, 1, 2].filter(k => !used.has(k));
  if (free.length && !G.companions.some(c => c.state === 'trapped') && Math.random() < 0.18 + (G.day > 8 ? 0.05 : 0)) {
    const cands = W.buildings.filter(b => b.id !== W.shelter.id && b.type !== 'tent' && DISTRICTS[W.dist[W.idx(b.x, b.y)]]?.ch <= G.chapter);
    const b = cands[randi(0, cands.length - 1)];
    if (b) {
      for (let k = 0; k < 20; k++) {
        const tx = randi(b.x + 1, b.x + b.w - 2), ty = randi(b.y + 1, b.y + b.h - 2);
        if (W.block[W.idx(tx, ty)]) continue;
        const c = makeCompanion(free[0], 'trapped', { x: tx * TILE + 8, y: ty * TILE + 8 });
        G.companions.push(c);
        toast(`무전: "${c.name}입니다… ${DISTRICTS[W.dist[W.idx(tx, ty)]].ko}에 갇혀 있어요. 도와주세요!" 지도(M)에 표시됨`, '#9fd0ef', 5);
        for (let j = 0; j < 3; j++) makeZombie('wanderer', c.x + rand(-30, 30), c.y + rand(-20, 20), 'wander');
        break;
      }
    }
  }
  if (Math.random() < 0.15) {
    const sb = W.shelter;
    G.trader = { here: true, x: (sb.x + sb.w / 2 + 3) * TILE, y: (sb.y + sb.h + 1.5) * TILE, offers: makeOffers() };
    toast('떠돌이 상인이 은신처 앞에 왔어요! 저녁까지 머물러요', '#ffd84a', 4);
  }
  if (G.chapter >= 2 && Math.random() < 0.1) {
    const opts = DISTRICTS.filter(d => d.ch <= G.chapter && d.id !== 'home');
    const d = opts[randi(0, opts.length - 1)];
    const r = d.rect;
    for (let k = 0; k < 12; k++) { const x = (r.x + randi(2, r.w - 3)) * TILE, y = (r.y + randi(2, r.h - 3)) * TILE; if (!W.solidAt(x, y)) makeZombie(pickWeighted(typePool(G.chapter)), x, y, 'wander'); }
    toast(`좀비 대이동! ${d.ko}에 무리가 몰려들었어요`, '#ff8a7a', 4); logEvent(`${d.ko}에 좀비 대이동`);
  }
}
function makeOffers() {
  const pool = [
    [{ canned: 2 }, { ammo9: 8 }], [{ water: 2 }, { bandage: 2 }], [{ wood: 6 }, { nails: 6 }], [{ scrap: 4 }, { parts: 1 }],
    [{ cloth: 4 }, { pills: 1 }], [{ snack: 3 }, { coffee: 2 }], [{ bandage: 3 }, { medkit: 1 }], [{ canned: 3 }, { seeds: 2 }],
    [{ parts: 2 }, { elec: 1 }], [{ fuel: 2 }, { molotov: 1 }], [{ ammo9: 10 }, { shells: 4 }], [{ wood: 8 }, { board: 3 }],
  ];
  const out = pool.map(o => [Math.random(), o]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]);
  return out.map(([give, get]) => ({ give, get }));
}
export function trade(o) { if (!hasAll(o.give, true)) return false; payAll(o.give, true); for (const [id, n] of Object.entries(o.get)) { const l = addItem(id, n); if (l) addStorage(id, l); } sfx.pickup(); toast('거래 완료!', '#cfe8b0', 1.5); return true; }

// ---------- 튜토리얼 ----------
function updateTutorial(dt) {
  if (G.tut < 0 || G.tut >= TUTORIAL.length) return;
  const step = TUTORIAL[G.tut], f = G.tutFlags;
  f.t = (f.t || 0) + dt;
  let done = false;
  if (step.id === 'move') done = G.dist > 60;
  if (step.id === 'loot') done = f.loot;
  if (step.id === 'stats') done = f.t > 7;
  if (step.id === 'craft') done = f.craft;
  if (step.id === 'fight') { if (!f.spawned) { f.spawned = true; f.killsAt = G.stats.kills; const sc = G.world.shelterSpawn; for (let q = 0; q < 5; q++) { const z = makeZombie('wanderer', sc.x - 40 + q * 20, sc.y + 130 + (q % 2) * 16, 'sus'); z.tx = sc.x; z.ty = sc.y + 80; z.timer = 30; z.hp = z.maxHp = 24; alertZombie(z, sc.x, sc.y + 60, true); } } done = G.stats.kills >= f.killsAt + 5; }
  if (step.id === 'barricade') done = f.barricade;
  if (step.id === 'night') done = f.night || isNight();
  if (done) { G.tut++; f.t = 0; sfx.ui(); if (G.tut >= TUTORIAL.length) { finishTutorial(); toast('튜토리얼 완료! 이제 100일을 살아남으세요', '#ffd84a', 4); } }
}
export function finishTutorial() { G.tut = -1; const m = loadMeta(); m.tutorialDone = true; saveMeta(m); }

// ---------- 메인 업데이트 ----------
export function update(dt, inp) {
  const p = G.player;
  if (G.mode !== 'play') return;
  // 잠: 시간 빠르게
  let steps = 1, sdt = dt;
  if (p.sleeping) { steps = 8; }
  for (let s = 0; s < steps; s++) {
    stepWorld(sdt, inp);
    if (G.mode !== 'play') return;
    if (p.sleeping) {
      p.fatigue = Math.max(0, p.fatigue - 2.2 * sdt);
      p.hp = Math.min(p.maxHp, p.hp + 0.3 * sdt);
      if (G.wake) { stopSleep(G.wake); G.wake = null; break; }
      if (!isNight() && p.fatigue <= 0) { stopSleep('푹 잤어요!'); break; }
      const intruder = G.zombies.find(z => z.state !== 'dead' && inShelter(z));
      if (intruder) { stopSleep('좀비가 은신처 안으로 들어왔어요!'); break; }
    }
  }
}

function stepWorld(dt, inp) {
  const p = G.player;
  const wasNight = isNight();
  G.time += dt;
  if (!wasNight && isNight()) onNight();
  if (G.time >= DAY_SECONDS) { onMorning(); if (G.mode !== 'play') return; }
  // 보스
  if (!G.endless && isNight()) {
    if (G.day === 50 && !G.bossSpawned[50] && G.time > DAY_PART + 8) { G.bossSpawned[50] = true; spawnBoss('giant'); }
    if (G.day === 100 && !G.bossSpawned[100] && G.time > DAY_PART + 5) { G.bossSpawned[100] = true; spawnBoss('mutant'); }
  }
  if (G.endless && isNight() && G.day % 10 === 0 && !G.bossSpawned[G.day] && G.time > DAY_PART + 8) { G.bossSpawned[G.day] = true; spawnBoss(G.day % 20 === 0 ? 'mutant' : 'giant'); }

  updatePlayer(dt, inp);
  // 길찾기 장
  G.flowT -= dt;
  if (G.flowT <= 0) { G.flowT = 0.45; const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE); G.flowPlayer = G.world.flow([[tx, ty]], 36, true); }
  if (G.flowShelterDirty && isNight()) {
    G.flowShelterDirty = false;
    const W = G.world, sb = W.shelter, src = [];
    for (const b of W.barricades) for (const t of b.tiles) src.push(t);
    for (let j = 1; j < sb.h - 1; j++) for (let i = 1; i < sb.w - 1; i++) src.push([sb.x + i, sb.y + j]);
    G.flowShelter = W.flow(src, 70, true);
  }
  // 스폰
  G.spawnT -= dt;
  updateRaid(dt);
  if (G.spawnT <= 0) { G.spawnT = 0.7; spawnAmbient(); despawn(); }
  if (isNight() && G.tut < 0) { G.hordeT -= dt; if (G.hordeT <= 0) { G.hordeT = G.day >= 100 ? 7 : 12; spawnHorde(); } }
  G.leaders = G.zombies.filter(z => z.def.leader && z.state !== 'dead');
  for (const z of G.zombies) updateZombie(z, dt);
  separate();
  updateCompanions(dt);
  updateFx(dt);
  pickupDrops();
  updateTutorial(dt);
  // 탐험한 곳 (미니맵)
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE), W = G.world;
  for (let j = -9; j <= 9; j++) for (let i = -12; i <= 12; i++) { const x = tx + i, y = ty + j; if (W.inb(x, y)) G.explored[W.idx(x, y)] = 1; }
  // 도감
  const v = G.view;
  if (v) for (const z of G.zombies) if (!G.seen.has(z.type) && z.state !== 'dead' && z.alpha > 0.5 && z.x > v.x && z.x < v.x + v.w && z.y > v.y && z.y < v.y + v.h && W.buildingAt(z.x, z.y) < 0) { G.seen.add(z.type); toast(`좀비 도감 등록: ${ZNAME[z.type]}`, '#ffd84a', 2.5); }
  // 동료 안전
  if (G.trader && gameHourHere() >= 19) { G.trader = null; toast('상인이 떠났어요', '#ccc', 2); }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 20);
  if (G.hurtVignette > 0) G.hurtVignette -= dt;
  if (G.banner) G.banner.t -= dt;
  for (const t of G.toasts) t.t -= dt; G.toasts = G.toasts.filter(t => t.t > 0);
  // 죽음
  if (p.hp <= 0 && !p.dead) { p.dead = true; p.hp = 0; G.mode = 'dead'; G.stats.deaths = (G.stats.deaths || 0) + 1; if (G.endless) endRun(); }
}
import { gameHour } from './state.js';
function gameHourHere() { return gameHour(); }

function separate() {
  const zs = G.zombies, cell = 24, grid = new Map();
  for (const z of zs) { if (z.state === 'dead') continue; const k = Math.floor(z.x / cell) + ',' + Math.floor(z.y / cell); (grid.get(k) || grid.set(k, []).get(k)).push(z); }
  for (const z of zs) {
    if (z.state === 'dead') continue;
    const cx = Math.floor(z.x / cell), cy = Math.floor(z.y / cell);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const l = grid.get((cx + i) + ',' + (cy + j)); if (!l) continue;
      for (const o of l) {
        if (o === z || o.id < z.id) continue;
        const dx = o.x - z.x, dy = o.y - z.y, d = Math.hypot(dx, dy), m = z.r + o.r;
        if (d > 0 && d < m) { const push = (m - d) / 2, nx = dx / d, ny = dy / d; G.world.move(z, -nx * push, -ny * push); G.world.move(o, nx * push, ny * push); }
      }
    }
    const p = G.player, dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy), m = z.r + p.r;
    if (!p.sleeping && d > 0 && d < m) { const push = (m - d); G.world.move(z, -dx / d * push * 0.5, -dy / d * push * 0.5); G.world.move(p, dx / d * push * 0.5, dy / d * push * 0.5); }
  }
}

export const ZNAME = { wanderer: '떠돌이', sleeper: '잠꾸러기', fat: '뚱보', runner: '달리미', screamer: '울보', plague: '역병쟁이', police: '경찰 좀비', giant: '거인', crawler: '기어다니미', fog: '안개쟁이', drowned: '물귀신', leader: '무리 대장', soldier: '군인 좀비', lurker: '잠복꾼', mutant: '변이체' };
