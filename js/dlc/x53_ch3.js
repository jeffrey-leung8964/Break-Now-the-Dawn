/* ==========================================================================
   20XX 第三章　維多利亞城戰役：09 金鐘之戰、10 中環軍營、11 光復中環、12 話事人、13 西環風雲的擺設和變化
   ========================================================================== */

/* ==========================================================================
   09 金鐘之戰：行人天橋上掛着一幅半捲的黃布，廣場四周圍着鐵馬；地上是雨後的積水
   ========================================================================== */
const XADM = (() => { const L = xLine(947, 930, 980, 832), q = L.at(64, -2.64);          // 天橋靠廣場的一邊
  const row = (ax, az, bx, bz, skip) => { const l = xLine(ax, az, bx, bz), n = Math.floor(l.L / 2.6), R = []; for (let i = 0; i < n; i++) if (!skip.includes(i)) { const p = l.at(1.3 + i * 2.6, 0); R.push([p[0], p[1], l.yaw]); } return R; };
  return { banner: [q[0], 7.1, q[1]], face: xFace(-L.nx, -L.nz), out: row(916, 886, 951, 898, [5, 6, 7]), inn: row(941, 826, 968, 835, [4, 5, 6]), lamps: [[957, 884, 3.6], [963, 846, 3.4], [924, 884, -1.2], [917, 852, 0.3], [934, 832, 1.2]] }; })();
cityProp.x09 = () => {
  xLampPosts(XADM.lamps, { h: 6.2, arm: 1.4 }); xFencePosts('xfOut', XADM.out); xFencePosts('xfInn', XADM.inn); xCar('bus', 905, 951, 0.12); xPlanter(905, 886.6, 7, 1.8, -0.32); xPlanter(921, 866, 6, 1.6, 1.25);
};
const xBannerTex = () => xText(1024, 346, '#f3c515', [['我哋返嚟喇', 0.5, 0.52, 0.62, '#17150f', 900, 0.94]], (g, w, h) => { const r = mulberry(6); g.fillStyle = 'rgba(160,110,0,.16)'; for (let i = 0; i < 70; i++) g.fillRect(r() * w, r() * h, 2 + r() * 60, 1.5); g.fillStyle = 'rgba(120,80,0,.35)'; g.fillRect(0, 0, w, 9); });
XS.hk20xx_09 = {
  cam: [958, 3.4, 862, 24, 1.6, 2.95, 0.16],
  start(X) {
    const b = XADM.banner, tx = xBannerTex();
    X.ban = xBanner(tx, 17, 5.1, b[0], b[1], b[2], XADM.face, { glow: 0.55, wind: 1 }); X.lit = xLampLight(XADM.lamps, { h: 6.2, arm: 1.4, r: 9 }); X.lit.set(1); X.fo = xFences('xfOut', XADM.out); X.fi = xFences('xfInn', XADM.inn);
    X.mir = xMirror([[954, 866, 5.4, 2.8, 0.5], [946, 858, 3.4, 2, -0.3], [938, 870, 4, 1.8, 0.9], [959, 853, 2.6, 1.5, 0.2], [930, 858, 3, 1.7, -0.6], [948, 884, 3.6, 1.6, 0.1], [936, 842, 2.8, 1.6, 0.7]], [X.ban.m, X.lit.g]); X.pa = 6; },
  /* 攻到廣場：外圍的鐵馬先被推倒 */
  stage(n, X) { if (n >= 2) X.fo.F.forEach((q, i) => X.fo.fall(i, 0.3 + i * 0.22)); },
  end(w, X) { if (w !== 'prot') return; X.ban.to = 1; sfx('cloth', XADM.banner[0], XADM.banner[2], 1.6); X.fi.F.forEach((q, i) => X.fi.fall(i, 0.5 + i * 0.2)); X.fo.F.forEach((q, i) => X.fo.fall(i, 0.2)); },
  tick(dt, X) { X.ban.tick(dt); X.fo.tick(dt); X.fi.tick(dt); if (!X.final && (X.pa -= dt) <= 0) { X.pa = rnd(9, 14); sfx('mic', 940, 815, 1); } },
  draw(X) { X.mir.draw(); }
};

/* ==========================================================================
   10 中環軍營：海旁的軍用碼頭、一排摺閘、軍營的圍牆和閘口。進攻方勝出，摺閘逐扇打開
   ========================================================================== */
/* 碼頭的座標系：s 沿海旁向東，o 向陸地 */
const XCBK = { a: [676, 476], b: [812, 529], n: 14, open: [2, 3, 7, 8, 11], gate: [[700, 651, 1.83, 11], [750.7, 702, Math.PI + 0.22, 7, 0]] };
/* 海旁的街燈：立在摺閘的柱旁邊，燈臂伸向陸地 */
const xCbkLamps = () => { const l = xLine(...XCBK.a, ...XCBK.b), o = l.at(0, 0), q = l.at(0, 1), a = Math.atan2(q[1] - o[1], q[0] - o[0]); return [13, 11, 9, 6, 4, 1].map(i => [...l.at(i * l.L / 14, 9.8), a]); };
cityProp.x10 = () => {
  xLampPosts(xCbkLamps(), {}); const B = WD.B.plain, l = xLine(...XCBK.a, ...XCBK.b); for (const g of XCBK.gate) xGateway(...g); const N = xLoc(...XCBK.gate[0]), E = xLoc(...XCBK.gate[1]), q = (f, s, w) => f(0, s * (w / 2 + 0.9)); xWall([[566, 640], [579.6, 640.6]]); xWall([[621, 644.2], [650, 648], q(N, 1, 11)]); xWall([q(N, -1, 11), [742, 660], [757, 664], q(E, 1, 7)]); xWall([q(E, -1, 7), [742, 742], [735, 772], [727, 800]]);
  xBags(981, 660, -0.2, 6); xBags(999, 672, -0.2, 6); xBags(862, 583, 0.6, 6); xBags(877, 598, 0.6, 6); xBags(698, 620, 0.3, 6); xBags(715, 633, 0.3, 5); xBags(592, 604, 0.3, 6); xBags(612, 618, 0.2, 5); xBags(740, 507, 0.4, 7); xBags(768, 499, 0.3, 6); xBags(753, 490, 1.9, 6); xBags(646, 724, 2.8, 6); xBags(664, 742, 2.9, 6); xBags(668, 722, -1.3, 5);
  xStores([[983, 672, 0, 0.3], [997, 658, 1, 0], [1002, 664, 2, 0.8], [864, 597, 0, 0.2], [879, 586, 1, 0], [700, 632, 2, 0.4], [712, 619, 0, 0.7], [604, 602, 1, 0], [594, 616, 0, 0.3], [744, 514, 0, 0.4], [762, 512, 2, 0.4], [772, 513, 1, 0], [726, 500, 0, 0.9], [650, 740, 2, 0.3], [662, 730, 0, 0.6], [646, 734, 1, 0]]);
  /* 摺閘的柱；兩端向海的一小段是固定的欄柵。關着的一格格過不去 */
  const w = l.L / XCBK.n, col = lin(0x9aa5ab); WD.xfold = []; for (let i = 0; i < XCBK.n; i++) { const p = l.at((i + 0.5) * w, 11); if (XCBK.open.includes(i)) { WD.xfold.push(null); continue; } frail('fence', () => { WD.xfold.push(railBlock(p[0], p[1], w, l.yaw, 2.5)); }); WD.frail[WD.frail.length - 1].hit = () => { const f = GS.x.F[i]; f.op = null; f.flat = true; XS.hk20xx_10.pose(GS.x, f); }; }
  for (const s of [0, l.L]) frail('rail', () => { const p = l.at(s, 6.4); railBlock(p[0], p[1], 9.2, l.yaw + Math.PI / 2, 2.5); for (const h of [0.2, 1.3, 2.5]) B.box(p[0], h, p[1], 9.2, 0.1, 0.07, l.yaw + Math.PI / 2, col); for (let o = 2.2; o < 10.8; o += 0.74) { const e = l.at(s, o); B.box(e[0], 1.35, e[1], 0.05, 2.4, 0.05, l.yaw, col); } });
  const pst = (s, o) => frail('pole', () => { const p = l.at(s, o); B.box(p[0], 1.35, p[1], 0.34, 2.7, 0.34, l.yaw, lin(0x7a848a)); setSlabBox(p[0], p[1], 0.4, 0.4, l.yaw, 0, 2.7, 1.05, 1.05); }); for (let i = 0; i <= 14; i++) pst(i * l.L / 14, 11); for (const s of [0, l.L]) for (let i = 1; i < 3; i++) pst(s, 11 - 4.6 * i);
};
XS.hk20xx_10 = {
  cam: [735, 3, 506, 46, 8, 0.9, 0.16],
  start(X) {
    X.l = xLine(...XCBK.a, ...XCBK.b); const n = XCBK.n, mt = c => new THREE.MeshLambertMaterial({ color: c }), im = (g, c, k) => { const m = xAdd(new THREE.InstancedMesh(g, mt(c), k)); m.frustumCulled = false; return m; }; X.bar = im(new THREE.BoxGeometry(0.05, 2.4, 0.05), 0x9aa5ab, n * 13); X.rail = im(new THREE.BoxGeometry(1, 0.1, 0.07), 0x6d777d, n * 3);
    X.F = WD.xfold.map((op, i) => ({ i, op, k: op ? 0 : 1, to: op ? 0 : 1, w: 0 })); X.G = XCBK.gate.map(g => xLeaves(...g)); X.lamp = xCbkLamps().map(q => xLampLight([q], {})); X.dim = -1; for (const f of X.F) XS.hk20xx_10.pose(X, f); },
  /* 一格摺閘：k＝0 拉直，1 全部摺到柱旁邊；flat＝給坦克撞倒，躺在地上 */
  pose(X, f) { const l = X.l, w = l.L / XCBK.n, L = lerp(w - 0.4, 1.3, f.k), s0 = f.i * w + 0.2; _xo.rotation.set(f.flat ? Math.PI / 2 : 0, l.yaw, 0, 'YXZ'); for (let j = 0; j < 13; j++) { const p = l.at(s0 + j * L / 12, 11 + (f.flat ? 1.35 : (j % 2 ? 0.09 : -0.09) * f.k)); _xo.position.set(p[0], f.flat ? 0.08 : 1.35, p[1]); _xo.scale.set(1, 1, 1); _xo.updateMatrix(); X.bar.setMatrixAt(f.i * 13 + j, _xo.matrix); } const c = l.at(s0 + L / 2, 11); [0.2, 1.3, 2.5].forEach((h, j) => { const e = f.flat ? l.at(s0 + L / 2, 11 + h) : c; _xo.position.set(e[0], f.flat ? 0.06 : h, e[1]); _xo.scale.set(L, 1, 1); _xo.updateMatrix(); X.rail.setMatrixAt(f.i * 3 + j, _xo.matrix); }); X.bar.instanceMatrix.needsUpdate = X.rail.instanceMatrix.needsUpdate = true; },
  end(w, X) { if (w === 'prot') X.F.slice().reverse().forEach((f, i) => { f.to = 1; f.w = 0.8 + i * 0.32; }); else { for (const g of X.G) g.to = 0; X.dim = 0; } },
  tick(dt, X) { if (X.dim >= 0) X.dim += dt; X.lamp.forEach((q, i) => { const t = X.dim - 1 - i * 0.7; q.set(t > 0 ? Math.max(0, 1 - t * 4) : G3.mood.basic > 0.93 ? 0 : 1); });          // 警方守住：街燈由近至遠逐盞熄滅
    for (const f of X.F) { if (f.w > 0) { f.w -= dt; continue; } if (f.k === f.to || f.flat) continue; if (f.op) { const q = X.l.at((f.i + 0.5) * X.l.L / XCBK.n, 11); sfx('clank', q[0], q[1], 0.7); f.op.hi = -1; f.op = null; } f.k = Math.min(1, f.k + dt * 0.9); XS.hk20xx_10.pose(X, f); } for (const g of X.G) g.tick(dt); }
};

/* ==========================================================================
   11 光復中環：街頭的電子報價屏、花園外的石壆、禮賓府的主樓和露天前庭
   ========================================================================== */
/* 大屏幕的一格畫面：上面一行紅字，中間一句，下面是停市的報價 */
function xBoard05(head, line, col) { return xText(1024, 512, '#07090c', [[head, 0.5, 0.17, 0.17, '#ff5a3c', 900], [line, 0.5, 0.5, line.length > 14 ? 0.14 : 0.24, col || '#ffe9b0', 900, 0.94], [L('全日停市　——　——　——　——', 'TRADING SUSPENDED  ——  ——  ——'), 0.5, 0.85, 0.09, '#3ddc84', 700]], (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(255,90,60,.5)'; g.fillRect(0, h * 0.3, w, 3); g.fillRect(0, h * 0.71, w, 3); }); }
cityProp.x11 = () => {
  const B = WD.B.plain, y = 0, yaw = XGH.yaw, bx = (s, o, h0, ls, lo, h, col, t) => { const q = xGh(s, o); B.box(q[0], y + h0 + h / 2, q[1], ls, h, lo, yaw, lin(col), t === undefined ? undefined : lin(t)); }, so = (s, o, ls, lo, h) => { const q = xGh(s, o); setSlabBox(q[0], q[1], ls, lo, yaw, y, y + h, Math.max(1.05, ls), Math.max(1.05, lo)); };
  const W = 0xf1ede1, W2 = 0xe2dccb, R = 0x56665d, R2 = 0x47564e, D = 0x26303a, GN = 0x4d6b58, ST = 0xcfc9ba, roof = (s0, s1, o0, o1, h0, h1, k) => { const e = [xGh(s0, o0), xGh(s1, o0), xGh(s1, o1), xGh(s0, o1)], i = [xGh(s0 + k, o0 + k), xGh(s1 - k, o0 + k), xGh(s1 - k, o1 - k), xGh(s0 + k, o1 - k)], V = (q, h) => [q[0], y + h, q[1]]; for (let a = 0; a < 4; a++) { const b = (a + 1) % 4; B.face(V(e[b], h0), V(e[a], h0), V(i[a], h1), V(i[b], h1), lin(a % 2 ? R : R2)); } B.face(V(i[3], h1), V(i[2], h1), V(i[1], h1), V(i[0], h1), lin(R)); };
  /* 主樓：兩層白色外牆、綠色百葉窗、灰綠瓦頂；兩翼矮一點 */
  bx(58, -9, 0, 76, 18, 8.6, W, W2); so(58, -9, 76, 18, 9); bx(58, 0.12, 0, 76.4, 0.3, 0.7, ST); bx(58, 0.2, 4.25, 76.4, 0.5, 0.28, W2); bx(58, 0.3, 8.3, 77.4, 1.0, 0.45, W2); roof(19.2, 96.8, -18.8, 1.0, 8.75, 12.2, 7.4);
  for (const q of [[8, 1], [108, -1]]) { bx(q[0], -8, 0, 24, 20, 7.4, W, W2); so(q[0], -8, 24, 20, 7.6); bx(q[0], 2.15, 0, 24.4, 0.3, 0.6, ST); bx(q[0], 2.3, 7.1, 25, 0.8, 0.4, W2); roof(q[0] - 12.8, q[0] + 12.8, -18.8, 3.0, 7.5, 10.4, 7); for (let i = 0; i < 5; i++) for (const h of [1.0, 4.5]) { const s = q[0] - 9.2 + i * 4.6; bx(s, 2.06, h, 1.5, 0.16, 2.1, D); for (const k of [-1.15, 1.15]) bx(s + k, 2.12, h, 0.62, 0.12, 2.1, GN); bx(s, 2.14, h + 2.1, 2.9, 0.18, 0.14, W2); } }
  for (let i = 0; i < 18; i++) { const s = 22 + i * 4.24; if (Math.abs(s - 58) < 7) continue; bx(s, 0.06, 0.9, 1.9, 0.18, 2.6, D); bx(s, 0.1, 3.5, 2.1, 0.2, 0.22, W2); bx(s, 0.06, 4.9, 1.5, 0.18, 2.3, D); for (const k of [-1.1, 1.1]) bx(s + k, 0.12, 4.9, 0.6, 0.12, 2.3, GN); bx(s + 2.12, 0.34, 0.7, 0.42, 0.62, 7.6, W2); }          // 走廊的方柱、長窗
  /* 正門的門廊：六條圓柱，三級石階，門關着 */
  bx(58, 3.1, 0, 15, 6.2, 0.36, ST); so(58, 3.1, 15, 6.2, 0.36); bx(58, 6.7, 0, 13, 1.0, 0.2, ST); bx(58, 0.1, 0.36, 4.2, 0.22, 4.2, 0x3a2a20); bx(58, 0.24, 0.36, 0.08, 0.06, 4.2, 0x201610); for (const k of [-5.1, 5.1]) bx(58 + k, 0.1, 0.9, 2.2, 0.2, 3.3, D);
  for (let i = 0; i < 6; i++) { const s = 51.6 + i * 2.56, q = xGh(s, 5.6); B.cyl(q[0], y + 0.36, q[1], 0.36, 6.1, 14, lin(W), lin(W2), 0.31); B.cyl(q[0], y + 0.36, q[1], 0.5, 0.22, 12, lin(ST)); so(s, 5.6, 0.7, 0.7, 6.4); } bx(58, 3.3, 6.46, 15, 6.6, 1.15, W, W2); bx(58, 6.7, 7.5, 15.6, 0.5, 0.22, W2);
  /* 塔樓：四面開窗，兩層翹起的瓦頂 */
  bx(41, -8, 8, 7.6, 7.6, 10.6, W, W2); for (const k of [-2.1, 0, 2.1]) { bx(41 + k, -4.1, 14, 1.2, 0.2, 3.2, D); bx(41 + k, -11.9, 14, 1.2, 0.2, 3.2, D); bx(37.1, -8 + k, 14, 0.2, 1.2, 3.2, D); bx(44.9, -8 + k, 14, 0.2, 1.2, 3.2, D); } bx(41, -8, 12.9, 8.3, 8.3, 0.4, W2); roof(35.8, 46.2, -13.2, -2.8, 18.5, 20.4, 2.6); bx(41, -8, 20.3, 4.6, 4.6, 1.1, W); roof(37.4, 44.6, -11.6, -4.4, 21.3, 23.6, 3.2); { const q = xGh(41, -8); B.cyl(q[0], 23.4, q[1], 0.16, 2.2, 8, lin(0xb9a25a)); }
  /* 前庭邊的矮圍牆和鐵欄，正門兩條石柱，牆中間有一個被撞開的缺口 */
  const wall = (s0, o0, s1, o1) => { const a = xGh(s0, o0), b = xGh(s1, o1), l = xLine(a[0], a[1], b[0], b[1]), m = l.at(l.L / 2, 0); B.box(m[0], 0.5, m[1], l.L, 1.0, 0.45, l.yaw, lin(W2), lin(ST)); setSlabBox(m[0], m[1], l.L, 0.45, l.yaw, 0, 1.0, l.L, 1.05); for (let k = 0.3; k < l.L; k += 0.42) { const q = l.at(k, 0); B.box(q[0], 1.6, q[1], 0.05, 1.2, 0.05, l.yaw, lin(0x23282c)); } B.box(m[0], 2.1, m[1], l.L, 0.06, 0.06, l.yaw, lin(0x23282c)); };
  wall(4, 11, 34, 24.5); wall(43, 28.5, 78, 45); wall(80, 48.5, 92, 48.5); for (const s of [92.6, 104.6]) { bx(s, 48.5, 0, 1.3, 1.3, 3.6, W2); bx(s, 48.5, 3.6, 1.6, 1.6, 0.25, ST); so(s, 48.5, 1.3, 1.3, 3.8); } wall(105.4, 48.5, 121, 48.5);
  { const q = xGh(38.6, 28.5); for (let i = 0; i < 9; i++) { const a = hash2(i, 3) * TAU, d = 0.6 + hash2(i, 7) * 2.6; B.box(q[0] + Math.cos(a) * d, 0.14, q[1] + Math.sin(a) * d, 0.5 + hash2(i, 1) * 0.5, 0.28, 0.4, a, lin(W2)); } }
  /* 講台：木台、講桌、咪高峰；直播燈和講稿會變化，見 XS */
  bx(70, 9, 0, 5.4, 3.4, 0.3, 0x5b4632, 0x7a2f28); so(70, 9, 5.4, 3.4, 0.3); bx(70, 9.6, 0.3, 1.5, 0.7, 1.05, 0x5b4632); bx(70, 9.55, 1.35, 1.7, 0.95, 0.07, 0x6e563f); so(70, 9.6, 1.5, 0.7, 1.45); for (const k of [-0.22, 0.22]) { const a = xGh(70 + k * 0.7, 9.7), b = xGh(70 + k * 0.4, 9.35); B.beam([a[0], 1.42, a[1]], [b[0], 1.86, b[1]], 0.025, 0.025, lin(0x17181b)); B.box(b[0], 1.9, b[1], 0.09, 0.12, 0.09, yaw, lin(0x17181b)); }
  bx(70, 9.96, 0.62, 0.9, 0.03, 0.4, W); for (const k of [-3.6, 3.6]) { const q = xGh(70 + k, 13); B.box(q[0], 0.9, q[1], 0.06, 1.8, 0.06, 0, lin(0x23282c)); B.box(q[0], 1.85, q[1], 0.5, 0.32, 0.26, yaw + 0.3 * Math.sign(k), lin(0x17181b)); setSlabBox(q[0], q[1], 0.5, 0.5, yaw, 0, 2.0, 1.05, 1.05); }          // 兩部攝影機
  /* 街頭的大屏幕：花園一角的鋼架 */
  { const a = -0.62, q = [486, 104]; for (const k of [-3.9, 3.9]) { B.box(q[0] + Math.cos(a) * k, 3.4, q[1] - Math.sin(a) * k, 0.3, 6.8, 0.3, a, lin(0x3a4046)); setSlabBox(q[0] + Math.cos(a) * k, q[1] - Math.sin(a) * k, 0.4, 0.4, a, 0, 6.8, 1.05, 1.05); } B.box(q[0], 5.4, q[1], 8.6, 4.4, 0.36, a, lin(0x14171b)); }
  /* 花園外的石壆：紙鶴放在上面 */
  { const a = 1.32; B.box(474.6, 0.42, 170, 7, 0.84, 0.7, a, lin(0x8f8a80), lin(0xa8a296)); for (let i = -3; i <= 3; i++) B.box(474.6 + Math.cos(a) * i, 0.44, 170 - Math.sin(a) * i, 0.03, 0.8, 0.72, a, lin(0x6f6a62)); setSlabBox(474.6, 170, 7, 0.7, a, 0, 0.84, 7, 1.05); }
};
XS.hk20xx_11 = {
  cam: [...(q => [q[0], 2.0, q[1]])(xGh(70, 9)), 12, 2.6, 1.25, 0.3],
  start(X) {
    const D = xInfo(GS.id), T = q => xl(q), a = -0.62, scr = X.scr = xAdd(xPlane(xBoard05(L('特別報道', 'SPECIAL REPORT'), T(D.intro)), 8.2, 4.1, true)); scr.position.set(486 - Math.sin(a) * -0.2, 5.4, 104 + Math.cos(a) * 0.2 * 1); scr.rotation.y = a; const scr2 = scr.clone(); scr2.position.set(486 - Math.sin(a) * 0.2, 5.4, 104 - Math.cos(a) * 0.2); scr2.rotation.y = a + Math.PI; X.scr2 = xAdd(scr2);
    const p = xGh(70, 10.02), lamp = X.lamp = xAdd(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.05), new THREE.MeshBasicMaterial({ color: 0x3a1210 }))); lamp.position.set(p[0], 1.22, p[1]); lamp.rotation.y = XGH.yaw; X.glow = xAdd(new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xff3a24, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))); X.glow.scale.setScalar(1.3); X.glow.position.set(p[0], 1.22, p[1]);
    const tx = xText(128, 180, '#fbf8ee', [], g => { g.fillStyle = '#55524a'; for (let i = 0; i < 13; i++) g.fillRect(14, 22 + i * 11, i % 4 === 3 ? 52 : 98, 3); }), q = xGh(70, 9.5); X.pages = []; for (let i = 0; i < 16; i++) { const m = xAdd(xPlane(tx, 0.21, 0.3)); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, XGH.yaw + (i % 3 - 1) * 0.05, 0); m.position.set(q[0], 1.425 + i * 0.002, q[1]); X.pages.push({ m, st: 0, t: 0, vx: 0, vy: 0, vz: 0, s: rnd(0, 9) }); } X.live = 0; X.air = 0; if (GS.op) X.kit = xBossKit(GS.id, XM[GS.id].fore); },
  /* 最後一區開放：直播燈亮起，風掀起講稿的一角，咪高峰沙沙作響 */
  sector(si, X) { if (xLast() && !X.live) { X.live = 1; const q = xGh(70, 9); sfx('mic', q[0], q[1], 1.2); } },
  end(w, X) {
    const D = xInfo(GS.id), A = w === 'prot', t = xBoard05(L('最新消息', 'BREAKING'), xl(D.event.screen[A ? 'A' : 'B']), A ? '#ffffff' : '#ff8a6a'); X.scr.material.map = X.scr2.material.map = t; X.live = A ? 0 : 1; if (!A) return; const q = xGh(70, 9); sfx('cloth', q[0], q[1], 1.2);
    X.pages.forEach((p, i) => { const a = Math.atan2(0.878, -0.479) + rnd(-1.1, 1.1), v = rnd(1.2, 4); p.st = 1; p.t = -i * 0.07; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = rnd(1.2, 2.6); }); },
  tick(dt, X) {
    const on = X.live && (GS.t % 1.6 < 1.1 || !!X.final); X.lamp.material.color.setHex(on ? 0xff3420 : 0x3a1210); X.glow.material.opacity = on ? 0.75 : 0; if (X.live && !X.final && (X.air -= dt) <= 0) { X.air = rnd(7, 12); const q = xGh(70, 9); sfx('mic', q[0], q[1], 0.8); }
    X.pages.forEach((p, i) => { const m = p.m; if (p.st === 0) { if (X.live && i > 11) m.rotation.x = -Math.PI / 2 + Math.max(0, Math.sin(GS.t * 2.1 + i)) * 0.16 * (i - 11) / 4; return; } if (p.st === 2) return; p.t += dt; if (p.t < 0) return; p.vy -= 2.1 * dt; p.vy = Math.max(p.vy, -0.9); m.position.x += (p.vx + Math.sin(p.t * 3 + p.s) * 0.7) * dt; m.position.z += (p.vz + Math.cos(p.t * 2.6 + p.s) * 0.7) * dt; m.position.y += p.vy * dt; p.vx *= 1 - 0.35 * dt; p.vz *= 1 - 0.35 * dt; m.rotation.x += dt * (2.4 + p.s * 0.3); m.rotation.z += dt * 1.7; const f = floorAt(m.position.x, m.position.z, 2) + 0.05 + i * 0.002; if (m.position.y <= f) { m.position.y = f; m.rotation.x = -Math.PI / 2; p.st = 2; } }); }
};

/* ==========================================================================
   12 話事人：干諾道西沿路的沙包和路障；路的盡頭，中聯辦後面那幢大樓每一層都亮着燈。戰線推近，燈由頂樓起逐層熄滅，最後一截等到結算
   ========================================================================== */
const XLIA = { gate: [244, 267.4], n: [-0.3078, -0.9514], y0: 13.4, dy: 3.6, keep: [1, 0.68, 0.36],          // 大門正中、向外的方向；着燈的一截由多高開始、每層多高；去到第幾個階段還剩幾成
  fen: (() => { const l = xLine(341, 291.5, 341, 312), R = []; for (let s = 1.3; s < 20; s += 2.6) if (Math.abs(s - 9.1) > 1.4) { const p = l.at(s, 0); R.push([p[0], p[1], l.yaw]); } return R; })(),
  lamps: [[229, 258.5, -1.9], [258, 249, -1.9]] };
const xLiaTower = M => M.blds.find(b => b.h > 120 && b.c !== 'liaison' && inPoly(250, 288, ringCCW(b.p)));
cityProp.x12 = M => {
  xFencePosts('xfLia', XLIA.fen); xLampPosts(XLIA.lamps, { h: 6.4, arm: 1.5 });
  for (const q of [[1328, 314, 0.5, 6], [1349, 331, 0.4, 6], [1146, 240, 0.35, 6], [1166, 257, 0.35, 6], [956, 233, 0, 6], [975, 247, 0, 6], [764, 298.7, 0, 4], [783, 309, 0, 5], [581, 298, 0, 5], [600, 309, 0, 5], [389, 292, 0, 5], [408, 303, 0, 5], [231, 249, -0.31, 6], [262, 239, -0.31, 6], [246, 233, -0.31, 6]]) xBags(...q);
  xStores([[1332, 326, 0, 0.3], [1344, 317, 1, 0], [1150, 252, 0, 0.7], [1163, 244, 2, 0.4], [960, 245, 0, 0.2], [970, 236, 1, 0], [768, 307, 0, 0.5], [586, 306, 1, 0], [595, 299, 0, 0.2], [394, 300, 2, 0.1], [404, 295, 0, 0.8], [236, 243, 0, 0.3], [256, 246, 1, 0], [252, 236, 2, 0.6]]);
  xCar('bus', 1010, 236, 0.02); xCar('bus', 706, 302, 0); xCar('lorry', 536, 298, 3.14);
  /* 大樓外牆：晚上整幢蓋一層深色玻璃，燈由 xLiaLights 加上去 */
  const P = ringCCW(xLiaTower(M).p), B = WD.B.plain, c = lin(0x141b24), c2 = lin(0x222c38); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * 0.18, nz = -(b[0] - a[0]) / l * 0.18; B.face([a[0] + nx, 11.4, a[1] + nz], [b[0] + nx, 11.4, b[1] + nz], [b[0] + nx, 140, b[1] + nz], [a[0] + nx, 140, a[1] + nz], c); B.face([b[0] + nx, 11.4, b[1] + nz], [a[0] + nx, 11.4, a[1] + nz], [a[0] + nx, 140, a[1] + nz], [b[0] + nx, 140, b[1] + nz], c); if (l > 5) for (let y = XLIA.y0 - 0.3; y < 140; y += XLIA.dy) B.box((a[0] + b[0]) / 2 + nx * 1.3, y, (a[1] + b[1]) / 2 + nz * 1.3, l, 0.4, 0.12, -Math.atan2(b[1] - a[1], b[0] - a[0]), c2); }
};
/* 每層一排窗。n＝着燈的層數（由下面數上去），to＝要去到多少層，每 w 秒變一層 */
function xLiaLights(M) {
  const P = ringCCW(xLiaTower(M).p), F = Math.floor((139 - XLIA.y0) / XLIA.dy), pos = [], uv = [], idx = []; let E = 0;
  for (let f = 0; f < F; f++) { E = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < 2.4) continue; E++; const nx = (b[1] - a[1]) / l * 0.32, nz = -(b[0] - a[0]) / l * 0.32, y = XLIA.y0 + f * XLIA.dy, v = pos.length / 3, u0 = f * 0.37, u1 = u0 + Math.max(1, Math.round(l / 5.2)); for (const [q, h, u, w] of [[a, 0.35, u0, 0], [b, 0.35, u1, 0], [b, 2.75, u1, 1], [a, 2.75, u0, 1]]) { pos.push(q[0] + nx, y + h, q[1] + nz); uv.push(u, w); } idx.push(v, v + 2, v + 1, v, v + 3, v + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const tx = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#0d1218'; g.fillRect(0, 0, w, h); const r = mulberry(12); for (let i = 0; i < 4; i++) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff1c4'); q.addColorStop(1, '#e8b45c'); g.fillStyle = q; g.fillRect(i * 64 + 4, 5, 56, h - 10); g.fillStyle = 'rgba(120,78,24,.5)'; g.fillRect(i * 64 + 31, 5, 3, h - 10); if (r() < 0.6) { g.fillStyle = 'rgba(84,54,20,.55)'; const x = i * 64 + 12 + r() * 34; g.beginPath(); g.arc(x, 30, 6, 0, TAU); g.fill(); g.fillRect(x - 9, 37, 18, 24); } } }, [1, 1]);
  const m = xAdd(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }))), T = { m, F, n: F, to: F, w: 0.22, t: 0, set() { geo.setDrawRange(0, T.n * E * 6); }, tick(dt) { if (T.n === T.to || (T.t += dt) < T.w) return; T.t = 0; T.n += T.to > T.n ? 1 : -1; T.set(); if (T.n % 2) sfx('buzz', XLIA.gate[0], XLIA.gate[1], 0.8); } }; return T;
}
XS.hk20xx_12 = {
  cam: [247, 27, 262, 78, -8, -1.93, 0.1],
  start(X) {
    X.tw = xLiaLights(GS.map); X.fen = xFences('xfLia', XLIA.fen); X.lamp = xLampLight(XLIA.lamps, { h: 6.4, arm: 1.5, r: 9 }); X.lamp.set(1); X.kit = xBossKit(GS.id, XM[GS.id].fore);
    /* 進攻方勝出之後才看得見：門口的一地蜜糖，和一個打翻的罐 */
    const g = X.spill = xAdd(new THREE.Group()), tx = xHoneyTex(), at = (s, o) => [XLIA.gate[0] - XLIA.n[1] * s + XLIA.n[0] * o, XLIA.gate[1] + XLIA.n[0] * s + XLIA.n[1] * o]; for (const [s, o, r, a] of [[0.4, 5.2, 4.6, 0.4], [-2.6, 7.4, 2.8, 2], [2.8, 7.8, 2.2, 3.4]]) { const q = at(s, o), m = new THREE.Mesh(new THREE.PlaneGeometry(r, r).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx, color: 0xb9b0a4, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); m.position.set(q[0], floorAt(q[0], q[1], 1) + 0.05, q[1]); m.rotation.y = a; m.renderOrder = 4; g.add(m); }
    const j = xJar(1.5), q = at(1.5, 4.4); j.position.set(q[0], floorAt(q[0], q[1], 1) + 0.33, q[1]); j.rotation.set(0.3, 0.8, Math.PI / 2 + 0.12); g.add(j); g.visible = false; },
  stage(n, X) { X.tw.to = Math.round(X.tw.F * XLIA.keep[n]); if (n >= 2) X.fen.F.forEach((q, i) => X.fen.fall(i, 0.4 + i * 0.2)); },
  end(w, X) { X.tw.w = 0.14; X.tw.to = w === 'prot' ? 0 : X.tw.F; if (w === 'prot') X.spill.visible = true; },
  tick(dt, X) { X.tw.tick(dt); X.fen.tick(dt); }
};

/* ==========================================================================
   13 西環風雲：電車路兩旁一排排落了閘的舖頭。攻下第一區，附近的鐵閘升到一半，露出玻璃上的舊字；最後一排在石塘咀總站對面，等到結算
   ========================================================================== */
const XSW = {
  /* 舖面：[牆的中點 x, z, 長, 向街的方向 nx, nz, 第幾組]。組 0、1 跟着防區升起，組 2 是最後一排 */
  rows: [[344.1, 221.7, 45.6, -0.29, -0.957, 0], [341.4, 198.4, 38.5, 0.29, 0.957, 0], [391.5, 209.6, 27.4, -0.28, -0.96, 0], [280.9, 217.8, 34.1, 0.26, -0.966, 1], [294.6, 196.4, 52.4, -0.26, 0.966, 1], [233.4, 203.2, 28.5, 0.25, -0.968, 1], [166.7, 188.4, 97.3, 0.24, -0.971, 2]],
  words: ['今日休息', '香港加油', '多謝街坊', '街坊小心', '齊上齊落', '一齊撐住', '唔好放棄', '記得食飯', '明早見', '平安回家'], big: '我哋仲喺度',
  col: [0x7d868b, 0x5f7686, 0x6c7f74, 0x8b8577, 0x56636c, 0x7a6f66], wall: [404.6, 176.2, 0.31, 0.951, 13.2]
};
/* 每間舖一格：[x, z, 闊, nx, nz, 組, 由左數起第幾格, 這一排共有幾格]。由街上望過去，左邊先數 */
function xShopUnits() { const U = []; for (const [mx, mz, L, a, b, g] of XSW.rows) { const l = hyp(a, b), nx = a / l, nz = b / l, n = Math.floor((L - 0.8) / 3.8), w = (L - 0.8) / n; for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * w; U.push([mx + nz * s, mz - nx * s, w, nx, nz, g, i, n]); } } return U; }
cityProp.x13 = () => {
  const B = WD.B.plain, fr = lin(0xa9a498), bx = lin(0x5c6468), al = lin(0x8b9196); for (const [x, z, w, nx, nz, , i, n] of xShopUnits()) { const yaw = xFace(nx, nz), at = (s, o) => [x + nz * s + nx * o, z - nx * s + nz * o]; for (const s of i === n - 1 ? [-w / 2, w / 2] : [-w / 2]) { const q = at(s, 0.17); B.box(q[0], 1.56, q[1], 0.34, 3.12, 0.34, yaw, fr); } const q = at(0, 0.22); B.box(q[0], 3.02, q[1], w - 0.3, 0.34, 0.42, yaw, bx); const f = at(0, 0.18); B.box(f[0], 0.05, f[1], w - 0.3, 0.1, 0.3, yaw, al); for (const s of [-1, 1]) { const e = at(s * (w / 2 - 0.2), 0.24); B.box(e[0], 1.5, e[1], 0.07, 2.8, 0.12, yaw, al); } }
  /* 街市外的紙牆：一排木板，釘滿了舊標語 */
  { const [x, z, nx, nz, L] = XSW.wall, yaw = xFace(nx, nz), wd = lin(0x8a6f4c), at = (s, o) => [x + nz * s + nx * o, z - nx * s + nz * o]; for (let i = 0; i < 6; i++) { const s = (i - 2.5) * L / 6, q = at(s, 0); B.box(q[0], 1.4, q[1], L / 6 - 0.04, 2.5, 0.07, yaw, shade(wd, 0.92 + 0.1 * (i % 3))); } for (let i = 0; i <= 6; i++) { const q = at((i - 3) * L / 6, -0.12); B.box(q[0], 1.35, q[1], 0.12, 2.7, 0.14, yaw, lin(0x6a5234)); const e = at((i - 3) * L / 6, -0.6); B.beam([q[0], 2.2, q[1]], [e[0], 0.05, e[1]], 0.08, 0.08, lin(0x6a5234)); } setSlabBox(x, z, L, 0.35, yaw, 0, 2.65, L, 1.05); }
  /* 街市外面的膠箱、發泡膠箱和手推車；停在路邊的車 */
  const c = [0x2f6fa8, 0xb03a34, 0x3f8a57, 0xe6e4da, 0xd9a62a].map(lin); for (const [x, z, n] of [[327, 203.2, 3], [329.2, 204.2, 2], [353, 196.6, 3], [355.4, 195.6, 1], [376.4, 210.2, 2], [398.6, 203.4, 3], [270, 211.6, 2], [303, 199.6, 3], [226, 198.2, 2], [150, 180.6, 3], [152.2, 181.8, 2], [190, 190.6, 2]]) frail('wood', () => { for (let k = 0; k < n; k++) for (const s of [-0.36, 0.36]) B.box(x + s, 0.2 + k * 0.4, z, 0.64, 0.36, 0.46, 0.28 * (k % 2), c[(hash2(x + k * 3, z + s) * 5) | 0]); setSlabBox(x, z, 1.4, 0.55, 0, 0, n * 0.4, 1.4, 1.05); });
  xCar('lorry', 152, 172.6, 0.24); xCar('lorry', 393, 268, 1.28);
};
/* 舖頭的玻璃：字印在玻璃上，着了燈才看得清舖裡的架 */
function xShopGlass() {
  const W = 256, H = 208, C = XSW.words.concat([...XSW.big]); return canvasTex(W * 4, H * 4, g => C.forEach((t, i) => { const x = (i % 4) * W, y = (i >> 2) * H, r = mulberry(i * 7 + 3), q = g.createLinearGradient(0, y, 0, y + H); q.addColorStop(0, '#ffdfa0'); q.addColorStop(0.55, '#d79a52'); q.addColorStop(1, '#8a5a30'); g.fillStyle = q; g.fillRect(x, y, W, H); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(60,34,16,.55)'; g.fillRect(x, y + 34 + k * 56, W, 5); for (let e = x + 6; e < x + W - 18; e += 8 + r() * 20) { const bh = 12 + r() * 22; g.fillStyle = ['rgba(96,54,26,.6)', 'rgba(150,70,40,.55)', 'rgba(70,84,70,.5)', 'rgba(200,170,110,.5)'][(r() * 4) | 0]; g.fillRect(e, y + 34 + k * 56 - bh, 6 + r() * 14, bh); } } g.fillStyle = 'rgba(30,20,12,.35)'; g.fillRect(x, y, 5, H); g.fillRect(x + W - 5, y, 5, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const big = t.length === 1; g.font = '900 ' + (big ? 108 : t.length > 3 ? 54 : 60) + 'px ' + XFONT; const ty = y + H * (big ? 0.72 : 0.76); g.lineWidth = big ? 10 : 7; g.strokeStyle = 'rgba(40,20,10,.75)'; g.strokeText(t, x + W / 2, ty, W - 24); g.fillStyle = '#fffaf0'; g.fillText(t, x + W / 2, ty, W - 24); }));
}
/* 一組組鐵閘：上下兩幅，升起時下半幅收到上半幅後面；最後一排連上半幅也捲起 */
function xShops() {
  const U = xShopUnits().map(q => ({ x: q[0], z: q[1], w: q[2], nx: q[3], nz: q[4], g: q[5], i: q[6], n: q[7], t: -1, k: 0, lit: 0 })), N = U.length, tx = xShopGlass(), pos = [], uv = [], col = new Float32Array(N * 12), ix = [], gp = [], gu = [], gc = new Float32Array(N * 12); let wi = 0;
  U.forEach((u, j) => { const at = (s, o) => [u.x + u.nz * s + u.nx * o, u.z - u.nx * s + u.nz * o], w = u.w / 2 - 0.2, c0 = (u.n - XSW.big.length) >> 1, m = u.g === 2 && u.i >= c0 && u.i < c0 + XSW.big.length ? XSW.words.length + u.i - c0 : (wi++ * 7) % XSW.words.length, cx = (m % 4) / 4, cy = 1 - (m >> 2) / 4, a = at(-w, 0.1), b = at(w, 0.1), e = 0.004; pos.push(a[0], 0.1, a[1], b[0], 0.1, b[1], b[0], 2.88, b[1], a[0], 2.88, a[1]); uv.push(cx + e, cy - 0.25 + e, cx + 0.25 - e, cy - 0.25 + e, cx + 0.25 - e, cy - e, cx + e, cy - e); const p = [at(-w - 0.5, 0.3), at(w + 0.5, 0.3), at(w + 0.9, 4.2), at(-w - 0.9, 4.2)]; for (const q of p) gp.push(q[0], floorAt(q[0], q[1], 1) + 0.05, q[1]); gu.push(0, 1, 1, 1, 1, 0, 0, 0); const o = j * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const mk = (P, V, C, I, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I); const m = xAdd(new THREE.Mesh(g, mat)); m.frustumCulled = false; return m; };
  const gl = mk(pos, uv, col, ix, new THREE.MeshBasicMaterial({ map: tx, vertexColors: true })), pt = canvasTex(64, 64, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / (w - 1), v = y / (h - 1), a = Math.pow(1 - v, 1.5) * clamp(Math.min(u, 1 - u) * 5, 0, 1); im.data.set([255, 255, 255, 255 * a], (y * w + x) * 4); } g.putImageData(im, 0, 0); }), pl = mk(gp, gu, gc, ix.map((v, i) => ix[i - i % 3 + [0, 2, 1][i % 3]]), new THREE.MeshBasicMaterial({ map: pt, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); pl.renderOrder = 4;
  const st = canvasTex(16, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y + 5, w, 3); } }), sm = new THREE.MeshLambertMaterial({ map: st }), ge = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), A = [0, 1].map(() => { const m = xAdd(new THREE.InstancedMesh(ge, sm, N)); m.frustumCulled = false; U.forEach((u, j) => m.setColorAt(j, new THREE.Color(XSW.col[(hash2(u.x, u.z) * XSW.col.length) | 0]))); return m; });
  const put = (u, j) => { const e = ease(clamp(u.k, 0, 1)), h = 1.44, up = u.g === 2 ? 1 - 0.8 * ease(clamp(u.k - 1, 0, 1)) : 1; for (const s of [0, 1]) { const o = s ? 0.26 : 0.2, y = s ? 2.88 - h * up : lerp(0.02, 2.88 - h * up, e); _xo.position.set(u.x + u.nx * o, y, u.z + u.nz * o); _xo.rotation.set(0, xFace(u.nx, u.nz), 0); _xo.scale.set(u.w - 0.36, s || u.k > 1 ? h * up : h, 1); _xo.updateMatrix(); A[s].setMatrixAt(j, _xo.matrix); } const v = 0.1 + 0.9 * u.lit; for (let i = 0; i < 4; i++) { col.set([v, v * (0.92 + 0.08 * u.lit), v * (0.95 + 0.05 * u.lit)], j * 12 + i * 3); gc.set([0.4 * u.lit, 0.27 * u.lit, 0.12 * u.lit], j * 12 + i * 3); } };
  const flush = () => { for (const m of A) m.instanceMatrix.needsUpdate = true; gl.geometry.attributes.color.needsUpdate = pl.geometry.attributes.color.needsUpdate = true; }; U.forEach(put); flush();
  return { U, open(g, t0, dir) { let j = 0; for (const u of U) if (u.g === g && u.t === -1) u.t = -(t0 + (dir ? u.n - 1 - u.i : u.i) * 0.16 + (j++ % 3) * 0.05) - 0.001; }, tick(dt) { let on = 0; U.forEach((u, j) => { if (u.t === -1 || u.done) return; const a = u.t; u.t = Math.min(9, u.t + dt); if (u.t <= 0) { if (u.t === -1) u.t = -0.999; return; } if (a <= 0 && u.i % 3 === 0) sfx('shutter', u.x, u.z, 0.8); u.k = u.g === 2 ? Math.min(2, u.t / 1.3) : Math.min(1, u.t / 1.5); const f = u.t - 0.7; u.lit = f <= 0 ? 0 : f < 0.1 ? 0.7 : f < 0.2 ? 0.15 : Math.min(1, 0.4 + f); if (u.t > 3) u.done = 1; put(u, j); on = 1; }); if (on) flush(); } };
}
XS.hk20xx_13 = {
  cam: [196, 2.6, 184, 19, 1.4, -1.9, 0.2],
  start(X) {
    X.shop = xShops(); X.wind = 3; const [x, z, nx, nz, L] = XSW.wall, yaw = xFace(nx, nz), T = ['香港加油', '五大訴求|缺一不可', '光復香港|時代革命', '香港人|加油', '齊上|齊落', '唔好|放棄', '記得|食飯', '一個|都不能少'], P = ['#f1df6a', '#f4a9b8', '#a9dcef', '#bfe3a4', '#f6f3e6', '#f2c48a'], note = (g, r, px, py, w, h, t) => { g.save(); g.translate(px, py); g.rotate((r() - 0.5) * 0.24); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-w / 2 + 2, -h / 2 + 3, w, h); g.fillStyle = P[(r() * P.length) | 0]; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = 'rgba(38,34,40,.86)'; const S = t.split('|'), f = Math.min(w / (Math.max(...S.map(e => e.length)) + 0.6), h / (S.length + 0.5)); g.font = '800 ' + Math.round(f) + 'px ' + XFONT; g.textAlign = 'center'; g.textBaseline = 'middle'; S.forEach((e, i) => g.fillText(e, 0, (i - (S.length - 1) / 2) * f * 1.1, w - 4)); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); };
    const tx = canvasTex(1536, 288, (g, w, h) => { g.clearRect(0, 0, w, h); const r = mulberry(404); for (let i = 0; i < 190; i++) { const b = r() < 0.14, W = b ? 118 + r() * 60 : 34 + r() * 22, H = b ? 78 + r() * 40 : 30 + r() * 18; note(g, r, W / 2 + r() * (w - W), H / 2 + r() * (h - H), W, H, T[(r() * T.length) | 0]); } }), m = xAdd(xPlane(tx, L - 0.3, (L - 0.3) * 288 / 1536)); m.position.set(x + nx * 0.05, 1.42, z + nz * 0.05); m.rotation.y = yaw;
    /* 鬆了一邊的紙：給風掀起，有幾張會飛走 */
    X.pap = []; const r = mulberry(9), S = [0, 1, 2, 3].map(i => xText(96, 72, P[i], T[i * 2 % T.length].split('|').map((e, k, a) => [e, 0.5, a.length > 1 ? 0.32 + k * 0.36 : 0.5, a.length > 1 ? 0.3 : 0.32, '#2a2630', 800]))); for (let i = 0; i < 22; i++) { const s = (r() - 0.5) * (L - 1), q = xAdd(xPlane(S[i % 4], 0.44, 0.33)); q.geometry.translate(0, -0.165, 0); q.position.set(x + nz * s + nx * 0.075, 0.9 + r() * 1.7, z - nx * s + nz * 0.075); q.rotation.order = 'YXZ'; q.rotation.set(0, yaw, (r() - 0.5) * 0.3); X.pap.push({ m: q, p: r() * 6, f: i % 7 === 3 ? rnd(8, 60) : 1e9, v: null }); } },
  stage(n, X) { X.shop.open(0, 0.4); X.shop.open(1, 2.2); },
  end(w, X) { if (w !== 'prot') return; X.shop.open(0, 0.2); X.shop.open(1, 0.5); X.shop.open(2, 0.9, true); },
  tick(dt, X) {
    X.shop.tick(dt); const [x, z, nx, nz] = XSW.wall, g = Math.max(0, Math.sin(GS.t * 0.37) + 0.5 * Math.sin(GS.t * 0.91 + 1)); if ((X.wind -= dt) <= 0) { X.wind = rnd(7, 13); sfx('wind', x, z, 0.8); if (Math.random() < 0.7) sfx('cloth', x, z, 0.35); }
    if (xNear(x, z, 130)) for (const q of X.pap) { if (q.v) { const p = q.m.position; q.v[1] = Math.max(-0.7, q.v[1] - dt * 0.5); p.x += (q.v[0] + Math.sin(GS.t * 2 + q.p)) * dt; p.y += q.v[1] * dt; p.z += (q.v[2] + Math.cos(GS.t * 1.7 + q.p)) * dt; q.m.rotation.x += dt * 2.2; q.m.rotation.z += dt * 1.5; const y = floorAt(p.x, p.z, p.y + 0.3) + 0.03; if (p.y < y) { p.y = y; q.m.rotation.set(-Math.PI / 2, q.m.rotation.y, 0); q.v = null; q.f = 1e9; q.dn = 1; } continue; } if (q.dn) continue; q.m.rotation.x = -(0.08 + g * (0.35 + 0.3 * Math.sin(GS.t * 9 + q.p)) + 0.05 * Math.sin(GS.t * 4 + q.p)); if ((q.f -= dt) <= 0) q.v = [nx * 1.6 - nz * 1.2, 1.1, nz * 1.6 + nx * 1.2]; } }
};
