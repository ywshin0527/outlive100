// OUTLIVE 100 — 캐릭터 픽셀아트 생성기 (브라우저에서 실행)
// 정면 "원본" 카드 + 탑다운 "게임" 스프라이트를 같은 설정값으로 그린다.

// ---------- 색 유틸 ----------
function hex2rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function shade(h, f) {
  const [r, g, b] = hex2rgb(h);
  if (f >= 0) return rgb2hex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f);
  return rgb2hex(r * (1 + f), g * (1 + f), b * (1 + f));
}
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(...A.map((v, i) => v + (B[i] - v) * t)); }
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- 픽셀 그리드 ----------
class Grid {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = c; }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; return this.d[y * this.w + x]; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  // 입체감 있는 네모 블록: 위 밝게, 오른쪽·아래 어둡게
  box(x, y, w, h, c) {
    if (w <= 0 || h <= 0) return;
    this.rect(x, y, w, h, c);
    for (let j = 1; j < h; j++) this.set(x, y + j, shade(c, 0.07));
    if (h > 2) for (let i = 0; i < w; i++) this.set(x + i, y + h - 1, shade(c, -0.2));
    for (let j = 0; j < h; j++) this.set(x + w - 1, y + j, shade(c, -0.22));
    for (let i = 0; i < w - 1; i++) this.set(x + i, y, shade(c, 0.2));
  }
  outline() {
    const out = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      const n = this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1);
      if (n) out.push([x, y, mix(shade(n, -0.62), '#15141c', 0.45)]);
    }
    for (const [x, y, c] of out) this.set(x, y, c);
    return this;
  }
  rotate90() { const g = new Grid(this.h, this.w); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) g.set(this.h - 1 - y, x, this.get(x, y)); return g; }
}

const INK = '#1d1b26', WHITE_EYE = '#f1eed2';

// ---------- 정면 캐릭터 ----------
function front(p) {
  const W = p.W || 24, H = p.H || 32;
  const g = new Grid(W, H);
  const hw = p.headW || 10, hh = p.headH || 10, tw = p.torsoW || 8, th = p.torsoH || 9;
  const lw = p.legW || 3, lh = p.legH ?? 6, aw = p.armW || 3, sh = p.noLegs ? 0 : 2;
  const cx = W / 2, by = H - 2;
  const shoesY = by - sh + 1, legY = shoesY - (p.noLegs ? 0 : lh), torsoY = legY - th, headY = torsoY - hh + 1 + (p.headDrop || 0);
  const tx = cx - tw / 2, hx = cx - hw / 2;
  const P = { W, H, cx, by, shoesY, legY, torsoY, headY, tx, hx, tw, th, hw, hh, lw, lh, aw, sleeve: p.sleeve || p.shirt };
  if (p.back) p.back(g, P, p);

  // 다리
  if (!p.noLegs) {
    for (const x of [tx, tx + tw - lw]) {
      if (p.shorts) { g.box(x, legY, lw, 3, p.pants); g.box(x, legY + 3, lw, lh - 3, p.legSkin || p.skin); }
      else g.box(x, legY, lw, lh, p.pants);
    }
    g.box(tx - 1, shoesY, lw + 1, sh, p.shoes);
    g.box(tx + tw - lw, shoesY, lw + 1, sh, p.shoes);
  }
  // 팔 (몸 뒤쪽 먼저)
  const S = P.sleeve;
  const armL = tx - aw, armR = tx + tw;
  const drawArm = (side, pose) => {
    const x = side < 0 ? armL : armR;
    if (pose === 'down') { g.box(x, torsoY + 1, aw, th - 2, S); g.box(x, torsoY + th - 2, aw, 3, p.skin); }
    else if (pose === 'reach') { g.box(x, torsoY - 2, aw, 6, S); g.box(side < 0 ? x - 1 : x + 1, torsoY - 5, aw, 3, p.skin); }
    else if (pose === 'ground') { g.box(x, torsoY + 1, aw, by - torsoY - 2, S); g.box(side < 0 ? x - 2 : x + 1, by - 1, aw + 1, 2, p.skin); }
    else if (pose === 'long') { g.box(x, torsoY + 1, aw, th + 2, S); g.box(x, torsoY + th + 3, aw, 4, p.skin); g.set(x + (side < 0 ? 0 : aw - 1), torsoY + th + 7, shade(p.skin, -0.3)); g.set(x + 1, torsoY + th + 7, shade(p.skin, -0.3)); }
  };
  const arms = p.arms || 'down';
  const [aL, aR] = arms === 'one' ? ['reach', 'down'] : [arms, arms];
  drawArm(-1, aL); drawArm(1, aR);
  // 몸통
  g.box(tx, torsoY, tw, th, p.shirt);
  if (p.belly) g.box(tx + 1, torsoY + th - 3, tw - 2, 3, p.skin);
  if (p.belt) { g.rect(tx, legY - 1, tw, 1, p.belt); g.set(cx - 1, legY - 1, p.buckle || '#d9b24c'); }
  if (p.ragged) for (let i = 0; i < tw; i += 2) g.set(tx + i, torsoY + th - 1, null);
  // 머리
  g.box(hx, headY, hw, hh, p.skin);
  // 얼굴
  const ey = headY + Math.floor(hh * 0.5), lx = hx + 2, rx = hx + hw - 4;
  P.eyes = [];
  const eye = (x, flip) => {
    switch (p.eyes) {
      case 'normal': g.rect(x, ey, 2, 2, INK); g.set(x, ey, '#ffffff'); P.eyes.push([x + 1, ey + 1]); break;
      case 'derp': g.rect(x, ey, 2, 2, WHITE_EYE); g.set(flip ? x : x + 1, flip ? ey : ey + 1, '#2a1e22'); break;
      case 'closed': g.rect(x, ey + 1, 2, 1, INK); break;
      case 'squeeze': g.set(x + (flip ? 1 : 0), ey, INK); g.set(x + (flip ? 0 : 1), ey + 1, INK); g.set(x + (flip ? 1 : 0), ey + 2, INK); g.set(x + (flip ? 0 : 1), ey + 3, '#7fc6f0'); g.set(x + (flip ? 0 : 1), ey + 4, '#7fc6f0'); break;
      case 'glow': g.rect(x, ey, 2, 2, p.eyeColor); g.set(x, ey, shade(p.eyeColor, 0.6)); P.eyes.push([x + 1, ey + 1]); break;
      case 'big': g.rect(x - 1, ey - 1, 3, 3, p.eyeColor || WHITE_EYE); g.set(x, ey, INK); P.eyes.push([x, ey]); break;
    }
  };
  eye(lx, false); eye(rx, true);
  if (p.eyebags) { g.rect(lx, ey + 2, 2, 1, shade(p.skin, -0.18)); g.rect(rx, ey + 2, 2, 1, shade(p.skin, -0.18)); }
  if (p.blush) { g.set(lx - 1, ey + 2, '#e8957f'); g.set(rx + 2, ey + 2, '#e8957f'); }
  const my = ey + 3, mc = '#3b1c22';
  switch (p.mouth) {
    case 'smile': g.set(cx - 2, my, INK); g.rect(cx - 1, my + 1, 2, 1, INK); g.set(cx + 1, my, INK); break;
    case 'flat': g.rect(cx - 1, my, 2, 1, INK); break;
    case 'open': g.rect(cx - 1, my, 2, 2, mc); g.set(cx - 1, my, '#efe9d6'); break;
    case 'scream': g.rect(cx - 2, my, 4, 3, mc); g.rect(cx - 1, my + 2, 2, 1, '#c45a63'); break;
    case 'grin': g.rect(cx - 2, my, 4, 2, mc); g.set(cx - 2, my, '#efe9d6'); g.set(cx, my, '#efe9d6'); break;
    case 'teeth': g.rect(cx - 3, my, 6, 2, mc); for (let i = -3; i < 3; i += 2) g.set(cx + i, my, '#efe9d6'); for (let i = -2; i < 3; i += 2) g.set(cx + i, my + 1, '#efe9d6'); break;
    case 'drool': g.rect(cx - 1, my, 2, 1, mc); g.set(cx, my + 1, '#c9e66a'); g.set(cx, my + 2, '#c9e66a'); break;
  }
  hairFront(g, p, P);
  if (p.front) p.front(g, P, p);
  return { g: g.outline(), P };
}

function hairFront(g, p, P) {
  const { hx, headY: hy, hw, hh, cx } = P, c = p.hair, st = p.hairStyle;
  const fringe = () => { for (let i = 1; i < hw - 1; i += 3) { g.set(hx + i, hy + 2, c); g.set(hx + i + 1, hy + 2, c); } };
  switch (st) {
    case 'short': case 'messy': case 'headband':
      g.box(hx, hy - 1, hw, 3, c); g.rect(hx, hy + 2, 1, 3, shade(c, -0.05)); g.rect(hx + hw - 1, hy + 2, 1, 3, shade(c, -0.2)); fringe();
      if (st === 'messy') { for (const i of [1, 2, 5, 7, 8]) if (i < hw) g.set(hx + i, hy - 2, c); g.set(hx - 1, hy, c); }
      if (st === 'headband') g.rect(hx, hy + 2, hw, 1, p.band);
      break;
    case 'sparse':
      g.rect(hx + 1, hy - 1, 2, 1, c); g.rect(hx + 5, hy - 1, 3, 1, c); g.set(hx + 6, hy - 2, c); g.set(hx + hw - 1, hy, c); g.set(hx + 3, hy, c); break;
    case 'cap':
      g.box(hx, hy - 2, hw, 4, c); g.rect(hx - 1, hy + 2, hw + 2, 1, shade(c, -0.35)); g.set(cx - 1, hy - 1, p.badge || '#e0b84a'); g.set(cx, hy - 1, p.badge || '#e0b84a'); break;
    case 'helmet':
      g.box(hx - 1, hy - 2, hw + 2, 4, c); g.box(hx + 1, hy - 3, hw - 2, 2, c); g.rect(hx - 1, hy + 2, hw + 2, 1, shade(c, -0.3)); g.rect(hx + 1, hy - 3, 2, 1, shade(c, 0.35)); break;
    case 'nightcap':
      g.box(hx, hy - 2, hw, 3, c); g.box(hx + 2, hy - 4, hw - 3, 2, c); g.box(hx + hw - 2, hy - 5, 3, 2, c); g.box(hx + hw, hy - 3, 2, 2, c);
      for (let i = hx; i < hx + hw; i += 2) g.set(i, hy - 1, shade(c, 0.45));
      g.rect(hx - 1, hy + 1, hw + 2, 1, '#eef2fa'); g.box(hx + hw + 1, hy - 2, 2, 2, '#f7f7f2'); break;
    case 'hood':
      g.box(hx - 1, hy - 2, hw + 2, 3, c); g.box(hx - 1, hy + 1, 2, hh - 1, c); g.box(hx + hw - 1, hy + 1, 2, hh - 1, c); g.rect(hx + 1, hy + 1, hw - 2, 1, shade(c, -0.4)); break;
    case 'seaweed':
      g.box(hx, hy - 1, hw, 3, c);
      [[hx - 1, 8], [hx + 1, 5], [hx + 3, 3], [hx + hw - 4, 4], [hx + hw - 2, 6], [hx + hw, 9]].forEach(([x, l], k) => { for (let j = 0; j < l; j++) g.set(x + ((j >> 2) % 2), hy + 1 + j, k % 2 ? shade(c, -0.15) : shade(c, 0.1)); });
      break;
  }
}

// ---------- 탑다운 스프라이트 ----------
function topView(p) {
  const S = p.S || 16, g = new Grid(S, S);
  const cx = S / 2, tw = p.tdTorsoW || 10, th = p.tdTorsoH || 5, hw = p.tdHeadW || 8, hh = p.tdHeadH || 8;
  const ty = Math.round(S * 0.45), hy = ty - hh + 3, hx = cx - hw / 2, tx = cx - tw / 2;
  const P = { S, cx, tw, th, hw, hh, ty, hy, hx, tx };
  if (p.topBack) p.topBack(g, P, p);
  const S2 = p.sleeve || p.shirt, arms = p.arms || 'down';
  // 발
  if (!p.noLegs) { const fw = p.tdFootW || 2; for (const x of [cx - fw - 1, cx + 1]) { g.rect(x, ty + th, fw, 1, p.pants); g.rect(x, ty + th + 1, fw, 1, p.shoes); } }
  // 팔
  const reach = arms === 'reach' || arms === 'one' || arms === 'ground';
  const aw = p.tdArmW || 2, al = arms === 'ground' ? 6 : 4;
  if (reach) {
    for (const [x, r] of [[tx + 1, arms !== 'one'], [tx + tw - 1 - aw, true]]) {
      if (r) { g.box(x, ty + th - 1, aw, al - 2, S2); g.box(x, ty + th - 3 + al, aw, 2, p.skin); }
    }
    if (arms === 'one') { g.box(tx + tw - 1, ty + 1, aw, th, S2); g.rect(tx + tw - 1, ty + th, aw, 1, p.skin); g.set(tx + tw - 1, ty + th, p.skin); }
  } else {
    g.box(tx - 1, ty + 1, aw, th, S2); g.rect(tx - 1, ty + th, aw, 1, p.skin);
    g.box(tx + tw - aw + 1, ty + 1, aw, th, S2); g.rect(tx + tw - aw + 1, ty + th, aw, 1, p.skin);
  }
  // 몸통 (어깨)
  g.box(tx, ty, tw, th, p.shirt);
  if (p.ragged) for (let i = 0; i < tw; i += 2) g.set(tx + i, ty + th - 1, null);
  // 머리
  g.box(hx, hy, hw, hh, p.skin);
  const ey = hy + hh - 2;
  hairTop(g, p, P);
  const ex = [hx + 2, hx + hw - 3];
  P.eyes = [];
  for (const x of ex) {
    if (p.eyes === 'closed') g.set(x, ey, INK);
    else if (p.eyes === 'derp' || p.eyes === 'squeeze') g.set(x, ey, WHITE_EYE);
    else if (p.eyes === 'glow' || p.eyes === 'big') { g.set(x, ey, p.eyeColor || WHITE_EYE); P.eyes.push([x, ey]); }
    else g.set(x, ey, INK);
  }
  if (p.topFront) p.topFront(g, P, p);
  return { g: g.outline(), P };
}

function hairTop(g, p, P) {
  const { hx, hy, hw, hh, cx } = P, c = p.hair, st = p.hairStyle, rows = hh - 3;
  switch (st) {
    case 'short': case 'messy': case 'headband':
      g.box(hx, hy, hw, rows, c); g.set(hx, hy + rows, c); g.set(hx + hw - 1, hy + rows, shade(c, -0.2));
      if (st === 'messy') { g.set(hx + 2, hy - 1, c); g.set(hx + 5, hy - 1, c); g.set(hx - 1, hy + 2, c); }
      if (st === 'headband') g.rect(hx, hy + rows - 1, hw, 1, p.band);
      break;
    case 'sparse': g.rect(hx + 2, hy + 1, 2, 1, c); g.rect(hx + 5, hy + 2, 2, 1, c); g.set(hx + 1, hy + 3, c); break;
    case 'cap': g.box(hx, hy, hw, rows, c); g.rect(hx - 1, hy + rows, hw + 2, 1, shade(c, -0.35)); g.set(cx - 1, hy + rows - 2, p.badge || '#e0b84a'); g.set(cx, hy + rows - 2, p.badge || '#e0b84a'); break;
    case 'helmet': g.box(hx - 1, hy - 1, hw + 2, rows + 1, c); g.rect(hx, hy, 2, 1, shade(c, 0.35)); g.rect(hx - 1, hy + rows, hw + 2, 1, shade(c, -0.3)); break;
    case 'nightcap': g.box(hx, hy, hw, rows, c); for (let i = hx; i < hx + hw; i += 2) g.set(i, hy + 1, shade(c, 0.45)); g.box(hx + hw - 2, hy - 2, 3, 3, '#f7f7f2'); break;
    case 'hood': g.box(hx - 1, hy - 1, hw + 2, rows + 1, c); g.rect(hx - 1, hy + rows, 1, 3, c); g.rect(hx + hw, hy + rows, 1, 3, shade(c, -0.2)); break;
    case 'seaweed': g.box(hx, hy, hw, rows, c); for (const x of [hx - 1, hx + 2, hx + hw - 3, hx + hw]) g.rect(x, hy + rows - 1, 1, 4, shade(c, 0.1)); break;
  }
}

// ---------- 캐릭터 목록 ----------
const CHARS = [
  {
    id: 'player', ko: '주인공', en: 'Survivor', ch: '주인공', desc: '구조대가 올 때까지 100일을 버텨야 하는 생존자. 빨간 스카프가 트레이드마크.', theme: '#2f5d8a', tile: 'street',
    skin: '#f2c9a1', hair: '#3b2a20', hairStyle: 'messy', shirt: '#5f7a3a', pants: '#34486b', shoes: '#2b2b2f', eyes: 'normal', mouth: 'smile', arms: 'down', blush: true, belt: '#3a2c22',
    front: (g, P) => {
      const { tx, tw, torsoY, legY, cx } = P;
      g.rect(cx, torsoY + 2, 1, P.th - 3, shade('#5f7a3a', -0.25));
      g.rect(tx + 1, torsoY + 2, 1, P.th - 3, '#6b4a2b'); g.rect(tx + tw - 2, torsoY + 2, 1, P.th - 3, '#6b4a2b');
      g.box(tx - 1, torsoY + 1, tw + 2, 2, '#c8423a'); g.box(tx + tw - 3, torsoY + 3, 2, 3, '#b33a33');
      g.box(tx + 2, legY - 4, 2, 2, shade('#5f7a3a', -0.12));
    },
    topFront: (g, P) => { g.rect(P.tx + 1, P.ty, P.tw - 2, 1, '#c8423a'); g.set(P.tx + P.tw - 2, P.ty + 1, '#b33a33'); g.set(P.tx + 1, P.ty + 2, '#6b4a2b'); g.set(P.tx + P.tw - 2, P.ty + 2, '#6b4a2b'); },
  },
  {
    id: 'wanderer', ko: '떠돌이', en: 'Wanderer', ch: '1장', desc: '가장 흔한 좀비. 느리고 시야가 좁아서 뒤로 돌아가면 눈치를 못 챈다.', theme: '#4f6b4a', tile: 'street',
    skin: '#9db88a', hair: '#5a4a3a', hairStyle: 'messy', shirt: '#d9d4c5', pants: '#6b5440', shoes: '#3a3330', eyes: 'derp', mouth: 'open', arms: 'reach', eyebags: true, ragged: true,
    front: (g, P) => { const { tx, torsoY } = P; g.set(tx + 2, torsoY + 3, '#9db88a'); g.set(tx + 3, torsoY + 3, '#9db88a'); g.rect(tx + 5, torsoY + 5, 2, 1, '#aaa38d'); g.set(tx + 1, torsoY + 6, '#aaa38d'); g.set(P.tx + 1, P.legY + 2, shade('#6b5440', -0.2)); },
    topFront: (g, P) => { g.set(P.tx + 3, P.ty + 3, '#aaa38d'); },
  },
  {
    id: 'sleeper', ko: '잠꾸러기', en: 'Sleeper', ch: '1장', desc: '바닥에 누워 자고 있다. 가까이서 소리를 내면 깨어나니 살금살금 지나가자.', theme: '#3c4f7a', tile: 'street', zzz: true, tdRotate: true,
    skin: '#a7bd93', hair: '#7f9ed1', hairStyle: 'nightcap', shirt: '#7f9ed1', pants: '#7f9ed1', shoes: '#c9d4e6', eyes: 'closed', mouth: 'open', arms: 'down',
    front: (g, P) => {
      const { tx, tw, torsoY, th, legY, lh, lw } = P, st = '#d3def3';
      for (let i = tx + 1; i < tx + tw - 1; i += 2) g.rect(i, torsoY + 1, 1, th - 2, st);
      for (const x of [tx + 1, tx + tw - lw + 1]) g.rect(x, legY, 1, lh - 1, st);
      for (let i = 0; i < 3; i++) g.set(P.cx - 1, torsoY + 2 + i * 2, '#f2f2f2');
      g.set(P.cx, P.headY + Math.floor(P.hh * 0.5) + 5, '#9fd0ef');
    },
    topFront: (g, P) => { for (let i = P.tx + 1; i < P.tx + P.tw - 1; i += 2) g.rect(i, P.ty + 1, 1, P.th - 2, '#d3def3'); },
  },
  {
    id: 'fat', ko: '뚱보', en: 'Bloater', ch: '2장', desc: '느리지만 무척 단단하다. 바리케이드를 몸으로 밀어서 부순다.', theme: '#6b5a3a', tile: 'street',
    W: 28, torsoW: 14, torsoH: 10, legW: 4, legH: 5, armW: 4, S: 18, tdTorsoW: 14, tdTorsoH: 6, tdArmW: 3, tdFootW: 3,
    skin: '#a6b98c', hair: '#4b3f33', hairStyle: 'sparse', shirt: '#e9e3cf', pants: '#7d6a9a', shoes: '#4a4040', eyes: 'derp', mouth: 'open', arms: 'reach', belly: true, shorts: true, eyebags: true,
    front: (g, P) => { const { tx, torsoY } = P; g.rect(tx + 3, torsoY + 2, 2, 2, '#c9bf9c'); g.set(tx + 9, torsoY + 4, '#c9bf9c'); g.set(P.cx, torsoY + P.th - 2, shade('#a6b98c', -0.3)); },
  },
  {
    id: 'runner', ko: '달리미', en: 'Runner', ch: '3장', desc: '엄청 빠르지만 몸이 약하다. 좁은 통로로 유인해서 상대하자.', theme: '#8a3a35', tile: 'street',
    skin: '#98b48a', hair: '#2f2a26', hairStyle: 'headband', band: '#f2f2f2', shirt: '#c9483e', pants: '#c9483e', shoes: '#f0f0f0', eyes: 'derp', mouth: 'open', arms: 'reach', torsoW: 8,
    front: (g, P) => {
      const { tx, tw, torsoY, th, legY, lh, lw, aw } = P;
      g.rect(P.cx, torsoY + 1, 1, th - 1, '#f2f2f2');
      g.rect(tx - aw, torsoY - 2, 1, 6, '#f2f2f2'); g.rect(tx + tw + aw - 1, torsoY - 2, 1, 6, '#f2f2f2');
      g.rect(tx, legY, 1, lh, '#f2f2f2'); g.rect(tx + tw - 1, legY, 1, lh, '#f2f2f2');
      g.rect(tx - 1, P.shoesY + 1, lw + 1, 1, '#c9483e'); g.rect(tx + tw - lw, P.shoesY + 1, lw + 1, 1, '#c9483e');
    },
    topFront: (g, P) => { g.rect(P.cx, P.ty + 1, 1, P.th - 1, '#f2f2f2'); },
  },
  {
    id: 'screamer', ko: '울보', en: 'Screamer', ch: '3장', desc: '공격은 안 하지만 비명을 질러 주변 좀비를 모두 불러 모은다. 가장 먼저 조용히 처치!', theme: '#5a3f7a', tile: 'street',
    skin: '#a9bd96', hair: '#7a5ba3', hairStyle: 'hood', shirt: '#7a5ba3', pants: '#3c3c48', shoes: '#2e2e36', eyes: 'squeeze', mouth: 'scream', arms: 'reach',
    front: (g, P) => { const { cx, torsoY } = P; g.rect(cx - 2, torsoY + 4, 4, 2, shade('#7a5ba3', -0.25)); g.set(cx - 2, torsoY + 1, '#e9e2f2'); g.set(cx + 1, torsoY + 1, '#e9e2f2'); },
  },
  {
    id: 'plague', ko: '역병쟁이', en: 'Plaguer', ch: '4장', desc: '쓰러지면 독가스가 터진다. 가스를 마시면 감염 수치가 올라가니 멀리서 처치하자.', theme: '#5f6f2a', tile: 'floor', gas: true,
    skin: '#b7c55c', hair: '#5f6a2a', hairStyle: 'sparse', shirt: '#8a7f5e', pants: '#5a5540', shoes: '#3d3a2c', eyes: 'derp', mouth: 'drool', arms: 'reach', torsoW: 10, ragged: true, eyebags: true,
    front: (g, P) => {
      const pus = (x, y) => { g.set(x, y, '#dbe86e'); g.set(x + 1, y, '#a6b33f'); };
      pus(P.hx + 1, P.headY + 2); pus(P.hx + 7, P.headY + 1); pus(P.tx + 2, P.torsoY + 3); pus(P.tx + 6, P.torsoY + 5); pus(P.tx - 2, P.torsoY);
    },
    topFront: (g, P) => { g.set(P.hx + 2, P.hy + 2, '#dbe86e'); g.set(P.tx + 2, P.ty + 2, '#dbe86e'); g.set(P.tx + 7, P.ty + 3, '#dbe86e'); },
  },
  {
    id: 'police', ko: '경찰 좀비', en: 'Riot Cop', ch: '5장', desc: '방탄조끼 때문에 앞에서는 공격이 잘 안 먹힌다. 뒤로 돌아가 노리자.', theme: '#24365e', tile: 'floor',
    skin: '#93ad86', hair: '#24365e', hairStyle: 'cap', shirt: '#33497a', pants: '#24365e', shoes: '#1d1d22', eyes: 'derp', mouth: 'flat', arms: 'reach', belt: '#1d1d22', eyebags: true,
    front: (g, P) => { const { tx, tw, torsoY, th } = P; g.box(tx + 1, torsoY + 1, tw - 2, th - 3, '#2a2e38'); g.set(tx + 2, torsoY + 2, '#e0b84a'); g.rect(tx + 2, torsoY + 4, tw - 4, 1, '#d8d8d8'); },
    topFront: (g, P) => { g.box(P.tx + 1, P.ty + 1, P.tw - 2, P.th - 1, '#2a2e38'); },
  },
  {
    id: 'giant', ko: '거인', en: 'Brute', ch: '5장 · 중간 보스', desc: '50일째 밤에 나타나는 중간 보스. 돌진을 피하면 벽에 부딪혀 잠깐 기절한다.', theme: '#7a3a2a', tile: 'street', boss: true,
    W: 34, H: 40, headW: 10, headH: 9, torsoW: 16, torsoH: 13, legW: 5, legH: 8, armW: 5, S: 26, tdTorsoW: 18, tdTorsoH: 8, tdHeadW: 8, tdArmW: 4, tdFootW: 3,
    skin: '#7f9a6d', hair: '#f2b632', hairStyle: 'helmet', shirt: '#ef7d2a', sleeve: '#7f9a6d', pants: '#4a4f63', shoes: '#3b3026', eyes: 'glow', eyeColor: '#ff5a4a', mouth: 'teeth', arms: 'down', belt: '#2d2a28',
    front: (g, P) => {
      const { tx, tw, torsoY, th } = P;
      g.rect(tx, torsoY + 4, tw, 2, '#ecebc6'); g.rect(tx + 3, torsoY, 2, th, '#ecebc6'); g.rect(tx + tw - 5, torsoY, 2, th, '#ecebc6');
      g.box(tx - P.aw - 1, torsoY + th - 3, P.aw + 2, 4, '#7f9a6d'); g.box(tx + tw - 1, torsoY + th - 3, P.aw + 2, 4, '#7f9a6d');
      g.set(P.cx - 3, P.headY + 2, shade('#7f9a6d', -0.3)); g.set(P.cx - 2, P.headY + 3, shade('#7f9a6d', -0.3));
    },
    topFront: (g, P) => { g.rect(P.tx, P.ty + 3, P.tw, 1, '#ecebc6'); },
  },
  {
    id: 'crawler', ko: '기어다니미', en: 'Crawler', ch: '6장', desc: '낮고 작아서 잘 안 보인다. 환풍구로 다니니 기어가는 소리에 귀 기울이자.', theme: '#4a4a3a', tile: 'floor',
    skin: '#a1aa8e', hair: '#4a4038', hairStyle: 'sparse', shirt: '#b59a7a', pants: '#5a4b3a', shoes: '#333', eyes: 'big', eyeColor: '#f4f0cf', mouth: 'open', arms: 'ground', noLegs: true, torsoH: 6, ragged: true, headDrop: 0,
    front: (g, P) => { g.set(P.tx + 2, P.torsoY + 2, shade('#b59a7a', -0.25)); g.set(P.tx + 5, P.torsoY + 3, shade('#b59a7a', -0.25)); },
  },
  {
    id: 'fog', ko: '안개쟁이', en: 'Fogwalker', ch: '7장', desc: '안개 낀 날에만 나타나고 거의 투명하다. 손전등을 비추면 모습이 드러난다.', theme: '#4a6a7a', tile: 'street', alpha: 0.72, glow: true,
    skin: '#d6e4ea', hair: '#b8ccd6', hairStyle: 'sparse', shirt: '#c4d6de', pants: '#c4d6de', shoes: '#c4d6de', eyes: 'glow', eyeColor: '#7fe8ff', mouth: 'flat', arms: 'reach', legH: 6,
    front: (g, P) => { const { tx, tw, legY } = P; g.rect(tx, legY, tw, 7, '#c4d6de'); for (let i = 0; i < tw; i += 2) g.set(tx + i, legY + 7, '#dbe8ee'); g.set(tx - 2, legY + 5, '#e3eef2'); g.set(tx + tw + 1, legY + 3, '#e3eef2'); },
  },
  {
    id: 'drowned', ko: '물귀신', en: 'Drowned', ch: '7장', desc: '항구 물가에 숨어 있다가 다가오면 끌어당긴다. 물가에서는 조심!', theme: '#2f5f6a', tile: 'dock',
    skin: '#6f9fa0', hair: '#3f6b3a', hairStyle: 'seaweed', shirt: '#e8eef2', pants: '#3d4d63', shoes: '#6f9fa0', eyes: 'derp', mouth: 'open', arms: 'reach',
    front: (g, P) => {
      const { tx, tw, torsoY, th } = P;
      for (let y = torsoY + 1; y < torsoY + th; y += 2) g.rect(tx, y, tw, 1, '#2c4a7a');
      g.set(tx + 2, P.legY + 3, '#9fd3e6'); g.set(tx + tw + 2, torsoY + 6, '#9fd3e6');
      g.box(P.hx + P.hw - 3, P.headY - 3, 2, 2, '#e8784a'); g.set(P.hx + P.hw - 4, P.headY - 2, '#e8784a'); g.set(P.hx + P.hw - 1, P.headY - 2, '#e8784a');
    },
    topFront: (g, P) => { for (let y = P.ty + 1; y < P.ty + P.th; y += 2) g.rect(P.tx, y, P.tw, 1, '#2c4a7a'); g.set(P.hx + 5, P.hy + 1, '#e8784a'); },
  },
  {
    id: 'leader', ko: '무리 대장', en: 'Horde King', ch: '8장', desc: '좀비 무리를 이끈다. 라바콘 왕관이 표시. 대장을 쓰러뜨리면 무리가 흩어진다.', theme: '#7a2a3a', tile: 'street',
    skin: '#9cb38a', hair: '#3a3a3a', hairStyle: 'short', shirt: '#3a3f4f', pants: '#2f3340', shoes: '#1d1d22', eyes: 'derp', mouth: 'grin', arms: 'one',
    back: (g, P) => { g.box(P.tx - 2, P.torsoY, P.tw + 4, P.th + P.lh - 1, '#b5363b'); for (let i = 0; i < P.tw + 4; i += 2) g.set(P.tx - 2 + i, P.torsoY + P.th + P.lh - 1, '#8a2a2e'); },
    front: (g, P) => {
      const { cx, torsoY, th, headY } = P;
      g.rect(cx - 1, torsoY, 2, 2, '#efefef'); g.rect(cx - 1, torsoY + 1, 1, th - 3, '#c43a3a'); g.rect(cx, torsoY + 1, 1, th - 3, '#a33030');
      g.box(cx - 4, headY - 2, 8, 2, '#f07a2a'); g.box(cx - 3, headY - 4, 6, 2, '#f7f2ea'); g.box(cx - 2, headY - 6, 4, 2, '#f07a2a'); g.box(cx - 1, headY - 7, 2, 1, '#f07a2a');
    },
    topBack: (g, P) => { g.box(P.tx - 1, P.ty - 3, P.tw + 2, 5, '#b5363b'); },
    topFront: (g, P) => { g.box(P.cx - 3, P.hy + 1, 6, 4, '#f07a2a'); g.rect(P.cx - 2, P.hy + 2, 4, 2, '#f7f2ea'); g.rect(P.cx - 1, P.hy + 2, 2, 2, '#f07a2a'); },
  },
  {
    id: 'soldier', ko: '군인 좀비', en: 'Soldier', ch: '9장', desc: '단단하고 빠르다. 대신 쓰러뜨리면 수류탄 같은 귀한 물자를 떨어뜨린다.', theme: '#4a5a2a', tile: 'street',
    skin: '#8aa47e', hair: '#55623e', hairStyle: 'helmet', shirt: '#5d6b3f', pants: '#5d6b3f', shoes: '#2f2a22', eyes: 'derp', mouth: 'flat', arms: 'reach', belt: '#3a3424',
    front: (g, P) => {
      const r = rng(7), { tx, tw, torsoY, th, legY, lh } = P;
      for (let k = 0; k < 14; k++) { const x = tx + Math.floor(r() * tw), y = torsoY + 1 + Math.floor(r() * (th + lh - 2)); g.set(x, y, r() < 0.5 ? '#3f4a2a' : '#7a7a52'); }
      for (let i = 0; i < 6; i++) g.set(tx + 1 + i, torsoY + 1 + i, i % 2 ? '#d4b14a' : '#6b5a2e');
    },
    topFront: (g, P) => { for (let i = 0; i < 5; i++) g.set(P.tx + 2 + i * 1.5, P.ty + 1 + (i % 3), i % 2 ? '#3f4a2a' : '#7a7a52'); },
  },
  {
    id: 'lurker', ko: '잠복꾼', en: 'Lurker', ch: '9장', desc: '벽과 같은 색으로 붙어 가만히 있다가 덮친다. 시야가 매우 넓으니 소리로 찾아내자.', theme: '#4a4a4a', tile: 'floor',
    skin: '#8a8f86', hair: '#555', hairStyle: 'none', shirt: '#6e6a64', pants: '#55524c', shoes: '#8a8f86', eyes: 'big', eyeColor: '#f2d94a', mouth: 'grin', arms: 'long', torsoW: 6, armW: 2, headDrop: 2, legH: 5,
    front: (g, P) => { g.set(P.hx + 1, P.headY + 1, shade('#8a8f86', -0.2)); g.set(P.hx + 6, P.headY + 2, shade('#8a8f86', -0.2)); },
  },
  {
    id: 'mutant', ko: '변이체', en: 'The Mutant', ch: '10장 · 최종 보스', desc: '100일째 밤의 최종 보스. 체력이 줄 때마다 모습이 바뀐다. 동료와 은신처 방어 시설을 모두 동원하자.', theme: '#5a1f4a', tile: 'street', boss: true, glow: true,
    W: 38, H: 44, headW: 14, headH: 12, torsoW: 16, torsoH: 13, legW: 5, legH: 8, armW: 5, S: 28, tdTorsoW: 18, tdTorsoH: 8, tdHeadW: 10, tdHeadH: 9, tdArmW: 4, tdFootW: 3,
    skin: '#9a5f8f', hair: '#3a2f3f', hairStyle: 'none', shirt: '#7a4a72', sleeve: '#9a5f8f', pants: '#3a2f3f', shoes: '#5a3a52', eyes: 'glow', eyeColor: '#ffd84a', mouth: 'teeth', arms: 'reach', ragged: true,
    front: (g, P) => {
      const { tx, tw, torsoY, th, headY, hx, hw, cx } = P;
      const ey = headY + 6;
      for (const [x, y] of [[cx - 1, headY + 2], [hx + 1, headY + 3], [hx + hw - 2, headY + 3]]) { g.set(x, y, '#ffd84a'); g.set(x + 1, y, '#c99a2a'); P.eyes.push([x, y]); }
      for (const [x, y] of [[tx + 3, torsoY + 2], [tx + 4, torsoY + 3], [tx + 4, torsoY + 4], [tx + 11, torsoY + 5], [tx + 12, torsoY + 6], [tx + 7, torsoY + 8], [tx + 8, torsoY + 9]]) g.set(x, y, '#ff7ad9');
      for (const x of [tx - 2, tx, tx + tw - 1, tx + tw + 1]) { g.box(x, torsoY - 2, 2, 2, '#e9dcc4'); g.set(x, torsoY - 3, '#f4ecdc'); }
      g.box(tx + tw + 2, torsoY + 4, 4, 6, '#9a5f8f'); g.box(tx + tw + 3, torsoY + 10, 4, 3, '#b87aa8');
      for (let i = 0; i < 3; i++) g.set(tx + tw + 3 + i, torsoY + 13, '#e9dcc4');
      g.set(hx + 3, ey + 5, '#ff7ad9'); g.set(hx + hw - 4, ey + 5, '#ff7ad9');
    },
    topFront: (g, P) => { for (const x of [P.tx, P.tx + P.tw - 2]) g.box(x, P.ty - 1, 2, 2, '#e9dcc4'); g.set(P.cx, P.hy + 2, '#ffd84a'); P.eyes.push([P.cx, P.hy + 2]); g.set(P.tx + 4, P.ty + 3, '#ff7ad9'); g.set(P.tx + 12, P.ty + 4, '#ff7ad9'); },
  },
];

// ---------- 그리기 ----------
function drawGrid(ctx, g, ox, oy, s, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const c = g.get(x, y); if (c) { ctx.fillStyle = c; ctx.fillRect(ox + x * s, oy + y * s, s, s); } }
  ctx.restore();
}

function glowAt(ctx, x, y, r, color) {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color + 'cc'); gr.addColorStop(1, color + '00');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function wrapText(ctx, text, x, y, maxW, lh) {
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = ch === ' ' ? '' : ch; }
    else line += ch;
  }
  if (line) ctx.fillText(line, x, y);
}

function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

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

function renderScene(sprites) {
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
  out['sheet.png'] = renderSheet(cards, games).toDataURL('image/png');
  return out;
};
