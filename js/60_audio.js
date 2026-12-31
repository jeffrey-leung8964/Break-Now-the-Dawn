/* ==========================================================================
   8. 聲音：全部用 WebAudio 即場合成，沒有任何音效檔

   做法：
   - 不用「一下噪音＋一個滑音的方波／鋸齒波」——那是街機聲的來源。每個聲音由幾層疊成：
     經濾波的噪音（敲擊、摩擦、氣流）、很低的正弦（身體／地面的悶響）、幾個不成和聲的短促泛音（金屬）。
   - 距離：越遠越細聲，高頻先掉（19 kHz → 遠處只剩一兩千赫），而且遲到（聲速 343 m/s，100 米遲 0.3 秒）。
   - 隔着牆的聲音又悶又細；身後的聲音略暗。
   - 殘響：兩個自己算出來的脈衝響應——街上（樓宇之間的幾下回聲＋一秒多的尾巴）和室內（議事廳）。
   - 總線上有壓縮器，幾十個人同時開火也不會爆音；整體音量偏低，不搶耳。
   - 腳步聲（自己和身邊的人）、引擎、火的劈啪、催淚彈的嘶嘶聲、很輕的城市底噪都是持續的聲源。
   ========================================================================== */
const AU = { ctx: null, master: null, game: null, wetO: null, wetI: null, b: null, last: {}, ring: new Uint16Array(64), ri: 0, rt: 0, lp: null, eng: null, an: null, buf: null, px: 0, pz: 0, acc: 0, air: 0, tk: 0, et: 0, surf: 0, airG: 0.5, hook: false, wk: 0, ct: 0, stall: 0, mute: 0, dev: 0, rst: 0, re: 0 };

/* ---------- 噪音素材（可以無縫循環；統一成 RMS 0.35） ---------- */
function auNoise(c, sec, kind) {                 // kind 0 白噪、1 粉紅噪、2 低頻隆隆（白噪過 150 Hz 低通）
  const sr = c.sampleRate, n = (sr * sec) | 0, N = (sr * 0.06) | 0, raw = new Float32Array(n + N); let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < n + N; i++) { const w = Math.random() * 2 - 1;
    if (kind === 1) { b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; raw[i] = b0 + b1 + b2 + w * 0.1848; }
    else if (kind === 2) { last = (last + 0.02 * w) / 1.02; raw[i] = last; } else raw[i] = w; }
  const buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0); let e = 0;
  for (let i = 0; i < n; i++) { let v = raw[i + N]; if (i >= n - N) { const k = (i - (n - N)) / N; v = v * (1 - k) + raw[i - (n - N)] * k; } d[i] = v; e += v * v; }
  const s = 0.35 / Math.sqrt(e / n || 1); for (let i = 0; i < n; i++) d[i] *= s; return buf;
}
function auCrackle(c) {                          // 火：悶悶的呼呼聲上面，幾十下長短大小不一的劈啪
  const sr = c.sampleRate, n = sr * 3, buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0), base = auNoise(c, 3, 2).getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = base[i] * 0.45;
  for (let k = 0; k < 90; k++) { const p = (Math.random() * n) | 0, amp = Math.pow(Math.random(), 2.4) * 0.9 + 0.05, tau = 10 + Math.random() * 70, len = (tau * 6) | 0; let y = 0;
    for (let j = 0; j < len; j++) { y += ((Math.random() * 2 - 1) - y) * 0.55; d[(p + j) % n] += y * amp * Math.exp(-j / tau); } }
  return buf;
}
/* 脈衝響應：幾下離散的早期反射＋指數衰減、越來越暗的尾巴 */
function auIR(c, len, decay, k0, k1, echoes) {
  const sr = c.sampleRate, n = (sr * len) | 0, buf = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, k = k1 + (k0 - k1) * Math.exp(-t / (decay * 0.6)); lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-t / decay) * Math.min(1, t / 0.008); }
    for (const e of echoes) { const i0 = (e[0] * (ch ? 1.09 : 0.94) * sr) | 0; let y = 0; for (let j = 0; j < 700 && i0 + j < n; j++) { y += ((Math.random() * 2 - 1) - y) * 0.35; d[i0 + j] += y * e[1] * Math.exp(-j / 160); } } }
  return buf;
}
function auBuffers(c) {
  return { white: auNoise(c, 2, 0), pink: auNoise(c, 2, 1), brown: auNoise(c, 2, 2), crackle: auCrackle(c),
    irO: auIR(c, 1.8, 0.42, 0.45, 0.07, [[0.085, 0.9], [0.16, 0.6], [0.29, 0.4]]), irI: auIR(c, 1.3, 0.3, 0.6, 0.16, [[0.028, 0.8], [0.052, 0.6], [0.09, 0.45]]) };
}

/* ---------- 兩種聲層 ---------- */
/* 噪音層。g 是「相當於這個振幅的純音」的響度：濾波越窄，漏過來的能量越少，所以按通帶闊度補回來。 */
function aN(c, o, t, dur, type, f0, f1, q, g, atk, buf) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain(), ny = c.sampleRate / 2, kind = buf || 'white', fm = f1 ? Math.sqrt(f0 * f1) : f0;
  let frac = 1;
  if (kind === 'white') frac = (type === 'lowpass' ? fm : type === 'highpass' ? ny - fm : fm / (q || 1)) / ny;
  else if (kind === 'pink') { const lo = type === 'lowpass' ? 20 : type === 'highpass' ? fm : fm / Math.pow(2, 0.5 / (q || 1)), hi = type === 'lowpass' ? fm : type === 'highpass' ? 20000 : fm * Math.pow(2, 0.5 / (q || 1)); frac = Math.log2(Math.max(1.05, hi / lo)) / 10; }
  const gn = g * 2.04 / Math.sqrt(clamp(frac, 0.0016, 1));
  s.buffer = AU.b[kind]; s.loop = true; f.type = type; f.Q.value = type === 'bandpass' ? (q || 1) : 0;
  f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(gn, t + (atk || 0.002)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(e); e.connect(o); s.start(t, Math.random() * 1.6); s.stop(t + dur + 0.03);
}
/* 純音層（正弦）：只用來做低頻的悶響和金屬的幾個短泛音 */
function aT(c, o, t, dur, f0, f1, g, atk) {
  const s = c.createOscillator(), e = c.createGain(); s.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + (atk || 0.003)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(e); e.connect(o); s.start(t); s.stop(t + dur + 0.03);
}

/* ---------- 每個聲音的配方 ----------
   g 整體音量；ref 參考距離（米：到這個距離剩一半響度，槍聲和爆炸傳得遠，腳步傳得近）；wet 殘響比例；
   f(c, o, t, v) 在時間 t 把各層接到 o，v 是每次略有不同的音高係數；傳回長度（秒）。 */
const SND = {
  /* 霰彈槍（橡膠彈）：一下短促的爆裂、中低頻的轟、胸口感覺到的悶響，然後是空氣裡的餘響 */
  shot: { g: 0.5, ref: 26, wet: 0.3, f(c, o, t, v) { aN(c, o, t, 0.04, 'highpass', 1400 * v, 0, 0, 0.5, 0.001); aN(c, o, t, 0.17, 'bandpass', 480 * v, 170, 0.8, 0.7); aT(c, o, t, 0.15, 118 * v, 44, 0.7, 0.002); aN(c, o, t + 0.02, 0.55, 'lowpass', 1500, 420, 0, 0.16, 0.02, 'pink'); return 0.6; } },
  /* 催淚彈發射器：空心管的「噗」 */
  pop: { g: 0.42, ref: 22, wet: 0.28, f(c, o, t, v) { aT(c, o, t, 0.2, 150 * v, 52, 0.8, 0.003); aN(c, o, t, 0.18, 'lowpass', 600, 0, 0, 0.45, 0.003, 'pink'); aN(c, o, t, 0.13, 'bandpass', 320 * v, 0, 4, 0.4); aN(c, o, t, 0.012, 'highpass', 2500, 0, 0, 0.12, 0.001); return 0.3; } },
  /* 胡椒球發射器：壓縮氣噴出來短促的一聲「啪」；胡椒球碎開：膠殼裂開的一下和一小團粉；倒進彈斗的胡椒球在膠斗裡滾；蓋好彈斗 */
  pball: { g: 0.36, ref: 14, wet: 0.14, f(c, o, t, v) { aN(c, o, t, 0.05, 'bandpass', 2300 * v, 900, 0.9, 0.6, 0.001); aN(c, o, t, 0.09, 'highpass', 3800, 0, 0, 0.16, 0.002); aT(c, o, t, 0.05, 240 * v, 120, 0.3, 0.001); return 0.1; } },
  burst: { g: 0.3, ref: 8, wet: 0.06, gap: 0.03, f(c, o, t, v) { aN(c, o, t, 0.02, 'bandpass', 2900 * v, 0, 2.5, 0.5, 0.001); aN(c, o, t + 0.005, 0.07, 'lowpass', 1100 * v, 500, 0, 0.3, 0.002); return 0.08; } },
  ball: { g: 0.3, ref: 5, wet: 0.04, f(c, o, t, v) { for (let k = 0; k < 3; k++) aN(c, o, t + k * 0.05 + Math.random() * 0.02, 0.016, 'bandpass', (2000 + Math.random() * 1400) * v, 0, 5, 0.3, 0.001); return 0.17; } },
  lid: { g: 0.36, ref: 6, wet: 0.05, f(c, o, t, v) { aN(c, o, t, 0.018, 'bandpass', 2600 * v, 0, 3, 0.5, 0.001); aN(c, o, t, 0.03, 'lowpass', 600, 0, 0, 0.3, 0.001); return 0.05; } },
  /* 弓：弦拍在弓臂上的一下、弦的低鳴、箭離弦的風聲 */
  bow: { g: 0.5, ref: 9, wet: 0.08, f(c, o, t, v) { aN(c, o, t, 0.02, 'highpass', 2200, 0, 0, 0.3, 0.001); aT(c, o, t, 0.22, 108 * v, 90 * v, 0.26, 0.002); aT(c, o, t, 0.12, 214 * v, 182 * v, 0.1, 0.002); aT(c, o, t, 0.08, 430 * v, 380 * v, 0.06, 0.002); aN(c, o, t, 0.18, 'bandpass', 900, 500, 0.6, 0.17, 0.03, 'pink'); return 0.25; } },
  /* 彈弓：橡筋彈回來的一下 */
  sling: { g: 0.5, ref: 8, wet: 0.06, f(c, o, t, v) { aN(c, o, t, 0.03, 'bandpass', 2600 * v, 0, 1.2, 0.35, 0.001); aN(c, o, t + 0.012, 0.012, 'highpass', 4000, 0, 0, 0.15, 0.001); aT(c, o, t, 0.07, 180 * v, 120, 0.1); return 0.1; } },
  /* 巨型彈弓放手：橡筋「嘭」一聲彈出去、木架震一下、爆竹飛走的風聲 */
  cata: { g: 0.5, ref: 14, wet: 0.14, f(c, o, t, v) { aN(c, o, t, 0.035, 'bandpass', 1900 * v, 0, 1.2, 0.55, 0.001); aT(c, o, t, 0.3, 92 * v, 70 * v, 0.5, 0.002); aT(c, o, t, 0.16, 184 * v, 150 * v, 0.16, 0.002); aN(c, o, t + 0.02, 0.3, 'bandpass', 700, 1500, 0.7, 0.24, 0.06, 'pink'); aN(c, o, t + 0.07, 0.07, 'bandpass', 520 * v, 0, 2.5, 0.45); aN(c, o, t + 0.07, 0.05, 'lowpass', 300, 0, 0, 0.3); return 0.4; } },
  /* 絞盤：棘輪「咯」一下 */
  ratchet: { g: 0.32, ref: 7, wet: 0.05, gap: 0.05, f(c, o, t, v) { aN(c, o, t, 0.018, 'bandpass', 2300 * v, 0, 3, 0.4, 0.001); aN(c, o, t, 0.03, 'bandpass', 780 * v, 0, 2.5, 0.3, 0.001); return 0.05; } },
  /* 投擲：手臂揮出去的風聲和衣服的摩擦 */
  throw: { g: 0.5, ref: 7, wet: 0.04, f(c, o, t, v) { aN(c, o, t, 0.24, 'bandpass', 600 * v, 1200 * v, 0.7, 0.22, 0.09, 'pink'); aN(c, o, t, 0.08, 'highpass', 3000, 0, 0, 0.04, 0.02); return 0.26; } },
  /* 揮棍 */
  swing: { g: 0.5, ref: 7, wet: 0.04, f(c, o, t, v) { aN(c, o, t, 0.17, 'bandpass', 900 * v, 2200 * v, 0.9, 0.26, 0.05, 'pink'); return 0.2; } },
  /* 揮藤條：又尖又短的破風聲；揮開山刀：闊一點的風聲，帶一絲金屬的顫音 */
  whip: { g: 0.5, ref: 8, wet: 0.05, f(c, o, t, v) { aN(c, o, t, 0.13, 'bandpass', 2400 * v, 5600 * v, 2.4, 0.42, 0.035); aN(c, o, t + 0.05, 0.06, 'highpass', 4200, 0, 0, 0.08, 0.02); return 0.15; } },
  blade: { g: 0.5, ref: 8, wet: 0.06, f(c, o, t, v) { aN(c, o, t, 0.2, 'bandpass', 1100 * v, 3000 * v, 1.1, 0.3, 0.06, 'pink'); aT(c, o, t + 0.04, 0.22, 3150 * v, 3080 * v, 0.022, 0.03); aT(c, o, t + 0.04, 0.16, 5240 * v, 0, 0.012, 0.03); return 0.26; } },
  /* 打中人：悶響、拍擊、身上裝備的一下碰撞 */
  hit: { g: 0.36, ref: 9, wet: 0.1, f(c, o, t, v) { aT(c, o, t, 0.09, 95 * v, 60, 0.55); aN(c, o, t, 0.06, 'lowpass', 900 * v, 0, 0, 0.4); aN(c, o, t + 0.01, 0.035, 'bandpass', 2400 * v, 0, 2, 0.1); return 0.12; } },
  /* 藤條打中：清脆的一下；開山刀砍中：又沉又實的一下 */
  lash: { g: 0.36, ref: 10, wet: 0.1, f(c, o, t, v) { aN(c, o, t, 0.02, 'highpass', 2600 * v, 0, 0, 0.55, 0.0008); aN(c, o, t, 0.05, 'bandpass', 1500 * v, 0, 1.4, 0.4, 0.001); aT(c, o, t, 0.04, 190 * v, 120, 0.16, 0.001); return 0.08; } },
  chop: { g: 0.38, ref: 10, wet: 0.1, f(c, o, t, v) { aT(c, o, t, 0.12, 105 * v, 52, 0.6, 0.002); aN(c, o, t, 0.08, 'lowpass', 1300 * v, 500, 0, 0.55, 0.001); aN(c, o, t, 0.014, 'highpass', 3000, 0, 0, 0.16, 0.0008); aT(c, o, t, 0.09, 2250 * v, 0, 0.03, 0.001); return 0.14; } },
  /* 盾牌擋住：膠盾的「篤」 */
  block: { g: 0.34, ref: 10, wet: 0.1, f(c, o, t, v) { aN(c, o, t, 0.07, 'bandpass', 700 * v, 0, 3, 0.6); aN(c, o, t, 0.012, 'highpass', 2500, 0, 0, 0.2, 0.001); aT(c, o, t, 0.06, 240 * v, 200 * v, 0.2); return 0.1; } },
  /* 打中車身：鐵皮 */
  clank: { g: 0.36, ref: 12, wet: 0.14, f(c, o, t, v) { aN(c, o, t, 0.12, 'bandpass', 1800 * v, 0, 5, 0.35); aN(c, o, t, 0.08, 'lowpass', 300, 0, 0, 0.45); aT(c, o, t, 0.18, 523 * v, 0, 0.08, 0.001); aT(c, o, t, 0.12, 1370 * v, 0, 0.05, 0.001); aT(c, o, t, 0.08, 2210 * v, 0, 0.035, 0.001); return 0.2; } },
  /* 命中提示：很輕的一下，不是「叮」 */
  mark: { g: 0.3, ref: 9, wet: 0, f(c, o, t, v) { aN(c, o, t, 0.03, 'bandpass', 1100 * v, 0, 1.5, 0.3, 0.001); aN(c, o, t, 0.02, 'lowpass', 300, 0, 0, 0.15); return 0.05; } },
  /* 擊倒提示：比命中提示沉一點、長一點，後面跟一下輕的 */
  down: { g: 0.32, ref: 9, wet: 0, f(c, o, t, v) { aT(c, o, t, 0.1, 150 * v, 72, 0.5, 0.002); aN(c, o, t, 0.035, 'bandpass', 900 * v, 0, 1.2, 0.32, 0.001); aN(c, o, t + 0.075, 0.045, 'bandpass', 1500 * v, 0, 2, 0.26, 0.001); return 0.14; } },
  /* 自己中招 */
  hurt: { g: 0.4, ref: 9, wet: 0, f(c, o, t, v) { aT(c, o, t, 0.14, 84 * v, 50, 0.6); aN(c, o, t, 0.1, 'lowpass', 1200, 400, 0, 0.5); return 0.16; } },
  /* 有人倒下：衣服的窸窣，然後身體和裝備着地 */
  ko: { g: 0.4, ref: 9, wet: 0.12, gap: 0.08, f(c, o, t, v) { aN(c, o, t, 0.2, 'bandpass', 1800, 0, 0.8, 0.09, 0.05); aT(c, o, t + 0.3, 0.16, 80 * v, 48, 0.5); aN(c, o, t + 0.3, 0.12, 'lowpass', 850, 0, 0, 0.45); aN(c, o, t + 0.34, 0.05, 'bandpass', 3000 * v, 0, 2, 0.1); aN(c, o, t + 0.5, 0.08, 'lowpass', 300, 0, 0, 0.18); return 0.6; } },
  /* 汽油彈：玻璃樽落地碎開——一下清脆的破裂聲、幾個很高的短泛音（玻璃的「叮」）、碎片散落的零星聲響；火燒起來的那一下只是很輕的襯底 */
  glass: { g: 0.42, ref: 16, wet: 0.2, f(c, o, t, v) {
      aN(c, o, t, 0.007, 'highpass', 1800, 0, 0, 0.9, 0.0005); aN(c, o, t, 0.13, 'highpass', 4600, 0, 0, 0.75, 0.001); aN(c, o, t, 0.06, 'bandpass', 3200 * v, 0, 1.4, 0.5, 0.001);
      for (let k = 0; k < 6; k++) aT(c, o, t + rnd(0, 0.012), rnd(0.04, 0.13), rnd(2300, 7200) * v, 0, rnd(0.05, 0.11), 0.0008);
      for (let k = 0; k < 9; k++) { const d = rnd(0.03, 0.42); aN(c, o, t + d, rnd(0.02, 0.05), 'bandpass', rnd(4200, 10000), 0, 9, rnd(0.1, 0.22) * (1 - d * 1.4), 0.0008); }
      aN(c, o, t + 0.08, 0.5, 'lowpass', 500, 1500, 0, 0.14, 0.1, 'pink'); aT(c, o, t + 0.08, 0.22, 80, 55, 0.05, 0.03); return 0.6; } },
  /* 催淚彈落地開始噴煙：罐子磕在地上，然後嘶嘶聲 */
  hiss: { g: 0.5, ref: 12, wet: 0.08, gap: 0.2, f(c, o, t, v) { aN(c, o, t, 0.04, 'bandpass', 2800 * v, 0, 6, 0.15, 0.001); aN(c, o, t, 1.6, 'bandpass', 5200 * v, 0, 0.8, 0.14, 0.05); aN(c, o, t, 1.0, 'bandpass', 2200, 0, 1, 0.05, 0.05); return 1.6; } },
  /* 一串爆竹：一秒多的連珠炮——每一下都很短很脆，越到後面越密；最後一下最響，帶一點低頻，然後是散開的回聲 */
  crackers: { g: 0.5, ref: 30, wet: 0.36, f(c, o, t, v) {
      for (let k = 0; k < 22; k++) { const d = 1.2 * Math.pow(k / 22, 0.9) + rnd(0, 0.02), a = rnd(0.45, 0.9);
        aN(c, o, t + d, 0.01, 'highpass', 2600 * v, 0, 0, a, 0.0005); aN(c, o, t + d, rnd(0.04, 0.07), 'bandpass', rnd(1300, 2800) * v, 0, 1.1, a * 0.55, 0.001); if (k % 3 === 0) aT(c, o, t + d, 0.05, rnd(150, 230), 70, a * 0.3, 0.001); }
      aN(c, o, t + 1.3, 0.03, 'highpass', 1200, 0, 0, 0.5, 0.0005); aN(c, o, t + 1.3, 0.35, 'lowpass', 1800 * v, 320, 0, 0.55, 0.002, 'pink'); aT(c, o, t + 1.3, 0.3, 95 * v, 36, 0.45, 0.002); return 1.75; } },
  /* 煙花：發射時一聲由低到高的哨音；爆開是一下悶響，接着一陣細碎的劈啪聲 */
  fwLaunch: { g: 0.36, ref: 14, wet: 0.12, f(c, o, t, v) { aN(c, o, t, 0.05, 'lowpass', 900, 0, 0, 0.4, 0.002, 'pink'); aT(c, o, t, 0.42, 950 * v, 2600 * v, 0.16, 0.02); aN(c, o, t, 0.42, 'bandpass', 1800 * v, 4200 * v, 3, 0.2, 0.03); return 0.45; } },
  firework: { g: 0.5, ref: 36, wet: 0.45, f(c, o, t, v) { aN(c, o, t, 0.03, 'highpass', 1000, 0, 0, 0.7, 0.001); aN(c, o, t, 0.45, 'lowpass', 1600 * v, 240, 0, 0.9, 0.003, 'pink'); aT(c, o, t, 0.4, 100 * v, 34, 0.7, 0.003);
      for (let k = 0; k < 16; k++) aN(c, o, t + 0.12 + Math.pow(k / 16, 1.3) * 0.75 + rnd(0, 0.03), 0.012, 'highpass', 3200, 0, 0, rnd(0.12, 0.3), 0.0005); return 1.0; } },
  /* 爆炸（車輛報廢） */
  boom: { g: 0.5, ref: 34, wet: 0.42, f(c, o, t, v) { aN(c, o, t, 0.04, 'highpass', 900, 0, 0, 0.7, 0.001); aN(c, o, t, 0.5, 'lowpass', 1400 * v, 260, 0, 1.0, 0.003, 'pink'); aT(c, o, t, 0.5, 85 * v, 30, 0.9, 0.003); for (let k = 0; k < 4; k++) aN(c, o, t + rnd(0.1, 0.5), 0.04, 'bandpass', rnd(1500, 3000), 0, 2, 0.08, 0.001); return 0.6; } },
  /* 磚頭落地、拆路障 */
  thud: { g: 0.26, ref: 10, wet: 0.1, f(c, o, t, v) { aT(c, o, t, 0.07, 110 * v, 70, 0.4); aN(c, o, t, 0.05, 'lowpass', 1100 * v, 0, 0, 0.45); aN(c, o, t, 0.025, 'bandpass', 2000, 0, 1, 0.07, 0.001); return 0.1; } },
  /* 西瓜爆開：厚皮裂開的悶響，跟着一下濕漉漉的飛濺，碎塊零零落落掉下來 */
  trip: { g: 0.5, ref: 11, wet: 0.1, f(c, o, t, v) { aN(c, o, t, 0.2, 'bandpass', 900 * v, 2600, 2.2, 0.3, 0.03); aT(c, o, t + 0.24, 0.12, 96 * v, 48, 0.8, 0.002); aN(c, o, t + 0.24, 0.08, 'lowpass', 900 * v, 260, 0, 0.7, 0.002); aN(c, o, t + 0.36, 0.12, 'lowpass', 700, 300, 0, 0.18, 0.01); return 0.5; } },
  splat: { g: 0.5, ref: 13, wet: 0.14, f(c, o, t, v) { aT(c, o, t, 0.1, 150 * v, 62, 0.6, 0.001); aN(c, o, t, 0.03, 'bandpass', 700 * v, 0, 2.4, 0.5, 0.001); aN(c, o, t + 0.015, 0.2, 'lowpass', 2300 * v, 420, 0, 0.5, 0.004); aN(c, o, t + 0.03, 0.12, 'bandpass', 1500 * v, 700, 1.1, 0.24, 0.006); for (let k = 0; k < 5; k++) aN(c, o, t + rnd(0.12, 0.42), 0.03, 'lowpass', rnd(600, 1500), 0, 0, rnd(0.08, 0.18), 0.002); return 0.5; } },
  /* 橡膠彈、箭、鋼珠打在牆或地上 */
  imp: { g: 0.4, ref: 9, wet: 0.08, gap: 0.03, f(c, o, t, v) { aN(c, o, t, 0.03, 'lowpass', 1200 * v, 0, 0, 0.35, 0.001); aN(c, o, t, 0.02, 'bandpass', 2600 * v, 0, 1.5, 0.12, 0.001); aT(c, o, t, 0.03, 140 * v, 100, 0.15, 0.001); return 0.05; } },
  /* 錘子 */
  hammer: { g: 0.38, ref: 12, wet: 0.14, f(c, o, t, v) { aN(c, o, t, 0.05, 'bandpass', 1200 * v, 0, 3, 0.45, 0.001); aT(c, o, t, 0.05, 320 * v, 260 * v, 0.18, 0.001); aN(c, o, t, 0.008, 'highpass', 3000, 0, 0, 0.2, 0.001); return 0.08; } },
  /* 路障被撞爛、車撞到東西 */
  crash: { g: 0.38, ref: 18, wet: 0.28, f(c, o, t, v) { aN(c, o, t, 0.3, 'lowpass', 1200 * v, 300, 0, 0.8); aT(c, o, t, 0.2, 70, 40, 0.5); for (let k = 0; k < 5; k++) aN(c, o, t + rnd(0.03, 0.35), rnd(0.03, 0.07), 'bandpass', rnd(800, 2500), 0, 2, 0.15, 0.001); aT(c, o, t, 0.15, 430 * v, 0, 0.05, 0.001); aT(c, o, t, 0.12, 1120 * v, 0, 0.04, 0.001); return 0.45; } },
  /* 放下一件工事：兩下碰撞和拖動的摩擦 */
  build: { g: 0.45, ref: 11, wet: 0.12, f(c, o, t, v) { aN(c, o, t, 0.06, 'bandpass', 600 * v, 0, 2.5, 0.5); aN(c, o, t + 0.09, 0.05, 'bandpass', 900 * v, 0, 2.5, 0.35); aT(c, o, t, 0.06, 120, 80, 0.3); aN(c, o, t, 0.12, 'bandpass', 1500, 0, 0.7, 0.05, 0.04, 'pink'); return 0.2; } },
  /* 胡椒噴霧：罐裡的氣連着霧噴出來，一段接一段，聽起來是連續的 */
  spray: { g: 0.4, ref: 8, wet: 0.04, f(c, o, t) { aN(c, o, t, 0.012, 'bandpass', 2100, 0, 2, 0.2, 0.002); aN(c, o, t, 0.2, 'bandpass', 5600, 4200, 0.7, 0.16, 0.01); return 0.22; } },
  /* 一大包墨水打在牆上：又濕又悶的一下，跟着往下滴 */
  ink: { g: 0.5, ref: 9, wet: 0.08, f(c, o, t, v) { aN(c, o, t, 0.15, 'lowpass', 1100 * v, 240, 0.8, 0.6, 0.003); aN(c, o, t + 0.04, 0.22, 'bandpass', 460 * v, 170, 1.1, 0.34, 0.012); aN(c, o, t + 0.3, 0.05, 'bandpass', 900, 500, 2, 0.1, 0.004); } },
  /* 電箱短路：連着幾下爆響和電流聲 */
  spark: { g: 0.55, ref: 16, wet: 0.14, f(c, o, t, v) { for (let k = 0; k < 7; k++) aN(c, o, t + k * 0.07 + Math.random() * 0.05, 0.03, 'highpass', 2400 * v, 0, 1, 0.5 - k * 0.05, 0.001); aT(c, o, t, 0.5, 100, 96, 0.35, 0.004); aN(c, o, t, 0.4, 'bandpass', 3200, 1200, 3, 0.16, 0.01); } },
  /* 車門 */
  door: { g: 0.22, ref: 10, wet: 0.1, f(c, o, t, v) { aT(c, o, t, 0.09, 100 * v, 60, 0.5); aN(c, o, t, 0.07, 'lowpass', 800, 0, 0, 0.55); aN(c, o, t + 0.03, 0.014, 'bandpass', 2400, 0, 2, 0.22, 0.001); return 0.12; } },
  /* 小巴的時速顯示器超速時的提示聲：兩下又尖又平的「嗶」 */
  beep: { g: 0.16, ref: 9, wet: 0, f(c, o, t, v) { aT(c, o, t, 0.085, 2850, 2850, 0.5, 0.002); aT(c, o, t + 0.14, 0.085, 2850, 2850, 0.5, 0.002); aT(c, o, t, 0.085, 5700, 5700, 0.08, 0.002); aT(c, o, t + 0.14, 0.085, 5700, 5700, 0.08, 0.002); return 0.24; } },
  /* 介面：很輕的「嗒」 */
  ui: { g: 0.3, ref: 9, wet: 0, menu: true, f(c, o, t, v) { aN(c, o, t, 0.018, 'bandpass', 1800 * v, 0, 2, 0.22, 0.001); aN(c, o, t, 0.02, 'lowpass', 400, 0, 0, 0.12, 0.001); return 0.04; } },
  /* 急救包：拉開拉鏈、撕開包裝／纏繃帶的沙沙聲／拉緊、拍一下 */
  medOpen: { g: 0.34, ref: 5, wet: 0.03, f(c, o, t, v) { aN(c, o, t, 0.17, 'bandpass', 2400 * v, 5200 * v, 1.4, 0.22, 0.012); aN(c, o, t + 0.24, 0.06, 'bandpass', 3600, 2300, 1.6, 0.17, 0.004); aN(c, o, t + 0.33, 0.1, 'highpass', 4200, 0, 0, 0.09, 0.012); return 0.45; } },
  medWrap: { g: 0.3, ref: 5, wet: 0.03, f(c, o, t, v) { aN(c, o, t, 0.2, 'bandpass', 1700 * v, 1100, 0.8, 0.16, 0.05, 'pink'); aN(c, o, t + 0.26, 0.18, 'bandpass', 1400 * v, 2000, 0.8, 0.14, 0.05, 'pink'); return 0.45; } },
  medDone: { g: 0.32, ref: 5, wet: 0.03, f(c, o, t, v) { aN(c, o, t, 0.09, 'bandpass', 1500 * v, 900, 1, 0.2, 0.012, 'pink'); aN(c, o, t + 0.1, 0.03, 'lowpass', 900, 0, 0, 0.3, 0.002); aT(c, o, t + 0.1, 0.05, 150, 90, 0.2, 0.002); return 0.16; } },
  /* 逐粒上彈 */
  shell: { g: 0.4, ref: 6, wet: 0.05, f(c, o, t, v) { aN(c, o, t, 0.02, 'bandpass', 3200 * v, 0, 4, 0.28, 0.001); aN(c, o, t + 0.015, 0.035, 'bandpass', 1400 * v, 0, 2, 0.15, 0.001); aN(c, o, t, 0.02, 'lowpass', 500, 0, 0, 0.18, 0.001); return 0.06; } },
  /* 拉唧筒：向後、向前兩下 */
  pump: { g: 0.42, ref: 7, wet: 0.06, f(c, o, t, v) { aN(c, o, t, 0.05, 'bandpass', 1600 * v, 0, 1.5, 0.3, 0.01); aN(c, o, t + 0.11, 0.04, 'bandpass', 2100 * v, 0, 2, 0.4, 0.001); aN(c, o, t + 0.11, 0.03, 'lowpass', 400, 0, 0, 0.35, 0.001); aN(c, o, t + 0.11, 0.008, 'highpass', 4000, 0, 0, 0.12, 0.001); return 0.18; } },
  /* 連續擊倒／彩蛋的提示：一下木頭的輕敲和一口氣 */
  cue: { g: 0.4, ref: 9, wet: 0.2, f(c, o, t, v) { aN(c, o, t, 0.05, 'bandpass', 500, 0, 3, 0.2, 0.001); aN(c, o, t, 0.5, 'bandpass', 700, 1400, 0.8, 0.1, 0.2, 'pink'); return 0.5; } },
  /* 完場：沒有旋律，只是一下遠遠的悶響；勝出的那下往上亮、落敗的往下沉 */
  win: { g: 0.5, ref: 9, wet: 0.35, f(c, o, t, v) { aT(c, o, t, 0.9, 110, 62, 0.45, 0.01); aN(c, o, t, 0.4, 'lowpass', 700, 0, 0, 0.3, 0.005); aN(c, o, t, 1.6, 'bandpass', 700, 2000, 0.6, 0.2, 0.5, 'pink'); return 1.7; } },
  lose: { g: 0.5, ref: 9, wet: 0.35, f(c, o, t, v) { aT(c, o, t, 1.2, 96, 48, 0.45, 0.01); aN(c, o, t, 0.6, 'lowpass', 500, 0, 0, 0.3, 0.005); aN(c, o, t, 1.8, 'bandpass', 1400, 400, 0.6, 0.16, 0.3, 'pink'); return 1.9; } },
  /* 腳步：按地面分三種——混凝土／柏油（腳跟、腳尖兩下）、地毯、草地 */
  step: { g: 0.3, ref: 6, wet: 0.06, gap: 0.03, f(c, o, t, v) { const s = AU.surf;
      if (s === 2) { aN(c, o, t, 0.05, 'lowpass', 500 * v, 0, 0, 0.3); aT(c, o, t, 0.05, 80 * v, 60, 0.18); }
      else if (s === 1) { aN(c, o, t, 0.07, 'bandpass', 1400 * v, 0, 0.6, 0.14, 0.015, 'pink'); aN(c, o, t, 0.04, 'lowpass', 400, 0, 0, 0.25); }
      else { aN(c, o, t, 0.035, 'lowpass', 900 * v, 0, 0, 0.4, 0.001); aN(c, o, t + rnd(0.06, 0.09), 0.03, 'bandpass', 1800 * v, 0, 1, 0.14, 0.003); aT(c, o, t, 0.04, 90 * v, 65, 0.22, 0.001); }
      return 0.14; } },
  /* 跳下來着地 */
  land: { g: 0.15, ref: 8, wet: 0.08, f(c, o, t, v) { aN(c, o, t, 0.07, 'lowpass', 700 * v, 0, 0, 0.7); aT(c, o, t, 0.1, 85 * v, 50, 0.55); aN(c, o, t + 0.02, 0.04, 'bandpass', 2500, 0, 2, 0.08, 0.001); return 0.14; } }
};

/* 瀏覽器可以隨時把聲音停掉（切換分頁、來電、換了耳機）：一有操作、分頁回到前面，或者每秒檢查到停了，就叫它繼續 */
function audioWake() { const c = AU.ctx; if (!c || c.state === 'running' || c.state === 'closed') return; try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 這個瀏覽器不讓它繼續：等下一次操作 */ } }
/* 整套重建。幾種情況（見 audioRun）：聲音的時鐘不走了（輸出裝置出錯，狀態卻仍然是 running）；總線輸出變成死寂或者壞數值（某個濾波器或壓縮器的內部狀態壞了，之後所有聲音都出不來）；
   換了輸出裝置（插拔耳機、藍牙斷線：舊的裝置可能已經不存在）；這一套被關掉了。開不出新的一套（裝置未準備好、瀏覽器同時只准開幾套）不要緊：audioTick 每兩秒再試 */
function audioDrop() { const old = AU.ctx; AU.ctx = AU.master = AU.game = AU.wetO = AU.wetI = AU.lp = AU.eng = AU.an = null; AU.last = {}; AU.stall = AU.mute = AU.dev = 0; AU.ring.fill(0);
  try { const p = old && old.state !== 'closed' ? old.close() : null; if (p && p.catch) p.catch(() => {}); } catch (e) { /* 已經關了 */ } }
function audioRestart() { audioDrop(); AU.re = 2; audioInit(); }
function audioInit() {
  if (AU.ctx) { audioWake(); return; }
  if (!AU.hook) { AU.hook = true; window.addEventListener('keydown', audioWake, true); window.addEventListener('pointerdown', audioWake, true); document.addEventListener('visibilitychange', () => { if (!document.hidden) audioWake(); });
    const md = navigator.mediaDevices; if (md && md.addEventListener) md.addEventListener('devicechange', () => { AU.dev = performance.now(); }); }
  try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = AU.ctx = new C();
    c.onstatechange = () => { if (c === AU.ctx) audioWake(); };
    AU.b = auBuffers(c);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.16; comp.connect(c.destination);
    AU.an = c.createAnalyser(); AU.an.fftSize = 256; AU.buf = new Float32Array(256); comp.connect(AU.an);          // 只用來監聽總線還有沒有聲音
    AU.master = c.createGain(); AU.master.gain.value = SAVE.opt.vol * 0.8; AU.master.connect(comp);
    AU.game = c.createGain(); AU.game.connect(AU.master);          // 遊戲裡的聲音全部經過這一條，暫停時關掉它；介面的聲音直接到總線
    const rev = (ir) => { const g = c.createGain(), cv = c.createConvolver(); cv.buffer = ir; g.connect(cv); cv.connect(AU.game); return g; };
    AU.wetO = rev(AU.b.irO); AU.wetI = rev(AU.b.irI); AU.wetO.gain.value = 1; AU.wetI.gain.value = 0;
    /* 持續的聲源：城市底噪、空氣聲、催淚彈的嘶嘶、火的劈啪、水炮的沙沙、胡椒噴霧噴着的氣流（一高一低兩層）。音量由 audioTick 控制。 */
    const loop = (buf, type, f, q, g0) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.b[buf]; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = g0; s.connect(fl); fl.connect(g); g.connect(AU.game); s.start(0, Math.random()); return g; };
    AU.lp = { bed: loop('brown', 'lowpass', 340, 0, 0.03), air: loop('pink', 'bandpass', 1000, 0.35, 0.012), gas: loop('white', 'bandpass', 5600, 0.9, 0), fire: loop('crackle', 'lowpass', 6500, 0, 0), jet: loop('white', 'bandpass', 1700, 0.5, 0), mist: loop('white', 'bandpass', 4400, 0.6, 0), mistL: loop('pink', 'bandpass', 1300, 1.1, 0) };
    /* 引擎：幾十個強弱不一的泛音組成的週期波（不是鋸齒波）過低通，再用半頻的 LFO 調幅，聽起來才一下一下、有點不順；另加一層路面的隆隆聲 */
    { const NH = 40, re = new Float32Array(NH), im = new Float32Array(NH); for (let i = 1; i < NH; i++) { const a = Math.pow(i, -0.85) * (0.55 + 0.9 * hash2(i, 7)); im[i] = a * (i % 2 ? 1 : -1); re[i] = a * (hash2(7, i) - 0.5); }
      const o = c.createOscillator(), f = c.createBiquadFilter(), am = c.createGain(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.setPeriodicWave(c.createPeriodicWave(re, im)); o.frequency.value = 27; f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 0; am.gain.value = 1; g.gain.value = 0; lfo.frequency.value = 13.5; lg.gain.value = 0.28;
      lfo.connect(lg); lg.connect(am.gain); o.connect(f); f.connect(am); am.connect(g); g.connect(AU.game); o.start(); lfo.start();
      AU.eng = { o, f, g, lfo, road: loop('brown', 'bandpass', 170, 0.6, 0) }; }
  } catch (e) { audioDrop(); }                    // 建到一半出錯：整套放棄（連同已經開了的那個 AudioContext），等下一次再試
}
function audioVol() { if (AU.master) AU.master.gain.value = SAVE.opt.vol * 0.8; }

/* 一步有多長：走得越快步幅越大（慢行 0.8 米，小跑 1.7 米，衝刺 2.1 米），所以步頻一直在每秒兩三步左右，不會跑成機關槍 */
function auStride(v) { return clamp(0.55 + v * 0.21, 0.75, 2.2); }
/* 腳下是甚麼地面：0 混凝土／柏油、1 草地、2 地毯 */
function auSurf(x, y, z) { if (!WD.surf || !inWorld(x, z)) return 0; const i = cellOf(x, z); return y > WD.terr[i] + 0.6 ? 0 : WD.surf[i]; }

/* 同時在響的聲音數。每個聲音開始時，把它響着的那段時間記在一圈每格 50 毫秒的計數裡（一圈 3.2 秒，比最長的聲音長），現在這一格的數字就是答案。
   不靠「響完回報」：回報遲了或者落空，數字卡在高位，之後所有聲音都會被當成超出上限而不響 */
function auLive(now) { let k = Math.floor((now - AU.rt) / 50); if (k > 0) { AU.rt += k * 50; if (k > 64) k = 64; while (k-- > 0) { AU.ring[AU.ri] = 0; AU.ri = (AU.ri + 1) & 63; } } return AU.ring[AU.ri]; }
function auHold(sec) { const n = Math.min(63, Math.ceil(sec * 20)); for (let i = 0; i <= n; i++) AU.ring[(AU.ri + i) & 63]++; }
/* 持續聲源的音量和頻率：目標值變了才排一次。每幀都排的話，一場下來每個參數的排程表有幾萬項 */
function auTo(p, v, t, tc) { const o = p._v; if (o !== undefined && Math.abs(v - o) <= Math.abs(o) * 0.02 + 1e-4) return; p._v = v; p.setTargetAtTime(v, t, tc); }

/* 播一個聲音。flat＝不算距離和方向（自己的腳步、介面的聲音）。
   同時在響的聲音有上限，越接近上限門檻越高：遠處的小聲先讓路。玩家自己和身邊兩米內的聲音（own）不受門檻限制——混戰時幾十個人同時出聲，自己那一下一定要聽得到。
   同一種聲音剛響過的那幾十毫秒內不重複，除非這一下響得多；自己的和別人的分開算（別人的一下不會把自己的蓋掉）。
   聲音的函數出錯不可以連累遊戲：整段包起來，出錯就當這一下沒有響。 */
function sfx(name, x, z, vol, flat) {
  const c = AU.ctx; if (!c || c.state !== 'running' || SAVE.opt.vol <= 0) return;
  const S = SND[name]; if (!S) return;
  try { sfxPlay(c, S, name, x, z, vol, flat); } catch (e) { /* 這一下不響 */ }
}
function sfxPlay(c, S, name, x, z, vol, flat) {
  const now = c.currentTime, live = auLive(performance.now());
  let g = (vol === undefined ? 1 : vol) * S.g, pan = 0, lp = 19000, wet = S.wet, del = 0, own = !!flat;
  if (!flat && PL && GS.on) { const cam = G3.camera.position, d = hyp(x - cam.x, z - cam.z), k = d / S.ref; g *= 1 / (1 + k * k); own = hyp(x - PL.x, z - PL.z) < 2;
    if (!(g >= (own ? 0.004 : live > 44 ? 0.25 : live > 36 ? 0.16 : live > 28 ? 0.09 : live > 20 ? 0.04 : live > 12 ? 0.012 : 0.004)) || live > (own ? 80 : 60)) return;
    if (d > 1) { const a = angDiff(Math.atan2(z - cam.z, x - cam.x), CAM.ang), front = Math.cos(a); pan = clamp(Math.sin(a) * 0.85, -1, 1); if (front < 0) { lp *= 1 + front * 0.35; g *= 0.92; } }
    lp = Math.min(lp, 19000 / (1 + d / 22));
    if (d > 7 && inWorld(x, z) && !rayClear(cam.x, cam.y, cam.z, x, WD.terr[cellOf(x, z)] + 1.5, z)) { lp = Math.min(lp, 1300); g *= 0.6; wet *= 0.6; }        // 隔着牆
    wet = Math.min(0.8, wet * (1 + d / 30)); del = Math.min(0.4, d / 343); }
  else if (!(g > 0) || live > 80) return;
  const L = AU.last[name] || (AU.last[name] = { t: -1, g: 0, to: -1, go: 0 });
  if (own) { if (now - L.to < (S.gap || 0.045) && g < L.go * 1.6) return; L.to = now; L.go = g; } else { if (now - L.t < (S.gap || 0.045) && g < L.g * 1.6) return; L.t = now; L.g = g; }
  const t = now + del, o = c.createGain(), f = c.createBiquadFilter(); o.gain.value = g; f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0; o.connect(f); let out = f, sd = null;
  if (!flat && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; f.connect(p); out = p; }
  out.connect(S.menu ? AU.master : AU.game); if (wet > 0.01) { sd = c.createGain(); sd.gain.value = wet; out.connect(sd); sd.connect(AU.wetO); sd.connect(AU.wetI); }
  const dur = S.f(c, o, t, 0.93 + Math.random() * 0.14); auHold(del + dur + 0.4);
  /* 響完就把這一串節點拆下來：等瀏覽器自己回收的話，混戰時每秒幾十個聲音，節點會越積越多 */
  setTimeout(() => { try { o.disconnect(); f.disconnect(); if (out !== f) out.disconnect(); if (sd) sd.disconnect(); } catch (e) { /* 那一套已經關了 */ } }, (del + dur + 0.4) * 1000);
}

/* 每幀：室內／室外的殘響、底噪、最近的火和煙、引擎、腳步。同樣不可以連累遊戲的主迴圈。
   手上沒有可用的一套（重建時開不出新的，或者被關掉了）：每兩秒再試一次，直到有聲音為止 */
function audioTick(dt) {
  try { const c = AU.ctx;
    if (!c || c.state === 'closed') { if (AU.hook && (AU.re -= dt) <= 0) audioRestart(); return; }
    audioRun(dt); } catch (e) { /* 這一幀的聲音不更新 */ }
}
function audioRun(dt) {
  const c = AU.ctx, t = c.currentTime, on = GS.on && PL, cam = G3.camera.position, off = on && UI.paused, held = off || (on && (GS.over || (GS.op && GS.op.card))); dt = Math.max(0.004, dt || 0.016);          // off：按了暫停；held：暫停、在看過場卡，或者勝負已分——引擎、水炮和噴霧的聲音都收起
  auTo(AU.game.gain, off ? 0 : 1, t, off ? 0.025 : 0.06);
  if (AU.dev && performance.now() - AU.dev > 1000) { audioRestart(); return; }                    // 輸出裝置換了（等一秒，系統把新裝置準備好）
  if (c.state === 'running') { if (t !== AU.ct) { AU.ct = t; AU.stall = 0; } else if ((AU.stall += Math.min(0.1, dt)) > 3 && performance.now() - AU.rst > 15000) { AU.rst = performance.now(); audioRestart(); return; } }
  AU.tk -= dt;
  if (AU.tk <= 0) { AU.tk = 0.2; AU.wk = (AU.wk + 1) % 5; if (c.state !== 'running' && AU.wk === 0) audioWake();
    /* 每秒聽一次總線：底噪是一直開着的，所以輸出不應該完全沒有訊號。連續幾秒死寂，或者出現壞數值，就重建 */
    if (off) AU.mute = 0; else if (AU.wk === 0 && c.state === 'running' && SAVE.opt.vol > 0) { const B = AU.buf; let pk = 0, bad = false; AU.an.getFloatTimeDomainData(B); for (let i = 0; i < B.length; i++) { const v = B[i]; if (!(v > -8 && v < 8)) bad = true; else if (v > pk) pk = v; else if (-v > pk) pk = -v; }
      AU.mute = bad ? AU.mute + 2 : pk === 0 ? AU.mute + 1 : 0; if (AU.mute >= 4 && performance.now() - AU.rst > 15000) { AU.rst = performance.now(); audioRestart(); return; } }
    const ins = on && WD.lit && litRegion(WD.lit, cam.x, cam.y, cam.z) ? 1 : 0;
    auTo(AU.wetO.gain, 1 - ins, t, 0.25); auTo(AU.wetI.gain, ins, t, 0.25);
    AU.airG = clamp(AU.airG + rnd(-0.12, 0.12), 0.25, 1);                                         // 空氣聲慢慢起伏，像一陣陣的風
    auTo(AU.lp.bed.gain, on ? 0.03 * (1 - 0.55 * ins) : 0.012, t, 0.6); auTo(AU.lp.air.gain, (on ? 0.014 : 0.005) * AU.airG * (1 - 0.7 * ins), t, 0.8);
    let gG = 0, gF = 0;
    if (on) for (const z of GS.zones) { if (z.off > GS.t || z.type === 'melon') continue; const d = hyp3(z.x - cam.x, z.y - cam.y, z.z - cam.z), k = 1 / (1 + (d / 8) * (d / 8)); if (z.type === 'gas') gG = Math.max(gG, k); else gF = Math.max(gF, k); }
    let gJ = 0; if (on && !held) for (const v of GS.vehs) { if (!v.jon || v.dead) continue; const d = hyp3(v.x - cam.x, v.y - cam.y, v.z - cam.z); gJ = Math.max(gJ, 1 / (1 + (d / 14) * (d / 14))); }
    auTo(AU.lp.gas.gain, gG * 0.13, t, 0.3); auTo(AU.lp.fire.gain, gF * 0.16, t, 0.3); auTo(AU.lp.jet.gain, gJ * 0.11, t, 0.15);
  }
  /* 每秒更新十五次——噴着的胡椒噴霧：聽最近的一個。引擎：自己開車時聽自己的；否則聽最近一部有人開着的車，越遠越小聲（10 米處與車內一樣響，20 米處一半） */
  if ((AU.et -= dt) <= 0) { AU.et = 0.066;
    let mk = 0; if (on && !held) for (const o of GS.units) { if (!(o.spr > 0) || !o.alive) continue; const d = hyp3(o.x - cam.x, o.y - cam.y, o.z - cam.z); mk = Math.max(mk, 1 / (1 + (d / 8) * (d / 8))); }
    auTo(AU.lp.mist.gain, mk * 0.085, t, mk ? 0.03 : 0.06); auTo(AU.lp.mistL.gain, mk * 0.05, t, mk ? 0.03 : 0.06);
    let v = on && !held && PL.alive && PL.veh ? PL.veh : null, ek = 1;
    if (on && !held && !v) { let bd = 4900; for (let i = 0, vs = GS.vehs; i < vs.length; i++) { const o = vs[i]; if (o.dead || !o.drv) continue; const dx = o.x - cam.x, dz = o.z - cam.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; v = o; } } if (v) ek = Math.min(1.2, 1.5 / (1 + bd / 200)); }
    const E = AU.eng, sp = v ? Math.abs(v.spd) || 0 : 0;
    auTo(E.g.gain, v ? (0.07 + sp * 0.004) * ek : 0, t, 0.12); auTo(E.road.gain, v ? (0.03 + sp * 0.014) * ek : 0, t, 0.2);
    if (v) { const f0 = (27 + sp * 4.2) * (1 + rnd(-0.012, 0.012)); E.o.frequency.setTargetAtTime(f0, t, 0.1); E.lfo.frequency.setTargetAtTime(f0 / 2, t, 0.1); auTo(E.f.frequency, 520 + sp * 70, t, 0.15); } }
  if (!on || off) return;
  /* 腳步：按走過的距離算步，自己的不分左右聲道，身邊的人有方向 */
  const u = PL;
  if (u.alive && !u.veh) { const d = hyp(u.x - AU.px, u.z - AU.pz);
    if (u.onG) { if (AU.air > 0.3) { AU.surf = auSurf(u.x, u.y, u.z); sfx('land', u.x, u.z, 1, true); AU.acc = 0; } AU.air = 0;
      if (d < 1.5) { AU.acc += d; if (AU.acc > auStride(d / dt)) { AU.acc = 0; AU.surf = auSurf(u.x, u.y, u.z); sfx('step', u.x, u.z, u.sprint ? 1 : 0.75, true); } } }
    else AU.air += dt; }
  AU.px = u.x; AU.pz = u.z;
  for (let i = 0, a = GS.units, o; (o = a[i]); i++) { if (o === u) continue; const mx = o.x - (o._sx || 0), mz = o.z - (o._sz || 0); o._sx = o.x; o._sz = o.z; if (!o.alive || o.veh) continue;
    const m = hyp(mx, mz); if (m > 1.5 || m < 0.001) continue; if (hyp(o.x - cam.x, o.z - cam.z) > 14) { o._sa = 0; continue; }
    o._sa = (o._sa || 0) + m; if (o._sa > auStride(m / dt)) { o._sa = 0; AU.surf = auSurf(o.x, o.y, o.z); sfx('step', o.x, o.z, 0.8); } }
}
