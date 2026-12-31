/* ==========================================================================
   20XX 規則：陣營、兵種、槍炮和近戰武器、八款載具和街上的車、傷害倍率、彈藥和補給、座位、藍色水劑，以及 AI 用這些東西的方法
   A 方（美軍和抵抗組織）在引擎裡是 'prot'，B 方（解放軍和香港警察）是 'pol'；A 方永遠是進攻的一方。
   ========================================================================== */
const XR = {
  speed: 5,                                     // 徒步基準速度（米／秒），再乘陣營的倍率
  squad: { prot: { us_rifle: 5, us_cg84: 2, us_sniper: 1, hk_res: 5, hk_res_rpg: 2, hk_res_sniper: 1 }, pol: { pla_rifle: 2, pla_rocket: 1, pla_sniper: 1, pol_riot: 4, pol_uniform: 3, pol_inspector: 1, pol_sts: 3, pol_sdu: 1 }, camp: { pla_rifle: 6, pla_rocket: 2, pla_sniper: 1, pol_riot: 2, pol_uniform: 1, pol_inspector: 1, pol_sts: 2, pol_sdu: 1 } },          // 每方十六人的編成（camp＝軍營和機場，B 方以駐軍為主）；人數不同就按比例分，每種起碼一人
  per: 16,                                      // 每方的標準人數；沙盒可以調
  supply: { r: 2.4, t: 0.8, low: 0.34 },        // 補給箱：多近、站多少秒補滿、AI 後備彈藥剩幾成才特地去補
  /* 車頂的重機槍：dmg 對人（不計陣營倍率）、vdmg 對車、boss 對布偶的倍數、rate 每發相隔、turn 炮塔每秒轉多少（弧度）；hot 連續打多少秒過熱、cool 由過熱到全涼要多少秒、ready 涼到幾成才可以再打 */
  mg: { dmg: 75, vdmg: 34, boss: 1.9, rate: 0.24, range: 105, spread: 0.01, turn: 1.7, down: -0.32, up: 0.6, hot: 4.2, cool: 5.5, ready: 0.45 },
  bump: 2.5                                     // 撞牆、撞樹對車輛的傷害，是原版的幾倍：軍車厚得多
};
/* 各人的裝備：生命、頭盔和防彈衣的耐久都和原版一樣。美軍狙擊手戴的是布帽，不算頭盔 */
const XWEAR = r => (r === 'us_sniper' ? [] : ['helmet']).concat('vest', XD.classes[r].fac === 'resistance' ? 'mask' : r === 'pol_riot' || r === 'pol_sts' ? 'policeMask' : []);
const XCOL = { us_rifle: 0x8fa66a, us_cg84: 0xc2b280, us_sniper: 0xd0d98a, hk_res: 0xf2c230, hk_res_rpg: 0xff9a3a, hk_res_sniper: 0xffe07a, pla_rifle: 0x4fae6a, pla_rocket: 0xd9574a, pla_sniper: 0x93cfa4, pol_uniform: 0x7d9cf5, pol_inspector: 0xdfe6f2, pol_riot: 0x5f8f6a, pol_sts: 0xa48bff, pol_sdu: 0x9aa6b2 };
const XINFO = {
  us_rifle: { fl: ['由沖繩坐船來，第一日落船就問路。', 'He came by ship from Okinawa, and the first thing he did ashore was ask for directions.'],
    tip: [['按住左鍵連射，右鍵瞄準；短點射比一輪掃射準得多。', '步槍彈匣 30 發，按 R 換；來不及換，就拔出 M18 手槍。', '貼到身就按住 G 用軍刀：正面三下，由背後兩下。', '街角有補給箱（小地圖上的綠色方格）：走近就會補滿。'],
      ['Hold the left mouse button to fire and the right to aim. Short bursts are more accurate than long ones.', 'Press R to reload the 30-round magazine. No time to reload? Switch to the M18.', 'At close range, hold G to use the combat knife: three hits from the front, or two from behind.', 'Supply crates are placed near street corners (green squares on the minimap). Walk up to one to refill your ammunition.']] },
  us_cg84: { fl: ['重成十公斤，佢話當返健身。', 'It weighs ten kilos, and he says carrying it counts as a workout.'],
    tip: [['左鍵發射，每次一發，落點四米多以內的敵人都會受傷。', '裝填要四秒多：開火之後先退到掩體後面。有人走近，就用 M18 手槍。', '打車最有效：兩三發就可以擊毀一部運兵車，坦克也怕它。', '對準敵人腳下的地面，或者他旁邊的牆，比直接瞄準人容易命中。'],
      ['Left-click to fire one round. The blast can damage enemies up to 4.6 metres away.', 'Reloading takes more than four seconds, so get behind cover first. If someone comes close, use the M18 pistol.', 'It is the best weapon against vehicles: two or three hits destroy a personnel carrier, and it is a threat to tanks as well.', 'Aim at the ground by the enemy\'s feet, or at a wall next to them. That is easier than hitting the person directly.']] },
  us_sniper: { fl: ['由瞄準鏡望出去，先發現香港嘅冷氣機多過人。', 'Through the scope, he counts more air conditioners than people.'],
    tip: [['按住右鍵望瞄準鏡，左鍵開火。一般來說，頭部中一發就會倒下，軀幹則要兩發。', 'M24 每打一發都要拉一次槍機，彈倉只有五發，打光了要逐發壓進去：看準才打，打完換個位置。', '留在隊伍後面，找一條望得遠的直路，或者高處。蹲下會穩一點。', '有人衝到面前，瞄準鏡用不着：拔出 M18 手槍，貼身就按住 G 用軍刀。'],
      ['Hold the right mouse button to aim. Left-click to fire. It usually takes one headshot or two hits to the torso.', 'The M24 is a bolt-action rifle, so there is a pause after every shot while the bolt is cycled. It holds five rounds, which are loaded one at a time. Make each shot count, then move to a new position.', 'Stay behind the rest of the team and find a long straight street or a high position. Crouching steadies the rifle.', 'The scope is no use at close range. Draw the M18 pistol, or hold G for the combat knife if they are right next to you.']] },
  hk_res: { fl: ['着返嗰件黑衫，今次唔使影相打格仔。', 'He wears the same black T-shirt, but this time nobody has to blur the photo.'],
    tip: [['跑得最快，打得也重，但捱得少：打完就走，不要站着對射。', '步槍彈匣 30 發，按 R 換；來不及換，就拔出 Glock 19 手槍。', '由側面繞過去，讓美軍在正面吸引火力。', '貼到身就按住 G 揮菜刀：正面三刀，由背後兩刀。'],
      ['You are the fastest class and you hit hard, but you can take less damage. Shoot and move on; do not stand still and trade fire.', 'Press R to reload the 30-round magazine. No time to reload? Switch to the Glock 19.', 'Go round the side while the Marines draw fire at the front.', 'At close range, hold G to swing the cleaver: three hits from the front, or two from behind.']] },
  hk_res_rpg: { fl: ['以前掟磚，而家唔使掟。', 'He used to throw bricks, and now he does not have to throw anything.'],
    tip: [['左鍵發射火箭，每次一發；飛得慢、會下墜，遠處要瞄高一點。', '裝填三秒多。你跑得快：打一發，換一個位置。', '對方的裝甲車和水炮車，由你對付。', '有人衝到面前，火箭用不着：改用 Glock 19 手槍，貼身就按住 G 揮菜刀。'],
      ['Left-click to fire one rocket. It flies slowly and drops, so aim higher at long range.', 'Reloading takes more than three seconds. You are fast on your feet, so fire once and change position.', 'The enemy\'s armoured vehicles and water cannon are your job.', 'The rocket is no use when someone is right in front of you. Use the Glock 19, or hold G to swing the cleaver if they are right next to you.']] },
  hk_res_sniper: { fl: ['孭住個結他袋，入面嗰支唔係結他。', 'He carries a guitar case on his back, but what is inside is not a guitar.'],
    tip: [['按住右鍵望瞄準鏡，左鍵開火。一般來說，頭部中一發就會倒下，軀幹則要兩發。', 'M24 每打一發都要拉一次槍機，彈倉只有五發，打光了要逐發壓進去。你跑得快：打一發，換一個街角。', '先打扛着火箭筒的人。遠處有鏡片閃一閃，就是對方的狙擊手正在望你。', '有人衝到面前，就用 Glock 19 手槍；貼身就按住 G 揮菜刀。'],
      ['Hold the right mouse button to aim. Left-click to fire. It usually takes one headshot or two hits to the torso.', 'The M24 is a bolt-action rifle, so there is a pause after every shot while the bolt is cycled. It holds five rounds, which are loaded one at a time. You are fast on your feet, so fire once and move to another corner.', 'Shoot rocket gunners first. A glint of glass in the distance is an enemy sniper looking at you.', 'If someone rushes you, use the Glock 19, or hold G to swing the cleaver if they are right next to you.']] },
  pla_rifle: { fl: ['被鋪疊到成嚿豆腐咁，今日冇時間疊。', 'His quilt is always folded as square as a block of tofu, but today there was no time.'],
    tip: [['按住左鍵連射，右鍵瞄準；短點射比一輪掃射準得多。', 'QBZ-95 彈匣 30 發，按 R 換；來不及換，就拔出 92 式手槍。', '守在牆角和車輛後面，等對方走近才開火。', '貼到身就按住 G 用軍刀：正面三下，由背後兩下。'],
      ['Hold the left mouse button to fire and the right to aim. Short bursts are more accurate than long ones.', 'A QBZ-95 magazine holds thirty rounds. Press R to reload. If there is no time to reload, draw the Type 92 pistol.', 'Take cover at a street corner or behind a vehicle. Wait for the enemy to come close before opening fire.', 'At close range, hold G to use the combat knife: three hits from the front, or two from behind.']] },
  pla_rocket: { fl: ['孭住幾支發射筒，用完一支掉一支。', 'He carries a bundle of launch tubes, and throws each one away when it is empty.'],
    tip: [['08 式火箭筒即用即棄：打完一發，換上另一支要四秒左右。', '對方的 M1A2 坦克，由你對付。先打側面沒有步兵掩護的一部。', '對準人堆腳下的地面，爆炸範圍四米多。', '有人走近，就用 92 式手槍；貼身就按住 G 用軍刀。'],
      ['The Type 08 launcher is disposable: it is thrown away after one shot, and getting the next tube ready takes about four seconds.', 'The enemy\'s M1A2 tanks are your job. Start with one that has no infantry beside it.', 'Aim at the ground under a group of enemies. The blast reaches more than four metres.', 'If someone comes close, use the Type 92 pistol, or hold G for the combat knife if they are right next to you.']] },
  pla_sniper: { fl: ['伏咗成個朝早，隊友以為佢瞓着咗。', 'He has been lying there all morning, and his squad thinks he has fallen asleep.'],
    tip: [['88 式是半自動：不用拉槍機，打得快，但每發輕一點。爆頭兩發，打身體三發。', '按住右鍵望瞄準鏡，左鍵開火。彈匣十發，按 R 換。', '守在直路盡頭或者高處，對方一過馬路就開火。', '有人衝到面前，就用 92 式手槍；貼身就按住 G 用軍刀。'],
      ['The Type 88 is semi-automatic. There is no bolt to cycle, so it fires faster, but each round does less damage: it takes two shots to the head or three to the body.', 'Hold the right mouse button to aim. Left-click to fire. Press R to reload the 10-round magazine.', 'Take up a position at the end of a straight street or somewhere high, and fire when the enemy crosses the road.', 'If someone rushes you, use the Type 92 pistol, or hold G for the combat knife if they are right next to you.']] },
  pol_uniform: { fl: ['平時抄牌，今日換咗支嘢。', 'He usually writes parking tickets. Today he was handed something else.'],
    tip: [['按住左鍵連射，右鍵瞄準。彈匣 30 發，按 R 換彈匣。', '守在街角和矮牆後面，等對方走近才開火。', '美軍的裝甲車有機槍：躲到牆後，等它過熱停火才走。', '步槍打光了，就拔出左輪手槍：只有六發，但每發都重。貼身就按住 G 用警棍。'],
      ['Hold the left mouse button to fire and the right to aim. Press R to reload the 30-round magazine.', 'Hold the street corners and low walls, and wait for the enemy to come close before you open fire.', 'The Marines\' armoured vehicle has a machine gun. Get behind a wall, and move only when the gun overheats and stops firing.', 'When the rifle is empty, draw the revolver. It holds only six rounds, but each one does heavy damage. At close range, hold G to use the baton.']] },
  pol_inspector: { fl: ['件白恤衫好乾淨，暫時。', 'His white shirt is spotless, for now.'],
    tip: [['武器和軍裝警員一樣：AK 步槍、左輪手槍和警棍（按住 G）。', '白恤衫很顯眼：留在掩體後面，不要站在路中心。', '和防暴警察站在一起，由側面補火力。', '對方一踏入據點，進度就開始流失：缺口由你去填。'],
      ['You carry the same weapons as the uniformed officer: an AK rifle, a revolver and a baton (hold G).', 'A white shirt is easy to see. Stay behind cover and keep out of the middle of the road.', 'Stay with the riot police and add your fire from the side.', 'As soon as the enemy steps onto the point, your side starts to lose it. It is your job to fill any gap in the defence.']] },
  pol_riot: { fl: ['面罩好厚，外面嗌乜都聽唔到。', 'The visor is so thick that he cannot hear what anyone outside is shouting.'],
    tip: [['和隊友排成一線，守住路口。', '按住左鍵連射，右鍵瞄準。彈匣 30 發，按 R 換；來不及換，就拔出左輪手槍。', '看見肩上扛着長筒的人就散開：一發打中一堆。', '守到對方兵力耗盡或者時間到，就算守住。'],
      ['Form a line with your teammates and hold the junction.', 'Hold the left mouse button to fire and the right to aim. Press R to reload the 30-round magazine. If there is no time to reload, draw the revolver.', 'When you see someone carrying a launcher on the shoulder, spread out: one round can hit a whole group.', 'Hold out until the enemy runs out of tickets or time, and the sector stays yours.']] },
  pol_sts: { fl: ['全警隊得速龍有 RPG，佢哋仍然冇編號。', 'Only his squad gets RPGs. He still has no number on his uniform.'],
    tip: [['按左鍵發射火箭，每次一發。火箭飛得慢，還會下墜。', '美軍的裝甲車是你的首要目標。', '裝填三秒多：開火之後退回防線後面。有人追來，就用左輪手槍。', '對準人堆腳下的地面，爆炸範圍四米。'],
      ['Left-click to fire one rocket. It travels slowly and drops in flight.', 'The Marines\' armoured vehicle is your first target.', 'Reloading takes more than three seconds, so fall back behind the line after you fire. If someone follows you, use the revolver.', 'Aim at the ground under a group of enemies. The blast reaches four metres.']] },
  pol_sdu: { fl: ['全身黑色，連屋企人都唔知佢返咩工。', 'He dresses all in black, and even his family does not know what his job is.'],
    tip: [['按住右鍵望瞄準鏡，左鍵開火。一般來說，頭部中一發就會倒下，軀幹則要兩發；對付抵抗組織也是一樣。', 'L96A1 每打一發都要拉一次槍機，彈匣有十發，按 R 換。', '守在防線後面，先打扛着長筒的人：他們對付得了你們的裝甲車。', '打完一兩發就換位置，不要等人找到你。近身就用手槍，或者按住 G 用軍刀。'],
      ['Hold the right mouse button to aim. Left-click to fire. It usually takes one headshot or two hits to the torso, and the same goes for resistance fighters.', 'The L96A1 is a bolt-action rifle, so there is a pause after every shot while the bolt is cycled. Press R to reload the 10-round magazine.', 'Stay behind the line and shoot anyone carrying a launcher first: they are the ones who can destroy your armoured vehicles.', 'Move after a shot or two, before anyone finds you. At close range, use the pistol or hold G for the knife.']] }
};
/* 登記到引擎的表裡（全部帶 x 記號，原版列清單時不會出現） */
function xTables() {
  for (const id in XD.classes) { const C = XD.classes[id], F = XD.factions[C.fac];
    ROLE[id] = { side: F.side === 'A' ? 'prot' : 'pol', x: 1, fac: C.fac, look: C.look, zh: C.name[0], en: C.name[1], col: XCOL[id], gear: XWEAR(id), prim: C.prim, sec: C.sec, mel: C.mel, nade: F.side === 'A' ? 'm67' : 'g86', speed: XR.speed * F.spd }; INFO[id] = XINFO[id]; }
  /* ray：即時命中的射線（步槍、手槍），auto：按住連射；其餘一次一發，彈頭有飛行時間，aoe 米內都受傷（越遠越輕）；boss＝炸在布偶身上的倍數。mag／res＝彈匣、後備；load＝換彈匣或裝填要多少秒；kick＝後座力；scope＝瞄準鏡裡的視角（度），bolt＝每打一發要拉一次槍機，top＝固定彈倉，逐發由上面壓進去 */
  const gun = (dmg, vdmg, rate, range, mag, res, load, spread, hip, kick, o) => Object.assign({ x: 1, ray: true, dmg, vdmg, rate, range, mag, res, load, spread, hip, kick }, o), tube = (aoe, dmg, vdmg, range, res, load, speed, spread, kick, o) => Object.assign({ x: 1, aoe, dmg, vdmg, boss: 4.1, rate: 0.6, range, mag: 1, res, load, speed, grav: 3, spread, hip: 0.018, kick }, o);
  Object.assign(CFG.W, {
    m4: gun(58, 15, 0.1, 130, 30, 120, 2.3, 0.0035, 0.02, 0.010, { auto: true }), ak: gun(62, 15, 0.11, 120, 30, 120, 2.6, 0.0045, 0.022, 0.013, { auto: true }), qbz: gun(58, 15, 0.1, 125, 30, 120, 2.5, 0.004, 0.02, 0.011, { auto: true }),
    m24: gun(155, 60, 1.5, 260, 5, 35, 3.4, 0.0002, 0.06, 0.05, { scope: 13, bolt: true, top: true }), l96: gun(155, 60, 1.6, 260, 10, 40, 2.9, 0.0002, 0.06, 0.05, { scope: 12, bolt: true }), qbu: gun(78, 40, 0.42, 240, 10, 60, 2.6, 0.0006, 0.045, 0.026, { scope: 17 }),
    m18: gun(45, 8, 0.16, 70, 17, 51, 1.6, 0.007, 0.02, 0.016), glock: gun(45, 8, 0.16, 70, 15, 60, 1.6, 0.007, 0.02, 0.016), qsz: gun(45, 8, 0.16, 70, 15, 60, 1.7, 0.007, 0.02, 0.016), rev: gun(50, 8, 0.3, 70, 6, 36, 2.4, 0.006, 0.022, 0.026),
    rpg: tube(4.2, 220, 900, 130, 5, 3.4, 58, 0.003, 0.05), cg84: tube(4.6, 232, 1050, 160, 5, 4.2, 85, 0.002, 0.06), pf08: tube(4.3, 224, 980, 150, 5, 3.9, 76, 0.0025, 0.05, { toss: true }),          // toss：即用即棄，裝填＝換上另一支
    /* 坦克的主炮：由車上的司機發射，彈頭（slug）飛得快，沒有噴煙 */
    gun120: { x: 1, slug: true, aoe: 5, dmg: 336, vdmg: 1500, boss: 6.9, speed: 150, grav: 2.4 }, gun100: { x: 1, slug: true, aoe: 4.6, dmg: 288, vdmg: 1150, boss: 6.9, speed: 135, grav: 2.4 },
    /* 手榴彈：fuse＝出手後多少秒爆，會彈、會滾。身上只有一枚，擲了要等 refill 秒才有下一枚，補給箱也不會補 */
    m67: { x: 1, arc: true, fuse: 3, aoe: 5, zr: 5, dmg: 215, vdmg: 900, boss: 1.6, rate: 1, range: 28, speed: 20, grav: 13, mag: 1, refill: 16 }, g86: { x: 1, arc: true, fuse: 3, aoe: 5, zr: 5, dmg: 215, vdmg: 900, boss: 1.6, rate: 1, range: 28, speed: 20, grav: 13, mag: 1, refill: 16 },
    /* 近戰：back＝由背後斬的倍數；rush＝AI 在幾步之內衝上去用它的機會；vs＝斬在各個 Boss 身上的倍數 */
    knife: { x: 1, melee: true, dmg: 78, vdmg: 14, rate: 0.55, range: 2, back: 1.5, rush: 0.15, snd: 'blade', hit: 'chop' }, cleaver: { x: 1, melee: true, dmg: 78, vdmg: 20, rate: 0.6, range: 2.1, back: 1.5, rush: 0.5, vs: { lee_char_siu: 14, daan_bing_keung: 6, bloodthirsty_winnie: 4.7 }, snd: 'blade', hit: 'chop' } }); CFG.STAM.cost.cleaver = CFG.STAM.cost.knife = 6; CFG.STAM.cost.m67 = CFG.STAM.cost.g86 = 7;
  for (const id in XD.weapons) WNAME[id] = XD.weapons[id].name; WNAME.blue = XD.blue.label; for (const m of XD.maps) if (m.boss) for (const id in m.boss.moves) WNAME[id] = m.boss.moves[id].name; WNAME.mg = ['車載機槍', 'Vehicle machine gun']; WNAME.gun120 = WNAME.gun100 = ['坦克炮', 'Tank gun'];
  /* mg＝車頂的機槍（數值見 XR.mg）或者坦克的主炮（cannon＝用哪一種炮彈，load＝裝一發要多少秒）。x、y：槍管轉軸在車身座標的位置（坦克：炮塔的中心，炮管的軸再向前 o 米），l：槍口離轉軸多遠。hard：裝甲厚，子彈打不穿，只有火箭和炮彈傷得到 */
  const mg = (x, y, l) => Object.assign({}, XR.mg, { x, y, l }), can = (cannon, load, turn, x, y, o, l) => ({ cannon, load, turn, x, y, o, l, range: 120, down: -0.14, up: 0.3 });
  Object.assign(CFG.VEH, {
    humvee:  { x: 1, hp: 1800, mul: 2.2, accel: 8.5, top: 17, len: 4.9, wid: 2.2, hgt: 1.95, soft: true },
    ptruck:  { x: 1, hp: 1800, mul: 2.5, accel: 7, top: 15, len: 7.1, wid: 2.4, hgt: 2.95, soft: true, heavy: true },
    acv:     { x: 1, hp: 2400, mul: 2.6, accel: 5.5, top: 10.5, len: 8.6, wid: 2.75, hgt: 2.55, heavy: true, mg: mg(0.55, 2.98, 1.75) },
    m1a2:    { x: 1, hp: 4600, mul: 3, accel: 5, top: 11, len: 7.5, wid: 3.2, hgt: 2.3, hard: true, crush: true, mg: can('gun120', 5, 1.1, 0.15, 1.74, 0.95, 4.5) },
    carrier: { x: 1, hp: 2250, mul: 2.6, accel: 7, top: 13, len: 6.2, wid: 2.45, hgt: 2.95, heavy: true },
    water:   { x: 1, hp: 2000, mul: 2.6, accel: 5, top: 9.5, len: 9.6, wid: 2.6, hgt: 3.4, jet: true, heavy: true },
    zsl93:   { x: 1, hp: 2300, mul: 2.6, accel: 6, top: 12, len: 6.1, wid: 2.5, hgt: 2.3, heavy: true, mg: mg(-0.1, 2.72, 1.75) },
    t59:     { x: 1, hp: 3700, mul: 3, accel: 4.4, top: 9.5, len: 6.1, wid: 3, hgt: 2.15, hard: true, crush: true, mg: can('gun100', 5.8, 0.95, 0.2, 1.66, 0.8, 4.3) } });
  /* 街上的車：沒有裝甲（soft），坦克輾得平；lock＝鎖了門，開不走 */
  Object.assign(CFG.VEH, { car: { x: 1, soft: true, lock: true, hp: 420, len: 4.5, wid: 1.8, hgt: 1.45 }, mvan: { x: 1, soft: true, lock: true, hp: 480, len: 5, wid: 1.9, hgt: 2.1 } }); VNAME.car = ['私家車', 'car']; VNAME.mvan = ['客貨車', 'delivery van'];
  for (const id in XD.vehicles) { const V = XD.vehicles[id]; VNAME[id] = [V.name[0], V.name[1].replace(/^Police/, 'police')]; VSIDE[id] = XD.factions[V.own].side === 'A' ? 'prot' : 'pol'; }
  const rifle = { min: 6, max: 58, err: 0.031 }, side = { min: 0, max: 36, err: 0.04 }; const snipe = { min: 14, max: 100, err: 0.013, far: 0.00008, see: 125 }; Object.assign(AIC, { m24: snipe, l96: snipe, qbu: { min: 12, max: 90, err: 0.014, far: 0.00008, see: 115 }, m4: rifle, ak: { min: 6, max: 56, err: 0.032 }, qbz: rifle, m18: side, glock: side, qsz: side, rev: side, rpg: { min: 9, max: 66, err: 0.02 }, cg84: { min: 10, max: 78, err: 0.016 }, pf08: { min: 10, max: 74, err: 0.018 } });
  const vr = { k: 0.8, r0: 0, r1: 70, n: 5, re: 1, hard: 2 }, vt = r1 => ({ k: 0.3, r0: 9, r1, n: 2, m: 3, re: 2 }); const vs = { k: 1.2, r0: 0, r1: 90, n: 2, re: 1 }; Object.assign(AIV, { m24: vs, l96: vs, qbu: vs, m4: vr, ak: vr, qbz: vr, rpg: vt(66), cg84: vt(78), pf08: vt(74) });          // 火箭先打車；同一部車不會人人都向它發射
  Object.assign(ADS_FOV, { m24: 22, l96: 22, qbu: 22, m4: 24, ak: 22, qbz: 23, rpg: 16, cg84: 22, pf08: 19, m18: 14, glock: 14, qsz: 14, rev: 14 }); Object.assign(WCLASS, { m24: 'rifle', l96: 'rifle', qbu: 'rifle', m4: 'rifle', ak: 'rifle', qbz: 'rifle', rpg: 'tube', cg84: 'tube', pf08: 'tube', m18: 'pistol', glock: 'pistol', qsz: 'pistol', rev: 'pistol', cleaver: 'melee', knife: 'melee', m67: 'hand', g86: 'hand' });
  Object.assign(WICON, { m24: '🔫', l96: '🔫', qbu: '🔫', m4: '🔫', ak: '🔫', qbz: '🔫', m18: '🔫', glock: '🔫', qsz: '🔫', rev: '🔫', rpg: '💥', cg84: '💥', pf08: '💥', gun120: '💥', gun100: '💥', cleaver: '🔪', knife: '🔪', m67: '💣', g86: '💣', blue: '💦', mg: '🔫', flying_char_siu: '🍖', egg_toss: '🥚', volts_100000: '⚡', nail_gun: '📌', honey_jar: '🍯', bun_toss: '🥟', belly_flop: '🐻' }); for (const v in XD.vehicles) WICON[v] = '🚗';
  Object.assign(OP_NM, { xa: { zh: '美軍與抵抗組織', en: 'the Marines and the resistance', En: 'The Marines and the resistance', mz: '進攻方', me: 'Attackers', one: 'attacker', cap: 'US MARINES AND THE RESISTANCE', has: 'HAVE', holds: 'HOLD' },
    xb: { zh: '解放軍與香港警察', en: 'the PLA and the police', En: 'The PLA and the police', mz: '守軍', me: 'Defenders', one: 'defender', cap: 'THE PLA AND THE POLICE', has: 'HAVE', holds: 'HOLD' } });
}
const xSquad = side => side === 'pol' && XM[GS.id].camp ? XR.squad.camp : XR.squad[side];
const xFac = u => XD.factions[ROLE[u.role].fac], xCalm = () => !!(GS.sb && GS.sb.calm);
/* 每一局的狀態。mesh：這一局另外加進場景的物件，離場時一次過拿走 */
const xState = () => ({ rk: [], nd: [], ndT: { prot: 6, pol: 6 }, tr: [], sup: [], supG: null, mesh: [], slow: 0, moodK: -1, moodT: 0, boss: null, kit: null, warm: [], key: {}, gone: new Set(), lq: [], lv: [] });
function xAdd(m) { G3.scene.add(m); GS.x.mesh.push(m); return m; }
function xDrop(m) { const i = GS.x ? GS.x.mesh.indexOf(m) : -1; if (i >= 0) GS.x.mesh.splice(i, 1); if (m) xFree(m); }
function xClear() { for (const u of GS.units) { u.blue = null; u.stain = 0; } if (GS.x) for (const m of GS.x.mesh.slice()) xFree(m); GS.x = null; GS.visit = null; }

/* ---------- 稱呼 ---------- */
/* 抵抗組織和警察的用戶名沿用原版的名單；美軍另有一份，取材自美國的歷史、民主制度和日常文化 */
BOT_NAMES.usmc = [
  'Freedom_Loading_99',       // 自由，載入中：99%
  'We_The_People_1787',       // 美國憲法的第一句
  'Life_Liberty_and_WiFi',    // 《獨立宣言》：生命、自由和追求幸福
  'First_Amendment_Fan',      // 憲法第一修正案：言論自由
  'Checks_and_Balances',      // 三權互相制衡
  'I_Voted_Sticker',          // 投票之後派的貼紙
  'Ballot_Box_Enjoyer',       // 投票箱
  'Bill_of_Rice',             // 《權利法案》Bill of Rights，加一碗飯
  'Democracy_To_Go',          // 民主，外賣自取
  'Town_Hall_Question_3',     // 市民大會
  'Jury_Duty_Monday',         // 陪審員
  'Boston_Tea_No_Milk',       // 波士頓傾茶事件
  'Midnight_Ride_1775',       // 獨立戰爭前夕的夜騎報信
  'Fourth_of_July_Baby',      // 七月四日，國慶
  'Lady_Liberty_Selfie',      // 自由神像
  'Bald_Eagle_Airlines',      // 白頭鷹
  'Uncle_Sams_Nephew',        // 山姆大叔
  'One_Small_Step_HKG',       // 登月名句
  'Land_of_Free_Refills',     // Land of the Free，加上免費添飲
  'Extra_Large_Please',       // 甚麼都要加大
  'Anything_But_Metric',      // 甚麼都可以做單位，就是不用公制
  '32_Degrees_Is_Freezing',   // 華氏三十二度就是冰點
  'Backyard_BBQ_Dad',         // 後園燒烤
  'Hotdog_Still_1_50',        // 幾十年不加價的熱狗
  'Ranch_On_Everything',      // 甚麼都加田園沙律醬
  'Tips_Not_Included',        // 貼士另計
  'Route_66_Roadtrip',        // 66 號公路
  'Yellow_School_Bus',        // 黃色校巴
  'Student_Loan_Veteran',     // 學生貸款
  'Turkey_Got_Pardoned',      // 感恩節赦免火雞
  'Groundhog_Says_Winter',    // 土撥鼠日
  'Halftime_Show_Fan',        // 美式足球的中場表演
  'Florida_Man_Abroad',       // 「佛羅里達男子」新聞標題
  'Howdy_Hong_Kong',          // 德州人打招呼
  'Yeehaw_Yee_Wo_St'          // 牛仔的 Yeehaw，撞上怡和街
];
/* 解放軍的用戶名：用漢語拼音寫的中國政治梗——讀錯字的成語、改一個字的口號、領導人的名句、愛國網民和審查員的口頭禪 */
BOT_NAMES.pla = [
  'tong_shang_kuan_yi',       // 通商寬衣：講稿上是「通商寬農」
  'jin_ke_lv_yu',             // 金科律玉：應該是金科玉律
  'yi_shi_qi_zhi',            // 頤使氣指：應該是頤指氣使
  'sa_ge_er_wang',            // 薩格爾王：應該是格薩爾王
  'bing_bang_wai_jiao',       // 冰棒外交：應該是乒乓外交
  'wei_ren_min_fu_wu_fei',    // 為人民服務費
  'gong_tong_fu_yu_ni_xian',  // 共同富裕，你先
  'dong_tai_qing_ling_shi',   // 動態清零食
  'ru_hua_nai_cha',           // 乳滑奶茶：讀起來就是「辱華」
  'bei_he_xie_le',            // 被河蟹了：被和諧了
  'la_qing_dan',              // 拉清單
  'bu_huan_jian_200_jin',     // 二百斤麥子，十里山路不換肩
  'chi_bao_le_mei_shi_gan',   // 吃飽了沒事幹的外國人
  'lu_qi_xiu_zi',             // 擼起袖子加油幹
  'men_sheng_fa_da_cai',      // 悶聲發大財
  'too_simple_naive',         // Too simple, sometimes naive
  'tan_xiao_feng_sheng',      // 談笑風生
  'wu_ke_feng_gao',           // 無可奉告
  'li_hai_le_wo_de_guo',      // 厲害了，我的國
  'yi_dian_dou_bu_neng_shao', // 一點都不能少
  'bu_hui_ru_hua_xia',        // 此生不悔入華夏
  'she_hui_zhu_yi_hao',       // 社會主義好
  'xian_gan_xie_guo_jia',     // 先感謝國家
  'zheng_neng_liang',         // 正能量
  'bo_li_xin_sui_le',         // 玻璃心碎了
  'xiao_fen_hong_ben_hong',   // 小粉紅本紅
  'fan_qiang_lai_ai_guo',     // 翻牆來愛國
  'wu_mao_wei_dao_zhang',     // 五毛未到賬
  'di_ba_chu_zheng',          // 帝吧出征
  'zhan_lang_wai_jiao',       // 戰狼外交
  'ying_ma_le',               // 贏麻了
  'yao_yao_ling_xian',        // 遙遙領先
  'zhen_jing_wai_mei',        // 震驚外媒
  'jing_wai_shi_li',          // 境外勢力
  'wo_yao_ju_bao_ni',         // 我要舉報你
  'you_guan_bu_men',          // 有關部門
  'qiang_lie_qian_ze',        // 強烈譴責
  'qing_xu_wen_ding',         // 群眾情緒穩定
  'bu_ming_zhen_xiang',       // 不明真相的群眾
  'cha_shui_biao',            // 查水錶
  'lai_he_cha',               // 來喝茶
  'ping_lun_qu_yi_guan_bi',   // 評論區已關閉
  'cha_wu_ci_ren',            // 查無此人
  'xun_xin_zi_shi',           // 尋釁滋事
  'jiu_cai_you_zhang_le',     // 韭菜又長了
  'jian_kang_ma_lv_de',       // 健康碼，綠的
  'he_suan_zuo_le_ma',        // 核酸做了嗎
  'tang_ping_da_shi'          // 躺平大師
];
const xSide = s => s === 'prot' ? L('美軍與抵抗組織', 'Marines & Resistance') : L('解放軍與警察', 'PLA & Police');

/* ---------- 編成 ---------- */
/* 一方 per 人怎樣分到各個兵種：按比例取整，剩下的給小數最大的，每種起碼一人 */
function xShare(side, per) {
  const S = xSquad(side), R = Object.keys(S), sum = R.reduce((a, r) => a + S[r], 0), N = {}; let left = per; for (const r of R) { N[r] = Math.max(1, Math.floor(S[r] / sum * per)); left -= N[r]; }
  R.sort((a, b) => (S[b] / sum * per - N[b]) - (S[a] / sum * per - N[a])); for (let i = 0; left > 0; i++, left--) N[R[i % R.length]]++; for (let i = R.length - 1; left < 0; i = (i + R.length - 1) % R.length) if (N[R[i]] > 1) { N[R[i]]--; left++; } return N;
}
function xSquads(a, b) { for (const sd of ['pol', 'prot']) { const N = xShare(sd, XR.per * (sd === 'pol' ? b : a)); for (const r of Object.keys(xSquad(sd))) for (let k = 0; k < N[r]; k++) mkUnit(sd, r); } }
/* 在哪一個出生位置部署：A 方的位置輪流配給兩個陣營——單數位（0、2…）是美軍，雙數位（1、3…）是抵抗組織；有多過一個的話，玩家用第一個，隊友平均分。警方隨機 */
function xSpawnAt(u, sp) { if (u.side !== 'prot' || sp.length < 2) return -1; const r = ROLE[u.role].fac === 'resistance' ? 1 : 0, n = (sp.length - r + 1) >> 1; return r + 2 * (u.isP ? 0 : u.n % n); }

/* ---------- 傷害 ----------
   直接攻擊（槍、火箭、近戰、Boss 的招式）：先乘攻擊者的攻擊倍率，再乘承受者的承傷倍率，各一次；載具撞擊、跌傷、藍色水劑不乘。
   然後看打中哪裡（o.zone，見 zoneOf；爆炸和 Boss 的招式當作軀幹）：頭 ×1.5，扣頭盔 → 生命；軀幹照計，扣防彈衣 → 生命；手腳 ×0.5，直接扣生命 */
function xHurt(u, dmg, src, o) {
  if (!u.alive || u.inv > 0 || GS.over || xCalm() || dmg <= 0 || (u.isP && GS.sb && GS.sb.god)) return 0;
  if (u.veh && o.type !== 'crash' && o.type !== 'blue') return 0; if (src && src !== u && mate(u, src.side) && !o.self) return 0;
  const blue = o.type === 'blue', z = o.type === 'hit' || o.type === 'mg' ? o.zone || 1 : 0, g = u.gear; let d = dmg; if (src && !src.isP && !src.boss && u.isP && !blue) d *= DIFF.dmg;
  if (o.type === 'hit') { if (src && !src.boss) d *= xFac(src).atk; d *= xFac(u).taken; }
  o.head = z === 2; o.limb = z === 3; if (z > 1) d *= z === 2 ? CFG.HEAD_MUL : CFG.LIMB_MUL; o.dealt = d; let q = d; const k = z === 1 ? 'vest' : z === 2 ? 'helmet' : ''; if (k && g[k] > 0) { const a = Math.min(g[k], q); g[k] -= a; q -= a; }
  u.hp -= q; u.lastHurt = GS.t; if (src) { if (u.lastBy && u.lastBy !== src) { u.lastBy2 = u.lastBy; u.lastBy2T = GS.t; } u.lastBy = src; }
  if (u.isP) { if (blue) UI.vig = Math.min(1, UI.vig + 0.1); else onPlayerHurt(d, q, src, o); }
  if (src && src.isP) { GS.stats.dmg += d; if (blue) hitPulse(false); else onPlayerHit(u, o, false); }
  if (!blue) sfx('hit', u.x, u.z, 0.6); if (u.hp <= 0) { knock(u, src, o); u.blue = null; } return d;
}

/* ---------- 射線：由 (ox, oy, oz) 沿單位向量飛 max 米，最先碰到甚麼 ---------- */
const _xr = { d: 0, u: null, v: null, b: null, zone: 0 };          // zone＝打中 u 的哪裡（見 zoneOf）
/* 射線與豎立圓柱（中心 cx, cz，半徑 r，由 y0 到 y1）的交點距離；沒有就回傳 -1 */
function xCyl(ox, oy, oz, dx, dy, dz, cx, cz, r, y0, y1) {
  const a = dx * dx + dz * dz, ex = ox - cx, ez = oz - cz; if (a < 1e-9) return -1; const b = ex * dx + ez * dz, c = ex * ex + ez * ez - r * r, q = b * b - a * c; if (q < 0) return -1; const s = Math.sqrt(q), t0 = Math.max(0, (-b - s) / a), t1 = (-b + s) / a; if (t1 < 0) return -1;
  let y = oy + dy * t0; if (y >= y0 && y <= y1) return t0; if (Math.abs(dy) < 1e-6) return -1; const t = ((y > y1 ? y1 : y0) - oy) / dy; return t >= t0 && t <= t1 ? t : -1;
}
function xRay(ox, oy, oz, dx, dy, dz, max, side, own) {
  const R = _xr, h = hyp(dx, dz) || 1; R.u = R.v = R.b = null; R.zone = 0; let d = rayHit(ox, oy, oz, dx, dy, dz, max);
  for (const b of GS.barrs) { if (!b.blockP) continue; const c = Math.cos(b.ang), s = Math.sin(b.ang); for (let k = b.hl ? -2 : 0; k <= (b.hl ? 2 : 0); k++) { const t = xCyl(ox, oy, oz, dx, dy, dz, b.x - s * b.hl * k / 2, b.z + c * b.hl * k / 2, b.r, b.y - 0.2, b.y + b.h); if (t >= 0 && t < d) d = t; } }
  for (const v of GS.vehs) { if (v.dead || v === own.veh) continue; const t = rayVeh(v, ox, oy, oz, dx, dy, dz, d); if (t >= 0) { d = t; R.v = v; } }
  for (const e of GS.units) { if (!e.alive || e === own || e.veh || mate(e, side)) continue; const top = hitTop(e), n = top < 0.9 ? 3 : 1;          /* 躺在地上：沿着身體分三截來量，由近到遠是腳、軀幹、頭 */
    for (let k = 0; k < n; k++) { const s = n > 1 ? 0.2 + k * 0.6 : 0, t = xCyl(ox, oy, oz, dx, dy, dz, e.x - Math.cos(e.ang) * s, e.z - Math.sin(e.ang) * s, 0.45, e.y - 0.05, e.y + top); if (t < 0 || t >= d) continue; d = t; R.u = e; R.v = null; R.zone = n > 1 ? (k === 2 ? 2 : k ? 1 : 3) : zoneOf(e, oy + dy * t - e.y, Math.abs((ox - e.x) * dz - (oz - e.z) * dx) / h); } }
  if (GS.x.boss && side === 'prot') for (const B of GS.x.boss.list) { if (!xBossOpen(B)) continue; const t = xCyl(ox, oy, oz, dx, dy, dz, B.x, B.z, B.rad, B.y, B.y + B.tall); if (t < 0 || t >= d) continue; d = t; R.b = B; R.u = R.v = null; }
  R.d = d; return R;
}

/* ---------- 開火 ---------- */
/* 槍口的位置：第一人稱在畫面右下，其他人在右肩前面 */
function xMuzzle(u, dx, dy, dz, o) { const c = Math.cos(u.ang), s = Math.sin(u.ang), fp = u.isP && !CAM.third, f = fp ? 0.9 : 1.05, r = (fp ? 0.13 : 0.12) * (1 - (fp ? CAM.ads : 0)), y = eyeY(u) - (fp ? 0.12 - CAM.ads * 0.05 : 0.2); o[0] = u.x + dx * f - s * r; o[1] = y + dy * f; o[2] = u.z + dz * f + c * r; return o; }
const _xm = [0, 0, 0];
function xFire(u, wn, dir) {
  const W = CFG.W[wn], ws = u.w[wn]; if (GS.over || xCalm() || ws.mag <= 0) return false; ws.mag--; ws.cd = Math.min(0, ws.cd) + W.rate; u.atkT = 0;          // 餘下不足一步的時間帶到下一發：幀率高低，射速都一樣
  u.atkKind = 'shoot'; u.cur = wn;
  let dx = dir[0], dy = dir[1], dz = dir[2]; const sp = u.isP ? lerp(W.hip, W.spread, CAM.ads) * (u.spd > 1.5 ? 1.5 : 1) * stv(CFG.STANCE.spread, u.stK) * (W.ray ? 1 + Math.min(1.5, CAM.kick * 14) : 1) : 0; if (sp) { dx += rnd(-sp, sp); dy += rnd(-sp, sp); dz += rnd(-sp, sp); }
  const l = hyp3(dx, dy, dz); dx /= l; dy /= l; dz /= l; const m = xMuzzle(u, dx, dy, dz, _xm), c = G3.camera.position, near = Math.abs(u.x - c.x) + Math.abs(u.z - c.z) < 110;
  if (W.ray) { const R = xRay(u.x, eyeY(u) - 0.05, u.z, dx, dy, dz, W.range, u.side, u), x = u.x + dx * R.d, y = eyeY(u) - 0.05 + dy * R.d, z = u.z + dz * R.d; if (GS.x.tr.length < 90) GS.x.tr.push({ x: m[0], y: m[1], z: m[2], dx: x - m[0], dy: y - m[1], dz: z - m[2], l: hyp3(x - m[0], y - m[1], z - m[2]) || 1, t: 0 });
    if (near) { fx(1, m[0], m[1], m[2], dx * 2, dy * 2, dz * 2, 0.045, rnd(0.3, 0.5), 0.6, 0xffdf9a, 1); if (Math.random() < 0.35) fx(0, m[0], m[1], m[2], dx * 1.5, 0.5, dz * 1.5, 0.45, 0.12, 0.55, 0xc9c9c6, 0.22, 0, 2); }
    if (R.u) { xHurt(R.u, W.dmg, u, { type: 'hit', zone: R.zone, fx: dx, fz: dz, wpn: wn }); if (near) fxBlood(x, y, z, 2, dx, dz); } else if (R.b) xBossHit(R.b, W.dmg, u); else if (R.v) { xHitVeh(R.v, W, u); if (near) fxSpark(x, y, z, 0xffe3a6, 3); if (Math.random() < 0.4) sfx('clank', x, z, 0.35); } else if (R.d < W.range - 1 && near) { fxDust(x - dx * 0.1, y, z - dz * 0.1, 0xb9b2a2, 2); if (Math.random() < 0.25) sfx('ric', x, z, 0.5); }
    sfx(wn, u.x, u.z); }
  else { const y0 = eyeY(u) - 0.05, ax = m[0] - u.x, ay = m[1] - y0, az = m[2] - u.z, g = hyp3(ax, ay, az), R = xRay(u.x, y0, u.z, ax / g, ay / g, az / g, g, u.side, u); sfx(wn, u.x, u.z);          // 筒口在身前一米左右：中間已經有牆、有車或者有人，就在那裡爆
    if (R.d < g - 0.01) { const q = Math.max(0, R.d - 0.05) / g; xBoom(u.x + ax * q, y0 + ay * q, u.z + az * q, W, u, wn, R.v, R.u); } else GS.x.rk.push({ k: wn, x: m[0], y: m[1], z: m[2], vx: dx * W.speed, vy: dy * W.speed, vz: dz * W.speed, own: u, side: u.side, life: 5, em: 0 });
    if (near) { for (let k = 0; k < 7; k++) { const s = rnd(2, 7); fx(0, u.x - dx * 0.9, m[1], u.z - dz * 0.9, -dx * s + rnd(-1, 1), rnd(-0.2, 0.9), -dz * s + rnd(-1, 1), rnd(0.7, 1.5), 0.5, 2.6, 0xc7c2b6, 0.42, -0.1, 1.4); } fx(1, u.x - dx, m[1], u.z - dz, -dx * 5, 0, -dz * 5, 0.12, 1.4, 0.6, 0xffc470, 1); fx(1, m[0], m[1], m[2], 0, 0, 0, 0.09, 0.9, 1.6, 0xffd9a0, 1); }
    if (u.isP) GS.shake = Math.max(GS.shake, 0.35); }
  if (ws.mag === 0) xReload(u); return true;
}
/* 打中一部車。裝甲厚的（坦克），子彈和刀傷不到，只有火花；自己一方的車只會擋住子彈，不受傷（訓練場例外） */
const xFoeVeh = (v, u) => v.side !== u.side || isTrain();
function xHitVeh(v, W, u) { if (xFoeVeh(v, u) && (!CFG.VEH[v.kind].hard || W.aoe)) hurtVeh(v, W.vdmg, u); }
/* 玩家的左鍵：步槍按住連射；手槍、火箭筒和無後坐力炮按一下打一發。手槍連按得比射速快，早按的一下留到打得出為止 */
function xTrigger(u, wn, W, ws, dir, down) {
  if (!down || GS.over) return; const edge = IN.lmbEdge; if (xCalm()) { if (edge) logMsg(L('停火中：雙方都不開火。', 'Ceasefire: nobody is shooting.'), 'warn'); return; } if (edge) u.trg = GS.t; if (!W.auto && !(edge || (W.ray && GS.t - u.trg < 0.15))) return;
  if (ws.mag <= 0) { if (edge && ws.rel <= 0 && !xReload(u)) { UI.dry = 1.2; sfx('dry', u.x, u.z, 1, true); } return; }
  if (fireW(u, wn, dir)) { u.trg = -9; const q = 1 - CAM.ads * 0.35; CAM.kick += W.kick * q; if (W.ray) { CAM.pitch = Math.min(1.45, CAM.pitch + W.kick * 0.16 * q); CAM.ang += rnd(-1, 1) * W.kick * 0.13 * q; } }
}
const xDry = u => { const v = u.veh; if (v) return CFG.VEH[v.kind].mg ? CFG.VEH[v.kind].mg.cannon ? L('坦克炮裝填中', 'The tank gun is reloading') : L('機槍過熱：等它冷卻', 'The gun has overheated: let it cool') : L('水箱空了，補回四分之一才可以再噴', 'The tank is empty: it has to refill to a quarter first'); const ws = u.w[u.cur]; return ws && ws.mag + ws.res > 0 ? L('換彈匣：按 R', 'Reload: press R') : L('空彈　去補給箱補彈藥', 'Out of ammunition — find a supply crate'); };
/* 換彈匣／裝填：後備彈藥夠多少就裝多少 */
function xReload(u) { const wn = u.cur, W = CFG.W[wn], ws = u.w[wn]; if (!W || !W.load || !ws || ws.rel > 0 || ws.mag >= W.mag || ws.res <= 0 || u.heal > 0 || u.busy > 0) return false; ws.rel = ws.relT = W.load; return true; }
const XLOAD = { m24: [[0.1, 'bolt'], [0.235, 'shell'], [0.371, 'shell'], [0.507, 'shell'], [0.643, 'shell'], [0.779, 'shell'], [0.9, 'bolt']], rifle: [[0.12, 'magOut'], [0.55, 'magIn'], [0.86, 'bolt']], tube: [[0.1, 'tubeOpen'], [0.55, 'tubeIn'], [0.88, 'tubeShut']], pistol: [[0.14, 'magOut'], [0.56, 'magIn'], [0.86, 'slide']], rev: [[0.1, 'cyl'], [0.26, 'brass'], [0.62, 'magIn'], [0.88, 'cyl']], pf08: [[0.3, 'tubeDrop'], [0.62, 'cloth'], [0.88, 'tubeShut']] };
/* 拿在手上才可以裝：換了另一件武器、上了車就停手，回來由頭裝過。空了的槍一拿起就自動裝 */
function xLoadTick(u, wn, ws, W, dt) {
  const held = u.cur === wn && !u.veh;
  if (ws.rel <= 0) {
    if (held) { if (!GS.over && (u.isP ? ws.mag <= 0 && u.atkT > 0.35 && CAM.swT <= 0 : u.atkT > 3.5 && ws.mag < W.mag * 0.7)) xReload(u); }
    else if (!u.isP && ws.mag < W.mag && u.atkT > 6) { const n = Math.min(W.mag - ws.mag, ws.res); ws.mag += n; ws.res -= n; } return; }          // 機器人：收起了的手槍，閒下來就當是裝好了
  if (!held) { ws.rel = 0; return; } if (u.heal > 0 || u.busy > 0) return;
  const a = 1 - ws.rel / ws.relT; ws.rel -= dt; const b = 1 - ws.rel / ws.relT; for (const q of XLOAD[wn] || XLOAD[WCLASS[wn]]) if (a < q[0] && b >= q[0]) sfx(q[1], u.x, u.z, u.isP ? 0.9 : 0.4);
  if (ws.rel <= 0) { ws.rel = 0; const n = Math.min(W.mag - ws.mag, ws.res); ws.mag += n; if (!(u.isP && GS.sb && GS.sb.ammo)) ws.res -= n; }
}

/* ---------- 刀斬在 Boss 身上：斬叉燒是菜刀的本行 ---------- */
function xChop(u, W, ca, sa) {
  const Q = GS.x && GS.x.boss; if (!Q || u.side !== 'prot') return false;
  for (const B of Q.list) { if (!xBossOpen(B)) continue; const dx = B.x - u.x, dz = B.z - u.z, d = hyp(dx, dz) || 1; if (d - B.rad > W.range || (dx * ca + dz * sa) / d < 0.45) continue;
    const x = B.x - dx / d * B.rad, z = B.z - dz / d * B.rad; xBossHit(B, W.dmg * ((W.vs && W.vs[B.boss.id]) || 1), u); sfx(W.hit, x, z, 0.8); fxDust(x, u.y + 1.3, z, XTONE[B.boss.id][0], 6);
    if (u.isP && W.vs && B.boss.id === 'lee_char_siu' && !Q.chop) { Q.chop = 1; toast(L('斬料！', 'Chop chop!'), L('呢把刀，斬慣叉燒', 'This cleaver has seen a lot of char siu')); } return true; }
  return false;
}

/* ---------- 火箭彈：有飛行時間，會下墜，一路噴煙；碰到牆、車、敵人就爆 ---------- */
function xRockets(dt) {
  const Q = GS.x.rk; for (let i = Q.length - 1; i >= 0; i--) { const p = Q[i], W = CFG.W[p.k]; p.life -= dt; let dead = p.life <= 0; const n = Math.max(1, Math.ceil(hyp3(p.vx, p.vy, p.vz) * dt / 0.5)), h = dt / n;
    for (let s = 0; s < n && !dead; s++) { p.vy -= W.grav * h; const nx = p.x + p.vx * h, ny = p.y + p.vy * h, nz = p.z + p.vz * h; let hit = !inWorld(nx, nz) || solidAt((p.x + nx) / 2, (p.y + ny) / 2, (p.z + nz) / 2) || solidAt(nx, ny, nz), who = null, veh = null;
      if (!hit) for (const b of GS.barrs) if (b.blockP && ny > b.y - 0.1 && ny < b.y + b.h && barrDist(b, nx, nz) < b.r) { hit = true; break; }
      if (!hit) for (const v of GS.vehs) { if (v.dead || v === p.own.veh) continue; const C = CFG.VEH[v.kind]; if (ny < v.y + 0.2 || ny > v.y + C.hgt || Math.abs(nx - v.x) > C.len || Math.abs(nz - v.z) > C.len) continue; const l = vehLocal(v, nx, nz); if (Math.abs(l[0]) < C.len / 2 && Math.abs(l[1]) < C.wid / 2) { hit = true; veh = v; break; } }
      if (!hit) for (const e of GS.units) if (e.alive && !e.veh && !mate(e, p.side) && hitUnit(e, nx, ny, nz, p.vx, p.vz)) { hit = true; who = e; break; }
      if (!hit && GS.x.boss && p.side === 'prot') for (const B of GS.x.boss.list) if (xBossOpen(B) && hyp(nx - B.x, nz - B.z) < B.rad && ny > B.y && ny < B.y + B.tall) { hit = true; break; }
      if (hit) { dead = true; xBoom(p.x, p.y, p.z, W, p.own, p.k, veh, who); } else { p.x = nx; p.y = ny; p.z = nz; } }
    if (dead) { Q.splice(i, 1); continue; } if (W.slug) continue; p.em += dt; while (p.em > 0.012) { p.em -= 0.012; const b = p.em; fx(0, p.x - p.vx * b, p.y - p.vy * b, p.z - p.vz * b, rnd(-0.4, 0.4), rnd(0, 0.5), rnd(-0.4, 0.4), rnd(0.7, 1.3), 0.22, 1.1, 0xd2cfc8, 0.4, -0.05, 1); } fx(1, p.x, p.y, p.z, 0, 0, 0, 0.05, 0.6, 0.3, 0xffb050, 1); }
}
function xBoom(x, y, z, W, own, wn, veh, who) {
  fxFireball(x, y + 0.3, z, W.aoe * 0.8); fxBoom(x, y + 0.5, z); const n = Math.round(10 * FX.rate); for (let k = 0; k < n; k++) fx(0, x, y + 0.2, z, rnd(-5, 5), rnd(3, 9), rnd(-5, 5), rnd(0.7, 1.2), 0.12, 0.05, 0x5a5148, 1, 14, 0.2);
  for (let k = 0; k < n; k++) { const a = rnd(0, TAU), s = rnd(2, 6); fx(0, x, y + 0.3, z, Math.cos(a) * s, rnd(0.3, 1.4), Math.sin(a) * s, rnd(1.2, 2.2), 0.8, 3.2, 0x9a948a, 0.45, 0, 1.6); } sfx('blast', x, z); { const d = hyp(PL.x - x, PL.z - z); if (d < 26) GS.shake = Math.max(GS.shake, 0.7 * (1 - d / 26)); }
  const see = (tx, ty, tz) => rayClear(x, y + 0.35, z, tx, ty, tz) || rayClear(x, y + 1.3, z, tx, ty, tz); frailBlast(x, z, W.slug ? 3 : 1.6);
  for (const e of GS.units) { if (!e.alive || e.veh || mate(e, own.side)) continue; const dx = e.x - x, dz = e.z - z, d = hyp(dx, dz); if (e !== who && (d > W.aoe || Math.abs(e.y + 0.9 - y) > 3 || !see(e.x, e.y + 1, e.z))) continue; xHurt(e, W.dmg * (e === who ? 1 : 1 - 0.65 * d / W.aoe), own, { type: 'hit', fx: dx / (d || 1), fz: dz / (d || 1), wpn: wn }); }
  for (const v of GS.vehs) if (!v.dead && v !== own.veh && xFoeVeh(v, own)) { if (v === veh) hurtVeh(v, W.vdmg, own); else if (hyp(v.x - x, v.z - z) < W.aoe + 1.5) hurtVeh(v, W.vdmg * 0.3, own); }
  if (GS.x.boss && own.side === 'prot') for (const B of GS.x.boss.list) { const d = Math.max(0, hyp(B.x - x, B.z - z) - B.rad); if (xBossOpen(B) && d < W.aoe) xBossHit(B, W.dmg * W.boss * (1 - 0.65 * d / W.aoe), own); }
}

/* AI 打有人的車：每一下只算三成半。車裡的人停下來開火，也有時間看見自己被圍攻，再決定走不走；玩家打車不打折扣 */
const xVehCut = (v, src) => !src ? XR.bump : !src.isP && !src.boss && v.drv && !isTrain() ? 0.35 : 1;          // 沒有人打的（撞牆、撞樹）是環境傷害
/* ---------- 補給箱：走近站一會，兩支槍的後備彈藥一齊補滿。每個防區在雙方的來路和出生位置各有幾個；外形跟所屬的一方，哪一方的人都用得到 ---------- */
function xSupply(cps) {
  const X = GS.x, D = GS.D, P = []; if (X.supG) xDrop(X.supG); const near = (R, r) => { let b = null, bd = 1e9; for (const p of R || []) { const e = Math.abs(p.d * NAVC - r); if (e < bd) { bd = e; b = p; } } return b && bd < 12 ? b : null; };
  for (const sd of ['prot', 'pol']) for (const s of D.spawn[sd]) P.push([s[0], s[1], floorAt(s[0], s[1], lvTop(s[3])), sd]);
  for (const c of cps) for (const R of [c.route, c.routeD]) for (const m of [4, 34]) { const p = near(R, c.r + m); if (p) P.push([p.x - Math.sin(p.a) * 3.4, p.z + Math.cos(p.a) * 3.4, p.y, R === c.route ? D.attacker : other(D.attacker)]); }
  xCrates(P);
}
/* 在這些位置各放一個補給箱（每項：x、z、y、所屬的一方），太近的只放一個 */
function xCrates(P) {
  const X = GS.x, g = X.supG = xAdd(new THREE.Group()); X.sup = []; for (const p of P) { const q = standNear(p[0], p[1], p[2], 3); if (!q || X.sup.some(o => hyp(o.x - q[0], o.z - q[2]) < 7)) continue; const m = new THREE.Mesh(p[3] === 'pol' ? xCrateGeoB() : xCrateGeo(), G3.mat.plain), a = hash2(q[0], q[2]) * 6; X.sup.push({ x: q[0], y: q[1], z: q[2], a: -a }); m.position.set(q[0], q[1], q[2]); m.rotation.y = a; g.add(m); }
}
const xLack = u => { const R = ROLE[u.role], a = u.w[R.prim], b = u.w[R.sec]; return !!a && (a.res < CFG.W[R.prim].res || b.res < CFG.W[R.sec].res); };
function xSupplyTick(u, dt) {
  if (!u.alive || u.veh || !xLack(u)) { u.supT = 0; return; } let on = false; for (const s of GS.x.sup) if (Math.abs(s.y - u.y) < 1.6 && hyp(s.x - u.x, s.z - u.z) < XR.supply.r) { on = true; break; } if (!on) { u.supT = 0; return; }
  u.supT = (u.supT || 0) + dt; if (u.supT < XR.supply.t) return; u.supT = 0; for (const wn of [ROLE[u.role].prim, ROLE[u.role].sec]) u.w[wn].res = CFG.W[wn].res; sfx('ammo', u.x, u.z, u.isP ? 1 : 0.4); if (u.isP) logMsg(L('彈藥補滿', 'Ammunition topped up'), 'good');
}

/* 每一方最好的一部車先停着 40 秒，AI 不會馬上開走：玩家那一邊是留給玩家的（玩家已經在車上就不用留；等夠 40 秒、玩家又在 30 米以外，隊友才會去開），對方的也等同樣的時間。每半秒叫一次 */
const XPICK = ['m1a2', 't59', 'acv', 'zsl93', 'humvee', 'water', 'ptruck', 'carrier'];
function xSpare(side) {
  const us = side === GS.side; if (us && PL.veh) return null; let b = null; for (const v of GS.vehs) if (!v.dead && !v.drv && !v.crew && v.own === side && (!b || XPICK.indexOf(v.kind) < XPICK.indexOf(b.kind))) b = v;
  return !b || (b.kept = (b.kept || 0) + 0.5) > 40 && !(us && hyp(PL.x - b.x, PL.z - b.z) < 30) ? null : b;
}

/* ---------- 街上的車 ----------
   每關停着幾部的士、紅色小巴和警車（可以開）、私家車和客貨車（鎖了門）；碼頭和軍營還有一排排的解放軍運輸車。不屬於任何一方，壞了不會補。車身佔住的一帶不列入行車的路，AI 開車會繞過去；只有美軍坦克的司機見到前面有警車，會特登駛過去輾 */
function xCivs() {
  const Q = XM[GS.id], nv = WD.nav, L0 = (Q && Q.civ) || []; for (let i = 0; i < L0.length; i++) { if (GS.x && GS.x.gone.has(i)) continue; const q = L0[i], v = addVehicle(q[0], q[1], q[2], -q[3] * Math.PI / 180, 'civ', q[4]), C = CFG.VEH[q[0]], hl = C.len / 2 + 1.4, hw = C.wid / 2 + 1.4, R = hyp(hl, hw); v.civ = i;
    for (let nz = Math.max(0, ((v.z - R) / NAVC) | 0); nz <= Math.min(nv.NH - 1, ((v.z + R) / NAVC) | 0); nz++) for (let nx = Math.max(0, ((v.x - R) / NAVC) | 0); nx <= Math.min(nv.NW - 1, ((v.x + R) / NAVC) | 0); nx++) { const l = vehLocal(v, (nx + 0.5) * NAVC, (nz + 0.5) * NAVC), m = nz * nv.NW + nx; if (Math.abs(l[0]) < hl && Math.abs(l[1]) < hw && Math.abs(nv.h[m] - v.y) < 1.2) nv.veh[m] = 0; } }
}

/* ---------- 車頂的機槍、坦克的主炮 ----------
   炮塔慢慢轉向司機指的地方。機槍：按住就一發接一發打過去，每發都是即時命中的射線；v.water＝離過熱還有多少（1 全涼，0 過熱），v.dry＝過熱了，要涼到 ready 才可以再打。
   主炮：裝好才打得出，彈頭有飛行時間；v.water＝裝填到幾成（1 裝好），v.dry＝還在裝。v.jt＝離上一發多久 */
const _mg = [0, 0, 0], _md = new THREE.Vector3();
function xMgPivot(v) { const G = CFG.VEH[v.kind].mg, c = Math.cos(v.pit), s = Math.sin(v.pit), w = vehWorld(v, G.x * c - G.y * s, 0), o = G.o || 0; _mg[0] = w[0] + Math.cos(v.tur) * o; _mg[1] = v.y + G.x * s + G.y * c; _mg[2] = w[1] + Math.sin(v.tur) * o; return _mg; }
/* 玩家：畫面正中望着的那一點（人、車或者牆）就是瞄準的地方；炮彈會下墜，仰角要計算在內 */
function xMgAim(v) {
  const G = CFG.VEH[v.kind].mg, c = G3.camera.position, p = xMgPivot(v), px = p[0], py = p[1], pz = p[2]; G3.camera.getWorldDirection(_md); const d = Math.max(8, xRay(c.x, c.y, c.z, _md.x, _md.y, _md.z, 130, v.side, v.drv).d), tx = c.x + _md.x * d, ty = c.y + _md.y * d, tz = c.z + _md.z * d;
  v.aimD = d; v.aimA = Math.atan2(tz - pz, tx - px); v.aimP = xLay(G, hyp(tx - px, tz - pz), ty - py);
}
const xLay = (G, d, h) => { const W = G.cannon && CFG.W[G.cannon], th = W ? ballistic(Math.max(1, d), h, W.speed, W.grav, false) : null; return th === null ? Math.atan2(h, d) : th; };
/* AI：每半秒找一次目標。機槍打最近而又看得見的敵人（人或者對方的車），打一輪停一停；坦克先打車，其次打人多的地方，不向腳邊開炮 */
function xMgAi(v, dt) {
  const G = CFG.VEH[v.kind].mg, W = G.cannon && CFG.W[G.cannon], A = v.drv.ai, p = xMgPivot(v), px = p[0], py = p[1], pz = p[2], r0 = W ? 10 : 3.5; if ((A.jT -= dt) <= 0) { A.jT = 0.5; let bd = G.range * 0.72, t = null, h = 1;
    if (!xCalm()) { for (const e of GS.units) { if (!e.alive || e.veh || e.side === v.side) continue; const d = hyp(e.x - px, e.z - pz); let q = d; if (d < r0 || d > G.range * 0.72) continue; if (W) { let n = 0; for (const o of GS.units) if (o.alive && !o.veh && o.side === e.side && hyp(o.x - e.x, o.z - e.z) < W.aoe) n++; q = d * (n > 2 ? 0.5 : n > 1 ? 0.7 : 1); } if (q >= bd || !rayClear(px, py, pz, e.x, e.y + 1.1, e.z) || mateVeh(v.side, v, px, py, pz, (e.x - px) / d, (e.y + 1.1 - py) / d, (e.z - pz) / d, d)) continue; bd = q; t = e; h = W ? 0.5 : 1; }
      for (const o of GS.vehs) { if (o.dead || !o.drv || o.side === v.side || (!W && CFG.VEH[o.kind].hard)) continue; const d = hyp(o.x - px, o.z - pz), q = d * (W ? 0.4 : 1.4); if (d > r0 && d < G.range * 0.85 && q < bd && rayClear(px, py, pz, o.x, o.y + 1.6, o.z)) { bd = q; t = o; h = 1.3; } } }
    if (GS.x.boss && v.side === 'prot' && !xCalm()) for (const B of GS.x.boss.list) { if (!xBossOpen(B)) continue; const d = hyp(B.x - px, B.z - pz), q = d * 1.1; if (d > r0 && d < G.range * 0.72 && q < bd && rayClear(px, py, pz, B.x, B.y + 1.6, B.z)) { bd = q; t = B; h = 1.4; } }
    A.jOn = !!t; if (t) { const k = DIFF.aim * (W ? 0.011 : 0.016), d0 = hyp(t.x - px, t.z - pz), tf = W ? d0 / W.speed + 0.15 : 0.25, dx = t.x + (t.vx || 0) * tf - px, dz = t.z + (t.vz || 0) * tf - pz; v.aimA = Math.atan2(dz, dx) + gauss() * k; v.aimP = xLay(G, hyp(dx, dz), t.y + h - py) + gauss() * k * 0.6; } }
  if (W) { v.jet = !!A.jOn && Math.abs(angDiff(v.aimA, v.tur)) < 0.03 && Math.abs(v.aimP - v.tp) < 0.03; return; }
  A.bT -= dt; if (A.bT <= 0) { A.bN = A.bN ? 0 : 1; A.bT = A.bN ? rnd(0.9, 1.7) : rnd(0.7, 1.3); } v.jet = !!A.jOn && !!A.bN && Math.abs(angDiff(v.aimA, v.tur)) < 0.09;
}
function xMgTick(v, dt) {
  const G = CFG.VEH[v.kind].mg, drv = v.drv, calm = xCalm() || GS.over; if (!drv) v.jet = false; else { if (drv.isP) xMgAim(v); else xMgAi(v, dt); v.tur += clamp(angDiff(v.aimA, v.tur), -G.turn * dt, G.turn * dt); v.tp += clamp(clamp(v.aimP, G.down, G.up) - v.tp, -G.turn * dt, G.turn * dt); }
  v.gun.rotation.y = v.ang - v.tur; const on = !!drv && v.jet && !v.dry && !calm, bar = v.gun.children[0]; bar.rotation.z = v.tp - v.pit * Math.cos(v.tur - v.ang);
  if (G.cannon) { v.jt += dt; bar.position.x = G.o - 0.5 * Math.max(0, 1 - v.jt / 0.5); if (v.water < 1 && drv) { v.water = Math.min(1, v.water + dt / G.load); if (v.water >= 1) { v.dry = false; if (drv.isP) sfx('breech', v.x, v.z, 0.8); } } if (on && v.jt > 0.5) { v.jt = 0; v.water = 0; v.dry = true; xShell(v, G, drv); } return; }
  bar.position.x = on ? -0.04 * Math.random() : 0;
  if (!on) { v.water = Math.min(1, v.water + dt / G.cool); if (v.water >= G.ready) v.dry = false; v.jt = G.rate; return; } v.water -= dt / G.hot; if (v.water <= 0) { v.water = 0; v.dry = true; sfx('hiss', v.x, v.z, 0.6); }
  for (v.jt += dt; v.jt >= G.rate; v.jt -= G.rate) { const p = xMgPivot(v), a = v.tur + gauss() * G.spread, b = v.tp + gauss() * G.spread * 0.7, cb = Math.cos(b), dx = Math.cos(a) * cb, dy = Math.sin(b), dz = Math.sin(a) * cb, x0 = p[0], y0 = p[1], z0 = p[2], R = xRay(x0, y0, z0, dx, dy, dz, G.range, v.side, drv), x = x0 + dx * R.d, y = y0 + dy * R.d, z = z0 + dz * R.d;
    if (GS.x.tr.length < 90) GS.x.tr.push({ x: x0 + dx * G.l, y: y0 + dy * G.l, z: z0 + dz * G.l, dx: dx * (R.d - G.l), dy: dy * (R.d - G.l), dz: dz * (R.d - G.l), l: Math.max(0.1, R.d - G.l), t: 0 });
    fx(1, x0 + dx * G.l, y0 + dy * G.l, z0 + dz * G.l, dx * 3, dy * 3, dz * 3, 0.05, rnd(0.45, 0.75), 0.9, 0xffd890, 1); if (Math.random() < 0.4) fx(0, x0 + dx * G.l, y0 + dy * G.l, z0 + dz * G.l, dx * 2, 0.6, dz * 2, 0.6, 0.2, 0.9, 0xc9c9c6, 0.24, 0, 2); sfx('mg', v.x, v.z); if (drv.isP) GS.shake = Math.max(GS.shake, 0.12);
    if (R.u) { xHurt(R.u, G.dmg, drv, { type: 'mg', zone: R.zone, fx: dx, fz: dz, wpn: 'mg' }); fxBlood(x, y, z, 2, dx, dz); } else if (R.b) { xBossHit(R.b, G.dmg * G.boss, drv); fxDust(x, y, z, XTONE[R.b.boss.id][0], 3); } else if (R.v) { xHitVeh(R.v, G, drv); fxSpark(x, y, z, 0xffe3a6, 3); if (Math.random() < 0.4) sfx('clank', x, z, 0.35); } else if (R.d < G.range - 1) { fxDust(x - dx * 0.1, y, z - dz * 0.1, 0xb9b2a2, 3); if (Math.random() < 0.3) sfx('ric', x, z, 0.5); } }
}
/* 打一發炮彈。炮管伸出車身幾米：炮口已經頂着牆或者人，就在那裡爆 */
function xShell(v, G, drv) {
  const W = CFG.W[G.cannon], p = xMgPivot(v), cb = Math.cos(v.tp), dx = Math.cos(v.tur) * cb, dy = Math.sin(v.tp), dz = Math.sin(v.tur) * cb, x0 = p[0], y0 = p[1], z0 = p[2], R = xRay(x0, y0, z0, dx, dy, dz, G.l, v.side, drv), x = x0 + dx * G.l, y = y0 + dy * G.l, z = z0 + dz * G.l; sfx('cannon', v.x, v.z);
  if (R.d < G.l - 0.05) { const q = Math.max(0, R.d - 0.1); xBoom(x0 + dx * q, y0 + dy * q, z0 + dz * q, W, drv, G.cannon, R.v, R.u); } else GS.x.rk.push({ k: G.cannon, x, y, z, vx: dx * W.speed, vy: dy * W.speed, vz: dz * W.speed, own: drv, side: v.side, life: 3, em: 0 });
  for (const [t, s, a] of [[1.6, 2.6, 1], [2.8, 1.2, 0.9]]) fx(1, x + dx * (t - 1), y, z + dz * (t - 1), dx * 6, 0, dz * 6, 0.11, s, 1.4, 0xffd08a, a); for (let k = 0; k < 9; k++) fx(0, x, y, z, dx * rnd(3, 11) + rnd(-2, 2), rnd(0, 1.6), dz * rnd(3, 11) + rnd(-2, 2), rnd(0.8, 1.7), 0.7, 3.2, 0xbdb6a8, 0.45, -0.05, 1.6);
  for (let k = 0; k < 8; k++) { const a = rnd(0, TAU); fx(0, v.x + Math.cos(a) * 2, v.y + 0.3, v.z + Math.sin(a) * 2, Math.cos(a) * rnd(1, 4), rnd(0.2, 0.9), Math.sin(a) * rnd(1, 4), rnd(0.7, 1.3), 0.5, 2.2, 0xb5ab97, 0.3, 0, 1.6); } GS.shake = Math.max(GS.shake, drv.isP ? 0.55 : hyp(PL.x - v.x, PL.z - v.z) < 24 ? 0.25 : 0); v.spd -= 0.9 * Math.cos(v.tur - v.ang);
}

/* ---------- 藍色水劑 ----------
   命中的一刻不扣血；之後每 step 秒扣 hp 點，到最後一次命中之後 dur 秒為止（剛好到期的那一下也扣）。再命中只延長到期的時間，下一次扣血的時刻不變。
   全部用遊戲時鐘：暫停就停，一步太長就一次過補足。在每一步的最後結算，同一步裡停火、結算、倒下的話已經先清走了 */
function xDye(u, src) {
  if (!u.alive || u.veh || u.inv > 0 || GS.over || xCalm() || (src && mate(u, src.side))) return false; const B = XD.blue, q = u.blue; u.stain = B.dur + 5;
  if (q) { q.end = GS.t + B.dur; q.by = src; } else { u.blue = { next: GS.t + B.step, end: GS.t + B.dur, by: src }; if (u.isP && !GS.x.key.blue) { GS.x.key.blue = 1; logMsg(L('染了藍色水劑：每秒扣 ' + B.hp + ' 點生命，離開水柱 ' + B.dur + ' 秒後消退。', 'Blue spray: you lose ' + B.hp + ' health per second until ' + B.dur + ' s after you leave the jet.'), 'warn'); } } return true;
}
function xBlueTick(u) {
  const q = u.blue; if (!q) return; if (!u.alive) { u.blue = null; return; }
  while (u.blue === q && q.next <= Math.min(GS.t, q.end) + 1e-6) { q.next += XD.blue.step; xHurt(u, XD.blue.hp, q.by, { type: 'blue', wpn: 'blue' }); }
  if (u.blue === q && q.next > q.end + 1e-6) u.blue = null;
}
/* 一粒水落在 q：只有露天、同一層、中間沒有隔着東西的對方步兵才會染藍 */
function xSplash(q, calm) {
  if (calm || GS.over) return; const x = q.x, y = q.y, z = q.z; let hit = false; for (const e of GS.units) { if (!e.alive || e.veh || mate(e, q.side) || y < e.y - 0.7 || y > e.y + 2.3 || hyp(e.x - x, e.z - z) > 1.9 || !rayClear(x, y + 0.5, z, e.x, e.y + 1, e.z)) continue; if (xDye(e, q.own)) hit = true; }
  if (hit && q.own && q.own.isP) hitPulse(false);
}

/* ---------- 停火：清走所有攻擊、噴射、投射物、追逐和未結的傷害。可以在暫停頁中途開關；開過就在 GS.sb.calmed 記下，這一局不評分 ---------- */
function xStop() {
  const X = GS.x; X.rk.length = X.nd.length = 0; X.tr.length = 0; GS.projs.length = 0; GS.pops.length = 0; for (let i = GS.zones.length - 1; i >= 0; i--) rmZone(i); for (const v of GS.vehs) { v.jet = v.jon = false; if (v.jq) v.jq.length = 0; }
  for (const u of GS.units) { u.blue = null; u.stain = 0; u.swing = null; if (u.ai) { u.ai.tgt = null; u.ai.see = false; u.ai.vt = null; u.ai.nearD = 1e9; } } if (X.boss) xBossClear();
}
function xCease(on) { if (!GS.sb || GS.op) return; GS.sb.calm = on; GS.sb.calmed = true; if (on) xStop(); logMsg(on ? L('停火：雙方都不動手，可以自由探索。', 'Ceasefire: nobody attacks. Look around as you like.') : L('停火結束。', 'The ceasefire is over.'), on ? 'good' : 'warn'); }

/* ---------- AI ---------- */
/* 看不到人的時候，A 方會對付已經開打的 Boss */
function xScan(u, best) { const Q = GS.x && GS.x.boss; if (!Q || u.side !== 'prot' || xCalm()) return best; let bd = best ? hyp(best.x - u.x, best.z - u.z) * 1.15 : 1e9; for (const B of Q.list) { if (!xBossOpen(B)) continue; const d = hyp(B.x - u.x, B.z - u.z); if (d < bd && d < 70 && losClear(u.x, eyeY(u), u.z, B.x, B.y + 1.6, B.z)) { bd = d; best = B; } } return best; }
/* 這一刻用哪一支槍：炮手對着三十幾米內的人用手槍，火箭留給車和人堆；狙擊手給人衝到十五米內就用手槍；步槍打光了、對手又到了面前，拔手槍比換彈匣快 */
function xPick(u, t, td) {
  const R = ROLE[u.role], W = CFG.W[R.prim], a = u.w[R.prim], b = u.w[R.sec]; if (t.boss || !t.alive || b.mag + b.res <= 0) return R.prim;
  if (W.scope) return td < (u.cur === R.sec ? 19 : 15) && b.mag > 0 ? R.sec : R.prim; if (W.ray) return td < 16 && a.mag <= 0 && b.mag > 0 ? R.sec : R.prim; if (td > (u.cur === R.sec ? 38 : 33)) return R.prim; if (td < 12 || a.mag <= 0) return R.sec;
  let n = 0; for (const e of GS.units) if (e.alive && !e.veh && e.side === t.side && hyp(e.x - t.x, e.z - t.z) < W.aoe) n++; return n > 1 ? R.prim : R.sec;
}
/* 開火：步槍打短點射，手槍逐發打；狙擊手先瞄一陣才打第一發，望着玩家的時候鏡片會閃光；火箭留給車和人堆 */
function xAim(u, wn, t, td) {
  const W = CFG.W[wn], ws = u.w[wn], A = u.ai, C = AIC[wn]; if (W.scope && ws) { if (A.snT !== t) { A.snT = t; A.bT = Math.max(A.bT, GS.t + rnd(0.7, 1.5)); } if (t === PL && td > 20 && u.cur === wn && GS.t > (A.glT || 0)) { A.glT = GS.t + rnd(0.35, 0.7); fx(1, u.x + (t.x - u.x) / td * 0.7, eyeY(u) + 0.02, u.z + (t.z - u.z) / td * 0.7, 0, 0, 0, 0.17, 0.5 + td * 0.012, 0.2, 0xf4fbff, 1); } }
  if (!ws || u.swing || u.busy > 0 || u.heal > 0 || GS.t < A.bT) return false; if (u.cur !== wn) { u.cur = wn; A.bT = GS.t + 0.45; A.bN = 0; return false; }          // 換一支槍要一點時間
  if (ws.cd > 0 || ws.rel > 0) return false; if (ws.mag <= 0) { xReload(u); return false; }
  const dk = u.side === GS.side && !isTrain() ? DIFF.ally : t.isP ? DIFF.aimP : DIFF.aim, sy = eyeY(u) - 0.05, crowd = !t.boss && t.alive;
  if (W.ray) { if (td > W.range * 0.75) return false; if (A.bN <= 0) A.bN = W.scope ? 1 : td < 14 ? 6 + ((Math.random() * 5) | 0) : 3 + ((Math.random() * 3) | 0); const top = t.boss ? 1.7 : (Math.random() < (W.scope ? 0.16 : 0.09) / dk ? 0.88 : 0.6) * hitTop(t), bp = bodyAt(t, u.x, u.z), dx = bp[0] - u.x, dz = bp[1] - u.z, err = (C.err + td * (C.far || 0.00022)) * dk * (u.spd > 1.5 ? 1.5 : 1) * (t.spd > 3 ? 1.25 : 1) * (u.st ? 0.85 : 1), ya = Math.atan2(dz, dx) + gauss() * err, th = Math.atan2(t.y + top - sy, hyp(dx, dz) || 1) + gauss() * err * 0.7, cl = Math.cos(th); u.pitch = th; if (mateVeh(u.side, null, u.x, sy, u.z, Math.cos(ya) * cl, Math.sin(th), Math.sin(ya) * cl, td)) { A.bT = GS.t + 0.4; return false; }          // 前面給自己人的車擋着
    const ok = fireW(u, wn, [Math.cos(ya) * cl, Math.sin(th), Math.sin(ya) * cl]); if (ok) { ws.cd += W.auto ? rnd(0.01, 0.05) : rnd(0.05, 0.22); if (--A.bN <= 0) A.bT = GS.t + (W.scope ? W.rate + (W.bolt ? rnd(0.8, 2.4) : rnd(0.5, 1.3)) : td < 14 ? rnd(0.25, 0.6) : rnd(0.5, 1.15)); } return ok; }
  if (td < C.min || td > C.max) return false; if (crowd) { let n = 0; for (const e of GS.units) if (e.alive && !e.veh && e.side !== u.side && hyp(e.x - t.x, e.z - t.z) < W.aoe) n++; if (n < 2 && Math.random() > 0.35) { A.bT = GS.t + rnd(0.5, 1.2); return false; } }
  const tof = td / W.speed, tx = t.x + (t.vx || 0) * tof * 0.8, tz = t.z + (t.vz || 0) * tof * 0.8, ty = t.boss ? t.y + 1.4 : t.alive ? t.y + 0.25 : t.y + 1.1, d = hyp(tx - u.x, tz - u.z) || 1; let th = ballistic(d, ty - sy, W.speed, W.grav, false); if (th === null) return false; const err = C.err * dk, ya = Math.atan2(tz - u.z, tx - u.x) + gauss() * err; th += gauss() * err * 0.5; u.pitch = th;
  const cl = Math.cos(th), ex = Math.cos(ya) * cl, ey = Math.sin(th), ez = Math.sin(ya) * cl; if (rayHit(u.x, sy, u.z, ex, ey, ez, 6) < 5 || mateVeh(u.side, null, u.x, sy, u.z, ex, ey, ez, d)) return false;          /* 面前就是牆，或者中間有自己人的車：不打 */ const ok = fireW(u, wn, [ex, ey, ez]); if (ok) A.bT = GS.t + rnd(2.5, 5); return ok;
}
/* 比平常的行動優先的事：避開 Boss 的招式、沒有子彈就去補。回傳 true＝這一步已經做了 */
function xAi(u, dt, seeT, td) {
  const X = GS.x; if (GS.visit) { if (u.pal) xPalAi(u, dt); else unitPhys(u, 0, 0, dt); return true; } if (!X || GS.over) return false; if (X.boss && u.side === 'prot' && xBossDodge(u, dt, seeT)) return true; if (X.nd.length && xNadeFlee(u, dt)) return true; if (seeT) xNadeAi(u, seeT, td);
  const wn = ROLE[u.role].prim, W = CFG.W[wn], ws = u.w[wn];
  if (ws && X.sup.length && ws.mag + ws.res <= W.mag * XR.supply.low && !(seeT && td < 9 && ws.mag > 0)) { let b = null, bd = 90; for (const s of X.sup) { const d = hyp(s.x - u.x, s.z - u.z); if (d < bd && Math.abs(s.y - u.y) < 6) { bd = d; b = s; } } if (b) { if (bd < XR.supply.r * 0.7) { aiSteer(u, dt, seeT); return true; } if (!aiPathTo(u, b.x, b.z, b.y, 0, 1.3)) aiGoTo(u, b.x, b.z, 1.3); if (seeT && ws.mag > 0) aiAttack(u, seeT, td, dt); aiSteer(u, dt, null); return true; } }
  return false;
}
/* 拿槍的步兵看見敵人時怎樣走。
   進攻方：前鋒沿路躍進——跑一段、停下來打幾槍、再跑；進了據點就留在裡面換位置。炮手和其餘的人在後面找地方掩護（aiRanged）。
   防守方：平時守在崗位附近打；據點裡有對方的人，大部分人就回到據點裡面 */
function xMove(u, t, td, dt) {
  const A = u.ai, D = GS.D, cp = D.cp, att = u.side === D.attacker; if (!cp || t.boss || A.regroup) return false;
  const dc = hyp(cp.x - u.x, cp.z - u.z), inn = dc < cp.r * 0.92 && Math.abs(u.y - GS.cpY) < 3, side = () => aiGoTo(u, u.x - (t.z - u.z) / td * A.strafe * 1.6, u.z + (t.x - u.x) / td * A.strafe * 1.6, 0.6);
  const K = CFG.W[ROLE[u.role].mel]; if (td < 7 && Math.abs(t.y - u.y) < 1.2) { if (A.chT !== t) { A.chT = t; A.chg = Math.random() < (K.rush || 0.25); } if (A.chg) { if (td > K.range * 0.8) aiGoTo(u, t.x, t.z, 1.25); else side(); return true; } }          // 對手就在幾步之外：有時會衝上去用刀或者警棍，抵抗組織最常這樣做
  if (inn && (att || GS.att > 0)) { A.goT -= dt; if (!A.hold || A.goT <= 0 || hyp(A.hold.x - u.x, A.hold.z - u.z) < 0.8 || A.stuckN > 1) { if (A.goT <= 0 || !A.hold || A.stuckN > 1) { A.hold = cpPoint(0.8); A.goT = rnd(1.6, 3.6); A.strafe = -A.strafe; } else { side(); return true; } } aiGoTo(u, A.hold.x, A.hold.z, 0.8); return true; }
  A.hold = null; if (att ? !(A.van || GS.overtime || GS.att > 0) || !CFG.W[ROLE[u.role].prim].auto : !(GS.att > 0 && u.id % 4 && dc < 60) || CFG.W[ROLE[u.role].prim].scope) return false;
  A.goT -= dt; if (A.goT <= 0) { A.go = !A.go; A.goT = A.go ? rnd(1.8, 3.6) : rnd(0.5, 1.2); A.strafe = -A.strafe; }
  if ((A.go || td > 62) && aiGoFlow(u, GS.F.cp, 1.12)) return true; side(); return true;
}
