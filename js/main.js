// OUTLIVE 100 — 시작점과 게임 루프 (1인칭 3D)
import { G, update, switchWeapon, selectSlot, applyLook, viewFov } from './game.js';
import { World } from './world.js';
import { initRender, render, resize, view } from './render3d.js';
import { drawHud, resizeHud } from './hud.js';
import { initInput, readInput, isTouch, lockPointer, unlockPointer, locked } from './input.js';
import { showTitle, showPause, showPerk, showDawn, showDead, showEnding, showWorkshop, askNight, syncDock, uiOpen, hide } from './ui.js';
import { toggleBuild, updateBuild } from './build.js';
import { initAudio } from './audio.js';

const canvas = document.getElementById('game');
window.__G = G; window.__touch = isTouch;

async function boot() {
  try { await initRender(canvas); }
  catch (e) {
    console.error(e);
    document.getElementById('ui').className = 'show';
    document.getElementById('ui').innerHTML = '<div class="box center"><h2>3D 화면을 켤 수 없어요</h2><p class="hint">이 브라우저는 WebGPU와 WebGL2를 모두 지원하지 않아요.<br>최신 Chrome, Edge, Safari, Firefox에서 열어 주세요.</p></div>';
    return;
  }
  const fit = () => { resize(); resizeHud(); };
  fit(); addEventListener('resize', fit);
  initInput(canvas, () => initAudio());
  // 타이틀 뒤 배경으로 쓸 도시
  G.world = new World(20261220); G.world.paint(); G.worldVer = 1; G.structVer = 0;
  showTitle();
  requestAnimationFrame(loop);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  G.t += dt;
  const inp = readInput();
  if (G.mode === 'play') {
    // PC: 화면을 누르면 마우스를 잠가서 조준 시작. 잠금이 풀리면(Esc) 일시정지
    if (inp.lockClick && !isTouch()) lockPointer();
    if (inp.unlock && !isTouch() && !G.p?.dead) inp.pause = true;
    if (inp.pause) { if (G.build) toggleBuild(false); else showPause(); }
    else {
      if (G.phase === 'day') {
        if (inp.build) toggleBuild();
        if (inp.bench) showWorkshop();
        if (inp.night) askNight();
      }
      if (G.build) { updateBuild(inp); inp.wsel = null; inp.nade = false; inp.ads = false; }
      if (G.mode === 'play') {
        const z = viewFov() / 75; inp.lookX *= z; inp.lookY *= z; // 확대하면 천천히
        applyLook(inp);
        if (inp.swap) switchWeapon(inp.swap);
        if (inp.wsel) selectSlot(inp.wsel);
        update(dt, inp);
        if (G.mode === 'play' && G.levelUps > 0 && G.p && !G.p.dead) { G.levelUps--; showPerk(); }
      }
    }
  }
  else if (G.mode === 'pause' && inp.pause && !inp.blur && !inp.unlock) { hide(); G.mode = 'play'; lockPointer(); }
  else if (G.mode === 'dawn' && !uiOpen()) showDawn();
  else if (G.mode === 'dead' && !uiOpen()) showDead();
  else if (G.mode === 'ending' && !uiOpen()) showEnding();
  if (G.mode !== 'play' && locked()) unlockPointer();
  canvas.classList.toggle('play', G.mode === 'play');
  syncDock();
  try { render(); } catch (e) { if (!loop.err) { loop.err = 1; console.error(e); } }
  drawHud();
  requestAnimationFrame(loop);
}
boot();
