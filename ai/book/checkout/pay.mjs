// 카드와 간편결제 길. 서버가 pg_live라고 답할 때만 쓰므로 가맹이 끝나기 전에는 화면에 나오지 않는다.
//   금액, 결제 번호, 주문 이름은 서버가 준 payment에서만 가져온다. 결제 뒤 확인만 실패하면 확인할 값을 남겨 두 번 결제하지 않게 한다.
import { ORDER_ID, StoreError } from './core.mjs?v=5a9eb1bdd5';

export const TOSS_SDK = 'https://js.tosspayments.com/v2/standard', PORTONE_SDK = 'https://cdn.portone.io/v2/browser-sdk.js';
/** 결제창에서 돌아온 주소라는 표. 옛 결제 창(book.mjs)은 이 표가 있으면 비켜선다. */
export const FROM = 'checkout';

const loading = new Map();
export function loadSdk(src, name, doc = document) {
  const win = doc.defaultView;
  if (win[name]) return Promise.resolve(win[name]);
  if (!loading.has(src)) loading.set(src, new Promise((done, fail) => {
    const el = doc.createElement('script'); el.src = src; el.async = true;
    el.onload = () => (win[name] ? done(win[name]) : fail(new StoreError('pg-init')));
    el.onerror = () => { loading.delete(src); el.remove(); fail(new StoreError('pg-init')); };
    doc.head.append(el);
  }));
  return loading.get(src);
}

/** 결제창이 돌려보낼 주소 */
export function returnUrl(page, orderId, extra = {}) {
  const u = new URL(page); u.search = ''; u.hash = '';
  for (const [k, v] of Object.entries({ from: FROM, ck: orderId, ...extra })) u.searchParams.set(k, v);
  return u.href;
}
/** 돌아온 주소 → { orderId, body } 또는 { orderId, stopped }. 우리 결제가 아니면 null. */
export function readReturn(search) {
  const q = new URLSearchParams(search || ''), orderId = q.get('ck') || '';
  if (q.get('from') !== FROM || !ORDER_ID.test(orderId)) return null;
  if (q.get('stop') || q.get('code')) return { orderId, stopped: true };
  if (q.get('paymentKey')) return { orderId, body: { paymentKey: q.get('paymentKey'), amount: Number(q.get('amount')) } };
  return { orderId, body: { paymentId: q.get('paymentId') || orderId } };
}

export function tossRequest(payment, { email, page }) {
  return {
    method: 'CARD', amount: { currency: 'KRW', value: payment.amount }, orderId: payment.orderId, orderName: payment.orderName, customerEmail: email,
    successUrl: returnUrl(page, payment.orderId), failUrl: returnUrl(page, payment.orderId, { stop: '1' }), card: { flowMode: 'DEFAULT', useEscrow: false },
  };
}
export function portoneRequest(payment, { email, page }) {
  return {
    storeId: payment.storeId, channelKey: payment.channelKey, paymentId: payment.paymentId || payment.orderId, orderName: payment.orderName,
    totalAmount: payment.amount, currency: 'CURRENCY_KRW', payMethod: 'CARD', customer: { email }, redirectUrl: returnUrl(page, payment.orderId),
  };
}
/** 결제창을 연다. 창이 이 쪽에서 끝나면 확인할 값을, 다른 쪽으로 넘어가면 아무것도 돌려주지 않는다. */
export async function openPayment(order, { email, page, price, sdk = loadSdk }) {
  const p = order?.payment;
  if (p?.mode !== 'pg_live' || p.amount !== price || order.amount !== price) throw new StoreError('changed');
  if (p.provider === 'toss') {
    const Toss = await sdk(TOSS_SDK, 'TossPayments');
    try { await Toss(p.clientKey).payment({ customerKey: Toss.ANONYMOUS }).requestPayment(tossRequest(p, { email, page })); } catch { throw new StoreError('pg'); }
    return null;
  }
  const PortOne = await sdk(PORTONE_SDK, 'PortOne'), res = await PortOne.requestPayment(portoneRequest(p, { email, page }));
  if (!res || res.code) throw new StoreError('pg');
  return { paymentId: p.paymentId || p.orderId };
}

/* ---------- 남기는 것 ---------- */
const CONFIRM = 'synk-book:order-confirm:v1', FORM = 'synk-book:order-form:v1';
const put = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const get = (s, k) => { try { return JSON.parse(s?.getItem(k) || 'null'); } catch { return null; } };
const confirms = (s) => { const v = get(s, CONFIRM); return v && typeof v === 'object' ? v : {}; };
/** 결제는 끝났는데 확인만 못 한 주문들(주문 번호마다 확인할 값). 새로고침하거나 탭을 닫았다 와도 다시 결제하라고 하지 않고, 두 건이 밀려도 서로 지우지 않는다. */
export const keepConfirm = (s, orderId, body) => put(s, CONFIRM, { ...confirms(s), [orderId]: body });
export const heldConfirm = (s, orderId) => confirms(s)[orderId] || null;
export const dropConfirm = (s, orderId) => put(s, CONFIRM, { ...confirms(s), [orderId]: undefined });
/** 적던 것은 이 탭에만 남긴다. 새로고침하거나 결제를 멈추고 돌아오면 그대로 되살린다. */
export const keepForm = (s, form) => put(s, FORM, form);
export const heldForm = (s) => { const v = get(s, FORM); return v && typeof v === 'object' ? v : null; };
