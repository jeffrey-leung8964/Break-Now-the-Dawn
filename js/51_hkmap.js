/* ==========================================================================
   7a. 選擇戰場：一張香港大地圖，每個戰場一個點；點開就拉近到那一帶的街道，旁邊是這張地圖的詳情（行動模式和沙盒模式共用）
   座標：米，以 (22.29, 114.17) 為原點，X 向東、Z 向南。底圖在 data/hkmap.js；每個戰場的位置和方向在 data/index.js 的 geo
   ========================================================================== */
const HK = { on: false, sel: '', hover: '', mode: 'op', cam: null, fly: null, dirty: true, P: null, base: null, relief: null, lab: {}, drag: null, vw: 0, vh: 0, dpr: 1, f: 1, inK: 0, note: 0 };
const HKV = { x0: -35200, x1: 27800, z0: -30300, z1: 15600, fly: 1.05, max: 16 };          // 整個香港的範圍（一開始的取景）、拉近用多少秒、滾輪最多放大到幾倍
const HKNAME = [['香港島', 'HONG KONG ISLAND', 3000, 7900], ['新界', 'NEW TERRITORIES', -5200, -16700], ['大嶼山', 'LANTAU ISLAND', -24300, 3900], ['西貢', 'SAI KUNG', 18500, -14300], ['深圳', 'SHENZHEN', -11500, -28600]];
const HK_BF = ['#f2c230', '#ff8a3a', '#e8e4da'];          // 三個戰場的顏色
/* 戰場 I 自己的座標 (X, Z) → 大地圖座標 */
function hkGeo(I, X, Z) { const a = I.geo[2] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [I.geo[0] + X * c - Z * s, I.geo[1] + X * s + Z * c]; }
/* 路線上的據點：行動模式按戰場分組，沙盒按次序。每項 { q: [[x, z, r]…], bf, n } */
function hkRoute(id) {
  if (HK.mode === 'op') return OPS[id].S.map((S, i) => ({ q: S.o.map(o => [o[0], o[1], o[2]]), bf: S.bf, n: ROMAN[i], t: L(S.zh, S.en) }));
  return tourRoute(id).map((c, i) => ({ q: [[c.x, c.z, c.r]], bf: 0, n: String(i + 1), t: L(c.zh, cap1(c.en)) }));
}
const hkSpot = {};
/* 選圖時的那一點：路線的中心，不是地圖的中心（北角、旺角至黃大仙的地圖比路線大得多） */
function hkMark(I) { if (hkSpot[I.id]) return hkSpot[I.id]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const S of OPS[I.id].S) for (const o of S.o) { x0 = Math.min(x0, o[0]); x1 = Math.max(x1, o[0]); z0 = Math.min(z0, o[1]); z1 = Math.max(z1, o[1]); } return hkSpot[I.id] = { p: hkGeo(I, (x0 + x1) / 2, (z0 + z1) / 2), box: [x0, z0, x1, z1] }; }

/* ---------- 底圖 ---------- */
function hkPaths() {
  if (HK.P) return HK.P; const dec = (P, a, s, close) => { let x = 0, z = 0; for (let i = s; i + 1 < a.length; i += 2) { x += a[i] * 10; z += a[i + 1] * 10; if (i > s) P.lineTo(x, z); else P.moveTo(x, z); } if (close) P.closePath(); };
  const area = A => { const P = new Path2D(); for (const r of A) for (const a of r) dec(P, a, 0, true); return P; }, line = (A, s) => { const P = new Path2D(); for (const a of A) dec(P, a, s, false); return P; }, M = HKMAP;
  return HK.P = { land: area(M.l), cn: area(M.c), green: area(M.g), urb: area(M.u), r0: line(M.r.filter(r => !r[0]), 1), r1: line(M.r.filter(r => r[0]), 1), rail: line(M.t, 0) };
}
/* 山勢：由每個山峰的高度推算一片起伏，再按西北方來的光計明暗。只供看圖用，不是測量數據 */
function hkRelief() {
  if (HK.relief) return HK.relief; const C = 90, x0 = HKV.x0 - 1500, z0 = HKV.z0 - 1500, w = Math.ceil((HKV.x1 - HKV.x0 + 3000) / C), h = Math.ceil((HKV.z1 - HKV.z0 + 3000) / C), H = new Float32Array(w * h), P = HKMAP.p;
  const nz = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); };
  for (let k = 0; k < P.length; k += 3) { const px = (P[k] * 10 - x0) / C, pz = (P[k + 1] * 10 - z0) / C, e = P[k + 2], R = (500 + e * 5.2) / C;
    for (let j = Math.max(0, Math.floor(pz - R)); j < Math.min(h, pz + R); j++) for (let i = Math.max(0, Math.floor(px - R)); i < Math.min(w, px + R); i++) { const d = hyp(i - px, j - pz) * (0.72 + 0.62 * nz(i * 0.13, j * 0.13)) / R; if (d >= 1) continue; const q = e * (1 - d) * (1 - d * 0.35); H[j * w + i] += q * q * q; } }
  for (let i = 0; i < H.length; i++) H[i] = Math.cbrt(H[i]);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), D = g.createImageData(w, h);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const c = j * w + i, dx = (H[c + 1] - H[c - 1]) / (2 * C), dz = (H[c + w] - H[c - w]) / (2 * C), n = 1 / Math.sqrt(1 + 16 * (dx * dx + dz * dz)), sh = (1 + 4 * (dx * 0.62 + dz * 0.62)) * n - 1, o = c * 4, b = sh > 0; D.data[o] = b ? 255 : 0; D.data[o + 1] = b ? 244 : 6; D.data[o + 2] = b ? 214 : 10; D.data[o + 3] = Math.min(b ? 62 : 128, Math.abs(sh) * (b ? 110 : 190)); }
  g.putImageData(D, 0, 0); return HK.relief = { cv, x: x0, z: z0, w: w * C, h: h * C };
}
const hkCam = (g, c) => { g.translate(c.ox, c.oy); g.rotate(c.r); g.scale(c.k, c.k); g.translate(-c.x, -c.z); };
/* 一層層畫底圖。px＝一個像素等於多少米；deep＝連海岸的水深線（線很闊，只在畫一次的大圖上畫） */
function hkGround(g, px, deep) {
  const P = hkPaths(), st = (p, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(p); }; g.lineJoin = g.lineCap = 'round';
  if (deep) for (const [w, c] of [[5200, 'rgba(96,150,170,.05)'], [3300, 'rgba(96,150,170,.06)'], [1800, 'rgba(110,165,184,.08)'], [800, 'rgba(120,176,194,.10)']]) { st(P.land, c, w); st(P.cn, c, w); }
  g.fillStyle = '#15191b'; g.fill(P.cn, 'evenodd'); g.fillStyle = '#3b4038'; g.fill(P.land, 'evenodd'); g.fillStyle = '#2f4235'; g.fill(P.green, 'evenodd'); g.fillStyle = '#5a5f5c'; g.fill(P.urb, 'evenodd');
  { const R = hkRelief(); g.save(); g.clip(P.land, 'evenodd'); g.imageSmoothingEnabled = true; g.drawImage(R.cv, R.x, R.z, R.w, R.h); g.restore(); }
  st(P.r1, 'rgba(190,184,160,.42)', Math.max(px * 0.8, 9)); st(P.r0, 'rgba(214,190,128,.62)', Math.max(px * 1.25, 14)); g.setLineDash([px * 5, px * 3]); st(P.rail, 'rgba(20,22,24,.75)', Math.max(px * 1.1, 8)); g.setLineDash([]);
  st(P.land, 'rgba(178,196,190,.55)', px * 1.1); st(P.cn, 'rgba(120,136,140,.25)', px);
}
function hkHome() {
  const w = HKV.x1 - HKV.x0, h = HKV.z1 - HKV.z0, k = Math.min(HK.vw / w, (HK.vh - 34) / h); return { x: (HKV.x0 + HKV.x1) / 2, z: (HKV.z0 + HKV.z1) / 2, k, r: 0, ox: HK.vw / 2 + Math.max(0, Math.min(60, (HK.vw - w * k) / 2)), oy: HK.vh / 2 + 10 };
}
/* 右邊詳情佔的闊度 */
const hkPanelW = () => HK.vw < 860 ? HK.vw : clamp(HK.vw * 0.46, 430, 640);
/* 拉近到一個戰場：整條路線剛好放進詳情左邊的空位，地圖自己的橫軸放平 */
function hkGoal(id) {
  const I = mapInfo(id), b = hkMark(I).box, pad = 130, x0 = Math.max(0, b[0] - pad), x1 = Math.min(I.W, b[2] + pad), z0 = Math.max(0, b[1] - pad), z1 = Math.min(I.H, b[3] + pad), narrow = HK.vw < 860, aw = narrow ? HK.vw : HK.vw - hkPanelW(), ah = narrow ? HK.vh * 0.36 : HK.vh, c = hkGeo(I, (x0 + x1) / 2, (z0 + z1) / 2);
  return { x: c[0], z: c[1], k: Math.min((aw - 40) / (x1 - x0), (ah - 120) / (z1 - z0), 2.4), r: -I.geo[2] * Math.PI / 180, ox: aw / 2, oy: ah / 2 + 14 };
}
function hkFly(to, quick) {
  const a = HK.cam; HK.dirty = true; if (quick || !a || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { HK.cam = to; HK.fly = null; hkLayout(); return; }
  const d = hyp(to.x - a.x, to.z - a.z), km = Math.min(a.k, to.k), hop = d * km > HK.vw * 0.7 && HK.sel ? Math.log(d * km / (HK.vw * 0.55)) : 0; let dr = to.r - a.r; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); HK.fly = { a, b: to, t: 0, T: HKV.fly * (hop > 0 && Math.abs(Math.log(a.k / to.k)) < 1.5 ? 1.5 : 1), hop: Math.abs(Math.log(a.k / to.k)) < 1.5 ? hop : 0, dr };
}
function hkStep(dt) {
  const F = HK.fly; if (!F) return; F.t = Math.min(F.T, F.t + dt); const u = F.t / F.T, e = u * u * u * (u * (u * 6 - 15) + 10), a = F.a, b = F.b, k = Math.exp(lerp(Math.log(a.k), Math.log(b.k), e) - F.hop * Math.sin(Math.PI * e)), w = F.hop || Math.abs(a.k - b.k) < a.k * 0.02 ? e : (1 / a.k - 1 / k) / (1 / a.k - 1 / b.k);
  HK.cam = { x: lerp(a.x, b.x, w), z: lerp(a.z, b.z, w), k, r: a.r + F.dr * e, ox: lerp(a.ox, b.ox, e), oy: lerp(a.oy, b.oy, e) }; HK.dirty = true; if (u >= 1) { HK.cam = b; HK.fly = null; hkLayout(); }
}
const hkXY = (x, z) => { const c = HK.cam, dx = (x - c.x) * c.k, dz = (z - c.z) * c.k, a = Math.cos(c.r), s = Math.sin(c.r); return [c.ox + dx * a - dz * s, c.oy + dx * s + dz * a]; };
const hkInv = (px, py) => { const c = HK.cam, dx = (px - c.ox) / c.k, dy = (py - c.oy) / c.k, a = Math.cos(c.r), s = Math.sin(c.r); return [c.x + dx * a + dy * s, c.z - dx * s + dy * a]; };

/* ---------- 標籤排位 ----------
   每個標籤試十六個方向、八種距離，選一個不壓住別的標籤和點、引線短又不交叉的位置，輪流重排幾次；這樣由幾種不同的先後次序各做一遍，取總分最好的一遍。
   I：[{x, y, w, h}]，寫入 lx、ly（左上角）和 e（引線接到標籤的位置）；box：可以用的範圍；no：要避開的方框；R：點的半徑 */
const HKD = [12, 22, 36, 54, 76, 102, 132, 166];
function hkPlace(I, box, no, R) {
  const side = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px), seg = (a, b, c, d, e, f, g, h) => (side(a, b, c, d, e, f) > 0) !== (side(a, b, c, d, g, h) > 0) && (side(e, f, g, h, a, b) > 0) !== (side(e, f, g, h, c, d) > 0);
  const n = I.length, rnd1 = mulberry(19), C = I.map(q => { const L = []; for (const d of HKD) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, c = Math.cos(a), s = Math.sin(a), ax = q.x + c * d, ay = q.y + s * d, x = c > 0.3 ? ax : c < -0.3 ? ax - q.w : ax - q.w / 2, y = ay - q.h / 2 + s * q.h * 0.45, X = x + q.w, Y = y + q.h, ex = clamp(q.x, x, X), ey = clamp(q.y, y, Y);
      let v = d + (c < -0.3 ? 4 : 0) + Math.abs(s) * 4; if (x < box[0] || y < box[1] || X > box[2] || Y > box[3]) v += 6000; for (const m of no) if (x < m[2] + 4 && X > m[0] - 4 && y < m[3] + 4 && Y > m[1] - 4) v += 3000;
      for (const o of I) { if (x < o.x + R + 1 && X > o.x - R - 1 && y < o.y + R + 1 && Y > o.y - R - 1) v += 500; if (o === q) continue; const lx = ex - q.x, ly = ey - q.y, u = clamp(((o.x - q.x) * lx + (o.y - q.y) * ly) / (lx * lx + ly * ly || 1), 0, 1); if (hyp(q.x + lx * u - o.x, q.y + ly * u - o.y) < R + 2) v += 160; }
      L.push([v, x, y, X, Y, ex, ey]); } return L.sort((a, b) => a[0] - b[0]); });
  const cost = (i, b, at, max) => { let v = b[0]; const q = I[i]; for (let j = 0; j < n && v < max; j++) { const t = at[j]; if (j === i || !t) continue; if (b[1] < t[3] + 3 && b[3] > t[1] - 3 && b[2] < t[4] + 3 && b[4] > t[2] - 3) v += 1500; const o = I[j]; if (seg(q.x, q.y, b[5], b[6], o.x, o.y, t[5], t[6])) v += 400; if (seg(q.x, q.y, b[5], b[6], t[1], t[2], t[3], t[4]) || seg(q.x, q.y, b[5], b[6], t[1], t[4], t[3], t[2])) v += 500; if (seg(o.x, o.y, t[5], t[6], b[1], b[2], b[3], b[4]) || seg(o.x, o.y, t[5], t[6], b[1], b[4], b[3], b[2])) v += 500; } return v; };
  let best = null, bs = 1e18; for (let run = 0; run < (n > 12 ? 8 : 5); run++) { const at = [], ord = I.map((q, i) => i); if (run === 1) ord.reverse(); else if (run > 1) for (let i = n - 1; i > 0; i--) { const k = Math.floor(rnd1() * (i + 1)), t = ord[i]; ord[i] = ord[k]; ord[k] = t; }
    for (let pass = 0; pass < 4; pass++) for (const i of ord) { let m = null, ms = 1e18; for (const b of C[i]) { if (b[0] >= ms) break; const v = cost(i, b, at, ms); if (v < ms) { ms = v; m = b; } } at[i] = m; }
    let tot = 0; for (let i = 0; i < n; i++) tot += cost(i, at[i], at, 1e18); if (tot < bs) { bs = tot; best = at; } }
  I.forEach((q, i) => { const b = best[i]; q.lx = b[1]; q.ly = b[2]; q.e = [b[5], b[6]]; });
}
/* 重新排一次標籤（取景停下來之後）：總覽排各個戰場的名字，詳情排路線上各個據點的名字 */
function hkLayout() {
  if (!HK.on) return; HK.dirty = true; HK.inK = 0; const el = $('hkl'); if (!el) return;
  if (!HK.sel) { const I = edMaps().map(M => { const b = HK.lab[M.id], p = hkXY(...hkMark(M).p); return { id: M.id, x: p[0], y: p[1], w: b.offsetWidth, h: b.offsetHeight }; }).filter(q => q.x > -30 && q.x < HK.vw + 30 && q.y > -30 && q.y < HK.vh + 30); const hd = $('hkh').getBoundingClientRect();
    hkPlace(I, [8, 8, HK.vw - 8, HK.vh - 30], [[hd.left - 8, hd.top - 8, hd.right, hd.bottom]], 8 * HK.f); HK.pts = I; for (const M of edMaps()) { const q = I.find(o => o.id === M.id), b = HK.lab[M.id]; b.style.visibility = q ? '' : 'hidden'; if (q) { b.dx = q.lx - q.x; b.dy = q.ly - q.y; b.ex = q.e[0] - q.x; b.ey = q.e[1] - q.y; } } hkLabels(); }
  else { const g = $('hkc').getContext('2d'), I = mapInfo(HK.sel), nr = HK.vw < 860, aw = nr ? HK.vw : HK.vw - hkPanelW(), ah = nr ? HK.vh * 0.36 : HK.vh; g.font = hkFont(12); const A = [];
    for (const S of hkRoute(HK.sel)) { let x = 0, y = 0; for (const o of S.q) { const p = hkXY(...hkGeo(I, o[0], o[1])); x += p[0] / S.q.length; y += p[1] / S.q.length; } A.push({ S, x, y, w: g.measureText(S.n + '　' + S.t).width + 14, h: Math.round(20 * HK.f) }); }
    hkPlace(A, [8, 60, aw - 8, ah - 34], [], Math.max(9, 14 * HK.cam.k)); HK.sec = A; }
}
let _hkf = ''; const hkFont = px => '600 ' + (px * HK.f).toFixed(1) + 'px ' + (_hkf || (_hkf = getComputedStyle(document.body).fontFamily));
function hkLabels() { for (const M of edMaps()) { const b = HK.lab[M.id], p = hkXY(...hkMark(M).p); if (b.dx === undefined) continue; b.style.transform = 'translate(' + Math.round(p[0] + b.dx) + 'px,' + Math.round(p[1] + b.dy) + 'px)'; } }

/* ---------- 每一格 ---------- */
function hkSize() { const cv = $('hkc'); HK.vw = window.innerWidth; HK.vh = window.innerHeight; HK.dpr = Math.min(2, window.devicePixelRatio || 1); HK.f = clamp(HK.vw / 1280, 1, 1.4); cv.width = Math.round(HK.vw * HK.dpr); cv.height = Math.round(HK.vh * HK.dpr); HK.base = null; hkFly(HK.sel ? hkGoal(HK.sel) : hkHome(), true); }
/* 總覽的底圖只畫一次（兩倍大），拉近的頭一段直接放大這一張，之後才逐條線畫 */
function hkBase() {
  if (HK.base) return HK.base; const h = hkHome(), s = Math.min(2, 3000 / HK.vw), m = 0.06, w = HK.vw * (1 + 2 * m), H = HK.vh * (1 + 2 * m), cv = document.createElement('canvas'); cv.width = Math.round(w * s); cv.height = Math.round(H * s); const g = cv.getContext('2d'); g.scale(s, s); g.translate(HK.vw * m, HK.vh * m); hkCam(g, h); hkGround(g, 1 / h.k, true);
  return HK.base = { cv, k: h.k, x: h.x - (h.ox + HK.vw * m) / h.k, z: h.z - (h.oy + HK.vh * m) / h.k, w: w / h.k, h: H / h.k };
}
function hkFrame(dt) {
  if (window.innerWidth !== HK.vw || window.innerHeight !== HK.vh) hkSize(); hkStep(dt); if (HK.inK > 0 && (HK.inK -= dt) <= 0) hkLayout(); if (!HK.dirty) return; HK.dirty = false;
  const cv = $('hkc'), g = cv.getContext('2d'), c = HK.cam, B = hkBase(), z = c.k / B.k, near = clamp((z - 1.7) / 1.1, 0, 1); g.setTransform(HK.dpr, 0, 0, HK.dpr, 0, 0); g.globalAlpha = 1;
  { const s = g.createRadialGradient(HK.vw * 0.5, HK.vh * 0.45, 60, HK.vw * 0.5, HK.vh * 0.5, Math.max(HK.vw, HK.vh) * 0.75); s.addColorStop(0, '#14303c'); s.addColorStop(1, '#0a161d'); g.fillStyle = s; g.fillRect(0, 0, HK.vw, HK.vh); }
  g.save(); hkCam(g, c); hkGrid(g, 1 / c.k); if (near < 1) g.drawImage(B.cv, B.x, B.z, B.w, B.h); if (near > 0) { g.globalAlpha = near; hkGround(g, 1 / c.k, false); } g.globalAlpha = 1; g.restore();
  if (!HK.sel || HK.fly) hkNames(g, 1 - clamp((z - 1.6) / 1.4, 0, 1));
  /* 各個戰場的範圍；選中的一個蓋上真實的街道 */
  for (const M of edMaps()) { const on = M.id === HK.sel, q = [[0, 0], [M.W, 0], [M.W, M.H], [0, M.H]].map(p => hkXY(...hkGeo(M, p[0], p[1]))); if (q.every(p => p[0] < 0) || q.every(p => p[0] > HK.vw) || q.every(p => p[1] < 0) || q.every(p => p[1] > HK.vh)) continue;
    const box = () => { g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
    if (on) { const a = clamp((z - 3) / 5, 0, 1); if (a > 0) { g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 26; box(); g.fillStyle = '#30363c'; g.fill(); g.shadowBlur = 0; const o = hkXY(...hkGeo(M, 0, 0)); g.translate(o[0], o[1]); g.rotate(c.r + M.geo[2] * Math.PI / 180); g.scale(c.k, c.k); mapThumb(g, M, 1, 0, 0); g.fillStyle = 'rgba(8,10,13,.24)'; g.fillRect(0, 0, M.W, M.H); g.restore(); } }
    box(); g.lineWidth = on ? 2 : M.id === HK.hover ? 1.6 : 1; g.strokeStyle = on || M.id === HK.hover ? '#f2c230' : 'rgba(242,194,48,' + (0.2 + 0.3 * near) + ')'; if (!on && !HK.sel) { g.fillStyle = 'rgba(242,194,48,' + (M.id === HK.hover ? 0.22 : 0.09) + ')'; g.fill(); } g.stroke(); }
  if (HK.sel) hkRouteDraw(g, clamp((z - 5) / 5, 0, 1)); if (!HK.sel || HK.fly) hkPins(g, HK.sel ? 1 - clamp((z - 1.3) / 1.2, 0, 1) : 1);
  { const v = g.createRadialGradient(HK.vw / 2, HK.vh / 2, Math.min(HK.vw, HK.vh) * 0.45, HK.vw / 2, HK.vh / 2, Math.max(HK.vw, HK.vh) * 0.72); v.addColorStop(0, 'rgba(4,7,9,0)'); v.addColorStop(1, 'rgba(4,7,9,.55)'); g.fillStyle = v; g.fillRect(0, 0, HK.vw, HK.vh); }
  hkScale(g); if (!HK.sel) hkLabels();
}
/* 十公里一格的方格線 */
function hkGrid(g, px) { g.beginPath(); for (let x = -60000; x <= 60000; x += 10000) { g.moveTo(x, -60000); g.lineTo(x, 60000); g.moveTo(-60000, x); g.lineTo(60000, x); } g.strokeStyle = 'rgba(150,190,200,.07)'; g.lineWidth = px; g.stroke(); }
function hkNames(g, a) { if (a <= 0) return; g.save(); g.globalAlpha = a * 0.62; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const n of HKNAME) { const p = hkXY(n[2], n[3]), en = LANG === 'en', cn = n[0] === '深圳'; g.fillStyle = cn ? '#69757a' : '#d9d6c6'; g.font = hkFont(en ? 11 : 15); try { g.letterSpacing = en ? '3px' : '7px'; } catch (e) {} g.fillText(en ? n[1] : n[0], p[0], p[1]); } g.restore(); }
/* 總覽的點和引線 */
function hkPins(g, a) {
  if (a <= 0) return; g.save(); g.globalAlpha = a; for (const M of edMaps()) { const p = hkXY(...hkMark(M).p), b = HK.lab[M.id], h = M.id === HK.hover, l = M.id === UI.sel.map; if (!HK.fly && b && b.ex !== undefined && hyp(b.ex, b.ey) > 11) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + b.ex, p[1] + b.ey); g.strokeStyle = 'rgba(8,12,15,.6)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = h ? '#f2c230' : 'rgba(236,233,225,.85)'; g.lineWidth = h ? 1.6 : 1; g.stroke(); }
    g.beginPath(); g.arc(p[0], p[1], (h ? 7.5 : 5.5) * HK.f, 0, 7); g.fillStyle = h || l ? '#f2c230' : '#ece9e1'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#0b0e12'; g.stroke(); g.beginPath(); g.arc(p[0], p[1], (h ? 11 : 8.5) * HK.f, 0, 7); g.strokeStyle = h || l ? 'rgba(242,194,48,.85)' : 'rgba(236,233,225,.35)'; g.lineWidth = 1.2; g.stroke(); }
  g.restore();
}
/* 詳情的路線：據點的圈、編號、名字，按次序用虛線連起來 */
function hkRouteDraw(g, a) {
  if (a <= 0) return; const I = mapInfo(HK.sel), c = HK.cam, R = hkRoute(HK.sel), at = o => hkXY(...hkGeo(I, o[0], o[1])), mid = S => { const p = S.q.map(at); return [p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length]; }; g.save(); g.globalAlpha = a;
  g.beginPath(); R.forEach((S, i) => { const p = mid(S); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.setLineDash([7, 6]); g.lineWidth = 2; g.strokeStyle = 'rgba(242,194,48,.8)'; g.stroke(); g.setLineDash([]);
  for (const S of R) { const col = HK_BF[S.bf]; if (S.q.length > 1) { const p = S.q.map(at); g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.strokeStyle = col; g.lineWidth = 3; g.stroke(); } for (const o of S.q) { const p = at(o), r = Math.max(6.5, o[2] * c.k); g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fillStyle = 'rgba(11,14,18,.6)'; g.fill(); g.strokeStyle = col; g.lineWidth = 2.2; g.stroke(); g.beginPath(); g.arc(p[0], p[1], 2.2, 0, 7); g.fillStyle = col; g.fill(); } }
  if (HK.sec && !HK.fly) { g.font = hkFont(12); g.textBaseline = 'middle'; for (const q of HK.sec) { const col = HK_BF[q.S.bf]; if (hyp(q.e[0] - q.x, q.e[1] - q.y) > 12) { g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.e[0], q.e[1]); g.strokeStyle = col; g.globalAlpha = a * 0.7; g.lineWidth = 1; g.stroke(); g.globalAlpha = a; } g.fillStyle = 'rgba(11,14,18,.86)'; g.fillRect(q.lx, q.ly, q.w, q.h); g.fillStyle = col; g.fillRect(q.lx, q.ly, 3, q.h); g.textAlign = 'left'; const n = q.S.n + '　'; g.fillText(n, q.lx + 9, q.ly + q.h / 2 + 0.5); g.fillStyle = '#ece9e1'; g.fillText(q.S.t, q.lx + 9 + g.measureText(n).width, q.ly + q.h / 2 + 0.5); } }
  g.restore();
}
/* 比例尺和指北針（詳情裡地圖會轉，指北針跟着轉） */
function hkScale(g) {
  const c = HK.cam, want = 130 / c.k, p10 = Math.pow(10, Math.floor(Math.log10(want))), n = [5, 2, 1].map(v => v * p10).find(v => v <= want) || p10, w = n * c.k, x = 16, y = HK.vh - 16; g.save(); g.globalAlpha = 0.8; g.strokeStyle = g.fillStyle = '#d9d6c6'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y - 5); g.stroke(); g.font = hkFont(11); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(n >= 1000 ? n / 1000 + ' km' : n + ' m', x + w + 8, y);
  g.translate(x + w + 74, y - 9); g.rotate(c.r); g.beginPath(); g.moveTo(0, -9); g.lineTo(4.5, 6); g.lineTo(0, 3); g.lineTo(-4.5, 6); g.closePath(); g.fillStyle = '#f2c230'; g.fill(); g.restore();
}

/* ---------- 開關和操作 ---------- */
function hkShow(mode) {
  HK.mode = mode; $('menu').classList.add('hk'); const fresh = !HK.on || !$('hkc');
  if (fresh) { HK.on = true; HK.lab = {}; HK.fly = null; HK.hover = '';
    $('scr').innerHTML = '<canvas id="hkc"></canvas><div id="hkl">' + edMaps().map(M => '<button class="hkp" data-a="hk" data-v="' + M.id + '"><i>' + pad2(M.no) + '</i><span></span></button>').join('') + '</div><div id="hkh"></div><div id="hkn"></div><div id="hkd"></div>';
    $('hkl').querySelectorAll('.hkp').forEach(b => { HK.lab[b.dataset.v] = b; b.addEventListener('mouseenter', () => hkHover(b.dataset.v)); b.addEventListener('mouseleave', () => hkHover('')); b.addEventListener('focus', () => hkHover(b.dataset.v)); b.addEventListener('blur', () => hkHover('')); }); hkInput($('hkc')); }
  for (const M of edMaps()) { HK.lab[M.id].lastChild.textContent = L(M.zh, M.en); HK.lab[M.id].classList.toggle('last', M.id === UI.sel.map); }
  hkHead(); hkPanel(); if (fresh) hkSize(); else hkLayout();
}
function hkOff() { if (!HK.on) return; HK.on = false; HK.base = null; HK.fly = null; $('menu').classList.remove('hk'); }
function hkHover(id) { if (HK.hover === id || HK.sel) return; HK.hover = id; for (const M of edMaps()) HK.lab[M.id].classList.toggle('hot', M.id === id); HK.dirty = true; hkNote(); }
/* 左下角：指着的戰場的日期和地點 */
function hkNote() { const el = $('hkcap'), M = HK.hover && mapInfo(HK.hover); if (!el) return; el.innerHTML = M ? '<b>' + L(M.zh, M.en) + '</b>' + M.date + '　' + L(M.placeZh, M.placeEn) : L('點一個地點，看看那裡的街道。滾輪縮放，拖動可以移動地圖。', 'Pick a place to see its streets. Scroll to zoom, drag to move.'); el.classList.toggle('on', !!M); }
function hkHead() {
  const b = (m, zh, en) => '<button class="btn sm' + (HK.mode === m ? ' on' : '') + '" data-a="hkmode" data-v="' + m + '">' + L(zh, en) + '</button>', sw = b('op', '行動模式', 'Operations') + b('sandbox', '沙盒模式', 'Sandbox');
  $('hkh').innerHTML = HK.sel ? '' : '<h1>' + L('選擇戰場', 'CHOOSE A BATTLEFIELD') + '</h1><div class="row">' + sw + '</div><p>' + (HK.mode === 'op' ? L('進攻一方逐區推進，防守一方逐區死守。', 'One side attacks sector by sector; the other holds on to every one.') : L('規則由你定：目標、人數、天色，甚至打不打。', 'Your rules: the objective, the numbers, the sky — even whether anyone fights at all.')) + '</p><p id="hkcap"></p><button class="btn sm" data-a="hkback">← ' + L('返回主頁', 'Main menu') + '</button>';
  $('hkn').innerHTML = HK.sel ? '<button class="btn sm" data-a="hkback">← ' + L('香港地圖', 'Map of Hong Kong') + '</button><button class="btn sm" data-a="hkstep" data-v="-1" aria-label="' + L('上一個戰場', 'Previous battlefield') + '">◀</button><button class="btn sm" data-a="hkstep" data-v="1" aria-label="' + L('下一個戰場', 'Next battlefield') + '">▶</button>' : ''; hkNote();
}
function hkPanel() {
  const el = $('hkd'), on = !!HK.sel; $('scr').classList.toggle('det', on); if (!on) { el.innerHTML = ''; return; } const y = el.firstChild && el.dataset.v === HK.sel + HK.mode ? el.firstChild.scrollTop : 0; el.dataset.v = HK.sel + HK.mode; el.innerHTML = HK.mode === 'op' ? opPanelHTML() : sbPanelHTML(); el.firstChild.scrollTop = y;
}
/* 選了一個戰場：兩種模式共用這個選擇；停留一會就開始在背後下載那張地圖 */
function hkSel(id, quick) {
  if (HK.sel !== id) cancelMapNeed();
  const S = UI.sel, o = SAVE.opt; HK.sel = id; HK.hover = ''; if (id) { S.map = id; if (DLC.on) xStore(); else o.opMap = id; opUse(id); storeSave(); clearTimeout(HK.pre); HK.pre = setTimeout(() => { if (HK.on && HK.sel === id) mapFetch(id); }, 500); } for (const M of edMaps()) { HK.lab[M.id].classList.remove('hot'); HK.lab[M.id].classList.toggle('last', M.id === S.map); }
  HK.sec = null; hkHead(); hkPanel(); hkFly(id ? hkGoal(id) : hkHome(), quick);
}
function hkBack() { if (HK.sel) { const id = HK.sel; UI.mapErr = ''; hkSel(''); HK.lab[id].focus({ preventScroll: true }); } else uiShow('main'); }
const hkNext = d => { const n = edMaps().length, i = edMaps().findIndex(M => M.id === HK.sel); hkSel(edMaps()[(i + d + n) % n].id); };
function hkInput(cv) {
  const pick = (x, y) => { let b = '', bd = 22; for (const M of edMaps()) { const p = hkXY(...hkMark(M).p), d = hyp(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = M.id; } } if (b) return b; const w = hkInv(x, y); for (const M of edMaps()) { const a = -M.geo[2] * Math.PI / 180, dx = w[0] - M.geo[0], dz = w[1] - M.geo[1], X = dx * Math.cos(a) - dz * Math.sin(a), Z = dx * Math.sin(a) + dz * Math.cos(a); if (X > 0 && Z > 0 && X < M.W && Z < M.H) return M.id; } return ''; };
  cv.addEventListener('pointerdown', e => { if (HK.fly || HK.sel) return; HK.drag = { x: e.clientX, y: e.clientY, c: HK.cam, mv: false }; try { cv.setPointerCapture(e.pointerId); } catch (e2) {} });
  cv.addEventListener('pointermove', e => { const D = HK.drag; if (!D) { if (!HK.sel && !HK.fly) { const id = pick(e.clientX, e.clientY); hkHover(id); cv.style.cursor = id ? 'pointer' : 'grab'; } return; } const dx = e.clientX - D.x, dy = e.clientY - D.y; if (!D.mv && hyp(dx, dy) < 5) return; D.mv = true; cv.style.cursor = 'grabbing'; HK.cam = hkClamp(Object.assign({}, D.c, { x: D.c.x - dx / D.c.k, z: D.c.z - dy / D.c.k })); HK.dirty = true; HK.inK = 0.12; });
  const up = e => { const D = HK.drag; HK.drag = null; cv.style.cursor = 'grab'; if (D && !D.mv && e.type === 'pointerup') { const id = pick(e.clientX, e.clientY); if (id) { sfx('ui', 0, 0, 0.6, true); hkSel(id); } } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  $('hkl').parentNode.addEventListener('wheel', e => { if (!HK.on || HK.sel || HK.fly) return; e.preventDefault(); const c = HK.cam, h = hkHome(), k = clamp(c.k * Math.exp(-e.deltaY * 0.0014), h.k, h.k * HKV.max), w = hkInv(e.clientX, e.clientY); HK.cam = hkClamp({ x: w[0] - (e.clientX - c.ox) / k, z: w[1] - (e.clientY - c.oy) / k, k, r: 0, ox: c.ox, oy: c.oy }); HK.dirty = true; HK.inK = 0.16; }, { passive: false });
}
const hkClamp = c => { const h = hkHome(), f = 1 - h.k / c.k, w = (HKV.x1 - HKV.x0) / 2, q = (HKV.z1 - HKV.z0) / 2; c.x = clamp(c.x, h.x - w * f, h.x + w * f); c.z = clamp(c.z, h.z - q * f, h.z + q * f); return c; };
/* 遮罩蓋住選圖畫面時，下載中仍可按 Esc 取消。開始部署後，短暫鎖定選擇，直至進入戰場。 */
const hkCovered = () => HK.on && $('fade').classList.contains('on');
window.addEventListener('keydown', e => {
  if (!HK.on || e.ctrlKey || e.altKey || e.metaKey) return;
  if (hkCovered() && !(e.code === 'Escape' && _need)) return;
  if (e.code === 'Escape') hkBack();
  else if (HK.sel && !HK.fly && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
    e.preventDefault();
    hkNext(e.code === 'ArrowLeft' ? -1 : 1);
  }
});
