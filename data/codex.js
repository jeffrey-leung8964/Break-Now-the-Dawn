/* 圖鑑的縮圖：img/codex.webp（2019）和 img/codex20xx.webp（20XX）各是一張拼圖，每行 8 格，一格一件，由左至右、由上至下就是這裡的次序 */
const CDX_ART = {
  base: [
    'role,archer', 'role,mage', 'role,infantry', 'role,slinger', 'role,engineer', 'weapon,bow', 'weapon,molotov', 'weapon,firework',
    'weapon,stick', 'weapon,brick', 'weapon,slingshot', 'weapon,wrench', 'weapon,cutter', 'weapon,cracker', 'item,helmet', 'item,goggles',
    'item,mask', 'item,faceMask', 'item,umbrella', 'item,woodShield', 'item,roadSign', 'item,vest', 'item,medkit', 'weapon,hammer',
    'veh,taxi', 'veh,minibus', 'barr,brick', 'barr,fire', 'barr,bin', 'barr,catapult', 'barr,rally_prot', 'role,shield',
    'role,gunner', 'role,officer', 'role,inspector', 'role,raptor', 'role,sapper', 'role,caner', 'role,clubber', 'role,slasher',
    'role,melonman', 'weapon,baton', 'weapon,teargas', 'weapon,rubber', 'weapon,pepper', 'weapon,pepperball', 'weapon,cane', 'weapon,machete',
    'weapon,melon', 'weapon,melonknife', 'item,polHelmet', 'item,policeMask', 'item,polVest', 'item,bigShield', 'item,roundShield', 'veh,van',
    'veh,armour', 'veh,cannon', 'barr,mills', 'barr,water', 'barr,rally_pol', 'egg,statue', 'egg,flag', 'egg,wreck',
    'egg,rope', 'egg,rostrum', 'egg,dye', 'egg,bauhinia', 'egg,ink', 'egg,cake'],
  x: [
    'role,us_rifle', 'role,us_cg84', 'role,us_sniper', 'role,hk_res', 'role,hk_res_rpg', 'role,hk_res_sniper', 'weapon,m4', 'weapon,cg84',
    'weapon,m24', 'weapon,rpg', 'weapon,m18', 'weapon,glock', 'weapon,m67', 'weapon,knife', 'weapon,cleaver', 'item,usHelm',
    'item,boonie', 'item,helmet', 'item,usVest', 'item,vest', 'item,goggles', 'item,mask', 'item,holo', 'item,tele',
    'item,usNet', 'item,guitar', 'item,usPack', 'item,medkit', 'item,crate', 'veh,humvee', 'veh,acv', 'veh,m1a2',
    'veh,taxi', 'veh,minibus', 'veh,van', 'role,pla_rifle', 'role,pla_rocket', 'role,pla_sniper', 'role,pol_uniform', 'role,pol_inspector',
    'role,pol_riot', 'role,pol_sts', 'role,pol_sdu', 'boss,lee_char_siu', 'boss,daan_bing_keung', 'boss,bloodthirsty_winnie', 'weapon,qbz', 'weapon,pf08',
    'weapon,qbu', 'weapon,ak', 'weapon,l96', 'weapon,qsz', 'weapon,rev', 'weapon,g86', 'weapon,baton', 'move,flying_char_siu',
    'move,volts_100000', 'move,egg_toss', 'move,nail_gun', 'move,honey_jar', 'move,bun_toss', 'move,belly_flop', 'item,plaHelm', 'item,polHelmet',
    'item,stsHelm', 'item,sduHelm', 'item,plaVest', 'item,polVest', 'item,sduVest', 'item,policeMask', 'item,rdot', 'item,teleB',
    'item,plaNet', 'item,plaPack', 'item,crateB', 'veh,carrier', 'veh,water', 'veh,zsl93', 'veh,t59', 'veh,ptruck',
    'egg,lamps', 'egg,closed', 'egg,curfew', 'egg,warship', 'egg,gate', 'egg,lanes', 'egg,umbrella', 'egg,flag',
    'egg,banner', 'egg,berth', 'egg,speech', 'egg,tower', 'egg,shutters', 'egg,board', 'egg,quilts', 'egg,runway']
};
