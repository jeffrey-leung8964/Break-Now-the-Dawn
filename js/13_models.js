/* ==========================================================================
   2. 模型與動作：人物骨架（有手肘、膝蓋，用雙骨 IK）、武器、車輛、建造物
   座標：+X 向前、+Y 向上、+Z 是右手邊。第一人稱與第三人稱共用同一套武器與手臂。
   ========================================================================== */
const POOL = { box: null, ball: null, cone: null, melon: null, glass: null, pane: null, glassR: null, paneR: null, smoke: null, soft: null, limb: null, rod: null, orb: null, helm: null, tac: null, hat: null, pmask: null, hmask: null, bmask: null, gog: null, hood: null, hair: null, tail: null, visor: null };          // glass：透明膠（盾身）；pane：自己手上那塊盾，再透明一些；R 結尾的是圓盾用的。soft、limb、orb：圓角的軀幹、四肢、頭；rod：沿 X 軸的圓棍；其餘是頭上的裝備（見 HEAD_GEO），visor 是透明的面罩
/* 人物用哪一套形狀：近的用圓角的，遠的用方塊和粗略的球（看不出分別，三角形少九成）。畫每個人之前先叫 lod() */
const LOD = { body: null, limb: null, ball: null }, lod = near => { LOD.body = near ? POOL.soft : POOL.box; LOD.limb = near ? POOL.limb : POOL.box; LOD.ball = near ? POOL.orb : POOL.ball; };
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(0, 0, 0, 'YXZ'), _pv = new THREE.Vector3(), _ps = new THREE.Vector3(), _ROOT = new THREE.Matrix4(), _pc = new THREE.Color(), _colC = new Map();
/* 圓盾的盾身：一塊凸透鏡，直徑和厚度都是 1，正面朝 +X */
const lensGeo = () => new THREE.SphereGeometry(0.5, 16, 6).rotateZ(-Math.PI / 2);
/* 圓角的方塊，邊長是 1；a、b、c＝沿 X、Y、Z 三個方向，角位佔邊長的幾成（0.5 就是全圓） */
function softGeo(a, b, c) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, r = [a, b, c], v = [0, 0, 0], u = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < p.count; i++) { let l = 0; v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i); for (let k = 0; k < 3; k++) { const m = 0.5 - r[k]; q[k] = Math.sign(v[k]) * m; u[k] = Math.abs(v[k]) > 0.4 ? Math.sign(v[k]) : 0; l += u[k] * u[k]; } l = Math.sqrt(l); p.setXYZ(i, q[0] + u[0] / l * a, q[1] + u[1] / l * b, q[2] + u[2] / l * c); const x = u[0] / a, y = u[1] / b, z = u[2] / c, e = hyp3(x, y, z); n.setXYZ(i, x / e, y / e, z / e); }
  return g;
}
/* 人物的質感：輪廓邊緣有一線天空的反光，全黑的衣服在暗處也看得出身形 */
const softMat = o => inject(new THREE.MeshLambertMaterial(o || {}), 'soft', ['uniform vec3 uRim;', '', '\toutgoingLight += uRim * ( 0.3 + diffuseColor.rgb ) * pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.6 );']);
/* 西瓜：淺綠和深綠的瓜紋由蒂頭繞到瓜尾（X 軸），直徑是 1 */
function melonGeo() {
  const g = new THREE.SphereGeometry(0.5, 18, 8).rotateZ(-Math.PI / 2).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), A = lin(0x5aa845), D = lin(0x1f5a28);
  for (let i = 0; i < p.count; i += 3) { const y = p.getY(i) + p.getY(i + 1) + p.getY(i + 2), z = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), k = Math.floor((Math.atan2(z, y) + Math.PI) / TAU * 18) % 2 ? D : A; for (let j = 0; j < 3; j++) c.set(k, (i + j) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
/* ---------- 頭盔和面具 ----------
   每件一個幾何，戰場上的人和圖鑑用同一個。以頭的中心為原點（頭闊約 0.24 米），+X 向前。方位角 a：0＝正面，正數向右耳（+Z）。
   earth(r, a, y)＝半徑 r（[x, y, z] 三個方向）的橢球面上，方位 a、高度 y 的一點 */
const sstep = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, tone = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const earth = (r, a, y) => { const k = Math.sqrt(Math.max(0, 1 - (y / r[1]) * (y / r[1]))); return [r[0] * k * Math.cos(a), y, r[2] * k * Math.sin(a)]; };
/* 盔殼：r 半徑、c 中心 [x, y]，rim(|a|)＝盔邊在這個方位有多高，side／edge＝殼和邊的顏色 */
function shellOf(b, r, c, rim, side, edge) {
  const f = (u, v) => { const a = (u * 2 - 1) * Math.PI, e0 = Math.asin(clamp((rim(Math.abs(a)) - c[1]) / r[1], -1, 1)), e = lerp(e0, Math.PI / 2, v), k = 1 + 0.045 * Math.pow(1 - v, 5), h = Math.cos(e), h2 = k * h; return [c[0] + r[0] * h2 * Math.cos(a), c[1] + r[1] * Math.sin(e), r[2] * h2 * Math.sin(a)]; };
  b.surf(30, 9, f, side); b.surf(30, 1, (u, v) => { const p = f(u, 0), k = 1 + 0.035 * Math.sin(v * Math.PI); return [c[0] + (p[0] - c[0]) * k, p[1] + (v - 0.45) * 0.02, p[2] * k]; }, edge);
}
/* 繞着頭的帶：方位 a0 → a1、上下 y0 → y1，離頭 r */
const band = (b, r, a0, a1, y0, y1, c, n) => b.surf(n || 12, 1, (u, v) => { const a = lerp(a0, a1, u); return earth(r, a, lerp(typeof y0 === 'function' ? y0(a) : y0, typeof y1 === 'function' ? y1(a) : y1, v)); }, c);
const HEAD_R = [0.12, 0.135, 0.12], headR = k => HEAD_R.map(q => q * k);
/* 頭帶：帶頭扣在面具邊的一點 p（[方位, 高度, 離頭中心多遠的橢球面]），貼着頭繞到正後方，高度由 y0 到 y1，闊 w；s＝哪一邊 */
function strapOf(b, s, p, y0, y1, w, c) {
  const o = earth(p[2], p[0], p[1]), k = 1.075; b.surf(14, 1, (u, v) => { const q = earth(headR(k), lerp(p[0], Math.PI, u), lerp(y0, y1, u)), t = sstep(u, 0, 0.16); return [lerp(o[0], q[0], t), lerp(o[1], q[1], t) + (v - 0.5) * w, s * lerp(o[2], q[2], t)]; }, c, s < 0);
  const a = p[0], n = [Math.cos(a), Math.sin(a)]; b.box(o[0] + n[0] * 0.001, o[1], s * (o[2] + n[1] * 0.001), 0.007, w * 1.6, 0.017, -s * a, lin(0x59616a));
}
const HEAD_GEO = {
  /* 防暴頭盔：盔殼、膠邊、後頸的護墊、面罩頂的黑色膠條和兩邊的轉軸，面罩四周的窄邊（透明的部分是 visor） */
  helm(b) {
    const n = lin(0x222c3c), n2 = lin(0x2e3a4d), k = lin(0x0c0f14), g = lin(0x171c25), R = [0.158, 0.146, 0.147], rim = a => lerp(lerp(0.05, -0.045, sstep(a, 0.75, 1.3)), -0.07, sstep(a, 1.9, 2.5));
    shellOf(b, R, [-0.006, 0.03], rim, (u, v) => tone(n, n2, v * v), k);
    for (const s of [-1, 1]) b.surf(12, 3, (u, v) => { const a = s * lerp(1.62, Math.PI, u), y = lerp(-0.158, rim(Math.abs(a)) + 0.012, v), w = 0.138 + 0.012 * Math.sin(v * Math.PI); return [-0.012 + w * 1.04 * Math.cos(a), y, w * 0.95 * Math.sin(a)]; }, (u, v) => tone(k, g, 0.5 + 0.5 * Math.sin(v * 9)), s < 0);          // 護頸
    band(b, [0.176, 0.22, 0.165], -1.3, 1.3, 0.05, 0.072, k, 16); for (const s of [-1, 1]) { b.rod([0.03, 0.048, s * 0.146], [0.03, 0.048, s * 0.17], 0.021, 12, k, 0.018, lin(0x39424e)); b.box(0.045, -0.02, s * 0.128, 0.018, 0.13, 0.006, 0, k); }          // 膠條、轉軸、頷帶
    b.surf(18, 1, (u, v) => HEAD_GEO.vis(u, v * 0.05, 1.004), lin(0x3b4650)); for (const s of [0, 1]) b.surf(1, 6, (u, v) => HEAD_GEO.vis(s ? 1 - u * 0.022 : u * 0.022, v, 1.004), lin(0x3b4650));
  },
  /* 透明面罩：由額頭彎到嘴邊，離面有幾厘米。面具的呼氣閥在它後面，濾罐在它底邊下面 */
  vis: (u, v, k) => { const a = (u * 2 - 1) * 1.24, y = lerp(-0.084, 0.062, v), r = lerp(0.171, 0.179, Math.pow(v, 0.6)) * k; return [0.002 + r * Math.cos(a), y, r * 0.94 * Math.sin(a)]; },
  visor(b) { b.surf(18, 6, (u, v) => HEAD_GEO.vis(u, v, 1), lin(0xbfd6e4)); },
  /* 速龍的戰術頭盔：耳朵位置剪高，兩邊有導軌，額前有夜視鏡座，後面有收緊的旋鈕 */
  tac(b) {
    const n = lin(0x30363d), n2 = lin(0x3d444c), k = lin(0x121519), p = lin(0x272c32), R = [0.152, 0.138, 0.139], rim = a => lerp(lerp(0.052, 0.026, sstep(a, 0.7, 1.2)), -0.062, sstep(a, 1.75, 2.35));
    shellOf(b, R, [-0.008, 0.034], rim, (u, v) => tone(n, n2, v * v), k);
    for (const s of [-1, 1]) { b.beam([0.072, 0.052, s * 0.127], [-0.012, 0.05, s * 0.147], 0.012, 0.02, k); b.beam([-0.012, 0.05, s * 0.147], [-0.092, 0.04, s * 0.122], 0.012, 0.02, k); b.surf(5, 2, (u, v) => { const q = earth([0.156, 0.172, 0.1455], s * lerp(1.2, 1.95, u), lerp(0.092, 0.126, v)); return [q[0] - 0.008, q[1], q[2]]; }, p, s < 0); b.beam([0.02, 0.03, s * 0.137], [0.05, -0.1, s * 0.093], 0.006, 0.016, k); }          // 導軌、魔術貼、頷帶
    b.rod([-0.01, 0.062, 0.163], [0.075, 0.066, 0.146], 0.0125, 10, k, 0.0125, lin(0xcfdce2));          // 右邊導軌上的電筒
    b.box(0.142, 0.096, 0, 0.016, 0.042, 0.044, 0, k); b.box(0.151, 0.098, 0, 0.008, 0.02, 0.02, 0, lin(0x59616a)); b.rod([-0.134, -0.036, 0], [-0.156, -0.041, 0], 0.017, 10, k);
  },
  /* 地盤用的黃色安全帽：帽殼有三條筋，一圈帽簷，前面伸出帽舌 */
  hat(b) {
    const y = lin(0xf2c230), y2 = lin(0xf9d355), d = lin(0xd9a91f), R = [0.152, 0.128, 0.14], c = [-0.004, 0.056], rim = () => 0.05;
    shellOf(b, R, c, rim, (u, v) => tone(y, y2, v), d);
    for (const z0 of [-0.046, 0, 0.046]) b.surf(4, 16, (u, v) => { const z = z0 + (u - 0.5) * 0.024, k = Math.sqrt(1 - Math.pow(z / R[2], 2)), t = lerp(0.5, 2.64, v), h = 1 + (0.062 * Math.sin(u * Math.PI) - 0.004) * sstep(Math.sin(v * Math.PI), 0, 0.35); return [c[0] + R[0] * k * h * Math.cos(t), c[1] + R[1] * k * h * Math.sin(t), z]; }, u => tone(y, y2, 0.5 + 0.5 * Math.sin(u * Math.PI)));
    b.surf(30, 2, (u, v) => { const a = (u * 2 - 1) * Math.PI, w = 0.02 + 0.045 * Math.pow(Math.max(0, Math.cos(a)), 2.2), k = v * w; return [c[0] + (R[0] + k) * Math.cos(a), 0.05 - 0.012 * v * v, (R[2] + k * 0.9) * Math.sin(a)]; }, (u, v) => tone(y, d, v), true);
    for (const s of [-1, 1]) b.surf(1, 14, (u, v) => earth(headR(1.06), s * (1.24 + (u - 0.5) * 0.11), lerp(0.052, -0.1425, Math.sin(v * Math.PI / 2))), lin(0x1c1e22), s < 0);          // 頷帶
  },
  /* 警用全面罩：黑色膠面、左右各一個圓形觀察鏡（凸出來的膠座、金屬鏡框、微微拱起的鏡片）、中間的鼻樑、口鼻位置的呼氣閥、左邊下巴旁一個濾罐、腦後的頭帶 */
  pmask(b) {
    const k = lin(0x24282d), k2 = lin(0x343a41), dk = lin(0x121418), rim = lin(0x59626b), gl = lin(0x2c4550), g2 = lin(0x58798a), hi = lin(0xdcebf1), face = (a, y, o) => { const q = earth([0.131 + o, 0.15, 0.127 + o], a, y), m = 0.03 * Math.exp(-Math.pow((y + 0.062) / 0.034, 2) - Math.pow(a / 0.46, 2)) + 0.014 * Math.exp(-Math.pow((y - 0.004) / 0.04, 2) - Math.pow(a / 0.15, 2)); return [q[0] + 0.003 + m, q[1], q[2]]; };
    b.surf(28, 12, (u, v) => face((u * 2 - 1) * lerp(0.95, 1.28, sstep(v, 0, 0.45)), lerp(-0.134, 0.068, v), 0), (u, v) => tone(k, k2, 0.5 + 0.5 * Math.cos((u - 0.5) * 9) * (v < 0.5 ? 1 : 0.3)));
    for (const s of [-1, 1]) {
      const c = Math.cos(0.4), n = s * Math.sin(0.4), at = (t, y, w) => [0.1035 + c * t - n * w, 0.012 + y, s * 0.0545 + n * t + c * w];          // t：向外凸出多少；y、w：鏡面上的高低和左右
      b.rod(at(0, 0, 0), at(0.024, 0, 0), 0.05, 26, k, 0.0465, dk); b.rod(at(0.022, 0, 0), at(0.031, 0, 0), 0.043, 26, rim, 0.0405, dk);
      b.surf(26, 5, (u, v) => { const a = u * TAU, r = (1 - v) * 0.0365; return at(0.0315 + 0.0075 * (1 - Math.pow(1 - v, 2)), Math.sin(a) * r, Math.cos(a) * r); }, (u, v) => { const a = u * TAU, r = 1 - v, x = Math.cos(a) * r, y = Math.sin(a) * r, h = Math.exp(-Math.pow((y - x * 0.55 - 0.42) / 0.16, 2)) * (r < 0.94 ? 0.85 : 0); return tone(tone(gl, g2, 0.5 + 0.5 * y), hi, h); });
    }
    b.rod([0.14, -0.062, 0], [0.159, -0.066, 0], 0.028, 16, dk, 0.024, lin(0x4a5159)); b.rod([0.157, -0.0655, 0], [0.163, -0.067, 0], 0.013, 10, k2);
    b.rod([0.076, -0.088, -0.056], [0.1, -0.114, -0.087], 0.026, 14, dk, 0.028); b.rod([0.097, -0.112, -0.083], [0.121, -0.143, -0.118], 0.037, 18, lin(0x3a4048), 0.037, lin(0x59616a)); b.rod([0.098, -0.079, 0.07], [0.106, -0.083, 0.083], 0.019, 12, dk, 0.016, k2);
    for (const s of [-1, 1]) for (const [y, y1] of [[0.044, 0.078], [-0.03, -0.045]]) strapOf(b, s, [1.27, y, [0.134, 0.15, 0.129]], y, y1, 0.016, dk);
  },
  /* 抗爭者的半面罩：灰黑色罩杯、呼氣閥、兩邊各一塊粉紅色圓形濾棉 */
  hmask(b) {
    const k = lin(0x3a3e44), k2 = lin(0x565c64), dk = lin(0x1c1e22), pk = lin(0xee6aa5), pk2 = lin(0xc94a82);
    b.surf(16, 9, (u, v) => { const a = (u * 2 - 1) * lerp(0.62, 0.86, v), y = lerp(-0.128, -0.004, v), q = earth([0.129, 0.148, 0.125], a, y), m = 0.036 * Math.exp(-Math.pow((y + 0.058) / 0.042, 2) - Math.pow(a / 0.42, 2)); return [q[0] + 0.004 + m, q[1], q[2]]; }, u => tone(k, k2, 0.5 + 0.5 * Math.cos((u - 0.5) * 10)));
    b.rod([0.152, -0.068, 0], [0.172, -0.073, 0], 0.02, 12, dk, 0.017, k2);
    for (const s of [-1, 1]) { b.rod([0.112, -0.056, s * 0.07], [0.124, -0.06, s * 0.1], 0.02, 12, dk); b.rod([0.119, -0.06, s * 0.098], [0.13, -0.064, s * 0.121], 0.045, 20, pk2, 0.045, pk); b.rod([0.13, -0.064, s * 0.121], [0.132, -0.0645, s * 0.125], 0.014, 12, pk2, 0.012, pk2); for (const [a, y, y0, y1] of [[0.835, -0.016, 0.004, 0.062], [0.7, -0.087, -0.082, -0.07]]) strapOf(b, s, [a, y, [0.133, 0.148, 0.127]], y0, y1, 0.013, dk); }
  },
  /* 普通的黑口罩：三條摺痕、鼻樑上的鐵線、兩邊掛到耳後的橡筋帶。沒有濾罐 */
  bmask(b) {
    const k = lin(0x17191c), k2 = lin(0x3a3e45), dk = lin(0x0e0f11), at = (u, v, o) => { const e = u * 2 - 1, a = e * lerp(0.84, 1.02, v), y = lerp(-0.137, 0.0 - 0.016 * e * e, v), q = earth([0.1262, 0.151, 0.1262], a, y), m = 0.025 * Math.exp(-Math.pow((y + 0.02) / 0.046, 2) - Math.pow(a / 0.36, 2)) + 0.01 * Math.exp(-Math.pow((y + 0.085) / 0.04, 2) - Math.pow(a / 0.5, 2)); return [q[0] + 0.003 + m + (o || 0), q[1], q[2]]; };
    b.surf(18, 16, (u, v) => at(u, v, 0.0022 * ((v * 4) % 1)), (u, v) => tone(k, k2, v > 0.99 ? 0.2 : 0.15 + 0.75 * ((v * 4) % 1)));
    b.surf(10, 1, (u, v) => at(0.31 + u * 0.38, 0.945 + v * 0.035, 0.0035), k2);
    for (const s of [-1, 1]) { const loop = new THREE.CatmullRomCurve3([at(1, 0.9), at(1, 0.96), ...[[1.3, 0.012], [1.56, 0.03], [1.76, 0.008], [1.74, -0.034], [1.5, -0.068], [1.16, -0.1]].map(q => earth(headR(1.06), q[0], q[1])), at(1, 0.14), at(1, 0.08)].map(q => new THREE.Vector3(q[0], q[1], q[2] * s))).getPoints(22); for (let i = 1; i < loop.length; i++) b.rod(loop[i - 1].toArray(), loop[i].toArray(), 0.0026, 5, dk); }
  },
  /* 護目鏡：弧形的鏡框（有厚度）、一整塊鏡片、腦後的橡筋帶 */
  gog(b) {
    const fr = lin(0x23262b), gl = lin(0x8fc4e0), hi = lin(0xe8f6ff), wide = a => 1 - 0.3 * Math.exp(-Math.pow(a / 0.13, 2)), at = (a, t, r) => { const y = 0.026 + t * 0.037 * (t < 0 ? wide(a) : 1); return [0.004 + r * Math.cos(a), y, r * 0.98 * Math.sin(a)]; };
    b.surf(18, 1, (u, v) => at((u * 2 - 1) * 0.98, v * 2 - 1, 0.142), fr); for (const t of [-1, 1]) b.surf(18, 1, (u, v) => at((u * 2 - 1) * 0.98, t, lerp(0.112, 0.142, v)), fr, t < 0); for (const s of [-1, 1]) b.surf(1, 1, (u, v) => at(s * 0.98, v * 2 - 1, lerp(0.112, 0.142, u)), fr, s < 0);
    b.surf(18, 2, (u, v) => at((u * 2 - 1) * 0.86, (v * 2 - 1) * 0.74, 0.1445), (u, v) => tone(gl, hi, Math.exp(-Math.pow((u + v * 0.12 - 0.3) / 0.05, 2)) * 0.8 + 0.25 * v));
    for (const s of [-1, 1]) b.surf(12, 1, (u, v) => earth(headR(1.05), s * lerp(0.95, Math.PI, u), 0.026 + (v - 0.5) * 0.026), lin(0x34383e), s < 0);
  },
  /* 頭套：包到頸，只露出眼睛一條 */
  hood(b) {
    const c = lin(0x15181c), r = headR(1.045); b.surf(20, 5, (u, v) => earth(r, (u * 2 - 1) * Math.PI, lerp(-0.1405, 0.004, v)), c); b.surf(20, 5, (u, v) => earth(r, (u * 2 - 1) * Math.PI, lerp(0.056, 0.141, v)), c); b.surf(16, 1, (u, v) => earth(r, lerp(0.86, TAU - 0.86, u), lerp(0.004, 0.056, v)), c);
  },
  /* 黑色短髮：額前、鬢邊、後頸的髮線。tail 是紮起馬尾的一款 */
  hair(b) {
    const k = lin(0x15110e), k2 = lin(0x37302a), rim = a => a < 1.0 ? lerp(0.082, 0.05, sstep(a, 0.5, 1.0)) : a < 1.36 ? lerp(0.05, -0.03, sstep(a, 1.0, 1.16)) : a < 1.8 ? lerp(-0.03, 0.03, sstep(a, 1.36, 1.44)) : lerp(0.03, -0.096, sstep(a, 1.8, 2.15));
    shellOf(b, [0.1285, 0.146, 0.1285], [-0.006, 0.0], rim, (u, v) => tone(k, k2, (0.5 + 0.5 * Math.sin(u * 95)) * 0.5 + 0.3 * v), k);
  },
  tail(b) { const k = lin(0x15110e), k2 = lin(0x37302a), P = [[-0.122, -0.026, 0], [-0.158, -0.046, 0], [-0.17, -0.1, 0], [-0.156, -0.165, 0]], w = [0.017, 0.029, 0.026, 0.008]; HEAD_GEO.hair(b); for (let i = 0; i < 3; i++) b.rod(P[i], P[i + 1], w[i], 10, i ? k2 : k, w[i + 1], k); b.rod([-0.128, -0.029, 0], [-0.14, -0.036, 0], 0.024, 10, lin(0x8e2430)); }
};
const HEAD_KIT = ['helm', 'tac', 'hat', 'pmask', 'hmask', 'bmask', 'gog', 'hood', 'hair', 'tail', 'visor'], HGEO = {}, headGeo = k => { if (!HGEO[k]) { const b = new Batch(); HEAD_GEO[k](b); HGEO[k] = b.geo(); } return HGEO[k]; };
/* 各個池的容量：預留給最多人的場面（沙盒每方 96 人，全部在鏡頭附近、全部畫精細模型）；平時用不到兩成，所以每幀只上傳用到的一段（見 poolSend） */
function initPools() {
  const mat = new THREE.MeshLambertMaterial({ flatShading: true });
  const clear = o => new THREE.MeshLambertMaterial({ flatShading: true, transparent: true, opacity: o, depthWrite: false });
  const mk = (geo, n, mt, ro) => { const m = new THREE.InstancedMesh(geo, mt || mat, n); if (ro) m.renderOrder = ro; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.count = 0; m.userData.cap = n; G3.scene.add(m); return m; };
  POOL.box = mk(new THREE.BoxGeometry(1, 1, 1), 14000);
  POOL.ball = mk(new THREE.IcosahedronGeometry(0.5, 1), 1200);
  POOL.cone = mk(new THREE.ConeGeometry(0.5, 1, 8, 1, true), 600, new THREE.MeshLambertMaterial({ flatShading: true, side: THREE.DoubleSide }));          // 傘面
  POOL.melon = mk(melonGeo(), 144, new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true }));
  POOL.glass = mk(new THREE.BoxGeometry(1, 1, 1), 780, clear(0.36), 6); POOL.pane = mk(new THREE.BoxGeometry(1, 1, 1), 12, clear(0.2), 30);
  const sm = softMat(); POOL.soft = mk(softGeo(0.27, 0.17, 0.27), 7200, sm); POOL.limb = mk(softGeo(0.4, 0.13, 0.4), 3000, sm); POOL.rod = mk(softGeo(0.03, 0.42, 0.42), 1300, sm); POOL.orb = mk(new THREE.SphereGeometry(0.5, 16, 11), 1300, sm); lod(true);
  const hm = softMat({ vertexColors: true, side: THREE.DoubleSide }); for (const k of HEAD_KIT) POOL[k] = mk(headGeo(k), 200, k === 'visor' ? new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }) : hm, k === 'visor' ? 5 : 0);
  POOL.smoke = mk(softGeo(0.42, 0.4, 0.4), 40, clear(0.62), 6); POOL.glassR = mk(lensGeo(), 320, clear(0.36), 6); POOL.paneR = mk(lensGeo(), 2, clear(0.2), 30);
}
/* 第一人稱手上的東西另有一組池（FPP）：形狀、材質和原來的那個池一樣，只放在第 FP_LAYER 層。renderWorld 畫完景物之後清掉深度，再單獨畫這一層，
   所以自己手上的武器、盾、傘永遠在景物前面，不會給面前的牆、路障、車遮去一截。FPP.on 期間 _put 改放進這一組；每種池第一次在第一人稱用到才建 */
const FP_LAYER = 4, FPP = { on: false, n: 0, list: [] };
function fpPool(w) {
  const n = Math.min(w.userData.cap, 160), f = new THREE.InstancedMesh(w.geometry, w.material, n); f.renderOrder = w.renderOrder; f.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  f.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); f.instanceColor.setUsage(THREE.DynamicDrawUsage);
  f.frustumCulled = false; f.castShadow = f.receiveShadow = false; f.count = 0; f.userData.cap = n; f.layers.set(FP_LAYER); G3.scene.add(f); FPP.list.push(f); return w.userData.fp = f;
}
function poolsBegin() { for (const k in POOL) POOL[k].count = 0; for (const f of FPP.list) f.count = 0; FPP.on = false; }
/* 把這一幀放進池裡的那一段（頭 count 個）送上顯示卡；空的池不用送 */
function poolSend(m) {
  const n = m.count, a = m.instanceMatrix, c = m.instanceColor; if (!n) return;
  a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true;
}
function poolsEnd() {
  for (const k in POOL) poolSend(POOL[k]);
  FPP.n = 0; for (const f of FPP.list) { f.visible = f.count > 0; FPP.n += f.count; poolSend(f); }
}
function setRoot(x, y, z, a, pitch, roll) { _pe.set(roll || 0, -a, pitch || 0, 'YXZ'); _pq.setFromEuler(_pe); _ROOT.compose(_pv.set(x, y, z), _pq, _ps.set(1, 1, 1)); }
function setRootM(m) { _ROOT.copy(m); }
let _tint = 1;                          // 實例顏色的亮度係數：人站在有燈的室內時 > 1（見 litAt）
function _put(mesh, hex) { if (FPP.on) mesh = mesh.userData.fp || fpPool(mesh); const i = mesh.count; if (i >= mesh.userData.cap) return;          // 池滿了就不畫。第一人稱放的是另一組池，所以要先換池才看滿不滿
  _pm.premultiply(_ROOT).toArray(mesh.instanceMatrix.array, i * 16); let c = _colC.get(hex); if (!c) { _pc.setHex(hex); c = [_pc.r, _pc.g, _pc.b]; _colC.set(hex, c); }
  const a = mesh.instanceColor.array, k = _tint; a[i * 3] = c[0] * k; a[i * 3 + 1] = c[1] * k; a[i * 3 + 2] = c[2] * k; mesh.count = i + 1; }
/* 一塊：local = T(p)·R(rx,ry,rz)·T(o)·S(s) */
function P(mesh, px, py, pz, rx, ry, rz, ox, oy, oz, sx, sy, sz, hex) {
  _pe.set(rx, ry, rz, 'YXZ'); _pq.setFromEuler(_pe); _pv.set(ox, oy, oz).applyQuaternion(_pq); _pv.x += px; _pv.y += py; _pv.z += pz;
  _pm.compose(_pv, _pq, _ps.set(sx, sy, sz)); _put(mesh, hex);
}
const PB = (px, py, pz, sx, sy, sz, hex) => P(POOL.box, px, py, pz, 0, 0, 0, 0, 0, 0, sx, sy, sz, hex);
/* ---- 參考系（武器、盾）：位置＋四元數；FB 在參考系內畫一塊 ---- */
const _F = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, _G = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
const _aq = new THREE.Quaternion(), _ae = new THREE.Euler(), _zA = new THREE.Vector3(0, 0, 1), _yA = new THREE.Vector3(0, 1, 0), _d1 = new THREE.Vector3(), _q2 = new THREE.Quaternion();
let _aox = 0, _aoy = 0, _aoz = 0, _aPitch = 0;          // 瞄準的原點；_aPitch＝這個人瞄準的仰俯（裝填時用來把槍收平）
function setAim(x, y, z, pitch) { _aox = x; _aoy = y; _aoz = z; _aPitch = pitch; _aq.setFromAxisAngle(_zA, pitch); }
function setFrame(F, s) { F.p.set(s[0], s[1], s[2]).applyQuaternion(_aq); F.p.x += _aox; F.p.y += _aoy; F.p.z += _aoz; _ae.set(s[5], s[3], s[4], 'YZX'); F.q.setFromEuler(_ae).premultiply(_aq); return F; }
function fpt(F, x, y, z, o) { _d1.set(x, y, z).applyQuaternion(F.q); o[0] = _d1.x + F.p.x; o[1] = _d1.y + F.p.y; o[2] = _d1.z + F.p.z; return o; }
function FB(F, ox, oy, oz, sx, sy, sz, hex, mesh) { _pv.set(ox, oy, oz).applyQuaternion(F.q).add(F.p); _pm.compose(_pv, F.q, _ps.set(sx, sy, sz)); _put(mesh || POOL.box, hex); }
function FBR(F, ox, oy, oz, sx, sy, sz, hex, rx, ry, rz, mesh) { const m = mesh || POOL.box; _pv.set(ox, oy, oz).applyQuaternion(F.q).add(F.p); _pe.set(rx, ry, rz, 'YXZ'); _q2.setFromEuler(_pe).premultiply(F.q); _pm.compose(_pv, _q2, _ps.set(sx, sy, sz)); _put(m, hex); }
/* 兩點之間的一節（手臂、腿、弓弦） */
function SEG(a, b, w, d, hex, mesh) { const m = mesh || LOD.limb; _d1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = _d1.length() || 1e-4; _d1.multiplyScalar(1 / l); _pq.setFromUnitVectors(_yA, _d1);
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
/* _aimA＝正在畫的這個人（第三人稱）舉槍舉了幾成。aimLvl＝裝填時收平仰俯的程度（st.lvl）：放低拿着時槍只跟三成半的仰俯（見 setAim 的呼叫），不用收；舉得越高收得越多，舉到一半時收完的仰俯也在兩頭之間 */
let _aimA = 0;
const aimLvl = k => k * _aimA / (0.35 + 0.65 * _aimA);
/* 裝填時槍的仰俯（第三人稱）。仰俯很大的時候，手一離開槍就掃過胸口和頭；蹲下再俯低，筒尾和槍托還會碰到地面和腿。
   所以裝填期間槍跟着的仰俯不超過 RLIM（蹲下時收到平）。超出的部分在頭、尾各用 _lead 成的時間收平、舉回，那段時間雙手仍然握着槍，裝填的動作壓縮在中間做。
   仰俯本來就在範圍之內（站着、不超過 RLIM）的話 _lead 是 0，動作和時間都不變。
   relAt(e, T)：裝填做了 e 秒、全程 T 秒 → 動作該做到第幾秒，同時記下收了幾成（_lvW）。弓和彈弓搭箭、取波子沒有頭尾，直接用低手的幅度做 _lvW */
const RLIM = 0.6;
let _lead = 0, _lvW = 0;
/* 仰的一邊的上限。催淚彈槍例外：蹲着平舉時握把的手貼着胸口，槍手又多數是仰着打拋物線的，所以它蹲下只收俯、不收仰 */
const rlimUp = (wn, ck) => RLIM * (wn === 'teargas' ? 1 : 1 - ck);
function relAt(e, T) { if (!(_lead > 0)) return e; const k = e / T; _lvW = Math.min(ease(clamp(k / _lead, 0, 1)), ease(clamp((1 - k) / _lead, 0, 1))); return clamp((e - _lead * T) / (1 - 2 * _lead), 0, T); }
/* 第三人稱由拿着的姿勢換到裝填的姿勢。槍放低拿着時直接換過去。舉槍瞄準時槍托抵在肩窩，要分開做：先向前推開，跟着轉過去，最後才放低（放回去時倒過來），槍托才不會掃過胸口；
   同時不再跟着瞄準的仰俯（st.lvl，一開始就收平）。k＝換了幾成；fx＝舉槍時要比放低時再向前伸多少 */
function mixOut(a, b, k, o, st, fx) { const A = _aimA, kx = lerp(k, Math.min(1, k * 3), A), ky = lerp(k, clamp((k - 0.3) / 0.7, 0, 1), A), ka = lerp(k, clamp((k - 0.1) / 0.7, 0, 1), A); o[0] = a[0] + (b[0] + (fx || 0) * A - a[0]) * kx; for (let i = 1; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * ky; for (let i = 3; i < 6; i++) o[i] = a[i] + (b[i] - a[i]) * ka; st.lvl = aimLvl(Math.min(1, k * 6)) * 0.85; return o; }
/* 關鍵格：[時間, 姿勢, 時間, 姿勢, …] */
function keys(t, K, o) { if (t <= K[0]) return mix6(K[1], K[1], 0, o); for (let i = 2; i < K.length; i += 2) if (t <= K[i]) return mix6(K[i - 1], K[i + 1], ease((t - K[i - 2]) / (K[i] - K[i - 2])), o); return mix6(K[K.length - 1], K[K.length - 1], 0, o); }

/* ---------- 姿勢表：[前, 上, 右, 偏航(+左), 俯仰(+上), 滾轉]；T＝第三人稱（以胸口為原點），F＝第一人稱（以眼睛為原點） ---------- */
const POSE = {
  gun:  { T: { carry: [0.2, -0.2, 0.12, 0.55, -0.55, 0.2], aim: [0.2, 0.06, 0.07, 0, 0, 0], reload: [0.33, -0.14, 0.1, 0.5, 0, 0.6], pour: [0.3, -0.12, 0.14, 0.2, -0.1, -0.25], breech: [0.32, -0.23, 0.08, 0.55, -0.45, 0.5], low: [0.22, -0.3, 0.36, -0.1, -1, 0.2] },
          F: { hip: [0.36, -0.2, 0.17, 0.04, 0, 0], ads: [0.36, -0.086, 0, 0, 0, 0], run: [0.34, -0.3, 0.12, 0.7, -0.3, 0.25], reload: [0.36, -0.25, 0.12, 0.35, 0.42, 0.5], pour: [0.44, -0.37, 0.0, 0.1, 0.12, -0.2] } },
  bow:  { T: { carry: [0.4, -0.26, -0.2, 0.1, -0.45, 0.4], aim: [0.7, 0.11, 0.12, 0.13, 0, 0.12] },
          F: { hip: [0.6, -0.35, -0.1, 0.2, 0.12, 0.98], ads: [0.8, -0.155, -0.06, 0.1, 0.08, 0.72], run: [0.5, -0.44, -0.14, 0.1, -0.4, 1.1] } },
  sling:{ T: { carry: [0.3, -0.22, -0.06, 0.1, -0.35, 0.25], aim: [0.55, 0.13, -0.02, 0, 0, 0.3] },
          F: { hip: [0.5, -0.275, -0.06, 0.05, 0.1, 0.42], ads: [0.57, -0.135, -0.012, 0, 0, 0.16], run: [0.44, -0.38, -0.1, 0.1, -0.35, 0.5] } },
  hand: { T: { carry: [0.16, -0.3, 0.27, 0, 0.3, 0], wind: [-0.2, 0.3, 0.3, 0, 1.2, 0], rel: [0.5, 0.2, 0.14, 0, -0.4, 0] },
          F: { hip: [0.42, -0.2, 0.24, 0, 0.5, 0], wind: [0.24, 0.0, 0.36, 0, 1.3, 0], rel: [0.66, -0.02, 0.05, 0.3, -0.5, 0], run: [0.36, -0.32, 0.26, 0, 0.2, 0] } },
  toss: { T: { carry: [0.36, -0.24, 0, 0, 0.1, 0], wind: [-0.02, 0.5, 0, 0, 0.9, 0], rel: [0.56, 0.2, 0, 0, -0.4, 0] },
          F: { hip: [0.6, -0.36, 0, 0, 0.1, 0], wind: [0.42, 0.24, 0, 0, 0.7, 0], rel: [0.78, -0.06, 0, 0, -0.4, 0], run: [0.52, -0.46, 0, 0, 0, 0] } },
  melee:{ T: { carry: [0.2, -0.24, 0.27, 0.1, 0.95, 0], wind: [0.02, 0.3, 0.3, -0.3, 2.3, 0], hit: [0.48, -0.06, 0.0, 0.9, -0.25, 0], wind2: [0.1, 0.1, 0.4, -1.3, 0.5, 0], hit2: [0.44, 0.05, -0.12, 1.1, 0.1, 0] },
          F: { hip: [0.4, -0.25, 0.25, 0.12, 1.05, 0], wind: [0.3, -0.04, 0.33, -0.35, 1.95, 0], hit: [0.56, -0.17, 0.0, 0.85, 0.02, 0], wind2: [0.34, -0.12, 0.42, -1.2, 0.5, 0], hit2: [0.54, -0.13, -0.16, 1.15, 0.12, 0], run: [0.34, -0.34, 0.27, 0.1, 0.6, 0] } },
  spray:{ T: { carry: [0.2, -0.28, 0.25, 0.1, 0.05, 0], aim: [0.5, 0.02, 0.1, 0, 0, 0] },
          F: { hip: [0.5, -0.26, 0.25, 0.14, 0.04, 0.05], aim: [0.62, -0.2, 0.17, 0.09, 0, 0.02], run: [0.42, -0.37, 0.28, 0.4, -0.2, 0.1] } },
  shield:{ T: { carry: [0.3, -0.12, -0.2, 0.25, 0, 0], guard: [0.4, 0.0, -0.04, 0, 0, 0] } },
  brolly:{ T: { carry: [0.34, 0.0, -0.2, 0.2, 0.25, 0], guard: [0.42, 0.08, -0.04, 0, 0.1, 0] } }
};
/* 第一人稱的盾／傘：平時收在左下角；舉起時右上角剛好到準星，不擋住瞄準點 */
const BSIZE = { bigShield: [1.08, 0.58, 0.02], roundShield: [0.64, 0.64, 0.02], woodShield: [0.82, 0.56, 0.02], roadSign: [0.66, 0.66, 0.05], umbrella: [0.8, 0.8, 0] };
const _blk = { hip: [0, 0, 0, 0, 0, 0], guard: [0, 0, 0, 0, 0, 0], run: [0, 0, 0, 0, 0, 0] };
function blockPose(kind) { const b = BSIZE[kind], h = b[0] / 2 + b[2], w = b[1] / 2, um = kind === 'umbrella';
  _blk.guard[0] = um ? 0.38 : 0.5; _blk.guard[1] = -h - 0.01; _blk.guard[2] = -w - 0.012; _blk.guard[3] = um ? 0 : 0.08; _blk.guard[4] = um ? 0 : 0.05;
  _blk.hip[0] = um ? 0.34 : 0.5; _blk.hip[1] = -h - 0.2; _blk.hip[2] = -w - 0.22; _blk.hip[3] = um ? 0.15 : 0.3; _blk.hip[4] = 0.1;
  _blk.run[0] = um ? 0.3 : 0.44; _blk.run[1] = -h - 0.3; _blk.run[2] = -w - 0.26; _blk.run[3] = 0.4; _blk.run[4] = 0.1; return _blk; }
const WCLASS = { rubber: 'gun', teargas: 'gun', pepperball: 'gun', firework: 'gun', pepper: 'spray', bow: 'bow', slingshot: 'sling', molotov: 'hand', brick: 'hand', cutter: 'hand', baton: 'melee', stick: 'melee', wrench: 'melee', hammer: 'melee', cane: 'melee', machete: 'melee', melonknife: 'melee', melon: 'toss' };
const lobbed = cls => cls === 'hand' || cls === 'toss';          // 按住蓄力、放手擲出的
const HAT_COLS = [0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230];   // 抗爭者一律黃色頭盔
/* 制服。cloth 上衣、leg 褲、fore 前臂（短袖：膚色；0＝長袖加手套）、hat 頭盔、trim 胸袋和鈕門；ep 肩章的顏色、pip 肩章上有幾粒花 */
const GARB = {
  prot:      { cloth: 0x17181c, leg: 0x101114, fore: 0 },
  pol:       { cloth: 0x4a5a3c, leg: 0x3e4c33, fore: 0, hat: 0x1b2330 },                                                 // 橄欖綠色的防暴制服
  officer:   { cloth: 0xa3bfde, leg: 0x1c2742, fore: 0xd6a47c, hat: 0x1b2330, trim: 0x8aa9cc, ep: 0x1c2742, pip: 0 },    // 藍色短袖制服、深藍色長褲
  inspector: { cloth: 0xeef1f4, leg: 0x1c2742, fore: 0xd6a47c, hat: 0x1b2330, trim: 0xcdd4dc, ep: 0x1c2742, pip: 2 },    // 督察級穿白色恤衫
  raptor:    { cloth: 0x2b3139, leg: 0x20252c, fore: 0, hat: 0x14171b, trim: 0x232930, knee: 1 } };                                      // 深灰色戰術服、護膝
const SKINS = [0xd6a47c, 0xe0b48e, 0xcb9468, 0xdcac84];          // 抗爭者的膚色
const garbOf = u => GARB[u.role] || GARB[u.side === 'pol' ? 'pol' : 'prot'];          // 白衣人的樣子在 u.look（見 gangLook）
/* 北角的白衣人，全部是虛構的：每個人的褲、身形（w）、髮型（hair：0 光頭、1 短髮、2 蓬鬆、3 平頭）、髮色、膚色都不同，有些戴口罩。
   西瓜佬另有一身：背心、短褲、拖鞋、草帽，背着裝滿西瓜的紅白藍膠袋 */
const GANG_LOOK = [[0x3a4f6e, 1.0, 1, 0x17161a], [0x2a2c33, 1.16, 0, 0], [0x445d80, 0.94, 2, 0x1d1b1a], [0x30353c, 1.08, 1, 0x7d7f80], [0x3a4f6e, 1.2, 1, 0x2b2420], [0x26282e, 0.98, 3, 0x17161a], [0x4b6488, 1.05, 0, 0], [0x33383f, 1.12, 3, 0x8f8f8d], [0x3a4f6e, 0.92, 2, 0x3a2a1c]], GANG_SKIN = [0xd6a47c, 0xc8956c, 0xdcae88];
function gangLook(u) { const i = u.id, q = GANG_LOOK[i % GANG_LOOK.length], skin = GANG_SKIN[(i * 2 + (i / 3 | 0)) % 3]; return u.role === 'melonman' ? { leg: 0x59606a, w: 1.12, hair: 1, hairC: 0x2b2420, skin, bare: 1, mask: 0 } : { leg: q[0], w: q[1], hair: q[2], hairC: q[3], skin, bare: 0, mask: i % 3 === 1 ? 1 : 0 }; }
const BROLLY = [0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230, 0xf2c230];    // 雨傘一律黃色
const _gR = [0, 0, 0], _gL = [0, 0, 0], _eR = [0, 0, 0], _eL = [0, 0, 0], _sR = [0, 0, 0], _sL = [0, 0, 0], _t3 = [0, 0, 0], _t4 = [0, 0, 0];

/* ---------- 弓 ----------
   limb：半邊弓臂由弓把到末端的點 [前後, 高, 粗]。拉了 d（0…1）之後，末端向後移、兩端互相靠近；箭扣在弦上、比握手高一點（y），前後在 bowNock(d)。
   放箭之後的一輪動作由 nk（0 剛放手、1 搭好下一支）推進：放手的手順勢向後帶 → 到箭筒取箭 → 帶着箭回來搭上弦。
   拉弓的快慢不均勻：開頭快，越拉越重；拉滿太久，手會微微發抖。 */
const BOW = { limb: [[0.02, 0.0, 0.04], [0.036, 0.12, 0.036], [0.03, 0.26, 0.031], [-0.004, 0.41, 0.026], [-0.06, 0.53, 0.021], [-0.112, 0.6, 0.017]], flex: 0.14, pull: 0.4, y: 0.052, let: 0.16, fetch: 0.46, nock: 0.9 };
const bowX = (q, d) => q[0] - d * BOW.flex * Math.pow(q[1] / 0.6, 2.2), bowY = (q, d) => q[1] * (1 - d * 0.1 * q[1] / 0.6), bowNock = d => -0.112 - d * (BOW.flex + BOW.pull), bowEase = d => 1 - Math.pow(1 - d, 1.6);
/* 一支箭：由箭扣 a 指向 b（只取方向） */
const _ar = [0, 0, 0], _as = [0, 0, 0];
function drawArrow(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hyp3(dx, dy, dz) || 1, at = (k, o) => { o[0] = a[0] + dx / l * k; o[1] = a[1] + dy / l * k; o[2] = a[2] + dz / l * k; return o; };
  SEG(at(0, _ar), at(0.72, _as), 0.011, 0.011, 0xd9c9a0); SEG(at(0.72, _ar), at(0.78, _as), 0.022, 0.022, 0x8a8f92); SEG(at(0.03, _ar), at(0.115, _as), 0.034, 0.003, 0xf4f2ea); SEG(at(0.03, _ar), at(0.115, _as), 0.003, 0.034, 0xc8102e);
}
/* 右手在這一輪動作裡的位置（寫入 _gR），需要的話畫出手上那支箭。r＝放手時拉了多少；呼叫之前 _gR 是搭在弦上的位置 */
const _bA = [0, 0, 0], _bB = [0, 0, 0];
function bowHand(fp, nk, r) {
  const q = fpt(_F, bowNock(r), BOW.y, 0, _bA), rx = q[0] - (fp ? 0.04 : 0.1), ry = q[1] - (fp ? 0.02 : 0), rz = q[2] + (fp ? 0.06 : 0.08), cx = fp ? _sR[0] - 0.02 : _sR[0] - 0.12, cy = fp ? _sR[1] - 0.2 : _sR[1] + 0.2, cz = fp ? _sR[2] + 0.12 : _sR[2] + 0.02;          // r：放手後順勢帶到的位置；c：箭筒口
  if (nk < BOW.let) { const k = 1 - Math.pow(1 - nk / BOW.let, 2); _gR[0] = lerp(q[0], rx, k); _gR[1] = lerp(q[1], ry, k); _gR[2] = lerp(q[2], rz, k); return; }
  if (nk < BOW.fetch) { const k = ease((nk - BOW.let) / (BOW.fetch - BOW.let)); _gR[0] = lerp(rx, cx, k); _gR[1] = lerp(ry, cy, k); _gR[2] = lerp(rz, cz, k); return; }
  if (nk >= BOW.nock) return;
  const k = ease((nk - BOW.fetch) / (BOW.nock - BOW.fetch)), hx = _gR[0], hy = _gR[1], hz = _gR[2]; _gR[0] = lerp(cx, hx, k); _gR[1] = lerp(cy, hy, k); _gR[2] = lerp(cz, hz, k) + (fp ? 0 : Math.sin(k * Math.PI) * 0.12);
  fpt(_F, 1, 0, 0, _bB); fpt(_F, 0, 0, 0, _bA); const ux = fp ? 0.5 : 0.25, uy = fp ? 0.85 : 0.95, uz = fp ? -0.25 : 0.1; _bB[0] = _gR[0] + lerp(ux, _bB[0] - _bA[0], k); _bB[1] = _gR[1] + lerp(uy, _bB[1] - _bA[1], k); _bB[2] = _gR[2] + lerp(uz, _bB[2] - _bA[2], k); drawArrow(_gR, _bB);
}

/* 折開式槍管上的一點在武器座標的位置：沿槍管 l、垂直槍管 m，繞機匣前端的鉸位 (0.05, −0.01) 轉（_bkC、_bkS＝轉角的 cos、sin） */
let _bkC = 1, _bkS = 0; const bkx = (l, m) => 0.05 + l * _bkC - m * _bkS, bky = (l, m) => -0.01 + l * _bkS + m * _bkC;
/* ---------- 武器模型（以握把為原點，長軸沿 +X）。回傳後 _gR／_gL 是左右手的握點 ---------- */
function drawWeapon(F, wn, st) {
  if (DLC.wdraw[wn]) return DLC.wdraw[wn](F, st);
  let two = false;
  if (wn === 'rubber') {                    // 泵動式防暴霰彈槍：槍管下面是彈倉管，護木套在彈倉管上前後拉；橙色的護木和槍托＝「低殺傷力」標記
    const pu = st.pump || 0, og = 0xe8731c, og2 = 0xc65f14, bl = 0x15161a, px = 0.375 - pu * 0.085;
    FB(F, 0.465, 0.047, 0, 0.55, 0.03, 0.03, bl, POOL.rod); FB(F, 0.405, 0.012, 0, 0.43, 0.031, 0.031, 0x1c1d21, POOL.rod); FB(F, 0.63, 0.012, 0, 0.024, 0.037, 0.037, 0x0f1012, POOL.rod); FB(F, 0.6, 0.031, 0, 0.016, 0.06, 0.022, bl);      // 槍管、彈倉管、管口的蓋、把兩支管箍在一起的環
    FB(F, px, 0.01, 0, 0.19, 0.056, 0.056, og, POOL.rod); for (let k = -1; k <= 1; k++) FB(F, px + k * 0.045, 0.01, 0, 0.008, 0.059, 0.059, og2, POOL.rod); FB(F, px - 0.14, 0.012, 0.019, 0.1, 0.008, 0.004, bl);      // 護木（三道防滑坑）、連着槍機的拉桿
    FB(F, 0.06, 0.026, 0, 0.26, 0.064, 0.042, 0x202226); FB(F, 0.06, 0.056, 0, 0.26, 0.03, 0.04, 0x202226, POOL.rod); FB(F, 0.105, 0.043, 0.0213, 0.085, 0.022, 0.002, 0x08080a); FB(F, 0.11 - pu * 0.06, 0.043, 0.0218, 0.07, 0.015, 0.002, 0x8c9196);      // 機匣；右邊的拋殼口，拉護木的時候槍機向後退
    FB(F, 0.03, -0.047, 0, 0.09, 0.007, 0.014, bl); FB(F, 0.072, -0.027, 0, 0.007, 0.04, 0.014, bl); FBR(F, 0.03, -0.024, 0, 0.007, 0.03, 0.01, 0x0c0c0d, 0, 0, 0.25);      // 扳機護圈、扳機
    if (st.noStock) FBR(F, -0.04, -0.012, 0, 0.07, 0.05, 0.04, og, 0, 0, 0.42); else { FBR(F, -0.086, -0.0225, 0, 0.13, 0.062, 0.04, og, 0, 0, 0.315); FBR(F, -0.2816, -0.0375, 0, 0.262, 0.048, 0.04, og, 0, 0, 0.065); FBR(F, -0.33, -0.068, 0, 0.16, 0.05, 0.04, og, 0, 0, 0.14); FBR(F, -0.2646, -0.0795, 0, 0.287, 0.052, 0.04, og, 0, 0, 0.21); FBR(F, -0.414, -0.079, 0, 0.016, 0.118, 0.042, bl, 0, 0, 0.1); }      // 槍托：握頸，托身由上、中、下三塊砌成一個向後張開的楔形，膠托底
    FB(F, 0.725, 0.073, 0, 0.012, 0.026, 0.008, 0xf4f2ea); FB(F, 0.11, 0.078, 0.011, 0.02, 0.016, 0.008, 0x0c0c0d); FB(F, 0.11, 0.078, -0.011, 0.02, 0.016, 0.008, 0x0c0c0d);
    fpt(F, 0, -0.03, 0, _gR); fpt(F, px, -0.01, 0, _gL); two = true;
  } else if (wn === 'teargas') {            // 單發催淚彈發射器：又短又粗的槍管，折開裝填；木槍托、木護木；槍管中段有一道掛槍帶的環，機匣上面有一塊摺疊的表尺
    const op = st.open || 0, ba = -op * 0.55, wd = 0x5a3519, st1 = 0x26282d, st2 = 0x1c1d21; _bkC = Math.cos(ba); _bkS = Math.sin(ba);
    FBR(F, bkx(0.15, 0.04), bky(0.15, 0.04), 0, 0.36, 0.056, 0.056, st1, 0, 0, ba, POOL.rod); FBR(F, bkx(0.318, 0.04), bky(0.318, 0.04), 0, 0.026, 0.066, 0.066, st2, 0, 0, ba, POOL.rod); FBR(F, bkx(-0.012, 0.04), bky(-0.012, 0.04), 0, 0.04, 0.068, 0.068, st2, 0, 0, ba, POOL.rod); FBR(F, bkx(0.285, 0.04), bky(0.285, 0.04), 0, 0.018, 0.064, 0.064, st2, 0, 0, ba, POOL.rod); FBR(F, bkx(0.285, 0.002), bky(0.285, 0.002), 0, 0.012, 0.02, 0.012, 0x3a3d43, 0, 0, ba);      // 槍管、槍口和膛尾的箍、掛槍帶的環
    FBR(F, bkx(0.332, 0.04), bky(0.332, 0.04), 0, 0.004, 0.04, 0.04, 0x050506, 0, 0, ba, POOL.rod); if (op > 0.3) FBR(F, bkx(-0.033, 0.04), bky(-0.033, 0.04), 0, 0.004, 0.04, 0.04, 0x050506, 0, 0, ba, POOL.rod);      // 槍口；折開了看得見膛口
    FBR(F, bkx(0.17, -0.009), bky(0.17, -0.009), 0, 0.2, 0.042, 0.052, wd, 0, 0, ba); FBR(F, bkx(0.318, 0.085), bky(0.318, 0.085), 0, 0.012, 0.026, 0.01, 0xf4f2ea, 0, 0, ba);      // 木護木；準星和照門都在槍管上，跟着槍管折開
    for (let q = -1; q <= 1; q += 2) FBR(F, bkx(0.03, 0.08), bky(0.03, 0.08), q * 0.012, 0.012, 0.024, 0.009, 0x0c0c0d, 0, 0, ba);
    FB(F, -0.04, 0.02, 0, 0.12, 0.08, 0.048, st2); FB(F, 0.035, -0.012, 0, 0.05, 0.032, 0.046, st2); FB(F, 0.05, -0.012, 0, 0.022, 0.022, 0.06, 0x3a3d43); FBR(F, -0.096, 0.067, 0, 0.034, 0.016, 0.016, 0x3a3d43, 0, 0, 0.6); FB(F, -0.045, 0.066, 0, 0.05, 0.012, 0.022, 0x3a3d43); FB(F, -0.018, 0.076, 0, 0.06, 0.006, 0.03, 0x0c0c0d); FB(F, 0.008, 0.075, 0, 0.008, 0.012, 0.034, 0x3a3d43);      // 機匣、鉸位和銷、擊錘、開鎖桿、放平了的表尺
    FB(F, 0.03, -0.074, 0, 0.09, 0.008, 0.018, st2); FB(F, 0.071, -0.052, 0, 0.008, 0.05, 0.018, st2); FBR(F, 0.03, -0.047, 0, 0.008, 0.034, 0.012, 0x0c0c0d, 0, 0, 0.25);      // 扳機護圈、扳機
    FBR(F, -0.02, -0.058, 0, 0.05, 0.105, 0.038, 0x4a2b14, 0, 0, 0.3); if (!st.noStock) { FBR(F, -0.227, 0.0047, 0, 0.262, 0.048, 0.04, wd, 0, 0, 0.126); FBR(F, -0.285, -0.034, 0, 0.15, 0.05, 0.04, wd, 0, 0, 0.18); FBR(F, -0.221, -0.0407, 0, 0.298, 0.05, 0.04, wd, 0, 0, 0.237); FBR(F, -0.365, -0.044, 0, 0.016, 0.115, 0.042, 0x15161a, 0, 0, 0.13); }      // 握把；木槍托由上、中、下三塊砌成向後張開的楔形；膠托底
    fpt(F, 0, -0.03, 0, _gR); fpt(F, bkx(0.15, -0.04), bky(0.15, -0.04), 0, _gL); two = true;
  } else if (wn === 'pepperball') {         // 胡椒球發射器，漆彈槍的款式：機匣右邊斜伸上去的彈斗、前握把，握把後下方的高壓氣樽當槍托抵肩，氣喉由樽口接到機匣
    const bk = 0x15161a, lid = st.lid || 0;
    FB(F, 0.11, 0.028, 0, 0.3, 0.04, 0.042, 0x202226); FB(F, 0.11, 0.052, 0, 0.3, 0.04, 0.04, bk, POOL.rod); FB(F, 0.39, 0.052, 0, 0.27, 0.027, 0.027, bk, POOL.rod); FB(F, 0.526, 0.052, 0, 0.004, 0.017, 0.017, 0x050506, POOL.rod);      // 機匣、槍管、槍口
    FBR(F, -0.02, -0.052, 0, 0.046, 0.105, 0.034, bk, 0, 0, 0.3); FB(F, 0.04, -0.07, 0, 0.078, 0.008, 0.016, bk); FB(F, 0.075, -0.04, 0, 0.008, 0.066, 0.016, bk); FBR(F, 0.035, -0.036, 0, 0.008, 0.038, 0.012, 0x8c9196, 0, 0, 0.2);      // 握把、扳機護圈、扳機
    FBR(F, 0.2, -0.04, 0, 0.036, 0.1, 0.034, bk, 0, 0, -0.12); FB(F, 0.02, 0.05, -0.026, 0.03, 0.014, 0.014, 0x8c9196);      // 前握把、左邊的拉柄
    for (let q = -1; q <= 1; q += 2) FB(F, -0.02, 0.079, q * 0.009, 0.014, 0.014, 0.006, 0x0c0c0d); FB(F, 0.245, 0.079, 0, 0.01, 0.014, 0.006, 0xf4f2ea);      // 照門、準星
    FBR(F, 0.09, 0.093, 0.052, 0.042, 0.08, 0.036, bk, 0.78, 0, 0); FB(F, 0.09, 0.162, 0.088, 0.22, 0.1, 0.1, 0x1d2025, POOL.smoke);      // 供彈彎管；彈斗是深色的半透明膠，看得見裡面還有多少
    FBR(F, 0.06, 0.211 + lid * 0.03, 0.088 + lid * 0.035, 0.1, 0.012, 0.07, bk, lid * 1.1, 0, 0);
    for (let k = 0, n = st.balls; k < n; k++) FB(F, 0.04 + (k % 3) * 0.05, 0.14 + ((k / 3) | 0) * 0.032, 0.073 + ((k + ((k / 3) | 0)) & 1) * 0.03, 0.03, 0.03, 0.03, 0xe8641c, POOL.ball);
    if (!st.noStock) { FBR(F, -0.19, -0.108, 0, 0.23, 0.076, 0.076, 0x23262b, 0, 0, 0.1, POOL.rod); FBR(F, -0.055, -0.094, 0, 0.05, 0.036, 0.036, 0x8c9196, 0, 0, 0.1, POOL.rod); }      // 氣樽、樽口
    SEG(fpt(F, -0.035, -0.1, 0.02, _t3), fpt(F, 0.21, 0.022, 0.024, _t4), 0.012, 0.012, 0x6f757b);      // 氣喉
    fpt(F, 0, -0.03, 0, _gR); fpt(F, 0.2, -0.05, 0, _gL); two = true;
  } else if (wn === 'firework') {           // 手持的煙花筒：紅色紙筒，兩道金紙、一道藍紙；未發射時筒口塞着引線帽
    FB(F, 0.22, 0.01, 0, 0.62, 0.07, 0.07, 0xb5202a); FB(F, 0.0, 0.01, 0, 0.05, 0.076, 0.076, 0xf2c230); FB(F, 0.3, 0.01, 0, 0.05, 0.076, 0.076, 0xf2c230); FB(F, 0.47, 0.01, 0, 0.03, 0.076, 0.076, 0x1f6fb5);
    if (!st.spent) FB(F, 0.545, 0.01, 0, 0.03, 0.045, 0.045, 0xe9e7df);
    fpt(F, 0, -0.025, 0, _gR); fpt(F, 0.3, -0.03, 0, _gL); two = true;
  } else if (wn === 'bow') {                // 原點在弓把（左手）；拉弦的手在箭扣。弓臂越近末端彎得越多，弦由兩端拉成一個 V 字
    const d = st.draw || 0, n = BOW.limb.length; let ax = 0, ay = 0;
    for (let i = 0; i < n; i++) { const q = BOW.limb[i], bx = bowX(q, d), by = bowY(q, d), w = q[2]; if (i) for (let s = -1; s <= 1; s += 2) SEG(fpt(F, ax, ay * s, 0, _t3), fpt(F, bx, by * s, 0, _t4), w, w * 0.62, i === 1 ? 0x2b2018 : i === n - 1 ? 0x4e3520 : 0x6b4a2c); ax = bx; ay = by; }
    FB(F, 0.018, 0, 0, 0.044, 0.13, 0.036, 0x15161a); FB(F, 0.014, 0.04, -0.03, 0.05, 0.012, 0.024, 0x15161a);          // 弓把的纏布、擱箭的小台
    const nx = bowNock(d) + (st.snap || 0); const sw = st.fine ? 0.0034 : 0.006; SEG(fpt(F, ax, ay, 0, _t3), fpt(F, nx, BOW.y, 0, _t4), sw, sw, 0xe9e7df); SEG(fpt(F, ax, -ay, 0, _t3), fpt(F, nx, BOW.y, 0, _t4), sw, sw, 0xe9e7df);
    if (st.arrow) { fpt(F, nx, BOW.y, -0.012, _t3); fpt(F, nx + 1, BOW.y, -0.024, _t4); drawArrow(_t3, _t4); }
    fpt(F, 0, 0, 0, _gL); fpt(F, nx - 0.032, BOW.y - 0.01, 0.02, _gR); two = true;
  } else if (wn === 'slingshot') {          // 原點在叉柄（左手）；右手拉皮兜
    const G = SLING, d = st.draw || 0, q = st.fine ? G.fp : G.tp, sn = st.snap || 0, px = lerp(G.rest[0], q[0], d) + sn * 0.2, py = lerp(G.rest[1], q[1], d) + sn * 0.07, pz = lerp(G.rest[2], q[2], d), w = lerp(0.017, 0.009, d), wd = 0x7a5230;
    FB(F, 0, -0.055, 0, 0.032, 0.15, 0.034, wd); FB(F, 0, -0.05, 0, 0.037, 0.085, 0.039, 0x2b2018); FB(F, 0, 0.026, 0, 0.03, 0.036, 0.05, wd); FBR(F, 0, 0.078, 0.043, 0.026, 0.11, 0.026, wd, 0.42, 0, 0); FBR(F, 0, 0.078, -0.043, 0.026, 0.11, 0.026, wd, -0.42, 0, 0);
    for (let s = -1; s <= 1; s += 2) { FB(F, 0, G.tip[0], s * G.tip[1], 0.03, 0.016, 0.03, 0xd8c49a); SEG(fpt(F, -0.012, G.tip[0], s * G.tip[1], _t3), fpt(F, px + 0.012, py, pz + s * 0.016, _t4), w, 0.006, 0xd8b65c); }          // 叉頂綁皮筋的一圈；皮筋鬆的時候闊，拉長了就幼
    FB(F, px, py, pz, 0.014, 0.034, 0.046, 0x3a2a1c); if (st.ball !== false) FB(F, px + 0.014, py, pz, 0.026, 0.026, 0.026, 0x9fd8e6, POOL.ball);          // 皮兜、裡面的波子
    fpt(F, 0, -0.045, 0, _gL); fpt(F, px - 0.012, py - 0.01, pz, _gR); two = true;
  } else if (wn === 'pepper') {             // 大支裝胡椒噴霧，直拿：黑色罐身、橙色標帶、紅色壓掣，噴嘴向前
    FB(F, 0, -0.045, 0, 0.056, 0.2, 0.056, 0x17191d); FB(F, 0, -0.105, 0, 0.06, 0.05, 0.06, 0xe8731c); FB(F, 0, -0.15, 0, 0.05, 0.012, 0.05, 0x8f9498); FB(F, 0, 0.068, 0, 0.042, 0.03, 0.042, 0x2a2d33);
    FB(F, 0.012, 0.094, 0, 0.078, 0.026, 0.03, 0x17191d); FB(F, 0.057, 0.094, 0, 0.014, 0.014, 0.014, 0xc9ced3); FBR(F, -0.014, 0.115, 0, 0.062, 0.012, 0.026, 0xc8102e, 0, 0, st.press ? 0.02 : 0.24);
    fpt(F, 0, -0.01, 0, _gR);
  } else if (wn === 'molotov') { if (st.has) { FB(F, 0, 0.08, 0, 0.068, 0.17, 0.068, 0x4f7a3a, POOL.limb); FB(F, 0, 0.07, 0, 0.07, 0.07, 0.07, 0xd9cfae, POOL.limb); FB(F, 0, 0.19, 0, 0.032, 0.08, 0.032, 0x3f6a30, POOL.limb); FB(F, 0, 0.245, 0, 0.03, 0.05, 0.03, 0xe8e2d2, POOL.limb); FB(F, 0, 0.285, 0, 0.026, 0.05, 0.026, 0xffa83a, POOL.limb); } fpt(F, 0, 0, 0, _gR); }          // 啤酒樽、招紙、樽口塞着的布條
  else if (wn === 'brick') { if (st.has) FB(F, 0.02, 0.05, 0, 0.2, 0.09, 0.1, 0xa35a3e); fpt(F, 0, 0, 0, _gR); }
  else if (wn === 'cutter') { if (st.has) { FB(F, 0.03, 0.01, 0, 0.17, 0.036, 0.022, 0xf2b81f); FB(F, -0.045, 0.01, 0, 0.022, 0.038, 0.025, 0x1c1e21); FB(F, 0.05, 0.03, 0, 0.03, 0.012, 0.014, 0x1c1e21); FB(F, 0.122, 0.01, 0, 0.022, 0.028, 0.016, 0x9aa3a8);          // 美工刀：黃色膠身、黑色推掣、金屬嘴，刀片有一格格的折線，刀尖斜切
    FB(F, 0.17, 0.01, 0, 0.08, 0.023, 0.004, 0xdfe6ea); FBR(F, 0.213, 0.0085, 0, 0.026, 0.014, 0.004, 0xdfe6ea, 0, 0, -0.75); for (let i = 0; i < 3; i++) FBR(F, 0.148 + i * 0.019, 0.01, 0, 0.002, 0.024, 0.0052, 0x8a949a, 0, 0, -0.35); } fpt(F, 0, 0, 0, _gR); }
  else if (wn === 'melon') { if (st.has) { FB(F, 0, 0.03, 0, 0.31, 0.27, 0.27, 0xffffff, POOL.melon); FB(F, 0.16, 0.03, 0, 0.035, 0.018, 0.018, 0x8a7a45); }
    fpt(F, 0, -0.01, 0.135, _gR); fpt(F, 0, -0.01, -0.135, _gL); two = true; }
  else {                                    // 近戰：警棍、木棍、扳手、錘子、藤條、開山刀、西瓜刀
    if (wn === 'baton') { FB(F, 0.22, 0, 0, 0.62, 0.04, 0.04, 0x15171a, POOL.rod); FB(F, -0.02, 0, 0, 0.17, 0.046, 0.046, 0x26292e, POOL.rod); FBR(F, 0.02, 0, 0.05, 0.13, 0.037, 0.037, 0x15171a, 0, 1.5708, 0, POOL.rod); }
    else if (wn === 'stick') { FB(F, 0.42, 0, 0, 1.2, 0.05, 0.05, 0x9a7446, POOL.rod); FB(F, 0.02, 0, 0, 0.2, 0.056, 0.056, 0xe4e0d4, POOL.rod); }          // 握手的一段纏了布
    else if (wn === 'cane') {               // 藤條：幼長、一節一節，前半截微微垂下；握手的一段纏了布
      const c = 0xd6ae62, n = 0xa37a3a; FB(F, 0.02, 0, 0, 0.24, 0.038, 0.038, 0x5b3b22, POOL.rod); FB(F, 0.32, 0, 0, 0.4, 0.026, 0.026, c, POOL.rod); FBR(F, 0.68, -0.009, 0, 0.34, 0.023, 0.023, c, 0, 0, -0.05, POOL.rod); FBR(F, 0.98, -0.036, 0, 0.29, 0.02, 0.02, c, 0, 0, -0.13, POOL.rod);
      FB(F, 0.3, 0, 0, 0.014, 0.03, 0.03, n); FB(F, 0.51, 0, 0, 0.014, 0.028, 0.028, n); FB(F, 0.72, -0.011, 0, 0.013, 0.026, 0.026, n); FB(F, 0.93, -0.03, 0, 0.012, 0.023, 0.023, n); }
    else if (wn === 'machete') {            // 開山刀：木柄、兩粒鉚釘；刀身向前越來越闊，刀背深色，刃口一線亮
      const m = 0xaeb8be; FB(F, 0, 0, 0, 0.17, 0.038, 0.03, 0x3a2416); FB(F, -0.045, 0, 0, 0.014, 0.014, 0.034, 0xb9a25c); FB(F, 0.045, 0, 0, 0.014, 0.014, 0.034, 0xb9a25c); FB(F, 0.095, 0, 0, 0.022, 0.05, 0.034, 0x23262a);
      FB(F, 0.22, 0.005, 0, 0.24, 0.062, 0.009, m); FB(F, 0.325, 0, 0, 0.05, 0.072, 0.009, m); FB(F, 0.41, -0.0045, 0, 0.14, 0.081, 0.009, m); FB(F, 0.5, -0.025, 0, 0.04, 0.04, 0.009, m); FBR(F, 0.513, -0.0115, 0, 0.1, 0.02, 0.009, m, 0, 0, -0.79);          // 刀尖斜切
      FB(F, 0.29, 0.038, 0, 0.38, 0.008, 0.013, 0x5e676d); FB(F, 0.22, -0.028, 0, 0.24, 0.01, 0.005, 0xf0f4f6); FB(F, 0.44, -0.047, 0, 0.2, 0.01, 0.005, 0xf0f4f6); }
    else if (wn === 'melonknife') { FB(F, 0, 0, 0, 0.15, 0.034, 0.026, 0x1f5fa8); FB(F, 0.285, 0, 0, 0.42, 0.052, 0.006, 0xc9d2d7); }          // 西瓜刀：藍色膠柄，刀身是一片長方形
    else if (wn === 'wrench') {             // 大扳手：扁身的柄，兩邊起邊、中間凹下；頭是一個側開口的 C 形，尾是一個圈
      const m = 0xb4bcc1, e = 0xd3dade, k = 0x7f888d, t = 0.26, ct = Math.cos(t), sn = Math.sin(t), cx = 0.455; FB(F, 0.185, 0, 0, 0.42, 0.034, 0.014, k); FB(F, 0.185, 0.02, 0, 0.42, 0.012, 0.024, m); FB(F, 0.185, -0.02, 0, 0.42, 0.012, 0.024, m);
      for (const a of [1.95, 2.62, 3.66, 4.33]) FBR(F, cx + Math.cos(a + t) * 0.053, Math.sin(a + t) * 0.053, 0, 0.044, 0.042, 0.03, m, 0, 0, a + t + 1.5708);
      for (const s of [-1, 1]) { const o = s * 0.054; FBR(F, cx + 0.03 * ct - o * sn, 0.03 * sn + o * ct, 0, 0.092, 0.036, 0.03, m, 0, 0, t); FBR(F, cx + 0.036 * ct - o * 0.66 * sn, 0.036 * sn + o * 0.66 * ct, 0, 0.08, 0.005, 0.031, e, 0, 0, t); }
      for (let i = 0; i < 6; i++) { const a = i * 1.0472; FBR(F, -0.062 + Math.cos(a) * 0.031, Math.sin(a) * 0.031, 0, 0.034, 0.016, 0.026, m, 0, 0, a + 1.5708); } }
    else { FB(F, 0.14, 0, 0, 0.38, 0.035, 0.035, 0x8a6238); FB(F, 0.33, 0, 0, 0.07, 0.07, 0.16, 0x6f777c); }
    fpt(F, 0, 0, 0, _gR);
  }
  return two;
}
/* 左手拿的盾／傘。原點在握把，面向 +X。防暴方盾和圓盾是透明膠：看得見後面的人；第一人稱（fp）更加透明，舉着也看得清前面 */
const SHCRK = [[0.05, 0.1, 0.18, 0.27], [0.05, 0.1, -0.03, 0.33], [0.05, 0.1, -0.21, 0.03], [0.05, 0.1, 0.1, -0.17], [0.05, 0.1, 0.25, 0.05], [0.18, 0.27, 0.24, 0.31], [-0.03, 0.33, -0.12, 0.4], [0.1, -0.17, 0.04, -0.3]];          // 打到四成以下的裂紋：[右, 上, 右, 上]
const WOOD = [0x9a6f40, 0x8a6238, 0xa57c4a, 0x815930], WOOD2 = [0x6f4e2b, 0x614325, 0x755331, 0x5a3e21];
function drawBlocker(F, bk, frac, id, fp) {
  const dm = frac < 0.4;
  if (bk === 'bigShield') { const g = fp ? POOL.pane : POOL.glass, e = fp ? POOL.glass : POOL.box, r = fp ? 0.012 : 0.026;
    FB(F, 0.05, 0.02, 0, 0.014, 1.08, 0.58, dm ? 0xa9bcc6 : 0xd3e6f0, g); if (!fp) FB(F, 0.06, 0.3, 0, 0.006, 0.12, 0.44, 0x1d2a44); FBR(F, 0.06, 0.02, 0.05, 0.002, 0.86, 0.035, 0xffffff, 0.42, 0, 0, g); FBR(F, 0.06, -0.02, 0.13, 0.002, 0.7, 0.014, 0xffffff, 0.42, 0, 0, g);          // 盾身、藍色橫帶、兩道反光
    FB(F, 0.05, 0.56, 0, 0.026, r, 0.6, 0x39424a, e); FB(F, 0.05, -0.52, 0, 0.026, r, 0.6, 0x39424a, e); FB(F, 0.05, 0.02, 0.292, 0.02, 1.08, r * 0.5, 0x6d7b84, e); FB(F, 0.05, 0.02, -0.292, 0.02, 1.08, r * 0.5, 0x6d7b84, e);          // 包邊
    FB(F, 0.02, 0, 0, 0.04, 0.2, 0.03, 0x15161a); if (dm) for (const c of SHCRK) SEG(fpt(F, 0.062, c[1], c[0], _t3), fpt(F, 0.062, c[3], c[2], _t4), 0.004, 0.004, 0xf2f7fa); }
  else if (bk === 'roundShield') { const e = fp ? POOL.glass : POOL.box, w = fp ? 0.012 : 0.022, r = 0.315, n = 16;
    FB(F, 0.045, 0, 0, 0.09, 0.64, 0.64, dm ? 0xa9bcc6 : 0xd3e6f0, fp ? POOL.paneR : POOL.glassR); if (!fp) FB(F, 0.093, 0.07, 0, 0.006, 0.075, 0.34, 0x1d2a44);          // 盾身、藍色標牌
    for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; SEG(fpt(F, 0.045, Math.cos(a0) * r, Math.sin(a0) * r, _t3), fpt(F, 0.045, Math.cos(a1) * r, Math.sin(a1) * r, _t4), w, w, 0x39424a, e); }          // 包邊
    FB(F, 0.015, 0, 0, 0.03, 0.16, 0.03, 0x15161a); if (dm) for (const c of SHCRK) SEG(fpt(F, 0.095, c[1] * 0.62 - 0.02, c[0] * 0.8, _t3), fpt(F, 0.088, c[3] * 0.62 - 0.02, c[2] * 0.8, _t4), 0.004, 0.004, 0xf2f7fa); }
  else if (bk === 'woodShield') { const W = dm ? WOOD2 : WOOD; for (let i = 0; i < 4; i++) FB(F, 0.05, 0.02 + (i * 7 % 4 - 1.5) * 0.012, (i - 1.5) * 0.141, 0.026, 0.82, 0.135, W[i]);          // 四塊長木板，前後各兩條橫木釘住
    for (const y of [0.24, -0.2]) { FB(F, 0.068, y, 0, 0.014, 0.065, 0.54, 0x6b4a28); FB(F, 0.031, y, 0, 0.014, 0.065, 0.54, 0x6b4a28); for (let i = 0; i < 4; i++) FB(F, 0.0225, y, (i - 1.5) * 0.141, 0.006, 0.014, 0.014, 0xb9bdbf); } FB(F, 0.01, 0.02, 0, 0.03, 0.2, 0.034, 0x3a2a1c); }
  else if (bk === 'roadSign') { FB(F, 0.04, 0.05, 0, 0.02, 0.66, 0.66, 0xf4f2ea, POOL.ball); FB(F, 0.052, 0.05, 0, 0.03, 0.6, 0.6, 0x0f6cbd, POOL.ball);          // 「直行」路牌：白邊藍底的圓牌，白色箭嘴向上
    FB(F, 0.07, -0.007, 0, 0.012, 0.396, 0.084, 0xf4f2ea); FBR(F, 0.07, 0.191, 0.0625, 0.012, 0.088, 0.2, 0xf4f2ea, 0.785, 0, 0); FBR(F, 0.07, 0.191, -0.0625, 0.012, 0.088, 0.2, 0xf4f2ea, -0.785, 0, 0);
    FB(F, 0.03, -0.34, 0, 0.035, 0.34, 0.035, 0x8f9498); }
  else if (bk === 'umbrella') { FBR(F, 0.5, 0, 0, 1.12, 0.3, 1.12, BROLLY[id % 8], 0, 0, -Math.PI / 2, POOL.cone); FB(F, 0.3, 0, 0, 0.62, 0.02, 0.02, 0x8a9096, POOL.rod); FB(F, -0.02, -0.03, 0, 0.034, 0.1, 0.034, 0x2b2018, POOL.limb);
    if (fp) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, c = Math.cos(a), q = Math.sin(a); SEG(fpt(F, 0.62, 0, 0, _t3), fpt(F, 0.352, c * 0.55, q * 0.55, _t4), 0.007, 0.007, 0x4a4f55); SEG(fpt(F, 0.33, 0, 0, _t3), fpt(F, 0.475, c * 0.3, q * 0.3, _t4), 0.006, 0.006, 0x4a4f55); } }          // 自己撐着的時候看得見傘骨：八條，各貼着傘面的一條邊（傘面是八角錐，邊在 45° 的倍數）
  fpt(F, 0, 0, 0, _gL);
}

/* ---------- 裝填動作 ----------
   霰彈槍：槍身側傾，左手由腰間彈袋逐發取彈、推入槍腹的裝彈口，全部裝完才拉一次唧筒上膛。
   催淚彈發射器：折開槍管，左手取一枚彈推入膛內，再合上。
   胡椒球發射器：打開彈斗蓋，左手拿一筒胡椒球舉到彈斗上面倒進去，倒完收回腰間，蓋好。
   左手的位置用兩個定位點之間的插值表示：0 護木、1 彈袋、2 裝彈口外、3 推到底（胡椒球：2 舉到彈斗左邊、3 筒口側過去對着彈斗）。 */
const _hA = [0, 0, 0], _hB = [0, 0, 0];
/* 第三人稱的身軀：繞直軸扭了多少（c、s）、前傾多少（lc、ls）、腰離地多高（y）、連裝備向前凸出多少（f）。drawUnit 每畫一個人更新一次；torPt 把身軀座標裡的一點換成那個人自己的座標 */
const _tor = { c: 1, s: 0, lc: 1, ls: 0, y: 0, f: 0.2 };
function torPt(x, y, z, o) { const vx = x * _tor.lc - y * _tor.ls; o[0] = vx * _tor.c + z * _tor.s; o[1] = _tor.y + x * _tor.ls + y * _tor.lc; o[2] = z * _tor.c - vx * _tor.s; return o; }
function lhAnchor(id, fp, wn, o) {
  if (id === 0) { o[0] = _gL[0]; o[1] = _gL[1]; o[2] = _gL[2]; }
  else if (id === 1) { if (fp) { o[0] = _sL[0] + 0.17; o[1] = _sL[1] - 0.3; o[2] = _sL[2]; } else { const q = DLC.anchor[wn] && DLC.anchor[wn][2]; if (q) torPt(_tor.f + q[0], q[1], q[2], o); else torPt(_tor.f + 0.075, 0.04, -0.15, o); } }          // 彈袋：第三人稱在左腹前面、裝備之外；火箭彈和炮彈另有取彈的位置
  else if (DLC.wdraw[wn]) fpt(_F, DLC.anchor[wn][id - 2][0], DLC.anchor[wn][id - 2][1], DLC.anchor[wn][id - 2][2] || 0, o);
  else if (wn === 'rubber') fpt(_F, id === 2 ? 0.1 : 0.165, id === 2 ? -0.075 : -0.05, 0, o);
  else if (wn === 'pepperball') fpt(_F, 0.06, id === 2 ? 0.3 : 0.262, id === 2 ? -0.06 : -0.03, o);
  else fpt(_F, id === 2 ? -0.057 : 0.028, id === 2 ? 0.103 : 0.05, id === 2 ? -0.1 : -0.045, o);          // 折開後膛口在 (0.045, 0.04)，彈沿槍管軸線推入；手捏着彈的左邊，由左後方送過去
  return o; }
/* 在世界座標的一點、以參考系的方向畫一塊（手裡拿着的彈）；rz、rx＝再繞參考系的 Z、X 軸轉多少 */
function FBW(F, wx, wy, wz, ox, oy, oz, sx, sy, sz, hex, rz, rx) { const m = POOL.box; _pv.set(ox, oy, oz).applyQuaternion(F.q); _pv.x += wx; _pv.y += wy; _pv.z += wz; if (rz || rx) { _pe.set(rx || 0, 0, rz || 0, 'YXZ'); _q2.setFromEuler(_pe).premultiply(F.q); } else _q2.copy(F.q); _pm.compose(_pv, _q2, _ps.set(sx, sy, sz)); _put(m, hex); }
function reloadShotgun(ws, pose, PZ, st, fp) {
  const K = CFG.RELOAD, e = relAt(ws.relT - ws.rel, ws.relT), n = ws.relN, tE = K.in + n * K.shell, kin = ease(clamp(e / K.in, 0, 1)), ko = e > tE + 0.27 ? 1 - ease(clamp((e - tE - 0.27) / (K.out - 0.27), 0, 1)) : 1, k = Math.min(kin, ko);
  if (fp) mix6(pose, PZ.reload, k, pose); else { mixOut(pose, PZ.reload, k, pose, st); st.elb = k * _aimA; } st.noStock = false;
  if (e < K.in) { st.hA = 0; st.hB = 1; st.hk = ease(clamp((e - 0.1) / (K.in - 0.1), 0, 1)); }
  else if (e < tE) { const q = (e - K.in) / K.shell, i = Math.min(n - 1, Math.floor(q)), f = q - i;
    if (f < 0.4) { st.hA = 1; st.hB = 2; st.hk = ease(f / 0.4); st.item = 1; }
    else if (f < 0.56) { st.hA = 2; st.hB = 3; st.hk = (f - 0.4) / 0.16; st.item = st.hk < 0.6 ? 1 : 0; pose[0] += Math.sin(st.hk * Math.PI) * 0.006; }
    else { st.hA = 3; st.hB = i === n - 1 ? 0 : 1; st.hk = ease((f - 0.56) / 0.44); } }
  else { const t = e - tE; st.pump = t < 0.05 ? 0 : t < 0.15 ? (t - 0.05) / 0.1 : t < 0.27 ? 1 - (t - 0.15) / 0.12 : 0; }
}
function reloadLauncher(ws, pose, st, fp) {
  const rf = CFG.W.teargas.refill, t = clamp((relAt(ws.ref, rf) - 0.3) / (rf - 0.3), 0, 1) * 4, k = Math.min(ease(clamp((t - 0.25) / 0.4, 0, 1)), 1 - ease(clamp((t - 3.25) / 0.45, 0, 1)));      // ws.ref：開火後由 0 數到 refill。開火後 0.3 秒開始裝填，整套動作按 4 拍排：做完剛好可以再發射
  st.open = t < 0.35 ? 0 : t < 0.75 ? ease((t - 0.35) / 0.4) : t < 2.95 ? 1 : t < 3.3 ? 1 - ease((t - 2.95) / 0.35) : 0; st.noStock = false;
  if (fp) { pose[0] += k * 0.05; pose[1] += k * 0.035; pose[2] -= k * 0.07; pose[3] += k * 0.5; pose[4] += k * 0.3; pose[5] += k * 0.3; }      // 第一人稱：槍拿到畫面中間偏右、槍口朝左上，折開後膛口對着自己
  else { mixOut(pose, POSE.gun.T.breech, k, pose, st); st.lvl *= 0.8; st.elb = k * _aimA; }      // 第三人稱：槍伸到身前偏左，槍托離開右臂；折開時槍托朝上，仰俯收平得少一點，俯視時槍托才不會貼近頭
  if (t < 0.8) return;
  if (t < 1.45) { st.hA = 0; st.hB = 1; st.hk = ease((t - 0.8) / 0.65); if (!fp) st.fwd = 0.07; }      // 第三人稱：左手離開、握回護木時向前繞開胸口
  else if (t < 2.25) { st.hA = 1; st.hB = 2; st.hk = ease((t - 1.45) / 0.8); st.item = 2; }
  else if (t < 2.6) { st.hA = 2; st.hB = 3; st.hk = (t - 2.25) / 0.35; st.item = st.hk < 0.7 ? 2 : 0; }
  else if (t < 3.05) { st.hA = 3; st.hB = 0; st.hk = ease((t - 2.6) / 0.45); if (!fp) st.fwd = 0.07; }
}

function reloadHopper(ws, pose, PZ, st, fp) {
  const K = CFG.W.pepperball.rl, e = relAt(ws.relT - ws.rel, ws.relT), tE = K.in + ws.relN * K.shell, up = 0.32, back = 0.4, k = Math.min(ease(clamp(e / 0.35, 0, 1)), 1 - ease(clamp((e - tE - back) / (K.out - back), 0, 1)));
  if (fp) mix6(pose, PZ.pour, k, pose); else { mixOut(pose, PZ.pour, k, pose, st); st.elb = k; } st.noStock = false; st.lid = Math.min(clamp((e - 0.2) / 0.2, 0, 1), 1 - clamp((e - tE - 0.08) / 0.14, 0, 1));
  if (e < up) { st.hA = 0; st.hB = 1; st.hk = ease(e / up); }
  else if (e < K.in) { st.hA = 1; st.hB = 2; st.hk = ease((e - up) / (K.in - up)); st.item = 3; st.tilt = 0; }
  else if (e < tE) { st.hA = 2; st.hB = 3; st.hk = Math.min(1, (e - K.in) / 0.14); st.item = 3; st.tilt = st.hk; pose[1] += Math.sin(e * 41) * 0.0012; }          // 倒的時候筒口向下，槍身微微震
  else if (e < tE + back) { st.hA = 3; st.hB = 1; st.hk = ease((e - tE) / back); st.item = 3; st.tilt = 1 - st.hk; }
  else { st.hA = 1; st.hB = 0; st.hk = ease(clamp((e - tE - back) / (K.out - back), 0, 1)); }
}

/* ---------- 手臂＋武器（第一、第三人稱共用）。呼叫前要先 setAim，並把肩膀座標放進 _sR／_sL ---------- */
/* 包紮：武器和盾先收起，左手在身前拿着急救包（綠色小包、白十字），右手繞着它來回纏繃帶 */
/* ---------- 彈弓 ----------
   tip：叉頂的高度、離中線多遠；rest：皮兜鬆着的時候在哪裡 [前後, 高, 右]，fp／tp：拉滿的時候在哪裡（第一人稱少拉一點，手才留在畫面裡）。
   打出一發之後的一輪動作由 nk（0 剛放手、1 可以再打）推進：皮筋彈過叉頂，擺幾下；放開的手順勢向後張開（到 let 為止），再伸前，由握叉的手裡取一粒波子放進皮兜（到 load 為止），然後捏住往後拉。
   越拉越重：開頭快，尾段慢 */
const SLING = { tip: [0.128, 0.064], rest: [-0.06, 0.05, 0.004], fp: [-0.33, 0.0, 0.075], tp: [-0.46, 0.0, 0.27], let: 0.2, take: 0.5, load: 0.62 };
const slingEase = d => 1 - Math.pow(1 - d, 1.7);
/* 右手在這一輪動作裡的位置（寫入 _gR） */
function slingHand(fp, nk) {
  const G = SLING, q = fp ? G.fp : G.tp, a = fpt(_F, q[0] - 0.012, q[1] - 0.01, q[2], _bA), x = a[0] - (fp ? 0.04 : 0.1), y = a[1] - (fp ? 0.14 : 0), z = a[2] + (fp ? 0.12 : 0.07);
  if (nk < G.let) { const k = 1 - Math.pow(1 - nk / G.let, 2); _gR[0] = lerp(a[0], x, k); _gR[1] = lerp(a[1], y, k); _gR[2] = lerp(a[2], z, k); return; }
  /* 伸前取波子：第一人稱手低一低；第三人稱手由面頰旁邊向上、向外繞過肩膀和頭盔，再伸到叉前 */
  fpt(_F, G.rest[0] - 0.012, G.rest[1] - 0.01, G.rest[2], _bB); const k = ease((nk - G.let) / (G.load - G.let)), sw = Math.sin(k * Math.PI); _gR[0] = lerp(x, _bB[0], k); _gR[1] = lerp(y, _bB[1], k) + sw * (fp ? -0.02 : 0.06); _gR[2] = lerp(z, _bB[2], k) + (fp ? 0 : sw * 0.1);
}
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
  const cloth = a.cloth, fore = a.fore || cloth, glove = a.fore || a.glove, slv = a.camo ? POOL[a.camo] : undefined, L = fp ? 0.38 : 0.32, w1 = fp ? 0.088 : 0.13, w2 = fp ? 0.074 : 0.11, hw = fp ? 0.072 : 0.095;
  _t3[0] = -0.15; _t3[1] = -1; _t3[2] = 0.7; ik2(_sR, _gR, L, L, _t3, _eR); SEG(_sR, _eR, w1, w1, cloth, slv); SEG(_eR, _gR, w2, w2, fore, slv); P(LOD.body, _gR[0], _gR[1], _gR[2], 0, 0, 0, 0, 0, 0, hw, hw, hw, glove);
  _t3[0] = -0.15; _t3[1] = -1; _t3[2] = -0.7; ik2(_sL, _gL, L, L, _t3, _eL); SEG(_sL, _eL, w1, w1, cloth, slv); SEG(_eL, _gL, w2, w2, fore, slv); P(LOD.body, _gL[0], _gL[1], _gL[2], 0, 0, 0, 0, 0, 0, hw, hw, hw, glove);
  if (a.fore) return;                              // 短袖：沒有袖口和臂章
  if (fp) { cuff(_eR, _gR, w2, 0x2c2f36); cuff(_eL, _gL, w2, 0x2c2f36); }
  else if (!a.camo) { _t4[0] = lerp(_sL[0], _eL[0], 0.45); _t4[1] = lerp(_sL[1], _eL[1], 0.45); _t4[2] = lerp(_sL[2], _eL[2], 0.45); _t3[0] = lerp(_sL[0], _eL[0], 0.75); _t3[1] = lerp(_sL[1], _eL[1], 0.75); _t3[2] = lerp(_sL[2], _eL[2], 0.75); SEG(_t4, _t3, 0.15, 0.15, R.col); }
}
function drawHeld(u, fp, a) {
  if (u.heal > 0 && u.alive) { if (!fp) u.lvW = 0; drawHealing(u, fp, a); return; }
  const R = ROLE[u.role], g = u.gear, wn = u.cur || R.prim, W = CFG.W[wn] || {}, cls = W.cut && !(u.wind > 0) && !(u.atkKind === 'throw' && u.atkT < 0.5) ? 'melee' : WCLASS[wn] || 'melee', V = fp ? 'F' : 'T', PZ = POSE[cls][V], st = _st; let pose;          // 美工刀：擲的時候和磚頭一樣，平時像拿着刀
  const at = u.atkT, run = fp && a.runK > 0.01, ads = a.ads, busy = u.busy > 0, ws = u.w[wn], plim = RLIM * (0.35 + 0.65 * ads) * (1 - (u.stK || 0)), plimU = rlimUp(wn, u.stK || 0) * (0.35 + 0.65 * ads); _aimA = fp ? 0 : ads; _lvW = 0; _lead = fp ? 0 : Math.min(0.1, Math.max(0, _aPitch > 0 ? _aPitch - plimU : -_aPitch - plim) * 0.12);
  st.pump = 0; st.open = 0; st.lid = 0; st.tilt = 0; st.balls = 6; st.spent = false; st.draw = 0; st.arrow = false; st.has = true; st.noStock = fp && ads > 0.45; st.hA = -1; st.hB = 0; st.hk = 0; st.dip = 0; st.fwd = 0; st.elb = 0; st.lvl = 0; st.item = 0; st.magOff = false; st.fac = R.fac;
  const base = fp ? PZ.hip : PZ.carry;
  if (DLC.pose[cls]) pose = DLC.pose[cls](u, fp, a, PZ, st, ws);          // 步槍、火箭筒、無後坐力炮（20XX）
  else if (cls === 'gun') { const rel = ws && ws.rel > 0;          // 開火的後坐：第三人稱只退一點（主要是槍口上揚），握槍的手才不會退進身軀
    pose = mix6(base, fp ? PZ.ads : PZ.aim, ads, _s6); if (fp && wn === 'teargas') pose[1] -= ads * 0.015; if (run) pose = mix6(pose, PZ.run, a.runK, _s6);
    if (wn === 'pepperball' && ws) st.balls = Math.ceil(ws.mag / W.mag * 6);
    if (rel) (wn === 'pepperball' ? reloadHopper : reloadShotgun)(ws, pose, PZ, st, fp);
    else if (wn === 'pepperball') { if (u.atkKind === 'shoot' && at < 0.1) { pose[0] -= (1 - at / 0.1) * 0.012; pose[4] += (1 - at / 0.1) * (fp ? 0.008 : 0.02); } }
    else if (wn === 'rubber' && u.atkKind === 'shoot' && at < 0.45) { const kk = Math.max(0, 1 - at / 0.11); pose[0] -= kk * (fp ? 0.05 : 0.015); pose[4] += kk * (fp ? 0.035 : 0.07); if (at > 0.12) st.pump = Math.sin(clamp((at - 0.12) / 0.3, 0, 1) * Math.PI); }
    else if (wn === 'teargas') { if (u.atkKind === 'shoot' && at < 0.2) { pose[0] -= (1 - at / 0.2) * (fp ? 0.07 : 0.02); pose[4] += (1 - at / 0.2) * 0.12; } if (ws && ws.mag <= 0) reloadLauncher(ws, pose, st, fp); }
    else if (wn === 'firework') { if (u.atkKind === 'shoot' && at < 0.25) { pose[0] -= (1 - at / 0.25) * (fp ? 0.06 : 0.02); pose[4] += (1 - at / 0.25) * 0.1; }
      if (ws && ws.mag <= 0) { const rf = CFG.W.firework.refill, ref = relAt(ws.ref, rf), k = Math.min(ease(clamp((ref - 0.3) / 0.5, 0, 1)), 1 - ease(clamp((ref - (rf - 0.7)) / 0.6, 0, 1))); st.spent = true; if (fp) { pose[1] -= k * 0.16; pose[4] -= k * 0.5; } else { mixOut(pose, PZ.low, k, pose, st); st.lvl = aimLvl(Math.min(1, k * 2.5)) * 0.85; st.hA = 0; st.hB = 1; st.hk = k; st.fwd = 0.07; } } }      // 放完了：把空筒垂低，下一支到手才舉起。第三人稱：筒垂到右邊身旁，左手放開、收到身前；筒尾長，仰俯收平得比別的槍慢，俯視時筒尾才不會翹到頭上
  } else if (cls === 'bow') {
    const B = u.bw || (u.bw = { d: 0, t: 0, h: 0, r: 1 }), dt = clamp(GS.t - B.t, 0, 0.1), D = u.draw || 0, shot = u.atkKind === 'shoot' && at < 2.5; B.t = GS.t;
    if (shot && at < 0.06 && D < B.d) { B.r = bowEase(B.d); B.d = D; } else B.d = D >= B.d ? D : Math.max(D, B.d - dt * 3.5); B.h = B.d > 0.98 ? B.h + dt : 0;          // 放箭：弦即時彈回（r＝放手時拉了多少）；拉到一半鬆手：慢慢放回去
    const rem = shot && ws ? (u.isP ? ws.cd : Math.max(0, ws.cd - W.drawT)) : 0, nk = !shot ? 1 : rem > 0 ? at / (at + rem) : clamp(at / 0.45, 0, 1);
    const up = Math.max(ads, a.aimK, Math.min(1, B.d * 5), shot ? clamp(1 - (at - 0.3) / 0.25, 0, 1) : 0), kick = shot ? Math.exp(-at * 13) : 0, dip = nk < 1 ? Math.sin(Math.PI * clamp((nk - 0.12) / 0.8, 0, 1)) : 0, tr = clamp((B.h - 0.8) / 2, 0, 1) * 0.0022;
    pose = mix6(base, fp ? PZ.ads : PZ.aim, ease(up), _s6); if (run && up < 0.05) pose = mix6(pose, PZ.run, a.runK, _s6);
    pose[0] += kick * 0.05; pose[4] -= kick * (fp ? 0.06 : 0.09); pose[1] -= dip * (fp ? 0.035 : 0.06); pose[4] -= dip * (fp ? 0.04 : 0.28); pose[5] += dip * 0.28; if (!fp) st.lvl = _lvW = dip;          // 放手一刻弓身向前一衝；搭箭時側一側、低一低，第三人稱同時把仰俯收平（俯視時弓臂才不會掃到腿）
    pose[1] += Math.sin(GS.t * 31) * tr; pose[2] += Math.sin(GS.t * 23 + 1) * tr;
    const pk = fp ? 0.82 : 1; st.draw = bowEase(B.d) * pk; st.r = B.r * pk; st.fine = fp; st.snap = shot ? Math.sin(at * 95) * Math.exp(-at * 17) * 0.045 : 0; st.nk = nk; st.arrow = nk >= BOW.nock;          // 第一人稱少拉一點，拉弦的手才留在畫面裡
  } else if (cls === 'sling') {
    const B = u.sl || (u.sl = { d: 0, t: 0, h: 0 }), dt = clamp(GS.t - B.t, 0, 0.1), shot = u.atkKind === 'shoot' && at < 2.5, rem = shot && ws ? ws.cd : 0, nk = !shot ? 1 : rem > 0 ? at / (at + rem) : 1, lim = nk < 1 ? clamp((nk - SLING.load) / (0.97 - SLING.load), 0, 1) : 1, want = Math.min(u.draw || 0, lim); B.t = GS.t;
    if (shot && nk < SLING.load) B.d = 0; else B.d = want > B.d ? Math.min(want, B.d + dt * 7) : Math.max(want, B.d - dt * 5); B.h = B.d > 0.97 ? B.h + dt : 0;
    /* 舉起的程度：瞄準、正在拉、或者還在一發接一發地打。放手一刻叉頂向前一點頭，取波子時手低一低（第三人稱同時把仰俯收平） */
    const up = Math.max(ads, a.aimK, Math.min(1, B.d * 4), shot ? clamp(1 - (at - W.rate - 0.25) / 0.35, 0, 1) : 0), kick = shot ? Math.exp(-at * 12) : 0, dip = nk < 1 ? Math.sin(Math.PI * clamp((nk - 0.15) / 0.55, 0, 1)) : 0, tr = clamp((B.h - 0.5) / 1.5, 0, 1) * 0.0022;
    pose = mix6(base, fp ? PZ.ads : PZ.aim, ease(up), _s6); if (run && up < 0.05) pose = mix6(pose, PZ.run, a.runK, _s6);
    pose[0] += kick * 0.03; pose[4] -= kick * (fp ? 0.2 : 0.34); pose[1] -= dip * (fp ? 0.014 : 0.03); pose[5] += dip * 0.1; if (!fp) st.lvl = _lvW = dip; pose[1] += Math.sin(GS.t * 31) * tr; pose[2] += Math.sin(GS.t * 23 + 1) * tr;
    st.draw = slingEase(B.d); st.fine = fp; st.nk = nk; st.snap = shot && at < 0.5 ? Math.cos(at * 46) * Math.exp(-at * 10) : 0; st.ball = nk >= SLING.take;
  } else if (cls === 'spray') {            // 噴的時候把罐伸到身前，手指壓着掣，罐身微微震
    pose = mix6(base, PZ.aim, ease(u.aimK || 0), _s6); if (run && u.spr <= 0) pose = mix6(pose, PZ.run, a.runK, _s6); st.press = u.spr > 0; if (st.press) { pose[1] += Math.sin(GS.t * 71) * 0.0016; pose[4] += Math.sin(GS.t * 53) * 0.006; }
  } else if (lobbed(cls)) {
    st.has = !!(ws && (!W.mag || ws.mag > 0)) && !(u.atkKind === 'throw' && at > 0.1 && at < 0.5); const wd = u.wind || 0;
    if (u.atkKind === 'throw' && at < 0.5) pose = keys(at, [0, PZ.wind, 0.14, PZ.rel, 0.3, base, 0.5, base], _s6); else pose = mix6(base, PZ.wind, ease(wd), _s6);
    if (run && !wd) pose = mix6(pose, PZ.run || base, a.runK, _s6);
  } else {
    if (W.mag) st.has = !!ws && ws.mag > 0;
    if (busy) { const k = Math.abs(Math.sin(GS.t * 7)); pose = mix6(PZ.wind, PZ.hit, k, _s6); pose[0] = fp ? 0.44 : 0.38; pose[2] = fp ? 0.16 : 0.12; pose[3] = 0.1; pose[1] -= fp ? 0.04 : 0.2; }
    else if (u.atkKind === 'melee' && at < 0.5) pose = (u.swingN & 1) ? keys(at, [0, base, 0.09, PZ.wind2, 0.2, PZ.hit2, 0.5, base], _s6) : keys(at, [0, base, 0.09, PZ.wind, 0.2, PZ.hit, 0.5, base], _s6);
    else { pose = mix6(base, base, 0, _s6); if (run) pose = mix6(pose, PZ.run, a.runK, _s6); }
  }
  if (fp) { pose[0] += a.sx * 0.5; pose[1] += a.by + a.sy; pose[2] += a.bx + a.sx; pose[3] += a.sx * 1.2; pose[4] += a.sy * 1.5; }
  else { u.lvW = _lvW; if (st.lvl > 0 || _lvW > 0) _aq.setFromAxisAngle(_zA, lerp(_aPitch, clamp(_aPitch, -plim, plimU), _lvW) * (1 - 0.7 * st.lvl)); }          // _lvW：裝填時先把仰俯收到上限之內；lvl：再收平七成，否則向下瞄的時候整支槍壓進肚子和腿
  setFrame(_F, pose);
  /* 左手的盾／傘 */
  let lItem = false, two = false, l0 = 0, l1 = 0, l2 = 0;
  if (g.blocker > 0 && !busy && cls !== 'gun' && cls !== 'bow' && cls !== 'sling' && !R.x) { const SP = fp ? blockPose(g.blockKind) : POSE[g.blockKind === 'umbrella' ? 'brolly' : 'shield'].T; let sp = mix6(fp ? SP.hip : SP.carry, SP.guard, a.guard, _s6b); if (run) sp = mix6(sp, SP.run, a.runK, _s6b);
    if (fp) { sp[1] += a.by * 0.7 + (GS.t - u.lastHurt < 0.12 ? -0.02 : 0); sp[2] += a.bx * 0.7; } setFrame(_G, sp); drawBlocker(_G, g.blockKind, g.blocker / g.blockMax, u.id, fp); lItem = true; l0 = _gL[0]; l1 = _gL[1]; l2 = _gL[2]; }
  two = drawWeapon(_F, wn, st);
  if (st.hA >= 0) {                      // 裝填：左手離開護木，在彈袋與裝彈口之間來回
    lhAnchor(st.hA, fp, wn, _hA); lhAnchor(st.hB, fp, wn, _hB); const k = st.hk, sw = Math.sin(k * Math.PI), arc = (st.hA === 1 || st.hB === 1) ? sw * 0.035 : 0, dip = sw * st.dip;          // arc：來回彈袋時向外拱一拱；dip：這一程要向下、向外繞開握槍的手；fwd：這一程要向前繞開胸口
    _gL[0] = lerp(_hA[0], _hB[0], k) + sw * st.fwd; _gL[1] = lerp(_hA[1], _hB[1], k) + arc * 0.4 - dip * 0.6; _gL[2] = lerp(_hA[2], _hB[2], k) - arc - dip;
    if (st.item === 1) { FBW(_F, _gL[0], _gL[1] + 0.036, _gL[2], 0.012, 0, 0, 0.044, 0.021, 0.021, 0xe9e5d6); FBW(_F, _gL[0], _gL[1] + 0.036, _gL[2], -0.017, 0, 0, 0.014, 0.023, 0.023, 0xb48a3a); }
    else if (wn === 'pepperball') { if (st.item) { const ta = 1.9 * st.tilt, tz = Math.sin(ta), ty = Math.cos(ta); FBW(_F, _gL[0], _gL[1], _gL[2], 0, ty * 0.05, tz * 0.05, 0.032, 0.14, 0.032, 0xe8641c, 0, ta); FBW(_F, _gL[0], _gL[1], _gL[2], 0, ty * -0.026, tz * -0.026, 0.036, 0.014, 0.036, 0xf4f2ea, 0, ta); } }          // 一筒胡椒球：白色的底蓋；倒的時候筒口側向右邊的彈斗
    else if (st.item > 2) DLC.item(_F, wn, st.item, _gL);
    else if (st.item === 2) { const ca = -0.55, cc = Math.cos(ca), cs = Math.sin(ca); FBW(_F, _gL[0], _gL[1], _gL[2], 0.06 * cc, 0.06 * cs, 0.045, 0.11, 0.046, 0.046, 0xb4b8bd, ca); FBW(_F, _gL[0], _gL[1], _gL[2], 0.012 * cc, 0.012 * cs, 0.045, 0.016, 0.05, 0.05, 0x2a5fa8, ca); } }
  if (!two) { if (lItem) { _gL[0] = l0; _gL[1] = l1; _gL[2] = l2; } else { _gL[0] = _sL[0] + (fp ? 0.2 : 0.12 + a.swing * 0.2); _gL[1] = _sL[1] - 0.5; _gL[2] = _sL[2] - 0.05; if (busy) { _gL[0] = _gR[0] + 0.02; _gL[1] = _gR[1] - 0.1; _gL[2] = _gR[2] - 0.2; } } }
  /* 手臂：第一人稱用較幼、較長的手臂，貼近鏡頭時才不會變成兩大塊 */
  const cloth = a.cloth, fore = a.fore || cloth, glove = a.fore || a.glove, slv = a.camo ? POOL[a.camo] : undefined, L = fp ? 0.38 : 0.32, w1 = fp ? 0.088 : 0.13, w2 = fp ? 0.074 : 0.11, hw = fp ? 0.072 : 0.095, pull = (cls === 'bow' || cls === 'sling') ? st.draw : 0;
  let rk = 1;
  if (cls === 'bow') {
    /* 弓：手一直搭在弦上，拉的時候沿着箭的方向向後收，手肘向後（第三人稱抬到肩膀那麼高；第一人稱朝右下，前臂由畫面右下角退出去，不擋住前面） */
    const f = st.nk < 1 ? Math.sin(Math.PI * st.nk) : 0; if (st.nk < 1) bowHand(fp, st.nk, st.r);
    if (fp) { _t3[0] = -0.3 - pull * 0.3; _t3[1] = -0.85; _t3[2] = 0.75; rk = 0.82; } else { _t3[0] = -0.15 - pull * 0.95; _t3[1] = -1 + pull * 1.22 + f * 1.3; _t3[2] = 0.7 + f * 0.3; } }
  else if (fp && two && cls === 'sling') {
    /* 第一人稱的彈弓：手一直在皮兜上；手肘朝右下，前臂由畫面右下角退出去，不會橫過畫面 */
    if (st.nk < SLING.load) slingHand(true, st.nk); _t3[0] = -0.3 - pull * 0.2; _t3[1] = -0.9; _t3[2] = 0.7; rk = 0.8; }
  else if (cls === 'sling') {
    /* 第三人稱：拉到面頰旁邊，手肘抬起向後 */
    const lift = Math.max(pull, st.nk < 1 ? 1 - ease(clamp((st.nk - SLING.let) / 0.14, 0, 1)) : 0); if (st.nk < SLING.load) slingHand(false, st.nk); _t3[0] = -0.15 - lift * 0.95; _t3[1] = -1 + lift * 0.78; _t3[2] = 0.7; }
  else { _t3[0] = -0.15 - pull * 1.2; _t3[1] = lerp(-1, -0.6, st.elb) + pull * 1.1; _t3[2] = lerp(0.7, 1, st.elb); }          // elb：裝填時握槍那邊的手肘向外張，前臂不貼着槍托；負數＝收向下（筒類舉着裝填時）
  const up = !fp && cls === 'bow' ? pull : 0;                              /* 拉滿時上臂斜着向後收，看上去短一點 */
  ik2(_sR, _gR, L - 0.07 * up, L + 0.04 * up, _t3, _eR); SEG(_sR, _eR, w1 * rk, w1 * rk, cloth, slv); SEG(_eR, _gR, w2 * rk, w2 * rk, fore, slv); P(LOD.body, _gR[0], _gR[1], _gR[2], 0, 0, 0, 0, 0, 0, hw * rk, hw * rk, hw * rk, glove);      // 拉弓時手肘向後收
  if (fp && !a.fore) cuff(_eR, _gR, w2 * rk, 0x2c2f36);
  if (fp && cls === 'bow' && st.nk >= 1) for (let i = 0; i < 3; i++) FB(_F, bowNock(st.draw) - 0.002, BOW.y + 0.024 - i * 0.021 - (i ? 0.012 : 0), 0.01, 0.024, 0.018, 0.056, 0x22252b);          // 三隻手指勾着弦：一隻在箭的上面，兩隻在下面
  /* rk2：第三人稱裝填、左手離開了護木——手肘偏向前外側，前臂才不會橫穿身軀 */
  if (!(fp && !two && !lItem && !busy)) { const rk2 = fp || st.hA < 0 ? 0 : st.hA === 0 ? st.hk : st.hB === 0 ? 1 - st.hk : 1; _t3[0] = lerp(cls === 'tube' ? 0.7 : -0.15, 0.5, rk2); _t3[1] = lerp(-1, -0.75, rk2); _t3[2] = lerp(-0.7, -0.8, rk2); ik2(_sL, _gL, L, L, _t3, _eL); SEG(_sL, _eL, w1, w1, cloth, slv); SEG(_eL, _gL, w2, w2, fore, slv); P(LOD.body, _gL[0], _gL[1], _gL[2], 0, 0, 0, 0, 0, 0, hw, hw, hw, glove);
    if (a.fore) { /* 短袖：沒有袖口和臂章 */ } else if (fp) cuff(_eL, _gL, w2, 0x2c2f36);
    else if (!a.camo) { _t4[0] = lerp(_sL[0], _eL[0], 0.45); _t4[1] = lerp(_sL[1], _eL[1], 0.45); _t4[2] = lerp(_sL[2], _eL[2], 0.45); _t3[0] = lerp(_sL[0], _eL[0], 0.75); _t3[1] = lerp(_sL[1], _eL[1], 0.75); _t3[2] = lerp(_sL[2], _eL[2], 0.75); SEG(_t4, _t3, 0.15, 0.15, R.col); } }
}
/* 袖口：手腕處一圈較淺的顏色，讓前臂有層次 */
function cuff(e, h, w, hex) { _t4[0] = lerp(e[0], h[0], 0.8); _t4[1] = lerp(e[1], h[1], 0.8); _t4[2] = lerp(e[2], h[2], 0.8); _t3[0] = lerp(e[0], h[0], 0.9); _t3[1] = lerp(e[1], h[1], 0.9); _t3[2] = lerp(e[2], h[2], 0.9); SEG(_t4, _t3, w + 0.01, w + 0.01, hex); }
const _st = {}, _an = { ads: 0, aimK: 0, runK: 0, guard: 0, sx: 0, sy: 0, bx: 0, by: 0, swing: 0, cloth: 0, fore: 0, camo: '', glove: 0 };          // cloth＝衣袖，fore＝前臂和手（0＝長袖加手套），camo＝用哪一批迷彩布，glove＝手套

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
  const B = LOD.body, S = LOD.ball, pol = u.side === 'pol', R = ROLE[u.role], g = u.gear, tk = u.alive ? tripK(u) : 0, rise = tk > 0 && u.trip < CFG.TRIP.up, alive = u.alive && (tk <= 0 || rise), V = u.view || u;          // tk＝滑倒的程度（見 tripK）：跌下去、躺着的時候和被擊倒同一個姿勢，爬起來的時候先蹲後站
  const fk = u.alive ? tk : Math.min(1, u.deadT / 0.34), fall = fk * 1.5;
  const ck = alive ? Math.max(u.stK || 0, tk) : 0;                 // 蹲了多少：臀部放低、膝蓋彎曲、兩腳前後分開、上身前傾
  setRoot(V.x, u.y + 0.16 * fk, V.z, V.ang, fall);
  const sp = clamp(V.spd / 5, 0, 1.3), busy = u.busy > 0, air = alive && !u.onG, healing = alive && u.heal > 0;
  const W3 = u.look, K = garbOf(u), cloth = W3 ? 0xf0eee7 : K.cloth, legC = W3 ? W3.leg : K.leg, skin = W3 ? W3.skin : pol ? 0xd6a47c : SKINS[(u.id | 0) % 4], fore = W3 ? skin : K.fore, slv = W3 && W3.bare ? skin : cloth, cm = K.camo ? POOL[K.camo] : undefined, kit = K.kit;          // cm＝迷彩布；kit＝軍人身上和頭上的裝備（20XX）；W3＝北角的白衣人：白色短袖上衣、牛仔褲或深色長褲；bare＝背心和短褲。slv＝衣袖
  const ph = V.walk, crouch = Math.max(busy ? 0.34 : healing ? 0.2 : (u.guard ? 0.1 : 0), 0.42 * ck), bob = alive ? Math.abs(Math.sin(ph)) * Math.min(1, sp) * 0.035 : 0, py = 0.93 - crouch - bob;
  const bowK = alive && !busy && !healing && (u.cur || R.prim) === 'bow' ? ease(Math.max(u.aimK || 0, Math.min(1, (u.draw || 0) * 5))) : 0, tw = -1.05 * bowK - (alive && !busy && !healing && WCLASS[u.cur || R.prim] === 'tube' ? 0.45 : 0), tc = Math.cos(tw), ts = Math.sin(tw);          // 弓箭手瞄準時側身：左肩向前、右肩向後；扛着火箭筒的也側身，雙手才在胸前握得到握把
  const lean = !alive ? 0 : busy ? -0.5 : healing ? -0.3 : -(0.04 + Math.min(1.2, sp) * 0.12) - (u.guard ? 0.12 : 0) - 0.2 * ck;
  /* 腿：腳掌沿移動方向前後擺，抬腳時膝蓋自然彎曲 */
  if (!top) {
    let mx = 1, mz = 0; if (alive && V.spd > 0.3) { const va = Math.atan2(V.vz || 0, V.vx || 0) - V.ang; mx = Math.cos(va); mz = Math.sin(va); }
    const stride = alive ? Math.min(0.42, V.spd * 0.078) : 0, liftH = 0.16 * Math.min(1, V.spd / 3), open = 0.14 * bowK * (1 - Math.min(1, V.spd / 1.2));
    for (let s = -1; s <= 1; s += 2) { const f = ph + (s > 0 ? Math.PI : 0), sn = Math.sin(f), cs = Math.cos(f);
      _hip[0] = 0; _hip[1] = py; _hip[2] = s * 0.11; _ft[0] = sn * stride * mx + (busy ? 0.12 * s : 0) + s * 0.16 * ck - s * open; _ft[1] = 0.05 + (cs > 0 ? cs * liftH : 0); _ft[2] = s * 0.13 + sn * stride * mz;
      if (air) { _ft[0] = -0.12 + s * 0.14; _ft[1] = 0.22; } if (!alive) { const up = tk * (1 - tk) * 4; _ft[0] = 0.1 * s + 0.4 * up; _ft[1] = 0.05 + 0.3 * up; _ft[2] = s * 0.22; }          // 滑倒那一刻雙腳向前踢起
      _pl[0] = 1; _pl[1] = 0.1; _pl[2] = s * 0.12; ik2(_hip, _ft, 0.46, 0.46, _pl, _kn); SEG(_hip, _kn, 0.2, 0.19, legC, cm); if (W3 && W3.bare) SEG(_kn, _ft, 0.13, 0.13, skin); else SEG(_kn, _ft, 0.16, 0.16, legC, cm);
      if (W3 && W3.bare) { P(B, _ft[0] + 0.05, _ft[1] + 0.01, _ft[2], 0, 0, 0, 0, 0, 0, 0.24, 0.06, 0.11, skin); P(B, _ft[0] + 0.05, _ft[1] - 0.035, _ft[2], 0, 0, 0, 0, 0, 0, 0.28, 0.035, 0.13, 0x2a62c9); P(B, _ft[0] + 0.09, _ft[1] + 0.035, _ft[2], 0, 0, 0, 0, 0, 0, 0.05, 0.03, 0.12, 0x2a62c9); } else P(B, _ft[0] + 0.05, _ft[1] - 0.01, _ft[2], 0, 0, 0, 0, 0, 0, 0.27, 0.1, 0.13, K.boot || 0x0b0b0c); if (K.knee) P(B, _kn[0] + 0.06, _kn[1], _kn[2], 0, 0, 0, 0, 0, 0, 0.1, 0.17, 0.17, K.pad || 0x0d0e11); }
  }
  _tor.c = tc; _tor.s = ts; _tor.lc = Math.cos(lean); _tor.ls = Math.sin(lean); _tor.y = py; _tor.f = kit ? 0.235 : 0.2;
  const ty = py, T = (ox, oy, oz, sx, sy, sz, hex, mesh) => P(mesh || B, 0, ty, 0, 0, tw, lean, ox, oy, oz, sx, sy, sz, hex);
  T(0, 0.29, 0, W3 ? 0.26 * W3.w : 0.26, 0.6, W3 ? 0.44 * W3.w : 0.44, cloth, cm);
  if (kit) kit.body(u, T);
  else if (W3 && W3.bare) {          // 西瓜佬：背心（肩膀和胸口露出來）、短褲、背後的紅白藍膠袋，袋口露出兩個西瓜
    const w = W3.w; T(0, 0.55, 0, 0.262 * w, 0.1, 0.442 * w, skin); for (let q = -1; q <= 1; q += 2) T(0, 0.55, q * 0.12, 0.27 * w, 0.112, 0.075, cloth); T(0.07, 0.14, 0, 0.27, 0.24, 0.42, cloth); T(0, 0.0, 0, 0.275 * w, 0.1, 0.455 * w, legC);
    T(-0.27, 0.3, 0, 0.22, 0.44, 0.42, 0xe9ebee); for (let q = -1; q <= 1; q++) { T(-0.27, 0.3, q * 0.14 - 0.03, 0.226, 0.446, 0.035, 0x2f62b5); T(-0.27, 0.3, q * 0.14 + 0.025, 0.226, 0.446, 0.03, 0xc8323a); } for (let q = -1; q <= 1; q += 2) { T(-0.27, 0.55, q * 0.1, 0.2, 0.19, 0.19, 0xffffff, POOL.melon); T(0.0, 0.42, q * 0.16, 0.285 * w, 0.3, 0.03, 0x2f62b5); } }
  else if (W3) { T(0, 0.01, 0, 0.27 * W3.w, 0.07, 0.45 * W3.w, 0x2a231d); T(0.13 * W3.w, 0.33, 0, 0.012, 0.46, 0.035, 0xd8d5cb); if (W3.w > 1.1) T(0.07, 0.14, 0, 0.26, 0.24, 0.4, cloth); }
  else if (pol) { T(0, 0.02, 0, 0.29, 0.1, 0.48, 0x15181c); if (R.build) T(-0.19, 0.3, 0, 0.12, 0.34, 0.3, 0x2a62c9);          // 腰帶；工兵的藍色背囊
    if (g.vest > 0) { T(0.01, 0.35, 0, 0.31, 0.44, 0.47, 0x15181c); T(0.165, 0.42, 0, 0.03, 0.09, 0.3, K.knee ? 0x9aa2a8 : 0xe9e7df); }          // 防彈衣：打爛了，就露出裡面的制服
    else { T(0.132, 0.33, 0, 0.012, 0.46, 0.03, K.trim); for (let q = -1; q <= 1; q += 2) T(0.132, 0.42, q * 0.12, 0.012, 0.1, 0.11, K.trim); }
    if (K.ep !== undefined) { T(0.02, -0.055, 0.262, 0.13, 0.17, 0.05, 0x101216); T(0.03, 0.04, 0.262, 0.05, 0.05, 0.045, 0x3a2a1e); T(0.02, 0.015, -0.262, 0.1, 0.11, 0.05, 0x101216); T(0.148, 0.02, 0, 0.012, 0.06, 0.08, 0xb9bec4); T(0.142, 0.52, -0.13, 0.03, 0.07, 0.04, 0x15171a); T(0.12, 0.4, -0.2, 0.012, 0.22, 0.012, 0x15171a);          // 軍裝：右腰的槍套、左腰的手銬袋、腰帶扣、肩上的對講機咪
      if (R.sec === 'pepper' && u.cur !== 'pepper') { T(-0.09, -0.03, -0.262, 0.055, 0.17, 0.055, 0x17191d); T(-0.09, -0.08, -0.262, 0.06, 0.045, 0.06, 0xe8731c); } }          // 帶着胡椒噴霧的：不在手上的時候插在左腰
    if (K.ep !== undefined) for (let q = -1; q <= 1; q += 2) { T(0, 0.592, q * 0.108, 0.15, 0.024, 0.075, K.ep); for (let k = 0; k < K.pip; k++) T(k * 0.05 - 0.025, 0.607, q * 0.108, 0.024, 0.014, 0.024, 0xe6ebf0); }          // 肩章
    if (K.knee) { for (let q = -1; q <= 1; q++) T(0.175, 0.2, q * 0.14, 0.05, 0.12, 0.11, 0x262b31); T(-0.17, 0.4, 0.1, 0.07, 0.22, 0.1, 0x0f1114); for (let q = 0; q < 2; q++) { T(0.0 + q * 0.07, 0.0, 0.262, 0.042, 0.2, 0.042, 0xe8641c); T(0.0 + q * 0.07, -0.106, 0.262, 0.046, 0.016, 0.046, 0xf4f2ea); } } }          // 速龍：彈袋、對講機、腰間兩筒後備的胡椒球
  else { if (g.vest > 0) T(0.01, 0.35, 0, 0.3, 0.42, 0.47, 0x2b2e35); T(-0.2, 0.34, 0, 0.15, 0.4, 0.3, 0x24262c);
    if (R.prim === 'bow') { T(-0.2, 0.4, 0.195, 0.09, 0.44, 0.09, 0x5a3f22); T(-0.2, 0.6, 0.195, 0.1, 0.03, 0.1, 0x2b2018); T(-0.215, 0.68, 0.18, 0.014, 0.14, 0.03, 0xf4f2ea); T(-0.19, 0.67, 0.21, 0.03, 0.12, 0.014, 0xc8102e); T(-0.18, 0.66, 0.175, 0.014, 0.1, 0.03, 0xf4f2ea); } }          // 弓箭手：背囊右邊掛着箭筒
  if (R.x) xWear(u, R, T, false);
  const headC = kit ? kit.skin[u.id % kit.skin.length] : skin, hlim = RLIM * (1 - (u.stK || 0)), hp = alive ? clamp(lerp(u.pitch || 0, clamp(u.pitch || 0, -hlim, rlimUp(u.cur, u.stK || 0)), u.lvW || 0), -0.7, 0.7) * 0.5 : 0, hl = lean + hp;                 // 頭跟著瞄準方向點頭；裝填時槍收平了多少（u.lvW，drawHeld 上一幀記下），頭也跟着收
  const H = (ox, oy, oz, sx, sy, sz, hex, mesh) => { _pe.set(0, 0, hl, 'YXZ'); _pq.setFromEuler(_pe); _pv.set(ox, oy - 0.62, oz).applyQuaternion(_pq); P(mesh || B, -Math.sin(lean) * 0.62 + _pv.x, ty + Math.cos(lean) * 0.62 + _pv.y, _pv.z, 0, 0, hl, 0, 0, 0, sx, sy, sz, hex); };
  const near = B === POOL.soft, G = (k, c) => H(0.01, 0.76, 0, 1, 1, 1, c || 0xffffff, POOL[k]), tac = K.knee && !kit, spent = g.maskMax > 0 && !(g.mask > 0), gm = g.mask > 0 || spent;          // near＝近看，用 HEAD_GEO 的幾何；遠的只用幾塊顏色。gm＝戴着防毒面具；spent＝耐久用完了，仍然戴着，只是舊了、髒了
  H(0.01, 0.76, 0, 0.24, 0.27, 0.24, tac && !near ? 0x15181c : headC, S); T(0.005, 0.615, 0, 0.125, 0.13, 0.125, tac ? 0x15181c : headC);          // 頭和頸
  if (!W3 && !kit) { if (!near) H(-0.03, 0.8, 0, 0.262, 0.235, 0.258, tac ? 0x15181c : 0x17161a, S); else if (tac) G('hood'); else if (!pol) { G((u.id | 0) % 3 === 1 ? 'tail' : 'hair'); for (let q = -1; q <= 1; q += 2) H(0.008, 0.762, q * 0.121, 0.048, 0.066, 0.022, skin, S); } else if (!(g.helmet > 0)) G('hair'); }          // 頭髮和耳朵，前面露出臉；速龍戴頭套
  if (W3 && W3.hair) { if (W3.hair === 3) { H(-0.022, 0.84, 0, 0.27, 0.19, 0.265, W3.hairC, S); H(-0.022, 0.905, 0, 0.17, 0.05, 0.17, W3.hairC); } else H(-0.025, 0.83, 0, 0.26 + 0.03 * W3.hair, 0.18 + 0.03 * W3.hair, 0.26 + 0.03 * W3.hair, W3.hairC, S); }
  if (W3 && W3.bare) { H(0, 0.875, 0, 0.56, 0.05, 0.56, 0xd8bb72, S); H(-0.01, 0.93, 0, 0.29, 0.2, 0.29, 0xe4cb86, S); H(-0.01, 0.905, 0, 0.3, 0.045, 0.3, 0x8a4a2a, S); }          // 草帽
  if (W3 && W3.mask) { H(0.115, 0.7, 0, 0.055, 0.1, 0.17, 0xdfe9f1); H(0.02, 0.73, 0, 0.23, 0.012, 0.245, 0xf4f6f8); }          // 外科口罩
  if (kit) kit.head(u, H);
  if (kit) { /* 頭盔和面部已經畫好 */ }
  else if (W3) { H(0.125, 0.79, -0.045, 0.02, 0.02, 0.035, 0x1a1512); H(0.125, 0.79, 0.045, 0.02, 0.02, 0.035, 0x1a1512); }
  else if (near) {          // 警察的大面罩是裝在頭盔上的：頭盔打爆了，面罩一併消失（抗爭者的是獨立的護目鏡）
    if (pol && !gm) for (let q = -1; q <= 1; q += 2) { H(0.122, 0.785, q * 0.045, 0.02, 0.022, 0.036, 0x120e0b); H(0.122, 0.812, q * 0.046, 0.016, 0.009, 0.05, 0x1d1713); }          // 沒有戴面具的警察：眼睛和眉毛
    if (g.helmet > 0) { G(!pol ? 'hat' : tac ? 'tac' : 'helm'); if (pol && !tac) G('visor'); } if (gm) G(pol ? 'pmask' : 'hmask', spent ? 0x9a8f80 : 0); else if (!pol) G('bmask'); if (!pol) G('gog');
  } else {
    if (g.helmet > 0) { H(0, 0.855, 0, 0.31, 0.22, 0.3, pol ? K.hat : HAT_COLS[u.id % 8], S); if (!pol) H(0.07, 0.83, 0, 0.36, 0.03, 0.3, HAT_COLS[u.id % 8]); else if (!tac) H(-0.05, 0.74, 0, 0.2, 0.2, 0.28, 0x171c25); }
    if (!pol) H(0.125, 0.79, 0, 0.03, 0.065, 0.22, 0x9fd0e8); if (!gm) { if (!pol) H(0.113, 0.702, 0, 0.052, 0.112, 0.19, 0x1c1e22); } else { H(0.125, 0.74, 0, 0.06, 0.17, 0.17, pol ? 0x24282d : 0x3a3e44); if (pol) { for (let q = -1; q <= 1; q += 2) H(0.14, 0.775, q * 0.054, 0.04, 0.08, 0.08, 0x5d7d8c, S); } else for (let q = -1; q <= 1; q += 2) H(0.12, 0.7, q * 0.105, 0.05, 0.08, 0.05, spent ? 0x8f6a78 : 0xe85a9b); }
  }
  if (R.x) xWear(u, R, H, true);
  /* 手臂與武器 */
  const cx = -Math.sin(lean) * 0.5, cy = ty + Math.cos(lean) * 0.5;
  _sR[0] = cx * tc + 0.27 * ts; _sR[1] = cy; _sR[2] = 0.27 * tc - cx * ts; _sL[0] = cx * tc - 0.27 * ts; _sL[1] = cy; _sL[2] = -0.27 * tc - cx * ts;
  if (!alive) { _gR[0] = cx - 0.1; _gR[1] = cy + 0.05; _gR[2] = 0.75; _gL[0] = cx - 0.1; _gL[1] = cy + 0.05; _gL[2] = -0.75; _t3[0] = 0; _t3[1] = -1; _t3[2] = 0; ik2(_sR, _gR, 0.32, 0.32, _t3, _eR); SEG(_sR, _eR, 0.13, 0.13, slv, cm); SEG(_eR, _gR, 0.11, 0.11, fore || cloth, cm); ik2(_sL, _gL, 0.32, 0.32, _t3, _eL); SEG(_sL, _eL, 0.13, 0.13, slv, cm); SEG(_eL, _gL, 0.11, 0.11, fore || cloth, cm); return; }
  const a = _an; a.ads = u.aimK || 0; a.aimK = u.aimK || 0; a.runK = 0; a.guard = u.guardK || 0; a.sx = a.sy = a.bx = a.by = 0; a.swing = Math.sin(ph) * Math.min(1, sp) * 0.5; a.cloth = slv; a.fore = fore; a.camo = K.camo; a.glove = K.glove || 0x0e0f11;
  setAim(cx, cy, 0, clamp(u.pitch || 0, -1.1, 1.1) * (0.35 + 0.65 * a.ads));
  drawHeld(u, false, a);
}
/* 爆開的西瓜：地上一灘紅色的汁，四周是碎瓜肉和瓜籽。形狀只造一次，每一灘轉個方向就看不出是同一個 */
let MELON_GEO = null, RIND_GEO = null;
function melonMesh() {
  if (!MELON_GEO) { const b = new Batch(), r = mulberry(7319), gn = lin(0x2f7a33), rd = lin(0xd63a43), dk = lin(0x1d1513);
    for (let i = 0; i < 44; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 1.7, h = 0.02 + r() * 0.05; b.box(Math.cos(a) * d, h / 2 + 0.01, Math.sin(a) * d, 0.05 + r() * 0.1, h, 0.05 + r() * 0.08, r() * 3, i % 5 === 0 ? dk : i % 7 === 0 ? gn : rd); }
    const g = [], ix = [], n = 40; g.push(0, 0.04, 0); for (let i = 0; i < n; i++) { const a = i / n * TAU, d = 1.25 + (i % 5 === 0 ? 0.85 : i % 2 ? 0.1 : 0.45) * r(); g.push(Math.cos(a) * d, 0.04, Math.sin(a) * d); ix.push(0, 1 + (i + 1) % n, 1 + i); }          // 汁：邊緣長短不一，像濺出來的
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); q.setIndex(ix); MELON_GEO = [q, b.mesh(G3.mat.plain).geometry]; G3.mat.juice = new THREE.MeshBasicMaterial({ color: 0xe2606a, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }); }
  const m = new THREE.Group(), j = new THREE.Mesh(MELON_GEO[0], G3.mat.juice), c = new THREE.Mesh(MELON_GEO[1], G3.mat.plain); j.renderOrder = 3; c.receiveShadow = true; m.add(j, c); return m;
}
/* 一塊瓜皮：彎彎的一片，綠皮貼地、兩端翹起，上面一層白、一層吃剩的紅。做得比真的大，遠一點也看得見 */
function rindMesh() {
  if (!RIND_GEO) { const b = new Batch(), gn = lin(0x2f7a33), gl = lin(0x7fb04a), wh = lin(0xe6efd2), rd = lin(0xe0444d), dk = lin(0x1d1513), n = 7;
    for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) / ((n - 1) / 2), a = t * 0.95, x = Math.sin(a) * 0.4, y = (1 - Math.cos(a)) * 0.4, w = 0.3 * (1 - t * t * 0.62), q = 0.125, c = Math.cos(a), s = Math.sin(a), at = d => [x - s * d, y + c * d + 0.02];
      const put = (d, h, k, col) => { const p = at(d), X = c * q / 2, Y = s * q / 2, hx = -s * h, hy = c * h, z = w * k / 2, P = [[p[0] - X, p[1] - Y], [p[0] + X, p[1] + Y], [p[0] + X + hx, p[1] + Y + hy], [p[0] - X + hx, p[1] - Y + hy]];
        b.face([P[0][0], P[0][1], z], [P[1][0], P[1][1], z], [P[2][0], P[2][1], z], [P[3][0], P[3][1], z], col); b.face([P[1][0], P[1][1], -z], [P[0][0], P[0][1], -z], [P[3][0], P[3][1], -z], [P[2][0], P[2][1], -z], col);
        b.face([P[3][0], P[3][1], z], [P[2][0], P[2][1], z], [P[2][0], P[2][1], -z], [P[3][0], P[3][1], -z], col); b.face([P[0][0], P[0][1], -z], [P[1][0], P[1][1], -z], [P[1][0], P[1][1], z], [P[0][0], P[0][1], z], col);
        b.face([P[1][0], P[1][1], z], [P[1][0], P[1][1], -z], [P[2][0], P[2][1], -z], [P[2][0], P[2][1], z], col); b.face([P[0][0], P[0][1], -z], [P[0][0], P[0][1], z], [P[3][0], P[3][1], z], [P[3][0], P[3][1], -z], col); };
      put(0, 0.05, 1, i & 1 ? gl : gn); put(0.05, 0.02, 0.95, wh); put(0.07, 0.04, 0.84, rd); if (i % 2 === 0) { const p = at(0.113); for (const z of [-0.05, 0.06]) b.box(p[0], p[1], z, 0.03, 0.012, 0.018, 0, dk); } }
    RIND_GEO = b.mesh(G3.mat.plain).geometry; }
  const m = new THREE.Mesh(RIND_GEO, G3.mat.plain); m.castShadow = false; m.receiveShadow = true; return m;
}
const markK = d => clamp(d / 8, 0.3, 1);          // 標記的大小：離鏡頭 8 米以內逐漸縮小，站在身邊的隊友不會有一大塊東西擋住畫面
function drawMarker(u, hex, k) { const V = u.view || u, q = 0.16 * k; setRoot(V.x, u.y + 2.25, V.z, 0.785, 0.785); PB(0, 0, 0, q, q, q, hex); }

/* ---------- 車輛（Batch 建模，幾何快取） ---------- */
const VGEO = {};
function vehBatch(kind, burnt, col) {
  const b = new Batch(), rb = mulberry(kind.length * 31 + 7);
  const C = hex => { if (!burnt) return lin(hex); const c = lin(hex), l = (c[0] + c[1] + c[2]) / 3 * 0.13 + 0.012 + rb() * 0.012; return [l * 1.25, l * 1.05, l * 0.92]; };
  const bx = (x, y, z, sx, sy, sz, hex, top) => b.box(x, y, z, sx, sy, sz, 0, C(hex), top === undefined ? undefined : C(top));
  /* 車輪：十四邊形的輪胎，外側一塊輪圈，內側一塊制動鼓；r＝半徑，w＝闊，zw＝離車身中線多遠 */
  const disc = (x, y, z, r, s, c) => { for (let k = 0; k < 14; k += 2) { const p = i => [x + Math.cos(i / 14 * TAU) * r, y + Math.sin(i / 14 * TAU) * r, z], o = [x, y, z]; if (s > 0) b.face(o, p(k), p(k + 1), p(k + 2), c); else b.face(o, p(k + 2), p(k + 1), p(k), c); } };
  const wheels = (xs, zw, r, w) => { const t = C(0x17181b), h = burnt ? t : C(0x9aa0a4), d = C(0x2a2d31); for (const x of xs) for (const s of [-1, 1]) { const z0 = s * zw - w / 2, z1 = s * zw + w / 2; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, e = (k + 1) / 14 * TAU, p = (q, z) => [x + Math.cos(q) * r, r + Math.sin(q) * r, z]; b.face(p(a, z0), p(e, z0), p(e, z1), p(a, z1), t); }
      const f = s * (zw + w / 2); disc(x, r, f, r, s, t); disc(x, r, f + s * 0.006, r * 0.62, s, h); disc(x, r, f + s * 0.012, r * 0.2, s, d); const g = s * (zw - w / 2); disc(x, r, g, r, -s, t); disc(x, r, g - s * 0.006, r * 0.6, -s, d); } };
  /* 上窄下闊的一截：y0 至 y1，底面 xa–xb、半闊 z，頂面 xc–xd、半闊 zt */
  const taper = (y0, y1, xa, xb, z, xc, xd, zt, hex, top) => { const c = C(hex), f = (p, q, u, v, k) => b.face(p, q, u, v, k || c); f([xa, y0, z], [xb, y0, z], [xd, y1, zt], [xc, y1, zt]); f([xb, y0, -z], [xa, y0, -z], [xc, y1, -zt], [xd, y1, -zt]); f([xb, y0, z], [xb, y0, -z], [xd, y1, -zt], [xd, y1, zt]); f([xa, y0, -z], [xa, y0, z], [xc, y1, zt], [xc, y1, -zt]); f([xc, y1, zt], [xd, y1, zt], [xd, y1, -zt], [xc, y1, -zt], top === undefined ? c : C(top)); };
  const post = (x0, y0, z0, x1, y1, z1, w, hex) => { for (const s of [-1, 1]) b.beam([x0, y0, s * z0], [x1, y1, s * z1], w, w, C(hex)); };
  if (kind === 'taxi') {
    taper(0.3, 0.72, -2.28, 2.28, 0.86, -2.32, 2.32, 0.9, 0xc8102e); taper(0.72, 0.97, -2.32, 2.32, 0.9, -2.2, 2.12, 0.82, 0xc8102e); taper(0.97, 1.42, -1.72, 1.42, 0.8, -1.22, 0.72, 0.68, 0x1f2a33); taper(1.42, 1.5, -1.26, 0.76, 0.7, -1.16, 0.62, 0.62, 0xc9ccd0, 0xd9dcdf);
    post(1.42, 0.97, 0.81, 0.72, 1.44, 0.69, 0.07, 0xc9ccd0); post(-1.72, 0.97, 0.81, -1.22, 1.44, 0.69, 0.09, 0xc9ccd0); post(-0.2, 0.97, 0.815, -0.2, 1.44, 0.69, 0.08, 0xc9ccd0); for (const s of [-1, 1]) { bx(0.1, 0.8, s * 0.885, 0.16, 0.03, 0.03, 0xd9dcdf); bx(-1.0, 0.8, s * 0.885, 0.16, 0.03, 0.03, 0xd9dcdf); bx(1.12, 1.02, s * 0.95, 0.12, 0.12, 0.16, 0xc8102e); }
    bx(-0.1, 1.53, 0, 0.26, 0.11, 0.5, 0xf4f2ea); bx(2.31, 0.48, 0, 0.1, 0.22, 1.8, 0x2a2c30); bx(-2.31, 0.48, 0, 0.1, 0.22, 1.8, 0x2a2c30);
    bx(2.31, 0.76, 0.62, 0.04, 0.14, 0.34, 0xf7f3d8); bx(2.31, 0.76, -0.62, 0.04, 0.14, 0.34, 0xf7f3d8); bx(-2.31, 0.78, 0.66, 0.04, 0.14, 0.3, 0xa0201a); bx(-2.31, 0.78, -0.66, 0.04, 0.14, 0.3, 0xa0201a);
    bx(2.31, 0.62, 0, 0.03, 0.12, 0.5, 0xf4f2ea); wheels([1.45, -1.45], 0.8, 0.33, 0.22);
  } else if (kind === 'minibus') {              // 紅色小巴：奶白車身、紅色車頂和裙邊，車頭上方一個白色的路線牌，擋風玻璃後面插着紅、白兩塊膠牌
    const cr = 0xf1e5bd, rd = 0xc8102e, gl = 0x27323b;
    taper(0.4, 1.7, -3.25, 3.28, 1.0, -3.25, 3.2, 1.0, cr); bx(0, 0.55, 0, 6.54, 0.18, 2.03, rd); taper(1.7, 2.31, -3.2, 3.2, 0.98, -3.12, 2.98, 0.94, gl); taper(2.31, 2.56, -3.22, 3.14, 1.0, -3.2, 3.08, 0.98, rd); taper(2.56, 2.7, -3.2, 3.08, 0.98, -3.0, 2.8, 0.82, rd, 0xb50e28); post(3.19, 1.7, 0.96, 3.0, 2.33, 0.93, 0.09, cr);
    for (const s of [-1, 1]) { for (const x of [2.2, 1.0, -0.2, -1.4, -2.6]) bx(x, 2.0, s * 0.975, 0.1, 0.62, 0.03, cr); bx(-2.2, 1.3, s * 1.005, 0.5, 0.22, 0.02, 0xf4f2ea); bx(3.0, 1.9, s * 1.12, 0.08, 0.3, 0.16, 0x2a2c30);
      bx(3.27, 0.95, s * 0.7, 0.04, 0.18, 0.36, 0xf7f3d8); bx(-3.27, 1.0, s * 0.78, 0.04, 0.3, 0.2, 0xa0201a); }
    bx(1.9, 1.15, -1.01, 0.95, 1.5, 0.02, 0xe3d6ab); bx(1.9, 1.75, -1.015, 0.8, 0.5, 0.02, gl);
    bx(3.1, 2.48, 0, 0.14, 0.28, 1.5, 0xf4f2ea); bx(3.18, 2.48, 0, 0.02, 0.16, 1.1, rd); bx(3.21, 1.8, 0.45, 0.02, 0.16, 0.5, 0xd41f2c); bx(3.21, 1.8, -0.3, 0.02, 0.16, 0.36, 0xf4f2ea);
    bx(3.3, 0.52, 0, 0.12, 0.26, 2.0, 0x2a2c30); bx(-3.3, 0.52, 0, 0.12, 0.26, 2.0, 0x2a2c30); bx(-3.2, 2.0, 0, 0.06, 0.55, 1.5, 0x1f2a33); bx(-1.0, 2.72, 0, 1.0, 0.08, 0.8, 0xb50e28); wheels([2.1, -1.9], 0.9, 0.4, 0.26);
  } else if (kind === 'van') {
    taper(0.45, 2.3, -2.9, 2.2, 1.0, -2.9, 2.2, 1.0, 0xf1f0ea); taper(2.3, 2.55, -2.9, 2.2, 1.0, -2.8, 1.75, 0.88, 0xf1f0ea, 0xe2e1da); taper(0.45, 1.5, 2.2, 2.93, 0.98, 2.2, 2.72, 0.95, 0xf1f0ea); taper(1.5, 2.34, 2.2, 2.72, 0.93, 1.9, 2.2, 0.86, 0x1f2a33); post(2.72, 1.5, 0.93, 2.2, 2.36, 0.87, 0.08, 0xf1f0ea);
    bx(-0.35, 1.22, 0, 5.12, 0.2, 2.03, 0xc8102e); bx(-0.35, 1.44, 0, 5.12, 0.14, 2.03, 0x1d4fa8);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { bx(1.25 - k * 1.2, 2.0, s * 1.005, 0.95, 0.55, 0.02, 0x27323b); bx(1.25 - k * 1.2, 2.0, s * 1.02, 0.95, 0.03, 0.02, 0x8f9498); bx(1.25 - k * 1.2, 2.0, s * 1.02, 0.03, 0.55, 0.02, 0x8f9498); }
    bx(1.4, 2.62, 0, 0.3, 0.14, 1.3, 0x2a62e0); bx(2.95, 0.55, 0, 0.12, 0.3, 2.0, 0x2a2c30); bx(-2.92, 0.55, 0, 0.1, 0.3, 2.0, 0x2a2c30);
    bx(2.93, 0.95, 0.72, 0.04, 0.18, 0.36, 0xf7f3d8); bx(2.93, 0.95, -0.72, 0.04, 0.18, 0.36, 0xf7f3d8); bx(-0.9, 2.62, 0, 0.9, 0.12, 0.9, 0x8f9498); wheels([1.85, -1.75], 0.9, 0.4, 0.26);
  } else if (kind === 'armour') {
    bx(-0.5, 1.95, 0, 4.4, 1.9, 2.36, 0x1b2a44, 0x16233a); bx(2.15, 1.55, 0, 1.3, 1.5, 2.3, 0x1b2a44); bx(2.3, 2.45, 0, 0.9, 0.5, 2.0, 0x1b2a44);
    bx(2.76, 2.42, 0, 0.03, 0.34, 1.7, 0x27323b); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) bx(0.9 - k * 1.3, 2.4, s * 1.19, 0.6, 0.3, 0.02, 0x27323b);
    bx(3.0, 1.0, 0, 0.25, 0.7, 2.4, 0x0f1114); bx(3.12, 1.5, 0, 0.06, 0.5, 1.9, 0x0f1114); bx(-0.6, 3.0, 0, 1.1, 0.25, 1.1, 0x16233a); bx(-0.6, 3.2, 0, 0.8, 0.2, 0.8, 0x0f1114);
    bx(1.7, 2.98, 0.6, 0.2, 0.16, 0.3, 0x2a62e0); bx(1.7, 2.98, -0.6, 0.2, 0.16, 0.3, 0x2a62e0); bx(-0.5, 0.95, 0, 4.2, 0.3, 2.0, 0x0f1114); wheels([1.9, -1.85], 1.02, 0.56, 0.36);
  } else if (DLC.veh[kind]) DLC.veh[kind](bx, wheels, b, C, burnt, col);
  else {                                      // 水炮車
    bx(-1.1, 2.1, 0, 6.6, 2.4, 2.6, 0xf1f0ea, 0xe2e1da); bx(3.4, 1.9, 0, 2.2, 2.6, 2.56, 0xf1f0ea); bx(4.52, 2.4, 0, 0.03, 0.9, 2.2, 0x1f2a33);
    bx(-1.1, 1.5, 0, 6.62, 0.26, 2.63, 0x1d4fa8); bx(-1.1, 1.22, 0, 6.62, 0.16, 2.63, 0xc8102e); bx(4.7, 1.0, 0, 0.3, 1.0, 2.7, 0x0f1114); bx(4.86, 1.9, 0, 0.05, 1.5, 2.5, 0x2a2c30);
    bx(3.3, 3.34, 0, 0.9, 0.08, 0.9, 0x2a2c30);                                          // 車頂的炮座；炮塔是另一件（makeJetGun），會轉
    bx(2.6, 3.32, 0, 0.3, 0.16, 1.5, 0x2a62e0); bx(-1.1, 0.95, 0, 6.4, 0.3, 2.3, 0x0f1114); wheels([3.3], 1.13, 0.56, 0.36); wheels([-2.4, -3.6], 1.1, 0.56, 0.36);          // 前輪比駕駛室的側面凸出一點：平齊的話兩塊面會互相閃爍
  }
  return b;
}
function makeVehicleMesh(kind, burnt, col) {          // col：車身顏色（20XX 街上的私家車）
  const key = kind + (burnt ? '_b' : '') + (col === undefined ? '' : '#' + col); if (!VGEO[key]) VGEO[key] = vehBatch(kind, burnt, col).mesh(G3.mat.plain).geometry;
  const m = new THREE.Mesh(VGEO[key], G3.mat.plain); m.castShadow = false; m.receiveShadow = true; return m;
}
/* ---------- 車廂：第一人稱開車時看見的東西 ----------
   CAB[車種]：eye＝司機眼睛的位置（車身座標），wheel＝方向盤 [x, y, z, 半徑, 傾角]，dial＝儀表 [x, y, z, 闊, 高, 後仰]，build＝車廂的幾何。
   開車時整部車換成車廂的幾何（由車外看不到，因為只有自己開車、又用第一人稱的時候才換）。沒有列出的車，沒有第一人稱 */
const CAB = {
  taxi: { eye: [-0.02, 1.2, 0.38], wheel: [0.6, 0.91, 0.38, 0.185, 0.45], dial: [0.84, 1.0, 0.38, 0.34, 0.13, 0.35], build(b, C, k) {
    k.room({ scr: [1.4, 0.97, 0.72, 1.43, 0.8, 0.68], dash: 0.62, back: -1.0, sill: 0.96, floor: 0.32, posts: [-0.2], trim: 0x25272c, skin: 0xc9ccd0, roof: 0x9a968c, door: 0x33353a }); k.hood([[1.38, 0.97], [1.9, 0.955], [2.24, 0.9], [2.34, 0.72]], 0.84, 0xc8102e); k.mirrors(1.12, 1.04, 0.96, 0xc8102e, 0.1, 0.17);
    b.box(0.98, 1.05, -0.06, 0.1, 0.1, 0.22, 0, C(0x15161a)); b.box(0.927, 1.055, -0.06, 0.006, 0.06, 0.18, 0, C(0x2a0705)); for (const [z, w] of [[-0.12, 0.02], [-0.09, 0.03], [-0.045, 0.03], [0, 0.03]]) b.box(0.922, 1.055, z, 0.004, 0.036, w, 0, C(0xff4a30));          // 咪錶
    for (const [z, h] of [[0.12, 0.03], [-0.24, 0.02], [-0.36, 0.0]]) { b.box(0.98, 1.06 + h, z, 0.012, 0.15, 0.078, 0, C(0x0c0d10)); b.box(0.973, 1.06 + h, z, 0.004, 0.132, 0.066, 0, C(z > 0 ? 0x6fb4e8 : z < -0.3 ? 0xf1e7c8 : 0x7bd08a)); b.beam([0.99, 0.98, z], [0.99, 1.0 + h, z], 0.012, 0.012, C(0x3a3c40)); }          // 一排用來接單的電話
    b.box(0.7, 1.34, 0, 0.02, 0.06, 0.24, 0, C(0x17181b)); b.box(0.688, 1.34, 0, 0.004, 0.05, 0.22, 0, C(0x8fa4b2)); } },
  minibus: { eye: [2.28, 2.06, 0.46], wheel: [2.8, 1.66, 0.46, 0.225, 1.02], dial: [3.0, 1.72, 0.46, 0.4, 0.15, 0.5], led: [2.92, 2.4, -0.28, 0.34, 0.12], build(b, C, k) {
    k.room({ scr: [3.18, 1.66, 2.98, 2.34, 0.96, 0.92], dash: 0.5, back: 0.6, sill: 1.66, floor: 0.6, posts: [2.2, 1.4], trim: 0x4a4a46, skin: 0xe6d9b0, roof: 0xd8d2bd, door: 0xcfc39c }); k.mirrors(3.12, 1.92, 1.14, 0x2a2c30, 0.3, 0.17);
    b.box(3.06, 1.74, 0.0, 0.01, 0.13, 0.42, 0, C(0xd41f2c)); b.box(3.06, 1.74, -0.52, 0.01, 0.13, 0.32, 0, C(0xf4f2ea)); b.box(2.97, 2.4, -0.28, 0.1, 0.16, 0.42, 0, C(0x101114));          // 擋風玻璃後的兩塊膠牌、車頂的車速顯示器
    b.box(2.72, 1.44, 0.0, 0.34, 0.3, 0.3, 0, C(0x35363a)); b.box(2.72, 1.6, 0.0, 0.26, 0.02, 0.24, 0, C(0xb9bcc0)); for (const z of [-0.06, 0.04]) b.box(2.72, 1.62, z, 0.09, 0.02, 0.05, 0, C(0xd8b24a)); } },          // 錢箱
  van: { eye: [1.42, 1.98, 0.48], wheel: [2.0, 1.56, 0.48, 0.215, 0.72], dial: [2.22, 1.62, 0.48, 0.38, 0.14, 0.42], build(b, C, k) {
    k.room({ scr: [2.7, 1.5, 2.2, 2.33, 0.93, 0.87], dash: 0.6, back: 0.4, sill: 1.52, floor: 0.6, posts: [1.2], trim: 0x2b2d32, skin: 0xe4e3dc, roof: 0xcfcec7, door: 0x55585d }); k.hood([[2.7, 1.5], [2.84, 1.42], [2.93, 1.2]], 0.94, 0xf1f0ea); k.mirrors(2.46, 1.72, 1.12, 0x2a2c30, 0.3, 0.17); k.radio(2.3, 1.56, 0); } },
  armour: { eye: [1.86, 2.5, 0.48], wheel: [2.3, 2.06, 0.48, 0.215, 1.0], dial: [2.5, 2.13, 0.48, 0.38, 0.14, 0.5], build(b, C, k) {
    k.room({ scr: [2.76, 2.1, 2.7, 2.72, 0.94, 0.92], dash: 0.42, back: 1.0, sill: 2.1, floor: 1.0, posts: [1.9], trim: 0x24272c, skin: 0x1b2a44, roof: 0x3a414b, door: 0x2a323e, post: 0.12, mid: 0.12 }); k.hood([[2.8, 1.98], [3.1, 1.94], [3.16, 1.6]], 1.1, 0x1b2a44); k.mirrors(2.7, 2.26, 1.3, 0x0f1114, 0.3, 0.18); k.radio(2.46, 2.1, 0); } },
  cannon: { eye: [3.55, 2.5, 0.56], wheel: [4.06, 2.02, 0.56, 0.24, 1.08], dial: [4.28, 2.08, 0.56, 0.42, 0.15, 0.5], build(b, C, k) {
    k.room({ scr: [4.5, 1.98, 4.5, 2.9, 1.18, 1.16], dash: 0.55, back: 2.5, sill: 1.98, floor: 1.0, posts: [3.6], trim: 0x2b2d32, skin: 0xe4e3dc, roof: 0xcfcec7, door: 0x4a4d52 }); k.mirrors(4.42, 2.3, 1.42, 0x15161a, 0.44, 0.2); k.radio(4.2, 2.03, -0.1);
    b.box(4.2, 2.18, -0.45, 0.05, 0.24, 0.36, 0, C(0x101114)); b.box(4.172, 2.18, -0.45, 0.004, 0.2, 0.32, 0, C(0x35566a)); b.box(4.169, 2.13, -0.45, 0.004, 0.1, 0.32, 0, C(0x5d666c)); b.box(4.166, 2.16, -0.45, 0.004, 0.004, 0.1, 0, C(0xd8e8c8)); b.box(4.166, 2.16, -0.45, 0.004, 0.07, 0.004, 0, C(0xd8e8c8));          // 水炮的瞄準屏幕
    b.rod([3.95, 1.86, 0.02], [3.93, 2.04, 0.02], 0.018, 8, C(0x15161a), 0.026); b.box(3.96, 1.84, 0.02, 0.16, 0.05, 0.16, 0, C(0x1c1e22)); } }
};
/* 車廂各部分的砌法。room：儀表板、窗框、車門、車頂、後壁；scr＝擋風玻璃 [底 x, 底 y, 頂 x, 頂 y, 底半闊, 頂半闊] */
function cabKit(b, C) {
  let S = null; const slab = (P, z0, z1, c) => { for (let i = 0; i + 1 < P.length; i++) { const p = P[i], q = P[i + 1]; b.face([p[0], p[1], z0], [p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z0], c); b.face([p[0], p[1], z1], [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], c); } };
  return {
    room(o) {
      S = o.scr; const [x0, y0, x1, y1, z0, z1] = S, t = C(o.trim), t2 = C(shadeHex(o.trim, 1.35)), t3 = C(shadeHex(o.trim, 0.7)), sk = C(o.skin), w = o.post || 0.065, d = o.dash;
      slab([[x0, y0], [x0 - d * 0.35, y0 + 0.012]], -z0, z0, t2); slab([[x0 - d * 0.35, y0 + 0.012], [x0 - d * 0.8, y0 - 0.02]], -z0, z0, t); slab([[x0 - d * 0.8, y0 - 0.02], [x0 - d, y0 - 0.09]], -z0, z0, t2); slab([[x0 - d, y0 - 0.09], [x0 - d * 0.86, y0 - 0.36], [x0 - d * 0.5, o.floor]], -z0, z0, t3);          // 儀表板：頂面、前緣、向下收的一面
      for (let k = -2; k <= 2; k++) if (Math.abs(k * z0 * 0.36 - (S.wz || 0.4)) > 0.2) b.box(x0 - d * 0.985, y0 - 0.12, k * z0 * 0.36, 0.02, 0.05, z0 * 0.2, 0, t3);          // 冷氣出風口
      for (const s of [-1, 1]) { b.beam([x0, y0 - 0.02, s * z0], [x1, y1 + 0.02, s * z1], w, w, sk); b.beam([x1, y1, s * z1], [o.back, y1, s * z1], w * 0.9, w * 0.9, sk); b.box((x0 + o.back) / 2, (o.sill + o.floor) / 2, s * (z0 + 0.01), x0 - o.back, o.sill - o.floor, 0.05, 0, C(o.door)); b.box((x0 + o.back) / 2, o.sill, s * (z0 - 0.02), x0 - o.back, 0.04, 0.09, 0, t); for (const x of o.posts) b.beam([x, o.sill, s * z0], [x - 0.04, y1, s * z1], w * 1.3, w, sk);
        b.box((x0 + o.back) / 2 - 0.1, o.sill - 0.18, s * (z0 - 0.045), 0.5, 0.05, 0.06, 0, t3); }          // 窗柱、車頂邊、車門、窗台、扶手
      b.box(x1 - 0.02, y1 + 0.02, 0, 0.1, 0.07, z1 * 2, 0, sk); b.box((x1 + o.back) / 2, y1 + 0.05, 0, x1 - o.back + 0.1, 0.03, z1 * 2 + 0.08, 0, C(o.roof)); b.box(o.back, (o.floor + y1) / 2, 0, 0.05, y1 - o.floor, z0 * 2, 0, C(0x2c2e33)); b.box((x0 + o.back) / 2, o.floor, 0, x0 - o.back, 0.04, z0 * 2, 0, t3); if (o.mid) b.beam([x0, y0, 0], [x1, y1, 0], o.mid, 0.05, sk);
      for (const z of [-0.42 * z0, 0.42 * z0]) b.box(x1 - 0.16, y1 - 0.01, z, 0.24, 0.02, z0 * 0.6, 0, C(shadeHex(o.roof, 0.86)));          // 遮陽板
      b.beam([x0 + 0.02, y0 + 0.03, 0.1], [x0 + 0.02, y0 + 0.06, z0 * 0.86], 0.016, 0.016, C(0x0c0d0f)); b.beam([x0 + 0.02, y0 + 0.03, -z0 * 0.7], [x0 + 0.02, y0 + 0.06, 0.02], 0.016, 0.016, C(0x0c0d0f)); },          // 水撥
    hood(P, z, hex) { const c = C(hex), c2 = C(shadeHex(hex, 1.12)); for (let i = 0; i + 1 < P.length; i++) { slab([P[i], P[i + 1]], -z * (1 - i * 0.02), z * (1 - i * 0.02), i ? c : c2); } for (const s of [-1, 1]) b.beam([P[0][0], P[0][1] + 0.012, s * z * 0.62], [P[P.length - 2][0], P[P.length - 2][1] + 0.012, s * z * 0.56], 0.025, 0.02, c); },
    mirrors(x, y, z, hex, h, w) { for (const s of [-1, 1]) { b.box(x, y + h * 0.4, s * z, 0.09, h, w, 0, C(hex)); b.box(x - 0.048, y + h * 0.4, s * z, 0.004, h * 0.86, w * 0.84, 0, C(0x9fb4c2)); b.beam([x, y, s * (z - w * 0.3)], [x, y - 0.08, s * (z - w)], 0.03, 0.03, C(0x1c1e22)); } },
    radio(x, y, z) { b.box(x, y + 0.03, z, 0.14, 0.1, 0.26, 0, C(0x15161a)); b.box(x - 0.072, y + 0.045, z - 0.03, 0.004, 0.04, 0.12, 0, C(0x9fd68a)); for (let k = 0; k < 3; k++) b.box(x - 0.073, y + 0.012, z - 0.08 + k * 0.05, 0.004, 0.014, 0.03, 0, C(0x5b6066)); b.rod([x - 0.1, y - 0.03, z + 0.17], [x - 0.07, y + 0.07, z + 0.17], 0.02, 8, C(0x1c1e22)); }          // 對講機和咪
  };
}
const shadeHex = (h, k) => (Math.min(255, (h >> 16) * k) << 16) | (Math.min(255, (h >> 8 & 255) * k) << 8) | Math.min(255, (h & 255) * k);
/* 玩家坐進一部車、換到第一人稱：回傳車廂那一組物件（方向盤、儀表各自會動）。每種車只建一次 */
const CABS = {};
function cabOf(kind) {
  if (CABS[kind]) return CABS[kind]; const D = CAB[kind]; if (!D) return null; const g = new THREE.Group(), b = new Batch(); D.build(b, lin, cabKit(b, lin)); const body = b.mesh(G3.mat.plain); g.add(body); const o = CABS[kind] = { D, g, wheel: null, dial: null, led: null };
  if (D.wheel) { const [x, y, z, r, t] = D.wheel, w = new THREE.Group(), q = new Batch(), k = lin(0x16171a), k2 = lin(0x2b2d32), n = 28; for (let i = 0; i < n; i++) { const a = i / n * TAU, e = (i + 1) / n * TAU; q.rod([0, Math.cos(a) * r, Math.sin(a) * r], [0, Math.cos(e) * r, Math.sin(e) * r], 0.0165, 7, k); }
    for (const a of [1.5708, -1.5708, Math.PI]) q.beam([0.012, 0, 0], [0.002, Math.cos(a) * r, Math.sin(a) * r], 0.03, 0.014, k2); q.rod([0.03, 0, 0], [-0.014, 0, 0], r * 0.3, 14, k2, r * 0.27, k); q.rod([0.36, 0, 0], [0.02, 0, 0], 0.03, 8, k);
    const m = new THREE.Mesh(q.geo(), G3.mat.plain); w.add(m); w.position.set(x, y, z); w.rotation.z = -t; o.wheel = m; g.add(w); }
  const screen = (x, y, z, w, h, lean, W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); m.rotation.set(0, -Math.PI / 2, 0); const q = new THREE.Group(); q.add(m); q.position.set(x, y, z); q.rotation.z = -lean; g.add(q); return { c: c.getContext('2d'), W, H, tx, last: -1 }; };
  if (D.dial) o.dial = screen(...D.dial, 256, 96); if (D.led) o.led = screen(...D.led, 0, 128, 44); return o;
}
/* 儀表：左邊車速（指針和數字），右邊車身還剩多少耐久 */
function cabDial(q, sp, hp) {
  const key = Math.round(sp) * 1000 + Math.round(hp * 100); if (q.last === key) return; q.last = key; const g = q.c, W = q.W, H = q.H; g.fillStyle = '#0b0d10'; g.fillRect(0, 0, W, H);
  const dial = (x, k, col, txt, sub) => { const y = H * 0.56, r = H * 0.4; g.lineWidth = 3; g.strokeStyle = '#39414a'; g.beginPath(); g.arc(x, y, r, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.8 + 1.4 * i / 8); g.strokeStyle = '#c9d2da'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
    const a = Math.PI * (0.8 + 1.4 * clamp(k, 0, 1)); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.stroke(); g.fillStyle = '#e8edf2'; g.font = '700 18px sans-serif'; g.textAlign = 'center'; g.fillText(txt, x, y + r * 0.66); g.fillStyle = '#8b96a1'; g.font = '10px sans-serif'; g.fillText(sub, x, y + r * 0.98); };
  dial(W * 0.27, sp / 90, '#ff5a3c', '' + Math.round(sp), 'km/h'); dial(W * 0.73, hp, hp < 0.3 ? '#ff3b30' : '#7bd08a', Math.round(hp * 100) + '%', 'BODY'); q.tx.needsUpdate = true;
}
function cabLed(q, sp) { const k = Math.round(sp); if (q.last === k) return; q.last = k; const g = q.c; g.fillStyle = '#120405'; g.fillRect(0, 0, q.W, q.H); g.fillStyle = '#ff3a24'; g.font = '700 34px monospace'; g.textAlign = 'right'; g.fillText('' + k, 74, 34); g.font = '700 16px monospace'; g.textAlign = 'left'; g.fillText('km/h', 80, 32); q.tx.needsUpdate = true; }
/* 水炮的炮塔：座在駕駛室頂。外層跟着水平方向轉，裡面的炮管（children[0]）俯仰。幾何和車身一樣只建一次。
   JGUN：炮管的轉軸在車身座標的 (x, y)，炮口離轉軸 l 米——水由那裡射出來（見 20_game.js 的 jetTick） */
const JGUN = { x: 3.3, y: 3.8, l: 1.7 };
function makeJetGun() {
  if (!VGEO.jetBase) { const base = new Batch(), tube = new Batch(), dk = lin(0x15161a);
    base.box(0, 0.16, 0, 0.5, 0.32, 0.5, 0, dk); base.box(0, 0.36, 0.26, 0.16, 0.3, 0.06, 0, dk); base.box(0, 0.36, -0.26, 0.16, 0.3, 0.06, 0, dk);
    tube.box(0.75, 0, 0, 1.7, 0.16, 0.16, 0, dk); tube.box(1.62, 0, 0, 0.14, 0.2, 0.2, 0, lin(0x8f9498)); tube.box(-0.05, 0, 0, 0.3, 0.26, 0.3, 0, lin(0x26282d));
    VGEO.jetBase = base.mesh(G3.mat.plain).geometry; VGEO.jetTube = tube.mesh(G3.mat.plain).geometry; }
  const g = new THREE.Group(), t = new THREE.Mesh(VGEO.jetTube, G3.mat.plain); t.position.set(0, 0.42, 0); g.add(t); g.add(new THREE.Mesh(VGEO.jetBase, G3.mat.plain)); g.position.set(JGUN.x, JGUN.y - 0.42, 0); return g;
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
/* ---------- 圖鑑用的裝備模型：放在原點，正面朝 +X ---------- */
/* 防彈衣：一個圓身的殼（領口和兩邊袖窿挖低），兩條肩帶由胸前跨到背後，一圈圈織帶、彈匣袋、兩側的扣。
   C＝[衣身, 深色, 淺色]；n＝胸前幾個彈匣袋；tag＝胸前標牌的顏色（0＝沒有）；back＝背後也有一塊。vestAt(角度, 高度, 向外多少)＝衣身表面的一點 */
const vestAt = (a, y, o) => { const c = Math.cos(a), s = Math.sin(a), k = 0.014 * Math.sin(clamp(y / 0.42, 0, 1) * Math.PI); return [Math.sign(c) * (0.116 + k + o) * Math.pow(Math.abs(c), 0.6), y, Math.sign(s) * (0.204 + k * 0.5 + o) * Math.pow(Math.abs(s), 0.8)]; };
function vestGeo(b, C, n, tag, back) {
  const [d, d2, d3] = C.map(lin), top = a => { const s = Math.abs(Math.sin(a)); return lerp(lerp(Math.cos(a) > 0 ? 0.37 : 0.415, 0.47, sstep(s, 0.16, 0.36)), 0.275, sstep(s, 0.7, 0.95)); }, band = (a0, a1, y0, y1, o, c, m) => b.surf(m || 14, 1, (u, v) => vestAt(lerp(a0, a1, u), lerp(y0, y1, v), o), c);
  b.surf(72, 7, (u, v) => vestAt(u * TAU, v * top(u * TAU), 0), (u, v) => tone(d, d3, 0.1 + 0.55 * v)); b.surf(72, 5, (u, v) => vestAt(u * TAU, v * top(u * TAU), -0.017), d2, true); b.surf(72, 1, (u, v) => vestAt(u * TAU, top(u * TAU), -0.017 * v), d3); b.surf(72, 1, (u, v) => vestAt(u * TAU, 0, -0.017 * v), d2, true);
  for (const s of [-1, 1]) { const at = (u, v, o) => { const t = v * Math.PI, w = 0.036 + 0.004 * Math.sin(t); return [(0.118 + o) * Math.cos(t), 0.452 + (0.088 + o) * Math.sin(t), s * (0.115 + (u * 2 - 1) * w)]; }; b.surf(3, 16, (u, v) => at(u, v, 0.006), u => tone(d2, d3, Math.abs(u - 0.5) > 0.4 ? 0.9 : 0.35), s < 0); b.surf(3, 16, (u, v) => at(u, v, -0.01), d2, s > 0); for (const e of [0, 1]) b.surf(1, 16, (u, v) => at(e, v, lerp(-0.01, 0.006, u)), d3, (s > 0) === (e > 0)); }
  band(0, TAU, 0, 0.034, 0.006, d2, 72); for (const y of [0.1, 0.155, 0.21]) for (const s of [0, Math.PI]) band(s - 1.25, s + 1.25, y, y + 0.02, 0.004, d2); for (const s of [-1, 1]) for (const y of [0.075, 0.16]) b.box(0.012, y, s * 0.216, 0.07, 0.042, 0.016, 0, d2, d3);
  const w = n > 3 ? 0.078 : 0.092; for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * (w + 0.014), x = 0.128 - z * z * 1.1, t = -z * 1.6; b.box(x + 0.012, 0.125, z, 0.05, 0.165, w, t, d, d3); b.box(x + 0.0145, 0.194, z, 0.056, 0.05, w + 0.006, t, d2, d3); b.box(x + 0.044, 0.182, z, 0.004, 0.018, 0.022, t, d3); }
  for (const s of tag ? back ? [0, Math.PI] : [0] : []) band(s - 0.62, s + 0.62, 0.285, 0.35, 0.006, lin(tag)); if (!tag) band(-0.5, 0.5, 0.3, 0.33, 0.005, d3);
}
/* 一串爆竹：中間一條引線，紅色紙筒由上到下一層層紮在一起 */
function crackerMesh() {
  const b = new Batch(), gold = lin(0xe0b040), R = [0xc8261d, 0xa91c17, 0xd63a28].map(lin), cord = lin(0xd8cdb4); b.rod([0, 0.03, 0], [0, 1.0, 0], 0.006, 6, cord); b.rod([0, 0.03, 0], [0.035, -0.02, 0.02], 0.004, 5, cord);
  for (let i = 0; i < 15; i++) for (let k = 0; k < 4; k++) { const a = i * 0.62 + k * Math.PI / 2, y = 0.1 + i * 0.053, c = Math.cos(a), s = Math.sin(a), P = t => [c * lerp(0.014, 0.082, t), y + lerp(0.052, -0.03, t), s * lerp(0.014, 0.082, t)]; b.rod(P(0), P(1), 0.0165, 9, R[(i + k) % 3], 0.0165, gold); b.rod(P(0.78), P(0.86), 0.0172, 9, gold); }
  b.box(0, 0.94, 0, 0.085, 0.07, 0.085, 0.4, R[0], gold); b.box(0, 0.905, 0, 0.09, 0.012, 0.09, 0.4, gold); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI, q = (i + 1) / 10 * Math.PI; b.rod([0, 0.985 + 0.06 * Math.sin(a), 0.035 * Math.cos(a)], [0, 0.985 + 0.06 * Math.sin(q), 0.035 * Math.cos(q)], 0.005, 6, cord); }
  const m = b.mesh(G3.mat.plain); m.castShadow = false; return m;
}
function gearMesh(id) {
  const b = new Batch(), fin = k => { const m = b.mesh(G3.mat.plain); m.castShadow = false; m.receiveShadow = true; m.scale.setScalar(k); return m; };
  /* 直立的圓牌（面向 +X）：一圈四邊形拼成；back＝背面那一層 */
  const disc = (x, cy, r, col, back) => { const n = 24, P = k => [x, cy + Math.cos(k / n * TAU) * r, Math.sin(k / n * TAU) * r]; for (let k = 0; k < n; k += 2) { if (back) b.face([x, cy, 0], P(k + 2), P(k + 1), P(k), col); else b.face([x, cy, 0], P(k), P(k + 1), P(k + 2), col); } };
  /* 頭盔、面具、護目鏡：和戰場上戴着的是同一個 */
  const HD = { helmet: ['hat'], polHelmet: ['helm', 'visor'], goggles: ['gog'], mask: ['hmask'], faceMask: ['bmask'], policeMask: ['pmask'] }[id];
  if (HD) { const o = new THREE.Group(); for (const k of HD) { const q = new THREE.Mesh(headGeo(k), POOL[k].material); q.position.y = 0.16; if (k === 'visor') q.renderOrder = 5; o.add(q); } o.scale.setScalar(2.4); return o; }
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
  if (id === 'vest' || id === 'polVest') { const P = id === 'polVest'; vestGeo(b, P ? [0x1a1d22, 0x101216, 0x2b2f36] : [0x2b2e35, 0x1d1f24, 0x3d414a], 3, P ? 0xe9e7df : 0); return fin(1.7); }          // 警方的胸前有一塊白色標牌
  if (id === 'bigShield') { const rim = lin(0x39424a), edge = lin(0x6d7b84), hd = lin(0x15161a);          // 防暴方盾：四邊包邊、藍色橫帶、背面的把手；盾身是透明膠
    b.box(0.014, 0.82, 0, 0.008, 0.13, 0.44, 0, lin(0x1d2a44)); for (const y of [0.02, 1.1]) b.box(0, y, 0, 0.03, 0.03, 0.6, 0, rim); for (const z of [-0.293, 0.293]) b.box(0, 0.56, z, 0.024, 1.06, 0.014, 0, edge);
    b.box(-0.04, 0.56, 0, 0.04, 0.2, 0.03, 0, hd); for (const yy of [0.47, 0.65]) b.box(-0.025, yy, 0, 0.03, 0.02, 0.03, 0, hd);
    const m = fin(1.5), pane = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1.06, 0.57), G3.mat.clear); pane.position.y = 0.56; m.add(pane); return m; }
  if (id === 'roundShield') { const rim = lin(0x39424a), hd = lin(0x15161a), n = 20, r = 0.4, y = 0.42;          // 圓盾：包邊、藍色標牌、背面的把手；盾身是一塊微微凸起的透明膠
    for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.beam([0, y + Math.cos(a0) * r, Math.sin(a0) * r], [0, y + Math.cos(a1) * r, Math.sin(a1) * r], 0.026, 0.026, rim); }
    b.box(0.062, y + 0.09, 0, 0.006, 0.09, 0.42, 0, lin(0x1d2a44)); b.box(-0.05, y, 0, 0.035, 0.2, 0.03, 0, hd); for (const yy of [-0.09, 0.09]) b.box(-0.035, y + yy, 0, 0.03, 0.02, 0.03, 0, hd);
    const m = fin(1.8), pane = new THREE.Mesh(lensGeo(), G3.mat.clear); pane.scale.set(0.11, 0.8, 0.8); pane.position.y = y; m.add(pane); return m; }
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
