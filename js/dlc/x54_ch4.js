/* ==========================================================================
   20XX 第四章　最後據點：14 航班取消、15 聯福道閘口、16 石崗跑道的擺設和變化
   ========================================================================== */

/* ==========================================================================
   14 航班取消：停機坪上的客機、行李車、門外的離境顯示板。進攻方勝出，第一行變成「準時」
   ========================================================================== */
const XAPT = { jet: [[447, 374, -0.351], [500, 520, -0.351], [282, 356, -1.927], [66, 408, -1.927]], board: [663, 402, 1.92], pier: 0.349 };
/* 顯示板的字：時間、目的地、備註 */
const XFLT = [['18:05', '台北', 'Taipei'], ['18:20', '東京', 'Tokyo'], ['18:35', '曼谷', 'Bangkok'], ['18:50', '首爾', 'Seoul'], ['19:10', '新加坡', 'Singapore'], ['19:30', '倫敦', 'London'], ['19:45', '大阪', 'Osaka'], ['20:15', '悉尼', 'Sydney'], ['20:40', '多倫多', 'Toronto']];
const xFlights = won => canvasTex(1024, 640, (g, w, h) => {
  g.fillStyle = '#0b0f14'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, 76); g.fillStyle = '#14181c'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '900 46px ' + XFONT; g.fillText('離境  Departures', 26, 40); g.textAlign = 'right'; g.font = '700 34px ' + XFONT; g.fillText(won ? '05:59' : '18:00', w - 26, 40); const R = won ? [['06:00', '', '']].concat(XFLT.slice(0, 8)) : XFLT, d = (h - 86) / 9;
  R.forEach((q, i) => { const y = 86 + d * (i + 0.5); if (i % 2) { g.fillStyle = '#141a21'; g.fillRect(0, y - d / 2, w, d); } g.textAlign = 'left'; g.font = '700 36px ' + XFONT; g.fillStyle = '#f4f2ea'; g.fillText(q[0], 26, y); g.fillText(q[1] ? q[1] + '  ' + q[2] : '— — —', 176, y); g.textAlign = 'right'; g.fillStyle = won && !i ? '#4fe08a' : '#ff5a46'; g.fillText(won && !i ? '準時  On time' : '取消  Cancelled', w - 26, y); }); });
/* 登機橋：由候機大樓伸出去的密封通道，下面行得過人。Q＝[頭、尾是不是貼着機門的機頭, x, z, x, z …]；一段接一段，接駁的位置是圓筒形的轉盤 */
function xAirbridge(Q) {
  const B = WD.B.plain, w = lin(0xe3e6e6), t = lin(0xc3c9cb), s = lin(0x7f898e), k = lin(0x1e252a), gl = lin(0x2f4250), P = []; for (let i = 2; i < Q.length; i += 2) P.push([Q[i], Q[i + 1]]); const n = P.length, leg = (x, z, a) => { B.box(x, 2.05, z, 0.8, 4.1, 0.8, a, s); setSlabBox(x, z, 0.9, 0.9, a, 0, 4.1, 1.05, 1.05); };
  for (let i = 1; i < n; i++) { const l = xLine(...P[i - 1], ...P[i]), m = l.at(l.L / 2, 0); if (l.L < 0.8) continue; B.box(m[0], 5.55, m[1], l.L, 2.7, 2.9, l.yaw, w, t); B.box(m[0], 4.1, m[1], l.L, 0.24, 2.2, l.yaw, s); setSlabBox(m[0], m[1], l.L, 2.9, l.yaw, 4.0, 6.9, l.L, 2.9);
    for (const o of [-1.47, 1.47]) { const q = l.at(l.L / 2, o); B.box(q[0], 5.85, q[1], Math.max(0.4, l.L - 1.8), 0.95, 0.06, l.yaw, gl); for (let a = 2.6; a < l.L - 1.4; a += 2.4) { const e = l.at(a, o * 1.015); B.box(e[0], 5.85, e[1], 0.16, 1.05, 0.08, l.yaw, w); } } for (let a = 17; a < l.L - 9; a += 17) { const q = l.at(a, 0); leg(q[0], q[1], l.yaw); }
    /* 機頭：比通道闊，前面一圈黑色的摺篷；後面一對大輪撐着 */
    for (const [on, e, d] of [[i === 1 && Q[0], 0, 1], [i === n - 1 && Q[1], l.L, -1]]) if (on) { const at = (u, v) => l.at(e + d * u, v), c = at(1.1, 0), f = at(-0.95, 0), g = at(5.2, 0); B.box(c[0], 5.6, c[1], 3.6, 3.0, 3.7, l.yaw, w, t); B.box(f[0], 5.5, f[1], 0.6, 2.7, 3.2, l.yaw, k); for (const v of [-1.88, 1.88]) { const q = at(1.1, v); B.box(q[0], 6.0, q[1], 2.2, 0.9, 0.06, l.yaw, gl); } for (const v of [-1.5, 1.5]) { const q = at(5.2, v); B.box(q[0], 2.5, q[1], 0.36, 3.2, 0.36, l.yaw, s); B.box(q[0], 0.55, q[1], 1.1, 1.1, 0.42, l.yaw, k); B.box(q[0], 0.55, q[1], 0.45, 0.45, 0.46, l.yaw, t); } B.box(g[0], 1.05, g[1], 0.5, 0.3, 3.4, l.yaw, s); B.box(g[0], 3.95, g[1], 0.5, 0.3, 3.6, l.yaw, s); setSlabBox(g[0], g[1], 1.1, 3.5, l.yaw, 0, 4.1); } }
  for (let i = 0; i < n; i++) { if ((i === 0 && Q[0]) || (i === n - 1 && Q[1])) continue; const [x, z] = P[i]; B.cyl(x, 4.0, z, 1.95, 3.05, 12, w, t); leg(x, z, 0); }
}
cityProp.x14 = M => {
  for (const q of M.air) xAirbridge(q); const B = WD.B.plain, F = WD.B.mark, ym = WD.LY.m + 0.004, ye = lin(0xe0b02a), J = xJetGeo().mesh(G3.mat.plain).geometry; for (const [x, z, a] of XAPT.jet) { xJet(J, x, z, a); const at = xLoc(x, z, a), ln = (a0, b0, a1, b1, w) => { const l = hyp(a1 - a0, b1 - b0), ea = -(b1 - b0) / l * w / 2, eb = (a1 - a0) / l * w / 2, P = [[a0 + ea, b0 + eb], [a1 + ea, b1 + eb], [a1 - ea, b1 - eb], [a0 - ea, b0 - eb]].map(q => { const p = at(q[0], q[1]); return [p[0], ym, p[1]]; }); flatQuad(F, P[0], P[1], P[2], P[3], ye); }; ln(-70, 0, 24, 0, 0.35); ln(24, -3, 24, 3, 0.35); }
  /* 顯示板的架 */
  frail('tower', () => { const [x, z, a] = XAPT.board, at = xLoc(x, z, a), s = lin(0x3a4248); for (const b of [-4.6, 4.6]) { const q = at(0, b); B.box(q[0], 2.0, q[1], 0.36, 4.0, 0.36, -a, s); B.box(q[0], 0.2, q[1], 1.2, 0.4, 0.8, -a, lin(0x8f8d86)); setSlabBox(q[0], q[1], 1.2, 0.8, -a, 0, 4, 1.2, 1.05); } const q = at(0, 0); B.box(q[0], 4.7, q[1], 0.4, 6.4, 10.2, -a, lin(0x1c2126)); }); WD.frail[WD.frail.length - 1].dyn = () => [GS.x.bd, GS.x.b2, GS.x.gl];
  /* 行李拖車、貨板、雪糕筒 */
  const tug = (x, z, a, n) => frail('truck', () => { const at = xLoc(x, z, a), bx = (u, v, y, l, w, h, c, t) => { const q = at(u, v); B.box(q[0], y + h / 2, q[1], l, h, w, -a, c, t); }, k = lin(0x1b1d1f); bx(0, 0, 0.3, 2.8, 1.5, 0.8, lin(0xe8e4d8)); bx(-0.5, 0, 1.1, 1.0, 1.4, 0.9, lin(0x27323a)); bx(-0.5, 0, 2.0, 1.4, 1.5, 0.08, lin(0xe8e4d8)); for (const u of [-0.9, 0.9]) for (const v of [-0.7, 0.7]) bx(u, v, 0, 0.6, 0.2, 0.6, k); const q = at(0, 0); setSlabBox(q[0], q[1], 2.8, 1.5, -a, 0, 1.9); for (let i = 0; i < n; i++) { const u = -3.6 - i * 3.5; bx(u, 0, 0.35, 2.9, 1.6, 0.16, lin(0x59626a)); for (const v of [-0.7, 0.7]) for (const e of [-1, 1]) bx(u + e, v, 0, 0.4, 0.14, 0.4, k); for (let j = 0; j < 7; j++) bx(u - 1.0 + (j % 4) * 0.68, (j < 4 ? -0.36 : 0.4), 0.51 + (j > 4 ? 0.02 : 0), 0.6, 0.62, 0.42 + hash2(j + i, x) * 0.5, lin([0x2f4f7a, 0x8a2f2a, 0x2b2e33, 0x4f6f4a, 0x9a7a3c, 0x5a4a6a][(hash2(i * 7 + j, z) * 6) | 0])); const p = at(u, 0); setSlabBox(p[0], p[1], 2.9, 1.6, -a, 0, 1.3); } });
  tug(474, 424, 1.2, 3); tug(456, 452, 0.2, 2); tug(488, 462, 2.6, 3); tug(338, 398, 0.4, 2); tug(316, 376, 1.9, 3); tug(182, 350, 0.3, 3); tug(158, 322, 1.4, 2); tug(560, 556, 1.2, 2); tug(240, 372, -0.35, 3); tug(400, 420, 0.2, 2); tug(528, 440, 1.2, 1);
  xBags(808, 640, -1.6, 6); xBags(826, 660, -1.5, 6); xBags(696, 566, 0.1, 6); xBags(718, 592, 0.2, 6); xBags(706, 596, 0.5, 5); xBags(644, 414, 1.6, 6); xBags(656, 436, 1.5, 6); xBags(592, 552, 0.2, 6); xBags(608, 570, 0.2, 6); xBags(470, 470, 0.3, 7); xBags(486, 436, 0.2, 7); xBags(462, 432, 0.3, 6); xBags(322, 396, 0.2, 7); xBags(344, 378, 0.1, 7); xBags(330, 368, 0.4, 6); xBags(160, 342, 0.2, 7); xBags(184, 328, 0.1, 7); xBags(170, 354, 0.4, 6);
  xStores([[822, 636, 0, 0.2], [812, 662, 1, 0], [690, 582, 0, 0.4], [716, 572, 2, 0.8], [702, 588, 1, 0], [638, 430, 2, 0.4], [658, 420, 0, 0.1], [646, 440, 1, 0], [598, 566, 1, 0], [606, 550, 0, 0.3], [478, 452, 2, 0.4], [460, 462, 0, 0.7], [492, 448, 1, 0], [324, 380, 0, 0.3], [340, 392, 1, 0], [318, 392, 2, 0.9], [166, 326, 0, 0.2], [180, 342, 1, 0], [156, 334, 2, 1.1], [400, 392, 0, 0.6], [388, 408, 1, 0], [250, 352, 0, 0.3], [232, 338, 2, 0.4], [430, 460, 0, 0.2]]);
  xCar('bus', 664, 462, 1.9); xCar('bus', 826, 700, -1.5);
};
XS.hk20xx_14 = {
  cam: [667.7, 4.7, 403.7, 16, -1.2, 1.92 + Math.PI, 0.14],
  start(X) { const [x, z, a] = XAPT.board, n = [-Math.cos(a), -Math.sin(a)]; X.tx = [xFlights(false), xFlights(true)]; X.bd = xAdd(xPlane(X.tx[0], 9.8, 6.1, true)); X.bd.position.set(x + n[0] * 0.22, 4.7, z + n[1] * 0.22); X.bd.rotation.y = xFace(n[0], n[1]); X.b2 = xAdd(xPlane(X.tx[0], 9.8, 6.1, true)); X.b2.position.set(x - n[0] * 0.22, 4.7, z - n[1] * 0.22); X.b2.rotation.y = xFace(-n[0], -n[1]);
    const gl = X.gl = xAdd(new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xff6a50, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }))); gl.position.set(x, 4.7, z); gl.scale.set(20, 12, 1);
    /* 機身的防撞燈 */
    X.nav = XAPT.jet.map(([jx, jz], i) => { const s = xAdd(new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xff3a2a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))); s.position.set(jx, 6.7, jz); s.scale.setScalar(3.4); return { s, p: i * 0.31 }; }); },
  end(w, X) { if (w === 'prot') X.flip = 1.6; },
  tick(dt, X) { for (const q of X.nav) q.s.material.opacity = (GS.t * 0.8 + q.p) % 1 < 0.12 ? 0.9 : 0; let k = 1; if (X.flip > 0) { X.flip -= dt; k = X.flip < 1.1 && hash2((X.flip * 18) | 0, 3) < 0.55 ? 0.08 : 1; if (X.flip <= 0) { for (const m of [X.bd, X.b2]) m.material.map = X.tx[1]; X.gl.material.color.setHex(0x6affa0); sfx('buzz', XAPT.board[0], XAPT.board[1], 1.2); k = 1; } } for (const m of [X.bd, X.b2]) m.material.color.setRGB(k, k, k); X.gl.material.opacity = 0.12 * k; }
};

/* ==========================================================================
   15 聯福道閘口：軍營的圍牆和兩道閘口、操場邊疊得整整齊齊的棉被。勝負一分，閘口大開或者關上
   ========================================================================== */
const XKEB = { e: [333.5, 271.5, Math.PI - 0.12, 11], n: [184, 80, Math.PI / 2, 12], lamp: [[[214, 122, 1.6], [180, 140, 0], [262, 160, 3.1], [180, 205, 0], [262, 230, 3.1], [180, 262, 0], [240, 266, 1.6]], [[230, 324, 1.6], [274, 384, 3.1], [214, 384, 0], [214, 436, 0], [274, 436, 3.1], [160, 330, 1.6]]] };
cityProp.x15 = () => {
  const [ex, ez, ea, ew] = XKEB.e, [nx, nz, na, nw] = XKEB.n, E = xLoc(ex, ez, ea), N = xLoc(nx, nz, na), q = (f, s, w) => f(0, s * (w / 2 + 0.9)); xGateway(ex, ez, ea, ew); xGateway(nx, nz, na, nw);
  xWall([[349, 82], [345, 130], [341.5, 200], [338, 250], q(E, 1, ew)]); xWall([q(E, -1, ew), [329.5, 292], [326.6, 312], [323, 345], [322.4, 420], [320.4, 470], [318.6, 497]]); xWall([q(N, -1, nw), [349, 82]]); xWall([q(N, 1, nw), [124, 80], [112, 84], [111.4, 95], [111, 140]]);
  xBags(318, 470, -1.6, 6); xBags(330, 492, -1.5, 5); xBags(331, 378, -1.5, 6); xBags(344, 352, -1.7, 5); xBags(312, 262, 3.0, 5); xBags(290, 276, 0.1, 6); xBags(284, 262, 0, 5); xBags(218, 122, 2.4, 6); xBags(189, 113.5, 0.9, 6); xBags(204, 114.5, 1.6, 5); xBags(183.5, 232.5, -1.5, 6); xBags(168, 246, -1.2, 5); xBags(192, 246, 3.0, 5); xBags(228, 398, 2.6, 6); xBags(262, 412, 3.1, 6); xBags(246, 424, 1.5, 6); xBags(234, 384, -1.6, 5);
  xStores([[326, 468, 0, 0.2], [312, 486, 1, 0], [340, 372, 2, 1.5], [346, 366, 0, 0.3], [296, 258, 1, 0], [304, 280, 0, 0.6], [276, 268, 2, 0.1], [212.5, 113, 0, 0.4], [192, 118, 1, 0], [226, 112, 2, 1.4], [172, 226, 0, 0.9], [184, 246, 2, 0.2], [166, 236, 1, 0], [234, 416, 2, 0.6], [258, 396, 0, 0.3], [252, 420, 1, 0]]);
  xCar('bus', 343, 322, -1.45);
  /* 操場邊的障礙：矮牆、平衡木 */
  { const B = WD.B.plain, w = lin(0xb9ae94), g = lin(0x6b5a3a); for (const [x, z, a, h] of [[240, 446, 0, 1.1], [248, 446, 0, 1.6], [256, 446, 0, 1.1]]) frail('stone', () => { B.box(x, h / 2, z, 6, h, 0.4, a, w, shade(w, 1.08)); setSlabBox(x, z, 6, 0.4, a, 0, h, 6, 1.05); }); for (const x of [226, 232]) frail('wood', () => { B.box(x, 0.62, 446, 0.3, 0.16, 8, 0, g); for (const z of [442.6, 449.4]) B.box(x, 0.3, z, 0.3, 0.6, 0.3, 0, g); setSlabBox(x, 446, 0.3, 8, 0, 0, 0.7, 1.05, 8); }); }
  /* 豆腐塊：三排，每排十一張 */
  { const B = WD.B.plain, gr = lin(0x56683d), g2 = lin(0x63764a), ln = lin(0x3f4d2c), mat = lin(0x8b8f74); for (let j = 0; j < 3; j++) { B.box(245, 0.04, 388.4 + j * 1.6, 13.6, 0.06, 1.0, 0, mat); for (let i = 0; i < 11; i++) { const x = 245 + (i - 5) * 1.2, z = 388.4 + j * 1.6; B.box(x, 0.2, z, 0.56, 0.26, 0.46, 0, gr, g2); B.box(x, 0.2, z + 0.232, 0.56, 0.02, 0.004, 0, ln); B.box(x, 0.13, z + 0.232, 0.56, 0.012, 0.004, 0, ln); } } }
  for (const G of XKEB.lamp) xLampPosts(G, {});
};
XS.hk20xx_15 = {
  cam: [333, 2.4, 274.5, 21, 6.4, 0.05, 0.25],
  start(X) { const [ex, ez, ea, ew] = XKEB.e, [nx, nz, na, nw] = XKEB.n; X.G = [xLeaves(ex, ez, ea, ew), xLeaves(nx, nz, na, nw)]; X.L = XKEB.lamp.map(L0 => ({ l: xLampLight(L0, {}), t: -1 })); X.L[0].t = 0.01; },
  stage(n, X) { if (n === 2) X.L[1].t = 0.01; },
  /* 鏡頭轉到閘口才動：進攻方勝出，門扇由關到開；守住了就關上，牆內吹號 */
  end(w, X) { X.swing = w; if (w === 'prot') X.L[1].t = Math.max(X.L[1].t, 0.01); },
  tick(dt, X) { if (X.swing && X.view) { const open = X.swing === 'prot'; X.swing = ''; for (const g of X.G) { if (open) { g.k = 0; g.set(); } g.to = open ? 1 : 0; } sfx('gate', XKEB.e[0], XKEB.e[1], 1, true); if (!open) X.call = 2.6; } for (const g of X.G) g.tick(dt); for (const q of X.L) { if (q.t < 0 || q.l.k === 1) continue; q.t += dt; q.l.set(xStrike(q.t)); } if (X.call > 0 && (X.call -= dt) <= 0) sfx('bugle', 245, 405, 1.2, true); }
};

/* ==========================================================================
   16 石崗跑道：跑道標線、一段段的跑道燈、直升機。每攻下一區着一段燈；進攻方勝出，運輸機低飛掠過
   ========================================================================== */
/* 跑道的座標系：s 沿中線由西北端向東南，o 向右 */
const XSKW = { a: [141, 185], b: [1080, 553], w: 42 };
cityProp.x16 = () => {
  const l = xLine(...XSKW.a, ...XSKW.b), F = WD.B.mark, B = WD.B.plain, ym = WD.LY.m + 0.004, wh = lin(0xe9e8e0), ye = lin(0xe0b02a), bar = (s0, s1, o, w, c) => { const P = [[s0, o + w / 2], [s1, o + w / 2], [s1, o - w / 2], [s0, o - w / 2]].map(q => { const p = l.at(q[0], q[1]); return [p[0], ym, p[1]]; }); flatQuad(F, P[0], P[1], P[2], P[3], c); }, on = (s, o) => { const q = l.at(s, o); return inWorld(q[0], q[1]); };
  for (let s = 30; s < l.L - 20; s += 30) if (on(s + 9, 0)) bar(s, s + 18, 0, 0.9, wh); for (const o of [-1, 1]) for (let s = 6; s < l.L - 10; s += 60) bar(s, Math.min(l.L - 8, s + 60), o * (XSKW.w / 2 - 1.2), 0.7, wh); for (let i = -4; i <= 4; i++) if (i) bar(6, 24, i * 3.1, 1.5, wh);
  /* 停機坪的黃線和直升機坪的 H */
  const pad = (x, z, a) => { const at = xLoc(x, z, a), b = (u0, u1, v, w, c) => { const P = [[u0, v + w / 2], [u1, v + w / 2], [u1, v - w / 2], [u0, v - w / 2]].map(q => { const p = at(q[0], q[1]); return [p[0], ym, p[1]]; }); flatQuad(F, P[0], P[1], P[2], P[3], c); }; for (let i = 0; i < 28; i++) { const t0 = i / 28 * TAU, t1 = (i + 0.7) / 28 * TAU, R = 8.4, p = [[t0, R], [t1, R], [t1, R - 0.4], [t0, R - 0.4]].map(q => [x + Math.cos(q[0]) * q[1], ym, z + Math.sin(q[0]) * q[1]]); flatQuad(F, p[3], p[2], p[1], p[0], ye); } b(-2.4, 2.4, -1.6, 0.6, wh); b(-2.4, 2.4, 1.6, 0.6, wh); b(-0.3, 0.3, 0, 2.7, wh); };
  const H = xHeliGeo().mesh(G3.mat.plain).geometry, ha = Math.atan2(l.uz, l.ux); for (const [x, z, a] of [[214, 244, ha + 0.3], [330, 322, ha - 0.2], [430, 356, ha + 0.1], [560, 408, ha + 2.9]]) { pad(x, z, ha); xHeli(H, x, z, a); } pad(286, 268, ha); pad(500, 382, ha);
  xBags(98, 252, 0.5, 6); xBags(118, 272, 0.6, 6); xBags(250, 276, 0.4, 7); xBags(276, 296, 0.5, 6); xBags(282, 280, 0.2, 5); xBags(372, 262, 0.3, 7); xBags(404, 278, 0.4, 7); xBags(392, 288, 0.4, 6); xBags(380, 246, 0.3, 6); xBags(458, 376, 0.4, 6); xBags(480, 394, 0.3, 6); xBags(584, 354, 0.4, 7); xBags(612, 372, 0.3, 7); xBags(604, 390, 0.4, 6); xBags(618, 350, 0.3, 6); xBags(723.5, 297.5, 0.1, 6); xBags(746, 308, -0.1, 6); xBags(890, 338, 0.1, 7); xBags(918, 352, 0.1, 7); xBags(908, 330, -0.2, 6);
  xStores([[88, 258, 0, 0.2], [114, 254, 1, 0], [126, 262, 2, 0.6], [246, 292, 0, 0.4], [262, 298, 1, 0], [258, 268, 2, 0.3], [384, 280, 1, 0], [398, 258, 0, 0.6], [412, 266, 2, 0.4], [366, 274, 0, 0.2], [456.5, 394, 1, 0], [476, 372, 0, 0.4], [488, 382, 2, 0.2], [592, 376, 0, 0.3], [606, 356, 2, 0.4], [622, 364, 1, 0], [588, 344, 1, 0], [743.5, 301.5, 0, 0.1], [728, 310, 2, 0], [722, 304, 1, 0], [900, 354, 0, 0.5], [912, 340, 1, 0], [896, 332, 2, 0.8], [840, 372, 0, 0.2], [860, 350, 1, 0], [680, 380, 0, 0.6], [690, 396, 2, 0.3], [520, 330, 0, 0.5], [536, 346, 1, 0], [330, 252, 2, 0.4], [344, 240, 0, 0.2]]);
  frail('pole', () => { const x = 236, z = 226, or = lin(0xe8702a), wt = lin(0xf2efe6); B.cyl(x, 0, z, 0.1, 6.4, 8, lin(0xe9e6de)); for (let i = 0; i < 5; i++) B.beam([x + 0.3 + i * 0.6, 6.2 - i * 0.12, z + i * 0.16], [x + 0.9 + i * 0.6, 6.08 - i * 0.12, z + 0.16 + i * 0.16], 0.62 - i * 0.07, 0.62 - i * 0.07, i % 2 ? wt : or); setSlabBox(x, z, 0.3, 0.3, 0, 0, 6.4, 1.05, 1.05); });          // 風向袋
};
XS.hk20xx_16 = {
  cam: [600, 4, 356, 60, 14, 2.6, 0.3],
  start(X) {
    const l = xLine(...XSKW.a, ...XSKW.b), n = 4, b = new Batch(), g = lin(0x5b6468); X.rows = []; for (let r = 0; r < n; r++) { const P = []; for (let s = 14 + r * 232; s < Math.min(l.L - 6, 14 + (r + 1) * 232); s += 14.5) for (const o of [-1, 1]) { const q = l.at(s, o * (XSKW.w / 2 + 1.5)); if (!inWorld(q[0], q[1])) continue; b.box(q[0], 0.12, q[1], 0.18, 0.24, 0.18, 0, g); P.push(q[0], 0.34, q[1]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const m = xAdd(new THREE.Points(geo, new THREE.PointsMaterial({ map: G3.tex.puff, color: 0xfff2cc, size: 2.1, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))); m.frustumCulled = false; X.rows.push({ m, t: -1, k: 0 }); } xAdd(b.mesh(G3.mat.plain));
    const c = X.pl = xAdd(new THREE.Mesh(xCargoGeo().mesh(G3.mat.plain).geometry, G3.mat.plain)); c.visible = false; c.frustumCulled = false; X.fly = -1; },
  row(X, i, d) { const R = X.rows[i]; if (R && R.t === -1) R.t = -(d || 0.01); },
  sector(si, X) { for (let i = 0; i < Math.min(3, si >> 1); i++) XS.hk20xx_16.row(X, i, 0.4); },
  end(w, X) { if (w !== 'prot') return; for (let i = 0; i < 4; i++) XS.hk20xx_16.row(X, i, 0.2 + i * 0.5); X.fly = 0; },
  tick(dt, X) {
    for (const R of X.rows) { if (R.t === -1 || R.k >= 1) continue; const a = R.t; R.t += dt; if (a <= 0 && R.t > 0) sfx('buzz', PL.x, PL.z, 0.8, true); if (R.t > 0) { R.k = xStrike(R.t); R.m.material.opacity = 0.95 * R.k; } }
    /* 運輸機沿跑道由東南飛過來，越過頭頂 */
    if (X.fly >= 0) { const l = xLine(...XSKW.a, ...XSKW.b), t = X.fly += dt, s = 1500 - t * 92, q = l.at(s, 0), h = 34 + Math.pow(Math.abs(s - 480) / 1000, 1.5) * 90; X.pl.visible = s > -900; X.pl.position.set(q[0], h, q[1]); X.pl.rotation.set(0, Math.atan2(l.uz, -l.ux), Math.sin(t * 0.7) * 0.02); if (!X.flyS && t > 5) { X.flyS = 1; sfx('prop', PL.x, PL.z, 1.4, true); } } }
};
