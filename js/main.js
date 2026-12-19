// OUTLIVE 100 — 시작점과 게임 루프
import { G, update, switchWeapon } from './game.js';
import { WEAPON_ORDER } from './data.js';
import { render, resize, view } from './render.js';
import { initInput, readInput, bindView } from './input.js';
import { showTitle, showPause, showPerk, showClear, showDead, uiOpen, hide } from './ui.js';
import { initAudio } from './audio.js';

const canvas = document.getElementById('game');
resize(); addEventListener('resize', resize);
bindView(view);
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
      if (G.mode === 'play' && G.levelUps > 0 && !G.p.dead && G.hitstop <= 0) { G.levelUps--; showPerk(); }
    }
  } else if (G.mode === 'clear') {
    update(dt, inp);
    if (G.clearT > 0.8 && !uiOpen()) showClear();
  } else if (G.mode === 'pause' && inp.pause && !inp.blur) { hide(); G.mode = 'play';
  } else if (G.mode === 'dead' && !uiOpen()) showDead();
  canvas.classList.toggle('play', G.mode === 'play');
  render();
  requestAnimationFrame(loop);
}
showTitle();
requestAnimationFrame(loop);
