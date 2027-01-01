/* ==========================================================================
   20XX 介面：獨立存檔、陣營、開局、戰果、玩法說明、戰場上的顯示。主頁、選圖、暫停、設定和圖鑑的版面都和原版共用
   ========================================================================== */
const XKEY = 'hk20xx';
/* ---------- 存檔：上次選的地圖、兵種，和難度、人數、沙盒規則（鍵名和原版的 SAVE.opt 一樣），另有各關的最佳評分。讀進來的時候剔走認不得的東西 ---------- */
function xLoad() {
  let s = null; try { s = JSON.parse(localStorage.getItem(XKEY)); } catch (e) {} const o = s && typeof s === 'object' && s.opt && typeof s.opt === 'object' ? s.opt : {}, pick = (k, L0, d) => L0.includes(o[k]) ? o[k] : d, maps = DLC.maps.map(m => m.id);
  DLC.store = { opt: { map: pick('map', maps, maps[0]), role: pick('role', Object.keys(XD.classes), XD.fallback.usmc), diff: pick('diff', Object.keys(CFG.DIFF), 'normal'), opSize: pick('opSize', OP_SIZE, o.op64 === true ? 64 : 32),
    sbGoal: pick('sbGoal', ['map', 'free'], 'map'), sbSky: pick('sbSky', SB_SKY, 'map'), sbPace: pick('sbPace', SB_PACE, 1), sbProt: pick('sbProt', SB_SIZE, 1), sbPol: pick('sbPol', SB_SIZE, 1), sbAmmo: o.sbAmmo === true, sbGod: o.sbGod === true, sbCalm: o.sbCalm === true, sbVeh: o.sbVeh === true }, rate: rateIn(s && s.rate) };
  const r = DLC.store.opt.role; DLC.sel = { map: DLC.store.opt.map, side: ROLE[r].side, role: r };
}
function xStore() { const S = DLC.store, q = DLC.sel; if (!S) return; S.opt.map = q.map; S.opt.role = q.role; try { localStorage.setItem(XKEY, JSON.stringify(S)); } catch (e) {} }
/* 選角的資料先核對：兵種不在表上，陣營還有效就用那個陣營的第一個兵種；連陣營都無效就回傳 false，留在選角畫面 */
function xFix() { const S = UI.sel; if (!XD.classes[S.role]) { if (!XD.fallback[S.fac]) return false; S.role = XD.fallback[S.fac]; } S.fac = XD.classes[S.role].fac; S.side = ROLE[S.role].side; return true; }

/* ---------- 選圖那一欄裡 20XX 自己的部分 ---------- */
const xChap = D => L('第' + cnNum(D.ch) + '章　', 'Chapter ' + D.ch + ' · ') + xl(XD.chapters[D.ch]);
/* 各個陣營的按鈕。note(方)：進攻還是防守 */
const xFacs = note => Object.keys(XD.factions).map(f => '<button class="btn sm' + (UI.sel.fac === f ? ' on' : '') + '" data-a="xfac" data-v="' + f + '">' + xl(XD.factions[f].name) + note(XD.factions[f].side === 'A' ? 'prot' : 'pol') + '</button>').join('');
/* 暫停時：沙盒可以隨時停火 */
const xCalmBtn = () => GS.op || isTrain() ? '' : '<button class="btn' + (GS.sb.calm ? ' on' : '') + '" data-a="xcalm">' + L('停火', 'Ceasefire') + (GS.sb.calm ? ' ✓' : '') + '</button>';

/* ---------- 開局 ----------
   op：行動模式（否則是沙盒）；br：由中環接着打金鐘，上一關的勝方（只用一次，不會存起來） */
function xGo(op, br) { if (!xFix()) { uiShow('op'); return; } mapNeed(UI.sel.map, () => fsThen(() => xStart(op, br))); }
function xStart(op, br) {
  const S = UI.sel, o = DLC.store.opt, id = S.map, D = xInfo(id); opUse(id); xStore(); storeSave(); audioInit(); lockPointer(); $('fade').classList.add('on'); $('fade').textContent = L('部署中…', 'DEPLOYING…'); uiNewMatch();
  setTimeout(() => {
    try { newMatch(id, S.side, S.role, op ? { diff: o.diff, size: o.opSize, op: true } : { diff: o.diff, sb: { goal: o.sbGoal, sky: o.sbSky, pace: o.sbPace, size: { prot: o.sbProt, pol: o.sbPol }, ammo: o.sbAmmo, god: o.sbGod, calm: o.sbCalm, veh: o.sbVeh } }); } catch (e) { console.error(e); leaveMatch(); $('fade').classList.remove('on'); UI.mapErr = id; HK.sel = ''; uiShow('op'); hkSel(id, true); return; }
    $('feed').innerHTML = ''; $('log').innerHTML = ''; BLD.sel = null; BLD.spot = null; BLD.open = false; UI.wheelDirty = true; UI.deadDirty = true; uiShow(null); prewarm(); $('fade').classList.remove('on');
    const tip = XINFO[PL.role].tip[LANG === 'en' ? 1 : 0], intro = br && D.after ? D.after.by[br] : D.intro, last = () => { logMsg(tip[0], '', 9000); if (D.siege) logMsg(xl(D.siege[xFacId(PL)]), 'good', 9000); };
    if (op) { if (D === XD.maps[0]) for (const p of XD.opening) opCard({ k: 'open', top: xl(XD.title), h: '', sub: '', body: [xl(p)], t: 14 });          // 第一關：先交代背景
      opCard({ k: 'intro', top: xChap(D), h: xl(D.name), sub: xl(D.time), body: [xl(intro)], t: 11, then() { opAnnounce(); last(); } }); return; }
    toast(xl(D.name), xl(D.time) + ' · ' + L('沙盒模式', 'Sandbox')); if (!D.event) logMsg(xl(D.intro), 'warn', 12000);
    logMsg(GS.tour ? L('據點按次序開放：先到「' + GS.D.cp.zh + '」。', 'Points open in order. First: ' + GS.D.cp.en + '.') : L('自由混戰：不計時，不計勝負。想走的時候按 Esc 離開。', 'Free-for-all: no clock and no winner. Press Esc when you want to leave.'), 'good', 12000); if (GS.sb.calm) logMsg(L('停火：雙方都不動手。', 'Ceasefire: nobody attacks.'), 'good', 12000); last(); }, 60);
}
const xFacId = u => ROLE[u.role].fac;
/* 略過背景：餘下的背景頁一次過跳走，只留這一關自己的開場 */
function xSkipOpen() { const op = GS.op; op.cards = op.cards.filter(c => c.k !== 'open'); if (op.card && op.card.k === 'open') op.card.t = 0; }

/* ---------- 結算：評分和原版同一套（見 50_hud.js 的 RATE），最佳評分存在 20XX 自己的存檔 ---------- */
const xWinName = w => w === 'A' ? L('美軍與抵抗組織勝', 'Marines & Resistance won') : L('解放軍與警方守住', 'PLA & Police held');
function xEnd(winSide) {
  const X = GS.x, op = GS.op, win = winSide === GS.side, w = winSide === 'prot' ? 'A' : 'B', D = xInfo(GS.id), T = GS.tour; if (X.boss) xBossClear(); X.rk.length = X.nd.length = X.tr.length = 0; for (const u of GS.units) u.blue = null; for (const v of GS.vehs) v.jet = v.jon = false;
  X.final = w; if (op && X.S.end) X.S.end(winSide, X);
  const res = UI.res = { win, w, rate: rateEnd(win), s: Object.assign({}, GS.stats), pts: T ? xSide('pol') + ' ' + T.pts.pol + ' : ' + T.pts.prot + ' ' + xSide('prot') : '', op: op ? { score: op.score, taken: op.end === 'D' ? OPDEF.S.length : op.si, wave: op.wave, t: op.t, per: op.K.per } : null }; xStore();
  const cp = op && op.si === OPDEF.S.length - 1 && D.boss ? D.boss.hud : null; toast(xl(win ? XD.ui.victory : XD.ui.defeat), cp && cp.held ? xl(w === 'A' ? cp.captured : cp.held) : op ? xl(D.res[w]) : res.pts); UI.toastT = 3.2; sfx(win ? 'win' : 'lose', PL.x, PL.z, 1, true);
  setTimeout(() => { if (GS.on && GS.over && UI.res === res) { try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} uiShow('result'); } }, 3600);          /* 先看一看現場的變化，然後才出戰果；中途離開或者重開了就不再彈出 */
}
const xNextId = id => { const i = XD.maps.findIndex(m => m.id === id), N = XD.maps[i + 1]; return N && XM[N.id] ? N.id : ''; };
const xBtn = (a, t, cls) => '<button class="btn' + (cls ? ' ' + cls : '') + '" data-a="' + a + '">' + t + '</button>';
const xPage = { result() {
  const r = UI.res, s = r.s, D = xInfo(GS.id), o = r.op, nx = o ? xNextId(GS.id) : '', row = (a, b) => '<tr><td>' + a + '</td><td class="n">' + b + '</td></tr>', stay = o && D.act && r.w === 'A' && GS.side === 'prot';
  return '<div class="res xr"><div class="rl"><small class="xk">' + (o ? xChap(D) + '　' + xl(D.time) : L('沙盒模式', 'Sandbox')) + '</small><h1 class="' + (r.win ? 'w' : 'l') + '">' + xl(r.win ? XD.ui.victory : XD.ui.defeat) + '</h1><h2 class="xn">' + xl(D.name) + '</h2>' +
    (o ? '<p class="xw ' + r.w + '">' + xWinName(r.w) + '</p><p class="e1">' + xl(D.res[r.w]) + '</p>' : '<p class="big">' + L('據點：', 'Points: ') + r.pts + '</p>') +
    '<div class="row xb">' + (stay ? xBtn('xvisit', xl(XD.ui.continueVisit) + (GS.x.acted ? '' : ' <small>' + xl(D.act.hint) + '</small>'), 'go') : '') + (nx ? xBtn('xnext', xl(XD.ui.nextMap) + ' <small>' + xl(xInfo(nx).name) + '</small>', stay ? '' : 'go') : '') + xBtn('restart', L('再戰一場', 'PLAY AGAIN'), stay || nx ? '' : 'go') + xBtn('swap', L('換陣營再戰', 'Change faction')) + xBtn('quit', L('返回主頁', 'Main menu')) + '</div>' +
    '<p class="big">' + xl(xFac(PL).name) + '　' + xl(XD.classes[PL.role].name) + ' · ' + L(DIFF.zh, DIFF.en) + (o ? ' · ' + L(o.per * 2 + ' 人', o.per * 2 + ' players') : '') + '</p></div><div class="rr">' + rateHTML(r.rate) + '<table class="rs">' + (o ? row(L('分數', 'Score'), o.score.toLocaleString('en-US')) + row(GS.side === 'prot' ? L('光復的防區', 'Sectors liberated') : L('失守的防區', 'Sectors lost'), o.taken + ' / ' + OPDEF.S.length) + row(L('被擊退的進攻', 'Attacks repelled'), o.wave + ' / ' + OPDEF.waves) + row(L('用時', 'Time'), fmtT(o.t)) : '') + row(L('擊倒', 'Knock-downs'), s.ko) + row(L('爆頭', 'Headshots'), s.hs) + row(L('倒地', 'Times down'), s.downs) + row(L('造成傷害', 'Damage dealt'), Math.round(s.dmg)) + row(L('擊毀車輛', 'Vehicles wrecked'), s.veh) + '</table></div></div>';
}, how: back => '<h2>' + L('玩法與按鍵', 'HOW TO PLAY') + '</h2><div class="doc">' + xHow() + '</div>' + back };
/* 戰果頁的背景：鏡頭慢慢環視最後有變化的那個地方。S.cam＝[目標 x, y, z, 距離, 高度, 方位角, 擺動幅度] */
function xCam(dt) {
  const X = GS.x, c = X && X.S && X.S.cam; if (!X) return false; X.view = !!c && GS.over && !GS.visit && UI.screen === 'result'; if (!X.view) return false; X.camT = (X.camT || 0) + dt; const a = c[5] + Math.sin(X.camT * 0.12) * c[6], cam = G3.camera;
  cam.position.set(c[0] + Math.cos(a) * c[3], c[1] + c[4], c[2] + Math.sin(a) * c[3]); cam.lookAt(c[0], c[1], c[2]); if (Math.abs(cam.fov - 58) > 0.05) { cam.fov = 58; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); G3.sky.position.copy(cam.position); sunFollow(c[0], c[1], c[2]); return true;
}

/* ---------- 進入 20XX；點擊 ---------- */
function xOpen() { opUse(DLC.sel.map); xBack(); }
/* 選單背後的街道：選中的那一張圖；要下載的話，下載好才換 */
function xBack() { const id = DLC.sel.map; mapFetch(id, ok => { if (!ok || !DLC.on || GS.on || DLC.sel.map !== id) return; if (!MAPS[id]) xMap(id); menuWorld(id, XM[id].sky[XM[id].sky.length - 1]); }); }
/* 只處理 20XX 特有的，和要用自己的開局流程的；其餘交給原版。訓練場完全沿用原版的一套 */
function xClick(a, v) {
  const S = UI.sel, op = UI.res ? !!UI.res.op : !!GS.op, same = () => { S.map = GS.id; S.side = GS.side; S.role = PL.role; };
  if (a === 'xfac') { S.role = XD.fallback[v]; xFix(); xStore(); uiShow(UI.screen); }
  else if (a === 'startop') xGo(true); else if (a === 'start') xGo(false);
  else if (a === 'xvisit') fsThen(xVisit);
  else if (a === 'xcalm') { xCease(!GS.sb.calm); uiShow('pause'); }
  else if (GS.on && isTrain()) { if (a !== 'quit') return false; leaveMatch(); xBack(); uiShow('main'); }
  else if (a === 'restart') { same(); fsThen(() => xStart(op)); }
  else if (a === 'xnext') { const w = UI.res.w, N = xInfo(xNextId(GS.id)), br = N.after && N.after.from === GS.id ? w : ''; same(); leaveMatch(); S.map = N.id; opUse(N.id); HK.sel = N.id; uiShow('op'); xGo(true, br); }
  else if (a === 'swap') { same(); leaveMatch(); xBack(); HK.sel = S.map; opUse(S.map); uiShow(op ? 'op' : 'sandbox'); }
  else if (a === 'quit') { same(); leaveMatch(); xStore(); xBack(); uiShow('main'); }
  else return false;
  return true;
}

/* ---------- 玩法 ---------- */
function xKeys() {
  const k = (a, b) => '<tr><td>' + a.split(' ').map(x => '<kbd>' + x + '</kbd>').join(' ') + '</td><td>' + b + '</td></tr>';
  return '<table class="keys">' + k('W A S D', L('移動；在車上是駕駛', 'Move, or drive')) + k(L('滑鼠', 'Mouse'), L('轉動視角。鎖定不了滑鼠時，可按住滑鼠鍵拖動，或用方向鍵', 'Look. If the pointer will not lock, drag with a button held, or use the arrow keys')) + k('Shift', L('奔跑（消耗體力）', 'Sprint (uses stamina)')) + k('Space', L('跳；蹲着時是站起來', 'Jump, or stand up from a crouch')) + k('C', L('蹲下（再按一次站起來）：走得慢，目標小一點，槍打得準一點，矮牆擋得住你', 'Crouch (press again to stand): slower, a smaller target, a steadier aim, and a low wall hides you')) + k(L('左鍵', 'LMB'), L('開火；步槍可以按住連射。在裝甲車上是機槍，在坦克上是主炮，在水炮車上是噴射藍色水劑', 'Fire; hold for automatic rifles. In a vehicle it works the machine gun, the tank gun or the water jet')) + k(L('右鍵', 'RMB'), L('瞄準。狙擊步槍、坦克和有機槍的裝甲車是望瞄準鏡，在水炮車上是放大', 'Aim. With a sniper rifle, in a tank or in an armed armoured vehicle you look through the sight; in the water cannon it zooms in')) + k('R', L('換彈匣、裝填', 'Reload')) + k('1 2 3 4', L('主武器、手槍、近戰武器、手榴彈；轉動滑鼠滾輪也可以', 'Primary weapon, pistol, melee weapon, grenade. The mouse wheel works too')) + k('G', L('拿着槍時按住就用近戰武器，放開換回槍', 'Hold to use the melee weapon, release to go back to the gun')) + k('B', L('按住看手榴彈的落點，放開擲出，之後換回槍', 'Hold to see where the grenade will land, release to throw it; the gun comes back by itself')) + k('F', L('上下車；勝出後留在現場時，升旗', 'Get in or out of a vehicle; raise the flag when you stay after a victory')) + k('T', L('使用急救包（再按一次中止）', 'Use your medkit (press again to stop)')) + k('V', L('切換第一人稱／第三人稱。在車上依次是第三人稱、武器（有武器的車才有）、第一人稱（坦克和兩棲裝甲車沒有）', 'First / third person. In a vehicle: third person, then the weapon (if it has one), then first person (not in the tanks or the amphibious vehicle)')) + k('K', L('按住：重新部署（可換兵種）', 'Hold: redeploy (you can change class)')) + k('Tab', L('計分板', 'Scoreboard')) + k('M', L('大地圖', 'Full map')) + k('Esc', L('暫停', 'Pause')) + k('Alt Enter', L('全螢幕', 'Fullscreen')) + '</table>';
}
function xHow() {
  const n = DLC.maps.length;
  return '<h3>' + L('行動模式', 'Operation mode') + '</h3>' + ul(L(['主頁的「開始對戰」會打開一張香港地圖：點一個地方，選好陣營和兵種就可以出發。' + cnNum(n) + '關全部開放，想打哪一關都可以。', '十日、四章：由葵青的碼頭打入九龍，穿過紅磡海底隧道，再由銅鑼灣一路向西打到西環，最後是機場和兩個軍營。順着編號打，就是故事的次序；打完一關，可以接着打下一關。', '美軍和地下抵抗組織同屬一方，逐區進攻；解放軍駐港部隊和香港警察並肩防守。', '進攻方每倒下一人，兵力減一。兵力耗盡或者限時到了，這一波進攻就失敗；進攻方共有三波。', '攻下最後一區，進攻方勝；擊退三波進攻，防守方勝。', '禮賓府和中聯辦的最後一區有 Boss：走近了才會現身，全部制服了，據點才開放佔領。', '街道會跟着戰況改變；最後的變化，要等到分出勝負才看得到。'],
      ['PLAY on the main menu opens a map of Hong Kong: pick a place, choose a faction and a class, and you are off. All ' + n + ' missions are open; play them in any order.', 'Ten days, four chapters: from the container port into Kowloon, through the harbour tunnel, west along the Island from Causeway Bay to Sai Wan, and at last the airport and two barracks. Follow the numbers to follow the story; after each mission you can go straight on to the next.', 'The Marines and the resistance fight as one side and attack sector by sector. The PLA garrison and the Hong Kong police defend side by side.', 'Every attacker knocked down costs one ticket. When the tickets or the clock run out, that attack has failed. The attackers have three.', 'Take the last sector and the attackers win; repel three attacks and the defenders win.', 'There are bosses in the last sector at Government House and at the Liaison Office. They only appear when you come close, and the point opens once they are all down.', 'The streets change as the fight goes on. The last change only comes when somebody has won.'])) +
    '<h3>' + L('沙盒模式', 'Sandbox') + '</h3>' + ul(L(['在香港地圖的左上角改選「沙盒模式」：街道一樣，規則由你定。目標、天色、每個據點的時間、雙方人數都可以改。', '目標選「行動路線」，據點就按次序逐個開放，沒有兵力和波次；選「自由混戰」就沒有據點，不計勝負。', '開了「停火」，雙方都不動手：可以慢慢行街、開車、拍照。暫停時隨時可以切換。'], ['Switch to Sandbox at the top left of the map of Hong Kong: the same streets, with your rules. The objective, the sky, the time for each point and the size of each side are all up to you.', 'With the objective set to "Operation route", points open one after another with no tickets and no waves. "Free-for-all" has no points and no winner.', 'With Ceasefire on, nobody attacks: walk, drive, take photographs. You can switch it from the pause screen at any time.'])) +
    rateHow() + '<h3>' + L('按鍵', 'Controls') + '</h3>' + xKeys() +
    '<h3>' + L('陣營和兵種', 'Factions and classes') + '</h3>' + ul(L(['每個兵種有一件主武器、一支手槍、一件近戰武器：美軍和解放軍用軍刀，抵抗組織用菜刀，警察用警棍，飛虎隊用軍刀。倒下，或者按住 K 重新部署的時候，可以換兵種。', '打中頭先扣頭盔的耐久，打中軀幹先扣防彈衣的耐久；打爛了就直接扣生命。打中頭，傷害多一半；手腳沒有東西保護，但傷害只有一半。', '步槍打中軀幹四槍左右就倒。刀要貼到身，正面三下，由背後兩下。', '人人身上有一枚手榴彈，出手 ' + CFG.W.m67.fuse + ' 秒後爆，會彈、會滾：按住 B 的時候，一串小點是它彈、滾的路線，圓圈是爆炸的位置。擲了要等 ' + CFG.W.m67.refill + ' 秒才有下一枚，補給箱也不會補。見到畫面寫着「手榴彈」，馬上走開。', '四個陣營各有一個狙擊手：按住右鍵望瞄準鏡，打中頭部一發就倒（解放軍的半自動那一支要兩發）。遠處有鏡片閃一閃，就是有人正在望你。', '抵抗組織跑得快，打得重，但比別人捱得少：打完就走。美軍、解放軍和警察攻守平均。', '彈藥有限：後備子彈打光了，走到綠色的補給箱旁邊站一會就會補滿。小地圖上有標記。'], ['Each class has a primary weapon, a pistol and a melee weapon: combat knives for the Marines and the PLA, cleavers for the resistance, batons for the police, and a knife for the SDU. You can change class when you go down, or when you hold K to redeploy.', 'A hit to the head wears down the helmet first, and a hit to the torso wears down the vest first. Once they are worn out, the damage goes straight to health. A hit to the head does 50% more damage. Nothing protects the arms and legs, but a hit there does only half damage.', 'It takes about four rifle hits to the torso to put someone down. A blade needs three hits from the front, or two from behind.', 'Everyone carries one grenade. It goes off ' + CFG.W.m67.fuse + ' s after it leaves the hand, and it bounces and rolls: while you hold B, the dots trace its path and the ring marks where it will go off. The next one takes ' + CFG.W.m67.refill + ' s, and supply crates do not help. If the screen says "Grenade", move at once.', 'Every faction has a sniper. Hold right click to look through the scope: one round to the head is enough (two from the PLA\'s semi-automatic). A glint of glass in the distance means somebody is looking at you.', 'The resistance is faster and hits harder, but goes down sooner than anyone else: shoot and move. The Marines, the PLA and the police are evenly balanced.', 'Ammunition is limited. When your spare rounds run out, stand by a green supply crate for a moment. They are marked on the minimap.'])) +
    '<h3>' + L('車輛和藍色水劑', 'Vehicles and the blue spray') + '</h3>' + ul(L(['每一關，雙方的車都齊全：美軍有悍馬、兩棲裝甲車和 M1A2 坦克；對面有警察的運兵車和水炮車、解放軍的運輸車、ZSL-93 和 59 式坦克。每部車只有一個駕駛席。對方的車沒有人看着，一樣可以上：開走了就算你一方的，對方會照打。', '悍馬、運輸車和運兵車沒有武器。兩棲裝甲車和 ZSL-93 有一支機槍，由司機操作；連續打得太久會過熱。', '坦克的主炮打一發，要等幾秒才裝好下一發。子彈和刀傷不到坦克，只有火箭、無後坐力炮和另一部坦克可以。', '街邊停着的士和紅色小巴，雙方都可以開：走得快，但不耐打。沒有裝甲的車（的士、小巴、警車、私家車、悍馬、運輸車），坦克都輾得過，車上的人當場死亡。', '欄杆、木箱、巴士站、燈柱，開得夠快就撞得爛；裝甲車、運輸車和水炮車夠重，慢一點也撞得過去，還推得開殘骸。圍牆就要坦克，或者裝甲車全速。', '自己人開着的車，走近按 F 就換你駕駛。對方開着的搶不到，只可以打爛它。', '車輛爆炸，司機即時死亡：車頭冒煙，就要決定走不走。', '水炮車只噴藍色水劑：染了的人每秒扣 ' + XD.blue.hp + ' 點生命，離開水柱 ' + XD.blue.dur + ' 秒後消退。躲到遮擋物後面，或者上車，就噴不到。'], ['Both sides have all their vehicles in every mission: the Humvee, the amphibious vehicle and the M1A2 tank for the Marines; the police carrier and water cannon, and the PLA\'s transport truck, ZSL-93 and Type 59 tank, on the other side. Each has one seat, the driver\'s. An empty enemy vehicle is there for the taking: once you drive it, it counts as yours, and its owners will shoot at it.', 'The Humvee, the truck and the carrier have no weapons. The amphibious vehicle and the ZSL-93 have a machine gun, worked by the driver. It overheats if you fire for too long.', 'After each shot a tank\'s main gun takes a few seconds to reload. Bullets and blades do nothing to a tank; rockets, the recoilless rifle and another tank do.', 'Taxis and red minibuses are parked along the streets, and either side can drive them. They are quick but fragile. A tank rolls straight over anything without armour (taxis, minibuses, police vans, cars, Humvees, trucks) and kills whoever is inside.', 'Railings, crates, bus shelters and lamp posts give way if you are going fast enough. The armoured vehicles, the truck and the water cannon are heavy enough to do it at lower speed, and to push wrecks aside. Only a tank, or an armoured vehicle at full speed, can break through a wall.', 'If a teammate is driving, walk up and press F to take over. If the other side is driving, you cannot take it: destroy it.', 'When a vehicle explodes, the driver is killed. Once it starts smoking, decide quickly whether to get out.', 'The water cannon sprays only blue dye. Anyone hit loses ' + XD.blue.hp + ' health per second until ' + XD.blue.dur + ' s after leaving the jet. Cover or a vehicle protects you from it.'])) +
    '<h3>' + L('難度', 'Difficulty') + '</h3>' + ul(Object.keys(CFG.DIFF).map(d => '<b>' + L(CFG.DIFF[d].zh, CFG.DIFF[d].en) + L('</b>：', '</b>: ') + L(CFG.DIFF[d].dz, CFG.DIFF[d].de)));
}

/* ---------- 戰場上 ---------- */
/* 畫面中央的提示：[文字, 是不是「做不到」]。車內的 F 只有下車 */
function xHint(u, c) {
  if (xNadeNear(u)) return [L('手榴彈！快走開', 'Grenade! Get away from it'), true]; if (c) return [c.text, !!c.bad]; if (GS.visit) return ['', false];
  if (u.veh) { const C = CFG.VEH[u.veh.kind]; return [L('[W A S D] 駕駛　' + (C.mg ? C.mg.cannon ? '[左鍵] 主炮　' : '[左鍵] 機槍　' : C.jet ? '[左鍵] 噴射藍色水劑　' : '') + (C.mg ? '[右鍵] 瞄準鏡　' : C.jet ? '[右鍵] 放大　' : '') + '[F] 下車　[V] 視角', '[W A S D] drive  ' + (C.mg ? C.mg.cannon ? '[Left click] main gun  ' : '[Left click] machine gun  ' : C.jet ? '[Left click] spray  ' : '') + (C.mg ? '[Right click] gun sight  ' : C.jet ? '[Right click] zoom  ' : '') + '[F] exit  [V] view'), false]; }
  if (u.supT > 0) return [L('補充彈藥…', 'Restocking…'), false]; const v = vehNear(u, 3.4), n = v && nm(VNAME, v.kind); return [!v ? '' : !v.drv ? xl(XD.ui.enterVehicle) + '　' + n : v.side === u.side ? L('[F] 換你駕駛　' + n, '[F] Take over the ' + n) : '', false];
}
/* ---------- 坦克、裝甲車和狙擊步槍的瞄準鏡（按住右鍵） ----------
   鏡裡面看見的就是鏡頭；這裡畫的是黑邊和分劃，座標以畫面高度的千分之一計，正中是原點。每條線畫兩次，下面一層淺色，天色光暗都看得清。
   正中＝瞄準的地方；小圈＝炮管現在指着的方向，炮塔追上了就收進正中；圍着正中的弧線＝炮彈裝填了幾成，或者機槍有多熱；狙擊步槍＝槍機拉到哪裡 */
const XGS = { kind: '', q: null, t: 0 }, XGUNSCOPE = {
  m24: { cls: 'round gun', d: 'M-430 0H-245M245 0H430M0 245V430M0 -430V-245', w: 13, e: 'M-245 0H-10M10 0H245M0 -245V-10M0 10V245M-2 0H2M0 -2V2' + [27, 81, 135, 189].map(x => 'M' + x + ' -7V7M' + -x + ' -7V7M-7 ' + x + 'H7M-7 ' + -x + 'H7').join(''), dots: [54, 108, 162, 216] },
  l96: { cls: 'round gun', d: 'M-430 0H-150M150 0H430M0 150V430', w: 11, e: 'M-150 0H-12M12 0H150M0 12V150M0 -430V-12M-2 0H2M0 -2V2' + [50, 100].map(x => 'M' + x + ' -9V9M' + -x + ' -9V9M-9 ' + x + 'H9').join('') },
  qbu: { cls: 'round gun', d: 'M-20 26L0 0L20 26', w: 5, e: 'M-430 0H-120M120 0H430M0 60V300' + [90, 140, 190, 240].map((y, i) => 'M' + -(34 - i * 6) + ' ' + y + 'H' + (34 - i * 6)).join('') + [170, 220, 270, 320].map(x => 'M' + x + ' -10V10M' + -x + ' -10V10').join(''), n: [[52, -1, [[90, 3], [140, 4], [190, 5], [240, 6]]]] },
  m1a2: { cls: 'round', d: 'M-430 0H-330M330 0H430', w: 9, e: 'M-330 0H-62M62 0H330M0 -330V-62M0 62V330M-30 -16V-30H-16M16 -30H30V-16M30 16V30H16M-16 30H-30V16' + [110, 170, 230, 290].map((y, i) => 'M' + (i & 1 ? -16 : -26) + ' ' + y + 'H' + (i & 1 ? 16 : 26)).join('') + [110, 170, 230, 290].map(x => 'M' + x + ' -12V12M' + -x + ' -12V12').join('') },
  t59: { cls: 'round', d: 'M-28 38L0 0L28 38', w: 6, e: [70, 130, 190, 250].map(x => [x, -x].map(q => 'M' + (q - 13) + ' 19L' + q + ' 0L' + (q + 13) + ' 19').join('')).join('') + 'M0 -430V-330M-310 60V340M310 60V340' + [0, 1, 2, 3, 4, 5, 6, 7].map(i => 'M' + (i & 1 ? -326 : -340) + ' ' + (60 + i * 40) + 'H-310M310 ' + (60 + i * 40) + 'H' + (i & 1 ? 326 : 340)).join(''), n: [[-358, 1], [358, -1]] },
  zsl93: { cls: 'round', d: 'M-430 0H-300M300 0H430', w: 7, e: 'M-300 0H-190M190 0H300M0 190V330M-90 0A90 90 0 0 1 90 0M-90 0A90 90 0 0 0 90 0M-190 0A190 190 0 0 1 190 0M-190 0A190 190 0 0 0 190 0M-14 0H14M0 -14V14' },
  acv: { cls: 'flat', d: 'M-600 -300V-350H-540M540 -350H600V-300M600 300V350H540M-540 350H-600V300', w: 6, e: 'M-210 0H-46M46 0H210M0 -210V-46M0 46V210M-5 0H5M0 -5V5' + [90, 150, 210].map(x => 'M' + x + ' -10V10M' + -x + ' -10V10M-10 ' + x + 'H10').join('') }
};
function xSightHTML(k) {
  const S = XGUNSCOPE[k], dots = (S.dots || []).map(q => [[q, 0], [-q, 0], [0, q], [0, -q]].map(p => 'M' + p[0] + ' ' + p[1] + 'h.1').join('')).join(''), two = (d, w) => '<path class="h" stroke-width="' + (w + 4) + '" d="' + d + '"/><path stroke-width="' + w + '" d="' + d + '"/>', num = S.n ? S.n.map(q => q[2] ? q[2].map(e => '<text x="' + q[0] + '" y="' + (e[0] + 8) + '" class="l s">' + e[1] + '</text>').join('') : [0, 2, 4, 6].map(i => '<text x="' + q[0] + '" y="' + (71 + i * 40) + '" class="' + (q[1] > 0 ? 'r' : 'l') + '">' + (i * (q[1] > 0 ? 2 : 1) + 2) + '</text>').join('')).join('') : '';
  return '<i></i><svg viewBox="-500 -500 1000 1000">' + two(S.e, S.cls === 'round' || S.cls === 'flat' ? 3 : 2.2) + two(S.d, S.w) + (dots ? '<path class="dt" stroke-width="11" d="' + dots + '"/>' : '') + num + '<circle class="arc" r="46" pathLength="100" transform="rotate(-90)"/><circle class="lay" r="15"/><text class="rng" y="' + (S.cls === 'flat' ? 340 : 404) + '"></text></svg>';
}
/* 每一幀：開不開着鏡、小圈和弧線、打到多遠 */
function xGunSight() {
  const u = PL, v = u && u.alive && !GS.over && u.veh, G = v && v.drv === u && CFG.VEH[v.kind].mg, z = v ? 0 : xLens(u), kd = G ? v.kind : u && u.cur, k = G ? vehView(v) === 1 ? clamp((CAM.ads - 0.45) / 0.3, 0, 1) : 0 : clamp((z - 0.5) / 0.25, 0, 1), e = $('xgs'), S = XGS; setSt(e, 'display', k > 0 ? 'block' : 'none'); setCls($('hud'), 'xg', k > 0); if (!k) { S.t = 0; return; }
  setSt(e, 'opacity', k.toFixed(2)); if (S.kind !== kd) { S.kind = kd; e.className = XGUNSCOPE[kd].cls; e.innerHTML = xSightHTML(kd); S.q = ['.lay', '.arc', '.rng'].map(q => e.querySelector(q)); }
  if (!G) { const W = CFG.W[kd], n = Math.round((1 - u.w[kd].cd / W.rate) * 100); S.q[1].setAttribute('stroke-dasharray', n + ' 200'); S.q[1].setAttribute('class', W.bolt && n < 98 ? 'arc' : 'arc no'); return; }
  const [lay, arc, rng] = S.q, f = 500 / Math.tan(G3.camera.fov * Math.PI / 360), x = Math.tan(clamp(angDiff(v.tur, v.aimA), -1.2, 1.2)) * f, y = -Math.tan(clamp(v.tp - v.aimP, -1.2, 1.2)) * f, on = hyp(x, y) < 6, n = Math.round((G.cannon ? v.water : 1 - v.water) * 100);
  lay.setAttribute('cx', on ? 0 : x.toFixed(1)); lay.setAttribute('cy', on ? 0 : y.toFixed(1)); lay.setAttribute('class', on ? 'lay on' : 'lay'); arc.setAttribute('stroke-dasharray', n + ' 200'); arc.setAttribute('class', v.dry && !G.cannon ? 'arc hot' : n > 0 && n < 100 ? 'arc' : 'arc no');
  if (GS.t >= S.t) { S.t = GS.t + 0.12; rng.textContent = v.aimD < 129 ? Math.round(v.aimD) + L(' 米', ' m') : '—'; }
}
/* 左下角：兵種、陣營（理大一關寫明在校內還是校外）、生命、防彈衣、頭盔、體力、藍色水劑的倒數 */
function xStat(u) {
  const D = xInfo(GS.id), f = xFacId(u), q = u.blue; setHTML($('stat'), '<div id="role">' + xl(XD.classes[u.role].name) + '<small>' + (u.inv > 0 && u.alive ? L('無敵 ', 'Invulnerable ') + u.inv.toFixed(1) : u.st ? L('蹲下', 'Crouching') : '') + '</small></div><div class="xf ' + f + '">' + (D && D.siege ? xl(D.siege[f]) : xl(XD.factions[f].name)) + '</div>' + (q ? '<div class="xbl">' + xl(XD.ui.blueStatus).replace('{seconds}', Math.max(0, q.end - GS.t).toFixed(1)) + '</div>' : '') + bar('hp', u.hp, maxHp(u), Math.max(0, Math.ceil(u.hp)), medLeft(u)) + ['vest', 'helmet'].filter(k => ROLE[u.role].gear.includes(k)).map(k => bar('g', u.gear[k], CFG.GEAR[k], nm(GNAME, k) + ' ' + Math.ceil(u.gear[k]))).join('') + bar('s', u.stam, CFG.STAM.max, L('體力', 'Stamina')));
}
function xWpn(u) {
  const box = (on, cd, t, b, s) => '<div class="w' + (on ? ' on' : '') + (cd ? ' cd' : '') + '">' + t + '<b>' + b + '</b>' + (s ? ' <small>' + s + '</small>' : '') + '</div>'; let w;
  if (GS.visit) w = ''; else if (u.veh) { const v = u.veh, C = CFG.VEH[v.kind]; w = box(true, false, nm(VNAME, v.kind), Math.max(0, Math.ceil(v.hp)), 'HP · ' + Math.abs(v.spd * 3.6).toFixed(0) + ' km/h') + (C.jet ? box(false, v.dry, xl(XD.blue.label), Math.round(v.water * 100), '%' + (v.dry ? L('　補水中', ' refilling') : '')) : C.mg && C.mg.cannon ? box(false, v.dry, L('主炮', 'Main gun'), v.dry ? Math.round(v.water * 100) : L('可以發射', 'Ready'), v.dry ? '%' + L('　裝填中', ' reloading') : '') : C.mg ? box(false, v.dry, L('機槍溫度', 'Gun heat'), Math.round((1 - v.water) * 100), '%' + (v.dry ? L('　過熱', ' overheated') : '')) : ''); }
  else { w = slotsOf(u).map((wn, i) => { const ws = u.w[wn], k = '<kbd>' + (i + 1) + '</kbd> ' + nm(WNAME, wn), on = u.cur === wn; return !ws ? '' : CFG.W[wn].melee ? box(on, u.stam < CFG.STAM.cost[wn], k, '', on ? '' : L('或按住 G', 'or hold G')) : CFG.W[wn].fuse ? box(on, ws.mag <= 0, k, ws.mag, ws.mag > 0 ? on ? '' : L('或按住 B', 'or hold B') : Math.ceil(CFG.W[wn].refill - ws.ref) + L(' 秒後補充', ' s')) : box(on, ws.mag <= 0 && ws.rel <= 0, k, ws.mag + '<small>／' + ws.res + '</small>', ws.rel > 0 ? L('裝填中', 'Reloading') : ws.mag + ws.res <= 0 ? L('空彈', 'Empty') : ''); }).join('') + '<div class="w' + (u.heal > 0 || (u.med > 0 && u.hp <= maxHp(u) / 2) ? ' on' : '') + (u.med > 0 ? '' : ' cd') + '"><kbd>T</kbd> ' + nm(GNAME, 'medkit') + '<b>' + u.med + '</b></div>'; }
  setHTML($('wpn'), w);
}
/* 倒下之後：換兵種，等重新部署 */
function xDeadHTML() {
  const u = PL, rs = deployRoles(), cur = u.roleNext || u.role, art = cdxArt(), rows = Math.ceil(art.length / CDX_COL) - 1, th = r => { const i = art.indexOf('role,' + r); return 'background-position:' + (i % CDX_COL * 100 / (CDX_COL - 1)).toFixed(3) + '% ' + ((i / CDX_COL | 0) * 100 / rows).toFixed(3) + '%;background-size:' + CDX_COL + '00% ' + (rows + 1) + '00%'; };
  return '<h2>' + (UI.selfDown ? L('重新部署', 'REDEPLOY') : L('你倒下了', 'YOU ARE DOWN')) + '</h2><p>' + (UI.killer && !UI.selfDown ? L('擊倒你的是：', 'Knocked down by: ') + esc(uname(UI.killer)) : '&nbsp;') + '</p><div class="cnt" id="dcnt"></div><p>' + L('數字鍵：更換兵種。', 'Number keys: change class.') + '</p><div class="xdr" style="--m:' + (rs.length > 6 ? 4 : 3) + '">' +
    rs.map((r, i) => '<div class="btn sm' + (r === cur ? ' on' : '') + '"><kbd>' + DKEYL[i] + '</kbd><i class="xi" style="' + th(r) + '"></i>' + xl(XD.classes[r].name) + '<small>' + [ROLE[r].prim, ROLE[r].sec, ROLE[r].mel].map(w => nm(WNAME, w)).join(L('、', ', ')) + '</small></div>').join('') + '</div><div class="dtip">' + ul(XINFO[cur].tip[LANG === 'en' ? 1 : 0].map(esc)) + '</div>';
}
