// OUTLIVE 100 — 낮 건설 모드 (PC: 마우스 칸, 모바일: 내 앞 칸)
import { TILE, STRUCT_ORDER } from './data.js';
import { G, buildAt, removeAt, buildCheck, structAtTile } from './game.js';
import { isTouch } from './input.js';
import { sfx } from './audio.js';

export function toggleBuild(on = !G.build) {
  if (G.phase !== 'day' || G.mode !== 'play') { G.build = null; return; }
  G.build = on ? { type: G.lastBuild || 'barricade', remove: false } : null;
  sfx.ui();
}
export function setBuildType(t) { if (!G.build) return; G.build.type = t; G.build.remove = false; G.lastBuild = t; sfx.ui(); }
export function setRemove(on = !G.build?.remove) { if (G.build) { G.build.remove = on; sfx.ui(); } }

function target(inp) {
  const p = G.p;
  if (isTouch()) {
    const a = p.mvA ?? -Math.PI / 2;
    return [Math.floor((p.x + Math.cos(a) * 22) / TILE), Math.floor((p.y + Math.sin(a) * 22) / TILE)];
  }
  return [Math.floor(inp.px / TILE), Math.floor(inp.py / TILE)];
}
let lastKey = '';
export function updateBuild(inp) {
  const b = G.build; if (!b) return;
  if (G.phase !== 'day') { G.build = null; return; }
  if (inp.wsel && inp.wsel <= STRUCT_ORDER.length) setBuildType(STRUCT_ORDER[inp.wsel - 1]);
  if (inp.remove) setRemove();
  const [tx, ty] = target(inp);
  b.tx = tx; b.ty = ty;
  b.err = b.remove ? (structAtTile(tx, ty) ? null : '철거할 게 없어요') : buildCheck(b.type, tx, ty);
  if (isTouch()) return;
  const key = tx + ',' + ty;
  if (inp.click) lastKey = '';
  if (inp.rclick) { removeAt(tx, ty); return; }
  if (inp.hold && key !== lastKey) { lastKey = key; if (b.remove) removeAt(tx, ty); else if (!b.err) buildAt(b.type, tx, ty); else if (inp.click) sfx.block(); }
  if (!inp.hold) lastKey = '';
}
export function placeNow() { const b = G.build; if (!b || b.tx === undefined) return; if (b.remove) removeAt(b.tx, b.ty); else buildAt(b.type, b.tx, b.ty); }
