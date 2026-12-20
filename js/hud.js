// OUTLIVE 100 — 화면 위 정보 (1인칭: 조준점·나침반·맞힘 표시 등, 2D 캔버스를 3D 위에 겹쳐 그림)
import { TILE, MAP, MATS, STRUCTS, ROLES, MAX_SURVIVORS, JOBS } from './data.js';
import { G, GEN, stat, genLightR, magSize, xpNeed, curW, slotList, allyMax, structMax, job, viewFov } from './game.js';
import { toScreen, view, palOf } from './render3d.js';
import { touchLayout, isTouch, IN, locked } from './input.js';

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
// 나침반: 위쪽 가운데 띠. 탐조등·생존자·보스 방향 표시
function compass(cx, y, w, u) {
  const p = G.p, half = w / 2, span = 1.6; // 띠 양 끝 = ±1.6 라디안
  ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(cx - half, y, w, 20 * u);
  const ang = a => { let d = a - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return d; };
  for (const [a, t] of [[0, '동'], [Math.PI / 2, '남'], [Math.PI, '서'], [-Math.PI / 2, '북']]) { const d = ang(a); if (Math.abs(d) < span) txt(t, cx + d / span * half, y + 10 * u, 12 * u, t === '북' ? '#ff9a8a' : '#cfd3e0', 'center'); }
  for (let k = 0; k < 24; k++) { const d = ang(k / 24 * Math.PI * 2); if (Math.abs(d) < span && k % 6) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(cx + d / span * half - 0.5, y + 14 * u, 1, 5 * u); } }
  const mark = (x, yy, label, colr) => {
    const d = ang(Math.atan2(yy - p.y, x - p.x)), mx = cx + Math.max(-1, Math.min(1, d / span)) * half;
    ctx.fillStyle = colr; ctx.beginPath(); ctx.moveTo(mx, y + 20 * u); ctx.lineTo(mx - 6 * u, y + 28 * u); ctx.lineTo(mx + 6 * u, y + 28 * u); ctx.fill();
    txt(`${label} ${Math.round(Math.hypot(x - p.x, yy - p.y) / TILE)}m`, mx, y + 36 * u, 10 * u, colr, 'center');
  };
  if (Math.hypot(GEN.x - p.x, GEN.y - p.y) > 90) mark(GEN.x, GEN.y, '탐조등', '#ffd84a');
  for (const r of G.rescue) mark(r.x, r.y, r.state === 'wait' ? '생존자' : '동료', '#9fe07a');
  if (G.bossE && !G.bossE.dead) mark(G.bossE.x, G.bossE.y, '보스', '#ff6a5a');
}
function crosshair(W, H, u, w) {
  const p = G.p, cx = W / 2, cy = H / 2;
  if (G.build) { ctx.fillStyle = '#ffd84a'; ctx.fillRect(cx - 2, cy - 2, 4, 4); return; }
  if (w.zoom && p.adsK > 0.82) return scope(W, H);
  const fovK = 75 / viewFov(), sp = w.melee ? 0.02 : w.spread * (1 - p.adsK * (1 - w.adsSpread)) * (Math.hypot(p.vx, p.vy) > 25 ? 1.35 : 1);
  const gap = Math.max(3, sp * H / (2 * Math.tan(viewFov() * Math.PI / 360)) ) * 1 + 3 + (p.kickT > 0 ? p.kickT * 40 : 0), L = 7 * u;
  void fovK;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4;
  const lines = () => { ctx.beginPath(); ctx.moveTo(cx - gap - L, cy); ctx.lineTo(cx - gap, cy); ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + L, cy); ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + L); if (!w.pellets) { ctx.moveTo(cx, cy - gap - L); ctx.lineTo(cx, cy - gap); } ctx.stroke(); };
  ctx.globalAlpha = 1 - p.adsK * 0.5; lines(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; lines(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff'; ctx.fillRect(cx - 1, cy - 1, 2, 2);
  if (w.pellets) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, gap + L * 0.5, 0, 7); ctx.stroke(); }
}
function scope(W, H) {
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.46;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.moveTo(cx + R, cy); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.closePath(); ctx.fill('evenodd'); // 검은 대각선 띠 버그 수정
  const g = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
  ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx - R * 0.35, cy); ctx.moveTo(cx + R * 0.35, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy + R * 0.35); ctx.lineTo(cx, cy + R); ctx.stroke();
  ctx.fillStyle = '#0a0a0a'; for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.arc(cx + k * R * 0.07, cy, 2.2, 0, 7); ctx.arc(cx - k * R * 0.07, cy, 2.2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(cx, cy + k * R * 0.07, 2.2, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ff3a2a'; ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, 7); ctx.fill();
}

export function drawHud() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.W, view.H);
  if (G.mode === 'title' || !G.p || !G.world || G.noHud) return;
  const W = view.W, H = view.H, u = Math.max(0.7, Math.min(1.25, Math.min(W, H) / 640)), pad = 12 * u;
  const run = G.run, st = stat(), p = G.p, touch = isTouch(), day = G.phase === 'day';
  // 떠오르는 숫자
  for (const n of G.nums) { const [x, y, vis] = toScreen(n.x, n.y, (n.h || 28) / 16 + (0.9 - n.t) * 0.6); if (!vis) continue; ctx.globalAlpha = Math.min(1, n.t * 3); txt(n.text, x, y, (n.big ? 17 : 12) * u, n.col, 'center'); ctx.globalAlpha = 1; }
  // 생존자 이름·체력
  for (const a of G.allies.concat(G.rescue)) {
    const [x, y, vis] = toScreen(a.x, a.y, 2.1); if (!vis || Math.hypot(a.x - p.x, a.y - p.y) > 420) continue;
    if (day || a.hp < allyMax()) txt(`${a.s.name} · ${ROLES[a.s.role].ko}`, x, y - 8 * u, 10 * u, ROLES[a.s.role].col === '#f2f2f2' ? '#e8e8e8' : ROLES[a.s.role].col, 'center');
    if (a.hp < allyMax()) bar(x - 16 * u, y, 32 * u, 4 * u, a.hp / allyMax(), '#7fe07a');
    if (a.state === 'wait') txt('구해 주세요!', x, y - 22 * u, 12 * u, '#ffd84a', 'center');
  }
  // 설치물 체력
  for (const s of run.structs) {
    const mx = structMax(s); if (s.hp >= mx || s.type === 'mine') continue;
    const [x, y, vis] = toScreen(s.tx * TILE + 8, s.ty * TILE + 8, 1.3); if (!vis || Math.hypot(s.tx * TILE + 8 - p.x, s.ty * TILE + 8 - p.y) > 300) continue;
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
  txt(`생존자 ${run.survivors.length}/${MAX_SURVIVORS} · 직업: ${JOBS[job()].ko}`, pad, pad + 84 * u, 12 * u, '#bfe8a0');
  // 가운데 위
  const fw = Math.min(260 * u, W * 0.34), fx = W / 2 - fw / 2;
  const scoped = curW().zoom && p.adsK > 0.82;
  if (!scoped) compass(W / 2, pad, Math.min(340 * u, W * 0.4), u);
  const ty0 = pad + 46 * u;
  if (!day) {
    bar(fx, ty0, fw, 8 * u, Math.min(1, G.phaseT / G.len), '#9fb7ff', '');
    bar(fx, ty0 + 13 * u, fw, 11 * u, G.genHp / st.genMax, G.genHp > 0 ? '#ffd84a' : '#555', G.genHp > 0 ? `탐조등 ${Math.ceil(G.genHp)}` : '탐조등 꺼짐!');
    if (G.bossE && !G.bossE.dead) { txt(G.bossE.name, W / 2, ty0 + 40 * u, 16 * u, '#ff9a8a', 'center'); bar(fx - 40 * u, ty0 + 52 * u, fw + 80 * u, 8 * u, G.bossE.hp / G.bossE.maxHp, '#c8303a', ''); }
  } else if (G.rescue.length && !G.build) {
    const f = G.rescue.filter(r => r.state === 'follow').length;
    txt(f ? '생존자를 탐조등까지 데려가요!' : `구해야 할 생존자 ${G.rescue.length}명 — 나침반의 초록 표시를 따라가요`, W / 2, ty0 + 6 * u, 13 * u, '#ffd84a', 'center');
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
    if (job() === 'medic') txt(p.skillCd > 0 ? `H 치료 ${Math.ceil(p.skillCd)}초` : 'H 치료 준비됨', W - pad, wy - 74 * u, 13 * u, p.skillCd > 0 ? '#889' : '#7fe07a', 'right');
  } else if (!G.build) txt(`${w.ko} ${w.melee ? '' : (p.reload > 0 ? '재장전…' : mag + '/' + magSize(run.wpn))}`, W - pad - 46 * u, pad + mm + 16 * u, 14 * u, p.reload > 0 ? '#ffd84a' : '#fff', 'right');
  // 건설 정보
  if (G.build && G.build.tx !== undefined) {
    const b = G.build, [x, y, vis] = toScreen(b.tx * TILE + 8, b.ty * TILE + 8, b.remove ? 1.4 : 1.6);
    if (!vis) { /* 안 보이는 곳 */ }
    else if (b.err) txt(b.err, x, y - 10 * u, 13 * u, '#ff9a8a', 'center');
    else if (b.remove) txt('철거 (재료 일부 돌려받기)', x, y - 10 * u, 12 * u, '#ffb08a', 'center');
  }
  // 콤보·배너
  if (G.combo >= 3) txt(`${G.combo} 연속 처치!`, W / 2, pad + 78 * u, 16 * u * (1 + (G.comboPop || 0) * 0.4), G.combo >= 15 ? '#ff7a6a' : '#ffd84a', 'center');
  if (G.shadowWarn > 0) txt('그림자가 다가온다… 조준해서 손전등을 비춰 쫓아내요!', W / 2, pad + 96 * u, 14 * u, '#c8b8ff', 'center');
  if (G.banner) { const bn = G.banner; ctx.globalAlpha = Math.min(1, bn.t * 2); ctx.fillStyle = 'rgba(0,0,0,0.45)'; const by = H * 0.3; ctx.fillRect(0, by - 34 * u, W, bn.small ? 84 * u : 58 * u); txt(bn.big, W / 2, by - 6 * u, 30 * u, '#f2efe6', 'center'); if (bn.small) txt(bn.small, W / 2, by + 32 * u, 15 * u, '#ffd84a', 'center'); ctx.globalAlpha = 1; }
  if (p.hp / st.hpMax < 0.3 && !p.dead) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7); g.addColorStop(0, 'rgba(200,0,0,0)'); g.addColorStop(1, `rgba(200,0,0,${0.22 + 0.1 * Math.sin(G.t * 6)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (p.hurtT > 0) { ctx.fillStyle = `rgba(200,20,20,${p.hurtT * 0.8})`; ctx.fillRect(0, 0, W, H); }
  if (!p.dead) {
    crosshair(W, H, u, w);
    // 맞힘 표시 (머리: 빨강, 처치: 크게)
    if (G.hitT > 0) {
      const k = (G.hitKill > 0 ? 1.5 : 1) * u, a = 5 * k, b2 = 11 * k, cx = W / 2, cy = H / 2;
      ctx.strokeStyle = G.hitHead ? '#ff4a3a' : '#fff'; ctx.lineWidth = 2.5; ctx.globalAlpha = Math.min(1, G.hitT * 8);
      ctx.beginPath(); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(cx + sx * a, cy + sy * a); ctx.lineTo(cx + sx * b2, cy + sy * b2); } ctx.stroke(); ctx.globalAlpha = 1;
    }
    // 맞은 방향
    for (const hd of G.hurtDirs || []) {
      let d = hd.a - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const R = Math.min(W, H) * 0.22, a = d - Math.PI / 2;
      ctx.strokeStyle = `rgba(255,40,30,${Math.min(0.85, hd.t)})`; ctx.lineWidth = 7 * u; ctx.beginPath(); ctx.arc(W / 2, H / 2, R, a - 0.3, a + 0.3); ctx.stroke();
    }
    if (G.healT > 0) { ctx.fillStyle = `rgba(80,220,100,${G.healT * 0.35})`; ctx.fillRect(0, 0, W, H); }
  }
  (G.toasts || []).forEach((t, i) => { ctx.globalAlpha = Math.min(1, t.t * 2); txt(t.text, W / 2, H * 0.62 + i * 20 * u, 15 * u, t.col, 'center'); ctx.globalAlpha = 1; });
  if (!touch && !locked() && G.mode === 'play' && !p.dead) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(W / 2 - 170 * u, H / 2 + 26 * u, 340 * u, 34 * u); txt('화면을 클릭하면 조준 시작 (마우스로 둘러보기)', W / 2, H / 2 + 43 * u, 15 * u, '#ffd84a', 'center'); }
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
  { const px = x + G.p.x * k, py = y + G.p.y * k, a = G.p.yaw; ctx.fillStyle = '#7fe0ff'; ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * 5, py + Math.sin(a) * 5); ctx.lineTo(px + Math.cos(a + 2.5) * 4, py + Math.sin(a + 2.5) * 4); ctx.lineTo(px + Math.cos(a - 2.5) * 4, py + Math.sin(a - 2.5) * 4); ctx.fill(); }
  ctx.fillStyle = '#e0a070'; for (const z of G.zs) if (z.animal && Math.hypot(z.x - G.p.x, z.y - G.p.y) < 260) ctx.fillRect(x + z.x * k - 1, y + z.y * k - 1, 2, 2);
}

function drawTouch() {
  const Lo = touchLayout(), j = Lo.joy;
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(j.x, j.y, j.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalAlpha = 0.75; ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(j.x + IN.joyX * j.r * 0.6, j.y + IN.joyY * j.r * 0.6, j.r * 0.4, 0, 7); ctx.fill();
  for (const bt of Lo.btns) {
    if (bt.hidden) continue;
    ctx.globalAlpha = IN.btnHeld[bt.id] || (bt.id === 'ads' && IN.adsToggle) ? 0.75 : 0.42;
    ctx.fillStyle = bt.id === 'fire' ? '#a02a2a' : bt.id === 'nade' ? '#5a4a10' : '#000'; ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.globalAlpha = 1; txt(bt.id === 'skill' && G.p.skillCd > 0 ? `${Math.ceil(G.p.skillCd)}` : bt.label, bt.x, bt.y, Math.max(11, bt.r * 0.42), '#fff', 'center');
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
