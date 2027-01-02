/* ==========================================================================
   0. 核心：平衡設定、工具函數、語言、存檔
   所有數值集中在 CFG —— 改平衡只改這一段。單位：米、秒。
   ========================================================================== */
var LANG = 'zh';
const L = (zh, en) => LANG === 'en' ? en : zh;

const CFG = {
  HP: 100, INVULN: 4,
  /* 防禦／耐久池 */
  GEAR: { helmet:100, bigShield:440, roundShield:400, roadSign:230, woodShield:180, umbrella:90, vest:100, mask:300, policeMask:400, faceMask:0 },      // 警方的方盾和圓盾特別厚：遠程火力很準
  /* 武器。dmg＝打中人的傷害；vdmg＝打中車輛的傷害；rate＝兩下之間最短的間隔；range＝有效距離。
     近戰（melee）只計距離。近戰和手擲的武器，每一下都要用體力（見 STAM）。其餘都是有重力的實體投射物：speed 初速、grav 重力、mag 手上最多幾發、
     reload 打光後重新裝滿要多久、refill 每隔多久補回一發、arc 拋物線投擲。
     汽油彈和催淚彈落地後留下一個範圍（zone，半徑 zr）：burst＝落地一刻範圍內的人即時受到的傷害，dot＝之後每秒的傷害，
     dur＝持續多久，vdot＝範圍內的車輛每秒受到的傷害。火的傷害直接扣生命，盾牌、防彈衣和頭盔都擋不住。幾團催淚煙重疊、幾處火重疊（包括燃燒的雜物），傷害都不疊加。

     訂數值的原則：
     ・每一下有多重，看它有多難打中、之後要等多久。要衝到面前的（警棍、扳手）、要算拋物線的（磚頭）、要拉滿弓的（弓箭），每下四十幾點；
       橡膠彈直射、可以連發，每發四十點，但五發就要裝填。木棍又長又快，彈弓不用裝填、可以一直射，所以每下只有三十點上下。
       刀比棍重：開山刀一下抵得上差不多兩下警棍，但刀身短、收得慢；西瓜刀快一點，也輕一點。
     ・胡椒噴霧繞過頭盔、防彈衣和防毒面具，所以要貼到六米之內、連續噴兩秒多才噴得倒一個人，而且舉起盾牌或雨傘就完全擋得住。
     ・chop＝打在盾牌和雨傘上，盾的損耗乘多少。警方的盾最耐用，抗爭者手上重的、尖的東西（磚頭、扳手、木棍、箭、波子、煙花）就更傷盾；開山刀也是。
       抗爭者的盾薄，警察的橡膠彈、催淚彈和警棍就加得少一點。防彈衣和頭盔貼着身體，力度照樣傳過去，所以一律不加。
     ・範圍武器不靠單發：汽油彈落地一刻燒傷圈內所有人，而且火直接扣生命；催淚彈要靠時間把防毒面具耗掉，但彈頭又重又硬，直接打中人比橡膠彈還傷。兩者補充得最慢。
       落地那一下不能太重：人越多、越要擠在據點裡，它就越佔便宜。
     ・全中身體要打幾下才倒（生命 100；括號是穿了防彈衣的，再加 100）：警棍 3（5）、木棍 4（7）、扳手 3（5）、開山刀 2（3）、西瓜刀 2（4）、磚頭 3（5）、美工刀 3（5）、弓箭 3（5）、橡膠彈 3（5）、彈弓 4（7）。
       抗爭者圍攻時傷害 ×1.5（GANG_MUL），木棍和彈弓變成 3 下、弓箭 2 下。
     ・數值用 AI 對 AI 的整場對戰校準，目標是攻守雙方大致均勢。火魔法師和工兵的擊倒數比其他兵種少是正常的：一個負責封路，一個負責建造。 */
  W: {
    baton:     { dmg:44, vdmg:22, rate:0.6,  range:2.1, melee:true, chop:1.2 },
    stick:     { dmg:32, vdmg:18, rate:0.5,  range:3.0, melee:true, chop:1.7 },                // 木棍比警棍長一半，輕一點、快一點
    wrench:    { dmg:48, vdmg:70, rate:0.75, range:2.1, melee:true, chop:2 },                // 最重的一下，也是拆車最快的工具
    cutter:    { dmg:46, vdmg:8,  rate:0.8,  range:28, speed:23, grav:13, mag:3, refill:6, arc:true, hit:'chop', cut:{ dmg:30, vdmg:6, rate:0.42, range:1.9, snd:'blade' } },          // 美工刀：擲出去，或者拿在手上近身劃（cut：又輕又快，要還有刀在手）。飛得比磚頭快，對車輛傷害很低
    hammer:    { tool:true },                // 工兵的工具：只用來建造和拆除，不能打人
    /* 北角的白衣人用的。藤條長、快、輕，打中的人走慢 limp 秒；開山刀短、慢、重；西瓜刀是西瓜佬防身用的。snd／hit＝揮動、打中的聲音 */
    cane:      { dmg:28, vdmg:6,  rate:0.42, range:2.7, melee:true, limp:1.2, snd:'whip', hit:'lash' },
    machete:   { dmg:80, vdmg:26, rate:0.85, range:2.0, melee:true, chop:2, snd:'blade', hit:'chop' },
    melonknife:{ dmg:55, vdmg:14, rate:0.65, range:2.0, melee:true, snd:'blade', hit:'chop' },
    /* 西瓜：拋物線。直接砸中的扣 dmg；落地爆開，zr 米內的對方每人扣 burst，地上留下 rinds 塊瓜皮（dur 秒）：誰踩中誰滑倒，不分敵我，見 TRIP */
    melon:     { dmg:34, vdmg:40, burst:16, dot:0, vdot:0, dur:7, rate:1.1, range:26, speed:18, grav:14, mag:3, refill:6, arc:true, zone:'melon', zr:2.6, rinds:3 },
    rubber:    { dmg:40, vdmg:24, rate:0.5,  range:75, speed:95, grav:3,  mag:5, reload:3.4, spread:0.006, hip:0.03, chop:1.4 },
    bow:       { dmg:44, vdmg:20, rate:0.5,  range:75, speed:62, grav:6,  spread:0.004, hip:0.004, drawT:1.15, chop:1.5 },   // rate＝搭箭；之後按住拉弓 drawT 秒，拉滿才有全速全傷
    slingshot: { dmg:30, vdmg:10, rate:0.6,  range:55, speed:55, grav:6,  spread:0.008, hip:0.028, chop:1.5 },
    brick:     { dmg:44, vdmg:35, rate:1.0,  range:26, speed:19, grav:14, mag:6, refill:4, arc:true, chop:2 },
    molotov:   { dmg:10, vdmg:80, burst:25, dot:22, vdot:50, dur:10, rate:1.6, range:28, speed:20, grav:14, mag:3, refill:10, arc:true, zone:'fire', zr:3.6 },
    teargas:   { dmg:55, vdmg:36, burst:0,  dot:28, vdot:0,  dur:10,rate:3,   range:58, speed:27, grav:12, mag:1, refill:3, arc:true, zone:'gas',  zr:5.6, chop:1.5 },      // 單發、折開槍管裝填：rate 和 refill 一樣長，裝好一發才可以再發射
    pepper:    { dps:42, vdmg:0, rate:0.1, range:6, spray:true, cone:0.26, tank:6, fill:8, sting:1.5, slow:0.6, pulse:[0.7, 0.25] },      // 胡椒噴霧：按住連續噴（每 rate 秒結算一次），噴到 range 米外、半角 cone 弧度的扇形，直接扣生命（每秒 dps）。一罐連續噴 tank 秒，停下來 fill 秒補滿；中了的人之後 sting 秒走得慢（速度 × slow）、瞄不準。AI 不會一直按住：噴 0.7 秒、停 0.25 秒
    /* 胡椒球發射器：壓縮氣推動，按住連發。和子彈一樣，直接打中人才有用：扣 dmg，頭盔和防彈衣擋不了（noGear：辣的是皮膚和眼睛），中了的人 sting 秒內走不快、瞄不準。
       正面拿着盾牌或雨傘就擋得住，打在上面損耗極小（chop）。打中別的東西只是碎開一團粉（puff）。傷不到車。
       rl＝裝填：打開彈斗蓋（in）→ 把胡椒球倒進去，每粒 shell 秒，每 every 粒響一下（tick）→ 蓋好（out、end）；倒到一半可以停手開火。30 粒合計 3.2 秒，與 reload 一致 */
    pepperball:{ dmg:13, vdmg:0, rate:0.2, range:48, speed:85, grav:7, mag:30, reload:3.2, rl:{ in:0.75, shell:0.055, out:0.8, tick:'ball', every:3, end:'lid' }, spread:0.012, hip:0.04, chop:0.1, sting:1.2, noGear:true, puff:true, hit:'burst' },
    firework:  { dmg:50, vdmg:95, aoe:4.4, rate:1.0, range:80, speed:49, grav:5, mag:1, refill:10, spread:0.006, hip:0.03, chop:2 },      // 煙花：直射、飛得快，落點一爆（aoe 米內都受傷，越遠越輕），不留火；一次一發，補得慢
    cracker:   { dmg:42, vdmg:110, aoe:4.8, rate:3.2, range:85, speed:31, grav:11, arc:true, chop:2 }
  },
  SLIP: 0.6,               // 被藤條打中：速度剩下幾成
  TRIP: { t: 3, r: 0.75, safe: 0.35, up: 0.9, v: 1, foot: 2 },          // 踩中瓜皮：在瓜皮 r 米內、走得比每秒 v 米快的人滑倒，t 秒後才站得穩（最後 up 秒是爬起來），倒地期間一樣會受傷；那一塊瓜皮隨即消失。站起來之後 foot 秒內步步為營，不會再滑倒。瓜皮落地 safe 秒後才會滑倒人
  /* 蹲下：每項兩個數＝站着、蹲着。eye 眼睛離地、top 判定體積的頂、hip 腰離地（以下算腳）、speed 速度、spread 開火散佈的倍數；rate＝站↔蹲每秒走完多少 */
  STANCE: { eye:[1.6, 1.1], top:[1.9, 1.4], hip:[0.9, 0.5], speed:[1, 0.55], spread:[1, 0.75], rate: 4.5 },
  STAM: { max:100, regen:15, cost:{ baton:10, stick:8, wrench:12.5, cane:5, machete:11, melonknife:8, brick:6, molotov:7, melon:8, cutter:6 } },   // 每一下用多少體力：滿體力可以連揮警棍 10 下、木棍 12 下、扳手 8 下；用手擲東西花得少一點
  /* 急救包：每次部署帶 n 個。用 t 秒包好，即時回復 heal[0] 點生命，之後每 every 秒再回復 heal[1] 點，共 times 次。包的時候走得慢（slow），不能攻擊、瞄準、舉盾。
     AI 在生命不多於 aiHp（佔全部生命的幾成）、最近的敵人在 aiFar 米以外時用：看不到敵人就馬上包，看得見的話要有 aiLull 秒沒有捱打；開始包紮之後 aiRetry 秒內不會再開始第二次（中途被打斷的話）。 */
  MED: { n: 1, t: 1, heal: [30, 5], every: 5, times: 6, slow: 0.5, aiHp: 0.7, aiFar: 16, aiLull: 2.5, aiRetry: 3 },
  HEAD_MUL: 1.5, LIMB_MUL: 0.5,           // 打中哪裡：頭 ×1.5（防彈衣擋不到，先扣頭盔）；手腳 ×0.5（甚麼都擋不到，直接扣生命）；軀幹照計，先扣防彈衣。見 zoneOf、hurt
  GANG_MUL: 1.5,           // 圍毆懲罰：警察 10 秒內被兩名不同抗爭者打中，第二下起 +50%（白衣人自己就是一大群，不算）
  VEH: {
    taxi:   { hp:450, mul:2, accel:9,   top:15,   len:4.7, wid:1.8, hgt:1.5, soft:true },                                                 // soft：普通車身，沒有裝甲
    minibus:{ hp:520, mul:2.4, accel:10, top:23,  len:6.6, wid:2.0, hgt:2.7, soft:true },        // 紅色小巴：全場最快。轉彎的角速度每部車都一樣，所以車速越高、彎拐得越闊
    van:    { hp:450, mul:2, accel:8,   top:13.5, len:5.9, wid:2.0, hgt:2.6, soft:true },
    armour: { hp:900, mul:3, accel:6.5, top:11.5, len:5.8, wid:2.4, hgt:2.9, crush:true },
    cannon: { hp:800, mul:2.6, accel:5, top:9.5, len:9.6, wid:2.6, hgt:3.4, jet:true, heavy:true }                      // 水炮車：又長又慢，武器是車頂的水炮（見 JET）
  },
  /* 水炮：司機用滑鼠指方向，炮塔每秒最多轉 turn 弧度（故意轉得慢），炮管俯仰由 down 到 up。水以初速 speed 射出，受重力 grav 和空氣阻力 drag，越飛越慢，最遠 range 米左右落地；每 step 秒的水算一粒（見 jetTick）。
     落點 r 米內的對方：每秒 dps 點傷害（照樣先扣盾和防彈衣——雨傘擋得住，只是擋不久），被水柱推開（每秒 push 米）、走不快（速度 × slow）、每秒扣 stam 點體力。
     水箱夠連續噴 tank 秒，停噴後每秒補回 fill 秒的水量；噴光了要先補回 prime 那麼多（佔整箱的幾成）才可以再噴。水可以滅火：落點的火（汽油彈、燃燒的雜物）每秒少燒 douse 秒 */
  JET: { turn: 0.7, down: -0.35, up: 0.62, speed: 30, grav: 9, drag: 0.6, range: 36, step: 0.05, r: 2.4, dps: 9, push: 5, slow: 0.45, stam: 30, tank: 12, fill: 0.5, prime: 0.25, douse: 7 },
  RAM_K: 13,               // 撞擊傷害 = 車速(m/s) × mul × RAM_K
  THRU: 0.6,               // 一下撞爛了路障、車繼續向前：車身受的力比撞停小，損傷只有這麼多成
  RAM_B: [0.85, 1.5, 2.1], // 撞路障的力度再乘這個數：輕型車、重型車、裝甲車。的士和警車全速也要撞兩下才撞得爛磚陣，小巴要夠快，裝甲車慢慢推也推得爛
  BEEP: 80,                // 紅色小巴的時速顯示器：超過這個時速（公里）就嗶嗶響
  VEH_RESP: 150,              // 車輛被擊毀後，基地補一部新的；每隊要隔這麼多秒才補得到一部，同時壞了幾部就逐部等。沒有總數上限：補得慢，場上才不會只剩下車撞車；局打得再久，也總有下一部
  /* 建造物。hl > 0 表示是一排（膠囊形碰撞：中線半長 hl、半寬 r，兩端是半圓——由中心到盡頭是 hl + r，照模型的長度定）；blockU 擋人、blockV 擋車、blockP 擋投射物 */
  BARR: {
    brick:    { hp:440, r:0.65, hl:1.75, build:2.0, cap:8, side:'prot', blockV:1, h:0.3 },                      // 磚陣：只擋車
    fire:     { hp:120, r:2.0,  hl:0,   build:2.0, cap:5, side:'prot', dot:22, life:60, h:1.2 },               // 燃燒的雜物
    bin:      { hp:400, r:1.2,  hl:0,   build:2.0, cap:4, side:'prot', blockU:1, blockV:1, blockP:1, h:1.4 }, // 垃圾桶
    catapult: { hp:600, r:1.8,  hl:0,   build:5.0, cap:1, side:'prot', team:1, blockU:1, blockV:1, blockP:1, h:1.0 },                 // 投石機：全隊一台；再建一台，舊的自動拆除。擋得住子彈的只有一米高的底座：上面是木架，操作的人並不安全
    mills:    { hp:300, r:0.3,  hl:2.6, build:1.6, cap:10, side:'pol', blockU:1, h:1.1 },                      // 鐵馬：擋人，擋不住車
    water:    { hp:640, r:0.45, hl:2.1, build:3.0, cap:6, side:'pol',  blockU:1, blockV:1, blockP:1, h:1.9 },  // 大型水馬
    rally:    { hp:1,   r:1.7,  hl:0,   build:5.0, cap:2, team:2, blockV:1, blockP:1, h:2.2 },                           // 人工出生點：每隊最多兩個；敵方任何一次攻擊都會把它打掉
    wreck:    { hp:Infinity, r:1.0, hl:2.0, blockU:1, blockV:1, blockP:1, h:2.3 }                              // 車的殘骸：大小照那部車（見 hurtVeh）
  },
  SIDE_CAP: 40, BUILD_CD: 6, BARR_GAP: 3.2,
  CLEAR_T: 5, HAMMER_T: 2.4,   // 徒手清障秒數／用錘子拆除秒數
  RALLY_NEAR: 10,                // 敵人在這個距離內，出生點暫時不能用
  /* 霰彈槍逐發裝填：側傾槍身（in）→ 每發一個取彈、推彈的動作（shell）→ 拉一次唧筒上膛（out）。5 發合計 3.4 秒，與 W.rubber.reload 一致。武器自己有 rl 的（胡椒球發射器）用自己的 */
  RELOAD: { in: 0.4, shell: 0.5, out: 0.5, tick: 'shell', every: 1, end: 'pump' },
  RALLY_MAX: 150, RALLY_BEYOND: 30,          // 出生點不能離戰場太遠（離佔領點邊緣／自由混戰的中線最多這麼遠），也不能設在比戰場離自己基地更遠的地方（容許超出這麼多）
  RALLY_BASE: 60,                // 出生點要離對方基地至少這麼遠（不能堵門口）
  RALLY_CP: { att: 45, def: 45 }, // 出生點要離佔領點的邊緣至少這麼遠（Enlisted 大約是 40–50 米）
  RALLY_AI_WAIT: 40,             // 一隊連續這麼多秒沒有出生點，AI 工兵就去建一個（玩家那一隊也一樣）
  RALLY_AI: { lo: 55, hi: 110 }, // AI 建出生點的位置：離佔領點邊緣這個範圍內（來路的四成處，夾在這兩個數之間）——不會太貼近戰場，也不會離戰場或基地太遠
  /* AI 工兵的工事（築甚麼、築在哪裡見 30_ai.js 的 FORT）：只築最要緊的一兩件掩體，其餘留給玩家。一隊 16 人時，守方在據點外面最多同時有 def 件，攻方和自由混戰 att 件；人多一倍就多一半；一區有兩個據點，每個 × two。
     near 米內有敵人，或者 see 米內看得見敵人，就先不動工；離工地 reach 米內才走過去；一件沒有了，隔 redo 秒才在原處再築。
     對方的建造物：擋在面前 clear 米內的才去拆（投石機例外，cata 米內就專程走過去），拆完一件，大約隔 rest 秒才再拆下一件 */
  AI_BARR: { def: 2, att: 2, two: 0.6, near: 12, see: 16, reach: 80, redo: 25, clear: 5, cata: 45, rest: 30 },
  /* AI 開車（玩家不在的那一方才會）：開局 wait 秒後才有人上車；同一時間最多 max 部；一部車停下來之後，隔 again 秒才會再有人去開。
     司機在車的 reach 米內挑，而且坐車（走去取車＋車程）最多只可以比徒步慢 late 秒——車是掩護，慢一點也值得，但不會為了開車繞一大圈；路上沒有敵人時開到極速 × fast，near 米內有敵人就減到極速 × cruise，但最快只開到每秒 vmax 米（再快，彎位就來不及轉）；耐久跌到 bail 以下就棄車；一趟最多開 run 秒。
     離終點 arrive 格（每格 2 米）以內算到達。守方開進佔領點（車開不進去的話，和攻方一樣）；攻方停在自己人來的路上、佔領點外面 short 米（下車再攻進去）；巷戰沒有佔領點，停在戰場中央靠自己一邊 short 米。
     到了終點先靠邊，再留在車上等隊友，最多等 hold 秒；有武器的車留下來開火，idle 秒都沒有東西可打才下車。開進死路或者窄巷，lost 秒都離不開原地 lostR 米，就棄車。ramR、ramCos：車頭正前方這個距離、這個夾角（餘弦）之內有敵人，才會對準他撞過去。
     see：對方玩家開車衝過來，AI 行人要到車頭前這個距離才看得出來，再過一個反應時間才閃（見 aiDodge）。 */
  AI_DRV: { wait: 18, max: 2, again: 40, reach: 100, late: 30, fast: 0.85, cruise: 0.5, vmax: 14, near: 45, bail: 0.3, run: 120, arrive: 5, short: 30, hold: 25, idle: 30, lost: 9, lostR: 8, ramR: 14, ramCos: 0.94, see: 9 },
  CONE_REFILL: 10, CONE_RANGE: 7.5,
  /* 人數（沙盒模式可以把每一方調成 0.5 至 2 倍） */
  /* 每方十六人的編成。工兵每方只有一個：建造主要是玩家的工作 */
  PROT_N: { archer:3, mage:3, infantry:5, slinger:4, engineer:1 }, POLICE_N: { shield:5, gunner:3, officer:4, inspector:1, raptor:2, sapper:1 },
  GANG_N: { caner:4, clubber:4, slasher:2, melonman:2, shield:1, officer:2, sapper:1 },          // 北角：十二個白衣人、四個警察（白衣人沒有防毒面具，所以不帶催淚彈；建造、拆路障要靠工兵）
  /* 沙盒的據點：沿行動模式的路線，一個接一個開放（見 js/20_game.js 的 tourRoute）。t＝各圖每個據點開放多少秒（據點多的圖短一點，整場十多分鐘）；
     hold＝各圖的每個據點要累計佔領多少秒才算拿下（按 AI 對 AI 的結果調到整場大約五五波；比 t 長的，就是要打到加時才拿得下）。
     換據點時畫面不切，場上的人自己走過去（新據點幾時開放見 OPEN）；
     park＝車位離己方出生位置超過 far 米的車，在出生位置 r 米內另找車位（見 vehFollow）：由出生位置開得到（路線最多繞出 r 米外 round 米，例如繞過橋護欄的盡頭），離任何出生位置至少 gap 米，佔領點那一邊的位置當作遠了 front 米，車頭前面要有 out 米空位 */
  TOUR: { t: { polyu: 65, tamar: 80, tst: 70, cuhk: 70, cwb: 65 }, park: { far: 200, r: 45, round: 15, gap: 8, front: 25, out: 8 },
    hold: { polyu: [78, 67, 81, 81, 55, 81, 74, 55, 49, 72, 79, 65, 50], tamar: [35, 60, 12, 6, 31, 25, 17, 25, 36], tst: [55, 38, 56, 49, 65, 81, 76, 37, 79, 80, 88], cuhk: [88, 41, 59, 88, 88, 54, 88, 31], cwb: [22, 8, 6, 14, 52, 6, 7, 14, 21, 6, 10, 6, 33, 8, 6, 28, 6, 9, 6] } },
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
     把玩家那個單位也交給 AI 來量，玩家一方的勝率大約是：簡單八成、一般一半、困難四分一。 */
  DIFF: {
    easy:   { aim:1.2,  react:0.48, aimP:1.45, reactP:0.6,  dmg:0.6,  eResp:10.3, aResp:9.9,   ally:1.0,  zh:'簡單', en:'Easy',   dz:'對手瞄得不準、反應較慢；你受到的傷害也較少', de:'Opponents aim worse and react slower, and their hits hurt less' },
    normal: { aim:1.0,  react:0.42, aimP:1.0,  reactP:0.42, dmg:1.0,  eResp:10,   aResp:10,    ally:1.0,  zh:'一般', en:'Normal', dz:'雙方實力相當', de:'An even fight' },
    hard:   { aim:0.88, react:0.36, aimP:0.75, reactP:0.3,  dmg:1.25, eResp:9.75, aResp:10.25, ally:1.02, zh:'困難', en:'Hard',   dz:'對手瞄得更準、反應更快；你受到的傷害更高', de:'Opponents aim better and react faster, and their hits hurt more' }
  }
};

/* ---- 兵種（zh＝花名，job＝實際的崗位，只有中文介面用；sh＝計分板、擊倒訊息用的英文短名，沒有就用全名；prim、sec、tool＝主武器、副武器、工具，依次是 1、2、3 號鍵，沒有的不佔位；hp＝生命，沒有就是 CFG.HP；gang＝北角的白衣人，只在那張圖有；pry＝徒手拆路障所需時間的倍數） ---- */
const ROLE = {
  archer:   { side:'prot', zh:'射鵰手',     job:'弓箭手', en:'Archer',    col:0x8ee06a, gear:['helmet','faceMask'],                    prim:'bow',       sec:null,      speed:5.6 },
  mage:     { side:'prot', zh:'火魔法師',   job:'汽油彈投擲手', en:'Fire Mage', col:0xff6a2b, gear:['helmet','umbrella','mask'],             prim:'molotov',   sec:'firework', speed:5.2 },
  infantry: { side:'prot', zh:'前線磚家',   job:'步兵',   en:'Infantry',  col:0xffb340, gear:['helmet','vest','woodShield','mask'],    prim:'stick',     sec:'brick',   speed:5.4 },
  slinger:  { side:'prot', zh:'波子狙擊手', job:'彈弓手', en:'Slinger',   col:0xd9a3ff, gear:['helmet','vest','faceMask'],             prim:'slingshot', sec:null,      speed:5.7 },
  engineer: { side:'prot', zh:'土木工程師', job:'工兵',   en:'Engineer',  col:0x63d6c8, gear:['helmet','mask','roadSign'],             prim:'wrench',    sec:'cutter',  tool:'hammer', speed:5.5, build:true },
  shield:   { side:'pol',  zh:'人肉鐵馬',   job:'持盾防暴警察', en:'Shield Officer', sh:'Shield', col:0x4aa3ff, gear:['helmet','vest','bigShield','policeMask'], prim:'baton', sec:null, speed:4.8 },
  gunner:   { side:'pol',  zh:'煙魔法師',   job:'催淚彈發射員', en:'Tear Gas Gunner', sh:'Gas Gunner', col:0xa9d2ff, gear:['helmet','vest','policeMask'], prim:'teargas', sec:null, speed:5.1 },          // 只有催淚彈發射器
  officer:  { side:'pol',  zh:'毅進狀元',   job:'軍裝警員', en:'Uniformed Officer', sh:'Uniformed', col:0x7d9cf5, gear:['helmet','vest','policeMask'], prim:'rubber', sec:'pepper', speed:5.4 },          // 橡膠彈槍和胡椒噴霧
  inspector:{ side:'pol',  zh:'有degree的幫辦', job:'督察', en:'Inspector', col:0xdfe6f2, gear:['helmet','vest','policeMask'], prim:'rubber', sec:'pepper', speed:5.4 },          // 裝備和軍裝警員一樣
  raptor:   { side:'pol',  zh:'速龍',       job:'警察特別戰術小隊', en:'Raptor', col:0xa48bff, gear:['helmet','vest','policeMask'], prim:'pepperball', sec:'baton', speed:5.6 },          // 不帶盾：靠防彈衣和全隊最快的腳步
  sapper:   { side:'pol',  zh:'職安真漢子', job:'警察工兵', en:'Police Engineer', sh:'Engineer', col:0x7fe0d0, gear:['helmet','vest','roundShield','policeMask'], prim:'baton', sec:null, tool:'hammer', speed:5.0, build:true },
  /* 白衣人：沒有頭盔、面具和盾，靠大約兩倍的生命捱打 */
  caner:    { side:'pol',  gang:1, zh:'古惑仔',     job:'手持藤條的白衣暴徒', en:'White-shirt Thug (Cane)',    sh:'Cane Thug',    col:0xe7c77a, gear:[], prim:'cane',    sec:null, speed:5.8, hp:205 },
  clubber:  { side:'pol',  gang:1, zh:'雙花紅棍',   job:'持棍白衣暴徒', en:'White-shirt Thug (Stick)',   sh:'Stick Thug',   col:0xc99a62, gear:[], prim:'stick',   sec:null, speed:5.4, hp:225, pry:0.5 },
  slasher:  { side:'pol',  gang:1, zh:'開山祖師',   job:'手持開山刀的白衣暴徒', en:'White-shirt Thug (Machete)', sh:'Machete Thug', col:0xdfe6ea, gear:[], prim:'machete', sec:null, speed:5.3, hp:215 },
  melonman: { side:'pol',  gang:1, zh:'西瓜佬',     job:'擲西瓜的白衣暴徒', en:'Melon Man',                                    col:0x74cf62, gear:[], prim:'melon',   sec:'melonknife', speed:5.1, hp:185 }
};
const maxHp = u => ROLE[u.role].hp || CFG.HP;
/* 一張圖的敵方是不是以白衣人為主（北角） */
const gangOn = id => !!(id && OPS[id] && OPS[id].gang), squadOf = (id, side) => side === 'prot' ? CFG.PROT_N : gangOn(id) ? CFG.GANG_N : CFG.POLICE_N;
/* side 那一方有哪些兵種。id＝哪一張圖：警察那一方只有編成裡的；不填＝全部（圖鑑、訓練場） */
const ROLES_OF = (side, id) => Object.keys(ROLE).filter(k => ROLE[k].side === side && !!ROLE[k].x === DLC.on && (side === 'prot' || !id || DLC.on || k in squadOf(id, side))).sort((a, b) => id && gangOn(id) ? (ROLE[b].gang || 0) - (ROLE[a].gang || 0) : 0);          // 北角：白衣人排在前面
const WNAME = {
  baton:['警棍','Baton'], stick:['木棍','Stick'], wrench:['扳手','Wrench'], hammer:['錘子','Hammer'], cane:['藤條','Rattan cane'], machete:['開山刀','Machete'], cutter:['美工刀','Utility knife'], melon:['西瓜','Watermelon'], melonknife:['西瓜刀','Melon knife'], rubber:['橡膠彈','Rubber rounds'], bow:['弓箭','Bow'],
  slingshot:['彈弓','Slingshot'], brick:['磚頭','Bricks'], molotov:['汽油彈','Molotov cocktail'], teargas:['催淚彈','Tear gas'], pepper:['胡椒噴霧','Pepper spray'], pepperball:['胡椒球','Pepper balls'], firework:['煙花','Firework'], cracker:['爆竹','Firecracker'], jet:['水炮','Water jet']
};
/* 圖鑑裡每件武器的說明：每行一句 */
const WDESC = {
  baton:[['短，但每一下都重。'], ['It is short, but every blow does heavy damage.']],
  stick:[['比警棍長，也比警棍快。', '近身戰，先打中的一方佔優。'], ['It is longer than a baton and quicker to swing.', 'In a close fight, whoever lands the first hit has the advantage.']],
  wrench:[['「身為一個汽車維修員，隨身帶着一個扳手是很合理也很符合邏輯的。」', '工兵的防身武器。揮得慢，但每一下都重；近戰武器之中，打車數它最快。', '對方還差幾步才到，就先按住 G 擲美工刀。'], ['“As a car mechanic, I find it perfectly reasonable, and entirely logical, to carry a wrench at all times.”', 'The Engineer\'s weapon for self-defence. It is slow to swing, but every blow does heavy damage, and it wrecks vehicles faster than any other melee weapon.', 'If the enemy is still a few steps away, hold G and throw a utility knife first.']],
  cutter:[['按左鍵近身揮刀，出手又輕又快。', '按住 G 瞄準，放手擲出，地上的圓圈是落點；拿着扳手也可以直接擲。', '身上最多三把。擲光了，要等補回一把才可以再用。', '無論用刀劃還是把刀擲出去，對車輛的傷害都很低。'], ['Left-click for a quick, light slash.', 'Hold G to aim and release to throw. The ring on the ground shows where it will land. You can also throw one while holding the wrench.', 'You carry up to three. When you have thrown them all, you must wait for the next one.', 'Both slashes and throws do very little damage to vehicles.']],
  hammer:[['按住右鍵選擇建造物，對着地面按住左鍵建造。', '對着建造物按住 X 拆除。', '不能打人。要自衛，就換回扳手或者警棍。'], ['Hold the right mouse button to choose a structure. Point at the ground and hold the left mouse button to build it.', 'Hold X on a structure to dismantle it.', 'It cannot be used as a weapon. To defend yourself, switch back to the wrench or the baton.']],
  cane:[['又長又快，但每一下都不重。', '被打中的人會走慢一陣，想逃也逃不掉。'], ['It is long and fast, but each stroke does little damage.', 'Anyone it hits is slowed for a moment and cannot get away.']],
  machete:[['刀身短，要貼身才砍得到，但每一下都重。', '盾牌和雨傘擋得住，但會爛得很快。'], ['The blade is short, so you have to get close, but every blow does heavy damage.', 'A shield or an umbrella blocks it, but wears out quickly.']],
  melon:[['按住蓄力，放手擲出；地上的圓圈是落點。', '落地爆開，附近的敵人會受傷。', '瓜皮會留在地上一陣：誰踩中誰滑倒，自己人也一樣。踩過的那一塊會消失。', '落在火裡就燒掉，瓜皮也不會留下；催淚煙對它沒有影響。'], ['Hold to wind up and release to throw. The ring on the ground shows where it will land.', 'It bursts on landing and damages nearby enemies.', 'The rinds stay on the ground for a while. Anyone can slip on a rind, including you and your teammates. Each rind works only once.', 'A melon that lands in fire burns up and leaves no rinds. Tear gas does not affect it.']],
  melonknife:[['本來是切西瓜用的。', '有人衝到面前才拿出來。'], ['It was made for cutting melons.', 'It only comes out when someone gets too close.']],
  rubber:[['按 R 逐發裝填。', '裝到一半也可以開火。', '打在盾牌和雨傘上特別重：打中五發就能打爛一塊路牌。'], ['Press R to reload one round at a time.', 'You can fire before the magazine is full.', 'Rubber rounds are especially effective against shields and umbrellas. It takes five hits to break a road sign.']],
  bow:[['按住左鍵拉弓，拉滿後放開左鍵射箭。', '未拉滿就放手，箭又慢又無力。', '放箭之後要先搭好下一支箭，才拉得動弓。'], ['Hold the left mouse button to draw the bow. Release it at full draw.', 'An arrow released before full draw is slow and weak.', 'After each shot you must nock the next arrow before you can draw again.']],
  slingshot:[['單發傷害低，但可以一直射。', '彈藥無限，不用裝填。'], ['Each hit does little damage, but you can keep firing without a break.', 'Ammunition is unlimited, and there is no reloading.']],
  brick:[['從行人路撬出來的磚，只可以擲。', '按住左鍵瞄準，放手擲出，地上的圓圈是落點；拿着木棍時，按住 G 也可以擲。'], ['Bricks prised up from the pavement. They can only be thrown.', 'Hold the left mouse button to aim and release to throw. The ring on the ground shows where it will land. With the stick in hand, hold G to do the same.']],
  molotov:[['落地一刻，圈內的人即時燒傷；之後火繼續燒，封住去路。', '火直接扣生命：盾牌、防彈衣和頭盔都擋不住。', '幾處火疊在一起，不會傷得更重。', '車輛最怕它。'], ['Anyone inside the ring is burned when it lands. The fire then keeps burning and blocks the way.', 'Fire damages health directly. Shields, vests and helmets do not stop it.', 'Overlapping fires do no more damage than a single fire.', 'It is the most effective weapon against vehicles.']],
  teargas:[['沒有防毒面具的人撐不了多久，還會天旋地轉。', '彈頭又重又硬：直接打中人，傷得比橡膠彈還重。', '拋物線發射，看地上的落點圈。', '單發：打完要折開槍管，換上另一枚才可以再發射。', '幾團煙疊在一起，不會傷得更重。'], ['Nobody without a gas mask can stay in the gas for long, and their vision spins until they get out.', 'The canister is heavy and hard, so a direct hit does more damage than a rubber round.', 'It is fired in an arc, so watch the ring on the ground.', 'It is a single-shot weapon: the barrel must be opened and a new round loaded before it can fire again.', 'Overlapping clouds do no more damage than a single cloud.']],
  pepper:[['按住左鍵連續噴，射程只有 ' + CFG.W.pepper.range + ' 米。', '直接扣生命：頭盔、防彈衣和防毒面具都擋不住。中了的人走得慢，也看不清楚。', '舉起盾牌或雨傘就完全擋得住，盾和傘也不會損耗；只是拿着、沒有舉起，就擋不到。'], ['Hold the left mouse button to keep spraying. Its range is only ' + CFG.W.pepper.range + ' metres.', 'It damages health directly, and helmets, vests and gas masks do not stop it. Anyone hit is slowed and cannot see clearly.', 'A raised shield or umbrella blocks it completely and is not worn down by it. One that is only carried, not raised, does not block it.']],
  pepperball:[['壓縮氣推動的發射器：按住左鍵連發，右鍵瞄準。', '和子彈一樣，要直接打中人才有用。胡椒球在身上碎開，辣的是皮膚和眼睛：頭盔和防彈衣都擋不了，中了的人還會走得慢、瞄不準。', '正面拿着盾牌或雨傘就擋得住，打在上面幾乎沒有損耗；對車輛無效。', '每粒胡椒球的傷害不高，要連續命中才見效。按 R 把彈斗倒滿；倒到一半也可以開火。'], ['A launcher powered by compressed gas. Hold the left mouse button to keep firing. Hold the right mouse button to aim.', 'Like a bullet, a ball only works if it hits someone. It bursts on the body and irritates the skin and eyes, so helmets and vests do not stop it, and anyone hit is slowed and cannot aim properly.', 'A shield or umbrella facing the shot blocks it and takes almost no wear. It has no effect on vehicles.', 'Each ball does little damage, so it takes several hits in a row to matter. Press R to refill the hopper. You can fire before it is full.']],
  firework:[['煙花從手持的發射筒直射出去，飛得又快又遠。', '煙花命中後爆開，傷及 ' + CFG.W.firework.aoe + ' 米內的敵人。爆炸傷害比汽油彈高，地上卻不會着火。', '一次只有一發，下一發要等一陣。'], ['The firework shoots straight out of a handheld tube.', 'It explodes on impact, damaging enemies within ' + CFG.W.firework.aoe + ' metres. The initial blast does more damage than a Molotov cocktail but leaves no fire behind.', 'You get one shot every ' + CFG.W.firework.refill + ' seconds.']],
  cracker:[['投石機專用。', '一整紮爆竹：落地後連環爆開，紅紙四濺。'], ['It can only be fired from the catapult.', 'A whole bundle of firecrackers. It goes off in a long rattling string where it lands and scatters red paper everywhere.']]
};
const GNAME = {
  bigShield:['方盾','Riot shield'], roundShield:['圓盾','Round shield'], roadSign:['路牌','Road sign'], woodShield:['木盾','Wooden shield'], umbrella:['雨傘','Umbrella'],
  vest:['防彈衣','Vest'], helmet:['頭盔','Helmet'], mask:['防毒面具','Gas mask'], policeMask:['防毒面具','Gas mask'], faceMask:['黑口罩','Black face mask'], medkit:['急救包','Medkit']
};
const BNAME = { brick:['磚陣','Brick line'], fire:['燃燒的雜物','Burning debris'], bin:['垃圾桶','Litter bins'], catapult:['投石機','Catapult'], mills:['鐵馬','Mills barriers'], water:['水馬','Water barriers'], rally:['出生點','Rally point'], wreck:['車輛殘骸','Wreckage'] };
/* 輪盤中央只放得下幾個字；圖鑑用下面較長的一句 */
const BSHORT = { brick:['擋車，不擋人','Stops vehicles only'], fire:['踏進去會受傷','Burns anyone inside'], bin:['擋人、車和子彈','Stops everything'], catapult:['走近按 F 操作','Press F to operate'], mills:['擋人，不擋車','Stops people only'], water:['擋人、車和子彈','Stops everything'], rally:['全隊在此重新部署','Team redeploys here'] };
/* 圖鑑的說明：每行一句 */
const BDESC = {
  brick:[['三塊磚砌成的小拱門。', '人可以跨過，車要撞爛它才過得去。'], ['Three bricks arranged as a small arch.', 'People can step over it, but a vehicle has to smash through it.']],
  fire:[['燃燒 ' + CFG.BARR.fire.life + ' 秒。', '踏進去每秒受 ' + CFG.BARR.fire.dot + ' 點傷害。'], ['It burns for ' + CFG.BARR.fire.life + ' seconds.', 'Anyone standing in it takes ' + CFG.BARR.fire.dot + ' damage per second.']],
  bin:[['一排垃圾桶。', '擋得住人、車和子彈，可作掩體。'], ['A row of litter bins.', 'It stops people, vehicles and projectiles, and makes good cover.']],
  catapult:[['巨型彈弓，射程 85 米，發射爆竹。', '建成後放下錘子，走到投石機旁按 F 操作。', '絞盤拉滿後按左鍵發射：瞄得越高，射得越遠。', '全隊只有一台：再建一台，舊的那台會自動拆除。'], ['A giant slingshot that launches firecrackers up to 85 m.', 'Once it is built, put the hammer away, walk up to it and press F to operate it.', 'Once the winch is fully wound, left-click to fire. Aim higher to shoot further.', 'Each team can have only one. If you build another, the old one is dismantled automatically.']],
  mills:[['警方的活動鐵欄。', '擋得住人，擋不住車：開得慢也一撞就爛。'], ['The crowd-control barrier used by the police.', 'It stops people but not vehicles: even a slow vehicle goes straight through it.']],
  water:[['注滿水的膠製路障。', '人、車、子彈都過不去。的士和小巴全速也要撞兩下才撞得爛；裝甲車夠快，一下就撞開。'], ['A plastic barrier filled with water.', 'It stops people, vehicles and projectiles. A taxi or a minibus needs two hits to break it, even at full speed. An armoured vehicle at speed breaks it in one.']],
  rally:[['全隊可以在這裡重新部署。', '每隊最多兩個；建第三個時，最舊的會被取代。', '任何攻擊都能一擊摧毀它。', '敵人在 10 米內時，暫時不能使用。'], ['Your team can redeploy here.', 'Each team can have two. Building a third replaces the oldest.', 'A single hit from any attack destroys it.', 'It cannot be used while an enemy is within 10 m.']]
};
const VNAME = { taxi:['的士','taxi'], minibus:['紅色小巴','red minibus'], van:['警車','police van'], armour:['裝甲車','armoured vehicle'], cannon:['水炮車','water cannon'] };
/* 出生點的外形，雙方不同（圖鑑各有一項） */
const RALLY_LOOK = {
  prot:[['抗爭者的出生點是一個物資站。', '摺疊帳篷下放着頭盔、樽裝水和急救箱，旁邊豎着一面黑旗。'], ['The protesters\' rally point is a supply station.', 'A folding canopy shelters helmets, bottled water and a first-aid box, with a black flag beside it.']],
  pol: [['警方的出生點是一個集結點。', '封鎖帶圍着器材箱和指揮板，旗杆頂上亮着藍燈。'], ['The police rally point is a staging post.', 'Tape cordons off equipment boxes and a briefing board, with a blue lamp on top of a pole.']] };
const BUILDABLE = { prot: ['brick', 'fire', 'bin', 'catapult', 'rally'], pol: ['mills', 'water', 'rally'] };

/* Bot 的用戶名：像網上對戰會遇到的那種名字，取材自香港時事和網絡用語。每場從所屬陣營的名單隨機派發，不夠用才加編號。
   右邊的註解是名字的出處，不會在遊戲裡顯示。 */
const BOT_NAMES = {
  prot: [
    'be_water_19',                  // Be water
    'Tiananmen1989',
    '5Demands_Not1Less',            // 五大訴求 缺一不可
    'See_You_Under_The_Pot',        // 煲底見
    'No_Big_Stage',                 // 無大台
    'Climb_Your_Own_Mountain',      // 兄弟爬山 各自努力
    'Not_Even_Nukes_Split_Us',      // 核彈都不割席
    'Wo_Lei_Fei_Uncle',             // 和理非
    'Fire_Mage_Lv99',               // 火魔法師
    'Just_Watching_Stars',          // 觀星：手上的鐳射筆是用來看星的
    'Next_Station_Closed',          // 下一站：封站
    'Just_Went_Shopping',           // 「我只是出來購物」
    'Lunch_With_You',               // 和你 Lunch
    'Fly_With_You_HKG',             // 和你飛
    'Lennon_Wall_Memo',             // 連儂牆
    'Parents_Car_Driver',           // 家長車
    'Mum_I_Am_At_Tutorial',         // 告訴媽媽去補習
    'Mum_Said_Home_By_10',          // 媽媽說十點前要回家
    'Exam_Tomorrow_Help',           // 明天考試
    'Boss_Thinks_I_Am_Sick',        // 罷工：請了病假
    'CIA_Forgot_To_Pay_Me',         // 「收了美金」：錢呢？
    'LIHKG_CDROM',                  // 連登 CD-ROM：只看帖、不留言
    'Umbrella_Since_2014',          // 雨傘運動
    'Yellow_Shop_VIP',              // 黃店
    'Tear_Gas_For_Dinner',          // 晚飯吃催淚彈
    'Traffic_Cone_Chef',            // 用雪糕筒「煲」催淚彈
    'Officer_I_Have_A_Cold',        // 禁蒙面法：阿 Sir，我感冒才戴口罩
    'Need_More_Zip_Ties',           // 人鏈傳物資：還要索帶
    'Grade_A_Bricklayer',           // 砌磚
    'Road_Sign_Collector',          // 拿路牌當盾
    'Slippers_Uncle_WTS',           // 黃大仙拖鞋街坊
    'Milk_Tea_Alliance',            // 奶茶聯盟
    'Sing_Hallelujah_247',          // 日唱夜唱
    'Lion_Rock_Climber',            // 獅子山
    'Add_Oil_Machine',              // 加油
    'Blue_Dye_Survivor'             // 藍色水
  ],
  pol: [
    'Yijin_Jai',                    // 毅進仔
    '11_bro',                       // 十一哥
    'Winnie_the_Pooh',
    'Chairman_Mao_no_1_fan',        // 毛澤東fan史
    'Dr_Ho_not_Dr_anymore',
    'YuenLong_Dictator',            // 元朗國獨裁者
    'Asia_Finest_2019',             // 亞洲最佳
    'OT_Allowance_King',            // OT 津貼
    'Expired_Tear_Gas',             // 過期催淚彈
    'Tear_Gas_Buffet',              // 催淚彈放題
    'Water_Cannon_DJ',              // 水炮車
    'Forgot_My_Warrant_Card',       // 委任證
    'No_Number_On_Helmet',          // 頭盔無編號
    'CCTV_Was_Broken',              // 閉路電視剛好壞了
    'Seafood_Dinner_Tonight',       // 海鮮餐
    'Where_Is_My_Lunchbox',         // 飯盒
    'Stop_Violence_Curb_Chaos',     // 止暴制亂
    'Certified_Patriot',            // 愛國者
    'Flag_Guardian_1400000001',     // 十四億護旗手
    '50_Cents_Per_Post',            // 五毛
    'Silent_Majority_LOL',          // 沉默大多數
    'Victoria_Park_Uncle',          // 維園阿伯
    'Sai_Wan_Intern',               // 西環：中聯辦實習生
    'Buy_A_Flat_In_Bay_Area',       // 大灣區置業
    '7pm_News_Fan',                 // 新聞聯播
    'Two_Systems_One_Boss',         // 一國兩制
    'You_Got_Harmonised',           // 被和諧
    'Raptor_Trainee',               // 速龍
    'Extra_Pepper_Please',          // 胡椒噴霧
    'Law_Abiding_Citizen'           // 守法良民
  ],
  gang: [
    'White_Tee_3_for_100',          // 白 T 恤三件一百
    'Just_Passing_By',              // 路過
    '39_Minutes_Late',              // 遲到三十九分鐘
    'Laundry_Day',                  // 洗衫日
    'Whiter_Than_White',
    'Not_A_Uniform',                // 不是制服
    'White_Vest_Uncle',             // 背心阿叔
    'Morning_Walk_At_11pm',         // 夜晚十一點晨運
    'Tai_Chi_Class_B',              // 太極班
    'Borrowed_Stick',               // 棍是借來的
    'Cane_For_Sale',                // 藤條
    'Stick_Together',
    'No_Photos_Please',             // 不要影相
    'Slippers_Mode',                // 拖鞋
    'Melon_38_Dollars',             // 三十八元一個
    'Seedless_King',                // 無籽
    'Fruit_Stall_Boss',             // 生果檔
    'Who_Called_Me',                // 誰叫我來
    'Wrong_Tram_Stop',              // 落錯電車站
    'Wash_At_40_Degrees',
    'Bleach_Master',                // 漂白水
    'Neighbourhood_Watch',
    'Taking_The_Tram_Home',
    'Red_White_Blue_Bag'            // 紅白藍膠袋
  ]
};
function assignNames(units) {            // 每場洗牌後按次序派名；人數多過名單就加編號。白衣人、美軍、解放軍各有自己的名單，其餘按陣營
  const own = u => ROLE[u.role].gang ? 'gang' : BOT_NAMES[ROLE[u.role].fac] ? ROLE[u.role].fac : u.side;
  for (const list in BOT_NAMES) { const pool = BOT_NAMES[list].slice(); for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    let k = 0; for (const u of units) { if (own(u) !== list || u.dummy || u.name) continue; const r = (k / pool.length) | 0; u.name = pool[k % pool.length] + (r ? '_' + (r + 1) : ''); k++; } }
}

const nm = (tbl, k) => tbl[k] ? tbl[k][LANG === 'en' ? 1 : 0] : k;
/* 英文地名有些是「outside …」「under …」：自成一行時句首大寫；放進句子裡就寫成「the area outside …」 */
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1), areaEn = s => /^(outside|under|near|by|on) /.test(s) ? 'the area ' + s : s;

/* 兵種資料卡 */
const INFO = {
  archer:  { fl:['桃花島沒有去過，天橋倒是守過不少。','He has never shot an eagle, but he has held plenty of footbridges.'],
             tip:[['按住左鍵拉弓，拉滿後放開左鍵射箭；未拉滿，箭又慢又無力。', '右鍵瞄準。箭會下墜：目標越遠，瞄得越高。', '守在天橋和平台上：地面的火和催淚煙傷不到你。', '你沒有盾，也沒有防毒面具。敵人靠近就後退。'],
                  ['Hold the left mouse button to draw the bow. Releasing early weakens the shot.', 'Hold the right mouse button to aim. Arrows drop, so aim higher at a distance.', 'Stay on footbridges and podiums, where fire and tear gas on the ground cannot reach you.', 'You have no shield and no gas mask. Fall back when the enemy gets close.']] },
  mage:    { fl:['盾擋得住棍和箭，擋不住火。','A shield can stop a stick or an arrow, but it cannot stop fire.'],
             tip:[['按住左鍵（或 G）蓄力；地上的圓圈是落點，放手擲出。', '落地一刻，圈內的人即時燒傷；火留在地上，對方只能停下或繞路。', '把汽油彈擲進催淚煙，火和煙會一同消散。', '換上煙花可以打遠處：直射、飛得快；一發之後要等 ' + CFG.W.firework.refill + ' 秒。', '拿着汽油彈時，右鍵開傘：擋得住橡膠彈，也擋得住胡椒噴霧。'],
                  ['Hold the left mouse button or G. The ring marks the landing spot. Release to throw.', 'Anyone inside the ring is burned when it lands. The fire stays on the ground, so the enemy has to stop or go round.', 'A Molotov cocktail thrown into tear gas clears both the gas and the fire.', 'Switch to the firework for distant targets. It flies fast and straight, and the next one is ready after ' + CFG.W.firework.refill + ' s.', 'Hold the right mouse button with a Molotov equipped. Your umbrella blocks rubber rounds and pepper spray.']] },
  infantry:{ fl:['專家在後面開會，磚家在前面開路。','While the experts hold meetings at the back, he clears the way at the front with a brick.'],
             tip:[['主武器是木棍，比警棍長；副武器是磚頭。', '按住 G 可以隨時擲磚，擲完自動換回木棍。', '右鍵舉盾：橡膠彈、胡椒球、警棍、胡椒噴霧都擋得住。', '連續揮 ' + Math.floor(CFG.STAM.max / CFG.STAM.cost.stick) + ' 下就會耗盡體力：打幾下，退後回氣。'],
                  ['Your stick has a longer reach than a baton. You also carry ' + CFG.W.brick.mag + ' bricks.', 'Hold G to aim and release it to throw a brick. You switch back to the stick automatically.', 'Hold the right mouse button to block rubber rounds, pepper balls, batons and pepper spray.', Math.floor(CFG.STAM.max / CFG.STAM.cost.stick) + ' swings in a row use up all your stamina, so hit a few times and then step back to recover.']] },
  slinger: { fl:['小時候打爛過鄰居的窗，現在比較準。','He broke a neighbour\'s window as a boy, and his aim has improved since.'],
             tip:[['按住左鍵連續發射：每 ' + CFG.W.slingshot.rate + ' 秒一發，彈藥無限。', '右鍵瞄準，射得更準。', '瞄準頭部；對方舉着盾，就從遠處慢慢打爛它。', '和隊友站在一起，不要單獨行動。'],
                  ['Hold the left mouse button to fire one ball every ' + CFG.W.slingshot.rate + ' s. You never run out.', 'Hold the right mouse button to aim more accurately.', 'Aim for the head. If the target has a shield raised, wear the shield down from a distance.', 'Stay with your teammates and do not go off alone.']] },
  engineer:{ fl:['三塊磚，一排垃圾桶，不用入則。','Three bricks and a row of bins, and no building plans to submit.'],
             tip:[['拿出錘子，按住右鍵選擇建造物，對着地面按住左鍵建造。', '先建出生點：全隊可以在前線重新部署。它一擊即毀，要建在隱蔽的位置。', '對着建造物按住 X 可以拆除。', '看到催淚彈，走近按 B，用雪糕筒蓋住它。', '拿着扳手時，右鍵舉起路牌擋格。', '拿着美工刀時，按左鍵近身揮刀。按住 G 瞄準，放開就會擲出。身上最多 ' + CFG.W.cutter.mag + ' 把。'],
                  ['Equip the hammer. Hold the right mouse button to choose a structure and the left to build it on the ground.', 'Build a rally point first, so that the team can redeploy near the front. A single hit destroys it, so put it somewhere hidden.', 'Hold X on a structure to dismantle it.', 'When you see a tear-gas canister, go up to it and press B to cover it with a traffic cone.', 'With the wrench equipped, hold the right mouse button to raise your road sign.', 'Left-click to slash with the knife. Hold G to aim and release to throw. You carry up to ' + CFG.W.cutter.mag + ' knives.']] },
  sapper:  { fl:['搬水馬用腿力，不用腰力。安全第一。','Lift a water barrier with your legs, not your back. Safety first.'],
             tip:[['拿出錘子，按住右鍵選擇建造物，對着地面按住左鍵建造。', '鐵馬擋人；水馬連車和子彈也擋得住。', '出生點讓全隊在前線重新部署。它一擊即毀，要建在隱蔽的位置。', '對着路障按住 X 拆除；用錘子比徒手快一倍。', '拿着警棍時，右鍵舉起圓盾：先擋着對方的火力走到路障前面，才動手拆。'],
                  ['Equip the hammer. Hold the right mouse button to choose a structure and the left to build it on the ground.', 'Mills barriers stop people. Water barriers stop vehicles and projectiles as well.', 'A rally point lets the team redeploy near the front. A single hit destroys it, so put it somewhere hidden.', 'Hold X on a barricade to clear it. The hammer does this twice as fast as bare hands.', 'With the baton equipped, hold the right mouse button to raise your round shield. Keep it up as you approach the barricade.']] },
  shield:  { fl:['鐵馬要人搬，他自己會走。','Most barriers have to be carried into place. This one walks.'],
             tip:[['右鍵舉盾：擋得更多，但走得更慢。', '你的防毒面具很耐用，可以穿過己方的催淚煙推進。', '對方的木棍比警棍長，近身時不要久戰。', '對着路障按住 X 拆除。'],
                  ['Hold the right mouse button to raise your shield. You gain cover but lose speed.', 'Your gas mask lasts a long time, so you can advance through your own side\'s tear gas.', 'Their stick has a longer reach than your baton, so do not stay in a close fight for long.', 'Hold X on a barricade to clear it.']] },
  gunner:  { fl:['他一施法，整條街都流眼淚。','One round from him, and the whole street is in tears.'],
             tip:[['只有一件武器：催淚彈發射器。拋物線發射，右鍵瞄準，看地上的落點圈。', '一次一發，每 ' + CFG.W.teargas.refill + ' 秒裝好：瞄準人堆、路口和掩體後面。直接打中人，比橡膠彈還痛。', '對方戴着防毒面具，煙就先消耗面具；弓箭手和彈弓手只有口罩，在煙裡幾秒就要走。', '你沒有盾，也沒有近身武器：站在持盾的隊友後面，別讓人衝到面前。'],
                  ['Your only weapon is a tear gas launcher. Hold the right mouse button to aim. The ring marks the landing spot.', 'It fires one round at a time and takes ' + CFG.W.teargas.refill + ' s to reload. Aim at crowds, junctions and the space behind cover. A direct hit does more damage than a rubber round.', 'If the target wears a gas mask, the gas wears the mask down first. Archers and slingers have only face masks and cannot stay in the gas for more than a few seconds.', 'You have no shield and no melee weapon. Stay behind a teammate who has a shield, and do not let anyone get close.']] },
  officer: { fl:['讀書用擦膠，上班用橡膠彈。','At school he used rubber erasers. At work he uses rubber rounds.'],
             tip:[['主武器是橡膠彈槍，最多可裝 ' + CFG.W.rubber.mag + ' 發。按住右鍵瞄準，按 R 逐發裝填。未裝滿也可以開火。', '副武器是胡椒噴霧：按住左鍵連續噴，射程 ' + CFG.W.pepper.range + ' 米。有人衝到面前、槍又未裝好，就靠它。', '你有防彈衣，也有防毒面具：打中軀幹的先扣防彈衣，己方的催淚煙可以直接穿過去。', '你沒有盾：站在持盾的隊友後面開火。'],
                  ['Your rubber-round gun holds ' + CFG.W.rubber.mag + ' rounds. Hold the right mouse button to aim. Press R to reload. You can fire after one round is in.', 'For pepper spray, hold the left mouse button. It reaches ' + CFG.W.pepper.range + ' m. Use it at close range if your gun is empty.', 'You have a vest and a gas mask. Hits to the torso wear the vest down first, and you can walk straight through your own side\'s tear gas.', 'You have no shield, so fire from behind a teammate who has one.']] },
  inspector:{ fl:['畢業證書掛在牆上，胡椒噴霧掛在腰間。','His degree hangs on the wall, and his pepper spray hangs on his belt.'],
             tip:[['武器和毅進狀元（軍裝警員）一樣：橡膠彈槍和胡椒噴霧。', '橡膠彈槍最多可裝 ' + CFG.W.rubber.mag + ' 發。按住右鍵瞄準，按 R 逐發裝填。未裝滿也可以開火。', '胡椒噴霧按住左鍵連續噴，射程 ' + CFG.W.pepper.range + ' 米。一罐夠噴 ' + CFG.W.pepper.tank + ' 秒，停手就會慢慢補滿。', '你有防彈衣和防毒面具，但沒有盾：站在持盾的隊友後面開火。'],
                  ['You carry the same weapons as the Uniformed Officer: a rubber-round gun and pepper spray.', 'The gun holds ' + CFG.W.rubber.mag + ' rounds. Hold the right mouse button to aim. Press R to reload. You can fire after one round is in.', 'Hold the left mouse button to spray up to ' + CFG.W.pepper.range + ' m. A can lasts ' + CFG.W.pepper.tank + ' s and refills slowly when you stop.', 'You have a vest and a gas mask but no shield, so fire from behind a teammate who has one.']] },
  raptor:  { fl:['問他編號，他只會跑得更快。','Ask him for his number and he only runs faster.'],
             tip:[['全隊跑得最快：繞到側面，用胡椒球壓住對方的弓箭手和彈弓手。', '主武器是胡椒球發射器：按住左鍵連發，右鍵瞄準。彈斗裝 ' + CFG.W.pepperball.mag + ' 粒，按 R 倒滿，倒到一半也可以開火。', '每粒胡椒球的傷害不高，但頭盔和防彈衣都擋不了。中招後走得慢，也瞄不準。要直接打中人才有用；對方正面拿着盾牌或雨傘就擋得住：找沒有盾的打，或者繞到側面。', '副武器是警棍：對方衝到了面前，或者彈斗空了來不及倒，就靠它。', '你沒有盾：靠防彈衣和速度，打幾下就換位置，不要站着捱打。'],
                  ['You are the fastest on the team. Go round the side and keep their archers and slingers under fire with pepper balls.', 'Hold the left mouse button to fire pepper balls and the right to aim. The hopper holds ' + CFG.W.pepperball.mag + ' balls. Press R to refill it. You can fire before it is full.', 'Each ball does little damage, but helmets and vests do not stop it, and anyone hit is slowed and cannot aim properly. Only direct hits count, and a shield or umbrella facing you blocks them, so pick a target without one or go round the side.', 'Your second weapon is the baton. Use it when someone gets right up to you, or when the hopper is empty and there is no time to refill it.', 'You have no shield, so rely on your vest and your speed. Fire a few shots and then move; do not stand still under fire.']] },
  caner:   { fl:['電影裡的古惑仔有主題曲，他只有一支藤條。','The gangsters in the films have a theme song. All he has is a rattan cane.'],
             tip:[['按住左鍵連續抽打：每下不重，但又長又快。', '被打中的人會走慢一陣：纏住他，等隊友圍上去。', '這一邊跑得最快的是你：由側面切進去，先找落單的人。', '沒有頭盔，也沒有防毒面具：看到火和煙就繞開。'],
                  ['Hold the left mouse button to keep striking. The cane is long and fast but hits lightly.', 'Anyone you hit is slowed for a moment. Keep them there until your teammates close in.', 'You are the fastest on your side. Come in from the flank and go for anyone who is alone.', 'You have no helmet and no gas mask, so go round fire and tear gas.']] },
  clubber: { fl:['花是膠花，棍是真棍。','He was only passing by, he says, and happened to have a stick.'],
             tip:[['木棍是最長的近戰武器：保持距離，先打到對方。', '徒手拆路障比其他人快一倍：遇到垃圾桶和磚陣，由你按住 X 開路。', '連續揮 ' + Math.floor(CFG.STAM.max / CFG.STAM.cost.stick) + ' 下就會耗盡體力：打幾下，退後回氣。', '沒有頭盔，也沒有防毒面具：看到火和煙就繞開。'],
                  ['The stick has the longest reach of any melee weapon. Keep your distance and strike first.', 'You clear barricades by hand twice as fast as anyone else. When bins or bricks block the way, hold X to open the road.', Math.floor(CFG.STAM.max / CFG.STAM.cost.stick) + ' swings in a row use up all your stamina, so hit a few times and then step back to recover.', 'You have no helmet and no gas mask, so go round fire and tear gas.']] },
  slasher: { fl:['山沒有開過，祖師是自己封的。','He calls himself a master, a title that nobody else gave him.'],
             tip:[['每一下都重，但刀身短：要貼身才砍得到。', '砍在盾牌和雨傘上，損耗加倍：先對付舉着盾的人。', '揮得慢，打空一下就要捱打：看準了才出手。', '沒有頭盔，也沒有防毒面具：看到火和煙就繞開。'],
                  ['Every blow does heavy damage, but the blade is short, so you have to get right up to your target.', 'Shields and umbrellas wear out twice as fast under the machete. Go for whoever is holding one.', 'It is slow to swing, and a miss leaves you open. Wait for the right moment.', 'You have no helmet and no gas mask, so go round fire and tear gas.']] },
  melonman:{ fl:['三十八元一個。今晚不收錢。','Thirty-eight dollars each. Tonight they are free.'],
             tip:[['按住左鍵（或 G）蓄力，放手擲出西瓜；地上的圓圈是落點。', '西瓜落地爆開，只會傷到附近的敵人。瓜皮就不分敵我，誰踩中誰滑倒。', '一次帶 ' + CFG.W.melon.mag + ' 個，每 ' + CFG.W.melon.refill + ' 秒補回一個。', '擲在對方的退路上，讓拿藤條的隊友追上去。', '有人衝到面前，就換西瓜刀。'],
                  ['Hold the left mouse button or G. The ring marks the landing spot. Release to throw a watermelon.', 'It bursts on landing and damages nearby enemies. Anyone can slip on a rind, including you and your teammates.', 'You carry ' + CFG.W.melon.mag + ' melons and get one back every ' + CFG.W.melon.refill + ' s.', 'Throw one into the enemy\'s line of retreat so that a teammate with a cane can catch up.', 'If someone rushes you, switch to the melon knife.']] }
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
const pad2 = n => String(n).padStart(2, '0'), cnNum = n => { const d = '零一二三四五六七八九十', t = (n / 10) | 0; return n <= 10 ? d[n] : (t > 1 ? d[t] : '') + '十' + (n % 10 ? d[n % 10] : ''); };          // 中文數目字（到九十九）
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash2 = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;' })[c]);

/* ---- 存檔：只用 localStorage，全程不發任何網絡請求 ---- */
const SAVE_KEY = 'breaknowthedawn.v1';
const SB_SKY = ['map', 'day', 'dusk', 'night'], SB_SIZE = [0.5, 1, 1.5, 2, 3, 4, 6], SB_PACE = [0.6, 1, 2, 0], OP_SIZE = [32, 64, 128];          // 沙盒模式可選的天色、每一方的人數倍數（一倍＝16 人）、每個據點時限的倍數（0＝不限時）；行動模式可選的總人數
const SAVE = { best:{},                         // 最佳成績：每張地圖、每個陣營各一項
               rate:{},                         // 最佳評分（0 至 100）：每張地圖、每種模式、每個陣營各一項
               opt:{ sens:1, fov:78, vol:0.6, lang:'zh', diff:'normal', invertY:false, sway:true, blood:true, arc:true, gfx:'auto', fps:false, opMap:'', opSize:32,
                     sbGoal:'map', sbSky:'map', sbPace:1, sbProt:1, sbPol:1, sbAmmo:false, sbGod:false, sbBuild:false, sbCalm:false, sbVeh:false },      // sb 開頭的是沙盒模式的規則
               gq:{ lv:-1, badN:{} } };      // 自動畫質上次停在哪一級：下次開遊戲直接由那一級開始，不用再由頭試一次
/* 存檔裡的最佳評分：只收數字，一律收窄到 0 至 100 的整數 */
const rateIn = from => { const to = {}; if (from && typeof from === 'object' && !Array.isArray(from)) for (const k in from) if (typeof from[k] === 'number') to[k] = clamp(Math.round(from[k]), 0, 100); return to; };
/* 讀檔時逐項核對：類型不對、超出範圍或者不認得的值，一律用預設值。存檔只是玩家電腦上的一段文字，不能假設它完好。 */
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') || {}, o = s.opt || {}, d = SAVE.opt, g = s.gq || {};
    const nums = (from, to) => { if (from && typeof from === 'object' && !Array.isArray(from)) for (const k in from) if (typeof from[k] === 'number') to[k] = from[k]; };
    for (const k in d) if (typeof o[k] === typeof d[k]) d[k] = o[k];
    if (o.op64 === true && o.opSize === undefined) d.opSize = 64;          // 存檔只有 op64（是不是 64 人局）、沒有 opSize：照它的意思
    d.sens = clamp(d.sens, 0.2, 3); d.fov = clamp(d.fov, 60, 100); d.vol = clamp(d.vol, 0, 1);
    if (d.lang !== 'en') d.lang = 'zh'; if (!Object.keys(CFG.DIFF).includes(d.diff)) d.diff = 'normal'; if (!['auto', 'low', 'mid', 'high', 'max'].includes(d.gfx)) d.gfx = 'auto';
    if (d.sbGoal !== 'free') d.sbGoal = 'map'; if (!SB_SKY.includes(d.sbSky)) d.sbSky = 'map'; if (!SB_PACE.includes(d.sbPace)) d.sbPace = 1; if (!SB_SIZE.includes(d.sbProt)) d.sbProt = 1; if (!SB_SIZE.includes(d.sbPol)) d.sbPol = 1; if (!OP_SIZE.includes(d.opSize)) d.opSize = 32;
    nums(s.best, SAVE.best); SAVE.rate = rateIn(s.rate); if (Number.isInteger(g.lv)) SAVE.gq.lv = g.lv; nums(g.badN, SAVE.gq.badN); } catch (e) {}
  LANG = SAVE.opt.lang;
}
function storeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }
