/* ==========================================================================
   4b. 行動模式（Operation）——規則參照 Battlefield 1 的 Operations
   一個行動＝三個戰場、若干個防區（每張地圖各有一個行動，見 OPS）。守方逐區防守；攻方有三波進攻，每波有固定兵力（倒下一人扣一點）。
   兵力用完或防區限時到了，這一波就失敗，下一波在同一個防區再攻。防區全失＝攻方勝；三波都擋住＝守方勝。
   哪一方進攻寫在各行動的 att：這個檔案的五個行動，理大、中大、尖沙咀是警方，立法會、港島是抗爭者；其餘十四個在 23_ops.js。
   每個防區可以用 veh 另列停車的位置；行動寫了 park: 1 的，沒有 veh 的防區在出生位置附近自動找。寫了 natday: 1 的，路線兩旁掛國慶的旗和橫額（見 24_scenes.js）。
   AI 沿用佔領模式的那一套：每個據點有自己的「目標情境」（流場、來路、中心點），
   輪到某個單位思考之前，先把他負責的那個據點綁到 GS.D.cp／GS.F.cp／GS.route 這些全域上（opBind）。
   ========================================================================== */
const OP_SCORE = { cap: 500, def: 300, sector: 1000, assist: 100, ko: 100, head: 25, wreck: 200, done: 2000, win: 3000 };
const OPS = {};
OPS.polyu = {
  map: 'polyu', att: 'pol', waves: 3, mood0: 'op0', len: '25 至 40',
  size: { 32: { per: 16, tickets: 199, bonus: 18, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 275, bonus: 38, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 304, bonus: 76, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '理大圍城', en: 'THE SIEGE OF POLYU', enS: 'the Siege of PolyU', subZh: '一橋之隔', subEn: 'Across the Span', whenZh: '香港 · 2019 年 11 月 17 至 29 日', whenEn: 'Hong Kong · November 17–29, 2019',
  bf: [
    { zh: '紅磡天橋', en: 'The Footbridge', whenZh: '2019 年 11 月 17 日 · 入夜', whenEn: 'November 17, 2019 · Evening' },
    { zh: '紅磚校園', en: 'The Red-Brick Campus', whenZh: '2019 年 11 月 18 日 · 午夜', whenEn: 'November 18, 2019 · Midnight',
      txZh: ['這間大學本來是上課、考試、舉行畢業禮的地方。', '短短幾個小時，熟悉的紅磚長廊已經面目全非。', '午夜過去，整個城市仍在注視。', '校園內，每過一小時，不安就多一分。'],
      txEn: ['The university was once a place of lectures, examinations and graduation ceremonies.', 'Within hours, its familiar red-brick corridors had become almost unrecognizable.', 'As midnight passed, the city continued to watch.', 'Inside the campus, uncertainty grew with every passing hour.'] },
    { zh: '漫漫長夜', en: 'The Long Night', whenZh: '2019 年 11 月 18 日 · 黎明前', whenEn: 'November 18, 2019 · Before Dawn',
      txZh: ['天快亮了。', '留下來的人，已經一整夜沒有合眼。'], txEn: ['Dawn was near.', 'Those who remained had not slept all night.'] } ],
  /* 防區：o＝據點 [x, z, 半徑, 中文名, 英文名, 佔領秒數]；att／def＝雙方在這一區的出生位置（有兩個據點時，第一個出生位置配 A，第二個配 B）；veh＝這一區開始時車停在哪裡 */
  S: [
    { bf: 0, zh: '夜幕降臨', en: 'Nightfall', o: [[165, 584, 16, '覺士道口', 'Cox\'s Road junction', 12], [440, 892, 16, '加連威老道口', 'Granville Road junction', 12]], att: [[70, 589], [425, 985]], def: [[270, 581], [470, 800]],
      veh: [['armour', 412, 1052, 80], ['cannon', 416, 1034, 80], ['van', 52, 590, 0], ['taxi', 576, 656, 146], ['minibus', 592, 664, 146]] },
    { bf: 0, zh: '箭在弦上', en: 'Drawn Bows', o: [[345, 579, 15, '槍會山', 'Gun Club Hill', 14], [499, 732, 16, '漆咸道南', 'Chatham Road South', 16]], att: [[255, 581], [464, 832]], def: [[440, 585], [542, 632]] },
    { bf: 0, zh: '兩路合圍', en: 'The Noose Tightens', o: [[524, 620, 16, '柯士甸道口', 'Austin Road junction', 14], [638, 792, 13, '科學館道', 'Science Museum Road', 16]], att: [[430, 584], [690, 852]], def: [[580, 590], [626, 715]] },
    { bf: 0, zh: '烈焰天橋', en: 'The Burning Bridge', o: [[754, 707, 12, '暢運道天橋', 'Cheong Wan Road flyover', 10], [663, 615, 13, '正門', 'Main entrance', 12]], att: [[660, 692], [618, 660]], def: [[758, 636], [700, 572]] },
    { bf: 1, zh: '中央平台', en: 'Central Podium', o: [[766, 569, 26, '中央平台', 'Central podium', 30]], att: [[660, 618], [772, 647]], def: [[740, 510], [825, 542]] },
    { bf: 1, zh: '無眠之夜', en: 'Sleepless Night', o: [[760, 465, 14, '創新樓旁', 'By the Innovation Tower', 28], [870, 455, 14, '綜藝館外', 'Outside the Auditorium', 28]], att: [[750, 530], [830, 532]], def: [[786, 410], [888, 382]] },
    { bf: 2, zh: '黎明之前', en: 'Before Dawn', o: [[802, 276, 15, 'Z 座', 'Block Z', 36]], att: [[832, 350], [845, 360]], def: [[816, 198], [856, 216]] },
    { bf: 2, zh: '最後鐘聲', en: 'The Last Bell', o: [[900, 200, 18, '漆咸道北天橋底', 'Under the Chatham Road North flyovers', 34]], att: [[845, 300], [860, 250]], def: [[940, 125], [1010, 150]] } ],
  introZh: ['二〇一九年十一月，香港的動盪已持續五個月。', '最初是反對一條引渡條例，後來演變成一場要求政治改革和問責的運動。', '十一月十七日入夜，衝突來到香港理工大學。', '在維多利亞港的燈火前，連接校園與紅磡站的行人天橋陷入火海。', '數百人留在校園內。校園外，家人焦急地等候子女的消息。', '圍城，開始了。'],
  introEn: ['By November 2019, Hong Kong had endured five months of escalating unrest.', 'What began as opposition to an extradition bill had developed into a wider movement demanding political reform and accountability.', 'On the evening of November 17, the confrontation reached Hong Kong Polytechnic University.', 'Against the illuminated skyline of Victoria Harbour, flames engulfed a footbridge connecting the university and Hung Hom Station.', 'Hundreds remained inside the campus. Outside, families waited desperately for news of their children.', 'The siege had begun.'],
  monoZh: { prot: '「以前每天上學，都會走過這條橋。那時候我從沒想過，有一天，整個香港都會望着這裡。」', pol: '「你們都沒有做錯！今天我們要奪回這間大學，拘捕所有亂港分子！」' },
  monoEn: { prot: '“I used to cross this bridge every day on my way to class. I never imagined that one day, all of Hong Kong would be watching.”', pol: '“We received orders to report to Hung Hom. Nobody said much in the van. We all knew it was going to be a long night.”' },
  end: {
    A: { zh: '天橋仍在', en: 'The Bridge Still Stands', txZh: ['天將破曉，天橋仍在爭持之中。', '眼前的衝突暫時平息。', '但令數以千計的人走上街頭的政治問題，依然沒有答案。'], txEn: ['As morning approached, the bridge remained contested.', 'The immediate confrontation had subsided, but the political questions that brought thousands onto the streets remained unanswered.'] },
    B: { zh: '紅磚之後', en: 'Behind the Red Bricks', txZh: ['校園仍然不在當局掌控之中。', '圍牆外，家人、記者和市民繼續等待。', '沒有人知道，這種不安會持續多久。'], txEn: ['The campus remained beyond the authorities\' control.', 'Outside its walls, families, journalists and citizens continued to wait.', 'Nobody knew how long the uncertainty would last.'] },
    C: { zh: '直到天明', en: 'Until the Morning', txZh: ['第一線晨光照到維多利亞港。', '留在校內的人，望着一間幾乎認不出的大學。', '他們撐過了這一夜。明天會怎樣，沒有人說得準。'], txEn: ['When the first light appeared over Victoria Harbour, those who remained inside looked upon a university they could barely recognize.', 'They had endured the night. What tomorrow would bring, nobody could say.'] },
    D: { zh: '沉默校園', en: 'The Silent Campus', txZh: ['衝突結束了。', '街道逐步重開，人群散去。', '但隨之而來的寂靜，抹不掉那幾個十一月夜晚的記憶。'], txEn: ['The confrontation had ended. The streets gradually reopened, and the crowds dispersed.', 'Yet the silence that followed could not erase the memories of those November nights.'] } },
  epiZh: ['二〇一九年十一月二十九日，警方撤離香港理工大學，校園的封鎖線解除。', '這場圍城，成為二〇一九年香港抗爭運動中最具代表性的事件之一。', '對許多親歷其中的人來說，這段記憶遠遠不止那十二天。'],
  epiEn: ['On November 29, 2019, police withdrew from Hong Kong Polytechnic University, bringing the campus cordon to an end.', 'The siege became one of the defining episodes of the 2019 Hong Kong protest movement.', 'For many who experienced it, the memories would last far beyond those twelve days.'],
  /* 天橋大火（第一戰場的場景事件，按時間自動推進，與玩家的行動無關）：各階段開始的秒數 */
  fireAt: [0, 110, 210, 480, 640], fireX: [844, 924, 10]
};
/* ---------- 七一立法會：抗爭者進攻。由中環的遮打花園和滙豐門口開始，經美國銀行中心走到金鐘，再由添美道打進議事廳 ---------- */
OPS.tamar = {
  map: 'tamar', att: 'prot', waves: 3, mood0: 'sum', len: '10 至 20',
  size: { 32: { per: 16, tickets: 51, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 137, bonus: 25, ot: 60, dur: 600, cap: 0.75 }, 128: { per: 64, tickets: 474, bonus: 50, ot: 75, dur: 720, cap: 0.75 } },
  score: OP_SCORE,
  zh: '七一立法會', en: 'THE STORMING OF LEGCO', enS: 'the Storming of LegCo', subZh: '玻璃之後', subEn: 'Behind the Glass', whenZh: '香港 · 2019 年 7 月 1 日', whenEn: 'Hong Kong · July 1, 2019',
  bf: [
    { zh: '中環', en: 'Central', whenZh: '2019 年 7 月 1 日 · 下午', whenEn: 'July 1, 2019 · Afternoon', mood: ['sum', 'sum2', 900] },
    { zh: '示威區', en: 'The Protest Zone', whenZh: '2019 年 7 月 1 日 · 入黑', whenEn: 'July 1, 2019 · Nightfall', mood: ['polyu', 'tamar', 420],
      txZh: ['從下午開始，鐵籠車一次又一次撞向玻璃門。', '有人站在門前勸阻，有人說已經沒有退路。', '天色暗下來，玻璃上的裂紋愈來愈長。'],
      txEn: ['Since the afternoon, a metal cart had been rammed into the glass doors again and again.', 'Some stood in front of the doors and pleaded for restraint. Others said there was no way back.', 'As the light faded, the cracks in the glass grew longer.'] },
    { zh: '議事廳', en: 'The Chamber', whenZh: '2019 年 7 月 1 日 · 晚上九時', whenEn: 'July 1, 2019 · 9 p.m.', mood: ['tamar', 'op1', 600],
      txZh: ['晚上九時左右，最後一道閘被撬開。', '大樓裡的燈還亮着。', '走廊的盡頭，就是議事廳。'], txEn: ['At about nine in the evening, the last shutter was forced open.', 'The lights inside were still on.', 'At the end of the corridor lay the Chamber.'] } ],
  S: [
    { bf: 0, zh: '遮打花園', en: 'Chater Garden', o: [[380, 862, 15, '遮打花園', 'Chater Garden', 14], [247, 828, 14, '滙豐門口', 'the HSBC entrance', 14]], att: [[374, 772], [262, 744]], def: [[505, 948], [296, 940]],
      veh: [['taxi', 434, 728, -125], ['minibus', 330, 734, -45], ['van', 456, 924, 135], ['armour', 314, 930, 45]] },
    { bf: 0, zh: '美利道', en: 'Murray Road', o: [[500, 864, 15, '美利道路口', 'Murray Road junction', 14]], att: [[395, 865], [405, 851]], def: [[639, 863], [629, 877]] },
    { bf: 0, zh: '美國銀行中心', en: 'Bank of America Tower', o: [[665, 850, 16, '美國銀行中心', 'Bank of America Tower', 16]], att: [[505, 845], [500, 860]], def: [[800, 880], [815, 890]],
      veh: [['taxi', 518, 850, -45], ['minibus', 530, 856, -35], ['van', 788, 874, -45], ['armour', 776, 868, -45]] },
    { bf: 0, zh: '夏慤道', en: 'Harcourt Road', o: [[805, 897, 15, '夏慤道', 'Harcourt Road', 14]], att: [[709, 873], [693, 879]], def: [[941, 889], [947, 905]] },
    { bf: 1, zh: '添美道', en: 'Tim Mei Avenue', o: [[977, 876, 12, '添美道', 'Tim Mei Avenue', 12], [911, 872, 13, '政總東翼前地', 'East Wing forecourt', 12]], att: [[968, 918], [914, 920]], def: [[986, 816], [896, 820]],
      veh: [['taxi', 870, 948, 190], ['taxi', 840, 936, 200], ['minibus', 970, 954, 185], ['van', 1022, 690, 100], ['van', 1046, 800, 20], ['van', 1000, 672, 0]] },
    { bf: 1, zh: '玻璃門', en: 'The Glass Doors', o: [[940, 821, 11, '大堂', 'Main lobby', 34]], att: [[958, 852], [930, 860]], def: [[906, 804], [980, 752]] },
    { bf: 2, zh: '主席台前', en: 'Before the Rostrum', o: [[924, 773, 17, '議事廳', 'The Chamber', 30]], att: [[908, 806], [940, 822]], def: [[940, 730], [937, 712]] } ],
  introZh: ['二〇一九年七月一日，香港主權移交二十二周年。', '反對修訂《逃犯條例》的運動已經持續了三個星期。六月的兩次大遊行之後，條例只是暫緩，沒有撤回。', '這一天的遊行，終點改在中環的遮打道。隊伍還在路上，另一批人已經聚集在立法會外。', '這個行動由中環開始：遮打花園、滙豐門口、夏慤道，然後是添美道。', '下午一時半左右，有人推着鐵籠車，撞向立法會的玻璃門。', '門後是警察。門前是一群戴着黃色頭盔的年輕人。', '這一夜，成了整場運動的分水嶺。'],
  introEn: ['July 1, 2019: the twenty-second anniversary of Hong Kong\'s handover.', 'The movement against the extradition bill was three weeks old. After two huge marches in June, the bill had been suspended — not withdrawn.', 'That day the annual march was to end on Chater Road in Central. While it was still on the road, another crowd had gathered outside the Legislative Council.', 'This operation starts in Central: Chater Garden, the HSBC entrance, Harcourt Road, and then Tim Mei Avenue.', 'At about half past one, a metal cart was rammed into the council\'s glass doors.', 'Behind the doors stood the police. In front of them, young people in yellow helmets.', 'The night that followed became the watershed of the whole movement.'],
  monoZh: { prot: '「上街的人一次比一次多，他們還是當我們不存在。我不知道進去之後會怎樣，只知道不能再甚麼都不做。」', pol: '「上面叫我們守住這道門。玻璃外面的人，有些看上去比我的孩子還小。」' },
  monoEn: { prot: '“More of us marched each time, and still they acted as if we were not there. I don\'t know what happens once we are inside. I only know we can\'t keep doing nothing.”', pol: '“Our orders were to hold these doors. Some of the faces on the other side of the glass looked younger than my own kids.”' },
  end: {
    A: { zh: '馬路之上', en: 'On the Road', txZh: ['入夜之後，人群仍然留在中環的馬路上。', '立法會的玻璃門完好無缺。', '但條例沒有撤回，問題也沒有消失。'], txEn: ['After dark, the crowd was still on the roads of Central.', 'The glass doors of the Legislative Council were intact.', 'But the bill had not been withdrawn, and the questions had not gone away.'] },
    B: { zh: '門外', en: 'Outside the Doors', txZh: ['玻璃裂了，門始終沒有打開。', '午夜過後，警方開始清場，人群向金鐘道散去。', '沒有人知道，下一次會在哪裡。'], txEn: ['The glass cracked, but the doors never opened.', 'After midnight the police began to clear the area, and the crowd melted away toward Queensway.', 'Nobody knew where the next time would be.'] },
    C: { zh: '一步之遙', en: 'One Step Short', txZh: ['他們走進了大樓，卻始終沒有佔領議事廳。', '午夜過後，警方重新控制整座大樓。', '第二天，全世界都看到了那些碎玻璃。'], txEn: ['They got into the building, but never took the Chamber.', 'After midnight the police were back in control of the whole complex.', 'The next day, the whole world saw the broken glass.'] },
    D: { zh: '議事廳的三小時', en: 'Three Hours in the Chamber', txZh: ['議事廳被佔領了。', '有人塗黑了區徽，有人在主席台前讀出宣言。', '午夜之前，他們決定一起離開，不留下任何一個人。'], txEn: ['The Chamber had been taken.', 'Someone blacked out the emblem. Someone read out a declaration in front of the rostrum.', 'Before midnight they decided to leave together — and to leave no one behind.'] } },
  epiZh: ['二〇一九年七月一日晚上約九時，示威者進入立法會綜合大樓，佔領議事廳約三小時。', '午夜過後，警方清場。那時大樓內已經沒有人。', '同年九月，政府宣佈撤回條例草案。運動並沒有因此結束。'],
  epiEn: ['At about 9 p.m. on July 1, 2019, protesters entered the Legislative Council Complex and held the Chamber for about three hours.', 'Police moved in after midnight. By then the building was empty.', 'That September the government announced that the bill would be withdrawn. The movement did not end there.']
};
/* ---------- 尖沙咀：警方由警署出發，沿彌敦道向南推進 ---------- */
OPS.tst = {
  map: 'tst', att: 'pol', waves: 3, mood0: 'tst', len: '20 至 35',
  size: { 32: { per: 16, tickets: 137, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 199, bonus: 33, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 335, bonus: 66, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '九龍大遊行', en: 'THE KOWLOON MARCH', enS: 'the Kowloon March', subZh: '藍色的水', subEn: 'Blue Water', whenZh: '香港 · 2019 年 10 月 20 日', whenEn: 'Hong Kong · October 20, 2019',
  bf: [
    { zh: '警署外', en: 'Outside the Station', whenZh: '2019 年 10 月 20 日 · 下午', whenEn: 'October 20, 2019 · Afternoon', mood: ['tst', 'tst', 1] },
    { zh: '清真寺', en: 'The Mosque', whenZh: '2019 年 10 月 20 日 · 下午四時', whenEn: 'October 20, 2019 · 4 p.m.', mood: ['tst', 'polyu', 900],
      txZh: ['水炮車在彌敦道上來回行駛。', '清真寺門外站着幾個人。', '附近沒有示威者。'], txEn: ['The water cannon truck drove up and down Nathan Road.', 'A few people were standing outside the mosque.', 'There were no protesters nearby.'] },
    { zh: '尖沙咀', en: 'Tsim Sha Tsui', whenZh: '2019 年 10 月 20 日 · 入夜', whenEn: 'October 20, 2019 · Nightfall', mood: ['polyu', 'op0n', 420],
      txZh: ['藍色的水順着石階，流到行人路上。', '天黑之前，街坊帶着水桶和抹布來了。'], txEn: ['Blue water ran down the steps and onto the pavement.', 'Before dark, people from the neighbourhood arrived with buckets and cloths.'] } ],
  S: [
    { bf: 0, zh: '警署閘外', en: 'The Station Gate', o: [[431, 100, 14, '山林道路口', 'Hillwood Road junction', 16]], att: [[344, 68], [370, 44]], def: [[434, 165], [436, 185]] },
    { bf: 0, zh: '公園外', en: 'By the Park', o: [[437, 215, 13, '彌敦道北段', 'Nathan Road (north)', 24]], att: [[431, 120], [432, 140]], def: [[440, 268], [500, 238]] },
    { bf: 1, zh: '金巴利道口', en: 'Kimberley Road', o: [[444, 337, 13, '金巴利道路口', 'Kimberley Road junction', 20]], att: [[438, 240], [440, 262]], def: [[449, 400], [500, 336]] },
    { bf: 1, zh: '水炮車', en: 'The Water Cannon', o: [[450, 446, 13, '加連威老道路口', 'Granville Road junction', 26]], att: [[445, 352], [446, 372]], def: [[453, 505], [500, 440]] },
    { bf: 1, zh: '藍色石階', en: 'The Blue Steps', o: [[457, 534, 13, '金馬倫道路口', 'Cameron Road junction', 34]], att: [[450, 452], [452, 470]], def: [[456, 590], [510, 532]] },
    { bf: 2, zh: '海防道口', en: 'Haiphong Road', o: [[372, 600, 12, '海防道', 'Haiphong Road', 16], [540, 588, 12, '堪富利士道', 'Humphreys Avenue', 16]], att: [[451, 593], [465, 581]], def: [[353, 693], [575, 621]] },
    { bf: 2, zh: '北京道口', en: 'Peking Road', o: [[472, 781, 16, '北京道路口', 'Peking Road junction', 26]], att: [[466, 690], [468, 705]], def: [[478, 840], [420, 790]] },
    { bf: 2, zh: '梳士巴利道', en: 'Salisbury Road', o: [[470, 982, 16, '半島酒店對開', 'outside the Peninsula', 22]], att: [[470, 845], [476, 862]], def: [[338, 988], [324, 984]] },
    { bf: 2, zh: '文化中心外', en: 'The Cultural Centre', o: [[283, 1005, 15, '文化中心外', 'outside the Cultural Centre', 22]], att: [[359, 991], [349, 977]], def: [[183, 1031], [201, 1033]] },
    { bf: 2, zh: '鐘樓', en: 'The Clock Tower', o: [[200, 1086, 18, '鐘樓廣場', 'the Clock Tower plaza', 30]], att: [[179, 1039], [197, 1035]], def: [[96, 1026], [98, 1012]],
      veh: [['minibus', 92, 1000, -40], ['van', 380, 982, -135], ['armour', 394, 980, -135], ['cannon', 349, 1013, -135]] } ],
  introZh: ['二〇一九年十月二十日，星期日。', '半個月前，政府引用緊急法，禁止市民在集會中蒙面。', '這一天的九龍遊行沒有獲得批准，仍然有大批市民由尖沙咀出發。', '下午，有人向尖沙咀警署投擲汽油彈，警署內發射催淚彈還擊。', '水炮車開上了彌敦道。', '這條路上有商場、酒店、公園，還有一座清真寺。'],
  introEn: ['Sunday, October 20, 2019.', 'Two weeks earlier, the government had invoked emergency powers to ban face masks at public gatherings.', 'The Kowloon march that day had no police approval. Large crowds set out from Tsim Sha Tsui all the same.', 'In the afternoon Molotov cocktails were thrown at Tsim Sha Tsui Police Station, and tear gas was fired back from inside.', 'The water cannon truck rolled out onto Nathan Road.', 'On that road there are malls, hotels, a park — and a mosque.'],
  monoZh: { prot: '「他們說戴口罩犯法。那麼今天，整條彌敦道都是犯人。」', pol: '「在車上只聽到一句指示：向南推進，清理路面。彌敦道很長，沒有人告訴我們要走到哪裡才算完。」' },
  monoEn: { prot: '“They say wearing a mask is a crime. Then today the whole of Nathan Road is full of criminals.”', pol: '“In the truck we heard only one order: push south, clear the road. Nathan Road is long. Nobody told us where it would end.”' },
  end: {
    A: { zh: '警署外的火', en: 'Fire at the Gate', txZh: ['入夜之後，警署外的路面仍然滿是磚塊和火堆。', '水炮車沒有駛出多遠。', '遊行早已結束，人群卻沒有散去。'], txEn: ['After dark, the road outside the station was still strewn with bricks and fires.', 'The water cannon truck had not got far.', 'The march was long over, yet the crowd had not gone home.'] },
    B: { zh: '清真寺以北', en: 'North of the Mosque', txZh: ['防線停在清真寺以北。', '藍色的水沒有落到石階上。', '這一晚，街坊不用提着水桶出門。'], txEn: ['The line held north of the mosque.', 'No blue water fell on its steps.', 'That night, nobody in the neighbourhood had to go out with a bucket.'] },
    C: { zh: '彌敦道的盡頭', en: 'The End of Nathan Road', txZh: ['警方越過了清真寺，卻始終清不完尖沙咀的街口。', '人群散入四面八方的橫街，又在別處聚集。', '像水一樣。'], txEn: ['The police pushed on past the mosque, but could never quite clear the junctions of Tsim Sha Tsui.', 'The crowd slipped away down the side streets and gathered again somewhere else.', 'Like water.'] },
    D: { zh: '清場', en: 'Cleared', txZh: ['彌敦道重新通車。', '路面上的藍色水漬，過了很多天才褪去。', '這一天被記住的，不是清場的經過，而是清真寺門前的那一幕。'], txEn: ['Nathan Road reopened to traffic.', 'The blue stains on the road took many days to fade.', 'What people remembered of that day was not the clearance, but what happened at the mosque gate.'] } },
  epiZh: ['二〇一九年十月二十日下午四時左右，水炮車向九龍清真寺門外噴射藍色水劑。目擊者說，當時附近沒有示威者。', '當晚，市民自發到場清洗石階和大閘。', '翌日，政府就事件向清真寺致歉。'],
  epiEn: ['At about 4 p.m. on October 20, 2019, a police water cannon sprayed blue-dyed water at the entrance of Kowloon Mosque. Witnesses said there were no protesters nearby.', 'That evening, members of the public came to wash the steps and the gates.', 'The next day, the government apologised to the mosque.']
};
/* ---------- 中大：警方越過二號橋，由運動場一路推進到大學站 ---------- */
OPS.cuhk = {
  map: 'cuhk', att: 'pol', waves: 3, mood0: 'cuhk', len: '20 至 35',
  /* cap：64 人時每個據點的佔領時間乘這個數。佔領要圈內的攻方比守方多；人數加倍之後，圈內誰多誰少穩定得多，運動場那個大圈會僵持到攻方兵力耗盡 */
  size: { 32: { per: 16, tickets: 160, bonus: 18, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 315, bonus: 48, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 481, bonus: 96, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '中大保衛戰', en: 'THE BATTLE OF CUHK', enS: 'the Battle of CUHK', subZh: '二號橋', subEn: 'No. 2 Bridge', whenZh: '香港 · 2019 年 11 月 11 至 15 日', whenEn: 'Hong Kong · November 11–15, 2019',
  bf: [
    { zh: '二號橋', en: 'No. 2 Bridge', whenZh: '2019 年 11 月 12 日 · 下午', whenEn: 'November 12, 2019 · Afternoon', mood: ['cuhk', 'cuhk', 1] },
    { zh: '夏鼎基運動場', en: 'The Sports Field', whenZh: '2019 年 11 月 12 日 · 下午三時', whenEn: 'November 12, 2019 · 3 p.m.', mood: ['cuhk', 'polyu', 600],
      txZh: ['下午三時許，警方越過二號橋，進入校園。', '催淚彈一枚接一枚，落在運動場的草地和跑道上。', '這裡平日是上體育課的地方。'],
      txEn: ['Shortly after three in the afternoon, the police crossed No. 2 Bridge and entered the campus.', 'Tear gas canisters landed, one after another, on the grass and the running track.', 'On any other day, this was where PE classes were held.'] },
    { zh: '山城之夜', en: 'Night on the Hill', whenZh: '2019 年 11 月 12 日 · 入夜', whenEn: 'November 12, 2019 · After Dark', mood: ['polyu', 'op1', 360],
      txZh: ['天黑之後，催淚煙仍然沒有散。', '有人到橋頭調停，談判沒有結果。', '校園裡的人，開始築起更多路障。'], txEn: ['After dark the tear gas still hung in the air.', 'An attempt at mediation by the bridge came to nothing.', 'Inside the campus, more barricades went up.'] } ],
  S: [
    { bf: 0, zh: '橋東', en: 'The East End', o: [[652, 96, 11, '二號橋東端', 'No. 2 Bridge, east end', 14]], att: [[673, 135, 3.5], [679, 62, 3.2], [671, 155, 3.5]], def: [[588, 104, 4], [566, 106.5, 4]] },
    { bf: 0, zh: '橋頭', en: 'The Bridgehead', o: [[550, 110, 13, '二號橋西端', 'No. 2 Bridge, west end', 18]], att: [[610, 101, 4], [625, 99.3, 4]], def: [[554, 168], [534, 44]] },
    { bf: 1, zh: '夏鼎基', en: 'The Sports Field', o: [[460, 239, 26, '夏鼎基運動場', 'Haddon-Cave Sports Field', 56]], att: [[552, 196], [468, 150]], def: [[400, 286], [446, 322]] },
    { bf: 1, zh: '崇基', en: 'Chung Chi', o: [[462, 364, 13, '大學道', 'University Avenue', 16], [492, 428, 13, '車站路口', 'Station Road junction', 16]], att: [[463, 259], [493, 323]], def: [[427, 495], [393, 533]] },
    { bf: 2, zh: '未圓湖', en: 'The Lake', o: [[352, 572, 14, '池旁路口', 'Pond Crescent junction', 36]], att: [[430, 494], [414, 512]], def: [[312, 620], [298, 644]] },
    { bf: 2, zh: '車站路', en: 'Station Road', o: [[272, 668, 14, '車站路', 'Station Road', 34]], att: [[341, 591], [355, 581]], def: [[231, 791], [221, 777]] },
    { bf: 2, zh: '大學站', en: 'University Station', o: [[230, 790, 18, '民主女神像', 'Goddess of Democracy', 34]], att: [[284, 672], [272, 700]], def: [[228, 842], [258, 836]] } ],
  introZh: ['二〇一九年十一月。香港的抗爭已經持續了五個月。', '十一月十一日，示威者發起「三罷」：罷工、罷課、罷市，並堵塞交通。', '香港中文大學的二號橋，橫跨吐露港公路和東鐵綫。', '警方指有人從橋上向公路投擲雜物；學生說，警察不應該進入校園。', '十一月十二日下午，催淚彈落入校園。', '一道橋，成了兩邊的界線。'],
  introEn: ['November 2019. Hong Kong\'s protests were in their fifth month.', 'On November 11, protesters called a city-wide strike and set out to block the roads and railways.', 'No. 2 Bridge, at the edge of the Chinese University, crosses the Tolo Highway and the East Rail line.', 'The police said objects were being thrown from the bridge onto the road below. Students said the police had no business on campus.', 'On the afternoon of November 12, tear gas fell inside the university.', 'A single bridge had become the line between the two sides.'],
  monoZh: { prot: '「我在這裡讀了三年書。跑道、宿舍、上山的校巴站，全都認得。今天第一次覺得，這個地方要靠我們來守。」', pol: '「指示很簡單：守住橋，不讓人向公路擲東西。後來從橋那邊飛過來的，不再只是雜物。」' },
  monoEn: { prot: '“I have studied here for three years. I know the track, the hostels, the bus stop up the hill. Today is the first time this place has needed us to defend it.”', pol: '“The order was simple: hold the bridge, stop anything being thrown onto the highway. Then what came flying from the other end was no longer just rubbish.”' },
  end: {
    A: { zh: '橋還在', en: 'The Bridge Holds', txZh: ['直到深夜，警方仍然沒有越過二號橋。', '橋的兩端，各自築起防線。', '吐露港公路上，一輛車也沒有。'], txEn: ['Late into the night, the police had still not crossed No. 2 Bridge.', 'Each side built its own line at its own end.', 'On the Tolo Highway below, not a single car was moving.'] },
    B: { zh: '跑道上的催淚彈', en: 'Tear Gas on the Track', txZh: ['警方進入了校園，最後還是退回橋的另一邊。', '運動場上，滿地都是催淚彈殼。', '這一夜，很多校友帶着物資趕回母校。'], txEn: ['The police entered the campus, and in the end fell back across the bridge.', 'The sports field was littered with spent canisters.', 'That night, many alumni hurried back to their university with supplies.'] },
    C: { zh: '山城未眠', en: 'The Hill Stays Awake', txZh: ['防線一路向山下退，最後還是守住了。', '天亮的時候，校園仍然在留守的人手上。', '接下來的幾天會怎樣收場，沒有人知道。'], txEn: ['The line fell back down the hill, and in the end it held.', 'At daybreak the campus was still in the hands of those who had stayed.', 'How the next few days would end, nobody knew.'] },
    D: { zh: '靜下來的校園', en: 'A Campus Gone Quiet', txZh: ['校園被清空了。', '橋上的路障被拆走，公路重新通車。', '課室的燈，過了很久才再亮起。'], txEn: ['The campus had been emptied.', 'The barricades on the bridge were taken away and the highway reopened.', 'It was a long time before the classroom lights came on again.'] } },
  epiZh: ['二〇一九年十一月十二日，警方與示威者在二號橋一帶對峙至深夜，校園內外發射了大量催淚彈。', '其後數天，示威者留守校園；到十一月十五日，大部分人已經離開。', '兩天後，圍城在理工大學開始。'],
  epiEn: ['On November 12, 2019, police and protesters faced each other around No. 2 Bridge late into the night. Large volumes of tear gas were fired in and around the campus.', 'Protesters held the campus for several days; by November 15 most of them had left.', 'Two days later, the siege of the Polytechnic University began.']
};
/* ---------- 港島：抗爭者由維多利亞公園出發，沿海旁經金紫荊廣場，打到軍器廠街的警察總部。
   路線是為了遊戲而編排的，和當日遊行實際走過的路不同。 ---------- */
OPS.cwb = {
  map: 'cwb', att: 'prot', waves: 3, park: 1, natday: 1, mood0: 'cwb', len: '40 至 70',
  size: { 32: { per: 16, tickets: 146, bonus: 19, ot: 45, dur: 480, cap: 0.41 }, 64: { per: 32, tickets: 451, bonus: 34, ot: 60, dur: 600, cap: 0.41 }, 128: { per: 64, tickets: 1900, bonus: 68, ot: 75, dur: 720, cap: 0.41 } },
  score: OP_SCORE,
  zh: '十一國殤大遊行', en: 'THE OCTOBER 1 MOURNING MARCH', enS: 'the October 1 Mourning March', subZh: '維園出發', subEn: 'From Victoria Park', whenZh: '香港 · 2019 年 10 月 1 日', whenEn: 'Hong Kong · October 1, 2019',
  bf: [
    { zh: '銅鑼灣', en: 'Causeway Bay', whenZh: '維多利亞公園 · 下午', whenEn: 'Victoria Park · Afternoon', mood: ['cwb', 'cwb', 1] },
    { zh: '海旁', en: 'The Waterfront', whenZh: '避風塘至會議展覽中心 · 傍晚前', whenEn: 'Typhoon Shelter to the Convention Centre · Late afternoon', mood: ['cwb', 'sum2', 500],
      txZh: ['防線設在鵝頸橋，軒尼詩道走不通，人群轉向海旁。', '往年這一晚，人們會來海旁等看煙花。今年取消了。', '再往西，是早上升過旗的金紫荊廣場。'],
      txEn: ['The police line stood at Canal Road and Hennessy Road was closed off, so the crowd turned towards the water.', 'In other years people came here on this night to wait for the fireworks. This year they had been called off.', 'Further west lay Golden Bauhinia Square, where the flags had gone up that morning.'] },
    { zh: '灣仔', en: 'Wan Chai', whenZh: '告士打道、軒尼詩道至軍器廠街 · 黃昏', whenEn: 'Gloucester Road and Hennessy Road to Arsenal Street · Dusk', mood: ['sum2', 'op2b', 480],
      txZh: ['天色暗下來。公眾假期，三幢政府大樓的玻璃後面沒有燈。', '中午，修頓球場聚了幾百個穿黑衣的人；傍晚，走進球場的是穿制服的人。', '再過幾個街口，就是軍器廠街。'],
      txEn: ['The light was going. It was a public holiday, and nothing was lit behind the glass of the three government towers.', 'At noon several hundred people in black had gathered at Southorn Playground. By evening it was people in uniform who walked onto the pitch.', 'A few blocks further on was Arsenal Street.'] } ],
  S: [
    { bf: 0, zh: '中央圖書館', en: 'The Central Library', o: [[2330, 592, 18, '圖書館門前', 'the library forecourt', 12]], att: [[2250, 450], [2280, 470]], def: [[2190, 648], [2165, 662]],
      veh: [['taxi', 2390, 542, -135], ['minibus', 2403, 534, -135], ['van', 2183, 649, 45], ['armour', 2163, 656, 30], ['cannon', 2207, 607, 45]] },
    { bf: 0, zh: '高士威道', en: 'Causeway Road', o: [[2165, 620, 17, '高士威道', 'Causeway Road', 12]], att: [[2265, 592], [2283, 609]], def: [[2029, 662], [2049, 639]] },
    { bf: 0, zh: '怡和街', en: 'Yee Wo Street', o: [[2028, 655, 17, '圓形天橋底', 'under the circular footbridge', 12]], att: [[2192, 649], [2169, 662]], def: [[1852, 604], [1845, 623]] },
    { bf: 0, zh: '崇光門口', en: 'Outside SOGO', o: [[1820, 606, 18, '崇光門口', 'the SOGO entrance', 12]], att: [[1960, 640], [1972, 655]], def: [[1636, 636], [1618, 640]],
      veh: [['taxi', 1962, 642, 135], ['minibus', 1948, 634, 140], ['van', 1676, 618, 25], ['armour', 1692, 614, 20], ['cannon', 1716, 599, 25]] },
    { bf: 0, zh: '景隆街', en: 'Cannon Street', o: [[1757, 491, 15, '景隆街', 'Cannon Street', 12]], att: [[1809, 547], [1829, 525]], def: [[1765, 355], [1789, 365]] },
    { bf: 1, zh: '避風塘', en: 'The Typhoon Shelter', o: [[1790, 326, 18, '午炮海旁', 'the Noonday Gun waterfront', 12]], att: [[1935, 300], [1950, 290]], def: [[1655, 396], [1640, 402]],
      veh: [['taxi', 1925, 332, 160], ['minibus', 1940, 326, 175], ['van', 1668, 388, 40], ['armour', 1682, 382, 35], ['cannon', 1634, 416, 40]] },
    { bf: 1, zh: '灣仔交匯處', en: 'Wan Chai Interchange', o: [[1592, 345, 18, '灣仔交匯處', 'the Wan Chai Interchange', 12]], att: [[1691, 365], [1691, 383]], def: [[1455, 345], [1471, 339]] },
    { bf: 1, zh: '鴻興道', en: 'Hung Hing Road', o: [[1392, 341, 18, '鴻興道', 'Hung Hing Road', 12]], att: [[1497, 345], [1483, 335]], def: [[1253, 327], [1269, 321]] },
    { bf: 1, zh: '灣仔運動場外', en: 'Outside Wan Chai Sports Ground', o: [[1190, 320, 18, '運動場北面', 'north of the sports ground', 12]], att: [[1297, 321], [1289, 339]], def: [[1045, 321], [1053, 305]] },
    { bf: 1, zh: '灣仔碼頭', en: 'Wan Chai Ferry Pier', o: [[985, 304, 18, '碼頭門外', 'outside the pier', 12]], att: [[1140, 318], [1135, 335]], def: [[815, 340], [806, 325]] },
    { bf: 1, zh: '灣仔海旁', en: 'The Wan Chai Waterfront', o: [[848, 318, 17, '海濱長廊', 'the harbourfront promenade', 12]], att: [[949, 309], [959, 323]], def: [[769, 217], [763, 233]] },
    { bf: 1, zh: '金紫荊廣場', en: 'Golden Bauhinia Square', o: [[730, 140, 20, '金紫荊廣場', 'Golden Bauhinia Square', 15]], att: [[770, 300], [785, 310]], def: [[585, 105], [570, 115]],
      veh: [['taxi', 764, 284, 115], ['minibus', 778, 288, 135], ['van', 592, 120, 45], ['armour', 602, 130, 45], ['cannon', 561, 151, 45]] },
    { bf: 1, zh: '博覽道中', en: 'Expo Drive Central', o: [[755, 330, 17, '博覽道中', 'Expo Drive Central', 12]], att: [[755, 215], [763, 231]], def: [[753, 455], [773, 459]] },
    { bf: 2, zh: '菲林明道', en: 'Fleming Road', o: [[752, 500, 16, '菲林明道', 'Fleming Road', 12]], att: [[771, 403], [765, 387]], def: [[667, 609], [661, 593]] },
    { bf: 2, zh: '灣仔政府大樓', en: 'The Government Offices', o: [[592, 647, 18, '政府大樓花園', 'the Government Offices garden', 13]], att: [[770, 570], [785, 580]], def: [[412, 652], [404, 668]],
      veh: [['taxi', 755, 564, -135], ['minibus', 740, 570, -135], ['van', 424, 670, -5], ['armour', 438, 674, 5], ['cannon', 380, 666, -5]] },
    { bf: 2, zh: '柯布連道', en: "O'Brien Road", o: [[667, 771, 16, '柯布連道', "O'Brien Road", 12]], att: [[617, 689], [635, 689]], def: [[633, 889], [649, 883]] },
    { bf: 2, zh: '修頓球場', en: 'Southorn Playground', o: [[600, 897, 18, '軒尼詩道', 'Hennessy Road', 12]], att: [[664, 791], [714, 812]], def: [[445, 884], [452, 896]] },
    { bf: 2, zh: '駱克道', en: 'Lockhart Road', o: [[410, 811, 16, '駱克道', 'Lockhart Road', 12]], att: [[493, 869], [511, 863]], def: [[277, 783], [283, 805]] },
    { bf: 2, zh: '警察總部', en: 'Police Headquarters', o: [[220, 762, 18, '軍器廠街閘口', 'the Arsenal Street gate', 15]], att: [[366, 746], [385, 748]], def: [[90, 720], [75, 730]],
      veh: [['taxi', 355, 743, 180], ['minibus', 344, 742, 180], ['van', 108, 710, -45], ['armour', 120, 704, -80], ['cannon', 77, 679, -45]] } ],
  introZh: ['二〇一九年十月一日，星期二，公眾假期。', '早上，金紫荊廣場照常升旗，嘉賓留在會議展覽中心裡面看。', '港島的遊行沒有獲得批准。下午一時許，人群還是由銅鑼灣出發了。', '很多人穿黑衣，有人沿路撒下冥紙。他們說：沒有國慶，只有國殤。', '由圓形天橋底到崇光門外，由海旁到修頓球場，整條路都是人。', '路的盡頭，是軍器廠街的警察總部。'],
  introEn: ['October 1, 2019. A Tuesday, and a public holiday.', 'That morning the flags went up at Golden Bauhinia Square as usual. The guests watched from inside the Convention Centre.', 'The march on Hong Kong Island had been refused permission. A little after one in the afternoon, the crowd set out from Causeway Bay anyway.', 'Many wore black. Some scattered joss paper along the way. There is no National Day to celebrate, they said, only a day of mourning.', 'From the circular footbridge to the doors of SOGO, from the waterfront to Southorn Playground, there were people the whole way.', 'At the end of the road stands Police Headquarters on Arsenal Street.'],
  monoZh: { prot: '「由維園走到灣仔，平日坐電車不過十幾分鐘。由六月走到十月，這段路我們還未走完。」', pol: '「總部就在這條路的盡頭。上面說，人群不可以過軍器廠街。別人放假，我們由早上一直站到天黑。」' },
  monoEn: { prot: '“Victoria Park to Wan Chai is a quarter of an hour by tram. We have been walking it since June, and we still have not got to the end.”', pol: '“Headquarters is at the end of this road. The order was that the crowd does not cross Arsenal Street. Everyone else had the day off. We stood there from the morning until dark.”' },
  end: {
    A: { zh: '走不出銅鑼灣', en: 'No Further than Causeway Bay', txZh: ['隊伍沒有走出銅鑼灣。', '入夜之後，崇光門外的馬路重新通車，電車叮叮駛過，輾過一地冥紙。', '他們說，還會再來。'], txEn: ['The march never got out of Causeway Bay.', 'After dark the road outside SOGO reopened, and the trams went ringing by over a street covered in joss paper.', 'They said they would be back.'] },
    B: { zh: '海旁', en: 'At the Water\'s Edge', txZh: ['人群到了海旁，就再也走不過去。', '這一晚沒有煙花，維港上空只有催淚煙。', '金紫荊廣場上的旗，第二天早上照常升起。'], txEn: ['The crowd reached the waterfront and could go no further.', 'There were no fireworks that night. The only smoke over the harbour was tear gas.', 'The flags at Golden Bauhinia Square went up as usual the next morning.'] },
    C: { zh: '軍器廠街口', en: 'The Corner of Arsenal Street', txZh: ['他們走到了灣仔，卻始終過不了軍器廠街。', '警察總部的燈亮了一整晚。', '散去的人說：下次再來。'], txEn: ['They made it to Wan Chai, but never across Arsenal Street.', 'The lights of Police Headquarters burned all night.', 'As they drifted away, people said: next time.'] },
    D: { zh: '總部門外', en: 'Outside Headquarters', txZh: ['人群圍住了警察總部。', '閘外是標語、白花和冥紙，閘內的人整夜沒有出來。', '天亮之前，人群自己散去。'], txEn: ['The crowd surrounded Police Headquarters.', 'Outside the gates: slogans, white flowers and joss paper. Those inside did not come out all night.', 'Before dawn, the crowd left of its own accord.'] } },
  epiZh: ['二〇一九年十月一日，民間人權陣線申請的港島遊行不獲批准。四名民主派人士以個人名義帶頭，大批市民由銅鑼灣走到中環。', '同日，全港多區都有示威和衝突。在荃灣，一名中五學生胸口中槍，是這場運動中第一次有示威者被實彈擊中。', '遊戲的路線繞經海旁和金紫荊廣場，終點設在警察總部，是重新編排的，並不是當日遊行的實況。'],
  epiEn: ['On October 1, 2019, the march on Hong Kong Island that the Civil Human Rights Front had applied for was refused permission. Four pro-democracy figures led it in their own names, and a large crowd walked from Causeway Bay to Central.', 'There were protests and clashes in many districts that day. In Tsuen Wan, a Form Five student was shot in the chest — the first time in this movement that a protester was hit by a live round.', 'The route in this game goes round by the waterfront and Golden Bauhinia Square and ends at Police Headquarters. It was arranged for the game and is not an account of the march that day.']
};
/* 行動的先後次序（同選單的地圖次序）；OPDEF 指向目前選中的那一個 */
const OP_ORDER = MAP_LIST.map(q => q.id);
let OPDEF = OPS[OP_ORDER[0]];
/* 「行動一　玻璃之後」：編號就是地圖在選單裡的次序（data/index.js：按各圖取材的第一個日期排） */
const opSub = O => { const n = mapInfo(O.map).no; return L('行動' + cnNum(n) + '　' + O.subZh, 'Operation ' + pad2(n) + ' — ' + O.subEn); };
function opUse(id) { OPDEF = OPS[id] || OPS[OP_ORDER[0]]; return OPDEF; }
/* 這個行動實際開幾人局：個別行動有人數上限（max），選得再大也只開到上限 */
const opFit = n => Math.min(n, OPDEF.max || n);
/* 攻方、守方的稱呼（文字提示用）：zh／en 是整隊，mz／me 是隊裡的人，one 是一個人，cap／has 是簡報畫面的大字和跟着的動詞。北角的「警方」一邊是白衣人 */
const OP_NM = { pol: { zh: '警方', en: 'the police', En: 'The police', mz: '警員', me: 'Police', one: 'police officer', cap: 'HONG KONG POLICE FORCE', has: 'HAS', holds: 'HOLDS' },
  prot: { zh: '抗爭者', en: 'the protesters', En: 'The protesters', mz: '抗爭者', me: 'Protesters', one: 'protester', cap: 'HONG KONG PROTESTERS', has: 'HAVE', holds: 'HOLD' },
  gang: { zh: '白衣人', en: 'the white shirts', En: 'The white shirts', mz: '白衣人', me: 'White shirts', one: 'attacker', cap: 'THE WHITE SHIRTS', has: 'HAVE', holds: 'HOLD' } };
const opNM = s => OP_NM[OPDEF.x ? OPDEF.x[s] : s === 'pol' && OPDEF.gang ? 'gang' : s], opAN = () => opNM(OPDEF.att), opDN = () => opNM(other(OPDEF.att));
const opSpawn = S => { const o = {}; o[OPDEF.att] = S.att; o[other(OPDEF.att)] = S.def; return o; };
const ROMAN = Array.from({ length: 30 }, (_, i) => { let n = i + 1, s = ''; for (const [v, r] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return s; });

/* 開局：按地圖選出行動，建立行動的狀態，回傳這一局用的「地圖設計」（由該地圖的設計複製，出生點與佔領點之後逐區更換） */
function opDesign(M, opt) {
  opUse(M.id); const K = OPDEF.size[opFit(opt.size)], S0 = OPDEF.S[0];
  GS.op = { K, si: 0, bf: 0, wave: 0, tickets: K.tickets, tLeft: K.dur, ot: -1, otWhy: '', objs: [], focus: 0, card: null, cards: [], bfT: 0, t: 0, asgT: 0, moodT: 0, moodKey: '', pre: null, late: null, fireT: 0, fireSt: 0, fireZ: [], fireEm: 0, fireEm2: 0, end: '', score: 0, lostAt: [], spawnHold: false, gate: null, hop: 0, veh: null, tip: false, firePts: null, scorch: null };
  const q = S0.o[0];
  return Object.assign({}, M.design, { mode: 'op', attacker: OPDEF.att, spawn: opSpawn(S0), cp: { x: q[0], z: q[1], r: q[2], zh: q[3], en: q[4], up: q[6] } });
}
/* 把第 k 個據點的情境綁到全域（AI 與建造規則讀的是這些全域） */
function opBind(k) {
  const O = GS.op.objs, c = O[k] || O[0]; if (!c) return;
  GS.D.cp = c.cp; GS.cpY = c.y; GS.F.cp = c.F; GS.FV = c.FV; GS.FW = c.FW; GS.route = c.route; GS.routeD = c.routeD; GS.mid = c.mid; GS.att = c.own ? Math.max(1, c.att) : c.att; GS.def = c.def;          // 已經失守的據點：守方當作「有人入點」處理，全員入內奪回
}
/* 進入第 si 個防區。how：'start' 全新開始（重新部署所有人）｜'wave' 新一波在同一區再攻（同上）｜'advance' 戰線推進（沒有人被搬走：場上的人自己走去下一區，據點等玩家到了才開放，見 gateStart） */
function opSector(si, how) {
  const op = GS.op, S = OPDEF.S[si], D = GS.D, A = OPDEF.att, P = q => ({ x: q[0], z: q[1], up: q[3] });
  const moved = op.objs.length > 0 && si !== op.si; op.si = si; op.bf = S.bf; op.tLeft = op.K.dur; op.ot = -1; op.otWhy = ''; op.spawnHold = false; op.gate = null; op.hop = 0;
  const pre = op.pre && op.pre.si === si ? op.pre.jobs : null, flow = (k, goals) => { if (!pre) return buildFlow(goals); flowRun(pre[k], 0); return pre[k].D; };          // 上一區打的時候已經先建了一部分（見 opPre）
  D.spawn = opSpawn(S); GS.F[A] = flow(0, S.att.map(P)); GS.F[other(A)] = flow(1, S.def.map(P));
  const from = D.cp; if (S.veh) { if (how !== 'advance') vehPlace(S.veh); else if (op.veh !== S.veh) vehRebase(S.veh, from); op.veh = S.veh; }          // 這一區另有停車的位置：重新部署時車跟着基地搬；推進時場上的車不動，只改車位（見 vehRebase）
  const was = op.objs, late = how === 'advance' ? [] : null;          // 推進：行車流場留到之後幾步才建（見 opPreTick），未建好之前車照舊開往上一區的位置
  op.objs = S.o.map((q, i) => { const y = gridFloor(q[0], q[1], lvTop(q[6])), cp = { x: q[0], z: q[1], r: q[2], zh: q[3], en: q[4], up: q[6] }, F = flow(2 + i, [{ x: q[0], z: q[1], y }]);
    const route = sampleRoute(F, S.att[i % S.att.length]), routeD = sampleRoute(F, S.def[i % S.def.length]), drive = (side, lazy) => vehFlow(side, vehAims(cp, side === A ? route : routeD, side !== A), lazy), foe = other(GS.side), old = was[i] || was[0] || {};
    const c = { i, cp, y, capT: (q[5] || 14) * (op.K.cap || 1), own: 0, p: 0, att: 0, def: 0, F, FV: late ? old.FV || null : drive(foe), FW: !DLC.on ? null : late ? old.FW || null : drive(GS.side), route, routeD, mid: { x: q[0], z: q[1], y }, hot: 0 };
    if (late) for (const [k, side] of [['FV', foe], ['FW', GS.side]]) { if (k === 'FW' && !DLC.on) continue; const J = drive(side, true); if (J) late.push({ c, k, J }); else c[k] = null; } return c; });
  op.late = late;
  /* 全隊層面的 AI 狀態重設 */
  GS.rallyJob = { pol: null, prot: null }; GS.push = { pol: 0, prot: 0 }; GS.pushCd = { pol: rnd(6, 12), prot: rnd(8, 16) }; GS.noRally = { pol: 0, prot: 0 };
  GS.aiBarr = { pol: [], prot: [] };
  /* 換了防區：出生點拆掉，留在後面的工事不再佔建造名額（見 barrsRetire）。戰線推進的，新據點 150 米內的留下；連人一起重新部署到另一區的，全部清走。
     同一區的下一波：只拆出生點 */
  if (!moved) { for (const b of GS.barrs.slice()) if (b.type === 'rally') rmBarr(b); }
  else if (barrsRetire(how === 'advance' ? op.objs.map(c => c.cp) : []) && how === 'advance') logMsg(L('戰線移動：出生點要重新建；留在後面的工事不再佔建造名額，離得遠的已經清走', 'The line has moved: rally points must be rebuilt; what you built behind it no longer counts against your limits, and anything far back is gone'), 'warn');
  opBind(0); opAssign(true);
  if (!S.veh && OPDEF.park) { if (how !== 'advance') vehPlace(D.veh); vehFollow(how === 'advance' ? from : null); }          // 沒有另列停車位置的防區：在雙方的出生位置附近找車位
  if (how === 'advance') { for (const u of GS.units) if (!u.alive && u.side !== A && !u.dummy) u.respT = Math.min(u.respT, 3);           // 守方倒下的人馬上在新防線重新部署，趕得及在據點開放之前就位
    const pd = PL.alive ? opFar(PL) : 1e9; op.gate = gateStart(pd < 1e8 ? pd : hyp(from.x - D.cp.x, from.z - D.cp.z)); op.hop = hopStart(opFar); }
  if (how !== 'advance') {            // 重新部署：所有人回到這一區的出生位置，守方直接站到崗位上
    for (let i = GS.zones.length - 1; i >= 0; i--) if (!GS.zones[i].env) rmZone(i); GS.projs.length = 0;
    for (const u of GS.units) { if (u.dummy) continue; if (u.veh) leaveSeat(u); spawnUnit(u); }
    for (const u of GS.units) { if (u.side === A || u.dummy) continue; opBind(u.ai ? u.ai.oi : 0); const p = u.ai && u.ai.post ? u.ai.post : cpPoint(0.8), q = standNear(p.x, p.z, p.y, 1.6); if (!q) continue; u.x = q[0]; u.y = q[1]; u.z = q[2];            // 崗位是按格網選的，可能貼着牆或者剛好在橋邊外：放到旁邊站得下的位置
      const r = GS.route[Math.max(0, GS.route.length - 30)]; if (r) u.ang = Math.atan2(r.z - u.z, r.x - u.x); if (u.ai) { u.ai.lx = u.x; u.ai.lz = u.z; } if (u.isP) CAM.ang = u.ang; }
    opBind(0); }
  GS.tLeft = op.tLeft; GS.overtime = false; GS.otT = 0;
  const N = OPDEF.S[si + 1]; op.pre = N ? opPre(si + 1) : null; if (DLC.on) xSector(si, how);
}
/* 沿路離他負責的那個據點多少米（到不了＝1e9） */
function opFar(u) { const O = GS.op.objs, F = (O[u.ai ? u.ai.oi : GS.op.focus] || O[0]).F, n = nodeAt(u.x, u.z, u.y); return n >= 0 && F[n] < 1e8 ? F[n] * NAVC : 1e9; }
/* 戰線推進到下一區的那一刻要建四五個流場，畫面會頓一下。
   所以趁這一區還在打，把下一區的流場逐個先建好，每一步只做一兩毫秒：次序是攻方出生位置、守方出生位置、各個據點。 */
function opPre(si) { const S = OPDEF.S[si], P = q => ({ x: q[0], z: q[1], up: q[3] }); return { si, k: 0, jobs: [flowBegin(S.att.map(P)), flowBegin(S.def.map(P))].concat(S.o.map(q => flowBegin([{ x: q[0], z: q[1], y: gridFloor(q[0], q[1], lvTop(q[6])) }]))) }; }
function opPreTick() { const op = GS.op, L = op.late, p = op.pre;
  if (L && L.length) { if (flowRun(L[0].J, 1.5)) { L[0].c[L[0].k] = L[0].J.D; L.shift(); } }          // 先做這一區的行車流場，再做下一區的
  else if (p && p.k < p.jobs.length && flowRun(p.jobs[p.k], 1.5)) p.k++; }
/* 分派據點：一個防區有兩個據點時，雙方各分兩批。
   守方：永遠對半分（失了一個，原本那一半就去奪回）。攻方：兩個都未到手時對半分；拿下一個之後，四分之一留守，其餘去攻另一個。 */
function opAssign(force) {
  const O = GS.op.objs, two = O.length > 1, A = OPDEF.att;
  for (let u$i = 0, u$a = GS.units, u; (u = u$a[u$i]); u$i++) { const ai = u.ai; if (!ai) continue; let oi = 0;
    if (two) { if (u.side !== A || O[0].own === O[1].own) oi = u.id & 1; else { const open = O[0].own ? 1 : 0; oi = (u.id & 3) === 0 ? 1 - open : open; } }
    if (oi !== ai.oi || force) { ai.oi = oi; opBind(oi); ai.post = u.side !== A ? pickPost(u) : null; ai.hold = null; ai.path = null; ai.pathX = 1e9; } }
}
/* 加分。玩家得的分在準星下面列出來（見 gainAdd）；who＝這一項是對誰做的 */
function opScore(u, n, zh, en, who) { if (!u || u.dummy) return; u.score += n; if (u.isP) { GS.op.score += n; gainAdd(zh, en, n, who, !!who); } }
/* 攻方這一波已經沒有增援：倒下的人不再重新部署 */
function opNoSpawn(u) { const op = GS.op; return !!op && (op.spawnHold || (u.side === OPDEF.att && op.tickets <= 0)); }
/* 有人倒下：攻方扣兵力（新一區的據點未開放之前不扣——大家還在路上）；記分 */
function opKnock(u, credit, head) {
  const op = GS.op, sc = OPDEF.score;
  if (u.side === OPDEF.att && op.tickets > 0 && !op.gate) { op.tickets--; if (op.tickets === 0 && op.ot < 0) { op.ot = 0; op.otWhy = 'tickets'; if (!GS.over) toast(L('兵力耗盡', 'NO REINFORCEMENTS'), L(opAN().zh + '不再有增援：' + op.K.ot + ' 秒內拿不下這一區，這一波就結束', 'No more reinforcements for ' + opAN().en + ': ' + op.K.ot + ' s to take the sector')); } }
  if (credit && !u.dummy) { opScore(credit, sc.ko, '擊倒', 'Knocked down', u); if (head) opScore(credit, sc.head, '爆頭', 'Headshot');
    if (u.lastBy2 && u.lastBy2 !== credit && u.lastBy2.side === credit.side && GS.t - u.lastBy2T < 8) opScore(u.lastBy2, sc.assist, '協助隊友', 'Assist'); }
}

/* ---------- 每一步：佔領進度、時間、兵力 ---------- */
function updOperation(dt) {
  const op = GS.op, O = op.objs, A = OPDEF.att, U = GS.units; op.t += dt; op.bfT += dt;
  let all = true, attIn = false, fb = 1e9, fe = 1e9; const locked = !!op.gate, shut = locked || (DLC.on && xShut());            // 剛推進到新一區：據點等玩家走到附近才開放（見 gateStart），守方趁這段時間退到新防線
  for (let k = 0; k < O.length; k++) { const c = O[k], cp = c.cp, r2 = cp.r * cp.r; let att = 0, def = 0;
    for (let u$i = 0, u; (u = U[u$i]); u$i++) { if (!u.alive || u.veh || u.dummy || Math.abs(u.y - c.y) > 4.5) continue; const dx = u.x - cp.x, dz = u.z - cp.z; if (dx * dx + dz * dz < r2) { if (u.side === A) att++; else def++; } }
    c.att = att; c.def = def; const d = att - def;
    let rate = d > 0 ? Math.min(1, 0.4 + 0.2 * d) : d < 0 ? -Math.min(1, 0.4 - 0.2 * d) : 0; if (!att && !def) rate = c.own ? 0.2 : -0.2; if (shut) rate = 0;          // 人數多的一方推進度；沒有人在場，進度慢慢退回原主
    c.p = clamp(c.p + rate * dt / c.capT, 0, 1); c.hot = att > 0 && def > 0 ? 2 : (rate > 0 && !c.own) || (rate < 0 && c.own) ? 1 : 0;
    if (PL.alive && !PL.veh && ((PL.side === A && rate > 0 && !c.own) || (PL.side !== A && rate < 0 && c.own)) && hyp(PL.x - cp.x, PL.z - cp.z) < cp.r) GS.stats.capT += dt;
    if (!c.own && c.p >= 1) { c.own = 1; opFlip(c, true); } else if (c.own && c.p <= 0) { c.own = 0; opFlip(c, false); }
    if (!c.own) { all = false; if (att > 0) attIn = true; }
    const pd = hyp(PL.x - cp.x, PL.z - cp.z); if (pd < fb) { fb = pd; op.focus = k; } if (pd - cp.r < fe) fe = pd - cp.r; }
  if (all) return opSectorTaken();
  if (op.hop > 0) op.hop = hopTick(dt, opFar);
  if (locked && gateTick(op.gate, dt, fe, O)) { op.gate = null; logMsg(L('據點開放了', 'The objectives are open'), 'warn'); sfx('cue', PL.x, PL.z, 1, true); }
  /* 時間到，或者兵力用完：還有進攻方站在未到手的據點內就加時，最多 K.ot 秒 */
  if (op.ot < 0) { if (!locked) op.tLeft -= dt; if (op.tLeft <= 0) { op.tLeft = 0; if (attIn) { op.ot = 0; op.otWhy = 'time'; toast(L('加時', 'OVERTIME'), L('據點內仍有' + opAN().mz + '（最多 ' + op.K.ot + ' 秒）', opAN().me + ' still on an objective (up to ' + op.K.ot + ' s)')); } else return opWaveLost('time'); } }
  else { op.ot += dt; let alive = 0; if (op.otWhy === 'tickets') { for (let u$i = 0, u; (u = U[u$i]); u$i++) if (u.alive && u.side === A) alive++; }
    if (op.ot >= op.K.ot || (op.otWhy === 'time' && !attIn) || (op.otWhy === 'tickets' && !alive)) return opWaveLost(op.otWhy); }
  GS.tLeft = op.ot < 0 ? op.tLeft : 0; GS.overtime = op.ot >= 0;
  op.asgT -= dt; if (op.asgT <= 0) { op.asgT = 1.5; opAssign(false); }
  opFireTick(dt); op.moodT -= dt; if (op.moodT <= 0) { op.moodT = 0.5; opMood(); }
  opPreTick();
}
function opFlip(c, taken) {
  const op = GS.op, A = OPDEF.att, sc = OPDEF.score, nmz = (op.objs.length > 1 ? 'AB'[c.i] + '：' : '') + c.cp.zh, nme = (op.objs.length > 1 ? 'AB'[c.i] + ': ' : '') + areaEn(c.cp.en), mine = (GS.side === A) === taken;
  for (const u of GS.units) { if (!u.alive || u.dummy || u.veh || Math.abs(u.y - c.y) > 4.5 || hyp(u.x - c.cp.x, u.z - c.cp.z) > c.cp.r) continue;
    if (taken && u.side === A) opScore(u, sc.cap, tookZh('佔領') + '據點', 'Objective ' + tookEn('captured')); else if (!taken && u.side !== A) opScore(u, sc.def, '守住據點', 'Objective defended'); }
  logMsg(taken ? L(opAN().zh + tookZh('佔領') + '了「' + nmz + '」', opAN().En + ' have ' + tookEn('taken') + ' ' + nme) : L(opDN().zh + '奪回了「' + nmz + '」', opDN().En + ' have retaken ' + nme), mine ? 'good' : 'bad'); sfx('cue', PL.x, PL.z, 1, true);
  if (taken && op.objs.some(q => !q.own)) toast(L('據點易手', 'OBJECTIVE TAKEN'), L(opAN().zh + '要同時佔領兩個據點，才拿得下這一區', opAN().En + ' must hold both objectives at once to take the sector'));
  op.asgT = 0;
}
function opSectorTaken() {
  const op = GS.op, A = OPDEF.att, sc = OPDEF.score, si = op.si, S = OPDEF.S[si];
  for (const u of GS.units) if (u.side === A && !u.dummy) opScore(u, sc.sector, tookZh('攻下') + '防區', 'Sector ' + tookEn('taken'));
  if (si >= OPDEF.S.length - 1) return opEnd(A);
  op.tickets += op.K.bonus; const N = OPDEF.S[si + 1], mine = GS.side === A;
  if (N.bf !== S.bf) {             // 換戰場：中間插一張過場卡（戰鬥暫停），之後照樣是推進——沒有人被搬走
    const B = OPDEF.bf[N.bf]; op.bfT = 0; op.spawnHold = true;
    opCard({ k: 'bf', top: L('第' + '一二三'[N.bf] + '戰場', 'BATTLEFIELD ' + ROMAN[N.bf]), h: L(B.zh, B.en), sub: L(B.whenZh, B.whenEn), body: L(B.txZh, B.txEn), t: 11, then() { opSector(si + 1, 'advance'); opMood(true); opAnnounce(); opNext(si + 1); } });
    toast(mine ? L('攻下防區', 'SECTOR TAKEN') : L('防區失守', 'SECTOR LOST'), L('「' + S.zh + '」落入' + opAN().zh + '手中', S.en + ' has fallen to ' + opAN().en)); sfx(mine ? 'win' : 'lose', PL.x, PL.z, 0.7, true); return; }
  opSector(si + 1, 'advance'); sfx('cue', PL.x, PL.z, 1, true);
  toast(mine ? L(tookZh('攻下') + '防區', 'SECTOR ' + tookEn('taken').toUpperCase()) : L('防區失守', 'SECTOR LOST'), L('下一區：' + ROMAN[si + 1] + '　' + N.zh + (mine ? '　兵力 +' + op.K.bonus : '　退守下一道防線'), 'Next: ' + ROMAN[si + 1] + ' · ' + N.en + (mine ? ' — +' + op.K.bonus + ' tickets' : ' — fall back to the next line')));
  logMsg(opGoal(), 'good'); opNext(si + 1);
}
/* 推進到下一區之後的提示：下一區有多遠、幾時開放 */
function opNext(si) {
  const op = GS.op, N = OPDEF.S[si], d = PL.alive ? opFar(PL) : 1e9, m = d < 1e8 ? Math.round(d / 10) * 10 : 0;
  logMsg(L('「' + N.zh + '」' + (m ? '在 ' + m + ' 米外：' : '：') + '走到附近之後，' + CFG.OPEN.cd + ' 秒就開放。', N.en + (m ? ' is ' + m + ' m away. ' : ': ') + 'It opens ' + CFG.OPEN.cd + ' s after you get there.'), 'warn', 9000);
  if (m > 300 && !op.tip) { op.tip = true; logMsg(L('路遠的話可以開車，或者按住 K，在新防區附近重新部署。', 'If it is a long way, take a vehicle, or hold K to redeploy near the new sector.'), '', 9000); }
}
function opWaveLost(why) {
  const op = GS.op, A = OPDEF.att, sc = OPDEF.score, mine = GS.side !== A; op.lostAt.push(op.si); op.wave++;
  for (const u of GS.units) if (u.side !== A && !u.dummy) opScore(u, sc.sector, '守住防區', 'Sector held');
  if (op.wave >= OPDEF.waves) return opEnd(other(A));
  const left = OPDEF.waves - op.wave; op.spawnHold = true; sfx(mine ? 'win' : 'lose', PL.x, PL.z, 0.7, true);
  opCard({ k: 'wave', top: L('第 ' + op.wave + ' 波進攻', 'ATTACK ' + op.wave), h: L('進攻被擊退', 'ATTACK REPELLED'), sub: why === 'tickets' ? L(opAN().zh + '兵力耗盡', opAN().En + ' ran out of reinforcements') : L('防區限時已到', 'The sector held until time ran out'),
    body: [L(opAN().zh + '重整隊伍，在「' + OPDEF.S[op.si].zh + '」再次進攻。', opAN().En + ' regroup and attack ' + OPDEF.S[op.si].en + ' again.'), L(opAN().zh + '還有 ' + left + ' 次進攻機會。', left + (left > 1 ? ' attacks' : ' attack') + ' left for ' + opAN().en + '.')], t: 8,
    then() { op.tickets = op.K.tickets; opSector(op.si, 'wave'); opAnnounce(); } });
}
function opEnd(win) {
  const op = GS.op, sc = OPDEF.score; op.end = win === OPDEF.att ? 'D' : 'ABC'[OPDEF.S[op.si].bf];
  for (const u of GS.units) if (!u.dummy) { opScore(u, sc.done, '行動結束', 'Operation completed'); if (u.side === win) opScore(u, sc.win, '行動勝利', 'Operation victory'); }
  endMatch(win);
}
const opGoal = () => { if (DLC.on && xShut()) return L('目標：', 'Objective: ') + xBossGoal(); const op = GS.op, S = OPDEF.S[op.si], two = S.o.length > 1, A = GS.side === OPDEF.att;
  return A ? L('目標：' + (two ? '同時佔領 A、B 兩個據點' : tookZh('佔領') + '「' + S.o[0][3] + '」'), 'Goal: ' + (two ? 'hold objectives A and B at the same time' : (DLC.on ? 'liberate ' : 'take ') + areaEn(S.o[0][4])))
    : L('目標：' + (two ? '不要讓' + opAN().zh + '同時佔領 A、B' : '守住「' + S.o[0][3] + '」') + '，直到' + (DLC.on ? '對方' : opAN().zh) + '兵力耗盡或時間到', 'Goal: ' + (two ? 'never let ' + opAN().en + ' hold A and B together' : 'hold ' + areaEn(S.o[0][4])) + ' until they run out of tickets or time'); };
function opAnnounce() { const op = GS.op, S = OPDEF.S[op.si]; toast(ROMAN[op.si] + '　' + L(S.zh, S.en), L('第 ' + (op.wave + 1) + ' 波進攻　兵力 ' + op.tickets, 'Attack ' + (op.wave + 1) + ' · ' + op.tickets + ' tickets')); logMsg(opGoal(), 'good'); }

/* ---------- 過場卡：顯示期間戰鬥暫停；時間到或按 Enter／空白鍵就繼續 ---------- */
function opCard(c) { const op = GS.op; c.t0 = c.t; if (op.card) op.cards.push(c); else { op.card = c; UI.cardDirty = true; } }
function opCardTick(dt) {
  const op = GS.op, c = op.card; c.t -= dt; if (c.t > 0) return;
  op.card = op.cards.shift() || null; UI.cardDirty = true; if (c.then) c.then();
}
function opCardSkip() { const c = GS.op && GS.op.card; if (c && c.t0 - c.t > 0.6) c.t = 0; }

/* ---------- 場景事件：天橋大火（只在第一戰場；1 平常 → 2 冒煙 → 3 大火 → 4 濃煙、視野變差 → 5 餘燼） ---------- */
function opFirePts() { const F = OPDEF.fireX, out = []; let k = 0;
  for (let x = F[0]; x <= F[1]; x += F[2], k++) { const fly = x <= 674 ? 587 + (x - 532) / 142 * 14 : 601 + (x - 674) / 36 * 3, foot = 595 + (x - 569) / 141 * 13, z = k & 1 ? foot + 0.6 : fly - 1; out.push({ x, z, y: floorAt(x, z, 99) }); }
  return out; }
function opFireTick(dt) {
  const op = GS.op; if (!OPDEF.fireAt) return; if (op.bf !== 0 && op.fireSt < 4) { op.fireT = Math.max(op.fireT, OPDEF.fireAt[4]); }          // 離開第一戰場時，大火已經燒完
  op.fireT += dt; const at = OPDEF.fireAt; let st = 0; while (st < 4 && op.fireT >= at[st + 1]) st++;
  if (!op.firePts) op.firePts = opFirePts();
  if (st !== op.fireSt) { op.fireSt = st;
    if (st === 2) { for (const p of op.firePts) { const m = new THREE.Mesh(G3.discGeo, G3.mat.scorch); m.scale.setScalar(4.4); m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + 0.12, p.z); G3.scene.add(m);
          const gl = new THREE.Mesh(G3.discGeo, G3.mat.fireGlow); gl.rotation.x = -Math.PI / 2; gl.position.set(p.x, p.y + 0.2, p.z); gl.scale.setScalar(13); gl.renderOrder = 4; G3.scene.add(gl);
          const zn = { type: 'fire', x: p.x, y: p.y, z: p.z, r: 4.8, t: 0, dur: 1e9, dot: CFG.W.molotov.dot, vdot: CFG.W.molotov.vdot, own: null, tick: 0, em: 0, em2: 0, mesh: m, keep: true, env: 0.7, glow: gl }; GS.zones.push(zn); op.fireZ.push(zn); }
      if (op.bf === 0) { toast(L('天橋起火', 'THE BRIDGE IS BURNING'), L('連接紅磡站的行人天橋陷入火海', 'The footbridge to Hung Hom Station is ablaze')); sfx('boom', op.firePts[0].x, op.firePts[0].z, 0.8); } }
    else if (st === 3) for (const z of op.fireZ) z.env = 0.35;
    else if (st === 4) { for (const z of op.fireZ) { const i = GS.zones.indexOf(z); if (i >= 0) { const m = z.mesh; z.mesh = null; rmZone(i); if (m) { op.scorch = op.scorch || []; op.scorch.push(m); G3.scene.add(m); } } } op.fireZ = []; } }
  if (st < 1) return;
  /* 整條橋的大火：又高又闊的火舌（火場貼地的火由 updZones 負責） */
  if (st === 2 || st === 3) { op.fireEm2 += dt * (st === 2 ? 10 : 4) * op.firePts.length * Math.max(0.6, FX.rate) * (hyp(PL.x - 584, PL.z - 602) > 300 ? 0.4 : 1);
    while (op.fireEm2 > 1) { op.fireEm2 -= 1; const p = op.firePts[(Math.random() * op.firePts.length) | 0], h = Math.random();
      fx(1, p.x + rnd(-4, 4), p.y + rnd(0.8, 2.6), p.z + rnd(-2.4, 2.4), rnd(-0.6, 1.4), rnd(5, 11), rnd(-0.6, 0.6), rnd(1.0, 1.8), rnd(7, 12), rnd(1.6, 3), h < 0.2 ? 0xffd27a : h < 0.7 ? 0xff7a1c : 0xff4a12, 1.2, 0, 0.3); } }
  /* 濃煙與餘燼（火場本身的火舌由 updZones 負責） */
  const far = hyp(PL.x - 584, PL.z - 602) > 300 ? 0.35 : 1, rate = [0, 1.1, 3.2, 4.2, 0.9][st] * op.firePts.length * FX.rate * far * (st === 1 ? clamp((op.fireT - at[1]) / 60, 0.15, 1) : 1);
  op.fireEm += dt * rate;
  while (op.fireEm > 1) { op.fireEm -= 1; const p = op.firePts[(Math.random() * op.firePts.length) | 0], dark = st >= 2;
    fx(0, p.x + rnd(-2.5, 2.5), p.y + rnd(2, 6), p.z + rnd(-2, 2), rnd(0.8, 2.2), rnd(3, 5.5), rnd(-0.5, 0.5), rnd(5, 8), rnd(3.5, 5), rnd(11, 16), dark ? (Math.random() < 0.5 ? 0x1c1a19 : 0x2e2a27) : 0x6f6a64, dark ? 0.62 : 0.4, 0, 0.25);
    if (st === 4 && Math.random() < 0.5) fx(1, p.x + rnd(-3, 3), p.y + 0.4, p.z + rnd(-2, 2), rnd(-0.4, 0.4), rnd(0.6, 1.6), rnd(-0.4, 0.4), rnd(0.8, 1.6), 0.5, 0.1, 0xff8a3a, 1.6, 0, 0.3); }
}
/* 天色。理大：第一戰場入夜（跟着大火變化）→ 第二戰場午夜 → 第三戰場由黎明前慢慢天亮；其他行動：每個戰場由一種天色慢慢過渡到另一種 */
const opSkies = () => (DLC.on ? (XM[GS.id] || { sky: [] }).sky : !GS.op ? [] : OPDEF.fireAt ? ['op0', 'op0f', 'op0s', 'op0n', 'op1', 'op2', 'op2b'] : OPDEF.bf.flatMap(b => b.mood.slice(0, 2))).map(k => MOOD[k]);          // 一局行動由頭到尾會用到哪些天色
function opMood(force) {
  if (DLC.on) return xMood(force);
  const op = GS.op, at = OPDEF.fireAt, M = MOOD; let a, b, k = 0, key;
  if (!at) { const m = OPDEF.bf[op.bf].mood; a = M[m[0]]; b = M[m[1]]; k = clamp(op.bfT / m[2], 0, 1); key = 'g' + op.bf; }
  else if (op.bf === 0) { const st = op.fireSt, t = op.fireT;
    if (st < 2) { a = M.op0; b = M.op0; key = 'e'; } else if (st === 2) { a = M.op0; b = M.op0f; k = clamp((t - at[2]) / 25, 0, 1); key = 'f'; }
    else if (st === 3) { a = M.op0f; b = M.op0s; k = clamp((t - at[3]) / 25, 0, 1); key = 's'; } else { a = M.op0s; b = M.op0n; k = clamp((t - at[4]) / 40, 0, 1); key = 'n'; } }
  else if (op.bf === 1) { a = b = M.op1; key = 'm'; }
  else { a = M.op2; b = M.op2b; k = clamp(op.bfT / 540, 0, 1); key = 'd'; }
  key += Math.round(k * 40); if (key === op.moodKey && !force) return; op.moodKey = key; applyMood(k <= 0 ? a : k >= 1 ? b : moodMix(a, b, k));
}
