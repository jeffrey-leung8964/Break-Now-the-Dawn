/* ==========================================================================
   20XX 中聯辦門外的 Boss：嗜血維尼——一隻圓臉的金黃色毛公仔熊，不知由哪裡找來一件龍袍和一頂紅纓帽
   三招：掟蜂蜜罐（地上留下的蜜糖，誰踩中誰滑倒，不分敵我）、掟包子（一個接一個追着人掟）、泰山壓頂（撲過去，落在哪裡就留在哪裡）
   耐力剩下不到一半就發脾氣：罐和包子都多了，出招也密了。招式的做法見 x55_boss.js
   ========================================================================== */
const XBEAR = { slip: 0.86, leap: 0.75, high: 13, lie: 0.9 };          // slip：踩到蜜糖的範圍（佔半徑幾成）；leap：預告之後多少秒起跳；high：跳多高（米）；lie：落地後躺多少秒
const xRage = (B, D, id) => B.rage ? D.rage[id] : D.moves[id].n;

/* 蜂蜜罐：先瞄準不同的人，人不夠就擲在他們附近 */
XMV.honey_jar = { snd: 'cue2',
  aim(C, B, Q) {
    const n = xRage(B, Q.D, C.id), P = C.P = xBossSpots(n), m = P.length; if (!m) return false;
    for (let k = 0; k < 30 && P.length < n; k++) { const q = P[k % m], a = rnd(0, TAU), r = rnd(3, 6.5), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; if (inPoly(x, z, Q.court) && !bodyHits(x, z, q.y, 0.4)) P.push({ x, y: floorAt(x, z, q.y + 0.3), z, a: rnd(0, TAU) }); }
    B.ang = Math.atan2(P[0].z - B.z, P[0].x - B.x); },
  step(C, B, Q) {
    for (const p of C.P) { for (const u of GS.units) if (Math.abs(u.y - p.y) < 2 && xInRing(u, p.x, p.z, C.M.r)) xBossDmg(C, u, C.M.dmg, 0, 0);
      Q.goo.push({ x: p.x, y: p.y, z: p.z, a: p.a, r: C.M.r, t0: GS.t, end: GS.t + C.M.stay }); if (Q.goo.length > 10) Q.goo.shift(); sfx('pot', p.x, p.z, 1); fxDust(p.x, p.y + 0.3, p.z, 0xe0a326, 9); fxDust(p.x, p.y + 0.3, p.z, 0x9c5a30, 6); } return true; },
  dodge: (C, u) => xApart(u, C.P, C.M.r + 0.4) };
/* 包子：每 gap 秒掟一個，掟向那一刻他站着的地方；每個落地前都有自己的圓圈 */
XMV.bun_toss = { snd: 'cue2',
  aim(C, B, Q) { C.u = xBossPick(B, XB.see); if (!C.u) return false; C.P = []; C.n = xRage(B, Q.D, C.id); },
  step: C => C.P.length >= C.n && C.P.every(p => p.done),
  dodge: (C, u) => xApart(u, C.P.filter(p => !p.done), C.M.r + 0.5) };
function xBuns(Q, C, B) {
  const M = C.M; while (C.P.length < C.n && C.t >= C.P.length * M.gap) { if (!C.u || !xInCourt(C.u)) C.u = xBossPick(B, XB.see); const u = C.u; if (!u) { C.n = C.P.length; break; }
    C.P.push({ x: u.x + (u.vx || 0) * 0.12, y: u.y, z: u.z + (u.vz || 0) * 0.12, a: rnd(0, TAU), t0: C.t, done: false }); B.ang = Math.atan2(u.z - B.z, u.x - B.x); B.act = 'bun'; B.actT = 0; sfx('hurl', B.x, B.z, 0.6); }
  for (const p of C.P) { if (p.done || C.t < p.t0 + M.wind) continue; p.done = true; const hit = new Set(); for (const u of GS.units) if (Math.abs(u.y - p.y) < 2 && xInRing(u, p.x, p.z, M.r)) xBossDmg(C, u, M.dmg, 0, 0, hit);
    sfx('splat', p.x, p.z, 0.7); fxDust(p.x, p.y + 0.2, p.z, 0xf6efe0, 8); for (let k = 0; k < 4; k++) fx(0, p.x + rnd(-0.3, 0.3), p.y + 0.3, p.z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.8, 1.6), rnd(-0.3, 0.3), rnd(0.7, 1.2), 0.3, 1.1, 0xffffff, 0.34, -0.3, 0.6); }
}
/* 泰山壓頂：撲向一個人；落點要在場地裡面，而且站得下 */
XMV.belly_flop = { snd: 'cue2',
  aim(C, B, Q) { const u = xBossPick(B, C.M.reach); if (!u) return false; let P = null; for (let k = 0; k < 12 && !P; k++) { const a = rnd(0, TAU), r = k * 0.35, x = u.x + Math.cos(a) * r, z = u.z + Math.sin(a) * r; if (inPoly(x, z, Q.court) && !bodyHits(x, z, Q.y, 1.1) && spotClear(x, z, Q.y) && Math.abs(floorAt(x, z, Q.y + 0.5) - Q.y) < 0.4) P = { x, y: Q.y, z, a: 0 }; } if (!P) return false; C.P = [P]; C.x0 = B.x; C.z0 = B.z; if (hyp(P.x - B.x, P.z - B.z) > 0.5) B.ang = Math.atan2(P.z - B.z, P.x - B.x); },
  step(C, B, Q, k, first) { const p = C.P[0], M = C.M; if (first) { B.x = B.hx = B.gx = p.x; B.z = B.hz = B.gz = p.z; B.y = Q.y; B.act = 'flat'; B.actT = 0; for (const u of GS.units) if (xInRing(u, p.x, p.z, M.r)) xBossDmg(C, u, M.dmg, 0, 0);
      sfx('splat', p.x, p.z, 1.6); sfx('thud', p.x, p.z, 1.5); fxDust(p.x, Q.y + 0.2, p.z, 0xb9b2a2, 20); GS.shake = Math.max(GS.shake, hyp(PL.x - p.x, PL.z - p.z) < 26 ? 0.6 : 0); } return k >= XBEAR.lie; },
  dodge: (C, u) => C.t < C.M.wind ? xApart(u, C.P, C.M.r + 0.6) : null };

XSET.bear = {
  step(Q) {
    const C = Q.cast, B = Q.list[0]; if (C && C.id === 'bun_toss') xBuns(Q, C, B);
    if (C && C.id === 'belly_flop' && C.t > XBEAR.leap && C.t < C.M.wind) { const q = (C.t - XBEAR.leap) / (C.M.wind - XBEAR.leap), p = C.P[0]; if (!C.up) { C.up = true; sfx('boing', B.x, B.z, 1.2); } B.x = lerp(C.x0, p.x, q); B.z = lerp(C.z0, p.z, q); B.y = Q.y + q * (1 - q) * 4 * XBEAR.high * 0.5; }
    /* 蜜糖：走過就滑倒，那一攤隨即消失；規則和西瓜皮一樣（見 CFG.TRIP） */
    const T = CFG.TRIP; for (let i = Q.goo.length - 1; i >= 0; i--) { const p = Q.goo[i]; let gone = GS.t >= p.end; if (!gone && GS.t - p.t0 > T.safe) for (const u of GS.units) if (u.alive && !u.veh && u.onG && u.spd > T.v && !(u.trip > 0) && !(u.foot > 0) && u.inv <= 0 && Math.abs(u.y - p.y) < 0.6 && hyp(u.x - p.x, u.z - p.z) < p.r * XBEAR.slip) { tripUnit(u); gone = true; break; } if (gone) Q.goo.splice(i, 1); } },
  down(Q, B) { B.y = Q.y; Q.goo.length = 0; },
  clear(Q) { Q.goo.length = 0; Q.list[0].y = Q.y; },
  decals: () => xBearDecals(),
  pose(B, a, k, t, m) {
    m.userData.calm.visible = !B.rage; m.userData.mad.visible = !!B.rage;
    let r0 = 0.1 * Math.sin(t * 2), r1 = 0.1 * Math.sin(t * 2 + 1); const c = Math.cos(B.ang), s = Math.sin(B.ang), lean = (q, up) => { m.rotation.z = -1.42 * q; m.position.x -= c * 1.25 * q; m.position.z -= s * 1.25 * q; m.position.y += up * q; };
    if (B.act === 'honey_jar') r0 = r1 = a < 0.6 ? 2.5 * ease(a / 0.6) : lerp(2.5, -0.5, clamp((a - 0.6) / 0.25, 0, 1)); else if (B.act === 'bun') r1 = lerp(2.4, -0.3, clamp(a / 0.24, 0, 1)); else if (B.act === 'belly_flop') { if (a < XBEAR.leap) { const q = ease(a / XBEAR.leap); m.scale.set(1 + q * 0.08, 1 - q * 0.2, 1 + q * 0.08); r0 = r1 = -0.9 * q; } else { const q = clamp((a - XBEAR.leap) / 0.4, 0, 1); lean(q, 0.75); r0 = r1 = 2.7 * q; } } else if (B.act === 'flat') { const q = 1 - ease(clamp((a - 0.45) / 0.45, 0, 1)); lean(q, 0.75); r0 = r1 = 2.7 * q; const w = Math.max(0, 1 - a / 0.25); m.scale.set(1 - w * 0.24, 1 + w * 0.12, 1 + w * 0.16); }
    return [r0, r1]; }
};

/* ==========================================================================
   外形
   ========================================================================== */
/* 旋轉體：P＝[半徑, 高度, 半徑, 高度, …]，由下至上 */
const xLathe = (P, n, mat) => new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: P.length / 2 }, (q, i) => new THREE.Vector2(P[i * 2], P[i * 2 + 1])), n), mat);
/* 毛絨球：逐個頂點加一點深淺，法線照球面，看上去才是軟的 */
function xPlush(r, col, amp = 0.3) { const g = xPaint(new THREE.SphereGeometry(r, 26, 18), (x, y, z) => { const n = hash2(Math.round(x * 53) + Math.round(y * 47) * 3.7, Math.round(z * 51)), k = 1 - amp * 0.55 + n * amp; return [col[0] * k, col[1] * k, col[2] * k]; }); g.setAttribute('normal', g.attributes.position.clone()); g.normalizeNormals(); return g; }
/* 團龍：正面的龍頭在中間，身軀盤成一圈，尾巴捲起；四隻爪、一對角、鬃毛和長鬚，頭下面一粒火珠。col 身、col2 鰭和爪 */
function xDragon(g, col, col2) {
  g.save(); g.lineCap = g.lineJoin = 'round'; const P = t => { const a = 0.95 + t * 5.5, r = 78 - Math.max(0, t - 0.8) * 60; return [Math.cos(a) * r, Math.sin(a) * r, a]; }, line = (w, c, pts) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); if (pts.length === 6) g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); else g.lineTo(pts[2], pts[3]); g.stroke(); };
  for (const t of [0.12, 0.38, 0.6, 0.84]) { const p = P(t), a = p[2] + (t < 0.5 ? -0.5 : 0.5), c = Math.cos(a), n = Math.sin(a), x = p[0] - c * 30, y = p[1] - n * 30; line(9, col, [p[0], p[1], x, y]); for (const k of [-0.75, -0.25, 0.25, 0.75]) line(4, col2, [x, y, x - Math.cos(a + k) * 13, y - Math.sin(a + k) * 13]); }          // 爪：由身軀伸向圈內
  for (let i = 90; i >= 0; i--) { const p = P(i / 90), w = i > 62 ? 15 - (i - 62) * 0.42 : 15, c = Math.cos(p[2]), n = Math.sin(p[2]); if (i % 4 === 0) { g.fillStyle = col2; g.beginPath(); g.moveTo(p[0] + c * (w - 3) - n * 7, p[1] + n * (w - 3) + c * 7); g.lineTo(p[0] + c * (w + 11), p[1] + n * (w + 11)); g.lineTo(p[0] + c * (w - 3) + n * 7, p[1] + n * (w - 3) - c * 7); g.fill(); } g.fillStyle = col; g.beginPath(); g.arc(p[0], p[1], w, 0, TAU); g.fill(); }
  for (let i = 2; i < 88; i += 3) { const p = P(i / 90), w = i > 62 ? 11 - (i - 62) * 0.36 : 11; g.lineWidth = 2.2; g.strokeStyle = 'rgba(255,232,150,.9)'; g.beginPath(); g.arc(p[0], p[1], Math.max(1, w), p[2] + 1.2, p[2] + 3.4); g.stroke(); }
  { const p = P(1); for (const k of [-0.9, -0.3, 0.3, 0.9]) line(5, col2, [p[0], p[1], p[0] - Math.sin(p[2] + k) * 18, p[1] + Math.cos(p[2] + k) * 18, p[0] - Math.sin(p[2] + k * 1.4) * 28, p[1] + Math.cos(p[2] + k * 1.4) * 28]); }          // 尾巴
  for (let k = 0; k < 13; k++) { const a = Math.PI * (0.86 + k / 12 * 1.28), l = 42 + (k % 2) * 9; line(8, k % 2 ? col2 : '#e2b53a', [Math.cos(a) * 14, -6 + Math.sin(a) * 14, Math.cos(a) * l * 0.8, -6 + Math.sin(a) * l * 0.7, Math.cos(a + (k < 6 ? 0.18 : -0.18)) * l, -6 + Math.sin(a) * l]); }          // 鬃毛
  for (const e of [-1, 1]) { line(7, '#fff0c0', [e * 10, -24, e * 14, -44, e * 26, -56]); line(5, '#fff0c0', [e * 17, -46, e * 24, -44, e * 32, -44]); line(3.4, col2, [e * 13, 8, e * 44, 2, e * 50, 30]); }          // 角、鬚
  g.fillStyle = col; g.beginPath(); g.ellipse(0, -8, 24, 23, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, 9, 17, 13, 0, 0, TAU); g.fill(); g.fillStyle = '#e2b53a'; g.beginPath(); g.ellipse(0, 5, 11, 8, 0, 0, TAU); g.fill(); g.fillStyle = '#3a1410'; for (const e of [-1, 1]) { g.beginPath(); g.arc(e * 5, 4, 2.6, 0, TAU); g.fill(); } g.fillRect(-12, 14, 24, 5); g.fillStyle = '#fff6df'; for (const x of [-9, -3, 3, 9]) { g.beginPath(); g.moveTo(x - 3, 14); g.lineTo(x + 3, 14); g.lineTo(x, 20); g.fill(); }
  for (const e of [-1, 1]) { g.fillStyle = '#fff6df'; g.beginPath(); g.ellipse(e * 11, -10, 7, 6, e * 0.3, 0, TAU); g.fill(); g.fillStyle = '#1b1510'; g.beginPath(); g.arc(e * 10, -9, 3, 0, TAU); g.fill(); line(5, col2, [e * 3, -17, e * 12, -24, e * 22, -17]); }          // 眼和眉
  g.fillStyle = '#e8402c'; g.beginPath(); g.arc(0, 40, 9, 0, TAU); g.fill(); for (let k = 0; k < 5; k++) { const a = Math.PI * (0.1 + k * 0.2); line(4, '#ffd86a', [Math.cos(a) * 12, 40 + Math.sin(a) * 12, Math.cos(a) * 20, 40 + Math.sin(a) * 18]); } g.restore();
}
/* 龍袍的布料。橫向繞身一圈（正面在 1/4 的位置），直向由領口到下襬：雲紋底、前後各一條龍、下襬的海浪和山石 */
const xRobeTex = () => canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#d99a17'; g.fillRect(0, 0, w, h); const r = mulberry(9); g.strokeStyle = 'rgba(255,224,130,.5)'; g.lineWidth = 2.4; for (let i = 0; i < 64; i++) { const x = r() * w, y = r() * h * 0.74; g.beginPath(); g.arc(x, y, 7, 2.6, 6.6); g.arc(x + 12, y, 6, 3.2, 6.8); g.stroke(); }
  for (const x of [0.25, 0.75]) { g.save(); g.translate(x * w, h * 0.42); g.scale(0.78, 1); g.fillStyle = '#b87a0e'; g.beginPath(); g.arc(0, 0, 108, 0, TAU); g.fill(); g.lineWidth = 5; g.strokeStyle = '#f6d470'; g.stroke(); xDragon(g, '#17646f', '#a32c1e'); g.restore(); }
  const y0 = h * 0.74, C = ['#17305e', '#2f6ea6', '#e9e2cc', '#b3261e', '#2c7a5a']; for (let x = -120; x < w + 20; x += 22) for (let k = 0; k < 5; k++) { g.strokeStyle = C[(k + (x / 22 | 0) + 20) % 5]; g.lineWidth = 6; g.beginPath(); g.moveTo(x + k * 4.4, h); g.lineTo(x + k * 4.4 + 62, y0 + 34); g.stroke(); }
  for (let row = 0; row < 3; row++) for (let x = -20 + (row % 2) * 18; x < w + 30; x += 36) for (let k = 0; k < 3; k++) { g.fillStyle = ['#17305e', '#5fa0cc', '#f2ecd8'][k]; g.beginPath(); g.arc(x, y0 + 26 + row * 13, 18 - k * 6, Math.PI, 0); g.fill(); }
  for (const x of [0.25, 0.75]) for (const [d, s, c] of [[-26, 30, '#1f4f48'], [26, 30, '#1f4f48'], [0, 48, '#2c7a5a']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x * w + d - 20, y0 + 52); g.lineTo(x * w + d, y0 + 52 - s); g.lineTo(x * w + d + 20, y0 + 52); g.fill(); }
  g.fillStyle = '#17233f'; g.fillRect(0, h - 16, w, 16); g.fillStyle = '#f6d470'; g.fillRect(0, h - 20, w, 4); });
/* 蜂蜜罐：上了釉的瓦罐，蜜糖沿罐口流下來；lid＝還有沒有蓋布 */
function xJarGeo(b, x, y, z, s) {
  const c = lin(0x8a3f22), c2 = lin(0xa8522e), hn = lin(0xe8a41e), L0 = [[0.12, 0], [0.2, 0.08], [0.225, 0.2], [0.17, 0.33], [0.19, 0.37]]; for (let i = 0; i + 1 < L0.length; i++) b.cyl(x, y + L0[i][1] * s, z, L0[i][0] * s, (L0[i + 1][1] - L0[i][1]) * s, 14, i % 2 ? c2 : c, null, L0[i + 1][0] * s);
  b.cyl(x, y + 0.37 * s, z, 0.165 * s, 0.03 * s, 14, hn, hn); for (let k = 0; k < 5; k++) { const a = k * 1.26 + 0.4, l = [0.2, 0.1, 0.15, 0.08, 0.13][k] * s; b.box(x + Math.cos(a) * 0.19 * s, y + 0.38 * s - l / 2, z + Math.sin(a) * 0.19 * s, 0.05 * s, l, 0.05 * s, -a, hn); }
}
const xJarLabel = () => xText(128, 128, null, [['蜜', 0.5, 0.52, 0.7, '#5a2410', 900]], g => { g.fillStyle = '#f3e3b4'; g.beginPath(); g.moveTo(64, 2); g.lineTo(126, 64); g.lineTo(64, 126); g.lineTo(2, 64); g.fill(); g.strokeStyle = '#8a3f22'; g.lineWidth = 5; g.stroke(); });
function xJar(s) { const g = new THREE.Group(), b = new Batch(); xJarGeo(b, 0, 0, 0, s); g.add(b.mesh(G3.mat.plain)); const m = xPlane(xJarLabel(), 0.24 * s, 0.24 * s); m.position.set(0.228 * s, 0.2 * s, 0); m.rotation.y = Math.PI / 2; g.add(m); return g; }
/* 包子：頂上一圈摺，中間一點紅 */
function xBunGeo(r) { const g = xPaint(new THREE.SphereGeometry(r, 26, 14), (x, y, z) => { const a = Math.atan2(z, x), t = clamp(y / r, 0, 1), f = Math.sin(a * 13 + t * 2.2), w = y < 0 ? 0.94 : 0.98 + f * 0.05 * t, k = t > 0.94 ? [0.66, 0.07, 0.05] : [0.93 * w, 0.88 * w, 0.76 * w], q = 1 + f * 0.05 * Math.sin(t * Math.PI); return [k[0], k[1], k[2], x * q, Math.max(-r * 0.42, y * (0.74 + 0.1 * (1 - t))) + (t > 0.9 ? -0.05 * r : 0), z * q]; }); g.setAttribute('normal', g.attributes.position.clone()); g.normalizeNormals(); return g; }
const xBunMat = () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: 0x55503f });

/* 清朝的紅纓帽：向上翻起的黑絨帽邊、由帽頂垂下來的紅纓、金座紅珠的頂戴，後面拖着一枝花翎。b＝和身體合成一塊的零件 */
function xTopHat(g, b) {
  const y = 2.555, velvet = new THREE.MeshPhongMaterial({ color: 0x17151c, shininess: 30, specular: 0x3a3644, side: THREE.DoubleSide }), silk = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 46, specular: 0x7a2a20 }), gold = lin(0xe9bf4c), hat = new THREE.Group();
  hat.add(xLathe([0.3, 0, 0.4, 0.02, 0.455, 0.12, 0.445, 0.145, 0.4, 0.13, 0.34, 0.08], 32, velvet));
  const cr = xPaint(new THREE.LatheGeometry([[0.425, 0.085], [0.425, 0.16], [0.36, 0.29], [0.235, 0.4], [0.085, 0.465], [0, 0.475]].map(p => new THREE.Vector2(p[0], p[1])), 72), (x, h, z) => { const a = Math.atan2(z, x), n = Math.sin(a * 36) > 0 ? 1 : 0.62, r = hyp(x, z), k = r > 0.02 ? 1 + 0.035 * Math.sin(a * 36) : 1, l = 0.75 + h * 0.6; return [0.7 * n * l, 0.025 * n, 0.032 * n, x * k, h - (r > 0.41 ? 0.035 * (0.5 + 0.5 * Math.sin(a * 23)) : 0), z * k]; }); hat.add(new THREE.Mesh(cr, silk));
  const Q = (px, py, pz, r, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0xffffff })); m.position.set(px, py, pz); hat.add(m); }; Q(0, 0.625, 0, 0.078, 0xb3121a);
  hat.position.set(-0.03, y, 0); hat.rotation.z = 0.06; g.add(hat);
  const by = y + 0.465; b.cyl(-0.05, by, 0, 0.085, 0.03, 14, gold, gold); b.cyl(-0.05, by + 0.03, 0, 0.05, 0.06, 12, gold, gold, 0.07); b.cyl(-0.05, by + 0.225, 0, 0.022, 0.05, 8, gold, gold, 0.004);
  /* 花翎：白玉翎管，墨綠的羽毛一節節向後垂，尾段一隻眼 */
  b.beam([-0.1, by + 0.03, 0], [-0.32, by - 0.02, 0], 0.05, 0.05, lin(0xe6eee2)); const F = [[-0.32, by - 0.02, 0.045], [-0.5, by - 0.09, 0.075], [-0.66, by - 0.22, 0.095], [-0.77, by - 0.38, 0.09], [-0.82, by - 0.52, 0.02]], gr = [0x1f4a3a, 0x24584a, 0x1d5148, 0x2b6a58];
  for (let i = 0; i < 4; i++) { const p = F[i], q = F[i + 1], c = lin(gr[i]), a = [p[0], p[1], -p[2]], d = [p[0], p[1], p[2]], e = [q[0], q[1], q[2]], f = [q[0], q[1], -q[2]]; b.face(a, d, e, f, c); b.face(f, e, d, a, c); }
  for (const [r, c, o] of [[0.062, 0xc99a2e, 0.012], [0.044, 0x2a6fb0, 0.018], [0.022, 0x14203a, 0.024]]) { const c0 = [-0.715 - o * 0.83, by - 0.3 + o * 0.56, 0], P = k => [c0[0] + Math.sin(k) * r * 0.56, c0[1] + Math.sin(k) * r * 0.83, Math.cos(k) * r]; for (let k = 0; k < 12; k += 2) b.face(c0, P((k + 2) / 12 * TAU), P((k + 1) / 12 * TAU), P(k / 12 * TAU), lin(c)); }
}
/* 嗜血維尼 */
xPuppet.bloodthirsty_winnie = function () {
  const g = new THREE.Group(), fur = new THREE.MeshLambertMaterial({ vertexColors: true }), silk = new THREE.MeshPhongMaterial({ map: xRobeTex(), shininess: 40, specular: 0x6b5a2a, side: THREE.DoubleSide }), br = lin(0xe6b04a), lt = lin(0xf8e6b8), pk = lin(0xf0b98e), dk = lin(0x6a4420), navy = lin(0x17233f), gold = lin(0xf0c95a), k = lin(0x14110f), th = lin(0x2a1c10);
  const ball = (r, x, y, z, sx, sy, sz, c, amp) => { const m = new THREE.Mesh(xPlush(r, c, amp), fur); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
  const robe = xLathe([0.86, 0.14, 0.88, 0.22, 0.83, 0.5, 0.82, 0.86, 0.79, 1.16, 0.7, 1.42, 0.52, 1.62, 0.34, 1.74], 36, silk); robe.scale.set(0.94, 1, 1); g.add(robe);
  for (const s of [-1, 1]) ball(0.25, 0.16, 0.15, s * 0.32, 1.25, 0.62, 0.95, br);          // 腳掌
  /* 頭：闊闊的圓臉、兩隻圓耳、短短的嘴 */
  ball(0.6, 0.02, 2.13, 0, 0.92, 0.88, 1.12, br); ball(0.2, 0.5, 1.98, 0, 0.8, 0.72, 1.2, lt); for (const e of [-1, 1]) { ball(0.2, -0.05, 2.46, e * 0.53, 0.6, 1, 1, br); ball(0.125, 0.05, 2.45, e * 0.54, 0.6, 1, 1, pk); }
  const gloss = (r, x, y, z, sx, sy, sz, c, to) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 16), new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0x9a9a9a })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); (to || g).add(m); }, felt = (r, x, y, z, sx, c, to) => { const m = new THREE.Mesh(xPlush(r, lin(c), 0.16), fur); m.position.set(x, y, z); m.scale.set(sx, 0.78, 1); (to || g).add(m); };
  for (const e of [-1, 1]) { gloss(0.088, 0.505, 2.19, e * 0.245, 0.5, 1.08, 0.92, 0x17120f); gloss(0.03, 0.55, 2.228, e * 0.245 - 0.022, 0.5, 1, 1, 0xffffff); gloss(0.014, 0.549, 2.158, e * 0.245 + 0.03, 0.5, 1, 1, 0xffffff); felt(0.09, 0.45, 2.02, e * 0.37, 0.4, 0xef8f7e); }          // 圓眼、眼裡的光、面珠
  gloss(0.074, 0.645, 2.045, 0, 0.6, 0.74, 1.2, 0x2a1a12); gloss(0.02, 0.683, 2.066, -0.022, 0.5, 0.7, 1.3, 0xffffff);          // 鼻
  const b = new Batch(), mx = (y, z) => 0.5 + 0.162 * Math.sqrt(Math.max(0, 1 - ((y - 1.98) / 0.146) ** 2 - (z / 0.242) ** 2)), thread = (P, w) => { for (let i = 0; i + 1 < P.length; i++) b.beam([mx(...P[i]), ...P[i]], [mx(...P[i + 1]), ...P[i + 1]], w, w, th); };
  thread([[2.0, 0], [1.945, 0]], 0.018); for (const e of [-1, 1]) thread([[1.945, 0], [1.922, e * 0.03], [1.915, e * 0.065], [1.93, e * 0.1], [1.958, e * 0.125]], 0.018); gloss(0.036, mx(1.915, 0) - 0.004, 1.9, 0.012, 0.42, 1, 1.05, 0xe8707a);          // 縫出來的笑口，舌頭伸出少少
  for (const [y, z, r, l] of [[1.945, 0.118, 0.02, 0.055], [1.95, 0.15, 0.016, 0.03], [1.94, 0.135, 0.03, 0.02]]) gloss(r, mx(y - l, z), y - l, z, 0.6, Math.max(1, l / r), 1, 0xe8a41e); gloss(0.024, mx(1.86, 0.118), 1.848, 0.118, 0.7, 1.1, 1, 0xe8a41e);          // 嘴角的蜜糖
  /* 眉毛：平時是兩條彎彎的線；發脾氣就變成倒八字，面珠又大又紅 */
  const calm = new THREE.Group(), mad = new THREE.Group(), bc = new Batch(), bm = new Batch(); for (const e of [-1, 1]) { for (const [y0, z0, y1, z1] of [[2.36, 0.17, 2.385, 0.235], [2.385, 0.235, 2.365, 0.3]]) bc.beam([0.5 - z0 * 0.18, y0, e * z0], [0.5 - z1 * 0.18, y1, e * z1], 0.03, 0.026, dk); bm.beam([0.53, 2.3, e * 0.13], [0.45, 2.38, e * 0.34], 0.055, 0.04, dk); felt(0.125, 0.45, 2.02, e * 0.37, 0.5, 0xe2503f, mad); }
  calm.add(bc.mesh(G3.mat.plain)); mad.add(bm.mesh(G3.mat.plain)); mad.visible = false; g.add(calm, mad);
  for (const [x, y, z, sx, sy, sz, c, yaw] of [[0.02, 2.2, 0.655, 0.17, 0.15, 0.05, lin(0x8d6f8a), 0], [-0.53, 2.12, -0.1, 0.05, 0.24, 0.24, lin(0x5f7a5a), 0]]) { b.box(x, y, z, sx, sy, sz, yaw, c); const n = 4; for (let i = 0; i <= n; i++) for (const e of [-1, 1]) if (sz < sx) b.box(x - sx / 2 + sx * i / n, y + e * sy / 2, z + sz / 2 + 0.004, 0.014, 0.06, 0.014, 0, k); else b.box(x - sx / 2 - 0.004, y + e * sy / 2, z - sz / 2 + sz * i / n, 0.014, 0.06, 0.014, 0, k); }          // 頭側和後腦各一塊補丁，縫線外露
  /* 領口、斜襟、腰帶 */
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, e = (i + 1) / 18 * TAU; b.beam([Math.cos(a) * 0.4 * 0.94, 1.72, Math.sin(a) * 0.4], [Math.cos(e) * 0.4 * 0.94, 1.72, Math.sin(e) * 0.4], 0.1, 0.1, navy); b.beam([Math.cos(a) * 0.4 * 0.94, 1.775, Math.sin(a) * 0.4], [Math.cos(e) * 0.4 * 0.94, 1.775, Math.sin(e) * 0.4], 0.11, 0.022, gold); }
  const F = [[0.4, 1.7, 0.02], [0.585, 1.5, -0.2], [0.66, 1.3, -0.4], [0.62, 1.12, -0.56]]; for (let i = 0; i < 3; i++) { b.beam(F[i], F[i + 1], 0.05, 0.1, navy); b.beam([F[i][0] + 0.022, F[i][1] - 0.02, F[i][2] - 0.04], [F[i + 1][0] + 0.022, F[i + 1][1] - 0.02, F[i + 1][2] - 0.04], 0.03, 0.022, gold); }
  xTopHat(g, b);
  g.add(b.mesh(G3.mat.plain));
  /* 手臂：闊袖、袖口、熊掌；左手拿着蜂蜜罐，右手拿着包子 */
  const arm = s => { const a = new THREE.Group(); a.add(xLathe([0.29, -0.62, 0.3, -0.56, 0.25, -0.26, 0.225, -0.02, 0.19, 0.12, 0.1, 0.2, 0, 0.225], 20, silk)); const c = new Batch(); for (let i = 0; i < 14; i++) { const p = i / 14 * TAU, e = (i + 1) / 14 * TAU; c.beam([Math.cos(p) * 0.295, -0.58, Math.sin(p) * 0.295], [Math.cos(e) * 0.295, -0.58, Math.sin(e) * 0.295], 0.05, 0.09, navy); c.beam([Math.cos(p) * 0.305, -0.53, Math.sin(p) * 0.305], [Math.cos(e) * 0.305, -0.53, Math.sin(e) * 0.305], 0.03, 0.02, gold); } a.add(c.mesh(G3.mat.plain));
    const paw = new THREE.Mesh(xPlush(0.19, br), fur); paw.position.set(0.02, -0.74, 0); a.add(paw); if (s < 0) { const j = xJar(1.05); j.position.set(0.24, -0.98, 0); a.add(j); } else { const u = new THREE.Mesh(xBunGeo(0.19), xBunMat()); u.position.set(0.24, -0.76, 0); a.add(u); }
    a.position.set(0.04, 1.5, s * 0.64); a.rotation.x = -s * 0.36; g.add(a); return a; };
  g.userData = { own: true, arms: [arm(-1), arm(1)], calm, mad, glow: null, mat: { emissive: { setHex(h) { fur.emissive.setHex(h); silk.emissive.setHex(h); } } } }; return g;
};

/* ---------- 地上的圓圈、蜜糖，飛行中的罐和包子 ---------- */
const xHoneyTex = () => canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const r = mulberry(23), blob = (R, k, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, q = R * (1 + k * Math.sin(a * 5 + 1) + k * 0.7 * Math.sin(a * 8 + 2)); c.lineTo(w / 2 + Math.cos(a) * q, h / 2 + Math.sin(a) * q); } c.fill(); }; blob(106, 0.09, 'rgba(150,84,8,.9)'); blob(97, 0.09, 'rgba(226,150,20,.94)'); blob(70, 0.12, 'rgba(246,186,52,.85)'); for (let i = 0; i < 9; i++) { const a = r() * TAU, q = 104 + r() * 18; c.beginPath(); c.arc(w / 2 + Math.cos(a) * q, h / 2 + Math.sin(a) * q, 3 + r() * 6, 0, TAU); c.fillStyle = 'rgba(226,150,20,.94)'; c.fill(); }
  c.fillStyle = 'rgba(255,244,206,.9)'; for (const [x, y, a, b2, e] of [[92, 84, 26, 9, -0.6], [150, 150, 13, 5, -0.4], [122, 70, 6, 4, 0]]) { c.beginPath(); c.ellipse(x, y, a, b2, e, 0, TAU); c.fill(); } });
function xBearDecals() {
  const g = xAdd(new THREE.Group()), sq = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mk = (tx, op) => { const m = new THREE.Mesh(sq, new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); m.renderOrder = 5; m.visible = false; g.add(m); return m; }, many = (n, f) => Array.from({ length: n }, f);
  const ring = (rim, icon) => canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.beginPath(); c.arc(128, 128, 118, 0, TAU); c.fillStyle = 'rgba(214,52,30,.3)'; c.fill(); c.lineWidth = 11; c.strokeStyle = rim; c.stroke(); c.setLineDash([16, 13]); c.lineWidth = 4; c.beginPath(); c.arc(128, 128, 98, 0, TAU); c.stroke(); c.setLineDash([]); icon(c); }), fill = canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.beginPath(); c.arc(64, 64, 61, 0, TAU); c.fillStyle = '#fff'; c.fill(); });
  const jar = ring('#ffc23a', c => { c.fillStyle = '#ffd873'; c.beginPath(); c.moveTo(128, 78); c.bezierCurveTo(176, 136, 162, 176, 128, 176); c.bezierCurveTo(94, 176, 80, 136, 128, 78); c.fill(); }), bun = ring('#ffffff', c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 138, 36, Math.PI, 0); c.lineTo(164, 158); c.lineTo(92, 158); c.fill(); c.strokeStyle = 'rgba(180,60,40,.9)'; c.lineWidth = 5; for (const x of [-14, 0, 14]) { c.beginPath(); c.moveTo(128 + x * 0.4, 108); c.lineTo(128 + x, 130); c.stroke(); } }),
    paw = ring('#ff5a34', c => { c.fillStyle = '#ffd24a'; c.beginPath(); c.ellipse(128, 146, 34, 27, 0, 0, TAU); c.fill(); for (const [x, y] of [[88, 112], [113, 88], [143, 88], [168, 112]]) { c.beginPath(); c.arc(x, y, 13, 0, TAU); c.fill(); } }), honey = xHoneyTex(), pair = (tx, col) => { const f = mk(fill, 0.34); f.material.color.setHex(col); return [mk(tx, 0.95), f]; };
  const bg = xBunGeo(0.24), bm = xBunMat(), say = xBossSay(xl(xBossData('hk20xx_12').rage.say)), j0 = xJar(1.3); say.visible = j0.visible = false; g.add(say);
  return { g, draw: xBearDraw, say, jars: many(5, () => pair(jar, 0xffc23a)), buns: many(9, () => pair(bun, 0xffffff)), flop: pair(paw, 0xff7a3a), goo: many(10, () => mk(honey, 0.95)), pots: many(5, () => { const q = j0.clone(); g.add(q); return q; }), rolls: many(9, () => { const q = new THREE.Mesh(bg, bm); q.visible = false; g.add(q); return q; }) };
}
function xBearDraw(Q, C, k) {
  const G = Q.G, t = GS.t, id = C ? C.id : '', B = Q.list[0], spot = (p, e, r, q) => { for (const m of p) m.visible = !!e; if (!e) return; const d = r * 2 * 128 / 118; p[0].position.set(e.x, e.y + 0.07, e.z); p[0].rotation.y = e.a; p[0].scale.set(d, 1, d); p[1].position.set(e.x, e.y + 0.08, e.z); p[1].scale.setScalar(Math.max(0.01, r * 2 * q)); };
  const fly = (m, e, q, top, sp, i) => { m.visible = !!e && q > 0 && q < 1; if (!m.visible) return; const c = Math.cos(B.ang), s = Math.sin(B.ang), x0 = B.x + c * 0.7, z0 = B.z + s * 0.7; m.position.set(lerp(x0, e.x, q), lerp(Q.y + 2.5, e.y + 0.1, q) + Math.sin(q * Math.PI) * top, lerp(z0, e.z, q)); m.rotation.set(t * sp + i, i, t * sp * 0.7); };
  G.jars.forEach((p, i) => spot(p, id === 'honey_jar' && C.P[i], C ? C.M.r : 1, k)); G.pots.forEach((m, i) => fly(m, id === 'honey_jar' && C.P[i], C ? (C.t - 0.65) / (C.M.wind - 0.65) : 0, 4.6, 8, i));
  G.buns.forEach((p, i) => { const e = id === 'bun_toss' && C.P[i], q = e ? (C.t - e.t0) / C.M.wind : 0; spot(p, e && !e.done && e, C ? C.M.r : 1, clamp(q, 0, 1)); fly(G.rolls[i], e && !e.done && e, q, 2.6, 6, i); });
  spot(G.flop, id === 'belly_flop' && C.t < C.M.wind && C.P[0], C ? C.M.r : 1, k);
  G.goo.forEach((m, i) => { const p = Q.goo[i]; m.visible = !!p; if (!p) return; const s = p.r * 2.3 * Math.min(1, (t - p.t0) * 5 + 0.35); m.position.set(p.x, p.y + 0.05 + i * 0.002, p.z); m.rotation.y = p.a; m.scale.set(s, 1, s); m.material.opacity = 0.95 * clamp((p.end - t) / 1.2, 0, 1); });
}
