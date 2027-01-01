/* ==========================================================================
   20XX 坦克：輾車、輾過路上的擺設（擺設怎樣塌見 js/21_smash.js）
   ========================================================================== */
/* 坦克輾車：沒有裝甲的車（自己一方的除外）擋不住坦克，壓成一堆廢鐵留在原地，車上的人當場死亡；燒剩的空殼也一樣。
   壓的是坦克開過去的那一頭：車在行進方向的前面，貼着車頭就算；在後面的要真的給車身蓋住才算。車撞上一部停着的坦克，只是一般的撞車 */
const xSoft = (v, o) => CFG.VEH[o.kind].soft && (o.side !== v.side || isTrain());
/* 美軍坦克的 AI 司機：車頭前面 28 米之內、駛得到的警車（格式和 aiRamTarget 的目標一樣） */
function xPrey(v) {
  if (v.side !== 'prot') return null; const C = CFG.VEH[v.kind]; let best = null, bd = 28; for (const o of GS.vehs) { if (o.kind !== 'van' || o.dead || o.drv || Math.abs(o.y - v.y) > 1.5) continue; const dx = o.x - v.x, dz = o.z - v.z, d = hyp(dx, dz), a = Math.atan2(dz, dx); if (d < bd && Math.abs(angDiff(a, v.ang)) < 0.75 && !vehAhead(v, C, a, Math.max(1, d - C.len / 2))) { bd = d; best = o; } }
  return best && { x: best.x, z: best.z, vx: 0, vz: 0, alive: true, veh: null };
}
/* 一部車（中心、朝向、長、闊）有沒有給坦克壓着：把它分成三行五點來量 */
function xUnder(v, x, z, ang, len, wid, pad) {
  const C = CFG.VEH[v.kind], c = Math.cos(ang), s = Math.sin(ang); for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const a = i / 4 * len, b = j / 2 * wid, l = vehLocal(v, x + a * c - b * s, z + a * s + b * c); if (Math.abs(l[0]) < C.len / 2 + pad && Math.abs(l[1]) < C.wid / 2) return true; } return false;
}
function xRoll(v, dt) {
  const jolt = () => { v.spd *= 0.75; v.bump = 0.3; if (v.drv && v.drv.isP) GS.shake = Math.max(GS.shake, 0.5); };
  for (const o of GS.vehs) { if (o === v || o.dead || Math.abs(o.y - v.y) > 2 || hyp(o.x - v.x, o.z - v.z) > 9 || !xSoft(v, o)) continue; const C = CFG.VEH[o.kind], front = vehLocal(v, o.x, o.z)[0] * v.spd > 0; if (!xUnder(v, o.x, o.z, o.ang, C.len, C.wid, front ? 0.3 : -0.3)) continue; o.flat = true; hurtVeh(o, 1e9, v.drv); jolt(); }
  for (const b of GS.barrs) { if (!b.soft || Math.abs(b.y - v.y) > 2 || !xUnder(v, b.x, b.z, b.ang + Math.PI / 2, (b.hl + b.r) * 2, b.r * 2, 0.3)) continue; if (!b.flat) { b.flat = true; xCrush(b.x, b.y, b.z); jolt(); } xPress(b, v, dt); }
  const d = v.spd < 0 ? -1 : 1, dx = Math.cos(v.ang) * d, dz = Math.sin(v.ang) * d; frailNear(v.x, v.z, 8, f => { if (!frailOn(v, f)) return; frailBreak(f, dx, dz, v); v.spd *= FRAIL[f.k].drag; if (v.drv && v.drv.isP) GS.shake = Math.max(GS.shake, FRAIL[f.k].jolt); });
}
/* 坦克壓在扁了的車上面：回傳車身抬高多少；v.climb＝車頭仰起多少（爬上去的時候仰，落下來的時候俯） */
function xOver(v) {
  let h = 0; v.climb = 0; const len = CFG.VEH[v.kind].len / 2; for (const b of GS.barrs) { if (!b.flat || Math.abs(b.y - v.y) > 2 || !xUnder(v, b.x, b.z, b.ang + Math.PI / 2, (b.hl + b.r) * 2, b.r * 2, -0.4)) continue; const l = clamp(vehLocal(v, b.x, b.z)[0] / (len + b.r), -1, 1); h = Math.max(h, 0.42 * (1 - 0.6 * l * l)); v.climb = l * 0.11; }
  return h;
}
/* 壓扁一部車的準備：把每一塊面分成不夠半米的小格（細格才塌得下去），算好每一點壓下去之後的位置——車頂塌到膝蓋高，兩側向外凸，高低不平 */
function xDent(b) {
  const g0 = b.mesh.geometry, P = g0.attributes.position.array, K = g0.attributes.color.array, I = g0.index.array, p = [], c = [], ix = [], H = CFG.VEH[b.kind].hgt, d = (i, j) => hyp3(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]), put = (i, w) => { let x = 0, y = 0, z = 0; for (const [k, a] of w) { x += P[k * 3] * a; y += P[k * 3 + 1] * a; z += P[k * 3 + 2] * a; } p.push(x, y, z); c.push(K[i * 3], K[i * 3 + 1], K[i * 3 + 2]); return p.length / 3 - 1; };
  for (let t = 0; t < I.length; t += 3) { const A = I[t], B = I[t + 1], C = I[t + 2]; if (I[t + 3] === A && I[t + 4] === C && t + 5 < I.length) {          /* 四邊形 A B C D */
      const D = I[t + 5], m = Math.min(12, Math.ceil(Math.max(d(A, B), d(D, C)) / 0.45)), n = Math.min(12, Math.ceil(Math.max(d(B, C), d(A, D)) / 0.45)), v0 = p.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const u = i / m, v = j / n; put(A, [[A, (1 - u) * (1 - v)], [B, u * (1 - v)], [C, u * v], [D, (1 - u) * v]]); }
      for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const q = v0 + j * (m + 1) + i, r = q + m + 1; ix.push(q, q + 1, r + 1, q, r + 1, r); } t += 3; }
    else ix.push(put(A, [[A, 1]]), put(A, [[B, 1]]), put(A, [[C, 1]])); }
  const N = p.length / 3, to = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], q = hash2(Math.round(x * 2.6), Math.round(z * 2.6) + 17), w = hash2(Math.round(x * 2.6) + 41, Math.round(z * 2.6)), u = clamp(y / H, 0, 1);
    to[i * 3] = x + (w - 0.5) * 0.3 * u; to[i * 3 + 1] = y < 0.3 ? y * 0.8 : 0.24 + (y - 0.3) * 0.2 + (q - 0.3) * 0.34 * u; to[i * 3 + 2] = z * (1 + 0.18 * u) + (q - 0.5) * 0.22 * u; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); b.mesh.geometry = g; return { g, from: Float32Array.from(p), to, k: new Float32Array(N), n: 0, snd: 0 };
}
/* 坦克 v 輾着 b：車底下的每一點往下塌，兩旁 drag 米之內的跟着扯低，越遠扯得越少；再遠的保持原狀 */
function xPress(b, v, dt) {
  const D = b.dent || (b.dent = xDent(b)), C = CFG.VEH[v.kind], P = D.g.attributes.position.array, N = D.k.length, a = b.ang + Math.PI / 2 - v.ang, c = Math.cos(a), s = Math.sin(a), o = vehLocal(v, b.x, b.z), ox = o[0], oz = o[1], hl = C.len / 2 + 0.15, hw = C.wid / 2 + 0.1, drag = 3.4; let moved = 0;
  for (let i = 0; i < N; i++) { const x = D.from[i * 3], z = D.from[i * 3 + 2], l = ox + x * c - z * s, w = Math.abs(oz + x * s + z * c) - hw; if (l > hl || l < -hl || w > drag) continue; const to = w <= 0 ? 1 : 1 - w / drag, k0 = D.k[i]; if (k0 >= to) continue;
    const k = D.k[i] = Math.min(to, k0 + dt * 6), e = ease(k); D.n += k - k0; moved++; for (let j = i * 3; j < i * 3 + 3; j++) P[j] = lerp(D.from[j], D.to[j], e); }
  if (!moved) return; D.g.attributes.position.needsUpdate = true; D.g.computeVertexNormals(); b.h = CFG.VEH[b.kind].hgt * (1 - 0.62 * D.n / N);          // D.n＝所有點塌了多少，加起來
  if (GS.t > D.snd) { D.snd = GS.t + 0.3; const p = vehWorld(v, clamp(ox, -hl, hl), clamp(oz, -hw, hw)); sfx('clank', p[0], p[1], 0.8); fxSpark(p[0], b.y + 0.5, p[1], 0xffe3a6, 5); fxDust(p[0], b.y + 0.4, p[1], 0x8d8a84, 5); }
}
function xCrush(x, y, z) { sfx('crash', x, z, 1.4); sfx('clank', x, z, 1); fxSpark(x, y + 0.7, z, 0xffe3a6, 10); fxDust(x, y + 0.4, z, 0x8d8a84, 16); for (let k = 0; k < Math.round(12 * FX.rate); k++) fx(0, x + rnd(-1, 1), y + 0.8, z + rnd(-1, 1), rnd(-4, 4), rnd(1.5, 4), rnd(-4, 4), rnd(0.5, 0.9), 0.05, 0.03, 0xcfe0e8, 0.9, 12, 0.3); }
