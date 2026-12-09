'use strict';
/* ===== 啟動：顯示模式、重設、事件綁定 ===== */
function renderAll(nav) { renderC(nav); renderM(); }

function setMode(mode) {
  document.body.dataset.mode = mode;
  document.querySelectorAll('.modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  try { sessionStorage.setItem('cheers.mode', mode); } catch (e) { /* 忽略 */ }
}

document.querySelectorAll('.modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
// L01 選擇身份：點身份卡進入該端
document.querySelectorAll('.lp-card').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.role)));
document.getElementById('reset').addEventListener('click', () => {
  if (!confirm('要把兩邊的示範資料都恢復成一開始的樣子嗎？')) return;
  resetAll(); location.reload();
});

// 第一次進入先顯示選擇身份
setMode(sessionStorage.getItem('cheers.mode') || 'landing');
// 記住使用者正在操作哪一端，提示訊息就顯示在那一端
['pointerdown', 'focusin'].forEach((ev) => document.addEventListener(ev, (e) => { const a = e.target.closest && e.target.closest('.app'); if (a) lastSide = a.id; }, true));
// 數字欄位（贈品價值、最低消費、限量份數…）：滑鼠滾輪不改數字，改成照常捲動頁面
document.addEventListener('wheel', (e) => { const t = e.target; if (t instanceof HTMLInputElement && t.type === 'number' && t === document.activeElement) t.blur(); }, { passive: true });
bindConsumer();
bindMerchant();
renderAll(true);
