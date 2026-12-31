/* ==========================================================================
   20XX 訓練場：貨櫃場裡間出來的臨時營地，四面都是疊起來的貨櫃（虛構場地）
   出生在正中，向前就是射擊場。左邊＝裝甲車場（坦克、機槍車）　右邊＝火箭場　左後＝近戰　右後＝載具、藍色水劑　沿着外牆一圈是車道
   腳下的空地是前庭：按 N 召來會還擊的對手，再按就換一批，最後是三個 Boss
   ========================================================================== */
/* 各區，格式和原版的 TZONE 一樣 */
const XZONE = [
  [62, 21, 122, 76, '射擊場', 'FIRING RANGE', 92, 72], [22, 21, 58, 88, '裝甲車場', 'ARMOUR', 56, 84], [126, 21, 162, 76, '火箭場', 'ROCKETS', 131, 73],
  [74, 79, 110, 115, '前庭', 'FORECOURT', 92, 97], [22, 92, 58, 115, '近戰', 'CLOSE COMBAT', 54, 104], [126, 78, 162, 97, '載具', 'VEHICLES', 130, 88], [126, 99, 162, 115, '藍色水劑', 'BLUE SPRAY', 130, 108]];
/* 補給箱的位置；貨櫃牆（xStacks 的格式）：we 東西向、ns 南北向；前庭：兩個布偶出招的範圍；前庭的沙包：[由 x, z, 到 x, z] */
const XTR = {
  crates: [[96, 79.2], [130.6, 78.6], [59.6, 90], [88, 114.6]], we: [[4, 14, 7, 1, 3], [4, 14, 129, 1, 3]], ns: [[8.6, 9, -7.3, 1, 3], [115.2, 1, -4.7, 1, 3], [8.6, 9, -176.7, 1, 3], [115.2, 1, -179.3, 1, 3], [21, 4, -60, 1, 2], [21, 4, -124, 1, 2]],
  court: Array.from({ length: 24 }, (q, i) => [92 + Math.cos(i / 24 * TAU) * 17.6, 97 + Math.sin(i / 24 * TAU) * 17.6]), bag: [[80, 92, 84, 92], [100, 92, 104, 92], [78.4, 102, 78.4, 106], [105.6, 102, 105.6, 106]]
};
/* 兩批 Boss 的位置（格式和 XM 的 fore 一樣） */
XTR.boss = { hk20xx_11: { at: [[84.4, 86], [99.6, 86]], face: Math.PI / 2, board: [92, 79.8, Math.PI / 2], court: XTR.court }, hk20xx_12: { at: [[92, 86]], face: Math.PI / 2, court: XTR.court } };
function xTrainMap() {
  const S = Math.PI / 2, D = (role, x, z, o) => Object.assign({ role, x, z, ang: S }, o || {}), area = (x0, z0, x1, z1) => ({ k: 'plaza', n: -1, p: [x0, z0, x1, z0, x1, z1, x0, z1] });
  /* 射擊場：每個兵種一個，名牌在腳前；再遠一點另有三個站着、三個來回走動 */
  const RANGE = [['us_rifle', 68, 65], ['us_cg84', 72, 50], ['us_sniper', 76, 65], ['hk_res_rpg', 80, 50], ['hk_res', 84, 65], ['hk_res_sniper', 88, 50], ['pol_uniform', 92, 65], ['pol_inspector', 96, 50], ['pol_riot', 100, 65], ['pol_sts', 104, 50], ['pol_sdu', 108, 65], ['pla_rocket', 112, 50], ['pla_rifle', 116, 65], ['pla_sniper', 119, 50]];
  MOOD.xtrain = MOOD.train;
  MAPS.xtrain = {
    id: 'xtrain', hidden: true, W: 184, H: 136, yard: [6, 6, 178, 130], zh: '訓練場', en: 'Training ground', placeZh: '臨時營地（虛構場地）', placeEn: 'Temporary camp (fictional)', date: '', briefZh: '', briefEn: '',
    ground: 'grass', apron: 0x74777a, names: [], namesEn: [], spots: XZONE, terr: null, platforms: [], stairs: [], rail: [], tram: [], sea: null, trees: [], roads: [], areas: [area(7, 8, 177, 128)], blds: [], decks: [],
    design: { mode: 'train', face: -S, spawn: { prot: [[92, 102, 2]], pol: [[92, 102, 2]] }, hostile: [92, 26], zones: [], props: [{ t: 'xtrain', range: RANGE }],
      veh: [['m1a2', 28, 82, 90], ['t59', 36.5, 81.4, 90], ['acv', 45, 82.6, 90], ['zsl93', 53, 81.4, 90], ['humvee', 146.6, 88, 90], ['carrier', 156, 88, 90], ['water', 154.6, 107, 180], ['ptruck', 66.6, 89.4, 178], ['ptruck', 137, 87.6, 90], ['carrier', 30, 34, 0], ['humvee', 49, 45, 0], ['taxi', 51.5, 62, -70], ['minibus', 52, 32, 80], ['van', 29.4, 46, 6], ['van', 36.3, 46.4, -4], ['humvee', 133.4, 38.8, 0], ['carrier', 156, 26, 0]],
      demo: [['mills', 148.6, 60, 0, 'pol'], ['mills', 157.4, 52, 0, 'pol'], ['water', 149, 40, 0, 'pol']],
      dummies: RANGE.map(q => D(q[0], q[1], q[2])).concat(
        [D('pol_riot', 72.8, 28), D('pla_rifle', 92, 28), D('us_rifle', 111.2, 28), D('pol_riot', 80, 57.5, { move: [68, 57.5, 116, 57.5, 0.21] }), D('hk_res', 92, 42, { move: [116, 42, 68, 42, 0.3] }), D('pol_sts', 92, 35, { move: [68, 35, 116, 35, 0.34] }), D('pol_riot', 78, 15.2), D('pla_rifle', 92, 15.2), D('hk_res', 106, 15.2)],
        [D('pla_rifle', 27, 59), D('pol_riot', 29.8, 58), D('pla_rifle', 28.6, 61), D('hk_res', 42, 51), D('us_rifle', 45, 50), D('hk_res', 43.6, 53), D('pol_uniform', 41, 31), D('pla_rocket', 43.8, 30), D('pol_riot', 40, 40, { move: [25, 40, 55, 40, 0.25] })],          // 裝甲車場
        [D('pol_riot', 131.6, 58), D('pol_uniform', 134.4, 57), D('pla_rifle', 133, 59.6), D('hk_res', 131.4, 48), D('us_rifle', 134.4, 47.2), D('pol_inspector', 131.6, 30.6), D('pla_rocket', 134.2, 31.4)],          // 火箭場
        [D('pol_riot', 151, 68), D('pla_rifle', 154.6, 64.6), D('hk_res', 153.2, 46), D('pol_uniform', 150.4, 33)],          // 給車撞的
        [D('hk_res', 134, 101.6, { ang: 0 }), D('us_rifle', 132.6, 104.8, { ang: 0 }), D('hk_res_rpg', 134.4, 108, { ang: 0 }), D('us_cg84', 132.4, 111.2, { ang: 0 }), D('pol_riot', 138.4, 104, { ang: 0 }), D('pla_rifle', 138, 109.6, { ang: 0 })],          // 藍色水劑
        [D('pol_riot', 40.9, 100.4, { ang: 0 }), D('pla_rifle', 40.9, 109, { ang: 0 }), D('pol_uniform', 33.9, 100.4, { ang: Math.PI }), D('hk_res', 33.9, 109, { ang: Math.PI })]) }          // 近戰：前面兩個望着你，後面兩個背着你
  };
}
/* 帳篷：開口向 yaw 的正面 */
const xTent = (x, z, yaw, w, l) => frail('tent', () => xTent1(x, z, yaw, w, l));
function xTent1(x, z, yaw, w, l) {
  const B = WD.B.plain, c = Math.cos(yaw), s = Math.sin(yaw), at = (a, y, b) => [x + c * a + s * b, y, z - s * a + c * b], g = lin(0x6d7350), g2 = lin(0x5c6244), in_ = lin(0x23261d), h0 = 1.5, h1 = 2.9, W = w / 2, L = l / 2, two = (p, q, r, t, a, b) => { B.face(p, q, r, t, a); B.face(q, p, t, r, b || in_); };
  for (const k of [-1, 1]) { two(at(k * W, 0, -L), at(k * W, 0, L), at(k * W, h0, L), at(k * W, h0, -L), g2); two(at(k * (W + 0.3), h0 - 0.14, -L - 0.2), at(k * (W + 0.3), h0 - 0.14, L + 0.2), at(0, h1, L + 0.2), at(0, h1, -L - 0.2), k > 0 ? g : shade(g, 0.9)); two(at(k * W, 0, L), at(k * W * 0.42, 0, L), at(k * W * 0.3, h0 + 0.62, L), at(k * W, h0, L), g2); B.beam(at(k * (W + 0.3), h0 - 0.14, L), at(k * (W + 1.2), 0, L + 0.5), 0.03, 0.03, lin(0xd9d4c2)); }
  two(at(-W, 0, -L), at(W, 0, -L), at(W, h0, -L), at(-W, h0, -L), g2); two(at(-W, h0, -L), at(W, h0, -L), at(0, h1, -L), at(0, h1, -L), g2); B.box(x, 0.02, z, w, 0.03, l, yaw, in_); setSlabBox(x, z, w, l, yaw, 0, 2.7);
}
cityProp.xtrain = (M, p) => {
  const { en, cw, cy, co, E, YEL, BLU, board, tag, label, line, circ, bags, pad, disc, words, lots, plan, post, done } = trainKit(M), GRN = '#a9c972', RED = '#e8907a', B = WD.B.plain, fac = r => ROLE[r].fac;
  xStacks((a, b) => [a, b], 0, XTR.we); xStacks(xLoc(0, 0, E), -E, XTR.ns); lots();
  words([[0, 92, 73, 0, -1, 7, 3.4], [1, 40.5, 71, 0, -1, 7, 3.4], [2, 133, 73, 0, -1, 7, 3.4], [3, 92, 97, 0, -1, 7, 4], [4, 49, 104.6, -1, 0, 7, 3.4], [5, 131.6, 90.6, 1, 0, 6, 3.4], [6, 144, 107, 1, 0, 6, 3.4]]);
  const LANE = 0x55585e; pad(10.5, 10.5, 173.5, 19.6, LANE); pad(10.5, 117.4, 173.5, 126, LANE); pad(10.5, 19.6, 19.6, 117.4, LANE); pad(164.4, 19.6, 173.5, 117.4, LANE);          // 車道
  for (let x = 22; x < 162; x += 6) for (const z of [15, 121.7]) line(x, z, x + 2.8, z, 0.16, cw); for (let z = 24; z < 112; z += 6) for (const x of [15, 169]) line(x, z, x, z + 2.8, 0.16, cw); for (const q of [[20, 20, 164, 20], [20, 117, 164, 117], [20, 20, 20, 117], [164, 20, 164, 117]]) line(q[0], q[1], q[2], q[3], 0.18, cy);
  pad(62.4, 21, 121.6, 70.6, 0xb3a587); pad(22, 21, 58.6, 68.4, 0xb3a587); pad(125.6, 21, 139.6, 70.6, 0xb3a587); disc(92, 97, 17, 0xc9bfa8); circ(92, 97, 17.3, cw); disc(37.4, 104.6, 7.4, 0xa5664f); circ(37.4, 104.6, 7.6, cw);
  /* 出生區：兩塊大告示板在前庭的左前和右前，路標在正前方的射擊場入口 */
  board(79.2, 84.6, en ? 'TRAINING GROUND' : '訓練場', en ? ['Hold K: change class. All fourteen are here.', 'N: opponents who fight back. Again: the next lot.', '1 main gun  2 pistol  3 blade  B grenade  R reload', 'T medkit   C crouch   Tab controls', 'Green crates top up your spare rounds.', 'Nothing here is scored.'] : ['按住 K：換兵種，十四個兵種任選', 'N：召來會還擊的對手，再按換一批', '1 主武器　2 手槍　3 刀　B 手榴彈　R 換彈匣', 'T 急救包　C 蹲下　Tab 按鍵表', '綠色的補給箱：走近就補滿後備彈藥', '這裡不計分'], 0.63, 1.2);
  plan(104.8, 84.6, -0.63, 1.2); post(92, 78.6, 1.5);
  /* 射擊場 */
  for (const x of [64.4, 71.6, 78.8, 100.2, 107.4, 114.6]) bags(x, 75, x + 5, 75, 1.0); line(63, 75.9, 121, 75.9, 0.3, cy);
  for (const q of [[10, 65], [25, 50], [47, 28], [60, 16.4]]) { line(62.6, q[1], 121.4, q[1], 0.16, cw); label(63.6, q[1], 0.3, q[0] + ' m', YEL); }
  for (const q of p.range) tag(q[1], q[2] + 0.95, 0, L(ROLE[q[0]].zh, ROLE[q[0]].en), fac(q[0]) === 'pla' ? RED : ROLE[q[0]].side === 'pol' ? BLU : fac(q[0]) === 'usmc' ? GRN : YEL, 2.4 + (65 - q[2]) * 0.045);
  board(83.4, 78.4, en ? 'FIRING RANGE' : '射擊場', en ? ['Hold left click: automatic fire.  Right click: aim.', 'Short bursts hit far more than one long spray.', 'Moving spreads your shots; crouching tightens them.', 'Head hits hurt most, arms and legs least.', 'Magazine empty? The pistol (2) is quicker than a reload.', 'Snipers: three more targets stand on the lane at the back.'] : ['按住左鍵連射　右鍵瞄準', '短點射比一輪掃射準得多', '走動時子彈會散，蹲下就準', '打中頭傷得最重，打中手腳最輕', '彈匣打光：按 2 拔手槍，比換彈匣快', '狙擊手：最遠的車道上還有三個靶'], 0.35);
  /* 前庭 */
  for (const q of XTR.bag) bags(q[0], q[1], q[2], q[3], 1.0);
  board(100.6, 78.4, en ? 'FORECOURT' : '前庭', en ? ['N: opponents. Press on and the bosses come last.', 'Every move is drawn on the ground first.', 'Flying Char Siu: stand between the lines.', '100,000 Volts: right up close, or well away.', 'Honey Jars: the honey on the ground makes you slip.', 'Steamed Buns: keep moving.'] : ['按 N：對手進場；最後兩批是 Boss', '每一招都先在地上畫出範圍', '飛叉燒：站在線與線之間', '十萬伏特：貼近他，或者走遠一點', '掟蜂蜜罐：踩着地上的蜜糖會滑倒', '掟包子：不要停下來'], -0.35);
  /* 裝甲車場 */
  for (const q of [[23, 59, 28.5], [31, 51, 43.5], [51, 31, 42.4]]) { circ(q[2], q[1], 3.6, co); label(q[2] + 4.6, q[1], 0, q[0] + ' m', YEL); }
  board(60, 77.6, en ? 'ARMOUR' : '裝甲車場', en ? ['F: climb in.  Left click: fire.  Right click: gun sight.', 'The turret turns slowly: wait for the ring to reach the centre.', 'Tanks: one shell, then seconds of loading.', 'Machine guns: ' + Math.round(XR.mg.hot) + ' s of fire and they overheat.', 'Bullets do nothing to a tank. Rockets and shells do.'] : ['按 F 上車　左鍵開火　右鍵瞄準鏡', '炮塔轉得慢：小圈收進正中才開火', '坦克：打一發，要裝填幾秒', '機槍：連續打 ' + Math.round(XR.mg.hot) + ' 秒就過熱，分幾輪打', '子彈打不穿坦克，火箭和炮彈才可以'], E - 0.25);
  /* 火箭場 */
  bags(127, 75, 131, 75, 1.0); bags(133.6, 75, 137.6, 75, 1.0); line(126.4, 75.9, 138.8, 75.9, 0.3, cy); for (const q of [[18, 58], [28, 48], [45, 31]]) { circ(133, q[1], 3.4, co); label(127.6, q[1], 0.2, q[0] + ' m', YEL); }
  board(125, 80.6, en ? 'ROCKETS' : '火箭場', en ? ['One round at a time. It drops: aim higher at range.', 'Aim at the ground by their feet, not at one man.', 'A Humvee takes two hits, a tank four to six.', 'Get behind cover before you reload.'] : ['每次一發，會下墜：遠處要瞄高一點', '打人堆腳下的地面，不要瞄準一個人', '悍馬兩發就報銷，坦克要四至六發', '先躲好，才裝填'], -0.8);
  /* 載具 */
  board(127.2, 91.4, en ? 'VEHICLES' : '載具', en ? ['F: get in / out.  V: camera.', 'Any vehicle nobody is driving is yours to take, the other side\'s included.', 'North of here is plenty to run into; the lane runs all the way round.', 'The faster you go, the harder you hit.', 'A wrecked vehicle is back in a few seconds.'] : ['F：上下車　V：切換視角', '沒有人開的車都可以上，對方的也一樣', '向北開有東西可以撞；沿外牆一圈是車道', '車速越高，撞擊傷害越大', '撞爛了，幾秒後就會補一部'], -E);
  /* 近戰 */
  board(57.4, 97, en ? 'CLOSE COMBAT' : '近戰', en ? ['Everyone carries one: combat knife, cleaver or baton.', 'Gun in hand: hold G to swing, let go for the gun.', 'Or press 3 and left click.', 'A blade: three hits from the front, two from behind.', 'Every swing costs a little stamina.'] : ['人人都有一件：軍刀、菜刀或者警棍', '拿着槍：按住 G 揮刀，放開換回槍', '或者按 3，再按左鍵', '用刀：正面三下，由背後兩下', '每揮一下扣少許體力'], E);
  /* 藍色水劑 */
  board(127.2, 104, en ? 'BLUE SPRAY' : '藍色水劑', en ? ['Get in. Look where you want it, hold left click.', 'Anyone dyed loses health every second.', 'It wears off a few seconds after they get clear.', 'It does nothing to vehicles.', 'Run the tank dry and it has to refill to a quarter first.'] : ['上車，望着想噴的地方，按住左鍵', '染了藍色的人，每秒都會扣生命', '離開水柱，過幾秒就消退', '對車輛沒有作用', '水箱噴光了，要先補回四分之一'], -E);
  /* 營地：帳篷、物資、旗杆 */
  xTent(67.4, 108, E, 5, 7.4); xTent(116.6, 108, -E, 5, 7.4); xStores([[60.4, 110.4, 0, 0.2], [122.6, 110, 2, 1.5], [73, 114.6, 1, 0], [76, 114.8, 2, 0], [107.6, 114.6, 0, 0.3], [24, 93.6, 0, 0.4], [23.6, 113.4, 1, 0], [26, 113.8, 2, 0.1], [56, 113.4, 0, 0.2], [161, 77, 1, 0], [160.6, 98, 0, 0.5], [146, 113.8, 2, 0], [119.6, 24, 0, 0.3], [64, 24, 1, 0], [56, 23.6, 2, 1.4], [127.4, 23.4, 0, 0.2]]);
  bauhiniaPole(B, 92, 0, 115.6); const fl = bauhiniaFlag('blackbauhinia'); fl.position.set(92, BAUHINIA.pole - BAUHINIA.fh / 2 - 0.3, 115.6); WD.root.add(fl); setSlabBox(92, 115.6, 0.6, 0.6, 0, 0, BAUHINIA.pole);
  /* 圍牆外面的吊臂：只有輪廓 */
  for (const [x, z, a] of [[34, -52, 0.2], [126, -64, -0.1], [250, 44, 1.3]]) { const st = lin(0x5c7a90), at = xLoc(x, z, a), bx = (u, v, y, l, w, h) => { const q = at(u, v); B.box(q[0], y + h / 2, q[1], l, h, w, -a, st); }; for (const u of [-9, 9]) for (const v of [-13, 13]) bx(u, v, 0, 1.6, 1.6, 34); for (const v of [-13, 13]) { bx(0, v, 13, 18, 1.2, 1.4); bx(0, v, 32.6, 19, 1.4, 1.7); } for (const u of [-3.4, 3.4]) bx(u, -14, 34.2, 1.2, 84, 1.8); bx(0, 8, 34, 6, 1.6, 20); }
  done();
};
/* 開場：放補給箱 */
function xTrainStart() { xCrates(XTR.crates.map((q, i) => [q[0], q[1], 0, i % 2 ? 'pol' : 'prot'])); GS.x.kits = {}; for (const id in XTR.boss) GS.x.kits[id] = xBossKit(id, XTR.boss[id]); }
/* 會還擊的對手，每批四個；最後兩批是 Boss（他們只對付美軍和抵抗組織） */
const xTrainSets = () => PL.side === 'prot' ? [{ n: ['警察', 'Police'], r: ['pol_riot', 'pol_uniform', 'pol_sts', 'pol_sdu'] }, { n: ['解放軍', 'The PLA'], r: ['pla_rifle', 'pla_rifle', 'pla_sniper', 'pla_rocket'] }, { n: ['李叉燒和蛋餅強', 'Lee Char-siu and Daan Bing-keung'], r: [], boss: 'hk20xx_11' }, { n: ['嗜血維尼', 'Bloodthirsty Winnie'], r: [], boss: 'hk20xx_12' }] : [{ n: ['美軍和抵抗組織', 'Marines and the resistance'], r: ['us_rifle', 'us_sniper', 'hk_res', 'hk_res_rpg'] }];
/* Boss 進場或者離場 */
function xTrainBoss(id) { const X = GS.x; if (X.boss) xBossGone(X); if (!id) return; const K = X.kits[id] || xBossKit(id, XTR.boss[id]); X.kits[id] = null; xBossStart(X, K, true); }
