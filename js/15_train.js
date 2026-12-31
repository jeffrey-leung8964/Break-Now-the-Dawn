/* ==========================================================================
   3b. 訓練場：一個虛構的小型訓練營（不是真實地點），用來熟習操作、武器、建造與載具。
   出生在正中，走十幾步就到任何一區：西＝射擊場（每個兵種都有假人）　北＝近戰場（兩堆人對峙）、投擲場　西北＝投石機
   東北＝火與煙、天橋　東＝工兵　東南＝停車場，四周一圈車道，南面一路有東西可以撞　西南＝水炮
   假人不會還擊；按 N 可以召來會還擊的對手。
   ========================================================================== */
/* 各區：[西, 北, 東, 南, 中文名, 英文名, 路標指着的位置]。場地圖、路標和左下角的地名都用這張表 */
const TZONE = [
  [22, 50, 75, 106, '射擊場', 'FIRING RANGE', 75, 88], [75, 51, 101, 77, '近戰場', 'CLOSE COMBAT', 88, 64], [77, 19, 99, 48, '投擲場', 'THROWING', 88, 46], [22, 20, 75, 46, '投石機', 'CATAPULT', 74, 34],
  [102, 20, 152, 44, '火與煙', 'FIRE AND GAS', 118, 40], [106, 48, 152, 92, '工兵', 'ENGINEERING', 106, 76], [102, 96, 152, 128, '載具', 'VEHICLES', 102, 108], [22, 109, 75, 128, '水炮', 'WATER CANNON', 74, 118]];
(function () {
  const W = 172, H = 148, rect = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
  const bld = (x0, z0, x1, z1, h, k) => ({ h, k, n: -1, b: 0, s: 0, c: '', p: rect(x0, z0, x1, z1) }), area = (...a) => ({ k: 'plaza', n: -1, p: rect(...a) });
  const T0 = 13, X1 = W - 13, Z1 = H - 13, c = 10, S = Math.PI / 2, r = mulberry(20191111);          // S：面向南
  const ring = []; for (let k = 0; k < 24; k++) ring.push(88 + Math.cos(k / 24 * TAU) * 12.6, 64 + Math.sin(k / 24 * TAU) * 12.6);
  const trees = [];
  for (let x = 4; x < W - 3; x += 8.5) trees.push(x + r() * 3, 2 + r() * 4, 0.8 + r() * 0.5, x + r() * 3, H - 2 - r() * 4, 0.8 + r() * 0.5);
  for (let z = 12; z < H - 10; z += 8.5) trees.push(2 + r() * 4, z + r() * 3, 0.8 + r() * 0.5, W - 2 - r() * 4, z + r() * 3, 0.8 + r() * 0.5);
  for (const q of [[86, 125], [92, 126], [147, 46], [103.8, 23], [24, 48], [44, 48.4]]) for (let k = 0; k < 3; k++) trees.push(q[0] + r() * 6 - 3, q[1] + r() * 2 - 1, 0.7 + r() * 0.3);
  const D = (role, x, z, o) => Object.assign({ role, x, z, ang: S }, o || {}), G = { guard: 1 };
  /* 射擊場：三條線（抗爭者、警察、白衣人），每個兵種一個，名牌在腳前；46 米外再各一個，另有三個來回走動 */
  const RANGE = [['infantry', 64, 56, G], ['mage', 64, 63, G], ['archer', 54, 54], ['slinger', 54, 65], ['engineer', 42, 59],
    ['shield', 64, 71.5, G], ['officer', 64, 80], ['gunner', 54, 71], ['inspector', 54, 77], ['raptor', 54, 84], ['sapper', 42, 77],
    ['caner', 64, 91], ['clubber', 64, 100], ['slasher', 54, 95], ['melonman', 42, 96]];
  /* 近戰場：左邊一堆警察和白衣人，右邊一堆抗爭者，中間留一條路讓玩家走進去。[兵種, 離中線多遠, 南北位置, 舉盾] */
  const crowd = (list, sg) => list.map(q => D(q[0], 88 + sg * (q[1] * 0.86 + r() * 0.6), 64 + q[2] * 0.92 + r() * 0.8 - 0.4, Object.assign({ ang: (sg < 0 ? 0 : Math.PI) + r() * 0.7 - 0.35 }, q[3] ? G : {})));
  MAPS.train = {
    id: 'train', hidden: true, W, H, zh: '訓練場', en: 'Training ground', placeZh: '訓練營（虛構場地）', placeEn: 'Training camp (fictional)', date: '', briefZh: '', briefEn: '',
    ground: 'grass', yard: [17, 17, 155, 131], names: ['環場車道'], namesEn: ['Perimeter track'], spots: TZONE, terr: null, platforms: [], stairs: [], rail: [], tram: [], sea: null, trees,
    roads: [{ c: 'U', w: 8, o: 0, l: 2, n: 0, p: [88, T0, X1 - c, T0, X1 - 3, T0 + 3, X1, T0 + c, X1, Z1 - c, X1 - 3, Z1 - 3, X1 - c, Z1, T0 + c, Z1, T0 + 3, Z1 - 3, T0, Z1 - c, T0, T0 + c, T0 + 3, T0 + 3, T0 + c, T0, 88, T0] }],
    areas: [area(76, 78, 100, 110), { k: 'plaza', n: -1, p: ring }, area(22, 50, 77, 106), area(78, 20, 98, 51), area(100, 78, 106, 90), area(100, 100, 102, 114), area(100, 44, 106, 78),
      area(106, 48, 152, 92), area(102, 96, 152, 131.5), area(56, 109, 77, 131.5), { k: 'pitch', n: -1, p: rect(109, 23.5, 143, 40.5) }],
    blds: [bld(17.5, 50, 22, 106, 5, 'conc'), bld(79, 113, 98, 121, 3.6, 'barrack'), bld(145, 92.6, 151.4, 95.6, 8, 'conc')],
    decks: [{ w: 5, r: 0, f: 0, b: 0, n: -1, p: [101, 32, 0, 117.5, 32, 4.6, 134.5, 32, 4.6, 151, 32, 0] }],
    design: { mode: 'train', face: -S, spawn: { prot: [[88, 99, 3]], pol: [[88, 99, 3]] }, hostile: [88, 21], zones: [['gas', 119.5, 32, 'teargas'], ['fire', 132.5, 32, 'molotov']],
      veh: [['taxi', 109, 111, -135], ['minibus', 119.5, 111, -135], ['van', 130, 111, -135], ['armour', 142, 111, -135], ['cannon', 65, 118.5, 180]], props: [{ t: 'train', range: RANGE }],
      dummies: RANGE.map(q => D(q[0], q[1], q[2], Object.assign({ ang: 0 }, q[3]))).concat(
        [D('archer', 28, 59, { ang: 0 }), D('gunner', 28, 78, { ang: 0 }), D('clubber', 28, 97, { ang: 0 }), D('shield', 59, 78, { move: [59, 54, 59, 102, 0.21] }), D('slinger', 48, 78, { move: [48, 102, 48, 54, 0.3] }), D('caner', 35, 78, { move: [35, 54, 35, 102, 0.36] })],
        crowd([['shield', 5, -7, 1], ['caner', 4.6, -3.4], ['inspector', 5.2, 0], ['clubber', 4.7, 3.6], ['slasher', 5.3, 7], ['raptor', 8.4, -5.2], ['officer', 8.6, -1.6], ['sapper', 8.3, 2], ['melonman', 8.7, 5.4], ['gunner', 11.2, 0.4]], -1),
        crowd([['infantry', 5, -7, 1], ['infantry', 4.7, -3.4], ['mage', 5.2, 0, 1], ['infantry', 4.6, 3.6, 1], ['engineer', 5.3, 7], ['archer', 8.5, -5.2], ['slinger', 8.3, -1.6], ['mage', 8.7, 2], ['archer', 8.4, 5.4], ['slinger', 11.2, 0.4]], 1),
        [D('gunner', 86.6, 37.4), D('shield', 89.6, 36.4, G), D('infantry', 86.4, 31.6), D('archer', 89.6, 30.6), D('clubber', 86.8, 23.8), D('melonman', 89.6, 22.8)],          // 投擲場
        [D('gunner', 41, 32, { ang: 0 }), D('raptor', 43, 35, { ang: 0 }), D('shield', 27, 31.6, { ang: 0 }), D('officer', 29, 34.6, { ang: 0 })],          // 投石機的靶
        [D('infantry', 97, 133, { ang: 0 }), D('mage', 98.4, 135.4, { ang: 0 }), D('raptor', 96.6, 137.4, { ang: 0 })],          // 車道
        [D('infantry', 38, 113.6, { ang: 0, guard: 1 }), D('mage', 37, 117, { ang: 0, guard: 1 }), D('slinger', 39, 120.2, { ang: 0 }), D('archer', 36, 123.2, { ang: 0 })]),          // 水炮
      demo: [['brick', 111, 54, S, 'prot'], ['bin', 120, 54, S, 'prot'], ['fire', 129, 54, S, 'prot'], ['mills', 138, 54, S, 'pol'], ['water', 147, 54, S, 'pol'], ['catapult', 71, 33, Math.PI, 'prot'],
        ['mills', 85, 135, 0, 'pol'], ['bin', 71, 135, 0, 'prot'], ['water', 57, 135, 0, 'pol'], ['brick', 43, 135, 0, 'prot'], ['fire', 45, 111, 0, 'prot'], ['fire', 31, 125, 0, 'prot']] }
  };
})();
const TFONT = '"PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif';
/* 訓練場的陳設：告示板、名牌、路標、地上的線和色塊、沙包牆、貨櫃。各區的名稱和範圍看 M.spots；擺完之後呼叫 done()，把所有名牌合成一個網格 */
function trainKit(M) {
  const B = WD.B, root = WD.root, GY = WD.LY.m, en = LANG === 'en', cw = lin(0xf4f2ea), cy = lin(0xe6b82e), co = lin(0xe8731c), conc = lin(0xb9b7b0), dk = lin(0x2a2e33);
  const board = (x, z, title, lines, yaw, k) => frail('wall', () => {          // lines：每行一句；或者是一個函數，自己畫標題以下的部分。k＝放大多少倍
    yaw = yaw || 0; k = k || 1; const nx = Math.sin(yaw), nz = Math.cos(yaw);
    const tex = canvasTex(1024, 576, (g, w, h) => { g.fillStyle = '#12161b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, 16); g.textBaseline = 'top'; g.font = '900 84px ' + TFONT; g.fillText(title, 36, 40, w - 72); if (typeof lines === 'function') return lines(g, w, h);
      const n = lines.length, fs = n > 5 ? 43 : 50, lh = n > 5 ? 63 : 76; g.fillStyle = '#ece9e1'; g.font = '500 ' + fs + 'px ' + TFONT; lines.forEach((t, i) => g.fillText(t, 36, 166 + i * lh, w - 72)); });
    B.plain.box(x, 2.1 * k, z, 5.7 * k, 4.2 * k, 0.5, yaw, conc); setSlabBox(x, z, 5.7 * k, 0.5, yaw, 0, 4.2 * k, 5.7 * k, 1.05);
    for (const s of [1, -1]) { const q = texQuad(tex, 5.3 * k, 2.98 * k, { transparent: false, side: THREE.FrontSide }); q.position.set(x + nx * s * 0.27, 2.55 * k, z + nz * s * 0.27); q.rotation.y = s > 0 ? yaw : yaw + Math.PI; root.add(q); }
  });
  /* 名牌和路標：所有文字畫在同一張貼圖上（每格 512 × 64），所有牌面合成一個網格。牌面比一格短，就只取中間一截（cu），字不會壓扁 */
  const cells = [], P = [], U = [], I = [], cell = (text, col) => { const k = cells.findIndex(q => q[0] === text && q[1] === col); if (k >= 0) return k; cells.push([text, col, 496]); return cells.length - 1; };
  const face = (x, y, z, yaw, w, h, k) => { const c = Math.cos(yaw) * w / 2, s = -Math.sin(yaw) * w / 2, n = P.length / 3, cu = Math.min(1, w / (h * 8)); cells[k][2] = Math.min(cells[k][2], 512 * cu - 14); for (const q of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + c * q[0], y + h / 2 * q[1], z + s * q[0]); U.push(k, q[0] * cu, q[1]); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  /* 一支有牌面的牌：連同它的牌面記成一件（20XX 的坦克撞得倒） */
  const sign = (x, z, fn) => { const v0 = P.length / 3; frail('pole', fn); const f = WD.frail[WD.frail.length - 1]; f.c = [{ tag: true, v0, n: P.length / 3 - v0 }]; f.pt = [x, z]; };
  const YEL = '#f2c230', BLU = '#8cc4ff', WHI = '#ffffff';
  const tag = (x, z, yaw, text, col, w, sub) => sign(x, z, () => { w = w || 1.5; const h = w * 0.2, h2 = sub ? w * 0.125 : 0, y = h / 2 + 0.21, nx = Math.sin(yaw), nz = Math.cos(yaw), f = (yy, hh, s, c) => face(x + nx * 0.05, yy, z + nz * 0.05, yaw, w, hh, cell(s, c)); B.plain.box(x, y + h2 / 2, z, w + 0.08, h + h2 + 0.04, 0.08, yaw, dk); B.plain.box(x, 0.11, z, 0.1, 0.22, 0.08, yaw, dk); f(y + h2, h, text, col); if (sub) f(0.21 + h2 / 2, h2, sub, '#c9ced4'); });          // 腳前的矮名牌；sub＝下面一行小字
  const label = (x, z, yaw, text, col, w) => sign(x, z, () => { w = w || 1.9; const nx = Math.sin(yaw), nz = Math.cos(yaw), y = 2.5; B.plain.box(x, 1.2, z, 0.1, 2.4, 0.1, yaw, conc); B.plain.box(x, y, z, w, 0.5, 0.12, yaw, dk); for (const s of [1, -1]) face(x + nx * s * 0.07, y, z + nz * s * 0.07, s > 0 ? yaw : yaw + Math.PI, w - 0.1, 0.44, cell(text, col)); });          // 分區牌、距離牌：比人高，沒有碰撞——車子和人都不會給它卡住
  const line = (x0, z0, x1, z1, w, c) => { const dx = x1 - x0, dz = z1 - z0, l = hyp(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; B.mark.face([x0 + nx, GY, z0 + nz], [x1 + nx, GY, z1 + nz], [x1 - nx, GY, z1 - nz], [x0 - nx, GY, z0 - nz], c); };
  const circ = (x, z, rad, c) => { for (let k = 0; k < 24; k++) { const a0 = k / 24 * TAU, a1 = (k + 0.7) / 24 * TAU; line(x + Math.cos(a0) * rad, z + Math.sin(a0) * rad, x + Math.cos(a1) * rad, z + Math.sin(a1) * rad, 0.22, c); } };
  const low = (x0, z0, x1, z1, h) => wallRun(B.plain, x0, z0, x1, z1, h, 0.5, conc), E = Math.PI / 2;
  const bags = (x0, z0, x1, z1, h) => frail('bag', () => sandbags(B.plain, x0, z0, x1, z1, h));
  /* 地面的顏色：每一區不同，遠看也分得出（B.mark 貼着地面，不影響碰撞） */
  const pad = (x0, z0, x1, z1, hex) => B.mark.face([x0, GY, z1], [x1, GY, z1], [x1, GY, z0], [x0, GY, z0], lin(hex)), disc = (x, z, r, hex) => { const q = k => [x + Math.cos(-k / 24 * TAU) * r, GY, z + Math.sin(-k / 24 * TAU) * r]; for (let k = 1; k < 23; k += 2) B.mark.face(q(0), q(k), q(k + 1), q(Math.min(24, k + 2)), lin(hex)); };
  /* 地上的大字：[區, 正中 x, z, 望着哪個方向走過去才讀得到（x, z）, 闊, 深] */
  const words = W => { const pos = [], uv = [], ix = [];
    W.forEach((q, i) => { const [k, x, z, fx, fz, w, d] = q, rx = -fz * w / 2, rz = fx * w / 2, ux = fx * d / 2, uz = fz * d / 2; pos.push(x - rx - ux, GY, z - rz - uz, x + rx - ux, GY, z + rz - uz, x + rx + ux, GY, z + rz + uz, x - rx + ux, GY, z - rz + uz); const v0 = 1 - (k + 1) / 8, v1 = 1 - k / 8; uv.push(0, v0, 1, v0, 1, v1, 0, v1); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const tex = canvasTex(512, 1280, (g, w) => { g.clearRect(0, 0, w, 1280); g.fillStyle = '#20262c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 ' + (en ? 104 : 138) + 'px ' + TFONT; M.spots.forEach((q, i) => g.fillText(en ? q[5] : q[4], w / 2, i * 160 + 84, w - 20)); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6 })); m.userData.own = true; m.renderOrder = 2; root.add(m); };
  /* 車位線：跟着每部車停的位置和方向 */
  const lots = () => { for (const q of M.design.veh) { const C = CFG.VEH[q[0]], a = -q[3] * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), hl = C.len / 2 + 0.8, hw = C.wid / 2 + 0.7, at = (l, w) => [q[1] + l * c - w * n, q[2] + l * n + w * c]; for (const [p0, p1] of [[at(-hl, hw), at(hl, hw)], [at(-hl, -hw), at(hl, -hw)], [at(-hl, -hw), at(-hl, hw)]]) line(p0[0], p0[1], p1[0], p1[1], 0.16, cw); } };
  /* 貨櫃（擋得住人、車和子彈）、雪糕筒 */
  const crate = (x, z, yaw, hex) => { const c = Math.cos(yaw), n = -Math.sin(yaw), col = lin(hex), d2 = lin(hex).map(v => v * 0.72), at = (l, w) => [x + l * c - w * n, z + l * n + w * c]; B.plain.box(x, 1.3, z, 6.06, 2.6, 2.36, yaw, col); setSlabBox(x, z, 6.06, 2.44, yaw, 0, 2.6, 6.06, 2.44);
    for (let i = 0; i < 14; i++) for (const w of [-1.2, 1.2]) { const p = at(-2.73 + i * 0.42, w); B.plain.box(p[0], 1.3, p[1], 0.2, 2.3, 0.07, yaw, d2); } for (const e of [-1, 1]) { for (const w of [-0.75, -0.3, 0.3, 0.75]) { const p = at(e * 3.06, w); B.plain.box(p[0], 1.3, p[1], 0.05, 2.3, 0.05, yaw, lin(0xb8bcc0)); } const p = at(e * 3.05, 0); B.plain.box(p[0], 1.3, p[1], 0.05, 2.4, 0.05, yaw, d2); } };
  const cone = (x, z) => { B.plain.box(x, 0.13, z, 0.42, 0.05, 0.42, 0.3, co); B.plain.cyl(x, 0.15, z, 0.16, 0.6, 8, co, co, 0.035); B.plain.cyl(x, 0.38, z, 0.112, 0.14, 8, cw, cw, 0.083); };
  /* 場地圖和路標 */
  const plan = (px, pz, yaw, big) => board(px, pz, en ? 'SITE PLAN' : '場地圖', g => { const Y = M.yard, me = M.design.spawn.prot[0], kx = 894 / (Y[2] - Y[0]), k = 385 / (Y[3] - Y[1]), X = x => 65 + (x - Y[0]) * kx, Z = z => 150 + (z - Y[1]) * k;          /* 示意圖：東西方向拉闊，字才寫得大 */ g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = '#5b636b'; g.lineWidth = 8; g.strokeRect(X(Y[0]), Z(Y[1]), 894, 385); for (const q of M.spots) { g.fillStyle = '#29313a'; g.fillRect(X(q[0]), Z(q[1]), (q[2] - q[0]) * kx, (q[3] - q[1]) * k); g.strokeStyle = '#f2c230'; g.lineWidth = 2; g.strokeRect(X(q[0]), Z(q[1]), (q[2] - q[0]) * kx, (q[3] - q[1]) * k);
      g.fillStyle = '#ece9e1'; const t = en ? q[5] : q[4], n = (q[2] - q[0]) * kx - 10, x = X((q[0] + q[2]) / 2), z = me[0] > q[0] && me[0] < q[2] && me[1] > q[1] && me[1] < q[3] ? Z(q[1]) + 28 : Z((q[1] + q[3]) / 2) + 2, a = t.split(' ');          // 出生點就在這一區：區名寫高一點，讓出「你在這裡」的位置
      g.font = '700 ' + (en ? 27 : 40) + 'px ' + TFONT; if (a.length === 2 && (q[3] - q[1]) * k > 58) a.forEach((s, i) => g.fillText(s, x, z + (i - 0.5) * 29, n)); else g.fillText(t, x, z, n); }
    g.fillStyle = '#ff6a5a'; g.beginPath(); g.arc(X(me[0]), Z(me[1]), 8, 0, TAU); g.fill(); g.font = '700 ' + (en ? 24 : 32) + 'px ' + TFONT; g.fillText(L('你在這裡', 'You are here'), X(me[0]), Z(me[1]) + 28); g.textAlign = 'left'; }, yaw, big);
  /* 路標：每一區一塊箭嘴牌（自己站在裡面的那一區不寫），全部高過人頭；沒有碰撞。k＝放大多少倍 */
  const post = (x, z, k) => sign(x, z, () => { k = k || 1; const Q = M.spots.filter(q => !(x > q[0] && x < q[2] && z > q[1] && z < q[3])); let y = 2.04 + (Q.length - 1) * 0.32 * k; B.plain.cyl(x, 0, z, 0.09 * k, y + 0.22 * k, 8, conc);
    for (const q of Q) { const a = Math.atan2(q[7] - z, q[6] - x), yaw = -a, c = Math.cos(a), s = Math.sin(a), px = x + c * 1.3 * k, pz = z + s * 1.3 * k, t = en ? q[5] : q[4]; B.plain.box(px, y, pz, 2.4 * k, 0.27 * k, 0.07, yaw, dk); face(px + Math.sin(yaw) * 0.045, y, pz + Math.cos(yaw) * 0.045, yaw, 2.3 * k, 0.25 * k, cell(t + '　→', YEL)); face(px - Math.sin(yaw) * 0.045, y, pz - Math.cos(yaw) * 0.045, yaw + Math.PI, 2.3 * k, 0.25 * k, cell('←　' + t, YEL)); y -= 0.32 * k; } });
  const done = () => {
    const rows = Math.ceil(cells.length / 2), tex = canvasTex(1024, rows * 64, (g, w, h) => { g.fillStyle = '#12161b'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 44px ' + TFONT; cells.forEach((q, i) => { g.fillStyle = q[1]; g.fillText(q[0], (i % 2) * 512 + 256, (i >> 1) * 64 + 34, q[2]); }); });
    const uv = []; for (let i = 0; i < U.length; i += 3) { const k = U[i]; uv.push(((k % 2) + 0.5 + U[i + 1] * 0.5) / 2, 1 - ((k >> 1) + 0.5 - U[i + 2] * 0.5) / rows); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex })); m.userData.own = true; root.add(m); WD.tags = { position: g.attributes.position, normal: new THREE.BufferAttribute(new Float32Array(P.length), 3) };
  };
  return { en, cw, cy, co, dk, E, YEL, BLU, WHI, board, tag, label, line, circ, low, bags, pad, disc, words, lots, crate, cone, plan, post, done };
}
function trainProps(M) {
  const { en, cw, cy, co, dk, E, YEL, BLU, WHI, board, tag, label, line, circ, low, bags, pad, disc, words, lots, crate, cone, plan, post, done } = trainKit(M);
  words([[0, 78.6, 92, -1, 0, 5.2, 4], [1, 88, 79.4, 0, -1, 4.8, 3.2], [2, 88, 49, 0, -1, 5.4, 2.8], [3, 78.6, 34, -1, 0, 5.2, 3.6], [4, 105.4, 38.6, 1, 0, 3.4, 5.6], [5, 103.2, 84, 1, 0, 5.2, 4], [6, 98.8, 106.6, 1, 0, 4.6, 4], [7, 78.6, 117.6, -1, 0, 0.1, 0.1]]);
  pad(22.4, 50.3, 74.4, 105.7, 0xb3a587); pad(78, 20, 98, 51, 0xb3a587); disc(88, 64, 12, 0xa5664f); pad(106, 48, 152, 92, 0xa6a8a4); pad(102, 96, 152, 128, 0x5a5d63); pad(56, 109, 77, 128, 0x5a5d63); lots();
  crate(82.4, 110.4, 0, 0x2f6d8c); crate(94.6, 110.4, 0, 0xb4532f); crate(134, 94, 0, 0x3f7a4a); crate(127.6, 94, 0, 0xc49a2c);
  for (const x of [106, 91, 78, 64, 50]) for (const z of [131.6, 138.4]) cone(x, z);
  /* 出生區：按鍵、場地圖、路標 */
  board(79.4, 84.4, en ? 'TRAINING GROUND' : '訓練場', en ? ['Hold K: change class. All fifteen are here.', 'N: opponents who fight back. Again: a different lot.', '1 / 2 or mouse wheel: switch weapon.  T: medkit.', 'C: crouch (again to stand).', 'Tab: controls.  M: map.  Esc: pause.', 'Nothing here is scored.'] : ['按住 K：換兵種，十五個兵種任選', 'N：召來會還擊的對手，再按換一批', '1／2 或滾輪：切換武器　T：急救包', 'C：蹲下（再按一次站起來）', 'Tab：按鍵表　M：地圖　Esc：暫停', '這裡不計分'], 0.5);
  plan(96.6, 84.4, -0.5); post(88, 91);
  /* 射擊場 */
  low(22, 50, 74, 50, 2.4); low(22, 106.2, 74, 106.2, 2.4); for (let z = 53; z < 100; z += 12) bags(74.6, z, 74.6, z + 8, 1.0);
  line(75.8, 52, 75.8, 104, 0.3, cy); for (const q of [[10, 64], [20, 54], [32, 42], [46, 28]]) { line(q[1], 51, q[1], 105.4, 0.16, cw); label(q[1], 51.4, 0.6, q[0] + ' m', YEL); }
  for (const q of [[52.6, ['抗爭者', 'PROTESTERS'], YEL], [69, ['警察', 'POLICE'], BLU], [88, ['白衣人', 'WHITE SHIRTS'], WHI]]) { label(70.8, q[0], E, L(q[1][0], q[1][1]), q[2], 2.6); if (q[0] > 60) line(72.6, q[0] - 1.2, 24, q[0] - 1.2, 0.12, cw); }
  for (const p of M.design.props) if (p.range) for (const q of p.range) tag(q[1] + 0.95, q[2], E, roleName(q[0]), ROLE[q[0]].gang ? WHI : ROLE[q[0]].side === 'pol' ? BLU : YEL, (en ? 1.5 : 1.9) + (64 - q[1]) * 0.04, L(ROLE[q[0]].job, ''));          // 越遠的名牌越大；中文的花名下面寫明崗位
  board(79.4, 101.6, en ? 'FIRING RANGE' : '射擊場', en ? ['Left click: fire.  Right click: aim.  R: reload.', 'Bow: release only at full draw.', 'Arrows and rounds drop: aim higher at range.', 'Head hits hurt most, arms and legs least.', 'Pepper balls: shields stop them, helmets and vests do not.', 'White shirts wear no gear but have about twice the health.'] : ['左鍵射擊　右鍵瞄準　R 裝填', '弓要拉滿才放箭', '箭和子彈會下墜：目標越遠，瞄得越高', '打中頭傷得最重，打中手腳最輕', '盾和傘擋得住胡椒球，頭盔和防彈衣擋不了', '白衣人沒有裝備，但生命大約是兩倍'], E);
  /* 近戰 */
  circ(88, 64, 12.2, cw); label(83, 73.6, 0, L('警察、白衣人', 'POLICE, WHITE SHIRTS'), BLU, 3.6); label(93, 73.6, 0, L('抗爭者', 'PROTESTERS'), YEL, 3.6);
  board(99.2, 75.6, en ? 'CLOSE COMBAT' : '近戰', en ? ['Every swing costs stamina.', 'Right click: raise your shield or umbrella.', 'Two protesters on one officer: 50% more damage.', 'A cane slows whoever it hits.', 'A machete wears shields and umbrellas out twice as fast.', 'Pepper spray: only a raised shield or umbrella stops it.'] : ['每揮一下都消耗體力', '右鍵舉盾或開傘：擋得多，走得慢', '兩名抗爭者圍攻一名警察：傷害增加一半', '被藤條打中的人會走慢一陣', '開山刀砍在盾和傘上，損耗加倍', '胡椒噴霧：舉起盾或傘才擋得住'], -0.7);
  /* 投擲 */
  bags(80, 45, 96, 45, 1.2); line(78, 47.2, 98, 47.2, 0.3, cy);
  for (const q of [[10, 37], [16, 31], [24, 23.4]]) { circ(88, q[1], 2.7, co); label(94.4, q[1], 0, q[0] + ' m', YEL); }
  board(99.6, 46.6, en ? 'THROWING' : '投擲', en ? ['Hold G (or left click): the ring on the ground is where it lands.', 'Release to throw. Each throw costs a little stamina.', 'Molotov cocktails burn on landing, then block the road.', 'Watermelons burst; step on a rind and you go flat.', 'Fireworks fly straight and burst where they hit.', 'Tear gas flies in an arc too: watch the ring.'] : ['按住 G 或左鍵：地上的圓圈是落點', '放手擲出；每擲一次消耗少許體力', '汽油彈落地即傷人，火會封路', '西瓜落地爆開；踩中瓜皮就滑倒，不分敵我', '煙花直射，打中甚麼就在那裡爆開', '催淚彈也是拋物線：同樣看落點圈'], -0.8);
  /* 投石機 */
  for (const q of [[30, 42], [43, 28]]) { circ(q[1], 33.4, 4.4, co); label(q[1], 26.6, 0.5, q[0] + ' m', YEL); } line(66.4, 25, 66.4, 41, 0.3, cy);
  board(74.6, 27, en ? 'CATAPULT' : '投石機', en ? ['Stand at the winch behind it and press F.', 'Mouse left and right: direction. Up and down: distance.', 'Left click: launch a string of firecrackers.', 'The bands take a few seconds to draw again.', 'F or a movement key: step away.'] : ['走到後面的絞盤旁邊，按 F 操作', '滑鼠左右：方向　上下：遠近', '左鍵：射出一串爆竹', '之後要等橡筋重新拉好', 'F 或行走鍵：離開'], 0.3);
  /* 火與煙（在天橋底）：四邊黃黑相間 */
  for (const q of [[108.6, 23.1, 143.4, 23.1], [143.4, 23.1, 143.4, 40.9], [143.4, 40.9, 108.6, 40.9], [108.6, 40.9, 108.6, 23.1]]) { const l = hyp(q[2] - q[0], q[3] - q[1]), n = Math.round(l / 1.3), dx = (q[2] - q[0]) / n, dz = (q[3] - q[1]) / n; for (let k = 0; k < n; k++) line(q[0] + dx * k, q[1] + dz * k, q[0] + dx * (k + 1), q[1] + dz * (k + 1), 0.42, k & 1 ? dk : cy); }
  board(110.4, 45.2, en ? 'FIRE AND GAS' : '火與煙', en ? ['Fire: nothing stops it.', 'Tear gas: only a gas mask stops it.', 'Where the two meet, both vanish.', 'Up on the bridge, neither reaches you.', 'Engineers: B covers a nearby canister.'] : ['火：沒有東西擋得住', '催淚煙：只有防毒面具擋得住', '火與煙相遇，一同消散', '站在天橋上，兩者都傷不到你', '工兵走近按 B：用雪糕筒蓋住催淚彈'], -0.55);
  /* 工兵 */
  for (const q of [[113.5, 61, 151, 61], [151, 61, 151, 91], [151, 91, 113.5, 91], [113.5, 91, 113.5, 61]]) line(q[0], q[1], q[2], q[3], 0.25, cy);
  for (const q of M.design.demo) if (q[2] === 54) tag(q[1], q[2] + 2.6, 0, nm(BNAME, q[0]), q[4] === 'pol' ? BLU : YEL, 1.9);
  board(109.8, 78.8, en ? 'ENGINEERING' : '工兵', en ? ['Press 3 for the hammer (police: 2).', 'Hold right click: choose what to build.', 'Aim at the ground, hold left click: build.', 'Hold X on a structure: dismantle it.', 'Rally point: the whole team redeploys there.', 'One hit destroys it. Two per side.'] : ['按 3 拿錘子（警察工兵按 2）', '按住右鍵：選擇建造物', '對着地面按住左鍵：建造', '對着建造物按住 X：拆除', '出生點：全隊可以在這裡重新部署', '一擊即毀，每隊最多兩個'], -0.62);
  /* 載具 */
  board(103.4, 97.8, en ? 'VEHICLES' : '載具', en ? ['F: get in / out.  V: camera.', 'You can drive anything, whichever side it belongs to.', 'The faster you go, the harder you hit.', 'Go fast enough and any barricade breaks. So does your bumper.', 'At full speed the armoured vehicle needs only one hit.', 'Head west along the track: plenty to run into.'] : ['F：上下車　V：切換視角', '任何一部車都可以開，不分陣營', '車速越高，撞擊傷害越大', '夠快就撞得爛路障，不過車身也會受損', '裝甲車全速撞過去就爛；鐵馬慢慢撞都爛', '沿車道向西開：一路有東西可以撞'], -1.06);
  /* 水炮 */
  circ(38, 118.6, 7.6, co); board(68.6, 109.8, en ? 'WATER CANNON' : '水炮', en ? ['Get in. Look where you want it, hold left click.', 'The turret turns slowly, and the water takes time to arrive.', 'It shoves people back and slows them down.', 'It puts out fire.', 'Run the tank dry and it has to refill to a quarter first.'] : ['上車，望着想噴的地方，按住左鍵', '炮塔轉得慢，水飛過去也要時間', '水柱把人沖開，令人走不快', '水可以滅火', '水箱噴光了，要先補回四分之一'], 1.45);
  done();
}
function trainSetup() {
  const D = GS.D; for (const q of D.zones) { const z = addZone(q[0], q[1], 0, q[2], null, CFG.W[q[3]]); if (z) z.keep = true; }
  GS.train = { t: 0, miss: D.demo.map(() => 0), huntT: 0, set: 0 }; GS.F.hunt = null;
  for (const q of D.demo) trainDemo(q); if (DLC.on) xTrainStart();
}
/* 示範用的建造物。燃燒的雜物一直燒，直到被水或者催淚煙撲熄 */
function trainDemo(q) { const b = addBarr(q[0], q[1], q[2], q[3], null, q[4]); b.life = 0; }
/* 示範用的路障被拆掉／撞毀後，過一會自動補回（投石機全場只有一台：工兵自己建了一台，就不補） */
function trainTick(dt) {
  const T = GS.train, D = GS.D; if (!T) return; T.t += dt; T.huntT -= dt;
  if (T.redo) { T.redo = false; if (GS.hostile && GS.units.some(q => q.tmp && q.side === PL.side)) trainHostile(1); }
  if (GS.hostile && T.huntT <= 0) { T.huntT = 1.2; GS.F.hunt = buildFlow([{ x: PL.x, z: PL.z, y: PL.y }]); }
  if (PL.alive && PL.med < CFG.MED.n && PL.heal <= 0) { T.medT = (T.medT || 0) + dt; if (T.medT >= 6) { T.medT = 0; PL.med = CFG.MED.n; logMsg(L('急救包已補充', 'Medkit restocked'), 'good'); } } else T.medT = 0;      // 訓練場：急救包用完後 6 秒補回，方便練習
  if (T.t < 1) return; T.t = 0;
  D.demo.forEach((q, i) => { if (GS.barrs.some(b => b.type === q[0] && (q[0] === 'catapult' || hyp(b.x - q[1], b.z - q[2]) < 1.5))) { T.miss[i] = 0; return; }
    if (++T.miss[i] > 14 && hyp(PL.x - q[1], PL.z - q[2]) > 9 && !GS.vehs.some(v => hyp(v.x - q[1], v.z - q[2]) < 7)) { trainDemo(q); T.miss[i] = 0; } });
}
/* 會還擊的對手，每批四個（n＝名稱、r＝兵種）。玩家是抗爭者：第一批警察、第二批白衣人；玩家是警察或白衣人：一批抗爭者 */
const trainSets = () => DLC.on ? xTrainSets() : PL.side === 'prot' ? [{ n: ['警察', 'Police'], r: ['shield', 'gunner', 'officer', 'raptor'] }, { n: ['白衣人', 'White shirts'], r: ['caner', 'clubber', 'slasher', 'melonman'] }] : [{ n: ['抗爭者', 'Protesters'], r: ['infantry', 'archer', 'slinger', 'mage'] }];
/* 換成第 k 批對手；0＝全部離場 */
function trainHostile(k) {
  for (let i = GS.units.length - 1; i >= 0; i--) if (GS.units[i].tmp) { GS.units[i].alive = false; GS.units.splice(i, 1); }
  const S = k ? trainSets()[k - 1] : null; GS.train.set = k; GS.hostile = k > 0; if (DLC.on) xTrainBoss(k && S.boss); if (!k) { GS.F.hunt = null; return; }
  S.r.forEach((rl, i) => { const u = mkUnit(ROLE[rl].side, rl), N = BOT_NAMES[ROLE[rl].gang ? 'gang' : u.side]; u.tmp = true; u.ai = mkAi(); u.n = i + 1; u.name = N[(Math.random() * N.length) | 0]; spawnUnit(u); });
  GS.train.huntT = 0;
}
/* 按 N：下一批，全部看過就離場 */
function trainNext() {
  const Q = trainSets(), n = Q.length, k = (GS.train.set + 1) % (n + 1), N = k ? Q[k - 1].n : null; trainHostile(k);
  logMsg(!k ? L('對手已離場', 'Opponents have left') : L((k > 1 ? '換了一批：' : '') + N[0] + '已進場，會還擊。再按 N ' + (k < n ? '換一批' : '讓他們離開'), N[1] + ' have arrived, and they fight back. Press N again ' + (k < n ? 'for a different lot' : 'to send them away')), k ? 'warn' : 'good');
}
