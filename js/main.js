// OUTLIVE 100 — 시작점과 게임 루프
import { G, update, switchWeapon } from './game.js';
import { WEAPON_ORDER } from './data.js';
import { render, resize, view } from './render.js';
import { initInput, readInput } from './input.js';
import { showTitle, showPause, showPanel, closePanel, showDawn, showDead, showEnding, uiOpen, hide } from './ui.js';
import { initAudio } from './audio.js';

const canvas = document.getElementById('game');
resize(); addEventListener('resize', resize);
initInput(canvas, () => initAudio());
window.__G = G;

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  G.t += dt;
  const inp = readInput(G, view);
  if (G.mode === 'play') {
    if (inp.pause) showPause();
    else {
      if (inp.swap) switchWeapon(inp.swap);
      if (inp.wsel) switchWeapon(WEAPON_ORDER[inp.wsel - 1]);
      update(dt, inp);
      if (G.mode === 'panel') showPanel();
    }
  } else if (G.mode === 'panel' && inp.pause && !inp.blur) closePanel();
  else if (G.mode === 'pause' && inp.pause && !inp.blur) { hide(); G.mode = 'play'; }
  else if (G.mode === 'dawn' && !uiOpen()) showDawn();
  else if (G.mode === 'dead' && !uiOpen()) showDead();
  else if (G.mode === 'ending' && !uiOpen()) showEnding();
  canvas.classList.toggle('play', G.mode === 'play');
  render();
  requestAnimationFrame(loop);
}
showTitle();
requestAnimationFrame(loop);
