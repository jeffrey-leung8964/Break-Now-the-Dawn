/* ==========================================================================
   7. 介面：HUD、小地圖、擊倒訊息、建造輪盤、部署畫面、選單、圖鑑、結算
   ========================================================================== */
const UI = { screen: 'main', clk: '', paused: false, bigmap: false, lob: false, noStam: 0, dry: 0, dryW: '', pep: 0, pepS: 0, pepHint: false, slowHint: false, tripHint: false, gasHint: false, decoHint: false, sprT: 0, deadDirty: true, wheelDirty: true, wheelHi: -2, vig: 0, gas: 0, gainT: 0, gainSum: 0, gainShow: 0, hudT: 0, miniT: 0, toastT: 0, hitT: 0, hitA: 0, cardDirty: false, fsWant: false, fsKeys: false, fsBusy: false, fsTimer: 0, fsRelockTimer: 0, fsEnterT: -1e9, fsErr: false, fsLockT: 0, pauseT: 0, maps: {}, sel: { map: 'cuhk', side: 'prot', role: 'infantry' }, res: null, killer: null, selfDown: false, lastHit: null, medHint: false, beepT: 0 };
/* 中文介面：花名後面加一個括號，用小字寫明實際的崗位，不熟悉香港用語的人也看得明白（英文名本身就是崗位） */
const jobTag = R => R.job ? L('<small>（' + R.job + '）</small>', '') : '';
const SIDE_ZH = { pol: ['警方', 'Police'], prot: ['抗爭者', 'Protesters'], gang: ['白衣人', 'White Shirts'] };
/* 一方的稱呼。id＝哪一張圖：北角的「警方」一邊叫白衣人；不填就是平常的叫法（圖鑑） */
const sideName = (s, id) => DLC.on ? xSide(s) : SIDE_ZH[s === 'pol' && gangOn(id) ? 'gang' : s][LANG === 'en' ? 1 : 0];
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0'); };
/* 只在數值改變時才寫入 DOM，避免每幀觸發重排 */
const setTxt = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } };
const setSt = (el, k, v) => { const c = el._s || (el._s = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } };
const setCls = (el, k, on) => { const c = el._c || (el._c = {}); if (c[k] !== on) { c[k] = on; el.classList.toggle(k, on); } };
const setHTML = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
/* 把目標標記放到畫面上。v＝目標投影後的座標（-1…1）。
   目標在背後：貼到左邊或右邊（向哪邊轉近就貼哪邊）；在畫面以外：貼到最近的邊。下邊留出小地圖和狀態欄的高度；貼近左右邊時文字向內排，不會伸出畫面。 */
function mkPlace(mk, v, dim) {
  const behind = v.z > 1, lo = Math.min(-0.1, -1 + 540 / window.innerHeight); let sx = v.x, sy = v.y; if (behind) { sx = sx > 0 ? -0.94 : 0.94; sy = 0.2; }
  const off = behind || Math.abs(sx) > 0.94 || sy > 0.86 || sy < lo; sx = clamp(sx, -0.94, 0.94); sy = clamp(sy, lo, 0.86);
  setSt(mk, 'display', ''); setSt(mk, 'left', ((sx * 0.5 + 0.5) * 100).toFixed(1) + '%'); setSt(mk, 'top', ((-sy * 0.5 + 0.5) * 100).toFixed(1) + '%'); setSt(mk, 'opacity', off ? '0.95' : dim);
  setCls(mk, 'eL', sx < -0.84); setCls(mk, 'eR', sx > 0.84);
}

/* ---------- 訊息 ---------- */
function logMsg(text, cls, ms) { const el = $('log'), d = document.createElement('div'); d.className = cls || ''; d.textContent = text; el.appendChild(d); while (el.children.length > 6) el.removeChild(el.firstChild); setTimeout(() => d.remove(), ms || 5200); }
function wpnLabel(k) { return WNAME[k] ? nm(WNAME, k) : VNAME[k] ? nm(VNAME, k) : BNAME[k] ? nm(BNAME, k) : k === 'fall' ? L('墮下', 'fall') : k === 'self' ? L('重新部署', 'redeployed') : '—'; }
/* 紅色小巴的時速顯示器：車頭上方那個紅字 LED。只在自己開小巴時出現；過了 CFG.BEEP 公里就閃、就嗶嗶響 */
function hudSpeed(u) {
  const el = $('spd'), v = u.alive && u.veh && u.veh.kind === 'minibus' ? u.veh : null; setCls(el, 'hide', !v); if (!v) return;
  const kmh = Math.round(Math.abs(v.spd) * 3.6), over = kmh > CFG.BEEP; setTxt(el.firstChild, kmh < 10 ? '0' + kmh : '' + kmh); setCls(el, 'over', over);
  if (over && (GS.t < UI.beepT || GS.t >= UI.beepT + 0.55)) { UI.beepT = GS.t; sfx('beep', u.x, u.z, 1, true); }
}
/* 右上角的擊倒訊息：武器用單色圖示表示（文字夾在兩個名字中間很難讀）。
   圖示（地圖上的標記也用同一套）是 Noto Emoji 的子集（fonts/FeedIcons.woff2；SIL OFL 1.1，授權全文見 licenses/NotoEmoji-OFL.txt）：各系統自己的彩色 emoji 每部機都不一樣，放在戰報裡也太花。
   所有載具共用一個圖示。沒有對手的擊倒（自己重新部署、從高處墮下）只有骷髏和名字。 */
const WICON = { rubber: '🔫', teargas: '🚬', gas: '🚬', pepper: '🌶', pepperball: '🌶', bow: '🏹', slingshot: '🎯', brick: '🧱', molotov: '🔥', fire: '🔥', baton: '👊', stick: '👊', wrench: '🔧', cane: '👊', machete: '🔪', melonknife: '🔪', cutter: '🔪', melon: '🍉', cracker: '💥', firework: '🎆', jet: '💦', taxi: '🚗', minibus: '🚗', van: '🚗', armour: '🚗', cannon: '🚗', wreck: '🚗' };
function feedFontInit() { try { if (document.fonts && document.fonts.load) document.fonts.load('20px "FeedIcons"', '🚗').catch(() => {}); } catch (e) {} }      // 瀏覽器要用到才會下載網頁字體：開機時先叫它載入，第一則訊息、地圖上的第一個標記就有圖示
function feedAdd(k, v, wpn) {
  const el = $('feed'), d = document.createElement('div'), who = u => '<span class="' + (u.side === 'pol' ? 'c' : 'p') + '">' + esc(uname(u)) + '</span>';
  if ((k && k.isP) || v.isP) d.className = 'me';
  d.innerHTML = (k ? who(k) : '') + '<em title="' + esc(wpnLabel(wpn)) + '">' + (WICON[wpn] || '☠') + '</em>' + who(v);
  el.appendChild(d); while (el.children.length > 6) el.removeChild(el.firstChild); setTimeout(() => d.remove(), 6500);
}
function toast(big, small) { const el = $('toast'); el.innerHTML = esc(big) + (small ? '<small>' + esc(small) + '</small>' : ''); el.style.opacity = 1; UI.toastT = 2.6; }
/* 準星上的命中記號：白色＝打中（打中頭粗一點），灰藍＝被盾擋住，紅色＝擊倒（爆頭擊倒多一個骷髏） */
function hitMark(cls) { const el = $('hm'); el.className = ''; void el.offsetWidth; el.className = 'on' + cls; }
/* 準星下面的戰果：每一項一行（做了甚麼、對誰），幾秒後淡出；行動模式有分數，上面的大數字是這幾秒合計得到的分數。who＝對方（人，或者一個名字）；hot＝擊倒那一類，字大一點 */
function gainAdd(zh, en, n, who, hot) {
  const el = $('gain').lastChild, d = document.createElement('div'); if (hot) d.className = 'hot';
  d.innerHTML = esc(L(zh, en)) + (!who ? '' : typeof who === 'string' ? ' ' + esc(who) : ' <span class="' + (who.side === 'pol' ? 'c' : 'p') + '">' + esc(uname(who)) + '</span>') + (n ? '<em>' + n + '</em>' : '');
  el.appendChild(d); while (el.children.length > 4) el.removeChild(el.firstChild); setTimeout(() => d.remove(), 3600);
  UI.gainSum += n || 0; UI.gainT = 3.6;
}
function gainTick(dt) {
  if (UI.gainT <= 0) return; UI.gainT -= dt; const b = $('gain').firstChild;
  if (UI.gainT <= 0) { UI.gainSum = UI.gainShow = 0; setTxt(b, ''); return; }
  UI.gainShow = Math.min(UI.gainSum, UI.gainShow + Math.max(80, (UI.gainSum - UI.gainShow) * 10) * dt);
  setTxt(b, UI.gainSum ? String(Math.round(UI.gainShow)) : ''); setCls(b, 'on', UI.gainT > 0.5);
}
function onPlayerHit(t, o, blocked) {
  hitMark(blocked ? ' blk' : o.head ? ' head' : ''); sfx(blocked ? 'block' : 'mark', PL.x, PL.z, blocked ? 0.6 : 1, true);
  if (isTrain() && t) UI.lastHit = { d: Math.round(o.dealt || 0), m: Math.round(hyp(t.x - PL.x, t.z - PL.z)), head: !!o.head, limb: !!o.limb, blocked, who: L(ROLE[t.role].zh, ROLE[t.role].en) };
}
/* 胡椒噴霧、水炮、火這些不是一下一下的打中了人：每 0.3 秒最多出一次命中記號 */
function hitPulse(blocked) { if (GS.t < UI.sprT) return; UI.sprT = GS.t + 0.3; hitMark(blocked ? ' blk' : ''); if (!blocked) sfx('mark', PL.x, PL.z, 0.7, true); if (isTrain()) UI.lastHit = null; }
/* 給胡椒球打中：眼前一陣橙色；每場提示一次怎樣擋 */
function onPlayerSting(src) {
  UI.pep = Math.min(1, UI.pep + 0.4); if (src) { UI.hitA = Math.atan2(src.z - PL.z, src.x - PL.x); UI.hitT = 1; }
  if (!UI.ballHint) { UI.ballHint = true; logMsg(PL.gear.blocker > 0 ? L('中了胡椒球：走得慢、瞄不準，頭盔和防彈衣擋不了。面向對方，按住右鍵舉起' + nm(GNAME, PL.gear.blockKind) + '就擋得住', 'Hit by pepper balls: you are slower and your aim is off, and no helmet or vest stops them. Face them and hold right click to raise your ' + nm(GNAME, PL.gear.blockKind).toLowerCase()) : L('中了胡椒球：走得慢、瞄不準，頭盔和防彈衣擋不了。找掩護，別站在空曠的地方', 'Hit by pepper balls: you are slower and your aim is off, and no helmet or vest stops them. Get behind cover and stay out of the open'), 'warn'); }
}
function onPlayerHurt(dmg, loss, src, o) {
  if (o.type === 'gas') { UI.gas = Math.min(1, UI.gas + 0.35); if (loss > 0) { UI.vig = Math.min(1, UI.vig + 0.12); CAM.gasT = GS.t; if (!UI.gasHint) { UI.gasHint = true; logMsg(L('沒有防毒面具，吸入催淚煙會天旋地轉：盡快離開煙區', 'Without a gas mask the tear gas makes your head spin. Get out of the cloud'), 'warn'); } } return; }
  if (o.type === 'pepper') { UI.pep = Math.min(1, UI.pep + 0.16); if (src) { UI.hitA = Math.atan2(src.z - PL.z, src.x - PL.x); UI.hitT = 1; } if (GS.t >= UI.pepS) { UI.pepS = GS.t + 0.7; sfx('hurt', PL.x, PL.z, 0.6, true); }
    if (!UI.pepHint) { UI.pepHint = true; logMsg(PL.gear.blocker > 0 ? L('胡椒噴霧：面向對方，按住右鍵舉起' + nm(GNAME, PL.gear.blockKind) + '就擋得住', 'Pepper spray: face it and hold right click to raise your ' + nm(GNAME, PL.gear.blockKind).toLowerCase()) : L('胡椒噴霧只噴得到 ' + CFG.W.pepper.range + ' 米：向後退', 'Pepper spray only reaches ' + CFG.W.pepper.range + ' m: back off'), 'warn'); } return; }          // 每場只提示一次
  UI.vig = Math.min(1, UI.vig + (o.wpn === 'pepperball' ? 0.06 : 0.18) + loss / 60); GS.shake = Math.max(GS.shake, o.wpn === 'pepperball' ? 0.08 : 0.25); sfx('hurt', PL.x, PL.z, o.wpn === 'pepperball' ? 0.5 : 1, true);          // 胡椒球一粒接一粒，每粒不重：紅邊和震動輕一些
  if (!UI.medHint && PL.alive && PL.hp > 0 && PL.hp <= maxHp(PL) / 2 && PL.med > 0 && PL.heal <= 0) { UI.medHint = true; logMsg(L('生命不多：找個安全的地方，按 T 使用急救包', 'Low health: find somewhere safe and press T to use your medkit'), 'warn'); }      // 每場只提示一次
  if (src && src !== PL) { UI.hitA = Math.atan2(src.z - PL.z, src.x - PL.x); UI.hitT = 1.2; }
}
/* 被藤條打中會走得慢、踩中瓜皮會滑倒：每場各提示一次 */
function onSlow() { if (UI.slowHint) return; UI.slowHint = true; logMsg(L('被藤條打中會走慢一陣：用盾牌或雨傘擋住就沒事', 'A hit from a cane slows you down for a moment. A shield or an umbrella will block it'), 'warn'); }
function onTrip() { GS.shake = Math.max(GS.shake, 0.5); if (UI.tripHint) return; UI.tripHint = true; logMsg(L('踩中瓜皮，滑倒了！看清楚地上，繞過瓜皮走', 'You slipped on a watermelon rind! Watch the ground and go round them'), 'warn'); }
function onPlayerKO(v, o) {
  const s = GS.stats; s.ko++; if (o.head) s.hs++; s.best = Math.max(s.best, PL.streak);
  hitMark(o.head ? ' ko head' : ' ko'); sfx('down', PL.x, PL.z, o.head ? 1.15 : 1, true);
  if (!GS.op) { gainAdd('擊倒', 'Knocked down', 0, v, true); if (o.head) gainAdd('爆頭', 'Headshot', 0); }
  const st = PL.streak, T = { 3: ['三連擊倒', 'TRIPLE'], 5: ['五連擊倒！', 'RAMPAGE'], 8: ['勢不可擋！', 'UNSTOPPABLE'], 12: ['一夫當關！', 'HOLDING THE LINE ALONE'] }[st];
  if (T && !isTrain()) { toast(L(T[0], T[1]), L('連續擊倒 ×' + st, st + ' in a row')); sfx('cue', PL.x, PL.z, 0.8, true); }
}
function onPlayerDown(src, o) { if (!o.self) GS.stats.downs++; else UI.selfDown = true; if (!o.self) UI.selfDown = false; UI.deadDirty = true; UI.killer = src && src !== PL ? src : null; BLD.hold = BLD.eHold = 0; }
/* 沙盒路線換據點（w 贏了上一個；各人自己走去下一個）：誰拿下／守住了上一個、下一個在哪裡、多久之後開放。d＝玩家走過去的路程（米；倒下了就沒有） */
function onTourNext(from, w, d) { const D = GS.D, T = GS.tour, cp = D.cp, took = w === D.attacker, m = d < 1e8 ? Math.round(d / 10) * 10 : 0, s = CFG.OPEN.cd;
  logMsg(took ? L(sideName(w, GS.id) + tookZh('佔領') + '了「' + from.zh + '」', sideName(w, GS.id) + ' have ' + tookEn('taken') + ' ' + areaEn(from.en)) : L(sideName(w, GS.id) + '守住了「' + from.zh + '」', sideName(w, GS.id) + ' have held ' + areaEn(from.en)), w === GS.side ? 'good' : 'bad');
  toast((T.i + 1) + L('／', '/') + D.cps.length + '　' + L(cp.zh, cap1(cp.en)), L('據點：', 'Points: ') + sideName('pol', GS.id) + ' ' + T.pts.pol + ' : ' + T.pts.prot + ' ' + sideName('prot', GS.id)); sfx('cue', PL.x, PL.z, 1, true);
  logMsg(L('下一個據點「' + cp.zh + '」' + (m ? '在 ' + m + ' 米外：' : '：') + '走到附近之後，' + s + ' 秒就開放。', 'Next: ' + cp.en + (m ? ', ' + m + ' m away' : '') + '. It opens ' + s + ' s after you get there.'), 'warn', 9000);
  if (m > 300 && !T.tip) { T.tip = true; logMsg(L('路遠的話可以開車，或者按住 K，在新據點附近重新部署。', 'If it is a long way, take a vehicle, or hold K to redeploy near the new point.'), '', 9000); }
  UI.deadDirty = true; }
/* 新據點未開放時，時鐘的位置寫甚麼：還在路上就寫離據點多遠；到了而雙方未到齊就寫等人；之後倒數 */
function gateText(G, d) {
  if (!G.wait) return L('開放 ', 'OPENS ') + fmtT(Math.max(0, G.cd));
  if (!PL.alive) return L('到達後才倒數', 'Opens after you arrive');
  return d < CFG.OPEN.r ? L('等雙方到齊', 'Waiting for both sides') : L('還有 ' + Math.ceil(d / 10) * 10 + ' 米　到達後才倒數', Math.ceil(d / 10) * 10 + ' m to go — opens after you arrive');
}
function onTourOpen() { const cp = GS.D.cp; logMsg(L('「' + cp.zh + '」開放了', cap1(areaEn(cp.en)) + ' is open'), 'warn'); sfx('cue', PL.x, PL.z, 1, true); }
function onEgg(pr) { const t = pr.title || [pr.zh || '', pr.en || '']; toast(L('彩蛋', 'EASTER EGG'), L(t[0], t[1])); sfx('cue', PL.x, PL.z, 1, true); }

/* ---------- 小地圖底圖 ---------- */
/* 選單的縮圖：由索引裡的簡化輪廓畫（見 data/index.js），不用先下載整張地圖。k＝像素／米，(ox, oz)＝左上角的世界座標 */
function mapThumb(g, I, k, ox, oz) {
  const T = I.t, U = 4 * k, X0 = -ox * k, Z0 = -oz * k, line = (p, s) => { let x = 0, z = 0; g.beginPath(); for (let i = s; i + 1 < p.length; i += 2) { x += p[i]; z += p[i + 1]; if (i > s) g.lineTo(X0 + x * U, Z0 + z * U); else g.moveTo(X0 + x * U, Z0 + z * U); } }, fill = (L, c) => { g.fillStyle = c; for (const p of L) { line(p, 0); g.closePath(); g.fill(); } };
  g.fillStyle = I.id === 'cuhk' ? '#2c3a2c' : '#30363c'; g.fillRect(X0, Z0, I.W * k, I.H * k); g.save(); g.beginPath(); g.rect(X0, Z0, I.W * k, I.H * k); g.clip();
  fill(T.g, '#35553a'); fill(T.p, '#3c6b44'); fill(T.w, '#27506b'); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#5f676f'; const f = Math.max(1, Math.max(I.W, I.H) / 460) * k * 1.6;
  for (const L of T.r) { g.lineWidth = Math.max(1, L[0] * f); for (let i = 1; i < L.length; i++) { line(L[i], 0); g.stroke(); } }
  fill(T.b, '#8c949c'); g.restore();
}
function mapCanvas(M) {
  if (UI.maps[M.id]) return UI.maps[M.id];
  const c = document.createElement('canvas'); c.width = M.W; c.height = M.H; const g = c.getContext('2d'), poly = (p, st) => { g.beginPath(); for (let i = 0; i < p.length; i += (st || 2)) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); };
  g.fillStyle = M.ground === 'grass' ? '#2c3a2c' : '#30363c'; g.fillRect(0, 0, M.W, M.H);
  if (M.sea) { poly(M.sea); g.fillStyle = '#24465e'; g.fill(); }
  for (const c of M.canals || []) { poly(c.p); g.closePath(); g.fillStyle = '#27506b'; g.fill(); }
  const ac = { park: '#2f4f38', grass: '#35553a', pitch: '#3c6b44', track: '#7a4636', water: '#27506b', plaza: '#454b52' }; for (const a of areasInOrder(M)) { poly(a.p); g.closePath(); g.fillStyle = ac[a.k]; g.fill(); }
  for (const p of M.platforms) { poly(p.p); g.closePath(); g.fillStyle = p.s === 'brick' ? '#6d4438' : '#50565c'; g.fill(); }
  g.lineJoin = g.lineCap = 'round'; for (const r of M.roads) { poly(r.p); g.strokeStyle = r.c === 'D' ? '#5b5a54' : '#565e66'; g.lineWidth = Math.max(2, r.w); g.stroke(); }
  for (const r of M.rail) { poly(r); g.strokeStyle = '#1c1f22'; g.lineWidth = 2; g.stroke(); }
  for (const s of M.stairs) { g.beginPath(); g.moveTo(s.a[0], s.a[1]); g.lineTo(s.b[0], s.b[1]); g.strokeStyle = '#a06a52'; g.lineWidth = s.w; g.lineCap = 'butt'; g.stroke(); g.lineCap = 'round'; }
  for (const b of M.blds) { poly(b.p); g.closePath(); g.fillStyle = b.k === 'brick' ? '#8a5a48' : b.g ? '#737b84' : '#8c949c'; g.fill(); g.strokeStyle = '#22262a'; g.lineWidth = 0.6; g.stroke(); }
  for (const pr of M.design.props) if (pr.t === 'legco') { poly(pr.council_poly); g.closePath(); g.fillStyle = '#8c949c'; g.fill(); g.strokeStyle = '#e8e6df'; g.lineWidth = 1; g.stroke(); poly(pr.office_poly); g.closePath(); g.fillStyle = '#737b84'; g.fill(); }
  for (const d of M.decks) { poly(d.p, 3); g.strokeStyle = d.b ? '#5a4a40' : d.g ? (d.r ? '#6d757e' : '#8f959c') : '#a9afb6'; g.lineWidth = d.w; g.lineCap = 'butt'; g.stroke(); g.lineCap = 'round'; }          // d.g＝城市本身的天橋（比戰場上的幾條主要天橋暗一點）
  /* 街名取樣點（顯示目前位置用） */
  const pts = []; for (const r of M.roads) { if (r.n < 0) continue; const p = r.p; for (let i = 0; i + 3 < p.length; i += 2) { const L2 = hyp(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.round(L2 / 12)); for (let k = 0; k <= n; k++) pts.push(lerp(p[i], p[i + 2], k / n), lerp(p[i + 1], p[i + 3], k / n), r.n); } }
  c.locPts = pts;
  /* 橋面取樣點：人站在橋面上時，顯示橋的名字，而不是橋下那條路（只限本身也是路名的橋，例如二號橋） */
  const rn = new Set(M.roads.map(r => r.n)), dp = []; for (const d of M.decks) { if (!(d.n >= 0) || !rn.has(d.n)) continue; const p = d.p; for (let i = 0; i + 5 < p.length; i += 3) { const L2 = hyp(p[i + 3] - p[i], p[i + 4] - p[i + 1]), n = Math.max(1, Math.round(L2 / 8)); for (let k = 0; k <= n; k++) dp.push(lerp(p[i], p[i + 3], k / n), lerp(p[i + 1], p[i + 4], k / n), lerp(p[i + 2], p[i + 5], k / n), d.n, d.w / 2 + 4); } }
  c.deckPts = dp; return UI.maps[M.id] = c;
}
/* 所在位置：30 米內最近的一條路的名字。英文介面只認有英文名的路：沒有英文名的小路不拿中文名頂替，而是顯示附近另一條有英文名的路，附近沒有就不顯示 */
function locName(M, x, z, y) { if (M.spots) for (const q of M.spots) if (x > q[0] && z > q[1] && x < q[2] && z < q[3]) return LANG === 'en' ? q[5].charAt(0) + q[5].slice(1).toLowerCase() : q[4];          // 訓練場：各區的名稱
  const c = mapCanvas(M), p = c.locPts, N = LANG === 'en' ? M.namesEn : M.names; let bd = 30 * 30, bn = '';
  if (y > 2.5) { const q = c.deckPts; for (let i = 0; i < q.length; i += 5) if (N[q[i + 3]] && Math.abs(q[i + 2] - y) < 2.5 && (q[i] - x) * (q[i] - x) + (q[i + 1] - z) * (q[i + 1] - z) < q[i + 4] * q[i + 4]) return N[q[i + 3]]; }
  for (let i = 0; i < p.length; i += 3) { if (!N[p[i + 2]]) continue; const d = (p[i] - x) * (p[i] - x) + (p[i + 1] - z) * (p[i + 1] - z); if (d < bd) { bd = d; bn = N[p[i + 2]]; } } return bn; }
/* sc：像素／米；(ox,oz)：左上角的世界座標。小地圖另有 rot＝整張圖會被轉多少（見 miniTurn；文字和圖示先反方向轉，畫面上才是正的）、half＝看得見的正方形由中心到邊有多少像素：圖示在範圍外就貼在邊上 */
const VTONE = { armour: '#3b5fa8', carrier: '#3b5fa8', humvee: '#a79a6c', m1a2: '#a79a6c', acv: '#7f8a5c', zsl93: '#5f7a45', t59: '#5f7a45', ptruck: '#5f7a45', car: '#9aa3a9', mvan: '#c9ccd0' };          // 地圖上車輛的顏色
function drawMapDyn(g, sc, ox, oz, rot, half) {
  const X = x => (x - ox) * sc, Z = z => (z - oz) * sc, cp = GS.D.cp, mid = g.canvas.width / 2, rc = Math.cos(rot || 0), rs = Math.sin(rot || 0), up = (x, z, f) => { g.save(); g.translate(x, z); g.rotate(-(rot || 0)); f(); g.restore(); };
  if (GS.op) opMiniObjs(g, X, Z, sc, up); else if (cp) { g.beginPath(); g.arc(X(cp.x), Z(cp.z), cp.r * sc, 0, 7); g.strokeStyle = GS.att > 0 ? '#ff5a4d' : '#fff'; g.lineWidth = 2; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); }
  for (let z$i = 0, z$a = GS.zones, z; (z = z$a[z$i]); z$i++) { if (z.off > GS.t || (z.rinds && !z.rinds.length)) continue; g.beginPath(); g.arc(X(z.x), Z(z.z), z.r * sc, 0, 7); g.fillStyle = z.type === 'fire' ? 'rgba(255,120,40,.6)' : z.type === 'melon' ? 'rgba(98,170,74,.6)' : 'rgba(225,225,200,.45)'; g.fill(); }
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) { const s = Math.max(3, b.r * sc);
    if (b.type === 'rally') { const c = b.side === 'pol' ? '#4aa3ff' : '#f2c230'; up(X(b.x), Z(b.z), () => { g.beginPath(); g.moveTo(0, -7); g.lineTo(6, 5); g.lineTo(-6, 5); g.closePath(); g.fillStyle = b.side === PL.side ? c : '#14181c'; g.fill(); g.strokeStyle = c; g.lineWidth = 2; g.stroke(); }); continue; }
    g.fillStyle = b.type === 'wreck' ? '#111' : b.type === 'fire' ? '#ff7a2a' : b.type === 'catapult' ? '#f2c230' : b.side === 'pol' ? '#8fb6dc' : '#c98a5a';
    if (b.hl) { g.save(); g.translate(X(b.x), Z(b.z)); g.rotate(b.ang); g.fillRect(-Math.max(1.5, b.r * sc), -b.hl * sc, Math.max(3, b.r * sc * 2), b.hl * sc * 2); g.restore(); } else g.fillRect(X(b.x) - s / 2, Z(b.z) - s / 2, s, s); }
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead) continue; g.save(); g.translate(X(v.x), Z(v.z)); g.rotate(v.ang); g.fillStyle = v.kind === 'taxi' ? '#e0323a' : VTONE[v.kind] || '#f1f0ea'; const l = Math.max(7, CFG.VEH[v.kind].len * sc), w = Math.max(4, CFG.VEH[v.kind].wid * sc); g.fillRect(-l / 2, -w / 2, l, w); if (v.kind === 'minibus') { g.fillStyle = '#c8102e'; g.fillRect(-l / 2 + 1, -w / 2 + 1, l - 2, w - 2); } g.restore(); }      // 小巴：白邊紅頂
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { if (!u.alive || u === PL) continue;
    const ally = u.side === PL.side && !u.dummy; if (!ally && !u.dummy) { let seen = hyp(u.x - PL.x, u.z - PL.z) < 40; if (!seen) for (let a$i = 0, a$a = GS.units, a; (a = a$a[a$i]); a$i++) if (a.alive && a.side === PL.side && a.ai && a.ai.tgt === u && a.ai.see) { seen = true; break; } if (!seen) continue; }
    g.beginPath(); g.arc(X(u.x), Z(u.z), ally ? 3 : 3.4, 0, 7); g.fillStyle = u.dummy ? '#b9bec4' : u.side === 'pol' ? '#4aa3ff' : '#f2c230'; g.fill(); if (!ally) { g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); } }
  /* 己方的投石機、沒有人開的車（對方那一隊的要走近了才標出來）：用圖示標出來，隔遠也找得到。小地圖上，範圍外的投石機和最近的一部車貼在邊上指方向 */
  g.font = '15px "FeedIcons"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const inside = (wx, wz) => { const dx = X(wx) - mid, dz = Z(wz) - mid; return !half || (Math.abs(dx * rc - dz * rs) < half - 10 && Math.abs(dx * rs + dz * rc) < half - 10); };
  const icon = (ch, wx, wz, far) => { let x = X(wx), z = Z(wz), out = false, dy = -10;
    if (!inside(wx, wz)) { if (!far) return; out = true; dy = 0; const dx = x - mid, dz = z - mid, a = dx * rc - dz * rs, b = dx * rs + dz * rc, k = (half - 12) / Math.max(Math.abs(a), Math.abs(b)); x = mid + (a * rc + b * rs) * k; z = mid + (b * rc - a * rs) * k; }
    up(x, z, () => { g.globalAlpha = out ? 0.7 : 1; g.lineWidth = 3; g.strokeStyle = 'rgba(11,14,18,.9)'; g.strokeText(ch, 0, dy); g.fillStyle = '#fff'; g.fillText(ch, 0, dy); g.globalAlpha = 1; }); };
  let near = null, nd = 1e9;
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead || v.drv || CFG.VEH[v.kind].lock) continue; const d = hyp(v.x - PL.x, v.z - PL.z); if (v.own !== PL.side && d > 80 && !isTrain()) continue; if (d < nd) { nd = d; near = v; } icon('🚗', v.x, v.z, false); }
  if (half && near && !PL.veh && !inside(near.x, near.z)) icon('🚗', near.x, near.z, true);
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'catapult' && b.side === PL.side) icon('🛠', b.x, b.z, true);
  g.textBaseline = 'alphabetic'; if (DLC.on) xMini(g, X, Z, up);
  if (!half) { g.save(); g.translate(X(PL.x), Z(PL.z)); g.rotate(CAM.ang); g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, 5); g.lineTo(-2, 0); g.lineTo(-5, -5); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); g.restore(); }          // 小地圖正中的箭嘴是另一件（#mini .me），不跟着轉
}
/* 小地圖：前面永遠向上。畫布（#mm）比看得見的正方形大一圈，每隔一陣照北向上畫一次，記下畫的時候人在哪裡；
   每一幀只是把整張畫布轉一轉、移一移（見 miniTurn），所以轉身、走路都很順，不用每幀重畫 */
const MINI = { R: 85, box: 200, x: 0, z: 0, rot: 0 };          // 看得見的正方形：中心到邊 R 米，邊長 box（CSS 像素）
const miniRot = () => -Math.PI / 2 - CAM.ang;
function drawMini() {
  const cv = $('mm'), g = cv.getContext('2d'), sc = cv.width / cv.offsetWidth * MINI.box / (MINI.R * 2) || 1.76, w = cv.width / sc, st = mapCanvas(GS.map), ox = PL.x - w / 2, oz = PL.z - w / 2; MINI.x = PL.x; MINI.z = PL.z; MINI.rot = miniRot();
  g.fillStyle = '#14181c'; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = true;
  const sx = Math.max(0, ox), sz = Math.max(0, oz), ex = Math.min(st.width, ox + w), ez = Math.min(st.height, oz + w); if (ex > sx && ez > sz) g.drawImage(st, sx, sz, ex - sx, ez - sz, (sx - ox) * sc, (sz - oz) * sc, (ex - sx) * sc, (ez - sz) * sc);
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.strokeRect(-ox * sc, -oz * sc, st.width * sc, st.height * sc);          // 地圖的邊界
  drawMapDyn(g, sc, ox, oz, MINI.rot, MINI.R * sc);
}
function miniTurn() {
  const r = miniRot(), k = MINI.box / (MINI.R * 2), c = Math.cos(CAM.ang), s = Math.sin(CAM.ang), e = (MINI.box / 2 - 13) / Math.max(Math.abs(c), Math.abs(s));
  $('mm').style.transform = 'rotate(' + r.toFixed(4) + 'rad) translate(' + ((MINI.x - PL.x) * k).toFixed(2) + 'px,' + ((MINI.z - PL.z) * k).toFixed(2) + 'px)';
  $('mmN').style.transform = 'translate(' + (-c * e).toFixed(1) + 'px,' + (s * e).toFixed(1) + 'px)';          // 北面在哪個方向
}
function drawBig() { const cv = $('bm'), M = GS.map, sc = Math.min(window.innerHeight * 0.9 / M.H, window.innerWidth * 0.9 / M.W), w = Math.round(M.W * sc), h = Math.round(M.H * sc); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d'); g.drawImage(mapCanvas(M), 0, 0, w, h); drawMapDyn(g, sc, 0, 0); g.fillStyle = '#fff'; g.font = '700 14px sans-serif'; g.textAlign = 'center';
  if (isTrain()) return; for (const s of ['pol', 'prot']) { const q = GS.D.spawn[s][0]; g.fillStyle = s === 'pol' ? '#4aa3ff' : '#f2c230'; g.fillText(sideName(s, GS.id), q[0] * sc, q[1] * sc - 8); } if (GS.D.cp) { g.fillStyle = '#fff'; g.fillText(L(GS.D.cp.zh, cap1(GS.D.cp.en)), GS.D.cp.x * sc, (GS.D.cp.z - GS.D.cp.r) * sc - 6); } }

/* ---------- 建造輪盤 ---------- */
const BICON = {
  brick: 'M2 15 H8 V19 H2 Z M9 15 H15 V19 H9 Z M16 15 H22 V19 H16 Z M5.5 9.5 H11.5 V13.5 H5.5 Z M12.5 9.5 H18.5 V13.5 H12.5 Z',
  fire: 'M12 2 C13 6 17.5 7.5 17.5 13 A5.5 5.5 0 0 1 6.5 13 C6.5 10.8 7.5 9.5 8.5 8.5 C8.9 10.3 9.5 11.1 10.5 11.4 C10 8 11 5 12 2 Z',
  bin: 'M7 8 H17 L16 21 H8 Z M5.5 5 H18.5 V7 H5.5 Z M10 3 H14 V5 H10 Z',
  catapult: 'M2 20 H22 V22 H2 Z M7 20 L11 12 L12.6 12.9 L9 20 Z M17 20 L13 12 L11.4 12.9 L15 20 Z M4 5 L19 12 L18.1 13.8 L3.1 6.8 Z M2 3 H6.5 V7.5 H2 Z',
  mills: 'M2 7 H22 V9 H2 Z M2 16 H22 V18 H2 Z M4 7 H6 V19 H4 Z M8 9 H9.5 V16 H8 Z M11.25 9 H12.75 V16 H11.25 Z M14.5 9 H16 V16 H14.5 Z M18 7 H20 V19 H18 Z',
  water: 'M3 21 L4.5 14 H19.5 L21 21 Z M6.5 13 L7.5 5 H16.5 L17.5 13 Z',
  rally: 'M2 21 L11 8 L20 21 H14 L11 16 L8 21 Z M10.5 8 V2 H18 L16 4.3 L18 6.6 H11.5 V8 Z'
};
function wheelRender() {
  const el = $('wheel'), u = PL, n = BLD.list.length, R = 132; let h = '<div class="sec"></div>';
  BLD.list.forEach((t, i) => { const a = i / n * TAU, c = buildCount(u, t); h += '<div class="it" data-i="' + i + '" style="left:' + (190 + Math.sin(a) * R).toFixed(0) + 'px;top:' + (190 - Math.cos(a) * R).toFixed(0) + 'px"><kbd>' + (i + 1) + '</kbd><svg viewBox="0 0 24 24"><path d="' + BICON[t] + '"/></svg>' + nm(BNAME, t) + '<b>' + c[0] + '/' + c[1] + '</b></div>'; });
  el.innerHTML = h + '<div class="ctr"></div><div class="ptr"></div>'; UI.wheelHi = -2;
}
function wheelTick() {
  const el = $('wheel'), u = PL; if (UI.wheelDirty) { UI.wheelDirty = false; setCls(el, 'hide', !BLD.open); if (BLD.open) wheelRender(); }
  if (!BLD.open) return;
  const p = el.lastChild; p.style.transform = 'translate(' + BLD.wx.toFixed(0) + 'px,' + BLD.wy.toFixed(0) + 'px)';
  if (UI.wheelHi === BLD.hi) return; UI.wheelHi = BLD.hi; const n = BLD.list.length, t = BLD.list[BLD.hi];
  el.querySelectorAll('.it').forEach((d, i) => d.classList.toggle('on', i === BLD.hi));
  const sec = el.firstChild; sec.style.opacity = t ? 1 : 0; if (t) { sec.style.setProperty('--a', (BLD.hi / n * 360) + 'deg'); sec.style.setProperty('--h', (180 / n) + 'deg'); }
  const c = t ? buildCount(u, t) : null, C = t ? CFG.BARR[t] : null;
  el.querySelector('.ctr').innerHTML = t ? '<strong>' + nm(BNAME, t) + '</strong>' + esc(nm(BSHORT, t)) + '<br><small>' + L('建造 ', 'Build ') + C.build + L(' 秒', ' s') + (t === 'rally' && c[0] <= 0 ? L('<br>會取代最舊的一個', '<br>replaces the oldest') : t === 'catapult' && c[0] <= 0 ? L('<br>會取代舊的那一台', '<br>replaces the old one') : c[0] <= 0 ? L('<br>已達上限', '<br>none left') : '') + '</small>' : '<small>' + L('移動滑鼠選擇<br>放開右鍵確認', 'Move the mouse to pick<br>release to confirm') + '</small>';
}

/* ---------- HUD 每幀 ---------- */
/* 用光了、要等它補回來：提示寫明是哪一件（jet＝水炮車的水箱） */
const DRY_EN = { brick: 'bricks', molotov: 'Molotov cocktails', cutter: 'utility knives', melon: 'watermelons' };
const dryTxt = wn => wn === 'jet' ? L('水箱空了，補回四分之一才可以再噴', 'The tank is empty: it has to refill to a quarter first') : CFG.W[wn].spray ? L('噴霧用光了，正在補充', 'The can is empty and refilling') : L(WNAME[wn][0] + '用光了，正在補充', 'Out of ' + DRY_EN[wn] + ': more are on the way');
const _hv = new THREE.Vector3();
/* more＝之後還會回復多少（淺色的一截） */
function bar(cls, v, max, label, more) { const q = max > 0 ? clamp(v / max * 100, 0, 100) : 0; return '<div class="bar ' + cls + (max <= 0 || v <= 0 ? ' off' : '') + '"><i style="width:' + q.toFixed(0) + '%"></i>' + (more > 0 && q < 100 ? '<i class="rg" style="left:' + q.toFixed(0) + '%;width:' + Math.min(100 - q, more / max * 100).toFixed(0) + '%"></i>' : '') + '<span>' + label + '</span></div>'; }
function hudTick(dt) {
  const u = PL, D = GS.D, R = ROLE[u.role];
  UI.vig = Math.max(0, UI.vig - dt * 0.7); UI.gas = Math.max(0, UI.gas - dt * 0.6); setSt($('vig'), 'opacity', Math.min(1, UI.vig + (u.alive && u.hp < maxHp(u) * 0.35 ? 0.25 : 0)).toFixed(2)); setSt($('gasv'), 'opacity', (UI.gas * 0.8).toFixed(2)); UI.pep = Math.max(0, UI.pep - dt * (u.sting > 0 ? 0.25 : 0.8)); setSt($('pepv'), 'opacity', UI.pep.toFixed(2));
  if (UI.toastT > 0) { UI.toastT -= dt; if (UI.toastT <= 0) $('toast').style.opacity = 0; }
  UI.hitT = Math.max(0, UI.hitT - dt); const hd = $('hitdir'); setSt(hd, 'opacity', Math.min(1, UI.hitT).toFixed(2)); if (UI.hitT > 0) hd.style.transform = 'rotate(' + angDiff(UI.hitA, CAM.ang).toFixed(2) + 'rad)';
  UI.noStam = Math.max(0, UI.noStam - dt); UI.dry = Math.max(0, UI.dry - dt);
  /* 準星：第一人稱開鏡瞄準時收起（用槍上的照門或瞄準鏡），拿錘子時只留一點 */
  const xh = $('xh'), inside = !!u.veh, wn = u.cur, jet = inside && !!u.veh.gun && u.veh.drv === u, sight = jet && vehView(u.veh) === 1;          /* 開有炮塔的車：畫面正中望着的地方就是落點，留一點準星；武器視角用完整的準星，炮塔還未轉到就淡一點 */
  setSt(xh, 'display', u.alive && (!inside || jet) && !GS.over && !BLD.open ? '' : 'none'); setCls(xh, 'lob', !sight && (UI.lob || wn === 'hammer' || jet)); setSt(xh, 'opacity', (sight ? (Math.abs(angDiff(u.veh.aimA, u.veh.tur)) > 0.06 ? 0.4 : 1) : !CAM.third && (wn === 'rubber' || wn === 'pepperball' || (CFG.W[wn] && CFG.W[wn].ray)) ? 1 - CAM.ads : 1).toFixed(2));
  const gap = (5 + clamp(u.spd, 0, 8) * 1.3 + CAM.kick * 200 - CAM.ads * 4 + (u.draw > 0 ? (1 - u.draw) * 9 : 0)).toFixed(0) + 'px'; if (xh._g !== gap) { xh._g = gap; xh.style.setProperty('--g', gap); }
  /* 目標標記 */
  const mk = $('objMk'); let tx = null, ty = 0, tz = 0, lab = '';
  if (GS.op) { opMarkers(u); opCardDraw(); } else if (D.cp) { tx = D.cp.x; ty = GS.cpY + 2; tz = D.cp.z; lab = L(D.cp.zh, cap1(D.cp.en)); } else if (!isTrain()) { let bd = 1e9; for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) if (e.alive && e.side !== u.side) { const d = hyp(e.x - u.x, e.z - u.z); if (d < bd) { bd = d; tx = e.x; ty = e.y + 2.4; tz = e.z; } } if (bd < 45) tx = null; lab = L('最近的敵人', 'Nearest enemy'); }
  const md = tx === null ? 0 : hyp(tx - u.x, tz - u.z);          /* 自己已經站在佔領點裡面，就不用標記了 */
  if (tx === null || !u.alive || GS.over || (D.cp && md < D.cp.r)) setSt(mk, 'display', 'none'); else { mkPlace(mk, _hv.set(tx, ty, tz).project(G3.camera), '0.6'); setTxt(mk.lastChild, lab + ' ' + Math.round(md) + ' m'); }
  /* 互動提示 */
  const c = BLD.ctx, pt = $('pTxt'), pb = $('pBar'); let txt = '', hk = 0, bad = false, xh2 = null;
  if (!u.alive) txt = '';
  else if (BLD.kHold > 0.12) { txt = L('重新部署…', 'Redeploying…'); hk = BLD.kHold / 0.7; }
  else if (u.heal > 0) { txt = L('包紮中…　按攻擊鍵或 [T] 中止', 'Bandaging…  attack or press [T] to stop'); hk = u.heal / CFG.MED.t; }
  else if (DLC.on && (xh2 = xHint(u, c)) !== null) { txt = xh2[0]; bad = !!xh2[1]; }
  else if (u.veh) txt = L('[W A S D] 駕駛　' + (u.veh.gun ? '[左鍵] 噴水　[右鍵] 放大　' : '') + '[F] ' + (u.veh.kind === 'minibus' ? '有落' : '下車') + '　[V] 視角', '[W A S D] drive  ' + (u.veh.gun ? '[Left click] spray  [Right click] zoom  ' : '') + '[F] ' + (u.veh.kind === 'minibus' ? 'get off' : 'exit') + '  [V] view');
  else if (BLD.hold > 0) { txt = L('建造中：', 'Building: ') + nm(BNAME, BLD.sel); hk = BLD.hold / CFG.BARR[BLD.sel].build; }
  else if (c) { txt = (c.bad ? '' : (c.hold ? L('長按 ', 'Hold ') : L('按 ', 'Press ')) + (c.k === 'clear' ? '[X] ' : '[F] ')) + c.text; bad = !!c.bad; hk = c.hold ? BLD.eHold / c.hold : 0; }
  else if (BLD.spot && !BLD.open) { txt = BLD.why ? BLD.why : L('按住左鍵建造' + nm(BNAME, BLD.sel) + '　（按住右鍵：選擇其他）', 'Hold left click to build: ' + nm(BNAME, BLD.sel) + '  (hold right click: choose another)'); bad = !!BLD.why; }
  else { const v = vehNear(u, 3.4), n = v && nm(VNAME, v.kind); if (v && !v.drv) txt = L('按 [F] 登上' + n, 'Press [F] to board the ' + n); else if (v && v.side === u.side) txt = L('按 [F] 換你駕駛' + n, 'Press [F] to take over the ' + n);
    if (!txt && u.side === 'prot' && R.build) for (const p of WD.props) if (p.onEgg && p.t !== 'statue' && !GS.eggs[p.t] && hyp(p.x - u.x, p.z - u.z) < 6) { txt = L('按 [F]：', 'Press [F]: ') + L(p.zh, p.en); break; } }
  if (UI.noStam > 0) txt = L('體力不足！', 'Out of stamina!'); else if (UI.dry > 0 && DLC.on) txt = xDry(u); else if (UI.dry > 0) txt = dryTxt(UI.dryW);
  setTxt(pt, txt); setCls(pt, 'hide', !txt); setSt(pt, 'color', bad ? '#ff8a7d' : ''); setSt(pb, 'opacity', hk > 0 ? '1' : '0'); setSt(pb.firstChild, 'width', (clamp(hk, 0, 1) * 100).toFixed(0) + '%');
  wheelTick();
  /* 低頻更新 */
  gainTick(dt); setCls($('gain'), 'hide', !PL.alive || BLD.open || UI.bigmap || !!IN.keys.Tab || !!(GS.op && GS.op.card));          // 倒下了、開着建造輪盤、大地圖、計分板、過場卡：戰果先不顯示
  UI.hudT -= dt; if (UI.hudT <= 0) { UI.hudT = 0.15; hudSlow(); }
  UI.miniT -= dt; if (UI.miniT <= 0 || Math.abs(angDiff(miniRot(), MINI.rot)) > 0.2) { UI.miniT = 0.15; drawMini(); if (UI.bigmap) drawBig(); } miniTurn();
  setCls($('bigmap'), 'hide', !UI.bigmap); const sb = !!IN.keys.Tab, sc = $('score'); setCls(sc, 'hide', !sb); if (sb && UI.hudT > 0.13) sc.innerHTML = isTrain() ? '<div class="doc" style="max-width:760px">' + keysHTML() + '</div>' : scoreHTML();
  /* 倒地／部署畫面 */
  setCls($('toast'), 'hide', !u.alive && !GS.over);          // 倒下的畫面和提示字在同一個位置
  const dead = $('dead'); if (!u.alive && !GS.over) { if (UI.deadDirty || dead.classList.contains('hide')) { UI.deadDirty = false; dead.classList.remove('hide'); dead.innerHTML = deadHTML(); }
    const dc = $('dcnt'); if (dc) { const no = GS.op && opNoSpawn(u); setCls(dc, 'sm', isTrain() || !!no); setTxt(dc, isTrain() ? L('按 [空白鍵] 部署', 'Press [Space] to deploy') : no ? L('這一波已經沒有增援', 'No reinforcements left for this attack') : String(Math.max(0, Math.ceil(u.respT)))); } } else if (!dead.classList.contains('hide')) dead.classList.add('hide');
}
function deadHTML() {
  if (DLC.on) return xDeadHTML();
  const u = PL, tr = isTrain(), rs = deployRoles(), cur = u.roleNext || u.role, side = ROLE[cur].side, opts = spawnOptions(side), en = LANG === 'en', m = GS.mid || { x: 0, z: 0 }, sp = GS.D.spawn[side][0];
  if (u.spawnSel >= opts.length || !opts[u.spawnSel].ok) u.spawnSel = 0;
  let h = '<h2>' + (tr || UI.selfDown ? L('重新部署', 'REDEPLOY') : L('你倒下了', 'YOU ARE DOWN')) + '</h2><p>' + (UI.killer && !UI.selfDown ? L('擊倒你的是：', 'Knocked down by: ') + esc(uname(UI.killer)) + L('（', ' (') + esc(roleShort(UI.killer)) + L('，' + ROLE[UI.killer.role].job + '）', ')') : '&nbsp;') + '</p><div class="cnt' + (tr ? ' sm' : '') + '" id="dcnt"></div>';
  h += '<p>' + (tr ? L('按鍵：更換兵種', 'Keys: change class') : L('數字鍵：更換兵種', 'Number keys: change class')) + (opts.length > 1 ? L('　　[A] [D]：選擇出生點', '    [A] [D]: choose where to redeploy') : '') + '</p><div class="row" style="justify-content:center;max-width:900px">' +
    rs.map((r, i) => '<div class="btn sm' + (r === cur ? ' on' : '') + '"><kbd>' + DKEYL[i] + '</kbd> ' + L(ROLE[r].zh, ROLE[r].en) + jobTag(ROLE[r]) + '</div>').join('') + '</div>';
  if (opts.length > 1) h += '<div class="row" style="justify-content:center;margin-top:12px"><kbd>A</kbd> ◀ ' + opts.map((o, i) => '<div class="btn sm' + (i === u.spawnSel ? ' on' : '') + (o.ok ? '' : ' no') + '">' + L(o.zh, o.en) + ' <small>' + (o.ok ? L('離戰場 ', '') + Math.round(hyp((o.b ? o.b.x : sp[0]) - m.x, (o.b ? o.b.z : sp[1]) - m.z)) + ' m' + L('', ' from the fight') : L('敵人太近', 'enemies nearby')) + '</small></div>').join('') + ' ▶ <kbd>D</kbd></div>';
  return h + '<div class="dtip">' + ul(INFO[cur].tip[en ? 1 : 0].map(esc)) + '</div>';
}
function hudSlow() {
  const u = PL, D = GS.D, R = ROLE[u.role], g = u.gear, en = LANG === 'en', tr = isTrain();
  const fp = $('fps'); setCls(fp, 'hide', !SAVE.opt.fps); if (SAVE.opt.fps) setTxt(fp, GQ.fps + ' FPS · ' + L('最慢一幀 ', 'worst frame ') + GQ.worst + ' ms' + (SAVE.opt.gfx === 'auto' ? ' · ' + L('畫質 ', 'quality ') + (QLV.length - GQ.lv) + '/' + QLV.length : ''));
  setCls($('top'), 'train', tr); if (!GS.op && $('opObj').style.display !== 'none') opHudOff();
  if (!GS.op) { setCls($('clock'), 'sm', GS.mode === 'cap' && !!GS.tour.gate); setTxt($('scPol'), String(GS.ko.pol)); setTxt($('scProt'), String(GS.ko.prot)); const kl = L('擊倒', 'knock-downs'); setTxt($('lbPol'), sideName('pol', GS.id) + ' ' + kl); setTxt($('lbProt'), sideName('prot') + ' ' + kl); }
  const cb = $('capBar');
  if (tr) { const h = UI.lastHit; setTxt($('objT'), L('訓練場　按住 K：換兵種　N：召來對手　Tab：按鍵表', 'Training — hold K: change class · N: opponents · Tab: controls')); setSt(cb, 'display', 'none');
    setTxt($('clock'), h ? (h.blocked ? L('被擋住', 'Blocked') : L('命中 ', 'Hit ') + h.d) + (h.head ? L('　頭', '  head') : h.limb ? L('　手腳', '  limb') : h.blocked ? '' : L('　軀幹', '  torso')) + '　' + h.who + '　' + h.m + ' m' : (GS.hostile ? L('對手在場', 'Opponents on the field') : '')); }
  else if (GS.mode === 'op') opHud();
  else if (GS.mode === 'cap') { const A = D.attacker, mine = u.side === A, T = GS.tour, G = T.gate, lock = !!G; setTxt($('objT'), (T.i + 1) + L('／', '/') + D.cps.length + '　' + (lock ? L('前往', 'Move to: ') : mine ? L(tookZh('佔領'), DLC.on ? 'Liberate: ' : 'Capture: ') : L('守住', 'Hold: ')) + L(D.cp.zh, D.cp.en) + L('　據點 ', ' — points ') + T.pts.pol + ' : ' + T.pts.prot + (GS.att > 0 ? (GS.def > 0 ? L('　爭奪中 ' + GS.att + ' 對 ' + GS.def + '（速度 ' + Math.round(GS.capRate * 100) + '%）', ' — contested ' + GS.att + ' v ' + GS.def + ' (' + Math.round(GS.capRate * 100) + '% speed)') : L('　' + tookZh('佔領') + '中！', ' — being ' + tookEn('captured') + '!')) : ''));
    setSt(cb, 'display', ''); setCls(cb, 'hot', GS.att > 0); const f = $('capFill'); setSt(f, 'width', (GS.cap / GS.capHold * 100).toFixed(1) + '%'); setSt(f, 'background', A === 'pol' ? 'var(--pol)' : 'var(--prot)'); setTxt($('clock'), lock ? gateText(G, hyp(u.x - D.cp.x, u.z - D.cp.z) - D.cp.r) : GS.overtime ? L('加時 ', 'OVERTIME ') + Math.max(0, Math.ceil(CFG.OVERTIME - GS.otT)) : isFinite(GS.tLeft) ? fmtT(GS.tLeft) : L('不限時', 'NO LIMIT')); }
  else { setTxt($('objT'), L('自由混戰　不計勝負', 'Free-for-all — nobody is keeping score')); setSt(cb, 'display', 'none'); setTxt($('clock'), GS.ko.pol + ' : ' + GS.ko.prot); }
  if (DLC.on) { xStat(u); xWpn(u); } else {
  let h = '<div id="role">' + L(R.zh, R.en) + jobTag(R) + '<small>' + (u.inv > 0 && u.alive ? L('無敵 ', 'Invulnerable ') + u.inv.toFixed(1) : u.trip > 0 ? L('滑倒了 ', 'Down ') + u.trip.toFixed(1) : u.guard ? L('舉盾中', 'Guarding') : u.st ? L('蹲下', 'Crouching') : '') + '</small></div>' + bar('hp', u.hp, maxHp(u), Math.max(0, Math.ceil(u.hp)), medLeft(u));
  if (g.blockMax) h += bar('g', g.blocker, g.blockMax, nm(GNAME, g.blockKind) + ' ' + Math.ceil(g.blocker)); if (R.gear.includes('vest')) h += bar('g', g.vest, CFG.GEAR.vest, nm(GNAME, 'vest') + ' ' + Math.ceil(g.vest));
  if (R.gear.includes('helmet')) h += bar('g', g.helmet, CFG.GEAR.helmet, nm(GNAME, 'helmet') + ' ' + Math.ceil(g.helmet)); if (g.maskMax) h += bar('m', g.mask, g.maskMax, nm(GNAME, 'mask') + ' ' + (g.mask > 0 ? Math.ceil(g.mask) : L('已失效', 'spent')));
  h += bar('s', u.stam, CFG.STAM.max, L('體力', 'Stamina')); setHTML($('stat'), h);
  let w; const wl = (wn, i) => { const W = CFG.W[wn], ws = u.w[wn]; let am = W.melee || W.tool ? '' : '∞', cd = ws.cd > 0.25; if (W.spray) { am = Math.round(ws.tank * 100) + '<small>%</small>'; cd = ws.dry; } if (W.mag) { am = ws.mag + '/' + W.mag; if (ws.rel > 0 || (wn === 'teargas' && ws.mag <= 0)) { am = '<small>' + L('裝填 ', 'Loading ') + '</small>' + am; cd = true; } if (ws.mag <= 0) cd = true; } return '<div class="w' + (u.cur === wn ? ' on' : '') + (cd ? ' cd' : '') + '"><kbd>' + (i + 1) + '</kbd> ' + (wn === thrown(R) ? '<kbd>G</kbd> ' : '') + nm(WNAME, wn) + '<b>' + am + '</b></div>'; };
  if (u.veh) { const v = u.veh; w = '<div class="w on">' + nm(VNAME, v.kind) + '<b>' + Math.max(0, Math.ceil(v.hp)) + '</b> <small>HP · ' + Math.abs(v.spd * 3.6).toFixed(0) + ' km/h</small></div>' + (v.gun ? '<div class="w' + (v.dry ? ' cd' : '') + '">' + L('水箱', 'Water') + (v.dry ? '<small>' + L('　補水中', ' refilling') + '</small>' : '') + '<b>' + Math.round(v.water * 100) + '</b> <small>%</small></div>' : ''); }
  else if (u.cata) w = '<div class="w on">' + nm(BNAME, 'catapult') + '<b>' + (u.cata.draw < 1 || u.cata.cd > 0 ? L('上弦 ', 'Drawing ') + Math.round(Math.min(u.cata.draw, 0.99) * 100) + '%' : L('就緒', 'READY')) + '</b></div>';
  else { w = slotsOf(u).map(wl).join('') + '<div class="w' + (u.heal > 0 || (u.med > 0 && u.hp <= maxHp(u) / 2) ? ' on' : '') + (u.med > 0 ? '' : ' cd') + '"><kbd>T</kbd> ' + nm(GNAME, 'medkit') + '<b>' + u.med + '</b></div>';
    if (R.build) { const t = BLD.sel && BUILDABLE[u.side].includes(BLD.sel) ? BLD.sel : BUILDABLE[u.side][0], c = buildCount(u, t);
      w += '<div class="bd"><div class="' + (u.cur === 'hammer' ? 'on' : '') + '">' + nm(BNAME, t) + ' ' + c[0] + '/' + c[1] + '</div>' + (u.side === 'prot' ? '<div class="' + (u.cones > 0 ? '' : 'no') + '"><kbd>B</kbd> ' + L('雪糕筒', 'Cone') + ' ' + (u.cones > 0 ? '1' : Math.ceil(CFG.CONE_REFILL - u.coneT) + 's') + '</div>' : '') + (u.bCd > 0 ? '<div class="no">' + L('等候 ', 'Wait ') + Math.ceil(u.bCd) + 's</div>' : '') + '</div>'; } }
  setHTML($('wpn'), w); }
  hudSpeed(u); const road = u.alive ? locName(GS.map, u.x, u.z, u.y) : ''; const rim = u.alive && (u.x < 12 || u.z < 12 || u.x > GS.map.W - 12 || u.z > GS.map.H - 12);          /* 走到戰場邊界：地名換成一句提示 */
  setTxt($('loc'), (road ? road + '　' : '') + (rim ? L('戰場邊界', 'Edge of the battlefield') : en ? GS.map.placeEn : GS.map.placeZh));
}
/* 名次的排法，計分板和戰鬥評分共用：行動比分數，沙盒比擊倒數；相同就倒地少的在前，再相同就玩家在前 */
const rankCmp = op => (a, b) => (op ? b.score - a.score : b.ko - a.ko) || a.downs - b.downs || (b === PL) - (a === PL);
/* 計分板：每方一張表，兩張並排。視窗放得下幾行就列幾行（scoreFit），最多 SCORE_ROWS 行；一方的人數多過這個數就只列排在前面的，玩家自己不在其中就另外列出（連名次），最後一行寫明還有多少人。
   一方多過 20 人、或者平常的行高放不下，就用小一號的字（.lg）。scoreFit 的數字要和 style.css 的 #score 對得上：平常每行 25 像素、小字 16.3 像素；標題連表頭，平常佔 61 像素、小字 52 像素 */
const SCORE_ROWS = 34, scoreFit = lg => Math.max(3, Math.floor((window.innerHeight - (lg ? 52 : 61)) / (lg ? 16.3 : 25)));
function scoreHTML() {
  const op = !!GS.op, row = (u, tag) => '<tr class="' + (u.isP ? 'me' : '') + '"><td class="nm">' + tag + esc(uname(u)) + '</td><td class="r">' + esc(roleShort(u)) + jobTag(ROLE[u.role]) + '</td>' + (op ? '<td class="n">' + u.score.toLocaleString('en-US') + '</td>' : '') + '<td class="n">' + u.ko + '</td><td class="n">' + u.downs + '</td></tr>';
  const tb = s => { const all = GS.units.filter(u => u.side === s && !u.dummy).sort(rankCmp(op)), lg = all.length > 20 || all.length > scoreFit(false), max = Math.min(SCORE_ROWS, scoreFit(lg)), cut = all.length > max, us = cut ? all.slice(0, max - 2) : all, me = cut ? all.findIndex(u => u.isP) : -1, own = me >= us.length, rest = all.length - us.length - (own ? 1 : 0);
    return '<table' + (lg ? ' class="lg"' : '') + '><caption style="color:' + (s === 'pol' ? 'var(--pol)' : 'var(--prot)') + '">' + sideName(s, GS.id) + '　' + GS.ko[s] + '</caption><tr><th>' + L('名稱', 'Name') + '</th><th>' + L('兵種', 'Class') + '</th>' + (op ? '<th>' + L('分數', 'Score') + '</th>' : '') + '<th>' + L('擊倒', 'KO') + '</th><th>' + L('倒地', 'Downs') + '</th></tr>' +
      us.map(u => row(u, '')).join('') + (own ? row(all[me], L('第 ' + (me + 1) + ' 名　', '#' + (me + 1) + ' ')) : '') + (cut ? '<tr class="rest"><td colspan="' + (op ? 5 : 4) + '">' + L('另有 ' + rest + ' 人', rest + ' more') + '</td></tr>' : '') + '</table>'; };
  return tb('pol') + tb('prot');
}

/* ---------- 戰鬥評分：這一場打得怎樣，滿分 100，折成一至五星 ----------
   名次（rank）：和自己一方的隊友比，行動比分數，沙盒比擊倒數，同分的看誰倒地少。生存（live）：倒地次數不多於隊友平均的一半就滿分，到了平均的一倍半就零分。
   勝負（win）：勝出才有。難度（diff）：最後乘上去，最高 100。star：兩星至五星的門檻。開了沙盒規則的一場不評分，和最佳成績的做法一樣 */
const RATE = { rank: 70, live: 15, win: 15, diff: { easy: 0.9, normal: 1, hard: 1.1 }, star: [35, 55, 75, 90] };
const rateStar = p => 1 + RATE.star.filter(t => p >= t).length, bestKey = (op, id, side) => (op ? 'op_' : '') + id + '_' + side;
const sbFree = () => { const sb = GS.sb; return !!(sb && (sb.ammo || sb.god || sb.build || sb.calm || sb.calmed || (sb.pace >= 0 && sb.pace !== 1))); };          // 開了「用不完」「不會倒下」之類的沙盒規則，或者改了據點的時限；20XX 中途開過停火（calmed）也算
function matchRate(win) {
  const u = PL, op = !!GS.op, T = GS.units.filter(q => q.side === u.side && !q.dummy).sort(rankCmp(op)), n = T.length, rank = T.indexOf(u) + 1;
  const avg = n > 1 ? T.reduce((s, q) => s + (q === u ? 0 : q.downs), 0) / (n - 1) : 0, dk = Object.keys(RATE.diff).find(k => CFG.DIFF[k] === DIFF) || 'normal';
  const part = [Math.round(RATE.rank * (n > 1 ? (n - rank) / (n - 1) : 1)), Math.round(RATE.live * (avg > 0 ? clamp(1.5 - u.downs / avg, 0, 1) : u.downs ? 0 : 1)), win ? RATE.win : 0], pts = Math.min(100, Math.round((part[0] + part[1] + part[2]) * RATE.diff[dk]));
  return { pts, star: rateStar(pts), rank, n, downs: u.downs, avg, part, win, dk, op, top: T.slice(0, 3) };
}
/* 一場結束：算出評分，同時更新這張地圖的最佳評分（由呼叫的一方存檔） */
function rateEnd(win) {
  if (sbFree()) return null; const R = matchRate(win), B = edRate(), key = bestKey(R.op, GS.id, GS.side), prev = B[key] || 0;
  B[key] = Math.max(prev, R.pts); R.best = B[key]; R.rec = prev > 0 && R.pts > prev; return R;
}
const starsHTML = n => '<span class="st" role="img" aria-label="' + L(n + ' 星', n + (n > 1 ? ' stars' : ' star')) + '">' + '<i class="on"></i>'.repeat(n) + '<i></i>'.repeat(5 - n) + '</span>';
const ordEn = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/* 評分卡：星和總分、各項得分、下一粒星還差多少、這張地圖的最佳評分；下面是本隊頭三名，玩家不在其中就另加一行 */
function rateHTML(R) {
  const head = '<small>' + L('戰鬥評分', 'BATTLE RATING') + '</small>'; if (!R) return '<div class="rt">' + head + '<p class="nx">' + L('這一場用了沙盒規則，不評分。', 'Sandbox rules were on, so this match is not rated.') + '</p></div>';
  const row = (k, v, p, max) => '<tr><th>' + k + '</th><td>' + v + '</td><td class="n">' + p + (max ? '<small>/' + max + '</small>' : '') + '</td></tr>', D = CFG.DIFF[R.dk], need = R.star < 5 ? RATE.star[R.star - 1] - R.pts : 0, avg = Math.round(R.avg * 10) / 10;
  const val = u => R.op ? u.score.toLocaleString('en-US') : u.ko, line = (u, i) => '<tr' + (u === PL ? ' class="me"' : '') + '><td class="n">' + i + '</td><td>' + esc(uname(u)) + '</td><td class="r">' + esc(roleShort(u)) + '</td><td class="n">' + val(u) + '</td></tr>';
  return '<div class="rt">' + head + '<p class="tot">' + starsHTML(R.star) + '<b>' + R.pts + '<small>/100</small></b></p><table>' +
    row(L('名次', 'Standing'), L('第 ' + R.rank + ' 名／' + R.n + ' 人', ordEn(R.rank) + ' of ' + R.n), R.part[0], RATE.rank) +
    row(L('生存', 'Survival'), L('倒地 ' + R.downs + ' 次　隊友平均 ' + avg + ' 次', 'Down ' + R.downs + (R.downs === 1 ? ' time' : ' times') + ' · team average ' + avg), R.part[1], RATE.live) +
    row(L('勝負', 'Result'), R.win ? L('勝', 'Won') : L('負', 'Lost'), R.part[2], RATE.win) + row(L('難度', 'Difficulty'), L(D.zh, D.en), '×' + RATE.diff[R.dk]) + '</table>' +
    '<p class="nx">' + (need ? L('再多 ' + need + ' 分就有' + '兩三四五'[R.star - 1] + '星', need + (need > 1 ? ' more points' : ' more point') + ' for ' + ['two', 'three', 'four', 'five'][R.star - 1] + ' stars') : L('五星：最高評價', 'Five stars: the top rating')) + '</p>' +
    '<p class="bs">' + L('最佳評分', 'Best rating') + starsHTML(rateStar(R.best)) + '<b>' + R.best + '</b>' + (R.rec ? '<em>' + L('新紀錄', 'New best') + '</em>' : '') + '</p></div>' +
    '<table class="rk"><caption>' + L('本隊排名（按' + (R.op ? '分數' : '擊倒') + '）', 'Team standings (by ' + (R.op ? 'score' : 'knock-downs') + ')') + '</caption>' + R.top.map((u, i) => line(u, i + 1)).join('') + (R.rank > 3 ? line(PL, R.rank) : '') + '</table>';
}
const rateHow = () => { const d = RATE.diff, pc = v => Math.round(Math.abs(1 - v) * 100) + '%', t = RATE.star;
  return '<h3>' + L('戰鬥評分', 'Battle rating') + '</h3>' + ul(L([
    '每一場打完，結算頁會給你這一場的表現評分：滿分 100，再折成一至五星。',
    '名次佔 ' + RATE.rank + ' 分：和自己一方的隊友比，行動比分數，沙盒比擊倒數。排第一就拿滿，排最後就沒有。',
    '生存佔 ' + RATE.live + ' 分：倒地次數不多於隊友平均的一半就拿滿，到了平均的一倍半就沒有。勝出另加 ' + RATE.win + ' 分。',
    '難度會調整總分：簡單減 ' + pc(d.easy) + '，困難加 ' + pc(d.hard) + '，最高 100 分。' + t.join('、') + ' 分分別是兩星、三星、四星、五星的門檻。',
    '每張地圖的每種模式、每個陣營各記一個最佳評分，選戰場的時候會顯示出來。開了沙盒特別規則（例如彈藥用不完、不會倒下、停火，或者改了據點時限）的一場不評分。'], [
    'Every match ends with a rating for your performance: up to 100 points, shown as one to five stars.',
    'Standing is worth ' + RATE.rank + ' points. You are ranked against your own teammates, by score in an operation and by knock-downs in a sandbox match. First place earns all ' + RATE.rank + ', last place none.',
    'Survival is worth ' + RATE.live + ' points. You earn all of them if you go down no more than half as often as the average teammate, and none at one and a half times the average. A win adds another ' + RATE.win + '.',
    'Difficulty scales the total: ' + pc(d.easy) + ' off on Easy and ' + pc(d.hard) + ' more on Hard, up to 100. Two, three, four and five stars start at ' + t.slice(0, 3).join(', ') + ' and ' + t[3] + ' points.',
    'Your best rating is kept for each map, mode and side, and it is shown when you pick a battlefield. A sandbox match with special rules on (such as endless ammo, no knock-downs, a ceasefire or a changed time per point) is not rated.'])); };
/* 結算頁的按鈕：再戰、下一個戰場（回到香港地圖，選中下一張）、換邊、返回主頁 */
function resBtns(again) {
  const N = MAP_LIST[MAP_LIST.findIndex(M => M.id === GS.id) + 1];
  return '<div class="row act"><button class="btn go" data-a="restart">' + again + '</button>' + (N ? '<button class="btn" data-a="next" data-v="' + N.id + '">' + L('下一個戰場', 'Next battlefield') + ' <small>' + L(N.zh, N.en) + '</small></button>' : '') + '<button class="btn" data-a="swap">' + L('換邊再戰', 'Switch sides') + '</button><button class="btn" data-a="quit">' + L('返回主頁', 'Main menu') + '</button></div>';
}

/* ---------- 結算：每張地圖、每個陣營只記一項最佳成績（對戰記擊倒數，行動記分數），另記一項最佳評分 ---------- */
function onMatchEnd(winSide) {
  if (DLC.on) return xEnd(winSide);
  const win = winSide === GS.side, s = GS.stats, op = GS.op, key = bestKey(!!op, GS.id, GS.side), prev = SAVE.best[key] || 0, val = op ? op.score : s.ko;
  const free = sbFree(), rate = rateEnd(win); if (!free) SAVE.best[key] = Math.max(prev, val); storeSave();            // 開了沙盒規則的一場不計入最佳成績，也不評分
  const T = GS.tour, res = UI.res = { win, record: !free && val > prev && prev > 0, best: SAVE.best[key] || 0, free, rate, s: Object.assign({}, s), pts: T ? sideName('pol', GS.id) + ' ' + T.pts.pol + ' : ' + T.pts.prot + ' ' + sideName('prot', GS.id) : '', op: op ? { end: op.end, score: op.score, taken: op.end === 'D' ? OPDEF.S.length : op.si, wave: op.wave, t: op.t, per: op.K.per } : null };
  toast(win ? L('勝利', 'VICTORY') : L('落敗', 'DEFEAT'), op ? L('結局 ' + op.end + '　' + OPDEF.end[op.end].zh, 'Ending ' + op.end + ' — ' + OPDEF.end[op.end].en) : sideName(winSide, GS.id) + L(' 勝出', ' win')); sfx(win ? 'win' : 'lose', PL.x, PL.z, 1, true);
  setTimeout(() => { if (GS.over && UI.res === res) { try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} uiShow('result'); } }, 3200);          /* 三秒內已經離開或者重開了，就不要再彈出這一場的結算 */
}

/* ---------- 全螢幕 ----------
   按「全螢幕」按鈕或 Alt + Enter 切換。瀏覽器規定全螢幕一定要由玩家的操作觸發，所以這個選擇只在這次開啟期間有效，不會在載入時自動進入。
   Chrome／Edge 在全螢幕時可以把 Esc 鍵留給遊戲：按一下＝暫停，長按才退出全螢幕。
   其他瀏覽器按 Esc 會連全螢幕一併退出：遊戲記住玩家仍然想用全螢幕（UI.fsWant），按「繼續」時再次進入。 */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const fsOK = () => { const el = document.documentElement; return !!(el.requestFullscreen || el.webkitRequestFullscreen) && document.fullscreenEnabled !== false && document.webkitFullscreenEnabled !== false; };
const fsKeyLock = () => !!(navigator.keyboard && navigator.keyboard.lock);
const fsSettling = () => UI.fsBusy || performance.now() - UI.fsEnterT < 700;          // 正在進入全螢幕，或剛剛進入
function fsLabel() { return UI.fsErr ? L('全螢幕（這裡不能使用）', 'Fullscreen (not available here)') : L('全螢幕', 'Fullscreen') + (UI.fsWant ? ' ✓' : ''); }
function fsBtn(sm) { return '<button class="btn' + (sm ? ' sm' : '') + (UI.fsWant && !UI.fsErr ? ' on' : '') + '" data-a="fs">' + fsLabel() + '</button>'; }
function fsPaint() { document.querySelectorAll('[data-a="fs"]').forEach(b => { b.classList.toggle('on', UI.fsWant && !UI.fsErr); b.textContent = fsLabel(); }); }
/* 進入全螢幕的請求有了結果。有些瀏覽器進入全螢幕時可能會自動解除滑鼠鎖定：對戰中的話，稍後補鎖一次（Firefox 在全螢幕下補鎖不需要玩家操作） */
function fsDone(entered) { clearTimeout(UI.fsTimer); UI.fsBusy = false; if (entered) { UI.fsEnterT = performance.now(); fsRelockSoon(); } }
function fsRelockSoon() { clearTimeout(UI.fsRelockTimer); UI.fsRelockTimer = setTimeout(fsRelock, 250); }
function fsRelock() { if (GS.on && !GS.over && !UI.paused && !UI.screen && !IN.locked && !IN.free && fsEl()) { UI.fsLockT = performance.now(); lockPointer(); } }
function fsFail() { UI.fsErr = true; UI.fsWant = false; fsPaint(); fsDone(false); }
function fsEnter() { const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen; if (!rq || !fsOK()) return fsFail(); if (UI.fsBusy) return;
  UI.fsBusy = true; clearTimeout(UI.fsTimer); UI.fsTimer = setTimeout(() => { if (UI.fsBusy) { if (fsEl()) fsDone(true); else fsFail(); } }, 2500);       // 瀏覽器一直沒有回應：當作失敗，不要一直等
  try { const p = rq.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(fsFail); } catch (e) { fsFail(); } }
function fsExit() { const ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex && fsEl()) { try { const p = ex.call(document); if (p && p.catch) p.catch(() => {}); } catch (e) {} } }
function fsSet(on) { UI.fsErr = false; UI.fsWant = !!on; if (on) { if (!fsEl()) fsEnter(); } else fsExit(); fsPaint(); }
/* 會鎖定滑鼠的動作（出發、繼續、重新開始），而玩家想用全螢幕但現在不在全螢幕：
   兩個請求都要在同一次點擊裡發出——Chrome、Safari 的滑鼠鎖定一定要有玩家的操作，等全螢幕完成才要求就太遲。
   所以先做動作（當中會鎖定滑鼠；這個請求不會用掉點擊的「操作憑證」），再要求全螢幕。 */
function fsThen(fn) { const need = UI.fsWant && !UI.fsErr && !fsEl(); fn(); if (need) fsEnter(); }
function initFs() {
  if (!fsOK()) UI.fsErr = true;
  const onChange = () => { const on = !!fsEl();
    if (on) { if (!UI.fsWant) fsExit();                                                       // 進入途中玩家又按了一次：照最後的意思，退出
      else if (fsKeyLock()) { try { navigator.keyboard.lock(['Escape']).then(() => { UI.fsKeys = !!fsEl(); }, () => { UI.fsKeys = false; }); } catch (e) {} } }
    else { /* 鎖住了 Esc 的瀏覽器：離開全螢幕一定是玩家長按 Esc 或自己切走，當作關掉。
              鎖不住的瀏覽器：對戰途中按 Esc 暫停，全螢幕也一併被瀏覽器退出，這種情況保留選擇，按「繼續」時再進入；在選單裡退出則當作關掉 */
      const kicked = GS.on && !GS.over && (!UI.paused || performance.now() - UI.pauseT < 1500);
      if (UI.fsKeys || !kicked) UI.fsWant = false;
      UI.fsKeys = false; try { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (e) {} }
    resizeGfx(); fsPaint(); fsDone(on && UI.fsWant); };
  document.addEventListener('fullscreenchange', onChange); document.addEventListener('webkitfullscreenchange', onChange);
  document.addEventListener('fullscreenerror', fsFail); document.addEventListener('webkitfullscreenerror', fsFail);
}
/* ---------- 選單 ---------- */
/* 通往另一個入口的按鈕。20XX 的檔案第一次按才下載 */
const edBtn = () => DLC.on ? '<button class="btn dlc" data-a="ed" data-v="b">' + L('返回 2019 原版', 'BACK TO 2019') + '</button>' : '<button class="btn dlc" data-a="ed" data-v="x"' + (DLC.busy ? ' disabled' : '') + '>' + (DLC.busy ? L('載入中…', 'LOADING…') : L('DLC：美軍來了我帶路', 'DLC: SIR THIS WAY')) + '</button>';
/* 只有觸控屏的裝置（手機、沒有接滑鼠的平板）：玩不到，主頁提一提 */
const noKeys = () => matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
/* 主頁：兩個入口用同一個版面 */
function mainHTML() {
  const x = DLC.on; return '<h1><small>' + (x ? '黎明來到　20XX' : '光復香港　時代革命') + '</small>' + (x ? '美軍來了我帶路<em>Sir This Way</em>' : '黎明來到<em>Break Now the Dawn</em>') + '</h1><p class="sub">' + (x ? xl(XD.notice) : 'in memory of Hong Kong, 2019') + '</p>' +
    '<div class="row mn"><button class="btn go" data-a="go" data-v="op">' + L('開始對戰', 'PLAY') + '</button>' + edBtn() + '<button class="btn" data-a="train">' + L('訓練場', 'Training ground') + '</button><button class="btn" data-a="go" data-v="how">' + L('玩法與按鍵', 'How to play') + '</button><button class="btn" data-a="go" data-v="codex">' + L('圖鑑', 'Codex') + '</button><button class="btn" data-a="go" data-v="settings">' + L('設定', 'Settings') + '</button>' + fsBtn() + '<button class="btn" data-a="lang">' + (LANG === 'en' ? '中文' : 'English') + '</button></div>' +
    (DLC.err ? '<p class="merr">' + L('DLC 下載失敗。請檢查網絡，再按一次。', 'Could not download the DLC. Check your connection and press the button again.') + '</p>' : '') + (noKeys() ? '<p class="merr">' + L('這個遊戲要用鍵盤和滑鼠操作，請用電腦開啟。', 'This game needs a keyboard and a mouse. Please open it on a computer.') : '<p class="sub" style="margin-top:14px">' + L('第一次玩？先到訓練場，試試各個兵種、武器和車輛。', 'First time here? Try every class, weapon and vehicle on the training ground.')) + '</p>' +
    '<p class="foot">v1.0.2　|　' + L('街道與建築輪廓：', 'Streets and building outlines: ') + '© OpenStreetMap contributors (ODbL) · OpenFreeMap · © OpenMapTiles　|　three.js r160 (MIT)' + (x ? '' : '　|　' + L('旗上的毛筆字：', 'Brush lettering on the flag: ') + 'Yuji Syuku (SIL OFL 1.1)') + '<br>' + L('黑洋紫荊旗：', 'Black bauhinia flag: ') + 'Jacky CTensd, Mrmw (CC BY-SA 4.0)　|　' + L('人物全屬虛構。', 'All characters are fictional.') + '</p>';
}
function roleCard(r, on) { const R = ROLE[r], I = INFO[r]; return '<button class="card rc' + (on ? ' on' : '') + '" data-a="role" data-v="' + r + '"><h3><i style="background:#' + R.col.toString(16).padStart(6, '0') + '"></i>' + L(R.zh, R.en) + jobTag(R) + '</h3><p>' + esc(I.fl[LANG === 'en' ? 1 : 0]) + '</p><div class="kit">' + [R.prim, R.sec, R.tool].filter(Boolean).map(w => nm(WNAME, w)).join(L(' ＋ ', ' + ')) + '<br>' + (R.gear.length ? R.gear.map(k => nm(GNAME, k)).join(' · ') : R.x ? nm(GNAME, 'medkit') : L('沒有裝備，生命 ', 'No gear, health ') + R.hp) + '</div></button>'; }
function uiShow(scr) {
  if (UI.screen !== scr) cancelMapNeed();
  UI.screen = scr; const menu = $('menu'), hud = $('hud'); menu.classList.toggle('hide', !scr); menu.classList.toggle('clear', scr === 'pause' || scr === 'result'); menu.classList.toggle('cdx', scr === 'codex'); menu.dataset.tab = scr === 'codex' ? CDX.tab : ''; hud.classList.toggle('hide', !!scr || !GS.on);
  if (scr === 'op' || scr === 'sandbox') return hkShow(scr); hkOff();
  if (!scr) return; const el = $('scr'), en = LANG === 'en'; let h = '';
  const back = '<div class="row" style="margin-top:16px"><button class="btn" data-a="go" data-v="' + (UI.paused ? 'pause' : 'main') + '">← ' + L('返回', 'Back') + '</button></div>';
  if (DLC.on && xPage[scr]) h = xPage[scr](back);
  else if (scr === 'main') h = mainHTML();
  else if (scr === 'how') h = '<h2>' + L('玩法與按鍵', 'HOW TO PLAY') + '</h2><div class="doc">' + howHTML() + '</div>' + back;
  else if (scr === 'codex') h = codexHTML();
  else if (scr === 'settings') { const o = SAVE.opt, tg = (k, zh, e2) => '<button class="btn sm' + (o[k] ? ' on' : '') + '" data-a="opt" data-k="' + k + '" data-v="t">' + L(zh, e2) + (o[k] ? ' ✓' : '') + '</button>', sl = (k, a, b, st, zh, e2) => '<div class="opt"><label>' + L(zh, e2) + '</label><input type="range" min="' + a + '" max="' + b + '" step="' + st + '" value="' + o[k] + '" data-k="' + k + '"><span>' + o[k] + '</span></div>';
    const gq = [['auto', '自動', 'Auto'], ['low', '低', 'Low'], ['mid', '中', 'Medium'], ['high', '高', 'High'], ['max', '極致', 'Ultra']];
    h = '<h2>' + L('設定', 'SETTINGS') + '</h2><div class="doc">' + sl('sens', 0.2, 3, 0.1, '滑鼠靈敏度', 'Mouse sensitivity') + sl('fov', 60, 100, 1, '視野（FOV）', 'Field of view') + sl('vol', 0, 1, 0.05, '音量', 'Volume') +
      '<div class="opt"><label>' + L('畫質', 'Graphics') + '</label>' + gq.map(q => '<button class="btn sm' + (o.gfx === q[0] ? ' on' : '') + '" data-a="opt" data-k="gfx" data-v="' + q[0] + '">' + L(q[1], q[2]) + '</button>').join('') + '<span class="hint">' + L('自動：畫面不流暢時自動降低畫質，流暢後再調高。選「高」或「極致」之後要重新載入頁面，才會啟用抗鋸齒。極致：陰影更細緻、邊緣柔和，火光和燈有光暈，解像度、貼圖過濾和遠處人物的細節都用到最高，適合獨立顯示卡；自動畫質不會用到這一級。', 'Auto lowers the quality when the frame rate drops and raises it again once it is smooth. After choosing High or Ultra, reload the page to turn on anti-aliasing. Ultra gives finer, softer shadows, a glow around fire and lights, and the highest resolution, texture filtering and distant-character detail; it is meant for a dedicated graphics card, and Auto never goes that high.') + '</span></div>' +
      '<div class="opt"><label>' + L('顯示', 'Display') + '</label>' + fsBtn(true) + '<span class="hint">' + L('快捷鍵：Alt + Enter。', 'Shortcut: Alt + Enter. ') + (fsKeyLock() ? L('全螢幕時按 Esc 是暫停；長按 Esc 才退出全螢幕。', 'In fullscreen, Esc pauses; press and hold Esc to leave fullscreen.') : L('這個瀏覽器按 Esc 會同時退出全螢幕；按「繼續」會再次進入。', 'In this browser Esc also leaves fullscreen; pressing Resume enters it again.')) + '</span></div>' +
      '<div class="opt"><label>' + L('效果', 'Effects') + '</label>' + tg('blood', '濺血', 'Blood') + tg('arc', '投擲軌跡線', 'Throw trajectory') + (DLC.on ? '' : tg('sway', '催淚煙暈眩', 'Tear-gas dizziness')) + '</div>' +
      '<div class="opt"><label>' + L('其他', 'Other') + '</label>' + tg('fps', '顯示幀數', 'Show FPS') + tg('invertY', '反轉 Y 軸', 'Invert Y') + '<button class="btn sm" data-a="lang">' + (en ? '中文' : 'English') + '</button></div>' +
      (DLC.on ? '' : '<div class="opt"><label>' + L('紀錄', 'Records') + '</label><button class="btn sm" data-a="wipe">' + L('清除所有紀錄', 'Erase all records') + '</button></div>') + '</div>' + back; }
  else if (scr === 'pause') h = '<h1 style="font-size:40px">' + L('暫停', 'PAUSED') + '</h1><p class="sub">' + (GS.op ? L(OPDEF.zh, cap1(OPDEF.enS)) : L(GS.map.zh, GS.map.en)) + (isTrain() ? '' : ' · ' + sideName(GS.side, GS.id) + ' · ' + L(DIFF.zh, DIFF.en)) + (GS.op ? ' · ' + ROMAN[GS.op.si] + ' ' + L(OPDEF.S[GS.op.si].zh, OPDEF.S[GS.op.si].en) : '') + '</p><div class="row"><button class="btn go" data-a="resume">' + L('繼續', 'RESUME') + '</button><button class="btn" data-a="go" data-v="how">' + L('玩法與按鍵', 'How to play') + '</button><button class="btn" data-a="go" data-v="codex">' + L('圖鑑', 'Codex') + '</button><button class="btn" data-a="go" data-v="settings">' + L('設定', 'Settings') + '</button>' + fsBtn() + (DLC.on ? xCalmBtn() : '') + '<button class="btn" data-a="restart">' + L('重新開始', 'Restart') + '</button><button class="btn" data-a="quit">' + (isTrain() ? L('離開訓練場', 'Leave training') : L('離開戰場', 'Leave')) + '</button></div>';
  else if (scr === 'result' && UI.res.op) h = opResultHTML(UI.res);
  else if (scr === 'result') { const r = UI.res, s = r.s, row = (a, b) => '<tr><td>' + a + '</td><td class="n">' + b + '</td></tr>';
    h = '<div class="res"><div class="rl"><h1 style="color:' + (r.win ? 'var(--prot)' : 'var(--dim)') + '">' + (r.win ? L('勝利', 'VICTORY') : L('落敗', 'DEFEAT')) + '</h1><p class="big">' + L(GS.map.zh, GS.map.en) + ' · ' + sideName(GS.side, GS.id) + ' · ' + L(DIFF.zh, DIFF.en) + '　' + L('據點：', 'Points: ') + r.pts + L('　擊倒：', ' · Knock-downs: ') + GS.ko.pol + ' : ' + GS.ko.prot + '</p>' + resBtns(L('再戰一場', 'PLAY AGAIN')) + '</div>' +
      '<div class="rr">' + rateHTML(r.rate) + '<table class="rs">' + row(L('擊倒', 'Knock-downs'), s.ko + (r.record ? ' <small>' + L('（新紀錄）', '(new best)') + '</small>' : '')) + row(L('本圖最佳', 'Best on this map'), r.best + (r.free ? ' <small>' + L('（這一場用了沙盒規則，不計入紀錄）', '(sandbox rules were on, so this match does not count)') + '</small>' : '')) + row(L('爆頭', 'Headshots'), s.hs) + row(L('倒地', 'Times down'), s.downs) + row(L('最長連續擊倒', 'Best streak'), s.best) + row(L('造成傷害', 'Damage dealt'), Math.round(s.dmg)) + row(L('建造／拆除', 'Built / dismantled'), s.built + ' / ' + s.cleared) + row(L('擊毀車輛', 'Vehicles wrecked'), s.veh) + '</table></div></div>'; }
  el.innerHTML = h; $('menu').scrollTop = 0;
}
const ul = a => '<ul class="tips">' + a.map(x => '<li>' + x + '</li>').join('') + '</ul>';
function keysHTML() {
  const k = (a, b) => '<tr><td>' + a.split(' ').map(x => '<kbd>' + x + '</kbd>').join(' ') + '</td><td>' + b + '</td></tr>';
  return '<table class="keys">' + k('W A S D', L('移動', 'Move')) + k(L('滑鼠', 'Mouse'), L('轉動視角。鎖定不了滑鼠時，可按住滑鼠鍵拖動，或用方向鍵', 'Look. If the pointer will not lock, drag with a button held, or use the arrow keys')) + k('Shift', L('奔跑（消耗體力）', 'Sprint (uses stamina)')) + k('Space', L('跳；蹲着的時候，按一下就站起來', 'Jump — or stand up from a crouch')) +
    k('C', L('蹲下（再按一次站起來）：走得慢，目標小一點，槍打得準一點，矮牆擋得住你', 'Crouch (press again to stand): slower, a smaller target, a steadier aim — and a low wall hides you')) +
    k('1 2 3 ' + L('滾輪', 'Wheel'), L('切換武器和工具', 'Switch weapon or tool')) +
    k(L('左鍵', 'LMB'), L('攻擊。弓、汽油彈、磚頭、西瓜：按住蓄力，放手射出或擲出；胡椒噴霧、胡椒球：按住連續噴、連續發射。近戰和用手擲東西都消耗體力', 'Attack. Bow, Molotov cocktails, bricks, watermelons: hold to charge, release to shoot or throw. Pepper spray and pepper balls: hold to keep spraying or firing. Swinging and throwing both cost stamina')) +
    k(L('右鍵', 'RMB'), L('瞄準；拿着盾牌或雨傘的話，就是舉起來擋', 'Aim — or raise your shield or umbrella')) +
    k('R', L('裝填橡膠彈、胡椒球', 'Reload rubber rounds or pepper balls')) + k('G', L('按住瞄準，放手擲出：前線磚家（步兵）擲磚，火魔法師擲汽油彈，土木工程師（工兵）擲美工刀，西瓜佬擲西瓜', 'Hold to aim, release to throw. Infantry throw bricks, the Fire Mage Molotov cocktails, the Engineer utility knives and the Melon Man watermelons')) +
    k('F', L('使用：上下車（不分陣營）、操作投石機、游繩、觸發彩蛋', 'Use: vehicles (either side\'s), the catapult, the rope, easter eggs')) +
    k('X', L('按住：拆除建造物（拆己方的要先拿錘子）', 'Hold: dismantle a structure (your own side\'s needs the hammer)')) +
    k('T', L('使用急救包（再按一次中止）', 'Use your medkit (press again to stop)')) +
    k('B', L('抗爭者工兵：用雪糕筒（交通錐）蓋住 ' + CFG.CONE_RANGE + ' 米內的催淚彈', 'Protester engineer: cover a tear-gas canister within ' + CFG.CONE_RANGE + ' m with a traffic cone')) +
    k('V', L('切換第一人稱／第三人稱。在車上依次是第三人稱、武器（水炮車才有）、第一人稱；在投石機上切換機後鏡頭', 'First / third person. In a vehicle: third person, then the weapon (water cannon only), then first person; on the catapult, the view from behind')) + k('K', L('按住：重新部署（可換兵種和出生點）', 'Hold: redeploy (change class or spawn point)')) +
    k('Tab', L('計分板', 'Scoreboard')) + k('M', L('大地圖', 'Full map')) + k('Esc', L('暫停', 'Pause')) + k('Alt Enter', L('全螢幕', 'Fullscreen')) + '</table>';
}
function howHTML() {
  const TH = OP_ORDER.flatMap(id => CFG.TOUR.hold[id]), TV = OP_ORDER.map(id => CFG.TOUR.t[id]), TT = [Math.min.apply(null, TV), Math.max.apply(null, TV)], DUR = OP_ORDER.map(id => OPS[id].size[32].dur / 60), dur = Math.min.apply(null, DUR) === Math.max.apply(null, DUR) ? DUR[0] : Math.min.apply(null, DUR) + L(' 至 ', ' to ') + Math.max.apply(null, DUR);
  const att = sd => OP_ORDER.filter(id => OPS[id].att === sd && !OPS[id].gang), NS = OP_ORDER.map(id => OPS[id].S.length), nS = [Math.min.apply(null, NS), Math.max.apply(null, NS)], EN = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' '), en = n => EN[n] || (n < 30 ? 'twenty-' + EN[n - 20] : '' + n);
  return '<h3>' + L('行動模式', 'Operation mode') + '</h3>' + ul(L([
      '主頁的「開始對戰」就是行動模式。先看到的是一張香港地圖：點一個地方，鏡頭拉近，看清楚那裡的街道、路線和據點，選好陣營和兵種就可以出發。',
      cnNum(OP_ORDER.length) + '張地圖各有一個行動，每個分三個戰場、' + cnNum(nS[0]) + '至' + cnNum(nS[1]) + '個防區。進攻方逐區進攻，防守方逐區防守。' + cnNum(att('prot').length) + '個行動由抗爭者進攻，' + cnNum(att('pol').length) + '個由警方進攻；北角由白衣人進攻。',
      '進攻方每倒下一人，兵力減一。兵力耗盡，或防區限時（' + dur + ' 分鐘，每個行動不同）到了，這一波進攻就失敗。進攻方共有 ' + OPDEF.waves + ' 波。',
      '有兩個據點的防區，進攻方要同時佔領兩個；防守方可以奪回失守的據點。',
      '每攻下一個防區，進攻方得到增援，戰線移到下一區。畫面不會切換，也不會傳送：雙方自己走過去，或者開車；你走到新據點附近，據點才倒數 ' + CFG.OPEN.cd + ' 秒開放；開放之前，進攻方倒下不扣兵力。一波進攻失敗，雙方才重新部署。',
      '攻下全部防區，進攻方勝；擊退三波進攻，防守方勝。結局按戰況分為四種。'], [
      'PLAY on the main menu is Operation mode. It opens on a map of Hong Kong: pick a place and the view moves in on its streets, the route and the objectives. Choose a side and a class, and you are off.',
      'Each of the ' + en(OP_ORDER.length) + ' maps has its own operation, with three battlefields and ' + en(nS[0]) + ' to ' + en(nS[1]) + ' sectors. The attackers advance sector by sector; the defenders hold. The protesters attack in ' + en(att('prot').length) + ' of them, the police in ' + en(att('pol').length) + ', and the white shirts in North Point.',
      'Every attacker knocked down costs one ticket. When the tickets or the sector clock (' + dur + ' minutes, depending on the operation) run out, that attack has failed. The attackers have ' + OPDEF.waves + ' attacks.',
      'In a sector with two objectives the attackers must hold both at once; the defenders can retake a lost one.',
      'Each sector taken brings the attackers reinforcements and moves the line to the next sector. There is no cut and nobody is teleported: both sides walk there, or drive, and the objectives open ' + CFG.OPEN.cd + ' s after you get near them; until they do, attackers knocked down cost no tickets. Only a failed attack redeploys both sides.',
      'The attackers win by taking every sector; the defenders win by repelling three attacks. There are four endings.'])) +
    '<h3>' + L('沙盒模式', 'Sandbox') + '</h3>' + ul(L([
      '在香港地圖的左上角改選「沙盒模式」：街道一樣，規則由你定。陣營、天色、雙方人數都可以改。開了「停火」，雙方都不動手：可以逛街、找彩蛋、拍照。',
      '目標選「行動路線」：據點沿那張地圖的行動路線一個接一個開放，不分戰場，也沒有兵力和波次。攻方在據點內累計停留夠久（' + Math.min.apply(null, TH) + ' 至 ' + Math.max.apply(null, TH) + ' 秒，每個據點不同）就拿下，否則算守方守住。全部打完，拿得多的一方勝；打和的話，就看最後一個據點在誰手上。',
      '每個據點開放一分多鐘（' + TT[0] + ' 至 ' + TT[1] + ' 秒，據點多的地圖短一點），可以調短、調長（要停留的秒數按比例加減），或者選「不限時」：攻方拿下一個，才開下一個。',
      '換據點時畫面不會切換，也不會傳送：自己走過去，或者開車。新據點要等你走到附近，才倒數 ' + CFG.OPEN.cd + ' 秒開放（你一直不去，等一陣也會開放）；倒下的人在新據點那邊出現，按住 K 也可以重新部署過去。留在後面沒有人用的車，會改停到新基地附近。',
      '雙方都有人在佔領點內時，進度按進攻方所佔的人數比例增加。時間結束時點內仍有進攻方，會加時，最多 ' + CFG.OVERTIME + ' 秒；要停留的秒數比開放時間還長的據點，就是要打到加時才拿得下。',
      '目標選「自由混戰」：沒有據點，不計時，不計勝負。',
      '開了「彈藥體力用不完」「不會倒下」「自由建造」「停火」，或者改了據點時限的一場，不計入最佳成績。'], [
      'Switch to Sandbox at the top left of the map of Hong Kong: the same streets, with your rules. Your side, the sky and the size of each side are all up to you. With Ceasefire on, nobody attacks: go for a walk, look for easter eggs, take photographs.',
      'With the objective set to "Operation route", points open one after another along that map\'s operation route — no battlefields, no tickets, no waves. The attackers take a point by spending long enough on it in total (' + Math.min.apply(null, TH) + ' to ' + Math.max.apply(null, TH) + ' s, depending on the point); otherwise the defenders keep it. After the last one, whoever has more wins; if it is level, it comes down to who holds the last point.',
      'Each point stays open for a little over a minute (' + TT[0] + ' to ' + TT[1] + ' s; shorter on maps with more points). You can shorten or lengthen that (the time needed on the point scales with it), or choose "No limit": the next point opens only when the attackers take this one.',
      'When the point changes there is no cut and nobody is teleported: walk there, or drive. The new point opens ' + CFG.OPEN.cd + ' s after you get near it (stay away long enough and it opens anyway); anyone knocked down comes back near the new point, and holding K redeploys you there too. Vehicles left unused far behind are re-parked near the new base.',
      'While both sides are on a point, progress builds at the attackers\' share of the people there. If attackers are still on it when time runs out, play goes on for up to ' + CFG.OVERTIME + ' s; a point that asks for more seconds than it stays open can only be taken in that extra time.',
      'With the objective set to "Free-for-all" there is no point, no clock and no winner.',
      'A match played with Endless ammo and stamina, Cannot be knocked down, Build without limits or Ceasefire on, or with the time per point changed, does not count towards your best.'])) +
    rateHow() + '<h3>' + L('按鍵', 'Controls') + '</h3>' + keysHTML() +
    '<h3>' + L('基本規則', 'The basics') + '</h3>' + ul(L([
      '盾牌擋不住的攻擊，要看打中哪裡。軀幹：先扣防彈衣，再扣生命。',
      '頭：傷害多一半，先扣頭盔，再扣生命。手腳：傷害只有一半，但甚麼都擋不到，直接扣生命。',
      '沒有舉起的盾牌擋不到頭。對方正面舉盾時，要繞到側面。',
      '只有防毒面具擋得住催淚煙。面具耗盡之後走入煙區，除了受傷，還會天旋地轉，走出煙區才會恢復。火就沒有東西擋得住。',
      '胡椒噴霧直接扣生命，頭盔、防彈衣和防毒面具都沒有用。面向着它舉起盾牌或雨傘，就完全擋得住。',
      '胡椒球要直接打中人才有用：每粒不重，但頭盔和防彈衣擋不了，中了還會走得慢、瞄不準。正面拿着盾牌或雨傘就擋得住。',
      '火與催淚煙相遇會一同消散：看到煙就擲火，看到火就放煙。',
      '水也可以滅火：水炮車的水柱沖到的火（汽油彈、燃燒的雜物）很快就熄。',
      '站在天橋或平台上，地面的火和煙傷不到你。',
      '拋物線武器會顯示飛行的軌跡（一串小點）和地上的落點圈；軌跡線可以在設定頁關掉。',
      '左下角的小地圖跟着你轉：你面向的一方永遠在上面，圓圈裡的 N 是北面。按 M 開大地圖。',
      '地圖上，沒有人開的車有車的圖示（對方基地那些要走近才看得見），己方的投石機有錘和扳手的圖示。'], [
      'Damage that the shield does not stop depends on where the hit lands. A hit to the torso wears down the vest first, then your health.',
      'A hit to the head does 50% more damage and wears down the helmet first, then your health. A hit to an arm or a leg does only half damage, but nothing protects the limbs, so it comes straight off your health.',
      'A shield that is not raised does not cover the head. If it is raised towards you, go round the side.',
      'Only a gas mask stops tear gas. If you walk into the gas after your mask has worn out, you take damage and your vision spins until you get out. Nothing stops fire.',
      'Pepper spray damages health directly, whatever helmet, vest or mask you wear. A raised shield or umbrella facing the spray blocks it completely.',
      'A pepper ball only works on a direct hit. Each one does little damage, but helmets and vests do not stop it, and a hit slows you down and throws off your aim. A shield or umbrella facing the shot blocks it.',
      'Fire and tear gas cancel each other: see gas, throw fire; see fire, use gas.',
      'Water also puts out fire: Molotov flames and burning debris go out quickly when the water cannon\'s jet hits them.',
      'On a footbridge or a podium, fire and tear gas on the ground cannot reach you.',
      'Any weapon that is fired or thrown in an arc shows its flight path as a line of dots, and a landing ring on the ground. The dotted line can be turned off in Settings.',
      'The minimap at the bottom left turns with you: whatever you are facing is always at the top, and the circled N is north. M opens the full map.',
      'On both maps, empty vehicles are marked with a car icon (the other side\'s appear only when you are close), and your side\'s catapult is marked with a hammer and wrench.'])) +
    '<h3>' + L('車輛', 'Vehicles') + '</h3>' + ul(L([
      '沒有人開的車，走近按 F 就可以開走，不分陣營。由誰駕駛，就算哪一方的車：對方會向你開火，也會圍上來砸車。',
      '車速越高，撞擊力越大。夠快的話，哪一方的路障都撞得爛，不過車身也會受損；鐵馬一撞就爛，水馬最硬。',
      '街上的欄杆、木箱、巴士站、細樹和街燈，開得夠快就撞得爛。裝甲車和水炮車更重：慢慢開都撞得過去，還推得開殘骸和停着的車。',
      '斜斜擦到牆，車會順着牆滑過去；正面撞上才會停下來，還要扣血。撞上對方的車，兩部車都會受損，重的一部着數。',
      '隊友不會開車，車留給你。對方的 AI 只開自己陣營的車。'], [
      'Walk up to any unattended vehicle and press F to take it, whichever side it came from. It belongs to whoever is driving it, so the other side will shoot at you and close in to wreck it.',
      'The faster you go, the harder you hit. Go fast enough and any barricade gives way, your own side\'s included, though it costs the vehicle some damage. Mills barriers fold at a touch; water barriers are the toughest.',
      'Railings, crates, bus shelters, small trees and street lamps also give way if you are going fast enough. The armoured vehicle and the water cannon are heavier: they go through even at low speed, and push wrecks and parked vehicles aside.',
      'Brush a wall at a shallow angle and the vehicle slides along it; hit it head-on and you stop dead and take damage. Ram an enemy vehicle and both are damaged, the lighter one more.',
      'Your teammates do not drive: the vehicles are yours. The other side\'s AI only drives vehicles of its own.'])) +
    '<h3>' + L('工兵', 'Engineers') + '</h3>' + ul(L([
      '每隊只有一個工兵（64 人局兩個，128 人局四個），建造主要是玩家的工作。按 3 拿錘子（警察工兵按 2）；按住右鍵選擇建造物（小鍵盤 0 換下一項）；對着地面按住左鍵建造。',
      '對着建造物按住 X 拆除：用錘子要 ' + CFG.HAMMER_T + ' 秒，徒手要 ' + CFG.CLEAR_T + ' 秒。',
      '錘子不能打人。要自衛，按 1 換回扳手或者警棍。',
      '<b>出生點</b>：倒下後可以在那裡重新部署，不必由基地出發。每隊最多兩個；建第三個時，最舊的會被取代。',
      '出生點一擊即毀；敵人在 ' + CFG.RALLY_NEAR + ' 米內時暫時不能使用。倒下後按 A／D 選擇出生點。',
      '出生點要建在己方基地與戰場之間，距離佔領點邊緣 ' + CFG.RALLY_CP.att + ' 至 ' + CFG.RALLY_MAX + ' 米。',
      '沒有玩家的時候，AI 工兵只會在據點附近築一兩件掩體；全隊 ' + CFG.RALLY_AI_WAIT + ' 秒沒有出生點，就去建一個。要成排的工事，就自己選工兵：你的建造名額比 AI 用得着的多得多，AI 建的也不佔你的名額。',
      '<b>投石機</b>：全隊只有一台。再建一台，舊的那台會自動拆除。',
      '戰線每移動一次（行動模式換防區、沙盒換據點），留在後面的工事就不再佔建造名額，離得遠的會自動清走，不用走回去拆。'], [
      'Each side has one engineer (two in a 64-player match, four with 128), and building is mostly the player\'s job. Press 3 for the hammer (2 for the police engineer); hold right click to choose what to build (Numpad 0: next item); hold left click on the ground to build.',
      'Hold X on a structure to dismantle it: ' + CFG.HAMMER_T + ' s with the hammer, ' + CFG.CLEAR_T + ' s by hand.',
      'The hammer cannot hurt anyone. To defend yourself, press 1 for the wrench or the baton.',
      '<b>Rally point</b>: when you go down you can redeploy there instead of at base. Each team can have two. Building a third replaces the oldest.',
      'One hit destroys a rally point, and it cannot be used while an enemy is within ' + CFG.RALLY_NEAR + ' m. When down, A / D chooses where you redeploy.',
      'A rally point must stand between your base and the fight, ' + CFG.RALLY_CP.att + ' to ' + CFG.RALLY_MAX + ' m from the edge of the objective.',
      'Left to itself, an AI engineer only puts up a piece or two of cover near the objective, and sets up a rally point once the team has gone ' + CFG.RALLY_AI_WAIT + ' s without one. For serious building, play the engineer yourself: your limits are far higher than the AI ever needs, and nothing the AI builds counts against them.',
      '<b>Catapult</b>: one per side. Build another and the old one is dismantled for you.',
      'Each time the line moves (a new sector in an operation, a new point in the sandbox), whatever you built behind it stops counting against your limits, and anything far behind is cleared away, so you do not have to walk back to dismantle it.'])) +
    '<h3>' + L('其他規則', 'More rules') + '</h3>' + ul(L([
      '<b>圍攻</b>：警察在十秒內被兩名不同的抗爭者擊中，之後受到的傷害增加一半。',
      '<b>重新部署</b>：倒下後約十秒重新部署，最初 ' + CFG.INVULN + ' 秒不會受傷。',
      '抗爭者的裝備較輕，普遍跑得比警察快；警方之中，只有速龍追得上。',
      '<b>北角之戰</b>：這一場是抗爭者對白衣人，兩邊都可以選；隨行的警察只有四個（64 人局八個）。白衣人沒有頭盔、面具和盾，但生命大約是其他人的兩倍，圍攻的加成對他們無效。白衣人以近身武器為主，人再多就攻不進去，所以這一場最多 64 人。',
      '<b>十一國殤大遊行</b>：沿途的街燈和欄杆掛着國慶的旗和橫額。抗爭者用近戰武器打、用東西擲、放火燒、用煙花和爆竹炸，都可以把它們弄下來。行動模式每拆一件得 ' + NATDAY.pts + ' 分；每拆' + cnNum(NATDAY.per) + '件，兵力 +1（64 人局 +2，128 人局 +4）。',
      '<b>瓜皮</b>：西瓜爆開後，瓜皮會留在地上。不論哪一方，踩中就滑倒，' + CFG.TRIP.t + ' 秒後才站得起來，躺在地上的時候一樣會被打中。火會把西瓜和瓜皮燒掉（汽油彈的火、燃燒的雜物都算）；催淚煙對它們沒有影響。',
      '<b>建造物</b>：每隊最多 ' + CFG.SIDE_CAP + ' 件；每建一件要等 ' + CFG.BUILD_CD + ' 秒。'], [
      '<b>Ganging up</b>: an officer hit by two different protesters within ten seconds takes 50% more damage from then on.',
      '<b>Redeploying</b>: you are back about ten seconds after going down, and cannot be hurt for the first ' + CFG.INVULN + ' s.',
      'Protesters carry lighter kit and are generally faster than police. Only the Raptors can keep up.',
      '<b>The Battle of North Point</b>: protesters against the white shirts, and you can play either. Only four police come with them (eight in a 64-player match). White shirts have no helmet, mask or shield, but about twice the health, and ganging up on them brings no bonus. They fight mostly hand to hand and cannot break through a bigger crowd, so this battle takes at most 64 players.',
      '<b>The October 1 Mourning March</b>: National Day flags and banners hang from the street lamps and railings along the route. Protesters can bring them down with a melee weapon, anything thrown or shot, fire, fireworks or firecrackers. In an operation each one is worth ' + NATDAY.pts + ' points, and every ' + NATDAY.per + ' add one ticket (two in a 64-player match, four with 128).',
      '<b>Watermelon rinds</b>: when a melon bursts, it leaves rinds on the ground. Anyone who steps on one slips over, whichever side they are on, and takes ' + CFG.TRIP.t + ' s to get up. They can still be hit while they are down. Fire burns a melon and its rinds away, whether it is Molotov flames or burning debris. Tear gas does not affect them.',
      '<b>Structures</b>: ' + CFG.SIDE_CAP + ' per side, with a ' + CFG.BUILD_CD + ' s wait after each one.'])) +
    '<h3>' + L('難度', 'Difficulty') + '</h3>' + ul(Object.keys(CFG.DIFF).map(d => '<b>' + L(CFG.DIFF[d].zh, CFG.DIFF[d].en) + L('</b>：', '</b>: ') + L(CFG.DIFF[d].dz, CFG.DIFF[d].de)));
}
/* ---------- 圖鑑 ----------
   分兩隊：抗爭者、警察各一頁，彩蛋另放一頁。左邊是一格格的清單，中間是會轉動的 3D 模型（見 40_player.js 的 codexFrame），右邊是揀着那一件的資料。 */
/* 圖鑑的裝備：key＝對應 CFG.GEAR 的哪一項（耐久取自那裡；沒有的、或者是 0 的，不計耐久）。兩個陣營各有各的頭盔和防毒面具，分開列。 */
const GEARS = [
  { id: 'helmet', key: 'helmet', side: 'prot', tx: [['黃色的工地安全帽。', '打中頭部時，先扣頭盔的耐久，再扣生命。', '耐久用完，頭盔就會掉落。'], ['A yellow construction hard hat.', 'A hit to the head wears down the helmet first, then your health.', 'When its durability runs out, the helmet falls off.']] },
  { id: 'goggles', key: '', side: 'prot', zh: '護目鏡', en: 'Goggles', tx: [['擋塵、擋碎石的護目鏡，和頭盔分開戴。', '頭盔掉了，護目鏡還在。'], ['Goggles that keep out dust and grit, worn separately from the helmet.', 'They stay on after the helmet is gone.']] },
  { id: 'mask', key: 'mask', side: 'prot', tx: [['半面罩，兩邊各一個粉紅色濾罐。', '只擋催淚煙：站在煙裡，扣的是面具的耐久，不是生命。', '耐久用完，面具仍然戴在面上，但再沒有任何作用：催淚煙直接扣生命。'], ['A half-face mask with a pink filter on each side.', 'It only stops tear gas. While you stand in gas, the mask loses durability and your health is not affected.', 'Once it is worn out, it stays on your face but no longer works, and the gas damages your health directly.']] },
  { id: 'faceMask', key: 'faceMask', side: 'prot', tx: [['藥房買的黑色即棄口罩，沒有防毒面具的人就戴這個。', '沒有任何防護作用：擋不了催淚煙，也擋不了傷害。', '遮得住半張臉，已經算有用。'], ['A disposable black mask from the chemist, worn by those who have no gas mask.', 'It gives no protection against tear gas or damage.', 'All it does is hide half your face.']] },
  { id: 'umbrella', key: 'umbrella', side: 'prot', tx: [['拿在手上，已經擋得住正面打向身體的攻擊。', '按住右鍵撐起來：擋得更闊，連頭也擋得住。', '幾種盾之中數它最不耐打。', '拿着煙花筒的時候騰不出手，傘擋不到。'], ['Even when it is only carried, it blocks hits to the body from the front.', 'Hold the right mouse button to raise it. It then covers a wider angle, and your head as well.', 'It is the least durable of all the shields.', 'The firework tube needs both hands, so the umbrella blocks nothing while you hold it.']] },
  { id: 'woodShield', key: 'woodShield', side: 'prot', tx: [['幾塊木板釘成的盾。', '用法和雨傘一樣：拿着擋身體，舉起來連頭也擋得住。'], ['A shield made of a few planks nailed together.', 'It works like the umbrella: carried, it covers the body; raised, it covers the head as well.']] },
  { id: 'roadSign', key: 'roadSign', side: 'prot', tx: [['從路邊拆下來的「直行」路牌：藍底、白邊、白色箭嘴。', '土木工程師（工兵）拿來當盾，比木盾耐用。'], ['An "ahead only" sign taken from the roadside: a blue disc with a white rim and a white arrow.', 'The Engineer carries it as a shield. It is more durable than the wooden shield.']] },
  { id: 'vest', key: 'vest', side: 'prot', tx: [['如果盾牌擋不住攻擊，軀幹受到的傷害會先扣防彈衣的耐久。', '耐久用完，傷害就直接扣生命。'], ['If a hit gets past your shield and strikes your torso, your vest absorbs the damage first.', 'When its durability runs out, the damage goes directly to your health.']] },
  { id: 'polHelmet', key: 'helmet', side: 'pol', tx: [['防暴頭盔，連一大片透明面罩。', '面罩固定在頭盔上。頭盔被打掉時，面罩也會一起掉下來。'], ['A riot helmet with a large clear visor.', 'The visor comes off with the helmet.']] },
  { id: 'policeMask', key: 'policeMask', side: 'pol', tx: [['警用的全面罩，比抗爭者的耐用。', '左右各有一塊圓形觀察鏡，濾罐在左邊臉頰。軍裝警員和督察沒有戴。', '同樣只擋催淚煙，耐久用完就等於沒有戴。'], ['The police full-face mask, which lasts longer than the protesters\' mask.', 'It has two round eyepieces and a filter on the left cheek. Uniformed Officers and Inspectors do not wear one.', 'Like the protesters\' mask, it only stops tear gas, and it no longer works once it is worn out.']] },
  { id: 'polVest', key: 'vest', side: 'pol', tx: [['人肉鐵馬（持盾防暴警察）、煙魔法師（催淚彈發射員）、職安真漢子（警察工兵）和速龍穿的黑色防彈衣。', '軍裝警員和督察只穿制服，沒有防彈衣。', '和抗爭者的一樣耐用。'], ['The black vest worn by Shield Officers, Tear Gas Gunners, Police Engineers and Raptors.', 'Uniformed Officers and Inspectors wear only their uniform, with no vest.', 'It is as durable as the protesters\' vest.']] },
  { id: 'bigShield', key: 'bigShield', side: 'pol', tx: [['透明的長方形防暴盾，全場最耐用。', '舉盾時正面連頭也擋得住：要繞到側面，或者用火，因為沒有盾牌擋得住火。'], ['The clear rectangular riot shield, the most durable shield in the game.', 'When raised, it also covers the head from the front. Go round the side, or use fire, which no shield can stop.']] },
  { id: 'roundShield', key: 'roundShield', side: 'pol', tx: [['職安真漢子（警察工兵）用的透明圓盾，比方盾小一點，耐用程度差不多。', '用法也一樣：拿着擋身體，舉起來連頭也擋得住。'], ['The clear round shield carried by Police Engineers. It is slightly smaller than the rectangular shield and almost as durable.', 'It works the same way: carried, it covers the body; raised, it covers the head as well.']] } ];
const gearName = G => G.key ? nm(GNAME, G.key) : L(G.zh, G.en);
const EGGTX = {
  statue: { at: ['大學站廣場', 'The station plaza'], how: ['警方走到像前，按住 F 三秒', 'Police: walk up and hold F for three seconds'], tx: [['示威現場常見的象徵。', '倒下之後，這一局不會再立起來。'], ['A familiar symbol at the protest sites.', 'Once it is down, it stays down for the rest of the match.']] },
  flag: { at: ['運動場中央的旗杆', 'The flagpole at midfield'], how: ['抗爭者工兵走到旗杆下，按 F', 'Protester engineer: stand at the pole and press F'], tx: [['黑底白字的旗。', '寫着「光復香港　時代革命」和英文標語。'], ['A black flag with white lettering.', 'It reads “Free Hong Kong, Revolution Now” in Chinese and English.']] },
  wreck: { at: ['暢運道天橋', 'The Cheong Wan Road flyover'], how: ['不用觸發，開局就在橋上', 'Nothing to do: it is on the flyover from the start'], tx: [['2019 年 11 月 17 日，一輛警方裝甲車駛上天橋。', '它被汽油彈擊中起火，倒車撤退。'], ['On 17 November 2019, a police armoured vehicle drove onto the flyover.', 'It was hit by Molotov cocktails, caught fire and reversed away.']] },
  rope: { at: ['校園北面的 Z 座天橋', 'The Block Z footbridge, north of the campus'], how: ['抗爭者走到繩結旁，按 F', 'Protester: stand by the knot and press F'], tx: [['沿繩滑到橋下的馬路。', '只能下，不能上。', '圍城期間，有人就是這樣離開校園。'], ['Slide down the rope to the road below.', 'It only goes down. There is no way back up.', 'During the siege, some people left the campus this way.']] },
  rostrum: { at: ['議事廳的主席台', 'The rostrum in the Chamber'], how: ['抗爭者工兵走到主席台前，按 F', 'Protester engineer: walk up to the rostrum and press F'], tx: [['牆上噴上「反送中」「太陽花HK」和「釋放義士」。', '區徽塗黑。', '主席桌上豎起黑底白字的橫額：沒有暴徒　祗有暴政。', '桌前掛上英屬香港旗。'], ['“反送中” (no extradition to China), “太陽花HK” (Sunflower HK) and “釋放義士” (free the detained protesters) are sprayed on the wall.', 'The emblem is blacked out.', 'A black banner with white characters goes up on the President\'s desk: “There are no rioters, only tyranny.”', 'The British Hong Kong flag is hung on the front of the desk.']] },
  bauhinia: { at: ['金紫荊廣場的旗杆', 'The flagpoles at Golden Bauhinia Square'], how: ['抗爭者工兵走到旗杆下，按 F', 'Protester engineer: stand at the flagpoles and press F'], tx: [['兩面旗降下來，落地，塗黑。', '東面的旗杆升起一面黑洋紫荊旗：五片花瓣，有兩片已經枯萎。', '2019 年 7 月 1 日凌晨，立法會示威區的旗杆上，也升起過黑洋紫荊旗。', '同日下午，據報金紫荊廣場的旗杆上也升起過一面。'], ['Both flags are lowered to the ground and blacked out.', 'A black bauhinia flag is raised on the eastern pole. Two of its five petals have withered.', 'In the small hours of 1 July 2019, a black bauhinia flag was raised on the pole outside the Legislative Council.', 'That afternoon, another was reported on a pole at Golden Bauhinia Square.']] },
  dye: { at: ['清真寺門口', 'The mosque gate'], how: ['抗爭者工兵走近，按 F', 'Protester engineer: walk up and press F'], tx: [['水炮車的藍色水劑把寺門染藍。', '用樽裝水把它洗乾淨。', '洗過之後，這一局不會再染上。'], ['The water cannon has dyed the gate blue.', 'Wash it off with bottled water.', 'Once it is clean, it stays clean for the rest of the match.']] },
  ink: { at: ['中聯辦門外', 'Outside the Liaison Office'], how: ['抗爭者工兵走到門前，按 F', 'Protester engineer: walk up to the entrance and press F'], tx: [['7 月 21 日，中聯辦門前的國徽被潑上黑墨。', '西區警署外的水馬則取材自 7 月 28 日。'], ['On 21 July, black ink was thrown over the emblem outside the Liaison Office.', 'The water barriers outside Western Police Station are based on the scene there on 28 July.']] },
  cake: { at: ['青山公路元朗段的餅店', 'The bakery on Castle Peak Road'], how: ['走到餅店門口，按 F。雙方都可以', 'Walk up to the bakery and press F. Open to both sides'], tx: [['七月二十七日，有人說自己來元朗買老婆餅。', '在遊戲中，一盒老婆餅可以回復最多 ' + CFG.HP * 0.25 + ' 點生命；生命已滿就不用拿。', '每隔 40 秒，才有下一爐。'], ['On 27 July, some people said they had come to Yuen Long for wife cakes.', 'In the game, a box restores up to ' + CFG.HP * 0.25 + ' health. There is no need to take one at full health.', 'A fresh batch is ready every 40 seconds.']] } };
function codexInfo() {
  if (DLC.on && CDX.sel.id !== 'medkit') return xEntry();
  const s = CDX.sel, en = LANG === 'en', e = en ? 1 : 0, row = (a, b) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>';
  if (s.k === 'role') { const R = ROLE[s.id], I = INFO[s.id]; return '<h3 style="color:#' + R.col.toString(16).padStart(6, '0') + '">' + L(R.zh, R.en) + jobTag(R) + '</h3><small>' + sideName(R.side) + (R.gang ? L(' · 北角之戰限定', ' · The Battle of North Point only') : '') + '</small><p class="fl">' + esc(I.fl[e]) + '</p><table>' + row(L('生命', 'Health'), R.hp || CFG.HP) + row(L('速度', 'Speed'), R.speed + ' m/s') + row(L('武器', 'Weapons'), [R.prim, R.sec].filter(Boolean).map(w => nm(WNAME, w)).join(L(' ＋ ', ' + '))) + (R.tool ? row(L('工具', 'Tool'), nm(WNAME, R.tool)) : '') + row(L('裝備', 'Gear'), R.gear.map(k => nm(GNAME, k) + (CFG.GEAR[k] ? ' ' + CFG.GEAR[k] : '')).concat(nm(GNAME, 'medkit') + ' ' + CFG.MED.n).join(' · ')) + '</table>' + ul(I.tip[e].map(esc)); }
  if (s.k === 'weapon') { const W = CFG.W[s.id], sec = L(' 秒', ' s'), who = row(L('使用者', 'Used by'), s.id === 'cracker' ? nm(BNAME, 'catapult') : Object.keys(ROLE).filter(r => !ROLE[r].x && [ROLE[r].prim, ROLE[r].sec, ROLE[r].tool].includes(s.id)).map(r => L(ROLE[r].zh, ROLE[r].en) + jobTag(ROLE[r])).join(L('、', ', ')));
    if (W.tool) return '<h3>' + nm(WNAME, s.id) + '</h3><small>' + L('工具', 'Tool') + '</small><table>' + row(L('用途', 'Use'), L('建造、拆除', 'Building and dismantling')) + row(L('拆除', 'Dismantling'), CFG.HAMMER_T + sec + L('（徒手 ' + CFG.CLEAR_T + ' 秒）', ' (' + CFG.CLEAR_T + ' s by hand)')) + who + '</table>' + ul(WDESC[s.id][e].map(esc));
    return '<h3>' + nm(WNAME, s.id) + '</h3><table>' + row(L('傷害', 'Damage'), W.spray ? W.dps + L('／秒，直接扣生命', '/s, directly to health') : W.zone === 'melon' ? W.dmg + L('（直接命中），爆開再扣 ', ' (direct hit), then ') + W.burst + L('（範圍 ', ' as it bursts (within ') + W.zr + L(' 米）', ' m)') : W.zone === 'gas' ? L('直接打中 ' + W.dmg + '；煙裡每秒 ' + W.dot + '，持續 ' + W.dur + ' 秒', W.dmg + ' on a direct hit; ' + W.dot + '/s in the gas, for ' + W.dur + ' s') : W.cut ? L('劃 ' + W.cut.dmg + '，擲 ' + W.dmg, W.cut.dmg + ' slashing, ' + W.dmg + ' thrown') : W.zone ? (W.burst ? L('落地 ', '') + W.burst + L('，之後 ', ' on landing, then ') : '') + W.dot + L('／秒，持續 ', '/s for ') + W.dur + sec : W.dmg + (W.aoe ? L('（範圍 ', ' (blast ') + W.aoe + L(' 米）', ' m)') : '')) +
    (W.zone === 'melon' ? row(L('瓜皮', 'Rinds'), L('每個西瓜 ' + W.rinds + ' 塊，留在地上 ' + W.dur + ' 秒', W.rinds + ' per melon; they stay on the ground for ' + W.dur + ' s')) + row(L('踩中的人', 'Stepping on one'), L('滑倒 ' + CFG.TRIP.t + ' 秒，倒地期間無法還手', 'You are down for ' + CFG.TRIP.t + ' s and cannot fight back')) : '') + (W.limp ? row(L('打中的人', 'On a hit'), L('減速 ' + Math.round((1 - CFG.SLIP) * 100) + '%，' + W.limp + ' 秒', 'Target is ' + Math.round((1 - CFG.SLIP) * 100) + '% slower for ' + W.limp + ' s')) : '') + (W.puff ? row(L('打中的人', 'On a hit'), L('減速 ' + Math.round((1 - CFG.W.pepper.slow) * 100) + '%、瞄不準，' + W.sting + ' 秒；頭盔和防彈衣擋不了', 'Target is ' + Math.round((1 - CFG.W.pepper.slow) * 100) + '% slower and cannot aim properly for ' + W.sting + ' s; helmets and vests do not stop it')) : '') +
    (W.dmg && (W.chop || !W.zone) && !W.cut ? row(L('對盾牌、雨傘', 'Shields / umbrellas'), Math.round(W.dmg * (W.chop || 1)) + (W.zone ? L('（直接打中）', ' (direct hit)') : '')) : '') + row(L('對車輛', 'Against vehicles'), W.cut ? L('劃 ' + W.cut.vdmg + '，擲 ' + W.vdmg, W.cut.vdmg + ' slashing, ' + W.vdmg + ' thrown') : W.vdmg || W.vdot ? [W.vdmg ? W.vdmg + (W.zone ? L('（直接命中）', ' (direct hit)') : '') : '', W.vdot ? W.vdot + L('／秒', '/s') : ''].filter(Boolean).join(L('＋', ' + ')) : L('無效', 'No effect')) +
    (W.spray ? row(L('容量', 'Capacity'), L('連續噴 ' + W.tank + ' 秒，' + W.fill + ' 秒補滿', W.tank + ' s of spraying, refills in ' + W.fill + ' s')) : row(L('間隔', 'Interval'), (W.cut ? L('劃 ' + W.cut.rate + ' 秒，擲 ', W.cut.rate + ' s slashing, ') : '') + W.rate + sec + (W.cut ? L('', ' throwing') : '') + (W.drawT ? L('，再拉弓 ', ', then ') + W.drawT + L(' 秒', ' s to draw') : ''))) + row(L('射程', 'Range'), W.cut ? L('劃 ' + W.cut.range + ' 米，擲 ' + W.range + ' 米', W.cut.range + ' m slashing, ' + W.range + ' m thrown') : W.range + L(' 米', ' m')) +
    (CFG.STAM.cost[s.id] ? row(L('體力', 'Stamina'), CFG.STAM.cost[s.id] + L('／下', W.melee ? ' per swing' : W.cut ? ' per use' : ' per throw')) : '') + (W.mag ? row(L('容量', 'Capacity'), W.mag + (W.reload ? L('，裝填 ', ', reload ') + W.reload + sec : '') + (W.refill ? s.id === 'teargas' ? L('，裝填 ', ', reload ') + W.refill + sec : L('，每 ', ', +1 every ') + W.refill + L(' 秒補充一發', ' s') : '')) : '') + (W.speed ? row(L('彈速', 'Velocity'), W.speed + ' m/s' + (W.arc ? L('（拋物線）', ' (lobbed)') : '')) : '') +
    who + '</table>' + ul(WDESC[s.id][e].map(esc)); }
  if (s.k === 'item' && s.id !== 'medkit') { const G = GEARS.find(q => q.id === s.id), who = Object.keys(ROLE).filter(r => !ROLE[r].x && ROLE[r].side === G.side && (!G.key || ROLE[r].gear.includes(G.key)));
    return '<h3>' + gearName(G) + '</h3><small>' + sideName(G.side) + '</small><table>' + row(L('耐久', 'Durability'), CFG.GEAR[G.key] || '—') + row(L('使用者', 'Used by'), who.length === ROLES_OF(G.side).filter(r => !ROLE[r].gang).length ? L('所有' + (G.side === 'pol' ? '警察' : '抗爭者') + '兵種', 'Every ' + (G.side === 'pol' ? 'police' : 'protester') + ' class') : who.map(r => L(ROLE[r].zh, ROLE[r].en) + jobTag(ROLE[r])).join(L('、', ', '))) + '</table>' + ul(G.tx[e].map(esc)); }
  if (s.k === 'item') { const M = CFG.MED, H = M.heal; return '<h3>' + nm(GNAME, s.id) + '</h3><small>' + L('所有兵種', 'Every class') + '</small><table>' + row(L('數量', 'Carried'), L('每次部署 ' + M.n + ' 個', M.n + ' per deployment')) + row(L('包紮時間', 'Time to apply'), M.t + L(' 秒', ' s')) + row(L('即時回復', 'At once'), '+' + H[0]) + row(L('之後', 'After that'), L('每 ' + M.every + ' 秒 +' + H[1] + '，共 ' + M.every * M.times + ' 秒', '+' + H[1] + ' every ' + M.every + ' s for ' + M.every * M.times + ' s')) + row(L('按鍵', 'Key'), '<kbd>T</kbd>') + '</table>' +
      ul(L(['按 T 包紮。' + M.t + ' 秒後回復 ' + H[0] + ' 點生命。', '之後 ' + M.every * M.times + ' 秒內，每 ' + M.every + ' 秒再回復 ' + H[1] + ' 點。這段時間可以照常走動和開火。', '包紮期間移動較慢，不能攻擊' + (DLC.on ? '和瞄準' : '、瞄準和舉盾') + '。按攻擊鍵或再按一次 T 可以取消，不會消耗急救包。', '重新部署後補回。', '隊友和對手受了傷、附近沒有敵人的時候，也會自己包紮。'], ['Press T to bandage yourself. After ' + M.t + (M.t === 1 ? ' second' : ' seconds') + ', you regain ' + H[0] + ' health.', 'You then regain ' + H[1] + ' health every ' + M.every + ' seconds for ' + M.every * M.times + ' seconds. You can move and fight as usual during this time.', 'While bandaging, you move slowly and cannot attack' + (DLC.on ? ' or aim' : ', aim or raise a shield') + '. Press the attack button or press T again to cancel without using up the kit.', 'You get a new one each time you redeploy.', 'Teammates and opponents bandage themselves too, when they are hurt and no enemy is close.']).map(esc)); }
  if (s.k === 'veh') { const C = CFG.VEH[s.id], T = { taxi: [['抗爭者的車。', '車速越高，撞擊傷害越大。'], ['The car used by the protesters.', 'The faster it goes, the more damage it does when it hits something.']], minibus: [['十六座的紅色小巴：奶白車身，紅色車頂。', '全場最快，也最難轉彎。車速越高，轉彎要預留的空間就越大。', '車頭的時速顯示器過了 ' + CFG.BEEP + ' 就嗶嗶響；乘客聽慣了，司機當它是配樂。', '沒有固定路線，沒有固定車站；想下車，自己喊一聲「有落」。'], ['A sixteen-seat red minibus with a cream body and a red roof.', 'It is the fastest vehicle on the map and the hardest to turn: the faster it goes, the wider its turning circle.', 'The speed display by the windscreen beeps whenever the minibus goes over ' + CFG.BEEP + ' km/h. Passengers are used to it, and drivers treat it as background music.', 'It has no fixed route and no fixed stops. To get off, you call out to the driver.']], van: [['警方的車，比裝甲車快，但車身不耐打。'], ['The police van. It is faster than the armoured vehicle, but it cannot take much damage.']], armour: [['警方的裝甲車，全場最耐打的車。', '撞路障也數它最厲害：一撞就爛，車速也不會慢太多。'], ['The police armoured vehicle, the toughest vehicle in the game.', 'It is also the best at breaking barricades: it smashes through in one hit and hardly slows down.']],
      cannon: [['警方的水炮車：又長又慢，車頂有一支水炮。', '開車的人用滑鼠指方向，按住左鍵噴水。炮塔轉得慢，要預早對準。', '水柱傷害不高，但會把人沖開、令人走不快，雨傘也擋不了多久。', '水可以滅火：汽油彈的火和燃燒的雜物，一沖就熄。', '水箱連續噴 ' + CFG.JET.tank + ' 秒就空，要補回四分之一才可以再噴。'], ['The police water cannon. It is long and slow, with a water jet mounted on the roof.', 'The driver aims the jet with the mouse and holds the left mouse button to spray. The turret turns slowly, so aim ahead of your target.', 'The jet does little damage, but it pushes people back and slows them down, and an umbrella does not last long against it.', 'Water puts out fire: Molotov flames and burning debris go out when the jet hits them.', 'The tank holds enough water for ' + CFG.JET.tank + ' s of spraying. If it runs dry, it must refill to a quarter before the jet works again.']] }[s.id][e];
    return '<h3>' + cap1(nm(VNAME, s.id)) + '</h3><small>' + sideName(VSIDE[s.id]) + '</small><table>' + row(L('耐久', 'Hit points'), C.hp) + row(L('極速', 'Top speed'), Math.round(C.top * 3.6) + ' km/h') + row(L('撞擊力', 'Ramming force'), C.mul >= 3 ? L('極大', 'Very high') : C.mul > 2.2 ? L('大', 'High') : L('中等', 'Medium')) + (s.id === 'cannon' ? row(L('水炮射程', 'Jet range'), CFG.JET.range + L(' 米', ' m')) + row(L('水炮傷害', 'Jet damage'), CFG.JET.dps + L('／秒', '/s')) : '') + '</table>' +
      ul(T.concat(L(['沒有人開的車，哪一方都可以開走。', '對方會開車衝過來：聽到引擎聲就讓路。', '車輛爆炸，司機即時死亡：車頭冒煙，就要決定走不走。', '車輛損毀後，殘骸會留在路上擋路。基地會補車，但每隊每 ' + CFG.VEH_RESP / 60 + ' 分鐘只補一部：同時壞了幾部，就要逐部等。', '街燈和細小的樹，車速夠快可以撞倒；大樹撞不倒。', '所有車輛都怕火。'], ['An empty vehicle can be driven away by either side.', 'The enemy will drive vehicles at you. When you hear an engine, get off the road.', 'When a vehicle explodes, the driver is killed. Once it starts smoking, decide quickly whether to get out.', 'A wrecked vehicle stays on the road as an obstacle. The base sends replacements, but only one per side every ' + CFG.VEH_RESP / 60 + ' minutes, so if several are lost at once they come back one at a time.', 'Street lamps and small trees can be knocked down if you hit them fast enough. Large trees cannot.', 'All vehicles are vulnerable to fire.'])).map(esc)); }
  if (s.k === 'barr') { const sd = s.id.startsWith('rally_') ? s.id.slice(6) : '', type = sd ? 'rally' : s.id, C = CFG.BARR[type];            // 出生點雙方都有，各佔一項（外形不同）
    return '<h3>' + nm(BNAME, type) + '</h3><small>' + L(sideName(sd || C.side) + '工兵', ((sd || C.side) === 'pol' ? 'Police' : 'Protester') + ' engineer') + '</small><table>' + row(L('耐久', 'Hit points'), C.hp) + row(L('建造時間', 'Build time'), C.build + L(' 秒', ' s')) + row(L('上限', 'Limit'), C.team ? L('每隊 ' + C.team, C.team + ' per team') : L('每人 ' + C.cap, C.cap + ' per engineer')) + row(L('阻擋', 'Blocks'), [C.blockU ? L('人', 'people') : '', C.blockV ? L('車', 'vehicles') : '', C.blockP ? L('投射物', 'projectiles') : ''].filter(Boolean).join(L('、', ', ')) || '—') + '</table>' + ul((sd ? RALLY_LOOK[sd][e] : []).concat(BDESC[type][e]).map(esc)); }
  if (s.k === 'egg') { const g = EGGS.find(q => q.id === s.id), T = EGGTX[s.id], M = mapInfo(g.map); return '<h3>' + L(g.zh, g.en) + '</h3><small>' + L(M.zh, M.en) + '</small><table>' + row(L('地點', 'Where'), T.at[e]) + row(L('觸發', 'How'), T.how[e]) + '</table>' + ul(T.tx[e]); }
  return '';
}
/* 縮圖全部拼在一張圖裡（img/codex.webp；20XX 是 img/codex20xx.webp），每行 CDX_COL 格；哪一件在第幾格，見 data/codex.js */
const CDX_COL = 8, cdxArt = () => CDX_ART[DLC.on ? 'x' : 'base'];
/* 一頁裡有甚麼：[分類, [[種類, 編號, 名稱]…]]…。tab＝prot、pol，或者 egg（彩蛋）。雙方都有的東西（木棍、急救包、錘子）兩頁都有；錘子是工具，放在裝備那一欄 */
function cdxTab(tab) {
  if (DLC.on) return xCdxTab(tab);
  if (tab === 'egg') return [[L('藏在地圖裡的小事', 'Hidden in the maps'), EGGS.map(e => ['egg', e.id, L(e.zh, e.en)])]];
  const R = ROLES_OF(tab), arms = [...new Set(R.flatMap(r => [ROLE[r].prim, ROLE[r].sec, ROLE[r].tool]).concat(tab === 'prot' ? ['cracker'] : []))].filter(Boolean);          // 武器跟兵種的次序排
  return [[L('兵種', 'Classes'), R.map(r => ['role', r, ROLE[r].gang ? roleName(r) : L(ROLE[r].zh, ROLE[r].en)])],
    [L('武器', 'Weapons'), arms.filter(w => !CFG.W[w].tool).map(w => ['weapon', w, nm(WNAME, w)])],
    [L('裝備', 'Gear'), GEARS.filter(G => G.side === tab).map(G => ['item', G.id, gearName(G)]).concat([['item', 'medkit', nm(GNAME, 'medkit')]], arms.filter(w => CFG.W[w].tool).map(w => ['weapon', w, nm(WNAME, w)]))],
    [L('載具', 'Vehicles'), Object.keys(CFG.VEH).filter(v => !CFG.VEH[v].x && VSIDE[v] === tab).map(v => ['veh', v, cap1(nm(VNAME, v))])],
    [L('建造物', 'Structures'), Object.keys(CFG.BARR).filter(b => CFG.BARR[b].side === tab).map(b => ['barr', b, nm(BNAME, b)]).concat([['barr', 'rally_' + tab, nm(BNAME, 'rally')]])]];
}
/* 換頁：選中的東西在那一頁也有就照舊，沒有就選第一件 */
function cdxTo(tab) { CDX.tab = tab; const all = cdxTab(tab).flatMap(s => s[1]); if (!all.some(q => q[0] === CDX.sel.k && q[1] === CDX.sel.id)) CDX.sel = { k: all[0][0], id: all[0][1] }; }
function codexHTML() {
  const art = cdxArt(), rows = Math.ceil(art.length / CDX_COL), tab = (id, zh) => '<button class="' + id + (CDX.tab === id ? ' on' : '') + '" data-a="cdxtab" data-v="' + id + '">' + zh + '</button>';
  const cell = q => { const i = art.indexOf(q[0] + ',' + q[1]); return '<button class="ci' + (CDX.sel.k === q[0] && CDX.sel.id === q[1] ? ' on' : '') + '" data-a="cdx" data-k="' + q[0] + '" data-v="' + q[1] + '"><i style="' + (i < 0 ? 'background:none' : 'background-position:' + (i % CDX_COL * 100 / (CDX_COL - 1)).toFixed(3) + '% ' + (Math.floor(i / CDX_COL) * 100 / (rows - 1)).toFixed(3) + '%') + '"></i><span' + (LANG !== 'en' && q[0] === 'role' && q[2].length > 8 ? ' class="lg"' : LANG === 'en' && q[2].length > 24 ? ' class="lx"' : '') + '>' + q[2] + '</span></button>'; };
  return '<div class="cl" style="--n:' + rows + '"><div class="ch"><h2>' + L('圖鑑', 'CODEX') + '</h2><button class="btn sm" data-a="go" data-v="' + (UI.paused ? 'pause' : 'main') + '">← ' + L('返回', 'Back') + '</button></div><div class="ct">' + tab('prot', sideName('prot')) + tab('pol', sideName('pol')) + tab('egg', L('彩蛋', 'Easter Eggs')) + '</div>' +
    cdxTab(CDX.tab).map(s => '<h4>' + s[0] + '</h4><div class="cg">' + s[1].map(cell).join('') + '</div>').join('') + '</div><div class="doc" id="cdxInfo">' + codexInfo() + '</div>';
}
function uiPause(on) { if (!GS.on || GS.over) return; UI.paused = on; qualityHold(1.5); if (on) { UI.pauseT = performance.now(); IN.lmbEdge = false; uiShow('pause'); } else { uiShow(null); lockPointer(); } }          // 暫停：按下而未打出的那一下不帶到繼續之後
function leaveMatch() { GS.on = false; UI.paused = false; UI.res = null; GS.hostile = false; clearMatch(); hideAids(); BLD.open = false; UI.wheelDirty = true; setCls($('wheel'), 'hide', true); }
/* 新一場開始：清走上一場留在介面上的東西——中途離開的話，受傷的紅邊、催淚煙的矇矓、畫面中央的提示可能還未消退 */
function uiNewMatch() { UI.paused = false; UI.res = null; UI.bigmap = false; UI.lastHit = null; UI.selfDown = false; UI.medHint = UI.pepHint = UI.ballHint = false; UI.slowHint = UI.tripHint = UI.gasHint = UI.decoHint = false; UI.vig = UI.gas = UI.pep = UI.pepS = UI.sprT = UI.hitT = UI.toastT = UI.noStam = UI.dry = 0; UI.gainT = UI.gainSum = UI.gainShow = 0; $('gain').lastChild.textContent = ''; setTxt($('gain').firstChild, ''); $('toast').style.opacity = 0; if (DLC.on) setCls($('hud'), 'xv', false); }
function startMatch(train) {
  const S = UI.sel, o = SAVE.opt; storeSave(); audioInit(); lockPointer(); $('fade').classList.add('on'); $('fade').textContent = L('部署中…', 'DEPLOYING…'); uiNewMatch();
  setTimeout(() => { if (train) newMatch(DLC.on ? 'xtrain' : 'train', ROLE[S.role].side, S.role, { diff: 'normal' }); else newMatch(S.map, S.side, S.role, { diff: o.diff, sb: { goal: o.sbGoal, sky: o.sbSky, pace: o.sbPace, size: { prot: o.sbProt, pol: o.sbPol }, ammo: o.sbAmmo, god: o.sbGod, build: o.sbBuild, calm: o.sbCalm, veh: o.sbVeh } });
    $('feed').innerHTML = ''; $('log').innerHTML = ''; BLD.sel = null; BLD.spot = null; BLD.open = false; UI.wheelDirty = true; UI.deadDirty = true; uiShow(null); prewarm(); $('fade').classList.remove('on');
    const M = GS.map, say = (t, c) => logMsg(t, c, 12000);          /* 開場的幾句一起出現，留久一點才讀得完 */
    if (train) { toast(L('訓練場', 'TRAINING GROUND'), L('這裡不計分', 'Nothing here is scored')); say(L('按住 K：換兵種　N：召來會還擊的對手　Tab：按鍵表', 'Hold K: change class  N: bring in opponents who fight back  Tab: controls'), 'good'); say(INFO[PL.role].tip[LANG === 'en' ? 1 : 0][0]); return; }
    const T = GS.tour, A = GS.D.attacker; toast(L(M.zh, M.en), M.date + ' · ' + L(M.placeZh, M.placeEn)); say(L(M.briefZh, M.briefEn), 'warn');
    if (!T) say(L('自由混戰：不計時，不計勝負。想走的時候按 Esc 離開。', 'Free-for-all: no clock and no winner. Press Esc when you want to leave.'), 'good');
    else { const n = GS.D.cps.length, lim = isFinite(GS.tLeft) ? Math.round(GS.tLeft) : 0;
      say(lim ? L('目標：沿路' + cnNum(n) + '個據點逐個開放，每個 ' + lim + ' 秒；佔得多的一方勝。', 'Goal: ' + n + ' points along the route open one after another, ' + lim + ' s each; whoever takes more wins.') : L('目標：沿路' + cnNum(n) + '個據點逐個開放，不限時；' + sideName(A, GS.id) + '拿下一個，才開下一個。', 'Goal: ' + n + ' points along the route, no time limit: the next opens only when the ' + sideName(A, GS.id).toLowerCase() + ' take this one.'), 'good');
      say(L(sideName(A, GS.id) + '在據點內停留夠久（看上方的進度條）就拿下' + (lim ? '，否則算' + sideName(other(A), GS.id) + '守住。' : '。') + '換據點時不會傳送：自己走過去，或者開車。', 'The ' + sideName(A, GS.id).toLowerCase() + ' take a point by staying on it long enough (watch the bar at the top)' + (lim ? '; otherwise the ' + sideName(other(A), GS.id).toLowerCase() + ' keep it. ' : '. ') + 'Nobody is teleported when the point changes: walk there, or drive.'), 'good'); }
    if (GS.sb.calm) say(L('停火：雙方都不動手。', 'Ceasefire: nobody attacks.'), 'good');
    say(INFO[PL.role].tip[LANG === 'en' ? 1 : 0][0]); }, 60);
}
function initUI() {
  opUse(SAVE.opt.opMap);
  $('scr').addEventListener('click', e => {
    if (uiBusy()) return;
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v, S = UI.sel, id = a + ':' + v;
    /* 有人習慣連按兩下。第一下可能已經換了頁，第二下就會落在同一位置的另一個按鈕上，不算數；來回切換的按鈕和「再按一次確認」，連按也只當按了一次 */
    if (e.detail > 1 && (id !== UI.clk || a === 'lang' || a === 'fs' || a === 'wipe')) return;
    UI.clk = id; audioInit(); sfx('ui', 0, 0, 0.6, true);
    if (a === 'fs') { fsSet(!UI.fsWant); return; }
    if (a === 'ed') { if (v === 'x') dlcEnter(); else dlcSwitch(false); return; }          // 進入 20XX，或者返回 2019 原版
    if (DLC.on && xClick(a, v, b)) return;
    if (a === 'go') { if (v === 'op' || v === 'sandbox') HK.sel = ''; if (v === 'codex' && GS.on) cdxTo(PL.side); uiShow(v); } else if (a === 'lang') { LANG = SAVE.opt.lang = LANG === 'en' ? 'zh' : 'en'; document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-Hant-HK'; UI.deadDirty = UI.wheelDirty = true; storeSave(); uiShow(UI.screen); }
    else if (a === 'hk') hkSel(v); else if (a === 'hkmode') uiShow(v); else if (a === 'hkback') hkBack(); else if (a === 'hkstep') hkNext(+v); else if (a === 'side') { S.side = v; uiShow(UI.screen); } else if (a === 'role') { S.role = v; uiShow(UI.screen); }
    else if (a === 'opt') { const k = b.dataset.k, o = k in edOpt() ? edOpt() : SAVE.opt; o[k] = b.dataset.num ? +v : v === 't' ? !o[k] : v === '0' ? false : v === '1' ? true : v; if (o === SAVE.opt) storeSave(); else xStore(); if (k === 'gfx') applyQuality(); uiShow(UI.screen); }
    else if (a === 'cdxtab') { cdxTo(v); uiShow('codex'); }
    else if (a === 'cdx') { CDX.sel = { k: b.dataset.k, id: v }; $('scr').querySelectorAll('.ci').forEach(q => q.classList.toggle('on', q === b)); $('cdxInfo').innerHTML = codexInfo(); }
    else if (a === 'start') mapNeed(S.map, () => fsThen(() => startMatch(false))); else if (a === 'startop') mapNeed(OPDEF.map, () => fsThen(startOp)); else if (a === 'train') fsThen(() => startMatch(true)); else if (a === 'resume') fsThen(() => uiPause(false));
    else if (a === 'restart') { const tr = isTrain(), op = !!GS.op || !!(UI.res && UI.res.op); if (!tr) { if (!op) S.map = GS.id; S.side = GS.side; } S.role = PL.role; fsThen(() => { if (op) startOp(); else startMatch(tr); }); }
    else if (a === 'swap') { const op = !!(UI.res && UI.res.op); if (!op) S.map = GS.id; S.side = other(GS.side); S.role = ROLES_OF(S.side, GS.id)[0]; leaveMatch(); HK.sel = op ? OPDEF.map : S.map; uiShow(op ? 'op' : 'sandbox'); }
    else if (a === 'next') { const op = !!(UI.res && UI.res.op); S.side = GS.side; S.role = PL.role; leaveMatch(); HK.sel = ''; uiShow(op ? 'op' : 'sandbox'); hkSel(v); }
    else if (a === 'quit') { const id = isTrain() ? S.map : GS.id; leaveMatch(); menuWorld(MAPS[id] ? id : FIRST_MAP); uiShow('main'); }
    else if (a === 'wipe') { if (b.dataset.sure) { try { localStorage.removeItem(SAVE_KEY); } catch (e2) {} location.reload(); } else { b.dataset.sure = 1; b.textContent = L('再按一次確認', 'Click again to confirm'); } } });
  $('menu').addEventListener('pointerdown', e => { if (UI.screen === 'codex' && !e.target.closest('.cl,#cdxInfo')) CDX.drag = e.clientX; });          // 圖鑑：拖動展示台
  window.addEventListener('pointermove', e => { if (CDX.drag === null) return; CDX.turn = CDX.a + (e.clientX - CDX.drag) * 0.009; CDX.a = CDX.turn; CDX.drag = e.clientX; });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => { CDX.drag = null; });
  $('scr').addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; SAVE.opt[k] = +e.target.value; e.target.nextElementSibling.textContent = e.target.value; if (k === 'vol') audioVol(); storeSave(); });
}
/* 選單背後的場景：選中的那張地圖（遊戲進行中、或者已經是這一張和這種天色，就不用重建）。圖鑑開着的話先藏起來，離開圖鑑才換天色 */
function menuWorld(id, mood) { const m = mood || moodOf(id); if (GS.on || (WD.map && WD.map.id === id && G3.mood === MOOD[m])) return; buildWorld(MAPS[id]); if (CDX.on) { CDX.mood = m; CDX.hidden.push(G3.world); G3.world.visible = false; } else applyMood(m); fxClear(); qualityHold(3); }
/* 正在下載地圖：超過 0.2 秒才蓋上「載入地圖」，檔案已經在快取裡的話不會閃一下 */
let _waitT = 0;
/* 遮罩亮着（載入地圖、部署中），或者選單已經收起：選單上的按鈕不接受點擊。選單收起後，剛才按過的按鈕仍然留着鍵盤焦點，這時按 Enter 或空白鍵，瀏覽器會當成點了它 */
const uiBusy = () => $('fade').classList.contains('on') || $('menu').classList.contains('hide');
function mapWait(on) { clearTimeout(_waitT); const f = $('fade'); if (!on) { f.classList.remove('on'); return; } _waitT = setTimeout(() => { f.textContent = L('載入地圖…　按 Esc 取消', 'LOADING MAP…　Press Esc to cancel'); f.classList.add('on'); }, 200); }
const mapErrHTML = () => { const M = UI.mapErr && mapInfo(UI.mapErr); return M ? '<p class="maperr">' + L('「' + M.zh + '」下載失敗。請檢查網絡，再選一次。', 'Could not download “' + M.en + '”. Check your connection and choose it again.') + '</p>' : ''; };
