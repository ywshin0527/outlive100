// OUTLIVE 100 — 시작과 메인 루프
import { G, toast, dist } from './state.js';
import { initRender, render, HUD, drawFullMap, resetMini } from './render.js';
import { initInput, pollInput, wasPressed, anyKey, clearPressed, endFrame, inp } from './input.js';
import { initUI, show, close, panelOpen, currentPanel, openInteract, finishTutorial } from './ui.js';
import { update, rescue, useRadio, stopSleep, hasSave } from './systems.js';
import { useSelected, findInteract, startSearch, startRepair, startReload } from './player.js';
import { initAudio, setAmbient } from './audio.js';

const cv = document.getElementById('game');
initRender(cv);
const stack = [];
const handlers = {
  push(name, data) { if (name) stack.push([name, data]); },
  back() { const s = stack.pop(); if (s) show(s[0], s[1]); else if (G.mode === 'title' || !G.world) { G.mode = 'title'; show('title'); } else close(); },
  toTitle() { stack.length = 0; G.mode = 'title'; setAmbient(null); show('title'); },
  openMap() { G.mode = 'map'; },
};
initUI(handlers);
initInput(cv, onUiTap);
G.mode = 'title'; show('title');
addEventListener('pointerdown', () => initAudio(), { once: true });

function onUiTap(x, y) {
  if (G.mode === 'map') { G.mode = 'play'; return true; }
  if (G.mode !== 'play') return false;
  initAudio();
  if (G.player.sleeping) { stopSleep('잠에서 깼어요'); return true; }
  const r = HUD.skip; if (r && x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) { finishTutorial(); toast('튜토리얼을 건너뛰었어요. 설명은 메뉴의 [게임 설명]에서 볼 수 있어요', '#fff', 3); return true; }
  for (const s of HUD.slots) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) { G.player.sel = s.i; return true; }
  const m = HUD.minimap; if (m && x > m.x && x < m.x + m.w && y > m.y && y < m.y + m.h) { G.mode = 'map'; return true; }
  return false;
}

function doInteract() {
  const it = findInteract(); if (!it) return;
  if (it.kind === 'search') startSearch(it.o);
  else if (it.kind === 'barricade') startRepair(it.o);
  else { const r = openInteract(it); if (r === 'rescue') rescue(it.o); if (r === 'radio') useRadio(); }
}

function autoAim() {
  const p = G.player;
  let best = null, bd = 175;
  for (const z of G.zombies) { if (z.state === 'dead' || z.alpha < 0.4) continue; const d = dist(z, p); if (d < bd && G.world.los(p.x, p.y, z.x, z.y)) { bd = d; best = z; } }
  if (best) return { x: best.x, y: best.y };
  return { x: p.x + Math.cos(p.aim) * 60, y: p.y + Math.sin(p.aim) * 60 };
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  const i = pollInput();
  if (G.mode === 'play') {
    const p = G.player;
    if (p.sleeping) { if (anyKey()) { stopSleep('잠에서 깼어요'); clearPressed(); } }
    else {
      if (wasPressed('escape') || wasPressed('btn_pause') || wasPressed('p')) show('pause');
      else if (wasPressed('tab') || wasPressed('i') || wasPressed('btn_inv')) show('inv');
      else if (wasPressed('m') || wasPressed('btn_map')) G.mode = 'map';
      else if (wasPressed('j')) show('journal');
      if (wasPressed('f') || wasPressed('btn_light')) { p.light = !p.light; p.lightAuto = false; }
      for (let k = 1; k <= 6; k++) if (wasPressed(String(k))) p.sel = k - 1;
      if (wasPressed('e') || wasPressed('btn_interact')) doInteract();
      if (wasPressed('r') || wasPressed('btn_reload')) startReload();
      const tap = wasPressed('mouse0');
      if (G.mode === 'play' && (i.useHeld || tap)) { const tg = G.touch ? autoAim() : i.target; if (tg) useSelected(tg.x, tg.y); }
    }
    if (G.mode === 'play') update(dt, i);
    if (G.mode === 'dead' && currentPanel() !== 'dead') { show('dead'); }
    if (G.mode === 'ending' && currentPanel() !== 'ending') { show('ending'); }
  } else if (G.mode === 'panel') {
    if (wasPressed('escape') || wasPressed('tab') || (currentPanel() === 'inv' && wasPressed('i')) || (currentPanel() === 'journal' && wasPressed('j'))) { if (['inv', 'storage', 'craft', 'plan', 'comp', 'trader', 'sleep', 'journal', 'pause'].includes(currentPanel())) close(); else handlers.back(); }
  } else if (G.mode === 'map') {
    if (wasPressed('escape') || wasPressed('m') || wasPressed('btn_map')) G.mode = 'play';
  }
  render(t, i);
  if (G.mode === 'map') drawFullMap(cv.getContext('2d'), cv.width, cv.height);
  clearPressed(); endFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// 디버그/테스트용
window.__G = G;
