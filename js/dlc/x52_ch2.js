/* ==========================================================================
   20XX 第二章　過海戰役：05 再戰理大、06 紅磡海底隧道、07 銅鑼灣最後一夜、08 灣仔前線的擺設和變化
   ========================================================================== */

/* ==========================================================================
   05 再戰理大：正門的鐵閘在戰鬥期間一直關着；A 方勝出才打開
   ========================================================================== */
const XGATE = { x: 645.9, z: 639.6, a: Math.atan2(0.425, 0.905), y: 6, w: 4.2 };          // 閘的中心、沿閘的方向（a：由 +X 轉向 +Z）、紅磚平台的高度、門柱離中心多遠。在正門樓梯的頂端：左邊貼着校舍，右邊接着平台的欄杆
const xGateAt = (s, o) => { const c = Math.cos(XGATE.a), n = Math.sin(XGATE.a); return [XGATE.x + c * s - n * (o || 0), XGATE.z + n * s + c * (o || 0)]; };          // s 沿閘，o 向外（樓梯那邊）
/* (x, z) 在閘的座標：[沿閘, 向外] */
const xGateOf = (x, z) => { const c = Math.cos(XGATE.a), n = Math.sin(XGATE.a), dx = x - XGATE.x, dz = z - XGATE.z; return [c * dx + n * dz, c * dz - n * dx]; };
cityProp.x05 = () => {
  const B = WD.B.plain, y = XGATE.y, w = XGATE.w, yaw = -XGATE.a, br = lin(0x9c4e37), br2 = lin(0x7d3d2b), st = lin(0xcfc8b8), bx = (s, o, h0, sx, sy, sz, c, t) => { const q = xGateAt(s, o); B.box(q[0], y + h0 + sy / 2, q[1], sx, sy, sz, yaw, c, t); }, so = (s, o, sx, sz, h) => { const q = xGateAt(s, o); setSlabBox(q[0], q[1], sx, sz, yaw, y, y + h, Math.max(1.05, sx), Math.max(1.05, sz)); };
  for (const s of [-w, w]) { bx(s, 0, 0, 1.15, 4.5, 1.15, br); bx(s, 0, 4.5, 1.45, 0.2, 1.45, st); bx(s, 0, 0, 1.3, 0.35, 1.3, br2); so(s, 0, 1.15, 1.15, 4.7); } bx(w + 1.1, 0, 0, 1.2, 1.15, 0.6, br, st); so(w + 1.1, 0, 1.2, 0.6, 1.15); bx(0, 0, 3.72, w * 2 - 1.1, 0.72, 0.62, br2, st);          // 門柱、接到欄杆的一截矮牆、門楣
  { const T = xText(1024, 112, '#4c2418', [['理　大　正　門', 0.5, 0.52, 0.64, '#f1e9d8', 700]]); for (const k of [1, -1]) { const m = xPlane(T, 5.6, 0.6), q = xGateAt(0, k * 0.33); m.position.set(q[0], y + 4.08, q[1]); m.rotation.y = xFace(-Math.sin(XGATE.a) * k, Math.cos(XGATE.a) * k); WD.root.add(m); } }
  { const q = xGateAt(0, 0); setSlabBox(q[0], q[1], w * 2 - 1.1, 0.3, yaw, y, y + 3.4, w * 2 - 1.1, 1.05); WD.xgate = WD.sh.ops[WD.sh.ops.length - 1]; }          // 關着的閘：實心，AI 也當它走不通
  for (const q of [[668, 595.4, 7.6, 0.28], [700, 640, 6, -0.3], [752, 548, 7, 0.28], [858, 470, 6, 0.28]]) frail('stone', () => { B.box(q[0], y + 0.42, q[1], q[2], 0.84, 0.42, -q[3], br, st); setSlabBox(q[0], q[1], q[2], 0.42, -q[3], y, y + 0.84, q[2], 1.05); });          // 廣場和庭院裡的紅磚矮牆
};
XS.hk20xx_05 = {
  cam: [645.9, 8.4, 639.6, 17, 0.6, 2.0, 0.22],
  /* 兩扇鐵閘，鉸位在門柱內側 */
  start(X) {
    const w = XGATE.w - 0.6, L0 = w - 0.04, mk = k => { const b = new Batch(), ir = lin(0x33393e), g = new THREE.Group(), n = 14; for (let i = 0; i <= n; i++) b.box(-k * (0.04 + i * (L0 - 0.08) / n), 1.75, 0, 0.05, 3.3, 0.05, 0, ir); for (const y of [0.16, 1.55, 3.34]) b.box(-k * L0 / 2, y, 0, L0, 0.09, 0.07, 0, ir); b.box(-k * L0 / 2, 0.8, 0, L0, 1.2, 0.03, 0, lin(0x23282c)); for (let i = 0; i <= n; i++) b.box(-k * (0.04 + i * (L0 - 0.08) / n), 3.46, 0, 0.03, 0.16, 0.03, 0, ir); g.add(b.mesh(G3.mat.plain)); const q = xGateAt(k * w, 0); g.position.set(q[0], XGATE.y, q[1]); g.rotation.y = -XGATE.a; return xAdd(g); };
    X.leaf = [mk(1), mk(-1)]; X.open = 0; X.opening = false; },
  unbar(X) { X.opening = true; const o = WD.xgate; o.lo = o.hi = 1e6; },
  end(w, X) { if (w === 'prot') { XS.hk20xx_05.unbar(X); sfx('gate', XGATE.x, XGATE.z, 1.4); } },
  tick(dt, X) { if (X.opening && X.open < 1) X.open = Math.min(1, X.open + dt / 3.2); const k = ease(X.open) * 1.62; X.leaf[0].rotation.y = -XGATE.a + k; X.leaf[1].rotation.y = -XGATE.a - k; },          // 向校園裡面打開
  /* 行正門：人在校外或者等着重生，就回到閘內；黃頭盔的隊友在門內等。玩家踏出第一步，他們才跟着走 */
  visit(V) {
    const X = GS.x, g = xGateOf(PL.x, PL.z), out = (x, z) => Math.atan2(XGATE.z - z, XGATE.x - x); XS.hk20xx_05.unbar(X); if (!PL.alive || PL.veh || PL.y < 5 || g[1] > -2 || hyp(g[0], g[1]) > 34) xPlace(PL, 654.5, 633.8, XGATE.y, out(654.5, 633.8));
    const pals = GS.units.filter(u => u !== PL && u.side === 'prot' && ROLE[u.role].fac === 'resistance').slice(0, 7), used = GS.units.filter(u => u.side === 'prot').length; while (pals.length < 5) { const u = mkUnit('prot', 'hk_res'); u.n = used + pals.length + 1; u.ai = mkAi(); kitUp(u); pals.push(u); }
    const spot = [[651.4, 636.0], [654.6, 638.8], [657.6, 636.6], [657.4, 631.6], [659.6, 639.4], [660.8, 633.8], [662.6, 637.0]]; pals.forEach((u, i) => { const q = spot[i]; xPlace(u, q[0], q[1], XGATE.y, out(q[0], q[1]) + rnd(-0.35, 0.35)); u.pal = { s: (i & 1 ? 1 : -1) * (1.3 + (i >> 1) * 0.55), b: 0.4 + i * 0.75, w: rnd(0.15, 0.9) }; }); V.pals = pals;
    for (const u of GS.units) if (u.side === 'prot' && u !== PL && !pals.includes(u) && hyp(u.x - XGATE.x, u.z - XGATE.z) < 60) { u.alive = false; u.deadT = 99; } V.px = PL.x; V.pz = PL.z; V.out = xGateOf(PL.x, PL.z)[1] > 0;
    V.tick = () => { if (!V.go && hyp(PL.x - V.px, PL.z - V.pz) > 0.6) V.go = true; const q = xGateOf(PL.x, PL.z), o = q[1] > 0; if (o === V.out) return; V.out = o; if (o && Math.abs(q[0]) < XGATE.w && !V.done) { V.done = X.acted = true; xCaption(xl(xInfo(GS.id).act.done), 7); sfx('birds', PL.x, PL.z, 1, true); } };
  }
};
/* 同行的隊友：跟在玩家左右和後面，玩家停下就停下 */
function xPalAi(u, dt) { const V = GS.visit, q = u.pal, A = u.ai; A.gk = 0; if (V.go && (q.w -= dt) <= 0) { const c = Math.cos(PL.ang), s = Math.sin(PL.ang), mv = PL.spd > 0.6, tx = PL.x - c * q.b - s * q.s, tz = PL.z - s * q.b + c * q.s, d = hyp(tx - u.x, tz - u.z); if (d > (mv ? 0.8 : 3.4)) aiGoTo(u, tx, tz, clamp(0.35 + d * 0.09, 0.4, 0.95)); } aiSteer(u, dt, V.go ? null : { x: XGATE.x, y: XGATE.y, z: XGATE.z }); }

/* ==========================================================================
   06 紅磡海底隧道：封了的隧道口、停滿車的行車線、收費亭，和架在頭頂的行車線燈
   ========================================================================== */
const XTOLL = {
  gan: [{ z: 812, x: [841.4, 860, 878.6], on: [844.4, 848, 851.6, 855.2, 865, 868.6, 872.2, 875.6] }, { z: 884, x: [860.4, 871.5, 882.8], on: [863.6, 867.6, 875.4, 879.4] }], y: 6.0,          // 兩個龍門架：位置、柱、每盞行車線燈的 x
  grp: [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]],          // 分三組：攻下一區熄一組，最後一組等到結算
  cars: [['bus', 871.6, 864, 1.7], ['lorry', 861.4, 872, -1.42]]
};
cityProp.x06 = () => {
  const B = WD.B.plain, cc = lin(0xa7a59c), c2 = lin(0x8d8b84), dk = lin(0x2f3437), st = lin(0x6d7579), ye = lin(0xe8b818), box = (x, y, z, sx, sy, sz, c, t) => B.box(x, y + sy / 2, z, sx, sy, sz, 0, c, t);
  /* 隧道口：兩個洞都落了鋼閘，前面橫着紅白欄 */
  for (const [a, b] of [[862, 871], [880.2, 882], [891.2, 902]]) box((a + b) / 2, 0, 951, b - a, 5.6, 8, cc, c2); box(882, 5.6, 951, 40, 2.8, 8, cc, c2); box(882, 8.4, 950.6, 41, 0.5, 8.8, c2); for (const x of [875.6, 886.6]) { box(x, 0, 949, 9.4, 5.6, 0.4, dk); for (let k = 0; k < 9; k++) box(x, 0.3 + k * 0.6, 948.74, 9.2, 0.1, 0.12, lin(0x454c50)); box(x, 0.85, 945.6, 8.2, 0.22, 0.1, lin(0xf0eee6)); for (let k = -3; k <= 3; k += 2) box(x + k * 1.12, 0.85, 945.54, 1.1, 0.22, 0.04, lin(0xb8241c)); for (const s of [-3.8, 3.8]) box(x + s, 0, 945.6, 0.12, 1.1, 0.5, st); setSlabBox(x, 945.6, 8.2, 0.4, 0, 0, 1.15, 8.2, 1.05); }
  setSlabBox(882, 951, 40, 8, 0, 0, 8.4); { const m = xPlane(xText(1024, 128, '#1f5a3a', [['海底隧道', 0.27, 0.52, 0.6, '#f4f3ec', 800], ['Cross-Harbour Tunnel', 0.7, 0.53, 0.42, '#f4f3ec', 600, 0.5]]), 17, 2.1); m.position.set(882, 7.0, 946.95); m.rotation.y = Math.PI; WD.root.add(m); }
  { const m = xPlane(xText(512, 160, '#f3c515', [['隧道封閉', 0.5, 0.36, 0.44, '#17150f', 900], ['TUNNEL CLOSED', 0.5, 0.78, 0.24, '#17150f', 700]]), 5.2, 1.6); m.position.set(875.6, 2.9, 948.66); m.rotation.y = Math.PI; WD.root.add(m); const n = m.clone(); n.position.x = 886.6; WD.root.add(n); }
  /* 龍門架 */
  for (const g of XTOLL.gan) { const a = g.x[0], b = g.x[g.x.length - 1]; for (const x of g.x) { B.cyl(x, 0, g.z, 0.24, XTOLL.y + 0.9, 8, st); box(x, 0, g.z, 1.0, 0.7, 1.0, ye, lin(0x2a2d30)); setSlabBox(x, g.z, 1.0, 1.0, 0, 0, XTOLL.y); } for (const h of [XTOLL.y - 0.1, XTOLL.y + 0.8]) box((a + b) / 2, h, g.z, b - a, 0.14, 0.5, st); for (let x = a + 0.8; x < b; x += 1.6) B.beam([x, XTOLL.y, g.z], [Math.min(b, x + 0.8), XTOLL.y + 0.85, g.z], 0.07, 0.07, st); }
  /* 收費亭：窄窄的安全島，頭尾黃黑相間 */
  for (const x of [842.6, 847.3, 868.6, 873.3]) frail('shed', () => { box(x, 0, 773, 1.1, 0.24, 9.4, c2, lin(0xb9b6ac)); for (const s of [-1, 1]) { box(x, 0.24, 773 + s * 4.1, 0.9, 0.8, 0.8, ye); box(x, 0.5, 773 + s * 4.52, 0.92, 0.2, 0.06, dk); } box(x, 0.24, 773, 1.0, 1.0, 2.3, lin(0xd8d6cc)); box(x, 1.24, 773, 0.94, 0.95, 2.2, lin(0x2a3a44)); box(x, 2.19, 773, 1.35, 0.16, 2.8, lin(0x3a6f94)); setSlabBox(x, 773, 1.05, 2.4, 0, 0, 2.35, 1.05, 2.4); for (const s of [-1, 1]) setSlabBox(x, 773 + s * 4.1, 0.9, 0.9, 0, 0, 1.05, 1.05, 1.05); });
  for (const c of XTOLL.cars) xCar(...c);
  /* 行人路欄杆：上面掛着一塊紙皮 */
  { const x = 838.4, z = 902; for (const y of [0.55, 1.08]) B.box(x, y, z, 0.07, 0.07, 6, 0, st); for (let k = -3; k <= 3; k++) B.box(x, 0.54, z + k, 0.07, 1.08, 0.07, 0, st); setSlabBox(x, z, 0.3, 6, 0, 0, 1.12, 1.05, 6); }
};
/* 行車線燈的三種畫面：紅交叉、熄滅、綠箭嘴 */
const xLane = k => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#0c0e11'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; if (!k) return; g.strokeStyle = k > 1 ? '#3dff7a' : '#ff2f22'; g.lineWidth = 17; g.beginPath(); if (k > 1) { g.moveTo(64, 22); g.lineTo(64, 100); g.moveTo(34, 72); g.lineTo(64, 104); g.lineTo(94, 72); } else { g.moveTo(28, 28); g.lineTo(100, 100); g.moveTo(100, 28); g.lineTo(28, 100); } g.stroke(); });
XS.hk20xx_06 = {
  cam: [868, 5.6, 812, 26, 0.2, 1.35, 0.25],
  start(X) {
    const T = [0, 1, 2].map(xLane), G = new THREE.PlaneGeometry(1.7, 1.7); X.lane = []; for (const g of XTOLL.gan) for (const x of g.on) { const S = [1, -1].map(s => { const m = xAdd(new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: T[1] }))); m.position.set(x, XTOLL.y + 0.42, g.z + s * 0.33); m.rotation.y = s > 0 ? 0 : Math.PI; return m; }), h = xAdd(new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xff3a24, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }))); h.position.set(x, XTOLL.y + 0.42, g.z); h.scale.setScalar(4.2);
      X.lane.push({ k: 1, m: S[0], set(k) { this.k = k; for (const m of S) m.material.map = T[k]; h.visible = k > 0; h.material.color.setHex(k > 1 ? 0x35ff76 : 0xff3a24); } }); } X.lane[0].m.material.userData.free = () => T.forEach(t => t.dispose()); X.q = []; },
  /* 換一組燈：逐盞換，每盞之間差一點 */
  swap(X, I, k, w) { I.forEach((i, n) => X.q.push([w + n * 0.3, i, k])); },
  stage(n, X) { XS.hk20xx_06.swap(X, XTOLL.grp[n - 1], 0, 0.4); },
  end(w, X) { X.q.length = 0; X.lane.forEach((q, i) => X.q.push([0.4 + (i % 8) * 0.18, i, w === 'prot' ? 2 : 1])); },
  tick(dt, X) { for (let i = X.q.length - 1; i >= 0; i--) { const q = X.q[i]; if ((q[0] -= dt) > 0) continue; X.lane[q[1]].set(q[2]); sfx('buzz', XTOLL.gan[q[1] < 8 ? 0 : 1].on[q[1] % 8], XTOLL.gan[q[1] < 8 ? 0 : 1].z, 0.8); X.q.splice(i, 1); } }
};

/* ==========================================================================
   07 銅鑼灣最後一夜：沿街的招牌逐個熄滅；維園外圍的燈逐排亮起，草地上圍着一圈收起的黃傘
   ========================================================================== */
const XPARK = {
  /* 三排燈：北面、東面、對着高士威道的南面 */
  rows: [[[2150, 470, 0.6], [2166, 452, 0.6], [2182, 434, 0.6], [2198, 417, 0.6], [2214, 400, 0.6], [2230, 384, 0.6]], [[2252, 398, 2.2], [2268, 414, 2.2], [2284, 430, 2.2], [2300, 447, 2.2], [2316, 463, 2.2]], [[2300, 500, -2.5], [2280, 515, -2.5], [2260, 530, -2.5], [2240, 545, -2.5], [2220, 560, -2.5], [2200, 574, -2.5], [2180, 566, -1.6], [2164, 546, -1.0], [2150, 524, -0.6]]],
  lawn: [2206, 520], signs: [['藥房', '#35e08a', 1788, 588, 0, 1, 8.4], ['電器', '#4ab4ff', 1766, 588, 0, 1, 9.6], ['鞋', '#ff5ab0', 1750, 588, 0, 1, 7.6], ['手信', '#ffb02e', 1732, 588, 0, 1, 9], ['茶餐廳', '#ff4a3a', 1761, 625, 0, -1, 9.4], ['押', '#ff3a3a', 1786, 625, 0, -1, 7.8], ['找換', '#f7e04a', 1812, 625, 0, -1, 8.6], ['書店', '#7dd3ff', 1880, 632, -0.25, -1, 8.6], ['粥麵', '#ff8a2e', 1902, 639, -0.3, -1, 8]]
};
cityProp.x07 = () => { for (const R of XPARK.rows) xLampPosts(R, { h: 6.4, arm: 1.5 }); xBench(2146, 594.6, 0.65); xBench(2152, 588, 0.65); xBench(2166, 470, -2.4); xBench(2246, 404, 2.4); xCar('bus', 1868, 620, 0.32); };
XS.hk20xx_07 = {
  cam: [2206, 3, 520, 30, 9, -0.9, 0.35],
  start(X) {
    X.rows = XPARK.rows.map(R => ({ l: xLampLight(R, { h: 6.4, arm: 1.5, r: 11 }), t: -1 })); X.neon = XPARK.signs.map((s, i) => { const f = xNearWall(s[2], s[3], s[4], s[5]), n = xNeon(s[0], s[1], f[0], s[6], f[1], f[2], f[3], 2.1 * [...s[0]].length); n.set(1); return { n, at: 7 + i * 6.5, st: 0, t: 0 }; }); X.t = 0;
    /* 黃傘：每把一個圓錐，收起的時候又瘦又高 */
    const L0 = X.um = [], r = mulberry(88); for (let i = 0; i < 56; i++) { const a = i / 56 * TAU, d = 1 + (r() - 0.5) * 0.34, x = XPARK.lawn[0] + Math.cos(a) * 25 * d, z = XPARK.lawn[1] + Math.sin(a) * 19 * d; L0.push({ x, z, y: floorAt(x, z, 2), a: r() * TAU, l: (r() - 0.5) * 0.5, k: 0, t: -1, w: 0.4 + i * 0.075 + r() * 0.5 }); }
    const g = new THREE.CylinderGeometry(0.05, 1, 1, 8, 1, false).translate(0, 0.5, 0), m = X.umM = xAdd(new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xf7c92e, emissive: 0x9a7400, flatShading: true, side: THREE.DoubleSide }), L0.length)); m.frustumCulled = false; const sb = new Batch(); for (const q of L0) sb.cyl(q.x, q.y, q.z, 0.024, 1.36, 5, lin(0x2a2d30)); xAdd(sb.mesh(G3.mat.plain)); XS.hk20xx_07.pose(X); },
  pose(X) { const m = X.umM, o = _xo; X.um.forEach((q, i) => { const e = ease(q.k); o.position.set(q.x, q.y + lerp(0.2, 1.0, e), q.z); o.rotation.set(q.l * (1 - e) * 0.4, q.a, q.l * (1 - e) * 0.4); o.scale.set(lerp(0.13, 0.98, e), lerp(1.1, 0.42, e), lerp(0.13, 0.98, e)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; },
  light(X, i, d) { const R = X.rows[i]; if (R && R.t === -1) { R.t = -(d || 0); } },
  stage(n, X) { X.neon.forEach((q, i) => { q.at = Math.min(q.at, X.t + 0.3 + i * 0.35); }); XS.hk20xx_07.light(X, 0, 1.6); },
  end(w, X) { for (const q of X.neon) if (!q.st) { q.st = 1; q.t = 0; } if (w !== 'prot') return; for (let i = 0; i < 3; i++) XS.hk20xx_07.light(X, i, i * 0.6); for (const q of X.um) q.t = -q.w; X.open = 1; },
  tick(dt, X) {
    X.t += dt; for (const q of X.neon) { if (!q.st && X.t > q.at) { q.st = 1; q.t = 0; sfx('buzz', q.n.x, q.n.z, 0.8); } if (q.st === 1) { q.t += dt; q.n.set(q.t > 1.1 ? 0 : hash2((q.t * 14) | 0, q.at) < 0.5 ? 0.15 : 0.95); if (q.t > 1.1) q.st = 2; } }          // 招牌：閃幾下就熄
    if (xLast() && (GS.op ? GS.op.objs[0].p > 0.5 : GS.cap > GS.capHold * 0.5)) XS.hk20xx_07.light(X, 1);          // 佔領過半，第二排
    for (const R of X.rows) { if (R.t === -1 || R.l.k === 1) continue; const a = R.t; R.t = Math.min(9, R.t + dt); if (a <= 0 && R.t > 0) sfx('buzz', XPARK.lawn[0], XPARK.lawn[1], 1); if (R.t > 0) R.l.set(xStrike(R.t)); }
    if (X.open) { let mv = false; for (const q of X.um) { if (q.k >= 1) continue; q.t += dt; if (q.t > 0) { if (!q.k) sfx('umb', q.x, q.z, 0.7); q.k = Math.min(1, q.t / 0.5); } mv = true; } XS.hk20xx_07.pose(X); if (!mv) X.open = 0; } }
};

/* ==========================================================================
   08 灣仔前線：金紫荊廣場的旗杆。勝出之後，A 方玩家可以親手升旗；用的是原版換旗的同一面黑洋紫荊旗
   ========================================================================== */
const XFLAG = { x: 728, z: 150, pz: 126, up: 7.5 };          // 像的位置、旗杆的 z、升到頂要多少秒
cityProp.x08 = () => {
  const y = floorAt(XFLAG.x, XFLAG.z, 2), st = bauhiniaMesh(), F = BAUHINIA; st.position.set(XFLAG.x, y, XFLAG.z); WD.root.add(st); setSlabBox(XFLAG.x, XFLAG.z, 5.2, 5.2, 0, y, y + 3.2); for (const s of [1, -1]) { const x = XFLAG.x + s * F.gap; bauhiniaPole(WD.B.plain, x, y, XFLAG.pz); setSlabBox(x, XFLAG.pz, 0.6, 0.6, 0, y, y + F.pole); }
  xBench(856, 304.4, 0); xBench(846, 305.2, 0.06); xBench(867, 303.6, -0.06); xCar('lorry', 781, 236, -1.5); xPlanter(742, 176, 6, 1.7, 0.2); xPlanter(723.5, 164, 6, 1.7, -0.75);
};
XS.hk20xx_08 = {
  cam: [732, 7, 130, 20, 0.4, 0.9, 0.2],
  start(X) {
    const F = BAUHINIA, x = XFLAG.x + F.gap, y = floorAt(x, XFLAG.pz + 2, 2); X.fy = [y + F.fh / 2 + 0.4, y + F.pole - F.fh / 2 - 0.3]; X.flag = xAdd(bauhiniaFlag('blackbauhinia')); X.flag.visible = false; X.flag.position.set(x, X.fy[0], XFLAG.pz); X.up = -1; X.free = 0;
    /* 旗索：平時緊緊綁在桿腳，勝出之後解開，隨風擺動 */
    const g = X.rope = xAdd(new THREE.Group()), b = new Batch(), c = lin(0xe6dfca); b.box(0, -(F.pole - 1.3) / 2, 0, 0.025, F.pole - 1.3, 0.025, 0, c); b.box(0.05, -(F.pole - 1.3), 0, 0.16, 0.05, 0.05, 0, lin(0x8d9296)); g.add(b.mesh(G3.mat.plain)); g.position.set(x + 0.13, y + F.pole - 0.15, XFLAG.pz); X.wind = 3; },
  end(w, X) { if (w === 'prot') { X.free = 1; sfx('cloth', XFLAG.x, XFLAG.pz, 0.8); } },
  tick(dt, X) {
    if (X.free) { X.free += dt; X.rope.rotation.z = Math.sin(X.free * 1.5) * 0.028; X.rope.rotation.x = 0.02 + Math.sin(X.free * 1.1 + 1) * 0.022; } if ((X.wind -= dt) <= 0) { X.wind = rnd(8, 15); sfx('wind', PL.x + rnd(-30, 30), PL.z - 30, 0.8); }
    if (X.up < 0) return; const t0 = X.up; X.up += dt; const k = Math.min(1, X.up / XFLAG.up), n = Math.floor(X.up / 0.9); X.flag.position.y = lerp(X.fy[0], X.fy[1], ease(k)); if (k < 1 && n !== Math.floor(t0 / 0.9)) sfx('halyard', X.flag.position.x, XFLAG.pz, 0.9); if (k >= 1 && t0 < XFLAG.up) { sfx('cloth', X.flag.position.x, XFLAG.pz, 1.4); xCaption(xl(xInfo(GS.id).act.done), 7); } },
  /* 升旗：兵種不限，行到旗杆旁按一下互動鍵。一局一次 */
  visit(V) {
    const X = GS.x, x = XFLAG.x + BAUHINIA.gap, z = XFLAG.pz; if (!PL.alive || PL.veh || hyp(PL.x - x, PL.z - z) > 24) xPlace(PL, x + 3, z + 10, 1, Math.atan2(-10, -3));
    V.near = u => X.up >= 0 || hyp(u.x - x, u.z - z) > 3.4 ? null : { k: 'xflag', text: xl(xInfo(GS.id).act.hint), hold: 0, act() { if (X.up >= 0) return; X.up = 0; X.acted = V.done = true; X.flag.visible = true; sfx('halyard', x, z, 1); } }; }
};
