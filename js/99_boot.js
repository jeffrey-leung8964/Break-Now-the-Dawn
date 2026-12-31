/* ==========================================================================
   9. 主迴圈與啟動
   ========================================================================== */
let _last = 0;
function simulate(dt) {
  if (GS.op && GS.op.card) { opCardTick(dt); return; }           // 行動模式的過場卡：戰鬥暫停
  GS.t += dt; PATH_N = 0;
  if (GS.auto) { /* 測試：玩家單位交給 AI */ } else if (!GS.over || GS.visit) playerTick(dt); else if (PL.alive) { const v = PL.veh; if (v) { vehBrake(v); v.jet = false; } else unitPhys(PL, 0, 0, dt); }          // 勝負已分：人站定，車煞停、關水炮
  aiFrame(dt);
  for (let i = 0; i < GS.units.length; i++) unitTick(GS.units[i], dt);
  separate(); updVehs(dt); updPoles(dt); frailTick(dt); updProjs(dt); updZones(dt); updPops(dt); updBarrs(dt); updObjective(dt);
  if (GS.mode === 'train') trainTick(dt); sceneTick(dt);
}
function renderFrame(dt) {
  if (HK.on) return hkFrame(dt);          // 選圖的大地圖蓋住整個畫面：背後的場景不用畫
  if (UI.screen === 'codex') { codexEnter(); codexFrame(dt); }
  else { codexLeave();
    if (GS.on) { cameraTick(dt); aidsTick(); drawWorldObjects(); if (!UI.screen) hudTick(dt); }
    else { menuCamera(dt); poolsBegin(); poolsEnd(); blobBegin(); blobEnd(); } }
  G3.water.t.value = (G3.water.t.value + dt) % (20 * Math.PI); fxDraw(); G3.renderer.render(G3.scene, G3.camera);
}
function frame(t) {
  requestAnimationFrame(frame); const real = Math.min(0.25, Math.max(0.001, (t - _last) / 1000)); _last = t; qualityTick(real);
  const dt = Math.min(real, 0.1);
  /* 幀數低時把模擬切成小步：畫面慢了，遊戲邏輯也不會變粗糙 */
  if (GS.on && !UI.paused) { const n = Math.max(1, Math.ceil(dt / 0.034)), h = dt / n; for (let i = 0; i < n; i++) simulate(h); fxUpdate(dt); } else if (!GS.on) fxUpdate(dt);
  renderFrame(dt); audioTick(real);
}
function boot(testing = false) {
  loadSave(); document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-Hant-HK';
  flagFontInit(); feedFontInit(); initGfx($('c')); initInput(); initUI(); initFs(); initAids();
  UI.sel.map = OPDEF.map; menuWorld(FIRST_MAP); uiShow('main');
  if (testing) { IN.free = true; window.__test = {
      start(map, side, role, opt) { GS.auto = !!(opt && opt.auto); newMatch(map, side, role, Object.assign({ diff: 'normal', big: false }, opt || {})); uiShow(null); UI.paused = false; if (GS.auto) { PL.isP = false; PL.ai = mkAi(); aiReset(PL); } return { units: GS.units.length, vehs: GS.vehs.length, route: GS.route.length }; },
      run(sec, dt) { dt = dt || 1 / 30; const n = Math.round(sec / dt), t0 = performance.now(); for (let i = 0; i < n; i++) { simulate(dt); fxUpdate(dt); } return { ms: Math.round(performance.now() - t0), t: +GS.t.toFixed(1), ko: GS.ko, cap: +GS.cap.toFixed(1), tLeft: Math.round(GS.tLeft), over: GS.over, win: GS.win, alive: GS.units.filter(u => u.alive).length, projs: GS.projs.length, zones: GS.zones.length, barrs: GS.barrs.map(b => b.type).join(','), vehs: GS.vehs.map(v => v.kind + (v.dead ? 'X' : '') + ':' + Math.round(v.x) + ',' + Math.round(v.z)).join(' '), pl: [Math.round(PL.x), +PL.y.toFixed(1), Math.round(PL.z), PL.alive, Math.round(PL.hp)] }; },
      frame(dt) { renderFrame(dt || 0.016); return G3.renderer.info.render.calls; },
      cam(x, y, z, tx, ty, tz) { G3.camera.position.set(x, y, z); G3.camera.lookAt(tx, ty, tz); G3.camera.updateMatrixWorld(); G3.sky.position.copy(G3.camera.position); sunFollow(tx, ty, tz); aidsTick(); drawWorldObjects(); fxDraw(); G3.renderer.render(G3.scene, G3.camera); },
      ev(code) { return (0, eval)(code); } }; }
  else requestAnimationFrame(frame);
}
/* boot() 由 index.html 的載入程式在所有檔案下載完成後呼叫；程式錯誤也由那裡統一記錄（window.__errs）。 */
