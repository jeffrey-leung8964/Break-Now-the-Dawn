/* ==========================================================================
   7. 介面：HUD、小地圖、擊倒訊息、建造輪盤、部署畫面、選單、圖鑑、結算
   ========================================================================== */
const UI = { screen: 'main', paused: false, bigmap: false, lob: false, noStam: 0, deadDirty: true, wheelDirty: true, wheelHi: -2, vig: 0, gas: 0, gainT: 0, gainSum: 0, gainShow: 0, hudT: 0, miniT: 0, toastT: 0, hitT: 0, hitA: 0, cardDirty: false, fsWant: false, fsKeys: false, fsBusy: false, fsTimer: 0, fsRelockTimer: 0, fsEnterT: -1e9, fsErr: false, fsLockT: 0, pauseT: 0, maps: {}, sel: { map: 'cuhk', side: 'prot', role: 'infantry' }, res: null, killer: null, selfDown: false, lastHit: null, medHint: false, beepT: 0 };
const SIDE_ZH = { pol: ['警方', 'Police'], prot: ['抗爭者', 'Protesters'] };
const sideName = s => SIDE_ZH[s][LANG === 'en' ? 1 : 0];
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0'); };
const playMaps = () => Object.values(MAPS).filter(M => !M.hidden);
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
function wpnLabel(k) { return WNAME[k] ? nm(WNAME, k) : VNAME[k] ? nm(VNAME, k) : BNAME[k] ? nm(BNAME, k) : k === 'fall' ? L('墮下', 'fall') : k === 'self' ? L('自我了斷', 'gave up') : '—'; }
/* 紅色小巴的時速顯示器：車頭上方那個紅字 LED。只在自己開小巴時出現；過了 CFG.BEEP 公里就閃、就嗶嗶響 */
function hudSpeed(u) {
  const el = $('spd'), v = u.alive && u.veh && u.veh.kind === 'minibus' ? u.veh : null; setCls(el, 'hide', !v); if (!v) return;
  const kmh = Math.round(Math.abs(v.spd) * 3.6), over = kmh > CFG.BEEP; setTxt(el.firstChild, kmh < 10 ? '0' + kmh : '' + kmh); setCls(el, 'over', over);
  if (over && (GS.t < UI.beepT || GS.t >= UI.beepT + 0.55)) { UI.beepT = GS.t; sfx('beep', u.x, u.z, 1, true); }
}
/* 右上角的擊倒訊息：武器用單色圖示表示（文字夾在兩個名字中間很難讀）。
   圖示（地圖上的標記也用同一套）是 Noto Emoji 的子集（fonts/FeedIcons.woff2；SIL OFL 1.1，授權全文見 licenses/NotoEmoji-OFL.txt）：各系統自己的彩色 emoji 每部機都不一樣，放在戰報裡也太花。
   所有載具共用一個圖示。沒有對手的擊倒（自己重新部署、從高處墮下）只有骷髏和名字。 */
const WICON = { rubber: '🔫', teargas: '🚬', gas: '🚬', bow: '🏹', slingshot: '🎯', brick: '🧱', molotov: '🔥', fire: '🔥', baton: '👊', stick: '👊', wrench: '🔧', hammer: '🔨', cracker: '💥', firework: '🎆', jet: '💦', taxi: '🚗', minibus: '🚗', van: '🚗', armour: '🚗', cannon: '🚗', wreck: '🚗' };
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
  if (isTrain() && t) UI.lastHit = { d: Math.round(o.dealt || 0), m: Math.round(hyp(t.x - PL.x, t.z - PL.z)), head: !!o.head, blocked, who: L(ROLE[t.role].zh, ROLE[t.role].en) };
}
function onPlayerHurt(dmg, loss, src, o) {
  if (o.type === 'gas') { UI.gas = Math.min(1, UI.gas + 0.35); if (loss > 0) UI.vig = Math.min(1, UI.vig + 0.12); return; }
  UI.vig = Math.min(1, UI.vig + 0.18 + loss / 60); GS.shake = Math.max(GS.shake, 0.25); sfx('hurt', PL.x, PL.z, 1, true);
  if (!UI.medHint && PL.alive && PL.hp > 0 && PL.hp <= 50 && PL.med > 0 && PL.heal <= 0) { UI.medHint = true; logMsg(L('生命不多：找個安全的地方，按 T 使用急救包', 'Low health: find somewhere safe and press T to use your medkit'), 'warn'); }      // 每場只提示一次
  if (src && src !== PL) { UI.hitA = Math.atan2(src.z - PL.z, src.x - PL.x); UI.hitT = 1.2; }
}
function onPlayerKO(v, o) {
  const s = GS.stats; s.ko++; if (o.head) s.hs++; s.best = Math.max(s.best, PL.streak);
  hitMark(o.head ? ' ko head' : ' ko'); sfx('down', PL.x, PL.z, o.head ? 1.15 : 1, true);
  if (!GS.op) { gainAdd('擊倒', 'Knocked down', 0, v, true); if (o.head) gainAdd('爆頭', 'Headshot', 0); }
  const st = PL.streak, T = { 3: ['三連擊倒', 'TRIPLE'], 5: ['五連擊倒！', 'RAMPAGE'], 8: ['勢不可擋！', 'UNSTOPPABLE'], 12: ['一夫當關！', 'ONE-PERSON FRONT LINE'] }[st];
  if (T && !isTrain()) { toast(L(T[0], T[1]), L('連續擊倒 ×' + st, st + ' in a row')); sfx('cue', PL.x, PL.z, 0.8, true); }
}
function onPlayerDown(src, o) { if (!o.self) GS.stats.downs++; else UI.selfDown = true; if (!o.self) UI.selfDown = false; UI.deadDirty = true; UI.killer = src && src !== PL ? src : null; BLD.hold = BLD.eHold = 0; }
/* 沙盒路線換據點（w 贏了上一個；各人自己走去下一個）：誰拿下／守住了上一個、下一個在哪裡、多久之後開放。d＝玩家走過去的路程（米；倒下了就沒有） */
function onTourNext(from, w, d) { const D = GS.D, T = GS.tour, cp = D.cp, took = w === D.attacker, m = d < 1e8 ? Math.round(d / 10) * 10 : 0, s = CFG.OPEN.cd;
  logMsg(took ? L(sideName(w) + '佔領了「' + from.zh + '」', sideName(w) + ' have taken ' + from.en) : L(sideName(w) + '守住了「' + from.zh + '」', sideName(w) + ' have held ' + from.en), w === GS.side ? 'good' : 'bad');
  toast((T.i + 1) + L('／', '/') + D.cps.length + '　' + L(cp.zh, cp.en.replace(/^the /, 'The ')), L('據點 ', 'Points ') + sideName('prot') + ' ' + T.pts.prot + ' : ' + T.pts.pol + ' ' + sideName('pol')); sfx('cue', PL.x, PL.z, 1, true);
  logMsg(L('下一個據點「' + cp.zh + '」' + (m ? '在 ' + m + ' 米外：' : '：') + '你走到附近，' + s + ' 秒後開放。', 'Next: ' + cp.en + (m ? ', ' + m + ' m away' : '') + '. It opens ' + s + ' s after you get there.'), 'warn', 9000);
  if (m > 300 && !T.tip) { T.tip = true; logMsg(L('路遠的話可以開車，或者按住 K，在新據點附近重新部署。', 'If it is a long way, take a vehicle, or hold K to redeploy near the new point.'), '', 9000); }
  UI.deadDirty = true; }
/* 新據點未開放時，時鐘的位置寫甚麼：還在路上就寫離據點多遠；到了而雙方未到齊就寫等人；之後倒數 */
function gateText(G, d) {
  if (!G.wait) return L('開放 ', 'OPENS ') + fmtT(Math.max(0, G.cd));
  if (!PL.alive) return L('到了才倒數開放', 'Opens after you arrive');
  return d < CFG.OPEN.r ? L('等雙方到齊', 'Waiting for both sides') : L('還有 ' + Math.ceil(d / 10) * 10 + ' 米　到了才倒數', Math.ceil(d / 10) * 10 + ' m to go — opens after you arrive');
}
function onTourOpen() { const cp = GS.D.cp; logMsg(L('「' + cp.zh + '」開放了', cp.en.replace(/^the /, 'The ') + ' is open'), 'warn'); sfx('cue', PL.x, PL.z, 1, true); }
function onEgg(pr) { toast(L('彩蛋', 'EASTER EGG'), L(pr.zh || '', pr.en || '')); sfx('cue', PL.x, PL.z, 1, true); }

/* ---------- 小地圖底圖 ---------- */
function mapCanvas(M) {
  if (UI.maps[M.id]) return UI.maps[M.id];
  const c = document.createElement('canvas'); c.width = M.W; c.height = M.H; const g = c.getContext('2d'), poly = (p, st) => { g.beginPath(); for (let i = 0; i < p.length; i += (st || 2)) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); };
  g.fillStyle = M.ground === 'grass' ? '#2c3a2c' : '#30363c'; g.fillRect(0, 0, M.W, M.H);
  if (M.sea) { poly(M.sea); g.fillStyle = '#24465e'; g.fill(); }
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
function locName(M, x, z, y) { const c = mapCanvas(M), p = c.locPts, N = LANG === 'en' ? M.namesEn : M.names; let bd = 30 * 30, bn = '';
  if (y > 2.5) { const q = c.deckPts; for (let i = 0; i < q.length; i += 5) if (N[q[i + 3]] && Math.abs(q[i + 2] - y) < 2.5 && (q[i] - x) * (q[i] - x) + (q[i + 1] - z) * (q[i + 1] - z) < q[i + 4] * q[i + 4]) return N[q[i + 3]]; }
  for (let i = 0; i < p.length; i += 3) { if (!N[p[i + 2]]) continue; const d = (p[i] - x) * (p[i] - x) + (p[i + 1] - z) * (p[i + 1] - z); if (d < bd) { bd = d; bn = N[p[i + 2]]; } } return bn; }
function drawMapDyn(g, sc, ox, oz, edge) {         // sc：像素／米；(ox,oz)：左上角的世界座標；edge＝小地圖的邊長（像素）：圖示在範圍外就貼在邊上
  const X = x => (x - ox) * sc, Z = z => (z - oz) * sc, cp = GS.D.cp;
  if (GS.op) opMiniObjs(g, X, Z, sc); else if (cp) { g.beginPath(); g.arc(X(cp.x), Z(cp.z), cp.r * sc, 0, 7); g.strokeStyle = GS.att > 0 ? '#ff5a4d' : '#fff'; g.lineWidth = 2; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); }
  for (let z$i = 0, z$a = GS.zones, z; (z = z$a[z$i]); z$i++) { if (z.off > GS.t) continue; g.beginPath(); g.arc(X(z.x), Z(z.z), z.r * sc, 0, 7); g.fillStyle = z.type === 'fire' ? 'rgba(255,120,40,.6)' : 'rgba(225,225,200,.45)'; g.fill(); }
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) { const s = Math.max(3, b.r * sc);
    if (b.type === 'rally') { const c = b.side === 'pol' ? '#4aa3ff' : '#f2c230', x = X(b.x), z = Z(b.z); g.beginPath(); g.moveTo(x, z - 7); g.lineTo(x + 6, z + 5); g.lineTo(x - 6, z + 5); g.closePath(); g.fillStyle = b.side === PL.side ? c : '#14181c'; g.fill(); g.strokeStyle = c; g.lineWidth = 2; g.stroke(); continue; }
    g.fillStyle = b.type === 'wreck' ? '#111' : b.type === 'fire' ? '#ff7a2a' : b.type === 'catapult' ? '#f2c230' : b.side === 'pol' ? '#8fb6dc' : '#c98a5a';
    if (b.hl) { g.save(); g.translate(X(b.x), Z(b.z)); g.rotate(b.ang); g.fillRect(-Math.max(1.5, b.r * sc), -b.hl * sc, Math.max(3, b.r * sc * 2), b.hl * sc * 2); g.restore(); } else g.fillRect(X(b.x) - s / 2, Z(b.z) - s / 2, s, s); }
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead) continue; g.save(); g.translate(X(v.x), Z(v.z)); g.rotate(v.ang); g.fillStyle = v.kind === 'taxi' ? '#e0323a' : v.kind === 'armour' ? '#3b5fa8' : '#f1f0ea'; const l = Math.max(7, CFG.VEH[v.kind].len * sc), w = Math.max(4, CFG.VEH[v.kind].wid * sc); g.fillRect(-l / 2, -w / 2, l, w); if (v.kind === 'minibus') { g.fillStyle = '#c8102e'; g.fillRect(-l / 2 + 1, -w / 2 + 1, l - 2, w - 2); } g.restore(); }      // 小巴：白邊紅頂
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { if (!u.alive || u === PL) continue; const ally = u.side === PL.side && !u.dummy; if (!ally && !u.dummy) { let seen = hyp(u.x - PL.x, u.z - PL.z) < 40; if (!seen) for (let a$i = 0, a$a = GS.units, a; (a = a$a[a$i]); a$i++) if (a.alive && a.side === PL.side && a.ai && a.ai.tgt === u && a.ai.see) { seen = true; break; } if (!seen) continue; }
    g.beginPath(); g.arc(X(u.x), Z(u.z), ally ? 3 : 3.4, 0, 7); g.fillStyle = u.dummy ? '#b9bec4' : u.side === 'pol' ? '#4aa3ff' : '#f2c230'; g.fill(); if (!ally) { g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); } }
  /* 己方的投石機、己方沒有人開的車：用圖示標出來，隔遠也找得到。小地圖上，範圍外的投石機和最近的一部車貼在邊上指方向 */
  g.font = '15px "FeedIcons"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const icon = (ch, wx, wz, far) => { let x = X(wx), z = Z(wz) - (far ? 0 : 10); const out = edge && (x < 10 || z < 10 || x > edge - 10 || z > edge - 10); if (out && !far) return false; if (out) { x = clamp(x, 10, edge - 10); z = clamp(z, 10, edge - 10); if (x > edge - 34 && z < 34) z = 34; }          /* 右上角是指北針 */
    g.globalAlpha = out ? 0.7 : 1; g.lineWidth = 3; g.strokeStyle = 'rgba(11,14,18,.9)'; g.strokeText(ch, x, z); g.fillStyle = '#fff'; g.fillText(ch, x, z); g.globalAlpha = 1; return true; };
  let near = null, nd = 1e9;
  for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) { if (v.dead || v.drv || v.side !== PL.side) continue; const d = hyp(v.x - PL.x, v.z - PL.z); if (d < nd) { nd = d; near = v; } icon('🚗', v.x, v.z, false); }
  if (edge && near && !PL.veh) { const x = X(near.x), z = Z(near.z); if (x < 10 || z < 10 || x > edge - 10 || z > edge - 10) icon('🚗', near.x, near.z, true); }
  for (let b$i = 0, b$a = GS.barrs, b; (b = b$a[b$i]); b$i++) if (b.type === 'catapult' && b.side === PL.side && !icon('🛠', b.x, b.z, false)) icon('🛠', b.x, b.z, true);
  g.textBaseline = 'alphabetic';
  g.save(); g.translate(X(PL.x), Z(PL.z)); g.rotate(CAM.ang); g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, 5); g.lineTo(-2, 0); g.lineTo(-5, -5); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); g.restore();
}
function drawMini() {
  const cv = $('mini'), g = cv.getContext('2d'), R = 85, sc = cv.width / (R * 2), st = mapCanvas(GS.map), ox = PL.x - R, oz = PL.z - R;
  g.fillStyle = '#14181c'; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = true;
  const sx = Math.max(0, ox), sz = Math.max(0, oz), ex = Math.min(st.width, ox + R * 2), ez = Math.min(st.height, oz + R * 2); if (ex > sx && ez > sz) g.drawImage(st, sx, sz, ex - sx, ez - sz, (sx - ox) * sc, (sz - oz) * sc, (ex - sx) * sc, (ez - sz) * sc);
  drawMapDyn(g, sc, ox, oz, cv.width);
  g.fillStyle = 'rgba(11,14,18,.75)'; g.fillRect(cv.width - 26, 4, 22, 22); g.fillStyle = '#fff'; g.font = '700 13px sans-serif'; g.textAlign = 'center'; g.fillText('N', cv.width - 15, 21); g.beginPath(); g.moveTo(cv.width - 15, 3); g.lineTo(cv.width - 19, 9); g.lineTo(cv.width - 11, 9); g.fill();
  g.fillRect(8, cv.height - 10, 50 * sc, 2); g.fillRect(8, cv.height - 14, 1.5, 6); g.fillRect(8 + 50 * sc - 1.5, cv.height - 14, 1.5, 6); g.font = '10px sans-serif'; g.textAlign = 'left'; g.fillText('50 m', 12 + 50 * sc, cv.height - 6);
}
function drawBig() { const cv = $('bm'), M = GS.map, sc = Math.min(window.innerHeight * 0.9 / M.H, window.innerWidth * 0.9 / M.W), w = Math.round(M.W * sc), h = Math.round(M.H * sc); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d'); g.drawImage(mapCanvas(M), 0, 0, w, h); drawMapDyn(g, sc, 0, 0); g.fillStyle = '#fff'; g.font = '700 14px sans-serif'; g.textAlign = 'center';
  if (isTrain()) return; for (const s of ['pol', 'prot']) { const q = GS.D.spawn[s][0]; g.fillStyle = s === 'pol' ? '#4aa3ff' : '#f2c230'; g.fillText(sideName(s), q[0] * sc, q[1] * sc - 8); } if (GS.D.cp) { g.fillStyle = '#fff'; g.fillText(L(GS.D.cp.zh, GS.D.cp.en), GS.D.cp.x * sc, (GS.D.cp.z - GS.D.cp.r) * sc - 6); } }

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
const _hv = new THREE.Vector3();
function bar(cls, v, max, label) { return '<div class="bar ' + cls + (max <= 0 || v <= 0 ? ' off' : '') + '"><i style="width:' + (max > 0 ? clamp(v / max * 100, 0, 100) : 0).toFixed(0) + '%"></i><span>' + label + '</span></div>'; }
function hudTick(dt) {
  const u = PL, D = GS.D, R = ROLE[u.role];
  UI.vig = Math.max(0, UI.vig - dt * 0.7); UI.gas = Math.max(0, UI.gas - dt * 0.6); setSt($('vig'), 'opacity', Math.min(1, UI.vig + (u.alive && u.hp < 35 ? 0.25 : 0)).toFixed(2)); setSt($('gasv'), 'opacity', (UI.gas * 0.8).toFixed(2));
  if (UI.toastT > 0) { UI.toastT -= dt; if (UI.toastT <= 0) $('toast').style.opacity = 0; }
  UI.hitT = Math.max(0, UI.hitT - dt); const hd = $('hitdir'); setSt(hd, 'opacity', Math.min(1, UI.hitT).toFixed(2)); if (UI.hitT > 0) hd.style.transform = 'rotate(' + angDiff(UI.hitA, CAM.ang).toFixed(2) + 'rad)';
  UI.noStam = Math.max(0, UI.noStam - dt);
  /* 準星：開鏡瞄準時收起（用槍上的照門），拿錘子時只留一點 */
  const xh = $('xh'), inside = !!u.veh, wn = u.cur, jet = inside && !!u.veh.gun && u.veh.drv === u;          /* 開水炮車：畫面正中望着的地方就是水柱的落點，留一點準星 */
  setSt(xh, 'display', u.alive && (!inside || jet) && !GS.over && !BLD.open ? '' : 'none'); setCls(xh, 'lob', UI.lob || wn === 'hammer' || jet); setSt(xh, 'opacity', (wn === 'rubber' ? 1 - CAM.ads : 1).toFixed(2));
  const gap = (5 + clamp(u.spd, 0, 8) * 1.3 + CAM.kick * 200 - CAM.ads * 4 + (u.draw > 0 ? (1 - u.draw) * 9 : 0)).toFixed(0) + 'px'; if (xh._g !== gap) { xh._g = gap; xh.style.setProperty('--g', gap); }
  /* 目標標記 */
  const mk = $('objMk'); let tx = null, ty = 0, tz = 0, lab = '';
  if (GS.op) { opMarkers(u); opCardDraw(); } else if (D.cp) { tx = D.cp.x; ty = GS.cpY + 2; tz = D.cp.z; lab = L(D.cp.zh, D.cp.en); } else if (!isTrain()) { let bd = 1e9; for (let e$i = 0, e$a = GS.units, e; (e = e$a[e$i]); e$i++) if (e.alive && e.side !== u.side) { const d = hyp(e.x - u.x, e.z - u.z); if (d < bd) { bd = d; tx = e.x; ty = e.y + 2.4; tz = e.z; } } if (bd < 45) tx = null; lab = L('最近的敵人', 'Nearest enemy'); }
  const md = tx === null ? 0 : hyp(tx - u.x, tz - u.z);          /* 自己已經站在佔領點裡面，就不用標記了 */
  if (tx === null || !u.alive || GS.over || (D.cp && md < D.cp.r)) setSt(mk, 'display', 'none'); else { mkPlace(mk, _hv.set(tx, ty, tz).project(G3.camera), '0.6'); setTxt(mk.lastChild, lab + ' ' + Math.round(md) + ' m'); }
  /* 互動提示 */
  const c = BLD.ctx, pt = $('pTxt'), pb = $('pBar'); let txt = '', hk = 0, bad = false;
  if (!u.alive) txt = '';
  else if (BLD.kHold > 0.12) { txt = L('重新部署…', 'Redeploying…'); hk = BLD.kHold / 0.7; }
  else if (u.heal > 0) { txt = L('包紮中…　按攻擊鍵或 [T] 中止', 'Bandaging…  attack or press [T] to stop'); hk = u.heal / CFG.MED.t; }
  else if (u.veh) txt = L('[W A S D] 駕駛　' + (u.veh.gun ? '[左鍵] 噴水　' : '') + '[F] ' + (u.veh.kind === 'minibus' ? '有落' : '下車') + '　[V] 鏡頭', '[W A S D] drive  ' + (u.veh.gun ? '[Left click] spray  ' : '') + '[F] ' + (u.veh.kind === 'minibus' ? 'get off' : 'exit') + '  [V] view');
  else if (BLD.hold > 0) { txt = L('建造中：', 'Building: ') + nm(BNAME, BLD.sel); hk = BLD.hold / CFG.BARR[BLD.sel].build; }
  else if (c) { txt = (c.bad ? '' : (c.hold ? L('長按 ', 'Hold ') : L('按 ', 'Press ')) + (c.k === 'clear' ? '[J] ' : '[F] ')) + c.text; bad = !!c.bad; hk = c.hold ? BLD.eHold / c.hold : 0; }
  else if (BLD.spot && !BLD.open) { txt = BLD.why ? BLD.why : L('按住左鍵建造' + nm(BNAME, BLD.sel) + '　（按住右鍵：選擇其他）', 'Hold left click to build: ' + nm(BNAME, BLD.sel) + '  (hold right click: choose another)'); bad = !!BLD.why; }
  else { for (let v$i = 0, v$a = GS.vehs, v; (v = v$a[v$i]); v$i++) if (!v.dead && (v.side === u.side || isTrain()) && !v.drv && hyp(v.x - u.x, v.z - u.z) < CFG.VEH[v.kind].len / 2 + 2.6) { txt = L('按 [F] 登上' + nm(VNAME, v.kind), 'Press [F] to board the ' + nm(VNAME, v.kind)); break; }
    if (!txt && u.side === 'prot' && R.build) for (const p of WD.props) if (p.onEgg && p.t !== 'statue' && !GS.eggs[p.t] && hyp(p.x - u.x, p.z - u.z) < 6) { txt = L('按 [F]：', 'Press [F]: ') + L(p.zh, p.en); break; } }
  if (UI.noStam > 0) txt = L('體力不足！', 'Out of stamina!');
  setTxt(pt, txt); setCls(pt, 'hide', !txt); setSt(pt, 'color', bad ? '#ff8a7d' : ''); setSt(pb, 'opacity', hk > 0 ? '1' : '0'); setSt(pb.firstChild, 'width', (clamp(hk, 0, 1) * 100).toFixed(0) + '%');
  wheelTick();
  /* 低頻更新 */
  gainTick(dt); setCls($('gain'), 'hide', !PL.alive || BLD.open || UI.bigmap || !!IN.keys.Tab || !!(GS.op && GS.op.card));          // 倒下了、開着建造輪盤、大地圖、計分板、過場卡：戰果先不顯示
  UI.hudT -= dt; if (UI.hudT <= 0) { UI.hudT = 0.15; hudSlow(); }
  UI.miniT -= dt; if (UI.miniT <= 0) { UI.miniT = 0.2; drawMini(); if (UI.bigmap) drawBig(); }
  setCls($('bigmap'), 'hide', !UI.bigmap); const sb = !!IN.keys.Tab, sc = $('score'); setCls(sc, 'hide', !sb); if (sb && UI.hudT > 0.13) sc.innerHTML = isTrain() ? '<div class="doc" style="max-width:760px">' + keysHTML() + '</div>' : scoreHTML();
  /* 倒地／部署畫面 */
  const dead = $('dead'); if (!u.alive && !GS.over) { if (UI.deadDirty || dead.classList.contains('hide')) { UI.deadDirty = false; dead.classList.remove('hide'); dead.innerHTML = deadHTML(); }
    const dc = $('dcnt'); if (dc) { const no = GS.op && opNoSpawn(u); setCls(dc, 'sm', isTrain() || !!no); setTxt(dc, isTrain() ? L('按 [空白鍵] 部署', 'Press [Space] to deploy') : no ? L('這一波已經沒有增援', 'No reinforcements left for this attack') : String(Math.max(0, Math.ceil(u.respT)))); } } else if (!dead.classList.contains('hide')) dead.classList.add('hide');
}
function deadHTML() {
  const u = PL, tr = isTrain(), rs = deployRoles(), cur = u.roleNext || u.role, side = ROLE[cur].side, opts = spawnOptions(side), en = LANG === 'en', m = GS.mid || { x: 0, z: 0 }, sp = GS.D.spawn[side][0];
  if (u.spawnSel >= opts.length || !opts[u.spawnSel].ok) u.spawnSel = 0;
  let h = '<h2>' + (tr || UI.selfDown ? L('重新部署', 'REDEPLOY') : L('你倒下了', 'YOU ARE DOWN')) + '</h2><p>' + (UI.killer && !UI.selfDown ? L('擊倒你的是：', 'Knocked down by: ') + esc(uname(UI.killer)) + L('（', ' (') + esc(roleShort(UI.killer)) + L('）', ')') : '&nbsp;') + '</p><div class="cnt' + (tr ? ' sm' : '') + '" id="dcnt"></div>';
  h += '<p>' + L('數字鍵：更換兵種', 'Number keys: change role') + (opts.length > 1 ? L('　　[A] [D]：選擇出生點', '    [A] [D]: choose where to redeploy') : '') + '</p><div class="row" style="justify-content:center;max-width:900px">' +
    rs.map((r, i) => '<div class="btn sm' + (r === cur ? ' on' : '') + '"><kbd>' + (i + 1) + '</kbd> ' + L(ROLE[r].zh, ROLE[r].en) + '</div>').join('') + '</div>';
  if (opts.length > 1) h += '<div class="row" style="justify-content:center;margin-top:12px"><kbd>A</kbd> ◀ ' + opts.map((o, i) => '<div class="btn sm' + (i === u.spawnSel ? ' on' : '') + (o.ok ? '' : ' no') + '">' + L(o.zh, o.en) + ' <small>' + (o.ok ? L('離戰場 ', '') + Math.round(hyp((o.b ? o.b.x : sp[0]) - m.x, (o.b ? o.b.z : sp[1]) - m.z)) + ' m' + L('', ' from the fight') : L('敵人太近', 'enemies close')) + '</small></div>').join('') + ' ▶ <kbd>D</kbd></div>';
  return h + '<div class="dtip">' + ul(INFO[cur].tip[en ? 1 : 0].map(esc)) + '</div>';
}
function hudSlow() {
  const u = PL, D = GS.D, R = ROLE[u.role], g = u.gear, en = LANG === 'en', tr = isTrain();
  const fp = $('fps'); setCls(fp, 'hide', !SAVE.opt.fps); if (SAVE.opt.fps) setTxt(fp, GQ.fps + ' FPS · ' + L('最慢一幀 ', 'worst frame ') + GQ.worst + ' ms' + (SAVE.opt.gfx === 'auto' ? ' · ' + L('畫質 ', 'quality ') + (QLV.length - GQ.lv) + '/' + QLV.length : ''));
  setCls($('top'), 'train', tr); if (!GS.op && $('opObj').style.display !== 'none') opHudOff();
  if (!GS.op) { setCls($('clock'), 'sm', GS.mode === 'cap' && !!GS.tour.gate); setTxt($('scPol'), String(GS.ko.pol)); setTxt($('scProt'), String(GS.ko.prot)); const kl = L('擊倒', 'knock-downs'); setTxt($('lbPol'), sideName('pol') + ' ' + kl); setTxt($('lbProt'), sideName('prot') + ' ' + kl); }
  const cb = $('capBar');
  if (tr) { const h = UI.lastHit; setTxt($('objT'), L('訓練場　按住 K：換兵種　N：召來對手　Tab：按鍵表', 'Training — hold K: change role · N: opponents · Tab: controls')); setSt(cb, 'display', 'none');
    setTxt($('clock'), h ? (h.blocked ? L('被擋住', 'Blocked') : L('命中 ', 'Hit ') + h.d) + (h.head ? L('　爆頭', '  headshot') : '') + '　' + h.who + '　' + h.m + ' m' : (GS.hostile ? L('對手在場', 'Opponents on the field') : '')); }
  else if (GS.mode === 'op') opHud();
  else if (GS.mode === 'cap') { const A = D.attacker, mine = u.side === A, T = GS.tour, G = T.gate, lock = !!G; setTxt($('objT'), (T.i + 1) + L('／', '/') + D.cps.length + '　' + (lock ? L('前往', 'Move to ') : mine ? L('佔領', 'Capture ') : L('守住', 'Hold ')) + L(D.cp.zh, D.cp.en) + L('　據點 ', ' — points ') + T.pts.prot + ' : ' + T.pts.pol + (GS.att > 0 ? (GS.def > 0 ? L('　爭奪中 ' + GS.att + ' 對 ' + GS.def + '（速度 ' + Math.round(GS.capRate * 100) + '%）', ' — contested ' + GS.att + ' v ' + GS.def + ' (' + Math.round(GS.capRate * 100) + '% speed)') : L('　佔領中！', ' — being captured!')) : ''));
    setSt(cb, 'display', ''); setCls(cb, 'hot', GS.att > 0); const f = $('capFill'); setSt(f, 'width', (GS.cap / GS.capHold * 100).toFixed(1) + '%'); setSt(f, 'background', A === 'pol' ? 'var(--pol)' : 'var(--prot)'); setTxt($('clock'), lock ? gateText(G, hyp(u.x - D.cp.x, u.z - D.cp.z) - D.cp.r) : GS.overtime ? L('加時 ', 'OVERTIME ') + Math.max(0, Math.ceil(CFG.OVERTIME - GS.otT)) : isFinite(GS.tLeft) ? fmtT(GS.tLeft) : L('不限時', 'NO LIMIT')); }
  else { setTxt($('objT'), L('自由混戰　不計勝負', 'Free-for-all — nobody is keeping score')); setSt(cb, 'display', 'none'); setTxt($('clock'), GS.ko.pol + ' : ' + GS.ko.prot); }
  let h = '<div id="role">' + L(R.zh, R.en) + '<small>' + (u.inv > 0 && u.alive ? L('無敵 ', 'Invulnerable ') + u.inv.toFixed(1) : u.guard ? L('舉盾中', 'Guarding') : u.st ? L('蹲下', 'Crouching') : '') + '</small></div>' + bar('hp', u.hp, CFG.HP, Math.max(0, Math.ceil(u.hp)));
  if (g.blockMax) h += bar('g', g.blocker, g.blockMax, nm(GNAME, g.blockKind) + ' ' + Math.ceil(g.blocker)); if (R.gear.includes('vest')) h += bar('g', g.vest, CFG.GEAR.vest, nm(GNAME, 'vest') + ' ' + Math.ceil(g.vest));
  h += bar('g', g.helmet, CFG.GEAR.helmet, nm(GNAME, 'helmet') + ' ' + Math.ceil(g.helmet)); if (g.maskMax) h += bar('m', g.mask, g.maskMax, nm(GNAME, 'mask') + ' ' + Math.ceil(g.mask));
  h += bar('s', u.stam, CFG.STAM.max, L('體力', 'Stamina')); setHTML($('stat'), h);
  let w = ''; const wl = (wn, key) => { const W = CFG.W[wn], ws = u.w[wn]; if (!ws) return ''; let am = W.melee ? '' : '∞', cd = ws.cd > 0.25; if (W.mag) { am = ws.mag + '/' + W.mag; if (ws.rel > 0) { am = '<small>' + L('裝填 ', 'Loading ') + '</small>' + am; cd = true; } if (ws.mag <= 0) cd = true; } return '<div class="w' + (u.cur === wn ? ' on' : '') + (cd ? ' cd' : '') + '"><kbd>' + key + '</kbd> ' + nm(WNAME, wn) + '<b>' + am + '</b></div>'; };
  if (u.veh) { const v = u.veh; w = '<div class="w on">' + nm(VNAME, v.kind) + '<b>' + Math.max(0, Math.ceil(v.hp)) + '</b> <small>HP · ' + Math.abs(v.spd * 3.6).toFixed(0) + ' km/h</small></div>' + (v.gun ? '<div class="w">' + L('水箱', 'Water') + '<b>' + Math.round(v.water * 100) + '</b> <small>%</small></div>' : ''); }
  else if (u.cata) w = '<div class="w on">' + nm(BNAME, 'catapult') + '<b>' + (u.cata.draw < 1 || u.cata.cd > 0 ? L('上弦 ', 'Drawing ') + Math.round(Math.min(u.cata.draw, 0.99) * 100) + '%' : L('就緒', 'READY')) + '</b></div>';
  else { w = wl(R.prim, '1') + (R.sec ? wl(R.sec, '2') : '') + '<div class="w' + (u.heal > 0 || (u.med > 0 && u.hp <= 50) ? ' on' : '') + (u.med > 0 ? '' : ' cd') + '"><kbd>T</kbd> ' + nm(GNAME, 'medkit') + '<b>' + u.med + '</b></div>';
    if (R.build) { const t = BLD.sel && BUILDABLE[u.side].includes(BLD.sel) ? BLD.sel : BUILDABLE[u.side][0], c = buildCount(u, t);
      w += '<div class="bd"><div class="' + (u.cur === 'hammer' ? 'on' : '') + '">' + nm(BNAME, t) + ' ' + c[0] + '/' + c[1] + '</div>' + (u.side === 'prot' ? '<div class="' + (u.cones > 0 ? '' : 'no') + '"><kbd>H</kbd> ' + L('雪糕筒', 'Cone') + ' ' + (u.cones > 0 ? '1' : Math.ceil(CFG.CONE_REFILL - u.coneT) + 's') + '</div>' : '') + (u.bCd > 0 ? '<div class="no">' + L('等候 ', 'Wait ') + Math.ceil(u.bCd) + 's</div>' : '') + '</div>'; } }
  setHTML($('wpn'), w); hudSpeed(u); const road = u.alive ? locName(GS.map, u.x, u.z, u.y) : ''; const rim = u.alive && (u.x < 12 || u.z < 12 || u.x > GS.map.W - 12 || u.z > GS.map.H - 12);          /* 走到戰場邊界：地名換成一句提示 */
  setTxt($('loc'), (road ? road + '　' : '') + (rim ? L('戰場邊界', 'Edge of the battlefield') : en ? GS.map.placeEn : GS.map.placeZh));
}
function scoreHTML() {
  const op = !!GS.op, tb = s => { const us = GS.units.filter(u => u.side === s && !u.dummy).sort((a, b) => (op ? b.score - a.score : 0) || b.ko - a.ko || a.downs - b.downs); return '<table><caption style="color:' + (s === 'pol' ? 'var(--pol)' : 'var(--prot)') + '">' + sideName(s) + '　' + GS.ko[s] + '</caption><tr><th>' + L('名稱', 'Name') + '</th><th>' + L('兵種', 'Role') + '</th>' + (op ? '<th>' + L('分數', 'Score') + '</th>' : '') + '<th>' + L('擊倒', 'KO') + '</th><th>' + L('倒地', 'Downs') + '</th></tr>' +
    us.map(u => '<tr class="' + (u.isP ? 'me' : '') + '"><td>' + esc(uname(u)) + '</td><td class="r">' + esc(roleShort(u)) + '</td>' + (op ? '<td class="n">' + u.score.toLocaleString('en-US') + '</td>' : '') + '<td class="n">' + u.ko + '</td><td class="n">' + u.downs + '</td></tr>').join('') + '</table>'; };
  return tb('pol') + tb('prot');
}

/* ---------- 結算：每張地圖、每個陣營只記一項最佳成績（對戰記擊倒數，行動記分數） ---------- */
function onMatchEnd(winSide) {
  const win = winSide === GS.side, s = GS.stats, op = GS.op, key = (op ? 'op_' : '') + GS.id + '_' + GS.side, prev = SAVE.best[key] || 0, val = op ? op.score : s.ko;
  const sb = GS.sb, free = !!(sb && (sb.ammo || sb.god || sb.build || sb.calm || (sb.pace >= 0 && sb.pace !== 1))); if (!free) SAVE.best[key] = Math.max(prev, val); storeSave();            // 開了「用不完」「不會倒下」之類的沙盒規則，或者改了據點的時限：這一場不計入最佳成績
  const T = GS.tour, res = UI.res = { win, record: !free && val > prev && prev > 0, best: SAVE.best[key] || 0, free, s: Object.assign({}, s), pts: T ? T.pts.prot + ' : ' + T.pts.pol : '', op: op ? { end: op.end, score: op.score, taken: op.end === 'D' ? OPDEF.S.length : op.si, wave: op.wave, t: op.t, per: op.K.per } : null };
  toast(win ? L('勝利', 'VICTORY') : L('落敗', 'DEFEAT'), op ? L('結局 ' + op.end + '　' + OPDEF.end[op.end].zh, 'Ending ' + op.end + ' — ' + OPDEF.end[op.end].en) : sideName(winSide) + L(' 勝出', ' win')); sfx(win ? 'win' : 'lose', PL.x, PL.z, 1, true);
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
function roleCard(r, on) { const R = ROLE[r], I = INFO[r]; return '<button class="card rc' + (on ? ' on' : '') + '" data-a="role" data-v="' + r + '"><h3><i style="background:#' + R.col.toString(16).padStart(6, '0') + '"></i>' + L(R.zh, R.en) + '</h3><p>' + esc(I.fl[LANG === 'en' ? 1 : 0]) + '</p><div class="kit">' + [R.prim, R.sec].filter(Boolean).map(w => nm(WNAME, w)).join(' ＋ ') + '<br>' + R.gear.map(k => nm(GNAME, k)).join(' · ') + '</div></button>'; }
function uiShow(scr) {
  UI.screen = scr; const menu = $('menu'), hud = $('hud'); menu.classList.toggle('hide', !scr); menu.classList.toggle('clear', scr === 'pause' || scr === 'result'); menu.classList.toggle('cdx', scr === 'codex'); hud.classList.toggle('hide', !!scr || !GS.on);
  if (!scr) return; const el = $('scr'), en = LANG === 'en'; let h = '';
  const back = '<div class="row" style="margin-top:16px"><button class="btn" data-a="go" data-v="' + (UI.paused ? 'pause' : 'main') + '">← ' + L('返回', 'Back') + '</button></div>';
  if (scr === 'main') {
    h = '<h1><small>光復香港　時代革命</small>黎明來到<em>Break Now the Dawn</em></h1><p class="sub">in memory of Hong Kong, 2019</p>' +
      '<div class="row"><button class="btn go" data-a="go" data-v="op">' + L('開始對戰', 'PLAY') + '</button><button class="btn go2" data-a="go" data-v="sandbox">' + L('沙盒模式', 'SANDBOX') + '</button><button class="btn" data-a="train">' + L('訓練場', 'Training ground') + '</button><button class="btn" data-a="go" data-v="how">' + L('玩法與按鍵', 'How to play') + '</button><button class="btn" data-a="go" data-v="codex">' + L('圖鑑', 'Codex') + '</button><button class="btn" data-a="go" data-v="settings">' + L('設定', 'Settings') + '</button>' + fsBtn() + '<button class="btn" data-a="lang">' + (en ? '中文' : 'English') + '</button></div>' +
      '<p class="sub" style="margin-top:14px">' + L('第一次玩？先到訓練場，試試各個兵種、武器和車輛。', 'First time here? Try every role, weapon and vehicle on the training ground.') + '</p>' +
      '<p class="foot">' + L('街道與建築輪廓：', 'Streets and building outlines: ') + '© OpenStreetMap contributors (ODbL) · OpenFreeMap · © OpenMapTiles　|　three.js r160 (MIT)　|　' + L('旗上的毛筆字：', 'Brush lettering on the flag: ') + 'Yuji Syuku (SIL OFL 1.1)<br>' + L('人物全屬虛構。', 'All characters are fictional.') + '</p>'; }
  else if (scr === 'sandbox') { const S = UI.sel, o = SAVE.opt; if (!MAPS[S.map] || MAPS[S.map].hidden) S.map = playMaps()[0].id; if (ROLE[S.role].side !== S.side) S.role = ROLES_OF(S.side)[0];
    const O = OPS[S.map], free = o.sbGoal === 'free', pick = (k, v, zh, en, num) => '<button class="btn sm' + (o[k] === v ? ' on' : '') + '" data-a="opt" data-k="' + k + '" data-v="' + v + '"' + (num ? ' data-num="1"' : '') + '>' + L(zh, en) + '</button>', tg = (k, zh, en) => '<button class="btn sm' + (o[k] ? ' on' : '') + '" data-a="opt" data-k="' + k + '" data-v="t">' + L(zh, en) + (o[k] ? ' ✓' : '') + '</button>';
    const sizes = k => SB_SIZE.map(v => pick(k, v, '×' + v, '×' + v, true)).join(''), n = tourRoute(S.map).length, goal = L('沿行動「' + O.zh + '」的路線，' + cnNum(n) + '個據點逐個開放；佔得多的一方勝', n + ' points along the route of ' + O.enS + ' open one after another; whoever takes more wins');
    h = '<h2 style="margin-top:0">' + L('沙盒模式', 'SANDBOX') + '</h2><p class="sub">' + L('規則由你定：戰場、目標、人數、天色，甚至打不打。', 'Your rules: the battlefield, the objective, the numbers, the sky — even whether anyone fights at all.') + '</p>' +
      '<h2>' + L('一　選擇戰場', '1 · BATTLEFIELD') + '</h2><div class="grid">' + playMaps().map(M => '<button class="card' + (S.map === M.id ? ' on' : '') + '" data-a="map" data-v="' + M.id + '"><canvas data-map="' + M.id + '" width="460" height="300"></canvas><div class="tx"><h3>' + L(M.zh, M.en) + '</h3><p>' + M.date + ' · ' + L(M.placeZh, M.placeEn) + '<br>' + L(M.briefZh, M.briefEn) + '</p></div></button>').join('') + '</div>' +
      '<h2>' + L('二　選擇陣營與兵種', '2 · SIDE AND ROLE') + '</h2><div class="row">' + ['prot', 'pol'].map(s => '<button class="btn' + (S.side === s ? ' on' : '') + '" data-a="side" data-v="' + s + '">' + sideName(s) + (free ? '' : O.att === s ? L('（進攻）', ' (attack)') : L('（防守）', ' (defend)')) + '</button>').join('') + '</div>' +
      '<div class="grid">' + ROLES_OF(S.side).map(r => roleCard(r, S.role === r)).join('') + '</div>' +
      '<h2>' + L('三　訂立規則', '3 · YOUR RULES') + '</h2>' +
      '<div class="opt"><label>' + L('目標', 'Objective') + '</label>' + pick('sbGoal', 'map', '行動路線', 'Operation route') + pick('sbGoal', 'free', '自由混戰', 'Free-for-all') + '<span class="hint">' + (free ? L('沒有據點，不計時，不計勝負：打到你想走為止', 'No objective, no clock, no winner: it goes on until you leave') : goal) + '</span></div>' +
      (free ? '' : '<div class="opt"><label>' + L('每個據點', 'Each point') + '</label>' + SB_PACE.map(v => pick('sbPace', v, v ? Math.round(CFG.TOUR.t[S.map] * v) + ' 秒' : '不限時', v ? Math.round(CFG.TOUR.t[S.map] * v) + ' s' : 'No limit', true)).join('') + '<span class="hint">' + (o.sbPace ? L('時間到了仍未拿下，算守方守住', 'If it is not taken in time, the defenders keep it') : L('攻方拿下一個，才開下一個', 'The next point opens only when the attackers take this one')) + '</span></div>') +
      '<div class="opt"><label>' + L('天色', 'Sky') + '</label>' + pick('sbSky', 'map', '原定', 'As designed') + pick('sbSky', 'day', '白天', 'Day') + pick('sbSky', 'dusk', '黃昏', 'Dusk') + pick('sbSky', 'night', '入夜', 'Night') + '</div>' +
      '<div class="opt"><label>' + L('抗爭者人數', 'Protesters') + '</label>' + sizes('sbProt') + '<label style="margin-left:18px;min-width:0">' + L('警方人數', 'Police') + '</label>' + sizes('sbPol') + '<span class="hint">' + L('人越多越耗效能；畫面不流暢就調低', 'More people means more work for your computer — lower it if things stutter') + '</span></div>' +
      '<div class="opt"><label>' + L('你自己', 'For you') + '</label>' + tg('sbAmmo', '彈藥體力用不完', 'Endless ammo and stamina') + tg('sbGod', '不會倒下', 'Cannot be knocked down') + tg('sbBuild', '自由建造', 'Build without limits') + '</div>' +
      '<div class="opt"><label>' + L('場上', 'On the field') + '</label>' + tg('sbCalm', '停火', 'Ceasefire') + tg('sbVeh', '車輛即時補回', 'Vehicles come straight back') + '<span class="hint">' + (o.sbCalm ? L('雙方都不動手：適合逛街、找彩蛋、拍照', 'Nobody attacks: good for a walk, an egg hunt or photographs') : '') + '</span></div>' +
      '<div class="opt"><label>' + L('難度', 'Difficulty') + '</label>' + Object.keys(CFG.DIFF).map(d => '<button class="btn sm' + (o.diff === d ? ' on' : '') + '" data-a="opt" data-k="diff" data-v="' + d + '">' + L(CFG.DIFF[d].zh, CFG.DIFF[d].en) + '</button>').join('') + '<span class="hint">' + L(CFG.DIFF[o.diff].dz, CFG.DIFF[o.diff].de) + '</span></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn go" data-a="start">' + L('出發', 'DEPLOY') + '</button><button class="btn" data-a="go" data-v="main">← ' + L('返回', 'Back') + '</button></div>'; }
  else if (scr === 'op') h = opScreenHTML();
  else if (scr === 'how') h = '<h2>' + L('玩法與按鍵', 'HOW TO PLAY') + '</h2><div class="doc">' + howHTML() + '</div>' + back;
  else if (scr === 'codex') h = codexHTML(back);
  else if (scr === 'settings') { const o = SAVE.opt, tg = (k, zh, e2) => '<button class="btn sm' + (o[k] ? ' on' : '') + '" data-a="opt" data-k="' + k + '" data-v="t">' + L(zh, e2) + (o[k] ? ' ✓' : '') + '</button>', sl = (k, a, b, st, zh, e2) => '<div class="opt"><label>' + L(zh, e2) + '</label><input type="range" min="' + a + '" max="' + b + '" step="' + st + '" value="' + o[k] + '" data-k="' + k + '"><span>' + o[k] + '</span></div>';
    const gq = [['auto', '自動', 'Auto'], ['low', '低', 'Low'], ['mid', '中', 'Medium'], ['high', '高', 'High']];
    h = '<h2>' + L('設定', 'SETTINGS') + '</h2><div class="doc">' + sl('sens', 0.2, 3, 0.1, '滑鼠靈敏度', 'Mouse sensitivity') + sl('fov', 60, 100, 1, '視野（FOV）', 'Field of view') + sl('vol', 0, 1, 0.05, '音量', 'Volume') +
      '<div class="opt"><label>' + L('畫質', 'Graphics') + '</label>' + gq.map(q => '<button class="btn sm' + (o.gfx === q[0] ? ' on' : '') + '" data-a="opt" data-k="gfx" data-v="' + q[0] + '">' + L(q[1], q[2]) + '</button>').join('') + '<span class="hint">' + L('自動：畫面不流暢時自動降低畫質，流暢後再調高。選「高」之後要重新載入頁面，才會啟用抗鋸齒。', 'Auto lowers the quality when the frame rate drops and raises it again once it is smooth. After choosing High, reload the page to turn on anti-aliasing.') + '</span></div>' +
      '<div class="opt"><label>' + L('顯示', 'Display') + '</label>' + fsBtn(true) + '<span class="hint">' + L('快捷鍵：Alt + Enter。', 'Shortcut: Alt + Enter. ') + (fsKeyLock() ? L('全螢幕時按 Esc 是暫停；長按 Esc 才退出全螢幕。', 'In fullscreen, Esc pauses; press and hold Esc to leave fullscreen.') : L('這個瀏覽器按 Esc 會同時退出全螢幕；按「繼續」會再次進入。', 'In this browser Esc also leaves fullscreen; pressing Resume enters it again.')) + '</span></div>' +
      '<div class="opt"><label>' + L('其他', 'Other') + '</label>' + tg('fps', '顯示幀數', 'Show FPS') + tg('invertY', '反轉 Y 軸', 'Invert Y') + '<button class="btn sm" data-a="lang">' + (en ? '中文' : 'English') + '</button></div>' +
      '<div class="opt"><label>' + L('紀錄', 'Records') + '</label><button class="btn sm" data-a="wipe">' + L('清除所有紀錄', 'Erase all records') + '</button></div></div>' + back; }
  else if (scr === 'pause') h = '<h1 style="font-size:40px">' + L('暫停', 'PAUSED') + '</h1><p class="sub">' + (GS.op ? L(OPDEF.zh, OPDEF.enS.replace(/^the /, 'The ')) : L(GS.map.zh, GS.map.en)) + (isTrain() ? '' : ' · ' + sideName(GS.side) + ' · ' + L(DIFF.zh, DIFF.en)) + (GS.op ? ' · ' + ROMAN[GS.op.si] + ' ' + L(OPDEF.S[GS.op.si].zh, OPDEF.S[GS.op.si].en) : '') + '</p><div class="row"><button class="btn go" data-a="resume">' + L('繼續', 'RESUME') + '</button><button class="btn" data-a="go" data-v="how">' + L('玩法與按鍵', 'How to play') + '</button><button class="btn" data-a="go" data-v="codex">' + L('圖鑑', 'Codex') + '</button><button class="btn" data-a="go" data-v="settings">' + L('設定', 'Settings') + '</button>' + fsBtn() + '<button class="btn" data-a="restart">' + L('重新開始', 'Restart') + '</button><button class="btn" data-a="quit">' + (isTrain() ? L('離開訓練場', 'Leave training') : L('離開戰場', 'Leave')) + '</button></div>';
  else if (scr === 'result' && UI.res.op) h = opResultHTML(UI.res);
  else if (scr === 'result') { const r = UI.res, s = r.s, row = (a, b) => '<tr><td>' + a + '</td><td class="n">' + b + '</td></tr>';
    h = '<div class="res"><h1 style="color:' + (r.win ? 'var(--prot)' : 'var(--dim)') + '">' + (r.win ? L('勝利', 'VICTORY') : L('落敗', 'DEFEAT')) + '</h1><p class="big">' + L(GS.map.zh, GS.map.en) + ' · ' + sideName(GS.side) + ' · ' + L(DIFF.zh, DIFF.en) + '　' + L('據點 ', 'Points ') + r.pts + L('　擊倒 ', ' · knock-downs ') + GS.ko.pol + ' : ' + GS.ko.prot + '</p>' +
      '<table>' + row(L('擊倒', 'Knock-downs'), s.ko + (r.record ? ' <small>' + L('（新紀錄）', '(new best)') + '</small>' : '')) + row(L('本圖最佳', 'Best on this map'), r.best + (r.free ? ' <small>' + L('（這一場用了沙盒規則，不計入紀錄）', '(sandbox rules were on, so this match does not count)') + '</small>' : '')) + row(L('爆頭', 'Headshots'), s.hs) + row(L('倒地', 'Times down'), s.downs) + row(L('最長連續擊倒', 'Best streak'), s.best) + row(L('造成傷害', 'Damage dealt'), Math.round(s.dmg)) + row(L('建造／拆除', 'Built / dismantled'), s.built + ' / ' + s.cleared) + row(L('擊毀車輛', 'Vehicles wrecked'), s.veh) + '</table>' +
      '<div class="row"><button class="btn go" data-a="restart">' + L('再戰一場', 'PLAY AGAIN') + '</button><button class="btn" data-a="swap">' + L('換邊再戰', 'Switch sides') + '</button><button class="btn" data-a="quit">' + L('返回主頁', 'Main menu') + '</button></div></div>'; }
  el.innerHTML = h; $('menu').scrollTop = 0;
  el.querySelectorAll('canvas[data-map]').forEach(cv => { if (cv.dataset.op) return opMapPaint(cv); const M = MAPS[cv.dataset.map], st = mapCanvas(M), g = cv.getContext('2d'), R = tourRoute(M.id);
    /* 取剛好容得下整條路線的範圍；地圖不夠闊或不夠高的一邊留空。據點按次序用虛線連起來 */
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const c of R) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); }
    const k = Math.min(cv.width / (x1 - x0 + 220), cv.height / (z1 - z0 + 220)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const vw = cv.width / k, vh = cv.height / k, ox = vw > M.W ? (M.W - vw) / 2 : clamp(cx - vw / 2, 0, M.W - vw), oz = vh > M.H ? (M.H - vh) / 2 : clamp(cz - vh / 2, 0, M.H - vh);
    g.fillStyle = '#1a1f25'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(st, 0, 0, M.W, M.H, -ox * k, -oz * k, M.W * k, M.H * k); g.strokeStyle = '#f2c230';
    g.lineWidth = 2; g.setLineDash([7, 6]); g.globalAlpha = 0.7; g.beginPath(); R.forEach((c, i) => i ? g.lineTo((c.x - ox) * k, (c.z - oz) * k) : g.moveTo((c.x - ox) * k, (c.z - oz) * k)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.lineWidth = 3;
    for (const c of R) { g.beginPath(); g.arc((c.x - ox) * k, (c.z - oz) * k, Math.max(c.r * k, 6), 0, 7); g.stroke(); } });
}
const ul = a => '<ul class="tips">' + a.map(x => '<li>' + x + '</li>').join('') + '</ul>';
function keysHTML() {
  const k = (a, b) => '<tr><td>' + a.split(' ').map(x => '<kbd>' + x + '</kbd>').join(' ') + '</td><td>' + b + '</td></tr>';
  return '<table class="keys">' + k('W A S D', L('移動', 'Move')) + k(L('滑鼠', 'Mouse'), L('轉動視角。鎖定不了滑鼠時，可按住滑鼠鍵拖動，或用方向鍵', 'Look. If the pointer will not lock, drag with a button held, or use the arrow keys')) + k('Shift', L('奔跑（消耗體力）', 'Sprint (uses stamina)')) + k('Space', L('跳；蹲着時是站起來', 'Jump — or stand up from a crouch')) +
    k('C', L('蹲下（再按一次站起來）：走得慢，目標小一點，槍打得準一點，矮牆擋得住你', 'Crouch (press again to stand): slower, a smaller target, a steadier aim — and a low wall hides you')) +
    k('1 2 ' + L('滾輪', 'Wheel'), L('切換武器', 'Switch weapon')) +
    k(L('左鍵', 'LMB'), L('攻擊。弓、汽油彈、磚頭：按住蓄力，放手射出', 'Attack. Bow, petrol bombs, bricks: hold to charge, release to loose or throw')) +
    k(L('右鍵', 'RMB'), L('瞄準；有盾或雨傘時是舉起來擋', 'Aim — or raise your shield or umbrella')) +
    k('R', L('裝填橡膠彈', 'Reload rubber rounds')) + k('G', L('快速投擲：步兵擲磚，火魔法師擲汽油彈', 'Quick throw: infantry bricks, fire mage petrol bombs')) +
    k('F', L('使用：上下車、操作投石機、遊繩、觸發彩蛋', 'Use: vehicles, the catapult, the rope, easter eggs')) +
    k('J', L('按住：拆除建造物（拆己方的要先拿錘子）', 'Hold: dismantle a structure (your own side\'s needs the hammer)')) +
    k('T', L('使用急救包（再按一次中止）', 'Use your medkit (press again to stop)')) +
    k('H', L('抗爭者工兵：用雪糕筒（交通錐）蓋住 15 米內的催淚彈', 'Protester engineer: cover a tear-gas canister within 15 m with a traffic cone')) +
    k('V', L('切換第一人稱／第三人稱；在車上切換車尾／車頭鏡頭，在投石機上切換機後鏡頭', 'First / third person; in a vehicle, chase / bonnet camera; on the catapult, the view from behind')) + k('K', L('按住：重新部署（可換兵種和出生點）', 'Hold: redeploy (change role or spawn point)')) +
    k('Tab', L('計分板', 'Scoreboard')) + k('M', L('大地圖', 'Full map')) + k('Esc', L('暫停', 'Pause')) + k('Alt Enter', L('全螢幕', 'Fullscreen')) + '</table>';
}
function howHTML() {
  const TH = Object.values(CFG.TOUR.hold).flat(), TV = Object.values(CFG.TOUR.t), TT = [Math.min.apply(null, TV), Math.max.apply(null, TV)], DUR = OP_ORDER.map(id => OPS[id].size[32].dur / 60), dur = Math.min.apply(null, DUR) === Math.max.apply(null, DUR) ? DUR[0] : Math.min.apply(null, DUR) + L(' 至 ', ' to ') + Math.max.apply(null, DUR);
  const att = sd => OP_ORDER.filter(id => OPS[id].att === sd), NS = OP_ORDER.map(id => OPS[id].S.length), nS = [Math.min.apply(null, NS), Math.max.apply(null, NS)], CN = '零一二三四五六七八九十', EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  return '<h3>' + L('行動模式', 'Operation mode') + '</h3>' + ul(L([
      '主頁的「開始對戰」就是行動模式。' + CN[OP_ORDER.length] + '張地圖各有一個行動：' + OP_ORDER.map(id => OPS[id].zh).join('、') + '。每個行動分三個戰場、' + CN[nS[0]] + '至' + CN[nS[1]] + '個防區。',
      '進攻方逐區進攻，防守方逐區防守。' + att('prot').map(id => OPS[id].zh).join('、') + '由抗爭者進攻；' + att('pol').map(id => OPS[id].zh).join('、') + '由警方進攻。',
      '進攻方每倒下一人，兵力減一。兵力耗盡，或防區限時（' + dur + ' 分鐘，每個行動不同）到了，這一波進攻就失敗。進攻方共有 ' + OPDEF.waves + ' 波。',
      '有兩個據點的防區，進攻方要同時佔領兩個；防守方可以奪回失守的據點。',
      '每攻下一個防區，進攻方得到增援，戰線移到下一區。畫面不會切換，也沒有人會被搬走：雙方自己走過去，或者開車；你走到新據點附近，據點才倒數 ' + CFG.OPEN.cd + ' 秒開放；開放之前，進攻方倒下不扣兵力。一波進攻失敗，雙方才重新部署。',
      '攻下全部防區，進攻方勝；擊退三波進攻，防守方勝。結局按戰況分為四種。'], [
      'PLAY on the main menu is Operation mode. Each of the ' + EN[OP_ORDER.length] + ' maps has its own operation: ' + OP_ORDER.map(id => OPS[id].enS).join(', ') + '. Each has three battlefields and ' + EN[nS[0]] + ' to ' + EN[nS[1]] + ' sectors.',
      'The attackers advance sector by sector; the defenders hold. The protesters attack in ' + att('prot').map(id => OPS[id].enS).join(' and ') + '; the police attack in ' + att('pol').map(id => OPS[id].enS).join(', ') + '.',
      'Every attacker knocked down costs one ticket. When the tickets or the sector clock (' + dur + ' minutes, depending on the operation) run out, that attack has failed. The attackers have ' + OPDEF.waves + ' attacks.',
      'In a sector with two objectives the attackers must hold both at once; the defenders can retake a lost one.',
      'Each sector taken brings the attackers reinforcements and moves the line to the next sector. Nothing cuts away and nobody is moved: both sides walk there, or drive, and the objectives open ' + CFG.OPEN.cd + ' s after you get near them; until they do, attackers knocked down cost no tickets. Only a failed attack redeploys both sides.',
      'The attackers win by taking every sector; the defenders win by repelling three attacks. There are four endings.'])) +
    '<h3>' + L('沙盒模式', 'Sandbox') + '</h3>' + ul(L([
      '戰場、陣營、天色、雙方人數都由你定。開了「停火」，雙方都不動手：可以逛街、找彩蛋、拍照。',
      '目標選「行動路線」：據點沿那張地圖的行動路線一個接一個開放，不分戰場，也沒有兵力和波次。攻方在據點內累計停留夠久（' + Math.min.apply(null, TH) + ' 至 ' + Math.max.apply(null, TH) + ' 秒，每個據點不同）就拿下，否則算守方守住。全部打完，拿得多的一方勝；打和的話，就看最後一個據點在誰手上。',
      '每個據點開放一分多鐘（' + TT[0] + ' 至 ' + TT[1] + ' 秒，據點多的地圖短一點），可以調短、調長（要停留的秒數按比例加減），或者選「不限時」：攻方拿下一個，才開下一個。',
      '換據點時畫面不會切換，也沒有人會被搬走：自己走過去，或者開車。新據點要等你走到附近，才倒數 ' + CFG.OPEN.cd + ' 秒開放（你一直不去，等一陣也會開放）；倒下的人在新據點那邊出現，按住 K 也可以重新部署過去。留在後面沒有人用的車，會改停到新基地附近。',
      '雙方都有人在佔領點內時，進度按進攻方所佔的人數比例增加。時間結束時點內仍有進攻方，會加時，最多 ' + CFG.OVERTIME + ' 秒；要停留的秒數比開放時間還長的據點，就是要打到加時才拿得下。',
      '目標選「自由混戰」：沒有據點，不計時，不計勝負。',
      '開了「彈藥體力用不完」「不會倒下」「自由建造」「停火」，或者改了據點時限的一場，不計入最佳成績。'], [
      'The battlefield, your side, the sky and the size of each side are all up to you. With Ceasefire on, nobody attacks: go for a walk, hunt for eggs, take photographs.',
      'With the objective set to "Operation route", points open one after another along that map\'s operation route — no battlefields, no tickets, no waves. The attackers take a point by spending long enough on it in total (' + Math.min.apply(null, TH) + ' to ' + Math.max.apply(null, TH) + ' s, depending on the point); otherwise the defenders keep it. After the last one, whoever has more wins; if it is level, it comes down to who holds the last point.',
      'Each point stays open for a minute or so (' + TT[0] + ' to ' + TT[1] + ' s; shorter on maps with more points). You can shorten or lengthen that (the time needed on the point scales with it), or choose "No limit": the next point opens only when the attackers take this one.',
      'Nothing cuts away and nobody is moved when the point changes: walk there, or drive. The new point opens ' + CFG.OPEN.cd + ' s after you get near it (stay away long enough and it opens anyway); anyone knocked down comes back near the new point, and holding K redeploys you there too. Vehicles left unused far behind are re-parked near the new base.',
      'While both sides are on a point, progress builds at the attackers\' share of the people there. If attackers are still on it when time runs out, play goes on for up to ' + CFG.OVERTIME + ' s; a point that asks for more seconds than it stays open can only be taken in that extra time.',
      'With the objective set to "Free-for-all" there is no point, no clock and no winner.',
      'A match played with Endless ammo and stamina, Cannot be knocked down, Build without limits or Ceasefire on, or with the time per point changed, does not count towards your best.'])) +
    '<h3>' + L('按鍵', 'Controls') + '</h3>' + keysHTML() +
    '<h3>' + L('基本規則', 'The basics') + '</h3>' + ul(L([
      '受到攻擊時，依次扣減：盾 → 防彈衣 → 頭盔 → 生命。',
      '擊中頭部傷害最高，而且不受盾和防彈衣保護。對方正面舉盾時，要繞到側面。',
      '只有防毒面具擋得住催淚煙。火，甚麼都擋不住。',
      '火與催淚煙相遇會一同消散：看到煙就擲火，看到火就放煙。',
      '水也可以滅火：水炮車的水柱沖到的火（汽油彈、燃燒的雜物）很快就熄。',
      '站在天橋或平台上，地面的火和煙傷不到你。',
      '拋物線武器會在地上顯示落點圈。',
      '按 M 開大地圖：己方沒有人開的車有車的圖示，己方的投石機有錘和扳手的圖示。'], [
      'Damage comes off in order: shield → vest → helmet → health.',
      'Head hits do the most damage and ignore shield and vest. If the shield is raised towards you, go round the side.',
      'Only a gas mask stops tear gas. Nothing stops fire.',
      'Fire and tear gas cancel each other: see gas, throw fire; see fire, use gas.',
      'Water puts out fire too: whatever the water cannon\'s jet lands on — petrol-bomb flames, burning debris — goes out quickly.',
      'On a bridge or the podium, fire and gas on the ground cannot reach you.',
      'Anything that lobs shows a landing ring on the ground.',
      'M opens the full map: your side\'s unattended vehicles carry a car icon, and your side\'s catapult a hammer and wrench.'])) +
    '<h3>' + L('工兵', 'Engineers') + '</h3>' + ul(L([
      '雙方都有工兵。按 2 拿錘子；按住右鍵選擇建造物（小鍵盤 0 換下一項）；對着地面按住左鍵建造。',
      '對着建造物按住 J 拆除。用錘子比徒手快一倍。',
      '<b>出生點</b>：倒下後可以在那裡重新部署，不必由基地出發。每隊最多兩個；建第三個時，最舊的會被取代。',
      '出生點一擊即毀；敵人在 ' + CFG.RALLY_NEAR + ' 米內時暫時不能使用。倒下後按 A／D 選擇出生點。',
      '出生點要建在己方基地與戰場之間，距離佔領點邊緣 ' + CFG.RALLY_CP.att + ' 至 ' + CFG.RALLY_MAX + ' 米。',
      '全隊兩分鐘沒有出生點，隊友工兵才會自行建一個。',
      '<b>投石機</b>：全隊只有一台。再建一台，舊的那台會自動拆除。',
      '戰線每移動一次（行動模式換防區、沙盒換據點），留在後面的工事就不再佔建造名額，離得遠的會自動清走——不用走回去拆。'], [
      'Both sides have engineers. Press 2 for the hammer; hold right click to choose what to build (Numpad 0: next item); hold left click on the ground to build.',
      'Hold J on a structure to dismantle it — twice as fast with the hammer as by hand.',
      '<b>Rally point</b>: when you go down you can redeploy there instead of at base. Two per side; a third replaces the oldest.',
      'One hit destroys a rally point, and it cannot be used while an enemy is within ' + CFG.RALLY_NEAR + ' m. When down, A / D chooses where you redeploy.',
      'A rally point must stand between your base and the fight, ' + CFG.RALLY_CP.att + ' to ' + CFG.RALLY_MAX + ' m from the edge of the objective.',
      'Teammate engineers only build one themselves after the team has gone two minutes without any.',
      '<b>Catapult</b>: one per side. Build another and the old one is dismantled for you.',
      'Each time the line moves (a new sector in an operation, a new point in the sandbox), whatever you built behind it stops counting against your limits, and anything far back is cleared away — no walking back to dismantle it.']));
}
/* ---------- 圖鑑：左邊清單，右邊是主畫面上會轉動的 3D 模型 ---------- */
/* 圖鑑的裝備：key＝對應 CFG.GEAR 的哪一項（耐久取自那裡；沒有的不計耐久）。兩個陣營各有各的頭盔和防毒面具，分開列。 */
const GEARS = [
  { id: 'helmet', key: 'helmet', side: 'prot', tx: [['黃色的工地安全帽。', '盾和防彈衣擋不住的傷害，先扣頭盔，然後才輪到生命。', '耐久用完，頭盔就掉了。'], ['A yellow construction hard hat.', 'Whatever gets past shield and vest comes off the helmet first, and only then off your health.', 'When its durability is gone, so is the helmet.']] },
  { id: 'goggles', key: '', side: 'prot', zh: '護目鏡', en: 'Goggles', tx: [['獨立的一副，不計耐久。', '頭盔掉了，護目鏡還在。'], ['A separate pair, with no durability of its own.', 'They stay on after the helmet has gone.']] },
  { id: 'mask', key: 'mask', side: 'prot', tx: [['半面罩，兩邊各一個粉紅色濾罐。', '只擋催淚煙：站在煙裡，扣的是面具的耐久，不是生命。', '耐久用完之後，催淚煙直接扣生命。'], ['A half mask with a pink filter on each side.', 'It stops tear gas and nothing else: standing in gas wears down the mask, not your health.', 'Once it is worn out, the gas comes straight off your health.']] },
  { id: 'umbrella', key: 'umbrella', side: 'prot', tx: [['拿在手上，已經擋得住正面打向身體的攻擊。', '按住右鍵撐起來：擋得更闊，連頭也擋。', '耐久很低，擋不了幾下。'], ['Just carrying it blocks hits to the body from the front.', 'Hold right click to raise it: it covers a wider arc, and your head as well.', 'It has very little durability and does not last long.']] },
  { id: 'woodShield', key: 'woodShield', side: 'prot', tx: [['幾塊木板釘成的盾。', '用法和雨傘一樣：拿着擋身體，舉起連頭也擋。'], ['A shield nailed together from a few planks.', 'It works like the umbrella: carried, it covers the body; raised, the head too.']] },
  { id: 'roadSign', key: 'roadSign', side: 'prot', tx: [['從路邊拆下來的「直行」路牌：藍底、白邊、白色箭嘴。', '工兵拿來當盾，比木盾耐用。'], ['An "ahead only" sign taken from the roadside: blue disc, white rim, white arrow.', 'The engineer carries it as a shield. It lasts longer than the wood one.']] },
  { id: 'vest', key: 'vest', side: 'prot', tx: [['擋打在身上的攻擊，擋不了頭。', '盾擋不住的，先扣防彈衣，再扣頭盔。'], ['It takes hits to the body, not to the head.', 'What the shield does not stop comes off the vest first, then the helmet.']] },
  { id: 'polHelmet', key: 'helmet', side: 'pol', tx: [['防暴頭盔，連一大片透明面罩。', '面罩是裝在頭盔上的：頭盔打掉了，面罩一併不見。'], ['A riot helmet with a large clear visor.', 'The visor is fixed to the helmet: lose the helmet and the visor goes with it.']] },
  { id: 'policeMask', key: 'policeMask', side: 'pol', tx: [['警用的全面罩，比抗爭者的耐用。', '同樣只擋催淚煙。'], ['The police full-face mask, which lasts longer than the protesters\' one.', 'It too stops tear gas and nothing else.']] },
  { id: 'bigShield', key: 'bigShield', side: 'pol', tx: [['透明的長方形防暴盾，全場最耐用。', '舉盾時正面連頭也擋得住：要繞到側面，或者用火——火甚麼都擋不住。'], ['The clear rectangular riot shield, the toughest on the field.', 'Raised, it covers the head as well from the front: go round the side, or use fire. Nothing stops fire.']] } ];
const gearName = G => G.key ? nm(GNAME, G.key) : L(G.zh, G.en);
const EGGTX = {
  statue: { at: ['大學站廣場', 'The station plaza'], how: ['警方走到像前，按住 F 三秒', 'Police: walk up and hold F for three seconds'], tx: [['示威現場常見的象徵。', '倒下之後，這一局不會再立起來。'], ['A familiar symbol at the protest sites.', 'Once it is down, it stays down for the rest of the match.']] },
  flag: { at: ['運動場中央的旗杆', 'The flagpole at midfield'], how: ['抗爭者工兵走到旗杆下，按 F', 'Protester engineer: stand at the pole and press F'], tx: [['黑底白字的旗。', '寫着「光復香港　時代革命」和英文標語。'], ['White letters on black.', 'It reads “Free Hong Kong, Revolution Now” in Chinese and English.']] },
  wreck: { at: ['暢運道天橋', 'The Cheong Wan Road flyover'], how: ['不用觸發，開局就在橋上', 'Nothing to do — it is there from the start'], tx: [['2019 年 11 月 17 日，一輛警方裝甲車駛上天橋。', '它被汽油彈擊中起火，倒車撤退。'], ['On 17 November 2019 a police armoured car drove onto the flyover.', 'Petrol bombs set it alight and it reversed away.']] },
  rope: { at: ['校園北面的 Z 座天橋', 'The Block Z footbridge, north of the campus'], how: ['抗爭者走到繩結旁，按 F', 'Protester: stand by the knot and press F'], tx: [['沿繩滑到橋下的馬路。', '只能下，不能上。', '圍城期間，有人就是這樣離開校園。'], ['Slide down the rope to the road below.', 'Down only — there is no way back up.', 'During the siege, this is how some people left the campus.']] },
  rostrum: { at: ['議事廳的主席台', 'The rostrum in the Chamber'], how: ['抗爭者工兵走到主席台前，按 F', 'Protester engineer: walk up to the rostrum and press F'], tx: [['牆上噴上「反送中」「太陽花HK」和「釋放義士」。', '區徽塗黑。', '主席桌上豎起黑底白字的橫額：沒有暴徒　祗有暴政。', '桌前掛上英屬香港旗。'], ['“反送中” (no extradition to China), “太陽花HK” (Sunflower HK) and “釋放義士” (free the arrested) are sprayed on the wall.', 'The emblem is blacked out.', 'A black banner with white characters goes up on the President\'s desk: “There are no rioters, only tyranny.”', 'The British Hong Kong flag is hung on the front of the desk.']] },
  bauhinia: { at: ['金紫荊廣場的旗杆', 'The flagpoles at Golden Bauhinia Square'], how: ['抗爭者工兵走到旗杆下，按 F', 'Protester engineer: stand at the flagpoles and press F'], tx: [['兩面旗降下來，落地，塗黑。', '東面的旗杆升起一面黑洋紫荊旗。', '2019 年 7 月 1 日凌晨，立法會示威區的旗杆上，升起過這樣一面旗。', '同日下午，據報金紫荊廣場的旗杆上也升起過一面。'], ['Both flags come down, land on the ground and are blacked out.', 'A black bauhinia flag goes up the eastern pole.', 'In the small hours of 1 July 2019, a flag like it was raised on the pole outside the Legislative Council.', 'That afternoon, another was reported on a pole at Golden Bauhinia Square.']] },
  dye: { at: ['清真寺門口', 'The mosque gate'], how: ['抗爭者工兵走近，按 F', 'Protester engineer: walk up and press F'], tx: [['水炮車的藍色水劑把寺門染藍。', '用樽裝水把它洗乾淨。', '洗過之後，這一局不會再染上。'], ['The water cannon has dyed the gate blue.', 'Wash it off with bottled water.', 'Once clean, it stays clean for the rest of the match.']] } };
function codexInfo() {
  const s = CDX.sel, en = LANG === 'en', e = en ? 1 : 0, row = (a, b) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>';
  if (s.k === 'role') { const R = ROLE[s.id], I = INFO[s.id]; return '<h3 style="color:#' + R.col.toString(16).padStart(6, '0') + '">' + L(R.zh, R.en) + '</h3><small>' + sideName(R.side) + '</small><p class="fl">' + esc(I.fl[e]) + '</p><table>' + row(L('速度', 'Speed'), R.speed + ' m/s') + row(L('武器', 'Weapons'), [R.prim, R.sec].filter(Boolean).map(w => nm(WNAME, w)).join(' ＋ ')) + row(L('裝備', 'Gear'), R.gear.map(k => nm(GNAME, k) + ' ' + CFG.GEAR[k]).concat(nm(GNAME, 'medkit') + ' ' + CFG.MED.n).join(' · ')) + '</table>' + ul(I.tip[e].map(esc)); }
  if (s.k === 'weapon') { const W = CFG.W[s.id], sec = L(' 秒', ' s');
    return '<h3>' + nm(WNAME, s.id) + '</h3><table>' + row(L('傷害', 'Damage'), W.zone ? (W.burst ? L('落地 ', '') + W.burst + L('，之後 ', ' on landing, then ') : '') + W.dot + L('／秒，持續 ', '/s for ') + W.dur + sec : W.dmg + (W.aoe ? L('（範圍 ', ' (blast ') + W.aoe + L(' 米）', ' m)') : '')) +
    row(L('對車輛', 'Against vehicles'), W.vdmg || W.vdot ? [W.vdmg ? W.vdmg + (W.zone ? L('（直接命中）', ' (direct hit)') : '') : '', W.vdot ? W.vdot + L('／秒', '/s') : ''].filter(Boolean).join(L('＋', ' + ')) : L('無效', 'No effect')) +
    row(L('間隔', 'Interval'), W.rate + sec + (W.drawT ? L('，再拉弓 ', ', then ') + W.drawT + L(' 秒', ' s to draw') : '')) + row(L('射程', 'Range'), W.range + L(' 米', ' m')) +
    (W.melee ? row(L('體力', 'Stamina'), CFG.STAM.cost[s.id] + L('／下', ' a swing')) : '') + (W.mag ? row(L('容量', 'Capacity'), W.mag + (W.reload ? L('，裝填 ', ', reload ') + W.reload + sec : '') + (W.refill ? L('，每 ', ', +1 every ') + W.refill + L(' 秒補充一發', ' s') : '')) : '') + (W.speed ? row(L('彈速', 'Velocity'), W.speed + ' m/s' + (W.arc ? L('（拋物線）', ' (lobbed)') : '')) : '') +
    row(L('使用者', 'Used by'), s.id === 'cracker' ? nm(BNAME, 'catapult') : Object.keys(ROLE).filter(r => ROLE[r].prim === s.id || ROLE[r].sec === s.id).map(r => L(ROLE[r].zh, ROLE[r].en)).join(L('、', ', '))) + '</table>' + ul(WDESC[s.id][e].map(esc)); }
  if (s.k === 'item' && s.id !== 'medkit') { const G = GEARS.find(q => q.id === s.id), who = Object.keys(ROLE).filter(r => ROLE[r].side === G.side && (!G.key || ROLE[r].gear.includes(G.key)));
    return '<h3>' + gearName(G) + '</h3><small>' + sideName(G.side) + '</small><table>' + row(L('耐久', 'Durability'), G.key ? CFG.GEAR[G.key] : '—') + row(L('使用者', 'Worn by'), who.length === ROLES_OF(G.side).length ? L('所有' + sideName(G.side) + '兵種', 'Every ' + (G.side === 'pol' ? 'police' : 'protester') + ' role') : who.map(r => L(ROLE[r].zh, ROLE[r].en)).join(L('、', ', '))) + '</table>' + ul(G.tx[e].map(esc)); }
  if (s.k === 'item') { const M = CFG.MED; return '<h3>' + nm(GNAME, s.id) + '</h3><small>' + L('所有兵種', 'Every role') + '</small><table>' + row(L('數量', 'Carried'), L('每次部署 ' + M.n + ' 個', M.n + ' per deployment')) + row(L('包紮時間', 'Time to apply'), M.t + L(' 秒', ' s')) + row(L('回復生命', 'Health restored'), M.heal) + row(L('按鍵', 'Key'), '<kbd>T</kbd>') + '</table>' +
      ul(L(['按 T 開始包紮，完成後回復生命。', '包紮時走得慢，不能攻擊、瞄準和舉盾。', '按攻擊鍵或再按 T 可以中止；中止的話，急救包不會消耗。', '重新部署後補回。'], ['Press T to start bandaging; your health comes back when it is done.', 'While bandaging you move slowly and cannot attack, aim or raise a shield.', 'Attack or press T again to stop. A kit you stop using is not used up.', 'You get a new one each time you redeploy.']).map(esc)); }
  if (s.k === 'veh') { const C = CFG.VEH[s.id], T = { taxi: [['抗爭者的車。', '車速越高，撞擊傷害越大。'], ['The protesters\' car.', 'The faster it goes, the harder it hits.']], minibus: [['十六座的紅色小巴：奶白車身，紅色車頂。', '全場最快，也最難轉彎：車速越高，彎拐得越闊。', '車頭的時速顯示器過了 ' + CFG.BEEP + ' 就嗶嗶響——乘客聽慣了，司機當它是配樂。', '沒有固定路線，沒有固定車站；想下車，自己喊一聲「有落」。'], ['The sixteen-seat red minibus: cream body, red roof.', 'The fastest thing on the map and the worst at corners: the faster it goes, the wider it turns.', 'The speed display above the windscreen beeps past ' + CFG.BEEP + ' km/h. Passengers stop hearing it; drivers treat it as music.', 'No fixed route and no fixed stops. To get off, you shout.']], van: [['警方的車，又快又重。'], ['The police van: fast and heavy.']], armour: [['警方的裝甲車。', '可以直接撞毀路障。', '怕火：燒毀時，駕駛者會一同倒下。'], ['The police armoured car.', 'It drives straight through barricades.', 'It fears fire: when it burns out, the driver goes down with it.']],
      cannon: [['警方的水炮車：又長又慢，車頂有一支水炮。', '開車的人用滑鼠指方向，按住左鍵噴水。炮塔轉得慢，要預早對準。', '水柱傷害不高，但會把人沖開、令人走不快，雨傘也擋不了多久。', '水可以滅火：汽油彈的火和燃燒的雜物，一沖就熄。', '水箱連續噴 ' + CFG.JET.tank + ' 秒就空，停下來才慢慢補回。'], ['The police water cannon: long, slow, with a monitor on the roof.', 'The driver points it with the mouse and holds left click to spray. The turret turns slowly, so lead your aim.', 'The jet does little damage, but it shoves people back and slows them, and an umbrella does not hold for long.', 'Water puts out fire: petrol-bomb flames and burning debris go out under the jet.', 'The tank lasts ' + CFG.JET.tank + ' s of spraying and refills slowly once you stop.']] }[s.id][e];
    return '<h3>' + nm(VNAME, s.id).replace(/^./, c => c.toUpperCase()) + '</h3><small>' + sideName(VSIDE[s.id]) + '</small><table>' + row(L('耐久', 'Hit points'), C.hp) + row(L('極速', 'Top speed'), Math.round(C.top * 3.6) + ' km/h') + row(L('撞擊力', 'Ramming force'), '×' + C.mul) + (s.id === 'cannon' ? row(L('水炮射程', 'Jet range'), CFG.JET.range + L(' 米', ' m')) + row(L('水炮傷害', 'Jet damage'), CFG.JET.dps + L('／秒', ' / s')) : '') + '</table>' +
      ul(T.concat(L(['對方的人會開車衝過來：聽到引擎聲就讓開路。', '車輛損毀後，殘骸會留在路上擋路。基地會補車，但每隊每 ' + CFG.VEH_RESP / 60 + ' 分鐘只補一部：同時壞了幾部，就要逐部等。', '街燈和細小的樹，車速夠快可以撞倒；大樹撞不倒。', '所有車輛都怕火。'], ['The other side drives its vehicles at you: when you hear an engine, get off the road.', 'A wrecked vehicle stays on the road as an obstacle. Base sends replacements, but only one per side every ' + CFG.VEH_RESP / 60 + ' minutes: lose several at once and they come back one at a time.', 'Street lamps and small trees go down if you hit them fast enough; big trees do not.', 'Every vehicle fears fire.'])).map(esc)); }
  if (s.k === 'barr') { const sd = s.id.startsWith('rally_') ? s.id.slice(6) : '', type = sd ? 'rally' : s.id, C = CFG.BARR[type];            // 出生點雙方都有，各佔一項（外形不同）
    return '<h3>' + nm(BNAME, type) + '</h3><small>' + sideName(sd || C.side) + L('工兵', ' engineer') + '</small><table>' + row(L('耐久', 'Hit points'), C.hp) + row(L('建造時間', 'Build time'), C.build + L(' 秒', ' s')) + row(L('上限', 'Limit'), C.team ? L('每隊 ', 'team ') + C.team : L('每人 ', 'each ') + C.cap) + row(L('阻擋', 'Blocks'), [C.blockU ? L('人', 'people') : '', C.blockV ? L('車', 'vehicles') : '', C.blockP ? L('投射物', 'projectiles') : ''].filter(Boolean).join(L('、', ', ')) || '—') + '</table>' + ul((sd ? RALLY_LOOK[sd][e] : []).concat(BDESC[type][e]).map(esc)); }
  if (s.id === 'rules') return '<h3>' + L('其他規則', 'More rules') + '</h3>' + ul(L([
      '<b>圍攻</b>：警察在十秒內被兩名不同的抗爭者擊中，之後受到的傷害增加一半。',
      '<b>重新部署</b>：倒下後約十秒重新部署，頭 ' + CFG.INVULN + ' 秒不會受傷。',
      '抗爭者的裝備較輕，普遍跑得比警察快。',
      '<b>建造物</b>：每隊最多 ' + CFG.SIDE_CAP + ' 件；每建一件要等 ' + CFG.BUILD_CD + ' 秒。',
      '徒手拆除對方的建造物要 ' + CFG.CLEAR_T + ' 秒，用錘子要 ' + CFG.HAMMER_T + ' 秒。'], [
      '<b>Ganging up</b>: an officer hit by two different protesters within ten seconds takes half as much damage again from then on.',
      '<b>Redeploying</b>: you are back about ten seconds after going down, and cannot be hurt for the first ' + CFG.INVULN + ' s.',
      'Protesters carry lighter kit and are generally faster than police.',
      '<b>Structures</b>: ' + CFG.SIDE_CAP + ' per side, with a ' + CFG.BUILD_CD + ' s wait after each one.',
      'Clearing the other side\'s structure takes ' + CFG.CLEAR_T + ' s by hand and ' + CFG.HAMMER_T + ' s with the hammer.'])) +
    '<h3>' + L('難度', 'Difficulty') + '</h3>' + ul(Object.keys(CFG.DIFF).map(d => '<b>' + L(CFG.DIFF[d].zh, CFG.DIFF[d].en) + '</b>：' + L(CFG.DIFF[d].dz, CFG.DIFF[d].de)));
  if (s.k === 'egg') { const g = EGGS.find(q => q.id === s.id), T = EGGTX[s.id], M = MAPS[g.map]; return '<h3>' + L(g.zh, g.en) + '</h3><small>' + L(M.zh, M.en) + '</small><table>' + row(L('地點', 'Where'), T.at[e]) + row(L('觸發', 'How'), T.how[e]) + '</table>' + ul(T.tx[e]); }
  return '';
}
function codexHTML(back) {
  const it = (k, id, label) => '<button class="ci' + (CDX.sel.k === k && CDX.sel.id === id ? ' on' : '') + '" data-a="cdx" data-k="' + k + '" data-v="' + id + '">' + label + '</button>';
  let h = '<div class="cl"><h2 style="margin-top:0">' + L('圖鑑', 'CODEX') + '</h2><h4>' + L('兵種', 'Roles') + '</h4>'; for (const r in ROLE) h += it('role', r, L(ROLE[r].zh, ROLE[r].en));
  h += '<h4>' + L('武器', 'Weapons') + '</h4>'; for (const w in CFG.W) h += it('weapon', w, nm(WNAME, w));
  h += '<h4>' + L('裝備', 'Gear') + '</h4>'; for (const G of GEARS) h += it('item', G.id, gearName(G) + (GEARS.some(q => q !== G && gearName(q) === gearName(G)) ? L('（', ' (') + sideName(G.side) + L('）', ')') : ''));
  h += it('item', 'medkit', nm(GNAME, 'medkit'));
  h += '<h4>' + L('載具', 'Vehicles') + '</h4>'; for (const v in CFG.VEH) h += it('veh', v, nm(VNAME, v));
  h += '<h4>' + L('建造物', 'Structures') + '</h4>'; for (const b in CFG.BARR) if (b !== 'wreck' && b !== 'rally') h += it('barr', b, nm(BNAME, b));
  for (const sd of ['prot', 'pol']) h += it('barr', 'rally_' + sd, nm(BNAME, 'rally') + L('（', ' (') + sideName(sd) + L('）', ')'));
  h += '<h4>' + L('彩蛋', 'Easter eggs') + '</h4>'; for (const e of EGGS) h += it('egg', e.id, L(e.zh, e.en));
  h += '<h4>' + L('其他', 'More') + '</h4>' + it('text', 'rules', L('其他規則', 'More rules'));
  return h + back + '</div><div class="doc" id="cdxInfo">' + codexInfo() + '</div>';
}
function uiPause(on) { if (!GS.on || GS.over) return; UI.paused = on; qualityHold(1.5); if (on) { UI.pauseT = performance.now(); uiShow('pause'); } else { uiShow(null); lockPointer(); } }
function leaveMatch() { GS.on = false; UI.paused = false; UI.res = null; GS.hostile = false; clearMatch(); hideAids(); BLD.open = false; UI.wheelDirty = true; setCls($('wheel'), 'hide', true); }
/* 新一場開始：清走上一場留在介面上的東西——中途離開的話，受傷的紅邊、催淚煙的矇矓、畫面中央的提示可能還未消退 */
function uiNewMatch() { UI.paused = false; UI.res = null; UI.bigmap = false; UI.lastHit = null; UI.selfDown = false; UI.medHint = false; UI.vig = UI.gas = UI.hitT = UI.toastT = UI.noStam = 0; UI.gainT = UI.gainSum = UI.gainShow = 0; $('gain').lastChild.textContent = ''; setTxt($('gain').firstChild, ''); $('toast').style.opacity = 0; }
function startMatch(train) {
  const S = UI.sel, o = SAVE.opt; storeSave(); audioInit(); lockPointer(); $('fade').classList.add('on'); $('fade').textContent = L('部署中…', 'DEPLOYING…'); uiNewMatch();
  setTimeout(() => { if (train) newMatch('train', ROLE[S.role].side, S.role, { diff: 'normal' }); else newMatch(S.map, S.side, S.role, { diff: o.diff, sb: { goal: o.sbGoal, sky: o.sbSky, pace: o.sbPace, size: { prot: o.sbProt, pol: o.sbPol }, ammo: o.sbAmmo, god: o.sbGod, build: o.sbBuild, calm: o.sbCalm, veh: o.sbVeh } });
    $('feed').innerHTML = ''; $('log').innerHTML = ''; BLD.sel = null; BLD.spot = null; BLD.open = false; UI.wheelDirty = true; UI.deadDirty = true; uiShow(null); prewarm(); $('fade').classList.remove('on');
    const M = GS.map, say = (t, c) => logMsg(t, c, 12000);          /* 開場的幾句一起出現，留久一點才讀得完 */
    if (train) { toast(L('訓練場', 'TRAINING GROUND'), L('這裡不計分', 'Nothing here is scored')); say(L('按住 K：換兵種　N：召來會還擊的對手　Tab：按鍵表', 'Hold K: change role  N: bring in opponents who fight back  Tab: controls'), 'good'); say(INFO[PL.role].tip[LANG === 'en' ? 1 : 0][0]); return; }
    const T = GS.tour, A = GS.D.attacker; toast(L(M.zh, M.en), M.date + ' · ' + L(M.placeZh, M.placeEn)); say(L(M.briefZh, M.briefEn), 'warn');
    if (!T) say(L('自由混戰：不計時，不計勝負。想走的時候按 Esc 離開。', 'Free-for-all: no clock and no winner. Press Esc when you want to leave.'), 'good');
    else { const n = GS.D.cps.length, lim = isFinite(GS.tLeft) ? Math.round(GS.tLeft) : 0;
      say(lim ? L('目標：沿路' + cnNum(n) + '個據點逐個開放，每個 ' + lim + ' 秒；佔得多的一方勝。', 'Goal: ' + n + ' points along the route open one after another, ' + lim + ' s each; whoever takes more wins.') : L('目標：沿路' + cnNum(n) + '個據點逐個開放，不限時——' + sideName(A) + '拿下一個，才開下一個。', 'Goal: ' + n + ' points along the route, no time limit — the next opens only when the ' + sideName(A).toLowerCase() + ' take this one.'), 'good');
      say(L(sideName(A) + '在據點內停留夠久（看上方的進度條）就拿下' + (lim ? '，否則算' + sideName(other(A)) + '守住。' : '。') + '換據點時沒有人會被搬走：自己走過去，或者開車。', 'The ' + sideName(A).toLowerCase() + ' take a point by staying on it long enough (watch the bar at the top)' + (lim ? '; otherwise the ' + sideName(other(A)).toLowerCase() + ' keep it. ' : '. ') + 'Nobody is moved when the point changes: walk there, or drive.'), 'good'); }
    if (GS.sb.calm) say(L('停火：雙方都不動手。', 'Ceasefire: nobody attacks.'), 'good');
    say(INFO[PL.role].tip[LANG === 'en' ? 1 : 0][0]); }, 60);
}
function initUI() {
  opUse(SAVE.opt.opMap);
  $('scr').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v, S = UI.sel, o = SAVE.opt; audioInit(); sfx('ui', 0, 0, 0.6, true);
    if (a === 'fs') { fsSet(!UI.fsWant); return; }
    if (a === 'go') { if (v === 'op' && !GS.on && (!WD.map || WD.map.id !== OPDEF.map || G3.mood !== MOOD[OPDEF.mood0])) { buildWorld(MAPS[OPDEF.map]); applyMood(OPDEF.mood0); FX.n = 0; qualityHold(3); } else if (v === 'sandbox' && !GS.on && (!WD.map || WD.map.id !== S.map || G3.mood !== MOOD[S.map])) menuWorld(S.map); uiShow(v); } else if (a === 'lang') { LANG = o.lang = LANG === 'en' ? 'zh' : 'en'; document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-Hant-HK'; storeSave(); uiShow(UI.screen); }
    else if (a === 'map') { S.map = v; if (!GS.on) menuWorld(v); uiShow('sandbox'); } else if (a === 'opsel') { o.opMap = v; storeSave(); opUse(v); if (!GS.on) { buildWorld(MAPS[OPDEF.map]); applyMood(OPDEF.mood0); FX.n = 0; qualityHold(3); } uiShow('op'); } else if (a === 'side') { S.side = v; uiShow(UI.screen); } else if (a === 'role') { S.role = v; uiShow(UI.screen); }
    else if (a === 'opt') { const k = b.dataset.k; o[k] = b.dataset.num ? +v : v === 't' ? !o[k] : v === '0' ? false : v === '1' ? true : v; storeSave(); if (k === 'gfx') applyQuality(); uiShow(UI.screen); }
    else if (a === 'cdx') { CDX.sel = { k: b.dataset.k, id: v }; $('scr').querySelectorAll('.ci').forEach(q => q.classList.toggle('on', q === b)); $('cdxInfo').innerHTML = codexInfo(); }
    else if (a === 'start') fsThen(() => startMatch(false)); else if (a === 'startop') fsThen(startOp); else if (a === 'train') fsThen(() => startMatch(true)); else if (a === 'resume') fsThen(() => uiPause(false));
    else if (a === 'restart') { const tr = isTrain(), op = !!GS.op || !!(UI.res && UI.res.op); if (!tr) { if (!op) S.map = GS.id; S.side = GS.side; } S.role = PL.role; fsThen(() => { if (op) startOp(); else startMatch(tr); }); }
    else if (a === 'swap') { const op = !!(UI.res && UI.res.op); if (!op) S.map = GS.id; S.side = other(GS.side); S.role = ROLES_OF(S.side)[0]; leaveMatch(); if (op) { buildWorld(MAPS[OPDEF.map]); applyMood(OPDEF.mood0); FX.n = 0; qualityHold(3); uiShow('op'); } else { menuWorld(S.map); uiShow('sandbox'); } }
    else if (a === 'quit') { const id = GS.id === 'train' ? S.map : GS.id; leaveMatch(); menuWorld(MAPS[id] && !MAPS[id].hidden ? id : playMaps()[0].id); uiShow('main'); }
    else if (a === 'wipe') { if (b.dataset.sure) { try { localStorage.removeItem(SAVE_KEY); } catch (e2) {} location.reload(); } else { b.dataset.sure = 1; b.textContent = L('再按一次確認', 'Click again to confirm'); } } });
  $('scr').addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; SAVE.opt[k] = +e.target.value; e.target.nextElementSibling.textContent = e.target.value; if (k === 'vol') audioVol(); storeSave(); });
}
function menuWorld(id) { buildWorld(MAPS[id]); applyMood(id); FX.n = 0; qualityHold(3); }
