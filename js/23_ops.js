/* ============================ 行動模式：十四張街區地圖 ============================
   格式和 22_op.js 的五個行動一樣。據點：[x, z, 半徑, 中文名, 英文名, 佔領秒數, 1＝在橋面上]。這些地圖的據點、出生位置預設算在路面（見 10_world.js 的 lvTop）。 */
/* ---------- 上環之戰：示威者由信德中心沿電車路和干諾道西向西走，直到中聯辦外 ---------- */
OPS.sheungwan = {
  map: 'sheungwan', att: 'prot', waves: 3, park: 1, mood0: 'sum2', len: '15 至 35',
  size: { 32: { per: 16, tickets: 61, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 223, bonus: 28, ot: 60, dur: 600, cap: 0.75 }, 128: { per: 64, tickets: 1138, bonus: 56, ot: 75, dur: 720, cap: 0.75 } },
  score: OP_SCORE,
  zh: '上環之戰', en: 'THE BATTLE OF SHEUNG WAN', enS: 'the Battle of Sheung Wan', subZh: '電車路', subEn: 'The Tram Road', whenZh: '香港 · 2019 年 7 月', whenEn: 'Hong Kong · July 2019',
  bf: [
    { zh: '上環', en: 'Sheung Wan', whenZh: '2019 年 7 月 21 日 · 傍晚', whenEn: 'July 21, 2019 · Dusk', mood: ['sum2', 'polyu', 700] },
    { zh: '德輔道西', en: 'Des Voeux Road West', whenZh: '2019 年 7 月 21 日 · 入夜', whenEn: 'July 21, 2019 · Nightfall', mood: ['polyu', 'op0', 600],
      txZh: ['電車停在路軌上，車廂裡的燈還亮着。', '海味舖早就落了閘，鹹魚和瑤柱的味道留在騎樓底。'], txEn: ['The trams had stopped on their tracks, their lights still on.', 'The dried-seafood shops had long since pulled down their shutters. The smell stayed under the arcades.'] },
    { zh: '西營盤', en: 'Sai Ying Pun', whenZh: '2019 年 7 月 21 日 · 深夜', whenEn: 'July 21, 2019 · Late Night', mood: ['op0', 'op0n', 420],
      txZh: ['路的盡頭有一道石牆，牆上掛着國徽。', '一星期後，附近的警署門外會築起一排水馬。'], txEn: ['At the end of the road there is a stone wall with an emblem on it.', 'A week later, a row of water barriers would stand outside the police station nearby.'] } ],
  S: [
    { bf: 0, zh: '信德中心外', en: 'Outside Shun Tak Centre', o: [[1481, 367, 16, '干諾道中', 'Connaught Road Central', 18]], att: [[1567, 399], [1519, 431]], def: [[1371, 323], [1395, 415]] },
    { bf: 0, zh: '西港城', en: 'Western Market', o: [[1338, 322, 16, '摩利臣街口', 'Morrison Street junction', 18]], att: [[1435, 347], [1363, 415]], def: [[1211, 287], [1251, 231]] },
    { bf: 0, zh: '中景道', en: 'Chung King Road', o: [[1239, 267, 16, '中景道口', 'Chung King Road junction', 18]], att: [[1323, 321], [1321, 303]], def: [[1107, 235], [1115, 253]] },
    { bf: 1, zh: '消防局外', en: 'The Fire Station', o: [[1100, 232, 16, '上環消防局外', 'outside Sheung Wan Fire Station', 18]], att: [[1187, 279], [1195, 259]], def: [[979, 255], [1019, 327]] },
    { bf: 1, zh: '兩條路', en: 'Two Roads', o: [[905, 320, 14, '德輔道西', 'Des Voeux Road West', 15], [913, 229, 14, '干諾道西', 'Connaught Road West', 15]], att: [[1000, 326], [1011, 247]], def: [[763, 307], [771, 247]] },
    { bf: 1, zh: '威利麻街口', en: 'Wilmer Street', o: [[773, 303, 15, '威利麻街口', 'Wilmer Street junction', 18]], att: [[847, 237], [861, 247]], def: [[655, 303], [655, 321]] },
    { bf: 1, zh: '東邊街口', en: 'Eastern Street', o: [[654, 303, 16, '東邊街口', 'Eastern Street junction', 20]], att: [[759, 307], [703, 239]], def: [[503, 299], [563, 219]] },
    { bf: 2, zh: '正街口', en: 'Centre Street', o: [[504, 299, 16, '正街口', 'Centre Street junction', 18]], att: [[607, 307], [555, 235]], def: [[375, 295], [443, 223]] },
    { bf: 2, zh: '西區警署外', en: 'Western Police Station', o: [[352, 297, 16, '西邊街口', 'Western Street junction', 20]], att: [[455, 303], [391, 215]], def: [[227, 327], [267, 227]] },
    { bf: 2, zh: '中聯辦外', en: 'The Liaison Office', o: [[248, 244, 16, '中聯辦外', 'outside the Liaison Office', 14]], att: [[345, 228], [323, 299]], def: [[123, 283], [111, 259]] } ],
  introZh: ['二〇一九年七月二十一日，星期日。', '遊行完了，人群沒有散。天色暗下來之後，他們一直往西走。', '電車路穿過上環，路旁是海味舖、藥材舖和舊唐樓的騎樓。', '另一邊是干諾道西，車道寬闊，頭頂壓着一條天橋。', '兩條路都通往西營盤。', '路的盡頭，是中聯辦。'],
  introEn: ['Sunday, July 21, 2019.', 'The march was over, but the crowd had not gone home. As the light went, they kept walking west.', 'The tram road runs through Sheung Wan, past dried-seafood shops, herbalists and the arcades of old tenements.', 'Beside it is Connaught Road West: wide lanes, with a flyover pressing down overhead.', 'Both roads lead to Sai Ying Pun.', 'At the end of them stands the Liaison Office.'],
  monoZh: { prot: '「這條電車路我從小走到大，今晚才發現它有多長。」', pol: '「命令是守住干諾道。橋底很黑，聽得見很多人，看不見一張臉。」' },
  monoEn: { prot: '“I have walked this tram road all my life. Only tonight did I notice how long it is.”', pol: '“The order was to hold Connaught Road. It is dark under the flyover. I can hear a great many people and cannot see one face.”' },
  end: {
    A: { zh: '西港城前', en: 'Short of the Old Market', txZh: ['人群沒有走過西港城。', '電車恢復行駛，叮叮兩聲，像甚麼也沒有發生過。'], txEn: ['The crowd never got past the old market.', 'The trams started running again. Two rings of the bell, as if nothing had happened.'] },
    B: { zh: '騎樓底', en: 'Under the Arcades', txZh: ['人群停在東邊街。', '有人在騎樓底除下口罩，坐了很久才回家。'], txEn: ['The crowd stopped at Eastern Street.', 'Someone took off their mask under an arcade and sat there a long time before going home.'] },
    C: { zh: '最後一個街口', en: 'The Last Junction', txZh: ['人群到了西營盤，看得見那幢大樓的燈。', '最後一個街口，始終走不過去。'], txEn: ['The crowd reached Sai Ying Pun and could see the lights of the building.', 'The last junction was the one they never crossed.'] },
    D: { zh: '路的盡頭', en: 'The End of the Road', txZh: ['人群站在石牆前面。', '門關着，燈亮着。', '沒有人出來，也沒有人離開。'], txEn: ['The crowd stood before the stone wall.', 'The gate was shut. The lights were on.', 'Nobody came out, and nobody left.'] } },
  epiZh: ['二〇一九年七月二十一日晚，示威者到達中聯辦外，門前的國徽被潑上黑墨。', '一星期後的七月二十八日，遮打花園的集會變成遊行，人群分頭走往銅鑼灣，以及上環、西環。西區警署門外當時已經築起水馬。', '這張地圖把兩個星期日放在同一條街上。'],
  epiEn: ['On the night of July 21, 2019, protesters reached the Liaison Office, and the emblem at its entrance was stained with black ink.', 'A week later, on July 28, a rally at Chater Garden turned into a march that split between Causeway Bay and the western side of the island. Water barriers already stood outside Western Police Station.', 'This map places the two Sundays on one street.']
};
/* ---------- 光復元朗：示威者由水邊村遊樂場沿大馬路走到元朗站外，中途繞入西邊圍 ---------- */
OPS.yuenlong = {
  map: 'yuenlong', att: 'prot', waves: 3, park: 1, mood0: 'sum', len: '20 至 35',
  size: { 32: { per: 16, tickets: 87, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 278, bonus: 30, ot: 60, dur: 600, cap: 0.75 }, 128: { per: 64, tickets: 944, bonus: 60, ot: 75, dur: 720, cap: 0.75 } },
  score: OP_SCORE,
  zh: '光復元朗', en: 'RECLAIM YUEN LONG', enS: 'Reclaim Yuen Long', subZh: '大馬路', subEn: 'Main Road', whenZh: '香港 · 2019 年 7 月 27 日', whenEn: 'Hong Kong · July 27, 2019',
  bf: [
    { zh: '大馬路', en: 'Main Road', whenZh: '2019 年 7 月 27 日 · 下午', whenEn: 'July 27, 2019 · Afternoon', mood: ['sum', 'sum2', 900] },
    { zh: '西邊圍', en: 'Sai Pin Wai', whenZh: '2019 年 7 月 27 日 · 黃昏', whenEn: 'July 27, 2019 · Dusk', mood: ['sum2', 'polyu', 700],
      txZh: ['輕鐵的路軌上全是人。', '唐樓下有一間餅店，一直開着門。'], txEn: ['The Light Rail tracks were full of people.', 'Under the old tenements, one bakery kept its door open.'] },
    { zh: '元朗站外', en: 'Yuen Long Station', whenZh: '2019 年 7 月 27 日 · 入夜', whenEn: 'July 27, 2019 · Nightfall', mood: ['polyu', 'op0n', 500],
      txZh: ['圍村的窄巷轉來轉去，不是本地人很快就會迷路。', '巷口之外，就是車站。'], txEn: ['The lanes of the walled village double back on themselves. Anyone from outside is soon lost.', 'Beyond the last lane is the station.'] } ],
  S: [
    { bf: 0, zh: '水邊村', en: 'Shui Pin Tsuen', o: [[207, 446, 16, '水邊村遊樂場外', 'outside Shui Pin Tsuen Playground', 18]], att: [[127, 495], [107, 447]], def: [[327, 455], [327, 439]] },
    { bf: 0, zh: '元朗廣場外', en: 'Yuen Long Plaza', o: [[395, 450, 16, '元朗廣場外', 'outside Yuen Long Plaza', 18]], att: [[290, 440], [291, 455]], def: [[515, 455], [503, 419]] },
    { bf: 0, zh: '擊壤路口', en: 'Kik Yeung Road', o: [[520, 453, 16, '擊壤路口', 'Kik Yeung Road junction', 18]], att: [[415, 457], [423, 441]], def: [[661, 457], [651, 443]] },
    { bf: 0, zh: '康樂路口', en: 'Hong Lok Road', o: [[705, 452, 16, '康樂路口', 'Hong Lok Road junction', 18]], att: [[603, 459], [615, 455]], def: [[839, 463], [839, 443]] },
    { bf: 1, zh: '同樂街口', en: 'Tung Lok Street', o: [[812, 449, 16, '同樂街口', 'Tung Lok Street junction', 18]], att: [[711, 459], [717, 443]], def: [[957, 449], [941, 443]] },
    { bf: 1, zh: '大棠路口', en: 'Tai Tong Road', o: [[958, 448, 16, '大棠路口', 'Tai Tong Road junction', 18]], att: [[855, 443], [859, 459]], def: [[1083, 463], [1091, 451]] },
    { bf: 1, zh: '泰祥街', en: 'Tai Cheung Street', o: [[1066, 327, 15, '泰祥街', 'Tai Cheung Street', 18]], att: [[993, 401], [1011, 399]], def: [[1145, 241], [1159, 253]] },
    { bf: 1, zh: '西邊圍村口', en: 'Sai Pin Wai', o: [[1072, 170, 16, '西邊圍村口', 'Sai Pin Wai entrance', 14]], att: [[995, 159], [987, 151]], def: [[1131, 287], [935, 95]] },
    { bf: 2, zh: '朗業街', en: 'Long Yip Street', o: [[1222, 292, 16, '朗業街', 'Long Yip Street', 18]], att: [[1143, 231], [1151, 223]], def: [[1323, 371], [1335, 343]] },
    { bf: 2, zh: '朗樂路口', en: 'Long Lok Road', o: [[1322, 338, 16, '朗樂路口', 'Long Lok Road junction', 18]], att: [[1231, 307], [1235, 300]], def: [[1451, 307], [1443, 295]] },
    { bf: 2, zh: '元朗站外', en: 'Yuen Long Station', o: [[1470, 306, 16, '元朗站外', 'outside Yuen Long Station', 21]], att: [[1371, 323], [1367, 303]], def: [[1591, 299], [1578, 318]] } ],
  introZh: ['二〇一九年七月二十七日，星期六。', '遊行的申請沒有獲得批准。', '下午，大批市民仍然到了水邊村遊樂場，沿着大馬路往車站走。', '路程只有一公里左右。', '有人說，自己只是來買老婆餅。'],
  introEn: ['Saturday, July 27, 2019.', 'The application to march had been turned down.', 'That afternoon large crowds came to Shui Pin Tsuen Playground all the same, and set off along the main road towards the station.', 'The walk is only about a kilometre.', 'Some said they had just come to buy wife cakes.'],
  monoZh: { prot: '「警察問我來元朗做甚麼。我說，來買老婆餅。」', pol: '「圍村的路沒有一條是直的。對講機說他們在前面，前面是三條巷。」' },
  monoEn: { prot: '“The officer asked what I was doing in Yuen Long. I said I had come for wife cakes.”', pol: '“No lane in a walled village runs straight. The radio says they are up ahead. Up ahead there are three lanes.”' },
  end: {
    A: { zh: '遊樂場門外', en: 'At the Playground Gate', txZh: ['隊伍沒有走出多遠。', '那個下午的大馬路，只有輕鐵慢慢經過。'], txEn: ['The march never got far.', 'That afternoon only the Light Rail moved along the main road, slowly.'] },
    B: { zh: '半條大馬路', en: 'Half the Road', txZh: ['人群停在大馬路中段。', '餅店的餅賣光了，老闆拉下鐵閘。'], txEn: ['The crowd stopped halfway along the main road.', 'The bakery sold out. The owner pulled down the shutter.'] },
    C: { zh: '村口', en: 'The Village Gate', txZh: ['村口的燈全部關了。', '車站就在兩個街口之外。'], txEn: ['Every light at the village gate went out.', 'The station was two junctions away.'] },
    D: { zh: '車站外', en: 'Outside the Station', txZh: ['人群走到了車站外。', '一公里的路，走了一整天。'], txEn: ['The crowd reached the station.', 'One kilometre had taken all day.'] } },
  epiZh: ['二〇一九年七月二十七日的元朗遊行沒有獲得批准，仍然有大批市民由水邊村遊樂場出發，沿大馬路走往元朗站。', '那天，有人說自己是來買老婆餅的。'],
  epiEn: ['The Yuen Long march of July 27, 2019 went ahead without approval. Large crowds set out from Shui Pin Tsuen Playground and walked along the main road to Yuen Long Station.', 'That day, some people said they had come for wife cakes.']
};
/* ---------- 荃灣之戰：警方由楊屋道推進，經大河道走入沙咀道、海壩街的舊市區 ---------- */
OPS.tsuenwan = {
  map: 'tsuenwan', att: 'pol', waves: 3, park: 1, mood0: 'wet', len: '20 至 35',
  size: { 32: { per: 16, tickets: 114, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 130, bonus: 38, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 261, bonus: 76, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '荃灣之戰', en: 'THE BATTLE OF TSUEN WAN', enS: 'the Battle of Tsuen Wan', subZh: '闊路與窄街', subEn: 'Wide Roads, Narrow Streets', whenZh: '香港 · 2019 年 8 月及 10 月', whenEn: 'Hong Kong · August and October 2019',
  bf: [
    { zh: '楊屋道', en: 'Yeung Uk Road', whenZh: '2019 年 8 月 25 日 · 下午', whenEn: 'August 25, 2019 · Afternoon', mood: ['wet', 'wet', 1] },
    { zh: '沙咀道', en: 'Sha Tsui Road', whenZh: '2019 年 10 月 1 日 · 下午', whenEn: 'October 1, 2019 · Afternoon', mood: ['wet', 'polyu', 700],
      txZh: ['一個多月之後，人群又回到荃灣。', '這一次，街更窄，招牌更低。'], txEn: ['A little over a month later, the crowds were back in Tsuen Wan.', 'This time the streets were narrower and the signs hung lower.'] },
    { zh: '海壩街', en: 'Hoi Pa Street', whenZh: '2019 年 10 月 1 日 · 入夜', whenEn: 'October 1, 2019 · Nightfall', mood: ['polyu', 'neon', 500],
      txZh: ['海壩街的店舖全部拉下了鐵閘。', '閘後面有人，隔着縫隙往外看。'], txEn: ['Every shop on Hoi Pa Street had its shutter down.', 'Behind the shutters, people looked out through the gaps.'] } ],
  S: [
    { bf: 0, zh: '聯仁街口', en: 'Luen Yan Street', o: [[592, 672, 14, '聯仁街口', 'Luen Yan Street junction', 24]], att: [[691, 735], [695, 723]], def: [[527, 631], [523, 699]] },
    { bf: 0, zh: '楊屋道', en: 'Yeung Uk Road', o: [[420, 576, 14, '楊屋道', 'Yeung Uk Road', 24]], att: [[507, 625], [501, 641]], def: [[307, 503], [317, 517]] },
    { bf: 0, zh: '楊屋道西段', en: 'Yeung Uk Road (West)', o: [[290, 486, 14, '楊屋道西段', 'Yeung Uk Road (west)', 24]], att: [[373, 545], [381, 561]], def: [[171, 425], [177, 443]] },
    { bf: 0, zh: '荃新天地外', en: 'Outside Citywalk', o: [[152, 412, 14, '大河道口', 'Tai Ho Road junction', 24]], att: [[251, 475], [243, 487]], def: [[78, 370], [111, 487]] },
    { bf: 1, zh: '球場外', en: 'The Playground', o: [[300, 262, 14, '沙咀道遊樂場外', 'outside Sha Tsui Road Playground', 24]], att: [[219, 355], [211, 343]], def: [[371, 227], [371, 303]] },
    { bf: 1, zh: '沙咀道', en: 'Sha Tsui Road', o: [[441, 338, 14, '沙咀道', 'Sha Tsui Road', 24]], att: [[339, 283], [343, 271]], def: [[515, 383], [512, 382]] },
    { bf: 1, zh: '眾安街口', en: 'Chung On Street', o: [[572, 417, 14, '眾安街口', 'Chung On Street junction', 20]], att: [[471, 359], [471, 375]], def: [[631, 451], [607, 359]] },
    { bf: 2, zh: '舊市區', en: 'The Old Town', o: [[550, 231, 13, '海壩街', 'Hoi Pa Street', 17], [650, 284, 13, '眾安街北段', 'Chung On Street (north)', 17]], att: [[495, 331], [591, 383]], def: [[470, 182], [719, 263]] },
    { bf: 2, zh: '川龍街', en: 'Chuen Lung Street', o: [[648, 143, 14, '川龍街', 'Chuen Lung Street', 28]], att: [[655, 221], [687, 217]], def: [[623, 27], [647, 17]] } ],
  introZh: ['二〇一九年八月二十五日，星期日。', '荃葵青遊行獲得批准。隊伍走到一半，有人離開了原定的路線。', '他們在楊屋道和聯仁街架起路障。', '傍晚將近六時，水炮車在大河道第一次射出水柱。', '闊的是楊屋道，窄的是海壩街。'],
  introEn: ['Sunday, August 25, 2019.', 'The march through Tsuen Wan, Kwai Chung and Tsing Yi had been approved. Partway along, some of the crowd left the route.', 'They put up barricades on Yeung Uk Road and Luen Yan Street.', 'Shortly before six, a water cannon truck fired its first jet on Tai Ho Road.', 'Yeung Uk Road is wide. Hoi Pa Street is narrow.'],
  monoZh: { prot: '「水柱打在雨傘上，整個人向後滑。我沒有放手，因為後面也有人。」', pol: '「水炮車開在前面，我們走在後面。過了沙咀道，街窄得連它也轉不過彎。」' },
  monoEn: { prot: '“The jet hit the umbrella and pushed me back along the road. I held on. There were people behind me.”', pol: '“The water cannon goes in front and we walk behind it. Past Sha Tsui Road the streets are so narrow that even the truck cannot turn.”' },
  end: {
    A: { zh: '路障後面', en: 'Behind the Barricade', txZh: ['路障擋住了水炮車。', '天黑之後，楊屋道上只剩下水跡和磚頭。'], txEn: ['The barricade held against the water cannon.', 'After dark there was nothing on Yeung Uk Road but wet asphalt and bricks.'] },
    B: { zh: '球場的燈', en: 'Floodlights', txZh: ['警方過了大河道，卻入不了舊市區。', '球場的燈自動亮起，場上一個人也沒有。'], txEn: ['The police crossed Tai Ho Road but could not get into the old town.', 'The playground floodlights came on by themselves. Nobody was on the pitch.'] },
    C: { zh: '窄街', en: 'Narrow Streets', txZh: ['隊伍走進了舊區，每一個街口都要重新來過。', '人群像水，從一條巷流到另一條巷。'], txEn: ['The police went into the old town, and every junction had to be taken again.', 'The crowd was like water, running from one alley into the next.'] },
    D: { zh: '拉閘之後', en: 'Shutters Down', txZh: ['海壩街重新安靜下來。', '早上，店主用水喉沖洗門前的地面。'], txEn: ['Hoi Pa Street fell quiet again.', 'In the morning the shopkeepers hosed down the pavement.'] } },
  epiZh: ['二〇一九年八月二十五日傍晚，警方的水炮車在荃灣大河道第一次發射水炮，路障最後由警員徒手拆走。', '十月一日，荃灣再有衝突，範圍伸延到沙咀道和海壩街一帶。', '這張地圖把兩天的街景連在一起。'],
  epiEn: ['On the evening of August 25, 2019, a police water cannon was fired for the first time, on Tai Ho Road in Tsuen Wan. In the end officers took the barricade apart by hand.', 'On October 1 there were clashes in Tsuen Wan again, reaching Sha Tsui Road and Hoi Pa Street.', 'This map joins the two days together.']
};
/* ---------- 觀塘之戰：示威者由駿業街沿海濱道、偉業街向西走，終點是九龍灣的零碳天地外 ---------- */
OPS.kwuntong = {
  map: 'kwuntong', att: 'prot', waves: 3, park: 1, mood0: 'cwb', len: '30 至 50',
  size: { 32: { per: 16, tickets: 117, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 360, bonus: 30, ot: 60, dur: 600, cap: 0.75 }, 128: { per: 64, tickets: 1739, bonus: 60, ot: 75, dur: 720, cap: 0.75 } },
  score: OP_SCORE,
  zh: '觀塘之戰', en: 'THE BATTLE OF KWUN TONG', enS: 'the Battle of Kwun Tong', subZh: '工廠區', subEn: 'The Factory Blocks', whenZh: '香港 · 2019 年 8 月 24 日', whenEn: 'Hong Kong · August 24, 2019',
  bf: [
    { zh: '海濱道', en: 'Hoi Bun Road', whenZh: '2019 年 8 月 24 日 · 下午', whenEn: 'August 24, 2019 · Afternoon', mood: ['cwb', 'cwb', 1] },
    { zh: '偉業街', en: 'Wai Yip Street', whenZh: '2019 年 8 月 24 日 · 下午四時', whenEn: 'August 24, 2019 · 4 p.m.', mood: ['cwb', 'sum', 600],
      txZh: ['遊行沿着海濱走，另一邊是一整列工廠大廈。', '貨車停在上落貨區，司機坐在車裡看着人群經過。'], txEn: ['The march kept to the waterfront. On the other side stood one long row of factory buildings.', 'Lorries waited in the loading bays. Their drivers sat inside and watched the crowd go by.'] },
    { zh: '九龍灣', en: 'Kowloon Bay', whenZh: '2019 年 8 月 24 日 · 傍晚', whenEn: 'August 24, 2019 · Evening', mood: ['sum', 'sum2', 700],
      txZh: ['終點是一間不排放碳的房子。', '通往那裡的路上，鐵馬一直排到街角。'], txEn: ['The finish was a house that gives off no carbon.', 'On the road leading there, steel barriers ran all the way to the corner.'] } ],
  S: [
    { bf: 0, zh: '駿業街', en: 'Tsun Yip Street', o: [[1943, 215, 16, '駿業街遊樂場外', 'outside Tsun Yip Street Playground', 18]], att: [[1887, 151], [1895, 135]], def: [[1947, 339], [1827, 243]] },
    { bf: 0, zh: '偉業街口', en: 'Wai Yip Street', o: [[1945, 345, 16, '偉業街口', 'Wai Yip Street junction', 18]], att: [[1941, 241], [1947, 225]], def: [[1945, 475], [1929, 481]] },
    { bf: 0, zh: '海濱', en: 'The Waterfront', o: [[1945, 476, 16, '海濱道東端', 'Hoi Bun Road (east end)', 18]], att: [[1947, 371], [1947, 383]], def: [[1815, 483], [1823, 499]] },
    { bf: 0, zh: '海濱道', en: 'Hoi Bun Road', o: [[1800, 481, 16, '海濱道', 'Hoi Bun Road', 18]], att: [[1907, 481], [1893, 491]], def: [[1655, 481], [1673, 481]] },
    { bf: 0, zh: '巧明街口', en: 'How Ming Street', o: [[1652, 480, 16, '巧明街口', 'How Ming Street junction', 18]], att: [[1759, 479], [1750, 492]], def: [[1511, 495], [1519, 511]] },
    { bf: 1, zh: '海濱道中段', en: 'Hoi Bun Road (Middle)', o: [[1525, 505, 15, '海濱道中段', 'the middle of Hoi Bun Road', 18]], att: [[1621, 481], [1629, 499]], def: [[1393, 505], [1409, 511]] },
    { bf: 1, zh: '兩條路', en: 'Two Roads', o: [[1392, 505, 14, '海濱道', 'Hoi Bun Road', 15], [1380, 409, 14, '偉業街', 'Wai Yip Street', 15]], att: [[1495, 499], [1480, 394]], def: [[1239, 527], [1231, 443]] },
    { bf: 1, zh: '偉業街中段', en: 'Wai Yip Street (Middle)', o: [[1196, 460, 16, '偉業街中段', 'the middle of Wai Yip Street', 18]], att: [[1289, 433], [1281, 413]], def: [[1055, 469], [1073, 469]] },
    { bf: 1, zh: '順業街口', en: 'Shun Yip Street', o: [[1011, 472, 16, '順業街口', 'Shun Yip Street junction', 18]], att: [[1105, 455], [1110, 470]], def: [[891, 499], [887, 487]] },
    { bf: 1, zh: '天橋底', en: 'Under the Flyover', o: [[800, 500, 16, '啟福道天橋底', 'under the Kai Fuk Road Flyover', 18]], att: [[899, 483], [903, 495]], def: [[659, 527], [659, 499]] },
    { bf: 2, zh: '常怡道口', en: 'Sheung Yee Road', o: [[575, 480, 16, '常怡道口', 'Sheung Yee Road junction', 18]], att: [[665, 505], [660, 515]], def: [[455, 427], [487, 395]] },
    { bf: 2, zh: '警署外', en: 'Outside the Station', o: [[552, 336, 14, '兆業街', 'Siu Yip Street', 15], [497, 416, 14, '牛頭角警署外', 'outside Ngau Tau Kok Police Station', 15]], att: [[579, 455], [559, 487]], def: [[575, 171], [351, 367]] },
    { bf: 2, zh: '宏茂街口', en: 'Wang Mau Street', o: [[352, 500, 16, '宏茂街口', 'Wang Mau Street junction', 18]], att: [[429, 429], [445, 467]], def: [[231, 539], [247, 545]] },
    { bf: 2, zh: '零碳天地外', en: 'Zero Carbon Building', o: [[176, 590, 16, '零碳天地外', 'outside the Zero Carbon Building', 21]], att: [[255, 547], [229, 504]], def: [[67, 511], [63, 587]] } ],
  introZh: ['二〇一九年八月二十四日，星期六。', '觀塘遊行在駿業街遊樂場集合，終點是九龍灣的零碳天地。', '平日，這一區只有貨車和打工仔。', '下午，有人離開了原定的路線，在偉業街近牛頭角警署架起路障。', '捲閘一道接一道拉下來。'],
  introEn: ['Saturday, August 24, 2019.', 'The Kwun Tong march gathered at Tsun Yip Street Playground, bound for the Zero Carbon Building in Kowloon Bay.', 'On a working day there is nobody here but lorry drivers and factory hands.', 'In the afternoon some of the crowd left the route and put up barricades on Wai Yip Street, near Ngau Tau Kok Police Station.', 'One roller shutter after another came down.'],
  monoZh: { prot: '「我在這條街上班，每日都趕着離開。今日是第一次慢慢走。」', pol: '「工廠區的街又闊又直，甚麼也藏不住。他們也看得見我們。」' },
  monoEn: { prot: '“I work on this street, and every day I hurry to leave it. Today is the first time I have walked it slowly.”', pol: '“The streets here are wide and straight and hide nothing. They can see us too.”' },
  end: {
    A: { zh: '海濱', en: 'The Waterfront', txZh: ['隊伍在海濱散去。', '星期一早上，貨車又排滿了駿業街。'], txEn: ['The march broke up on the waterfront.', 'By Monday morning lorries lined Tsun Yip Street again.'] },
    B: { zh: '偉業街', en: 'Wai Yip Street', txZh: ['人群到不了九龍灣。', '偉業街上的鐵馬，要用貨車才搬得走。'], txEn: ['The crowd never reached Kowloon Bay.', 'It took a lorry to carry away the barriers on Wai Yip Street.'] },
    C: { zh: '警署對開', en: 'Opposite the Station', txZh: ['警署對開的路障被拆開了一個口。', '終點的草地上，一個人也沒有。'], txEn: ['A gap was opened in the barricade opposite the police station.', 'On the lawn at the finish, there was nobody.'] },
    D: { zh: '終點', en: 'The Finish', txZh: ['人群走到了零碳天地。', '草地很靜，聽得見遠處捲閘升起的聲音。'], txEn: ['The crowd reached the Zero Carbon Building.', 'The lawn was quiet. Far off, a roller shutter was going up.'] } },
  epiZh: ['二〇一九年八月二十四日的觀塘遊行由駿業街遊樂場出發，在零碳天地結束。', '部分人在偉業街近牛頭角警署架設路障，警方在下午五時許驅散。'],
  epiEn: ['The Kwun Tong march of August 24, 2019 set out from Tsun Yip Street Playground and ended at the Zero Carbon Building.', 'Some of the crowd put up barricades on Wai Yip Street near Ngau Tau Kok Police Station. Police dispersed them shortly after 5 p.m.']
};
/* ---------- 旺角 → 黃大仙：一夜之間由彌敦道走到龍翔道，方向固定向東 ---------- */
OPS.wongtaisin = {
  map: 'wongtaisin', att: 'prot', waves: 3, park: 1, mood0: 'neon', len: '45 至 85',
  size: { 32: { per: 16, tickets: 176, bonus: 15, ot: 45, dur: 480, cap: 0.3 }, 64: { per: 32, tickets: 750, bonus: 30, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 2366, bonus: 60, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '旺角 → 黃大仙', en: 'MONG KOK TO WONG TAI SIN', enS: 'Mong Kok to Wong Tai Sin', subZh: '向東走', subEn: 'Heading East', whenZh: '香港 · 2019 年 8 月 3 日至 4 日', whenEn: 'Hong Kong · August 3–4, 2019',
  bf: [
    { zh: '旺角', en: 'Mong Kok', whenZh: '2019 年 8 月 3 日 · 晚上九時', whenEn: 'August 3, 2019 · 9 p.m.', mood: ['neon', 'neon', 1] },
    { zh: '九龍城', en: 'Kowloon City', whenZh: '2019 年 8 月 3 日 · 晚上十時', whenEn: 'August 3, 2019 · 10 p.m.', mood: ['neon', 'op0n', 500],
      txZh: ['旺角的霓虹燈在身後一個一個變小。', '這邊的街很靜，食肆剛剛收爐。'], txEn: ['One by one the neon signs of Mong Kok shrank behind them.', 'The streets here were quiet. The restaurants had just turned off their stoves.'] },
    { zh: '黃大仙', en: 'Wong Tai Sin', whenZh: '2019 年 8 月 4 日 · 凌晨', whenEn: 'August 4, 2019 · Past Midnight', mood: ['op0n', 'op1', 600],
      txZh: ['屋邨的窗一格一格亮起來。', '有人由樓上往下看，有人穿着拖鞋走到街上。'], txEn: ['Window by window, the housing estate lit up.', 'Some looked down from upstairs. Some came down in their slippers.'] } ],
  S: [
    { bf: 0, zh: '彌敦道', en: 'Nathan Road', o: [[130, 112, 16, '彌敦道與亞皆老街', 'Nathan Road and Argyle Street', 13]], att: [[67, 187], [79, 187]], def: [[227, 179], [223, 191]] },
    { bf: 0, zh: '花園街口', en: 'Fa Yuen Street', o: [[271, 225, 16, '花園街口', 'Fa Yuen Street junction', 13]], att: [[195, 153], [185, 139]], def: [[383, 307], [379, 289]] },
    { bf: 0, zh: '鐵路橋邊', en: 'By the Railway', o: [[405, 322, 16, '染布房街口', 'Yim Po Fong Street junction', 13]], att: [[327, 259], [335, 251]], def: [[523, 395], [519, 411]] },
    { bf: 0, zh: '梭椏道口', en: 'Soares Avenue', o: [[558, 443, 16, '梭椏道口', 'Soares Avenue junction', 13]], att: [[479, 381], [485, 365]], def: [[671, 525], [667, 507]] },
    { bf: 0, zh: '加多利山腳', en: 'Kadoorie Hill', o: [[712, 552, 16, '加多利山腳', 'the foot of Kadoorie Hill', 13]], att: [[629, 493], [635, 477]], def: [[837, 599], [839, 581]] },
    { bf: 0, zh: '窩打老道口', en: 'Waterloo Road', o: [[868, 604, 16, '窩打老道口', 'Waterloo Road junction', 13]], att: [[783, 559], [780, 575]], def: [[967, 647], [963, 659]] },
    { bf: 1, zh: '登巴道口', en: 'Dunbar Road', o: [[1055, 697, 16, '登巴道口', 'Dunbar Road junction', 13]], att: [[971, 647], [979, 631]], def: [[1191, 721], [1177, 731]] },
    { bf: 1, zh: '亞皆老街', en: 'Argyle Street', o: [[1250, 752, 16, '九龍醫院對開', 'near Kowloon Hospital', 13]], att: [[1159, 715], [1155, 731]], def: [[1359, 799], [1367, 791]] },
    { bf: 1, zh: '天光道口', en: 'Tin Kwong Road', o: [[1455, 853, 16, '天光道口', 'Tin Kwong Road junction', 13]], att: [[1373, 795], [1379, 777]], def: [[1585, 891], [1581, 873]] },
    { bf: 1, zh: '九龍城警署外', en: 'Kowloon City Police Station', o: [[1660, 926, 16, '九龍城警署外', 'outside Kowloon City Police Station', 13]], att: [[1571, 891], [1567, 903]], def: [[1771, 963], [1749, 987]] },
    { bf: 1, zh: '科發道口', en: 'Forfar Road', o: [[1845, 915, 16, '科發道口', 'Forfar Road junction', 13]], att: [[1751, 939], [1747, 903]], def: [[1961, 851], [1947, 841]] },
    { bf: 1, zh: '太子道', en: 'Prince Edward Road', o: [[2005, 848, 16, '太子道西', 'Prince Edward Road West', 13]], att: [[1927, 783], [1927, 795]], def: [[2103, 779], [2067, 747]] },
    { bf: 1, zh: '衙前圍道口', en: 'Nga Tsin Wai Road', o: [[2137, 743, 16, '衙前圍道口', 'Nga Tsin Wai Road junction', 13]], att: [[2059, 811], [2049, 825]], def: [[2247, 657], [2237, 671]] },
    { bf: 1, zh: '九龍城', en: 'Kowloon City', o: [[2298, 612, 16, '九龍城廣場外', 'outside Kowloon City Plaza', 13]], att: [[2251, 699], [2263, 703]], def: [[2395, 545], [2391, 535]] },
    { bf: 2, zh: '寨城公園旁', en: 'The Walled City Park', o: [[2513, 669, 17, '寨城公園旁', 'beside the Walled City Park', 13]], att: [[2417, 645], [2425, 625]], def: [[2649, 693], [2635, 683]] },
    { bf: 2, zh: '東頭村道', en: 'Tung Tau Tsuen Road', o: [[2735, 690, 16, '東頭村道', 'Tung Tau Tsuen Road', 13]], att: [[2633, 685], [2639, 669]], def: [[2841, 621], [2831, 607]] },
    { bf: 2, zh: '東頭邨', en: 'Tung Tau Estate', o: [[2910, 565, 16, '東頭邨', 'Tung Tau Estate', 13]], att: [[2835, 637], [2835, 619]], def: [[3047, 545], [3049, 567]] },
    { bf: 2, zh: '鳳舞街口', en: 'Fung Mo Street', o: [[3118, 543, 16, '鳳舞街口', 'Fung Mo Street junction', 13]], att: [[3027, 575], [3023, 563]], def: [[3243, 523], [3235, 507]] },
    { bf: 2, zh: '大同街', en: 'Tai Tung Street', o: [[3230, 655, 16, '大同街', 'Tai Tung Street', 13]], att: [[3157, 581], [3143, 591]], def: [[3315, 753], [3297, 757]] },
    { bf: 2, zh: '大成街', en: 'Tai Shing Street', o: [[3400, 741, 16, '大成街', 'Tai Shing Street', 13]], att: [[3301, 755], [3317, 769]], def: [[3541, 745], [3527, 735]] },
    { bf: 2, zh: '黃大仙警署外', en: 'Wong Tai Sin Police Station', o: [[3592, 742, 16, '沙田坳道口', 'Shatin Pass Road junction', 13]], att: [[3495, 759], [3495, 733]], def: [[3625, 640], [3695, 783]] },
    { bf: 2, zh: '睦鄰街', en: 'Muk Lun Street', o: [[3700, 565, 16, '睦鄰街', 'Muk Lun Street', 13]], att: [[3629, 641], [3615, 651]], def: [[3753, 441], [3763, 455]] },
    { bf: 2, zh: '黃大仙站外', en: 'Wong Tai Sin Station', o: [[3673, 353, 16, '龍翔道', 'Lung Cheung Road', 16]], att: [[3747, 427], [3751, 415]], def: [[3587, 247], [3580, 255]] } ],
  introZh: ['二〇一九年八月三日，星期六。', '晚上九時許，警方在旺角清場。', '有人沒有回家，轉身向東走。', '他們要去的是黃大仙，走路要經過九龍城。', '大約四公里的路，中間隔着一個熟睡的九龍。'],
  introEn: ['Saturday, August 3, 2019.', 'Shortly after nine in the evening, police cleared the streets of Mong Kok.', 'Some people did not go home. They turned and walked east.', 'They were heading for Wong Tai Sin, and the way there runs through Kowloon City.', 'About four kilometres, with a sleeping Kowloon in between.'],
  monoZh: { prot: '「地鐵不敢坐，巴士等不到。那就走吧，反正一路上都有人。」', pol: '「在旺角剛剛收隊，對講機又響了。這次說的是黃大仙。」' },
  monoEn: { prot: '“We did not dare take the train and no bus was coming. So we walked. There were people all along the way.”', pol: '“We had only just stood down in Mong Kok when the radio went again. This time it said Wong Tai Sin.”' },
  end: {
    A: { zh: '旺角的橫街', en: 'Side Streets of Mong Kok', txZh: ['人群散入旺角的橫街。', '霓虹燈照樣亮到凌晨。'], txEn: ['The crowd slipped away into the side streets of Mong Kok.', 'The neon stayed on past midnight, as it always does.'] },
    B: { zh: '糖水舖', en: 'The Dessert Shop', txZh: ['人群到了九龍城，再也走不下去。', '一間糖水舖開着門，讓他們坐了一會。'], txEn: ['The crowd got as far as Kowloon City and could go no further.', 'A dessert shop had its door open and let them sit for a while.'] },
    C: { zh: '屋邨的燈', en: 'Lights in the Estate', txZh: ['黃大仙的燈全部亮着。', '最後一條街，走到天亮也走不完。'], txEn: ['Every light in Wong Tai Sin was on.', 'The last street would not end, even by daybreak.'] },
    D: { zh: '龍翔道', en: 'Lung Cheung Road', txZh: ['人群到了龍翔道。', '街坊穿着拖鞋站在路邊，問他們吃了飯沒有。'], txEn: ['The crowd reached Lung Cheung Road.', 'People from the estate stood at the roadside in slippers and asked whether they had eaten.'] } },
  epiZh: ['二〇一九年八月三日晚，部分示威者由旺角步行往九龍城，再前往黃大仙警署。', '午夜前後，黃大仙站外有市民包圍警車；凌晨零時許，警方在東頭村道與沙田坳道交界施放催淚彈。', '凌晨一時許，龍翔道往荃灣方向不能通車。'],
  epiEn: ['On the night of August 3, 2019, some protesters walked from Mong Kok to Kowloon City and on to Wong Tai Sin Police Station.', 'Around midnight, residents surrounded a police vehicle outside Wong Tai Sin Station. Shortly after, tear gas was fired at the junction of Tung Tau Tsuen Road and Shatin Pass Road.', 'By about one in the morning, Lung Cheung Road was blocked in the direction of Tsuen Wan.']
};
/* ---------- 圍魏救趙：聲援理大的人群由旺角南沿彌敦道走到佐敦，終點在加士居道天橋上下，始終留在校園以外 ---------- */
OPS.yaumatei = {
  map: 'yaumatei', att: 'prot', waves: 3, park: 1, mood0: 'op0', len: '15 至 35',
  size: { 32: { per: 16, tickets: 78, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 278, bonus: 28, ot: 60, dur: 600, cap: 0.75 }, 128: { per: 64, tickets: 1077, bonus: 56, ot: 75, dur: 720, cap: 0.75 } },
  score: OP_SCORE, resZh: '本局結果', resEn: 'THIS MATCH',
  zh: '圍魏救趙', en: 'OPERATION RESCUE POLYU', enS: 'Operation Rescue PolyU', subZh: '校園之外', subEn: 'Outside the Campus', whenZh: '香港 · 2019 年 11 月 18 日', whenEn: 'Hong Kong · November 18, 2019',
  bf: [
    { zh: '旺角南', en: 'Mong Kok South', whenZh: '2019 年 11 月 18 日 · 傍晚', whenEn: 'November 18, 2019 · Evening', mood: ['op0', 'neon', 420] },
    { zh: '油麻地', en: 'Yau Ma Tei', whenZh: '2019 年 11 月 18 日 · 入夜', whenEn: 'November 18, 2019 · Nightfall', mood: ['neon', 'neon', 1],
      txZh: ['油麻地站的出口全部關了。', '彌敦道上鋪滿磚頭，走路要看着腳下。'], txEn: ['Every exit of Yau Ma Tei Station was closed.', 'Nathan Road was covered in bricks. You had to watch your feet.'] },
    { zh: '佐敦', en: 'Jordan', whenZh: '2019 年 11 月 18 日 · 深夜', whenEn: 'November 18, 2019 · Late Night', mood: ['neon', 'op0s', 600],
      txZh: ['理大就在東面，不到一公里。', '看得見煙，聽得見聲音，走不過去。'], txEn: ['PolyU was to the east, less than a kilometre away.', 'You could see the smoke and hear the noise. You could not get through.'] } ],
  S: [
    { bf: 0, zh: '登打士街口', en: 'Dundas Street', o: [[372, 62, 16, '登打士街口', 'Dundas Street junction', 15]], att: [[299, 23], [307, 35]], def: [[395, 163], [383, 167]] },
    { bf: 0, zh: '碧街口', en: 'Pitt Street', o: [[406, 250, 16, '碧街口', 'Pitt Street junction', 15]], att: [[384, 160], [383, 150]], def: [[439, 375], [358, 345]] },
    { bf: 1, zh: '油麻地站外', en: 'Yau Ma Tei Station', o: [[430, 342, 16, '窩打老道口', 'Waterloo Road junction', 15]], att: [[407, 247], [399, 255]], def: [[451, 475], [551, 291]] },
    { bf: 1, zh: '彌敦道', en: 'Nathan Road', o: [[462, 558, 16, '彌敦道中段', 'the middle of Nathan Road', 15]], att: [[439, 463], [457, 455]], def: [[487, 695], [493, 679]] },
    { bf: 1, zh: '天橋底', en: 'Under the Flyover', o: [[492, 775, 16, '加士居道天橋底', 'under the Gascoigne Road Flyover', 15]], att: [[471, 679], [479, 671]], def: [[511, 903], [583, 863]] },
    { bf: 2, zh: '西貢街口', en: 'Saigon Street', o: [[511, 990, 16, '西貢街口', 'Saigon Street junction', 15]], att: [[497, 891], [507, 877]], def: [[525, 1131], [511, 1121]] },
    { bf: 2, zh: '佐敦道口', en: 'Jordan Road', o: [[524, 1168, 16, '佐敦道口', 'Jordan Road junction', 15]], att: [[507, 1071], [519, 1067]], def: [[647, 1143], [391, 1203]] },
    { bf: 2, zh: '覺士道口', en: "Cox's Road", o: [[663, 1110, 15, '覺士道口', "Cox's Road junction", 18]], att: [[585, 1179], [575, 1193]], def: [[775, 1029], [765, 1043]] },
    { bf: 2, zh: '橋上橋下', en: 'Above and Below', o: [[882, 1024, 14, '加士居道天橋上', 'on the Gascoigne Road Flyover', 15, 1], [705, 955, 14, '拔萃女書院外', "outside Diocesan Girls' School", 15]], att: [[771, 1031], [623, 899]], def: [[879, 1039], [859, 923]] } ],
  introZh: ['二〇一九年十一月十八日，星期一。', '理工大學被圍困，校園裡的人出不來。', '校園外面，市民由四面八方來到油尖旺。', '有人說，這叫圍魏救趙。', '彌敦道上一塊一塊磚頭，由旺角一直鋪到佐敦。', '向東看，理大在那個方向。'],
  introEn: ['Monday, November 18, 2019.', 'PolyU was under siege. The people inside could not get out.', 'Outside the campus, people came to Yau Ma Tei, Tsim Sha Tsui and Mong Kok from every direction.', 'There is an old saying for this: besiege one city to save another.', 'Brick by brick, Nathan Road was covered from Mong Kok down to Jordan.', 'Look east. PolyU is over there.'],
  monoZh: { prot: '「我的朋友在裡面。我進不去，只好把外面弄得大聲一點，讓他聽得見。」', pol: '「封鎖線有兩面。一面對着校園，一面對着整個九龍。」' },
  monoEn: { prot: '“My friend is in there. I cannot get in, so I make as much noise as I can out here, and hope he hears it.”', pol: '“A cordon has two sides. One faces the campus. The other faces the whole of Kowloon.”' },
  end: {
    A: { zh: '旺角南', en: 'Mong Kok South', txZh: ['人群停在旺角南。', '校園外的路，仍然封着。'], txEn: ['The crowd stopped at the south end of Mong Kok.', 'The roads around the campus stayed closed.'] },
    B: { zh: '油麻地', en: 'Yau Ma Tei', txZh: ['人群停在天橋之前。', '有人舉起手機的燈，向東面揮了很久。'], txEn: ['The crowd stopped short of the flyover.', 'Someone held up a phone light and waved it towards the east for a long time.'] },
    C: { zh: '佐敦道', en: 'Jordan Road', txZh: ['人群走到佐敦，看得見遠處的煙。', '差的只是幾條馬路。'], txEn: ['The crowd reached Jordan and could see the smoke in the distance.', 'They were only a few roads short.'] },
    D: { zh: '加士居道', en: 'Gascoigne Road', txZh: ['人群站在天橋上下。', '燈光、雨傘、喊聲，全部朝着同一個方向。'], txEn: ['The crowd stood on the flyover and beneath it.', 'The lights, the umbrellas and the shouting all pointed one way.'] } },
  epiZh: ['二〇一九年十一月十八日，理工大學被警方包圍期間，大批市民到油麻地、佐敦和尖沙咀一帶聲援。', '佐敦道、加士居道天橋一帶發生衝突，警方施放催淚彈驅散人群。', '這張地圖只呈現校園外面的街道。'],
  epiEn: ['On November 18, 2019, while police surrounded PolyU, large numbers of people gathered in Yau Ma Tei, Jordan and Tsim Sha Tsui in support of those inside.', 'There were clashes around Jordan Road and the Gascoigne Road Flyover, and police used tear gas to disperse the crowd.', 'This map shows only the streets outside the campus.']
};
/* ---------- 深水埗之戰：下午由楓樹街遊樂場沿長沙灣道走到欽州街，入夜圍住深水埗警署外的街口 ---------- */
OPS.shamshuipo = {
  map: 'shamshuipo', att: 'prot', waves: 3, park: 1, mood0: 'sum2', len: '15 至 30',
  size: { 32: { per: 16, tickets: 66, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 256, bonus: 28, ot: 60, dur: 600, cap: 0.75 }, 128: { per: 64, tickets: 1236, bonus: 56, ot: 75, dur: 720, cap: 0.75 } },
  score: OP_SCORE,
  zh: '深水埗之戰', en: 'THE BATTLE OF SHAM SHUI PO', enS: 'the Battle of Sham Shui Po', subZh: '排檔', subEn: 'The Stalls', whenZh: '香港 · 2019 年 8 月', whenEn: 'Hong Kong · August 2019',
  bf: [
    { zh: '長沙灣道', en: 'Cheung Sha Wan Road', whenZh: '2019 年 8 月 11 日 · 下午', whenEn: 'August 11, 2019 · Afternoon', mood: ['sum2', 'polyu', 800] },
    { zh: '欽州街', en: 'Yen Chow Street', whenZh: '2019 年 8 月 5 日 · 黃昏', whenEn: 'August 5, 2019 · Dusk', mood: ['polyu', 'op0', 500],
      txZh: ['排檔收了，帆布還撐着。', '再往前走，街闊了，人也顯得少了。'], txEn: ['The stalls had packed up, though their canvas was still stretched.', 'Further on the street widened, and the crowd seemed to thin.'] },
    { zh: '荔枝角道', en: 'Lai Chi Kok Road', whenZh: '2019 年 8 月 5 日 · 入夜', whenEn: 'August 5, 2019 · Nightfall', mood: ['op0', 'neon', 420],
      txZh: ['警署的圍牆裡射出一道白光。', '牆外有人用綠色的激光回應。'], txEn: ['A white beam shone out from behind the police station wall.', 'From outside, green lasers answered it.'] } ],
  S: [
    { bf: 0, zh: '楓樹街遊樂場外', en: 'Maple Street Playground', o: [[831, 588, 16, '黃竹街口', 'Wong Chuk Street junction', 18]], att: [[875, 671], [855, 679]], def: [[755, 515], [751, 531]] },
    { bf: 0, zh: '南昌街口', en: 'Nam Cheong Street', o: [[690, 470, 16, '南昌街口', 'Nam Cheong Street junction', 18]], att: [[770, 535], [771, 523]], def: [[595, 379], [591, 395]] },
    { bf: 0, zh: '排檔', en: 'The Stalls', o: [[558, 355, 14, '長沙灣道', 'Cheung Sha Wan Road', 15], [529, 425, 14, '鴨寮街', 'Apliu Street', 15]], att: [[640, 415], [606, 484]], def: [[435, 259], [395, 383]] },
    { bf: 1, zh: '欽州街口', en: 'Yen Chow Street', o: [[408, 222, 16, '欽州街口', 'Yen Chow Street junction', 18]], att: [[490, 290], [480, 300]], def: [[311, 139], [479, 119]] },
    { bf: 1, zh: '西九龍中心外', en: 'Dragon Centre', o: [[302, 348, 16, '西九龍中心外', 'outside Dragon Centre', 18]], att: [[371, 271], [359, 267]], def: [[207, 447], [219, 455]] },
    { bf: 2, zh: '深水埗警署外', en: 'The Police Station', o: [[212, 452, 16, '荔枝角道口', 'Lai Chi Kok Road junction', 15]], att: [[280, 375], [267, 375]], def: [[107, 379], [123, 551]] },
    { bf: 2, zh: '桂林街口', en: 'Kweilin Street', o: [[329, 557, 16, '桂林街口', 'Kweilin Street junction', 21]], att: [[255, 487], [251, 499]], def: [[431, 635], [423, 647]] } ],
  introZh: ['二〇一九年八月，深水埗。', '十一日的遊行由楓樹街遊樂場出發，沿長沙灣道走到欽州街。', '六日之前，深水埗警署外也圍滿了人。', '這張地圖把兩天按街道的次序排在一起：先是下午的遊行，然後是警署外的一夜。', '鴨寮街的檔主說，今日早點收檔。'],
  introEn: ['August 2019, Sham Shui Po.', 'The march on the 11th set out from Maple Street Playground and followed Cheung Sha Wan Road to Yen Chow Street.', 'Six days earlier, crowds had surrounded Sham Shui Po Police Station.', 'This map sets the two days side by side in the order of the streets: first the afternoon march, then the night outside the station.', 'On Apliu Street, a stallholder said he was packing up early today.'],
  monoZh: { prot: '「這裡買得到最便宜的口罩、電池和手電筒。檔主看了我一眼，沒有收錢。」', pol: '「警署只有一道門。外面的人多到看不見街口。」' },
  monoEn: { prot: '“You can buy the cheapest masks, batteries and torches here. The stallholder looked at me and would not take my money.”', pol: '“The station has one gate. There are so many people outside that I cannot see the junction.”' },
  end: {
    A: { zh: '南昌街', en: 'Nam Cheong Street', txZh: ['遊行在南昌街散去。', '排檔第二天照常開檔。'], txEn: ['The march broke up at Nam Cheong Street.', 'The stalls opened as usual the next day.'] },
    B: { zh: '商場外面', en: 'Outside the Mall', txZh: ['人群停在商場外面。', '行人天橋上站滿了街坊。'], txEn: ['The crowd stopped outside the mall.', 'The footbridge was packed with people from the neighbourhood.'] },
    C: { zh: '綠色的光', en: 'Green Light', txZh: ['人群圍住了警署，又被煙霧推開。', '綠色的光點在牆上晃了一整夜。'], txEn: ['The crowd surrounded the station and was pushed back by the smoke.', 'Dots of green light moved across the wall all night.'] },
    D: { zh: '警署四面', en: 'On All Sides', txZh: ['警署四面的街道都是人。', '凌晨，有人坐在路邊，吃一碗剛剛煮好的麵。'], txEn: ['There were people on every street around the station.', 'In the small hours, someone sat at the kerb and ate a bowl of noodles, just cooked.'] } },
  epiZh: ['二〇一九年八月五日入夜，示威者在荔枝角道與欽州街交界集結，包圍深水埗警署，警方施放大量催淚彈。', '八月十一日，深水埗再有遊行，由楓樹街遊樂場出發，沿長沙灣道前進。', '這張地圖按地理位置重新編排了兩天的次序。'],
  epiEn: ['On the night of August 5, 2019, protesters gathered at the junction of Lai Chi Kok Road and Yen Chow Street and surrounded Sham Shui Po Police Station. Police fired a great deal of tear gas.', 'On August 11 there was another march in Sham Shui Po, from Maple Street Playground along Cheung Sha Wan Road.', 'This map rearranges the two days by where they happened.']
};
/* ---------- 屯門之戰：警方由 V City 對開沿鄉事會路推進，經公園和輕鐵站，最後到大會堂、屯喜路一帶 ---------- */
OPS.tuenmun = {
  map: 'tuenmun', att: 'pol', waves: 3, park: 1, mood0: 'cwb', len: '20 至 35',
  size: { 32: { per: 16, tickets: 108, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 155, bonus: 38, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 399, bonus: 76, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '屯門之戰', en: 'THE BATTLE OF TUEN MUN', enS: 'the Battle of Tuen Mun', subZh: '河邊', subEn: 'By the River', whenZh: '香港 · 2019 年 9 月及 10 月', whenEn: 'Hong Kong · September and October 2019',
  bf: [
    { zh: '屯門站', en: 'Tuen Mun Station', whenZh: '2019 年 9 月 21 日 · 下午', whenEn: 'September 21, 2019 · Afternoon', mood: ['cwb', 'cwb', 1] },
    { zh: '市中心', en: 'Town Centre', whenZh: '2019 年 9 月 21 日 · 傍晚', whenEn: 'September 21, 2019 · Evening', mood: ['cwb', 'sum2', 700],
      txZh: ['輕鐵的路軌在市中心打了一個彎。', '月台上沒有列車，只有人。'], txEn: ['The Light Rail tracks bend through the town centre.', 'There was no train at the platform, only people.'] },
    { zh: '大會堂', en: 'The Town Hall', whenZh: '2019 年 10 月 1 日 · 傍晚', whenEn: 'October 1, 2019 · Evening', mood: ['sum2', 'polyu', 700],
      txZh: ['十天之後，人群又聚在大會堂外面。', '佈告板上貼着一張音樂會的海報。'], txEn: ['Ten days later, the crowd gathered outside the Town Hall again.', 'A concert poster was still up on the noticeboard.'] } ],
  S: [
    { bf: 0, zh: 'V City 對開', en: 'Outside V City', o: [[397, 148, 14, '鄉事會路北段', 'Heung Sze Wui Road (north)', 20]], att: [[415, 31], [423, 39]], def: [[407, 223], [419, 219]] },
    { bf: 0, zh: '屯門站外', en: 'Tuen Mun Station', o: [[400, 309, 14, '杯渡路口', 'Pui To Road junction', 24]], att: [[499, 243], [283, 311]], def: [[330, 372], [463, 367]] },
    { bf: 0, zh: '屯門公園', en: 'Tuen Mun Park', o: [[260, 470, 14, '公園湖邊', 'by the park lake', 24]], att: [[311, 367], [299, 363]], def: [[223, 539], [251, 551]] },
    { bf: 1, zh: '屯門河畔', en: 'The Riverside', o: [[270, 605, 15, '河畔', 'the riverside', 24]], att: [[253, 539], [235, 531]], def: [[417, 605], [399, 605]] },
    { bf: 1, zh: '市中心輕鐵站', en: 'Town Centre Stop', o: [[438, 604, 14, '市中心輕鐵站', 'Town Centre Light Rail stop', 24]], att: [[385, 500], [400, 490]], def: [[467, 671], [435, 679]] },
    { bf: 1, zh: '鄉事會路', en: 'Heung Sze Wui Road', o: [[478, 755, 14, '屯興路口', 'Tuen Hing Road junction', 24]], att: [[467, 635], [487, 635]], def: [[560, 755], [483, 835]] },
    { bf: 2, zh: '大會堂外', en: 'The Town Hall', o: [[585, 640, 14, '屯門大會堂外', 'outside Tuen Mun Town Hall', 24]], att: [[560, 742], [595, 731]], def: [[647, 595], [555, 571]] },
    { bf: 2, zh: '屯喜路', en: 'Tuen Hi Road', o: [[733, 640, 14, '屯喜路', 'Tuen Hi Road', 24]], att: [[665, 735], [680, 740]], def: [[727, 567], [719, 575]] },
    { bf: 2, zh: '市廣場外', en: 'Tuen Mun Town Plaza', o: [[660, 515, 14, '屯匯街', 'Tuen Wui Street', 28]], att: [[735, 607], [723, 615]], def: [[587, 495], [583, 531]] } ],
  introZh: ['二〇一九年九月二十一日，星期六。', '人群經過屯門公園和河邊。', '公園裡有人放風箏，有人推着嬰兒車，有人戴着頭盔。', '輕鐵的路軌穿過市中心，兩旁是商場和行人天橋。', '十天之後的國慶日，這裡又是另一場。'],
  introEn: ['Saturday, September 21, 2019.', 'The crowd passed the park and the river.', 'In the park there were people flying kites, people pushing prams and people wearing helmets.', 'The Light Rail runs through the town centre, between malls and footbridges.', 'Ten days later, on National Day, it happened here again.'],
  monoZh: { prot: '「我在這個公園學會踩單車。今日我在同一條路上跑，沒有回頭。」', pol: '「河的這邊是我們，那邊也是我們。中間是公園，公園裡甚麼人都有。」' },
  monoEn: { prot: '“I learned to ride a bicycle in this park. Today I ran along the same path and did not look back.”', pol: '“We hold this side of the river and the far side too. In between is the park, and in the park there is everybody.”' },
  end: {
    A: { zh: '公園外面', en: 'Outside the Park', txZh: ['警方停在公園外面。', '天黑之前，放風箏的人把線慢慢收回來。'], txEn: ['The police stopped outside the park.', 'Before dark, the people with kites wound in their lines.'] },
    B: { zh: '月台', en: 'The Platform', txZh: ['月台一直沒有清空。', '最後一班列車始終沒有來。'], txEn: ['The platform was never cleared.', 'The last train never came.'] },
    C: { zh: '大會堂的燈', en: 'Lights in the Town Hall', txZh: ['大會堂的燈亮了。', '門外的人沒有進去，也沒有走。'], txEn: ['The lights came on in the Town Hall.', 'The people at the door did not go in, and did not leave.'] },
    D: { zh: '沿河', en: 'Along the River', txZh: ['人群沿着屯門河散去。', '水很靜，映着市中心的燈。'], txEn: ['The crowd drifted away along the river.', 'The water was still and held the lights of the town.'] } },
  epiZh: ['二〇一九年九月二十一日，屯門公園、輕鐵站和市中心一帶發生衝突。', '十月一日，示威者在屯門政府合署附近聚集，其後在鄉事會路近 V City 築起路障，最後沿屯門河散去。', '這張地圖結合了兩天的街景。'],
  epiEn: ['On September 21, 2019, there were clashes around Tuen Mun Park, the Light Rail stop and the town centre.', 'On October 1, protesters gathered near the Tuen Mun Government Offices, later put up barricades on Heung Sze Wui Road near V City, and finally dispersed along the Tuen Mun River.', 'This map combines the two days.']
};
/* ---------- 北角之戰：白衣人由天后沿英皇道的電車路推進，經炮台山到明園西街和新光戲院外。攻方以白衣人為主，警察只有四個（編成見 CFG.GANG_N） ---------- */
OPS.northpoint = {
  map: 'northpoint', att: 'pol', gang: 1, max: 64, waves: 3, park: 1, mood0: 'polyu', len: '25 至 45',          // max：白衣人以近身武器為主，人再多就攻不進去，這一場最多 64 人
  size: { 32: { per: 16, tickets: 211, bonus: 18, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 519, bonus: 40, ot: 60, dur: 600, cap: 0.45 } },
  score: OP_SCORE,
  zh: '北角之戰', en: 'THE BATTLE OF NORTH POINT', enS: 'the Battle of North Point', subZh: '叮叮', subEn: 'Ding Ding', whenZh: '香港 · 2019 年 8 月及 9 月', whenEn: 'Hong Kong · August and September 2019',
  bf: [
    { zh: '天后', en: 'Tin Hau', whenZh: '2019 年 9 月 15 日 · 黃昏', whenEn: 'September 15, 2019 · Dusk', mood: ['polyu', 'op0', 600] },
    { zh: '炮台山', en: 'Fortress Hill', whenZh: '2019 年 9 月 15 日 · 入夜', whenEn: 'September 15, 2019 · Nightfall', mood: ['op0', 'neon', 500],
      txZh: ['電車停在站與站之間。', '遠處有人用木棍敲着路軌，叮、叮，一下比一下近。'], txEn: ['The trams had stopped between stops.', 'Far down the line somebody was hitting the rails with a stick. Ding. Ding. Each one nearer than the last.'] },
    { zh: '北角', en: 'North Point', whenZh: '2019 年 8 月 5 日 · 晚上', whenEn: 'August 5, 2019 · Night', mood: ['neon', 'neon', 1],
      txZh: ['八月那一晚，這個街口出現過一批持棍的白衣人。', '街坊都記得。'], txEn: ['One night in August, a group of men in white shirts carrying sticks appeared at this junction.', 'The neighbourhood remembers.'] } ],
  S: [
    { bf: 0, zh: '天后站外', en: 'Tin Hau Station', o: [[210, 1214, 14, '天后站外', 'outside Tin Hau Station', 16]], att: [[115, 1283], [119, 1299]], def: [[235, 1151], [199, 1151]] },
    { bf: 0, zh: '英皇道南段', en: "King's Road (South)", o: [[285, 1060, 14, '英皇道南段', "King's Road (south)", 24]], att: [[253, 1151], [237, 1145]], def: [[291, 915], [299, 931]] },
    { bf: 0, zh: '永興街口', en: 'Wing Hing Street', o: [[299, 900, 14, '永興街口', 'Wing Hing Street junction', 24]], att: [[263, 1015], [275, 1019]], def: [[299, 815], [219, 903]] },
    { bf: 0, zh: '木星街口', en: 'Jupiter Street', o: [[299, 777, 14, '木星街口', 'Jupiter Street junction', 24]], att: [[299, 883], [309, 869]], def: [[303, 649], [319, 655]] },
    { bf: 0, zh: '炮台山站外', en: 'Fortress Hill Station', o: [[310, 650, 14, '炮台山站外', 'outside Fortress Hill Station', 24]], att: [[303, 771], [291, 763]], def: [[347, 583], [323, 579]] },
    { bf: 1, zh: '艇街口', en: 'Boat Street', o: [[393, 537, 14, '艇街口', 'Boat Street junction', 24]], att: [[321, 613], [337, 619]], def: [[477, 427], [481, 445]] },
    { bf: 1, zh: '炮台山道口', en: 'Fortress Hill Road', o: [[487, 415, 14, '炮台山道口', 'Fortress Hill Road junction', 24]], att: [[408, 504], [419, 511]], def: [[560, 358], [519, 499]] },
    { bf: 1, zh: '長康街口', en: 'Cheung Hong Street', o: [[590, 347, 14, '長康街口', 'Cheung Hong Street junction', 24]], att: [[509, 405], [511, 387]], def: [[699, 323], [715, 329]] },
    { bf: 1, zh: '北角道', en: 'North Point Road', o: [[697, 325, 13, '英皇道', "King's Road", 13], [801, 234, 13, '春秧街', 'Chun Yeung Street', 13]], att: [[587, 363], [711, 225]], def: [[794, 307], [895, 215]] },
    { bf: 2, zh: '明園西街', en: 'Ming Yuen Western Street', o: [[912, 285, 14, '明園西街口', 'Ming Yuen Western Street junction', 18]], att: [[795, 311], [803, 319]], def: [[979, 275], [915, 355]] },
    { bf: 2, zh: '新光戲院外', en: 'Sunbeam Theatre', o: [[1062, 249, 14, '新光戲院外', 'outside Sunbeam Theatre', 26]], att: [[947, 267], [955, 283]], def: [[1139, 223], [1091, 327]] } ],
  introZh: ['天后、炮台山、北角，都在同一條英皇道上。', '二〇一九年八月五日晚，明園西街口有持棍的白衣人與示威者衝突。', '九月十五日，炮台山和北角的街頭再有衝突。', '這張地圖把兩晚放在同一條電車路上。', '今晚沿着路軌走過來的不是電車，是一群白衣人。', '叮叮兩聲，下一站是北角。'],
  introEn: ['Tin Hau, Fortress Hill and North Point all lie along one King\'s Road.', 'On the night of August 5, 2019, men in white shirts carrying sticks clashed with protesters at Ming Yuen Western Street.', 'On September 15 there was more trouble on the streets of Fortress Hill and North Point.', 'This map puts the two nights on the same tram line.', 'What comes along the tracks tonight is not a tram. It is a crowd in white shirts.', 'Two rings of the bell. Next stop, North Point.'],
  monoZh: { prot: '「平時坐電車去北角，一路都在打瞌睡。今晚走路去，每一步都要回頭望。」', pol: '「出門的時候，兒子問我為甚麼帶着藤條。我說，去教訓人。他沒有再問。」' },
  monoEn: { prot: '“On the tram to North Point I always doze off. Tonight we walked it, and I looked behind me at every step.”', pol: '“When I left home, my boy asked why I was taking the cane. I said I was going to teach someone a lesson. He did not ask again.”' },
  end: {
    A: { zh: '天后', en: 'Tin Hau', txZh: ['白衣人停在天后。', '電車又再開動，乘客一個也沒有。'], txEn: ['The white shirts got no further than Tin Hau.', 'The trams moved off again without a single passenger.'] },
    B: { zh: '炮台山', en: 'Fortress Hill', txZh: ['白衣人在炮台山散去。', '站口的燈關了，人群在路軌兩旁坐下來。'], txEn: ['The white shirts drifted away at Fortress Hill.', 'The lights at the station entrance went out. The crowd sat down on both sides of the tracks.'] },
    C: { zh: '街口', en: 'The Junction', txZh: ['明園西街口靜了下來。', '地上有一枝折斷的木棍，沒有人去撿。'], txEn: ['The junction at Ming Yuen Western Street went quiet.', 'A broken stick lay on the ground. Nobody picked it up.'] },
    D: { zh: '下一站', en: 'Next Stop', txZh: ['英皇道重新通車。', '電車輾過路軌上的西瓜皮。', '叮叮兩聲，沒有人上車。'], txEn: ['King\'s Road reopened.', 'A tram ran over the melon rind on the tracks.', 'Two rings of the bell. Nobody got on.'] } },
  epiZh: ['二〇一九年八月五日晚，北角明園西街與英皇道交界，有持棍的白衣人與示威者發生衝突。', '九月十五日晚，北角英皇道和炮台山一帶再有人受襲，防暴警察到場。', '遊戲中的白衣暴徒和西瓜佬都是虛構角色。'],
  epiEn: ['On the night of August 5, 2019, men in white shirts carrying sticks clashed with protesters where Ming Yuen Western Street meets King\'s Road in North Point.', 'On the night of September 15, people were attacked again around King\'s Road and Fortress Hill, and riot police were sent in.', 'The White-shirt Thugs and the Melon Man in this game are fictional characters.']
};
/* ---------- 將軍澳之戰：警方由車站沿唐俊街走到唐明街和尚德邨外。據點和出生位置全部離開悼念處三十米以上 ---------- */
OPS.tko = {
  map: 'tko', att: 'pol', waves: 3, park: 1, mood0: 'op0n', len: '15 至 25',
  size: { 32: { per: 16, tickets: 98, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 150, bonus: 40, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 353, bonus: 80, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '將軍澳之戰', en: 'THE BATTLE OF TSEUNG KWAN O', enS: 'the Battle of Tseung Kwan O', subZh: '燭光', subEn: 'Candlelight', whenZh: '香港 · 2019 年 11 月 8 日晚', whenEn: 'Hong Kong · The Night of November 8, 2019',
  bf: [
    { zh: '車站外', en: 'Outside the Station', whenZh: '2019 年 11 月 8 日 · 晚上九時', whenEn: 'November 8, 2019 · 9 p.m.', mood: ['op0n', 'op0n', 1] },
    { zh: '唐明街', en: 'Tong Ming Street', whenZh: '2019 年 11 月 8 日 · 晚上十時半', whenEn: 'November 8, 2019 · 10.30 p.m.', mood: ['op0n', 'op1', 400],
      txZh: ['附近一段街燈忽然熄滅。', '路邊仍然有光，是蠟燭。'], txEn: ['A stretch of streetlights nearby suddenly went dark.', 'There was still light along the pavement. It came from candles.'] },
    { zh: '尚德邨', en: 'Sheung Tak Estate', whenZh: '2019 年 11 月 8 日 · 深夜', whenEn: 'November 8, 2019 · Late Night', mood: ['op1', 'op1', 1],
      txZh: ['獻花的人沿着欄杆慢慢走。', '沒有人說話。'], txEn: ['People with flowers walked slowly along the railings.', 'Nobody spoke.'] } ],
  S: [
    { bf: 0, zh: '將軍澳站外', en: 'Tseung Kwan O Station', o: [[466, 811, 14, '寶邑路', 'Po Yap Road', 24]], att: [[359, 823], [355, 811]], def: [[535, 779], [547, 811]] },
    { bf: 0, zh: '唐俊街口', en: 'Tong Chun Street', o: [[612, 765, 14, '唐俊街口', 'Tong Chun Street junction', 24]], att: [[515, 803], [519, 817]], def: [[607, 687], [679, 727]] },
    { bf: 0, zh: '唐德街口', en: 'Tong Tak Street', o: [[570, 570, 14, '唐德街口', 'Tong Tak Street junction', 24]], att: [[595, 675], [607, 671]], def: [[547, 499], [495, 587]] },
    { bf: 1, zh: '唐俊街', en: 'Tong Chun Street (north)', o: [[536, 472, 14, '唐俊街北段', 'Tong Chun Street (north)', 24]], att: [[567, 575], [551, 583]], def: [[515, 407], [483, 419]] },
    { bf: 1, zh: '唐明街口', en: 'Tong Ming Street', o: [[517, 357, 14, '唐明街口', 'Tong Ming Street junction', 24]], att: [[543, 459], [527, 463]], def: [[447, 383], [440, 365]] },
    { bf: 2, zh: '尚德商場外', en: 'Sheung Tak Shopping Centre', o: [[388, 401, 14, '尚德商場外', 'outside Sheung Tak Shopping Centre', 24]], att: [[495, 383], [499, 395]], def: [[315, 431], [315, 419]] },
    { bf: 2, zh: '尚德邨', en: 'Sheung Tak Estate', o: [[486, 262, 14, '屋邨空地', 'the open space in the estate', 24]], att: [[495, 363], [475, 371]], def: [[443, 199], [523, 193]] } ],
  introZh: ['二〇一九年十一月八日，星期五。', '早上，周梓樂離世，二十二歲。', '中午開始，市民帶着白花來到尚德邨。', '晚上八時零九分，全場默哀一分鐘。', '欄杆旁邊點起了一排蠟燭。', '這一晚，有人帶着花來，有人帶着盾來。'],
  introEn: ['Friday, November 8, 2019.', 'That morning, Chow Tsz-lok died. He was twenty-two.', 'From midday, people came to Sheung Tak Estate with white flowers.', 'At 8.09 in the evening, everyone stood in silence for a minute.', 'A row of candles was lit beside the railings.', 'That night some came with flowers, and some came with shields.'],
  monoZh: { prot: '「我不認識他。我只是想放下一枝花，站一會。」', pol: '「隊伍經過一排蠟燭。沒有人下令，大家都繞開了。」' },
  monoEn: { prot: '“I did not know him. I only wanted to lay down a flower and stand there for a while.”', pol: '“We came to a row of candles. Nobody gave the order. We all walked around them.”' },
  end: {
    A: { zh: '車站外面', en: 'Outside the Station', txZh: ['警方停在車站外面。', '燭光亮到天明。'], txEn: ['The police stopped outside the station.', 'The candles burned until daybreak.'] },
    B: { zh: '一段沒有燈的路', en: 'A Dark Stretch of Road', txZh: ['街燈熄了，人還在。', '蠟燭一枝接一枝，一直點到街口。'], txEn: ['The streetlights were out, but the people stayed.', 'One candle lit the next, all the way to the corner.'] },
    C: { zh: '屋邨門外', en: 'At the Edge of the Estate', txZh: ['警方到了屋邨外面，沒有再向前走。', '欄杆上的紙鶴，在風裡轉了一整晚。'], txEn: ['The police reached the edge of the estate and went no further.', 'On the railings, the paper cranes turned in the wind all night.'] },
    D: { zh: '凌晨', en: 'Before Dawn', txZh: ['街道清空了。', '花還在，燭光還在。'], txEn: ['The streets were empty.', 'The flowers were still there, and so were the candles.'] } },
  epiZh: ['二〇一九年十一月八日，香港科技大學學生周梓樂離世。當晚近萬名市民到尚德邨悼念，有人獻花、摺紙鶴，在路邊的欄杆旁點起蠟燭。', '到晚上十時，仍然有人排隊獻花。', '約十時半，附近一段街燈突然熄滅。'],
  epiEn: ['On November 8, 2019, Chow Tsz-lok, a student at the Hong Kong University of Science and Technology, died. That night nearly ten thousand people came to Sheung Tak Estate to mourn. They laid flowers, folded paper cranes and lit candles beside the roadside railings.', 'At ten that night, people were still queuing to lay flowers.', 'At about half past ten, a stretch of streetlights nearby suddenly went dark.']
};
/* ---------- 沙田之戰：警方由沙燕橋過河，經源禾路到大會堂和公園，最後到沙田正街 ---------- */
OPS.shatin = {
  map: 'shatin', att: 'pol', waves: 3, park: 1, mood0: 'sum', len: '20 至 35',
  size: { 32: { per: 16, tickets: 136, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 190, bonus: 38, ot: 60, dur: 600, cap: 0.38 }, 128: { per: 64, tickets: 431, bonus: 76, ot: 75, dur: 720, cap: 0.38 } },
  score: OP_SCORE,
  zh: '沙田之戰', en: 'THE BATTLE OF SHA TIN', enS: 'the Battle of Sha Tin', subZh: '城門河', subEn: 'Shing Mun River', whenZh: '香港 · 2019 年 7 月至 10 月', whenEn: 'Hong Kong · July to October 2019',
  bf: [
    { zh: '沙燕橋', en: 'Sand Martin Bridge', whenZh: '2019 年 7 月 14 日 · 傍晚', whenEn: 'July 14, 2019 · Evening', mood: ['sum', 'sum2', 800] },
    { zh: '大會堂', en: 'The Town Hall', whenZh: '2019 年 9 月 22 日 · 黃昏', whenEn: 'September 22, 2019 · Dusk', mood: ['sum2', 'polyu', 600],
      txZh: ['商場的自動門關了，冷氣仍然從門縫吹出來。', '人群繞過商場，走到大會堂外面。'], txEn: ['The automatic doors of the mall had closed. Cold air still blew through the gap.', 'The crowd went around the mall to the Town Hall.'] },
    { zh: '沙田正街', en: 'Sha Tin Centre Street', whenZh: '2019 年 10 月 1 日 · 入夜', whenEn: 'October 1, 2019 · Nightfall', mood: ['polyu', 'op0n', 500],
      txZh: ['河上有人練習划艇。', '岸上的人停下來看了一會，然後繼續跑。'], txEn: ['A crew was rowing on the river.', 'The people on the bank stopped to watch for a moment, then ran on.'] } ],
  S: [
    { bf: 0, zh: '沙燕橋', en: 'Sand Martin Bridge', o: [[737, 610, 14, '沙燕橋', 'Sand Martin Bridge', 20, 1]], att: [[719, 707], [749, 700]], def: [[748, 500], [748, 492]] },
    { bf: 0, zh: '源禾路口', en: 'Yuen Wo Road', o: [[732, 388, 14, '源禾路口', 'Yuen Wo Road junction', 24]], att: [[759, 503], [747, 507]], def: [[735, 300], [647, 383]] },
    { bf: 0, zh: '橫壆街口', en: 'Wang Pok Street', o: [[625, 392, 14, '橫壆街口', 'Wang Pok Street junction', 24]], att: [[735, 359], [747, 399]], def: [[543, 395], [545, 380]] },
    { bf: 1, zh: '大會堂外', en: 'The Town Hall', o: [[505, 440, 14, '沙田大會堂外', 'outside Sha Tin Town Hall', 24]], att: [[611, 395], [619, 403]], def: [[420, 445], [515, 355]] },
    { bf: 1, zh: '沙田公園', en: 'Sha Tin Park', o: [[330, 445, 14, '沙田公園', 'Sha Tin Park', 24]], att: [[455, 443], [447, 423]], def: [[240, 440], [243, 455]] },
    { bf: 1, zh: '白鶴汀街', en: 'Pak Hok Ting Street', o: [[170, 391, 14, '白鶴汀街', 'Pak Hok Ting Street', 24]], att: [[267, 431], [271, 419]], def: [[99, 347], [215, 315]] },
    { bf: 2, zh: '沙田正街', en: 'Sha Tin Centre Street', o: [[256, 208, 14, '沙田正街', 'Sha Tin Centre Street', 20]], att: [[215, 315], [223, 323]], def: [[342, 193], [179, 211]] },
    { bf: 2, zh: '沙田正街中段', en: 'Sha Tin Centre Street (Middle)', o: [[401, 199, 14, '沙田正街中段', 'the middle of Sha Tin Centre Street', 24]], att: [[295, 199], [305, 213]], def: [[529, 199], [535, 215]] },
    { bf: 2, zh: '新城市廣場外', en: 'New Town Plaza', o: [[530, 200, 14, '新城市廣場外', 'outside New Town Plaza', 28]], att: [[407, 207], [407, 195]], def: [[619, 199], [539, 279]] } ],
  introZh: ['二〇一九年七月十四日，星期日。', '沙田的遊行到傍晚還沒有散。', '七時過後，防暴警察在沙燕橋布防。', '橋下是城門河，河邊是單車徑，對岸是商場。', '那一年，沙田不只亂過一次。'],
  introEn: ['Sunday, July 14, 2019.', 'By evening the march in Sha Tin had still not broken up.', 'After seven, riot police took up positions on Sand Martin Bridge.', 'Under the bridge is the Shing Mun River, with a cycle track beside it and the malls on the far bank.', 'That year, it was not the only time Sha Tin saw trouble.'],
  monoZh: { prot: '「小時候在河邊踩單車，累了就入商場歎冷氣。今日兩樣都做不到。」', pol: '「站在橋上，一切都看得清清楚楚：河、單車、商場，還有他們。」' },
  monoEn: { prot: '“As a child I cycled along this river, and when I was tired I went into the mall to cool off. Today I can do neither.”', pol: '“From the bridge you can see everything clearly: the river, the bicycles, the malls, and them.”' },
  end: {
    A: { zh: '橋上', en: 'On the Bridge', txZh: ['警方沒有走到橋的另一邊。', '河水流向吐露港，沒有理會任何人。'], txEn: ['The police never reached the other side of the bridge.', 'The river ran on to Tolo Harbour and paid no attention to anyone.'] },
    B: { zh: '公園', en: 'The Park', txZh: ['人群守住了大會堂和公園。', '單車徑上，有人推着一部單車慢慢走過。'], txEn: ['The crowd held the Town Hall and the park.', 'On the cycle track, someone walked past slowly, pushing a bicycle.'] },
    C: { zh: '商場門外', en: 'Outside the Mall', txZh: ['街道的燈亮了，商場的門沒有開。', '兩邊的人隔着一塊玻璃對望。'], txEn: ['The streetlights came on. The doors of the mall did not open.', 'People looked at one another through the glass.'] },
    D: { zh: '打烊', en: 'Closing Time', txZh: ['沙田正街清空了。', '商場比平日早了三個小時打烊。'], txEn: ['Sha Tin Centre Street was cleared.', 'The mall closed three hours earlier than usual.'] } },
  epiZh: ['二〇一九年七月十四日的沙田遊行獲發不反對通知書。晚上七時時限屆滿後，防暴警察由沙燕橋開始清場，衝突其後轉到橫壆街和新城市廣場一帶。', '九月二十二日和十月一日，沙田市中心再有衝突。', '這張地圖結合了三天的街景。'],
  epiEn: ['The Sha Tin march of July 14, 2019 had police approval. When it expired at 7 p.m., riot police began clearing the streets from Sand Martin Bridge, and the clashes moved to Wang Pok Street and New Town Plaza.', 'On September 22 and October 1 there were further clashes in the town centre.', 'This map combines the three days.']
};
/* ---------- 葵芳之戰：警方由葵涌警署外出發，繞過葵芳站，打到新都會廣場外的路口 ---------- */
OPS.kwaifong = {
  map: 'kwaifong', att: 'pol', waves: 3, park: 1, mood0: 'op0', len: '15 至 30',
  size: { 32: { per: 16, tickets: 115, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 140, bonus: 36, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 356, bonus: 72, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '葵芳之戰', en: 'THE BATTLE OF KWAI FONG', enS: 'the Battle of Kwai Fong', subZh: '兩層街道', subEn: 'Two Levels', whenZh: '香港 · 2019 年 7 月至 11 月', whenEn: 'Hong Kong · July to November 2019',
  bf: [
    { zh: '警署外', en: 'Outside the Station', whenZh: '2019 年 7 月 30 日 · 晚上', whenEn: 'July 30, 2019 · Night', mood: ['op0', 'neon', 420] },
    { zh: '葵芳站', en: 'Kwai Fong Station', whenZh: '2019 年 8 月 11 日 · 晚上', whenEn: 'August 11, 2019 · Night', mood: ['neon', 'neon', 1],
      txZh: ['天橋上是趕着回家的人，天橋下是盾牌。', '兩層街道，互相看得見，走不到一起。'], txEn: ['On the footbridge were people hurrying home. Below it were shields.', 'Two levels of street, in plain sight of each other and never meeting.'] },
    { zh: '商場外', en: 'Outside the Mall', whenZh: '2019 年 8 月 11 日 · 深夜', whenEn: 'August 11, 2019 · Late Night', mood: ['neon', 'op1', 600],
      txZh: ['商場的大門關了一半。', '店員站在玻璃後面揮手，叫外面的人快走。'], txEn: ['The doors of the mall were half shut.', 'A shop assistant stood behind the glass, waving at the people outside to go.'] } ],
  S: [
    { bf: 0, zh: '葵涌警署外', en: 'Kwai Chung Police Station', o: [[519, 266, 14, '葵涌警署外', 'outside Kwai Chung Police Station', 24]], att: [[635, 247], [611, 295]], def: [[470, 330], [480, 340]] },
    { bf: 0, zh: '葵義路', en: 'Kwai Yi Road', o: [[447, 389, 14, '葵義路', 'Kwai Yi Road', 24]], att: [[503, 287], [539, 319]], def: [[371, 407], [395, 455]] },
    { bf: 0, zh: '迴旋處', en: 'The Roundabout', o: [[318, 420, 14, '葵福路迴旋處', 'Kwai Fuk Road roundabout', 24]], att: [[435, 407], [423, 455]], def: [[264, 358], [290, 500]] },
    { bf: 1, zh: '葵仁路', en: 'Kwai Yan Road', o: [[345, 332, 14, '葵仁路', 'Kwai Yan Road', 24]], att: [[307, 439], [315, 447]], def: [[399, 275], [383, 267]] },
    { bf: 1, zh: '葵芳站外', en: 'Kwai Fong Station', o: [[468, 194, 14, '葵富路', 'Kwai Foo Road', 24]], att: [[375, 271], [391, 287]], def: [[423, 127], [545, 230]] },
    { bf: 1, zh: '葵涌廣場外', en: 'Kwai Chung Plaza', o: [[372, 82, 14, '興芳路', 'Hing Fong Road', 24]], att: [[471, 151], [463, 167]], def: [[299, 127], [427, 19]] },
    { bf: 2, zh: '新都會廣場外', en: 'Metroplaza', o: [[254, 168, 14, '新都會廣場外', 'outside Metroplaza', 20]], att: [[351, 103], [347, 91]], def: [[191, 211], [199, 219]] },
    { bf: 2, zh: '葵福路口', en: 'Kwai Fuk Road', o: [[125, 250, 14, '葵福路口', 'Kwai Fuk Road junction', 28]], att: [[223, 183], [223, 195]], def: [[60, 180], [51, 295]] } ],
  introZh: ['葵芳有兩層街道：地面是巴士站和馬路，頭頂是通往商場的天橋。', '二〇一九年七月三十日晚，有人到葵涌警署外，聲援兩天前被捕的人。', '八月十一日晚，衝突去到葵芳站。', '十一月十一日早上，商場外的路口又再出事。', '三個日子，同一個地方。'],
  introEn: ['Kwai Fong has two levels of street: bus stops and roads on the ground, footbridges to the malls overhead.', 'On the night of July 30, 2019, people came to Kwai Chung Police Station in support of those arrested two days before.', 'On the night of August 11, the clashes reached Kwai Fong Station.', 'On the morning of November 11, there was trouble again at the junction outside the mall.', 'Three dates, one place.'],
  monoZh: { prot: '「放工要行這條天橋，上班也要行這條天橋。今晚第一次走到橋底。」', pol: '「上面有人，下面有人，巴士站後面也有人。這個地方沒有一面是背後。」' },
  monoEn: { prot: '“I cross this footbridge to go to work and cross it again to go home. Tonight is the first time I have walked underneath it.”', pol: '“There are people above us, people below us and people behind the bus stops. In this place, no side is the rear.”' },
  end: {
    A: { zh: '警署對面', en: 'Opposite the Station', txZh: ['人群留在警署對面。', '巴士總站的燈一直亮着，沒有巴士開出。'], txEn: ['The crowd stayed opposite the police station.', 'The lights of the bus terminus were on all night. No bus left.'] },
    B: { zh: '橋底', en: 'Under the Footbridge', txZh: ['警方停在葵芳站外面。', '天橋上有人拍手，不知道是為了哪一邊。'], txEn: ['The police stopped outside Kwai Fong Station.', 'On the footbridge somebody clapped. It was hard to tell for whom.'] },
    C: { zh: '商場外面', en: 'Outside the Mall', txZh: ['最後一個路口始終沒有打通。', '玻璃門後面的燈，一盞一盞關上。'], txEn: ['The last junction never opened.', 'Behind the glass doors, the lights went off one by one.'] },
    D: { zh: '第一班車', en: 'The First Train', txZh: ['路口清空了。', '天亮之後，第一班車的乘客從天橋走過，沒有人往下看。'], txEn: ['The junction was cleared.', 'After daybreak, passengers from the first train crossed the footbridge. Nobody looked down.'] } },
  epiZh: ['二〇一九年七月三十日晚，有人到葵涌警署外聲援七月二十八日被捕的人。八月十一日晚，示威者與警方在葵涌警署外和葵芳站對峙，警方在站內施放催淚彈。遊戲的據點全部設在室外。', '十一月十一日早上約八時，新都會廣場外有大批人走上馬路，一輛警察電單車駛入人群並來回穿插。警方表示，該名警員即時停止前線職務，事件交由警方調查。', '這張地圖以夜景呈現，三件事並非發生在同一晚。'],
  epiEn: ['On the night of July 30, 2019, people gathered outside Kwai Chung Police Station in support of those arrested on July 28. On the night of August 11, protesters and police faced each other outside the station and at Kwai Fong MTR station, where tear gas was fired indoors. Every objective in the game is outdoors.', 'At about 8 a.m. on November 11, a large crowd stepped onto the road outside Metroplaza, and a police motorcycle rode into it and weaved back and forth. Police said the officer was taken off frontline duty at once and the incident was under investigation.', 'The map is set at night. The three events did not happen on one night.']
};
/* ---------- 光復上水：示威者由石湖墟的舊街走到上水廣場、上水站外，終點是北區大會堂外的龍運街 ---------- */
OPS.sheungshui = {
  map: 'sheungshui', att: 'prot', waves: 3, park: 1, mood0: 'sum', len: '10 至 20',
  size: { 32: { per: 16, tickets: 59, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 151, bonus: 35, ot: 60, dur: 600, cap: 0.45 }, 128: { per: 64, tickets: 420, bonus: 70, ot: 75, dur: 720, cap: 0.45 } },
  score: OP_SCORE,
  zh: '光復上水', en: 'RECLAIM SHEUNG SHUI', enS: 'Reclaim Sheung Shui', subZh: '舊墟', subEn: 'The Old Market Town', whenZh: '香港 · 2019 年 7 月 13 日', whenEn: 'Hong Kong · July 13, 2019',
  bf: [
    { zh: '石湖墟', en: 'Shek Wu Hui', whenZh: '2019 年 7 月 13 日 · 下午', whenEn: 'July 13, 2019 · Afternoon', mood: ['sum', 'sum', 1] },
    { zh: '上水廣場', en: 'Landmark North', whenZh: '2019 年 7 月 13 日 · 下午五時', whenEn: 'July 13, 2019 · 5 p.m.', mood: ['sum', 'tst', 600],
      txZh: ['走出舊墟，街道忽然變闊。', '天橋上面站滿了人。'], txEn: ['Leaving the old market, the streets suddenly widened.', 'The footbridge overhead was packed.'] },
    { zh: '北區大會堂', en: 'North District Town Hall', whenZh: '2019 年 7 月 13 日 · 傍晚', whenEn: 'July 13, 2019 · Evening', mood: ['tst', 'sum2', 700],
      txZh: ['大會堂的門關上了。', '外面的人把鐵馬一個一個搬過來。'], txEn: ['The doors of the Town Hall closed.', 'Outside, people carried the steel barriers over one by one.'] } ],
  S: [
    { bf: 0, zh: '新豐路', en: 'San Fung Avenue', o: [[198, 116, 16, '新豐路北段', 'San Fung Avenue (north)', 14]], att: [[210, 25], [107, 99]], def: [[187, 235], [303, 163]] },
    { bf: 0, zh: '舊墟', en: 'The Old Streets', o: [[316, 178, 14, '新康街', 'San Hong Street', 12], [188, 250, 14, '新豐路', 'San Fung Avenue', 12]], att: [[237, 117], [199, 149]], def: [[343, 281], [309, 275]] },
    { bf: 0, zh: '符興街', en: 'Fu Hing Street', o: [[329, 274, 16, '符興街', 'Fu Hing Street', 14]], att: [[284, 188], [227, 267]], def: [[443, 295], [411, 327]] },
    { bf: 1, zh: '龍琛路', en: 'Lung Sum Avenue', o: [[396, 395, 16, '龍琛路', 'Lung Sum Avenue', 14]], att: [[459, 331], [343, 331]], def: [[359, 523], [259, 383]] },
    { bf: 1, zh: '上水廣場外', en: 'Outside Landmark North', o: [[215, 455, 16, '新運路', 'San Wan Road', 14]], att: [[179, 363], [279, 383]], def: [[315, 539], [300, 522]] },
    { bf: 2, zh: '上水站外', en: 'Sheung Shui Station', o: [[345, 575, 16, '上水站外', 'outside Sheung Shui Station', 14]], att: [[270, 500], [267, 511]], def: [[447, 667], [387, 431]] },
    { bf: 2, zh: '龍運街', en: 'Lung Wan Street', o: [[375, 478, 16, '北區大會堂外', 'outside North District Town Hall', 14]], att: [[369, 583], [377, 583]], def: [[475, 548], [483, 547]] } ],
  introZh: ['二〇一九年七月十三日，星期六。', '「光復上水」遊行經過石湖墟的舊街。', '藥房門口堆着一箱箱貨物，手推車佔了半條行人路。', '遊行結束之後，人群聚在上水廣場外面。', '車站就在旁邊，再過去就是邊境。'],
  introEn: ['Saturday, July 13, 2019.', 'The “Reclaim Sheung Shui” march passed through the old streets of Shek Wu Hui.', 'Cartons of goods stood stacked outside the pharmacies, and trolleys took up half the pavement.', 'When the march was over, the crowd gathered outside Landmark North.', 'The station is right beside it. Beyond that is the border.'],
  monoZh: { prot: '「以前這條街有一間文具舖，我在那裡買第一支原子筆。現在全部是藥房。」', pol: '「舊墟的巷子很窄，兩個人並排走也要側身。」' },
  monoEn: { prot: '“There used to be a stationer\'s on this street. I bought my first pen there. Now it is all pharmacies.”', pol: '“The lanes in the old market are so narrow that two of us cannot walk abreast without turning sideways.”' },
  end: {
    A: { zh: '舊墟', en: 'The Old Market', txZh: ['人群沒有走出舊墟。', '手推車留在路中心，輪子朝天。'], txEn: ['The crowd never left the old market.', 'A trolley was left in the middle of the road, wheels in the air.'] },
    B: { zh: '天橋底', en: 'Under the Footbridge', txZh: ['人群停在上水廣場外面。', '天橋上掉下一把雨傘，沒有人認領。'], txEn: ['The crowd stopped outside Landmark North.', 'An umbrella fell from the footbridge. Nobody claimed it.'] },
    C: { zh: '大會堂的門', en: 'The Town Hall Doors', txZh: ['大會堂的門一直沒有開。', '鐵馬在門外排了三重。'], txEn: ['The doors of the Town Hall never opened.', 'Outside, the steel barriers stood three deep.'] },
    D: { zh: '最後一班車', en: 'The Last Train', txZh: ['龍運街上全是人。', '最後一班火車開走，車廂裡沒有幾個人。'], txEn: ['Lung Wan Street was full of people.', 'The last train pulled out with hardly anyone on board.'] } },
  epiZh: ['二〇一九年七月十三日的「光復上水」遊行結束後，上水廣場外的天橋和新運路一帶發生衝突，警員一度退入北區大會堂。', '同年十一月十三日，大會堂外的龍運街再有衝突，一名市民受傷，其後不治。', '這張地圖以七月的遊行為主。'],
  epiEn: ['After the “Reclaim Sheung Shui” march of July 13, 2019, there were clashes on the footbridge outside Landmark North and along San Wan Road. At one point officers withdrew into North District Town Hall.', 'On November 13 that year there was another clash on Lung Wan Street, beside the Town Hall. A member of the public was injured and later died.', 'This map follows the July march.']
};
/* ---------- 天水圍之戰：示威者由天湖路沿天耀路走到警署和輕鐵站，再到天福路、天水圍站外 ---------- */
OPS.tinshuiwai = {
  map: 'tinshuiwai', att: 'prot', waves: 3, park: 1, mood0: 'tst', len: '10 至 25',
  size: { 32: { per: 16, tickets: 37, bonus: 15, ot: 45, dur: 480, cap: 0.75 }, 64: { per: 32, tickets: 142, bonus: 30, ot: 60, dur: 600, cap: 0.75 }, 128: { per: 64, tickets: 605, bonus: 60, ot: 75, dur: 720, cap: 0.75 } },
  score: OP_SCORE,
  zh: '天水圍之戰', en: 'THE BATTLE OF TIN SHUI WAI', enS: 'the Battle of Tin Shui Wai', subZh: '輕鐵站', subEn: 'The Light Rail Stop', whenZh: '香港 · 2019 年 8 月 5 日', whenEn: 'Hong Kong · August 5, 2019',
  bf: [
    { zh: '天耀路', en: 'Tin Yiu Road', whenZh: '2019 年 8 月 5 日 · 下午一時', whenEn: 'August 5, 2019 · 1 p.m.', mood: ['tst', 'tst', 1] },
    { zh: '天盛', en: 'Tin Shing', whenZh: '2019 年 8 月 5 日 · 下午三時', whenEn: 'August 5, 2019 · 3 p.m.', mood: ['tst', 'sum2', 700],
      txZh: ['警署對開的欄杆一條也不剩。', '屋邨的窗一排一排打開。'], txEn: ['Not one railing was left outside the police station.', 'Row by row, the windows of the estate opened.'] },
    { zh: '天福路', en: 'Tin Fuk Road', whenZh: '2019 年 8 月 5 日 · 黃昏', whenEn: 'August 5, 2019 · Dusk', mood: ['sum2', 'polyu', 600],
      txZh: ['天色暗下來，路軌反着光。', '晾衣架上的衣服，沒有人來得及收。'], txEn: ['The light was going, and the rails shone.', 'Nobody had had time to take in the washing.'] } ],
  S: [
    { bf: 0, zh: '天湖路口', en: 'Tin Wu Road', o: [[150, 90, 16, '天湖路口', 'Tin Wu Road junction', 18]], att: [[235, 40], [227, 31]], def: [[195, 195], [207, 191]] },
    { bf: 0, zh: '天耀輕鐵站', en: 'Tin Yiu Stop', o: [[245, 265, 16, '天耀輕鐵站', 'Tin Yiu Light Rail stop', 18]], att: [[199, 179], [191, 187]], def: [[311, 379], [115, 279]] },
    { bf: 0, zh: '天水圍警署外', en: 'Tin Shui Wai Police Station', o: [[285, 345, 16, '天水圍警署外', 'outside Tin Shui Wai Police Station', 18]], att: [[250, 255], [271, 247]], def: [[351, 455], [167, 387]] },
    { bf: 1, zh: '天盛商場外', en: 'Tin Shing Shopping Centre', o: [[345, 470, 16, '天盛商場外', 'outside Tin Shing Shopping Centre', 18]], att: [[305, 385], [315, 383]], def: [[395, 595], [475, 507]] },
    { bf: 1, zh: '屏廈路', en: 'Ping Ha Road', o: [[300, 655, 16, '屏廈路', 'Ping Ha Road', 14]], att: [[371, 579], [392, 585]], def: [[195, 687], [187, 655]] },
    { bf: 2, zh: '天福路口', en: 'Tin Fuk Road', o: [[400, 560, 16, '天福路口', 'Tin Fuk Road junction', 18]], att: [[350, 480], [359, 475]], def: [[479, 443], [291, 659]] },
    { bf: 2, zh: '天耀邨外', en: 'Tin Yiu Estate', o: [[470, 470, 16, '天耀邨外', 'outside Tin Yiu Estate', 21]], att: [[399, 547], [395, 535]], def: [[551, 379], [543, 371]] } ],
  introZh: ['二〇一九年八月五日，星期一。', '下午一時左右，天水圍警署外聚集了人。', '他們來聲援前一天被捕的一名少女。', '警署對面是輕鐵站，輕鐵站後面是屋邨。', '住在這裡的人，每天都走這條天橋。'],
  introEn: ['Monday, August 5, 2019.', 'At about one in the afternoon, people gathered outside Tin Shui Wai Police Station.', 'They had come in support of a girl arrested the day before.', 'Opposite the police station is the Light Rail stop. Behind the stop is the housing estate.', 'The people who live here cross this footbridge every day.'],
  monoZh: { prot: '「由家裡走到警署，只要過一條天橋。這麼近的路，我今日走了一個下午。」', pol: '「月台、天橋、屋邨的平台。這一區的人閉着眼也知道怎樣走，我們不知道。」' },
  monoEn: { prot: '“From my flat to the police station is one footbridge. Such a short way, and today it took me the whole afternoon.”', pol: '“Platforms, footbridges, the decks between the blocks. The people here could walk it with their eyes shut. We could not.”' },
  end: {
    A: { zh: '月台上', en: 'On the Platform', txZh: ['人群守在月台上。', '顯示屏上的列車，一直是「即將到達」。'], txEn: ['The crowd held on at the platform.', 'The display went on saying the train was about to arrive.'] },
    B: { zh: '天橋', en: 'The Footbridge', txZh: ['人群沿着天橋退回屋邨。', '有街坊按住升降機的門，等最後一個人。'], txEn: ['The crowd fell back to the estate over the footbridge.', 'Someone who lived there held the lift door for the last of them.'] },
    C: { zh: '車站前面', en: 'Before the Station', txZh: ['天水圍站就在前面。', '路口的燈轉了很多次，沒有人過馬路。'], txEn: ['Tin Shui Wai Station was right ahead.', 'The lights at the junction changed many times. Nobody crossed.'] },
    D: { zh: '屋邨的窗', en: 'Windows of the Estate', txZh: ['人群走遍了整個社區。', '屋邨的窗，每一格都亮着。'], txEn: ['The crowd had walked the whole neighbourhood.', 'In the estate, every window was lit.'] } },
  epiZh: ['二〇一九年七月三十一日凌晨，天水圍警署外聚集的人群遭煙花襲擊。', '八月五日下午，警署外再有人聚集。防暴警察出動後，部分人跑向對面的輕鐵天耀站，其後往天耀邨方向散去。', '這張地圖以八月的街景為主。'],
  epiEn: ['In the early hours of July 31, 2019, a crowd outside Tin Shui Wai Police Station was attacked with fireworks.', 'On the afternoon of August 5, people gathered there again. When riot police came out, some ran to the Tin Yiu Light Rail stop across the road and later dispersed towards Tin Yiu Estate.', 'This map follows the August events.']
};
/* 沙盒路線：每個據點的時限、攻方要累計佔領的秒數 */
Object.assign(CFG.TOUR.t, { sheungwan: 100, yuenlong: 100, tsuenwan: 90, kwuntong: 75, wongtaisin: 65, yaumatei: 110, shamshuipo: 125, tuenmun: 90, northpoint: 80, tko: 90, shatin: 90, kwaifong: 90, sheungshui: 125, tinshuiwai: 125 });
Object.assign(CFG.TOUR.hold, { sheungwan: [56, 18, 30, 12, 71, 43, 23, 7, 12, 6, 19], yuenlong: [29, 15, 33, 28, 32, 22, 17, 10, 9, 17, 28], tsuenwan: [38, 103, 109, 51, 58, 59, 63, 94, 107, 99], kwuntong: [26, 11, 9, 18, 13, 19, 28, 17, 12, 13, 6, 27, 6, 36, 9, 12], wongtaisin: [26, 7, 6, 6, 7, 6, 18, 9, 6, 6, 7, 6, 6, 6, 12, 30, 6, 9, 6, 27, 6, 6, 15], yaumatei: [49, 10, 13, 32, 9, 19, 18, 17, 6, 99], shamshuipo: [38, 23, 32, 119, 23, 40, 24, 26], tuenmun: [40, 76, 72, 95, 51, 47, 85, 65, 84], northpoint: [45, 100, 53, 100, 79, 100, 31, 100, 94, 71, 50, 86], tko: [51, 43, 47, 44, 52, 55, 51], shatin: [112, 57, 44, 53, 60, 55, 52, 107, 62], kwaifong: [43, 75, 69, 73, 65, 66, 31, 70], sheungshui: [37, 18, 19, 17, 23, 12, 11, 6], tinshuiwai: [27, 11, 19, 51, 17, 24, 22] });
