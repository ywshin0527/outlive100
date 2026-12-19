// OUTLIVE 100 — 캐릭터 이미지 렌더러 (빌더는 js/art.js 공용)
import { shade, rng, front, topView, CHARS, drawGrid, glowAt, wrapText, roundRect } from '../../js/art.js';

const FONT = '"WenQuanYi Zen Hei", sans-serif';

function renderCard(c) {
  const Wc = 600, Hc = 800;
  const cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
  // 배경
  const bg = ctx.createLinearGradient(0, 0, 0, Hc);
  bg.addColorStop(0, shade(c.theme, 0.12)); bg.addColorStop(0.62, shade(c.theme, -0.45)); bg.addColorStop(1, '#121218');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, Wc, Hc);
  // 은은한 픽셀 격자
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 560; y += 24) for (let x = (y / 24) % 2 ? 12 : 0; x < Wc; x += 24) ctx.fillRect(x, y, 12, 12);
  // 뒤 원광
  glowAt(ctx, Wc / 2, 300, 260, shade(c.theme, 0.35));
  const { g, P } = front(c);
  const s = Math.floor(Math.min(470 / g.h, 440 / g.w));
  const ox = Math.round(Wc / 2 - g.w * s / 2), floorY = 560, oy = floorY - (g.h - 1) * s;
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(Wc / 2, floorY - s * 0.5, g.w * s * 0.36, s * 1.4, 0, 0, Math.PI * 2); ctx.fill();
  drawGrid(ctx, g, ox, oy, s, c.alpha || 1);
  if (c.eyes === 'glow' || c.glow) for (const [x, y] of P.eyes) glowAt(ctx, ox + (x + 0.5) * s, oy + (y + 0.5) * s, s * 2.6, c.eyeColor || '#ffffff');
  if (c.zzz) { ctx.fillStyle = '#e8f0ff'; ctx.font = `bold 44px ${FONT}`; ctx.fillText('Z', ox + g.w * s - 40, oy + 60); ctx.font = `bold 32px ${FONT}`; ctx.fillText('z', ox + g.w * s - 4, oy + 20); ctx.font = `bold 24px ${FONT}`; ctx.fillText('z', ox + g.w * s + 22, oy - 8); }
  if (c.gas) { const r = rng(3); for (let k = 0; k < 9; k++) { ctx.fillStyle = `rgba(190,220,80,${0.25 + r() * 0.3})`; const R = 8 + r() * 14; ctx.beginPath(); ctx.arc(ox + r() * g.w * s, oy + 40 + r() * g.h * s * 0.6, R, 0, 7); ctx.fill(); } }
  // 칩
  ctx.font = `bold 20px ${FONT}`;
  const chip = c.ch, cw = ctx.measureText(chip).width + 28;
  ctx.fillStyle = c.boss ? '#e0503f' : 'rgba(255,255,255,0.16)'; roundRect(ctx, 32, 32, cw, 38, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(chip, 46, 58);
  ctx.font = `bold 18px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.textAlign = 'right'; ctx.fillText('OUTLIVE 100', Wc - 32, 58); ctx.textAlign = 'left';
  // 이름
  ctx.fillStyle = '#fff'; ctx.font = `bold 52px ${FONT}`; ctx.fillText(c.ko, 40, 640);
  const kw = ctx.measureText(c.ko).width;
  ctx.font = `22px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillText(c.en.toUpperCase(), 40 + kw + 16, 640);
  ctx.fillStyle = shade(c.theme, 0.4); ctx.fillRect(40, 660, 60, 4);
  ctx.font = `21px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.86)'; wrapText(ctx, c.desc, 40, 702, Wc - 80, 32);
  return cv;
}

function drawTile(ctx, kind, W, H, seed) {
  const r = rng(seed);
  if (kind === 'street') {
    ctx.fillStyle = '#3f4249'; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < W * H / 14; k++) { ctx.fillStyle = r() < 0.5 ? '#45484f' : '#383a40'; ctx.fillRect(Math.floor(r() * W), Math.floor(r() * H), 1, 1); }
    ctx.fillStyle = '#d9c65a'; for (let x = 2; x < W; x += 12) ctx.fillRect(x, Math.floor(H * 0.82), 6, 1);
    ctx.fillStyle = '#2f3136'; ctx.fillRect(Math.floor(W * 0.15), Math.floor(H * 0.2), 5, 1); ctx.fillRect(Math.floor(W * 0.15) + 4, Math.floor(H * 0.2) + 1, 3, 1);
  } else if (kind === 'floor') {
    for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) { ctx.fillStyle = ((x + y) / 8) % 2 ? '#8d8f88' : '#9a9c94'; ctx.fillRect(x, y, 8, 8); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x, y + 7, 8, 1); ctx.fillRect(x + 7, y, 1, 8); }
    for (let k = 0; k < 6; k++) { ctx.fillStyle = 'rgba(60,50,40,0.25)'; ctx.fillRect(Math.floor(r() * W), Math.floor(r() * H), 2, 1); }
  } else if (kind === 'dock') {
    const split = Math.floor(H * 0.3);
    ctx.fillStyle = '#2b5f78'; ctx.fillRect(0, 0, W, split);
    ctx.fillStyle = '#4b88a3'; for (let k = 0; k < 10; k++) ctx.fillRect(Math.floor(r() * W), Math.floor(r() * split), 3, 1);
    for (let y = split; y < H; y += 4) { ctx.fillStyle = (y / 4) % 2 ? '#8a6a48' : '#7d5f40'; ctx.fillRect(0, y, W, 4); ctx.fillStyle = '#5e4630'; ctx.fillRect(0, y + 3, W, 1); }
  }
}

function renderInGame(c) {
  const { g, P } = topView(c);
  let sprite = g;
  if (c.tdRotate) sprite = g.rotate90();
  const A = Math.max(48, Math.ceil((sprite.w + 20) / 16) * 16), sc = 6;
  const low = document.createElement('canvas'); low.width = A; low.height = A;
  const lc = low.getContext('2d');
  drawTile(lc, c.tile, A, A, c.id.length * 13);
  const ox = Math.round(A / 2 - sprite.w / 2), oy = Math.round(A / 2 - sprite.h / 2);
  lc.fillStyle = 'rgba(0,0,0,0.35)'; lc.beginPath(); lc.ellipse(A / 2, oy + sprite.h - 2.5, sprite.w * 0.36, 2.2, 0, 0, 7); lc.fill();
  drawGrid(lc, sprite, ox, oy, 1, c.alpha || 1);
  const cv = document.createElement('canvas'); cv.width = A * sc; cv.height = A * sc;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, A * sc, A * sc);
  if (!c.tdRotate && (c.eyes === 'glow' || c.glow)) for (const [x, y] of P.eyes) glowAt(ctx, (ox + x + 0.5) * sc, (oy + y + 0.5) * sc, sc * 2.4, c.eyeColor);
  if (c.zzz) { ctx.fillStyle = '#e8f0ff'; ctx.font = `bold 30px ${FONT}`; ctx.fillText('z', (ox + sprite.w) * sc, oy * sc); ctx.font = `bold 22px ${FONT}`; ctx.fillText('z', (ox + sprite.w) * sc + 22, oy * sc - 20); }
  if (c.gas) { const r = rng(5); for (let k = 0; k < 6; k++) { ctx.fillStyle = `rgba(190,220,80,${0.25 + r() * 0.25})`; ctx.fillRect(Math.round(r() * A) * sc, Math.round(r() * A * 0.6) * sc, sc * 2, sc * 2); } }
  return { cv, sprite, P };
}

// ---------- 게임 화면 예시 ----------
function pixelIcon(ctx, x, y, kind) {
  const c = kind === '!' ? '#ff4a3a' : '#ffd84a';
  ctx.fillStyle = '#1d1b26'; ctx.fillRect(x - 3, y - 1, 7, 9);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y, 5, 7);
  ctx.fillStyle = c;
  if (kind === '!') { ctx.fillRect(x, y + 1, 1, 3); ctx.fillRect(x, y + 5, 1, 1); }
  else { ctx.fillRect(x - 1, y + 1, 3, 1); ctx.fillRect(x + 1, y + 2, 1, 1); ctx.fillRect(x, y + 3, 1, 1); ctx.fillRect(x, y + 5, 1, 1); }
}

function roof(ctx, x, y, w, h, col, r) {
  ctx.fillStyle = '#16151c'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = shade(col, 0.15); ctx.fillRect(x, y, w, 1);
  ctx.fillStyle = shade(col, -0.25); ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillStyle = shade(col, -0.1); ctx.fillRect(x + 2, y + 2, w - 4, 1);
  for (let k = 0; k < 2; k++) { const ax = x + 4 + Math.floor(r() * (w - 14)), ay = y + 4 + Math.floor(r() * (h - 12)); ctx.fillStyle = '#16151c'; ctx.fillRect(ax - 1, ay - 1, 9, 7); ctx.fillStyle = '#a9adb5'; ctx.fillRect(ax, ay, 7, 5); ctx.fillStyle = '#7a7e86'; ctx.fillRect(ax + 1, ay + 1, 5, 3); }
}

function renderScene(sprites, hud = true) {
  const W = 320, H = 180, sc = 4;
  const low = document.createElement('canvas'); low.width = W; low.height = H;
  const c = low.getContext('2d'); const r = rng(42);
  // 도로
  c.fillStyle = '#3f4249'; c.fillRect(0, 0, W, H);
  for (let k = 0; k < 2600; k++) { c.fillStyle = r() < 0.5 ? '#45484f' : '#373940'; c.fillRect(Math.floor(r() * W), Math.floor(r() * H), 1, 1); }
  c.fillStyle = '#d9c65a'; for (let x = 0; x < W; x += 16) c.fillRect(x, 108, 9, 1);
  // 인도
  const walk = (y0, y1) => { for (let y = y0; y < y1; y += 8) for (let x = 0; x < W; x += 8) { c.fillStyle = ((x + y) / 8) % 2 ? '#7f817d' : '#878985'; c.fillRect(x, y, 8, 8); c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(x, y + 7, 8, 1); c.fillRect(x + 7, y, 1, 8); } c.fillStyle = '#a2a49e'; c.fillRect(0, y1 - 1, W, 1); };
  walk(48, 72); walk(142, 158);
  c.fillStyle = '#a2a49e'; c.fillRect(0, 142, W, 1);
  // 건물
  roof(c, 4, 4, 70, 40, '#5b5f6b', r); roof(c, 80, 0, 56, 44, '#6d5a4b', r); roof(c, 142, 6, 80, 38, '#4f5d55', r); roof(c, 228, 0, 88, 44, '#6b4b4b', r);
  roof(c, 0, 162, 90, 30, '#5a5560', r); roof(c, 96, 162, 120, 30, '#4f5a68', r); roof(c, 222, 162, 98, 30, '#5d6450', r);
  // 은신처 입구 바리케이드
  for (let i = 0; i < 4; i++) { c.fillStyle = '#16151c'; c.fillRect(150 + i * 7, 43, 7, 7); c.fillStyle = i % 2 ? '#9a7246' : '#8a6440'; c.fillRect(151 + i * 7, 44, 5, 5); c.fillStyle = '#c0c0c0'; c.fillRect(152 + i * 7, 45, 1, 1); }
  // 부서진 차
  const car = (x, y, col) => { c.fillStyle = '#16151c'; c.fillRect(x - 1, y - 1, 34, 18); c.fillStyle = col; c.fillRect(x, y, 32, 16); c.fillStyle = shade(col, 0.2); c.fillRect(x, y, 32, 1); c.fillStyle = shade(col, -0.3); c.fillRect(x, y + 14, 32, 2); c.fillStyle = '#2c3e5a'; c.fillRect(x + 8, y + 2, 6, 12); c.fillRect(x + 21, y + 3, 5, 10); c.fillStyle = '#6f8fb5'; c.fillRect(x + 8, y + 2, 2, 4); c.fillStyle = '#1a1a1a'; c.fillRect(x + 3, y - 2, 5, 2); c.fillRect(x + 24, y - 2, 5, 2); c.fillRect(x + 3, y + 16, 5, 2); c.fillRect(x + 24, y + 16, 5, 2); };
  car(54, 80, '#a33b3b'); car(250, 116, '#3b6aa3');
  // 보급 상자
  c.fillStyle = '#16151c'; c.fillRect(119, 57, 12, 10); c.fillStyle = '#b08a4a'; c.fillRect(120, 58, 10, 8); c.fillStyle = '#7d6030'; c.fillRect(120, 61, 10, 1); c.fillStyle = '#fff8c0'; c.fillRect(128, 57, 1, 1); c.fillRect(129, 56, 1, 1);
  // 가로등
  c.fillStyle = '#16151c'; c.fillRect(233, 60, 4, 4); c.fillStyle = '#5a5e66'; c.fillRect(234, 61, 2, 2);
  // 캐릭터 배치
  const place = (id, x, y, icon) => { const s = sprites[id]; c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x, y - 2, s.w * 0.36, 2, 0, 0, 7); c.fill(); drawGrid(c, s, Math.round(x - s.w / 2), Math.round(y - s.h + 1), 1, id === 'fog' ? 0.6 : 1); if (icon) pixelIcon(c, x, y - s.h - 9, icon); };
  place('sleeper', 202, 156); place('wanderer', 232, 104, '!'); place('runner', 288, 98, '?'); place('fat', 92, 132); place('screamer', 22, 98, '?'); place('wanderer', 120, 136);
  place('player', 168, 106);
  // 밤 조명
  const dark = document.createElement('canvas'); dark.width = W; dark.height = H;
  const d = dark.getContext('2d');
  d.fillStyle = 'rgba(12,16,40,0.78)'; d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  const light = (x, y, R, a) => { const gr = d.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.beginPath(); d.arc(x, y, R, 0, 7); d.fill(); };
  light(168, 100, 26, 0.9); light(235, 70, 44, 0.8); light(164, 48, 22, 0.6);
  // 손전등 원뿔 (오른쪽)
  d.save(); d.beginPath(); d.moveTo(172, 100); d.arc(172, 100, 110, -0.34, 0.34); d.closePath(); d.clip();
  const fg = d.createRadialGradient(172, 100, 0, 172, 100, 110); fg.addColorStop(0, 'rgba(0,0,0,0.95)'); fg.addColorStop(0.75, 'rgba(0,0,0,0.75)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = fg; d.fillRect(0, 0, W, H); d.restore();
  c.drawImage(dark, 0, 0);
  // 따뜻한 빛 색감
  c.globalCompositeOperation = 'lighter';
  const warm = (x, y, R, col) => { const gr = c.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); };
  warm(235, 70, 40, 'rgba(255,190,90,0.22)'); warm(164, 48, 20, 'rgba(255,150,60,0.18)');
  c.globalCompositeOperation = 'source-over';
  // 소음 링
  c.strokeStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.arc(168, 102, 18, 0, 7); c.stroke();

  // 업스케일 + HUD
  const cv = document.createElement('canvas'); cv.width = W * sc; cv.height = H * sc;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, W * sc, H * sc);
  if (!hud) return cv;
  // 날짜
  ctx.fillStyle = 'rgba(10,10,20,0.6)'; roundRect(ctx, 20, 20, 300, 150, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `bold 40px ${FONT}`; ctx.fillText('DAY 12', 40, 66);
  ctx.font = `20px ${FONT}`; ctx.fillStyle = '#9fb7ff'; ctx.fillText('밤 21:40', 196, 64);
  const bars = [['체력', '#e0503f', 0.72], ['배고픔', '#e8a33a', 0.48], ['목마름', '#4aa3e0', 0.6], ['피로', '#9a6ad0', 0.35]];
  bars.forEach(([n, col, v], i) => { const y = 88 + i * 20; ctx.font = `15px ${FONT}`; ctx.fillStyle = '#ddd'; ctx.fillText(n, 40, y + 12); ctx.fillStyle = '#2a2a33'; ctx.fillRect(100, y + 2, 200, 12); ctx.fillStyle = col; ctx.fillRect(100, y + 2, 200 * v, 12); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(100, y + 2, 200 * v, 3); });
  // 미니맵
  const mx = W * sc - 220, my = 20;
  ctx.fillStyle = 'rgba(10,10,20,0.7)'; roundRect(ctx, mx, my, 200, 150, 10); ctx.fill();
  ctx.fillStyle = '#1a1c24'; ctx.fillRect(mx + 10, my + 10, 180, 130);
  const mr = rng(9);
  for (let y = 0; y < 13; y++) for (let x = 0; x < 18; x++) { const dist = Math.hypot(x - 8, y - 7); if (dist < 5 + mr() * 2.5) { ctx.fillStyle = (y === 7 || x === 4 || x === 13) ? '#5a5d66' : (mr() < 0.5 ? '#3d4a42' : '#4a4252'); ctx.fillRect(mx + 10 + x * 10, my + 10 + y * 10, 10, 10); } }
  ctx.fillStyle = '#ffffff'; ctx.fillRect(mx + 92, my + 82, 6, 6);
  ctx.fillStyle = '#ff4a3a'; ctx.fillRect(mx + 118, my + 80, 4, 4); ctx.fillRect(mx + 130, my + 74, 4, 4);
  ctx.fillStyle = '#ffd84a'; ctx.fillRect(mx + 84, my + 62, 6, 6);
  ctx.font = `14px ${FONT}`; ctx.fillStyle = '#aaa'; ctx.fillText('주택가', mx + 14, my + 28);
  // 핫바
  const items = ['몽둥이', '물병', '붕대', '손전등', '병', ''];
  const hx = W * sc / 2 - 6 * 70 / 2;
  items.forEach((it, i) => {
    const x = hx + i * 70, y = H * sc - 92;
    ctx.fillStyle = i === 0 ? 'rgba(255,216,74,0.35)' : 'rgba(10,10,20,0.65)'; roundRect(ctx, x, y, 62, 62, 8); ctx.fill();
    ctx.strokeStyle = i === 0 ? '#ffd84a' : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2; roundRect(ctx, x, y, 62, 62, 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `13px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(it, x + 31, y + 56); ctx.textAlign = 'left';
    ctx.fillStyle = '#888'; ctx.font = `12px ${FONT}`; ctx.fillText(String(i + 1), x + 6, y + 15);
    ctx.imageSmoothingEnabled = false;
    if (i === 0) { ctx.fillStyle = '#8a5a30'; ctx.save(); ctx.translate(x + 31, y + 25); ctx.rotate(-0.7); ctx.fillRect(-3, -16, 7, 30); ctx.fillStyle = '#5a3a20'; ctx.fillRect(-3, 8, 7, 8); ctx.restore(); ctx.fillStyle = '#333'; ctx.fillRect(x + 8, y + 40, 46, 4); ctx.fillStyle = '#7fd06a'; ctx.fillRect(x + 8, y + 40, 30, 4); }
    if (i === 1) { ctx.fillStyle = '#7fc6f0'; ctx.fillRect(x + 24, y + 14, 14, 24); ctx.fillStyle = '#e8f6ff'; ctx.fillRect(x + 27, y + 8, 8, 6); }
    if (i === 2) { ctx.fillStyle = '#f2ecdc'; ctx.fillRect(x + 18, y + 18, 26, 14); ctx.fillStyle = '#e0503f'; ctx.fillRect(x + 28, y + 20, 6, 10); ctx.fillRect(x + 26, y + 22, 10, 6); }
    if (i === 3) { ctx.fillStyle = '#555'; ctx.fillRect(x + 16, y + 20, 22, 10); ctx.fillStyle = '#ffe680'; ctx.fillRect(x + 38, y + 18, 8, 14); }
    if (i === 4) { ctx.fillStyle = '#5aa05a'; ctx.fillRect(x + 25, y + 18, 12, 20); ctx.fillRect(x + 28, y + 10, 6, 8); }
  });
  // 소음 게이지
  ctx.fillStyle = 'rgba(10,10,20,0.6)'; roundRect(ctx, 20, H * sc - 92, 220, 62, 10); ctx.fill();
  ctx.font = `15px ${FONT}`; ctx.fillStyle = '#ddd'; ctx.fillText('소음', 36, H * sc - 66);
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i < 3 ? '#7fd06a' : 'rgba(255,255,255,0.15)'; ctx.fillRect(36 + i * 24, H * sc - 54, 18, 12); }
  ctx.fillStyle = '#aaa'; ctx.font = `13px ${FONT}`; ctx.fillText('조용히 걷는 중', 90, H * sc - 66);
  return cv;
}

function renderSheet(cards, games) {
  const cols = 4, pw = 460, ph = 330, rows = Math.ceil(CHARS.length / cols);
  const cv = document.createElement('canvas'); cv.width = cols * pw + 40; cv.height = rows * ph + 140;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#121218'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#fff'; ctx.font = `bold 48px ${FONT}`; ctx.fillText('OUTLIVE 100', 40, 72);
  ctx.font = `22px ${FONT}`; ctx.fillStyle = '#999'; ctx.fillText('캐릭터 시트 — 왼쪽: 원본 카드 / 오른쪽: 게임 화면 (탑다운)', 360, 70);
  CHARS.forEach((c, i) => {
    const x = 20 + (i % cols) * pw, y = 110 + Math.floor(i / cols) * ph;
    ctx.fillStyle = '#1c1c24'; roundRect(ctx, x + 8, y + 8, pw - 16, ph - 16, 12); ctx.fill();
    ctx.drawImage(cards[c.id], x + 20, y + 20, 216, 288);
    const gi = games[c.id], gs = 200; ctx.drawImage(gi, x + 246, y + 40, gs, gs);
    ctx.fillStyle = '#fff'; ctx.font = `bold 22px ${FONT}`; ctx.fillText(c.ko, x + 248, y + 272);
    ctx.fillStyle = '#888'; ctx.font = `15px ${FONT}`; ctx.fillText(c.ch, x + 248, y + 296);
  });
  return cv;
}

window.generate = function () {
  const out = {}, cards = {}, games = {}, sprites = {};
  for (const c of CHARS) {
    cards[c.id] = renderCard(c);
    const gm = renderInGame(c); games[c.id] = gm.cv; sprites[c.id] = gm.sprite;
    out[`original/${c.id}.png`] = cards[c.id].toDataURL('image/png');
    out[`ingame/${c.id}.png`] = gm.cv.toDataURL('image/png');
  }
  out['scene.png'] = renderScene(sprites).toDataURL('image/png');
  out['title_bg.png'] = renderScene(sprites, false).toDataURL('image/png');
  out['sheet.png'] = renderSheet(cards, games).toDataURL('image/png');
  return out;
};
