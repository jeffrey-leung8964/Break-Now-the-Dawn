/* ==========================================================================
   2. 模型與動作：方塊人骨架（有手肘、膝蓋，用雙骨 IK）、武器、車輛、建造物
   座標：+X 向前、+Y 向上、+Z 是右手邊。第一人稱與第三人稱共用同一套武器與手臂。
   ========================================================================== */
const POOL = { box: null, ball: null, cone: null };
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(0, 0, 0, 'YXZ'), _pv = new THREE.Vector3(), _ps = new THREE.Vector3(), _ROOT = new THREE.Matrix4(), _pc = new THREE.Color(), _colC = new Map();
function initPools() {
  const mat = new THREE.MeshLambertMaterial({ flatShading: true });
  const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.count = 0; m.userData.cap = n; G3.scene.add(m); return m; };
  POOL.box = mk(new THREE.BoxGeometry(1, 1, 1), 5200);
  POOL.ball = mk(new THREE.IcosahedronGeometry(0.5, 1), 420);
  POOL.cone = mk(new THREE.ConeGeometry(0.5, 1, 8), 200);
}
function poolsBegin() { POOL.box.count = POOL.ball.count = POOL.cone.count = 0; }
function poolsEnd() { for (const k in POOL) { const m = POOL[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
function setRoot(x, y, z, a, pitch, roll) { _pe.set(roll || 0, -a, pitch || 0, 'YXZ'); _pq.setFromEuler(_pe); _ROOT.compose(_pv.set(x, y, z), _pq, _ps.set(1, 1, 1)); }
function setRootM(m) { _ROOT.copy(m); }
let _tint = 1;                          // 實例顏色的亮度係數：人站在有燈的室內時 > 1（見 litAt）
function _put(mesh, hex) { const i = mesh.count; _pm.premultiply(_ROOT).toArray(mesh.instanceMatrix.array, i * 16); let c = _colC.get(hex); if (!c) { _pc.setHex(hex); c = [_pc.r, _pc.g, _pc.b]; _colC.set(hex, c); }
  const a = mesh.instanceColor.array, k = _tint; a[i * 3] = c[0] * k; a[i * 3 + 1] = c[1] * k; a[i * 3 + 2] = c[2] * k; mesh.count = i + 1; }
/* 一塊：local = T(p)·R(rx,ry,rz)·T(o)·S(s) */
function P(mesh, px, py, pz, rx, ry, rz, ox, oy, oz, sx, sy, sz, hex) {
  if (mesh.count >= mesh.userData.cap) return; _pe.set(rx, ry, rz, 'YXZ'); _pq.setFromEuler(_pe); _pv.set(ox, oy, oz).applyQuaternion(_pq); _pv.x += px; _pv.y += py; _pv.z += pz;
  _pm.compose(_pv, _pq, _ps.set(sx, sy, sz)); _put(mesh, hex);
}
const PB = (px, py, pz, sx, sy, sz, hex) => P(POOL.box, px, py, pz, 0, 0, 0, 0, 0, 0, sx, sy, sz, hex);
/* ---- 參考系（武器、盾）：位置＋四元數；FB 在參考系內畫一塊 ---- */
const _F = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, _G = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
const _aq = new THREE.Quaternion(), _ae = new THREE.Euler(), _zA = new THREE.Vector3(0, 0, 1), _yA = new THREE.Vector3(0, 1, 0), _d1 = new THREE.Vector3(), _q2 = new THREE.Quaternion();
let _aox = 0, _aoy = 0, _aoz = 0;
function setAim(x, y, z, pitch) { _aox = x; _aoy = y; _aoz = z; _aq.setFromAxisAngle(_zA, pitch); }
function setFrame(F, s) { F.p.set(s[0], s[1], s[2]).applyQuaternion(_aq); F.p.x += _aox; F.p.y += _aoy; F.p.z += _aoz; _ae.set(s[5], s[3], s[4], 'YZX'); F.q.setFromEuler(_ae).premultiply(_aq); return F; }
function fpt(F, x, y, z, o) { _d1.set(x, y, z).applyQuaternion(F.q); o[0] = _d1.x + F.p.x; o[1] = _d1.y + F.p.y; o[2] = _d1.z + F.p.z; return o; }
function FB(F, ox, oy, oz, sx, sy, sz, hex, mesh) { const m = mesh || POOL.box; if (m.count >= m.userData.cap) return; _pv.set(ox, oy, oz).applyQuaternion(F.q).add(F.p); _pm.compose(_pv, F.q, _ps.set(sx, sy, sz)); _put(m, hex); }
function FBR(F, ox, oy, oz, sx, sy, sz, hex, rx, ry, rz, mesh) { const m = mesh || POOL.box; if (m.count >= m.userData.cap) return; _pv.set(ox, oy, oz).applyQuaternion(F.q).add(F.p); _pe.set(rx, ry, rz, 'YXZ'); _q2.setFromEuler(_pe).premultiply(F.q); _pm.compose(_pv, _q2, _ps.set(sx, sy, sz)); _put(m, hex); }
/* 兩點之間的一節（手臂、腿、弓弦） */
function SEG(a, b, w, d, hex) { const m = POOL.box; if (m.count >= m.userData.cap) return; _d1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = _d1.length() || 1e-4; _d1.multiplyScalar(1 / l); _pq.setFromUnitVectors(_yA, _d1);
  _pm.compose(_pv.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _pq, _ps.set(w, l, d)); _put(m, hex); }
/* 雙骨 IK：S 起點、T 目標、pl 是關節想偏向的方向；結果寫入 E */
function ik2(S, T, l1, l2, pl, E) {
  let dx = T[0] - S[0], dy = T[1] - S[1], dz = T[2] - S[2]; const d0 = hyp3(dx, dy, dz) || 1e-4, d = clamp(d0, 0.06, l1 + l2 - 0.004); dx /= d0; dy /= d0; dz /= d0;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), dp = pl[0] * dx + pl[1] * dy + pl[2] * dz; let px = pl[0] - dx * dp, py = pl[1] - dy * dp, pz = pl[2] - dz * dp; const pn = hyp3(px, py, pz) || 1;
  E[0] = S[0] + dx * a + px / pn * h; E[1] = S[1] + dy * a + py / pn * h; E[2] = S[2] + dz * a + pz / pn * h;
  if (d0 > d) { T[0] = S[0] + dx * d; T[1] = S[1] + dy * d; T[2] = S[2] + dz * d; }       // 伸盡了：手停在最遠處
}
const _s6 = [0, 0, 0, 0, 0, 0], _s6b = [0, 0, 0, 0, 0, 0];
const ease = t => t * t * (3 - 2 * t);
function mix6(a, b, t, o) { for (let i = 0; i < 6; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; }
/* 關鍵格：[時間, 姿勢, 時間, 姿勢, …] */
function keys(t, K, o) { if (t <= K[0]) return mix6(K[1], K[1], 0, o); for (let i = 2; i < K.length; i += 2) if (t <= K[i]) return mix6(K[i - 1], K[i + 1], ease((t - K[i - 2]) / (K[i] - K[i - 2])), o); return mix6(K[K.length - 1], K[K.length - 1], 0, o); }

/* ---------- 姿勢表：[前, 上, 右, 偏航(+左), 俯仰(+上), 滾轉]；T＝第三人稱（以胸口為原點），F＝第一人稱（以眼睛為原點） ---------- */
const POSE = {
  gun:  { T: { carry: [0.2, -0.2, 0.12, 0.55, -0.55, 0.2], aim: [0.2, 0.06, 0.07, 0, 0, 0], reload: [0.24, -0.14, 0.1, 0.5, 0.3, 0.6] },
          F: { hip: [0.36, -0.2, 0.17, 0.04, 0, 0], ads: [0.36, -0.086, 0, 0, 0, 0], run: [0.34, -0.3, 0.12, 0.7, -0.3, 0.25], reload: [0.36, -0.25, 0.12, 0.35, 0.42, 0.5] } },
  bow:  { T: { carry: [0.28, -0.3, -0.2, 0, -1.0, 0.2], aim: [0.52, 0.03, -0.1, 0, 0, 0.18] },
          F: { hip: [0.6, -0.36, -0.26, 0, 0, 0.3], ads: [0.72, -0.15, -0.1, 0.05, 0, 0.15], run: [0.5, -0.42, -0.22, 0, -0.5, 0.7] } },
  sling:{ T: { carry: [0.26, -0.26, -0.16, 0, -0.5, 0], aim: [0.5, 0.06, -0.06, 0, 0, 0] },
          F: { hip: [0.48, -0.27, -0.1, 0, 0, 0.15], ads: [0.56, -0.125, 0, 0, 0, 0], run: [0.42, -0.36, -0.12, 0, -0.5, 0.2] } },
  hand: { T: { carry: [0.16, -0.3, 0.27, 0, 0.3, 0], wind: [-0.2, 0.3, 0.3, 0, 1.2, 0], rel: [0.5, 0.2, 0.14, 0, -0.4, 0] },
          F: { hip: [0.42, -0.2, 0.24, 0, 0.5, 0], wind: [0.24, 0.0, 0.36, 0, 1.3, 0], rel: [0.66, -0.02, 0.05, 0.3, -0.5, 0], run: [0.36, -0.32, 0.26, 0, 0.2, 0] } },
  melee:{ T: { carry: [0.2, -0.24, 0.27, 0.1, 0.95, 0], wind: [0.02, 0.3, 0.3, -0.3, 2.3, 0], hit: [0.48, -0.06, 0.0, 0.9, -0.25, 0], wind2: [0.1, 0.1, 0.4, -1.3, 0.5, 0], hit2: [0.44, 0.05, -0.12, 1.1, 0.1, 0] },
          F: { hip: [0.4, -0.25, 0.25, 0.12, 1.05, 0], wind: [0.3, -0.04, 0.33, -0.35, 1.95, 0], hit: [0.56, -0.17, 0.0, 0.85, 0.02, 0], wind2: [0.34, -0.12, 0.42, -1.2, 0.5, 0], hit2: [0.54, -0.13, -0.16, 1.15, 0.12, 0], run: [0.34, -0.34, 0.27, 0.1, 0.6, 0] } },
  shield:{ T: { carry: [0.3, -0.12, -0.2, 0.25, 0, 0], guard: [0.4, 0.0, -0.04, 0, 0, 0] } },
  brolly:{ T: { carry: [0.34, 0.0, -0.2, 0.2, 0.25, 0], guard: [0.42, 0.08, -0.04, 0, 0.1, 0] } }
};
/* 第一人稱的盾／傘：平時收在左下角；舉起時右上角剛好到準星，不擋住瞄準點 */
const BSIZE = { bigShield: [1.08, 0.58, 0.02], woodShield: [0.82, 0.56, 0.02], roadSign: [0.66, 0.66, 0.05], umbrella: [0.8, 0.8, 0] };
const _blk = { hip: [0, 0, 0, 0, 0, 0], guard: [0, 0, 0, 0, 0, 0], run: [0, 0, 0, 0, 0, 0] };
function blockPose(kind) { const b = BSIZE[kind], h = b[0] / 2 + b[2], w = b[1] / 2, um = kind === 'umbrella';
  _blk.guard[0] = um ? 0.38 : 0.5; _blk.guard[1] = -h - 0.01; _blk.guard[2] = -w - 0.012; _blk.guard[3] = um ? 0 : 0.08; _blk.guard[4] = um ? 0 : 0.05;
  _blk.hip[0] = um ? 0.34 : 0.5; _blk.hip[1] = -h - 0.2; _blk.hip[2] = -w - 0.22; _blk.hip[3] = um ? 0.15 : 0.3; _blk.hip[4] = 0.1;
  _blk.run[0] = um ? 0.3 : 0.44; _blk.run[1] = -h - 0.3; _blk.run[2] = -w - 0.26; _blk.run[3] = 0.4; _blk.run[4] = 0.1; return _blk; }
const WCLASS = { rubber: 'gun', teargas: 'gun', firework: 'gun', bow: 'bow', slingshot: 'sling', molotov: 'hand', brick: 'hand', baton: 'melee', stick: 'melee', wrench: 'melee', hammer: 'melee' };
const HAT_COLS = [0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230];   // 抗爭者一律黃色頭盔
const BROLLY = [0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230];    // 雨傘一律黃色
const _gR = [0, 0, 0], _gL = [0, 0, 0], _eR = [0, 0, 0], _eL = [0, 0, 0], _sR = [0, 0, 0], _sL = [0, 0, 0], _t3 = [0, 0, 0], _t4 = [0, 0, 0];

/* ---------- 武器模型（以握把為原點，長軸沿 +X）。回傳後 _gR／_gL 是左右手的握點 ---------- */
function drawWeapon(F, wn, st) {
  let two = false;
  if (wn === 'rubber') {                    // 防暴霰彈槍：橙色槍托＝「低殺傷力」標記
    const pu = st.pump || 0; FB(F, 0.42, 0.045, 0, 0.62, 0.034, 0.034, 0x15161a); FB(F, 0.36, 0.008, 0, 0.46, 0.03, 0.03, 0x1c1d21); FB(F, 0.36 - pu * 0.09, 0.006, 0, 0.17, 0.052, 0.05, 0x26282d);
    FB(F, 0.06, 0.03, 0, 0.26, 0.085, 0.042, 0x202226); if (!st.noStock) FBR(F, -0.2, 0.0, 0, 0.3, 0.085, 0.04, 0xe8731c, 0, 0, -0.13); FBR(F, -0.02, -0.055, 0, 0.05, 0.11, 0.035, 0xe8731c, 0, 0, 0.3);
    FB(F, 0.725, 0.073, 0, 0.012, 0.026, 0.008, 0xf4f2ea); FB(F, 0.11, 0.078, 0.011, 0.02, 0.016, 0.008, 0x0c0c0d); FB(F, 0.11, 0.078, -0.011, 0.02, 0.016, 0.008, 0x0c0c0d);
    fpt(F, 0, -0.03, 0, _gR); fpt(F, 0.36 - pu * 0.09, -0.01, 0, _gL); two = true;
  } else if (wn === 'teargas') {            // 單發催淚彈發射器
    const op = st.open || 0, ba = -op * 0.55, bc = Math.cos(ba), bs = Math.sin(ba), bx = 0.05 + 0.15 * bc - 0.04 * bs, by = -0.01 + 0.15 * bs + 0.04 * bc;      // 折開式：槍管以機匣前端的鉸位為軸向下折
    FBR(F, bx, by, 0, 0.36, 0.085, 0.085, 0x26282d, 0, 0, ba); FB(F, 0.0, 0.02, 0, 0.14, 0.1, 0.06, 0x1c1d21); if (!st.noStock) FBR(F, -0.2, -0.01, 0, 0.28, 0.08, 0.04, 0x15161a, 0, 0, -0.12);
    FBR(F, -0.02, -0.06, 0, 0.05, 0.1, 0.035, 0x15161a, 0, 0, 0.3); FB(F, 0.2, -0.045, 0, 0.04, 0.09, 0.035, 0x15161a); FBR(F, 0.05 + 0.31 * bc - 0.095 * bs, -0.01 + 0.31 * bs + 0.095 * bc, 0, 0.012, 0.03, 0.01, 0xf4f2ea, 0, 0, ba);      // 準星在槍管前端，跟着槍管折開
    fpt(F, 0, -0.03, 0, _gR); fpt(F, 0.05 + 0.15 * bc + 0.05 * bs, -0.01 + 0.15 * bs - 0.05 * bc, 0, _gL); two = true;
  } else if (wn === 'firework') {           // 手持的煙花筒：紅色紙筒，兩道金紙、一道藍紙；未發射時筒口塞着引線帽
    FB(F, 0.22, 0.01, 0, 0.62, 0.07, 0.07, 0xb5202a); FB(F, 0.0, 0.01, 0, 0.05, 0.076, 0.076, 0xf2c230); FB(F, 0.3, 0.01, 0, 0.05, 0.076, 0.076, 0xf2c230); FB(F, 0.47, 0.01, 0, 0.03, 0.076, 0.076, 0x1f6fb5);
    if (!st.spent) FB(F, 0.545, 0.01, 0, 0.03, 0.045, 0.045, 0xe9e7df);
    fpt(F, 0, -0.025, 0, _gR); fpt(F, 0.3, -0.03, 0, _gL); two = true;
  } else if (wn === 'bow') {                // 原點在弓把（左手）；拉弓手在箭扣
    const dr = st.draw || 0, nx = -0.07 - dr * 0.4, wood = 0x6b4a2c;
    const pts = [[-0.11, 0.6], [-0.01, 0.42], [0.035, 0.2], [0.02, 0], [0.035, -0.2], [-0.01, -0.42], [-0.11, -0.6]]; const bend = dr * 0.06;
    for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], ka = Math.abs(a[1]) > 0.5 ? bend * 2 : Math.abs(a[1]) > 0.3 ? bend : 0, kb = Math.abs(b[1]) > 0.5 ? bend * 2 : Math.abs(b[1]) > 0.3 ? bend : 0; SEG(fpt(F, a[0] - ka, a[1] * (1 - ka * 0.4), 0, _t3), fpt(F, b[0] - kb, b[1] * (1 - kb * 0.4), 0, _t4), 0.03, 0.022, i === 2 || i === 3 ? 0x2b2018 : wood); }
    const tipx = -0.11 - bend * 2, tipy = 0.6 * (1 - bend * 0.8); SEG(fpt(F, tipx, tipy, 0, _t3), fpt(F, nx, 0, 0, _t4), 0.006, 0.006, 0xe9e7df); SEG(fpt(F, tipx, -tipy, 0, _t3), fpt(F, nx, 0, 0, _t4), 0.006, 0.006, 0xe9e7df);
    if (st.arrow) { FB(F, nx + 0.37, 0.012, 0.014, 0.74, 0.011, 0.011, 0xd9c9a0); FB(F, nx + 0.76, 0.012, 0.014, 0.05, 0.022, 0.022, 0x8a8f92); FB(F, nx + 0.06, 0.012, 0.014, 0.1, 0.05, 0.004, 0xf4f2ea); FB(F, nx + 0.06, 0.012, 0.014, 0.1, 0.004, 0.05, 0xc8102e); }
    fpt(F, 0, 0, 0, _gL); fpt(F, nx, 0.0, 0.0, _gR); two = true;
  } else if (wn === 'slingshot') {          // 原點在叉柄（左手）；右手拉皮兜
    const pl = st.draw || 0, px = -0.06 - pl * 0.3, py = 0.1 - pl * 0.17, pz = pl * 0.07; FB(F, 0, -0.04, 0, 0.03, 0.13, 0.03, 0x6b4a2c); FBR(F, 0, 0.07, 0.035, 0.026, 0.12, 0.026, 0x6b4a2c, 0.5, 0, 0); FBR(F, 0, 0.07, -0.035, 0.026, 0.12, 0.026, 0x6b4a2c, -0.5, 0, 0);
    SEG(fpt(F, 0, 0.12, 0.06, _t3), fpt(F, px, py, pz, _t4), 0.008, 0.008, 0xc9b26a); SEG(fpt(F, 0, 0.12, -0.06, _t3), fpt(F, px, py, pz, _t4), 0.008, 0.008, 0xc9b26a); FB(F, px, py, pz, 0.03, 0.035, 0.035, 0x3a2a1c);
    fpt(F, 0, -0.03, 0, _gL); fpt(F, px - 0.01, py - 0.01, pz, _gR); two = true;
  } else if (wn === 'molotov') { if (st.has) { FB(F, 0, 0.08, 0, 0.06, 0.17, 0.06, 0x4f7a3a); FB(F, 0, 0.19, 0, 0.03, 0.06, 0.03, 0x3f6a30); FB(F, 0, 0.24, 0, 0.022, 0.06, 0.022, 0xf2a13a); } fpt(F, 0, 0, 0, _gR); }
  else if (wn === 'brick') { if (st.has) FB(F, 0.02, 0.05, 0, 0.2, 0.09, 0.1, 0xa35a3e); fpt(F, 0, 0, 0, _gR); }
  else {                                    // 近戰：警棍、木棍、扳手、錘子
    if (wn === 'baton') { FB(F, 0.22, 0, 0, 0.62, 0.038, 0.038, 0x111214); FB(F, 0.02, 0, 0.05, 0.035, 0.035, 0.12, 0x111214); }
    else if (wn === 'stick') FB(F, 0.42, 0, 0, 1.2, 0.045, 0.045, 0x9a7446);
    else if (wn === 'wrench') { FB(F, 0.18, 0, 0, 0.42, 0.045, 0.03, 0x9aa3a8); FB(F, 0.42, 0.02, 0, 0.1, 0.11, 0.03, 0x9aa3a8); FB(F, 0.47, -0.035, 0, 0.06, 0.04, 0.03, 0x7d8488); }
    else { FB(F, 0.14, 0, 0, 0.38, 0.035, 0.035, 0x8a6238); FB(F, 0.33, 0, 0, 0.07, 0.07, 0.16, 0x6f777c); }
    fpt(F, 0, 0, 0, _gR);
  }
  return two;
}
/* 左手拿的盾／傘。原點在握把，面向 +X */
function drawBlocker(F, bk, frac, id) {
  const dm = frac < 0.4;
  if (bk === 'bigShield') { FB(F, 0.05, 0.02, 0, 0.022, 1.08, 0.58, dm ? 0x7f98a5 : 0xa5c0ce); FB(F, 0.065, 0.3, 0, 0.012, 0.12, 0.44, 0x1d2a44); FB(F, 0.05, 0.56, 0, 0.03, 0.03, 0.6, 0x39424a); FB(F, 0.05, -0.52, 0, 0.03, 0.03, 0.6, 0x39424a); FB(F, 0.02, 0, 0, 0.04, 0.2, 0.03, 0x15161a); }
  else if (bk === 'woodShield') { FB(F, 0.05, 0.02, 0, 0.035, 0.82, 0.56, dm ? 0x6a4a28 : 0x8a6238); FB(F, 0.07, 0.2, 0, 0.012, 0.06, 0.56, 0x5a3f22); FB(F, 0.07, -0.2, 0, 0.012, 0.06, 0.56, 0x5a3f22); FB(F, 0.02, 0, 0, 0.04, 0.18, 0.03, 0x3a2a1c); }
  else if (bk === 'roadSign') { FB(F, 0.04, 0.05, 0, 0.02, 0.66, 0.66, 0xf4f2ea, POOL.ball); FB(F, 0.052, 0.05, 0, 0.03, 0.6, 0.6, 0x0f6cbd, POOL.ball);          // 「直行」路牌：白邊藍底的圓牌，白色箭嘴向上
    FB(F, 0.07, -0.007, 0, 0.012, 0.396, 0.084, 0xf4f2ea); FBR(F, 0.07, 0.191, 0.0625, 0.012, 0.088, 0.2, 0xf4f2ea, 0.785, 0, 0); FBR(F, 0.07, 0.191, -0.0625, 0.012, 0.088, 0.2, 0xf4f2ea, -0.785, 0, 0);
    FB(F, 0.03, -0.34, 0, 0.035, 0.34, 0.035, 0x8f9498); }
  else if (bk === 'umbrella') { FBR(F, 0.5, 0, 0, 1.12, 0.3, 1.12, BROLLY[id % 8], 0, 0, -Math.PI / 2, POOL.cone); FB(F, 0.3, 0, 0, 0.62, 0.02, 0.02, 0x777b80); FB(F, -0.02, -0.03, 0, 0.03, 0.09, 0.03, 0x2b2018); }
  fpt(F, 0, 0, 0, _gL);
}

/* ---------- 裝填動作 ----------
   霰彈槍：槍身側傾，左手由腰間彈袋逐發取彈、推入槍腹的裝彈口，全部裝完才拉一次唧筒上膛。
   催淚彈發射器：折開槍管，左手取一枚彈推入膛內，再合上。
   左手的位置用兩個定位點之間的插值表示：0 護木、1 彈袋、2 裝彈口外、3 推到底。 */
const _hA = [0, 0, 0], _hB = [0, 0, 0];
function lhAnchor(id, fp, wn, o) {
  if (id === 0) { o[0] = _gL[0]; o[1] = _gL[1]; o[2] = _gL[2]; }
  else if (id === 1) { o[0] = _sL[0] + (fp ? 0.17 : 0.1); o[1] = _sL[1] - (fp ? 0.3 : 0.47); o[2] = _sL[2] - (fp ? 0 : 0.03); }
  else if (wn === 'rubber') fpt(_F, id === 2 ? 0.1 : 0.165, id === 2 ? -0.075 : -0.05, 0, o);
  else fpt(_F, id === 2 ? -0.057 : 0.028, id === 2 ? 0.103 : 0.05, 0, o);          // 折開後膛口在 (0.045, 0.04)，沿槍管軸線推入
  return o; }
/* 在世界座標的一點、以參考系的方向畫一塊（手裡拿着的彈） */
function FBW(F, wx, wy, wz, ox, oy, oz, sx, sy, sz, hex, rz) { const m = POOL.box; if (m.count >= m.userData.cap) return; _pv.set(ox, oy, oz).applyQuaternion(F.q); _pv.x += wx; _pv.y += wy; _pv.z += wz; if (rz) { _pe.set(0, 0, rz, 'YXZ'); _q2.setFromEuler(_pe).premultiply(F.q); } else _q2.copy(F.q); _pm.compose(_pv, _q2, _ps.set(sx, sy, sz)); _put(m, hex); }
function reloadShotgun(ws, pose, PZ, st) {
  const K = CFG.RELOAD, e = ws.relT - ws.rel, n = ws.relN, tE = K.in + n * K.shell, kin = ease(clamp(e / K.in, 0, 1)), ko = e > tE + 0.27 ? 1 - ease(clamp((e - tE - 0.27) / (K.out - 0.27), 0, 1)) : 1;
  mix6(pose, PZ.reload, Math.min(kin, ko), pose); st.noStock = false;
  if (e < K.in) { st.hA = 0; st.hB = 1; st.hk = ease(clamp((e - 0.1) / (K.in - 0.1), 0, 1)); }
  else if (e < tE) { const q = (e - K.in) / K.shell, i = Math.min(n - 1, Math.floor(q)), f = q - i;
    if (f < 0.4) { st.hA = 1; st.hB = 2; st.hk = ease(f / 0.4); st.item = 1; }
    else if (f < 0.56) { st.hA = 2; st.hB = 3; st.hk = (f - 0.4) / 0.16; st.item = st.hk < 0.6 ? 1 : 0; pose[0] += Math.sin(st.hk * Math.PI) * 0.006; }
    else { st.hA = 3; st.hB = i === n - 1 ? 0 : 1; st.hk = ease((f - 0.56) / 0.44); } }
  else { const t = e - tE; st.pump = t < 0.05 ? 0 : t < 0.15 ? (t - 0.05) / 0.1 : t < 0.27 ? 1 - (t - 0.15) / 0.12 : 0; }
}
function reloadLauncher(ws, pose, st, fp) {
  const t = ws.ref - (CFG.W.teargas.refill - 4), k = Math.min(ease(clamp((t - 0.25) / 0.4, 0, 1)), 1 - ease(clamp((t - 3.25) / 0.45, 0, 1)));      // ws.ref：開火後由 0 數到 refill。整套裝填動作長 4 秒，排在最後 4 秒做：做完剛好可以再發射
  st.open = t < 0.35 ? 0 : t < 0.75 ? ease((t - 0.35) / 0.4) : t < 2.95 ? 1 : t < 3.3 ? 1 - ease((t - 2.95) / 0.35) : 0; st.noStock = false;
  if (fp) { pose[0] += k * 0.05; pose[1] += k * 0.035; pose[2] -= k * 0.07; pose[3] += k * 0.5; pose[4] += k * 0.3; pose[5] += k * 0.3; }      // 第一人稱：槍拿到畫面中間偏右、槍口朝左上，折開後膛口對着自己
  else { pose[1] -= k * 0.03; pose[3] += k * 0.22; pose[4] += k * 0.1; pose[5] += k * 0.55; }
  if (t < 0.8) return;
  if (t < 1.45) { st.hA = 0; st.hB = 1; st.hk = ease((t - 0.8) / 0.65); }
  else if (t < 2.25) { st.hA = 1; st.hB = 2; st.hk = ease((t - 1.45) / 0.8); st.item = 2; }
  else if (t < 2.6) { st.hA = 2; st.hB = 3; st.hk = (t - 2.25) / 0.35; st.item = st.hk < 0.7 ? 2 : 0; }
  else if (t < 3.05) { st.hA = 3; st.hB = 0; st.hk = ease((t - 2.6) / 0.45); }
}

/* ---------- 手臂＋武器（第一、第三人稱共用）。呼叫前要先 setAim，並把肩膀座標放進 _sR／_sL ---------- */
/* 包紮：武器和盾先收起，左手在身前拿着急救包（綠色小包、白十字），右手繞着它來回纏繃帶 */
function drawHealing(u, fp, a) {
  const R = ROLE[u.role], t = GS.t * 8, k = ease(clamp(u.heal / 0.3, 0, 1)), pose = _s6;      // k：頭 0.3 秒把急救包由下面拿上來
  if (fp) { pose[0] = 0.52; pose[1] = -0.36 + k * 0.13 + a.by * 0.6 + a.sy; pose[2] = 0.02 + a.bx * 0.6 + a.sx; pose[3] = 0.12; pose[4] = 0.5; pose[5] = 0; }
  else { pose[0] = 0.3; pose[1] = -0.3 + k * 0.1; pose[2] = 0; pose[3] = 0; pose[4] = 0.45; pose[5] = 0; }
  setFrame(_F, pose);
  FB(_F, 0, 0, 0, 0.055, 0.12, 0.17, 0x2f9e5a); FB(_F, 0, 0.062, 0, 0.06, 0.012, 0.175, 0x237a45);                    // 包身、拉鏈
  FB(_F, 0, 0, 0, 0.062, 0.076, 0.024, 0xf4f4ee); FB(_F, 0, 0, 0, 0.062, 0.024, 0.076, 0xf4f4ee);                    // 白十字（前後兩面都看得到）
  fpt(_F, -0.012, -0.035, -0.115, _gL);
  fpt(_F, 0.035 + Math.sin(t) * 0.03, 0.03 + Math.cos(t) * 0.05, 0.115 - Math.abs(Math.sin(t * 0.5)) * 0.05, _gR);
  FBR(_F, 0.04, 0.02 + Math.cos(t) * 0.02, 0.05, 0.012, 0.03, 0.11, 0xeeeae0, 0, 0, Math.sin(t) * 0.5);                // 拉出來的一段繃帶
  const cloth = a.cloth, glove = 0x0e0f11, L = fp ? 0.38 : 0.32, w1 = fp ? 0.088 : 0.13, w2 = fp ? 0.074 : 0.11, hw = fp ? 0.072 : 0.095;
  _t3[0] = -0.15; _t3[1] = -1; _t3[2] = 0.7; ik2(_sR, _gR, L, L, _t3, _eR); SEG(_sR, _eR, w1, w1, cloth); SEG(_eR, _gR, w2, w2, cloth); P(POOL.box, _gR[0], _gR[1], _gR[2], 0, 0, 0, 0, 0, 0, hw, hw, hw, glove);
  _t3[0] = -0.15; _t3[1] = -1; _t3[2] = -0.7; ik2(_sL, _gL, L, L, _t3, _eL); SEG(_sL, _eL, w1, w1, cloth); SEG(_eL, _gL, w2, w2, cloth); P(POOL.box, _gL[0], _gL[1], _gL[2], 0, 0, 0, 0, 0, 0, hw, hw, hw, glove);
  if (fp) { cuff(_eR, _gR, w2, 0x2c2f36); cuff(_eL, _gL, w2, 0x2c2f36); }
  else { _t4[0] = lerp(_sL[0], _eL[0], 0.45); _t4[1] = lerp(_sL[1], _eL[1], 0.45); _t4[2] = lerp(_sL[2], _eL[2], 0.45); _t3[0] = lerp(_sL[0], _eL[0], 0.75); _t3[1] = lerp(_sL[1], _eL[1], 0.75); _t3[2] = lerp(_sL[2], _eL[2], 0.75); SEG(_t4, _t3, 0.15, 0.15, R.col); }
}
function drawHeld(u, fp, a) {
  if (u.heal > 0 && u.alive) { drawHealing(u, fp, a); return; }
  const R = ROLE[u.role], g = u.gear, wn = u.cur || R.prim, W = CFG.W[wn] || {}, cls = WCLASS[wn] || 'melee', V = fp ? 'F' : 'T', PZ = POSE[cls][V], st = _st; let pose;
  const at = u.atkT, run = fp && a.runK > 0.01, ads = a.ads, busy = u.busy > 0, ws = u.w[wn];
  st.pump = 0; st.open = 0; st.spent = false; st.draw = 0; st.arrow = false; st.has = true; st.noStock = fp && ads > 0.45; st.hA = -1; st.hB = 0; st.hk = 0; st.item = 0;
  const base = fp ? PZ.hip : PZ.carry;
  if (cls === 'gun') { const rel = ws && ws.rel > 0;
    pose = mix6(base, fp ? PZ.ads : PZ.aim, ads, _s6); if (fp && wn === 'teargas') pose[1] -= ads * 0.015; if (run) pose = mix6(pose, PZ.run, a.runK, _s6);
    if (rel) reloadShotgun(ws, pose, PZ, st);
    else if (wn === 'rubber' && u.atkKind === 'shoot' && at < 0.45) { const kk = Math.max(0, 1 - at / 0.11); pose[0] -= kk * 0.05; pose[4] += kk * (fp ? 0.035 : 0.07); if (at > 0.12) st.pump = Math.sin(clamp((at - 0.12) / 0.3, 0, 1) * Math.PI); }
    else if (wn === 'teargas') { if (u.atkKind === 'shoot' && at < 0.2) { pose[0] -= (1 - at / 0.2) * 0.07; pose[4] += (1 - at / 0.2) * 0.12; } if (ws && ws.mag <= 0) reloadLauncher(ws, pose, st, fp); }
    else if (wn === 'firework') { if (u.atkKind === 'shoot' && at < 0.25) { pose[0] -= (1 - at / 0.25) * 0.06; pose[4] += (1 - at / 0.25) * 0.1; }
      if (ws && ws.mag <= 0) { const k = Math.min(ease(clamp((ws.ref - 0.3) / 0.5, 0, 1)), 1 - ease(clamp((ws.ref - (CFG.W.firework.refill - 0.7)) / 0.6, 0, 1))); st.spent = true; pose[1] -= k * (fp ? 0.16 : 0.1); pose[4] -= k * 0.5; } }      // 放完了：把空筒垂低，下一支到手才舉起
  } else if (cls === 'bow' || cls === 'sling') {
    /* 舉起的程度：瞄準、正在拉、或剛放手的一瞬間 */
    const up = Math.max(ads, a.aimK, Math.min(1, (u.draw || 0) * 5), u.atkKind === 'shoot' ? clamp(1 - (at - 0.3) / 0.25, 0, 1) : 0);
    st.draw = u.draw || 0; st.arrow = cls === 'bow' && (st.draw > 0.02 || at > 0.3); pose = mix6(base, fp ? PZ.ads : PZ.aim, ease(up), _s6); if (run && up < 0.05) pose = mix6(pose, PZ.run, a.runK, _s6);
    if (st.draw < 0.02 && at < 0.12) pose[0] += (1 - at / 0.12) * 0.03;
  } else if (cls === 'hand') {
    st.has = !!(ws && (!W.mag || ws.mag > 0)) && !(u.atkKind === 'throw' && at > 0.1 && at < 0.5); const wd = u.wind || 0;
    if (u.atkKind === 'throw' && at < 0.5) pose = keys(at, [0, PZ.wind, 0.14, PZ.rel, 0.3, base, 0.5, base], _s6); else pose = mix6(base, PZ.wind, ease(wd), _s6);
    if (run && !wd) pose = mix6(pose, PZ.run || base, a.runK, _s6);
  } else {
    if (busy) { const k = Math.abs(Math.sin(GS.t * 7)); pose = mix6(PZ.wind, PZ.hit, k, _s6); pose[0] = fp ? 0.44 : 0.38; pose[2] = fp ? 0.16 : 0.12; pose[3] = 0.1; pose[1] -= fp ? 0.04 : 0.2; }
    else if (u.atkKind === 'melee' && at < 0.5) pose = (u.swingN & 1) ? keys(at, [0, base, 0.09, PZ.wind2, 0.2, PZ.hit2, 0.5, base], _s6) : keys(at, [0, base, 0.09, PZ.wind, 0.2, PZ.hit, 0.5, base], _s6);
    else { pose = mix6(base, base, 0, _s6); if (run) pose = mix6(pose, PZ.run, a.runK, _s6); }
  }
  if (fp) { pose[0] += a.sx * 0.5; pose[1] += a.by + a.sy; pose[2] += a.bx + a.sx; pose[3] += a.sx * 1.2; pose[4] += a.sy * 1.5; }
  setFrame(_F, pose);
  /* 左手的盾／傘 */
  let lItem = false, two = false, l0 = 0, l1 = 0, l2 = 0;
  if (g.blocker > 0 && !busy && cls !== 'gun' && cls !== 'bow' && cls !== 'sling') { const SP = fp ? blockPose(g.blockKind) : POSE[g.blockKind === 'umbrella' ? 'brolly' : 'shield'].T; let sp = mix6(fp ? SP.hip : SP.carry, SP.guard, a.guard, _s6b); if (run) sp = mix6(sp, SP.run, a.runK, _s6b);
    if (fp) { sp[1] += a.by * 0.7 + (GS.t - u.lastHurt < 0.12 ? -0.02 : 0); sp[2] += a.bx * 0.7; } setFrame(_G, sp); drawBlocker(_G, g.blockKind, g.blocker / g.blockMax, u.id); lItem = true; l0 = _gL[0]; l1 = _gL[1]; l2 = _gL[2]; }
  two = drawWeapon(_F, wn, st);
  if (st.hA >= 0) {                      // 裝填：左手離開護木，在彈袋與裝彈口之間來回
    lhAnchor(st.hA, fp, wn, _hA); lhAnchor(st.hB, fp, wn, _hB); const k = st.hk, arc = (st.hA === 1 || st.hB === 1) ? Math.sin(k * Math.PI) * 0.035 : 0;
    _gL[0] = lerp(_hA[0], _hB[0], k); _gL[1] = lerp(_hA[1], _hB[1], k) + arc * 0.4; _gL[2] = lerp(_hA[2], _hB[2], k) - arc;
    if (st.item === 1) { FBW(_F, _gL[0], _gL[1] + 0.036, _gL[2], 0.012, 0, 0, 0.044, 0.021, 0.021, 0xe9e5d6); FBW(_F, _gL[0], _gL[1] + 0.036, _gL[2], -0.017, 0, 0, 0.014, 0.023, 0.023, 0xb48a3a); }
    else if (st.item === 2) { const ca = -0.55, cc = Math.cos(ca), cs = Math.sin(ca); FBW(_F, _gL[0], _gL[1], _gL[2], 0.06 * cc, 0.06 * cs, 0, 0.11, 0.046, 0.046, 0xb4b8bd, ca); FBW(_F, _gL[0], _gL[1], _gL[2], 0.012 * cc, 0.012 * cs, 0, 0.016, 0.05, 0.05, 0x2a5fa8, ca); } }
  if (!two) { if (lItem) { _gL[0] = l0; _gL[1] = l1; _gL[2] = l2; } else { _gL[0] = _sL[0] + (fp ? 0.2 : 0.12 + a.swing * 0.2); _gL[1] = _sL[1] - 0.5; _gL[2] = _sL[2] - 0.05; if (busy) { _gL[0] = _gR[0] + 0.02; _gL[1] = _gR[1] - 0.1; _gL[2] = _gR[2] - 0.2; } } }
  /* 手臂：第一人稱用較幼、較長的手臂，貼近鏡頭時才不會變成兩大塊 */
  const cloth = a.cloth, glove = 0x0e0f11, L = fp ? 0.38 : 0.32, w1 = fp ? 0.088 : 0.13, w2 = fp ? 0.074 : 0.11, hw = fp ? 0.072 : 0.095, pull = (cls === 'bow' || cls === 'sling') ? st.draw : 0;
  let rk = 1;
  if (fp && two && (cls === 'bow' || cls === 'sling')) {
    /* 第一人稱的弓／彈弓：拉弦的手平時垂在畫面下方（像在取下一發），開始拉才由下面伸上來搭弦；手肘朝下，前臂不會橫過畫面。
       （如果這隻手一直搭在弓上、拉的時候手肘向後抬高，每射一發都會有一大條手臂在鏡頭前掃過。） */
    const k = ease(clamp(pull / 0.22, 0, 1)); _gR[0] = lerp(_sR[0] + 0.16, _gR[0], k); _gR[1] = lerp(_sR[1] - 0.22, _gR[1], k); _gR[2] = lerp(_sR[2] + 0.04, _gR[2], k);
    _t3[0] = -0.25; _t3[1] = -1; _t3[2] = 0.3; rk = 0.8; }
  else { _t3[0] = -0.15 - pull * 1.2; _t3[1] = -1 + pull * 1.1; _t3[2] = 0.7; }
  ik2(_sR, _gR, L, L, _t3, _eR); SEG(_sR, _eR, w1 * rk, w1 * rk, cloth); SEG(_eR, _gR, w2 * rk, w2 * rk, cloth); P(POOL.box, _gR[0], _gR[1], _gR[2], 0, 0, 0, 0, 0, 0, hw * rk, hw * rk, hw * rk, glove);      // 拉弓時手肘向後收
  if (fp) cuff(_eR, _gR, w2 * rk, 0x2c2f36);
  if (!(fp && !two && !lItem && !busy)) { _t3[0] = -0.15; _t3[1] = -1; _t3[2] = -0.7; ik2(_sL, _gL, L, L, _t3, _eL); SEG(_sL, _eL, w1, w1, cloth); SEG(_eL, _gL, w2, w2, cloth); P(POOL.box, _gL[0], _gL[1], _gL[2], 0, 0, 0, 0, 0, 0, hw, hw, hw, glove);
    if (fp) cuff(_eL, _gL, w2, 0x2c2f36);
    else { _t4[0] = lerp(_sL[0], _eL[0], 0.45); _t4[1] = lerp(_sL[1], _eL[1], 0.45); _t4[2] = lerp(_sL[2], _eL[2], 0.45); _t3[0] = lerp(_sL[0], _eL[0], 0.75); _t3[1] = lerp(_sL[1], _eL[1], 0.75); _t3[2] = lerp(_sL[2], _eL[2], 0.75); SEG(_t4, _t3, 0.15, 0.15, R.col); } }
}
/* 袖口：手腕處一圈較淺的顏色，讓前臂有層次 */
function cuff(e, h, w, hex) { _t4[0] = lerp(e[0], h[0], 0.8); _t4[1] = lerp(e[1], h[1], 0.8); _t4[2] = lerp(e[2], h[2], 0.8); _t3[0] = lerp(e[0], h[0], 0.9); _t3[1] = lerp(e[1], h[1], 0.9); _t3[2] = lerp(e[2], h[2], 0.9); SEG(_t4, _t3, w + 0.01, w + 0.01, hex); }
const _st = {}, _an = { ads: 0, aimK: 0, runK: 0, guard: 0, sx: 0, sy: 0, bx: 0, by: 0, swing: 0, cloth: 0 };

/* ---------- 第三人稱人物 ---------- */
/* 畫出來的人站在哪、面向哪（u.view）。AI 在火和煙的邊緣、在射程邊上拿不定主意的時候，每一格都在一進一退、一左一右；
   照直畫，人就會原地發抖。這裡取連續兩格的中間，再讓畫出來的人順着跟過去：一直走的人不會落後，來回跳的部分互相抵銷。
   只供繪圖用——戰況仍然只看 u.x、u.z、u.ang。玩家自己不經這裡。 */
function unitView(u) {
  const V = u.view || (u.view = { t: -1, x: 0, z: 0, ang: 0, vx: 0, vz: 0, spd: 0, walk: 0, px: 0, pz: 0, pa: 0, mx: 0, mz: 0 }), dt = GS.t - V.t;
  if (dt === 0) return V;
  if (!u.alive || dt < 0 || dt > 0.2 || hyp(u.x - V.x, u.z - V.z) > 1.5) { V.x = V.mx = u.x; V.z = V.mz = u.z; V.ang = u.ang; V.vx = u.vx; V.vz = u.vz; V.spd = u.spd; V.walk = u.walk; }
  else { const mx = (u.x + V.px) * 0.5, mz = (u.z + V.pz) * 0.5, kv = 1 - Math.exp(-dt / 0.08), kx = 1 - Math.exp(-dt / 0.1);
    V.vx += ((mx - V.mx) / dt - V.vx) * kv; V.vz += ((mz - V.mz) / dt - V.vz) * kv; V.x += V.vx * dt; V.z += V.vz * dt;
    V.x += (mx + V.vx * dt * 0.5 - V.x) * kx; V.z += (mz + V.vz * dt * 0.5 - V.z) * kx; V.mx = mx; V.mz = mz;
    V.ang += angDiff(V.pa + angDiff(u.ang, V.pa) * 0.5, V.ang) * (1 - Math.exp(-dt / 0.12));
    V.spd = hyp(V.vx, V.vz); V.walk += V.spd * dt * 1.9; }
  V.t = GS.t; V.px = u.x; V.pz = u.z; V.pa = u.ang; return V;
}
const _hip = [0, 0, 0], _ft = [0, 0, 0], _kn = [0, 0, 0], _pl = [0, 0, 0];
function drawUnit(u, top) {
  const B = POOL.box, S = POOL.ball, pol = u.side === 'pol', R = ROLE[u.role], g = u.gear, alive = u.alive, V = u.view || u;
  const fall = alive ? 0 : Math.min(1, u.deadT / 0.34) * 1.5;
  const ck = alive ? u.stK || 0 : 0;                 // 蹲了多少：臀部放低、膝蓋彎曲、兩腳前後分開、上身前傾
  setRoot(V.x, u.y + (alive ? 0 : 0.16 * Math.min(1, u.deadT / 0.34)), V.z, V.ang, fall);
  const sp = clamp(V.spd / 5, 0, 1.3), busy = u.busy > 0, air = alive && !u.onG, healing = alive && u.heal > 0;
  const cloth = pol ? 0x4a5a3c : 0x17181c, legC = pol ? 0x3e4c33 : 0x101114, skin = 0xd6a47c;
  const ph = V.walk, crouch = Math.max(busy ? 0.34 : healing ? 0.2 : (u.guard ? 0.1 : 0), 0.42 * ck), bob = alive ? Math.abs(Math.sin(ph)) * Math.min(1, sp) * 0.035 : 0, py = 0.93 - crouch - bob;
  const lean = !alive ? 0 : busy ? -0.5 : healing ? -0.3 : -(0.04 + Math.min(1.2, sp) * 0.12) - (u.guard ? 0.12 : 0) - 0.2 * ck;
  /* 腿：腳掌沿移動方向前後擺，抬腳時膝蓋自然彎曲 */
  if (!top) {
    let mx = 1, mz = 0; if (alive && V.spd > 0.3) { const va = Math.atan2(V.vz || 0, V.vx || 0) - V.ang; mx = Math.cos(va); mz = Math.sin(va); }
    const stride = alive ? Math.min(0.42, V.spd * 0.078) : 0, liftH = 0.16 * Math.min(1, V.spd / 3);
    for (let s = -1; s <= 1; s += 2) { const f = ph + (s > 0 ? Math.PI : 0), sn = Math.sin(f), cs = Math.cos(f);
      _hip[0] = 0; _hip[1] = py; _hip[2] = s * 0.11; _ft[0] = sn * stride * mx + (busy ? 0.12 * s : 0) + s * 0.16 * ck; _ft[1] = 0.05 + (cs > 0 ? cs * liftH : 0); _ft[2] = s * 0.13 + sn * stride * mz;
      if (air) { _ft[0] = -0.12 + s * 0.14; _ft[1] = 0.22; } if (!alive) { _ft[0] = 0.1 * s; _ft[1] = 0.05; _ft[2] = s * 0.22; }
      _pl[0] = 1; _pl[1] = 0.1; _pl[2] = s * 0.12; ik2(_hip, _ft, 0.46, 0.46, _pl, _kn); SEG(_hip, _kn, 0.2, 0.19, legC); SEG(_kn, _ft, 0.16, 0.16, legC);
      P(B, _ft[0] + 0.05, _ft[1] - 0.01, _ft[2], 0, 0, 0, 0, 0, 0, 0.27, 0.1, 0.13, 0x0b0b0c); }
  }
  const ty = py, T = (ox, oy, oz, sx, sy, sz, hex, mesh) => P(mesh || B, 0, ty, 0, 0, 0, lean, ox, oy, oz, sx, sy, sz, hex);
  T(0, 0.29, 0, 0.26, 0.6, 0.44, cloth);
  if (pol) { T(0.01, 0.35, 0, 0.31, 0.44, 0.47, 0x15181c); T(0.165, 0.42, 0, 0.03, 0.09, 0.3, 0xe9e7df); T(0, 0.02, 0, 0.29, 0.1, 0.48, 0x15181c); if (R.build) T(-0.19, 0.3, 0, 0.12, 0.34, 0.3, 0x2a62c9); }
  else { if (g.vest > 0) T(0.01, 0.35, 0, 0.3, 0.42, 0.47, 0x2b2e35); T(-0.2, 0.34, 0, 0.15, 0.4, 0.3, 0x24262c); }
  const hp = alive ? clamp(u.pitch || 0, -0.7, 0.7) * 0.5 : 0, hl = lean + hp;                 // 頭跟著瞄準方向點頭
  const H = (ox, oy, oz, sx, sy, sz, hex, mesh) => { _pe.set(0, 0, hl, 'YXZ'); _pq.setFromEuler(_pe); _pv.set(ox, oy - 0.62, oz).applyQuaternion(_pq); P(mesh || B, -Math.sin(lean) * 0.62 + _pv.x, ty + Math.cos(lean) * 0.62 + _pv.y, _pv.z, 0, 0, hl, 0, 0, 0, sx, sy, sz, hex); };
  H(0.01, 0.76, 0, 0.24, 0.27, 0.24, pol ? skin : 0x1b1b1e, S);
  if (g.helmet > 0) { H(0, 0.86, 0, 0.31, 0.21, 0.31, pol ? 0x1b2330 : HAT_COLS[u.id % 8], S); if (!pol) H(0.07, 0.83, 0, 0.36, 0.03, 0.3, HAT_COLS[u.id % 8]); }
  if (pol) { if (g.helmet > 0) H(0.14, 0.78, 0, 0.02, 0.17, 0.26, 0xb5ccd6); } else H(0.125, 0.8, 0, 0.03, 0.065, 0.22, 0x9fd0e8);      // 警察的大面罩是裝在頭盔上的：頭盔打爆了，面罩一併消失（抗爭者的是獨立的護目鏡）
  if (g.mask > 0) { H(0.14, 0.71, 0, 0.09, 0.09, 0.11, 0x2a2c30); const fc = pol ? 0x3a3d42 : 0xe85a9b; H(0.12, 0.7, -0.09, 0.06, 0.07, 0.07, fc); H(0.12, 0.7, 0.09, 0.06, 0.07, 0.07, fc); }
  /* 手臂與武器 */
  const cx = -Math.sin(lean) * 0.5, cy = ty + Math.cos(lean) * 0.5;
  _sR[0] = cx; _sR[1] = cy; _sR[2] = 0.27; _sL[0] = cx; _sL[1] = cy; _sL[2] = -0.27;
  if (!alive) { _gR[0] = cx - 0.1; _gR[1] = cy + 0.05; _gR[2] = 0.75; _gL[0] = cx - 0.1; _gL[1] = cy + 0.05; _gL[2] = -0.75; _t3[0] = 0; _t3[1] = -1; _t3[2] = 0; ik2(_sR, _gR, 0.32, 0.32, _t3, _eR); SEG(_sR, _eR, 0.13, 0.13, cloth); SEG(_eR, _gR, 0.11, 0.11, cloth); ik2(_sL, _gL, 0.32, 0.32, _t3, _eL); SEG(_sL, _eL, 0.13, 0.13, cloth); SEG(_eL, _gL, 0.11, 0.11, cloth); return; }
  const a = _an; a.ads = u.aimK || 0; a.aimK = u.aimK || 0; a.runK = 0; a.guard = u.guardK || 0; a.sx = a.sy = a.bx = a.by = 0; a.swing = Math.sin(ph) * Math.min(1, sp) * 0.5; a.cloth = cloth;
  setAim(cx, cy, 0, clamp(u.pitch || 0, -1.1, 1.1) * (0.35 + 0.65 * a.ads));
  drawHeld(u, false, a);
}
function drawMarker(u, hex) { const V = u.view || u; setRoot(V.x, u.y + 2.25, V.z, 0.785, 0.785); PB(0, 0, 0, 0.16, 0.16, 0.16, hex); }

/* ---------- 車輛（Batch 建模，幾何快取） ---------- */
const VGEO = {};
function vehBatch(kind, burnt) {
  const b = new Batch(), rb = mulberry(kind.length * 31 + 7);
  const C = hex => { if (!burnt) return lin(hex); const c = lin(hex), l = (c[0] + c[1] + c[2]) / 3 * 0.13 + 0.012 + rb() * 0.012; return [l * 1.25, l * 1.05, l * 0.92]; };
  const bx = (x, y, z, sx, sy, sz, hex, top) => b.box(x, y, z, sx, sy, sz, 0, C(hex), top === undefined ? undefined : C(top));
  const wheels = (xs, zw, r, w) => { for (const x of xs) for (const s of [-1, 1]) { bx(x, r, s * zw, r * 2, r * 2, w, 0x151618); bx(x, r, s * (zw + w / 2 + 0.01), r * 1.0, r * 1.0, 0.02, burnt ? 0x151618 : 0x8f9498); } };
  if (kind === 'taxi') {
    bx(0, 0.66, 0, 4.6, 0.6, 1.78, 0xc8102e); bx(-0.15, 1.22, 0, 2.5, 0.52, 1.62, 0xc9ccd0, 0xd9dcdf);
    bx(-0.15, 1.2, 0.815, 2.2, 0.38, 0.02, 0x1f2a33); bx(-0.15, 1.2, -0.815, 2.2, 0.38, 0.02, 0x1f2a33); bx(1.11, 1.2, 0, 0.02, 0.4, 1.44, 0x1f2a33); bx(-1.41, 1.2, 0, 0.02, 0.4, 1.44, 0x1f2a33);
    bx(-0.1, 1.53, 0, 0.26, 0.11, 0.5, 0xf4f2ea); bx(2.31, 0.48, 0, 0.1, 0.22, 1.8, 0x2a2c30); bx(-2.31, 0.48, 0, 0.1, 0.22, 1.8, 0x2a2c30);
    bx(2.31, 0.76, 0.62, 0.04, 0.14, 0.34, 0xf7f3d8); bx(2.31, 0.76, -0.62, 0.04, 0.14, 0.34, 0xf7f3d8); bx(-2.31, 0.78, 0.66, 0.04, 0.14, 0.3, 0xa0201a); bx(-2.31, 0.78, -0.66, 0.04, 0.14, 0.3, 0xa0201a);
    bx(2.31, 0.62, 0, 0.03, 0.12, 0.5, 0xf4f2ea); wheels([1.45, -1.45], 0.8, 0.33, 0.22);
  } else if (kind === 'minibus') {              // 紅色小巴：奶白車身、紅色車頂和裙邊，車頭上方一個白色的路線牌，擋風玻璃後面插着紅、白兩塊膠牌
    const cr = 0xf1e5bd, rd = 0xc8102e, gl = 0x27323b;
    bx(0, 1.05, 0, 6.5, 1.3, 2.0, cr); bx(0, 0.55, 0, 6.52, 0.18, 2.02, rd); bx(-0.1, 2.0, 0, 6.1, 0.62, 1.94, gl); bx(3.08, 2.0, 0, 0.3, 0.62, 1.9, 0x1f2a33); bx(-0.1, 2.5, 0, 6.3, 0.38, 2.0, rd, 0xb50e28);
    for (const s of [-1, 1]) { for (const x of [2.2, 1.0, -0.2, -1.4, -2.6]) bx(x, 2.0, s * 0.975, 0.1, 0.62, 0.03, cr); bx(-2.2, 1.3, s * 1.005, 0.5, 0.22, 0.02, 0xf4f2ea); bx(3.0, 1.9, s * 1.12, 0.08, 0.3, 0.16, 0x2a2c30);
      bx(3.27, 0.95, s * 0.7, 0.04, 0.18, 0.36, 0xf7f3d8); bx(-3.27, 1.0, s * 0.78, 0.04, 0.3, 0.2, 0xa0201a); }
    bx(1.9, 1.15, -1.01, 0.95, 1.5, 0.02, 0xe3d6ab); bx(1.9, 1.75, -1.015, 0.8, 0.5, 0.02, gl);
    bx(3.12, 2.5, 0, 0.14, 0.3, 1.5, 0xf4f2ea); bx(3.2, 2.5, 0, 0.02, 0.16, 1.1, rd); bx(3.24, 1.78, 0.45, 0.02, 0.16, 0.5, 0xd41f2c); bx(3.24, 1.78, -0.3, 0.02, 0.16, 0.36, 0xf4f2ea);
    bx(3.3, 0.52, 0, 0.12, 0.26, 2.0, 0x2a2c30); bx(-3.3, 0.52, 0, 0.12, 0.26, 2.0, 0x2a2c30); bx(-3.2, 2.0, 0, 0.06, 0.55, 1.5, 0x1f2a33); bx(-1.0, 2.72, 0, 1.0, 0.08, 0.8, 0xb50e28); wheels([2.1, -1.9], 0.9, 0.4, 0.26);
  } else if (kind === 'van') {
    bx(-0.35, 1.5, 0, 5.1, 2.1, 2.0, 0xf1f0ea, 0xe2e1da); bx(2.55, 1.05, 0, 0.75, 1.2, 1.96, 0xf1f0ea); bx(2.25, 1.95, 0, 0.1, 0.8, 1.7, 0x1f2a33);
    bx(-0.35, 1.22, 0, 5.12, 0.2, 2.03, 0xc8102e); bx(-0.35, 1.44, 0, 5.12, 0.14, 2.03, 0x1d4fa8);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { bx(1.25 - k * 1.2, 2.0, s * 1.005, 0.95, 0.55, 0.02, 0x27323b); bx(1.25 - k * 1.2, 2.0, s * 1.02, 0.95, 0.03, 0.02, 0x8f9498); bx(1.25 - k * 1.2, 2.0, s * 1.02, 0.03, 0.55, 0.02, 0x8f9498); }
    bx(1.4, 2.62, 0, 0.3, 0.14, 1.3, 0x2a62e0); bx(2.95, 0.55, 0, 0.12, 0.3, 2.0, 0x2a2c30); bx(-2.92, 0.55, 0, 0.1, 0.3, 2.0, 0x2a2c30);
    bx(2.93, 0.95, 0.72, 0.04, 0.18, 0.36, 0xf7f3d8); bx(2.93, 0.95, -0.72, 0.04, 0.18, 0.36, 0xf7f3d8); bx(-0.9, 2.62, 0, 0.9, 0.12, 0.9, 0x8f9498); wheels([1.85, -1.75], 0.9, 0.4, 0.26);
  } else if (kind === 'armour') {
    bx(-0.5, 1.95, 0, 4.4, 1.9, 2.36, 0x1b2a44, 0x16233a); bx(2.15, 1.55, 0, 1.3, 1.5, 2.3, 0x1b2a44); bx(2.3, 2.45, 0, 0.9, 0.5, 2.0, 0x1b2a44);
    bx(2.76, 2.42, 0, 0.03, 0.34, 1.7, 0x27323b); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) bx(0.9 - k * 1.3, 2.4, s * 1.19, 0.6, 0.3, 0.02, 0x27323b);
    bx(3.0, 1.0, 0, 0.25, 0.7, 2.4, 0x0f1114); bx(3.12, 1.5, 0, 0.06, 0.5, 1.9, 0x0f1114); bx(-0.6, 3.0, 0, 1.1, 0.25, 1.1, 0x16233a); bx(-0.6, 3.2, 0, 0.8, 0.2, 0.8, 0x0f1114);
    bx(1.7, 2.98, 0.6, 0.2, 0.16, 0.3, 0x2a62e0); bx(1.7, 2.98, -0.6, 0.2, 0.16, 0.3, 0x2a62e0); bx(-0.5, 0.95, 0, 4.2, 0.3, 2.0, 0x0f1114); wheels([1.9, -1.85], 1.02, 0.56, 0.36);
  } else {                                    // 水炮車
    bx(-1.1, 2.1, 0, 6.6, 2.4, 2.6, 0xf1f0ea, 0xe2e1da); bx(3.4, 1.9, 0, 2.2, 2.6, 2.56, 0xf1f0ea); bx(4.52, 2.4, 0, 0.03, 0.9, 2.2, 0x1f2a33);
    bx(-1.1, 1.5, 0, 6.62, 0.26, 2.63, 0x1d4fa8); bx(-1.1, 1.22, 0, 6.62, 0.16, 2.63, 0xc8102e); bx(4.7, 1.0, 0, 0.3, 1.0, 2.7, 0x0f1114); bx(4.86, 1.9, 0, 0.05, 1.5, 2.5, 0x2a2c30);
    bx(3.3, 3.34, 0, 0.9, 0.08, 0.9, 0x2a2c30);                                          // 車頂的炮座；炮塔是另一件（makeJetGun），會轉
    bx(2.6, 3.32, 0, 0.3, 0.16, 1.5, 0x2a62e0); bx(-1.1, 0.95, 0, 6.4, 0.3, 2.3, 0x0f1114); wheels([3.3, -2.4, -3.6], 1.1, 0.56, 0.36);
  }
  return b;
}
function makeVehicleMesh(kind, burnt) {
  const key = kind + (burnt ? '_b' : ''); if (!VGEO[key]) VGEO[key] = vehBatch(kind, burnt).mesh(G3.mat.plain).geometry;
  const m = new THREE.Mesh(VGEO[key], G3.mat.plain); m.castShadow = false; m.receiveShadow = true; return m;
}
/* 水炮的炮塔：座在駕駛室頂（車身座標 3.3, 3.38, 0）。外層跟着水平方向轉，裡面的炮管（children[0]）俯仰。幾何和車身一樣只建一次 */
function makeJetGun() {
  if (!VGEO.jetBase) { const base = new Batch(), tube = new Batch(), dk = lin(0x15161a);
    base.box(0, 0.16, 0, 0.5, 0.32, 0.5, 0, dk); base.box(0, 0.36, 0.26, 0.16, 0.3, 0.06, 0, dk); base.box(0, 0.36, -0.26, 0.16, 0.3, 0.06, 0, dk);
    tube.box(0.75, 0, 0, 1.7, 0.16, 0.16, 0, dk); tube.box(1.62, 0, 0, 0.14, 0.2, 0.2, 0, lin(0x8f9498)); tube.box(-0.05, 0, 0, 0.3, 0.26, 0.3, 0, lin(0x26282d));
    VGEO.jetBase = base.mesh(G3.mat.plain).geometry; VGEO.jetTube = tube.mesh(G3.mat.plain).geometry; }
  const g = new THREE.Group(), t = new THREE.Mesh(VGEO.jetTube, G3.mat.plain); t.position.set(0, 0.42, 0); g.add(t); g.add(new THREE.Mesh(VGEO.jetBase, G3.mat.plain)); g.position.set(3.3, 3.38, 0); return g;
}

/* ---------- 建造物：路障、投石機、出生點 ---------- */
const BGEO = {};
/* ---- 投石機＝巨型彈弓 ----
   絞盤把皮兜向後下方拉，兩條橡筋越拉越長（儲存勢能）；放手，皮兜沿發射方向彈過叉頂，橡筋再回彈幾下才停。 */
const CATA = { fx: 0.6, fy: 2.5, fz: 0.86, rx: 0.34, ry: 2.0, pull: 2.3, fwd: 0.95, wx: -1.45, wy: 0.6, snap: 0.7, fly: 0.07 };
const _cax = new THREE.Vector3(1, 0, 0), _cav = new THREE.Vector3();
const CATA_COL = { band: 0xd8c49a, pouch: 0x3a3026, shot: 0xc8102e, rope: 0x8f8672, crank: 0x3a3d42 };
/* 活動部件的材質直接放在 G3.mat 裡：開場預熱時一併編譯，第一次蓋投石機就不用臨場編譯著色器 */
function cataMat(k) { const id = 'cata_' + k; return G3.mat[id] || (G3.mat[id] = new THREE.MeshLambertMaterial({ color: CATA_COL[k] })); }
function cataParts(m) {
  const unit = G3.unitBox || (G3.unitBox = new THREE.BoxGeometry(1, 1, 1));
  const mk = (k) => { const q = new THREE.Mesh(unit, cataMat(k)); q.castShadow = false; m.add(q); return q; };
  m.userData.cata = { bL: mk('band'), bR: mk('band'), pouch: mk('pouch'), shot: mk('shot'), rope: mk('rope'), crank: mk('crank') };
}
function cataPose(m, draw, rel, th) {             // draw 0…1：拉了多少；rel：放手後過了幾秒（負數＝不在回彈）；th：仰角
  const P = m.userData.cata; if (!P) return; const C = CATA, c = Math.cos(th), s = Math.sin(th), snapping = rel >= 0 && rel < C.snap;
  const dx = C.fx - c * C.pull, dy = Math.max(0.5, C.fy - s * C.pull), wx = C.fx + c * C.fwd, wy = C.fy + s * C.fwd; let px, py;
  if (snapping) { if (rel < C.fly) { const k = rel / C.fly; px = lerp(dx, wx, k * k); py = lerp(dy, wy, k * k); } else { const t = rel - C.fly, o = Math.exp(-6 * t) * Math.cos(30 * t); px = C.rx + (wx - C.rx) * o; py = C.ry + (wy - C.ry) * o; } }
  else { const e = draw * draw * (3 - 2 * draw); px = lerp(C.rx, dx, e); py = lerp(C.ry, dy, e); }
  for (let k = 0; k < 2; k++) { const b = k ? P.bR : P.bL, sz = k ? -1 : 1, az = C.fz * sz, bz = 0.14 * sz, L = Math.hypot(px - C.fx, py - C.fy, bz - az);
    b.position.set((C.fx + px) / 2, (C.fy + py) / 2, (az + bz) / 2); b.scale.set(L, clamp(0.1 - L * 0.02, 0.035, 0.085), 0.05); b.quaternion.setFromUnitVectors(_cax, _cav.set(px - C.fx, py - C.fy, bz - az).normalize()); }
  P.pouch.position.set(px, py, 0); P.pouch.scale.set(0.14, 0.3, 0.42); P.pouch.rotation.set(0, 0, th);
  P.shot.visible = !snapping && draw > 0.3; P.shot.position.set(px + c * 0.16, py + s * 0.16, 0); P.shot.scale.set(0.26, 0.26, 0.26); P.shot.rotation.set(0, 0, th);
  const taut = !snapping && draw > 0.02; P.rope.visible = taut;
  if (taut) { const L = Math.hypot(px - C.wx, py - C.wy); P.rope.position.set((px + C.wx) / 2, (py + C.wy) / 2, 0); P.rope.scale.set(L, 0.03, 0.03); P.rope.rotation.set(0, 0, Math.atan2(py - C.wy, px - C.wx)); }
  P.crank.position.set(C.wx, C.wy, 0.72); P.crank.scale.set(0.07, 0.6, 0.07); P.crank.rotation.set(0, 0, draw * 15);
}
/* 燃燒的雜物上的火：三組低模火舌（底部淺黃、尖端橙紅），各自按不同節奏伸縮、搖擺。
   用不透明的自發光材質，所以在光亮的背景前（例如圖鑑）一樣看得清楚；粒子只負責光暈、火星和黑煙 */
const FLAME = [                                   // 每組三條火舌：[x, z, 半徑, 高]
  [[0.05, -0.1, 0.52, 2.05], [0.9, 0.45, 0.3, 1.05], [-0.72, -0.78, 0.27, 0.9]],
  [[-0.62, 0.38, 0.42, 1.55], [0.55, -0.72, 0.33, 1.2], [1.2, -0.15, 0.22, 0.75]],
  [[0.32, 0.74, 0.37, 1.3], [-1.1, -0.12, 0.25, 0.85], [-0.2, -1.0, 0.3, 1.1]]];
function flameGeo(list, seed) {
  const b = new Batch(), r = mulberry(seed), col = [lin(0xffe98f), lin(0xffc233), lin(0xff7d18), lin(0xee3a0b)], N = 5;
  for (const f of list) { const x = f[0], z = f[1], R = f[2], h = f[3], lx = (r() - 0.5) * R * 1.1, lz = (r() - 0.5) * R * 1.1, a0 = r() * TAU;
    const rings = [[0.12, 0.6, 0], [0.12 + h * 0.2, 1, 0.1], [0.12 + h * 0.55, 0.58, 0.45]].map((q, j) => { const o = [];
      for (let k = 0; k < N; k++) { const a = a0 + k / N * TAU + j * 0.3; o.push(b.vert(x + lx * q[2] + Math.cos(a) * R * q[1], q[0], z + lz * q[2] + Math.sin(a) * R * q[1], 0, 1, 0, shade(col[j], k % 2 ? 1 : 0.86))); } return o; });
    const top = b.vert(x + lx, 0.12 + h, z + lz, 0, 1, 0, col[3]);
    for (let k = 0; k < N; k++) { const n = (k + 1) % N;
      for (let j = 0; j < 2; j++) b.i.push(rings[j][n], rings[j][k], rings[j + 1][k], rings[j][n], rings[j + 1][k], rings[j + 1][n]);
      b.i.push(rings[2][n], rings[2][k], top); } }
  return b.mesh(G3.mat.glow).geometry;
}
function flameParts(m) {
  const G = G3.flameGeo || (G3.flameGeo = FLAME.map((l, i) => flameGeo(l, 31 + i * 17)));
  m.userData.flames = G.map(g => { const q = new THREE.Mesh(g, G3.mat.glow); q.castShadow = false; q.receiveShadow = false; m.add(q); return q; });
  flamePose(m, 0, 1);
}
function flamePose(m, t, k) {                     // t：秒；k：火勢 0…1（剛點着和快要熄滅時較小）
  const F = m.userData.flames; if (!F) return;
  for (let i = 0; i < F.length; i++) { const q = F[i], p = i * 2.4 + 0.7, w = Math.sin(t * 9.3 + p) * 0.6 + Math.sin(t * 15.7 + p * 2.1) * 0.4;
    q.visible = k > 0.02; q.scale.set(k * (1 - w * 0.07), k * (1 + w * 0.2), k * (1 - w * 0.07));
    q.rotation.set(Math.sin(t * 5.1 + p) * 0.07, Math.sin(t * 2.2 + p) * 0.1, Math.cos(t * 4.3 + p * 1.3) * 0.07); }
}
/* 圖鑑用的裝備模型。急救包：綠色小包（白十字、拉鏈、提手），旁邊是一卷繃帶和一瓶生理鹽水 */
/* ---------- 圖鑑用的裝備模型：放在原點，正面朝 +X ---------- */
function gearMesh(id) {
  const b = new Batch(), fin = k => { const m = b.mesh(G3.mat.plain); m.castShadow = false; m.receiveShadow = true; m.scale.setScalar(k); return m; };
  /* 直立的圓牌（面向 +X）：一圈四邊形拼成；back＝背面那一層 */
  const disc = (x, cy, r, col, back) => { const n = 24, P = k => [x, cy + Math.cos(k / n * TAU) * r, Math.sin(k / n * TAU) * r]; for (let k = 0; k < n; k += 2) { if (back) b.face([x, cy, 0], P(k + 2), P(k + 1), P(k), col); else b.face([x, cy, 0], P(k), P(k + 1), P(k + 2), col); } };
  /* 圓頂：幾層向上收窄的圓台 */
  const dome = (y, r, h, col, top) => { let yy = y; for (const q of [[1, 0.98, 0.34], [0.98, 0.84, 0.3], [0.84, 0.52, 0.24], [0.52, 0.12, 0.12]]) { b.cyl(0, yy, 0, r * q[0], h * q[2], 14, col, top || col, r * q[1]); yy += h * q[2]; } };
  if (id === 'helmet') { const y = lin(0xf2c230), yd = lin(0xd9a91f);                              // 抗爭者的黃色安全帽：帽簷、帽舌、帽殼、頂上的加強筋
    b.cyl(0, 0, 0, 0.165, 0.012, 16, yd, y); b.box(0.13, 0.006, 0, 0.14, 0.012, 0.2, 0, yd, y); dome(0.012, 0.135, 0.15, y); b.box(0, 0.137, 0, 0.2, 0.02, 0.03, 0, yd, y);
    for (const s of [-1, 1]) b.box(0, 0.03, s * 0.137, 0.05, 0.02, 0.006, 0, lin(0x2a2c30)); return fin(2.4); }
  if (id === 'polHelmet') { const n = lin(0x1b2330), n2 = lin(0x2a3444), vz = lin(0xb5ccd6);      // 防暴頭盔：盔殼、護頸、三片透明面罩、面罩的轉軸
    b.cyl(0, 0, 0, 0.15, 0.06, 14, n, n2, 0.15); dome(0.06, 0.15, 0.17, n, n2); b.box(-0.13, -0.03, 0, 0.05, 0.12, 0.26, 0, n2);
    b.box(0.157, 0, 0, 0.012, 0.17, 0.2, 0, vz); for (const s of [-1, 1]) b.box(0.135, 0, s * 0.125, 0.012, 0.17, 0.08, s * -0.6, vz); b.box(0.13, 0.09, 0, 0.07, 0.02, 0.3, 0, n2); return fin(2.4); }
  if (id === 'goggles') { const fr = lin(0x24272b), st = lin(0x3a3d42);                               // 護目鏡：鏡框、鏡片、鼻樑、橡筋帶
    b.box(0, 0.05, 0, 0.05, 0.085, 0.24, 0, fr); b.box(0.028, 0.05, 0, 0.006, 0.062, 0.21, 0, lin(0x9fd0e8)); b.box(0.03, 0.05, 0, 0.008, 0.07, 0.014, 0, fr);
    for (const s of [-1, 1]) b.box(-0.1, 0.05, s * 0.118, 0.2, 0.03, 0.006, 0, st); b.box(-0.2, 0.05, 0, 0.006, 0.03, 0.24, 0, st); return fin(2.4); }
  if (id === 'mask') { const bd = lin(0x2a2c30), pk = lin(0xe85a9b), pk2 = lin(0xc7447f), st = lin(0x3a3d42);          // 半面罩：面罩、呼氣閥、兩邊的粉紅色濾罐、頭帶
    b.box(0, 0.07, 0, 0.1, 0.12, 0.13, 0, bd, st); b.box(0.055, 0.05, 0, 0.03, 0.05, 0.06, 0, lin(0x1c1e21));
    for (const s of [-1, 1]) { b.box(0.02, 0.06, s * 0.105, 0.085, 0.085, 0.045, s * 0.35, pk, pk2); b.box(0.011, 0.06, s * 0.13, 0.06, 0.06, 0.012, s * 0.35, pk2); b.box(-0.1, 0.1, s * 0.07, 0.16, 0.014, 0.006, 0, st); b.box(-0.1, 0.035, s * 0.07, 0.16, 0.014, 0.006, 0, st); } return fin(2.4); }
  if (id === 'policeMask') { const bd = lin(0x2a2c30), cn = lin(0x3a3d42);                             // 全面罩：罩身、鏡片、接口、側面的濾罐、頭帶
    b.box(0, 0.13, 0, 0.14, 0.24, 0.18, 0, bd, cn); b.box(0.072, 0.17, 0, 0.008, 0.1, 0.15, 0, lin(0x8fb3c4)); b.box(0.09, 0.06, 0, 0.05, 0.07, 0.07, 0, lin(0x1c1e21)); b.cyl(0.03, 0, -0.14, 0.05, 0.09, 12, cn, lin(0x55595f));
    for (const s of [-1, 1]) for (const yy of [0.2, 0.12, 0.05]) b.box(-0.12, yy, s * 0.085, 0.12, 0.014, 0.006, 0, cn); return fin(2.4); }
  if (id === 'umbrella') { const dk = lin(0x2b2018);                                                   // 撐開的黃傘：傘面、中棒、傘頂、彎柄
    b.cyl(0, 0.62, 0, 0.56, 0.2, 8, lin(0xd9a91f), lin(0xf2c230), 0.02); b.cyl(0, 0.04, 0, 0.012, 0.8, 6, lin(0x777b80)); b.cyl(0, 0.82, 0, 0.012, 0.06, 6, dk);
    b.box(0, 0.03, 0, 0.03, 0.06, 0.03, 0, dk); b.box(0.025, 0.012, 0, 0.06, 0.024, 0.03, 0, dk); return fin(1.7); }
  if (id === 'woodShield') { const hd = lin(0x3a2a1c);                                                 // 木盾：四塊直木板、正面兩條橫木、背面的把手
    for (let k = 0; k < 4; k++) b.box(0, 0.41, -0.21 + k * 0.14, 0.035, 0.82, 0.135, 0, lin(k % 2 ? 0x7a5530 : 0x8a6238)); for (const yy of [0.2, 0.62]) b.box(0.024, yy, 0, 0.014, 0.06, 0.56, 0, lin(0x5a3f22));
    b.box(-0.045, 0.43, 0, 0.03, 0.2, 0.03, 0, hd); for (const yy of [0.34, 0.52]) b.box(-0.03, yy, 0, 0.03, 0.02, 0.03, 0, hd); return fin(1.7); }
  if (id === 'roadSign') { const wh = lin(0xf4f2ea), gy = lin(0x8f9498), cy = 0.78, x = 0.009;          // 「直行」路牌：鋸下來的一截鐵柱、白邊藍底的圓牌、白色箭嘴（箭桿＋左右兩翼）
    b.cyl(-0.03, 0, 0, 0.02, 0.62, 8, gy); disc(0, cy, 0.33, wh); disc(0.004, cy, 0.3, lin(0x0f6cbd)); disc(-0.012, cy, 0.33, gy, true);
    b.box(x, cy - 0.057, 0, 0.004, 0.396, 0.084, 0, wh);
    b.face([x, cy + 0.266, 0], [x, cy + 0.141, 0.125], [x, cy + 0.016, 0.125], [x, cy + 0.141, 0], wh); b.face([x, cy + 0.266, 0], [x, cy + 0.141, 0], [x, cy + 0.016, -0.125], [x, cy + 0.141, -0.125], wh); return fin(1.7); }
  if (id === 'vest') { const d = lin(0x2b2e35), d2 = lin(0x24262c), d3 = lin(0x3a3e47);                // 防彈衣：衣身、肩帶、胸前三個袋、兩側的束帶
    b.box(0, 0.26, 0, 0.26, 0.44, 0.44, 0, d, d3); for (const s of [-1, 1]) { b.box(0, 0.53, s * 0.15, 0.2, 0.1, 0.1, 0, d2, d3); b.box(0, 0.24, s * 0.225, 0.2, 0.08, 0.016, 0, d2); }
    for (const z of [-0.13, 0, 0.13]) b.box(0.14, 0.17, z, 0.04, 0.13, 0.1, 0, d2, d3); b.box(0.133, 0.37, 0, 0.012, 0.05, 0.3, 0, d3); return fin(1.7); }
  if (id === 'bigShield') { const rim = lin(0x39424a), hd = lin(0x15161a);                             // 防暴方盾：透明盾身、藍色橫帶、上下包邊、背面的把手
    b.box(0, 0.56, 0, 0.022, 1.08, 0.58, 0, lin(0xa5c0ce), lin(0x8fb0c0)); b.box(0.014, 0.82, 0, 0.008, 0.13, 0.44, 0, lin(0x1d2a44)); b.box(0, 1.1, 0, 0.03, 0.03, 0.6, 0, rim); b.box(0, 0.02, 0, 0.03, 0.03, 0.6, 0, rim);
    b.box(-0.04, 0.56, 0, 0.04, 0.2, 0.03, 0, hd); for (const yy of [0.47, 0.65]) b.box(-0.025, yy, 0, 0.03, 0.02, 0.03, 0, hd); return fin(1.5); }
  const g = lin(0x2f9e5a), g2 = lin(0x237a45), w = lin(0xf4f4ee), w2 = lin(0xdcd9cf);                  // 急救包
  b.box(0, 0.1, 0, 0.36, 0.2, 0.24, 0, g, lin(0x3bb56c)); b.box(0, 0.168, 0, 0.368, 0.014, 0.248, 0, g2);                 // 包身、拉鏈
  b.box(0, 0.212, 0, 0.12, 0.012, 0.03, 0, g2); b.box(-0.06, 0.205, 0, 0.012, 0.014, 0.03, 0, g2); b.box(0.06, 0.205, 0, 0.012, 0.014, 0.03, 0, g2);     // 提手
  b.box(0.181, 0.085, 0, 0.006, 0.11, 0.036, 0, w); b.box(0.181, 0.085, 0, 0.006, 0.036, 0.11, 0, w);                    // 正面的白十字
  b.box(-0.181, 0.085, 0, 0.006, 0.11, 0.036, 0, w); b.box(-0.181, 0.085, 0, 0.006, 0.036, 0.11, 0, w);
  b.cyl(0.02, 0, 0.23, 0.055, 0.075, 12, w2, w); b.cyl(0.02, 0.075, 0.23, 0.018, 0.004, 8, lin(0xb9b5a8), lin(0xb9b5a8));   // 繃帶卷
  b.box(0.085, 0.006, 0.26, 0.11, 0.008, 0.07, 0.5, w);                                                                    // 拉出來的一段
  b.cyl(-0.17, 0, 0.21, 0.036, 0.12, 10, lin(0xdbe8f1), lin(0xdbe8f1)); b.cyl(-0.17, 0.12, 0.21, 0.02, 0.028, 8, lin(0x2a62e0), lin(0x2a62e0));      // 生理鹽水
  b.box(-0.17, 0.062, 0.21, 0.075, 0.05, 0.075, 0.4, lin(0x4f8fd0));                                                         // 瓶上的標籤
  return fin(2.4);
}
function barrMesh(type, bare) {
  if (!BGEO[type]) {
    const b = new Batch(), r = mulberry(type.length * 97 + 3);
    if (type === 'brick') { for (let rz = -1; rz <= 1; rz++) for (let k = 0; k < 9; k++) { const z = -2.2 + k * 0.55 + (rz ? 0.27 : 0), x = rz * 0.55, c = lin(r() > 0.3 ? 0xa35a3e : 0x8a8f92);
        b.box(x - 0.11, 0.1, z, 0.07, 0.2, 0.1, 0, c); b.box(x + 0.11, 0.1, z, 0.07, 0.2, 0.1, 0, c); b.box(x, 0.235, z, 0.3, 0.07, 0.1, 0, c); } }
    else if (type === 'fire') { for (let k = 0; k < 16; k++) { const a = r() * TAU, d = r() * 1.5; b.box(Math.cos(a) * d, 0.18 + r() * 0.5, Math.sin(a) * d, 0.5 + r() * 1.3, 0.12 + r() * 0.3, 0.2 + r() * 0.5, r() * 3, lin([0x2b241f, 0x4a3a2c, 0x1a1715, 0x5d4a35][k % 4])); }
      b.box(0.3, 0.45, -0.2, 0.9, 0.9, 0.9, 0.4, lin(0x242424)); b.cyl(-0.6, 0, 0.5, 0.34, 0.7, 8, lin(0x1c1c1c)); }
    else if (type === 'bin') { for (const q of [[0, 0, 0xe8731c], [0.72, 0.15, 0xe8731c], [-0.66, 0.2, 0x3c7d4d], [0.2, 0.75, 0xe8731c], [0.1, -0.7, 0x3c7d4d]]) { b.box(q[0], 0.62, q[1], 0.62, 1.24, 0.62, q[0] * 0.6, lin(q[2])); b.box(q[0], 1.3, q[1], 0.68, 0.14, 0.68, q[0] * 0.6, lin(0x3a3d42)); b.box(q[0] + 0.32, 0.95, q[1], 0.02, 0.2, 0.34, q[0] * 0.6, lin(0x1c1d21)); } }
    else if (type === 'catapult') { const w = lin(0x8a6238), w2 = lin(0x6b4a2c), w3 = lin(0x55381f), iron = lin(0x3a3d42), C = CATA;
      /* 巨型彈弓的骨架（+x 是發射方向）：兩條滑木和四條橫木做底座；前面兩根叉柱，各有一長一短兩條斜撐；
         後面一個絞盤；旁邊一箱爆竹。斜撐全部在叉柱的外側平面上，橡筋、皮兜和拉繩在兩根叉柱之間活動，互不相碰。
         橡筋、皮兜、拉繩和絞盤的搖柄是會動的零件，另外掛上去（cataParts／cataPose）。 */
      for (const sd of [-1, 1]) b.beam([-1.95, 0.1, sd * 0.86], [1.55, 0.1, sd * 0.86], 0.18, 0.2, w2);
      for (const x of [-1.75, -0.75, C.fx, 1.4]) b.beam([x, 0.12, -0.95], [x, 0.12, 0.95], 0.16, 0.16, w3);
      for (const sd of [-1, 1]) { const z0 = sd * 0.8, z1 = sd * C.fz;
        b.beam([C.fx, 0.18, z0], [C.fx, C.fy + 0.16, z1], 0.17, 0.17, w);                                   // 叉柱（頂端微微外張）
        b.beam([C.fx - 0.02, 2.02, sd * 0.97], [-1.6, 0.24, sd * 0.97], 0.11, 0.13, w2);                    // 後斜撐
        b.beam([C.fx + 0.02, 1.5, sd * 0.97], [1.42, 0.24, sd * 0.97], 0.11, 0.13, w2);                     // 前斜撐
        b.box(C.fx, C.fy + 0.06, z1, 0.26, 0.2, 0.26, 0, iron); b.box(C.fx - 0.05, C.fy, z1 - sd * 0.15, 0.08, 0.08, 0.1, 0, iron); }       // 叉頂的鐵箍和掛橡筋的鈎
      b.beam([C.fx, 0.78, -0.8], [C.fx, 0.78, 0.8], 0.12, 0.14, w);                                           // 兩根叉柱之間的橫樑（皮兜在它上面很高的地方彈過）
      for (const sd of [-1, 1]) { b.box(C.wx, 0.44, sd * 0.56, 0.5, 0.66, 0.09, 0, w); b.box(C.wx, C.wy, sd * 0.62, 0.3, 0.3, 0.05, 0, iron); }       // 絞盤的兩塊側板和棘輪
      b.box(C.wx, C.wy, 0, 0.24, 0.24, 1.06, 0, w3); b.box(C.wx, C.wy, 0, 0.3, 0.3, 0.36, 0, lin(0x8f8672));                                            // 轆轤和繞在上面的繩
      b.box(-0.25, 0.3, -1.5, 0.74, 0.44, 0.5, 0.25, w); for (let k = 0; k < 4; k++) b.box(-0.48 + k * 0.155, 0.58, -1.46 - k * 0.04, 0.1, 0.16, 0.34, 0.25, lin(0xa0201a)); }
    else if (type === 'cone') { b.cyl(0, 0.04, 0, 0.26, 0.62, 8, lin(0xe8731c), null, 0.04); b.box(0, 0.02, 0, 0.56, 0.04, 0.56, 0, lin(0xe8731c)); b.cyl(0, 0.26, 0, 0.19, 0.12, 8, lin(0xf4f2ea), null, 0.15); }
    else if (type === 'mills') { const s = lin(0xb9c0c6), s2 = lin(0x8f989e);                        // 鐵馬：三塊連成一排
      for (let k = -1; k <= 1; k++) { const z = k * 1.95; b.box(0, 1.05, z, 0.05, 0.05, 1.9, 0, s); b.box(0, 0.25, z, 0.05, 0.05, 1.9, 0, s); for (let q = -4; q <= 4; q++) b.box(0, 0.65, z + q * 0.21, 0.03, 0.8, 0.03, 0, s2);
        b.box(0, 0.55, z - 0.93, 0.05, 1.1, 0.05, 0, s); b.box(0, 0.55, z + 0.93, 0.05, 1.1, 0.05, 0, s); b.box(0, 0.03, z - 0.8, 0.5, 0.05, 0.06, 0, s2); b.box(0, 0.03, z + 0.8, 0.5, 0.05, 0.06, 0, s2); } }
    else if (type === 'water') { for (let k = -1; k <= 1; k++) { const z = k * 1.72, c = lin(k ? 0xf1f0ea : 0xe8731c), c2 = lin(k ? 0xd9d8d2 : 0xc95f14);              // 大型水馬
        b.box(0, 0.45, z, 0.85, 0.9, 1.66, 0, c2); b.box(0, 1.35, z, 0.6, 0.95, 1.66, 0, c); b.box(0, 1.86, z, 0.5, 0.08, 1.5, 0, c2); b.box(0.31, 1.3, z, 0.02, 0.5, 0.9, 0, c2); b.box(-0.31, 1.3, z, 0.02, 0.5, 0.9, 0, c2); } }
    else if (type === 'rally_prot') { const pole = lin(0xb9c0c6);                                     // 物資站：摺疊帳篷＋物資
      for (const q of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) b.box(q[0], 1.1, q[1], 0.06, 2.2, 0.06, 0, pole);
      b.box(0, 2.24, 0, 2.9, 0.08, 2.9, 0, lin(0x1d5fa8), lin(0x2a6fc0)); b.cyl(0, 2.28, 0, 1.9, 0.6, 4, lin(0x2a6fc0), null, 0.05); b.box(0, 2.1, 1.44, 2.9, 0.26, 0.03, 0, lin(0xf4f2ea)); b.box(0, 2.1, -1.44, 2.9, 0.26, 0.03, 0, lin(0xf4f2ea));
      b.box(0.3, 0.72, -0.5, 1.5, 0.05, 0.7, 0, lin(0xe2e1da)); for (const q of [[-0.4, -0.8], [1.0, -0.8], [-0.4, -0.2], [1.0, -0.2]]) b.box(q[0], 0.36, q[1], 0.04, 0.72, 0.04, 0, pole);
      for (let k = 0; k < 4; k++) b.cyl(-0.2 + k * 0.32, 0.75, -0.5, 0.13, 0.12, 8, lin(HAT_COLS[k * 3 % 8]), null, 0.06); for (let k = 0; k < 5; k++) b.cyl(0.0 + k * 0.14, 0.75, -0.24, 0.04, 0.2, 6, lin(0xbfe0ea));
      b.box(-0.8, 0.25, 0.6, 0.6, 0.5, 0.45, 0.3, lin(0x8a6238)); b.box(-0.75, 0.68, 0.6, 0.5, 0.36, 0.4, 0.1, lin(0xa27846)); b.box(0.9, 0.2, 0.7, 0.5, 0.4, 0.5, -0.2, lin(0xf4f2ea)); b.box(0.9, 0.42, 0.7, 0.2, 0.05, 0.06, -0.2, lin(0xc8102e)); b.box(0.9, 0.42, 0.7, 0.06, 0.05, 0.2, -0.2, lin(0xc8102e));
      b.box(1.36, 1.5, 1.36, 0.04, 3.0, 0.04, 0, pole); b.box(1.36, 2.7, 0.96, 0.02, 0.5, 0.8, 0, lin(0x101114)); }
    else if (type === 'rally_pol') { const navy = lin(0x1b2a44), tape = lin(0xe8731c);                 // 警方集結點：器材箱、指揮板、藍燈、封鎖帶
      for (const q of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) { b.cyl(q[0], 0, q[1], 0.16, 0.08, 8, lin(0x2a2c30)); b.box(q[0], 0.5, q[1], 0.05, 1.0, 0.05, 0, lin(0xf4f2ea)); }
      b.box(0, 0.9, -1.4, 2.8, 0.07, 0.01, 0, tape); b.box(0, 0.9, 1.4, 2.8, 0.07, 0.01, 0, tape); b.box(-1.4, 0.9, 0, 0.01, 0.07, 2.8, 0, tape);
      b.box(-0.5, 0.3, -0.5, 1.0, 0.6, 0.6, 0.1, navy, lin(0x24365a)); b.box(-0.45, 0.82, -0.5, 0.8, 0.44, 0.5, 0.2, navy, lin(0x24365a)); b.box(0.7, 0.25, -0.7, 0.6, 0.5, 0.5, -0.2, lin(0x3a3d42));
      b.box(0.5, 0.85, 0.7, 0.05, 1.7, 0.05, 0, lin(0x8f9498)); b.box(0.5, 1.25, 0.7, 0.04, 0.8, 1.1, 0, lin(0xf4f2ea)); b.box(0.52, 1.25, 0.7, 0.01, 0.5, 0.8, 0, lin(0x1d4fa8));
      b.box(-1.0, 1.4, 1.0, 0.06, 2.8, 0.06, 0, lin(0x8f9498)); b.box(-1.0, 2.86, 1.0, 0.2, 0.14, 0.2, 0, lin(0x2a62e0)); b.box(-1.0, 2.3, 0.62, 0.02, 0.46, 0.7, 0, navy); }
    BGEO[type] = b.mesh(G3.mat.plain).geometry;
  }
  const m = new THREE.Mesh(BGEO[type], G3.mat.plain); m.castShadow = false; m.receiveShadow = true; if (type === 'catapult' && !bare) { cataParts(m); cataPose(m, 0, -1, 0.6); } if (type === 'fire' && !bare) flameParts(m); return m;
}
