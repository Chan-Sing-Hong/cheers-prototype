'use strict';
/* ===== 共用資料（消費者端與商家端讀寫同一份，存在 localStorage） ===== */
const KEY = 'cheers.html.v2';
const HOUR = 36e5, DAY = 864e5;
const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoOf(new Date());
const md = (s) => (s ? `${+s.slice(5, 7)}/${+s.slice(8, 10)}` : '');
const ymd = (s) => (s ? s.replace(/-/g, '/') : '');
const hm = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const mdhm = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${hm(ts)}`; };
const fmt = (n) => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p) => p + Math.random().toString(36).slice(2, 8);
const sameDay = (a, b) => isoOf(new Date(a)) === isoOf(new Date(b));
const sameMonth = (a, b) => isoOf(new Date(a)).slice(0, 7) === isoOf(new Date(b)).slice(0, 7);

const MY = 'hiwa'; // 示範商家：和牛涮
const TYPES = [['生日', '🎂'], ['聖誕', '🎄'], ['跨年', '🎆'], ['紀念日', '💍'], ['家庭聚餐', '👨‍👩‍👧']];
const typeIcon = (t) => (TYPES.find((x) => x[0] === t) || ['', '🎉'])[1];
const TARGETS = ['壽星', '所有人', '情侶', '家庭'];
const COND_PRESETS = ['需身分驗證', '限內用', '需提前預約']; // 「多人同行」另外處理，可以調人數
const CATS = ['鍋物', '燒肉', '日式料理', '義式料理', '咖啡・甜點', '小吃', '其他'];
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const METRICS = [
  { k: 'view', label: '瀏覽', title: '瀏覽人數', desc: '看過優惠頁的人數（同一人一天只算一次）', unit: '人', f: 1 },
  { k: 'fav', label: '收藏', title: '收藏人數', desc: '把優惠加入收藏的人數', unit: '人', f: 0.18 },
  { k: 'claim', label: '領取優惠', title: '領取優惠人數', desc: '領取優惠號碼的人數', unit: '人', f: 0.09 },
  { k: 'redeem', label: '到店核銷', title: '到店核銷次數', desc: '店員核銷號碼的次數，代表真的來店的客人', unit: '次', f: 0.04 },
];

function blankStats(months = [0, 0, 0, 0, 0, 0]) {
  return { today: { view: 0, fav: 0, claim: 0 }, yday: { view: 0, fav: 0, claim: 0, redeem: 0 }, months };
}
function D(o) {
  return Object.assign({ conds: [], worth: '', minSpend: '', minPer: 'total', notify: true, limit: null, left: null, mode: '送', gift: '', note: '', reason: '', submittedAt: null, target: '所有人', base: blankStats() }, o);
}

function seed() {
  const now = Date.now();
  return {
    v: 3,
    stores: {
      hiwa: {
        id: 'hiwa', name: '和牛涮', cat: '鍋物', area: '新竹市東區', address: '新竹市東區光復路二段 101 號', phone: '03-572-1234',
        photo: 'assets/hotpot.png', emoji: '🍲', walk: 5, intro: '嚴選 A5 和牛，鴛鴦湯底現熬 8 小時。包廂可坐 10 人，適合慶生聚餐。',
        signature: ['和牛拼盤', '麻辣鴛鴦鍋'],
        hours: [{ days: [1, 2, 3, 4, 5], times: [['09:00', '13:00'], ['17:00', '20:00']] }, { days: [6, 0], times: [['09:00', '12:00']] }], pin: [232, 150, '火鍋'],
      },
      sunny: { id: 'sunny', name: '晴時咖啡', cat: '咖啡・甜點', area: '新竹市東區', address: '新竹市東區建中路 12 號', phone: '03-571-8888', emoji: '☕', walk: 3, pin: [268, 290, '咖啡'], intro: '手沖咖啡與每日手作蛋糕。', signature: ['草莓鮮奶油蛋糕'], hours: [{ days: [0, 1, 2, 3, 4, 5, 6], times: [['10:00', '19:00']] }] },
      hiyori: { id: 'hiyori', name: '日和餐桌', cat: '日式料理', area: '新竹市東區', address: '新竹市東區食品路 88 號', phone: '03-562-0303', emoji: '🍱', walk: 8, pin: [70, 100, '定食'], intro: '家常日式定食，雙人座位多。', signature: ['唐揚雞定食'], hours: [{ days: [2, 3, 4, 5, 6, 0], times: [['11:30', '14:00'], ['17:30', '21:00']] }] },
      vico: { id: 'vico', name: '小巷義麵', cat: '義式料理', area: '新竹市東區', address: '新竹市東區勝利路 5 號', phone: '03-523-4567', emoji: '🍝', walk: 6, pin: [160, 255, '義麵'], intro: '巷弄裡的手工義大利麵，最多可坐 12 人。', signature: ['松露野菇燉飯'], hours: [{ days: [1, 2, 3, 4, 5, 6, 0], times: [['11:00', '21:00']] }] },
    },
    deals: [
      D({ id: 'd-bday', store: 'hiwa', title: '生日優惠', type: '生日', target: '壽星', conds: ['壽星本人到場，生日當月', '出示身分證或健保卡', '限內用'], limit: 500, left: 312, mode: '送', gift: '手工甜點一份', short: '送甜點', worth: 150, price: 800, from: '2026-11-01', to: '2027-10-31', status: 'live',
        base: { today: { view: 76, fav: 15, claim: 8 }, yday: { view: 71, fav: 13, claim: 7, redeem: 2 }, months: [0, 0, 0, 0, 1552, 217] } }),
      D({ id: 'd-xmas', store: 'hiwa', title: '聖誕優惠', type: '聖誕', target: '情侶', conds: ['2 人同行', '需提前預約'], limit: 50, left: 18, mode: '減免', gift: '聖誕雙人套餐折 300 元', short: '折300', worth: 300, price: 1980, from: '2026-12-20', to: '2026-12-25', status: 'live',
        base: { today: { view: 52, fav: 8, claim: 4 }, yday: { view: 49, fav: 7, claim: 3, redeem: 0 }, months: [0, 0, 0, 0, 1078, 149] } }),
      D({ id: 'd-moon', store: 'hiwa', title: '中秋優惠', type: '家庭聚餐', target: '家庭', conds: ['4 人同行', '限內用'], mode: '減免', gift: '烤肉拼盤 9 折', from: '2026-09-20', to: '2026-10-06', status: 'ended',
        base: blankStats([0, 0, 1680, 1610, 0, 0]) }),
      D({ id: 'd-ny', store: 'hiwa', title: '跨年優惠', type: '跨年', target: '所有人', conds: ['需提前預約'], mode: '減免', gift: '', from: '2026-12-31', to: '2027-01-01', status: 'draft' }),
      D({ id: 'o-sunny-bday', store: 'sunny', title: '壽星免費招待指定甜點', type: '生日', target: '壽星', conds: ['生日當月出示身分證件', '內用消費滿 NT$250，限贈一次', '限指定甜點，贈完為止'], mode: '送', gift: '指定甜點一份', short: '送甜點', worth: 120, price: 300, minSpend: 250, en: 'Birthday treat', from: '2026-01-01', to: '2026-12-31', status: 'live' }),
      D({ id: 'o-hiyori-xmas', store: 'hiyori', title: '聖誕雙人套餐', type: '聖誕', target: '情侶', conds: ['2 人同行', '需提前預約'], limit: 30, left: 9, mode: '減免', gift: '雙人套餐 85 折', short: '85折', worth: 180, price: 1200, en: 'Christmas for two', from: '2026-12-02', to: '2026-12-25', status: 'live' }),
      D({ id: 'o-vico-ny', store: 'vico', title: '跨年聚餐', type: '跨年', target: '所有人', conds: ['4 人同行', '限內用'], limit: 40, left: 22, mode: '送', gift: '提拉米蘇一份', short: '送甜點', worth: 160, price: 1600, from: '2026-12-28', to: '2027-01-01', status: 'live' }),
      D({ id: 'o-sunny-anniv', store: 'sunny', title: '紀念日拉花', type: '紀念日', target: '情侶', conds: ['2 人同行'], mode: '送', gift: '客製拉花與小蠟燭', short: '送拉花', worth: 80, price: 500, from: '2026-11-01', to: '2027-02-28', status: 'live' }),
    ],
    // who: 'me' = 示範的消費者本人；'guest' = 其他客人
    claims: [
      { id: 'c1', dealId: 'd-bday', code: '3816', who: 'me', at: now - 2 * DAY, usedAt: null },
      { id: 'c2', dealId: 'd-moon', code: '5209', who: 'me', at: now - 70 * DAY, usedAt: null },
      { id: 'c3', dealId: 'd-xmas', code: '7342', who: 'guest', at: now - DAY, usedAt: null },
      { id: 'c4', dealId: 'o-hiyori-xmas', code: '6621', who: 'guest', at: now - DAY, usedAt: null },
      { id: 'g1', dealId: 'd-bday', code: '1180', who: 'guest', at: now - 3 * DAY, usedAt: now - 5.2 * HOUR },
      { id: 'g2', dealId: 'd-bday', code: '2291', who: 'guest', at: now - 4 * DAY, usedAt: now - 4.1 * HOUR },
      { id: 'g3', dealId: 'd-bday', code: '4402', who: 'guest', at: now - 5 * DAY, usedAt: now - 1.3 * HOUR },
    ],
    events: [], // 即時事件：{ type: view|fav|claim|redeem, dealId, at }
    favs: ['o-hiyori-xmas'],
    // ===== 消費者端（C 系列）=====
    follows: ['sunny', 'hiyori'],          // 關注的店家
    notifyOn: true,                         // 新上架優惠通知
    seenDeals: ['o-hiyori-xmas', 'o-sunny-anniv', 'o-vico-ny', 'd-bday', 'd-xmas', 'd-moon'], // 看過的優惠（沒看過的顯示「新!」）
    budget: 1800,
    plans: [ // 行程：同一天可以排多個優惠
      { id: 'p1', date: '2026-12-24', time: '18:00', dealId: 'o-hiyori-xmas', people: 2 },
      { id: 'p2', date: '2026-12-24', time: '20:00', dealId: 'o-sunny-bday', people: 2 },
      { id: 'p3', date: '2026-12-20', time: '18:30', dealId: 'd-xmas', people: 2 },
      { id: 'p4', date: '2026-12-25', time: '15:00', dealId: 'o-sunny-anniv', people: 2 },
    ],
    points: 120,
    pointLog: [{ t: '有效健檢回報', p: 20, at: now - 6 * DAY }],
    reports: [],
    templates: [
      { id: 't1', tag: '小資慶生', title: '3 家店完成生日半日遊', by: '小羽', people: 2, hours: 6, steps: [['14:00', '蛋糕', 'o-sunny-bday'], ['17:00', '晚餐', 'd-bday'], ['20:00', '咖啡', 'o-sunny-anniv']], save: 220, note: '' },
      { id: 't2', tag: '雙人約會', title: '聖誕雙人約會企劃', by: '阿哲', people: 2, hours: 4, steps: [['18:00', '聚餐', 'o-hiyori-xmas'], ['20:30', '交換禮物', null]], save: 180, note: '含優惠期限與預約提醒' },
      { id: 't3', tag: '朋友聚餐', title: '跨年夜 4 人聚餐', by: '小米', people: 4, hours: 3, steps: [['19:00', '義大利麵', 'o-vico-ny'], ['22:00', '倒數', null]], save: 160, note: '需 4 人同行' },
    ],
  };
}

let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 3) return s; } catch (e) { /* 壞掉就重建 */ }
  return seed();
}
function ensure() { S.readNotifs = S.readNotifs || []; }
ensure();
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
function resetAll() { S = seed(); ensure(); save(); }

/* ===== 查詢 ===== */
const storeOf = (id) => S.stores[id];
const dealOf = (id) => S.deals.find((d) => d.id === id);
const claimOf = (id) => S.claims.find((c) => c.id === id);
const isEnded = (d) => d.status === 'ended' || (d.status === 'live' && d.to < today());
const statusOf = (d) => (isEnded(d) ? 'ended' : d.status);
const isUpcoming = (d) => d.from > today();
const visibleToConsumer = (d) => statusOf(d) === 'live';
const myDeals = () => S.deals.filter((d) => d.store === MY);
const giftText = (d) => (d.mode === '送' ? `送 ${d.gift}` : d.gift);
const giftIco = (d) => (d.mode === '送' ? '🎁' : '🏷');
// 優惠價值：商家在表單填寫（選填）；減免沒填時，從「折 300 元」推算
const worthOf = (d) => +d.worth || (d.mode === '減免' ? +((String(d.gift).match(/折\s*(\d+)\s*元/) || [])[1] || 0) : 0);
const valueOf = (d) => (worthOf(d) ? `${d.mode === '送' ? '贈品約' : '可省'} NT$${worthOf(d)}` : '');
// 最低消費：條件文字裡已經寫了「滿 NT$…」就不重複加
const allConds = (d) => [...(+d.minSpend > 0 && !d.conds.some((c) => /滿\s*NT\$/.test(c)) ? [`${d.minPer === 'person' ? '每人' : ''}消費滿 NT$${(+d.minSpend).toLocaleString('en-US')}`] : []), ...d.conds, ...(d.limit ? [`限量 ${d.limit} 份，送完為止`] : [])];

function log(type, dealId) { S.events.push({ type, dealId, at: Date.now() }); }

function newCode() {
  let c;
  do { c = String(1000 + Math.floor(Math.random() * 9000)); } while (S.claims.some((x) => x.code === c));
  return c;
}

/* 營業時間文字：週一至週五 09:00–13:00、17:00–20:00 */
const ORDER = [1, 2, 3, 4, 5, 6, 0];
function daysText(days) {
  const s = ORDER.filter((d) => days.includes(d));
  if (!s.length) return '（未選日子）';
  if (s.length === 7) return '每天';
  const idx = s.map((d) => ORDER.indexOf(d));
  const consecutive = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (consecutive && s.length >= 3) return `週${WEEK[s[0]]}至週${WEEK[s[s.length - 1]]}`;
  return s.map((d) => `週${WEEK[d]}`).join('、');
}
const timesText = (times) => times.map(([a, b]) => `${a}–${b}`).join('、');
// 顯示用：每個時段不拆行，只在「、」之間換行
const timesHtml = (times) => times.map(([a, b]) => `<span class="nw">${a}–${b}</span>`).join('、');
function closedDays(hours) {
  const used = hours.flatMap((g) => g.days);
  return ORDER.filter((d) => !used.includes(d));
}

/* ===== 消費者端用的推算 ===== */
// 卡片左邊大字：送甜點 / 85折 / 折300
function shortOf(d) {
  if (d.short) return d.short;
  if (d.mode === '送') {
    // 取「送」後面的品名，去掉份量、修飾詞與「與／和」之後的附加品；截不出完整詞（超過 3 字）就用通用字
    const g = d.gift.split('送').pop().replace(/[一二三四五六七八九十\d]+\s*(份|杯|個|片|盤|瓶).*/, '').split(/[與和及、，,]/)[0]
      .replace(/^(指定|手工|客製|招牌|精選|特製|免費|限定)+/, '').trim();
    return g && g.length <= 3 ? `送${g}` : '送好禮';
  }
  const a = d.gift.match(/(\d+(?:\.\d+)?)\s*折/); if (a) return `${a[1]}折`;
  const b = d.gift.match(/折\s*(\d+)/); if (b) return `折${b[1]}`;
  return '優惠';
}
// 預估：原價 → 優惠後價格（贈品不算現金折抵）
function priceOf(d, people) {
  const base = d.price || 600 * Math.max(1, Math.ceil((people || 2) / 2));
  if (d.mode === '送') { const gv = worthOf(d); return { orig: base, pay: base, save: 0, giftValue: gv }; }
  const a = d.gift.match(/(\d+(?:\.\d+)?)\s*折/);
  if (a) { const n = +a[1]; const rate = n < 10 ? n / 10 : n / 100; const pay = Math.round(base * rate); return { orig: base, pay, save: base - pay, giftValue: 0 }; }
  const b = d.gift.match(/折\s*(\d+)/);
  if (b) { const save = Math.min(base, +b[1]); return { orig: base, pay: base - save, save, giftValue: 0 }; }
  return { orig: base, pay: base, save: 0, giftValue: 0 };
}
const dealsOfStore = (sid) => S.deals.filter((d) => d.store === sid && visibleToConsumer(d));
const daysLeft = (d) => Math.round((new Date(d.to + 'T23:59:59') - Date.now()) / DAY);
