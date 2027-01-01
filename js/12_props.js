/* ==========================================================================
   1c. 手工地標與彩蛋物件：立法會議事廳、清真寺、民主女神像、被焚裝甲車……
   位置取自真實座標；造型為低多邊形示意。
   ========================================================================== */
/* 一段牆：畫出來並登記碰撞。gaps = [[由 a 起計的起點, 終點], ...]（米） */
function wallRun(b, ax, az, bx, bz, h, th, col, gaps, y0) {
  const L = hyp(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, yaw = Math.atan2(-dz, dx); y0 = y0 || 0;
  let s = 0; const cuts = (gaps || []).slice().sort((p, q) => p[0] - q[0]).concat([[L, L]]);
  for (const g of cuts) {
    const e = Math.min(L, g[0]);
    if (e - s > 0.3) { const m = (s + e) / 2, cx = ax + dx * m, cz = az + dz * m; b.box(cx, y0 + h / 2, cz, e - s, h, th, yaw, col); setSlabBox(cx, cz, e - s, th, yaw, y0, y0 + h, e - s, Math.max(1.05, th)); }
    if (g[0] < L && h > 3.6) { const m = (g[0] + Math.min(L, g[1])) / 2, cx = ax + dx * m, cz = az + dz * m; b.box(cx, y0 + 3.3 + (h - 3.3) / 2, cz, Math.min(L, g[1]) - g[0], h - 3.3, th, yaw, col); }   // 門楣
    s = Math.max(s, g[1]);
  }
}
/* 沙包牆：由 (x0, z0) 到 (x1, z1)，高 h。每一個沙包都是中間鼓、兩頭車了線壓扁的布袋，像砌磚一樣一行一行錯開；每個佔 BAGV 個頂點，牆心在最後。碰撞是一道實牆 */
const BAGV = 40, BAGC = [0xb9a77e, 0xa99569, 0xc4b48d, 0x9f8f68, 0xb3a27a, 0xad9f7d], BAGR = [[-1, 0.7, 0, 0.92], [-0.74, 0.95, 0.88, 0.5], [0, 1, 1, 0], [0.74, 0.95, 0.88, -0.5], [1, 0.7, 0, -0.92]];
function sandbag(b, x, y, z, a, l, w, h, roll, col) {
  const c = Math.cos(a), s = Math.sin(a), v0 = b.v, q = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (const [t, kw, kh, e] of BAGR) for (let k = 0; k < 8; k++) { const th = (k + 0.5) / 8 * TAU, cu = q(Math.cos(th), 0.75), cv = q(Math.sin(th), 0.75), u = cu * kw * w / 2, v = cv * kh * h / 2 - (t ? 0 : 0.008) + u * roll, d = t * l / 2, r = Math.sqrt(1 - e * e), n = hyp(cu / w, cv / h) || 1, nu = cu / w / n * r, g = (0.74 + 0.3 * (cv * kh * 0.5 + 0.5)) * (t * t === 1 ? 0.84 : 1);
    b.vert(x + c * d - s * u, y + v, z + s * d + c * u, -c * e - s * nu, cv / h / n * r, -s * e + c * nu, [col[0] * g, col[1] * g, col[2] * g]); }
  for (let j = 0; j < 4; j++) for (let k = 0; k < 8; k++) { const i = v0 + j * 8, m = (k + 1) % 8; b.quad(i + k, i + 8 + k, i + 8 + m, i + m); }
}
function sandbags(b, x0, z0, x1, z1, h, y0) {
  y0 = y0 || 0; const l = hyp(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, a = Math.atan2(uz, ux), n = Math.max(2, Math.round(l / 0.6)), p = l / n, m = Math.max(2, Math.round(h / 0.19)), lh = h / m, r = mulberry(((x0 * 13 + z0 * 7 + l) * 10) | 0), C = BAGC.map(lin);
  for (let k = 0; k < m; k++) for (let i = 0, odd = k & 1; i < n + odd; i++) { const end = odd && (i === 0 || i === n), at = odd ? (i === 0 ? p * 0.27 : i === n ? l - p * 0.27 : i * p) : (i + 0.5) * p, side = (r() - 0.5) * 0.05; sandbag(b, x0 + ux * at - uz * side, y0 + (k + 0.5) * lh + (r() - 0.5) * 0.014, z0 + uz * at + ux * side, a + (r() - 0.5) * 0.13, (end ? p * 0.56 : p * 1.06) * (0.97 + r() * 0.07), 0.44 + r() * 0.06 + (m - k) * 0.012, lh * 1.24, (r() - 0.5) * 0.1, C[(r() * 6) | 0]); }
  const yaw = -a, x = (x0 + x1) / 2, z = (z0 + z1) / 2; b.box(x, y0 + (h - 0.1) / 2, z, l - 0.3, h - 0.1, 0.26, yaw, lin(0x6f6246)); setSlabBox(x, z, l, 0.5, yaw, y0, y0 + h, l, 1.05);
}
/* 旗上的毛筆字：Yuji Syuku 的子集（fonts/HKBrush.woff2，只有「光復香港時代革命」八個字；SIL OFL 1.1，授權全文見 licenses/YujiSyuku-OFL.txt）。
   瀏覽器要用到才會下載網頁字體：開機時先叫它載入，載入後把已經畫好的旗重畫一次。 */
const FLAG_CJK = '"HKBrush","Kaiti TC","BiauKai","DFKai-SB","STKaiti","KaiTi","PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif';
const FLAGFONT = { ok: false, wait: [] };
function flagFontInit() {
  try { if (!document.fonts || !document.fonts.load) return;
    document.fonts.load('100px "HKBrush"', '光復香港時代革命').then(() => { FLAGFONT.ok = true; const q = FLAGFONT.wait; FLAGFONT.wait = []; for (const f of q) { try { f(); } catch (e) {} } }, () => {}); } catch (e) {}
}
/* 黑洋紫荊旗：黑底，洋紫荊五片花瓣——三片白的帶灰邊、破洞和缺口，兩片已經枯萎，沒有星。
   圖樣原作 Jacky CTensd，向量圖 Mrmw，以 CC BY-SA 4.0 授權（Wikimedia Commons），這裡照原圖重畫。
   座標以旗面正中為原點，旗高＝1000：petal 白花瓣、edge [屬於哪一片, 灰邊…]、dry 枯萎的花瓣、core 它們的深色部分、hole 透出底色的地方 */
const BLACK_BAUHINIA = {
  petal: [[-260,-124,-264,-110,-266,-81,-265,-49,-260,-28,-252,-13,-232,14,-209,37,-188,52,-169,62,-153,68,-136,71,-113,70,-98,67,-71,60,-47,49,-23,35,-23,32,-26,31,-60,38,-73,39,-88,39,-112,34,-129,25,-147,11,-155,3,-155,1,-153,1,-133,16,-118,26,-105,31,-90,34,-70,35,-53,32,-34,27,-29,24,-28,22,-30,21,-47,21,-56,20,-69,13,-83,1,-90,-7,-95,-16,-111,-54,-119,-69,-130,-84,-143,-96,-150,-99,-156,-100,-162,-100,-174,-97,-186,-96,-208,-97,-220,-101,-230,-106,-253,-127,-256,-127], [1,26,-1,25,-3,27,-3,46,-5,56,-13,66,-26,77,-41,84,-54,87,-63,88,-94,88,-103,89,-114,93,-128,101,-147,119,-159,136,-166,151,-170,174,-173,181,-181,191,-192,202,-198,206,-205,209,-219,208,-222,210,-223,212,-204,226,-181,237,-162,242,-137,244,-107,240,-80,233,-54,222,-32,207,-21,195,-21,194,-27,192,-29,188,-25,179,-21,174,-17,172,-11,172,-5,177,-3,177,7,156,14,133,18,112,19,76,17,60,10,40,8,40,7,46,7,67,5,83,0,96,-10,116,-22,133,-33,143,-49,151,-58,151,-17,110,-9,100,-2,88,3,75,6,56,5,38], [55,-280,29,-280,12,-277,-8,-268,-29,-254,-49,-237,-68,-216,-83,-194,-94,-166,-98,-151,-100,-134,-101,-117,-98,-96,-91,-76,-83,-58,-69,-35,-49,-14,-37,-3,-30,2,-28,1,-28,-2,-48,-33,-53,-48,-56,-65,-56,-78,-56,-90,-52,-113,-48,-124,-43,-131,-43,-129,-49,-108,-50,-100,-49,-68,-45,-47,-39,-29,-28,-8,-22,-1,-20,-3,-21,-9,-29,-31,-31,-43,-30,-53,-27,-60,-20,-71,-7,-85,5,-94,20,-102,29,-110,32,-117,33,-127,46,-143,54,-159,55,-171,54,-179,52,-184,43,-194,40,-204,44,-224,41,-237,41,-248,47,-261,48,-268,56,-277,56,-279]],
  edge: [[1, [20,93,19,92,19,93,16,95,10,110,-3,133,-18,153,-34,171,-39,184,-46,195,-57,206,-66,214,-88,225,-112,233,-129,236,-145,237,-166,237,-176,235,-178,237,-180,237,-179,239,-169,243,-147,246,-130,246,-104,242,-90,238,-69,231,-47,220,-34,212,-26,205,-19,197,-20,193,-27,188,-22,178,-18,175,-15,174,-7,179,-2,179,7,161,12,149,17,130,21,102]], [2, [41,-202,41,-200,38,-198,36,-158,33,-146,30,-141,17,-132,6,-122,-15,-95,-24,-79,-30,-64,-31,-58,-28,-57,-29,-54,-26,-56,-18,-70,-5,-84,4,-90,22,-100,31,-108,35,-116,35,-125,47,-140,55,-153,58,-163,56,-180,54,-184,47,-193,43,-200], [48,-267,48,-266,45,-265,40,-259,32,-245,37,-227,38,-211,41,-210,41,-208,44,-210,47,-222,43,-245,44,-249,50,-262,50,-266]]],
  dry: [[2,-17,3,-13,6,-11,45,-24,56,-26,65,-19,84,-17,102,-9,107,-7,112,-7,115,-9,121,-19,125,-21,129,-22,135,-20,141,-10,145,-10,149,-15,154,-24,155,-25,168,-24,174,-21,179,-20,188,-11,196,-7,217,-10,225,-18,229,-19,236,-18,251,-10,260,-7,265,-7,266,-8,265,-10,254,-25,249,-42,250,-45,244,-57,236,-68,217,-81,207,-85,194,-86,167,-81,155,-81,145,-83,124,-91,102,-94,86,-94,69,-91,58,-87,36,-76,26,-66,16,-49,6,-31], [27,17,25,20,26,23,41,27,45,31,48,39,51,49,52,70,49,79,43,91,42,97,42,108,43,119,47,131,54,144,54,166,57,176,61,181,65,184,84,188,94,198,103,212,117,243,123,254,130,275,132,279,135,280,137,276,135,239,141,206,141,188,137,172,122,139,117,133,106,127,102,123,101,118,102,110,111,86,110,76,107,72,102,68,90,62,82,55,74,53,71,50,58,34,51,27,37,19,30,17]],
  core: [[22,-19,22,-18,24,-17,45,-25,67,-27,82,-27,96,-23,104,-23,119,-26,129,-31,136,-33,161,-36,169,-34,177,-27,189,-23,204,-25,217,-29,229,-29,236,-25,251,-14,262,-9,264,-9,254,-25,249,-43,239,-53,222,-62,207,-62,177,-56,166,-55,154,-59,131,-71,114,-75,105,-77,90,-76,72,-69,54,-54], [50,38,49,40,52,44,58,65,59,72,58,117,61,133,66,147,65,161,70,166,94,179,104,190,113,207,117,222,119,236,122,238,123,234,122,207,120,195,116,181,109,163,87,126,79,106,73,89,71,64,68,54,59,44,53,39]],
  hole: [[11,-210,15,-209,19,-206,19,-201,16,-197,16,-197,14,-198,10,-204,10,-208], [24,-211,26,-212,29,-212,31,-211,33,-208,32,-204,30,-203,25,-205,23,-209], [21,-241,24,-241,27,-240,28,-238,30,-235,29,-229,28,-226,27,-224,22,-221,20,-221,17,-224,15,-227,15,-230,15,-234,17,-238]] };
/* 把一圈點畫成路徑：轉角小的地方順滑，尖角保留。k＝放大多少倍，rot＝轉多少 */
function petalPath(g, a, k, rot) {
  const n = a.length / 2, c = Math.cos(rot || 0) * k, s = Math.sin(rot || 0) * k, P = i => { const j = ((i % n) + n) % n * 2; return [a[j] * c - a[j + 1] * s, a[j] * s + a[j + 1] * c]; }; g.beginPath();
  for (let i = 0; i < n; i++) { const p = P(i - 1), q = P(i), r = P(i + 1), t = Math.abs(angDiff(Math.atan2(r[1] - q[1], r[0] - q[0]), Math.atan2(q[1] - p[1], q[0] - p[0]))), m = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; if (!i) g.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); if (t < 0.75) g.quadraticCurveTo(q[0], q[1], m[0], m[1]); else { g.lineTo(q[0], q[1]); g.lineTo(m[0], m[1]); } }
  g.closePath();
}
function flagTex(kind) {
  /* 光時旗的真實排版：黑底白字，三行——「光復香港」／FREE HONG KONG · REVOLUTION NOW（一行）／「時代革命」。
     中文用毛筆字（載入前先用系統字體畫，載入後重畫），四個字平均分佈在整面旗的闊度上；英文是壓窄的粗黑體，闊度與中文對齊。 */
  if (kind === 'slogan') { const W = 1024, H = 640, draw = (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const fs = Math.round(h * 0.33); g.font = fs + 'px ' + FLAG_CJK; g.lineWidth = fs * 0.024;                 // 描邊把筆畫稍為加粗，接近真旗的濃墨
      [['光復香港', 0.262], ['時代革命', 0.711]].forEach(r => { for (let k = 0; k < 4; k++) { const x = w * (0.166 + 0.2227 * k), y = h * r[1]; g.strokeText(r[0][k], x, y); g.fillText(r[0][k], x, y); } });
      const t = 'FREE HONG KONG · REVOLUTION NOW'; g.font = '700 ' + Math.round(h * 0.098) + 'px "Arial Narrow","Helvetica Neue","Arial",sans-serif'; const m = g.measureText(t).width || 1;
      g.save(); g.translate(w / 2, h * 0.493); g.scale(w * 0.885 / m, 1); g.lineWidth = h * 0.0026; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); };
    const tx = canvasTex(W, H, draw); if (!FLAGFONT.ok) FLAGFONT.wait.push(() => { draw(tx.image.getContext('2d'), W, H); tx.needsUpdate = true; }); return tx; }
  /* 英屬香港旗（龍獅旗，1959–1997）：藍船旗 + 白色圓底的香港盾徽。盾徽按原圖的構成簡化：紅頂白盾（兩艘帆船、海浪、海軍冠）、左獅右龍、盾上持珠小獅、綠島與「HONG KONG」飾帶 */
  if (kind === 'ensign') return canvasTex(1024, 512, (g, w, h) => {
    const BLUE = '#012169', RED = '#C8102E', WHITE = '#ffffff', GOLD = '#d9a520', GOLD2 = '#a87812'; g.fillStyle = BLUE; g.fillRect(0, 0, w, h);
    const cw = w / 2, ch = h / 2; g.save(); g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
    g.lineCap = 'butt'; g.strokeStyle = WHITE; g.lineWidth = ch / 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(cw, ch); g.moveTo(cw, 0); g.lineTo(0, ch); g.stroke();
    g.strokeStyle = RED; g.lineWidth = ch / 15;                                   // 聖派翠克斜十字：四臂各向同一旋向偏移（米字旗的「風車」）
    for (const c of [[0, 0], [cw, 0], [cw, ch], [0, ch]]) { const dx = c[0] - cw / 2, dz = c[1] - ch / 2, l = Math.hypot(dx, dz), ox = dz / l * ch / 30, oz = -dx / l * ch / 30; g.beginPath(); g.moveTo(cw / 2 + ox, ch / 2 + oz); g.lineTo(c[0] + ox + dx * 0.1, c[1] + oz + dz * 0.1); g.stroke(); }
    g.fillStyle = WHITE; g.fillRect(0, ch / 2 - ch / 6, cw, ch / 3); g.fillRect(cw / 2 - ch / 6, 0, ch / 3, ch); g.fillStyle = RED; g.fillRect(0, ch / 2 - ch / 10, cw, ch / 5); g.fillRect(cw / 2 - ch / 10, 0, ch / 5, ch); g.restore();
    const cx = w * 0.75, cy = h * 0.5, R = h * 0.27; g.fillStyle = WHITE; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    const el = (x, y, rx, ry, rot, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(cx + x, cy + y, rx, ry, rot || 0, 0, 7); g.fill(); };
    el(0, 96, 92, 22, 0, '#3f8f3a'); el(0, 104, 70, 14, 0, '#2f7a2c');                                                     // 綠島
    g.fillStyle = '#fbf3d6'; g.strokeStyle = GOLD2; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 74, cy + 100); g.quadraticCurveTo(cx, cy + 124, cx + 74, cy + 100); g.lineTo(cx + 70, cy + 120); g.quadraticCurveTo(cx, cy + 144, cx - 70, cy + 120); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = RED; g.font = '900 17px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HONG KONG', cx, cy + 122);
    // 盾
    const sx = cx - 40, sy = cy - 34, sw = 80, sh = 96; g.save(); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + sw, sy); g.lineTo(sx + sw, sy + sh * 0.55); g.quadraticCurveTo(sx + sw, sy + sh * 0.9, cx, sy + sh); g.quadraticCurveTo(sx, sy + sh * 0.9, sx, sy + sh * 0.55); g.closePath(); g.clip();
    g.fillStyle = '#ffffff'; g.fillRect(sx, sy, sw, sh); g.fillStyle = RED; g.fillRect(sx, sy, sw, 30); for (let k = 0; k < 4; k++) g.fillRect(sx + 4 + k * 20, sy + 30, 10, 7);      // 紅色城垛形頂
    g.fillStyle = GOLD; g.fillRect(cx - 14, sy + 12, 28, 9); for (let k = 0; k < 3; k++) g.fillRect(cx - 14 + k * 11, sy + 5, 6, 8);                                                       // 海軍冠
    g.strokeStyle = '#1f5fb0'; g.lineWidth = 4; for (let r = 0; r < 2; r++) { g.beginPath(); for (let x = 0; x <= sw; x += 4) { const yy = sy + 74 + r * 10 + Math.sin(x * 0.45) * 2.5; if (x === 0) g.moveTo(sx + x, yy); else g.lineTo(sx + x, yy); } g.stroke(); }   // 海浪
    for (const jx of [-17, 17]) { g.fillStyle = '#7a4a1e'; g.beginPath(); g.moveTo(cx + jx - 13, sy + 64); g.lineTo(cx + jx + 13, sy + 64); g.lineTo(cx + jx + 9, sy + 71); g.lineTo(cx + jx - 9, sy + 71); g.closePath(); g.fill();   // 兩艘帆船
      g.fillStyle = '#c9762b'; g.fillRect(cx + jx - 9, sy + 45, 7, 18); g.fillRect(cx + jx + 1, sy + 42, 8, 21); }
    g.restore(); g.strokeStyle = '#5a4a1c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + sw, sy); g.lineTo(sx + sw, sy + sh * 0.55); g.quadraticCurveTo(sx + sw, sy + sh * 0.9, cx, sy + sh); g.quadraticCurveTo(sx, sy + sh * 0.9, sx, sy + sh * 0.55); g.closePath(); g.stroke();
    // 盾上：飾環 + 持珠小獅
    g.fillStyle = '#1f5fb0'; g.fillRect(cx - 20, sy - 9, 40, 7); g.fillStyle = WHITE; for (let k = 0; k < 3; k++) g.fillRect(cx - 14 + k * 13, sy - 9, 6, 7);
    el(-2, -62, 15, 11, 0, GOLD); el(11, -72, 9, 9, 0, GOLD); el(-17, -68, 4, 9, 0.6, GOLD); el(22, -58, 5, 5, 0, '#f4f2ea'); g.fillStyle = RED; g.fillRect(cx + 5, cy - 86, 12, 5);
    // 左：戴冠金獅（直立）
    el(-66, 22, 15, 34, -0.16, GOLD); el(-60, -22, 14, 14, 0, GOLD); el(-66, -18, 17, 15, 0, GOLD2); el(-58, -24, 11, 11, 0, GOLD); g.fillStyle = RED; g.fillRect(cx - 70, cy - 44, 22, 7); g.fillStyle = GOLD; for (let k = 0; k < 3; k++) g.fillRect(cx - 70 + k * 8, cy - 50, 5, 7);
    g.strokeStyle = GOLD; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 60, cy + 4); g.lineTo(cx - 42, cy - 6); g.moveTo(cx - 62, cy + 20); g.lineTo(cx - 43, cy + 22); g.moveTo(cx - 70, cy + 50); g.lineTo(cx - 76, cy + 84); g.moveTo(cx - 60, cy + 52); g.lineTo(cx - 52, cy + 84); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 78, cy + 40); g.quadraticCurveTo(cx - 104, cy + 30, cx - 96, cy - 2); g.stroke(); el(-96, -6, 6, 8, 0, GOLD);
    // 右：金龍（直立）
    g.strokeStyle = GOLD; g.lineWidth = 17; g.beginPath(); g.moveTo(cx + 56, cy - 24); g.bezierCurveTo(cx + 84, cy - 6, cx + 50, cy + 30, cx + 70, cy + 62); g.stroke();
    g.lineWidth = 8; g.beginPath(); g.moveTo(cx + 70, cy + 62); g.bezierCurveTo(cx + 84, cy + 84, cx + 104, cy + 66, cx + 98, cy + 42); g.stroke();
    g.lineWidth = 8; g.beginPath(); g.moveTo(cx + 62, cy - 2); g.lineTo(cx + 43, cy - 10); g.moveTo(cx + 60, cy + 18); g.lineTo(cx + 43, cy + 20); g.moveTo(cx + 62, cy + 54); g.lineTo(cx + 52, cy + 84); g.moveTo(cx + 74, cy + 56); g.lineTo(cx + 80, cy + 84); g.stroke();
    el(52, -34, 15, 10, -0.5, GOLD); el(40, -44, 9, 5, -0.5, GOLD); el(58, -46, 4, 9, 0.5, GOLD2); el(66, -40, 4, 9, 0.9, GOLD2); g.fillStyle = RED; g.fillRect(cx + 30, cy - 42, 9, 3);
    g.strokeStyle = GOLD2; g.lineWidth = 2; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(cx + 64 + Math.sin(k * 0.9) * 6, cy - 8 + k * 12, 7, 0.3, 2.6); g.stroke(); } });
  /* 議事廳牆上的噴字：按當晚的報道，主席台後面的牆上噴了「反送中」「太陽花HK」，會議廳內還有「釋放義士」 */
  if (kind === 'spray') return canvasTex(1024, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(16,16,18,.94)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(10,10,10,.7)'; g.shadowBlur = 10;
    const kai = '"Kaiti TC","Kaiti SC","DFKai-SB","BiauKai",KaiTi,"Noto Serif CJK HK","PingFang HK",serif', put = (t, x, y, px, rot, mw) => { g.save(); g.translate(x, y); g.rotate(rot); g.font = '700 ' + px + 'px ' + kai; g.fillText(t, 0, 0, mw); g.restore(); };
    put('反送中', w * 0.17, h * 0.4, 112, -0.05, 300); put('太陽花HK', w * 0.81, h * 0.42, 92, 0.04, 340); put('釋放義士', w * 0.105, h * 0.86, 50, 0.03, 210); g.shadowBlur = 0;
    for (let i = 0; i < 12; i++) { const x = (i < 6 ? 40 : w * 0.66) + hash2(i, 3) * w * 0.3; g.fillRect(x, h * 0.56 + hash2(3, i) * 16, 5, 14 + hash2(i, i) * 40); } });
  /* 豎在主席桌上的橫額：黑布白字 */
  if (kind === 'banner') return canvasTex(1024, 160, (g, w, h) => { g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1efe8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 104px "PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif'; g.fillText('沒有暴徒　祗有暴政', w / 2, h / 2 + 4, w - 60); });
  if (kind === 'emblem') return canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#c8102e'; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill(); g.strokeStyle = '#f4f2ea'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 100, 0, 7); g.stroke();
    g.fillStyle = '#f4f2ea'; for (let k = 0; k < 5; k++) { g.save(); g.translate(128, 128); g.rotate(k * TAU / 5); g.beginPath(); g.ellipse(0, -44, 21, 44, 0.35, 0, 7); g.fill(); g.restore(); } });
  /* 金紫荊廣場的旗：國旗、區旗、黑洋紫荊旗，以及塗黑之後攤在地上的樣子 */
  if (kind === 'prc') return canvasTex(768, 512, (g, w, h) => { g.fillStyle = '#de2910'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffde00'; const u = w / 30;
    const star = (cx, cy, r, rot) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = rot + k * Math.PI / 5, rr = k % 2 ? r * 0.382 : r; g.lineTo(cx + Math.sin(a) * rr, cy - Math.cos(a) * rr); } g.closePath(); g.fill(); };
    star(5 * u, 5 * u, 3 * u, 0); for (const q of [[10, 2], [12, 4], [12, 7], [10, 9]]) star(q[0] * u, q[1] * u, u, Math.atan2(5 - q[0], q[1] - 5)); });
  if (kind === 'hksar') return canvasTex(768, 512, (g, w, h) => { const k = h / 1000, red = '#de2910'; g.fillStyle = red; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2);          // 五片一樣的花瓣，各有一條花蕊和一顆星
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5, c = Math.cos(a), s = Math.sin(a), x = (-190 * c + 42 * s) * k, y = (-190 * s - 42 * c) * k; petalPath(g, BLACK_BAUHINIA.petal[0], k, a); g.fillStyle = '#fff'; g.fill();
      g.fillStyle = red; g.beginPath(); for (let q = 0; q < 10; q++) { const b = a + 3.36 + q * Math.PI / 5, r = (q % 2 ? 0.382 : 1) * 25 * k; g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } g.fill(); } });
  if (kind === 'blackbauhinia') return canvasTex(768, 512, (g, w, h) => { const k = h / 1000, B = BLACK_BAUHINIA, put = (a, c) => { petalPath(g, a, k); g.fillStyle = c; g.fill(); }; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2);
    for (const a of B.petal) put(a, '#fff'); for (const e of B.edge) { g.save(); petalPath(g, B.petal[e[0]], k); g.clip(); for (const a of e.slice(1)) put(a, '#a0a0a0'); g.restore(); }
    for (const a of B.dry) put(a, '#a0a0a0'); for (const a of B.core) put(a, '#505050'); for (const a of B.hole) put(a, '#000'); });
  if (kind === 'daubed') return canvasTex(384, 256, (g, w, h) => { g.fillStyle = '#de2910'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0d0d0e'; g.lineCap = 'round'; g.lineWidth = 44;
    for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(-10 + hash2(k, 1) * 44, 12 + k * 30 + hash2(k, 2) * 8); g.lineTo(w + 10 - hash2(k, 3) * 44, 8 + k * 30 + hash2(k, 4) * 14); g.stroke(); } });
  return null;
}
function texQuad(tex, w, h, opts) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial(Object.assign({ map: tex, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, opts || {}))); m.userData.own = true; return m; }

/* 連儂牆在哪一條天橋：落地那一端最接近「議事廳圓心向西 52 米、向南 133 米」（政總東翼前地旁邊）的一條。沒有就回傳 null */
function lennonDeck(M) {
  const cp = M.design && M.design.props ? M.design.props.find(q => q.t === 'legco') : null; if (!cp) return null; let best = null, bd = 40;
  for (const d of M.decks) { const m = d.p.length; if (m < 6 || d.p[m - 1] > 0.3) continue; const e = hyp(d.p[m - 3] - (cp.x - 52), d.p[m - 2] - (cp.z + 133)); if (e < bd) { bd = e; best = d; } }
  return best;
}
function buildProps(M) {
  const B = WD.B, yT = WD.yT, root = WD.root, rng = WD.rng, D = M.design;
  WD.props = []; WD.ropes = []; WD.wrecks = []; WD.dark = WD.memorial = WD.candles = WD.deco = null;          // 後四樣是各區的特別場景（24_scenes.js）
  if (OPS[M.id] && OPS[M.id].natday) natDayBuild(M);
  const stone = lin(0xcfcbbf), whiteB = lin(0xf1efe8);
  const barrier = (x, z, yaw, colA) => { const y = floorAt(x, z, 99); B.plain.box(x, y + 0.5, z, 1.5, 1.0, 0.55, yaw, colA); setSlabBox(x, z, 1.5, 0.55, yaw, y, y + 1.0, 1.6, 1.0); };
  const W1 = lin(0xe9e7e0), R1 = lin(0xd0392e);
  /* 一排水馬：放在路邊作掩體（不封路——封路是工兵的工作） */
  const coverRow = (cx, cz, dx, dz, n) => { const l = hyp(dx, dz); dx /= l; dz /= l; const yaw = Math.atan2(-dz, dx); for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * 1.75; barrier(cx + dx * o, cz + dz * o, yaw, k % 2 ? W1 : R1); } };
  const debris = (cx, cz, r, n) => { for (let k = 0; k < n; k++) { const a = rng() * TAU, d = Math.sqrt(rng()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (!inWorld(x, z) || WD.hi[cellOf(x, z)] > 0.5) continue; B.plain.box(x, yT(x, z) + 0.06, z, 0.22, 0.1, 0.11, rng() * 3, lin(rng() > 0.25 ? 0xa35a3e : 0x8a8f92)); } };

  const named = n => M.blds.filter(b => b.n >= 0 && M.names[b.n] === n).map(b => ringCCW(b.p));
  /* 一幢樓朝着 (dx,dz) 那一面的牆：兩端、向外的法線、長度 */
  const facade = (pts, dx, dz) => { let best = null, bs = -1e9; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = hyp(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, sc = (uz * dx - ux * dz) * L; if (sc > bs) { bs = sc; best = { a, ux, uz, nx: uz, nz: -ux, L }; } } return best; };
  const on = (f, s, out) => [f.a[0] + f.ux * s + f.nx * out, f.a[1] + f.uz * s + f.nz * out];
  /* 一幢樓的座向：以朝 (dx,dz) 那面牆為正面。u 沿牆、n 向外；hu、hn 是兩個方向的半長；at(a, b) 由中心沿 u 走 a、沿 n 走 b；ring(...) 是這個座向下的一個長方形 */
  const frame = (pts, dx, dz) => { const f = facade(pts, dx, dz), c = polyCentroid(pts); let u0 = 1e9, u1 = -1e9, n0 = 1e9, n1 = -1e9;
    for (const q of pts) { const a = (q[0] - c[0]) * f.ux + (q[1] - c[1]) * f.uz, b = (q[0] - c[0]) * f.nx + (q[1] - c[1]) * f.nz; u0 = Math.min(u0, a); u1 = Math.max(u1, a); n0 = Math.min(n0, b); n1 = Math.max(n1, b); }
    const cx = c[0] + f.ux * (u0 + u1) / 2 + f.nx * (n0 + n1) / 2, cz = c[1] + f.uz * (u0 + u1) / 2 + f.nz * (n0 + n1) / 2, at = (a, b) => [cx + f.ux * a + f.nx * b, cz + f.uz * a + f.nz * b];
    return { cx, cz, hu: (u1 - u0) / 2, hn: (n1 - n0) / 2, yaw: Math.atan2(-f.uz, f.ux), at, ring: (a0, a1, b0, b1) => ringCCW([].concat(at(a0, b1), at(a1, b1), at(a1, b0), at(a0, b0))) }; };
  /* 輪廓裡離牆最遠的一點。凹字形的樓，各個頂點的平均位置可能落在樓外 */
  const deepest = pts => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, best = polyCentroid(pts), bd = 0; for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) { if (!inPoly(x, z, pts)) continue; let d = 1e9;
      for (let k = 0; k < pts.length && d > bd; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1); d = Math.min(d, hyp(x - a[0] - ex * t, z - a[1] - ez * t)); }
      if (d > bd) { bd = d; best = [x, z]; } }
    return best; };
  /* 四面鐘：at(a, n) 是塔身座向下的平面座標，四個鐘面各離中心 a、n，圓心高 y，直徑 d。鐘面白底、深色刻度和指針，圓外透明 */
  let dialTex = null;
  const dials = (at, a, n, y, d) => { dialTex = dialTex || canvasTex(256, 256, (g, w) => { const c = w / 2, bar = (r, r0, r1, t) => { g.save(); g.rotate(r); g.fillRect(-c * t / 2, -c * r1, c * t, c * (r1 - r0)); g.restore(); };
      g.translate(c, c); for (const q of [[0.98, '#8f8a7c'], [0.91, '#f4f2ea']]) { g.fillStyle = q[1]; g.beginPath(); g.arc(0, 0, c * q[0], 0, TAU); g.fill(); }
      g.fillStyle = '#1c1c1e'; for (let k = 0; k < 12; k++) bar(k * TAU / 12, k % 3 ? 0.72 : 0.64, 0.85, k % 3 ? 0.04 : 0.07);
      bar(0, -0.12, 0.74, 0.06); bar(TAU / 4, -0.1, 0.5, 0.085); g.beginPath(); g.arc(0, 0, c * 0.07, 0, TAU); g.fill(); });
    for (const s of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = at(s[0] * a, s[1] * n), q = at(s[0] * (a + 0.04), s[1] * (n + 0.04)), m = texQuad(dialTex, d, d, { side: THREE.FrontSide });
      m.position.set(q[0], y, q[1]); m.rotation.y = Math.atan2(q[0] - o[0], q[1] - o[1]); root.add(m); } };
  /* 碼頭的小鐘樓：白色塔身、四面鐘、綠色尖頂，座向跟着碼頭 */
  const turret = (x, z, y, yaw) => { const wh = lin(0xf1efe8), gn = lin(0x3d6b52), co = Math.cos(yaw), si = Math.sin(yaw), at = (a, n) => [x + a * co + n * si, z - a * si + n * co], c = [[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]].map(q => at(q[0], q[1]));
    B.plain.box(x, y + 5, z, 4.2, 10, 4.2, yaw, wh); B.plain.box(x, y + 10.4, z, 5, 0.8, 5, yaw, gn); B.plain.cyl(x, y + 14.4, z, 0.08, 2.2, 5, lin(0x8a8f92));
    for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; B.plain.face([b[0], y + 10.8, b[1]], [a[0], y + 10.8, a[1]], [x, y + 14.4, z], [x, y + 14.4, z], gn); }
    dials(at, 2.1, 2.1, y + 7.3, 3.0); };
  let ensign = null, banner = null;      // 議事廳彩蛋的旗和橫額：在建主席桌的地方放好，由主席台的彩蛋顯示
  for (const p of D.props) {
    if (p.t === 'train') { trainProps(M); continue; }
    if (cityProp[p.t]) { cityProp[p.t](M, p); continue; }
    /* ---------------- 立法會綜合大樓（可進入） ---------------- */
    if (p.t === 'legco') {
      const C = ringCCW(p.council_poly), HH = 13, cp = p;                // p.x、p.z＝議事廳的圓心
      // 以真實外輪廓定位：東牆 = 會議廳與辦公大樓的共用牆
      const co = toPts(p.council_poly), of = toPts(p.office_poly);
      const A = co[0], Bq = co[1], Cq = co[2], Dq = co[3], E = co[4], F = co[5], Gq = co[6], Hq = co[7];
      const along = (P, Q, s) => { const L = hyp(Q[0] - P[0], Q[1] - P[1]); return [P[0] + (Q[0] - P[0]) * s / L, P[1] + (Q[1] - P[1]) * s / L]; };
      const cut = along(Cq, Dq, 30);
      // 辦公大樓（實心，高座）
      const offSolid = ringCCW([cut[0], cut[1], of[3][0], of[3][1], of[4][0], of[4][1], of[5][0], of[5][1]]);
      WD.bk('glassdark').walls(offSolid, 0, 46, [1, 1, 1], 3.4, 3.6); B.plain.cap(offSolid, 46, lin(0x8f9aa0)); addSlabPoly(offSolid, 0, 46);
      // 地面與屋頂
      B.flat.cap(C, 0.02, lin(0x6d5a4a)); fillPoly(C, (ix, iz) => { WD.surf[iz * WD.GW + ix] = 2; }); const lobby = ringCCW([Cq[0], Cq[1], of[1][0], of[1][1], of[2][0], of[2][1], of[3][0], of[3][1], cut[0], cut[1]]);
      B.flat.cap(lobby, 0.02, lin(0xb8b2a4)); fillPoly(lobby, (ix, iz) => { WD.surf[iz * WD.GW + ix] = 0; });
      B.plain.cap(C, HH, lin(0xb4b9bc)); B.plain.cap(C, HH - 0.6, lin(0xd8d4c8), true); B.plain.cap(lobby, 9, lin(0xaab4b8)); B.plain.cap(lobby, 8.5, lin(0xd8d4c8), true);
      B.plain.cyl(cp.x, HH, cp.z, 15, 4.5, 16, lin(0xc7cdd0), lin(0xaeb6ba));
      addSlabPoly(C, HH - 0.6, HH); addSlabPoly(lobby, 8.5, 9);
      // 外牆：西面與北面各留一道門；東牆（共用牆）在大堂留一道闊門
      const wl = (P, Q, gaps, h) => wallRun(B.plain, P[0], P[1], Q[0], Q[1], h || HH, 1.1, stone, p.ext ? null : gaps);          // ext：只要外牆，四面封閉，裡面不建
      const LHA = hyp(A[0] - Hq[0], A[1] - Hq[1]);
      wl(A, Bq); wl(Bq, Cq); wl(Cq, Dq, [[7, 21]]); wl(Dq, E); wl(E, F); wl(F, Gq, [[5, 11]]); wl(Gq, Hq); wl(Hq, A, [[LHA * 0.3 - 3, LHA * 0.3 + 3]]);
      // 大堂玻璃幕牆：東面與南面各有被撞破的缺口
      const gl = (P, Q, gaps) => { const L = hyp(Q[0] - P[0], Q[1] - P[1]), dx = (Q[0] - P[0]) / L, dz = (Q[1] - P[1]) / L; let s = 0;
        for (const g of (p.ext ? [] : gaps).concat([[L, L]])) { if (g[0] - s > 0.4) { const m = (s + g[0]) / 2, len = g[0] - s, q = new THREE.Mesh(new THREE.PlaneGeometry(len, 8.4), G3.mat.clear); q.position.set(P[0] + dx * m, 4.25, P[1] + dz * m); q.rotation.y = Math.atan2(-dz, dx); root.add(q);
            setSlabBox(P[0] + dx * m, P[1] + dz * m, len, THIN, Math.atan2(-dz, dx), 0, 8.5, len, 1.05); for (let t = s; t <= g[0] + 0.01; t += Math.max(2.5, len / Math.max(1, Math.round(len / 3)))) B.plain.box(P[0] + dx * t, 4.25, P[1] + dz * t, 0.16, 8.5, 0.16, 0, lin(0x9aa3a8)); }
          s = g[1]; } };
      const L1 = hyp(of[1][0] - Cq[0], of[1][1] - Cq[1]), L2 = hyp(of[2][0] - of[1][0], of[2][1] - of[1][1]);
      gl(Cq, of[1], [[L1 * 0.45 - 4, L1 * 0.45 + 4]]); gl(of[1], of[2], [[L2 * 0.5 - 5.5, L2 * 0.5 + 5.5]]); gl(of[2], of[3], []);
      if (p.ext) continue;
      { const m = along(of[1], of[2], L2 * 0.5), nx = (of[2][1] - of[1][1]) / L2, nz = -(of[2][0] - of[1][0]) / L2;      // 撞門用的鐵籠車與碎玻璃
        B.plain.box(m[0] - nx * 1.4, 0.75, m[1] - nz * 1.4, 1.9, 1.2, 0.9, 0.5, lin(0x8f989e)); for (const o of [-0.5, 0.5]) WD.posts.push([m[0] - nx * 1.4 + Math.cos(0.5) * o, 0, m[1] - nz * 1.4 - Math.sin(0.5) * o, 0.45, 1.35, 0, -1, 0, 1]); for (let k = 0; k < 40; k++) B.plain.box(m[0] + (rng() - 0.5) * 9, 0.07, m[1] + (rng() - 0.5) * 9, 0.3, 0.03, 0.2, rng() * 3, lin(0xbfe0ea)); }
      /* ================= 議事廳內部 =================
         整座會議廳大樓的內部（94×45 米）分成三個空間：
         南面的前廳（由大堂的缺口進來）→ 中間的議事廳 → 北面的議員休息區，中間用兩道隔牆分開，每道牆兩個 7 米闊的門洞。
         座標：以東牆（C→D）的方向為軸，s 沿軸向北為正、t 由西向東為正，原點在佔領點。 */
      const pd = D.props.find(q => q.t === 'podium'), fx = pd.x - cp.x, fz = pd.z - cp.z, fa = Math.atan2(fz, fx);
      const aL = hyp(Dq[0] - Cq[0], Dq[1] - Cq[1]), ax = (Dq[0] - Cq[0]) / aL, az = (Dq[1] - Cq[1]) / aL, lx = -az, lz = ax, yawA = Math.atan2(-az, ax);
      const LP = (ss, tt) => [cp.x + ax * ss + lx * tt, cp.z + az * ss + lz * tt];
      const tE = (Cq[0] - cp.x) * lx + (Cq[1] - cp.z) * lz - 0.55;                                   // 東牆內側
      const wW = [A[0] - Hq[0], A[1] - Hq[1]], tWat = ss => { const u = (ss - ((Hq[0] - cp.x) * ax + (Hq[1] - cp.z) * az)) / ((wW[0] * ax + wW[1] * az) || 1e-6); return (Hq[0] + wW[0] * u - cp.x) * lx + (Hq[1] + wW[1] * u - cp.z) * lz + 0.55; };      // 西牆內側（兩道長牆並不完全平行）
      const bx = (ss, tt, y, ls, h, lt, col, top, batch) => { const q = LP(ss, tt); (batch || B.plain).box(q[0], y, q[1], ls, h, lt, yawA, col, top); };       // ls 沿軸、lt 橫向
      const sl = (ss, tt, ls, lt, lo, hi) => { const q = LP(ss, tt); setSlabBox(q[0], q[1], ls, lt, yawA, lo, hi); };
      const post = (x, z, y, r, h) => { WD.posts.push([x, y, z, r, h, 0, -1, 0, 1]); }, lpost = (ss, tt, y, r, h) => { const q = LP(ss, tt); post(q[0], q[1], y, r, h); };       // 椅、腳架這些小件登記成柱：人碰到會被帶到旁邊，不會迎面卡住
      const cWA = lin(0x8a6238), cWB = lin(0x7c5631), cWD = lin(0x55381f), cWT = lin(0xa07c52), cCarpet = lin(0x2c6044), cRing = lin(0x1c402e), cLeather = lin(0x742424), cLeatherD = lin(0x501616), cConc = lin(0xbdb9ae), cMetal = lin(0x8f989e), cBlack = lin(0x16181c), cPaper = lin(0xeeeade), cYel = lin(0xf2c230), cGlowW = lin(0xfff1d6), cGlowC = lin(0xd5e4f2), cScreen = lin(0x1d3f66);
      const CH = HH - 0.6, S0 = 24;                                                                 // 天花高度；隔牆的位置
      /* 地毯：議事廳整間鋪綠色地毯，中間的圓形議席區顏色較淺，外圍一圈深色邊 */
      { const w0 = LP(-S0 + 0.5, tWat(-S0) + 0.1), w1 = LP(S0 - 0.5, tWat(S0) + 0.1), e1 = LP(S0 - 0.5, tE - 0.1), e0 = LP(-S0 + 0.5, tE - 0.1); B.flat.face([w0[0], 0.025, w0[1]], [e0[0], 0.025, e0[1]], [e1[0], 0.025, e1[1]], [w1[0], 0.025, w1[1]], cCarpet); }
      B.flat.cap(Array.from({ length: 28 }, (_, k) => [cp.x + Math.cos(k / 28 * TAU) * 17.4, cp.z + Math.sin(k / 28 * TAU) * 17.4]), 0.03, cRing);
      B.flat.cap(Array.from({ length: 28 }, (_, k) => [cp.x + Math.cos(k / 28 * TAU) * 16, cp.z + Math.sin(k / 28 * TAU) * 16]), 0.035, lin(0x3a7a56));
      /* 隔牆：全高；門洞 7 米闊、4.6 米高，門洞上方的牆照樣是實心的 */
      for (const s0 of [-S0, S0]) { const tw0 = tWat(s0) - 0.5, P0 = LP(s0, tw0), P1 = LP(s0, tE + 0.5), gaps = [-10, 9].map(tc => [tc - 3.5 - tw0, tc + 3.5 - tw0]);
        wallRun(B.plain, P0[0], P0[1], P1[0], P1[1], CH, 0.9, stone, gaps);
        for (const tc of [-10, 9]) { bx(s0, tc, (4.6 + CH) / 2, 0.9, CH - 4.6, 7.0, stone); sl(s0, tc, 0.9, 7.0, 4.6, CH);
          for (const e of [-1, 1]) bx(s0, tc + e * 3.5, 2.3, 1.15, 4.6, 0.36, cWD); bx(s0, tc, 4.76, 1.15, 0.32, 7.36, cWD);
          bx(s0 + (s0 > 0 ? -0.5 : 0.5), tc, 5.25, 0.06, 0.34, 1.5, lin(0x2f9a5a), null, B.glow); } }                    // 門框與出口燈
      /* 牆裙：沿所有內牆貼一圈 3.4 米高的木飾面，每 3 米一塊、深淺相間，上面一條壓頂線。門洞位置留空。 */
      const wains = (P, Q, gaps) => { const L = hyp(Q[0] - P[0], Q[1] - P[1]), ux = (Q[0] - P[0]) / L, uz = (Q[1] - P[1]) / L; let nx = -uz, nz = ux; if ((cp.x - P[0]) * nx + (cp.z - P[1]) * nz < 0) { nx = -nx; nz = -nz; }
        const yaw = Math.atan2(-uz, ux), n = Math.max(1, Math.round(L / 3)), st = L / n;
        for (let k = 0; k < n; k++) { const m = (k + 0.5) * st; if ((gaps || []).some(g => m > g[0] - st / 2 - 0.2 && m < g[1] + st / 2 + 0.2)) continue; const x = P[0] + ux * m + nx * 0.62, z = P[1] + uz * m + nz * 0.62;
          B.plain.box(x, 1.7, z, st - 0.07, 3.4, 0.12, yaw, k % 2 ? cWA : cWB); B.plain.box(x, 3.46, z, st, 0.12, 0.2, yaw, cWD); B.plain.box(x, 0.09, z, st, 0.18, 0.16, yaw, cWD); } };
      const LHA2 = hyp(A[0] - Hq[0], A[1] - Hq[1]);
      wains(A, Bq); wains(Bq, Cq); wains(Cq, Dq, [[7, 21]]); wains(Dq, E); wains(E, F); wains(F, Gq, [[5, 11]]); wains(Gq, Hq); wains(Hq, A, [[LHA2 * 0.3 - 3, LHA2 * 0.3 + 3]]);
      for (const s0 of [-S0, S0]) for (const e of [-1, 1]) { const tw0 = tWat(s0), n = Math.round((tE - tw0) / 3), st = (tE - tw0) / n;
        for (let k = 0; k < n; k++) { const tt = tw0 + (k + 0.5) * st; if ([-10, 9].some(tc => Math.abs(tt - tc) < 3.5 + st / 2)) continue; bx(s0 + e * 0.52, tt, 1.7, 0.12, 3.4, st - 0.07, k % 2 ? cWA : cWB); bx(s0 + e * 0.52, tt, 3.46, 0.2, 0.12, st, cWD); } }
      /* 旁聽席：東牆上方 5 米的一條看台（上不去，但擋子彈、擋視線），下面五根柱 */
      { const gt = tE - 2.75, gy = 5.0;
        bx(0, gt, gy + 0.2, 38, 0.4, 5.5, cConc, lin(0x3a4a58)); sl(0, gt, 38, 5.5, gy, gy + 0.4); bx(0, tE - 5.56, gy + 0.12, 38, 0.72, 0.14, cWD);
        bx(0, tE - 5.46, gy + 1.42, 38, 0.07, 0.09, cBlack); for (let k = 0; k <= 10; k++) bx(-19 + k * 3.8, tE - 5.46, gy + 0.9, 0.07, 1.0, 0.07, cBlack);
        { const q = LP(0, tE - 5.46), gm = new THREE.Mesh(new THREE.PlaneGeometry(38, 0.95), G3.mat.clear); gm.position.set(q[0], gy + 0.9, q[1]); gm.rotation.y = yawA; root.add(gm); }
        for (let r = 0; r < 3; r++) { const tt = tE - 1.1 - r * 1.45, yy = gy + 0.4 + (2 - r) * 0.28; if (r < 2) bx(0, tt, gy + 0.4 + (2 - r) * 0.14, 38, (2 - r) * 0.28, 1.45, cConc, lin(0x3a4a58));
          for (let b = 0; b < 4; b++) { const sc = -14.1 + b * 9.4; bx(sc, tt, yy + 0.24, 8.4, 0.48, 0.55, cLeather); bx(sc, tt + 0.33, yy + 0.72, 8.4, 0.62, 0.12, cLeatherD); } }
        for (const sc of [-18, -9, 0, 9, 18]) { const q = LP(sc, tE - 5.1); B.plain.cyl(q[0], 0, q[1], 0.4, gy, 10, cConc); B.plain.cyl(q[0], 0, q[1], 0.52, 0.3, 10, cWD); setSlabBox(q[0], q[1], 0.9, 0.9, yawA, 0, gy); } }
      /* 主席台：靠西牆。後面一幅 16 米闊的木飾面背板，台上是主席的高背椅和桌，台前是秘書處的長桌，兩旁各一個發言台 */
      { const sp = (pd.x - cp.x) * ax + (pd.z - cp.z) * az, tw = tWat(sp);
        bx(sp, tw + 0.2, 5.1, 16, 10.2, 0.4, cWB); for (let k = -3; k <= 3; k++) bx(sp + k * 2.28, tw + 0.43, 5.1, 0.1, 10.2, 0.08, cWD); bx(sp, tw + 0.45, 10.3, 16.3, 0.25, 0.5, cWD);
        /* 台高 0.45 米：一步跨得上去（兩端沒有桌子擋着），可以站到主席桌後面，探頭就看得見整個議事廳 */
        const DY = 0.45; bx(sp, tw + 2.19, DY / 2, 9.4, DY, 3.58, cWD, lin(0x7a2020)); setSlabPoly([LP(sp - 4.7, tw + 0.3), LP(sp + 4.7, tw + 0.3), LP(sp + 4.7, tw + 4.0), LP(sp - 4.7, tw + 4.0)], 0, DY, 2);          // 台的正面比主席桌的面板退後兩厘米：兩塊面在同一個平面上會閃
        bx(sp, tw + 3.82, 0.85, 6.4, 1.7, 0.36, cWA, cWT); bx(sp, tw + 3.36, 1.62, 6.4, 0.1, 1.0, cWT); for (const e of [-1, 1]) bx(sp + e * 3.1, tw + 3.36, 1.03, 0.2, 1.16, 1.0, cWA);            // 主席桌：高身面板、桌面、兩邊側板
        bx(sp, tw + 3.99, 1.2, 6.0, 0.06, 0.04, cWD); bx(sp, tw + 3.99, 0.5, 6.0, 0.06, 0.04, cWD); sl(sp, tw + 3.45, 6.4, 1.1, 0, 1.7);
        { const q = LP(sp, tw + 4.03); ensign = texQuad(flagTex('ensign'), 2.9, 1.45, { transparent: false }); ensign.position.set(q[0], 0.95, q[1]); ensign.rotation.y = Math.atan2(lx, lz); ensign.visible = false; root.add(ensign);
          const b = LP(sp, tw + 3.7); banner = chamberBanner(); banner.position.set(b[0], 1.67, b[1]); banner.rotation.y = Math.atan2(lx, lz); banner.visible = false; root.add(banner); }      // 旗貼着高身面板的正面掛：桌是按議事廳的軸建的，與背後那道牆並不平行，所以旗跟桌、不跟牆
        bx(sp, tw + 1.15, DY + 0.28, 0.9, 0.56, 0.8, cLeatherD); bx(sp, tw + 0.78, DY + 1.05, 0.9, 2.1, 0.16, cLeather); for (const e of [-1, 1]) bx(sp + e * 0.5, tw + 1.15, DY + 0.72, 0.1, 0.3, 0.7, cWD); lpost(sp, tw + 1.0, DY, 0.42, 2.1);       // 主席的高背椅，靠着背板
        for (const e of [-1, 1]) { bx(sp + e * 2.2, tw + 1.15, DY + 0.26, 0.62, 0.52, 0.62, cLeatherD); bx(sp + e * 2.2, tw + 0.84, DY + 0.75, 0.62, 1.5, 0.12, cLeather); lpost(sp + e * 2.2, tw + 1.05, DY, 0.31, 1.5); bx(sp + e * 1.6, tw + 3.3, 1.84, 0.035, 0.34, 0.035, cBlack); }
        bx(sp, tw + 3.3, 1.84, 0.035, 0.34, 0.035, cBlack); bx(sp + 0.6, tw + 3.25, 1.68, 0.3, 0.02, 0.42, cPaper); bx(sp - 2.3, tw + 3.3, 1.72, 0.34, 0.1, 0.26, cWD);                     // 麥克風、文件、木槌盒
        bx(sp, tw + 5.95, 0.39, 7.6, 0.78, 0.9, cWA, cWT); bx(sp, tw + 6.42, 0.49, 7.6, 0.98, 0.07, cWB); sl(sp, tw + 5.95, 7.6, 1.0, 0, 1.0);                           // 秘書處長桌（矮一截，不擋住主席桌的正面）
        for (let k = -2; k <= 2; k++) { bx(sp + k * 1.5, tw + 5.15, 0.24, 0.5, 0.48, 0.5, cLeatherD); bx(sp + k * 1.5, tw + 4.88, 0.62, 0.5, 0.76, 0.08, cLeather); lpost(sp + k * 1.5, tw + 5.08, 0, 0.26, 1.0); bx(sp + k * 1.5 + 0.2, tw + 6.0, 0.8, 0.3, 0.02, 0.4, cPaper); }
        for (const e of [-1, 1]) { bx(sp + e * 6.6, tw + 4.4, 0.62, 0.9, 1.24, 0.7, cWA, cWT); bx(sp + e * 6.6, tw + 4.72, 1.34, 0.9, 0.24, 0.06, cWD); bx(sp + e * 6.6, tw + 4.4, 1.42, 0.04, 0.36, 0.04, cBlack); sl(sp + e * 6.6, tw + 4.4, 0.9, 0.7, 0, 1.3); }
        for (const e of [-1, 1]) { bx(sp + e * 11.2, tw + 0.3, 6.4, 5.0, 2.9, 0.22, cBlack); bx(sp + e * 11.2, tw + 0.43, 6.4, 4.7, 2.6, 0.04, cScreen, null, B.glow); bx(sp + e * 11.2, tw + 0.46, 7.0, 2.6, 0.12, 0.03, cGlowC, null, B.glow); bx(sp + e * 11.2, tw + 0.46, 6.1, 3.4, 0.07, 0.03, cGlowC, null, B.glow); } }    // 兩塊大屏幕
      /* 議席：三圈馬蹄形。每個位：桌、桌前擋板、麥克風、名牌、皮椅。有幾張椅被推開或翻倒。 */
      for (let ring = 0; ring < 3; ring++) { const rr = 5.5 + ring * 4.2, n = 7 + ring * 4;
        for (let k = 0; k < n; k++) { const t = (k / (n - 1) - 0.5) * 4.0, a = fa + Math.PI + t; if (Math.abs(Math.abs(t) - 1.0) < 0.2 || Math.abs(t) < 0.14) continue;
          const ca = Math.cos(a), sa = Math.sin(a), x = cp.x + ca * rr, z = cp.z + sa * rr, yaw = -a + Math.PI / 2;
          B.plain.box(x, 0.38, z, 1.78, 0.76, 0.72, yaw, cWA, cWT); B.plain.box(x - ca * 0.34, 0.72, z - sa * 0.34, 1.78, 0.62, 0.05, yaw, cWB); B.plain.box(x - ca * 0.3 - sa * 0.5, 0.79, z - sa * 0.3 + ca * 0.5, 0.3, 0.07, 0.03, yaw, cPaper);
          B.plain.box(x - ca * 0.12 + sa * 0.45, 0.93, z - sa * 0.12 - ca * 0.45, 0.035, 0.34, 0.035, yaw, cBlack); setSlabBox(x, z, 1.78, 0.8, yaw, 0, 1.0);
          const q = rng(), off = q < 0.14 ? 0.5 + rng() * 0.5 : 0, tw2 = q < 0.14 ? (rng() - 0.5) * 1.6 : 0, cx2 = x + ca * (0.9 + off), cz2 = z + sa * (0.9 + off);
          if (q > 0.93) { B.plain.box(cx2, 0.2, cz2, 0.58, 0.4, 1.1, yaw + 0.5, cLeatherD); addSolid(boxPts(cx2, cz2, 0.58, 1.1, yaw + 0.5), 0, 0.4); continue; }                                            // 翻倒的椅：一步跨得過去
          B.plain.box(cx2, 0.46, cz2, 0.58, 0.14, 0.52, yaw + tw2, cLeather); B.plain.box(cx2, 0.2, cz2, 0.12, 0.4, 0.12, yaw, cBlack); B.plain.box(cx2 + ca * 0.27, 0.9, cz2 + sa * 0.27, 0.58, 0.8, 0.1, yaw + tw2, cLeatherD); post(cx2 + ca * 0.08, cz2 + sa * 0.08, 0, 0.3, 1.3); } }
      { const q = [cp.x + Math.cos(fa) * 2.2, cp.z + Math.sin(fa) * 2.2], yaw = -fa + Math.PI / 2; B.plain.box(q[0], 0.4, q[1], 3.4, 0.8, 1.5, yaw, cWA, cWT); setSlabBox(q[0], q[1], 3.4, 1.5, yaw, 0, 0.9); B.plain.box(q[0], 0.84, q[1], 1.2, 0.08, 0.5, yaw + 0.2, cPaper); }      // 中央的記錄桌
      /* 天花：兩圈燈帶、中央一個透光的圓頂，另有八條放射狀的樑；前廳和休息區各一排筒燈 */
      for (const [rr, nseg, w] of [[10.8, 30, 0.5], [5.6, 18, 0.36]]) for (let k = 0; k < nseg; k++) { const a = k / nseg * TAU; B.glow.box(cp.x + Math.cos(a) * rr, CH - 0.05, cp.z + Math.sin(a) * rr, TAU * rr / nseg * 0.82, 0.08, w, -a + Math.PI / 2, cGlowW); }
      B.glow.cap(Array.from({ length: 18 }, (_, k) => [cp.x + Math.cos(k / 18 * TAU) * 4.2, cp.z + Math.sin(k / 18 * TAU) * 4.2]), CH - 0.03, cGlowC, true);
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU; B.plain.box(cp.x + Math.cos(a) * 15.4, CH - 0.2, cp.z + Math.sin(a) * 15.4, 8.4, 0.4, 0.4, -a, cWD); }
      for (const [sc, tt] of [[-31, -12], [-31, 0], [-31, 12], [-41, -6], [-41, 8], [31, -12], [31, 0], [31, 12], [41, -6], [41, 6]]) bx(sc, tt, CH - 0.04, 1.3, 0.06, 1.3, cGlowW, null, B.glow);
      /* 前廳（南）：四根方柱、保安枱、兩排長椅 */
      for (const [sc, tt] of [[-31.5, -13], [-31.5, 3], [-42, -11], [-42, 3]]) { bx(sc, tt, CH / 2, 1.0, CH, 1.0, stone); bx(sc, tt, 1.7, 1.12, 3.4, 1.12, cWB); sl(sc, tt, 1.1, 1.1, 0, CH); }
      bx(-37, 11.5, 0.55, 4.2, 1.1, 1.0, cWA, cWT); bx(-37, 12.05, 0.95, 4.2, 0.5, 0.08, cWD); sl(-37, 11.5, 4.2, 1.0, 0, 1.2); bx(-36.3, 11.3, 1.2, 0.5, 0.34, 0.05, cBlack);
      for (const tt of [-17, -12.5]) for (const sc of [-29, -34.5]) { bx(sc, tt, 0.24, 3.6, 0.48, 0.6, cWD, cLeather); sl(sc, tt, 3.6, 0.6, 0, 0.5); }
      /* 休息區（北）：長會議桌連椅、沙發、盆栽、方柱 */
      for (const [sc, tt] of [[31.5, -12], [31.5, 13], [42, -2]]) { bx(sc, tt, CH / 2, 1.0, CH, 1.0, stone); bx(sc, tt, 1.7, 1.12, 3.4, 1.12, cWB); sl(sc, tt, 1.1, 1.1, 0, CH); }
      bx(34, 3.5, 0.4, 7.6, 0.8, 1.7, cWA, cWT); sl(34, 3.5, 7.6, 1.7, 0, 0.9); for (let k = 0; k < 5; k++) for (const e of [-1, 1]) { bx(31 + k * 1.5, 3.5 + e * 1.35, 0.45, 0.5, 0.14, 0.5, cLeather); bx(31 + k * 1.5, 3.5 + e * 1.62, 0.82, 0.5, 0.7, 0.1, cLeatherD); lpost(31 + k * 1.5, 3.5 + e * 1.42, 0, 0.27, 1.17); }
      for (const sc of [28.5, 33.5, 38.5]) { bx(sc, tE - 0.75, 0.36, 3.6, 0.72, 0.9, cLeather, cLeatherD); bx(sc, tE - 0.3, 0.72, 3.6, 0.6, 0.22, cLeatherD); sl(sc, tE - 0.7, 3.6, 1.0, 0, 0.8); }
      for (const [sc, tt] of [[26, tE - 1], [26, -20], [44, 14], [-26, -20], [-26, tE - 1]]) { bx(sc, tt, 0.35, 0.7, 0.7, 0.7, cConc); const q = LP(sc, tt); B.plain.cyl(q[0], 0.7, q[1], 0.5, 1.5, 7, lin(0x2f6b3a), null, 0.1); sl(sc, tt, 0.8, 0.8, 0, 1.4); }
      /* 記者席：旁聽席下面幾部架在腳架上的攝影機，有一部已經倒了 */
      for (const [sc, tt, yw, down] of [[-13.5, tE - 3.2, 0.3, 0], [-4.5, tE - 3.6, -0.2, 0], [4.5, tE - 3.0, 0.1, 1], [13.5, tE - 3.4, -0.35, 0]]) { const q = LP(sc, tt);
        if (down) { B.plain.box(q[0], 0.16, q[1], 1.5, 0.06, 0.06, yawA + 0.7, cBlack); B.plain.box(q[0] + 0.7, 0.2, q[1] + 0.3, 0.42, 0.24, 0.24, yawA + 0.7, cBlack); continue; }
        for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + yw; B.plain.box(q[0] + Math.cos(a) * 0.22, 0.72, q[1] + Math.sin(a) * 0.22, 0.05, 1.44, 0.05, 0, cBlack); }
        B.plain.box(q[0], 1.56, q[1], 0.24, 0.24, 0.46, yawA + yw, cBlack); B.plain.box(q[0] - lx * 0.3, 1.56, q[1] - lz * 0.3, 0.13, 0.13, 0.16, yawA + yw, cMetal); post(q[0], q[1], 0, 0.24, 1.7); }
      /* 衝擊過後的現場：散落的文件、頭盔、雨傘、水樽——都是踩得過的小東西，不擋路 */
      const litter = (sc, tt, rad, n) => { for (let k = 0; k < n; k++) { const a = rng() * TAU, d = Math.sqrt(rng()) * rad, q = LP(sc + Math.cos(a) * d, tt + Math.sin(a) * d); if (!inWorld(q[0], q[1]) || WD.hi[cellOf(q[0], q[1])] > 0.5 && WD.lo[cellOf(q[0], q[1])] < 0.5) continue; const r = rng(), yw = rng() * TAU;
          if (r < 0.62) B.plain.box(q[0], 0.046, q[1], 0.21, 0.012, 0.3, yw, cPaper); else if (r < 0.74) B.plain.box(q[0], 0.115, q[1], 0.25, 0.15, 0.27, yw, cYel); else if (r < 0.88) B.plain.box(q[0], 0.075, q[1], 0.9, 0.07, 0.07, yw, r < 0.81 ? cYel : cBlack); else B.plain.box(q[0], 0.075, q[1], 0.2, 0.07, 0.07, yw, lin(0xbfe0ea)); } };
      litter(0, 0, 17, 120); litter(-36, 12, 11, 70); litter(-4, -17, 6, 40); litter(-24, 9, 5, 25); litter(-24, -10, 5, 25); litter(34, 3, 9, 30);
      /* 大堂：接待枱、兩道安檢門框、一排柱 */
      { const m0 = [(Cq[0] + of[2][0]) / 2, (Cq[1] + of[2][1]) / 2], q0 = [m0[0] + lx * 2, m0[1] + lz * 2];
        B.plain.box(q0[0], 0.55, q0[1], 5.2, 1.1, 1.1, yawA, cWA, cWT); setSlabBox(q0[0], q0[1], 5.2, 1.1, yawA, 0, 1.2);
        for (const e of [-1, 1]) { const g0 = [m0[0] - lx * 7 + ax * e * 3.2, m0[1] - lz * 7 + az * e * 3.2]; for (const f of [-1, 1]) { B.plain.box(g0[0] + ax * f * 0.55, 1.1, g0[1] + az * f * 0.55, 0.14, 2.2, 0.7, yawA, cMetal); for (const o of [-0.22, 0.22]) post(g0[0] + ax * f * 0.55 + lx * o, g0[1] + az * f * 0.55 + lz * o, 0, 0.07, 2.2); }
          B.plain.box(g0[0], 2.24, g0[1], 1.24, 0.14, 0.7, yawA, cMetal); }
        for (const e of [-1.5, -0.5, 0.5, 1.5]) { const c0 = [m0[0] + ax * e * 7 + lx * 8.5, m0[1] + az * e * 7 + lz * 8.5]; if (WD.hi[cellOf(c0[0], c0[1])] > 0.5 && WD.lo[cellOf(c0[0], c0[1])] < 0.5) continue; B.plain.cyl(c0[0], 0, c0[1], 0.42, 8.5, 10, cConc); setSlabBox(c0[0], c0[1], 0.9, 0.9, 0, 0, 8.5); } }
      /* 室內燈光烘進頂點顏色（見 bakeLamps），不用即時點光源：兩盞即時的燈會令整張地圖每一個像素都要多算兩盞燈，還要另外編譯一整套著色器 */
      WD.lit = { lamps: [[cp.x, 7, cp.z, 26, 60], [(Cq[0] + of[2][0]) / 2, 5, (Cq[1] + of[2][1]) / 2, 14, 60]], regs: [{ poly: C, y1: HH - 0.6 }, { poly: lobby, y1: 8.5 }], amb: 1 };
      continue;
    }
    if (p.t === 'podium') {                // 主席台 + 區徽 + 彩蛋（噴字、橫額、旗）
      // 主席台本身（背板、台、桌椅）和掛在主席桌正面的旗在上面「議事廳內部」一段建好；這裡只管貼在背板上的區徽和彩蛋的噴字
      // 區徽、塗黑、噴字都貼在主席台後面那道牆的「真實牆面」上：按立法會外輪廓的西牆（H→A 邊）定位和定向。
      // （不能假設牆正對議事廳中心：真實輪廓的牆斜了約 10 度，15 米闊的標語會一端浮在空中、另一端陷進牆裡被遮住）
      const lg = D.props.find(q => q.t === 'legco'), co = toPts(lg.council_poly), Hq = co[7], Aq = co[0], WL = hyp(Aq[0] - Hq[0], Aq[1] - Hq[1]), ux = (Aq[0] - Hq[0]) / WL, uz = (Aq[1] - Hq[1]) / WL;
      let nx = -uz, nz = ux; if ((lg.x - Hq[0]) * nx + (lg.z - Hq[1]) * nz < 0) { nx = -nx; nz = -nz; }                  // 指向廳內的法線（lg.x、lg.z＝議事廳的圓心）
      const tw = (p.x - Hq[0]) * ux + (p.z - Hq[1]) * uz, fx0 = Hq[0] + ux * tw, fz0 = Hq[1] + uz * tw, wyaw = Math.atan2(nx, nz), onWall = (m, off, y) => { m.position.set(fx0 + nx * (1.02 + off), y, fz0 + nz * (1.02 + off)); m.rotation.y = wyaw; root.add(m); };      // 背板的正面在牆的內側面前 0.47 米
      const em = texQuad(flagTex('emblem'), 3.6, 3.6); onWall(em, 0.05, 7.4);
      const blk = new THREE.Mesh(new THREE.CircleGeometry(1.72, 20), new THREE.MeshBasicMaterial({ color: 0x0b0b0d, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, side: THREE.DoubleSide })); onWall(blk, 0.09, 7.4); blk.visible = false;
      const spray = texQuad(flagTex('spray'), 14, 3.5); onWall(spray, 0.07, 3.75); spray.visible = false;
      WD.props.push({ t: 'podium', x: p.x, z: p.z, y: 0, zh: p.zh, en: p.en, onEgg() { blk.visible = spray.visible = ensign.visible = banner.visible = true; } });
      continue;
    }
    /* ---------------- 九龍清真寺 ---------------- */
    if (p.t === 'mosque') {
      const b = M.blds.find(q => q.c === 'mosque'); if (!b) continue;
      const pts = ringCCW(b.p), cc = polyCentroid(pts), h = 12.5;
      B.plain.walls(pts, 0, h, whiteB); B.plain.cap(pts, h, lin(0xe4e1d8));
      B.plain.cyl(cc[0], h, cc[1], 7.6, 2.2, 14, whiteB, null, 7.6); B.plain.cyl(cc[0], h + 2.2, cc[1], 7.6, 3.2, 14, whiteB, null, 6.2); B.plain.cyl(cc[0], h + 5.4, cc[1], 6.2, 2.4, 14, whiteB, null, 3.4); B.plain.cyl(cc[0], h + 7.8, cc[1], 3.4, 1.2, 14, whiteB, whiteB, 0.3); B.plain.cyl(cc[0], h + 9, cc[1], 0.12, 1.6, 5, lin(0xd9b23a));
      for (const q of pts) { const x = lerp(q[0], cc[0], 0.07), z = lerp(q[1], cc[1], 0.07); B.plain.cyl(x, h, z, 1.35, 9.5, 8, whiteB); B.plain.cyl(x, h + 9.5, z, 1.75, 0.5, 8, whiteB); B.plain.cyl(x, h + 10, z, 1.2, 2.2, 8, whiteB, null, 0.1); }
      for (let k = 0; k < pts.length; k++) { const a = pts[k], c = pts[(k + 1) % pts.length], L = hyp(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L, nx = dz, nz = -dx;     // 拱窗
        for (let s = 5; s < L - 4; s += 5.2) { const x = a[0] + dx * s + nx * 0.06, z = a[1] + dz * s + nz * 0.06; B.plain.face([x + dx * 1.1, 2.2, z + dz * 1.1], [x - dx * 1.1, 2.2, z - dz * 1.1], [x - dx * 1.1, 9.4, z - dz * 1.1], [x + dx * 1.1, 9.4, z + dz * 1.1], lin(0x54707c)); } }
      continue;
    }
    if (p.t === 'dye') {                    // 清真寺門口的藍色水劑
      const y = yT(p.x, p.z) + WD.LY.m + 0.01, g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x1f5fd0, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6 });
      for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(new THREE.CircleGeometry(k ? 0.9 + hash2(k, 5) * 1.6 : 3.4, 12), mat); c.rotation.x = -Math.PI / 2; c.position.set(p.x + (k ? Math.cos(k * 0.8) * (2.4 + hash2(k, 1) * 2.4) : 0), y, p.z + (k ? Math.sin(k * 0.8) * (2.0 + hash2(1, k) * 3) : 0)); c.scale.y = 0.7; g.add(c); }
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.2), mat); wall.position.set(p.x - 6.6, 1.7, p.z); wall.rotation.y = Math.PI / 2; g.add(wall); root.add(g);
      WD.props.push({ t: 'dye', x: p.x, z: p.z, y: y, zh: p.zh, en: p.en, onEgg() { g.visible = false; } });
      continue;
    }
    if (p.t === 'station') {                // 尖沙咀警署：圍欄水馬 + 藍燈
      const b = M.blds.find(q => q.c === 'station'); if (!b) continue; const cc = polyCentroid(ringCCW(b.p));
      for (let k = 0; k < 12; k++) barrier(cc[0] + 44, cc[1] - 20 + k * 1.75, Math.PI / 2, k % 2 ? lin(0xe9e7e0) : lin(0xd0392e));
      B.plain.box(cc[0] + 30, 2.4, cc[1] + 34, 0.25, 4.8, 0.25, 0, lin(0x2a4f9a)); B.glow.box(cc[0] + 30, 5.0, cc[1] + 34, 0.6, 0.5, 0.6, 0, lin(0x3d7df0)); WD.posts.push([cc[0] + 30, 0, cc[1] + 34, 0.13, 4.8, 0, -1, 0, 1]);
      continue;
    }
    /* ---------------- 中大：民主女神像、旗杆 ---------------- */
    if (p.t === 'statue') {
      const y = yT(p.x, p.z), g = statueMesh(), S = STATUE, ry = Math.atan2(M.W / 2 - p.x, M.H / 2 - p.z), stone = lin(0xc4bfb1);            // 正面朝向校園
      g.position.set(p.x, y, p.z); g.rotation.y = ry; root.add(g);
      B.plain.cyl(p.x, y, p.z, S.plaza, 0.05, 28, stone, stone); B.plain.cyl(p.x, y + 0.05, p.z, S.plaza * 0.66, 0.02, 24, stone, lin(0x9f9a8c)); B.plain.cyl(p.x, y + 0.07, p.z, S.plaza * 0.58, 0.02, 24, stone, lin(0xd2cdc0));      // 像前的圓形廣場
      const pr = { t: 'statue', x: p.x, z: p.z, y: y, r: 1.4, h: S.base + S.tall, hp: 400, zh: p.zh, en: p.en, gone: false, goneT: 0, down: false, still: false, fig: g.fig,
        onEgg() { pr.gone = true; pr.goneT = GS.t; },
        /* 倒下：以像座邊緣為軸翻下去，先慢後快；頭先着地，揚起一陣塵，再輕輕彈一下才靜止 */
        pose() { const k = Math.min(1, (GS.t - pr.goneT) / S.fallT), e = k < 0.8 ? (k / 0.8) * (k / 0.8) : 1 - 0.045 * Math.sin((k - 0.8) / 0.2 * Math.PI); pr.fig.rotation.z = S.tip * e; pr.still = k >= 1;
          if (k >= 0.8 && !pr.down) { pr.down = true; const c = Math.cos(ry), sn = Math.sin(ry); for (const d of [3, 5, 7]) fxDust(p.x - c * (S.half + d), y + 0.3, p.z + sn * (S.half + d), 0xcfc8b6, 9); sfx('thud', p.x, p.z, 1.2); } } };
      setSlabBox(p.x, p.z, S.half * 2, S.half * 2, ry, y, y + S.base); WD.props.push(pr); continue;
    }
    if (p.t === 'flagspot') {
      const y = yT(p.x, p.z); B.plain.cyl(p.x, y, p.z, 0.07, 7.2, 6, lin(0xc9ccd0)); B.plain.cyl(p.x, y, p.z, 0.4, 0.25, 8, lin(0x9a9a94));
      /* 旗的兩面各貼一塊正面朝外的面，兩邊看過去字都是正的（單一雙面貼圖的話，背面的字會左右反轉） */
      const fl = new THREE.Group(), ft = flagTex('slogan'); for (const s of [0, 1]) { const q = texQuad(ft, 4.0, 2.5, { transparent: false, side: THREE.FrontSide }); q.rotation.y = s * Math.PI; q.position.z = s ? -0.012 : 0.012; fl.add(q); }
      fl.position.set(p.x + 2.07, y + 5.85, p.z); fl.visible = false; root.add(fl);
      WD.props.push({ t: 'flagspot', x: p.x, z: p.z, y: y, zh: p.zh, en: p.en, flag: fl, onEgg() { fl.visible = true; } }); continue;
    }
    /* ---------------- 尖沙咀海旁：鐘樓、太空館的圓頂 ---------------- */
    if (p.t === 'clock') {                 // 塔身是地圖數據裡那幢紅磚樓；石腰線、四面鐘、八角塔頂都跟着塔身的座向
      const b = M.blds.find(q => q.k === 'redbrick' && inPoly(p.x, p.z, ringCCW(q.p))); if (!b) continue;
      const F = frame(ringCCW(b.p), 0, 1), x = F.cx, z = F.cz, y = yT(x, z), st = lin(0xd9d2c0), H = b.h, yc = y + H - 3.6, wu = F.hu * 2 + 0.8, wn = F.hn * 2 + 0.8;
      for (const h of [0.5, 9, 18, 27]) B.plain.box(x, y + h, z, wu, 0.7, wn, F.yaw, st);
      B.plain.box(x, yc, z, wu + 0.2, 7.2, wn + 0.2, F.yaw, st, lin(0xc9c2b0));
      dials(F.at, F.hu + 0.5, F.hn + 0.5, yc, 5);
      B.plain.cyl(x, y + H, z, 3.0, 3.0, 8, st); B.plain.cyl(x, y + H + 3.0, z, 3.3, 0.4, 8, st); B.plain.cyl(x, y + H + 3.4, z, 2.9, 2.6, 8, lin(0x6f8f86), null, 0.5); B.plain.cyl(x, y + H + 6.0, z, 0.12, 2.6, 6, lin(0x8a8f92));
      continue;
    }
    if (p.t === 'dome') {                  // 太空館：蛋形的館身，一圈矮牆上面是一層層向上收窄的白色圓頂
      const b = M.blds.find(q => q.c === 'dome'); if (!b) continue;
      const pts = ringCCW(b.p), c = polyCentroid(pts), wh = lin(0xf2f1ec), n = 9; let r = 0; for (const q of pts) r += hyp(q[0] - c[0], q[1] - c[1]) / pts.length;
      B.plain.walls(pts, 0, p.y0, wh, 3.2, 3.2); B.plain.cap(pts, p.y0, lin(0xdedbd2));
      for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI / 2, a1 = (k + 1) / n * Math.PI / 2; B.plain.cyl(c[0], p.y0 + Math.sin(a0) * r * 0.82, c[1], Math.cos(a0) * r * 0.97, (Math.sin(a1) - Math.sin(a0)) * r * 0.82, 20, wh, lin(0xf7f6f2), Math.cos(a1) * r * 0.97); }
      continue;
    }
    /* ---------------- 中環：滙豐總行、終審法院、中銀大廈、和平紀念碑；碼頭的小鐘樓 ---------------- */
    if (p.t === 'hsbc') {                  // 三排樓身由前至後一級級高上去；正面兩對鋼柱，柱間每隔幾層一組人字形吊架；樓底架空，門口一對銅獅
      const b = M.blds.find(q => q.c === 'hsbc'); if (!b) continue;
      const F = frame(ringCCW(b.p), 0, -1), H = b.h, W = F.hu * 0.74, D = F.hn * 0.9, gl = WD.bk('glassdark'), st = lin(0xa3a9ad), st2 = lin(0x80878c), dk = lin(0x1c2228), P3 = (a, n, y) => { const q = F.at(a, n); return [q[0], y, q[1]]; };
      const slab = [[D / 3, D, H * 0.72], [-D / 3, D / 3, H], [-D, -D / 3, H * 0.86]];
      for (const s of slab) { const r = F.ring(-W, W, s[0], s[1]); gl.walls(r, 12, s[2], [1, 1, 1], 3.4, 3.6); B.plain.cap(r, s[2], st2); B.plain.cap(r, 12, dk, true); addSlabPoly(r, 12, s[2]); }
      { const r = F.ring(-W * 0.5, W * 0.5, -D * 0.7, D * 0.7); B.plain.walls(r, 0, 12, dk, 3.2, 3.2); setSlabPoly(r, 0, H); }                                     // 架空層中間的大堂；其餘的樓底是空的，人可以穿過去
      for (const s of [[D + 0.7, slab[0][2]], [-D - 0.7, slab[2][2]], [D / 3 + 0.7, H], [-D / 3 - 0.7, H]]) for (const a of [-W * 0.56, -W * 0.44, W * 0.44, W * 0.56]) { const q = F.at(a, s[0]); B.plain.box(q[0], (s[1] + 2) / 2, q[1], 1.5, s[1] + 2, 1.5, F.yaw, st); addSolid(boxPts(q[0], q[1], 1.5, 1.5, F.yaw), 0, s[1] + 2); WD.posts.push([q[0], 0, q[1], 0.8, s[1] + 2, 0, -1, 0, 1]); }      // 鋼柱
      for (const s of [[D + 0.7, slab[0][2], 12], [-D - 0.7, slab[2][2], 12], [D / 3 + 0.7, H, slab[0][2]], [-D / 3 - 0.7, H, slab[2][2]]]) { const n = s[0], gap = (slab[0][2] - 12) / 4;
        for (let y = s[1] - 1; y > s[2] + gap * 0.6; y -= gap) { B.plain.beam(P3(-W - 1, n, y), P3(W + 1, n, y), 0.9, 1.5, st2);                                                        // 橫樑
          B.plain.beam(P3(-W * 0.5, n, y), P3(0, n, y - gap * 0.52), 0.8, 0.8, st); B.plain.beam(P3(W * 0.5, n, y), P3(0, n, y - gap * 0.52), 0.8, 0.8, st);                          // 柱間的人字吊架
          B.plain.beam(P3(-W * 0.5, n, y), P3(-W, n, y - gap * 0.52), 0.8, 0.8, st); B.plain.beam(P3(W * 0.5, n, y), P3(W, n, y - gap * 0.52), 0.8, 0.8, st); } }                   // 向兩邊挑出去的一半
      { const q = F.at(0, 0); B.plain.box(q[0], H + 2, q[1], W * 0.9, 4, D * 0.3, F.yaw, st2); }
      for (const o of [-10, 10]) { const bz = lin(0x4f3f28), bz2 = lin(0x6b5636), L = (da, dn, y, sx, sy, sz, c1, c2) => { const q = F.at(o + da, D + 5 + dn); B.plain.box(q[0], y, q[1], sx, sy, sz, F.yaw, c1, c2); };          // 銅獅：伏在石座上，頭向外
        L(0, 0, 0.55, 1.7, 1.1, 3.6, lin(0x8f8a80), lin(0xa39d92)); L(0, -0.2, 1.5, 1.0, 0.8, 2.3, bz, bz2); L(0, -1.0, 1.62, 1.2, 1.0, 0.9, bz, bz2); L(0, 0.75, 1.85, 1.25, 1.25, 0.9, bz2, bz); L(0, 1.25, 2.25, 0.8, 0.85, 0.8, bz, bz2);
        L(-0.36, 1.35, 1.25, 0.3, 0.3, 1.1, bz, bz2); L(0.36, 1.35, 1.25, 0.3, 0.3, 1.1, bz, bz2); L(0, 1.68, 2.1, 0.42, 0.3, 0.2, bz2); { const q = F.at(o, D + 5); setSlabBox(q[0], q[1], 1.7, 3.6, F.yaw, 0, 2.6); } }
      continue;
    }
    if (p.t === 'cfa') {                   // 兩層高的花崗石樓：台基、四周一圈柱廊、東西兩面的三角楣、中央圓頂
      const b = M.blds.find(q => q.c === 'cfa'); if (!b) continue;
      const F = frame(ringCCW(b.p), -1, 0), hu = F.hu, hn = F.hn, st = lin(0xdcd8cc), st2 = lin(0xc6c1b3), sh = lin(0x4a5257), cu = lin(0x7d8a86), Y0 = 0.9, HC = 9.4, YT = Y0 + HC + 1.9;
      B.plain.walls(F.ring(-hu, hu, -hn, hn), 0, Y0, st2, 3.2, 3.2); B.plain.cap(F.ring(-hu, hu, -hn, hn), Y0, st2);
      B.plain.walls(F.ring(-hu + 3, hu - 3, -hn + 3, hn - 3), Y0, Y0 + HC, sh, 3.2, 3.2);                                                                        // 柱廊深處（在陰影裡）
      for (const q of [[-hu + 3, hu - 3, hn - 3.02, hn - 3], [-hu + 3, hu - 3, -hn + 3, -hn + 3.02]]) for (let a = q[0] + 2; a < q[1] - 1; a += 4) B.plain.walls(F.ring(a, a + 1.6, q[2] - 0.05, q[3] + 0.05), Y0, Y0 + HC, st, 3.2, 3.2);   // 柱間的牆墩
      B.plain.walls(F.ring(-hu, hu, -hn, hn), Y0 + HC, YT, st, 3.2, 3.2); B.plain.cap(F.ring(-hu, hu, -hn, hn), YT, st2); B.plain.cap(F.ring(-hu, hu, -hn, hn), Y0 + HC, st2, true);
      const col = (a, n) => { const q = F.at(a, n); B.plain.cyl(q[0], Y0, q[1], 0.46, HC, 8, st); B.plain.box(q[0], Y0 + 0.2, q[1], 1.2, 0.4, 1.2, F.yaw, st2); };
      for (let k = 0, m = Math.round((2 * hu - 1.6) / 3.7); k <= m; k++) { const a = -hu + 0.8 + (2 * hu - 1.6) * k / m; col(a, hn - 0.8); col(a, -hn + 0.8); }
      for (let k = 1, m = Math.round((2 * hn - 1.6) / 3.7); k < m; k++) { const n = -hn + 0.8 + (2 * hn - 1.6) * k / m; col(hu - 0.8, n); col(-hu + 0.8, n); }
      for (const sd of [1, -1]) { const pw = Math.min(9, hu * 0.42), a = F.at(-pw, sd * hn), c = F.at(pw, sd * hn), t = F.at(0, sd * hn), A = [a[0], YT, a[1]], C = [c[0], YT, c[1]], T = [t[0], YT + 3.4, t[1]]; B.plain.face(A, C, T, T, st); B.plain.face(C, A, T, T, st); }      // 三角楣
      B.plain.cyl(F.cx, YT, F.cz, 6.4, 3.6, 16, st); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; B.plain.cyl(F.cx + Math.cos(a) * 6.5, YT, F.cz + Math.sin(a) * 6.5, 0.4, 3.6, 6, st2); }
      B.plain.cyl(F.cx, YT + 3.6, F.cz, 6.8, 0.5, 16, st2); B.plain.cyl(F.cx, YT + 4.1, F.cz, 6.2, 1.7, 16, cu, null, 5.5); B.plain.cyl(F.cx, YT + 5.8, F.cz, 5.5, 1.6, 16, cu, null, 4.1); B.plain.cyl(F.cx, YT + 7.4, F.cz, 4.1, 1.3, 16, cu, null, 2.2); B.plain.cyl(F.cx, YT + 8.7, F.cz, 2.2, 0.7, 16, cu, cu, 1.1);
      B.plain.cyl(F.cx, YT + 9.4, F.cz, 1.0, 2.0, 8, st); B.plain.cyl(F.cx, YT + 11.4, F.cz, 1.3, 1.3, 8, cu, null, 0.15); B.plain.cyl(F.cx, YT + 12.7, F.cz, 0.07, 1.4, 5, lin(0xb8923a));
      continue;
    }
    if (p.t === 'boc') {                   // 正方形的平面沿對角線分成四個三角柱，一個比一個高，各自斜頂；外牆有白色斜撐，頂上兩支桅杆
      const b = M.blds.find(q => q.c === 'boc'); if (!b) continue;
      const pts = ringCCW(b.p), c = polyCentroid(pts), H = b.h, gl = WD.bk('glass'), wh = lin(0xe8ecee), roof = lin(0x9fc0d2), hs = [0.38, 0.56, 0.76, 1];
      for (let k = 0; k < pts.length; k++) { const a = pts[k], d = pts[(k + 1) % pts.length], h = H * hs[k % 4], L = hyp(d[0] - a[0], d[1] - a[1]), nx = (d[1] - a[1]) / L * 0.35, nz = -(d[0] - a[0]) / L * 0.35, top = [c[0], h + H * 0.08, c[1]];
        gl.walls(ringCCW([a[0], a[1], d[0], d[1], c[0], c[1]]), 0, h, [1, 1, 1], 3.4, 3.6); B.plain.face([a[0], h, a[1]], [d[0], h, d[1]], top, top, roof); B.plain.face([d[0], h, d[1]], [a[0], h, a[1]], top, top, roof);
        for (let y = 0; y + L * 0.7 <= h + 1; y += L * 0.7) { B.plain.beam([a[0] + nx, y, a[1] + nz], [d[0] + nx, y + L * 0.7, d[1] + nz], 0.5, 0.9, wh); B.plain.beam([d[0] + nx, y, d[1] + nz], [a[0] + nx, y + L * 0.7, a[1] + nz], 0.5, 0.9, wh); }
        /* 最低一層斜撐由牆角的地面升起：頭頂過不去的一截分三段登記，越遠離牆角越高 */
        if (L * 0.7 <= h + 1) for (const [P, Q] of [[a, d], [d, a]]) { const ux = (Q[0] - P[0]) / L, uz = (Q[1] - P[1]) / L, yw = Math.atan2(-uz, ux);
          for (const [s0, s1, lo, hi] of [[0.6, 1.5, 0, 1.6], [1.5, 2.4, 0.5, 2.2], [2.4, 3.3, 1.1, 2.9]]) addSolid(boxPts(P[0] + nx + ux * (s0 + s1) / 2, P[1] + nz + uz * (s0 + s1) / 2, s1 - s0, 0.5, yw), lo, hi); }
        B.plain.box(a[0], h / 2, a[1], 1.4, h, 1.4, 0, wh); addSolid(boxPts(a[0], a[1], 1.4, 1.4, 0), 0, h); }
      for (const s of [-1, 1]) B.plain.cyl(c[0] + s * 5, H, c[1] + s * 5, 0.55, 54, 6, wh, null, 0.2);
      continue;
    }
    if (p.t === 'cenotaph') {              // 和平紀念碑：兩級石階、碑座、碑身、頂上的石棺；闊的兩面各有一個花環，座向跟皇后像廣場
      const y = yT(p.x, p.z), yaw = (p.ang || 0) * Math.PI / 180, st = lin(0xd9d5c9), st2 = lin(0xc4bfb1);
      B.plain.box(p.x, y + 0.2, p.z, 9, 0.4, 6.2, yaw, st2, st); B.plain.box(p.x, y + 0.6, p.z, 7, 0.4, 4.4, yaw, st2, st); B.plain.box(p.x, y + 1.6, p.z, 4.4, 1.6, 2.6, yaw, st); B.plain.box(p.x, y + 6.0, p.z, 3.4, 7.2, 2.0, yaw, st, st2);
      B.plain.box(p.x, y + 10.0, p.z, 3.0, 0.8, 1.8, yaw, st2, st); B.plain.box(p.x, y + 10.9, p.z, 2.5, 1.0, 1.2, yaw, st, st2);
      for (const s of [1.02, -1.02]) B.plain.box(p.x + Math.sin(yaw) * s, y + 5.2, p.z + Math.cos(yaw) * s, 1.2, 1.2, 0.06, yaw, lin(0x5d6b5a));
      addSolid(boxPts(p.x, p.z, 9, 6.2, yaw), y, y + 0.4); addSolid(boxPts(p.x, p.z, 7, 4.4, yaw), y, y + 0.8); setSlabBox(p.x, p.z, 4.4, 2.6, yaw, y, y + 11.4); continue;          // 兩級石階踏得上去
    }
    if (p.t === 'ferry') { const b = M.blds.find(q => q.c === 'ferry'); if (b) { const pts = ringCCW(b.p), c = deepest(pts); turret(c[0], c[1], b.h, frame(pts, 0, 1).yaw); } continue; }
    if (p.t === 'hall') {                  // 文化中心：沒有窗的面磚大樓，屋頂由中線向兩端斜上去，牆身沿着樓的輪廓一路砌到屋頂
      const b = M.blds.find(q => q.c === 'hall'); if (!b) continue;
      const pts = ringCCW(b.p), F = frame(pts, 0, 1), h = b.h, o = F.at(0, 0), e = F.at(1, 0), ux = e[0] - o[0], uz = e[1] - o[1], al = q => (q[0] - o[0]) * ux + (q[1] - o[1]) * uz, wh = lin(0xe9e4da), wh2 = lin(0xd6d0c4);
      for (const s of [[-1, 20], [1, 11]]) { const y = q => h + Math.max(0, s[0] * al(q)) / F.hu * s[1], half = [];          // 中線這一側的半幢樓
        for (let k = 0; k < pts.length; k++) { const A = pts[k], C = pts[(k + 1) % pts.length], da = s[0] * al(A), dc = s[0] * al(C); if (da >= 0) half.push(A); if ((da > 0 && dc < 0) || (da < 0 && dc > 0)) { const t = da / (da - dc); half.push([lerp(A[0], C[0], t), lerp(A[1], C[1], t)]); } }
        if (half.length < 3) continue;
        B.plain.cap(half, (x, z) => y([x, z]), wh2);
        for (let k = 0; k < half.length; k++) { const A = half[k], C = half[(k + 1) % half.length], ya = y(A), yc = y(C); if (ya - h < 0.05 && yc - h < 0.05) continue; B.plain.face([C[0], h, C[1]], [A[0], h, A[1]], [A[0], ya, A[1]], [C[0], yc, C[1]], wh); } }
      continue;
    }
    /* ---------------- 港島：電車、避風塘的船、午炮、金紫荊廣場 ---------------- */
    if (p.t === 'tram') { tramCar(p.x, p.z, p.ang); continue; }
    if (p.t === 'boats') {                 // 舢舨、遊艇、漁船，泊在避風塘裡
      const q = p.pts, y = WD.LY.a + 0.02;
      for (let i = 0; i < q.length; i += 4) { const x = q[i], z = q[i + 1], a = q[i + 2], yaw = -a, c = Math.cos(a), sn = Math.sin(a), at = (f, o) => [x + c * f - sn * o, z + sn * f + c * o];
        if (q[i + 3] === 0) { const b = at(3.5, 0), m = at(-0.6, 0); B.plain.box(x, y + 0.3, z, 6.2, 0.6, 2.0, yaw, lin(0x6a4a30), lin(0x8a6a48)); B.plain.box(b[0], y + 0.35, b[1], 1.0, 0.5, 1.3, yaw, lin(0x6a4a30)); B.plain.box(m[0], y + 1.25, m[1], 3.2, 0.12, 2.1, yaw, lin(0x2f6b4a));
          for (const f of [-2.1, 0.9]) for (const o of [-0.95, 0.95]) { const t = at(f, o); B.plain.box(t[0], y + 0.9, t[1], 0.08, 0.7, 0.08, yaw, lin(0x3a3a3a)); } }
        else if (q[i + 3] === 1) { const b = at(5.0, 0), m = at(-0.8, 0), t = at(1.2, 0); B.plain.box(x, y + 0.45, z, 9.0, 0.9, 2.6, yaw, lin(0xf2f1ec), lin(0xd9d3c2)); B.plain.box(b[0], y + 0.5, b[1], 1.4, 0.7, 1.5, yaw, lin(0xf2f1ec));
          B.plain.box(m[0], y + 1.25, m[1], 3.4, 0.7, 1.9, yaw, lin(0xe6e4dc), lin(0xf4f3ee)); B.plain.box(m[0], y + 1.3, m[1], 3.0, 0.3, 1.94, yaw, lin(0x24303a)); B.plain.box(t[0], y + 5.4, t[1], 0.1, 9.0, 0.1, yaw, lin(0xc9ccd0)); }
        else { const b = at(6.1, 0), m = at(-3.2, 0), t = at(1.5, 0); B.plain.box(x, y + 0.6, z, 11.0, 1.2, 3.4, yaw, lin(0x27425a), lin(0x8a7a5c)); B.plain.box(b[0], y + 0.8, b[1], 1.6, 1.1, 2.0, yaw, lin(0x27425a));
          B.plain.box(m[0], y + 2.1, m[1], 3.4, 1.8, 2.8, yaw, lin(0xe9e6dc), lin(0x9a3a2e)); B.plain.box(m[0], y + 2.3, m[1], 3.0, 0.6, 2.84, yaw, lin(0x24303a)); B.plain.box(t[0], y + 3.2, t[1], 0.12, 4.0, 0.12, yaw, lin(0x5a4a3a)); } }
      continue;
    }
    if (p.t === 'gun') {                   // 海旁的午炮：炮台、炮座、炮管、護盾，四角有鏈柱
      const y = yT(p.x, p.z), a = Math.atan2(p.dz - p.z, p.dx - p.x), c = Math.cos(a), sn = Math.sin(a), navy = lin(0x1d2733);
      B.plain.box(p.x, y + 0.08, p.z, 7, 0.16, 6, -a, lin(0xb9b5aa), lin(0xcfcbc0)); B.plain.cyl(p.x, y + 0.16, p.z, 0.55, 0.2, 10, navy); B.plain.cyl(p.x, y + 0.36, p.z, 0.32, 0.85, 8, navy, null, 0.22);
      B.plain.beam([p.x - c * 0.7, y + 1.3, p.z - sn * 0.7], [p.x + c * 0.5, y + 1.36, p.z + sn * 0.5], 0.34, 0.34, navy); B.plain.beam([p.x + c * 0.5, y + 1.36, p.z + sn * 0.5], [p.x + c * 2.5, y + 1.48, p.z + sn * 2.5], 0.15, 0.15, navy);
      B.plain.beam([p.x + c * 2.42, y + 1.475, p.z + sn * 2.42], [p.x + c * 2.52, y + 1.481, p.z + sn * 2.52], 0.19, 0.19, lin(0xb8923a)); B.plain.box(p.x + c * 0.45, y + 1.38, p.z + sn * 0.45, 0.06, 0.9, 1.3, -a, navy);
      for (const f of [-3.3, 3.3]) for (const o of [-2.8, 2.8]) B.plain.cyl(p.x + c * f - sn * o, y + 0.16, p.z + sn * f + c * o, 0.07, 0.8, 6, lin(0x2a2c2e));
      addSolid(boxPts(p.x + c * 0.9, p.z + sn * 0.9, 3.3, 0.4, -a), y + 1.05, y + 1.65); setSlabBox(p.x, p.z, 1.3, 1.3, -a, y, y + 1.5); continue;          // 伸出去的炮管，然後是炮座
    }
    if (p.t === 'wheel') {                 // 海旁的摩天輪：兩個大圓環、輻條、一圈吊艙，兩邊各一組人字形支架，下面是上落客的平台
      const y = yT(p.x, p.z), al = hyp(p.dx - p.x, p.dz - p.z), nx = (p.dx - p.x) / al, nz = (p.dz - p.z) / al, ux = -nz, uz = nx, yaw = Math.atan2(-uz, ux), R = 27, H = 31, N = 28, wh = lin(0xf1f0ea), gy = lin(0xb9bcc0);
      const at = (a, r, o) => [p.x + ux * Math.cos(a) * r + nx * o, y + H + Math.sin(a) * r, p.z + uz * Math.cos(a) * r + nz * o];
      for (const o of [-1.2, 1.2]) for (let k = 0; k < N; k++) B.plain.beam(at(k / N * TAU, R, o), at((k + 1) / N * TAU, R, o), 0.35, 0.35, wh);
      for (let k = 0; k < N; k += 2) { const a = k / N * TAU, g = at(a, R + 0.2, 0); B.plain.beam(at(a, 1.2, 0), at(a, R, 0), 0.14, 0.14, gy); B.plain.box(g[0], g[1] - 1.9, g[2], 2.6, 2.6, 2.2, yaw, wh, lin(0xd9d6cc)); B.plain.box(g[0], g[1] - 1.7, g[2], 2.64, 1.0, 2.24, yaw, lin(0x2b3a45)); }
      B.plain.beam(at(0, 0, -3.2), at(0, 0, 3.2), 1.6, 1.6, gy);
      for (const o of [-3, 3]) for (const sd of [-1, 1]) { const f = [p.x + ux * sd * 11 + nx * o * 1.6, y, p.z + uz * sd * 11 + nz * o * 1.6]; B.plain.beam(f, at(0, 0, o), 0.9, 0.9, wh); setSlabBox(f[0], f[2], 2.4, 2.4, 0, y, y + 4); }
      B.plain.box(p.x, y + 0.5, p.z, 26, 1.0, 9, yaw, lin(0xcfcbc0), lin(0xdedbd2)); setSlabBox(p.x, p.z, 26, 9, yaw, y, y + 1.0); continue;
    }
    if (p.t === 'bauhinia') {              // 金紫荊像；北面兩支旗杆，東面的掛國旗，西面的掛區旗
      const y = yT(p.x, p.z), st = bauhiniaMesh(), F = BAUHINIA, top = y + F.pole - F.fh / 2 - 0.3, lo = y + F.fh / 2 + 0.4, flags = [];
      st.position.set(p.x, y, p.z); root.add(st); setSlabBox(p.x, p.z, 5.2, 5.2, 0, y, y + 3.2);
      const hoist = (kind, x) => { const g = bauhiniaFlag(kind); g.position.set(x, top, p.dz); root.add(g); return g; };
      for (const sd of [1, -1]) { const x = p.dx + sd * F.gap; bauhiniaPole(B.plain, x, y, p.dz); setSlabBox(x, p.dz, 0.6, 0.6, 0, y, y + F.pole); flags.push(hoist(sd > 0 ? 'prc' : 'hksar', x)); }
      const black = hoist('blackbauhinia', p.dx + F.gap); black.visible = false;
      const down = [1, -1].map(sd => { const m = bauhiniaDaubed(sd); m.position.x += p.dx + sd * F.gap; m.position.y += y; m.position.z += p.dz; m.visible = false; root.add(m); return m; });
      const pr = { t: 'bauhinia', x: p.dx, z: p.dz, y, zh: p.zh, en: p.en, gone: false, goneT: 0, still: false,
        onEgg() { pr.gone = true; pr.goneT = GS.t; },
        /* 先降旗，旗落地、塗黑；然後黑洋紫荊旗升上東面那支旗杆 */
        pose() { const t = GS.t - pr.goneT, k1 = clamp(t / F.downT, 0, 1), k2 = clamp((t - F.downT - 0.4) / F.upT, 0, 1);
          for (const f of flags) { f.position.y = lerp(top, lo, k1); f.visible = k1 < 1; } for (const m of down) m.visible = k1 >= 1;
          black.visible = k1 >= 1 && t > F.downT + 0.4; black.position.y = lerp(lo, top, k2); pr.still = k2 >= 1; } };
      WD.props.push(pr); continue;
    }
    /* ---------------- 理大：紅館、被焚裝甲車、游繩、水炮車 ---------------- */
    if (p.t === 'coliseum') {              // 紅館：倒轉的金字塔。平台上一圈玻璃大堂，四面牆由大堂頂向外斜上去，頂大底小
      const b = M.blds.find(q => q.c === 'coliseum'); if (!b) continue;
      const top = ringCCW(b.p), c = polyCentroid(top), H = b.h, base = top.map(q => [lerp(c[0], q[0], 0.58), lerp(c[1], q[1], 0.58)]), wh = lin(0xe6e3da), wh2 = lin(0xd3d0c6), deck = lin(0xb9b6ad);
      B.plain.walls(top, 0, 1.6, wh2); B.plain.cap(top, 1.6, deck); B.plain.walls(base, 1.6, 6.5, lin(0x2b3138));
      for (let k = 0; k < top.length; k++) { const A = top[k], C = top[(k + 1) % top.length], a = base[k], e = base[(k + 1) % top.length]; B.plain.face([e[0], 6.5, e[1]], [a[0], 6.5, a[1]], [A[0], H - 3, A[1]], [C[0], H - 3, C[1]], k & 1 ? wh : wh2); }
      B.plain.walls(top, H - 3, H, wh); B.plain.cap(top, H, deck); continue;
    }
    if (p.t === 'wreck') { const m = makeVehicleMesh(p.kind, true); m.position.set(p.x, p.h, p.z); m.rotation.y = (p.ang || 0) * Math.PI / 180; root.add(m);
      setSlabBox(p.x, p.z, 5.8, 2.5, m.rotation.y, 0, p.h + 2.6); WD.wrecks.push({ x: p.x, y: p.h + 2.4, z: p.z }); continue; }
    if (p.t === 'rope') { B.plain.box((p.x + p.dx) / 2, p.h / 2 + 0.4, (p.z + p.dz) / 2, 0.06, p.h + 1.2, 0.06, 0, lin(0xb08a4a)); B.plain.box(p.x, p.h + 1.15, p.z, 0.5, 0.12, 0.5, 0, lin(0xe8871f));
      WD.ropes.push({ x: p.x, z: p.z, y: p.h, dx: p.dx, dz: p.dz, zh: p.zh, en: p.en }); continue; }
    if (p.t === 'dyed') { const yaw = (p.ang || 0) * Math.PI / 180;            // 水炮車噴過的路面：一灘灘藍色水漬
      for (let k = 0; k < 26; k++) { const d = 6 + rng() * 26, a = yaw + (rng() - 0.5) * 0.5, x = p.x + Math.cos(a) * d, z = p.z - Math.sin(a) * d; if (inWorld(x, z) && WD.hi[cellOf(x, z)] === 0) { const s = 0.5 + rng() * 1.6; B.mark.face([x - s, yT(x, z) + WD.LY.m + 0.005, z - s * 0.7], [x - s, yT(x, z) + WD.LY.m + 0.005, z + s * 0.7], [x + s, yT(x, z) + WD.LY.m + 0.005, z + s * 0.7], [x + s, yT(x, z) + WD.LY.m + 0.005, z - s * 0.7], lin(0x2a62c9)); } }
      continue; }
  }

  /* ---------------- 各圖的環境陳設（水馬、磚頭、雜物） ---------------- */
  const dry = (x, z) => inWorld(x, z) && WD.hi[cellOf(x, z)] < 0.5 && !WD.block[cellOf(x, z)];                    // 是空地，不是樓，也不是海
  const litter = (cx, cz, r, n) => { for (let k = 0; k < n; k++) { const a = rng() * TAU, d = Math.sqrt(rng()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, col = lin(rng() > 0.25 ? 0xa35a3e : 0x8a8f92), yaw = rng() * 3; if (dry(x, z)) B.plain.box(x, 0.06, z, 0.22, 0.1, 0.11, yaw, col); } };
  /* 一個據點的陳設：攻方來路（from）上幾列水馬作掩護，地上散落磚頭 */
  const dress = (cx, cz, r, from) => { const dx = cx - from[0], dz = cz - from[1], l = hyp(dx, dz), ux = dx / l, uz = dz / l;
    for (const t of [[-r - 5, 5], [-r + 6, -6], [r - 4, 4]]) { const x = cx + ux * t[0] - uz * t[1], z = cz + uz * t[0] + ux * t[1]; let ok = true; for (let k = -1; k <= 1; k++) if (!dry(x - uz * k * 1.75, z + ux * k * 1.75)) ok = false; if (ok) coverRow(x, z, -uz, ux, 3); }
    litter(cx, cz, r + 8, 70); };
  if (M.id === 'cuhk') {
    /* 東鐵綫的鐵絲網：把校園與公路一側隔開，二號橋成為唯一通道 */
    { const rl = M.rail.slice().sort((a, b) => Math.min(a[1], a[a.length - 1]) - Math.min(b[1], b[b.length - 1])); let line = []; for (const r of rl) { let p = toPts(r); if (p[0][1] > p[p.length - 1][1]) p.reverse(); line = line.concat(p); }
      line = resample(line, 5); const cs = crossSections(line), GW = WD.GW, fc = lin(0x4d6a58), pc = lin(0x7d8488), F = line.map((p, i) => [p[0] - cs[i][0] * 3.4, p[1] - cs[i][1] * 3.4]);
      for (let i = 0; i + 1 < F.length; i++) { const a = F[i], b = F[i + 1], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue; const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz * 0.8, nz = dx * 0.8, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if (!inWorld(mx, mz)) continue; const y = yT(mx, mz), mc = cellOf(mx, mz), sunk = WD.kind[mc] === 2 && WD.lo[mc] < y + 2.7;          // 引橋實心的一段：鐵絲網被橋身蓋住，不用畫
        if (!sunk) { B.plain.box(mx, y + 1.25, mz, L + 0.05, 2.3, 0.06, Math.atan2(-dz, dx), fc); B.plain.box(a[0], y + 1.3, a[1], 0.1, 2.6, 0.1, 0, pc); }
        addSolid(boxPts(mx, mz, L + 1, THIN, Math.atan2(-dz, dx)), 0, 2.4, true);
        fillPoly([[a[0] - dx * 0.5 + nx, a[1] - dz * 0.5 + nz], [b[0] + dx * 0.5 + nx, b[1] + dz * 0.5 + nz], [b[0] + dx * 0.5 - nx, b[1] + dz * 0.5 - nz], [a[0] - dx * 0.5 - nx, a[1] - dz * 0.5 - nz]], (ix, iz) => { const c = iz * GW + ix, t = WD.terr[c]; WD.sh.flag[c] |= 1;
          if (WD.kind[c] === 2) WD.lo[c] = t; else if (WD.hi[c] < t + 2.4) { WD.lo[c] = t; WD.hi[c] = t + 2.4; WD.kind[c] = 0; } }); } }
    const d = M.decks[0].p;                 // 二號橋：橋頭的水馬與滿地雜物
    coverRow(d[0] - 12, d[1] - 11, 0.1, 1, 3); coverRow(d[0] - 12, d[1] + 9, 0.1, 1, 3); coverRow(d[0] - 34, d[1] + 22, 0.7, -0.7, 4);
    debris(d[3] + 20, d[4], 16, 120); debris(520, 129, 18, 60);
    for (let k = 0; k < 90; k++) { const x = d[3] + 22 + rng() * 44, z = d[4] + 10 + rng() * 60; if (inWorld(x, z) && WD.hi[cellOf(x, z)] === 0 && WD.terr[cellOf(x, z)] < 1) B.plain.box(x, 0.2, z, 0.3 + rng() * 0.9, 0.3, 0.3 + rng() * 0.5, rng() * 3, lin([0x8a8f92, 0xa35a3e, 0x6d4a2f, 0x2c333d][k % 4])); }
  }
  if (M.id === 'polyu') {
    const s = M.stairs[0]; debris(s.a[0] - 8, s.a[1] + 14, 26, 320); debris(M.design.spawn.pol[0][0] + 60, M.design.spawn.pol[0][1] - 20, 30, 160);
    { const sx = s.b[0] - s.a[0], sz = s.b[1] - s.a[1], sl = hyp(sx, sz), nx = -sz / sl, nz = sx / sl; const o = s.w / 2 + 4.6; coverRow(s.a[0] + nx * o + sx / sl * 1.2, s.a[1] + nz * o + sz / sl * 1.2, nx, nz, 4); coverRow(s.a[0] - nx * o + sx / sl * 1.2, s.a[1] - nz * o + sz / sl * 1.2, nx, nz, 4); }
    for (let k = 0; k < 14; k++) { const x = s.a[0] - 12 + rng() * 22, z = s.a[1] + 2 + rng() * 9; B.plain.cyl(x, 0.02, z, 0.62, 0.42, 8, lin([0xf2c230, 0xe6b422, 0xf5cf45, 0xdcab1c, 0xf2c230][k % 5]), null, 0.03); }   // 棄置雨傘（一律黃色，深淺略有不同）
  }
  if (M.id === 'tamar') {
    const cp = D.props.find(q => q.t === 'legco');                        // 示威區的鐵馬與水馬（位置由議事廳的圓心量起）
    for (let k = 0; k < 8; k++) barrier(cp.x + 45 + (k % 2) * 0.4, cp.z + 30 + k * 1.75, Math.PI / 2, k % 2 ? W1 : R1);
    for (let k = 0; k < 5; k++) barrier(cp.x + 16 + k * 1.75, cp.z + 88, 0, k % 2 ? W1 : R1);
    debris(cp.x + 40, cp.z + 62, 22, 90);
    /* 連儂牆：天橋落地的梯台是實心的（見 11_build.js 的 wallDeck），朝議事廳的一面由地面到護欄頂貼滿便利貼 */
    const ld = lennonDeck(M);
    if (ld) { const p = ld.p, m = p.length, ax = p[m - 6], az = p[m - 5], ah = p[m - 4], bx = p[m - 3], bz = p[m - 2], L = hyp(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L;
      const sd = (cp.x - ax) * -uz + (cp.z - az) * ux > 0 ? 1 : -1, nx = -uz * sd, nz = ux * sd, yaw = Math.atan2(-nz, nx), off = ld.w / 2 + 0.02;
      for (let k = 0; k < 300; k++) { const t = 0.03 + rng() * 0.93, y = 0.35 + rng() * 2.6; if (y > ah * (1 - t) + 0.95) continue;
        B.mark.box(ax + ux * L * t + nx * off, y, az + uz * L * t + nz * off, 0.03, 0.2, 0.2, yaw, lin([0xf2e25a, 0xf59ac0, 0x8fd3f0, 0xa6e38a, 0xf7b15c][k % 5])); } }
    /* 行動在中環的兩個防區：據點各有水馬和磚頭 */
    for (const S of OPS.tamar.S.slice(0, 2)) for (const o of S.o) dress(o[0], o[1], o[2], S.att[0]);
  }
  if (M.id === 'tst') { const sp = D.spawn.prot[0]; debris(sp[0] - 10, sp[1] - 140, 26, 160); debris(sp[0] - 24, sp[1] - 330, 20, 120);
    coverRow(sp[0] - 22, sp[1] - 96, 1, -0.07, 3); coverRow(sp[0] + 4, sp[1] - 122, 1, -0.07, 3);
    for (const S of OPS.tst.S.slice(-2)) for (const o of S.o) dress(o[0], o[1], o[2], S.att[0]); }          // 海旁的兩個防區：梳士巴利道、鐘樓
  if ((M.base || M.id) === 'cwb') {          // base：沿用這一帶街道的其他地圖，手造的樓宇外形一樣放上去
    /* 會議展覽中心新翼：一層層向內收的白色屋頂 */
    for (const pts of named('香港會議展覽中心')) { const cc = polyCentroid(pts), wh = lin(0xf2f1ec); let y0 = 30;
      for (const t of [[0.9, 4], [0.74, 3.5], [0.55, 3], [0.33, 2.2]]) { const q = pts.map(v => [cc[0] + (v[0] - cc[0]) * t[0], cc[1] + (v[1] - cc[1]) * t[0]]); B.plain.walls(q, y0, y0 + t[1], wh, 3.2, 3.2); B.plain.cap(q, y0 + t[1], wh); y0 += t[1]; } }
    /* 中環廣場：三角形的大樓，樓頂是金字塔形的尖頂和一支桅杆 */
    { const pod = named('中環廣場')[0], tw = pod && M.blds.find(b => b.n < 0 && b.h > 250 && b.h < 300 && inPoly(b.p[0], b.p[1], pod));
      if (tw) { const c = polyCentroid(ringCCW(tw.p)); B.plain.cyl(c[0], tw.h, c[1], 17, 24, 6, lin(0xbfa76a), null, 1.2); B.plain.cyl(c[0], tw.h + 24, c[1], 0.9, 50, 6, lin(0xd9dde0), null, 0.25); } }
    /* 崇光門口（向軒尼詩道的一面）：地面一列櫥窗、簷篷、正門、牆上一幅大螢幕 */
    { const f = M.blds.filter(b => b.k === 'store').map(b => facade(ringCCW(b.p), 0, 1)).sort((p, q) => q.L - p.L)[0], yaw = Math.atan2(-f.uz, f.ux), mid = f.L / 2, gl = lin(0x25313a);
      const slab = (s, out, y, len, hh, dep, col, top) => { const q = on(f, s, out); B.plain.box(q[0], y, q[1], len, hh, dep, yaw, col, top); };
      slab(mid, 0.06, 2.2, f.L - 3, 4.0, 0.12, gl); slab(mid, 1.3, 4.6, f.L - 8, 0.3, 2.6, lin(0xf4f2ec), lin(0xd9d6cc));
      for (let k = 0; k < 9; k++) slab(4 + k * (f.L - 8) / 8, 0.14, 2.2, 0.35, 4.0, 0.16, lin(0xdedbd2));
      slab(mid, 0.2, 2.0, 9, 3.8, 0.3, lin(0x15191d)); for (const o of [-4.9, 4.9]) { slab(mid + o, 0.45, 2.3, 0.8, 4.6, 0.9, lin(0xcfcbc0)); const q = on(f, mid + o, 0.45); addSolid(boxPts(q[0], q[1], 0.8, 0.9, yaw), 0, 4.6); WD.posts.push([q[0], 0, q[1], 0.5, 4.6, 0, -1, 0, 1]); }
      slab(mid, 0.12, 15, 26, 13, 0.2, lin(0x14181c)); slab(mid, 0.1, 15, 27, 14, 0.14, lin(0xb9b5aa));
      const e = on(f, mid, 9); litter(e[0], e[1], 16, 110);
      for (let k = 0; k < 9; k++) { const q = on(f, mid - 14 + rng() * 28, 3 + rng() * 9); B.plain.cyl(q[0], 0.02, q[1], 0.62, 0.42, 8, lin([0xf2c230, 0xe6b422, 0xf5cf45][k % 3]), null, 0.03); } }
    /* 中央圖書館（向高士威道的一面）：兩邊石柱、橫楣，中間一幅退入的玻璃 */
    for (const pts of named('香港中央圖書館')) { const f = facade(pts, -0.59, -0.81), yaw = Math.atan2(-f.uz, f.ux), mid = f.L / 2, st = lin(0xe3d8bb), st2 = lin(0xd2c6a6);
      const slab = (s, out, y, len, hh, dep, col, top) => { const q = on(f, s, out); B.plain.box(q[0], y, q[1], len, hh, dep, yaw, col, top); };
      for (const o of [-11, 11]) { slab(mid + o, 1.4, 14, 3.2, 28, 3.0, st); const q = on(f, mid + o, 1.4); setSlabBox(q[0], q[1], 3.2, 3.0, yaw, 0, 28); }
      slab(mid, 1.4, 29.5, 26, 3.4, 3.2, st2, st); slab(mid, 0.1, 13, 18.6, 26, 0.2, lin(0x2b3a45)); for (const o of [-6.2, 0, 6.2]) slab(mid + o, 0.24, 13, 0.3, 26, 0.2, st2);
      for (let k = 0; k < 3; k++) { slab(mid, 3.4 + k * 0.9, 0.36 - k * 0.12, 30, 0.12, 1.0, lin(0xcfc8b4)); const q = on(f, mid, 3.4 + k * 0.9); addSolid(boxPts(q[0], q[1], 30, 1.0, yaw), 0, 0.42 - k * 0.12); } }          // 三級石階：踏得上去
    if (M.base) return;
    /* 警察總部向軍器廠街的一面：牆上的名牌，門前的水馬 */
    const R = tourRoute(M.id);            // 路線上的據點（見 js/20_game.js）
    { const cp = R[R.length - 1], pod = named('警察總部平台').map(pts => facade(pts, 1, 0.2)).sort((p, q) => hyp(p.a[0] - cp.x, p.a[1] - cp.z) - hyp(q.a[0] - cp.x, q.a[1] - cp.z))[0], q = on(pod, pod.L / 2, 0.12);
      const plate = texQuad(canvasTex(1024, 160, (g, w, h) => { g.fillStyle = '#1b2430'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e6df'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 64px "PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif'; g.fillText('警察總部', w * 0.24, h / 2); g.font = '700 46px Arial,sans-serif'; g.fillText('POLICE HEADQUARTERS', w * 0.68, h / 2 + 2); }), 9, 1.4, { transparent: false, side: THREE.FrontSide });
      plate.position.set(q[0], 3.2, q[1]); plate.rotation.y = Math.atan2(pod.nx, pod.nz); root.add(plate); }
    for (const c of R) dress(c.x, c.z, c.r, c.prot[0]);
  }
}

/* 議事廳彩蛋的橫額：兩支短杆撐起一幅黑布，立在主席桌上。原點在橫額底邊的中點，正面朝 +Z */
function chamberBanner() { const g = new THREE.Group(), W = 6.0, H = 0.95, tx = flagTex('banner');
  for (const s of [0, 1]) { const q = texQuad(tx, W, H, { transparent: false, side: THREE.FrontSide }); q.rotation.y = s * Math.PI; q.position.set(0, H / 2 + 0.06, s ? -0.012 : 0.012); g.add(q); }
  for (const e of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, H + 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0x3a2e22 })); m.userData.own = true; m.position.set(e * (W / 2 + 0.03), (H + 0.12) / 2, 0); g.add(m); }
  return g; }

/* ---------- 金紫荊像與廣場的旗 ----------
   像：紅色石座上一朵金色的花，五片花瓣向上張開（簡化的造型）。場上的和圖鑑裡的用同一組零件。 */
const BAUHINIA = { pole: 12, gap: 4, fw: 3.6, fh: 2.4, downT: 2.2, upT: 2.6 };          // 旗杆高、兩支旗杆到中線的距離、旗的闊和高、降旗需時、升旗需時（秒）
function bauhiniaMesh() {
  const g = new THREE.Group(), b = new Batch(), gran = lin(0x8a3a34), gran2 = lin(0xa24e45), gold = lin(0xe0ac28), goldL = lin(0xf3cf62), goldD = lin(0xb08318);
  b.box(0, 0.25, 0, 5.2, 0.5, 5.2, 0, gran, gran2); b.box(0, 0.75, 0, 3.8, 0.5, 3.8, 0, gran, gran2); b.cyl(0, 1.0, 0, 1.25, 2.2, 10, gran2, gran, 1.05);
  b.cyl(0, 3.2, 0, 0.5, 0.5, 8, goldD, null, 0.75);
  for (let k = 0; k < 5; k++) { const a = k * TAU / 5, c = Math.cos(a), s = Math.sin(a), a2 = a + TAU / 10, c2 = Math.cos(a2), s2 = Math.sin(a2);
    b.beam([c * 0.35, 3.55, s * 0.35], [c * 1.55, 5.1, s * 1.55], 1.25, 0.14, gold); b.beam([c * 1.5, 5.04, s * 1.5], [c * 1.95, 5.95, s * 1.95], 0.7, 0.12, goldL);          // 外層花瓣連瓣尖
    b.beam([c2 * 0.2, 3.6, s2 * 0.2], [c2 * 0.8, 5.5, s2 * 0.8], 0.75, 0.12, goldL); }                                                                              // 內層花瓣
  b.cyl(0, 3.7, 0, 0.22, 1.9, 6, goldD, null, 0.08);
  g.add(b.mesh(G3.mat.plain, 2)); return g;
}
function bauhiniaPole(b, x, y, z) { const F = BAUHINIA; b.cyl(x, y, z, 0.09, F.pole, 8, lin(0xd0d3d6)); b.cyl(x, y, z, 0.5, 0.3, 8, lin(0x8f2f2a)); b.cyl(x, y + F.pole, z, 0.16, 0.16, 6, lin(0xd9b13a)); }
/* 掛在旗杆東邊的一面旗：兩面各貼一塊正面朝外的面，原點在旗杆的中軸 */
function bauhiniaFlag(kind) { const F = BAUHINIA, g = new THREE.Group(), tx = flagTex(kind); for (const s of [0, 1]) { const q = texQuad(tx, F.fw, F.fh, { transparent: false, side: THREE.FrontSide }); q.rotation.y = s * Math.PI; q.position.set(F.fw / 2 + 0.09, 0, s ? -0.012 : 0.012); g.add(q); } return g; }
/* 塗黑之後攤在旗杆腳邊的旗（sd：1 東面那支、-1 西面那支） */
function bauhiniaDaubed(sd) { const F = BAUHINIA, m = texQuad(flagTex('daubed'), F.fw, F.fh, { transparent: false, side: THREE.FrontSide }); m.rotation.set(-Math.PI / 2, 0, sd > 0 ? -0.35 : 0.5); m.position.set(sd > 0 ? 1.6 : -1.2, 0.03, 2.6 + (sd > 0 ? 0 : 0.5)); return m; }

/* ---------- 民主女神像 ----------
   場上的和圖鑑裡的是同一個模型：原點在像座底部的中心，正面朝 +Z。
   g.fig 是像身連火炬，以像座頂的邊緣為軸，被拉倒時整個翻下去。 */
const STATUE = { base: 0.55, half: 1.1, tall: 7.3, tip: 1.8, fallT: 1.5, plaza: 7.5 };          // 像座高、像座半闊、像身連火炬高、倒下後的傾角（弧度）、倒下需時（秒）、圓形廣場的半徑
function statueMesh() {
  const g = new THREE.Group(), fig = new THREE.Group(), pb = new Batch(), b = new Batch(), fl = new Batch(), S = STATUE;
  const stone = lin(0xcbc7ba), stoneD = lin(0xa6a295), bz = lin(0x7d6240), hi = lin(0xab8b5b), dk = lin(0x4a3822), TX = -0.84, TZ = 0.26, mixC = (a, b2, t) => [lerp(a[0], b2[0], t), lerp(a[1], b2[1], t), lerp(a[2], b2[2], t)];          // TX, TZ：火炬的位置（像的右手邊、略為向前）
  /* 像座：低矮的石台，正面一塊銘牌 */
  pb.box(0, 0.12, 0, 2.7, 0.24, 2.7, 0, stoneD, stone); pb.box(0, 0.39, 0, S.half * 2, 0.32, S.half * 2, 0, stone); pb.box(0, 0.39, S.half + 0.01, 1.2, 0.2, 0.04, 0, lin(0x3d4147));
  /* 長袍：由腳到頸一個曲面，下半身有直褶，正面亮、褶底暗。K＝每個高度的半徑 */
  const K = [[0, 1.0], [0.25, 0.98], [1.2, 0.88], [2.4, 0.72], [3.3, 0.57], [3.55, 0.56], [4.05, 0.69], [4.4, 0.67], [4.58, 0.46], [4.68, 0.24]], rad = y => { let k = 1; while (k < K.length - 1 && y > K[k][0]) k++; const a = K[k - 1], c = K[k], t = clamp((y - a[0]) / (c[0] - a[0]), 0, 1); return lerp(a[1], c[1], t * t * (3 - 2 * t)); };
  const fold = (a, y) => Math.cos(a * 13 + Math.sin(y * 0.9) * 0.8) * clamp((3.4 - y) / 1.2, 0, 1), robe = (u, v) => { const a = u * TAU, y = v * 4.68, r = rad(y) * (1 + 0.055 * fold(a, y)); return [r * Math.cos(a), y, r * 0.82 * Math.sin(a)]; };
  b.surf(78, 30, robe, (u, v) => { const a = u * TAU, y = v * 4.68, f = fold(a, y); return mixC(mixC(bz, dk, Math.max(0, -f) * 0.75), hi, Math.max(0, f) * 0.35 + Math.max(0, Math.sin(a)) * 0.22); });
  b.surf(14, 1, (u, v) => { const a = lerp(0.55, 2.6, u), y = lerp(4.42, 3.52, u) + (v - 0.5) * 0.3, r = rad(y) + 0.022; return [r * Math.cos(a), y, r * 0.82 * Math.sin(a)]; }, hi);          // 斜過胸前的衣襟
  b.surf(40, 3, (u, v) => { const a = u * TAU, r = 0.6 + 0.035 * Math.sin(v * Math.PI); return [r * Math.cos(a), 3.32 + v * 0.18, r * 0.82 * Math.sin(a)]; }, dk);          // 腰帶
  /* 頸、頭、頭髮（向後梳，垂到頸後）、眉和鼻 */
  const egg = (cx, cy, cz, rx, ry, rz, c, u0, u1, v0, v1) => b.surf(20, 12, (u, v) => { const a = lerp(u0 === undefined ? 0 : u0, u1 === undefined ? TAU : u1, u), e = lerp(v0 === undefined ? -1.57 : v0, v1 === undefined ? 1.57 : v1, v); return [cx + rx * Math.cos(e) * Math.cos(a), cy + ry * Math.sin(e), cz + rz * Math.cos(e) * Math.sin(a)]; }, c);
  b.rod([0, 4.55, 0], [0, 4.95, 0.03], 0.19, 12, bz, 0.17); egg(0, 5.2, 0.06, 0.29, 0.38, 0.31, hi); egg(0, 5.27, -0.02, 0.35, 0.43, 0.36, dk, Math.PI * 0.78, TAU + Math.PI * 0.22, -0.75, 1.57); egg(0, 5.3, 0.03, 0.335, 0.41, 0.355, dk, 0, TAU, 0.72, 1.57);
  b.surf(16, 4, (u, v) => { const a = lerp(Math.PI * 0.86, TAU + Math.PI * 0.14, u), r = lerp(0.38, 0.35, v) + 0.03 * Math.sin(v * Math.PI); return [r * Math.cos(a), lerp(4.52, 5.2, v), -0.05 + r * Math.sin(a)]; }, dk); b.rod([0, 5.27, 0.35], [0, 5.13, 0.405], 0.028, 6, hi, 0.045); for (const q of [-1, 1]) b.beam([q * 0.05, 5.29, 0.355], [q * 0.19, 5.3, 0.3], 0.03, 0.03, dk);
  /* 右臂高舉火炬，衣袖滑到手肘 */
  b.rod([-0.55, 4.36, 0], [-0.92, 5.12, 0.1], 0.25, 12, bz, 0.2); b.rod([-0.86, 5.0, 0.08], [-0.99, 5.36, 0.13], 0.3, 12, dk, 0.2, dk); egg(-0.92, 5.14, 0.1, 0.19, 0.19, 0.19, hi); b.rod([-0.92, 5.14, 0.1], [TX, 6.18, TZ], 0.18, 12, hi, 0.135); egg(TX, 6.26, TZ, 0.18, 0.18, 0.18, hi);
  /* 左臂抱着一本書，貼在胸前 */
  b.rod([0.55, 4.36, 0], [0.86, 3.66, 0.2], 0.25, 12, bz, 0.21); egg(0.86, 3.64, 0.22, 0.22, 0.22, 0.22, bz); b.rod([0.86, 3.64, 0.22], [0.3, 3.66, 0.74], 0.2, 12, bz, 0.13); egg(0.22, 3.67, 0.77, 0.14, 0.12, 0.12, hi);
  b.box(0.36, 3.98, 0.62, 0.62, 0.86, 0.2, -0.3, dk); b.box(0.37, 3.98, 0.645, 0.56, 0.8, 0.17, -0.3, lin(0xd3c39c)); b.box(0.375, 3.98, 0.66, 0.62, 0.86, 0.15, -0.3, dk); b.box(0.36, 3.98, 0.735, 0.5, 0.74, 0.02, -0.3, bz);
  /* 火炬：柄、火盆、火焰（火焰自己發亮，入夜後依然看得見） */
  b.rod([TX, 5.85, TZ], [TX, 6.92, TZ], 0.07, 10, dk, 0.1); b.surf(18, 5, (u, v) => { const a = u * TAU, r = 0.12 + 0.25 * Math.pow(v, 0.6); return [TX + r * Math.cos(a), 6.9 + v * 0.36, TZ + r * Math.sin(a)]; }, hi); b.rod([TX, 7.2, TZ], [TX, 7.26, TZ], 0.35, 18, dk);
  fl.cyl(TX, 7.26, TZ, 0.3, 0.42, 9, lin(0xff9d1c), null, 0.14); fl.cyl(TX, 7.26, TZ, 0.18, 0.2, 8, lin(0xffe38a), null, 0.18); fl.cyl(TX, 7.46, TZ, 0.18, 0.7, 8, lin(0xffe38a), null, 0.02);
  /* 上面的尺寸由腳底量到火焰尖是 8.16；按 S.tall 縮放後放上像座 */
  for (const m of [b.mesh(G3.mat.plain, 2), fl.mesh(G3.mat.glow)]) { m.scale.setScalar(S.tall / 8.16); m.position.x = S.half; m.updateMatrix(); fig.add(m); }
  fig.position.set(-S.half, S.base, 0); g.add(pb.mesh(G3.mat.plain, 2), fig); g.fig = fig; return g;
}

/* ---------- 圖鑑用的彩蛋模型：獨立一件、放在原點（地圖上的彩蛋是直接建在場景裡的，不能單獨拿出來轉着看） ---------- */
const EGGS = [
  { id: 'statue', map: 'cuhk', zh: '民主女神像', en: 'Goddess of Democracy' }, { id: 'flag', map: 'cuhk', zh: '黑旗', en: 'The black flag' },
  { id: 'wreck', map: 'polyu', zh: '焚毀的裝甲車', en: 'The burnt-out armoured vehicle' }, { id: 'rope', map: 'polyu', zh: '游繩', en: 'The rope' },
  { id: 'rostrum', map: 'tamar', zh: '主席台', en: 'The rostrum' }, { id: 'dye', map: 'tst', zh: '藍色水劑', en: 'Blue dye' },
  { id: 'bauhinia', map: 'cwb', zh: '黑洋紫荊旗', en: 'The black bauhinia' }, { id: 'ink', map: 'sheungwan', zh: '七二一・上環', en: '21 July in Sheung Wan' },
  { id: 'cake', map: 'yuenlong', zh: '我嚟買老婆餅㗎咋', en: 'I\'m Just Here for Wife Cakes' } ];
function eggMesh(id) {
  const g = new THREE.Group(), b = new Batch(), P = G3.mat.plain, add = (m, x, y, z, ry) => { m.position.set(x, y, z); if (ry) m.rotation.y = ry; g.add(m); return m; };
  if (id === 'wreck') return makeVehicleMesh('armour', true);
  if (id === 'statue') return statueMesh();
  if (id === 'cake') { const m = cakeBoxMesh(); m.scale.setScalar(7); g.add(m); return g; }
  if (id === 'ink') { const st = lin(0xd8d2c2), au = lin(0xd9a92f); b.box(0, 0.06, 0.6, 7, 0.12, 4.2, 0, lin(0xb5a79a)); b.box(0, 2.6, -0.9, 6.4, 5.2, 0.6, 0, st); b.box(0, 5.35, -0.2, 6.8, 0.4, 2.2, 0, lin(0xc7c0ae)); b.box(0, 1.25, -0.58, 3.4, 2.4, 0.06, 0, lin(0x23292e)); for (let k = -4; k <= 4; k++) b.box(k * 0.38, 1.25, -0.53, 0.06, 2.4, 0.05, 0, lin(0x8b8f90));          // 石牆、鐵閘，門楣上的國徽潑了墨
    const disc = (r, y, z, hex) => add(new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: hex })), 0, y, z); disc(0.98, 3.75, -0.57, 0xb98d24); disc(0.84, 3.75, -0.55, 0x9c2119); disc(0.3, 3.65, -0.53, 0xb98d24); for (let k = 0; k < 5; k++) { const t = Math.PI * (0.18 + 0.16 * k); b.box(Math.cos(t) * 0.52, 3.77 + Math.sin(t) * 0.46, -0.54, 0.12, 0.12, 0.03, 0, au); } add(texQuad(inkTex(), 2.7, 2.7, { side: THREE.FrontSide }), 0, 3.45, -0.49); }
  if (id === 'bauhinia') { const F = BAUHINIA; g.add(bauhiniaMesh()); b.box(0, 0, -3, 15, 0.12, 15, 0, lin(0xb5a79a));                // 像、兩支旗杆、升起了的黑洋紫荊旗、地上兩面塗黑了的旗
    for (const sd of [1, -1]) { bauhiniaPole(b, sd * F.gap, 0, -8); add(bauhiniaDaubed(sd), sd * F.gap + (sd > 0 ? 1.6 : -1.2), 0.09, -8 + 2.6 + (sd > 0 ? 0 : 0.5)); }
    add(bauhiniaFlag('blackbauhinia'), F.gap, F.pole - F.fh / 2 - 0.3, -8); g.add(b.mesh(P, 2)); return g; }
  else if (id === 'flag') { b.cyl(0, 0, 0, 0.07, 7.2, 6, lin(0xc9ccd0)); b.cyl(0, 0, 0, 0.4, 0.25, 8, lin(0x9a9a94)); b.box(0, 0.06, 0, 3.4, 0.12, 3.4, 0, lin(0x4f8a52));
    const ft = flagTex('slogan'); for (const s of [0, 1]) { const q = texQuad(ft, 4.0, 2.5, { transparent: false, side: THREE.FrontSide }); add(q, 2.07, 5.85, s ? -0.012 : 0.012, s * Math.PI); } }
  else if (id === 'rope') { const dk = lin(COL.deck), pp = lin(COL.parapet);                // 一截行人天橋、綁在欄杆上的繩、橋下的馬路
    b.box(0, 0.05, 0, 9, 0.1, 7, 0, lin(COL.asphalt)); b.box(0, 5.65, 0, 8, 0.7, 4.5, 0, dk, lin(COL.deck)); for (const s of [-1, 1]) b.box(0, 6.55, s * 2.14, 8, 1.1, 0.22, 0, pp);
    for (const x of [-3.2, 3.2]) b.box(x, 2.65, 0, 0.9, 5.3, 0.9, 0, lin(0x8d8f92));
    b.box(1.2, 7.15, 2.14, 0.5, 0.12, 0.5, 0, lin(0xe8871f)); b.box(1.2, 3.6, 2.36, 0.07, 7.2, 0.07, 0, lin(0xb08a4a)); b.box(1.2, 0.16, 2.5, 0.5, 0.12, 0.5, 0, lin(0xb08a4a)); }
  else if (id === 'rostrum') { const wood = lin(0x7b5a3c), wood2 = lin(0x5d4430), stone = lin(0xcfcbbf);          // 背牆（區徽塗黑、噴了字）＋主席台（桌上豎着橫額，正面掛着英屬香港旗）
    b.box(0, 0.1, 0, 12, 0.2, 7, 0, lin(0x6e2a2a)); b.box(0, 4.6, -3.2, 12, 9.2, 0.4, 0, stone); b.box(0, 6.7, -2.94, 4.6, 4.2, 0.14, 0, wood2);
    b.box(0, 0.5, -1.2, 6.4, 0.6, 3.2, 0, wood2); b.box(0, 1.55, 0.3, 4.4, 1.9, 0.5, 0, wood, wood2); b.box(0, 1.9, -1.3, 1.1, 1.6, 0.9, 0, lin(0x2c2f36)); b.box(0, 2.95, -1.66, 1.1, 1.3, 0.18, 0, lin(0x2c2f36));
    for (const x of [-2.6, 2.6]) b.box(x, 1.2, -0.9, 1.3, 1.1, 0.7, 0, wood);
    add(texQuad(flagTex('emblem'), 3.0, 3.0), 0, 6.6, -2.86); const blk = new THREE.Mesh(new THREE.CircleGeometry(1.44, 20), new THREE.MeshBasicMaterial({ color: 0x0b0b0d, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); add(blk, 0, 6.6, -2.84);
    add(texQuad(flagTex('spray'), 10.4, 2.6), 0, 3.15, -2.98);
    add(texQuad(flagTex('ensign'), 2.9, 1.45, { transparent: false }), 0, 1.6, 0.57); add(chamberBanner(), 0, 2.5, 0.25).scale.setScalar(0.7); }
  else if (id === 'dye') { const w = lin(0xf1efe8), blue = new THREE.MeshBasicMaterial({ color: 0x1f5fd0, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6, side: THREE.DoubleSide });
    b.box(0, 0.05, 1.5, 12, 0.1, 9, 0, lin(0xb9b4a8)); b.box(0, 0.16, -1.2, 9, 0.22, 2.4, 0, lin(0xd8d4c8)); b.box(0, 3.6, -2.6, 11, 7.2, 0.5, 0, w);                 // 清真寺的白牆、門前的石階和欄杆
    b.box(0, 2.3, -2.32, 2.4, 4.4, 0.1, 0, lin(0x54707c)); b.cyl(0, 4.5, -2.32, 1.2, 0.1, 12, lin(0x54707c)); for (const x of [-3.6, 3.6]) b.box(x, 3.2, -2.32, 1.5, 3.4, 0.1, 0, lin(0x54707c));
    for (const x of [-5.2, 5.2]) { b.cyl(x, 0, -2.6, 0.7, 9, 8, w); b.cyl(x, 9, -2.6, 0.95, 0.4, 8, w); b.cyl(x, 9.4, -2.6, 0.62, 1.6, 8, w, null, 0.08); }
    for (let k = -4; k <= 4; k++) b.box(k * 1.05, 0.65, 0.1, 0.07, 0.9, 0.07, 0, lin(0x3a4046)); b.box(0, 1.1, 0.1, 8.6, 0.07, 0.07, 0, lin(0x3a4046));
    for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(new THREE.CircleGeometry(k ? 0.7 + hash2(k, 5) * 1.3 : 2.6, 12), blue); c.rotation.x = -Math.PI / 2; add(c, k ? Math.cos(k * 0.8) * (2 + hash2(k, 1) * 2.2) : 0, 0.12 + k * 0.002, 2.2 + (k ? Math.sin(k * 0.8) * (1.5 + hash2(1, k) * 2) : 0)).scale.y = 0.7; }
    add(new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3), blue), 0, 1.6, -2.3); }
  const m = b.mesh(P, 2); m.matrixAutoUpdate = true; g.add(m); return g;
}
