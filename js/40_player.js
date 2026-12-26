/* ==========================================================================
   6. 玩家：輸入、鏡頭、第一人稱手持模型、建造輪盤、互動、落點預覽、圖鑑展示
   ========================================================================== */
const IN = { keys: {}, mx: 0, my: 0, lmb: false, rmb: false, lmbEdge: false, locked: false, free: false, pressF: false, gBack: null, lastLook: 0, lockFail: 0, rawBad: false, rawT: 0 };
const CAM = { ang: 0, pitch: 0, third: false, kick: 0, ads: 0, dead: 0, menuT: 0, sx: 0, sy: 0, swT: 0, runK: 0, land: 0, boom: 0, vfp: false, vblk: 0, cfp: false };
/* 車頭鏡頭的位置：[前後, 高度]，在擋風玻璃前面、車頭蓋上方——車身不會擋住視線 */
const VCAM = { taxi: [1.3, 1.4], minibus: [3.32, 2.0], van: [2.42, 2.12], armour: [2.98, 2.5], cannon: [4.96, 2.95] };
const BLD = { sel: null, list: [], open: false, wx: 0, wy: 0, hi: -1, hold: 0, eHold: 0, kHold: 0, hamT: 0, ctx: null, ghost: {}, ring: null, cpRing: null, opRings: null, key: '', spot: null, why: null, lock: null, whyT: 0 };
const _ja = [0, 0, 0], _jb = [0, 0, 0];
const ADS_FOV = { rubber: 24, teargas: 10, firework: 12, bow: 16, slingshot: 13 };
const deployRoles = () => isTrain() ? Object.keys(ROLE) : ROLES_OF(PL.side);

function initInput() {
  const cv = $('c');
  window.addEventListener('keydown', e => {
    if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return; IN.keys[e.code] = true;
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && e.altKey) { e.preventDefault(); fsSet(!fsEl()); return; }                      // Alt + Enter：全螢幕
    /* Esc：平時瀏覽器會自己解除滑鼠鎖定（遊戲因此暫停），這個按鍵不會送到網頁；全螢幕並鎖住了 Esc 鍵時才會送到這裡，要自己暫停 */
    if (e.code === 'Escape') { if (GS.on && !GS.over && !UI.paused && !UI.screen) { uiPause(true); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e2) {} } return; }
    if (!GS.on || GS.over || UI.paused || UI.screen || !PL) return;
    const c = e.code, u = PL;
    if (GS.op && GS.op.card) { if (c === 'Enter' || c === 'Space' || c === 'NumpadEnter') opCardSkip(); return; }           // 行動模式的過場卡：按 Enter／空白鍵跳過
    if (c === 'KeyM') { UI.bigmap = !UI.bigmap; return; }
    if (!u.alive) { deadKey(c); return; }
    /* 按鍵與 Enlisted 看齊：F＝使用（上落車、操作、噴漆／升旗）、J 長按＝拆建造物、G＝投擲；
       蹲下在 Enlisted 是 Ctrl，但瀏覽器裡 Ctrl + W 會關掉分頁，所以用 C；
       Enlisted 沒有的功能另外選鍵：H＝雪糕筒、V＝切換視角、K 長按＝重新部署 */
    if (c === 'KeyF') { if (u.veh) playerVehKey(); else IN.pressF = true; }
    else if (c === 'KeyH') { if (ROLE[u.role].build && u.side === 'prot') { if (!useCone(u)) logMsg(u.cones < 1 ? L('雪糕筒還未補充', 'No cone ready yet') : L('附近沒有催淚彈可以蓋', 'No canister close enough to cover'), 'warn'); } }
    else if (c === 'KeyT') { if (u.heal > 0) medStop(u); else { const why = medStart(u); if (why === 'none') logMsg(L('急救包已經用完', 'No medkit left'), 'warn'); else if (why === 'full') logMsg(L('沒有受傷，不需要急救包', 'You are not hurt — no need for the medkit'), 'warn'); } }       // T：急救包（與 Enlisted 相同）；再按一次中止
    else if (c === 'KeyV') { if (u.veh) CAM.vfp = !CAM.vfp; else CAM.third = !CAM.third; }
    else if (c === 'KeyC') { if (!u.veh && !u.cata && !u.rope && u.busy <= 0) u.st = u.st ? 0 : 1; }
    else if (c === 'Numpad0') { if (ROLE[u.role].build && u.cur === 'hammer' && !BLD.open && BLD.list.length) { BLD.sel = BLD.list[(BLD.list.indexOf(BLD.sel) + 1) % BLD.list.length]; UI.wheelDirty = true; sfx('ui', u.x, u.z, 0.6); } }
    else if (c === 'KeyR') { const ws = u.w.rubber; if (ws && u.cur === 'rubber' && !u.veh) startReload(ws, CFG.W.rubber); }
    else if (c === 'KeyN' && isTrain()) { trainHostile(!GS.hostile); logMsg(GS.hostile ? L('對手已進場，他們會還擊。再按 N 讓他們離開', 'Opponents have arrived, and they fight back. Press N again to send them away') : L('對手已離場', 'Opponents have left'), GS.hostile ? 'warn' : 'good'); }
    else if (/^Digit[1-9]$/.test(c)) { const n = +c.slice(5) - 1; if (u.veh) return; if (BLD.open) { if (BLD.list[n]) { BLD.hi = n; closeWheel(true); IN.rmb = false; } } else playerSlot(n); }
  });
  window.addEventListener('keyup', e => { IN.keys[e.code] = false; });
  window.addEventListener('blur', () => { IN.keys = {}; IN.lmb = IN.rmb = false; });
  /* 滑鼠鎖定時，瀏覽器偶爾會回報一下離譜的大位移（游標被拉回畫面中央那一刻）：超過半個畫面闊的一律當成雜訊丟掉，視角才不會突然甩開 */
  document.addEventListener('mousemove', e => { if (IN.locked || (IN.free && (e.buttons & 3))) { const mx = e.movementX || 0, my = e.movementY || 0, lim = Math.max(400, window.innerWidth * 0.5); if (Math.abs(mx) > lim || Math.abs(my) > lim) return; IN.mx += mx; IN.my += my; IN.lastLook = performance.now(); } });
  cv.addEventListener('mousedown', e => { if (!GS.on || UI.paused || UI.screen) return; if (!IN.locked && !IN.free) { lockPointer(); return; } if (e.button === 0) { IN.lmb = true; IN.lmbEdge = true; } else if (e.button === 2) IN.rmb = true; });
  window.addEventListener('mouseup', e => { if (e.button === 0) IN.lmb = false; else if (e.button === 2) IN.rmb = false; });
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('wheel', e => { if (GS.on && !UI.paused && !UI.screen && PL && PL.alive && !BLD.open && Math.abs(e.deltaY) > 0) playerSlot(PL.slot ? 0 : 1); }, { passive: true });
  /* 失去滑鼠鎖定＝暫停。例外：正在進入全螢幕的一刻，有些瀏覽器可能會自動解除鎖定——這不是玩家按了 Esc，全螢幕完成後補鎖一次就可以 */
  document.addEventListener('pointerlockchange', () => { IN.locked = document.pointerLockElement === cv; if (IN.locked) IN.lockFail = 0; if (!IN.locked) { IN.lmb = IN.rmb = false;
      if (GS.on && !GS.over && !UI.paused && !UI.screen && !IN.free) { if (!fsSettling()) uiPause(true); else if (!UI.fsBusy) fsRelockSoon(); } } });
  document.addEventListener('pointerlockerror', () => { if (IN.rawT && performance.now() - IN.rawT < 600) return;          // 這一次是「原始輸入」不獲支援而失敗，已經自動改用普通鎖定重試，不算數
    if (UI.fsLockT && performance.now() - UI.fsLockT < 4000) { UI.fsLockT = 0; if (GS.on) logMsg(L('按一下畫面以鎖定滑鼠', 'Click the view to capture the mouse'), 'warn'); return; }          // 進入全螢幕後補鎖失敗不算數（有些瀏覽器要玩家再按一下才肯鎖定）
    if (fsSettling()) return;                                                                                       // 進入全螢幕途中被打斷的鎖定請求：全螢幕完成後會補鎖
    IN.lockFail = (IN.lockFail || 0) + 1; if (IN.lockFail >= 3) { IN.free = true; logMsg(L('未能鎖定滑鼠：請按住滑鼠鍵拖動來轉動視角', 'Pointer lock unavailable: hold a mouse button and drag to look'), 'warn'); } else if (GS.on) logMsg(L('按一下畫面以鎖定滑鼠', 'Click the view to capture the mouse'), 'warn'); });
}
/* 先要「原始輸入」（不經系統的滑鼠加速，瞄準的手感穩定得多）；瀏覽器不支援就退回普通的滑鼠鎖定 */
function lockPointer() { const cv = $('c'); if (IN.free) return; try { if (!cv.requestPointerLock) { IN.free = true; return; }
    if (IN.rawBad) { const q = cv.requestPointerLock(); if (q && q.catch) q.catch(() => {}); return; }
    IN.rawT = performance.now(); const p = cv.requestPointerLock({ unadjustedMovement: true });                // 舊瀏覽器會忽略這個參數，照樣鎖定
    if (p && p.catch) p.catch(() => { IN.rawBad = true; IN.rawT = performance.now(); try { const q = cv.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {} }); } catch (e) { IN.free = true; } }

/* 倒地／部署畫面的按鍵：數字＝兵種，A／D＝出生點，訓練場按空白鍵部署 */
function deadKey(c) {
  const u = PL;
  if (/^Digit[1-9]$/.test(c)) { const rs = deployRoles(), n = +c.slice(5) - 1; if (rs[n]) { u.roleNext = rs[n]; u.spawnSel = 0; UI.deadDirty = true; sfx('ui', u.x, u.z); } }
  else if (c === 'KeyA' || c === 'ArrowLeft' || c === 'KeyD' || c === 'ArrowRight') { const o = spawnOptions(ROLE[u.roleNext || u.role].side), n = o.length; if (n > 1) { let i = Math.min(u.spawnSel, n - 1); for (let k = 0; k < n; k++) { i = (i + (c === 'KeyA' || c === 'ArrowLeft' ? n - 1 : 1)) % n; if (o[i].ok) break; } u.spawnSel = i; UI.deadDirty = true; sfx('ui', u.x, u.z); } }
  else if ((c === 'Space' || c === 'Enter') && isTrain()) u.respT = 0;
}
function onPlayerSpawn() { CAM.ang = PL.ang; CAM.pitch = 0; CAM.kick = 0; CAM.ads = 0; CAM.swT = 0; BLD.hold = BLD.eHold = BLD.kHold = 0; BLD.lock = null; closeWheel(false); UI.deadDirty = true; if (isTrain() && GS.hostile) GS.train.redo = true; }
function playerSlot(n) {
  const u = PL, R = ROLE[u.role]; if (!u.alive || u.veh || u.cata || u.busy > 0) return; const wn = n === 0 ? R.prim : n === 1 ? R.sec : null; if (!wn || u.cur === wn) return;
  u.slot = n; u.cur = wn; u.draw = 0; u.wind = 0; u.heal = 0; CAM.swT = 0.26; BLD.hold = 0; BLD.lock = null; sfx('ui', u.x, u.z, 0.5);
}
/* ---------- 建造輪盤（換上錘子後按住右鍵） ---------- */
function openWheel() { BLD.open = true; BLD.wx = BLD.wy = 0; BLD.hi = BLD.list.indexOf(BLD.sel); UI.wheelDirty = true; }
function closeWheel(pick) { if (!BLD.open) return; BLD.open = false; if (pick && BLD.hi >= 0 && BLD.list[BLD.hi]) { if (BLD.sel !== BLD.list[BLD.hi]) sfx('ui', PL.x, PL.z, 0.6); BLD.sel = BLD.list[BLD.hi]; } UI.wheelDirty = true; }
function buildCount(u, t) { const C = CFG.BARR[t]; if (t === 'catapult') return [Math.max(0, C.team - barrCount('catapult', null, u.side)), C.team]; if (t === 'rally') return [Math.max(0, C.team - barrCount('rally', null, u.side)), C.team]; return [C.cap - barrCount(t, u), C.cap]; }
function playerBuild(dt) {
  const u = PL, R = ROLE[u.role]; BLD.spot = null; BLD.why = null;
  if (!R.build || u.cur !== 'hammer' || u.veh || u.cata || u.rope) { BLD.hold = 0; BLD.lock = null; return; }
  BLD.list = BUILDABLE[u.side]; if (!BLD.sel || !BLD.list.includes(BLD.sel)) BLD.sel = BLD.list[0];
  if (BLD.open || CAM.swT > 0) { BLD.hold = 0; BLD.lock = null; return; }
  const type = BLD.sel, C = CFG.BARR[type]; let x, z, ang;
  if (BLD.lock) { x = BLD.lock[0]; z = BLD.lock[1]; ang = BLD.lock[2]; }
  else { const d = CAM.pitch < -0.1 ? clamp(1.6 / Math.tan(-CAM.pitch), 2.4, 7) : 3.6; x = u.x + Math.cos(u.ang) * d; z = u.z + Math.sin(u.ang) * d; ang = u.ang; }
  const why = buildCheck(u, type, x, z), down = IN.lmb || IN.lmbEdge; BLD.spot = [x, z, ang]; BLD.why = why;
  if (down && !why && u.onG && BLD.eHold <= 0) {
    if (!BLD.lock) BLD.lock = [x, z, ang]; BLD.hold += dt; u.busy = 0.15; BLD.hamT -= dt; if (BLD.hamT <= 0) { BLD.hamT = 0.4; sfx('hammer', u.x, u.z, 0.9); }
    if (BLD.hold >= C.build) { BLD.hold = 0; BLD.lock = null; u.busy = 0; addBarr(type, x, z, ang, u); u.bCd = CFG.BUILD_CD; GS.stats.built++;
      if (type === 'catapult') logMsg(L('投石機建成。放下錘子（按 1），走近按 F 操作', 'Catapult built. Put the hammer away (press 1), walk up and press F to crew it'), 'good'); }
  } else {
    if (IN.lmbEdge && why) { let foe = false; for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) if (e.alive && (e.side !== u.side || e.dummy) && hyp(e.x - u.x, e.z - u.z) < 2.7 && Math.abs(e.y - u.y) < 1.7) { foe = true; break; }
      if (foe) fireW(u, 'hammer', aimDir(u)); else if (GS.t > BLD.whyT) { BLD.whyT = GS.t + 1.2; logMsg(why, 'warn'); } }
    BLD.hold = 0; BLD.lock = null;
  }
}
/* ---------- F：使用（投石機、遊繩、彩蛋、上車）；長按 J：拆建造物；長按 F：拆女神像 ---------- */
function playerContext() {
  const u = PL, R = ROLE[u.role]; if (!u.alive || u.veh || u.rope) return null;
  if (u.cata) return { k: 'leave', text: L('離開投石機', 'Leave the catapult'), hold: 0 };
  const ham = !!R.build && u.cur === 'hammer';
  let bb = null, bd = 2.2; for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) { if (b.type === 'wreck' || b.type === 'fire' || Math.abs(b.y - u.y) > 2) continue; const d = barrDist(b, u.x, u.z) - b.r; if (d < bd) { bd = d; bb = b; } }
  if (bb) { const mine = bb.side === u.side, nmB = nm(BNAME, bb.type);
    if (mine && bb.type === 'catapult' && !bb.crew && !ham) return { k: 'cata', text: L('操作投石機', 'Man the catapult'), hold: 0, obj: bb };
    if (!mine || ham) return { k: 'clear', text: L('拆除' + (mine ? '己方的' : '') + nmB, 'Dismantle the ' + (mine ? 'friendly ' : '') + nmB.toLowerCase()), hold: clearTime(u, bb, ham), obj: bb };
    if (R.build) return { k: 'hint', text: L('換上錘子（按 2）才可以拆除己方的' + nmB, 'Switch to the hammer (2) to dismantle your own ' + nmB.toLowerCase()), hold: 0, bad: true }; }
  if (u.side === 'prot') for (const r of WD.ropes) if (hyp(r.x - u.x, r.z - u.z) < 2.6 && Math.abs(r.y - u.y) < 1.6) return { k: 'rope', text: L(r.zh, r.en), hold: 0, obj: r };
  if (u.side === 'pol') for (const p of WD.props) if (p.t === 'statue' && !p.gone && hyp(p.x - u.x, p.z - u.z) < 3.8) return { k: 'statue', text: L('拆毀' + p.zh, 'Pull down the ' + p.en), hold: 3, obj: p };
  return null;
}
function playerInteract(dt) {
  const u = PL, c = BLD.ctx = playerContext(), key = c ? c.k + (c.obj && c.obj.type || '') : ''; if (key !== BLD.key) { BLD.key = key; BLD.eHold = 0; }
  const press = IN.pressF; IN.pressF = false;
  if (press && !(c && !c.bad && c.hold === 0)) { const e = playerEggKey(); if (e < 2 && !playerVehKey(e === 1) && e === 1) logMsg(L('這裡要由抗爭者工兵來做', 'This needs a protester engineer'), 'warn'); }
  if (!c || c.bad) { BLD.eHold = 0; return; }
  if (c.hold === 0) { if (!press) return;
    if (c.k === 'rope') { const r = c.obj; u.rope = { t: 0, x0: u.x, z0: u.z, y0: u.y, x1: r.dx, z1: r.dz, y1: floorAt(r.dx, r.dz, 0) }; sfx('door', u.x, u.z); if (!GS.eggs.rope) { GS.eggs.rope = 1; onEgg({ t: 'rope', zh: r.zh, en: r.en }); } }
    else if (c.k === 'cata') { c.obj.crew = u; u.cata = c.obj; CAM.third = false; }
    else if (c.k === 'leave') { u.cata.crew = null; u.cata = null; CAM.third = false; }
    return; }
  if ((c.k === 'clear' ? IN.keys.KeyJ : IN.keys.KeyF) && u.onG) { BLD.eHold += dt; u.busy = 0.15; BLD.hamT -= dt; if (BLD.hamT <= 0) { BLD.hamT = 0.4; sfx('hammer', u.x, u.z, 0.8); }
    if (BLD.eHold >= c.hold) { BLD.eHold = 0; u.busy = 0;
      if (c.k === 'clear') { rmBarr(c.obj); GS.stats.cleared++; sfx('thud', u.x, u.z); }
      else if (c.k === 'statue') doEgg(c.obj); } }
  else BLD.eHold = 0;
}
/* F 的次序：身邊有可以做的彩蛋（而且自己是抗爭者工兵）→ 做彩蛋；否則試上車；兩樣都不成而身邊有彩蛋，才提示「只有工兵可以做」 */
function playerEggKey() {              // 回傳 2＝做了；1＝身邊有彩蛋但自己做不了；0＝身邊沒有
  const u = PL; if (!u.alive || u.veh) return 0;
  for (const p of WD.props) { if (!p.onEgg || p.t === 'statue' || GS.eggs[p.t] || hyp(p.x - u.x, p.z - u.z) > 6) continue;
    if (u.side !== 'prot' || !ROLE[u.role].build) return 1; u.atkT = 0; u.atkKind = 'throw'; doEgg(p); return 2; }
  return 0;
}
function playerVehKey(quiet) {          // 回傳 true 表示上了車／下了車
  const u = PL; if (!u.alive) return false;
  if (u.veh) { const v = u.veh; if (Math.abs(v.spd) > 7) { logMsg(L('車未停定，不能下車', 'Still moving — you cannot jump out'), 'warn'); return false; } exitVeh(u); v.thr = v.steer = 0; if (v.kind === 'minibus') logMsg(L('「司機，有落！」', '“Driver, stop here!”')); return true; }
  const any = isTrain(); let best = null, bd = 3.4; for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead || (v.side !== u.side && !any) || v.drv || Math.abs(v.y - u.y) > 2) continue; const l = vehLocal(v, u.x, u.z), C = CFG.VEH[v.kind], d = hyp(Math.max(0, Math.abs(l[0]) - C.len / 2), Math.max(0, Math.abs(l[1]) - C.wid / 2)); if (d < bd) { bd = d; best = v; } }
  if (!best) { if (!quiet) for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) if (!v.dead && v.side !== u.side && hyp(v.x - u.x, v.z - u.z) < 5) { logMsg(u.side === 'prot' ? L('這是警方的車輛，你不能使用', 'That is a police vehicle. You cannot use it') : L('這是抗爭者的' + nm(VNAME, v.kind) + '，警方不能使用', 'That ' + nm(VNAME, v.kind) + ' belongs to the protesters. Police cannot use it'), 'warn'); break; } return false; }
  if (!enterVeh(u, best)) return false;
  CAM.ang = best.ang; CAM.pitch = -0.1; CAM.ads = 0; closeWheel(false); u.draw = u.wind = 0; return true;
}

/* ---------- 每個模擬步 ---------- */
function playerTick(dt) {
  const u = PL, K = IN.keys, mx = IN.mx, my = IN.my; IN.mx = IN.my = 0;
  if (BLD.open) {               // 輪盤打開時，滑鼠用來選項目，視角不動
    BLD.wx += mx; BLD.wy += my; const l = hyp(BLD.wx, BLD.wy); if (l > 130) { BLD.wx *= 130 / l; BLD.wy *= 130 / l; }
    if (l > 36) { const n = BLD.list.length; BLD.hi = Math.round(((Math.atan2(BLD.wx, -BLD.wy) + TAU) % TAU) / (TAU / n)) % n; }
  } else {
    const sens = 0.0022 * SAVE.opt.sens * (1 - CAM.ads * 0.45);
    CAM.ang += mx * sens + ((K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0)) * 2.2 * dt; CAM.pitch = clamp(CAM.pitch - my * sens * (SAVE.opt.invertY ? -1 : 1) + ((K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0)) * 1.6 * dt, -1.45, 1.45);
  }
  const sk = Math.min(1, dt * 9); CAM.sx += (clamp(mx * 0.0007, -0.035, 0.035) - CAM.sx) * sk; CAM.sy += (clamp(my * 0.0007, -0.03, 0.03) - CAM.sy) * sk;
  CAM.kick *= Math.max(0, 1 - 9 * dt); CAM.swT = Math.max(0, CAM.swT - dt); CAM.land = Math.max(0, CAM.land - dt * 4);
  if (!u.alive) { CAM.dead += dt; BLD.ctx = null; BLD.spot = null; closeWheel(false); CAM.ads = 0; return; }
  CAM.dead = 0; const R = ROLE[u.role];
  /* 按住 K：重新部署 */
  if (K.KeyK) { BLD.kHold += dt; if (BLD.kHold >= 0.7) { BLD.kHold = 0; K.KeyK = false; UI.selfDown = true; redeploy(u); return; } } else BLD.kHold = 0;
  if (u.veh) { const v = u.veh; BLD.ctx = null; BLD.spot = null; closeWheel(false); u.guard = false;
    v.thr = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0); v.steer = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0); v.jet = !!v.gun && IN.lmb;            /* 水炮車：左鍵噴水，炮塔跟着鏡頭轉 */
    if (Math.abs(v.spd) > 2 && performance.now() - IN.lastLook > 1200 && !v.jet) CAM.ang += angDiff(v.ang, CAM.ang) * Math.min(1, dt * 2.2);
    u.ang = v.ang; CAM.ads = 0;
    IN.lmbEdge = false; return; }
  u.ang = CAM.ang; u.pitch = CAM.pitch;
  if (u.cata) { const b = u.cata; BLD.ctx = { k: 'leave', text: L('離開投石機', 'Leave the catapult'), hold: 0 }; BLD.spot = null; CAM.ads = 0;
    if (IN.pressF || K.KeyW || K.KeyS || K.KeyA || K.KeyD) { IN.pressF = false; b.crew = null; u.cata = null; CAM.third = false; }
    else { if (!(b.rel >= 0)) { b.ang = CAM.ang; if (b.mesh) b.mesh.rotation.y = -b.ang; } const p = cataAim(b);
      if (p && !(b.rel >= 0)) { const W = CFG.W.cracker, th = ballistic(hyp(p[0] - b.x, p[2] - b.z) - CATA.fx, p[1] - b.y - CATA.fy, W.speed, W.grav, false); if (th !== null) b.th = lerp(b.th, th, Math.min(1, dt * 8)); }      // 皮兜跟着瞄準的仰角拉高拉低
      if (IN.lmb && b.cd <= 0 && p) cataFire(b, p[0], p[1], p[2], u); cataSeat(b, u, dt); unitPhys(u, 0, 0, dt); IN.lmbEdge = false; return; } }
  if (u.rope) { IN.lmbEdge = false; return; }
  /* 包紮中：雙手沒空——不能瞄準、舉盾、衝刺、攻擊，走得慢。按攻擊鍵或投擲鍵中止（那一下不會打出去） */
  if (u.heal > 0 && (IN.lmbEdge || K.KeyG)) { medStop(u); IN.lmbEdge = false; IN.lmb = false; }
  const healing = u.heal > 0;
  const wn = u.cur, W = CFG.W[wn], cls = WCLASS[wn], hammer = wn === 'hammer' && !!R.build && !healing, ws = u.w[wn];
  /* 右鍵：槍／弓／彈弓＝瞄準；拿盾或傘＝舉起；拿錘子＝建造輪盤 */
  let adsT = 0; u.guard = false;
  if (hammer) { if (IN.rmb && !BLD.open && u.busy <= 0) openWheel(); else if (!IN.rmb && BLD.open) closeWheel(true); }
  else { closeWheel(false); if (healing) { /* 雙手沒空 */ } else if (cls === 'gun' || cls === 'bow' || cls === 'sling') adsT = IN.rmb ? 1 : 0; else if (u.gear.blocker > 0) u.guard = IN.rmb && u.atkT > 0.3 && u.busy <= 0; }
  CAM.ads = lerp(CAM.ads, adsT, Math.min(1, dt * 11)); if (!adsT && CAM.ads < 0.012) CAM.ads = 0;
  playerInteract(dt); playerBuild(dt);
  const f = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), busy = u.busy > 0, SK = CFG.STANCE;
  /* 蹲着：跳躍鍵和奔跑都是先站起來 */
  if (u.st && K.Space) { u.st = 0; K.Space = false; }
  if (u.st && (K.ShiftLeft || K.ShiftRight) && f > 0 && !busy && !healing && !adsT) u.st = 0;
  const up = u.stK < 0.4;
  u.sprint = !!(K.ShiftLeft || K.ShiftRight) && f > 0 && up && u.stam > 2 && !busy && !healing && !adsT && !u.guard && u.draw <= 0 && u.wind <= 0; if (u.sprint) u.stam = Math.max(0, u.stam - 13 * dt);
  CAM.runK = lerp(CAM.runK, u.sprint ? 1 : 0, Math.min(1, dt * 8));
  const sp = R.speed * (u.sprint ? 1.36 : 1) * (f < 0 ? 0.8 : 1) * (busy ? 0 : 1) * (healing ? CFG.MED.slow : 1) * (u.wet > 0 ? CFG.JET.slow : 1) * (1 - CAM.ads * 0.4) * (u.guard ? 0.6 : 1) * (u.draw > 0 ? 0.72 : 1) * stv(SK.speed, u.stK), l = hyp(f, s) || 1, ca = Math.cos(u.ang), sa = Math.sin(u.ang);
  if (K.Space && u.onG && !busy && up) { u.vy = 5.8; u.onG = false; u.y += 0.02; }
  const air = !u.onG, vy0 = u.vy; unitPhys(u, (ca * f - sa * s) / l * sp, (sa * f + ca * s) / l * sp, dt); if (air && u.onG && vy0 < -4) CAM.land = Math.min(1, -vy0 / 9);
  if (busy) { u.busy = Math.max(0, u.busy - dt); u.draw = 0; u.wind = 0; IN.lmbEdge = false; return; }
  if (healing) { u.draw = 0; u.wind = 0; IN.lmbEdge = false; return; }
  if (CAM.swT > 0 || BLD.open || hammer) { u.draw = 0; u.wind = 0; IN.lmbEdge = false; return; }
  /* G：投擲（步兵的磚頭、火魔法師的汽油彈）——按住看落點圈，放開擲出，之後自動換回原來的武器 */
  const tw = R.prim === 'molotov' ? 'molotov' : R.sec === 'brick' ? 'brick' : null, gDown = !!(tw && K.KeyG);
  if (gDown && wn !== tw) { IN.gBack = wn; u.cur = tw; u.slot = tw === R.prim ? 0 : 1; u.draw = 0; u.wind = 0; IN.lmbEdge = false; return; }
  if (IN.gBack && !gDown && u.wind <= 0 && u.atkT > 0.42) { const bk = IN.gBack; IN.gBack = null; if (u.w[bk] || bk === R.prim) { u.cur = bk; u.slot = bk === R.prim ? 0 : 1; CAM.swT = 0.12; } IN.lmbEdge = false; return; }
  /* 左鍵 */
  const down = IN.lmb || IN.lmbEdge || (gDown && wn === tw), dir = aimDir(u);
  if (W.melee) { if (down) { if (!fireW(u, wn, dir) && u.stam < CFG.STAM.cost[wn] && ws.cd <= 0) UI.noStam = 0.4; } }
  else if (cls === 'bow') {            // 按住拉弓，放開射出
    if (down) { if (ws.cd <= 0) u.draw = Math.min(1, u.draw + dt / W.drawT); } else if (u.draw > 0) { if (u.draw >= 0.3 && fireW(u, wn, dir, u.draw)) CAM.kick += 0.012; u.draw = 0; } }
  else if (cls === 'sling') {          // 按住連發
    if (down) { u.draw = Math.min(1, u.draw + dt / 0.26); if (u.draw >= 1 && ws.cd <= 0) { if (fireW(u, wn, dir, 1)) { CAM.kick += 0.008; u.draw = 0; } } } else u.draw = 0; }
  else if (cls === 'hand') {           // 按住蓄力（看落點），放開擲出
    const has = ws && (!W.mag || ws.mag > 0);
    if (down && has && ws.cd <= 0) u.wind = Math.min(1, u.wind + dt / 0.3); else if (!down && u.wind > 0) { if (fireW(u, wn, dir, 1)) CAM.kick += 0.012; u.wind = 0; } else if (!has) u.wind = 0; }
  else if (down) { if (ws && ws.rel > 0 && ws.mag > 0 && IN.lmbEdge) stopReload(ws);          // 裝到一半想開火：停止裝填，拉一下唧筒就可以打
    else if (fireW(u, wn, dir)) CAM.kick += wn === 'rubber' ? 0.035 : 0.022; }
  IN.lmbEdge = false;
}
function cataAim(b) {             // 俯仰決定射程
  const W = CFG.W.cracker, th = clamp(0.36 + CAM.pitch * 0.9, 0.1, 0.78), R = W.speed * W.speed * Math.sin(2 * th) / W.grav, x = b.x + Math.cos(b.ang) * R, z = b.z + Math.sin(b.ang) * R; if (!inWorld(x, z)) return null;
  return [x, floorAt(x, z, b.y + 3), z];
}
/* 拋物線武器的落點 */
function lobPoint(wn) {
  const W = CFG.W[wn], d = aimDir(PL); let x = PL.x + d[0] * 0.5, y = eyeY(PL) - 0.08 + d[1] * 0.5, z = PL.z + d[2] * 0.5, vx = d[0] * W.speed, vy = d[1] * W.speed, vz = d[2] * W.speed; const h = 0.04;
  for (let k = 0; k < 130; k++) { vy -= W.grav * h; const nx = x + vx * h, ny = y + vy * h, nz = z + vz * h; if (!inWorld(nx, nz) || solidAt(nx, ny, nz)) return [x, floorAt(x, z, y + 0.6), z]; x = nx; y = ny; z = nz; }
  return null;
}

/* ---------- 鏡頭 ---------- */
function cameraTick(dt) {
  const cam = G3.camera, u = PL; let px, py, pz, a = CAM.ang, p = CAM.pitch + CAM.kick, fovT = SAVE.opt.fov;
  const sh = GS.shake; GS.shake = Math.max(0, GS.shake - dt * 1.8);
  /* 跟隨鏡頭：由目標點向後伸出一支「吊臂」，被牆或天花擋住就縮短。縮短即時生效，放長則慢慢放——鏡頭掃過柱子、路牌時不會一下一下地跳。 */
  const third = (dist, up, tx, ty, tz) => { const cp = Math.cos(p), dx = -Math.cos(a) * cp, dy = -Math.sin(p), dz = -Math.sin(a) * cp, free = Math.max(0.6, rayHit(tx, ty, tz, dx, dy, dz, dist) - 0.35);
    const d = CAM.boom = free < CAM.boom ? free : Math.min(free, CAM.boom + dt * 9); px = tx + dx * d; py = ty + dy * d + up; pz = tz + dz * d; return free; };
  if (!u.alive) { a = CAM.ang + CAM.dead * 0.25; p = -0.5; third(6.5, 0.4, u.x, u.y + 1, u.z); }
  else if (u.veh) { const v = u.veh, C = CFG.VEH[v.kind], need = C.len * 0.5 + 1.6; p = clamp(p, -0.9, 0.25) - 0.12;
    const free = third(C.len * 1.5 + 2.5, 0.6, v.x, v.y + C.hgt + 0.6, v.z); CAM.vblk = free < need ? 0.5 : Math.max(0, CAM.vblk - dt);
    /* 車頭鏡頭：自己按 V 切換；或者車尾的跟隨鏡頭伸不出去（有蓋車場、橋底、貼着牆）時自動改用——否則鏡頭會縮進車廂裡 */
    if (CAM.vfp || CAM.vblk > 0) { const q = VCAM[v.kind] || [C.len * 0.5 + 0.1, C.hgt * 0.8], w = vehWorld(v, q[0], 0); p += 0.12; px = w[0]; pz = w[1]; py = v.y + q[1] + Math.sin(v.pit || 0) * q[0]; CAM.boom = 0; }
    fovT += Math.abs(v.spd) * 0.6; }
  else if (u.cata) { p = clamp(p, -0.6, 0.5);
    /* 投石機：預設第一人稱——鏡頭在兩根叉柱後面、比叉頂高一點（拉滿的皮兜在鏡頭下面，不擋視線；頭頂有樓板就壓低）。
       按 V 換成機後的跟隨鏡頭；跟隨鏡頭伸不出去（議事廳裡背後就是牆）就自動用回第一人稱 */
    const b = u.cata; if (CAM.third) CAM.vblk = third(7.5, 1, b.x, b.y + 2.6, b.z) < 4.5 ? 0.5 : Math.max(0, CAM.vblk - dt);
    CAM.cfp = !CAM.third || CAM.vblk > 0;
    if (CAM.cfp) { px = b.x - Math.cos(b.ang) * 1.4; pz = b.z - Math.sin(b.ang) * 1.4; py = b.y + 1.5 + Math.min(1.5, rayHit(px, b.y + 1.5, pz, 0, 1, 0, 1.8) - 0.3); CAM.boom = 0; } else p -= 0.1; }
  else if (CAM.third) third(3.8, 0.25, u.x, eyeY(u) + 0.1, u.z);
  else { const k = clamp(u.spd / 6, 0, 1) * (1 - CAM.ads * 0.7); px = u.x; py = eyeY(u) - (u.busy > 0 ? 0.3 : 0) + Math.abs(Math.cos(u.walk)) * k * 0.03 - CAM.land * 0.09; pz = u.z; fovT += CAM.runK * 5 - CAM.ads * (ADS_FOV[u.cur] || 0); }
  if (sh > 0) { px += (Math.random() - 0.5) * sh * 0.25; py += (Math.random() - 0.5) * sh * 0.25; pz += (Math.random() - 0.5) * sh * 0.25; }
  cam.position.set(px, py, pz); const cp = Math.cos(p); cam.lookAt(px + Math.cos(a) * cp, py + Math.sin(p), pz + Math.sin(a) * cp);
  if (Math.abs(cam.fov - fovT) > 0.05) { cam.fov = lerp(cam.fov, fovT, Math.min(1, dt * 12)); cam.updateProjectionMatrix(); }
  cam.updateMatrixWorld(); G3.sky.position.copy(cam.position); sunFollow(u.x, u.y, u.z);
}
function menuCamera(dt) {              // 選單背景：繞着戰場慢慢飛
  CAM.menuT += dt; const M = WD.map; if (!M) return; const cp = M.design.cp || { x: M.W * 0.36, z: M.H * 0.6 }, t = CAM.menuT * 0.05, r = 95, cam = G3.camera;
  const x = clamp(cp.x + Math.cos(t) * r, 5, M.W - 5), z = clamp(cp.z + Math.sin(t) * r, 5, M.H - 5), gy = floorAt(cp.x, cp.z, 99);
  cam.position.set(x, gy + 42, z); cam.lookAt(cp.x, gy + 4, cp.z); if (cam.fov !== 62) { cam.fov = 62; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); G3.sky.position.copy(cam.position); sunFollow(cp.x, gy, cp.z);
}

/* ---------- 畫動態物件 ---------- */
const _fm = new THREE.Matrix4(), _FIX = new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1);       // 模型座標（+X 前、+Z 右）→ 鏡頭座標（−Z 前、+X 右）
function drawFP() {
  const u = PL, a = _an, ads = CAM.ads, k = clamp(u.spd / 6, 0, 1) * (1 - ads * 0.85);
  _fm.copy(G3.camera.matrixWorld).multiply(_FIX); setRootM(_fm);
  a.ads = ads; a.aimK = 0; a.runK = CAM.runK; a.guard = u.guardK; a.swing = 0; a.cloth = u.side === 'pol' ? 0x4a5a3c : 0x17181c;
  a.bx = Math.sin(u.walk) * k * 0.013; a.by = -Math.abs(Math.cos(u.walk)) * k * 0.011 - CAM.swT / 0.26 * 0.24 - CAM.land * 0.04 - (u.busy > 0 ? 0.05 : 0);
  a.sx = -CAM.sx * (1 - ads * 0.6); a.sy = CAM.sy * (1 - ads * 0.6);
  setAim(0, 0, 0, 0); _sR[0] = 0.1; _sR[1] = -0.26; _sR[2] = 0.2; _sL[0] = 0.1; _sL[1] = -0.26; _sL[2] = -0.2;
  drawHeld(u, true, a);
}
function drawWorldObjects() {
  poolsBegin(); blobBegin(); const S = POOL.ball, fp = PL && PL.alive && !CAM.third && !PL.veh && !PL.cata, px = PL.x, pz = PL.z, lit = !!WD.lit;
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) {
    if (u.veh) continue;
    if (u === PL && (fp || (u.cata && CAM.cfp))) continue; if (!u.alive && u.deadT > 6) continue;
    const d = Math.abs(u.x - px) + Math.abs(u.z - pz); if (d > 420) continue;
    const V = u === PL ? u : unitView(u);
    if (lit) _tint = litAt(u.x, u.y, u.z); drawUnit(u); _tint = 1; if (u.alive && d < 90) blobAdd(V.x, u.y, V.z, 0.95, 0.95, 0);
    if (u.alive && u.side === PL.side && u !== PL && !u.dummy) drawMarker(u, u.side === 'pol' ? 0x4aa3ff : 0xf2c230);
  }
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) if (!v.dead) { const C = CFG.VEH[v.kind]; blobAdd(v.x, v.y, v.z, C.len * 1.06, C.wid * 1.25, v.ang); }
  setRoot(0, 0, 0, 0, 0, 0); for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead || v.jn < 2) continue; const J = v.jp;            // 水柱：越遠越粗、越散
    for (let k = 0; k + 1 < v.jn; k++) { _ja[0] = J[k * 3]; _ja[1] = J[k * 3 + 1]; _ja[2] = J[k * 3 + 2]; _jb[0] = J[k * 3 + 3]; _jb[1] = J[k * 3 + 4]; _jb[2] = J[k * 3 + 5]; const w = 0.12 + k * 0.018; SEG(_ja, _jb, w, w, k & 1 ? 0xe4f1fa : 0xf4fafd); } }
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'rally' && b.side === PL.side) { setRoot(b.x, b.y + 3.7 + Math.sin(GS.t * 2.2) * 0.12, b.z, GS.t * 1.5, 0.785); PB(0, 0, 0, 0.34, 0.34, 0.34, b.side === 'pol' ? 0x4aa3ff : 0xf2c230); }
  for (let p$i = 0, p$a = GS.projs, p; (p = p$a[p$i]); p$i++) { const hv = hyp(p.vx, p.vz); setRoot(p.x, p.y, p.z, Math.atan2(p.vz, p.vx), Math.atan2(p.vy, hv), p.k === 'brick' || p.k === 'cracker' ? p.spin : 0);
    if (p.k === 'rubber') PB(-0.3, 0, 0, 0.7, 0.045, 0.045, 0xfff0b8); else if (p.k === 'bow') { PB(-0.3, 0, 0, 0.8, 0.02, 0.02, 0xd9c9a0); PB(0.1, 0, 0, 0.08, 0.04, 0.04, 0x8a8f92); PB(-0.66, 0, 0, 0.1, 0.07, 0.01, 0xf4f2ea); }
    else if (p.k === 'slingshot') P(S, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.09, 0.09, 0.09, 0xb9b9b9); else if (p.k === 'brick') PB(0, 0, 0, 0.21, 0.1, 0.1, 0xa35a3e);
    else if (p.k === 'molotov') { PB(0, 0, 0, 0.2, 0.08, 0.08, 0x4f7a3a); PB(0.13, 0, 0, 0.07, 0.04, 0.04, 0xffa13a); } else if (p.k === 'teargas') PB(0, 0, 0, 0.2, 0.075, 0.075, 0x8f9498); else if (p.k === 'firework') { PB(0, 0, 0, 0.3, 0.06, 0.06, 0xb5202a); PB(0.17, 0, 0, 0.06, 0.08, 0.08, 0xfff0b8); } else { PB(0, 0, 0, 0.36, 0.17, 0.17, 0xc8102e); PB(0.1, 0, 0, 0.035, 0.18, 0.18, 0xf2c230); PB(-0.1, 0, 0, 0.035, 0.18, 0.18, 0xf2c230); PB(0.24, 0.05, 0, 0.12, 0.02, 0.02, 0xe9e7df); } }      // 爆竹：一紮紅色的炮仗，兩道金紙，拖着引線
  for (const pr of WD.props) if (pr.pose && pr.gone && !pr.still) pr.pose();
  if (fp) { if (lit) _tint = litAt(PL.x, PL.y, PL.z); drawFP(); _tint = 1; }
  poolsEnd(); blobEnd();
}
/* 落點圈、建造預覽、佔領點地標 */
function initAids() {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 28), new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; G3.scene.add(ring); BLD.ring = ring;
  const cr = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }));
  cr.rotation.x = -Math.PI / 2; cr.visible = false; G3.scene.add(cr); BLD.cpRing = cr;
  // 汽油彈燒焦的地面：所有火場共用一個材質和一個圓形。如果每個火場各建一份、燒完就銷毀，最後一份銷毀時著色器程式也會一併刪掉，下一個汽油彈落地又要重新編譯，畫面會頓一下
  G3.mat.scorch = new THREE.MeshBasicMaterial({ color: 0x1a1512, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); G3.discGeo = new THREE.CircleGeometry(1, 14);
  G3.mat.ghostOk = new THREE.MeshBasicMaterial({ color: 0x6fdc8c, transparent: true, opacity: 0.45, depthWrite: false }); G3.mat.ghostBad = new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.4, depthWrite: false });
}
function hideAids() { if (BLD.ring) BLD.ring.visible = BLD.cpRing.visible = false; if (BLD.opRings) for (const r of BLD.opRings) r.visible = false; for (const k in BLD.ghost) BLD.ghost[k].visible = false; }
function aidsTick() {
  const u = PL, ring = BLD.ring; ring.visible = false; UI.lob = false;
  for (const k in BLD.ghost) BLD.ghost[k].visible = false;
  const cr = BLD.cpRing, cp = GS.op ? null : GS.D.cp; cr.visible = !!cp; if (GS.op) opRings(); else if (BLD.opRings && BLD.opRings[0].visible) for (const r of BLD.opRings) r.visible = false; if (cp) { cr.position.set(cp.x, GS.cpY + 0.15, cp.z); cr.scale.setScalar(cp.r); cr.material.color.setHex(GS.att > 0 ? (GS.def > 0 ? 0xff5a4d : (GS.D.attacker === 'pol' ? 0x4aa3ff : 0xf2c230)) : 0xffffff); }
  if (!u.alive || u.veh || GS.over) return;
  if (u.cata) { const p = cataAim(u.cata); if (p) { ring.visible = true; ring.position.set(p[0], p[1] + 0.12, p[2]); ring.scale.setScalar(CFG.W.cracker.aoe); UI.lob = true; } return; }
  const wn = u.cur, W = CFG.W[wn];
  if (W && W.arc && u.w[wn] && (!W.mag || u.w[wn].mag > 0) && CAM.swT <= 0) { const p = lobPoint(wn); if (p) { ring.visible = true; ring.position.set(p[0], p[1] + 0.12, p[2]); ring.scale.setScalar(W.zr || 0.7); UI.lob = true; } }
  const s = BLD.spot; if (s && BLD.sel && !BLD.open) { const key = BLD.sel === 'rally' ? 'rally_' + u.side : BLD.sel; let g = BLD.ghost[key]; if (!g) { g = BLD.ghost[key] = barrMesh(key, true); g.castShadow = false; g.receiveShadow = false; g.matrixAutoUpdate = true; G3.scene.add(g); }
    g.material = BLD.why ? G3.mat.ghostBad : G3.mat.ghostOk; g.visible = true; g.position.set(s[0], floorAt(s[0], s[1], u.y) + 0.03, s[1]); g.rotation.y = -s[2]; }
}

/* ---------- 圖鑑：在主畫面展示會轉動的 3D 模型 ---------- */
const CDX = { on: false, sel: { k: 'role', id: 'infantry' }, key: '', t: 0, mesh: null, u: null, pad: null, hidden: [] }, CDX_O = [0, 2400, 0];
function codexEnter() {
  if (CDX.on) return; CDX.on = true; CDX.key = ''; CDX.hidden = []; const hide = m => { if (m && m.visible) { m.visible = false; CDX.hidden.push(m); } };
  hide(G3.world); for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) hide(v.mesh); for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) hide(b.mesh); for (let z$i = 0, z$a = GS.zones, z; (z = z$a[z$i]); z$i++) hide(z.mesh); hideAids(); hide(FX.mN); hide(FX.mA); hide(G3.blob);
  if (!CDX.pad) { const b = new Batch(); b.cyl(0, -0.25, 0, 1, 0.25, 32, lin(0x232a32), lin(0x38414b)); CDX.pad = b.mesh(G3.mat.plain); CDX.pad.matrixAutoUpdate = true; G3.scene.add(CDX.pad); }
  CDX.pad.visible = true;
}
function codexLeave() {
  if (!CDX.on) return; CDX.on = false; for (const m of CDX.hidden) m.visible = true; CDX.hidden = []; if (CDX.mesh) { G3.scene.remove(CDX.mesh); CDX.mesh = null; } CDX.pad.visible = false; G3.camera.clearViewOffset(); G3.camera.updateProjectionMatrix();
}
const _cbb = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 }, _cbox = new THREE.Box3();
function poolBounds(b, O) {                 // 這一幀畫進實例池的東西的包圍盒（圖鑑取景用）
  let n = 0; b.x0 = b.y0 = b.z0 = 1e9; b.x1 = b.y1 = b.z1 = -1e9;
  for (const k in POOL) { const m = POOL[k], a = m.instanceMatrix.array;
    for (let i = 0; i < m.count; i++) { const o = i * 16, x = a[o + 12], y = a[o + 13], z = a[o + 14]; if (Math.abs(y - O[1]) > 40 || Math.abs(x - O[0]) > 40) continue;
      const ex = (Math.abs(a[o]) + Math.abs(a[o + 4]) + Math.abs(a[o + 8])) * 0.5, ey = (Math.abs(a[o + 1]) + Math.abs(a[o + 5]) + Math.abs(a[o + 9])) * 0.5, ez = (Math.abs(a[o + 2]) + Math.abs(a[o + 6]) + Math.abs(a[o + 10])) * 0.5;
      if (ex + ey + ez < 1e-4) continue; n++;
      if (x - ex < b.x0) b.x0 = x - ex; if (x + ex > b.x1) b.x1 = x + ex; if (y - ey < b.y0) b.y0 = y - ey; if (y + ey > b.y1) b.y1 = y + ey; if (z - ez < b.z0) b.z0 = z - ez; if (z + ez > b.z1) b.z1 = z + ez; } }
  return n;
}
function cdxGrow(B, x0, x1, y0, y1, z0, z1) {      // 把包圍盒併進目前條目的範圍
  B.x0 = Math.min(B.x0, x0); B.x1 = Math.max(B.x1, x1); B.y0 = Math.min(B.y0, y0); B.y1 = Math.max(B.y1, y1); B.z0 = Math.min(B.z0, z0); B.z1 = Math.max(B.z1, z1);
}
const cdxBox = () => ({ x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 });
function codexFrame(dt) {
  const cam = G3.camera, O = CDX_O, s = CDX.sel, key = s.k + s.id; CDX.t += dt; let snap = false;
  if (key !== CDX.key && s.k !== 'text') { CDX.key = key; CDX.t = 0; snap = true; CDX.bb = cdxBox(); if (CDX.mesh) { G3.scene.remove(CDX.mesh); CDX.mesh = null; } CDX.u = null;
    if (s.k === 'veh') { CDX.mesh = makeVehicleMesh(s.id); if (s.id === 'cannon') CDX.mesh.add(makeJetGun()); } else if (s.k === 'barr') CDX.mesh = barrMesh(s.id); else if (s.k === 'egg') CDX.mesh = eggMesh(s.id); else if (s.k === 'item') CDX.mesh = gearMesh(s.id);
    if (CDX.mesh) { CDX.mesh.matrixAutoUpdate = true; CDX.mesh.position.set(O[0], O[1], O[2]); G3.scene.add(CDX.mesh); CDX.mesh.updateMatrixWorld(true);
      _cbox.makeEmpty().setFromObject(CDX.mesh); if (!_cbox.isEmpty()) cdxGrow(CDX.bb, _cbox.min.x, _cbox.max.x, _cbox.min.y, _cbox.max.y, _cbox.min.z, _cbox.max.z); }
    if (s.k === 'role') { const u = CDX.u = mkUnit(ROLE[s.id].side, s.id, false, true); kitUp(u); u.id = 3; u.x = O[0]; u.y = O[1]; u.z = O[2]; u.alive = true; u.ang = 0; } }
  /* 燃燒的雜物：圖鑑平時把粒子藏起來，這一項要把火顯示出來（暫停中打開圖鑑時，粒子也要自己推進） */
  const burn = s.k === 'barr' && s.id === 'fire'; if (FX.mN) FX.mN.visible = FX.mA.visible = burn;
  if (burn) { if (snap) cdxGrow(CDX.bb, O[0] - 1.3, O[0] + 1.3, O[1], O[1] + 3.6, O[2] - 1.3, O[2] + 1.3); CDX.em = (CDX.em || 0) + Math.min(dt, 0.1) * Math.max(0.6, FX.rate); while (CDX.em > 0.04) { CDX.em -= 0.04; fxDebrisFire(O[0], O[1], O[2], true); } if (GS.on && UI.paused) fxUpdate(dt, O[1] - 60); if (CDX.mesh) flamePose(CDX.mesh, CDX.t, 1); }
  if (CDX.mesh && CDX.mesh.userData.cata) { const c = CDX.t % 3.4; cataPose(CDX.mesh, clamp((c - 0.9) / 1.5, 0, 1) * (c < 2.7 ? 1 : 0), c >= 2.7 ? c - 2.7 : -1, 0.62); }      // 圖鑑裡示範：拉滿、放手、回彈
  const k = CDX.key.slice(0, 3), B = CDX.bb || (CDX.bb = cdxBox());
  // 先把東西畫出來，再按實際大小取景：長槍、帳篷、裝甲車都不會伸到資料卡後面
  poolsBegin();
  if (CDX.u) { const u = CDX.u, t = CDX.t % 10, wn = u.cur, cls = WCLASS[wn], W = CFG.W[wn], walk = t < 3.2, act = t > 5.2; u.atkT += dt; u.guard = false;
    u.spd = lerp(u.spd, walk ? 3.4 : 0, Math.min(1, dt * 6)); u.walk += u.spd * dt * 1.9; u.vx = u.spd; u.vz = 0; u.aimK = lerp(u.aimK, walk ? 0 : 1, Math.min(1, dt * 6)); u.draw = 0; u.wind = 0;
    if (!walk && !act && u.gear.blocker > 0) u.guard = true; u.guardK = lerp(u.guardK, u.guard ? 1 : 0, Math.min(1, dt * 8));
    if (act) { const c = (t - 5.2) % 1.6;
      if (cls === 'bow' || cls === 'sling') { u.draw = clamp(c / 0.7, 0, 1); if (c > 1.0) { u.draw = 0; if (u.atkT > 1) { u.atkT = 0; u.atkKind = 'shoot'; } } }
      else if (cls === 'hand') { u.wind = clamp(c / 0.5, 0, 1); if (c > 0.8) { u.wind = 0; if (u.atkT > 1) { u.atkT = 0; u.atkKind = 'throw'; } } }
      else if (u.atkT > (W.melee ? 0.8 : 1.1)) { u.atkT = 0; u.atkKind = W.melee ? 'melee' : 'shoot'; u.swingN++; } }
    drawUnit(u); }
  else if (k === 'wea') { const wn = s.id; setRoot(0, 0, 0, 0, 0, 0); setAim(O[0], O[1] + 1.2, O[2], 0); setFrame(_F, [wn === 'stick' ? -0.4 : wn === 'bow' ? 0.1 : -0.2, wn === 'bow' ? 0 : 0, 0, 0, 0, 0]);
    if (wn === 'cracker') { FB(_F, 0.2, 0, 0, 0.3, 0.2, 0.2, 0xa0201a); FB(_F, 0.38, 0, 0, 0.06, 0.03, 0.03, 0xe9e7df); }
    else drawWeapon(_F, wn, { pump: 0, open: 0, draw: wn === 'bow' || wn === 'slingshot' ? 0.5 + 0.5 * Math.sin(CDX.t * 2) : 0, arrow: true, has: true }); }
  if (!CDX.mesh && k !== 'rol' && poolBounds(_cbb, O)) cdxGrow(B, _cbb.x0, _cbb.x1, _cbb.y0, _cbb.y1, _cbb.z0, _cbb.z1);
  poolsEnd();
  // 人物用固定取景（揮棍、拉弓時鏡頭不跟着忽遠忽近）；其他東西繞着自己的中心轉
  const fix = k === 'rol' || B.x1 < B.x0, bx = fix ? O[0] : (B.x0 + B.x1) / 2, bz = fix ? O[2] : (B.z0 + B.z1) / 2, br = fix ? 0.95 : Math.max(0.12, hyp(B.x1 - B.x0, B.z1 - B.z0) / 2), by0 = fix ? 0 : B.y0 - O[1], by1 = fix ? 2.0 : B.y1 - O[1];
  const w = window.innerWidth, h = window.innerHeight, fov = 38, f = (h / 2) / Math.tan(fov * Math.PI / 360);
  const Lx = Math.min(300, w * 0.28), Rx = Math.max(Lx + w * 0.3, w - 36 - Math.min(380, 0.31 * w)), freeW = Rx - Lx, cx = (Lx + Rx) / 2;   // 左邊清單和右邊資料卡之間的空位
  const padY = k === 'wea' ? by0 - 0.07 : 0, padR = k === 'rol' ? 1.05 : k === 'wea' ? clamp(br * 0.62, 0.2, 0.6) : br + 0.3, padH = 0.25 * Math.min(padR, 1.2);
  const y0 = Math.min(by0, padY - padH), y1 = by1, H = Math.max(0.3, y1 - y0), ty = (y0 + y1) / 2;
  const want = Math.max(2 * br * f / (0.9 * freeW) + br * 0.6, H * f / (0.8 * h) + 0.2, 1.4), a = CDX.t * 0.45 + 0.7, kk = snap || !CDX.dist ? 1 : Math.min(1, dt * 3);
  CDX.dist = lerp(CDX.dist || want, want, kk); CDX.ty = lerp(CDX.ty || ty, ty, kk); CDX.cx = lerp(CDX.cx || bx, bx, kk); CDX.cz = lerp(CDX.cz || bz, bz, kk); CDX.r = br; const dist = CDX.dist, X = CDX.cx, Z = CDX.cz;
  CDX.pad.position.set(X, O[1] + padY, Z); CDX.pad.scale.set(padR, Math.min(padR, 1.2), padR);
  cam.position.set(X + Math.cos(a) * dist, O[1] + CDX.ty + dist * 0.2, Z + Math.sin(a) * dist); cam.lookAt(X, O[1] + CDX.ty, Z);
  cam.fov = fov; cam.setViewOffset(w, h, Math.round(w / 2 - cx), -h * 0.015, w, h); cam.updateMatrixWorld(); G3.sky.position.copy(cam.position);
}
