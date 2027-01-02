/* ==========================================================================
   4. 對戰規則：單位、分層傷害、武器、投射物、火與煙、建造物（含人工出生點）、車輛、佔領
   ========================================================================== */
/* 所有欄位一開始就列齊：之後用 Object.assign 只是改值，物件保持「快屬性」模式（中途才加欄位會被引擎轉成字典模式，每次讀寫都慢，寫小數還要配記憶體） */
const GS = { on: false, over: false, win: null, map: undefined, id: undefined, D: undefined, mode: undefined, side: undefined, t: 0, units: [], projs: [], zones: [], pops: [], barrs: [], vehs: [],
  ko: { pol: 0, prot: 0 }, cap: 0, capRate: 0, capHold: 0, overtime: false, tLeft: 0, stats: undefined, att: 0, def: 0, otT: 0, eggs: {}, shake: 0, hostile: false, tour: null, sb: null,
  uid: 0, F: undefined, FV: null, FW: null, vehWait: null, cpY: 0, train: undefined, route: undefined, routeD: undefined, slowT: 0, rallyJob: undefined, push: undefined, pushCd: undefined, mid: undefined, gasK: 1, fireK: 1, burnT: 0, auto: false, noRally: undefined, aiBarr: undefined, coneFx: [], op: null, sc: null, x: null, visit: null };          // 最後兩項是 20XX 的：x＝這一局的投射物、補給箱、Boss……，visit＝勝出之後「留在現場」
let PL = null, DIFF = CFG.DIFF.normal;
const VSIDE = { taxi: 'prot', minibus: 'prot', van: 'pol', armour: 'pol', cannon: 'pol' };
/* 載具只有駕駛座一個位。任何人都可以開任何一部車：v.own＝是哪一隊的車（停在哪個基地、壞了向哪一隊補車），v.side＝現在算哪一方的——有人開就跟司機，沒有人開就是原來那一隊的。
   撞人、撞路障、噴水、誰會攻擊它，都看 v.side。AI 只開自己那一隊的車，而且只有玩家的對方才會開（見 30_ai.js「駕駛」）；玩家那一隊的車留給玩家。 */
const other = s => s === 'pol' ? 'prot' : 'pol';
/* 蹲下：u.st＝想站着還是蹲着（0／1），u.stK 慢慢跟過去（0…1）；眼睛的高度、判定體積、速度、散佈都照 stK 內插（見 CFG.STANCE） */
const stv = (a, k) => a[0] + (a[1] - a[0]) * k;
const eyeY = u => u.y + stv(CFG.STANCE.eye, u.stK || 0), hitTop = u => { const h = stv(CFG.STANCE.top, u.stK || 0); return u.trip > 0 ? lerp(h, 0.55, tripK(u)) : h; };          // 路障、出生點、車沒有姿勢：當作站着的高度（AI 瞄準它們時用同一條算式）
/* 一個人的身上離 (x, z) 最近的一點 [x, z, 離腳多遠]：站着就是他的位置；滑倒了，身體由腳下向背後伸直 1.6 米。寫進共用的暫存陣列，用完即取值 */
const _bd = new Float64Array(3);
function bodyAt(e, x, z) { _bd[0] = e.x; _bd[1] = e.z; _bd[2] = 0; if (e.trip > 0) { const c = -Math.cos(e.ang), n = -Math.sin(e.ang), s = clamp((x - e.x) * c + (z - e.z) * n, 0, 1.6 * tripK(e)); _bd[0] += c * s; _bd[1] += n * s; _bd[2] = s; } return _bd; }
/* 打中哪裡：1＝軀幹、2＝頭（判定體積最上面 0.43 米）、3＝手腳（腰以下，或者離身體中線 0.27 米以外）。ry＝離腳多高，lat＝彈道離中線多遠 */
const zoneOf = (e, ry, lat) => ry > hitTop(e) - 0.43 ? 2 : ry < stv(CFG.STANCE.hip, e.stK || 0) || lat > 0.27 ? 3 : 1;
/* 沿 (fx, fz) 飛的東西到了 (x, y, z)，打中 e 了沒有：0＝沒有，其餘是打中哪裡。判定體積是一根圓柱；躺在地上就是貼着地面的一條，由腳那一端數起是腳、軀幹、頭 */
function hitUnit(e, x, y, z, fx, fz) { const ry = y - e.y, top = hitTop(e), p = bodyAt(e, x, z), dx = x - p[0], dz = z - p[1]; return ry < -0.05 || ry > top || dx * dx + dz * dz > 0.2 ? 0 : top < 0.9 ? (p[2] > 1.25 ? 2 : p[2] < 0.6 ? 3 : 1) : zoneOf(e, ry, Math.abs(dx * fz - dz * fx) / (hyp(fx, fz) || 1)); }
const isTrain = () => GS.mode === 'train';

function mkUnit(side, role, isP, noReg) {
  const u = { id: GS.uid = (GS.uid || 0) + 1, side, role, isP: !!isP, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, ang: 0, pitch: 0, hp: 0, alive: false, deadT: 9, respT: 0, inv: 0, gear: {}, stam: 100, w: {}, cur: ROLE[role].prim, slot: 0,
    walk: Math.random() * 6, spd: 0, atkT: 9, atkKind: '', busy: 0, veh: null, onG: true, ko: 0, downs: 0, streak: 0, hs: 0, gA: -1, gAT: -99, gB: -1, gBT: -99, score: 0, lastBy2: null, lastBy2T: -99,
    cones: 1, coneT: 0, med: 0, heal: 0, regN: 0, regT: 0, trip: 0, foot: 0, slX: 0, slZ: 0, bCd: 0, swing: null, swingN: 0, cata: null, rope: null, ai: null, lastHurt: -99, n: 0, name: '', look: null, wet: 0, sting: 0, gasAt: -9, slip: 0, spr: 0, draw: 0, wind: 0, aimK: 0, guardK: 0, guard: false, sprint: false, st: 0, stK: 0, spawnSel: 0, dummy: null, view: null, blue: null, stain: 0, supT: 0, goo: 0, boss: null, sunT: 0, sunOn: false, sunV: 0 };
  if (!noReg) GS.units.push(u); return u;
}
function kitUp(u) {
  const R = ROLE[u.role], g = u.gear = { helmet: 0, vest: 0, mask: 0, maskMax: 0, blocker: 0, blockMax: 0, blockKind: null };
  for (const k of R.gear) { const v = CFG.GEAR[k]; if (!v) continue; if (k === 'helmet') g.helmet = v; else if (k === 'vest') g.vest = v; else if (k === 'mask' || k === 'policeMask') g.mask = g.maskMax = v; else { g.blocker = g.blockMax = v; g.blockKind = k; } }
  u.w = {}; for (const wn of [R.prim, R.sec, R.mel, R.tool, R.nade]) if (wn) u.w[wn] = { mag: CFG.W[wn].mag || 0, res: CFG.W[wn].res || 0, cd: 0, rel: 0, ref: 0, relN: 0, relM: 0, relT: 0, tank: 1, dry: false };
  u.look = R.gang ? gangLook(u) : null; u.cur = R.prim; u.slot = 0; u.hp = maxHp(u); u.stam = CFG.STAM.max; u.cones = 1; u.coneT = 0; u.med = CFG.MED.n; u.heal = 0; u.regN = 0; u.regT = 0; u.busy = 0; u.swing = null; u.cata = null; u.rope = null; u.draw = 0; u.wind = 0; u.sting = 0; u.slip = 0; u.trip = 0; u.foot = 0; u.spr = 0; u.guard = false; u.sprint = false; u.blue = null; u.stain = 0;
}
const roleName = r => L(ROLE[r].zh, ROLE[r].sh || ROLE[r].en), roleShort = u => roleName(u.role);
/* e 算不算 side 那一方的人（打不到、不會互相攻擊）。訓練場的假人不算 */
const mate = (e, side) => e.side === side && !e.dummy;
function uname(u) { return u.boss ? xl(u.boss.name) : u.isP ? L('你', 'You') : u.dummy ? L('假人', 'Dummy') : u.name ? u.name : roleShort(u) + ' ' + u.n; }
/* (cx, cz) 四周站得下一個人的位置。平時只取導航格（AI 走得出去的地方）；lv＝只看這個高度的地面，不理導航——玩家在自己建的出生點出生，就站在出生點那一層（建在只有窄梯的行人天橋上也一樣，雖然 AI 走不上去） */
function freeSpot(cx, cz, rad, tries, lv, up) {
  const nv = WD.nav;
  for (let k = 0; k < (tries || 40); k++) { const x = cx + rnd(-rad, rad), z = cz + rnd(-rad, rad); if (!inWorld(x, z)) continue;
    const y = floorAt(x, z, lv === undefined ? lvTop(up) : lv + 0.6), n = (((z / NAVC) | 0) * nv.NW + ((x / NAVC) | 0)), c = cellOf(x, z); if ((lv === undefined ? !((nv.ok[n] && Math.abs(nv.h[n] - y) < 0.8) || (nv.ok[nv.N + n] && Math.abs(nv.h[nv.N + n] - y) < 0.8)) : Math.abs(y - lv) > 1.2) || (!WD.map.low && WD.kind[c] === 2 && y < WD.hi[c] - 1)) continue;            // 最後一項：這一格算橋面，但這一點其實在橋邊之外
    if (!bodyHits(x, z, y, BODY_R) && !GS.vehs.some(v => hyp(v.x - x, v.z - z) < 4) && !GS.barrs.some(b => b.blockU && barrDist(b, x, z) < b.r + 0.6)) return [x, y, z]; }
  return null;
}
/* 可用的出生點：基地＋己方的人工出生點（附近有敵人時暫時不能用） */
function spawnOptions(side) {
  const o = [{ k: 'base', ok: true, zh: '基地', en: 'Base' }]; let n = 0;
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'rally' && b.side === side) { n++; const hot = GS.units.some(e => e.alive && e.side !== side && !e.dummy && Math.abs(e.y - b.y) < 4 && hyp(e.x - b.x, e.z - b.z) < CFG.RALLY_NEAR); o.push({ k: 'rally', b, ok: !hot, zh: '出生點 ' + n, en: 'Rally ' + n }); }
  return o;
}
function spawnUnit(u) {
  if (u.isP && u.roleNext && u.roleNext !== u.role && !isTrain()) { const a = GS.units.find(q => q.side === u.side && !q.isP && q.role === u.roleNext && !q.roleNext); if (a) a.roleNext = u.role; }
  if (u.roleNext) { u.role = u.roleNext; u.roleNext = null; if (ROLE[u.role].side !== u.side) { u.side = ROLE[u.role].side; GS.side = u.isP ? u.side : GS.side; } }
  kitUp(u); let p = null; const opts = spawnOptions(u.side);
  if (u.dummy) p = [u.dummy.x, floorAt(u.dummy.x, u.dummy.z, 99), u.dummy.z];
  else { let sel = u.isP ? opts[u.spawnSel] : aiPickSpawn(u, opts); if (!sel || !sel.ok) sel = opts[0]; u.spawnSel = Math.max(0, opts.indexOf(sel));
    if (sel.k === 'rally') p = freeSpot(sel.b.x, sel.b.z, 3.2, 30, sel.b.y) || freeSpot(sel.b.x, sel.b.z, 3.2, 30);
    if (u.tmp) p = freeSpot(GS.D.hostile[0], GS.D.hostile[1], 8, 30);
    if (!p) { const sp = GS.D.spawn[u.side], fix = DLC.on ? xSpawnAt(u, sp) : GS.op && u.ai && GS.op.objs.length > 1 ? u.ai.oi % sp.length : -1;            // 行動模式：負責哪個據點，就在配給那個據點的位置出生
      for (let t = 0; t < 4 && !p; t++) { const s = sp[fix >= 0 && t < 3 ? fix : (Math.random() * sp.length) | 0]; p = freeSpot(s[0], s[1], s[2] || 9, 14, undefined, s[3]); } if (!p) p = [sp[0][0], floorAt(sp[0][0], sp[0][1], lvTop(sp[0][3])), sp[0][1]]; } }
  u.x = p[0]; u.y = p[1]; u.z = p[2]; u.vy = 0; u.st = 0; u.stK = 0; u.alive = true; u.deadT = 0; u.inv = u.dummy ? 0 : CFG.INVULN; u.veh = null; u.spd = 0; u.atkT = 9;
  const D = GS.D, tx = D.cp ? D.cp.x : D.spawn[other(u.side)][0][0], tz = D.cp ? D.cp.z : D.spawn[other(u.side)][0][1]; u.ang = u.dummy ? u.dummy.ang : (D.face !== undefined && !u.tmp) ? D.face : u.tmp ? Math.atan2(PL.z - u.z, PL.x - u.x) : Math.atan2(tz - u.z, tx - u.x); u.pitch = 0; if (u.dummy) u.guard = !!u.dummy.guard;
  if (u.ai) aiReset(u);
  if (u.isP) onPlayerSpawn();
}

/* side 那一方每個兵種各幾個人（編成見 squadOf）。人數調成 k 倍（64 或 128 人局、沙盒）：按比例分，每種起碼一個，總數不會因為逐種四捨五入而多了或少了 */
function squadN(id, k, side) {
  const S = squadOf(id, side), N = Object.assign({}, S); if (k === 1) return N; const R = Object.keys(N), sum = R.reduce((a, r) => a + S[r], 0); let left = Math.round(sum * k);
  for (const r of R) { N[r] = Math.max(1, Math.floor(S[r] * k)); left -= N[r]; }
  R.sort((a, b) => (S[b] * k - N[b]) - (S[a] * k - N[a])); for (let i = 0; left > 0; i++, left--) N[R[i % R.length]]++;
  for (; left < 0; left++) { const r = R.filter(q => N[q] > 1).sort((a, b) => N[b] - N[a])[0]; if (!r) break; N[r]--; }          // 「每種起碼一個」令總數多了：由人數最多的兵種減回去
  return N;
}

/* ---------- 開局 ---------- */
function clearMatch() { cabShow(null); for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) if (v.mesh) G3.scene.remove(v.mesh); for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.mesh) G3.scene.remove(b.mesh); for (let z$i = 0, z$a = GS.zones, z; (z = z$a[z$i]); z$i++) { if (z.mesh) G3.scene.remove(z.mesh); if (z.glow) G3.scene.remove(z.glow); }
  sceneClear(); if (DLC.ready) xClear(); for (const m of JETS) m.visible = false; for (const c of GS.coneFx) G3.scene.remove(c.m); GS.coneFx = [];
  if (GS.op && GS.op.scorch) for (const m of GS.op.scorch) G3.scene.remove(m); GS.op = null; GS.vehs = []; GS.barrs = []; GS.zones = []; GS.pops = []; GS.projs = []; GS.units = []; }
/* 地圖索引（data/index.js）裡的一項：名稱、日期、簡介、大小、縮圖、要讀哪些檔案 */
const mapInfo = id => MAP_LIST.find(q => q.id === id) || DLC.maps.find(q => q.id === id);
/* 地圖原定的天色：有自己一種的就用自己的，否則用行動模式開局那一種 */
const moodOf = id => MOOD[id] ? id : OPS[id].mood0;
/* 選了地圖才下載那一張的數據。mapFetch 在背後下載（同一張正在下載就等它，不會下載兩次），完成後呼叫 cb(成功與否)；
   mapNeed 是按了「開始」之後用的：未備妥就蓋上「載入地圖」，備妥才呼叫 cb；下載失敗就留在原來的畫面，在選單上說明。
   _got 記住下載過的檔案：20XX 自己有檔案的地圖，檔名（hk20xx_01）和裡面數據的名稱（x01）不同，單看 MAPS 分不出來 */
let _need = null; const _fetch = {}, _got = {};
/* 換圖或離開選圖畫面時，讓舊的下載繼續填充快取，取消它的開局指令。 */
function cancelMapNeed() {
  if (!_need) return;
  _need = null;
  mapWait(false);
}
const mapMiss = id => { const I = mapInfo(id); return I ? I.files.filter(f => !_got[f] && (f === 'harbour' ? !window.HARBOUR : !MAPS[f])) : []; };
function mapFetch(id, cb) {
  const miss = mapMiss(id); if (!miss.length) { if (cb) cb(true); return; } if (_fetch[id]) { if (cb) _fetch[id].push(cb); return; }
  const Q = _fetch[id] = cb ? [cb] : []; loadData(miss, ok => { if (ok) for (const f of miss) _got[f] = true; delete _fetch[id]; for (const f of Q) f(ok); });
}
function mapNeed(id, cb) {
  cancelMapNeed();
  UI.mapErr = '';
  if (!mapMiss(id).length) return cb();
  const request = { id };
  _need = request;
  mapWait(true);
  mapFetch(id, ok => {
    if (request !== _need) return;
    cancelMapNeed();
    if (ok) cb();
    else { UI.mapErr = id; uiShow(UI.screen); }
  });
}
function newMatch(mapId, side, role, opt) {
  const M = MAPS[mapId] || xMap(mapId); clearMatch(); GS.uid = 0;
  const sb = opt.sb || null, D = opt.op ? opDesign(M, opt) : Object.assign({}, M.design);
  if (!D.mode) {            // 沙盒。自由混戰：沒有據點，不計勝負，雙方由各自的基地出發；否則沿行動模式的路線，據點逐個開放（見 tourRoute）
    if (sb && sb.goal === 'free') D.mode = 'dm'; else { D.mode = 'cap'; D.attacker = OPS[mapId].att; D.cps = tourRoute(mapId); tourAim(D, D.cps[0]); } }
  const tour = D.mode === 'cap';
  buildWorld(M); applyMood(opt.op ? OPDEF.mood0 : sb && SKY[sb.sky] || moodOf(mapId)); DIFF = CFG.DIFF[opt.diff] || CFG.DIFF.normal; fxClear(); qualityHold(3);
  Object.assign(GS, { on: true, over: false, win: null, map: M, id: mapId, D, mode: D.mode, side, t: 0, burnT: 0, units: [], projs: [], zones: [], pops: [], barrs: [], vehs: [], ko: { pol: 0, prot: 0 }, cap: 0, capRate: 0, capHold: tour ? tourHold(mapId, 0, sb) : 0, overtime: false, sb, tour: tour ? { i: 0, pts: { pol: 0, prot: 0 }, gate: null, hop: 0, tip: false, veh: D.veh, pre: null, late: null } : null,
    tLeft: tour ? tourTime(mapId, sb) : 0, stats: { ko: 0, hs: 0, downs: 0, capT: 0, built: 0, cleared: 0, cones: 0, veh: 0, best: 0, dmg: 0 }, att: 0, def: 0, otT: 0, eggs: {}, shake: 0, hostile: false, fr: [], mend: [], mendT: 0 });
  const sz = sb ? sb.size : { pol: 1, prot: 1 }, cnt = {};
  if (D.mode === 'train') { for (const q of D.dummies) { const u = mkUnit(ROLE[q.role].side, q.role); u.dummy = q; } mkUnit(side, role); }
  else if (DLC.on) xSquads(opt.op ? GS.op.K.per / XR.per : sz.prot, opt.op ? GS.op.K.per / XR.per : sz.pol);
  else for (const sd of ['pol', 'prot']) { const N = squadN(mapId, D.mode === 'op' ? GS.op.K.per / 16 : sz[sd], sd);            // 行動模式：每隊 K.per 人（總人數的一半）；沙盒：人數由玩家定
    for (const r of ROLES_OF(sd, mapId)) for (let k = 0; k < N[r]; k++) mkUnit(sd, r); }
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { u.n = cnt[u.role] = (cnt[u.role] || 0) + 1; u.ai = u.dummy ? null : mkAi(); }
  PL = GS.units.find(u => !u.dummy && u.side === side && u.role === role) || GS.units.find(u => !u.dummy && u.side === side); PL.isP = true; PL.ai = null;
  assignNames(GS.units.filter(u => u !== PL));
  fieldSetup(); sceneStart();
  if (D.mode === 'op') { opSector(0, 'start'); opMood(true); return GS; }
  if (D.mode === 'train') trainSetup();
  deployAll(); if (tour) tourPre();
  return GS;
}
/* 佈陣：按目前的出生位置和佔領點建立流場，把車停到基地，重設全隊層面的 AI */
/* from：沙盒路線由這個據點換到下一個（場上的人和車都不動）。三個流場在上一個據點打的時候已經先建了（見 tourPre），行車流場留到之後幾步才建 */
function fieldSetup(from) {
  const D = GS.D, T = GS.tour, sp = s => D.spawn[s].map(q => ({ x: q[0], z: q[1], up: q[3] })), pre = from && T.pre && T.pre.i === T.i ? T.pre.jobs : null, flow = (k, goals) => { if (!pre) return buildFlow(goals); flowRun(pre[k], 0); return pre[k].D; };
  GS.F = { pol: flow(0, sp('pol')), prot: flow(1, sp('prot')), cp: D.cp ? flow(2, [{ x: D.cp.x, z: D.cp.z, up: D.cp.up }]) : null, hunt: null };
  GS.cpY = D.cp ? gridFloor(D.cp.x, D.cp.z, lvTop(D.cp.up)) : 0;
  if (!from) vehPlace(D.veh); else if (T.veh !== D.veh) { vehRebase(D.veh, from); T.veh = D.veh; } if (T) vehFollow(from); aiSetupMatch(!!from);
}
/* 清走場上的車，按清單在基地各停一部 */
function vehPlace(list) {
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) if (u.veh) leaveSeat(u);
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) if (v.mesh) G3.scene.remove(v.mesh);
  GS.vehs = []; for (const q of list) addVehicle(q[0], q[1], q[2], -q[3] * Math.PI / 180); GS.vehWait = { pol: 0, prot: 0 }; if (DLC.on) xCivs();
}
/* 基地搬了（沙盒路線換據點）：場上的車留在原地，只是各自的車位改到新基地——之後補的新車在那裡出現。
   新清單多出來的車在新車位出現；沒有人用、又遠離玩家和上一個據點（from）的車，直接調到新車位：留在舊基地的話，之後再沒有人用得着。 */
function vehRebase(list, from) {
  const used = new Set();
  for (const q of list) { const ang = -q[3] * Math.PI / 180, v = GS.vehs.find(o => o.kind === q[0] && !used.has(o)); if (!v) { used.add(addVehicle(q[0], q[1], q[2], ang)); continue; }
    used.add(v); v.home = [q[1], q[2], ang]; v.rideF = null;
    if (v.dead || v.drv || v.crew || hyp(v.x - PL.x, v.z - PL.z) < 90 || hyp(v.x - from.x, v.z - from.z) < 70) continue;
    vehPut(v, q[1], q[2], ang); }
}
function vehPut(v, x, z, ang) { v.x = x; v.z = z; v.y = floorAt(x, z, lvTop()); v.ang = ang; v.spd = 0; v.thr = 0; v.steer = 0; v.pit = 0; v.idle = 0; v.mesh.position.set(x, v.y, z); v.mesh.rotation.set(0, -ang, 0, 'YXZ'); }
const vehBrake = v => { v.steer = 0; v.thr = Math.abs(v.spd) > 0.6 ? -Math.sign(v.spd) : 0; };          // 放開方向盤，煞停
/* 每換一個據點、一個防區，基地都跟着換，卻不是每一處都另列了停車的位置：車位離己方出生位置太遠的車，在出生位置附近另找一個車位（CFG.TOUR.park），之後補的新車也在那裡出現。
   沒有人用、又遠離玩家和上一個據點（from）的車直接調過去，新車位就在玩家附近的除外；找不到位置就照舊。開局（沒有 from）全部直接調。沙盒路線和寫了 park 的行動用。 */
function vehFollow(from) {
  const D = GS.D, K = CFG.TOUR.park, occ = [], cells = {};
  for (const o of GS.vehs) if (!o.dead) occ.push([o.x, o.z, CFG.VEH[o.kind].len / 2]);
  for (const v of GS.vehs) { if (!D.spawn[v.own]) continue; const s = D.spawn[v.own][0]; if (hyp(v.home[0] - s[0], v.home[1] - s[1]) <= K.far) continue;
    let p = null; for (let k = 0; k < D.spawn[v.own].length && !p; k++) { const i = v.own + k; p = parkFit(v.kind, cells[i] || (cells[i] = parkCells(v.own, k)), occ); } if (!p) continue;          // 第一個出生點附近沒有位置，就試下一個
    const hl = CFG.VEH[v.kind].len / 2; v.home = p; v.rideF = null; occ.push([p[0], p[1], hl, p[2], CFG.VEH[v.kind].wid / 2], [p[0] + Math.cos(p[2]) * (hl + 5), p[1] + Math.sin(p[2]) * (hl + 5), 3]);          /* 車身（連朝向和半個車闊：車未必即時調過去），和車頭前面要留空的一段 */
    if (v.dead || v.drv || v.crew || (from && (hyp(v.x - PL.x, v.z - PL.z) < 90 || hyp(v.x - from.x, v.z - from.z) < 70 || hyp(p[0] - PL.x, p[1] - PL.z) < 50))) continue;
    vehPut(v, p[0], p[1], p[2]); }
}
/* 某一方第 k 個出生位置附近、車輛走得通的格 [排序用的距離, x, z, 高度]，由近到遠 */
function parkCells(side, k) {
  const D = GS.D, K = CFG.TOUR.park, nv = WD.nav, N = nv.N, NW = nv.NW, V = nv.veh, s0 = D.spawn[side][k], cp = D.cp, g = vehNode(s0[0], s0[1], gridFloor(s0[0], s0[1], lvTop(s0[3]))), out = []; if (g < 0) return out;
  const q = [g], seen = new Set(q), fx = cp.x - s0[0], fz = cp.z - s0[1], at = n => [(n % N % NW + 0.5) * NAVC, (((n % N) / NW | 0) + 0.5) * NAVC];
  for (let k = 0; k < q.length; k++) { const n = q[k], p = at(n), dx = p[0] - s0[0], dz = p[1] - s0[1], d = hyp(dx, dz); if (d <= K.r) out.push([d + (dx * fx + dz * fz > 0 ? K.front : 0), p[0], p[1], nv.h[n]]);
    const c = navNeighbors(n, _nb); for (let j = 0; j < c; j += 2) { const t = _nb[j]; if (!V[t] || seen.has(t)) continue; const tp = at(t); if (hyp(tp[0] - s0[0], tp[1] - s0[1]) <= K.r + K.round) { seen.add(t); q.push(t); } } }
  return out.sort((a, b) => a[0] - b[0]);
}
/* 在候選格當中找第一個放得下這種車的：在地面（不上天橋和平台），不在佔領點和出生位置上，和別的車（occ：[x, z, 半徑]，剛分配的車位另加朝向和半個車闊）隔開，
   沿某個方向整個車身（前後各多一米）都是車輛走得通的平地、頭頂沒有天橋，而且車頭前面至少有 K.out 米空位（否則開不出來）。
   八個朝向取車頭前面最空的一個（＝順着路），差不多的話朝佔領點那邊。回傳 [x, z, 朝向] 或 null */
function parkFit(kind, cells, occ) {
  const D = GS.D, K = CFG.TOUR.park, C = CFG.VEH[kind], nv = WD.nav, N = nv.N, NW = nv.NW, V = nv.veh, cp = D.cp, hl = C.len / 2 + 1, hw = C.wid / 2 + 0.4, sps = D.spawn.prot.concat(D.spawn.pol);
  const clear = (x, z, y) => { if (!inWorld(x, z)) return false; const m = ((z / NAVC) | 0) * NW + ((x / NAVC) | 0);
    for (const o of occ) { if (o.length < 5) continue; const dx = x - o[0], dz = z - o[1], c = Math.cos(o[3]), s = Math.sin(o[3]); if (Math.abs(dx * c + dz * s) < o[2] + 0.6 && Math.abs(dz * c - dx * s) < o[4] + 0.6) return false; }            // 剛分配出去的車位
    return ((V[m] && Math.abs(nv.h[m] - y) < 1.2) || (V[N + m] && Math.abs(nv.h[N + m] - y) < 1.2)) && floorAt(x, z, lvTop()) - y < 1.2 && !vehBlocked(null, x, z, y, true) && poleNear(x, z, y, 1.3) < 0; };
  for (const c of cells) { const x = c[1], z = c[2], y = c[3]; if (Math.abs(floorAt(x, z, 0.5) - y) > 0.6 || hyp(x - cp.x, z - cp.z) < cp.r + C.len || sps.some(s => hyp(x - s[0], z - s[1]) < K.gap) || occ.some(o => hyp(x - o[0], z - o[1]) < o[2] + C.len / 2 + 3)) continue;
    let ba = 0, best = -1;
    for (let a = 0; a < 4; a++) { const th = a * Math.PI / 4, ax = Math.cos(th), az = Math.sin(th); let fit = true;
      for (let d = -hl; d <= hl && fit; d++) for (let w = -1; w <= 1; w++) if (!clear(x + ax * d - az * hw * w, z + az * d + ax * hw * w, y)) { fit = false; break; }
      if (!fit) continue;
      for (let sg = -1; sg <= 1; sg += 2) { let run = 0; for (let d = hl; d <= hl + 14 && clear(x + ax * d * sg, z + az * d * sg, y) && clear(x + ax * d * sg - az * hw, z + az * d * sg + ax * hw, y) && clear(x + ax * d * sg + az * hw, z + az * d * sg - ax * hw, y); d++) run++;
        if (run < K.out) continue; if ((ax * (cp.x - x) + az * (cp.z - z)) * sg > 0) run += 3; if (run > best) { best = run; ba = sg > 0 ? th : th + Math.PI; } } }
    if (best >= 0) return [x, z, ba]; }
  return null;
}
/* 全體部署：所有人在己方的出生位置出現 */
function deployAll() { for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) spawnUnit(u); return GS; }

/* ---------- 傷害 ----------
   攻擊先看盾牌擋不擋得住，擋不住就看打中哪裡（o.zone，見 zoneOf；沒有寫的當作軀幹）：
     頭　　×1.5，扣頭盔 → 生命；　軀幹　照計，扣防彈衣 → 生命；　手腳　×0.5，直接扣生命。
   催淚煙只有防毒面具擋得住；胡椒噴霧只有舉起的盾牌和雨傘擋得住；火和撞擊直接扣生命；胡椒球（W.noGear）盾牌擋得住，頭盔和防彈衣擋不了 */
function hurt(u, dmg, src, o) {
  if (DLC.on) return xHurt(u, dmg, src, o);
  if (!u.alive || u.inv > 0 || GS.over || dmg <= 0 || (u.isP && GS.sb && GS.sb.god)) return 0;
  if (u.veh && o.type !== 'crash') return 0;
  if (u.rope) return 0;
  const g = u.gear; let d = dmg, blocked = false;
  if (src && !src.isP && u.isP) d *= DIFF.dmg;
  if (o.type === 'gas') { if (g.mask > 0) { const a = Math.min(g.mask, d); g.mask -= a; d -= a; } }
  else if (o.type === 'pepper') { if (sprayGuard(u, o.fx, o.fz)) return 0; }          // 擋住了：盾和傘不損耗；擋不住：直接扣生命
  else if (o.type === 'fire' || o.type === 'crash') { /* 直接扣生命 */ }
  else {
    const frontal = o.fx === undefined || (Math.cos(u.ang) * -o.fx + Math.sin(u.ang) * -o.fz) > (u.guard ? -0.25 : 0.2);          // 舉盾時擋得更闊
    const shielded = o.type !== 'ram' && g.blocker > 0 && !bothHands(u.cur) && frontal && u.busy <= 0 && u.heal <= 0 && (o.zone !== 2 || u.guard);                          // 舉盾時正面連頭也擋得住
    const z = shielded ? 1 : o.zone || 1; o.head = z === 2; o.limb = z === 3; if (z > 1) d *= z === 2 ? CFG.HEAD_MUL : CFG.LIMB_MUL;
    if (u.side === 'pol' && !ROLE[u.role].gang && src && src.side === 'prot') {            // 圍毆懲罰
      const t = GS.t; if ((u.gA >= 0 && u.gA !== src.id && t - u.gAT < 10) || (u.gB >= 0 && u.gB !== src.id && t - u.gBT < 10)) d *= CFG.GANG_MUL;
      if (u.gA === src.id) u.gAT = t; else if (u.gB === src.id) u.gBT = t; else if (u.gAT <= u.gBT) { u.gA = src.id; u.gAT = t; } else { u.gB = src.id; u.gBT = t; }
    }
    o.dealt = d;
    if (shielded) { const q = (CFG.W[o.wpn] || {}).chop || 1, a = Math.min(g.blocker, d * q); g.blocker -= a; d -= a / q; blocked = true; if (g.blocker <= 0 && u.isP) logMsg(L(nm(GNAME, g.blockKind) + '已損毀！', nm(GNAME, g.blockKind) + ' destroyed!'), 'bad'); }
    const worn = !(CFG.W[o.wpn] || {}).noGear;
    if (worn && z === 1 && d > 0 && g.vest > 0) { const a = Math.min(g.vest, d); g.vest -= a; d -= a; }
    if (worn && z === 2 && d > 0 && g.helmet > 0) { const a = Math.min(g.helmet, d); g.helmet -= a; d -= a; }
  }
  u.hp -= d; u.lastHurt = GS.t; if (src) { if (u.lastBy && u.lastBy !== src) { u.lastBy2 = u.lastBy; u.lastBy2T = GS.t; } u.lastBy = src; }
  o.stopped = blocked && d <= 0; if (u.isP) onPlayerHurt(dmg, d, src, o, blocked);
  const soft = o.type === 'gas' || o.type === 'fire' || o.type === 'jet' || o.type === 'pepper';            // 持續的傷害：不逐下響、不逐下出命中標記
  if (src && src.isP && !mate(u, src.side)) { GS.stats.dmg += dmg; if (!soft) onPlayerHit(u, o, blocked && d <= 0); }
  if (soft) { /* 無聲 */ } else if (blocked && d <= 0) { sfx('block', u.x, u.z); fxSpark(u.x + Math.cos(u.ang) * 0.4, u.y + 1.2, u.z + Math.sin(u.ang) * 0.4, 0xdfe9ee, 3); } else sfx((CFG.W[o.wpn] || {}).hit || 'hit', u.x, u.z, 0.7);
  if (u.hp <= 0) knock(u, src, o);
  return dmg;
}
/* 手上那一件要雙手拿（槍、弓、彈弓、煙花筒）：盾牌和雨傘這時不在手上，擋不到 */
const bothHands = wn => { const c = WCLASS[wn]; return c === 'gun' || c === 'bow' || c === 'sling'; };
/* 面向着噴霧（fx, fz＝噴過來的方向）舉起了盾牌或雨傘？ */
const sprayGuard = (u, fx, fz) => u.guard && u.gear.blocker > 0 && !bothHands(u.cur) && u.busy <= 0 && u.heal <= 0 && Math.cos(u.ang) * -fx + Math.sin(u.ang) * -fz > -0.25;
function knock(u, src, o) {
  u.alive = false; u.deadT = 0; u.downs++; u.streak = 0; u.hp = 0; u.busy = 0; u.heal = 0; u.regN = 0; u.trip = 0; u.swing = null; u.guard = false; u.draw = 0; u.wind = 0; u.rope = null;
  u.respT = isTrain() ? (u.isP ? 3600 : u.tmp ? 6 : 3) : (u.side === GS.side ? DIFF.aResp : DIFF.eResp);
  if (u.veh) leaveSeat(u); if (u.cata) { u.cata.crew = null; u.cata = null; }
  const credit = src && src !== u && !mate(u, src.side) ? src : null;
  if (!o.self && !u.dummy) GS.ko[other(u.side)]++;
  if (credit) { credit.ko++; credit.streak++; if (o.head) credit.hs++; }
  if (GS.op) opKnock(u, credit, !!o.head);
  feedAdd(credit, u, o.wpn); sfx('ko', u.x, u.z); if (o.type === 'hit' || o.type === 'mg' || o.type === 'ram') stainAdd(u.x - Math.cos(u.ang) * 0.9, u.z - Math.sin(u.ang) * 0.9, u.y + 0.4, DLC.on ? 1.5 : 1.1);
  const n = Math.round(5 * FX.rate); for (let k = 0; k < n; k++) fx(0, u.x, u.y + 1, u.z, rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.6, 0.2, 0.9, 0xcfcfcf, 0.35, 0, 1.5);
  if (credit && credit.isP) onPlayerKO(u, o);
  if (u.isP) onPlayerDown(src, o);
}
/* 重新部署：放棄目前位置，回出生畫面重選兵種與出生點。剛被敵人打中的話，擊倒仍然算對方的（不能靠這個逃避） */
function redeploy(u) {
  if (!u.alive || GS.over) return; if (u.veh) exitVeh(u); if (u.cata) { u.cata.crew = null; u.cata = null; } u.inv = 0;
  const by = GS.t - u.lastHurt < 5 && u.lastBy && u.lastBy.alive && u.lastBy.side !== u.side ? u.lastBy : null;
  if (by) knock(u, by, { type: 'hit', wpn: '' }); else { knock(u, null, { type: 'crash', self: true, wpn: 'self' }); u.downs--; }
}

/* ---------- 武器 ---------- */
/* 裝填：缺幾發就裝幾發（霰彈槍逐發推入，胡椒球發射器把胡椒球倒進彈斗；節奏見 relK）。裝到一半開火會跳到收尾那一步（拉唧筒、蓋好彈斗），已經裝進去的照樣能用。 */
const relK = W => W.rl || CFG.RELOAD;
function startReload(ws, W) { const n = W.mag - ws.mag; if (n <= 0 || ws.rel > 0) return false; const K = relK(W); ws.relN = n; ws.relM = ws.mag; ws.relT = K.in + n * K.shell + K.out; ws.rel = ws.relT; return true; }
function stopReload(ws, W) { const K = relK(W); if (ws.rel <= 0 || ws.relT - ws.rel >= K.in + ws.relN * K.shell) return false; const dn = ws.mag - ws.relM; ws.relN = dn; ws.relT = K.in + dn * K.shell + K.out; ws.rel = K.out; return true; }
function aimDir(u) { const cp = Math.cos(u.pitch); return [Math.cos(u.ang) * cp, Math.sin(u.pitch), Math.sin(u.ang) * cp]; }
/* ---------- 急救包 ----------
   u.med＝還有幾個；u.heal＝已經包紮了幾秒（0＝沒有在包紮）。包紮完成才扣急救包，中途停手不會消耗。
   u.regN＝之後還會回復幾次，u.regT＝離下一次幾秒：照常走動、打鬥，倒下就沒有了 */
const medLeft = u => u.regN > 0 ? u.regN * CFG.MED.heal[1] : 0;
function medStart(u) {                 // 回傳 null＝開始包紮；否則是不能用的原因：'none' 用完了、'full' 沒有受傷、'busy' 現在騰不出手
  if (!u.alive || u.heal > 0 || u.veh || u.cata || u.rope || u.busy > 0 || u.trip > 0) return 'busy';
  if (u.med <= 0) return 'none'; if (u.hp >= maxHp(u)) return 'full';
  u.heal = 1e-4; u.guard = false; u.sprint = false; u.draw = 0; u.wind = 0; sfx('medOpen', u.x, u.z, u.isP ? 0.9 : 0.5); return null;
}
function medStop(u) { if (u.heal > 0 && u.isP) CAM.swT = 0.22; u.heal = 0; }          // 玩家：急救包放下、武器重新舉起要一點時間
function medTick(u, dt) {
  if (u.veh || u.cata || u.rope || u.busy > 0) { u.heal = 0; return; }              // 上車、操作投石機、施工：雙手要做別的事，包紮中止
  const T = CFG.MED.t, h0 = u.heal; u.heal += dt; if (h0 < T * 0.5 && u.heal >= T * 0.5) sfx('medWrap', u.x, u.z, u.isP ? 0.8 : 0.4);
  if (u.heal >= T) { const M = CFG.MED, q = M.heal, s = M.every * M.times; u.heal = 0; u.med--; u.hp = Math.min(maxHp(u), u.hp + q[0]); u.regN = M.times; u.regT = M.every; sfx('medDone', u.x, u.z, u.isP ? 0.9 : 0.45);
    if (u.isP) { CAM.swT = 0.22; logMsg(L('生命回復了 ' + q[0] + '，之後 ' + s + ' 秒會慢慢再回復 ' + q[1] * M.times, 'Health +' + q[0] + ', and another ' + q[1] * M.times + ' over the next ' + s + ' s'), 'good'); } }
}
/* dir＝向哪個方向打出去。可以擲、也可以近身用的（W.cut），不給方向就是近身那一下 */
function fireW(u, wn, dir, pow) {
  const W = CFG.W[wn], ws = u.w[wn]; if (!ws || ws.cd > 0 || u.busy > 0 || u.heal > 0 || u.trip > 0 || !u.alive || ws.rel > 0) return false;
  if (u.veh || W.spray) return false; if (W.load) return xFire(u, wn, dir); if (W.fuse) return xToss(u, wn, dir);
  const cost = CFG.STAM.cost[wn] || 0; if (u.stam < cost || (W.mag && ws.mag <= 0)) return false; u.stam -= cost;
  const M = W.melee ? W : dir ? null : W.cut; if (M) { ws.cd = M.rate; u.atkT = 0; u.atkKind = 'melee'; u.cur = wn; u.swingN++; u.swing = { wn, t: 0.15 }; sfx(M.snd || 'swing', u.x, u.z, 0.5); return true; }
  if (W.mag) { ws.mag--; if (W.reload && ws.mag === 0) startReload(ws, W); }
  ws.cd = W.rate; u.atkT = 0; u.atkKind = W.arc ? (wn === 'teargas' ? 'shoot' : 'throw') : 'shoot'; u.cur = wn; const pw = pow === undefined ? 1 : clamp(pow, 0.3, 1), spd = W.speed * (wn === 'bow' ? 0.5 + 0.5 * pw : W.arc && wn !== 'teargas' ? 0.6 + 0.4 * pw : 1);
  let dx = dir[0], dy = dir[1], dz = dir[2]; const sp = u.isP ? lerp(W.hip || W.spread || 0.02, W.spread || 0.02, CAM.ads) * (u.spd > 6 ? 1.6 : 1) * (u.sting > 0 ? 1.8 : 1) * stv(CFG.STANCE.spread, u.stK) : 0;
  if (sp) { dx += rnd(-sp, sp); dy += rnd(-sp, sp); dz += rnd(-sp, sp); const l = hyp3(dx, dy, dz); dx /= l; dy /= l; dz /= l; }
  const y0 = eyeY(u) - 0.08, f = rayHit(u.x, y0, u.z, dx, dy, dz, 0.5) < 0.5 || solidAt(u.x + dx * 0.5, y0 + dy * 0.5, u.z + dz * 0.5) ? 0.2 : 0.5, ex = u.x + dx * f, ey = y0 + dy * f, ez = u.z + dz * f;          // 貼着牆：由身邊起飛，不會一開始就到了牆的另一面
  GS.projs.push({ k: wn, x: ex, y: ey, z: ez, vx: dx * spd, vy: dy * spd, vz: dz * spd, g: W.grav, own: u, side: u.side, life: 7, spin: rnd(0, 6), tr: 0, dm: wn === 'bow' ? 0.25 + 0.75 * pw : 1 });
  sfx(wn === 'rubber' ? 'shot' : wn === 'bow' ? 'bow' : wn === 'slingshot' ? 'sling' : wn === 'teargas' ? 'pop' : wn === 'pepperball' ? 'pball' : wn === 'firework' ? 'fwLaunch' : 'throw', u.x, u.z);
  if (wn === 'pepperball') fx(0, ex + dx * 0.55, ey, ez + dz * 0.55, dx * 1.5, 0.2, dz * 1.5, 0.22, 0.06, 0.34, 0xe9eaec, 0.3, 0, 2);          // 槍口一小團噴出來的氣
  if (wn === 'rubber' || wn === 'teargas') { fx(1, ex + dx * 0.5, ey, ez + dz * 0.5, 0, 0, 0, 0.07, 0.5, 0.9, 0xffe2a0, 1); fx(0, ex + dx * 0.6, ey, ez + dz * 0.6, dx, 0.5, dz, 0.5, 0.2, 0.8, 0xd8d8d8, 0.3, 0, 2); }
  if (wn === 'firework') for (let k = 0; k < 6; k++) fx(1, ex + dx * 0.6, ey, ez + dz * 0.6, dx * 4 + rnd(-2, 2), dy * 4 + rnd(-1, 2), dz * 4 + rnd(-2, 2), rnd(0.15, 0.35), 0.16, 0.03, 0xffe9a8, 1, 6, 1);
  return true;
}
/* ---------- 胡椒噴霧 ----------
   按住就一直噴（玩家：playerTick；AI：aiSpray），每一步都要叫一次。噴嘴前面的扇形之內、中間沒有東西隔着的對方，每 W.rate 秒左右結算一次傷害（ws.ref 是由上一次結算起計的秒數）；擋不擋得住在 hurt() 裡判斷。
   ws.tank：罐裡剩下多少（0 至 1）；噴光了（dry）要先補回三成才可以再噴 */
/* 噴出來的霧：一半是飛得直的細水珠，一半是散開的霧。k＝大小（圖鑑裡只看罐的時候縮小），cone＝半角 */
function sprayMist(x, y, z, dir, k, cone, dt) {
  const c = G3.camera.position, near = Math.abs(x - c.x) + Math.abs(z - c.z) < 55 ? 1 : 0.35;          // 離鏡頭遠的少噴一些：看不出分別
  for (let n = 260 * dt * FX.rate * near + Math.random(); n >= 1; n--) { const v = rnd(11, 14.5) * k, j = v * cone * 0.55, vx = dir[0] * v + rnd(-j, j), vy = dir[1] * v + rnd(-j, j) * 0.7, vz = dir[2] * v + rnd(-j, j);
    if (Math.random() < 0.5) fx(0, x, y, z, vx * 1.15, vy * 1.15, vz * 1.15, rnd(0.25, 0.45), 0.03 * k, 0.075 * k, 0xf4c184, 0.8, 2.5 * k, 1.6); else fx(0, x, y, z, vx, vy, vz, rnd(0.4, 0.72), 0.06 * k, rnd(0.7, 1.05) * k, 0xefae66, 0.3, 1.2 * k, 2); }
}
function sprayW(u, wn, dir, dt) {
  const W = CFG.W[wn], ws = u.w[wn]; if (!ws || ws.dry || !u.alive || u.busy > 0 || u.heal > 0 || u.veh) return false;
  const first = !(u.spr > 0); ws.tank = Math.max(0, ws.tank - dt / W.tank); if (ws.tank <= 0) ws.dry = true; u.spr = 0.12; u.cur = wn;
  const c = Math.cos(u.ang), s = Math.sin(u.ang), ex = u.x, ey = eyeY(u) - 0.08, ez = u.z, fp = u.isP && !CAM.third, nx = ex + (fp ? dir[0] : c) * 0.66 - s * (fp ? 0.16 : 0.1), ny = ey + (fp ? dir[1] * 0.66 - 0.03 : -0.06), nz = ez + (fp ? dir[2] : s) * 0.66 + c * (fp ? 0.16 : 0.1);          // (nx, ny, nz)：噴嘴
  sprayMist(nx, ny, nz, dir, 1, W.cone, dt); if (first) sfx('spray', nx, nz, u.isP ? 1 : 0.8);          // 開噴的一下；之後一直噴着的聲音見 audioRun
  ws.ref += dt; if (ws.ref < W.rate) return true; const T = ws.ref; ws.ref = 0;
  const tp = dir[1] / (hyp(dir[0], dir[2]) || 1e-3); let hit = false, blk = false;
  for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (!e.alive || e === u || e.veh || e.rope || mate(e, u.side)) continue;
    const p = bodyAt(e, ex, ez), dx = p[0] - ex, dz = p[1] - ez, d = hyp(dx, dz) || 0.01; if (d > W.range || Math.abs(e.y - u.y) > 3) continue;
    const py = clamp(ey + tp * d, e.y + 0.25, e.y + Math.max(0.3, hitTop(e) - 0.1)), l = hyp3(dx, py - ey, dz);                                     // 對方身上最接近噴霧中線的一點
    if (d > 0.5 && (dx * dir[0] + (py - ey) * dir[1] + dz * dir[2]) / l < Math.cos(W.cone + 0.3 / d)) continue; if (!losClear(ex, ey, ez, e.x, py, e.z)) continue;
    if (e.inv <= 0 && sprayGuard(e, dx / d, dz / d)) { blk = true; fx(0, e.x - dx / d * 0.45, e.y + 1.2, e.z - dz / d * 0.45, rnd(-1.6, 1.6), rnd(0.4, 1.6), rnd(-1.6, 1.6), 0.4, 0.2, 0.8, 0xf6d6a4, 0.28, 0, 2); if (e.ai) aiSprayed(e, u); continue; }
    if (hurt(e, W.dps * T, u, { type: 'pepper', fx: dx / d, fz: dz / d, wpn: wn }) > 0) { hit = true; if (e.alive) { e.sting = W.sting; if (e.ai) aiSprayed(e, u); } } }
  if (u.isP && (hit || blk)) hitPulse(!hit);
  return true;
}
/* 打中一個人：扣到生命（h0＝中招之前有多少）就見血；給盾牌、頭盔或者防彈衣擋住了，只有一陣塵 */
function wound(e, h0, x, y, z, n, dx, dz) { if (e.hp < h0) fxBlood(x, y, z, n, dx, dz); else fxDust(x, y, z, 0xe6e2d8, n); }
/* 施工、拆除時一下一下地敲：這一步是不是剛好敲中（和 drawHeld 裡揮錘的節奏一致） */
const hamHit = dt => Math.cos(GS.t * 7) * Math.cos((GS.t - dt) * 7) < 0;
function meleeHit(u, wn) {
  const W = CFG.W[wn].cut || CFG.W[wn], ca = Math.cos(u.ang), sa = Math.sin(u.ang); let best = null, bs = 1e9;
  for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (mate(e, u.side) || e === u || !e.alive || e.veh) continue; const p = bodyAt(e, u.x, u.z), dx = p[0] - u.x, dz = p[1] - u.z, d = hyp(dx, dz); if (d > W.range + 0.4 || Math.abs(e.y - u.y) > 1.7) continue;
    const dot = d < 0.3 ? 1 : (dx * ca + dz * sa) / d; if (dot < 0.55 || (d > 0.7 && !rayClear(u.x, u.y + 1.3, u.z, p[0], e.y + 0.9, p[1]))) continue; const s = d * (1.6 - dot); if (s < bs) { bs = s; best = e; } }
  if (best) { let zone = 1; if (best.trip > 0) { /* 躺在地上：不分頭和身 */ } else if (u.isP) { const dy = eyeY(u) + Math.tan(u.pitch) * hyp(best.x - u.x, best.z - u.z) - best.y; zone = dy > hitTop(best) + 0.1 ? 1 : zoneOf(best, dy, 0); } else if (Math.random() < 0.1) zone = 2;          // 玩家：準星指着哪裡就打哪裡
    const o = { type: 'hit', zone, fx: ca, fz: sa, wpn: wn }, bk = W.back && Math.cos(best.ang) * ca + Math.sin(best.ang) * sa > 0.35 ? W.back : 1, h0 = best.hp; if (hurt(best, W.dmg * bk, u, o) > 0 && W.limp && !o.stopped) { best.slip = Math.max(best.slip, W.limp); if (best.isP) onSlow(); } { const p = bodyAt(best, u.x, u.z); wound(best, h0, p[0] - ca * 0.3, best.y + hitTop(best) * 0.7, p[1] - sa * 0.3, 3, ca, sa); } return; }
  if (DLC.on && xChop(u, W, ca, sa)) return;
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead || (v.side === u.side && !isTrain())) continue; const l = vehLocal(v, u.x + ca * W.range * 0.6, u.z + sa * W.range * 0.6), C = CFG.VEH[v.kind]; if (Math.abs(l[0]) < C.len / 2 + 0.5 && Math.abs(l[1]) < C.wid / 2 + 0.5) { if (DLC.on) xHitVeh(v, W, u); else hurtVeh(v, W.vdmg, u); fxSpark(u.x + ca * 1.2, u.y + 1.1, u.z + sa * 1.2); sfx('clank', u.x, u.z); return; } }
  for (let i = GS.barrs.length - 1; i >= 0; i--) { const b = GS.barrs[i]; if (b.type === 'rally' && b.side !== u.side && Math.abs(b.y - u.y) < 2 && barrDist(b, u.x + ca * W.range * 0.6, u.z + sa * W.range * 0.6) < b.r + 0.5) { wreckRally(b, u.side, u.isP); return; } }
  if (WD.deco && u.side === 'prot') { const d = decoSwing(u, W); if (d) decoDown(d, u); }
}

/* ---------- 投射物 ---------- */
/* 飛行物到了 (x, y, z)：碰到哪一件擋飛行物的建造物、哪一部車（沒有就是 null）。updProjs 和玩家的落點預覽（lobFly）共用 */
function projBarr(x, y, z) { for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) { if (!b.blockP || y < b.y - 0.1 || y > b.y + b.h) continue; const ex = x - b.x, ez = z - b.z, er = b.r + (b.hl || 0); if (ex * ex + ez * ez > er * er) continue; if (barrDist(b, x, z) < b.r) return b; } return null; }
function projVeh(x, y, z) { for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead) continue; const C = CFG.VEH[v.kind]; if (y < v.y + 0.2 || y > v.y + C.hgt) continue; const ex = x - v.x, ez = z - v.z, er = (C.len + C.wid) * 0.5; if (ex * ex + ez * ez > er * er) continue; const l = vehLocal(v, x, z); if (Math.abs(l[0]) < C.len / 2 && Math.abs(l[1]) < C.wid / 2) return v; } return null; }
function updProjs(dt) {
  const P = GS.projs;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.life -= dt; let dead = p.life <= 0;
    const sp = hyp3(p.vx, p.vy, p.vz), steps = Math.max(1, Math.ceil(sp * dt / 0.5)), h = dt / steps;
    for (let s = 0; s < steps && !dead; s++) {
      p.vy -= p.g * h; const nx = p.x + p.vx * h, ny = p.y + p.vy * h, nz = p.z + p.vz * h;
      if (!inWorld(nx, nz) || solidAt((p.x + nx) / 2, (p.y + ny) / 2, (p.z + nz) / 2) || solidAt(nx, ny, nz)) { impact(p, p.x, p.y, p.z, null, null); dead = true; break; }            // 中途也查一點：窄牆只有 0.3 米厚
      const hitB = projBarr(nx, ny, nz); if (hitB) { impact(p, p.x, p.y, p.z, null, null, hitB); dead = true; break; }
      const hitV = projVeh(nx, ny, nz); if (hitV && hitV.drv !== p.own) { impact(p, p.x, p.y, p.z, null, hitV.side !== p.side || isTrain() ? hitV : null); dead = true; break; }          // 自己一方的車一樣會擋住，只是不受傷
      let hitU = null, zone = 0; for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (mate(e, p.side) || e === p.own || !e.alive || e.veh) continue; zone = hitUnit(e, nx, ny, nz, p.vx, p.vz); if (!zone) continue; hitU = e; break; }
      if (hitU) { impact(p, nx, ny, nz, hitU, null, null, zone); dead = true; break; }
      if (WD.deco && p.side === 'prot') { const d = decoAt(nx, ny, nz); if (d) decoDown(d, p.own); }          // 旗和橫額是布：打得下來，擋不住飛行物
      p.x = nx; p.y = ny; p.z = nz;
    }
    if (dead) { P[i] = P[P.length - 1]; P.pop(); continue; }
    p.tr += dt; p.spin += dt * 9;
    if (p.k === 'teargas' && p.tr > 0.04) { p.tr = 0; fx(0, p.x, p.y, p.z, 0, 0.3, 0, 0.9, 0.25, 1.1, 0xdcdccc, 0.4, 0, 1); }
    else if (p.k === 'molotov' && p.tr > 0.04) { p.tr = 0; fx(1, p.x, p.y, p.z, 0, 0.5, 0, 0.22, 0.34, 0.08, 0xffa040, 0.9); }
    else if (p.k === 'firework' && p.tr > 0.02) { p.tr = 0; fx(1, p.x, p.y, p.z, rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1), rnd(0.25, 0.45), 0.2, 0.03, 0xffe9a8, 1, 5, 1); fx(0, p.x, p.y, p.z, 0, 0.2, 0, 0.6, 0.15, 0.6, 0xc8c4bc, 0.25); }      // 一路噴火星
    else if (p.k === 'cracker' && p.tr > 0.05) { p.tr = 0; fx(0, p.x, p.y, p.z, 0, 0.2, 0, 0.7, 0.2, 0.7, 0xb8b4ac, 0.3); fx(1, p.x, p.y, p.z, rnd(-1.2, 1.2), rnd(-0.5, 1.5), rnd(-1.2, 1.2), rnd(0.15, 0.3), 0.14, 0.03, 0xffd27a, 1, 6, 1); }      // 引線：一路冒煙、掉火星
  }
}
function impact(p, x, y, z, unit, veh, barr, zone) {
  const W = CFG.W[p.k], l = hyp(p.vx, p.vz) || 1, fxn = p.vx / l, fzn = p.vz / l, pw = p.dm || 1, dmg = W.dmg * pw;
  if (W.zone) { if (barr) wreckRally(barr, p.side, p.own && p.own.isP); addZone(W.zone, x, y, z, p.own, W); if (unit) { const h0 = unit.hp; hurt(unit, dmg, p.own, { type: 'hit', zone, fx: fxn, fz: fzn, wpn: p.k }); if (W.zone === 'gas') wound(unit, h0, x, y, z, 3, fxn, fzn); } if (veh && W.vdmg) hurtVeh(veh, W.vdmg, p.own);
    if (W.zone !== 'gas') for (let i = GS.barrs.length - 1; i >= 0; i--) { const b = GS.barrs[i]; if (b.type === 'rally' && hyp(b.x - x, b.z - z) < W.zr + 0.6 && Math.abs(b.y - y) < 3) wreckRally(b, p.side, p.own && p.own.isP); } return; }
  if (W.aoe) { blast(x, y, z, W, p.own, p.k); return; }
  if (W.puff) { pepperBurst(p, x, y, z, unit, zone, fxn, fzn); if (unit || veh) return; }
  else if (unit) { const h0 = unit.hp; hurt(unit, dmg, p.own, { type: 'hit', zone, fx: fxn, fz: fzn, wpn: p.k }); wound(unit, h0, x, y, z, 3, fxn, fzn); return; }
  else if (veh) { hurtVeh(veh, W.vdmg * pw, p.own); fxSpark(x, y, z); sfx('clank', x, z, 0.7); return; }
  if (barr) { if (barr.type === 'rally') wreckRally(barr, p.side, p.own && p.own.isP); else if (barr.type !== 'wreck' && p.side !== barr.side) barr.hp -= dmg * 0.25 * Math.min(1, W.chop || 1); if (!W.puff) fxDust(x, y, z, 0xb9a48a, 3); return; }
  if (!W.puff) { fxDust(x, y, z, p.k === 'brick' ? 0xb0705a : 0xc9c4b6, p.k === 'brick' ? 5 : 2); sfx(p.k === 'brick' ? 'thud' : p.k === 'cutter' ? 'clank' : 'imp', x, z, p.k === 'brick' ? 0.5 : p.k === 'cutter' ? 0.25 : 0.7); }
  for (const pr of WD.props) if (pr.t === 'statue' && !pr.gone && p.side === 'pol' && hyp(x - pr.x, z - pr.z) < 1.6) { pr.hp -= dmg; if (pr.hp <= 0) doEgg(pr); }
}
/* 胡椒球：和子彈一樣，直接打中人才有用（盾牌和雨傘擋得住，頭盔和防彈衣擋不了，見 hurt）；沒有給擋住的，W.sting 秒內走不快、瞄不準。打中甚麼都碎開一團粉 */
function pepperBurst(p, x, y, z, unit, zone, fxn, fzn) {
  const W = CFG.W[p.k];
  if (unit) { const o = { type: 'hit', zone, fx: fxn, fz: fzn, wpn: p.k }; if (hurt(unit, W.dmg, p.own, o) > 0 && !o.stopped && unit.alive) { unit.sting = Math.max(unit.sting, W.sting); if (unit.isP) onPlayerSting(p.own); } } else sfx('burst', x, z, 0.5);
  for (let k = 0, n = Math.max(2, Math.round(5 * FX.rate)); k < n; k++) fx(0, x, y, z, rnd(-1, 1) - fxn * 0.7, rnd(0.1, 1.2), rnd(-1, 1) - fzn * 0.7, rnd(0.35, 0.7), 0.1, rnd(0.5, 0.95), k & 1 ? 0xf1c9a0 : 0xebe6da, 0.4, 0.6, 2.2);
}
function blast(x, y, z, W, own, wpn) {
  const r = W.aoe, dmg = W.dmg;
  if (wpn === 'firework') { fxFirework(x, y + 0.6, z); sfx('firework', x, z); } else { GS.pops.push({ x, y, z, r, t: 0, n: 0 }); sfx('crackers', x, z); }
  for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (!e.alive || mate(e, own.side)) continue; const d = hyp(e.x - x, e.z - z), h0 = e.hp; if (d > r || Math.abs(e.y - y) > 3) continue; hurt(e, dmg * (1 - 0.6 * d / r), own, { type: 'hit', fx: (e.x - x) / (d || 1), fz: (e.z - z) / (d || 1), wpn }); if (e.hp < h0) fxBlood(e.x, e.y + 1.2, e.z, 3, (e.x - x) / (d || 1), (e.z - z) / (d || 1)); }
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) if (!v.dead && v.side !== own.side && hyp(v.x - x, v.z - z) < r + 2) hurtVeh(v, W.vdmg, own);
  for (let i = GS.barrs.length - 1; i >= 0; i--) { const b = GS.barrs[i]; if (b.type === 'rally' && hyp(b.x - x, b.z - z) < r + 1 && Math.abs(b.y - y) < 3) wreckRally(b, own.side, own.isP); }
  if (WD.deco) decoBlast(x, y, z, r, own);
}
/* 爆竹落地後的畫面：一整串連環爆開，一秒多一點，越到後面越密，最後一下最響（聲音是 crackers 那個配方，節奏相同）。
   傷害在落地一刻已經算好（見 blast），這裡只管每一下在哪裡爆。 */
const CRACK = { n: 22, t: 1.2, end: 1.3 };
function updPops(dt) {
  for (let i = GS.pops.length - 1; i >= 0; i--) { const p = GS.pops[i]; p.t += dt;
    while (p.n < CRACK.n && p.t >= CRACK.t * Math.pow(p.n / CRACK.n, 0.9)) { p.n++; const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * p.r * 0.8; let px = p.x + Math.cos(a) * d, pz = p.z + Math.sin(a) * d;
      if (!inWorld(px, pz) || blockedAt(px, pz, p.y)) { px = p.x; pz = p.z; } const py = Math.max(p.y - 1.5, floorAt(px, pz, p.y + 1));
      fxCracker(px, py, pz, false); if (PL) GS.shake = Math.max(GS.shake, clamp(1 - hyp(px - PL.x, pz - PL.z) / 30, 0, 1) * 0.14); }
    if (p.t >= CRACK.end) { fxCracker(p.x, p.y, p.z, true); if (PL) GS.shake = Math.max(GS.shake, clamp(1 - hyp(p.x - PL.x, p.z - PL.z) / 40, 0, 1) * 0.5); GS.pops[i] = GS.pops[GS.pops.length - 1]; GS.pops.pop(); } }
}

/* ---------- 地上的範圍：火和催淚煙是持續傷害，兩者互相抵銷；瓜肉不傷人，只是令對方走不快。西瓜遇火就燒掉（火不受影響），和催淚煙互不影響 ---------- */
function addZone(type, x, y, z, own, W) {
  const gy = floorAt(x, z, y + 0.8); if (type === 'melon') return melonLand(x, gy, z, own, W);
  for (let i = GS.zones.length - 1; i >= 0; i--) { const o = GS.zones[i]; if (o.type !== type && o.type !== 'melon' && !(o.off > GS.t) && hyp(o.x - x, o.z - z) < Math.max(o.r, W.zr) && Math.abs(o.y - gy) < 2.5) {
      const n = Math.round(12 * FX.rate); for (let k = 0; k < n; k++) fx(0, o.x + rnd(-2, 2), o.y + 0.5, o.z + rnd(-2, 2), rnd(-1, 1), rnd(1.5, 3.5), rnd(-1, 1), rnd(0.8, 1.5), 1, 3, 0xf2f2f2, 0.5, 0, 0.8);
      if (o.keep) o.off = GS.t + 9; else rmZone(i); sfx('hiss', x, z); if (own && own.isP) logMsg(L('火與催淚煙相遇，一同消散', 'Fire and tear gas met, and both are gone'), 'good'); return null; } }
  if (type === 'gas') for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'fire' && hyp(b.x - x, b.z - z) < W.zr) b.hp = 0;           // 催淚煙撲熄燃燒的雜物
  const zn = { type, x, y: gy, z, r: W.zr, t: 0, dur: W.dur, dot: W.dot, vdot: W.vdot, own, tick: 0, em: 0, em2: 0, mesh: null, keep: false, env: 0, glow: null };
  if (W.burst) { let n = 0; for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) if (u.alive && Math.abs(u.y - gy) < 2.2 && hyp(u.x - x, u.z - z) < W.zr && hurt(u, W.burst, own, { type, wpn: type === 'fire' ? 'molotov' : 'teargas' }) > 0 && own && !mate(u, own.side)) n++; if (n && own.isP) hitPulse(false); }          // 落地一刻：範圍內的人即時受傷
  if (type === 'fire') { const m = new THREE.Mesh(G3.discGeo, G3.mat.scorch); m.scale.setScalar(W.zr * 0.92); m.rotation.x = -Math.PI / 2; m.position.set(x, gy + 0.12, z); G3.scene.add(m); zn.mesh = m;
    const gl = new THREE.Mesh(G3.discGeo, G3.mat.fireGlow); gl.rotation.x = -Math.PI / 2; gl.position.set(x, gy + 0.2, z); gl.scale.setScalar(W.zr * 2.4); gl.renderOrder = 4; G3.scene.add(gl); zn.glow = gl; sfx('glass', x, z); fxFireball(x, gy, z, W.zr); }
  else { const m = new THREE.Mesh(G3.discGeo, G3.mat.haze); m.scale.setScalar(W.zr * 1.25); m.rotation.x = -Math.PI / 2; m.position.set(x, gy + 0.16, z); m.renderOrder = 3; G3.scene.add(m); zn.mesh = m; sfx('hiss', x, z); }      // 地上一圈薄霧：遠處、俯視時也看得出煙在哪
  GS.zones.push(zn); if (GS.zones.length > 30) rmZone(GS.zones.findIndex(q => !q.keep));
  return zn;
}
/* 西瓜落地：爆開，附近的對方受傷；地上一灘紅色的汁，四周跌着幾塊瓜皮（樣子見 13_models.js 的 melonMesh、rindMesh） */
function melonLand(x, y, z, own, W) {
  fxMelon(x, y, z); sfx('splat', x, z); const m = melonMesh(); m.position.set(x, y, z); m.rotation.y = rnd(0, TAU); m.updateMatrix(); G3.scene.add(m);
  for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (!e.alive || !own || mate(e, own.side) || Math.abs(e.y - y) > 2.2) continue; const d = hyp(e.x - x, e.z - z); if (d < W.zr) hurt(e, W.burst, own, { type: 'hit', fx: (e.x - x) / (d || 1), fz: (e.z - z) / (d || 1), wpn: 'melon' }); }
  const zn = { type: 'melon', x, y, z, r: W.zr, t: 0, dur: W.dur, dot: 0, vdot: 0, own, tick: 0, em: 0, em2: 0, mesh: m, keep: false, env: 0, glow: null, rinds: [] }, a0 = rnd(0, TAU);
  for (let k = 0; k < W.rinds; k++) { const a = a0 + (k + rnd(-0.28, 0.28)) / W.rinds * TAU, d = Math.min(rnd(0.55, 0.8) * W.zr, rayHit(x, y + 0.3, z, Math.cos(a), 0, Math.sin(a), W.zr) - 0.3); if (d < 0.2) continue;
    const rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d, ry = floorAt(rx, rz, y + 0.6); if (!inWorld(rx, rz) || Math.abs(ry - y) > 0.5) continue; const q = rindMesh(); q.position.set(rx, ry, rz); q.rotation.y = rnd(0, TAU); q.updateMatrix(); G3.scene.add(q); zn.rinds.push({ x: rx, y: ry, z: rz, m: q }); }
  GS.zones.push(zn); if (GS.zones.length > 30) rmZone(GS.zones.findIndex(q => !q.keep)); return zn;
}
/* 西瓜是不是在火裡：汽油彈的火場（中心相距不過兩者之中較大的半徑，和火與煙相遇的算法一樣；暫時熄了的不算），或者燃燒的雜物 */
const melonInFire = z => GS.zones.some(o => o.type === 'fire' && !(o.off > GS.t) && Math.abs(o.y - z.y) < 2.5 && hyp(o.x - z.x, o.z - z.z) < Math.max(o.r, z.r)) || GS.barrs.some(b => b.type === 'fire' && Math.abs(b.y - z.y) < 2.5 && hyp(b.x - z.x, b.z - z.z) < Math.max(b.r, z.r));
/* 燒掉：瓜肉、瓜皮一起化成一陣白煙 */
function melonBurn(i) {
  const z = GS.zones[i], n = Math.round(10 * FX.rate); for (let k = 0; k < n; k++) fx(0, z.x + rnd(-1.2, 1.2), z.y + 0.3, z.z + rnd(-1.2, 1.2), rnd(-0.8, 0.8), rnd(1.2, 2.8), rnd(-0.8, 0.8), rnd(0.7, 1.3), 0.7, 2.2, 0xf2f2f2, 0.5, 0, 0.8);
  sfx('hiss', z.x, z.z, 0.7); if (z.own && z.own.isP) logMsg(L('你的西瓜給火燒掉了', 'Your watermelon burned up in the fire'), 'warn'); rmZone(i);
}
/* 瓜皮：有人踩中就滑倒，有車輾過就爛；用過的那一塊即時消失 */
function rindTick(z) {
  const T = CFG.TRIP; if (z.t < T.safe) return;
  for (let i = z.rinds.length - 1; i >= 0; i--) { const q = z.rinds[i]; let gone = false;
    for (let u$i = 0, u$a = GS.units, u; !gone && (u = u$a[u$i]); u$i++) if (u.alive && !u.veh && !u.cata && !u.rope && u.onG && u.spd > T.v && u.trip <= 0 && u.foot <= 0 && u.inv <= 0 && !u.boss && Math.abs(u.y - q.y) < 0.6 && hyp(u.x - q.x, u.z - q.z) < T.r) { tripUnit(u); gone = true; }
    for (let v$i = 0, v$a = GS.vehs, v; !gone && (v = v$a[v$i]); v$i++) if (!v.dead && Math.abs(v.spd) > 0.5 && Math.abs(v.y - q.y) < 1) { const l = vehLocal(v, q.x, q.z), C = CFG.VEH[v.kind]; gone = Math.abs(l[0]) < C.len / 2 && Math.abs(l[1]) < C.wid / 2; }
    if (gone) { G3.scene.remove(q.m); z.rinds.splice(i, 1); for (let k = 0; k < 5; k++) fx(0, q.x, q.y + 0.1, q.z, rnd(-1.6, 1.6), rnd(0.6, 2), rnd(-1.6, 1.6), 0.4, 0.07, 0.03, k & 1 ? 0xd63a43 : 0x3f8a42, 0.9, 7); } }
}
/* 滑倒：手上的事全部中斷，順勢向前滑一段（slX、slZ：每秒幾多米，很快就停） */
function tripUnit(u) {
  if (u.heal > 0) medStop(u); u.trip = CFG.TRIP.t; u.slX = u.vx * 0.7; u.slZ = u.vz * 0.7; u.busy = 0; u.swing = null; u.guard = false; u.sprint = false; u.draw = 0; u.wind = 0; u.st = 0; u.spr = 0; u.atkT = 9;
  sfx('trip', u.x, u.z, u.isP ? 1 : 0.8); if (u.isP) onTrip();
}
/* 倒地的程度：0＝站着，1＝平躺。頭 0.3 秒跌下去，最後 up 秒爬起來 */
const tripK = u => { if (!(u.trip > 0)) return 0; const T = CFG.TRIP, t = T.t - u.trip; return t < 0.3 ? ease(t / 0.3) : u.trip < T.up ? ease(u.trip / T.up) : 1; };
function rmZone(i) { if (i < 0) return; const z = GS.zones[i]; if (z.rinds) for (const q of z.rinds) G3.scene.remove(q.m); if (z.mesh) G3.scene.remove(z.mesh); if (z.glow) G3.scene.remove(z.glow); GS.zones.splice(i, 1); }        // 材質和圓形是共用的，不銷毀
function updZones(dt) {
  for (let i = GS.coneFx.length - 1; i >= 0; i--) if (GS.t >= GS.coneFx[i].t) { G3.scene.remove(GS.coneFx[i].m); GS.coneFx.splice(i, 1); }      // 蓋在催淚彈上的雪糕筒：留 6 秒
  const far = PL ? 110 * 110 : 1e9; let ng = 0, nf = 0;
  for (let i = GS.zones.length - 1; i >= 0; i--) {
    const z = GS.zones[i]; z.t += dt; if (z.t >= z.dur) { if (z.keep) z.t = 1; else { rmZone(i); continue; } }
    if (z.off > GS.t) { if (z.mesh) z.mesh.visible = false; if (z.glow) z.glow.visible = false; continue; } else if (z.mesh && !z.mesh.visible) { z.mesh.visible = true; if (z.glow) z.glow.visible = true; }
    const k = Math.min(1, z.t * 2) * (z.keep ? 1 : Math.min(1, (z.dur - z.t) * 1.2)), near = !PL || (z.x - PL.x) * (z.x - PL.x) + (z.z - PL.z) * (z.z - PL.z) < far; z.em += dt * FX.rate * (near ? 1 : 0.3) * (z.env || 1);
    if (z.type === 'melon') { if (melonInFire(z)) { melonBurn(i); continue; } const g = Math.min(1, z.t * 7) * Math.min(1, (z.dur - z.t) * 1.5); z.mesh.scale.setScalar(g); z.mesh.updateMatrix(); for (const q of z.rinds) { q.m.scale.setScalar(g); q.m.updateMatrix(); } rindTick(z); continue; }
    if (z.type === 'gas') ng++;
    if (z.type === 'fire') {
      /* 火：貼地一層又闊又亮的火（黃白色的芯），上面是竄得高的火舌（橙 → 紅），再加飄起來的火星和黑煙。地上的橙光一閃一閃。 */
      if (z.glow) z.glow.scale.setScalar(z.r * (2.7 + 0.4 * Math.sin(z.t * 17) + 0.28 * Math.sin(z.t * 31 + 1.3)) * (0.3 + 0.7 * k));
      /* 火的密度不跟畫質降到太低；同時有很多個火場時按比例減（GS.fireK），免得粒子不夠用 */
      const iv = 0.0105 / (Math.max(0.6, FX.rate) / (FX.rate || 1)) / (z.env ? 1 : GS.fireK); if (!z.env) nf++;            // 場景事件的大火（env）自己有份量，不佔汽油彈的名額
      while (z.em > iv) { z.em -= iv; const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * z.r * 0.92 * k, px = z.x + Math.cos(a) * d, pz = z.z + Math.sin(a) * d, h = Math.random(), c = 1 - d / (z.r || 1) * 0.45;
        if (h < 0.5) fx(1, px, z.y + rnd(0.4, 1.0), pz, rnd(-0.5, 0.5), rnd(1.4, 3.4), rnd(-0.5, 0.5), rnd(0.38, 0.66), rnd(2.8, 4.4), 0.9, h < 0.12 ? 0xfff3c0 : h < 0.32 ? 0xffb238 : 0xff8a22, 1.25);
        else if (h < 0.85) fx(1, px, z.y + 1.0, pz, rnd(-0.6, 0.6), rnd(4, 7.5) * c, rnd(-0.6, 0.6), rnd(0.6, 1.05), rnd(2.2, 3.4), 0.35, h < 0.66 ? 0xff7a1c : h < 0.78 ? 0xff5212 : 0xffc24a, 1.6, 0, 0.5);
        else if (h < 0.95) fx(1, px, z.y + 0.6, pz, rnd(-1.8, 1.8), rnd(2.5, 6.5), rnd(-1.8, 1.8), rnd(0.9, 1.8), 0.26, 0.05, 0xffc46a, 1.9, 1.5, 0.4);
        else fx(0, px, z.y + 2.8, pz, rnd(-0.5, 0.5), rnd(1.8, 3.2), rnd(-0.5, 0.5), rnd(1.6, 2.6), 1.6, 4.6, 0x2a2623, 0.55); } }
    else {            /* 催淚煙一定要看得見：濃度不跟畫質降低（只在同時有很多團煙時按比例減，免得粒子不夠用）。兩層：整個範圍的大團濃煙＋彈體噴口的一股白煙 */
      z.em2 += dt * (near ? 1 : 0.4) * GS.gasK; if (z.mesh) z.mesh.scale.setScalar(z.r * 1.25 * (0.35 + 0.65 * k));
      while (z.em2 > 0.05) { z.em2 -= 0.05; const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * z.r * 0.92 * k;
        /* 顏色分三層（底部灰、中間米白、頂部白）：煙團自己有明暗，在淺色地面前、在夜色裡都分得出來 */
        const h = Math.random(), col = h < 0.45 ? 0x8b8f81 : h < 0.8 ? 0xb9bdac : 0xe2e4d8;
        fx(0, z.x + Math.cos(a) * d, z.y + 0.4 + h * 2.2, z.z + Math.sin(a) * d, rnd(-0.4, 0.4), 0.12 + h * 0.6, rnd(-0.4, 0.4), rnd(2.4, 3.4), 2.4, 5.2, col, 1.82, 0, 0.45);
        if (Math.random() < 0.3) fx(0, z.x + rnd(-0.3, 0.3), z.y + 0.15, z.z + rnd(-0.3, 0.3), rnd(-1.4, 1.4), rnd(1.4, 2.6), rnd(-1.4, 1.4), rnd(0.9, 1.4), 0.45, 2.8, 0xeeefe6, 1.8, 0, 1.3); } }
    if (z.type === 'fire') continue;          // 火的傷害全場一齊結算，見 fireTick
    z.tick += dt; if (z.tick < 0.5) continue; z.tick -= 0.5;
    for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { if (!u.alive || Math.abs(u.y - z.y) > 2.2) continue; if (hyp(u.x - z.x, u.z - z.z) >= z.r) continue; if (GS.t - u.gasAt < 0.45) continue; u.gasAt = GS.t;          // 幾團煙重疊：不疊加，每半秒只結算一次
      hurt(u, z.dot * 0.5, z.own, { type: 'gas', wpn: 'teargas' }); }
  }
  GS.gasK = ng > 7 ? 7 / ng : 1; GS.fireK = nf > 5 ? 5 / nf : 1;
  GS.burnT += dt; if (GS.burnT >= 0.5) { GS.burnT -= 0.5; fireTick(); }
}
/* 火的持續傷害：汽油彈的火場、場景的大火、燃燒的雜物，全場每半秒一齊結算一次。每個人、每部車只算當時身處的其中一處——火力最大的那一處，一樣大就算最先燒起來的；
   所以同一塊地上無論疊了多少處火，受的傷害都和只有一處時一樣。燒起來未夠半秒的、暫時熄了的（off）不算 */
function fireTick() {
  const Z = GS.zones, B = GS.barrs, bd = CFG.BARR.fire.dot * 0.5;
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { if (!u.alive) continue; let f = null, d = 0, w = '';
    for (let i = 0; i < Z.length; i++) { const z = Z[i]; if (z.type !== 'fire' || z.t < 0.5 || z.off > GS.t || z.dot * 0.5 <= d || Math.abs(u.y - z.y) > 2.2 || hyp(u.x - z.x, u.z - z.z) >= z.r) continue; f = z; d = z.dot * 0.5; w = 'molotov'; }
    for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.type !== 'fire' || b.hp <= 0 || b.t < 0.5 || bd <= d || Math.abs(u.y - b.y) >= 2 || hyp(u.x - b.x, u.z - b.z) >= b.r) continue; f = b; d = bd; w = 'fire'; }
    if (f) hurt(u, d, f.own, { type: 'fire', wpn: w }); }
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead) continue; let f = null, d = 0;
    for (let i = 0; i < Z.length; i++) { const z = Z[i]; if (z.type !== 'fire' || z.t < 0.5 || z.off > GS.t || z.vdot * 0.5 <= d || Math.abs(v.y - z.y) >= 2.5 || hyp(v.x - z.x, v.z - z.z) >= z.r + 1.5) continue; f = z; d = z.vdot * 0.5; }
    for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.type !== 'fire' || b.hp <= 0 || b.t < 0.5 || 14 <= d || Math.abs(v.y - b.y) >= 2.5 || hyp(v.x - b.x, v.z - b.z) >= b.r + 1.6) continue; f = b; d = 14; }
    if (f) hurtVeh(v, d, f.own); }
}
/* 催淚煙擋視線：由 (x0,z0) 望向 (x1,z1) 的視線若穿過一團煙的中心部分，就看不見（AI 與玩家一樣要繞開或等煙散）。7 米內貼身的不算。 */
function gasBlocks(x0, z0, x1, z1, y) {
  const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz; if (L2 < 49) return false;
  for (let q$i = 0, q$a = GS.zones, q; (q = q$a[q$i]); q$i++) { if (q.type !== 'gas' || q.off > GS.t || q.t < 0.8 || Math.abs(q.y - y) > 3.5) continue;
    const t = clamp(((q.x - x0) * dx + (q.z - z0) * dz) / L2, 0, 1), ex = x0 + dx * t - q.x, ez = z0 + dz * t - q.z, rr = q.r * 0.78; if (ex * ex + ez * ez < rr * rr) return true; }
  return false;
}
const inZone = (x, y, z, type, pad) => { for (let q$i = 0, q$a = GS.zones, q; (q = q$a[q$i]); q$i++) if ((!type || q.type === type) && !(q.off > GS.t) && Math.abs(q.y - y) < 2.2 && hyp(q.x - x, q.z - z) < q.r + (pad || 0)) return q; return null; };

/* ---------- 建造物：路障、投石機、人工出生點 ---------- */
function barrDist(b, x, z) {              // 到建造物中心線的水平距離（一排的建造物是膠囊形）
  const dx = x - b.x, dz = z - b.z; if (!b.hl) return hyp(dx, dz);
  const c = Math.cos(b.ang), s = Math.sin(b.ang), t = clamp(-dx * s + dz * c, -b.hl, b.hl); return hyp(dx + s * t, dz - c * t);
}
function barrCount(type, own, side) { let n = 0; for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type !== 'wreck' && !b.old && (!type || b.type === type) && (!own || b.own === own) && (!side || b.side === side)) n++; return n; }
function buildCheck(u, type, x, z) {            // 回傳 null 表示可以建；否則回傳原因
  const C = CFG.BARR[type], R = ROLE[u.role];
  if (!R.build || !BUILDABLE[u.side].includes(type)) return L('只有工兵可以建造', 'Only engineers can build');
  const free = u.isP && GS.sb && GS.sb.build;             // 沙盒的「自由建造」：玩家不受等候時間和數量上限限制
  if (u.bCd > 0 && !free) return L('還要等 ' + Math.ceil(u.bCd) + ' 秒才可以再建造', 'Wait ' + Math.ceil(u.bCd) + ' s before building again');
  if (type === 'catapult') { if (!u.isP) return 'x'; }
  else if (!free && type !== 'rally' && barrCount(type, u) >= C.cap) return L(nm(BNAME, type) + '已達上限：先拆除舊的', nm(BNAME, type) + ' limit reached: dismantle an old one first');
  if (!free && type !== 'rally' && barrCount(null, null, u.side) >= CFG.SIDE_CAP && !(u.isP && GS.barrs.some(b => b.ai && b.side === u.side && b.type !== 'rally' && b.type !== 'wreck'))) return L('己方的建造物已達上限', 'Your side has reached its structure limit');      // 玩家建造時，隊友 AI 建的會讓位（見 addBarr），不佔玩家的名額
  if (!inWorld(x, z) || blockedAt(x, z, u.y) || WD.block[cellOf(x, z)] || Math.abs(floorAt(x, z, u.y) - u.y) > 1) return L('這裡不能建造', 'Cannot build here');
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (hyp(b.x - x, b.z - z) < CFG.BARR_GAP + (b.type === 'rally' || type === 'rally' ? 1.5 : 0)) return L('與其他建造物太近', 'Too close to another structure');
  if (type === 'rally') { const cp = GS.D.cp; const rc = cp ? CFG.RALLY_CP[u.side === GS.D.attacker ? 'att' : 'def'] : 0; if (cp && hyp(cp.x - x, cp.z - z) < cp.r + rc) return L('出生點要距離佔領點邊緣至少 ' + rc + ' 米', 'A rally point must be at least ' + rc + ' m from the edge of the objective');
    if (!isTrain()) for (const q of GS.D.spawn[other(u.side)]) if (hyp(q[0] - x, q[1] - z) < CFG.RALLY_BASE) return L('出生點要距離對方基地至少 ' + CFG.RALLY_BASE + ' 米', 'A rally point must be at least ' + CFG.RALLY_BASE + ' m from the enemy base');
    /* 不能離戰場太遠，也不能越過戰場設到對面去：出生點要在「自己基地 ↔ 戰場」這一帶 */
    const c = cp || GS.mid; if (c && !isTrain()) { if (hyp(c.x - x, c.z - z) - (cp ? cp.r : 0) > CFG.RALLY_MAX) return L('離戰場太遠：出生點距離' + (cp ? '佔領點邊緣' : '戰線中央') + '最多 ' + CFG.RALLY_MAX + ' 米', 'Too far back: at most ' + CFG.RALLY_MAX + ' m from the ' + (cp ? 'edge of the objective' : 'middle of the line'));
      let db = 1e9, dc = 1e9; for (const q of GS.D.spawn[u.side]) { db = Math.min(db, hyp(q[0] - x, q[1] - z)); dc = Math.min(dc, hyp(q[0] - c.x, q[1] - c.z)); }
      if (db > dc + CFG.RALLY_BEYOND) return L('出生點不可以建在對方那一邊', 'A rally point cannot go on the far side of the fight'); }
    for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) if (e.alive && e.side !== u.side && !e.dummy && hyp(e.x - x, e.z - z) < 18) return L('附近有敵人，不能建造出生點', 'Enemies nearby: no rally point here'); }
  return null;
}
function addBarr(type, x, z, ang, own, side) {
  const C = CFG.BARR[type], y = floorAt(x, z, own ? own.y : 99); side = side || C.side || (own ? own.side : null);
  if (type === 'rally') { const mine = GS.barrs.filter(q => q.type === 'rally' && q.side === side); if (mine.length >= C.team) { rmBarr(mine.find(q => q.ai) || mine[0]); if (side === GS.side) logMsg(L('最舊的出生點已被取代', 'The oldest rally point has been replaced'), 'warn'); } }     // 先頂替 AI 建的，不佔玩家的名額
  if (type === 'catapult' && !(own && own.isP && GS.sb && GS.sb.build)) { const mine = GS.barrs.filter(q => q.type === 'catapult' && q.side === side); if (mine.length) { for (const q of mine) rmBarr(q); if (side === GS.side) logMsg(L('舊的投石機已拆除', 'The old catapult has been dismantled'), 'warn'); } }          // 全隊一台（沙盒開了「自由建造」就不限）
  if (own && own.isP && type !== 'rally' && barrCount(null, null, side) >= CFG.SIDE_CAP) { const q = GS.barrs.find(q => q.ai && q.side === side && q.type !== 'rally' && q.type !== 'wreck'); if (q) rmBarr(q); }
  const b = { type, x, y, z, ang, hp: C.hp, r: C.r, hl: C.hl || 0, own, side, ai: !(own && own.isP), old: false, t: 0, life: C.life || 0, clearBy: null, crew: null, cd: 0, em: 0, aim: 0, draw: 0, rel: -1, th: 0.6, pend: null, slot: null, blockU: !!C.blockU, blockV: !!C.blockV, blockP: !!C.blockP, h: C.h || 1.5, mesh: null };
  if (type !== 'wreck') { b.mesh = barrMesh(type === 'rally' ? 'rally_' + side : type); b.mesh.position.set(x, y, z); b.mesh.rotation.y = -ang; G3.scene.add(b.mesh); fxDust(x, y + 0.3, z, 0xb9a48a, 8); sfx('build', x, z); }
  GS.barrs.push(b);
  if (type === 'rally' && GS.t > 1) logMsg(L(sideName(side, GS.id) + '建立了新的出生點', sideName(side, GS.id) + ' set up a rally point'), side === GS.side ? 'good' : 'warn');
  return b;
}
/* 出生點很脆弱：敵方任何一次攻擊（箭、子彈、磚、棍、汽油彈、爆竹、撞車）都會把它打掉 */
function wreckRally(b, side, byPlayer) { if (!b || b.type !== 'rally' || b.side === side || !GS.barrs.includes(b)) return false; fxDust(b.x, b.y + 1.2, b.z, 0xd8d2c4, 14); sfx('crash', b.x, b.z, 0.9); if (byPlayer) GS.stats.cleared++; rmBarr(b); return true; }
/* 戰線移動了（行動模式換防區、沙盒換據點；pts＝新的據點）：之前建的工事不再佔建造名額——不用走回去拆了才可以再建。
   出生點要貼着據點才有用，一律拆掉；其餘的，離新據點 150 米以內的留在原地（剛築好的防線還用得着），更遠的清走。
   pts 是空的＝雙方轉到別處重新部署：全部清走。回傳玩家那一方有沒有工事受影響 */
function barrsRetire(pts) { let mine = false;
  for (const b of GS.barrs.slice()) { if (b.type === 'wreck' || b.old) continue; if (b.side === GS.side) mine = true; if (b.type === 'rally' || !pts.some(c => hyp(b.x - c.x, b.z - c.z) <= 150)) rmBarr(b, true); else b.old = true; }
  for (const b of GS.barrs.slice()) if (b.old && !pts.some(c => hyp(b.x - c.x, b.z - c.z) <= 150)) rmBarr(b, true);
  return mine; }
function rmBarr(b, quiet) { const i = GS.barrs.indexOf(b); if (i < 0) return; GS.barrs.splice(i, 1); if (b.mesh) G3.scene.remove(b.mesh); if (b.dent) b.dent.g.dispose(); if (b.crew) { b.crew.cata = null; b.crew = null; } fxDust(b.x, b.y + 0.4, b.z, 0x9a8f80, 10);
  if (b.slot) b.slot.t = GS.t + CFG.AI_BARR.redo;            // AI 工事表上的一件：隔一陣才會在原處再築
  if (b.type === 'rally' && !quiet && GS.on && !GS.over && GS.t > 1) logMsg(L(sideName(b.side, GS.id) + '失去一個出生點', sideName(b.side, GS.id) + ' lost a rally point'), b.side === GS.side ? 'bad' : 'good'); }
/* 拆除所需秒數：錘子最快；徒手只能拆敵方的 */
function clearTime(u, b, hammer) { if (b.type === 'wreck') return 0; if (hammer) return b.type === 'rally' || b.type === 'catapult' ? 3 : CFG.HAMMER_T; if (b.side === u.side) return 0; return (b.type === 'catapult' ? 8 : b.type === 'rally' ? 3 : CFG.CLEAR_T) * (ROLE[u.role].pry || 1); }
function updBarrs(dt) {
  for (let i = GS.barrs.length - 1; i >= 0; i--) {
    const b = GS.barrs[i]; b.t += dt;
    if ((b.life && b.t > b.life) || b.hp <= 0) { rmBarr(b); continue; }
    if (b.clearBy && (!b.clearBy.alive || b.clearBy.busy <= 0)) b.clearBy = null;
    if (b.type === 'fire') { b.em += dt * FX.rate; while (b.em > 0.04) { b.em -= 0.04; fxDebrisFire(b.x, b.y, b.z); } if (b.mesh) flamePose(b.mesh, b.t, Math.min(1, b.t / 0.5, b.life ? Math.max(0, (b.life - b.t) / 2.5) : 1)); }          // 燒到人和車：見 fireTick
    if (b.type === 'catapult') { b.cd -= dt; if (b.crew && (!b.crew.alive || hyp(b.crew.x - b.x, b.crew.z - b.z) > 4.6)) { b.crew.cata = null; b.crew = null; }
      /* 有人操作才會絞緊；放手後先回彈 0.7 秒，再重新拉。拉滿才可以發射。 */
      if (b.rel >= 0) { b.rel += dt; if (b.rel > CATA.snap) b.rel = -1; }
      else if (b.crew && b.draw < 1) { const d0 = b.draw; b.draw = Math.min(1, b.draw + dt / (CFG.W.cracker.rate - CATA.snap - 0.05)); if (((b.draw * 6) | 0) !== ((d0 * 6) | 0)) sfx('ratchet', b.x, b.z, 0.8); }
      if (b.pend) { b.pend.t -= dt; if (b.pend.t <= 0) { GS.projs.push(b.pend.p); b.pend = null; } }
      if (b.mesh) cataPose(b.mesh, b.draw, b.rel, b.th); }
    if (b.type === 'wreck' && b.cold) { if (b.t < 7 && (b.em += dt * FX.rate) > 0.22) { b.em = 0; fx(0, b.x + rnd(-1, 1), b.y + 0.8, b.z + rnd(-0.7, 0.7), rnd(-0.2, 0.2), rnd(0.5, 1.2), rnd(-0.2, 0.2), 1.7, 0.6, 2.2, 0xb4b1aa, 0.3); } }          // 壓扁的車：水箱漏出來的一陣白氣
    else if (b.type === 'wreck' && b.t < 14) { b.em += dt * FX.rate; while (b.em > 0.14) { b.em -= 0.14; fx(0, b.x + rnd(-1, 1), b.y + 1.6, b.z + rnd(-1, 1), rnd(-0.3, 0.3), rnd(1.5, 3), rnd(-0.3, 0.3), 2.6, 1, 4.5, 0x1f1d1c, 0.5); if (b.t < 6) fx(1, b.x + rnd(-1.4, 1.4), b.y + rnd(0.6, 1.6), b.z + rnd(-1, 1), 0, rnd(1, 2.4), 0, 0.5, 1.2, 0.2, 0xff8a2a, 0.8); } }
  }
}
function cataFire(b, tx, ty, tz, by) {            // 以 cracker 的彈道數值發射；爆竹在皮兜彈過叉頂的一刻（放手後 0.07 秒）才離手
  if (b.cd > 0 || b.draw < 1 || b.pend) return false; const W = CFG.W.cracker, a0 = Math.atan2(tz - b.z, tx - b.x), sx = b.x + Math.cos(a0) * CATA.fx, sy = b.y + CATA.fy, sz = b.z + Math.sin(a0) * CATA.fx, dx = tx - sx, dz = tz - sz, d = hyp(dx, dz) || 1, th = ballistic(d, ty - sy, W.speed, W.grav, false); if (th === null) return false;
  b.cd = W.rate; b.aim = a0; if (Math.abs(angDiff(a0, b.ang)) > 0.3) { b.ang = a0; if (b.mesh) b.mesh.rotation.y = -b.ang; } const c = Math.cos(th), s = Math.sin(th); b.th = th; b.rel = 0; b.draw = 0;      // 已經大致對準就不再硬轉，免得放手一刻整部機跳一下
  b.pend = { t: CATA.fly, p: { k: 'cracker', x: sx, y: sy, z: sz, vx: dx / d * c * W.speed, vy: s * W.speed, vz: dz / d * c * W.speed, g: W.grav, own: by, side: 'prot', life: 9, spin: 0, tr: 0 } }; sfx('cata', b.x, b.z, 1); by.atkT = 0; by.atkKind = 'throw'; return true;
}
/* 操作投石機的人站在絞盤後面 2.5 米。投石機轉向時，人沿着圓周繞過去（直線走過去會穿過機身）。 */
function cataSeat(b, u, dt) {
  const want = b.ang + Math.PI, dx = u.x - b.x, dz = u.z - b.z, r0 = hyp(dx, dz), cur = r0 > 0.05 ? Math.atan2(dz, dx) : want;
  const a = cur + clamp(angDiff(want, cur), -3.2 * dt, 3.2 * dt), r = r0 + clamp(2.5 - r0, -3 * dt, 3 * dt);
  u.x = b.x + Math.cos(a) * r; u.z = b.z + Math.sin(a) * r;
}
/* 拋物線求仰角：d 水平距離、h 高度差；hi=true 取高拋。打不到回傳 null */
function ballistic(d, h, v, g, hi) { const v2 = v * v, disc = v2 * v2 - g * (g * d * d + 2 * h * v2); if (disc < 0) return null; return Math.atan((v2 + (hi ? 1 : -1) * Math.sqrt(disc)) / (g * d)); }

/* ---------- 車輛 ---------- */
/* own＝屬於哪一方；街上停着的車是 'civ'，雙方都可以開（20XX） */
function addVehicle(kind, x, z, ang, own = VSIDE[kind], col) {
  const C = CFG.VEH[kind], v = { kind, x, y: floorAt(x, z, lvTop()), z, ang, spd: 0, hp: C.hp, max: C.hp, drv: null, own, side: own, col, dead: false, mesh: makeVehicleMesh(kind, false, col), thr: 0, steer: 0, pit: 0, hit: new Map(),
    home: [x, z, ang], bump: 0, rub: 0, rubT: -9, shT: -9, ramT: -9, ramBy: null, ramSide: '', climb: 0, em: 0, wr: null, crew: null, idle: 0, ride: 0, rideW: 0, rideF: null, gun: null, tur: ang, tp: 0.1, jet: false, jon: false, water: 1, dry: false, aimA: ang, aimP: 0.1, jq: null, jn: 0, jt: 0, jh: null };            // tur 之後的幾項是水炮車的炮塔和水柱（見 jetTick）
  if (C.jet) { v.gun = makeJetGun(); v.mesh.add(v.gun); v.jq = []; v.jh = { x: 0, y: 0, z: 0, n: -9, t: 0, at: -9 }; } else if (C.mg) { v.gun = xMgMesh(kind); v.mesh.add(v.gun); v.jq = []; } v.tank = !!C.hard;          // 有機槍的車和坦克（20XX）
  v.mesh.position.set(x, v.y, z); v.mesh.rotation.set(0, -ang, 0, 'YXZ'); G3.scene.add(v.mesh); GS.vehs.push(v); return v;
}
/* 車身座標 ↔ 世界座標。結果寫進共用的暫存陣列（每一步要算幾百次，不想每次配一個新陣列）：用完即取值，不要留着跨過下一次呼叫 */
const _vl = new Float64Array(2), _vw = new Float64Array(2);
function vehLocal(v, x, z) { const dx = x - v.x, dz = z - v.z, c = Math.cos(v.ang), s = Math.sin(v.ang); _vl[0] = dx * c + dz * s; _vl[1] = -dx * s + dz * c; return _vl; }
function vehWorld(v, lx, lz) { const c = Math.cos(v.ang), s = Math.sin(v.ang); _vw[0] = v.x + lx * c - lz * s; _vw[1] = v.z + lx * s + lz * c; return _vw; }
function enterVeh(u, v) { if (v.dead || u.veh || v.drv) return false; v.drv = u; v.side = u.side; u.veh = v; u.busy = 0; u.spd = 0; u.guard = false; if (u.cata) { u.cata.crew = null; u.cata = null; } sfx('door', v.x, v.z); return true; }
/* 伸手可及的車：r 米之內（量到車身），鎖了門的不算。先挑空車，其次是自己人開着的，最後才是對方開着的 */
function vehNear(u, r) {
  let best = null, bs = 1e9; for (const v of GS.vehs) { const C = CFG.VEH[v.kind]; if (v.dead || C.lock || Math.abs(v.y - u.y) > 2) continue; const l = vehLocal(v, u.x, u.z), d = hyp(Math.max(0, Math.abs(l[0]) - C.len / 2), Math.max(0, Math.abs(l[1]) - C.wid / 2)), s = d + (!v.drv ? 0 : v.side === u.side ? r : r * 2); if (d < r && s < bs) { bs = s; best = v; } }
  return best;
}
function leaveSeat(u) { const v = u.veh; if (!v) return; v.drv = null; v.side = v.own; u.veh = null; }
/* (x, z, y) 站得下一個人：身體不碰牆，也不在車（skip 那一部不算）或擋人的工事裡 */
function spotClear(x, z, y, skip) {
  if (bodyHits(x, z, y, BODY_R)) return false;
  for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (v === skip || v.dead || Math.abs(v.y - y) > 2) continue; const C = CFG.VEH[v.kind], l = vehLocal(v, x, z); if (Math.abs(l[0]) < C.len / 2 + BODY_R && Math.abs(l[1]) < C.wid / 2 + BODY_R) return false; }
  for (let i = 0, bs = GS.barrs; i < bs.length; i++) { const b = bs[i]; if (b.blockU && Math.abs(b.y - y) <= 2 && barrDist(b, x, z) < b.r + 0.38) return false; }
  return true;
}
function exitVeh(u) {
  const v = u.veh; if (!v) return; const C = CFG.VEH[v.kind];
  for (const q of [[0, 1], [0, -1], [-1.6, 1], [-1.6, -1], [1.6, 1], [1.6, -1], [-C.len / 2 - 1.2, 0]]) { const p = vehWorld(v, q[0], q[1] * (C.wid / 2 + 0.9)), px = p[0], pz = p[1], y = floorAt(px, pz, v.y + 0.5); if (Math.abs(y - v.y) < 1.5 && spotClear(px, pz, y, v)) { leaveSeat(u); u.x = px; u.z = pz; u.y = y; u.vy = 0; sfx('door', v.x, v.z); return; } }
  /* 車身兩旁都被擋住：在車外再找一圈；真的沒有位置，就留在原地由碰撞把人推出去 */
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, px = v.x + Math.cos(a) * (C.len / 2 + 2.4), pz = v.z + Math.sin(a) * (C.len / 2 + 2.4), y = floorAt(px, pz, v.y + 0.5); if (Math.abs(y - v.y) < 1.5 && spotClear(px, pz, y, v)) { leaveSeat(u); u.x = px; u.z = pz; u.y = y; u.vy = 0; sfx('door', v.x, v.z); return; } }
  leaveSeat(u); u.x = v.x; u.z = v.z; u.y = floorAt(v.x, v.z, v.y + 0.5); u.vy = 0; }
function vehNext(side) { let t = Infinity; for (const v of GS.vehs) if (v.dead && v.own === side && v.respT < t) t = v.respT; return t; }          // 這一隊最快到的一部新車還要等多久
/* 殘骸留在原地擋路（訓練場：新車一到就清走），範圍照車身：沿車頭方向的膠囊形，高度是車高。全場最多十幾堆，再多就清走最舊的。
   給坦克輾過的（v.flat）沒有着火，車漆原樣，車身由 xPress 逐點壓扁 */
function wreckAdd(v) {
  const C = CFG.VEH[v.kind], b = addBarr('wreck', v.x, v.z, v.ang - Math.PI / 2, null, null); b.kind = v.kind; b.y = v.y; b.mesh = makeVehicleMesh(v.kind, !v.flat, v.col); b.mesh.position.set(v.x, v.y, v.z); b.mesh.rotation.set(0, -v.ang, v.pit, 'YXZ'); G3.scene.add(b.mesh);
  b.r = C.wid / 2; b.hl = (C.len - C.wid) / 2; b.h = C.hgt; b.soft = !!C.soft; b.flat = b.cold = !!v.flat; const W = GS.barrs.filter(q => q.type === 'wreck'); if (W.length > (DLC.on ? 16 : 7)) rmBarr(W[0]); return b;
}
function hurtVeh(v, dmg, src) {
  if (v.dead) return; if (DLC.on) dmg *= xVehCut(v, src); v.hp -= dmg; if (src && src.isP) onPlayerHit(null, { veh: true }, false);
  if (v.hp > 0) return;
  v.dead = true; const side = v.side, civ = v.own === 'civ'; if (v.flat) xCrush(v.x, v.y, v.z); else { fxBoom(v.x, v.y + 1, v.z); fxBoom(v.x + 1, v.y + 1.5, v.z - 1); sfx('boom', v.x, v.z, 1.3); }
  const drv = v.drv; if (drv) { if (drv.isP && GS.sb && GS.sb.god) exitVeh(drv); else { leaveSeat(drv); drv.x = v.x; drv.z = v.z; drv.inv = 0; drv.hp = 0; knock(drv, src, { type: 'crash', wpn: 'wreck' }); } }          // 司機來不及逃出來
  G3.scene.remove(v.mesh); if (civ) GS.x.gone.add(v.civ); v.respT = civ ? Infinity : isTrain() ? 12 : GS.sb && GS.sb.veh ? 6 : (GS.vehWait[v.own] += CFG.VEH_RESP); v.wr = wreckAdd(v);          // 街上的車（civ）壞了就沒有了。vehWait＝這一隊排在最後的那部新車還要等多久：新壞的一部排在它後面
  if (civ && !(src && src.isP)) return;
  if (src && src.side !== side) { if (src.isP) { GS.stats.veh++; hitMark(' ko'); sfx('down', PL.x, PL.z, 0.9, true); } if (GS.op && (!civ || (v.kind === 'van' && src.side !== VSIDE.van))) opScore(src, OPDEF.score.wreck, '擊毀', 'Destroyed', nm(VNAME, v.kind)); else if (src.isP) gainAdd('擊毀', 'Destroyed', 0, nm(VNAME, v.kind), true); }
  logMsg(isTrain() ? L(nm(VNAME, v.kind) + '被擊毀；幾秒後會補一部新的', 'The ' + nm(VNAME, v.kind) + ' is wrecked; a new one arrives shortly')
    : L(nm(VNAME, v.kind) + (v.flat ? '被坦克輾平' : '被擊毀，殘骸成為路障') + (v.own === GS.side ? '；' + fmtT(vehNext(v.own)) + ' 後補車' : ''), 'A ' + nm(VNAME, v.kind) + (v.flat ? ' has been flattened by a tank' : ' is wrecked and now blocks the road') + (v.own === GS.side ? '. A replacement reaches base in ' + fmtT(vehNext(v.own)) : '')), side === GS.side ? 'bad' : 'good');
}
/* 車身上（或者車頭前面）的一點，腳下的地面有多高。斜坡上車頭、車尾和車身中心不同高，用中心的高度去查，引橋就會被當成一堵牆。
   y＝參考高度（車身中心，或者上一個探測點），tol＝可以相差多少：差得不多就按這一點自己的地面算，差得多（牆、橋邊）仍然用 y。
   車身上離中心 l 米的一點用 vehTol(l)：引橋最陡 0.3，上得去；梯級的斜度是 0.5，照樣上不去 */
const vehTol = l => Math.max(STEP_UP, 0.4 * Math.abs(l));
function vehFloor(x, z, y, tol) { const f = floorAt(x, z, y + tol - STEP_UP); return Math.abs(f - y) <= tol ? f : y; }
/* 查碰撞用：車身中心在 (cx, cz)，離中心 l 米的一點 (x, z) 腳下的地面。比參考高度 y 高出一級以上的，要一路連着車身中心才算是斜面：
   由這一點沿直線走回中心，每 0.8 米量一次地面，中途突然跌了一級以上，這一點踩着的就是樓梯、平台或者引橋的側面——那是牆，照 y 去查 */
function vehProbeY(cx, cz, x, z, y, l) {
  const f = vehFloor(x, z, y, vehTol(l)); if (f - y <= STEP_UP) return f;
  for (let n = Math.ceil(hyp(x - cx, z - cz) / 0.8), k = n - 1, p = f; k >= 0; k--) { const g = floorAt(cx + (x - cx) * k / n, cz + (z - cz) * k / n, p); if (p - g > STEP_UP) return y; p = g; }
  return f;
}
function vehBlocked(v, x, z, y, edge) {
  _heavy = !!(v && v.tank); _hd = v ? Math.max(BODY_H, CFG.VEH[v.kind].hgt) : BODY_H; const wall = blockedAt(x, z, y); _heavy = false; _hd = BODY_H;          // 車要夠自己的高度才過得了橋底
  const nov = WD.nov[cellOf(x, z)]; if (wall || nov === 1 || (nov && !(v && (Math.abs(v.spd) > 8 || heavyVeh(CFG.VEH[v.kind])))) || (edge && y - floorAt(x, z, y) > 1.6)) return true;
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) { if (!(b.blockV || b.type === 'mills') || Math.abs(b.y - y) >= 2 || (b.soft && v && v.tank)) continue; const ex = x - b.x, ez = z - b.z, er = b.r + (b.hl || 0); if (ex * ex + ez * ez > er * er) continue; if (barrDist(b, x, z) < b.r) return b; }
  for (let o$i = 0, o$a = GS.vehs, o; (o = o$a[o$i]); o$i++) { if (o === v || o.dead || Math.abs(o.y - y) >= 2 || (v && v.tank && xSoft(v, o))) continue; const C = CFG.VEH[o.kind], ex = x - o.x, ez = z - o.z, er = (C.len + C.wid) * 0.5; if (ex * ex + ez * ez > er * er) continue; const l = vehLocal(o, x, z); if (Math.abs(l[0]) < C.len / 2 && Math.abs(l[1]) < C.wid / 2) return true; }
  return false;
}
/* 射線和一部車：碰到就回傳距離，碰不到（或者遠過 max）回傳 -1 */
function rayVeh(v, ox, oy, oz, dx, dy, dz, max) {
  const C = CFG.VEH[v.kind], ex = ox - v.x, ez = oz - v.z, c = Math.cos(v.ang), s = Math.sin(v.ang), lx = ex * c + ez * s, lz = -ex * s + ez * c, mx = dx * c + dz * s, mz = -dx * s + dz * c; let t0 = 0, t1 = max;
  for (const q of [[lx, mx, -C.len / 2, C.len / 2], [oy, dy, v.y + 0.2, v.y + C.hgt], [lz, mz, -C.wid / 2, C.wid / 2]]) { if (Math.abs(q[1]) < 1e-9) { if (q[0] < q[2] || q[0] > q[3]) return -1; continue; } const a = (q[2] - q[0]) / q[1], b = (q[3] - q[0]) / q[1]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return t0 <= t1 && t0 < max ? t0 : -1;
}
/* 由 (ox, oy, oz) 直射到 d 米之內，會不會先打在自己一方的車上（AI 開火之前查一查；own＝他自己開的那部） */
function mateVeh(side, own, ox, oy, oz, dx, dy, dz, d) { for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const v = vs[i]; if (!v.dead && v.side === side && v !== own && rayVeh(v, ox, oy, oz, dx, dy, dz, d) >= 0) return true; } return false; }
/* 車身的碰撞點（車身座標），每 0.3 米左右一點，窄牆和柱不會從兩點之間漏過去。head＝車頭的一排（倒車時前後反轉，就是車尾的一排），all＝整個輪廓。
   每點三個數：前後、左右、要不要檢查橋邊（只有車頭、車尾正中的兩點要） */
const _VP = {};
function vehProbes(kind) {
  let P = _VP[kind]; if (P) return P; P = _VP[kind] = { head: [], all: [] };
  const C = CFG.VEH[kind], hl = C.len / 2 - 0.3, hw = C.wid / 2 - 0.15, n = Math.ceil(hw / 0.32) * 2, m = Math.ceil(hl * 2 / 0.32);
  for (let k = 0; k <= n; k++) { const w = hw * (k * 2 / n - 1), e = k * 2 === n ? 1 : 0; P.head.push(hl, w, e); P.all.push(hl, w, e, -hl, w, e); }
  for (let k = 1; k < m; k++) { const l = hl * (k * 2 / m - 1); P.all.push(l, hw, 0, l, -hw, 0); }
  return P;
}
/* 車身在 (x, z)、方向 (c, s) 時壓着的第一枝柱（樹、街燈、招牌柱），沒有就是 -1。車身現在已經壓着的不算，否則車再也開不走 */
function poleIn(v, C, x, z, c, s) {
  const P = WD.poles; if (!P.n) return -1; const R = (C.len + C.wid) * 0.5, g = POLE.cell, c0 = Math.cos(v.ang), s0 = Math.sin(v.ang), x0 = Math.max(0, ((x - R) / g) | 0), x1 = Math.min(P.GW - 1, ((x + R) / g) | 0), z0 = Math.max(0, ((z - R) / g) | 0), z1 = Math.min(P.GH - 1, ((z + R) / g) | 0);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) for (let i = P.head[cz * P.GW + cx]; i >= 0; i = P.next[i]) { if (P.st[i] || (v.tank && P.fr[i]) || v.y < P.y[i] - 2 || v.y > P.y[i] + P.h[i]) continue;
    const dx = P.x[i] - x, dz = P.z[i] - z, ex = P.x[i] - v.x, ez = P.z[i] - v.z, hl = C.len / 2 + P.r[i], hw = C.wid / 2 + P.r[i]; if (Math.abs(dx * c + dz * s) > hl || Math.abs(dz * c - dx * s) > hw) continue;
    if (Math.abs(ex * c0 + ez * s0) > hl || Math.abs(ez * c0 - ex * s0) > hw) return i; }
  return -1;
}
/* 撞倒一枝柱：車慢下來、受一點損（柱倒了，車繼續向前，受的力不大） */
function poleHit(v, C, i, fx, fz) {
  const P = WD.poles, lamp = P.k[i] === 2; poleFall(i, fx, fz); v.spd *= lamp ? 0.8 : 0.55; v.bump = 0.3; if (!heavyVeh(C)) hurtVeh(v, lamp ? 6 : 14, null);
  fxDust(P.x[i], P.y[i] + 1, P.z[i], lamp ? 0xb9b3a4 : 0x5f8a4a, 8); if (lamp) fxSpark(P.x[i], P.y[i] + 1.2, P.z[i]); sfx('crash', P.x[i], P.z[i], 0.8); if (v.drv && v.drv.isP) GS.shake = Math.max(GS.shake, 0.3);
}
/* 車身移到 (nx, nz)：撞得倒的柱撞倒，撞不倒的回傳 true＝擋住 */
function poleRam(v, C, nx, nz, c, s) {
  const sp = Math.abs(v.spd), dir = v.spd < 0 ? -1 : 1; for (let i; (i = poleIn(v, C, nx, nz, c, s)) >= 0;) { if (!poleBreaks(i, C, sp)) return true; poleHit(v, C, i, c * dir, s * dir); } return false;
}
/* 車身的一側有東西伸了進來（牆角剛好落在兩個碰撞點之間、對方在車旁邊築路障）：向另一側挪開少許，幾步之後就分開 */
function vehEase(v, C) {
  const c = Math.cos(v.ang), s = Math.sin(v.ang), hl = C.len / 2 - 0.3, hw = C.wid / 2 - 0.15, hit = w => { for (let l = -hl; l <= hl; l += 0.3) { const x = v.x + l * c - w * s, z = v.z + l * s + w * c; if (vehBlocked(v, x, z, vehProbeY(v.x, v.z, x, z, v.y, l), false)) return true; } return false; };
  const a = hit(hw), o = a ? -0.03 : 0.03; if (a === hit(-hw) || hit((a ? -hw : hw) + o) || vehMeets(v, c, s, 0, o)) return; v.x -= o * s; v.z += o * c;
}
/* 車身（方向 c, s）向前走 d 米、向旁邊移 w 米會碰到甚麼：null＝走得過，true＝牆或者別的車，否則是那件建造物。直行只查車頭（倒車是車尾）的一排，橫移才查整個輪廓。
   現在已經碰着的點不算（上落斜路後高度變了、路障就築在車旁邊），只有「本來沒碰到、走過去會碰到」才算撞上，所以車不會卡死在原地 */
function vehMeets(v, c, s, d, w = 0) {
  const H = vehProbes(v.kind), P = w ? H.all : H.head, sg = !w && d < 0 ? -1 : 1, nx = v.x + c * d - s * w, nz = v.z + s * d + c * w, y1 = vehFloor(nx, nz, v.y, STEP_UP), y0 = vehFloor(v.x, v.z, v.y, STEP_UP);          // 車身中心在新、舊位置腳下的地面（v.y 是慢慢跟上去的，上坡時會落後）
  for (let i = 0; i < P.length; i += 3) { const l = P[i] * sg, ox = l * c - P[i + 1] * s, oz = l * s + P[i + 1] * c, b = vehBlocked(v, nx + ox, nz + oz, vehProbeY(nx, nz, nx + ox, nz + oz, y1, l), P[i + 2]); if (b && !vehBlocked(v, v.x + ox, v.z + oz, vehProbeY(v.x, v.z, v.x + ox, v.z + oz, y0, l), P[i + 2])) return b; }
  return null;
}
/* 轉到 na 這個方向：車頭一轉，車尾和車側就掃出去。新碰到東西的話，車身向另一側挪開（好像以碰到的一點為軸心），最多挪車角掃過的那麼遠；挪不開就轉不動 */
function vehTurn(v, na) {
  const C = CFG.VEH[v.kind], P = vehProbes(v.kind).all, c0 = Math.cos(v.ang), s0 = Math.sin(v.ang), c = Math.cos(na), s = Math.sin(na), y = vehFloor(v.x, v.z, v.y, STEP_UP), old = [], far = hyp(C.len, C.wid) * 0.6 * Math.abs(na - v.ang) + 0.02;
  const hit = (x, z, c, s, i) => { const px = x + P[i] * c - P[i + 1] * s, pz = z + P[i] * s + P[i + 1] * c; return !!vehBlocked(v, px, pz, vehProbeY(x, z, px, pz, y, P[i]), false); };
  const fresh = (x, z, i) => { if (!hit(x, z, c, s, i)) return false; if (old[i] === undefined) old[i] = hit(v.x, v.z, c0, s0, i); return !old[i]; };
  let l = 0, w = 0, n = 0; for (let i = 0; i < P.length; i += 3) if (fresh(v.x, v.z, i)) { l += Math.sign(P[i]); w += Math.sign(P[i + 1]); n++; }
  for (let i; (i = poleIn(v, C, v.x, v.z, c, s)) >= 0;) { const dx = WD.poles.x[i] - v.x, dz = WD.poles.z[i] - v.z, a = dx * c + dz * s, b = dz * c - dx * s; if (poleBreaks(i, C, Math.abs(v.spd))) { const d = b < 0 ? -1 : 1; poleHit(v, C, i, -s * d, c * d); if (v.dead) return; continue; } l += Math.sign(a); w += Math.sign(b) * 2; n++; break; }
  if (!n) { v.ang = na; return; }
  l = -Math.sign(l); w = -Math.sign(w);
  const free = (a, b) => { const x = v.x + a * c - b * s, z = v.z + a * s + b * c; if (poleIn(v, C, x, z, c, s) >= 0) return false; for (let i = 0; i < P.length; i += 3) if (fresh(x, z, i)) return false; return true; };
  for (const [a, b] of [[0, w], [l * 0.7, w * 0.7], [l, 0]]) { if (!(a || b) || !free(a * far, b * far)) continue;
    let lo = 0, hi = far; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (free(a * m, b * m)) hi = m; else lo = m; }          // 只挪剛剛夠的一點，貼着牆轉彎才不會震
    v.x += (a * c - b * s) * hi; v.z += (a * s + b * c) * hi; v.ang = na; return; }
}
/* 斜斜擦到牆、車或者柱：只有一邊的車角碰到，車頭正中前面還是空的（夾角大約 30 度以內）——車頭向另一邊撥開，順着滑過去；夾角越大，要撥的次數越多，車就慢得越多。
   正面撞上的回傳 false，照樣當作撞車。d＝這一小段想走多遠（倒車是負數） */
function vehGlance(v, C, d, dt) {
  const P = vehProbes(v.kind).head, a = v.ang, x = v.x, z = v.z, c = Math.cos(a), s = Math.sin(a), sg = d < 0 ? -1 : 1, hw = C.wid / 2, y = vehFloor(x, z, v.y, STEP_UP); let w = 0;
  for (let i = 0; i < P.length; i += 3) { const q = P[i + 1], hit = e => { const l = P[i] * sg + e, px = x + l * c - q * s, pz = z + l * s + q * c; return !!vehBlocked(v, px, pz, vehProbeY(x, z, px, pz, y, l), false); };
    if (Math.abs(q) < hw * 0.4) { if (hit(d + sg * hw * 1.1)) return false; } else if (hit(d) && !hit(0)) w += Math.sign(q); }
  const k = poleIn(v, C, x + c * d, z + s * d, c, s); if (k >= 0) { const b = (WD.poles.z[k] - z) * c - (WD.poles.x[k] - x) * s; if (Math.abs(b) < hw * 0.4) return false; w += Math.sign(b) * 9; }
  if (!w) return false;
  /* 由小到大試四個角度，用第一個走得過的；最大的一個仍然走不過，也先撥了再說（呼叫的一方會再試） */
  const m = Math.min(0.045, 2.2 * dt) * clamp(Math.abs(v.spd) / 4, 0.15, 1); let t = 0;
  for (let k = 1; k <= 4; k++) { v.ang = a; v.x = x; v.z = z; vehTurn(v, a - Math.sign(w) * sg * m * k / 4); if (v.dead) return false; if (v.ang === a) break; t = m * k / 4; const c1 = Math.cos(v.ang), s1 = Math.sin(v.ang); if (!vehMeets(v, c1, s1, d) && poleIn(v, C, v.x + c1 * d, v.z + s1 * d, c1, s1) < 0) break; }
  if (v.ang === a) return false;
  v.rub = Math.sign(w); v.rubT = GS.t; v.spd *= 1 - 1.3 * t; if (Math.abs(v.spd) > 4 && GS.t > v.shT) { v.shT = GS.t + 0.4; const p = vehWorld(v, sg * C.len / 2, Math.sign(w) * hw); sfx('clank', p[0], p[1], 0.5); fxSpark(p[0], v.y + 0.6, p[1], 0xffe3a6, 4); }
  return true;
}
function updVehs(dt) {
  GS.vehWait.pol = Math.max(0, GS.vehWait.pol - dt); GS.vehWait.prot = Math.max(0, GS.vehWait.prot - dt);
  for (let vi = GS.vehs.length - 1; vi >= 0; vi--) {
    const v = GS.vehs[vi], C = CFG.VEH[v.kind];
    if (v.dead) { v.respT -= dt; if (v.respT <= 0 && !GS.over && !GS.units.some(u => u.alive && hyp(u.x - v.home[0], u.z - v.home[1]) < 5) && !GS.barrs.some(b => b.type !== 'wreck' && hyp(b.x - v.home[0], b.z - v.home[1]) < 6)) { for (const b of GS.barrs.filter(b => b.type === 'wreck' && (hyp(b.x - v.home[0], b.z - v.home[1]) < 6 || (isTrain() && b === v.wr)))) rmBarr(b); GS.vehs.splice(vi, 1);          /* 新車到了，停車位上的殘骸就拖走 */ addVehicle(v.kind, v.home[0], v.home[1], v.home[2], v.own, v.col); if (v.own === GS.side && !isTrain()) logMsg(L('基地補了一部' + nm(VNAME, v.kind), 'A new ' + nm(VNAME, v.kind) + ' is waiting at base'), 'good'); } continue; }
    const drv = v.drv; let thr = 0, st = 0;
    if (drv) { thr = v.thr; st = v.steer; if (GS.t - v.rubT < 0.1 && Math.sign(st) === v.rub) st = 0; }          // 車側正擦着牆：向牆那邊扭軚沒有用
    if (thr !== 0) { const acc = (Math.sign(thr) !== Math.sign(v.spd) && Math.abs(v.spd) > 0.5) ? C.accel * 2.4 : C.accel; v.spd += thr * acc * dt; } else v.spd *= Math.max(0, 1 - 1.6 * dt);
    v.spd = clamp(v.spd, -C.top * 0.45, C.top); if (Math.abs(v.spd) < 0.05 && thr === 0) v.spd = 0; if (v.tank && Math.abs(v.spd) > 0.3) xRoll(v, dt); else if (Math.abs(v.spd) > 3 && drv) smashLoose(v, C);
    if (st !== 0 && v.spd !== 0) { const sp = v.bump > 0 && thr ? Math.max(Math.abs(v.spd), 1.8) * Math.sign(thr) : v.spd, na = v.ang + st * 1.55 * clamp(sp / 4.5, -1, 1) * dt, hl2 = C.len / 2 - 0.3, at = (x, z) => vehBlocked(v, x, z, vehProbeY(v.x, v.z, x, z, v.y, hl2), true), bl = a => at(v.x + Math.cos(a) * hl2, v.z + Math.sin(a) * hl2) || at(v.x - Math.cos(a) * hl2, v.z - Math.sin(a) * hl2);
      if (!bl(na) || bl(v.ang)) vehTurn(v, na); if (v.dead) continue; }
    if (v.spd !== 0) {
      /* 每次最多走 0.25 米、逐段檢查（車快的時候不會一步跨過窄牆），見 vehMeets */
      const mv = v.spd * dt, ns = Math.max(1, Math.ceil(Math.abs(mv) / 0.25)); let c = Math.cos(v.ang), s = Math.sin(v.ang), blk = null, gl = 0;
      for (let si = 0; si < ns && !blk; si++) { const nx = v.x + c * mv / ns, nz = v.z + s * mv / ns; blk = vehMeets(v, c, s, mv / ns);
        if (!blk && poleRam(v, C, nx, nz, c, s)) blk = true;
        if (blk === true && !v.tank && smashHit(v, C, c * Math.sign(mv), s * Math.sign(mv))) { blk = null; if (v.dead) break; continue; }          // 撞爛了擋路的擺設：下一小段再走
        if (blk && !v.tank && heavyVeh(C) && (blk === true || blk.type === 'wreck') && vehShove(v, C, c, s, mv / ns)) { v.spd = clamp(v.spd, -3, 4); blk = null; }          // 重型車推得開殘骸和停着的車
        if (blk && gl < 2 && (blk === true || blk.type === 'wreck') && Math.abs(v.spd) > 0.2 && vehGlance(v, C, mv / ns, dt)) { gl++; si--; blk = null; c = Math.cos(v.ang); s = Math.sin(v.ang); continue; }          // 只是擦過：車頭撥開了，這一小段再走一次
        if (!blk) { v.x = nx; v.z = nz; } }
      if (blk) { const sp = Math.abs(v.spd); let thru = false;
        if (blk !== true && blk.type) { const d = sp * C.mul * CFG.RAM_K * CFG.RAM_B[C.crush ? 2 : heavyVeh(C) ? 1 : 0] * (blk.type === 'mills' ? 6 : 1); if (blk.type !== 'wreck' && (blk.side !== v.side || (drv && drv.isP && blk.type !== 'rally'))) blk.hp -= v.tank ? 1e9 : d;          /* 玩家開車，哪一方的路障都撞得爛（自己一方的出生點除外）；AI 不會撞爛自己一方的。坦克一撞就爛 */ thru = blk.hp <= 0;
          if (sp > 3 && drv && drv.isP && !thru && blk.type !== 'wreck' && blk.type !== 'rally') { const q = Math.ceil(blk.hp / CFG.BARR[blk.type].hp * 100); logMsg(L(nm(BNAME, blk.type) + '還剩 ' + q + '%：倒車再撞一次，車速越高越有力', nm(BNAME, blk.type) + ': ' + q + '% left. Back up and hit again; speed does the work'), 'warn'); }
          if (sp > 3) { hurtVeh(v, (blk.type === 'brick' ? 30 : blk.type === 'mills' ? 4 : 16) * (thru ? CFG.THRU : 1), blk.own); fxDust(blk.x, blk.y + 0.5, blk.z, 0xb0705a, 8); sfx('crash', v.x, v.z); } }
        else if (drv && drv.isP && [-1, 0, 1].some(k => !inWorld(v.x + (c * (C.len / 2 + 0.9) - s * k * C.wid / 2) * Math.sign(v.spd), v.z + (s * (C.len / 2 + 0.9) + c * k * C.wid / 2) * Math.sign(v.spd)))) { /* 玩家開到戰場邊界：只是停下來，不算撞車 */ }
        else if (sp > 5) { const k = vehRam(v, C, sp); thru = k > 0.5; hurtVeh(v, sp * 2.2 * (k ? 2 - 2 * k : 1), null); sfx('crash', v.x, v.z); if (drv && drv.isP) GS.shake = 0.5; }
        v.spd *= thru ? (heavyVeh(C) ? 0.8 : 0.55) : -0.22; v.bump = 0.4; }          // 撞爛了就衝過去，撞不爛就彈回來
      vehEase(v, C);
      /* 撞人：算這部車現在是誰的（見 vehBy、vehSide） */
      if (Math.abs(v.spd) > 2.6) for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { if (!u.alive || mate(u, vehSide(v)) || u.veh || u.rope) continue; if (Math.abs(u.y - v.y) > 1.6) continue; const l = vehLocal(v, u.x, u.z), l0 = l[0], l1 = l[1]; if (Math.abs(l0) > C.len / 2 + 0.35 || Math.abs(l1) > C.wid / 2 + 0.35) continue;
          const last = v.hit.get(u.id) || -9; if (GS.t - last < 1) continue; v.hit.set(u.id, GS.t); const d = Math.abs(v.spd) * C.mul * CFG.RAM_K; hurt(u, d, vehBy(v), { type: 'ram', wpn: v.kind }); sfx('crash', v.x, v.z, 0.8);
          const side = l1 >= 0 ? 1 : -1, p = vehWorld(v, l0, side * (C.wid / 2 + 0.7)); knockAside(u, p[0], p[1]); v.spd *= 0.86; }
    }
    v.bump = Math.max(0, v.bump - dt);
    const fc = floorAt(v.x, v.z, v.y + 0.3); let ff = floorAt(v.x + Math.cos(v.ang) * 1.6, v.z + Math.sin(v.ang) * 1.6, v.y + 0.3), fb = floorAt(v.x - Math.cos(v.ang) * 1.6, v.z - Math.sin(v.ang) * 1.6, v.y + 0.3);
    if (Math.abs(ff - fc) > 1.5) ff = fc; if (Math.abs(fb - fc) > 1.5) fb = fc;                       // 車頭／車尾伸出橋邊時不要跟著掉下去
    const ty = Math.max(fc, (ff + fb) / 2) + (v.tank ? xOver(v) : 0); v.y = Math.abs(v.y - ty) > 2.5 ? ty : clamp(lerp(v.y, ty, Math.min(1, dt * 10)), ty - 0.2, ty + 0.5); v.pit = lerp(v.pit, Math.atan2(ff - fb, 3.2) + (v.tank ? v.climb : 0), Math.min(1, dt * 8));          // 慢慢跟上地面的高度，但不可以落後太多：車快、路斜的時候，落後半米，前面的斜路就會給當成牆
    v.mesh.position.set(v.x, v.y, v.z); v.mesh.rotation.set(0, -v.ang, v.pit, 'YXZ'); if (v.gun) { if (C.mg) xMgTick(v, dt); else jetTick(v, dt); }
    const on = v.drv; if (on) { if (!on.alive) leaveSeat(on); else { on.x = v.x; on.z = v.z; on.y = v.y + 0.4; on.spd = 0; } }      // 重新讀一次：這一步裡車可能剛被撞毀，司機已經下了車
    if (v.hp < v.max * 0.4) { v.em += dt; if (v.em > 0.14) { v.em = 0; fx(0, v.x + Math.cos(v.ang) * 1.5, v.y + 1.4, v.z + Math.sin(v.ang) * 1.5, 0, 1.6, 0, 1.6, 0.5, 2.4, 0x2b2927, 0.45); } }
  }
}

/* ---------- 水炮（水炮車車頂；數值見 CFG.JET） ----------
   炮塔慢慢轉向司機指的地方（玩家：見 jetAim；AI：見 aiJet）。水是一粒接一粒射出來的（v.jq，由舊到新）：由炮口出發，越飛越慢、越跌越快，碰到地面、牆、擋子彈的建造物、車或者對方的人就落下。
   所以開水時水柱由炮口一路伸長，關水之後最後射出的一截飛完才沒有；炮塔轉動時，水柱會甩出弧形。
   效果在每一粒水落下的地方結算：附近的對方被沖開、走不快，火被撲熄。 */
const _jd = new THREE.Vector3(), _jp = new Float64Array(3), jetHue = () => DLC.on ? 0x3f7df0 : 0xf2f8fc;          // jetHue：水花的顏色
/* 炮管轉軸的世界座標（車在斜坡上會跟着車身仰起、俯低） */
function jetPivot(v) { const c = Math.cos(v.pit), s = Math.sin(v.pit), w = vehWorld(v, JGUN.x * c - JGUN.y * s, 0); _jp[0] = w[0]; _jp[1] = v.y + JGUN.x * s + JGUN.y * c; _jp[2] = w[1]; return _jp; }
/* 以仰角 th 射出的水，離炮口水平 d 米時比炮口高多少；飛不到那麼遠就是 -1e9 */
function jetRise(th, d) { const J = CFG.JET, vx = J.speed * Math.cos(th), q = 1 - J.drag * d / vx; return q < 0.02 ? -1e9 : (J.speed * Math.sin(th) + J.grav / J.drag) * d / vx + J.grav / (J.drag * J.drag) * Math.log(q); }
/* 要噴中離轉軸水平 d 米、高 h 米的一點，炮管要抬多高（取較平的一個角度）；噴不到就取最接近的 */
function jetPitch(d, h) {
  const J = CFG.JET, f = a => JGUN.l * Math.sin(a) + jetRise(a, Math.max(0.5, d - JGUN.l * Math.cos(a))) - h; let a = J.down, ba = a, by = f(a); if (by >= 0) return a;
  for (let b = a + 0.05; b < J.up + 0.05; b += 0.05) { const e = Math.min(b, J.up), y = f(e); if (y >= 0) { let hi = e; for (let k = 0; k < 7; k++) { const m = (a + hi) / 2; if (f(m) < 0) a = m; else hi = m; } return hi; } if (y > by) { by = y; ba = e; } a = e; }
  return ba;
}
/* 水由炮口飛到水平 d 米外要多少秒 */
const jetTime = (th, d) => { const J = CFG.JET, q = 1 - J.drag * Math.max(0, d - JGUN.l) / (J.speed * Math.cos(th)); return q < 0.02 ? 4 : -Math.log(q) / J.drag; };
/* 玩家：畫面正中望着的那一點就是落點——方向對過去，仰角按距離算（望向天空就噴到最遠） */
function jetAim(v) {
  const cam = G3.camera.position, p = jetPivot(v), px = p[0], py = p[1], pz = p[2]; G3.camera.getWorldDirection(_jd);
  const d = rayHit(cam.x, cam.y, cam.z, _jd.x, _jd.y, _jd.z, 120), tx = cam.x + _jd.x * d, ty = cam.y + _jd.y * d, tz = cam.z + _jd.z * d;
  v.aimA = Math.atan2(tz - pz, tx - px); v.aimP = jetPitch(clamp(hyp(tx - px, tz - pz), 4, CFG.JET.range), Math.min(ty, py + 9) - py);
}
function jetTick(v, dt) {
  const J = CFG.JET, drv = v.drv, calm = !!(GS.sb && GS.sb.calm), Q = v.jq;
  if (!drv) v.jet = false; else { if (drv.isP) jetAim(v); else aiJet(v, calm, dt); v.tur += clamp(angDiff(v.aimA, v.tur), -J.turn * dt, J.turn * dt); v.tp += clamp(clamp(v.aimP, J.down, J.up) - v.tp, -J.turn * 0.6 * dt, J.turn * 0.6 * dt); }
  v.gun.rotation.y = v.ang - v.tur; v.gun.children[0].rotation.z = v.tp - v.pit * Math.cos(v.tur - v.ang);
  if (v.water <= 0) v.dry = true; else if (v.water >= J.prime) v.dry = false;
  const on = v.jon = !!drv && v.jet && !v.dry; v.water = on ? Math.max(0, v.water - dt / J.tank) : Math.min(1, v.water + dt * J.fill / J.tank);
  jetFly(v, dt, calm); if (!on) { if (v.jt < J.step) v.jn++; v.jt = J.step; return; }          // 關了水：編號跳過一個，下一次噴的水不會和這一次的連起來
  const p = jetPivot(v), cp = Math.cos(v.tp), dx = Math.cos(v.tur) * cp, dy = Math.sin(v.tp), dz = Math.sin(v.tur) * cp, x = p[0] + dx * JGUN.l, y = p[1] + dy * JGUN.l, z = p[2] + dz * JGUN.l;
  for (v.jt += dt; v.jt >= J.step; v.jt -= J.step) { const a = v.jt - J.step, s = J.speed; Q.push({ x: x + dx * s * a, y: y + dy * s * a, z: z + dz * s * a, vx: dx * s, vy: dy * s, vz: dz * s, n: ++v.jn, t: GS.t - a, own: drv, side: v.side }); }          // a：這一粒在這一步之內已經飛了多久
  for (let k = 0, n = Math.max(1, Math.round(2 * FX.rate)); k < n; k++) { const s = J.speed * rnd(0.75, 1); fx(0, x, y, z, dx * s + rnd(-1, 1), dy * s + rnd(-0.8, 0.8), dz * s + rnd(-1, 1), rnd(0.35, 0.7), 0.3, 1.2, jetHue(), 0.5, 9, 0.6); }
}
/* 空中的水飛一步 */
function jetFly(v, dt, calm) {
  const J = CFG.JET, Q = v.jq, f = Math.exp(-J.drag * dt), a = (1 - f) / J.drag, w = J.grav / J.drag; if (!Q.length) return; let j = 0;
  for (let i = 0; i < Q.length; i++) { const q = Q[i], nx = q.x + q.vx * a, ny = q.y + (q.vy + w) * a - w * dt, nz = q.z + q.vz * a, mx = (q.x + nx) / 2, my = (q.y + ny) / 2, mz = (q.z + nz) / 2; let hit = !inWorld(nx, nz) || solidAt(mx, my, mz) || solidAt(nx, ny, nz);
    if (!hit) for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.blockP && ny > b.y - 0.1 && ny < b.y + b.h && barrDist(b, nx, nz) < b.r) { hit = true; break; }
    if (!hit) for (let o$i = 0, o$a = GS.vehs, o; (o = o$a[o$i]); o$i++) { if (o === v || o.dead) continue; const C = CFG.VEH[o.kind]; if (ny < o.y || ny > o.y + C.hgt || Math.abs(nx - o.x) > C.len || Math.abs(nz - o.z) > C.len) continue; const l = vehLocal(o, nx, nz); if (Math.abs(l[0]) < C.len / 2 && Math.abs(l[1]) < C.wid / 2) { hit = true; break; } }
    if (!hit) for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (!e.alive || e.veh || mate(e, q.side)) continue; const ex = nx - e.x, ez = nz - e.z; if (ex * ex + ez * ez < 0.5 && ny > e.y - 0.1 && ny < e.y + hitTop(e)) { hit = true; break; } }
    if (hit) { jetSplash(v, q, calm); continue; }
    q.x = nx; q.y = ny; q.z = nz; q.vx *= f; q.vy = (q.vy + w) * f - w; q.vz *= f; if (q.y > v.y - 60) Q[j++] = q; }
  Q.length = j;
  if (j && Math.random() < 20 * dt * FX.rate) { const q = Q[(Math.random() * j) | 0]; fx(0, q.x, q.y, q.z, q.vx * 0.6 + rnd(-0.6, 0.6), q.vy * 0.5, q.vz * 0.6 + rnd(-0.6, 0.6), rnd(0.4, 0.8), 0.3, 1.5, jetHue(), 0.35, 5, 0.6); }          // 沿途散出來的水氣
}
/* 一粒水落在 (q.x, q.y, q.z) */
function jetSplash(v, q, calm) {
  const J = CFG.JET, T = J.step, x = q.x, y = q.y, z = q.z, h = v.jh, l = hyp(q.vx, q.vz) || 1, c = q.vx / l, s = q.vz / l; h.x = x; h.y = y; h.z = z; h.n = q.n; h.t = q.t; h.at = GS.t;
  for (let k = 0, n = Math.max(1, Math.round(5 * FX.rate)); k < n; k++) fx(0, x + rnd(-0.6, 0.6), y + 0.2, z + rnd(-0.6, 0.6), rnd(-3, 3), rnd(1, 4), rnd(-3, 3), rnd(0.5, 0.9), 0.5, 1.8, jetHue(), 0.5, 6, 0.6);
  if (DLC.on) return xSplash(q, calm);          // 20XX：藍色水劑，另一套效果
  let hit = false; if (!calm) for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) { if (!e.alive || e.veh || e.rope || mate(e, q.side)) continue; const d = hyp(e.x - x, e.z - z); if (d > J.r || Math.abs(e.y - y) > 2.6) continue;
    if (hurt(e, J.dps * T, q.own, { type: 'jet', fx: c, fz: s, wpn: 'jet' }) > 0) hit = true; if (!e.alive) continue; e.wet = 0.9; e.stam = Math.max(0, e.stam - J.stam * T);
    if (!e.dummy && !e.cata) shove(e, e.x + c * J.push * T, e.z + s * J.push * T); }
  if (hit && q.own && q.own.isP) hitPulse(false);
  let steam = false;
  for (let i = GS.zones.length - 1; i >= 0; i--) { const o = GS.zones[i]; if (o.type !== 'fire' || o.env || o.off > GS.t || hyp(o.x - x, o.z - z) > J.r + o.r * 0.7 || Math.abs(o.y - y) > 3) continue; steam = true; o.t += J.douse * T; if (o.keep && o.t >= o.dur) { o.t = 1; o.off = GS.t + 9; } }
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'fire' && hyp(b.x - x, b.z - z) < J.r + b.r && Math.abs(b.y - y) < 3) { steam = true; b.hp -= CFG.BARR.fire.hp * T / 1.6; }
  if (steam) { fx(0, x + rnd(-1.5, 1.5), y + 0.4, z + rnd(-1.5, 1.5), rnd(-0.6, 0.6), rnd(1.5, 3), rnd(-0.6, 0.6), rnd(0.8, 1.4), 0.8, 2.6, 0xf2f2f2, 0.45, 0, 0.8); if (Math.random() < 0.08) sfx('hiss', x, z, 0.6); }
}
/* ---------- 佔領／計分 ---------- */
function updObjective(dt) {
  if (GS.over || GS.mode === 'train') return;
  if (GS.mode === 'op') return updOperation(dt);
  if (GS.mode === 'cap') {
    const cp = GS.D.cp, A = GS.D.attacker; let att = 0, def = 0; if (tourTick(dt)) return;
    for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { if (!u.alive || u.veh || Math.abs(u.y - GS.cpY) > 4.5) continue; if (hyp(u.x - cp.x, u.z - cp.z) < cp.r) { if (u.side === A) att++; else def++; } }
    GS.att = att; GS.def = def; const rate = att > 0 ? att / (att + def) * (def > 0 ? CFG.CONTEST : 1) : 0; GS.capRate = rate; GS.cap += rate * dt;       // 雙方都在點內：進度按進攻方所佔的人數比例計
    if (rate > 0 && PL.alive && PL.side === A && hyp(PL.x - cp.x, PL.z - cp.z) < cp.r) GS.stats.capT += dt;
    if (GS.cap >= GS.capHold) return tourNext(A);
    GS.tLeft -= dt; if (GS.tLeft <= 0) { GS.tLeft = 0; GS.otT = (GS.otT || 0) + dt;                 // 加時：點內還有進攻方就繼續，最多 45 秒
      if (att > 0 && GS.otT < CFG.OVERTIME) { if (!GS.overtime) { GS.overtime = true; toast(L('加時', 'OVERTIME'), L('佔領點內仍有進攻方（最多 ' + CFG.OVERTIME + ' 秒）', 'Attackers still on the point (up to ' + CFG.OVERTIME + ' s)')); } } else return tourNext(other(A)); }
  }
}
/* ---------- 沙盒的據點：沿行動模式的路線，一個接一個開放，每個限時。攻方佔到得一分，守方守得住得一分；全部打完，分數高的一方勝。
   平手就看最後一個據點落在誰手上。
   換據點時畫面不切、沒有人被搬走：場上的人自己走（或開車）去下一個據點，倒下的人在新據點那邊的出生位置出現。
   新據點要等玩家走到附近才開始倒數開放（見 gateStart）——不然兩邊都還在路上，時間已經在跑，守方甚麼都不用做就守住了。 ---------- */
/* 路線：行動模式每個防區的據點，按同一個次序（一個防區有兩個據點的，先 A 後 B），不分戰場。雙方的出生位置是那個防區配給這個據點的一對；
   車位跟防區走，沒有另列的沿用之前的。 */
function tourRoute(id) {
  const O = OPS[id], A = O.att, B = other(A), R = []; let veh = MAPS[id] && MAPS[id].design.veh;          // 選圖畫面只要據點的名稱和位置，那時候地圖可能還未載入
  for (const S of O.S) { if (S.veh) veh = S.veh; const two = S.o.length > 1;
    S.o.forEach((q, j) => { const c = { x: q[0], z: q[1], r: q[2], zh: q[3], en: q[4], up: q[6], veh }; c[A] = two ? [S.att[j]] : S.att; c[B] = two ? [S.def[j]] : S.tdef || S.def; R.push(c); }); }          // tdef＝這個據點在沙盒裡，守方由另外的位置出發
  return R;
}
/* 新據點的閘（CFG.OPEN）：wait＝還在等玩家走過來；cd＝開放前的倒數；cap＝最多再等幾秒。d＝換據點那一刻玩家離新據點的路程 */
function gateStart(d) { const K = CFG.OPEN; return { wait: true, cd: K.cd, cap: clamp(d / K.v + K.pad, 30, K.max) }; }
/* 每一步。near＝玩家離最近一個新據點的邊緣有多遠；cps＝新據點（一個或兩個）。回傳 true＝這一步開放了 */
function gateTick(G, dt, near, cps) { const K = CFG.OPEN; if (G.wait) { G.cap -= dt; if (G.cap <= 0 || (PL.alive && near < K.r && gateCrowd(cps))) G.wait = false; return false; } return (G.cd -= dt) <= 0; }
/* 雙方是不是都到了據點附近（見 CFG.OPEN）：各自要到了 share 那麼多的人，起碼 need 個（人少就按活着的人數算）；
   有兩個據點的防區，攻方每個據點附近都要有人（each 個），不可以全擠在其中一個 */
const _one = [null], _gn = [0, 0];
function gateCrowd(cps) {
  const K = CFG.OPEN, A = GS.D.attacker; let na = 0, nd = 0, aa = 0, ad = 0; _gn[0] = _gn[1] = 0;
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { if (!u.alive || u.dummy) continue; const att = u.side === A; let hit = false; if (att) aa++; else ad++;
    for (let k = 0; k < cps.length; k++) { const c = cps[k].cp || cps[k]; if (hyp(u.x - c.x, u.z - c.z) < c.r + K.r) { hit = true; if (att) _gn[k]++; } }
    if (hit) { if (att) na++; else nd++; } }
  for (let k = 0; k < cps.length && cps.length > 1; k++) if (_gn[k] < Math.min(K.each, aa / 4)) return false;
  return na >= Math.min(aa, Math.max(K.need, aa * K.share)) && nd >= Math.min(ad, Math.max(K.need, ad * K.share));
}
/* 換了據點：太遠的 AI 過幾秒直接重新部署（CFG.OPEN.hop）。far(u)＝這個人沿路離他要去的據點多少米。回傳有多少人在等 */
function hopStart(far) { let n = 0; for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { const A = u.ai; if (!A || !u.alive || u.dummy) continue; A.hop = !u.veh && far(u) > CFG.OPEN.hop ? rnd(1.5, 9) : 0; if (A.hop) n++; } return n; }
function hopTick(dt, far) { let n = 0;
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { const A = u.ai; if (!A || !(A.hop > 0)) continue; if (!u.alive || u.veh || (GS.op && opNoSpawn(u))) { A.hop = 0; continue; }            // 倒下了（自然在新基地出現）、上了車，或者這一方已經沒有增援
    n++; if ((A.hop -= dt) > 0) continue; if ((PL.alive && hyp(PL.x - u.x, PL.z - u.z) < 120) || A.nearD < 30) { A.hop = 1.5; continue; }            // 玩家看得見，或者正在交手：遲些再說
    A.hop = 0; n--; if (far(u) < CFG.OPEN.hop * 0.6) continue;            // 已經走近了
    if (u.cata) { u.cata.crew = null; u.cata = null; } u.alive = false; u.deadT = 7; u.hp = 0; u.busy = 0; u.heal = 0; u.swing = null; u.guard = false; u.draw = 0; u.wind = 0; u.respT = rnd(3, 7); }
  return n; }
function tourAim(D, c) { D.cp = { x: c.x, z: c.z, r: c.r, zh: c.zh, en: c.en, up: c.up }; D.spawn = { prot: c.prot, pol: c.pol }; D.veh = c.veh; }
/* 沙盒可以調每個據點的時限（pace＝倍數；0＝不限時，攻方拿下才換）。要累計佔領的秒數跟着時限按比例加減，雙方的機會才不變 */
const tourPace = sb => sb && sb.pace >= 0 ? sb.pace : 1, tourTime = (id, sb) => tourPace(sb) ? Math.round(CFG.TOUR.t[id] * tourPace(sb)) : Infinity, tourHold = (id, i, sb) => Math.max(3, Math.round(CFG.TOUR.hold[id][i] * (tourPace(sb) || 1)));
function tourNext(w) {
  const T = GS.tour, D = GS.D, P = T.pts, from = D.cp; P[w]++;
  if (T.i >= D.cps.length - 1) return endMatch(P.prot !== P.pol ? (P.prot > P.pol ? 'prot' : 'pol') : w);
  const c = D.cps[++T.i]; tourAim(D, c); if (barrsRetire([c])) logMsg(L('戰線移動：出生點要重新建；留在後面的工事不再佔建造名額，離得遠的已經清走', 'The line has moved: rally points must be rebuilt; what you built behind it no longer counts against your limits, and anything far back is gone'), 'warn');
  fieldSetup(from); tourPre();
  const pd = PL.alive ? tourFar(PL) : 1e9; T.gate = gateStart(pd < 1e8 ? pd : hyp(from.x - c.x, from.z - c.z));
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { const A = u.ai; if (!A || !u.alive || u.dummy) continue;            // AI 改去新據點：崗位、路線、手上的工作全部重來
    A.hold = null; A.path = null; A.pathX = 1e9; A.pathT = 0; A.pathFail = 0; A.pi = 0; if (A.job && A.job.k !== 'drive') A.job = null; A.post = u.side !== D.attacker ? pickPost(u) : null; }
  T.hop = hopStart(tourFar);
  GS.cap = GS.capRate = 0; GS.att = GS.def = 0; GS.capHold = tourHold(GS.id, T.i, GS.sb); GS.tLeft = tourTime(GS.id, GS.sb); GS.overtime = false; GS.otT = 0;
  onTourNext(from, w, pd);
}
/* 沿路離現在這個據點多少米（到不了＝1e9） */
function tourFar(u) { const F = GS.F.cp, n = nodeAt(u.x, u.z, u.y); return n >= 0 && F[n] < 1e8 ? F[n] * NAVC : 1e9; }
/* 換據點那一刻如果才建流場，畫面會停大半秒。所以趁這個據點還在打，把下一個據點的三個流場（雙方的出生位置、據點）逐個先建好，每一步只做一兩毫秒。
   行車流場換了據點之後才開工，同樣分幾步做；建好之前，AI 的車照舊開往上一個據點。 */
function tourPre() { const T = GS.tour, c = GS.D.cps[T.i + 1], P = q => ({ x: q[0], z: q[1], up: q[3] }); T.pre = c ? { i: T.i + 1, k: 0, jobs: [flowBegin(c.pol.map(P)), flowBegin(c.prot.map(P)), flowBegin([{ x: c.x, z: c.z, up: c.up }])] } : null; }
/* 每一步：流場的預備工作；離新據點太遠的 AI 輪流回基地（見 hopStart）；新據點的閘。回傳 true＝據點還未開放 */
function tourTick(dt) { const T = GS.tour, p = T.pre;
  if (T.late) { if (flowRun(T.late, 1.5)) { GS.FV = T.late.D; T.late = null; } }
  else if (p && p.k < p.jobs.length && flowRun(p.jobs[p.k], 1.5)) p.k++;
  if (T.hop > 0) T.hop = hopTick(dt, tourFar);
  if (T.gate) { _one[0] = GS.D.cp; } if (T.gate && gateTick(T.gate, dt, hyp(PL.x - GS.D.cp.x, PL.z - GS.D.cp.z) - GS.D.cp.r, _one)) { T.gate = null; onTourOpen(); }
  return !!T.gate; }
/* 樹幹、街燈柱把人推出去。正面頂上去的話往旁邊帶一點（單雙數的人各走一邊），不會頂着樹原地踏步 */
function polePush(u) {
  const P = WD.poles; if (!P.n) return; const c = POLE.cell, x0 = Math.max(0, ((u.x - 0.8) / c) | 0), x1 = Math.min(P.GW - 1, ((u.x + 0.8) / c) | 0), z0 = Math.max(0, ((u.z - 0.8) / c) | 0), z1 = Math.min(P.GH - 1, ((u.z + 0.8) / c) | 0);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) for (let i = P.head[cz * P.GW + cx]; i >= 0; i = P.next[i]) { if (P.st[i] || u.y < P.y[i] - 1.9 || u.y > P.y[i] + P.h[i]) continue;
    const rr = P.r[i] + BODY_R; let dx = u.x - P.x[i], dz = u.z - P.z[i], d = hyp(dx, dz); if (d >= rr) continue; if (d < 0.01) { dx = Math.cos(u.ang + 1.57); dz = Math.sin(u.ang + 1.57); d = 1; }
    const k = (u.id & 1 ? 1 : -1) * 0.04, nx = P.x[i] + dx / d * rr - dz / d * k, nz = P.z[i] + dz / d * rr + dx / d * k; shove(u, nx, nz); }
}
/* ---------- 單位逐幀更新（玩家與 AI 共用） ---------- */
/* 爬到 (x, y, z)：大約半秒至一秒，和游繩落地用同一個狀態（u.rope），期間做不到別的事 */
function climbTo(u, x, y, z) { const d = hyp(x - u.x, z - u.z); u.rope = { t: 0, x0: u.x, z0: u.z, y0: u.y, x1: x, z1: z, y1: y, T: 0.3 + d * 0.12, up: 0.8 + d * 0.1 }; }
/* 給車撞到一旁：四分一秒飛過去；已經倒下的只是移開。那裡站不下人就留在原地 */
function knockAside(u, x, z) {
  if (!u.alive || u.boss || !(u.isP || u.ai)) { shove(u, x, z); return; } const y = floorAt(x, z, u.y + 0.5, true); if (bodyHits(x, z, u.y, BODY_R) || u.y - y > 2.2 || y - u.y > STEP_UP) return;
  climbTo(u, x, y, z); u.rope.T = 0.26; u.rope.up = 0.3;
}
/* 被車夾住、推不出去（兩部車貼着停、車把人逼到牆邊）：移到最近站得下的位置，遠過一步的就爬過去 */
function unwedge(u) {
  for (let r = 0.6; r <= 8; r += 0.6) for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, x = u.x + Math.cos(a) * r, z = u.z + Math.sin(a) * r; if (!inWorld(x, z)) continue;
    const y = floorAt(x, z, u.y + 0.5, true); if (Math.abs(y - u.y) < 1.6 && spotClear(x, z, y, null)) { if (r > 1.2 && (u.isP || u.ai) && !u.boss) climbTo(u, x, y, z); else { u.x = x; u.z = z; u.y = y; u.vy = 0; } return; } }
}
function unitPhys(u, vx, vz, dt) {
  const ox = u.x, oz = u.z; let wedged = false;
  if (vx || vz) moveBody(u, vx * dt, vz * dt, BODY_R, !footed(u));
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) { if (!b.blockU || Math.abs(b.y - u.y) > 2) continue; const rr = b.r + 0.38; let qx = b.x, qz = b.z;
    if (b.hl) { const c = Math.cos(b.ang), s = Math.sin(b.ang), t = clamp(-(u.x - b.x) * s + (u.z - b.z) * c, -b.hl, b.hl); qx = b.x - s * t; qz = b.z + c * t; }
    const dx = u.x - qx, dz = u.z - qz, d = hyp(dx, dz); if (d < rr && d > 0.005) { const q = d < rr * 0.45 ? Math.min(rr, d + 6 * dt) : rr; shove(u, qx + dx / d * q, qz + dz / d * q); } }          // 陷得深的（擠在殘骸和橋欄之間）慢慢滑出來，不會一下子彈開
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead || Math.abs(v.y - u.y) > 2) continue; const C = CFG.VEH[v.kind], ex = u.x - v.x, ez = u.z - v.z, er = (C.len + C.wid) * 0.5 + 0.8; if (ex * ex + ez * ez > er * er) continue;      // 遠的車不用細算
    const l = vehLocal(v, u.x, u.z), R = BODY_R + 0.3, ix = C.len / 2 - 0.3, iz = C.wid / 2 - 0.3; let l0 = l[0], l1 = l[1]; const qx = clamp(l0, -ix, ix), qz = clamp(l1, -iz, iz), d = hyp(l0 - qx, l1 - qz); if (d >= R) continue;          // 車角是半徑 0.3 米的圓角：人擦着車角會順着滑過去
    if (d > 0.01) { l0 = qx + (l0 - qx) / d * R; l1 = qz + (l1 - qz) / d * R; } else if (ix - Math.abs(l0) < iz - Math.abs(l1)) l0 = l0 < 0 ? -ix - R : ix + R; else l1 = l1 < 0 ? -iz - R : iz + R; const p = vehWorld(v, l0, l1); shove(u, p[0], p[1]); if (u.x !== p[0] || u.z !== p[1]) wedged = true; }
  if (wedged && u.onG) unwedge(u);
  polePush(u); bodyFree(u);
  const f = floorAt(u.x, u.z, u.y, true);
  if (u.y > f + 0.03 || u.vy > 0) { u.vy -= 17 * dt; u.y += u.vy * dt; if (u.y <= f) { if (u.vy < -11) hurt(u, (-u.vy - 11) * 9, null, { type: 'crash', wpn: 'fall' }); u.y = f; u.vy = 0; u.onG = true; } else u.onG = false; }
  else { u.y = f; u.vy = 0; u.onG = true; }
  const idt = 1 / Math.max(dt, 1e-4), sp = hyp(u.x - ox, u.z - oz) * idt; u.vx = (u.x - ox) * idt; u.vz = (u.z - oz) * idt; u.spd = lerp(u.spd, sp, Math.min(1, dt * 12)); u.walk += u.spd * dt * 1.9;
}
function unitTick(u, dt) {
  if (!u.alive) { u.deadT += dt; if (u.deadT < 3) { const f = floorAt(u.x, u.z, u.y, true); if (u.y > f + 0.01) { u.vy -= 17 * dt; u.y = Math.max(f, u.y + u.vy * dt); } else u.vy = 0; }          // 在半空倒下的，跌到地上
    if (!GS.over && !(GS.op && opNoSpawn(u))) { u.respT -= dt; if (u.respT <= 0) spawnUnit(u); } return; }
  u.inv = Math.max(0, u.inv - dt); u.atkT += dt; u.bCd = Math.max(0, u.bCd - dt); u.wet = Math.max(0, u.wet - dt); u.sting = Math.max(0, u.sting - dt); u.slip = Math.max(0, u.slip - dt); u.spr = Math.max(0, u.spr - dt);
  if (u.veh || u.cata || u.rope) u.st = u.stK = 0; else { const d = u.st - u.stK, r = CFG.STANCE.rate * dt; u.stK = Math.abs(d) <= r ? u.st : u.stK + Math.sign(d) * r; }
  if (u.foot > 0) u.foot -= dt;
  if (u.trip > 0) { u.trip = Math.max(0, u.trip - dt); if (u.trip <= 0) u.foot = CFG.TRIP.foot; const k = Math.max(0, 1 - dt * 5); u.slX *= k; u.slZ *= k; if (!u.dummy) unitPhys(u, u.slX, u.slZ, dt); }
  if (u.heal > 0) medTick(u, dt);
  if (u.regN > 0 && (u.regT -= dt) <= 0) { u.regT += CFG.MED.every; u.regN--; u.hp = Math.min(maxHp(u), u.hp + CFG.MED.heal[1]); }
  if (u.cones < 1) { u.coneT += dt; if (u.coneT >= CFG.CONE_REFILL) { u.cones = 1; u.coneT = 0; } }
  for (const wn in u.w) { const ws = u.w[wn], W = CFG.W[wn]; if (W.load) { ws.cd = Math.max(-dt, ws.cd - dt); xLoadTick(u, wn, ws, W, dt); continue; } ws.cd = Math.max(0, ws.cd - dt);
    if (ws.rel > 0 && u.cur === wn && u.busy <= 0) { const K = relK(W), e0 = ws.relT - ws.rel; ws.rel -= dt; const e1 = ws.relT - ws.rel, tE = K.in + ws.relN * K.shell, dn = clamp(Math.floor((e1 - K.in) / K.shell + 0.5), 0, ws.relN);   // 換了別的武器就暫停，換回來再繼續
      if (ws.relM + dn > ws.mag) { const m0 = ws.mag; ws.mag = ws.relM + dn; if (((ws.mag / K.every) | 0) > ((m0 / K.every) | 0)) sfx(K.tick, u.x, u.z, u.isP ? 0.9 : 0.45); }
      if (e0 < tE + 0.05 && e1 >= tE + 0.05) sfx(K.end, u.x, u.z, u.isP ? 0.9 : 0.45);
      if (ws.rel <= 0) { ws.rel = 0; ws.mag = ws.relM + ws.relN; } }
    if (W.refill && ws.mag < W.mag) { ws.ref += dt; if (ws.ref >= W.refill) { ws.ref = 0; ws.mag++; } }
    if (W.spray && u.spr <= 0 && ws.tank < 1) { ws.tank = Math.min(1, ws.tank + dt / W.fill); if (ws.tank > 0.3) ws.dry = false; } }
  if (!u.swing && u.atkT > 0.6 && !u.sprint) u.stam = Math.min(CFG.STAM.max, u.stam + CFG.STAM.regen * dt);
  if (u.isP && GS.sb && GS.sb.ammo) { u.stam = CFG.STAM.max; u.med = CFG.MED.n; for (const k in u.w) { if (CFG.W[k].mag) u.w[k].mag = CFG.W[k].mag; u.w[k].tank = 1; u.w[k].dry = false; } if (u.veh && u.veh.gun) { u.veh.water = 1; u.veh.dry = false; } }            // 沙盒的「用不完」：體力、彈藥、急救包、水炮的水
  if (!u.isP && u.atkT > (CFG.W[u.cur].load ? 2.2 : 0.7) && u.spr <= 0 && u.cur !== ROLE[u.role].prim && u.busy <= 0) u.cur = ROLE[u.role].prim;          // 換回主武器；拿着手槍（20XX）會多等一陣
  if (!u.isP && u.atkT > 4 && !GS.over) { const cw = CFG.W[u.cur], cs = u.w[u.cur]; if (cw.reload && !cw.load && cs.rel <= 0 && cs.mag < cw.mag) startReload(cs, cw); }      // 機器人：幾秒沒開火就把彈倉（彈斗）補滿
  if (u.swing) { u.swing.t -= dt; if (u.swing.t <= 0) { const wn = u.swing.wn; u.swing = null; meleeHit(u, wn); } }
  if (u.rope) { const r = u.rope; r.t += dt; const k = Math.min(1, r.t / (r.T || 1.3)); u.x = lerp(r.x0, r.x1, k); u.z = lerp(r.z0, r.z1, k); u.y = r.T ? lerp(r.y0, r.y1, k) + Math.sin(k * Math.PI) * r.up : lerp(r.y0, r.y1, k * k);          // 游繩落地；有 T 的是爬過去（見 climbTo）
    if (k >= 1) { u.rope = null; u.vy = 0; } }
  /* 動作用的平滑量 */
  const aim = u.spr > 0 || (u.isP ? CAM.ads > 0.3 || u.atkT < 1.2 || u.draw > 0 || u.wind > 0 : (u.ai && u.ai.see && u.ai.tgt) || u.atkT < 1.4);
  u.aimK = lerp(u.aimK, aim ? 1 : 0, Math.min(1, dt * 9)); u.guardK = lerp(u.guardK, u.guard ? 1 : 0, Math.min(1, dt * 10));
  if (!u.isP) { const wn = u.cur; if ((wn === 'bow' || wn === 'slingshot') && u.ai && u.ai.see) { const ws = u.w[wn]; u.draw = ws ? clamp(1 - ws.cd / (wn === 'bow' ? CFG.W.bow.drawT : 0.28), 0, 1) : 0; } else u.draw = 0; }
  /* 訓練場來回走動的假人：位置跟着時間沿一條直線來回（m＝[起點 x, z, 終點 x, z, 快慢, 停了多久]）。前面半米給車或者路障擋住就掉頭，走餘下的一段；
     連身後也擋住（車就停在他要走的位置上）就原地等，時間跟着停。被擠離了路線就走回去，不會一步跳回原位（剛出場離得遠，才直接到位） */
  if (u.dummy && u.dummy.move) { const m = u.dummy.move; if (u.trip > 0) { m[5] = (m[5] || 0) + dt; return; }
    const th = (GS.t - (m[5] || 0)) * m[4] + u.id, k = (Math.sin(th) + 1) / 2, nx = lerp(m[0], m[2], k), nz = lerp(m[1], m[3], k), L = hyp(m[2] - m[0], m[3] - m[1]) || 1, q = (Math.cos(th) < 0 ? -0.5 : 0.5) / L, ax = (m[2] - m[0]) * q, az = (m[3] - m[1]) * q;
    if (walkJam(nx + ax, nz + az, u.y)) { if (walkJam(nx, nz, u.y) || walkJam(nx - ax, nz - az, u.y)) { m[5] = (m[5] || 0) + dt; unitPhys(u, 0, 0, dt); return; } m[5] = GS.t - (Math.PI - th - u.id) / m[4]; }
    const dx = nx - u.x, dz = nz - u.z, d = hyp(dx, dz), v = d / Math.max(dt, 1e-3), w = d > 3 ? v : Math.min(v, L * m[4] * 0.75); if (d > 1e-9) u.ang = Math.atan2(dz, dx); unitPhys(u, d > 1e-9 ? dx / d * w : 0, d > 1e-9 ? dz / d * w : 0, dt); }
}
/* (x, z) 這一點給車身或者擋人的建造物（路障、殘骸）佔了，人站不下 */
function walkJam(x, z, y) {
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead || Math.abs(v.y - y) > 2) continue; const C = CFG.VEH[v.kind], l = vehLocal(v, x, z); if (Math.abs(l[0]) < C.len / 2 + BODY_R + 0.1 && Math.abs(l[1]) < C.wid / 2 + BODY_R + 0.1) return true; }
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.blockU && Math.abs(b.y - y) <= 2 && barrDist(b, x, z) < b.r + 0.48) return true;
  return false;
}
function separate() {
  const U = GS.units;
  for (let i = 0; i < U.length; i++) { const a = U[i]; if (!a.alive || a.veh || a.rope) continue;
    for (let j = i + 1; j < U.length; j++) { const b = U[j]; if (!b.alive || b.veh || b.rope) continue; const dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > 0.74 || Math.abs(dz) > 0.74 || Math.abs(a.y - b.y) > 1.5) continue;
      const d = hyp(dx, dz); if (d >= 0.74 || d < 0.001) continue; const p = (0.74 - d) * 0.5, nx = dx / d * p, nz = dz / d * p;
      if ((!a.isP || a.side !== b.side) && !a.dummy) shove(a, a.x - nx, a.z - nz); if ((!b.isP || a.side !== b.side) && !b.dummy) shove(b, b.x + nx, b.z + nz); } }
}
/* 雪糕筒、彩蛋、結束 */
function useCone(u) {
  if (u.cones < 1 || !u.alive) return false; let best = null, bd = CFG.CONE_RANGE;
  for (let z$i = 0, z$a = GS.zones, z; (z = z$a[z$i]); z$i++) if (z.type === 'gas' && !(z.off > GS.t)) { const d = hyp3(z.x - u.x, z.y - u.y, z.z - u.z); if (d < bd) { bd = d; best = z; } }
  if (!best) return false; u.cones = 0; u.coneT = 0; u.atkT = 0; u.atkKind = 'throw';
  const m = barrMesh('cone'); m.position.set(best.x, best.y, best.z); G3.scene.add(m); GS.coneFx.push({ m, t: GS.t + 6 });
  const n = Math.round(14 * FX.rate); for (let k = 0; k < n; k++) fx(0, best.x + rnd(-1.5, 1.5), best.y + 0.4, best.z + rnd(-1.5, 1.5), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), 1, 0.8, 2.6, 0xf4f4f4, 0.5, 0, 1);
  if (best.keep) best.off = GS.t + 9; else rmZone(GS.zones.indexOf(best)); sfx('hiss', best.x, best.z); if (u.isP) { GS.stats.cones++; logMsg(L('雪糕筒蓋住了一枚催淚彈', 'The cone is on: that canister is out'), 'good'); } return true;
}
function doEgg(pr) { if (GS.eggs[pr.t]) return; GS.eggs[pr.t] = 1; pr.onEgg(); onEgg(pr); }
function endMatch(winSide) { if (GS.over) return; GS.over = true; GS.win = winSide; onMatchEnd(winSide); }
