/* ==========================================================================
   1b. 由地圖數據生成可見的 3D 場景（低多邊形、平塗上色、Ravenfield 風格）
   ========================================================================== */
/* 面狀地物誰蓋住誰：後面的種類畫在前面的上面（公園 → 草地 → 廣場 → 跑道 → 球場 → 水）。3D 場景和小地圖都按這個次序。 */
const AREA_ORDER = ['park', 'grass', 'plaza', 'track', 'pitch', 'water'];
/* 水面的片段着色器，插進 MeshLambertMaterial 的三段：宣告；算出波紋的法線、離岸距離，調水色；最後混入天空的反光、太陽的碎光和岸邊的白邊 */
const WATER_GLSL = [
  'uniform float wT; uniform vec3 wTop; uniform vec3 wHor; uniform vec3 wSun; uniform vec3 wDir; uniform sampler2D wShore; uniform sampler2D wRip; uniform vec2 wOrg; uniform vec2 wExt; uniform float wEdge; varying vec3 vWP;',
  '	vec3 wV = cameraPosition - vWP; float wDist = length( wV ); wV /= wDist;\n	vec2 wUv = ( vWP.xz - wOrg ) / wExt; float wPh = wT * 0.0159155;\n	float wOff = mix( max( texture2D( wShore, wUv ).r * 31.875 - 0.5, 0.0 ), 31.0, wEdge * ( 1.0 - step( 0.0, wUv.x ) * step( wUv.x, 1.0 ) * step( 0.0, wUv.y ) * step( wUv.y, 1.0 ) ) );\n	vec2 wG = ( texture2D( wRip, vWP.xz / 37.0 + wPh * vec2( 1.0, 0.0 ) ).rg - 0.5 ) * 0.28 + ( texture2D( wRip, vWP.zx / 13.7 + wPh * vec2( -1.0, 2.0 ) ).gr - 0.5 ) * 0.24 + ( texture2D( wRip, vWP.xz / 4.9 + wPh * vec2( 3.0, -3.0 ) ).rg - 0.5 ) * 0.2;\n	vec3 wN = normalize( vec3( -wG.x, 1.0, -wG.y ) );\n	diffuseColor.rgb *= mix( vec3( 0.55, 0.60, 0.66 ), vec3( 1.0, 1.12, 1.04 ), 1.0 - smoothstep( 0.0, 14.0, wOff ) ) * ( 0.94 + 0.06 * sin( vWP.x * 0.021 + 1.7 * sin( vWP.z * 0.017 ) ) );',
  '	float wLit = dot( outgoingLight, vec3( 0.3333 ) ) / max( dot( diffuseColor.rgb, vec3( 0.3333 ) ), 0.04 );\n	vec3 wR = reflect( -wV, wN ); wR.y = abs( wR.y );\n	float wSd = max( dot( wR, wDir ), 0.0 ), wBit = texture2D( wRip, vWP.xz / 6.3 + wPh * vec2( -2.0, 1.0 ) ).r;\n	outgoingLight = mix( outgoingLight, mix( wHor, wTop, pow( wR.y, 0.55 ) ), min( 0.02 + 0.98 * pow( 1.0 - max( dot( wN, wV ), 0.0 ), 5.0 ), 0.78 ) ) + wSun * ( pow( wSd, 260.0 ) * 2.2 + pow( wSd, 22.0 ) * 0.1 );\n	outgoingLight *= 0.62 + 0.38 * smoothstep( 0.0, 1.6, wOff );\n	float wFoam = 0.55 * smoothstep( 0.36, 0.78, wBit ) * ( 1.0 - smoothstep( 0.15, 1.2, wOff ) ) + 0.3 * smoothstep( 0.8, 1.0, sin( wOff * 2.2 + wT * 1.1 + wBit * 6.0 ) ) * ( 1.0 - smoothstep( 0.5, 4.0, wOff ) );\n	outgoingLight = mix( outgoingLight, vec3( 0.88 ) * wLit, clamp( wFoam, 0.0, 1.0 ) );'];
function areasInOrder(M) { return M.areas.slice().sort((p, q) => AREA_ORDER.indexOf(p.k) - AREA_ORDER.indexOf(q.k)); }
const COL = {
  pave:0xb7b4ab, paveB:0xaeaba2, grass:0x7ea05a, grassB:0x6f9350, park:0x6fa457, lawn:0x86b565, pitch:0x58a65c, track:0xb5573f, water:0x4f8fb3,
  plaza:0xc9c2b2, asphalt:0x4b4e54, asphaltM:0x3f4248, kerb:0xd6d3ca, white:0xf4f2ea, yellow:0xe6b82e, ped:0xc8bda4, concrete:0xb9b7b0,
  brick:0xa8553a, brickTop:0xb98672, deck:0xbcbab2, parapet:0xcfcdc5, rail:0x4a4038, ballast:0x756c60, sea:0x3f7ca3, burnt:0x35312d,
  trunk:0x5b4630, leaf:[0x3f7a3a, 0x4c8a40, 0x356b35, 0x5a9648, 0x2f6233]
};
const HAND = { mosque: 1, hsbc: 2, cfa: 1, boc: 1, dome: 1, coliseum: 1 };          // 這幾種樓另有手工模型（12_props.js），這裡只登記碰撞，不畫預設的外牆；2＝樓底架空，碰撞也由手工模型登記
const PAL = {
  res:[0xd9c7b0, 0xcfd4c2, 0xe3d2c4, 0xc9c2b8, 0xd8bfb0, 0xb8c7cf, 0xe6dcc8, 0xd2b8a8],
  tong:[0xd7b7a3, 0xc9d3b4, 0xe2cf9f, 0xbfc9cf, 0xe0b9b0, 0xb5cdbb],
  office:[0xb9bcc0, 0xa8adb5, 0xc7c3ba, 0x9fa6ad, 0xc9ccd0],
  glass:[0xffffff, 0xe2eef4, 0xdcebe0, 0xf0f0f0], glassdark:[0xffffff], brick:[0xffffff, 0xf3e8e2], redbrick:[0xffffff],
  conc:[0xc9c7c0, 0xbdbbb3, 0xd3d0c8], cream:[0xe6dcc0, 0xe9e2cf], white:[0xf4f2ec], stone:[0xd9d5c9],
  barrack:[0x8c9470, 0x7f8a69, 0x99a07c], shed:[0xb7c2b0, 0xa9b3bd, 0xc2c0b2], shop:[0xdacb92], site:[0xa3a9a3], store:[0xf1eee6]
};
const SIGN_PAL = [0xc8102e, 0xf2c230, 0x1f7a4d, 0x1d5fa8, 0xf4f2ea, 0xe86a1c, 0x7a2a8a, 0x101216];
const SIGN_TXT = ['茶餐廳', '大藥房', '找換店', '電器行', '金行', '押', '麵家', '冰室', '士多', '報紙檔', '酒家', '時裝', '洋服', '鐘錶', '桑拿', '麻雀館'];

/* 入夜會亮燈的外牆，和每種外牆有幾成的窗亮着 */
const LITK = ['res', 'tong', 'office', 'glass', 'glassdark', 'brick', 'redbrick', 'conc', 'cream', 'white', 'stone', 'barrack', 'shop'];
const LITP = { res: 0.42, tong: 0.42, office: 0.3, glass: 0.36, glassdark: 0.36, shop: 0.8 };
/* ---------- 程序化貼圖（全部用 Canvas 即場畫，沒有任何圖片檔） ---------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4; return t;
}
function makeTextures() {
  if (G3.tex.res) return;
  const win = (g, x, y, w, h, glass, frame) => { g.fillStyle = frame; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = glass; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, w, 2); };
  const tile2 = fn => canvasTex(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { g.save(); g.translate(a * 64, b * 64); fn(g, a, b); g.restore(); } }, [0.5, 0.5]);
  G3.tex.res = tile2((g, a, b) => { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, 60, 64, 4); win(g, 8, 14, 20, 26, '#3c4a57', '#e9e6de'); win(g, 36, 14, 20, 26, (a + b) % 2 ? '#2f3b47' : '#46586a', '#e9e6de');
    if ((a + b) % 2 === 0) { g.fillStyle = '#b9bcbe'; g.fillRect(12, 44, 12, 8); g.fillStyle = '#8d9193'; g.fillRect(12, 50, 12, 2); } else { g.fillStyle = '#c4c6c4'; g.fillRect(40, 45, 11, 7); } });
  G3.tex.tong = tile2((g, a, b) => { g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, 52, 64, 12); g.fillStyle = '#e8e3d6'; g.fillRect(0, 50, 64, 3); win(g, 6, 10, 52, 34, a ? '#34424e' : '#415262', '#d9d3c4'); g.fillStyle = '#d9d3c4'; g.fillRect(23, 10, 2, 34); g.fillRect(40, 10, 2, 34);
    if (b) { g.fillStyle = '#a9adab'; g.fillRect(44, 36, 12, 8); } });
  G3.tex.office = tile2((g, a) => { g.fillStyle = '#3a4854'; g.fillRect(0, 12, 64, 30); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 12, 64, 3); g.fillStyle = '#e8e8e4'; g.fillRect(a ? 20 : 44, 12, 2, 30); });
  G3.tex.glass = tile2((g, a, b) => { g.fillStyle = (a + b) % 2 ? '#5f8fae' : '#6a9ab8'; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, 64, 6); g.fillStyle = '#31475a'; g.fillRect(0, 60, 64, 4); g.fillRect(31, 0, 2, 64); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(4, 10, 22, 44); });
  G3.tex.glassdark = tile2((g, a, b) => { g.fillStyle = (a + b) % 2 ? '#35576c' : '#3d6277'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c9d2d6'; g.fillRect(0, 60, 64, 4); g.fillRect(30, 0, 3, 64); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(4, 6, 20, 50); });
  const bricks = (g, base, dark) => { g.fillStyle = base; g.fillRect(0, 0, 64, 64); g.fillStyle = dark; for (let y = 0; y < 64; y += 8) { g.fillRect(0, y, 64, 1); for (let x = (y / 8) % 2 ? 0 : 8; x < 64; x += 16) g.fillRect(x, y, 1, 8); } };
  G3.tex.brick = tile2((g, a, b) => { bricks(g, '#a5543a', '#8a4430'); if ((a + b) % 2 === 0) win(g, 20, 20, 24, 20, '#2f3a44', '#7c3f2d'); });
  G3.tex.redbrick = tile2((g, a, b) => { bricks(g, '#9a4a3a', '#7c382c'); if (b === 0) { g.fillStyle = '#e8e0cc'; g.fillRect(22, 14, 20, 36); g.fillStyle = '#2f3a44'; g.fillRect(25, 18, 14, 30); } });
  G3.tex.brickwall = canvasTex(64, 64, g => bricks(g, '#a5543a', '#8a4430'), [1, 1]);
  const plain = (frameCol, glassCol, wFrac) => tile2((g, a, b) => { g.fillStyle = 'rgba(0,0,0,.045)'; g.fillRect(0, 58, 64, 6); const w = Math.round(64 * wFrac); win(g, (64 - w) / 2, 16, w, 24, glassCol, frameCol); });
  G3.tex.conc = plain('#e3e1da', '#43525f', 0.62); G3.tex.cream = plain('#f1ecdc', '#4a5863', 0.5); G3.tex.white = plain('#ffffff', '#56646e', 0.4);
  G3.tex.stone = plain('#eeeae0', '#3d4a55', 0.34); G3.tex.barrack = plain('#aab08f', '#39443f', 0.5); G3.tex.shed = tile2((g) => { g.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 1, 64); });
  G3.tex.shop = tile2((g, a) => { g.fillStyle = '#2c363d'; g.fillRect(4, 22, 56, 42); g.fillStyle = a ? '#c8102e' : '#1d5fa8'; g.fillRect(0, 6, 64, 14); });
  G3.tex.store = tile2((g, a, b) => { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 62, 64, 2); g.fillRect(62, 0, 2, 64); if ((a + b) % 2) { g.fillStyle = 'rgba(0,0,0,.025)'; g.fillRect(0, 0, 62, 62); } });          // 百貨公司：沒有窗的淺色面磚
  G3.tex.site = tile2((g, a, b) => { g.fillStyle = '#5d8a63'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#c9b77a'; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62); g.beginPath(); g.moveTo(32, 0); g.lineTo(32, 64); g.moveTo(0, 32); g.lineTo(64, 32); g.stroke(); g.fillStyle = 'rgba(0,0,0,.12)'; if ((a + b) % 2) g.fillRect(4, 4, 26, 26); });
  /* 亮燈的窗：每種外牆另有一張 16×16 格的發光貼圖，隨機幾成的格亮着（暖黃為主，間中是白光、電視的藍光）。
     哪些像素是玻璃，直接由外牆貼圖認：偏藍而且不太亮的就是。外牆貼圖一格 64 像素、兩格一循環；這一張一格 16 像素、十六格一循環 */
  const rl = mulberry(1117), glow = [[255, 208, 138], [255, 208, 138], [255, 222, 170], [255, 196, 120], [226, 236, 255], [150, 190, 255]];
  for (const k of LITK) { const src = G3.tex[k].image.getContext('2d').getImageData(0, 0, 128, 128).data, p = LITP[k] || 0.3;
    G3.tex[k + 'Lit'] = canvasTex(256, 256, (g) => { const im = g.createImageData(256, 256), d = im.data;
      const band = k === 'glass' || k === 'glassdark' || k === 'office'; let run = 0, on = false, c = glow[0], br = 1;          // 玻璃幕牆、橫窗帶：同一層連着幾格一起亮（多數是白光），不是一格一格地亮
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { if (!band || run-- <= 0 || i === 0) { on = rl() < p; c = glow[band ? 2 + ((rl() * 3.4) | 0) : (rl() * glow.length) | 0]; br = band ? 0.42 + rl() * 0.33 : 0.5 + rl() * 0.5; run = band ? 1 + ((rl() * 5) | 0) : 0; }
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = ((j * 16 + y) * 256 + i * 16 + x) * 4, s = (((j & 1) * 64 + y * 4 + 2) * 128 + (i & 1) * 64 + x * 4 + 2) * 4, R = src[s], G = src[s + 1], Bl = src[s + 2];
          const glass = on && Bl > R + 8 && 0.2126 * R + 0.7152 * G + 0.0722 * Bl < 158; d[o] = glass ? c[0] * br : 0; d[o + 1] = glass ? c[1] * br : 0; d[o + 2] = glass ? c[2] * br : 0; d[o + 3] = 255; } }
      g.putImageData(im, 0, 0); }, [1 / 16, 1 / 16]); }
  /* 招牌圖集：8×2 格直招牌 */
  G3.tex.sign = canvasTex(1024, 512, (g) => {
    for (let k = 0; k < 16; k++) { const x = (k % 8) * 128, y = (k / 8 | 0) * 256, bg = SIGN_PAL[k % SIGN_PAL.length], fg = [0xf2c230, 0xc8102e, 0xffffff, 0xffffff, 0xc8102e, 0xffffff, 0xf2c230, 0xff4fa0][k % 8];
      g.fillStyle = '#' + bg.toString(16).padStart(6, '0'); g.fillRect(x, y, 128, 256); g.strokeStyle = '#' + fg.toString(16).padStart(6, '0'); g.lineWidth = 6; g.strokeRect(x + 7, y + 7, 114, 242);
      g.fillStyle = '#' + fg.toString(16).padStart(6, '0'); g.textAlign = 'center'; g.textBaseline = 'middle'; const t = SIGN_TXT[k], n = t.length, fs = Math.min(92, 216 / n);
      g.font = '900 ' + fs + 'px "PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif';
      for (let i = 0; i < n; i++) g.fillText(t[i], x + 64, y + 128 + (i - (n - 1) / 2) * (224 / n)); }
  });
  G3.tex.puff = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  G3.tex.puff.colorSpace = THREE.NoColorSpace;
  /* 水面的波紋：一張四邊接得上的斜率圖（紅、綠＝水面向東、向南的斜率）。二十幾組波疊起來，每組在一格裡剛好是整數個波，所以拼起來沒有接縫；
     遠處用貼圖縮小了的那幾層，波紋自己變平，不會閃 */
  { const N = 256, r = mulberry(90210), wv = [], d = new Uint8Array(N * N * 4), gx = new Float32Array(N * N), gz = new Float32Array(N * N); let mx = 1e-6;
    while (wv.length < 26) { const i = Math.round((r() * 2 - 1) * 9), j = Math.round((r() * 2 - 1) * 9), k = hyp(i, j); if (k > 1.4 && k < 9.6) wv.push([i, j, Math.pow(k, -1.15), r() * 2 * Math.PI]); }
    for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < N; x++, q++) { let a = 0, b = 0; for (const w of wv) { const v = -w[2] * Math.sin(2 * Math.PI * (w[0] * x + w[1] * y) / N + w[3]); a += v * w[0]; b += v * w[1]; } gx[q] = a; gz[q] = b; mx = Math.max(mx, Math.abs(a), Math.abs(b)); }
    for (let q = 0; q < N * N; q++) { d[q * 4] = 127.5 + 127.5 * gx[q] / mx; d[q * 4 + 1] = 127.5 + 127.5 * gz[q] / mx; d[q * 4 + 2] = d[q * 4 + 3] = 255; }
    const t = G3.tex.ripple = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; }
  /* 煙、塵用的一團：中間是實的、邊緣才化開——疊起來是一團團的濃煙，而不是一片薄霧 */
  G3.tex.smoke = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.93)'); gr.addColorStop(0.78, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  G3.tex.smoke.colorSpace = THREE.NoColorSpace;
  if (!G3.mat.fireGlow) G3.mat.fireGlow = new THREE.MeshBasicMaterial({ color: 0xff7a22, map: G3.tex.puff, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 });      // 火光：照在地面上的一圈橙光
  if (!G3.mat.haze) G3.mat.haze = new THREE.MeshBasicMaterial({ color: 0x8f9384, map: G3.tex.puff, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 });      // 催淚煙貼地的一圈薄霧
  const L = (o) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));
  for (const k of ['res', 'tong', 'office', 'glass', 'glassdark', 'brick', 'redbrick', 'conc', 'cream', 'white', 'stone', 'barrack', 'shed', 'shop', 'site', 'store']) G3.mat[k] = L({ map: G3.tex[k] });
  for (const k of LITK) { const m = G3.mat[k]; m.emissiveMap = G3.tex[k + 'Lit']; m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = 0; }          // 亮度跟天色走（見 applyMood）
  G3.mat.brickwall = L({ map: G3.tex.brickwall });
  G3.mat.plain = L({});
  G3.mat.ground = L({});
  /* 貼地的三層（草地／廣場等面狀地物 → 路面 → 標線）都不寫深度，由 renderOrder 和批次內的先後決定誰蓋住誰。
     不靠「每層高幾厘米＋polygonOffset 的斜率項」來分層，因為那樣有兩個毛病：
     (1) 同一層裡互相重疊的兩塊面（草地疊廣場、兩條街的路面）只相差幾毫米，遠一點深度就分不開，出現一條條閃爍的橫紋；
     (2) polygonOffset 的斜率項在貼地的大平面上等於把整層向鏡頭拉近幾行像素：負得多的那層在遠處會反過來蓋住比它高的層
         （草地蓋住馬路、路面標線蓋住站在上面的人的腳）。
     所以斜率項一律是 0，只留一個極小的固定偏移；三層只需要比地面高一兩厘米。 */
  const DEC = { depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 };
  G3.mat.road = L(DEC);
  G3.mat.flat = L(DEC);
  /* 水面（海、池塘、戰區外的海）：和草地、廣場同一層，顏色在片段着色器裡算。
     波紋的斜率圖（G3.tex.ripple）用三種大小、向三個方向慢慢移動，疊起來就是水面每一點的法線；視線越貼近水面，水色越讓位給天空的反光；
     迎着太陽的一片有碎光；近岸水淺、顏色淡一點，岸壁腳下暗一點，有一道斷斷續續的白邊（離岸多遠由一張貼圖查，見 shoreMap）。
     三層波紋每 20π 秒各自剛好移動整數格：時間繞回 0 的時候畫面接得上。 */
  G3.mat.water = L(DEC);
  G3.mat.water.onBeforeCompile = s => { const w = G3.water; Object.assign(s.uniforms, { wT: w.t, wTop: w.top, wHor: w.hor, wSun: w.sun, wDir: w.dir, wShore: w.shore, wOrg: w.org, wExt: w.ext, wEdge: w.edge, wRip: { value: G3.tex.ripple } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WATER_GLSL[0]).replace('#include <color_fragment>', '#include <color_fragment>\n' + WATER_GLSL[1]).replace('#include <envmap_fragment>', WATER_GLSL[2]); };
  G3.mat.mark = new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, DEC));
  G3.mat.sign = new THREE.MeshBasicMaterial({ map: G3.tex.sign });
  G3.mat.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  G3.mat.skyline = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });          // 遠處天際線的剪影：顏色跟天色走（applyMood）
  /* 貼地的第四層：牆腳、樹底的暗邊（黑色，透明度寫在頂點上）；街燈入夜在地上照出的一圈光（疊加，遠了隨霧淡出） */
  G3.mat.shade = new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true, transparent: true, side: THREE.DoubleSide }, DEC));
  G3.mat.pool = new THREE.MeshBasicMaterial(Object.assign({ color: 0xffbe78, map: G3.tex.puff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }, DEC));
  G3.mat.pool.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\n\tgl_FragColor.rgb *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth );\n#endif'); };
  // 實例化網格（燈柱、樹幹）要用自己的一份材質：同一個材質若同時給實例化和普通網格用，three.js 每一幀都要來回切換著色器變體，白白重新解析
  G3.mat.plainI = G3.mat.plain.clone(); G3.mat.glowI = G3.mat.glow.clone(); G3.mat.shadeI = G3.mat.shade.clone();
  G3.mat.clear = new THREE.MeshLambertMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
}

/* 貼地的一片（半徑 1）：a ≥ 0＝圓片，黑色，圓心的透明度是 a、邊緣是 0（暗影）；a < 0＝正方形，只有貼圖座標（光圈，由貼圖決定形狀） */
function discGeo(seg, a) {
  const P = [], C = [], U = [], k = a < 0 ? Math.SQRT2 : 1, t0 = a < 0 ? Math.PI / 4 : 0;
  for (let i = 0; i < seg; i++) for (const v of [[0, 0, a], [k, i, 0], [k, i + 1, 0]]) { const t = t0 + v[1] / seg * TAU, x = Math.cos(t) * v[0], z = Math.sin(t) * v[0]; P.push(x, 0, z); C.push(0, 0, 0, v[2]); U.push(x * 0.5 + 0.5, z * 0.5 + 0.5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (a >= 0) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g;
}
/* 把一塊貼地的圓片放到 (x, z)：半徑 r，順着地面的斜度躺下 */
const _og = { p: null, q: null, s: null, n: null, up: null };
function onGround(mt, x, z, r) {
  if (!_og.p) { _og.p = new THREE.Vector3(); _og.q = new THREE.Quaternion(); _og.s = new THREE.Vector3(); _og.n = new THREE.Vector3(); _og.up = new THREE.Vector3(0, 1, 0); }
  const T = WD.tg ? terrAt : null, y = T ? T(x, z) : 0; if (T) _og.q.setFromUnitVectors(_og.up, _og.n.set((T(x - 1.5, z) - T(x + 1.5, z)) / 3, 1, (T(x, z - 1.5) - T(x, z + 1.5)) / 3).normalize()); else _og.q.identity();
  return mt.compose(_og.p.set(x, y + WD.LY.m + 0.012, z), _og.q, _og.s.set(r, 1, r));
}
/* ---------- 折線工具 ---------- */
function toPts(flat, stride) { const o = []; for (let i = 0; i < flat.length; i += (stride || 2)) o.push([flat[i], flat[i + 1], stride === 3 ? flat[i + 2] : 0]); return o; }
function polyLen(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return cum; }
function polyAt(pts, cum, s) {
  let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i], L = cum[i] - cum[i - 1] || 1, t = clamp((s - cum[i - 1]) / L, 0, 1);
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L };
}
function resample(pts, maxSeg) {
  const cum = polyLen(pts), out = [];
  for (let i = 0; i < pts.length - 1; i++) { const n = Math.max(1, Math.ceil((cum[i + 1] - cum[i]) / maxSeg)); for (let k = 0; k < n; k++) { const t = k / n; out.push([lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t), lerp(pts[i][2] || 0, pts[i + 1][2] || 0, t)]); } }
  out.push(pts[pts.length - 1].slice()); return out;
}
/* 各取樣點的橫向法線（含斜接修正） */
function crossSections(pts) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
    let d0x = p[0] - a[0], d0z = p[1] - a[1], d1x = b[0] - p[0], d1z = b[1] - p[1];
    const l0 = hyp(d0x, d0z), l1 = hyp(d1x, d1z);
    if (l0 < 1e-6) { d0x = d1x; d0z = d1z; } else { d0x /= l0; d0z /= l0; }
    if (l1 < 1e-6) { d1x = d0x; d1z = d0z; } else { d1x /= l1; d1z /= l1; }
    if (l0 < 1e-6) { const l = hyp(d0x, d0z) || 1; d0x /= l; d0z /= l; }
    let nx = -(d0z + d1z), nz = d0x + d1x; const l = hyp(nx, nz) || 1; nx /= l; nz /= l;
    const k = 1 / Math.max(0.55, nx * -d0z + nz * d0x);
    out.push([nx * k, nz * k]);
  }
  return out;
}
/* 貼地（或指定高度）的帶狀面：off 橫向偏移、w 寬 */
function ribbon(batch, pts, off, w, yFn, c) {
  const cs = crossSections(pts); let pa = -1, pb = -1;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], n = cs[i], lx = p[0] + n[0] * (off + w / 2), lz = p[1] + n[1] * (off + w / 2), rx = p[0] + n[0] * (off - w / 2), rz = p[1] + n[1] * (off - w / 2);
    const a = batch.vert(lx, yFn(lx, lz, p), lz, 0, 1, 0, c), b = batch.vert(rx, yFn(rx, rz, p), rz, 0, 1, 0, c);
    if (i) batch.i.push(pa, a, b, pa, b, pb);
    pa = a; pb = b;
  }
}
/* 路面標記用的帶狀面：每兩米檢查一次 cut(x, z, 方向)，落在路口或別的路上的那幾段不畫 */
function ribbonCut(batch, pts, off, w, yFn, c, cut) {
  const cs = crossSections(pts);
  for (let i = 1; i < pts.length; i++) { const p0 = pts[i - 1], p1 = pts[i], n0 = cs[i - 1], n1 = cs[i], L = hyp(p1[0] - p0[0], p1[1] - p0[1]) || 1, ux = (p1[0] - p0[0]) / L, uz = (p1[1] - p0[1]) / L, n = Math.max(1, Math.ceil(L / 2));
    const at = (t, o) => { const x = lerp(p0[0], p1[0], t) + lerp(n0[0], n1[0], t) * o, z = lerp(p0[1], p1[1], t) + lerp(n0[1], n1[1], t) * o; return [x, yFn(x, z, p0), z]; };
    let run = -1; for (let k = 0; k <= n; k++) { const tm = (k + 0.5) / n, cx = lerp(p0[0], p1[0], tm), cz = lerp(p0[1], p1[1], tm), keep = k < n && !cut(cx + lerp(n0[0], n1[0], tm) * off, cz + lerp(n0[1], n1[1], tm) * off, ux, uz, cx, cz);
      if (keep && run < 0) run = k; else if (!keep && run >= 0) { const t0 = run / n, t1 = k / n; batch.face(at(t0, off + w / 2), at(t1, off + w / 2), at(t1, off - w / 2), at(t0, off - w / 2), c); run = -1; } } }
}
function dashes(batch, pts, off, w, dash, gap, yFn, c, s0, s1, cut) {
  const cum = polyLen(pts), L = cum[cum.length - 1];
  for (let s = (s0 || 0); s + dash <= (s1 === undefined ? L : s1); s += dash + gap) {
    const A = polyAt(pts, cum, s), B = polyAt(pts, cum, s + dash), nx = -A.dz, nz = A.dx, mx = -B.dz, mz = B.dx;
    if (cut && (cut(A.x + nx * off, A.z + nz * off, A.dx, A.dz, A.x, A.z) || cut(B.x + mx * off, B.z + mz * off, B.dx, B.dz, B.x, B.z))) continue;
    const q = (P, ax, az, o) => { const x = P.x + ax * o, z = P.z + az * o; return [x, yFn(x, z, [P.x, P.z, P.h]), z]; };
    batch.face(q(A, nx, nz, off + w / 2), q(B, mx, mz, off + w / 2), q(B, mx, mz, off - w / 2), q(A, nx, nz, off - w / 2), c);
  }
}

/* 有自然地形的地圖：貼地的面（路面、標線、草地）是一大塊一大塊的平面，地面網格卻每隔幾米折一次，坡度一變兩者就差十幾厘米——
   路面不是浮在山坡上面，就是被山坡吃掉，站在上面的人腳會陷進去。這裡把一批貼地的三角形沿地面網格的三角形逐個切開，
   切出來的每一小塊都落在同一個地面三角形上，高度照 terrAt 加上原來離地的那一兩厘米。
   三個頂點離地高度不一樣的（平放的球場、水面）不是貼地的面，不切；腳下的地面本來就是同一個平面的也不用切。 */
const _dp = [new Float64Array(32), new Float64Array(32)];
function drape(b) {
  const G = WD.tg, c = G.c, w = G.w, V = G.v, P = b.p, I = b.i, n0 = I.length, out = [], W = (w - 1) * c, H = (G.h - 1) * c;
  for (let t = 0; t < n0; t += 3) { const ia = I[t], ib = I[t + 1], ic = I[t + 2], ax = P[ia * 3], az = P[ia * 3 + 2], bx = P[ib * 3], bz = P[ib * 3 + 2], cx = P[ic * 3], cz = P[ic * 3 + 2];
    const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz), off = P[ia * 3 + 1] - terrAt(ax, az);
    let cut = x0 >= 0 && z0 >= 0 && x1 <= W && z1 <= H && Math.abs(P[ib * 3 + 1] - terrAt(bx, bz) - off) < 0.002 && Math.abs(P[ic * 3 + 1] - terrAt(cx, cz) - off) < 0.002;
    const i0 = Math.min(w - 2, (x0 / c) | 0), i1 = Math.min(w - 2, (x1 / c) | 0), j0 = Math.min(G.h - 2, (z0 / c) | 0), j1 = Math.min(G.h - 2, (z1 / c) | 0);
    if (cut) { const h = V[j0 * w + i0], gx = V[j0 * w + i0 + 1] - h, gz = V[(j0 + 1) * w + i0] - h; cut = false;          // 這幾格的地面是不是同一個平面
      for (let j = j0; j <= j1 + 1 && !cut; j++) for (let i = i0; i <= i1 + 1; i++) if (Math.abs(V[j * w + i] - h - gx * (i - i0) - gz * (j - j0)) > 0.002) { cut = true; break; } }
    if (!cut) { out.push(ia, ib, ic); continue; }
    const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(det) < 1e-9) continue;
    const nx = b.n[ia * 3], ny = b.n[ia * 3 + 1], nz = b.n[ia * 3 + 2], C = b.c, U = b.u, col = [0, 0, 0];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = 0; k < 2; k++) {
      /* 地面的一個三角形＝三條邊界 a·x＋b·z＋d ≥ 0：方格的兩條邊，加上對角線的一側 */
      const E = k ? [-1, 0, (i + 1) * c, 0, -1, (j + 1) * c, 1, 1, -(i + j + 1) * c] : [1, 0, -i * c, 0, 1, -j * c, -1, -1, (i + j + 1) * c];
      let A = _dp[0], B = _dp[1], n = 3; A[0] = ax; A[1] = az; A[2] = bx; A[3] = bz; A[4] = cx; A[5] = cz;
      for (let e = 0; e < 9 && n; e += 3) { const ea = E[e], eb = E[e + 1], ed = E[e + 2]; let m = 0;
        for (let q = 0; q < n; q++) { const px = A[q * 2], pz = A[q * 2 + 1], r = (q + 1) % n, qx = A[r * 2], qz = A[r * 2 + 1], fp = ea * px + eb * pz + ed, fq = ea * qx + eb * qz + ed;
          if (fp >= 0) { B[m * 2] = px; B[m * 2 + 1] = pz; m++; }
          if ((fp >= 0) !== (fq >= 0)) { const s = fp / (fp - fq); B[m * 2] = px + (qx - px) * s; B[m * 2 + 1] = pz + (qz - pz) * s; m++; } }
        const sw = A; A = B; B = sw; n = m; }
      if (n < 3) continue;
      const base = b.v;
      for (let q = 0; q < n; q++) { const x = A[q * 2], z = A[q * 2 + 1], wb = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / det, wc = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / det, wa = 1 - wb - wc;
        for (let m = 0; m < 3; m++) col[m] = C[ia * 3 + m] * wa + C[ib * 3 + m] * wb + C[ic * 3 + m] * wc;
        b.vert(x, terrAt(x, z) + off, z, nx, ny, nz, col, U[ia * 2] * wa + U[ib * 2] * wb + U[ic * 2] * wc, U[ia * 2 + 1] * wa + U[ib * 2 + 1] * wb + U[ic * 2 + 1] * wc); }
      for (let q = 1; q < n - 1; q++) { const x1p = A[q * 2] - A[0], z1p = A[q * 2 + 1] - A[1], x2p = A[q * 2 + 2] - A[0], z2p = A[q * 2 + 3] - A[1]; if (Math.abs(x1p * z2p - x2p * z1p) > 1e-7) out.push(base, base + q, base + q + 1); } } }
  b.i = out;
}

/* ---------- 主建造程序 ---------- */
function disposeWorld() {
  if (!G3.world) return;
  G3.world.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.userData.own && o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  G3.scene.remove(G3.world); G3.world = null;
}
/* ---------- 室內燈光：烘進頂點顏色 ----------
   WD.lit = { lamps: [[x, y, z, 強度(cd), 截止距離]], regs: [{ poly, y1 }] }。只有落在 regs（室內的平面範圍＋天花高度）裡面的頂點會受光，光不會穿牆漏到室外。
   亮度照 three.js 點光源的公式算，再除以半球光的照度——烘出來的結果與即時點光源看起來差不多，但畫面上不用為這些燈付出任何代價
   （即時點光源：整張地圖每一個像素都要多算兩盞燈，還令這張地圖要另外編譯一整套著色器）。
   牆、地板、天花都是很大的三角形，只在角位有頂點，所以先把範圍內的邊切細（逐條邊決定切不切，相鄰三角形切法一致，不會出現裂縫）。 */
const LAMP_COL = [1, 0.88, 0.72];
function litRegion(L, x, y, z) { if (y < -0.2) return false; for (const r of L.regs) if (y <= r.y1 + 0.06 && inPoly(x, z, r.poly)) return true; return false; }
function lampDist(L, x, y, z) { let d = 1e9; for (const q of L.lamps) d = Math.min(d, hyp3(q[0] - x, q[1] - y, q[2] - z)); return d; }
function bakeLamps(b, L, mood) {
  const p = b.p, n = b.n, c = b.c, u = b.u; let I = b.i;
  for (let pass = 0; pass < 12; pass++) {
    const mids = new Map(), out = []; let any = false;
    const need = (i, j) => { const key = i < j ? i * 4194304 + j : j * 4194304 + i; let m = mids.get(key); if (m !== undefined) return m;
      const a = i * 3, e = j * 3, mx = (p[a] + p[e]) / 2, my = (p[a + 1] + p[e + 1]) / 2, mz = (p[a + 2] + p[e + 2]) / 2; m = -1;
      if (litRegion(L, mx, my, mz) && hyp3(p[a] - p[e], p[a + 1] - p[e + 1], p[a + 2] - p[e + 2]) > clamp(lampDist(L, mx, my, mz) * 0.3, 1.3, 3.4)) {
        let nx = n[a] + n[e], ny = n[a + 1] + n[e + 1], nz = n[a + 2] + n[e + 2]; const nl = hyp3(nx, ny, nz) || 1; m = b.v++; p.push(mx, my, mz); n.push(nx / nl, ny / nl, nz / nl);
        c.push((c[a] + c[e]) / 2, (c[a + 1] + c[e + 1]) / 2, (c[a + 2] + c[e + 2]) / 2); u.push((u[i * 2] + u[j * 2]) / 2, (u[i * 2 + 1] + u[j * 2 + 1]) / 2); any = true; }
      mids.set(key, m); return m; };
    for (let t = 0; t < I.length; t += 3) { const A = I[t], B = I[t + 1], C = I[t + 2], ab = need(A, B), bc = need(B, C), ca = need(C, A), k = (ab >= 0 ? 1 : 0) + (bc >= 0 ? 2 : 0) + (ca >= 0 ? 4 : 0);
      if (k === 0) out.push(A, B, C);
      else if (k === 7) out.push(A, ab, ca, ab, B, bc, ca, bc, C, ab, bc, ca);
      else if (k === 1) out.push(A, ab, C, ab, B, C); else if (k === 2) out.push(A, B, bc, A, bc, C); else if (k === 4) out.push(A, B, ca, ca, B, C);
      else if (k === 3) out.push(ab, B, bc, A, ab, bc, A, bc, C); else if (k === 6) out.push(bc, C, ca, A, B, bc, A, bc, ca); else out.push(ca, A, ab, ab, B, C, ca, ab, C); }
    I = out; if (!any) break;
  }
  b.i = I;
  const sky = lin(mood.hS), gnd = lin(mood.hG);
  for (let v = 0, k = 0; v < b.v; v++, k += 3) { if (!litRegion(L, p[k], p[k + 1], p[k + 2])) continue; let g = 0;
    for (const q of L.lamps) { const dx = q[0] - p[k], dy = q[1] - p[k + 1], dz = q[2] - p[k + 2], d = hyp3(dx, dy, dz), ndl = (dx * n[k] + dy * n[k + 1] + dz * n[k + 2]) / (d || 1); if (ndl <= 0 || d >= q[4]) continue;
      const r4 = Math.pow(d / q[4], 4), cut = (1 - r4) * (1 - r4); g += q[3] * ndl / Math.max(d, 0.5) * cut; }
    if (g <= 0) continue; const w = 0.5 * n[k + 1] + 0.5;
    /* 燈的貢獻（每單位反照率的出射亮度）= g·顏色／π；半球光的 = hI·天地混色。相除就是頂點顏色要乘的倍數。亮到過曝的地方（燈正上方的天花）封頂，免得數值離譜 */
    for (let ch = 0; ch < 3; ch++) { const e = Math.min(g * LAMP_COL[ch] / Math.PI, 1.3 / Math.max(c[k + ch], 0.05)); c[k + ch] *= 1 + e / (mood.hI * (gnd[ch] + (sky[ch] - gnd[ch]) * w)); } }
}
/* 人物、車輛站在室內時跟着變亮（實例顏色乘一個係數）；不在室內就是 1 */
function litAt(x, y, z) { const L = WD.lit; if (!L || !litRegion(L, x, y + 1, z)) return 1; let g = 0; for (const q of L.lamps) { const d = hyp3(q[0] - x, q[1] - y - 1.1, q[2] - z); if (d < q[4]) g += q[3] * 0.55 / Math.max(d, 2.5); } return Math.min(3.2, 1 + g / L.amb); }
/* 離岸距離的貼圖，每米一格，0–255＝0–31.9 米（陸地是 0）。先標出水的格，再由左上到右下、右下到左上各掃一次，每格取鄰格的距離加一步（直 1、斜 1.4）的最小值。
   有大地圖的戰場，貼圖向外多蓋 96 米：邊界外面那一圈的海岸也算在內（hb＝這張地圖在大地圖上的位置） */
function shoreMap(M, hb) {
  const w = G3.water, m = hb ? 96 : 0, GW = WD.GW + m * 2, GH = WD.GH + m * 2; if (w.shore.value) { w.shore.value.dispose(); w.shore.value = null; }
  const d = new Uint8Array(GW * GH), mark = (ix, iz) => { d[(iz + m) * GW + ix + m] = 255; }; let any = false;
  if (M.sea) { fillPoly(ringCCW(M.sea), mark); any = true; } for (const a of M.areas) if (a.k === 'water') { fillPoly(ringCCW(a.p), mark); any = true; }
  if (hb) for (const rs of HARBOUR.sea) { const P = rs.map(r => harbourPts(r, 0, hb).map(p => [p[0] + m, p[1] + m])); let z0 = 1e9, z1 = -1e9, x0 = 1e9, x1 = -1e9;
    for (const p of P[0]) { if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; } if (z1 < 0 || z0 > GH || x1 < 0 || x0 > GW) continue; any = true;
    for (let iz = Math.max(0, Math.floor(z0)); iz <= Math.min(GH - 1, Math.ceil(z1)); iz++) { const inner = iz >= m && iz < GH - m, zc = iz + 0.5, xs = [];          /* 外圈和洞的邊一起數：奇數段是水 */
      for (const r of P) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > zc) !== (b[1] > zc)) xs.push((b[0] - a[0]) * (zc - a[1]) / (b[1] - a[1]) + a[0]); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let ix = Math.max(0, Math.ceil(xs[k] - 0.5)), xb = Math.min(GW - 1, Math.floor(xs[k + 1] - 0.5)); ix <= xb; ix++) if (!(inner && ix >= m && ix < GW - m)) d[iz * GW + ix] = 255; } }
  w.org.value.set(-m, -m); w.edge.value = hb ? 1 : 0;
  if (!any) return;
  for (let z = 0, i = 0; z < GH; z++) for (let x = 0; x < GW; x++, i++) { let v = d[i]; if (!v) continue;
    if (x > 0) v = Math.min(v, d[i - 1] + 8); if (z > 0) { v = Math.min(v, d[i - GW] + 8); if (x > 0) v = Math.min(v, d[i - GW - 1] + 11); if (x < GW - 1) v = Math.min(v, d[i - GW + 1] + 11); } d[i] = v; }
  for (let z = GH - 1, i = GW * GH - 1; z >= 0; z--) for (let x = GW - 1; x >= 0; x--, i--) { let v = d[i]; if (!v) continue;
    if (x < GW - 1) v = Math.min(v, d[i + 1] + 8); if (z < GH - 1) { v = Math.min(v, d[i + GW] + 8); if (x < GW - 1) v = Math.min(v, d[i + GW + 1] + 11); if (x > 0) v = Math.min(v, d[i + GW - 1] + 11); } d[i] = v; }
  const t = new THREE.DataTexture(d, GW, GH, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  w.shore.value = t; w.ext.value.set(GW, GH);
}
/* -- 戰場以外：維多利亞港大地圖（data/harbour.js）--
   港島、金鐘、尖沙咀、理大四個戰場在同一張大地圖上各佔一塊。這裡把戰場邊界以外、霧裡看得到的範圍內的真實海岸、街道、綠地和樓宇畫出來，
   更遠的只畫高樓和山的輪廓。全部只是畫面：不登記碰撞，不用地圖的亂數（外牆顏色由座標算）。
   座標：大地圖的數值是半米，每一圈只有第一點是位置、其餘是和上一點的差；地圖的 x＝位置／2 − ox，z＝位置／2 − oz（ox、oz＝這張地圖西北角在大地圖上的位置）。 */
/* 大地圖的一圈（由第 i0 個數起）→ 這張地圖的 [[x, z], …] */
function harbourPts(a, i0, hb) { let x = 0, z = 0; const o = []; for (let i = i0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 2 - hb.o[0], z / 2 - hb.o[1]]); } return o; }
/* 山：大地圖上每一帶最高的山峰各一座錐形的山 [x, z, 高, 山腳半徑, 山頂半徑]；山腳不伸進戰場。at(x, z)＝那一點的山坡有多高 */
function harbourHills(M, hb) {
  const W = M.W, H = M.H, list = [];
  for (const p of HARBOUR.peaks) { const x = p[0] / 2 - hb.o[0], z = p[1] / 2 - hb.o[1], e = p[2], d = hyp(Math.max(-x, 0, x - W), Math.max(-z, 0, z - H)), r = Math.min(Math.max(240, e * 2.4), d - 70); if (d < 3200 && r >= 160) list.push([x, z, e, r, r * 0.12]); }
  return { list, at: (x, z) => { let m = 0; for (const h of list) { const d = hyp(x - h[0], z - h[1]); if (d < h[3]) m = Math.max(m, h[2] * Math.min(1, (h[3] - d) / (h[3] - h[4]))); } return m; } };
}
function farHarbour(M, hb, B, bk) {
  const HB = HARBOUR, W = M.W, H = M.H, R = hb.r, ox = hb.o[0], oz = hb.o[1], yb = -0.03, LY = WD.LY, V2 = p => new THREE.Vector2(p[0], p[1]);
  const cv = (a, i0) => harbourPts(a, i0 || 0, hb), ccw = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } if (a < 0) pts.reverse(); return pts; };          /* 牆要這個走向：外法線＝(dz, −dx) */
  const bbox = pts => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > z1) z1 = p[1]; } return [x0, z0, x1, z1]; };
  const seen = b => b[2] > -R && b[0] < W + R && b[3] > -R && b[1] < H + R, within = b => b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H, apart = b => b[2] <= 0 || b[0] >= W || b[3] <= 0 || b[1] >= H, inP = p => p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H;
  /* 多邊形按一條直線切：留下 s·(p[ax] − v) ≥ 0 的一邊。戰場以外分成四塊——北、南（整條闊度），西、東（夾在中間）——逐個三角形切 */
  const cut = (pts, ax, v, s) => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], da = s * (a[ax] - v), db = s * (b[ax] - v); if (da >= 0) o.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
  const outside = t => { const b = bbox(t); if (apart(b)) return [t]; if (within(b)) return []; const mid = cut(cut(t, 1, 0, 1), 1, H, -1); return [cut(t, 1, 0, -1), cut(t, 1, H, 1), cut(mid, 0, 0, -1), cut(mid, 0, W, 1)].filter(q => q.length >= 3); };
  const fan = (g, q, y, c) => { let a = 0; for (let i = 0; i < q.length; i++) { const p = q[i], n = q[(i + 1) % q.length]; a += p[0] * n[1] - n[0] * p[1]; } if (Math.abs(a) < 0.02) return;
    const v0 = g.v; for (const p of q) g.vert(p[0], y, p[1], 0, 1, 0, c); for (let k = 1; k + 1 < q.length; k++) { if (a > 0) g.i.push(v0, v0 + k + 1, v0 + k); else g.i.push(v0, v0 + k, v0 + k + 1); } };
  /* 一個多邊形（外圈＋洞）：三角化之後，戰場以內的部分切走 */
  const area = (g, rings, y, c) => { const P = rings.map(r => cv(r)), b = bbox(P[0]); if (!seen(b) || within(b)) return;
    const all = [].concat(...P), T = THREE.ShapeUtils.triangulateShape(P[0].map(V2), P.slice(1).map(r => r.map(V2))); for (const t of T) for (const q of outside([all[t[0]], all[t[1]], all[t[2]]])) fan(g, q, y, c); };
  const cLand = lin(COL.pave).map((v, i) => (v + lin(COL.paveB)[i]) / 2), cSea = lin(COL.sea), GC = { p: lin(COL.park), w: lin(0x5d8250), t: lin(COL.pitch) };
  for (const r of HB.land) area(B.far, r, yb, cLand);
  for (const r of HB.sea) area(B.water, r, yb, cSea);
  for (const k in HB.green) for (const r of HB.green[k]) area(B.flat, r, yb + LY.a, GC[k]);
  /* 街道：在戰場邊界切斷，只畫外面的一段。hit(a, b)＝由 a 走向 b，越過邊界之前的最後一點 */
  const hit = (a, b) => { let lo = 0, hi = 1; const ia = inP(a); for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (inP([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]) === ia) lo = m; else hi = m; } return [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]; };
  { const cA = lin(COL.asphalt), yR = () => yb + LY.r;
    for (const r of HB.roads) { const P = cv(r, 1), b = bbox(P); if (!seen(b) || within(b)) continue; const w = r[0] / 2; let run = [];
      const flush = () => { if (run.length > 1) ribbon(B.road, run, 0, w, yR, cA); run = []; };
      for (let i = 0; i < P.length; i++) { const p = P[i], pin = inP(p); if (i && inP(P[i - 1]) !== pin) { if (pin) { run.push(hit(P[i - 1], p)); flush(); } else run = [hit(p, P[i - 1])]; } if (!pin) run.push(p); }
      flush(); } }
  /* 山；山坡上的樓跟着墊高 */
  const hills = harbourHills(M, hb), hillAt = hills.at, cH = [0x5d8250, 0x52764a, 0x678c57];
  hills.list.forEach((h, k) => B.far.cyl(h[0], yb - 1, h[1], h[3], h[2] + 1, 9, lin(cH[k % 3]), null, h[4]));
  /* 行車橋：戰場裡的橋畫到邊界外 30 米為止，這裡由那個位置接下去，畫成架空的橋——橋面 6.6 米（接着戰場裡的橋的一端，由那條橋的高度開始）、兩邊護牆、每 30 米一個橋墩。
     沒有接着別的橋的一端，在最後一段斜落地面 */
  { const HS = 6.6, mg = 29.5, inX = p => p[0] > -mg && p[0] < W + mg && p[1] > -mg && p[1] < H + mg, runs = [], tips = [];
    const hitX = (a, b) => { let lo = 0, hi = 1; const ia = inX(a); for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (inX([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]) === ia) lo = m; else hi = m; } return [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]; };
    for (const d of M.decks) { if (!d.r || d.s) continue; const p = d.p, n = p.length / 3; for (const k of [0, n - 1]) if (p[k * 3] < -20 || p[k * 3 + 1] < -20 || p[k * 3] > W + 20 || p[k * 3 + 1] > H + 20) tips.push([p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]); }
    const tipAt = p => { const t = tips.find(q => hyp(q[0] - p[0], q[1] - p[1]) < 9); return t ? t[2] : 0; };
    for (const r of HB.spans) { const P = cv(r, 1), b = bbox(P); if (!seen(b)) continue; let run = null;
      const shut = cutAt => { if (run && run.p.length > 1) { if (cutAt) { run.c1 = 1; run.h1 = tipAt(run.p[run.p.length - 1]); } runs.push(run); } run = null; };
      for (let i = 0; i < P.length; i++) { const p = P[i], pin = inX(p);
        if (i && inX(P[i - 1]) !== pin) { if (pin) { if (run) run.p.push(hitX(P[i - 1], p)); shut(true); } else { const q = hitX(p, P[i - 1]); run = { p: [q], w: r[0] / 2, c0: 1, h0: tipAt(q), c1: 0, h1: 0 }; } }
        if (!pin) { if (run) run.p.push(p); else run = { p: [p], w: r[0] / 2, c0: 0, h0: 0, c1: 0, h1: 0 }; } }
      shut(false); }
    /* 一端有沒有接着另一條橋（另一條橋的橋身在 5 米之內） */
    const meets = (q, self) => runs.some(o => o !== self && o.p.some((a, k) => { if (!k) return false; const c = o.p[k - 1], dx = a[0] - c[0], dz = a[1] - c[1], t = clamp(((q[0] - c[0]) * dx + (q[1] - c[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return hyp(q[0] - c[0] - dx * t, q[1] - c[1] - dz * t) < 5; }));
    const cTop = lin(COL.asphalt), cSide = lin(COL.parapet), cUnder = shade(lin(COL.deck), 0.8), cPier = lin(0xa9a7a0);
    for (const run of runs) { const P = resample(run.p, 8), cum = polyLen(P), L = cum[cum.length - 1], cs = crossSections(P), hw = run.w / 2; if (L < 10) continue;
      const free0 = run.c0 ? !run.h0 : !meets(P[0], run), free1 = run.c1 ? !run.h1 : !meets(P[P.length - 1], run), slope = Math.min(45, L * (free0 && free1 ? 0.45 : 0.8));
      const hAt = k => { let h = HS; if (run.c0 && run.h0) h = lerp(run.h0, HS, clamp(cum[k] / 30, 0, 1)); if (run.c1 && run.h1) h = lerp(run.h1, h, clamp((L - cum[k]) / 30, 0, 1)); if (free0) h = Math.min(h, HS * cum[k] / slope); if (free1) h = Math.min(h, HS * (L - cum[k]) / slope); return Math.max(0, h); };
      let next = 15; for (let k = 0; k + 1 < P.length; k++) { const a = P[k], b = P[k + 1], ha = hAt(k), hc = hAt(k + 1); if (ha < 0.05 && hc < 0.05) continue;
        const ya = yb + hillAt(a[0], a[1]) + ha, yc = yb + hillAt(b[0], b[1]) + hc, ua = Math.max(yb, ya - 0.7), uc = Math.max(yb, yc - 0.7), na = cs[k], nb = cs[k + 1];
        const aL = [a[0] + na[0] * hw, a[1] + na[1] * hw], aR = [a[0] - na[0] * hw, a[1] - na[1] * hw], bL = [b[0] + nb[0] * hw, b[1] + nb[1] * hw], bR = [b[0] - nb[0] * hw, b[1] - nb[1] * hw], V = (q, y) => [q[0], y, q[1]];
        B.plain.face(V(aR, ya), V(aL, ya), V(bL, yc), V(bR, yc), cTop); B.plain.face(V(aL, ua), V(aR, ua), V(bR, uc), V(bL, uc), cUnder);
        B.plain.face(V(aL, ua), V(bL, uc), V(bL, yc + 0.9), V(aL, ya + 0.9), cSide); B.plain.face(V(bL, yc), V(aL, ya), V(aL, ya + 0.9), V(bL, yc + 0.9), cSide);
        B.plain.face(V(bR, uc), V(aR, ua), V(aR, ya + 0.9), V(bR, yc + 0.9), cSide); B.plain.face(V(aR, ya), V(bR, yc), V(bR, yc + 0.9), V(aR, ya + 0.9), cSide);
        if (cum[k] >= next) { next = cum[k] + 30; const g = yb + hillAt(a[0], a[1]); if (ua - g > 2.5) B.plain.box(a[0], (g + ua) / 2, a[1], 1.4, ua - g, 1.4, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), cPier); } } } }
  /* 樓宇：霧看得到的範圍內逐幢畫（外牆、天台）；更遠的只畫高樓，每幢一個方盒，當作天際線的剪影 */
  const KN = ['res', 'tong', 'office', 'glass'], cRoof = lin(0xa9a7a0), far = (x, z) => x < -R || x > W + R || z < -R || z > H + R, reach = (x, z) => x > -3000 && x < W + 3000 && z > -3000 && z < H + 3000;
  /* 貼着邊界的樓：這張地圖自己已經有的（邊界上的同一幢樓）不再畫；伸進戰場的部分切走——戰場裡不可以有沒有碰撞的牆 */
  const own = []; for (const b of M.blds) { const p = ringCCW(b.p), bb = bbox(p); if (bb[0] < 45 || bb[1] < 45 || bb[2] > W - 45 || bb[3] > H - 45) own.push([p, bb, polyCentroid(p)]); }
  const mine = (pts, bb, c) => own.some(q => q[1][2] > bb[0] && q[1][0] < bb[2] && q[1][3] > bb[1] && q[1][1] < bb[3] && (inPoly(c[0], c[1], q[0]) || inPoly(q[2][0], q[2][1], pts)));
  for (const d of HB.blds) { if (far(d[3] / 2 - ox, d[4] / 2 - oz)) continue;
    const pts = ccw(cv(d, 3)), c = polyCentroid(pts), bb = bbox(pts); if (c[0] > -10 && c[0] < W + 10 && c[1] > -10 && c[1] < H + 10) continue;
    if (bb[2] > -60 && bb[0] < W + 60 && bb[3] > -60 && bb[1] < H + 60 && mine(pts, bb, c)) continue;
    const y0 = yb + hillAt(c[0], c[1]), y1 = y0 + d[0], kind = KN[d[1]], pal = PAL[kind], tint = lin(pal[(hash2(d[3], d[4]) * pal.length) | 0]), roof = shade(cRoof, 0.85 + 0.25 * hash2(d[4], d[3]));          /* d[2]＝樓底高：平台上的塔樓由平台頂畫起 */
    for (const q of outside(pts)) { bk(kind).walls(q, d[2] ? y0 + d[2] : y0 - 0.5, y1, tint, kind === 'office' ? 4.2 : 3.4, kind === 'glass' ? 3.6 : 3.2); try { B.plain.cap(q, y1, roof); } catch (e) {} } }
  /* 剪影不吃霧，顏色就是霧色再暗一點（越遠越淡）：隔着海也看得出天際線的輪廓 */
  for (const s of HB.sky) { const x = s[1] / 2 - ox, z = s[2] / 2 - oz, hw = s[3] / 4; if (!far(x, z) || !reach(x, z)) continue; const up = hillAt(x, z), y0 = yb + up, k = 0.86 + 0.1 * clamp((hyp(Math.max(-x, 0, x - W), Math.max(-z, 0, z - H)) - R) / 1800, 0, 1), q = [[x - hw, z - hw], [x + hw, z - hw], [x + hw, z + hw], [x - hw, z + hw]];
    if (up > 4) bk('glass').walls(q, y0 - 0.5, y0 + s[0], lin(0xdfe9ee), 4, 4); else B.sky.walls(q, y0 - 0.5, y0 + s[0], [k, k, k]); }          /* 山坡上的樓跟山一樣吃霧（否則山隱沒在霧裡，樓卻浮在半空） */
  /* 封路：戰場裡的馬路穿出邊界的位置，邊界外面擺一排橙白相間的水馬——一看就知道這裡是戰場的盡頭 */
  { const cB = [lin(0xe8731c), lin(0xf1f0ea)], done = [];
    for (const r of M.roads) { const P = toPts(r.p); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (inP(a) === inP(b)) continue;
      const q = inP(a) ? hit(a, b) : hit(b, a), l = hyp(b[0] - a[0], b[1] - a[1]) || 1, side = [q[0], W - q[0], q[1], H - q[1]], k = side.indexOf(Math.min(...side)), nx = k === 0 ? -1 : k === 1 ? 1 : 0, nz = k === 2 ? -1 : k === 3 ? 1 : 0;
      const half = Math.min(r.w, r.w / 2 / Math.max(0.5, Math.abs((b[0] - a[0]) * nx + (b[1] - a[1]) * nz) / l)), cx = (k === 0 ? 0 : k === 1 ? W : q[0]) + nx * 1.3, cz = (k === 2 ? 0 : k === 3 ? H : q[1]) + nz * 1.3;
      if (done.some(d => hyp(d[0] - cx, d[1] - cz) < 2.6)) continue; done.push([cx, cz]);
      const m = Math.max(2, Math.round(half * 2 / 2.05)); for (let j = 0; j < m; j++) { const o = (j - (m - 1) / 2) * 2.05; B.plain.box(cx - nz * o, yb + 0.45, cz + nx * o, nx ? 0.5 : 1.9, 0.9, nx ? 1.9 : 0.5, 0, cB[j & 1]); } } }
    /* 行車橋穿出邊界的位置：橋面上同樣擺一排（橋本身畫到邊界外 30 米） */
    for (const d of M.decks) { if (!d.r || d.s) continue; const p = d.p; for (let i = 3; i < p.length; i += 3) { const a = [p[i - 3], p[i - 2]], b = [p[i], p[i + 1]]; if (inP(a) === inP(b)) continue;
      const q = inP(a) ? hit(a, b) : hit(b, a), l = hyp(b[0] - a[0], b[1] - a[1]) || 1, t = clamp(hyp(q[0] - a[0], q[1] - a[1]) / l, 0, 1), y = p[i - 1] + (p[i + 2] - p[i - 1]) * t, side = [q[0], W - q[0], q[1], H - q[1]], k = side.indexOf(Math.min(...side)), nx = k === 0 ? -1 : k === 1 ? 1 : 0, nz = k === 2 ? -1 : k === 3 ? 1 : 0;
      const cx = (k === 0 ? 0 : k === 1 ? W : q[0]) + nx * 1.3, cz = (k === 2 ? 0 : k === 3 ? H : q[1]) + nz * 1.3, m = Math.max(2, Math.floor((d.w - 1) / 2.05));
      for (let j = 0; j < m; j++) { const o = (j - (m - 1) / 2) * 2.05; B.plain.box(cx - nz * o, y + 0.45, cz + nx * o, nx ? 0.5 : 1.9, 0.9, nx ? 1.9 : 0.5, 0, cB[j & 1]); } } } }
  /* 戰場裡海面上的碼頭：樓下面補一塊碼頭面（那裡本來就走不進去） */
  for (const p of hb.piers || []) { const pts = ringCCW(p); B.plain.cap(pts, 0.1, lin(COL.concrete)); B.plain.walls(pts, -0.3, 0.1, lin(COL.kerb)); }
}
/* 戰場邊界外面一圈的樹：大地圖的公園和樹林裡，按格點種（位置和大小由座標算），只種在邊界以外 160 米之內 */
function harbourTrees(M, hb) {
  const W = M.W, H = M.H, D = 160, out = [], hillAt = harbourHills(M, hb).at;
  for (const [k, step] of [['p', 17], ['w', 13]]) for (const g of HARBOUR.green[k]) { const pts = harbourPts(g[0], 0, hb); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > z1) z1 = p[1]; }
    if (x1 < -D || x0 > W + D || z1 < -D || z0 > H + D) continue; x0 = Math.max(x0, -D); z0 = Math.max(z0, -D); x1 = Math.min(x1, W + D); z1 = Math.min(z1, H + D);
    for (let gz = Math.ceil(z0 / step) * step; gz <= z1; gz += step) for (let gx = Math.ceil(x0 / step) * step; gx <= x1; gx += step) { const x = gx + (hash2(gx, gz) - 0.5) * step * 0.8, z = gz + (hash2(gz, gx) - 0.5) * step * 0.8;
      if ((x > -3 && x < W + 3 && z > -3 && z < H + 3) || !inPoly(x, z, pts) || hash2(gx + 7, gz - 3) < 0.25) continue; out.push([x, z, 0.85 + 0.6 * hash2(gx - 11, gz + 5), hillAt(x, z)]); } }
  return out.length > 1100 ? out.filter((t, i) => hash2(i, 3) < 1100 / out.length) : out;
}
function buildWorld(M) {
  makeTextures(); disposeWorld();
  const root = new THREE.Group(); G3.world = root; G3.scene.add(root);
  initGrids(M);
  const rng = mulberry(M.id.charCodeAt(0) * 977 + M.id.length * 131), W = M.W, H = M.H, urban = M.ground === 'pave';
  const yT = (x, z) => (M.terr ? terrAt(x, z) : (inWorld(x, z) ? WD.terr[cellOf(x, z)] : 0));
  /* 貼地各層離地的高度：只需要一兩厘米（太高的話，站在路上的人的腳、地上的磚頭會陷進路面裡）。
     有地形的地圖，這幾層畫好之後再沿地面網格切開（見 drape），整層貼着山坡，不用靠墊高來避免被山坡吃掉。 */
  const LY = { a: 0.015, r: 0.02, m: 0.025 }; WD.LY = LY;
  const yRoad = (x, z) => yT(x, z) + LY.r, yMark = (x, z) => yT(x, z) + LY.m;
  const B = { ground: new Batch(), road: new Batch(), mark: new Batch(), flat: new Batch(), water: new Batch(), sky: new Batch(), plain: new Batch(), sign: new Batch(), brickwall: new Batch(), far: new Batch(), glow: new Batch() };
  /* 貼地的第四層（畫在標線之上）：半透明的色塊，位置和顏色（連透明度）逐個頂點記下來。草地的深淺、牆腳的暗邊都畫在這一層 */
  const skP = [], skC = [], skY = M.terr ? (x, z) => yT(x, z) + LY.m + 0.01 : () => LY.m + 0.01;
  /* 畫在草地上面的面（廣場、跑道、球場、水）和海：草地的色塊不可以碰到；水和海連樹底的暗影也不可以伸進去。
     edgeDist：(x, z) 離這些面最近多少米（在裡面＝0；R 米之內沒有＝R） */
  const ring = (p) => { const q = ringCCW(p); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const v of q) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); z0 = Math.min(z0, v[1]); z1 = Math.max(z1, v[1]); } return { q, x0, x1, z0, z1 }; };
  const wet = M.areas.filter(a => a.k === 'water').map(a => ring(a.p)).concat(M.sea ? [ring(M.sea)] : []), bare = wet.concat(M.areas.filter(a => a.k === 'plaza' || a.k === 'track' || a.k === 'pitch').map(a => ring(a.p)));
  const edgeDist = (L, x, z, R) => { let d = R;
    for (const g of L) { if (x < g.x0 - d || x > g.x1 + d || z < g.z0 - d || z > g.z1 + d) continue; const q = g.q; if (inPoly(x, z, q)) return 0;
      for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const ax = q[j][0], az = q[j][1], dx = q[i][0] - ax, dz = q[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = hyp(x - ax - dx * t, z - az - dz * t); if (e < d) d = e; } }
    return d; };
  /* 草地上深淺不一的幾塊：大片草地不會整片一個顏色（平地的地圖才做；球場另有界線和剪草紋，不加） */
  const rp = mulberry(9151 + M.id.length * 7), patches = (pts) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    for (let k = Math.min(320, (polyArea(pts) / 55) | 0); k > 0; k--) { const x = lerp(x0, x1, rp()), z = lerp(z0, z1, rp()), r = 3 + rp() * 8, e = 0.7 + rp() * 0.6, rot = rp() * TAU, a = 0.2 + rp() * 0.2, c = rp() < 0.6 ? [0.02, 0.1, 0.02] : [0.82, 0.86, 0.36], q = r * 0.85;
      if (!inPoly(x, z, pts) || !inPoly(x + q, z, pts) || !inPoly(x - q, z, pts) || !inPoly(x, z + q, pts) || !inPoly(x, z - q, pts)) continue;
      { const R = r * Math.max(e, 1 / e); if (edgeDist(bare, x, z, R) < R) continue; }
      for (let i = 0; i < 8; i++) for (const v of [[0, 0, a], [1, i, 0], [1, i + 1, 0]]) { const t = v[1] / 8 * TAU, ux = Math.cos(t) * r * e * v[0], uz = Math.sin(t) * r / e * v[0], px = x + ux * Math.cos(rot) - uz * Math.sin(rot), pz = z + ux * Math.sin(rot) + uz * Math.cos(rot); skP.push(px, skY(px, pz), pz); skC.push(c[0], c[1], c[2], v[2]); } } };
  const BK = {}; const bk = k => BK[k] || (BK[k] = new Batch());

  /* -- 地面 -- */
  if (M.terr) {
    const c = WD.tg.c, nx = WD.tg.w - 1, nz = WD.tg.h - 1, g = B.ground, base = g.v, cg = lin(COL.grass), cg2 = lin(COL.grassB), cs = lin(0x6b7f52);
    for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
      const x = Math.min(W, ix * c), z = Math.min(H, iz * c), h = yT(x, z), hx = yT(x + 2, z) - yT(x - 2, z), hz = yT(x, z + 2) - yT(x, z - 2);
      let n0 = -hx / 4, n2 = -hz / 4, l = hyp3(n0, 1, n2); const steep = clamp(hyp(hx, hz) / 3, 0, 1), k = hash2(ix, iz);
      const col = [lerp(lerp(cg[0], cg2[0], k), cs[0], steep), lerp(lerp(cg[1], cg2[1], k), cs[1], steep), lerp(lerp(cg[2], cg2[2], k), cs[2], steep)];
      g.vert(x, h, z, n0 / l, 1 / l, n2 / l, col);
    }
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) { const a = base + iz * (nx + 1) + ix, b = a + 1, d = a + nx + 1, e = d + 1; g.i.push(a, d, b, b, d, e); }
  } else {
    const c = 10, g = B.ground, c1 = lin(urban ? COL.pave : COL.grass), c2 = lin(urban ? COL.paveB : COL.grassB);
    for (let z = 0; z < H; z += c) for (let x = 0; x < W; x += c) { const k = hash2(x, z) > 0.5 ? c1 : c2, x1 = Math.min(W, x + c), z1 = Math.min(H, z + c); g.face([x, 0, z], [x, 0, z1], [x1, 0, z1], [x1, 0, z], k); }
  }
  /* 戰區外的地台與海。海貼着戰區哪一段邊，邊外對着的那一段也是海；貼到角落的，一直鋪到轉角以外 */
  const hb = window.HARBOUR ? HARBOUR.maps[M.id] : null;                    // 這張地圖在維港大地圖上的位置（沒有的話，邊界以外用下面的平地和海）
  const seaEdge = [null, null, null, null], FAR = 1600;                     // 西、東、北、南四條邊：海貼着的一段 [由, 至]
  if (M.sea) { for (const q of ringCCW(M.sea)) for (const e of [[0, q[0] < 3, q[1]], [1, q[0] > W - 3, q[1]], [2, q[1] < 3, q[0]], [3, q[1] > H - 3, q[0]]]) if (e[1]) { const s = seaEdge[e[0]]; seaEdge[e[0]] = s ? [Math.min(s[0], e[2]), Math.max(s[1], e[2])] : [e[2], e[2]]; }
    seaEdge.forEach((s, k) => { const L = k < 2 ? H : W; if (s) { if (s[0] < 3) s[0] = -FAR; if (s[1] > L - 3) s[1] = L + FAR; } }); }
  if (!hb) { const g = B.far, cF = lin(urban ? 0xa9a69e : 0x6d8f50), cS = lin(COL.sea), E = FAR, sea = (x0, z0, x1, z1) => B.water.face([x0, -0.1, z0], [x0, -0.1, z1], [x1, -0.1, z1], [x1, -0.1, z0], cS);
    g.face([-E, -0.25, -E], [-E, -0.25, H + E], [W + E, -0.25, H + E], [W + E, -0.25, -E], cF);
    seaEdge.forEach((s, k) => { if (!s) return; if (k === 0) sea(-E, s[0], 2, s[1]); else if (k === 1) sea(W - 2, s[0], W + E, s[1]); else if (k === 2) sea(s[0], -E, s[1], 2); else sea(s[0], H - 2, s[1], H + E); }); }

  /* -- 面狀地物：公園、草地、球場、跑道、水 -- */
  /* 公園、廣場、球場的範圍在地圖數據裡常常互相重疊。全部畫在同一高度，按種類排好先後（見 AREA_ORDER），最後是海。 */
  WD.surf.fill(urban ? 0 : 1);                                   // 腳步聲用：0 混凝土／柏油、1 草地、2 地毯
  const courts = [];
  for (const a of areasInOrder(M)) {
    const pts = ringCCW(a.p), cc = polyCentroid(pts), follow = M.terr && a.k !== 'water' && a.k !== 'track' && a.k !== 'pitch', y = yT(cc[0], cc[1]) + (M.terr ? 0.05 : LY.a);
    const col = lin({ park: COL.park, grass: COL.lawn, pitch: COL.pitch, track: COL.track, water: COL.water, plaza: COL.plaza }[a.k]);
    try { (a.k === 'water' ? B.water : B.flat).cap(pts, follow ? ((x, z) => yT(x, z) + LY.a) : y, col); } catch (e) {}
    if (!M.terr && (a.k === 'park' || a.k === 'grass')) patches(pts);
    if (a.k === 'pitch') courts.push([pts, y]);
    { const sv = a.k === 'park' || a.k === 'grass' || a.k === 'pitch' ? 1 : 0; fillPoly(pts, (ix, iz) => { WD.surf[iz * WD.GW + ix] = sv; }); }
  }
  if (M.sea) B.water.cap(ringCCW(M.sea), M.terr ? 0.07 : LY.a, lin(COL.sea));
  shoreMap(M, hb);
  /* 水邊的石壆：沿着海和池塘的邊砌一圈，高十厘米（只是畫面——水本來就走不進去；岸邊最外半米是站得到的，壆做得矮，腳不會陷進去）。
     岸和水之間有了這一條邊，一眼看得出哪裡是岸；貼着戰區邊界的那幾段不砌 */
  { const cK = lin(COL.kerb), edge = p => p[0] < 3 || p[1] < 3 || p[0] > W - 3 || p[1] > H - 3;
    const kerb = pts => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dz = b[1] - a[1], l = hyp(dx, dz); if (l < 0.3 || (edge(a) && edge(b))) continue;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = -dz / l, nz = dx / l, s = inPoly(mx + nx * 0.4, mz + nz * 0.4, pts) ? 0.22 : -0.22;
      B.plain.box(mx + nx * s, yT(mx, mz) + 0.05, mz + nz * s, l + 0.4, 0.1, 0.5, Math.atan2(-dz, dx), cK); } };
    if (M.sea) kerb(ringCCW(M.sea)); for (const a of M.areas) if (a.k === 'water') kerb(ringCCW(a.p)); }
  /* 立在水面上的樓（碼頭上的、池中的小屋）：腳下補一塊比樓大一圈的平台（只是畫面——那裡本來就走不進去）。大地圖已經補了碼頭面的（見 farHarbour）不用 */
  { const done = hb && hb.piers ? hb.piers.map(p => ringCCW(p)) : [];
    for (const b of M.blds) { const p = ringCCW(b.p), c = polyCentroid(p); if (!inWorld(c[0], c[1]) || WD.block[cellOf(c[0], c[1])] !== 1 || done.some(q => inPoly(c[0], c[1], q))) continue;
      const q = p.map(v => { const l = hyp(v[0] - c[0], v[1] - c[1]) || 1; return [v[0] + (v[0] - c[0]) / l * 3, v[1] + (v[1] - c[1]) / l * 3]; }), y = yT(c[0], c[1]);
      try { B.plain.cap(q, y + 0.1, lin(COL.concrete)); } catch (e) {} B.plain.walls(q, y - 0.3, y + 0.1, lin(COL.kerb)); } }

  /* -- 道路與標線 -- */
  const cWhite = lin(COL.white), cYellow = lin(COL.yellow), cKerb = lin(COL.kerb);
  const main = M.design.main ? M.names.indexOf(M.design.main) : -2; WD.cls = main > -2 ? new Uint8Array(WD.GW * WD.GH) : null;
  if (WD.cls) { for (const a of M.areas) if (a.k !== 'plaza') fillPoly(ringCCW(a.p), (ix, iz) => { WD.cls[iz * WD.GW + ix] = 3; });
    for (const pass of [2, 1]) for (const r of M.roads) { if ((r.n === main ? 1 : 2) !== pass) continue; const p = r.p, hw = r.w / 2 + 3.2;
      for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = hyp(dx, dz) || 1, nx = -dz / L * hw, nz = dx / L * hw; fillPoly([[p[i] + nx, p[i + 1] + nz], [p[i + 2] + nx, p[i + 3] + nz], [p[i + 2] - nx, p[i + 3] - nz], [p[i] - nx, p[i + 1] - nz]], (ix, iz) => { WD.cls[iz * WD.GW + ix] = pass; }); } } }
  /* 路口遮罩（1 米格）：每一格記下第一條蓋住它的路和那條路的方向；另一條方向明顯不同的路也蓋住同一格，這一格就是路口（255）。
     如果每條路的黃線、白線、路緣線都一直畫穿路口，兩條路的標記會在同一高度互相交疊，走動時一閃一閃；路面本身也會是兩塊深淺不同的面疊在一起。
     所以：(1) 標記遇到路口或別的路的行車線就停；(2) 每條街的路面高度相差幾毫米、同一條街同一個深淺，疊在一起時永遠是同一塊在上面。 */
  const jn = new Uint8Array(WD.GW * WD.GH), jdx = new Float32Array(WD.GW * WD.GH), jdz = new Float32Array(WD.GW * WD.GH);
  M.roads.forEach((r, ri) => { if (r.c === 'D') return; const p = r.p, hw = r.w / 2, id = (ri % 250) + 1;
    for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = hyp(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz * hw, nz = ux * hw;
      fillPoly([[p[i] + nx, p[i + 1] + nz], [p[i + 2] + nx, p[i + 3] + nz], [p[i + 2] - nx, p[i + 3] - nz], [p[i] - nx, p[i + 1] - nz]], (ix, iz) => { const c = iz * WD.GW + ix, o = jn[c]; WD.surf[c] = 0; if (!o) { jn[c] = id; jdx[c] = ux; jdz[c] = uz; } else if (o !== id && o !== 255 && Math.abs(ux * jdz[c] - uz * jdx[c]) > 0.42) jn[c] = 255; }); } });
  WD.road = jn;            // 哪些格在馬路上：AI 開車時優先走馬路（見 buildNav）
  /* 樓宇／梯級遮罩：路面（連同標記）碰到地面層的樓宇或梯級的那幾段不畫。
     地圖數據裡有些車路是穿過樓底、或者貼着樓腳走的（有蓋車道、巴士總站），照畫出來就是「馬路插進大廈」「梯級壓住馬路」。 */
  const bm = new Uint8Array(WD.GW * WD.GH);
  for (const b of M.blds) if (b.b + b.s < 1) fillPoly(ringCCW(b.p), (ix, iz) => { bm[iz * WD.GW + ix] = 1; });
  for (const st of M.stairs) { const dx = st.b[0] - st.a[0], dz = st.b[1] - st.a[1], L = hyp(dx, dz) || 1, nx = -dz / L * (st.w / 2 + 0.3), nz = dx / L * (st.w / 2 + 0.3);
    fillPoly(ringCCW([st.a[0] + nx, st.a[1] + nz, st.b[0] + nx, st.b[1] + nz, st.b[0] - nx, st.b[1] - nz, st.a[0] - nx, st.a[1] - nz]), (ix, iz) => { bm[iz * WD.GW + ix] = 1; }); }
  const onB = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z); return ix >= 0 && iz >= 0 && ix < WD.GW && iz < WD.GH && bm[iz * WD.GW + ix] === 1; };
  /* 球場的界線：外形接近長方形的球場，按長闊認是網球場、籃球場還是足球場，畫上各自的白線；認不出的只畫邊界和中線。
     夠大的草地足球場另加一條條剪草的深淺紋。壓着馬路、樓宇或梯級的不畫（地圖數據裡有些球場其實在平台或天台上）；
     地圖數據裡同一片場地常常重疊着幾個球場，由大至小逐個畫，和已經畫了的重疊就不畫。只是畫面，沒有碰撞 */
  const drawn = [];
  for (const ct of courts) { const pts = ct[0], n = pts.length; let R = null;
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], el = hyp(q[0] - p[0], q[1] - p[1]); if (el < 1) continue; const ux = (q[0] - p[0]) / el, uz = (q[1] - p[1]) / el; let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
      for (const r of pts) { const s = r[0] * ux + r[1] * uz, t = r[1] * ux - r[0] * uz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
      if (!R || (s1 - s0) * (t1 - t0) < R.l * R.w) R = { ux, uz, s: (s0 + s1) / 2, t: (t0 + t1) / 2, l: s1 - s0, w: t1 - t0 }; }
    ct[2] = R && Math.abs(polyArea(pts)) >= R.l * R.w * 0.9 ? R : null; }
  for (const [, y0, R] of courts.filter(ct => ct[2]).sort((p, q) => q[2].l * q[2].w - p[2].l * p[2].w)) {
    const lng = R.l >= R.w, ax = lng ? R.ux : -R.uz, az = lng ? R.uz : R.ux, bx = -az, bz = ax, cx = R.s * R.ux - R.t * R.uz, cz = R.s * R.uz + R.t * R.ux, L = Math.max(R.l, R.w), W = Math.min(R.l, R.w), y = y0 + 0.012;
    if (L < 14 || W < 9) continue;
    const at = (s, t) => [cx + ax * s + bx * t, y, cz + az * s + bz * t];
    let clear = true; for (const k of [[0, 0], [0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) { const P = at(k[0] * L, k[1] * W); if (!inWorld(P[0], P[2]) || onB(P[0], P[2]) || jn[cellOf(P[0], P[2])]) { clear = false; break; }
      for (const d of drawn) { const ex = P[0] - d[0], ez = P[2] - d[1]; if (Math.abs(ex * d[2] + ez * d[3]) <= d[4] && Math.abs(ez * d[2] - ex * d[3]) <= d[5]) { clear = false; break; } } if (!clear) break; }
    if (!clear) continue; drawn.push([cx, cz, ax, az, L / 2, W / 2]);
    const seg = (s0, t0, s1, t1, w) => { const d = hyp(s1 - s0, t1 - t0) || 1, es = (s1 - s0) / d * w / 2, et = (t1 - t0) / d * w / 2; s0 -= es; t0 -= et; s1 += es; t1 += et; B.mark.face(at(s0 - et, t0 + es), at(s1 - et, t1 + es), at(s1 + et, t1 - es), at(s0 + et, t0 - es), cWhite); };
    const box = (s0, t0, s1, t1, w) => { seg(s0, t0, s1, t0, w); seg(s1, t0, s1, t1, w); seg(s1, t1, s0, t1, w); seg(s0, t1, s0, t0, w); };
    const arc = (cs, ct, r, a0, a1, w) => { const m = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r / 0.9)); for (let k = 0; k < m; k++) { const u = lerp(a0, a1, k / m), v = lerp(a0, a1, (k + 1) / m); seg(cs + Math.cos(u) * r, ct + Math.sin(u) * r, cs + Math.cos(v) * r, ct + Math.sin(v) * r, w); } };
    if (L >= 22 && L <= 26 && W >= 10 && W <= 13.5) {            // 網球場 23.77 × 10.97
      const a = L / 2 - 0.1, b = W / 2 - 0.1, sg = b * 0.75, sv = a * 0.538, w = 0.1; box(-a, -b, a, b, w); seg(-a, sg, a, sg, w); seg(-a, -sg, a, -sg, w); seg(sv, -sg, sv, sg, w); seg(-sv, -sg, -sv, sg, w); seg(-sv, 0, sv, 0, w);
    } else if (L >= 26 && L <= 30.5 && W >= 13.5 && W <= 16.5) {            // 籃球場 28 × 15
      const a = L / 2 - 0.1, b = W / 2 - 0.1, k = L / 28, w = 0.1, r3 = 6.75 * k, t3 = b - 0.9 * k, a3 = Math.asin(Math.min(1, t3 / r3)); box(-a, -b, a, b, w); seg(0, -b, 0, b, w); arc(0, 0, 1.8 * k, 0, TAU, w);
      for (const e of [-1, 1]) { const f = e * (a - 5.8 * k), h = e * (a - 1.575 * k), d = e > 0 ? Math.PI : 0; seg(e * a, -2.45 * k, f, -2.45 * k, w); seg(f, -2.45 * k, f, 2.45 * k, w); seg(f, 2.45 * k, e * a, 2.45 * k, w); arc(f, 0, 1.8 * k, d - Math.PI / 2, d + Math.PI / 2, w);
        arc(h, 0, r3, d - a3, d + a3, w); seg(e * a, t3, h - e * Math.cos(a3) * r3, t3, w); seg(e * a, -t3, h - e * Math.cos(a3) * r3, -t3, w); }
    } else if (L >= 55 && W >= 30 && L / W >= 1.15 && L / W <= 2.2) {            // 足球場：比例照標準場，按實際大小縮放
      const m = clamp(W * 0.04, 1, 2.5), a = L / 2 - m, b = W / 2 - m, w = 0.14, pd = Math.min(16.5, a * 0.34), pw = Math.min(20.15, b * 0.62), gd = pd / 3, gw = pw * 0.45; box(-a, -b, a, b, w); seg(0, -b, 0, b, w); arc(0, 0, Math.min(9.15, b * 0.36), 0, TAU, w);
      for (const e of [-1, 1]) { seg(e * a, -pw, e * (a - pd), -pw, w); seg(e * (a - pd), -pw, e * (a - pd), pw, w); seg(e * (a - pd), pw, e * a, pw, w); seg(e * a, -gw, e * (a - gd), -gw, w); seg(e * (a - gd), -gw, e * (a - gd), gw, w); seg(e * (a - gd), gw, e * a, gw, w); }
      if (L >= 80) { const nb = Math.max(6, Math.round(a / 3)), bw = 2 * a / nb; for (let k = 0; k < nb; k += 2) { const s0 = -a + k * bw, s1 = s0 + bw; for (const v of [[s0, -b], [s1, -b], [s1, b], [s0, -b], [s1, b], [s0, b]]) { const P = at(v[0], v[1]); skP.push(P[0], P[1], P[2]); skC.push(0.02, 0.1, 0.02, 0.17); } } }
    } else { const a = L / 2 - 0.5, b = W / 2 - 0.5; box(-a, -b, a, b, 0.1); seg(0, -b, 0, b, 0.1); }
  }
  let jid = 0, jhw = 0, xg = null;
  const gone = (cx, cz, ux, uz) => onB(cx, cz) || onB(cx - uz * jhw, cz + ux * jhw) || onB(cx + uz * jhw, cz - ux * jhw) || (xg !== null && xg.has(Math.floor(cz) * WD.GW + Math.floor(cx)));          // 這一段路的中線或任何一邊落在樓宇／梯級裡
  const cutR = (x, z, ux, uz, cx, cz) => gone(cx, cz, ux, uz);
  const cut = (x, z, ux, uz, cx, cz) => { if (gone(cx, cz, ux, uz)) return true; const ix = Math.floor(x), iz = Math.floor(z); if (ix < 0 || iz < 0 || ix >= WD.GW || iz >= WD.GH) return false; const c = iz * WD.GW + ix, o = jn[c]; return o === 255 || (o !== 0 && o !== jid && Math.abs(ux * jdz[c] - uz * jdx[c]) > 0.42); };
  /* 路面：同一條街同一個深淺。兩條路在路口疊在一起時，後畫的蓋住先畫的——先畫行人路和小路，最後畫幹道，
     所以幹道的路面在路口不會被橫街切斷。（深淺的隨機數按路在地圖資料裡的次序逐條抽，與繪畫的先後無關。） */
  const shadeOf = {}, keyOf = M.roads.map((r, ri) => r.n >= 0 ? 'n' + r.n : 'i' + ri);
  M.roads.forEach((r, ri) => { const rv = rng(); if (shadeOf[keyOf[ri]] === undefined) shadeOf[keyOf[ri]] = 0.94 + 0.1 * rv; });
  const rank = r => r.c === 'D' ? 0 : r.c === 'V' ? 1 : (r.c === 'M' || r.c === 'T') ? 3 : 2;
  M.roads.map((r, ri) => ri).sort((p, q) => rank(M.roads[p]) - rank(M.roads[q]) || p - q).forEach(ri => { const r = M.roads[ri];
    const pts = resample(toPts(r.p), M.terr ? 5 : 30), w = r.w, cum = polyLen(pts), L = cum[cum.length - 1]; jid = (ri % 250) + 1; jhw = w / 2 + 0.25; xg = null;
    const col = lin(r.c === 'M' || r.c === 'T' ? COL.asphaltM : r.c === 'D' ? COL.ped : COL.asphalt), key = keyOf[ri];
    /* 被樓宇／梯級截斷之後，剩下短過 9 米的零碎路面也不要（否則樓腳會留下一小塊孤零零的柏油） */
    { const fl = []; for (let q = 0; q <= L; q += 1) { const P = polyAt(pts, cum, q); fl.push(gone(P.x, P.z, P.dx, P.dz) ? 1 : 0); }
      if (fl.indexOf(1) >= 0) { const extra = new Set(); let i = 0;
        while (i < fl.length) { if (fl[i]) { i++; continue; } let j = i; while (j < fl.length && !fl[j]) j++;
          if (j - i < 9 && (i > 0 || j < fl.length)) for (let k = i; k < j; k++) { const P = polyAt(pts, cum, k); for (const o of [0, -0.5, 0.5]) extra.add(Math.floor(P.z + P.dz * o) * WD.GW + Math.floor(P.x + P.dx * o)); }
          i = j; }
        if (extra.size) xg = extra; } }
    if (!urban && r.c !== 'M' && r.c !== 'T') ribbon(B.flat, pts, 0, w + 3.4, (x, z) => yT(x, z) + LY.a, lin(COL.concrete));
    ribbonCut(B.road, pts, 0, w, yRoad, shade(col, shadeOf[key]), cutR);
    if (r.c === 'D') return;
    if (urban) { ribbonCut(B.mark, pts, w / 2 + 0.1, 0.2, yMark, cKerb, cut); ribbonCut(B.mark, pts, -w / 2 - 0.1, 0.2, yMark, cKerb, cut); }
    if (r.c === 'M' || r.c === 'T') { ribbonCut(B.mark, pts, w / 2 - 0.35, 0.14, yMark, cWhite, cut); ribbonCut(B.mark, pts, -w / 2 + 0.35, 0.14, yMark, cWhite, cut); }
    else if (r.c !== 'V' && w >= 5) { ribbonCut(B.mark, pts, w / 2 - 0.42, 0.26, yMark, cYellow, cut); ribbonCut(B.mark, pts, -w / 2 + 0.42, 0.26, yMark, cYellow, cut); }
    if (r.c === 'V') return;
    if (!r.o && w >= 5.5) { if (w >= 11) { ribbonCut(B.mark, pts, 0.16, 0.12, yMark, cWhite, cut); ribbonCut(B.mark, pts, -0.16, 0.12, yMark, cWhite, cut); } else dashes(B.mark, pts, 0, 0.14, 2, 4, yMark, cWhite, 1.5, undefined, cut); }
    const lanes = r.o ? Math.max(1, r.l || Math.round(w / 3.4)) : (w >= 11 ? Math.round(w / 3.4) : 0);
    for (let k = 1; k < lanes; k++) { const off = -w / 2 + 0.3 + k * (w - 0.6) / lanes; if (Math.abs(off) > 0.5 || r.o) dashes(B.mark, pts, off, 0.13, 3, 6, yMark, cWhite, 2, undefined, cut); }
    if (urban && L > 44 && w >= 5 && w <= 15 && r.c !== 'M' && r.c !== 'T') for (const s of [5, L - 8])        // 行人過路處
      for (let o = -w / 2 + 0.5; o < w / 2 - 0.5; o += 1.0) dashes(B.mark, pts, o, 0.5, 3, 99, yMark, cWhite, s, s + 3.01, cut);
  });

  const poles = [], pmesh = [null, null, null];                // 柱的碰撞（見 10_world.js 的 polesBuild）：樹幹、街燈，還有架空電纜的柱和樓底的柱（撞不倒，編號 -1＝沒有自己的實例）
  /* (x, z) 四周 r 米之內，高度 y0…y1 之間有沒有橋面 */
  const deckOver = (x, z, r, y0, y1) => { for (const d of M.decks) { const p = d.p, hw = d.w / 2 + r; for (let i = 0; i + 5 < p.length; i += 3) { const ax = p[i], az = p[i + 1], dx = p[i + 3] - ax, dz = p[i + 4] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (hyp(x - ax - dx * t, z - az - dz * t) < hw) { const h = p[i + 2] + (p[i + 5] - p[i + 2]) * t; if (h > y0 && h < y1) return true; } } } return false; };
  /* -- 鐵路 -- */
  for (const r of M.rail) {
    const pts = resample(toPts(r), 6);
    ribbon(B.flat, pts, 0, 3.8, (x, z) => yT(x, z) + LY.a + 0.01, lin(COL.ballast));
    ribbon(B.mark, pts, 0.72, 0.12, (x, z) => yT(x, z) + LY.m + 0.005, lin(COL.rail)); ribbon(B.mark, pts, -0.72, 0.12, (x, z) => yT(x, z) + LY.m + 0.005, lin(COL.rail));
    const cum = polyLen(pts), L = cum[cum.length - 1];
    for (let s = 12; s < L; s += 46) { const P = polyAt(pts, cum, s), x = P.x - P.dz * 2.6, z = P.z + P.dx * 2.6, y = yT(x, z); if (deckOver(x, z, 1.6, y + 1.5, y + 8.2)) continue;          /* 電纜柱：頭頂有橋的位置不立（柱比橋面高，會穿出橋面） */
      B.plain.box(x, y + 3.6, z, 0.26, 7.2, 0.26, 0, lin(0x8a8f92)); poles.push([x, y, z, 0.15, 7.2, 0, -1, 0, 1]); B.plain.box(P.x - P.dz * 1.2, y + 6.6, P.z + P.dx * 1.2, 2.9, 0.12, 0.12, Math.atan2(P.dx, -P.dz) + Math.PI / 2, lin(0x8a8f92)); }
  }

  /* -- 電車路軌：嵌在路面的兩條鋼軌 -- */
  for (const r of M.tram) { const pts = resample(toPts(r), 6); for (const o of [0.53, -0.53]) ribbon(B.mark, pts, o, 0.1, (x, z) => yT(x, z) + LY.m + 0.006, lin(COL.rail)); }

  /* -- 平台（理大紅磚平台等）與梯級 -- */
  for (const p of M.platforms) {
    const pts = ringCCW(p.p), brick = p.s === 'brick';
    (brick ? B.brickwall : B.plain).walls(pts, 0, p.h, brick ? [1, 1, 1] : lin(COL.concrete), 3.2, 3.2);
    B.plain.cap(pts, p.h + 0.01, lin(brick ? COL.brickTop : 0xc4c1b8));
  }
  for (const s of M.stairs) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L = hyp(dx, dz), n = stairN(s), yaw = Math.atan2(-dz, dx), col = lin(s.s === 'brick' ? 0x9c4e37 : COL.concrete), col2 = shade(col, 1.14);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, top = s.h0 + (s.h1 - s.h0) * (k + 1) / n; B.plain.box(s.a[0] + dx * t, top / 2, s.a[1] + dz * t, L / n + 0.02, top, s.w, yaw, col, col2); }
  }

  /* 牆腳的暗邊：沿樓宇輪廓向外一圈，由牆邊最暗漸變到透明——樓看起來是站在地上的。只做落在地面的樓（平台上的、架空的不做）；
     有地形的地圖，長的牆每四米切一段，跟着地面起伏 */
  const skirt = (pts) => { const n = pts.length, W2 = 2.3, A = 0.38; let ar = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; } const sg = ar > 0 ? 1 : -1, out = [];
    for (let i = 0; i < n; i++) { const p = pts[(i + n - 1) % n], c = pts[i], q = pts[(i + 1) % n]; let ax = c[1] - p[1], az = p[0] - c[0], bx = q[1] - c[1], bz = c[0] - q[0]; const al = hyp(ax, az) || 1, bl = hyp(bx, bz) || 1; ax *= sg / al; az *= sg / al; bx *= sg / bl; bz *= sg / bl;
      let mx = ax + bx, mz = az + bz; const ml = hyp(mx, mz); if (ml < 0.2) { mx = bx; mz = bz; } else { mx /= ml; mz /= ml; } const k = W2 / Math.max(0.5, mx * bx + mz * bz); out.push([c[0] + mx * k, c[1] + mz * k]); }
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], oa = out[i], ob = out[(i + 1) % n], m = M.terr ? Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 4)) : 1;
      for (let s = 0; s < m; s++) { const t0 = s / m, t1 = (s + 1) / m, q = [[lerp(a[0], b[0], t0), lerp(a[1], b[1], t0), A], [lerp(a[0], b[0], t1), lerp(a[1], b[1], t1), A], [lerp(oa[0], ob[0], t1), lerp(oa[1], ob[1], t1), 0], [lerp(oa[0], ob[0], t0), lerp(oa[1], ob[1], t0), 0]];
        for (const v of [0, 1, 2, 0, 2, 3]) { skP.push(q[v][0], skY(q[v][0], q[v][1]), q[v][1]); skC.push(0, 0, 0, q[v][2]); } } } };
  /* -- 建築 -- */
  const lamps = [];
  for (const b of M.blds) {
    const pts = ringCCW(b.p), y0 = b.b + b.s, y1 = b.b + b.h, kind = PAL[b.k] ? b.k : 'office', pal = PAL[kind];
    const tint = lin(pal[(rng() * pal.length) | 0]), area = polyArea(pts);
    if (HAND[b.c] !== 2) addSlabPoly(pts, y0, y1);
    if (HAND[b.c]) continue;
    const bt = bk(kind), fl = kind === 'glass' || kind === 'glassdark' ? 3.6 : kind === 'shed' ? 4 : 3.2;
    bt.walls(pts, y0, y1, tint, kind === 'office' ? 4.2 : 3.4, fl); if (!b.s && (M.terr || b.b < 0.5)) skirt(pts);
    B.plain.cap(pts, y1, shade(lin(kind === 'brick' ? 0x8f6a58 : kind === 'site' ? 0x8f948f : 0xa9a7a0), 0.85 + 0.25 * rng()));
    if (b.s > 0) {                                   // 架空樓層：樓底 + 圓形紅磚樓梯塔
      B.plain.cap(pts, y0, lin(0x8c7466), true);
      let fa = 0, fb = 0, best = -1; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const d = hyp(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (d > best) { best = d; fa = i; fb = j; } }
      const cc = polyCentroid(pts);
      for (const q of [pts[fa], pts[fb]]) { const x = lerp(q[0], cc[0], 0.16), z = lerp(q[1], cc[1], 0.16), r = clamp(Math.sqrt(area) * 0.11, 3.2, 5);
        B.brickwall.cyl(x, b.b, z, r, b.h + 3.5, 10, [1, 1, 1], lin(0x7d5a4b)); addSlabCircle(x, z, r, b.b, y1 + 3.5, 10); }
      for (const q of pts) { const x = lerp(q[0], cc[0], 0.08), z = lerp(q[1], cc[1], 0.08); B.plain.box(x, b.b + b.s / 2, z, 0.9, b.s, 0.9, 0, lin(0x9c4e37)); addSolid(boxPts(x, z, 0.9, 0.9, 0), b.b, y0); poles.push([x, b.b, z, 0.5, b.s, 0, -1, 0, 1]); }           // 樓底的方柱：擋子彈（外形），人碰到會被帶到旁邊（柱）
    }
    if (kind === 'site') {                           // 興建中：竹棚 + 塔式起重機
      const cc = polyCentroid(pts); B.plain.box(cc[0], y1 + 14, cc[1], 1.2, 28, 1.2, 0, lin(0xe2b22e)); B.plain.box(cc[0] + 9, y1 + 27, cc[1], 34, 1.0, 1.0, 0.5, lin(0xe2b22e)); B.plain.box(cc[0] - 5, y1 + 28.4, cc[1] + 2.6, 3, 2.2, 2.4, 0.5, lin(0xd0d0cc));
    }
    if (area > 160 && kind !== 'site') {             // 天台雜物：水缸、機房（橋底的矮樓，會頂到橋底的不放）
      const cc = polyCentroid(pts), n = Math.min(3, 1 + (area / 500 | 0));
      for (let k = 0; k < n; k++) { const x = cc[0] + (rng() - 0.5) * Math.sqrt(area) * 0.4, z = cc[1] + (rng() - 0.5) * Math.sqrt(area) * 0.4; if (!inPoly(x, z, pts)) continue; const s = 2.5 + rng() * 3.5, hh = 1.6 + rng() * 2.4, sd = s * (0.6 + rng() * 0.6), ya = rng() * 3, col = lin(rng() > 0.5 ? 0xc9c7c0 : 0x8e9aa2); if (!deckOver(x, z, s * 0.7, y1 - 0.5, y1 + hh + 0.7)) B.plain.box(x, y1 + hh / 2, z, s, hh, sd, ya, col); }
    }
    /* 街舖：地面層玻璃、招牌帶、伸出街道的直招牌 */
    if ((M.id === 'tst' || (M.id === 'cwb' && b.n < 0) || (M.id === 'polyu' && (kind === 'res' || kind === 'tong'))) && b.s === 0 && (kind === 'res' || kind === 'tong' || kind === 'office' || kind === 'glass')) {
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k], c = pts[(k + 1) % pts.length], L = hyp(c[0] - a[0], c[1] - a[1]); if (L < 5.5) continue;
        const dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L, nx = dz, nz = -dx;
        const mx = (a[0] + c[0]) / 2 + nx * 1.6, mz = (a[1] + c[1]) / 2 + nz * 1.6; if (inWorld(mx, mz) && WD.hi[cellOf(mx, mz)] > 2) continue;     // 貼著另一幢樓的牆不用做
        const o = 0.07, a0 = [a[0] + dx * 0.4 + nx * o, a[1] + dz * 0.4 + nz * o], c0 = [c[0] - dx * 0.4 + nx * o, c[1] - dz * 0.4 + nz * o];
        B.plain.face([c0[0], 0.1, c0[1]], [a0[0], 0.1, a0[1]], [a0[0], 3.1, a0[1]], [c0[0], 3.1, c0[1]], lin(0x27313a));
        const sc = lin(SIGN_PAL[(rng() * 6) | 0]);
        B.plain.face([c0[0] + nx * 0.1, 3.15, c0[1] + nz * 0.1], [a0[0] + nx * 0.1, 3.15, a0[1] + nz * 0.1], [a0[0] + nx * 0.1, 4.05, a0[1] + nz * 0.1], [c0[0] + nx * 0.1, 4.05, c0[1] + nz * 0.1], sc);
        for (let s = 3 + rng() * 6; s < L - 2; s += 9 + rng() * 14) {
          if (rng() < 0.45) continue;
          const px = a[0] + dx * s, pz = a[1] + dz * s, out = 1.3 + rng() * 1.5, hh = 2.6 + rng() * 3.2, yb = 4.6 + rng() * 4.5, cell = (rng() * 16) | 0, u0 = (cell % 8) / 8, v0 = 1 - ((cell / 8 | 0) + 1) / 2;
          const p0 = [px + nx * 0.3, yb, pz + nz * 0.3], p1 = [px + nx * (0.3 + out), yb, pz + nz * (0.3 + out)];
          const uv = [u0, v0, u0 + 0.125, v0, u0 + 0.125, v0 + 0.5, u0, v0 + 0.5];             // 正反兩面各畫一次，背面的字才不會左右倒轉
          B.sign.face(p0, p1, [p1[0], yb + hh, p1[2]], [p0[0], yb + hh, p0[2]], [1, 1, 1], uv); B.sign.face(p1, p0, [p0[0], yb + hh, p0[2]], [p1[0], yb + hh, p1[2]], [1, 1, 1], uv);
        }
      }
    }
  }

  /* -- 高架：行人天橋、行車天橋（可行走，有碰撞） -- */
  /* 可以走的橋（M.decks）：一條橋接到另一條橋的橋面上，那一段護欄不立（否則接駁的位置會被護欄封住）。onDeck：(x, z) 高度 h 是不是在別的橋的橋面上，或者離它的邊不到 m 米；
     e＝把別的橋的兩端各當作長了 e 米（兩條橋的橋頭之間隔着一道縫，或者拐了彎，橋頭外面的一小塊不在任何一條橋的橋面上） */
  /* 橋在急彎（折角超過 105 度）斷成兩條：斜接的截面到了這個角度要截短（見 crossSections），彎位外側的橋面會缺一角。斷開之後兩個橋頭各自封口、互相接駁（見 deckEnd） */
  const DK = [];
  for (const d of M.decks) { const p = d.p; let s = 0;
    for (let i = 3; i + 5 < p.length; i += 3) { const ax = p[i] - p[i - 3], az = p[i + 1] - p[i - 2], bx = p[i + 3] - p[i], bz = p[i + 4] - p[i + 1]; if ((ax * bx + az * bz) / ((hyp(ax, az) || 1) * (hyp(bx, bz) || 1)) > -0.26) continue; DK.push(Object.assign({}, d, { p: p.slice(s, i + 3) })); s = i; }
    DK.push(s ? Object.assign({}, d, { p: p.slice(s) }) : d); }
  const walk = DK.map(d => ({ pts: resample(toPts(d.p, 3), 4), hw: d.w / 2, f: !!d.f, loop: false, tv: null })); let met = null;          // met＝onDeck 剛找到的那條橋
  /* tv＝每一點拐彎的半角正切。每一段橋面的範圍是一個長方形，拐角外側兩段之間留下一條楔形的縫——梯頂或者另一條橋的橋頭剛好對着拐角的話，會被當成沒有接上。
     onDeck 把每一段向兩頭各放寬 tv ×（半闊＋容許），縫就蓋住了。loop＝首尾相接的橋（圓形天橋）：接口也是一個拐角 */
  for (const w of walk) { const P = w.pts, n = P.length, tv = w.tv = new Float32Array(n), bend = (a, b, c) => { const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; return Math.min(1.3, Math.tan(Math.atan2(Math.abs(ux * vz - uz * vx), ux * vx + uz * vz) / 2)); };
    for (let i = 1; i + 1 < n; i++) tv[i] = bend(P[i - 1], P[i], P[i + 1]);
    if (n > 4 && hyp(P[0][0] - P[n - 1][0], P[0][1] - P[n - 1][1]) < 0.05 && Math.abs(P[0][2] - P[n - 1][2]) < 0.05) { w.loop = true; tv[0] = tv[n - 1] = bend(P[n - 2], P[0], P[1]); } }
  /* 橋面的每一段按 32 米的方格分好（橋多的地圖有幾千段），查的時候只看 (x, z) 所在的一格 */
  const dkey = (x, z) => (Math.floor(z / 32) + 8) * 512 + Math.floor(x / 32) + 8, dkg = new Map();
  for (const w of walk) for (let i = 0; i + 1 < w.pts.length; i++) { const a = w.pts[i], b = w.pts[i + 1], R = w.hw + 10;
    for (let gz = Math.floor((Math.min(a[1], b[1]) - R) / 32); gz <= Math.floor((Math.max(a[1], b[1]) + R) / 32); gz++) for (let gx = Math.floor((Math.min(a[0], b[0]) - R) / 32); gx <= Math.floor((Math.max(a[0], b[0]) + R) / 32); gx++) { const k = (gz + 8) * 512 + gx + 8; let L = dkg.get(k); if (!L) dkg.set(k, L = []); L.push(w, i); } }
  const onDeck = (x, z, h, self, m, e) => { const L = dkg.get(dkey(x, z)); if (!L) return false;
    for (let j = 0; j < L.length; j += 2) { const w = L[j]; if (w === self) continue; const P = w.pts, n = P.length, i = L[j + 1], a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2, te = e ? e / Math.sqrt(l2) : 0, tw = (w.hw + m) / Math.sqrt(l2);
      if (t >= (i === 0 ? -te : 0) - w.tv[i] * tw && t <= (i === n - 2 ? 1 + te : 1) + w.tv[i + 1] * tw && Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / Math.sqrt(l2) < w.hw + m && Math.abs(a[2] + (b[2] - a[2]) * clamp(t, 0, 1) - h) < 0.6) { met = w; return true; } }
    return false; };
  /* 橋 w 在 (x, z) 的橋面高度（取最近的一段）；和 h 差得遠就當作沒有，回傳 h */
  const deckH = (w, x, z, h) => { const P = w.pts; let bd = 1e9, bh = h; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = hyp(x - a[0] - dx * t, z - a[1] - dz * t); if (e < bd) { bd = e; bh = a[2] + (b[2] - a[2]) * t; } } return Math.abs(bh - h) < 0.9 ? bh : h; };
  /* (x, z) 四周 m 米之內有沒有另一條橋的橋面在高度 h 之下（由上面跨過它）：橋墩不可以立在那裡 */
  const deckBelow = (x, z, h, self, m) => { const L = dkg.get(dkey(x, z)); if (!L) return false;
    for (let j = 0; j < L.length; j += 2) { const w = L[j]; if (w === self) continue; const a = w.pts[L[j + 1]], b = w.pts[L[j + 1] + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2;
      if (t >= 0 && t <= 1 && Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / Math.sqrt(l2) < w.hw + m && a[2] + (b[2] - a[2]) * t < h - 0.6) return true; }
    return false; };
  /* 橋頭（A、C＝橋面盡頭的兩個角，ux、uz＝向外的方向；self＝這條橋；fwd＝是橋尾那一端；top、col＝橋面和護欄的顏色；fill＝橋底封到地面）。
     落到地面、平台或梯級的：向外伸出 1.1 米薄薄的一塊（只有碰撞），接得上。
     懸空的：逐段看——外面接着另一條橋（或者它的橋頭，中間隔着一道縫）的，伸出一塊橋面把縫蓋住，伸到碰到那條橋為止；其餘的立一段護欄封住（伸進樓宇的不用）。
     伸出去的橋面比橋面低兩厘米（和另一條橋重疊的部分不會閃爍）；它的側面如果露在外面，補一段護欄和裙板。兩條橋都是橋底封到地面的，中間這一塊同樣是實心的，裙板一直到地。 */
  const deckEnd = (A, C, ux, uz, self, ph, col, fwd, top, fill) => { const h = A[1], ext = (P, Q, L, f, h1) => addDeckShape([[P[0], P[2]], [P[0] + ux * L, P[2] + uz * L], [Q[0] + ux * L, Q[2] + uz * L], [Q[0], Q[2]]], h, h1, f);
    { const g = yT((A[0] + C[0]) / 2, (A[2] + C[2]) / 2);            /* 橋尾差不多貼地：再伸 1.1 米斜到地面（橋尾高出地面一兩個拳頭的話，這一小塊就是它的斜口，畫面和碰撞一樣） */
      if (h - g <= 0.6) { ext(A, C, 1.1, 0, g); if (h - g > 0.05) { const A1 = [A[0] + ux * 1.1, g + 0.03, A[2] + uz * 1.1], C1 = [C[0] + ux * 1.1, g + 0.03, C[2] + uz * 1.1]; if (fwd) B.plain.face(A, A1, C1, C, top); else B.plain.face(A1, A, C, C1, top); } return; } }
    const W = hyp(C[0] - A[0], C[2] - A[2]), m = Math.max(1, Math.ceil(W / 1.3)), yaw = Math.atan2(-(C[2] - A[2]), C[0] - A[0]), e = Math.max(2.2, W / 2 + 0.6), J = [], JF = [], at = k => [lerp(A[0], C[0], k / m), h, lerp(A[2], C[2], k / m)];
    for (let k = 0; k < m; k++) { const P = at(k), Q = at(k + 1), mx = (P[0] + Q[0]) / 2, mz = (P[2] + Q[2]) / 2; J[k] = 0;
      if (onDeck(mx + ux * 0.5, mz + uz * 0.5, h, self, 1, e)) { let L = 1.1; JF[k] = fill && met.f; for (let d = 0.25; d <= e; d += 0.25) if (onDeck(mx + ux * d, mz + uz * d, h, self, 0.05)) { L = Math.max(1.1, d + 0.3); break; }
        const h1 = deckH(met, mx + ux * L, mz + uz * L, h);            /* 接過去的那條橋在那一頭的高度：對面是引橋的話，這一塊跟着它斜下去，不會在坡頂多出一級 */
        J[k] = L; ext(P, Q, L, JF[k], h1); const y = h - 0.02, y1 = h1 - 0.02, P1 = [P[0] + ux * L, y1, P[2] + uz * L], Q1 = [Q[0] + ux * L, y1, Q[2] + uz * L], P0 = [P[0], y, P[2]], Q0 = [Q[0], y, Q[2]];
        if (fwd) B.plain.face(P0, P1, Q1, Q0, top); else B.plain.face(P1, P0, Q0, Q1, top); continue; }
      const ox = mx + ux * 0.4, oz = mz + uz * 0.4; if (inWorld(ox, oz) && bm[cellOf(ox, oz)]) continue;
      B.plain.box(mx - ux * 0.11, h + ph / 2, mz - uz * 0.11, W / m, ph, 0.22, yaw, col);
      addRail([[P[0] + ux * 0.15, P[2] + uz * 0.15], [Q[0] + ux * 0.15, Q[2] + uz * 0.15], [Q[0] - ux * 0.22, Q[2] - uz * 0.22], [P[0] - ux * 0.22, P[2] - uz * 0.22]], ph, false, P[0], P[2], h, Q[0], Q[2], h); }
    const sx = (C[0] - A[0]) / W, sz = (C[2] - A[2]) / W, yu = Math.atan2(-uz, ux);
    for (let k = 0; k < m; k++) { if (!J[k]) continue;
      for (const sd of [-1, 1]) { const kk = k + sd, s0 = kk >= 0 && kk < m ? J[kk] : 0; if (s0 >= J[k] - 0.01) continue;
        const E = at(sd < 0 ? k : k + 1), cx = E[0] + ux * (s0 + J[k]) / 2, cz = E[2] + uz * (s0 + J[k]) / 2, len = J[k] - s0; if (onDeck(cx + sx * sd * 0.4, cz + sz * sd * 0.4, h, self, 0.05)) continue;
        const g = JF[k] ? h - yT(cx, cz) + 0.05 : 0.7, bx = cx - sx * sd * 0.11, bz = cz - sz * sd * 0.11;
        B.plain.box(bx, h + ph / 2, bz, len, ph, 0.22, yu, col); B.plain.box(bx, h - g / 2, bz, len, g, 0.22, yu, col);
        const a0 = [E[0] + ux * s0, E[2] + uz * s0], a1 = [E[0] + ux * J[k], E[2] + uz * J[k]];
        addRail([[a0[0] + sx * sd * 0.15, a0[1] + sz * sd * 0.15], [a1[0] + sx * sd * 0.15, a1[1] + sz * sd * 0.15], [a1[0] - sx * sd * 0.22, a1[1] - sz * sd * 0.22], [a0[0] - sx * sd * 0.22, a0[1] - sz * sd * 0.22]], ph, false, a0[0], a0[1], h, a1[0], a1[1], h); } } };
  /* 一條橋：畫出來，並且登記碰撞（外形照畫出來的一段段四邊形）。self＝這條橋在 walk 裡的記錄。
     橋底封到地面的有兩種：整條橋（d.f：引橋、梯級）；只有落地的最後一段（wallDeck：金鐘的連儂牆是一座實心的梯台，見 12_props.js）。
     d.s＝梯級：斜的一段畫成一級級（每級高三十厘米左右），每一級的面各自登記，腳踏的高度和畫面一樣 */
  const wallDeck = lennonDeck(M);
  const deckMesh = (d, self) => {
    const road = !!d.r, pts = self.pts, n = pts.length, hw = d.w / 2, top = lin(d.b ? COL.burnt : road ? COL.asphalt : COL.deck), side = lin(d.b ? 0x2c2925 : COL.parapet);
    const loop = self.loop;          // 首尾相接的橋（圓形天橋）：沒有橋頭，接口的截面照樣斜接
    const cs = loop ? crossSections([pts[n - 2], ...pts, pts[1]]).slice(1, n + 1) : crossSections(pts);
    const m = d.p.length, tail = d === wallDeck ? Math.max(1, Math.ceil(hyp(d.p[m - 3] - d.p[m - 6], d.p[m - 2] - d.p[m - 5]) / 4)) : 0, mix = (A, C, t) => [lerp(A[0], C[0], t), lerp(A[1], C[1], t), lerp(A[2], C[2], t)];
    for (let i = 0; i < n - 1; i++) {
      const p = pts[i], q = pts[i + 1], a = cs[i], c = cs[i + 1], F = d.f || i >= n - 1 - tail, sl = hyp(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / sl, uz = (q[1] - p[1]) / sl;
      const L0 = [p[0] + a[0] * hw, p[2], p[1] + a[1] * hw], R0 = [p[0] - a[0] * hw, p[2], p[1] - a[1] * hw], L1 = [q[0] + c[0] * hw, q[2], q[1] + c[1] * hw], R1 = [q[0] - c[0] * hw, q[2], q[1] - c[1] * hw];
      const dn = (P, k) => [P[0], F ? yT(P[0], P[2]) - 0.05 : P[1] - k, P[2]], st = d.s && F && Math.abs(q[2] - p[2]) > 0.2 * sl ? Math.max(1, Math.round(Math.abs(q[2] - p[2]) / 0.31)) : 0;
      if (st) { const rise = (q[2] - p[2]) / st, c1 = lin(COL.concrete), c2 = shade(c1, 1.14);
        for (let k = 0; k < st; k++) { const y = p[2] + rise * (rise > 0 ? k + 1 : k), l0 = mix(L0, L1, k / st), l1 = mix(L0, L1, (k + 1) / st), r0 = mix(R0, R1, k / st), r1 = mix(R0, R1, (k + 1) / st), lw = P => [P[0], y - Math.abs(rise), P[2]]; l0[1] = l1[1] = r0[1] = r1[1] = y;          // 每一級的面在較高的那一端的高度
          addDeckShape([[l0[0], l0[2]], [l1[0], l1[2]], [r1[0], r1[2]], [r0[0], r0[2]]], y, y, 1);
          B.plain.face(l0, l1, r1, r0, k & 1 ? c2 : c1); B.plain.face(l1, l0, dn(l0, 0), dn(l1, 0), side); B.plain.face(r0, r1, dn(r1, 0), dn(r0, 0), side);
          if (rise < 0) B.plain.face(r1, l1, lw(l1), lw(r1), c2); else B.plain.face(l0, r0, lw(r0), lw(l0), c2); } }
      else addDeckShape([[L0[0], L0[2]], [L1[0], L1[2]], [R1[0], R1[2]], [R0[0], R0[2]]], p[2], q[2], F);
      if (i === 0 && !loop) deckEnd(L0, R0, -ux, -uz, self, road ? 0.9 : 1.1, side, false, top, F); if (i === n - 2 && !d.s && !loop) deckEnd(L1, R1, ux, uz, self, road ? 0.9 : 1.1, side, true, top, F);          // 梯級的最後一段是梯腳的矮平台：到平台邊為止，踏下去就是地面
      if (Math.max(p[2], q[2]) < 0.12) continue;
      if (!st) { B.plain.face(L0, L1, R1, R0, top);
        B.plain.face(L1, L0, dn(L0, 0.7), dn(L1, 0.7), side); B.plain.face(R0, R1, dn(R1, 0.7), dn(R0, 0.7), side);
        if (!F) B.plain.face(dn(L0, 0.7), dn(R0, 0.7), dn(R1, 0.7), dn(L1, 0.7), shade(side, 0.7)); }
      if (i === 0 && !loop && p[2] - yT(p[0], p[1]) > 0.6) B.plain.face(L0, R0, dn(R0, 0.7), dn(L0, 0.7), side);                      // 兩端離地的話，封上橋頭的斷面
      if (i === n - 2 && !loop && q[2] - yT(q[0], q[1]) > (d.s ? 0.05 : 0.6)) B.plain.face(R1, L1, dn(L1, 0.7), dn(R1, 0.7), side);
      /* 護欄：厚 0.22 米，貼着橋邊向內。逐段（一米多一段）看：外面（0.4 米）是另一條橋的橋面的不立；沿橋邊前後一米之內有這種開口的，行車橋整段不立（匝道分岔的夾角留空），行人橋只剪到離開口 0.3 米（接駁位的轉角不留缺口）；
         梯級離地不到一步高的梯腳不立（人和 AI 可以由旁邊踏上去，不用繞到梯腳的盡頭）；
         相連的幾段合成一塊，登記成欄杆（碰撞向橋外多算 0.15 米，人不會一步跨過去）。
         不立護欄、旁邊就是另一條橋的那幾段，向外補一條橋面（比橋面低兩厘米）把兩條橋之間的縫蓋住：並排的兩條行車橋、匝道分岔的夾角，中間不會留下一道跨不過去的縫。
         燒過的橋每隔幾段只剩半截 */
      {
        const ph = d.b && i % 5 === 2 ? 0.5 : road ? 0.9 : 1.1, m = Math.max(1, Math.ceil(sl / 1.3)), up = (P, k) => [P[0], P[1] + k, P[2]];
        for (const sd of [1, -1]) { const E0 = sd > 0 ? L0 : R0, E1 = sd > 0 ? L1 : R1, I0 = [E0[0] - a[0] * sd * 0.22, E0[1], E0[2] - a[1] * sd * 0.22], I1 = [E1[0] - c[0] * sd * 0.22, E1[1], E1[2] - c[1] * sd * 0.22], O0 = [E0[0] + a[0] * sd * 0.15, E0[2] + a[1] * sd * 0.15], O1 = [E1[0] + c[0] * sd * 0.15, E1[2] + c[1] * sd * 0.15];
          const el = hyp(E1[0] - E0[0], E1[2] - E0[2]) || 1, ex = (E1[0] - E0[0]) / el, ez = (E1[2] - E0[2]) / el, pl = el / m; let s0 = -1;
          const put = (t0, t1) => { const e0 = mix(E0, E1, t0), e1 = mix(E0, E1, t1), i0 = mix(I0, I1, t0), i1 = mix(I0, I1, t1);
            if (sd > 0) { B.plain.face(up(e0, ph), up(e1, ph), e1, e0, side); B.plain.face(i0, i1, up(i1, ph), up(i0, ph), side); B.plain.face(up(e0, ph), up(i0, ph), up(i1, ph), up(e1, ph), side); }
            else { B.plain.face(e0, e1, up(e1, ph), up(e0, ph), side); B.plain.face(up(i0, ph), up(i1, ph), i1, i0, side); B.plain.face(up(e1, ph), up(i1, ph), up(i0, ph), up(e0, ph), side); }
            addRail([[lerp(O0[0], O1[0], t0), lerp(O0[1], O1[1], t0)], [lerp(O0[0], O1[0], t1), lerp(O0[1], O1[1], t1)], [i1[0], i1[2]], [i0[0], i0[2]]], ph, false, p[0], p[1], p[2], q[0], q[1], q[2]); };
          for (let k = 0; k <= m; k++) { let gap = k === m, t0 = k / m, t1 = (k + 1) / m;
            if (!gap) { const tm = (k + 0.5) / m, nx = lerp(a[0], c[0], tm) * sd, nz = lerp(a[1], c[1], tm) * sd, ox = lerp(E0[0], E1[0], tm) + nx * 0.4, oz = lerp(E0[2], E1[2], tm) + nz * 0.4, eh = lerp(E0[1], E1[1], tm);
              const touch = onDeck(ox, oz, eh, self, 0.05), close = !touch && onDeck(ox + nx * 0.9, oz + nz * 0.9, eh, self, 0.05);          // 第二個點再向外 0.9 米：另一條橋可能差一米才碰到這邊
              const cut = (dir) => { if (!onDeck(ox + ex * dir, oz + ez * dir, eh, self, 0.05)) return 0; if (road) return pl; for (let g = 0.15; g < pl / 2 + 0.3; g += 0.15) if (onDeck(ox + ex * dir * g, oz + ez * dir * g, eh, self, 0.05)) return pl / 2 - g + 0.3; return 0; };          // 這一段的一頭要剪走幾米
              gap = touch || close || (d.s && Math.min(lerp(E0[1], E1[1], t0), lerp(E0[1], E1[1], t1)) - yT(ox, oz) < 0.66); if (!gap) { t1 -= cut(1) / el; t0 += cut(-1) / el; gap = t1 - t0 < 0.3 / el; }
              if (touch || close) { const wv = close ? 1.3 : 0.5, sf = F && met.f, f0 = mix(E0, E1, k / m), f1 = mix(E0, E1, (k + 1) / m), out = (P, t) => [P[0] + lerp(a[0], c[0], t) * sd * wv, P[1], P[2] + lerp(a[1], c[1], t) * sd * wv], g0 = out(f0, k / m), g1 = out(f1, (k + 1) / m), lw = (P, d) => [P[0], P[1] - d, P[2]], Q = sd > 0 ? [g0, g1, f1, f0] : [f0, f1, g1, g0];          // sf：兩條橋都封到地面，中間這一條才是實心的
                addDeckShape(Q.map(P => [P[0], P[2]]), f0[1], f1[1], sf); B.plain.face(lw(Q[0], 0.02), lw(Q[1], 0.02), lw(Q[2], 0.02), lw(Q[3], 0.02), top); if (!sf) B.plain.face(lw(Q[0], 0.7), lw(Q[3], 0.7), lw(Q[2], 0.7), lw(Q[1], 0.7), shade(side, 0.7)); } }
            if (gap || t0 > k / m) { if (s0 >= 0) put(s0, k / m); s0 = -1; if (gap) continue; }
            if (s0 < 0) s0 = t0;
            if (t1 < (k + 1) / m) { put(s0, t1); s0 = -1; } } }
      }
      /* 橋墩：每 16 米一根（跨海的一段立在水裡），避開馬路、行人路、電車軌、樓宇、梯級和從橋底穿過的另一條橋——原位不行就沿橋面前後挪幾米，都不行就這一跨不立——並且登記碰撞，
         否則橋墩會立在馬路中間或樓宇裡，人和車又可以直接穿過。 */
      if (!F && i % 4 === 1) { const pw = road ? 1.5 : 0.9;
        const spot = (P) => { if (!P || !inWorld(P[0], P[1])) return false; const g0 = yT(P[0], P[1]); if (P[2] - g0 <= 2.6 || deckBelow(P[0], P[1], P[2], self, pw)) return false;
          for (const o of [[0, 0], [pw / 2, pw / 2], [-pw / 2, pw / 2], [pw / 2, -pw / 2], [-pw / 2, -pw / 2]]) { const x = P[0] + o[0], z = P[1] + o[1]; if (!inWorld(x, z)) return false; const c = cellOf(x, z); if (jn[c] || pedm[c] || trk[c] || bm[c] || (WD.hi[c] > g0 + 0.3 && WD.kind[c] !== 2)) return false; }
          return true; };
        let P = null; for (const j of [i, i + 1, i - 1, i + 2]) if (j >= 0 && j < n && spot(pts[j])) { P = pts[j]; break; }
        if (P) { const g0 = yT(P[0], P[1]), top = P[2] - 0.7, yaw = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); B.plain.box(P[0], g0 + (top - g0) / 2, P[1], pw, top - g0, pw, yaw, lin(0xa9a7a0)); piers.push([P[0], P[1], pw, g0, top, yaw]); } }
    }
    if (road) dashes(B.mark, pts, 0, 0.14, 2, 4, (x, z, P) => P[2] + 0.04, cWhite, 1);
    addDeckSlab(d, tail > 0);
  };
  const piers = [], pedm = new Uint8Array(WD.GW * WD.GH), trk = new Uint8Array(WD.GW * WD.GH);          // trk＝電車軌兩旁 1.6 米
  for (const t of M.tram) for (let i = 0; i + 3 < t.length; i += 2) { const dx = t[i + 2] - t[i], dz = t[i + 3] - t[i + 1], L = hyp(dx, dz) || 1, nx = -dz / L * 1.6, nz = dx / L * 1.6; fillPoly([[t[i] + nx, t[i + 1] + nz], [t[i + 2] + nx, t[i + 3] + nz], [t[i + 2] - nx, t[i + 3] - nz], [t[i] - nx, t[i + 1] - nz]], (ix, iz) => { trk[iz * WD.GW + ix] = 1; }); }
  for (const r of M.roads) if (r.c === 'D') { const p = r.p, hw = r.w / 2; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = hyp(dx, dz) || 1, nx = -dz / L * hw, nz = dx / L * hw; fillPoly([[p[i] + nx, p[i + 1] + nz], [p[i + 2] + nx, p[i + 3] + nz], [p[i + 2] - nx, p[i + 3] - nz], [p[i] - nx, p[i + 1] - nz]], (ix, iz) => { pedm[iz * WD.GW + ix] = 1; WD.surf[iz * WD.GW + ix] = 0; }); } }
  DK.forEach((d, i) => deckMesh(d, walk[i]));
  /* 橋墩的碰撞：橋面可以走的話，這一格已經登記成橋面（kind 2），把實心範圍向下延伸到地面就可以——橋上照樣走得過 */
  for (const [x, z, pw, g0, top, yaw] of piers) { addSolid(boxPts(x, z, pw, pw, yaw), g0, top);
    for (const o of (pw > 1 ? [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]] : [[0, 0]])) { const c = cellOf(x + o[0], z + o[1]); WD.sh.flag[c] |= 1;
      if (WD.kind[c] === 2) WD.lo[c] = WD.terr[c]; else if (WD.hi[c] < top) { WD.lo[c] = g0; WD.hi[c] = top; WD.kind[c] = 0; } } }

  /* -- 平台邊和梯級兩側的欄杆 --
     外面是落差（平台超過 2.2 米，梯級超過 1 米）、又沒有樓宇或橋接着的一段，立一道鐵欄杆：只擋身體，子彈和投擲物照樣穿過。
     人走到這種邊緣本來就會被攔住（見 10_world.js 的 moveBody）；立了欄杆，才看得見攔住自己的是甚麼。 */
  if (M.platforms.length || M.stairs.length) { const rc = lin(0x3d4349); shapesIndex();          // 先建一次外形的索引：下面要照真正的輪廓查地面。之後還有陳設要登記，收尾時再建一次
    const fence = (ax, az, bx, bz, h0, h1, nx, nz, drop) => { const L = hyp(bx - ax, bz - az), n = Math.max(1, Math.round(L * 4)); let s0 = -1;
      for (let k = 0; k <= n; k++) { let need = false;
        if (k < n) { const t = (k + 0.5) / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), h = lerp(h0, h1, t), xi = x - nx * 0.5, zi = z - nz * 0.5, xo = x + nx * 0.6, zo = z + nz * 0.6;          // 向內半米站得住人，向外是落差、不是牆
          if (inWorld(xi, zi) && inWorld(xo, zo)) { const f = floorAt(xi, zi, h + 0.4); need = Math.abs(f - h) < 0.45 && !blockedAt(xi, zi, f) && h - floorAt(xo, zo, h + 0.4) > drop && !solidAt(xo, h + 0.9, zo) && !onDeck(xo, zo, h, null, 1); } }
        if (need) { if (s0 < 0) s0 = k; continue; }
        if (s0 < 0) continue; const t0 = s0 / n, t1 = k / n, len = (t1 - t0) * L; s0 = -1; if (len < 0.7) continue;
        const x0 = lerp(ax, bx, t0), z0 = lerp(az, bz, t0), y0 = lerp(h0, h1, t0), x1 = lerp(ax, bx, t1), z1 = lerp(az, bz, t1), y1 = lerp(h0, h1, t1), ix = -nx * 0.12, iz = -nz * 0.12, m = Math.max(1, Math.round(len / 2));
        for (const hh of [1.05, 0.55]) B.plain.beam([x0 + ix, y0 + hh, z0 + iz], [x1 + ix, y1 + hh, z1 + iz], 0.06, 0.06, rc);
        for (let j = 0; j <= m; j++) B.plain.box(lerp(x0, x1, j / m) + ix, lerp(y0, y1, j / m) + 0.54, lerp(z0, z1, j / m) + iz, 0.07, 1.08, 0.07, 0, rc);
        addRail([[x0 + nx * 0.15, z0 + nz * 0.15], [x1 + nx * 0.15, z1 + nz * 0.15], [x1 - nx * 0.15, z1 - nz * 0.15], [x0 - nx * 0.15, z0 - nz * 0.15]], 1.08, false, x0, z0, y0, x1, z1, y1); } };
    for (const p of M.platforms) { const pts = ringCCW(p.p); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L > 0.5) fence(a[0], a[1], b[0], b[1], p.h, p.h, (b[1] - a[1]) / L, -(b[0] - a[0]) / L, 2.2); } }
    for (const st of M.stairs) { const dx = st.b[0] - st.a[0], dz = st.b[1] - st.a[1], L = hyp(dx, dz) || 1, nx = -dz / L, nz = dx / L, hw = st.w / 2;
      for (const e of [1, -1]) fence(st.a[0] + nx * hw * e, st.a[1] + nz * hw * e, st.b[0] + nx * hw * e, st.b[1] + nz * hw * e, st.h0, st.h1, nx * e, nz * e, 1); }
    WD.sh.off = WD.sh.ids = null; }

  /* -- 行人路欄杆與街燈（主要道路） -- */
  /* 橋底遮罩：街燈有 8.6 米高，立在天橋（6–8 米）底下會從橋面穿出來；欄杆也不要立在橋墩之間。 */
  const under = new Uint8Array(WD.GW * WD.GH), ped = pedm;
  const strip = (p, st, hw, arr) => { for (let i = 0; i + st + 1 < p.length; i += st) { const ax = p[i], az = p[i + 1], bx = p[i + st], bz = p[i + st + 1], dx = bx - ax, dz = bz - az, L = hyp(dx, dz) || 1, nx = -dz / L * hw, nz = dx / L * hw, ex = dx / L * 0.6, ez = dz / L * 0.6;
    fillPoly([[ax - ex + nx, az - ez + nz], [bx + ex + nx, bz + ez + nz], [bx + ex - nx, bz + ez - nz], [ax - ex - nx, az - ez - nz]], (ix, iz) => { arr[iz * WD.GW + ix] = 1; }); } };
  for (const d of M.decks) strip(d.p, 3, d.w / 2 + 0.6, under);
  const cRail = lin(0x8f9892), railB = B.plain; WD.rails = [];
  /* 這張圖上所有停車位、雙方的出生位置和佔領點：沙盒的（輪流開放的每一個據點都算）加上行動模式每個防區的車和出生位置 */
  const SPOT = { veh: [], sp: [], cp: [] };
  { const Dn = M.design, O = OPS[M.id], add = (veh, sp) => { for (const v of veh || []) SPOT.veh.push([v[1], v[2]]); for (const q of sp || []) SPOT.sp.push(q); };
    add(Dn.veh, ['pol', 'prot'].flatMap(sd => (Dn.spawn || {})[sd] || [])); if (Dn.cp) SPOT.cp.push(Dn.cp);
    for (const c of Dn.cps || []) { add(c.veh, c.prot.concat(c.pol)); SPOT.cp.push(c); }
    if (O) for (const S of O.S) add(S.veh, S.att.concat(S.def)); }
  const parked = (x, z, r) => SPOT.veh.some(v => hyp(v[0] - x, v[1] - z) < r);
  /* 欄杆不立在停着的車、兩邊基地、佔領點和彩蛋物件旁邊 */
  const keepOut = SPOT.veh.map(v => [v[0], v[1], 7]).concat(SPOT.sp.map(q => [q[0], q[1], 9]), SPOT.cp.map(c => [c.x, c.z, c.r + 2]), (M.design.props || []).map(q => [q.x, q.z, 6]));
  M.roads.forEach((r, ri) => {
    if (!urban || !(r.c === 'P' || r.c === 'S') || r.w < 8.5) { if (!(r.c === 'M' || r.c === 'T' || r.c === 'P' || r.c === 'S' || r.c === 'R' || (r.c === 'U' && r.w > 6.4))) return; }
    const pts = toPts(r.p), cum = polyLen(pts), L = cum[cum.length - 1]; if (L < 30) return;
    const fence = urban && (r.c === 'P' || r.c === 'S') && r.w >= 8.5, rid = (ri % 250) + 1;
    /* 欄杆：(1) 只有一段段（兩格一組，大約一半位置有——2019 年路邊的欄杆很多都被拆去築路障了），
       (2) 不會橫過別的路口、行人路、樓宇、梯級或橋底，(3) 車過不去，人要跳過去（子彈和投擲物照樣穿過）。
       格網上，欄杆經過的格整格當作走不通（WD.block＝2）：導航和 AI 會繞開它。 */
    const clear = (x, z) => { if (!inWorld(x, z)) return false; const c = cellOf(x, z); if (!(WD.hi[c] === 0 && !WD.block[c] && (jn[c] === 0 || jn[c] === rid) && !under[c] && !ped[c] && !bm[c])) return false; for (const q of keepOut) if (hyp(q[0] - x, q[1] - z) < q[2]) return false; return true; };
    let side = 1;
    for (let s = 10, k = 0; s < L - 10; s += 6, k++) {
      const P = polyAt(pts, cum, s);
      if (fence) for (const sd of [1, -1]) {
        if (hash2((k >> 1) * 3 + (sd > 0 ? 1 : 2), ri * 5 + 11) < 0.5) continue;
        const x = P.x - P.dz * sd * (r.w / 2 + 0.55), z = P.z + P.dx * sd * (r.w / 2 + 0.55);
        let ok = true; for (let t = -2.85; t < 2.86 && ok; t += 0.475) ok = clear(x + P.dx * t, z + P.dz * t);
        if (!ok) continue;
        const yaw = Math.atan2(-P.dz, P.dx), y = yT(x, z); WD.rails.push([x, z, yaw]);
        railB.box(x, y + 1.02, z, 5.7, 0.07, 0.07, yaw, cRail); railB.box(x, y + 0.55, z, 5.7, 0.05, 0.05, yaw, cRail);
        for (const e of [-2.815, 2.815]) railB.box(x + P.dx * e, y + 0.52, z + P.dz * e, 0.07, 1.04, 0.07, yaw, cRail); railB.box(x, y + 0.52, z, 0.05, 1.04, 0.05, yaw, cRail);
        addRail(boxPts(x, z, 5.7, THIN, yaw), 1.06, true);
        for (const o of [-0.3, 0, 0.3]) for (let t = -2.85; t < 2.86; t += 0.1) { const bx2 = x + P.dx * t - P.dz * o, bz2 = z + P.dz * t + P.dx * o; if (!inWorld(bx2, bz2)) continue; const c = cellOf(bx2, bz2); WD.sh.flag[c] |= 1; if (!WD.block[c]) WD.block[c] = 2; }
      }
      if (k % 6 === 0) { side = -side; const x = P.x - P.dz * side * (r.w / 2 + 1.1), z = P.z + P.dx * side * (r.w / 2 + 1.1), yw = Math.atan2(P.dx * side, -P.dz * side) + Math.PI / 2;
        const free = (px, pz) => { for (const o of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) if (!inWorld(px + o[0], pz + o[1]) || under[cellOf(px + o[0], pz + o[1])]) return false; return true; };          /* 天橋的範圍是按格記的：連旁邊的格一起看，柱才不會剛好擦着橋邊 */
        if (inWorld(x, z) && WD.hi[cellOf(x, z)] === 0 && !WD.block[cellOf(x, z)] && !jn[cellOf(x, z)] && free(x, z) && free(x - Math.cos(yw) * 1.2, z + Math.sin(yw) * 1.2) && free(x - Math.cos(yw) * 2.5, z + Math.sin(yw) * 2.5) && !parked(x, z, 5) && !SPOT.sp.some(p => hyp(p[0] - x, p[1] - z) < 2.5)) lamps.push([x, yT(x, z), z, yw]); }      // 燈柱是實心的：不立在別的行車線上，也不立在停泊位或出生位置旁邊
    }
  });
  if (lamps.length) {
    const lb = new Batch(); lb.cyl(0, 0, 0, 0.11, 8.6, 5, lin(0x7d8488), null, 0.07); lb.box(-1.2, 8.55, 0, 2.5, 0.1, 0.1, 0, lin(0x7d8488)); const lh = new Batch(); lh.box(-2.3, 8.45, 0, 0.8, 0.14, 0.34, 0, lin(0xfff3cf));
    const lm = lb.mesh(G3.mat.plain), im = new THREE.InstancedMesh(lm.geometry, G3.mat.plainI, lamps.length), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    lamps.forEach((l, i) => { q.setFromAxisAngle(up, l[3]); mt.compose(new THREE.Vector3(l[0], l[1], l[2]), q, one); im.setMatrixAt(i, mt); });
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; root.add(im);
    const ih = new THREE.InstancedMesh(lh.mesh(G3.mat.glow).geometry, G3.mat.glowI, lamps.length); ih.instanceMatrix.copy(im.instanceMatrix); ih.instanceMatrix.needsUpdate = true; ih.frustumCulled = false; root.add(ih);
    /* 入夜：每支街燈在燈頭底下的地面照出一圈光 */
    const pool = new THREE.InstancedMesh(discGeo(4, -1), G3.mat.pool, lamps.length);
    lamps.forEach((l, i) => { const x = l[0] - Math.cos(l[3]) * 2.3, z = l[2] + Math.sin(l[3]) * 2.3; pool.setMatrixAt(i, onGround(mt, x, z, 7.5)); });
    pool.frustumCulled = false; pool.renderOrder = 4; root.add(pool);
    pmesh[2] = [im, ih, pool]; lamps.forEach((l, i) => poles.push([l[0], l[1], l[2], 0.13, 8.6, 2, i, l[3], 1]));
  }
  WD.lamps = lamps;                      // 每根街燈：[x, 地面高度, z, 朝向]

  /* -- 樹 -- */
  if (M.trees.length) {
    const nt = M.trees.length / 3, away = hb ? harbourTrees(M, hb) : [], n = nt + away.length, tb = new Batch(); tb.cyl(0, 0, 0, 0.2, 2.4, 5, lin(COL.trunk), null, 0.13);
    const trunk = new THREE.InstancedMesh(tb.mesh(G3.mat.plain).geometry, G3.mat.plainI, n);
    /* 樹冠是一個拉高了的二十面體；樹底貼地有一圈暗影（水邊的樹，暗影只到水邊） */
    const cg = new THREE.IcosahedronGeometry(1.9, 0); cg.scale(1, 1.2, 1); cg.translate(0, 4.0, 0);
    const canopy = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ flatShading: true }), n), under = new THREE.InstancedMesh(discGeo(8, 0.32), G3.mat.shadeI, n);
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), cc = new THREE.Color();
    const open = (M.design.props || []).map(p => [p.x, p.z, p.t === 'statue' ? STATUE.plaza + 5 : p.t === 'cenotaph' ? 8 : 0]).filter(q => q[2]); let k = 0;            // 民主女神像、和平紀念碑四周留空，不讓樹擋住
    /* 樹幹是實心的：長在行車線中間的、貼着停泊位或重生點的樹不種（馬路邊緣一格之內的照種） */
    const inRoad = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const px = x + a * 1.5, pz = z + b * 1.5; if (!inWorld(px, pz) || !jn[cellOf(px, pz)]) return false; } return true; };
    for (let i = 0; i < nt; i++) { const x = M.trees[i * 3], z = M.trees[i * 3 + 1], s = M.trees[i * 3 + 2]; if (open.some(q => hyp(q[0] - x, q[1] - z) < q[2]) || inRoad(x, z) || parked(x, z, 4.5) || SPOT.sp.some(p => hyp(p[0] - x, p[1] - z) < 2.5)) continue;
      const yaw = hash2(x, z) * 6.28, y = yT(x, z); q.setFromAxisAngle(up, yaw);
      mt.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)); trunk.setMatrixAt(k, mt); canopy.setMatrixAt(k, mt); under.setMatrixAt(k, onGround(mt, x, z, edgeDist(wet, x, z, 2.9 * s))); poles.push([x, y, z, 0.2 * s, 2.6 * s, s <= POLE.small ? 1 : 0, k, yaw, s]);
      cc.setHex(COL.leaf[(hash2(z, x) * COL.leaf.length) | 0]); canopy.setColorAt(k++, cc); }
    for (const t of away) { q.setFromAxisAngle(up, hash2(t[0], t[1]) * 6.28);            /* 戰場邊界外面的樹：只是畫面，沒有樹幹的碰撞 */
      mt.compose(new THREE.Vector3(t[0], t[3] - 0.03, t[1]), q, new THREE.Vector3(t[2], t[2], t[2])); trunk.setMatrixAt(k, mt); canopy.setMatrixAt(k, mt); under.setMatrixAt(k, onGround(mt, t[0], t[1], t[3] > 0.5 ? 0 : 2.9 * t[2]));
      cc.setHex(COL.leaf[(hash2(t[1], t[0]) * COL.leaf.length) | 0]); canopy.setColorAt(k++, cc); }
    trunk.count = canopy.count = under.count = k;
    trunk.frustumCulled = canopy.frustumCulled = under.frustumCulled = false; canopy.castShadow = nt < 1400; canopy.receiveShadow = false; under.renderOrder = 4;
    root.add(trunk, canopy, under); pmesh[0] = pmesh[1] = [trunk, canopy, under];
  }

  /* -- 戰區外的遠景：城市剪影或山 -- */
  if (!hb) { const r2 = mulberry(4242 + M.id.length), wide = k => { const s = seaEdge[k], L = k < 2 ? H : W; return !!s && Math.min(L, s[1]) - Math.max(0, s[0]) > L / 2; }, seaE = wide(1), seaN = wide(2), seaS = wide(3);
    const offshore = (k, v) => !!seaEdge[k] && v > seaEdge[k][0] - 40 && v < seaEdge[k][1] + 40;          // 邊外對着海的位置不放樓
    if (urban) for (let k = 0; k < 150; k++) {
      const sd = (r2() * 4) | 0, t = r2(), dist = 14 + r2() * r2() * 300, bw = 18 + r2() * 30, bd = 18 + r2() * 30, bh = 26 + r2() * r2() * 150;
      const x = sd === 1 ? W + dist + bw / 2 : sd === 3 ? -dist - bw / 2 : t * (W + 300) - 150, z = sd === 0 ? -dist - bd / 2 : sd === 2 ? H + dist + bd / 2 : t * (H + 300) - 150;
      if (offshore([2, 1, 3, 0][sd], sd & 1 ? z : x)) continue;
      const kind = bh > 90 ? 'glass' : r2() > 0.5 ? 'office' : 'res', pal = PAL[kind], c = lin(pal[(r2() * pal.length) | 0]), hx = bw / 2, hz = bd / 2;
      bk(kind).walls([[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]], -0.3, bh, c, 3.6, 3.3); B.plain.cap([[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]], bh, lin(0x9c9a94));
    } else for (let k = 0; k < 26; k++) {
      const ang = r2() * TAU, dist = 320 + r2() * 700, x = W / 2 + Math.cos(ang) * (W / 2 + dist), z = H / 2 + Math.sin(ang) * (H / 2 + dist);
      if (seaE && x > W + 40) continue;
      B.far.cyl(x, -2, z, 150 + r2() * 260, 60 + r2() * 190, 7, lin([0x5d8250, 0x52764a, 0x678c57][k % 3]), null, 12 + r2() * 30);
    }
    if (seaE) for (let k = 0; k < 7; k++) B.far.cyl(W + 1500 + k * 90, -2, -400 + k * 330, 300 + r2() * 200, 140 + r2() * 260, 7, lin(0x6c8a78), null, 20);
    if (seaN) for (let k = 0; k < 46; k++) { const x = -500 + r2() * (W + 1000), bh = 40 + r2() * r2() * 260, bw = 26 + r2() * 30; bk('glass').walls([[x, -1250], [x + bw, -1250], [x + bw, -1250 + bw], [x, -1250 + bw]], 0, bh, lin(0xdfe9ee), 4, 4); }
    if (seaS) for (let k = 0; k < 46; k++) { const x = -500 + r2() * (W + 1000), bh = 40 + r2() * r2() * 260, bw = 26 + r2() * 30, z = H + 1250; bk('glass').walls([[x, z - bw], [x + bw, z - bw], [x + bw, z], [x, z]], 0, bh, lin(0xdfe9ee), 4, 4); }
  }

  WD.B = B; WD.bk = bk; WD.rng = rng; WD.yT = yT; WD.root = root; WD.posts = poles;
  WD.lit = null; buildProps(M);                          // 手工地標與彩蛋物件（下一節）；地標自己的柱加進 WD.posts
  polesBuild(poles, pmesh);
  if (WD.tg) { drape(B.flat); drape(B.road); drape(B.mark); }
  if (WD.lit) { const md = MOOD[M.id] || MOOD.tst; for (const b of [B.flat, B.plain, B.brickwall].concat(Object.keys(BK).map(k => BK[k]))) bakeLamps(b, WD.lit, md); WD.lit.amb = Math.PI * md.hI * 0.5; }
  if (hb) farHarbour(M, hb, B, bk);                      // 戰場以外的大地圖：放在最後才加進各個批次（室內燈光的烘焙不用掃它）
  const add = (b, mat, sh, ro) => { if (b.v) { const m = b.mesh(mat, sh); if (ro) m.renderOrder = ro; root.add(m); } };
  add(B.ground, G3.mat.ground, 1); add(B.far, G3.mat.ground, 0); add(B.flat, G3.mat.flat, 1, 1); add(B.water, G3.mat.water, 1, 1.5); add(B.road, G3.mat.road, 1, 2); add(B.mark, G3.mat.mark, 0, 3);      // 貼地三層：最後才畫，次序固定
  add(B.glow, G3.mat.glow, 0); add(B.sky, G3.mat.skyline, 0); add(B.plain, G3.mat.plain, 2); add(B.brickwall, G3.mat.brickwall, 2); add(B.sign, G3.mat.sign, 0);
  for (const k in BK) add(BK[k], G3.mat[k], 2);
  if (skP.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(skP, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(skC, 4)); const m = new THREE.Mesh(g, G3.mat.shade); m.renderOrder = 4; root.add(m); }
  buildNav(); shapesIndex(); navTrim(); navIsles(); navParts();
  WD.B = WD.bk = WD.posts = null;
}
