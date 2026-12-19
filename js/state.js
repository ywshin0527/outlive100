// OUTLIVE 100 — 공용 게임 상태와 도우미
import { ITEMS, TILE, DAY_SECONDS, DAY_START, NIGHT_START } from './data.js';

export const G = { mode: 'boot', toasts: [], effects: [], noises: [], shake: 0 };

export function josa(w, a, b) { const c = w.charCodeAt(w.length - 1); const has = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : false; return w + (has ? a : b); }
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
export function pickWeighted(list) { const tot = list.reduce((s, [, w]) => s + w, 0); let r = Math.random() * tot; for (const [k, w] of list) { if ((r -= w) <= 0) return k; } return list[list.length - 1][0]; }

// ---------- 시간 ----------
export function clockHours() { return (DAY_START + (G.time / DAY_SECONDS) * 24) % 24; }
// 낮 3분 30초, 밤 1분 30초가 되도록 시간 흐름을 나눈다
export const DAY_PART = 210, NIGHT_PART = 90;
export function gameHour() { // G.time(0~300초) → 시각
  if (G.time < DAY_PART) return DAY_START + (G.time / DAY_PART) * (NIGHT_START - DAY_START);
  return (NIGHT_START + ((G.time - DAY_PART) / NIGHT_PART) * (24 - NIGHT_START + DAY_START)) % 24;
}
export function isNight() { return G.time >= DAY_PART; }
export function clockText() { const h = gameHour(), hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10; return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; }
export function darkness() {
  const h = gameHour();
  if (h >= 6 && h < 17) return 0;
  if (h >= 17 && h < 20) return ((h - 17) / 3) * 0.55;
  if (h >= 20 || h < 4) return 0.55 + Math.min(1, ((h >= 20 ? h - 20 : h + 4) / 1.5)) * 0.3;
  return 0.85 * (1 - (h - 4) / 2);
}

// ---------- 메시지 ----------
export function toast(text, color = '#fff', time = 3) { G.toasts.push({ text, color, t: time }); if (G.toasts.length > 5) G.toasts.shift(); }
export function logEvent(text) { (G.chapterLog ||= []).push(`${G.day}일: ${text}`); }

// ---------- 소음 ----------
export function makeNoise(x, y, r, src = 'player') { G.noises.push({ x, y, r, src, fresh: true, t: 0.6 }); }

// ---------- 인벤토리 ----------
export function invSize() { return 6 + 8 + (G.shelter?.lv.bag || 0) * 4; }
export function ensureInv() { const p = G.player; while (p.inv.length < invSize()) p.inv.push(null); }
export function stackOf(id) { return ITEMS[id].stack || 1; }
export function countItem(id, includeStorage = false) {
  let n = 0;
  for (const s of G.player.inv) if (s && s.id === id) n += s.n;
  if (includeStorage) n += G.shelter.storage[id] || 0;
  return n;
}
// 반환: 못 넣은 개수
export function addItem(id, n = 1, extra = {}) {
  const p = G.player, max = stackOf(id), def = ITEMS[id];
  ensureInv();
  if (max > 1) for (const s of p.inv) { if (n <= 0) break; if (s && s.id === id && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; } }
  while (n > 0) {
    const order = def.type === 'melee' || def.type === 'gun' || def.type === 'throw' || def.type === 'med' ? [...p.inv.keys()] : [...p.inv.keys()].slice(6).concat([...p.inv.keys()].slice(0, 6));
    const i = order.find(i => !p.inv[i]);
    if (i === undefined) break;
    const k = Math.min(n, max);
    p.inv[i] = { id, n: k, ...(def.dur ? { dur: extra.dur ?? def.dur } : {}), ...(def.mag ? { mag: extra.mag ?? def.mag } : {}) };
    n -= k;
  }
  return n;
}
export function removeItem(id, n = 1, useStorage = false) {
  const p = G.player;
  for (let i = p.inv.length - 1; i >= 0 && n > 0; i--) { const s = p.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (s.n <= 0) p.inv[i] = null; } }
  if (n > 0 && useStorage) { const st = G.shelter.storage; const k = Math.min(n, st[id] || 0); st[id] = (st[id] || 0) - k; n -= k; if (st[id] <= 0) delete st[id]; }
  return n === 0;
}
export function hasAll(need, useStorage) { return Object.entries(need).every(([id, n]) => countItem(id, useStorage) >= n); }
export function payAll(need, useStorage) { for (const [id, n] of Object.entries(need)) removeItem(id, n, useStorage); }
export function addStorage(id, n) { G.shelter.storage[id] = (G.shelter.storage[id] || 0) + n; }

export function tileOf(e) { return [Math.floor(e.x / TILE), Math.floor(e.y / TILE)]; }
export function inShelter(e) { return G.world.buildingAt(e.x, e.y) === G.world.shelter.id; }
