// OUTLIVE 100 — 1인칭으로 손에 든 총 (따로 그린 뒤 세상 위에 겹침: 벽에 파묻히지 않아요)
// 총 모양: 권총(검은 슬라이드·폴리머 몸통), AK 소총(나무 손잡이·휜 탄창), 펌프 산탄총(구멍 난 열 덮개·나무 펌프),
//          저격소총(나무 개머리판·조준경), 레이저 건(은색 원통·톱니 고리·원뿔 총구). 금속은 반짝이고 나무·플라스틱은 무광
import { isTouch } from './input.js';
import * as THREE from '../lib/three/three.webgpu.js';
import { VB } from './vox.js';
import { G, curW, job } from './game.js';

export const vm = { ready: false };
const SC = 0.6; // 총·손 크기
const SKIN = '#e9b993';
const SLEEVE = { none: '#5f7a3a', medic: '#ecebe6', gunner: '#2c2c32', engineer: '#e08a2a', hunter: '#6b5a36' };
const CUFF = { none: '#4a6030', medic: '#d8d8d4', gunner: '#1a1a1e', engineer: '#3a3a40', hunter: '#4a3e24' };
const GLOVE = { none: SKIN, medic: '#8cc4ec', gunner: '#202024', engineer: '#d8b040', hunter: '#7a5232' };
const GLOVE2 = { none: '#d8a47e', medic: '#6aa8d8', gunner: '#141416', engineer: '#b89030', hunter: '#5a3a22' };

export function initVM() {
  vm.scene = new THREE.Scene();
  vm.cam = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
  vm.amb = new THREE.AmbientLight(0xffffff, 0.6);
  vm.hemi = new THREE.HemisphereLight(0xcfe0ff, 0x3a3030, 0.5);
  vm.sun = new THREE.DirectionalLight(0xfff2dc, 1.6); vm.sun.position.set(0.6, 1, 0.5);
  vm.rim = new THREE.DirectionalLight(0xbfd4ff, 0.5); vm.rim.position.set(-0.8, 0.4, -0.6);
  vm.flashL = new THREE.PointLight(0xffcf7a, 0, 1.5, 1.2);
  vm.scene.add(vm.amb, vm.hemi, vm.sun, vm.rim, vm.flashL);
  vm.mat = new THREE.MeshLambertMaterial({ vertexColors: true });                                       // 나무·플라스틱·천·손
  vm.metal = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x9a9aa4 });     // 금속 (반짝임)
  vm.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  vm.flashMat = new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
  vm.root = new THREE.Group(); vm.scene.add(vm.root);
  vm.gun = new THREE.Group(); vm.gun.scale.setScalar(SC); vm.root.add(vm.gun);
  vm.flash = new THREE.Group();
  for (const [sx, sy, sz, rz] of [[1, 0.35, 1.6, 0], [0.35, 1, 1.6, 0], [0.7, 0.7, 2.2, 0.78]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), vm.flashMat); m.rotation.z = rz; vm.flash.add(m); }
  vm.flash.visible = false;
  vm.key = ''; vm.ready = true;
}
export function vmResize(aspect) { if (vm.cam) { vm.cam.aspect = aspect; vm.cam.updateProjectionMatrix(); } }

// ---------- 모양 도우미 ----------
// 한 부품 묶음: m = 무광, s = 금속, g = 빛
const set = () => ({ m: new VB(), s: new VB(), g: new VB() });
// 오른손: 손잡이 윗부분 앞쪽(g)을 감싸 쥠. 검지는 방아쇠 위
function rightHand(o, j, gx, gy, gz, tilt = -0.22) {
  const gl = GLOVE[j] || SKIN, g2 = GLOVE2[j] || SKIN, sl = SLEEVE[j], cf = CUFF[j];
  o.m.box(gx + 0.016, gy - 0.1, gz + 0.03, 0.04, 0.095, 0.055, gl, 0, { rx: tilt });            // 손바닥 (오른쪽 뒤)
  for (let i = 0; i < 3; i++) o.m.box(gx - 0.001, gy - 0.05 - i * 0.021, gz - 0.026 + i * 0.006, 0.05, 0.018, 0.022, i % 2 ? g2 : gl); // 가운데·약지·새끼
  o.m.box(gx + 0.0, gy - 0.03, gz - 0.044, 0.014, 0.013, 0.04, gl);                             // 검지 (방아쇠)
  o.m.box(gx - 0.024, gy - 0.028, gz + 0.012, 0.014, 0.016, 0.055, g2, 0, { rx: -0.12 });       // 엄지 (왼쪽)
  o.m.box(gx + 0.018, gy - 0.135, gz + 0.075, 0.064, 0.062, 0.05, cf, 0, { rx: 0.3 });           // 소매 끝
  o.m.box(gx + 0.026, gy - 0.16, gz + 0.22, 0.072, 0.072, 0.26, sl, 0, { rx: 0.3 });             // 팔
  o.m.box(gx + 0.026, gy - 0.13, gz + 0.2, 0.074, 0.012, 0.2, CUFF[j], 0, { rx: 0.3 });          // 소매 주름
}
// 왼손: 앞손잡이 아래에서 받침 (손가락은 왼쪽 옆면, 엄지는 오른쪽)
function leftHand(o, j, x, y, z, w = 0.05) {
  const gl = GLOVE[j] || SKIN, g2 = GLOVE2[j] || SKIN, sl = SLEEVE[j], cf = CUFF[j];
  o.m.box(x, y - 0.022, z, w + 0.012, 0.022, 0.085, gl);                                         // 손바닥 (아래)
  for (let i = 0; i < 4; i++) o.m.box(x - w / 2 - 0.006, y - 0.004, z - 0.03 + i * 0.02, 0.014, 0.03, 0.017, i % 2 ? g2 : gl); // 손가락
  o.m.box(x + w / 2 + 0.006, y - 0.004, z + 0.01, 0.013, 0.024, 0.045, g2);                      // 엄지
  o.m.box(x - 0.03, y - 0.06, z + 0.07, 0.064, 0.058, 0.05, cf, 0.35, { rx: 0.35 });
  o.m.box(x - 0.075, y - 0.09, z + 0.22, 0.072, 0.072, 0.3, sl, 0.35, { rx: 0.35 });
}
const grain = (o, cx, y0, cz, sx, sy, sz, c, dark, n = 3, opt = {}) => { o.m.box(cx, y0, cz, sx, sy, sz, c, 0, opt); for (let i = 0; i < n; i++) o.m.box(cx, y0 + sy * (0.2 + i * 0.6 / n), cz + (i % 2 ? 0.01 : -0.01), sx + 0.0012, 0.0025, sz * 0.8, dark, 0, opt); };

// 손잡이 위 = 원점, 총구는 -z 쪽
function buildGun(id, g, j, legend) {
  const o = set(), mov = {}, M = k => (mov[k] = mov[k] || set());
  let sightY = 0.05, muzzle = [0, 0.03, -0.3], hip = [0.13, -0.135, -0.3], ads = -0.24, kick = 1, pivots = {};
  if (id === 'pistol') {
    // 폴리머 몸통 + 아래 레일 + 손잡이(미끄럼 방지 무늬) + 탄창 바닥
    o.m.box(0, -0.016, -0.07, 0.03, 0.03, 0.15, '#26272b');
    for (let i = 0; i < 3; i++) o.m.box(0, -0.02, -0.12 + i * 0.014, 0.031, 0.006, 0.008, '#1a1b1e');
    o.m.box(0, -0.125, 0.006, 0.029, 0.11, 0.046, '#232428', 0, { rx: -0.22 });
    for (let i = 0; i < 5; i++) o.m.box(0, -0.115 + i * 0.016, 0.006 + i * 0.0035, 0.0305, 0.008, 0.04, '#1c1d20', 0, { rx: -0.22 });
    o.m.box(0, -0.138, 0.04, 0.032, 0.012, 0.05, '#18191b', 0, { rx: -0.22 });
    o.m.box(0, -0.042, -0.045, 0.006, 0.006, 0.042, '#232428'); o.m.box(0, -0.042, -0.068, 0.006, 0.028, 0.006, '#232428');
    o.s.box(0, -0.033, -0.032, 0.004, 0.018, 0.005, '#3a3a40');
    o.m.box(0.016, -0.005, -0.02, 0.003, 0.008, 0.02, '#3a3b40');                                  // 슬라이드 멈치
    const s = M('slide');
    s.s.box(0, 0.014, -0.076, 0.032, 0.034, 0.19, '#1f2024');
    s.s.box(0, 0.046, -0.076, 0.026, 0.003, 0.186, '#2a2b30');                                     // 윗면 모서리
    for (let i = 0; i < 6; i++) s.m.box(0, 0.019, -0.003 + i * 0.0035, 0.0336, 0.024, 0.0018, '#0c0c0e'); // 뒤 톱니
    for (let i = 0; i < 4; i++) s.m.box(0, 0.019, -0.15 + i * 0.0035, 0.0336, 0.024, 0.0018, '#0c0c0e'); // 앞 톱니
    s.m.box(0.0095, 0.033, -0.06, 0.016, 0.013, 0.045, '#0e0e10');                                  // 탄피 나오는 구멍
    s.s.cyl(0, 0.03, -0.17, -0.004, 0.0075, 0.0075, '#0a0a0b', { n: 10 });                            // 총구
    s.m.box(0, 0.048, -0.162, 0.006, 0.008, 0.008, '#e8e8e8'); s.m.box(0, 0.05, -0.162, 0.003, 0.003, 0.009, '#ffffff');
    s.m.box(-0.008, 0.048, 0.008, 0.007, 0.009, 0.008, '#151517'); s.m.box(0.008, 0.048, 0.008, 0.007, 0.009, 0.008, '#151517');
    s.m.box(-0.0085, 0.051, 0.0035, 0.0025, 0.0025, 0.001, '#f0f0f0'); s.m.box(0.0085, 0.051, 0.0035, 0.0025, 0.0025, 0.001, '#f0f0f0');
    sightY = 0.056; muzzle = [0, 0.03, -0.178]; hip = [0.12, -0.12, -0.26]; ads = -0.21;
    rightHand(o, j, 0, -0.004, 0.0);
    leftHand(o, j, -0.03, -0.085, 0.02, 0.03);
  } else if (id === 'ak') {
    // 강철 몸통 + 덮개 + 가늠자, 나무 손잡이 위아래, 가스관, 총열, 비스듬한 소염기, 나무 개머리판, 주황 탄창
    o.s.box(0, -0.022, -0.06, 0.042, 0.056, 0.26, '#2b2c30');
    o.s.box(0, 0.034, -0.035, 0.04, 0.012, 0.2, '#34353a'); o.s.cyl(0, 0.04, 0.065, -0.2, 0.02, 0.02, '#34353a', { n: 10 });
    for (const z of [-0.15, -0.02, 0.04]) for (const x of [-0.0215, 0.0215]) o.s.box(x, -0.004, z, 0.002, 0.006, 0.006, '#4a4b50'); // 리벳
    o.s.box(0.022, 0.0, -0.05, 0.003, 0.008, 0.09, '#3e3f44'); o.s.box(0.022, -0.012, -0.0, 0.003, 0.02, 0.012, '#3e3f44');            // 조정간
    o.s.box(0, 0.034, -0.175, 0.034, 0.024, 0.03, '#2b2c30'); o.s.box(0, 0.058, -0.17, 0.022, 0.005, 0.05, '#1f2023'); o.s.box(0, 0.063, -0.152, 0.01, 0.003, 0.006, '#1f2023');
    grain(o, 0, -0.024, -0.265, 0.05, 0.05, 0.15, '#94501f', '#6e3a16', 3);
    grain(o, 0, 0.034, -0.265, 0.037, 0.022, 0.13, '#83451b', '#6a3414', 1);
    o.s.cyl(0, 0.045, -0.33, -0.09, 0.009, 0.009, '#2b2c30', { n: 10 });                              // 가스관
    o.s.box(0, 0.018, -0.355, 0.03, 0.038, 0.03, '#2b2c30');
    o.s.cyl(0, 0.008, -0.34, -0.17, 0.0095, 0.0095, '#1c1d20', { n: 12 });                           // 총열
    o.s.cyl(0, -0.008, -0.34, -0.12, 0.003, 0.003, '#3a3b40', { n: 6 });                              // 꽂을대
    o.s.box(0, -0.004, -0.47, 0.024, 0.036, 0.03, '#2b2c30'); o.s.box(0, 0.032, -0.47, 0.022, 0.012, 0.012, '#2b2c30'); o.s.box(0, 0.035, -0.47, 0.005, 0.03, 0.005, '#1c1d20');
    o.s.cyl(0, 0.008, -0.505, -0.04, 0.012, 0.011, '#26272a', { n: 12 });                            // 소염기
    o.m.box(0, -0.12, 0.034, 0.03, 0.095, 0.046, '#6e3818', 0, { rx: -0.3 });                         // 권총 손잡이
    o.s.box(0, -0.047, -0.02, 0.006, 0.006, 0.06, '#2b2c30'); o.s.box(0, -0.032, -0.012, 0.004, 0.018, 0.005, '#3a3a40');
    grain(o, 0, -0.072, 0.2, 0.04, 0.068, 0.26, '#94501f', '#6e3a16', 3, { rx: 0.12 });
    o.s.box(0, -0.11, 0.33, 0.043, 0.088, 0.012, '#2b2c30', 0, { rx: 0.12 });
    const m = M('mag');
    for (let i = 0; i < 4; i++) m.m.box(0, -0.075 - i * 0.042, -0.112 - i * 0.012 - i * i * 0.004, 0.03, 0.046, 0.06, i % 2 ? '#b3541c' : '#bd5a20', 0, { rx: 0.12 + i * 0.13 });
    for (let i = 0; i < 4; i++) m.m.box(0, -0.072 - i * 0.042, -0.112 - i * 0.012 - i * i * 0.004, 0.0315, 0.004, 0.06, '#8a3e12', 0, { rx: 0.12 + i * 0.13 });
    sightY = 0.064; muzzle = [0, 0.008, -0.545]; hip = [0.14, -0.14, -0.27]; ads = -0.2; kick = 0.8;
    rightHand(o, j, 0, -0.03, 0.03, -0.3);
    leftHand(M('lhand'), j, 0, -0.05, -0.27, 0.05);
  } else if (id === 'shotgun') {
    // 강철 몸통(드러난 공이치기), 총열 위 구멍 난 열 덮개, 아래 탄창관, 홈 파인 나무 펌프, 나무 개머리판
    o.s.box(0, -0.036, -0.02, 0.044, 0.074, 0.17, '#2a2b2f');
    o.s.box(0.0225, -0.01, -0.03, 0.002, 0.03, 0.07, '#1a1a1c');                                      // 탄피 구멍
    o.s.box(0, 0.036, 0.058, 0.012, 0.028, 0.014, '#2a2b2f', 0, { rx: 0.45 }); o.s.box(0, 0.058, 0.066, 0.014, 0.006, 0.018, '#2a2b2f', 0, { rx: 0.45 });
    o.s.cyl(0, 0.03, -0.1, -0.5, 0.013, 0.013, '#202124', { n: 12 });                                  // 총열
    o.s.cyl(0, 0.03, -0.11, -0.23, 0.02, 0.02, '#3a3b40', { n: 10 });                                  // 열 덮개
    for (let i = 0; i < 7; i++) for (const a of [-1, 1]) o.m.box(a * 0.0195, 0.025, -0.13 - i * 0.03, 0.004, 0.011, 0.012, '#060607');
    for (let i = 0; i < 7; i++) o.m.box(0, 0.047, -0.13 - i * 0.03, 0.011, 0.004, 0.012, '#060607');
    o.s.box(0, 0.045, -0.598, 0.005, 0.005, 0.005, '#e8e0c0');                                          // 가늠쇠 구슬
    o.s.cyl(0, -0.006, -0.1, -0.38, 0.011, 0.011, '#1a1a1c', { n: 10 });                               // 탄창관
    o.s.box(0, -0.012, -0.5, 0.012, 0.05, 0.014, '#2a2b2f');
    o.m.box(0, -0.052, 0.1, 0.036, 0.054, 0.1, '#8a4a20', 0, { rx: 0.15 });
    grain(o, 0, -0.092, 0.24, 0.04, 0.08, 0.2, '#8a4a20', '#6a3616', 3, { rx: 0.12 });
    o.m.box(0, -0.13, 0.345, 0.042, 0.096, 0.012, '#1a1a1c', 0, { rx: 0.12 });
    o.s.box(0, -0.062, 0.02, 0.006, 0.006, 0.05, '#2a2b2f'); o.s.box(0, -0.05, 0.03, 0.004, 0.02, 0.005, '#3a3a40');
    const pm = M('pump');
    pm.m.cyl(0, -0.006, -0.2, -0.14, 0.023, 0.023, '#9a5a2a', { n: 10 });
    for (let i = 0; i < 6; i++) pm.m.cyl(0, -0.006, -0.212 - i * 0.022, -0.006, 0.0238, 0.0238, '#6a3818', { n: 10 });
    leftHand(pm, j, 0, -0.03, -0.27, 0.046);
    sightY = 0.05; muzzle = [0, 0.03, -0.62]; hip = [0.14, -0.13, -0.27]; ads = -0.2; kick = 1.4;
    rightHand(o, j, 0, -0.035, 0.075, -0.15);
  } else if (id === 'sniper') {
    // 긴 나무 개머리판, 강철 몸통, 굵은 총열 + 소염기, 조준경(앞뒤 렌즈 통, 조절 손잡이), 노리쇠
    grain(o, 0, -0.046, -0.26, 0.044, 0.05, 0.3, '#7a4a22', '#5e3616', 2);
    grain(o, 0, -0.066, 0.0, 0.046, 0.072, 0.22, '#7a4a22', '#5e3616', 2);
    o.m.box(0, -0.076, 0.14, 0.04, 0.062, 0.1, '#7a4a22', 0, { rx: 0.15 });
    grain(o, 0, -0.112, 0.28, 0.044, 0.1, 0.2, '#7a4a22', '#5e3616', 3, { rx: 0.1 });
    o.m.box(0, -0.012, 0.27, 0.04, 0.03, 0.12, '#6a3e1c'); o.m.box(0, -0.15, 0.385, 0.046, 0.11, 0.014, '#141414', 0, { rx: 0.1 });
    o.s.cyl(0, 0.008, 0.07, -0.2, 0.019, 0.019, '#2a2b2f', { n: 12 });                                 // 몸통
    o.s.cyl(0, 0.008, -0.13, -0.58, 0.012, 0.009, '#1c1d20', { n: 12 });                               // 총열
    o.s.cyl(0, 0.008, -0.69, -0.05, 0.014, 0.014, '#2a2b2f', { n: 8 });                                 // 소염기
    for (let i = 0; i < 3; i++) o.m.box(0, 0.002, -0.7 - i * 0.014, 0.03, 0.012, 0.006, '#0a0a0a');
    o.s.cyl(0, 0.075, 0.14, -0.38, 0.018, 0.018, '#141416', { n: 14 });                                // 조준경 통
    o.s.cyl(0, 0.075, -0.16, -0.08, 0.019, 0.028, '#141416', { n: 14 });                               // 앞 렌즈 통
    o.s.cyl(0, 0.075, 0.1, 0.05, 0.022, 0.024, '#141416', { n: 14 });                                  // 눈 대는 곳
    o.s.cyl(0, 0.094, -0.03, 0.02, 0.009, 0.009, '#26272a', { axis: 'y', n: 10 }); o.s.cyl(0.018, 0.075, -0.03, 0.02, 0.009, 0.009, '#26272a', { axis: 'x', n: 10 });
    o.s.box(0, 0.025, -0.11, 0.024, 0.035, 0.018, '#222'); o.s.box(0, 0.025, 0.04, 0.024, 0.035, 0.018, '#222');
    o.g.cyl(0, 0.075, -0.2405, -0.001, 0.026, 0.026, '#3a6a8a', { n: 14 }); o.g.cyl(0, 0.075, 0.1505, 0.001, 0.02, 0.02, '#203040', { n: 14 });
    o.s.box(0, -0.042, -0.0, 0.006, 0.006, 0.05, '#2a2b2f'); o.s.box(0, -0.03, 0.005, 0.004, 0.02, 0.005, '#3a3a40');
    o.s.cyl(0, -0.07, -0.36, 0.012, 0.004, 0.004, '#444', { axis: 'y', n: 6 });                          // 멜빵 고리
    const b = M('bolt');
    b.s.box(0.004, -0.004, -0.004, 0.036, 0.009, 0.009, '#3a3a3e'); b.s.cyl(0.028, 0.0, 0.0, 0.018, 0.009, 0.009, '#2a2a2e', { axis: 'x', n: 10 });
    pivots.bolt = [0.02, 0.012, 0.05];
    sightY = 0.075; muzzle = [0, 0.008, -0.74]; hip = [0.14, -0.14, -0.26]; ads = -0.16; kick = 1.5;
    rightHand(o, j, 0, -0.04, 0.12, -0.15);
    leftHand(o, j, 0, -0.046, -0.3, 0.044);
  } else if (id === 'laser') {
    // 은색 원통 몸체, 톱니 무늬 고리 3개, 끝으로 갈수록 가늘어지는 원뿔 총구, 빛나는 발사구
    o.m.box(0, -0.12, 0.015, 0.034, 0.105, 0.05, '#b4b8c0', 0, { rx: -0.2 });
    for (let i = 0; i < 4; i++) o.m.box(0, -0.11 + i * 0.02, 0.0, 0.0355, 0.012, 0.03, '#3a3a40', 0, { rx: -0.2 }); // 손잡이 홈
    o.s.cyl(0, 0.015, 0.05, -0.2, 0.025, 0.025, '#c9cdd5', { n: 16 });                                  // 몸통
    o.s.cyl(0, 0.015, 0.06, -0.012, 0.02, 0.022, '#9aa0aa', { n: 16 });                                  // 뒤 마개
    for (const z of [-0.02, -0.065, -0.11]) for (let k = 0; k < 6; k++) o.s.cyl(0, 0.015, z + 0.008 - k * 0.0028, -0.0016, 0.0285, 0.0285, k % 2 ? '#6e737c' : '#9a9fa8', { n: 16, ph: k * 0.2 });
    o.s.cyl(0, 0.015, -0.15, -0.09, 0.024, 0.008, '#d2d6de', { n: 16 });                                // 원뿔 총구
    o.s.cyl(0, 0.015, -0.152, -0.008, 0.026, 0.026, '#8d929b', { n: 16 });
    o.g.cyl(0, 0.015, -0.24, -0.006, 0.008, 0.005, '#7af4ff', { n: 10 });
    o.g.box(0.0255, 0.012, -0.1, 0.003, 0.007, 0.07, '#5ae8ff'); o.g.box(-0.0255, 0.012, -0.1, 0.003, 0.007, 0.07, '#5ae8ff');
    o.s.box(0, 0.039, -0.06, 0.01, 0.008, 0.14, '#9aa0aa'); o.s.box(0, 0.047, -0.12, 0.004, 0.006, 0.006, '#e8e8f0'); o.s.box(0, 0.047, 0.0, 0.012, 0.006, 0.006, '#5a5e66');
    o.s.box(0, -0.042, -0.025, 0.006, 0.006, 0.05, '#9aa0aa'); o.s.box(0, -0.03, -0.02, 0.004, 0.018, 0.005, '#5a5e66');
    sightY = 0.05; muzzle = [0, 0.015, -0.255]; hip = [0.12, -0.12, -0.26]; ads = -0.21; kick = 0.4;
    rightHand(o, j, 0, -0.012, 0.01);
    leftHand(o, j, -0.03, -0.092, 0.03, 0.03);
  } else {
    // 근접 무기 (오른손에 들고 위로 세움)
    if (id === 'bat') { o.m.cyl(0, -0.08, 0, 0.2, 0.014, 0.016, '#3a2818', { axis: 'y' }); o.m.cyl(0, 0.12, 0, 0.36, 0.018, 0.03, '#c09458', { axis: 'y' }); o.m.cyl(0, -0.085, 0, 0.012, 0.024, 0.024, '#3a2818', { axis: 'y' }); for (let i = 0; i < 4; i++) o.m.cyl(0, -0.06 + i * 0.03, 0, 0.006, 0.0165, 0.0165, '#20140c', { axis: 'y' }); }
    else if (id === 'axe') { o.m.cyl(0, -0.08, 0, 0.56, 0.015, 0.016, '#6a4a2a', { axis: 'y' }); o.m.box(0, 0.38, -0.05, 0.022, 0.1, 0.12, '#c8303a'); o.s.box(0, 0.37, -0.12, 0.012, 0.13, 0.03, '#d0d0d8'); o.s.box(0, 0.4, 0.035, 0.02, 0.05, 0.05, '#3a3a40'); }
    else { o.m.box(0, -0.05, 0.02, 0.08, 0.1, 0.18, '#e8a040'); o.m.box(0, 0.05, 0.02, 0.03, 0.03, 0.12, '#2a2a2e'); o.s.box(0, -0.0, -0.24, 0.014, 0.06, 0.34, '#c0c0c8'); for (let i = 0; i < 10; i++) o.m.box(0, 0.058, -0.08 - i * 0.032, 0.016, 0.008, 0.014, '#3a3a40'); o.m.box(0.042, -0.03, 0.02, 0.004, 0.06, 0.12, '#2a2a2e'); }
    rightHand(o, j, 0, 0.01, 0.0, 0);
    hip = [0.17, -0.2, -0.32]; sightY = 0; ads = -0.3;
  }
  // 부품 표시
  if (g) {
    if (g.att === 'laser') { o.s.box(0, muzzle[1] - 0.05, muzzle[2] * 0.6, 0.02, 0.02, 0.05, '#2a2a2e'); o.g.box(0, muzzle[1] - 0.045, muzzle[2] * 0.6 - 0.026, 0.008, 0.008, 0.002, '#ff3030'); }
    if (g.att === 'grip' && id !== 'pistol' && id !== 'laser') o.m.box(0, muzzle[1] - 0.1, muzzle[2] * 0.45, 0.02, 0.06, 0.025, '#2a2a2e');
    if (g.att === 'chip') o.g.box(-0.024, -0.02, -0.04, 0.003, 0.012, 0.03, '#ff4a7a');
    if (g.barrel === 'long') { o.s.cyl(0, muzzle[1], muzzle[2], -0.08, 0.014, 0.014, '#26272a'); muzzle = [muzzle[0], muzzle[1], muzzle[2] - 0.08]; }
    if (g.barrel === 'twin') o.s.cyl(0.026, muzzle[1], muzzle[2] + 0.25, -0.25, 0.011, 0.011, '#26272a');
    if (g.barrel === 'short') o.s.cyl(0, muzzle[1], muzzle[2] + 0.02, -0.025, 0.017, 0.017, '#3a3a3e');
    if (g.att === 'drum' && mov.mag) mov.mag.m.cyl(0, -0.2, -0.14, 0.04, 0.045, 0.045, '#3a3a3e', { axis: 'x' });
    const ammoCol = { fire: '#ff7a2a', ice: '#7ae8ff', shock: '#7ab0ff', boom: '#ffd84a', ap: '#c8c8d0' }[g.ammo];
    if (ammoCol) o.g.box(-0.023, -0.005, -0.05, 0.002, 0.006, 0.04, ammoCol);
  }
  if (legend) { o.g.box(0.023, 0.0, muzzle[2] * 0.45, 0.003, 0.006, Math.abs(muzzle[2]) * 0.5, '#ffd84a'); o.g.box(-0.023, 0.0, muzzle[2] * 0.45, 0.003, 0.006, Math.abs(muzzle[2]) * 0.5, '#ffd84a'); }
  return { o, mov, sightY, muzzle, hip, ads, kick, pivots };
}

function meshOf(vb, mat) { if (!vb.p.length) return null; const m = new THREE.Mesh(vb.geometry(), mat); m.frustumCulled = false; return m; }
function addSet(grp, st) { for (const [k, mat] of [['m', vm.mat], ['s', vm.metal], ['g', vm.glowMat]]) { const m = meshOf(st[k], mat); if (m) grp.add(m); } }
function rebuild(key, w) {
  for (const c of [...vm.gun.children]) { vm.gun.remove(c); if (c !== vm.flash) c.traverse(o => o.geometry?.dispose()); }
  const run = G.run, g = run.wpn === 'm' ? null : run.guns[run.wpn];
  const id = w.melee ? w.id : w.body;
  const spec = buildGun(id, g, job(), !!w.legend);
  addSet(vm.gun, spec.o);
  vm.parts = {};
  for (const [k, st] of Object.entries(spec.mov)) {
    const outer = new THREE.Group(), inner = new THREE.Group(), pv = spec.pivots[k];
    if (pv) inner.position.set(pv[0], pv[1], pv[2]);
    addSet(inner, st); outer.add(inner); vm.gun.add(outer); vm.parts[k] = outer; vm.parts[k + 'R'] = inner;
  }
  vm.gun.add(vm.flash); vm.flash.position.set(spec.muzzle[0], spec.muzzle[1], spec.muzzle[2] - 0.035);
  vm.spec = spec; vm.id = id; vm.key = key;
}

// ---------- 매 프레임 움직임 ----------
const lerp = (a, b, k) => a + (b - a) * k;
const tri = (x, a, b) => x <= a || x >= b ? 0 : Math.sin((x - a) / (b - a) * Math.PI);
export function updateVM(night) {
  const p = G.p, run = G.run; if (!vm.ready || !p) return false;
  const w = curW();
  const key = (w.melee ? 'm:' + w.id : JSON.stringify(run.guns[run.wpn])) + job();
  if (key !== vm.key) rebuild(key, w);
  const S = vm.spec, ads = w.melee ? 0 : p.adsK, R = vm.root, Gn = vm.gun;
  if (p.dead || (w.zoom && ads > 0.82)) { R.visible = false; return false; }
  R.visible = true;
  // 기본 자리: 허리 ↔ 조준
  let x = lerp(S.hip[0] * 0.98, 0, ads), y = lerp(S.hip[1] * 0.9, -S.sightY * SC, ads), z = lerp(S.hip[2] * (isTouch() ? 1.32 : 1.12), S.ads * 0.8, ads); // 터치 화면에선 버튼에 덜 가리게 조금 더 멀리
  let rx = 0, ry = lerp(0.04, 0, ads), rz = 0;
  // 걸음 흔들림·숨쉬기·고개 돌릴 때 따라오기
  const bobK = (p.moveK || 0) * (1 - ads * 0.85), t = G.t;
  x += Math.sin(p.bob) * 0.011 * bobK; y -= Math.abs(Math.cos(p.bob)) * 0.01 * bobK;
  y += Math.sin(t * 1.7) * 0.0025 * (1 - ads);
  const sx = Math.max(-0.08, Math.min(0.08, p.swayX || 0)), sy = Math.max(-0.08, Math.min(0.08, p.swayY || 0));
  x -= sx * 0.12 * (1 - ads * 0.8); y += sy * 0.1 * (1 - ads * 0.8); ry += sx * 0.5; rx += sy * 0.4;
  // 반동
  const k = Math.max(0, p.kickT) / 0.14, kk = k * k * S.kick;
  z += 0.045 * kk; rx += 0.13 * kk * (1 - ads * 0.5); y += 0.006 * kk;
  // 재장전: 총을 내리고 돌려서 탄창 갈기
  if (p.reload > 0 && p.reloadMax) {
    const r = 1 - p.reload / p.reloadMax, d = Math.sin(Math.min(1, r) * Math.PI);
    y -= 0.04 * d; rx += 0.25 * d; rz += 0.22 * d; x -= 0.01 * d;
    if (vm.parts.mag) vm.parts.mag.position.y = -0.28 * (tri(r, 0.1, 0.9) > 0 ? Math.min(1, tri(r, 0.1, 0.9) * 1.6) : 0);
    if (vm.parts.lhand) { vm.parts.lhand.position.set(0.04 * d, -0.08 * d, 0.14 * d); }
    if (vm.parts.pump) vm.parts.pump.position.z = 0.04 * tri(r, 0.6, 0.95);
    if (vm.parts.bolt) vm.parts.bolt.position.z = 0.06 * tri(r, 0.1, 0.9);
  } else {
    if (vm.parts.mag) vm.parts.mag.position.y = 0;
    if (vm.parts.lhand) vm.parts.lhand.position.set(0, 0, 0);
  }
  // 펌프질(산탄총) · 노리쇠 당기기(저격총) · 슬라이드(권총)
  const cyc = p.cycMax ? 1 - Math.max(0, p.cycT) / p.cycMax : 1;
  if (vm.parts.pump && !(p.reload > 0)) { const c = tri(cyc, 0.2, 0.8); vm.parts.pump.position.z = 0.075 * c; rx += 0.05 * c; }
  if (vm.parts.bolt && !(p.reload > 0)) { const c = tri(cyc, 0.15, 0.85); vm.parts.bolt.position.z = 0.07 * c; vm.parts.boltR.rotation.z = 1.1 * Math.min(1, c * 2.2); rz -= 0.12 * c * (1 - ads); }
  if (vm.parts.slide) vm.parts.slide.position.z = 0.028 * k;
  // 무기 바꾸기
  const sw = Math.max(0, p.swapT) / 0.35; y -= 0.22 * sw; rx -= 0.7 * sw;
  // 근접 휘두르기
  if (w.melee) {
    const s = p.swing > 0 ? 1 - p.swing / 0.22 : 0, a = Math.sin(s * Math.PI);
    rx = -0.5 - 0.9 * a + rx; ry = 0.4 - 1.6 * s * (s > 0 ? 1 : 0) + ry; rz = -0.3 + 0.6 * a; x -= 0.08 * a; z -= 0.05 * a;
    if (w.id === 'chainsaw') { rx = -0.05 + rx * 0.2; ry = 0.1; rz = 0; x += Math.sin(t * 60) * 0.0015 * (p.swing > 0 ? 1 : 0); }
  }
  R.position.set(x, y, z); R.rotation.set(rx, ry, rz, 'YXZ');
  // 총구 불빛
  const fl = !w.melee && p.kickT > 0.07;
  vm.flash.visible = fl;
  if (fl) { const s = (0.045 + Math.random() * 0.03) * (w.pellets ? 1.5 : 1); vm.flash.scale.set(s, s, s); vm.flash.rotation.z = Math.random() * 3; vm.flashMat.color.set(w.laser ? '#6af0ff' : '#ffc860'); }
  vm.flashL.intensity = fl ? 3 : 0; vm.flashL.color.set(w.laser ? '#6af0ff' : '#ffcf7a');
  vm.flashL.position.set(x, y + 0.05, z - 0.3);
  // 밝기: 밤에는 어둡게 (손전등만큼만)
  const d = 1 - night;
  vm.amb.intensity = 0.32 + 0.45 * d; vm.rim.intensity = 0.25 + 0.35 * d; vm.hemi.intensity = 0.25 + 0.6 * d; vm.sun.intensity = 0.7 + 1.1 * d;
  vm.glowMat.color.setScalar(w.body === 'laser' ? 0.75 + 0.25 * Math.sin(t * 6) : 1);
  return true;
}
