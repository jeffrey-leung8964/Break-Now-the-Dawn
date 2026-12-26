/* ==========================================================================
   3b. 訓練場：一個虛構的小型訓練營（不是真實地點），用來熟習操作、武器、建造與載具。
   假人不會還擊；按 N 可以召喚會還擊的對手。
   ========================================================================== */
(function () {
  const W = 220, H = 200, rect = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
  const bld = (x0, z0, x1, z1, h, k) => ({ h, k, n: -1, b: 0, s: 0, c: '', p: rect(x0, z0, x1, z1) });
  const T0 = 16, X1 = W - 16, Z1 = H - 16, c = 10, S = Math.PI / 2;          // S：面向南（對着由出生區走過來的玩家）
  const ring = []; for (let k = 0; k < 18; k++) ring.push(110 + Math.cos(k / 18 * TAU) * 10, 132 + Math.sin(k / 18 * TAU) * 10);
  const trees = [], r = mulberry(20191111);
  for (let x = 6; x < W - 4; x += 8.5) { trees.push(x + r() * 3, 3 + r() * 5, 0.8 + r() * 0.5, x + r() * 3, H - 3 - r() * 5, 0.8 + r() * 0.5); }
  for (let z = 14; z < H - 12; z += 8.5) { trees.push(3 + r() * 5, z + r() * 3, 0.8 + r() * 0.5, W - 3 - r() * 5, z + r() * 3, 0.8 + r() * 0.5); }
  for (const q of [[34, 44], [52, 36], [70, 50], [150, 40], [172, 34], [190, 48], [40, 172], [58, 168]]) for (let k = 0; k < 4; k++) trees.push(q[0] + r() * 9 - 4, q[1] + r() * 9 - 4, 0.85 + r() * 0.6);
  const D = (role, x, z, o) => Object.assign({ role, x, z, ang: S }, o || {});
  MAPS.train = {
    id: 'train', hidden: true, W, H, zh: '訓練場', en: 'Training ground', placeZh: '訓練營（虛構場地）', placeEn: 'Training camp (fictional)', date: '', briefZh: '', briefEn: '',
    ground: 'grass', names: ['環場車道'], namesEn: ['Perimeter track'], terr: null, platforms: [], stairs: [], rail: [], tram: [], sea: null, trees,
    roads: [{ c: 'U', w: 8, o: 0, l: 2, n: 0, p: [T0 + c, T0, X1 - c, T0, X1, T0 + c, X1, Z1 - c, X1 - c, Z1, T0 + c, Z1, T0, Z1 - c, T0, T0 + c, T0 + c, T0] }],
    areas: [{ k: 'plaza', n: -1, p: rect(92, 156, 128, 176) }, { k: 'plaza', n: -1, p: rect(28, 79, 84, 158) }, { k: 'plaza', n: -1, p: ring }, { k: 'plaza', n: -1, p: rect(96, 84, 124, 119) },
            { k: 'plaza', n: -1, p: rect(136, 88, 196, 142) }, { k: 'plaza', n: -1, p: rect(124, 174, 178, 180) }, { k: 'pitch', n: -1, p: rect(124, 62, 168, 78) }],
    blds: [bld(26, 75, 86, 78.5, 6, 'conc'), bld(66, 162, 82, 174, 3.6, 'barrack'), bld(140, 147, 158, 153, 4, 'shed'), bld(186, 150, 194, 158, 9, 'conc')],
    decks: [{ w: 5, r: 0, f: 0, b: 0, n: -1, p: [96, 70, 0, 114, 70, 5, 176, 70, 5, 194, 70, 0] }],
    design: { mode: 'train', face: -S, spawn: { prot: [[110, 166]], pol: [[110, 166]] }, hostile: [110, 36],
      veh: [['taxi', 130, 177, -28], ['minibus', 144, 177, -28], ['van', 158, 177, -28], ['armour', 172, 177, -28], ['cannon', 190, 177, -28]], props: [{ t: 'train' }],
      /* 假人：射擊場 10／25／40／60 米、近戰區、投擲區、車道 */
      dummies: [D('gunner', 40, 140), D('slinger', 54, 140), D('shield', 46, 125, { guard: 1 }), D('archer', 62, 125), D('gunner', 38, 110), D('infantry', 56, 110, { guard: 1 }), D('mage', 72, 110),
        D('shield', 50, 90), D('engineer', 66, 90), D('shield', 56, 118, { move: [34, 118, 78, 118, 0.21] }), D('archer', 56, 100, { move: [36, 100, 76, 100, 0.3] }),
        D('shield', 102, 130, { guard: 1 }), D('gunner', 106, 127), D('infantry', 110, 126), D('mage', 114, 127, { guard: 1 }), D('sapper', 118, 130),
        D('gunner', 110, 104), D('shield', 110, 98), D('gunner', 110, 92),
        D('shield', 204, 84), D('infantry', 204, 104), D('gunner', 203, 124)],
      demo: [['brick', 150, 100, 0, 'prot'], ['bin', 162, 100, 0, 'prot'], ['mills', 150, 114, 0, 'pol'], ['water', 166, 114, 0, 'pol'], ['brick', 70, 16, 0, 'prot'], ['mills', 16, 110, -S, 'pol']] }
  };
})();
const TFONT = '"PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif';
function trainProps(M) {
  const B = WD.B, root = WD.root, en = LANG === 'en', cw = lin(0xf4f2ea), cy = lin(0xe6b82e), co = lin(0xe8731c), conc = lin(0xb9b7b0);
  const board = (x, z, title, lines, yaw) => {
    yaw = yaw || 0; const nx = Math.sin(yaw), nz = Math.cos(yaw);
    const tex = canvasTex(1024, 576, (g, w, h) => { g.fillStyle = '#12161b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, 16); g.textBaseline = 'top'; g.font = '900 84px ' + TFONT; g.fillText(title, 36, 40, w - 72);
      const n = lines.length, fs = n > 5 ? 43 : 50, lh = n > 5 ? 63 : 76; g.fillStyle = '#ece9e1'; g.font = '500 ' + fs + 'px ' + TFONT; lines.forEach((t, i) => g.fillText(t, 36, 166 + i * lh, w - 72)); });
    B.plain.box(x, 2.1, z, 5.7, 4.2, 0.5, yaw, conc); setSlabBox(x, z, 5.7, 0.5, yaw, 0, 4.2, 5.7, 1.05);
    for (const s of [1, -1]) { const q = texQuad(tex, 5.3, 2.98, { transparent: false, side: THREE.FrontSide }); q.position.set(x + nx * s * 0.27, 2.55, z + nz * s * 0.27); q.rotation.y = s > 0 ? yaw : yaw + Math.PI; root.add(q); }
  };
  const label = (x, z, text) => { const tex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#12161b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c230'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 76px ' + TFONT; g.fillText(text, w / 2, h / 2 + 4); });
    B.plain.box(x, 0.6, z, 0.12, 1.2, 0.12, 0, conc); B.plain.box(x, 1.65, z, 1.9, 0.95, 0.12, 0, conc); addSolid(boxPts(x, z, 1.9, THIN, 0), 1.18, 2.13);
    for (const s of [1, -1]) { const q = texQuad(tex, 1.8, 0.9, { transparent: false, side: THREE.FrontSide }); q.position.set(x, 1.65, z + s * 0.07); q.rotation.y = s > 0 ? 0 : Math.PI; root.add(q); } };
  const line = (x0, z0, x1, z1, w, c) => { const dx = x1 - x0, dz = z1 - z0, l = hyp(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; B.mark.face([x0 + nx, 0.1, z0 + nz], [x1 + nx, 0.1, z1 + nz], [x1 - nx, 0.1, z1 - nz], [x0 - nx, 0.1, z0 - nz], c); };
  const circ = (x, z, rad, c) => { for (let k = 0; k < 24; k++) { const a0 = k / 24 * TAU, a1 = (k + 0.7) / 24 * TAU; line(x + Math.cos(a0) * rad, z + Math.sin(a0) * rad, x + Math.cos(a1) * rad, z + Math.sin(a1) * rad, 0.22, c); } };
  const low = (x0, z0, x1, z1, h) => wallRun(B.plain, x0, z0, x1, z1, h, 0.5, conc);
  /* 射擊場 */
  low(27, 79, 27, 152, 2.4); low(85, 79, 85, 152, 2.4); for (let x = 32; x < 80; x += 12) low(x, 151.5, x + 8, 151.5, 1.0);
  line(29, 150, 83, 150, 0.3, cy); for (const q of [[10, 140], [25, 125], [40, 110], [60, 90]]) { line(29, q[1], 83, q[1], 0.18, cw); label(30.5, q[1] - 1.4, q[0] + ' m'); }
  board(90, 160, en ? 'FIRING RANGE' : '射擊場', en ? ['Left click: fire.  Right click: aim.  R: reload.', 'Bow: loose only at full draw.', 'Arrows and rounds drop: aim higher at range.', 'Head hits do the most damage.', 'Shield raised at you? Go round the side.'] : ['左鍵射擊　右鍵瞄準　R 裝填', '弓要拉滿才放箭', '箭和子彈會下墜：目標越遠，瞄得越高', '擊中頭部傷害最高', '對方正面舉盾時，繞到側面'], Math.PI / 2);
  /* 近戰 */
  circ(110, 132, 9.6, cw);
  board(92, 142, en ? 'CLOSE COMBAT' : '近戰', en ? ['Every swing costs stamina.', 'Right click: raise your shield or umbrella.', 'Two protesters on one officer:', 'the officer takes half as much damage again.', 'The stick outreaches the baton.'] : ['每揮一下都消耗體力', '右鍵舉盾或開傘：擋得多，走得慢', '兩名抗爭者圍攻一名警察：', '警察受到的傷害增加一半', '木棍比警棍長']);
  /* 投擲 */
  low(98, 110, 122, 110, 1.4); line(97, 116, 123, 116, 0.3, cy);
  for (const q of [[12, 104], [18, 98], [24, 92]]) { circ(110, q[1], 3.6, co); label(121, q[1], q[0] + ' m'); }
  board(128, 121.5, en ? 'THROWING' : '投擲', en ? ['Hold G (or left click): the ring on the ground', 'is where it lands. Release to throw.', 'Petrol bombs burn on landing, then close the road.', 'Tear gas lobs too: watch the ring.'] : ['按住 G 或左鍵：地上的圓圈是落點', '放手擲出', '汽油彈落地即傷人，火會封路', '催淚彈也是拋物線：同樣看落點圈']);
  /* 火與煙（在天橋底） */
  board(146, 83.5, en ? 'FIRE AND GAS' : '火與煙', en ? ['Fire: nothing stops it.', 'Tear gas: only a gas mask stops it.', 'Where the two meet, both vanish.', 'Up on the bridge, neither reaches you.', 'Engineers: H covers a canister with a cone.'] : ['火：甚麼都擋不住', '催淚煙：只有防毒面具擋得住', '火與煙相遇，一同消散', '站在天橋上，兩者都傷不到你', '工兵按 H：用雪糕筒蓋住催淚彈']);
  /* 工兵 */
  for (const q of [[136, 88, 196, 88], [196, 88, 196, 142], [196, 142, 136, 142], [136, 142, 136, 88]]) line(q[0], q[1], q[2], q[3], 0.25, cy);
  board(166, 145, en ? 'ENGINEERING' : '工兵', en ? ['Press 2 for the hammer.', 'Hold right click: choose what to build.', 'Aim at the ground, hold left click: build.', 'Hold J on a structure: dismantle it.', 'Rally point: the whole team redeploys there.', 'One hit destroys it. Two per side.'] : ['按 2 拿錘子', '按住右鍵：選擇建造物', '對着地面按住左鍵：建造', '對着建造物按住 J：拆除', '出生點：全隊可以在這裡重新部署', '一擊即毀，每隊最多兩個']);
  /* 載具 */
  board(131, 169, en ? 'VEHICLES' : '載具', en ? ['F: get in / out.  V: camera.', 'The faster you go, the harder you hit.', 'Brick arches stop vehicles. Mills barriers only stop people.', 'The armoured car drives through barricades.', 'The red minibus is the fastest: mind the corners.', 'Water cannon: look where you want it, hold left click.'] : ['F：上下車　V：切換鏡頭', '車速越高，撞擊傷害越大', '磚陣擋車；鐵馬只擋人', '裝甲車可以撞毀路障', '紅色小巴最快：小心轉彎', '水炮車：望着想噴的地方，按住左鍵'], -Math.PI / 2);
  /* 出生區 */
  board(110, 151, en ? 'TRAINING GROUND' : '訓練場', en ? ['Hold K: change role / redeploy.', 'N: opponents who fight back (N again: send them away).', '1 / 2 or mouse wheel: switch weapon.  T: medkit.', 'C: crouch (again to stand).', 'Tab: controls.  M: map.  Esc: pause.', 'Nothing here is scored.'] : ['按住 K：換兵種／重新部署', 'N：召來會還擊的對手（再按一次讓他們離開）', '1／2 或滾輪：切換武器　T：急救包', 'C：蹲下（再按一次站起來）', 'Tab：按鍵表　M：地圖　Esc：暫停', '這裡不計分']);
  line(98, 158, 122, 158, 0.3, cy);
}
function trainSetup() {
  const D = GS.D, g = addZone('gas', 135, 0, 70, null, CFG.W.teargas), f = addZone('fire', 158, 0, 70, null, CFG.W.molotov); if (g) g.keep = true; if (f) f.keep = true;
  GS.train = { t: 0, miss: D.demo.map(() => 0), huntT: 0 }; GS.F.hunt = null;
  for (const q of D.demo) addBarr(q[0], q[1], q[2], q[3], null, q[4]);
}
/* 示範用的路障被拆掉／撞毀後，過一會自動補回 */
function trainTick(dt) {
  const T = GS.train, D = GS.D; if (!T) return; T.t += dt; T.huntT -= dt;
  if (T.redo) { T.redo = false; if (GS.hostile && GS.units.some(q => q.tmp && q.side === PL.side)) trainHostile(true); }
  if (GS.hostile && T.huntT <= 0) { T.huntT = 1.2; GS.F.hunt = buildFlow([{ x: PL.x, z: PL.z, y: PL.y }]); }
  if (PL.alive && PL.med < CFG.MED.n && PL.heal <= 0) { T.medT = (T.medT || 0) + dt; if (T.medT >= 6) { T.medT = 0; PL.med = CFG.MED.n; logMsg(L('急救包已補充', 'Medkit restocked'), 'good'); } } else T.medT = 0;      // 訓練場：急救包用完後 6 秒補回，方便練習
  if (T.t < 1) return; T.t = 0;
  D.demo.forEach((q, i) => { if (GS.barrs.some(b => b.type === q[0] && hyp(b.x - q[1], b.z - q[2]) < 1.5)) { T.miss[i] = 0; return; }
    if (++T.miss[i] > 14 && hyp(PL.x - q[1], PL.z - q[2]) > 9 && !GS.vehs.some(v => hyp(v.x - q[1], v.z - q[2]) < 7)) { addBarr(q[0], q[1], q[2], q[3], null, q[4]); T.miss[i] = 0; } });
}
/* 召喚／解散會還擊的對手 */
function trainHostile(on) {
  for (let i = GS.units.length - 1; i >= 0; i--) if (GS.units[i].tmp) { GS.units[i].alive = false; GS.units.splice(i, 1); }
  GS.hostile = !!on; if (!on) { GS.F.hunt = null; return; }
  const side = other(PL.side), roles = side === 'pol' ? ['shield', 'shield', 'gunner', 'gunner'] : ['infantry', 'archer', 'slinger', 'mage'];
  roles.forEach((rl, i) => { const u = mkUnit(side, rl); u.tmp = true; u.ai = mkAi(); u.n = i + 1; u.name = BOT_NAMES[side][(Math.random() * BOT_NAMES[side].length) | 0]; spawnUnit(u); });
  GS.train.huntT = 0;
}
