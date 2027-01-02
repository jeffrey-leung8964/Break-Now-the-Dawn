/* ==========================================================================
   6. 玩家：輸入、鏡頭、第一人稱手持模型、建造輪盤、互動、落點預覽、圖鑑展示
   ========================================================================== */
const IN = { keys: {}, mx: 0, my: 0, lmb: false, rmb: false, lmbEdge: false, locked: false, free: false, pressF: false, gBack: null, lastLook: 0, lockFail: 0, rawBad: false, rawT: 0 };
const CAM = { ang: 0, pitch: 0, third: false, kick: 0, ads: 0, dead: 0, menuT: 0, sx: 0, sy: 0, swT: 0, runK: 0, land: 0, boom: 0, vw: 0, vblk: 0, cfp: false, va: 0, whl: 0, cab: null, hid: null, gasT: -9, sick: 0, sickT: 0, warp: false };
/* 武器視角：鏡頭在炮管轉軸後面多遠、上面多高，視野收窄幾度；按住右鍵放大之後的視野（度）。有第五個數的，放大就是湊到瞄準鏡前面：鏡頭移到轉軸上面那麼高，自己的車不畫 */
const GCAM = { jet: [1.3, 0.95, 0, 34], mg: [1.0, 0.5, 14, 22, 0.24], cannon: [0.5, 0.95, 18, 14, 0.36] };
/* 車上的視角，按 V 輪流換：0 第三人稱 → 1 武器（有炮塔的車才有）→ 2 第一人稱（有車廂的車才有，見 CAB）。按住右鍵一律是武器視角 */
const vehView = v => v.gun && IN.rmb && v.drv === PL ? 1 : CAM.vw === 1 && !v.gun ? 0 : CAM.vw === 2 && !CAB[v.kind] ? 1 : CAM.vw;
const BLD = { sel: null, list: [], open: false, wx: 0, wy: 0, hi: -1, hold: 0, eHold: 0, kHold: 0, ctx: null, ghost: {}, ring: null, arc: null, cpRing: null, opRings: null, key: '', spot: null, why: null, lock: null, whyT: 0 };
const ADS_FOV = { rubber: 24, teargas: 10, pepperball: 18, firework: 12, bow: 16, slingshot: 13 };
const DKEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'], DKEYL = '1234567890-ZXCV';          // 倒地畫面選兵種的按鍵和寫在畫面上的字：訓練場所有兵種加起來有十五個，數字不夠用，接着用左手邊最下一行的字母
const deployRoles = () => isTrain() ? Object.keys(ROLE).filter(r => !!ROLE[r].x === DLC.on) : ROLES_OF(PL.side, GS.id);

function initInput() {
  const cv = $('c');
  window.addEventListener('keydown', e => {
    if ((e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) && e.target.tagName !== 'INPUT') e.preventDefault();
    if (e.repeat) return; IN.keys[e.code] = true;
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && e.altKey) { e.preventDefault(); fsSet(!fsEl()); return; }                      // Alt + Enter：全螢幕
    /* Esc：平時瀏覽器會自己解除滑鼠鎖定（遊戲因此暫停），這個按鍵不會送到網頁；全螢幕並鎖住了 Esc 鍵時才會送到這裡，要自己暫停 */
    if (e.code === 'Escape') { if (GS.visit && !UI.screen) { xVisitEnd(); return; } if (GS.on && !GS.over && !UI.paused && !UI.screen) { uiPause(true); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e2) {} } return; }
    if (!GS.on || (GS.over && !GS.visit) || UI.paused || UI.screen || !PL) return;
    const c = e.code, u = PL;
    if (GS.op && GS.op.card) { if (c === 'Enter' || c === 'Space' || c === 'NumpadEnter') opCardSkip(); else if (c === 'KeyQ' && DLC.on) xSkipOpen(); return; }           // 行動模式的過場卡：按 Enter／空白鍵跳過
    if (c === 'KeyM') { UI.bigmap = !UI.bigmap; return; }
    if (!u.alive) { deadKey(c); return; }
    /* 按鍵與 Enlisted 看齊：F＝使用（上落車、操作、噴漆／升旗）、G＝投擲；
       X 長按＝拆建造物：離 WASD 近，食指按得到，中指不用離開 W；蹲下在 Enlisted 是 Ctrl，但瀏覽器裡 Ctrl + W 會關掉分頁，所以用 C；
       Enlisted 沒有的功能另外選鍵：B＝雪糕筒（20XX：手榴彈）、V＝切換視角、K 長按＝重新部署 */
    if (c === 'KeyF') { if (u.veh) playerVehKey(); else IN.pressF = true; }
    else if (c === 'KeyB') { if (DLC.on) xNadeKey(u); else if (ROLE[u.role].build && u.side === 'prot') { if (!useCone(u)) logMsg(u.cones < 1 ? L('雪糕筒還未補充', 'No cone ready yet') : L('附近沒有催淚彈可以蓋', 'No canister close enough to cover'), 'warn'); } }
    else if (c === 'KeyT') { if (u.heal > 0) medStop(u); else { const why = medStart(u); if (why === 'none') logMsg(L('急救包已經用完', 'No medkit left'), 'warn'); else if (why === 'full') logMsg(L('沒有受傷，不需要急救包', 'You are not hurt — no need for the medkit'), 'warn'); } }       // T：急救包（與 Enlisted 相同）；再按一次中止
    else if (c === 'KeyV') { if (u.veh) CAM.vw = [u.veh.gun ? 1 : 2, CAB[u.veh.kind] ? 2 : 0, 0][vehView(u.veh)]; else CAM.third = !CAM.third; }
    else if (c === 'KeyC') { if (!u.veh && !u.cata && !u.rope && u.busy <= 0) u.st = u.st ? 0 : 1; }
    else if (c === 'Numpad0') { if (ROLE[u.role].build && u.cur === 'hammer' && !BLD.open && BLD.list.length) { BLD.sel = BLD.list[(BLD.list.indexOf(BLD.sel) + 1) % BLD.list.length]; UI.wheelDirty = true; sfx('ui', u.x, u.z, 0.6); } }
    else if (c === 'KeyR' && DLC.on) { if (!u.veh) xReload(u); }
    else if (c === 'KeyR') { const W = CFG.W[u.cur], ws = u.w[u.cur]; if (ws && W.reload && !u.veh) startReload(ws, W); }
    else if (c === 'KeyN' && isTrain()) trainNext();
    else if (/^Digit[1-9]$/.test(c)) { const n = +c.slice(5) - 1; if (u.veh) return; if (BLD.open) { if (BLD.list[n]) { BLD.hi = n; closeWheel(true); IN.rmb = false; } } else playerSlot(n); }
  });
  window.addEventListener('keyup', e => { IN.keys[e.code] = false; });
  window.addEventListener('blur', () => { IN.keys = {}; IN.lmb = IN.rmb = false; });
  /* 滑鼠鎖定時，瀏覽器偶爾會回報一下離譜的大位移（游標被拉回畫面中央那一刻）：超過半個畫面闊的一律當成雜訊丟掉，視角才不會突然甩開 */
  document.addEventListener('mousemove', e => { if (IN.locked || (IN.free && (e.buttons & 3))) { const mx = e.movementX || 0, my = e.movementY || 0, lim = Math.max(400, window.innerWidth * 0.5); if (Math.abs(mx) > lim || Math.abs(my) > lim) return; IN.mx += mx; IN.my += my; IN.lastLook = performance.now(); } });
  cv.addEventListener('mousedown', e => { if (!GS.on || UI.paused || UI.screen) return; if (!IN.locked && !IN.free) { lockPointer(); return; } if (e.button === 0) { IN.lmb = true; IN.lmbEdge = true; } else if (e.button === 2) IN.rmb = true; });
  window.addEventListener('mouseup', e => { if (e.button === 0) IN.lmb = false; else if (e.button === 2) IN.rmb = false; });
  window.addEventListener('contextmenu', e => e.preventDefault());
  for (const t of ['mousedown', 'mouseup', 'auxclick']) window.addEventListener(t, e => { if (e.button > 2 && GS.on) e.preventDefault(); });          // 滑鼠側鍵：對戰中（包括暫停）不當作瀏覽器的「上一頁／下一頁」，免得一按就離開了這一局
  /* 滾輪換武器：觸控板和 Mac 的滑鼠撥一下會送出一連串細小的事件，中間停過 0.2 秒才算另一下 */
  let wheelT = -1e4; window.addEventListener('wheel', e => { const t = performance.now(), fresh = t - wheelT > 200; wheelT = t; if (!fresh || !GS.on || UI.paused || UI.screen || !PL || !PL.alive || BLD.open || !e.deltaY) return; const n = slotsOf(PL).length; playerSlot((PL.slot + (e.deltaY > 0 ? 1 : n - 1)) % n); }, { passive: true });
  /* 失去滑鼠鎖定＝暫停。例外：正在進入全螢幕的一刻，有些瀏覽器可能會自動解除鎖定——這不是玩家按了 Esc，全螢幕完成後補鎖一次就可以 */
  document.addEventListener('pointerlockchange', () => { IN.locked = document.pointerLockElement === cv; if (IN.locked) IN.lockFail = 0; if (!IN.locked) { IN.lmb = IN.rmb = false; if (GS.visit && !UI.screen && !IN.free) xVisitEnd();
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

/* 倒地／部署畫面的按鍵：DKEYS＝兵種，A／D＝出生點，訓練場按空白鍵部署 */
function deadKey(c) {
  const u = PL;
  if (DKEYS.includes(c)) { const rs = deployRoles(), n = DKEYS.indexOf(c); if (rs[n]) { u.roleNext = rs[n]; u.spawnSel = 0; UI.deadDirty = true; sfx('ui', u.x, u.z); } }
  else if (c === 'KeyA' || c === 'ArrowLeft' || c === 'KeyD' || c === 'ArrowRight') { const o = spawnOptions(ROLE[u.roleNext || u.role].side), n = o.length; if (n > 1) { let i = Math.min(u.spawnSel, n - 1); for (let k = 0; k < n; k++) { i = (i + (c === 'KeyA' || c === 'ArrowLeft' ? n - 1 : 1)) % n; if (o[i].ok) break; } u.spawnSel = i; UI.deadDirty = true; sfx('ui', u.x, u.z); } }
  else if ((c === 'Space' || c === 'Enter') && isTrain()) u.respT = 0;
}
function onPlayerSpawn() { IN.lmbEdge = false; CAM.ang = PL.ang; CAM.pitch = 0; CAM.kick = 0; CAM.ads = 0; CAM.swT = 0; CAM.gasT = -9; CAM.sick = 0; BLD.hold = BLD.eHold = BLD.kHold = 0; BLD.lock = null; BLD.whyT = 0; closeWheel(false); UI.deadDirty = true; if (isTrain() && GS.hostile) GS.train.redo = true; }          // 倒地之前按下而未打出的那一下、催淚煙的暈眩，都不帶到重新部署之後。gasT、whyT 記的是遊戲時間，新的一局由零再數，留着就會在同一個時間無故發作
/* 按數字鍵拿出來的東西：主武器、副武器，第三件是工兵的錘子，或者 20XX 兵種的近戰武器；20XX 還有第四件，手榴彈 */
const slotsOf = u => { const R = ROLE[u.role]; return [R.prim, R.sec, R.mel || R.tool, R.nade].filter(Boolean); };
/* 按住 G 隨時可以擲出去的那一件（沒有就是 null） */
const thrown = R => [R.prim, R.sec].find(w => lobbed(WCLASS[w])) || null;
const dryNote = wn => { UI.dry = 0.4; UI.dryW = wn; };          // 這一件用光了（jet＝車上的水炮）：畫面提示，見 dryTxt
function playerSlot(n) {
  const u = PL; if (!u.alive || u.veh || u.cata || u.busy > 0) return; const wn = slotsOf(u)[n]; if (!wn || u.cur === wn) return;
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
    if (!BLD.lock) BLD.lock = [x, z, ang]; BLD.hold += dt; u.busy = 0.15; if (hamHit(dt)) sfx('hammer', u.x, u.z, 0.9);
    if (BLD.hold >= C.build) { BLD.hold = 0; BLD.lock = null; u.busy = 0; addBarr(type, x, z, ang, u); u.bCd = CFG.BUILD_CD; GS.stats.built++;
      if (type === 'catapult') logMsg(L('投石機建成。放下錘子（按 1），走近按 F 操作', 'Catapult built. Put the hammer away (press 1), walk up to it and press F to operate it'), 'good'); }
  } else {
    if (IN.lmbEdge && why) { let foe = false; for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) if (e.alive && !mate(e, u.side) && hyp(e.x - u.x, e.z - u.z) < 2.7 && Math.abs(e.y - u.y) < 1.7) { foe = true; break; }
      if (GS.t > BLD.whyT) { BLD.whyT = GS.t + 1.2; logMsg(foe ? L('錘子不能打人：按 1 換回' + nm(WNAME, R.prim), 'The hammer is not a weapon: press 1 for the ' + nm(WNAME, R.prim).toLowerCase()) : why, 'warn'); } }
    BLD.hold = 0; BLD.lock = null;
  }
}
/* ---------- F：使用（投石機、游繩、彩蛋、上車）；長按 X：拆建造物；長按 F：拆女神像 ---------- */
function playerContext() {
  const u = PL, R = ROLE[u.role]; if (!u.alive || u.veh || u.rope) return null; if (DLC.on) return xContext(u);
  if (u.cata) return { k: 'leave', text: L('離開投石機', 'Leave the catapult'), hold: 0 };
  const ham = !!R.build && u.cur === 'hammer';
  let bb = null, bd = 2.2; for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) { if (b.type === 'wreck' || b.type === 'fire' || Math.abs(b.y - u.y) > 2) continue; const d = barrDist(b, u.x, u.z) - b.r; if (d < bd) { bd = d; bb = b; } }
  if (bb) { const mine = bb.side === u.side, nmB = nm(BNAME, bb.type);
    if ((mine || isTrain()) && bb.type === 'catapult' && !bb.crew && !ham) return { k: 'cata', text: L('操作投石機', 'Operate the catapult'), hold: 0, obj: bb };
    if (!mine || ham) return { k: 'clear', text: L('拆除' + (mine ? '己方的' : '') + nmB, 'Dismantle the ' + (mine ? 'friendly ' : '') + nmB.toLowerCase()), hold: clearTime(u, bb, ham), obj: bb };
    if (R.build) return { k: 'hint', text: L('換上錘子（按 ' + slotsOf(u).length + '）才可以拆除己方的' + nmB, 'Switch to the hammer (' + slotsOf(u).length + ') to dismantle your own ' + nmB.toLowerCase()), hold: 0, bad: true }; }
  { const c = cakeContext(u); if (c) return c; }
  if (u.side === 'prot') for (const r of WD.ropes) if (hyp(r.x - u.x, r.z - u.z) < 2.6 && Math.abs(r.y - u.y) < 1.6) return { k: 'rope', text: L(r.zh, r.en), hold: 0, obj: r };
  if (u.side === 'pol') for (const p of WD.props) if (p.t === 'statue' && !p.gone && hyp(p.x - u.x, p.z - u.z) < 3.8) return { k: 'statue', text: L('拆毀' + p.zh, 'Pull down the ' + p.en), hold: 3, obj: p };
  return null;
}
function playerInteract(dt) {
  const u = PL, c = BLD.ctx = playerContext(), key = c ? c.k + (c.obj && c.obj.type || '') : ''; if (key !== BLD.key) { BLD.key = key; BLD.eHold = 0; }
  const press = IN.pressF; IN.pressF = false;
  if (DLC.on) { if (press) { if (c && c.act) c.act(u); else if (!GS.visit) playerVehKey(); } return; }
  if (press && !(c && !c.bad && c.hold === 0)) { const e = playerEggKey(); if (e < 2 && !playerVehKey() && e === 1) logMsg(L('這裡要由抗爭者工兵來做', 'This needs a protester engineer'), 'warn'); }
  if (!c || c.bad) { BLD.eHold = 0; return; }
  if (c.hold === 0) { if (!press) return;
    if (c.k === 'rope') { const r = c.obj; u.rope = { t: 0, x0: u.x, z0: u.z, y0: u.y, x1: r.dx, z1: r.dz, y1: floorAt(r.dx, r.dz, 0) }; sfx('door', u.x, u.z); if (!GS.eggs.rope) { GS.eggs.rope = 1; onEgg({ t: 'rope', zh: r.zh, en: r.en }); } }
    else if (c.k === 'cake') cakeTake(u);
    else if (c.k === 'cata') { c.obj.crew = u; u.cata = c.obj; CAM.third = false; }
    else if (c.k === 'leave') { u.cata.crew = null; u.cata = null; CAM.third = false; }
    return; }
  if ((c.k === 'clear' ? IN.keys.KeyX : IN.keys.KeyF) && u.onG) { BLD.eHold += dt; u.busy = 0.15; if (hamHit(dt)) sfx('hammer', u.x, u.z, 0.8);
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
function playerVehKey() {          // 回傳 true 表示上了車／下了車
  const u = PL; if (!u.alive || u.trip > 0) return false;
  if (u.veh) { const v = u.veh; if (Math.abs(v.spd) > 7) { logMsg(L('車未停定，不能下車', 'Still moving — you cannot jump out'), 'warn'); return false; } exitVeh(u); v.thr = v.steer = 0; if (v.kind === 'minibus') logMsg(L('「司機，有落！」', '“Driver, stop here!”')); return true; }
  const v = GS.over && DLC.on ? null : vehNear(u, 3.4); if (!v) return false;
  if (v.drv) { if (v.side !== u.side) { logMsg(L('對方正在駕駛，搶不到。', 'The other side is driving it. You cannot take it.'), 'warn'); return false; } aiDismount(v.drv); }          // 自己人開着的：他下車，換玩家開
  if (!enterVeh(u, v)) return false;
  v.kept = 0; u.heal = 0; CAM.ang = v.ang; CAM.pitch = -0.1; CAM.ads = 0; closeWheel(false); u.draw = u.wind = 0; return true;
}

/* ---------- 每個模擬步 ---------- */
function playerTick(dt) {
  const u = PL, K = IN.keys, mx = IN.mx, my = IN.my; IN.mx = IN.my = 0;
  if (BLD.open) {               // 輪盤打開時，滑鼠用來選項目，視角不動
    BLD.wx += mx; BLD.wy += my; const l = hyp(BLD.wx, BLD.wy); if (l > 130) { BLD.wx *= 130 / l; BLD.wy *= 130 / l; }
    if (l > 36) { const n = BLD.list.length; BLD.hi = Math.round(((Math.atan2(BLD.wx, -BLD.wy) + TAU) % TAU) / (TAU / n)) % n; }
  } else {
    const sens = 0.0022 * SAVE.opt.sens * (1 - CAM.ads * (PL.veh ? 0.74 : (CFG.W[u.cur] || {}).scope ? 0.82 : 0.45));
    CAM.ang += mx * sens + ((K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0)) * 2.2 * dt; CAM.pitch = clamp(CAM.pitch - my * sens * (SAVE.opt.invertY ? -1 : 1) + ((K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0)) * 1.6 * dt, -1.45, 1.45);
  }
  const sk = Math.min(1, dt * 9); CAM.sx += (clamp(mx * 0.0007, -0.035, 0.035) - CAM.sx) * sk; CAM.sy += (clamp(my * 0.0007, -0.03, 0.03) - CAM.sy) * sk;
  CAM.kick *= Math.max(0, 1 - 9 * dt); CAM.swT = Math.max(0, CAM.swT - dt); CAM.land = Math.max(0, CAM.land - dt * 4);
  if (!u.alive) { CAM.dead += dt; BLD.ctx = null; BLD.spot = null; closeWheel(false); CAM.ads = 0; return; }
  CAM.dead = 0; const R = ROLE[u.role];
  /* 按住 K：重新部署 */
  if (K.KeyK) { BLD.kHold += dt; if (BLD.kHold >= 0.7) { BLD.kHold = 0; K.KeyK = false; UI.selfDown = true; redeploy(u); return; } } else BLD.kHold = 0;
  if (u.veh) { const v = u.veh; BLD.ctx = null; BLD.spot = null; closeWheel(false); u.guard = false;
    v.thr = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0); v.steer = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0); v.jet = !!v.gun && IN.lmb; if (v.jet && v.dry) dryNote('jet');            /* 水炮車：左鍵噴水，炮塔跟着鏡頭轉 */
    const cab = vehView(v) === 2; if (cab) { CAM.ang += angDiff(v.ang, CAM.va); CAM.ang = v.ang + clamp(angDiff(CAM.ang, v.ang), -1.8, 1.8); } CAM.va = v.ang; CAM.whl += (v.steer * 1.5 * (0.45 + 0.55 / (1 + Math.abs(v.spd) * 0.12)) - CAM.whl) * Math.min(1, dt * 7);          // 坐在車廂裡：頭跟着車身轉，最多望到側面後一點。whl＝方向盤扭了多少
    if (Math.abs(v.spd) > 2 && performance.now() - IN.lastLook > 1200 && !v.jet && vehView(v) !== 1) CAM.ang += angDiff(v.ang, CAM.ang) * Math.min(1, dt * 2.2);
    u.ang = v.ang; { const to = v.gun && IN.rmb ? 1 : 0; CAM.ads = lerp(CAM.ads, to, Math.min(1, dt * 11)); if (!to && CAM.ads < 0.012) CAM.ads = 0; }
    IN.lmbEdge = false; return; }
  u.ang = CAM.ang; u.pitch = CAM.pitch;
  if (u.cata) { const b = u.cata; BLD.ctx = { k: 'leave', text: L('離開投石機', 'Leave the catapult'), hold: 0 }; BLD.spot = null; CAM.ads = 0;
    if (IN.pressF || K.KeyW || K.KeyS || K.KeyA || K.KeyD) { IN.pressF = false; b.crew = null; u.cata = null; CAM.third = false; }
    else { if (!(b.rel >= 0)) { b.ang = CAM.ang; if (b.mesh) b.mesh.rotation.y = -b.ang; } const p = cataAim(b);
      if (p && !(b.rel >= 0)) { const W = CFG.W.cracker, th = ballistic(hyp(p[0] - b.x, p[2] - b.z) - CATA.fx, p[1] - b.y - CATA.fy, W.speed, W.grav, false); if (th !== null) b.th = lerp(b.th, th, Math.min(1, dt * 8)); }      // 皮兜跟着瞄準的仰角拉高拉低
      if (IN.lmb && b.cd <= 0 && p) cataFire(b, p[0], p[1], p[2], u); cataSeat(b, u, dt); unitPhys(u, 0, 0, dt); IN.lmbEdge = false; return; } }
  if (u.rope || u.trip > 0) { IN.lmbEdge = false; CAM.ads = 0; CAM.runK = 0; BLD.ctx = null; BLD.spot = null; closeWheel(false); return; }
  /* 包紮中：雙手沒空——不能瞄準、舉盾、衝刺、攻擊，走得慢。按攻擊鍵或投擲鍵中止（那一下不會打出去） */
  if (u.heal > 0 && (IN.lmbEdge || K.KeyG || (R.nade && K.KeyB))) { medStop(u); IN.lmbEdge = false; IN.lmb = false; }
  const healing = u.heal > 0;
  const wn = u.cur, W = CFG.W[wn], cls = WCLASS[wn], hammer = wn === 'hammer' && !!R.build && !healing, ws = u.w[wn];
  /* 右鍵：槍／弓／彈弓＝瞄準；拿盾或傘＝舉起；拿錘子＝建造輪盤 */
  let adsT = 0; u.guard = false;
  if (hammer) { if (IN.rmb && !BLD.open && u.busy <= 0) openWheel(); else if (!IN.rmb && BLD.open) closeWheel(true); }
  else { closeWheel(false); if (healing) { /* 雙手沒空 */ } else if (cls === 'gun' || cls === 'bow' || cls === 'sling' || W.load) adsT = IN.rmb ? 1 : 0; else if (u.gear.blocker > 0) u.guard = IN.rmb && u.atkT > 0.3 && u.busy <= 0; }
  CAM.ads = lerp(CAM.ads, adsT, Math.min(1, dt * 11)); if (!adsT && CAM.ads < 0.012) CAM.ads = 0;
  playerInteract(dt); playerBuild(dt);
  const f = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), busy = u.busy > 0, SK = CFG.STANCE;
  /* 蹲着：跳躍鍵和奔跑都是先站起來 */
  if (u.st && K.Space) { u.st = 0; K.Space = false; }
  if (u.st && (K.ShiftLeft || K.ShiftRight) && f > 0 && !busy && !healing && !adsT) u.st = 0;
  const up = u.stK < 0.4, trig = (cls === 'gun' || !!W.load) && (IN.lmb || IN.lmbEdge || u.atkT < 0.3);          // 扣着槍的扳機，或者剛開過槍：不能奔跑
  u.sprint = !!(K.ShiftLeft || K.ShiftRight) && f > 0 && up && u.stam > 2 && !busy && !healing && !adsT && !u.guard && u.draw <= 0 && u.wind <= 0 && u.spr <= 0 && !trig; if (u.sprint) u.stam = Math.max(0, u.stam - 13 * dt);
  CAM.runK = lerp(CAM.runK, u.sprint ? 1 : 0, Math.min(1, dt * 8));
  const sp = R.speed * (u.sprint ? 1.36 : 1) * (f < 0 ? 0.8 : 1) * (busy ? 0 : 1) * (healing ? CFG.MED.slow : 1) * slowed(u) * (1 - CAM.ads * 0.4) * (u.guard ? 0.6 : 1) * (u.draw > 0 ? 0.72 : 1) * stv(SK.speed, u.stK), l = hyp(f, s) || 1, ca = Math.cos(u.ang), sa = Math.sin(u.ang);
  if (K.Space && u.onG && !busy && up) { u.vy = 5.8; u.onG = false; u.y += 0.02; }
  const air = !u.onG, vy0 = u.vy; unitPhys(u, (ca * f - sa * s) / l * sp, (sa * f + ca * s) / l * sp, dt); if (air && u.onG && vy0 < -4) CAM.land = Math.min(1, -vy0 / 9);
  if (busy) { u.busy = Math.max(0, u.busy - dt); u.draw = 0; u.wind = 0; IN.lmbEdge = false; return; }
  if (healing) { u.draw = 0; u.wind = 0; IN.lmbEdge = false; return; }
  if (CAM.swT > 0 || BLD.open || (hammer && !K.KeyG)) { u.draw = 0; u.wind = 0; IN.lmbEdge = false; return; }
  /* G：投擲（步兵的磚頭、火魔法師的汽油彈、工兵的美工刀、西瓜佬的西瓜）——按住看落點圈，放開擲出，之後自動換回原來的武器。有第三件近戰武器的（20XX）：按住就揮，放開換回。20XX 的手榴彈同樣做法，用 B */
  const nd = !!(R.nade && K.KeyB && (wn === R.nade || u.w[R.nade].mag > 0)), tw = nd ? R.nade : thrown(R) || R.mel || null, gDown = nd || !!(tw && K.KeyG), slot = w => Math.max(0, slotsOf(u).indexOf(w));
  if (gDown && wn !== tw) { IN.gBack = wn; u.cur = tw; u.slot = slot(tw); u.draw = 0; u.wind = 0; IN.lmbEdge = false; return; }
  if (IN.gBack && !gDown && u.wind <= 0 && u.atkT > 0.42) { const bk = IN.gBack; IN.gBack = null; if (u.w[bk] || bk === R.prim) { u.cur = bk; u.slot = slot(bk); CAM.swT = 0.12; } IN.lmbEdge = false; return; }
  /* 左鍵 */
  const down = IN.lmb || IN.lmbEdge || (gDown && wn === tw), dir = aimDir(u);
  if (trig && down && CAM.runK > 0.3) return;          // 奔跑時槍垂在身旁，要先舉回身前。按下的那一下留着，舉好就打
  if (W.load) xTrigger(u, wn, W, ws, dir, down);          // 步槍、火箭筒、無後坐力炮（20XX）
  else if (W.melee) { if (down && !fireW(u, wn, dir) && ws.cd <= 0 && u.stam < CFG.STAM.cost[wn]) UI.noStam = 0.4; }
  else if (W.cut && !gDown && u.wind <= 0) { if (down && !fireW(u, wn, null) && ws.cd <= 0) { if (ws.mag > 0) UI.noStam = 0.4; else dryNote(wn); } }          // 美工刀：左鍵近身劃，按 G 才是擲
  else if (cls === 'bow') {            // 按住拉弓，放開射出
    if (down) { if (ws.cd <= 0) u.draw = Math.min(1, u.draw + dt / W.drawT); } else if (u.draw > 0) { if (u.draw >= 0.3 && fireW(u, wn, dir, u.draw)) CAM.kick += 0.012; u.draw = 0; } }
  else if (cls === 'sling') {          // 按住連發
    if (down) { u.draw = Math.min(1, u.draw + dt / 0.26); if (u.draw >= 1 && ws.cd <= 0) { if (fireW(u, wn, dir, 1)) { CAM.kick += 0.008; u.draw = 0; } } } else u.draw = 0; }
  else if (lobbed(cls)) {           // 按住蓄力（看落點），放開擲出
    const tired = u.stam < (CFG.STAM.cost[wn] || 0), has = ws && (!W.mag || ws.mag > 0) && !tired; if (down && ws && ws.cd <= 0 && !has) { if (tired) UI.noStam = 0.4; else dryNote(wn); }
    if (down && has && ws.cd <= 0) u.wind = Math.min(1, u.wind + dt / 0.3); else if (!down && u.wind > 0) { if (fireW(u, wn, dir, 1)) CAM.kick += 0.012; u.wind = 0; } else if (!has) u.wind = 0; }
  else if (cls === 'spray') { if (down && !sprayW(u, wn, dir, dt)) dryNote(wn); }          // 按住連續噴
  else if (down) { if (ws && ws.rel > 0 && ws.mag > 0 && IN.lmbEdge) stopReload(ws, W);          // 裝到一半想開火：停止裝填，收尾那一步做完就可以打
    else if (fireW(u, wn, dir)) CAM.kick += wn === 'rubber' ? 0.035 : wn === 'pepperball' ? 0.007 : 0.022; }
  IN.lmbEdge = false;
}
function cataAim(b) {             // 俯仰決定射程
  const W = CFG.W.cracker, th = clamp(0.36 + CAM.pitch * 0.9, 0.1, 0.78), R = W.speed * W.speed * Math.sin(2 * th) / W.grav, x = b.x + Math.cos(b.ang) * R, z = b.z + Math.sin(b.ang) * R; if (!inWorld(x, z)) return null;
  return [x, floorAt(x, z, b.y + 3), z];
}
/* 拋物線的飛行物現在放出去會怎樣飛：由 (x, y, z) 以速度 (vx, vy, vz) 出發，和 updProjs 同一條算式——每幀 1/60 秒，一幀飛過半米以上就分成幾小步——
   碰到牆、地面、擋飛行物的建造物、車、擋在中間的人為止。人只算現在站在彈道上的對方（自己人穿得過去，坐在車裡的由車擋），他們走開了落點就變。
   LOB.p＝每一幀開始時的位置（x、y、z 連續排），最後一點是碰到東西之前的位置（打在人身上的話，是打中的那一點）；LOB.n＝點數；LOB.at＝落點（落在哪一點的地面，和 addZone 用同一條算式）。
   回傳 LOB.at；7 秒內甚麼都沒有碰到（飛行物到時自己消失）就回傳 null */
const LOB = { p: new Float32Array(3 * 421), n: 0, at: [0, 0, 0] }, _lm = [];
function lobFly(x, y, z, vx, vy, vz, g) {
  const P = LOB.p, dt = 1 / 60, M = _lm; LOB.n = 0; M.length = 0; for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) if (e.alive && !e.veh && e !== PL && !mate(e, PL.side)) M.push(e);
  for (let k = 0; k < 420; k++) { P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; LOB.n = k + 1; const n = Math.max(1, Math.ceil(hyp3(vx, vy, vz) * dt / 0.5)), h = dt / n;
    for (let s = 0; s < n; s++) { vy -= g * h; const nx = x + vx * h, ny = y + vy * h, nz = z + vz * h;
      if (!inWorld(nx, nz) || solidAt((x + nx) / 2, (y + ny) / 2, (z + nz) / 2) || solidAt(nx, ny, nz) || projBarr(nx, ny, nz) || projVeh(nx, ny, nz)) {
        if (s) { P[LOB.n * 3] = x; P[LOB.n * 3 + 1] = y; P[LOB.n * 3 + 2] = z; LOB.n++; } LOB.at[0] = x; LOB.at[1] = floorAt(x, z, y + 0.8); LOB.at[2] = z; return LOB.at; }
      for (let i = 0; i < M.length; i++) { const e = M[i]; if (Math.abs(e.x - nx) > 2.1 || Math.abs(e.z - nz) > 2.1 || !hitUnit(e, nx, ny, nz, vx, vz)) continue;          // 身體最長是滑倒時的 1.6 米，再加半徑
        P[LOB.n * 3] = nx; P[LOB.n * 3 + 1] = ny; P[LOB.n * 3 + 2] = nz; LOB.n++; LOB.at[0] = nx; LOB.at[1] = floorAt(nx, nz, ny + 0.8); LOB.at[2] = nz; return LOB.at; }
      x = nx; y = ny; z = nz; } }
  return null;
}
/* 玩家手上的拋物線武器現在放手：由眼睛前面出發（貼着牆就近一點，和 fireW 一樣）。20XX 的手榴彈會彈、會滾，引信燒完才爆：那一種由 xNadePath 算 */
function lobPath(wn) {
  const W = CFG.W[wn], u = PL, d = aimDir(u); if (W.fuse) return xNadePath(u, wn, d);
  const y0 = eyeY(u) - 0.08, f = rayHit(u.x, y0, u.z, d[0], d[1], d[2], 0.5) < 0.5 || solidAt(u.x + d[0] * 0.5, y0 + d[1] * 0.5, u.z + d[2] * 0.5) ? 0.2 : 0.5;
  return lobFly(u.x + d[0] * f, y0 + d[1] * f, u.z + d[2] * f, d[0] * W.speed, d[1] * W.speed, d[2] * W.speed, W.grav);
}
/* 投石機瞄着 p 現在發射：爆竹由叉頂出發，仰角和 cataFire 用同一條算式。打不到那一點（太遠、太高）就沒有軌跡，回傳 null */
function cataPath(b, p) {
  const W = CFG.W.cracker, sx = b.x + Math.cos(b.ang) * CATA.fx, sy = b.y + CATA.fy, sz = b.z + Math.sin(b.ang) * CATA.fx, dx = p[0] - sx, dz = p[2] - sz, d = hyp(dx, dz) || 1, th = ballistic(d, p[1] - sy, W.speed, W.grav, false); LOB.n = 0; if (th === null) return null;
  const c = Math.cos(th) * W.speed / d; return lobFly(sx, sy, sz, dx * c, Math.sin(th) * W.speed, dz * c, W.grav);
}
/* 把 LOB 的軌跡畫成一串小圓點，每一點是一塊面向鏡頭的小圓片，越遠越大一點，看上去大小差不多。
   手擲的（hand = 1）由眼睛前面出發，第一人稱看過去整條軌跡會疊成畫面正中的一條直線；所以頭一段由手邊（右下方）畫起，在 ARC.blend 之內彎回真正的軌跡，後半段和落點分毫不差。投石機的（hand = 0）照實畫。
   離手 ARC.from 米之後才開始；點與點在畫面上相隔 ARC.step（畫面高度的幾分之幾），遠處不會擠成一條實線；最多 ARC.n 點 */
const ARC = { n: 96, k: 8, from: 0.8, step: 0.021, hand: [0.2, -0.17], blend: [3, 9], c: [], s: [] }; for (let j = 0; j < ARC.k; j++) { ARC.c.push(Math.cos(j / ARC.k * TAU)); ARC.s.push(Math.sin(j / ARC.k * TAU)); }
const _av = new THREE.Vector3();
function lobDots(hand) {
  const m = BLD.arc, P = LOB.p, n = LOB.n, A = m.geometry.attributes.position.array, cam = G3.camera, e = cam.matrixWorld.elements, c = cam.position, K = ARC.k, hx = ARC.hand[0] * hand, hy = ARC.hand[1] * hand; let len = 0;
  for (let k = 1; k < n; k++) len += hyp3(P[k * 3] - P[k * 3 - 3], P[k * 3 + 1] - P[k * 3 - 2], P[k * 3 + 2] - P[k * 3 - 1]);
  const D = clamp(len * 0.45, ARC.blend[0], ARC.blend[1]); let run = 0, q = 0, lx = 9, ly = 9;
  for (let k = 1; k < n && q < ARC.n; k++) { const x0 = P[k * 3 - 3], y0 = P[k * 3 - 2], z0 = P[k * 3 - 1], dx = P[k * 3] - x0, dy = P[k * 3 + 1] - y0, dz = P[k * 3 + 2] - z0, l = hyp3(dx, dy, dz);
    for (let i = 1; i <= 3 && q < ARC.n; i++) { const t = i / 3, s = run + l * t; if (s < ARC.from) continue; const w = 1 - sstep(s, 0, D), ox = hx * w, oy = hy * w, x = x0 + dx * t + e[0] * ox + e[4] * oy, y = y0 + dy * t + e[1] * ox + e[5] * oy, z = z0 + dz * t + e[2] * ox + e[6] * oy;
      _av.set(x, y, z).project(cam); const sx = _av.x * cam.aspect * 0.5, sy = _av.y * 0.5; if (_av.z > 1 || hyp(sx - lx, sy - ly) < ARC.step) continue; lx = sx; ly = sy;
      const r = 0.007 + 0.0062 * hyp3(x - c.x, y - c.y, z - c.z); let o = q * (K + 1) * 3; A[o] = x; A[o + 1] = y; A[o + 2] = z;
      for (let j = 0; j < K; j++) { const a = ARC.c[j] * r, b = ARC.s[j] * r; o += 3; A[o] = x + e[0] * a + e[4] * b; A[o + 1] = y + e[1] * a + e[5] * b; A[o + 2] = z + e[2] * a + e[6] * b; } q++; }
    run += l; }
  m.geometry.setDrawRange(0, q * K * 3); m.geometry.attributes.position.needsUpdate = true; m.visible = q > 0;
}

/* ---------- 鏡頭 ---------- */
/* 沒有防毒面具，吸入了催淚煙（CAM.gasT＝最近一次）：天旋地轉，走出煙區才慢慢停下來。回傳程度（0 至 1）。
   望的方向會左右上下搖擺——準星指着哪裡，就真的打向哪裡；畫面傾側、景物拉長壓扁只是視覺（見 cameraTick 最後） */
const swayAt = t => Math.sin(t * 1.1) * 0.17 + Math.sin(t * 2.3 + 1) * 0.05;
function sickTick(u, dt) {
  const g = GS.t - CAM.gasT, on = SAVE.opt.sway && u.alive && !u.veh && g >= 0 && g < 0.8; CAM.sick = clamp(CAM.sick + dt * (on ? 1.1 : -0.8), 0, 1); if (CAM.sick <= 0) return 0;
  const k = ease(CAM.sick), t0 = CAM.sickT, t = CAM.sickT = t0 + dt; CAM.ang += (swayAt(t) - swayAt(t0)) * k; CAM.pitch = clamp(CAM.pitch + (swayAt(t * 0.8 + 2) - swayAt(t0 * 0.8 + 2)) * 0.6 * k, -1.45, 1.45); return k;
}
/* 司機眼睛在世界的位置 */
const _ce = [0, 0, 0];
function cabEye(v, D) {
  const [x, y, z] = D.eye, c = Math.cos(v.pit), s = Math.sin(v.pit), w = vehWorld(v, x * c - y * s, z); _ce[0] = w[0]; _ce[1] = v.y + x * s + y * c; _ce[2] = w[1]; return _ce;
}
/* 換上（v）或者收起（null）車廂。坐在裡面的時候，整部車的外殼不畫 */
function cabShow(v) {
  const q = CAM.cab; if (q && q.v !== v) { q.o.g.visible = false; q.v.mesh.visible = true; CAM.cab = null; } if (!v) return;
  const o = cabOf(v.kind), g = o.g; if (!CAM.cab) { G3.scene.add(g); g.visible = true; CAM.cab = { v, o }; } v.mesh.visible = false; g.position.copy(v.mesh.position); g.rotation.copy(v.mesh.rotation);
  if (o.wheel) o.wheel.rotation.x = CAM.whl; if (o.dial) cabDial(o.dial, Math.abs(v.spd) * 3.6, v.hp / v.max); if (o.led) cabLed(o.led, Math.abs(v.spd) * 3.6); g.updateMatrixWorld(true);
}
/* 湊到瞄準鏡前面（v）或者離開（null）：看着鏡的時候，自己的車不畫 */
function vehHide(v) { if (CAM.hid && CAM.hid !== v) CAM.hid.mesh.visible = true; CAM.hid = v; if (v) v.mesh.visible = false; }
/* 司機握着方向盤的雙手。方向盤轉得多，手就在邊上滑過去，不會扭成一團 */
const _cs = [0, 0, 0], _ch = [0, 0, 0], _cel = [0, 0, 0], _cp = [0, -1, 0];
function drawDriver() {
  const o = CAM.cab.o, D = o.D, u = PL; if (!D.wheel) return; const [x, y, z, r, t] = D.wheel, K = garbOf(u), L3 = u.look, cl = L3 ? (L3.bare ? L3.skin : 0xf0eee7) : K.cloth, fo = L3 ? L3.skin : K.fore, cm = K.camo ? POOL[K.camo] : undefined; setRootM(o.g.matrixWorld);
  for (const s of [-1, 1]) { const a = s * 1.0 + clamp(CAM.whl, -0.75, 0.75), q = Math.cos(a) * r; _ch[0] = x + q * Math.sin(t) - 0.03; _ch[1] = y + q * Math.cos(t); _ch[2] = z + Math.sin(a) * r; _cs[0] = D.eye[0] - 0.06; _cs[1] = D.eye[1] - 0.36; _cs[2] = D.eye[2] + s * 0.2; _cp[2] = s * 0.45;
    ik2(_cs, _ch, 0.33, 0.33, _cp, _cel); SEG(_cs, _cel, 0.115, 0.115, cl, cm); SEG(_cel, _ch, 0.095, 0.095, fo || cl, cm); P(LOD.body, _ch[0], _ch[1], _ch[2], a, 0, -t, 0, 0, 0, 0.075, 0.1, 0.07, fo || K.glove || 0x0e0f11); }
}
/* 跟隨鏡頭向後伸得出多遠：除了牆，車、殘骸和夠高的工事一樣擋住。起點已經在那件東西裡面（倒在殘骸上）就不算 */
function boomFree(x, y, z, dx, dy, dz, max) {
  let f = rayHit(x, y, z, dx, dy, dz, max);
  for (const v of GS.vehs) if (!v.dead && hyp(v.x - x, v.z - z) < max + CFG.VEH[v.kind].len) { const d = rayVeh(v, x, y, z, dx, dy, dz, f); if (d > 0.05) f = d; }
  for (const b of GS.barrs) { if (!(b.blockU || b.type === 'wreck') || b.flat || hyp(b.x - x, b.z - z) > max + b.r + b.hl) continue; const inn = t => y + dy * t < b.y + b.h + 0.1 && barrDist(b, x + dx * t, z + dz * t) < b.r + 0.1; if (inn(0)) continue; for (let t = 0.2; t < f; t += 0.2) if (inn(t)) { f = t; break; } }
  return f;
}
const _wa = new THREE.Matrix4(), _wb = new THREE.Matrix4();
function cameraTick(dt) {
  if (DLC.on && xCam(dt)) { cabShow(null); vehHide(null); return; }
  let cabOn = null, hid = null; const sick = sickTick(PL, dt), cam = G3.camera, u = PL; const lens = DLC.on ? xBreath(u, dt) : 0; let px, py, pz, a = CAM.ang, p = CAM.pitch + CAM.kick, fovT = SAVE.opt.fov, roll = 0;          // lens：正望着狙擊瞄準鏡的程度（20XX）
  const sh = GS.shake; GS.shake = Math.max(0, GS.shake - dt * 1.8);
  /* 跟隨鏡頭：由目標點向後伸出一支「吊臂」，被牆或天花擋住就縮短。縮短即時生效，放長則慢慢放——鏡頭掃過柱子、路牌時不會一下一下地跳。 */
  const third = (dist, up, tx, ty, tz) => { const cp = Math.cos(p), dx = -Math.cos(a) * cp, dy = -Math.sin(p), dz = -Math.sin(a) * cp, free = Math.max(0.6, (u.veh || u.cata ? rayHit : boomFree)(tx, ty, tz, dx, dy, dz, dist) - 0.35);
    const d = CAM.boom = free < CAM.boom ? free : Math.min(free, CAM.boom + dt * 9); px = tx + dx * d; py = ty + dy * d + up; pz = tz + dz * d; return free; };
  if (!u.alive) { a = CAM.ang + CAM.dead * 0.25; p = -0.5; third(6.5, 0.4, u.x, u.y + 1, u.z); }
  else if (u.veh) { const v = u.veh, C = CFG.VEH[v.kind], need = C.len * 0.5 + 1.6, p0 = p; let vw = vehView(v);
    /* 車尾的跟隨鏡頭伸不出去（有蓋車場、橋底、貼着牆），自動改用第一人稱（沒有車廂的用武器視角）：否則鏡頭會縮進車身裡 */
    if (vw !== 1) { p = clamp(p, -0.9, 0.25) - 0.12; const free = third(C.len * 1.5 + 2.5, 0.6, v.x, v.y + C.hgt + 0.6, v.z); CAM.vblk = free < need ? 0.5 : Math.max(0, CAM.vblk - dt); if (CAM.vblk > 0) vw = CAB[v.kind] ? 2 : 1; }
    /* 武器視角：鏡頭架在炮管的後上方，跟着炮塔轉。望的是滑鼠指着的方向，炮管自己轉過來。按住右鍵，鏡頭移到炮管上面，看着瞄準鏡 */
    if (vw === 1) { const q = C.mg ? xMgPivot(v) : jetPivot(v), g = GCAM[C.mg ? C.mg.cannon ? 'cannon' : 'mg' : 'jet'], k = g[4] ? ease(CAM.ads) : 0, b = g[0] * (1 - k); p = clamp(p0, -0.6, 0.65); px = q[0] - Math.cos(v.tur) * b; py = q[1] + lerp(g[1], g[4] || g[1], k); pz = q[2] - Math.sin(v.tur) * b; CAM.boom = 0; fovT = lerp(fovT - g[2], g[3], CAM.ads); if (k > 0.5) hid = v; }
    /* 第一人稱：坐在司機位（見 CAB） */
    else if (vw === 2) { const D = CAB[v.kind], sp = Math.abs(v.spd), jt = Math.min(1, sp / 14) * 0.006, r = angDiff(v.ang, a), w = cabEye(v, D); p = clamp(CAM.pitch + CAM.kick, -1.1, 0.8) + v.pit * Math.cos(r); roll = -v.pit * Math.sin(r) - v.steer * Math.min(1, sp / 10) * 0.022;
        px = w[0]; pz = w[2]; py = w[1] + Math.sin(GS.t * 41) * jt + Math.sin(GS.t * 23) * jt * 0.7; CAM.boom = 0; cabOn = v; }
    fovT += Math.abs(v.spd) * 0.6 * (1 - CAM.ads); }
  else if (u.cata) { p = clamp(p, -0.6, 0.5);
    /* 投石機：預設第一人稱——鏡頭在兩根叉柱後面、比叉頂高一點（拉滿的皮兜在鏡頭下面，不擋視線；頭頂有樓板就壓低）。
       按 V 換成機後的跟隨鏡頭；跟隨鏡頭伸不出去（議事廳裡背後就是牆）就自動用回第一人稱 */
    const b = u.cata; if (CAM.third) CAM.vblk = third(7.5, 1, b.x, b.y + 2.6, b.z) < 4.5 ? 0.5 : Math.max(0, CAM.vblk - dt);
    CAM.cfp = !CAM.third || CAM.vblk > 0;
    if (CAM.cfp) { px = b.x - Math.cos(b.ang) * 1.4; pz = b.z - Math.sin(b.ang) * 1.4; py = b.y + 1.5 + Math.min(1.5, rayHit(px, b.y + 1.5, pz, 0, 1, 0, 1.8) - 0.3); CAM.boom = 0; } else p -= 0.1; }
  else if (CAM.third && lens < 0.5) third(3.8, 0.25, u.x, eyeY(u) + 0.1, u.z);
  else { const k = clamp(u.spd / 6, 0, 1) * (1 - CAM.ads * 0.7); px = u.x; py = eyeY(u) - (u.busy > 0 ? 0.3 : 0) + Math.abs(Math.cos(u.walk)) * k * 0.03 - CAM.land * 0.09; pz = u.z; fovT += CAM.runK * 5 - CAM.ads * (ADS_FOV[u.cur] || 0); if (lens > 0) { fovT = lerp(fovT, CFG.W[u.cur].scope, ease(clamp((lens - 0.35) / 0.6, 0, 1))); CAM.boom = 0; }
    if (u.trip > 0) { const q = tripK(u); py = lerp(py, u.y + 0.34, q); px -= Math.cos(a) * 0.55 * q; pz -= Math.sin(a) * 0.55 * q; p = clamp(p + 0.85 * q, -1.45, 1.45); roll = 0.22 * q; } }          // 滑倒：仰面跌在地上，望着天
  if (sh > 0) { px += (Math.random() - 0.5) * sh * 0.25; py += (Math.random() - 0.5) * sh * 0.25; pz += (Math.random() - 0.5) * sh * 0.25; }
  if (sick > 0) { roll += Math.sin(CAM.sickT * 0.9) * 0.2 * sick; fovT += Math.sin(CAM.sickT * 1.3) * 10 * sick; }
  cam.position.set(px, py, pz); const cp = Math.cos(p); cam.lookAt(px + Math.cos(a) * cp, py + Math.sin(p), pz + Math.sin(a) * cp); if (roll) cam.rotateZ(roll);
  if (Math.abs(cam.fov - fovT) > 0.05 || CAM.warp) { cam.fov = lerp(cam.fov, fovT, Math.min(1, dt * 12)); cam.updateProjectionMatrix(); CAM.warp = false; }
  if (sick > 0) { const th = CAM.sickT * 0.7, s = 1 + 0.26 * sick * (0.6 + 0.4 * Math.sin(CAM.sickT * 1.7)); cam.projectionMatrix.multiply(_wa.makeRotationZ(th)).multiply(_wb.makeScale(s, 1 / s, 1)).multiply(_wa.makeRotationZ(-th)); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); CAM.warp = true; }          // 沿着一條慢慢轉的軸拉長、壓扁；畫面正中不動
  cam.updateMatrixWorld(); G3.sky.position.copy(cam.position); sunFollow(u.x, u.y, u.z); cabShow(cabOn); vehHide(hid);
}
function menuCamera(dt) {              // 選單背景：繞着戰場慢慢飛
  CAM.menuT += dt; const M = WD.map; if (!M) return; const cp = M.design.cp || { x: M.W * 0.36, z: M.H * 0.6 }, t = CAM.menuT * 0.05, r = 95, cam = G3.camera;
  const x = clamp(cp.x + Math.cos(t) * r, 5, M.W - 5), z = clamp(cp.z + Math.sin(t) * r, 5, M.H - 5), gy = floorAt(cp.x, cp.z, lvTop(cp.up));
  cam.position.set(x, gy + 42, z); cam.lookAt(cp.x, gy + 4, cp.z); if (cam.fov !== 62) { cam.fov = 62; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); G3.sky.position.copy(cam.position); sunFollow(cp.x, gy, cp.z);
}

/* ---------- 畫動態物件 ---------- */
const _fm = new THREE.Matrix4(), _FIX = new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1);       // 模型座標（+X 前、+Z 右）→ 鏡頭座標（−Z 前、+X 右）
/* 第一人稱手上的東西。畫進另一組池（FPP，見 13_models.js），景物畫完才畫，所以伸到鏡頭前面一米多的傘、長槍、木棍不會插進面前的牆、路障和車 */
function drawFP() {
  const u = PL, a = _an, ads = CAM.ads, k = clamp(u.spd / 6, 0, 1) * (1 - ads * 0.85);
  _fm.copy(G3.camera.matrixWorld).multiply(_FIX); setRootM(_fm);
  a.ads = ads; a.aimK = 0; a.runK = CAM.runK; a.guard = u.guardK; a.swing = 0; a.cloth = u.look ? (u.look.bare ? u.look.skin : 0xf0eee7) : garbOf(u).cloth; a.fore = u.look ? u.look.skin : garbOf(u).fore; a.camo = garbOf(u).camo; a.glove = garbOf(u).glove || 0x0e0f11;
  a.bx = Math.sin(u.walk) * k * 0.013; a.by = -Math.abs(Math.cos(u.walk)) * k * 0.011 - CAM.swT / 0.26 * 0.24 - CAM.land * 0.04 - (u.busy > 0 ? 0.05 : 0);
  a.sx = -CAM.sx * (1 - ads * 0.6); a.sy = CAM.sy * (1 - ads * 0.6);
  setAim(0, 0, 0, 0); _sR[0] = 0.1; _sR[1] = -0.26; _sR[2] = 0.2; _sL[0] = 0.1; _sL[1] = -0.26; _sL[2] = -0.2;
  FPP.on = true; drawHeld(u, true, a); FPP.on = false;
}
/* 水柱：空中的水（見 jetTick）逐粒連成一條永遠面向鏡頭的帶子，兩邊漸漸變淡，離炮口越久越粗、越散；外面再有一層更闊、更淡的水氣。
   編號相連的才連起來：中間有人擋住、或者停過水，就是兩截。每條水柱一個網格（JETS），每一幀重寫頂點 */
const JETS = [], JET_N = 240;          // JET_N：一個網格最多多少塊四邊形
function jetMesh() {
  const g = new THREE.BufferGeometry(), nv = JET_N * 4, ix = [], up = new Float32Array(nv * 3), dyn = (k, n) => { const a = new THREE.BufferAttribute(new Float32Array(nv * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); };
  for (let i = 0; i < nv; i++) up[i * 3 + 1] = 1; for (let i = 0; i < JET_N; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(ix); g.setAttribute('normal', new THREE.BufferAttribute(up, 3)); dyn('position', 3); dyn('uv', 2); dyn('color', 4);
  if (!JETS.mat) { const tex = canvasTex(64, 128, (c, w, h) => { const d = c.createImageData(w, h), r = mulberry(41), col = []; for (let x = 0; x < w; x++) col.push(0.7 + 0.3 * r());          // 一絲絲順着水流方向的紋
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = 1 - Math.abs((x + 0.5) / w * 2 - 1), i = (y * w + x) * 4, s = col[x] * (0.86 + 0.14 * Math.sin(y / h * TAU * 2 + x * 1.7)), t = Math.min(1, e * 1.5) * s; d.data[i] = 138 + 104 * t; d.data[i + 1] = 180 + 68 * t; d.data[i + 2] = 212 + 41 * t; d.data[i + 3] = 255 * Math.min(1, Math.pow(e, 0.8) * 1.35) * (0.75 + 0.25 * s); } c.putImageData(d, 0, 0); }, [1, 1]);
    JETS.mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, emissive: 0xbfd2dc, emissiveIntensity: 0.22 }); }
  const m = new THREE.Mesh(g, JETS.mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; G3.scene.add(m); JETS.push(m); return m;
}
const _jw = new Float32Array(120 * 10);          // 水柱上每一點：位置（3）、編號、飛了多久、濃淡、和前一點連不連（0／1）、帶子兩邊的方向（3）
function drawJet(v, m) {
  m.material = DLC.on ? xJetMat() : JETS.mat;
  const Q = v.jq, n = Q.length, h = v.jh, W = _jw, A = m.geometry.attributes, P = A.position.array, U = A.uv.array, K = A.color.array, c = G3.camera.position, near = GS.t - h.at < 0.2; let N = 0, k = 0;
  const put = (x, y, z, id, t, a, ln) => { if (N >= 120) return; const i = N++ * 10; W[i] = x; W[i + 1] = y; W[i + 2] = z; W[i + 3] = id; W[i + 4] = t; W[i + 5] = a; W[i + 6] = ln; };
  const live = v.jon && n && Q[n - 1].n === v.jn, land = n && Q[0].n === h.n + 1 && near;
  for (let i = 0; i < n; i++) { const q = Q[i], hit = near && q.n === h.n + 1, a = Math.min(1, land ? 1 : (i + 0.2) / 3, live ? 1 : (n - 1 - i + 0.2) / 3);          // a：還在空中的兩端漸漸變淡，不會一刀切斷
    if (hit) put(h.x, h.y, h.z, h.n, GS.t - h.t, 0.8, 0); put(q.x, q.y, q.z, q.n, GS.t - q.t, a, hit || (i && Q[i - 1].n === q.n - 1) ? 1 : 0); }
  if (live) { const p = jetPivot(v), r = Math.cos(v.tp) * JGUN.l; put(p[0] + Math.cos(v.tur) * r, p[1] + Math.sin(v.tp) * JGUN.l, p[2] + Math.sin(v.tur) * r, v.jn + v.jt / CFG.JET.step, 0, 1, 1); }          // 最後一點：炮口
  /* 帶子兩邊的方向：和水流（前後兩點的連線）、望過去的視線都垂直。相鄰兩塊共用同一點，彎的地方就沒有縫；和上一點相反就反過來，免得帶子扭成一個結 */
  for (let i = 0; i < N; i++) { const o = i * 10, a = W[o + 6] ? o - 10 : o, b = i + 1 < N && W[o + 16] ? o + 10 : o, dx = W[b] - W[a], dy = W[b + 1] - W[a + 1], dz = W[b + 2] - W[a + 2], ex = c.x - W[o], ey = c.y - W[o + 1], ez = c.z - W[o + 2];
    let sx = dy * ez - dz * ey, sy = dz * ex - dx * ez, sz = dx * ey - dy * ex; const l = hyp3(sx, sy, sz); if (l < 1e-4 && W[o + 6]) { sx = W[o - 3]; sy = W[o - 2]; sz = W[o - 1]; } else { const g = (W[o + 6] && sx * W[o - 3] + sy * W[o - 2] + sz * W[o - 1] < 0 ? -1 : 1) / (l || 1); sx *= g; sy *= g; sz *= g; } W[o + 7] = sx; W[o + 8] = sy; W[o + 9] = sz; }
  for (let y = 0; y < 2; y++) for (let i = 1; i < N && k < JET_N; i++) { if (!W[i * 10 + 6]) continue;          // 先畫外面的水氣，再畫中間的水
    for (let e = 0; e < 4; e++) { const o = (e < 2 ? i - 1 : i) * 10, t = W[o + 4], w = (0.11 + Math.min(0.6, t * 0.26)) * (y ? 1.5 : 3.4) * (e & 1 ? 1 : -1), q = k * 4 + e; P[q * 3] = W[o] + W[o + 7] * w; P[q * 3 + 1] = W[o + 1] + W[o + 8] * w; P[q * 3 + 2] = W[o + 2] + W[o + 9] * w; U[q * 2] = e & 1; U[q * 2 + 1] = W[o + 3] * 0.21; K[q * 4] = K[q * 4 + 1] = K[q * 4 + 2] = 1; K[q * 4 + 3] = W[o + 5] * (y ? 1 - Math.min(0.4, t * 0.2) : 0.25); } k++; }
  m.geometry.setDrawRange(0, k * 6); A.position.needsUpdate = A.uv.needsUpdate = A.color.needsUpdate = true; m.visible = k > 0;
}
/* 第一人稱的鏡頭是不是在 u 的身體裡面。按他的朝向量：身後到背脊、身前到伸出去的手和武器、左右到兩邊手臂，高度由腳到頭頂 */
function camInside(u, V, px, py, pz) {
  if (py < u.y - 0.2 || py > u.y + hitTop(u) + 0.1) return false; const dx = px - V.x, dz = pz - V.z, c = Math.cos(u.ang), s = Math.sin(u.ang), f = dx * c + dz * s;
  return f > -0.38 && f < 0.55 && Math.abs(dz * c - dx * s) < 0.42;
}
function drawWorldObjects() {
  poolsBegin(); blobBegin(); const S = POOL.ball, lens = DLC.on && xLens(PL) >= 0.5, fp = PL && PL.alive && (!CAM.third || lens) && !PL.veh && !PL.cata && !(GS.x && GS.x.view), px = G3.camera.position.x, py = G3.camera.position.y, pz = G3.camera.position.z, lit = !!WD.lit;
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) {
    if (u.veh) continue;
    if (u === PL && (fp || (u.cata && CAM.cfp))) continue; if (!u.alive && u.deadT > 6) continue;
    const d = Math.abs(u.x - px) + Math.abs(u.z - pz); if (d > 420) continue;
    const V = u === PL ? u : unitView(u);
    if (fp && u !== PL && u.alive && u.side === PL.side && d < 2 && camInside(u, V, px, py, pz)) continue;          // 同一方的人玩家可以直接穿過去（見 separate）：鏡頭在他的身體裡面就不畫，否則滿畫面都是模型的內側。對方的人會把玩家擋開，照常畫
    lod(d < (SH.uHi.value ? G3.q.lod : 14) || (lens && xInLens(u))); if (lit) _tint = litAt(u.x, u.y, u.z); drawUnit(u); _tint = 1; if (d < 90) castAdd(u, V.x, u.y, V.z);
    if (u.alive && u !== PL && mate(u, PL.side)) { if (DLC.on) xMarker(u, markK(d)); else drawMarker(u, PL.side === 'pol' ? 0x4aa3ff : 0xf2c230, markK(d)); }
  }
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) if (!v.dead) { const C = CFG.VEH[v.kind]; blobAdd(v.x, v.y, v.z, C.len * 1.3, C.wid * 1.7, v.ang); }
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.mesh && (b.blockU || b.type === 'wreck') && Math.abs(b.x - px) + Math.abs(b.z - pz) < 170) blobAdd(b.x, b.y, b.z, ((b.hl || 0) + b.r) * 2.6, b.r * 3.4, b.ang + Math.PI / 2);          // 工事和殘骸腳下的暗影：陰天、樓影裡也看得出是放在地上
  let nj = 0; for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) if (v.gun && !v.dead && v.jq.length) { drawJet(v, JETS[nj] || jetMesh()); nj++; } for (; nj < JETS.length; nj++) JETS[nj].visible = false;
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'rally' && b.side === PL.side) { setRoot(b.x, b.y + 3.7 + Math.sin(GS.t * 2.2) * 0.12, b.z, GS.t * 1.5, 0.785); PB(0, 0, 0, 0.34, 0.34, 0.34, b.side === 'pol' ? 0x4aa3ff : 0xf2c230); }
  for (let p$i = 0, p$a = GS.projs, p; (p = p$a[p$i]); p$i++) { const hv = hyp(p.vx, p.vz); setRoot(p.x, p.y, p.z, Math.atan2(p.vz, p.vx), Math.atan2(p.vy, hv), p.k === 'brick' || p.k === 'cracker' || p.k === 'melon' || p.k === 'cutter' ? p.spin : 0);
    if (p.k === 'rubber') PB(-0.3, 0, 0, 0.7, 0.045, 0.045, 0xfff0b8); else if (p.k === 'bow') { PB(-0.3, 0, 0, 0.8, 0.02, 0.02, 0xd9c9a0); PB(0.1, 0, 0, 0.08, 0.04, 0.04, 0x8a8f92); PB(-0.66, 0, 0, 0.1, 0.07, 0.01, 0xf4f2ea); }
    else if (p.k === 'slingshot') P(S, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.09, 0.09, 0.09, 0xb9b9b9); else if (p.k === 'brick') PB(0, 0, 0, 0.21, 0.1, 0.1, 0xa35a3e);
    else if (p.k === 'cutter') { PB(-0.05, 0, 0, 0.17, 0.036, 0.022, 0xf2b81f); PB(0.042, 0, 0, 0.022, 0.028, 0.016, 0x9aa3a8); PB(0.1, 0, 0, 0.1, 0.023, 0.006, 0xdfe6ea); }
    else if (p.k === 'melon') P(POOL.melon, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.31, 0.27, 0.27, 0xffffff);
    else if (p.k === 'molotov') { P(POOL.rod, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.2, 0.08, 0.08, 0x4f7a3a); P(POOL.rod, 0.13, 0, 0, 0, 0, 0, 0, 0, 0, 0.09, 0.04, 0.04, 0xffa13a); } else if (p.k === 'teargas') PB(0, 0, 0, 0.2, 0.075, 0.075, 0x8f9498); else if (p.k === 'pepperball') { P(S, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.075, 0.075, 0.075, 0xe8641c); PB(-0.16, 0, 0, 0.3, 0.028, 0.028, 0xf1b48a); } else if (p.k === 'firework') { PB(0, 0, 0, 0.3, 0.06, 0.06, 0xb5202a); PB(0.17, 0, 0, 0.06, 0.08, 0.08, 0xfff0b8); } else { PB(0, 0, 0, 0.36, 0.17, 0.17, 0xc8102e); PB(0.1, 0, 0, 0.035, 0.18, 0.18, 0xf2c230); PB(-0.1, 0, 0, 0.035, 0.18, 0.18, 0xf2c230); PB(0.24, 0.05, 0, 0.12, 0.02, 0.02, 0xe9e7df); } }      // 爆竹：一紮紅色的炮仗，兩道金紙，拖着引線
  for (const pr of WD.props) if (pr.pose && pr.gone && !pr.still) pr.pose();
  if (DLC.on) xDraw();
  lod(true); if (CAM.cab && PL.veh) drawDriver(); else if (fp && !lens && !GS.visit && !(PL.trip > 0)) { if (lit) _tint = litAt(PL.x, PL.y, PL.z); drawFP(); _tint = 1; }
  poolsEnd(); blobEnd();
}
/* 一圈小圓點（平放在 XY 平面，和 RingGeometry 一樣）：n 點排在半徑 r 的圓上，每點半徑 w */
function dotRing(n, r, w) {
  const p = [], ix = [], K = 10; for (let i = 0; i < n; i++) { const a = i / n * TAU, cx = Math.cos(a) * r, cy = Math.sin(a) * r, b = p.length / 3; p.push(cx, cy, 0); for (let j = 0; j < K; j++) { const t = j / K * TAU; p.push(cx + Math.cos(t) * w, cy + Math.sin(t) * w, 0); ix.push(b, b + 1 + j, b + 1 + (j + 1) % K); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
/* 落點圈、拋物線的軌跡、建造預覽、佔領點地標 */
function initAids() {
  jetMesh();          // 先建好一條，着色器就會在開局前編譯（見 prewarm）
  const ring = new THREE.Mesh(dotRing(24, 0.95, 0.05), new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; G3.scene.add(ring); BLD.ring = ring;
  { const N = ARC.n, K = ARC.k, g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * (K + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < N; i++) { const b = i * (K + 1); for (let j = 0; j < K; j++) ix.push(b, b + 1 + j, b + 1 + (j + 1) % K); } g.setIndex(ix); g.setDrawRange(0, 0);          /* 軌跡的小圓點：共用一個網格，每幀改頂點（見 lobDots）；材質的設定和落點圈一樣，用同一套着色器 */
    const m = BLD.arc = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; m.visible = false; G3.scene.add(m); }
  const cr = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }));
  cr.rotation.x = -Math.PI / 2; cr.visible = false; G3.scene.add(cr); BLD.cpRing = cr;
  // 汽油彈燒焦的地面：所有火場共用一個材質和一個圓形。如果每個火場各建一份、燒完就銷毀，最後一份銷毀時著色器程式也會一併刪掉，下一個汽油彈落地又要重新編譯，畫面會頓一下
  G3.mat.scorch = new THREE.MeshBasicMaterial({ color: 0x1a1512, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); G3.discGeo = new THREE.CircleGeometry(1, 14);
  G3.mat.ghostOk = new THREE.MeshBasicMaterial({ color: 0x6fdc8c, transparent: true, opacity: 0.45, depthWrite: false }); G3.mat.ghostBad = new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.4, depthWrite: false });
}
function hideAids() { if (BLD.ring) BLD.ring.visible = BLD.arc.visible = BLD.cpRing.visible = false; if (BLD.opRings) for (const r of BLD.opRings) r.visible = false; for (const k in BLD.ghost) BLD.ghost[k].visible = false; }
function aidsTick() {
  const u = PL, ring = BLD.ring; ring.visible = BLD.arc.visible = false; UI.lob = false;
  for (const k in BLD.ghost) BLD.ghost[k].visible = false;
  const cr = BLD.cpRing, cp = GS.op ? null : GS.D.cp; cr.visible = !!cp; if (GS.op) opRings(); else if (BLD.opRings && BLD.opRings[0].visible) for (const r of BLD.opRings) r.visible = false; if (cp) { cr.position.set(cp.x, GS.cpY + 0.15, cp.z); cr.scale.setScalar(cp.r); cr.material.color.setHex(GS.att > 0 ? (GS.def > 0 ? 0xff5a4d : (GS.D.attacker === 'pol' ? 0x4aa3ff : 0xf2c230)) : 0xffffff); }
  if (!u.alive || u.veh || GS.over) return;
  if (u.cata) { const p = cataAim(u.cata); if (p) { const at = cataPath(u.cata, p) || p; ring.visible = true; ring.position.set(at[0], at[1] + 0.12, at[2]); ring.scale.setScalar(CFG.W.cracker.aoe); UI.lob = true; if (SAVE.opt.arc && LOB.n) lobDots(0); } return; }          // 圓圈在算出來的落點：中途給牆、車擋住，就在擋住的地方
  const wn = u.cur, W = CFG.W[wn];
  if (W && W.arc && (!W.cut || u.wind > 0) && u.w[wn] && (!W.mag || u.w[wn].mag > 0) && CAM.swT <= 0) { const p = lobPath(wn); if (p) { ring.visible = true; ring.position.set(p[0], p[1] + 0.12, p[2]); ring.scale.setScalar(W.zr || 0.7); UI.lob = true; } if (SAVE.opt.arc && !CAM.ads) lobDots(1); }          // 舉槍瞄準（催淚彈發射器按住右鍵）時只留落點圈：小圓點是由手邊畫起的，槍舉到眼前就對不上
  const s = BLD.spot; if (s && BLD.sel && !BLD.open) { const key = BLD.sel === 'rally' ? 'rally_' + u.side : BLD.sel; let g = BLD.ghost[key]; if (!g) { g = BLD.ghost[key] = barrMesh(key, true); g.castShadow = false; g.receiveShadow = false; g.matrixAutoUpdate = true; G3.scene.add(g); }
    g.material = BLD.why ? G3.mat.ghostBad : G3.mat.ghostOk; g.visible = true; g.position.set(s[0], floorAt(s[0], s[1], u.y) + 0.03, s[1]); g.rotation.y = -s[2]; }
}

/* ---------- 圖鑑：在主畫面展示會轉動的 3D 模型 ----------
   tab＝哪一頁（prot、pol、egg）；sel＝選中哪一件。清單和資料卡的內容在 50_hud.js。
   東西會自己轉；按住拖動就由你轉（turn＝鏡頭的方位角，null＝還未動手；drag＝滑鼠上一刻的位置） */
const CDX = { on: false, tab: 'prot', sel: { k: 'role', id: 'infantry' }, key: '', lit: '', mood: null, t: 0, mesh: null, u: null, pad: null, ring: null, vw: 0, vh: 0, left: 0, a: 0, turn: null, drag: null, hidden: [] }, CDX_O = [0, 2400, 0];
/* 展示台的佈光：背景是那一隊的顏色（彩蛋用灰色）；燈跟着鏡頭走，深色的衣服也看得清楚 */
const STUDIO = {}; for (const [k, top, hor, fog, rim] of [['prot', 0x2a2116, 0x9c8050, 0x6e5a39, 0xf2c230], ['pol', 0x151f2c, 0x5f83a8, 0x43607d, 0x4aa3ff], ['egg', 0x1d2125, 0x848a90, 0x5c6268, 0xece9e1]])
  STUDIO[k] = { top, hor, fog, rim, fogN: 400, fogF: 4000, sun: 0xfff6e8, sunI: 0.82, hS: 0xf4f6f8, hG: 0xa8a297, hI: 0.86, dir: [0, 1, 0], basic: 1, sunK: 0 };
function codexEnter() {
  if (CDX.on) return; CDX.on = true; CDX.key = CDX.lit = ''; CDX.mood = G3.mood; CDX.vw = 0; CDX.hidden = []; const hide = m => { if (m && m.visible) { m.visible = false; CDX.hidden.push(m); } };
  hide(G3.world); for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) hide(v.mesh); for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) hide(b.mesh); for (let z$i = 0, z$a = GS.zones, z; (z = z$a[z$i]); z$i++) hide(z.mesh); hideAids(); hide(FX.mN); hide(FX.mA); hide(G3.blob); hide(G3.cloud);
  if (!CDX.pad) { const b = new Batch(); b.cyl(0, -0.25, 0, 1, 0.25, 32, lin(0x232a32), lin(0x38414b)); CDX.pad = b.mesh(G3.mat.plain); CDX.pad.matrixAutoUpdate = true; G3.scene.add(CDX.pad);
    CDX.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 72), new THREE.MeshBasicMaterial({ fog: false })); CDX.ring.rotation.x = Math.PI / 2; G3.scene.add(CDX.ring); }
  CDX.pad.visible = CDX.ring.visible = true;
}
function codexLeave() {
  if (!CDX.on) return; CDX.on = false; for (const m of CDX.hidden) m.visible = true; CDX.hidden = []; if (CDX.mesh) { G3.scene.remove(CDX.mesh); CDX.mesh = null; } CDX.pad.visible = CDX.ring.visible = false; applyMood(CDX.mood); G3.camera.clearViewOffset(); G3.camera.updateProjectionMatrix();
}
const _cbb = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 }, _cbox = new THREE.Box3();
function poolBounds(b, O) {                 // 這一幀畫進實例池的東西的包圍盒（圖鑑取景用）
  let n = 0; b.x0 = b.y0 = b.z0 = 1e9; b.x1 = b.y1 = b.z1 = -1e9;
  for (const k in POOL) { const m = POOL[k], a = m.instanceMatrix.array; if (!m.count) continue; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.geometry.boundingBox.getCenter(_pv); m.geometry.boundingBox.getSize(_ps).multiplyScalar(0.5); const c = _pv, h = _ps;
    for (let i = 0; i < m.count; i++) { const o = i * 16, x = a[o + 12] + a[o] * c.x + a[o + 4] * c.y + a[o + 8] * c.z, y = a[o + 13] + a[o + 1] * c.x + a[o + 5] * c.y + a[o + 9] * c.z, z = a[o + 14] + a[o + 2] * c.x + a[o + 6] * c.y + a[o + 10] * c.z; if (Math.abs(y - O[1]) > 40 || Math.abs(x - O[0]) > 40) continue;
      const ex = Math.abs(a[o]) * h.x + Math.abs(a[o + 4]) * h.y + Math.abs(a[o + 8]) * h.z, ey = Math.abs(a[o + 1]) * h.x + Math.abs(a[o + 5]) * h.y + Math.abs(a[o + 9]) * h.z, ez = Math.abs(a[o + 2]) * h.x + Math.abs(a[o + 6]) * h.y + Math.abs(a[o + 10]) * h.z;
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
  if (CDX.lit !== CDX.tab) { CDX.lit = CDX.tab; applyMood(STUDIO[CDX.tab]); CDX.ring.material.color.setHex(STUDIO[CDX.tab].rim); }
  if (key !== CDX.key) { CDX.key = key; CDX.t = 0; CDX.turn = null; snap = true; CDX.bb = cdxBox(); if (CDX.mesh) { G3.scene.remove(CDX.mesh); CDX.mesh = null; } CDX.u = null;
    if (DLC.on && xCdxMesh[s.k]) CDX.mesh = xCdxMesh[s.k](s.id); else if (s.k === 'veh') { CDX.mesh = makeVehicleMesh(s.id); if (CFG.VEH[s.id].jet) CDX.mesh.add(makeJetGun()); else if (CFG.VEH[s.id].mg) CDX.mesh.add(xMgMesh(s.id)); } else if (s.k === 'barr') CDX.mesh = barrMesh(s.id); else if (s.k === 'egg') CDX.mesh = eggMesh(s.id); else if (s.k === 'item') CDX.mesh = gearMesh(s.id); else if (s.id === 'cracker') CDX.mesh = crackerMesh();
    if (CDX.mesh) { CDX.mesh.matrixAutoUpdate = true; CDX.mesh.position.set(O[0], O[1], O[2]); G3.scene.add(CDX.mesh); CDX.mesh.updateMatrixWorld(true);
      _cbox.makeEmpty().setFromObject(CDX.mesh); if (!_cbox.isEmpty()) cdxGrow(CDX.bb, _cbox.min.x, _cbox.max.x, _cbox.min.y, _cbox.max.y, _cbox.min.z, _cbox.max.z); }
    if (s.k === 'role') { const u = CDX.u = mkUnit(ROLE[s.id].side, s.id, false, true); u.id = { caner: 5, clubber: 4, slasher: 7 }[s.id] || 3; kitUp(u); u.x = O[0]; u.y = O[1]; u.z = O[2]; u.alive = true; u.ang = 0; } }
  /* 燃燒的雜物：圖鑑平時把粒子藏起來，這一項要把火顯示出來（暫停中打開圖鑑時，粒子也要自己推進） */
  const burn = s.k === 'barr' && s.id === 'fire', can = s.k === 'weapon' && s.id === 'pepper', duo = s.k === 'role' && (ROLE[s.id].sec === 'pepper' || ROLE[s.id].prim === 'pepperball') ? ROLE[s.id] : null, mist = can || !!(duo && duo.sec === 'pepper'); if (FX.mN) FX.mN.visible = FX.mA.visible = burn || mist; if (mist && GS.on && UI.paused) fxUpdate(dt, O[1] - 60);          // 胡椒噴霧同樣要看得見霧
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
      else if (lobbed(cls)) { u.wind = clamp(c / 0.5, 0, 1); if (c > 0.8) { u.wind = 0; if (u.atkT > 1) { u.atkT = 0; u.atkKind = 'throw'; } } }
      else if (u.atkT > (W.melee ? 0.8 : 1.1)) { u.atkT = 0; u.atkKind = W.melee ? 'melee' : 'shoot'; u.swingN++; } }
    if (duo) { u.cur = CDX.t % 20 < 10 ? duo.prim : duo.sec; u.spr = u.cur === 'pepper' && act && (t - 5.2) % 1.6 < 1 ? 0.1 : 0; if (u.spr > 0) sprayMist(O[0] + 0.68, O[1] + 1.52, O[2] + 0.1, [1, 0, 0], 0.7, 0.26, dt); }          // 軍裝警員、督察和速龍：主、副武器輪着示範
    drawUnit(u); }
  else if (k === 'wea') { const wn = s.id; setRoot(0, 0, 0, 0, 0, 0); if (can && CDX.t % 3 > 1.6) sprayMist(O[0] - 0.12, O[1] + 1.294, O[2], [1, 0, 0], 0.13, 0.2, dt); setAim(O[0], O[1] + 1.2, O[2], 0); setFrame(_F, [wn === 'stick' || wn === 'cane' ? -0.4 : wn === 'melon' ? 0 : wn === 'bow' ? 0.1 : -0.2, wn === 'bow' ? 0 : 0, 0, 0, 0, 0]);
    if (!CDX.mesh) drawWeapon(_F, wn, { pump: 0, open: 0, balls: 6, press: can && CDX.t % 3 > 1.6, draw: wn === 'bow' || wn === 'slingshot' ? 0.5 + 0.5 * Math.sin(CDX.t * 2) : 0, arrow: true, has: true }); }
  if (!CDX.mesh && k !== 'rol' && poolBounds(_cbb, O)) cdxGrow(B, _cbb.x0, _cbb.x1, _cbb.y0, _cbb.y1, _cbb.z0, _cbb.z1);
  poolsEnd();
  // 人物用固定取景（揮棍、拉弓時鏡頭不跟着忽遠忽近）；其他東西繞着自己的中心轉
  const fix = k === 'rol' || B.x1 < B.x0, bx = fix ? O[0] : (B.x0 + B.x1) / 2, bz = fix ? O[2] : (B.z0 + B.z1) / 2, br = fix ? 0.95 : Math.max(0.12, hyp(B.x1 - B.x0, B.z1 - B.z0) / 2), by0 = fix ? 0 : B.y0 - O[1], by1 = fix ? 2.0 : B.y1 - O[1];
  const w = window.innerWidth, h = window.innerHeight, fov = 38, f = (h / 2) / Math.tan(fov * Math.PI / 360);
  if (CDX.vw !== w || CDX.vh !== h) { CDX.vw = w; CDX.vh = h; const q = $('scr').querySelector('.cl'); CDX.left = q ? q.getBoundingClientRect().right : 0; }
  const Lx = CDX.left + 10, Rx = Math.max(Lx + w * 0.2, w - 32 - Math.min(380, 0.31 * w)), freeW = Rx - Lx, cx = (Lx + Rx) / 2;   // 左邊清單和右邊資料卡之間的空位
  const padY = k === 'wea' ? by0 - 0.07 : 0, padR = k === 'rol' ? 1.05 : k === 'wea' ? clamp(br * 0.62, 0.2, 0.6) : br + 0.3, padH = 0.25 * Math.min(padR, 1.2);
  const y0 = Math.min(by0, padY - padH), y1 = by1, H = Math.max(0.3, y1 - y0), ty = (y0 + y1) / 2;
  const want = Math.max(2 * br * f / (0.9 * freeW) + br * 0.6, H * f / (0.8 * h) + 0.2, 1.4), a = CDX.a = CDX.turn !== null ? CDX.turn : k === 'rol' ? 0.55 + 1.15 * Math.sin(CDX.t * 0.42 - 0.3) : CDX.t * 0.45 + (k === 'wea' ? 1.15 : 0.5), kk = snap || !CDX.dist ? 1 : Math.min(1, dt * 3);
  CDX.dist = lerp(CDX.dist || want, want, kk); CDX.ty = lerp(CDX.ty || ty, ty, kk); CDX.cx = lerp(CDX.cx || bx, bx, kk); CDX.cz = lerp(CDX.cz || bz, bz, kk); CDX.r = br; const dist = CDX.dist, X = CDX.cx, Z = CDX.cz;
  CDX.pad.position.set(X, O[1] + padY, Z); CDX.pad.scale.set(padR, Math.min(padR, 1.2), padR); CDX.ring.position.set(X, O[1] + padY, Z); CDX.ring.scale.setScalar(padR);
  cam.position.set(X + Math.cos(a) * dist, O[1] + CDX.ty + dist * 0.2, Z + Math.sin(a) * dist); cam.lookAt(X, O[1] + CDX.ty, Z);
  { const L = G3.sun, b = a - 0.7; L.target.position.set(X, O[1] + CDX.ty, Z); L.position.set(X + Math.cos(b) * 60, O[1] + 50, Z + Math.sin(b) * 60); }          // 主燈在鏡頭的左上方
  cam.fov = fov; cam.setViewOffset(w, h, Math.round(w / 2 - cx), -h * 0.015, w, h); cam.updateMatrixWorld(); G3.sky.position.copy(cam.position);
}
