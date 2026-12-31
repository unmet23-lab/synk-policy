// 주문 화면의 셈, 저장, 서버 부르기. 화면 조각을 만지지 않아 node에서 그대로 시험한다(checkout.test.js).
//   값과 주문의 정본은 회사 서버의 책 상점(book-store.mjs)이다. 여기 값은 서버 답이 오기 전에 보일 첫 값일 뿐이고, 판매 쪽 표와 같은지는 시험이 본다.
export const DEFAULT_API = 'https://workspace.synk.im';
export const BOOK_ID = 'ai-manual-v1';
/** 책을 열어도 환불이 제한된다는 말을 함께 보이는 판. 동의 글의 뜻이 바뀌면 올린다. */
export const CONSENT_VERSION = '2026-12-v2';
export const PLANS = Object.freeze([
  Object.freeze({ productId: 'ai-manual-52w', price: 59000 }),
  Object.freeze({ productId: 'ai-manual-52w-q3', price: 99000 }),
  Object.freeze({ productId: 'ai-manual-52w-live', price: 199000 }),
]);
/** 받을 계좌가 비어 있고 카드도 안 되는 동안 같은 책을 사는 곳. plans는 그곳 화면에 적힌 구성 이름이다. 판매 쪽 표와 같은지는 시험이 본다. */
export const MARKET = Object.freeze({ href: 'https://kmong.com/gig/899460', plans: Object.freeze({ 'ai-manual-52w': 'STANDARD', 'ai-manual-52w-q3': 'DELUXE', 'ai-manual-52w-live': 'PREMIUM' }) });
export const ORDER_ID = /^SYNK-\d{6}-[A-Z0-9]{6}$/;
export const TOKEN = /^[0-9a-f]{64}$/;
/** 회사 서버(book-store.mjs)가 받는 메일 꼴 그대로다. 여기서 놓치면 손님은 고칠 곳을 모른 채 다시 누르기만 한다. 두 곳이 같은지는 시험이 본다. */
export const EMAIL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export const won = (n) => `${Number(n).toLocaleString('ko-KR')}원`;
export const fileSize = (n) => (n >= 1048576 ? `${Math.round(n / 104857.6) / 10}MB`.replace('.0MB', 'MB') : `${Math.max(1, Math.round(n / 1024))}KB`);

/* ---------- 날짜(늘 한국 시각) ---------- */
const seoul = (iso, options) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', ...options }).format(new Date(iso));
export const dayText = (iso) => seoul(iso, { month: 'long', day: 'numeric', weekday: 'long' });
export const monthDay = (iso) => seoul(iso, { month: 'long', day: 'numeric' });
export const dateText = (iso) => seoul(iso, { year: 'numeric', month: 'long', day: 'numeric' });
/** 오늘이면 시각만, 아니면 날짜와 시각 */
export function timeText(iso, now = Date.now()) {
  const day = (t) => seoul(t, { year: 'numeric', month: 'numeric', day: 'numeric' }), clock = seoul(iso, { hour: 'numeric', minute: '2-digit' });
  return day(iso) === day(now) ? clock : `${monthDay(iso)} ${clock}`;
}

/* ---------- 지금 어느 장면인가 ---------- */
/** 서버가 준 주문 → 화면 이름. write 적는 중, pay 계좌 안내, sent 보냈다고 알린 뒤, late 기한 지남, nobank 계좌 준비 중,
 *  card 결제창을 끝내지 않음, reserved 옛 예약, open 책 열림, refunded 환불됨 */
export function viewOf(order) {
  if (!order) return 'write';
  if (order.status === 'PAID') return 'open';
  if (order.status === 'REFUNDED') return 'refunded';
  if (order.status === 'RESERVED') return 'reserved';
  const p = order.payment;
  if (p?.mode !== 'bank_transfer') return 'card';
  if (p.sentAt) return 'sent';
  if (p.expired) return 'late';
  return p.ready ? 'pay' : 'nobank';
}
/** 뒤에서 상태를 다시 물어볼 장면 */
export const waits = (view) => ['pay', 'sent', 'late', 'nobank', 'card', 'reserved'].includes(view);

/** GET /api/store/books → { plans, live, bank }. 우리 책의 구성만, 화면이 아는 상품만 받는다. */
export function parseCatalog(json) {
  const book = (Array.isArray(json?.books) ? json.books : []).find((b) => b?.bookId === BOOK_ID && b.lang === 'ko');
  const sold = new Map((Array.isArray(book?.plans) ? book.plans : []).filter((p) => Number.isSafeInteger(p?.price) && p.price > 0).map((p) => [p.productId, p.price]));
  return {
    plans: PLANS.filter((p) => sold.has(p.productId)).map((p) => ({ productId: p.productId, price: sold.get(p.productId) })),
    live: json?.mode === 'pg_live', bank: json?.bankTransfer?.ready === true,
  };
}

/* ---------- 적은 것 ---------- */
export const cleanName = (v) => String(v ?? '').replace(/[\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]/gu, '').replace(/\s+/g, ' ').trim();
export function goodEmail(v) { const text = String(v ?? '').trim(); return text.length <= 254 && text.split('@')[0].length <= 64 && EMAIL.test(text); }
/** 무엇이 모자란가: 'name' | 'email' | null */
export function missing({ name, email }) {
  if (!cleanName(name)) return 'name';
  return goodEmail(email) ? null : 'email';
}
export function orderBody({ productId, method, name, email }, requestId) {
  return { productId, paymentMethod: method, email: String(email).trim(), payerName: cleanName(name), receiptType: 'none', receiptNumber: '', consentAccepted: true, consentVersion: CONSENT_VERSION, source: 'web', requestId };
}
/** 현금영수증 번호. 사업자 번호 열 자리면 지출증빙, 그 밖은 현금영수증으로 보낸다. 비우면 null, 숫자가 모자라면 false. +82로 적은 휴대폰 번호는 010으로 돌린다. */
export function receiptOf(v) {
  const digits = String(v ?? '').normalize('NFKC').replace(/[^0-9]/g, '').replace(/^820?(?=10\d{8}$)/, '0');
  if (!digits) return String(v ?? '').trim() ? false : null;
  if (digits.length < 8 || digits.length > 19) return false;
  return { receiptType: digits.length === 10 && !digits.startsWith('01') ? 'biz' : 'cash', receiptNumber: digits };
}

/* ---------- 이 브라우저에 남기는 것 ---------- */
export const ORDERS_KEY = 'synk-book:orders:v1', REQUEST_KEY = 'synk-book:requests:v1';
/** 앞의 저장소가 막혔거나 가득 찼으면 뒤의 것에 적는다. 뒤에 적힌 것은 앞에 못 적은 새것이라 읽을 때 먼저 본다. */
export function stacked(...list) {
  const all = list.filter(Boolean), safe = (work) => { try { return work(); } catch { return null; } };
  return {
    getItem: (key) => all.reduceRight((found, s) => found ?? safe(() => s.getItem(key)), null),
    setItem(key, value) {
      const at = all.findIndex((s) => safe(() => { s.setItem(key, value); return true; })); if (at < 0) throw new Error('적을 곳이 없다');
      for (const s of all.slice(at + 1)) safe(() => s.removeItem(key));
    },
    removeItem: (key) => { for (const s of all) safe(() => s.removeItem(key)); },
  };
}
const readJSON = (storage, key) => { try { return JSON.parse(storage?.getItem(key) || 'null'); } catch { return null; } };
const writeJSON = (storage, key, value) => { try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
/** 이 창에 무엇을 남길 수 있나 */
export const writable = (storage) => writeJSON(storage, 'synk-book:probe', 1) && (storage.removeItem('synk-book:probe'), true);
/** 새것부터. 꼴이 틀린 줄은 버린다. */
export function savedOrders(storage) {
  const rows = readJSON(storage, ORDERS_KEY);
  return (Array.isArray(rows) ? rows : []).filter((r) => r && ORDER_ID.test(r.orderId || '') && TOKEN.test(r.token || '')).slice(0, 10).map((r) => ({ ...r, from: [].concat(r.from || []) }));
}
/** 더 나아간 상태가 이긴다. 늦게 온 답이 입금을 알린 주문이나 열린 책을 앞 상태로 되돌리지 못하게, 적는 이 한 곳에서 지킨다. */
const STEPS = ['sent', 'open', 'refunded'], further = (view, before) => (STEPS.indexOf(before) > STEPS.indexOf(view) ? before : view);
/** from은 이 주문을 연 구매 단추들의 구성이다. 창 안에서 구성을 바꿔 주문했거나 두 단추에서 한 주문이 됐어도, 그 단추들을 다시 누르면 이 주문이 이어진다. */
export function keepOrder(storage, { orderId, token, productId = '', view = '', name = '', from = [] }, { promote = true, priorOrders = null } = {}) {
  if (!ORDER_ID.test(orderId || '') || !TOKEN.test(token || '')) return false;
  const rows = savedOrders(storage), before = rows.find((r) => r.orderId === orderId);
  const row = { orderId, token, productId, view: further(view, before?.view), name, from: [...new Set((before?.from || []).concat(from || []))] };
  // 지난 주문의 응답은 상태만 반영한다. 고객이 방금 열었던 주문이 맨 앞에 남는다.
  const next = rows.filter((r) => r !== before);
  // 접수 응답은 그때 있던 주문들보다 앞에 둔다. 같은 번호를 다시 낸 경우도 같다.
  // 조회 응답은 순서를 바꾸지 않는다. 열 줄이 차면 뒤로 밀린 오래된 주문을 버린다.
  let index = 0;
  if (!promote) {
    index = priorOrders ? next.findIndex(r => priorOrders.has(r.orderId)) : rows.indexOf(before);
    if (index < 0) index = next.length;
  }
  next.splice(index, 0, row);
  return writeJSON(storage, ORDERS_KEY, next.slice(0, 10));
}
export const dropOrder = (storage, orderId) => writeJSON(storage, ORDERS_KEY, savedOrders(storage).filter((r) => r.orderId !== orderId));
export const tokenOf = (storage, orderId) => savedOrders(storage).find((r) => r.orderId === orderId)?.token || '';

export function newRequestId(cryptoImpl = globalThis.crypto) {
  if (cryptoImpl?.randomUUID) return cryptoImpl.randomUUID();
  const b = cryptoImpl.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
/** 견줄 때만 쓰는 지문(53비트). 이름과 메일을 이 브라우저에 글자 그대로 남기지 않는다. */
export function printOf(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) { const n = text.charCodeAt(i); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const requests = (storage) => { const rows = readJSON(storage, REQUEST_KEY); return (Array.isArray(rows) ? rows : []).filter((r) => typeof r?.key === 'string' && typeof r.id === 'string'); };
/** 같은 내용이면 같은 요청 번호를 쓴다. 두 번 누르거나, 답을 못 받고 새로고침하거나, 구성을 바꿨다가 돌아와도 주문이 하나로 남는다. */
export function requestIdFor(storage, fields, make = newRequestId) {
  const key = printOf(JSON.stringify([fields.productId, fields.method, cleanName(fields.name), String(fields.email).trim().toLowerCase()])), rows = requests(storage), same = rows.find((r) => r.key === key);
  if (same) return same.id;
  const id = make(); writeJSON(storage, REQUEST_KEY, [{ key, id }, ...rows].slice(0, 10)); return id;
}
/** 그 요청으로 만들어진 주문의 번호를 함께 적어 둔다. */
export const tieRequest = (storage, id, orderId) => writeJSON(storage, REQUEST_KEY, requests(storage).map((r) => (r.id === id ? { ...r, orderId } : r)));
/** 끝난 주문이나 새로 하기로 한 주문의 요청만 지운다(요청 번호나 주문 번호로). 그 내용을 다시 적으면 새 주문이 된다. */
export const forgetRequest = (storage, id) => Boolean(id) && writeJSON(storage, REQUEST_KEY, requests(storage).filter((r) => r.id !== id && r.orderId !== id));

/* ---------- 주소 ---------- */
/** #buy=<상품>, #order=<번호>[&token=<열쇠>], 예전 ?orderId=<번호>&token=<열쇠>. 쪽 안의 자리(#buy)는 주문이 아니다. */
export function readLink({ hash = '', search = '' } = {}) {
  const h = new URLSearchParams(String(hash).replace(/^#/, '')), q = new URLSearchParams(search);
  const id = (h.get('order') || q.get('orderId') || '').toUpperCase(), token = h.get('order') ? h.get('token') : q.get('token');
  if (ORDER_ID.test(id)) return { orderId: id, token: TOKEN.test(token || '') ? token : '', legacy: !h.get('order') };
  const productId = h.get('buy');
  return productId && PLANS.some((p) => p.productId === productId) ? { productId } : null;
}
/** 다른 기기에서도 이어 보는 주소. # 뒤는 서버와 방문 기록에 남지 않는다. */
export const orderLink = (page, orderId, token) => `${String(page).split('#')[0].split('?')[0]}#order=${orderId}&token=${token}`;
/** 살아있는 책을 여는 주소. 아직 SYNK ID에 담지 않았으면 코드를 # 뒤에 실어 로그인한 자리에서 한 번에 담게 한다. */
export function bookLink(order) {
  if (!/^https?:\/\//.test(order?.readUrl || '')) return null;
  return order.linkedToAccount || !order.accessCode ? order.readUrl : `${order.readUrl.split('#')[0]}#code=${encodeURIComponent(order.accessCode)}`;
}
/** 웹북을 여는 주소. 웹북이 코드를 읽자마자 주소에서 지우고 바로 연다(synk-ai-manual/src/manual.js의 codeFromHash). */
export const webbookLink = (order) => (/^https?:\/\//.test(order?.webbookUrl || '') && order.accessCode ? `${order.webbookUrl.split('#')[0]}#k=${encodeURIComponent(order.accessCode)}` : null);
/** 내려받기 주소. 서버가 서명한 표를 상점 서버의 내려받기 길에 붙인다. */
export const downloadHref = (base, kind, token) => (typeof token === 'string' && token ? `${base}/api/store/downloads/${encodeURIComponent(kind)}?token=${encodeURIComponent(token)}` : null);

/* ---------- 서버 ---------- */
export class StoreError extends Error {
  constructor(kind, { status = 0, code = '', message = '' } = {}) { super(message || kind); this.kind = kind; this.status = status; this.code = code; }
}
export function createClient({ base = DEFAULT_API, fetchImpl = (...a) => globalThis.fetch(...a), timeoutMs = 15000 } = {}) {
  async function call(path, { method = 'GET', body, token } = {}) {
    const init = { method, headers: { Accept: 'application/json' }, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' };
    if (token) init.headers['X-Receipt-Token'] = token;
    if (body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
    async function receive() {
      let res, data = null;
      try { res = await fetchImpl(base + path, init); } catch { throw new StoreError('network'); }
      try { data = await res.json(); } catch { if (init.signal?.aborted) throw new StoreError('network'); }
      if (!res.ok || !data || typeof data !== 'object') throw new StoreError('server', { status: res.status, code: data?.error?.code || '', message: data?.error?.message || '' });
      return data;
    }
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      init.signal = AbortSignal.timeout(timeoutMs);
      return receive();
    }
    // 이전 사파리에서도 본문을 읽는 시간까지 같은 한도를 둔다. 시간 초과로 주문을 다시 보내지 않는다.
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    if (controller) init.signal = controller.signal;
    let timer;
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => { reject(new StoreError('network')); controller?.abort(); }, timeoutMs);
    });
    try { return await Promise.race([receive(), limit]); }
    finally { clearTimeout(timer); }
  }
  const at = (id) => `/api/store/orders/${encodeURIComponent(id)}`;
  async function sameOrder(id, path, options) {
    const { order } = await call(path, options);
    if (!id || order?.orderId !== id) throw new StoreError('server');
    return order;
  }
  return {
    base,
    catalog: async () => parseCatalog(await call('/api/store/books')),
    create: (body) => call('/api/store/orders', { method: 'POST', body }),
    read: (id, token) => sameOrder(id, at(id), { token }),
    sent: (id, token, body = {}) => sameOrder(id, `${at(id)}/sent`, { method: 'POST', token, body }),
    renew: (id, token) => sameOrder(id, `${at(id)}/renew`, { method: 'POST', token, body: {} }),
    confirm: (id, body) => sameOrder(id, `${at(id)}/confirm`, { method: 'POST', body }),
  };
}
