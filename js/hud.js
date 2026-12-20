// OUTLIVE 100 — 화면 위 정보 (2D 캔버스를 3D 화면 위에 겹쳐 그림)
import { TILE, MAP, MATS, STRUCTS, ROLES, MAX_SURVIVORS } from './data.js';
import { G, GEN, stat, genLightR, magSize, xpNeed, curW, slotList, allyMax } from './game.js';
import { toScreen, view, palOf } from './render3d.js';
import { touchLayout, isTouch, IN } from './input.js';

const cv = document.getElementById('hud');
const ctx = cv.getContext('2d');
let dpr = 1;
export function resizeHud() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
}

function txt(t, x, y, size, col = '#fff', align = 'left', bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","WenQuanYi Zen Hei",sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 5); ctx.strokeStyle = 'rgba(8,8,14,0.85)'; ctx.strokeText(t, x, y);
  ctx.fillStyle = col; ctx.fillText(t, x, y);
}
function bar(x, y, w, h, k, col, label) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4); ctx.fillStyle = '#2a2a34'; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, k)), h); if (label) txt(label, x + 5, y + h / 2 + 1, Math.max(10, h * 0.85), '#fff', 'left'); }
function arrow(px, py, label, color, u) {
  const W = view.W, H = view.H, [sx, sy] = toScreen(px, py, 0.5);
  const m = 40 * u;
  if (sx > m && sx < W - m && sy > m * 2 && sy < H - m) return;
  const cx = W / 2, cy = H / 2, a = Math.atan2(sy - cy, sx - cx), rr = Math.min(W, H) * 0.42;
  const ax = cx + Math.cos(a) * rr * (W > H ? W / H * 0.8 : 1), ay = cy + Math.sin(a) * rr;
  const x = Math.max(m, Math.min(W - m, ax)), y = Math.max(m * 2, Math.min(H - m, ay));
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(14 * u, 0); ctx.lineTo(-8 * u, -9 * u); ctx.lineTo(-8 * u, 9 * u); ctx.fill(); ctx.restore();
  txt(label, x, y + 18 * u, 11 * u, color, 'center');
}

export function drawHud() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.W, view.H);
  if (G.mode === 'title' || !G.p || !G.world || G.noHud) return;
  const W = view.W, H = view.H, u = Math.max(0.7, Math.min(1.25, Math.min(W, H) / 640)), pad = 12 * u;
  const run = G.run, st = stat(), p = G.p, touch = isTouch(), day = G.phase === 'day';
  // 떠오르는 숫자
  for (const n of G.nums) { const [x, y] = toScreen(n.x, n.y + 6, 1.4 + (0.9 - n.t) * 0.8); ctx.globalAlpha = Math.min(1, n.t * 3); txt(n.text, x, y, (n.big ? 17 : 12) * u, n.col, 'center'); ctx.globalAlpha = 1; }
  // 생존자 이름·체력
  for (const a of G.allies.concat(G.rescue)) {
    const [x, y] = toScreen(a.x, a.y, 1.55);
    if (day || a.hp < allyMax()) txt(`${a.s.name} · ${ROLES[a.s.role].ko}`, x, y - 8 * u, 10 * u, ROLES[a.s.role].col === '#f2f2f2' ? '#e8e8e8' : ROLES[a.s.role].col, 'center');
    if (a.hp < allyMax()) bar(x - 16 * u, y, 32 * u, 4 * u, a.hp / allyMax(), '#7fe07a');
    if (a.state === 'wait') txt('구해 주세요!', x, y - 22 * u, 12 * u, '#ffd84a', 'center');
  }
  // 설치물 체력
  for (const s of run.structs) {
    const mx = STRUCTS[s.type].hp; if (s.hp >= mx || s.type === 'mine') continue;
    const [x, y] = toScreen(s.tx * TILE + 8, s.ty * TILE + 8, 1.3);
    bar(x - 14 * u, y, 28 * u, 4 * u, s.hp / mx, s.hp / mx < 0.35 ? '#ff6a4a' : '#e8c060');
  }
  // 왼쪽 위: 날짜·체력·경험치·재료
  if (day) {
    txt(`${run.night}번째 날 · 낮`, pad, pad + 8 * u, 20 * u, '#ffe9a0');
    txt('준비가 끝나면 밤 시작', pad + 150 * u, pad + 9 * u, 12 * u, '#c8c4b8');
  } else {
    const left = Math.max(0, Math.ceil(G.len - G.phaseT));
    txt(`${run.night}번째 밤`, pad, pad + 8 * u, 20 * u, G.red ? '#ff7a6a' : '#9fb7ff');
    txt(G.bossE ? '보스를 쓰러뜨려라!' : `해 뜨기까지 ${left}초`, pad + 118 * u, pad + 9 * u, 12 * u, '#c8c4b8');
  }
  bar(pad, pad + 24 * u, 180 * u, 12 * u, p.hp / st.hpMax, p.hp / st.hpMax < 0.3 ? '#ff5a4a' : '#e0503f', `체력 ${Math.ceil(p.hp)} / ${st.hpMax}`);
  bar(pad, pad + 42 * u, 180 * u, 7 * u, run.xp / xpNeed(), '#6ac0ff', '');
  txt(`Lv ${run.lvl}`, pad + 188 * u, pad + 45 * u, 12 * u, '#9fd8ff');
  Object.entries(MATS).forEach(([k, m], i) => txt(`■${run.mats[k]}`, pad + i * 54 * u, pad + 64 * u, 13 * u, m.col));
  txt(`수류탄 ${G.nades}`, pad + 218 * u, pad + 64 * u, 12 * u, '#d8e0c0');
  txt(`생존자 ${run.survivors.length}/${MAX_SURVIVORS}`, pad, pad + 84 * u, 12 * u, '#bfe8a0');
  // 가운데 위
  const fw = Math.min(260 * u, W * 0.34), fx = W / 2 - fw / 2;
  if (!day) {
    bar(fx, pad + 2 * u, fw, 10 * u, Math.min(1, G.phaseT / G.len), '#9fb7ff', '');
    bar(fx, pad + 17 * u, fw, 11 * u, G.genHp / st.genMax, G.genHp > 0 ? '#ffd84a' : '#555', G.genHp > 0 ? `탐조등 ${Math.ceil(G.genHp)}` : '탐조등 꺼짐!');
    if (G.bossE && !G.bossE.dead) { txt(G.bossE.name, W / 2, pad + 44 * u, 16 * u, '#ff9a8a', 'center'); bar(fx - 40 * u, pad + 56 * u, fw + 80 * u, 8 * u, G.bossE.hp / G.bossE.maxHp, '#c8303a', ''); }
  } else if (G.rescue.length && !G.build) {
    const f = G.rescue.filter(r => r.state === 'follow').length;
    txt(f ? '생존자를 탐조등까지 데려가요!' : `구해야 할 생존자 ${G.rescue.length}명 — 노란 빛기둥을 찾아가요`, W / 2, pad + 10 * u, 14 * u, '#ffd84a', 'center');
  }
  // 오른쪽 위: 지도
  const mm = Math.round(110 * u), mx = W - pad - mm - (touch ? 46 * u : 0), my = pad;
  drawMinimap(mx, my, mm);
  // 오른쪽 아래: 무기
  const w = curW(), wy = H - pad - (touch ? 190 * u : 8 * u), mag = G.mag[run.wpn] ?? magSize(run.wpn);
  if (!touch) {
    txt(w.ko, W - pad, wy - 34 * u, 15 * u, w.legend ? '#ffd84a' : '#f2efe6', 'right');
    txt(w.melee ? '근접 무기' : (p.reload > 0 ? '재장전…' : `${mag} / ${magSize(run.wpn)}`), W - pad, wy - 12 * u, (w.melee ? 14 : 22) * u, p.reload > 0 ? '#ffd84a' : !w.melee && mag / magSize(run.wpn) < 0.25 ? '#ff7a6a' : '#fff', 'right');
    const own = slotList();
    own.forEach((id, i) => txt(`${id === 'm' ? 4 : id + 1}`, W - pad - (own.length - 1 - i) * 16 * u, wy - 54 * u, 12 * u, id === run.wpn ? '#ffd84a' : '#667', 'right'));
  } else if (!G.build) txt(`${w.ko} ${w.melee ? '' : (p.reload > 0 ? '재장전…' : mag + '/' + magSize(run.wpn))}`, W / 2, H - 14 * u, 14 * u, '#fff', 'center');
  // 화살표: 탐조등, 생존자
  if (Math.hypot(GEN.x - p.x, GEN.y - p.y) > 260) arrow(GEN.x, GEN.y, '탐조등', '#ffd84a', u);
  if (day) for (const r of G.rescue) if (r.state === 'wait') arrow(r.x, r.y, `생존자 ${Math.round(Math.hypot(r.x - p.x, r.y - p.y) / TILE)}m`, '#9fe07a', u);
  // 건설 정보
  if (G.build && G.build.tx !== undefined) {
    const b = G.build, [x, y] = toScreen(b.tx * TILE + 8, b.ty * TILE + 8, b.remove ? 1.4 : 1.6);
    if (b.err) txt(b.err, x, y - 10 * u, 13 * u, '#ff9a8a', 'center');
    else if (b.remove) txt('철거 (재료 일부 돌려받기)', x, y - 10 * u, 12 * u, '#ffb08a', 'center');
  }
  // 콤보·배너
  if (G.combo >= 3) txt(`${G.combo} 연속 처치!`, W / 2, pad + 78 * u, 16 * u * (1 + (G.comboPop || 0) * 0.4), G.combo >= 15 ? '#ff7a6a' : '#ffd84a', 'center');
  if (G.shadowWarn > 0) txt('그림자가 다가온다… 조준해서 손전등을 비춰 쫓아내요!', W / 2, pad + 96 * u, 14 * u, '#c8b8ff', 'center');
  if (G.banner) { const bn = G.banner; ctx.globalAlpha = Math.min(1, bn.t * 2); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, H / 2 - 74 * u, W, bn.small ? 84 * u : 58 * u); txt(bn.big, W / 2, H / 2 - 46 * u, 30 * u, '#f2efe6', 'center'); if (bn.small) txt(bn.small, W / 2, H / 2 - 8 * u, 15 * u, '#ffd84a', 'center'); ctx.globalAlpha = 1; }
  if (p.hp / st.hpMax < 0.3 && !p.dead) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7); g.addColorStop(0, 'rgba(200,0,0,0)'); g.addColorStop(1, `rgba(200,0,0,${0.22 + 0.1 * Math.sin(G.t * 6)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (p.hurtT > 0) { ctx.fillStyle = `rgba(200,20,20,${p.hurtT * 0.8})`; ctx.fillRect(0, 0, W, H); }
  if (!touch && !p.dead && G.mode === 'play') {
    const x = IN.sx, y = IN.sy;
    ctx.strokeStyle = G.build ? '#ffd84a' : '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7);
    ctx.moveTo(x - 11, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 11, y); ctx.moveTo(x, y - 11); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 11); ctx.stroke();
  }
  if (touch && G.mode === 'play') drawTouch();
}

let mini = null;
function drawMinimap(x, y, size) {
  const w = G.world;
  if (!mini || mini.seed !== w.seed) {
    mini = { seed: w.seed, c: document.createElement('canvas') }; mini.c.width = MAP; mini.c.height = MAP;
    const m = mini.c.getContext('2d');
    for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) { const t = w.get(i, j); m.fillStyle = ['#3f6a32', '#3a3c42', '#6a6c66', '#a8a498', '#8a6a5a', '#4a4c52', '#2a2a30', '#6a5a40', '#6a3a5a'][t]; m.fillRect(i, j, 1, 1); }
    mini.fog = document.createElement('canvas'); mini.fog.width = MAP; mini.fog.height = MAP;
  }
  const f = mini.fog.getContext('2d'), img = f.getImageData(0, 0, MAP, MAP);
  for (let k = 0; k < MAP * MAP; k++) { img.data[k * 4 + 3] = G.explored[k] ? 0 : 255; img.data[k * 4] = 10; img.data[k * 4 + 1] = 10; img.data[k * 4 + 2] = 16; }
  f.putImageData(img, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 3, y - 3, size + 6, size + 6);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(mini.c, x, y, size, size); ctx.drawImage(mini.fog, x, y, size, size);
  const k = size / (MAP * TILE);
  const r = genLightR(); ctx.strokeStyle = 'rgba(255,216,74,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + GEN.x * k, y + GEN.y * k, Math.max(3, r * k), 0, 7); ctx.stroke();
  ctx.fillStyle = '#c8a070'; for (const s of G.run.structs) ctx.fillRect(x + (s.tx * TILE + 8) * k - 1, y + (s.ty * TILE + 8) * k - 1, 2, 2);
  ctx.fillStyle = '#9fe07a'; for (const a of G.allies) ctx.fillRect(x + a.x * k - 1.5, y + a.y * k - 1.5, 3, 3);
  for (const r2 of G.rescue) { ctx.fillStyle = G.t % 0.8 < 0.5 ? '#ffd84a' : '#9fe07a'; ctx.fillRect(x + r2.x * k - 2.5, y + r2.y * k - 2.5, 5, 5); }
  if (G.bossE) { ctx.fillStyle = '#ff4a3a'; ctx.fillRect(x + G.bossE.x * k - 2, y + G.bossE.y * k - 2, 4, 4); }
  ctx.fillStyle = '#7fe0ff'; ctx.beginPath(); ctx.arc(x + G.p.x * k, y + G.p.y * k, 2.5, 0, 7); ctx.fill();
}

function drawTouch() {
  const Lo = touchLayout(), j = Lo.joy;
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(j.x, j.y, j.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalAlpha = 0.75; ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(j.x + IN.joyX * j.r * 0.6, j.y + IN.joyY * j.r * 0.6, j.r * 0.4, 0, 7); ctx.fill();
  for (const bt of Lo.btns) {
    ctx.globalAlpha = IN.btnHeld[bt.id] ? 0.75 : 0.42;
    ctx.fillStyle = bt.id === 'fire' ? '#a02a2a' : bt.id === 'nade' ? '#5a4a10' : '#000'; ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.globalAlpha = 1; txt(bt.label, bt.x, bt.y, Math.max(11, bt.r * 0.42), '#fff', 'center');
  }
  ctx.globalAlpha = 1;
}

// 도감용 블록 캐릭터 그림 (3D 모습과 같은 색)
const icons = {};
export function charIcon(type) {
  if (icons[type]) return icons[type];
  const p = palOf(type), c = document.createElement('canvas'); c.width = 40; c.height = 48;
  const g = c.getContext('2d'), wd = p.wide || 1;
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(20 + x * wd - w * wd / 2), y, Math.round(w * wd), h); };
  R(-4, 34, 6, 13, p.pants); R(4, 34, 6, 13, p.pants);
  R(0, 20, 16, 15, p.shirt); R(-11, 21, 5, 13, p.skin); R(11, 21, 5, 13, p.skin);
  g.fillStyle = p.skin; g.fillRect(13, 6, 14, 14); g.fillStyle = p.hair; g.fillRect(12, 3, 16, 5);
  g.fillStyle = p.eye || '#e8f0a0'; g.fillRect(15, 11, 3, 2); g.fillRect(22, 11, 3, 2);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(16, 16, 8, 2);
  return (icons[type] = c.toDataURL());
}
