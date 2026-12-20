// OUTLIVE 100 — 입력 (1인칭: 마우스 잠금으로 둘러보기, 모바일은 오른쪽 화면 끌기)
export const IN = { keys: {}, press: {}, mouse: false, rmouse: false, lookX: 0, lookY: 0, wheel: 0, joyX: 0, joyY: 0, joyId: null, btnHeld: {}, btnPress: {}, touchMode: typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches, adsToggle: false };
export function isTouch() { return IN.touchMode; }

const KEYMAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyQ: 'nade', KeyG: 'nade', KeyR: 'reload', Escape: 'pause', KeyP: 'pause', KeyB: 'build', KeyE: 'bench', KeyN: 'night', KeyX: 'remove', KeyH: 'skill', KeyF: 'skill' };

// 감도 (일시정지 메뉴에서 바꾸기)
export let sens = +(localStorage.getItem('o100_sens') || 1);
export function setSens(v) { sens = Math.max(0.2, Math.min(3, Math.round(v * 10) / 10)); try { localStorage.setItem('o100_sens', sens); } catch (e) { } }

let cv = null;
export const locked = () => !!cv && document.pointerLockElement === cv;
export function lockPointer() {
  if (!cv || IN.touchMode || locked()) return;
  try { const r = cv.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(() => { try { cv.requestPointerLock()?.catch?.(() => { }); } catch (e) { } }); } catch (e) { try { cv.requestPointerLock(); } catch (e2) { } }
}
export function unlockPointer() { if (locked()) document.exitPointerLock(); }

let joyAnchor = null, lastTouch = -1e9;
const looks = new Map(); // 터치 id → 마지막 위치 (둘러보기)
export function initInput(canvas, onAny) {
  cv = canvas;
  addEventListener('keydown', e => {
    onAny?.(); if (KEYMAP[e.code] || /^Digit/.test(e.code)) IN.touchMode = false;
    if (/^Digit[1-8]$/.test(e.code) && !document.getElementById('ui')?.classList.contains('show')) IN.press['w' + e.code.slice(5)] = true;
    const k = KEYMAP[e.code]; if (!k) return;
    if (!IN.keys[k]) IN.press[k] = true;
    IN.keys[k] = true;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  // 터치·S펜이면 터치 모드, 진짜 마우스면 PC 모드 (태블릿에서 펜·마우스 흉내 이벤트로 PC 모드가 되던 문제)
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { if (performance.now() - lastTouch > 900) IN.touchMode = false; }
    else { IN.touchMode = true; lastTouch = performance.now(); }
  }, { capture: true, passive: true });
  addEventListener('touchstart', () => { IN.touchMode = true; lastTouch = performance.now(); }, { capture: true, passive: true });
  addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) IN.keys[k] = false; });
  addEventListener('blur', () => { IN.keys = {}; IN.mouse = false; IN.rmouse = false; IN.press.blur = true; });
  canvas.addEventListener('mousedown', e => {
    if (IN.touchMode || performance.now() - lastTouch < 900) return; // 터치가 흉내 낸 마우스는 무시
    onAny?.();
    if (!locked()) { IN.press.lockClick = true; return; } // 첫 클릭은 마우스 잠금만
    if (e.button === 0) { IN.mouse = true; IN.press.click = true; }
    if (e.button === 2) { IN.rmouse = true; IN.press.rclick = true; }
  });
  addEventListener('mouseup', e => { if (e.button === 0) IN.mouse = false; if (e.button === 2) IN.rmouse = false; });
  addEventListener('mousemove', e => { if (locked()) { IN.lookX += e.movementX || 0; IN.lookY += e.movementY || 0; } });
  document.addEventListener('pointerlockchange', () => { if (!locked()) { IN.mouse = false; IN.rmouse = false; IN.press.unlock = true; } });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (locked()) { IN.wheel += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
  const tmap = new Map();
  const handle = (e, type) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault(); onAny?.(); IN.touchMode = true; lastTouch = performance.now();
    if (type === 'start') try { canvas.setPointerCapture(e.pointerId); } catch {}
    const Lo = touchLayout();
    for (const t of [{ identifier: e.pointerId, clientX: e.clientX, clientY: e.clientY }]) {
      if (type !== 'start' && !tmap.has(t.identifier)) continue;
      const x = t.clientX, y = t.clientY;
      if (type === 'start') {
        const bt = Lo.btns.find(b => !b.hidden && Math.hypot(b.x - x, b.y - y) < b.r * 1.15);
        if (bt) {
          tmap.set(t.identifier, bt.id); IN.btnHeld[bt.id] = true; IN.btnPress[bt.id] = true;
          if (bt.id === 'fire') looks.set(t.identifier, { x, y }); // 쏘면서 끌면 둘러보기
          continue;
        }
        if (x < innerWidth * 0.42 && IN.joyId === null) { IN.joyId = t.identifier; joyAnchor = { x, y }; tmap.set(t.identifier, 'joy'); }
        else { tmap.set(t.identifier, 'look'); looks.set(t.identifier, { x, y }); }
      } else if (type === 'move') {
        const id = tmap.get(t.identifier);
        if (id === 'joy') { const r = Lo.joy.r; IN.joyX = Math.max(-1, Math.min(1, (x - joyAnchor.x) / r)); IN.joyY = Math.max(-1, Math.min(1, (y - joyAnchor.y) / r)); }
        const l = looks.get(t.identifier);
        if (l) { IN.lookX += x - l.x; IN.lookY += y - l.y; l.x = x; l.y = y; }
      } else {
        const id = tmap.get(t.identifier); tmap.delete(t.identifier); looks.delete(t.identifier);
        if (id === 'joy') { IN.joyId = null; IN.joyX = 0; IN.joyY = 0; joyAnchor = null; }
        else if (id && id !== 'look') IN.btnHeld[id] = false;
      }
    }
  };
  for (const [ev, ty] of [['pointerdown', 'start'], ['pointermove', 'move'], ['pointerup', 'end'], ['pointercancel', 'end']]) canvas.addEventListener(ev, e => handle(e, ty), { passive: false });
  canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
}

export function touchLayout() {
  const W = innerWidth, H = innerHeight, u = Math.min(W, H) / 400;
  const r = 30 * u, fx = W - 70 * u, fy = H - 82 * u;
  const medic = window.__G?.run?.job === 'medic';
  return {
    joy: { x: joyAnchor?.x ?? 96 * u, y: joyAnchor?.y ?? H - 96 * u, r: 54 * u },
    btns: [
      { id: 'fire', label: '쏘기', x: fx, y: fy, r: r * 1.45 },
      { id: 'ads', label: '조준', x: fx - 96 * u, y: fy + 18 * u, r: r * 0.95 },
      { id: 'dash', label: '구르기', x: fx - 160 * u, y: fy + 38 * u, r: r * 0.72 },
      { id: 'nade', label: '수류탄', x: fx - 74 * u, y: fy - 78 * u, r: r * 0.72 },
      { id: 'swap', label: '무기', x: fx + 6 * u, y: fy - 100 * u, r: r * 0.72 },
      { id: 'skill', label: '치료', x: fx - 160 * u, y: fy - 36 * u, r: r * 0.8, hidden: !medic },
      { id: 'pause', label: 'II', x: W - 30 * u, y: 28 * u, r: r * 0.55 },
    ],
  };
}

export function readInput() {
  const k = IN.keys, pr = IN.press, bp = IN.btnPress;
  if (bp.ads) IN.adsToggle = !IN.adsToggle;
  const lockedNow = locked(), touch = IN.touchMode;
  const inp = {
    mx: (k.right ? 1 : 0) - (k.left ? 1 : 0), my: (k.down ? 1 : 0) - (k.up ? 1 : 0),
    dash: !!(pr.dash || bp.dash), nade: !!(pr.nade || bp.nade), reload: !!pr.reload, skill: !!(pr.skill || bp.skill),
    fire: touch ? !!IN.btnHeld.fire : lockedNow && IN.mouse, ads: touch ? IN.adsToggle : lockedNow && IN.rmouse,
    pause: !!(pr.pause || bp.pause || pr.blur), blur: !!pr.blur, unlock: !!pr.unlock, lockClick: !!pr.lockClick, swap: bp.swap ? 1 : 0, wsel: null,
    build: !!pr.build, bench: !!pr.bench, night: !!pr.night, remove: !!pr.remove, click: !!pr.click, rclick: !!pr.rclick, hold: lockedNow && IN.mouse,
    lookX: 0, lookY: 0, assist: touch,
  };
  // 둘러보기: 픽셀 → 라디안
  const base = (touch ? 0.005 : 0.0022) * sens;
  inp.lookX = IN.lookX * base; inp.lookY = IN.lookY * base; IN.lookX = 0; IN.lookY = 0;
  if (IN.wheel) { inp.swap = IN.wheel > 0 ? 1 : -1; IN.wheel = 0; }
  for (let i = 1; i <= 8; i++) if (pr['w' + i]) inp.wsel = i;
  if (touch && Math.hypot(IN.joyX, IN.joyY) > 0.2) { inp.mx = IN.joyX; inp.my = IN.joyY; }
  IN.press = {}; IN.btnPress = {};
  return inp;
}
