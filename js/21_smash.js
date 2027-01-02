/* ==========================================================================
   4a. 車撞在路上的東西上：撞爛擺設、推開殘骸和停着的車
   ========================================================================== */
/* 車分三級：輕（的士、小巴、警車、悍馬）、重（裝甲車、水炮車、軍用貨車：C.crush 或者 C.heavy）、坦克（v.tank，甚麼都輾得過，見 x22_tank.js） */
const heavyVeh = C => !!(C.crush || C.heavy);
/* 車身碰到了撞得爛的擺設，而且車速夠：撞爛它，車慢下來、受一點損。回傳有沒有撞爛甚麼。(dx, dz)＝車去的方向 */
function smashHit(v, C, dx, dz) {
  const sp = Math.abs(v.spd), h = heavyVeh(C) ? 1 : 0; let n = 0;
  frailNear(v.x, v.z, C.len, f => { const K = FRAIL[f.k]; if (sp < K.v[h] || !frailOn(v, f)) return; frailBreak(f, dx, dz, v); n++;
    v.spd *= Math.max(0.35, 1 - (1 - K.drag) * (h ? 2.5 : 5)); v.bump = 0.3; hurtVeh(v, K.hit * (h ? 0.3 : 1), null); if (v.drv && v.drv.isP) GS.shake = Math.max(GS.shake, K.jolt); });
  return n > 0;
}
/* 沒有碰撞的小牌（只有位置）：車駛過就撞倒，幾乎不會慢下來 */
function smashLoose(v, C) { const d = v.spd < 0 ? -1 : 1; frailNear(v.x, v.z, C.len, f => { if (f.pt && !f.o.length && frailOn(v, f)) frailBreak(f, Math.cos(v.ang) * d, Math.sin(v.ang) * d, v); }); }
/* 重型車頂着一堆殘骸，或者一部沒有人的車：慢慢推開它（mv＝這一步走多遠，有正負）。推去的地方有牆、有別的東西就推不動。回傳推不推得動 */
function vehShove(v, C, c, s, mv) {
  const sg = mv < 0 ? -1 : 1, fx0 = v.x + c * sg * C.len / 2, fz0 = v.z + s * sg * C.len / 2; let q = null, len = 0, wid = 0, ang = 0;
  const at = (o, l, w, a) => { const ca = Math.cos(a), sa = Math.sin(a); for (let i = -1; i <= 1; i++) { const x = fx0 - s * i * C.wid * 0.42 + c * sg * 0.35, z = fz0 + c * i * C.wid * 0.42 + s * sg * 0.35, dx = x - o.x, dz = z - o.z; if (Math.abs(dx * ca + dz * sa) < l / 2 + 0.15 && Math.abs(dz * ca - dx * sa) < w / 2 + 0.15) return true; } return false; };
  for (const b of GS.barrs) if (b.type === 'wreck' && !b.flat && Math.abs(b.y - v.y) < 2 && at(b, (b.hl + b.r) * 2, b.r * 2, b.ang + Math.PI / 2)) { q = b; len = (b.hl + b.r) * 2; wid = b.r * 2; ang = b.ang + Math.PI / 2; break; }
  if (!q) for (const o of GS.vehs) { const O = CFG.VEH[o.kind]; if (o !== v && !o.dead && !o.drv && !o.tank && Math.abs(o.y - v.y) < 2 && at(o, O.len, O.wid, o.ang)) { q = o; len = O.len; wid = O.wid; ang = o.ang; break; } }
  if (!q) return false;
  const nx = q.x + c * mv, nz = q.z + s * mv, ca = Math.cos(ang), sa = Math.sin(ang), fl = floorAt(q.x, q.z, q.y + 0.5);
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const x = nx + ca * i * len / 4 - sa * j * wid / 2, z = nz + sa * i * len / 4 + ca * j * wid / 2, dx = x - q.x, dz = z - q.z; if (dx * c * sg + dz * s * sg < 0) continue;          // 只看被推去的那一邊
    const y = floorAt(x, z, q.y + 0.5); if (Math.abs(y - fl) > 0.7 || blockedAt(x, z, y) || WD.nov[cellOf(x, z)] || poleNear(x, z, y, 0.1) >= 0) return false;
    for (const b of GS.barrs) if (b !== q && (b.blockV || b.type === 'mills') && Math.abs(b.y - y) < 2 && barrDist(b, x, z) < b.r) return false;
    for (const o of GS.vehs) { if (o === q || o === v || o.dead || Math.abs(o.y - y) > 2) continue; const l = vehLocal(o, x, z), O = CFG.VEH[o.kind]; if (Math.abs(l[0]) < O.len / 2 && Math.abs(l[1]) < O.wid / 2) return false; } }
  if (!q.type && Math.abs(v.spd) > 5) { sfx('crash', q.x, q.z); if (q.own === 'civ' || q.side !== v.side) hurtVeh(q, Math.abs(v.spd) * (heavyVeh(CFG.VEH[q.kind]) ? 4 : 5), v.drv); if (q.dead) return false; }
  q.x = nx; q.z = nz; q.y = lerp(q.y, floorAt(nx, nz, q.y + 0.5), 0.3); if (q.type) q.mesh.position.set(nx, q.y, nz); else q.rideF = null;
  ramThru(v, q, len, wid, ang, c * sg, s * sg, 0, Math.min(Math.abs(v.spd), 4), CFG.VEH[q.kind].mul);          // 推着走最快每秒 4 米（見 updVehs）
  if (GS.t > v.shT) { v.shT = GS.t + 0.45; sfx('clank', q.x, q.z, 0.7); fxSpark((fx0 + q.x) / 2, q.y + 0.4, (fz0 + q.z) / 2, 0xffe3a6, 4); fxDust(q.x, q.y + 0.3, q.z, 0x8d8a84, 3); }
  return true;
}
/* 這部車現在算誰的：有司機就是司機和他的一方；沒有司機而剛被別的車撞得滑行（ramT 之前），算撞它的那一方——滑過去撞到人，是撞車的人撞的 */
const vehBy = v => v.drv || (GS.t < v.ramT ? v.ramBy : null), vehSide = v => !v.drv && GS.t < v.ramT ? v.ramSide : v.side;
/* 車 v 把另一部車或者一堆殘骸 q（車身長 len、闊 wid、方向 ang）撞得、推得向 (c, s) 移動：隔着 q 也撞得到人。q 向前再移 reach 米之後蓋到的人當作被車撞，算 v 的（見 vehBy、vehSide），
   每人每秒最多一次。tv＝q 得到的速度，每秒 2.6 米以下不傷人（和直接撞人一樣），mul＝q 的撞擊倍率。夾在兩部車中間的人由 v 自己撞，不在這裡算 */
function ramThru(v, q, len, wid, ang, c, s, reach, tv, mul) {
  if (tv <= 2.6) return; const sd = vehSide(v), ca = Math.cos(ang), sa = Math.sin(ang);
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { if (!u.alive || mate(u, sd) || u.veh || u.rope || Math.abs(u.y - q.y) > 1.6) continue; const dx = u.x - c * reach - q.x, dz = u.z - s * reach - q.z; if (Math.abs(dx * ca + dz * sa) > len / 2 + 0.35 || Math.abs(dz * ca - dx * sa) > wid / 2 + 0.35) continue;
    if (GS.t - (v.hit.get(u.id) || -9) < 1 || (q.hit && GS.t - (q.hit.get(u.id) || -9) < 1)) continue; v.hit.set(u.id, GS.t); if (q.hit) q.hit.set(u.id, GS.t); hurt(u, tv * mul * CFG.RAM_K, vehBy(v), { type: 'ram', wpn: v.kind }); sfx('crash', q.x, q.z, 0.8); knockAside(u, u.x + c * 1.1, u.z + s * 1.1); }
}
/* 以每秒 sp 米撞上另一部車：對方也受損（自己人的不算），給撞得沿車身的方向移一下——坦克只有另一部坦克撞得動；撞得動的話，貼着它另一邊的人也會被撞到（ramThru），它之後滑行撞到的人算撞車的一方。
   回傳對方分擔幾成衝力：雙方一樣重是 0.5，對方較輕就多過 0.5（自己不會彈回來），沒有撞到車是 0 */
function vehRam(v, C, sp) {
  const sg = v.spd < 0 ? -1 : 1, c = Math.cos(v.ang) * sg, s = Math.sin(v.ang) * sg, m = C.hard ? 5 : heavyVeh(C) ? 1.8 : 1;
  for (const o of GS.vehs) { const O = CFG.VEH[o.kind]; if (o === v || o.dead || Math.abs(o.y - v.y) > 2 || hyp(o.x - v.x, o.z - v.z) > C.len + O.len) continue;
    if (![-0.9, -0.45, 0, 0.45, 0.9].some(w => { const l = vehLocal(o, v.x + c * (C.len / 2 + 0.3) - s * w * C.wid / 2, v.z + s * (C.len / 2 + 0.3) + c * w * C.wid / 2); return Math.abs(l[0]) < O.len / 2 + 0.15 && Math.abs(l[1]) < O.wid / 2 + 0.15; })) continue;
    const n = O.hard ? 5 : heavyVeh(O) ? 1.8 : 1, k = m / (m + n), fresh = o.bump < 0.2; if (!O.hard || C.hard) { o.spd += sp * (Math.cos(o.ang) * c + Math.sin(o.ang) * s) * k * 0.7; o.ramBy = vehBy(v); o.ramSide = vehSide(v); o.ramT = GS.t + 1.5; if (fresh) ramThru(v, o, O.len, O.wid, o.ang, c, s, 0.6, sp * k, O.mul); } o.bump = 0.4; fxSpark(v.x + c * C.len / 2, v.y + 0.7, v.z + s * C.len / 2); if (fresh && (o.own === 'civ' || o.side !== v.side)) hurtVeh(o, sp * 8 * k, v.drv);
    return k; }
  return 0;
}
/* ---------- 撞得爛的擺設 ----------
   欄杆、木箱、沙包、油桶、巴士站、電車站、燈柱、告示板、帳篷、圍牆、停在路邊的貨車和巴士……（WD.frail，見 10_world.js 的 frail）：夠重或者夠快的車撞過去就爛，之後不再擋路；坦克炮、火箭和手榴彈也炸得爛。
   畫面上是街道那一大塊網格裡的一截頂點，由原來的位置移到壓爛之後的位置（frailTo），散落的碎件留在地上；又高又直的（spin）整件倒下。
   v＝輕型車、重型車各要多快（米／秒）才撞得爛（99＝撞不爛，只有坦克可以），hit＝輕型車每撞爛一件自己損多少（重型車三成）：東西爛了、車繼續向前，受的力不大；
   snd 聲音、col 碎屑的顏色、n 碎屑多少、t 塌下來要多少秒、w 由碰到的一頭塌到另一頭有多快（米／秒）、drag 坦克慢了多少（輕、重型車慢得多）、jolt 司機覺得有多震、mash 獨立的網格壓剩幾成高 */
const FRAIL = {
  rail: { v: [5, 2], hit: 5, snd: 'clank', col: 0xc9cfd2, n: 3, t: 0.34, w: 14, drag: 0.985, jolt: 0.1 }, wood: { v: [5, 2], hit: 6, snd: 'crash', col: 0xa07a4c, n: 14, t: 0.36, w: 14, drag: 0.96, jolt: 0.25 }, drum: { v: [6, 3], hit: 6, snd: 'clank', col: 0x8d8a84, n: 6, t: 0.22, w: 14, drag: 0.97, jolt: 0.2 }, bag: { v: [12, 6], hit: 24, snd: 'thud', col: 0xb7a57c, n: 12, t: 0.34, w: 8, drag: 0.94, jolt: 0.25 },
  shed: { v: [11, 5], hit: 27, snd: 'crash', col: 0xb9bcb8, n: 12, t: 0.45, w: 9, drag: 0.93, jolt: 0.35 }, stone: { v: [99, 7], hit: 36, snd: 'crash', col: 0xa8a296, n: 14, t: 0.24, w: 9, drag: 0.9, jolt: 0.35 }, truck: { v: [99, 99], hit: 0, snd: 'crash', col: 0x8d8a84, n: 18, t: 0.42, w: 5.5, drag: 0.8, jolt: 0.5 }, tub: { v: [10, 5], hit: 18, snd: 'thud', col: 0xdcd8cf, n: 10, t: 0.3, w: 9, drag: 0.93, jolt: 0.3 },
  tent: { v: [4, 2], hit: 2, snd: 'thud', col: 0x6d7350, n: 8, t: 0.6, w: 7, drag: 0.97, jolt: 0.15 }, heli: { v: [99, 99], hit: 0, snd: 'crash', col: 0x55623e, n: 22, t: 0.5, w: 0, drag: 0.75, jolt: 0.6, mash: 0.3 }, fence: { v: [6, 3], hit: 6, snd: 'clank', col: 0xc9cfd2, n: 2, t: 0, w: 0, drag: 0.98, jolt: 0.1 },
  pole: { v: [7, 3], hit: 8, snd: 'clank', col: 0x9aa0a2, n: 4, t: 0.9, drag: 0.97, jolt: 0.25, spin: true }, wall: { v: [99, 9], hit: 36, snd: 'crash', col: 0xc6c0ae, n: 18, t: 0.9, drag: 0.85, jolt: 0.5, spin: true }, tower: { v: [99, 99], hit: 0, snd: 'clank', col: 0x59626a, n: 14, t: 1.1, drag: 0.9, jolt: 0.45, spin: true }
};
const FRAIL_MEND = 12;          // 訓練場：壓爛了的東西過多少秒復原
/* 離 (x, z) 大約 r 米之內、還未壓爛的擺設，逐件交給 cb。按 8 米一格編好索引，每張圖編一次。pt＝沒有碰撞的小牌（只有位置） */
const FRAIL_CELL = 8;
function frailNear(x, z, r, cb) {
  if (!WD.frailG) { const G = WD.frailG = new Map(), P = WD.poles; WD.frail.forEach(f => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const at = (a, b, c, d) => { x0 = Math.min(x0, a); x1 = Math.max(x1, b); z0 = Math.min(z0, c); z1 = Math.max(z1, d); }; for (const o of f.o) at(o.x0, o.x1, o.z0, o.z1); for (let i = f.p0; i < f.p1; i++) at(P.x[i], P.x[i], P.z[i], P.z[i]); if (f.pt) at(f.pt[0], f.pt[0], f.pt[1], f.pt[1]); if (x0 > x1) return; f.x = (x0 + x1) / 2; f.z = (z0 + z1) / 2; f.r = hyp(x1 - x0, z1 - z0) / 2;
      const k = ((f.z / FRAIL_CELL) | 0) * 4096 + ((f.x / FRAIL_CELL) | 0); if (!G.has(k)) G.set(k, []); G.get(k).push(f); }); }
  const G = WD.frailG, e = r + 8; for (let cz = ((z - e) / FRAIL_CELL) | 0; cz <= (((z + e) / FRAIL_CELL) | 0); cz++) for (let cx = ((x - e) / FRAIL_CELL) | 0; cx <= (((x + e) / FRAIL_CELL) | 0); cx++) { const L = G.get(cz * 4096 + cx); if (L) for (const f of L) if (f.t < 0 && hyp(f.x - x, f.z - z) < r + f.r) cb(f); }
}
/* 車身（向前多看少許）有沒有碰到這一件 */
function frailOn(v, f) {
  const C = CFG.VEH[v.kind], hl = C.len / 2 + 0.45, hw = C.wid / 2 + 0.05, on = (x, z) => { const l = vehLocal(v, x, z); return Math.abs(l[0]) < hl && Math.abs(l[1]) < hw; };
  for (const o of f.o) { if (Math.abs(floorAt(f.x, f.z, v.y + 0.5) - v.y) > 2) return false; const p = o.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], n = Math.max(1, Math.ceil(hyp(ex, ez) / 0.4)); for (let k = 0; k < n; k++) if (on(p[j] + ex * k / n, p[j + 1] + ez * k / n)) return true; } if (inRing(v.x, v.z, p)) return true; }
  const P = WD.poles; for (let i = f.p0; i < f.p1; i++) { if (Math.abs(P.y[i] - v.y) > 2) return false; if (on(P.x[i], P.z[i])) return true; if (f.k === 'shed' && i > f.p0) for (let k = 1; k < 12; k++) if (on(lerp(P.x[f.p0], P.x[i], k / 12), lerp(P.z[f.p0], P.z[i], k / 12))) return true; }          // 有上蓋的車站：由一條柱到另一條柱之間也算碰到
  return !!f.pt && on(f.pt[0], f.pt[1]);
}
/* 頂點 v0 至 v1 壓爛之後的位置，(dx, dz)＝被推去的方向 */
function frailTo(f, A, dx, dz) {
  const n = (f.v1 - f.v0) * 3, to = new Float32Array(n); let y0 = 1e9, sx = 0, sz = 0; for (let i = 0; i < n; i += 3) { y0 = Math.min(y0, A[i + 1]); sx += A[i]; sz += A[i + 2]; } const cx = sx / (n / 3), cz = sz / (n / 3), r = mulberry(f.v0 + 7), nz3 = (x, z) => hash2(Math.round(x * 2.2), Math.round(z * 2.2));
  if (f.k === 'rail') for (let i = 0; i < n; i += 3) { const h = A[i + 1] - y0; to[i] = A[i] + dx * h * 0.96; to[i + 2] = A[i + 2] + dz * h * 0.96; to[i + 1] = y0 + 0.05 + h * 0.03 + nz3(A[i], A[i + 2]) * 0.05; }
  else if (f.k === 'wood') for (let i = 0, k = 0; i + 11 < n; i += 12, k++) {          /* 每一塊面散開，變成躺在地上的木板 */
      let mx = 0, mz = 0; for (let j = 0; j < 12; j += 3) { mx += A[i + j] / 4; mz += A[i + j + 2] / 4; } const w = hyp3(A[i + 3] - A[i], A[i + 4] - A[i + 1], A[i + 5] - A[i + 2]) / 2, d = hyp3(A[i + 9] - A[i], A[i + 10] - A[i + 1], A[i + 11] - A[i + 2]) / 2 * (0.3 + r() * 0.35), ox = mx - cx, oz = mz - cz, l = hyp(ox, oz) || 1, s = 0.15 + r() * 0.75, px = mx + ox / l * s + dx * 0.4, pz = mz + oz / l * s + dz * 0.4, a = r() * TAU, c = Math.cos(a), q = Math.sin(a), y = y0 + 0.03 + (k % 9) * 0.018, tl = r() * 0.12;
      for (const [j, u, v] of [[0, -1, -1], [3, 1, -1], [6, 1, 1], [9, -1, 1]]) { to[i + j] = px + c * u * w + q * v * d; to[i + j + 1] = y + (v > 0 ? tl : 0); to[i + j + 2] = pz + q * u * w - c * v * d; } }
  else if (f.k === 'bag') { let i = 0; const m = BAGV * 3; for (; i + m <= n; i += m) { let mx = 0, my = 0, mz = 0; for (let j = 0; j < m; j += 3) { mx += A[i + j] / BAGV; my += A[i + j + 1] / BAGV; mz += A[i + j + 2] / BAGV; } const s = r() * 0.5 * (my - y0) + r() * 0.2, a = r() * TAU, w = (r() - 0.5) * 1.4, c = Math.cos(w), q = Math.sin(w), px = mx + Math.cos(a) * s + dx * 0.25, pz = mz + Math.sin(a) * s + dz * 0.25, y = y0 + 0.11 + (my - y0 > 0.4 ? r() * 0.12 : 0);          /* 一個個沙包滑落地面 */
      for (let j = 0; j < m; j += 3) { const ex = A[i + j] - mx, ez = A[i + j + 2] - mz; to[i + j] = px + ex * c - ez * q; to[i + j + 1] = y + (A[i + j + 1] - my) * 0.7; to[i + j + 2] = pz + ex * q + ez * c; } }
    for (; i < n; i += 3) { to[i] = A[i]; to[i + 1] = y0 - 0.4; to[i + 2] = A[i + 2]; } }          // 牆心沒有了
  else { const [k, top, wd, lean] = { drum: [0.22, 0.34, 1.2, 0], shed: [0.08, 0.36, 1.02, 0.45], stone: [0.3, 0.3, 1.12, 0.1], truck: [0.2, 0.6, 1.08, 0.04], tub: [0.2, 0.36, 1.14, 0.12], tent: [0.07, 0.3, 1.04, 0.22] }[f.k], bump = f.k === 'truck' ? 0.5 : 0.16; for (let i = 0; i < n; i += 3) { const h = A[i + 1] - y0, q = nz3(A[i], A[i + 2]), e = Math.min(1, h * 1.4); to[i] = cx + (A[i] - cx) * (1 + (wd - 1) * e) + dx * h * lean + (q - 0.5) * 0.22 * e; to[i + 2] = cz + (A[i + 2] - cz) * (1 + (wd - 1) * e) + dz * h * lean + (nz3(A[i + 2], A[i]) - 0.5) * 0.22 * e; to[i + 1] = y0 + Math.min(top, h * k + 0.02) + q * bump * e; } }          // 其餘的整件壓扁
  return to;
}
/* 整件倒下的方向：一塊牌、一段牆向自己的正面或者背面倒，獨立的柱順着被推的方向 */
function frailDir(f, dx, dz, by) {
  const q = [], P = WD.poles; for (const o of f.o) for (let i = 0; i < o.p.length; i += 2) q.push([o.p[i], o.p[i + 1]]); for (let i = f.p0; i < f.p1; i++) q.push([P.x[i], P.z[i]]); let mx = 0, mz = 0, a = 0, b = 0, c = 0; for (const p of q) { mx += p[0] / q.length; mz += p[1] / q.length; } for (const p of q) { const x = p[0] - mx, z = p[1] - mz; a += x * x; b += z * z; c += x * z; }
  const t = Math.atan2(2 * c, a - b) / 2, ux = Math.cos(t), uz = Math.sin(t), wide = (x, z) => { let lo = 0, hi = 0; for (const p of q) { const s = (p[0] - mx) * x + (p[1] - mz) * z; lo = Math.min(lo, s); hi = Math.max(hi, s); } return hi - lo; }; if (wide(ux, uz) < 1.5 || wide(ux, uz) < 2 * wide(-uz, ux)) return [dx, dz];
  let k = dz * ux - dx * uz; if (Math.abs(k) < 0.25 && by) k = (f.z - by.z) * ux - (f.x - by.x) * uz; return k < 0 ? [uz, -ux] : [-uz, ux];
}
/* 倒下的一件轉到 a 弧度：以貼地的一邊為軸。q＝它的每一截頂點原來的位置和法線 */
const _xq = new THREE.Quaternion(), _xa = new THREE.Vector3();
function frailSpin(f, a) {
  const c = Math.cos(a), s = Math.sin(a), { dx, dz, y0, up, x: bx, z: bz } = f, lift = up * s; for (const q of f.q) { const P = q.A.position, N = q.A.normal, p = P.array, n = N.array; for (let i = 0; i < q.P.length; i += 3) { const rx = q.P[i] - bx, h = q.P[i + 1] - y0, rz = q.P[i + 2] - bz, l = rx * dx + rz * dz, m = l * c + h * s - l, nx = q.N[i], ny = q.N[i + 1], nz = q.N[i + 2], nl = nx * dx + nz * dz, k = nl * c + ny * s - nl; p[q.a + i] = q.P[i] + dx * m; p[q.a + i + 1] = y0 + h * c - l * s + lift; p[q.a + i + 2] = q.P[i + 2] + dz * m; n[q.a + i] = nx + dx * k; n[q.a + i + 1] = ny * c - nl * s; n[q.a + i + 2] = nz + dz * k; } P.addUpdateRange(q.a, q.P.length); P.needsUpdate = true; N.addUpdateRange(q.a, q.P.length); N.needsUpdate = true; }
  _xq.setFromAxisAngle(_xa.set(dz, 0, -dx), a); for (const o of f.mm) { const rx = o.p.x - bx, h = o.p.y - y0, rz = o.p.z - bz, l = rx * dx + rz * dz, m = l * c + h * s - l; o.m.position.set(o.p.x + dx * m, y0 + h * c - l * s + lift, o.p.z + dz * m); o.m.quaternion.multiplyQuaternions(_xq, o.q); o.m.updateMatrix(); }
}
/* 壓爛一件：即時不再擋路，畫面在幾格之內塌下來。by＝撞它的車（炸爛的沒有） */
function frailBreak(f, dx, dz, by) {
  const K = FRAIL[f.k], X = GS.x, tr = isTrain(), P = WD.poles, near = by ? by.y + 1 : 3; f.t = 0; if (f.fen) { const q = WD.fenOf[f.fen[0]]; if (q) q.fall(f.fen[1], 0, dx, dz); } if (f.hit) f.hit(dx, dz);
  if (by && f.k === 'rail' && f.o[0]) { const p = f.o[0].p, l = hyp(p[2] - p[0], p[3] - p[1]), m = hyp(p[4] - p[2], p[5] - p[3]), i = l > m ? 0 : 2; let nx = -(p[i + 3] - p[i + 1]) / Math.max(l, m), nz = (p[i + 2] - p[i]) / Math.max(l, m), k = nx * dx + nz * dz; if (Math.abs(k) < 0.3) k = nx * (f.x - by.x) + nz * (f.z - by.z); if (k < 0) { nx = -nx; nz = -nz; } dx = nx * 0.85 + dx * 0.15; dz = nz * 0.85 + dz * 0.15; }          // 欄杆向自己的外側倒
  if (tr) { if (!WD.was) WD.was = { lo: WD.lo.slice(), hi: WD.hi.slice(), kind: WD.kind.slice(), block: WD.block.slice() }; f.ox = f.o.map(o => o.x0); f.bt = GS.t; GS.mend.push(f); }
  for (const o of f.o) solidGone(o); for (let i = f.p0; i < f.p1; i++) P.st[i] = 2;
  f.q = [[WD.plain, f.v0, f.v1 - f.v0]].concat((f.c || []).map(q => [q.tag ? WD.tags : WD.plates, q.v0, q.n || 4])).filter(q => q[0] && q[2] > 0).map(([A, v0, n]) => ({ A, a: v0 * 3, P: A.position.array.slice(v0 * 3, (v0 + n) * 3), N: A.normal.array.slice(v0 * 3, (v0 + n) * 3) })); f.mm = (f.m || []).concat(f.dyn ? f.dyn() : []).map(m => ({ m, p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() }));
  let y0 = f.p1 > f.p0 ? P.y[f.p0] : floorAt(f.x, f.z, near), top = 0; if (f.v1 > f.v0 && f.q.length) { y0 = 1e9; const A = f.q[0].P; for (let i = 1; i < A.length; i += 3) { y0 = Math.min(y0, A[i]); top = Math.max(top, A[i]); } top -= y0; } const y = y0 + 0.3;
  if (K.spin) {
    [f.dx, f.dz] = frailDir(f, dx, dz, by); f.y0 = y0; f.top = top; f.up = 0; for (const q of f.q) for (let i = 0; i < q.P.length; i += 3) if (q.P[i + 1] - y0 < 0.6) f.up = Math.max(f.up, Math.min(0.5, (q.P[i] - f.x) * f.dx + (q.P[i + 2] - f.z) * f.dz)); f.end = K.t * Math.sqrt(Math.max(2, top) / 6.5); GS.fr.push(f);
    if (X && X.lq) for (const q of X.lq) q.drop(f.x, f.z); if (f.k === 'tower' && X && X.beam) for (const o of X.beam.G) if (hyp(o.q[0] - f.x, o.q[1] - f.z) < 2) o.off = true;
  } else {
    for (const q of f.q) if (q.A !== WD.plain) { const A = q.A.position; for (let i = 1; i < q.P.length; i += 3) A.array[q.a + i] = -60; A.addUpdateRange(q.a, q.P.length); A.needsUpdate = true; }          // 招牌跟着沒有了
    for (const { m } of f.mm) if (!K.mash) { m.rotation.set(-Math.PI / 2, 0, m.rotation.y); m.position.x += dx * 0.7; m.position.z += dz * 0.7; m.position.y = y - 0.18; m.updateMatrix(); }
    f.end = K.t; f.to = null; if (f.v1 > f.v0) { const F = f.q[0].P; f.to = frailTo(f, F, dx, dz); const hl = by ? CFG.VEH[by.kind].len / 2 : 0, px = by ? by.x + dx * hl : f.x - dx * f.r, pz = by ? by.z + dz * hl : f.z - dz * f.r; f.d = new Float32Array(f.v1 - f.v0); f.end = 0; for (let i = 0; i < f.d.length; i++) f.end = Math.max(f.end, f.d[i] = Math.max(0, hyp(F[i * 3] - px, F[i * 3 + 2] - pz) - 1.2) / K.w); f.end += K.t; } if (f.to || K.mash) GS.fr.push(f); }          // 由碰到的一頭開始塌
  sfx(K.snd, f.x, f.z, f.k === 'truck' ? 1.4 : 0.8); if (f.k === 'truck' || f.k === 'shed') sfx('clank', f.x, f.z, 0.9); fxDust(f.x, y, f.z, K.col, K.n);
  if (f.k !== 'bag') for (let k = 0, n = Math.round(K.n * 0.7 * FX.rate); k < n; k++) fx(0, f.x + rnd(-0.6, 0.6), y + 0.3, f.z + rnd(-0.6, 0.6), dx * 2 + rnd(-3, 3), rnd(1.5, 4.5), dz * 2 + rnd(-3, 3), rnd(0.5, 0.9), rnd(0.05, 0.11), 0.04, K.col, 1, 13, 0.3); if (K.snd === 'clank') fxSpark(f.x, y, f.z, 0xffe3a6, 3);
  if (f.k === 'tub') for (let k = 0; k < Math.round(18 * FX.rate); k++) fx(1, f.x + rnd(-0.8, 0.8), y, f.z + rnd(-0.8, 0.8), dx * 2 + rnd(-2.5, 2.5), rnd(1, 4), dz * 2 + rnd(-2.5, 2.5), rnd(0.4, 0.8), 0.16, 0.3, 0xcfe0e8, 0.6, 12, 0.3);          // 裡面的水
}
/* 一塊外形不再存在：人和車走得過、子彈穿得過；它佔着的格如果沒有別的東西，AI 也當那裡是空地 */
function solidGone(o) {
  const S = WD.sh, [x0, x1, z0, z1] = solidCells(o), id = S.ops.indexOf(o); o.x0 = 1e9;
  for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) { const i = iz * WD.GW + ix; let mine = !S.flag[i] && Math.abs(WD.hi[i] - o.hi) < 0.01 && inRing(ix + 0.5, iz + 0.5, o.p), other = false;          /* 整格都在它裡面的格不列外形，只記在格網 */ for (let k = S.off[i]; k < S.off[i + 1]; k++) { const q = S.ops[S.ids[k]]; if (S.ids[k] === id) mine = true; else if (q.x0 < 1e9 && q.t !== 5) other = true; } if (mine && !other) { WD.lo[i] = WD.hi[i] = WD.kind[i] = 0; if (WD.block[i] === 2) WD.block[i] = 0; } }
}
const solidCells = o => [Math.max(0, Math.floor(o.x0 - 0.6)), Math.min(WD.GW - 1, Math.ceil(o.x1 + 0.6)), Math.max(0, Math.floor(o.z0 - 0.6)), Math.min(WD.GH - 1, Math.ceil(o.z1 + 0.6))];
/* 每一步：正在塌下來的擺設；訓練場裡壓爛了一陣的，四周沒有人和車就復原 */
function frailTick(dt) {
  const L = GS.fr; for (let j = L.length - 1; j >= 0; j--) { const f = L[j], K = FRAIL[f.k]; f.t += dt; const u = Math.min(1, f.t / f.end);
    if (K.spin) { frailSpin(f, u * u * (Math.PI / 2 - 0.015)); if (u >= 1) { const x = f.x + f.dx * f.top * 0.7, z = f.z + f.dz * f.top * 0.7; fxDust(x, f.y0 + 0.3, z, K.col, K.n); sfx(f.k === 'wall' ? 'crash' : 'clank', x, z, f.k === 'pole' ? 0.7 : 1.1); } }
    else { if (K.mash) for (const o of f.mm) { o.m.scale.y = o.s.y * lerp(1, K.mash, ease(u)); o.m.updateMatrix(); }
      if (f.to) { const q = f.q[0], a = q.a, D = f.d, F = q.P, T = f.to, w = K.t, P = q.A.position, A = P.array; for (let i = 0; i < F.length; i++) { const e = clamp((f.t - D[(i / 3) | 0]) / w, 0, 1); A[a + i] = F[i] + (T[i] - F[i]) * e * e * (1.6 - 0.6 * e); } P.addUpdateRange(a, F.length); P.needsUpdate = true;
        if (u >= 1 && f.k === 'wood') { const N = q.A.normal, B = N.array; for (let i = 0; i < F.length; i += 3) { B[a + i] = 0; B[a + i + 1] = 1; B[a + i + 2] = 0; } N.addUpdateRange(a, F.length); N.needsUpdate = true; } } }
    if (u < 1) continue; f.to = f.d = null; if (!isTrain()) f.q = f.mm = null; L.splice(j, 1); }
  const M = GS.mend; if (!M.length || (GS.mendT -= dt) > 0) return; GS.mendT = 0.4; for (let j = M.length - 1; j >= 0; j--) if (GS.t - M[j].bt > FRAIL_MEND && !L.includes(M[j]) && frailClear(M[j])) { frailMend(M[j]); M.splice(j, 1); }
}
/* 復原的位置上有沒有人、車或者殘骸（假人不算） */
const frailClear = f => !GS.units.some(u => u.alive && !u.dummy && hyp(u.x - f.x, u.z - f.z) < f.r + 1) && !GS.vehs.some(v => !v.dead && hyp(v.x - f.x, v.z - f.z) < f.r + CFG.VEH[v.kind].len / 2 + 1.2) && !GS.barrs.some(b => b.type === 'wreck' && hyp(b.x - f.x, b.z - f.z) < f.r + b.r + (b.hl || 0) + 0.4);
function frailMend(f) {
  const W = WD.was, P = WD.poles; for (const q of f.q) for (const [A, B] of [[q.A.position, q.P], [q.A.normal, q.N]]) { A.array.set(B, q.a); A.addUpdateRange(q.a, B.length); A.needsUpdate = true; } for (const o of f.mm) { o.m.position.copy(o.p); o.m.quaternion.copy(o.q); o.m.scale.copy(o.s); o.m.updateMatrix(); }
  f.o.forEach((o, k) => { o.x0 = f.ox[k]; const [x0, x1, z0, z1] = solidCells(o); for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) { const i = iz * WD.GW + ix; for (const n in W) WD[n][i] = W[n][i]; } }); for (let i = f.p0; i < f.p1; i++) P.st[i] = 0;
  f.t = -1; f.q = f.mm = null; fxDust(f.x, floorAt(f.x, f.z, 3) + 0.4, f.z, 0xb9b3a4, 5);
}
/* 坦克炮彈、火箭、手榴彈在 (x, z) 爆開，r 米之內的擺設炸爛 */
function frailBlast(x, z, r) { frailNear(x, z, r, f => { let d = f.o.length ? 1e9 : hyp(f.x - x, f.z - z); for (const o of f.o) d = Math.min(d, ringDist(x, z, o.p)); if (d > r) return; const l = hyp(f.x - x, f.z - z) || 1; frailBreak(f, (f.x - x) / l, (f.z - z) / l, null); }); }
