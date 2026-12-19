// OUTLIVE 100 — 소개 영상 렌더러. window.renderAt(t) 가 t초의 프레임을 그린다 (결정적).
import { front, CHARS, drawGrid, glowAt, rng, shade } from '../../js/art.js';

export const W = 1280, H = 720, DURATION = 24;
const FONT = '"WenQuanYi Zen Hei", sans-serif';
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');

const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
const IMG = {};
const byId = id => CHARS.find(c => c.id === id);
const SPR = {};
for (const c of CHARS) SPR[c.id] = front(c);

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = x => 1 - Math.pow(1 - x, 3);
const easeIn = x => x * x * x;
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// ---------- 공용 효과 ----------
function noise(t, a) {
  if (a <= 0) return;
  const r = rng(Math.floor(t * 30) + 7);
  ctx.save(); ctx.globalAlpha = a;
  for (let i = 0; i < 1400; i++) { const v = r() * 255 | 0; ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(r() * W | 0, r() * H | 0, 3, 3); }
  ctx.restore();
}
function scan(a = 0.18) { ctx.fillStyle = `rgba(0,0,0,${a})`; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2); }
function vignette(a = 0.85) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function bars() { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 62); ctx.fillRect(0, H - 62, W, 62); }
function flash(a, col = '255,255,255') { if (a > 0) { ctx.fillStyle = `rgba(${col},${a})`; ctx.fillRect(0, 0, W, H); } }

// 글리치 텍스트: RGB 분리 + 가로 찢김
function glitchText(txt, x, y, size, opt = {}) {
  const { amt = 0, alpha = 1, color = '#f2efe6', weight = 'bold', spacing = 0, t = 0, stroke = 0 } = opt;
  const off = document.createElement('canvas'); off.width = W; off.height = Math.ceil(size * 1.6);
  const o = off.getContext('2d');
  o.font = `${weight} ${size}px ${FONT}`; o.textAlign = 'center'; o.textBaseline = 'middle';
  if ('letterSpacing' in o) o.letterSpacing = spacing + 'px';
  const cy = off.height / 2;
  const put = (col, dx) => {
    o.fillStyle = col; o.fillText(txt, x + dx, cy);
    if (stroke) { o.lineWidth = stroke; o.strokeStyle = col; o.strokeText(txt, x + dx, cy); }
  };
  ctx.save(); ctx.globalAlpha = alpha;
  if (amt > 0) {
    o.globalCompositeOperation = 'lighter';
    put('rgba(255,30,40,0.9)', -amt * 10); put('rgba(30,255,200,0.75)', amt * 10);
    o.globalCompositeOperation = 'source-over';
  }
  put(color, 0);
  const top = y - cy;
  if (amt > 0) {
    const r = rng(Math.floor(t * 24) * 13 + txt.length);
    let sy = 0;
    while (sy < off.height) {
      const h = 4 + r() * 22, dx = r() < 0.5 ? (r() - 0.5) * 90 * amt : 0;
      ctx.drawImage(off, 0, sy, W, h, dx, top + sy, W, h); sy += h;
    }
  } else ctx.drawImage(off, 0, top);
  ctx.restore();
}

// 타자기 텍스트
function typeText(txt, x, y, size, p, color = '#cfd6c4', align = 'left') {
  const n = Math.floor(txt.length * clamp(p));
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(txt.slice(0, n), x, y);
  if (p < 1.15 && Math.floor(p * 20) % 2 === 0) {
    const w = ctx.measureText(txt.slice(0, n)).width;
    const cx = align === 'center' ? x + w / 2 : x + w;
    ctx.fillRect(cx + 4, y - size * 0.45, size * 0.5, size * 0.9);
  }
}

function drawChar(id, cx, floorY, height, opt = {}) {
  const c = byId(id); const { g, P } = SPR[id];
  const s = Math.max(1, Math.floor(height / g.h));
  const ox = Math.round(cx - g.w * s / 2), oy = Math.round(floorY - g.h * s);
  if (opt.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(cx, floorY - s, g.w * s * 0.38, s * 1.5, 0, 0, 7); ctx.fill(); }
  drawGrid(ctx, g, ox, oy, s, (c.alpha || 1) * (opt.alpha ?? 1));
  if (opt.eyes) for (const [x, y] of P.eyes) glowAt(ctx, ox + (x + 0.5) * s, oy + (y + 0.5) * s, s * 3, opt.eyes);
  return { s, ox, oy };
}

// ---------- 장면 ----------
// 1) 0–3.2 무전
function sceneRadio(t) {
  ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, H);
  noise(t, 0.10 + 0.08 * Math.sin(t * 9));
  // 파형
  ctx.strokeStyle = 'rgba(140,220,150,0.7)'; ctx.lineWidth = 2; ctx.beginPath();
  for (let x = 0; x <= 360; x += 4) {
    const a = Math.sin(x * 0.11 + t * 14) * Math.sin(x * 0.023 + t * 3) * 18 * (0.4 + hash(Math.floor(t * 12) + x) * 0.8);
    const px = W / 2 - 180 + x, py = H / 2 + 92 + a;
    x ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(140,220,150,0.8)'; ctx.font = `16px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('◉ REC  ·  CH 07  ·  긴급 방송', W / 2, H / 2 + 150);
  typeText('…치직… 이 방송을 듣는 사람이 있다면…', W / 2 - 300, H / 2 - 40, 30, seg(t, 0.3, 1.8), '#cfe6cf');
  typeText('…구조는 100일 뒤에 갑니다. 그때까지…', W / 2 - 300, H / 2 + 10, 30, seg(t, 1.8, 2.9), '#cfe6cf');
  scan(0.25); vignette(0.9);
  if (t > 3.0) flash(seg(t, 3.0, 3.2), '0,0,0');
}

// 2) 3.2–7.0 무너진 도시
function sceneCity(t) {
  const p = seg(t, 3.2, 7.0);
  const z = 1.08 + p * 0.18;
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2 - 40 + p * 80, -H / 2);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(IMG.scene, 0, 0);
  ctx.restore();
  ctx.fillStyle = 'rgba(8,10,20,0.55)'; ctx.fillRect(0, 0, W, H);
  // 재/먼지
  const r = rng(11);
  for (let i = 0; i < 90; i++) {
    const x = (r() * W + t * (30 + r() * 40)) % W, y = (r() * H + t * (20 + r() * 30)) % H;
    ctx.fillStyle = `rgba(220,200,180,${0.15 + r() * 0.35})`; ctx.fillRect(x, y, 2 + r() * 2, 2 + r() * 2);
  }
  vignette(0.95); bars();
  const a = seg(t, 3.5, 3.9), g = t < 3.9 ? 1 - a : (hash(Math.floor(t * 10)) > 0.85 ? 0.6 : 0);
  const out = 1 - seg(t, 6.6, 7.0);
  glitchText('도시는 하루아침에 무너졌다', W / 2, H / 2 - 10, 58, { amt: g, alpha: a * out, t, spacing: 4 });
  ctx.globalAlpha = seg(t, 4.6, 5.2) * out;
  ctx.font = `22px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#b9b3a6';
  ctx.fillText('사람들은 사라지고, 거리엔 그들만 남았다', W / 2, H / 2 + 52);
  ctx.globalAlpha = 1;
  noise(t, 0.05); scan(0.12);
}

// 3) 7.0–10.6 좀비 컷
const CUTS = ['wanderer', 'runner', 'screamer', 'fat', 'police', 'plague', 'leader', 'soldier', 'giant'];
function sceneCuts(t) {
  const lt = t - 7.0, d = 0.4, i = Math.min(CUTS.length - 1, Math.floor(lt / d)), ct = lt - i * d;
  const c = byId(CUTS[i]);
  const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
  bg.addColorStop(0, shade(c.theme, -0.1)); bg.addColorStop(1, '#07070a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // 속도선
  const r = rng(i * 31 + 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 3;
  for (let k = 0; k < 40; k++) { const a = r() * Math.PI * 2, r0 = 260 + r() * 200; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0); ctx.lineTo(W / 2 + Math.cos(a) * 1200, H / 2 + Math.sin(a) * 1200); ctx.stroke(); }
  const zoom = 1 + (1 - ease(seg(ct, 0, 0.12))) * 0.35;
  const side = i % 2 ? 1 : -1;
  ctx.save(); ctx.translate(W / 2 + side * 220, H / 2); ctx.scale(zoom, zoom); ctx.translate(-(W / 2 + side * 220), -H / 2);
  drawChar(CUTS[i], W / 2 + side * 220, H / 2 + 260, 520, { eyes: c.id === 'leader' || c.id === 'giant' ? '#ff4030' : null });
  ctx.restore();
  // 이름
  const tx = W / 2 - side * 250;
  ctx.textAlign = 'center';
  ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillText(c.en.toUpperCase(), tx, H / 2 - 70);
  glitchText(c.ko, tx, H / 2, 86, { amt: ct < 0.08 ? 1 : 0, t, stroke: 2 });
  flash(1 - seg(ct, 0, 0.07), '255,255,255');
  vignette(0.9); scan(0.15); bars();
}

// 4) 10.6–13.4 밤 · 눈빛
function sceneEyes(t) {
  ctx.fillStyle = '#030305'; ctx.fillRect(0, 0, W, H);
  const r = rng(77), p = seg(t, 10.7, 12.6);
  for (let i = 0; i < 46; i++) {
    const x = 60 + r() * (W - 120), y = 120 + r() * (H - 260), appear = r() * 0.95, sz = 2 + r() * 4;
    const blink = hash(i * 7 + Math.floor(t * 3)) > 0.93 ? 0 : 1;
    const a = seg(p, appear, appear + 0.08) * blink;
    if (a <= 0) continue;
    const col = r() < 0.12 ? '#ffd040' : '#ff3428';
    ctx.globalAlpha = a; glowAt(ctx, x, y, sz * 6, col); glowAt(ctx, x + sz * 5, y, sz * 6, col);
    ctx.fillStyle = '#fff3e8'; ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz); ctx.fillRect(x + sz * 5 - sz / 2, y - sz / 2, sz, sz);
  }
  ctx.globalAlpha = 1;
  // 은신처 실루엣
  ctx.fillStyle = '#0b0b10'; ctx.fillRect(W / 2 - 160, H - 230, 320, 170);
  ctx.beginPath(); ctx.moveTo(W / 2 - 190, H - 230); ctx.lineTo(W / 2, H - 330); ctx.lineTo(W / 2 + 190, H - 230); ctx.fill();
  const lamp = 0.6 + 0.4 * Math.sin(t * 23) * Math.sin(t * 7);
  ctx.globalAlpha = lamp; glowAt(ctx, W / 2, H - 160, 120, '#ffb050'); ctx.fillStyle = '#ffcf80'; ctx.fillRect(W / 2 - 22, H - 182, 44, 40); ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  const a1 = seg(t, 10.9, 11.3);
  glitchText('밤이 오면', W / 2, 150, 46, { alpha: a1 * (1 - seg(t, 13.0, 13.3)), amt: 1 - a1, t });
  const a2 = seg(t, 11.9, 12.05);
  glitchText('그들이 온다', W / 2, 220, 64, { alpha: a2 * (1 - seg(t, 13.0, 13.3)), amt: t < 12.25 ? 1 : 0, color: '#ff5a4a', t, stroke: 2 });
  noise(t, 0.06); vignette(0.8); bars();
}

// 5) 13.4–17.2 살아남아라
function sceneSurvive(t) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (t < 14.0) { // 정적 + 작은 문장
    ctx.globalAlpha = seg(t, 13.45, 13.6) * (1 - seg(t, 13.85, 13.95));
    ctx.font = `22px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#9a958a';
    ctx.fillText('구조가 올 때까지', W / 2, H / 2);
    ctx.globalAlpha = 1; return;
  }
  const lt = t - 14.0;
  // 붉은 배경 맥동
  const pulse = Math.exp(-lt * 2.2) + 0.25 + 0.08 * Math.sin(lt * 7);
  const g = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.65);
  g.addColorStop(0, `rgba(150,16,18,${0.9 * pulse})`); g.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 균열
  const r = rng(5); ctx.strokeStyle = `rgba(255,120,90,${0.5 * Math.exp(-lt * 1.5)})`; ctx.lineWidth = 2;
  for (let k = 0; k < 14; k++) { let x = W / 2, y = H / 2, a = r() * 7; ctx.beginPath(); ctx.moveTo(x, y); const L = 160 + r() * 420 * ease(seg(lt, 0, 0.25)); for (let s = 0; s < L; s += 30) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 30; y += Math.sin(a) * 30; ctx.lineTo(x, y); } ctx.stroke(); }
  // 파편
  for (let k = 0; k < 70; k++) {
    const a = r() * 7, sp = 200 + r() * 700, d = sp * ease(seg(lt, 0, 1.2));
    const x = W / 2 + Math.cos(a) * d, y = H / 2 + Math.sin(a) * d + lt * lt * 120;
    ctx.fillStyle = `rgba(${200 + r() * 55 | 0},${80 + r() * 80 | 0},60,${1 - seg(lt, 0.4, 1.6)})`;
    const s = 3 + r() * 6; ctx.fillRect(x, y, s, s);
  }
  // 흔들림 + 슬램 스케일
  const shake = 26 * Math.exp(-lt * 5);
  const sx = (hash(t * 60) - 0.5) * shake, sy = (hash(t * 60 + 3) - 0.5) * shake;
  const sc = 1 + 2.4 * (1 - ease(seg(lt, 0, 0.14))) + 0.04 * seg(lt, 0.2, 3.2);
  ctx.save(); ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(sc, sc); ctx.translate(-W / 2, -H / 2);
  const gl = lt < 0.3 ? 1 : (hash(Math.floor(t * 12)) > 0.86 ? 0.7 : 0.08);
  glitchText('살아남아라', W / 2, H / 2 - 6, 150, { amt: gl, t, spacing: 14, stroke: 6, alpha: clamp(lt / 0.05) });
  ctx.restore();
  ctx.globalAlpha = seg(lt, 0.9, 1.4) * (1 - seg(t, 16.9, 17.2));
  ctx.font = `bold 26px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#e8d8cc';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '10px';
  ctx.fillText('어떻게든, 어디에서든', W / 2, H / 2 + 120);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.globalAlpha = 1;
  flash(1 - seg(lt, 0, 0.12));
  noise(t, 0.08); scan(0.14); vignette(0.7);
  if (t > 16.9) flash(seg(t, 16.9, 17.2), '0,0,0');
}

// 6) 17.2–20.4 DAY 카운터
function sceneDays(t) {
  const lt = t - 17.2;
  ctx.fillStyle = '#08080b'; ctx.fillRect(0, 0, W, H);
  const p = easeIn(seg(lt, 0.2, 2.4));
  const day = Math.max(1, Math.round(1 + p * 99));
  // 낮/밤 하늘 깜빡임 (날이 지나가는 느낌)
  const cyc = (p * 99) % 1, light = 0.5 + 0.5 * Math.cos(cyc * Math.PI * 2);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, `rgb(${20 + light * 60 | 0},${22 + light * 50 | 0},${40 + light * 40 | 0})`); sky.addColorStop(1, '#08080b');
  ctx.globalAlpha = 0.8; ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  // 진행 바 10칸
  const bw = 760, bx = W / 2 - bw / 2, by = H / 2 + 120;
  for (let k = 0; k < 10; k++) {
    const f = clamp((day - k * 10) / 10);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(bx + k * 77, by, 70, 10);
    ctx.fillStyle = f >= 1 ? '#e0473a' : '#d8cfc0'; ctx.fillRect(bx + k * 77, by, 70 * f, 10);
  }
  ctx.font = `16px ${FONT}`; ctx.fillStyle = '#8a857c'; ctx.textAlign = 'center';
  ctx.fillText('10일마다 체크포인트 · 10개의 챕터', W / 2, by + 40);
  // 주인공
  drawChar('player', W / 2 - 330, H / 2 + 70, 230, { alpha: 1 });
  // 숫자
  const pop = day === 100 ? 1 + 0.25 * Math.exp(-seg(lt, 2.4, 3.2) * 8) : 1;
  ctx.save(); ctx.translate(W / 2 + 90, H / 2 - 20); ctx.scale(pop, pop);
  ctx.font = `bold 34px ${FONT}`; ctx.fillStyle = '#9a958a'; ctx.textAlign = 'center'; ctx.fillText('DAY', 0, -100);
  ctx.font = `bold 170px ${FONT}`; ctx.fillStyle = day === 100 ? '#ff5a46' : '#f2efe6';
  ctx.fillText(String(day).padStart(3, '0'), 0, 30);
  ctx.restore();
  if (day === 100) flash(0.6 * (1 - seg(lt, 2.4, 2.7)), '255,90,70');
  scan(0.1); vignette(0.8); bars();
  if (t > 20.1) flash(seg(t, 20.1, 20.4), '0,0,0');
}

// 7) 20.4–24 로고
function sceneLogo(t) {
  const lt = t - 20.4;
  ctx.drawImage(IMG.title, 0, 0);
  ctx.fillStyle = `rgba(0,0,0,${0.75 - 0.25 * seg(lt, 0, 2)})`; ctx.fillRect(0, 0, W, H);
  vignette(0.9);
  const a = seg(lt, 0.15, 0.35);
  const gl = lt < 0.5 ? 1 - seg(lt, 0.15, 0.5) : (hash(Math.floor(t * 8)) > 0.9 ? 0.5 : 0);
  glitchText('OUTLIVE', W / 2, H / 2 - 50, 130, { amt: gl, alpha: a, t, spacing: 18, stroke: 4 });
  glitchText('100', W / 2, H / 2 + 70, 96, { amt: gl, alpha: seg(lt, 0.45, 0.6), color: '#e0473a', t, spacing: 10, stroke: 3 });
  ctx.globalAlpha = seg(lt, 1.2, 1.7);
  ctx.font = `24px ${FONT}`; ctx.fillStyle = '#ddd6c8'; ctx.textAlign = 'center';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
  ctx.fillText('좀비 도시에서 100일을 버텨라', W / 2, H / 2 + 165);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.globalAlpha = seg(lt, 2.0, 2.4);
  ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = '#e0473a';
  ctx.fillText('▶  지금 플레이', W / 2, H / 2 + 215);
  ctx.globalAlpha = 1;
  flash(1 - seg(lt, 0.15, 0.4));
  noise(t, 0.04); scan(0.1);
  if (t > 23.4) flash(seg(t, 23.4, 24), '0,0,0');
}

window.renderAt = function (t) {
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  if (t < 3.2) sceneRadio(t);
  else if (t < 7.0) sceneCity(t);
  else if (t < 10.6) sceneCuts(t);
  else if (t < 13.4) sceneEyes(t);
  else if (t < 17.2) sceneSurvive(t);
  else if (t < 20.4) sceneDays(t);
  else sceneLogo(t);
  ctx.restore();
};

window.introReady = (async () => {
  IMG.scene = await load('../scene.png');
  IMG.title = await load('../title_bg.png');
  await document.fonts.ready;
  return true;
})();

// 미리보기 재생 (?play)
if (location.search.includes('play')) {
  const t0 = performance.now();
  window.introReady.then(() => { const f = () => { const t = ((performance.now() - t0) / 1000) % DURATION; window.renderAt(t); requestAnimationFrame(f); }; f(); });
}
