/* ==========================================================================
   20XX 手榴彈：擲出去會彈、會滾，引信燒完才爆；AI 幾時擲、見到腳邊有一枚怎樣走
   ========================================================================== */
function xToss(u, wn, dir) {
  const W = CFG.W[wn], ws = u.w[wn], cost = CFG.STAM.cost[wn]; if (!dir || GS.over || xCalm() || ws.mag <= 0 || u.stam < cost) return false;
  u.stam -= cost; ws.mag--; ws.ref = 0; ws.cd = W.rate; u.atkT = 0; u.atkKind = 'throw'; u.cur = wn; const y0 = eyeY(u) - 0.08, f = rayHit(u.x, y0, u.z, dir[0], dir[1], dir[2], 0.5) < 0.5 ? 0.15 : 0.5;          // 貼着牆：由身邊起飛
  GS.x.nd.push({ k: wn, x: u.x + dir[0] * f, y: y0 + dir[1] * f, z: u.z + dir[2] * f, vx: dir[0] * W.speed, vy: dir[1] * W.speed, vz: dir[2] * W.speed, own: u, side: u.side, t: 0, a: Math.atan2(dir[2], dir[0]), r: 0, acc: 0, px: 0, py: 0, pz: 0, pr: 0, bh: 0 }); const p = GS.x.nd[GS.x.nd.length - 1]; p.px = p.x; p.py = p.y; p.pz = p.z; sfx('throw', u.x, u.z); return true;
}
/* 按下 B 的一刻：手上沒有，就說還要等多久 */
function xNadeKey(u) { const k = ROLE[u.role].nade, ws = u.w[k]; if (u.veh || !ws || ws.mag > 0 || GS.visit) return; logMsg(L('手榴彈還要等 ' + Math.ceil(CFG.W[k].refill - ws.ref) + ' 秒', 'Next grenade in ' + Math.ceil(CFG.W[k].refill - ws.ref) + ' s'), 'warn'); }
/* 碰到牆、地面、車身沒有。y 是彈體中心，量的是貼地那一面 */
const nadeStop = (x, y, z) => { y -= 0.09; if (!inWorld(x, z) || solidAt(x, y, z)) return true; for (const v of GS.vehs) { if (v.dead) continue; const C = CFG.VEH[v.kind]; if (y < v.y + 0.2 || y > v.y + C.hgt) continue; const l = vehLocal(v, x, z); if (Math.abs(l[0]) < C.len / 2 && Math.abs(l[1]) < C.wid / 2) return true; } return false; };
/* 彈體到了 (x, y, z)，碰到誰的身體：對方的人（自己人穿得過去，坐在車裡的由車身擋）和現了身的 Boss。回傳 [身體中軸的 x, z, 頭頂的高度]，沒有碰到是 null */
const _nbody = [0, 0, 0];
function nadeBody(p, x, y, z) {
  for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (!e.alive || e.veh || mate(e, p.side) || Math.abs(e.x - x) > 2.1 || Math.abs(e.z - z) > 2.1 || !hitUnit(e, x, y, z, p.vx, p.vz)) continue; const b = bodyAt(e, x, z); _nbody[0] = b[0]; _nbody[1] = b[1]; _nbody[2] = e.y + hitTop(e); return _nbody; }
  if (GS.x.boss && p.side === 'prot') for (const B of GS.x.boss.list) if (xBossOpen(B) && hyp(x - B.x, z - B.z) < B.rad && y > B.y && y < B.y + B.tall) { _nbody[0] = B.x; _nbody[1] = B.z; _nbody[2] = B.y + B.tall; return _nbody; }
  return null;
}
/* 一枚手榴彈走 dt 秒。分幾小步走：碰到牆、地面、車身，就看是哪個方向碰到，那個方向反彈，其餘的慢下來。回傳這段時間裡碰撞前最快的速度（沒有碰到是 0）。
   打在人身上：身體是軟的，幾乎不反彈——沿着由他身體指向彈體的方向以每秒一米多離開，跌在他腳邊（落在頭頂、肩上就彈一下再滾下來）；碰撞前的速度記在 p.bh。
   彈體本來已經在身體的範圍裡（貼身擲出、人走過來踩到）就不算，免得卡在身上 */
function nadeStep(p, W, dt) {
  const sp = hyp3(p.vx, p.vy, p.vz); if (sp < 0.5 && nadeStop(p.x, p.y - 0.08, p.z)) return 0; const n = Math.max(1, Math.ceil(sp * dt / 0.12)), h = dt / n; let hit = 0; p.r += Math.min(14, sp * 3) * dt;
  for (let s = 0; s < n; s++) { p.vy -= W.grav * h; const nx = p.x + p.vx * h, ny = p.y + p.vy * h, nz = p.z + p.vz * h; if (!nadeStop(nx, ny, nz)) { const b = nadeBody(p, nx, ny, nz); if (!b || nadeBody(p, p.x, p.y, p.z)) { p.x = nx; p.y = ny; p.z = nz; continue; }
      p.bh = Math.max(p.bh, hyp3(p.vx, p.vy, p.vz)); let ax = p.x - b[0], az = p.z - b[1]; const l = hyp(ax, az), sv = hyp(p.vx, p.vz) || 1; if (l > 0.01) { ax /= l; az /= l; } else { ax = -p.vx / sv; az = -p.vz / sv; }
      const vn = p.vx * ax + p.vz * az, out = Math.max(1, -0.08 * vn); p.vx = (p.vx - vn * ax) * 0.5 + ax * out; p.vz = (p.vz - vn * az) * 0.5 + az * out; p.vy *= p.y > b[2] && p.vy < 0 ? -0.3 : 0.5; continue; }
    hit = Math.max(hit, hyp3(p.vx, p.vy, p.vz)); let side = false; if (nadeStop(nx, p.y, p.z)) { p.vx *= -0.35; side = true; } if (nadeStop(p.x, p.y, nz)) { p.vz *= -0.35; side = true; } if (!side || nadeStop(p.x, ny, p.z)) { p.vy *= -0.32; p.vx *= 0.62; p.vz *= 0.62; } }
  return hit;
}
/* 手榴彈固定每 NADE_H 秒走一步，和幀率無關：彈跳對步長很敏感，同樣的一擲在任何機器上都要彈、滾到同一個地方，落點預覽（xNadePath）才信得過。
   p.t 跟着步數走，引信也就按步數算；p.acc 是還未走的零頭，畫的時候用它在上一步（px、py、pz、pr）和這一步之間補間（見 xDraw） */
const NADE_H = 1 / 60;
function xNades(dt) {
  const Q = GS.x.nd; for (let i = Q.length - 1; i >= 0; i--) { const p = Q[i], W = CFG.W[p.k]; let v0 = 0, boom = false;
    for (p.acc += dt; p.acc >= NADE_H && !boom; p.acc -= NADE_H) { p.t += NADE_H; if (p.t >= W.fuse) boom = true; else { p.px = p.x; p.py = p.y; p.pz = p.z; p.pr = p.r; v0 = Math.max(v0, nadeStep(p, W, NADE_H)); } }
    if (boom) { Q.splice(i, 1); xBoom(p.x, p.y + 0.1, p.z, W, p.own, p.k, null, null); continue; }
    if (v0 > 3) sfx('clank', p.x, p.z, Math.min(0.5, v0 * 0.03)); if (p.bh > 3) sfx('thud', p.x, p.z, Math.min(0.5, p.bh * 0.03)); p.bh = 0; }
}
/* 玩家手上的手榴彈現在放手（方向 d）會怎樣走：由離手到引信燒完，彈跳、滾動、打在對方身上彈開都算在內（人照現在站的位置算），和 xNades 逐步相同，每一步記一點（LOB，見 40_player.js 的 lobFly）。回傳爆炸那一點的地面 */
const _np = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, side: '', bh: 0 };
function xNadePath(u, wn, d) {
  const W = CFG.W[wn], y0 = eyeY(u) - 0.08, f = rayHit(u.x, y0, u.z, d[0], d[1], d[2], 0.5) < 0.5 ? 0.15 : 0.5, p = _np, P = LOB.p, h = NADE_H;
  p.x = u.x + d[0] * f; p.y = y0 + d[1] * f; p.z = u.z + d[2] * f; p.vx = d[0] * W.speed; p.vy = d[1] * W.speed; p.vz = d[2] * W.speed; p.side = u.side; LOB.n = 0;
  for (let t = h; LOB.n < 420; t += h) { const k = LOB.n++ * 3; P[k] = p.x; P[k + 1] = p.y; P[k + 2] = p.z; if (t >= W.fuse) break; nadeStep(p, W, h); }          // 先數時間，到了引信就爆，未到才走這一步
  LOB.at[0] = p.x; LOB.at[1] = floorAt(p.x, p.z, p.y + 0.6); LOB.at[2] = p.z; return LOB.at;
}
/* 對方的手榴彈就在玩家附近：畫面中央出提示 */
const xNadeNear = u => !!GS.x && u.alive && !u.veh && GS.x.nd.some(p => p.side !== u.side && p.t > 0.4 && Math.abs(p.y - u.y) < 3 && hyp(p.x - u.x, p.z - u.z) < CFG.W[p.k].aoe + 1);
/* AI：看見對方的手榴彈落在附近，過一會才反應過來，向相反方向跑 */
function xNadeFlee(u, dt) {
  for (const p of GS.x.nd) { if (p.side === u.side || p.t < 1.5 + (u.id % 7) * 0.2 || Math.abs(p.y - u.y) > 3) continue; const dx = u.x - p.x, dz = u.z - p.z, d = hyp(dx, dz); if (d > CFG.W[p.k].aoe + 0.5 || !rayClear(p.x, p.y + 0.4, p.z, u.x, u.y + 1, u.z)) continue;
    const l = d || 1; if (u.heal > 0) medStop(u); aiGoTo(u, u.x + (dx || 1) / l * 5, u.z + dz / l * 5, 1.36); aiSteer(u, dt, null); return true; }
  return false;
}
/* AI：拿步槍的才擲。每隔一陣想一想——對方兩個人以上擠在一起，或者躲着不動，自己人又不在旁邊，就擲過去。全隊幾秒之內最多一枚 */
function xNadeAi(u, t, td) {
  const A = u.ai, X = GS.x, k = ROLE[u.role].nade, W = CFG.W[k], ws = u.w[k]; if (!CFG.W[ROLE[u.role].prim].auto || ws.mag <= 0 || GS.t < (A.ndT || 0) || GS.t < X.ndT[u.side] || xCalm()) return; A.ndT = GS.t + rnd(1, 2);
  if (t.boss || !t.alive || td < 11 || td > 26 || !u.onG || u.busy > 0 || u.heal > 0 || Math.abs(t.y - u.y) > 6) return; let n = 0; for (const e of GS.units) { if (!e.alive || e.veh || hyp(e.x - t.x, e.z - t.z) > W.aoe + 1) continue; if (e.side !== u.side) n++; else if (hyp(e.x - t.x, e.z - t.z) < 3) return; }
  if (n < 2 && (t.spd > 1 || Math.random() > 0.5)) return; const y0 = eyeY(u) - 0.08, a = Math.atan2(t.z - u.z, t.x - u.x) + gauss() * 0.05, th = ballistic(td * rnd(0.7, 0.85), t.y - y0, W.speed, W.grav, false); if (th === null) return;
  const c = Math.cos(th), dx = Math.cos(a) * c, dz = Math.sin(a) * c; if (rayHit(u.x, y0, u.z, dx, Math.sin(th), dz, 6) < 5) return; u.pitch = th; if (xToss(u, k, [dx, Math.sin(th), dz])) { X.ndT[u.side] = GS.t + rnd(4, 7) * 16 / Math.max(8, GS.units.length / 2); A.bT = GS.t + 0.9; }
}
