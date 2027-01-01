/* ==========================================================================
   3. 畫面：渲染器、畫質分級（自動調節）、天色、燈光、粒子
   效能原則：不開 MSAA（除非選「高」）、天空只在載入時畫一次、陰影貼圖只在玩家走遠時才重畫、
   人物的影子是貼在地上的圖、粒子限量而且貼近鏡頭時自動淡出。
   ========================================================================== */
const MOOD = {
  cuhk:  { top: 0x5b8ec6, hor: 0xf1d9b0, fog: 0xe3d2b3, fogN: 140, fogF: 980, sun: 0xffdcaa, sunI: 0.95, hS: 0xd3e2f2, hG: 0x8b8068, hI: 0.6,  dir: [-0.62, 0.44, 0.42], basic: 1 },     // 十一月午後的斜陽
  polyu: { top: 0x39507c, hor: 0xf2ab6c, fog: 0xc79c7c, fogN: 80,  fogF: 640, sun: 0xffb478, sunI: 0.85, hS: 0xaebbd8, hG: 0x74624f, hI: 0.52, dir: [-0.74, 0.25, 0.3],  basic: 0.86 },  // 黃昏
  tamar: { top: 0x17213f, hor: 0x6f7ba0, fog: 0x56617e, fogN: 60,  fogF: 520, sun: 0xc8d2ff, sunI: 0.4,  hS: 0x93a6d4, hG: 0x4c5164, hI: 0.66, dir: [0.34, 0.62, 0.5],   basic: 0.62 },  // 入夜
  tst:   { top: 0x5f92c6, hor: 0xdfe6e6, fog: 0xd3dadb, fogN: 110, fogF: 820, sun: 0xfff1d4, sunI: 0.92, hS: 0xe2ebf3, hG: 0x8d897e, hI: 0.66, dir: [0.42, 0.74, 0.36],  basic: 1, cl: 0.53 },     // 多雲的下午（cl＝雲量，不寫就由 sunK 決定；sunK＝太陽那團光有多亮，不寫＝1）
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
  op1:   { top: 0x0e1630, hor: 0x4a557e, fog: 0x3b4563, fogN: 50,  fogF: 460, sun: 0xc0ccff, sunI: 0.34, hS: 0x8ea0d0, hG: 0x484d62, hI: 0.62, dir: [0.34, 0.62, 0.5],   basic: 0.6, wet: 0.35 },
  op2:   { top: 0x1c2a52, hor: 0x8a7a98, fog: 0x5e607e, fogN: 60,  fogF: 520, sun: 0xd8c8e8, sunI: 0.4,  hS: 0x9aa6cc, hG: 0x545468, hI: 0.62, dir: [0.7, 0.22, -0.4],   basic: 0.66 },
  op2b:  { top: 0x5f8cc4, hor: 0xffcf9a, fog: 0xdcc0a4, fogN: 110, fogF: 780, sun: 0xffd2a0, sunI: 0.85, hS: 0xcfdcf0, hG: 0x8a7c68, hI: 0.6,  dir: [0.74, 0.26, -0.36], basic: 0.95 },
  /* 雨後的陰天 ｜ 鬧市的夜晚：天空給霓虹燈和街燈映成暗紫色（wet＝地面有多濕） */
  wet:   { top: 0x6f8497, hor: 0xbcc7cd, fog: 0xabb7be, fogN: 90,  fogF: 660, sun: 0xdfe6ea, sunI: 0.5,  hS: 0xcdd8e0, hG: 0x7b7f7e, hI: 0.78, dir: [0.3, 0.8, 0.3],    basic: 0.94, sunK: 0.15, wet: 0.8 },
  neon:  { top: 0x141833, hor: 0x7a5a78, fog: 0x4c4660, fogN: 60,  fogF: 520, sun: 0xd8c8e8, sunI: 0.36, hS: 0xa294c4, hG: 0x5a4a58, hI: 0.64, dir: [0.34, 0.62, 0.5],   basic: 0.64, wet: 0.65 }
};
const SKY = { day: 'sum', dusk: 'op2b', night: 'tamar' };          // 沙盒模式可以另選的天色
/* 兩種天色之間的過渡（k：0 → a，1 → b） */
const _mcA = new THREE.Color(), _mcB = new THREE.Color();
function moodMix(a, b, k) {
  const o = {}; for (const f of ['top', 'hor', 'fog', 'sun', 'hS', 'hG']) o[f] = _mcA.setHex(a[f]).lerp(_mcB.setHex(b[f]), k).getHex();
  for (const f of ['fogN', 'fogF', 'sunI', 'hI', 'basic']) o[f] = lerp(a[f], b[f], k); o.sunK = lerp(a.sunK === undefined ? 1 : a.sunK, b.sunK === undefined ? 1 : b.sunK, k); o.dir = [0, 1, 2].map(i => lerp(a.dir[i], b.dir[i], k)); o.wet = lerp(a.wet || 0, b.wet || 0, k); o.mix = [a, b, k]; return o;
}
/* ---------- 天空、色調、霧 ----------
   天空預先畫成一張全景圖（橫向是方位，縱向是仰角的平方根，越近地平線越仔細）：漸變、太陽四周的光暈、有厚度的雲。每種天色只在載入時畫一次，之後只是查貼圖。
   同一張圖也用來計算玻璃和濕地面的反光（查法是 11_build.js 的 SKY_UV）。貼圖裡是螢幕上的顏色，不再經過色調曲線。 */
const SKY_GLSL = `precision highp float;
uniform vec3 uTop, uHor, uFog, uSun, uDir; uniform vec4 uC; uniform vec2 uQ; uniform sampler2D uN; varying vec2 vUv;
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); vec2 r = texture2D( uN, ( i.xy + vec2( 37.0, 17.0 ) * i.z + f.xy + 0.5 ) / 256.0 ).yx; return mix( r.x, r.y, f.z ); }
float fbm( vec3 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 5; i ++ ) { s += a * n3( p ); p = p * 2.03 + vec3( 1.7, 9.2, 3.1 ); a *= 0.5; } return s; }
/* 雲的濃度：大片的疏密 × 一團團的形狀，底平頂圓 */
float den( vec3 p, bool fine ) { float h = ( p.y - 1.0 ) / uC.w, w = n3( vec3( p.xz * 0.9, 4.5 ) ), q = fine ? fbm( p * vec3( 2.7, 3.6, 2.7 ) ) : 0.5 * n3( p * vec3( 2.7, 3.6, 2.7 ) ) + 0.25 * n3( p * vec3( 5.48, 7.3, 5.48 ) + vec3( 1.7, 9.2, 3.1 ) ) + 0.11;
	return clamp( ( w * 0.7 + q * 0.62 - 1.08 + uC.x - 0.34 * h * h - 0.24 * smoothstep( 0.14, 0.0, h ) ) * 7.0, 0.0, 1.0 ); }
void main() {
	float az = ( vUv.x - 0.5 ) * 6.2831853, y = max( vUv.y - 0.02, 0.0 ) / 0.98; y *= y; float r = sqrt( max( 1.0 - y * y, 0.0 ) ); vec3 d = vec3( cos( az ) * r, y, sin( az ) * r );
	vec3 c = mix( uHor, uTop * mix( 1.0, 0.84, y ), pow( clamp( y * 1.6, 0.0, 1.0 ), 0.62 ) );
	float sd = max( dot( d, uDir ), 0.0 ), cs = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
	c += uSun * ( pow( sd, 6.0 ) * 0.12 + pow( sd, 40.0 ) * 0.22 ) * uC.z;
	c += vec3( 0.75, 0.8, 0.95 ) * step( 0.9985, n3( d * 118.0 ) * n3( d * 71.0 + 9.0 ) + 0.44 * smoothstep( 0.1, 0.5, y ) * ( 1.0 - uC.y ) ) * ( 1.0 - uC.y ) * 0.35;
	vec3 lit = mix( mix( uHor, uSun, 0.55 ), vec3( 1.0 ), 0.55 * uC.y ) * mix( 0.4, 1.04, uC.y ), shd = mix( mix( uTop, uHor, 0.5 ), vec3( 0.62, 0.66, 0.72 ), 0.5 * uC.y ) * mix( 0.62, 0.94, uC.y ); shd = mix( shd, mix( uHor, lit, 0.25 ) * 0.93, 0.62 * smoothstep( 0.62, 0.86, uC.x ) );          // 陰天：雲底和天邊的明暗接近
	if ( y > 0.022 ) {
		/* 高空的一絲絲卷雲 */
		vec3 q = d * ( 2.6 / y ); float ci = fbm( vec3( q.x * 0.9 + q.z * 0.35, q.z * 0.22 - q.x * 0.1, 8.0 ) ) * 0.8 + n3( vec3( q.xz * 0.21, 2.0 ) ) * 0.4; c = mix( c, lit, smoothstep( 0.62, 0.95, ci ) * 0.42 * uC.z * smoothstep( 0.06, 0.3, y ) );
		/* 積雲：由雲底走到雲頂，每一步看看向太陽那邊還隔着多少雲 */
		float t0 = 1.0 / y, t1 = ( 1.0 + uC.w ) / y, st = ( t1 - t0 ) / uQ.x, t = t0 + st * cs, T = 1.0; vec3 a = vec3( 0.0 ), o = vec3( 13.7, 0.0, 5.1 );
		for ( int i = 0; i < 64; i ++ ) { if ( float( i ) >= uQ.x || T < 0.03 ) break; vec3 p = d * t + o; float k = den( p, true );
			if ( k > 0.01 ) { float l = 0.0; for ( int j = 1; j < 6; j ++ ) l += den( p + uDir * ( float( j ) * float( j ) * 0.02 ), false ); float e = exp( - l * 0.5 ), h = ( p.y - 1.0 ) / uC.w; vec3 cc = mix( shd * ( 0.84 + 0.26 * h ), lit, e * ( 0.8 + 0.2 * h ) ) + uSun * pow( sd, 9.0 ) * e * 0.22 * uC.z; float al = 1.0 - exp( - k * st * 16.0 ); a += T * al * cc; T *= 1.0 - al; }
			t += st; }
		float f = smoothstep( 0.022, 0.12, y ); a = mix( mix( uHor, uFog, 0.4 ) * ( 1.0 - T ), a, smoothstep( 0.03, 0.26, y ) ); c = mix( c, c * T + a, f );
	}
	c = mix( uFog, c, smoothstep( 0.0, 0.15, y ) ); gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), 1.0 );
}`;
/* 全部材質共用的一組數值：天空全景圖、太陽的方向、霧裡向着太陽那邊透出來的光、細緻的着色開不開（跟畫質）、地面有多濕、反光有多亮、雜訊貼圖、人物輪廓邊緣那一線天光 */
const SH = { uSky: { value: null }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uFogS: { value: new THREE.Vector3() }, uHi: { value: 1 }, uWet: { value: 0 }, uEnv: { value: 1 }, uNoise: { value: null }, uRim: { value: new THREE.Color() } };
/* 改寫 three.js 內置的三段着色器，全部材質一起生效：
   色調——亮部慢慢收、暗部壓深一點、顏色濃一點，陽光照着的白牆不會糊成一片；
   霧——按離鏡頭的真正距離計（轉身時不會忽濃忽淡），向着太陽的一邊帶陽光的顏色 */
function gfxChunks() {
  const C = THREE.ShaderChunk, F = 'varying float vFogDepth;';
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 c ) { c *= toneMappingExposure; c = ( c * ( 2.3 * c + 0.13 ) ) / ( c * ( 2.24 * c + 0.6 ) + 0.2 ); return clamp( mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 1.1 ), 0.0, 1.0 ); }');
  C.fog_pars_vertex = C.fog_pars_vertex.replace(F, F + '\n\tvarying vec3 vFogP;'); C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = length( mvPosition.xyz );\n\tvFogP = mvPosition.xyz;');
  C.fog_pars_fragment = C.fog_pars_fragment.replace(F, F + '\n\tvarying vec3 vFogP;\n\tuniform vec3 uSunD;\n\tuniform vec3 uFogS;');
  C.fog_fragment = C.fog_fragment.replace( /vFogDepth/g, 'length( vFogP )' ).replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor + uFogS * pow( max( dot( ( vec4( vFogP, 0.0 ) * viewMatrix ).xyz / max( length( vFogP ), 0.01 ), uSunD ), 0.0 ), 6.0 ), fogFactor );');
  THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, SH); };
}
/* 雜訊貼圖：綠色的一層是紅色的一層挪了位（橫 37、縱 17 格），查一次就得到相鄰兩層，等於立體的雜訊；地面和牆身的深淺變化也用它 */
function noiseTex() {
  const N = 256, r = mulberry(5201), v = new Uint8Array(N * N), d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) v[i] = r() * 256;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { d[i * 4] = v[i]; d[i * 4 + 1] = v[((y + 239) & 255) * N + ((x + 219) & 255)]; d[i * 4 + 2] = d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const SKYQ = { w: 2048, n: 40 }, SKYS = new Map();
/* 一種天色的全景圖。最多留十張，再多就丟掉最久沒有用過的 */
function skyTex(m) {
  let t = SKYS.get(m); if (t) { SKYS.delete(m); SKYS.set(m, t); return t.texture; } const r = G3.renderer;
  if (!G3.bake) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: SKY_GLSL,
      uniforms: { uTop: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector4() }, uQ: { value: new THREE.Vector2() }, uN: { value: noiseTex() } } }));
    q.frustumCulled = false; G3.bake = new THREE.Scene(); G3.bake.add(q); G3.bake.cam = new THREE.Camera(); }
  const U = G3.bake.children[0].material.uniforms, v = (u, h) => u.value.set((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255), day = clamp((m.basic - 0.55) / 0.45, 0, 1), sk = m.sunK === undefined ? 1 : m.sunK;
  v(U.uTop, m.top); v(U.uHor, m.hor); v(U.uFog, m.fog); v(U.uSun, m.sun); U.uDir.value.set(m.dir[0], m.dir[1], m.dir[2]).normalize(); U.uC.value.set(m.cl === undefined ? sk < 1 ? lerp(0.86, 0.62, sk) : lerp(0.46, 0.44, day) : m.cl, day, sk, 0.42); U.uQ.value.set(SKYQ.n, 0);
  t = new THREE.WebGLRenderTarget(SKYQ.w, SKYQ.w / 4, { depthBuffer: false, wrapS: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false });
  const o = r.getRenderTarget(); r.setRenderTarget(t); r.render(G3.bake, G3.bake.cam); r.setRenderTarget(o);
  if (SKYS.size >= 10) { const k = SKYS.keys().next().value; SKYS.get(k).dispose(); SKYS.delete(k); } SKYS.set(m, t); return t.texture;
}
/* 畫質階梯：自動模式會在這幾級之間上下移動（sc＝解像度倍率，0 表示跟螢幕的像素密度、最多 1.5 倍；sh＝陰影貼圖；fx＝煙火數量；hi＝玻璃反光、斑駁、樹葉這些細緻的着色）。
   設定頁另有「極致」（max），只有玩家自己選才用：第一級之上，解像度最多跟到兩倍、陰影貼圖 4096 並用柔邊、貼圖的各向異性過濾用到顯示卡的上限、90 米內的人物都用圓角模型、天空全景圖加倍、畫完加一層光暈（glowPass）。
   抗鋸齒、陰影的柔邊、天空的大小在開頁時定（GQ.aa、GQ.top），所以選「高」或「極致」之後要重新載入頁面才完全生效 */
const QLV = [ { sc: 0, sh: 2048, fx: 1, hi: 1 }, { sc: 1, sh: 1024, fx: 0.85, hi: 1 }, { sc: 1, sh: 0, fx: 0.7, hi: 1 }, { sc: 0.85, sh: 0, fx: 0.6, hi: 1 }, { sc: 0.72, sh: 0, fx: 0.5, hi: 0 }, { sc: 0.6, sh: 0, fx: 0.4, hi: 0 } ];
const GQ = { lv: 1, ft: 16, best: 16.7, t: -3, good: 0, bad: {}, badN: {}, fps: 60, frames: 0, acc: 0, aa: false, top: false, worst: 0, worstW: 0 };
function initGfx(canvas) {
  GQ.top = SAVE.opt.gfx === 'max'; GQ.aa = GQ.top || SAVE.opt.gfx === 'high';
  /* 牆身和陽光幾乎平行的時候，陰影貼圖分不清哪一點在影裡，牆上會出現一道道幼線：這樣的牆當作照不到太陽 */
  { const C = THREE.ShaderChunk, k = 'lights_lambert_pars_fragment'; C[k] = C[k].replace('vec3 irradiance = dotNL *', 'dotNL *= smoothstep( 0.02, 0.15, dotNL );\n\tvec3 irradiance = dotNL *'); }
  gfxChunks();
  const r = G3.renderer = new THREE.WebGLRenderer({ canvas, antialias: GQ.aa, powerPreference: 'high-performance', stencil: false });
  r.shadowMap.enabled = true; r.shadowMap.type = GQ.top ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.CustomToneMapping;
  /* 自動畫質的起點：上次記下的級數；第一次玩就看顯示卡——內置顯示卡、軟件渲染由「無陰影」開始往上試，獨立顯示卡由「有陰影」開始。
     由低往上試，比由高往下掉順得多：開局頭幾秒不會先卡一輪。 */
  try { const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : ''; if (/SwiftShader|llvmpipe|Basic Render/i.test(name)) { SKYQ.w = 768; SKYQ.n = 16; } else if (/Mali|Adreno|PowerVR|Intel(?!.*Arc)/i.test(name)) { SKYQ.w = 1280; SKYQ.n = 28; } else if (GQ.top) SKYQ.w = Math.min(4096, r.capabilities.maxTextureSize);          // 沒有顯示卡、內置顯示卡：天空畫得粗一點
    const g = SAVE.gq || {}; if (g.lv >= 0 && g.lv < QLV.length) { GQ.lv = g.lv; for (const k in (g.badN || {})) { GQ.badN[k] = g.badN[k]; GQ.bad[k] = performance.now(); } }
    else GQ.lv = /SwiftShader|llvmpipe|Basic Render|Mali|Adreno|PowerVR|Intel(?!.*Arc)/i.test(name) ? 2 : 1; } catch (e) {}
  const sc = G3.scene = new THREE.Scene(); sc.fog = new THREE.Fog(0xcdd5d8, 100, 760);
  G3.camera = new THREE.PerspectiveCamera(SAVE.opt.fov, 1, 0.07, 3200); G3.camera.rotation.order = 'YXZ'; sc.add(G3.camera);
  G3.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 2); G3.hemi.layers.enable(FP_LAYER); sc.add(G3.hemi);
  /* 水面着色用的一組數值（材質見 11_build.js）：時間、天頂和天邊的顏色、太陽的顏色和方向、離岸距離的貼圖、它覆蓋的範圍（西北角和大小，米）、範圍以外是否一律當作離岸很遠 */
  G3.water = { t: { value: 0 }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, shore: { value: null }, org: { value: new THREE.Vector2() }, ext: { value: new THREE.Vector2(1, 1) }, edge: { value: 0 } };
  const sun = G3.sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.layers.enable(FP_LAYER); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);          // 兩盞燈都照到第一人稱那一層（見 renderWorld）
  const c = sun.shadow.camera; c.left = c.bottom = -125; c.right = c.top = 125; c.near = 10; c.far = 700; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35; sc.add(sun, sun.target);
  SH.uNoise.value = noiseTex(); SH.uNoise.value.minFilter = THREE.LinearMipmapLinearFilter; SH.uNoise.value.generateMipmaps = true;
  /* 天空：一個跟着鏡頭走的大球，按望向的方向查全景圖。兩種天色過渡的時候兩張圖混合；加一點點雜訊，漸變才不會有一級級的色帶 */
  G3.sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uA: { value: null }, uB: { value: null }, uK: { value: 0 } }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: 'uniform sampler2D uA; uniform sampler2D uB; uniform float uK; varying vec3 vD;\n' + SKY_UV + '\nvoid main() { vec2 u = skyUV( normalize( vD ) ); vec3 c = texture2D( uA, u ).rgb; if ( uK > 0.0 ) c = mix( c, texture2D( uB, u ).rgb, uK ); gl_FragColor = vec4( c + ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 200.0, 1.0 ); }' })); G3.sky.renderOrder = -10; G3.sky.frustumCulled = false; sc.add(G3.sky);
  /* 太陽／月亮：天邊的一團光，跟着天空走 */
  const st = canvasTex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.055, 'rgba(255,255,255,1)'); gr.addColorStop(0.09, 'rgba(255,255,255,.5)'); gr.addColorStop(0.3, 'rgba(255,255,255,.13)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }); st.colorSpace = THREE.NoColorSpace;
  G3.sunGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending })); G3.sunGlow.renderOrder = -8;
  G3.sunGlow.frustumCulled = false; G3.sky.add(G3.sunGlow);
  /* 人物和車輛的影：陰影貼圖只畫靜止的東西，會動的另外在地上貼影。blob＝腳下、車底一團柔和的暗影；cast＝陽光照着的時候，順着陽光方向躺在地上的人影 */
  const sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dec = o => Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 }, o), soft = (w, h, draw) => { const t = canvasTex(w, h, draw); t.colorSpace = THREE.NoColorSpace; return t; };
  const ground = (tex, n, a) => { const m = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial(dec({ color: 0x000000, map: tex, opacity: a })), n); m.frustumCulled = false; m.count = 0; m.renderOrder = 5; sc.add(m); return m; };
  G3.blob = ground(soft(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.45, 'rgba(0,0,0,.72)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), 420, 0.5);
  G3.cast = ground(soft(128, 64, g => { const el = (x, y, a, b, k) => { for (let i = 6; i > 0; i--) { g.fillStyle = 'rgba(0,0,0,' + (0.3 * k).toFixed(3) + ')'; g.beginPath(); g.ellipse(x, y, a * (0.66 + i * 0.075), b * (0.6 + i * 0.09), 0, 0, 7); g.fill(); } }; el(24, 25, 20, 5, 1); el(24, 39, 20, 5, 1); el(60, 32, 24, 13, 0.95); el(97, 32, 12, 8, 0.72); }), 240, 0.55);          // 左邊是腳，右邊是頭：離腳越遠越淡
  initPools(); fxInit(); applyQuality(); window.addEventListener('resize', resizeGfx);
  canvas.addEventListener('webglcontextrestored', () => { SKYS.clear(); if (G3.mood) applyMood(G3.mood); });          // 顯示卡重置（睡眠、切換顯示卡）：天空是畫出來的，存在顯示卡裡，要重畫
}
function applyQuality() {
  const o = SAVE.opt.gfx, top = o === 'max', cap = G3.renderer.capabilities, dpr = Math.min(window.devicePixelRatio || 1, top ? 2 : 1.5), q0 = o === 'low' ? QLV[4] : o === 'mid' ? QLV[1] : o === 'high' || top ? QLV[0] : QLV[GQ.lv];
  const q = { sc: q0.sc || dpr, sh: top ? Math.min(4096, cap.maxTextureSize) : q0.sh, fx: q0.fx, lod: top ? 90 : 55, aniso: top ? cap.getMaxAnisotropy() : 4, shw: top ? 340 : 250, glow: top };          // lod＝多少米內的人物用圓角模型；aniso＝之後造的貼圖用幾倍各向異性過濾；shw＝陰影貼圖覆蓋多闊（米）；glow＝畫完加一層光暈
  G3.q = q; const sun = G3.sun, on = q.sh > 0, sc = sun.shadow.camera;
  if (sc.right !== q.shw / 2) { sc.right = sc.top = q.shw / 2; sc.left = sc.bottom = -q.shw / 2; sc.updateProjectionMatrix(); }
  if (sun.castShadow !== on) { sun.castShadow = on; if (G3.warm) { try { G3.renderer.compile(G3.scene, G3.camera); } catch (e) {} } }      // 開關陰影會換一批著色器：一次過編好，不要邊轉身邊編
  if (on && sun.shadow.mapSize.x !== q.sh) { sun.shadow.mapSize.set(q.sh, q.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  G3.shadowAt = null; SH.uHi.value = q0.hi; FX.rate = q.fx; FX.cap = Math.round(FX.max * (0.35 + 0.65 * q.fx)); resizeGfx();
}
/* 「部署中…」的遮罩後面做：把場景裡所有材質的著色器一次過編好，再先畫掉第一幀（上載模型和貼圖、畫陰影貼圖）。
   不這樣做的話，瀏覽器要到「第一次看見」某樣東西才臨時編譯——開打後第一次轉身、第一次有人擲汽油彈、第一次打開建造輪盤，畫面都會頓一下。
   G3.warm 是一組永遠不顯示的小方塊，每種材質各一個：就算這張地圖一開始沒有用到某種材質，它的著色器也會預先編好。 */
/* 畫一幀。景物先畫；第一人稱手上的東西在另一層（FPP，見 13_models.js），清掉深度之後再畫，蓋在所有景物上面。
   場景的背景是純色，three.js 每次 render 都會按 autoClear* 清一次畫面：第二次只清深度，顏色留着 */
function renderWorld() {
  const r = G3.renderer, c = G3.camera; r.render(G3.scene, c);
  if (FPP.n) { const m = c.layers.mask, a = r.info.autoReset; c.layers.set(FP_LAYER); r.autoClearColor = false; r.info.autoReset = false; r.render(G3.scene, c); r.info.autoReset = a; r.autoClearColor = true; c.layers.mask = m; }
  if (G3.q.glow) glowPass();
}
/* 極致畫質的光暈。整幀畫完之後：把畫面抄進一張貼圖（src），挑出亮而鮮艷的部分（火、爆炸、煙花、燈；白雲和天空只取三成），縮到四分一大小（a），
   橫直來回模糊兩輪（a ⇄ b），再疊加回畫面；疊加的同一步把四角壓暗一點。全部在顯示用的顏色上做（畫面已經過色調映射），其他畫質級數不經過這裡。
   畫面上分不出「自己發光」和「給太陽照得很亮」，所以強弱跟天色（MOOD 的 basic）：晚上門檻低、光暈強；白天只取最亮的一點點，免得馬路的黃線、白牆都發光 */
const GLOW = { w: 0, h: 0, src: null, a: null, b: null, sc: null, cam: null, quad: null, pick: null, blur: null, add: null, at: null };
function glowInit() {
  const G = GLOW, vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', mat = (fs, u, o) => new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }, o || {}));
  G.sc = new THREE.Scene(); G.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); G.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); G.quad.frustumCulled = false; G.sc.add(G.quad); G.at = new THREE.Vector2();
  G.pick = mat('uniform sampler2D tF; uniform vec2 px; uniform float th; varying vec2 vUv;\nvec3 pick( vec2 u ) { vec3 c = texture2D( tF, u ).rgb; float m = max( c.r, max( c.g, c.b ) ), s = ( m - min( c.r, min( c.g, c.b ) ) ) / max( m, 0.001 ); return c * smoothstep( th, 1.0, m ) * ( 0.3 + 0.7 * s ); }\nvoid main() { gl_FragColor = vec4( ( pick( vUv + px * vec2( -1.0, -1.0 ) ) + pick( vUv + px * vec2( 1.0, -1.0 ) ) + pick( vUv + px * vec2( -1.0, 1.0 ) ) + pick( vUv + px * vec2( 1.0, 1.0 ) ) ) * 0.25, 1.0 ); }', { tF: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0.8 } });
  G.blur = mat('uniform sampler2D tF; uniform vec2 d; varying vec2 vUv;\nvoid main() { vec3 c = texture2D( tF, vUv ).rgb * 0.227027; c += ( texture2D( tF, vUv + d * 1.384615 ).rgb + texture2D( tF, vUv - d * 1.384615 ).rgb ) * 0.316216; c += ( texture2D( tF, vUv + d * 3.230769 ).rgb + texture2D( tF, vUv - d * 3.230769 ).rgb ) * 0.070270; gl_FragColor = vec4( c, 1.0 ); }', { tF: { value: null }, d: { value: new THREE.Vector2() } });
  /* 疊加：畫面 × 暗角 ＋ 光暈（混合方式＝來源 × 1 ＋ 畫面 × 來源的透明度） */
  G.add = mat('uniform sampler2D tF; uniform float k; varying vec2 vUv;\nvoid main() { vec2 q = vUv - 0.5; gl_FragColor = vec4( texture2D( tF, vUv ).rgb * k, 1.0 - dot( q, q ) * 0.24 ); }', { tF: { value: null }, k: { value: 0.5 } }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor });
}
function glowPass() {
  const r = G3.renderer, G = GLOW; if (!G.sc) glowInit(); const sz = r.getDrawingBufferSize(G.at), w = sz.x, h = sz.y; if (w < 16 || h < 16) return;
  if (G.w !== w || G.h !== h) { for (const t of [G.src, G.a, G.b]) if (t) t.dispose(); G.w = w; G.h = h; G.src = new THREE.FramebufferTexture(w, h); G.src.magFilter = G.src.minFilter = THREE.LinearFilter;          // 視窗大小、解像度倍率一變就重造
    const rt = () => new THREE.WebGLRenderTarget(w >> 2, h >> 2, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false }); G.a = rt(); G.b = rt(); }
  const ar = r.info.autoReset, ac = r.autoClear, draw = (m, to) => { m.uniformsNeedUpdate = true; G.quad.material = m; r.setRenderTarget(to); r.render(G.sc, G.cam); };
  const day = clamp(((G3.mood ? G3.mood.basic : 1) - 0.6) / 0.4, 0, 1); r.info.autoReset = false; r.copyFramebufferToTexture(G.at.set(0, 0), G.src);
  G.pick.uniforms.tF.value = G.src; G.pick.uniforms.px.value.set(1 / w, 1 / h); G.pick.uniforms.th.value = lerp(0.68, 0.92, day); draw(G.pick, G.a);
  for (let i = 1; i <= 2; i++) { G.blur.uniforms.tF.value = G.a.texture; G.blur.uniforms.d.value.set(i / G.a.width, 0); draw(G.blur, G.b); G.blur.uniforms.tF.value = G.b.texture; G.blur.uniforms.d.value.set(0, i / G.a.height); draw(G.blur, G.a); }
  r.autoClear = false; G.add.uniforms.tF.value = G.a.texture; G.add.uniforms.k.value = lerp(0.7, 0.22, day); draw(G.add, null); r.autoClear = ac; r.info.autoReset = ar;
}
function prewarm() {
  if (!G3.warm) { const g = new THREE.BoxGeometry(0.02, 0.02, 0.02); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    G3.warm = new THREE.Group(); G3.warm.visible = false; G3.warm.position.set(0, -500, 0); G3.scene.add(G3.warm); G3.warmGeo = g; G3.warmSeen = new Set(); }
  for (const k in CATA_COL) cataMat(k);
  for (const m of opSkies()) skyTex(m);          // 這一局會用到的天色全部先畫好，戰線推進、轉天色的時候不用臨場畫
  for (const k in G3.mat) { const m = G3.mat[k]; if (!m || !m.isMaterial || G3.warmSeen.has(m)) continue; G3.warmSeen.add(m);
    const o = /I$/.test(k) ? new THREE.InstancedMesh(G3.warmGeo, m, 1) : new THREE.Mesh(G3.warmGeo, m); o.frustumCulled = false; G3.warm.add(o); }
  try { const sun = G3.sun, on = sun.castShadow;
    /* 有陰影、無陰影各是一套著色器：兩套都先編好，之後自動畫質開關陰影時就不用臨場編譯（那一下會頓住） */
    if (SAVE.opt.gfx === 'auto') { sun.castShadow = !on; G3.renderer.compile(G3.scene, G3.camera); sun.castShadow = on; }
    G3.renderer.compile(G3.scene, G3.camera); if (GS.x) for (const f of GS.x.warm) f(); renderFrame(0.016); } catch (e) { if (window.console) console.warn('prewarm: ' + (e && e.stack || e)); }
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
  const m = G3.mood = typeof id === 'object' ? id : (MOOD[id] || MOOD.tst), sc = G3.scene, top = new THREE.Color(m.top), hor = new THREE.Color(m.hor), X = m.mix || [m, m, 0], S = G3.sky.material.uniforms;
  S.uA.value = skyTex(X[0]); S.uB.value = skyTex(X[1]); S.uK.value = X[2]; SH.uSky.value = X[2] < 0.5 ? S.uA.value : S.uB.value;
  sc.fog.color.setHex(m.fog); sc.fog.near = m.fogN; sc.fog.far = m.fogF; sc.background = new THREE.Color(m.fog);
  G3.hemi.color.setHex(m.hS); G3.hemi.groundColor.setHex(m.hG); G3.hemi.intensity = Math.PI * m.hI; G3.sun.color.setHex(m.sun); G3.sun.intensity = Math.PI * m.sunI;
  for (const k of ['mark', 'sign']) if (G3.mat[k]) G3.mat[k].color.setScalar(m.basic);
  if (G3.mat.skyline) G3.mat.skyline.color.setHex(m.fog);
  /* 太陽（入夜就是月亮）放在光射過來的方向，越貼近地平線那團光越大 */
  const day = clamp((m.basic - 0.55) / 0.45, 0, 1), sg = G3.sunGlow, dl = hyp3(m.dir[0], m.dir[1], m.dir[2]) || 1, dx = m.dir[0] / dl, dy = m.dir[1] / dl, dz = m.dir[2] / dl, sk = m.sunK === undefined ? 1 : m.sunK, t = new THREE.Color(m.sun);
  sg.position.set(dx * 2400, dy * 2400, dz * 2400); sg.quaternion.setFromUnitVectors(_sunZ, _sunV.set(-dx, -dy, -dz)); sg.scale.setScalar(lerp(1300, 800, clamp(dy * 1.6, 0, 1)));
  sg.material.color.setHex(m.sun); sg.material.opacity = clamp(m.sunI, 0.3, 1) * (0.45 + 0.45 * day) * sk; sg.visible = sk > 0;
  t.convertLinearToSRGB(); SH.uSunD.value.set(dx, dy, dz); SH.uFogS.value.set(t.r, t.g, t.b).multiplyScalar(0.2 * sk * clamp(m.sunI, 0.2, 1) * (0.35 + 0.65 * day)); SH.uRim.value.setHex(m.hS).multiplyScalar(0.34 * m.hI + 0.1); SH.uWet.value = m.wet || 0; SH.uEnv.value = 0.75 + 0.35 * day; G3.renderer.toneMappingExposure = lerp(1.04, 0.78, day);          // 入夜曝光多一點，暗處才看得見人
  { const w = G3.water; w.top.value.copy(top); w.hor.value.copy(hor); w.sun.value.setHex(m.sun).multiplyScalar(m.sunI * sk); w.dir.value.set(dx, dy, dz); }
  /* 入夜：窗亮燈、街燈在地上照出一圈光（見 11_build.js） */
  const lit = clamp((0.92 - m.basic) / 0.3, 0, 1); for (const k of LITK) if (G3.mat[k]) G3.mat[k].emissiveIntensity = lit * 0.9; G3.mat.shopf.emissiveIntensity = 0.22 + 0.68 * lit; G3.mat.fascia.emissiveIntensity = 0.12 + 0.6 * lit;
  if (G3.mat.pool) { G3.mat.pool.opacity = lit * 0.5; G3.mat.pool.visible = lit > 0.03; }
  if (G3.mat.vigil) { const b = m.basic; G3.mat.vigil.color.setRGB(lerp(b, 0.86, lit), lerp(b, 0.72, lit), lerp(b, 0.52, lit)); G3.mat.candle.opacity = 0.12 + 0.38 * lit; }
  for (const mt of [FX.matN, STAIN.mat]) mt.uniforms.fogColor.value.setHex(m.fog); STAIN.mat.uniforms.lum.value = m.basic || 1; for (const mt of [FX.matN, FX.matA, STAIN.mat]) { mt.uniforms.fogNear.value = m.fogN; mt.uniforms.fogFar.value = m.fogF; }
  G3.shadowAt = null;
}
/* 陰影貼圖覆蓋玩家四周 250 米（極致：340 米，見 applyQuality）；只有走出中心 45 米以上才重畫一次（靜態場景，不用每幀畫） */
function sunFollow(x, y, z) {
  const m = G3.mood, s = G3.sun, a = G3.shadowAt; if (!s.castShadow) return;
  if (a && Math.abs(a[0] - x) < 45 && Math.abs(a[1] - z) < 45 && Math.abs(a[2] - y) < 30) return;
  G3.shadowAt = [x, z, y];
  /* 把陰影貼圖的中心對齊到它自己的像素格：重畫之後，陰影的邊緣落在同一批像素上，不會整片「跳」一下 */
  { const dl = hyp3(m.dir[0], m.dir[1], m.dir[2]) || 1, dx = m.dir[0] / dl, dy = m.dir[1] / dl, dz = m.dir[2] / dl, rl = hyp(dz, dx) || 1, rx = dz / rl, rz = -dx / rl, ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx, tex = G3.q.shw / (s.shadow.mapSize.x || 1024);
    const a0 = x * rx + z * rz, b0 = x * ux + y * uy + z * uz, da = Math.round(a0 / tex) * tex - a0, db = Math.round(b0 / tex) * tex - b0; x += rx * da + ux * db; y += uy * db; z += rz * da + uz * db; }
  s.target.position.set(x, y, z); s.position.set(x + m.dir[0] * 330, y + m.dir[1] * 330, z + m.dir[2] * 330); s.target.updateMatrixWorld(); G3.renderer.shadowMap.needsUpdate = true;
}
const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bp = new THREE.Vector3(), _bs = new THREE.Vector3(), _bup = new THREE.Vector3(0, 1, 0);
function blobBegin() { G3.blob.count = G3.cast.count = 0; }
/* 一個人的影：腳下一小團，加上順着陽光躺下的影子（太陽越低越長，最長三米）。站在樓影裡就沒有——向着太陽射一條線查得到，每半秒查一次 */
function castAdd(u, x, y, z) {
  const m = G3.mood, S = SH.uSunD.value, on = m.sunI > 0.45 && (m.sunK === undefined || m.sunK > 0.35) && S.y > 0.12; blobAdd(x, y, z, 1.05, 1.05, 0); if (!on || !G3.sun.castShadow) return;
  if (!(GS.t < u.sunT && u.sunT - GS.t < 1)) { u.sunT = GS.t + 0.35 + Math.random() * 0.3; u.sunOn = rayHit(u.x, u.y + 1.2, u.z, S.x, S.y, S.z, 70) >= 70; } u.sunV += ((u.sunOn ? 1 : 0) - u.sunV) * 0.12; if (u.sunV < 0.06 || G3.cast.count >= 240) return;
  const h = hyp(S.x, S.z) || 1, l = Math.min(3, 1.75 * h / S.y) * (u.alive && !(u.trip > 0) ? 1 - 0.3 * (u.stK || 0) : 0.4) + 0.4, i = G3.cast.count++, ax = -S.x / h, az = -S.z / h; _bq.setFromAxisAngle(_bup, -Math.atan2(az, ax)); _bm.compose(_bp.set(x + ax * (l / 2 - 0.25), y + 0.045, z + az * (l / 2 - 0.25)), _bq, _bs.set(l, 1, 0.95 * u.sunV)); G3.cast.setMatrixAt(i, _bm);
}
function blobAdd(x, y, z, sx, sz, ang) { const b = G3.blob, i = b.count; if (i >= 420) return; _bq.setFromAxisAngle(_bup, -(ang || 0)); _bm.compose(_bp.set(x, y + 0.04, z), _bq, _bs.set(sx, 1, sz)); b.setMatrixAt(i, _bm); b.count = i + 1; }
function blobEnd() { G3.blob.instanceMatrix.needsUpdate = G3.cast.instanceMatrix.needsUpdate = true; }

/* ---------- 地上的血跡 ----------
   全部是一個實例網格，每一點一個貼着地面的方格，跟着地面的斜度；乾了變暗，STAIN.life 秒後淡走。滿了就由最舊的一點開始換。
   設定頁關了「濺血」（SAVE.opt.blood）就不濺、不留血跡，已經在地上的也收起（見 fxDraw） */
const STAIN = { max: 128, life: 70, i: 0, g: null, m: null };
function stainInit() {
  const N = STAIN.max, q = new THREE.PlaneGeometry(1, 1), g = STAIN.g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  for (const [k, n] of [['ofs', 3], ['shp', 4], ['tim', 2]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(N * n), n));          // ofs＝位置，shp＝大小、方向、東西和南北的斜度，tim＝幾時濺出、用哪一個形狀
  const tex = canvasTex(256, 256, c => { const r = mulberry(11); c.clearRect(0, 0, 256, 256); c.fillStyle = '#fff';          /* 四個形狀：中間一灘不規則的，四周散開大小不一的小點 */
    for (let v = 0; v < 4; v++) { const x = 64 + (v & 1) * 128, y = 64 + (v >> 1) * 128; c.beginPath(); for (let k = 0; k <= 22; k++) { const a = (k % 22) / 22 * TAU, d = 21 + 9 * Math.sin(a * 3 + v) * Math.sin(a * 2 + v * 2) + (k % 22 ? r() * 7 : 3); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill();
      for (let k = 0; k < 17; k++) { const a = r() * TAU, d = 27 + r() * 30, z = (1 - (d - 27) / 40) * (2 + r() * 6); c.beginPath(); c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, z * 1.5, z * 0.8, a, 0, 7); c.fill(); } } }); tex.colorSpace = THREE.NoColorSpace;
  const mat = STAIN.mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, uniforms: { map: { value: tex }, now: { value: 0 }, life: { value: STAIN.life }, lum: { value: 1 }, fogColor: { value: new THREE.Color() }, fogNear: { value: 100 }, fogFar: { value: 700 } },
    vertexShader: 'attribute vec3 ofs; attribute vec4 shp; attribute vec2 tim; uniform float now; uniform float life; uniform float fogNear; uniform float fogFar; varying vec2 vUv; varying float vA; varying float vK; varying float vFog;\nvoid main(){ float t=now-tim.x, c=cos(shp.y), s=sin(shp.y); vec2 p=mat2(c,-s,s,c)*position.xy*shp.x*(0.5+0.5*min(1.0,t*2.5)); vec4 mv=viewMatrix*vec4(ofs.x+p.x,ofs.y+p.x*shp.z+p.y*shp.w,ofs.z+p.y,1.0); vUv=(uv+vec2(mod(tim.y,2.0),floor(tim.y*0.5)))*0.5; vA=(t<0.0||t>life)?0.0:min(1.0,(life-t)/8.0); vK=1.0-0.5*min(1.0,t/25.0); vFog=smoothstep(fogNear,fogFar,-mv.z); gl_Position=vA<=0.0?vec4(2.0,2.0,2.0,1.0):projectionMatrix*mv; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 fogColor; uniform float lum; varying vec2 vUv; varying float vA; varying float vK; varying float vFog;\nvoid main(){ float a=texture2D(map,vUv).a*vA*0.93; if(a<0.03) discard; gl_FragColor=vec4(mix(vec3(0.30,0.006,0.006)*vK*lum,fogColor,vFog),a);\n#include <colorspace_fragment>\n}' });
  const m = STAIN.m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; g.instanceCount = 0; G3.scene.add(m);
}
/* 在 (x, z) 的地面濺一點，y＝由哪個高度向下找地面 */
function stainAdd(x, z, y, size) {
  if (!SAVE.opt.blood || !inWorld(x, z)) return; const f = floorAt(x, z, y); if (y - f > 2.5) return; const sl = (x1, z1, x0, z0) => { const s = (floorAt(x1, z1, f + 0.3) - floorAt(x0, z0, f + 0.3)) / 0.5; return Math.abs(s) > 0.5 ? 0 : s; }, i = STAIN.i, a = STAIN.g.attributes, n = i % STAIN.max;
  a.ofs.setXYZ(n, x, f + 0.03, z); a.shp.setXYZW(n, size, rnd(0, TAU), sl(x + 0.25, z, x - 0.25, z), sl(x, z + 0.25, x, z - 0.25)); a.tim.setXY(n, GS.t, (Math.random() * 4) | 0); a.ofs.needsUpdate = a.shp.needsUpdate = a.tim.needsUpdate = true;
  STAIN.i++; STAIN.g.instanceCount = Math.min(STAIN.max, STAIN.i);
}
/* 換場：粒子和血跡全部清走 */
function fxClear() { FX.n = 0; STAIN.i = 0; STAIN.g.instanceCount = 0; }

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
  makeTextures(); FX.mN = mk(false); FX.mA = mk(true); FX.matN = FX.mN.material; FX.matA = FX.mA.material; stainInit();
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
  STAIN.mat.uniforms.now.value = GS.t; STAIN.m.visible = SAVE.opt.blood && STAIN.i > 0;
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
/* 身體中招：一小團紅霧，血珠順着打過來的方向（dx, dz）濺出，落在身後的地上。關了「濺血」就只揚起一小團灰白的塵 */
function fxBlood(x, y, z, n, dx = 0, dz = 0) {
  if (!SAVE.opt.blood) { fxDust(x, y, z, 0xe6e2d8, n); return; }
  for (let k = 0; k < 2; k++) fx(0, x, y, z, dx * rnd(0.4, 1.6) + rnd(-0.4, 0.4), rnd(0, 0.5), dz * rnd(0.4, 1.6) + rnd(-0.4, 0.4), rnd(0.26, 0.42), 0.3, rnd(0.85, 1.2), 0xa81212, 0.9, 0.6, 2.5);
  for (let k = 0, m = Math.max(4, Math.round(n * 5 * FX.rate)); k < m; k++) { const v = rnd(0.3, 3.8), q = rnd(0.08, 0.2); fx(0, x, y, z, dx * v + rnd(-1.3, 1.3), rnd(0.4, 3), dz * v + rnd(-1.3, 1.3), rnd(0.42, 0.8), q, q * 0.7, k % 3 ? 0x930b0b : 0xc41a1a, 1.97, 9.8, 0.5); }
  if (Math.random() < 0.75) { const d = rnd(0.2, 1.1); stainAdd(x + dx * d + rnd(-0.35, 0.35), z + dz * d + rnd(-0.35, 0.35), y, rnd(0.4, 0.8)); }
}
function fxSpark(x, y, z, hex, n) { n = Math.max(1, Math.round((n || 6) * FX.rate)); for (let k = 0; k < n; k++) fx(1, x, y, z, rnd(-4, 4), rnd(0, 5), rnd(-4, 4), rnd(0.15, 0.4), 0.16, 0.03, hex || 0xffd27a, 1, 12, 1); }
/* 西瓜爆開：紅色的瓜肉、綠色的瓜皮向四周飛濺，一小片水氣 */
function fxMelon(x, y, z) {
  const n = Math.max(12, Math.round(34 * FX.rate)); for (let k = 0; k < n; k++) { const a = Math.random() * TAU, v = rnd(1.2, 5.2); fx(0, x, y + 0.25, z, Math.cos(a) * v, rnd(1.4, 5), Math.sin(a) * v, rnd(0.45, 0.85), rnd(0.16, 0.34), 0.1, k % 5 === 0 ? 0x2f7a33 : k % 3 ? 0xd2303b : 0xee6a6f, 0.95, 11, 0.5); }
  for (let k = 0; k < 4; k++) fx(0, x + rnd(-0.4, 0.4), y + 0.4, z + rnd(-0.4, 0.4), rnd(-1, 1), rnd(0.3, 1), rnd(-1, 1), rnd(0.35, 0.6), 0.5, 1.7, 0xf0a0a0, 0.34, 0, 2);
}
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
