// OUTLIVE 100 — 도시 지도 만들기, 바닥 그림, 충돌, 길찾기
import { TILE, MAP, STRUCTS } from './data.js';
import { rng, shade } from './art.js';

export const T = { GRASS: 0, ROAD: 1, WALK: 2, PLAZA: 3, WALL: 4, LOT: 5, RUBBLE: 6, DIRT: 7, NEST: 8 };
const SOLID = [0, 0, 0, 0, 1, 0, 1, 0, 0];
export const CENTER = 62 * TILE; // 탐조등 위치 (픽셀)
export const NESTS = [];
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function blockRect(bx, by) { return { x: bx * 12 + 4, y: by * 12 + 4, w: 8, h: 8 }; }
export function ringOf(bx, by) { return Math.floor(Math.max(Math.abs(bx - 4.5), Math.abs(by - 4.5))); }
export function ringAt(px, py) { const bx = Math.floor(px / TILE / 12), by = Math.floor(py / TILE / 12); return ringOf(Math.max(0, Math.min(9, bx)), Math.max(0, Math.min(9, by))); }

const ROOF = [
  ['#a8584a', '#8a6a4a', '#6a7a8a', '#b8834a'],          // 1: 주택가
  ['#7a8290', '#9a8a7a', '#5a6a7a', '#8a5a5a'],          // 2: 시내
  ['#4f6a6a', '#6a6a5a', '#5a5a66', '#7a6a4a'],          // 3: 공장
  ['#4a5a4a', '#5a5048', '#3f4a58', '#6a4a3a'],          // 4: 외곽
];

export class World {
  constructor(seed) {
    this.seed = seed; this.r = rng(seed);
    this.t = new Uint8Array(MAP * MAP); this.roof = new Array(MAP * MAP).fill(null);
    this.solid = new Uint8Array(MAP * MAP); // 0 빈칸, 1 벽, 2 소품, 3 설치물
    this.props = []; this.blocks = [];
    this.generate();
  }
  i(x, y) { return y * MAP + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < MAP && y < MAP; }
  get(x, y) { return this.inb(x, y) ? this.t[this.i(x, y)] : T.RUBBLE; }
  set(x, y, v) { if (this.inb(x, y)) this.t[this.i(x, y)] = v; }
  fill(x, y, w, h, v) { for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) this.set(x + k, y + j, v); }
  isSolidT(x, y) { if (!this.inb(x, y)) return true; return this.solid[this.i(x, y)] > 0; }
  blocked(px, py) { return this.isSolidT(Math.floor(px / TILE), Math.floor(py / TILE)); }
  // 높이 h(픽셀)에서 총알이 막히는지
  blocksShot(px, py, h) { const x = Math.floor(px / TILE), y = Math.floor(py / TILE); if (!this.inb(x, y)) return true; return h < this.hgt[this.i(x, y)]; }

  generate() {
    const r = this.r;
    this.fill(0, 0, MAP, MAP, T.ROAD);
    for (let by = 0; by < 10; by++) for (let bx = 0; bx < 10; bx++) {
      const b = blockRect(bx, by), ring = ringOf(bx, by);
      const blk = { bx, by, ring, ...b, kind: 'none' };
      this.blocks.push(blk);
      if (ring === 0) continue;
      this.fill(b.x, b.y, 8, 8, T.WALK);
      const ix = b.x + 1, iy = b.y + 1;
      if (NESTS.some(([a, c]) => a === bx && c === by)) { blk.kind = 'nest'; this.fill(ix, iy, 6, 6, T.NEST); this.props.push({ type: 'cage', tx: ix + 2, ty: iy + 2, w: 2, h: 2, solid: 1, nest: NESTS.findIndex(([a, c]) => a === bx && c === by) }); continue; }
      const k = r();
      const pb = [0.6, 0.5, 0.45, 0.35][ring - 1], pp = [0.2, 0.15, 0.1, 0.1][ring - 1], pl = [0.12, 0.2, 0.25, 0.3][ring - 1];
      if (k < pb) {
        blk.kind = 'building';
        const pal = ROOF[ring - 1], col = pal[Math.floor(r() * pal.length)];
        const split = r() < 0.4;
        const parts = split ? [[ix, iy, 3, 5], [ix + 3, iy, 3, 5]] : [[ix, iy, 6, 5]];
        for (const [x, y, w, h] of parts) { const c = split ? pal[Math.floor(r() * pal.length)] : col; this.fill(x, y, w, h, T.WALL); for (let j = 0; j < h; j++) for (let q = 0; q < w; q++) this.roof[this.i(x + q, y + j)] = { c, x, y, w, h }; }
      } else if (k < pb + pp) {
        blk.kind = 'park'; this.fill(ix, iy, 6, 6, T.GRASS);
        for (let n = 0; n < 4; n++) { const tx = ix + Math.floor(r() * 6), ty = iy + Math.floor(r() * 6); if (!this.props.some(p => p.tx === tx && p.ty === ty)) this.props.push({ type: 'tree', tx, ty, w: 1, h: 1, solid: 1, v: r() }); }
      } else if (k < pb + pp + pl) {
        blk.kind = 'lot'; this.fill(ix, iy, 6, 6, T.LOT);
        for (let n = 0; n < 3; n++) { const tx = ix + (n % 2) * 3 + (r() < 0.5 ? 0 : 1), ty = iy + n * 2; this.props.push({ type: 'car', tx, ty, w: 2, h: 1, solid: 1, col: ['#b8433a', '#3a6aa8', '#e0b84a', '#d8d8d8', '#4a8a5a', '#2a2a30'][Math.floor(r() * 6)] }); }
      } else {
        blk.kind = 'ruin'; this.fill(ix, iy, 6, 6, T.DIRT);
        for (let n = 0; n < 5; n++) this.set(ix + Math.floor(r() * 6), iy + Math.floor(r() * 6), T.RUBBLE);
      }
    }
    // 광장 (은신처)
    this.fill(52, 52, 20, 20, T.PLAZA);
    // 테두리 잔해
    for (let a = 0; a < MAP; a++) for (const b of [0, 1, MAP - 2, MAP - 1]) { this.set(a, b, T.RUBBLE); this.set(b, a, T.RUBBLE); }
    // 광장 꾸미기: 모래주머니 방벽(틈 있음), 천막
    for (let k = -6; k <= 7; k++) for (const [x, y] of [[61 + k, 55], [61 + k, 68], [55, 61 + k], [68, 61 + k]]) if (Math.abs(k - 0.5) > 2.5 && Math.abs(k - 0.5) < 6.5) this.props.push({ type: 'sandbag', tx: x, ty: y, w: 1, h: 1, solid: 1 });
    for (const [x, y] of [[53, 53], [69, 53], [53, 69], [69, 69]]) this.props.push({ type: 'tent', tx: x, ty: y, w: 2, h: 2, solid: 1 });
    // 은신처 시설: 발전기(탐조등) 2x2, 작업대 2x1
    this.props.push({ type: 'gen', tx: 61, ty: 61, w: 2, h: 2, solid: 1 });
    this.rebuildSolid();
  }
  rebuildSolid(structs = []) {
    for (let k = 0; k < this.t.length; k++) this.solid[k] = SOLID[this.t[k]];
    for (const p of this.props) if (p.solid && !p.gone) for (let j = 0; j < p.h; j++) for (let q = 0; q < p.w; q++) this.solid[this.i(p.tx + q, p.ty + j)] = 2;
    for (const s of structs) if (STRUCTS[s.type]?.solid) this.solid[this.i(s.tx, s.ty)] = 3;
    // 총알이 막히는 높이 (픽셀). 설치물은 내 편이라 총알이 지나가요
    const H = this.hgt || (this.hgt = new Uint16Array(MAP * MAP));
    for (let k = 0; k < H.length; k++) { const t = this.t[k]; H[k] = t === T.WALL ? 400 : t === T.RUBBLE ? 24 : 0; }
    for (let x = 0; x < MAP; x++) for (const y of [0, 1, MAP - 2, MAP - 1]) { H[this.i(x, y)] = 60; H[this.i(y, x)] = 60; }
    const PH = { sandbag: 9, car: 14, tree: 45, tent: 22, gen: 110, cage: 20 };
    for (const p of this.props) if (p.solid && !p.gone) for (let j = 0; j < p.h; j++) for (let q = 0; q < p.w; q++) H[this.i(p.tx + q, p.ty + j)] = PH[p.type] || 16;
    this.flowDirty = true;
  }

  // 목표까지 가는 거리 지도. 설치물(3)은 지나가는 데 비용이 커서, 막히면 부수고 지나가요
  flowTo(tx, ty, out) {
    const d = out || new Int16Array(MAP * MAP); d.fill(-1);
    const N = MAP * MAP, best = this._best || (this._best = new Int32Array(N));
    best.fill(0x7fffffff);
    // 작은 이진 힙 (거리, 칸)
    const hk = [], hv = [];
    const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const k = hk[0], v = hv[0], lk = hk.pop(), lv = hv.pop(); if (hk.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hk.length) break; if (c + 1 < hk.length && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = lk; hv[i] = lv; } return [k, v]; };
    if (!this.inb(tx, ty)) return d;
    best[this.i(tx, ty)] = 0; push(0, this.i(tx, ty));
    while (hk.length) {
      const [k, c] = pop(); if (k > best[c]) continue;
      d[c] = Math.min(32000, k);
      const x = c % MAP, y = (c / MAP) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!this.inb(nx, ny)) continue;
        const n = this.i(nx, ny), s = this.solid[n];
        if (s === 1 || (s === 2 && !(nx >= 61 && nx <= 62 && ny >= 61 && ny <= 62))) continue;
        const nk = k + (s === 3 ? 12 : 1);
        if (nk < best[n]) { best[n] = nk; push(nk, n); }
      }
    }
    return d;
  }

  // 바닥 전체를 큰 그림 하나로
  paint() {
    const c = document.createElement('canvas'); c.width = MAP * TILE; c.height = MAP * TILE;
    const g = c.getContext('2d');
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) this.paintTile(g, x, y);
    this.canvas = c;
    return c;
  }
  paintTile(g, tx, ty) {
    const x = tx * TILE, y = ty * TILE, t = this.get(tx, ty);
    const px = (a, b, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x + a, y + b, w, h); };
    const noise = (cols, n) => { for (let k = 0; k < n; k++) px(Math.floor(hash(tx, ty, k) * 16), Math.floor(hash(ty, tx, k + 7) * 16), cols[k % cols.length]); };
    switch (t) {
      case T.ROAD: {
        px(0, 0, '#43464d', 16, 16); noise(['#4a4d54', '#3c3e44'], 10);
        const lx = (tx % 12), ly = (ty % 12);
        const roadX = lx <= 3, roadY = ly <= 3;
        if (roadX && !roadY && lx === 1 && ty % 2 === 0) px(15, 2, '#d9c65a', 2, 10);
        if (roadY && !roadX && ly === 1 && tx % 2 === 0) px(2, 15, '#d9c65a', 10, 2);
        if (hash(tx, ty, 3) < 0.04) { px(3, 7, '#2c2e33', 7, 1); px(8, 8, '#2c2e33', 4, 1); }
        break;
      }
      case T.WALK: px(0, 0, '#8a8c86', 16, 16); px(0, 7, '#7a7c76', 16, 1); px(7, 0, '#7a7c76', 1, 7); px(11, 8, '#7a7c76', 1, 8); px(0, 15, '#6f716b', 16, 1); break;
      case T.PLAZA: px(0, 0, '#9a968a', 16, 16); px(0, 0, '#a8a498', 15, 1); px(0, 15, '#86827a', 16, 1); px(15, 0, '#86827a', 1, 16); if ((tx + ty) % 2) px(2, 2, '#a29e92', 12, 12); break;
      case T.GRASS: px(0, 0, '#4f7a3f', 16, 16); noise(['#5a8747', '#466e38', '#5f8c4a'], 14); if (hash(tx, ty, 9) < 0.08) px(9, 9, '#e8d86a', 2, 2); break;
      case T.LOT: px(0, 0, '#55585e', 16, 16); noise(['#5c5f65', '#4c4f55'], 8); if (tx % 3 === 0) px(0, 2, '#d8d8d0', 1, 12); break;
      case T.DIRT: px(0, 0, '#7a6346', 16, 16); noise(['#6e583d', '#866e50', '#8f7a5a'], 14); break;
      case T.NEST: px(0, 0, '#4a3a4a', 16, 16); noise(['#6a3a5a', '#3a2a3a', '#7a4a6a'], 16); if (hash(tx, ty, 4) < 0.3) { px(4, 5, '#8a4a7a', 5, 3); px(5, 5, '#b06a9a', 2, 1); } break;
      case T.RUBBLE: px(0, 0, '#3a3a40', 16, 16); for (let k = 0; k < 5; k++) { const a = Math.floor(hash(tx, ty, k) * 12), b = Math.floor(hash(ty, tx, k) * 12); px(a, b, '#5a5a62', 4, 3); px(a, b, '#6c6c76', 4, 1); } break;
      case T.WALL: {
        const R = this.roof[this.i(tx, ty)], col = R ? R.c : '#8a7a6a';
        const bottom = R && ty === R.y + R.h - 1, top = R && ty === R.y, left = R && tx === R.x, right = R && tx === R.x + R.w - 1;
        if (bottom) { px(0, 0, col, 16, 6); px(0, 6, shade(col, -0.45), 16, 10); for (let k = 2; k < 16; k += 5) px(k, 9, (hash(tx, ty, k) < 0.4 ? '#ffd88a' : '#2a3040'), 3, 4); }
        else { px(0, 0, col, 16, 16); for (let k = 0; k < 16; k += 4) px(0, k, shade(col, -0.08), 16, 1); }
        if (top) px(0, 0, shade(col, 0.25), 16, 2);
        if (left) px(0, 0, shade(col, 0.12), 2, bottom ? 6 : 16);
        if (right) px(14, 0, shade(col, -0.2), 2, bottom ? 6 : 16);
        if (R && tx === R.x + 1 && ty === R.y + 1 && hash(R.x, R.y) < 0.5) { px(2, 2, shade(col, -0.25), 8, 6); px(3, 3, '#5a5a62', 6, 4); } // 옥상 환풍기
        break;
      }
    }
  }
}

export function paintStatic(g, p) {
  const x = p.tx * TILE, y = p.ty * TILE;
  if (p.type === 'car') {
    const c = p.col;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 2, y + 4, 30, 12);
    g.fillStyle = shade(c, -0.3); g.fillRect(x + 1, y + 2, 30, 12);
    g.fillStyle = c; g.fillRect(x + 2, y + 2, 28, 10);
    g.fillStyle = '#2a3a4a'; g.fillRect(x + 9, y + 3, 5, 8); g.fillRect(x + 20, y + 3, 4, 8);
    g.fillStyle = shade(c, 0.2); g.fillRect(x + 14, y + 3, 6, 8);
    g.fillStyle = '#ffe9a0'; g.fillRect(x + 29, y + 3, 2, 2); g.fillRect(x + 29, y + 9, 2, 2);
    g.fillStyle = '#c03030'; g.fillRect(x + 1, y + 3, 1, 2); g.fillRect(x + 1, y + 9, 1, 2);
  } else if (p.type === 'sandbag') {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 1, y + 5, 16, 12);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { const ox = x + k * 8 + (r ? 4 : 0) - (r && k ? 8 : 0), oy = y + 2 + r * 6; g.fillStyle = '#6a5a3a'; g.fillRect(ox, oy, 9, 7); g.fillStyle = '#b5a27a'; g.fillRect(ox + 1, oy + 1, 7, 5); g.fillStyle = '#cdbb92'; g.fillRect(ox + 1, oy + 1, 7, 1); }
  } else if (p.type === 'tent') {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 3, y + 6, 30, 26);
    g.fillStyle = '#4f5a36'; g.fillRect(x + 1, y + 4, 30, 26); g.fillStyle = '#6b7a4a'; g.fillRect(x + 1, y + 4, 15, 26); g.fillStyle = '#3a4228'; g.fillRect(x + 15, y + 4, 2, 26);
    g.fillStyle = '#2a2a20'; g.fillRect(x + 12, y + 24, 8, 6);
  } else if (p.type === 'tree') {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 9, y + 12, 9, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#5a3a24'; g.fillRect(x + 6, y + 8, 4, 7);
    const c = p.v < 0.5 ? '#3f6a32' : '#4a7a3a';
    g.fillStyle = shade(c, -0.25); g.beginPath(); g.arc(x + 8, y + 5, 9, 0, 7); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(x + 7, y + 4, 7, 0, 7); g.fill();
    g.fillStyle = shade(c, 0.25); g.fillRect(x + 3, y, 4, 3);
  }
}
