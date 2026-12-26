/* ==========================================================================
   5. AI：推進、找位置走位、衝鋒與後撤、工兵建造與拆除、出生點、駕駛
   ========================================================================== */
const AIC = {            // 交戰距離與瞄準誤差（弧度）
  rubber: { min: 10, max: 46, err: 0.023 }, bow: { min: 12, max: 40, err: 0.028 }, slingshot: { min: 8, max: 30, err: 0.036 },
  molotov: { min: 7, max: 23, err: 0.05 }, brick: { min: 5, max: 22, err: 0.045 }, teargas: { min: 10, max: 55, err: 0.05 }, firework: { min: 26, max: 58, err: 0.03 }
};
const isMelee = u => !!CFG.W[ROLE[u.role].prim].melee && !ROLE[u.role].build;       // 工兵不當前鋒
const gauss = () => Math.random() + Math.random() + Math.random() - 1.5;
const _fo = {};
const objF = side => GS.mode === 'train' ? GS.F.hunt : GS.D.cp ? GS.F.cp : GS.F[other(side)];

function sampleRoute(F, from) {
  const R = [], o = {}; let x = from[0], z = from[1], y = gridFloor(x, z, 99);
  let sm = 0;                             // s：由起點沿路走了多少米（d 是流場距離，指定了主幹道的地圖有路面加權，不等於米數）
  for (let k = 0; k < 900; k++) { if (!flowStep(F, x, z, y, o)) break; const a = Math.atan2(o.z - z, o.x - x); sm += hyp(o.x - x, o.z - z); x = o.x; z = o.z; y = o.y; R.push({ x, z, y, d: o.d, a, s: sm }); if (o.d < 2) break; }
  return R;
}
function aiSetupMatch(next) {
  const D = GS.D;
  GS.route = []; GS.routeD = []; GS.slowT = 0; GS.rallyJob = { pol: null, prot: null };
  GS.push = { pol: 0, prot: 0 }; GS.pushCd = { pol: rnd(8, 16), prot: rnd(8, 16) }; GS.mid = { x: GS.map.W / 2, z: GS.map.H / 2, y: 0 };
  GS.noRally = { pol: 0, prot: 0 }; GS.aiBarr = { pol: { cd: 0, n: 0, job: null, slots: null }, prot: { cd: 0, n: 0, job: null, slots: null } };
  if (!next) GS.FV = null; if (D.mode === 'train') return;
  /* 進攻路線（沿 flow 取樣）：工兵的建造位置、守方的前哨、出生點的位置都由這條線決定 */
  const F = D.cp ? GS.F.cp : GS.F.prot, from = D.cp ? D.spawn[D.attacker][0] : D.spawn.pol[0];
  GS.route = sampleRoute(F, from);
  if (D.cp) { GS.routeD = sampleRoute(GS.F.cp, D.spawn[other(D.attacker)][0]); GS.mid = { x: D.cp.x, z: D.cp.z, y: GS.cpY }; }
  else if (GS.route.length) { const R = GS.route, half = R[R.length - 1].s / 2; let m = R[0]; for (const p of R) if (Math.abs(p.s - half) < Math.abs(m.s - half)) m = p; GS.mid = { x: m.x, z: m.z, y: m.y, s: m.s }; }       // 自由混戰：戰場中央＝兩個基地之間路程的中點
  /* 開局時場上沒有現成的出生點和路障：出生點要工兵去建（見 aiPickBuild），AI 的路障每隊最多一兩個。 */
  /* 車輛停在各自的基地。玩家那一方的留給玩家；另一方的由 AI 開（終點見 vehAims）。行動模式每個據點各有一個行車流場，在 opSector 裡建 */
  if (D.mode !== 'op') { const def = !!D.cp && GS.side === D.attacker, aims = vehAims(D.cp, def ? GS.routeD : GS.route, def); if (next) { if (!(GS.tour.late = vehFlow(other(GS.side), aims, true))) GS.FV = null; } else GS.FV = vehFlow(other(GS.side), aims); }          // next：沙盒路線換據點，分幾步建（見 tourTick）；建好之前用着舊的
}
/* AI 狀態：一次過用字面量建好所有欄位（之後 aiReset 只改值）。若從空物件逐個加，幾十個欄位會令引擎把它轉成字典模式。 */
function mkAi() {
  return { tgt: null, see: false, scanT: 0, react: 0, stuckT: 0, stuckN: 0, lx: 0, lz: 0, sideT: 0, sideA: 0, post: null, job: null, path: null, pathX: 1e9, pathZ: 0, pathT: 0, pathFail: 0, pi: 0, backT: 0,
    strafe: 1, strafeT: 0, push: false, regroup: false, regT: 0, allies: 0, chase: 26, spot: null, spotT: 0, waitT: 0, sx: 0, sz: 0,
    gasT: 0, hold: null, lastSeen: -9, coneT: 0, gx: 0, gz: 0, gk: 0, fd: 1e9, nearD: 1e9, vt: null, tb: null, oi: 0, hop: 0, jT: 0, jOn: false, detF: null, detX: 0, detZ: 0, detY: 0, detT: 0, cr: false, crT: 0,
    dT: 0, dOut: false, dRev: 0, dRevS: 0, dStuck: 0, dTry: 0, dScan: 0, dTgt: null, dOff: 0, dSide: 1, dSideT: 0, dJam: false, dHot: false, dX: 0, dZ: 0, dHold: 0, dPx: 0, dPz: 0, dPt: 0, dgS: 0, dFv: null, dIdle: 0 };            // d 開頭的是開車時用的
}
function aiReset(u) {
  const A = u.ai; if (GS.op) opBind(A.oi);
  if (GS.rallyJob && GS.rallyJob[u.side] === u) GS.rallyJob[u.side] = null;
  Object.assign(A, { tgt: null, see: false, scanT: Math.random() * 0.4, react: 0, stuckT: 0, stuckN: 0, lx: u.x, lz: u.z, sideT: 0, sideA: 0, post: null, job: null, path: null, pathX: 1e9, pathZ: 0, pathT: 0, pathFail: 0, pi: 0, backT: 0,
    strafe: Math.random() < 0.5 ? -1 : 1, strafeT: rnd(0.5, 1.5), push: false, regroup: false, regT: 0, allies: 0, chase: 26, spot: null, spotT: 0, waitT: 0, sx: 0, sz: 0,
    gasT: rnd(2, 6), hold: null, lastSeen: -9, coneT: rnd(0.6, 1.5), gx: 0, gz: 0, gk: 0, fd: 1e9, nearD: 1e9, vt: null, tb: null, hop: 0, detF: null, cr: false, crT: 0 });
  if (GS.D.cp && u.side !== GS.D.attacker) A.post = pickPost(u);
}
function pickPost(u) {
  const cp = GS.D.cp, fwd = isMelee(u) ? Math.random() < 0.45 : Math.random() < 0.2;
  if (fwd && GS.route.length) { const want = (cp.r + rnd(8, 26)) / NAVC; for (const p of GS.route) if (p.d <= want) return { x: p.x + rnd(-3, 3), z: p.z + rnd(-3, 3), y: p.y }; }
  const p = cpPoint(0.95), r = GS.route[Math.max(0, GS.route.length - Math.round(cp.r / NAVC) - 3)];          // 一半的人偏向敵人來的那一側
  if (r && Math.random() < 0.6) { const dx = r.x - cp.x, dz = r.z - cp.z, d = hyp(dx, dz) || 1, x = lerp(p.x, cp.x + dx / d * cp.r * 0.8, 0.55), z = lerp(p.z, cp.z + dz / d * cp.r * 0.8, 0.55), y = gridFloor(x, z, GS.cpY + 0.5); if (Math.abs(y - GS.cpY) < 1.2 && !gridBlocked(x, z, y)) return { x, z, y }; }
  return p;
}
function cpPoint(k) {
  const cp = GS.D.cp;
  for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * cp.r * k, x = cp.x + Math.cos(a) * d, z = cp.z + Math.sin(a) * d; if (!inWorld(x, z)) continue; const y = gridFloor(x, z, GS.cpY + 0.5); if (Math.abs(y - GS.cpY) < 1.2 && !gridBlocked(x, z, y) && !coverAt(x, z, y)) return { x, z, y }; }          // 不揀在車、殘骸或工事裡面的位置
  return { x: cp.x, z: cp.z, y: GS.cpY };
}
/* AI 選出生點：最接近戰場中央、而且可用的那一個（偶爾回基地） */
function aiPickSpawn(u, opts) {
  if (opts.length < 2 || Math.random() < 0.15) return opts[0]; let best = opts[0], bd = 1e9; const m = GS.mid, sp = GS.D.spawn[u.side][0];
  for (const o of opts) { if (!o.ok) continue; const d = hyp((o.b ? o.b.x : sp[0]) - m.x, (o.b ? o.b.z : sp[1]) - m.z) * rnd(0.8, 1.25); if (d < bd) { bd = d; best = o; } }
  return best;
}

/* ---------- 視線與地形 ---------- */
/* 世界實心體之外，也把擋投射物的建造物與車輛算進去 */
/* 視線：地形／樓宇 + 擋子彈的建造物 + 車輛。兩端各留 3% 不計（射手自己身邊的掩體、目標自己）。
   參數放進暫存陣列再逐個檢查，不用閉包——這個函數每一步要叫幾百次。 */
const _los = new Float64Array(7);
function losHit(cx, cz, r, top) { const x0 = _los[0], z0 = _los[2], dx = _los[3], dz = _los[5], t = clamp(((cx - x0) * dx + (cz - z0) * dz) / _los[6], 0, 1); if (t < 0.03 || t > 0.97) return false; const px = x0 + dx * t - cx, pz = z0 + dz * t - cz; return px * px + pz * pz < r * r && _los[1] + _los[4] * t < top; }
function losClear(x0, y0, z0, x1, y1, z1) {
  if (!rayClear(x0, y0, z0, x1, y1, z1)) return false;
  const dx = x1 - x0, dz = z1 - z0, L = _los; L[0] = x0; L[1] = y0; L[2] = z0; L[3] = dx; L[4] = y1 - y0; L[5] = dz; L[6] = dx * dx + dz * dz || 1;
  const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5, hr = Math.sqrt(L[6]) * 0.5;
  for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i]; if (!b.blockP) continue; const ex = b.x - mx, ez = b.z - mz, er = hr + b.r + b.hl + 0.3; if (ex * ex + ez * ez > er * er) continue;
    if (b.hl) { const c = Math.cos(b.ang), sn = Math.sin(b.ang); for (let k = -2; k <= 2; k++) if (losHit(b.x - sn * b.hl * k / 2, b.z + c * b.hl * k / 2, b.r + 0.15, b.y + b.h)) return false; } else if (losHit(b.x, b.z, b.r, b.y + b.h)) return false; }
  for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v.dead) continue; const C = CFG.VEH[v.kind], ex = v.x - mx, ez = v.z - mz, er = hr + C.len; if (ex * ex + ez * ez > er * er) continue;
    const c = Math.cos(v.ang), sn = Math.sin(v.ang), q = C.len / 4; if (losHit(v.x + c * q, v.z + sn * q, C.wid / 2 + 0.25, v.y + C.hgt) || losHit(v.x - c * q, v.z - sn * q, C.wid / 2 + 0.25, v.y + C.hgt)) return false; }
  return true;
}
function coverAt(x, z, y) {
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.blockP && Math.abs(b.y - y) < 2 && barrDist(b, x, z) < b.r + 0.35) return true;
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (Math.abs(v.y - y) > 2) continue; const l = vehLocal(v, x, z), C = CFG.VEH[v.kind]; if (Math.abs(l[0]) < C.len / 2 + 0.25 && Math.abs(l[1]) < C.wid / 2 + 0.25) return true; }
  return false;
}
/* 直線走得過去嗎（沒有牆、沒有高低差、不用穿過橋的護欄） */
function walkClear(x0, z0, y0, x1, z1) {
  if (railCross(x0, z0, x1, z1, y0)) return false;
  const dx = x1 - x0, dz = z1 - z0, n = Math.max(1, Math.ceil(hyp(dx, dz) / 1.1)); let y = y0;
  for (let k = 1; k <= n; k++) { const x = x0 + dx * k / n, z = z0 + dz * k / n; if (gridBlocked(x, z, y)) return false; const f = gridFloor(x, z, y); if (y - f > 2.2) return false; y = f; }
  return true;
}

/* ---------- 感知 ---------- */
function aiScan(u) {
  const A = u.ai, ex = u.x, ey = eyeY(u), ez = u.z, cand = [], R = ROLE[u.role]; let best = null;
  const rng = !CFG.W[R.prim].melee && R.prim !== 'molotov';
  const calm = !!(GS.sb && GS.sb.calm);            // 沙盒的「停火」：雙方都不動手
  for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (calm || e.side === u.side || !e.alive || e.rope || e.dummy) continue; if (e.veh) continue; const d = hyp(e.x - ex, e.z - ez); if (d > 85) continue;
    const sh = rng && e.guard && e.gear.blocker > 0 && d > 7 && (Math.cos(e.ang) * (ex - e.x) + Math.sin(e.ang) * (ez - e.z)) / (d || 1) > 0.2 ? 1.7 : 1;          // 對方舉着盾正面向我：寧願打後面沒有盾的
    cand.push([d * (e === A.tgt ? 0.75 : 1) * sh * (e.cata ? 0.5 : 1), e, d]); }          // 正在操作投石機的人：優先對付
  cand.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < cand.length && i < 5; i++) { const e = cand[i][1]; if (losClear(ex, ey, ez, e.x, e.y + hitTop(e) * 0.68, e.z) && !gasBlocks(ex, ez, e.x, e.z, u.y)) { best = e; break; } }
  if (best && best !== A.tgt) A.react = (u.side === GS.side && !isTrain() ? 0.42 : best.isP ? DIFF.reactP : DIFF.react) * rnd(0.8, 1.5);
  if (best) { A.tgt = best; A.see = true; A.lastSeen = GS.t; A.sx = best.x; A.sz = best.z; } else { A.see = false; if (GS.t - A.lastSeen > 3) A.tgt = null; }
  let nd = 1e9; for (const c of cand) if (c[2] < nd) nd = c[2]; A.nearD = nd;
  /* 有人開着的敵方車輛：汽油彈在 7–27 米內擲，其他遠程武器在 45 米內射（近戰的只能閃開） */
  A.vt = null; if (!calm && (rng || R.prim === 'molotov')) { const r0 = rng ? 0 : 7, r1 = rng ? 45 : 27; for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead || v.side === u.side || !v.drv) continue; const d = hyp(v.x - ex, v.z - ez); if (d < r1 && d > r0 && rayClear(ex, ey, ez, v.x, v.y + 1.6, v.z)) { A.vt = v; break; } } }
  /* 敵方出生點：視線內就優先打掉（一擊即毀） */
  A.tb = null; if (!isTrain() && !calm) { const W0 = CFG.W[R.prim], rg = W0.melee || R.prim === 'molotov' ? 26 : Math.min(70, W0.range);
    for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i]; if (b.type !== 'rally' || !b.side || b.side === u.side || Math.abs(b.y - u.y) > 6) continue; const dx = b.x - ex, dz = b.z - ez; if (dx * dx + dz * dz < rg * rg && losClear(ex, ey, ez, b.x, b.y + 1.2, b.z)) { A.tb = b; break; } } }
  if (A.job || u.veh || u.cata || isTrain()) return;
  /* 拆敵方的建造物：工兵（有錘子）最積極，持盾的與步兵次之。
     工兵貼到路障面前（4.5 米內）時，就算附近有敵人也先拆路障；其他人要附近沒有敵人才拆。出生點不用拆——直接打掉。
     投石機值得專程走過去拆：距離打三五折計（工兵 45 米內、持盾的 30 米內就會去）。 */
  if (A.nearD > 7 || R.build) { const keen = R.build || u.role === 'shield' || u.role === 'infantry'; let bb = null, bd = R.build ? (A.nearD > 7 ? 16 : 4.5) : keen ? 11 : 6;
    for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) { if (!b.side || b.side === u.side || b.type === 'fire' || b.type === 'rally' || (b.clearBy && b.clearBy !== u) || Math.abs(b.y - u.y) > 2) continue; const d = barrDist(b, u.x, u.z) * (keen ? 1 : 2.2) * (b.type === 'catapult' ? 0.35 : 1); if (d < bd) { bd = d; bb = b; } }
    if (bb) { A.job = { k: 'clear', b: bb }; return; } }
  if (!R.build) return;
  /* 投石機只有玩家會操作：AI 不會自己走去上機 */
  aiPickBuild(u);
}
/* AI 建出生點的位置：己方來路上，離佔領點邊緣約 55–110 米（來路的四成處）——不貼近戰場，也不會離戰場或基地太遠；最好從戰場中央看不見 */
function rallySpot(u) {
  const D = GS.D, side = u.side, K = CFG.RALLY_AI; let R, lo, hi;
  const rc = D.cp ? CFG.RALLY_CP[side === D.attacker ? 'att' : 'def'] : 0;
  if (D.cp) { R = side === D.attacker ? GS.route : GS.routeD; if (!R.length) return null; const r0 = D.cp.r / NAVC, L = (R[0].d - r0) * NAVC;      // L：基地沿路走到佔領點邊緣有多遠
    if (L < rc + 20) return null; const want = clamp(L * 0.4, K.lo, K.hi); lo = r0 + Math.max(rc + 6, want - 12) / NAVC; hi = r0 + (want + 14) / NAVC; }
  else { R = GS.route; if (R.length < 40 || GS.mid.s === undefined) return null; const ms = GS.mid.s; if (side === 'pol') { lo = ms - 95; hi = ms - 60; } else { lo = ms + 60; hi = ms + 95; } }       // 巷戰：離中點 60–95 米、靠自己基地的一邊（路線由警方基地出發）
  const dm = !D.cp, cands = R.filter(p => dm ? (p.s >= lo && p.s <= hi) : (p.d >= lo && p.d <= hi)), mine = GS.barrs.filter(b => b.type === 'rally' && b.side === side); if (!cands.length) return null;
  for (let k = 0; k < 16; k++) { const p = cands[(Math.random() * cands.length) | 0], a = p.a + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2, dd = rnd(6, 13), x = p.x + Math.cos(a) * dd, z = p.z + Math.sin(a) * dd;
    if (!inWorld(x, z)) continue; const y = gridFloor(x, z, p.y + 0.5); if (Math.abs(y - p.y) > 1 || WD.block[cellOf(x, z)]) continue;
    let ok = !gridBlocked(x, z, y); for (const q of [[1.7, 0], [-1.7, 0], [0, 1.7], [0, -1.7]]) if (ok && gridBlocked(x + q[0], z + q[1], y)) ok = false; if (!ok) continue;
    if (mine.some(b => hyp(b.x - x, b.z - z) < 30) || GS.barrs.some(b => hyp(b.x - x, b.z - z) < CFG.BARR_GAP + 2)) continue;
    if (D.cp && hyp(D.cp.x - x, D.cp.z - z) < D.cp.r + rc + 1) continue;
    if (k > 9 || !rayClear(x, y + 1.6, z, GS.mid.x, GS.mid.y + 1.6, GS.mid.z)) return { x, z, y, a: p.a }; }
  return null;
}
/* AI 路障的位置：只放在有用的地方。
   守方：對方來路上、佔領點外十多二十米的咽喉——抗爭者放垃圾桶做掩體，對方有車就在路中央鋪磚陣（沒有車就再放一個垃圾桶）；警方在路中央放水馬，再外一點放鐵馬。
   攻方／自由混戰：前線後面放一件掩體（垃圾桶／水馬），不擋自己人的路。 */
function aiBarrSlots(side) {
  const D = GS.D, R = GS.route, out = []; if (!R.length) return out;
  const at = (dCells, off) => { let b = null, bd = 1e9; for (const p of R) { const e = Math.abs(p.d - dCells); if (e < bd) { bd = e; b = p; } } if (!b || bd > 6) return null; return { x: b.x - Math.sin(b.a) * off, z: b.z + Math.cos(b.a) * off, y: b.y, a: b.a }; };
  if (D.cp) { const r0 = D.cp.r / NAVC, m = v => r0 + v / NAVC, veh = GS.vehs.some(v => !v.dead && v.side !== side);          // 對面有車（玩家或 AI 會開過來）才值得擺磚陣
    if (side !== D.attacker) { if (side === 'prot') out.push(['bin', at(m(16), 3.2)], veh ? ['brick', at(m(40), 0)] : ['bin', at(m(24), -3.2)]); else out.push(['water', at(m(14), 0)], ['mills', at(m(28), 0)]); }
    else out.push([side === 'prot' ? 'bin' : 'water', at(m(44), side === 'prot' ? 4 : 4.5)]); }
  else if (GS.mid.s !== undefined) { const want = GS.mid.s + (side === 'pol' ? -28 : 28); let b = R[0]; for (const p of R) if (Math.abs(p.s - want) < Math.abs(b.s - want)) b = p; out.push([side === 'prot' ? 'bin' : 'water', { x: b.x - Math.sin(b.a) * 4, z: b.z + Math.cos(b.a) * 4, y: b.y, a: b.a }]); }       // 巷戰：中點靠自己一邊 28 米處，路旁放一件掩體
  return out.filter(q => q[1]);
}
function aiPickBuild(u) {
  const D = GS.D, A = u.ai, side = u.side; if (u.bCd > 0 || GS.t - u.lastHurt < 4 || !GS.route.length) return;
  /* 出生點：平時不主動建；這一隊連續很久都沒有出生點（包括玩家一直不建），才去建一個 */
  if (GS.noRally[side] >= CFG.RALLY_AI_WAIT && A.nearD > 34 && !GS.rallyJob[side]) { const p = rallySpot(u);
    if (p && hyp(p.x - u.x, p.z - u.z) < 220) { A.job = { k: 'build', type: 'rally', x: p.x, z: p.z, y: p.y, a: p.a }; GS.rallyJob[side] = u; return; } }
  /* 路障：每隊最多一兩個，放在 aiBarrSlots 定好的位置 */
  const S = GS.aiBarr[side], K = CFG.AI_BARR; if (A.nearD < 30 || S.n >= K.max || S.cd > GS.t) return;
  if (S.job && S.job !== u && S.job.alive && S.job.ai && S.job.ai.job && S.job.ai.job.k === 'build') return;                 // 一次只派一個人去
  if (PL.isP && PL.side === side) { if (GS.barrs.some(b => b.own === PL && b.type !== 'rally')) return; if (ROLE[PL.role].build && GS.t < K.wait) return; }     // 玩家蓋了就不跟他搶；玩家是工兵，先等一等看他蓋不蓋
  else if (GS.t < 6) return;
  const lim = D.cp && side !== D.attacker ? K.def : K.att; let n = 0; for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i]; if (b.ai && b.side === side && b.type !== 'rally' && b.type !== 'wreck') n++; } if (n >= lim) return;
  if (!S.slots) S.slots = aiBarrSlots(side);
  for (let i = 0; i < S.slots.length && i < lim; i++) { const type = S.slots[i][0], p = S.slots[i][1]; if (barrCount(type, u) >= CFG.BARR[type].cap) continue;
    if (GS.barrs.some(b => b.side === side && b.type !== 'rally' && hyp(b.x - p.x, b.z - p.z) < 5)) continue;                     // 這個位置已經有了
    if (hyp(p.x - u.x, p.z - u.z) > 140 || !inWorld(p.x, p.z) || gridBlocked(p.x, p.z, p.y) || GS.barrs.some(b => hyp(b.x - p.x, b.z - p.z) < CFG.BARR_GAP + 0.5)) continue;
    A.job = { k: 'build', type, x: p.x, z: p.z, y: p.y, a: p.a }; S.job = u; return; }
}

/* ---------- 移動 ---------- */
let PATH_N = 0;                          // 這一個模擬步裡已經做了幾次 A*
function aiGoTo(u, x, z, k) { const A = u.ai; A.gx = x; A.gz = z; A.gk = k; }
/* 沿流場走一步。順路的格全被停着的車佔住（_fo.jam）就繞路：先用 A* 走到 flowDetour 找到的落腳點（A* 避開被佔住的格），到了或者過了八秒再跟流場走 */
function aiGoFlow(u, F, k) {
  const A = u.ai; if (!F) return false;
  if (A.detF) { if (A.detF === F && A.detT > GS.t && hyp(A.detX - u.x, A.detZ - u.z) > 1.7 && aiPathTo(u, A.detX, A.detZ, A.detY, 0, k)) return true; A.detF = null; }
  if (!flowStep(F, u.x, u.z, u.y, _fo)) return false; A.fd = _fo.d;
  if (_fo.jam && A.pathFail <= GS.t) {
    if (!flowDetour(F, u.x, u.z, u.y, _fo)) A.pathFail = GS.t + 1;
    else { A.detX = _fo.x; A.detZ = _fo.z; A.detY = _fo.y; A.detT = GS.t + 8; if (aiPathTo(u, A.detX, A.detZ, A.detY, 0, k)) { A.detF = F; return true; } }
    if (!flowStep(F, u.x, u.z, u.y, _fo)) return false; }
  A.gx = _fo.x; A.gz = _fo.z; A.gk = k; return true;
}
/* 去指定地點（A*）。tol > 0：目標會移動，走遠了才重新規劃 */
function aiPathTo(u, x, z, y, tol, k) {
  const A = u.ai;
  if (!A.path || hyp(A.pathX - x, A.pathZ - z) > (tol || 0.05)) { if (A.pathFail > GS.t) return false;
    if (!(tol && A.path && A.pathT > GS.t)) {
      if (PATH_N >= 2) { if (!A.path) return false; }                 // 這一步已經算過兩條路：留到下一步再算（不讓幾個人同時尋路疊成一下卡頓）
      else { PATH_N++; A.path = findPath(u.x, u.z, u.y, x, z, y, 4000); A.pathX = x; A.pathZ = z; A.pi = 0; A.pathT = GS.t + 0.9; if (!A.path) { A.pathFail = GS.t + 1.5; return false; } } } }
  const P = A.path; while (A.pi < P.length && hyp(P[A.pi].x - u.x, P[A.pi].z - u.z) < 1.7) A.pi++;
  if (A.pi >= P.length) aiGoTo(u, x, z, k || 1); else aiGoTo(u, P[A.pi].x, P[A.pi].z, k || 1); return true;
}
/* 直線 (x0,z0)–(x1,z1) 上擋着甚麼：2＝擋人的路障；1＝停着的車或殘骸；0＝沒有 */
function lineBlock(x0, z0, x1, z1, y) {
  const n = Math.ceil(hyp(x1 - x0, z1 - z0) / 0.4) || 1; let r = 0;
  for (let k = 0; k <= n; k++) { const x = lerp(x0, x1, k / n), z = lerp(z0, z1, k / n);
    for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i]; if (!b.blockU || Math.abs(b.y - y) > 2 || barrDist(b, x, z) >= b.r + BODY_R) continue; if (b.type !== 'wreck') return 2; r = 1; }
    if (!r) for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v.dead || Math.abs(v.y - y) > 2 || Math.abs(v.spd) > 0.5) continue; const C = CFG.VEH[v.kind], l = vehLocal(v, x, z); if (Math.abs(l[0]) < C.len / 2 + BODY_R && Math.abs(l[1]) < C.wid / 2 + BODY_R) { r = 1; break; } } }
  return r;
}
function aiFace(u, a, dt) { u.ang += clamp(angDiff(a, u.ang), -8 * dt, 8 * dt); }
/* 繞開障礙：把行進方向（_sv[0], _sv[1]）往切線方向推。寫成頂層函數 + 暫存陣列，不用閉包（閉包每次呼叫都要配記憶體） */
const _sv = new Float64Array(2);
function steerAvoid(u, cx, cz, rr) {
  const ex = u.x - cx, ez = u.z - cz, ed = Math.sqrt(ex * ex + ez * ez); if (ed >= rr || ed < 0.01) return;
  const dx = _sv[0], dz = _sv[1], w = (rr - ed) / rr * 2.4, tx = -ez / ed, tz = ex / ed, sg = (tx * dx + tz * dz) >= 0 ? 1 : -1;
  _sv[0] = dx + (ex / ed * 0.7 + tx * sg) * w; _sv[1] = dz + (ez / ed * 0.7 + tz * sg) * w;
}
function aiSteer(u, dt, faceT) {
  const A = u.ai, R = ROLE[u.role]; let vx = 0, vz = 0;
  if (A.gk > 0) { let dx = A.gx - u.x, dz = A.gz - u.z; const d = hyp(dx, dz);
    if (d > 0.25) { _sv[0] = dx / d; _sv[1] = dz / d;
      const zs = GS.zones, bs = GS.barrs, vs = GS.vehs, job = A.job, jb = job ? job.b : null, jv = job ? job.v : null, masked = u.gear.mask > 0, uy = u.y;
      for (let i = 0; i < zs.length; i++) { const z = zs[i]; if ((z.type === 'gas' && masked) || Math.abs(z.y - uy) > 2.2 || z.off > GS.t) continue; const ex = u.x - z.x, ez = u.z - z.z, er = z.r + 2; if (ex * ex + ez * ez < er * er) steerAvoid(u, z.x, z.z, er); }
      for (let i = 0; i < bs.length; i++) { const b = bs[i]; if (Math.abs(b.y - uy) > 2 || !(b.blockU || b.type === 'fire')) continue; if (jb === b) continue; const ex = u.x - b.x, ez = u.z - b.z, er = b.r + 1.3 + (b.hl || 0); if (ex * ex + ez * ez > er * er) continue;      // 遠的不用細算
        if (b.hl) { const c = Math.cos(b.ang), s = Math.sin(b.ang), t = clamp(-(u.x - b.x) * s + (u.z - b.z) * c, -b.hl, b.hl); steerAvoid(u, b.x - s * t, b.z + c * t, b.r + 1.2); } else steerAvoid(u, b.x, b.z, b.r + 1.3); }
      for (let i = 0; i < vs.length; i++) { const v = vs[i]; if (v.dead || v === jv || Math.abs(v.y - uy) > 2) continue; const ex = u.x - v.x, ez = u.z - v.z, er = CFG.VEH[v.kind].len / 2 + 1.1 + (v.side !== u.side ? Math.abs(v.spd) * 0.5 : 0); if (ex * ex + ez * ez < er * er) steerAvoid(u, v.x, v.z, er); }
      dx = _sv[0]; dz = _sv[1];
      if (A.sideT > 0) { A.sideT -= dt; dx += Math.cos(A.sideA) * 1.7; dz += Math.sin(A.sideA) * 1.7; }
      const l = hyp(dx, dz) || 1, back = faceT && (dx * Math.cos(u.ang) + dz * Math.sin(u.ang)) / l < -0.35 ? 0.75 : 1;                 // 面向敵人倒後走：跟玩家一樣比較慢
      const sp = R.speed * Math.min(1.36, A.gk) * (u.guard ? 0.62 : 1) * (u.wet > 0 ? CFG.JET.slow : 1) * back * Math.min(1, d / 0.5 + 0.3) * stv(CFG.STANCE.speed, u.stK); vx = dx / l * sp; vz = dz / l * sp; } }
  A.stuckT += dt;
  if (A.stuckT > 0.9) { const mv = hyp(u.x - A.lx, u.z - A.lz);
    if (A.gk > 0.3 && hyp(A.gx - u.x, A.gz - u.z) > 1 && mv < 0.3) { A.stuckN++; A.sideT = 0.7; A.sideA = Math.random() * TAU; A.pathX = 1e9; A.spotT = 0;
      if (A.stuckN >= 5) { A.stuckN = 0; let q = null;
        /* 被停着的車、殘骸夾住（去下一個路點的直線穿過車身）：路點就在兩三步之外、站得下、中間沒有牆，就直接擠過去。路障不可以這樣穿過 */
        if (hyp(A.gx - u.x, A.gz - u.z) < 3.2 && lineBlock(u.x, u.z, A.gx, A.gz, u.y) === 1) { q = standNear(A.gx, A.gz, u.y, 0.6); if (q && !(spotClear(q[0], q[2], q[1]) && walkLine(u.x, u.z, u.y, q[0], q[2], q[1]))) q = null; }
        /* 否則移回所在導航格的格心附近（格心未必站得住：橋面層的格，格心可能剛好在橋邊外） */
        if (!q) { const n = nodeAt(u.x, u.z, u.y), nv = WD.nav; if (n >= 0) { const m = n % nv.N; q = standNear(((m % nv.NW) + 0.5) * NAVC, (((m / nv.NW) | 0) + 0.5) * NAVC, nv.h[n], 1.2); } }
        if (q) { u.x = q[0]; u.y = q[1]; u.z = q[2]; } } }
    else A.stuckN = 0; A.lx = u.x; A.lz = u.z; A.stuckT = 0; }
  if (faceT) { aiFace(u, Math.atan2(faceT.z - u.z, faceT.x - u.x), dt); if (u.atkT > 0.5) u.pitch = lerp(u.pitch, Math.atan2((faceT.y || u.y) - u.y, hyp(faceT.x - u.x, faceT.z - u.z) || 1), 0.2); }
  else { if (vx || vz) aiFace(u, Math.atan2(vz, vx), dt); u.pitch *= 0.9; }
  u.sprint = A.gk > 1.15 && !faceT; u.st = aiStance(u, !vx && !vz, faceT);
  unitPhys(u, vx, vz, dt);
}
/* 蹲不蹲：要走就站着。站定了——遠程的在射擊位置上（aiRanged 定的 A.cr）、彈倉正在補，就蹲着打；
   眼前沒有人的時候蹲幾秒、站起來看幾秒，輪流（一直蹲在矮牆後面就甚麼都看不見）。舉着盾、在半空不蹲 */
function aiStance(u, still, faceT) {
  const A = u.ai; if (!still || u.guard || !u.onG) { A.crT = GS.t + 0.5; return 0; }
  if (faceT) return A.see && (A.cr || (u.cur === 'rubber' && u.w.rubber.rel > 0)) ? 1 : 0;
  if (GS.t >= A.crT) { A.crT = GS.t + (u.st ? rnd(1.5, 3) : rnd(2.5, 4.5)); return u.st ? 0 : 1; }
  return u.st;
}

/* ---------- 攻擊 ---------- */
function aiShootAt(u, wn, t, td, ground) {
  const W = CFG.W[wn], ws = u.w[wn]; if (!ws || ws.cd > 0 || ws.rel > 0 || (W.mag && ws.mag <= 0)) return false;
  const C = AIC[wn], dk = u.side === GS.side && !isTrain() ? DIFF.ally : t.isP ? DIFF.aimP : DIFF.aim, tof = td / (W.speed * 0.92), tx = t.x + (t.vx || 0) * tof * 0.85, tz = t.z + (t.vz || 0) * tof * 0.85, ty = ground ? t.y + 0.15 : t.y + (Math.random() < 0.1 / dk ? 0.85 : 0.58) * hitTop(t);            /* 瞄胸口，偶然瞄頭；對方蹲下就跟着瞄低 */
  if (wn === 'molotov') for (let a$i = 0, a$a = GS.units, a; (a = a$a[a$i]); a$i++) if (a.alive && a.side === u.side && hyp(a.x - tx, a.z - tz) < W.zr + 1.4) return false;
  const sy = eyeY(u) - 0.08, dx = tx - u.x, dz = tz - u.z, d = hyp(dx, dz) || 1; let th = ballistic(d, ty - sy, W.speed, W.grav, false); if (th === null) return false;
  const err = (C.err + d * 0.0005) * dk * (u.spd > 1.5 ? 1.6 : 1) * (t.isP ? 1.12 : 1), ya = Math.atan2(dz, dx) + gauss() * err; th += gauss() * err * 0.7; u.pitch = th;
  const ok = fireW(u, wn, [Math.cos(ya) * Math.cos(th), Math.sin(th), Math.sin(ya) * Math.cos(th)], 1); if (ok && wn === 'rubber') ws.cd += rnd(0.1, 0.36); else if (ok && wn === 'bow') ws.cd += W.drawT + rnd(0, 0.3); else if (ok && wn === 'slingshot') ws.cd += rnd(0.15, 0.4); return ok;          /* AI 不會每一發都趕在最短的間隔打出去 */
}
function aiAttack(u, t, td, dt) {
  const A = u.ai, R = ROLE[u.role], prim = R.prim, W = CFG.W[prim];
  if (A.react > 0) { A.react -= dt; return; }
  if (W.melee) {
    if (td < W.range + 0.25 && Math.abs(t.y - u.y) < 1.6) { if (Math.abs(angDiff(Math.atan2(t.z - u.z, t.x - u.x), u.ang)) < 0.75) { u.guard = false; fireW(u, prim, null); } }
    else if (R.sec === 'brick' && td > 5 && td < 24 && u.w.brick.cd <= 0 && u.w.brick.mag > 0) { u.guard = false; aiShootAt(u, 'brick', t, td); }      // 放低盾擲磚
    return; }
  if (prim === 'rubber') {
    A.gasT -= dt;
    if (A.gasT <= 0 && u.w.teargas && u.w.teargas.mag > 0 && td > 10 && td < 55) { A.gasT = rnd(2.5, 6); let n = 0; for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) if (e.alive && e.side !== u.side && hyp(e.x - t.x, e.z - t.z) < 6) n++; if (n >= 2 || Math.random() < 0.3) { if (aiShootAt(u, 'teargas', t, td, true)) return; } }
    if (td < W.range) aiShootAt(u, 'rubber', t, td); return; }
  if (prim === 'molotov') { const fw = u.w.firework; A.gasT -= dt;            // 汽油彈擲不到的距離，隔一陣放一發煙花
    if (A.gasT <= 0 && fw && fw.mag > 0 && fw.cd <= 0 && td > 26 && td < 58 && aiShootAt(u, 'firework', t, td)) { A.gasT = rnd(18, 30); return; }
    if (td > 6 && td < 27) aiShootAt(u, 'molotov', t, td, true); return; }
  if (td < W.range) aiShootAt(u, prim, t, td);
}

/* ---------- 走位 ---------- */
/* 近戰：衝上去；夠近就繞着對手走位；沒氣就舉盾後退 */
function aiMelee(u, t, td, dt) {
  const A = u.ai, prim = ROLE[u.role].prim, W = CFG.W[prim], ux = (t.x - u.x) / td, uz = (t.z - u.z) / td;
  if (A.backT > 0) { A.backT -= dt; u.guard = u.gear.blocker > 0; aiGoTo(u, u.x - ux * 3, u.z - uz * 3, 0.95); return true; }
  if (td > A.chase || Math.abs(t.y - u.y) > 2.6 || (A.regroup && td > 6)) { u.guard = u.gear.blocker > 0 && td < 60; return false; }        // 還未夠近：舉盾，跟大隊一起推進
  if (td > W.range - 0.4) {
    u.guard = u.gear.blocker > 0 && td > 8 && GS.t - u.lastHurt < 1.6 && !CFG.W[ROLE[t.role].prim].melee;        // 冒着槍林彈雨推進時舉盾
    const k = 1.3;
    if ((td < 14 && !railCross(u.x, u.z, t.x, t.z, u.y)) || walkClear(u.x, u.z, u.y, t.x, t.z)) aiGoTo(u, t.x, t.z, k); else if (!aiPathTo(u, t.x, t.z, t.y, 4, k)) aiGoTo(u, t.x, t.z, k);
  } else {
    A.strafeT -= dt; if (A.strafeT <= 0) { A.strafeT = rnd(0.5, 1.2); A.strafe = -A.strafe; }
    const r = W.range - 0.8; aiGoTo(u, t.x - ux * r - uz * A.strafe * 1.5, t.z - uz * r + ux * A.strafe * 1.5, 0.75);
    if (u.stam < CFG.STAM.cost[prim] && td < 4) A.backT = 1.0;
  }
  return true;
}
/* 遠程：每隔一兩秒在附近找一個更好的位置（有視線、距離合適、有矮掩體、不扎堆），到位後左右碎步 */
function aiPickSpot(u, t, td, C, hide) {
  const A = u.ai, F = objF(u.side), n0 = F ? nodeAt(u.x, u.z, u.y) : -1, d0 = n0 >= 0 ? F[n0] : 0, push = A.push;
  const ideal = push ? Math.max(C.min + 2, C.max * 0.42) : (C.min + C.max) * 0.5, tx = t.x, tz = t.z, ty = t.y + hitTop(t) * 0.63;
  const post = A.post && GS.D.cp && u.side !== GS.D.attacker && !(GS.att > 0) ? A.post : null; let bx = u.x, bz = u.z, bs = -1e9;
  for (let k = 0; k < 11; k++) {
    let x = u.x, z = u.z; if (k) { const a = Math.random() * TAU, r = rnd(2.5, 9); x += Math.cos(a) * r; z += Math.sin(a) * r; }
    if (!inWorld(x, z)) continue; const y = gridFloor(x, z, u.y); if (Math.abs(y - u.y) > 1.2 || gridBlocked(x, z, y)) continue; if (k && !walkClear(u.x, u.z, u.y, x, z)) continue;
    const dT = hyp(tx - x, tz - z) || 1, los = losClear(x, y + 1.52, z, tx, ty, tz); let s = hide ? (los ? -2 : 3) : los ? 3 : -2.5;
    if (hide) s -= Math.max(0, 24 - dT) * 0.22; else { s -= Math.abs(dT - ideal) * 0.13; if (dT < C.min) s -= (C.min - dT) * 0.6; if (dT > C.max) s -= (dT - C.max) * 0.3; }
    if (los && !hide) { const cx = x + (tx - x) / dT * 1.3, cz = z + (tz - z) / dT * 1.3; if (gridSolid(cx, y + 0.55, cz) || coverAt(cx, cz, y)) s += 1.4; }
    if (inZone(x, y, z, 'fire', 1) || (u.gear.mask <= 0 && inZone(x, y, z, 'gas', 0.5))) s -= 7;
    for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'fire' && hyp(b.x - x, b.z - z) < b.r + 1) s -= 7;
    for (let a2$i = 0, a2$a = GS.units, a2; (a2 = a2$a[a2$i]); a2$i++) { if (a2 === u || !a2.alive || a2.dummy) continue; const dd = Math.abs(a2.x - x) + Math.abs(a2.z - z); if (a2.side === u.side) { if (dd < 2.4) s -= 1.2; } else if (dd < 8 && CFG.W[ROLE[a2.role].prim].melee) s -= 2.2; }
    if (F && d0 < 1e8 && !hide) { const n = nodeAt(x, z, y); if (n >= 0 && F[n] < 1e8) s += (d0 - F[n]) * (push ? 0.5 : A.regroup ? -0.45 : 0.16); }
    if (post) { const dp = hyp(post.x - x, post.z - z); if (dp > 14) s -= (dp - 14) * 0.5; }
    s -= hyp(x - u.x, z - u.z) * 0.05; if (!k) s += 0.35;
    if (s > bs) { bs = s; bx = x; bz = z; }
  }
  return { x: bx, z: bz };
}
function aiRanged(u, t, td, dt) {
  const A = u.ai, C = AIC[ROLE[u.role].prim]; A.spotT -= dt;
  if (A.spotT <= 0 || !A.spot) { A.spotT = rnd(1.0, 2.1); A.spot = aiPickSpot(u, t, td, C); A.strafe = -A.strafe;
    A.cr = td > 9 && Math.random() < 0.5 && losClear(A.spot.x, u.y + CFG.STANCE.eye[1], A.spot.z, t.x, t.y + hitTop(t) * 0.68, t.z); }          // 這一個位置：一半機會蹲下來打（蹲着也要看得見對方），否則左右碎步
  const s = A.spot, d = hyp(s.x - u.x, s.z - u.z);
  if (d > 1.0) aiGoTo(u, s.x, s.z, td < C.min ? 1.2 : 1.05);
  else if (!A.cr) aiGoTo(u, s.x - (t.z - u.z) / td * A.strafe * 1.4, s.z + (t.x - u.x) / td * A.strafe * 1.4, 0.5);          // 到位：左右碎步，不站樁
  return true;
}

/* ---------- 駕駛 ----------
   玩家不在的那一方，車由 AI 自己開：在基地上車，沿着夠闊的路駛向目的地，前面有敵人就撞過去；
   到了目的地、車身快要報銷、開了太久或者卡死，就停車下來步戰。玩家那一方的車留給玩家。 */
/* 離 (x, z, y) 最近、車輛走得通的導航格（六格之內）；沒有就回傳 -1。給了流場 F 的話，只取流場到得了的格（橋頭上下兩層疊在一起時，取通往目的地的那一層） */
function vehNode(x, z, y, F) {
  const nv = WD.nav, V = nv.veh, N = nv.N, nx = clamp((x / NAVC) | 0, 0, nv.NW - 1), nz = clamp((z / NAVC) | 0, 0, nv.NH - 1); let best = -1, bd = 1e9;
  for (let r = 0; r <= 6 && best < 0; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const ax = nx + dx, az = nz + dz; if (ax < 0 || az < 0 || ax >= nv.NW || az >= nv.NH) continue;
    for (let L = 0; L <= N; L += N) { const m = L + az * nv.NW + ax; if (V[m] && Math.abs(nv.h[m] - y) < 1.6 && !(F && F[m] >= 1e8)) { const d = dx * dx + dz * dz + Math.abs(nv.h[m] - y) * 0.1; if (d < bd) { bd = d; best = m; } } } }
  return best;
}
/* 泊車位：由導航格 g 出發、車開得到的 24 米範圍內最空曠的一格（四周 10 米內車輛走得通的格最多；一樣空曠就取離 g 最近的）。
   同一方的車都開到同一個終點：擠在窄路上會把自己人的來路堵死；停在空地上，行人可以從旁邊繞過，車也成了掩體。 */
function vehPark(g) {
  const nv = WD.nav, N = nv.N, NW = nv.NW, V = nv.veh, h = nv.h, gx = g % N % NW, gz = (g % N / NW) | 0, q = [g], seen = new Set(q); let best = g, bs = -1, bd = 1e9;
  for (let k = 0; k < q.length; k++) { const n = q[k], x = n % N % NW, z = (n % N / NW) | 0, dd = (x - gx) * (x - gx) + (z - gz) * (z - gz); let s = 0;
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const xx = x + a, zz = z + b; if (xx < 0 || zz < 0 || xx >= NW || zz >= nv.NH) continue; const m = zz * NW + xx; if ((V[m] && Math.abs(h[m] - h[n]) < 1.2) || (V[N + m] && Math.abs(h[N + m] - h[n]) < 1.2)) s++; }
    if (s > bs || (s === bs && dd < bd)) { bs = s; bd = dd; best = n; }
    const c = navNeighbors(n, _nb); for (let j = 0; j < c; j += 2) { const t = _nb[j]; if (!V[t] || seen.has(t)) continue; const tx = t % N % NW, tz = (t % N / NW) | 0; if ((tx - gx) * (tx - gx) + (tz - gz) * (tz - gz) <= 144) { seen.add(t); q.push(t); } } }
  return best;
}
/* 行車流場。aims：想去的位置，由最想去的排起。取第一個這一方的車開得到的；全部開不到（議事廳、平台上面），就在開得到的地方當中找離最後一個最近的：停在最近的路上。
   終點是那個位置附近的泊車位（見 vehPark）。lazy：只開工，回傳一份可以分幾次做的工作（見 flowBegin）。 */
function vehFlow(side, aims, lazy) {
  const nv = WD.nav, N = nv.N, vc = nv.vc, can = new Uint8Array(nv.vn + 1); let any = false, g = -1, aim = null;
  for (const v of GS.vehs) if (v.side === side) { const n = vehNode(v.x, v.z, v.y); if (n >= 0) any = can[vc[n]] = 1; }
  if (!any || !aims.length) return null;
  for (aim of aims) { g = vehNode(aim.x, aim.z, aim.y); if (g >= 0 && can[vc[g]]) break; g = -1; }
  if (g < 0) { let bd = 1e9; for (let i = 0; i < vc.length; i++) { if (!can[vc[i]]) continue; const n = i % N, dx = (n % nv.NW + 0.5) * NAVC - aim.x, dz = (((n / nv.NW) | 0) + 0.5) * NAVC - aim.z, d = dx * dx + dz * dz + (Math.abs(nv.h[i] - aim.y) > 2.5 ? 1e6 : 0); if (d < bd) { bd = d; g = i; } } }
  return g < 0 ? null : lazy ? flowBegin([vehPark(g)], true) : buildFlow([vehPark(g)], true);
}
/* 車要開到哪裡（由最想去的排起，見 vehFlow）。route 是開車那一方去目標的路線；def＝開車的是守方。
   守方：佔領點裡面——車停在點內是掩體，隊友會留在點內守；停在點外的話，隊友躲到車後面，佔領點反而沒有人。車開不進去，就停在自己人來的路上、佔領點邊緣外 short 米。
   攻方：自己人來的路上、佔領點邊緣外 short 米——下車再攻進去。
   自由混戰（route 由警方基地到抗爭者基地）：戰場中央靠自己一邊 short 米——一個人先衝到中央，只會白白倒下。 */
function vehAims(cp, route, def) {
  const sh = CFG.AI_DRV.short, out = [], at = (k, want) => { let b = null, bd = 1e9; for (const p of route) { const e = Math.abs(p[k] - want); if (e < bd) { bd = e; b = p; } } if (b) out.push(b); };
  if (cp) { if (def) at('d', 0); at('d', (cp.r + sh) / NAVC); }
  else if (GS.mid.s !== undefined) at('s', GS.mid.s + (other(GS.side) === 'pol' ? -sh : sh));
  return out;
}
/* 下一個行車路點：沿流場向前看最多四格；中途要是會切過走不通的地方，就看近一點。回傳 false＝這裡沒有路 */
const _vp = new Int32Array(5);
function vehWay(F, v, out) {
  const nv = WD.nav, N = nv.N, V = nv.veh; let n = vehNode(v.x, v.z, v.y, F), k = 0; if (n < 0) return false;
  out.d = F[n];
  for (; k < 4; k++) { const c = navNeighbors(n, _nb); let b = -1, bd = F[n]; for (let j = 0; j < c; j += 2) { const t = _nb[j]; if (F[t] < bd) { bd = F[t]; b = t; } } if (b < 0) break; n = _vp[k] = b; }
  for (; k > 1; k--) { const m = _vp[k - 1] % N, x = (m % nv.NW + 0.5) * NAVC, z = (((m / nv.NW) | 0) + 0.5) * NAVC; let ok = true;
    for (let s = 1; s < 3 && ok; s++) { const px = lerp(v.x, x, s / 3), pz = lerp(v.z, z, s / 3), q = (((pz / NAVC) | 0) * nv.NW + ((px / NAVC) | 0)); if (!V[q] && !V[N + q]) ok = false; }
    if (ok) break; }
  if (k < 1) return false;
  const m = _vp[k - 1] % N; out.x = (m % nv.NW + 0.5) * NAVC; out.z = (((m / nv.NW) | 0) + 0.5) * NAVC; return true;
}
/* 量一次車程：由導航格 n 沿行車流場 F 開到終點有多少米（流場的數值有路面加權，不是米數，所以要實際走一遍），記在 v.ride；
   終點離目標還要走多遠（行人流場 W 的數值）記在 v.rideW */
function vehRide(v, F, W, n) {
  let len = 0;
  for (let k = 0; k < 1500; k++) { const c = navNeighbors(n, _nb); let b = -1, bd = F[n], st = 1; for (let j = 0; j < c; j += 2) { const t = _nb[j]; if (F[t] < bd) { bd = F[t]; b = t; st = _nb[j + 1]; } } if (b < 0) break; len += (st > 1.2 ? 1.414 : st < 0.5 ? 0 : 1) * NAVC; n = b; }
  v.ride = len; v.rideW = W[n] < 1e8 ? W[n] : 0;
}
/* 每半秒：替停着的車找一個司機（水炮車先找）。只挑手上沒有工作、附近沒有敵人的人；工兵不開車。
   坐車（走去取車＋車程）最多只可以比徒步慢 K.late 秒：車到了前線就是掩體，慢一點也值得，但繞一大圈才到的車就留在基地。裝甲車和水炮車例外——它們是用來開路、壓場的，不是用來趕路的。 */
/* 每半秒：標出停着不動的車和殘骸佔住的導航格。行人的流場和尋路會繞開這些格——車停在自己人來的路上時，後面的人不會一個個頂着車身走 */
const _busy = [];
function navBusy() {
  const nv = WD.nav, B = nv.busy, N = nv.N, NW = nv.NW; for (let i = 0; i < _busy.length; i++) B[_busy[i]] = 0; _busy.length = 0;
  const mark = (x, z, R, y, inside) => { for (let nz = Math.max(0, ((z - R) / NAVC) | 0), z1 = Math.min(nv.NH - 1, ((z + R) / NAVC) | 0); nz <= z1; nz++) for (let nx = Math.max(0, ((x - R) / NAVC) | 0), x1 = Math.min(NW - 1, ((x + R) / NAVC) | 0); nx <= x1; nx++) {
      if (!inside((nx + 0.5) * NAVC, (nz + 0.5) * NAVC)) continue; for (let m = nz * NW + nx, k = 0; k < 2; k++, m += N) if (nv.ok[m] && Math.abs(nv.h[m] - y) < 2 && !B[m]) { B[m] = 1; _busy.push(m); } } };
  for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v.dead || Math.abs(v.spd) > 0.3) continue; const C = CFG.VEH[v.kind], hl = C.len / 2 + 0.5, hw = C.wid / 2 + 0.5;
    mark(v.x, v.z, hyp(hl, hw), v.y, (x, z) => { const l = vehLocal(v, x, z); return Math.abs(l[0]) <= hl && Math.abs(l[1]) <= hw; }); }
  for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i]; if (b.type === 'wreck') mark(b.x, b.z, b.hl + b.r + 0.5, b.y, (x, z) => barrDist(b, x, z) <= b.r + 0.5); }
}
function aiCrew() {
  const K = CFG.AI_DRV, side = other(GS.side), F = GS.FV; if (!F || GS.over || GS.t < K.wait || (GS.sb && GS.sb.calm)) return;
  const W = GS.D.cp ? GS.F.cp : GS.F[GS.side];              // W：徒步去目標的流場
  let n = 0; for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v.dead || v.side !== side) continue; if (v.crew && !(v.crew.alive && v.crew.ai.job && v.crew.ai.job.v === v)) v.crew = null; if (v.drv || v.crew) n++; }
  for (let gun = 1; gun >= 0; gun--) for (let i = 0, vs = GS.vehs; i < vs.length && n < K.max; i++) { const v = vs[i]; if (!v.gun === !!gun || v.dead || v.side !== side || v.drv || v.crew || v.idle > GS.t) continue;
    const vn = vehNode(v.x, v.z, v.y, F); if (vn < 0 || F[vn] < K.arrive * 5) { v.idle = GS.t + 10; continue; }                    // 開不出去，或者已經在終點附近（靠了邊的車離終點有十米八米）
    if (v.rideF !== F) { v.rideF = F; vehRide(v, F, W, vn); }                    // 車程只量一次（車停在哪裡、去哪個終點都沒有變）
    const C = CFG.VEH[v.kind], ride = v.ride / (Math.min(K.vmax, C.top * K.fast) * 0.8) + 3; let best = null, bd = K.reach;
    for (let j = 0, U = GS.units; j < U.length; j++) { const u = U[j], A = u.ai; if (!A || !u.alive || u.side !== side || u.veh || u.cata || u.tmp || u.busy > 0 || u.heal > 0 || A.job || A.nearD < 40 || ROLE[u.role].build || Math.abs(u.y - v.y) > 3) continue;
      const d = hyp(u.x - v.x, u.z - v.z); if (d >= bd) continue; const un = nodeAt(u.x, u.z, u.y), sp = ROLE[u.role].speed; if (un < 0 || W[un] >= 1e8) continue;
      if (C.crush || v.gun || d / sp + ride < Math.abs(W[un] - v.rideW) * NAVC / sp + K.late) { bd = d; best = u; } }
    if (best) { best.ai.job = { k: 'drive', v }; v.crew = best; n++; } }
}
function aiDriveStart(u) { const A = u.ai; A.dT = 0; A.dOut = false; A.dRev = 0; A.dRevS = 0; A.dStuck = 0; A.dTry = 0; A.dScan = 0; A.dTgt = null; A.dOff = 0; A.dSide = 1; A.dSideT = 0; A.dJam = false; A.dHot = false; A.dX = u.x; A.dZ = u.z; A.dHold = 0; A.dPt = 0; A.dFv = null; A.dIdle = 0; A.tgt = null; A.see = false; A.path = null; A.pathX = 1e9; }
/* 下車。卡死過、或者幾乎沒有動過就要棄的車＝被困住了：十分鐘內不再有人去試 */
function aiDismount(u) {
  const v = u.veh, A = u.ai, K = CFG.AI_DRV; v.idle = GS.t + (A.dTry > 4 || hyp(v.x - A.dX, v.z - A.dZ) < 12 ? K.again * 15 : K.again); v.rideF = null;
  exitVeh(u); v.thr = v.steer = 0; A.lx = u.x; A.lz = u.z; A.stuckT = 0; A.scanT = 0;
}
/* 撞人的目標：車頭正前方（CFG.AI_DRV 的 ramR 米、ramCos 的夾角之內），中間沒有東西擋着、車也開得到的敵人；取最順路的一個。
   範圍故意定得窄：車只會順勢撞向擋在路上的人，不會滿場追着人跑。 */
function aiRamTarget(v) {
  const c = Math.cos(v.ang), s = Math.sin(v.ang), nv = WD.nav, V = nv.veh, N = nv.N, K = CFG.AI_DRV; let best = null, bs = 1e9;
  for (let i = 0, U = GS.units; i < U.length; i++) { const e = U[i]; if (!e.alive || e.side === v.side || e.veh || e.rope || e.dummy || Math.abs(e.y - v.y) > 1.6) continue;
    const dx = e.x - v.x, dz = e.z - v.z, d = hyp(dx, dz); if (d > K.ramR || d < 2) continue; const f = (dx * c + dz * s) / d; if (f < K.ramCos) continue;
    const sc = d * (1.9 - f); if (sc >= bs) continue; let ok = true, y = v.y;
    for (let k = 1, n = Math.ceil(d / 2.5); k <= n && ok; k++) { const px = v.x + dx * k / n, pz = v.z + dz * k / n, q = (((pz / NAVC) | 0) * nv.NW + ((px / NAVC) | 0)); y = vehFloor(px, pz, y, 1.1); if ((!V[q] && !V[N + q]) || vehBlocked(v, px, pz, y, true)) ok = false; }
    if (ok) { bs = sc; best = e; } }
  return best;
}
/* 由車的位置朝 ang 方向、車頭前 dist 米之內有沒有東西擋着：沿左、中、右三條線每 0.3 米探一點（牆和欄杆最薄 0.3 米，疏了會漏）。對方的路障不算：直接撞開；撞不倒的樹和街燈也算 */
function vehAhead(v, C, ang, dist) {
  const c = Math.cos(ang), s = Math.sin(ang), hw = C.wid / 2 + 0.25, d0 = C.len / 2 + 0.5, d1 = C.len / 2 + dist;
  for (let k = -1; k <= 1; k++) { let y = v.y;            /* 每條線由車頭向前逐點跟着地面走：前面是上坡、落坡不算擋住，高度一下子差得遠的（牆、梯級、橋邊）才算 */
    for (let d = d0; d <= d1; d += 0.3) { const x = v.x + c * d - s * hw * k, z = v.z + s * d + c * hw * k; y = vehFloor(x, z, y, d === d0 ? vehTol(d0) : 0.25); const b = vehBlocked(v, x, z, y, true); if (b && (b === true || b.side === v.side || b.type === 'wreck')) return true;
      const p = poleNear(x, z, y, hw * 0.5); if (p >= 0 && !poleBreaks(p, C, Math.abs(v.spd) - 1)) return true; } }          // 樹和街燈：三條線相隔 hw，柱身再幼也有一條線探得到；撞得倒的照開過去
  return false;
}
/* 擋在車頭前面、自己一方 AI 放的路障（水馬、垃圾桶）。窄橋上一個水馬就夠把自己的車擋死：隊友把它搬走，讓車過去 */
function aiOwnBarr(v, C) {
  const c = Math.cos(v.ang), s = Math.sin(v.ang);
  for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i]; if (!b.ai || b.side !== v.side || b.type === 'rally' || Math.abs(b.y - v.y) > 2) continue;
    const dx = b.x - v.x, dz = b.z - v.z, f = dx * c + dz * s; if (f > 0 && f < C.len / 2 + 5 && Math.abs(dz * c - dx * s) < C.wid / 2 + b.r + (b.hl || 0) + 0.5) return b; }
  return null;
}
/* 靠邊停車：車是沿着自己人走的那條路開來的，停在路中間的話，之後每個經過的隊友都要繞過它。
   到了終點就向左前或右前方開離那條線（哪一邊空位多去哪一邊，最多 10 米；離樹和街燈至少 3 米，之後才開得出來）；兩邊都不夠 6 米就原地停。 */
function aiPullOver(v, A) {
  const nv = WD.nav, V = nv.veh; let bd = 0, ba = 0;
  for (let s = -1; s <= 1; s += 2) { const a = v.ang + s * 1.2, c = Math.cos(a), sn = Math.sin(a); let d = 0, y = v.y;
    for (; d < 12; d += 2) { const x = v.x + c * (d + 3), z = v.z + sn * (d + 3), m = ((z / NAVC) | 0) * nv.NW + ((x / NAVC) | 0); if (!inWorld(x, z)) break; y = vehFloor(x, z, y, 1.2); if (!(V[m] || V[nv.N + m]) || vehBlocked(v, x, z, y, true) || poleNear(x, z, y, 3) >= 0) break; }
    if (d > bd) { bd = d; ba = a; } }
  if (bd < 6) return;
  A.dPx = v.x + Math.cos(ba) * (bd - 1); A.dPz = v.z + Math.sin(ba) * (bd - 1); A.dPt = GS.t + 5;
}
/* AI 開水炮車：每半秒找一次目標——水柱射得到、中間沒有東西擋着的對方，取最近的；沒有人就找附近的火去撲。
   炮塔對準了才開水；水箱快空就停一停，回到四成才再噴。停火時不噴人，照樣滅火。 */
function aiJet(v, calm, dt) {
  const J = CFG.JET, m = vehWorld(v, 3.3, 0), mx = m[0], mz = m[1], my = v.y + 3.5, A = v.drv.ai;
  if ((A.jT -= dt) <= 0) { A.jT = 0.5; let bx = 0, bz = 0, by = 0, bd = J.range - 2, got = false;
    if (!calm) for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (!e.alive || e.veh || e.dummy || e.side === v.side) continue; const d = hyp(e.x - mx, e.z - mz); if (d < 5 || d >= bd || Math.abs(e.y - v.y) > 4 || !rayClear(mx, my, mz, e.x, e.y + 1.2, e.z)) continue; bd = d; bx = e.x; bz = e.z; by = e.y; got = true; }
    if (!got) for (let q$i = 0, q$a = GS.zones, q; (q = q$a[q$i]); q$i++) { if (q.type !== 'fire' || q.env || q.off > GS.t) continue; const d = hyp(q.x - mx, q.z - mz); if (d < 5 || d >= bd || Math.abs(q.y - v.y) > 4) continue; bd = d; bx = q.x; bz = q.z; by = q.y; got = true; }
    A.jOn = got; if (got) { v.aimA = Math.atan2(bz - mz, bx - mx); const th = ballistic(bd, by + 0.9 - my, J.speed, 9, false); v.aimP = th === null ? 0.5 : th; } }
  v.jet = !!A.jOn && Math.abs(angDiff(v.aimA, v.tur)) < 0.1 && (v.jet ? v.water > 0 : v.water > 0.4);
}
/* 水炮車到了位置（每半秒看一次）：司機留在車上噴水。噴不到人，就沿自己人去戰場的那條路再向前靠幾米（用靠邊停車的同一套開法），直到有人進入射程；前面走不通就停在那裡。
   戰線移到別處（行車流場換了）就再開過去；一分半鐘都沒有東西可噴，才下車。 */
function aiGunHold(u, v, F) {
  const A = u.ai, D = GS.D; A.dT = 0;
  if (F !== A.dFv) { aiDriveStart(u); return; }
  if (A.jOn) { A.dIdle = 0; return; }
  if ((A.dIdle += 0.5) > 90) { A.dOut = true; return; }
  const R = D.cp && u.side !== D.attacker ? GS.routeD : GS.route; let bi = -1, bd = 400;
  for (let i = 0; i < R.length; i++) { const p = R[i], d = (p.x - v.x) * (p.x - v.x) + (p.z - v.z) * (p.z - v.z); if (d < bd) { bd = d; bi = i; } }
  if (bi < 0 || bi >= R.length - 1) return;
  const p = R[Math.min(R.length - 1, bi + 4)]; if (vehNode(p.x, p.z, p.y) < 0 || (!D.cp && p.s > GS.mid.s)) return;          // 自由混戰：不越過戰場中央
  A.dPx = p.x; A.dPz = p.z; A.dPt = GS.t + 1.5;
}
const DRV_OFF = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];          // 繞路時試的方向（相對於想去的方向，弧度）
function aiDrive(u, dt) {
  const A = u.ai, v = u.veh, C = CFG.VEH[v.kind], K = CFG.AI_DRV, F = GS.FV, sp = Math.abs(v.spd); A.dT += dt;
  /* 下車：先煞停 */
  if (A.dOut || !F || v.hp < v.max * K.bail || A.dT > (v.gun ? K.run * 3 : K.run) || GS.over) { v.steer = 0; v.thr = sp > 0.6 ? -Math.sign(v.spd) : 0; if (sp < 3) aiDismount(u); return; }
  /* 到了終點：先靠邊（見 aiPullOver），再留在車上等隊友——車比人快，身邊 30 米內有三個自己人，或者等了 K.hold 秒才下車，不一個人衝出去 */
  if (A.dHold > 0) {
    if (GS.t < A.dPt && hyp(A.dPx - v.x, A.dPz - v.z) > 2.5 && !vehAhead(v, C, v.ang, 2)) { v.steer = clamp(angDiff(Math.atan2(A.dPz - v.z, A.dPx - v.x), v.ang) * 2.2, -1, 1); v.thr = v.spd < 3.5 ? 1 : v.spd > 5 ? -1 : 0; return; }
    A.dPt = 0; v.steer = 0; v.thr = sp > 0.6 ? -Math.sign(v.spd) : 0; if ((A.dScan -= dt) > 0) return; A.dScan = 0.5; if (v.gun) { aiGunHold(u, v, F); return; } let n = 0;
    for (let i = 0, U = GS.units; i < U.length; i++) { const q = U[i]; if (q !== u && q.alive && q.side === u.side && !q.veh && !q.dummy && (q.x - v.x) * (q.x - v.x) + (q.z - v.z) * (q.z - v.z) < 900) n++; }
    if (n >= 3 || GS.t > A.dHold) A.dOut = true; return; }
  /* 卡住：擋路的是自己人放的路障就搬走它；否則倒車、換個方向再試，試了幾次都不行就棄車 */
  if (A.dRev > 0) { A.dRev -= dt; v.thr = -1; v.steer = A.dRevS; return; }
  A.dStuck = sp < 0.7 ? A.dStuck + dt : 0;
  if (A.dStuck > 1.2) { A.dStuck = 0; const b = aiOwnBarr(v, C); if (b) rmBarr(b); else if (++A.dTry > 4) A.dOut = true; else { A.dRev = rnd(1.0, 1.6); A.dRevS = Math.random() < 0.5 ? -1 : 1; } return; }
  let tx, tz; const e = A.dTgt, scan = (A.dScan -= dt) <= 0;
  if (scan) { A.dScan = 0.2; A.dTgt = aiRamTarget(v); A.dHot = false; const r2 = K.near * K.near; for (let i = 0, U = GS.units; i < U.length; i++) { const q = U[i]; if (q.alive && q.side !== v.side && !q.dummy && (q.x - v.x) * (q.x - v.x) + (q.z - v.z) * (q.z - v.z) < r2) { A.dHot = true; break; } } }           // 附近有沒有敵人：決定開多快
  if (e && e.alive && !e.veh) { const tt = Math.min(1.2, hyp(e.x - v.x, e.z - v.z) / Math.max(4, sp)); tx = e.x + e.vx * tt * 0.6; tz = e.z + e.vz * tt * 0.6; }             // 對準他將會在的位置
  else { if (!vehWay(F, v, _fo)) { A.dOut = true; return; } if (_fo.d < K.arrive) { A.dHold = GS.t + K.hold; A.dFv = F; aiPullOver(v, A); return; } tx = _fo.x; tz = _fo.z; }
  /* 想去的方向被擋住（自己人的路障、殘骸、停着的車）：改走最接近而又通的方向；全部不通就慢慢靠過去。剛繞過哪一邊，之後三秒先試同一邊，不左右搖擺 */
  const des = Math.atan2(tz - v.z, tx - v.x), look = 3.5 + sp * 0.6;
  if (scan) { A.dJam = true; const sd = GS.t < A.dSideT ? A.dSide : 1; for (let i = 0; i < DRV_OFF.length; i++) { const o = i ? DRV_OFF[i] * sd : 0; if (vehAhead(v, C, des + o, look)) continue; A.dOff = o; A.dJam = false; if (o) { A.dSide = o > 0 ? 1 : -1; A.dSideT = GS.t + 3; } break; } if (A.dJam) A.dOff = 0; }
  const da = angDiff(des + A.dOff, v.ang), ad = Math.abs(da), want = A.dJam ? 2.6 : Math.min(K.vmax, C.top * (A.dHot ? K.cruise : K.fast)) * (ad > 1.1 ? 0.3 : ad > 0.45 ? 0.55 : 1) * (A.dOff ? 0.7 : 1);
  v.steer = clamp(da * 2.2, -1, 1); v.thr = v.spd < want - 0.5 ? 1 : v.spd > want + 1.5 ? -1 : 0;
}
/* 閃車：有人開着的車正朝這邊衝過來，就向車路的外側橫移。回傳 true＝正在閃。
   對方 AI 開的車：大約一秒半之內到就閃——AI 司機走固定路線、車速不高，行人看得出它往哪裡去。
   對方玩家開的車：到了車頭前 K.see 米才看得出它是衝着自己來，再過一個反應時間（DIFF.react）才動——車開得夠快就來不及閃，慢慢開過去是撞不到人的。
   自己人的車（玩家或 AI 開）：一秒之內到就讓路，不擋在車頭前面。 */
function aiDodge(u) {
  const A = u.ai, see = CFG.AI_DRV.see; let seen = false;
  for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v.dead || !v.drv || Math.abs(v.spd) < 3 || Math.abs(v.y - u.y) > 2) continue;
    const C = CFG.VEH[v.kind], sg = v.spd > 0 ? 1 : -1, c = Math.cos(v.ang) * sg, s = Math.sin(v.ang) * sg, rx = u.x - v.x, rz = u.z - v.z, along = rx * c + rz * s, lat = -rx * s + rz * c, own = v.side === u.side, pl = v.drv.isP && !own;
    if (along < 0 || along > C.len / 2 + (own ? Math.abs(v.spd) : pl ? see : Math.abs(v.spd) * 1.5) || Math.abs(lat) > C.wid / 2 + (own ? 1.0 : 1.7)) continue;
    if (pl) { seen = true; if (!A.dgS) A.dgS = GS.t; if (GS.t - A.dgS < DIFF.react) continue; }
    const k = lat >= 0 ? 1 : -1; aiGoTo(u, u.x - s * k * 5, u.z + c * k * 5, 1.3); return true; }
  if (!seen) A.dgS = 0;
  return false;
}

/* ---------- 每個 AI 單位的主迴圈 ---------- */
function aiTick(u, dt) {
  const A = u.ai, R = ROLE[u.role];
  if (u.veh) { aiDrive(u, dt); return; }
  A.gk = 0;
  A.scanT -= dt; if (A.scanT <= 0) { A.scanT = 0.28 + Math.random() * 0.2; aiScan(u); }
  let t = A.tgt; if (t && (!t.alive || t.rope || t.veh)) { t = A.tgt = null; A.see = false; }
  const td = t ? hyp(t.x - u.x, t.z - u.z) || 0.01 : 1e9, seeT = t && A.see ? t : null;
  if (!A.job && GS.rallyJob[u.side] === u) GS.rallyJob[u.side] = null;
  /* 施工／拆除中 */
  if (u.busy > 0) { const j = A.job; u.busy -= dt; u.guard = false;
    if (!j || (j.b && !GS.barrs.includes(j.b)) || (seeT && td < (R.build && j.k === 'clear' ? 1.8 : 3.2))) { u.busy = 0; if (j && j.b && j.b.clearBy === u) j.b.clearBy = null; A.job = null; }
    else if (u.busy <= 0) { u.busy = 0; if (j.k === 'build') { if (!buildCheck(u, j.type, j.x, j.z)) { addBarr(j.type, j.x, j.z, j.a, u); u.bCd = CFG.BUILD_CD; if (j.type !== 'rally') GS.aiBarr[u.side].n++; } } else if (j.k === 'clear') { rmBarr(j.b); sfx('thud', u.x, u.z); } A.job = null; }
    unitPhys(u, 0, 0, dt); return; }
  if (u.cata) { if (u.cata.crew === u) u.cata.crew = null; u.cata = null; }           // AI 不操作投石機（交給 AI 的測試單位若正在機上，先放手）
  if (R.build && u.side === 'prot' && u.cones > 0) { A.coneT -= dt; if (A.coneT <= 0) { A.coneT = rnd(0.8, 1.6); useCone(u); } }
  u.guard = false;
  /* 逃離火／煙 */
  let hz = inZone(u.x, u.y, u.z, 'fire', 0.7) || (u.gear.mask <= 0 ? inZone(u.x, u.y, u.z, 'gas', 0.3) : null);
  if (!hz) for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'fire' && Math.abs(b.y - u.y) < 2 && hyp(b.x - u.x, b.z - u.z) < b.r + 0.5) { hz = b; break; }
  if (hz) { if (u.heal > 0) medStop(u); const dx = u.x - hz.x, dz = u.z - hz.z, d = hyp(dx, dz) || 1; aiGoTo(u, u.x + dx / d * 4, u.z + dz / d * 4, 1.25); if (seeT) aiAttack(u, t, td, dt); aiSteer(u, dt, seeT); return; }
  if (aiDodge(u)) { if (u.heal > 0) medStop(u); if (seeT) aiAttack(u, t, td, dt); aiSteer(u, dt, seeT); return; }
  /* 急救包：受了傷、看不到敵人、敵人也不在附近，就停下來包紮；途中有敵人逼近就放棄，先應戰 */
  if (u.heal > 0) { if (seeT && td < 12) medStop(u); else { unitPhys(u, 0, 0, dt); return; } }
  else if (u.med > 0 && u.hp <= CFG.MED.aiHp && !seeT && A.nearD > CFG.MED.aiFar && GS.t - u.lastHurt > 1.2 && !A.job && u.onG) { if (!medStart(u)) { unitPhys(u, 0, 0, dt); return; } }
  const melee = isMelee(u), W = CFG.W[R.prim]; let moved = false;
  /* 敵方出生點在視線內：優先打掉。近戰的衝過去打一下；遠程的直接開火（身邊五米內有敵人時先自保） */
  const tb = A.tb && GS.barrs.includes(A.tb) ? A.tb : (A.tb = null);
  if (tb && !(seeT && td < 5)) { const bd = hyp(tb.x - u.x, tb.z - u.z) || 0.01;
    if (melee || R.build) { A.job = null; u.cur = R.prim;
      if (bd < W.range + tb.r * 0.6) { if (Math.abs(angDiff(Math.atan2(tb.z - u.z, tb.x - u.x), u.ang)) < 0.6) fireW(u, R.prim, null); }
      else if ((bd < 14 && !railCross(u.x, u.z, tb.x, tb.z, u.y)) || walkClear(u.x, u.z, u.y, tb.x, tb.z)) aiGoTo(u, tb.x, tb.z, 1.25); else if (!aiPathTo(u, tb.x, tb.z, tb.y, 0, 1.25)) aiGoTo(u, tb.x, tb.z, 1.25);
      aiSteer(u, dt, tb); return; }
    if (R.prim === 'molotov' ? (bd > 6 && bd < 27) : bd < W.range) aiShootAt(u, R.prim, tb, bd, R.prim === 'molotov'); }
  /* 工作：拆除、建造、上車 */
  const j = A.job;
  if (j) {
    if (j.k === 'drive') { const v = j.v, C = CFG.VEH[v.kind];
      if (v.dead || v.drv || v.crew !== u || (seeT && td < 18) || GS.t - u.lastHurt < 1.5) { if (v.crew === u) v.crew = null; A.job = null; }                   // 車沒了、有人先上了、敵人逼近：不去了
      else { const l = vehLocal(v, u.x, u.z); if (hyp(Math.max(0, Math.abs(l[0]) - C.len / 2), Math.max(0, Math.abs(l[1]) - C.wid / 2)) < 2.2 && Math.abs(v.y - u.y) < 2) { A.job = null; v.crew = null; if (enterVeh(u, v)) { aiDriveStart(u); return; } }
        else { if (!aiPathTo(u, v.x, v.z, v.y, 0, 1.25)) aiGoTo(u, v.x, v.z, 1.25); aiSteer(u, dt, null); return; } } }
    else if (j.k === 'clear') { const b = j.b; if (!GS.barrs.includes(b) || (b.clearBy && b.clearBy !== u) || (seeT && td < (R.build ? 2.2 : 5))) A.job = null;
      else { if (barrDist(b, u.x, u.z) < b.r + 1.5) { const tm = clearTime(u, b, !!R.build); if (!tm) A.job = null; else { u.busy = tm; b.clearBy = u; if (R.build) u.cur = 'hammer'; aiSteer(u, dt, b); return; } }
        else { aiGoTo(u, b.x, b.z, 1.1); if (seeT) aiAttack(u, t, td, dt); aiSteer(u, dt, seeT); return; } } }
    else if (j.k === 'build') { if (u.bCd > 0 || (seeT && td < 22) || GS.t - u.lastHurt < 1.5) A.job = null;
      else if (hyp(j.x - u.x, j.z - u.z) < 2.6 && Math.abs(j.y - u.y) < 1.5) { if (buildCheck(u, j.type, j.x, j.z)) A.job = null; else { u.busy = CFG.BARR[j.type].build; u.cur = 'hammer'; u.ang = j.a; unitPhys(u, 0, 0, dt); return; } }
      else if (aiPathTo(u, j.x, j.z, j.y, 0, 1.2)) { aiSteer(u, dt, null); return; } else A.job = null; }
  }
  /* 交戰 */
  if (seeT) {
    if (R.build) {                                                // 工兵：自衛為主，保持距離
      if (td < 5.5 && Math.abs(t.y - u.y) < 2.2) { if (td > W.range - 0.6) aiGoTo(u, t.x, t.z, 1.1); u.guard = u.gear.blocker > 0 && td > W.range + 0.5; moved = true; }
      else if (td < 34) { A.spotT -= dt; if (A.spotT <= 0 || !A.spot) { A.spotT = rnd(1.2, 2.2); A.spot = aiPickSpot(u, t, td, AIC.brick, true); } if (hyp(A.spot.x - u.x, A.spot.z - u.z) > 0.8) aiGoTo(u, A.spot.x, A.spot.z, 1.15); moved = true; } }       // 工兵不硬拼：找個對方看不到的位置
    else if (melee) moved = aiMelee(u, t, td, dt);
    else moved = aiRanged(u, t, td, dt);
    aiAttack(u, t, td, dt);
  } else if (t && !melee && !R.build && GS.t - A.lastSeen < 2.5 && hyp(A.sx - u.x, A.sz - u.z) > 3) { aiGoTo(u, A.sx, A.sz, 1.1); moved = true; A.spot = null; }       // 剛失去視線：追上去看看
  if (A.vt && !A.vt.dead && A.vt.drv) { const v = A.vt, vd = hyp(v.x - u.x, v.z - u.z); if (!seeT || vd < 14 || (R.prim === 'molotov' && td > 27)) aiShootAt(u, R.prim, { x: v.x, y: v.y, z: v.z, vx: Math.cos(v.ang) * v.spd, vz: Math.sin(v.ang) * v.spd }, vd, R.prim === 'molotov'); }        // 眼前沒有敵人，或者車已經衝到面前，才打車（汽油彈：敵人還遠就先燒車）
  if (!moved) aiObjective(u, dt, melee, seeT);
  aiSteer(u, dt, seeT);
}
/* 身邊沒有隊友、前面又有敵人：等一等後面的人（最多幾秒），不一個人衝上去 */
function aiWait(u, dt) { const A = u.ai; if (A.push || A.nearD > 50 || A.allies >= 1) { A.waitT = 0; return false; } A.waitT += dt; return A.waitT < 4.5; }
function aiObjective(u, dt, melee, seeT) {
  const A = u.ai, D = GS.D, cp = D.cp, k = A.nearD > 55 ? 1.3 : seeT && !melee ? 0.8 : 1.1;            // 附近沒有敵人就跑步趕路
  if (isTrain()) { if (GS.F.hunt && hyp(PL.x - u.x, PL.z - u.z) > 5) aiGoFlow(u, GS.F.hunt, 1.15); return; }
  if (A.regroup) { if (aiGoFlow(u, GS.F[u.side], 1.1) && A.fd < 8) A.gk = 0; return; }                    // 向己方來路後撤，與隊友會合
  if (cp) {
    if (u.side === D.attacker || GS.att > 0) {            // 進攻方；或守方發現有人入點 → 全員回防
      /* 進了點：在點內找位置站，到了再換下一個。未到內圈就卡住的（據點中央停了車或者有殘骸），同樣在點內找位置，不擠向中央；站的位置被佔住就換一個 */
      const dc = hyp(cp.x - u.x, cp.z - u.z);
      if ((dc < cp.r * 0.62 || (dc < cp.r && (A.hold || A.stuckN > 0))) && Math.abs(u.y - GS.cpY) < 3) { if (!A.hold || hyp(A.hold.x - u.x, A.hold.z - u.z) < 1.2 || A.stuckN > 1) A.hold = cpPoint(0.55); aiGoTo(u, A.hold.x, A.hold.z, 0.55); return; }
      A.hold = null;
      if (!aiGoFlow(u, GS.F.cp, k)) return;
      if (u.side === D.attacker && A.fd > cp.r / NAVC + 4 && aiWait(u, dt)) A.gk = 0;
    } else { if (A.stuckN > 2 && hyp(A.post.x - u.x, A.post.z - u.z) < 8) A.post = pickPost(u);          // 崗位被車或殘骸佔住，走不到：換一個
      const p = A.post, d = hyp(p.x - u.x, p.z - u.z);
      if (d < 1.6 && Math.abs(p.y - u.y) < 2) { const r = GS.route[Math.max(0, GS.route.length - 28)]; if (r && !seeT) aiFace(u, Math.atan2(r.z - u.z, r.x - u.x), dt); return; }
      if (d < 45 && aiPathTo(u, p.x, p.z, p.y, 0, k)) return; aiGoFlow(u, GS.F.cp, k); }
    return;
  }
  if (!aiGoFlow(u, GS.F[other(u.side)], k)) return;
  if (A.fd < 38 || aiWait(u, dt)) A.gk = 0;
}
/* 每半秒一次：各人點算身邊的敵我人數，決定推進／後撤；全隊定期發動衝鋒 */
function aiSlow() {
  const D = GS.D, cp = D.cp, U = GS.units, P = GS.push;
  if (GS.noRally) for (const sd of ['pol', 'prot']) GS.noRally[sd] = GS.op || barrCount('rally', null, sd) > 0 ? 0 : GS.noRally[sd] + 0.5;        // 這一隊已經多久沒有出生點
  for (const s of ['pol', 'prot']) { if (P[s] > 0) { P[s] -= 0.5; if (P[s] <= 0) { P[s] = 0; GS.pushCd[s] = rnd(14, 24); } continue; }
    GS.pushCd[s] -= 0.5; if (GS.pushCd[s] > 0 || isTrain()) continue;
    let n = 0, near = 0; for (const u of U) { if (!u.alive || u.side !== s || u.veh || u.dummy) continue; n++; if (u.ai ? u.ai.nearD < 62 : true) near++; }
    const att = cp && s === D.attacker, late = cp && (GS.tLeft < 70 || GS.overtime);
    if (cp && !att) { GS.pushCd[s] = 4; continue; }                                    // 守方不主動衝出去
    if (near >= Math.max(3, n * 0.5) || (att && late)) { P[s] = att ? 20 : 14; if (s === GS.side && GS.t > 8) logMsg(L('全隊推進！', 'All units: push!'), 'good'); } else GS.pushCd[s] = 3; }
  navBusy(); aiCrew();
  const pa = PL.alive && !PL.veh && PL.isP;
  for (const u of U) { const A = u.ai; if (!A || !u.alive || u.veh) continue; let al = 0, fo = 0;
    for (const e of U) { if (e === u || !e.alive || e.dummy || e.veh) continue; const d = Math.abs(e.x - u.x) + Math.abs(e.z - u.z); if (e.side === u.side) { if (d < 17) al++; } else if (d < 30) fo++; }
    A.allies = al;
    const lead = pa && PL.side === u.side && hyp(PL.x - u.x, PL.z - u.z) < 26 && PL.atkT < 4;            // 玩家在身邊開打：跟着上
    A.push = P[u.side] > 0 || !!lead || !!u.tmp; A.chase = A.push ? 30 : 16;
    const c2 = GS.op ? (GS.op.objs[A.oi] || GS.op.objs[0]).cp : cp, onPt = c2 && hyp(c2.x - u.x, c2.z - u.z) < c2.r + 6, def = cp && u.side !== D.attacker;
    if (!A.push && !onPt && !def && fo >= al + 4 && u.hp < 95) { A.regroup = true; A.regT = GS.t + 3; } else if (A.regroup && (GS.t > A.regT || A.push || fo < al + 2)) A.regroup = false; }
}
function aiFrame(dt) {
  GS.slowT -= dt; if (GS.slowT <= 0) { GS.slowT = 0.5; aiSlow(); }
  const op = GS.op;
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) if (u.ai && u.alive) { if (op) opBind(u.ai.oi); aiTick(u, dt); }
  if (op) opBind(op.focus);            // 之後輪到玩家與介面：綁回離玩家最近的那個據點
}
