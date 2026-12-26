/* ==========================================================================
   7b. 行動模式的介面：簡報畫面、頂欄（兵力／波次／據點）、過場卡、據點標記、結局
   ========================================================================== */
const opDia = n => '<i></i>'.repeat(n);
/* ---------- 簡報畫面（仿 Battlefield 1 的行動選擇頁：三個戰場各有幾個防區，守方守幾區、攻方有幾次機會） ---------- */
function opScreenHTML() {
  const S = UI.sel, o = SAVE.opt, K = OPDEF.size[o.op64 ? 64 : 32], A = OPDEF.att, AN = opAN(), DN = opDN(), nS = OPDEF.S.length;
  const tabs = OP_ORDER.map((id, i) => { const q = OPS[id]; return '<button class="btn opx' + (q === OPDEF ? ' on' : '') + '" data-a="opsel" data-v="' + id + '"><small>' + L('行動' + '一二三四五'[i], 'OPERATION 0' + (i + 1)) + '</small>' + L(q.zh, q.en) + '</button>'; }).join('');
  if (ROLE[S.role].side !== S.side) S.role = ROLES_OF(S.side)[0]; if (!CFG.DIFF[o.diff]) o.diff = 'normal';
  const bf = OPDEF.bf.map((B, i) => '<li><b>' + ROMAN[i] + '</b><span>' + L(B.zh, B.en) + '<small>' + L(B.whenZh, B.whenEn) + '</small></span><em>' + opDia(OPDEF.S.filter(q => q.bf === i).length) + '</em></li>').join('');
  const rules = L([AN.zh + '每倒下一人，兵力減一。', '兵力耗盡或防區限時（' + K.dur / 60 + ' 分鐘）到了，這一波進攻就失敗。', '下一波在同一個防區重新進攻；已攻下的防區不會歸還。', '有兩個據點的防區，' + AN.zh + '要同時佔領兩個；' + DN.zh + '可以把失守的據點奪回。', '每攻下一個防區，' + AN.zh + '兵力 +' + K.bonus + '。'],
    ['Every ' + (A === 'pol' ? 'police officer' : 'protester') + ' knocked down costs one ticket.', 'When the tickets or the sector clock (' + K.dur / 60 + ' minutes) run out, that attack has failed.', 'The next attack starts at the same sector; sectors already taken stay taken.', 'In a sector with two objectives ' + AN.en + ' must hold both at once — and ' + DN.en + ' can take a lost one back.', 'Each sector taken gives ' + AN.en + ' +' + K.bonus + ' tickets.']);
  return '<div class="opb"><div class="row ops">' + tabs + '</div><div class="oph"><small>' + L(OPDEF.subZh, OPDEF.subEn) + '</small><h1>' + L(OPDEF.zh, OPDEF.en) + '</h1><p>' + L(OPDEF.whenZh, OPDEF.whenEn) + '</p></div>' +
    '<div class="opm"><canvas data-map="' + OPDEF.map + '" data-op="1" width="440" height="570"></canvas><div><ol class="opbf">' + bf + '</ol>' +
    '<p class="opl ' + other(A) + '">' + L(DN.zh + '防守 ' + nS + ' 個防區', (A === 'pol' ? 'HONG KONG PROTESTERS HOLD ' : 'HONG KONG POLICE FORCE HOLDS ') + nS + ' SECTORS') + '</p><p class="opl ' + A + '">' + L(AN.zh + '有 ' + OPDEF.waves + ' 次進攻機會，每次兵力 ' + K.tickets, (A === 'pol' ? 'HONG KONG POLICE FORCE HAS ' : 'HONG KONG PROTESTERS HAVE ') + OPDEF.waves + ' ATTEMPTS TO ATTACK · ' + K.tickets + ' TICKETS EACH') + '</p>' +
    '<ul class="opr">' + rules.map(r => '<li>' + r + '</li>').join('') + '</ul></div></div>' +
    '<h2>' + L('陣營與兵種', 'SIDE AND ROLE') + '</h2><div class="row">' + [A, other(A)].map(s => '<button class="btn' + (S.side === s ? ' on' : '') + '" data-a="side" data-v="' + s + '">' + sideName(s) + (s === A ? L('（進攻）', ' (attack)') : L('（防守）', ' (defend)')) + '</button>').join('') + '</div>' +
    '<div class="grid">' + ROLES_OF(S.side).map(r => roleCard(r, S.role === r)).join('') + '</div>' +
    '<h2>' + L('難度與人數', 'DIFFICULTY AND SIZE') + '</h2><div class="opt"><label>' + L('難度', 'Difficulty') + '</label>' + Object.keys(CFG.DIFF).map(d => '<button class="btn sm' + (o.diff === d ? ' on' : '') + '" data-a="opt" data-k="diff" data-v="' + d + '">' + L(CFG.DIFF[d].zh, CFG.DIFF[d].en) + '</button>').join('') + '<span class="hint">' + L(CFG.DIFF[o.diff].dz, CFG.DIFF[o.diff].de) + '</span></div>' +
    '<div class="opt"><label>' + L('人數', 'Players') + '</label><button class="btn sm' + (!o.op64 ? ' on' : '') + '" data-a="opt" data-k="op64" data-v="0">' + L('32 人', '32') + '</button><button class="btn sm' + (o.op64 ? ' on' : '') + '" data-a="opt" data-k="op64" data-v="1">' + L('64 人', '64') + '</button><span class="hint">' + L('每隊 ' + K.per + ' 人。64 人局較耗效能。整個行動約需 ' + OPDEF.len + ' 分鐘。', K.per + ' a side. 64 players is heavier on your computer. A full operation takes about ' + OPDEF.len.replace(' 至 ', ' to ') + ' minutes.') + '</span></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn go" data-a="startop">' + L('開始行動', 'BEGIN OPERATION') + '</button><button class="btn" data-a="go" data-v="main">← ' + L('返回', 'Back') + '</button></div>' +
    '<p class="foot">' + L('以下內容是受歷史事件啟發的虛構玩法。', 'A fictionalised game structure inspired by historical events.') + '</p></div>';
}
/* 簡報頁的地圖：各防區的據點，按戰場分三種顏色。取景按據點的範圍自動決定，不會超出地圖 */
function opMapPaint(cv) {
  const M = MAPS[OPDEF.map], st = mapCanvas(M), g = cv.getContext('2d'), col = ['#f2c230', '#ff8a3a', '#e8e4da'];
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const S of OPDEF.S) for (const q of S.o) { x0 = Math.min(x0, q[0] - q[2]); x1 = Math.max(x1, q[0] + q[2]); z0 = Math.min(z0, q[1] - q[2]); z1 = Math.max(z1, q[1] + q[2]); }
  const pad = 34, k = Math.min(cv.width / (x1 - x0 + pad * 2), cv.height / (z1 - z0 + pad * 2)), vw = cv.width / k, vh = cv.height / k;
  x0 = vw >= M.W ? (M.W - vw) / 2 : clamp((x0 + x1) / 2 - vw / 2, 0, M.W - vw); z0 = vh >= M.H ? (M.H - vh) / 2 : clamp((z0 + z1) / 2 - vh / 2, 0, M.H - vh);
  g.fillStyle = '#1a1f25'; g.fillRect(0, 0, cv.width, cv.height);
  { const sx = Math.max(0, x0), sz = Math.max(0, z0), ex = Math.min(M.W, x0 + vw), ez = Math.min(M.H, z0 + vh); g.drawImage(st, sx, sz, ex - sx, ez - sz, (sx - x0) * k, (sz - z0) * k, (ex - sx) * k, (ez - sz) * k); } g.fillStyle = 'rgba(8,10,13,.35)'; g.fillRect(0, 0, cv.width, cv.height);
  g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  OPDEF.S.forEach((S, i) => { let cx = 0, cz = 0, rr = 0; for (const q of S.o) { const x = (q[0] - x0) * k, z = (q[1] - z0) * k, r = Math.max(6, q[2] * k); rr = r; cx += x / S.o.length; cz += z / S.o.length; g.beginPath(); g.arc(x, z, r, 0, 7); g.fillStyle = 'rgba(11,14,18,.55)'; g.fill(); g.strokeStyle = col[S.bf]; g.lineWidth = 2; g.stroke(); }
    if (S.o.length > 1) { g.beginPath(); g.moveTo((S.o[0][0] - x0) * k, (S.o[0][1] - z0) * k); g.lineTo((S.o[1][0] - x0) * k, (S.o[1][1] - z0) * k); g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); }
    else if (rr < 15) cx += (cx + rr + 34 < cv.width ? 1 : -1) * (rr + 17);          // 圈太小，編號放不進去：寫在圈的旁邊
    g.fillStyle = '#0b0e12'; g.fillRect(cx - 13, cz - 9, 26, 18); g.fillStyle = col[S.bf]; g.fillText(ROMAN[i], cx, cz + 1); });
}
function startOp() {
  const S = UI.sel, o = SAVE.opt; storeSave(); audioInit(); lockPointer(); $('fade').classList.add('on'); $('fade').textContent = L('部署中…', 'DEPLOYING…'); uiNewMatch();
  setTimeout(() => { newMatch(OPDEF.map, S.side, S.role, { diff: o.diff, big: !!o.op64, op: true });
    $('feed').innerHTML = ''; $('log').innerHTML = ''; BLD.sel = null; BLD.spot = null; BLD.open = false; UI.wheelDirty = true; UI.deadDirty = true; uiShow(null); prewarm(); $('fade').classList.remove('on');
    const B = OPDEF.bf[0], en = LANG === 'en';
    opCard({ k: 'intro', top: L(OPDEF.subZh, OPDEF.subEn), h: L(OPDEF.zh, OPDEF.en), sub: L(OPDEF.whenZh, OPDEF.whenEn), body: L(OPDEF.introZh, OPDEF.introEn), t: 22 });
    opCard({ k: 'bf', top: L('第一戰場', 'BATTLEFIELD I'), h: L(B.zh, B.en), sub: L(B.whenZh, B.whenEn), body: [(en ? OPDEF.monoEn : OPDEF.monoZh)[GS.side]], t: 12, then() { opAnnounce(); logMsg(INFO[PL.role].tip[en ? 1 : 0][0]); } }); }, 60);
}
/* ---------- 過場卡 ---------- */
function opCardDraw() {
  const el = $('opCard'), c = GS.op && GS.op.card; if (!UI.cardDirty) { if (c) setSt($('opCardBar'), 'width', (100 - c.t / c.t0 * 100).toFixed(1) + '%'); return; } UI.cardDirty = false;
  if (!c || GS.over) { el.classList.add('hide'); return; }
  el.className = 'k-' + c.k; el.innerHTML = '<div><small>' + esc(c.top || '') + '</small><h1>' + esc(c.h) + '</h1><h3>' + esc(c.sub || '') + '</h3>' + (c.body || []).map(p => '<p>' + esc(p) + '</p>').join('') + '<div class="cb"><i id="opCardBar"></i></div><em>' + L('按 Enter 或空白鍵繼續', 'Press Enter or Space to continue') + '</em></div>';
}
/* ---------- 頂欄：攻方那一邊＝兵力與餘下的進攻次數；中＝防區、據點、時間；守方那一邊＝還守着幾區（警方在左、抗爭者在右） ---------- */
function opHud() {
  const op = GS.op, S = OPDEF.S[op.si], O = op.objs, A = OPDEF.att, left = OPDEF.waves - op.wave, pa = A === 'prot', AN = opAN(), DN = opDN();
  setTxt($(pa ? 'scProt' : 'scPol'), String(op.tickets)); setTxt($(pa ? 'lbProt' : 'lbPol'), L(AN.zh + '兵力　', 'Tickets  ') + '●'.repeat(Math.max(0, left)) + '○'.repeat(Math.max(0, op.wave)));
  setTxt($(pa ? 'scPol' : 'scProt'), String(OPDEF.S.length - op.si)); setTxt($(pa ? 'lbPol' : 'lbProt'), L(DN.zh + '防區', 'Sectors held'));
  setCls($('top'), 'low', !pa && op.tickets <= 20); setCls($('top'), 'lowp', pa && op.tickets <= 20); setCls($('hud'), 'pa', pa);
  let st = ''; for (const c of O) if (c.hot === 2) st = L('　爭奪中', ' — contested'); if (!st) for (const c of O) if (c.hot === 1) st = c.own ? L('　' + DN.zh + '正在奪回', ' — ' + DN.me.toLowerCase() + ' retaking') : L('　' + AN.zh + '正在佔領', ' — ' + AN.me.toLowerCase() + ' capturing');
  setTxt($('objT'), ROMAN[op.si] + '　' + L(S.zh, S.en) + st); setSt($('capBar'), 'display', 'none');
  let h = ''; for (const c of O) h += '<div class="oo' + (c.own ? ' own' : '') + (c.hot === 2 ? ' hot' : '') + '"><b><u>' + (O.length > 1 ? 'AB'[c.i] : '') + '</u></b><span><i style="width:' + (c.p * 100).toFixed(0) + '%"></i></span><em>' + c.att + ' : ' + c.def + '</em></div>';
  const oo = $('opObj'); setSt(oo, 'display', ''); setHTML(oo, h);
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
    setCls(mk, 'own', !!c.own); setCls(mk, 'hot', c.hot > 0); setTxt(mk.firstChild, O.length > 1 ? 'AB'[k] : '◆'); setTxt(mk.lastChild, L(c.cp.zh, c.cp.en) + ' ' + Math.round(d) + ' m'); }
}
/* 地上的據點圈：白＝守方守着；攻方的顏色（警方藍、抗爭者黃）＝攻方佔了；紅＝雙方都在圈內 */
function opRings() {
  const O = GS.op.objs; if (!BLD.opRings) { BLD.opRings = [0, 1].map(() => { const r = new THREE.Mesh(BLD.cpRing.geometry, BLD.cpRing.material.clone()); r.rotation.x = -Math.PI / 2; r.visible = false; G3.scene.add(r); return r; }); }
  BLD.cpRing.visible = false;
  for (let k = 0; k < 2; k++) { const r = BLD.opRings[k], c = O[k]; r.visible = !!c; if (!c) continue; r.position.set(c.cp.x, c.y + 0.15, c.cp.z); r.scale.setScalar(c.cp.r); r.material.color.setHex(c.hot === 2 ? 0xff5a4d : OPDEF.att === 'pol' ? (c.own ? 0x4aa3ff : c.hot === 1 ? 0x9ccbff : 0xffffff) : (c.own ? 0xf2c230 : c.hot === 1 ? 0xf7dd8a : 0xffffff)); }
}
function opMiniObjs(g, X, Z, sc) {
  const O = GS.op.objs, ca = OPDEF.att === 'pol' ? '#4aa3ff' : '#f2c230', cd = OPDEF.att === 'pol' ? '#f2c230' : '#4aa3ff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const c of O) { const x = X(c.cp.x), z = Z(c.cp.z); g.beginPath(); g.arc(x, z, c.cp.r * sc, 0, 7); g.strokeStyle = c.hot === 2 ? '#ff5a4d' : c.own ? ca : '#fff'; g.lineWidth = 2; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]);
    g.fillStyle = c.own ? ca : cd; g.fillText(O.length > 1 ? 'AB'[c.i] : '◆', x, z); }
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}
/* ---------- 結局 ---------- */
function opResultHTML(r) {
  const o = r.op, E = OPDEF.end[o.end], s = r.s, row = (a, b) => '<tr><td>' + a + '</td><td class="n">' + b + '</td></tr>', A = OPDEF.att;
  return '<div class="res ope"><small>' + L(OPDEF.zh + '　' + OPDEF.subZh, OPDEF.en + ' · ' + OPDEF.subEn) + '</small><h1 style="color:' + (r.win ? 'var(--prot)' : 'var(--dim)') + '">' + (r.win ? L('行動勝利', 'OPERATION VICTORY') : L('行動失敗', 'OPERATION FAILED')) + '</h1>' +
    '<h2 class="et">' + L('結局 ' + o.end + '　' + E.zh, 'Ending ' + o.end + ' — ' + E.en) + '</h2>' + L(E.txZh, E.txEn).map(p => '<p class="e1">' + esc(p) + '</p>').join('') +
    '<div class="epi">' + L(OPDEF.epiZh, OPDEF.epiEn).map(p => '<p>' + esc(p) + '</p>').join('') + '</div>' +
    '<p class="big">' + sideName(GS.side) + (GS.side === A ? L('（進攻）', ' (attack)') : L('（防守）', ' (defend)')) + ' · ' + L(DIFF.zh, DIFF.en) + ' · ' + L(o.per * 2 + ' 人', o.per * 2 + ' players') + '</p>' +
    '<table>' + row(L('行動分數', 'Operation score'), o.score.toLocaleString('en-US') + (r.record ? ' <small>' + L('（新紀錄）', '(new best)') + '</small>' : '')) + row(L('最高分數', 'Best score'), r.best.toLocaleString('en-US')) +
    row(L(opAN().zh + '攻下的防區', 'Sectors taken by ' + opAN().en), o.taken + ' / ' + OPDEF.S.length) + row(L('被擊退的進攻', 'Attacks repelled'), o.wave + ' / ' + OPDEF.waves) + row(L('用時', 'Time'), fmtT(o.t)) +
    row(L('擊倒', 'Knock-downs'), s.ko) + row(L('爆頭', 'Headshots'), s.hs) + row(L('倒地', 'Times down'), s.downs) + row(L('在據點內的時間', 'Time on objectives'), fmtT(s.capT)) + row(L('建造／拆除', 'Built / dismantled'), s.built + ' / ' + s.cleared) + '</table>' +
    '<div class="row"><button class="btn go" data-a="restart">' + L('再戰一次', 'PLAY AGAIN') + '</button><button class="btn" data-a="swap">' + L('換邊再戰', 'Switch sides') + '</button><button class="btn" data-a="quit">' + L('返回主頁', 'Main menu') + '</button></div></div>';
}
