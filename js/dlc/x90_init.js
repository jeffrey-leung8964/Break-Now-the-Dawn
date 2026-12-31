/* ==========================================================================
   20XX 啟動：所有檔案齊備之後執行一次，把 20XX 的東西登記到引擎的表裡
   ========================================================================== */
function xInit() {
  xTables(); xPools(); xGarb(); xWeapons(); xVehicles(); Object.assign(SND, XSND); xMaps(); xTrainMap(); xLoad();
  { const d = document.createElement('div'); d.id = 'xbs'; d.innerHTML = '<div id="xbb"></div><div id="xbc"></div>'; $('hud').appendChild(d); }          // 雙 Boss 的血條和招式預告
  { const d = document.createElement('div'); d.id = 'xrt'; d.innerHTML = '<i></i><b></b>'; $('hud').insertBefore(d, $('xh')); }          // 瞄準鏡的準星
  { const d = document.createElement('div'); d.id = 'xgs'; $('hud').insertBefore(d, $('hud').firstChild); }          // 坦克、裝甲車和狙擊步槍的瞄準鏡，壓在其他介面下面
}
