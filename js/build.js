// OUTLIVE 100 — 낮 건설 모드 (1인칭: 조준점이 가리키는 바닥 칸에 짓기)
import { TILE, STRUCT_ORDER } from './data.js';
import { G, buildAt, removeAt, buildCheck, structAtTile, EYE } from './game.js';
import { isTouch } from './input.js';
import { sfx } from './audio.js';

export function toggleBuild(on = !G.build) {
  if (G.phase !== 'day' || G.mode !== 'play') { G.build = null; return; }
  G.build = on ? { type: G.lastBuild || 'barricade', remove: false } : null;
  sfx.ui();
}
export function setBuildType(t) { if (!G.build) return; G.build.type = t; G.build.remove = false; G.lastBuild = t; sfx.ui(); }
export function setRemove(on = !G.build?.remove) { if (G.build) { G.build.remove = on; sfx.ui(); } }

// 눈에서 보는 방향으로 바닥에 닿는 곳 (너무 멀면 앞쪽 7칸까지만)
function target() {
  const p = G.p, c = Math.cos(p.pitch);
  let d = p.pitch < -0.04 ? EYE / Math.tan(-p.pitch) : 999;
  d = Math.max(18, Math.min(7 * TILE, d));
  void c;
  return [Math.floor((p.x + Math.cos(p.yaw) * d) / TILE), Math.floor((p.y + Math.sin(p.yaw) * d) / TILE)];
}
let lastKey = '';
export function updateBuild(inp) {
  const b = G.build; if (!b) return;
  if (G.phase !== 'day') { G.build = null; return; }
  if (inp.wsel && inp.wsel <= STRUCT_ORDER.length) setBuildType(STRUCT_ORDER[inp.wsel - 1]);
  if (inp.remove) setRemove();
  const [tx, ty] = target();
  b.tx = tx; b.ty = ty;
  b.err = b.remove ? (structAtTile(tx, ty) ? null : '철거할 게 없어요') : buildCheck(b.type, tx, ty);
  if (isTouch()) { if (inp.fire && !b.fired) { b.fired = true; placeNow(); } if (!inp.fire) b.fired = false; return; }
  const key = tx + ',' + ty;
  if (inp.click) lastKey = '';
  if (inp.rclick) { removeAt(tx, ty); return; }
  if (inp.hold && key !== lastKey) { lastKey = key; if (b.remove) removeAt(tx, ty); else if (!b.err) buildAt(b.type, tx, ty); else if (inp.click) sfx.block(); }
  if (!inp.hold) lastKey = '';
}
export function placeNow() { const b = G.build; if (!b || b.tx === undefined) return; if (b.remove) removeAt(b.tx, b.ty); else buildAt(b.type, b.tx, b.ty); }
