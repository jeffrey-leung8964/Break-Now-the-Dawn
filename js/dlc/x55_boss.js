/* ==========================================================================
   20XX 的 Boss：禮賓府的李叉燒和蛋餅強（兩個食物布偶）、中聯辦的嗜血維尼（x56_bear.js）
   只在行動模式的最後一區出現，一局一次。玩家走近了，他們才從天而降（xBossNear）；場地裡有 A 方的人，或者 A 方的車駛到附近，就開打：
   之後每隔幾秒輪流出一招，每一招都先在地上畫出範圍，畫了就不再追蹤；出招的人已經被制服，或者場地沒有對手，那一招就留空。
   全部制服了，據點才開放佔領（xShut）。Boss 不佔兵額、不計佔領人數、不加分，勝負一定就全部清走（xBossClear）
   訓練場也可以召他們來練習（x25_train.js）：位置和場地由那邊指定，練完連人帶物搬走（xBossGone）
   ========================================================================== */
const XB = {
  skin: 0.05,                                   // 布偶服又厚又軟：步兵打在上面，每點傷害（連攻擊倍率）只扣這麼多耐力
  flow: 15,                                     // 隊友（AI）合力打一個布偶，每秒最多扣這麼多耐力；玩家自己打的不限。十幾個人圍攻也不會幾秒就完
  near: 30, wait: { prot: 120, pol: 20 },       // 玩家進了場地，或者離他們出現的地方這麼近，他們就出場。玩家一直不來，A 方的人在場地累計站了 wait 秒（按玩家的陣營），就不再等
  fall: 0.7,                                    // 由半空跌到地上要多久
  see: 34,                                      // 飛叉燒、釘槍、包子挑選多遠以內的對手
  car: 45, dent: 6, ram: 2.4,                   // A 方的車駛到這麼近，就當作在場地裡；招式打在車上，傷害乘 dent；開車撞布偶，傷害乘 ram（之後照樣乘 skin）
  lane: { fan: 0.42, half: 0.75, speed: 26 },   // 飛叉燒：三條線之間的角度、半闊、飛行速度
  nail: { range: 40, fan: 0.075, w: 0.3, gap: 0.065, speed: 75 },          // 釘槍：射程、左右擺動的角度、線口的半闊、每枚釘相隔、釘的速度
  roam: 3, walk: 1.1                            // 平時在原位四周踱步：多遠、多快
};
/* 每一組：step＝出招之外每一步要做的事，clear＝清走場上的東西，decals＝地上的預告和飛行中的東西（回傳 { g, draw }），pose＝出招時雙手的角度。招式、耐力和文字都在各自那一關的資料裡（XD.maps 的 boss） */
const XSET = {}, XMV = {}, xBossData = id => (xInfo(id) || {}).boss;
const xShut = () => { const Q = GS.x && GS.x.boss; return !!Q && Q.done < Q.list.length; };
/* 目標：A 方制服他們，B 方掩護他們；據點尚未開放 */
const xBossWant = Q => xl(GS.side === 'prot' ? Q.D.ui.attack : Q.D.ui.defend).replace('{done}', Q.done).replace('{left}', Q.list.length - Q.done);
const xBossGoal = () => { const Q = GS.x.boss, U = Q.D.ui; return (Q.air < 0 ? xl(U.come[GS.side === 'prot' ? 0 : 1]) : xBossWant(Q)) + L('　', ' · ') + xl(U.locked); };
const xBossOpen = B => GS.x.boss.on && !B.down && !GS.over;
/* 踩着蛋漿：走得慢一點。同時踩中幾攤也只算一次 */
const xSlow = u => u.goo > GS.t ? GS.x.boss.D.moves.egg_toss.slow : 1;
const xBossNear = Q => PL.alive && Math.abs(PL.y - Q.y) < 6 && (inPoly(PL.x, PL.z, Q.court) || hyp(PL.x - Q.mid[0], PL.z - Q.mid[1]) < XB.near);
const xInCourt = u => { const Q = GS.x.boss; return u.alive && u.side === 'prot' && Math.abs(u.y - Q.y) < 3 && (u.veh ? hyp(u.x - Q.mid[0], u.z - Q.mid[1]) < XB.car : inPoly(u.x, u.z, Q.court)); };
/* u 在不在離 (x, z) r 米的圓圈裡；開着車的，車身碰到就算 */
const xInRing = (u, x, z, r) => xInCourt(u) && hyp(u.x - x, u.z - z) <= r + (u.veh ? 1.6 : 0);

/* ---------- 開場 ---------- */
/* 布偶、地上的預告和其他擺設。開局時先造好、收起，着色器和貼圖跟其他東西一起預備；留到最後一區才造，畫面會頓一頓。
   F＝XM 的 fore：at 每人的位置、face 面向、court 場地的範圍、board 餐牌（只有禮賓府有） */
function xBossKit(id, F) {
  const D = xBossData(id), K = { id, D, F, m: D.list.map(b => { const m = xAdd(xPuppet[b.id]()); m.add(xBossTag(b.name)); return m; }), G: XSET[D.set].decals(D), board: F.board ? xBossBoard(F.board, D) : null };
  for (const m of xBossParts(K)) { m.visible = false; m.traverse(o => { if (o.material && o.material.map) G3.renderer.initTexture(o.material.map); }); } return K;
}
const xBossParts = K => [...K.m, K.G.g].concat(K.board ? [K.board.m] : []);
function xBossStart(X, K, now) {
  if (X.boss) return; const D = K.D, F = K.F, y = floorAt(F.at[0][0], F.at[0][1], 99); K.G.g.visible = true; if (K.board) { K.board.m.visible = true; sfx('cloth', F.board[0], F.board[1], 1); }
  const list = D.list.map((boss, i) => { const p = F.at[i]; return { boss, i, m: K.m[i], side: 'pol', alive: true, down: false, hp: boss.hp, x: p[0], y, z: p[1], hx: p[0], hz: p[1], gx: p[0], gz: p[1], goT: 2, ang: F.face, spd: 0, vx: 0, vz: 0, rad: 1, tall: 2.6, act: '', actT: 9, flash: 0, ko: 0, hs: 0, streak: 0, room: XB.flow, rage: false }; });
  X.boss = { K, D, set: XSET[D.set], list, y, court: F.court, mid: [F.at.reduce((a, p) => a + p[0], 0) / F.at.length, F.at.reduce((a, p) => a + p[1], 0) / F.at.length], air: -1, wait: 0, on: false, t: 0, n: 0, cast: null, fly: [], goo: [], pins: [], zap: 0, done: 0, G: K.G, board: K.board }; if (now) xBossCome(X.boss);
}
/* 出場：air＝已經跌了多少秒（-1＝未出場，XB.fall＝着地） */
function xBossCome(Q) { Q.air = 0; for (const B of Q.list) B.m.visible = true; toast(xl(Q.D.ui.enter), Q.list.map(B => xl(B.boss.name)).join(L('　', ' and '))); sfx('cue', PL.x, PL.z, 1, true); }
/* 每個 Boss 濺出來的顏色 */
const XTONE = { lee_char_siu: [0x8c2a18], daan_bing_keung: [0xf6b01a, 0xfbf7ea], bloodthirsty_winnie: [0xe8b542, 0xb8761a] };
function xBossLand(Q) { for (const B of Q.list) { sfx('splat', B.x, B.z, 1.6); fxDust(B.x, Q.y + 0.2, B.z, 0xb9b2a2, 10); XTONE[B.boss.id].forEach((c, i) => fxDust(B.x, Q.y + 0.5 + i * 0.1, B.z, c, i ? 6 : 10)); } }
/* 選一個離 B 不太遠的對手 */
function xBossPick(B, r) { const L = GS.units.filter(u => xInCourt(u) && u.inv <= 0 && !(u.trip > 0) && hyp(u.x - B.x, u.z - B.z) < r); return L.length ? L[(Math.random() * L.length) | 0] : null; }
/* 由 B 的胸口沿 (dx, dz) 望出去，最遠到哪裡就碰到實物：牆、講台、車輛（碰到的車記在 xReachV） */
let xReachV = null;
function xBossReach(x, y, z, dx, dz, max) { let d = rayHit(x, y, z, dx, 0, dz, max); xReachV = null; for (const v of GS.vehs) if (!v.dead) { const t = rayVeh(v, x, y, z, dx, 0, dz, d); if (t >= 0) { d = t; xReachV = v; } } return d; }
/* 最多 n 個不同的對手，各取他腳下的位置 */
function xBossSpots(n) { const S = GS.units.filter(u => xInCourt(u) && u.inv <= 0 && !(u.trip > 0)), P = []; while (S.length && P.length < n) { const u = S.splice((Math.random() * S.length) | 0, 1)[0]; P.push({ x: u.x, y: u.y, z: u.z, a: rnd(0, TAU) }); } return P; }

/* ---------- 出招 ----------
   XMV[招式]：snd＝預告的聲音；aim＝這一刻定下方向和落點，回傳 false＝沒有合適的對手，留空；step＝倒數完之後的每一步（k＝已經過了多少秒，first＝第一步），回傳 true＝打完；
   dodge＝AI 要往哪個方向避（[x, z]，不用避就 null；ex、ez＝他在 Boss 的哪一邊） */
function xCast(id) {
  const Q = GS.x.boss, M = Q.D.moves[id], B = Q.list.find(b => b.boss.by.includes(id)), V = XMV[id]; if (B.down || !GS.units.some(xInCourt)) return; const C = { id, M, B, t: 0, hit: new Set(), fired: 0 }; if (V.aim(C, B, Q) === false) return;
  B.act = id; B.actT = 0; Q.cast = C; sfx(V.snd, B.x, B.z, 1); if (M.say) xBossShout(B, M.say);
}
function xBossShout(B, say) { B.sayT = 2.2; logMsg(xl(B.boss.name) + L('：「' + say[0] + '」', ': “' + say[1] + '”'), GS.side === 'prot' ? 'bad' : '', 5000); }
/* 這一招打中了 u：每招每人最多受傷一次（hit：記着打中過誰） */
function xBossDmg(C, u, dmg, dx, dz, hit = C.hit) { if (hit.has(u)) return; hit.add(u); if (u.veh) { const v = u.veh; sfx('clank', v.x, v.z, 1); hurtVeh(v, dmg * XB.dent, C.B); return; } xHurt(u, dmg, C.B, { type: 'hit', wpn: C.id, fx: dx || 0, fz: dz || 0 }); }
/* 直線飛的東西（叉燒、釘）停在一部車上 */
function xBossDent(C, v, dmg) { if (v && !v.dead && v.drv && v.side === 'prot') xBossDmg(C, v.drv, dmg, 0, 0); }
function xCastTick(Q, dt) { const C = Q.cast, t0 = C.t; C.t += dt; const k = C.t - C.M.wind; if (k >= 0 && XMV[C.id].step(C, C.B, Q, k, t0 < C.M.wind)) Q.cast = null; }
/* 離開一條線（由 Boss 出發，方向 dx, dz，半闊 w）、離開一堆圓圈（半徑 r） */
const xAside = (ex, ez, dx, dz, w) => { const f = ex * dx + ez * dz, s = ex * dz - ez * dx; if (f < -0.5 || Math.abs(s) > w) return null; const k = s >= 0 ? 1 : -1; return [dz * k, -dx * k]; };
const xApart = (u, P, r) => { const p = P.find(q => hyp(u.x - q.x, u.z - q.z) < r); if (!p) return null; const dx = u.x - p.x, dz = u.z - p.z, l = hyp(dx, dz); return l < 0.1 ? [Math.cos(u.id), Math.sin(u.id)] : [dx / l, dz / l]; };

XMV.flying_char_siu = { snd: 'cue2',
  aim(C, B, Q) { const u = xBossPick(B, XB.see); if (!u) return false; const a = Math.atan2(u.z - B.z, u.x - B.x); B.ang = a; C.L = [-1, 0, 1].map(k => { const b = a + k * XB.lane.fan, dx = Math.cos(b), dz = Math.sin(b); return { a: b, dx, dz, len: xBossReach(B.x, Q.y + 1.1, B.z, dx, dz, XB.lane.speed * C.M.fly), v: xReachV, s: 0 }; }); },
  step(C, B, Q, k, first) { const J = XB.lane; if (first) { B.act = 'throw'; B.actT = 0; sfx('hurl', B.x, B.z, 1); }
    for (const l of C.L) { const s0 = l.s; if (s0 >= l.len) continue; l.s = Math.min(l.len, k * J.speed); for (const u of GS.units) { if (!xInCourt(u) || u.veh) continue; const ex = u.x - B.x, ez = u.z - B.z, f = ex * l.dx + ez * l.dz; if (f > s0 - 0.4 && f < l.s + 0.4 && Math.abs(ex * l.dz - ez * l.dx) < J.half) xBossDmg(C, u, C.M.dmg, l.dx, l.dz); } if (l.s >= l.len) { xBossDent(C, l.v, C.M.dmg); sfx('splat', B.x + l.dx * l.len, B.z + l.dz * l.len, 0.8); fxDust(B.x + l.dx * l.len, Q.y + 1.1, B.z + l.dz * l.len, 0x8c2a18, 6); } }
    return C.L.every(l => l.s >= l.len); },
  dodge(C, u, ex, ez) { for (const l of C.L) { const q = ex * l.dx + ez * l.dz < l.len + 1 && xAside(ex, ez, l.dx, l.dz, XB.lane.half + 0.45); if (q) return q; } return null; } };
XMV.egg_toss = { snd: 'cue2',
  aim(C, B) { const P = C.P = xBossSpots(C.M.n); if (!P.length) return false; B.ang = Math.atan2(P[0].z - B.z, P[0].x - B.x); },
  step(C, B, Q) { for (const p of C.P) { for (const u of GS.units) if (Math.abs(u.y - p.y) < 2 && xInRing(u, p.x, p.z, C.M.r)) xBossDmg(C, u, C.M.dmg, 0, 0); Q.goo.push({ x: p.x, y: p.y, z: p.z, a: p.a, end: GS.t + C.M.stay }); sfx('splat', p.x, p.z, 1); fxDust(p.x, p.y + 0.2, p.z, 0xf6b01a, 7); fxDust(p.x, p.y + 0.2, p.z, 0xfbf7ea, 5); } return true; },
  dodge: (C, u) => xApart(u, C.P, C.M.r + 0.4) };
XMV.volts_100000 = { snd: 'charge', aim() {},
  step(C, B, Q) { const M = C.M; for (const u of GS.units) { if (!xInCourt(u)) continue; const dx = u.x - B.x, dz = u.z - B.z, d = hyp(dx, dz) || 1, w = u.veh ? 1.6 : 0; if (d >= M.r0 - w && d <= M.r1 + w) xBossDmg(C, u, M.dmg, dx / d, dz / d); } Q.zap = 0.45; B.act = 'zap'; B.actT = 0; sfx('zap', B.x, B.z, 1.2); return true; },
  dodge(C, u, ex, ez) { const d = hyp(ex, ez) || 1; if (d < C.M.r0 - 0.2 || d > C.M.r1 + 0.3) return null; const k = d < 4.4 ? -1 : 1; return [ex / d * k, ez / d * k]; } };
XMV.nail_gun = { snd: 'nailUp',
  aim(C, B, Q) { const u = xBossPick(B, XB.nail.range); if (!u) return false; C.a = B.ang = Math.atan2(u.z - B.z, u.x - B.x); C.len = xBossReach(B.x, Q.y + 1.3, B.z, Math.cos(C.a), Math.sin(C.a), XB.nail.range); C.y = Q.y + 1.3; },
  step(C, B, Q, k) { const J = XB.nail, M = C.M; while (C.fired < M.n && k >= C.fired * J.gap) { const a = C.a + J.fan * (C.fired / (M.n - 1) * 2 - 1), dx = Math.cos(a), dz = Math.sin(a), sx = B.x - Math.sin(C.a) * 0.75, sz = B.z + Math.cos(C.a) * 0.75; C.fired++; B.act = 'nail'; B.actT = 0; Q.fly.push({ C, x: sx, y: C.y, z: sz, dx, dz, a, s: 0, len: xBossReach(sx, C.y, sz, dx, dz, J.range), v: xReachV }); sfx('nail', B.x, B.z, 1); fx(1, sx + dx * 1.1, C.y, sz + dz * 1.1, 0, 0, 0, 0.05, 0.35, 0.5, 0xffe2a0, 1); } return C.fired >= M.n && !Q.fly.length; },
  dodge: (C, u, ex, ez) => hyp(ex, ez) > C.len + 1 ? null : xAside(ex, ez, Math.cos(C.a), Math.sin(C.a), XB.nail.w + 0.6 + hyp(ex, ez) * XB.nail.fan) };
/* 飛出去的釘：碰到人或者實物就停，釘在那裡 */
function xNails(Q, dt) {
  for (let i = Q.fly.length - 1; i >= 0; i--) { const n = Q.fly[i], s0 = n.s; n.s = Math.min(n.len, n.s + XB.nail.speed * dt); let end = n.s >= n.len && n.len < XB.nail.range - 0.3;
    for (const u of GS.units) { if (!xInCourt(u) || u.veh || n.C.hit.has(u)) continue; const ex = u.x - n.x, ez = u.z - n.z, f = ex * n.dx + ez * n.dz; if (f > s0 - 0.3 && f < n.s + 0.3 && Math.abs(ex * n.dz - ez * n.dx) < 0.55 && n.y < u.y + hitTop(u) + 0.1) { xBossDmg(n.C, u, n.C.M.dmg, n.dx, n.dz); n.s = n.len; end = false; break; } }
    if (n.s < n.len) continue; Q.fly.splice(i, 1); if (!end) continue; if (n.v) { xBossDent(n.C, n.v, n.C.M.dmg); fxSpark(n.x + n.dx * n.len, n.y, n.z + n.dz * n.len, 0xffe3a6, 2); continue; } const x = n.x + n.dx * n.len, z = n.z + n.dz * n.len; Q.pins.push([x - n.dx * 0.08, n.y + rnd(-0.12, 0.12), z - n.dz * 0.08, n.a]); if (Q.pins.length > 36) Q.pins.shift(); fxSpark(x, n.y, z, 0xffe3a6, 2); if (Math.random() < 0.5) sfx('ric', x, z, 0.4); }
}

/* ---------- 每一步 ---------- */
function xBossTick(dt) {
  const Q = GS.x.boss, D = Q.D, all = Q.list.length; if (Q.air < 0) { if (GS.over) return; if (GS.units.some(xInCourt)) Q.wait += dt; if (!xBossNear(Q) && Q.wait < XB.wait[GS.side]) return; xBossCome(Q); }
  if (Q.air < XB.fall) { Q.air += dt; if (Q.air < XB.fall) return; Q.air = XB.fall; xBossLand(Q); }
  if (!Q.on) { if (!GS.over && Q.done < all && GS.units.some(xInCourt)) Q.on = true; }
  else if (Q.done < all && (Q.t += dt) >= (Q.next || D.first)) { const id = D.order[Q.n++ % D.order.length]; Q.next = (Q.next || D.first) + D.slot * (Q.list[0].rage ? D.rage.slot : 1); if (!Q.cast) xCast(id); }
  if (Q.cast) xCastTick(Q, dt); Q.set.step(Q, dt);
  for (const B of Q.list) { B.room = Math.min(XB.flow, B.room + XB.flow * dt); B.actT += dt; B.flash = Math.max(0, B.flash - dt); B.sayT = Math.max(0, (B.sayT || 0) - dt); B.spd = 0; if (B.down) { B.downT += dt; continue; }
    if (B.act && B.actT > (Q.cast && Q.cast.B === B ? 9 : 0.6)) B.act = '';
    /* 沒有出招的時候在原位四周踱步，臉向最近的對手 */
    if (Q.on && !(Q.cast && Q.cast.B === B) && !B.act) { if ((B.goT -= dt) <= 0) { const a = rnd(0, TAU), r = rnd(0, XB.roam), x = B.hx + Math.cos(a) * r, z = B.hz + Math.sin(a) * r; B.goT = rnd(2, 4); if (!bodyHits(x, z, Q.y, 1)) { B.gx = x; B.gz = z; } } const dx = B.gx - B.x, dz = B.gz - B.z, l = hyp(dx, dz); if (l > 0.1) { const s = Math.min(l, XB.walk * dt); B.x += dx / l * s; B.z += dz / l * s; B.spd = XB.walk; }
      let t = null, bd = 1e9; for (const u of GS.units) if (xInCourt(u)) { const d = hyp(u.x - B.x, u.z - B.z); if (d < bd) { bd = d; t = u; } } if (t) B.ang += clamp(angDiff(Math.atan2(t.z - B.z, t.x - B.x), B.ang), -2.4 * dt, 2.4 * dt); }
    /* 開車撞過來 */
    if (Q.on && B.y - Q.y < 0.6) for (const v of GS.vehs) if (!v.dead && v.drv && v.side === 'prot') xBossRam(Q, B, v);
    /* 布偶佔地方：雙方的人都不能穿過去 */
    for (const u of GS.units) { if (!u.alive || u.veh || Math.abs(u.y - B.y) > 2.4) continue; const dx = u.x - B.x, dz = u.z - B.z, d = hyp(dx, dz) || 0.01, r = B.rad + 0.32; if (d < r) { const x = B.x + dx / d * r, z = B.z + dz / d * r; if (!bodyHits(x, z, u.y, 0.3)) { u.x = x; u.z = z; } } } }
}
/* 一部 A 方的車碰到布偶：夠快就撞傷他，把他推開；推不動（後面是牆，或者會推出場地），車就停下來 */
function xBossRam(Q, B, v) {
  const C = CFG.VEH[v.kind], l = vehLocal(v, B.x, B.z), a = l[0], b = l[1], ox = C.len / 2 + B.rad * 0.8 - Math.abs(a), oz = C.wid / 2 + B.rad * 0.8 - Math.abs(b); if (ox <= 0 || oz <= 0 || Math.abs(v.y - B.y) > 2) return;
  const sp = Math.abs(v.spd), T = v.hitB || (v.hitB = {}); if (sp > 2.6 && !(GS.t - T[B.i] < 1)) { T[B.i] = GS.t; sfx('crash', B.x, B.z, 0.9); fxDust(B.x, Q.y + 1.2, B.z, XTONE[B.boss.id][0], 8); if (v.drv.isP) GS.shake = Math.max(GS.shake, 0.4); xBossHit(B, sp * C.mul * CFG.RAM_K * XB.ram, v.drv); v.spd *= 0.45; if (B.down) return; }
  const p = ox < oz ? vehWorld(v, a + Math.sign(a || 1) * ox, b) : vehWorld(v, a, b + Math.sign(b || 1) * oz), x = p[0], z = p[1]; if (inPoly(x, z, Q.court) && !bodyHits(x, z, Q.y, 0.9)) { B.x = B.gx = x; B.z = B.gz = z; return; }
  const k = Math.sign(a) === Math.sign(v.spd || a) ? -Math.sign(a) : 0; v.x += Math.cos(v.ang) * k * Math.min(ox, 0.3); v.z += Math.sin(v.ang) * k * Math.min(ox, 0.3); v.spd = 0;
}
/* A 方打中布偶：乘自己陣營的攻擊倍率一次，再乘布偶服的折扣 */
function xBossHit(B, dmg, u) {
  if (!xBossOpen(B) || xCalm()) return; let d = dmg * xFac(u).atk * XB.skin; if (!u.isP) { d = Math.min(d, B.room); B.room -= d; } B.hp = Math.max(0, B.hp - d); B.flash = 0.1; if (u.isP) hitPulse(false);
  const Q = GS.x.boss, D = Q.D, A = GS.side === 'prot', name = xl(B.boss.name), T = XTONE[B.boss.id]; if (D.rage && !B.rage && B.hp > 0 && B.hp < B.boss.hp * D.rage.hp) { B.rage = true; xBossShout(B, D.rage.say); sfx('cue2', B.x, B.z, 1.4); } if (B.hp > 0) return;
  B.down = true; B.alive = false; B.downT = 0; B.act = ''; Q.done++; if (Q.cast && Q.cast.B === B) Q.cast = null; Q.set.down(Q, B); if (Q.board) Q.board.draw(Q.list.map(q => q.down)); const all = Q.done >= Q.list.length;
  sfx('splat', B.x, B.z, 1.4); sfx('cue', PL.x, PL.z, 1, true); for (let k = 0; k < 14; k++) fx(0, B.x + rnd(-0.8, 0.8), Q.y + rnd(0.4, 2.2), B.z + rnd(-0.8, 0.8), rnd(-2, 2), rnd(0.5, 3), rnd(-2, 2), rnd(0.6, 1.1), 0.3, 1.1, T[k % T.length], 0.6, 5, 1); logMsg(xl(D.ui.subdued) + L('：', ': ') + name, A ? 'good' : 'bad', 8000);
  toast(xl(D.ui.subdued) + L('　', ': ') + name, !all ? xBossWant(Q) : GS.op ? xl(A ? D.hud.A : D.hud.B) : L('按 N 可以再練一次', 'Press N to go again'));
}
/* 勝負已定、離場、重開：招式、預告、血條、餐牌全部清走。布偶留在原地 */
function xBossClear() { const Q = GS.x.boss; setCls($('hud'), 'xb', false); setSt($('xbs'), 'display', 'none'); Q.cast = null; Q.on = false; Q.set.clear(Q); Q.G.g.visible = false; if (Q.board) Q.board.m.visible = false; for (const B of Q.list) { B.act = ''; B.sayT = 0; } for (const u of GS.units) u.goo = 0; }

/* 連人帶物搬走（訓練場） */
function xBossGone(X) { const Q = X.boss; xBossClear(); for (const m of xBossParts(Q.K)) xDrop(m); X.boss = null; }

/* 雙 Boss：飛出去的釘、地上的蛋漿、電環的餘光 */
XSET.duo = {
  step(Q, dt) { if (Q.fly.length) xNails(Q, dt); Q.zap = Math.max(0, Q.zap - dt);
    for (let i = Q.goo.length - 1; i >= 0; i--) { const p = Q.goo[i]; if (GS.t >= p.end) { Q.goo.splice(i, 1); continue; } for (const u of GS.units) if (xInCourt(u) && Math.abs(u.y - p.y) < 1.5 && hyp(u.x - p.x, u.z - p.z) < Q.D.moves.egg_toss.r) u.goo = GS.t + 0.05; } },
  down(Q, B) { if (B.i) { Q.fly.length = Q.goo.length = 0; } else Q.zap = 0; },
  clear(Q) { Q.zap = 0; Q.fly.length = Q.goo.length = 0; },
  decals: D => xBossDecals(D),
  /* 出招時雙手的角度 [左, 右]；k＝倒數到幾成 */
  pose(B, a, k, t, m) {
    let r0 = 0.12 * Math.sin(t * 2 + B.i), r1 = 0.12 * Math.sin(t * 2 + 1 + B.i);
    if (B.act === 'flying_char_siu') r0 = r1 = -2.4 * ease(clamp(a / 0.7, 0, 1)); else if (B.act === 'throw') r0 = r1 = lerp(2.6, 0, clamp(a / 0.5, 0, 1)); else if (B.act === 'egg_toss') { const q = clamp(a / 0.45, 0, 1); r0 = q < 1 ? -2.2 * ease(q) : lerp(2.4, 0, clamp((a - 0.45) / 0.4, 0, 1)); } else if (B.act === 'volts_100000') { r0 = r1 = 2.5 * ease(clamp(a / 0.4, 0, 1)); m.position.x += Math.sin(t * 70) * 0.012 * k; } else if (B.act === 'zap') r0 = r1 = lerp(2.7, 0, clamp(a / 0.6, 0, 1)); else if (B.act === 'nail_gun' || B.act === 'nail') r1 = Math.PI / 2 * ease(B.act === 'nail' ? 1 : clamp(a / 0.35, 0, 1)) + (B.act === 'nail' ? 0.16 * Math.max(0, 1 - a / 0.06) : 0);
    return [r0, r1]; }
};

/* ---------- A 方 AI 的閃避：看見預告，反應過來才走；不是每次都避得開 ---------- */
function xBossDodge(u, dt, seeT) {
  const Q = GS.x.boss, C = Q.cast; if (!C || C.t < 0.25 + hash2(u.id, Q.n) * 0.6 || hash2(u.id + 7, Q.n) < 0.22 || !xInCourt(u)) return false; const g = XMV[C.id].dodge(C, u, u.x - C.B.x, u.z - C.B.z);
  if (!g || !walkClear(u.x, u.z, u.y, u.x + g[0] * 1.5, u.z + g[1] * 1.5)) return false; aiGoTo(u, u.x + g[0] * 3, u.z + g[1] * 3, 1.25); aiSteer(u, dt, seeT); return true;
}

/* ==========================================================================
   外形
   ========================================================================== */
const xPhong = (o) => new THREE.MeshPhongMaterial(Object.assign({ vertexColors: true, flatShading: true }, o));
/* 逐個頂點上色；f(x, y, z) 回傳 [r, g, b]，也可以就地移動頂點（回傳第四至六項） */
function xPaint(geo, f) { const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const q = f(P.getX(i), P.getY(i), P.getZ(i)); C[i * 3] = q[0]; C[i * 3 + 1] = q[1]; C[i * 3 + 2] = q[2]; if (q.length > 3) P.setXYZ(i, q[3], q[4], q[5]); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); return g; }
const xMixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const xPuppet = {
  /* 李叉燒：一整條蜜汁叉燒，邊位燒燶；頭箍上一對黃色長耳，耳尖也燒燶了 */
  lee_char_siu() {
    const g = new THREE.Group(), red = lin(0x9e2f1a), hi = lin(0xc9552e), burnt = lin(0x24110c), fat = lin(0xe0a070), meat = lin(0xc98468), mat = xPhong({ shininess: 64, specular: 0x9a6a48 }), skin = (x, y, z, hx, hy, hz) => { const ny = y / hy, nz = z / hz, e = Math.max(Math.abs(ny) ** 5, Math.abs(nz) ** 7), n = hash2(Math.round(x * 9) + Math.round(y * 7) * 3.1, Math.round(z * 8)), band = Math.sin(y * 7.5 + z * 2.6 + n) > 0.86 ? 0.55 : 0, c = xMixC(xMixC(xMixC(red, hi, n * 0.75), fat, band), burnt, clamp(e * 0.95 + (n > 0.9 ? 0.4 : 0), 0, 1)), r = 1 - 0.2 * Math.abs(ny) ** 4, j = (n - 0.5) * 0.045; return [c[0], c[1], c[2], x * r * (1 - 0.12 * Math.abs(nz) ** 4) + j, y + j, z * r + j]; };
    const body = new THREE.Mesh(xPaint(new THREE.BoxGeometry(0.72, 2.0, 1.4, 3, 10, 8), (x, y, z) => skin(x, y, z, 0.36, 1.0, 0.7)), mat); body.position.y = 1.42; g.add(body);
    const arm = s => { const a = new THREE.Group(), m = new THREE.Mesh(xPaint(new THREE.BoxGeometry(0.26, 0.78, 0.26, 2, 4, 2), (x, y, z) => skin(x, y, z, 0.13, 0.39, 0.13)), mat); m.position.y = -0.34; a.add(m); a.position.set(0.02, 1.72, s * 0.78); a.rotation.x = -s * 0.3; g.add(a); return a; };
    const b = new Batch(), y1 = lin(0xf2c62f), y2 = lin(0xe0ae1c), tip = lin(0x1a1310), k = lin(0x120c0a);
    for (let i = 0; i < 3; i++) { const z = (i - 1) * 0.36; b.box(0.37, 0.62 - i * 0.03, z, 0.06, 0.4, 0.3, 0, lin(0x8c2616)); b.box(0.4, 0.62 - i * 0.03, z, 0.03, 0.33, 0.23, 0, meat); b.box(0.418, 0.66 - i * 0.03, z + 0.03, 0.01, 0.05, 0.16, 0, fat); }          // 下襬露出來的斜切面
    for (const s of [-1, 1]) { b.box(0, 2.2, s * 0.6, 0.78, 0.09, 0.05, 0, k); b.box(s * 0.37, 2.2, 0, 0.05, 0.09, 1.24, 0, k); b.box(0, 0.21, s * 0.34, 0.3, 0.42, 0.3, 0, lin(0x3a1c12)); b.box(0.4, 1.86, s * 0.25, 0.04, 0.15, 0.15, 0, k); b.box(0.425, 1.9, s * 0.25 + 0.03, 0.01, 0.04, 0.04, 0, lin(0xffffff));
      const E = [[0, 2.24, s * 0.4], [-0.05, 2.62, s * 0.5], [-0.12, 2.98, s * 0.68], [-0.16, 3.2, s * 0.88]]; b.beam(E[0], E[1], 0.24, 0.13, y1); b.beam(E[1], E[2], 0.21, 0.12, y2); b.beam(E[2], E[3], 0.15, 0.1, tip); } b.box(0.4, 1.56, 0, 0.04, 0.04, 0.34, 0, k);
    g.add(b.mesh(G3.mat.plain)); const gl = []; for (const s of [-1, 1]) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0x9fd0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); q.scale.setScalar(0.9); q.position.set(-0.16, 3.2, s * 0.88); g.add(q); gl.push(q); } g.userData = { own: true, arms: [arm(-1), arm(1)], glow: gl, mat }; return g; },
  /* 蛋餅強：一隻煎蛋，邊位煎得有點脆；胸前是凸起的蛋黃，右手拿着釘槍 */
  daan_bing_keung() {
    const g = new THREE.Group(), w = lin(0xf6f2e4), crisp = lin(0xb9793a), yk = lin(0xf7a516), yk2 = lin(0xffc84a), k = lin(0x15161a), S = new THREE.Shape(), n = 30, R = i => 1.0 + 0.11 * Math.sin(i * 1.7) + 0.07 * Math.sin(i * 2.9 + 1); for (let i = 0; i <= n; i++) { const a = i % n / n * TAU, r = R(i % n); if (i) S.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.06); else S.moveTo(Math.cos(a) * r, Math.sin(a) * r * 1.06); }
    const mat = xPhong({ shininess: 26, specular: 0x555048 }), eg = new THREE.ExtrudeGeometry(S, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.08, bevelSegments: 2, curveSegments: 1 }), body = new THREE.Mesh(xPaint(eg, (x, y, z) => { const r = hyp(x, y / 1.06), t = clamp((r - 0.93) / 0.2, 0, 1), c = xMixC(w, crisp, t * t * 0.95); return [c[0], c[1], c[2], x, y, z - 0.1 + Math.sin(x * 4 + y * 5) * 0.025]; }), mat); body.rotation.y = Math.PI / 2; body.position.y = 1.42; g.add(body);
    const yolk = new THREE.Mesh(xPaint(new THREE.SphereGeometry(0.44, 20, 14), (x, y, z) => { const t = clamp((y + z * 0.4 + 0.2) / 0.8, 0, 1), c = xMixC(yk, yk2, t * 0.6); return [c[0], c[1], c[2], x * 0.62, y, z]; }), xPhong({ shininess: 90, specular: 0xffffff, flatShading: false })); yolk.position.set(0.17, 1.28, 0); g.add(yolk);
    const b = new Batch(); for (const s of [-1, 1]) { b.box(0, 0.2, s * 0.3, 0.28, 0.42, 0.26, 0, w); b.box(0.06, 0.05, s * 0.3, 0.42, 0.12, 0.28, 0, crisp); b.box(0.2, 2.02, s * 0.2, 0.04, 0.13, 0.13, 0, k); b.box(0.225, 2.05, s * 0.2 + 0.03, 0.01, 0.04, 0.04, 0, lin(0xffffff)); b.box(0.2, 2.16, s * 0.21, 0.04, 0.035, 0.2, 0, k); } b.box(0.2, 1.84, 0, 0.04, 0.04, 0.2, 0, k); g.add(b.mesh(G3.mat.plain));
    const arm = s => { const a = new THREE.Group(), c = new Batch(); c.box(0, -0.28, 0, 0.22, 0.62, 0.22, 0, w); c.box(0, -0.6, 0, 0.24, 0.14, 0.24, 0, crisp);
      if (s > 0) { const o = lin(0xe8b21c), d = lin(0x222428), st = lin(0xaab0b4); c.box(0, -0.86, 0.02, 0.17, 0.56, 0.15, 0, o); c.box(0, -1.2, 0.02, 0.12, 0.16, 0.11, 0, d); c.box(0, -1.31, 0.02, 0.05, 0.08, 0.05, 0, st); c.box(-0.16, -0.74, 0.02, 0.2, 0.11, 0.1, 0, d); c.box(-0.2, -1.02, 0.02, 0.32, 0.09, 0.08, 0, st); c.box(0, -0.62, 0.02, 0.2, 0.1, 0.18, 0, d); } else { c.box(0.02, -0.72, 0, 0.34, 0.1, 0.3, 0, lin(0x9aa07c)); for (const q of [-0.08, 0.08]) c.box(0.02 + q, -0.63, q * 0.6, 0.13, 0.13, 0.12, 0, lin(0xe9c9a4)); }          // 右手釘槍（沿手臂向前伸），左手一盒雞蛋
      a.add(c.mesh(G3.mat.plain)); a.position.set(0.04, 1.7, s * 0.98); a.rotation.x = -s * 0.25; g.add(a); return a; };
    g.userData = { own: true, arms: [arm(-1), arm(1)], glow: null, mat }; return g; }
};
/* 頭上的名牌和對白氣泡：永遠面向鏡頭 */
function xSprite(tx, w, h, y) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); s.scale.set(w, h, 1); s.position.y = y; return s; }
function xBossTag(name) { const s = xSprite(xText(384, 84, 'rgba(12,15,19,.82)', [[xl(name), 0.5, 0.54, 0.62, '#fff4d8', 900]], (g, w, h) => { g.fillStyle = '#e0483a'; g.fillRect(0, h - 8, w, 8); }), 1.7, 0.37, 3.62); s.name = 'tag'; return s; }
function xBossSay(t) { return xSprite(canvasTex(768, 230, (g, w) => { g.fillStyle = '#fffdf4'; g.strokeStyle = '#16181c'; g.lineWidth = 9; g.beginPath(); g.moveTo(40, 12); g.lineTo(w - 40, 12); g.quadraticCurveTo(w - 10, 12, w - 10, 46); g.lineTo(w - 10, 136); g.quadraticCurveTo(w - 10, 168, w - 40, 168); g.lineTo(w * 0.56, 168); g.lineTo(w * 0.47, 220); g.lineTo(w * 0.46, 168); g.lineTo(40, 168); g.quadraticCurveTo(10, 168, 10, 136); g.lineTo(10, 46); g.quadraticCurveTo(10, 12, 40, 12); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#b3201a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 ' + (LANG === 'en' ? 62 : 92) + 'px ' + XFONT; g.fillText(t, w / 2, 94, w - 60); }), 4.4, 1.32, 4.5); }
/* 茶餐廳的手寫餐牌：制服一個就劃掉一味，兩個都制服了就「已售罄」 */
function xBossBoard(p, D) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 640; const g = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Group(), b = new Batch(), fr = lin(0x2f5f8f), F = '"HanziPen TC","Kaiti TC","BiauKai","DFKai-SB",' + XFONT;
  const draw = dn => { g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, 512, 640); g.textAlign = 'center'; g.textBaseline = 'middle'; const en = LANG === 'en', T = en ? ['TODAY\'S', 'SPECIAL'] : ['今日特餐', '']; g.fillStyle = '#c01f1a'; g.font = '900 ' + (en ? 78 : 98) + 'px ' + F; g.fillText(T[0], 256, en ? 78 : 110, 470); if (en) g.fillText(T[1], 256, 160, 470); g.fillStyle = '#c01f1a'; g.fillRect(56, en ? 214 : 186, 400, 6);
    const L0 = en ? [['CHAR SIU', 290], ['& EGG', 385], ['ON RICE', 480]] : [['叉燒', 270], ['煎蛋', 385], ['飯', 500]]; g.fillStyle = '#17181c'; g.font = '800 ' + (en ? 82 : 112) + 'px ' + F; for (const q of L0) g.fillText(q[0], 256, q[1], 470); g.fillStyle = '#2f5f8f'; g.font = '700 44px ' + F; g.fillText(en ? 'with drink' : '跟熱飲', 256, 592, 460); g.strokeStyle = '#c01f1a'; g.lineCap = 'round'; g.lineWidth = 15; for (const i of [0, 1]) if (dn[i]) { const y = L0[i][1]; g.beginPath(); g.moveTo(en ? 60 : 118, y + 8); g.lineTo(en ? 452 : 394, y - 8); g.stroke(); }
    if (dn[0] && dn[1]) { g.save(); g.translate(256, 372); g.rotate(-0.24); g.fillStyle = 'rgba(247,243,230,.9)'; g.fillRect(-222, -76, 444, 152); g.strokeStyle = '#c01f1a'; g.lineWidth = 12; g.strokeRect(-216, -70, 432, 140); g.fillStyle = '#c01f1a'; g.font = '900 ' + (en ? 92 : 118) + 'px ' + F; g.fillText(xl(D.ui.soldOut), 0, 4, 410); g.restore(); } tx.needsUpdate = true; };
  draw([false, false]); const q = xPlane(tx, 1.2, 1.5); q.position.set(0.075, 1.15, 0); q.rotation.y = Math.PI / 2; m.add(q); b.box(0, 1.15, 0, 0.08, 1.6, 1.3, 0, fr); for (const s of [-0.55, 0.55]) { b.box(0, 0.25, s, 0.07, 0.6, 0.07, 0, fr); b.beam([-0.05, 1.7, s], [-0.62, 0, s], 0.06, 0.06, fr); } m.add(b.mesh(G3.mat.plain)); m.position.set(p[0], floorAt(p[0], p[1], 99), p[1]); m.rotation.y = -p[2]; xAdd(m); return { m, draw };
}
/* 地上的預告。每種兩層：淡的一層畫出整個範圍，實的一層隨着倒數填滿 */
function xBossDecals(D) {
  const g = xAdd(new THREE.Group()), M = (tx, op) => new THREE.MeshBasicMaterial({ map: tx || null, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), mk = (geo, mt) => { const m = new THREE.Mesh(geo, mt); m.renderOrder = 5; m.visible = false; g.add(m); return m; }, strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), sq = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const wed = new THREE.BufferGeometry(); wed.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -0.1, 0, 0, 0.1, 1, 0, 1, 0, 0, -0.1, 1, 0, 1, 1, 0, -1]), 3)); wed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0.5, 0, 0.5, 1, 1, 0, 0.5, 1, 1, 1, 0]), 2));
  const lane = canvasTex(512, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(214,52,30,.42)'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd24a'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5); c.fillStyle = 'rgba(255,220,120,.85)'; for (let x = 18; x < w; x += 62) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x + 20, h / 2); c.lineTo(x, h - 14); c.lineTo(x + 10, h - 14); c.lineTo(x + 30, h / 2); c.lineTo(x + 10, 14); c.fill(); } });
  const egg = canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const P = r => { c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, s = Math.sin(a), k = s > 0 ? 1 : 1.16; c.lineTo(w / 2 + Math.cos(a) * r * (1 - 0.1 * (s < 0 ? -s : 0)), h / 2 + 8 + s * r * k); } c.closePath(); }; P(104); c.fillStyle = 'rgba(255,255,255,.26)'; c.fill(); c.lineWidth = 12; c.strokeStyle = '#ffffff'; c.stroke(); P(30); c.fillStyle = 'rgba(255,190,40,.9)'; c.fill(); }), eggIn = canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 3, 0, TAU); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); });
  const V = D.moves.volts_100000, px = 512 / (V.r1 + 0.2), ring = canvasTex(1024, 1024, (c, w, h) => { c.clearRect(0, 0, w, h); c.translate(w / 2, h / 2); c.beginPath(); c.arc(0, 0, V.r1 * px, 0, TAU); c.arc(0, 0, V.r0 * px, 0, TAU, true); c.fillStyle = 'rgba(70,130,255,.36)'; c.fill(); c.lineWidth = 9; c.strokeStyle = '#ffe14a'; for (const r of [V.r0, V.r1]) { c.beginPath(); c.arc(0, 0, r * px, 0, TAU); c.stroke(); } c.lineJoin = 'miter'; for (let i = 0; i < 12; i++) { c.save(); c.rotate(i / 12 * TAU); const r = (V.r0 + V.r1) / 2 * px; c.translate(r, 0); c.rotate(Math.PI / 2); c.fillStyle = '#ffe14a'; c.beginPath(); c.moveTo(12, -74); c.lineTo(-34, 14); c.lineTo(-4, 14); c.lineTo(-14, 74); c.lineTo(34, -16); c.lineTo(4, -16); c.closePath(); c.fill(); c.restore(); } });
  const nail = canvasTex(1024, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(224,60,30,.4)'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd24a'; c.fillRect(0, 0, w, 4); c.fillRect(0, h - 4, w, 4); c.fillStyle = '#fff3d0'; for (let x = 60; x < w; x += 74) { c.fillRect(x, h / 2 - 3, 42, 6); c.fillRect(x - 5, h / 2 - 10, 6, 20); } }), goo = canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const r = mulberry(11), B0 = (n, R, k, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, q = R * (1 + k * Math.sin(i * 2.3) + k * 0.6 * Math.sin(i * 3.7)); c.lineTo(w / 2 + Math.cos(a) * q, h / 2 + Math.sin(a) * q); } c.fill(); }; B0(40, 98, 0.12, 'rgba(255,252,240,.92)'); B0(26, 46, 0.1, '#f6a81a'); for (let i = 0; i < 12; i++) { const a = r() * TAU, q = 92 + r() * 30; c.beginPath(); c.arc(w / 2 + Math.cos(a) * q, h / 2 + Math.sin(a) * q, 3 + r() * 6, 0, TAU); c.fillStyle = i % 3 ? 'rgba(255,252,240,.9)' : '#f6a81a'; c.fill(); } });
  const two = (geo, tx, col) => { const a = mk(geo, M(tx, 0.95)), f = M(null, 0.4); f.color.setHex(col); return [a, mk(geo, f)]; }, N3 = [0, 1, 2];
  const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3), new THREE.MeshPhongMaterial({ color: 0xa8341c, shininess: 60, specular: 0x9a6a48, flatShading: true })), eggM = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 9).scale(1, 1.25, 1), new THREE.MeshLambertMaterial({ color: 0xf3dfc4 })), many = (m, n) => N3.concat(3, 4).slice(0, n).map(() => { const q = m.clone(); q.visible = false; g.add(q); return q; });
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.022, 0.022), new THREE.MeshLambertMaterial({ color: 0xc9ced2 }), 60); pins.frustumCulled = false; pins.count = 0; g.add(pins); const arcs = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })); arcs.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 10 * 6), 3)); arcs.frustumCulled = false; arcs.visible = false; g.add(arcs);
  const say = xBossSay(xl(D.moves.nail_gun.say)); say.visible = false; g.add(say);
  return { g, draw: xDuoDraw, lanes: N3.map(() => two(strip, lane, 0xff5a2a)), eggs: N3.map(() => [mk(sq, M(egg, 1)), mk(sq, M(eggIn, 0.55))]), ring: mk(sq, M(ring, 0.9)), size: (V.r1 + 0.2) * 2, nail: two(wed, nail, 0xff5a2a), goo: N3.map(() => mk(sq, M(goo, 0.95))), chunks: many(chunk, 3), shells: many(eggM, 3), pins, arcs, say };
}
const _bm4 = new THREE.Matrix4(), _bq4 = new THREE.Quaternion(), _bv3 = new THREE.Vector3(), _bs3 = new THREE.Vector3(1, 1, 1), _bup3 = new THREE.Vector3(0, 1, 0);
/* 逐格：布偶的動作（每一組出招的姿勢在 XSET 的 pose）、頭上的對白，然後是這一組自己的預告和飛行中的東西 */
function xBossDraw(Q) {
  const C = Q.cast, t = GS.t, k = C ? clamp(C.t / C.M.wind, 0, 1) : 0, air = Q.air < 0 ? 0 : clamp(Q.air / XB.fall, 0, 1);
  for (const B of Q.list) { const m = B.m, U = m.userData, A = U.arms, walk = B.spd > 0 ? Math.sin(t * 7) : 0; if (Q.air < 0) continue; m.position.set(B.x, B.y + (1 - air * air) * 16 + (B.down ? 0 : Math.abs(walk) * 0.06), B.z); m.rotation.set(0, -B.ang, 0, 'YXZ');
    if (B.down) { const q = ease(clamp(B.downT / 0.7, 0, 1)); m.rotation.z = q * 1.45; m.position.y += q * 0.32; A[0].rotation.z = A[1].rotation.z = q * 1.2; if (U.glow) for (const s of U.glow) s.material.opacity = 0; const tg = m.getObjectByName('tag'); if (tg) tg.visible = false; blobAdd(B.x, B.y, B.z, 2.6, 2.2, B.ang); continue; }
    m.rotation.z = Math.sin(t * 1.7 + B.i * 2) * 0.025 + walk * 0.05 * (B.i ? -1 : 1); m.scale.setScalar(1 + (B.flash > 0 ? 0.015 : 0)); U.mat.emissive.setHex(B.flash > 0 ? 0x5a1a10 : 0); const r = Q.set.pose(B, B.actT, k, t, m); A[0].rotation.z = r[0]; A[1].rotation.z = r[1];
    if (U.glow) for (const s of U.glow) s.material.opacity = C && C.id === 'volts_100000' ? 0.35 + 0.6 * k * (0.75 + 0.25 * Math.sin(t * 16)) : 0; blobAdd(B.x, Q.y, B.z, 2.1, 2.1, B.ang); }
  const E = Q.list.find(B => B.sayT > 0 && !B.down), G = Q.G; G.say.visible = !!E; if (E) { G.say.position.set(E.x, E.y + 4.5, E.z); G.say.material.opacity = Math.min(1, E.sayT * 3); } G.draw(Q, C, k); xBossHud(Q);
}
/* 雙 Boss 的預告和飛行中的東西。C＝正在出的一招，k＝倒數到幾成 */
function xDuoDraw(Q, C, k) {
  const G = Q.G, y = Q.y + 0.07, t = GS.t, id = C ? C.id : '', wind = C && C.t < C.M.wind;
  G.lanes.forEach((p, i) => { const l = id === 'flying_char_siu' && C.L[i]; for (const m of p) m.visible = !!l; if (!l) return; p.forEach((m, j) => { const n = j ? l.len * k : l.len; m.position.set(C.B.x, y + j * 0.01, C.B.z); m.rotation.y = -l.a; m.scale.set(Math.max(0.01, n), 1, XB.lane.half * 2); }); });
  G.eggs.forEach((p, i) => { const e = id === 'egg_toss' && C.P[i]; for (const m of p) m.visible = !!e; if (!e) return; const d = C.M.r * 2 * 256 / 208; p[0].position.set(e.x, e.y + 0.07, e.z); p[0].rotation.y = e.a; p[0].scale.set(d, 1, d); p[1].position.set(e.x, e.y + 0.08, e.z); p[1].scale.setScalar(Math.max(0.01, C.M.r * 2 * k)); });
  G.ring.visible = id === 'volts_100000'; if (G.ring.visible) { G.ring.position.set(C.B.x, y, C.B.z); G.ring.scale.set(G.size, 1, G.size); G.ring.rotation.y = t * 0.25; G.ring.material.opacity = 0.5 + 0.45 * k; }
  G.nail.forEach((m, j) => { m.visible = id === 'nail_gun'; if (!m.visible) return; const n = j ? C.len * k : C.len; m.position.set(C.B.x, y + j * 0.01, C.B.z); m.rotation.y = -C.a; m.scale.set(Math.max(0.01, n), 1, XB.nail.w + n * XB.nail.fan); });
  G.goo.forEach((m, i) => { const p = Q.goo[i]; m.visible = !!p; if (!p) return; const q = (p.end - t) / 2, s = 3.3 * Math.min(1, (1 - q) * 12 + 0.4); m.position.set(p.x, p.y + 0.06, p.z); m.rotation.y = p.a; m.scale.set(s, 1, s); m.material.opacity = Math.min(1, q * 4) * 0.95; });
  G.chunks.forEach((m, i) => { const l = id === 'flying_char_siu' && !wind && C.L[i]; m.visible = !!l && l.s < l.len; if (m.visible) { m.position.set(C.B.x + l.dx * l.s, Q.y + 1.1 + Math.sin(l.s * 0.15) * 0.3, C.B.z + l.dz * l.s); m.rotation.set(t * 9, t * 13 + i, 0); } });
  G.shells.forEach((m, i) => { const e = id === 'egg_toss' && C.P[i], q = clamp((C ? C.t - 0.45 : 0) / (C ? C.M.wind - 0.45 : 1), 0, 1); m.visible = !!e && q > 0; if (m.visible) { m.position.set(lerp(C.B.x, e.x, q), lerp(Q.y + 2.3, e.y + 0.1, q) + Math.sin(q * Math.PI) * 5, lerp(C.B.z, e.z, q)); m.rotation.set(t * 11 + i, 0, t * 7); } });
  let n = 0; const put = (x, py, z, a) => { if (n >= 60) return; _bq4.setFromAxisAngle(_bup3, -a); G.pins.setMatrixAt(n++, _bm4.compose(_bv3.set(x, py, z), _bq4, _bs3)); }; for (const p of Q.fly) put(p.x + p.dx * p.s, p.y, p.z + p.dz * p.s, p.a); for (const p of Q.pins) put(p[0], p[1], p[2], p[3]); G.pins.count = n; G.pins.instanceMatrix.needsUpdate = true;
  G.arcs.visible = Q.zap > 0; if (G.arcs.visible) { const P = G.arcs.geometry.attributes.position, V = Q.D.moves.volts_100000, B = Q.list[0]; let j = 0; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + rnd(-0.12, 0.12); let px = B.x + Math.cos(a) * V.r0, py = Q.y + 1.5, pz = B.z + Math.sin(a) * V.r0; for (let s = 1; s <= 10; s++) { const r = lerp(V.r0, V.r1, s / 10), b = a + rnd(-0.09, 0.09), nx = B.x + Math.cos(b) * r, ny = Q.y + 0.15 + (1 - s / 10) * 1.3 + rnd(0, 0.5), nz = B.z + Math.sin(b) * r; P.setXYZ(j++, px, py, pz); P.setXYZ(j++, nx, ny, nz); px = nx; py = ny; pz = nz; } } P.needsUpdate = true; G.arcs.material.opacity = Q.zap / 0.45; }
}
/* 兩條血條、這一招的名稱和倒數。警方也看得到，但不用避 */
function xBossHud(Q) {
  const el = $('xbs'), C = Q.cast; setCls($('hud'), 'xb', Q.on && !GS.over); if (!Q.on || GS.over || UI.screen || !PL.alive) { setSt(el, 'display', 'none'); return; } setSt(el, 'display', 'block');
  setHTML($('xbb'), Q.list.map(B => '<div class="' + (B.down ? 'dn' : '') + '"><b>' + xl(B.boss.name) + '</b><span>' + (B.down ? xl(Q.D.ui.subdued) : Math.ceil(B.hp) + '／' + B.boss.hp) + '</span><i><u style="width:' + (B.hp / B.boss.hp * 100).toFixed(0) + '%"></u></i></div>').join(''));
  const on = C && C.t < C.M.wind; setSt($('xbc'), 'visibility', on ? 'visible' : 'hidden'); if (on) setHTML($('xbc'), '<b>' + xl(C.M.name) + '</b>' + (GS.side === 'prot' ? '<span>' + xl(C.M.cue) + '</span>' : '<span>' + xl(C.B.boss.name) + '</span>') + '<em>' + (C.M.wind - C.t).toFixed(1) + '</em>');
}
