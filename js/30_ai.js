/* ==========================================================================
   5. AI：推進、找位置走位、衝鋒與後撤、工兵建造與拆除、出生點、駕駛
   ========================================================================== */
const AIC = {            // 交戰距離與瞄準誤差（弧度）
  rubber: { min: 10, max: 46, err: 0.023 }, bow: { min: 12, max: 40, err: 0.028 }, slingshot: { min: 8, max: 30, err: 0.036 },
  molotov: { min: 7, max: 23, err: 0.05 }, brick: { min: 5, max: 22, err: 0.045 }, teargas: { min: 10, max: 55, err: 0.05 }, pepperball: { min: 4, max: 30, err: 0.025 }, firework: { min: 26, max: 66, err: 0.03 }, melon: { min: 6, max: 21, err: 0.05 }, cutter: { min: 5, max: 23, err: 0.04 }
};
/* 對方開着的車，和看得見的人一樣是目標。k＝距離乘了這個數，才和眼前的人比遠近：越小越優先打車；r0–r1＝多少米之內才打；
   n＝眼前還有別的對手時，同一部車最多幾個人用這種武器圍攻；m＝沒有別的對手時的上限（不寫就不限）；re＝認出一部車之後，隔多久才開火（反應時間的倍數）。胡椒噴霧和胡椒球傷不到車，不在表內。
   hard（20XX）＝眼前沒有人、只有一部子彈打不穿的坦克時，最多幾個步槍兵向它開火：打不穿，但車上的人知道自己給人盯上了 */
const AIV = {
  melee: { k: 0.9, r0: 0, r1: 30, n: 6, re: 1 }, molotov: { k: 0.7, r0: 7, r1: 64, n: 3, re: 1.5 }, rubber: { k: 0.6, r0: 0, r1: 46, n: 6, re: 1 }, teargas: { k: 1, r0: 8, r1: 50, n: 2, re: 1 }, bow: { k: 1, r0: 0, r1: 46, n: 3, re: 1 }, slingshot: { k: 1.1, r0: 0, r1: 40, n: 3, re: 1 }, melon: { k: 1, r0: 5, r1: 24, n: 3, re: 1 }
};
const VSLOW = 4.5;          // 車速（米／秒）不超過這個數，近戰的人追得上，會圍上去砸
/* AI 當作主力的那一件。速龍是衝在前面的人：近身靠副武器的警棍，胡椒球在走近的途中用（見 aiMelee） */
const aiArm = R => CFG.W[R.prim].puff ? R.sec : R.prim;
const isMelee = u => CFG.W[aiArm(ROLE[u.role])].melee && !ROLE[u.role].build;       // 工兵不當前鋒
const slowed = u => (u.wet > 0 ? CFG.JET.slow : 1) * (u.sting > 0 ? CFG.W.pepper.slow : 1) * (u.slip > 0 ? CFG.SLIP : 1) * (DLC.on ? xSlow(u) : 1);          // 給水炮沖到、給胡椒噴霧噴中、給藤條打中（20XX：蛋漿）：走不快
const gauss = () => Math.random() + Math.random() + Math.random() - 1.5;
const _fo = {};
const objF = side => GS.mode === 'train' ? GS.F.hunt : GS.D.cp ? GS.F.cp : GS.F[other(side)];

function sampleRoute(F, from) {
  const R = [], o = {}; let x = from[0], z = from[1], y = gridFloor(x, z, lvTop(from[3]));
  let sm = 0;                             // s：由起點沿路走了多少米（d 是流場距離，指定了主幹道的地圖有路面加權，不等於米數）
  for (let k = 0; k < 900; k++) { if (!flowStep(F, x, z, y, o)) break; const a = Math.atan2(o.z - z, o.x - x); sm += hyp(o.x - x, o.z - z); x = o.x; z = o.z; y = o.y; R.push({ x, z, y, d: o.d, a, s: sm }); if (o.d < 2) break; }
  return R;
}
function aiSetupMatch(next) {
  const D = GS.D;
  GS.route = []; GS.routeD = []; GS.slowT = 0; GS.rallyJob = { pol: null, prot: null };
  GS.push = { pol: 0, prot: 0 }; GS.pushCd = { pol: rnd(8, 16), prot: rnd(8, 16) }; GS.mid = { x: GS.map.W / 2, z: GS.map.H / 2, y: 0 };
  GS.noRally = { pol: 0, prot: 0 }; GS.aiBarr = { pol: [], prot: [] };
  if (!next) GS.FV = GS.FW = null; if (D.mode === 'train') return;
  /* 進攻路線（沿 flow 取樣）：工兵的建造位置、守方的前哨、出生點的位置都由這條線決定 */
  const F = D.cp ? GS.F.cp : GS.F.prot, from = D.cp ? D.spawn[D.attacker][0] : D.spawn.pol[0];
  GS.route = sampleRoute(F, from);
  if (D.cp) { GS.routeD = sampleRoute(GS.F.cp, D.spawn[other(D.attacker)][0]); GS.mid = { x: D.cp.x, z: D.cp.z, y: GS.cpY }; }
  else if (GS.route.length) { const R = GS.route, half = R[R.length - 1].s / 2; let m = R[0]; for (const p of R) if (Math.abs(p.s - half) < Math.abs(m.s - half)) m = p; GS.mid = { x: m.x, z: m.z, y: m.y, s: m.s }; }       // 自由混戰：戰場中央＝兩個基地之間路程的中點
  /* 開局時場上沒有現成的出生點和路障，全部由工兵去建（見 aiPickBuild） */
  /* 車輛停在各自的基地。玩家那一方的留給玩家（20XX 的行動模式留一部，其餘隊友會開走）；另一方的由 AI 開（終點見 vehAims）。行動模式每個據點各有一個行車流場，在 opSector 裡建 */
  if (D.mode !== 'op') { const def = !!D.cp && GS.side === D.attacker, aims = vehAims(D.cp, def ? GS.routeD : GS.route, def); if (next) { if (!(GS.tour.late = vehFlow(other(GS.side), aims, true))) GS.FV = null; } else GS.FV = vehFlow(other(GS.side), aims); }          // next：沙盒路線換據點，分幾步建（見 tourTick）；建好之前用着舊的
}
/* AI 狀態：一次過用字面量建好所有欄位（之後 aiReset 只改值）。若從空物件逐個加，幾十個欄位會令引擎把它轉成字典模式。 */
function mkAi() {
  return { tgt: null, see: false, scanT: 0, react: 0, stuckT: 0, stuckN: 0, lx: 0, lz: 0, jamN: 0, jx: 0, jz: 0, sideT: 0, sideA: 0, post: null, job: null, path: null, pathX: 1e9, pathZ: 0, pathT: 0, pathFail: 0, pi: 0, backT: 0,
    strafe: 1, strafeT: 0, push: false, regroup: false, regT: 0, allies: 0, chase: 26, spot: null, spotT: 0, waitT: 0, sx: 0, sz: 0,
    gasT: 0, medT: 0, hold: null, lastSeen: -9, coneT: 0, gx: 0, gz: 0, gk: 0, fd: 1e9, nearD: 1e9, vt: null, bash: null, tb: null, oi: 0, hop: 0, jT: 0, jOn: false, detF: null, detX: 0, detZ: 0, detY: 0, detT: 0, cr: false, crT: 0, pepS: 0, pepT: 0, pepBy: null,
    dT: 0, dOut: false, dRev: 0, dRevS: 0, dStuck: 0, dTry: 0, dScan: 0, dTgt: null, dOff: 0, dSide: 1, dSideT: 0, dJam: false, dHot: false, dX: 0, dZ: 0, dHold: 0, dPx: 0, dPz: 0, dPt: 0, dgS: 0, dFv: null, dIdle: 0, clrT: 0, bN: 0, bT: 0, go: false, goT: 0, van: false };            // d 開頭的是開車時用的；最後五項是 20XX 的：這一輪點射剩幾發、幾時可以再開火、正在躍進還是停下來開火、到幾時、是不是前鋒
}
function aiReset(u) {
  const A = u.ai; if (GS.op) opBind(A.oi);
  if (GS.rallyJob && GS.rallyJob[u.side] === u) GS.rallyJob[u.side] = null;
  Object.assign(A, { tgt: null, see: false, scanT: Math.random() * 0.4, react: 0, stuckT: 0, stuckN: 0, lx: u.x, lz: u.z, jamN: 0, jx: u.x, jz: u.z, sideT: 0, sideA: 0, post: null, job: null, path: null, pathX: 1e9, pathZ: 0, pathT: 0, pathFail: 0, pi: 0, backT: 0,
    strafe: Math.random() < 0.5 ? -1 : 1, strafeT: rnd(0.5, 1.5), push: false, regroup: false, regT: 0, allies: 0, chase: 26, spot: null, spotT: 0, waitT: 0, sx: 0, sz: 0,
    gasT: rnd(2, 6), medT: 0, hold: null, lastSeen: -9, coneT: rnd(0.6, 1.5), gx: 0, gz: 0, gk: 0, fd: 1e9, nearD: 1e9, vt: null, bash: null, tb: null, hop: 0, detF: null, cr: false, crT: 0, clrT: 0, pepS: 0, pepT: 0, pepBy: null, go: true, goT: 0, van: Math.random() < 0.68 });
  if (GS.D.cp && u.side !== GS.D.attacker) A.post = pickPost(u);
}
function pickPost(u) {
  const cp = GS.D.cp, fwd = isMelee(u) ? Math.random() < 0.45 : Math.random() < 0.2, B = ROLE[u.role].build;
  if (fwd && !B && GS.route.length) { const want = (cp.r + rnd(8, 26)) / NAVC; for (const p of GS.route) if (p.d <= want) return { x: p.x + rnd(-3, 3), z: p.z + rnd(-3, 3), y: p.y }; }
  const p = cpPoint(0.95), r = GS.route[Math.max(0, GS.route.length - Math.round(cp.r / NAVC) - 3)];          // 一半的人偏向敵人來的那一側
  if (B && r) { const q = cpPoint(0.95); return hyp(q.x - r.x, q.z - r.z) > hyp(p.x - r.x, p.z - r.z) ? q : p; }          // 工兵守在後面一點：手上有工程要做
  if (r && Math.random() < 0.6) { const dx = r.x - cp.x, dz = r.z - cp.z, d = hyp(dx, dz) || 1, x = lerp(p.x, cp.x + dx / d * cp.r * 0.8, 0.55), z = lerp(p.z, cp.z + dz / d * cp.r * 0.8, 0.55), y = gridFloor(x, z, GS.cpY + 0.5); if (Math.abs(y - GS.cpY) < 1.2 && !gridBlocked(x, z, y)) return { x, z, y }; }
  return p;
}
function cpPoint(k) {
  const cp = GS.D.cp;
  for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * cp.r * k, x = cp.x + Math.cos(a) * d, z = cp.z + Math.sin(a) * d; if (!inWorld(x, z)) continue; const y = gridFloor(x, z, GS.cpY + 0.5); if (Math.abs(y - GS.cpY) < 1.2 && !gridBlocked(x, z, y) && !coverAt(x, z, y)) return { x, z, y }; }          // 不選在車、殘骸或工事裡面的位置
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
  const A = u.ai, ex = u.x, ey = eyeY(u), ez = u.z, cand = [], R = ROLE[u.role], arm = aiArm(R); let best = null;
  const rng = !CFG.W[arm].melee && arm !== 'molotov';
  const calm = !!(GS.sb && GS.sb.calm), see = (AIC[arm] || {}).see || 85;            // calm：沙盒的「停火」，雙方都不動手；see：望得多遠
  for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (calm || e.side === u.side || !e.alive || e.rope || e.dummy) continue; if (e.veh) continue; const d = hyp(e.x - ex, e.z - ez); if (d > see) continue;
    const sh = rng && e.guard && e.gear.blocker > 0 && d > 7 && (Math.cos(e.ang) * (ex - e.x) + Math.sin(e.ang) * (ez - e.z)) / (d || 1) > 0.2 ? 1.7 : 1;          // 對方舉着盾正面向我：寧願打後面沒有盾的
    cand.push([d * (e === A.tgt ? 0.75 : 1) * sh * (e.cata ? 0.5 : 1), e, d]); }          // 正在操作投石機的人：優先對付
  cand.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < cand.length && i < 5; i++) { const e = cand[i][1]; if (losClear(ex, ey, ez, e.x, e.y + hitTop(e) * 0.68, e.z) && !gasBlocks(ex, ez, e.x, e.z, u.y)) { best = e; break; } }
  if (DLC.on) best = xScan(u, best);
  if (best && best !== A.tgt) A.react = (u.side === GS.side && !isTrain() ? 0.42 : best.isP ? DIFF.reactP : DIFF.react) * rnd(0.8, 1.5);
  if (best) { A.tgt = best; A.see = true; A.lastSeen = GS.t; A.sx = best.x; A.sz = best.z; } else { A.see = false; if (GS.t - A.lastSeen > 3) A.tgt = null; }
  let nd = 1e9; for (const c of cand) if (c[2] < nd) nd = c[2]; A.nearD = nd;
  /* 對方開着的車：看武器合不合用、比眼前的人近還是遠，決定先打哪一樣（見 AIV）。近戰的只圍攻停下來或者走得慢的車，開得快的只能閃開；手上有磚頭的可以擲 */
  const v0 = A.vt, W1 = CFG.W[arm], K = calm ? null : AIV[W1.melee ? 'melee' : arm]; A.vt = null;
  if (K) { const bd = best ? hyp(best.x - ex, best.z - ez) : 1e9; let bv = null, vd = 1e9;
    for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v.dead || !v.drv || v.side === u.side) continue; const d = hyp(v.x - ex, v.z - ez); if (d < A.nearD) A.nearD = d;
      if (d < K.r0 || d > K.r1 || d >= vd || (CFG.VEH[v.kind].hard && !W1.aoe && (best || !K.hard || d > 45 || u.w[arm].res < W1.mag * 2)) || (W1.melee && (Math.abs(v.y - u.y) > 2 || (Math.abs(v.spd) > VSLOW && !lobbed(WCLASS[R.sec])))) || (d > 27 && u.w.firework && u.w.firework.mag <= 0)) continue;          // 汽油彈擲不到那麼遠，要有煙花才打得到
      if (losClear(ex, ey, ez, v.x, v.y + 1.3, v.z) && !gasBlocks(ex, ez, v.x, v.z, u.y)) { bv = v; vd = d; } }
    let n = 0; if (bv) for (let i = 0, U = GS.units; i < U.length; i++) { const q = U[i]; if (q !== u && q.alive && q.ai && q.ai.vt === bv && AIV[CFG.W[aiArm(ROLE[q.role])].melee ? 'melee' : aiArm(ROLE[q.role])] === K) n++; }
    const hv = bv && CFG.VEH[bv.kind].hard, less = W1.aoe && !hv ? 1 : 0;          // 火箭：坦克才值得多一個人打
    if (bv && (best ? (vd * K.k < bd || (vd < 14 && !W1.melee)) && n < K.n - less : n < (hv && K.hard || (K.m || 99) - less))) { A.vt = bv; if (bv !== v0) A.react = (u.side === GS.side && !isTrain() ? 0.42 : bv.drv.isP ? DIFF.reactP : DIFF.react) * K.re * rnd(0.8, 1.5); } }
  /* 敵方出生點：視線內就優先打掉（一擊即毀） */
  A.tb = null; if (!isTrain() && !calm) { const W0 = CFG.W[arm], rg = W0.melee || arm === 'molotov' ? 26 : Math.min(70, W0.range);
    for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i]; if (b.type !== 'rally' || !b.side || b.side === u.side || Math.abs(b.y - u.y) > 6) continue; const dx = b.x - ex, dz = b.z - ez; if (dx * dx + dz * dz < rg * rg && losClear(ex, ey, ez, b.x, b.y + 1.2, b.z)) { A.tb = b; break; } } }
  if (A.job || u.veh || u.cata || isTrain()) return;
  if (R.build && aiPickBuild(u)) return;            // 工兵先做自己的工程，沒有工程可做才理會對方的。投石機只有玩家會操作：AI 不建，也不會走去上機
  if (!calm) aiPickClear(u);
}
/* 拆對方的建造物。路障擋不死人，繞得過就繞：只有工兵經過時順手拆（擋在面前 clear 米內的，拆完一件歇一歇，不會見一件拆一件），其他人給擋得走不動才動手。
   附近有敵人就先應付人——工兵有錘子，對方未到身邊就照拆。出生點不用拆，直接打掉；燃燒的雜物拆不了。
   投石機值得專程走過去拆：工兵走得最遠，持盾的次之 */
function aiPickClear(u) {
  const A = u.ai, K = CFG.AI_BARR, B = ROLE[u.role].build, near = A.nearD <= 7, k = B ? 1 : isMelee(u) ? 0.7 : 0.2, free = A.stuckN > 0 || (B && GS.t >= A.clrT); if (near && !B) return;
  let bb = null, bd = 1;
  for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i], cata = b.type === 'catapult'; if (!b.side || b.side === u.side || !(free || cata) || b.type === 'fire' || b.type === 'rally' || (b.clearBy && b.clearBy !== u) || Math.abs(b.y - u.y) > 2) continue;
    const d = barrDist(b, u.x, u.z) / (cata && !near ? K.cata * k : B ? K.clear : 2.2); if (d < bd && (cata || walkClear(u.x, u.z, u.y, b.x, b.z))) { bd = d; bb = b; } }
  if (bb) A.job = { k: 'clear', b: bb, t: GS.t + (bb.type === 'catapult' ? 40 : 6) };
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
/* 工兵在據點外面築甚麼：[種類, 沿路離佔領點邊緣多少米（負數＝點內）, 靠路的哪一邊（−1 左、0 中央、1 右）]，最要緊的排先。
   守方：近的給自己人擋子彈，外面的擋人、擋車，左右交錯，對方要拐着彎走進來。攻方：由遠到近幾件掩體，讓隊友一截一截推上去。
   自由混戰沒有佔領點：用攻方那一套，由戰場中央向自己一邊量 */
const FORT = {
  prot: { def: [['bin', 7, 1], ['bin', -4, -1], ['fire', 26, 0], ['bin', 15, -1], ['brick', 36, 0], ['brick', 48, 0], ['bin', -10, 1], ['bin', 22, 1], ['fire', 41, 1]],
    att: [['bin', 42, 1], ['bin', 30, -1], ['bin', 19, 1], ['bin', 53, -1], ['bin', 36, 1], ['bin', 25, -1]] },
  pol: { def: [['water', 7, 1], ['water', -4, -1], ['mills', 17, -1], ['mills', 27, 1], ['water', 36, -1], ['mills', 46, 1], ['water', -11, 1], ['mills', 22, 1], ['mills', 55, -1]],
    att: [['water', 42, 1], ['water', 30, -1], ['water', 19, 1], ['water', 53, -1], ['water', 36, 1], ['water', 25, -1]] }
};
/* 路線上離佔領點邊緣（自由混戰：戰場中央，向 side 自己那一邊）v 米的一點，是第幾點；太近進攻方的起點就不算（−1） */
function fortAt(side, v) {
  const R = GS.route, n = R.length - 1, want = GS.D.cp ? R[n].s - GS.D.cp.r - v : GS.mid.s + (side === 'pol' ? -v : v); if (!(want > 14 && want < R[n].s)) return -1;
  let b = 0; for (let i = 1; i <= n; i++) if (Math.abs(R[i].s - want) < Math.abs(R[b].s - want)) b = i; return b;
}
/* 由 (x, z) 向 (c, s) 那個方向走，走到第幾米才碰到牆、高低差或者不准建造的地方（最多 14 米） */
function roomAt(x, z, y, c, s) { let d = 0.5; for (; d <= 14; d += 0.5) if (gridBlocked(x + c * d, z + s * d, y) || Math.abs(gridFloor(x + c * d, z + s * d, y) - y) > 0.45) break; return d - 0.5; }
/* 一件工事實際放在哪一點：在路線上找到那一點，量一量左右各有多闊，靠 k 那一邊放；放不下就換另一邊，或者前後移幾米。
   地要平，不碰牆、樹和街燈，不近雙方的出生位置和車位；旁邊要留空位（攻方的，自己人的車也要過得去）。找不到就回傳 null */
function fortSite(side, type, v, k, def) {
  const C = CFG.BARR[type], R = GS.route, e = C.r + C.hl, sp = GS.D.spawn.prot.concat(GS.D.spawn.pol);
  for (const dv of [0, 4, -4]) { const i = fortAt(side, v + dv); if (i < 0) continue;
    const p = R[i], a = R[Math.max(0, i - 3)], b = R[Math.min(R.length - 1, i + 3)], h = Math.atan2(b.z - a.z, b.x - a.x); let t = h, l = 99, r = 99;
    for (const q of [0, 0.26, -0.26, 0.52, -0.52]) { const c = Math.cos(h + q), s = Math.sin(h + q), l1 = roomAt(p.x, p.z, p.y, s, -c), r1 = roomAt(p.x, p.z, p.y, -s, c); if (l1 + r1 < l + r - 0.6) { t = h + q; l = l1; r = r1; } }          // 路線不一定和路平行：左右加起來最窄的那個方向，才是橫過馬路
    const lo = e + 0.3 - l, hi = r - e - 0.3, c = Math.cos(t), s = Math.sin(t); if (lo > hi) continue;
    for (const sd of k ? [k, -k] : [0, 1, -1]) { const o = clamp(sd * (sd > 0 ? r : l) * 0.55, lo, hi); if (C.blockU && Math.max(l + o, r - o) - e < (def ? 2 : 3.4)) continue;
      const x = p.x - s * o, z = p.z + c * o, y = gridFloor(x, z, p.y); let ok = Math.abs(y - p.y) < 0.6 && !sp.some(q => hyp(q[0] - x, q[1] - z) < 12) && !GS.vehs.some(q => hyp(q.home[0] - x, q.home[1] - z) < 7 + C.hl);
      for (let q = -e; ok && q <= e; q += e / 4) { const X = x - s * q, Z = z + c * q; ok = !gridBlocked(X, Z, y) && Math.abs(gridFloor(X, Z, y) - y) < 0.3 && WD.nov[cellOf(X, Z)] !== 1 && poleNear(X, Z, y, C.r + 0.2) < 0; }
      if (ok) return { type, x, z, y, ang: t, hl: C.hl, r: C.r, t: 0, by: null }; } }
  return null;
}
/* L 裡的東西都放下之後，由路線上 a 那一點走到 b 那一點要走多少格；走不通就是 1e9。磚陣跨得過，不算 */
function fortWalk(a, b, L) {
  const B = WD.nav.busy, M = []; for (const q of L) if (q.type !== 'brick') busyBarr(q, M);
  const P = findPath(a.x, a.z, a.y, b.x, b.z, b.y, 1500); for (const m of M) B[m] = 0; return P ? P.length : 1e9;
}
/* 工事和場上其他東西隔得夠開：別的建造物、殘骸、停着的車 */
function fortFree(q, L) {
  const c = Math.cos(q.ang), s = Math.sin(q.ang), n = q.hl ? 2 : 0;
  for (let k = -n; k <= n; k++) { const x = q.x - s * q.hl * k / 2, z = q.z + c * q.hl * k / 2; for (const b of L) if (Math.abs(b.y - q.y) < 2 && barrDist(b, x, z) < b.r + q.r + 0.9) return false;
    for (const v of GS.vehs) { if (v.dead || Math.abs(v.y - q.y) > 2) continue; const C = CFG.VEH[v.kind], l = vehLocal(v, x, z); if (Math.abs(l[0]) < C.len / 2 + q.r + 0.8 && Math.abs(l[1]) < C.wid / 2 + q.r + 0.8) return false; } }
  return !L.some(b => hyp(b.x - q.x, b.z - q.z) < CFG.BARR_GAP + (b.type === 'rally' ? 1.5 : 0));
}
/* 一隊在第 oi 個據點的工事表。每叫一次只定一件（量路和試走要算一陣），逐件加上去；全部放下之後，由外面走進據點不可以繞多過八格 */
function fortPlan(side, oi) {
  const D = GS.D, K = CFG.AI_BARR, S = GS.aiBarr[side], def = !!D.cp && side !== D.attacker; let P = S[oi];
  if (!P) { const L = FORT[side][def ? 'def' : 'att'].filter(q => q[0] !== 'brick' || GS.vehs.some(v => v.own !== side)); let far = -1; for (let v = 66; v > 10 && far < 0; v -= 6) far = fortAt(side, v);
    P = S[oi] = { L, i: far < 0 ? 99 : 0, S: [], a: GS.route[far], b: D.cp ? GS.route[GS.route.length - 1] : GS.route[fortAt(side, 0)], n: Math.round((def ? K.def : K.att) * (0.5 + GS.units.filter(u => u.side === side).length / 32) * (GS.op && GS.op.objs.length > 1 ? K.two : 1)) };
    P.max = P.b && far >= 0 ? fortWalk(P.a, P.b, []) + 8 : 0; }
  if (P.i < P.L.length && P.S.length < P.n) { const q = P.L[P.i++], s = fortSite(side, q[0], q[1], q[2], def); if (s && fortFree(s, P.S) && fortWalk(P.a, P.b, P.S.concat(s)) <= P.max) P.S.push(s); }
  return P.S;
}
/* 這一件現在該不該築：已經有了、有人在做、敵人就在旁邊、玩家站在那裡都不築；燃燒的雜物只燒一分鐘，等對方差不多到了、身邊又沒有自己人才點 */
function fortNeed(u, s) {
  if (s.t > GS.t || GS.barrs.some(b => b.slot === s) || (s.by && s.by !== u && s.by.alive && s.by.ai && s.by.ai.job && s.by.ai.job.s === s)) return false;
  if (barrCount(s.type, u) >= CFG.BARR[s.type].cap) return false; let foe = false;
  for (let i = 0, U = GS.units; i < U.length; i++) { const e = U[i]; if (!e.alive || e === u || e.dummy) continue; const d = hyp(e.x - s.x, e.z - s.z); if (e.isP && d < s.hl + 3.5) return false; if (e.side === u.side) { if (s.type === 'fire' && d < 5) return false; } else { if (d < 12) return false; if (d < 75) foe = true; } }
  return (foe || s.type !== 'fire') && fortFree(s, GS.barrs);
}
/* 工兵找工程做。回傳 true＝有工程要去做 */
function aiPickBuild(u) {
  const A = u.ai, side = u.side, K = CFG.AI_BARR; if (u.bCd > 0 || GS.t < 1.5 || GS.t - u.lastHurt < 2.5 || !GS.route.length || (A.see && A.tgt && hyp(A.tgt.x - u.x, A.tgt.z - u.z) < K.see + 2)) return false;
  /* 出生點：這一隊有一陣沒有出生點（包括玩家一直不建），就去建一個 */
  if (GS.noRally[side] >= CFG.RALLY_AI_WAIT && A.nearD > 34 && !GS.rallyJob[side]) { const p = rallySpot(u);
    if (p && hyp(p.x - u.x, p.z - u.z) < 220) { A.job = { k: 'build', type: 'rally', x: p.x, z: p.z, y: p.y, ang: p.a, hl: 0, s: null, t: GS.t + 60 }; GS.rallyJob[side] = u; return true; } }
  if (A.nearD < K.near || barrCount(null, null, side) >= CFG.SIDE_CAP) return false;
  const S = fortPlan(side, A.oi); let s = null, bs = 1e9; for (let i = 0; i < S.length; i++) { const d = hyp(S[i].x - u.x, S[i].z - u.z), q = i * 5 + d * 0.3; if (d < K.reach && q < bs && fortNeed(u, S[i])) { s = S[i]; bs = q; } }
  if (!s) return false;
  A.job = { k: 'build', type: s.type, x: s.x, z: s.z, y: s.y, ang: s.ang, hl: s.hl, s, t: GS.t + 30 }; s.by = u; return true;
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
/* 前面兩三步之內給停着的車、殘骸擋死（橋上最常見）：沿着想去的方向，八米之內找第一個站得下的位置，中間沒有牆、不會踏空。路障不可以這樣穿過 */
function climbSpot(u) {
  const A = u.ai, l = hyp(A.gx - u.x, A.gz - u.z) || 1, dx = (A.gx - u.x) / l, dz = (A.gz - u.z) / l, r = Math.min(l, 3); if (lineBlock(u.x, u.z, u.x + dx * r, u.z + dz * r, u.y) !== 1) return null;
  for (let d = Math.max(1.2, r); d < 8; d += 0.6) { const q = standNear(u.x + dx * d, u.z + dz * d, u.y, 0.6); if (q && spotClear(q[0], q[2], q[1], null) && walkLine(u.x, u.z, u.y, q[0], q[2], q[1])) return lineBlock(u.x, u.z, q[0], q[2], u.y) === 2 ? null : q; }
  return null;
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
      for (let i = 0; i < zs.length; i++) { const z = zs[i]; if (z.type === 'melon' || (z.type === 'gas' && masked) || Math.abs(z.y - uy) > 2.2 || z.off > GS.t) continue; const ex = u.x - z.x, ez = u.z - z.z, er = z.r + 2; if (ex * ex + ez * ez < er * er) steerAvoid(u, z.x, z.z, er); }
      for (let i = 0; i < bs.length; i++) { const b = bs[i]; if (Math.abs(b.y - uy) > 2 || !(b.blockU || b.type === 'fire')) continue; if (jb === b) continue; const ex = u.x - b.x, ez = u.z - b.z, er = b.r + 1.3 + (b.hl || 0); if (ex * ex + ez * ez > er * er) continue;      // 遠的不用細算
        if (b.hl) { const c = Math.cos(b.ang), s = Math.sin(b.ang), t = clamp(-(u.x - b.x) * s + (u.z - b.z) * c, -b.hl, b.hl); steerAvoid(u, b.x - s * t, b.z + c * t, b.r + 1.2); } else steerAvoid(u, b.x, b.z, b.r + 1.3); }
      for (let i = 0; i < vs.length; i++) { const v = vs[i]; if (v.dead || v === jv || v === A.bash || Math.abs(v.y - uy) > 2) continue; const ex = u.x - v.x, ez = u.z - v.z, er = CFG.VEH[v.kind].len / 2 + 1.1 + (v.side !== u.side ? Math.abs(v.spd) * 0.5 : 0); if (ex * ex + ez * ez < er * er) steerAvoid(u, v.x, v.z, er); }
      dx = _sv[0]; dz = _sv[1];
      if (A.sideT > 0) { A.sideT -= dt; dx += Math.cos(A.sideA) * 1.7; dz += Math.sin(A.sideA) * 1.7; }
      const l = hyp(dx, dz) || 1, back = faceT && (dx * Math.cos(u.ang) + dz * Math.sin(u.ang)) / l < -0.35 ? 0.75 : 1;                 // 面向敵人倒後走：跟玩家一樣比較慢
      const sp = R.speed * Math.min(1.36, A.gk) * (u.guard ? 0.62 : 1) * slowed(u) * back * Math.min(1, d / 0.5 + 0.3) * stv(CFG.STANCE.speed, u.stK); vx = dx / l * sp; vz = dz / l * sp; } }
  A.stuckT += dt;
  if (A.stuckT > 0.9) { const mv = hyp(u.x - A.lx, u.z - A.lz), go = A.gk > 0.3 && hyp(A.gx - u.x, A.gz - u.z) > 1;
    if (go && hyp(u.x - A.jx, u.z - A.jz) < 2.5) A.jamN++; else { A.jamN = 0; A.jx = u.x; A.jz = u.z; }            // 想走，但是一直在原地兩三步之內打轉
    if (go && mv < 0.3) { A.stuckN++; A.sideT = 0.7; A.sideA = Math.random() * TAU; A.pathX = 1e9; A.spotT = 0; } else A.stuckN = 0;
    let q = go && (A.stuckN > 1 || A.jamN > 4) ? climbSpot(u) : null;
    /* 再不行，移回所在導航格的格心附近（格心未必站得住：橋面層的格，格心可能剛好在橋邊外） */
    if (!q && A.stuckN >= 5) { A.stuckN = 0; const n = nodeAt(u.x, u.z, u.y), nv = WD.nav; if (n >= 0) { const m = n % nv.N; q = standNear(((m % nv.NW) + 0.5) * NAVC, (((m / nv.NW) | 0) + 0.5) * NAVC, nv.h[n], 1.2); } }
    if (q) { climbTo(u, q[0], q[1], q[2]); A.stuckN = A.jamN = 0; }
    A.lx = u.x; A.lz = u.z; A.stuckT = 0; }
  if (faceT) { aiFace(u, Math.atan2(faceT.z - u.z, faceT.x - u.x), dt); if (u.atkT > 0.5) u.pitch = lerp(u.pitch, Math.atan2((faceT.y || u.y) - u.y, hyp(faceT.x - u.x, faceT.z - u.z) || 1), 0.2); }
  else { if (vx || vz) aiFace(u, Math.atan2(vz, vx), dt); u.pitch *= 0.9; }
  u.sprint = A.gk > 1.15 && !faceT; u.st = aiStance(u, !vx && !vz, faceT);
  unitPhys(u, vx, vz, dt);
}
/* 蹲不蹲：要走就站着。站定了——遠程的在射擊位置上（aiRanged 定的 A.cr）、彈倉正在補，就蹲着打；
   眼前沒有人的時候蹲幾秒、站起來看幾秒，輪流（一直蹲在矮牆後面就甚麼都看不見）。舉着盾、在半空不蹲 */
function aiStance(u, still, faceT) {
  const A = u.ai; if (!still || u.guard || !u.onG) { A.crT = GS.t + 0.5; return 0; }
  if (faceT) return A.see && (A.cr || (u.w[u.cur] && u.w[u.cur].rel > 0)) ? 1 : 0;
  if (GS.t >= A.crT) { A.crT = GS.t + (u.st ? rnd(1.5, 3) : rnd(2.5, 4.5)); return u.st ? 0 : 1; }
  return u.st;
}

/* ---------- 攻擊 ---------- */
function aiShootAt(u, wn, t, td, ground) {
  if (CFG.W[wn].x) return xAim(u, wn, t, td);
  const W = CFG.W[wn], ws = u.w[wn]; if (!ws || ws.cd > 0 || ws.rel > 0 || (W.mag && ws.mag <= 0)) return false;
  const C = AIC[wn], dk = u.side === GS.side && !isTrain() ? DIFF.ally : t.isP ? DIFF.aimP : DIFF.aim, tof = td / (W.speed * 0.92), bp = bodyAt(t, u.x, u.z), tx = bp[0] + (t.vx || 0) * tof * 0.85, tz = bp[1] + (t.vz || 0) * tof * 0.85, ty = ground ? t.y + 0.15 : t.y + (Math.random() < 0.1 / dk ? 0.85 : 0.58) * hitTop(t);            /* 瞄胸口，偶然瞄頭；對方蹲下就跟着瞄低 */
  /* 會燒到自己人的汽油彈不擲；白衣人沒有防毒面具，催淚彈不射到他們附近 */
  if (wn === 'molotov' || wn === 'teargas') for (let a$i = 0, a$a = GS.units, a; (a = a$a[a$i]); a$i++) if (a.alive && a.side === u.side && (wn === 'molotov' || a.gear.mask <= 0) && hyp(a.x - tx, a.z - tz) < W.zr + 1.4) return false;
  const sy = eyeY(u) - 0.08, dx = tx - u.x, dz = tz - u.z, d = hyp(dx, dz) || 1; let th = ballistic(d, ty - sy, W.speed, W.grav, false); if (th === null) return false;
  const err = (C.err + d * 0.0005) * dk * (u.spd > 1.5 ? 1.6 : 1) * (u.sting > 0 ? 1.8 : 1) * (t.isP ? 1.12 : 1), ya = Math.atan2(dz, dx) + gauss() * err; th += gauss() * err * 0.7; u.pitch = th;
  if (!W.arc && mateVeh(u.side, null, u.x, sy, u.z, dx / d, (ty - sy) / d, dz / d, d)) return false;          // 前面給自己人的車擋着
  const ok = fireW(u, wn, [Math.cos(ya) * Math.cos(th), Math.sin(th), Math.sin(ya) * Math.cos(th)], 1); if (ok && wn === 'rubber') ws.cd += rnd(0.1, 0.36); else if (ok && wn === 'teargas') ws.cd += rnd(0.1, 0.9); else if (ok && wn === 'pepperball') ws.cd += Math.random() < 0.12 ? rnd(0.3, 0.8) : rnd(0, 0.08); else if (ok && wn === 'bow') ws.cd += W.drawT + rnd(0, 0.3); else if (ok && wn === 'slingshot') ws.cd += rnd(0.5, 0.95); else if (ok && wn === 'brick') ws.cd += rnd(0.4, 1.4); return ok;          /* AI 不會每一發都趕在最短的間隔打出去 */
}
/* t 腳下已經有一團還會濃好幾秒的催淚煙 */
const gasThick = t => GS.zones.some(q => q.type === 'gas' && !(q.off > GS.t) && q.dur - q.t > 3 && Math.abs(q.y - t.y) < 2.2 && hyp(q.x - t.x, q.z - t.z) < 2.6);
/* 胡椒噴霧：罐裡有、對方沒有向着自己舉盾或舉傘，就噴。噴光了，或者對方舉起了盾和傘，就換回槍 */
const sprayFit = (u, t, td) => !u.w.pepper.dry && Math.abs(t.y - u.y) < 1.6 && !sprayGuard(t, (t.x - u.x) / td, (t.z - u.z) / td);
function aiSpray(u, t, td, dt) {
  if (td > CFG.W.pepper.range - 0.4 || !sprayFit(u, t, td) || u.swing || Math.abs(angDiff(Math.atan2(t.z - u.z, t.x - u.x), u.ang)) > 0.5) return false;
  u.pitch = Math.atan2(t.y + hitTop(t) * 0.78 - eyeY(u), td); const P = CFG.W.pepper.pulse; if ((GS.t + u.id * 0.31) % (P[0] + P[1]) > P[0]) { u.spr = 0.12; return true; }
  return sprayW(u, 'pepper', aimDir(u), dt);
}
/* 對方向着自己噴（by）：手上有盾牌或者傘的，過一會反應過來就舉起，擋着的時候不斷有噴霧就繼續擋 */
function aiSprayed(u, by) {
  const A = u.ai; if (u.gear.blocker <= 0 || u.busy > 0) return; A.pepBy = by;
  if (GS.t >= A.pepT) { A.pepS = GS.t + rnd(0.25, 0.7); A.pepT = A.pepS + rnd(1.1, 2.1); } else if (GS.t > A.pepS) A.pepT = Math.max(A.pepT, GS.t + rnd(0.4, 0.8));
}
function aiAttack(u, t, td, dt) {
  const A = u.ai, R = ROLE[u.role], prim = DLC.on ? xPick(u, t, td) : aiArm(R), W = CFG.W[prim], near = R.mel || R.sec;
  if (A.react > 0) { A.react -= dt; return; }
  if (W.melee) {
    if (td < W.range + 0.25 && Math.abs(t.y - u.y) < 1.6) { if (Math.abs(angDiff(Math.atan2(t.z - u.z, t.x - u.x), u.ang)) < 0.75) { u.guard = false; fireW(u, prim, null); } }
    else if (u.w.pepperball) { if (td < AIC.pepperball.max) aiShootAt(u, 'pepperball', t, td); }          // 速龍：未到面前，一路用胡椒球打
    else if (td > 5 && td < 24) { const k = aiLob(u); if (k) { u.guard = false; aiShootAt(u, k, t, td); } }          // 放低盾，擲磚或者擲美工刀
    return; }
  const W2 = CFG.W[near]; if (W2 && W2.melee && td < W2.range + 0.25 && Math.abs(t.y - u.y) < 1.6) { if (Math.abs(angDiff(Math.atan2(t.z - u.z, t.x - u.x), u.ang)) < 0.75) fireW(u, near, null); return; }          // 有人衝到面前：換手上的近戰武器
  if (u.w.pepper && td < 3.5 + (u.w[prim].rel > 0 || u.w[prim].mag <= 0 ? 2 : 0) && aiSpray(u, t, td, dt)) return;          // 軍裝警員、督察：對方到了面前，或者近在幾步而槍裡沒有彈，就用胡椒噴霧
  if (prim === 'teargas') {            // 催淚彈發射員：射到對方腳下，對方到了二十多米內就直接瞄身體；那裡的煙還濃就先不射，除非對方已經衝到面前
    if (td > 6 && td < 56 && (td < 12 || !gasThick(t))) aiShootAt(u, prim, t, td, td >= 24); return; }
  if (prim === 'molotov') { const fw = u.w.firework; A.gasT -= dt;            // 汽油彈擲不到的距離，隔一陣放一發煙花
    if (A.gasT <= 0 && fw && fw.mag > 0 && fw.cd <= 0 && td > 26 && td < 66 && aiShootAt(u, 'firework', t, td)) { A.gasT = rnd(18, 30); return; }
    if (td > 6 && td < 27) aiShootAt(u, 'molotov', t, td, true); return; }
  if (td < W.range) aiShootAt(u, prim, t, td);
}

/* ---------- 走位 ---------- */
/* 近戰：衝上去；夠近就繞着對手走位；沒氣就舉盾後退。拿胡椒球發射器的（速龍）：隔着七八米繞着對手打，不貼身。雙手拿的武器在手時不舉盾（sh） */
function aiMelee(u, t, td, dt) {
  const A = u.ai, prim = aiArm(ROLE[u.role]), W = CFG.W[prim], ux = (t.x - u.x) / td, uz = (t.z - u.z) / td, sh = u.gear.blocker > 0 && !bothHands(u.cur);
  if (A.backT > 0) { A.backT -= dt; u.guard = sh; aiGoTo(u, u.x - ux * 3, u.z - uz * 3, 0.95); return true; }
  if (td > A.chase || Math.abs(t.y - u.y) > 2.6 || (A.regroup && td > 6)) { u.guard = sh && td < 60; return false; }        // 還未夠近：舉盾，跟大隊一起推進
  const rch = u.w.pepperball ? 8 : W.range - 0.4;
  if (td > rch) {
    u.guard = sh && td > 8 && GS.t - u.lastHurt < 1.6 && !CFG.W[aiArm(ROLE[t.role])].melee;        // 冒着槍林彈雨推進時舉盾
    const k = 1.3;
    if ((td < 14 && !railCross(u.x, u.z, t.x, t.z, u.y)) || walkClear(u.x, u.z, u.y, t.x, t.z)) aiGoTo(u, t.x, t.z, k); else if (!aiPathTo(u, t.x, t.z, t.y, 4, k)) aiGoTo(u, t.x, t.z, k);
  } else {
    A.strafeT -= dt; if (A.strafeT <= 0) { A.strafeT = rnd(0.5, 1.2); A.strafe = -A.strafe; }
    const r = rch - 0.4; aiGoTo(u, t.x - ux * r - uz * A.strafe * 1.5, t.z - uz * r + ux * A.strafe * 1.5, 0.75);
    if (u.stam < CFG.STAM.cost[prim] && td < 4) A.backT = 1.0;
  }
  return true;
}
/* 瞄準一部車：當成一個站在車身中心、跟着車走的目標 */
const vehAim = v => ({ x: v.x, y: v.y, z: v.z, vx: Math.cos(v.ang) * v.spd, vz: Math.sin(v.ang) * v.spd, spd: Math.abs(v.spd), isP: v.drv.isP });
/* 用遠程武器打車。汽油彈擲不到的距離，用煙花 */
function aiHitVeh(u, v, dt) {
  const A = u.ai, wn = aiArm(ROLE[u.role]), d = hyp(v.x - u.x, v.z - u.z); if (A.react > 0) { A.react -= dt; return; }
  if (wn !== 'molotov') { aiShootAt(u, wn, vehAim(v), d); return; }
  if (d < 27) aiShootAt(u, wn, vehAim(v), d, true); else aiShootAt(u, 'firework', vehAim(v), d);
}
/* 圍着對方停下來的車砸：走到車身最近的一點，面向它一下一下地打；還隔着幾步，手上有磚頭就先擲 */
function aiBash(u, v, dt) {
  const A = u.ai, wn = aiArm(ROLE[u.role]), W = CFG.W[wn], C = CFG.VEH[v.kind], l = vehLocal(v, u.x, u.z), p = vehWorld(v, clamp(l[0], -C.len / 2, C.len / 2), clamp(l[1], -C.wid / 2, C.wid / 2)), px = p[0], pz = p[1], d = hyp(px - u.x, pz - u.z) || 0.01;
  A.bash = v; if (d > 5) aiBrick(u, v); if (d > W.range * 0.7) { if (d < 10 || walkClear(u.x, u.z, u.y, px, pz) || !aiPathTo(u, px, pz, v.y, 4, 1.2)) aiGoTo(u, px, pz, 1.2); } else if (Math.abs(angDiff(Math.atan2(pz - u.z, px - u.x), u.ang)) < 0.6) fireW(u, wn, null);
  aiSteer(u, dt, { x: px, y: v.y, z: pz }); A.bash = null;
}
/* 近戰的人手上有甚麼可以擲：步兵的磚頭、工兵的美工刀 */
function aiLob(u) { const k = ROLE[u.role].sec, b = lobbed(WCLASS[k]) && u.w[k]; return b && b.cd <= 0 && b.mag > 0 && u.stam > 30 ? k : null; }
function aiBrick(u, v) { const k = aiLob(u), d = hyp(v.x - u.x, v.z - u.z); if (k && d > 5 && d < 24) aiShootAt(u, k, vehAim(v), d); }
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
    for (let a2$i = 0, a2$a = GS.units, a2; (a2 = a2$a[a2$i]); a2$i++) { if (a2 === u || !a2.alive || a2.dummy) continue; const dd = Math.abs(a2.x - x) + Math.abs(a2.z - z); if (a2.side === u.side) { if (dd < 2.4) s -= 1.2; } else if (dd < 8 && CFG.W[aiArm(ROLE[a2.role])].melee) s -= 2.2; }
    if (F && d0 < 1e8 && !hide) { const n = nodeAt(x, z, y); if (n >= 0 && F[n] < 1e8) s += (d0 - F[n]) * (push ? 0.5 : A.regroup ? -0.45 : 0.16); }
    if (post) { const dp = hyp(post.x - x, post.z - z); if (dp > 14) s -= (dp - 14) * 0.5; }
    s -= hyp(x - u.x, z - u.z) * 0.05; if (!k) s += 0.35;
    if (s > bs) { bs = s; bx = x; bz = z; }
  }
  return { x: bx, z: bz };
}
function aiRanged(u, t, td, dt) {
  const A = u.ai, C = AIC[aiArm(ROLE[u.role])]; A.spotT -= dt;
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
  for (const v of GS.vehs) if (v.own === side) { const n = vehNode(v.x, v.z, v.y); if (n >= 0) any = can[vc[n]] = 1; }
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
/* 每半秒：標出停着不動的車、殘骸、擋人的建造物和火佔住的導航格。行人的流場和尋路會繞開這些格——車停在自己人來的路上時，後面的人不會一個個頂着車身走 */
const _busy = [];
function busyMark(x, z, R, y, inside, out) {
  const nv = WD.nav, B = nv.busy, N = nv.N, NW = nv.NW;
  for (let nz = Math.max(0, ((z - R) / NAVC) | 0), z1 = Math.min(nv.NH - 1, ((z + R) / NAVC) | 0); nz <= z1; nz++) for (let nx = Math.max(0, ((x - R) / NAVC) | 0), x1 = Math.min(NW - 1, ((x + R) / NAVC) | 0); nx <= x1; nx++) {
    if (!inside((nx + 0.5) * NAVC, (nz + 0.5) * NAVC)) continue; for (let m = nz * NW + nx, k = 0; k < 2; k++, m += N) if (nv.ok[m] && Math.abs(nv.h[m] - y) < 2 && !B[m]) { B[m] = 1; out.push(m); } }
}
const busyBarr = (b, out) => { const R = Math.max(b.r + 0.5, 1.05); busyMark(b.x, b.z, b.hl + R, b.y, (x, z) => barrDist(b, x, z) <= R, out); };          // 格心相隔兩米：再幼的一排也起碼標到一行格，人就不會從兩格之間穿過去
function navBusy() {
  const B = WD.nav.busy; for (let i = 0; i < _busy.length; i++) B[_busy[i]] = 0; _busy.length = 0;
  for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v.dead || Math.abs(v.spd) > 0.3) continue; const C = CFG.VEH[v.kind], hl = C.len / 2 + 0.5, hw = C.wid / 2 + 0.5;
    busyMark(v.x, v.z, hyp(hl, hw), v.y, (x, z) => { const l = vehLocal(v, x, z); return Math.abs(l[0]) <= hl && Math.abs(l[1]) <= hw; }, _busy); }
  for (let i = 0, bs = GS.barrs; i < bs.length; i++) if (bs[i].blockU || bs[i].type === 'fire') busyBarr(bs[i], _busy);
}
function aiCrew() { const f = other(GS.side); crewFor(f, GS.FV, DLC.on ? xSpare(f) : null); if (GS.FW) crewFor(GS.side, GS.FW, xSpare(GS.side)); }
/* keep：暫時不要上的那一部 */
function crewFor(side, F, keep) {
  const K = CFG.AI_DRV; if (!F || GS.over || GS.t < K.wait || (GS.sb && GS.sb.calm)) return;
  const W = GS.D.cp ? GS.F.cp : GS.F[other(side)];              // W：徒步去目標的流場
  let n = 0; for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v.dead || v.own !== side) continue; if (v.crew && !(v.crew.alive && v.crew.ai.job && v.crew.ai.job.v === v)) v.crew = null; if (v.drv ? v.side === side : v.crew) n++; }
  for (let gun = 1; gun >= 0; gun--) for (let i = 0, vs = GS.vehs; i < vs.length && n < K.max; i++) { const v = vs[i]; if (!v.gun === !!gun || v === keep || v.dead || v.own !== side || v.drv || v.crew || v.idle > GS.t || v.hp < v.max * K.bail) continue;
    const vn = vehNode(v.x, v.z, v.y, F); if (vn < 0 || F[vn] < K.arrive * 5) { v.idle = GS.t + 10; continue; }                    // 開不出去，或者已經在終點附近（靠了邊的車離終點有十米八米）
    if (v.rideF !== F) { v.rideF = F; vehRide(v, F, W, vn); }                    // 車程只量一次（車停在哪裡、去哪個終點都沒有變）
    const C = CFG.VEH[v.kind], ride = v.ride / (Math.min(K.vmax, C.top * K.fast) * 0.8) + 3; let best = null, bd = K.reach;
    for (let j = 0, U = GS.units; j < U.length; j++) { const u = U[j], A = u.ai; if (!A || !u.alive || u.side !== side || u.veh || u.cata || u.tmp || u.busy > 0 || u.heal > 0 || A.job || A.nearD < 40 || ROLE[u.role].build || ROLE[u.role].gang || Math.abs(u.y - v.y) > 3) continue;
      const d = hyp(u.x - v.x, u.z - v.z); if (d >= bd) continue; const un = nodeAt(u.x, u.z, u.y), sp = ROLE[u.role].speed; if (un < 0 || W[un] >= 1e8) continue;
      if (C.crush || v.gun || d / sp + ride < Math.abs(W[un] - v.rideW) * NAVC / sp + K.late) { bd = d; best = u; } }
    if (best) { best.ai.job = { k: 'drive', v }; v.crew = best; n++; } }
}
function aiDriveStart(u) { const A = u.ai; A.dT = 0; A.dOut = false; A.dRev = 0; A.dRevS = 0; A.dStuck = 0; A.dTry = 0; A.dScan = 0; A.dTgt = null; A.dOff = 0; A.dSide = 1; A.dSideT = 0; A.dJam = false; A.dHot = false; A.dX = A.dLx = u.x; A.dZ = A.dLz = u.z; A.dLt = 0; A.dHold = 0; A.dPt = 0; A.dFv = null; A.dIdle = 0; A.tgt = null; A.see = false; A.path = null; A.pathX = 1e9; }
/* 下車。卡死過、或者幾乎沒有動過就要棄的車＝被困住了：十分鐘內不再有人去試。旁邊停着自己人的車，就只是塞車：等它們開走了再試 */
function aiDismount(u) {
  const v = u.veh, A = u.ai, K = CFG.AI_DRV; v.idle = GS.t + (A.dTry > 4 || hyp(v.x - A.dX, v.z - A.dZ) < 12 ? GS.vehs.some(o => o !== v && !o.dead && o.own === v.own && hyp(o.x - v.x, o.z - v.z) < 14) ? K.again * 0.5 : K.again * 15 : K.again); v.rideF = null;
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
  const J = CFG.JET, m = jetPivot(v), mx = m[0], my = m[1], mz = m[2], A = v.drv.ai;
  if ((A.jT -= dt) <= 0) { A.jT = 0.5; let bx = 0, bz = 0, by = 0, bvx = 0, bvz = 0, bd = J.range - 2, got = false;
    if (!calm) for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (!e.alive || e.veh || e.dummy || e.side === v.side) continue; const d = hyp(e.x - mx, e.z - mz); if (d < 5 || d >= bd || Math.abs(e.y - v.y) > 4 || !rayClear(mx, my, mz, e.x, e.y + 1.2, e.z)) continue; bd = d; bx = e.x; bz = e.z; by = e.y; bvx = e.vx; bvz = e.vz; got = true; }
    if (!got) for (let q$i = 0, q$a = GS.zones, q; (q = q$a[q$i]); q$i++) { if (q.type !== 'fire' || q.env || q.off > GS.t) continue; const d = hyp(q.x - mx, q.z - mz); if (d < 5 || d >= bd || Math.abs(q.y - v.y) > 4) continue; bd = d; bx = q.x; bz = q.z; by = q.y; got = true; }
    A.jOn = got; if (got) { const t = jetTime(0.2, bd) * 0.8; bx += bvx * t; bz += bvz * t; v.aimA = Math.atan2(bz - mz, bx - mx); v.aimP = jetPitch(clamp(hyp(bx - mx, bz - mz), 4, J.range), by + 0.9 - my); } }          // 水要飛一陣才到：瞄準對方將會走到的位置
  v.jet = !!A.jOn && Math.abs(angDiff(v.aimA, v.tur)) < 0.1 && (v.jet ? v.water > 0 : v.water > 0.4);
}
/* 水炮車到了位置（每半秒看一次）：司機留在車上噴水。噴不到人，就沿自己人去戰場的那條路再向前靠幾米（用靠邊停車的同一套開法），直到有人進入射程；前面走不通就停在那裡。
   戰線移到別處（行車流場換了）就再開過去；過了 CFG.AI_DRV.idle 秒都沒有東西可打，就下車。 */
function aiGunHold(u, v, F) {
  const A = u.ai, D = GS.D; A.dT = 0;
  if (F !== A.dFv) { aiDriveStart(u); return; }
  if (A.jOn) { A.dIdle = 0; return; }
  if ((A.dIdle += 0.5) > CFG.AI_DRV.idle) { A.dOut = true; return; }
  const R = D.cp && u.side !== D.attacker ? GS.routeD : GS.route; let bi = -1, bd = 400;
  for (let i = 0; i < R.length; i++) { const p = R[i], d = (p.x - v.x) * (p.x - v.x) + (p.z - v.z) * (p.z - v.z); if (d < bd) { bd = d; bi = i; } }
  if (bi < 0 || bi >= R.length - 1) return;
  const p = R[Math.min(R.length - 1, bi + 4)]; if (vehNode(p.x, p.z, p.y) < 0 || (!D.cp && p.s > GS.mid.s)) return;          // 自由混戰：不越過戰場中央
  A.dPx = p.x; A.dPz = p.z; A.dPt = GS.t + 1.5;
}
const DRV_OFF = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];          // 繞路時試的方向（相對於想去的方向，弧度）
function aiDrive(u, dt) {
  const A = u.ai, v = u.veh, C = CFG.VEH[v.kind], K = CFG.AI_DRV, F = u.side === GS.side ? GS.FW : GS.FV, sp = Math.abs(v.spd); A.dT += dt;
  /* 下車：先煞停 */
  if (A.dOut || !F || v.hp < v.max * K.bail || A.dT > (v.gun ? K.run * 3 : K.run) || GS.over) { vehBrake(v); if (sp < 3) aiDismount(u); return; }
  /* 到了終點：先靠邊（見 aiPullOver），再留在車上等隊友——車比人快，身邊 30 米內有三個自己人，或者等了 K.hold 秒才下車，不一個人衝出去 */
  if (A.dHold > 0) {
    if (GS.t < A.dPt && hyp(A.dPx - v.x, A.dPz - v.z) > 2.5 && !vehAhead(v, C, v.ang, 2)) { v.steer = clamp(angDiff(Math.atan2(A.dPz - v.z, A.dPx - v.x), v.ang) * 2.2, -1, 1); v.thr = v.spd < 3.5 ? 1 : v.spd > 5 ? -1 : 0; return; }
    A.dPt = 0; vehBrake(v); if ((A.dScan -= dt) > 0) return; A.dScan = 0.5; if (v.gun) { aiGunHold(u, v, F); return; } let n = 0;
    for (let i = 0, U = GS.units; i < U.length; i++) { const q = U[i]; if (q !== u && q.alive && q.side === u.side && !q.veh && !q.dummy && (q.x - v.x) * (q.x - v.x) + (q.z - v.z) * (q.z - v.z) < 900) n++; }
    if (n >= 3 || GS.t > A.dHold) A.dOut = true; return; }
  /* 走進了死路，或者在窄巷裡進退兩難：K.lost 秒都離不開原地十米八米，就棄車 */
  if (hyp(v.x - A.dLx, v.z - A.dLz) > K.lostR) { A.dLx = v.x; A.dLz = v.z; A.dLt = 0; } else if ((A.dLt += dt) > K.lost) { A.dTry = 9; A.dOut = true; return; }
  /* 卡住：擋路的是自己人放的路障就搬走它；否則倒車、換個方向再試，試了幾次都不行就棄車 */
  if (A.dRev > 0) { A.dRev -= dt; v.thr = -1; v.steer = A.dRevS; return; }
  A.dStuck = sp < 0.7 ? A.dStuck + dt : 0;
  if (A.dStuck > 1.2) { A.dStuck = 0; const b = aiOwnBarr(v, C); if (b) rmBarr(b); else if (++A.dTry > 4) A.dOut = true; else { A.dRev = rnd(1.0, 1.6); A.dRevS = Math.random() < 0.5 ? -1 : 1; } return; }
  let tx, tz; const e = A.dTgt, scan = (A.dScan -= dt) <= 0;
  if (scan) { A.dScan = 0.2; A.dTgt = aiRamTarget(v) || (v.tank ? xPrey(v) : null); A.dHot = false; const r2 = K.near * K.near; for (let i = 0, U = GS.units; i < U.length; i++) { const q = U[i]; if (q.alive && q.side !== v.side && !q.dummy && (q.x - v.x) * (q.x - v.x) + (q.z - v.z) * (q.z - v.z) < r2) { A.dHot = true; break; } } }           // 附近有沒有敵人：決定開多快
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
  if (u.trip > 0 || u.rope) return;
  if (GS.over && !GS.visit) { u.busy = 0; u.guard = u.sprint = false; u.draw = u.wind = 0; unitPhys(u, 0, 0, dt); return; }          // 勝負已分：放下手上的事，原地站着
  A.gk = 0;
  A.scanT -= dt; if (A.scanT <= 0) { A.scanT = 0.28 + Math.random() * 0.2; aiScan(u); }
  let t = A.tgt; if (t && (!t.alive || t.rope || t.veh)) { t = A.tgt = null; A.see = false; }
  const td = t ? hyp(t.x - u.x, t.z - u.z) || 0.01 : 1e9, seeT = t && A.see ? t : null;
  if (!A.job && GS.rallyJob[u.side] === u) GS.rallyJob[u.side] = null;
  if (DLC.on && xAi(u, dt, seeT, td)) return;
  /* 施工／拆除中 */
  if (u.busy > 0) { const j = A.job; u.busy -= dt; u.guard = false; if (hamHit(dt)) sfx('hammer', u.x, u.z, 0.6);
    if (!j || (j.b && !GS.barrs.includes(j.b)) || (seeT && td < (R.build && j.k === 'clear' ? 1.8 : 3.2))) { u.busy = 0; if (j && j.b && j.b.clearBy === u) j.b.clearBy = null; A.job = null; }
    else if (u.busy <= 0) { u.busy = 0; if (j.k === 'build') { if (!buildCheck(u, j.type, j.x, j.z)) { addBarr(j.type, j.x, j.z, j.ang, u).slot = j.s; u.bCd = CFG.BUILD_CD; } } else if (j.k === 'clear') { rmBarr(j.b); sfx('thud', u.x, u.z); A.clrT = GS.t + CFG.AI_BARR.rest * rnd(0.8, 1.3); } A.job = null; }
    unitPhys(u, 0, 0, dt); return; }
  if (u.cata) { if (u.cata.crew === u) u.cata.crew = null; u.cata = null; }           // AI 不操作投石機（交給 AI 的測試單位若正在機上，先放手）
  if (R.build && u.side === 'prot' && u.cones > 0) { A.coneT -= dt; if (A.coneT <= 0) { A.coneT = rnd(0.8, 1.6); useCone(u); } }
  u.guard = false;
  /* 逃離火／煙 */
  let hz = inZone(u.x, u.y, u.z, 'fire', 0.7) || (u.gear.mask <= 0 ? inZone(u.x, u.y, u.z, 'gas', 0.3) : null);
  if (!hz) for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'fire' && Math.abs(b.y - u.y) < 2 && hyp(b.x - u.x, b.z - u.z) < b.r + 0.5) { hz = b; break; }
  if (hz) { if (u.heal > 0) medStop(u); const dx = u.x - hz.x, dz = u.z - hz.z, d = hyp(dx, dz) || 1; aiGoTo(u, u.x + dx / d * 4, u.z + dz / d * 4, 1.25); if (seeT) aiAttack(u, t, td, dt); aiSteer(u, dt, seeT); return; }
  if (aiDodge(u)) { if (u.heal > 0) medStop(u); if (seeT) aiAttack(u, t, td, dt); aiSteer(u, dt, seeT); return; }
  /* 急救包：受了傷、敵人不在附近，就停下來包紮——看得見敵人的話，要有一陣子沒有捱打才包；途中有敵人逼近就放棄，先應戰 */
  if (u.heal > 0) { if (seeT && td < 12) medStop(u); else { unitPhys(u, 0, 0, dt); return; } }
  else if (u.med > 0 && u.hp <= CFG.MED.aiHp * maxHp(u) && A.nearD > CFG.MED.aiFar && td > CFG.MED.aiFar && GS.t - u.lastHurt > (seeT ? CFG.MED.aiLull : 1.2) && GS.t >= A.medT && !A.job && u.onG) { if (!medStart(u)) { A.medT = GS.t + CFG.MED.aiRetry; unitPhys(u, 0, 0, dt); return; } }
  const arm = aiArm(R), melee = isMelee(u), W = CFG.W[arm]; let moved = false;
  /* 敵方出生點在視線內：優先打掉。近戰的衝過去打一下；遠程的直接開火（身邊五米內有敵人時先自保） */
  const tb = A.tb && GS.barrs.includes(A.tb) ? A.tb : (A.tb = null);
  if (tb && !(seeT && td < 5)) { const bd = hyp(tb.x - u.x, tb.z - u.z) || 0.01;
    if (melee || R.build) { A.job = null; u.cur = arm;
      if (bd < W.range + tb.r * 0.6) { if (Math.abs(angDiff(Math.atan2(tb.z - u.z, tb.x - u.x), u.ang)) < 0.6) fireW(u, arm, null); }
      else if ((bd < 14 && !railCross(u.x, u.z, tb.x, tb.z, u.y)) || walkClear(u.x, u.z, u.y, tb.x, tb.z)) aiGoTo(u, tb.x, tb.z, 1.25); else if (!aiPathTo(u, tb.x, tb.z, tb.y, 0, 1.25)) aiGoTo(u, tb.x, tb.z, 1.25);
      aiSteer(u, dt, tb); return; }
    if (arm === 'molotov' ? (bd > 6 && bd < 27) : bd < W.range) aiShootAt(u, arm, tb, bd, arm === 'molotov'); }
  /* 工作：拆除、建造、上車 */
  const j = A.job;
  if (j) {
    if (j.k === 'drive') { const v = j.v, C = CFG.VEH[v.kind];
      if (v.dead || v.drv || v.crew !== u || (seeT && td < 18) || GS.t - u.lastHurt < 1.5) { if (v.crew === u) v.crew = null; A.job = null; }                   // 車沒了、有人先上了、敵人逼近：不去了
      else { const l = vehLocal(v, u.x, u.z); if (hyp(Math.max(0, Math.abs(l[0]) - C.len / 2), Math.max(0, Math.abs(l[1]) - C.wid / 2)) < 2.2 && Math.abs(v.y - u.y) < 2) { A.job = null; v.crew = null; if (enterVeh(u, v)) { aiDriveStart(u); return; } }
        else { if (!aiPathTo(u, v.x, v.z, v.y, 0, 1.25)) aiGoTo(u, v.x, v.z, 1.25); aiSteer(u, dt, null); return; } } }
    else if (j.k === 'clear') { const b = j.b; if (!GS.barrs.includes(b) || (b.clearBy && b.clearBy !== u) || (seeT && td < (R.build ? 2.2 : 5))) A.job = null; else if (GS.t > j.t) { A.job = null; A.stuckN = 0; A.clrT = GS.t + CFG.AI_BARR.rest; }          // 走不過去：算了
      else { if (barrDist(b, u.x, u.z) < b.r + 1.5) { const tm = clearTime(u, b, !!R.build); if (!tm) A.job = null; else { u.busy = tm; b.clearBy = u; if (R.build) u.cur = 'hammer'; aiSteer(u, dt, b); return; } }
        else { aiGoTo(u, b.x, b.z, 1.1); if (seeT) aiAttack(u, t, td, dt); aiSteer(u, dt, seeT); return; } } }
    else if (j.k === 'build') { if (u.bCd > 0 || (seeT && td < CFG.AI_BARR.see) || GS.t - u.lastHurt < 0.8) A.job = null;
      else if (GS.t > j.t) { A.job = null; if (j.s) j.s.t = GS.t + 10; }
      else if (barrDist(j, u.x, u.z) < CFG.BARR[j.type].r + 1.3 && Math.abs(j.y - u.y) < 1.5) { if (buildCheck(u, j.type, j.x, j.z) || (j.s && !fortNeed(u, j.s))) { A.job = null; if (j.s) j.s.t = GS.t + 8; } else { u.busy = CFG.BARR[j.type].build; u.cur = 'hammer'; u.ang = Math.atan2(j.z - u.z, j.x - u.x); unitPhys(u, 0, 0, dt); return; } }
      else if (aiPathTo(u, j.x, j.z, j.y, 0, 1.2)) { aiSteer(u, dt, null); return; } else A.job = null; }
  }
  /* 正在擋胡椒噴霧：面向噴的人舉着盾或傘，慢慢後退；擋完才還手 */
  if (GS.t < A.pepT && GS.t > A.pepS) { const e = A.pepBy;
    if (!e || !e.alive || u.gear.blocker <= 0 || hyp(e.x - u.x, e.z - u.z) > CFG.W.pepper.range + 1.5) A.pepT = 0;
    else { const d = hyp(e.x - u.x, e.z - u.z) || 1; u.cur = arm; u.guard = true; aiGoTo(u, u.x - (e.x - u.x) / d * 2, u.z - (e.z - u.z) / d * 2, 0.6); aiSteer(u, dt, e); return; } }
  /* 對方有人的車：近戰的圍上去砸（對手已經到了面前就先應付他），其他人照樣走位，只是對着車開火 */
  const vt = A.vt && !A.vt.dead && A.vt.drv && A.vt.side !== u.side ? A.vt : (A.vt = null), hitV = vt && !W.melee;
  if (vt && W.melee && !(seeT && td < 6)) { if (Math.abs(vt.spd) <= VSLOW) { aiBash(u, vt, dt); return; } aiBrick(u, vt); }
  /* 交戰 */
  if (seeT) {
    if (R.build) {                                                // 工兵：自衛為主，保持距離
      if (td < 5.5 && Math.abs(t.y - u.y) < 2.2) { if (td > W.range - 0.6) aiGoTo(u, t.x, t.z, 1.1); u.guard = u.gear.blocker > 0 && td > W.range + 0.5; moved = true; }
      else if (td < 34) { A.spotT -= dt; if (A.spotT <= 0 || !A.spot) { A.spotT = rnd(1.2, 2.2); A.spot = aiPickSpot(u, t, td, AIC.brick, true); } if (hyp(A.spot.x - u.x, A.spot.z - u.z) > 0.8) aiGoTo(u, A.spot.x, A.spot.z, 1.15); moved = true; } }       // 工兵不硬拼：找個對方看不到的位置
    else if (melee) moved = aiMelee(u, t, td, dt);
    else moved = (DLC.on && xMove(u, t, td, dt)) || aiRanged(u, t, td, dt);
    if (!hitV) aiAttack(u, t, td, dt);
  } else if (t && !melee && !R.build && GS.t - A.lastSeen < 2.5 && hyp(A.sx - u.x, A.sz - u.z) > 3) { aiGoTo(u, A.sx, A.sz, 1.1); moved = true; A.spot = null; }       // 剛失去視線：追上去看看
  if (hitV) aiHitVeh(u, vt, dt);
  if (!moved) aiObjective(u, dt, melee, seeT);
  aiSteer(u, dt, hitV ? vt : seeT);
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
  if (GS.noRally) for (const sd of ['pol', 'prot']) GS.noRally[sd] = barrCount('rally', null, sd) > 0 ? 0 : GS.noRally[sd] + 0.5;        // 這一隊已經多久沒有出生點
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
    A.push = P[u.side] > 0 || !!lead || !!u.tmp; A.chase = A.push || ROLE[u.role].gang ? 30 : 16;          // 白衣人遠遠看見人就衝過去，也不會後撤
    const c2 = GS.op ? (GS.op.objs[A.oi] || GS.op.objs[0]).cp : cp, onPt = c2 && hyp(c2.x - u.x, c2.z - u.z) < c2.r + 6, def = cp && u.side !== D.attacker;
    if (!A.push && !onPt && !def && !ROLE[u.role].gang && fo >= al + 4 && u.hp < maxHp(u) * 0.95) { A.regroup = true; A.regT = GS.t + 3; } else if (A.regroup && (GS.t > A.regT || A.push || fo < al + 2)) A.regroup = false; }
}
function aiFrame(dt) {
  GS.slowT -= dt; if (GS.slowT <= 0) { GS.slowT = 0.5; aiSlow(); }
  const op = GS.op;
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) if (u.ai && u.alive) { if (op) opBind(u.ai.oi); aiTick(u, dt); }
  if (op) opBind(op.focus);            // 之後輪到玩家與介面：綁回離玩家最近的那個據點
}
