/* ==========================================================================
   0b. 兩個入口：2019 原版，和架空歷史篇《美軍來了我帶路》（20XX）
   兩邊用同一個引擎。20XX 的程式、樣式和地圖都在 js/dlc/、css/dlc.css、data/hk20xx_*.js，玩家第一次進入時才下載；
   兵種、武器、載具和行動登記在同一批表裡（帶 x 記號），按現在在哪一個入口（DLC.on）分開列出。存檔也各自獨立。
   ========================================================================== */
const DLC = { on: false, ready: false, busy: false, err: false, got: {}, maps: [], base: null, sel: null, wdraw: {}, veh: {}, pose: {}, anchor: {} };          // got：已經載入的檔案；maps：20XX 的地圖清單；base／sel：兩邊各自選中的地圖和兵種；其餘四項是武器、載具的模型、持械的姿勢、裝填時左手的定位點
const DLC_FILES = ['js/dlc/x10_data.js', 'js/dlc/x15_maps.js', 'js/dlc/x20_rules.js', 'js/dlc/x22_tank.js', 'js/dlc/x23_nade.js', 'js/dlc/x25_train.js', 'js/dlc/x30_models.js', 'js/dlc/x40_maps.js', 'js/dlc/x45_kit.js', 'js/dlc/x50_scenes.js', 'js/dlc/x51_ch1.js', 'js/dlc/x52_ch2.js', 'js/dlc/x53_ch3.js', 'js/dlc/x54_ch4.js', 'js/dlc/x55_boss.js', 'js/dlc/x56_bear.js', 'js/dlc/x58_codex.js', 'js/dlc/x60_ui.js', 'js/dlc/x70_audio.js', 'js/dlc/x90_init.js'];
/* 選圖畫面列出的地圖；難度、人數、沙盒規則這些選項放在哪一份存檔 */
const edMaps = () => DLC.on ? DLC.maps : MAP_LIST, edOpt = () => DLC.on ? DLC.store.opt : SAVE.opt, edRate = () => DLC.on ? DLC.store.rate : SAVE.rate;
/* 進攻方拿下一個地方叫甚麼：20XX 是香港人打回自己的地方，一律叫「光復」；原版照傳入的字 */
const tookZh = zh => DLC.on ? '光復' : zh, tookEn = en => DLC.on ? 'liberated' : en;
/* 20XX 的樣式表：下載不到就拿走，下次進入 20XX 再試 */
function dlcCss() { if (DLC.css) return; const l = DLC.css = document.createElement('link'); l.rel = 'stylesheet'; l.href = fileUrl('css/dlc.css'); l.onerror = () => { l.remove(); DLC.css = null; }; document.head.appendChild(l); }
/* 進入 20XX。檔案逐個執行；有一個下載不到就留在原版，之後再按一次會由缺少的那一個開始補 */
function dlcEnter(cb) {
  if (DLC.on || DLC.busy) return; dlcCss(); if (DLC.ready) { dlcSwitch(true); if (cb) cb(true); return; }
  DLC.busy = true; DLC.err = false; if (UI.screen === 'main') uiShow('main');
  const next = i => {
    while (i < DLC_FILES.length && DLC.got[DLC_FILES[i]]) i++;
    if (i < DLC_FILES.length) return loadFiles([DLC_FILES[i]], ok => { if (!ok) { DLC.busy = false; DLC.err = true; if (UI.screen === 'main') uiShow('main'); if (cb) cb(false); return; } DLC.got[DLC_FILES[i]] = 1; next(i + 1); });
    DLC.busy = false; xInit(); DLC.ready = true; if (!cb && UI.screen !== 'main') return; dlcSwitch(true); if (cb) cb(true); };          // 等候時去了別的頁面，就不拉玩家走：再按一次即時進入
  next(0);
}
/* 換入口：各自記住選中的地圖和兵種；選圖畫面重新建立，展示台回到各自的第一件 */
function dlcSwitch(on) {
  if (DLC.on === on || GS.on) return; if (on) DLC.base = UI.sel; else xStore();
  DLC.on = on; UI.sel = on ? DLC.sel : DLC.base; UI.mapErr = ''; HK.sel = ''; HK.lab = {}; CDX.tab = 'prot'; CDX.sel = { k: 'role', id: on ? 'us_rifle' : 'infantry' }; if (on) xOpen(); else { opUse(SAVE.opt.opMap); menuWorld(MAPS[UI.sel.map] ? UI.sel.map : FIRST_MAP); }
  document.documentElement.classList.toggle('x', on); if (UI.screen) uiShow('main');
}
