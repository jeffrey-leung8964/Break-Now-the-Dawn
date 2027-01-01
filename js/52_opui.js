/* ==========================================================================
   7b. 行動模式的介面：簡報畫面、頂欄（兵力／波次／據點）、過場卡、據點標記、結局
   ========================================================================== */
const opDia = n => '<i></i>'.repeat(n);
/* ---------- 戰場詳情（大地圖右邊的一欄） ---------- */
const pnTop = (M, sub) => '<div class="row sw">' + [['op', '行動模式', 'Operations'], ['sandbox', '沙盒模式', 'Sandbox']].map(q => '<button class="btn sm' + (HK.mode === q[0] ? ' on' : '') + '" data-a="hkmode" data-v="' + q[0] + '">' + L(q[1], q[2]) + '</button>').join('') + '</div><small class="ps">' + sub + '</small><h1>' + L(M.zh, M.en) + '</h1><p class="wh">' + M.date + '　' + L(M.placeZh, M.placeEn) + '</p><p class="br">' + L(M.briefZh, M.briefEn) + '</p>';
const pnSides = (id, list, note) => '<h2>' + L('陣營與兵種', 'SIDE AND CLASS') + '</h2><div class="row">' + (DLC.on ? xFacs(note) : list.map(s => '<button class="btn sm' + (UI.sel.side === s ? ' on' : '') + '" data-a="side" data-v="' + s + '">' + sideName(s, id) + note(s) + '</button>').join('')) + '</div><div class="grid rl">' + ROLES_OF(UI.sel.side, id).filter(r => !DLC.on || ROLE[r].fac === UI.sel.fac).map(r => roleCard(r, UI.sel.role === r)).join('') + '</div>';
const pnDiff = () => { const o = edOpt(); return '<div class="opt"><label>' + L('難度', 'Difficulty') + '</label>' + Object.keys(CFG.DIFF).map(d => '<button class="btn sm' + (o.diff === d ? ' on' : '') + '" data-a="opt" data-k="diff" data-v="' + d + '">' + L(CFG.DIFF[d].zh, CFG.DIFF[d].en) + '</button>').join('') + '<span class="hint">' + L(CFG.DIFF[o.diff].dz, CFG.DIFF[o.diff].de) + '</span></div>'; };
const pnBest = (op, id) => { const p = edRate()[bestKey(op, id, UI.sel.side)]; return p ? '<p class="hkb">' + L('最佳評分', 'Best rating') + starsHTML(rateStar(p)) + '<b>' + p + '</b></p>' : ''; };
const pnFix = id => { const S = UI.sel, o = edOpt(), R = ROLES_OF(S.side, id); if (!R.includes(S.role)) S.role = R[0]; if (!CFG.DIFF[o.diff]) o.diff = 'normal'; if (DLC.on) xFix(); };
/* 行動模式：三個戰場各有幾個防區、守方守幾區、攻方有幾次機會 */
function opPanelHTML() {
  pnFix(OPDEF.map); const o = edOpt(), size = opFit(o.opSize), K = OPDEF.size[size], A = OPDEF.att, AN = opAN(), DN = opDN(), nS = OPDEF.S.length;
  const bf = DLC.on ? OPDEF.S.map((s, i) => { const n = L(s.zh, s.en), t = s.o.map(q => L(q[3], cap1(q[4]))).join(' · '); return '<li><b>' + ROMAN[i] + '</b><span>' + n + (t === n ? '' : '<small>' + t + '</small>') + '</span></li>'; }).join('') : OPDEF.bf.map((B, i) => { const Q = OPDEF.S.filter(q => q.bf === i); return '<li><b>' + ROMAN[i] + '</b><span>' + L(B.zh, B.en) + '<small>' + L(B.whenZh, B.whenEn) + '</small><small class="rt">' + Q.map(q => L(q.zh, q.en)).join(' → ') + '</small></span><em>' + opDia(Q.length) + '</em></li>'; }).join('');
  const two = OPDEF.S.some(s => s.o.length > 1), rules = L([AN.zh + '每倒下一人，兵力減一。', '兵力耗盡或防區限時（' + K.dur / 60 + ' 分鐘）到了，這一波進攻就失敗。', '下一波在同一個防區重新進攻；已攻下的防區不會歸還。', two ? '有兩個據點的防區，' + AN.zh + '要同時佔領兩個；' + DN.zh + '可以把失守的據點奪回。' : '', '每攻下一個防區，' + AN.zh + '兵力 +' + K.bonus + '。', OPDEF.natday ? '沿途掛着國慶的旗和橫額：抗爭者每拆一件得 ' + NATDAY.pts + ' 分，每拆' + cnNum(NATDAY.per) + '件，兵力 +' + K.per / 16 + '。' : ''],
    ['Every ' + AN.one + ' knocked down costs one ticket.', 'When the tickets or the sector clock (' + K.dur / 60 + ' minutes) run out, that attack has failed.', 'The next attack starts at the same sector; sectors already taken stay taken.', two ? 'In a sector with two objectives ' + AN.en + ' must hold both at once — and ' + DN.en + ' can take a lost one back.' : '', 'Each sector taken gives ' + AN.en + ' +' + K.bonus + ' tickets.', OPDEF.natday ? 'National Day flags and banners hang along the route. Each one the protesters tear down is worth ' + NATDAY.pts + ' points, and every ' + NATDAY.per + ' add ' + K.per / 16 + (K.per > 16 ? ' tickets' : ' ticket') + '.' : '']).filter(Boolean);
  return '<div class="hks">' + mapErrHTML() + pnTop(mapInfo(OPDEF.map), opSub(OPDEF)) + '<ol class="opbf">' + bf + '</ol>' +
    '<p class="opl ' + other(A) + '">' + L(DN.zh + '防守 ' + nS + ' 個防區', DN.cap + ' ' + DN.holds + ' ' + nS + ' SECTORS') + '</p><p class="opl ' + A + '">' + L(AN.zh + '有 ' + OPDEF.waves + ' 次進攻機會，每次兵力 ' + K.tickets, AN.cap + ' ' + AN.has + ' ' + OPDEF.waves + ' ATTACKS · ' + K.tickets + ' TICKETS EACH') + '</p>' +
    pnSides(OPDEF.map, [A, other(A)], s => s === A ? L('（進攻）', ' (attack)') : L('（防守）', ' (defend)')) + '<h2>' + L('難度與人數', 'DIFFICULTY AND SIZE') + '</h2>' + pnDiff() +
    '<div class="opt"><label>' + L('人數', 'Players') + '</label>' + OP_SIZE.map(v => '<button class="btn sm' + (size === v ? ' on' : '') + '" data-a="opt" data-k="opSize" data-v="' + v + '" data-num="1"' + (v > opFit(v) ? ' disabled' : '') + '>' + L(v + ' 人', '' + v) + '</button>').join('') + '<span class="hint">' + L('每隊 ' + K.per + ' 人。人越多越耗效能。整個行動約需 ' + OPDEF.len + ' 分鐘。', K.per + ' a side. More players means more work for your computer. A full operation takes about ' + OPDEF.len.replace(' 至 ', ' to ') + ' minutes. ') +
      (OPDEF.max ? L('這個行動最多 ' + OPDEF.max + ' 人。', 'This operation takes at most ' + OPDEF.max + ' players.') : size === 128 && A === 'prot' && !DLC.on ? L('128 人局大約再長四成。', 'With 128 players it runs about 40% longer.') : '') + '</span></div>' +
    '<h2>' + L('規則', 'RULES') + '</h2><ul class="opr">' + rules.map(r => '<li>' + r + '</li>').join('') + '</ul><p class="foot">' + (DLC.on ? xl(XD.notice) : L('以下內容是受歷史事件啟發的虛構玩法。', 'What follows is fictional gameplay inspired by historical events.')) + '</p></div>' +
    '<div class="hkf">' + pnBest(true, OPDEF.map) + '<button class="btn go" data-a="startop">' + L('開始行動', 'BEGIN OPERATION') + '</button></div>';
}
/* 沙盒：人數調到 v 的時候，s 那一方有多少人（和 newMatch 的算法一樣） */
const sbHead = (id, s, v) => DLC.on ? XR.per * v : Object.values(squadN(id, v, s)).reduce((a, b) => a + b, 0);
/* 沙盒模式：目標、時限、天色、人數……全部由玩家定 */
function sbPanelHTML() {
  pnFix(UI.sel.map); const S = UI.sel, o = edOpt(), O = OPS[S.map], free = o.sbGoal === 'free', pick = (k, v, zh, en, num) => '<button class="btn sm' + (o[k] === v ? ' on' : '') + '" data-a="opt" data-k="' + k + '" data-v="' + v + '"' + (num ? ' data-num="1"' : '') + '>' + L(zh, en) + '</button>', tg = (k, zh, en) => '<button class="btn sm' + (o[k] ? ' on' : '') + '" data-a="opt" data-k="' + k + '" data-v="t">' + L(zh, en) + (o[k] ? ' ✓' : '') + '</button>';
  const sizes = (k, s) => SB_SIZE.map(v => { const n = sbHead(S.map, s, v); return pick(k, v, '' + n, '' + n, true); }).join(''), n = tourRoute(S.map).length, goal = L('沿行動「' + O.zh + '」的路線，' + cnNum(n) + '個據點逐個開放；佔得多的一方勝', n + ' points along the route of ' + O.enS + ' open one after another; whoever takes more wins');
  return '<div class="hks">' + mapErrHTML() + pnTop(mapInfo(S.map), L('沙盒模式', 'Sandbox')) +
    pnSides(S.map, ['prot', 'pol'], s => free ? '' : O.att === s ? L('（進攻）', ' (attack)') : L('（防守）', ' (defend)')) + '<h2>' + L('訂立規則', 'YOUR RULES') + '</h2>' +
    '<div class="opt"><label>' + L('目標', 'Objective') + '</label>' + pick('sbGoal', 'map', '行動路線', 'Operation route') + pick('sbGoal', 'free', '自由混戰', 'Free-for-all') + '<span class="hint">' + (free ? L('沒有據點，不計時，不計勝負：打到你想走為止', 'No objective, no clock, no winner: it goes on until you leave') : goal) + '</span></div>' +
    (free ? '' : '<div class="opt"><label>' + L('每個據點', 'Each point') + '</label>' + SB_PACE.map(v => pick('sbPace', v, v ? Math.round(CFG.TOUR.t[S.map] * v) + ' 秒' : '不限時', v ? Math.round(CFG.TOUR.t[S.map] * v) + ' s' : 'No limit', true)).join('') + '<span class="hint">' + (o.sbPace ? L('時間到了仍未拿下，算守方守住', 'If it is not taken in time, the defenders keep it') : L('攻方拿下一個，才開下一個', 'The next point opens only when the attackers take this one')) + '</span></div>') +
    '<div class="opt"><label>' + L('天色', 'Sky') + '</label>' + pick('sbSky', 'map', '原定', 'As designed') + pick('sbSky', 'day', '白天', 'Day') + pick('sbSky', 'dusk', '黃昏', 'Dusk') + pick('sbSky', 'night', '入夜', 'Night') + '</div>' +
    ['prot', 'pol'].map(s => '<div class="opt"><label>' + sideName(s, S.map) + '</label>' + sizes(s === 'pol' ? 'sbPol' : 'sbProt', s)).join('</div>') + '<span class="hint">' + L('每一方的人數。人越多越耗效能；畫面不流暢就調低', 'Players on each side. More people means more work for your computer — lower it if things stutter') + '</span></div>' +
    '<div class="opt"><label>' + L('你自己', 'For you') + '</label>' + tg('sbAmmo', '彈藥體力用不完', 'Endless ammo and stamina') + tg('sbGod', '不會倒下', 'Cannot be knocked down') + (DLC.on ? '' : tg('sbBuild', '自由建造', 'Build without limits')) + '</div>' +
    '<div class="opt"><label>' + L('場上', 'On the field') + '</label>' + tg('sbCalm', '停火', 'Ceasefire') + tg('sbVeh', '車輛即時補回', 'Vehicles come straight back') + '<span class="hint">' + (o.sbCalm ? (DLC.on ? L('雙方都不動手：適合逛街、開車、拍照。暫停時也可以切換', 'Nobody attacks: good for a walk, a drive or photographs. You can also switch it from the pause screen') : L('雙方都不動手：適合逛街、找彩蛋、拍照', 'Nobody attacks: good for a walk, an easter-egg hunt or photographs')) : '') + '</span></div>' + pnDiff() + '</div>' +
    '<div class="hkf">' + (free ? '' : pnBest(false, S.map)) + '<button class="btn go" data-a="start">' + L('出發', 'DEPLOY') + '</button></div>';
}
function startOp() {
  const S = UI.sel, o = SAVE.opt; storeSave(); audioInit(); lockPointer(); $('fade').classList.add('on'); $('fade').textContent = L('部署中…', 'DEPLOYING…'); uiNewMatch();
  setTimeout(() => { newMatch(OPDEF.map, S.side, S.role, { diff: o.diff, size: opFit(o.opSize), op: true });
    $('feed').innerHTML = ''; $('log').innerHTML = ''; BLD.sel = null; BLD.spot = null; BLD.open = false; UI.wheelDirty = true; UI.deadDirty = true; uiShow(null); prewarm(); $('fade').classList.remove('on');
    const B = OPDEF.bf[0], en = LANG === 'en';
    opCard({ k: 'intro', top: opSub(OPDEF), h: L(OPDEF.zh, OPDEF.en), sub: L(OPDEF.whenZh, OPDEF.whenEn), body: L(OPDEF.introZh, OPDEF.introEn), t: 22 });
    opCard({ k: 'bf', top: L('第一戰場', 'BATTLEFIELD I'), h: L(B.zh, B.en), sub: L(B.whenZh, B.whenEn), body: [(en ? OPDEF.monoEn : OPDEF.monoZh)[GS.side]], t: 12, then() { opAnnounce(); logMsg(INFO[PL.role].tip[en ? 1 : 0][0]); } }); }, 60);
}
/* ---------- 過場卡 ---------- */
function opCardDraw() {
  const el = $('opCard'), c = GS.op && GS.op.card; if (!UI.cardDirty) { if (c) setSt($('opCardBar'), 'width', (100 - c.t / c.t0 * 100).toFixed(1) + '%'); return; } UI.cardDirty = false;
  if (!c || GS.over) { el.classList.add('hide'); return; }
  el.className = 'k-' + c.k; el.innerHTML = '<div><small>' + esc(c.top || '') + '</small><h1>' + esc(c.h) + '</h1><h3>' + esc(c.sub || '') + '</h3>' + (c.body || []).map(p => '<p>' + esc(p) + '</p>').join('') + '<div class="cb"><i id="opCardBar"></i></div><em>' + L('按 Enter 或空白鍵繼續', 'Press Enter or Space to continue') + (c.k === 'open' ? L('　按 Q 略過背景', ' · Q to skip the background') : '') + '</em></div>';
}
/* ---------- 頂欄：攻方那一邊＝兵力與餘下的進攻次數；中＝防區、據點、時間；守方那一邊＝還有幾區未失守（警方在左、抗爭者在右） ---------- */
function opHud() {
  const op = GS.op, S = OPDEF.S[op.si], O = op.objs, A = OPDEF.att, left = OPDEF.waves - op.wave, pa = A === 'prot', AN = opAN(), DN = opDN();
  setTxt($(pa ? 'scProt' : 'scPol'), String(op.tickets)); setTxt($(pa ? 'lbProt' : 'lbPol'), L(AN.zh + '兵力　', 'Tickets  ') + '●'.repeat(Math.max(0, left)) + '○'.repeat(Math.max(0, op.wave)));
  setTxt($(pa ? 'scPol' : 'scProt'), String(OPDEF.S.length - op.si)); setTxt($(pa ? 'lbPol' : 'lbProt'), L('餘下防區', 'Sectors left'));
  setCls($('top'), 'low', !pa && op.tickets <= 20); setCls($('top'), 'lowp', pa && op.tickets <= 20); setCls($('hud'), 'pa', pa);
  let st = ''; for (const c of O) if (c.hot === 2) st = L('　爭奪中', ' — contested'); if (!st) for (const c of O) if (c.hot === 1) st = c.own ? L('　' + DN.zh + '正在奪回', ' — ' + DN.me.toLowerCase() + ' retaking') : L('　' + AN.zh + '正在' + tookZh('佔領'), ' — ' + AN.me.toLowerCase() + (DLC.on ? ' liberating' : ' capturing'));
  setTxt($('objT'), ROMAN[op.si] + '　' + L(S.zh, S.en) + st); setSt($('capBar'), 'display', 'none');
  let h = ''; for (const c of O) h += '<div class="oo' + (c.own ? ' own' : '') + (c.hot === 2 ? ' hot' : '') + '"><b><u>' + (O.length > 1 ? 'AB'[c.i] : '') + '</u></b><span><i style="width:' + (c.p * 100).toFixed(0) + '%"></i></span><em>' + c.att + ' : ' + c.def + '</em></div>';
  const oo = $('opObj'); setSt(oo, 'display', ''); setHTML(oo, h);
  if (DLC.on && xShut()) setHTML(oo, '<div class="oo xlk">' + xBossGoal() + '</div>');
  let gd = 1e9; if (op.gate) for (const c of O) gd = Math.min(gd, hyp(PL.x - c.cp.x, PL.z - c.cp.z) - c.cp.r);
  setTxt($('clock'), op.gate ? gateText(op.gate, gd) : op.ot >= 0 ? (op.otWhy === 'tickets' ? L('最後一搏 ', 'LAST STAND ') : L('加時 ', 'OVERTIME ')) + Math.max(0, Math.ceil(op.K.ot - op.ot)) : fmtT(op.tLeft));
  setCls($('clock'), 'sm', !!op.gate);
}
function opHudOff() { setSt($('opObj'), 'display', 'none'); setCls($('top'), 'low', false); setCls($('top'), 'lowp', false); setCls($('hud'), 'pa', false); setCls($('clock'), 'sm', false); for (const id of ['objMkA', 'objMkB']) setSt($(id), 'display', 'none'); $('opCard').classList.add('hide'); if (BLD.opRings) for (const r of BLD.opRings) r.visible = false; }
/* 據點標記（畫面上的 A／B 圓圈＋距離） */
const _opv = new THREE.Vector3();
function opMarkers(u) {
  const O = GS.op.objs;
  for (let k = 0; k < 2; k++) { const mk = $(k ? 'objMkB' : 'objMkA'), c = O[k], d = c ? hyp(c.cp.x - u.x, c.cp.z - u.z) : 0; if (!c || !u.alive || GS.over || d < c.cp.r) { setSt(mk, 'display', 'none'); continue; }          /* 自己已經站在據點裡面，就不用標記 */
    mkPlace(mk, _opv.set(c.cp.x, c.y + 2.2, c.cp.z).project(G3.camera), '0.7');
    setCls(mk, 'own', !!c.own); setCls(mk, 'hot', c.hot > 0); setTxt(mk.firstChild, O.length > 1 ? 'AB'[k] : '◆'); setTxt(mk.lastChild, L(c.cp.zh, cap1(c.cp.en)) + ' ' + Math.round(d) + ' m'); }
}
/* 地上的據點圈：白＝守方守着；攻方的顏色（警方藍、抗爭者黃）＝攻方佔了；紅＝雙方都在圈內 */
function opRings() {
  const O = GS.op.objs; if (!BLD.opRings) { BLD.opRings = [0, 1].map(() => { const r = new THREE.Mesh(BLD.cpRing.geometry, BLD.cpRing.material.clone()); r.rotation.x = -Math.PI / 2; r.visible = false; G3.scene.add(r); return r; }); }
  BLD.cpRing.visible = false;
  for (let k = 0; k < 2; k++) { const r = BLD.opRings[k], c = O[k]; r.visible = !!c; if (!c) continue; r.position.set(c.cp.x, c.y + 0.15, c.cp.z); r.scale.setScalar(c.cp.r); r.material.color.setHex(c.hot === 2 ? 0xff5a4d : OPDEF.att === 'pol' ? (c.own ? 0x4aa3ff : c.hot === 1 ? 0x9ccbff : 0xffffff) : (c.own ? 0xf2c230 : c.hot === 1 ? 0xf7dd8a : 0xffffff)); }
}
function opMiniObjs(g, X, Z, sc, up) {
  const O = GS.op.objs, ca = OPDEF.att === 'pol' ? '#4aa3ff' : '#f2c230', cd = OPDEF.att === 'pol' ? '#f2c230' : '#4aa3ff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const c of O) { const x = X(c.cp.x), z = Z(c.cp.z); g.beginPath(); g.arc(x, z, c.cp.r * sc, 0, 7); g.strokeStyle = c.hot === 2 ? '#ff5a4d' : c.own ? ca : '#fff'; g.lineWidth = 2; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]);
    up(x, z, () => { g.fillStyle = c.own ? ca : cd; g.fillText(O.length > 1 ? 'AB'[c.i] : '◆', 0, 0); }); }
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}
/* ---------- 結局 ---------- */
function opResultHTML(r) {
  const o = r.op, E = OPDEF.end[o.end], s = r.s, row = (a, b) => '<tr><td>' + a + '</td><td class="n">' + b + '</td></tr>', A = OPDEF.att;
  return '<div class="res ope"><div class="rl"><small>' + L(OPDEF.zh, OPDEF.en) + '　' + opSub(OPDEF) + '</small><h1 style="color:' + (r.win ? 'var(--prot)' : 'var(--dim)') + '">' + (OPDEF.resZh ? L(OPDEF.resZh + '：' + (r.win ? '勝' : '負'), OPDEF.resEn + ' — ' + (r.win ? 'WON' : 'LOST')) : r.win ? L('行動勝利', 'OPERATION VICTORY') : L('行動失敗', 'OPERATION FAILED')) + '</h1>' +
    '<h2 class="et">' + L('結局 ' + o.end + '　' + E.zh, 'Ending ' + o.end + ' — ' + E.en) + '</h2>' + L(E.txZh, E.txEn).map(p => '<p class="e1">' + esc(p) + '</p>').join('') +
    '<div class="epi">' + L(OPDEF.epiZh, OPDEF.epiEn).map(p => '<p>' + esc(p) + '</p>').join('') + '</div>' +
    '<p class="big">' + sideName(GS.side, GS.id) + (GS.side === A ? L('（進攻）', ' (attack)') : L('（防守）', ' (defend)')) + ' · ' + L(DIFF.zh, DIFF.en) + ' · ' + L(o.per * 2 + ' 人', o.per * 2 + ' players') + '</p>' + resBtns(L('再戰一次', 'PLAY AGAIN')) + '</div>' +
    '<div class="rr">' + rateHTML(r.rate) + '<table class="rs">' + row(L('行動分數', 'Operation score'), o.score.toLocaleString('en-US') + (r.record ? ' <small>' + L('（新紀錄）', '(new best)') + '</small>' : '')) + row(L('最高分數', 'Best score'), r.best.toLocaleString('en-US')) +
    row(L(opAN().zh + '攻下的防區', 'Sectors taken by ' + opAN().en), o.taken + ' / ' + OPDEF.S.length) + row(L('被擊退的進攻', 'Attacks repelled'), o.wave + ' / ' + OPDEF.waves) + row(L('用時', 'Time'), fmtT(o.t)) +
    row(L('擊倒', 'Knock-downs'), s.ko) + row(L('爆頭', 'Headshots'), s.hs) + row(L('倒地', 'Times down'), s.downs) + row(L('在據點內的時間', 'Time on objectives'), fmtT(s.capT)) + row(L('建造／拆除', 'Built / dismantled'), s.built + ' / ' + s.cleared) + '</table></div></div>';
}
