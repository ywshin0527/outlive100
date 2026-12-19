// OUTLIVE 100 — 도시 맵 생성, 충돌, 시야, 길찾기
import { TILE, DISTRICTS } from './data.js';
import { rng } from './art.js';

export const T = { GRASS: 0, ROAD: 1, WALK: 2, FLOOR: 3, WALL: 4, WATER: 5, DOCK: 6, FENCE: 7, GATE: 8, DIRT: 9, RUBBLE: 10, CONT: 11, SAND: 12, PLAZA: 13 };
const SOLID_T = new Uint8Array(16); [T.WALL, T.WATER, T.FENCE, T.RUBBLE, T.CONT, T.SAND].forEach(t => SOLID_T[t] = 1);
const OPAQUE_T = new Uint8Array(16); [T.WALL, T.RUBBLE, T.CONT].forEach(t => OPAQUE_T[t] = 1);

const DW = 52, DH = 40, R = 4;
export const MAP_W = 3 * DW + 4 * R, MAP_H = 3 * DH + 4 * R;

// 가구/소품 크기와 성질
export const PROPS = {
  car:     { w: 2, h: 1, solid: 1, loot: 'car', search: 2.0 },
  carv:    { w: 1, h: 2, solid: 1, loot: 'car', search: 2.0 },
  police_car: { w: 2, h: 1, solid: 1, loot: 'police', search: 2.0 },
  ambulance: { w: 2, h: 1, solid: 1, loot: 'hospital', search: 2.0 },
  tree:    { w: 1, h: 1, solid: 1 },
  bush:    { w: 1, h: 1, solid: 0 },
  trash:   { w: 1, h: 1, solid: 1, loot: 'house', search: 1.0, small: 1 },
  fridge:  { w: 1, h: 1, solid: 1, search: 1.2 },
  cabinet: { w: 1, h: 1, solid: 1, search: 1.2 },
  shelf:   { w: 1, h: 1, solid: 1, search: 1.2 },
  locker:  { w: 1, h: 1, solid: 1, search: 1.2 },
  desk:    { w: 1, h: 1, solid: 1, search: 1.0 },
  medcab:  { w: 1, h: 1, solid: 1, search: 1.2 },
  hbed:    { w: 1, h: 2, solid: 1, search: 1.0 },
  crate:   { w: 1, h: 1, solid: 1, search: 1.4 },
  ammo:    { w: 1, h: 1, solid: 1, search: 1.4 },
  tent:    { w: 1, h: 1, solid: 0 },
  boat:    { w: 3, h: 1, solid: 1, loot: 'port', search: 2.2 },
  // 은신처
  bed:     { w: 1, h: 2, solid: 1, use: 'bed' },
  bench:   { w: 2, h: 1, solid: 1, use: 'bench' },
  storage: { w: 1, h: 1, solid: 1, use: 'storage' },
  board_plan: { w: 1, h: 1, solid: 1, use: 'plan' },
  radio:   { w: 1, h: 1, solid: 1, use: 'radio', fac: 'radio' },
  garden:  { w: 3, h: 2, solid: 0, use: 'garden', fac: 'garden' },
  rain:    { w: 1, h: 1, solid: 1, use: 'rain', fac: 'rain' },
  generator: { w: 2, h: 1, solid: 1, use: 'generator', fac: 'generator' },
  tower:   { w: 2, h: 2, solid: 1, use: 'tower', fac: 'tower' },
};

export class World {
  constructor(seed) {
    this.seed = seed;
    this.w = MAP_W; this.h = MAP_H;
    const n = this.w * this.h;
    this.t = new Uint8Array(n);          // 타일
    this.fs = new Uint8Array(n);         // 바닥 스타일
    this.dist = new Int8Array(n).fill(-1); // 구역 번호
    this.bid = new Int16Array(n).fill(-1); // 건물 번호
    this.pblock = new Uint8Array(n);     // 소품 충돌
    this.block = new Uint8Array(n);      // 최종 충돌
    this.opaque = new Uint8Array(n);
    this.water = new Uint8Array(n);
    this.barT = new Uint8Array(n);       // 바리케이드 칸 (플레이어는 넘어갈 수 있음)
    this.buildings = []; this.props = []; this.gates = []; this.barricades = [];
    this.r = rng(seed);
    this.generate();
  }
  idx(x, y) { return y * this.w + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.inb(x, y) ? this.t[this.idx(x, y)] : T.RUBBLE; }
  setT(x, y, v, fs) { if (!this.inb(x, y)) return; const i = this.idx(x, y); this.t[i] = v; if (fs !== undefined) this.fs[i] = fs; }
  fill(x, y, w, h, v, fs) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.setT(x + i, y + j, v, fs); }
  ri(a, b) { return a + Math.floor(this.r() * (b - a + 1)); }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }

  districtRect(d) { return { x: R + d.gx * (DW + R), y: R + d.gy * (DH + R), w: DW, h: DH }; }

  generate() {
    this.fill(0, 0, this.w, this.h, T.ROAD);
    // 외곽 잔해
    for (let x = 0; x < this.w; x++) { this.setT(x, 0, T.RUBBLE); this.setT(x, this.h - 1, T.RUBBLE); }
    for (let y = 0; y < this.h; y++) { this.setT(0, y, T.RUBBLE); this.setT(this.w - 1, y, T.RUBBLE); }
    DISTRICTS.forEach((d, di) => this.genDistrict(d, di));
    this.genShelter();
    this.addRoadCars();
    this.refreshBlock(1);
  }

  addProp(type, x, y, extra = {}) {
    const def = PROPS[type];
    for (let j = 0; j < def.h; j++) for (let i = 0; i < def.w; i++) {
      const t = this.get(x + i, y + j);
      if (SOLID_T[t] || this.pblock[this.idx(x + i, y + j)] === 2) return null;
    }
    const p = { id: this.props.length, type, x, y, w: def.w, h: def.h, looted: false, ...extra };
    if (def.search) p.loot = extra.loot || def.loot || 'house';
    this.props.push(p);
    for (let j = 0; j < def.h; j++) for (let i = 0; i < def.w; i++) this.pblock[this.idx(x + i, y + j)] = def.solid ? 1 : 2;
    return p;
  }

  genDistrict(d, di) {
    const { x, y, w, h } = this.districtRect(d);
    const ground = d.ground === 'grass' ? T.GRASS : d.ground === 'dirt' ? T.DIRT : T.PLAZA;
    this.fill(x, y, w, h, ground);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dist[this.idx(x + i, y + j)] = di;
    // 울타리
    for (let i = 0; i < w; i++) { this.setT(x + i, y, T.FENCE); this.setT(x + i, y + h - 1, T.FENCE); }
    for (let j = 0; j < h; j++) { this.setT(x, y + j, T.FENCE); this.setT(x + w - 1, y + j, T.FENCE); }
    // 내부 도로 (가로·세로)
    const vx = x + Math.floor(w / 2) - 2, hy = y + Math.floor(h / 2) - 2;
    this.fill(vx - 1, y + 1, 6, h - 2, T.WALK); this.fill(x + 1, hy - 1, w - 2, 6, T.WALK);
    this.fill(vx, y, 4, h, T.ROAD); this.fill(x, hy, w, 4, T.ROAD);
    // 문(게이트)
    const g = (gx, gy, gw, gh) => { const tiles = []; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { this.setT(gx + i, gy + j, T.GATE); tiles.push(this.idx(gx + i, gy + j)); } this.gates.push({ d: di, ch: d.ch, tiles, x: gx, y: gy, w: gw, h: gh }); };
    g(vx, y, 4, 1); g(vx, y + h - 1, 4, 1); g(x, hy, 1, 4); g(x + w - 1, hy, 1, 4);
    // 블록 4개
    const blocks = [
      { x: x + 1, y: y + 1, w: vx - 1 - (x + 1), h: hy - 1 - (y + 1), q: 0 },
      { x: vx + 5, y: y + 1, w: x + w - 1 - (vx + 5), h: hy - 1 - (y + 1), q: 1 },
      { x: x + 1, y: hy + 5, w: vx - 1 - (x + 1), h: y + h - 1 - (hy + 5), q: 2 },
      { x: vx + 5, y: hy + 5, w: x + w - 1 - (vx + 5), h: y + h - 1 - (hy + 5), q: 3 },
    ];
    d.rect = { x, y, w, h }; d.blocks = blocks; d.roads = { vx, hy };
    const gen = this['gen_' + d.id];
    blocks.forEach(b => gen.call(this, b, d, di));
  }

  // 건물 하나: 벽, 바닥, 문, 가구
  building(x, y, w, h, o) {
    const id = this.buildings.length;
    const fs = o.floor ?? 0;
    this.fill(x, y, w, h, T.WALL);
    this.fill(x + 1, y + 1, w - 2, h - 2, T.FLOOR, fs);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.bid[this.idx(x + i, y + j)] = id;
    const doors = [];
    const door = (side, at) => {
      const dw = o.doorW || 2;
      let dx, dy, ww = 1, hh = 1;
      if (side === 's' || side === 'n') { dx = at ?? x + Math.floor(w / 2) - 1; dy = side === 's' ? y + h - 1 : y; ww = dw; }
      else { dy = at ?? y + Math.floor(h / 2) - 1; dx = side === 'e' ? x + w - 1 : x; hh = dw; }
      this.fill(dx, dy, ww, hh, T.FLOOR, fs); doors.push({ x: dx, y: dy, w: ww, h: hh, side });
    };
    (o.doors || ['s']).forEach(s => door(s));
    const b = { id, x, y, w, h, type: o.type, roof: o.roof || '#5b5f6b', doors };
    this.buildings.push(b);
    // 칸막이
    if (o.rooms) {
      const n = o.rooms;
      for (let k = 1; k < n; k++) {
        const px = x + Math.round(w * k / n);
        for (let j = 1; j < h - 1; j++) this.setT(px, y + j, T.WALL);
        const gy = y + 1 + this.ri(1, h - 5); this.setT(px, gy, T.FLOOR, fs); this.setT(px, gy + 1, T.FLOOR, fs);
        if (o.corridor) { for (let j = 0; j < 2; j++) this.setT(px, y + h - 3 + j, T.FLOOR, fs); }
      }
    }
    // 문 앞 공간은 비워 두기
    for (const dd of doors) for (let j = -2; j < dd.h + 2; j++) for (let i = -2; i < dd.w + 2; i++) { const xx = dd.x + i, yy = dd.y + j; if (this.inb(xx, yy)) this.pblock[this.idx(xx, yy)] = Math.max(this.pblock[this.idx(xx, yy)], 0) || 0; }
    // 가구 (벽을 따라)
    const furn = o.furn || ['cabinet'];
    const count = o.furnCount ?? Math.max(1, Math.round((w - 2) * (h - 2) / 16));
    let tries = 0, placed = 0;
    while (placed < count && tries++ < count * 12) {
      const side = this.ri(0, 3);
      let fx, fy;
      if (side === 0) { fx = this.ri(x + 1, x + w - 2); fy = y + 1; }
      else if (side === 1) { fx = this.ri(x + 1, x + w - 2); fy = y + h - 2; }
      else if (side === 2) { fx = x + 1; fy = this.ri(y + 1, y + h - 2); }
      else { fx = x + w - 2; fy = this.ri(y + 1, y + h - 2); }
      if (this.get(fx, fy) !== T.FLOOR) continue;
      if (doors.some(dd => Math.abs(fx - (dd.x + dd.w / 2)) < 3 && Math.abs(fy - (dd.y + dd.h / 2)) < 3)) continue;
      // 칸막이 문 막지 않기
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => this.get(fx + a, fy + c) === T.FLOOR && this.get(fx - a, fy - c) === T.WALL && this.get(fx + a * 2, fy + c * 2) === T.WALL)) continue;
      const type = this.pick(furn);
      if (this.addProp(type, fx, fy, { loot: o.loot })) placed++;
    }
    if (o.grid) { // 창고·마트 진열대
      for (let j = y + 3; j < y + h - 3; j += 3) for (let i = x + 3; i < x + w - 3; i++) {
        if ((i - x) % 6 === 5) continue;
        if (this.r() < o.grid) this.addProp(this.pick(furn), i, j, { loot: o.loot });
      }
    }
    return b;
  }

  scatter(b, type, n, opt = {}) {
    for (let k = 0, tries = 0; k < n && tries < n * 15; tries++) {
      const px = this.ri(b.x + 1, b.x + b.w - 2), py = this.ri(b.y + 1, b.y + b.h - 2);
      const t = this.get(px, py);
      if (opt.on && !opt.on.includes(t)) continue;
      if (this.bid[this.idx(px, py)] >= 0) continue;
      if (this.addProp(type, px, py, opt.extra)) k++;
    }
  }

  // 블록 안에 작은 집 여러 채
  houses(b, n, o = {}) {
    const cols = n, cw = Math.floor(b.w / cols);
    for (let k = 0; k < cols; k++) {
      const hw = Math.min(cw - 2, this.ri(8, 11)), hh = Math.min(b.h - 4, this.ri(7, 9));
      const hx = b.x + k * cw + Math.floor((cw - hw) / 2), hy = b.q < 2 ? b.y + b.h - hh - 1 : b.y + 1;
      this.building(hx, hy, hw, hh, { type: o.type || 'house', floor: o.floor ?? 0, doors: [b.q < 2 ? 's' : 'n'], furn: o.furn || ['fridge', 'cabinet', 'shelf'], roof: this.pick(o.roofs || ['#7a4b43', '#5b5f6b', '#6d5a4b', '#4f5d55', '#5d5070']), loot: o.loot || 'house' });
    }
  }

  gen_home(b) {
    if (b.q === 1) return; // 은신처 자리
    this.houses(b, 2);
    this.scatter(b, 'tree', 6, { on: [T.GRASS] }); this.scatter(b, 'bush', 5, { on: [T.GRASS] }); this.scatter(b, 'trash', 2, { on: [T.GRASS] });
  }
  gen_market(b) {
    if (b.q === 0) { this.building(b.x + 1, b.y + 1, b.w - 2, b.h - 3, { type: 'shop', floor: 1, doors: ['s'], doorW: 4, furn: ['shelf'], furnCount: 6, grid: 0.75, roof: '#4f5a68', loot: 'shop' }); return; }
    if (b.q === 3) { this.scatter(b, 'car', 6, { on: [T.PLAZA] }); this.scatter(b, 'trash', 3, { on: [T.PLAZA] }); return; }
    this.houses(b, 2, { type: 'shop', floor: 1, furn: ['shelf', 'fridge'], roofs: ['#4f5a68', '#6b4b4b', '#5a5560'], loot: 'shop' });
    this.scatter(b, 'trash', 2, { on: [T.PLAZA] });
  }
  gen_school(b) {
    if (b.q === 0 || b.q === 1) {
      this.building(b.x + 1, b.y + 2, b.w - 2, b.h - 3, { type: 'school', floor: 0, doors: [b.q === 0 ? 's' : 's'], doorW: 3, rooms: 3, corridor: true, furn: ['desk', 'locker', 'shelf'], furnCount: 9, roof: '#8a6a4a', loot: 'school' });
      return;
    }
    if (b.q === 2) { this.fill(b.x + 1, b.y + 1, b.w - 2, b.h - 2, T.DIRT); this.scatter(b, 'tree', 4, { on: [T.PLAZA, T.DIRT] }); return; }
    this.houses(b, 2, { loot: 'school', furn: ['locker', 'desk'] });
  }
  gen_hospital(b) {
    if (b.q === 0 || b.q === 1) { this.building(b.x + 1, b.y + 1, b.w - 2, b.h - 2, { type: 'hospital', floor: 2, doors: ['s'], doorW: 3, rooms: 3, corridor: true, furn: ['hbed', 'medcab', 'cabinet'], furnCount: 10, roof: '#c9cfd6', loot: 'hospital' }); return; }
    if (b.q === 2) { this.scatter(b, 'ambulance', 3, { on: [T.PLAZA] }); this.scatter(b, 'car', 3, { on: [T.PLAZA] }); return; }
    this.houses(b, 2, { type: 'shop', loot: 'hospital', furn: ['medcab', 'shelf'] });
  }
  gen_police(b) {
    if (b.q === 0) { this.building(b.x + 1, b.y + 1, b.w - 2, b.h - 2, { type: 'police', floor: 1, doors: ['s'], doorW: 3, rooms: 2, furn: ['locker', 'desk', 'cabinet'], furnCount: 9, roof: '#24365e', loot: 'police' }); return; }
    if (b.q === 1) { this.scatter(b, 'police_car', 5, { on: [T.PLAZA] }); return; }
    this.houses(b, 2, { type: 'shop', loot: 'police', furn: ['locker', 'cabinet'] });
  }
  gen_factory(b) {
    if (b.q !== 3) { this.building(b.x + 1, b.y + 1, b.w - 2, b.h - 2, { type: 'factory', floor: 3, doors: [b.q < 2 ? 's' : 'n'], doorW: 4, furn: ['crate'], furnCount: 6, grid: 0.45, roof: '#6b6f5a', loot: 'factory' }); return; }
    for (let k = 0; k < 6; k++) { const cx = b.x + 2 + this.ri(0, b.w - 8), cy = b.y + 2 + this.ri(0, b.h - 5); if (this.bid[this.idx(cx, cy)] < 0) { this.fill(cx, cy, 4, 2, T.CONT); } }
    this.scatter(b, 'crate', 5, { on: [T.PLAZA], extra: { loot: 'factory' } });
  }
  gen_port(b) {
    if (b.q === 0 || b.q === 1) {
      this.fill(b.x, b.y, b.w + (b.q === 0 ? 0 : 0), b.h - 4, T.WATER);
      for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h - 4; j++) this.water[this.idx(b.x + i, b.y + j)] = 1;
      for (let k = 0; k < 3; k++) { const px = b.x + 3 + k * Math.floor(b.w / 3); this.fill(px, b.y + 3, 3, b.h - 7, T.DOCK); this.addProp('boat', px + 3 < b.x + b.w - 3 ? px + 3 : px - 3, b.y + 4 + this.ri(0, 4), { loot: 'port' }); }
      this.fill(b.x, b.y + b.h - 5, b.w, 2, T.DOCK);
      return;
    }
    if (b.q === 2) { this.building(b.x + 1, b.y + 1, b.w - 2, b.h - 2, { type: 'port', floor: 3, doors: ['n'], doorW: 4, furn: ['crate', 'shelf'], furnCount: 6, grid: 0.35, roof: '#3b6a7a', loot: 'port' }); return; }
    for (let k = 0; k < 5; k++) { const cx = b.x + 2 + this.ri(0, b.w - 8), cy = b.y + 2 + this.ri(0, b.h - 5); this.fill(cx, cy, 4, 2, T.CONT); }
    this.scatter(b, 'crate', 4, { on: [T.PLAZA], extra: { loot: 'port' } });
  }
  gen_downtown(b) {
    const hw = Math.floor(b.w / 2) - 2;
    for (let k = 0; k < 2; k++) this.building(b.x + 1 + k * (hw + 2), b.y + 1, hw, b.h - 3, { type: 'downtown', floor: k ? 1 : 0, doors: [b.q < 2 ? 's' : 'n'], rooms: 2, furn: ['desk', 'cabinet', 'shelf', 'fridge'], furnCount: 6, roof: this.pick(['#3a3f4f', '#4a4252', '#5a4a3a', '#2f4a4a']), loot: 'downtown' });
    this.scatter(b, 'car', 2, { on: [T.PLAZA] });
  }
  gen_military(b) {
    if (b.q === 0) { this.building(b.x + 1, b.y + 1, b.w - 2, b.h - 2, { type: 'military', floor: 3, doors: ['s'], doorW: 4, furn: ['ammo', 'crate', 'locker'], furnCount: 10, grid: 0.3, roof: '#55623e', loot: 'military' }); return; }
    // 텐트, 모래주머니
    for (let k = 0; k < 3; k++) { const tx = b.x + 2 + k * 7, ty = b.y + 2 + this.ri(0, 3); if (tx + 5 < b.x + b.w) this.building(tx, ty, 6, 5, { type: 'tent', floor: 4, doors: ['s'], furn: ['ammo', 'crate'], furnCount: 2, roof: '#6b7a4a', loot: 'military' }); }
    for (let k = 0; k < 4; k++) { const sx = b.x + this.ri(2, b.w - 6), sy = b.y + this.ri(b.h - 6, b.h - 3); if (this.get(sx, sy) === T.DIRT) for (let i = 0; i < 4; i++) if (this.get(sx + i, sy) === T.DIRT) this.setT(sx + i, sy, T.SAND); }
    this.scatter(b, 'ammo', 3, { on: [T.DIRT], extra: { loot: 'military' } });
  }

  genShelter() {
    const d = DISTRICTS.find(d => d.id === 'home'), b = d.blocks[1];
    const hw = 13, hh = 10;
    const x = b.x + Math.floor((b.w - hw) / 2) + 1, y = b.y + 2;
    const sb = this.building(x, y, hw, hh, { type: 'shelter', floor: 0, doors: [], furnCount: 0, roof: '#8a3a35' });
    this.shelter = sb;
    // 바리케이드: 남쪽 문(2칸), 서쪽·동쪽 창문(1칸)
    const bar = (bx, by, w, h, kind) => { const tiles = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { this.setT(bx + i, by + j, T.FLOOR, 0); tiles.push([bx + i, by + j]); } tiles.forEach(([tx, ty]) => this.barT[this.idx(tx, ty)] = 1); this.barricades.push({ id: this.barricades.length, kind, x: bx, y: by, w, h, tiles, hp: 100 }); };
    bar(x + Math.floor(hw / 2) - 1, y + hh - 1, 2, 1, 'door');
    bar(x, y + 4, 1, 1, 'window'); bar(x + hw - 1, y + 4, 1, 1, 'window');
    this.addProp('bed', x + 1, y + 1);
    this.addProp('storage', x + 3, y + 1);
    this.addProp('bench', x + hw - 3, y + 1);
    this.addProp('board_plan', x + hw - 2, y + hh - 3);
    this.addProp('radio', x + 6, y + 1);
    this.addProp('garden', x - 1 - 3 < b.x ? x + 1 : x - 4, y + hh + 1);
    this.addProp('rain', x + hw + 1, y + 2);
    this.addProp('generator', x + hw + 1, y + 6);
    this.addProp('tower', x + hw - 1, y + hh + 2);
    this.shelterSpawn = { x: (x + Math.floor(hw / 2)) * TILE, y: (y + 5) * TILE };
    this.scatter(b, 'tree', 4, { on: [T.GRASS] });
  }

  addRoadCars() {
    for (let k = 0; k < 70; k++) {
      const x = this.ri(2, this.w - 4), y = this.ri(2, this.h - 4);
      if (this.get(x, y) !== T.ROAD || this.get(x + 1, y) !== T.ROAD) continue;
      if (this.get(x, y - 1) === T.GATE || this.get(x, y + 1) === T.GATE || this.get(x - 1, y) === T.GATE || this.get(x + 2, y) === T.GATE) continue;
      // 문 근처 막지 않기
      const near = this.gates.some(g => Math.abs(g.x - x) < 6 && Math.abs(g.y - y) < 6);
      if (near) continue;
      this.addProp(this.r() < 0.5 ? 'car' : 'carv', x, y);
    }
  }

  // 충돌 맵 다시 계산 (장 변경, 바리케이드 변화)
  refreshBlock(chapter) {
    this.chapter = chapter;
    for (let i = 0; i < this.t.length; i++) {
      const t = this.t[i];
      this.block[i] = SOLID_T[t] || this.pblock[i] === 1 ? 1 : 0;
      this.opaque[i] = OPAQUE_T[t];
    }
    for (const g of this.gates) { const locked = g.ch > chapter; g.locked = locked; for (const i of g.tiles) this.block[i] = locked ? 1 : 0; }
    for (const b of this.barricades) for (const [x, y] of b.tiles) this.block[this.idx(x, y)] = b.hp > 0 ? 1 : 0;
  }
  setProp(p) { // 은신처 시설 표시 여부
    const def = PROPS[p.type];
    for (let j = 0; j < def.h; j++) for (let i = 0; i < def.w; i++) { const k = this.idx(p.x + i, p.y + j); this.pblock[k] = p.hidden ? 0 : (def.solid ? 1 : 2); }
  }

  solidAt(px, py) { const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE); if (!this.inb(tx, ty)) return true; return this.block[this.idx(tx, ty)] === 1; }
  districtAt(px, py) { const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE); if (!this.inb(tx, ty)) return -1; return this.dist[this.idx(tx, ty)]; }
  buildingAt(px, py) { const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE); if (!this.inb(tx, ty)) return -1; return this.bid[this.idx(tx, ty)]; }
  nearWater(px, py, r = 2) { const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (this.inb(tx + i, ty + j) && this.water[this.idx(tx + i, ty + j)]) return true; return false; }

  // 원(엔티티)과 타일 충돌 처리
  move(e, dx, dy) {
    const r = e.r;
    e.x += dx; this.resolve(e, r, true);
    e.y += dy; this.resolve(e, r, false);
  }
  resolve(e, r, horiz) {
    const x0 = Math.floor((e.x - r) / TILE), x1 = Math.floor((e.x + r) / TILE), y0 = Math.floor((e.y - r) / TILE), y1 = Math.floor((e.y + r) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (this.inb(tx, ty) && (!this.block[this.idx(tx, ty)] || (e.passBar && this.barT[this.idx(tx, ty)]))) continue;
      const bx = tx * TILE, by = ty * TILE;
      const cx = Math.max(bx, Math.min(e.x, bx + TILE)), cy = Math.max(by, Math.min(e.y, by + TILE));
      const ddx = e.x - cx, ddy = e.y - cy, d2 = ddx * ddx + ddy * ddy;
      if (d2 >= r * r) continue;
      e.blocked = true;
      if (horiz) { if (e.x < bx + TILE / 2) e.x = bx - r; else e.x = bx + TILE + r; }
      else { if (e.y < by + TILE / 2) e.y = by - r; else e.y = by + TILE + r; }
    }
  }

  // 시야선: 불투명 타일이 가로막는지
  los(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy), steps = Math.ceil(dist / 6);
    for (let s = 1; s < steps; s++) {
      const x = x0 + dx * s / steps, y = y0 + dy * s / steps;
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      if (!this.inb(tx, ty)) return false;
      if (this.opaque[this.idx(tx, ty)]) return false;
    }
    return true;
  }

  // BFS 거리장 (여러 시작점). maxD 타일까지
  flow(sources, maxD = 60, passBarricade = false) {
    const W = this.w, H = this.h, dist = new Int16Array(W * H).fill(-1), q = new Int32Array(W * H);
    let qh = 0, qt = 0;
    for (const [x, y] of sources) { if (!this.inb(x, y)) continue; const i = y * W + x; if (dist[i] < 0) { dist[i] = 0; q[qt++] = i; } }
    const barr = new Uint8Array(W * H);
    if (passBarricade) for (const b of this.barricades) for (const [x, y] of b.tiles) barr[y * W + x] = 1;
    while (qh < qt) {
      const i = q[qh++], d = dist[i];
      if (d >= maxD) continue;
      const x = i % W, y = (i / W) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (dist[j] >= 0) continue;
        if (this.block[j] && !barr[j]) continue;
        dist[j] = d + 1; q[qt++] = j;
      }
    }
    return dist;
  }
}
