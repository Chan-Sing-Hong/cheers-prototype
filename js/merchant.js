'use strict';
/* ===== 商家端 ===== */
const M = {
  stack: [{ p: 'landing' }], authed: false,
  listTab: 'live', draft: null, dirty: false, errors: {}, sheet: null, customCond: '',
  statDeal: 'all', period: 'today', metric: 'view', detailPeriod: 'day',
  rd: { code: '', step: 'scan', claimId: null, checks: [], error: null, doneId: null },
  sf: null, sfMode: 'edit', sigInput: '', terms: false,
};
const mTop = () => M.stack[M.stack.length - 1];
const mEl = () => document.getElementById('merchant');
const myStore = () => storeOf(MY);
const clone = (o) => JSON.parse(JSON.stringify(o));
const ROOTS = ['stats', 'deals', 'redeem', 'me'];

function mGo(p, extra = {}) { M.stack.push({ p, ...extra }); M.sheet = null; renderM(true); }
function mBack() { if (M.stack.length > 1) M.stack.pop(); M.sheet = null; M.errors = {}; renderM(true); }
function mTab(k) { M.stack = [{ p: k }]; M.sheet = null; M.errors = {}; if (k === 'redeem') rdReset(); renderM(true); }

function renderM(nav) {
  const el = mEl();
  const keepToast = el.querySelector(':scope > .toast');
  const prevScroll = el.querySelector('.view')?.scrollTop || 0;
  const t = mTop();
  const pages = {
    landing: mLanding, stats: mStats, detail: mDetail, deals: mDeals, form: mForm, formCond: mFormCond, preview: mPreview, submitted: mSubmitted,
    redeem: mRedeem, me: mMe, storeEdit: () => mStoreForm('edit'), reg1: () => mStoreForm('reg1'), reg2: mReg2, regDone: mRegDone,
  };
  const root = M.stack[0].p;
  const showTabs = M.authed && (ROOTS.includes(t.p) || t.p === 'detail');
  const rejected = myDeals().filter((d) => d.status === 'rejected').length;
  el.innerHTML = statusbar()
    + `<div class="view">${pages[t.p]()}</div>`
    + (showTabs ? tabbar([['stats', '總覽'], ['deals', '活動', '', rejected || ''], ['redeem', '核銷'], ['me', '我的']], root) : '')
    + sheetRender();
  if (!nav) el.querySelector('.view').scrollTop = prevScroll;
  if (keepToast) el.appendChild(keepToast);
}

const ferr = (k) => (M.errors[k] ? `<span class="ferr" id="e-${k}">⚠ ${esc(M.errors[k])}</span>` : '');
const inv = (k) => (M.errors[k] ? `aria-invalid="true" aria-describedby="e-${k}"` : '');
const topnav = (left, title, right = '<span style="width:44px"></span>') => `<div class="topnav">${left}<b>${esc(title)}</b>${right}</div>`;
const backBtn = (label = '‹ 返回') => `<button type="button" class="link" data-act="back">${label}</button>`;

/* =========================================================
   Landing：商家第一次來，先說清楚加入的好處
   ========================================================= */
function mLanding() {
  const benefits = [
    ['🎂', '節日客人主動找上門', '生日、聖誕、跨年，客人正在找慶祝的地方。'],
    ['🎁', '不用打折砍價', '送一份甜點，就能吸引一整桌客人來慶祝。'],
    ['📊', '看得到成效', '多少人看過、領取、真的到店，數字都清楚。'],
  ];
  return `<div class="page">
    <div class="row between"><b>🎉 小預算，大生日！ <span class="cap">商家版</span></b>
      ${M.authed ? backBtn('‹ 回到我的') : '<button type="button" class="link" data-act="login">登入</button>'}</div>
    <div class="cover hero" style="height:200px;background-image:url('assets/hotpot.png')">
      <div class="cover-txt"><b>讓壽星、情侶、家庭<br>選在你的店慶祝</b></div>
    </div>
    <button type="button" class="btn" data-act="regStart">免費加入，開始上架優惠</button>
    ${M.authed ? '' : '<button type="button" class="link" data-act="login" style="align-self:center">已經是合作店家？登入 ›</button>'}
    <section class="stack" aria-label="加入的好處"><h2 class="h2">為什麼加入？</h2>
      ${benefits.map(([i, t, s]) => `<div class="card" style="flex-direction:row;align-items:center;gap:16px"><span style="font-size:23px" aria-hidden="true">${i}</span><span class="stack" style="gap:2px"><b>${t}</b><span class="cap">${s}</span></span></div>`).join('')}
    </section>
    <section class="stack" aria-label="怎麼開始"><h2 class="h2">三步驟開始</h2>
      <div class="howto"><div><b>1 填店家資料</b><span>約 3 分鐘</span></div><div><b>2 上架優惠</b><span>審核通過就上架</span></div><div><b>3 到店核銷</b><span>手機掃碼</span></div></div>
    </section>
    <div class="tip">💡 目前<b>免費</b>使用，不用綁信用卡。</div>
    <button type="button" class="btn" data-act="regStart">免費加入</button>
  </div>`;
}

/* =========================================================
   數據（總覽 N05、詳情 N06）
   ========================================================= */
const metricOf = (k) => METRICS.find((m) => m.k === k);
const evCount = (d, k, fn) => S.events.filter((e) => e.dealId === d.id && e.type === k && fn(e.at, Date.now())).length;
const usedCount = (d, fn) => S.claims.filter((c) => c.dealId === d.id && c.usedAt && fn(c.usedAt, Date.now())).length;
function kv(d, k, period) {
  if (period === 'today') return k === 'redeem' ? usedCount(d, sameDay) : d.base.today[k] + evCount(d, k, sameDay);
  return Math.round(d.base.months[5] * metricOf(k).f) + (k === 'redeem' ? usedCount(d, sameMonth) : evCount(d, k, sameMonth));
}
const statDeals = () => (M.statDeal === 'all' ? myDeals().filter((d) => ['live', 'ended'].includes(statusOf(d))) : [dealOf(M.statDeal)]);
const sum = (arr, fn) => arr.reduce((a, x) => a + fn(x), 0);
const noise = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; h ^= h >>> 13; return ((h * 2654435761) >>> 0) % 1000 / 1000; };
const dealLabel = () => (M.statDeal === 'all' ? '全部優惠' : dealOf(M.statDeal).title);

function dailySeries(deals, k) {
  const labels = [], values = [];
  for (let i = 0; i < 14; i++) {
    const iso = isoOf(new Date(Date.now() - (13 - i) * DAY));
    labels.push(i === 13 ? '今天' : md(iso));
    values.push(sum(deals, (d) => {
      if (iso < d.from || iso > d.to) return 0;
      if (i === 13) return kv(d, k, 'today');
      if (i === 12) return d.base.yday[k];
      const ref = k === 'redeem' ? d.base.yday.redeem : d.base.today[k];
      return Math.round(ref * (0.55 + 0.5 * noise(d.id + k + i)));
    }));
  }
  return { labels, values };
}
function monthlySeries(deals, k) {
  const now = new Date(); const labels = [];
  for (let i = 5; i >= 0; i--) labels.push(`${new Date(now.getFullYear(), now.getMonth() - i, 1).getMonth() + 1}月`);
  const f = metricOf(k).f;
  const values = labels.map((_, i) => sum(deals, (d) => (i === 5 ? kv(d, k, 'month') : Math.round(d.base.months[i] * f))));
  return { labels, values };
}

function mStats() {
  const deals = statDeals();
  const hasData = sum(deals, (d) => kv(d, 'view', 'month') + d.base.months.reduce((a, b) => a + b, 0)) > 0;
  const kpi = (m) => {
    const v = sum(deals, (d) => kv(d, m.k, M.period));
    let delta = '';
    if (M.period === 'today') {
      const y = sum(deals, (d) => d.base.yday[m.k]); const diff = v - y;
      delta = `<span class="delta ${diff < 0 ? 'down' : ''}">${diff === 0 ? '和昨天一樣' : `比昨天 ${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)}`}</span>`;
    }
    return `<button type="button" class="kpi ${m.k === 'redeem' ? 'key' : ''}" data-act="metric" data-id="${m.k}">
      <span class="row"><span class="cap">${m.label}</span><span class="cap" aria-hidden="true">›</span></span>
      <span><span class="num">${fmt(v)}</span> <span class="cap">${m.unit}</span></span>${delta}</button>`;
  };
  const claimM = sum(deals, (d) => kv(d, 'claim', 'month')); const redeemM = sum(deals, (d) => kv(d, 'redeem', 'month'));
  return `<div class="page">
    <div><h1 class="h1">總覽</h1><p class="sub">${esc(myStore().name)}・${M.period === 'today' ? `今天 ${md(today())}` : `${new Date().getMonth() + 1} 月 1 日到今天`}</p></div>
    <button type="button" class="pill" data-act="sheet" data-id="dealFilter" aria-haspopup="dialog" style="align-self:flex-start">篩選：${esc(dealLabel())} ▾</button>
    <div class="seg" role="group" aria-label="期間"><button type="button" data-act="period" data-id="today" aria-pressed="${M.period === 'today'}">今天</button><button type="button" data-act="period" data-id="month" aria-pressed="${M.period === 'month'}">這個月</button></div>
    ${hasData ? `<div class="kpis">${METRICS.map(kpi).join('')}</div>
      <p class="cap">點數字可以看每日、每月的變化。</p>
      ${claimM ? `<div class="tip">這個月有 <b>${claimM}</b> 人領取優惠，其中 <span class="nw"><b>${redeemM}</b> 次到店核銷</span><span class="nw">（${Math.round((redeemM / claimM) * 100)}%）</span>。</div>` : ''}`
      : `<div class="empty"><span class="ico" aria-hidden="true">📊</span><b>還沒有數據</b><span class="cap">優惠上架後，客人瀏覽、領取的數字會出現在這裡。</span><button type="button" class="btn small" data-act="newDeal">＋ 新增優惠</button></div>`}
    <button type="button" class="btn secondary" data-act="tab" data-id="redeem">📷 掃碼核銷</button>
  </div>`;
}

function mDetail() {
  const m = metricOf(M.metric); const deals = statDeals();
  const daily = M.detailPeriod === 'day';
  const { labels, values } = daily ? dailySeries(deals, m.k) : monthlySeries(deals, m.k);
  const last = values[values.length - 1]; const prev = values[values.length - 2];
  let insight;
  if (daily) {
    const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    const mx = Math.max(...values); const mi = values.indexOf(mx);
    insight = mx ? `最近 14 天平均每天 ${avg} ${m.unit}，最多是 ${labels[mi]} 的 ${mx} ${m.unit}。` : '最近 14 天還沒有數據。';
  } else insight = `這個月到今天 ${fmt(last)} ${m.unit}，上個月整月 ${fmt(prev)} ${m.unit}。`;
  return `<div class="page">
    ${topnav(backBtn(), m.title)}
    <p class="sub">${esc(m.desc)}</p>
    <button type="button" class="pill" data-act="sheet" data-id="dealFilter" aria-haspopup="dialog" style="align-self:flex-start">篩選：${esc(dealLabel())} ▾</button>
    <div class="pills fit" role="group" aria-label="指標">${METRICS.map((x) => `<button type="button" class="pill" data-act="dMetric" data-id="${x.k}" aria-pressed="${x.k === m.k}">${x.label}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="期間"><button type="button" data-act="dPeriod" data-id="day" aria-pressed="${daily}">每日</button><button type="button" data-act="dPeriod" data-id="month" aria-pressed="${!daily}">每月</button></div>
    <div><span class="cap">${daily ? '今天' : '這個月到今天'}</span><div><span class="num">${fmt(last)}</span> <span class="cap">${m.unit}</span></div></div>
    ${barChart({ labels, values, unit: m.unit, caption: daily ? `最近 14 天每日${m.title}` : `最近 6 個月每月${m.title}`, showIdx: daily ? [1, 4, 7, 10, 13] : null })}
    <div class="tip">${esc(insight)}</div>
    ${daily ? '<p class="cap">優惠開始前、結束後的日子顯示 0。</p>' : '<p class="cap">本月只算到今天；沒有數據的月份顯示 0。</p>'}
  </div>`;
}

/* =========================================================
   活動（N01）
   ========================================================= */
const TABS = [['live', '上架中', (s) => s === 'live'], ['review', '審核中', (s) => s === 'review' || s === 'rejected'], ['ended', '已結束', (s) => s === 'ended'], ['draft', '草稿', (s) => s === 'draft']];

function dealCard(d) {
  const st = statusOf(d);
  const meta = [`${ymd(d.from) || '未設定'} – ${ymd(d.to) || '未設定'}`, d.target, d.limit ? (st === 'live' ? `剩 ${d.left}/${d.limit} 份` : `限量 ${d.limit} 份`) : ''].filter(Boolean).join('・');
  let body = '', actions = '';
  if (st === 'live') {
    body = `<div class="cap">今天：瀏覽 ${kv(d, 'view', 'today')}・領取 ${kv(d, 'claim', 'today')}・核銷 ${kv(d, 'redeem', 'today')}</div>`;
    actions = `<button type="button" class="btn small" data-act="editDeal" data-id="${d.id}">✎ 編輯</button><button type="button" class="btn small secondary" data-act="dealStats" data-id="${d.id}">查看數據</button><button type="button" class="btn small secondary danger" data-act="askEnd" data-id="${d.id}">結束活動</button>`;
  } else if (st === 'review') {
    body = `<div class="progress"><span class="ok-t">✓ 已發布 ${mdhm(d.submittedAt)}</span>›<b class="warn-t">◷ 審核中</b>›<span class="cap">上架</span></div>
      <span class="cap">通常 1 個工作天內完成</span>
      <div class="demo"><span class="cap">示範用：模擬平台審核結果</span><div class="actions" style="margin:0"><button type="button" class="btn small" data-act="approve" data-id="${d.id}">審核通過</button><button type="button" class="btn small secondary" data-act="reject" data-id="${d.id}">不通過</button></div></div>`;
    actions = `<button type="button" class="btn small secondary" data-act="withdraw" data-id="${d.id}">撤回修改</button>`;
  } else if (st === 'rejected') {
    body = `<div class="errbox"><div class="t">✕ 未通過的原因</div>${esc(d.reason)}</div>`;
    actions = `<button type="button" class="btn small" data-act="editDeal" data-id="${d.id}">修改後重新發布</button>`;
  } else if (st === 'draft') {
    actions = `<button type="button" class="btn small" data-act="editDeal" data-id="${d.id}">繼續編輯</button><button type="button" class="btn small secondary danger" data-act="delDraft" data-id="${d.id}">刪除</button>`;
  } else {
    actions = `<button type="button" class="btn small secondary" data-act="dealStats" data-id="${d.id}">查看數據</button><button type="button" class="btn small secondary" data-act="copyDeal" data-id="${d.id}">複製成新優惠</button>`;
  }
  return `<article class="card ${st === 'rejected' ? 'err' : ''} fade">
    <div class="card-title"><span class="h2">${typeIcon(d.type)} ${esc(d.title || '（未命名）')}</span>${statusChip(st, d)}</div>
    <span>${d.gift ? `${giftIco(d)} ${esc(giftText(d))}${valueOf(d) ? `<span class="cap">（${esc(valueOf(d))}）</span>` : ''}` : '<span class="cap">（還沒填優惠內容）</span>'}</span>
    <span class="cap">${esc(meta)}</span>${body}
    <div class="actions">${actions}</div>
  </article>`;
}

function mDeals() {
  const all = myDeals();
  const tab = TABS.find((t) => t[0] === M.listTab);
  const list = all.filter((d) => tab[2](statusOf(d)));
  return `<div>${cover(myStore())}</div><div class="page deals-page">
    <div class="row between"><h1 class="h1">優惠活動</h1><button type="button" class="btn small" data-act="newDeal">＋ 新增優惠</button></div>
    <div class="pills fit" role="group" aria-label="活動狀態">${TABS.map(([k, label, fn]) => `<button type="button" class="pill" data-act="listTab" data-id="${k}" aria-pressed="${k === M.listTab}">${label} ${all.filter((d) => fn(statusOf(d))).length}</button>`).join('')}</div>
    ${list.length ? list.map(dealCard).join('') : `<div class="empty"><span class="ico" aria-hidden="true">🗂</span><b>沒有${tab[1]}的優惠</b>${M.listTab === 'live' ? '<button type="button" class="btn small" data-act="newDeal">＋ 新增優惠</button>' : ''}</div>`}
  </div>`;
}

/* =========================================================
   新增 / 編輯優惠（STEP 01 類型 → 02 條件 → 03 預覽並發布 → 完成）
   ========================================================= */
const autoTitleOf = (type) => `${type}優惠`;
const isAutoTitle = (title) => !title.trim() || TYPES.some(([t]) => title.trim() === autoTitleOf(t));
// 名稱下方的說明：自動帶入時說明規則；名稱是自己取的就提供一鍵套用
const titleHint = (d) => (!M.autoTitle && d.type && d.title.trim() !== autoTitleOf(d.type)
  ? `<button type="button" class="btn small secondary" data-act="useAutoTitle" style="align-self:flex-start">改用「${esc(autoTitleOf(d.type))}」</button>`
  : '<span class="help">選了類型會自動帶入名稱，可以再改。</span>');
function openForm(id, copy) {
  if (id) {
    M.draft = clone(dealOf(id));
    if (copy) Object.assign(M.draft, { id: uid('d'), status: 'draft', from: '', to: '', reason: '', submittedAt: null, base: blankStats(), left: null });
  } else M.draft = D({ id: uid('d'), store: MY, title: '', type: '', from: today(), to: '', status: 'draft' });
  M.draft.limit = M.draft.limit == null ? null : String(M.draft.limit);
  M.draft.conds = M.draft.conds.map((c) => (/^需身分驗證（/.test(c) ? '需身分驗證' : c)); // 之前版本存過「需身分驗證（壽星本人）」，統一回一般條件
  M.autoTitle = isAutoTitle(M.draft.title); // 名稱是否為系統帶入的「某某優惠」（商家自己取的名稱不覆蓋）
  M.errors = {}; M.dirty = !!copy; M.customCond = '';
  M.condOpen = {}; // 使用條件的展開狀態，預設全部收合（右側摘要看得到目前設定）
  M.condOn = {};   // 勾選了但還沒填值的條件
  mGo('form');
}

// 三步驟：1 選擇活動類型 → 2 設定優惠條件 → 3 預覽並發布
const STEP_NAMES = ['選擇活動類型', '設定優惠條件', '預覽並發布'];
const STEP_PAGES = ['form', 'formCond', 'preview'];
function stepper(cur) {
  return `<ol class="stepper" aria-label="上架步驟，目前第 ${cur} 步，共 3 步">${STEP_NAMES.map((n, i) => {
    const k = i + 1; const st = k < cur ? 'done' : k === cur ? 'on' : 'todo';
    const inner = `<span class="sn">STEP 0${k}${k < cur ? ' ✓' : ''}</span><b>${n}</b>`;
    return `<li class="${st}" ${k === cur ? 'aria-current="step"' : ''}>${k < cur ? `<button type="button" data-act="stepTo" data-id="${k}" aria-label="回到步驟 ${k}：${n}">${inner}</button>` : `<div>${inner}</div>`}</li>`;
  }).join('')}</ol>`;
}

function validateDraft(step) {
  const d = M.draft; const e = {};
  if (step !== 2) {
    if (!d.type) e.type = '請選一個活動類型';
    if (!d.title.trim()) e.title = '請填活動名稱';
  }
  if (step !== 1) {
    if (!d.gift.trim()) e.gift = d.mode === '送' ? '請填要送什麼，例如：手工甜點一份' : '請填減免內容，例如：雙人套餐折 300 元';
    if (M.condOn.min && (d.minSpend === '' || d.minSpend == null)) e.minSpend = '請填最低消費金額，或取消勾選「最低消費」';
    else if (d.minSpend !== '' && d.minSpend != null && !(+d.minSpend >= 1 && Number.isInteger(+d.minSpend))) e.minSpend = '請填 1 以上的整數';
    M.dateBad = '';
    if (!d.from && !d.to) { e.date = '請選開始和結束日期'; M.dateBad = 'both'; }
    else if (!d.from) { e.date = '請選開始日期'; M.dateBad = 'from'; }
    else if (!d.to) { e.date = '請選結束日期'; M.dateBad = 'to'; }
    else if (d.to < d.from) { e.date = '結束日期要在開始日期之後'; M.dateBad = 'both'; }
    else if (d.to < today()) { e.date = '結束日期已經過了'; M.dateBad = 'to'; }
    if (M.condOn.limit && (d.limit == null || d.limit === '')) e.limit = '請填限量份數，或取消勾選「限量」';
    else if (d.limit != null && !(+d.limit >= 1 && Number.isInteger(+d.limit))) e.limit = '請填 1 以上的整數';
    else if (d.limit != null && claimedOf(dealOf(d.id)) > +d.limit) e.limit = `已經有 ${claimedOf(dealOf(d.id))} 份被領走，數量不能少於這個數字`;
  }
  M.errors = e;
  return Object.keys(e).length === 0;
}
const FIELD_ID = { title: 'f-title', type: 'f-type', date: 'f-date', gift: 'f-gift', limit: 'f-limit', minSpend: 'f-min' };

function formHead(cur) {
  const d = M.draft; const errs = Object.entries(M.errors);
  const left = cur === 1 ? '<button type="button" class="link" data-act="formExit">✕ 離開</button>' : backBtn('‹ 上一步');
  return `${topnav(left, dealOf(d.id) && dealOf(d.id).status !== 'draft' ? '修改優惠' : '新增優惠', isLiveEdit() || cur === 3 ? undefined : '<button type="button" class="link" data-act="saveDraft">儲存草稿</button>')}
    ${stepper(cur)}
    ${cur === 3 && isLiveEdit() ? '<div class="tip">這個優惠正在上架中，儲存後消費者端會立刻更新；已領取的優惠碼仍然有效。</div>' : ''}
    ${errs.length ? `<div class="errbox" role="alert" tabindex="-1"><div class="t">有 ${errs.length} 個地方要修改</div>${errs.map(([k, v]) => `<button type="button" class="link" data-act="focusField" data-id="${FIELD_ID[k]}" style="display:block;min-height:44px">• ${esc(v)}</button>`).join('')}</div>` : ''}`;
}

// 日期顯示固定成 2026/12/09（三），不受瀏覽器語系影響（英文 Chrome 會顯示 09-Dec-2026）
const dateTxt = (v) => { if (!v) return '<span class="ph">年 / 月 / 日</span>'; const [y, m, dd] = v.split('-'); const w = '日一二三四五六'[new Date(+y, +m - 1, +dd).getDay()]; return `${y}/${m}/${dd}（${w}）`; };

// 表單區塊：標題＋內容的卡片，讓欄位分組、版面好掃讀
const sec = (title, body, hint = '') => `<section class="fsec"><div class="fsec-h"><h2 class="fsec-t">${title}</h2>${hint ? `<span class="cap">${hint}</span>` : ''}</div>${body}</section>`;
const ntd = (id, bind, val, ph, extra = '') => `<div class="affix"><span aria-hidden="true">NT$</span><input id="${id}" class="input" type="number" inputmode="numeric" min="0" data-mbind="${bind}" value="${esc(val ?? '')}" placeholder="${ph}" ${extra}></div>`;
const formFoot = (html) => `<div class="form-foot">${html}</div>`;

// 卡片大字：表單不另外填，系統依優惠內容自動產生；需要時在 STEP 03 預覽旁修改
const autoShort = (d) => (d.gift.trim() ? shortOf({ ...d, short: '' }) : (d.mode === '送' ? '送甜點' : '折300'));
// 折扣・減免：內容寫了「折 N 元」就直接當作可省金額，不必另外填
const giftSaving = (d) => (d.mode === '減免' ? +((String(d.gift).match(/折\s*(\d+)\s*元/) || [])[1] || 0) : 0);
const worthHint = (d) => (giftSaving(d) ? `已從內容抓到可省金額，消費者端會顯示「可省 NT$${giftSaving(d)}」。` : '');
// 預覽與存檔時用：可省金額能自動抓到就不採用手填的數字
const normWorth = (d) => (giftSaving(d) ? '' : d.worth);

/* STEP 01 選擇活動類型：類型・名稱・對象 */
function mForm() {
  const d = M.draft;
  return `<div class="page form-page">
    ${formHead(1)}
    ${sec('活動類型', `<div class="field" id="f-type" tabindex="-1">
      <div class="pills two-col" role="group" aria-label="活動類型" ${inv('type')}>${TYPES.map(([t, i]) => `<button type="button" class="pill" data-act="dType" data-id="${t}" aria-pressed="${d.type === t}">${i} ${t}</button>`).join('')}</div>${ferr('type')}</div>`)}
    ${sec('活動名稱', `
      <div class="field"><label for="f-title" class="sr-only">活動名稱</label><input id="f-title" class="input" data-mbind="d:title" value="${esc(d.title)}" maxlength="20" placeholder="例如：壽星同行贈送指定甜點" ${inv('title')}>${ferr('title')}<span id="title-hint" class="stack">${titleHint(d)}</span></div>`)}
    ${sec('適用對象', `<div class="pills four-col" role="group" aria-label="適用對象">${TARGETS.map((t) => `<button type="button" class="pill" data-act="dTarget" data-id="${t}" aria-pressed="${d.target === t}">${t}</button>`).join('')}</div>`)}
    ${formFoot('<button type="button" class="btn" data-act="toStep" data-id="2">下一步：設定優惠條件</button>')}
  </div>`;
}

// 多人同行：存成「N 人同行」條件，消費者端與核銷清單直接沿用
const GROUP_RE = /^(\d+) 人同行$/; const GROUP_MIN = 2; const GROUP_MAX = 20;
const groupOf = (d) => { const c = d.conds.find((x) => GROUP_RE.test(x)); return c ? +c.match(GROUP_RE)[1] : 0; };
function setGroup(n) {
  const c = M.draft.conds; const t = `${n} 人同行`;
  M.draft.conds = !n ? c.filter((x) => !GROUP_RE.test(x)) : c.some((x) => GROUP_RE.test(x)) ? c.map((x) => (GROUP_RE.test(x) ? t : x)) : [t, ...c];
  M.dirty = true; renderM();
}

// 可展開的條件：左邊勾選框＝啟用／取消這個條件；點標題列只展開／收合設定。右側摘要顯示目前設定
const condHas = (k, d) => (k === 'min' ? +d.minSpend > 0 : k === 'group' ? groupOf(d) > 0 : d.limit != null && d.limit !== '');
const condIsOn = (k) => !!M.condOn[k] || condHas(k, M.draft);
const condItem = (k, label, sum, body) => { const open = !!M.condOpen[k]; const on = condIsOn(k);
  return `<div class="cond-item${on ? ' on' : ''}">
  <div class="cond-head"><button type="button" class="cond-chk" role="checkbox" data-act="condChk" data-id="${k}" aria-checked="${on}"><span class="cond-box" aria-hidden="true">${on ? '✓' : ''}</span><span class="cond-label">${label}</span></button>
  <button type="button" class="cond-tog" data-act="condOpen" data-id="${k}" aria-expanded="${open}" aria-controls="cond-${k}" aria-label="${open ? '收合' : '展開'}${label}設定"><span class="cond-sum" id="sum-${k}">${on && sum === '不限' ? '未填' : sum}</span><span class="cond-chev" aria-hidden="true">${open ? '▴' : '▾'}</span></button></div>
  <div class="cond-body" id="cond-${k}" ${open ? '' : 'hidden'}>${body}</div></div>`; };
const minSum = (d) => (+d.minSpend > 0 ? `${d.minPer === 'person' ? '每人 ' : ''}NT$${(+d.minSpend).toLocaleString('en-US')}` : '不限');
const limitSum = (d) => (+d.limit > 0 ? `${d.limit} 份` : '不限');

/* STEP 02 設定優惠條件：內容・期間・條件・備註 */
function mFormCond() {
  const d = M.draft;
  const custom = d.conds.filter((c) => !COND_PRESETS.includes(c) && !GROUP_RE.test(c));
  const g = groupOf(d);
  return `<div class="page form-page">
    ${formHead(2)}
    ${sec('優惠內容', `
      <div class="seg" role="group" aria-label="優惠方式"><button type="button" data-act="dMode" data-id="送" aria-pressed="${d.mode === '送'}">送東西</button><button type="button" data-act="dMode" data-id="減免" aria-pressed="${d.mode === '減免'}">折扣・減免</button></div>
      <div class="field"><label for="f-gift">${d.mode === '送' ? '要送什麼' : '減免內容'}</label><input id="f-gift" class="input" data-mbind="d:gift" value="${esc(d.gift)}" maxlength="30" placeholder="${d.mode === '送' ? '例如：手工甜點一份' : '例如：聖誕雙人套餐折 300 元'}" ${inv('gift')}>${ferr('gift')}</div>
      <div class="field" id="worth-field" ${giftSaving(d) ? 'hidden' : ''}><div class="row between"><label for="f-worth" class="label">${d.mode === '送' ? '贈品價值（選填）' : '可省金額（選填）'}</label><span class="help" id="worth-help">顯示成「${d.mode === '送' ? '贈品約' : '可省'} NT$…」</span></div>${ntd('f-worth', 'd:worth', d.worth || '', d.mode === '送' ? '例如 150' : '例如 300', 'aria-describedby="worth-help"')}</div>
      <span class="help" id="worth-auto" ${giftSaving(d) ? '' : 'hidden'}>${worthHint(d)}</span>`)}
    ${sec('使用期間', `<div class="field">
        <div class="dates"><label><span class="cap">開始</span><span class="date-wrap"><input id="f-from" type="date" class="input" data-mbind="d:from" value="${d.from}" ${M.dateBad !== 'to' ? inv('date') : ''}><span class="date-txt" id="dt-from" aria-hidden="true">${dateTxt(d.from)}</span></span></label><label><span class="cap">結束</span><span class="date-wrap"><input id="f-to" type="date" class="input" data-mbind="d:to" value="${d.to}" min="${d.from}" ${M.dateBad !== 'from' ? inv('date') : ''}><span class="date-txt" id="dt-to" aria-hidden="true">${dateTxt(d.to)}</span></span></label></div>${ferr('date')}</div>`)}
    ${sec('使用條件', `
      ${condItem('min', '最低消費', minSum(d), `
        <div class="cond-split"><select class="select" data-mbind="d:minPer" aria-label="最低消費計算方式">${[['total', '總金額'], ['person', '每人']].map(([v, l]) => `<option value="${v}" ${(d.minPer === 'person' ? 'person' : 'total') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <label for="f-min" class="sr-only">最低消費金額</label>${ntd('f-min', 'd:minSpend', d.minSpend, '例如 1000', inv('minSpend'))}</div>${ferr('minSpend')}`)}
      ${condItem('group', '多人同行', g ? `${g} 人` : '不限', `
        <div class="row between"><span class="label" id="group-l">同行人數</span><div class="num-step" role="group" aria-labelledby="group-l"><button type="button" data-act="dGroupN" data-id="-1" aria-label="減少 1 人" ${!g ? 'disabled' : ''}>−</button><b aria-live="polite">${g ? `${g} 人` : '不限'}</b><button type="button" data-act="dGroupN" data-id="1" aria-label="增加 1 人" ${g >= GROUP_MAX ? 'disabled' : ''}>＋</button></div></div>`)}
      ${condItem('limit', '限量，送完為止', limitSum(d), `
        <div class="row between"><label for="f-limit" class="label">限量份數</label><div class="row"><input id="f-limit" class="input" style="width:112px" type="number" inputmode="numeric" min="1" data-mbind="d:limit" value="${esc(d.limit ?? '')}" placeholder="例如 100" ${inv('limit')}><span>份</span></div></div>${ferr('limit')}`)}
      <div class="field"><span class="label">其他條件（可複選）</span>
        <div class="pills" role="group" aria-label="其他條件">${COND_PRESETS.map((c) => `<button type="button" class="pill" data-act="dCond" data-id="${esc(c)}" aria-pressed="${d.conds.includes(c)}">${esc(c)}</button>`).join('')}
          ${custom.map((c) => `<button type="button" class="pill wide" data-act="dCond" data-id="${esc(c)}" aria-pressed="true" aria-label="移除條件 ${esc(c)}">${esc(c)} ✕</button>`).join('')}</div>
        <div class="row"><input class="input grow" data-mbind="d:custom" value="${esc(M.customCond)}" maxlength="20" placeholder="例如：不可併用" aria-label="自訂條件"><button type="button" class="btn small secondary" data-act="addCond">＋ 自訂</button></div></div>`)}
    ${sec('備註', `<textarea id="f-note" class="textarea" data-mbind="d:note" maxlength="100" placeholder="例如：限平日晚餐" aria-label="備註">${esc(d.note)}</textarea><span class="counter" id="note-count">${d.note.length} / 100</span>`, '選填')}
    ${formFoot('<button type="button" class="btn" data-act="toStep" data-id="3">下一步：預覽</button>')}
  </div>`;
}

/* STEP 03 預覽並發布：消費者預覽・提醒設定・操作按鈕 */
function mPreview() {
  const d = M.draft;
  const pd = { ...d, limit: d.limit != null ? +d.limit : null, worth: +normWorth(d) || 0, short: (d.short || '').trim(), minSpend: +d.minSpend || 0 };
  const conds = allConds(pd);
  const fans = followersOf(MY);
  return `<div class="page form-page">
    ${formHead(3)}
    <div class="pv-list">
      <div class="fsec-h"><h2 class="fsec-t">消費者預覽</h2><span class="cap">搜尋列表裡的樣子</span></div>
      ${dCard(pd, true)}
      <div class="row between pv-big"><span class="cap">照片上的大字：「${esc(shortOf(pd))}」${pd.short ? '' : '（自動產生）'}</span><button type="button" class="link" data-act="sheet" data-id="short">修改大字</button></div>
    </div>
    <div class="pv-list">
      <div class="fsec-h"><h2 class="fsec-t">優惠詳情</h2><span class="cap">點進優惠後的樣子</span></div>
      <div class="fsec pv-detail">
        <b class="h2">${esc(d.title)}</b>
        <div class="cx-gift">${giftIco(d)} ${esc(giftText(d))}${valueOf(pd) ? `<span class="cx-cap">（${esc(valueOf(pd))}）</span>` : ''}</div>
        <span class="cap">適合${esc(d.target)}・${ymd(d.from)} – ${ymd(d.to)}</span>
        <b>使用條件</b>${conds.length ? `<ul class="ul">${conds.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '<span class="cap">沒有條件</span>'}
        ${d.note ? `<span class="cap">備註：${esc(d.note)}</span>` : ''}
      </div>
    </div>
    <p class="cap demo-note">示範模式：發布後立即通過審核並上架，消費者端馬上看得到。</p>
    ${formFoot(`<label class="check foot-check"><input type="checkbox" data-act="dNotify" ${d.notify !== false ? 'checked' : ''}>${isLiveEdit() ? `再通知 ${fans} 位關注者` : `發布後通知 ${fans} 位關注者`}</label><div class="two-btn">${isLiveEdit() ? '<button type="button" class="btn secondary" data-act="back">返回修改</button>' : '<button type="button" class="btn secondary" data-act="saveDraft">儲存草稿</button>'}<button type="button" class="btn" data-act="submitDeal">${isLiveEdit() ? '儲存並更新' : '確認發布'}</button></div>`)}
  </div>`;
}

function mSubmitted() {
  const d = dealOf(mTop().id);
  return `<div class="page center">
    <div class="success-ico" aria-hidden="true">✓</div>
    <div><h1 class="h1">${mTop().edit ? '已更新！' : '已通過審核，上架了！'}</h1><p class="sub">「${esc(d.title)}」${mTop().edit ? '的新內容' : ''}現在消費者端就看得到${isUpcoming(d) ? `，${md(d.from)} 起可以使用` : ''}。</p></div>
    <div class="card" style="width:100%"><div class="progress"><span class="ok-t">✓ 發布 ${hm(d.submittedAt)}</span>›<span class="ok-t">✓ 審核通過</span>›<b class="ok-t">● 上架</b></div><span class="cap">示範模式：發布即自動通過審核</span>${mTop().notified ? `<span class="cap">🔔 已通知 ${followersOf(MY)} 位關注者</span>` : ''}</div>
    <button type="button" class="btn" style="width:100%" data-act="goLive">查看上架中的優惠</button>
    <button type="button" class="btn secondary" style="width:100%" data-act="tab" data-id="stats">回到總覽</button>
  </div>`;
}

// 編輯上架中的優惠：已被領走的份數保留，只調整剩餘量
const claimedOf = (old) => (old && old.limit != null && old.left != null ? old.limit - old.left : 0);
const leftAfter = (old, limit) => (limit == null ? null : Math.max(0, limit - claimedOf(old)));
// 示範用：關注人數＝固定基數＋消費者端是否關注這家店
const followersOf = (sid) => 36 + (S.follows.includes(sid) ? 1 : 0);
const isLiveEdit = () => { const o = dealOf(M.draft.id); return !!o && statusOf(o) === 'live'; };
function commitDraft(status) {
  const d = M.draft; const old = dealOf(d.id);
  const limit = d.limit != null && +d.limit >= 1 ? Math.floor(+d.limit) : null;
  const next = { ...d, title: d.title.trim(), gift: d.gift.trim(), minSpend: +d.minSpend > 0 ? Math.round(+d.minSpend) : '', short: (d.short || '').trim(), worth: +normWorth(d) > 0 ? Math.round(+normWorth(d)) : '', limit, left: leftAfter(old, limit), status, base: old ? old.base : blankStats() };
  if (status === 'review') Object.assign(next, { submittedAt: Date.now(), reason: '' });
  if (old) S.deals[S.deals.indexOf(old)] = next; else S.deals.push(next);
  M.dirty = false; save();
  return next;
}

/* =========================================================
   掃碼核銷（R01 掃描 → R02 確認 → R03 完成）
   ========================================================= */
function rdReset() { M.rd = { code: '', step: 'scan', claimId: null, checks: [], error: null, doneId: null }; }
function lookup(code) {
  if (!/^\d{4}$/.test(code)) return { error: ['請輸入 4 位數號碼', '號碼在客人手機的條碼下方'] };
  const c = S.claims.find((x) => x.code === code);
  if (!c) return { error: [`查不到號碼 ${code}`, '請客人再確認一次畫面上的號碼'] };
  const d = dealOf(c.dealId);
  if (d.store !== MY) return { error: [`這是「${storeOf(d.store).name}」的優惠`, '不能在本店使用，請客人到該店出示'] };
  if (c.usedAt) return { error: ['這個號碼已經核銷過了', `核銷時間：${mdhm(c.usedAt)}`] };
  if (statusOf(d) !== 'live') return { error: ['這個優惠已經結束', `活動期間到 ${ymd(d.to)}`] };
  if (isUpcoming(d)) return { error: [`這個優惠 ${md(d.from)} 才開始`, '請客人活動期間再來出示'] };
  return { claim: c };
}
function doLookup(code) {
  const r = lookup(code);
  M.rd.code = code;
  if (r.error) { M.rd.error = r.error; renderM(); document.getElementById('rd-code')?.focus(); return; }
  M.rd = { ...M.rd, step: 'confirm', claimId: r.claim.id, checks: [], error: null };
  renderM(true);
}
const usedToday = () => S.claims.filter((c) => c.usedAt && sameDay(c.usedAt, Date.now()) && dealOf(c.dealId).store === MY).sort((a, b) => b.usedAt - a.usedAt);
const todayList = () => {
  const l = usedToday();
  return `<section class="stack"><b>今天已核銷 ${l.length} 次</b>${l.length ? `<div class="list">${l.map((c) => `<div><span>${hm(c.usedAt)}・${esc(dealOf(c.dealId).title)}</span><span class="cap">#${c.code}</span></div>`).join('')}</div>` : '<span class="cap">還沒有</span>'}</section>`;
};

function mRedeem() {
  const r = M.rd;
  if (r.step === 'confirm') {
    const c = claimOf(r.claimId); const d = dealOf(c.dealId);
    const ok = d.conds.every((_, i) => r.checks.includes(i));
    return `<div class="page">
      ${topnav('<button type="button" class="link" data-act="rdCancel">‹ 重新掃描</button>', '確認優惠')}
      <div class="card"><div class="card-title"><span class="h2">${typeIcon(d.type)} ${esc(d.title)}</span><span class="chip live">● 可使用</span></div>
        <div class="gift">🎁 ${esc(giftText(d))}</div><span class="cap">號碼 ${c.code}・${mdhm(c.at)} 領取</span></div>
      ${d.conds.length ? `<section class="stack"><b>請確認客人符合條件</b>
        ${d.conds.map((x, i) => `<label class="check"><input type="checkbox" data-act="rdCheck" data-id="${i}" ${r.checks.includes(i) ? 'checked' : ''}>${esc(x)}</label>`).join('')}
        ${ok ? '' : '<span class="help">全部勾選後才能核銷</span>'}</section>` : ''}
      ${d.note ? `<div class="tip">備註：${esc(d.note)}</div>` : ''}
      <button type="button" class="btn" data-act="rdConfirm" ${ok ? '' : 'disabled'}>確認核銷</button>
      <button type="button" class="btn secondary" data-act="rdCancel">取消</button>
    </div>`;
  }
  if (r.step === 'done') {
    const c = claimOf(r.doneId); const d = dealOf(c.dealId);
    return `<div class="page center">
      <div class="success-ico" aria-hidden="true">✓</div>
      <div role="status"><h1 class="h1">核銷完成</h1><p class="sub">請提供：${esc(giftText(d))}</p><span class="cap">號碼 ${c.code}・${hm(c.usedAt)}</span></div>
      <button type="button" class="btn" style="width:100%" data-act="rdNext">核銷下一位</button>
      <button type="button" class="btn secondary" style="width:100%" data-act="rdUndo">復原這筆（核銷錯了）</button>
      <div style="width:100%;text-align:left">${todayList()}</div>
    </div>`;
  }
  const mine = S.claims.filter((c) => dealOf(c.dealId).store === MY && !c.usedAt && statusOf(dealOf(c.dealId)) === 'live');
  const demoCodes = [...mine.map((c) => [c.code, dealOf(c.dealId).title + (isUpcoming(dealOf(c.dealId)) ? '（還沒開始）' : '')]), ['6621', '別家店的優惠'], ['5209', '已結束'], ['4402', '已核銷過'], ['0000', '不存在']];
  return `<div class="page">
    <div><h1 class="h1">掃碼核銷</h1><p class="sub">掃客人手機上的條碼，或輸入 4 位數號碼</p></div>
    <div class="camera"><div class="frame wide" aria-hidden="true"><i></i><i></i><i></i><i></i><span class="ghost">${barcode('0000')}</span><span class="scanline"></span></div>
      <p class="cam-hint">把客人手機上的條碼對準框內</p>
      <button type="button" class="demo-scan" data-act="rdScan">模擬掃描（示範）</button></div>
    <div class="or">或輸入號碼</div>
    <div class="field"><label for="rd-code" class="sr-only">4 位數號碼</label>
      <div class="row"><input id="rd-code" class="input code-input grow" inputmode="numeric" maxlength="4" autocomplete="off" data-mbind="rd:code" value="${esc(r.code)}" placeholder="····" ${r.error ? 'aria-invalid="true" aria-describedby="rd-err"' : ''}><button type="button" class="btn" style="width:auto;padding:0 20px" data-act="rdLookup">查詢</button></div>
      ${r.error ? `<div class="errbox" id="rd-err" role="alert"><div class="t">✕ ${esc(r.error[0])}</div>${esc(r.error[1])}</div>` : ''}</div>
    <div class="demo"><span class="cap">示範號碼（點一下帶入）</span><div class="pills demo-grid">${demoCodes.map(([code, t]) => `<button type="button" class="pill" data-act="rdDemo" data-id="${code}">${code}・${esc(t)}</button>`).join('')}</div></div>
    ${todayList()}
  </div>`;
}

/* =========================================================
   我的：查看、編輯店家資料
   ========================================================= */
function hoursHtml(hours) {
  const closed = closedDays(hours);
  return hours.map((g) => `<span class="nw">${daysText(g.days)}</span><br>${timesHtml(g.times)}`).join('<br>') + (closed.length ? `<br>${closed.map((x) => '週' + WEEK[x]).join('、')}　公休` : '');
}
function mMe() {
  const s = myStore();
  const row = (k, v) => `<div style="align-items:flex-start"><span class="cap" style="flex-shrink:0;width:64px">${k}</span><span style="flex:1;text-align:right">${v}</span></div>`;
  return `<div>${cover(s)}</div><div class="page">
    <div class="row between"><h1 class="h1">我的店家</h1><button type="button" class="btn small secondary" data-act="editStore">✎ 編輯</button></div>
    <div class="list">
      ${row('店名', esc(s.name))}${row('類別', esc(s.cat))}${row('地址', esc(s.address))}${row('電話', esc(s.phone))}
      ${row('營業時間', hoursHtml(s.hours))}${row('招牌菜', esc((s.signature || []).join('、')) || '—')}${row('介紹', esc(s.intro) || '—')}
    </div>
    <section class="stack">
      <button type="button" class="btn secondary" data-act="switchRole">切換身份</button>
      <button type="button" class="btn secondary" data-act="logout">登出</button>
    </section>

  </div>`;
}

function startStoreForm(mode) {
  M.sfMode = mode; M.errors = {}; M.sigInput = ''; M.terms = false;
  M.sfOrig = mode === 'edit' ? JSON.stringify(myStore()) : null;
  M.sf = mode === 'edit' ? clone(myStore())
    : { name: '', cat: '', address: '', phone: '', photo: null, intro: '', signature: [], hours: [{ days: [1, 2, 3, 4, 5], times: [['11:00', '21:00']] }] };
  mGo(mode === 'edit' ? 'storeEdit' : 'reg1');
}
function validateStore(step) {
  const s = M.sf; const e = {};
  if (step !== 2) {
    if (!s.name.trim()) e.name = '請填店名';
    if (!s.cat) e.cat = '請選類別';
    if (!s.address.trim()) e.address = '請填地址，客人才找得到';
    if (!/^0\d{1,3}-?\d{3,4}-?\d{3,4}$/.test(s.phone.trim())) e.phone = '電話格式像 03-572-1234 或 0912-345-678';
    if (!s.hours.length) e.hours = '請至少新增一組營業時間';
  }
  if (step !== 1 && M.sfMode !== 'edit' && !M.terms) e.terms = '請先同意合作條款';
  M.errors = e;
  return !Object.keys(e).length;
}

function sfBasics() {
  const s = M.sf;
  return `<div class="field"><label for="s-name">店名</label><input id="s-name" class="input" data-mbind="sf:name" value="${esc(s.name)}" maxlength="20" placeholder="例如：和牛涮" ${inv('name')}>${ferr('name')}</div>
    <div class="field"><label for="s-cat">類別</label><select id="s-cat" class="select" data-mbind="sf:cat" ${inv('cat')}><option value="">請選擇</option>${CATS.map((c) => `<option ${s.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>${ferr('cat')}</div>
    <div class="field"><label for="s-address">地址</label><input id="s-address" class="input" data-mbind="sf:address" value="${esc(s.address)}" placeholder="新竹市東區光復路二段 101 號" ${inv('address')}>${ferr('address')}</div>
    <div class="field"><label for="s-phone">電話</label><input id="s-phone" class="input" type="tel" inputmode="tel" data-mbind="sf:phone" value="${esc(s.phone)}" placeholder="03-572-1234" ${inv('phone')}>${ferr('phone')}</div>
    <div class="field"><span class="label">營業時間（可以設定不同天、多個時段）</span>
      <div class="hours-list" style="border:1px solid var(--border)">${s.hours.map((g, i) => `<button type="button" data-act="hEdit" data-id="${i}"><span class="grow"><b>${daysText(g.days)}</b><br><span class="cap">${timesHtml(g.times)}</span></span><span class="cap">編輯 ›</span></button>`).join('')}</div>
      <button type="button" class="btn secondary small" data-act="hNew">＋ 新增一組營業時間</button>
      <span class="help">公休日：${closedDays(s.hours).map((x) => '週' + WEEK[x]).join('、') || '無'}（沒選到的日子自動算公休）</span>${ferr('hours')}</div>`;
}
function sfExtras() {
  const s = M.sf;
  return `<div class="field"><span class="label">店家照片</span>
      <label class="photo-up">${s.photo ? `<span class="c-thumb" style="background-image:url('${esc(s.photo)}')" aria-hidden="true"></span><span>更換照片</span>` : '<span aria-hidden="true" style="font-size:23px">📷</span><span>上傳一張店內或招牌菜照片</span>'}
        <input type="file" accept="image/*" data-mfile="photo" class="sr-only"></label></div>
    <div class="field"><span class="label">招牌菜（最多 3 個）</span>
      ${s.signature.length ? `<div class="pills">${s.signature.map((x, i) => `<button type="button" class="pill" aria-pressed="true" data-act="sigDel" data-id="${i}" aria-label="移除 ${esc(x)}">${esc(x)} ✕</button>`).join('')}</div>` : ''}
      ${s.signature.length < 3 ? `<div class="row"><input class="input grow" data-mbind="sig:" value="${esc(M.sigInput)}" maxlength="12" placeholder="例如：和牛拼盤" aria-label="招牌菜"><button type="button" class="btn small secondary" data-act="sigAdd">加入</button></div>` : ''}</div>
    <div class="field"><label for="s-intro">店家介紹（選填）</label><textarea id="s-intro" class="textarea" data-mbind="sf:intro" maxlength="80" placeholder="例如：包廂可坐 10 人，適合慶生聚餐。">${esc(s.intro)}</textarea></div>`;
}

function mStoreForm(mode) {
  if (mode === 'edit') {
    return `<div class="page">${topnav('<button type="button" class="link" data-act="sfCancel">✕ 取消</button>', '編輯店家資料', '<button type="button" class="link" data-act="sfSave">儲存</button>')}
      <p class="help">改完按「儲存」才會生效；按「取消」會放棄這次的修改。</p>
      ${sfBasics()}${sfExtras()}
      <button type="button" class="btn" data-act="sfSave">儲存</button>
      <button type="button" class="btn secondary" data-act="sfCancel">取消，不儲存</button></div>`;
  }
  return `<div class="page">${topnav(backBtn(), '新增店家')}
    <div class="steps"><span class="cap">步驟 1 / 2・基本資料</span><div class="sbars"><i class="on"></i><i></i></div></div>
    ${sfBasics()}
    <button type="button" class="btn" data-act="regNext">下一步</button></div>`;
}
function mReg2() {
  return `<div class="page">${topnav(backBtn(), '新增店家')}
    <div class="steps"><span class="cap">步驟 2 / 2・照片與介紹</span><div class="sbars"><i class="on"></i><i class="on"></i></div></div>
    ${sfExtras()}
    <div class="field"><label class="check"><input type="checkbox" data-act="terms" ${M.terms ? 'checked' : ''} ${inv('terms')}>我已閱讀並同意<a class="link" href="#" data-act="noop">合作條款</a></label>${ferr('terms')}</div>
    <button type="button" class="btn" data-act="regSubmit">送出申請</button></div>`;
}
function mRegDone() {
  return `<div class="page center">
    <div class="success-ico" aria-hidden="true">✓</div>
    <div><h1 class="h1">已送出申請</h1><p class="sub">「${esc(M.sf.name)}」的資料已送出，通常 1–2 個工作天內開通，會用電話通知你。</p></div>
    <div class="card" style="width:100%;text-align:left"><b>開通後可以</b><ul class="ul"><li>上架節日優惠</li><li>看瀏覽、領取、核銷數據</li><li>用手機掃碼核銷</li></ul></div>
    <button type="button" class="btn" style="width:100%" data-act="${M.authed ? 'tab' : 'toLanding'}" data-id="me">${M.authed ? '回到我的' : '回到商家首頁'}</button>
    <p class="cap">示範：這裡不會真的新增店家，可按「登入」用和牛涮繼續看後台。</p>
  </div>`;
}

/* =========================================================
   彈出面板
   ========================================================= */
function sheetRender() {
  const sh = M.sheet; if (!sh) return '';
  if (sh.k === 'dealFilter') {
    const opts = [['all', '全部優惠', ''], ...myDeals().filter((d) => ['live', 'ended'].includes(statusOf(d))).map((d) => [d.id, d.title, statusOf(d) === 'ended' ? '已結束' : '上架中'])];
    return sheetHtml('要看哪個優惠的數據？', opts.map(([id, t, s]) => `<button type="button" class="opt" data-act="pickDeal" data-id="${id}" aria-pressed="${M.statDeal === id}"><b class="grow">${esc(t)}</b><span class="cap">${s}</span></button>`).join(''));
  }
  if (sh.k === 'short') {
    const d = M.draft;
    return sheetHtml('修改照片上的大字', `<div class="field"><label for="f-short">大字（最多 4 字）</label><input id="f-short" class="input" data-mbind="d:short" value="${esc(d.short || '')}" maxlength="4" placeholder="${esc(autoShort(d))}"></div>
      <div class="actions two-btn"><button type="button" class="btn secondary" data-act="shortAuto">改回自動</button><button type="button" class="btn" data-act="closeSheet">完成</button></div>`,
    `沒填會自動顯示「${esc(autoShort(d))}」。`);
  }
  if (sh.k === 'end') {
    const d = dealOf(sh.id);
    return sheetHtml(`結束「${d.title}」？`, `<div class="actions"><button type="button" class="btn danger" data-act="endDeal" data-id="${d.id}">結束活動</button><button type="button" class="btn secondary" data-act="closeSheet">先不要</button></div>`,
      '結束後客人不能再領取，已領取但還沒用的號碼也不能使用。之後可以從「已結束」複製成新優惠。');
  }
  if (sh.k === 'exit') {
    return sheetHtml('還沒儲存，要離開嗎？', `<div class="stack"><button type="button" class="btn" data-act="saveDraft">儲存草稿再離開</button><button type="button" class="btn secondary danger" data-act="discard">不儲存，直接離開</button><button type="button" class="btn secondary" data-act="closeSheet">繼續編輯</button></div>`);
  }
  if (sh.k === 'sfExit') {
    return sheetHtml('放棄這次的修改？', `<div class="stack"><button type="button" class="btn" data-act="sfSave">儲存修改</button><button type="button" class="btn secondary danger" data-act="sfDiscard">放棄修改</button><button type="button" class="btn secondary" data-act="closeSheet">繼續編輯</button></div>`, '店家資料有改過，還沒儲存。');
  }
  if (sh.k === 'hours') {
    const g = M.sf.hours[sh.i];
    const taken = M.sf.hours.flatMap((x, i) => (i === sh.i ? [] : x.days));
    const bad = g.times.some(([a, b]) => !a || !b || a >= b);
    return sheetHtml('營業時間', `
      <div class="field"><span class="label">哪幾天（已在其他組的日子不能選）</span>
        <div class="days" role="group" aria-label="營業日">${ORDER.map((d) => `<button type="button" data-act="hDay" data-id="${d}" aria-pressed="${g.days.includes(d)}" ${taken.includes(d) ? 'disabled' : ''}>${WEEK[d]}</button>`).join('')}</div></div>
      <div class="field"><span class="label">營業時段（中午休息可以分兩段）</span>
        ${g.times.map(([a, b], j) => `<div class="time-row"><input type="time" class="input" aria-label="第 ${j + 1} 段開始" data-mbind="ht:${j}:0" value="${a}"><span>–</span><input type="time" class="input" aria-label="第 ${j + 1} 段結束" data-mbind="ht:${j}:1" value="${b}"><button type="button" class="icon-btn" data-act="hRm" data-id="${j}" aria-label="刪除第 ${j + 1} 段" ${g.times.length < 2 ? 'disabled' : ''}>✕</button></div>`).join('')}
        ${g.times.length < 3 ? '<button type="button" class="link" data-act="hAdd" style="align-self:flex-start">＋ 新增時段</button>' : ''}
        <span class="ferr" id="h-err" ${bad ? '' : 'hidden'}>⚠ 結束時間要晚於開始時間</span>
        ${!g.days.length ? '<span class="help">請至少選一天</span>' : ''}</div>
      <div class="actions"><button type="button" class="btn" data-act="hDone" ${!g.days.length || bad ? 'disabled' : ''}>完成</button>${M.sf.hours.length > 1 ? '<button type="button" class="btn secondary danger" data-act="hDel">刪除這組</button>' : ''}</div>`,
      '例如：週一至週五 09:00–13:00、17:00–20:00');
  }
  return '';
}

/* =========================================================
   動作
   ========================================================= */
const M_ACT = {
  tab: (id) => mTab(id),
  back: mBack,
  noop: () => {},
  closeSheet: () => {
    if (M.sheet?.k === 'hours') { const g = M.sf.hours[M.sheet.i]; if (!g.days.length) M.sf.hours.splice(M.sheet.i, 1); }
    M.sheet = null; renderM();
  },
  sheet: (id) => { M.sheet = { k: id }; renderM(); },
  login: () => { M.authed = true; mTab('stats'); toast(`已登入：${myStore().name}`); },
  switchRole: () => setMode('landing'),
  logout: () => { M.authed = false; M.stack = [{ p: 'landing' }]; renderM(true); },
  toLanding: () => { if (M.authed) mGo('landing'); else { M.stack = [{ p: 'landing' }]; renderM(true); } },
  regStart: () => startStoreForm('reg'),

  // 數據
  period: (id) => { M.period = id; renderM(); },
  metric: (id) => { M.metric = id; M.detailPeriod = 'day'; mGo('detail'); },
  dMetric: (id) => { M.metric = id; renderM(); },
  dPeriod: (id) => { M.detailPeriod = id; renderM(); },
  pickDeal: (id) => { M.statDeal = id; M.sheet = null; renderM(); },
  dealStats: (id) => { M.statDeal = id; M.stack = [{ p: 'stats' }]; renderM(true); toast(`顯示「${dealOf(id).title}」的數據`); },

  // 活動列表
  listTab: (id) => { M.listTab = id; renderM(); },
  newDeal: () => openForm(null),
  editDeal: (id) => openForm(id),
  copyDeal: (id) => openForm(id, true),
  askEnd: (id) => { M.sheet = { k: 'end', id }; renderM(); },
  endDeal: (id) => {
    const d = dealOf(id); const prev = d.status; d.status = 'ended'; save(); M.sheet = null; renderAll();
    toast(`已結束「${d.title}」`, () => { d.status = prev; save(); renderAll(); });
  },
  delDraft: (id) => {
    const i = S.deals.findIndex((d) => d.id === id); const [d] = S.deals.splice(i, 1); save(); renderM();
    toast('已刪除草稿', () => { S.deals.splice(i, 0, d); save(); renderM(); });
  },
  withdraw: (id) => { dealOf(id).status = 'draft'; save(); openForm(id); toast('已撤回，可以修改後再發布'); },
  approve: (id) => { const d = dealOf(id); d.status = 'live'; save(); M.listTab = 'live'; renderAll(); toast('審核通過！消費者端已經看得到'); },
  reject: (id) => {
    const d = dealOf(id); d.status = 'rejected';
    d.reason = '優惠內容不夠具體，請寫清楚品項和份量，例如「手工甜點一份（約 80g）」。';
    save(); renderAll(); toast('審核未通過，請看原因');
  },
  goReview: () => { M.listTab = 'review'; mTab('deals'); },
  goLive: () => { M.listTab = 'live'; mTab('deals'); },

  // 表單
  dType: (id) => { M.draft.type = id; M.dirty = true; delete M.errors.type; if (M.autoTitle || !M.draft.title.trim()) { M.draft.title = autoTitleOf(id); M.autoTitle = true; delete M.errors.title; } renderM(); },
  shortAuto: () => { M.draft.short = ''; M.dirty = true; M.sheet = null; renderM(); },
  useAutoTitle: () => { M.draft.title = autoTitleOf(M.draft.type); M.autoTitle = true; M.dirty = true; delete M.errors.title; renderM(); },
  dTarget: (id) => { M.draft.target = id; M.dirty = true; renderM(); },
  dMode: (id) => { M.draft.mode = id; M.dirty = true; renderM(); },
  dCond: (id) => { const c = M.draft.conds; M.draft.conds = c.includes(id) ? c.filter((x) => x !== id) : [...c, id]; M.dirty = true; renderM(); },
  addCond: () => {
    const v = M.customCond.trim(); if (!v) { mEl().querySelector('[data-mbind="d:custom"]').focus(); return; }
    if (!M.draft.conds.includes(v)) M.draft.conds.push(v); M.customCond = ''; M.dirty = true; renderM();
  },
  condChk: (k) => {
    const d = M.draft;
    if (condIsOn(k)) { // 取消勾選：清掉設定並收起
      M.condOn[k] = false; M.condOpen[k] = false;
      if (k === 'min') d.minSpend = ''; else if (k === 'limit') d.limit = null; else d.conds = d.conds.filter((x) => !GROUP_RE.test(x));
      delete M.errors[k === 'min' ? 'minSpend' : k];
    } else { M.condOn[k] = true; M.condOpen[k] = true; if (k === 'group') d.conds = [`${GROUP_MIN} 人同行`, ...d.conds]; }
    M.dirty = true; renderM();
    const f = M.condOpen[k] ? mEl().querySelector(k === 'min' ? '#f-min' : k === 'limit' ? '#f-limit' : '[data-act="dGroupN"][data-id="1"]') : mEl().querySelector(`[data-act="condChk"][data-id="${k}"]`);
    f && f.focus();
  },
  condOpen: (k) => { M.condOpen[k] = !M.condOpen[k]; renderM(); const f = mEl().querySelector(`[data-act="condOpen"][data-id="${k}"]`); f && f.focus(); },
  dGroupN: (id) => { const n = groupOf(M.draft) + +id; setGroup(n < GROUP_MIN ? (+id > 0 ? GROUP_MIN : 0) : Math.min(GROUP_MAX, n)); mEl().querySelector(`[data-act="dGroupN"][data-id="${id}"]`)?.focus(); },
  focusField: (id) => { const el = mEl().querySelector('#' + (id === 'f-date' ? (M.dateBad === 'to' ? 'f-to' : 'f-from') : id)); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } },
  formExit: () => { if (M.dirty) { M.sheet = { k: 'exit' }; renderM(); } else mBack(); },
  discard: () => { M.dirty = false; M.sheet = null; mBack(); },
  saveDraft: () => {
    commitDraft('draft'); M.listTab = 'draft'; M.stack = [{ p: 'deals' }]; M.sheet = null; renderAll(true); toast('已儲存草稿');
  },
  toStep: (id) => {
    if (!validateDraft(+id - 1)) { renderM(true); mEl().querySelector('.errbox')?.focus?.(); return; }
    M.errors = {}; mGo(STEP_PAGES[+id - 1]);
  },
  stepTo: (id) => {
    const target = STEP_PAGES[+id - 1];
    while (M.stack.length > 1 && mTop().p !== target) M.stack.pop();
    M.errors = {}; renderM(true);
  },
  dNotify: () => { M.draft.notify = M.draft.notify === false; M.dirty = true; renderM(); },
  submitDeal: () => {
    if (!validateDraft()) { M_ACT.stepTo(M.errors.type || M.errors.title ? 1 : 2); return; }
    const edit = isLiveEdit(); const d = commitDraft('live'); d.submittedAt = Date.now(); d.reason = ''; save();
    M.stack = [{ p: 'deals' }, { p: 'submitted', id: d.id, edit, notified: d.notify !== false }]; renderAll(true);
  },

  // 核銷
  rdScan: () => {
    const c = S.claims.filter((x) => !x.usedAt && dealOf(x.dealId).store === MY && !lookup(x.code).error).sort((a, b) => b.at - a.at)[0];
    if (!c) { toast('沒有可核銷的號碼，請先在消費者端領取優惠'); return; }
    doLookup(c.code);
  },
  rdLookup: () => doLookup(M.rd.code),
  rdDemo: (code) => doLookup(code),
  rdCheck: (id) => { const i = +id; const ch = M.rd.checks; M.rd.checks = ch.includes(i) ? ch.filter((x) => x !== i) : [...ch, i]; renderM(); },
  rdCancel: () => { rdReset(); renderM(true); },
  rdConfirm: () => {
    const c = claimOf(M.rd.claimId); c.usedAt = Date.now(); save();
    M.rd = { ...M.rd, step: 'done', doneId: c.id }; renderAll();
  },
  rdNext: () => { rdReset(); renderM(true); },
  rdUndo: () => {
    const c = claimOf(M.rd.doneId); c.usedAt = null; save();
    M.rd = { code: '', step: 'confirm', claimId: c.id, checks: [], error: null, doneId: null }; renderAll(); toast('已復原，這個號碼可以再使用');
  },

  // 店家資料
  editStore: () => startStoreForm('edit'),
  sfCancel: () => {
    if (M.sfOrig && JSON.stringify(M.sf) !== M.sfOrig) { M.sheet = { k: 'sfExit' }; renderM(); return; }
    M.sheet = null; M.errors = {}; mBack();
  },
  sfDiscard: () => { M.sheet = null; M.errors = {}; mBack(); toast('已放棄修改'); },
  hEdit: (id) => { M.sheet = { k: 'hours', i: +id }; renderM(); },
  hNew: () => { M.sf.hours.push({ days: [], times: [['11:00', '14:00']] }); M.sheet = { k: 'hours', i: M.sf.hours.length - 1 }; delete M.errors.hours; renderM(); },
  hDay: (id) => { const g = M.sf.hours[M.sheet.i]; const d = +id; g.days = g.days.includes(d) ? g.days.filter((x) => x !== d) : [...g.days, d]; renderM(); },
  hAdd: () => { const g = M.sf.hours[M.sheet.i]; const last = g.times[g.times.length - 1][1]; g.times.push([last > '17:00' ? last : '17:00', '21:00']); renderM(); },
  hRm: (id) => { M.sf.hours[M.sheet.i].times.splice(+id, 1); renderM(); },
  hDone: () => { M.sf.hours[M.sheet.i].times.sort((a, b) => (a[0] < b[0] ? -1 : 1)); M.sheet = null; renderM(); },
  hDel: () => { M.sf.hours.splice(M.sheet.i, 1); M.sheet = null; renderM(); },
  sigAdd: () => { const v = M.sigInput.trim(); if (v && !M.sf.signature.includes(v) && M.sf.signature.length < 3) M.sf.signature.push(v); M.sigInput = ''; renderM(); },
  sigDel: (id) => { M.sf.signature.splice(+id, 1); renderM(); },
  terms: () => { M.terms = !M.terms; delete M.errors.terms; renderM(); },
  sfSave: () => {
    M.sheet = null;
    if (!validateStore()) { renderM(true); return; }
    const before = JSON.parse(M.sfOrig);
    Object.assign(S.stores[MY], clone(M.sf), { name: M.sf.name.trim() }); save();
    M.stack = [{ p: 'me' }]; renderAll(true);
    toast('已儲存，消費者端同步更新', () => { S.stores[MY] = before; save(); renderAll(); toast('已復原成修改前的資料'); });
  },
  regNext: () => { if (!validateStore(1)) { renderM(true); return; } mGo('reg2'); },
  regSubmit: () => { if (!validateStore(2)) { renderM(); return; } mGo('regDone'); },
};

/* 輸入框：只更新資料，不重畫（避免打字時失去焦點） */
function onMInput(e) {
  const t = e.target; const b = t.dataset.mbind; if (!b) return;
  const [ns, k, a, c] = b.split(':');
  // 使用者改了欄位，就把那一欄的錯誤訊息拿掉
  const ek = k === 'from' || k === 'to' ? 'date' : k;
  if (M.errors[ek]) {
    delete M.errors[ek];
    mEl().querySelectorAll(`[aria-describedby="e-${ek}"]`).forEach((x) => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
    mEl().querySelector(`#e-${ek}`)?.remove();
  }
  if (ns === 'd') {
    if (k === 'custom') { M.customCond = t.value; return; }
    M.draft[k] = t.value; M.dirty = true;
    if (k === 'from' || k === 'to') { const dt = mEl().querySelector('#dt-' + k); if (dt) dt.innerHTML = dateTxt(t.value); }
    if (k === 'title') { M.autoTitle = isAutoTitle(t.value) && t.value.trim() === autoTitleOf(M.draft.type || ''); const h = mEl().querySelector('#title-hint'); if (h) h.innerHTML = titleHint(M.draft); }
    if (k === 'gift') { // 減免內容寫了「折 N 元」就隱藏可省金額欄位
      const auto = !!giftSaving(M.draft);
      const wf = mEl().querySelector('#worth-field'); if (wf) wf.hidden = auto;
      const wa = mEl().querySelector('#worth-auto'); if (wa) { wa.hidden = !auto; wa.textContent = worthHint(M.draft); }
    }
    if (k === 'limit' && t.value === '') M.draft.limit = null;
    if (k === 'minSpend' || k === 'minPer' || k === 'limit') { // 即時更新標題列摘要與黃框
      const ck = k === 'limit' ? 'limit' : 'min'; const sum = ck === 'limit' ? limitSum(M.draft) : minSum(M.draft);
      if (sum !== '不限') M.condOn[ck] = true; // 直接填了值就視為已勾選
      const on = condIsOn(ck); const el = mEl().querySelector(`#sum-${ck}`);
      if (el) {
        el.textContent = on && sum === '不限' ? '未填' : sum;
        const item = el.closest('.cond-item'); item.classList.toggle('on', on);
        const chk = item.querySelector('.cond-chk'); chk.setAttribute('aria-checked', on); chk.querySelector('.cond-box').textContent = on ? '✓' : '';
      }
    }
    if (k === 'note') mEl().querySelector('#note-count').textContent = `${t.value.length} / 100`;
    if (k === 'from') { const to = mEl().querySelector('[data-mbind="d:to"]'); if (to) to.min = t.value; }
  } else if (ns === 'sf') M.sf[k] = t.value;
  else if (ns === 'sig') M.sigInput = t.value;
  else if (ns === 'rd') { t.value = t.value.replace(/\D/g, '').slice(0, 4); M.rd.code = t.value; }
  else if (ns === 'ht') {
    M.sf.hours[M.sheet.i].times[+k][+a] = t.value;
    const bad = M.sf.hours[M.sheet.i].times.some(([x, y]) => !x || !y || x >= y);
    mEl().querySelector('#h-err').hidden = !bad;
    mEl().querySelector('[data-act="hDone"]').disabled = bad || !M.sf.hours[M.sheet.i].days.length;
  }
  void c;
}

function onMFile(e) {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const img = new Image(); const url = URL.createObjectURL(f);
  img.onload = () => { // 縮小到 800px 再存，避免塞爆 localStorage
    const k = Math.min(1, 800 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = img.width * k; cv.height = img.height * k;
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    M.sf.photo = cv.toDataURL('image/jpeg', 0.8); URL.revokeObjectURL(url); renderM();
  };
  img.src = url;
}

function bindMerchant() {
  const el = mEl();
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a || a.disabled) return;
    if (a.dataset.act === 'closeSheet' && a.classList.contains('overlay') && e.target.closest('[data-stop]')) return;
    if (a.tagName === 'A') e.preventDefault();
    const fn = M_ACT[a.dataset.act];
    if (fn) fn(a.dataset.id);
  });
  el.addEventListener('input', onMInput);
  el.addEventListener('change', (e) => { if (e.target.dataset.mfile) onMFile(e); else if (e.target.tagName === 'SELECT') onMInput(e); });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const b = e.target.dataset.mbind;
    if (b === 'rd:code') M_ACT.rdLookup();
    else if (b === 'd:custom') { e.preventDefault(); M_ACT.addCond(); }
    else if (b === 'sig:') { e.preventDefault(); M_ACT.sigAdd(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && M.sheet) M_ACT.closeSheet(); });
}
