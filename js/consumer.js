'use strict';
/* ===== 消費者端（依 Figma C01–C12） =====
   分頁：探索（C01 首頁、C02 搜尋、C03 地圖、C04 詳情）
        關注（C05 我的關注、C11 優惠通知）
        行程（C06 行事曆、C07 省錢計算機、C08 大家的行程）
        點數（C09 優惠健檢回報）
        我的（C10 會員與點數、C12 常去店家連動、我的優惠碼）*/
const thisYM = () => today().slice(0, 7);
const C = {
  stack: [{ p: 'home' }], sheet: null, q: '', homeChip: null,
  s: { q: '', occ: null, ym: null, needs: [], soon: false, maxSpend: 0 },
  mapSel: null, walletTab: 'open', calMonth: null, calDate: null, tmplTag: null,
  rep: { deal: '', status: '正常可用', note: '', err: '' }, drag: null,
};
const cTop = () => C.stack[C.stack.length - 1];
const cEl = () => document.getElementById('consumer');
const CAKE = '<img src="assets/cake.svg" alt="" class="cake" aria-hidden="true">';
const OCC = [['生日', '生日'], ['聖誕節', '聖誕'], ['跨年', '跨年'], ['情人節', '紀念日'], ['家庭聚餐', '家庭聚餐']];
const NEEDS = ['低消少', '適合多人', '附贈品'];
const TYPE_CAP = { 生日: '生日當月', 聖誕: '聖誕節', 跨年: '跨年夜', 紀念日: '紀念日', 家庭聚餐: '家庭聚餐' };
const HERO = { 生日: '生日這天<br>甜一點。', 聖誕: '聖誕夜<br>一起暖暖。', 跨年: '跨年夜<br>乾一杯。', 紀念日: '重要的日子<br>好好慶祝。', 家庭聚餐: '全家一起<br>吃頓好的。' };
const EN = { 生日: 'Birthday treat', 聖誕: 'Christmas special', 跨年: 'New Year party', 紀念日: 'Anniversary', 家庭聚餐: 'Family dinner' };
const DOW = '日一二三四五六';
const PLAN_TABS = [['plan', '行事曆'], ['calc', '省錢計算機'], ['community', '大家的行程']];

function cGo(p, extra = {}) {
  C.stack.push({ p, ...extra }); C.sheet = null;
  if (p === 'deal') {
    log('view', extra.id);
    if (!S.seenDeals.includes(extra.id)) S.seenDeals.push(extra.id);
    save(); renderM();
  }
  renderC(true);
}
function cBack() { if (C.stack.length > 1) C.stack.pop(); C.sheet = null; renderC(true); }

const myClaims = () => S.claims.filter((c) => c.who === 'me');
const myClaimOf = (dealId) => myClaims().filter((c) => c.dealId === dealId).sort((a, b) => b.at - a.at)[0];
const claimState = (c) => (c.usedAt ? 'used' : isEnded(dealOf(c.dealId)) ? 'ended' : 'open');
const minSpendOf = (d) => d.minSpend || +((d.conds.join(' ').match(/滿\s*NT\$\s*(\d+)/) || [])[1] || 0);
// 篩選用的總低消：「每人」低消乘上同行人數（沒設定人數就以 1 人計，至少要花這麼多）
const minTotalOf = (d) => minSpendOf(d) * (d.minSpend && d.minPer === 'person' ? +((d.conds.join(' ').match(/(\d+)\s*人同行/) || [])[1] || 1) : 1);

function renderC(nav) {
  const el = cEl();
  const keepToast = el.querySelector(':scope > .toast');
  const prevScroll = el.querySelector('.view')?.scrollTop || 0;
  const t = cTop();
  const pages = {
    home: cHome, search: cSearch, results: cResults, map: cMap, deal: () => cDeal(t.id), code: () => cCode(t.id),
    follow: cFollow, notifs: cNotifs, plan: cPlan, calc: cCalc, community: cCommunity,
    points: cPoints, me: cMe, link: cLink, wallet: cWallet,
  };
  const unread = notifs().filter((n) => n.unread).length;
  el.innerHTML = statusbar()
    + `<div class="view">${pages[t.p]()}</div>`
    + tabbar([['home', '探索'], ['follow', '關注', '', unread || ''], ['plan', '行程'], ['points', '點數'], ['me', '我的']], C.stack[0].p)
    + cSheet();
  if (!nav) el.querySelector('.view').scrollTop = prevScroll;
  if (keepToast) el.appendChild(keepToast);
}

/* ---------- 共用片段 ---------- */
const back = () => (C.stack.length > 1 ? '<button type="button" class="link cx-back" data-act="back">‹ 返回</button>' : '');
const head = (title, sub, right = '') => `${back()}<div class="cx-head"><div class="row between"><h1 class="h1">${title}</h1>${right}</div><p class="cx-sub">${sub}</p></div>`;
const chip = (act, id, label, on, extra = '') => `<button type="button" class="cx-chip" data-act="${act}" data-id="${esc(id)}" aria-pressed="${!!on}" ${extra}>${label}</button>`;
const note = (txt) => `<div class="cx-note">${txt}</div>`;
const planNav = (k) => `<nav class="cx-tabs" aria-label="行程功能">${PLAN_TABS.map(([id, l]) => `<button type="button" data-act="planNav" data-id="${id}" ${k === id ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav>`;

function bottomLine(d) {
  const span = (new Date(d.to) - new Date(d.from)) / DAY;
  if (span <= 45) return `${md(d.from)}–${md(d.to)} 有效`;
  const ms = minSpendOf(d);
  const bits = [ms ? `${d.minSpend && d.minPer === 'person' ? '每人' : '需'}滿 NT$${ms}` : '', d.conds.some((c) => c.includes('內用')) ? '限內用' : '', d.conds.find((c) => /人同行/.test(c)) || ''].filter(Boolean);
  return bits.length ? bits.join('・') : `到 ${md(d.to)} 有效`;
}
function vis(d) {
  const s = storeOf(d.store);
  if (s.photo) return `<span class="cx-vis photo" style="background-image:url('${esc(s.photo)}')"><b>${esc(shortOf(d))}</b></span>`;
  return `<span class="cx-vis">${CAKE}<b>${esc(shortOf(d))}</b></span>`;
}
function dCard(d, asPreview) {
  const preview = asPreview === true; // 注意：list.map(dCard) 會傳 index 進來
  const s = storeOf(d.store);
  const tag = preview ? 'div' : 'button';
  return `<${tag} ${preview ? '' : 'type="button" data-act="open"'} class="cx-card fade ${preview ? 'static' : ''}" data-id="${d.id}">
    ${vis(d)}
    <span class="cx-info">
      <span class="cx-top"><span class="cx-cap b">${TYPE_CAP[d.type] || esc(d.type)}</span>${valueOf(d) ? `<span class="cx-tag">${esc(valueOf(d))}</span>` : ''}</span>
      <b class="cx-store">${esc(s.name)}</b>
      <b class="cx-title">${esc(d.title)}</b>
      <span class="cx-cap">${esc(bottomLine(d))}</span>
    </span></${tag}>`;
}
const emptyBox = (ico, t, sub, btn) => `<div class="empty"><span class="ico" aria-hidden="true">${ico}</span><b>${t}</b>${sub ? `<span class="cap">${sub}</span>` : ''}${btn || ''}</div>`;

/* ---------- C01 首頁 ---------- */
function homeList() {
  const q = C.q.trim();
  const list = S.deals.filter(visibleToConsumer).filter((d) => {
    const s = storeOf(d.store);
    if (C.homeChip === '生日' && d.type !== '生日') return false;
    if (C.homeChip === '節慶' && d.type === '生日') return false;
    return !q || q.split(/[\s/／]+/).filter(Boolean).some((w) => [s.name, s.cat, d.title, d.gift, d.type, TYPE_CAP[d.type] || ''].some((x) => x.includes(w)));
  }).sort((a, b) => (isUpcoming(a) - isUpcoming(b)) || storeOf(a.store).walk - storeOf(b.store).walk);
  return list.length ? list.map(dCard).join('') : emptyBox('🔍', '沒有符合的優惠', '換個關鍵字，或用進階搜尋', '<button type="button" class="btn secondary small" data-act="clearHome">看全部優惠</button>');
}
function cHome() {
  const m = new Date().getMonth() + 1;
  const types = [...new Set(S.deals.filter(visibleToConsumer).filter((d) => d.from.slice(0, 7) <= thisYM() && d.to.slice(0, 7) >= thisYM()).map((d) => d.type))];
  const theme = (types.includes('生日') ? ['生日聚餐'] : []).concat(types.filter((t) => t !== '生日').slice(0, 1).map((t) => `${t}優惠`)).join(' × ') || '節日聚餐優惠';
  const open = myClaims().filter((c) => claimState(c) === 'open').length;
  return `<div class="cx-page">
    ${head('小預算，大生日！', '重要日子，優惠一起安排')}
    <section class="cx-hero">
      <h2>${m}月好日子特輯</h2><p>${esc(theme)}</p><p class="s">規劃行程，看看能省多少！</p>
      <button type="button" class="cx-hero-link" data-act="monthDeals">探索本月優惠 →</button>
    </section>
    <div class="field"><div class="row between"><label for="c-q" class="cx-label">搜尋餐廳、餐點或節慶</label><button type="button" class="link" data-act="goSearch">進階搜尋 ›</button></div>
      <input id="c-q" type="search" class="cx-input" data-cbind="q" value="${esc(C.q)}" placeholder="咖啡 / 12月聖誕優惠" enterkeyhint="search" aria-describedby="c-q-help"><span class="cx-cap" id="c-q-help">邊打邊篩選下方推薦；按 Enter 看完整搜尋結果</span></div>
    <div class="cx-grid3" role="group" aria-label="快速篩選">
      ${chip('homeChip', '生日', '生日優惠', C.homeChip === '生日')}${chip('homeChip', '節慶', '節慶優惠', C.homeChip === '節慶')}${chip('goMap', '', '地圖模式', false)}
    </div>
    ${open ? `<button type="button" class="cx-note cx-note-btn" data-act="goWallet">🎟 你有 ${open} 個優惠碼還沒使用 <b>查看 ›</b></button>` : ''}
    <h2 class="cx-h2">為你推薦</h2>
    <div class="stack" id="c-list">${homeList()}</div>
  </div>`;
}

/* ---------- C02 優惠搜尋 ---------- */
function matchSearch(d) {
  const f = C.s; const s = storeOf(d.store);
  const words = f.q.split(/[\s/／]+/).filter(Boolean);
  if (words.length && !words.some((w) => [s.name, s.cat, d.title, d.gift, ...(s.signature || [])].some((x) => x.includes(w)))) return false;
  if (f.occ && d.type !== f.occ) return false;
  if (f.ym && !(d.from.slice(0, 7) <= f.ym && d.to.slice(0, 7) >= f.ym)) return false;
  if (f.needs.includes('低消少') && minTotalOf(d) > 300) return false;
  if (f.needs.includes('適合多人') && !(d.conds.some((c) => /[3-9]\s*人/.test(c)) || ['家庭', '所有人'].includes(d.target))) return false;
  if (f.needs.includes('附贈品') && d.mode !== '送') return false;
  if (f.soon && daysLeft(d) > 14) return false;
  if (f.maxSpend && minTotalOf(d) > f.maxSpend) return false;
  return true;
}
const searchResults = () => S.deals.filter(visibleToConsumer).filter(matchSearch);
function months6() {
  const n = new Date(); const out = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1); out.push([isoOf(d).slice(0, 7), `${d.getMonth() + 1}月`]); }
  return out;
}
function cSearch() {
  const f = C.s; const n = searchResults().length;
  const adv = [f.soon ? '快過期' : '', f.maxSpend ? `低消 ≤ NT$${f.maxSpend}` : ''].filter(Boolean).join('、');
  return `<div class="cx-page">
    ${head('優惠搜尋', '餐點 × 節慶月份，雙條件探索')}
    <div class="field"><label for="s-q" class="cx-label">關鍵字</label><input id="s-q" type="search" class="cx-input" data-cbind="s.q" value="${esc(f.q)}" placeholder="甜點 / 火鍋 / 義大利麵"></div>
    <div class="field"><span class="cx-label">節慶場合</span><div class="cx-grid4" role="group" aria-label="節慶場合">${OCC.map(([l, t]) => chip('occ', t, l, f.occ === t)).join('')}</div></div>
    <div class="field"><span class="cx-label">優惠月份</span><div class="cx-grid3" role="group" aria-label="優惠月份">${months6().map(([ym, l]) => chip('ym', ym, l, f.ym === ym)).join('')}</div></div>
    <div class="field"><span class="cx-label">價格／需求（可複選）</span><div class="cx-grid3" role="group" aria-label="價格與需求">${NEEDS.map((x) => chip('need', x, x, f.needs.includes(x))).join('')}</div></div>
    ${note('顯示優惠期限與低消，避免到店才發現限制')}
    <button type="button" class="btn cx-btn-y" data-act="advOpen">進階篩選：快過期 / 低消上限${adv ? `<span class="cx-adv">（${esc(adv)}）</span>` : ''}</button>
    <button type="button" class="btn cx-btn-l" data-act="goResults" ${n ? '' : 'disabled'} id="s-count">${n ? `查看 ${n} 筆符合的優惠 →` : '沒有符合的優惠，試試放寬條件'}</button>
    ${f.q || f.occ || f.ym || f.needs.length || adv ? '<button type="button" class="link" data-act="clearSearch" style="align-self:center">清除全部條件</button>' : ''}
  </div>`;
}
function cResults() {
  const list = searchResults(); const f = C.s;
  const sum = [f.q && `「${f.q}」`, f.occ && (OCC.find((o) => o[1] === f.occ) || [f.occ])[0], f.ym && `${+f.ym.slice(5)}月`, ...f.needs, f.soon && '快過期', f.maxSpend && `低消 ≤ ${f.maxSpend}`].filter(Boolean).join('・') || '全部優惠';
  return `<div class="cx-page">
    ${head('符合的優惠', `${esc(sum)}・${list.length} 筆`, '<button type="button" class="link" data-act="goSearch2">修改條件 ›</button>')}
    <div class="cx-seg" role="group" aria-label="顯示方式">${chip('noop', '', '列表 ✓', true)}${chip('goMap', 'results', '地圖', false)}</div>
    ${list.length ? list.map(dCard).join('') : emptyBox('🔍', '沒有符合的優惠', '回上一頁放寬條件')}
  </div>`;
}

/* ---------- C03 附近優惠地圖 ---------- */
function cMap() {
  const fromResults = cTop().from === 'results';
  const deals = fromResults ? searchResults() : S.deals.filter(visibleToConsumer);
  const stores = [...new Set(deals.map((d) => d.store))];
  if (!stores.includes(C.mapSel)) C.mapSel = stores[0] || null;
  const sel = C.mapSel ? deals.filter((d) => d.store === C.mapSel) : [];
  return `<div class="cx-page">
    ${head('附近優惠地圖', '列表／地圖一鍵切換')}
    <div class="cx-seg" role="group" aria-label="顯示方式">${chip(fromResults ? 'back' : 'mapList', '', '列表', false)}${chip('noop', '', '地圖 ✓', true)}</div>
    <div class="cx-map" role="group" aria-label="地圖（示意）">
      <span class="road h" style="top:40px"></span><span class="road h" style="top:178px"></span><span class="road h" style="top:300px"></span>
      <span class="road v" style="left:60px"></span><span class="road v" style="left:150px"></span><span class="road v" style="left:240px"></span>
      <span class="lbl" style="left:150px;top:14px">中央路</span><span class="lbl" style="left:10px;top:160px">民生路</span>
      <span class="park" style="left:14px;top:200px">中央公園</span>
      ${stores.map((id) => { const s = storeOf(id); const [x, y, l] = s.pin || [100, 100, s.cat]; return `<button type="button" class="pin" style="left:${x}px;top:${y}px" data-act="pin" data-id="${id}" aria-pressed="${C.mapSel === id}" aria-label="${esc(s.name)}，${dealsOfStore(id).length} 個優惠">${esc(l)}</button>`; }).join('')}
    </div>
    ${sel.length ? sel.map(dCard).join('') : emptyBox('📍', '這個範圍沒有優惠')}
    ${note('地圖位置為示意，未連接即時定位')}
  </div>`;
}

/* ---------- C04 優惠詳情 ---------- */
function cDeal(id) {
  const d = dealOf(id); const s = storeOf(d.store);
  const st = statusOf(d); const mine = myClaimOf(d.id);
  const following = S.follows.includes(s.id);
  let claimBtn;
  if (mine && !mine.usedAt && st !== 'ended') claimBtn = `<button type="button" class="btn secondary" data-act="showCode" data-id="${mine.id}">出示優惠碼（${mine.code}）</button>`;
  else if (mine && mine.usedAt) claimBtn = `<button type="button" class="btn secondary" disabled>✓ 已使用（${mdhm(mine.usedAt)}）</button>`;
  else if (st !== 'live') claimBtn = '<button type="button" class="btn secondary" disabled>優惠已結束</button>';
  else if (d.limit && d.left <= 0) claimBtn = '<button type="button" class="btn secondary" disabled>已送完</button>';
  else claimBtn = `<button type="button" class="btn secondary" data-act="claim" data-id="${d.id}">領取優惠碼，到店出示</button>`;
  const left = d.limit ? `・剩 ${d.left}/${d.limit} 份` : '';
  return `<div class="cx-page">
    ${head('優惠詳情', '重要限制透明揭露，放心安排')}
    <section class="cx-dhero">
      <div><b>${HERO[d.type] || '好日子<br>一起過。'}</b><span><span class="nw">${esc(s.name)}</span><br><span class="nw">${esc(d.en || EN[d.type] || 'Special offer')}</span></span></div>
      ${s.photo ? `<span class="ph" style="background-image:url('${esc(s.photo)}')" aria-hidden="true"></span>` : CAKE}
    </section>
    ${st !== 'live' ? '<div class="warnbox">⚠ 這個優惠已經結束，不能再領取。</div>' : ''}
    <div><h2 class="cx-dtitle">${esc(d.title)}</h2><p class="cx-gift">${giftIco(d)} ${esc(giftText(d))}${valueOf(d) ? `<span class="cx-cap">（${esc(valueOf(d))}）</span>` : ''}</p><p class="cap">適合${esc(d.target)}・${ymd(d.from)} – ${ymd(d.to)}${left}${isUpcoming(d) ? `・${md(d.from)} 起可使用` : ''}</p></div>
    <div class="cx-chips">
      <button type="button" class="cx-chip" data-act="follow" data-id="${s.id}" aria-pressed="${following}">${following ? '已追蹤 ♥' : '追蹤店家 ♡'}</button>
      <button type="button" class="cx-chip" data-act="health" data-id="${d.id}">回報使用狀況 +20 P</button>
    </div>
    <section class="stack" style="gap:8px"><h3 class="cx-h3">使用條件</h3>
      <ul class="cx-ul">${allConds(d).map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      ${d.note ? `<p class="cap">備註：${esc(d.note)}</p>` : ''}
    </section>
    ${note('實際是否供應，以店家公告及現場為準')}
    <section class="cx-box"><b>${esc(s.name)}</b><span class="cx-cap">${esc(s.cat)}・步行 ${s.walk} 分</span>
      <span class="cx-cap">📍 ${esc(s.address)}</span><span class="cx-cap">🕒 ${s.hours.map((g) => `<span class="nw">${daysText(g.days)}</span> ${timesHtml(g.times)}`).join('<br>　 ')}</span></section>
    <button type="button" class="btn cx-btn-l" data-act="addPlanOpen" data-id="${d.id}" ${st === 'live' ? '' : 'disabled'}>加入行程安排 →</button>
    ${claimBtn}
  </div>`;
}

/* ---------- 優惠碼（到店出示） ---------- */
function cCode(claimId) {
  const c = claimOf(claimId); const d = dealOf(c.dealId); const s = storeOf(d.store);
  const st = claimState(c);
  return `<div class="cx-page center">
    <div style="align-self:flex-start">${back()}</div>
    <div><div class="cap">${esc(s.name)}</div><div class="h2">${esc(d.title)}</div><div class="cx-gift">${esc(giftText(d))}</div></div>
    ${st === 'used' ? `<div class="used-stamp fade" role="status">✓ 已使用・${mdhm(c.usedAt)}<div class="cap" style="color:var(--ok);font-weight:400">店員已確認，謝謝光臨！</div></div>`
      : st === 'ended' ? '<div class="warnbox" style="width:100%">這個優惠已經結束，不能使用了。</div>'
      : `<div class="barcode-box">${barcode(c.code)}</div>
         <div><div class="cap">或念號碼給店員</div><div class="code-big" aria-label="號碼 ${c.code.split('').join(' ')}">${c.code}</div></div>
         ${isUpcoming(d) ? `<div class="warnbox" style="width:100%">${md(d.from)} 起才能使用，到時候再出示就好。</div>` : `<div style="width:100%">${note('請店員掃描條碼。打開這個畫面不會用掉優惠。')}</div>`}`}
    <div class="card" style="width:100%;text-align:left"><b>使用條件</b><ul class="cx-ul">${allConds(d).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    ${st === 'open' ? `<button type="button" class="btn secondary danger" data-act="returnAsk" data-id="${c.id}">不需要了，退回這個優惠碼</button>` : ''}
  </div>`;
}
function codeRow(c) {
  const d = dealOf(c.dealId); const s = storeOf(d.store); const st = claimState(c);
  const tag = st === 'used' ? '<span class="chip live">✓ 已使用</span>' : st === 'ended' ? '<span class="chip ended">已結束</span>' : isUpcoming(d) ? `<span class="chip review">${md(d.from)} 起</span>` : `<b>#${c.code} ›</b>`;
  return `<button type="button" data-act="showCode" data-id="${c.id}" style="min-height:52px;align-items:center;width:100%;text-align:left"><span>${esc(s.name)}・${esc(d.title)}</span>${tag}</button>`;
}
function cWallet() {
  const list = myClaims().sort((a, b) => b.at - a.at);
  const open = list.filter((c) => claimState(c) === 'open'); const done = list.filter((c) => claimState(c) !== 'open');
  const shown = C.walletTab === 'open' ? open : done;
  return `<div class="cx-page">
    ${head('我的優惠碼', '到店時打開，給店員掃條碼就好')}
    <div class="cx-seg" role="group" aria-label="篩選">${chip('wtab', 'open', `可使用（${open.length}）`, C.walletTab === 'open')}${chip('wtab', 'done', `已使用・已結束（${done.length}）`, C.walletTab === 'done')}</div>
    ${shown.length ? `<div class="list">${shown.map(codeRow).join('')}</div>` : emptyBox('🎟', C.walletTab === 'open' ? '還沒有可使用的優惠碼' : '還沒有使用紀錄', '', '<button type="button" class="btn secondary small" data-act="tab" data-id="home">去找優惠</button>')}
  </div>`;
}

/* ---------- C05 我的關注、C11 優惠通知 ---------- */
function notifs() {
  const out = [];
  if (S.notifyOn) {
    S.follows.forEach((sid) => dealsOfStore(sid).filter((d) => !S.seenDeals.includes(d.id)).forEach((d) => out.push({ kind: 'new', unread: true, title: `新優惠・${storeOf(sid).name}`, body: `${d.title}開跑！`, link: '查看優惠詳情', act: 'open', id: d.id })));
  }
  S.plans.forEach((p) => {
    if (!p.dealId) return; const d = dealOf(p.dealId);
    if (!d || !visibleToConsumer(d)) out.push({ kind: 'change', title: '活動異動提醒', body: `你排入 ${md(p.date)} 的「${d ? d.title : '優惠'}」已結束`, link: '檢查行程', act: 'goPlanDate', id: p.date });
    else if (p.date < d.from || p.date > d.to) out.push({ kind: 'change', title: '活動異動提醒', body: `你排入 ${md(p.date)} 的「${d.title}」不在優惠期間`, link: '檢查行程', act: 'goPlanDate', id: p.date });
  });
  const watch = [...new Set([...S.favs, ...S.plans.map((p) => p.dealId).filter(Boolean)])].map(dealOf).filter((d) => d && visibleToConsumer(d) && daysLeft(d) <= 31 && daysLeft(d) >= 0).sort((a, b) => daysLeft(a) - daysLeft(b)).slice(0, 2);
  watch.forEach((d) => out.push({ kind: 'soon', title: '活動即將到期', body: `${storeOf(d.store).name}「${d.title}」距離結束剩 ${daysLeft(d)} 天`, link: '查看優惠條件', act: 'open', id: d.id }));
  out.forEach((n) => { n.key = `${n.kind}:${n.id}:${n.body}`; n.unread = !S.readNotifs.includes(n.key); });
  return out;
}
function followCard(sid) {
  const s = storeOf(sid); const ds = dealsOfStore(sid);
  const fresh = ds.filter((d) => !S.seenDeals.includes(d.id));
  const d = fresh[0] || ds[0];
  if (!d) return `<div class="cx-card static"><span class="cx-vis empty" aria-hidden="true"><span class="emo">${s.emoji || '🍽'}</span></span><span class="cx-info"><b class="cx-store">${esc(s.name)}</b><span class="cx-cap">目前沒有優惠，有新優惠會通知你</span></span></div>`;
  return `<button type="button" class="cx-card fade" data-act="open" data-id="${d.id}">
    ${vis(d)}${fresh.length ? '<span class="cx-newtag">新!</span>' : ''}
    <span class="cx-info">${valueOf(d) ? `<span class="cx-tag">${esc(valueOf(d))}</span>` : ''}
      <b class="cx-store" style="margin-top:24px">${esc(s.name)}</b>
      <b class="cx-title">${esc(d.title)}</b>
      <span class="cx-cap">${fresh.length ? `新優惠 ${fresh.length} 則・有效至 ${md(d.to)}` : `已有 ${ds.length} 則優惠活動`}</span></span></button>`;
}
function cFollow() {
  const n = notifs().filter((x) => x.unread).length;
  return `<div class="cx-page">
    ${head('我的關注', '喜歡的店家，優惠不漏接', `<button type="button" class="cx-chip" data-act="goNotifs" aria-label="優惠通知，${n} 則未讀">🔔 通知${n ? `<span class="cx-dot">${n}</span>` : ''}</button>`)}
    ${S.notifyOn ? note('✓ 已開啟「關注店家發布新優惠」通知') : '<div class="warnbox">通知已關閉，關注店家上架新優惠時不會提醒你。</div>'}
    ${S.follows.length ? S.follows.map(followCard).join('') : emptyBox('♡', '還沒有關注的店家', '在優惠詳情按「追蹤店家」', '<button type="button" class="btn secondary small" data-act="tab" data-id="home">去探索</button>')}
    <button type="button" class="link" data-act="followsOpen" style="align-self:flex-start">＋ 管理關注的店家</button>
    <h2 class="cx-h2">通知偏好</h2>
    <div class="cx-box">
      <div class="row between"><span id="nt-l">新上架優惠通知</span><button type="button" class="cx-switch" role="switch" aria-checked="${S.notifyOn}" aria-labelledby="nt-l" data-act="notifyToggle"><span class="cx-cap" aria-hidden="true">${S.notifyOn ? '已開啟' : '已關閉'}</span><span class="track" aria-hidden="true"><span class="knob"></span></span></button></div>
      <span class="cx-cap">只追蹤生日／節慶主題，避免頻繁推播</span>
    </div>
  </div>`;
}
function cNotifs() {
  const list = notifs();
  return `<div class="cx-page">
    ${head('優惠通知', '關注上架、行程變動與到期提醒')}
    ${list.length ? list.map((n, i) => `<section class="cx-ncard ${i === 0 && n.kind === 'new' ? 'y' : ''}"><b>${n.unread || (C.fresh || []).includes(n.key) ? '<span class="cx-new">● 未讀</span> ' : ''}${esc(n.title)}</b><span>${esc(n.body)}</span><button type="button" class="link" data-act="${n.act}" data-id="${esc(n.id)}">${n.link}  →</button></section>`).join('')
      : emptyBox('🔔', '目前沒有通知', '關注店家上架新優惠時會出現在這裡')}
    ${note('新上架通知只發送給有追蹤且同意接收者')}
  </div>`;
}

/* ---------- C06 慶祝行事曆 ---------- */
// 同一天的行程一律依時間排序（行事曆與計算機共用）
const plansOn = (date) => S.plans.filter((p) => p.date === date).sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
// 調整順序＝交換兩個行程的時間，順序與時間永遠一致
const swapTime = (a, b) => { [a.time, b.time] = [b.time, a.time]; };
function defaultCalDate() { return C.calDate || S.plans.map((p) => p.date).filter((x) => x >= today()).sort()[0] || today(); }
function planTitle(p) { if (!p.dealId) return esc(p.title || '自訂行程'); const d = dealOf(p.dealId); return `<span class="nw">${esc(storeOf(d.store).name)}・</span><span class="nw">${esc(d.title)}</span>`; }
function planWarn(p) {
  if (!p.dealId) return ''; const d = dealOf(p.dealId);
  if (!visibleToConsumer(d)) return '<span class="err-t cx-cap b">⚠ 優惠已結束</span>';
  if (p.date < d.from || p.date > d.to) return `<span class="err-t cx-cap b">⚠ 這天不在優惠期間（${md(d.from)}–${md(d.to)}）</span>`;
  return '';
}
function cPlan() {
  const date = C.calDate = defaultCalDate();
  const ym = C.calMonth = C.calMonth || date.slice(0, 7);
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay(); const days = new Date(y, m, 0).getDate();
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const iso = `${ym}-${pad(d)}`; const n = plansOn(iso).length;
    cells += `<button type="button" class="${n ? 'has' : ''} ${iso === today() ? 'today' : ''}" data-act="calDay" data-id="${iso}" aria-pressed="${iso === date}" aria-label="${m}月${d}日${n ? `，已安排 ${n} 個活動` : ''}">${d}</button>`;
  }
  const items = plansOn(date);
  const dObj = new Date(date + 'T00:00');
  return `<div class="cx-page">
    ${head('慶祝行事曆', '拖拉活動安排聚餐路線')}
    ${planNav('plan')}
    <div class="cx-monthbar"><button type="button" class="icon-btn" data-act="calMonth" data-id="-1" aria-label="上個月">〈</button><b>${y} 年 ${m} 月</b><button type="button" class="icon-btn" data-act="calMonth" data-id="1" aria-label="下個月">〉</button></div>
    <div class="cx-cal"><div class="dow" aria-hidden="true">${[...DOW].map((x) => `<span>${x}</span>`).join('')}</div><div class="grid">${cells}</div></div>
    <h2 class="cx-h2">${md(date)} 星期${DOW[dObj.getDay()]}・${items.length ? '已安排' : '還沒安排'}</h2>
    ${items.length ? `<div class="stack" id="plan-list">${items.map((p, i) => `
      <div class="cx-pitem" draggable="true" data-pid="${p.id}">
        <span class="cx-handle" tabindex="0" role="button" aria-label="${esc(p.time)} 行程，按上下鍵與相鄰行程對調時間" title="拖曳到另一個行程上，對調兩者的時間">⠿</span>
        <div class="body"><b>${esc(p.time)}  ${planTitle(p)}</b>
        <span class="cx-cap">${p.dealId ? `優惠 ${esc(shortOf(dealOf(p.dealId)))}` : '自訂行程'}｜預計 ${p.people} 人</span>${planWarn(p)}</div>
        <button type="button" class="icon-btn" data-act="pDel" data-id="${p.id}" aria-label="刪除 ${esc(p.time)} 行程">✕</button>
      </div>`).join('')}</div>
      <button type="button" class="btn secondary" data-act="planNav" data-id="calc">算算這天能省多少 →</button>` : emptyBox('📅', '這天還沒有安排', '從探索找優惠，按「加入行程安排」')}
    <button type="button" class="btn cx-btn-l" data-act="tab" data-id="home">＋ 加入其他優惠行程</button>
  </div>`;
}

/* ---------- C07 省錢行程計算機 ---------- */
function calcData(date) {
  const items = plansOn(date).map((p) => ({ p, d: p.dealId ? dealOf(p.dealId) : null }));
  const rows = items.filter((x) => x.d).map((x) => ({ ...x, r: priceOf({ ...x.d, price: x.p.price || x.d.price }, x.p.people) }));
  const pay = rows.reduce((a, x) => a + x.r.pay, 0); const saveAmt = rows.reduce((a, x) => a + x.r.save, 0);
  return { items, rows, pay, save: saveAmt, people: Math.max(0, ...items.map((x) => x.p.people)) };
}
function calcSummary(date) {
  const c = calcData(date); const over = c.pay - S.budget;
  return `<b class="cx-big">預估實際支出  NT$${fmt(c.pay)}</b><b>可確認現省金額：NT$${fmt(c.save)}</b>
    ${over > 0 ? `<span class="err-t cx-cap b">⚠ 超出預算 NT$${fmt(over)}</span>` : `<span class="cx-cap">預算內，還剩 NT$${fmt(-over)}</span>`}`;
}
function cCalc() {
  const date = C.calDate = defaultCalDate();
  const dates = [...new Set(S.plans.map((p) => p.date))].sort();
  const c = calcData(date);
  return `<div class="cx-page">
    ${head('省錢行程計算機', '排程同時計算預估優惠')}
    ${planNav('calc')}
    ${dates.length > 1 ? `<div class="cx-chips" role="group" aria-label="選擇日期">${dates.map((x) => chip('calDate', x, md(x), x === date)).join('')}</div>` : ''}
    <section class="cx-ycard"><label for="budget">${md(date)} 慶生聚餐總預算</label>
      <div class="row" style="gap:8px"><b class="cx-big">NT$</b><input id="budget" class="cx-budget" type="number" inputmode="numeric" min="0" step="100" data-cbind="budget" value="${S.budget}"></div>
      <span class="s">已規劃 ${c.items.length} 個活動・${c.people} 位同行</span></section>
    ${c.items.length ? c.items.map(({ p, d }) => {
      if (!d) return `<div class="cx-calc"><div class="cc-row"><b>${esc(p.time)}　${esc(p.title || '自訂行程')}</b><span class="cx-cap">不計入優惠</span></div></div>`;
      const r = priceOf({ ...d, price: p.price || d.price }, p.people);
      const price = `<input class="cx-price" type="number" inputmode="numeric" min="0" step="10" data-cbind="price:${p.id}" value="${r.orig}" aria-label="${esc(storeOf(d.store).name)} 預估原價">`;
      // 計算機卡片：時間＋店名／金額輸入／結果，各佔一行（不沿用行程頁的拖曳三欄排版）
      return `<div class="cx-calc"><b>${esc(p.time)}　${esc(storeOf(d.store).name)}</b>
        ${d.mode === '送'
          ? `<div class="cc-row"><span class="cc-in">主餐 NT$ ${price}</span><span class="cx-cap">＋ 贈品約 NT$${r.giftValue}</span></div>
             <span class="cx-cap">贈品不算現金折抵，不計入現省金額。</span>`
          : `<div class="cc-row"><span class="cc-in">原價 NT$ ${price}</span><span class="cx-cap">優惠後 NT$<b id="pay-${p.id}">${fmt(r.pay)}</b></span></div>
             <div class="cc-row end"><b>預估省下 NT$<span id="save-${p.id}">${fmt(r.save)}</span></b></div>`}</div>`;
    }).join('') : emptyBox('🧮', '這天還沒有行程', '先到行事曆安排，或從探索加入優惠')}
    <section class="cx-gcard" id="calc-sum" aria-live="polite">${calcSummary(date)}</section>
    <p class="cx-cap">金額是預估：原價可以點數字修改，實際以店家結帳為準。</p>
    <button type="button" class="btn cx-btn-l" data-act="shareTrip" ${c.items.length ? '' : 'disabled'}>儲存並分享行程</button>
  </div>`;
}

/* ---------- C08 大家的慶生行程 ---------- */
function cCommunity() {
  const tags = ['小資慶生', '雙人約會', '朋友聚餐'];
  const list = S.templates.filter((t) => !C.tmplTag || t.tag === C.tmplTag);
  return `<div class="cx-page">
    ${head('大家的慶生行程', '公開模板一鍵套用與分享')}
    ${planNav('community')}
    <div class="cx-grid3" role="group" aria-label="行程類型">${tags.map((t) => chip('tmplTag', t, t, C.tmplTag === t)).join('')}</div>
    ${list.map((t) => `<section class="cx-tcard">
      <h2 class="h2">${esc(t.title)}</h2>
      <span class="cx-cap">${esc(t.by)}分享  ·  ${t.people} 人  ·  ${t.hours} 小時</span>
      <span>${t.steps.map(([tm, l]) => `${tm} ${esc(l)}`).join(' → ')}</span>
      ${t.note ? `<span class="cx-cap">${esc(t.note)}</span>` : ''}
      ${t.save ? `<b>預估可確認省 NT$${t.save}</b>` : ''}
      <button type="button" class="link" data-act="applyOpen" data-id="${t.id}" style="align-self:flex-start">套用這份行程 →</button>
    </section>`).join('') || emptyBox('🗺', '這個類型還沒有模板')}
    ${note('套用前重新檢查優惠期限及條件')}
    <button type="button" class="btn cx-btn-l" data-act="publishOpen" ${S.plans.length ? '' : 'disabled'}>發布我的行程模板</button>
  </div>`;
}

/* ---------- C09 優惠健檢回報 ---------- */
function cPoints() {
  const r = C.rep; const deals = S.deals.filter(visibleToConsumer);
  return `<div class="cx-page">
    ${head('優惠健檢回報', '協助確認資訊，賺取平台點數')}
    <section class="cx-ycard"><h2 class="h2">讓下一位慶生者少踩雷</h2><span class="s">有效回報審核通過可獲得點數</span><b class="cx-mid">目前點數餘額  ${S.points} P</b></section>
    <div class="field"><label for="rep-deal" class="cx-label">選擇優惠店家</label>
      <select id="rep-deal" class="cx-input" data-cbind="rep.deal" ${r.err && !r.deal ? 'aria-invalid="true" aria-describedby="rep-err"' : ''}><option value="">請選擇</option>${deals.map((d) => `<option value="${d.id}" ${r.deal === d.id ? 'selected' : ''}>${esc(storeOf(d.store).name)} · ${esc(d.title)}</option>`).join('')}</select>
      ${r.err && !r.deal ? `<span class="ferr" id="rep-err">⚠ ${esc(r.err)}</span>` : ''}</div>
    <div class="field"><span class="cx-label">現場使用狀況</span><div class="cx-grid3" role="group" aria-label="現場使用狀況">${['正常可用', '贈品缺貨', '資訊有誤'].map((x) => chip('repStatus', x, x, r.status === x)).join('')}</div></div>
    <div class="field"><label for="rep-note" class="cx-label">補充說明</label><textarea id="rep-note" class="cx-input cx-textarea" maxlength="100" data-cbind="rep.note" placeholder="現場有兌換成功，需確認證件">${esc(r.note)}</textarea></div>
    ${note('避免灌水：需審核，不能自行按提交即發點')}
    <button type="button" class="btn cx-btn-l" data-act="repSubmit">提交回報（待審核）</button>
    ${S.reports.length ? `<h2 class="cx-h2">我的回報</h2>${S.reports.map((x) => `<div class="cx-box">
      <div class="row between"><b>${esc(storeOf(dealOf(x.dealId).store).name)} · ${esc(x.status)}</b>${x.ok ? '<span class="chip live">✓ 通過 +20 P</span>' : '<span class="chip review">◷ 待審核</span>'}</div>
      ${x.note ? `<span class="cx-cap">${esc(x.note)}</span>` : ''}
      ${x.ok ? '' : `<div class="demo"><span class="cap">示範用：模擬平台審核</span><button type="button" class="btn small" data-act="repApprove" data-id="${x.id}">審核通過</button></div>`}</div>`).join('')}` : ''}
  </div>`;
}

/* ---------- C10 我的會員與點數 ---------- */
function cMe() {
  const open = myClaims().filter((c) => claimState(c) === 'open');
  return `<div class="cx-page">
    ${head('我的會員與點數', '儲存回報紀錄、獎勵與會員條碼')}
    <section class="cx-member"><b>會員卡</b><span>Member   DEMO-0001</span><b class="pts">${S.points} P</b>
      <span class="s">會員碼（示意，非真實核銷碼）</span><span class="barcode" aria-hidden="true"></span></section>
    <div class="row between"><h2 class="cx-h2">我的優惠碼</h2><button type="button" class="link" data-act="goWallet">全部 ›</button></div>
    ${open.length ? `<div class="list">${open.slice(0, 3).map(codeRow).join('')}</div>` : '<p class="cx-cap">還沒有可使用的優惠碼，在優惠詳情按「領取優惠碼」。</p>'}
    <h2 class="cx-h2">點數獲得紀錄</h2>
    <div class="cx-box">${S.pointLog.slice().reverse().map((l) => `<span>✓ ${esc(l.t)}   <b>+${l.p} P</b></span>`).join('')}
      <span class="cx-cap">本月獎勵紀錄 ${S.pointLog.filter((l) => sameMonth(l.at, Date.now())).length} 筆</span><span class="cx-cap">點數規則依平台後續實際公告</span></div>
    <section class="cx-gcard"><h2 class="h2">可兌換獎勵</h2><span>示例：滿 100 P 換限定小禮</span><button type="button" class="link" data-act="redeemInfo" style="align-self:flex-start">查看兌換資格 →</button></section>
    <button type="button" class="cx-row" data-act="goLink"><span>📍 常去店家連動</span><span class="cap">›</span></button>
    <button type="button" class="btn cx-btn-l" data-act="login">登入 / 帳號與 Google 連動</button>
    <button type="button" class="btn secondary" data-act="switchRole">切換身份</button>
  </div>`;
}

/* ---------- C12 常去店家連動 ---------- */
function cLink() {
  return `<div class="cx-page">
    ${head('常去店家連動', '整合常去店家，優先發現優惠')}
    <section class="cx-ycard tall"><h2 class="cx-h2">連結你的常用店家</h2><span>從熟悉的商家開始找生日優惠</span><span class="s">手動收藏也能使用全部核心功能</span></section>
    <section class="cx-box"><h2 class="h2">Google 地圖資料連動</h2><span class="cx-cap">需授權並確認 API 允許取得的資料</span><span class="cx-cap">此為功能概念，不代表已完成串接</span></section>
    <button type="button" class="btn cx-btn-l" data-act="authInfo">查看可用的授權方式</button>
    <button type="button" class="btn cx-btn-l" data-act="followsOpen">改用手動新增常去店家</button>
    ${note('若無法取得 Google 常去店清單，採手動追蹤作替代')}
    <button type="button" class="btn secondary" data-act="importG">匯入 Google Maps 清單</button>
  </div>`;
}

/* ---------- 彈出面板 ---------- */
function cSheet() {
  const sh = C.sheet; if (!sh) return '';
  if (sh.k === 'adv') {
    return sheetHtml('進階篩選', `
      <label class="check"><input type="checkbox" data-act="advSoon" ${C.s.soon ? 'checked' : ''}>快過期（14 天內結束）</label>
      <div class="field"><span class="cx-label">低消上限</span><div class="cx-grid4">${[[0, '不限'], [250, '250'], [500, '500'], [1000, '1,000']].map(([v, l]) => chip('advMax', v, v ? `≤ ${l}` : l, C.s.maxSpend === v)).join('')}</div></div>
      <button type="button" class="btn" data-act="closeSheet">完成</button>`);
  }
  if (sh.k === 'addPlan') {
    const d = dealOf(sh.id);
    return sheetHtml('加入行程安排', `
      <div class="field"><label for="ap-date" class="cx-label">日期（優惠期間 ${md(d.from)}–${md(d.to)}）</label><input id="ap-date" type="date" class="cx-input" data-cbind="ap.date" value="${sh.date}" min="${d.from > today() ? d.from : today()}" max="${d.to}" ${sh.err ? 'aria-invalid="true" aria-describedby="ap-err"' : ''}>${sh.err ? `<span class="ferr" id="ap-err">⚠ ${esc(sh.err)}</span>` : ''}</div>
      <div class="two"><div class="field"><label for="ap-time" class="cx-label">時間</label><input id="ap-time" type="time" class="cx-input" data-cbind="ap.time" value="${sh.time}"></div><span></span>
        <div class="field"><span class="cx-label">人數</span><div class="row" style="gap:4px"><button type="button" class="icon-btn" data-act="apPeople" data-id="-1" aria-label="減少">−</button><b aria-live="polite">${sh.people} 人</b><button type="button" class="icon-btn" data-act="apPeople" data-id="1" aria-label="增加">＋</button></div></div></div>
      <button type="button" class="btn" data-act="apSave">加入行程</button>`, `${esc(storeOf(d.store).name)}・${esc(d.title)}`);
  }
  if (sh.k === 'follows') {
    return sheetHtml('關注的店家', Object.values(S.stores).map((s) => `<button type="button" class="opt" data-act="follow" data-id="${s.id}" aria-pressed="${S.follows.includes(s.id)}"><span style="font-size:23px" aria-hidden="true">${s.emoji}</span><span class="grow"><b>${esc(s.name)}</b><br><span class="cap">${esc(s.cat)}・${dealsOfStore(s.id).length} 個優惠</span></span><span>${S.follows.includes(s.id) ? '已關注 ✓' : '＋ 關注'}</span></button>`).join('') + '<button type="button" class="btn" data-act="closeSheet">完成</button>', '關注後，店家上架新優惠會通知你');
  }
  if (sh.k === 'apply') {
    const t = S.templates.find((x) => x.id === sh.id);
    return sheetHtml(`套用「${t.title}」`, `
      <div class="field"><label for="tp-date" class="cx-label">要排在哪一天？</label><input id="tp-date" type="date" class="cx-input" data-cbind="tp.date" value="${sh.date}" min="${today()}"></div>
      <ul class="cx-ul">${t.steps.map(([tm, l, id]) => { const d = id && dealOf(id); const bad = d && (!visibleToConsumer(d) || sh.date < d.from || sh.date > d.to); return `<li>${tm} ${esc(l)}${d ? `・${esc(storeOf(d.store).name)}` : ''}${bad ? ' <b class="err-t">（這天不能用優惠）</b>' : ''}</li>`; }).join('')}</ul>
      <button type="button" class="btn" data-act="applySave">套用到行事曆</button>`, '套用前會重新檢查每個優惠的期限');
  }
  if (sh.k === 'publish') {
    const dates = [...new Set(S.plans.map((p) => p.date))].sort();
    return sheetHtml('發布我的行程模板', `
      <div class="field"><span class="cx-label">選一天的行程</span><div class="cx-chips">${dates.map((x) => chip('pubDate', x, md(x), sh.date === x)).join('')}</div></div>
      <div class="field"><label for="pub-t" class="cx-label">模板名稱</label><input id="pub-t" class="cx-input" maxlength="20" data-cbind="pub.title" value="${esc(sh.title)}" placeholder="例如：平日小資慶生"></div>
      <div class="field"><span class="cx-label">類型</span><div class="cx-grid3">${['小資慶生', '雙人約會', '朋友聚餐'].map((x) => chip('pubTag', x, x, sh.tag === x)).join('')}</div></div>
      <button type="button" class="btn" data-act="pubSave">發布</button>`, '只會公開店家與時間，不會公開你的個人資料');
  }
  if (sh.k === 'return') {
    const c = claimOf(sh.id); const d = dealOf(c.dealId);
    return sheetHtml('退回這個優惠碼？', `<div class="stack"><button type="button" class="btn danger" data-act="returnDo" data-id="${c.id}">退回</button><button type="button" class="btn secondary" data-act="closeSheet">先留著</button></div>`,
      `${esc(d.title)}・號碼 ${c.code}${d.limit ? '。退回後名額會還給其他人' : ''}，之後想用可以再領一次。`);
  }
  if (sh.k === 'info') return sheetHtml(sh.title, `<p>${sh.body}</p><button type="button" class="btn" data-act="closeSheet">知道了</button>`);
  return '';
}

/* ---------- 動作 ---------- */
function goPlanTab(p, date) { if (date) { C.calDate = date; C.calMonth = date.slice(0, 7); } C.stack = [{ p }]; C.sheet = null; renderC(true); }
function addPlanItems(date, steps) { steps.forEach((x) => S.plans.push({ id: uid('p'), date, ...x })); save(); }

const C_ACT = {
  tab: (id) => { C.stack = [{ p: id }]; C.sheet = null; renderC(true); },
  back: cBack,
  noop: () => {},
  closeSheet: () => { C.sheet = null; renderC(); },
  open: (id) => cGo('deal', { id }),
  showCode: (id) => cGo('code', { id }),
  goWallet: () => cGo('wallet'),
  returnAsk: (id) => { C.sheet = { k: 'return', id }; renderC(); },
  returnDo: (id) => {
    const c = claimOf(id); const d = dealOf(c.dealId);
    S.claims = S.claims.filter((x) => x.id !== id); if (d.limit) d.left = Math.min(d.limit, d.left + 1);
    save(); C.sheet = null; C.stack = C.stack.filter((x) => !(x.p === 'code' && x.id === id)); if (!C.stack.length) C.stack = [{ p: 'home' }];
    renderAll(true); toast('已退回優惠碼');
  },
  wtab: (id) => { C.walletTab = id; renderC(); },
  // 首頁與搜尋
  homeChip: (id) => { C.homeChip = C.homeChip === id ? null : id; renderC(); },
  clearHome: () => { C.homeChip = null; C.q = ''; renderC(); },
  goSearch: () => { if (C.q) C.s.q = C.q; cGo('search'); },
  goMap: (from) => cGo('map', { from }),
  mapList: () => { C.stack.pop(); cGo('results'); },
  monthDeals: () => { C.s = { q: '', occ: null, ym: thisYM(), needs: [], soon: false, maxSpend: 0 }; cGo('results'); },
  occ: (id) => { C.s.occ = C.s.occ === id ? null : id; renderC(); },
  ym: (id) => { C.s.ym = C.s.ym === id ? null : id; renderC(); },
  need: (id) => { const n = C.s.needs; C.s.needs = n.includes(id) ? n.filter((x) => x !== id) : [...n, id]; renderC(); },
  advOpen: () => { C.sheet = { k: 'adv' }; renderC(); },
  advSoon: () => { C.s.soon = !C.s.soon; renderC(); },
  advMax: (v) => { C.s.maxSpend = +v; renderC(); },
  goResults: () => cGo('results'),
  goSearch2: () => { const i = C.stack.findIndex((x) => x.p === 'search'); if (i >= 0) { C.stack = C.stack.slice(0, i + 1); renderC(true); } else cGo('search'); },
  clearSearch: () => { C.s = { q: '', occ: null, ym: null, needs: [], soon: false, maxSpend: 0 }; renderC(); },
  pin: (id) => { C.mapSel = id; renderC(); },
  // 詳情
  follow: (id) => {
    const on = S.follows.includes(id);
    S.follows = on ? S.follows.filter((x) => x !== id) : [...S.follows, id];
    save(); renderC(); if (!C.sheet) toast(on ? `已取消追蹤 ${storeOf(id).name}` : `已追蹤 ${storeOf(id).name}，有新優惠會通知你`);
  },
  health: (id) => { C.rep = { deal: id, status: '正常可用', note: '', err: '' }; C.stack = [{ p: 'points' }]; renderC(true); },
  claim: (id) => {
    const d = dealOf(id);
    if (d.limit) { if (d.left <= 0) return; d.left -= 1; }
    const c = { id: uid('c'), dealId: id, code: newCode(), who: 'me', at: Date.now(), usedAt: null };
    S.claims.push(c); log('claim', id); save();
    C.stack.push({ p: 'code', id: c.id }); renderAll(true);
    toast(`已領取！優惠碼 ${c.code}`);
  },
  addPlanOpen: (id) => {
    const d = dealOf(id); const start = d.from > today() ? d.from : today();
    C.sheet = { k: 'addPlan', id, date: start, time: '18:00', people: d.conds.some((c) => c.includes('4 人')) ? 4 : 2, err: '' }; renderC();
  },
  apPeople: (v) => { C.sheet.people = Math.min(12, Math.max(1, C.sheet.people + +v)); renderC(); },
  apSave: () => {
    const sh = C.sheet; const d = dealOf(sh.id);
    if (!sh.date) { sh.err = '請選日期'; renderC(); return; }
    if (sh.date < d.from || sh.date > d.to) { sh.err = `這個優惠只能在 ${md(d.from)}–${md(d.to)} 使用`; renderC(); return; }
    if (sh.date < today()) { sh.err = '這天已經過了'; renderC(); return; }
    addPlanItems(sh.date, [{ time: sh.time || '18:00', dealId: d.id, people: sh.people }]);
    goPlanTab('plan', sh.date);
    toast(`已加入 ${md(sh.date)} 的行程`);
  },
  // 關注與通知
  goNotifs: () => {
    // 進通知頁就算已讀（紅點歸零），但這次仍標出剛剛還沒讀的那幾則
    C.fresh = notifs().filter((n) => n.unread).map((n) => n.key);
    S.readNotifs.push(...C.fresh); save();
    cGo('notifs');
  },
  followsOpen: () => { C.sheet = { k: 'follows' }; renderC(); },
  notifyToggle: () => { S.notifyOn = !S.notifyOn; save(); renderC(); toast(S.notifyOn ? '已開啟新上架優惠通知' : '已關閉新上架優惠通知'); },
  goPlanDate: (date) => goPlanTab('plan', date),
  // 行程
  planNav: (id) => goPlanTab(id),
  calDay: (iso) => { C.calDate = iso; renderC(); },
  calDate: (iso) => { C.calDate = iso; renderC(); },
  calMonth: (v) => { const [y, m] = C.calMonth.split('-').map(Number); const d = new Date(y, m - 1 + +v, 1); C.calMonth = isoOf(d).slice(0, 7); renderC(); },
  pMove: (arg) => {
    const [id, dir] = arg.split(':'); const p = S.plans.find((x) => x.id === id);
    const same = plansOn(p.date); const other = same[same.indexOf(p) + +dir]; if (!other) return;
    swapTime(p, other); save(); renderC(); toast(`已對調 ${other.time} 和 ${p.time} 的行程`);
  },
  pDel: (id) => {
    const i = S.plans.findIndex((x) => x.id === id); const [p] = S.plans.splice(i, 1); save(); renderC();
    toast('已從行程移除', () => { S.plans.splice(i, 0, p); save(); renderC(); });
  },
  shareTrip: () => toast('已儲存行程，分享連結已複製（示範）'),
  tmplTag: (id) => { C.tmplTag = C.tmplTag === id ? null : id; renderC(); },
  applyOpen: (id) => { C.sheet = { k: 'apply', id, date: defaultCalDate() }; renderC(); },
  applySave: () => {
    const sh = C.sheet; const t = S.templates.find((x) => x.id === sh.id);
    let skipped = 0;
    addPlanItems(sh.date, t.steps.map(([time, l, id]) => {
      const d = id && dealOf(id);
      if (d && (!visibleToConsumer(d) || sh.date < d.from || sh.date > d.to)) { skipped++; return { time, title: `${l}（${storeOf(d.store).name}，優惠不適用）`, people: t.people }; }
      return d ? { time, dealId: id, people: t.people } : { time, title: l, people: t.people };
    }));
    const date = sh.date;
    goPlanTab('plan', date);
    toast(skipped ? `已套用，${skipped} 個優惠這天不能用` : `已套用到 ${md(date)}`);
  },
  publishOpen: () => { const dates = [...new Set(S.plans.map((p) => p.date))].sort(); C.sheet = { k: 'publish', date: C.calDate && dates.includes(C.calDate) ? C.calDate : dates[0], title: '', tag: '小資慶生' }; renderC(); },
  pubDate: (id) => { C.sheet.date = id; renderC(); },
  pubTag: (id) => { C.sheet.tag = id; renderC(); },
  pubSave: () => {
    const sh = C.sheet; const items = plansOn(sh.date); const c = calcData(sh.date);
    const steps = items.map((p) => [p.time, p.dealId ? storeOf(dealOf(p.dealId).store).name : (p.title || '自訂'), p.dealId || null]);
    S.templates.unshift({ id: uid('t'), tag: sh.tag, title: sh.title.trim() || `${md(sh.date)} 的慶生行程`, by: '我', people: c.people || 2, hours: Math.max(1, steps.length * 2), steps, save: c.save, note: '' });
    save(); C.sheet = null; C.tmplTag = null; renderC(); toast('已發布到「大家的慶生行程」');
  },
  // 點數
  repStatus: (id) => { C.rep.status = id; renderC(); },
  repSubmit: () => {
    if (!C.rep.deal) { C.rep.err = '請選擇要回報的優惠'; renderC(); cEl().querySelector('#rep-deal').focus(); return; }
    S.reports.unshift({ id: uid('r'), dealId: C.rep.deal, status: C.rep.status, note: C.rep.note.trim(), at: Date.now(), ok: false });
    save(); C.rep = { deal: '', status: '正常可用', note: '', err: '' }; renderC(); toast('已送出，審核通過後會加 20 P');
  },
  repApprove: (id) => {
    const r = S.reports.find((x) => x.id === id); r.ok = true; S.points += 20; S.pointLog.push({ t: '有效健檢回報', p: 20, at: Date.now() });
    save(); renderC(); toast('審核通過，獲得 20 P');
  },
  // 我的
  redeemInfo: () => { C.sheet = { k: 'info', title: '兌換資格', body: S.points >= 100 ? `你有 ${S.points} P，可以兌換 1 份限定小禮（示範，實際依平台公告）。` : `還差 ${100 - S.points} P 才能兌換。` }; renderC(); },
  goLink: () => cGo('link'),
  switchRole: () => setMode('landing'),
  login: () => { C.sheet = { k: 'info', title: '登入與 Google 連動', body: '示範版不需要登入，資料只存在這台電腦的瀏覽器。正式版會提供 Google 帳號登入。' }; renderC(); },
  authInfo: () => { C.sheet = { k: 'info', title: '可用的授權方式', body: '1. Google 帳號登入後，授權讀取「已儲存的地點」。<br>2. 只讀取店名與位置，不讀取行車紀錄。<br>3. 隨時可以在設定取消授權。<br><br>此為功能概念，尚未串接。' }; renderC(); },
  importG: () => toast('概念示範：尚未串接 Google Maps，請先手動新增'),
};

function onCInput(e) {
  const t = e.target; const b = t.dataset.cbind; if (!b) return;
  if (b === 'q') { C.q = t.value; cEl().querySelector('#c-list').innerHTML = homeList(); return; }
  if (b === 's.q') {
    C.s.q = t.value; const n = searchResults().length; const btn = cEl().querySelector('#s-count');
    btn.disabled = !n; btn.textContent = n ? `查看 ${n} 筆符合的優惠 →` : '沒有符合的優惠，試試放寬條件'; return;
  }
  if (b === 'budget') { S.budget = Math.max(0, +t.value || 0); save(); cEl().querySelector('#calc-sum').innerHTML = calcSummary(C.calDate); return; }
  if (b.startsWith('price:')) {
    const p = S.plans.find((x) => x.id === b.slice(6)); p.price = Math.max(0, +t.value || 0); save();
    const d = dealOf(p.dealId); const r = priceOf({ ...d, price: p.price }, p.people);
    const pay = cEl().querySelector(`#pay-${p.id}`); if (pay) { pay.textContent = fmt(r.pay); cEl().querySelector(`#save-${p.id}`).textContent = fmt(r.save); }
    cEl().querySelector('#calc-sum').innerHTML = calcSummary(C.calDate); return;
  }
  if (b === 'rep.deal') { C.rep.deal = t.value; if (t.value && C.rep.err) { C.rep.err = ''; renderC(); } return; }
  if (b === 'rep.note') { C.rep.note = t.value; return; }
  if (b === 'ap.date') { C.sheet.date = t.value; return; }
  if (b === 'ap.time') { C.sheet.time = t.value; return; }
  if (b === 'tp.date') { C.sheet.date = t.value; if (e.type === 'change') renderC(); return; }
  if (b === 'pub.title') { C.sheet.title = t.value; }
}

function bindConsumer() {
  const el = cEl();
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a || a.disabled) return;
    if (a.dataset.act === 'closeSheet' && a.classList.contains('overlay') && e.target.closest('[data-stop]')) return;
    const fn = C_ACT[a.dataset.act];
    if (fn) fn(a.dataset.id);
  });
  el.addEventListener('input', onCInput);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset.cbind === 'q') { e.preventDefault(); C.s = { q: C.q.trim(), occ: null, ym: null, needs: [], soon: false, maxSpend: 0 }; cGo('results'); }
    const h = e.target.closest && e.target.closest('.cx-handle');
    if (h && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const id = h.closest('[data-pid]').dataset.pid; C_ACT.pMove(`${id}:${e.key === 'ArrowUp' ? -1 : 1}`); el.querySelector(`[data-pid="${id}"] .cx-handle`)?.focus(); }
    if (e.key === 'Enter' && e.target.dataset.cbind === 's.q') { e.preventDefault(); if (searchResults().length) cGo('results'); }
  });
  el.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT' || e.target.type === 'date') onCInput(e); });
  // 拖曳調整行程順序；鍵盤可在把手上按上下鍵
  el.addEventListener('dragstart', (e) => { const it = e.target.closest('[data-pid]'); if (it) { C.drag = it.dataset.pid; it.classList.add('dragging'); } });
  el.addEventListener('dragover', (e) => { if (C.drag && e.target.closest('[data-pid]')) e.preventDefault(); });
  el.addEventListener('drop', (e) => {
    const it = e.target.closest('[data-pid]'); if (!C.drag || !it || it.dataset.pid === C.drag) return;
    e.preventDefault();
    const p = S.plans.find((x) => x.id === C.drag); const other = S.plans.find((x) => x.id === it.dataset.pid);
    swapTime(p, other); C.drag = null; save(); renderC(); toast(`已對調 ${other.time} 和 ${p.time} 的行程`);
  });
  el.addEventListener('dragend', () => { C.drag = null; el.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging')); });
}
