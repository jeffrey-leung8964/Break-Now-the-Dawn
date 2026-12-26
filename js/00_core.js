/* ==========================================================================
   0. 核心：平衡設定、工具函數、語言、存檔
   所有數值集中在 CFG —— 改平衡只改這一段。單位：米、秒。
   ========================================================================== */
var LANG = 'zh';
const L = (zh, en) => LANG === 'en' ? en : zh;

const CFG = {
  HP: 100, INVULN: 4,
  /* 防禦／耐久池 */
  GEAR: { helmet:100, bigShield:200, roadSign:80, woodShield:50, umbrella:50, vest:100, mask:300, policeMask:400 },      // 方盾特別厚：遠程火力很準
  /* 武器。dmg＝打中人的傷害；vdmg＝打中車輛的傷害；rate＝兩下之間最短的間隔；range＝有效距離。
     近戰（melee）只計距離，每一下要用體力。其餘都是有重力的實體投射物：speed 初速、grav 重力、mag 手上最多幾發、
     reload 打光後重新裝滿要多久、refill 每隔多久補回一發、arc 拋物線投擲。
     汽油彈和催淚彈落地後留下一個範圍（zone，半徑 zr）：burst＝落地一刻範圍內的人即時受到的傷害，dot＝之後每秒的傷害，
     dur＝持續多久，vdot＝範圍內的車輛每秒受到的傷害。火的傷害直接扣生命，盾牌、防彈衣和頭盔都擋不住。

     訂數值的原則：
     ・每一下有多重，看它有多難打中、之後要等多久。要衝到面前的（警棍、扳手）、要算拋物線的（磚頭）、要拉滿弓的（弓箭），每下四十幾點；
       橡膠彈直射、可以連發，同樣是四十幾點，但五發就要裝填。木棍又長又快，彈弓不用裝填、可以一直射，所以每下最輕。
     ・範圍武器不靠單發：汽油彈落地一刻燒傷圈內所有人，而且火直接扣生命；催淚彈要靠時間把防毒面具耗掉。兩者補充得最慢。
       落地那一下不能太重：人越多、越要擠在據點裡，它就越佔便宜（試過 40，行動模式和人多的場次都倒向抗爭者）。
     ・對着只有頭盔的人（頭盔 100 ＋ 生命 100），全中身體要打幾下才倒：警棍 5、木棍 8、扳手 5、錘子 6、磚頭 5、弓箭 5、橡膠彈 5、彈弓 10。
       抗爭者圍攻時傷害 ×1.5（GANG_MUL），木棍變成 5 下、弓箭 4 下、彈弓 7 下。
     ・用 AI 對 AI 的整場對戰驗算，雙方勝率各半；每人每場的擊倒數：持槍 14、弓箭手 13、步兵 11、彈弓手 10、持盾 7、火魔法師 4（火的本份是封路）、工兵 1。 */
  W: {
    baton:     { dmg:44, vdmg:22, rate:0.6,  range:2.1, melee:true },
    stick:     { dmg:28, vdmg:18, rate:0.5,  range:3.0, melee:true },                // 木棍比警棍長一半，輕一點、快一點
    wrench:    { dmg:48, vdmg:70, rate:0.75, range:2.1, melee:true },                // 最重的一下，也是拆車最快的工具
    hammer:    { dmg:34, vdmg:50, rate:0.65, range:2.0, melee:true },                // 工兵的建造工具，也可以敲人
    rubber:    { dmg:43, vdmg:14, rate:0.5,  range:75, speed:95, grav:3,  mag:5, reload:3.4, spread:0.006, hip:0.03 },
    bow:       { dmg:44, vdmg:20, rate:0.5,  range:75, speed:62, grav:6,  spread:0.004, hip:0.004, drawT:1.15 },   // rate＝搭箭；之後按住拉弓 drawT 秒，拉滿才有全速全傷
    slingshot: { dmg:20, vdmg:8,  rate:0.6,  range:55, speed:55, grav:6,  spread:0.008, hip:0.028 },
    brick:     { dmg:44, vdmg:35, rate:1.0,  range:26, speed:19, grav:14, mag:3, refill:5, arc:true },
    molotov:   { dmg:10, vdmg:80, burst:25, dot:22, vdot:50, dur:5, rate:1.6, range:28, speed:20, grav:14, mag:3, refill:10, arc:true, zone:'fire', zr:3.6 },
    teargas:   { dmg:20, vdmg:0,  burst:0,  dot:16, vdot:0,  dur:9, rate:6,   range:58, speed:27, grav:12, mag:1, refill:6, arc:true, zone:'gas',  zr:5.6 },
    firework:  { dmg:50, vdmg:95, aoe:4.4, rate:1.0, range:70, speed:46, grav:5, mag:1, refill:9, spread:0.006, hip:0.03 },      // 煙花：直射、飛得快，落點一爆（aoe 米內都受傷，越遠越輕），不留火；一次一發，補得慢
    cracker:   { dmg:42, vdmg:110, aoe:4.8, rate:3.2, range:85, speed:31, grav:11, arc:true }
  },
  /* 蹲下：每項兩個數＝站着、蹲着。eye 眼睛離地、top 判定體積的頂、speed 速度、spread 開火散佈的倍數；rate＝站↔蹲每秒走完多少 */
  STANCE: { eye:[1.6, 1.1], top:[1.9, 1.4], speed:[1, 0.55], spread:[1, 0.75], rate: 4.5 },
  STAM: { max:100, regen:15, cost:{ baton:20, stick:16, wrench:25, hammer:20 } },   // 近戰體力：滿體力可以連揮警棍 5 下、木棍 6 下、扳手 4 下、錘子 5 下
  /* 急救包：每次部署帶 n 個；包紮 t 秒後回復 heal 點生命；包紮時走得慢（slow），不能攻擊、瞄準、舉盾。
     AI 在生命不多於 aiHp、看不到敵人、最近的敵人在 aiFar 米以外時才用。 */
  MED: { n: 1, heal: 60, t: 2.8, slow: 0.5, aiHp: 55, aiFar: 16 },
  HEAD_MUL: 1.5,           // 打中頭部繞過盾牌與防彈衣，傷害 ×1.5（先扣頭盔）
  GANG_MUL: 1.5,           // 圍毆懲罰：警察 10 秒內被兩名不同抗爭者打中，第二下起 +50%
  VEH: {
    taxi:   { hp:450, mul:2, accel:9,   top:15,   len:4.7, wid:1.8, hgt:1.5 },
    minibus:{ hp:520, mul:2.4, accel:10, top:23,  len:6.6, wid:2.0, hgt:2.7 },        // 紅色小巴：全場最快。轉彎的角速度每部車都一樣，所以車速越高、彎拐得越闊
    van:    { hp:450, mul:2, accel:8,   top:13.5, len:5.9, wid:2.0, hgt:2.6 },
    armour: { hp:900, mul:3, accel:6.5, top:11.5, len:5.8, wid:2.4, hgt:2.9, crush:true },
    cannon: { hp:800, mul:2.6, accel:5, top:9.5, len:9.6, wid:2.6, hgt:3.4 }                      // 水炮車：又長又慢，武器是車頂的水炮（見 JET）
  },
  /* 水炮：司機用滑鼠指方向，炮塔每秒最多轉 turn 弧度（故意轉得慢）；水柱初速 speed，最遠 range 米。
     落點 r 米內的對方：每秒 dps 點傷害（照樣先扣盾、防彈衣和頭盔——雨傘擋得住，只是擋不久），被水柱推開（每秒 push 米）、走不快（速度 × slow）、每秒扣 stam 點體力。
     水箱夠連續噴 tank 秒，停噴後每秒補回 fill 秒的水量。水可以滅火：落點的火（汽油彈、燃燒的雜物）每秒少燒 douse 秒 */
  JET: { turn: 0.7, speed: 30, range: 36, r: 2.4, dps: 9, push: 5, slow: 0.45, stam: 30, tank: 12, fill: 0.5, douse: 7 },
  RAM_K: 13,               // 撞擊傷害 = 車速(m/s) × mul × RAM_K
  BEEP: 80,                // 紅色小巴的時速顯示器：超過這個時速（公里）就嗶嗶響
  VEH_RESP: 150,              // 車輛被擊毀後，基地補一部新的；每隊要隔這麼多秒才補得到一部，同時壞了幾部就逐部等。沒有總數上限：補得慢，場上才不會只剩下車撞車；局打得再久，也總有下一部
  /* 建造物。hl > 0 表示是一排（膠囊形碰撞：中線半長 hl、半寬 r，兩端是半圓——由中心到盡頭是 hl + r，照模型的長度定）；blockU 擋人、blockV 擋車、blockP 擋投射物 */
  BARR: {
    brick:    { hp:220, r:0.65, hl:1.75, build:2.0, cap:3, side:'prot', blockV:1, h:0.3 },                      // 磚陣：只擋車
    fire:     { hp:60,  r:2.0,  hl:0,   build:2.0, cap:2, side:'prot', dot:10, life:30, h:1.2 },               // 燃燒的雜物
    bin:      { hp:200, r:1.2,  hl:0,   build:2.0, cap:1, side:'prot', blockU:1, blockV:1, blockP:1, h:1.4 }, // 垃圾桶
    catapult: { hp:300, r:1.8,  hl:0,   build:5.0, cap:1, side:'prot', team:1, blockU:1, blockV:1, blockP:1, h:1.0 },                 // 投石機：全隊一台；再建一台，舊的自動拆除。擋得住子彈的只有一米高的底座：上面是木架，操作的人並不安全
    mills:    { hp:150, r:0.3,  hl:2.6, build:1.6, cap:4, side:'pol',  blockU:1, h:1.1 },                      // 鐵馬：擋人，擋不住車
    water:    { hp:320, r:0.45, hl:2.1, build:3.0, cap:2, side:'pol',  blockU:1, blockV:1, blockP:1, h:1.9 },  // 大型水馬
    rally:    { hp:1,   r:1.7,  hl:0,   build:5.0, cap:2, team:2, blockV:1, blockP:1, h:2.2 },                           // 人工出生點：每隊最多兩個；敵方任何一次攻擊都會把它打掉
    wreck:    { hp:Infinity, r:1.0, hl:2.0, blockU:1, blockV:1, blockP:1, h:2.3 }                              // 車的殘骸：大小照那部車（見 hurtVeh）
  },
  SIDE_CAP: 18, BUILD_CD: 6, BARR_GAP: 3.2,
  CLEAR_T: 2.5, HAMMER_T: 1.2,   // 徒手清障秒數／用錘子拆除秒數
  RALLY_NEAR: 10,                // 敵人在這個距離內，出生點暫時不能用
  /* 霰彈槍逐發裝填：側傾槍身（in）→ 每發一個取彈、推彈的動作（shell）→ 拉一次唧筒上膛（out）。5 發合計 3.4 秒，與 W.rubber.reload 一致 */
  RELOAD: { in: 0.4, shell: 0.5, out: 0.5 },
  RALLY_MAX: 150, RALLY_BEYOND: 30,          // 出生點不能離戰場太遠（離佔領點邊緣／自由混戰的中線最多這麼遠），也不能設在比戰場離自己基地更遠的地方（容許超出這麼多）
  RALLY_BASE: 60,                // 出生點要離對方基地至少這麼遠（不能堵門口）
  RALLY_CP: { att: 45, def: 45 }, // 出生點要離佔領點的邊緣至少這麼遠（Enlisted 大約是 40–50 米）
  RALLY_AI_WAIT: 110,            // 一隊連續這麼多秒沒有出生點，AI 工兵才會去建一個（玩家那一隊也一樣）
  RALLY_AI: { lo: 55, hi: 110 }, // AI 建出生點的位置：離佔領點邊緣這個範圍內（來路的四成處，夾在這兩個數之間）——不會太貼近戰場，也不會離戰場或基地太遠
  AI_BARR: { def: 2, att: 1, wait: 45, redo: 50, max: 5 },   // AI 的路障：守方最多 2 個、攻方／自由混戰 1 個；玩家是工兵時先等 wait 秒；被毀後隔 redo 秒才補；每場每隊最多蓋 max 次
  /* AI 開車（玩家不在的那一方才會）：開局 wait 秒後才有人上車；同一時間最多 max 部；一部車停下來之後，隔 again 秒才會再有人去開。
     司機在車的 reach 米內挑，而且坐車（走去取車＋車程）最多只可以比徒步慢 late 秒——車是掩護，慢一點也值得，但不會為了開車繞一大圈；路上沒有敵人時開到極速 × fast，near 米內有敵人就減到極速 × cruise，但最快只開到每秒 vmax 米（再快，彎位就來不及轉）；耐久跌到 bail 以下就棄車；一趟最多開 run 秒。
     離終點 arrive 格（每格 2 米）以內算到達。守方開進佔領點（車開不進去的話，和攻方一樣）；攻方停在自己人來的路上、佔領點外面 short 米（下車再攻進去）；巷戰沒有佔領點，停在戰場中央靠自己一邊 short 米。
     到了終點先靠邊，再留在車上等隊友，最多等 hold 秒。ramR、ramCos：車頭正前方這個距離、這個夾角（餘弦）之內有敵人，才會對準他撞過去。
     see：對方玩家開車衝過來，AI 行人要到車頭前這個距離才看得出來，再過一個反應時間才閃（見 aiDodge）。 */
  AI_DRV: { wait: 18, max: 2, again: 40, reach: 100, late: 30, fast: 0.85, cruise: 0.5, vmax: 14, near: 45, bail: 0.3, run: 120, arrive: 5, short: 30, hold: 25, ramR: 14, ramCos: 0.94, see: 9 },
  CONE_REFILL: 10, CONE_RANGE: 15,
  /* 人數（沙盒模式可以把每一方調成 0.5 至 2 倍） */
  POLICE_N: { shield:7, gunner:7, sapper:2 }, PROT_N: 3,
  /* 沙盒的據點：沿行動模式的路線，一個接一個開放（見 js/20_game.js 的 tourRoute）。t＝各圖每個據點開放多少秒（據點多的圖短一點，整場十多分鐘）；
     hold＝各圖的每個據點要累計佔領多少秒才算拿下（按 AI 對 AI 的結果調到整場大約五五波；比 t 長的，就是要打到加時才拿得下）。
     換據點時畫面不切，場上的人自己走過去（新據點幾時開放見 OPEN）；
     park＝車位離己方出生位置超過 far 米的車，在出生位置 r 米內另找車位（見 vehFollow）：由出生位置開得到（路線最多繞出 r 米外 round 米，例如繞過橋護欄的盡頭），離任何出生位置至少 gap 米，佔領點那一邊的位置當作遠了 front 米，車頭前面要有 out 米空位 */
  TOUR: { t: { polyu: 65, tamar: 80, tst: 70, cuhk: 70, cwb: 100 }, park: { far: 200, r: 45, round: 15, gap: 8, front: 25, out: 8 },
    hold: { polyu: [79, 80, 80, 80, 46, 74, 74, 72, 54, 76, 80, 70, 50], tamar: [34, 43, 37, 56, 42, 14, 37, 24, 34], tst: [63, 59, 59, 45, 67, 52, 67, 55, 67, 67], cuhk: [80, 52, 79, 80, 73, 80, 80, 74, 76, 54], cwb: [24, 13, 36, 21, 12, 9] } },
  /* 新據點幾時開放（沙盒換據點、行動模式推進到下一區）：沒有人被搬走，雙方自己走過去；玩家走到離據點邊緣 r 米內、
     而且雙方各有 share 那麼多的人（起碼 need 個）到了同一個範圍（兩個據點的防區，攻方每個據點附近起碼 each 個），才開始倒數 cd 秒。
     玩家不來也不會一直等：最多等「換據點那一刻的路程 ÷ v ＋ pad」秒（上限 max）。
     hop＝沿路離新據點超過這麼多米的 AI 不走路，直接在新據點那邊的出生位置重新部署（玩家附近的、正在交手的除外） */
  OPEN: { r: 60, need: 4, share: 0.5, each: 2, cd: 10, v: 3.2, pad: 20, max: 240, hop: 480 },
  CONTEST: 1,                       // 爭奪中的佔領速度 = 進攻方在點內的人數比例 × 這個係數
  OVERTIME: 45,                     // 時間到而點內仍有進攻方：最多加時這麼多秒
  /* 難度。分兩層：
     ・對着玩家本人：aimP＝敵人瞄準玩家時的誤差倍數、reactP＝敵人發現玩家後的反應時間、dmg＝玩家受到的傷害倍數——這是「你自己打起來」的難度。
     ・兩隊之間：aim／react＝敵人對付你隊友時的誤差與反應、ally＝隊友的誤差倍數、eResp／aResp＝敵方／己方重生秒數——這決定整場戰局偏向哪邊。
     十分鐘一局，兩隊之間只要差一點點，到完場就會滾成一面倒，所以這一層的差距放得很小。
     實測（AI 對 AI，玩家那個單位也交給 AI，即「玩家只有一個普通機器人的水平」，每級 96 場，玩家在兩方各一半）：簡單 79 勝（82%）、一般約一半、困難 26 勝（27%）。 */
  DIFF: {
    easy:   { aim:1.2,  react:0.48, aimP:1.45, reactP:0.6,  dmg:0.6,  eResp:10.3, aResp:9.9,   ally:1.0,  zh:'簡單', en:'Easy',   dz:'對手瞄得不準、反應較慢；你受到的傷害也較少', de:'Opponents aim worse and react slower, and their hits hurt less' },
    normal: { aim:1.0,  react:0.42, aimP:1.0,  reactP:0.42, dmg:1.0,  eResp:10,   aResp:10,    ally:1.0,  zh:'一般', en:'Normal', dz:'雙方實力相當', de:'An even fight' },
    hard:   { aim:0.88, react:0.36, aimP:0.75, reactP:0.3,  dmg:1.25, eResp:9.75, aResp:10.25, ally:1.02, zh:'困難', en:'Hard',   dz:'對手瞄得更準、反應更快；你受到的傷害更高', de:'Opponents aim better and react faster, and their hits hurt more' }
  }
};

/* ---- 兵種 ---- */
const ROLE = {
  archer:   { side:'prot', zh:'弓箭手',   en:'Archer',    col:0x8ee06a, gear:['helmet'],                               prim:'bow',       sec:null,      speed:5.6 },
  mage:     { side:'prot', zh:'火魔法師', en:'Fire Mage', col:0xff6a2b, gear:['helmet','umbrella','mask'],             prim:'molotov',   sec:'firework', speed:5.2 },
  infantry: { side:'prot', zh:'步兵',     en:'Infantry',  col:0xffb340, gear:['helmet','vest','woodShield','mask'],    prim:'stick',     sec:'brick',   speed:5.4 },
  slinger:  { side:'prot', zh:'彈弓手',   en:'Slinger',   col:0xd9a3ff, gear:['helmet','vest'],                        prim:'slingshot', sec:null,      speed:5.7 },
  engineer: { side:'prot', zh:'工兵',     en:'Engineer',  col:0x63d6c8, gear:['helmet','mask','roadSign'],             prim:'wrench',    sec:'hammer',  speed:5.5, build:true },
  shield:   { side:'pol',  zh:'持盾防暴警察', en:'Shield Officer', col:0x4aa3ff, gear:['helmet','bigShield','policeMask'], prim:'baton',  sec:null,      speed:4.8 },
  gunner:   { side:'pol',  zh:'持槍防暴警察', en:'Riot Gunner',    col:0xa9d2ff, gear:['helmet','policeMask'],             prim:'rubber', sec:'teargas', speed:5.1 },
  sapper:   { side:'pol',  zh:'警察工兵',     en:'Police Engineer', col:0x7fe0d0, gear:['helmet','policeMask'],             prim:'baton',  sec:'hammer',  speed:5.0, build:true }
};
const ROLES_OF = side => Object.keys(ROLE).filter(k => ROLE[k].side === side);
const WNAME = {
  baton:['警棍','Baton'], stick:['木棍','Stick'], wrench:['扳手','Wrench'], hammer:['錘子','Hammer'], rubber:['橡膠彈','Rubber rounds'], bow:['弓箭','Bow'],
  slingshot:['彈弓','Slingshot'], brick:['磚頭','Bricks'], molotov:['汽油彈','Molotov'], teargas:['催淚彈','Tear gas'], firework:['煙花','Firework'], cracker:['爆竹','Firecracker'], jet:['水炮','Water jet']
};
/* 圖鑑裡每件武器的說明：每行一句 */
const WDESC = {
  baton:[['短，但每一下都重。'], ['Short, but every blow is heavy.']],
  stick:[['比警棍長，也比警棍快。', '近身戰，先打中的一方佔優。'], ['Longer than a baton, and quicker.', 'At close range, the first hit wins.']],
  wrench:[['工兵防身用。', '揮得慢，卻是最重的一下。', '拆車也數它最快。'], ['The engineer\'s sidearm.', 'Slow to swing, but the heaviest blow there is.', 'Nothing wrecks a vehicle faster.']],
  hammer:[['工兵的工具。', '按住右鍵選擇建造物，對着地面按住左鍵建造。', '對着建造物按住 J 拆除。'], ['The engineer\'s tool.', 'Hold right click to choose what to build, then hold left click on the ground.', 'Hold J on a structure to dismantle it.']],
  rubber:[['按 R 逐發裝填。', '裝到一半也可以開火。'], ['R loads one round at a time.', 'You can fire part-way through loading.']],
  bow:[['按住左鍵拉弓，拉滿才放箭。', '未拉滿就放手，箭又慢又無力。', '放箭之後要先搭好下一支箭，才拉得動弓。'], ['Hold left click to draw and loose at full draw.', 'A half-drawn arrow is slow and weak.', 'After a shot you nock the next arrow before you can draw again.']],
  slingshot:[['單發傷害低，但可以一直射。', '彈藥無限，不用裝填。'], ['Light hits, but you never have to stop.', 'The ammunition never runs out and there is nothing to reload.']],
  brick:[['從行人路撬出來的磚。', '拋物線投擲，看地上的落點圈。'], ['Bricks prised from the pavement.', 'They lob — watch the ring on the ground.']],
  molotov:[['落地一刻，圈內的人即時燒傷；之後火繼續燒，封住去路。', '火直接扣生命：盾牌、防彈衣和頭盔都擋不住。', '車輛最怕它。'], ['Everyone inside the ring is burned the moment it lands; then the fire stays and closes the way.', 'Fire takes health directly: no shield, vest or helmet stops it.', 'Vehicles fear it most.']],
  teargas:[['沒有防毒面具的人撐不了多久。', '拋物線發射，看地上的落點圈。'], ['Without a gas mask, nobody stays in it for long.', 'It lobs — watch the ring on the ground.']],
  firework:[['手持的煙花筒：直射，飛得又快又遠。', '落點一爆，四米內的人都會受傷——比汽油彈重手，但不留火。', '一次只有一發，下一發要等一陣。'], ['A hand-held firework tube: it flies straight, fast and far.', 'It bursts where it lands and hurts everyone within four metres — harder than a petrol bomb, but it leaves no fire.', 'One shot at a time, and the next one takes a while.']],
  cracker:[['投石機專用。', '一整紮爆竹：落地後連環爆開，紅紙四濺。'], ['For the catapult only.', 'A whole bundle of firecrackers: it goes off in a rattling string where it lands.']]
};
const GNAME = {
  bigShield:['方盾','Shield'], roadSign:['路牌','Road sign'], woodShield:['木盾','Wood shield'], umbrella:['雨傘','Umbrella'],
  vest:['防彈衣','Vest'], helmet:['頭盔','Helmet'], mask:['防毒面具','Gas mask'], policeMask:['防毒面具','Gas mask'], medkit:['急救包','Medkit']
};
const BNAME = { brick:['磚陣','Brick line'], fire:['燃燒的雜物','Burning debris'], bin:['垃圾桶','Litter bins'], catapult:['投石機','Catapult'], mills:['鐵馬','Mills barriers'], water:['水馬','Water barriers'], rally:['出生點','Rally point'], wreck:['車輛殘骸','Wreckage'] };
/* 輪盤中央只放得下幾個字；圖鑑用下面較長的一句 */
const BSHORT = { brick:['擋車，不擋人','Stops vehicles only'], fire:['踏進去會受傷','Hurts to stand in'], bin:['擋人、車和子彈','Stops everything'], catapult:['走近按 F 操作','Press F to crew it'], mills:['擋人，不擋車','Stops people only'], water:['擋人、車和子彈','Stops everything'], rally:['全隊在此重新部署','Team redeploys here'] };
/* 圖鑑的說明：每行一句 */
const BDESC = {
  brick:[['三塊磚砌成的小拱門。', '人可以跨過，車過不了。'], ['Three bricks in a small arch.', 'People step over it; vehicles cannot pass.']],
  fire:[['燃燒 30 秒。', '踏進去每秒受 10 點傷害。'], ['Burns for 30 seconds.', '10 damage a second to anyone inside.']],
  bin:[['一排垃圾桶。', '擋得住人、車和子彈，可作掩體。'], ['A row of bins.', 'Stops people, vehicles and shots — good cover.']],
  catapult:[['巨型彈弓，射程 85 米，發射爆竹。', '建成後放下錘子，走到投石機旁按 F 操作。', '絞盤拉滿後按左鍵發射：瞄得越高，射得越遠。', '全隊只有一台：再建一台，舊的那台會自動拆除。'], ['A giant slingshot that throws firecrackers up to 85 m.', 'Once it is built, put the hammer away, walk up and press F to crew it.', 'When the winch has drawn it fully, left click fires: aim higher to shoot further.', 'One per side: build another and the old one is dismantled for you.']],
  mills:[['警方的活動鐵欄。', '擋得住人，擋不住車。'], ['The police crowd-control barrier.', 'Stops people, not vehicles.']],
  water:[['注滿水的膠製路障。', '人、車、子彈都過不去。'], ['A plastic barrier filled with water.', 'Nothing gets through: people, vehicles or shots.']],
  rally:[['全隊可以在這裡重新部署。', '每隊最多兩個；建第三個時，最舊的會被取代。', '任何攻擊都能一擊摧毀它。', '敵人在 10 米內時，暫時不能使用。'], ['Your team redeploys here.', 'Two per side; a third replaces the oldest.', 'Any single hit destroys it.', 'It cannot be used while an enemy is within 10 m.']]
};
const VNAME = { taxi:['的士','taxi'], minibus:['紅色小巴','red minibus'], van:['警車','police van'], armour:['裝甲車','armoured vehicle'], cannon:['水炮車','water cannon'] };
/* 出生點的外形，雙方不同（圖鑑各有一項） */
const RALLY_LOOK = {
  prot:[['抗爭者的出生點是一個物資站。', '摺疊帳篷下放着頭盔、樽裝水和急救箱，旁邊豎着一面黑旗。'], ['The protesters\' rally point is a supply station.', 'A folding canopy over helmets, bottled water and a first-aid box, with a black flag beside it.']],
  pol: [['警方的出生點是一個集結點。', '封鎖帶圍着器材箱和指揮板，旗杆頂上亮着藍燈。'], ['The police rally point is a staging post.', 'Tape cordons off kit boxes and a briefing board, under a blue lamp on a pole.']] };
const BUILDABLE = { prot: ['brick', 'fire', 'bin', 'catapult', 'rally'], pol: ['mills', 'water', 'rally'] };

/* Bot 的用戶名：像網上對戰會遇到的那種名字，取材自香港時事和網絡用語。每場從所屬陣營的名單隨機派發，不夠用才加編號。
   （括號內是名字的出處，只作註解，不會顯示。） */
const BOT_NAMES = {
  prot: [
    'be_water_19',              // Be water
    'Tiananmen1989',
    'Tony',
    'Gyudon',                   // 牛丼
    '5Demands_Not1Less',        // 五大訴求 缺一不可
    'See_U_Under_The_Pot',      // 煲底見
    'No_Big_Stage',             // 無大台
    'Climb_Ur_Own_Mountain',    // 兄弟爬山 各自努力
    'Nuke_Me_Still_No_Split',   // 核彈都唔割
    'Wo_Lei_Fei_Uncle',         // 和理非
    'Fire_Mage_Lv99',           // 火魔法師
    'Stargazing_Laser_Club',    // 觀星
    'Next_Station_Closed',      // 下一站：封站
    'Gau_Wu_Shopper',           // 鳩嗚
    'Lunch_With_You',           // 和你 Lunch
    'Fly_With_You_HKG',         // 和你飛
    'Lennon_Wall_Postit',       // 連儂牆
    'Parents_Car_Driver',       // 家長車
    'Mum_Im_At_Tutorial',       // 同阿媽講去補習
    'LIHKG_CDROM',              // 連登 CD-ROM：只看帖、不留言
    'Umbrella_Since_2014',
    'Yellow_Shop_VIP',          // 黃店
    'TearGas_Sommelier',        // 品嚐催淚彈
    'No_Mask_Hero',             // 禁蒙面法
    'Slippers_Uncle_WTS',       // 黃大仙拖鞋街坊
    'Milk_Tea_Alliance',        // 奶茶聯盟
    'Sing_Hallelujah_247',
    'Lion_Rock_Climber',        // 獅子山
    'Add_Oil_Machine',          // 加油
    'Blue_Dye_Survivor'         // 藍色水
  ],
  pol: [
    'Yijin_Jai',                // 毅進仔
    '11_bro',                   // 十一哥
    'Winnie_the_Pooh',
    'Chairman_Mao_no_1_fan',    // 革命無罪 造反有理
    'Dr_Ho_not_Dr_anymore',
    'YuenLong_Dictator',        // 元朗國獨裁者
    'Asias_Finest_2019',        // 亞洲最佳
    'OT_Allowance_King',        // OT 津貼
    'Expired_Tear_Gas',         // 過期催淚彈
    'TearGas_Buffet_Host',      // 催淚彈放題
    'Water_Cannon_DJ',          // 水炮車
    'Warrant_Card_Forgot',      // 委任證
    'No_Number_On_Helmet',      // 頭盔無編號
    'CCTV_Was_Broken',          // 閉路電視啱啱壞咗
    'Seafood_Feast_Tonight',    // 海鮮餐
    'Lunchbox_Complainer',      // 飯盒
    'Stop_Violence_Curb_Chaos', // 止暴制亂
    'Certified_Patriot',        // 愛國者
    'Flag_Guardian_1400000001', // 十四億護旗手
    '50_Cent_Commenter',        // 五毛
    'Silent_Majority_LOL',      // 沉默大多數
    'Victoria_Park_Uncle',      // 維園阿伯
    'Liaison_Office_Intern',    // 中聯辦
    'Greater_Bay_Realtor',      // 大灣區
    'Evening_News_Believer',    // 新聞聯播
    'Two_Systems_One_Boss',     // 一國兩制
    'Harmonised_You',           // 被和諧
    'Raptor_Trainee',           // 速龍
    'Pepper_Spray_Barista',     // 胡椒噴霧
    'Law_Abiding_Citizen'       // 守法良民
  ]
};
function assignNames(units) {            // 每場洗牌後按次序派名；人數多過名單就加編號
  for (const side of ['prot', 'pol']) { const pool = BOT_NAMES[side].slice(); for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    let k = 0; for (const u of units) { if (u.side !== side || u.dummy || u.name) continue; const r = (k / pool.length) | 0; u.name = pool[k % pool.length] + (r ? '_' + (r + 1) : ''); k++; } }
}

const nm = (tbl, k) => tbl[k] ? tbl[k][LANG === 'en' ? 1 : 0] : k;

/* 兵種資料卡 */
const INFO = {
  archer:  { fl:['距離就是最好的防具。','Distance is the best armour.'],
             tip:[['按住左鍵拉弓，拉滿才放箭；未拉滿，箭又慢又無力。', '右鍵瞄準。箭會下墜：目標越遠，瞄得越高。', '守在天橋和平台上：地面的火和催淚煙傷不到你。', '你沒有盾，也沒有防毒面具。敵人靠近就後退。'],
                  ['Hold left click to draw and loose at full draw; a half-drawn arrow is slow and weak.', 'Right click aims. Arrows drop: aim higher at range.', 'Hold the bridges and the podium: fire and gas on the ground cannot reach you.', 'You have no shield and no gas mask. When they close in, fall back.']] },
  mage:    { fl:['盾擋得住棍和箭，擋不住火。','A shield stops sticks and arrows. It does not stop fire.'],
             tip:[['按住左鍵（或 G）蓄力；地上的圓圈是落點，放手擲出。', '落地一刻，圈內的人即時燒傷；火留在地上，對方只能停下或繞路。', '把汽油彈擲進催淚煙，火和煙會一同消散。', '按 2 換煙花：直射、飛得快，適合打遠處；一發之後要等 ' + CFG.W.firework.refill + ' 秒。', '拿着汽油彈時，右鍵開傘，可以擋橡膠彈。'],
                  ['Hold left click (or G) to wind up; the ring on the ground is where it lands. Release to throw.', 'Whoever is inside the ring is burned as it lands; the fire stays, so they must stop or go round.', 'Throw a petrol bomb into tear gas and both vanish.', '2 switches to the firework: a fast, straight shot for distant targets, then a ' + CFG.W.firework.refill + ' s wait.', 'With the petrol bomb in hand, right click opens the umbrella, which stops rubber rounds.']] },
  infantry:{ fl:['站在最前面的人。','The one who stands in front.'],
             tip:[['按 1 用木棍，比警棍長；按 2 用磚頭。', '按住 G 可以隨時擲磚，擲完自動換回木棍。', '右鍵舉盾。', '連續揮 ' + Math.floor(CFG.STAM.max / CFG.STAM.cost.stick) + ' 下就會耗盡體力：打幾下，退後回氣。'],
                  ['1 is the stick, which outreaches a baton; 2 is bricks.', 'Hold G to throw a brick at any time; the stick comes back by itself.', 'Right click raises the shield.', Math.floor(CFG.STAM.max / CFG.STAM.cost.stick) + ' swings in a row will empty your stamina: hit, then step back.']] },
  slinger: { fl:['一個人是騷擾，一排人就是火力。','One is a nuisance. A row is firepower.'],
             tip:[['按住左鍵連續發射：每 ' + CFG.W.slingshot.rate + ' 秒一發，彈藥無限。', '右鍵瞄準，射得更準。', '瞄準頭部，從遠處逐步打破對方的盾。', '和隊友站在一起，不要單獨行動。'],
                  ['Hold left click to keep firing: one ball every ' + CFG.W.slingshot.rate + ' s, and they never run out.', 'Right click aims for a tighter shot.', 'Aim for heads and wear their shields down from range.', 'Stay with your teammates. Do not go off alone.']] },
  engineer:{ fl:['前線在哪裡，由他決定。','He decides where the front line is.'],
             tip:[['按 2 拿錘子；按住右鍵選擇建造物，對着地面按住左鍵建造。', '先建出生點：全隊可以在前線重新部署。它一擊即毀，要建在隱蔽的位置。', '對着建造物按住 J 可以拆除。', '看到催淚彈，按 H 用雪糕筒蓋住它。'],
                  ['Press 2 for the hammer; hold right click to choose what to build, then hold left click on the ground.', 'Build a rally point first: the team redeploys there, near the front. One hit destroys it, so hide it.', 'Hold J on a structure to dismantle it.', 'See a tear-gas canister? Press H to cover it with a traffic cone.']] },
  sapper:  { fl:['他清出一條路，其他人才能前進。','He clears the road. Then everyone else advances.'],
             tip:[['按 2 拿錘子；按住右鍵選擇建造物，對着地面按住左鍵建造。', '鐵馬擋人；水馬連車和子彈也擋得住。', '出生點讓全隊在前線重新部署。它一擊即毀，要建在隱蔽的位置。', '對着路障按住 J 拆除；用錘子比徒手快一倍。'],
                  ['Press 2 for the hammer; hold right click to choose what to build, then hold left click on the ground.', 'Mills barriers stop people; water barriers stop vehicles and shots as well.', 'A rally point lets the team redeploy near the front. One hit destroys it, so hide it.', 'Hold J on a barricade to clear it — twice as fast with the hammer as by hand.']] },
  shield:  { fl:['推進時，所有人都跟在他後面。','When the line advances, everyone is behind him.'],
             tip:[['右鍵舉盾：擋得更多，但走得更慢。', '你的防毒面具很耐用，可以穿過己方的催淚煙推進。', '對方的木棍比警棍長，近身時不要久戰。', '對着路障按住 J 拆除。'],
                  ['Right click raises the shield: more cover, slower walk.', 'Your gas mask lasts a long time — advance through your own side\'s gas.', 'Their stick outreaches your baton; do not linger at close range.', 'Hold J on a barricade to clear it.']] },
  gunner:  { fl:['全隊火力最強，但沒有盾。','The most firepower on the team — and no shield.'],
             tip:[['按 1 用橡膠彈：一次裝 ' + CFG.W.rubber.mag + ' 發，右鍵瞄準。', '按 R 逐發裝填；裝到一半也可以開火。', '按 2 用催淚彈：拋物線發射，看地上的落點圈；每 ' + CFG.W.teargas.refill + ' 秒補充一發。', '你沒有盾：站在持盾的隊友後面開火。'],
                  ['1 is rubber rounds: ' + CFG.W.rubber.mag + ' in the magazine; right click aims.', 'R loads one round at a time, and you can fire part-way through.', '2 is tear gas: it lobs, so watch the ring on the ground. One new round every ' + CFG.W.teargas.refill + ' s.', 'You have no shield: fire from behind a teammate who has one.']] }
};

/* ---- 工具 ---- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
/* 代替 Math.hypot：V8 的 Math.hypot 是慢速內建函數，每次呼叫都要把兩個參數和結果「裝箱」（配三個小物件），
   一步模擬呼叫上千次就是幾十 KB 垃圾。這兩個小函數會被內聯成純浮點運算，不配記憶體。 */
function hyp(a, b) { return Math.sqrt(a * a + b * b); }
function hyp3(a, b, c) { return Math.sqrt(a * a + b * b + c * c); }
const TAU = Math.PI * 2;
const cnNum = n => n <= 10 ? '零一二三四五六七八九十'[n] : '十' + '一二三四五六七八九'[n - 11];          // 中文數目字（到十九）
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash2 = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;' })[c]);

/* ---- 存檔：只用 localStorage，全程不發任何網絡請求 ---- */
const SAVE_KEY = 'breaknowthedawn.v1';
const SB_SKY = ['map', 'day', 'dusk', 'night'], SB_SIZE = [0.5, 1, 1.5, 2], SB_PACE = [0.6, 1, 2, 0];          // 沙盒模式可選的天色、每一方的人數倍數、每個據點時限的倍數（0＝不限時）
const SAVE = { best:{},                         // 最佳成績：每張地圖、每個陣營各一項
               opt:{ sens:1, fov:78, vol:0.6, lang:'zh', diff:'normal', invertY:false, gfx:'auto', fps:false, opMap:'', op64:false,
                     sbGoal:'map', sbSky:'map', sbPace:1, sbProt:1, sbPol:1, sbAmmo:false, sbGod:false, sbBuild:false, sbCalm:false, sbVeh:false },      // sb 開頭的是沙盒模式的規則
               gq:{ lv:-1, badN:{} } };      // 自動畫質上次停在哪一級：下次開遊戲直接由那一級開始，不用再由頭試一次
/* 讀檔時逐項核對：類型不對、超出範圍或者不認得的值，一律用預設值。存檔只是玩家電腦上的一段文字，不能假設它完好。 */
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') || {}, o = s.opt || {}, d = SAVE.opt, g = s.gq || {};
    const nums = (from, to) => { if (from && typeof from === 'object' && !Array.isArray(from)) for (const k in from) if (typeof from[k] === 'number') to[k] = from[k]; };
    for (const k in d) if (typeof o[k] === typeof d[k]) d[k] = o[k];
    d.sens = clamp(d.sens, 0.2, 3); d.fov = clamp(d.fov, 60, 100); d.vol = clamp(d.vol, 0, 1);
    if (d.lang !== 'en') d.lang = 'zh'; if (!Object.keys(CFG.DIFF).includes(d.diff)) d.diff = 'normal'; if (!['auto', 'low', 'mid', 'high'].includes(d.gfx)) d.gfx = 'auto';
    if (d.sbGoal !== 'free') d.sbGoal = 'map'; if (!SB_SKY.includes(d.sbSky)) d.sbSky = 'map'; if (!SB_PACE.includes(d.sbPace)) d.sbPace = 1; if (!SB_SIZE.includes(d.sbProt)) d.sbProt = 1; if (!SB_SIZE.includes(d.sbPol)) d.sbPol = 1;
    nums(s.best, SAVE.best); if (Number.isInteger(g.lv)) SAVE.gq.lv = g.lv; nums(g.badN, SAVE.gq.badN); } catch (e) {}
  LANG = SAVE.opt.lang;
}
function storeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }
