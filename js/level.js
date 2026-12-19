// OUTLIVE 100 — 스테이지(하루) 만들기: 지형, 발판, 전투 구역, 배경 그림
import { VW, VH, AREAS, ZOMBIES, BOSSES } from './data.js';
import { rng, shade, mix } from './art.js';

export const GY = 232; // 땅 높이 (발이 닿는 y)

export function areaOf(day) { return Math.min(10, Math.ceil(day / 10)); }

function pickType(r, ch, extra = {}) {
  const pool = Object.entries(ZOMBIES).filter(([, z]) => z.from <= ch && z.w > 0);
  let sum = 0; for (const [, z] of pool) sum += z.w;
  let v = r() * sum;
  for (const [k, z] of pool) { v -= z.w; if (v <= 0) return k; }
  return 'wanderer';
}

// day: 1~100(+무한). diff: 난이도 객체
export function makeLevel(day, diff, seed = 1) {
  const r = rng(day * 7919 + seed * 31);
  const ch = areaOf(day), area = AREAS[ch];
  const boss = BOSSES[day] || (day > 100 && day % 10 === 0 ? BOSSES[((day / 10 - 1) % 10 + 1) * 10] : null);
  const L = boss ? 560 : Math.round(1900 + Math.min(day, 100) * 10);
  const lv = { day, ch, area, boss, L, solids: [], plats: [], arenas: [], roams: [], deco: [], signs: [], exit: L - 60, seed };
  // 양 끝 벽
  lv.solids.push({ x: -40, y: -400, w: 40, h: 800, wall: true }, { x: L, y: -400, w: 40, h: 800, wall: true });
  if (boss) {
    lv.plats.push({ x: 70, y: GY - 62, w: 96, kind: 'scaffold' }, { x: L - 166, y: GY - 62, w: 96, kind: 'scaffold' }, { x: L / 2 - 56, y: GY - 112, w: 112, kind: 'scaffold' });
    lv.arenas.push({ x0: 0, x1: L, waves: [], boss: true });
    lv.exit = L + 999;
    paintBackground(lv, r);
    return lv;
  }
  // 전투 구역 위치
  const nA = 2 + Math.floor(ch / 5) + (day % 10 >= 7 ? 1 : 0);
  const start = 520, end = L - 520, gap = (end - start) / nA;
  const arenaXs = [];
  for (let i = 0; i < nA; i++) arenaXs.push(Math.round(start + gap * i + gap * 0.35 + r() * gap * 0.2));
  // 장애물과 발판: 구역 사이 길에 배치
  const busy = x => arenaXs.some(ax => x > ax - 40 && x < ax + VW + 40);
  let x = 260;
  while (x < L - 200) {
    if (busy(x)) { x += 60; continue; }
    const k = r();
    if (k < 0.32) { const w = 44 + (r() < 0.3 ? 20 : 0); lv.solids.push({ x, y: GY - 20, w, h: 20, kind: 'car', col: ['#b8433a', '#3a6aa8', '#e0b84a', '#d8d8d8', '#4a8a5a', '#2a2a30'][Math.floor(r() * 6)] }); x += w + 90 + r() * 120; }
    else if (k < 0.45) { lv.solids.push({ x, y: GY - 16, w: 28, h: 16, kind: 'dumpster' }); x += 120 + r() * 120; }
    else if (k < 0.58) { const h = r() < 0.5 ? 32 : 24; lv.solids.push({ x, y: GY - h, w: 64, h, kind: ch === 7 || ch === 9 ? 'container' : 'crate' }); x += 150 + r() * 120; }
    else if (k < 0.8) { const w = 70 + Math.round(r() * 50), y = GY - 52 - Math.round(r() * 2) * 30; lv.plats.push({ x, y, w, kind: area.kind === 'shop' ? 'awning' : r() < 0.5 ? 'scaffold' : 'fire' }); if (r() < 0.5) lv.plats.push({ x: x + w * 0.4, y: y - 46, w: w * 0.7, kind: 'scaffold' }); x += w + 80 + r() * 100; }
    else x += 90 + r() * 80;
  }
  // 떠도는 좀비 무리
  for (let i = 0; i <= nA; i++) {
    const a = i === 0 ? 320 : arenaXs[i - 1] + VW + 60, b = i < nA ? arenaXs[i] - 60 : L - 260;
    const n = Math.round((2 + Math.min(day, 100) * 0.06 + r() * 2) * diff.count);
    for (let k = 0; k < n; k++) { const zx = a + r() * Math.max(10, b - a); if (zx > 300) lv.roams.push({ x: zx, type: day === 1 && k === 0 ? 'wanderer' : pickType(r, ch), done: false }); }
  }
  // 전투 구역: 화면이 잠기고 좀비 떼가 몰려온다
  const D = Math.min(day, 100);
  for (const ax of arenaXs) {
    const nW = Math.min(4, 2 + Math.floor(D / 35) + (r() < 0.4 ? 1 : 0));
    const waves = [];
    for (let w = 0; w < nW; w++) {
      const n = Math.round((6 + D * 0.06 + w * 1.5) * diff.count * (day <= 2 ? 0.75 : 1));
      const list = [];
      for (let k = 0; k < n; k++) list.push(pickType(r, ch));
      if (ch >= 8 && w === nW - 1 && r() < 0.6) list.push('leader');
      waves.push(list);
    }
    lv.arenas.push({ x0: ax, x1: ax + VW, waves, done: false });
    lv.plats.push({ x: ax + 60, y: GY - 58, w: 90, kind: 'scaffold' }, { x: ax + VW - 150, y: GY - 58, w: 90, kind: 'scaffold' }, { x: ax + VW / 2 - 50, y: GY - 104, w: 100, kind: 'scaffold' });
  }
  // 1일째 안내 표지판
  if (day === 1) {
    lv.signs.push({ x: 90, pc: 'A / D 로 이동', tc: '왼쪽 조이스틱으로 이동' }, { x: 240, pc: 'Space 점프 · 공중에서 한 번 더', tc: '[점프] 두 번 누르면 2단 점프' },
      { x: 420, pc: '마우스로 조준, 클릭으로 사격!', tc: '[사격]은 가까운 좀비를 자동 조준' }, { x: 640, pc: 'Shift 대시 · F 발차기 · Q 수류탄', tc: '[대시] [발차기] [수류탄]' });
  }
  paintBackground(lv, r);
  return lv;
}

// ---------- 배경 그리기 (한 번만 그려서 캔버스에 저장) ----------
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function paintBackground(lv, r) {
  const A = lv.area;
  // 하늘
  const sky = cv(VW, VH), s = sky.getContext('2d');
  const g = s.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, A.sky[0]); g.addColorStop(1, A.sky[1]);
  s.fillStyle = g; s.fillRect(0, 0, VW, VH);
  s.fillStyle = mix(A.sky[1], '#fff3c0', 0.6); s.globalAlpha = 0.9; s.beginPath(); s.arc(VW * 0.72, VH * 0.42, 26, 0, 7); s.fill();
  s.globalAlpha = 0.25; s.beginPath(); s.arc(VW * 0.72, VH * 0.42, 40, 0, 7); s.fill(); s.globalAlpha = 1;
  for (let i = 0; i < 6; i++) { s.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.12})`; const cx = r() * VW, cy = 20 + r() * 90, w = 40 + r() * 70; s.fillRect(Math.round(cx), Math.round(cy), Math.round(w), 4); s.fillRect(Math.round(cx + 8), Math.round(cy - 3), Math.round(w * 0.6), 3); }
  if (lv.ch === 10) for (let i = 0; i < 60; i++) { s.fillStyle = `rgba(255,255,255,${r() * 0.6})`; s.fillRect(r() * VW | 0, r() * 120 | 0, 1, 1); }
  lv.bgSky = sky;
  // 먼 실루엣 (시차 0.2)
  const fw = Math.ceil((lv.L - VW) * 0.2 + VW) + 40, far = cv(fw, VH), f = far.getContext('2d');
  let x = -10;
  while (x < fw) {
    const w = 18 + r() * 40, h = 40 + r() * (lv.ch >= 8 ? 120 : 70);
    f.fillStyle = A.far; f.fillRect(Math.round(x), Math.round(GY - 30 - h), Math.round(w), Math.round(h + 40));
    if (r() < 0.25) { f.fillRect(Math.round(x + w / 2), Math.round(GY - 30 - h - 14), 2, 14); }
    f.fillStyle = shade(A.far, 0.12);
    for (let wy = GY - 26 - h; wy < GY - 34; wy += 8) for (let wx = x + 4; wx < x + w - 4; wx += 6) if (r() < 0.15) f.fillRect(Math.round(wx), Math.round(wy), 2, 3);
    x += w + r() * 6;
  }
  // 멀리 피어오르는 연기
  for (let i = 0; i < 4; i++) { const sx = r() * fw, sy = GY - 80 - r() * 40; for (let k = 0; k < 8; k++) { f.fillStyle = `rgba(60,50,60,${0.18 - k * 0.018})`; f.beginPath(); f.arc(sx + k * 6, sy - k * 9, 5 + k * 2, 0, 7); f.fill(); } }
  lv.bgFar = far;
  // 가까운 건물 (시차 0.55)
  const mw = Math.ceil((lv.L - VW) * 0.55 + VW) + 60, mid = cv(mw, VH), m = mid.getContext('2d');
  m.imageSmoothingEnabled = false;
  paintStreet(m, mw, lv, r);
  lv.bgMid = mid;
  // 땅 타일 (반복)
  const gt = cv(64, VH - GY), t = gt.getContext('2d');
  t.fillStyle = A.road; t.fillRect(0, 0, 64, VH - GY);
  t.fillStyle = shade(A.road, 0.25); t.fillRect(0, 0, 64, 3);
  t.fillStyle = shade(A.road, -0.25); t.fillRect(0, 3, 64, 1);
  t.fillStyle = '#d8c060'; t.fillRect(8, 18, 20, 2);
  for (let i = 0; i < 18; i++) { t.fillStyle = shade(A.road, r() < 0.5 ? 0.1 : -0.12); t.fillRect(r() * 64 | 0, 5 + r() * 30 | 0, 2, 1); }
  lv.bgGround = gt;
}

function win(m, x, y, w, h, r, lit = 0.12) {
  const k = r();
  if (k < 0.18) { m.fillStyle = '#2a2a30'; m.fillRect(x, y, w, h); m.fillStyle = '#8a6a4a'; m.fillRect(x - 1, y + 1, w + 2, 2); m.fillRect(x - 1, y + h - 3, w + 2, 2); return; } // 판자로 막음
  m.fillStyle = k < 0.18 + lit ? '#ffd88a' : '#2a3040'; m.fillRect(x, y, w, h);
  m.fillStyle = 'rgba(255,255,255,0.18)'; m.fillRect(x, y, 1, h);
  if (r() < 0.2) { m.fillStyle = '#1a1a20'; m.fillRect(x + 1, y + 1, 2, 2); m.fillRect(x + w - 3, y + h - 4, 2, 3); } // 깨진 창
}

function paintStreet(m, mw, lv, r) {
  const A = lv.area, kind = A.kind, base = GY;
  // 인도
  m.fillStyle = shade(A.gnd, 0.15); m.fillRect(0, base - 6, mw, 6);
  let x = -20;
  while (x < mw) {
    const col = A.mid[Math.floor(r() * A.mid.length)];
    let w = 70 + r() * 60, h = 60 + r() * 50;
    if (kind === 'house') { w = 64 + r() * 24; h = 52 + r() * 18; }
    if (kind === 'city') { w = 60 + r() * 40; h = 120 + r() * 90; }
    if (kind === 'school' || kind === 'hospital') { w = 140 + r() * 60; h = 90 + r() * 40; }
    if (kind === 'port' && r() < 0.6) { paintContainers(m, x, base, r); x += 80 + r() * 40; continue; }
    if (kind === 'base' && r() < 0.4) { paintTower(m, x, base, r); x += 50 + r() * 30; continue; }
    const top = base - 6 - h;
    m.fillStyle = col; m.fillRect(Math.round(x), Math.round(top), Math.round(w), Math.round(h));
    m.fillStyle = shade(col, 0.15); m.fillRect(Math.round(x), Math.round(top), Math.round(w), 2);
    m.fillStyle = shade(col, -0.2); m.fillRect(Math.round(x + w - 3), Math.round(top), 3, Math.round(h));
    // 지붕/장식
    if (kind === 'house') { m.fillStyle = shade(col, -0.35); for (let i = 0; i < 14; i++) m.fillRect(Math.round(x - 4 + i * 1.5), Math.round(top - i), Math.round(w + 8 - i * 3), 1); }
    if (kind === 'factory') { m.fillStyle = shade(col, -0.3); m.fillRect(Math.round(x + w * 0.7), Math.round(top - 40), 8, 40); for (let k = 0; k < 6; k++) { m.fillStyle = `rgba(80,70,70,${0.3 - k * 0.045})`; m.beginPath(); m.arc(x + w * 0.7 + 4 + k * 4, top - 44 - k * 8, 4 + k * 1.5, 0, 7); m.fill(); } }
    if (kind === 'city') { m.fillStyle = shade(col, -0.3); m.fillRect(Math.round(x + w / 2), Math.round(top - 18), 2, 18); if (r() < 0.4) { m.fillStyle = '#e04a3a'; m.fillRect(Math.round(x + w / 2), Math.round(top - 19), 2, 2); } }
    if (kind === 'roof') { m.fillStyle = shade(col, -0.25); m.fillRect(Math.round(x + 8), Math.round(top - 14), 16, 14); m.fillRect(Math.round(x + 14), Math.round(top - 20), 4, 6); }
    // 창문
    const ww = kind === 'city' ? 5 : 8, wh = kind === 'city' ? 6 : 10, gx = kind === 'city' ? 9 : 16, gy = kind === 'city' ? 11 : 20;
    for (let wy = top + 10; wy < base - 30; wy += gy) for (let wx = x + 8; wx < x + w - 12; wx += gx) win(m, Math.round(wx), Math.round(wy), ww, wh, r, kind === 'city' ? 0.25 : 0.1);
    // 1층: 문·가게
    if (kind === 'shop') {
      const aw = ['#c84a3a', '#3a7aa8', '#4a8a5a', '#e0b84a'][Math.floor(r() * 4)];
      for (let i = 0; i < w; i += 8) { m.fillStyle = i % 16 ? '#f2efe6' : aw; m.fillRect(Math.round(x + i), base - 38, 8, 7); }
      m.fillStyle = '#2a3040'; m.fillRect(Math.round(x + 6), base - 30, Math.round(w - 12), 24);
      m.fillStyle = '#ffd88a'; m.font = 'bold 8px sans-serif'; m.fillText(['마트', '편의점', '약국', '분식', '세탁', '꽃집'][Math.floor(r() * 6)], Math.round(x + 8), base - 41);
    } else {
      m.fillStyle = shade(col, -0.45); m.fillRect(Math.round(x + w * 0.4), base - 26, 12, 20);
    }
    if (kind === 'hospital') { m.fillStyle = '#e04a4a'; m.fillRect(Math.round(x + w / 2 - 2), Math.round(top + 6), 4, 14); m.fillRect(Math.round(x + w / 2 - 7), Math.round(top + 11), 14, 4); }
    if (kind === 'police') { m.fillStyle = '#1a2a4a'; m.fillRect(Math.round(x + w / 2 - 22), Math.round(top + 4), 44, 10); m.fillStyle = '#f2f2f2'; m.font = 'bold 8px sans-serif'; m.fillText('POLICE', Math.round(x + w / 2 - 17), Math.round(top + 12)); }
    if (kind === 'school') { m.fillStyle = '#f2efe6'; m.beginPath(); m.arc(x + w / 2, top + 14, 7, 0, 7); m.fill(); m.fillStyle = '#2a2a30'; m.fillRect(Math.round(x + w / 2), Math.round(top + 9), 1, 5); m.fillRect(Math.round(x + w / 2), Math.round(top + 14), 4, 1); }
    // 낙서
    if (r() < 0.25) { m.fillStyle = ['#e04a6a', '#4ad0e0', '#e0e04a'][Math.floor(r() * 3)]; m.font = 'bold 7px sans-serif'; m.fillText(['살아남아', 'HELP', 'D-100', '도망쳐'][Math.floor(r() * 4)], Math.round(x + 6), base - 12); }
    x += w + 4 + r() * 18;
    // 나무·가로등·울타리
    if (kind === 'house' || kind === 'school') { if (r() < 0.6) { const tx = x - 2; m.fillStyle = '#5a3a2a'; m.fillRect(Math.round(tx), base - 26, 3, 20); m.fillStyle = '#4a7a3a'; m.beginPath(); m.arc(tx + 1, base - 32, 11, 0, 7); m.fill(); m.fillStyle = '#5a8a4a'; m.beginPath(); m.arc(tx - 2, base - 35, 6, 0, 7); m.fill(); } }
    if (r() < 0.4) { m.fillStyle = '#3a3a40'; m.fillRect(Math.round(x - 6), base - 56, 2, 50); m.fillRect(Math.round(x - 6), base - 56, 9, 2); m.fillStyle = '#ffe9a0'; m.fillRect(Math.round(x + 1), base - 54, 3, 2); }
  }
  if (kind === 'port') { m.fillStyle = '#2a5a7a'; m.fillRect(0, base - 6, mw, 6); }
}

function paintContainers(m, x, base, r) {
  const cols = ['#c84a3a', '#3a7aa8', '#e0b84a', '#4a8a5a', '#8a5aa0'];
  for (let row = 0; row < 1 + Math.floor(r() * 3); row++) {
    const c = cols[Math.floor(r() * cols.length)], y = base - 6 - 22 * (row + 1);
    m.fillStyle = c; m.fillRect(Math.round(x), y, 72, 22);
    m.fillStyle = shade(c, -0.25); for (let i = 4; i < 72; i += 5) m.fillRect(Math.round(x + i), y + 2, 1, 18);
  }
  if (r() < 0.3) { m.fillStyle = '#d8a030'; m.fillRect(Math.round(x + 30), base - 150, 4, 144); m.fillRect(Math.round(x - 10), base - 150, 70, 4); m.fillRect(Math.round(x + 50), base - 146, 1, 50); }
}
function paintTower(m, x, base, r) {
  m.fillStyle = '#5a5a40'; m.fillRect(Math.round(x + 4), base - 80, 3, 74); m.fillRect(Math.round(x + 24), base - 80, 3, 74);
  m.fillStyle = '#6a6a4a'; m.fillRect(Math.round(x), base - 92, 32, 14); m.fillStyle = '#2a2a20'; m.fillRect(Math.round(x + 4), base - 89, 24, 5);
  m.fillStyle = '#8a7a5a'; for (let i = 0; i < 5; i++) m.fillRect(Math.round(x - 8 + i * 9), base - 14, 8, 8);
  m.strokeStyle = '#4a4a40'; m.lineWidth = 1; m.beginPath(); for (let i = 0; i < 40; i += 4) { m.moveTo(x + 34 + i, base - 6); m.lineTo(x + 34 + i, base - 24); } m.moveTo(x + 34, base - 24); m.lineTo(x + 74, base - 24); m.stroke();
}
