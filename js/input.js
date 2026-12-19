// OUTLIVE 100 — 입력 (키보드·마우스·터치)
import { VW } from './data.js';

export const IN = { keys: {}, press: {}, mouse: false, rclick: false, sx: 0, sy: 0, wheel: 0, joyX: 0, joyY: 0, joyId: null, btnHeld: {}, btnPress: {}, touchMode: false };
let viewRef = null;
export function bindView(v) { viewRef = v; }
export function isTouch() { return IN.touchMode; }

const KEYMAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyF: 'kick', KeyQ: 'nade', KeyR: 'reload', KeyE: 'kick', Escape: 'pause', KeyP: 'pause' };

export function initInput(canvas, onAnyInput) {
  addEventListener('keydown', e => {
    onAnyInput?.();
    IN.touchMode = false;
    const k = KEYMAP[e.code];
    if (/^Digit[1-7]$/.test(e.code)) IN.press['w' + e.code.slice(5)] = true;
    if (!k) return;
    if (!IN.keys[k]) IN.press[k] = true;
    IN.keys[k] = true;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) IN.keys[k] = false; });
  addEventListener('blur', () => { IN.keys = {}; IN.mouse = false; IN.press.blur = true; });
  canvas.addEventListener('mousedown', e => { onAnyInput?.(); IN.touchMode = false; if (e.button === 0) IN.mouse = true; if (e.button === 2) IN.press.kick = true; });
  addEventListener('mouseup', e => { if (e.button === 0) IN.mouse = false; });
  addEventListener('mousemove', e => { IN.sx = e.clientX; IN.sy = e.clientY; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { IN.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  // 터치
  const tmap = new Map();
  const handle = (e, type) => {
    e.preventDefault(); onAnyInput?.(); IN.touchMode = true;
    const Lo = touchLayout();
    for (const t of e.changedTouches) {
      const x = t.clientX, y = t.clientY;
      if (type === 'start') {
        const bt = Lo.btns.find(b => Math.hypot(b.x - x, b.y - y) < b.r * 1.15);
        if (bt) { tmap.set(t.identifier, bt.id); IN.btnHeld[bt.id] = true; IN.btnPress[bt.id] = true; continue; }
        if (x < innerWidth * 0.5 && IN.joyId === null) { IN.joyId = t.identifier; Lo.joy.x = x; Lo.joy.y = y; joyAnchor = { x, y }; tmap.set(t.identifier, 'joy'); }
      } else if (type === 'move') {
        if (tmap.get(t.identifier) === 'joy') { const r = Lo.joy.r; IN.joyX = Math.max(-1, Math.min(1, (x - joyAnchor.x) / r)); const ny = Math.max(-1, Math.min(1, (y - joyAnchor.y) / r)); if (ny > 0.6 && IN.joyY <= 0.6) IN.btnPress.down = true; IN.joyY = ny; }
      } else {
        const id = tmap.get(t.identifier); tmap.delete(t.identifier);
        if (id === 'joy') { IN.joyId = null; IN.joyX = 0; IN.joyY = 0; joyAnchor = null; }
        else if (id) IN.btnHeld[id] = false;
      }
    }
  };
  canvas.addEventListener('touchstart', e => handle(e, 'start'), { passive: false });
  canvas.addEventListener('touchmove', e => handle(e, 'move'), { passive: false });
  canvas.addEventListener('touchend', e => handle(e, 'end'), { passive: false });
  canvas.addEventListener('touchcancel', e => handle(e, 'end'), { passive: false });
}
let joyAnchor = null;

export function touchLayout() {
  const W = innerWidth, H = innerHeight, u = Math.min(W, H) / 400;
  const r = 34 * u;
  const fx = W - 70 * u, fy = H - 80 * u;
  const joy = { x: joyAnchor?.x ?? 100 * u, y: joyAnchor?.y ?? H - 100 * u, r: 56 * u };
  return {
    joy,
    btns: [
      { id: 'fire', label: '사격', x: fx, y: fy, r: r * 1.35 },
      { id: 'jump', label: '점프', x: fx - 92 * u, y: fy + 18 * u, r },
      { id: 'dash', label: '대시', x: fx - 70 * u, y: fy - 72 * u, r: r * 0.85 },
      { id: 'kick', label: '발차기', x: fx + 4 * u, y: fy - 96 * u, r: r * 0.85 },
      { id: 'nade', label: '수류탄', x: fx - 150 * u, y: fy - 40 * u, r: r * 0.8 },
      { id: 'swap', label: '총', x: W - 40 * u, y: 40 * u + 60 * u, r: r * 0.7 },
      { id: 'pause', label: 'II', x: W - 40 * u, y: 36 * u, r: r * 0.6 },
    ],
  };
}

// 매 프레임 입력 상태 만들기
export function readInput(G, view) {
  const k = IN.keys, pr = IN.press, bp = IN.btnPress, p = G.p;
  const inp = {
    mx: (k.right ? 1 : 0) - (k.left ? 1 : 0),
    jumpPress: !!(pr.jump || bp.jump || (pr.up && !IN.touchMode)),
    jumpHeld: !!(k.jump || k.up || IN.btnHeld.jump),
    down: !!(k.down || IN.joyY > 0.6), downPress: !!(pr.down || bp.down),
    dash: !!(pr.dash || bp.dash), kick: !!(pr.kick || bp.kick), nade: !!(pr.nade || bp.nade), reload: !!pr.reload,
    fire: IN.mouse || !!IN.btnHeld.fire, aim: 0,
    pause: !!(pr.pause || bp.pause || pr.blur), blur: !!pr.blur, swap: bp.swap ? 1 : 0, wsel: null,
  };
  if (IN.wheel) { inp.swap = IN.wheel > 0 ? 1 : -1; IN.wheel = 0; }
  for (let i = 1; i <= 7; i++) if (pr['w' + i]) inp.wsel = i;
  if (IN.touchMode) {
    if (Math.abs(IN.joyX) > 0.25) inp.mx = Math.sign(IN.joyX) * Math.min(1, Math.abs(IN.joyX) * 1.4);
    // 가까운 좀비 자동 조준
    let best = null, bd = 260;
    if (p) for (const z of G.zs) { if (z.dead || z.hidden) continue; const d = Math.hypot(z.x - p.x, (z.y - z.h / 2) - (p.y - 15)); if (d < bd) { bd = d; best = z; } }
    if (best) inp.aim = Math.atan2((best.y - best.h * 0.55) - (p.y - 15), best.x - p.x);
    else inp.aim = (inp.mx ? (inp.mx > 0 ? 0 : Math.PI) : (p && p.face < 0 ? Math.PI : 0)) + (IN.joyY < -0.5 ? -0.6 * (inp.mx >= 0 && (!p || p.face > 0) ? 1 : -1) : 0);
  } else if (p && viewRef) {
    const wx = (IN.sx - view.ox) / view.s + G.cam.x, wy = (IN.sy - view.oy) / view.s;
    inp.aim = Math.atan2(wy - (p.y - 15), wx - p.x);
  }
  IN.press = {}; IN.btnPress = {};
  return inp;
}
