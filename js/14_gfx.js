/* ==========================================================================
   3. 畫面：渲染器、畫質分級（自動調節）、天色、燈光、粒子
   效能原則：不開 MSAA（除非選「高」）、陰影貼圖只在玩家走遠時才重畫、
   人物用圓形假陰影、粒子限量而且貼近鏡頭時自動淡出。
   ========================================================================== */
const MOOD = {
  cuhk:  { top: 0x5b8ec6, hor: 0xf1d9b0, fog: 0xe3d2b3, fogN: 140, fogF: 980, sun: 0xffdcaa, sunI: 0.95, hS: 0xd3e2f2, hG: 0x8b8068, hI: 0.6,  dir: [-0.62, 0.44, 0.42], basic: 1 },     // 十一月午後的斜陽
  polyu: { top: 0x39507c, hor: 0xf2ab6c, fog: 0xc79c7c, fogN: 80,  fogF: 640, sun: 0xffb478, sunI: 0.85, hS: 0xaebbd8, hG: 0x74624f, hI: 0.52, dir: [-0.74, 0.25, 0.3],  basic: 0.86 },  // 黃昏
  tamar: { top: 0x17213f, hor: 0x6f7ba0, fog: 0x56617e, fogN: 60,  fogF: 520, sun: 0xc8d2ff, sunI: 0.4,  hS: 0x93a6d4, hG: 0x4c5164, hI: 0.66, dir: [0.34, 0.62, 0.5],   basic: 0.62 },  // 入夜
  tst:   { top: 0x8da8be, hor: 0xd6dee1, fog: 0xcdd5d8, fogN: 100, fogF: 760, sun: 0xfff3dc, sunI: 0.72, hS: 0xe6edf2, hG: 0x8d8a80, hI: 0.74, dir: [0.42, 0.74, 0.36],  basic: 1, sunK: 0.4 },     // 陰天下午（sunK＝太陽那團光有多亮，不寫＝1）
  cwb:   { top: 0x4d8fd4, hor: 0xe8e4d2, fog: 0xd9dbd0, fogN: 150, fogF: 1150, sun: 0xfff0cc, sunI: 1.0,  hS: 0xdbe8f4, hG: 0x8f8a78, hI: 0.62, dir: [-0.5, 0.7, 0.42],   basic: 1 },     // 十月一日的下午
  train: { top: 0x6ea3d8, hor: 0xdfe9ee, fog: 0xd3dde2, fogN: 120, fogF: 620, sun: 0xfff6e4, sunI: 0.9,  hS: 0xe6eef4, hG: 0x8d8a80, hI: 0.66, dir: [0.4, 0.7, 0.45],    basic: 1 },
  /* 行動模式（立法會）：七月的下午 → 日落前 */
  sum:   { top: 0x4f8fd0, hor: 0xe9e6d2, fog: 0xdcdccd, fogN: 130, fogF: 900, sun: 0xfff1cf, sunI: 1.0,  hS: 0xdbe8f4, hG: 0x8f8a78, hI: 0.62, dir: [-0.45, 0.72, 0.4],  basic: 1 },
  sum2:  { top: 0x4a78b4, hor: 0xf3c58c, fog: 0xd8b996, fogN: 105, fogF: 760, sun: 0xffc98a, sunI: 0.9,  hS: 0xc4d0e4, hG: 0x80705c, hI: 0.56, dir: [-0.7, 0.34, 0.36],  basic: 0.92 },
  /* 行動模式（理大）：入夜 → 天橋大火 → 濃煙 → 深夜 ｜ 午夜 ｜ 黎明前 → 日出 */
  op0:   { top: 0x2b3c68, hor: 0xe89a62, fog: 0xa98674, fogN: 75,  fogF: 600, sun: 0xffab70, sunI: 0.7,  hS: 0x9eaccc, hG: 0x6a5a4c, hI: 0.5,  dir: [-0.76, 0.2, 0.3],   basic: 0.8 },
  op0f:  { top: 0x1c2444, hor: 0xc8643a, fog: 0x7a5442, fogN: 55,  fogF: 470, sun: 0xff9a5a, sunI: 0.5,  hS: 0xb89a8c, hG: 0x6a4a3a, hI: 0.54, dir: [-0.76, 0.2, 0.3],   basic: 0.72 },
  op0s:  { top: 0x141a30, hor: 0x5c4a44, fog: 0x4a4040, fogN: 32,  fogF: 300, sun: 0xd0b8a8, sunI: 0.32, hS: 0x9a94a0, hG: 0x54484a, hI: 0.58, dir: [-0.5, 0.5, 0.4],    basic: 0.62, sunK: 0.3 },
  op0n:  { top: 0x121a36, hor: 0x58608a, fog: 0x454e6c, fogN: 55,  fogF: 480, sun: 0xc8d2ff, sunI: 0.36, hS: 0x93a6d4, hG: 0x4c5164, hI: 0.62, dir: [0.34, 0.62, 0.5],   basic: 0.62 },
  op1:   { top: 0x0e1630, hor: 0x4a557e, fog: 0x3b4563, fogN: 50,  fogF: 460, sun: 0xc0ccff, sunI: 0.34, hS: 0x8ea0d0, hG: 0x484d62, hI: 0.62, dir: [0.34, 0.62, 0.5],   basic: 0.6 },
  op2:   { top: 0x1c2a52, hor: 0x8a7a98, fog: 0x5e607e, fogN: 60,  fogF: 520, sun: 0xd8c8e8, sunI: 0.4,  hS: 0x9aa6cc, hG: 0x545468, hI: 0.62, dir: [0.7, 0.22, -0.4],   basic: 0.66 },
  op2b:  { top: 0x5f8cc4, hor: 0xffcf9a, fog: 0xdcc0a4, fogN: 110, fogF: 780, sun: 0xffd2a0, sunI: 0.85, hS: 0xcfdcf0, hG: 0x8a7c68, hI: 0.6,  dir: [0.74, 0.26, -0.36], basic: 0.95 }
};
const SKY = { day: 'sum', dusk: 'op2b', night: 'tamar' };          // 沙盒模式可以另選的天色
/* 兩種天色之間的過渡（k：0 → a，1 → b） */
const _mcA = new THREE.Color(), _mcB = new THREE.Color();
function moodMix(a, b, k) {
  const o = {}; for (const f of ['top', 'hor', 'fog', 'sun', 'hS', 'hG']) o[f] = _mcA.setHex(a[f]).lerp(_mcB.setHex(b[f]), k).getHex();
  for (const f of ['fogN', 'fogF', 'sunI', 'hI', 'basic']) o[f] = lerp(a[f], b[f], k); o.sunK = lerp(a.sunK === undefined ? 1 : a.sunK, b.sunK === undefined ? 1 : b.sunK, k); o.dir = [0, 1, 2].map(i => lerp(a.dir[i], b.dir[i], k)); return o;
}
/* 畫質階梯：自動模式會在這幾級之間上下移動（sc＝解像度倍率，0 表示跟螢幕的像素密度、最多 1.5 倍；sh＝陰影貼圖；fx＝煙火數量） */
const QLV = [ { sc: 0, sh: 2048, fx: 1 }, { sc: 1, sh: 1024, fx: 0.85 }, { sc: 1, sh: 0, fx: 0.7 }, { sc: 0.85, sh: 0, fx: 0.6 }, { sc: 0.72, sh: 0, fx: 0.5 }, { sc: 0.6, sh: 0, fx: 0.4 } ];
const GQ = { lv: 1, ft: 16, best: 16.7, t: -3, good: 0, bad: {}, badN: {}, fps: 60, frames: 0, acc: 0, aa: false, worst: 0, worstW: 0 };
function initGfx(canvas) {
  GQ.aa = SAVE.opt.gfx === 'high';
  const r = G3.renderer = new THREE.WebGLRenderer({ canvas, antialias: GQ.aa, powerPreference: 'high-performance', stencil: false });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
  /* 自動畫質的起點：上次記下的級數；第一次玩就看顯示卡——內置顯示卡、軟件渲染由「無陰影」開始往上試，獨立顯示卡由「有陰影」開始。
     由低往上試，比由高往下掉順得多：開局頭幾秒不會先卡一輪。 */
  try { const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const g = SAVE.gq || {}; if (g.lv >= 0 && g.lv < QLV.length) { GQ.lv = g.lv; for (const k in (g.badN || {})) { GQ.badN[k] = g.badN[k]; GQ.bad[k] = performance.now(); } }
    else GQ.lv = /SwiftShader|llvmpipe|Basic Render|Mali|Adreno|PowerVR|Intel(?!.*Arc)/i.test(name) ? 2 : 1; } catch (e) {}
  const sc = G3.scene = new THREE.Scene(); sc.fog = new THREE.Fog(0xcdd5d8, 100, 760);
  G3.camera = new THREE.PerspectiveCamera(SAVE.opt.fov, 1, 0.07, 3200); G3.camera.rotation.order = 'YXZ'; sc.add(G3.camera);
  G3.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 2); sc.add(G3.hemi);
  /* 水面着色用的一組數值（材質見 11_build.js）：時間、天頂和天邊的顏色、太陽的顏色和方向、離岸距離的貼圖、它覆蓋的範圍（西北角和大小，米）、範圍以外是否一律當作離岸很遠 */
  G3.water = { t: { value: 0 }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, shore: { value: null }, org: { value: new THREE.Vector2() }, ext: { value: new THREE.Vector2(1, 1) }, edge: { value: 0 } };
  const sun = G3.sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const c = sun.shadow.camera; c.left = c.bottom = -125; c.right = c.top = 125; c.near = 10; c.far = 700; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35; sc.add(sun, sun.target);
  const sg = new THREE.SphereGeometry(2600, 20, 10); sg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(sg.attributes.position.count * 3), 3));
  G3.sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); G3.sky.renderOrder = -10; G3.sky.frustumCulled = false; sc.add(G3.sky);
  /* 雲：天空裡面的一圈雲帶（一張左右接得上的貼圖，顏色跟天色走，慢慢轉）；太陽／月亮：天邊的一團光。兩樣都跟着天空走 */
  const tex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); return new THREE.CanvasTexture(cv); };
  const ct = tex(1024, 256, (g, w, h) => { const r = mulberry(2019);
    for (let c = 0; c < 15; c++) { const cx = r() * w, cy = h * (0.3 + 0.45 * r()), sz = 0.55 + r() * 0.9;
      for (let b = 0; b < 9; b++) { const x = cx + (r() - 0.5) * 250 * sz, y = cy + (r() - 0.5) * 24 * sz, rx = (38 + r() * 86) * sz, ry = rx * (0.2 + r() * 0.12), a = 0.1 + r() * 0.17;
        for (const ox of [-w, 0, w]) { g.save(); g.translate(x + ox, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, -rx * 0.25, 0, 0, 0, rx); gr.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore(); } } }
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.22, 'rgba(0,0,0,1)'); f.addColorStop(0.8, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = f; g.fillRect(0, 0, w, h); });
  ct.wrapS = THREE.RepeatWrapping; ct.repeat.set(2, 1); ct.colorSpace = THREE.SRGBColorSpace;
  const st = tex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.055, 'rgba(255,255,255,1)'); gr.addColorStop(0.09, 'rgba(255,255,255,.5)'); gr.addColorStop(0.3, 'rgba(255,255,255,.13)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
  G3.cloud = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 6, 0, TAU, 0.84, 0.7), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, side: THREE.BackSide })); G3.cloud.renderOrder = -9;
  G3.sunGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); G3.sunGlow.renderOrder = -8;
  G3.cloud.frustumCulled = G3.sunGlow.frustumCulled = false; G3.sky.add(G3.cloud, G3.sunGlow);
  /* 圓形假陰影（人物與車輛） */
  const bg = new THREE.CircleGeometry(0.5, 12); bg.rotateX(-Math.PI / 2);
  G3.blob = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 }), 120);
  G3.blob.frustumCulled = false; G3.blob.count = 0; G3.blob.renderOrder = 5; sc.add(G3.blob);
  initPools(); fxInit(); applyQuality(); window.addEventListener('resize', resizeGfx);
}
function applyQuality() {
  const o = SAVE.opt.gfx, dpr = Math.min(window.devicePixelRatio || 1, 1.5), q0 = o === 'low' ? QLV[4] : o === 'mid' ? QLV[1] : o === 'high' ? QLV[0] : QLV[GQ.lv], q = { sc: q0.sc || dpr, sh: q0.sh, fx: q0.fx };
  G3.q = q; const sun = G3.sun, on = q.sh > 0;
  if (sun.castShadow !== on) { sun.castShadow = on; if (G3.warm) { try { G3.renderer.compile(G3.scene, G3.camera); } catch (e) {} } }      // 開關陰影會換一批著色器：一次過編好，不要邊轉身邊編
  if (on && sun.shadow.mapSize.x !== q.sh) { sun.shadow.mapSize.set(q.sh, q.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  G3.shadowAt = null; FX.rate = q.fx; FX.cap = Math.round(FX.max * (0.35 + 0.65 * q.fx)); resizeGfx();
}
/* 「部署中…」的遮罩後面做：把場景裡所有材質的著色器一次過編好，再先畫掉第一幀（上載模型和貼圖、畫陰影貼圖）。
   不這樣做的話，瀏覽器要到「第一次看見」某樣東西才臨時編譯——開打後第一次轉身、第一次有人擲汽油彈、第一次打開建造輪盤，畫面都會頓一下。
   G3.warm 是一組永遠不顯示的小方塊，每種材質各一個：就算這張地圖一開始沒有用到某種材質，它的著色器也會預先編好。 */
function prewarm() {
  if (!G3.warm) { const g = new THREE.BoxGeometry(0.02, 0.02, 0.02); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    G3.warm = new THREE.Group(); G3.warm.visible = false; G3.warm.position.set(0, -500, 0); G3.scene.add(G3.warm); G3.warmGeo = g; G3.warmSeen = new Set(); }
  for (const k in CATA_COL) cataMat(k);
  for (const k in G3.mat) { const m = G3.mat[k]; if (!m || !m.isMaterial || G3.warmSeen.has(m)) continue; G3.warmSeen.add(m);
    const o = /I$/.test(k) ? new THREE.InstancedMesh(G3.warmGeo, m, 1) : new THREE.Mesh(G3.warmGeo, m); o.frustumCulled = false; G3.warm.add(o); }
  try { const sun = G3.sun, on = sun.castShadow;
    /* 有陰影、無陰影各是一套著色器：兩套都先編好，之後自動畫質開關陰影時就不用臨場編譯（那一下會頓住） */
    if (SAVE.opt.gfx === 'auto') { sun.castShadow = !on; G3.renderer.compile(G3.scene, G3.camera); sun.castShadow = on; }
    G3.renderer.compile(G3.scene, G3.camera); renderFrame(0.016); } catch (e) { if (window.console) console.warn('prewarm: ' + (e && e.stack || e)); }
}
function resizeGfx() { const w = window.innerWidth, h = window.innerHeight; G3.renderer.setPixelRatio(G3.q ? G3.q.sc : 1); G3.renderer.setSize(w, h, false); G3.camera.aspect = w / h; G3.camera.updateProjectionMatrix(); }
/* 每幀呼叫：量度幀時間；自動模式下卡就降級，跟得上螢幕更新率一段時間就試着升一級。
   升級後又卡，就退回並記住：這一級要隔愈來愈久才再試（90 秒、3 分鐘、6 分鐘……） */
function qualityStore() { SAVE.gq = { lv: GQ.lv, badN: GQ.badN }; storeSave(); }
function qualityHold(sec) { GQ.t = -(sec || 3); GQ.good = 0; }                 // 載入新場景、切換畫面後的頭幾秒不作判斷（那時的卡頓不代表畫質太高）
function qualityTick(dtReal) {
  GQ.frames++; GQ.acc += dtReal; if (dtReal > GQ.worstW) GQ.worstW = dtReal; if (GQ.acc >= 0.5) { GQ.fps = Math.round(GQ.frames / GQ.acc); GQ.frames = 0; GQ.acc = 0; GQ.worst = Math.round(GQ.worstW * 1000); GQ.worstW = 0; }
  if (document.hidden || dtReal > 0.2) { GQ.t = Math.min(GQ.t, -0.5); return; }
  const ms = dtReal * 1000; GQ.ft = GQ.ft * 0.92 + ms * 0.08; GQ.t += dtReal; if (GQ.t < 0) { GQ.ft = Math.min(GQ.ft, 20); return; }
  if (GQ.ft < GQ.best) GQ.best = Math.max(4, GQ.ft);                             // 見過最短的幀時間 ≈ 螢幕的更新間隔
  if (SAVE.opt.gfx !== 'auto' || GQ.t < 1.6) return; const now = performance.now();
  if (GQ.ft > Math.max(23, GQ.best * 1.4) && GQ.lv < QLV.length - 1) { GQ.bad[GQ.lv] = now; GQ.badN[GQ.lv] = (GQ.badN[GQ.lv] || 0) + 1; GQ.lv++; GQ.t = 0; GQ.good = 0; applyQuality(); qualityStore(); }
  else if (GQ.ft < GQ.best * 1.12 + 0.6) { GQ.good += GQ.t - 1.0; GQ.t = 1.0; const up = GQ.lv - 1, wait = 90000 * Math.pow(2, Math.min(4, (GQ.badN[up] || 1) - 1));
    if (GQ.good > 6 && up >= 0 && !(GQ.bad[up] && now - GQ.bad[up] < wait)) { GQ.lv = up; GQ.good = 0; GQ.t = 0; applyQuality(); qualityStore(); } }
  else { GQ.good = 0; GQ.t = 1.0; }
}
const _sunZ = new THREE.Vector3(0, 0, 1), _sunV = new THREE.Vector3();
function applyMood(id) {
  const m = G3.mood = typeof id === 'object' ? id : (MOOD[id] || MOOD.tst), sc = G3.scene, top = new THREE.Color(m.top), hor = new THREE.Color(m.hor), pos = G3.sky.geometry.attributes.position, col = G3.sky.geometry.attributes.color, t = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const k = clamp(pos.getY(i) / 2600, -0.2, 1); t.copy(hor).lerp(top, Math.pow(clamp(k * 1.6, 0, 1), 0.7)); if (k < 0) t.lerp(new THREE.Color(m.fog), 1); col.setXYZ(i, t.r, t.g, t.b); }
  col.needsUpdate = true; sc.fog.color.setHex(m.fog); sc.fog.near = m.fogN; sc.fog.far = m.fogF; sc.background = new THREE.Color(m.fog);
  G3.hemi.color.setHex(m.hS); G3.hemi.groundColor.setHex(m.hG); G3.hemi.intensity = Math.PI * m.hI; G3.sun.color.setHex(m.sun); G3.sun.intensity = Math.PI * m.sunI;
  for (const k of ['mark', 'sign']) if (G3.mat[k]) G3.mat[k].color.setScalar(m.basic);
  if (G3.mat.skyline) G3.mat.skyline.color.setHex(m.fog);
  /* 雲的顏色由天邊的顏色帶出來：白天近白，黃昏帶橙，入夜是暗藍；太陽（入夜就是月亮）放在光射過來的方向，越貼近地平線那團光越大 */
  const day = clamp((m.basic - 0.55) / 0.45, 0, 1), cm = G3.cloud.material, sg = G3.sunGlow, dl = hyp3(m.dir[0], m.dir[1], m.dir[2]) || 1, dx = m.dir[0] / dl, dy = m.dir[1] / dl, dz = m.dir[2] / dl, sk = m.sunK === undefined ? 1 : m.sunK;
  cm.color.copy(hor).lerp(t.setRGB(1, 1, 1), 0.25 + 0.5 * day).multiplyScalar(0.68 + 0.32 * day); cm.opacity = 0.5 + 0.4 * day;
  sg.position.set(dx * 2400, dy * 2400, dz * 2400); sg.quaternion.setFromUnitVectors(_sunZ, _sunV.set(-dx, -dy, -dz)); sg.scale.setScalar(lerp(1500, 950, clamp(dy * 1.6, 0, 1)));
  sg.material.color.setHex(m.sun); sg.material.opacity = clamp(m.sunI, 0.3, 1) * (0.5 + 0.5 * day) * sk; sg.visible = sk > 0;
  { const w = G3.water; w.top.value.copy(top); w.hor.value.copy(hor); w.sun.value.setHex(m.sun).multiplyScalar(m.sunI * sk); w.dir.value.set(dx, dy, dz); }
  /* 入夜：窗亮燈、街燈在地上照出一圈光（見 11_build.js） */
  const lit = clamp((0.92 - m.basic) / 0.3, 0, 1); for (const k of LITK) if (G3.mat[k]) G3.mat[k].emissiveIntensity = lit * 0.9;
  if (G3.mat.pool) { G3.mat.pool.opacity = lit * 0.5; G3.mat.pool.visible = lit > 0.03; }
  FX.matN.uniforms.fogColor.value.setHex(m.fog); for (const mt of [FX.matN, FX.matA]) { mt.uniforms.fogNear.value = m.fogN; mt.uniforms.fogFar.value = m.fogF; }
  G3.shadowAt = null;
}
/* 陰影貼圖覆蓋玩家四周 250 米；只有走出中心 45 米以上才重畫一次（靜態場景，不用每幀畫） */
function sunFollow(x, y, z) {
  const m = G3.mood, s = G3.sun, a = G3.shadowAt; if (!s.castShadow) return;
  if (a && Math.abs(a[0] - x) < 45 && Math.abs(a[1] - z) < 45 && Math.abs(a[2] - y) < 30) return;
  G3.shadowAt = [x, z, y];
  /* 把陰影貼圖的中心對齊到它自己的像素格：重畫之後，陰影的邊緣落在同一批像素上，不會整片「跳」一下 */
  { const dl = hyp3(m.dir[0], m.dir[1], m.dir[2]) || 1, dx = m.dir[0] / dl, dy = m.dir[1] / dl, dz = m.dir[2] / dl, rl = hyp(dz, dx) || 1, rx = dz / rl, rz = -dx / rl, ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx, tex = 250 / (s.shadow.mapSize.x || 1024);
    const a0 = x * rx + z * rz, b0 = x * ux + y * uy + z * uz, da = Math.round(a0 / tex) * tex - a0, db = Math.round(b0 / tex) * tex - b0; x += rx * da + ux * db; y += uy * db; z += rz * da + uz * db; }
  s.target.position.set(x, y, z); s.position.set(x + m.dir[0] * 330, y + m.dir[1] * 330, z + m.dir[2] * 330); s.target.updateMatrixWorld(); G3.renderer.shadowMap.needsUpdate = true;
}
const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bp = new THREE.Vector3(), _bs = new THREE.Vector3(), _bup = new THREE.Vector3(0, 1, 0);
function blobBegin() { G3.blob.count = 0; }
function blobAdd(x, y, z, sx, sz, ang) { const b = G3.blob, i = b.count; if (i >= 120) return; _bq.setFromAxisAngle(_bup, -(ang || 0)); _bm.compose(_bp.set(x, y + 0.04, z), _bq, _bs.set(sx, 1, sz)); b.setMatrixAt(i, _bm); b.count = i + 1; }
function blobEnd() { G3.blob.instanceMatrix.needsUpdate = true; }

/* ---------- 粒子：煙、火、塵、水 ---------- */
const FX = { max: 1300, cap: 1300, n: 0, rate: 1 };
function fxInit() {
  const N = FX.max; FX.x = new Float32Array(N * 3); FX.v = new Float32Array(N * 3); FX.life = new Float32Array(N); FX.age = new Float32Array(N); FX.s0 = new Float32Array(N); FX.s1 = new Float32Array(N);
  FX.c = new Float32Array(N * 3); FX.a = new Float32Array(N); FX.g = new Float32Array(N); FX.dr = new Float32Array(N); FX.add = new Uint8Array(N); FX.ord = new Uint16Array(N); FX.dep = new Float32Array(N);
  const mk = add => {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('ofs', new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('sz', new THREE.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col', new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: add ? G3.tex.puff : G3.tex.smoke }, fogColor: { value: new THREE.Color() }, fogNear: { value: 100 }, fogFar: { value: 700 }, addK: { value: add ? 1 : 0 } },
      /* 貼近鏡頭的粒子會蓋滿整個畫面、最耗填充率：2 米內淡出並直接丟棄，畫面上的大小也有上限 */
      vertexShader: 'attribute vec3 ofs; attribute float sz; attribute vec4 col; varying vec4 vCol; varying vec2 vUv; varying float vFog; uniform float fogNear; uniform float fogFar;\nvoid main(){ vUv=uv; vec4 mv=viewMatrix*vec4(ofs,1.0); float d=-mv.z; float nf=smoothstep(0.7,2.6,d); vCol=vec4(col.rgb,col.a*nf); float s=min(sz,d*0.8); mv.xy+=position.xy*s; gl_Position=(vCol.a<0.012)?vec4(2.0,2.0,2.0,1.0):projectionMatrix*mv; vFog=smoothstep(fogNear,fogFar,d); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 fogColor; uniform float addK; varying vec4 vCol; varying vec2 vUv; varying float vFog;\nvoid main(){ float a=texture2D(map,vUv).a*vCol.a; if(a<0.01) discard; vec3 c=mix(vCol.rgb,mix(fogColor,vec3(0.0),addK),vFog); gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = add ? 21 : 20; G3.scene.add(m); return m;
  };
  makeTextures(); FX.mN = mk(false); FX.mA = mk(true); FX.matN = FX.mN.material; FX.matA = FX.mA.material;
}
const _fc = new THREE.Color(), _fcc = new Map();
function fx(add, x, y, z, vx, vy, vz, life, s0, s1, hex, a, grav, drag) {
  let i = FX.n; if (i >= FX.cap) { i = (Math.random() * FX.cap) | 0; } else FX.n++;
  FX.x[i * 3] = x; FX.x[i * 3 + 1] = y; FX.x[i * 3 + 2] = z; FX.v[i * 3] = vx; FX.v[i * 3 + 1] = vy; FX.v[i * 3 + 2] = vz; FX.life[i] = life; FX.age[i] = 0; FX.s0[i] = s0; FX.s1[i] = s1;
  let c = _fcc.get(hex); if (!c) { _fc.setHex(hex); c = [_fc.r, _fc.g, _fc.b]; _fcc.set(hex, c); }
  FX.c[i * 3] = c[0]; FX.c[i * 3 + 1] = c[1]; FX.c[i * 3 + 2] = c[2]; FX.a[i] = a; FX.g[i] = grav || 0; FX.dr[i] = drag || 0; FX.add[i] = add ? 1 : 0;
}
function fxUpdate(dt, minY) {              // minY：只推進這個高度以上的粒子（暫停時打開圖鑑：展示台在高空，戰場上的粒子要保持凍結）
  const X = FX.x, V = FX.v; if (FX.n > FX.cap) FX.n = FX.cap;
  for (let i = 0; i < FX.n; i++) {
    if (minY !== undefined && X[i * 3 + 1] < minY) continue;
    FX.age[i] += dt;
    if (FX.age[i] >= FX.life[i]) { const j = --FX.n; if (i !== j) { for (let k = 0; k < 3; k++) { X[i * 3 + k] = X[j * 3 + k]; V[i * 3 + k] = V[j * 3 + k]; FX.c[i * 3 + k] = FX.c[j * 3 + k]; }
        FX.life[i] = FX.life[j]; FX.age[i] = FX.age[j]; FX.s0[i] = FX.s0[j]; FX.s1[i] = FX.s1[j]; FX.a[i] = FX.a[j]; FX.g[i] = FX.g[j]; FX.dr[i] = FX.dr[j]; FX.add[i] = FX.add[j]; } i--; continue; }
    const d = Math.max(0, 1 - FX.dr[i] * dt); V[i * 3] *= d; V[i * 3 + 1] = V[i * 3 + 1] * d - FX.g[i] * dt; V[i * 3 + 2] *= d;
    X[i * 3] += V[i * 3] * dt; X[i * 3 + 1] += V[i * 3 + 1] * dt; X[i * 3 + 2] += V[i * 3 + 2] * dt;
  }
}
function fxDraw() {
  const cam = G3.camera, e = cam.matrixWorldInverse.elements, n = FX.n, ord = FX.ord, dep = FX.dep, X = FX.x;
  for (let i = 0; i < n; i++) { ord[i] = i; dep[i] = e[2] * X[i * 3] + e[6] * X[i * 3 + 1] + e[10] * X[i * 3 + 2]; }
  const idx = ord.subarray(0, n); if (n > 1) idx.sort((a, b) => dep[a] - dep[b]);
  let nN = 0, nA = 0; const gN = FX.mN.geometry, gA = FX.mA.geometry;
  for (let q = 0; q < n; q++) {
    const i = idx[q], add = FX.add[i], g = add ? gA : gN, k = add ? nA++ : nN++, t = FX.age[i] / FX.life[i];
    const o = g.attributes.ofs.array, s = g.attributes.sz.array, c = g.attributes.col.array;
    o[k * 3] = X[i * 3]; o[k * 3 + 1] = X[i * 3 + 1]; o[k * 3 + 2] = X[i * 3 + 2]; s[k] = lerp(FX.s0[i], FX.s1[i], t);
    c[k * 4] = FX.c[i * 3]; c[k * 4 + 1] = FX.c[i * 3 + 1]; c[k * 4 + 2] = FX.c[i * 3 + 2]; const a0 = FX.a[i]; c[k * 4 + 3] = a0 > 1 ? (a0 - 1) * Math.min(1, t * 6) * Math.min(1, (1 - t) * 2.2) : a0 * Math.min(1, t * 7) * (1 - t) * (1 - t * 0.3);      // 不透明度大於 1 的是「持久」的煙：淡入後維持濃度，最後才散
  }
  gN.instanceCount = nN; gA.instanceCount = nA;
  for (const g of [gN, gA]) { g.attributes.ofs.needsUpdate = g.attributes.sz.needsUpdate = g.attributes.col.needsUpdate = true; }
}
/* 常用效果（數量跟畫質走） */
/* 煙花爆開：一下白光，兩種顏色的火星向四方飛散、慢慢下墜，留下一小團煙 */
const FW_COLS = [[0xff5a4d, 0xffd27a], [0x7dff9a, 0xffffff], [0x6ab7ff, 0xff8ad8], [0xffc23a, 0xff6a2b]];
function fxFirework(x, y, z) {
  const C = FW_COLS[(Math.random() * FW_COLS.length) | 0], n = Math.max(16, Math.round(90 * FX.rate)); fx(1, x, y, z, 0, 0, 0, 0.2, 1.5, 8, 0xfff4d0, 1);
  for (let k = 0; k < n; k++) { const a = Math.random() * TAU, e = Math.acos(rnd(-0.3, 1)), sp = rnd(6, 14); fx(1, x, y, z, Math.cos(a) * Math.sin(e) * sp, Math.cos(e) * sp + 2, Math.sin(a) * Math.sin(e) * sp, rnd(0.7, 1.4), 0.38, 0.05, C[k & 1], 1, 7, 2.2); }
  for (let k = 0; k < 5; k++) fx(0, x + rnd(-1, 1), y + rnd(0, 1), z + rnd(-1, 1), rnd(-0.6, 0.6), rnd(0.4, 1.2), rnd(-0.6, 0.6), rnd(1.2, 2.2), 0.8, 2.6, 0xcfcac0, 0.35, 0, 1);
}
function fxDust(x, y, z, hex, n) { n = Math.max(1, Math.round((n || 5) * FX.rate)); for (let k = 0; k < n; k++) fx(0, x, y, z, rnd(-1.2, 1.2), rnd(0.3, 1.8), rnd(-1.2, 1.2), rnd(0.4, 0.9), 0.15, rnd(0.7, 1.3), hex || 0xb9b3a4, 0.5, 2, 2); }
function fxSpark(x, y, z, hex, n) { n = Math.max(1, Math.round((n || 6) * FX.rate)); for (let k = 0; k < n; k++) fx(1, x, y, z, rnd(-4, 4), rnd(0, 5), rnd(-4, 4), rnd(0.15, 0.4), 0.16, 0.03, hex || 0xffd27a, 1, 12, 1); }
/* 汽油彈落地：一團火球向上翻、火舌貼地向外捲、火星四濺、一股黑煙 */
function fxFireball(x, y, z, r) {            // 粒子的大小是整塊貼圖的邊長，看得見的火只佔中間四成，所以數字要給得大
  const q = Math.max(0.6, FX.rate); fx(1, x, y + 0.8, z, 0, 0, 0, 0.24, 3, r * 4.6, 0xfff2c4, 1); fx(1, x, y + 1.2, z, 0, 2.6, 0, 0.6, 3.2, r * 2.8, 0xff8a24, 1.9, 0, 1.2);
  for (let k = 0, n = Math.round(18 * q); k < n; k++) { const a = k / n * TAU + rnd(-0.2, 0.2), v = r / 0.38 * rnd(0.6, 1.05); fx(1, x, y + 0.4, z, Math.cos(a) * v, rnd(0.6, 2.2), Math.sin(a) * v, rnd(0.4, 0.65), rnd(2.4, 3.4), 0.8, k % 3 ? 0xff7a1f : 0xffd070, 1.85, 0, 3.2); }
  for (let k = 0, n = Math.round(12 * q); k < n; k++) fx(1, x + rnd(-0.8, 0.8), y + 0.5, z + rnd(-0.8, 0.8), rnd(-0.8, 0.8), rnd(3.8, 7.5), rnd(-0.8, 0.8), rnd(0.5, 0.9), rnd(2.6, 3.8), 0.5, k % 2 ? 0xff5a14 : 0xffb347, 1.8, 0, 0.9);
  for (let k = 0, n = Math.round(18 * q); k < n; k++) fx(1, x, y + 0.4, z, rnd(-5, 5), rnd(2.5, 8), rnd(-5, 5), rnd(0.6, 1.2), 0.3, 0.06, 0xffc46a, 1.9, 9, 0.6);
  for (let k = 0, n = Math.round(6 * q); k < n; k++) fx(0, x + rnd(-1, 1), y + 1.6, z + rnd(-1, 1), rnd(-0.6, 0.6), rnd(2.2, 4), rnd(-0.6, 0.6), rnd(1.6, 2.6), 1.8, 4.6, 0x26221f, 0.62, 0, 0.5);
}
/* 燃燒的雜物：貼着雜物的火、竄高的火舌、火星、黑煙。遊戲裡的路障和圖鑑的展示共用 */
function fxDebrisFire(x, y, z, small) {           // small：圖鑑的展示台上，煙要小一點，才不會飄出畫面
  const h = Math.random();
  if (h < 0.58) fx(1, x + rnd(-1.1, 1.1), y + rnd(0.35, 0.9), z + rnd(-1.1, 1.1), rnd(-0.3, 0.3), rnd(1.6, 3.4), rnd(-0.3, 0.3), rnd(0.4, 0.75), rnd(1.7, 2.6), 0.5, h < 0.16 ? 0xffe08a : h < 0.38 ? 0xffb238 : 0xff7a1f, 1.15);
  else if (h < 0.85) fx(1, x + rnd(-0.8, 0.8), y + rnd(0.8, 1.3), z + rnd(-0.8, 0.8), rnd(-0.35, 0.35), rnd(2.8, 4.6), rnd(-0.35, 0.35), rnd(0.5, 0.9), rnd(1.4, 2.1), 0.25, h < 0.75 ? 0xff6a1a : 0xff4a12, 1.3, 0, 0.5);
  else if (h < 0.93) fx(1, x + rnd(-0.9, 0.9), y + 0.6, z + rnd(-0.9, 0.9), rnd(-1, 1), rnd(1.5, 3.5), rnd(-1, 1), rnd(0.8, 1.4), 0.2, 0.05, 0xffc46a, 1.7, 1.2, 0.4);
  else if (small) fx(0, x + rnd(-0.3, 0.3), y + 2, z + rnd(-0.3, 0.3), rnd(-0.25, 0.25), rnd(1.1, 1.6), rnd(-0.25, 0.25), rnd(1.1, 1.5), 0.5, 1.5, 0x24211f, 0.42);
  else fx(0, x + rnd(-0.4, 0.4), y + 1.9, z + rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(1.8, 3.2), rnd(-0.4, 0.4), rnd(2, 2.8), 1, 3.6, 0x24211f, 0.5);
}
/* 爆竹的一下：一團很亮的白光和橙光、向上竄的火星、一大把紅紙屑（飄得慢、落得慢）、一團白煙，地上留下紅紙——爆完是「滿地紅」。
   last＝整串最後、最響的一下。粒子的大小是整塊貼圖的邊長，看得見的只佔中間四成，所以數字要給得大。 */
function fxCracker(x, y, z, last) {
  const q = Math.max(0.5, FX.rate), k = last ? 2.2 : 1;
  fx(1, x, y + 0.4, z, 0, 0, 0, last ? 0.16 : 0.09, 1.6 * k, 6.5 * k, 0xfff6d8, 1); fx(1, x, y + 0.5, z, 0, 1.2, 0, last ? 0.3 : 0.16, 1.4 * k, 4 * k, 0xffa63a, 1.2);
  for (let i = 0, n = Math.round((last ? 26 : 7) * q); i < n; i++) fx(1, x, y + 0.3, z, rnd(-5.5, 5.5) * k, rnd(2, 9) * k, rnd(-5.5, 5.5) * k, rnd(0.2, 0.5), 0.2, 0.04, i % 4 ? 0xffd27a : 0xfff2c4, 1.3, 13, 1);
  for (let i = 0, n = Math.round((last ? 30 : 8) * q); i < n; i++) fx(0, x, y + 0.3, z, rnd(-3.2, 3.2) * k, rnd(3, 8) * k, rnd(-3.2, 3.2) * k, rnd(1.8, 3.4), 0.3, 0.26, i % 3 ? 0xc8102e : 0xe8323a, 1, 5, 2.4);
  for (let i = 0, n = last ? 5 : 2; i < n; i++) fx(0, x + rnd(-0.5, 0.5) * k, y + 0.6, z + rnd(-0.5, 0.5) * k, rnd(-0.7, 0.7) * k, rnd(0.7, 1.8), rnd(-0.7, 0.7) * k, rnd(3, 4.6), 1.2, rnd(3.4, 5), 0xe2ded6, 0.34, 0, 0.7);
  if (last) for (let i = 0; i < 9; i++) fx(0, x + rnd(-2.2, 2.2), y + rnd(0.8, 1.8), z + rnd(-2.2, 2.2), rnd(-0.4, 0.4), rnd(0.25, 0.8), rnd(-0.4, 0.4), rnd(4.5, 6.5), 2.4, rnd(6, 8.5), 0xdedad2, 0.3, 0, 0.6);          // 爆完之後：一團硝煙在原地掛幾秒才散
  for (let i = 0, n = last ? 10 : 2; i < n; i++) fx(0, x + rnd(-1.4, 1.4) * k, y + 0.07, z + rnd(-1.4, 1.4) * k, 0, 0, 0, rnd(7, 11), 0.3, 0.3, 0xb3151f, 0.95);
}
function fxBoom(x, y, z) { fx(1, x, y + 0.4, z, 0, 0, 0, 0.16, 1, 5.5, 0xfff0c0, 1); const n1 = Math.round(12 * FX.rate), n2 = Math.round(7 * FX.rate); for (let k = 0; k < n1; k++) fx(1, x, y + 0.3, z, rnd(-7, 7), rnd(1, 8), rnd(-7, 7), rnd(0.25, 0.6), 0.25, 0.04, 0xffb347, 1, 14, 1);
  for (let k = 0; k < n2; k++) fx(0, x + rnd(-1, 1), y + 0.4, z + rnd(-1, 1), rnd(-1.5, 1.5), rnd(0.8, 2.6), rnd(-1.5, 1.5), rnd(0.9, 1.7), 0.8, rnd(2.5, 4), 0x8d8d8d, 0.5, 0, 1.2); }
