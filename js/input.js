// OUTLIVE 100 — 입력: 키보드·마우스·터치(조이스틱, 버튼)
import { G } from './state.js';
import { HUD } from './render.js';

const keys = new Set();
const pressed = new Set();
export const inp = { mx: 0, my: 0, run: false, crouch: false, aiming: false, aim: 0, useHeld: false, joy: null, runToggle: false, crouchToggle: false };
let mouse = { x: 0, y: 0, moved: 0, down: false };
let touchUse = null, joyTouch = null;

export function wasPressed(k) { if (pressed.has(k)) { pressed.delete(k); return true; } return false; }
export function clearPressed() { pressed.clear(); }
export function anyKey() { return pressed.size > 0; }

export function initInput(cv, onUiTap) {
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    G.touch = false;
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  const pos = e => { const r = cv.getBoundingClientRect(), d = G.dpr || 1; return { x: (e.clientX - r.left) * d, y: (e.clientY - r.top) * d }; };
  cv.addEventListener('mousemove', e => { const p = pos(e); mouse.x = p.x; mouse.y = p.y; mouse.moved = performance.now(); });
  cv.addEventListener('mousedown', e => {
    G.touch = false;
    const p = pos(e); mouse.x = p.x; mouse.y = p.y;
    if (onUiTap(p.x, p.y)) return;
    if (e.button === 0) { mouse.down = true; pressed.add('mouse0'); }
    if (e.button === 2) pressed.add('mouse2');
  });
  addEventListener('mouseup', () => { mouse.down = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { if (G.mode !== 'play') return; const p = G.player; p.sel = (p.sel + (e.deltaY > 0 ? 1 : 5)) % 6; }, { passive: true });

  // 터치
  const tpos = t => { const r = cv.getBoundingClientRect(), d = G.dpr || 1; return { x: (t.clientX - r.left) * d, y: (t.clientY - r.top) * d }; };
  cv.addEventListener('touchstart', e => {
    e.preventDefault(); G.touch = true;
    for (const t of e.changedTouches) {
      const p = tpos(t);
      const b = HUD.buttons.find(b => Math.hypot(b.x - p.x, b.y - p.y) < b.r * 1.15);
      if (b) {
        if (b.id === 'use') { touchUse = t.identifier; inp.useHeld = true; pressed.add('mouse0'); }
        else if (b.id === 'run') inp.runToggle = !inp.runToggle;
        else if (b.id === 'crouch') inp.crouchToggle = !inp.crouchToggle;
        else pressed.add('btn_' + b.id);
        continue;
      }
      if (onUiTap(p.x, p.y)) continue;
      if (p.x < cv.width * 0.5 && joyTouch === null) { joyTouch = t.identifier; inp.joy = { ox: p.x, oy: p.y, dx: 0, dy: 0 }; }
    }
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === joyTouch && inp.joy) {
      const p = tpos(t), R = 70 * Math.max(1, HUD.k || 1);
      let dx = (p.x - inp.joy.ox) / R, dy = (p.y - inp.joy.oy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      inp.joy.dx = dx; inp.joy.dy = dy;
    }
  }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === joyTouch) { joyTouch = null; inp.joy = null; } if (t.identifier === touchUse) { touchUse = null; inp.useHeld = false; } } };
  cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
}

export function pollInput() {
  let mx = 0, my = 0;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  if (inp.joy) { mx = inp.joy.dx; my = inp.joy.dy; if (Math.hypot(mx, my) < 0.2) mx = my = 0; }
  inp.mx = mx; inp.my = my;
  if (wasPressed('c') || wasPressed('control')) inp.crouchToggle = !inp.crouchToggle;
  inp.crouch = inp.crouchToggle;
  inp.run = keys.has('shift') || inp.runToggle;
  if (inp.run && inp.crouchToggle && (keys.has('shift'))) { inp.crouchToggle = false; inp.crouch = false; }
  inp.useHeld = inp.useHeld || mouse.down || keys.has(' ');
  if (!G.touch && G.cam && G.player) {
    inp.aiming = true;
    const S = G.S || 3;
    inp.aim = Math.atan2(mouse.y / S + G.cam.y - (G.player.y - 4), mouse.x / S + G.cam.x - G.player.x);
    inp.target = { x: mouse.x / S + G.cam.x, y: mouse.y / S + G.cam.y };
  } else inp.aiming = false;
  return inp;
}
export function endFrame() { if (!G.touch) inp.useHeld = false; else inp.useHeld = touchUse !== null; }
