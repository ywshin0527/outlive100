// OUTLIVE 100 — 블록(복셀) 모양 만들기 도구
import * as THREE from '../lib/three/three.webgpu.js';
export const col = h => new THREE.Color(h);
export class VB {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.groups = []; }
  quad(a, b, c2, d, n, color, uvs) {
    for (const v of [a, b, c2, a, c2, d]) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.c.push(color.r, color.g, color.b); }
    const u = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) this.uv.push(u[k][0], u[k][1]);
  }
  // 바닥 중심(cx, y0, cz), 크기(sx, sy, sz), Y축 회전 ry. noBottom: 바닥면 생략
  box(cx, y0, cz, sx, sy, sz, color, ry = 0, opt = {}) {
    const c = typeof color === 'string' ? col(color) : color;
    const cs = Math.cos(ry), sn = Math.sin(ry), rx = opt.rx || 0, cx2 = Math.cos(rx), sx2 = Math.sin(rx);
    const X = (y, z) => [y * cx2 - z * sx2, y * sx2 + z * cx2];
    const P = (x, y, z) => { [y, z] = X(y, z); return [cx + x * cs + z * sn, y0 + y, cz - x * sn + z * cs]; };
    const N = (x, y, z) => { [y, z] = X(y, z); return [x * cs + z * sn, y, -x * sn + z * cs]; };
    const hx = sx / 2, hz = sz / 2;
    const top = opt.top ? opt.top : shadeC(c, 0.08), side = c, side2 = shadeC(c, -0.1);
    this.quad(P(-hx, sy, hz), P(hx, sy, hz), P(hx, sy, -hz), P(-hx, sy, -hz), N(0, 1, 0), top);
    this.quad(P(-hx, 0, hz), P(hx, 0, hz), P(hx, sy, hz), P(-hx, sy, hz), N(0, 0, 1), side);
    this.quad(P(hx, 0, -hz), P(-hx, 0, -hz), P(-hx, sy, -hz), P(hx, sy, -hz), N(0, 0, -1), side2);
    this.quad(P(hx, 0, hz), P(hx, 0, -hz), P(hx, sy, -hz), P(hx, sy, hz), N(1, 0, 0), side2);
    this.quad(P(-hx, 0, -hz), P(-hx, 0, hz), P(-hx, sy, hz), P(-hx, sy, -hz), N(-1, 0, 0), side);
    if (!opt.noBottom) this.quad(P(-hx, 0, -hz), P(hx, 0, -hz), P(hx, 0, hz), P(-hx, 0, hz), N(0, -1, 0), shadeC(c, -0.3));
  }
  // 원기둥(원뿔대): 시작점 (cx,cy,cz)에서 axis 방향으로 len, 반지름 r1 → r2. 부드러운 그림자
  cyl(cx, cy, cz, len, r1, r2, color, opt = {}) {
    const c = typeof color === 'string' ? col(color) : color, n = opt.n || 12, ph = opt.ph || 0, ax = opt.axis || 'z';
    const M = (u, v, w) => ax === 'z' ? [cx + u, cy + v, cz + w] : ax === 'y' ? [cx + v, cy + w, cz + u] : [cx + w, cy + u, cz + v];
    const N = (u, v, w) => ax === 'z' ? [u, v, w] : ax === 'y' ? [v, w, u] : [w, u, v];
    const flip = len < 0, cc = opt.cap === false ? null : shadeC(c, -0.08);
    const tri = (a, na, b, nb, d, nd, cl) => { const L = flip ? [a, na, d, nd, b, nb] : [a, na, b, nb, d, nd]; for (let k = 0; k < 6; k += 2) { const P = L[k], Q = L[k + 1]; this.p.push(P[0], P[1], P[2]); this.n.push(Q[0], Q[1], Q[2]); this.c.push(cl.r, cl.g, cl.b); this.uv.push(0, 0); } };
    const sl = (r1 - r2) / Math.abs(len || 1);
    for (let i = 0; i < n; i++) {
      const a0 = ph + i / n * Math.PI * 2, a1 = ph + (i + 1) / n * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p00 = M(c0 * r1, s0 * r1, 0), p10 = M(c1 * r1, s1 * r1, 0), p01 = M(c0 * r2, s0 * r2, len), p11 = M(c1 * r2, s1 * r2, len);
      const n0 = N(c0, s0, sl * Math.sign(len || 1)), n1 = N(c1, s1, sl * Math.sign(len || 1));
      tri(p00, n0, p10, n1, p11, n1, c); tri(p00, n0, p11, n1, p01, n0, c);
      if (cc) {
        const z0 = N(0, 0, -Math.sign(len || 1)), z1 = N(0, 0, Math.sign(len || 1));
        if (r1 > 0) tri(M(0, 0, 0), z0, p10, z0, p00, z0, cc);
        if (r2 > 0) tri(M(0, 0, len), z1, p01, z1, p11, z1, cc);
      }
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}
export function shadeC(c, f) { const o = c.clone(); return f >= 0 ? o.lerp(new THREE.Color(1, 1, 1), f) : o.multiplyScalar(1 + f); }
