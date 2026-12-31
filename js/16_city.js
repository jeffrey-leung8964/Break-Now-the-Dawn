/* ============================ 街區 ============================
   整張由街道圖產生的地圖（M.fur）用的街景：巴士站、港鐵站出口、電車站、輕鐵月台、排檔、貨車、方向牌，還有各區的地標。
   位置全部寫在地圖數據裡，這裡只負責畫和登記碰撞。物件的長邊沿 (cos yaw, -sin yaw)；站牌、月台一類的，+b 一邊向着離開馬路的方向。 */
const CITYFONT = '"PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif';
/* 牌：一張圖用一幅貼圖放齊所有字牌。底色、字色、左邊的色帶、要不要邊框 */
const PLATE = {
  gov: ['#22303f', '#f1efe6', '', 1], mall: ['#ebe7dd', '#2b2f33', '', 0], stn: ['#262b30', '#ffffff', '#b8493c', 0], road: ['#1f5a9c', '#ffffff', '', 1], tram: ['#1f5c3a', '#f3ecd2', '', 1],
  lrt: ['#34586a', '#ffffff', '#e0a23a', 0], cake: ['#a92a22', '#ffe08a', '', 1], shut: ['#5b6064', '#d9dcdd', '', 0], show: ['#7d1f1a', '#ffd676', '', 1], ink: ['#f4f1e8', '#33302b', '', 0]
};
let CITY = null;            // 正在興建的地圖用的字牌紙
function cityBegin() { CITY = { L: [], y: 0 }; }
/* 一塊牌：中心 (x, y, z)，向外的法線 (nx, nz)，闊 w、高 h。英文字放在中文下面，太長就縮窄 */
function cityPlate(st, zh, en, x, y, z, nx, nz, w, h, arrow) { if (CITY) CITY.L.push({ st, zh, en: en || '', x, y, z, nx, nz, w, h, arrow }); }
function cityPlatesBuild(root) {
  const L = CITY.L; CITY = null; if (!L.length) return; const TW = 1024, PH = 64, key = new Map();
  for (const q of L) { const w = clamp(Math.round(PH * q.w / q.h), 48, TW), k = q.st + '|' + q.zh + '|' + q.en + '|' + w + '|' + (q.arrow || ''); if (!key.has(k)) { key.set(k, { q, w }); } q.k = k; }
  const list = [...key.values()].sort((a, b) => b.w - a.w); let x = 0, y = 0; for (const e of list) { if (x + e.w > TW) { x = 0; y += PH; } e.x = x; e.y = y; x += e.w; } let TH = 64; while (TH < y + PH) TH *= 2;
  const tex = canvasTex(TW, TH, g => { g.fillStyle = '#202428'; g.fillRect(0, 0, TW, TH); g.textBaseline = 'middle';
    for (const e of list) { const S = PLATE[e.q.st], w = e.w; g.save(); g.beginPath(); g.rect(e.x, e.y, w, PH); g.clip(); g.translate(e.x, e.y); g.fillStyle = S[0]; g.fillRect(0, 0, w, PH);
      if (S[3]) { g.strokeStyle = S[1]; g.globalAlpha = 0.75; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, PH - 6); g.globalAlpha = 1; } let x0 = 6; if (S[2]) { g.fillStyle = S[2]; g.fillRect(0, 0, 9, PH); x0 = 14; }
      g.fillStyle = S[1]; let x1 = w - 6; const ar = e.q.arrow; if (ar) { const cx = ar === 'left' ? x0 + 22 : x1 - 22; if (ar === 'left') x0 += 46; else x1 -= 46; g.save(); g.translate(cx, PH / 2); g.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[ar]); g.beginPath(); g.moveTo(0, -20); g.lineTo(15, -3); g.lineTo(5, -3); g.lineTo(5, 20); g.lineTo(-5, 20); g.lineTo(-5, -3); g.lineTo(-15, -3); g.fill(); g.restore(); }
      const mid = (x0 + x1) / 2, room = x1 - x0; g.textAlign = 'center';
      const put = (t, yy, fs, wt) => { g.font = wt + ' ' + fs + 'px ' + CITYFONT; const m = g.measureText(t).width; g.save(); g.translate(mid, yy); if (m > room) g.scale(room / m, 1); g.fillText(t, 0, 0); g.restore(); };
      if (e.q.zh && e.q.en) { put(e.q.zh, PH * 0.38, 34, 700); put(e.q.en, PH * 0.79, 15, 600); } else put(e.q.zh || e.q.en, PH * 0.53, 40, 700); g.restore(); } });
  const b = new Batch(), W1 = [1, 1, 1];
  for (const q of L) { q.v0 = b.v; const e = key.get(q.k), ux = q.nz, uz = -q.nx, hw = q.w / 2, hh = q.h / 2, u0 = (e.x + 0.5) / TW, u1 = (e.x + e.w - 0.5) / TW, v1 = 1 - (e.y + 0.5) / TH, v0 = 1 - (e.y + PH - 0.5) / TH, P = (a, c) => [q.x + ux * a, q.y + c, q.z + uz * a];
    b.face(P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), W1, [u0, v0, u1, v0, u1, v1, u0, v1]); }
  const m = b.mesh(new THREE.MeshBasicMaterial({ map: tex })); m.userData.own = true; root.add(m); WD.plates = m.geometry.attributes;
}
/* 電車：雙層、窄身，停在路軌上。ang 沿路軌的方向 */
const tramCar = (px, pz, ang) => frail('truck', () => tramBody(px, pz, ang));
function tramBody(px, pz, ang) {
  const B = WD.B, y = WD.yT(px, pz), yaw = -ang, c = Math.cos(ang), sn = Math.sin(ang), G = lin(0x1f5c3a), CR = lin(0xe9e2c8), GL = lin(0x26323a), at = (f, o) => [px + c * f - sn * o, pz + sn * f + c * o];
  B.plain.box(px, y + 0.55, pz, 9.0, 0.5, 1.9, yaw, lin(0x2a2c2e)); B.plain.box(px, y + 1.35, pz, 9.4, 1.1, 2.0, yaw, G); B.plain.box(px, y + 2.3, pz, 9.3, 0.8, 1.94, yaw, GL);
  B.plain.box(px, y + 2.95, pz, 9.4, 0.5, 2.0, yaw, CR); B.plain.box(px, y + 3.55, pz, 9.3, 0.7, 1.94, yaw, GL); B.plain.box(px, y + 4.15, pz, 9.4, 0.5, 2.0, yaw, G, lin(0xd9d6cc));
  for (const f of [-4.72, 4.72]) { const q = at(f, 0); B.plain.box(q[0], y + 2.4, q[1], 0.1, 3.0, 1.7, yaw, G); }
  for (const f of [-3.1, -1.0, 1.0, 3.1]) for (const o of [-1.0, 1.0]) { const q = at(f, o); B.plain.box(q[0], y + 2.95, q[1], 0.12, 1.9, 0.06, yaw, G); }
  const a0 = at(1.2, 0), a1 = at(-3.4, 0); B.plain.beam([a0[0], y + 4.4, a0[1]], [a1[0], y + 6.2, a1[1]], 0.07, 0.07, lin(0x3a3d40));
  setSlabBox(px, pz, 9.4, 2.1, yaw, y, y + 4.4);
}
/* 輕鐵列車：單卡，兩頭有駕駛室，車頂有集電弓 */
function lrtCar(px, pz, yaw) {
  const P = WD.B.plain, c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [px + c * a + s * b, pz - s * a + c * b], WH = lin(0xe6e6e0), LO = lin(0x3f7f86), GL = lin(0x222c33), DK = lin(0x2c3033), OR = lin(0xd9862f), L = 19.6, slab = (a, y, len, h, d, col, top) => { const q = at(a, 0); P.box(q[0], y, q[1], len, h, d, yaw, col, top); };
  slab(0, 0.42, L - 1.4, 0.5, 2.3, DK); slab(0, 1.05, L, 0.8, 2.6, LO); slab(0, 1.52, L, 0.14, 2.62, OR); slab(0, 2.1, L - 0.3, 1.05, 2.56, GL); slab(0, 2.95, L, 0.66, 2.6, WH, lin(0xb9bbb8)); slab(-1, 3.45, 7, 0.36, 1.7, lin(0xa9acab));
  for (const a of [-8.2, -4.6, -1.0, 2.6, 6.2]) for (const b of [-1.29, 1.29]) { const q = at(a, b); P.box(q[0], 2.0, q[1], 0.9, 1.3, 0.05, yaw, WH); } for (const a of [-6.4, 0.8, 7.4]) for (const b of [-1.31, 1.31]) { const q = at(a, b); P.box(q[0], 1.6, q[1], 1.5, 2.3, 0.05, yaw, lin(0x5e6b70)); }
  for (const e of [-1, 1]) { const q = at(e * (L / 2 + 0.03), 0); P.box(q[0], 2.1, q[1], 0.06, 1.3, 2.2, yaw, GL); for (const b of [-0.8, 0.8]) { const h = at(e * (L / 2 + 0.05), b); WD.B.glow.box(h[0], 1.1, h[1], 0.05, 0.2, 0.34, yaw, lin(e > 0 ? 0xfff0c8 : 0xc23a2c)); } }
  const p0 = at(3.4, 0), p1 = at(4.6, 0), p2 = at(3.6, 0); P.beam([p0[0], 3.3, p0[1]], [p1[0], 4.5, p1[1]], 0.08, 0.06, DK); P.beam([p1[0], 4.5, p1[1]], [p2[0], 5.5, p2[1]], 0.08, 0.06, DK); P.box(p2[0], 5.52, p2[1], 0.12, 0.06, 1.6, yaw, DK);
  setSlabBox(px, pz, L, 2.6, yaw, 0, 3.6);
}
/* 一列欄杆的碰撞：人過不去，投射物穿得過；導航當它整格擋住。回傳登記了的外形 */
function railBlock(x, z, len, yaw, h) {
  const c = Math.cos(yaw), s = Math.sin(yaw); addRail(boxPts(x, z, len, THIN, yaw), h, true); const q0 = WD.sh.ops[WD.sh.ops.length - 1];
  for (const o of [-0.3, 0, 0.3]) for (let t = -len / 2; t <= len / 2; t += 0.1) { const bx = x + c * t + s * o, bz = z - s * t + c * o; if (!inWorld(bx, bz)) continue; const q = cellOf(bx, bz); WD.sh.flag[q] |= 1; if (!WD.block[q]) WD.block[q] = 2; } return q0;
}
const cityRail = (x, z, len, yaw) => frail('rail', () => cityRail1(x, z, len, yaw));
function cityRail1(x, z, len, yaw) {
  const P = WD.B.plain, c = Math.cos(yaw), s = Math.sin(yaw), col = lin(0x7f8a86); for (const h of [1.05, 0.58]) P.box(x, h, z, len, 0.06, 0.06, yaw, col); for (let k = 0, n = Math.max(2, Math.round(len / 2.4)); k <= n; k++) { const a = (k / n - 0.5) * (len - 0.06); P.box(x + c * a, 0.53, z - s * a, 0.06, 1.06, 0.06, yaw, col); }
  railBlock(x, z, len, yaw, 1.06);
}
const cityNoCar = (x, z, sx, sz, yaw) => fillPoly(boxPts(x, z, sx, sz, yaw), (ix, iz) => { WD.nov[iz * WD.GW + ix] = 2; });
/* 各種設施四周多少米以內不立街燈、不裝路邊欄杆 */
const CITY_KEEP = { bs: 4.6, bp: 1.6, ex: 5.5, ts: 8.5, lp: 12, lv: 11, tv: 6, st: 2.2, tk: 5, sl: 3, ds: 2.4, co: 1.6 };
/* 街道設施。在街燈、欄杆、樹之前做：它們會避開已經登記了碰撞的位置 */
function cityFurniture(M, poles) {
  const P = WD.B.plain, nm = i => [M.names[i], M.namesEn[i]], C = h => lin(h), stl = C(0x8d9396), dk = C(0x33393d), con = C(0xb9b6ac);
  const one = f => {
    const k = f[0], x = f[1], z = f[2], yaw = f[3], c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + c * a + s * b, z - s * a + c * b], hv = hash2(Math.round(x * 3), Math.round(z * 3));
    const bx = (a, y, b, sx, sy, sz, col, top) => { const q = at(a, b); P.box(q[0], y, q[1], sx, sy, sz, yaw, col, top); }, plate = (st, zh, en, a, y, b, sd, w, h, ar) => { const q = at(a, b); cityPlate(st, zh, en, q[0], y, q[1], s * sd, c * sd, w, h, ar); }, post = (a, b, r, h) => { const q = at(a, b); poles.push([q[0], 0, q[1], r, h, 0, -1, 0, 1]); };
    if (k === 'bs') {                                    // 有蓋巴士站：頂篷、柱、長椅，一頭有一塊廣告板（擋得住人和子彈）
      const L = f[4]; bx(0, 2.56, 0, L, 0.12, 1.6, C(0xd9d7cf), C(0xc4c2ba)); bx(0, 2.44, -0.74, L, 0.2, 0.06, C([0x2f6b4f, 0x8a2f2a, 0x2d5d86][(hv * 3) | 0]));
      for (const a of [-L / 2 + 0.2, L / 2 - 0.2]) { bx(a, 1.25, 0.6, 0.1, 2.5, 0.1, stl); post(a, 0.6, 0.07, 2.5); } bx(-0.4, 0.44, 0.35, 2.4, 0.08, 0.4, C(0x9a6a43)); for (const a of [-1.3, 0.5]) bx(a, 0.2, 0.35, 0.08, 0.4, 0.34, dk);
      const q = at(L / 2 - 0.12, 0); P.box(q[0], 1.25, q[1], 0.18, 1.9, 1.24, yaw, dk); setSlabBox(q[0], q[1], THIN, 1.24, yaw, 0, 2.2, 1.05, 1.3); for (const e of [-1, 1]) bx(L / 2 - 0.12 + e * 0.1, 1.32, 0, 0.02, 1.55, 1.04, C([0xd8c8a4, 0xa9c4cf, 0xcfb1a9, 0xb9cba6][(hv * 4) | 0]));
      bx(-L / 2 + 0.2, 2.9, -0.3, 0.06, 0.7, 0.5, C(0xb03a30)); }
    else if (k === 'bp') { bx(0, 1.45, 0, 0.08, 2.9, 0.08, stl); bx(0, 2.5, 0, 0.5, 0.7, 0.05, C(0xb03a30)); bx(0, 1.6, 0, 0.42, 0.7, 0.05, C(0xe9e6dc)); post(0, 0, 0.08, 2.9); }
    else if (k === 'ex') {                               // 港鐵站出口：小亭，捲閘拉下了
      const n = nm(f[4]), g = C(0x5f747d), wl = C(0xc9c5b9); bx(0, 0.55, 0, 6.3, 1.1, 3.3, wl); bx(0, 1.75, 0, 6.1, 1.35, 3.1, g); for (const a of [-3.05, -1, 1, 3.05]) for (const b of [-1.58, 1.58]) bx(a, 1.8, b, 0.1, 1.4, 0.1, stl); bx(0, 2.6, 0, 6.9, 0.3, 3.9, C(0xe3e0d6), C(0xb7b5ad));
      bx(-3.18, 1.25, 0, 0.06, 2.4, 2.7, C(0x6b7176)); for (let h = 0.3; h < 2.4; h += 0.26) bx(-3.22, h, 0, 0.03, 0.05, 2.7, C(0x545a5f)); plate('stn', n[0], n[1], 0, 2.6, 1.97, 1, 4.6, 0.62); plate('stn', n[0], n[1], 0, 2.6, -1.97, -1, 4.6, 0.62); setSlabBox(x, z, 6.3, 3.3, yaw, 0, 2.75); }
    else if (k === 'ew') { const n = nm(f[4]); bx(0, 1.3, 0, 3.0, 2.6, 0.1, C(0x6b7176)); for (let h = 0.3; h < 2.6; h += 0.26) bx(0, h, 0.07, 2.9, 0.05, 0.03, C(0x545a5f)); plate('stn', n[0], n[1], 0, 2.98, 0.14, 1, 3.4, 0.62); }
    else if (k === 'ts') {                               // 電車站的安全島：窄月台、上蓋、向馬路一邊的欄杆
      const L = f[4], t = f[5]; bx(0, 0.08, 0, L, 0.16, 1.3, con, C(0xc9c6bc)); bx(0, 0.165, t * 0.5, L, 0.012, 0.14, C(0xe0b52c)); cityNoCar(x, z, L + 1, 2.2, yaw); for (const a of [-L / 4 - 0.7, L / 4 + 0.7]) { const q = at(a, -t * 0.55); cityRail(q[0], q[1], L / 2 - 1.8, yaw); }
      frail('shed', () => { bx(0, 2.62, 0, 6.4, 0.12, 1.5, C(0x2c5a44), C(0x274d3b)); for (const a of [-2.9, 2.9]) { bx(a, 1.3, -t * 0.4, 0.1, 2.6, 0.1, dk); post(a, -t * 0.4, 0.07, 2.6); } for (const e of [-1, 1]) plate('tram', '電車站', 'TRAM STOP', 0, 2.95, e * 0.06, e, 2.6, 0.52); });
      for (const e of [-1, 1]) frail('stone', () => { bx(e * (L / 2 + 0.3), 0.55, 0, 0.3, 1.1, 0.3, C(0xe0b52c)); post(e * (L / 2 + 0.3), 0, 0.18, 1.1); }); }
    else if (k === 'lp') {                               // 輕鐵月台：四十厘米高，踏得上去；背向路軌的一邊有欄杆，每隔幾米留口
      const L = f[4], t = f[6], n = nm(f[5]); bx(0, 0.21, 0, L, 0.42, 2.1, con, C(0xcfccc2)); bx(0, 0.425, t * 0.82, L, 0.012, 0.22, C(0xe0b52c)); addSolid(boxPts(x, z, L, 2.1, yaw), 0, 0.42); cityNoCar(x, z, L + 1, 3, yaw);
      for (let a = -L / 2 + 3.4; a < L / 2 - 3; a += 7.6) { const q = at(a, -t * 0.98); P.box(q[0], 0.95, q[1], 5, 0.06, 0.06, yaw, stl); P.box(q[0], 1.42, q[1], 5, 0.06, 0.06, yaw, stl); for (const e of [-2.45, 0, 2.45]) bx(a + e, 0.92, -t * 0.98, 0.06, 1.0, 0.06, stl); addRail(boxPts(q[0], q[1], 5, THIN, yaw), 1.46, true); }
      for (const a0 of [-L / 4, L / 4]) { bx(a0, 3.05, 0, 9.5, 0.14, 2.5, C(0xdcdad2), C(0xa9aaa5)); for (const e of [-3.6, 3.6]) { bx(a0 + e, 1.75, -t * 0.62, 0.14, 2.6, 0.14, dk); post(a0 + e, -t * 0.62, 0.09, 3); } for (const e of [-1, 1]) plate('lrt', n[0], n[1] || '', a0, 2.72, -t * 0.4 + e * 0.05, e, 3.0, 0.5); } }
    else if (k === 'lv') lrtCar(x, z, yaw);
    else if (k === 'tv') tramCar(x, z, -yaw);
    else if (k === 'st') cityStall(P, bx, at, f[4], hv, x, z, yaw);
    else if (k === 'tk') {                               // 停在路邊的貨車
      const L = [6.4, 7.8, 5.2, 6.4][f[4]], w = [2.1, 2.3, 1.8, 2.1][f[4]], H = [2.9, 3.2, 2.1, 2.9][f[4]], cab = C([0xe9e6dc, 0x3f6d8f, 0xdfe1dc, 0x9c3b31][f[4]]), bd = C([0xc9ccc8, 0xb9b39a, 0xdfe1dc, 0x6f7f74][f[4]]);
      for (const a of [-L / 2 + 1.1, L / 2 - 1.2]) for (const b of [-w / 2 + 0.1, w / 2 - 0.1]) { const q = at(a, b); P.box(q[0], 0.42, q[1], 0.84, 0.84, 0.26, yaw, C(0x1f2224)); } bx(0, 0.66, 0, L - 0.2, 0.24, w - 0.3, dk);
      if (f[4] === 2) { bx(0, 1.35, 0, L, 1.3, w, bd, C(0xcfd1cc)); bx(L / 2 - 1.0, 1.62, 0, 1.2, 0.6, w + 0.02, C(0x232c33)); bx(L / 2 + 0.01, 1.6, 0, 0.04, 0.62, w - 0.3, C(0x232c33)); } else { bx(L / 2 - 0.85, 1.5, 0, 1.7, 1.6, w - 0.06, cab); bx(L / 2 - 0.6, 1.8, 0, 0.9, 0.6, w, C(0x232c33)); bx(L / 2 + 0.01, 1.8, 0, 0.04, 0.62, w - 0.3, C(0x232c33)); bx(-0.95, (H + 0.78) / 2, 0, L - 1.9, H - 0.78, w, bd, C(0xb5b7b2)); for (let a = -L / 2 + 0.4; a < L / 2 - 2; a += 0.8) for (const e of [-1, 1]) bx(a, (H + 0.78) / 2, e * (w / 2 + 0.01), 0.05, H - 1.0, 0.03, C(0x9a9d98)); }
      bx(-L / 2 - 0.01, 0.95, 0, 0.04, 0.14, w - 0.4, C(0xa83227)); setSlabBox(x, z, L, w, yaw, 0, H); }
    else if (k === 'sl') { P.cyl(x, 0, z, 0.2, 5.6, 6, C(0x3c4347), null, 0.15); P.cyl(x, 5.6, z, 0.13, 3.2, 6, C(0x3c4347), null, 0.1); bx(0, 3.4, 0, 0.42, 0.9, 0.42, C(0x565e63)); bx(0, 6.6, 0, 0.5, 1.1, 0.24, C(0x8e979c)); bx(0, 1.7, 0.22, 0.36, 0.7, 0.05, C(0x20262a)); for (const e of [-1, 1]) bx(e * 0.62, 8.7, 0, 1.0, 0.1, 0.24, C(0x565e63)); post(0, 0, 0.2, 8.8); }
    else if (k === 'ds') { for (const a of [-1.7, 1.7]) { bx(a, 2.1, 0, 0.14, 4.2, 0.14, stl); post(a, 0, 0.09, 4.2); } bx(0, 3.4, 0.09, 4.3, 1.34, 0.06, C(0x9aa0a2)); plate('road', f[4], f[5], 0, 3.4, 0.14, 1, 4.2, 1.24, f[6]); }
    else if (k === 'co') { P.box(x, f[4] / 2, z, 0.9, f[4], 0.9, 0, con); addSolid(boxPts(x, z, 0.9, 0.9, 0), 0, f[4]); poles.push([x, 0, z, 0.5, f[4], 0, -1, 0, 1]); }
  };
  const SOFT = { bs: 'shed', bp: 'rail', st: 'shed', tk: 'truck' }; for (const f of M.fur) if (SOFT[f[0]]) frail(SOFT[f[0]], () => one(f)); else one(f);
}
/* 排檔。0–5：有的是綠色鐵箱檔，拉了閘；有的開着，枱面放貨、上面撐一幅帆布。6 以上：地舖門前一疊疊的紙箱、發泡膠箱和手推車 */
function cityStall(P, bx, at, t, hv, x, z, yaw) {
  const C = lin, gr = C(0x3d6b52), g2 = C(0x4c7d62), wood = C(0x8a6a45);
  if (t >= 6) { const n = 2 + ((hv * 3) | 0), H = 0.5 * n; for (let r = 0; r < n; r++) for (const a of [-0.62, 0, 0.62]) bx(a + (hash2(r, t + a) - 0.5) * 0.1, 0.25 + r * 0.48, (hash2(a, r) - 0.5) * 0.12, 0.56, 0.44, 0.78, C(t % 3 === 1 ? 0xe6e8e4 : [0xb98d58, 0xa97f4e, 0xc79c66][(hash2(a * 3, r) * 3) | 0]));
    if (t === 8) { bx(1.05, 0.55, 0, 0.05, 1.1, 0.5, C(0x9aa3a6)); bx(1.05, 1.08, 0, 0.06, 0.06, 0.6, C(0x4a6c86)); } setSlabBox(x, z, 1.9, 0.95, yaw, 0, H); return; }
  if (t === 1 || t === 4) { bx(0, 1.05, 0, 1.9, 2.1, 1.3, t === 1 ? gr : g2, C(0x35584a)); for (let a = -0.8; a < 0.9; a += 0.2) bx(a, 1.05, -0.67, 0.04, 1.8, 0.03, C(0x2f5141)); bx(0, 2.18, -0.1, 2.1, 0.08, 1.6, C(0x6c6f68)); setSlabBox(x, z, 1.9, 1.3, yaw, 0, 2.1); return; }
  const cv = C([0xc94f3d, 0, 0x3f7ea6, 0xd9b13c, 0, 0xb9bcb0][t]); bx(0, 0.5, 0, 1.9, 1.0, 1.2, t === 5 ? wood : gr, C(0xa98d66)); for (const a of [-0.9, 0.9]) for (const b of [-0.6, 0.6]) bx(a, 1.25, b, 0.06, 2.5, 0.06, C(0x70777a));
  bx(0, 2.45, 0, 2.3, 0.07, 1.9, cv); bx(0, 2.32, -0.95, 2.3, 0.26, 0.04, cv); for (let k = 0; k < 7; k++) { const a = -0.78 + (k % 4) * 0.5, b = k < 4 ? -0.25 : 0.2, h = 0.16 + hash2(k, t + hv) * 0.3; bx(a, 1.0 + h / 2, b, 0.34, h, 0.32, C([0xd24a3a, 0xe2b53a, 0x3f86b0, 0xe8e4d8, 0x5a8f58, 0xc77a3a, 0x7f5aa0][(k + t * 2) % 7])); }
  setSlabBox(x, z, 1.9, 1.2, yaw, 0, 1.05);
}
/* 包着 (x, z) 的樓（幾個疊在一起就取最大的；沒有就取最近的）朝 (f[0], f[1]) 的那面牆：a＝起點、u＝沿牆、n＝向外、L＝長度；y0、y1＝牆的上下 */
function cityFace(M, x, z, f) {
  let B = null, bd = 1e9; for (const b of M.blds) { if (b.g) continue; let d = 1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.p.length; i += 2) { const px = b.p[i], pz = b.p[i + 1]; d = Math.min(d, hyp(px - x, pz - z)); x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); } if (x > x0 && x < x1 && z > z0 && z < z1) { const P = ringCCW(b.p); if (inPoly(x, z, P)) d = -polyArea(P) * 1e-6 - 1; } if (d < bd) { bd = d; B = b; } }
  const pts = ringCCW(B.p); let best = null, bs = -1e9; const fl = hyp(f[0], f[1]) || 1;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 2) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, dot = (uz * f[0] - ux * f[1]) / fl; if (dot < 0.5) continue;
    const mx = (a[0] + b[0]) / 2 + uz * 2, mz = (a[1] + b[1]) / 2 - ux * 2, open = inWorld(mx, mz) && (B.o || WD.hi[cellOf(mx, mz)] < 4) ? 1 : 0.15, sc = dot * dot * Math.min(L, 40) * open * (1 - 0.25 * Math.min(1, hyp(mx - x, mz - z) / 80)); if (sc > bs) { bs = sc; best = { a, ux, uz, nx: uz, nz: -ux, L, y0: B.b + B.s, y1: B.b + B.h, pts, b: B }; } }
  if (!best) best = { a: pts[0], ux: 1, uz: 0, nx: 0, nz: -1, L: 4, y0: B.b, y1: B.b + B.h, pts, b: B };
  best.yaw = Math.atan2(-best.uz, best.ux); best.on = (s, out) => [best.a[0] + best.ux * s + best.nx * out, best.a[1] + best.uz * s + best.nz * out];
  best.slab = (s, out, y, len, h, d, col, top) => { const q = best.on(s, out); WD.B.plain.box(q[0], y, q[1], len, h, d, best.yaw, col, top); }; best.plate = (st, zh, en, s, out, y, w, h) => { const q = best.on(s, out); cityPlate(st, zh, en, q[0], y, q[1], best.nx, best.nz, w, h); }; return best;
}
/* 一大片墨漬：不規則的邊、向下流的幾道、四周的濺點 */
const inkTex = () => canvasTex(256, 256, (g, w) => { g.clearRect(0, 0, w, w); g.fillStyle = '#0b0b0d'; const blob = (bx, by, r) => { g.beginPath(); for (let k = 0; k <= 26; k++) { const t = k / 26 * TAU, rr = r * (0.72 + 0.42 * hash2(k % 26, r + bx)); g[k ? 'lineTo' : 'moveTo'](bx + Math.cos(t) * rr, by + Math.sin(t) * rr); } g.fill(); }; blob(128, 96, 62); blob(88, 120, 34); blob(168, 84, 30); for (let k = 0; k < 9; k++) { const bx = 78 + k * 12, l = 40 + hash2(k, 7) * 96; g.fillRect(bx, 112, 3 + hash2(k, 3) * 5, l); } for (let k = 0; k < 26; k++) blob(30 + hash2(k, 11) * 196, 16 + hash2(k, 13) * 190, 2 + hash2(k, 17) * 6); });
const CITY_ST = ['gov', 'mall', 'stn'];
/* 地標。p＝地圖設計裡的一項；回傳 false＝不是這裡的種類 */
const cityProp = {
  plate(M, p) { const f = cityFace(M, p.x, p.z, p.f), w = p.w || clamp(f.L * 0.6, 5, 15), h = w * (p.en ? 0.2 : 0.17), y = clamp(p.h, f.y0 + h / 2 + 0.3, f.y1 - h / 2 - 0.3), s = clamp(f.L * (p.at || 0.5), w / 2 + 0.3, f.L - w / 2 - 0.3); f.plate(CITY_ST[p.s], p.zh, p.en, s, 0.2, y, w, h); f.slab(s, 0.08, y, w + 0.3, h + 0.3, 0.14, lin(0x6f7478)); },
  /* 警署：牆上的名牌、門前兩盞藍燈、門口一排大型水馬 */
  police(M, p) { const f = cityFace(M, p.x, p.z, p.f), m = f.L / 2, n = Math.min(p.n, Math.max(2, Math.floor((f.L + 8) / 2.1))); f.slab(m, 0.1, 1.7, Math.min(6, f.L - 1), 3.2, 0.14, lin(0x2a3239)); f.slab(m, 1.0, 3.6, Math.min(8, f.L), 0.24, 2.2, lin(0xdad6ca)); f.plate('gov', p.zh, p.en, m, 0.24, 4.7, clamp(f.L * 0.7, 5, 11), 1.5);
    for (const s of [-3.4, 3.4]) if (m + s > 0.4 && m + s < f.L - 0.4) { f.slab(m + s, 0.3, 2.7, 0.4, 0.5, 0.4, lin(0x2b2f33)); const q = f.on(m + s, 0.3); WD.B.glow.box(q[0], 2.7, q[1], 0.44, 0.34, 0.44, f.yaw, lin(0x3f86e8)); }
    for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * 2.08, q = f.on(m + o, 5.2); if (!inWorld(q[0], q[1]) || WD.hi[cellOf(q[0], q[1])] > 0.5 || WD.block[cellOf(q[0], q[1])]) continue; frail('tub', () => { WD.B.plain.box(q[0], 0.95, q[1], 2.0, 1.9, 0.7, f.yaw, lin(k % 2 ? 0xe9e7e0 : 0xd0392e)); f.slab(m + o, 5.2, 0.12, 2.04, 0.24, 1.1, lin(k % 2 ? 0xd9d7d0 : 0xb93027)); setSlabBox(q[0], q[1], 2.0, 0.7, f.yaw, 0, 1.9, 2.0, 1.05); }); } },
  /* 中聯辦門前：石牆、鐵閘、門楣上的國徽。國徽是一個紅底金邊的圓，潑墨之後上面多一片黑漬 */
  liaison(M, p) { const f = cityFace(M, p.x, p.z, p.f), m = f.L / 2, st = lin(0xd8d2c2), au = lin(0xd9a92f), rd = lin(0xb5281f); f.slab(m, 0.3, 3.4, Math.min(f.L, 16), 6.8, 0.6, st); { const q = f.on(m, 0.3); addSolid(boxPts(q[0], q[1], Math.min(f.L, 16), 0.6, f.yaw), 0, 6.8); } f.slab(m, 1.1, 6.2, 11, 0.5, 2.6, lin(0xc7c0ae)); for (const s of [-4.8, 4.8]) { f.slab(m + s, 0.7, 3.0, 0.9, 6.0, 0.9, st); const q = f.on(m + s, 0.7); addSolid(boxPts(q[0], q[1], 0.9, 0.9, f.yaw), 0, 6); WD.posts.push([q[0], 0, q[1], 0.55, 6, 0, -1, 0, 1]); }
    f.slab(m, 0.66, 1.9, 5.6, 3.6, 0.1, lin(0x23292e)); for (let s = -2.6; s < 2.7; s += 0.4) f.slab(m + s, 0.74, 1.9, 0.07, 3.6, 0.07, lin(0x8b8f90));
    const disc = (r, out, y, col) => { const q = f.on(m, out), a = []; for (let k = 0; k < 20; k++) { const t = k / 20 * TAU; a.push([q[0] + f.ux * Math.cos(t) * r, y + Math.sin(t) * r, q[1] + f.uz * Math.cos(t) * r]); } const B = WD.B.plain, i0 = B.vert(q[0], y, q[1], f.nx, 0, f.nz, col), id = a.map(v => B.vert(v[0], v[1], v[2], f.nx, 0, f.nz, col)); for (let k = 0; k < 20; k++) B.i.push(i0, id[(k + 1) % 20], id[k], i0, id[k], id[(k + 1) % 20]); };
    disc(0.98, 0.66, 5.1, au); disc(0.84, 0.69, 5.1, rd); disc(0.3, 0.72, 5.0, au); for (let k = 0; k < 5; k++) { const t = Math.PI * (0.18 + 0.16 * k); f.slab(m + Math.cos(t) * 0.52, 0.71, 5.12 + Math.sin(t) * 0.46, 0.12, 0.12, 0.03, au); }
    const q = f.on(m, 0.78), ink = texQuad(inkTex(), 2.7, 2.7, { side: THREE.FrontSide }); ink.position.set(q[0], 4.8, q[1]); ink.rotation.y = Math.atan2(f.nx, f.nz); ink.visible = false; WD.root.add(ink); const t = f.on(m, 4.2);
    WD.props.push({ t: 'ink', x: t[0], z: t[1], y: 0, zh: '潑墨', en: 'Splash ink', title: ['七二一・上環', '21 July in Sheung Wan'], onEgg() { ink.visible = true; for (let k = 0; k < 26; k++) fx(false, q[0] + f.nx * 0.4, 4.9, q[1] + f.nz * 0.4, rnd(-1.6, 1.6) + f.nx, rnd(-0.4, 2.4), rnd(-1.6, 1.6) + f.nz, rnd(0.4, 0.8), 0.16, 0.3, 0x0b0b0d, 0.9, 9); sfx('ink', q[0], q[1]); } }); },
  /* 西港城：紅磚外牆上一道道淺色橫紋，四角小塔樓，正面三角形山牆 */
  westmkt(M, p) { const f = cityFace(M, p.x, p.z, p.f), cr = lin(0xe3d9c0), B = WD.B.plain, H = f.y1, ring = f.pts; for (let y = 1.6; y < H; y += 1.7) B.walls(ring.map(v => { const c = polyCentroid(ring), d = hyp(v[0] - c[0], v[1] - c[1]) || 1; return [v[0] + (v[0] - c[0]) / d * 0.06, v[1] + (v[1] - c[1]) / d * 0.06]; }), y, y + 0.34, cr);
    const c = polyCentroid(ring); for (const v of ring) { const d = hyp(v[0] - c[0], v[1] - c[1]) || 1, x = v[0] - (v[0] - c[0]) / d * 1.5, z = v[1] - (v[1] - c[1]) / d * 1.5; if (hyp(v[0] - c[0], v[1] - c[1]) < 17) continue; B.box(x, H + 1.5, z, 2.8, 3, 2.8, f.yaw, lin(0x9b4f3a)); B.cyl(x, H + 3, z, 2.1, 2.4, 4, lin(0x6d7f76), null, 0.05); }
    const m = f.L / 2, w = Math.min(4.5, f.L / 2 - 1); { const a = f.on(m - w, 0.05), b = f.on(m + w, 0.05), t = f.on(m, 0.05), a2 = f.on(m - w, -0.6), b2 = f.on(m + w, -0.6), t2 = f.on(m, -0.6), col = lin(0x9b4f3a); B.face([a[0], H, a[1]], [b[0], H, b[1]], [t[0], H + 3.4, t[1]], [t[0], H + 3.4, t[1]], col); B.face([b2[0], H, b2[1]], [a2[0], H, a2[1]], [t2[0], H + 3.4, t2[1]], [t2[0], H + 3.4, t2[1]], col); B.face([b[0], H, b[1]], [b2[0], H, b2[1]], [t2[0], H + 3.4, t2[1]], [t[0], H + 3.4, t[1]], cr); B.face([a2[0], H, a2[1]], [a[0], H, a[1]], [t[0], H + 3.4, t[1]], [t2[0], H + 3.4, t2[1]], cr); }
    f.slab(m, 0.12, 2.0, 4.4, 4.0, 0.2, lin(0x2a2f33)); f.slab(m, 0.2, 4.3, 5.4, 0.5, 0.4, cr); f.plate('ink', '西港城', 'WESTERN MARKET', m, 0.42, 4.95, 4.4, 0.8); },
  /* 信德中心：兩座大樓外面包着紅色的巨型鋼架 */
  shuntak(M) { const rd = lin(0xb3372c), B = WD.B.plain; for (const b of M.blds) { if (b.c !== 'shuntak') continue; const P = ringCCW(b.p), H = b.h, n = P.length; let c = polyCentroid(P); const out = P.map(v => { const d = hyp(v[0] - c[0], v[1] - c[1]) || 1; return [v[0] + (v[0] - c[0]) / d * 0.5, v[1] + (v[1] - c[1]) / d * 0.5]; });
      for (let i = 0; i < n; i++) { const a = out[i], q = out[(i + 1) % n], L = hyp(q[0] - a[0], q[1] - a[1]); if (L < 7) continue; for (const t of [0, 1]) B.beam([lerp(a[0], q[0], t), 19, lerp(a[1], q[1], t)], [lerp(a[0], q[0], t), H + 1, lerp(a[1], q[1], t)], 1.3, 1.3, rd); const m = Math.max(2, Math.round((H - 19) / Math.max(16, L))), dy = (H - 19) / m; for (let k = 0; k <= m; k++) B.beam([a[0], 19 + dy * k, a[1]], [q[0], 19 + dy * k, q[1]], 1.1, 1.1, rd); for (let k = 0; k < m; k++) { B.beam([a[0], 19 + dy * k, a[1]], [q[0], 19 + dy * (k + 1), q[1]], 0.8, 0.8, rd); B.beam([q[0], 19 + dy * k, q[1]], [a[0], 19 + dy * (k + 1), a[1]], 0.8, 0.8, rd); } } } },
  /* 消防局：地面一列紅色大閘 */
  firestation(M, p) { const f = cityFace(M, p.x, p.z, p.f), n = Math.max(2, Math.floor((f.L - 2) / 5)); for (let k = 0; k < n; k++) { const s = f.L / 2 + (k - (n - 1) / 2) * 5; f.slab(s, 0.1, 2.3, 4.2, 4.6, 0.16, lin(0xb3231b)); for (let y = 0.6; y < 4.5; y += 0.65) f.slab(s, 0.19, y, 4.1, 0.05, 0.03, lin(0x8b1a14)); } f.slab(f.L / 2, 0.12, 5.3, n * 5, 0.7, 0.2, lin(0xe4dfd1)); f.plate('stn', p.zh, p.en, f.L / 2, 0.26, 6.4, clamp(f.L * 0.6, 5, 9), 1.2); },
  /* 餅店：玻璃櫥窗裡疊着餅盒，紅底黃字的招牌是虛構的 */
  bakery(M, p) { const f = cityFace(M, p.x, p.z, p.f); let s = (p.x - f.a[0]) * f.ux + (p.z - f.a[1]) * f.uz; const w = Math.min(6.4, f.L - 0.6); s = clamp(s, w / 2 + 0.3, f.L - w / 2 - 0.3); f.slab(s, 0.12, 1.6, w, 3.2, 0.22, lin(0xe9dcc0)); f.slab(s - w * 0.18, 0.2, 1.7, w * 0.56, 1.9, 0.12, lin(0x3a2a1e)); f.slab(s + w * 0.33, 0.24, 1.35, w * 0.24, 2.6, 0.1, lin(0x2a2f33));
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const a = s - w * 0.18 + (k - 2.5) * w * 0.088, y = 1.0 + r * 0.56; f.slab(a, 0.3, y, w * 0.075, 0.34, 0.12, lin((r + k) % 3 ? 0xc8362b : 0xe7c65a)); f.slab(a, 0.365, y, w * 0.04, 0.16, 0.01, lin(0xf6e7b8)); } for (let r = 0; r < 3; r++) f.slab(s - w * 0.18, 0.3, 0.8 + r * 0.56, w * 0.55, 0.05, 0.2, lin(0x9c7a4d));
    { const q = f.on(s - w * 0.18, 0.4); WD.B.glow.box(q[0], 2.62, q[1], w * 0.5, 0.05, 0.05, f.yaw, lin(0xffe3a6)); } f.slab(s, 0.6, 3.05, w, 0.12, 1.3, lin(0xb93027), lin(0x8f241d)); f.plate('cake', '老餅餅家', 'LO PENG BAKERY', s, 0.32, 3.75, w, 1.1); f.plate('ink', '老婆餅　新鮮出爐', 'WIFE CAKES, FRESH FROM THE OVEN', s - w * 0.18, 0.44, 2.36, w * 0.5, 0.42);
    const q = f.on(s, 2.0); WD.props.push({ t: 'cake', x: q[0], z: q[1], y: 0, zh: '攞一盒老婆餅', en: 'Take a box of wife cakes', shop: true }); },
  /* 圍村的門樓：青磚、灰瓦、紅對聯，中間的門洞走得過 */
  gate(M, p) { const B = WD.B.plain, l = hyp(p.f[0], p.f[1]), nx = p.f[0] / l, nz = p.f[1] / l, ux = nz, uz = -nx, yaw = Math.atan2(-uz, ux), at = (a, b) => [p.x + ux * a + nx * b, p.z + uz * a + nz * b], bk = lin(0x8b9390), tl = lin(0x4c5351), bx = (a, y, b, sx, sy, sz, c, t) => { const q = at(a, b); B.box(q[0], y, q[1], sx, sy, sz, yaw, c, t); };
    for (const a of [-3.1, 3.1]) { bx(a, 2.2, 0, 2.6, 4.4, 1.6, bk); const q = at(a, 0); setSlabBox(q[0], q[1], 2.6, 1.6, yaw, 0, 4.4); bx(a * 0.72, 2.0, 0.83, 0.5, 2.6, 0.04, lin(0xb3231b)); } bx(0, 4.0, 0, 3.7, 1.0, 1.6, bk); bx(0, 4.75, 0, 9.4, 0.34, 2.6, tl); bx(0, 5.1, 0, 8.6, 0.4, 1.5, tl); bx(0, 5.4, 0, 8.8, 0.24, 0.4, lin(0x3b4240)); for (const a of [-4.4, 4.4]) bx(a, 5.5, 0, 0.3, 0.5, 0.4, lin(0x3b4240));
    const q = at(0, 0.84); cityPlate('show', p.zh, p.en, q[0], 4.0, q[1], nx, nz, 3.0, 0.72); },
  /* 立在地上的名牌：兩根柱、一塊牌，兩面都有字 */
  board: (M, p) => frail('pole', () => { const B = WD.B.plain, l = hyp(p.f[0], p.f[1]), nx = p.f[0] / l, nz = p.f[1] / l, ux = nz, uz = -nx, yaw = Math.atan2(-uz, ux), w = p.w || 5, h = w * 0.2, at = (a, b) => [p.x + ux * a + nx * b, p.z + uz * a + nz * b], y = 2.3 + h / 2;
    for (const e of [-1, 1]) { const q = at(e * (w / 2 - 0.3), 0); B.box(q[0], (y + h / 2) / 2, q[1], 0.18, y + h / 2, 0.18, yaw, lin(0x5b6468)); setSlabBox(q[0], q[1], 0.3, 0.3, yaw, 0, y + h / 2); } const c = at(0, 0); B.box(c[0], y, c[1], w + 0.2, h + 0.2, 0.1, yaw, lin(0x6f7478));
    for (const e of [-1, 1]) { const q = at(0, e * 0.07); cityPlate(CITY_ST[p.s], p.zh, p.en, q[0], y, q[1], nx * e, nz * e, w, h); } }),
  /* 零碳天地：向一邊翹起的長屋頂，鋪滿太陽能板 */
  zcb(M, p) { const f = cityFace(M, p.x, p.z, p.f), P = f.pts, c = polyCentroid(P), B = WD.B.plain; let u0 = 1e9, u1 = -1e9, n0 = 1e9, n1 = -1e9; for (const v of P) { const a = (v[0] - c[0]) * f.ux + (v[1] - c[1]) * f.uz, b = (v[0] - c[0]) * f.nx + (v[1] - c[1]) * f.nz; u0 = Math.min(u0, a); u1 = Math.max(u1, a); n0 = Math.min(n0, b); n1 = Math.max(n1, b); }
    u0 -= 2; u1 += 2; n0 -= 3; n1 += 3; const y = f.y1 + 0.4, at = (a, b, h) => [c[0] + f.ux * a + f.nx * b, y + (b - n0) / (n1 - n0) * 4.5 + h, c[1] + f.uz * a + f.nz * b], A = at(u0, n1, 0.5), D = at(u1, n1, 0.5), E = at(u1, n0, 0.5), F = at(u0, n0, 0.5), dn = v => [v[0], v[1] - 0.6, v[2]], w = lin(0xe9ebe6); B.face(A, D, E, F, w); B.face(dn(D), dn(A), dn(F), dn(E), lin(0xb9bcb7)); B.face(dn(A), dn(D), D, A, w); B.face(dn(D), dn(E), E, D, w); B.face(dn(E), dn(F), F, E, w); B.face(dn(F), dn(A), A, F, w);
    const pv = lin(0x24374d), nu = Math.max(3, Math.floor((u1 - u0) / 5)), nn = Math.max(2, Math.floor((n1 - n0) / 5)); for (let i = 0; i < nu; i++) for (let k = 0; k < nn; k++) { const a0 = lerp(u0, u1, (i + 0.08) / nu), a1 = lerp(u0, u1, (i + 0.92) / nu), b0 = lerp(n0, n1, (k + 0.08) / nn), b1 = lerp(n0, n1, (k + 0.92) / nn); B.face(at(a0, b1, 0.56), at(a1, b1, 0.56), at(a1, b0, 0.56), at(a0, b0, 0.56), pv); } f.plate('ink', '零碳天地', 'ZERO CARBON', f.L / 2, 0.2, 4.2, 6, 1.1); },
  /* 黃大仙祠前的牌坊 */
  temple(M, p) { const B = WD.B.plain, l = hyp(p.f[0], p.f[1]), nx = p.f[0] / l, nz = p.f[1] / l, ux = nz, uz = -nx, yaw = Math.atan2(-uz, ux), at = (a, b) => [p.x + ux * a + nx * b, p.z + uz * a + nz * b], rd = lin(0xa82a21), gd = lin(0xd9a53a), bx = (a, y, b, sx, sy, sz, c, t) => { const q = at(a, b); B.box(q[0], y, q[1], sx, sy, sz, yaw, c, t); };
    for (const a of [-6, -2.4, 2.4, 6]) { const q = at(a, 0), h = Math.abs(a) < 3 ? 6.6 : 5.2; B.cyl(q[0], 0, q[1], 0.38, h, 8, rd); B.cyl(q[0], 0, q[1], 0.6, 0.6, 8, lin(0xc9c5b9)); addSolid(boxPts(q[0], q[1], 0.7, 0.7, yaw), 0, h); WD.posts.push([q[0], 0, q[1], 0.42, h, 0, -1, 0, 1]); }
    bx(0, 5.6, 0, 5.4, 0.9, 0.4, lin(0x2f5f58)); for (const a of [-4.2, 4.2]) { bx(a, 4.5, 0, 3.4, 0.7, 0.36, lin(0x2f5f58)); bx(a, 5.4, 0, 4.4, 0.3, 2.2, gd); bx(a, 5.7, 0, 3.6, 0.3, 1.2, gd); } bx(0, 6.9, 0, 7.4, 0.34, 2.8, gd); bx(0, 7.25, 0, 6.2, 0.36, 1.6, gd); bx(0, 7.55, 0, 6.4, 0.24, 0.4, lin(0xb0812a)); },
  /* 西九龍中心：臨街一條玻璃升降機槽，頂層外牆上看得見過山車的軌道 */
  dragon(M, p) { const f = cityFace(M, p.x, p.z, p.f), B = WD.B.plain, H = f.y1, m = f.L / 2; f.slab(m, 1.0, H / 2 + 3, 5, H - 6, 2, lin(0x4a6673)); for (let y = 6; y < H; y += 3.6) f.slab(m, 1.0, y, 5.2, 0.3, 2.2, lin(0xdedbd2)); for (const o of [-1, 1]) f.slab(m + o * f.L * 0.28, 0.12, H * 0.55, f.L * 0.3, H * 0.55, 0.2, lin(0xc9b48a)); const N = 26; let a = null; for (let k = 0; k <= N; k++) { const s = 3 + (f.L - 6) * k / N, y = H - 3.5 + Math.sin(k * 0.8) * 2.4, q = f.on(s, 1.5 + Math.sin(k * 0.5) * 0.7), b = [q[0], y, q[1]]; if (a) B.beam(a, b, 0.35, 0.3, lin(0xc7402f)); a = b; if (k % 3 === 0) { const w = f.on(s, 0); B.beam([w[0], y - 0.4, w[1]], b, 0.2, 0.2, lin(0x8d9396)); } } },
  /* 大會堂：正面一列高柱、深簷，門前三級石階；名牌掛在簷口 */
  townhall(M, p) { const f = cityFace(M, p.x, p.z, p.f), n = Math.max(3, Math.floor(f.L / 5.5)), H = Math.min(f.y1 - 1.5, 12), st = lin(0xd9d1bd); f.slab(f.L / 2, 1.6, H, f.L, 1.8, 3.4, st); f.plate('gov', p.zh, p.en, f.L / 2, 3.36, H, clamp(f.L * 0.3, 7, 9), 1.5); f.slab(f.L / 2, 0.1, H / 2, f.L - 1, H - 0.8, 0.16, lin(0x3a4a54)); for (let k = 0; k <= n; k++) { const s = 0.6 + (f.L - 1.2) * k / n; f.slab(s, 2.7, H / 2 - 0.2, 0.7, H, 0.7, st); const q = f.on(s, 2.7); addSolid(boxPts(q[0], q[1], 0.7, 0.7, f.yaw), 0, H); WD.posts.push([q[0], 0, q[1], 0.42, H, 0, -1, 0, 1]); } for (let k = 0; k < 3; k++) { f.slab(f.L / 2, 3.7 + k * 0.7, 0.18 - k * 0.06, f.L, 0.36 - k * 0.12, 0.8, lin(0xc9c3b2)); const q = f.on(f.L / 2, 3.7 + k * 0.7); addSolid(boxPts(q[0], q[1], f.L, 0.8, f.yaw), 0, 0.36 - k * 0.12); } },
  /* 停車場：一層層長長的橫開口，矮牆 */
  carpark(M, p) { const f = cityFace(M, p.x, p.z, p.f), B = WD.B.plain, P = f.pts, c = polyCentroid(P), H = f.y1, G = P.map(v => { const d = hyp(v[0] - c[0], v[1] - c[1]) || 1; return [v[0] + (v[0] - c[0]) / d * 0.12, v[1] + (v[1] - c[1]) / d * 0.12]; }); for (let y = 3.4; y + 1.5 < H; y += 3) B.walls(G, y, y + 1.5, lin(0x23282b)); f.plate('mall', p.zh, p.en, f.L * 0.18, 0.4, H - 1.0, 9, 1.5); f.slab(f.L * 0.18, 0.25, H - 1.0, 9.4, 1.8, 0.2, lin(0x70767a)); },
  theatre(M, p) { const f = cityFace(M, p.x, p.z, p.f), m = f.L / 2, w = Math.min(f.L - 1, 18); f.slab(m, 1.4, 4.4, w, 0.6, 3, lin(0x7a241e)); { const q = f.on(m, 2.92); WD.B.glow.box(q[0], 4.4, q[1], w, 0.12, 0.05, f.yaw, lin(0xffd98a)); } f.plate('show', p.zh, p.en, m, 0.3, 7.6, Math.min(w, 13), 3.0); f.slab(m, 0.2, 2.2, w * 0.7, 3.4, 0.12, lin(0x262c31)); for (const s of [-0.36, -0.12, 0.12, 0.36]) f.slab(m + w * s, 0.28, 2.3, w * 0.16, 2.4, 0.06, lin([0xb9443a, 0xcaa24a, 0x4d7a8c, 0x8a5a8c][((s + 0.36) * 4.2 + 0.1) | 0])); }
};
