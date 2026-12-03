'use strict';
/* ===== 共用畫面元件 ===== */
const statusbar = () => '<div class="statusbar" aria-hidden="true"><span>9:41</span><span>●  ▰▰  ▬</span></div>';

function tabbar(items, active) {
  return `<nav class="tabbar" aria-label="主選單">${items.map(([k, label, ico, badge]) => `
    <button type="button" data-act="tab" data-id="${k}" ${k === active ? 'aria-current="page"' : ''}>
      ${ico ? `<span class="ico" aria-hidden="true">${ico}</span>` : ''}<span class="lbl">${label}${badge ? `<span class="badge" aria-label="${badge} 則未讀">${badge}</span>` : ''}</span>
    </button>`).join('')}</nav>`;
}

function cover(store, { full = false, back = false } = {}) {
  const photo = store.photo;
  return `<div class="cover ${full ? 'full' : ''} ${photo ? '' : 'emoji'}" ${photo ? `style="background-image:url('${esc(photo)}')"` : ''}>
    ${back ? '<button type="button" class="back" data-act="back">‹ 返回</button>' : ''}
    ${photo ? '' : `<span class="cover-emoji" aria-hidden="true">${store.emoji || '🍽'}</span>`}
    <div class="cover-txt"><b>${esc(store.name)}</b><span>${esc(store.cat)}・${esc(store.area || '')}</span></div>
  </div>`;
}

function sheetHtml(title, body, sub) {
  return `<div class="overlay" data-act="closeSheet"><div class="sheet fade" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-stop>
    <div class="handle" aria-hidden="true"></div>
    <div><h2 class="h2">${esc(title)}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div>
    ${body}
  </div></div>`;
}

/* 提示訊息：出現在剛剛操作的那支手機裡（底部分頁上方） */
let lastSide = 'consumer';
const toastTimers = {};
function toast(msg, undo) {
  const app = document.getElementById(lastSide) || document.getElementById('consumer');
  let el = app.querySelector(':scope > .toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); app.appendChild(el); }
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" class="toast-undo">復原</button>' : ''}`;
  el.hidden = false;
  if (undo) el.querySelector('.toast-undo').onclick = (e) => { e.stopPropagation(); el.hidden = true; undo(); };
  clearTimeout(toastTimers[app.id]);
  toastTimers[app.id] = setTimeout(() => { el.hidden = true; }, undo ? 5000 : 2600);
}

/* 長條圖：單一數列不放圖例；最新一根實色並標數字，其他淡色；附表格檢視 */
function niceTicks(max) {
  const raw = Math.max(max, 3) / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].find((x) => x * mag >= raw) * mag;
  return [0, step, step * 2, step * 3];
}
function barChart({ labels, values, unit, showIdx, caption }) {
  const ticks = niceTicks(Math.max(...values));
  const top = ticks[3];
  const last = values.length - 1;
  const show = showIdx || labels.map((_, i) => i);
  return `<figure class="chart" aria-label="${esc(caption)}">
    <div class="plot">
      ${ticks.map((t) => `<div class="grid-line" style="bottom:${(t / top) * 100}%"><span>${fmt(t)}</span></div>`).join('')}
      <div class="bars" aria-hidden="true">${values.map((v, i) => `
        <div class="bar-slot ${i === last ? 'now' : ''}">
          ${i === last ? `<span class="bar-val" style="bottom:${(v / top) * 100}%">${fmt(v)}</span>` : `<span class="tipv">${esc(labels[i])}：${fmt(v)}</span>`}
          <div class="bar" style="height:${(v / top) * 100}%"></div>
        </div>`).join('')}</div>
    </div>
    <div class="xlabels" aria-hidden="true">${labels.map((l, i) => `<span class="${i === last ? 'now' : ''}">${show.includes(i) ? esc(l) : ''}</span>`).join('')}</div>
  </figure>
  <details class="table"><summary>以表格檢視數字 ›</summary>
    <table><thead><tr><th scope="col">${esc(caption.includes('月') && !caption.includes('日') ? '月份' : '日期')}</th><th scope="col">${esc(unit)}</th></tr></thead>
    <tbody>${values.map((v, i) => `<tr><td>${esc(labels[i])}</td><td>${fmt(v)}</td></tr>`).join('')}</tbody></table>
  </details>`;
}

/* 條碼（Code 39）：由 4 位數號碼產生，前後加起止符號 *，一般條碼掃描器可以讀 */
const C39 = { 0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn', 6: 'nnwwwnnnn', 7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn', '*': 'nwnnwnwnn' };
function barcode(code) {
  const N = 2, W = 5, H = 72, Q = 20; // 窄 2、寬 5（比例 2.5），左右靜區 20
  let x = Q, rects = '';
  [...`*${code}*`].forEach((ch, ci) => {
    [...C39[ch]].forEach((e, i) => { const w = e === 'w' ? W : N; if (i % 2 === 0) rects += `<rect x="${x}" y="0" width="${w}" height="${H}"/>`; x += w; });
    if (ci < code.length + 1) x += N; // 字元間隔
  });
  const total = x + Q;
  return `<svg class="barcode-svg" viewBox="0 0 ${total} ${H}" preserveAspectRatio="none" role="img" aria-label="號碼 ${code} 的條碼" shape-rendering="crispEdges"><g fill="#000">${rects}</g></svg>`;
}

const statusChip = (st, d) => ({
  live: d && isUpcoming(d) ? `<span class="chip review">◷ ${md(d.from)} 開始</span>` : '<span class="chip live">● 上架中</span>',
  review: '<span class="chip review">◷ 審核中</span>',
  rejected: '<span class="chip rejected">✕ 未通過</span>',
  ended: '<span class="chip ended">■ 已結束</span>',
  draft: '<span class="chip draft">✎ 草稿</span>',
}[st]);
