/* ==========================================================================
   20XX 場景的零件：可以開關的燈、地上的積水和倒影、布幅、圍欄、霓虹招牌、雨
   會佔地方的（燈柱、圍欄的腳）在建圖的時候登記碰撞；會變的（燈光、布、水）在開局的時候放進場景，離場就連同貼圖一起釋放
   ========================================================================== */
const _xo = new THREE.Object3D();
/* 拿走一件自己放進場景的東西，釋放它的幾何、材質和貼圖；整個引擎共用的材質和貼圖不動 */
function xFree(m) {
  const K = new Set(Object.values(G3.mat)), T = new Set(Object.values(G3.tex)); G3.scene.remove(m);
  m.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.dispose && o.isInstancedMesh) o.dispose(); for (const t of o.material ? [].concat(o.material) : []) { if (K.has(t)) continue; for (const k of ['map', 'emissiveMap']) if (t[k] && !T.has(t[k])) t[k].dispose(); if (t.userData.free) t.userData.free(); t.dispose(); } });
}

/* ---------- 貨櫃堆 ----------
   at(a, b) 是貨櫃場的座標系，yaw 是它的朝向；S＝[[a 起, 幾個長, b, 幾個闊, 幾層], …] */
const XCAN = { L: 12.19, W: 2.44, H: 2.59, col: [0x9a3b2c, 0x2f5a86, 0x3c6f52, 0xb9762e, 0x8d9499, 0x6a4a3a, 0xd9d5c8, 0x455a6b] };
function xStacks(at, yaw, S) {
  const B = WD.B.plain, sh = WD.bk('shed'), pal = XCAN.col.map(lin), dk = lin(0x1c1f22), { L, W, H } = XCAN;
  for (const [a0, nl, b, nw, nh] of S) { const len = nl * 12.6 - 0.41, wid = nw * 2.62 - 0.18; for (let i = 0; i < nl; i++) for (let j = 0; j < nw; j++) for (let k = 0, top = nh - (hash2(a0 + i * 3, b + j) < 0.3 && nh > 1 ? 1 : 0); k < top; k++) { const q = at(a0 + L / 2 + i * 12.6, b + (j - (nw - 1) / 2) * 2.62), P = boxPts(q[0], q[1], L, W, yaw), c = pal[(hash2(a0 * 1.7 + i * 5 + k * 11, b + j * 7) * 8) | 0]; sh.walls(P, k * H + 0.02, (k + 1) * H - 0.04, c, 2.4, 2.6); B.cap(P, (k + 1) * H - 0.04, shade(c, 1.12)); if (k) B.box(q[0], k * H - 0.01, q[1], L - 0.16, 0.08, W - 0.16, yaw, dk); }
    const m = at(a0 + len / 2, b); setSlabBox(m[0], m[1], len, wid, yaw, 0, nh * H, len, Math.max(1.05, wid)); }
}

/* ---------- 燈 ----------
   L＝[[x, z, 橫臂的方向], …]。o：h 燈柱多高、arm 橫臂多長、mast 高桿燈（頂上一圈燈頭）、r 地上的光圈半徑、col 光的顏色 */
const XLAMP = { h: 7.4, arm: 1.7, r: 8, col: 0xffedc4, metal: 0x6d7579 };
/* 燈柱：建圖時放好，有碰撞 */
function xLampPosts(L0, o) {
  o = Object.assign({}, XLAMP, o); const B = WD.B.plain, m = lin(o.metal); for (const [x, z, a] of L0) frail('pole', () => { const y = floorAt(x, z, 2), c = Math.cos(a), s = Math.sin(a), r = o.mast ? 0.34 : 0.12;
    B.cyl(x, y, z, r, o.h, 8, m, null, r * 0.55); B.cyl(x, y, z, r * 2.2, 0.35, 8, lin(0x8f8d86)); if (o.mast) { B.cyl(x, y + o.h - 0.25, z, 1.35, 0.2, 10, lin(0x4b5256)); for (let k = 0; k < 6; k++) { const q = k / 6 * TAU; B.box(x + Math.cos(q) * 1.45, y + o.h - 0.32, z + Math.sin(q) * 1.45, 0.75, 0.34, 0.85, -q, lin(0x2f3437)); } }
    else { B.beam([x, y + o.h - 0.12, z], [x + c * o.arm, y + o.h, z + s * o.arm], 0.08, 0.08, m); B.box(x + c * o.arm, y + o.h, z + s * o.arm, 0.95, 0.1, 0.34, -a, lin(0x4b5256)); }
    WD.posts.push([x, y, z, r, o.h, 0, -1, 0, 1]); });
}
/* 燈光：燈頭的亮面、一團光暈、地上的光圈。set(k)：0 熄、1 全亮。drop(x, z)：那一支燈柱倒了，這一盞燈沒有了 */
function xLampLight(L0, o) {
  o = Object.assign({}, XLAMP, o); const g = xAdd(new THREE.Group()), hb = new Batch(), n = L0.length, hot = new THREE.Color(o.col), off = new THREE.Color(0x23272a), P = L0.map(([x, z, a]) => { const c = Math.cos(a), s = Math.sin(a), y = floorAt(x, z, 2), e = o.mast ? 0 : o.arm; return [x + c * e, y, z + s * e, a]; });
  for (const [x, y, z, a] of P) { if (o.mast) for (let k = 0; k < 6; k++) { const q = k / 6 * TAU; hb.box(x + Math.cos(q) * 1.5, y + o.h - 0.5, z + Math.sin(q) * 1.5, 0.66, 0.06, 0.74, -q, [1, 1, 1]); hb.box(x + Math.cos(q) * 1.88, y + o.h - 0.32, z + Math.sin(q) * 1.88, 0.03, 0.3, 0.74, -q, [1, 1, 1]); } else hb.box(x, y + o.h - 0.07, z, 0.84, 0.05, 0.28, -a, [1, 1, 1]); }
  const hm = new THREE.MeshBasicMaterial({ color: off.clone() }), hd = hb.mesh(hm); g.add(hd); const add = op => ({ map: G3.tex.puff, color: o.col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), pm = new THREE.MeshBasicMaterial(Object.assign(add(0), { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, fog: true }));
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pm, n), mt = new THREE.Matrix4(), S = []; P.forEach(([x, y, z], i) => { mt.makeScale(o.r * 1.35, 1, o.r * 1.35).setPosition(x, floorAt(x, z, y + 0.4) + 0.05, z); pool.setMatrixAt(i, mt); const s = new THREE.Sprite(new THREE.SpriteMaterial(add(0))); s.position.set(x, y + o.h - 0.2, z); s.scale.setScalar(o.mast ? 9 : 3.4); g.add(s); S.push(s); }); pool.frustumCulled = false; pool.renderOrder = 4; g.add(pool);
  const q = { g, k: -1, set(k) { if (Math.abs(k - q.k) < 0.004 && k !== 0 && k !== 1) return; if (k === q.k) return; q.k = k; hm.color.copy(off).lerp(hot, k); pm.opacity = k * (o.mast ? 0.34 : 0.42); for (const s of S) { s.material.opacity = k * 0.62; s.visible = k > 0.01 && !s.userData.off; } pool.visible = k > 0.01; },
    drop(x, z) { L0.forEach((e, i) => { if (S[i].userData.off || hyp(e[0] - x, e[1] - z) > 0.7) return; S[i].userData.off = true; S[i].visible = false; pool.setMatrixAt(i, mt.makeScale(0, 0, 0)); pool.instanceMatrix.needsUpdate = true; const A = hd.geometry.attributes.position, w = A.count / n; for (let j = i * w; j < (i + 1) * w; j++) A.setY(j, -60); A.needsUpdate = true; }); } }; q.set(0); GS.x.lq.push(q); return q;
}
/* 着燈：閃兩下，然後穩定；t＝着了多少秒 */
const xStrike = t => t <= 0 ? 0 : t < 0.12 ? 0.8 : t < 0.3 ? 0.1 : t < 0.42 ? 0.7 : t < 0.55 ? 0.25 : Math.min(1, 0.55 + (t - 0.55) * 0.5);

/* ---------- 積水：平放在地上的一灘灘水，映出加進 objs 的東西（燈牌、燈光、布幅） ----------
   鏡中的畫面用一部左右相同、上下對稱的攝影機另外畫一次（只畫 objs，用第 3 層分開），貼到水面上。畫質「低」就不畫倒影，水面只剩一層暗光 */
const XMIR = { w: 640, h: 360, layer: 3 };
function xMirror(list, objs, o) {
  o = Object.assign({ y: 0.03, tint: 0x10161e, k: 1, rough: 0.006 }, o); const pos = [], al = [], ix = []; for (const [x, z, rx, rz, a] of list) { const n = 22, c = Math.cos(a || 0), s = Math.sin(a || 0), b0 = pos.length / 3, y = floorAt(x, z, 1) + o.y, R = mulberry((x * 13 + z * 7) | 0); pos.push(x, y, z); al.push(1); const w = [R() * 6, R() * 6]; for (const [m, v] of [[0.78, 1], [1, 0]]) for (let i = 0; i < n; i++) { const t = i / n * TAU, r = m * (1 + 0.16 * Math.sin(t * 3 + w[0]) + 0.1 * Math.sin(t * 5 + w[1])), px = Math.cos(t) * rx * r, pz = Math.sin(t) * rz * r; pos.push(x + px * c - pz * s, y, z + px * s + pz * c); al.push(v); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(b0, b0 + 1 + j, b0 + 1 + i, b0 + 1 + i, b0 + 1 + j, b0 + 1 + n + j, b0 + 1 + i, b0 + 1 + n + j, b0 + 1 + n + i); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('al', new THREE.Float32BufferAttribute(al, 1)); geo.setIndex(ix); const rt = new THREE.WebGLRenderTarget(XMIR.w, XMIR.h, { samples: 0 }), U = { uT: { value: rt.texture }, uM: { value: new THREE.Matrix4() }, uC: { value: new THREE.Color(o.tint) }, uF: { value: new THREE.Color(o.tint) }, uK: { value: 0 }, uR: { value: o.rough }, uS: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7,
    vertexShader: 'attribute float al; uniform mat4 uM; varying vec4 vP; varying vec3 vW; varying float vA; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = uM * w; vW = w.xyz; vA = al; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform sampler2D uT; uniform vec3 uC, uF; uniform float uK, uR, uS; varying vec4 vP; varying vec3 vW; varying float vA; void main(){ vec2 q = vP.xy / vP.w; vec2 n = vec2(sin(vW.x * 9.0 + uS * 2.1) + sin(vW.z * 13.0 - uS * 2.7), sin(vW.z * 7.0 + uS * 1.9) + sin(vW.x * 15.0 + uS * 3.1)); vec3 r = texture2D(uT, q + n * uR).rgb * 0.6 + texture2D(uT, q + n * uR * 2.6 + vec2(0.0, 0.006)).rgb * 0.4; vec3 v = normalize(cameraPosition - vW); float f = mix(0.42, 1.0, pow(1.0 - clamp(v.y, 0.0, 1.0), 2.0)); gl_FragColor = vec4(mix(uC, uF, f * f) + r * f * uK, vA * 0.88); \n#include <colorspace_fragment>\n }' });
  mat.userData.free = () => rt.dispose(); const m = xAdd(new THREE.Mesh(geo, mat)); m.renderOrder = 3; m.frustumCulled = false; const cam = new THREE.PerspectiveCamera(); cam.layers.set(XMIR.layer); const d = new THREE.Vector3(), up = new THREE.Vector3(), tg = new THREE.Vector3(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), y0 = o.y, cx = list.reduce((a, q) => a + q[0], 0) / list.length, cz = list.reduce((a, q) => a + q[1], 0) / list.length, far = o.far || 160, seen = objs.slice(); for (const q of objs) q.traverse(e => e.layers.enable(XMIR.layer));
  GS.x.warm.push(() => { const r = G3.renderer; r.setRenderTarget(rt); for (const q of seen) r.compile(q, cam, G3.scene); r.setRenderTarget(null); });          // 倒影是另外畫的一遍，着色器也要另外一套：開局前先編譯好
  return { add(q) { seen.push(q); q.traverse(e => e.layers.enable(XMIR.layer)); }, rain(v) { U.uR.value = o.rough * (1 + v * 0.8); }, draw() {
    const c = G3.camera, near = hyp(c.position.x - cx, c.position.z - cz) < far, on = near && SAVE.opt.gfx !== 'low' && c.position.y > y0 + 0.1; m.visible = near; if (!near) return; U.uS.value = GS.t % 1000; U.uF.value.copy(G3.scene.fog.color).multiplyScalar(0.92); U.uK.value = on ? o.k : 0; if (!on) return;
    c.getWorldDirection(d); up.set(0, 1, 0).applyQuaternion(c.quaternion); cam.position.set(c.position.x, 2 * y0 - c.position.y, c.position.z); cam.up.set(up.x, -up.y, up.z); tg.set(cam.position.x + d.x, cam.position.y - d.y, cam.position.z + d.z); cam.lookAt(tg); cam.projectionMatrix.copy(c.projectionMatrix); cam.projectionMatrixInverse.copy(c.projectionMatrixInverse); cam.updateMatrixWorld();
    U.uM.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); const r = G3.renderer, sh = r.shadowMap.autoUpdate, a = r.getClearAlpha(); r.getClearColor(_xcc); m.visible = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.clear(); r.render(G3.scene, cam); r.setRenderTarget(null); r.setClearColor(_xcc, a); r.shadowMap.autoUpdate = sh; m.visible = true; } };
}
const _xcc = new THREE.Color();

/* ---------- 濕地的反光：每一盞街燈在地上拖出一條光，由燈腳伸向看的人 ----------
   L＝[[x, y, z, 燈離地多高, 顏色], …]（y 是地面）；只畫鏡頭附近的 n 條 */
function xWet(L, n) {
  const tx = canvasTex(32, 128, (g, w, h) => { for (let y = 0; y < h; y++) { const v = y / h, a = Math.pow(Math.sin(v * Math.PI), 1.3) * (0.86 + 0.14 * Math.sin(v * 83) * Math.sin(v * 31 + 1)), q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,' + clamp(a, 0, 1).toFixed(3) + ')'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, y, w, 1); } });
  const mat = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), m = xAdd(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, n)), col = new THREE.Color(); m.frustumCulled = false; m.renderOrder = 4; m.count = 0; L = L.map(q => ({ x: q[0], y: q[1], z: q[2], h: q[3], c: new THREE.Color(q[4]), on: 1 }));
  const w = { L, k: 1, drop(x, z) { for (const q of L) if (hyp(q.x - x, q.z - z) < 2.4) q.off = true; }, draw() { const c = G3.camera.position; let j = 0; for (const q of L) { if (j >= n) break; if (q.off) continue; const dx = c.x - q.x, dz = c.z - q.z, d = hyp(dx, dz); if (d > 95 || d < 1.5 || q.on <= 0 || Math.abs(c.y - q.y) > 24) continue; const e = Math.max(0.6, c.y - q.y), p = d * q.h / (q.h + e), a = p * 0.3, b = Math.min(d - 0.4, p * 1.06), t = (a + b) / 2, g = this.k * q.on * 0.5 * clamp(1.5 - d / 70, 0, 1); if (g <= 0.01 || b <= a) continue; _xo.position.set(q.x + dx / d * t, q.y + 0.045, q.z + dz / d * t); _xo.rotation.set(0, Math.atan2(dx, dz), 0); _xo.scale.set(0.9 + d * 0.02, 1, b - a); _xo.updateMatrix(); m.setMatrixAt(j, _xo.matrix); m.setColorAt(j, col.copy(q.c).multiplyScalar(g)); j++; } m.count = j; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }; GS.x.lq.push(w); return w;
}

/* ---------- 布幅：由上緣掛着，k＝展開了多少（0 只展開一半，下半截摺成一疊；1 完全展開） ---------- */
function xBanner(tex, w, h, x, y, z, yaw, o) {
  o = Object.assign({ min: 0.42, folds: 9, glow: 0.4 }, o); const nx = 26, ny = 20, geo = new THREE.PlaneGeometry(w, h, nx, ny), mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.glow }), m = xAdd(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); m.rotation.y = yaw; m.frustumCulled = false; const P = geo.attributes.position, N = P.count;
  const q = { m, k: 0, to: 0, t: 0, tick(dt, first) { q.t += dt; q.k += clamp(q.to - q.k, -dt * 0.4, dt * 0.4); if (!first && !xNear(x, z, 190)) return; const k = ease(q.k), D = h * lerp(o.min, 1, k), f = 1 - k, wd = o.wind || 1; for (let i = 0; i < N; i++) { const u = (i % (nx + 1)) / nx, v = ((i / (nx + 1)) | 0) / ny, s = Math.max(0, v - 0.22) / 0.78; P.setXYZ(i, (u - 0.5) * w * (1 - 0.03 * v), -D * v + f * 0.08 * Math.sin(u * 7 + q.t), 0.1 + f * 0.2 * Math.sin(s * Math.PI * o.folds + u * 1.6) * (s > 0 ? 1 : 0) + wd * v * (0.16 + 0.22 * k) * Math.sin(q.t * 1.7 - v * 3.2 + u * 4.4) + wd * v * 0.09 * Math.sin(q.t * 3.9 + u * 9)); } P.needsUpdate = true; geo.computeVertexNormals(); } }; q.tick(0.01, true); return q;
}

/* ---------- 圍欄：一段段鐵馬，建圖時登記碰撞；推倒之後不再擋路 ----------
   L＝[[x, z, yaw], …]，每段 2.4 米。start 時用 xFences 畫出來，fall(i, 延遲) 推倒 */
const XFEN = 2.4;
function xFencePosts(key, L0) { WD[key] = L0.map(([x, z, yaw]) => { const y = floorAt(x, z, 2); setSlabBox(x, z, XFEN, 0.3, yaw, y, y + 1.15, XFEN, 1.05); return WD.sh.ops[WD.sh.ops.length - 1]; }); WD[key].forEach((o, i) => { o.fr = WD.frail.push({ k: 'fence', v0: 0, v1: 0, o: [o], p0: 0, p1: 0, t: -1, m: null, fen: [key, i] }); }); }
function xFences(key, L0) {
  const b = new Batch(), ir = lin(0x9aa3a8), fr = lin(0x4a5257); b.box(0, 1.08, 0, XFEN, 0.06, 0.06, 0, ir); b.box(0, 0.22, 0, XFEN, 0.05, 0.05, 0, ir); for (const s of [-1, 1]) { b.box(s * XFEN / 2, 0.55, 0, 0.06, 1.1, 0.06, 0, ir); b.box(s * 0.85, 0.05, 0, 0.07, 0.06, 0.8, 0, fr); } for (let i = 1; i < 12; i++) b.box(-XFEN / 2 + i * 0.2, 0.65, 0, 0.025, 0.84, 0.025, 0, ir); b.box(0, 0.72, 0.04, 1.3, 0.34, 0.02, 0, lin(0x2a4f8f));
  const geo = b.mesh(G3.mat.plain).geometry; geo.userData.keep = false; const F = L0.map(([x, z, yaw], i) => { const m = xAdd(new THREE.Mesh(geo, G3.mat.plain)); m.position.set(x, floorAt(x, z, 2), z); m.rotation.order = 'YXZ'; m.rotation.y = yaw; return { m, t: -1, st: 0, d: hash2(x, z) < 0.5 ? 1 : -1, i }; });
  return WD.fenOf[key] = { F, fall(i, w) { const q = F[i]; if (q && !q.st) { q.st = 1; q.t = -(w || 0); } }, tick(dt) { for (const q of F) { if (q.st !== 1) continue; q.t += dt; if (q.t < 0) continue; if (q.t - dt < 0) { const o = WD[key][q.i]; o.lo = o.hi = 1e6; sfx('clank', q.m.position.x, q.m.position.z, 0.6); } const k = Math.min(1, q.t / 0.55); q.m.rotation.x = q.d * k * k * (Math.PI / 2 - 0.04); q.m.position.y = floorAt(q.m.position.x, q.m.position.z, 2) + 0.04 * k; if (k >= 1) { q.st = 2; sfx('clank', q.m.position.x, q.m.position.z, 0.9); } } } };
}

/* ---------- 直身霓虹招牌：伸出街外的一塊，兩面都有字。k：1 着燈、0 熄了（仍然看得見一塊暗牌） ---------- */
function xNeon(text, col, x, y, z, nx, nz, h) {
  const n = [...text].length, W = 128, H = 150 * n + 40, tx = canvasTex(W, H, (g, w, hh) => { g.fillStyle = '#15171c'; g.fillRect(0, 0, w, hh); g.strokeStyle = col; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, hh - 16); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px ' + XFONT; g.fillStyle = col; [...text].forEach((c, i) => g.fillText(c, w / 2, 20 + 75 + i * 150)); });
  const w = h * W / H, g = xAdd(new THREE.Group()), mat = new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x + nx * (w / 2 + 0.5), y, z + nz * (w / 2 + 0.5)); m.rotation.y = xFace(-nz, nx); g.add(m); const b = new Batch(), yaw = Math.atan2(-nz, nx); for (const e of [-0.42, 0.42]) b.box(x + nx * 0.25, y + h * e, z + nz * 0.25, 0.6, 0.06, 0.06, yaw, lin(0x2b2f33)); g.add(b.mesh(G3.mat.plain));
  const hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: col, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); hl.position.copy(m.position); hl.scale.set(w * 3.4, h * 1.7, 1); g.add(hl); const on = new THREE.Color(0xffffff), off = new THREE.Color(0x2a2a30); return { g, x, z, set(k) { mat.color.copy(off).lerp(on, k); hl.material.opacity = k * 0.3; hl.visible = k > 0.02; } };
}

/* ---------- 雨：鏡頭四周的一團雨絲，跟着鏡頭走；k＝雨勢 ---------- */
function xRain(n) {
  const S = new Float32Array(n * 6), E = new Float32Array(n * 2), r = mulberry(77); for (let i = 0; i < n; i++) { const x = r(), y = r(), z = r(); S.set([x, y, z, x, y, z], i * 6); E[i * 2 + 1] = 1; } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(S, 3)); geo.setAttribute('e', new THREE.BufferAttribute(E, 1)); const U = { uP: { value: new THREE.Vector3() }, uT: { value: 0 }, uA: { value: 0.3 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'attribute float e; uniform vec3 uP; uniform float uT; varying float vA; void main(){ vec3 R = vec3(34.0, 15.0, 34.0); vec3 q = position * R; q.y -= uT * (15.0 + fract(position.x * 57.0) * 5.0); q.x += uT * 1.6; q = mod(q - uP + R * 0.5, R) - R * 0.5; vA = 1.0 - smoothstep(9.0, 17.0, length(q.xz)); q += uP; q.y += e * 0.5; q.x -= e * 0.05; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }', fragmentShader: 'uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(0.72, 0.8, 0.9, uA * vA); }' }), m = xAdd(new THREE.LineSegments(geo, mat)); m.frustumCulled = false; m.renderOrder = 8;
  const q = { k: 1, sT: 0, tick(dt) { U.uT.value += dt; if (U.uT.value > 600) U.uT.value -= 600; U.uP.value.copy(G3.camera.position); U.uA.value = 0.26 + 0.24 * q.k; geo.setDrawRange(0, 2 * Math.round(n * (SAVE.opt.gfx === 'low' ? 0.5 : 1) * clamp(q.k, 0, 1))); const c = G3.camera.position; if (FX.rate > 0.2) for (let k = 0; k < Math.round(3 * q.k * FX.rate + Math.random()); k++) { const x = c.x + rnd(-9, 9), z = c.z + rnd(-9, 9); fx(1, x, floorAt(x, z, c.y) + 0.04, z, 0, 0.5, 0, 0.13, 0.05, 0.16, 0xa9bccc, 0.4); }
    q.sT -= dt; if (q.sT <= 0) { q.sT = 2.6; sfx('rain', PL.x, PL.z, 0.25 + 0.75 * q.k, true); } } }; return q;
}

/* 由街上的 (x, z) 沿 -(nx, nz) 望過去，最先碰到的樓宇外牆：[x, z, nx, nz] */
function xNearWall(x, z, nx, nz) { const l = hyp(nx, nz) || 1; nx /= l; nz /= l; const x0 = x + nx * 9, z0 = z + nz * 9; for (let d = 0; d < 26; d += 0.25) { const px = x0 - nx * d, pz = z0 - nz * d; if (inWorld(px, pz) && WD.hi[cellOf(px, pz)] > 5 && WD.kind[cellOf(px, pz)] !== 2) return [px + nx * 0.2, pz + nz * 0.2, nx, nz]; } return [x, z, nx, nz]; }

/* ---------- 停在路上的巴士（bus）和貨車（lorry）：純佈景，和街道合成一塊畫；車身是實心的，人可以躲在後面。ang＝車頭方向。的士、小巴、私家車和客貨車是真的車（見 xCivs） ---------- */
const xCar = (k, x, z, ang) => frail('truck', () => xCar1(k, x, z, ang));
function xCar1(k, x, z, ang) {
  const D = { bus: [10.6, 2.5, 4.3], lorry: [7.2, 2.3, 3.0] }[k], B = WD.B.plain, y = floorAt(x, z, 1), c = Math.cos(ang), s = Math.sin(ang), L0 = D[0], W = D[1], H = D[2], gl = lin(0x1d262d), bk = lin(0x17191c), body = lin(k === 'bus' ? 0xd8c08a : 0xdfe3e4), bx = (f, r, h, l, w, t, cl, tp) => B.box(x + c * f - s * r, y + h + t / 2, z + s * f + c * r, l, t, w, -ang, cl, tp);
  for (const f of k === 'bus' ? [-0.3, 0.32] : [-0.31, 0.31]) for (const r of [-1, 1]) bx(f * L0, r * (W / 2 - 0.12), 0, 0.95, 0.24, 0.95, bk);
  if (k === 'bus') { bx(0, 0, 0.32, L0, W, 0.95, body); bx(0, 0, 1.27, L0 - 0.1, W - 0.06, 0.85, gl); bx(0, 0, 2.12, L0, W, 0.6, body); bx(0, 0, 2.72, L0 - 0.1, W - 0.06, 0.85, gl); bx(0, 0, 3.57, L0, W, 0.35, body, lin(0xe8e6de)); for (let i = -4; i <= 4; i++) for (const r of [-1, 1]) for (const h of [1.27, 2.72]) bx(i * 1.15, r * (W / 2 - 0.02), h, 0.1, 0.05, 0.85, body); }
  else { bx(L0 / 2 - 0.95, 0, 0.42, 1.9, W, 1.0, lin(0x3f6f8f)); bx(L0 / 2 - 0.95, 0, 1.42, 1.7, W * 0.94, 0.6, gl); bx(L0 / 2 - 0.95, 0, 2.02, 1.8, W * 0.96, 0.18, lin(0x3f6f8f)); bx(-1.05, 0, 0.62, L0 - 2.2, W, 2.3, body, lin(0xeef0ee)); bx(-0.2, 0, 0.42, L0 - 0.4, 0.9, 0.2, bk); }
  for (const r of [-1, 1]) { bx(L0 / 2, r * (W / 2 - 0.28), 0.56, 0.05, 0.34, 0.17, lin(0xf4f0dc)); bx(-L0 / 2, r * (W / 2 - 0.26), 0.58, 0.05, 0.28, 0.17, lin(0x8f1a16)); }
  setSlabBox(x, z, L0, W, -ang, y, y + H, L0, Math.max(1.05, W));
}
/* 公園和海旁的長櫈；yaw＝背向的方向。椅面高 0.45 米，踏得上去 */
const xBench = (x, z, yaw) => frail('wood', () => xBench1(x, z, yaw));
function xBench1(x, z, yaw) { const B = WD.B.plain, y = floorAt(x, z, 1), c = Math.cos(yaw), s = Math.sin(yaw), wd = lin(0x8a5a34), ir = lin(0x3a4044), at = (a, b) => [x + c * a + s * b, z - s * a + c * b]; for (let i = 0; i < 3; i++) { const p = at(0, -0.16 + i * 0.16), q = at(0, 0.26 + i * 0.02); B.box(p[0], y + 0.43, p[1], 1.9, 0.045, 0.13, yaw, wd); B.box(q[0], y + 0.6 + i * 0.15, q[1], 1.9, 0.11, 0.04, yaw, wd); } for (const a of [-0.75, 0.75]) { const p = at(a, 0), q = at(a, 0.26); B.box(p[0], y + 0.21, p[1], 0.07, 0.42, 0.5, yaw, ir); B.box(q[0], y + 0.66, q[1], 0.06, 0.6, 0.05, yaw, ir); } setSlabBox(x, z, 1.9, 0.56, yaw, y, y + 0.46, 1.9, 1.05); }
/* 花槽：矮石邊，裡面有泥和矮樹叢 */
const xPlanter = (x, z, w, d, yaw) => frail('stone', () => xPlanter1(x, z, w, d, yaw));
function xPlanter1(x, z, w, d, yaw) { const B = WD.B.plain, y = floorAt(x, z, 1), r = mulberry((x * 7 + z * 3) | 0), c = Math.cos(yaw), s = Math.sin(yaw), st = lin(0xb9b2a4), st2 = lin(0xcfc8ba); B.box(x, y + 0.27, z, w, 0.54, d, yaw, st, st2); B.box(x, y + 0.56, z, w - 0.44, 0.04, d - 0.44, yaw, lin(0x4a3b2c)); for (let i = 0, n = Math.round(w * d * 1.4); i < n; i++) { const a = (r() - 0.5) * (w - 0.9), b = (r() - 0.5) * (d - 0.8), k = 0.34 + r() * 0.32; B.box(x + c * a + s * b, y + 0.58 + k * 0.42, z - s * a + c * b, k, k * 0.9, k, r() * 3, lin([0x4f7f3e, 0x5f8f48, 0x3f6e36][(r() * 3) | 0])); } setSlabBox(x, z, w, d, yaw, y, y + 0.54, w, Math.max(1.05, d)); }

/* ---------- 軍營、碼頭、機場 ----------
   街道和樓宇是真實的位置；圍牆、軍艦、飛機、沙包和告示是架空的擺設，不照任何一個營區的內部佈置 */
/* 沿 ang 方向（和車頭方向一樣算法）擺放：a 向前、b 向右 */
const xLoc = (x, z, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return (a, b) => [x + c * a - s * b, z + s * a + c * b]; };

/* ---------- 軍營的圍牆：混凝土牆、牆頂的鐵絲網；P＝沿牆的折線。每三米多一格，坦克撞得倒 ---------- */
function xWall(P, h = 2.6, col = 0xc6c0ae) {
  const B = WD.B.plain, c = lin(col), t = lin(0x8c8779), w = lin(0x59626a);
  for (let i = 1; i < P.length; i++) { const l = xLine(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]), m = l.at(l.L / 2, 0), y = floorAt(m[0], m[1], 2), n = Math.max(1, Math.round(l.L / 3.2)), p = l.L / n;
    for (let k = 0; k < n; k++) frail('wall', () => { const a = l.at(k * p, 0), b = l.at((k + 1) * p, 0), q = l.at((k + 0.5) * p + ((k === n - 1) - (k === 0)) * 0.06, 0), r = l.at((k + 0.5) * p, 0), g = p + ((k === n - 1) + (k === 0)) * 0.12, post = e => B.box(e[0], y + h + 0.36, e[1], 0.05, 0.6, 0.05, l.yaw, w);
      B.box(q[0], y + h / 2, q[1], g, h, 0.26, l.yaw, c, t); B.box(q[0], y + 0.18, q[1], g, 0.36, 0.36, l.yaw, t); B.box(q[0], y + h + 0.04, q[1], g, 0.08, 0.38, l.yaw, t); B.box(r[0], y + h / 2, r[1], 0.3, h, 0.34, l.yaw, shade(c, 0.94)); post(a); if (k === n - 1) post(b); for (const e of [0.2, 0.4, 0.6]) B.beam([a[0], y + h + e, a[1]], [b[0], y + h + e, b[1]], 0.02, 0.02, w); setSlabBox(r[0], r[1], p, 0.34, l.yaw, y, y + h + 0.08, p, 1.05); }); }
}
/* 軍事禁區的告示：白底紅字，兩種語言（真實世界裡軍營外面那一種的意思） */
const xWarn = () => xText(512, 288, '#f4f2ea', [['軍事禁區', 0.5, 0.3, 0.3, '#b3201a', 900], ['不得擅進', 0.5, 0.58, 0.17, '#1b1b1e', 800], ['MILITARY AREA · NO ENTRY', 0.5, 0.82, 0.12, '#1b1b1e', 800]], (g, w, h) => { g.strokeStyle = '#b3201a'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20); });
/* 閘口：兩條門柱、一間崗亭、告示。(x, z) 是閘口正中，ang 是由外面行入去的方向，w 是闊度，hut＝0 不設崗亭。門扇是會動的，由 xLeaves 開局時放好 */
function xGateway(x, z, ang, w, hut = 1) {
  const B = WD.B.plain, at = xLoc(x, z, ang), c = lin(0xc6c0ae), t = lin(0x8c8779), gl = lin(0x27323a), y = floorAt(x, z, 2); for (const s of [-1, 1]) frail('wall', () => { const q = at(0, s * (w / 2 + 0.45)), e = at(-0.5, s * (w / 2 + 0.45)), m = xPlane(xWarn(), 1.5, 0.84); m.position.set(e[0], y + 2.1, e[1]); m.rotation.y = xFace(-Math.cos(ang), -Math.sin(ang)); WD.root.add(m); B.box(q[0], y + 1.75, q[1], 0.9, 3.5, 0.9, -ang, c, t); B.box(q[0], y + 3.6, q[1], 1.15, 0.22, 1.15, -ang, t); B.box(q[0], y + 3.86, q[1], 0.34, 0.34, 0.34, -ang, lin(0xf4f0dc)); setSlabBox(q[0], q[1], 0.9, 0.9, -ang, y, y + 3.7, 1.05, 1.05); });
  if (hut) frail('shed', () => { const q = at(3.2, w / 2 + 2.4); B.box(q[0], y + 0.55, q[1], 2.0, 1.1, 2.0, -ang, lin(0x4c5a3c), lin(0x5a6a47)); for (const [a, b] of [[-0.93, -0.93], [-0.93, 0.93], [0.93, -0.93], [0.93, 0.93]]) { const p = at(3.2 + a, w / 2 + 2.4 + b); B.box(p[0], y + 1.65, p[1], 0.12, 1.1, 0.12, -ang, t); } B.box(q[0], y + 1.65, q[1], 1.78, 1.05, 1.78, -ang, gl); B.box(q[0], y + 2.28, q[1], 2.5, 0.18, 2.5, -ang, lin(0x3f4b32), lin(0x4c5a3c)); setSlabBox(q[0], q[1], 2, 2, -ang, y, y + 2.4); });
  for (const s of [-1, 1]) { const q = xLeafAt(x, z, ang, w, s, 1), L = w / 2 - 0.05; frail('fence', () => { railBlock(q[0] + Math.cos(q[2]) * L / 2, q[1] - Math.sin(q[2]) * L / 2, L, q[2], 2.4); }); WD.frail[WD.frail.length - 1].hit = (dx, dz) => { for (const g of GS.x.lv) g.fall(q[0], q[1], dx, dz); }; }
}
/* 閘口的兩扇鐵門：開打的時候一直敞開（向內，和圍牆成直角），警方守住了才關上；給坦克撞倒了的（fall）就躺在地上。xLeafAt(s, k)＝門軸的位置和這一扇的朝向，k：0 關上、1 打開 */
const XLEAF = 1.62, xLeafAt = (x, z, ang, w, s, k) => { const q = xLoc(x, z, ang)(0, s * w / 2); return [q[0], q[1], -ang + s * (Math.PI / 2 - k * XLEAF)]; };
function xLeaves(x, z, ang, w) {
  const y = floorAt(x, z, 2), b = new Batch(), g = lin(0x3c4a34), r = lin(0xd9a62a), L0 = w / 2 - 0.05; b.box(L0 / 2, 1.25, 0, L0, 0.1, 0.08, 0, g); for (const h of [0.2, 2.3]) b.box(L0 / 2, h, 0, L0, 0.12, 0.1, 0, g); for (let i = 0; i <= 16; i++) b.box(i * L0 / 16, 1.25, 0, 0.05, 2.1, 0.05, 0, g); b.box(L0 / 2, 0.75, 0.05, L0 * 0.9, 0.16, 0.02, 0, r);
  const geo = b.mesh(G3.mat.plain).geometry, D = [-1, 1].map(s => { const q = xLeafAt(x, z, ang, w, s, 1), m = xAdd(new THREE.Mesh(geo, G3.mat.plain)); m.position.set(q[0], y, q[1]); return { m, s }; });
  const q = { k: 1, to: 1, set() { for (const d of D) if (!d.off) d.m.rotation.y = xLeafAt(x, z, ang, w, d.s, q.k)[2]; }, tick(dt) { if (q.k === q.to) return; q.k += clamp(q.to - q.k, -dt * 0.34, dt * 0.34); q.set(); },
    fall(px, pz, dx, dz) { for (const d of D) if (!d.off && hyp(d.m.position.x - px, d.m.position.z - pz) < 0.5) { d.off = true; const r = d.m.rotation; r.order = 'YXZ'; r.x = (Math.sin(r.y) * dx + Math.cos(r.y) * dz > 0 ? 1 : -1) * (Math.PI / 2 - 0.03); d.m.position.y = y + 0.08; } } }; q.set(); GS.x.lv.push(q); return q;
}
/* 沙包：可以蹲在後面。沿 ang 的橫方向排開，n＝一層幾個 */
const xBags = (x, z, ang, n) => frail('bag', () => { const at = xLoc(x, z, ang), w = n * 0.37, a = at(0, -w), b = at(0, w); sandbags(WD.B.plain, a[0], a[1], b[0], b[1], 0.95, floorAt(x, z, 2)); });
/* 木箱、油桶堆：[[x, z, 款式 0 木箱 1 油桶 2 長彈藥箱, 朝向], …] */
const xStores = L => { for (const q of L) frail(q[2] === 1 ? 'drum' : 'wood', () => xStores1([q])); };
function xStores1(L) {
  const B = WD.B.plain, wd = lin(0x7d6b44), w2 = lin(0x8f7c52), g = lin(0x4d5a38), g2 = lin(0x5d6c45), k = lin(0x23272a); for (const [x, z, t, a] of L) { const y = floorAt(x, z, 2), r = a || 0;
    if (t === 1) { for (const [i, j] of [[-0.36, -0.36], [0.36, -0.36], [0, 0.32]]) { const q = xLoc(x, z, r)(i, j); B.cyl(q[0], y, q[1], 0.31, 0.92, 10, g, g2); B.cyl(q[0], y + 0.3, q[1], 0.325, 0.05, 10, k); B.cyl(q[0], y + 0.6, q[1], 0.325, 0.05, 10, k); } setSlabBox(x, z, 1.4, 1.35, -r, y, y + 0.92); }
    else if (t === 2) { for (let i = 0; i < 2; i++) for (let j = 0; j < 2 - i; j++) { const q = xLoc(x, z, r)(0, (j - (1 - i) / 2) * 0.62); B.box(q[0], y + 0.24 + i * 0.44, q[1], 1.7, 0.42, 0.58, -r, i ? g2 : g, g2); B.box(q[0], y + 0.24 + i * 0.44, q[1], 1.72, 0.06, 0.6, -r, k); } setSlabBox(x, z, 1.7, 1.25, -r, y, y + 0.9); }
    else { B.box(x, y + 0.6, z, 1.5, 1.2, 1.5, -r, wd, w2); for (const h of [0.12, 1.08]) B.box(x, y + h, z, 1.56, 0.14, 1.56, -r, w2); setSlabBox(x, z, 1.5, 1.5, -r, y, y + 1.2); const q = xLoc(x, z, r)(0.2, 0.1); if (hash2(x, z) < 0.6) { B.box(q[0], y + 1.6, q[1], 0.9, 0.8, 0.9, -r + 0.4, w2, wd); setSlabBox(q[0], q[1], 0.9, 0.9, -r + 0.4, y, y + 2.0, 1.05, 1.05); } } }
}
/* 射燈塔：鋼架和平台；光束由 xBeams 開局時放好 */
const xTower = (x, z, h) => frail('tower', () => xTower1(x, z, h));
function xTower1(x, z, h) { const B = WD.B.plain, y = floorAt(x, z, 2), s = lin(0x59626a), d = lin(0x3a4248), r = 0.95; for (const [a, b] of [[-r, -r], [r, -r], [r, r], [-r, r]]) B.beam([x + a * 1.25, y, z + b * 1.25], [x + a * 0.7, y + h, z + b * 0.7], 0.13, 0.13, s); for (let i = 0; i < 3; i++) { const t = (i + 0.5) / 3, e = r * lerp(1.25, 0.7, t); for (const [a, b, c, f] of [[-e, -e, e, -e], [e, -e, e, e], [e, e, -e, e], [-e, e, -e, -e]]) B.beam([x + a, y + h * t, z + b], [x + c, y + h * (t + 0.16), z + f], 0.07, 0.07, s); } B.box(x, y + h + 0.08, z, 2.2, 0.16, 2.2, 0, d); for (const [a, b, l, w] of [[0, 1.05, 2.2, 0.06], [0, -1.05, 2.2, 0.06], [1.05, 0, 0.06, 2.2], [-1.05, 0, 0.06, 2.2]]) B.box(x + a, y + h + 0.7, z + b, l, 0.08, w, 0, s); setSlabBox(x, z, 2.5, 2.5, 0, y, y + 3.2); }
/* 射燈的光束：L＝[[x, z, 塔高, 掃射的中間方向, 左右擺幅, 快慢], …] */
function xBeams(L) {
  const tx = canvasTex(256, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let x = 0; x < w; x++) { const u = x / w, e = (0.05 + 0.95 * u) * h / 2, q = g.createLinearGradient(0, h / 2 - e, 0, h / 2 + e), a = Math.pow(1 - u, 1.4); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,' + a.toFixed(3) + ')'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x, h / 2 - e, 1, e * 2); } }), mt = new THREE.MeshBasicMaterial({ map: tx, color: 0xe8f0ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), G = L.map(q => { const g = xAdd(new THREE.Group()), y = floorAt(q[0], q[1], 2) + q[2] + 0.9; g.position.set(q[0], y, q[1]); g.rotation.order = 'YXZ'; const l = q[2] * 3.6; for (const t of [0, Math.PI / 2]) g.add(new THREE.Mesh(new THREE.PlaneGeometry(l, 11).translate(l / 2, 0, 0).rotateX(t), mt)); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: G3.tex.puff, color: 0xf2f6ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(4); g.add(s); const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: G3.tex.puff, color: 0xdfe8ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); const pool = xAdd(p); return { g, s, pool, q, a: q[3], y, base: q[3] }; });
  return { G, k: 1, tick() { const k = this.k; mt.opacity = 0.34 * k; for (const o of G) { const a = o.a = o.base + Math.sin(GS.t * o.q[5] + o.q[0]) * o.q[4], r = o.q[2] * (2.5 + 0.7 * Math.sin(GS.t * o.q[5] * 1.7)), x = o.q[0] + Math.cos(a) * r, z = o.q[1] + Math.sin(a) * r, gy = inWorld(x, z) ? floorAt(x, z, 2) : 0; o.g.rotation.y = -a; o.g.rotation.z = -Math.atan2(o.y - gy, r); o.g.visible = o.pool.visible = k > 0.02 && !o.off; o.s.material.opacity = 0.9 * k; o.pool.material.opacity = 0.4 * k; o.pool.position.set(x, gy + 0.06, z); o.pool.scale.set(15, 1, 15); } } };
}
/* 停着的直升機：圓鈍的機身、尾樑、垂下來的旋翼 */
function xHeliGeo() {
  const b = new Batch(), g = lin(0x55623e), g2 = lin(0x65744a), gl = lin(0x1f2a30), k = lin(0x1b1d1f); xTube(b, -2.4, 2.6, 1.75, 0, 1.12, g, 1.12, 1.75, 10); xTube(b, 2.6, 4.5, 1.75, 0, 1.12, g, 0.42, 1.35, 10); xTube(b, -4.2, -2.4, 2.1, 0, 0.42, g, 1.12, 1.75, 10); xTube(b, -9.4, -4.2, 2.6, 0, 0.17, g, 0.4, 2.12, 8); b.box(3.3, 2.25, 0, 1.5, 0.75, 1.5, 0, gl); b.box(0.2, 2.95, 0, 3.6, 0.5, 1.2, 0, g2); b.cyl(0.4, 3.1, 0, 0.16, 0.75, 8, k);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5; b.beam([0.4, 3.82, 0], [0.4 + Math.cos(a) * 6.8, 3.5, Math.sin(a) * 6.8], 0.42, 0.05, k); } xHull(b, [[-10.1, 2.5], [-9.0, 2.5], [-9.4, 4.4], [-10.2, 4.4]], -0.06, 0.06, g, g2); b.box(-8.7, 2.65, 0, 0.8, 0.07, 2.6, 0, g2); for (let i = 0; i < 2; i++) b.beam([-9.5, 3.2 - (i ? 0 : 0.95), 0.22], [-9.5, 3.2 + (i ? 0 : 0.95), 0.22 + (i ? 0.02 : 0)], 0.16, 0.05, k);
  for (const s of [-1, 1]) { b.box(0.7, 1.75, s * 1.12, 1.6, 1.3, 0.06, 0, gl); b.box(-0.9, 0.35, s * 1.25, 0.7, 0.7, 0.24, 0, k); b.beam([-0.9, 0.5, s * 1.2], [-0.5, 1.2, s * 0.8], 0.12, 0.12, k); xStar(b, -1.6, 1.9, s * 1.13, 0.3, lin(0xd0291c), s); } b.box(3.0, 0.3, 0, 0.6, 0.6, 0.24, 0, k); return b;
}
const xHeli = (geo, x, z, ang) => frail('heli', () => xHeli1(geo, x, z, ang));
function xHeli1(geo, x, z, ang) { const y = floorAt(x, z, 2), m = new THREE.Mesh(geo, G3.mat.plain); m.position.set(x, y, z); m.rotation.y = -ang; m.receiveShadow = true; WD.root.add(m); const at = xLoc(x, z, ang), a = at(0.3, 0), t = at(-6.8, 0); setSlabBox(a[0], a[1], 8.6, 2.4, -ang, y, y + 3.3); setSlabBox(t[0], t[1], 5.4, 0.5, -ang, y + 2.0, y + 3.2, 5.4, 1.05); }
/* 客機：白色機身、灰色機翼，沒有航空公司的標誌。長 48 米 */
function xJetGeo() {
  const b = new Batch(), w = lin(0xf0f2f2), gy = lin(0xb9c0c4), g2 = lin(0x8d969b), k = lin(0x22282c), r = 2.35, y = 4.1; xTube(b, -13, 17, y, 0, r, w, r, y, 16); xTube(b, 17, 21, y, 0, r, w, 1.35, y - 0.35, 16); xTube(b, 21, 23.6, y - 0.35, 0, 1.35, w, 0.2, y - 0.75, 16); xTube(b, -24, -13, y + 1.25, 0, 0.45, w, r, y, 16);
  b.box(21.2, y + 0.55, 0, 1.2, 0.55, 2.1, 0, k); for (const s of [-1, 1]) { for (let i = 0; i < 26; i++) { if (i === 9 || i === 18) continue; b.box(15.6 - i * 1.1, y + 0.55, s * 2.3, 0.42, 0.5, 0.1, 0, k); } for (const x of [18.4, -11.6]) b.box(x, y + 0.1, s * (x > 0 ? 2.05 : 2.3), 0.9, 1.7, 0.1, 0, gy);
    const q = (x, h, z) => [x, h, s * z], wing = (A, Bp, C, D, t) => { const o = s > 0, f = (P, c) => b.face(...(o ? P : P.slice().reverse()), c); f([q(...A), q(...D), q(...C), q(...Bp)], gy); f([q(A[0], A[1] - t, A[2]), q(Bp[0], Bp[1] - t, Bp[2]), q(C[0], C[1] - t, C[2]), q(D[0], D[1] - t, D[2])], g2); f([q(...A), q(...Bp), q(Bp[0], Bp[1] - t, Bp[2]), q(A[0], A[1] - t, A[2])], gy); f([q(...C), q(...D), q(D[0], D[1] - t, D[2]), q(C[0], C[1] - t, C[2])], gy); };
    wing([6.5, 3.35, 2.0], [-4.8, 4.5, 22.5], [-6.8, 4.5, 22.5], [-3.6, 3.35, 2.0], 0.4); wing([-19.2, 5.3, 0.4], [-23.0, 5.7, 8.2], [-24.4, 5.7, 8.2], [-22.8, 5.3, 0.4], 0.24); b.box(-5.8, 5.2, s * 22.4, 1.9, 1.5, 0.12, 0, w);
    xTube(b, 1.8, 6.6, 1.85, s * 7.4, 1.0, w, 1.2, 1.85, 12); xTube(b, 6.55, 6.7, 1.85, s * 7.4, 0.98, k, 0.98, 1.85, 12); xTube(b, 0.4, 1.8, 1.85, s * 7.4, 0.5, g2, 0.9, 1.85, 12); b.box(2.6, 3.0, s * 7.4, 3.4, 0.9, 0.3, 0, gy); for (const x of [-2.6, -1.3]) for (const e of [-0.36, 0.36]) xDisc(b, x, 0.55, s * 2.75 + e * 1.4, 0.55, k, e > 0 ? 1 : -1); b.box(-1.95, 0.55, s * 2.75, 2.2, 0.5, 0.62, 0, k); b.box(-1.95, 1.6, s * 2.75, 0.34, 1.9, 0.34, 0, g2); }
  xHull(b, [[-23.6, 5.3], [-17.0, 6.2], [-22.2, 13.2], [-24.8, 13.2]], -0.18, 0.18, w, w); b.box(18.2, 0.45, 0, 0.9, 0.9, 0.5, 0, k); b.box(18.2, 1.4, 0, 0.24, 1.5, 0.24, 0, g2); return b;
}
function xJet(geo, x, z, ang) {
  const m = new THREE.Mesh(geo, G3.mat.plain); m.position.set(x, 0, z); m.rotation.y = -ang; m.receiveShadow = true; WD.root.add(m); const at = xLoc(x, z, ang), bx = (a, b, l, w, lo, hi) => { const q = at(a, b); setSlabBox(q[0], q[1], l, w, -ang, lo, hi, Math.max(1.05, l), Math.max(1.05, w)); };
  bx(3, 0, 36, 4.2, 1.72, 6.4); bx(18.2, 0, 1.0, 0.8, 0, 2.2); for (const s of [-1, 1]) { bx(3.8, s * 7.4, 5.4, 2.2, 0, 3.1); bx(-1.95, s * 2.75, 2.4, 1.3, 0, 2.2); } bx(-20.5, 0, 6, 0.5, 5.2, 13);
}
/* 運輸機：上單翼、四個螺旋槳、尾門微微翹起 */
function xCargoGeo() {
  const b = new Batch(), g = lin(0x8b9499), g2 = lin(0x9da6ab), k = lin(0x23282b), r = 2.1; xTube(b, -7, 8, 0, 0, r, g, r, 0, 14); xTube(b, 8, 12.4, 0, 0, r, g, 0.7, -0.5, 14); xTube(b, -17, -7, 1.5, 0, 0.5, g, r, 0, 14); b.box(10.2, 0.75, 0, 1.4, 0.8, 2.2, 0, k); b.box(1.5, 2.1, 0, 4.4, 0.55, 40, 0, g2); xHull(b, [[-17.4, 1.8], [-12.6, 1.9], [-15.6, 8.2], [-18.0, 8.2]], -0.18, 0.18, g, g2); b.box(-16.0, 2.0, 0, 3.0, 0.24, 14, 0, g2);
  for (const z of [-11.5, -5.6, 5.6, 11.5]) { xTube(b, 0.6, 5.0, 1.55, z, 0.42, g, 0.58, 1.55, 8); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + z; b.beam([5.15, 1.55, z], [5.15, 1.55 + Math.cos(a) * 1.9, z + Math.sin(a) * 1.9], 0.26, 0.05, k); } } return b;
}
/* 泊在碼頭的灰色軍艦：只有外形，不照任何一艘真實的軍艦。x 向船頭，y＝0 是水面 */
function xShipGeo() {
  const b = new Batch(), h = lin(0x7f8b93), h2 = lin(0x93a0a8), dk = lin(0x626d74), k = lin(0x23292d), red = lin(0x6b2a24), L0 = 48, w = 6.2, P = [[-L0, -w * 0.86], [L0 * 0.45, -w], [L0 * 0.8, -w * 0.56], [L0 + 4, 0], [L0 * 0.8, w * 0.56], [L0 * 0.45, w], [-L0, w * 0.86]], ring = P.map(q => [q[0], q[1]]), pts = ringCCW(ring.flat()); b.walls(pts, -1.4, 0.5, red, 4, 4); b.walls(pts, 0.5, 5.2, h, 6, 6); b.cap(pts, 5.2, dk);
  const bx = (x, y, z, sx, sy, sz, c, t) => b.box(x, y + sy / 2, z, sx, sy, sz, 0, c, t || c); bx(8, 5.2, 0, 26, 3.4, 9.2, h2, dk); bx(12, 8.6, 0, 15, 3.0, 8.2, h2, dk); bx(16.6, 11.6, 0, 7, 2.6, 7.6, h2, dk); bx(20.2, 12.3, 0, 0.12, 1.0, 6.8, k); bx(14, 14.2, 0, 1.2, 9, 1.2, h); bx(14, 19.5, 0, 0.5, 0.5, 7, h); bx(14, 21.8, 0, 3.4, 1.4, 0.3, dk); bx(-3, 5.2, 0, 8, 5.4, 6.6, h2, dk); bx(-3, 10.6, 0, 4.4, 1.2, 3.6, k); bx(-22, 5.2, 0, 16, 4.6, 9.6, h2, dk); bx(-40, 5.25, 0, 14, 0.06, 9, lin(0x4f585e)); for (const s of [-1, 1]) { b.box(-40, 5.36, s * 2.4, 7, 0.02, 0.4, 0, lin(0xe9e6da)); bx(-14, 6.2, s * 5.0, 6, 1.3, 1.5, lin(0xd2d6d8)); for (let i = 0; i < 9; i++) bx(-2 + i * 3, 6.6, s * 4.62, 0.7, 0.5, 0.06, k); for (let x = -46; x < 40; x += 4) bx(x, 5.2, s * (x < 21 ? 5.6 : lerp(5.9, 3.6, (x - 21) / 19)), 0.06, 1.05, 0.06, dk); }
  bx(-40, 5.32, 0, 0.5, 0.03, 4.8, lin(0xe9e6da)); bx(31, 5.2, 0, 4.2, 2.0, 3.4, h2, h); b.beam([32.5, 6.5, 0], [38, 7.3, 0], 0.28, 0.28, dk); bx(25, 5.2, 0, 4.4, 1.2, 4.4, dk); bx(-30.8, 9.0, 0, 2.4, 2.4, 2.4, h); return b;
}
/* 登陸艇：前面一塊放下來的跳板 */
function xCraft(x, z, ang) {
  const B = WD.B.plain, at = xLoc(x, z, ang), h = lin(0x6f7b83), d = lin(0x58636a), k = lin(0x23292d), bx = (a, b, y, l, w, t, c, tp) => { const q = at(a, b); B.box(q[0], y + t / 2, q[1], l, t, w, -ang, c, tp); }; bx(-1, 0, -0.6, 17, 6.2, 1.0, d); for (const s of [-1, 1]) { bx(-1, s * 3.0, 0.4, 17, 0.4, 2.1, h, d); bx(-1, s * 3.24, 1.9, 17, 0.1, 0.2, d); } bx(-9.3, 0, 0.4, 0.4, 6.2, 2.1, h, d); bx(-7.2, 1.2, 0.4, 3.2, 2.4, 3.4, h, d); bx(-5.55, 1.2, 2.7, 0.08, 2.0, 0.7, k); bx(-7.4, 1.2, 3.8, 0.12, 0.12, 2.4, k); const a = at(7.4, 0), r = at(12.2, 0); B.beam([a[0], 0.42, a[1]], [r[0], 0.1, r[1]], 5.4, 0.16, d); for (let i = 0; i < 5; i++) { const q = at(8 + i * 0.95, 0); B.box(q[0], 0.5 - i * 0.065, q[1], 0.12, 0.06, 5.2, -ang, h); }
}
