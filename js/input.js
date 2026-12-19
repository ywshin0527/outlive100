// OUTLIVE 100 — 입력 (키보드·마우스·터치)
export const IN = { keys: {}, press: {}, mouse: false, sx: 0, sy: 0, wheel: 0, joyX: 0, joyY: 0, joyId: null, btnHeld: {}, btnPress: {}, touchMode: false };
export function isTouch() { return IN.touchMode; }

const KEYMAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'dash', ShiftLeft: 'dash', KeyE: 'use', KeyF: 'torch', KeyQ: 'eat', KeyH: 'med', KeyR: 'reload', KeyB: 'place', KeyV: 'cycle', Escape: 'pause', KeyP: 'pause' };

let joyAnchor = null;
export function initInput(canvas, onAny) {
  addEventListener('keydown', e => {
    onAny?.(); IN.touchMode = false;
    if (/^Digit[1-6]$/.test(e.code)) IN.press['w' + e.code.slice(5)] = true;
    const k = KEYMAP[e.code]; if (!k) return;
    if (!IN.keys[k]) IN.press[k] = true;
    IN.keys[k] = true;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) IN.keys[k] = false; });
  addEventListener('blur', () => { IN.keys = {}; IN.mouse = false; IN.press.blur = true; });
  canvas.addEventListener('mousedown', e => { onAny?.(); IN.touchMode = false; if (e.button === 0) IN.mouse = true; if (e.button === 2) IN.press.place = true; });
  addEventListener('mouseup', e => { if (e.button === 0) IN.mouse = false; });
  addEventListener('mousemove', e => { IN.sx = e.clientX; IN.sy = e.clientY; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { IN.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  const tmap = new Map();
  const handle = (e, type) => {
    e.preventDefault(); onAny?.(); IN.touchMode = true;
    const Lo = touchLayout();
    for (const t of e.changedTouches) {
      const x = t.clientX, y = t.clientY;
      if (type === 'start') {
        const bt = Lo.btns.find(b => Math.hypot(b.x - x, b.y - y) < b.r * 1.15);
        if (bt) { tmap.set(t.identifier, bt.id); IN.btnHeld[bt.id] = true; IN.btnPress[bt.id] = true; IN.btnT = IN.btnT || {}; IN.btnT[bt.id] = performance.now(); continue; }
        if (x < innerWidth * 0.5 && IN.joyId === null) { IN.joyId = t.identifier; joyAnchor = { x, y }; tmap.set(t.identifier, 'joy'); }
      } else if (type === 'move') {
        if (tmap.get(t.identifier) === 'joy') { const r = Lo.joy.r; IN.joyX = Math.max(-1, Math.min(1, (x - joyAnchor.x) / r)); IN.joyY = Math.max(-1, Math.min(1, (y - joyAnchor.y) / r)); }
      } else {
        const id = tmap.get(t.identifier); tmap.delete(t.identifier);
        if (id === 'joy') { IN.joyId = null; IN.joyX = 0; IN.joyY = 0; joyAnchor = null; }
        else if (id) { IN.btnHeld[id] = false; if (id === 'eat' && performance.now() - (IN.btnT?.eat || 0) > 450) IN.btnPress.med = true; else if (id === 'eat') IN.btnPress.eatUp = true; }
      }
    }
  };
  for (const [ev, ty] of [['touchstart', 'start'], ['touchmove', 'move'], ['touchend', 'end'], ['touchcancel', 'end']]) canvas.addEventListener(ev, e => handle(e, ty), { passive: false });
}

export function touchLayout() {
  const W = innerWidth, H = innerHeight, u = Math.min(W, H) / 400;
  const r = 32 * u, fx = W - 72 * u, fy = H - 78 * u;
  return {
    joy: { x: joyAnchor?.x ?? 100 * u, y: joyAnchor?.y ?? H - 100 * u, r: 56 * u },
    btns: [
      { id: 'fire', label: '공격', x: fx, y: fy, r: r * 1.35 },
      { id: 'use', label: 'E', x: fx - 96 * u, y: fy + 14 * u, r },
      { id: 'dash', label: '구르기', x: fx - 62 * u, y: fy - 76 * u, r: r * 0.85 },
      { id: 'torch', label: '손전등', x: fx + 8 * u, y: fy - 100 * u, r: r * 0.8 },
      { id: 'eat', label: '먹기', x: fx - 160 * u, y: fy - 30 * u, r: r * 0.75 },
      { id: 'place', label: '설치', x: fx - 128 * u, y: fy - 98 * u, r: r * 0.75 },
      { id: 'swap', label: '무기', x: W - 40 * u, y: H * 0.5 - 30 * u, r: r * 0.7 },
      { id: 'pause', label: 'II', x: W - 34 * u, y: 30 * u, r: r * 0.55 },
    ],
  };
}

export function readInput(G, view) {
  const k = IN.keys, pr = IN.press, bp = IN.btnPress, p = G.p;
  const inp = {
    mx: (k.right ? 1 : 0) - (k.left ? 1 : 0), my: (k.down ? 1 : 0) - (k.up ? 1 : 0),
    dash: !!(pr.dash || bp.dash), use: !!(pr.use || bp.use), torch: !!(pr.torch || bp.torch), eat: !!(pr.eat || bp.eatUp), med: !!(pr.med || bp.med),
    reload: !!pr.reload, place: !!(pr.place || bp.place), cycle: !!pr.cycle, fire: IN.mouse || !!IN.btnHeld.fire,
    pause: !!(pr.pause || bp.pause || pr.blur), blur: !!pr.blur, swap: bp.swap ? 1 : 0, wsel: null, aim: p ? p.aim : 0, px: 0, py: 0,
  };
  if (IN.wheel) { inp.swap = IN.wheel > 0 ? 1 : -1; IN.wheel = 0; }
  for (let i = 1; i <= 6; i++) if (pr['w' + i]) inp.wsel = i;
  if (IN.touchMode) {
    if (Math.hypot(IN.joyX, IN.joyY) > 0.2) { inp.mx = IN.joyX; inp.my = IN.joyY; }
    let best = null, bd = 150;
    if (p) for (const z of G.zs) { if (z.dead) continue; const d = Math.hypot(z.x - p.x, z.y - p.y); if (d < bd) { bd = d; best = z; } }
    if (best) inp.aim = Math.atan2(best.y - p.y, best.x - p.x);
    else if (inp.mx || inp.my) inp.aim = Math.atan2(inp.my, inp.mx);
    if (p) { inp.px = p.x + Math.cos(inp.aim) * 18; inp.py = p.y + Math.sin(inp.aim) * 18; }
  } else if (p) {
    const wx = (IN.sx - view.ox) / view.s + G.cam.x, wy = (IN.sy - view.oy) / view.s + G.cam.y;
    inp.aim = Math.atan2(wy - (p.y - 3), wx - p.x); inp.px = wx; inp.py = wy;
  }
  IN.press = {}; IN.btnPress = {};
  return inp;
}
