/* ==========================================================================
   20XX 第一章　葵青港口戰役：01 鋼鐵森林、02 青衣之夜、03 葵涌戒嚴、04 昂船洲登陸的擺設和變化
   ========================================================================== */

/* ==========================================================================
   01 鋼鐵森林：貨櫃、吊臂、泊在岸邊的貨船。每攻下一區着一排高燈，紅色警燈跟着熄滅；最後一排等到結算
   ========================================================================== */
const XYARD = {
  /* 貨櫃堆：[a 起, 幾個長, b, 幾個闊, 幾層] */
  stack: [[-46, 3, 92, 2, 3], [14, 4, 92, 2, 3], [104, 3, 92, 2, 2], [160, 4, 92, 2, 3], [-34, 3, 116, 2, 4], [26, 3, 116, 2, 2], [112, 4, 116, 2, 4], [180, 3, 116, 2, 3], [-46, 4, 140, 2, 3], [22, 3, 140, 2, 4], [104, 4, 140, 2, 3], [170, 4, 140, 2, 4], [-24, 4, 206, 2, 4], [50, 1, 206, 2, 2], [102, 3, 206, 2, 3], [156, 4, 206, 2, 3], [-34, 4, 230, 2, 3], [34, 3, 230, 2, 4], [92, 3, 230, 2, 2], [150, 5, 230, 2, 4], [60, 1, 62, 1, 1], [128, 1, 56, 1, 2], [88, 1, 30, 1, 1], [104, 1, 70, 1, 1], [148, 1, 46, 1, 1], [170, 1, 62, 1, 1], [26, 1, 54, 1, 1], [68, 1, 174, 1, 1], [104, 1, 186, 1, 1], [88, 1, 318, 1, 1], [196, 1, 314, 1, 1], [100, 1, 250, 1, 1], [128, 1, 256, 1, 2], [152, 1, 262, 1, 1], [116, 1, 272, 1, 1], [140, 1, 278, 1, 1], [170, 1, 286, 1, 1]],
  crane: [36, 146, 262], lamps: [[[56, 42], [138, 40], [100, 82]], [[44, 176], [118, 164], [82, 196]], [[104, 276], [196, 284], [152, 338], [112, 332]]], beacon: [[[118, 70], [70, 86], [150, 62]], [[60, 190], [104, 200], [128, 178]], [[134, 322], [176, 318], [168, 268]]]
};
cityProp.x01 = () => {
  const B = WD.B.plain, sh = WD.bk('shed'), pal = XCAN.col.map(lin), { L, W, H } = XCAN, bx = (a, b, h0, la, lb, h, c, t) => { const q = xPort(a, b); B.box(q[0], h0 + h / 2, q[1], la, h, lb, XPYAW, c, t); };
  xStacks(xPort, XPYAW, XYARD.stack);
  /* 地面：貨櫃場和貨運廣場鋪柏油，岸邊是混凝土；白線畫出每一格貨櫃位，黃線是車道 */
  { const F = WD.B.flat, K = WD.B.mark, ya = WD.LY.a, ym = WD.LY.m, wh = lin(0xd9d8d0), ye = lin(0xd9a62a), pad = (a0, b0, a1, b1, c) => F.cap(ringCCW([[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(q => xPort(q[0], q[1])).flat()), ya, lin(c)), ln = (a0, b0, a1, b1, w, c) => { const d = hyp(a1 - a0, b1 - b0) || 1, ea = -(b1 - b0) / d * w / 2, eb = (a1 - a0) / d * w / 2, P = [[a0 + ea, b0 + eb], [a1 + ea, b1 + eb], [a1 - ea, b1 - eb], [a0 - ea, b0 - eb]].map(q => { const w2 = xPort(q[0], q[1]); return [w2[0], ym, w2[1]]; }); flatQuad(K, P[0], P[1], P[2], P[3], c); };
    pad(-54, 66, 236, 250, 0x5b5d60); pad(56, 256, 226, 352, 0x65666a); for (let i = 0; i < 6; i++) pad(-20 + i * 52, 2, 6 + i * 52, 64, 0xaaa79e);
    for (const [a0, nl, b, nw] of XYARD.stack) if (nl > 1) { const a1 = a0 + nl * 12.6 - 0.4, w = nw * 1.31 + 0.35; for (const s of [-1, 1]) ln(a0 - 0.4, b + s * w, a1 + 0.4, b + s * w, 0.12, wh); for (let i = 0; i <= nl; i++) ln(a0 - 0.2 + i * 12.6, b - w, a0 - 0.2 + i * 12.6, b + w, 0.12, wh); }
    for (const b of [104, 128, 156, 196, 218, 242]) for (let a = -48; a < 228; a += 7) ln(a, b, a + 3.6, b, 0.16, ye); for (const a of [84, 157]) for (let b = 72; b < 246; b += 7) ln(a, b, a, b + 3.6, 0.16, ye); for (const b of [62, 66.6]) ln(-54, b, 300, b, 0.18, ye);
    for (let i = 0; i < 9; i++) { ln(70 + i * 4.4, 262, 70 + i * 4.4, 274, 0.12, wh); ln(150 + i * 4.4, 340, 150 + i * 4.4, 350, 0.12, wh); } ln(70, 262, 105.2, 262, 0.12, wh); ln(150, 350, 185.2, 350, 0.12, wh); for (let i = 0; i < 9; i++) ln(118 + i * 3, 330, 124 + i * 3, 342, 0.35, ye); }
  /* 燈塔：在碼頭轉角的石墩上 */
  { const q = xPort(5, 5), wt = lin(0xf0ede4), rd = lin(0xb03a2e), st = lin(0x3a4248); B.cyl(q[0], 0, q[1], 3.6, 1.1, 14, lin(0x9a978e), lin(0xb0ada4)); let h = 1.1; for (let i = 0; i < 5; i++) { const r0 = 2.3 - i * 0.24, r1 = r0 - 0.24; B.cyl(q[0], h, q[1], r0, 3.0, 14, i % 2 ? rd : wt, null, r1); h += 3.0; } B.cyl(q[0], h, q[1], 2.0, 0.24, 14, st); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; B.box(q[0] + Math.cos(a) * 1.85, h + 0.7, q[1] + Math.sin(a) * 1.85, 0.06, 1.0, 0.06, 0, st); } B.cyl(q[0], h + 1.16, q[1], 1.9, 0.07, 14, st); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; B.box(q[0] + Math.cos(a) * 0.95, h + 1.2, q[1] + Math.sin(a) * 0.95, 0.09, 2.0, 0.09, -a, st); } B.cyl(q[0], h + 2.2, q[1], 1.25, 1.1, 12, rd, null, 0.2); B.cyl(q[0], h + 3.3, q[1], 0.08, 1.1, 6, st); addSlabCircle(q[0], q[1], 3.6, 0, 1.1, 14); addSlabCircle(q[0], q[1], 2.3, 0, 16, 14); }
  /* 岸邊吊臂：四條腿跨着車道，長臂伸出海面 */
  const st = lin(0x3f5f7a), st2 = lin(0x31495e), rd = lin(0xb03a2a); for (const a of XYARD.crane) { for (const da of [-9, 9]) for (const b of [9, 35]) { bx(a + da, b, 0, 1.5, 1.5, 34, st); bx(a + da, b, 0, 4.4, 1.7, 1.2, st2); const q = xPort(a + da, b); setSlabBox(q[0], q[1], 4.4, 1.7, XPYAW, 0, 1.2); setSlabBox(q[0], q[1], 1.6, 1.6, XPYAW, 0, 34); } for (const b of [9, 35]) { bx(a, b, 12, 18, 1.2, 1.4, st); bx(a, b, 32.6, 19, 1.4, 1.7, st); } for (const da of [-9, 9]) { bx(a + da, 22, 12, 1.2, 26, 1.3, st); bx(a + da, 22, 32.6, 1.3, 27, 1.6, st); }
    for (const da of [-3.4, 3.4]) bx(a + da, 6, 34.2, 1.1, 108, 1.7, st); for (let b = -46; b <= 58; b += 13) bx(a, b, 34.4, 7, 0.8, 1.0, st2); for (const da of [-3.4, 3.4]) { const f = (b, h) => { const q = xPort(a + da, b); return [q[0], h, q[1]]; }; B.beam(f(9, 35.4), f(14, 54), 1.1, 1.1, st); B.beam(f(35, 35.4), f(14, 54), 0.9, 0.9, st); B.beam(f(14, 54), f(-42, 36), 0.35, 0.35, st2); B.beam(f(14, 54), f(-16, 36), 0.35, 0.35, st2); B.beam(f(14, 54), f(54, 36), 0.35, 0.35, st2); } bx(a, 14, 53.6, 8, 1.4, 1.2, st); bx(a, 44, 36, 9, 13, 5.4, lin(0x9fb0bc), lin(0x7f8f9a)); bx(a + 1.6, -8, 30.4, 2.6, 3.4, 2.8, lin(0xd8dcd8)); bx(a, 14, 54.8, 0.6, 0.6, 0.6, rd); }
  for (const b of [9, 35]) for (let a = -20; a < 300; a += 20) bx(a + 10, b, 0.01, 20, 0.5, 0.03, lin(0x3a3d40)); for (let a = 4; a < 320; a += 17) { const q = xPort(a, 2.2); B.cyl(q[0], 0, q[1], 0.32, 0.55, 8, lin(0xe0b020), lin(0x2a2d30), 0.4); setSlabBox(q[0], q[1], 0.7, 0.7, 0, 0, 0.55, 1.05, 1.05); } for (let a = -4; a < 330; a += 6) bx(a, 0.7, 0.01, 3, 0.5, 0.04, lin(0xe8b818));
  /* 泊在岸邊的貨船：只有外形 */
  { const s0 = 8, s1 = 218, bc = -21, hw = 13.5, hull = lin(0x27394a), red = lin(0x7c2a22), P = [[s0, bc - 9], [s0 + 6, bc - hw], [s1 - 34, bc - hw], [s1 - 12, bc - 8], [s1, bc], [s1 - 12, bc + 8], [s1 - 34, bc + hw], [s0 + 6, bc + hw], [s0, bc + 9]].map(q => xPort(q[0], q[1])), R = ringCCW(P.flat()); B.walls(R, -1.2, 1.4, red, 4, 4); B.walls(R, 1.4, 11.5, hull, 6, 6); B.cap(R, 11.5, lin(0x6d5a50));
    bx(s0 + 22, bc, 11.5, 13, 24, 17, lin(0xe9e6dc), lin(0xc9c6bc)); for (let k = 0; k < 5; k++) bx(s0 + 28.6, bc, 13.4 + k * 3.1, 0.2, 21, 1.1, lin(0x27323a)); bx(s0 + 24, bc, 28.5, 8, 29, 2.9, lin(0xe9e6dc), lin(0xc9c6bc)); bx(s0 + 28.1, bc, 29.4, 0.2, 27.6, 1.4, lin(0x27323a)); bx(s0 + 12, bc, 11.5, 6, 8, 23, lin(0x7c2a22), lin(0x2a2d30)); bx(s0 + 23, bc, 31.4, 0.6, 0.6, 9, lin(0xb9bcbc));
    for (let i = 0; i < 10; i++) { const a = s0 + 44 + i * 13.2; if (a > s1 - 40) break; for (let j = -4; j <= 4; j++) { const n = 1 + ((hash2(i * 3 + 1, j + 9) * 4.4) | 0), c = pal[(hash2(i + 2, j * 5 + 1) * 8) | 0], q = xPort(a, bc + j * 2.7); for (let k = 0; k < n; k++) { const Q = boxPts(q[0], q[1], L, W, XPYAW); sh.walls(Q, 12.4 + k * H, 12.4 + (k + 1) * H - 0.05, k % 2 ? c : shade(pal[(hash2(i + k, j) * 8) | 0], 0.95), 2.4, 2.6); if (k === n - 1) B.cap(Q, 12.4 + n * H - 0.05, shade(c, 1.1)); } } } }
  /* 貨運廣場：木線轆、木箱、貨車 */
  const drum = (a, b, r) => frail('drum', () => { const q = xPort(a, b), w1 = lin(0xa07a4c), w2 = lin(0x7f5c36); B.cyl(q[0], 0, q[1], r, 0.12, 16, w2, w1); B.cyl(q[0], 0.12, q[1], r * 0.55, 0.95, 14, lin(0x2b2d30)); B.cyl(q[0], 1.07, q[1], r, 0.12, 16, w2, w1); B.cyl(q[0], 1.19, q[1], 0.1, 0.05, 8, lin(0x3a3d40)); setSlabBox(q[0], q[1], r * 1.7, r * 1.7, 0.4, 0, 1.2); }); drum(136, 292, 1.25); drum(139.4, 289.6, 1.0); drum(170, 306, 1.25); drum(173.2, 309, 1.1);
  for (const [a, b, w, h, y] of [[133.2, 293.6, 1.0, 0.72, 0.3], [160, 282, 1.6, 1.3, 0.1], [161.9, 282.5, 1.4, 1.1, 0.2], [142, 318, 1.7, 1.35, 0.3], [128, 306, 1.5, 1.2, -0.2]]) frail('wood', () => { const q = xPort(a, b); B.box(q[0], h / 2, q[1], w, h, w, XPYAW + y, lin(0x9c7a4e), lin(0xb08c5c)); B.box(q[0], h * 0.5, q[1], w + 0.05, 0.12, w + 0.05, XPYAW + y, lin(0x7f5c36)); setSlabBox(q[0], q[1], w, w, XPYAW + y, 0, h, Math.max(1.05, w), Math.max(1.05, w)); });
  for (const [k, a, b, d] of [['lorry', 118, 300, 0.2], ['lorry', 186, 296, 1.7], ['lorry', 90, 262, 0], ['lorry', 30, 190, 1.57]]) { const q = xPort(a, b); xCar(k, q[0], q[1], Math.atan2(0.9536, 0.301) + d); } for (const G of XYARD.lamps) xLampPosts(G.map(q => [...xPort(q[0], q[1]), 0]), { h: 23, mast: true, metal: 0x868e92 });
  for (const G of XYARD.beacon) for (const q of G) { const w = xPort(q[0], q[1]); B.box(w[0], 0.5, w[1], 1.5, 1.0, 0.55, XPYAW + 1.57, lin(0xb8241c), lin(0xe8e6de)); B.cyl(w[0], 1.0, w[1], 0.1, 0.5, 6, lin(0x3a3d40)); setSlabBox(w[0], w[1], 1.5, 0.55, XPYAW + 1.57, 0, 1.0, 1.6, 1.05); }
};
XS.hk20xx_01 = {
  cam: [...(q => [q[0], 6, q[1]])(xPort(120, 250)), 46, 16, 2.7, 0.25],
  start(X) {
    X.rows = XYARD.lamps.map(G => ({ l: xLampLight(G.map(q => [...xPort(q[0], q[1]), 0]), { h: 23, mast: true, r: 30, col: 0xf2f6ff }), t: -1 })); const mk = (q, i) => { const w = xPort(q[0], q[1]), s = xAdd(new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))); s.position.set(w[0], 1.62, w[1]); s.scale.setScalar(7.5); const g = xAdd(new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: G3.tex.puff, color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }))); g.position.set(w[0], 0.05, w[1]); return { s, g, p: i * 0.37 }; };
    X.bea = XYARD.beacon.map((G, k) => ({ on: 1, L: G.map((q, i) => mk(q, i + k)) })); X.top = XYARD.crane.map(a => { const w = xPort(a, 14), s = xAdd(new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))); s.position.set(w[0], 55.4, w[1]); s.scale.setScalar(9); return s; });
    /* 燈塔的光：兩道光束慢慢轉 */
    { const q = xPort(5, 5), G = X.lh = xAdd(new THREE.Group()), tx = canvasTex(256, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let x = 0; x < w; x++) { const u = x / w, e = (0.06 + 0.94 * u) * h / 2, q = g.createLinearGradient(0, h / 2 - e, 0, h / 2 + e), a = Math.pow(1 - u, 1.6); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,' + a.toFixed(3) + ')'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x, h / 2 - e, 1, e * 2); } }), mt = new THREE.MeshBasicMaterial({ map: tx, color: 0xffeec0, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }); G.position.set(q[0], 17.4, q[1]); for (const s of [0, Math.PI]) { for (const t of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(150, 22).translate(75, 0, 0).rotateX(t), mt); m.rotation.y = s; G.add(m); } } const o = X.lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xfff0c4, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); o.scale.setScalar(7); G.add(o); } },
  /* 着一排燈：由近至遠逐支閃亮，那一帶的紅燈熄掉 */
  row(X, i, d) { const R = X.rows[i]; if (R && R.t === -1) R.t = -(d || 0); if (X.bea[i]) X.bea[i].on = 0; },
  stage(n, X) { for (let i = 0; i < Math.min(n, 2); i++) XS.hk20xx_01.row(X, i, 0.5); },
  end(w, X) { if (w !== 'prot') return; for (let i = 0; i < 3; i++) XS.hk20xx_01.row(X, i, 0.3 + i * 0.5); X.horn = 2.2; },
  tick(dt, X) {
    for (const R of X.rows) { if (R.t === -1 || R.l.k === 1) continue; const a = R.t; R.t = Math.min(9, R.t + dt); if (a <= 0 && R.t > 0) sfx('buzz', PL.x, PL.z, 1, true); if (R.t > 0) R.l.set(xStrike(R.t)); }
    for (const G of X.bea) for (const q of G.L) { const k = G.on && (GS.t * 1.35 + q.p) % 1 < 0.42 ? 1 : 0; q.s.material.opacity = k * 0.85; q.g.material.opacity = k * 0.5; q.s.visible = q.g.visible = k > 0; }
    X.top.forEach((s, i) => { s.material.opacity = (GS.t * 0.7 + i * 0.2) % 1 < 0.5 ? 0.9 : 0; }); X.lh.rotation.y += dt * 0.42; X.lh.children[0].material.opacity = 0.5 * clamp(1.15 - (X.moodV || 0) / 3, 0.12, 1);
    if (X.horn > 0 && (X.horn -= dt) <= 0) sfx('horn', ...xPort(120, -20), 1.6, true); }
};

/* ==========================================================================
   02 青衣之夜：雨、積水的馬路和「道路封閉」的電子牌；攻到海旁，雨勢轉細
   ========================================================================== */
const XTY = { c: [364.5, 272], u: [0.438, 0.899], fen: [], pud: [[352, 240, 5.2, 2.6, 1.1], [359, 256, 4.4, 2.2, 1.2], [346, 226, 4, 2, 1.0], [363, 244, 2.8, 1.5, 0.4], [340, 212, 3.4, 1.8, 1.2], [351, 254, 2.4, 1.4, 0.2], [330, 196, 3.6, 1.9, 1.1], [318, 172, 3.4, 1.8, 0.9]] };
{ const [ux, uz] = XTY.u, yaw = Math.atan2(-ux, -uz); for (const s of [-7.6, -5.0, 2.6, 5.2, 7.8]) XTY.fen.push([XTY.c[0] - uz * s + ux * 1.5, XTY.c[1] + ux * s + uz * 1.5, yaw]); }
cityProp.x02 = () => {
  const B = WD.B.plain, [cx, cz] = XTY.c, [ux, uz] = XTY.u, st = lin(0x59636a), yaw = Math.atan2(ux, -uz) + Math.PI / 2, at = (s, o) => [cx - uz * s + ux * o, cz + ux * s + uz * o]; for (const s of [-6.6, 6.6]) { const q = at(s, 0); B.cyl(q[0], 0, q[1], 0.2, 8.9, 8, st); B.box(q[0], 0.35, q[1], 0.9, 0.7, 0.9, yaw, lin(0x8f8d86)); setSlabBox(q[0], q[1], 0.9, 0.9, yaw, 0, 8.9, 1.05, 1.05); } B.beam([...(q => [q[0], 8.8, q[1]])(at(-6.6, 0))], [...(q => [q[0], 8.8, q[1]])(at(6.6, 0))], 0.22, 0.22, st); B.beam([...(q => [q[0], 5.1, q[1]])(at(-6.6, 0))], [...(q => [q[0], 5.1, q[1]])(at(6.6, 0))], 0.18, 0.18, st);
  xFencePosts('xfTy', XTY.fen); for (const c of [['lorry', 236, 236, 1.18], ['lorry', 262, 188, -0.42]]) xCar(...c);
  /* 海旁欄杆：背心就掛在上面 */
  { const l = xLine(366, 212, 386, 256), n = Math.floor(l.L / 2); for (const h of [0.45, 0.8, 1.12]) { const m = l.at(l.L / 2, 0); B.box(m[0], h, m[1], l.L, 0.07, 0.07, l.yaw, st); } for (let i = 0; i <= n; i++) { const q = l.at(i * l.L / n, 0); B.box(q[0], 0.56, q[1], 0.08, 1.12, 0.08, l.yaw, st); } const m = l.at(l.L / 2, 0); setSlabBox(m[0], m[1], l.L, 0.3, l.yaw, 0, 1.15, l.L, 1.05); }
  /* 工廠大廈外面的卡板和鐵桶 */
  for (const [x, z, k] of [[209, 182.5, 0], [209.9, 186.1, 1], [246, 208.5, 1], [249, 207.1, 0], [287, 189, 0], [236, 250, 1], [323, 206, 0], [321.9, 203.6, 1]]) frail(k ? 'drum' : 'wood', () => { if (k) { B.cyl(x, 0, z, 0.36, 0.95, 10, lin(0x2f5a86), lin(0x3f6a96)); setSlabBox(x, z, 0.7, 0.7, 0, 0, 0.95, 1.05, 1.05); } else { for (let i = 0; i < 4; i++) B.box(x, 0.08 + i * 0.16, z, 1.25, 0.12, 1.05, 0.3, lin(i % 2 ? 0x9c7a4e : 0x87663e)); setSlabBox(x, z, 1.25, 1.05, 0.3, 0, 0.66, 1.25, 1.05); } });
};
/* 電子牌的字：一格格小燈砌成 */
const xClosedTex = () => canvasTex(1024, 320, (g, w, h) => { g.fillStyle = '#080a0c'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff3a26'; g.font = '900 176px ' + XFONT; [...'道路封閉'].forEach((c, i) => g.fillText(c, w / 2 + (i - 1.5) * 226, 112)); g.font = '800 78px ' + XFONT; [...'ROAD CLOSED'].forEach((c, i) => g.fillText(c, w / 2 + (i - 5) * 80, 258)); g.fillStyle = 'rgba(0,0,0,.42)'; for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 2, h); for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); });
XS.hk20xx_02 = {
  cam: [356, 3.2, 252, 20, 1.2, -2.0, 0.18],
  start(X) {
    const [cx, cz] = XTY.c, [ux, uz] = XTY.u, tx = xClosedTex();
    const G = xAdd(new THREE.Group()), bd = new Batch(); bd.box(0, 0, 0, 12.6, 4.1, 0.3, 0, lin(0x15181b)); G.add(bd.mesh(G3.mat.plain)); X.led = new THREE.MeshBasicMaterial({ map: tx }); const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.75), X.led); m.position.z = 0.17; G.add(m); G.position.set(cx - ux * 0.25, 6.9, cz - uz * 0.25); G.rotation.y = xFace(-ux, -uz);
    const gl = X.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xff3018, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(24, 9, 1); G.add(gl); const pool = X.pool = xAdd(new THREE.Mesh(new THREE.PlaneGeometry(30, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: G3.tex.puff, color: 0xff3018, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }))); pool.position.set(cx - ux * 9, 0.05, cz - uz * 9);
    X.mir = xMirror(XTY.pud, [G], { rough: 0.007, far: 190 }); X.rain = xRain(1800); X.wetL = xWet([[cx - ux * 1, 0, cz - uz * 1, 6.5, 0xff3018], [cx - ux * 1 - uz * 3.4, 0, cz - uz * 1 + ux * 3.4, 6.5, 0xff3018], [cx - ux * 1 + uz * 3.4, 0, cz - uz * 1 - ux * 3.4, 6.5, 0xff3018]].concat(WD.lamps.map(q => [q[0], q[1], q[2], 7.2, 0xffd8a0])), 30); X.wet = 1; X.wk = 1; X.fen = xFences('xfTy', XTY.fen);
    /* 對岸的橋：來回的車燈只是遠景 */
    const L = MAPS[GS.id].decks.filter(d => d.r === 1 && d.p.length > 8).map(d => { const P = []; for (let i = 0; i < d.p.length; i += 3) P.push([d.p[i], d.p[i + 2] + 1, d.p[i + 1]]); let l = 0; for (let i = 1; i < P.length; i++) l += hyp(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]); return { P, l }; }).filter(q => q.l > 160 && q.P.some(v => v[0] > 560)); X.car = []; const mt = [0xfff0c8, 0xff5a3a].map(c => new THREE.SpriteMaterial({ map: G3.tex.puff, color: c, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); L.forEach((q, i) => { for (let k = 0; k < 7; k++) { const s = xAdd(new THREE.Sprite(mt[i % 2])); s.scale.setScalar(2.4); X.car.push({ s, q, t: k / 7 + i * 0.07, v: (14 + (k * 7 % 5)) / q.l }); } }); },
  stage(n, X) { X.wet = 0.34; },
  end(w, X) { X.wet = w === 'prot' ? 0.12 : 0.34; if (w === 'prot') { X.off = 0.001; X.fen.F.forEach((q, i) => X.fen.fall(i, 1.6 + i * 0.2)); } },
  tick(dt, X) {
    X.wk += clamp(X.wet - X.wk, -dt * 0.16, dt * 0.16); X.rain.k = X.wk; X.rain.tick(dt); X.mir.rain(X.wk); X.fen.tick(dt); if (X.off) X.off += dt; const f = !X.off ? 1 : X.off > 1.3 ? 0 : hash2((X.off * 16) | 0, 4) < 0.45 ? 0.1 : 1, k = f * (0.94 + 0.06 * Math.sin(GS.t * 40)), cm = G3.camera.position, fr = clamp(((XTY.c[0] - cm.x) * XTY.u[0] + (XTY.c[1] - cm.z) * XTY.u[1]) / 6, 0, 1);          // fr：站在牌的正面才看得見光
    if (X.off && X.off - dt < 1.3 && X.off >= 1.3) sfx('buzz', XTY.c[0], XTY.c[1], 1.2);
    X.led.color.setRGB(0.05 + 0.95 * k, 0.05 + 0.95 * k, 0.05 + 0.95 * k); X.halo.material.opacity = 0.3 * k * fr; X.pool.material.opacity = 0.26 * k; for (let i = 0; i < 3; i++) X.wetL.L[i].on = k * fr * 1.6;
    for (const c of X.car) { c.t = (c.t + c.v * dt) % 1; let d = c.t * c.q.l; const P = c.q.P; for (let i = 1; i < P.length; i++) { const l = hyp(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]); if (d <= l || i === P.length - 1) { const u = clamp(d / (l || 1), 0, 1); c.s.position.set(lerp(P[i - 1][0], P[i][0], u), lerp(P[i - 1][1], P[i][1], u), lerp(P[i - 1][2], P[i][2], u)); break; } d -= l; } } },
  draw(X) { X.mir.draw(); X.wetL.draw(); }
};

/* ==========================================================================
   03 葵涌戒嚴：天橋掛滿戒嚴令，街口立着告示板
   ========================================================================== */
const XCURFEW = [['戒嚴令', '全港宵禁　行人止步', 'CURFEW IN FORCE'], ['此橋封閉', '即時離開　違者拘捕', 'BRIDGE CLOSED'], ['嚴禁集會', '警方已在此佈防', 'NO ASSEMBLY']];
const xCurfew = k => { const q = XCURFEW[k || 0], n = q[0].length; return xText(512, 256, '#efece0', [[q[0], 0.5, 0.35, n > 3 ? 0.36 : 0.44, '#9c1d17', 900], [q[1], 0.5, 0.67, 0.14, '#1b1b1e', 700], [q[2], 0.5, 0.85, 0.12, '#1b1b1e', 700]], (g, w, h) => { g.strokeStyle = '#9c1d17'; g.lineWidth = 9; g.strokeRect(9, 9, w - 18, h - 18); }); };
cityProp.x03 = () => {          // 街角的告示板：兩條腿、一塊板
  const B = WD.B.plain; for (const q of [[404, 78, -0.6], [363.5, 67, 0.5], [396, 109, -2.2], [446, 118, -2.4], [354, 107.5, 0.7]]) frail('rail', () => { const c = Math.cos(q[2]), s = Math.sin(q[2]), yaw = q[2]; for (const o of [-0.7, 0.7]) B.box(q[0] + c * o, 0.8, q[1] - s * o, 0.07, 1.6, 0.07, yaw, lin(0x5b6468)); setSlabBox(q[0], q[1], 1.6, 0.3, yaw, 0, 1.9, 1.6, 1.05); const m = xPlane(xCurfew(), 1.7, 0.8); m.position.set(q[0] + s * 0.05, 1.45, q[1] + c * 0.05); m.rotation.y = yaw; WD.root.add(m); B.box(q[0], 1.45, q[1], 1.76, 0.86, 0.05, yaw, lin(0x7a7f80)); return m; });
};
XS.hk20xx_03 = {
  /* 橋的兩段都掛滿：每段兩邊的護欄外面各一排；最後一幅在向着街口的一邊，大一點 */
  start(X) {
    const T = [0, 1, 2].map(xCurfew), A = xLine(323.9, 65.4, 361.3, 101.5), C = xLine(371.3, 99.9, 401.2, 70.2), L0 = []; X.notes = []; for (let s = 5; s < 50; s += 7.6) for (const d of [1, -1]) L0.push([A, s, d]); for (let s = 4; s < 41; s += 7.2) for (const d of [1, -1]) if (d < 0 || Math.abs(s - 18.4) > 1) L0.push([C, s, d]);
    const r = mulberry(303); for (let i = L0.length - 1; i > 0; i--) { const k = (r() * (i + 1)) | 0, t = L0[i]; L0[i] = L0[k]; L0[k] = t; } L0.push([C, 18.4, 1]);
    L0.forEach(([l, s, d], i) => { const p = l.at(s, d * 2.07), big = i === L0.length - 1, m = xAdd(xPlane(T[big ? 0 : i % 3], big ? 5.2 : 3.6, big ? 2.6 : 1.8)); m.geometry.translate(0, big ? -1.3 : -0.9, 0); m.position.set(p[0], 7.36, p[1]); m.rotation.order = 'YXZ'; m.rotation.y = xFace(l.nx * d, l.nz * d); X.notes.push({ m, st: 0, t: 0, y: 7.36, r: m.rotation.y }); }); X.wind = 0; },
  cam: [388, 5.6, 86.6, 15, -2.4, 0.95, 0.35],
  /* 一幅幅鬆脫：先掉一個角，盪一下，才飄到地上 */
  drop(q, d) { if (q.st) return; q.st = 1; q.t = -d; },
  stage(n, X) { X.notes.slice(0, X.notes.length >> 1).forEach((q, i) => XS.hk20xx_03.drop(q, 0.6 + i * 0.9)); },
  end(w, X) { if (w === 'prot') { X.notes.slice(0, -1).forEach((q, i) => XS.hk20xx_03.drop(q, i * 0.05)); XS.hk20xx_03.drop(X.notes[X.notes.length - 1], 1.9); } },
  tick(dt, X) { for (const q of X.notes) { const m = q.m; if (!q.st) { m.rotation.x = Math.sin(GS.t * 1.3 + q.r * 5) * 0.03; continue; } if (q.st === 3) continue; q.t += dt; if (q.t < 0) continue; if (q.st === 1) { if (!q.s) { q.s = 1; sfx('cloth', m.position.x, m.position.z, 0.8); } const k = Math.min(1, q.t / 0.5); m.rotation.z = k * 1.1 + Math.sin(q.t * 7) * 0.12 * (1 - Math.min(1, q.t / 1.6)); if (q.t > 1.5) { q.st = 2; q.t = 0; } } else { const f = q.t; q.y -= dt * (1.2 + f * 1.4); m.position.x += Math.sin(f * 3 + q.r) * dt * 0.9; m.position.z += Math.cos(f * 2.3 + q.r) * dt * 0.7; m.rotation.x = lerp(m.rotation.x, -Math.PI / 2, Math.min(1, dt * 1.6)); m.rotation.z += dt * 0.7; const fl = floorAt(m.position.x, m.position.z, 1) + 0.06; if (q.y <= fl) { q.y = fl; m.rotation.x = -Math.PI / 2 + 0.02; q.st = 3; } m.position.y = q.y; } }
    X.wind -= dt; if (X.wind <= 0) { X.wind = rnd(9, 16); sfx('wind', PL.x + rnd(-20, 20), PL.z + rnd(-20, 20), 0.6); if (Math.random() < 0.6) sfx('siren', PL.x + rnd(-160, 160), PL.z + rnd(-160, 160), 0.6); } }
};

/* ==========================================================================
   04 昂船洲登陸：岸邊兩艘登陸艇、軍港的閘口、泊在碼頭的軍艦。探射燈跟着戰線轉；進攻方勝出，軍艦解纜離開
   ========================================================================== */
const XSCI = {
  /* 貨櫃場：西邊的順着車道（a 向東北），東邊的順着兩條車路之間的空地 */
  yard: [[0, 0, -0.6677, [[-318, 3, 414.5, 2, 3], [-270, 2, 414.5, 2, 2], [-306, 3, 423.5, 2, 2], [-258, 3, 423.5, 2, 3], [-336, 3, 441.5, 2, 3], [-288, 3, 441.5, 2, 3], [-240, 2, 441.5, 2, 2], [-326, 3, 455, 2, 2], [-276, 2, 455, 2, 3], [-242, 1, 455, 1, 1], [-336, 2, 474, 2, 2], [-296, 3, 474, 2, 3], [-324, 2, 490, 2, 3], [-262, 1, 490, 1, 2], [-262, 2, 516, 2, 2], [-236, 1, 534, 1, 1], [-262, 1, 536, 1, 2]], [[-352, 409.6, -206, 428], [-352, 436.4, -206, 460.4], [-352, 468.8, -214, 496.3]]],
    [205, 480, 1.072, [[-58, 3, -8, 2, 2], [4, 2, -8, 2, 3], [-46, 2, 8, 2, 3], [2, 3, 8, 2, 2]], [[-60, -13.4, 52, 14]]]],
  gate: [372, 589, -0.2, 11], q: [[522, 597], [912, 525]], tower: [[471.5, 554, 13], [742, 541, 13], [882, 512, 13], [559.5, 474, 12]], ship: [0.52, 8.6] };
/* 碼頭的座標系：s 沿岸邊向東，o 向海（正數） */
const xQuay = (s, o) => { const [a, b] = XSCI.q, l = hyp(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; return [a[0] + ux * s - uz * o, a[1] + uz * s + ux * o]; };
cityProp.x04 = () => {
  for (const [x, z, a, S, P] of XSCI.yard) { const at = xLoc(x, z, a), wh = lin(0xd9d8d0), g = lin(0x5b5d60); xStacks(at, -a, S); for (const [a0, b0, a1, b1] of P) { WD.B.flat.cap(ringCCW([[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(q => at(q[0], q[1])).flat()), WD.LY.a, g); for (const [a2, nl, b, nw] of S) { if (b < b0 || b > b1 || nl < 2) continue; for (const s of [-1, 1]) { const w = nw * 1.31 + 0.35, l = nl * 12.6 + 0.4, p = [[a2 - 0.4, b + s * w + 0.06], [a2 + l, b + s * w + 0.06], [a2 + l, b + s * w - 0.06], [a2 - 0.4, b + s * w - 0.06]].map(q => { const t = at(q[0], q[1]); return [t[0], WD.LY.m, t[1]]; }); flatQuad(WD.B.mark, p[0], p[1], p[2], p[3], wh); } } } }
  const B = WD.B.plain, [gx, gz, ga, gw] = XSCI.gate, at = xLoc(gx, gz, ga); xCraft(43, 655, -1.103); xCraft(168, 661, -1.94); xGateway(gx, gz, ga, gw); { const a = at(0, -gw / 2 - 0.9), b = at(0, gw / 2 + 0.9); xWall([[a[0], a[1]], [a[0] - 6, a[1] - 14], [a[0] - 22, a[1] - 36]]); xWall([[b[0], b[1]], [b[0] - 2.7, b[1] + 6.1]]); }
  const qa = Math.atan2(XSCI.q[1][1] - XSCI.q[0][1], XSCI.q[1][0] - XSCI.q[0][0]), y1 = lin(0xe0b020), k1 = lin(0x2a2d30); for (let s = 6; s < 392; s += 15) { const q = xQuay(s, -1.6); B.cyl(q[0], 0, q[1], 0.3, 0.5, 8, y1, k1, 0.38); setSlabBox(q[0], q[1], 0.7, 0.7, 0, 0, 0.5, 1.05, 1.05); } for (let s = 0; s < 392; s += 6) { const q = xQuay(s + 1.5, -0.5); B.box(q[0], 0.03, q[1], 3, 0.05, 0.4, -qa, y1); }
  for (const [x, z, h] of XSCI.tower) xTower(x, z, h);
  xBags(214, 470, 2.2, 6); xBags(262, 442, 2.9, 6); xBags(252, 478, 2.6, 5); xBags(316, 566, 2.4, 6); xBags(346, 596, 3.0, 5); xBags(398, 580, 2.9, 7); xBags(462, 566, 2.95, 7); xBags(498, 548, 2.8, 5); xBags(630, 505, 2.9, 7); xBags(664, 482, 3.1, 6); xBags(676, 508, 2.9, 6); xBags(784, 512, 2.95, 7); xBags(816, 510, 3.0, 6); xBags(802, 523, 1.4, 6); xBags(897, 418, 2.4, 6); xBags(916, 398, 2.6, 5); xBags(920, 424, 3.1, 5);
  xStores([[122, 512, 0, 0.3], [150, 492, 0, 1.1], [140, 520, 1, 0], [118, 486, 2, 0.6], [160, 512, 1, 0.4], [96, 530, 0, 0.9], [176, 476, 0, 0.2], [225, 448, 2, 1.0], [246, 432, 1, 0], [320, 594, 1, 0.8], [334, 562, 2, 0.2], [470, 580, 0, 0.1], [492, 574, 2, -0.2], [506, 562, 1, 0], [536, 552, 0, 0.4], [640, 480, 2, 0.4], [658, 512, 1, 0], [792, 504, 0, 0.3], [820, 518, 2, -0.2], [809, 525, 1, 0.5], [850, 494, 0, 0.8], [896, 404, 1, 0], [912, 416, 2, 0.9], [884, 408, 0, 0.5]]);
  /* 碼頭上的起重機 */
  for (const s of [84, 262]) { const q = xQuay(s, -7.5), a = -qa, c = lin(0xc79a2e), d = lin(0x4b5358), bx = (u, o, y, l, w, h, col) => { const p = xQuay(s + u, -7.5 + o); B.box(p[0], y + h / 2, p[1], l, h, w, a, col); }; for (const u of [-2.6, 2.6]) for (const o of [-2.6, 2.6]) { bx(u, o, 0, 0.6, 0.6, 9, c); const p = xQuay(s + u, -7.5 + o); setSlabBox(p[0], p[1], 0.8, 0.8, a, 0, 9, 1.05, 1.05); } bx(0, 0, 9, 6.4, 6.4, 0.8, d); bx(0, 0, 9.8, 3.4, 3.2, 3.4, c); const m = [q[0], 13, q[1]], e = xQuay(s + 6, 15); B.beam(m, [e[0], 27, e[1]], 0.7, 0.7, c); B.beam([e[0], 27, e[1]], [e[0], 15, e[1]], 0.08, 0.08, d); B.box(e[0], 14.6, e[1], 0.7, 0.8, 0.5, a, d); }
};
XS.hk20xx_04 = {
  cam: [706.7, 6, 557.8, 88, 12, 2.2, 0.2],
  start(X) {
    const [gx, gz, ga, gw] = XSCI.gate; X.gate = xLeaves(gx, gz, ga, gw); X.beam = xBeams([[471.5, 554, 13, 2.6, 0.7, 0.24], [742, 541, 13, 2.3, 0.8, 0.2], [882, 512, 13, 2.0, 0.7, 0.23], [559.5, 474, 12, 2.7, 0.9, 0.18]]);
    const g = X.ship = xAdd(new THREE.Group()), q = xQuay(200, XSCI.ship[1]), a = Math.atan2(XSCI.q[1][1] - XSCI.q[0][1], XSCI.q[1][0] - XSCI.q[0][0]); g.add(xShipGeo().mesh(G3.mat.plain)); g.position.set(q[0], -0.6, q[1]); g.rotation.y = -a; X.sa = a; X.sv = 0; X.go = -1;
    X.lit = [[12, 15.6, 4], [12, 15.6, -4], [-22, 10.6, 5], [-22, 10.6, -5], [14, 24, 0], [38, 6.6, 0], [-44, 6.8, 0]].map(([x, y, z], i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: i === 4 ? 0xff4a30 : 0xffe9c0, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x, y, z); s.scale.setScalar(i === 4 ? 3 : 4.4); g.add(s); return s; }); },
  /* 戰線推進到操場：碼頭的探射燈轉過去 */
  stage(n, X) { const to = n === 1 ? [2.9, 2.6, 2.4, 2.8] : n === 2 ? [-0.5, -2.7, -2.9, 0.5] : [-0.5, 3.4, -1.5, 0.1]; X.aim = to; },
  end(w, X) { if (w === 'prot') { X.go = 1.6; X.dim = 1; } },
  tick(dt, X) {
    if (X.aim) X.beam.G.forEach((o, i) => { o.base += clamp(angDiff(X.aim[i], o.base), -dt * 0.3, dt * 0.3); }); const d = clamp(1.25 - (X.moodV || 0) / 2, 0.05, 1); X.beam.k = X.dim ? Math.max(0, X.beam.k - dt * 0.5) : d; X.beam.tick(); X.gate.tick(dt); for (const s of X.lit) s.material.opacity = 0.85 * clamp(1.4 - (X.moodV || 0) / 2, 0.12, 1);
    /* 開航：先橫移離開碼頭，再慢慢加速 */
    if (X.go >= 0) { if (X.go > 0 && (X.go -= dt) <= 0) { X.go = 0; sfx('horn', X.ship.position.x, X.ship.position.z, 1.5, true); } if (X.go === 0) { X.sv = Math.min(5.5, X.sv + dt * 0.35); X.off = Math.min(1, (X.off || 0) + dt * 0.12); const c = Math.cos(X.sa), s = Math.sin(X.sa), l = X.off < 1 ? dt * 0.9 : 0; X.ship.position.x += c * X.sv * dt - s * l; X.ship.position.z += s * X.sv * dt + c * l; if (hyp(X.ship.position.x - 720, X.ship.position.z - 566) > 900) X.ship.visible = false; } }
    X.ship.position.y = -0.6 + Math.sin(GS.t * 0.6) * 0.08; }
};
