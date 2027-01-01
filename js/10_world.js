/* ==========================================================================
   1. 場地：由烘焙好的真實街道數據建立 3D 世界 + 碰撞格網 + 導航
   座標：X 向東、Z 向南、Y 向上；原點在戰區西北角；1 單位 = 1 米。
   ========================================================================== */
const G3 = { renderer:null, scene:null, camera:null, world:null, sun:null, hemi:null, tex:{}, mat:{} };
const WD = { map:null, GW:0, GH:0, terr:null, tg:null, lo:null, hi:null, block:null, kind:null, road:null, nav:null, poles:null, sh:null };
const STEP_UP = 0.62;      // 一步可以跨上的高度
const BODY_H = 1.75;
const BODY_R = 0.36;       // 人的身體半徑

/* ---------- 靜態幾何批次：整張地圖只用十幾個 draw call ---------- */
const _tc = new THREE.Color();
function lin(hex) { _tc.setHex(hex); return [_tc.r, _tc.g, _tc.b]; }
function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.v = 0; }
  vert(x, y, z, nx, ny, nz, c, u, v) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.u.push(u || 0, v || 0); return this.v++; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /* 平面四邊形：四個頂點逆時針（由法線方向看） */
  face(p0, p1, p2, p3, c, uv) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = hyp3(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const q = uv || [0, 0, 1, 0, 1, 1, 0, 1];
    const a = this.vert(p0[0], p0[1], p0[2], nx, ny, nz, c, q[0], q[1]), b = this.vert(p1[0], p1[1], p1[2], nx, ny, nz, c, q[2], q[3]),
          d = this.vert(p2[0], p2[1], p2[2], nx, ny, nz, c, q[4], q[5]), e = this.vert(p3[0], p3[1], p3[2], nx, ny, nz, c, q[6], q[7]);
    this.quad(a, b, d, e);
  }
  /* 有方向的盒：中心 (cx,cy,cz)、尺寸、繞 Y 軸 yaw */
  box(cx, cy, cz, sx, sy, sz, yaw, c, topC) {
    const co = Math.cos(yaw || 0), si = Math.sin(yaw || 0), hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const P = (x, y, z) => [cx + x * co + z * si, cy + y, cz - x * si + z * co];
    const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz), P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
    this.face(v[1], v[0], v[3], v[2], c); this.face(v[4], v[5], v[6], v[7], c);
    this.face(v[0], v[4], v[7], v[3], c); this.face(v[5], v[1], v[2], v[6], c);
    this.face(v[3], v[7], v[6], v[2], topC || c); this.face(v[0], v[1], v[5], v[4], c);
  }
  /* 任意方向的方木：由 a 到 b，截面闊 w（水平方向）× 高 h。用來做斜撐：斜的東西如果用一級級的小方塊砌，看起來會像樓梯。 */
  beam(a, b, w, h, c) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = hyp3(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    let sx = -dz, sy = 0, sz = dx; const sl = Math.hypot(sx, sz); if (sl < 1e-4) { sx = 0; sz = 1; } else { sx /= sl; sz /= sl; }      // s = d × 上方（d 垂直時取 z 軸）
    const ux = sy * dz - sz * dy, uy = sz * dx - sx * dz, uz = sx * dy - sy * dx, hx = L / 2, hy = h / 2, hz = w / 2, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, cz = (a[2] + b[2]) / 2;
    const P = (x, y, z) => [cx + dx * x + ux * y + sx * z, cy + dy * x + uy * y + sy * z, cz + dz * x + uz * y + sz * z];
    const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz), P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
    this.face(v[1], v[0], v[3], v[2], c); this.face(v[4], v[5], v[6], v[7], c); this.face(v[0], v[4], v[7], v[3], c); this.face(v[5], v[1], v[2], v[6], c); this.face(v[3], v[7], v[6], v[2], c); this.face(v[0], v[1], v[5], v[4], c);
  }
  /* 直立柱體（n 邊形） */
  cyl(cx, y0, cz, r, h, n, c, topC, r2) {
    const rt = r2 === undefined ? r : r2;
    for (let k = 0; k < n; k++) {
      const a0 = k / n * TAU, a1 = (k + 1) / n * TAU;
      const p0 = [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r];
      const p2 = [cx + Math.cos(a1) * rt, y0 + h, cz + Math.sin(a1) * rt], p3 = [cx + Math.cos(a0) * rt, y0 + h, cz + Math.sin(a0) * rt];
      this.face(p1, p0, p3, p2, c);
      if (rt > 0.01) { const t = topC || c; const a = this.vert(cx, y0 + h, cz, 0, 1, 0, t), b = this.vert(p3[0], p3[1], p3[2], 0, 1, 0, t), d = this.vert(p2[0], p2[1], p2[2], 0, 1, 0, t); this.i.push(a, d, b); }
    }
  }
  /* 多邊形頂面（或底面）；y 可以是函數 */
  cap(pts, y, c, down, uvScale) {
    const tri = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []);
    const base = this.v, s = uvScale || 0;
    for (const p of pts) this.vert(p[0], typeof y === 'function' ? y(p[0], p[1]) : y, p[1], 0, down ? -1 : 1, 0, c, p[0] * s, p[1] * s);
    for (const t of tri) {
      const A = pts[t[0]], B = pts[t[1]], C = pts[t[2]], cr = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);   // >0：在 (x,z) 平面逆時針 = 朝下
      if ((cr > 0) === !!down) this.i.push(base + t[0], base + t[1], base + t[2]); else this.i.push(base + t[0], base + t[2], base + t[1]);
    }
  }
  /* 多邊形牆：pts 為 ringCCW 的結果（外法線 = (dz,-dx)） */
  walls(pts, y0, y1, c, bay, floorH) {
    let acc = 0;
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
      const u0 = bay ? Math.round(acc / bay) : 0, u1 = bay ? u0 + Math.max(1, Math.round(L / bay)) : 1; acc += L;
      const v1 = floorH ? Math.max(1, Math.round((y1 - y0) / floorH)) : 1;
      this.face([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], c, [u1, 0, u0, 0, u0, v1, u1, v1]);
    }
  }
  /* 圓滑曲面：f(u, v) → [x, y, z]，u、v 由 0 到 1，分成 nu × nv 格；c＝顏色，或者 (u, v) → 顏色；u 由 +X 轉向 +Z、v 向上的時候，正面就是外面；flip＝翻轉 */
  surf(nu, nv, f, c, flip) {
    const a = this.v, e = 2e-3, cl = q => q < 0 ? 0 : q > 1 ? 1 : q, fn = typeof c === 'function', k = flip ? 1 : -1;
    const nrm = (u, v) => { const a0 = f(cl(u - e), v), a1 = f(cl(u + e), v), b0 = f(u, cl(v - e)), b1 = f(u, cl(v + e)), x1 = a1[0] - a0[0], y1 = a1[1] - a0[1], z1 = a1[2] - a0[2], x2 = b1[0] - b0[0], y2 = b1[1] - b0[1], z2 = b1[2] - b0[2]; return [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v); let n = nrm(u, v), l = hyp3(n[0], n[1], n[2]); if (l < 1e-10) { n = nrm(u, v < 0.5 ? v + 0.5 / nv : v - 0.5 / nv); l = hyp3(n[0], n[1], n[2]) || 1; }          // 收成一點的地方（頭頂）：借旁邊的法線
      this.vert(p[0], p[1], p[2], n[0] / l * k, n[1] / l * k, n[2] / l * k, fn ? c(u, v) : c, u, v); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = a + j * (nu + 1) + i, r = q + nu + 1; if (flip) this.quad(q, q + 1, r + 1, r); else this.quad(q, r, r + 1, q + 1); }
  }
  /* 任意方向的圓柱（或圓台）：由 a 到 b，n 邊形，半徑 r → r2；兩端封口 */
  rod(a, b, r, n, c, r2, cc) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hyp3(d[0], d[1], d[2]) || 1, w = d.map(q => q / L), h = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; let s = X(h, w); const sl = hyp3(s[0], s[1], s[2]); s = s.map(q => q / sl); const t = X(w, s), rb = r2 === undefined ? r : r2;
    const P = (o, k, m) => [0, 1, 2].map(i => o[i] + (s[i] * Math.cos(k) + t[i] * Math.sin(k)) * m), v0 = this.v; for (let i = 0; i <= n; i++) { const k = i / n * TAU, N = [0, 1, 2].map(j => s[j] * Math.cos(k) + t[j] * Math.sin(k)), p = P(a, k, r), q = P(b, k, rb); this.vert(p[0], p[1], p[2], N[0], N[1], N[2], c); this.vert(q[0], q[1], q[2], N[0], N[1], N[2], c); }
    for (let i = 0; i < n; i++) { const q = v0 + i * 2; this.i.push(q, q + 2, q + 3, q, q + 3, q + 1); }
    for (const [o, m, k] of [[a, r, -1], [b, rb, 1]]) { if (m < 1e-4) continue; const z = this.vert(o[0], o[1], o[2], w[0] * k, w[1] * k, w[2] * k, cc || c); for (let i = 0; i < n; i++) { const p = P(o, i / n * TAU, m), q = P(o, (i + 1) / n * TAU, m), e = this.vert(p[0], p[1], p[2], w[0] * k, w[1] * k, w[2] * k, cc || c), g = this.vert(q[0], q[1], q[2], w[0] * k, w[1] * k, w[2] * k, cc || c); if (k > 0) this.i.push(z, e, g); else this.i.push(z, g, e); } }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i); return g;
  }
  mesh(mat, shadow) {
    const m = new THREE.Mesh(this.geo(), mat); m.matrixAutoUpdate = false;
    if (shadow) { m.castShadow = shadow > 1; m.receiveShadow = true; }
    return m;
  }
}
function ringCCW(flatPts) {           // [x,z,...] -> [[x,z]...]，統一成「外法線 = (dz,-dx)」的走向
  const pts = []; for (let i = 0; i < flatPts.length; i += 2) pts.push([flatPts[i], flatPts[i + 1]]);
  let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  if (a < 0) pts.reverse();
  return pts;
}
function polyCentroid(pts) { let x = 0, z = 0; for (const p of pts) { x += p[0]; z += p[1]; } return [x / pts.length, z / pts.length]; }
function polyArea(pts) { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
function inPoly(x, z, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function fillPoly(pts, cb) {           // 以 1 米格心掃描填充
  let z0 = 1e9, z1 = -1e9; for (const p of pts) { if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
  z0 = Math.max(0, Math.floor(z0)); z1 = Math.min(WD.GH - 1, Math.ceil(z1));
  for (let iz = z0; iz <= z1; iz++) {
    const zc = iz + 0.5, xs = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > zc) !== (b[1] > zc)) xs.push((b[0] - a[0]) * (zc - a[1]) / (b[1] - a[1]) + a[0]); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) { const xa = Math.max(0, Math.ceil(xs[k] - 0.5)), xb = Math.min(WD.GW - 1, Math.floor(xs[k + 1] - 0.5)); for (let ix = xa; ix <= xb; ix++) cb(ix, iz); }
  }
}

/* 線段 (ax,az)–(bx,bz) 經過的每一個 1 米格 */
function segCells(ax, az, bx, bz, cb) {
  const e = 1e-4, dz = bz - az, z0 = Math.max(0, Math.floor(Math.min(az, bz) - e)), z1 = Math.min(WD.GH - 1, Math.floor(Math.max(az, bz) + e));
  for (let iz = z0; iz <= z1; iz++) {
    let t0 = 0, t1 = 1;
    if (Math.abs(dz) > 1e-9) { const ta = (iz - e - az) / dz, tb = (iz + 1 + e - az) / dz; t0 = Math.max(0, Math.min(ta, tb)); t1 = Math.min(1, Math.max(ta, tb)); if (t0 > t1) continue; }
    const xa = ax + (bx - ax) * t0, xb = ax + (bx - ax) * t1, x0 = Math.max(0, Math.floor(Math.min(xa, xb) - e)), x1 = Math.min(WD.GW - 1, Math.floor(Math.max(xa, xb) + e));
    for (let ix = x0; ix <= x1; ix++) cb(ix, iz);
  }
}

/* ---------- 碰撞 ----------
   格網（1 米）：WD.terr 地面高度；WD.lo／WD.hi 每格一塊實心體的下緣和上緣；WD.kind（2＝橋面，頂面可以走）；WD.block（1＝水，2＝路邊欄杆）；WD.nov（1＝梯級，車不能走；2＝電車站的安全島，只有坦克走得過）。
     格網按格心登記，邊緣最多差半格：導航、AI 的探路和視線、佈置陳設用它。
   外形（WD.sh）：每一塊實心體另外照登記的次序記下真正的輪廓。輪廓經過的格（flag）不看格網：由蓋到這一格的外形逐塊算出這一點的狀態（slabAt）；
     人、車、投射物的碰撞用它——牆畫在哪裡，就在哪裡擋住。
     外形的種類 t：0 樓宇（比原有的高才蓋過去）、1 陳設和牆（直接覆寫）、2 橋面（高度沿橋內插）、3 柱（橋墩、樓底的柱、鐵絲網；上面有橋或樓的話，把它封到柱腳）、4 欄杆（橋的護欄、路邊欄杆：只擋身體）、
       5 平台和梯級（輪廓以內的地面升到那個高度）。 */
function initGrids(M) {
  const GW = WD.GW = Math.ceil(M.W), GH = WD.GH = Math.ceil(M.H), N = GW * GH;
  WD.map = M;
  WD.terr = new Float32Array(N); WD.lo = new Float32Array(N); WD.hi = new Float32Array(N); WD.block = new Uint8Array(N); WD.kind = new Uint8Array(N); WD.nov = new Uint8Array(N); WD.surf = new Uint8Array(N);
  WD.sh = { ops: [], flag: new Uint8Array(N), fill: new Uint8Array(N), rlo: new Float32Array(N).fill(1e9), rhi: new Float32Array(N).fill(-1e9), base: null, off: null, ids: null }; WD.frail = []; WD.frailG = null; WD.fenOf = {};
  WD.tg = null;
  if (M.terr) {                         // 自然地形：每 cell 米一個高度（WD.tg），之間照地面網格的三角形內插（見 terrAt）；格網記格心的高度
    const t = M.terr, raw = atob(t.d), v = new Float32Array(t.w * t.h); for (let i = 0; i < v.length; i++) v[i] = raw.charCodeAt(i) / 10;
    WD.tg = { w: t.w, h: t.h, c: t.cell, v };
    for (let iz = 0; iz < GH; iz++) for (let ix = 0; ix < GW; ix++) WD.terr[iz * GW + ix] = terrAt(ix + 0.5, iz + 0.5);
  }
  if (M.platforms.length || M.stairs.length) WD.sh.base = WD.terr.slice();          // 平台和梯級登記之前的地面
  for (const p of M.platforms) { const pts = ringCCW(p.p); fillPoly(pts, (ix, iz) => { WD.terr[iz * GW + ix] = p.h; }); groundShape(pts, p.h); }
  for (const s of M.stairs) {
    const ax = s.a[0], az = s.a[1], bx = s.b[0], bz = s.b[1], dx = bx - ax, dz = bz - az, L = hyp(dx, dz), nx = -dz / L, nz = dx / L, hw = s.w / 2;
    fillPoly([[ax + nx * hw, az + nz * hw], [bx + nx * hw, bz + nz * hw], [bx - nx * hw, bz - nz * hw], [ax - nx * hw, az - nz * hw]], (ix, iz) => {
      const t = clamp(((ix + 0.5 - ax) * dx + (iz + 0.5 - az) * dz) / (L * L), 0, 1); WD.terr[iz * GW + ix] = s.h0 + (s.h1 - s.h0) * t; WD.nov[iz * GW + ix] = 1; });
    for (let k = 0, n = stairN(s), yaw = Math.atan2(-dz, dx); k < n; k++) groundShape(boxPts(ax + dx * (k + 0.5) / n, az + dz * (k + 0.5) / n, L / n + 0.02, s.w, yaw), s.h0 + (s.h1 - s.h0) * (k + 1) / n);          // 外形：照畫出來的一級級（見 11_build.js）
  }
  if (M.sea) fillPoly(ringCCW(M.sea), (ix, iz) => { WD.block[iz * GW + ix] = 1; });
  for (const a of M.areas) if (a.k === 'water') fillPoly(ringCCW(a.p), (ix, iz) => { WD.block[iz * GW + ix] = 1; });
  for (const c of M.canals || []) fillPoly(ringCCW(c.p), (ix, iz) => { WD.block[iz * GW + ix] = 1; WD.terr[iz * GW + ix] = -c.d; });          // 河道和明渠：比地面低，走不進去；掉進去的東西落在渠底
}
const shapeFlag = (ix, iz) => { WD.sh.flag[iz * WD.GW + ix] |= 1; }, shapeBase = (ix, iz) => { WD.sh.flag[iz * WD.GW + ix] |= 4; };
/* flag：1＝這一格按外形計算；2＝有橋或平台的欄杆，導航要核對（見 navTrim；欄杆由多高到多高記在 rlo、rhi——頭上高架橋的護欄和地面的人無關）；4＝平台或梯級的輪廓經過這一格，地面由 WD.sh.base（平台和梯級登記之前的高度）起計 */
const stairN = s => Math.max(4, Math.round((s.h1 - s.h0) / 0.3));          // 一道梯級分幾級
/* 記下一塊外形。pts＝輪廓；grid＝登記到格網時用的輪廓和它不一樣（窄牆在格網要加厚）就一併給：那些格同樣按外形計算 */
function shapeAdd(t, pts, lo, hi, grid) {
  const n = pts.length, p = new Float64Array(n * 2); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) { const x = p[i * 2] = pts[i][0], z = p[i * 2 + 1] = pts[i][1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  for (let i = 0, j = n - 1; i < n; j = i++) segCells(pts[j][0], pts[j][1], pts[i][0], pts[i][1], shapeFlag);
  if (grid) fillPoly(grid, shapeFlag);
  const o = { t, p, x0, x1, z0, z1, lo, hi, k: 0, rel: 0, fr: 0, f: 0, ax: 0, az: 0, ah: 0, dx: 0, dz: 0, dh: 0, sg: 1, pa: 0, pb: 0, pc: 0, qa: 0, qb: 0, qc: 0 }; WD.sh.ops.push(o); return o;
}
/* 撞得爛的擺設（欄杆、木箱、沙包、巴士站、燈柱、停在路邊的貨車……）：fn 裡面畫進 B.plain 的頂點、放進場景的網格（m）、字牌（c）、登記的外形和柱，記成一件；
   k＝質料，決定壓爛之後的樣子。平時和其他陳設一樣是實心的。外形的 fr＝它屬於哪一件（由 1 數起，0＝壓不爛）。
   開局之後才放進場景、跟着它一齊倒的網格由 dyn() 交出來；壓爛那一刻還有別的東西要變，就寫在 hit(dx, dz) */
function frail(k, fn) {
  const B = WD.B.plain, R = WD.root.children, v0 = B.v, o0 = WD.sh.ops.length, p0 = WD.posts.length, r0 = R.length, c0 = CITY ? CITY.L.length : 0, r = fn(), f = { k, v0, v1: B.v, o: WD.sh.ops.slice(o0), p0, p1: WD.posts.length, t: -1, m: R.slice(r0), c: CITY ? CITY.L.slice(c0) : [] };
  const n = WD.frail.push(f); for (const o of f.o) o.fr = n; return r;
}
/* 高度沿 (ax,az,ah)→(bx,bz,bh) 內插的外形（護欄） */
function shapeSlope(o, ax, az, ah, bx, bz, bh) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; o.ax = ax; o.az = az; o.ah = ah; o.dx = dx / l2; o.dz = dz / l2; o.dh = bh - ah; return o; }
/* 登記完畢：每個要按外形計算的格，列出蓋到它的外形（照登記次序） */
function shapesIndex() {
  const S = WD.sh, GW = WD.GW, N = GW * WD.GH, F = S.flag, off = new Int32Array(N + 1), last = new Int32Array(N), pc = [], po = [];
  S.ops.forEach((o, k) => { const p = o.p, n = p.length / 2, pts = [], hit = (ix, iz) => { const i = iz * GW + ix; if (F[i] && last[i] !== k + 1) { last[i] = k + 1; pc.push(i); po.push(k); off[i + 1]++; } };
    for (let i = 0, j = n - 1; i < n; j = i++) { segCells(p[j * 2], p[j * 2 + 1], p[i * 2], p[i * 2 + 1], hit); pts.push([p[i * 2], p[i * 2 + 1]]); }
    fillPoly(pts, hit); });
  for (let i = 0; i < N; i++) off[i + 1] += off[i];
  const ids = new Int32Array(pc.length), pos = off.slice(0, N); for (let j = 0; j < pc.length; j++) ids[pos[pc[j]]++] = po[j];
  S.off = off; S.ids = ids;
}
function inRing(x, z, p) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const az = p[i + 1], bz = p[j + 1]; if ((az > z) !== (bz > z) && x < (p[j] - p[i]) * (z - az) / (bz - az) + p[i]) c = !c; } return c; }
/* 點到輪廓的水平距離（在輪廓裡面＝0） */
function ringDist(x, z, p) {
  if (inRing(x, z, p)) return 0; let d = 1e18;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ax = p[j], az = p[j + 1], ex = p[i] - ax, ez = p[i + 1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), qx = ax + ex * t - x, qz = az + ez * t - z, q = qx * qx + qz * qz; if (q < d) d = q; }
  return Math.sqrt(d);
}
function addSlabPoly(pts, lo, hi, grid) { const GW = WD.GW; shapeAdd(0, pts, lo, hi, grid); fillPoly(grid || pts, (ix, iz) => { const i = iz * GW + ix; if (hi > WD.hi[i]) { WD.lo[i] = lo; WD.hi[i] = hi; } }); }
/* 陳設、牆：直接覆寫。grid＝登記到格網用的輪廓（不給就和外形一樣） */
function setSlabPoly(pts, lo, hi, kind, grid) { const GW = WD.GW; shapeAdd(1, pts, lo, hi, grid).k = kind || 0; fillPoly(grid || pts, (ix, iz) => { const i = iz * GW + ix; WD.lo[i] = lo; WD.hi[i] = hi; WD.kind[i] = kind || 0; }); }
/* 長方形的實心塊：中心、尺寸（sx 沿 yaw 的方向）。比 THIN 還薄的當作 THIN 厚：碰撞是逐點檢查的，太薄的東西一步就跨過去了。
   gx、gz＝登記到格網用的尺寸：窄牆要給起碼 1.05 米，否則格心可能一個都碰不到，導航就看不見這道牆 */
const THIN = 0.3;
function boxPts(cx, cz, sx, sz, yaw) { const co = Math.cos(yaw), si = Math.sin(yaw), hx = sx / 2, hz = sz / 2, P = (x, z) => [cx + x * co + z * si, cz - x * si + z * co]; return [P(-hx, -hz), P(hx, -hz), P(hx, hz), P(-hx, hz)]; }
function setSlabBox(cx, cz, sx, sz, yaw, lo, hi, gx, gz) { setSlabPoly(boxPts(cx, cz, Math.max(sx, THIN), Math.max(sz, THIN), yaw), lo, hi, 0, gx ? boxPts(cx, cz, gx, gz, yaw) : sx < THIN || sz < THIN ? boxPts(cx, cz, sx, sz, yaw) : null); }
/* 只登記外形的實心塊（橋墩、樓底的柱、鐵絲網、石階）：lo–hi；上面有橋面或樓底的話，把它向下封到這一塊的腳。rel＝高度由所在格的地面起計。
   格網上要不要佔一格由呼叫的地方決定；不佔格的，導航當它不存在，人照樣會被它擋住或者踏上去 */
function addSolid(pts, lo, hi, rel) { shapeAdd(3, pts, lo, hi, pts).rel = rel ? 1 : 0; }
/* 欄杆：只擋身體（投射物穿得過）。腳在 (ax,az,ah)→(bx,bz,bh) 之間內插的高度，高 h；rel＝腳在所在格的地面 */
function addRail(pts, h, rel, ax, az, ah, bx, bz, bh) { const o = shapeAdd(4, pts, 0, h, pts); o.rel = rel ? 1 : 0; if (rel) return; shapeSlope(o, ax, az, ah, bx, bz, bh);
  const S = WD.sh, GW = WD.GW, f0 = Math.min(ah, bh), f1 = Math.max(ah, bh) + h, watch = (ix, iz) => { const i = iz * GW + ix; S.flag[i] |= 2; if (f0 < S.rlo[i]) S.rlo[i] = f0; if (f1 > S.rhi[i]) S.rhi[i] = f1; };
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) segCells(pts[j][0], pts[j][1], pts[i][0], pts[i][1], watch); }            // 路邊欄杆在格網上已經整格擋住；橋的護欄沒有，所以要導航核對
/* 橋面的一段：畫出來的四邊形，頂點依次是 L0、L1、R1、R0；L0、R0 高 h0，L1、R1 高 h1；f＝橋底封到地面。
   高度照畫面的兩個三角形（L0-L1-R1、L0-R1-R0）各自的平面計：橋拐彎的地方截面是斜的，只有這樣腳底才和畫面完全貼合。
   記下的是對角線 L0→R1（ax、az、dx、dz；sg＝L1 在它的哪一邊）和兩個平面 高度＝pa＋pb·x＋pc·z、qa＋qb·x＋qc·z */
function deckPlane(P, hp, Q, hq, R, hr) { const ux = Q[0] - P[0], uz = Q[1] - P[1], vx = R[0] - P[0], vz = R[1] - P[1], det = ux * vz - uz * vx || 1, b = ((hq - hp) * vz - (hr - hp) * uz) / det, c = ((hr - hp) * ux - (hq - hp) * vx) / det; return [hp - b * P[0] - c * P[1], b, c]; }
function addDeckShape(pts, h0, h1, f) {
  const o = shapeAdd(2, pts, 0, 0, pts), A = pts[0], B = pts[1], C = pts[2], D = pts[3], a = deckPlane(A, h0, B, h1, C, h1), b = deckPlane(A, h0, C, h1, D, h0);
  o.ax = A[0]; o.az = A[1]; o.dx = C[0] - A[0]; o.dz = C[1] - A[1]; o.sg = o.dx * (B[1] - A[1]) - o.dz * (B[0] - A[0]) < 0 ? -1 : 1;
  o.pa = a[0]; o.pb = a[1]; o.pc = a[2]; o.qa = b[0]; o.qb = b[1]; o.qc = b[2]; o.f = f ? 1 : 0;
}
/* 平台、梯級的一級：輪廓以內的地面升到 h。照登記的次序，後來的蓋過先前的——和格網上的做法一樣，只是邊緣照真正的輪廓 */
function groundShape(pts, h) { shapeAdd(5, pts, 0, h, null); for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) segCells(pts[j][0], pts[j][1], pts[i][0], pts[i][1], shapeBase); }
/* 圓柱形的實心塊：外形是畫出來的 n 邊形；格網照 12 邊形登記 */
function addSlabCircle(cx, cz, r, lo, hi, n) { const ring = m => { const pts = []; for (let k = 0; k < m; k++) pts.push([cx + Math.cos(k / m * TAU) * r, cz + Math.sin(k / m * TAU) * r]); return pts; }; addSlabPoly(ring(n), lo, hi, ring(12)); }
/* 橋底封到地面的橋（d.f）：梯級（d.s）整條都是；引橋只封低的一截，離地超過 RAMP_OPEN 米就架空，下面走得過人和車。h＝離地多高 */
const RAMP_OPEN = 3.8, rampSolid = (d, h) => !!d.f && (!!d.s || h < RAMP_OPEN);
function addDeckSlab(d, tail) {             // 高架（格網）：沿折線插值高度。tail＝最後一段的橋底也封到地面（實心的梯台）
  const p = d.p, GW = WD.GW, hw = d.w / 2;
  /* 每一段向兩頭各伸出 0.6 米（拐角外側兩段之間的縫也要有格），伸出去的部分是平的。
     求解出來的橋和梯級（d.g）：先登記各段自己的範圍，伸出去的部分後補，而且只補還沒有差不多高的橋面的格——否則梯頂的平台會把緊接着的一格梯面墊到和平台一樣高，
     導航以為那裡有一道踏不上去的坎，整條梯就不認了。手造的橋一次過登記、同一格取最高；立法會的添馬行人天橋因此坡頂在導航裡不相連，AI 不上這條橋，
     立法會行動的兵力是照這個情況調的（接通的話攻方平均少攻下大半個防區） */
  for (let ext = 0; ext < 2; ext++) for (let k = 0; k + 3 < p.length; k += 3) { const tl = tail && k + 6 >= p.length;
    const ax = p[k], az = p[k + 1], ah = p[k + 2], bx = p[k + 3], bz = p[k + 4], bh = p[k + 5], dx = bx - ax, dz = bz - az, L = hyp(dx, dz); if (L < 0.01) continue;
    const nx = -dz / L, nz = dx / L, ex = dx / L * 0.6, ez = dz / L * 0.6;
    fillPoly([[ax - ex + nx * hw, az - ez + nz * hw], [bx + ex + nx * hw, bz + ez + nz * hw], [bx + ex - nx * hw, bz + ez - nz * hw], [ax - ex - nx * hw, az - ez - nz * hw]], (ix, iz) => {
      const t = ((ix + 0.5 - ax) * dx + (iz + 0.5 - az) * dz) / (L * L), h = ah + (bh - ah) * clamp(t, 0, 1), i = iz * GW + ix;
      if ((d.g ? (t < 0 || t > 1) !== (ext === 1) : ext === 1) || h <= WD.terr[i] + 0.25) return;
      const fl = tl || rampSolid(d, h - WD.terr[i] - 0.7);                              // 畫面和碰撞按幾米一段決定架不架空（見 deckMesh）：這裡多封 0.7 米高，導航不會早過它當橋底走得通
      WD.sh.flag[i] |= 1; if (fl) WD.sh.fill[i] = 1;                                       // 橋的真正外形由 addDeckShape 登記；fill＝這一格有封到地面的橋身（上面再疊一條橋，橋底也是實心的）
      if (WD.kind[i] === 2 && (WD.hi[i] > h || (ext && h - WD.hi[i] < 1.2))) { if (fl) WD.lo[i] = WD.terr[i]; return; }
      if (WD.kind[i] !== 2 && WD.hi[i] > h + 0.5 && WD.lo[i] < h) return;                 // 橋頭伸進比它高的樓宇裡：這幾格仍然是樓（否則樓腳會開出一個走得進去的洞）
      const under = WD.kind[i] !== 2 && WD.hi[i] > WD.terr[i] + 0.3 ? WD.lo[i] : 1e9;       // 橋下有矮樓、矮牆：格網一格只記一塊，由它的腳到橋面都當實心（導航不會以為橋底走得過去）
      WD.hi[i] = h; WD.lo[i] = WD.sh.fill[i] ? WD.terr[i] : Math.min(under, Math.max(WD.terr[i], h - 0.6)); WD.kind[i] = 2;       // kind 2 = 可行走的橋面
    });
  }
}
const cellOf = (x, z) => (z | 0) * WD.GW + (x | 0);
const inWorld = (x, z) => x >= 0.5 && z >= 0.5 && x < WD.GW - 0.5 && z < WD.GH - 0.5;
/* 自然地形在 (x, z) 的高度：和畫出來的地面網格是同一個面——每個方格沿「東北角—西南角」的對角線分成兩個三角形（見 11_build.js 的地面） */
function terrAt(x, z) {
  const G = WD.tg, w = G.w, V = G.v, fx = clamp(x / G.c, 0, w - 1.001), fz = clamp(z / G.c, 0, G.h - 1.001), ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = iz * w + ix;
  return u + v <= 1 ? V[i] + (V[i + 1] - V[i]) * u + (V[i + w] - V[i]) * v : V[i + w + 1] + (V[i + w] - V[i + w + 1]) * (1 - u) + (V[i + 1] - V[i + w + 1]) * (1 - v);
}
/* (x, z) 這一點的實心塊：下緣、上緣、種類寫入 _lo、_hi、_kd；_gt＝這一點的地面（平台、梯級照外形）；_rl＝腳在高度 y 的人在這一點被欄杆擋住。i＝這一點所在的格。
   一點上面可以疊着幾層橋，一次只回傳一塊——和高度 y 有關的那一塊：腳踏得上去的橋面裡最高的一層；一層都踏不上去（人在橋底）就是頭上最低的一層。
   橋下的矮樓、矮牆也一樣：人在橋面上，算橋面；在橋底，算樓和牆。 */
let _lo = 0, _hi = 0, _kd = 0, _gt = 0, _rl = false, _heavy = false, _hd = BODY_H;          // _heavy：現在是替坦克查，輾得爛的擺設當作沒有；_hd：頭頂要有多少淨空（人的身高；替車查的時候是車高）
function slabAt(x, z, i, y) {
  const S = WD.sh; _rl = false;
  if (!S.off || !S.flag[i]) { _lo = WD.lo[i]; _hi = WD.hi[i]; _kd = WD.kind[i]; _gt = WD.terr[i]; return; }
  let lo = 0, hi = 0, kd = 0, t = S.flag[i] & 4 ? S.base[i] : WD.terr[i]; const ops = S.ops, ids = S.ids, yf = y + STEP_UP + 0.15;
  for (let k = S.off[i], e = S.off[i + 1]; k < e; k++) { const o = ops[ids[k]]; if (x < o.x0 || x > o.x1 || z < o.z0 || z > o.z1 || (_heavy && o.fr) || !inRing(x, z, o.p)) continue;
    if (o.t === 5) t = o.hi;
    else if (o.t === 0) { if (o.hi > hi) { lo = o.lo; hi = o.hi; } }
    else if (o.t === 1) { if (!(kd === 2 && hi <= yf && o.hi <= hi - 0.6)) { lo = o.lo; hi = o.hi; kd = o.k; } }
    else if (o.t === 3) { const g = o.rel ? t : 0; if (kd === 2) lo = t; else if (hi < g + o.hi) { lo = g + o.lo; hi = g + o.hi; kd = 0; } else if (lo > g + o.lo) lo = g + o.lo; }
    else if (o.t === 4) { const h = o.rel ? t : o.ah + o.dh * clamp((x - o.ax) * o.dx + (z - o.az) * o.dz, 0, 1), yb = y > t ? y : t; if (h < yb + BODY_H && h + o.hi > yb + 0.45) _rl = true; }
    else { const h = (o.dx * (z - o.az) - o.dz * (x - o.ax)) * o.sg >= 0 ? o.pa + o.pb * x + o.pc * z : o.qa + o.qb * x + o.qc * z;
      if (h <= t + 0.05) continue;
      if (kd === 2 && Math.abs(h - hi) < 0.3) { if (o.f) lo = t; if (h > hi) hi = h; }            /* 同一層的兩塊橋面疊在一起（接駁的位置）：其中一塊封到地面，這一點就是實心的 */
      else if (kd === 2 ? ((hi <= yf) === (h <= yf) ? (h <= yf) === (h > hi) : h <= yf) : !(hi > h + 0.5 && lo < h) && !(hi > t && hi <= h - 0.6 && h > yf)) { hi = h; lo = o.f ? t : Math.max(t, h - 0.6); kd = 2; } } }           /* 橋頭伸進比它高的樓宇裡：那一點仍然是樓 */
  _lo = lo; _hi = hi; _kd = kd; _gt = t;
}
/* 腳在高度 y 的人，站在 (x,z) 會踩在哪個高度。平時只有橋面算地面；top＝實心塊的頂也站得住（人跳得上去的矮牆、車亭頂） */
function floorAt(x, z, y, top) {
  if (!inWorld(x, z)) return 0;
  slabAt(x, z, cellOf(x, z), y); const t = WD.map.terr ? terrAt(x, z) : _gt;
  return _hi > t && (_kd === 2 || top) && y >= _hi - STEP_UP - 0.15 ? _hi : t;
}
/* 身體佔位檢查：出界／水／欄杆／牆／太高的台階都算阻擋。_bk＝被甚麼擋住（1 界外或水、2 欄杆、3 實心塊、4 台階太高） */
let _bk = 0;
function blockedAt(x, z, y, top) {
  _bk = 1; if (!inWorld(x, z)) return true;
  const i = cellOf(x, z); slabAt(x, z, i, y); const t = _gt;
  if (WD.block[i] === 1 && !(_kd === 2 && _hi > t && y >= _hi - STEP_UP - 0.15)) return true;          // 水面：只有跨過它的橋面走得過
  _bk = 2; if (_rl) return true;
  let f = t;
  if (_hi > t) { if ((_kd === 2 || top) && y >= _hi - STEP_UP - 0.15) f = _hi; else { const yb = y > t ? y : t; _bk = 3; if (_lo < yb + _hd && _hi > yb + 0.45) return true; } }          /* 橋底夠不夠高，按這一格的地面量：斜坡上人腳下的高度是內插的，會比這一格的地面略低，否則剛好鑽得進去、裡面卻站不住 */
  _bk = 4; if (f - y > STEP_UP) return true;
  _bk = 0; return false;
}
/* 點在實心體內？（投射物用） */
function solidAt(x, y, z) {
  if (!inWorld(x, z)) return true;
  slabAt(x, z, cellOf(x, z), y); return y < _gt - 0.05 || (_hi > 0 && y < _hi && y > _lo);
}
/* 射線求最近的實心命中距離（玩家近戰／建造預覽／鏡頭用） */
function rayHit(x0, y0, z0, dx, dy, dz, maxD) { for (let t = 0.2; t < maxD; t += 0.2) if (solidAt(x0 + dx * t, y0 + dy * t, z0 + dz * t)) return t; return maxD; }

/* 格網版：導航、AI 的探路和視線用（每一點只查一格，而且和導航看到的世界一致） */
function gridFloor(x, z, y) {
  if (!inWorld(x, z)) return 0;
  const i = cellOf(x, z), t = WD.map.terr ? terrAt(x, z) : WD.terr[i], hi = WD.hi[i];
  return hi > t && WD.kind[i] === 2 && y >= hi - STEP_UP - 0.15 ? hi : t;
}
/* 據點、出生位置、停車位、流場的目標算在哪一層：預設由上面數下來的第一層（橋面）。大街就在高架路底下的地圖（M.low）一律算路面，自己寫明在橋上的（up）才算橋面 */
const lvTop = up => WD.map.low && !up ? 0 : 99;
function gridBlocked(x, z, y) {
  if (!inWorld(x, z)) return true;
  const i = cellOf(x, z), t = WD.terr[i], hi = WD.hi[i]; if (WD.block[i] && !(WD.kind[i] === 2 && hi > t && y >= hi - STEP_UP - 0.15)) return true;
  let f = t;
  if (hi > t) { if (WD.kind[i] === 2 && y >= hi - STEP_UP - 0.15) f = hi; else { const yb = y > t ? y : t; if (WD.lo[i] < yb + BODY_H && hi > yb + 0.45) return true; } }
  return f - y > STEP_UP;
}
function gridSolid(x, y, z) {
  if (!inWorld(x, z)) return true;
  const i = cellOf(x, z);
  if (y < WD.terr[i] - 0.05) return true;
  const hi = WD.hi[i]; return hi > 0 && y < hi && y > WD.lo[i];
}
function rayClear(x0, y0, z0, x1, y1, z1) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, d = hyp3(dx, dy, dz), n = Math.max(1, Math.ceil(d / 0.9));
  for (let k = 1; k < n; k++) { const t = k / n; if (gridSolid(x0 + dx * t, y0 + dy * t, z0 + dz * t)) return false; }
  return true;
}

/* 腳在高度 y 的人走直線 (x0,z0)–(x1,z1)，有沒有經過立了護欄、而且護欄擋得住他的格（格網看不見護欄：AI 想直線走過去之前先問這個） */
let _rc = false, _ry = 0; const railAt = (i, y) => (WD.sh.flag[i] & 2) !== 0 && WD.sh.rlo[i] < y + BODY_H && WD.sh.rhi[i] > y + 0.45, railSeen = (ix, iz) => { if (railAt(iz * WD.GW + ix, _ry)) _rc = true; };
function railCross(x0, z0, x1, z1, y) { _rc = false; _ry = y; segCells(x0, z0, x1, z1, railSeen); return _rc; }
/* 身體（半徑 r）站在 (x, z, y)：四周八個點有幾個被擋。_bh＝被擋各點的方向加起來（反方向就是出路）、其中有幾點是被牆或欄杆擋住（不是台階） */
const _bh = [0, 0, 0];
function bodyHits(x, z, y, r) {
  const d = r * 0.7071; let n = 0, sx = 0, sz = 0, hard = 0;
  if (blockedAt(x + r, z, y, true)) { n++; sx += 1; if (_bk < 4) hard++; } if (blockedAt(x - r, z, y, true)) { n++; sx -= 1; if (_bk < 4) hard++; }
  if (blockedAt(x, z + r, y, true)) { n++; sz += 1; if (_bk < 4) hard++; } if (blockedAt(x, z - r, y, true)) { n++; sz -= 1; if (_bk < 4) hard++; }
  if (blockedAt(x + d, z + d, y, true)) { n++; sx += 0.7; sz += 0.7; if (_bk < 4) hard++; } if (blockedAt(x - d, z + d, y, true)) { n++; sx -= 0.7; sz += 0.7; if (_bk < 4) hard++; }
  if (blockedAt(x + d, z - d, y, true)) { n++; sx += 0.7; sz -= 0.7; if (_bk < 4) hard++; } if (blockedAt(x - d, z - d, y, true)) { n++; sx -= 0.7; sz -= 0.7; if (_bk < 4) hard++; }
  _bh[0] = sx; _bh[1] = sz; _bh[2] = hard; return n;
}
/* 通用身體移動。前面沒有東西就照走；有東西就先試只走其中一條軸（牆是正南北或者正東西的話，這樣就是沿牆滑行）；高處邊緣有「隱形欄杆」（跳起來才越得過）。
   走得到的不足六成，就由被擋住的幾點估出牆的方向，沿牆試幾個略為偏開的角度（_SL，正數＝偏離牆，偏得多的是用來繞過牆角），第一個走得通、又比逐軸走得多的就是滑行的方向。
   身體已經有一部分嵌在牆裡（落地時擦着牆、被車擠過去）的話，照樣可以走——只要不是向牆裡走、不嵌得更深——所以不會卡死 */
const _SL = [0, 0.15, -0.15, 0.3, -0.3, 0.45, 0.7, 0.95, 1.2];
function moveBody(e, dx, dz, r, air) {
  const y = e.y, D = hyp(dx, dz); let base = -1, bx = 0, bz = 0; if (D < 1e-7) return false;
  const ok = (mx, mz) => {
    const x = e.x + mx, z = e.z + mz; if (!air && y - floorAt(x, z, y, true) > 2.2) return false;
    const n = bodyHits(x, z, y, r); if (!n) return true;
    if (base < 0) { base = bodyHits(e.x, e.z, y, r); bx = _bh[0]; bz = _bh[1]; }
    return base > 0 && n <= base && mx * bx + mz * bz <= 0 && !blockedAt(x, z, y, true);
  };
  if (ok(dx, dz)) { e.x += dx; e.z += dz; return true; }
  let ax = 0, az = 0; if (dx && ok(dx, 0)) ax = dx; else if (dz && ok(0, dz)) az = dz;
  const got = (ax * dx + az * dz) / D;
  if (got < D * 0.6 && bodyHits(e.x + dx, e.z + dz, y, r)) { let nx = _bh[0], nz = _bh[1]; const nl = hyp(nx, nz);
    if (nl >= 0.1) { nx /= nl; nz /= nl; const sg = dz * nx - dx * nz < 0 ? -1 : 1, tx = -nz * sg, tz = nx * sg, p = tx * dx + tz * dz;          // (nx, nz) 指向牆裡，(tx, tz) 沿牆、順着想走的那一邊；p＝這一步沿牆的分量，太小就是正面頂上去：不滑
      if (p >= D * 0.2) for (let k = 0; k < _SL.length; k++) { const c = Math.cos(_SL[k]) * p, s = Math.sin(_SL[k]) * p, mx = tx * c - nx * s, mz = tz * c - nz * s;
        if ((mx * dx + mz * dz) / D > got + 1e-4 && ok(mx, mz)) { ax = mx; az = mz; break; } }
      if (p >= D * 0.2 && !ax && !az) for (const q of [0.06, 0.12, 0.18]) if (ok(tx * p - nx * q, tz * p - nz * q)) { ax = tx * p - nx * q; az = tz * p - nz * q; break; } } }          // 牆上有條窄縫，身體的一點陷了進去：退開幾厘米再走
  e.x += ax; e.z += az; return !!(ax || az);
}
/* (x, z) 高度 y 附近（R 米之內）站得下一個人的位置：腳下有地、身體不碰牆。回傳 [x, y, z]；沒有就回傳 null */
function standNear(x, z, y, R) {
  for (let r = 0; r <= R; r += 0.4) for (let k = 0, n = r ? 12 : 1; k < n; k++) { const a = k / n * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, f = floorAt(px, pz, y + 0.5, true); if (Math.abs(f - y) < 0.6 && !bodyHits(px, pz, f, BODY_R)) return [px, f, pz]; }
  return null;
}
/* 人是不是腳踏實地：站着，或者只是踏下一小級（離腳下的地面不到 0.7 米，又不是正在向上跳）。高處邊緣的隱形欄杆只攔腳踏實地的人：
   跳起來越得過，已經在半空的照樣可以移動；落樓梯、踏下矮一截的橋面那一瞬間不算離地，否則人會趁那幾格走出橋邊 */
function footed(u) { return u.onG || (u.vy <= 0 && u.y - floorAt(u.x, u.z, u.y, true) <= 0.7); }
/* 把人推到 (x, z)（人擠人、車和路障把人頂開、水炮）：那裡站得下、又不是把腳踏實地的人推出高處的邊緣，才推得動 */
function shove(u, x, z) { if (bodyHits(x, z, u.y, BODY_R) || (u.y - floorAt(x, z, u.y, true) > 2.2 && footed(u))) return; u.x = x; u.z = z; }
/* 身體嵌在牆或欄杆裡：每一步向空的一邊退一點；連身體中心都在牆裡（放錯了位置），就直接移到最近站得下的地方 */
function bodyFree(u) {
  const n = bodyHits(u.x, u.z, u.y, BODY_R); if (!n || !_bh[2]) return;
  const sx = _bh[0], sz = _bh[1], l = hyp(sx, sz);
  if (blockedAt(u.x, u.z, u.y, true) && _bk < 4) { if (!u.onG) return;            // 跳起來頭頂到橋底：落下來就沒事
    for (let r = 0.25; r <= 8; r += 0.25) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, x = u.x + Math.cos(a) * r, z = u.z + Math.sin(a) * r, y = floorAt(x, z, u.y + 0.5, true); if (Math.abs(y - u.y) < 1.6 && !bodyHits(x, z, y, BODY_R)) { u.x = x; u.z = z; u.y = y; u.vy = 0; return; } }
  } else if (l > 0.1) { const x = u.x - sx / l * 0.05, z = u.z - sz / l * 0.05; if (bodyHits(x, z, u.y, BODY_R) <= n && !blockedAt(x, z, u.y, true) && !(u.y - floorAt(x, z, u.y, true) > 2.2 && footed(u))) { u.x = x; u.z = z; } }
}

/* ---------- 樹幹和街燈柱 ----------
   人和車都穿不過去。大樹撞不倒；細樹（大小不超過 small）和街燈，車速夠快（treeV、lampV 米／秒；重型車用 crush 開頭的兩個數）就會撞倒，倒了之後不再擋路。
   WD.poles：x／y／z 柱腳、r 半徑、h 高、k 種類（0 大樹和其他撞不倒的柱、1 細樹、2 街燈）、st 狀態（0 豎着、1 正在倒、2 倒了）、id 在實例化網格裡的編號、yaw／s 原來的朝向和大小、fr 屬於一件撞得爛的擺設；
   head／next 是每格 cell 米的格網鏈表；fall 是正在倒下的柱；mesh[k] 是那一種柱的實例化網格。 */
const POLE = { cell: 4, small: 1.0, treeV: 7, lampV: 5, crushTreeV: 3.5, crushLampV: 1.5, fallT: 1.0 };
function polesBuild(L, mesh) {              // L：每根 [x, 柱腳高度, z, 半徑, 高, 種類, 實例編號, 朝向, 大小]
  const n = L.length, GW = Math.ceil(WD.GW / POLE.cell), GH = Math.ceil(WD.GH / POLE.cell);
  const P = WD.poles = { n, GW, GH, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), r: new Float32Array(n), h: new Float32Array(n), k: new Uint8Array(n), st: new Uint8Array(n), id: new Int32Array(n), yaw: new Float32Array(n), s: new Float32Array(n), fr: new Uint8Array(n),
    head: new Int32Array(GW * GH).fill(-1), next: new Int32Array(n), fall: [], mesh };
  for (let i = 0; i < n; i++) { const q = L[i]; P.x[i] = q[0]; P.y[i] = q[1]; P.z[i] = q[2]; P.r[i] = q[3]; P.h[i] = q[4]; P.k[i] = q[5]; P.id[i] = q[6]; P.yaw[i] = q[7]; P.s[i] = q[8];
    const c = Math.min(GH - 1, (q[2] / POLE.cell) | 0) * GW + Math.min(GW - 1, (q[0] / POLE.cell) | 0); P.next[i] = P.head[c]; P.head[c] = i; }
  for (const f of WD.frail) for (let i = f.p0; i < f.p1; i++) P.fr[i] = 1;
}
/* 離 (x, z) 不到 R 米（另加柱身半徑）、高度對得上、還豎着的一根柱；沒有就回傳 -1 */
function poleNear(x, z, y, R) {
  const P = WD.poles; if (!P || !P.n) return -1; const c = POLE.cell, e = R + 0.4, x0 = Math.max(0, ((x - e) / c) | 0), x1 = Math.min(P.GW - 1, ((x + e) / c) | 0), z0 = Math.max(0, ((z - e) / c) | 0), z1 = Math.min(P.GH - 1, ((z + e) / c) | 0);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) for (let i = P.head[cz * P.GW + cx]; i >= 0; i = P.next[i]) { if (P.st[i] || y < P.y[i] - 1.9 || y > P.y[i] + P.h[i]) continue; const dx = P.x[i] - x, dz = P.z[i] - z, rr = R + P.r[i]; if (dx * dx + dz * dz < rr * rr) return i; }
  return -1;
}
/* 這部車以現在的速度撞不撞得倒第 i 根柱。坦克（hard）連大樹都推得倒 */
function poleBreaks(i, C, sp) { const k = WD.poles.k[i]; if (C.hard) return WD.poles.id[i] >= 0 && sp >= (k ? 0.8 : 1.6); const h = heavyVeh(C); return k === 2 ? sp >= (h ? POLE.crushLampV : POLE.lampV) : k === 1 && sp >= (h ? POLE.crushTreeV : POLE.treeV); }
/* 柱向 (fx, fz) 的方向倒下去 */
function poleFall(i, fx, fz) { const P = WD.poles; if (P.st[i]) return; P.st[i] = 1; P.fall.push({ i, t: 0, fx, fz }); if (WD.deco && P.k[i] === 2 && WD.deco.lamp.has(P.id[i])) decoDown(WD.deco.lamp.get(P.id[i])); }
const _ptm = { m: null, q: null, q2: null, a: null, p: null, s: null };
function updPoles(dt) {
  const P = WD.poles; if (!P || !P.fall.length) return;
  if (!_ptm.m) { _ptm.m = new THREE.Matrix4(); _ptm.q = new THREE.Quaternion(); _ptm.q2 = new THREE.Quaternion(); _ptm.a = new THREE.Vector3(); _ptm.p = new THREE.Vector3(); _ptm.s = new THREE.Vector3(); }
  for (let j = P.fall.length - 1; j >= 0; j--) { const f = P.fall[j], i = f.i, ms = P.mesh[P.k[i]]; f.t += dt; const u = Math.min(1, f.t / POLE.fallT), ang = u * u * 1.5;          // 越倒越快，最後幾乎平躺
    _ptm.q.setFromAxisAngle(_ptm.a.set(f.fz, 0, -f.fx), ang); _ptm.q2.setFromAxisAngle(_ptm.a.set(0, 1, 0), P.yaw[i]); _ptm.q.multiply(_ptm.q2);
    _ptm.m.compose(_ptm.p.set(P.x[i], P.y[i] + (u >= 1 ? 0.12 : 0), P.z[i]), _ptm.q, _ptm.s.set(P.s[i], P.s[i], P.s[i])); ms[0].setMatrixAt(P.id[i], _ptm.m); ms[0].instanceMatrix.needsUpdate = true;
    if (P.k[i] === 2) { if (P.off && P.off.has(P.id[i])) { const h = P.offMesh; h[0].setMatrixAt(h[1].indexOf(P.id[i]), _ptm.m); h[0].instanceMatrix.needsUpdate = true; } _ptm.m.compose(_ptm.p, _ptm.q, _ptm.s.set(0, 0, 0)); }          // 街燈倒下：燈頭熄滅（本來已經熄了的，不發光的燈罩跟着倒）
    ms[1].setMatrixAt(P.id[i], _ptm.m); ms[1].instanceMatrix.needsUpdate = true;
    if (ms[2] && f.t === dt) { _ptm.m.compose(_ptm.p, _ptm.q, _ptm.s.set(0, 0, 0)); ms[2].setMatrixAt(P.id[i], _ptm.m); ms[2].instanceMatrix.needsUpdate = true; }          // 樹底的暗影、街燈照在地上的光：一倒就沒有
    if (u >= 1) { P.st[i] = 2; const L = P.h[i] * 0.8; fxDust(P.x[i] + f.fx * L, P.y[i] + 0.3, P.z[i] + f.fz * L, P.k[i] === 2 ? 0xb9b3a4 : 0x5f8a4a, 8); sfx('land', P.x[i] + f.fx * L, P.z[i] + f.fz * L, 1.6); P.fall[j] = P.fall[P.fall.length - 1]; P.fall.pop(); } }
}

/* ---------- 導航：2 米格、兩層（地面／橋面），flow field ---------- */
const NAVC = 2;
function buildNav() {
  const NW = Math.ceil(WD.GW / NAVC), NH = Math.ceil(WD.GH / NAVC), N = NW * NH;
  const h = new Float32Array(N * 2), ok = new Uint8Array(N * 2), cf = new Float32Array(N * 8), GW = WD.GW;
  for (let nz = 0; nz < NH; nz++) for (let nx = 0; nx < NW; nx++) {
    const n = nz * NW + nx; let cnt0 = 0, h0 = 0, cnt1 = 0, h1 = 0, bad0 = 0, lo0 = 1e9, hi0 = -1e9, lo1 = 1e9, hi1 = -1e9;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const ix = nx * 2 + a, iz = nz * 2 + b; if (ix >= WD.GW || iz >= WD.GH) { bad0++; continue; }
      const i = iz * GW + ix, t = WD.terr[i], hi = WD.hi[i]; cf[n * 4 + b * 2 + a] = t; cf[(N + n) * 4 + b * 2 + a] = WD.kind[i] === 2 && hi > t + 0.2 ? hi : t;
      if (WD.block[i] || ix < 1 || iz < 1 || ix > WD.GW - 2 || iz > WD.GH - 2) bad0++;
      else if (hi > t && WD.lo[i] < t + BODY_H && !(WD.kind[i] === 2 && hi - t < 0.5)) bad0++;
      else { cnt0++; h0 += t; if (t < lo0) lo0 = t; if (t > hi0) hi0 = t; }
      if (WD.kind[i] === 2 && hi > t + 0.2) { cnt1++; h1 += hi; if (hi < lo1) lo1 = hi; if (hi > hi1) hi1 = hi; }
    }
    if (bad0 === 0 && hi0 - lo0 <= 1.0) { ok[n] = 1; h[n] = h0 / cnt0; }            // 格內四個角落高低差超過一步＝平台邊緣，不能當路走
    if (cnt1 >= 3 && hi1 - lo1 <= 1.0) { ok[N + n] = 1; h[N + n] = h1 / cnt1; }
  }
  let cost = null;                                     // 指定了主幹道的地圖（design.main）：主幹道最便宜，公園最貴 → 戰線留在大街上
  if (WD.cls) { cost = new Float32Array(N * 2); const K = [1.7, 1, 1.3, 3.6]; for (let nz = 0; nz < NH; nz++) for (let nx = 0; nx < NW; nx++) { const c = K[WD.cls[Math.min(WD.GH - 1, nz * 2) * GW + Math.min(GW - 1, nx * 2)]]; cost[nz * NW + nx] = c; cost[N + nz * NW + nx] = c; } }
  // 鄰接表：每格能走去哪些鄰格只算一次（位 0–7：四個正向 × 兩層；位 8–11：四個斜向；位 12：同格換層）。
  // 尋路和流場每展開一格只查這張表，不用重新比對邊緣高度（逐格比對會佔去大半時間）。
  const adj = new Uint16Array(N * 2);
  for (let node = 0; node < N * 2; node++) { const layer = node >= N ? 1 : 0, n = node - layer * N, nx = n % NW, nz = (n / NW) | 0; let m = 0;
    for (let q = 0; q < 4; q++) { const sx = NB8[q * 2], sz = NB8[q * 2 + 1], ax = nx + sx, az = nz + sz; if (ax < 0 || az < 0 || ax >= NW || az >= NH) continue; const mm = az * NW + ax;
      for (let l2 = 0; l2 < 2; l2++) { const t = l2 * N + mm; if (ok[t] && navStep(cf, node, t, sx, sz)) m |= 1 << (q * 2 + l2); } }
    for (let q = 4; q < 8; q++) { const sx = NB8[q * 2], sz = NB8[q * 2 + 1], ax = nx + sx, az = nz + sz; if (ax < 0 || az < 0 || ax >= NW || az >= NH) continue;
      const t = layer * N + az * NW + ax, o1 = layer * N + nz * NW + ax, o2 = layer * N + az * NW + nx; if (!ok[t] || !ok[o1] || !ok[o2]) continue;
      if (navStep(cf, node, o1, sx, 0) && navStep(cf, o1, t, 0, sz) && navStep(cf, node, o2, 0, sz) && navStep(cf, o2, t, sx, 0)) m |= 1 << (q + 4); }
    const o = (1 - layer) * N + n; if (ok[o] && Math.abs(h[o] - h[node]) < 0.5) m |= 4096;
    adj[node] = m; }
  /* 車輛走得通的格（給自己開車的 AI 用）：格心四周 2.3 米內都是車輪壓得上去的露天地面——沒有牆、沒有樓梯、沒有落差，也不在室內。車身最闊 2.4 米，所以最窄要 4.6 米的通道。
     數值是三個位：1＝走得通；2＝四周八格也全部走得通（寬闊，行車優先）；4＝在馬路上（WD.road，行車優先；草地、行人路也開得過，但要繞得很遠才會選）。
     橋頭、平台邊緣這些換層的位置照實際地面判斷，不看導航層。 */
  const veh = new Uint8Array(N * 2), VR = [], GN = GW * WD.GH, bad = new Uint8Array(GN), row = new Uint8Array(GN), near = new Uint8Array(GN), tall = Math.max(...Object.keys(CFG.VEH).map(k => CFG.VEH[k].hgt)) + 0.05;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b <= 5.3) VR.push(a, b);
  /* 大部分的格都在空曠的平地上，不用逐點檢查：先做一張遮罩，標出兩格之內有牆、水、樓梯、樓板或橋面的 1 米格（near）。
     地面層的格如果不在 near 裡、四周八格都走得通而且高低差不到 0.45 米，就一定通過下面的逐點檢查。 */
  for (let c = 0; c < GN; c++) if (WD.block[c] || WD.nov[c] || WD.hi[c] > WD.terr[c] + 0.2) bad[c] = 1;
  if (WD.poles) for (let i = 0, P = WD.poles; i < P.n; i++) bad[cellOf(P.x[i], P.z[i])] = 1;
  for (let c = 2; c < GN - 2; c++) if (bad[c - 2] | bad[c - 1] | bad[c] | bad[c + 1] | bad[c + 2]) row[c] = 1;
  for (let c = 2 * GW; c < GN - 2 * GW; c++) if (row[c - 2 * GW] | row[c - GW] | row[c] | row[c + GW] | row[c + 2 * GW]) near[c] = 1;
  for (let node = 0; node < N * 2; node++) { if (!ok[node]) continue; const n = node % N, nx = n % NW, nz = (n / NW) | 0, x = (nx + 0.5) * NAVC, z = (nz + 0.5) * NAVC, y = h[node]; let fr = 1;
    if (node < N && (adj[node] & 3925) === 3925 && !near[(nz * 2 + 1) * GW + nx * 2 + 1]) { let flat = 1; for (let q = 0; q < 8 && flat; q++) if (Math.abs(h[n + NB8[q * 2] + NB8[q * 2 + 1] * NW] - y) > 0.45) flat = 0; if (flat) { veh[node] = 1; continue; } }
    if (poleNear(x, z, y, 1.6) >= 0) fr = 0;                                           // 樹和街燈旁邊：車身過不去
    for (let k = 0; k < VR.length && fr; k += 2) { const px = x + VR[k], pz = z + VR[k + 1]; if (gridBlocked(px, pz, y)) { fr = 0; break; } const c = cellOf(px, pz); if (WD.nov[c] || y - gridFloor(px, pz, y) > 1.2 || (WD.kind[c] !== 2 ? WD.hi[c] > y + 1 : WD.hi[c] > WD.terr[c] && y < WD.hi[c] - STEP_UP - 0.15 && WD.lo[c] < Math.max(y, WD.terr[c]) + tall)) fr = 0; }      // 最後一項：頭上有樓板＝室內，車不開進去；橋底要夠最高的車通過才算（引橋低的一端不算）
    veh[node] = fr; }
  for (let node = 0; node < N * 2; node++) { if (!veh[node]) continue; const n = node % N, nx = n % NW, nz = (n / NW) | 0; let wide = nx > 0 && nz > 0 && nx < NW - 1 && nz < NH - 1;
    for (let q = 0; q < 8 && wide; q++) { const m = n + NB8[q * 2] + NB8[q * 2 + 1] * NW; if (!((veh[m] && Math.abs(h[m] - h[node]) < 1.2) || (veh[N + m] && Math.abs(h[N + m] - h[node]) < 1.2))) wide = false; }
    if (wide) veh[node] |= 2;
    const c = (nz * 2 + 1) * GW + nx * 2 + 1; if (WD.road && c < WD.road.length && (WD.road[c] || WD.road[c - 1] || WD.road[c - GW] || WD.road[c - GW - 1])) veh[node] |= 4; }
  WD.nav = { NW, NH, N, h, ok, cost, adj, veh, vc: new Int32Array(N * 2), vn: 0, busy: new Uint8Array(N * 2) };            // busy：這一格現在被停着的車或者路障佔住（見 30_ai.js 的 navBusy），行人繞開
  _ap.cap = N * 2; _ap.g = new Float32Array(N * 2); _ap.came = new Int32Array(N * 2); _ap.st = new Uint32Array(N * 2); _ap.gen = 0;    // A* 的工作陣列在載入時就配好，開打後不再配記憶體
}
/* 導航是按格網建的，看不見橋的護欄（只登記了外形），橋邊也只準到半格。外形的索引建好之後，把護欄附近和橋面上的導航格核對一次：
   兩個相鄰的導航格之間，照實際的碰撞由格心直線走不到格心，就把這條通道拿走，AI 才不會一直頂着護欄走。
   行車格另外要離護欄 2.3 米（和離牆的距離一樣）：橋面高處的邊緣本來就因為落差不算行車格，貼着地面的護欄——落橋位、建在山坡上的橋——要在這裡補上，否則車會抄近路撞上護欄的盡頭。 */
function walkLine(ax, az, ay, bx, bz, by) {            // 人由 a 直線走到 b：沿途站得下、沒有太高的台階、不會踏空，到達時高度對得上
  const n = Math.ceil(hyp(bx - ax, bz - az) / 0.25); let y = floorAt(ax, az, ay + 0.3, true);
  for (let k = 0; k <= n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n), f = floorAt(x, z, y, true); if (f - y > STEP_UP || y - f > 2.2) return false; y = f; if (bodyHits(x, z, y, BODY_R)) return false; }
  return Math.abs(y - by) < 0.9;
}
function navTrim() {
  const nv = WD.nav, NW = nv.NW, NH = nv.NH, N = nv.N, adj = nv.adj, GW = WD.GW, GH = WD.GH, near = new Uint8Array(N * 2);
  /* 要核對的格：地面那一層只看四周有擋得住人的護欄、或者頭上的橋壓得很低的（高架橋底下的空地不用查——橋墩在格網上已經是實心的） */
  for (let nz = 0; nz < NH; nz++) for (let nx = 0; nx < NW; nx++) { let f = 0; for (let iz = Math.max(0, nz * 2 - 1); iz <= Math.min(GH - 1, nz * 2 + 2) && !f; iz++) for (let ix = Math.max(0, nx * 2 - 1); ix <= Math.min(GW - 1, nx * 2 + 2); ix++) { const c = iz * GW + ix, t = WD.terr[c]; if (railAt(c, t) || (WD.kind[c] === 2 && WD.lo[c] < t + BODY_H + 0.3)) { f = 1; break; } } near[nz * NW + nx] = f;
    const d = N + nz * NW + nx; if (!nv.ok[d]) continue; const y = nv.h[d]; f = 0;            // 橋面那一層：四周全是差不多高的橋面、又沒有護欄的（闊橋的中間）不用查
    for (let iz = nz * 2 - 1; iz <= nz * 2 + 2 && !f; iz++) for (let ix = nx * 2 - 1; ix <= nx * 2 + 2; ix++) { const c = iz * GW + ix; if (ix < 0 || iz < 0 || ix >= GW || iz >= GH || WD.kind[c] !== 2 || Math.abs(WD.hi[c] - y) > 0.8 || railAt(c, y)) { f = 1; break; } }
    near[d] = f; }
  const at = (node, o) => { const n = node % N; return o === 0 ? ((n % NW) + 0.5) * NAVC : o === 1 ? (((n / NW) | 0) + 0.5) * NAVC : nv.h[node]; };
  for (let a = 0; a < N * 2; a++) { const m = adj[a]; if (!(m & 4095)) continue; const n = a % N, la = a >= N ? 1 : 0;
    for (let q = 0; q < 8; q++) for (let l2 = 0; l2 < (q < 4 ? 2 : 1); l2++) { const bit = q < 4 ? 1 << (q * 2 + l2) : 1 << (q + 4); if (!(m & bit)) continue;
      const t = n + NB8[q * 2] + NB8[q * 2 + 1] * NW, b = (q < 4 ? l2 : la) * N + t; if (b < a || !(near[a] || near[b])) continue;            // 每一對只核對一次
      if (walkLine(at(a, 0), at(a, 1), at(a, 2), at(b, 0), at(b, 1), at(b, 2))) continue;
      adj[a] &= ~bit; const r = q < 4 ? q ^ 1 : 11 - q; adj[b] &= ~(q < 4 ? 1 << (r * 2 + la) : 1 << (r + 4)); } }
  for (let a = 0; a < N * 2; a++) if (nv.ok[a] && near[a] && !adj[a]) nv.ok[a] = 0;            // 四面都走不通的格（護欄盡頭的死角）：不算導航格，站在裡面的人改由旁邊的格起步
  const veh = nv.veh, R = 2.3;
  for (let k = 0, O = WD.sh.ops; k < O.length; k++) { const o = O[k]; if (o.t !== 4 || o.rel) continue;
    for (let nz = Math.max(0, ((o.z0 - R) / NAVC) | 0); nz <= Math.min(NH - 1, ((o.z1 + R) / NAVC) | 0); nz++) for (let nx = Math.max(0, ((o.x0 - R) / NAVC) | 0); nx <= Math.min(NW - 1, ((o.x1 + R) / NAVC) | 0); nx++) {
      const n = nz * NW + nx; if (!veh[n] && !veh[N + n]) continue; const x = (nx + 0.5) * NAVC, z = (nz + 0.5) * NAVC; if (ringDist(x, z, o.p) >= R) continue;
      const h = o.ah + o.dh * clamp((x - o.ax) * o.dx + (z - o.az) * o.dz, 0, 1);
      for (let l = 0; l < 2; l++) { const a = l * N + n, y = nv.h[a]; if (!veh[a] || h >= y + BODY_H || h + o.hi <= y + 0.45) continue; veh[a] = 0;
        for (let q = 0; q < 8; q++) { const ax = nx + NB8[q * 2], az = nz + NB8[q * 2 + 1]; if (ax < 0 || az < 0 || ax >= NW || az >= NH) continue; const m = az * NW + ax; veh[m] &= ~2; veh[N + m] &= ~2; } } } }            // 旁邊缺了一格的鄰格不算「寬闊」
}
/* 走路到不了大片地方的零星導航格（梯級太窄的行人天橋連同梯腳、圍封的小天井）：不算導航格。出生、站崗、找掩護都不會揀到這些格，站在上面的人由旁邊的格起步 */
function navIsles() {
  const nv = WD.nav, N2 = nv.N * 2, ok = nv.ok, id = new Int32Array(N2), st = [], nb = new Float64Array(40); let n = 0, main = 0, most = 0;
  for (let s = 0; s < N2; s++) { if (!ok[s] || id[s]) continue; let c = 0; id[s] = ++n; st.push(s);
    while (st.length) { c++; const k = navNeighbors(st.pop(), nb); for (let j = 0; j < k; j += 2) { const t = nb[j]; if (ok[t] && !id[t]) { id[t] = n; st.push(t); } } }
    if (c > most) { most = c; main = n; } }
  for (let s = 0; s < N2; s++) if (ok[s] && id[s] !== main) { ok[s] = 0; nv.adj[s] = 0; nv.veh[s] = 0; }
}
/* 車輛走得通的格分成一片片（vc：0＝車開不到；編號相同＝互相開得到）。一張圖通常是一大片，另加平台、天井上的幾小片；vn 是片數。 */
function navParts() {
  const nv = WD.nav, veh = nv.veh, vc = nv.vc, st = [], nb = new Float64Array(40); let vn = 0;
  for (let s = 0; s < nv.N * 2; s++) { if (!veh[s] || vc[s]) continue; vc[s] = ++vn; st.push(s);
    while (st.length) { const k = navNeighbors(st.pop(), nb); for (let j = 0; j < k; j += 2) { const t = nb[j]; if (veh[t] && !vc[t]) { vc[t] = vn; st.push(t); } } } }
  nv.vn = vn;
}
const NB8 = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1];
function navNeighbors(node, out) {       // 回傳可達鄰居（寫入 out：節點、成本 交替），傳回寫入的長度
  const nv = WD.nav, NW = nv.NW, N = nv.N, m = nv.adj[node]; if (!m) return 0;
  const layer = node >= N ? 1 : 0, n = node - layer * N; let k = 0;
  if (m & 255) for (let q = 0; q < 4; q++) { const b = (m >> (q * 2)) & 3; if (!b) continue; const t0 = n + NB8[q * 2] + NB8[q * 2 + 1] * NW;       // 四個正向（可以換層：上落橋）
    if (b & 1) { out[k++] = t0; out[k++] = 1; } if (b & 2) { out[k++] = N + t0; out[k++] = 1; } }
  if (m & 3840) for (let q = 4; q < 8; q++) if (m & (1 << (q + 4))) { const t = layer * N + n + NB8[q * 2] + NB8[q * 2 + 1] * NW; out[k++] = t; out[k++] = 1.414; }   // 四個斜向：只在同一層
  if (m & 4096) { out[k++] = (1 - layer) * N + n; out[k++] = 0.2; }                                            // 同格換層（橋腳）
  return k;
}
/* a→b 是正向鄰格：比較邊界兩側每一對 1 米格的高度（超過一步的高度就是牆／崖） */
function navStep(cf, a, b, sx, sz) {
  const A = a * 4, B = b * 4;
  if (sx > 0) return Math.abs(cf[A + 1] - cf[B]) <= 0.66 && Math.abs(cf[A + 3] - cf[B + 2]) <= 0.66;
  if (sx < 0) return Math.abs(cf[A] - cf[B + 1]) <= 0.66 && Math.abs(cf[A + 2] - cf[B + 3]) <= 0.66;
  if (sz > 0) return Math.abs(cf[A + 2] - cf[B]) <= 0.66 && Math.abs(cf[A + 3] - cf[B + 1]) <= 0.66;
  return Math.abs(cf[A] - cf[B + 2]) <= 0.66 && Math.abs(cf[A + 1] - cf[B + 3]) <= 0.66;
}
function nodeAt(x, z, y) {
  const nv = WD.nav, nx = clamp((x / NAVC) | 0, 0, nv.NW - 1), nz = clamp((z / NAVC) | 0, 0, nv.NH - 1), n = nz * nv.NW + nx;
  if (nv.ok[nv.N + n] && Math.abs(nv.h[nv.N + n] - y) < 1.4 && !(nv.ok[n] && Math.abs(nv.h[n] - y) < Math.abs(nv.h[nv.N + n] - y))) return nv.N + n;
  const far = nv.ok[n] && Math.abs(nv.h[n] - y) >= 3;                     // 這一格只有地面那一層可用，人卻在橋上（站在橋邊不算導航格的位置）：先找附近同一層的格
  if (nv.ok[n] && !far) return n;
  if (nv.ok[nv.N + n] && !far && Math.abs(nv.h[nv.N + n] - y) < 3) return nv.N + n;            // 這一格只有橋面那一層可用，人卻在橋底的地面（腳邊是橋墩、欄杆）：一樣找附近同一層的格，不可以把他算到頭上的橋面去
  let any = -1;                                                            // 最近的可行格：先取直線走得到的（旁邊可能隔着護欄或者橋邊）
  for (let r = 1; r < 5; r++) { let best = -1, bd = 1e9;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const ax = nx + dx, az = nz + dz; if (ax < 0 || az < 0 || ax >= nv.NW || az >= nv.NH) continue;
      for (let m = az * nv.NW + ax, k = 0; k < 2; k++, m += nv.N) { if (!nv.ok[m] || Math.abs(nv.h[m] - y) >= 3) continue; if (any < 0) any = m;
        const cx = (ax + 0.5) * NAVC, cz = (az + 0.5) * NAVC, d = (cx - x) * (cx - x) + (cz - z) * (cz - z); if (d < bd && walkLine(x, z, y, cx, cz, nv.h[m])) { bd = d; best = m; } } }
    if (best >= 0) return best; }
  return any >= 0 ? any : far ? n : -1;
}
/* 由目標點向外做 Dijkstra（成本近似均勻 → 用桶式佇列）。
   可以分幾次做：flowBegin() 開一份工作，flowRun(job, ms) 每次由波前向外推幾毫秒（ms＝0 一口氣做完），做完回傳 true，結果在 job.D。 */
function flowBegin(goals, car) {          // goals: [{x,z,y}] 或導航格的編號；car：只走車輛走得通的格（窄的、不在馬路上的貴一點）
  const nv = WD.nav, D = new Float32Array(nv.N * 2).fill(1e9), V = car ? nv.veh : null, cur = [];
  for (const g of goals) { const s = typeof g === 'number' ? g : nodeAt(g.x, g.z, g.y === undefined ? gridFloor(g.x, g.z, lvTop(g.up)) : g.y); if (s >= 0 && D[s] > 0 && (!V || V[s])) { D[s] = 0; cur.push(s); } }
  return { D, V, cur, guard: 0 };
}
const _fnb = new Float64Array(40);
function flowRun(J, ms) {
  const D = J.D, V = J.V, C = WD.nav.cost, nb = _fnb, t0 = ms ? performance.now() : 0;
  while (J.cur.length && J.guard++ < 4000) {
    const cur = J.cur, next = [];
    for (let qi = 0; qi < cur.length; qi++) {
      const node = cur[qi], d = D[node], k = navNeighbors(node, nb);
      for (let j = 0; j < k; j += 2) { const t = nb[j], m = V ? V[t] : 7; if (!m) continue; const nd = d + nb[j + 1] * (C ? C[t] : 1) * (m & 2 ? 1 : 1.6) * (m & 4 ? 1 : 2.2); if (nd < D[t] - 0.01) { D[t] = nd; next.push(t); } }
    }
    J.cur = next; if (ms && performance.now() - t0 >= ms) return !next.length;
  }
  J.cur = []; return true;
}
function buildFlow(goals, car) { const J = flowBegin(goals, car); flowRun(J, 0); return J.D; }
const _nb = new Float64Array(40), _nb2 = new Float64Array(40);
/* 由 a 格斜走到 b 格，兩邊夾着的兩格都給佔住：一排路障斜斜攔在中間，走不過去 */
function busyCut(a, b) { const s = b > a ? WD.nav.NW : -WD.nav.NW, o = b - a - s, B = WD.nav.busy; return (o === 1 || o === -1) && B[a + s] === 1 && B[a + o] === 1; }
/* 由 (x, z) 直走到第 n 格的格心，中間有沒有擋人的路障 */
function barrAhead(x, z, y, n) { const nv = WD.nav, m = n % nv.N; return lineBlock(x, z, ((m % nv.NW) + 0.5) * NAVC, (((m / nv.NW) | 0) + 0.5) * NAVC, y) === 2; }
/* 沿 flow field 的下一個路點（世界座標）；到了或走不通回傳 null */
function flowStep(D, x, z, y, out) {
  const nv = WD.nav, node = nodeAt(x, z, y); if (node < 0) return null;
  let best = -1, bd = D[node]; out.jam = false;
  { const m = node % nv.N, cx = m % nv.NW, cz = (m / nv.NW) | 0;            // 站的位置不算導航格（nodeAt 取了旁邊的一格）：先走進那一格
    if (bd < 1e8 && (cx !== ((x / NAVC) | 0) || cz !== ((z / NAVC) | 0))) { out.x = (cx + 0.5) * NAVC; out.z = (cz + 0.5) * NAVC; out.d = bd; out.y = nv.h[node]; return out; } }
  if (bd >= 1e8) {                         // 站在流場到不了的格（例如被擠到一個孤立的角落）：先回到相鄰的有效格
    const k0 = navNeighbors(node, _nb); let b = -1, b0 = 1e8;
    for (let j = 0; j < k0; j += 2) if (D[_nb[j]] < b0) { b0 = D[_nb[j]]; b = _nb[j]; }
    if (b < 0) return null; const m = b % nv.N; out.x = ((m % nv.NW) + 0.5) * NAVC; out.z = (((m / nv.NW) | 0) + 0.5) * NAVC; out.d = b0; out.y = nv.h[b]; return out;
  }
  const k = navNeighbors(node, _nb), B = nv.busy; let car = false;                  // car：身邊有停着的車或者路障
  if (B[node]) { let b = -1, b0 = 1e8, cut = false;                  // 貼着路障站：先走到自己這一邊沒有被佔住的一格，不隔着路障硬走
    for (let j = 0; j < k; j += 2) { const t = _nb[j]; if (B[t] || D[t] >= 1e8) continue; if (barrAhead(x, z, y, t)) { cut = true; continue; } if (D[t] < b0) { b0 = D[t]; b = t; } }
    if (cut && b >= 0) { const m = b % nv.N; out.x = ((m % nv.NW) + 0.5) * NAVC; out.z = (((m / nv.NW) | 0) + 0.5) * NAVC; out.d = D[node]; out.y = nv.h[b]; return out; } }
  for (let j = 0; j < k; j += 2) { const t = _nb[j]; if (B[t]) car = true; else if (D[t] + _nb[j + 1] * 0.01 < bd && !busyCut(node, t)) { bd = D[t]; best = t; } }
  if (best < 0 && car) { let sd = D[node];                  // 順路的鄰格全部被佔住：先橫移到旁邊一格——由那一格再走一步，要比現在近
    for (let j = 0; j < k; j += 2) { const t = _nb[j]; if (B[t] || D[t] >= 1e8 || busyCut(node, t)) continue; const k3 = navNeighbors(t, _nb2); for (let i = 0; i < k3; i += 2) { const t2 = _nb2[i]; if (!B[t2] && D[t2] < sd && !busyCut(t, t2)) { sd = D[t2]; best = t; } } } }
  if (best < 0) { out.jam = car; for (let j = 0; j < k; j += 2) { const t = _nb[j]; if (D[t] + _nb[j + 1] * 0.01 < bd) { bd = D[t]; best = t; } } }            // 橫移一格也繞不過去：照樣走過去，由車身把人擠到旁邊；jam＝被車圍住，叫的人可以改用 flowDetour 繞路
  if (best < 0) return null;
  let b2 = best;                           // 再看一步，路線較順（身邊有車就逐格走：兩格之間的直線可能穿過車身）
  const k2 = navNeighbors(best, _nb); let bd2 = D[best];
  if (!car) for (let j = 0; j < k2; j += 2) { const t = _nb[j]; if (!B[t] && D[t] < bd2) { bd2 = D[t]; b2 = t; } }
  const pick = (D[node] - bd2 > 1.5 && b2 !== best) ? b2 : best, n = pick % nv.N;
  out.x = ((n % nv.NW) + 0.5) * NAVC; out.z = (((n / nv.NW) | 0) + 0.5) * NAVC; out.d = D[node]; out.y = nv.h[pick];
  return out;
}
/* 被停着的車圍住（flowStep 的 out.jam）：由現在這一格起，在沒有被佔住的格之間一圈一圈向外找，最先找到、比現在這一格近終點的格就是繞過車身之後的落腳點，寫入 out。
   斜走不由兩部車之間的格角擠過去。找了 _dq 那麼多格都沒有（四面圍死）就回傳 false */
const _dq = new Int32Array(512);
function flowDetour(D, x, z, y, out) {
  const nv = WD.nav, N = nv.N, NW = nv.NW, B = nv.busy, st = _ap.st, gen = ++_ap.gen, s = nodeAt(x, z, y); if (s < 0) return false;
  let h = 0, t = 0; _dq[t++] = s; st[s] = gen;
  while (h < t) { const c = _dq[h++], cm = c % N, cx = cm % NW, cz = (cm / NW) | 0, k = navNeighbors(c, _nb2);
    for (let j = 0; j < k; j += 2) { const n = _nb2[j]; if (st[n] === gen || B[n] || D[n] >= 1e8) continue; const m = n % N, ax = m % NW, az = (m / NW) | 0;
      if (ax !== cx && az !== cz) { const o1 = cz * NW + ax, o2 = az * NW + cx; if (B[o1] || B[N + o1] || B[o2] || B[N + o2]) continue; }
      st[n] = gen; if (D[n] < D[s] - 0.5) { out.x = (ax + 0.5) * NAVC; out.z = (az + 0.5) * NAVC; out.y = nv.h[n]; return true; }
      if (t < _dq.length) _dq[t++] = n; } }
  return false;
}
/* A*：只在要去某個特定地點時用（追近身的對手、拆對方的建造物、走到施工位置、繞過停着的車），有節點上限。
   二叉堆 + 以節點編號為索引的陣列（用「代數」標記，不必每次清零）+ 八方向距離做估計值。
   （每次線性掃 open list、用歐氏距離做估計的寫法太慢：長路徑一次要 10–60 ms，遊戲中途會「頓一下」。） */
const _ap = { cap: 0, gen: 0, g: null, came: null, st: null, hN: new Int32Array(32768), hF: new Float32Array(32768), nb: new Float64Array(40) };
function findPath(x0, z0, y0, x1, z1, y1, maxNodes) {
  const nv = WD.nav, s = nodeAt(x0, z0, y0), t = nodeAt(x1, z1, y1 === undefined ? gridFloor(x1, z1, 99) : y1); if (s < 0 || t < 0) return null;
  if (s === t) return [];
  const N = nv.N, NW = nv.NW, N2 = N * 2, A = _ap;
  if (A.cap !== N2) { A.cap = N2; A.g = new Float32Array(N2); A.came = new Int32Array(N2); A.st = new Uint32Array(N2); A.gen = 0; }
  if (A.gen > 4e9) { A.st.fill(0); A.gen = 0; }
  const g = A.g, came = A.came, st = A.st, gen = ++A.gen, hN = A.hN, hF = A.hF, HC = hN.length, nb = A.nb, tx = (t % N) % NW, tz = ((t % N) / NW) | 0;
  // 八方向距離（直 1、斜 1.414）：沒有障礙時就是真實成本；略略放大 0.2% 讓同分時先走近終點的
  const hf = n => { const m = n % N, dx = Math.abs((m % NW) - tx), dz = Math.abs(((m / NW) | 0) - tz); return (dx > dz ? dx + 0.4142 * dz : dz + 0.4142 * dx) * 1.002; };
  let hn = 0, left = maxNodes || 2500;
  const push = (n, f) => { if (hn >= HC) return; let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hF[p] <= f) break; hN[i] = hN[p]; hF[i] = hF[p]; i = p; } hN[i] = n; hF[i] = f; };
  g[s] = 0; st[s] = gen; came[s] = -1; push(s, hf(s));
  while (hn > 0 && left > 0) {
    const c = hN[0], fc = hF[0]; hn--;
    if (hn > 0) { const ln = hN[hn], lf = hF[hn]; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= hn) break; if (k + 1 < hn && hF[k + 1] < hF[k]) k++; if (hF[k] >= lf) break; hN[i] = hN[k]; hF[i] = hF[k]; i = k; } hN[i] = ln; hF[i] = lf; }
    const gc = g[c]; if (fc > gc + hf(c) + 1e-3) continue;                       // 堆裡過時的記錄
    if (c === t) { const path = []; let k = c; while (k !== s && k >= 0) { const m = k % N; path.push({ x: ((m % NW) + 0.5) * NAVC, z: (((m / NW) | 0) + 0.5) * NAVC }); k = came[k]; } return path.reverse(); }
    left--;
    const k = navNeighbors(c, nb);
    for (let j = 0; j < k; j += 2) { const n = nb[j], ng = gc + nb[j + 1]; if ((st[n] === gen && g[n] <= ng) || (nv.busy[n] && n !== t) || busyCut(c, n) || (c === s && nv.busy[s] && barrAhead(x0, z0, nv.h[s], n))) continue; st[n] = gen; g[n] = ng; came[n] = c; push(n, ng + hf(n)); }
  }
  return null;
}
