/* ==========================================================================
   20XX 手榴彈：擲出去會彈、會滾，引信燒完才爆；AI 幾時擲、見到腳邊有一枚怎樣走
   ========================================================================== */
function xToss(u, wn, dir) {
  const W = CFG.W[wn], ws = u.w[wn], cost = CFG.STAM.cost[wn]; if (!dir || GS.over || xCalm() || ws.mag <= 0 || u.stam < cost) return false;
  u.stam -= cost; ws.mag--; ws.ref = 0; ws.cd = W.rate; u.atkT = 0; u.atkKind = 'throw'; u.cur = wn; const y0 = eyeY(u) - 0.08, f = rayHit(u.x, y0, u.z, dir[0], dir[1], dir[2], 0.5) < 0.5 ? 0.15 : 0.5;          // 貼着牆：由身邊起飛
  GS.x.nd.push({ k: wn, x: u.x + dir[0] * f, y: y0 + dir[1] * f, z: u.z + dir[2] * f, vx: dir[0] * W.speed, vy: dir[1] * W.speed, vz: dir[2] * W.speed, own: u, side: u.side, t: 0, a: Math.atan2(dir[2], dir[0]), r: 0 }); sfx('throw', u.x, u.z); return true;
}
/* 按下 B 的一刻：手上沒有，就說還要等多久 */
function xNadeKey(u) { const k = ROLE[u.role].nade, ws = u.w[k]; if (u.veh || !ws || ws.mag > 0 || GS.visit) return; logMsg(L('手榴彈還要等 ' + Math.ceil(CFG.W[k].refill - ws.ref) + ' 秒', 'Next grenade in ' + Math.ceil(CFG.W[k].refill - ws.ref) + ' s'), 'warn'); }
/* 碰到牆、地面、車身沒有。y 是彈體中心，量的是貼地那一面 */
const nadeStop = (x, y, z) => { y -= 0.09; if (!inWorld(x, z) || solidAt(x, y, z)) return true; for (const v of GS.vehs) { if (v.dead) continue; const C = CFG.VEH[v.kind]; if (y < v.y + 0.2 || y > v.y + C.hgt) continue; const l = vehLocal(v, x, z); if (Math.abs(l[0]) < C.len / 2 && Math.abs(l[1]) < C.wid / 2) return true; } return false; };
/* 每一步分幾小步走：碰到甚麼就看是哪個方向碰到，那個方向反彈，其餘的慢下來 */
function xNades(dt) {
  const Q = GS.x.nd; for (let i = Q.length - 1; i >= 0; i--) { const p = Q[i], W = CFG.W[p.k]; p.t += dt; if (p.t >= W.fuse) { Q.splice(i, 1); xBoom(p.x, p.y + 0.1, p.z, W, p.own, p.k, null, null); continue; }
    const sp = hyp3(p.vx, p.vy, p.vz); if (sp < 0.5 && nadeStop(p.x, p.y - 0.08, p.z)) continue; const n = Math.max(1, Math.ceil(sp * dt / 0.12)), h = dt / n; p.r += Math.min(14, sp * 3) * dt;
    for (let s = 0; s < n; s++) { p.vy -= W.grav * h; const nx = p.x + p.vx * h, ny = p.y + p.vy * h, nz = p.z + p.vz * h; if (!nadeStop(nx, ny, nz)) { p.x = nx; p.y = ny; p.z = nz; continue; }
      const v0 = hyp3(p.vx, p.vy, p.vz); let side = false; if (nadeStop(nx, p.y, p.z)) { p.vx *= -0.35; side = true; } if (nadeStop(p.x, p.y, nz)) { p.vz *= -0.35; side = true; } if (!side || nadeStop(p.x, ny, p.z)) { p.vy *= -0.32; p.vx *= 0.62; p.vz *= 0.62; } if (v0 > 3) sfx('clank', p.x, p.z, Math.min(0.5, v0 * 0.03)); } }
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
