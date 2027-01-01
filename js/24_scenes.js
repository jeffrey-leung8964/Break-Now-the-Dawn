/* ============================ 各區的特別場景 ============================
   元朗的老婆餅、將軍澳的熄燈和悼念處。物件由地圖設計放好（cityProp），進行中的狀態全部在 GS.sc，每一局重新開始。 */
function sceneStart() { GS.sc = { cakeT: 0, box: null }; if (DLC.on) return xSceneStart(); if (WD.dark) GS.sc.dark = { st: 0, t: 0 }; }
function sceneClear() { const S = GS.sc; if (!S) return; if (S.box) G3.scene.remove(S.box.m); GS.sc = null; }
function sceneTick(dt) { const S = GS.sc; if (!S) return; if (DLC.on) return xTick(dt); if (S.dark) darkTick(S.dark, dt); if (WD.candles) candleTick(dt); if (WD.deco) natDayTick(dt); if (S.box) cakeBoxTick(S.box, dt); }

/* ---------- 元朗：老婆餅 ---------- */
const CAKE = { r: 3.4, heal: 0.25, wait: 40 };          // 離門口多近、回復生命上限的幾成、隔多少秒才有下一盒
function cakeContext(u) {
  for (const p of WD.props) { if (!p.shop || hyp(p.x - u.x, p.z - u.z) > CAKE.r || Math.abs(u.y - p.y) > 2) continue; const w = Math.ceil(GS.sc.cakeT - GS.t);
    return w > 0 ? { k: 'hint', text: L('下一爐老婆餅還要等 ' + w + ' 秒', 'Next batch of wife cakes in ' + w + ' s'), hold: 0, bad: true } : { k: 'cake', text: L(p.zh, p.en), hold: 0, obj: p }; }
  return null;
}
function cakeTake(u) {
  if (u.hp >= maxHp(u)) { logMsg(L('生命值已滿', 'Health is full'), 'warn'); return; }
  const h0 = u.hp; u.hp = Math.min(maxHp(u), h0 + maxHp(u) * CAKE.heal); GS.sc.cakeT = GS.t + CAKE.wait; const n = Math.max(1, Math.round(u.hp - h0));
  logMsg(L('獲得一盒老婆餅', 'Received a box of wife cakes')); logMsg(L('老婆餅　+' + n + ' HP', 'Wife cakes  +' + n + ' HP'), 'good'); sfx('medOpen', u.x, u.z);
  if (!GS.eggs.cake) { GS.eggs.cake = 1; onEgg({ t: 'cake', zh: '我嚟買老婆餅㗎咋', en: 'I\'m Just Here for Wife Cakes' }); }
  if (GS.sc.box) G3.scene.remove(GS.sc.box.m); const m = cakeBoxMesh(); G3.scene.add(m); GS.sc.box = { m, t: 0 };
}
/* 紅底金字的餅盒，蓋子打開，看得見裡面幾件餅 */
function cakeBoxMesh() {
  const b = new Batch(), g = new THREE.Group(), rd = lin(0xb4281f), gd = lin(0xe7c65a), pf = lin(0xe3b36a); b.box(0, 0.035, 0, 0.3, 0.07, 0.22, 0, rd); b.box(0, 0.072, 0, 0.28, 0.006, 0.2, 0, lin(0xf3e9cf));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { b.cyl(-0.09 + i * 0.09, 0.075, -0.045 + k * 0.09, 0.038, 0.026, 9, pf, lin(0xd99a4a), 0.034); b.box(-0.09 + i * 0.09, 0.102, -0.045 + k * 0.09, 0.03, 0.002, 0.004, 0.6, lin(0x8a5a26)); }
  b.face([-0.15, 0.07, -0.11], [0.15, 0.07, -0.11], [0.15, 0.24, -0.2], [-0.15, 0.24, -0.2], rd); b.face([0.15, 0.07, -0.112], [-0.15, 0.07, -0.112], [-0.15, 0.24, -0.202], [0.15, 0.24, -0.202], gd); b.box(0, 0.035, 0.111, 0.2, 0.034, 0.002, 0, gd);
  const m = b.mesh(G3.mat.plain); m.matrixAutoUpdate = true; m.updateMatrix(); g.add(m); return g;
}
function cakeBoxTick(q, dt) { q.t += dt; const c = G3.camera, k = Math.min(1, q.t / 0.25), o = q.t > 1.5 ? (q.t - 1.5) / 0.3 : 0; if (o >= 1 || !PL.alive) { G3.scene.remove(q.m); GS.sc.box = null; return; }
  const cp = Math.cos(CAM.pitch), fx0 = Math.cos(CAM.ang), fz0 = Math.sin(CAM.ang), d = 0.62, y = -0.3 - 0.35 * (1 - k) - 0.4 * o; q.m.position.set(c.position.x + fx0 * d * cp - fz0 * -0.16, c.position.y + y + Math.sin(CAM.pitch) * d, c.position.z + fz0 * d * cp + fx0 * -0.16); q.m.rotation.set(0.35, Math.PI / 2 - CAM.ang + Math.PI, 0, 'YXZ'); q.m.updateMatrixWorld(true); }

/* ---------- 十一國殤大遊行：沿途的國慶裝飾 ----------
   遊行路線＝各防區的據點順着連成的折線。兩旁 lane 米內的街燈各掛一對旗（伸向馬路的是國旗，另一邊是區旗），欄杆每隔一段掛一幅紅底黃字的橫額。
   抗爭者的近戰武器、投擲物、箭、彈珠、火和爆炸都可以把它們弄下來（decoDown）。行動模式每件 pts 分；每拆 per 件，進攻的抗爭者兵力加一份（每隊 16 人為一份）。
   車撞倒街燈、撞爛欄杆，上面的跟着沒有了，不算是誰拆的。
   WD.deco＝{ list：每一件 { x, y, z 中心, y0 地面, ax, az 它伸展的方向, hl, hh 半長、半高, m 它用的實例化網格, i 實例編號, gone }, lamp：街燈編號 → 掛在上面的一件, n：抗爭者拆了多少件, t：多久之後再查一次火 } */
const NATDAY = { lane: 60, y: 3.3, fw: 1.5, fh: 1, gap: 0.15, bw: 5, bh: 0.72, by: 0.6, every: 2, pts: 25, per: 3, words: ['熱烈慶祝中華人民共和國成立七十周年', '慶祝國慶七十周年'] };
function natDayBuild(M) {
  const N = NATDAY, pts = OPS[M.id].S.map(s => s.o[0]), root = WD.root, list = [], lamp = new Map();
  const off = (x, z) => { let b = 1e9; for (let i = 0; i + 1 < pts.length; i++) { const ax = pts[i][0], az = pts[i][1], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); b = Math.min(b, hyp(x - ax - dx * t, z - az - dz * t)); } return b; };
  const inst = (geo, mat, n, own) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.userData.own = own; root.add(m); return m; }, mt = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const L = []; WD.lamps.forEach((l, i) => { if (off(l[0], l[2]) < N.lane) L.push(i); });
  if (L.length) {            // 旗：橫杆穿過燈柱，和燈臂同一個方向；布只有一層，背面看是反的，和真旗一樣
    const cx = N.gap + N.fw / 2, cloth = k => new THREE.MeshBasicMaterial({ map: flagTex(k), side: THREE.DoubleSide }), rod = new Batch(); rod.box(0, N.y + N.fh / 2 + 0.03, 0, cx * 2 + N.fw, 0.04, 0.04, 0, lin(0x7d8488));
    const ms = [inst(new THREE.PlaneGeometry(N.fw, N.fh).rotateY(Math.PI).translate(-cx, N.y, 0), cloth('prc'), L.length, true), inst(new THREE.PlaneGeometry(N.fw, N.fh).translate(cx, N.y, 0), cloth('hksar'), L.length, true), inst(rod.mesh(G3.mat.plain).geometry, G3.mat.plainI, L.length, false)];
    L.forEach((li, i) => { const l = WD.lamps[li]; q.setFromAxisAngle(up, l[3]); mt.compose(v.set(l[0], l[1], l[2]), q, one); for (const m of ms) m.setMatrixAt(i, mt);
      const d = { x: l[0], y: l[1] + N.y, z: l[2], y0: l[1], ax: Math.cos(l[3]), az: -Math.sin(l[3]), hl: cx + N.fw / 2, hh: N.fh / 2, m: ms, i, gone: false }; list.push(d); lamp.set(li, d); }); }
  const R = [], fr = WD.frail.filter(e => e.k === 'rail'); let k = 0; WD.rails.forEach((r, j) => { if (off(r[0], r[1]) < N.lane && k++ % N.every === 0) R.push(j); });
  if (R.length) {            // 橫額：欄杆兩面各一幅，字都是正的；幾款字句畫在同一張貼圖上，一款一行
    const W = N.words.length, CJK = '"PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif', tex = canvasTex(1024, 148 * W, (g, w) => { g.textAlign = 'center'; g.textBaseline = 'middle';
      N.words.forEach((s, i) => { const y = i * 148, fs = Math.min(100, Math.floor((w - 90) / s.length)); g.fillStyle = '#c8102e'; g.fillRect(0, y, w, 148); g.fillStyle = '#ffde00'; g.fillRect(0, y + 8, w, 4); g.fillRect(0, y + 136, w, 4); g.font = '900 ' + fs + 'px ' + CJK; g.fillText(s, w / 2, y + 77, w - 60); }); });
    const x = N.bw / 2, lo = N.by - N.bh / 2, hi = N.by + N.bh / 2, geo = i => { const g = new THREE.BufferGeometry(), v0 = 1 - (i + 1) / W, v1 = 1 - i / W;
      g.setAttribute('position', new THREE.Float32BufferAttribute([-x, lo, 0.06, x, lo, 0.06, x, hi, 0.06, -x, hi, 0.06, x, lo, -0.06, -x, lo, -0.06, -x, hi, -0.06, x, hi, -0.06], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, v0, 1, v0, 1, v1, 0, v1, 0, v0, 1, v0, 1, v1, 0, v1], 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g; };
    const mat = new THREE.MeshBasicMaterial({ map: tex }), ms = N.words.map((s, i) => inst(geo(i), mat, Math.ceil(R.length / W), i === 0));
    R.forEach((rj, n) => { const r = WD.rails[rj], y0 = WD.yT(r[0], r[1]), m = ms[n % W], i = (n / W) | 0; q.setFromAxisAngle(up, r[2]); mt.compose(v.set(r[0], y0, r[1]), q, one); m.setMatrixAt(i, mt);
      const d = { x: r[0], y: y0 + N.by, z: r[1], y0, ax: Math.cos(r[2]), az: -Math.sin(r[2]), hl: x, hh: N.bh / 2, m: [m], i, gone: false }; list.push(d); if (fr.length === WD.rails.length) fr[rj].hit = () => decoDown(d); });
    ms.forEach((m, i) => { m.count = Math.ceil((R.length - i) / W); }); }
  WD.deco = { list, lamp, n: 0, t: 0 };
}
/* d 上面最接近 (x, z) 的一點，離 (x, z) 多遠（只看水平） */
const decoDist = (d, x, z) => { const t = clamp((x - d.x) * d.ax + (z - d.z) * d.az, -d.hl, d.hl); return hyp(d.x + d.ax * t - x, d.z + d.az * t - z); };
/* 飛行物到了 (x, y, z)：穿過哪一件（沒有就是 null） */
function decoAt(x, y, z) {
  for (const d of WD.deco.list) { if (d.gone || Math.abs(y - d.y) > d.hh + 0.3) continue; const dx = x - d.x, dz = z - d.z; if (Math.abs(dx * d.ax + dz * d.az) < d.hl + 0.3 && Math.abs(dz * d.ax - dx * d.az) < 0.45) return d; }
  return null;
}
/* u 揮一下近戰武器（W）夠得着的一件：要面向它、站在同一層；旗掛得高，走到它下面才打得到 */
function decoSwing(u, W) {
  const ca = Math.cos(u.ang), sa = Math.sin(u.ang); let best = null, bd = 1e9;
  for (const d of WD.deco.list) { if (d.gone || Math.abs(d.y0 - u.y) > 1.5) continue; const t = clamp((u.x - d.x) * d.ax + (u.z - d.z) * d.az, -d.hl, d.hl), px = d.x + d.ax * t - u.x, pz = d.z + d.az * t - u.z, l = hyp(px, pz);
    if (l < bd && l < (d.y - d.y0 > 2 ? 1.8 : W.range + 0.3) && (l < 0.5 || (px * ca + pz * sa) / l > 0.5)) { bd = l; best = d; } }
  return best;
}
/* 爆炸：r 米內的都炸掉 */
function decoBlast(x, y, z, r, own) { for (const d of WD.deco.list) if (!d.gone && hyp(decoDist(d, x, z), d.y - y) < r) decoDown(d, own, true); }
/* 火（汽油彈的火、燃燒的雜物）燒到的都燒掉：每四分之一秒查一次。玩家是抗爭者、第一次走近其中一件：提示一次 */
function natDayTick(dt) {
  const D = WD.deco, u = PL; if ((D.t -= dt) > 0) return; D.t = 0.25;
  if (!UI.decoHint && u.isP && u.alive && u.side === 'prot' && !u.veh && D.list.some(d => !d.gone && Math.abs(d.y0 - u.y) < 2.5 && decoDist(d, u.x, u.z) < 9)) { UI.decoHint = true; const k = GS.op ? GS.op.K.per / 16 : 0;
    logMsg(GS.op ? L('街上的國慶旗和橫額可以拆：每件 ' + NATDAY.pts + ' 分，每拆' + cnNum(NATDAY.per) + '件兵力 +' + k, 'The National Day flags and banners can be torn down: ' + NATDAY.pts + ' points each, and every ' + NATDAY.per + ' add ' + k + (k > 1 ? ' tickets' : ' ticket')) : L('街上的國慶旗和橫額可以拆下來', 'The National Day flags and banners can be torn down'), 'good', 7000); }
  const burn = (o, own) => { for (const d of D.list) if (!d.gone && Math.abs(d.y0 - o.y) < 2.5 && decoDist(d, o.x, o.z) < o.r) decoDown(d, own, true); };
  for (const o of GS.zones) if (o.type === 'fire' && !(o.off > GS.t)) burn(o, o.own); for (const b of GS.barrs) if (b.type === 'fire') burn(b, b.own);
}
const _dz = new THREE.Matrix4().makeScale(0, 0, 0);
/* 一件裝飾給弄下來。by＝誰做的：抗爭者才有獎勵，不填（給車撞掉）就不算數；burn＝是燒掉、炸掉的 */
function decoDown(d, by, burn) {
  if (d.gone) return; d.gone = true; for (const m of d.m) { m.setMatrixAt(d.i, _dz); m.instanceMatrix.needsUpdate = true; }
  sfx('whip', d.x, d.z, 0.8); fxDust(d.x, d.y, d.z, 0xc8102e, 5);
  for (let k = 0, n = Math.max(2, Math.round(8 * FX.rate)); k < n; k++) { const t = rnd(-d.hl, d.hl), x = d.x + d.ax * t, y = d.y + rnd(-d.hh, d.hh), z = d.z + d.az * t;
    if (burn && k & 1) fx(1, x, y, z, rnd(-0.5, 0.5), rnd(0.6, 1.8), rnd(-0.5, 0.5), rnd(0.3, 0.6), 0.45, 0.1, 0xff8a30, 0.9); else fx(0, x, y, z, rnd(-1.4, 1.4), rnd(-0.2, 1.4), rnd(-1.4, 1.4), rnd(0.6, 1.1), rnd(0.08, 0.15), 0.07, burn ? 0x2b2623 : k & 2 ? 0xffde00 : 0xde2910, 1, 7, 1.2); }
  if (!by || by.side !== 'prot' || by.dummy || GS.over) return; const D = WD.deco, op = GS.op; D.n++; if (!op) return;
  opScore(by, NATDAY.pts, '拆下國慶裝飾', 'National Day decoration torn down');
  if (OPDEF.att !== 'prot' || D.n % NATDAY.per || op.tickets <= 0 || op.ot >= 0) return;          // 兵力已經耗盡（最後一搏）就不再補
  const k = op.K.per / 16, mine = GS.side === 'prot'; op.tickets += k;
  logMsg(mine ? L('又拆了' + cnNum(NATDAY.per) + '件國慶裝飾：兵力 +' + k, 'Another ' + NATDAY.per + ' National Day decorations are down: +' + k + (k > 1 ? ' tickets' : ' ticket')) : L('抗爭者又拆了' + cnNum(NATDAY.per) + '件國慶裝飾：對方兵力 +' + k, 'The protesters tore down another ' + NATDAY.per + ' National Day decorations: +' + k + (k > 1 ? ' tickets' : ' ticket') + ' for them'), mine ? 'good' : 'warn');
}

/* ---------- 將軍澳：街燈熄滅 ----------
   路邊一個電箱短路：先是火花和一下爆響，跟着冒火、冒煙，附近一段街燈（燈頭、地上那圈光）同時熄滅。窗燈、車頭燈、火光、燭光和其他街道不受影響。
   行動模式在第二個戰場開始之後、玩家走近時發生；沙盒在玩家第一次走到這一段路時發生。一局一次。 */
const DARK = { r: 92, near: 95, tour: 46, wait: 28, spark: 2.4, fire: 26, smoke: 70 };          // 多少米以內的街燈熄滅；行動模式離多近就發生、沙盒離多近；最多等多少秒；火花、火、煙各多少秒
cityProp.ebox = (M, p) => { const B = WD.B.plain, yaw = Math.atan2(p.f[0], p.f[1]), q = (a, b) => [p.x + Math.cos(yaw) * a + Math.sin(yaw) * b, p.z - Math.sin(yaw) * a + Math.cos(yaw) * b]; B.box(p.x, 0.1, p.z, 1.5, 0.2, 0.66, yaw, lin(0x9b988e)); B.box(p.x, 0.9, p.z, 1.34, 1.4, 0.5, yaw, lin(0x8f9a96), lin(0xa7aeab));
  for (const a of [-0.33, 0.33]) { const d = q(a, 0.26); B.box(d[0], 0.9, d[1], 0.6, 1.26, 0.02, yaw, lin(0x9da7a3)); const h = q(a * 0.3, 0.28); B.box(h[0], 0.95, h[1], 0.04, 0.16, 0.03, yaw, lin(0x3a4044)); } setSlabBox(p.x, p.z, 1.34, 0.5, yaw, 0, 1.6, 1.34, 1.05); WD.dark = { x: p.x, z: p.z }; };
function darkTick(S, dt) {
  const E = WD.dark, d = PL.alive ? hyp(PL.x - E.x, PL.z - E.z) : 1e9;
  if (S.st === 0) { if (GS.over) return; if (GS.op) { if (GS.op.bf < 1) return; S.t += dt; if (d > DARK.near && S.t < DARK.wait) return; } else if (d > DARK.tour) return; S.st = 1; S.t = 0; S.k = 0; sfx('spark', E.x, E.z); return; }
  if (S.st === 3) return; S.t += dt; S.k = (S.k || 0) - dt;
  if (S.t < DARK.spark && S.k <= 0) { S.k = 0.09; for (let k = 0; k < 9; k++) fx(1, E.x + rnd(-0.5, 0.5), rnd(0.7, 1.6), E.z + rnd(-0.3, 0.3), rnd(-3.4, 3.4), rnd(1.5, 5.5), rnd(-3.4, 3.4), rnd(0.25, 0.6), 0.09, 0.02, k % 3 ? 0xffe39a : 0xcfe6ff, 1, 9, 0.6); fx(1, E.x, 1.3, E.z, 0, 0, 0, 0.1, 2.2, 3.4, 0xcfe0ff, 0.75); if (Math.random() < 0.2) sfx('spark', E.x, E.z, 0.7); }
  if (S.st === 1 && S.t > 1.1) { S.st = 2; lampsOut(E.x, E.z, DARK.r); sfx('boom', E.x, E.z, 0.35); logMsg(L('附近一段街燈熄滅了。', 'A stretch of streetlights has gone dark.'), 'warn'); }
  if (S.t > 1 && S.k <= 0 && S.t < DARK.smoke) { S.k = 0.12; if (S.t < DARK.fire) { const f = 1 - S.t / DARK.fire; for (let k = 0; k < 3; k++) fx(1, E.x + rnd(-0.45, 0.45), rnd(0.9, 1.7), E.z + rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(1.1, 2.4), rnd(-0.2, 0.2), rnd(0.35, 0.7), 0.5 * f + 0.2, 0.08, k ? 0xff9a3c : 0xffd37a, 0.85); }
    fx(0, E.x + rnd(-0.3, 0.3), 1.9, E.z + rnd(-0.3, 0.3), rnd(-0.2, 0.4), rnd(1.2, 2.1), rnd(-0.2, 0.3), rnd(2.6, 4.2), 0.5, 2.6, 0x2d2e31, 0.34 * (1 - S.t / DARK.smoke) + 0.05, -0.1, 0.3); }
  if (S.t >= DARK.smoke) S.st = 3;
}
/* 把 (x, z) 四周 r 米以內的街燈關掉：燈頭的亮面和地上的光縮成零，換上一個不發光的燈罩 */
function lampsOut(x, z, r) {
  const P = WD.poles, ms = P.mesh[2]; if (!ms) return; const L0 = WD.lamps, on = []; L0.forEach((l, i) => { if (hyp(l[0] - x, l[2] - z) < r) on.push(i); }); if (!on.length) return; const zero = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4(), b = new Batch(); b.box(-2.3, 8.45, 0, 0.8, 0.14, 0.34, 0, lin(0x55595c));
  const h = new THREE.InstancedMesh(b.mesh(G3.mat.plain).geometry, G3.mat.plainI, on.length); on.forEach((i, k) => { ms[1].getMatrixAt(i, m); h.setMatrixAt(k, m); ms[1].setMatrixAt(i, zero); ms[2].setMatrixAt(i, zero); P.off = P.off || new Set(); P.off.add(i); }); h.instanceMatrix.needsUpdate = ms[1].instanceMatrix.needsUpdate = ms[2].instanceMatrix.needsUpdate = true; h.frustumCulled = false; WD.root.add(h); P.offMesh = [h, on];
}

/* ---------- 將軍澳：悼念處 ----------
   停車場外牆前面：連儂牆、紙鶴、銘文、一排白花；對着馬路的欄杆下面是一列燭光。沒有得分，也不會被破壞。花前面有矮欄，人和車都走不進去。 */
cityProp.memorial = (M, p) => {
  const f = cityFace(M, p.x, p.z, p.f), B = WD.B.plain, G = WD.B.glow, V = new Batch(), h2 = (a, b) => hash2(a * 1.37 + 3, b * 2.11 + 7), s0 = clamp((p.x - f.a[0]) * f.ux + (p.z - f.a[1]) * f.uz, 13, f.L - 13), at = (a, b) => f.on(s0 + a, b), C = lin, gold = [];
  WD.candles = []; const flame = (x, z, y, h) => { V.cyl(x, y, z, 0.045, h, 5, C(0xf1ead8)); G.box(x, y + h + 0.055, z, 0.03, 0.09, 0.03, 0.6, C(0xffc86a)); WD.candles.push([x, y + h + 0.06, z]); };
  /* 連儂牆：便利貼一張貼一張，中間留一塊黑布寫字 */
  const pal = [0xf6f3e6, 0xf3ec9a, 0xf4c6d2, 0xbfdff0, 0xcfe9bd, 0xf6d9ae].map(C); for (let i = 0; i < 62; i++) for (let k = 0; k < 9; k++) { if (h2(i, k) < 0.16 || (Math.abs(i - 30.5) < 12 && k > 1 && k < 8)) continue; const q = at(-10.6 + i * 0.345 + (h2(k, i) - 0.5) * 0.08, 0.06); V.box(q[0], 0.95 + k * 0.215 + (h2(i + 9, k) - 0.5) * 0.05, q[1], 0.19, 0.19, 0.02, f.yaw, pal[(h2(i, k + 20) * 6) | 0]); }
  f.slab(s0, 0.05, 1.98, 8.5, 1.5, 0.03, C(0x1c1d20));
  const tx = canvasTex(1024, 180, (g, w, h) => { g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3f1ea'; g.font = '700 62px ' + CITYFONT; g.fillText('悼念周梓樂　2019 年 11 月 8 日', w / 2, 66, w - 60); g.font = '500 34px Georgia, "Times New Roman", serif'; g.fillStyle = '#d9d6cb'; g.fillText('In Memory of Chow Tsz-lok · 8 November 2019', w / 2, 132, w - 90); });
  { const m = texQuad(tx, 8.2, 1.44, { side: THREE.FrontSide }), q = at(0, 0.09); m.position.set(q[0], 1.98, q[1]); m.rotation.y = Math.atan2(f.nx, f.nz); WD.root.add(m); }
  /* 手寫的字條：夾在兩旁 */
  const NOTE = ['永遠懷念', '一路走好', '願你安息', '我們記得', 'Rest in peace', '不會忘記', '我們會好好的', 'You are missed']; const nt = canvasTex(1024, 128, g => { for (let k = 0; k < 8; k++) { g.fillStyle = ['#fbf8ec', '#f6efb0', '#f7d5de', '#d4e9f4'][k % 4]; g.fillRect(k * 128 + 3, 3, 122, 122); g.save(); g.translate(k * 128 + 64, 64); g.rotate((k % 3 - 1) * 0.05); g.fillStyle = '#2c2b33'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '30px ' + FLAG_CJK; const t = NOTE[k]; if (t.length > 5) { const c = /[a-z]/i.test(t) ? t.lastIndexOf(' ') : 3; g.fillText(t.slice(0, c), 0, -17, 112); g.fillText(t.slice(c).trim(), 0, 19, 112); } else g.fillText(t, 0, 0, 112); g.restore(); } });
  { const nb = new Batch(); for (let k = 0; k < 16; k++) { const a = (k < 8 ? -9.9 + k * 0.62 : 5.6 + (k - 8) * 0.62), y = 1.3 + (k % 3) * 0.5, u0 = (k % 8) / 8, A = at(a - 0.21, 0.1), D = at(a + 0.21, 0.1); nb.face([D[0], y - 0.21, D[1]], [A[0], y - 0.21, A[1]], [A[0], y + 0.21, A[1]], [D[0], y + 0.21, D[1]], [1, 1, 1], [u0, 0, u0 + 0.125, 0, u0 + 0.125, 1, u0, 1]); } const m = nb.mesh(new THREE.MeshBasicMaterial({ map: nt, color: 0xd8d4ca })); m.userData.own = true; WD.root.add(m); }
  /* 紙鶴：一串串由牆頂垂下來 */
  for (let i = 0; i < 44; i++) { const a = -10.8 + i * 0.5, L = 0.7 + h2(i, 5) * 1.0, t = at(a, 0.3); V.box(t[0], 3.3 - L / 2, t[1], 0.008, L, 0.008, 0, C(0xcac6b8)); for (let k = 0; k * 0.2 < L; k++) { const y = 3.2 - k * 0.2, r = h2(i, k + 40) * TAU, c = Math.cos(r) * 0.085, s = Math.sin(r) * 0.085, col = pal[(h2(i + 3, k) * 6) | 0]; for (const e of [1, -1]) { V.face([t[0], y, t[1]], [t[0] + c + s * 0.4 * e, y + 0.06, t[1] + s - c * 0.4 * e], [t[0] + c * 0.2, y + 0.015, t[1] + s * 0.2], [t[0], y, t[1]], col); V.face([t[0], y, t[1]], [t[0] - c - s * 0.4 * e, y + 0.06, t[1] - s + c * 0.4 * e], [t[0] - c * 0.2, y + 0.015, t[1] - s * 0.2], [t[0], y, t[1]], col); } } }
  /* 花：白菊和白玫瑰，一束束靠着牆腳，前面擺滿蠟燭 */
  const wh = C(0xf4f3ee), gn = C(0x4d7a4a); for (let i = 0; i < 150; i++) { const a = -10.6 + h2(i, 60) * 21.2, b = 0.35 + h2(i, 61) * 0.95, q = at(a, b), h = 0.26 + h2(i, 62) * 0.3 + (1.3 - b) * 0.16, n = 3 + ((h2(i, 63) * 4) | 0); for (let k = 0; k < n; k++) { const x = q[0] + (h2(i, k + 70) - 0.5) * 0.26, z = q[1] + (h2(i, k + 80) - 0.5) * 0.26, y = h + (h2(i, k + 90) - 0.5) * 0.12; V.cyl(x, 0, z, 0.012, y, 3, gn); V.cyl(x, y - 0.01, z, 0.03, 0.06, 5, wh, C(0xfbf6dc), 0.065); } if (i % 3 === 0) V.cyl(q[0], 0, q[1], 0.05, h * 0.75, 5, C([0xe9e6da, 0xb9c7cf, 0xd9cdb4][(i / 3 | 0) % 3]), null, 0.13); }
  for (let i = 0; i < 64; i++) { const q = at(-10.6 + i * 0.337, 1.5 + (h2(i, 101) - 0.5) * 0.24); flame(q[0], q[1], 0, 0.09 + h2(i, 102) * 0.16); if (i % 6 === 0) gold.push([q[0], q[1], 2.5]); }
  /* 花前的矮欄：人和車都走不進去 */
  { const q = at(0, 1.86), n = 12; for (const y of [0.44, 0.2]) B.box(q[0], y, q[1], 22, 0.035, 0.035, f.yaw, C(0x9aa0a2)); for (let k = 0; k <= n; k++) { const e = at(-11 + 22 * k / n, 1.86); B.box(e[0], 0.23, e[1], 0.04, 0.46, 0.04, f.yaw, C(0x9aa0a2)); } addRail(boxPts(q[0], q[1], 22, THIN, f.yaw), 1.1, true); for (const e of [-11, 11]) { const v = at(e, 1); addRail(boxPts(v[0], v[1], THIN, 1.8, f.yaw), 1.1, true); }
    const z0 = at(0, 0.95); fillPoly(boxPts(z0[0], z0[1], 22.4, 2.1, f.yaw), (ix, iz) => { const c = iz * WD.GW + ix; WD.sh.flag[c] |= 1; if (!WD.block[c]) WD.block[c] = 2; }); }
  /* 對出路邊的欄杆：每一段的腳下都排着燭光 */
  WD.rails.forEach((r, j) => { const dx = r[0] - f.a[0], dz = r[1] - f.a[1], a = dx * f.ux + dz * f.uz - s0, b = dx * f.nx + dz * f.nz; if (Math.abs(a) > 40 || b < 4 || b > 18) return; const c = Math.cos(r[2]), s = Math.sin(r[2]); for (let i = 0; i < 15; i++) { if (h2(i, j + 111) < 0.12) continue; const t = -2.6 + i * 0.37, o = 0.24 + h2(j, i + 113) * 0.12; flame(r[0] + c * t - f.nx * o, r[1] - s * t - f.nz * o, 0, 0.08 + h2(i, j + 112) * 0.16); } for (const t of [-1.8, 0, 1.8]) gold.push([r[0] + c * t - f.nx * 0.4, r[1] - s * t - f.nz * 0.4, 1.9]); });
  /* 燭光照在地上的一片暖色：和街燈的光圈同一種畫法，但不歸街燈管 */
  { const g = new THREE.InstancedMesh(discGeo(4, -1), G3.mat.candle, gold.length), mt = new THREE.Matrix4(); gold.forEach((q, i) => g.setMatrixAt(i, onGround(mt, q[0], q[1], q[2]))); g.frustumCulled = false; g.renderOrder = 4; WD.root.add(g); }
  WD.root.add(V.mesh(G3.mat.vigil)); cityNoCar(at(0, 4)[0], at(0, 4)[1], 30, 9, f.yaw); WD.memorial = { x: at(0, 3)[0], z: at(0, 3)[1] };
};
/* 近處的燭火：隨機選幾枝，火苗輕輕跳一下 */
function candleTick(dt) { const S = GS.sc; S.cd = (S.cd || 0) - dt; if (S.cd > 0 || !WD.memorial) return; S.cd = 0.07; const c = G3.camera.position; if (hyp(c.x - WD.memorial.x, c.z - WD.memorial.z) > 60) return; for (let k = 0; k < 3; k++) { const q = WD.candles[(Math.random() * WD.candles.length) | 0]; fx(1, q[0], q[1] + 0.02, q[2], rnd(-0.03, 0.03), rnd(0.12, 0.26), rnd(-0.03, 0.03), rnd(0.25, 0.45), 0.13, 0.03, 0xffb552, 0.5); } }
