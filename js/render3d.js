// OUTLIVE 100 — 1인칭 3D 화면 (Three.js WebGPU 렌더러, 안 되면 WebGL2로 자동 전환)
// 깜빡임 방지: 역방향 깊이 버퍼 + near 0.1 / far 260 + 같은 높이에 겹치는 면 없음(바닥 위 얇은 것은 depthWrite 끄기)
import * as THREE from '../lib/three/three.webgpu.js';
import { TILE, MAP, STRUCTS, BUILD_R, MAX_LAMPS, ROLES, LEGENDS } from './data.js';
import { G, GEN, stat, genLightR, curW, LAMP_R, EYE, viewFov, aimDir } from './game.js';
import { vm, initVM, vmResize, updateVM } from './viewmodel.js';
import { CENTER } from './world.js';

const U = 1 / TILE;                        // 픽셀 → 3D 단위 (한 칸 = 1)
const FLOOD_H = 6.0;                       // 탐조등 빛이 나오는 높이 (탑 바닥판 바로 아래)
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
import { VB, col, shadeC } from './vox.js';
export const view = { W: 1, H: 1, ready: false, backend: '' };

let renderer, scene, camera, canvas;
const L = {};      // 조명
const M = {};      // 공용 재료
const dyn = {};    // 매 프레임 바뀌는 것들
let staticGroup = null, structGroup = null, builtWorldVer = -1, builtStructVer = -1;
const camPos = new THREE.Vector3(CENTER * U, 30, CENTER * U + 20), camLook = new THREE.Vector3(CENTER * U, 0, CENTER * U);

// ---------- 시작 ----------
export async function initRender(cv) {
  canvas = cv;
  renderer = new THREE.WebGPURenderer({ canvas, antialias: true, reversedDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  await renderer.init();
  view.backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
  window.__R = { L, M, dyn, vm, get camera() { return camera; }, get scene() { return scene; } };
  scene = new THREE.Scene();
  scene.background = col('#05060c');
  scene.fog = new THREE.Fog(col('#05060c'), 22, 58);
  camera = new THREE.PerspectiveCamera(75, 1, 0.1, 260);
  makeMaterials(); makeLights(); makeDynamic(); initVM();
  resize();
  view.ready = true;
}
export function resize() {
  if (!renderer) return;
  const W = innerWidth, H = innerHeight, mobile = Math.min(W, H) < 700;
  view.W = W; view.H = H;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix(); vmResize(W / H);
}

function makeMaterials() {
  M.vox = new THREE.MeshLambertMaterial({ vertexColors: true });
  M.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  M.char = new THREE.MeshLambertMaterial({ color: 0xffffff });
  M.basic = new THREE.MeshBasicMaterial({ color: 0xffffff });
  M.item = new THREE.MeshBasicMaterial({ color: 0xffffff });
  M.decal = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  M.add = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  // 건물 벽: 창문 그림 + 밤에 켜진 창문
  const { tex, emi } = facadeTextures();
  M.facade = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex, emissiveMap: emi, emissive: col('#ffd890'), emissiveIntensity: 0 });
}
function facadeTextures() {
  const S = 512, cell = 64, c = document.createElement('canvas'); c.width = c.height = S;
  const e = document.createElement('canvas'); e.width = e.height = S;
  const g = c.getContext('2d'), ge = e.getContext('2d');
  g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, S, S);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = i * cell, y = j * cell;
    g.fillStyle = '#d0d0d0'; g.fillRect(x, y + cell - 6, cell, 6);           // 층 구분선
    g.fillStyle = '#2a3140'; g.fillRect(x + 14, y + 14, cell - 28, cell - 30); // 창문
    g.fillStyle = '#4a5468'; g.fillRect(x + 14, y + 14, cell - 28, 6);
    g.fillStyle = '#bdbdbd'; g.fillRect(x + 12, y + cell - 18, cell - 24, 4);  // 창틀
    if (hash(i, j, 77) < 0.28) { ge.fillStyle = hash(i, j, 5) < 0.5 ? '#ffd890' : '#ffb860'; ge.fillRect(x + 14, y + 14, cell - 28, cell - 30); }
  }
  const mk = cv => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { tex: mk(c), emi: mk(e) };
}

function makeLights() {
  L.amb = new THREE.AmbientLight(col('#8090c0'), 0.2); scene.add(L.amb);
  L.hemi = new THREE.HemisphereLight(col('#9fb7ff'), col('#2a2a30'), 0.3); scene.add(L.hemi);
  L.sun = new THREE.DirectionalLight(col('#fff2dc'), 0); L.sun.castShadow = true;
  L.sun.shadow.mapSize.set(2048, 2048); const sc = L.sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 120;
  L.sun.shadow.bias = -0.0006; L.sun.shadow.normalBias = 0.03;
  scene.add(L.sun, L.sun.target);
  // 탐조등: 위에서 아래로 비추는 큰 스포트라이트 (그림자 있음)
  L.flood = new THREE.SpotLight(col('#ffe2a8'), 0, 0, 0.6, 0.35, 0); L.flood.castShadow = true;
  L.flood.shadow.mapSize.set(1024, 1024); L.flood.shadow.bias = -0.0008; L.flood.shadow.normalBias = 0.04; L.flood.shadow.camera.near = 2; L.flood.shadow.camera.far = 30;
  L.flood.position.set(CENTER * U, FLOOD_H, CENTER * U); L.flood.target.position.set(CENTER * U, 0, CENTER * U);
  scene.add(L.flood, L.flood.target);
  // 손전등
  L.torch = new THREE.SpotLight(col('#fff6e0'), 0, 30, 0.42, 0.55, 1);
  scene.add(L.torch, L.torch.target);
  // 총구 불빛, 폭발 불빛, 조명탑 불빛 (개수가 바뀌면 셰이더를 다시 만들어서 미리 정해 둠)
  L.muzzle = new THREE.PointLight(col('#ffcf7a'), 0, 8, 1.2); scene.add(L.muzzle);
  L.booms = [0, 1].map(() => { const l = new THREE.PointLight(col('#ff9a4a'), 0, 12, 1.2); scene.add(l); return l; });
  L.lamps = Array.from({ length: MAX_LAMPS }, () => { const l = new THREE.PointLight(col('#ffe0a0'), 0, LAMP_R * U * 1.9, 1); scene.add(l); return l; });
}

// ---------- 정적인 도시 (지도 바뀔 때 한 번 만들기) ----------
function mesh(geo, mat, shadow = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
// WebGPU는 크기 0인 버퍼를 못 만들어요: 빈 묶음은 아예 넣지 않기
function addVB(group, vb, mat, shadow = true) { if (vb.p.length) group.add(mesh(vb.geometry(), mat, shadow)); }

function buildCity() {
  if (staticGroup) { scene.remove(staticGroup); staticGroup.traverse(o => o.geometry?.dispose()); }
  staticGroup = new THREE.Group(); scene.add(staticGroup);
  const w = G.world;
  // 바닥: 지도 그림 한 장 (도로·인도·광장)
  const tex = new THREE.CanvasTexture(w.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(MAP, MAP), new THREE.MeshLambertMaterial({ map: tex }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(MAP / 2, 0, MAP / 2); ground.receiveShadow = true;
  staticGroup.add(ground);
  // 바깥 바닥 (지도 끝 너머)
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(MAP * 4, MAP * 4), new THREE.MeshLambertMaterial({ color: col('#1c1c22') }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(MAP / 2, -0.05, MAP / 2); staticGroup.add(outer);

  // 건물: 벽(창문 그림) + 지붕
  const walls = new VB(), roofs = new VB(), vox = new VB(), glow = new VB();
  const seen = new Set();
  for (let k = 0; k < w.roof.length; k++) {
    const R = w.roof[k]; if (!R) continue;
    const key = R.x + ',' + R.y; if (seen.has(key)) continue; seen.add(key);
    const ring = Math.floor(Math.max(Math.abs(Math.floor(R.x / 12) - 4.5), Math.abs(Math.floor(R.y / 12) - 4.5)));
    const hr = hash(R.x, R.y, 3), H = [0, 2.4 + hr * 1.4, 4 + hr * 5, 3 + hr * 2.5, 2.2 + hr * 2][ring] || 3;
    const c = col(R.c), x0 = R.x, z0 = R.y, x1 = R.x + R.w, z1 = R.y + R.h;
    const wc = shadeC(c, 0.25);
    const face = (a, b, n, len) => walls.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]], n, n[0] ? shadeC(wc, -0.12) : wc, [[0, 0], [len / 8, 0], [len / 8, H / 8], [0, H / 8]]);
    face([x0, z1], [x1, z1], [0, 0, 1], R.w); face([x1, z0], [x0, z0], [0, 0, -1], R.w);
    face([x1, z1], [x1, z0], [1, 0, 0], R.h); face([x0, z0], [x0, z1], [-1, 0, 0], R.h);
    roofs.quad([x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0], [0, 1, 0], shadeC(c, -0.15));
    // 옥상 난간·환풍기·물탱크
    const rim = shadeC(c, -0.3);
    vox.box((x0 + x1) / 2, H, z0 + 0.08, R.w, 0.25, 0.16, rim, 0, { noBottom: true }); vox.box((x0 + x1) / 2, H, z1 - 0.08, R.w, 0.25, 0.16, rim, 0, { noBottom: true });
    vox.box(x0 + 0.08, H, (z0 + z1) / 2, 0.16, 0.25, R.h - 0.32, rim, 0, { noBottom: true }); vox.box(x1 - 0.08, H, (z0 + z1) / 2, 0.16, 0.25, R.h - 0.32, rim, 0, { noBottom: true });
    if (hash(R.x, R.y, 9) < 0.6) vox.box(x0 + 1.3, H, z0 + 1.3, 1, 0.6, 0.8, '#6a6a72', 0, { noBottom: true });
    if (hash(R.x, R.y, 11) < 0.35 && R.w > 3) { vox.box(x1 - 1.4, H, z1 - 1.4, 0.9, 1.1, 0.9, '#8a7a6a', 0, { noBottom: true }); }
    // 1층 문
    vox.box(x0 + R.w / 2, 0, z1 + 0.04, 0.8, 1.1, 0.08, '#3a2a20', 0, { noBottom: true });
  }
  addVB(staticGroup, walls, M.facade); addVB(staticGroup, roofs, M.vox);
  // 소품
  for (const p of w.props) {
    const x = p.tx, z = p.ty;
    if (p.type === 'car') {
      const c = col(p.col), r = (hash(x, z, 2) - 0.5) * 0.3;
      vox.box(x + 1, 0.18, z + 0.5, 1.85, 0.45, 0.9, c, r);
      vox.box(x + 0.95, 0.63, z + 0.5, 0.95, 0.38, 0.8, '#2a3a4a', r, { top: shadeC(c, -0.05), noBottom: true });
      for (const [dx, dz] of [[0.45, 0.05], [1.55, 0.05], [0.45, 0.95], [1.55, 0.95]]) vox.box(x + dx, 0, z + dz, 0.32, 0.32, 0.12, '#1a1a1e', r, { noBottom: true });
      glow.box(x + 1.93, 0.36, z + 0.25, 0.04, 0.1, 0.16, '#fff2c0', 0, { noBottom: true }); glow.box(x + 1.93, 0.36, z + 0.75, 0.04, 0.1, 0.16, '#fff2c0', 0, { noBottom: true });
    } else if (p.type === 'tree') {
      const g = p.v < 0.5 ? '#3f6a32' : '#4a7a3a', s = 0.85 + p.v * 0.4;
      vox.box(x + 0.5, 0, z + 0.5, 0.22, 1.0 * s, 0.22, '#5a3a24', 0, { noBottom: true });
      vox.box(x + 0.5, 0.9 * s, z + 0.5, 1.25 * s, 0.95 * s, 1.25 * s, g);
      vox.box(x + 0.5, 1.85 * s, z + 0.5, 0.75 * s, 0.55 * s, 0.75 * s, shadeC(col(g), 0.12));
    } else if (p.type === 'sandbag') {
      for (let r = 0; r < 2; r++) vox.box(x + 0.5, r * 0.28, z + 0.5, 0.96 - r * 0.12, 0.28, 0.9 - r * 0.12, r ? '#c2ae84' : '#a8946a', r * 0.06, { noBottom: !r });
    } else if (p.type === 'tent') {
      vox.box(x + 1, 0, z + 1, 1.8, 0.7, 1.8, '#4f5a36', 0, { noBottom: true });
      vox.box(x + 1, 0.7, z + 1, 1.3, 0.45, 1.8, '#5d6a40', 0, { noBottom: true });
      vox.box(x + 1, 1.15, z + 1, 0.6, 0.3, 1.8, '#6b7a4a', 0, { noBottom: true });
      vox.box(x + 1, 0, z + 1.91, 0.5, 0.6, 0.02, '#1a1a14', 0, { noBottom: true });
    } else if (p.type === 'gen') {
      // 발전기 + 탐조등 탑
      const cx = CENTER * U, cz = CENTER * U;
      vox.box(cx - 0.35, 0, cz + 0.35, 1.2, 0.8, 0.9, '#c8a030');
      vox.box(cx - 0.35, 0.8, cz + 0.35, 1.0, 0.12, 0.7, '#3a3a40', 0, { noBottom: true });
      vox.box(cx - 0.75, 0.25, cz + 0.81, 0.3, 0.3, 0.04, '#2a2a30', 0, { noBottom: true });
      for (const [dx, dz] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) vox.box(cx + dx, 0, cz + dz, 0.14, 6.2, 0.14, '#5a5a62', 0, { noBottom: true });
      for (const h of [2, 4]) { vox.box(cx, h, cz - 0.75, 1.5, 0.1, 0.1, '#4a4a52', 0, { noBottom: true }); vox.box(cx, h, cz + 0.75, 1.5, 0.1, 0.1, '#4a4a52', 0, { noBottom: true }); }
      vox.box(cx, 6.2, cz, 2.0, 0.18, 2.0, '#4a4a52');
    }
  }
  // 잔해·외벽
  for (let ty = 0; ty < MAP; ty++) for (let tx = 0; tx < MAP; tx++) {
    if (w.get(tx, ty) !== 6) continue;
    const edge = tx < 2 || ty < 2 || tx >= MAP - 2 || ty >= MAP - 2;
    if (edge) { vox.box(tx + 0.5, 0, ty + 0.5, 1, 2.2 + hash(tx, ty, 1) * 0.6, 1, hash(tx, ty) < 0.5 ? '#4a4a52' : '#55555e', 0, { noBottom: true }); continue; }
    for (let k = 0; k < 3; k++) { const s = 0.35 + hash(tx, ty, k) * 0.45; vox.box(tx + 0.2 + hash(tx, ty, k + 3) * 0.6, 0, ty + 0.2 + hash(tx, ty, k + 6) * 0.6, s, 0.25 + hash(tx, ty, k + 9) * 0.8, s * 0.9, k % 2 ? '#5a5a62' : '#6c6c76', hash(tx, ty, k + 12) * 3, { noBottom: true }); }
  }
  // 가로등 (빛은 없음, 장식)
  for (let by = 0; by < 10; by++) for (let bx = 0; bx < 10; bx++) {
    if (hash(bx, by, 21) < 0.5) continue;
    const x = bx * 12 + 4 - 0.3, z = by * 12 + 4 - 0.3;
    if (Math.abs(x - 62) < 11 && Math.abs(z - 62) < 11) continue;
    vox.box(x, 0, z, 0.12, 2.6, 0.12, '#3a3a42', 0, { noBottom: true }); vox.box(x + 0.3, 2.5, z, 0.6, 0.08, 0.12, '#3a3a42', 0, { noBottom: true });
  }
  addVB(staticGroup, vox, M.vox); addVB(staticGroup, glow, M.glow, false);
  builtWorldVer = G.worldVer;
}

// 설치물 (지을 때마다 다시 만들기). 포탑 머리·조명은 따로 움직임
function buildStructs() {
  if (structGroup) { scene.remove(structGroup); structGroup.traverse(o => o.geometry?.dispose()); }
  structGroup = new THREE.Group(); scene.add(structGroup);
  const vox = new VB(), glow = new VB();
  for (const s of (G.run?.structs || [])) {
    const x = s.tx + 0.5, z = s.ty + 0.5;
    if (s.type === 'barricade') {
      vox.box(x - 0.42, 0, z, 0.14, 1.05, 0.14, '#5a4128', 0, { noBottom: true }); vox.box(x + 0.42, 0, z, 0.14, 1.05, 0.14, '#5a4128', 0, { noBottom: true });
      vox.box(x, 0, z - 0.32, 0.14, 0.9, 0.14, '#5a4128', 0, { noBottom: true }); vox.box(x, 0, z + 0.32, 0.14, 0.9, 0.14, '#5a4128', 0, { noBottom: true });
      [0.18, 0.48, 0.78].forEach((h, i) => { vox.box(x, h, z - 0.08 + i * 0.04, 1.0, 0.17, 0.1, i % 2 ? '#8a6a44' : '#9a7a50', (i - 1) * 0.06); vox.box(x - 0.08 + i * 0.04, h + 0.05, z, 0.1, 0.15, 0.95, i % 2 ? '#9a7a50' : '#7a5a38', (i - 1) * 0.05); });
    } else if (s.type === 'spikes') {
      vox.box(x, 0, z, 0.92, 0.07, 0.92, '#3a3a40', 0, { noBottom: true });
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) vox.box(x - 0.3 + i * 0.3, 0.07, z - 0.3 + j * 0.3, 0.07, 0.32, 0.07, '#c0c0c8', 0.78, { noBottom: true });
    } else if (s.type === 'turret') {
      vox.box(x, 0, z, 0.8, 0.35, 0.8, '#4a4f58', 0, { noBottom: true }); vox.box(x, 0.35, z, 0.3, 0.3, 0.3, '#3a3a42', 0, { noBottom: true });
      for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) vox.box(x + dx, 0.35, z + dz, 0.12, 0.06, 0.12, '#ffd84a', 0, { noBottom: true });
    } else if (s.type === 'lamp') {
      vox.box(x, 0, z, 0.5, 0.2, 0.5, '#3a3a42', 0, { noBottom: true }); vox.box(x, 0.2, z, 0.14, 2.4, 0.14, '#4a4a52', 0, { noBottom: true });
      vox.box(x, 2.55, z, 0.6, 0.12, 0.6, '#3a3a42', 0, { noBottom: true }); glow.box(x, 2.42, z, 0.45, 0.13, 0.45, '#fff0b0', 0);
    } else if (s.type === 'mine') {
      vox.box(x, 0, z, 0.46, 0.08, 0.46, '#3f4a2a', 0.4, { noBottom: true }); glow.box(x, 0.08, z, 0.08, 0.04, 0.08, '#ff3a2a', 0, { noBottom: true });
    }
  }
  addVB(structGroup, vox, M.vox); addVB(structGroup, glow, M.glow, false);
  builtStructVer = G.structVer;
}

// ---------- 움직이는 것들 (인스턴싱) ----------
function inst(geo, mat, n, shadow = false) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const c = new THREE.Color(1, 1, 1); for (let i = 0; i < n; i++) m.setColorAt(i, c);
  m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = false; m.count = 0;
  scene.add(m); return m;
}
const box = (sx, sy, sz, ox = 0, oy = 0, oz = 0) => new THREE.BoxGeometry(sx, sy, sz).translate(ox, oy, oz);
const MAXC = 320;
const PARTS = ['legL', 'legR', 'body', 'head', 'hair', 'armL', 'armR', 'eyes', 'tool'];
function makeDynamic() {
  // 사람 모양 블록 캐릭터
  const g = {
    legL: box(0.16, 0.42, 0.18, 0, -0.21, 0), legR: box(0.16, 0.42, 0.18, 0, -0.21, 0),
    body: box(0.42, 0.42, 0.26, 0, 0.21, 0), head: box(0.34, 0.32, 0.32, 0, 0.16, 0), hair: box(0.36, 0.1, 0.34, 0, 0.05, -0.01),
    armL: box(0.13, 0.4, 0.13, 0, -0.2, 0), armR: box(0.13, 0.4, 0.13, 0, -0.2, 0),
    eyes: box(0.24, 0.06, 0.02, 0, 0, 0), tool: box(0.08, 0.1, 0.42, 0, 0, 0.21),
  };
  dyn.c = {};
  for (const k of PARTS) dyn.c[k] = inst(g[k], k === 'eyes' ? M.basic : M.char, MAXC, k !== 'eyes');
  // 뼈대 (부품 위치 계산용)
  const root = new THREE.Object3D(), o = {};
  for (const k of PARTS) { o[k] = new THREE.Object3D(); root.add(o[k]); }
  o.legL.position.set(-0.1, 0.42, 0); o.legR.position.set(0.1, 0.42, 0);
  o.body.position.set(0, 0.42, 0); o.head.position.set(0, 0.84, 0); o.hair.position.set(0, 1.16, 0);
  o.armL.position.set(-0.28, 0.8, 0); o.armR.position.set(0.28, 0.8, 0); o.eyes.position.set(0, 1.03, 0.165); o.tool.position.set(0.16, 0.66, 0.12);
  dyn.rig = { root, o };
  // 그 밖의 것들
  dyn.bul = inst(box(1, 1, 1), M.basic, 900);
  dyn.par = inst(box(1, 1, 1), M.basic, 1400);
  dyn.item = inst(box(0.24, 0.24, 0.24), M.item, 400);
  dyn.decal = inst(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2), M.decal, 220);
  dyn.decal.renderOrder = -1;
  dyn.turret = inst(box(0.42, 0.26, 0.42, 0, 0.13, 0), M.char, 80, true);
  dyn.turretGun = inst(box(0.1, 0.1, 0.55, 0, 0, 0.3), M.char, 80, true);
  dyn.glowS = inst(new THREE.SphereGeometry(1, 12, 8), M.add, 24);
  dyn.ring = inst(new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2), M.add, 8);
  // 탐조등 머리와 빛기둥
  dyn.head = new THREE.Group();
  const hb = new THREE.Mesh(box(1.1, 0.55, 1.1), new THREE.MeshLambertMaterial({ color: col('#3a3a42') })); hb.castShadow = true;
  const lens = new THREE.Mesh(box(0.9, 0.06, 0.9, 0, -0.3, 0), new THREE.MeshBasicMaterial({ color: col('#fff4c8') }));
  dyn.lens = lens; dyn.head.add(hb, lens); dyn.head.position.set(CENTER * U, 6.75, CENTER * U); scene.add(dyn.head);
  dyn.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 1, 1, 32, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: col('#ffe8b0'), transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  dyn.beam.position.set(CENTER * U, 6.45, CENTER * U); dyn.beam.renderOrder = 2; scene.add(dyn.beam);
  // 구출할 생존자 신호 빛기둥
  dyn.beacon = inst(new THREE.CylinderGeometry(0.35, 0.35, 1, 12, 1, true).translate(0, 0.5, 0), M.add, 4);
  // 동물 (상자 여러 개를 하나씩 맞춰 그림)
  dyn.ab = inst(box(1, 1, 1), M.char, 2600, true);
  // 건설 미리보기
  dyn.ghost = new THREE.Mesh(box(0.96, 1, 0.96, 0, 0.5, 0), new THREE.MeshBasicMaterial({ color: col('#7fe07a'), transparent: true, opacity: 0.35, depthWrite: false }));
  dyn.ghost.visible = false; scene.add(dyn.ghost);
  dyn.buildRing = new THREE.Mesh(new THREE.RingGeometry(BUILD_R - 0.12, BUILD_R, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col('#ffd84a'), transparent: true, opacity: 0.5, depthWrite: false }));
  dyn.buildRing.position.set(CENTER * U, 0.04, CENTER * U); dyn.buildRing.visible = false; dyn.buildRing.renderOrder = 1; scene.add(dyn.buildRing);
}

// 캐릭터 색 (좀비 도감 그림과 같은 색)
const PAL = {
  player:   { skin: '#f2c9a1', hair: '#3b2a20', shirt: '#5f7a3a', pants: '#34486b', eye: '#1d1b26' },
  wanderer: { skin: '#9db88a', hair: '#5a4a3a', shirt: '#d9d4c5', pants: '#6b5440' },
  runner:   { skin: '#98b48a', hair: '#f2f2f2', shirt: '#c9483e', pants: '#c9483e' },
  fat:      { skin: '#a6b98c', hair: '#4b3f33', shirt: '#e9e3cf', pants: '#7d6a9a', wide: 1.45 },
  crawler:  { skin: '#a1aa8e', hair: '#4a4038', shirt: '#b59a7a', pants: '#5a4b3a', crawl: true },
  plague:   { skin: '#b7c55c', hair: '#5f6a2a', shirt: '#8a7f5e', pants: '#5a5540' },
  screamer: { skin: '#a9bd96', hair: '#7a5ba3', shirt: '#7a5ba3', pants: '#3c3c48' },
  drowned:  { skin: '#6f9fa0', hair: '#3f6b3a', shirt: '#e8eef2', pants: '#3d4d63' },
  police:   { skin: '#93ad86', hair: '#24365e', shirt: '#2a2e38', pants: '#24365e' },
  soldier:  { skin: '#8aa47e', hair: '#55623e', shirt: '#5d6b3f', pants: '#5d6b3f' },
  leader:   { skin: '#9cb38a', hair: '#f07a2a', shirt: '#b5363b', pants: '#2f3340' },
  giant:    { skin: '#7f9a6d', hair: '#f2b632', shirt: '#ef7d2a', pants: '#4a4f63', wide: 1.3, eye: '#ff5a4a' },
  mutant:   { skin: '#9a5f8f', hair: '#3a2f3f', shirt: '#7a4a72', pants: '#3a2f3f', wide: 1.25, eye: '#ffd84a' },
  shadow:   { skin: '#08070c', hair: '#08070c', shirt: '#0c0b12', pants: '#08070c', eye: '#ff3a3a', tall: 1.5 },
};
const ROLE_PAL = { gunner: '#8a3a35', medic: '#e6e6e6', engineer: '#d88a30', scout: '#3f6fa8' };
const SKINS = ['#f2c9a1', '#e0b088', '#c89070', '#f5d5b5'], HAIRS = ['#3b2a20', '#1d1b1a', '#6a4a2a', '#a07040', '#2a2a2a'];
export function palOf(type) { return PAL[type] || PAL.wanderer; }

const CHAR_SC = 1.35;   // 블록 캐릭터 크기 (한 칸 = 1)
const _c = new THREE.Color(), _m = new THREE.Matrix4();
let ci = 0;
function setC(k, i, h) { dyn.c[k].setColorAt(i, _c.set(h)); }
// 캐릭터 하나 그리기
function drawChar(x, z, ang, pal, o = {}) {
  if (ci >= MAXC) return;
  const { root, o: P } = dyn.rig, sc = (o.sc || 1) * CHAR_SC, wide = pal.wide || 1, tall = pal.tall || 1;
  root.position.set(x, o.y || 0, z);
  root.rotation.set(0, Math.PI / 2 - ang, 0, 'YXZ');
  root.scale.set(sc * wide, sc * tall, sc);
  const walk = o.walk || 0, sw = Math.sin(walk) * (o.moving ? 0.7 : 0);
  P.legL.rotation.set(sw, 0, 0); P.legR.rotation.set(-sw, 0, 0);
  P.body.rotation.set(o.lean || 0, 0, 0); P.head.rotation.set(o.headTilt || 0, 0, 0);
  P.hair.rotation.set(o.headTilt || 0, 0, 0); P.eyes.rotation.set(o.headTilt || 0, 0, 0);
  if (o.pose === 'zombie') { const s2 = Math.sin(walk * 0.5) * 0.15; P.armL.rotation.set(-1.45 + s2, 0, 0.08); P.armR.rotation.set(-1.45 - s2, 0, -0.08); }
  else if (o.pose === 'aim') { P.armL.rotation.set(-1.4, 0, -0.35); P.armR.rotation.set(-1.5, 0, 0.05); }
  else if (o.pose === 'swing') { P.armL.rotation.set(-1.3, 0, 0); P.armR.rotation.set(-1.6, o.swingA || 0, 0); }
  else if (o.pose === 'wave') { P.armL.rotation.set(sw * 0.5, 0, 0); P.armR.rotation.set(-2.6 + Math.sin(walk * 3) * 0.4, 0, 0.3); }
  else { P.armL.rotation.set(-sw, 0, 0); P.armR.rotation.set(sw, 0, 0); }
  if (o.lying) { root.rotation.set(-Math.PI / 2, Math.PI / 2 - ang, 0, 'YXZ'); root.position.y = 0.13 * sc - (o.sink || 0); }
  else if (pal.crawl) { root.rotation.set(1.25, Math.PI / 2 - ang, 0, 'YXZ'); root.position.y = 0.16 * sc; P.legL.rotation.set(0.2 + sw * 0.4, 0, 0); P.legR.rotation.set(0.2 - sw * 0.4, 0, 0); P.armL.rotation.set(-2.6 + sw * 0.6, 0, 0); P.armR.rotation.set(-2.6 - sw * 0.6, 0, 0); }
  root.updateMatrixWorld(true);
  const flash = o.flash;
  for (const k of PARTS) {
    const m = dyn.c[k];
    if (k === 'tool' && !o.tool) { _m.makeScale(0, 0, 0); m.setMatrixAt(ci, _m); continue; }
    m.setMatrixAt(ci, P[k].matrixWorld);
  }
  const sk = flash ? '#ffffff' : o.skin || pal.skin;
  setC('head', ci, sk); setC('armL', ci, o.sleeve || sk); setC('armR', ci, o.sleeve || sk);
  setC('body', ci, flash ? '#ffffff' : o.shirt || pal.shirt); setC('legL', ci, flash ? '#ffffff' : pal.pants); setC('legR', ci, flash ? '#ffffff' : pal.pants);
  setC('hair', ci, o.hair || pal.hair); setC('eyes', ci, o.eye || pal.eye || (o.zombie ? '#e8f0a0' : '#1d1b26')); setC('tool', ci, o.toolCol || '#2a2a30');
  ci++;
}

// ---------- 매 프레임 ----------
let lastT = performance.now();
export function render() {
  if (!view.ready) return;
  const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (!G.world) { renderer.render(scene, camera); return; }
  if (builtWorldVer !== G.worldVer) buildCity();
  if (builtStructVer !== G.structVer) buildStructs();
  const title = G.mode === 'title' || !G.p;
  const night = title ? 1 : nightAmount();
  setAtmosphere(night, title);
  if (title) {
    const a = G.t * 0.08, cx = CENTER * U, cz = CENTER * U;
    camPos.set(cx + Math.cos(a) * 26, 17, cz + Math.sin(a) * 26); camLook.set(cx, 2, cz);
    camera.position.copy(camPos); camera.lookAt(camLook);
    hideDynamic(); drawGenerator(night, 1);
    renderer.render(scene, camera); return;
  }
  updateCamera(dt);
  ci = 0;
  drawActors(night);
  for (const k of PARTS) { dyn.c[k].count = ci; dyn.c[k].instanceMatrix.needsUpdate = true; dyn.c[k].instanceColor.needsUpdate = true; }
  drawAnimals();
  drawShots(); drawParts(); drawItems(); drawDecals(); drawStructsDyn(night); drawGenerator(night, G.genHp > 0 ? 1 : 0); drawBuild();
  renderer.render(scene, camera);
  // 손에 든 총: 깊이만 지우고 위에 그려서 벽을 뚫고 들어가지 않게
  if (updateVM(night)) { renderer.autoClearColor = false; renderer.render(vm.scene, vm.cam); renderer.autoClearColor = true; }
}
function hideDynamic() {
  for (const k of PARTS) dyn.c[k].count = 0;
  for (const m of [dyn.bul, dyn.par, dyn.item, dyn.decal, dyn.glowS, dyn.ring, dyn.beacon, dyn.turret, dyn.turretGun, dyn.ab]) m.count = 0;
  dyn.ghost.visible = false; dyn.buildRing.visible = false;
  L.torch.intensity = 0; L.muzzle.intensity = 0; for (const l of L.booms) l.intensity = 0;
  const structs = G.run?.structs || []; let li = 0;
  for (const l of L.lamps) l.intensity = 0;
  for (const s of structs) if (s.type === 'lamp' && li < L.lamps.length) { L.lamps[li].position.set(s.tx + 0.5, 2.3, s.ty + 0.5); L.lamps[li++].intensity = 6; }
}
function nightAmount() {
  if (G.phase === 'day') return 0;
  const k = Math.max(0, Math.min(1, (G.phaseT - (G.len - 6)) / 6));
  return 1 - k * 0.65;
}
const NIGHT_BG = col('#05060c'), DAY_BG = col('#a8c8e0'), _bg = new THREE.Color();
function setAtmosphere(n, title) {
  const d = 1 - n;
  _bg.copy(NIGHT_BG).lerp(DAY_BG, d); scene.background.copy(_bg); scene.fog.color.copy(_bg);
  scene.fog.near = 22 + d * 30; scene.fog.far = 58 + d * 60;
  L.amb.intensity = 0.16 + d * 0.5; L.amb.color.set(n > 0.5 ? '#7080b8' : '#ffffff');
  L.hemi.intensity = 0.22 + d * 1.0; L.hemi.color.set(n > 0.5 ? '#8aa0e8' : '#cfe4ff');
  L.sun.intensity = d * 2.4;
  M.facade.emissiveIntensity = n * 0.9;
  const r = genLightR() * U + 1.2;
  const on = title || (G.genHp > 0);
  L.flood.intensity = on ? (title ? 7 : 9) * Math.max(0.25, n) : 0;
  L.flood.angle = Math.min(1.45, Math.atan(r / FLOOD_H) * 1.04);
  dyn.beam.visible = on && n > 0.3;
  dyn.beam.scale.set(r * 0.98, 6.45, r * 0.98);
  dyn.beam.material.opacity = 0.05 * n;
}
const _fw = new THREE.Vector3(), _look = new THREE.Vector3();
function updateCamera(dt) {
  const p = G.p, fov = viewFov();
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const bob = (p.moveK || 0) * (1 - p.adsK * 0.8);
  const ey = p.dead ? 0.3 : EYE * U + Math.abs(Math.sin(p.bob)) * 0.045 * bob - (p.roll > 0 ? 0.3 : 0);
  camera.position.set(p.x * U, ey, p.y * U);
  const [dx, dy, dh] = aimDir(p);
  _look.set(p.x * U + dx, ey + dh, p.y * U + dy); camera.lookAt(_look);
  const sh = (G.shake || 0) * 0.0035 * (1 - p.adsK * 0.6);
  if (sh) { camera.rotateX((Math.random() - 0.5) * sh); camera.rotateY((Math.random() - 0.5) * sh); }
  if (p.dead) camera.rotateZ(0.6);
  camera.updateMatrixWorld(); camera.getWorldDirection(_fw);
  camLook.set(p.x * U, 0, p.y * U);
  // 해: 플레이어 따라 그림자 범위 이동
  L.sun.position.set(camLook.x + 18, 34, camLook.z + 10); L.sun.target.position.set(camLook.x, 0, camLook.z);
}

function drawActors(night) {
  const p = G.p;
  // 손전등 (밤): 보는 방향 (위아래 포함)
  const [dx, dy, dh] = aimDir(p), cp = camera.position;
  L.torch.position.set(cp.x - Math.sin(p.yaw) * 0.18, cp.y - 0.15, cp.z + Math.cos(p.yaw) * 0.18);
  L.torch.target.position.set(cp.x + dx * 10, cp.y + dh * 10, cp.z + dy * 10);
  L.torch.intensity = p.dead ? 0 : 70 * Math.max(0, night - 0.2);
  // 총구 불빛
  const fl = G.flashes.length ? G.flashes[G.flashes.length - 1] : null;
  if (fl) { L.muzzle.position.set(fl.x * U, (fl.h ?? 14) * U, fl.y * U); L.muzzle.intensity = (fl.mine ? 4 : 6) + night * 10; L.muzzle.color.set(fl.laser ? '#6af0ff' : '#ffcf7a'); } else L.muzzle.intensity *= 0.5;
  // 생존자
  for (const a of G.allies) {
    const role = a.s.role, sk = SKINS[a.s.id % SKINS.length];
    drawChar(a.x * U, a.y * U, a.aim, PAL.player, { walk: a.anim, moving: a.moving, pose: role === 'gunner' ? 'aim' : null, tool: role === 'gunner' || role === 'engineer', toolCol: role === 'engineer' ? '#e8a040' : '#2a2a30', shirt: ROLE_PAL[role], skin: sk, hair: HAIRS[a.s.id % HAIRS.length], flash: a.flash > 0 });
  }
  for (const r of G.rescue) {
    drawChar(r.x * U, r.y * U, r.aim, PAL.player, { walk: r.anim, moving: r.moving, pose: r.state === 'wait' ? 'wave' : null, shirt: ROLE_PAL[r.s.role], skin: SKINS[r.s.id % SKINS.length], hair: HAIRS[r.s.id % HAIRS.length], flash: r.flash > 0 });
  }
  // 좀비
  for (const z of G.zs) {
    if (z.animal) continue;
    const pal = palOf(z.type);
    drawChar(z.x * U, z.y * U, z.face2 ?? Math.atan2(G.p.y - z.y, G.p.x - z.x), pal, { walk: z.anim * 1.4, moving: z.frame > 0, pose: z.atk > 0 ? 'swing' : 'zombie', swingA: z.atk > 0 ? -1 : 0, sc: (z.sc || 1) * (z.type === 'fat' ? 1.1 : 1), flash: z.flash > 0, zombie: true, lean: 0.12 });
  }
  // 그림자 괴물
  const s = G.shadow;
  if (s && s.state !== 'wait') drawChar(s.x * U, s.y * U, Math.atan2(p.y - s.y, p.x - s.x), PAL.shadow, { walk: G.t * 3, moving: true, pose: 'zombie', zombie: true, sc: 1.15 });
  // 쓰러진 좀비·생존자
  let n = 0;
  for (let i = G.parts.length - 1; i >= 0 && n < 50; i--) {
    const q = G.parts[i]; if (!q.corpse || q.animal) continue; n++;
    const pal = q.type === 'ally' ? PAL.player : palOf(q.type);
    drawChar(q.x * U, q.y * U, q.face || 0, pal, { lying: true, sc: q.sc || 1, sink: q.t < 1.5 ? (1.5 - q.t) * 0.2 : 0, shirt: q.type === 'ally' ? ROLE_PAL[q.role] : undefined, eye: '#2a2a20' });
  }
  // 구출 신호 빛기둥
  let b = 0;
  for (const r of G.rescue) { if (r.state !== 'wait' || b >= 4) continue; _m.compose(new THREE.Vector3(r.x * U, 0, r.y * U), new THREE.Quaternion(), new THREE.Vector3(1, 14, 1)); dyn.beacon.setMatrixAt(b, _m); dyn.beacon.setColorAt(b, _c.set('#3a3010')); b++; }
  dyn.beacon.count = b; dyn.beacon.instanceMatrix.needsUpdate = true; dyn.beacon.instanceColor.needsUpdate = true;
}

// ---------- 동물 ----------
// 부품: 피벗(x,y,z) 크기(sx,sy,sz) 색('' = 몸 색). o: 피벗→상자 가운데, leg: 걸을 때 흔들기(±1), rx: 기울기, f: 'h' 머리(풀 뜯기), 't' 꼬리(흔들기), 'e' 귀(쫑긋)
const A = (x, y, z, sx, sy, sz, c = '', q = {}) => ({ p: [x, y, z], s: [sx, sy, sz], c, o: q.o || [0, 0, 0], leg: q.leg || 0, rx: q.rx || 0, f: q.f || '' });
const sym = (fn) => [fn(-1), fn(1)];
const AN = {
  rabbit: { col: '#cfc6b4', head: [0, 0.26, 0.12], graze: 0.7, parts: [
    A(0, .17, -.02, .24, .2, .3), A(0, .19, -.12, .27, .22, .17), A(0, .09, 0, .18, .05, .26, '#ece6da'),
    ...sym(s => A(s * .1, .14, -.1, .06, .13, .13, '#bdb3a0', { o: [0, -.04, 0], leg: s })), ...sym(s => A(s * .09, .03, -.05, .06, .04, .14, '#bdb3a0', { leg: s })),
    ...sym(s => A(s * .06, .13, .1, .045, .12, .05, '', { o: [0, -.05, 0], leg: -s })),
    A(0, .25, -.21, .1, .1, .08, '#f6f4ee', { f: 't' }),
    A(0, .31, .19, .17, .16, .17, '', { f: 'h' }), A(0, .28, .25, .15, .08, .08, '#ece6da', { f: 'h' }), A(0, .305, .292, .04, .03, .012, '#d88a8a', { f: 'h' }),
    ...sym(s => A(s * .075, .34, .22, .025, .035, .035, '#151515', { f: 'h' })),
    ...sym(s => A(s * .045, .38, .16, .045, .2, .035, '', { o: [0, .1, 0], rx: -.3, f: 'he' })), ...sym(s => A(s * .045, .385, .178, .026, .15, .006, '#e8a8a8', { o: [0, .09, 0], rx: -.3, f: 'he' })),
  ] },
  deer: { col: '#a8743c', head: [0, 1.2, .42], graze: 1.05, parts: [
    A(0, .78, 0, .38, .42, .9), A(0, .8, .34, .37, .46, .3), A(0, .82, -.36, .37, .42, .26), A(0, .565, 0, .3, .05, .8, '#e0c8a4'), A(0, .99, -.02, .14, .025, .85, '#7a5028'),
    ...sym(s => A(s * .13, .82, .34, .085, .8, .09, '', { o: [0, -.4, 0], leg: s })), ...sym(s => A(s * .13, .82, .34, .1, .08, .11, '#2a1e16', { o: [0, -.78, 0], leg: s })),
    ...sym(s => A(s * .13, .84, -.36, .095, .82, .1, '', { o: [0, -.41, 0], leg: -s })), ...sym(s => A(s * .13, .84, -.36, .1, .08, .11, '#2a1e16', { o: [0, -.8, 0], leg: -s })),
    A(0, .98, -.48, .12, .16, .05, '#f4f2ec', { rx: .35, f: 't' }), A(0, 1.0, -.5, .08, .06, .02, '#5a3a1e', { rx: .35, f: 't' }),
    A(0, 1.1, .42, .17, .52, .19, '', { o: [0, .24, 0], rx: .5, f: 'h' }), A(0, 1.15, .5, .1, .3, .08, '#e0c8a4', { o: [0, .12, .06], rx: .5, f: 'h' }),
    A(0, 1.48, .62, .21, .21, .28, '', { f: 'h' }), A(0, 1.44, .8, .15, .14, .14, '', { f: 'h' }), A(0, 1.46, .875, .09, .07, .02, '#2a1a14', { f: 'h' }), A(0, 1.42, .76, .13, .05, .14, '#e0c8a4', { f: 'h' }),
    ...sym(s => A(s * .106, 1.56, .68, .012, .045, .055, '#111', { f: 'h' })),
    ...sym(s => A(s * .14, 1.62, .56, .17, .055, .07, '', { f: 'he' })), ...sym(s => A(s * .14, 1.62, .575, .12, .035, .01, '#e8c8a8', { f: 'he' })),
    ...sym(s => A(s * .06, 1.66, .56, .035, .34, .035, '#d8c8a8', { o: [0, .17, 0], rx: -.25, f: 'h' })),
    ...sym(s => A(s * .07, 1.76, .5, .028, .16, .028, '#d8c8a8', { o: [0, .08, 0], rx: .55, f: 'h' })),
    ...sym(s => A(s * .15, 1.86, .48, .17, .03, .03, '#d8c8a8', { f: 'h' })), ...sym(s => A(s * .2, 1.86, .48, .028, .14, .028, '#d8c8a8', { o: [0, .07, 0], rx: -.2, f: 'h' })),
    ...sym(s => A(s * .06, 1.96, .48, .028, .13, .028, '#d8c8a8', { o: [0, .06, 0], rx: -.5, f: 'h' })),
  ] },
  boar: { col: '#5a4030', head: [0, .6, .42], graze: 0.45, parts: [
    A(0, .55, 0, .5, .5, .9), A(0, .58, .22, .55, .56, .36), A(0, .31, -.1, .42, .05, .7, '#4a3426'),
    ...[.35, .25, .15, .05, -.05, -.15, -.25].map((z, k) => A(0, .82 - k * .02, z, .07, .13 - k * .01, .07, '#2e2018', { rx: -.4 })),
    ...sym(s => A(s * .15, .32, .3, .11, .32, .11, '', { o: [0, -.16, 0], leg: s })), ...sym(s => A(s * .15, .32, .3, .12, .06, .12, '#1e1612', { o: [0, -.3, 0], leg: s })),
    ...sym(s => A(s * .15, .32, -.3, .12, .32, .12, '', { o: [0, -.16, 0], leg: -s })), ...sym(s => A(s * .15, .32, -.3, .12, .06, .12, '#1e1612', { o: [0, -.3, 0], leg: -s })),
    A(0, .62, -.46, .035, .17, .035, '', { o: [0, -.08, 0], rx: .3, f: 't' }), A(0, .62, -.46, .06, .06, .05, '#2e2018', { o: [0, -.17, -.03], rx: .3, f: 't' }),
    A(0, .52, .52, .4, .38, .34, '', { f: 'h' }), A(0, .47, .72, .3, .28, .2, '', { f: 'h' }), A(0, .45, .84, .2, .16, .04, '#c89080', { f: 'h' }),
    ...sym(s => A(s * .04, .47, .862, .032, .032, .008, '#3a1a14', { f: 'h' })), ...sym(s => A(s * .11, .37, .78, .035, .14, .035, '#f2efe6', { o: [0, .07, 0], rx: -.35, f: 'h' })),
    ...sym(s => A(s * .155, .62, .62, .02, .035, .045, '#100a08', { f: 'h' })), ...sym(s => A(s * .15, .74, .45, .09, .13, .05, '', { o: [0, .05, 0], rx: -.35, f: 'he' })),
  ] },
  wolf: { col: '#6a6a72', head: [0, .9, .42], graze: 0.5, parts: [
    A(0, .6, -.05, .3, .32, .75), A(0, .58, .27, .38, .44, .32), A(0, .37, .3, .28, .1, .26, '#b8b8c0'), A(0, .765, -.05, .2, .025, .65, '#45454c'), A(0, .445, -.05, .24, .04, .6, '#a8a8b0'),
    ...sym(s => A(s * .1, .6, .3, .075, .6, .08, '', { o: [0, -.3, 0], leg: s })), ...sym(s => A(s * .1, .6, .3, .085, .05, .1, '#4a4a52', { o: [0, -.58, .01], leg: s })),
    ...sym(s => A(s * .1, .62, -.32, .085, .62, .09, '', { o: [0, -.31, 0], leg: -s })), ...sym(s => A(s * .1, .62, -.32, .085, .05, .1, '#4a4a52', { o: [0, -.6, .01], leg: -s })),
    A(0, .72, -.42, .1, .1, .42, '', { o: [0, 0, -.2], rx: -.55, f: 't' }), A(0, .72, -.42, .085, .085, .1, '#d8d8dc', { o: [0, 0, -.43], rx: -.55, f: 't' }),
    A(0, .82, .52, .26, .26, .26, '', { f: 'h' }), A(0, .78, .47, .34, .22, .14, '#7a7a82', { f: 'h' }), A(0, .8, .72, .13, .11, .2, '', { f: 'h' }), A(0, .855, .72, .11, .02, .18, '#45454c', { f: 'h' }),
    A(0, .85, .823, .05, .04, .03, '#101010', { f: 'h' }), A(0, .77, .68, .11, .04, .16, '#c8c8d0', { f: 'h' }),
    ...sym(s => A(s * .07, .92, .646, .045, .025, .01, '#ffd84a', { f: 'h' })), ...sym(s => A(s * .07, .925, .652, .015, .02, .004, '#101010', { f: 'h' })),
    ...sym(s => A(s * .08, 1.06, .48, .07, .15, .05, '', { o: [0, .07, 0], f: 'he' })), ...sym(s => A(s * .08, 1.065, .505, .04, .11, .008, '#3a3036', { o: [0, .06, 0], f: 'he' })),
  ] },
};
const _mr = new THREE.Matrix4(), _mp = new THREE.Matrix4(), _mt = new THREE.Matrix4(), _ms = new THREE.Matrix4(), _ma = new THREE.Matrix4(), _mh = new THREE.Matrix4(), _my = new THREE.Matrix4(), _c2 = new THREE.Color();
function drawAnimal(m, i, type, x, z, ang, o) {
  const D = AN[type], hop = type === 'rabbit' && o.moving ? Math.abs(Math.sin(o.walk)) * 0.12 : 0, t = G.t + (o.seed || 0);
  _e.set(o.dead ? 0 : (o.lean || 0), Math.PI / 2 - ang, o.dead ? Math.PI / 2 : 0, 'YXZ'); _q.setFromEuler(_e);
  const lie = { rabbit: 0.13, deer: 0.2, boar: 0.27, wolf: 0.17 }[type];
  _mr.compose(_v.set(x, (o.dead ? lie - (o.sink || 0) : 0) + hop, z), _q, _s.set(1, 1, 1));
  // 머리: 풀 뜯기(숙이기) · 걸을 때 끄덕 · 숨쉬기
  const hx = o.dead ? 0.3 : o.graze ? D.graze * (0.8 + 0.2 * Math.sin(t * 5)) : o.moving ? Math.sin(o.walk * 2) * 0.06 : Math.sin(t * 1.3) * 0.04 - (o.alert ? 0.15 : 0);
  const hp = D.head; _mh.makeTranslation(hp[0], hp[1], hp[2]).multiply(_ma.makeRotationX(hx)).multiply(_mt.makeTranslation(-hp[0], -hp[1], -hp[2]));
  const wag = o.dead ? 0 : Math.sin(t * (type === 'wolf' && o.moving ? 9 : 3)) * (type === 'rabbit' ? 0.15 : 0.35), ear = Math.sin(t * 0.7) > 0.93 ? Math.sin(t * 40) * 0.25 : 0;
  for (const P of D.parts) {
    if (i >= 2600) return i;
    const sw = P.leg ? P.leg * Math.sin(o.walk) * (o.moving ? 0.6 : 0) : 0;
    _m.copy(_mr);
    if (P.f.includes('h')) _m.multiply(_mh);
    _m.multiply(_mp.makeTranslation(P.p[0], P.p[1], P.p[2]));
    if (P.f.includes('t')) _m.multiply(_my.makeRotationY(wag));
    _m.multiply(_ma.makeRotationX(P.rx + sw + (P.f.includes('e') ? ear : 0)));
    _m.multiply(_mt.makeTranslation(P.o[0], P.o[1], P.o[2])).multiply(_ms.makeScale(P.s[0], P.s[1], P.s[2]));
    m.setMatrixAt(i, _m);
    m.setColorAt(i, o.flash ? _c.set('#ffffff') : _c.set(P.c || D.col).lerp(_c2.set('#000000'), o.dead ? 0.25 : 0)); i++;
  }
  return i;
}
function drawAnimals() {
  const m = dyn.ab; let i = 0;
  for (const z of G.zs) if (z.animal) i = drawAnimal(m, i, z.type, z.x * U, z.y * U, z.face2 || 0, { walk: z.anim, moving: z.frame > 0, flash: z.flash > 0, lean: z.mode === 'wind' ? -0.15 : 0, graze: z.graze && z.frame === 0 && !(z.scare > z.t), alert: z.scare > z.t, seed: z.x * 0.37 });
  let n = 0;
  for (let k = G.parts.length - 1; k >= 0 && n < 30; k--) { const q = G.parts[k]; if (!q.corpse || !q.animal) continue; n++; i = drawAnimal(m, i, q.type, q.x * U, q.y * U, q.face || 0, { dead: true, sink: q.t < 1.5 ? (1.5 - q.t) * 0.2 : 0 }); }
  done(m, i);
}

const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
function put(m, i, x, y, z, sx, sy, sz, ry = 0, rx = 0) { _e.set(rx, ry, 0, 'YXZ'); _q.setFromEuler(_e); _v.set(x, y, z); _s.set(sx, sy, sz); _m.compose(_v, _q, _s); m.setMatrixAt(i, _m); }
function done(m, n) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

function drawShots() {
  const m = dyn.bul; let i = 0; const max = 900;
  for (const b of G.bullets) {
    if (i >= max) break;
    const a = Math.atan2(b.vy, b.vx), hs = Math.hypot(b.vx, b.vy), pt = Math.atan2(b.vh || 0, hs), sp = Math.hypot(hs, b.vh || 0);
    // 내 총알은 눈에서 나가지만, 처음 잠깐은 총구에서 나오는 것처럼 보이게
    const k = b.vo ? Math.max(0, 1 - (b.age || 0) / 0.07) : 0;
    const x = b.x + (b.vo ? b.vo[0] * k : 0), y = b.y + (b.vo ? b.vo[1] * k : 0), h = b.h + (b.vo ? b.vo[2] * k : 0);
    const len = Math.min(1.1, sp / 800), th = b.crit ? 0.05 : 0.035;
    put(m, i, x * U, h * U, y * U, th, th, len, Math.PI / 2 - a, -pt);
    m.setColorAt(i++, _c.set(b.col || (b.crit ? '#fff2a0' : '#ffe9a0')));
  }
  for (const q of G.parts) {
    if (!q.beam || i >= max) continue;
    const x1 = q.x * U, y1 = q.h * U, z1 = q.y * U, x2 = q.x2 * U, y2 = q.h2 * U, z2 = q.y2 * U;
    const hd = Math.hypot(x2 - x1, z2 - z1), d = Math.hypot(hd, y2 - y1), f = Math.max(0, q.t / q.t0), th = q.th * 0.03 * (0.3 + 0.7 * f);
    put(m, i, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, th, th, d, Math.PI / 2 - Math.atan2(z2 - z1, x2 - x1), -Math.atan2(y2 - y1, hd));
    m.setColorAt(i++, _c.set(q.col).multiplyScalar(0.5 + 0.8 * f));
  }
  for (const e of G.eshots) { if (i >= max) break; put(m, i, e.x * U, 0.85, e.y * U, 0.22, 0.22, 0.22, G.t * 5); m.setColorAt(i++, _c.set('#8ad060')); }
  for (const nd of G.nadesL) { if (i >= max) break; const k = 1 - nd.t / 0.9; put(m, i, nd.x * U, 0.4 + Math.sin(Math.min(1, k) * Math.PI) * 1.4 + (1 - k) * 0.9, nd.y * U, 0.16, 0.18, 0.16, G.t * 10, G.t * 7); m.setColorAt(i++, _c.set('#4a6a3a')); }
  for (const q of G.parts) {
    if (!q.bolt || i >= max) continue;
    const x1 = q.x * U, z1 = q.y * U, x2 = q.x2 * U, z2 = q.y2 * U, d = Math.hypot(x2 - x1, z2 - z1);
    put(m, i, (x1 + x2) / 2, 1.0, (z1 + z2) / 2, 0.05, 0.05, d, Math.PI / 2 - Math.atan2(z2 - z1, x2 - x1)); m.setColorAt(i++, _c.set('#a0e8ff'));
  }
  done(m, i);
}
function drawParts() {
  const m = dyn.par; let i = 0;
  const gl = dyn.glowS; let g = 0;
  const rg = dyn.ring; let r = 0;
  for (const q of G.parts) {
    if (q.corpse || q.bolt || q.beam) continue;
    if (q.boom) { if (g < 24) { const k = 1 - q.t / 0.35, R = q.r * U * (0.4 + k * 0.8); put(gl, g, q.x * U, 0.4, q.y * U, R, R * 0.7, R); gl.setColorAt(g++, _c.set(k < 0.4 ? '#ffe08a' : '#ff6a2a').multiplyScalar(1 - k * 0.8)); } continue; }
    if (q.ring) { if (r < 8) { const k = 1 - q.t / 0.7, R = (q.r + k * 60) * U; put(rg, r, q.x * U, 0.08, q.y * U, R, 1, R); rg.setColorAt(r++, _c.set('#c8b8ff').multiplyScalar(1 - k)); } continue; }
    if (i >= 1400) continue;
    q.t0 ??= q.t; const k = 1 - q.t / q.t0;
    const h = (q.h !== undefined ? q.h * U : 0.6) + (q.shell ? 0.25 * Math.sin(k * Math.PI) - k * k * 1.4 : Math.sin(k * Math.PI) * 0.35);
    const s = q.shell ? 0.035 : q.fr === 1 ? 0.1 : 0.07;
    put(m, i, q.x * U, Math.max(0.03, h), q.y * U, s, s, s, k * 6);
    m.setColorAt(i++, _c.set(q.col || '#fff'));
  }
  // 독가스
  for (const ga of G.gas) { if (g >= 24) break; const R = ga.r * U; put(gl, g, ga.x * U, 0.3, ga.y * U, R, R * 0.4, R); gl.setColorAt(g++, _c.set('#3a5a10').multiplyScalar(Math.min(1, ga.t))); }
  // 폭발 빛
  L.booms.forEach((l, k) => { const b = G.booms[G.booms.length - 1 - k]; if (b) { l.position.set(b.x * U, 1.2, b.y * U); l.intensity = 40 * (b.t / 0.35); } else l.intensity = 0; });
  done(m, i); done(gl, g); done(rg, r);
}
const ITEM_COL = { scrap: '#c8c8d0', powder: '#e8a040', wire: '#4ab8f0', crystal: '#c070ff', med: '#ff5a5a', nade: '#6a8a4a', meat: '#c4544a', hide: '#c08a5a' };
function drawItems() {
  const m = dyn.item; let i = 0;
  for (const it of G.items) {
    if (i >= 400) break;
    const bob = Math.sin(G.t * 4 + it.x) * 0.06, s = it.res === 'crystal' ? 1.3 : it.res === 'med' || it.res === 'nade' || it.res === 'meat' ? 1.4 : 0.8 + Math.min(0.5, (it.v || 1) * 0.04);
    put(m, i, it.x * U, 0.2 + bob, it.y * U, s, s, s, G.t * 2 + it.x, 0.4);
    m.setColorAt(i++, _c.set(ITEM_COL[it.res] || '#fff'));
  }
  done(m, i);
}
function drawDecals() {
  const m = dyn.decal; let i = 0;
  for (const d of G.decals) {
    if (i >= 220) break;
    const R = d.r * U * Math.min(1, d.t / 3);
    put(m, i, d.x * U, 0.015 + (i % 7) * 0.0015, d.y * U, R, 1, R * 0.8, (d.x * 7) % 3);
    m.setColorAt(i++, _c.set(d.col.includes('120,150') ? '#4a5a10' : d.col.includes('20,18') ? '#141216' : '#4a0a0a'));
  }
  done(m, i);
}
function drawStructsDyn(night) {
  const t = dyn.turret, tg = dyn.turretGun; let i = 0, li = 0;
  for (const s of (G.run.structs || [])) {
    if (s.type === 'turret' && i < 80) {
      const a = s.a ?? -Math.PI / 2, x = s.tx + 0.5, z = s.ty + 0.5;
      put(t, i, x, 0.65, z, 1, 1, 1, Math.PI / 2 - a); t.setColorAt(i, _c.set(s.hit > 0 ? '#ff8a7a' : '#5a6070'));
      put(tg, i, x, 0.78, z, 1, 1, 1, Math.PI / 2 - a); tg.setColorAt(i, _c.set('#2a2a30')); i++;
    }
    if (s.type === 'lamp' && li < L.lamps.length) { L.lamps[li].position.set(s.tx + 0.5, 2.25, s.ty + 0.5); L.lamps[li++].intensity = 6 + night * 26; }
  }
  for (; li < L.lamps.length; li++) L.lamps[li].intensity = 0;
  done(t, i); done(tg, i);
}
function drawGenerator(night, on) {
  dyn.head.rotation.y = (G.t || 0) * 0.4;
  dyn.lens.material.color.set(on ? '#fff4c8' : '#3a3a30');
}
function drawBuild() {
  const b = G.build;
  dyn.buildRing.visible = !!b;
  if (!b || b.tx === undefined) { dyn.ghost.visible = false; return; }
  dyn.ghost.visible = true;
  dyn.ghost.position.set(b.tx + 0.5, 0, b.ty + 0.5);
  const h = b.remove ? 1.1 : { barricade: 1.05, spikes: 0.4, turret: 0.9, lamp: 2.7, mine: 0.15 }[b.type] || 1;
  dyn.ghost.scale.set(1, h, 1);
  dyn.ghost.material.color.set(b.remove ? (b.err ? '#888888' : '#ff7a4a') : b.err ? '#ff4a4a' : '#7fe07a');
}

// ---------- 화면 ↔ 세계 좌표 ----------
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2(), _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _hit = new THREE.Vector3();
export function toWorld(sx, sy, h = 0.6) {
  if (!camera) return null;
  _ndc.set(sx / view.W * 2 - 1, -(sy / view.H) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  _plane.constant = -h;
  if (!_ray.ray.intersectPlane(_plane, _hit)) return null;
  return [_hit.x / U, _hit.z / U];
}
const _p = new THREE.Vector3();
export function toScreen(px, py, h = 0) {
  if (!camera) return [0, 0, false];
  _p.set(px * U, h, py * U);
  const front = (_p.x - camera.position.x) * _fw.x + (_p.y - camera.position.y) * _fw.y + (_p.z - camera.position.z) * _fw.z > 0.15;
  _p.project(camera);
  return [(_p.x + 1) / 2 * view.W, (1 - _p.y) / 2 * view.H, front && Math.abs(_p.x) < 1.3 && Math.abs(_p.y) < 1.3];
}
