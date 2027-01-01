function snsOrigin1219(mode,win){try{return (function source(win, accounts, mode, at = Date.now()) {
  try {
    const u=new URL(win.location.href), s=win.sessionStorage, key='synk.sns.source.1';
    if(u.origin!=='https://synk.im')return '';
    const v=u.searchParams.get('from')||u.searchParams.get('utm_source')||'';
    const clear=()=>{s.removeItem(key);return ''};
    if(win.navigator?.webdriver||win.navigator?.globalPrivacyControl||win.document?.prerendering||
       /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pagespeed/i.test(win.navigator?.userAgent||'')||
       u.searchParams.get('nocount')==='1'||win.localStorage.getItem('synk.count.off')==='1'||
       s.getItem('synk.visit.skip')==='1'||['qa','self','launch-check'].includes(v))return clear();
    const match=accounts.includes(v);
    if(mode==='land'){
      if(match)s.setItem(key,JSON.stringify({v,at}));
      else if(v||u.searchParams.has('synk_ref')||(win.document?.referrer&&new URL(win.document.referrer).origin!==u.origin))return clear();
    }
    const saved=JSON.parse(s.getItem(key)||'null');
    if(!saved||!accounts.includes(saved.v)||!Number.isSafeInteger(saved.at)||saved.at>at||at-saved.at>=86400000)return clear();
    return saved.v;
  }catch{return ''}
})(win||window,["synkbrief-youtube","p-synkbrief-youtube","yuhobuilds-youtube","p-yuhobuilds-youtube","lab-youtube","p-lab-youtube","pulse-youtube","p-pulse-youtube","lab-us-youtube","p-lab-us-youtube","lab-br-youtube","p-lab-br-youtube","lab-jp-youtube","p-lab-jp-youtube","lab-tw-youtube","p-lab-tw-youtube","lab-au-youtube","p-lab-au-youtube","lab-ca-youtube","p-lab-ca-youtube","yuhokorean-youtube","p-yuhokorean-youtube","politics-youtube","p-politics-youtube","lab-np-youtube","p-lab-np-youtube","lab-nz-youtube","p-lab-nz-youtube","lab-uz-youtube","p-lab-uz-youtube","lab-mx-youtube","p-lab-mx-youtube","lab-vn-youtube","p-lab-vn-youtube","lab-in-youtube","p-lab-in-youtube","lab-my-youtube","p-lab-my-youtube","lab-mm-youtube","p-lab-mm-youtube","lab-id-youtube","p-lab-id-youtube","lab-py-youtube","p-lab-py-youtube","lab-th-youtube","p-lab-th-youtube","lab-ph-youtube","p-lab-ph-youtube","lab-kg-youtube","p-lab-kg-youtube","lab-lk-youtube","p-lab-lk-youtube","lab-instagram","p-lab-instagram","lab-tiktok","p-lab-tiktok","lab-facebook","p-lab-facebook","lab-uz-instagram","p-lab-uz-instagram","lab-mm-tiktok","p-lab-mm-tiktok","lab-jp-instagram","p-lab-jp-instagram","yuhobuilds-instagram","p-yuhobuilds-instagram","pulse-instagram","p-pulse-instagram","pulse-tiktok","p-pulse-tiktok","pulse-facebook","p-pulse-facebook","lab-vn-instagram","p-lab-vn-instagram","synkbrief-instagram","p-synkbrief-instagram","synkbrief-tiktok","p-synkbrief-tiktok","lab-vn-tiktok","p-lab-vn-tiktok","lab-id-tiktok","p-lab-id-tiktok","lab-th-tiktok","p-lab-th-tiktok","lab-mx-tiktok","p-lab-mx-tiktok","lab-kz-tiktok","p-lab-kz-tiktok","lab-kh-tiktok","p-lab-kh-tiktok","lab-np-facebook","p-lab-np-facebook","lab-kh-facebook","p-lab-kh-facebook","lab-lk-facebook","p-lab-lk-facebook","yuhokorean-instagram","p-yuhokorean-instagram","yuhokorean-tiktok","p-yuhokorean-tiktok","yuhokorean-facebook","p-yuhokorean-facebook","politics-facebook","p-politics-facebook","p-igshift","topik4-p-lab-facebook","ig-ad-pulse-reels","ig-ad-pulse-feed","ig-ad-pulse-story","yt-ad-pulse-shorts","ig-ad-book-reels","ig-ad-book-feed","ig-ad-book-story","yt-ad-book-shorts"],mode)}catch{return ""}}
const snsCapture1219=(function observers(win, get, form) {
  const send=async(kind,tag,proof)=>{
    try{
      if(!tag||!proof||!/^[a-f0-9]{64}$/.test(proof))return;
      const key='synk.sns.'+kind+'.'+proof;
      const s=win.sessionStorage;
      if(s.getItem(key))return;
      let token=proof;
      if(kind==='order'){
        const alg={name:'RSA-OAEP',hash:'SHA-256'};
        const pub=await win.crypto.subtle.importKey('jwk',form.publicKey,alg,false,['encrypt']);
        const cipher=await win.crypto.subtle.encrypt({name:alg.name},pub,new TextEncoder().encode(proof+'|'+tag));
        token=btoa(String.fromCharCode(...new Uint8Array(cipher)));
      }
      if(s.getItem(key)||get()!==tag)return;
      const body=new URLSearchParams({[form.record]:JSON.stringify({판:'sns-v1',경로:tag,종류:kind,증거:token})});
      s.setItem(key,'1');
      win.fetch(form.action,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',mode:'no-cors',keepalive:true,body}).catch(()=>{try{s.removeItem(key)}catch{}});
    }catch{}
  };
  async function digest(input){
    const bytes=await win.crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
    return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  }
  let pending=Promise.resolve();
  const emailKey='synk.sns.await.1';
  async function prepare(result,start){
    try{
      const u=result?.data?.user,tag=get(),at=Date.parse(u?.created_at);
      if(!tag||!Number.isFinite(start)||!Number.isFinite(at)||at<start-300000||at>Date.now()+300000||
         result.error||!u.id||!u.identities?.some(i=>i.provider==='email'))return;
      const nonce=win.crypto.randomUUID(),check=await digest(nonce+'\n'+u.id+'\n'+u.created_at);
      win.sessionStorage.setItem(emailKey,JSON.stringify({tag,check,nonce}));
    }catch{}
  }
  return {
    email(result,start){pending=prepare(result,start)},
    async verified(u){
      try{
        await pending;
        const s=win.sessionStorage,r=JSON.parse(s.getItem(emailKey)||'null');
        if(!r||!u?.id||!Number.isFinite(Date.parse(u.email_confirmed_at))||u.is_anonymous===true||
           !u.identities?.some(i=>i.provider==='email')||await digest(r.nonce+'\n'+u.id+'\n'+u.created_at)!==r.check)return;
        s.removeItem(emailKey);
        if(get()===r.tag)send('signup',r.tag,await digest(r.nonce));
      }catch{}
    },
    async google(result){
      try{
        const tag=get();
        if(tag&&result?.ok===true&&result.account?.status==='active'&&result.registration?.version==='google-registration-1'){
          const k='synk.sns.google.1';
          if(win.sessionStorage.getItem(k))return;
          win.sessionStorage.setItem(k,'1');
          send('signup',tag,await digest(win.crypto.randomUUID()));
        }
      }catch{}
    },
    // 생성 시점의 출처만 저장한다. 결제 여부는 내부 원장의 PAID와 환불 상태로만 판정한다.
    async order(order){
      try{
        const tag=get();
        if(!tag||!/^SYNK-\d{6}-[A-Z0-9]{6}$/.test(order?.orderId)||!Number.isFinite(Date.parse(order.createdAt))||
           Math.abs(Date.now()-Date.parse(order.createdAt))>300000)return;
        await send('order',tag,await digest('book-v1\n'+order.orderId+'\n'+order.createdAt));
      }catch{}
    }
  };
})(globalThis.window,()=>snsOrigin1219("read"),{"action":"https://docs.google.com/forms/d/e/1FAIpQLSefBXjwN-5J597FlBwfpRdr9YKD6XOp4J194LlSUUnaE7K7xw/formResponse","record":"entry.1246660192","publicKey":{"kty":"RSA","n":"qilvkoM7q_DiPAaYJ7MlTKttVeSduOdDZRCIr__AKoSZTKTDF6gNkay7zx7fISM0baxc_T-jon5TW71FAs4k00YhH-dfQodmhMvLAgPs-rRXGjt2zxMTWBadZP7cq3WDXUU_VGc0Uz0c-x7aBZX8BK69bfB4QJ6FPKK5wrXTY8zHo3nEt_Om7P2VDwrG0qsnT1MVumYOQUmyjqTQQplp_REGfjDPhXvZr5QmyUHMkfxtgpk2NuQ7kjelnw5KiJn-Y79dFr4Wl6WeG-zDP0Jl6mKsX0EF9k3QY4Mm4q1LbS_eZ_bA08TC_XgIclmGrQSwBG3Lm6MkwsNboJidxfOj1Q","e":"AQAB"}});
try{if(new URL(window.location.href).searchParams.has("from"))snsOrigin1219("land")}catch{}
// 책 주문 화면. 책 한 권이 화면의 주인이고, 두른 띠지에 이름을 적으면 주문이 되고, 같은 띠지에 계좌가 찍히고, 입금이 확인되면 표지가 열린다.
//   판매 쪽은 단추에 data-buy="<상품 번호>"만 달고 mountCheckout을 한 번 부른다. 글은 words.mjs, 셈과 저장은 core.mjs, 카드 길은 pay.mjs에 있다.
import {
  DEFAULT_API, MARKET, ORDER_ID, PLANS, StoreError, bookLink, cleanName, createClient, dateText, dayText, monthDay, downloadHref, dropOrder, fileSize, forgetRequest,
  keepOrder, missing, orderBody, orderLink, readLink, receiptOf, requestIdFor, savedOrders, stacked, tieRequest, timeText, tokenOf, viewOf, waits, webbookLink, won, writable,
} from './core.mjs?v=7617225e03';
import { dropConfirm, heldConfirm, heldForm, keepConfirm, keepForm, openPayment, readReturn } from './pay.mjs?v=7617225e03';
import { W, fill } from './words.mjs?v=7617225e03';

const V = '?v=b2fb5759b1';   // 내보낼 때 files.mjs가 내용 지문으로 바꾼다
const WIDE = '(min-width:640px) and (min-aspect-ratio:1/1)';
const asset = (name) => new URL(`assets/${name}${V}`, import.meta.url).href;
const MAIL_SLOT = /\{문의\}/, TO_SLOT = /\{메일\}/, POLL = 15000, POLL_SLOW = 60000, SLOW_AFTER = 40, NO_ORDER = ['write', 'load', 'closed', 'lost', 'offline'];   // 주문 없이도 서는 장면

const tab = (name) => { try { return globalThis[name]; } catch { return null; } };   // 저장소를 막은 창에서도 주문은 된다
const pause = (ms) => new Promise((done) => setTimeout(done, ms)), known = (id) => PLANS.some((p) => p.productId === id);
/** 글자 너비 어림(한글 한 자가 1). 이름 길이에 맞춰 글자 크기를 정한다. */
const units = (text) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3\u3040-\u30ff\u4e00-\u9fff\uff01-\uff60]/.test(c) ? 1 : c === ' ' ? 0.3 : /[A-Z@W]/.test(c) ? 0.74 : 0.6), 0);
/** 펼친 쪽의 큰 제목. 이름이 길면 작아지고, 아주 길 때만 두 줄이 된다. */
const ownSize = (text) => Math.max(6, Math.min(11.4, 84 / (units(text) * 0.95)));
const nameSize = (text, tail) => { const n = units(text); return n > 12 ? Math.max(4.4, 82 / n) : Math.min(15.5, 82 / (n * 0.95 + tail)); };

/** 계좌와 이 주문의 열쇠(링크, 개인 코드)만 다룬다. 다른 주문이나 새 복사로 옮기면 앞 요청의 대답을 버린다. */
export function orderCopier({ dialog, anchor, h, say, size, live }) {
  const doc = dialog.ownerDocument, nav = doc.defaultView.navigator;
  let serial = 0, touched = false, panel, field, restore, timer, last, pending, shareGuard, writing = false, sharing = null;
  function release() { pending?.button?.removeAttribute?.('aria-busy'); pending = null; }
  function announce(message) { last = message; say(message); }
  function clear() {
    serial += 1; touched = false; release(); clearTimeout(shareGuard);
    if (last && live?.textContent === last) live.textContent = '';
    last = '';
    clearTimeout(timer); restore?.(); restore = null;
    if (panel) {
      if (field) field.value = '';
      panel.remove(); panel = field = null; delete dialog.dataset.manual; size();
    }
  }
  function show(message, text, label) {
    panel = h('div', { class: 'od-note' }, h('p', { text: message }));
    dialog.dataset.manual = '';
    if (text) {
      field = h('input', { class: 'od-manual', type: 'text', readonly: true, autocomplete: 'off', spellcheck: 'false', 'aria-label': label });
      field.value = text; panel.append(field);
    }
    // 입금 알림 오류는 해당 단추 바로 위에, 복사한 결과는 그 아래에 둔다.
    const after = dialog.dataset.view === 'pay' ? dialog.querySelector('[data-qa="sent"]')?.parentElement : null;
    (after || anchor).after(panel); size(); announce(message);
    if (field) {
      field.focus({ preventScroll: true }); field.select(); field.setSelectionRange(0, text.length);
    }
    const side = panel.parentElement;
    (side && side.offsetHeight < doc.defaultView.innerHeight - 56 ? side : panel).scrollIntoView?.({ block: 'nearest' });
  }
  // 모달 바깥에는 초점을 둘 수 없다. 예전 방식도 이 창 안에서만 시도하고 곧바로 비운다.
  function legacy(text) {
    const before = doc.activeElement, box = h('textarea', { class: 'od-hide', readonly: true, tabindex: '-1' });
    try {
      box.value = text; dialog.append(box); box.select(); box.setSelectionRange(0, text.length);
      return doc.execCommand('copy') === true;
    } catch { return false; }
    finally { box.value = ''; box.remove(); before?.focus?.({ preventScroll: true }); }
  }
  async function copy(text, label, { share = false, node, copied, done } = {}) {
    const repeated = share && sharing === serial;
    if (repeated && shareGuard != null) return;
    if (dialog.open && pending?.text === text && text) { pending.again(); return; }
    clear();
    if (!dialog.open || !text) return;
    touched = true;
    const button = node ? node.closest?.('button') : dialog.querySelector?.('[data-qa="link"]');
    const mine = serial, here = () => mine === serial && dialog.open;
    const position = () => {
      const s = doc.defaultView.getSelection?.();
      return [doc.activeElement, s?.anchorNode, s?.anchorOffset, s?.focusNode, s?.focusOffset];
    };
    let chosen = position();
    const stayed = () => here() && position().every((value, i) => value === chosen[i]);
    const result = (ok) => {
      // 입금 알림이 실패했다면 복사 결과와 함께 남겨 두고, 입금 알림을 다시 보낼 때 지운다.
      if (!ok) show(node ? W.manual : W.link.manual, text, label);
      else if (!node) show(W.link.done);
    };
    if (repeated) { result(false); return; }
    if (share && nav.share) {
      // 같은 화면의 연속 누름만 막는다. 공유 창이 답하지 않아도 새 주문을 가로막지 않는다.
      sharing = mine;
      pending = { button };
      button?.setAttribute?.('aria-busy', 'true');
      const unlock = () => { if (mine === serial) { release(); shareGuard = null; } };
      const guard = shareGuard = setTimeout(unlock, 2000);
      try { await nav.share({ title: W.link.title, url: text }); return; }
      catch (error) {
        if (error?.name === 'AbortError' || !stayed()) return;
        if (error?.name === 'InvalidStateError') { result(false); return; }
      } finally {
        clearTimeout(guard); unlock();
        if (sharing === mine) sharing = null;
      }
    }
    // 브라우저에 보낸 쓰기는 취소할 수 없다. 앞선 쓰기가 멎어 있으면 새 값은 직접 고르게 한다.
    if (writing) { result(false); return; }
    // 띠지와 아래 단추가 같은 계좌를 가리킨다. 쓰기는 한 번, 초점은 마지막으로 누른 자리에서 본다.
    pending = { text, button, again() { chosen = position(); } };
    button?.setAttribute?.('aria-busy', 'true');
    let timeout, slow = false, ok = false;
    try {
      const write = nav.clipboard?.writeText?.(text);
      if (typeof write?.then === 'function') {
        writing = true;
        const finish = Promise.resolve(write).then((v) => v !== false).finally(() => { writing = false; });
        ok = await Promise.race([finish, new Promise((resolve) => {
          timeout = setTimeout(() => { slow = true; resolve(false); }, 2000);
        })]);
      }
    } catch { /* 아래에서 직접 복사할 길을 연다 */ }
    finally { clearTimeout(timeout); if (mine === serial) release(); }
    if (!here() || (!ok && !stayed())) return;   // 기다리다 다른 칸을 누르거나 글을 골랐다면 초점을 뺏지 않는다
    if (!ok && !slow) ok = legacy(text);
    if (!here()) return;
    if (!ok || !node) { result(ok); return; }
    const was = node.textContent;
    node.textContent = copied; announce(copied); done?.();
    restore = () => { node.textContent = was; };
    timer = setTimeout(() => { if (here()) clear(); }, 1800);
  }
  return { copy, clear, get touched() { return touched; } };
}

// 이전 주문의 답을 기다리는 동안 새 주문에서 지금 실행할 수 없는 동작만 표시한다.
const waitingControls = { pay: ['sent'], late: ['sent', 'renew'], sent: ['save'], write: ['order-go'], card: ['check'] };
function markWaiting(button, waiting) {
  if (!button) return;
  button.disabled = waiting;
  if (waiting) button.setAttribute('aria-busy', 'true');
  else button.removeAttribute('aria-busy');
}
export function setOrderWait(side, view, waiting, pressed = null) {
  for (const name of waitingControls[view] || []) {
    const button = side.querySelector(`[data-qa="${name}"]`);
    if (!button) continue;
    // 누른 단추까지 disabled로 바꾸면 실패했을 때 키보드 초점이 사라진다. 중복 실행은 act에서도 막는다.
    if (waiting && button === pressed) {
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute('aria-busy', 'true');
    } else {
      button.removeAttribute('aria-disabled');
      markWaiting(button, waiting);
    }
  }
}

// 입금 알림과 기한 연장은 입금 전 화면에서, 입금자 수정은 알림 뒤 화면에서만 이어받는다.
export function pendingForOrder(requests, orderId, token) {
  if (orderId && token) for (const r of requests) if (r.orderId === orderId && r.token === token) return r;
  return null;
}
// 저장된 주문을 다시 낸 때도 '낸 차례'를 따른다. 서버가 같은 번호를 돌려줄 수 있다.
// 답이 뒤섞이면 먼저 낸 번호를 앞선 주문에 더하고, 나중에 다시 낸 번호는 빼 둔다.
export function orderSubmissions() {
  const waiting = new Set();
  return async (rows, create) => {
    const slot = { prior: new Set(rows.map(row => row.orderId)), newer: new Set() };
    waiting.add(slot);
    try {
      const made = await create(), id = made?.order?.orderId;
      if (id) {
        let earlier = true;
        for (const other of waiting) {
          if (other === slot) earlier = false;
          else if (earlier) { other.newer.add(id); other.prior.delete(id); }
          else if (!other.newer.has(id)) other.prior.add(id);
        }
      }
      // 같은 번호의 더 나중 요청이 먼저 끝났으면 최신 자리에서 상태만 갱신한다.
      return { made, priorOrders: slot.newer.has(id) ? null : slot.prior };
    } finally { waiting.delete(slot); }
  };
}

// 다시 연결해 보던 주문을 읽는 것은 고객이 그 주문을 새로 고른 것이 아니다.
// 처음 고른 주문이라도 응답을 기다리는 사이 새 주문이 생겼다면 그 자리를 지킨다.
export function promoteAfterRead(before, current, reconnecting) {
  return !reconnecting && before[0]?.orderId === current[0]?.orderId;
}

// 실패는 창을 닫은 시점과 무관하게 기록한다. 주문 번호와 열쇠가 모두 맞아야 다시 보여 준다.
// 입력한 영수증 번호는 저장소에 쓰지 않는다. 이 페이지가 살아 있는 동안 최근 열 건까지만 남긴다.
export function transferFailures() {
  const failures = new Set();
  const get = (id, key) => pendingForOrder(failures, id, key);
  function forget(id, key) { failures.delete(get(id, key)); }
  function keep({ orderId, token, action, draft, nameOnly, error, denied }) {
    if (!orderId || !token || !error || denied) return;
    forget(orderId, token);
    failures.add({ orderId, token, action, draft: draft && { ...draft }, nameOnly, error });
    if (failures.size > 10) failures.delete(failures.values().next().value);
  }
  function denied(id, key, error, payments) {
    if (error?.status !== 403 && error?.status !== 404) return false;
    forget(id, key);
    const pending = pendingForOrder(payments, id, key);
    if (pending) { pending.denied = true; pending.draft = null; pending.nameOnly = ''; }
    return true;
  }
  return { get, keep, forget, denied };
}
const returnsTo = (request, view) => request.action === 'save' ? view === 'sent' : view === 'pay' || view === 'late';
// 다른 주문을 거쳐 돌아왔다면 지난 응답을 덮어 씌우지 않고 현재 상태를 다시 읽는다.
export function recheckReturnedOrder(request, result, current) {
  return Boolean(request.orderId && request.token && request.orderId === result?.orderId &&
    request.orderId === current.order?.orderId && request.token === current.token &&
    returnsTo(request, current.view) && !current.edit?.changed);
}

// 전송이 끊겨도 같은 주문을 새로 읽어 변경을 확인했다면 다시 누르도록 안내하지 않는다.
// 영수증 번호는 조회 응답에 없으므로 이름까지 일치한다고 번호가 바뀌었다고 보지 않는다.
export function returnedChangeVisible(request, order) {
  if (!request.orderId || order?.orderId !== request.orderId) return false;
  if (request.action === 'sent') return viewOf(order) === 'sent';
  if (request.action === 'renew') return viewOf(order) === 'pay';
  return request.action === 'save' && Boolean(request.nameOnly) && viewOf(order) === 'sent' &&
    order.payment?.payerName === request.nameOnly;
}

// 입금 알림의 응답은 먼저 보낸 요청을 기다리는 용도로만 쓴다. 재조회 도중에도 주문이 바뀔 수 있다.
export async function readAfterTransfer(pending, current, read) {
  const result = await pending.done;
  if (!current(result || pending)) return null;
  let order;
  try { order = await read(pending.orderId, pending.token); }
  catch (error) { return current(result || pending) ? { error, result } : null; }
  return current(order) ? { order } : null;
}

// 입금이나 기한 연장을 다시 시도할 때 이전 단추가 같은 오류를 읽지 않게 한다.
export function showOrderNotice(el, view, text = '', button = null) {
  el.errorFor?.removeAttribute('aria-describedby');
  el.errorFor = null;
  if (text && (view === 'pay' || view === 'late')) {
    // 움직이는 사이 입금 기한이 지나면 같은 동작의 새 단추에서 읽는다.
    const action = button?.dataset?.qa;
    if (action === 'sent' || action === 'renew') el.errorFor = el.side.querySelector(`[data-qa="${action}"]`);
  }
  el.note.textContent = text; el.note.hidden = !text;
  el.errorFor?.setAttribute('aria-describedby', 'od-payment-error');
}

// 이미 산 책은 바로 열린다. 제목으로 초점이 옮겨지면 제목을 한 번만 읽고, 닫기나 본문에 머무르면 열림을 따로 알린다.
export function finishOrderScene(stage, heading, view, quick, say) {
  const doc = stage.ownerDocument, selection = doc.defaultView.getSelection?.();
  if (!stage.contains(doc.activeElement) && !(selection?.isCollapsed === false && stage.contains(selection.anchorNode))) heading?.focus({ preventScroll: true });
  if (view !== 'open') return;
  // 낭독용 안내에는 주문자 이름을 옮기지 않는다. 제목으로 갔으면 본문 안내만 보탠다.
  if (doc.activeElement !== heading) say([W.open.headPlain.join(' '), W.open.lead].join('. '));
  else if (!quick) say(W.open.lead);
}

let mounted = null;
export function mountCheckout({ root = document, api = DEFAULT_API } = {}) {
  if (mounted) return mounted;
  const doc = root.ownerDocument || root, win = doc.defaultView, session = tab('sessionStorage'), memory = new Map();
  // 주문은 이 브라우저에, 거기가 가득 찼으면 이 탭에, 둘 다 막혔으면 이 화면에만 남긴다. kept는 새로고침해도 남는 두 곳이다
  const kept = stacked(tab('localStorage'), session), local = stacked(kept, { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) });
  const firm = writable(kept);   // 결제 쪽에 다녀와도 주문의 열쇠가 남아 있는 창인가
  const client = createClient({ base: api }), wide = win.matchMedia(WIDE), touch = win.matchMedia('(pointer: coarse)'), still = win.matchMedia('(prefers-reduced-motion: reduce)');
  const s = { view: 'write', plan: PLANS[0].productId, meant: '', from: '', method: 'bank_transfer', name: '', email: '', order: null, token: '', catalog: null, busy: false, pushed: false, polls: 0, failed: '', wanted: null, paying: '', flat: false, edit: null, chose: false, took: '', back: null };
  let dialog = null, el = {}, timer = 0, moving = Promise.resolve(), catalogAt = 0;
  // turn은 창을 열고 닫거나 다른 주문으로 옮길 때마다, job은 일을 시키거나 주문을 다시 물을 때마다 하나씩 는다. 늦게 온 답이 지금 화면의 것인지 이 번호로 가린다. landed는 답이 와서 이제 그리기만 하면 되는 일이다
  let turn = 0, job = 0, landed = 0, asked = 0, heard = 0;   // asked와 heard는 상품표를 물은 차례와 받은 차례

  // 창을 닫아도 입금 알림과 연장, 입금자 정보 저장은 계속된다. 같은 주문과 열쇠로 다시 열면 결과를 기다린다.
  const payments = new Set(), failures = transferFailures();
  // 이 주문과 열쇠의 접근이 거절되면 늦게 실패한 저장도 입력을 되살릴 수 없다.
  const submitOrder = orderSubmissions();
  async function readOrder(id, key) {
    try { return await client.read(id, key); }
    catch (error) { failures.denied(id, key, error, payments); throw error; }
  }
  let watching = -1;
  const watchingPayment = () => watching === turn && ['pay', 'late', 'sent'].includes(s.view);
  const ownPending = () => pendingForOrder(payments, s.order?.orderId, s.token);
  // 입금 알림과 연장이 진행 중이면 저장은 계속 기다린다. 다른 주문의 입금자명 수정은 별개다.
  const saveBusy = () => s.busy || watchingPayment() || ownPending() ||
    [...payments].some(p => p.action !== 'save') || el.side.hasAttribute('inert');
  const h = (tag, props = {}, ...kids) => {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') node.textContent = v; else if (k.startsWith('on')) node.addEventListener(k.slice(2), v); else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
    return node;
  };
  /** 손님이 고른 구성. 상품표에 맞춰 대신 골라 두었던 것은 잊는다(fit). */
  const pick = (id) => { s.plan = id; s.meant = ''; };
  const priceOf = (id) => (s.catalog?.plans.find((p) => p.productId === id) || PLANS.find((p) => p.productId === id)).price;
  /** 답이나 화면 공유를 받기 전에 그만두면 책을 연 뒤라도 돌려드리는 돈을 적은 글. 그런 구성이 아니면 글이 없다. */
  const left = (text, rest) => (text && rest > 0 ? fill(text, { 금액: won(rest) }) : null);
  /** 주문서에서는 지금 상품표의 값에서 책만 사는 값을 뺀다. 이미 산 주문의 금액은 서버가 주문한 날의 값으로 셈해 준다(helpRefund). */
  const leftOf = (id) => left(W.write.left[id], priceOf(id) - priceOf(PLANS[0].productId)), leftNow = () => leftOf(s.plan);
  /** 구성마다 길이가 다른 글을 한자리에 겹쳐 둔다. 보이는 것은 now 하나이고 자리는 늘 가장 긴 글만큼이라, 구성을 바꿔도 누르던 단추가 움직이지 않는다. */
  const layers = (texts, now) => texts.filter(Boolean).map((text) => h('span', { class: text === now ? 'on' : null, text }));
  /** 열린 책의 환불 안내 하나. 읽거나 받기 전이면 전액 돌려받는 날까지 함께 말하고, 그 뒤에는 질문이나 화면 공유를 함께 산 분께만 남는다. */
  const refundLine = (o) => (o.refundBy ? fill(left(W.open.both[o.productId], o.helpRefund) || W.open.refund, { 기한: monthDay(o.refundBy) }) : left(W.open.left[o.productId], o.helpRefund));
  /** 지금 주문을 받을 수 있나. 상품표를 아직 못 받았으면 판매 쪽에 선 글(body의 data-shop)을 따르고, 그런 표시가 없으면 되는 것으로 본다. 주문을 넣기 직전에 다시 확인한다. */
  const able = () => (s.catalog ? s.catalog.plans.length > 0 && (s.catalog.bank || s.catalog.live) : doc.body.dataset.shop !== 'market');
  const onSale = () => PLANS.filter((p) => !s.catalog?.plans.length || s.catalog.plans.some((x) => x.productId === p.productId)), bothWays = () => Boolean(s.catalog?.live && s.catalog?.bank);
  const move = (node, frames, options) => node.animate(frames, still.matches ? { ...options, duration: 1, delay: 0 } : options).finished.catch(() => {});
  const say = (text) => { el.live.textContent = ''; el.live.textContent = text; };
  function clearFeedback() {
    el.copier?.clear();
    if (el.live) el.live.textContent = '';
  }
  const note = (text, button) => {
    el.reported = null;
    showOrderNotice(el, s.view, text, button);
  };
  // 오류는 화면마다 한 번만 읽는다. 같은 주문을 주기적으로 읽어도 경고와 상품표는 그대로 둔다.
  function reportFailure(error, button) {
    if (el.reported === error) return;
    note(words(error), button);
    el.reported = error;
    if (error.code === 'ORDER_OUTDATED') loadCatalog(true);
  }
  const words = (error) => {
    if (!(error instanceof StoreError) || error.kind === 'network') return W.error.network;
    if (error.kind === 'pg') return W.error.cardStop;
    if (error.kind === 'pg-init') return W.error.cardOpen;
    if (error.kind === 'repriced') return W.error.repriced;
    if (error.kind === 'changed' || error.code === 'ORDER_OUTDATED') return W.error.changed;
    return error.status === 429 ? W.error.busy : W.error.server;
  };

  /* ---------- 뼈대 ---------- */
  const pic = (kind, name) => h('picture', {}, h('source', { media: WIDE, srcset: asset(`${name}_w.webp`) }), h('img', { class: `od-at od-${kind}`, src: asset(`${name}_m.webp`), alt: '', draggable: 'false' }));
  const title = () => h('div', { class: 'od-title' }, h('i', { text: W.cover[0] }), h('b', { text: W.cover[1] }));
  function build() {
    el = { live: h('p', { class: 'od-hide', role: 'status', 'aria-live': 'polite' }), note: h('p', { class: 'od-note', id: 'od-payment-error', role: 'alert', hidden: true }) };
    el.face = h('div', { class: 'od-face' }); el.side = h('section', { class: 'od-side' }); el.pages = h('div', { class: 'od-pages' }); el.mongle = pic('mongle', 'mongle');
    el.band = h('div', { class: 'od-at od-band' }, h('div', { class: 'od-paper' }), el.face);
    el.leaf = h('div', { class: 'od-leaf' }, h('div', { class: 'od-front' }, title()), h('div', { class: 'od-back' }));
    el.cover = h('div', { class: 'od-at od-cover', 'aria-hidden': 'true' }, el.leaf);
    el.open = pic('open', 'open');
    el.shut = h('div', { class: 'od-at od-front od-shut', 'aria-hidden': 'true' }, title());
    el.scene = h('div', { class: 'od-scene' }, pic('room', 'room'), el.open, h('div', { class: 'od-dark' }), el.shut, el.cover, el.band, el.mongle, el.pages);
    el.stage = h('div', { class: 'od-stage' }, el.scene,
      h('header', { class: 'od-top' }, h('img', { src: asset('synk.svg'), alt: 'SYNK', width: '92', height: '23' }), h('button', { type: 'button', text: W.close, onclick: leave })),
      el.side, el.live);
    dialog = h('dialog', { class: 'od', 'aria-label': W.label, 'data-qa': 'order' }, el.stage);
    // iOS 15.3까지의 사파리에는 dialog가 없다. 여닫는 일만 채워 주면 나머지는 같은 길로 움직인다
    if (!dialog.showModal) {
      Object.defineProperty(dialog, 'open', { get: () => dialog.hasAttribute('open') });
      dialog.show = () => dialog.setAttribute('open', ''); dialog.close = () => dialog.removeAttribute('open');
      doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dialog.open && !s.flat && !e.isComposing) { e.preventDefault(); leave(); } });
    }
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
    dialog.addEventListener('close', () => { if (!dialog.open && doc.documentElement.classList.contains('od-lock')) leave(); });
    // 다음 장면으로 넘어가는 동안 앞 장면의 단추는 듣지 않는다. 이미 놓은 주문을 두 번 건드리지 않는다
    el.stage.addEventListener('click', (e) => { if (!s.order && !NO_ORDER.includes(s.view) && !e.target.closest('.od-top')) { e.preventDefault(); e.stopPropagation(); } }, true);
    // Tab으로 갈 자리가 더 없으면 브라우저의 단추로 나가지 않고 창의 처음으로(거꾸로면 끝으로) 돌아온다. 제목에 초점이 있을 때도 같다
    dialog.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
      const stops = [...dialog.querySelectorAll('a[href],button,input')].filter((n) => n.tabIndex >= 0 && !n.disabled && (n.type !== 'radio' || n.checked) && (n.checkVisibility?.({ visibilityProperty: true }) ?? true));
      const here = doc.activeElement, side = e.shiftKey ? 2 : 4;   // 문서에서 앞에 있나(2) 뒤에 있나(4)
      if (stops.length && !stops.some((n) => n !== here && here.compareDocumentPosition(n) & side)) { e.preventDefault(); stops[e.shiftKey ? stops.length - 1 : 0].focus(); }
    });
    el.copier = orderCopier({ dialog, anchor: el.note, h, say, size, live: el.live });
    dialog.addEventListener('input', () => el.copier.clear());
    doc.body.append(dialog);
    if (win.ResizeObserver) new win.ResizeObserver(size).observe(el.side);
    win.addEventListener('resize', size);
  }
  /** 휴대폰에서 글이 다 보이기에 모자란 높이. 열린 책은 쪽의 마지막 줄이 아래 칸에 가린 만큼, 입금 안내는 계좌와 기한이 띠지를 넘은 만큼(띠지는 높이의 일부만 따라 커진다)이다. */
  function short(room) {
    const leaf = el.pages.querySelector('.od-right'), last = leaf?.lastElementChild, slip = el.face.querySelector('.od-pay');
    if (last) return leaf.offsetTop + last.offsetTop + last.offsetHeight - room;
    if (!slip) return 0;
    const [won, account, lines] = slip.children;
    return Math.max((lines.offsetTop + lines.offsetHeight - won.offsetTop + 10 - slip.offsetHeight) * 2.5, (account.scrollWidth - account.clientWidth) * 1.3);
  }
  /* 휴대폰 글자판이 올라와도 책이 줄지 않게, 적는 동안에는 높이를 다시 재지 않는다 */
  let lastWidth = 0;
  function size() {
    if (!dialog?.open) return;
    const panel = el.side.offsetHeight, typing = touch.matches && doc.activeElement?.matches?.('input:not([type=radio])') && dialog.contains(doc.activeElement);
    // 이보다 낮은 화면에서는 밀어서 본다. 휴대폰은 아래 칸이 띠지의 칸을 덮지 않을 만큼 둔다. 넓은 화면에서는 책이 이 높이를 따라 커지며 글 칸을 좁히므로, 글이 긴 만큼은 무대만 길어진다(checkout.css의 .od-stage)
    const least = wide.matches ? 520 : Math.max(480, panel + 258), high = (px) => dialog.style.setProperty('--H', `${px}px`);
    dialog.style.setProperty('--panel', `${panel}px`);
    if (!typing || win.innerWidth !== lastWidth) {
      let now = Math.max(win.innerHeight, least); high(now);
      // 높이를 늘리면 종이도 함께 커져 몇 번 다시 잰다
      for (let i = 0; !wide.matches && i < 6; i++) { const lack = Math.ceil(short(now - panel)); if (lack <= 0) break; now += lack; high(now); }
    }
    lastWidth = win.innerWidth;
    if (s.view === 'write') el.whole?.();
  }
  const raise = (top) => { if (top && dialog.showModal) dialog.showModal(); else dialog.show(); };
  /** 모달은 늘 맨 위에 떠서, 이 쪽 위에 뜨는 결제창을 가리고 누르지도 못하게 한다. 결제하는 동안만 보통 창으로 바꾼다. */
  function modal(on) {
    if (!dialog.open || s.flat !== on) return;
    const at = doc.activeElement; s.flat = !on; dialog.style.animation = 'none'; dialog.close(); raise(on);
    if (el.stage.contains(at)) at.focus({ preventScroll: true });
  }

  /* ---------- 띠지 ---------- */
  function nameBox({ value, tail, tailEm, label, hint = '', auto, onput }) {
    const input = h('input', { class: 'od-name', 'aria-label': label, placeholder: hint, autocomplete: auto, enterkeyhint: 'next', maxlength: '20', size: '1', spellcheck: 'false', 'data-qa': 'name' }), grow = h('span', { class: 'od-grow' }, input);
    const box = h('label', { class: 'od-who' }, grow, h('em', { text: tail }));
    const fit = () => { const v = input.value; grow.dataset.v = v; box.classList.toggle('has', v !== ''); box.classList.toggle('long', units(v) > 12); box.style.setProperty('--fs', v ? nameSize(v, tailEm).toFixed(2) : '8.8'); };
    input.value = value; fit();
    input.addEventListener('input', () => { fit(); onput(input.value); });
    return { box, input, fit };
  }
  const faces = {
    write() {
      const err = h('p', { class: 'od-err', role: 'alert' });
      const who = nameBox({ value: s.name, tail: W.write.of, tailEm: 2.2, label: W.write.nameLabel, hint: W.write.name, auto: 'name', onput: (v) => { s.name = v; err.textContent = ''; hold(); ready(); } });
      const mail = h('input', { class: 'od-line', type: 'email', inputmode: 'email', placeholder: W.write.email, 'aria-label': W.write.emailLabel, autocomplete: 'email', enterkeyhint: touch.matches ? 'done' : 'go', maxlength: '254', spellcheck: 'false', 'data-qa': 'email', oninput: () => { s.email = mail.value; err.textContent = ''; el.whole(); hold(); ready(); }, onblur: () => el.whole() }), both = h('span', { class: 'od-whole', 'aria-hidden': 'true' }), line = h('span', { class: 'od-mail' }, mail, both);
      // 긴 주소는 한 줄에 들도록 글자를 줄인다. 16px보다 작아질 바에는 다 적은 뒤에 @ 앞에서 줄을 바꿔 크게 보인다
      el.whole = () => {
        const v = mail.value.trim(), cut = v.includes('@') ? v.indexOf('@') : v.length; line.classList.remove('two'); both.replaceChildren(h('span', { text: v.slice(0, cut) }), h('span', { text: v.slice(cut) }));
        const fit = (width) => 12.8 * mail.clientWidth / Math.max(1, width), one = fit(both.offsetWidth), two = fit(Math.max(...[...both.children].map((n) => n.offsetWidth)));
        line.style.setProperty('--fit', `${one.toFixed(2)}px`); line.style.setProperty('--two', `${Math.max(10.5, Math.min(18, mail.offsetHeight / 3.1, two)).toFixed(2)}px`); line.classList.toggle('two', one < 16);
      };
      mail.value = s.email;
      who.input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); mail.focus(); } });
      // 휴대폰에서는 글자판에 가려진 환불 기준을 보고 누르시게, 「완료」가 글자판만 내린다
      mail.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); if (touch.matches) mail.blur(); else order(); });
      el.name = who.input; el.mail = mail; el.err = err;
      return [h('form', { class: 'od-write', novalidate: true, onsubmit: (e) => { e.preventDefault(); order(); } }, who.box, line, err)];
    },
    pay() {
      const p = s.order.payment, text = h('i', { text: W.pay.copyShort }), line = (label, value) => h('p', {}, h('span', { text: label }), h('b', { text: value }));
      // 예금주가 사람 이름이어도 어디로 보내는지 알게 우리 이름을 곁에 둔다
      const holder = /synk|싱크/i.test(p.holder) ? p.holder : fill(W.pay.holder, { 이름: p.holder });
      return [h('div', { class: 'od-pay' }, h('b', { class: 'od-won', text: won(p.amount) }),
        h('button', { class: 'od-acct', type: 'button', 'data-qa': 'account', onclick: () => copyAccount(text) }, h('span', { text: p.bank }), h('strong', { text: p.account }), text),
        h('div', { class: 'od-slip' }, line(W.pay.to, holder), p.payerName ? line(W.pay.from, p.payerName) : null, line(W.pay.due, fill(W.pay.dueAt, { 기한: dayText(p.dueAt) }))))];
    },
    sent() {
      const p = s.order.payment, err = h('p', { class: 'od-err', role: 'alert' }), kept = s.order.receiptType && s.order.receiptType !== 'none';
      const touched = (restoring = false) => {
        if (restoring !== true) failures.forget(s.order?.orderId, s.token);
        const receipt = line ? line.value.trim() : '';
        // 저장 결과가 불분명한 상태에서 예전 이름으로 직접 되돌린 경우도 새 입력이다.
        const chosen = restoring !== true && Boolean(s.edit?.awaiting || s.edit?.chosen);
        err.textContent = '';
        s.edit = { name: who.input.value, receipt, chosen,
          changed: chosen || cleanName(who.input.value) !== (s.order.payment.payerName || '') || receipt !== '' };
        paintSave();
      };
      const who = nameBox({ value: p.payerName || '', tail: W.sent.tail, tailEm: 5.9, label: W.sent.payer, hint: W.sent.payer, auto: 'off', onput: touched });
      // 영수증은 회사 서버가 켰을 때만 묻는다(사업자등록 전에는 떼어 드릴 수 없다)
      const line = p.receipts && h('input', { class: 'od-line', inputmode: 'numeric', placeholder: kept ? W.sent.receiptKept : W.sent.receipt, 'aria-label': W.sent.receiptLabel, autocomplete: 'off', maxlength: '24', enterkeyhint: 'done', 'data-qa': 'receipt', oninput: touched });
      el.restoreEdit = (draft) => {
        who.input.value = draft.name; who.fit();
        if (line) line.value = draft.receipt;
        touched(true);
      };
      el.err = err;
      return [h('form', { class: 'od-write od-told', novalidate: true, onsubmit: (e) => { e.preventDefault(); if (s.edit?.changed) saveSent(); } }, who.box, h('div', { class: 'od-said' }, h('span', { text: fill(W.sent.at, { 금액: won(p.amount), 시각: timeText(p.sentAt) }) }), h('button', { type: 'button', text: W.sent.edit, 'data-qa': 'edit', onclick: () => { who.input.focus(); who.input.select(); } })), line, err, h('button', { class: 'od-hide', tabindex: '-1', 'aria-hidden': 'true' }))];
    },
    /** 크몽 화면은 가운데 구성이 먼저 골라져 있어, 누른 구성이 그곳에서 무슨 이름인지 크게 알려 준다. 값은 우리 상품표가 아니라 누른 단추에 적힌 판매 쪽의 값이다. */
    closed: () => [h('div', { class: 'od-pick', 'data-qa': 'pick' }, h('span', { text: W.closed.pick }), h('b', { text: MARKET.plans[s.plan] }), h('span', { text: won(root.querySelector(`[data-buy="${s.plan}"]`)?.dataset.price || PLANS.find((p) => p.productId === s.plan).price) }))],
    line: (view) => [h('p', { class: 'od-msg', text: fill(W[view].band, { 기한: s.order?.payment?.dueAt ? dayText(s.order.payment.dueAt) : '' }) })],
  };

  /* ---------- 옆 칸(휴대폰은 아래 칸) ---------- */
  const head = ([a, b], values = {}) => h('h2', { tabindex: '-1' }, fill(a, values), ' ', h('b', { text: fill(b, values) }));
  const go = (text, onclick, props = {}) => h('button', { class: 'od-go on', type: 'button', text, onclick, ...props });
  const small = (...items) => h('div', { class: 'od-small' }, items, number()), smallNo = (...items) => h('div', { class: 'od-small' }, items, number(false));   // 문의 주소가 곁에 이미 있으면 번호만
  const quiet = (text, onclick, props = {}) => h('button', { type: 'button', text, onclick, ...props });
  const mailto = () => `mailto:${W.mail}${s.order?.orderId ? `?subject=${encodeURIComponent(fill(W.orderNo, { 번호: s.order.orderId }))}` : ''}`;
  const mailLink = () => h('a', { href: mailto(), text: W.mail });
  const number = (ask = true) => (s.order?.orderId ? h('p', { class: 'od-fine' }, h('span', { text: fill(W.orderNo, { 번호: s.order.orderId }) }), ask ? h('span', {}, `${W.ask} `, mailLink()) : null) : null);
  /** 동의 문장 속의 두 이름을 새 창으로 여는 글로 바꾼다. 환불 기준은 소개 쪽의 자주 묻는 물음에 있다. 새 창이라 적던 것은 그대로 남는다. */
  function agreeLine() {
    const parts = [W.write.agree];
    for (const [name, href] of [[W.write.refundRule, doc.querySelector('#refund') ? '#refund' : '#faq'], [W.write.privacy, '/privacy/']]) {
      const [a, b] = parts.pop().split(name); parts.push(a, h('a', { href, target: '_blank', rel: 'noopener', text: name }), b);
    }
    return parts;
  }
  /** 글 속의 빈자리 하나에 글 대신 조각을 넣는다: {문의}에는 누르는 메일 주소, {메일}에는 중간에서 줄이 바뀌지 않는 가린 주소. */
  const slot = (text, mark, node) => { const [a, b] = text.split(mark); return b === undefined ? [a] : [a, node, b]; };
  const withMail = (text) => slot(text, MAIL_SLOT, mailLink()), withTo = (text, to) => slot(text, TO_SLOT, h('span', { class: 'od-nb', text: to }));
  const linkWord = () => (touch.matches && win.navigator.share ? W.link.send : W.link.copy);
  const lead = (view, order) => { const to = order.payment?.mailTo; return h('p', { class: 'od-lead' }, to ? withTo(W[view].leadMail, to) : W[view].lead); };
  /** 새로 주문하기. 돈을 보냈다고 알린 주문의 요청은 남겨 두어, 같은 내용을 또 적으면 새 주문이 아니라 그 주문이 이어진다. */
  const again = () => quiet(W.again, () => { if (s.view !== 'sent') forgetRequest(local, s.order.orderId); if (s.from) pick(s.from); blank(); });
  /** 그 구성의 주문인가. 그 구성의 단추로 들어와 창 안에서 다른 구성으로 바꾼 주문도 그렇다. */
  const pressed = (row, id) => Boolean(id) && (row.productId === id || row.from.includes(id));
  /** 주문서에서 이어 볼 앞 주문. 기다리는 주문이 먼저이고, 없으면 열린 책이다. 결제를 끝내지 않은 카드 주문은 빼 둔다.
   *  돈을 보냈다고 알린 주문은 어느 단추로든 늘 먼저 열리므로, 다른 주문이 있으면 여기서는 그리로(누른 구성의 것부터) 데려간다. */
  function earlier() {
    const rows = savedOrders(local).filter((r) => !['refunded', 'reserved'].includes(r.view) && (r.view !== 'card' || heldConfirm(local, r.orderId))), rest = rows.filter((r) => r.view !== 'sent');
    return (rest.length < rows.length && rest.find((r) => pressed(r, s.from))) || rest.find((r) => r.view !== 'open') || rest[0] || rows[0];
  }
  const helpLabel = (o) => (!o.helpBack && W.open.help[o.productId]) || W.open.helpPlain;
  const bookTerms = () => {
    const back = refundLine(s.order);
    return [s.order.mailedTo ? h('span', {}, withTo(W.open.mailed, s.order.mailedTo)) : null, back ? h('span', {}, withMail(back)) : null].filter(Boolean);
  };
  const sides = {
    write() {
      const radio = (name, value, now, onchange, ...kids) => { const input = h('input', { type: 'radio', name, value, onchange }); input.checked = now; return h('label', {}, input, h('span', {}, kids)); };
      const other = earlier(), pay = (method, text) => radio('od-how', method, s.method === method, () => { s.method = method; s.chose = true; hold(); shown(); }, text);
      const plans = h('div', { class: 'od-plans', role: 'radiogroup', 'aria-label': W.plansLabel, 'data-qa': 'plans' }, onSale().map((p) => radio('od-plan', p.productId, p.productId === s.plan, () => { pick(p.productId); address(`#buy=${s.plan}`); hold(); shown(); hop(0.4); },
        h('i', { text: W.plans[p.productId][0] }), h('b', { text: won(priceOf(p.productId)) }), h('small', { text: W.plans[p.productId][1] }))));
      el.what = h('p', { class: 'od-each od-what', 'aria-hidden': 'true' });
      el.go = h('button', { class: 'od-go', type: 'button', onclick: order, 'data-qa': 'order-go' });
      return [head(W.write.head), plans, el.what,
        bothWays() ? h('div', { class: 'od-how', role: 'radiogroup', 'aria-label': W.write.methods }, pay('card', W.write.card), pay('bank_transfer', W.write.bank)) : null,
        el.note, el.go, el.promise = h('p', { class: 'od-promise' }), h('p', { class: 'od-fine' }, agreeLine()),
        other ? small(h('span', { text: other.view === 'open' ? W.write.owned : W.write.waiting }), quiet(W.write.resume, () => resume(other.orderId, other.token), { 'data-qa': 'resume' })) : null, el.keep = h('p', { class: 'od-each od-promise od-keep', 'aria-hidden': 'true' })];
    },
    pay() {
      const copy = go(W.pay.copy, () => copyAccount(copy), { 'data-qa': 'copy' }), sent = h('button', { class: 'od-go', type: 'button', text: W.pay.sent, onclick: () => tell(sent), 'data-qa': 'sent' });
      el.copy = copy; el.sent = sent;
      return [head(W.pay.head), lead('pay', s.order), el.note, h('div', { class: 'od-two' }, copy, sent), small(quiet(linkWord(), keepAddress, { 'data-qa': 'link' }), quiet(W.pay.change, () => blank()))];
    },
    sent() {
      // 기다리는 동안 판매 쪽의 맛보기를 읽으러 간다. 그 자리가 없는 쪽에서는 링크 보관이 큰 단추다
      const taste = root.querySelector('#taste');
      el.rest = taste ? [W.sent.taste, 'taste', () => peek(taste)] : [linkWord(), 'link', keepAddress];
      el.save = go(el.rest[0], () => (s.edit?.changed ? saveSent() : el.rest[2]()), { 'data-qa': el.rest[1] });
      return [head(W.sent.head), lead('sent', s.order), h('p', { class: 'od-lead od-slow' }, withMail(W.sent.slow)), el.note, el.save, smallNo(taste ? quiet(linkWord(), keepAddress, { 'data-qa': 'link' }) : null, again())];
    },
    late() {
      const renew = go(W.late.renew, () => act(renew, () => client.renew(s.order.orderId, s.token)), { 'data-qa': 'renew' }), sent = h('button', { class: 'od-go', type: 'button', text: W.late.sent, onclick: () => tell(sent), 'data-qa': 'sent' });
      return [head(W.late.head), h('p', { class: 'od-lead', text: W.late.lead }), el.note, h('div', { class: 'od-two' }, renew, sent), small(again())];
    },
    nobank: () => [head(W.nobank.head), h('p', { class: 'od-lead', text: W.nobank.lead }), el.note, go(linkWord(), keepAddress, { 'data-qa': 'link' }), small(again())],
    card() {
      const check = go(W.card.check, () => act(check, checkCard), { 'data-qa': 'check' });
      el.check = check;
      return [head(W.card.head), h('p', { class: 'od-lead', text: W.card.lead }), el.note, check, small(heldConfirm(local, s.order.orderId) ? null : again())];
    },
    open() {
      const name = units(s.name) > 8 ? '' : s.name, href = bookLink(s.order), web = webbookLink(s.order), values = { 이름: name };   // 긴 이름은 펼친 쪽에만 크게 적는다
      const read = href ? h('a', { class: 'od-go on', href, text: W.open.read, 'data-qa': 'read' }) : null, weekly = web ? h('a', { class: `od-go${read ? '' : ' on'}`, href: web, text: W.open.weekly, 'data-qa': 'webbook' }) : null;
      return [head(name ? W.open.head : W.open.headPlain, values), h('p', { class: 'od-lead', text: W.open.lead }), el.note, read && weekly ? h('div', { class: 'od-two' }, read, weekly) : read || weekly, el.bookTerms = h('p', { class: 'od-promise' }, bookTerms()), smallNo(again())];
    },
    /** 우리가 돈을 받을 길이 없는 동안에는 크몽의 같은 책으로 잇는다. 그사이 길이 열려 주문서로 넘어가는 중이면 단추가 밖으로 데려가지 않는다. */
    closed: () => [head(W.closed.head), h('p', { class: 'od-lead', text: W.closed.lead }), el.note,
      h('a', { class: 'od-go on', href: MARKET.href, target: '_blank', rel: 'noopener noreferrer', text: W.closed.go, 'data-qa': 'market', onclick: (e) => { if (able()) e.preventDefault(); } }), h('p', { class: 'od-promise', text: W.closed.fee }), h('p', { class: 'od-fine' }, withMail(W.closed.ask))],
    offline: () => [head(W.offline.head), h('p', { class: 'od-lead', text: s.failed }), go(W.retry, retry, { 'data-qa': 'retry' })],
    load: () => [head(W.load.head)],
    line: (view) => [head(W[view].head), h('p', { class: 'od-lead', text: W[view].lead }), el.note, ['reserved', 'refunded'].includes(view) ? go(W.again, () => again().click()) : h('a', { class: 'od-go on', href: `mailto:${W.mail}`, text: W.mail }), small()],
  };

  /* ---------- 펼친 두 쪽 ---------- */
  function pages() {
    const o = s.order, name = s.name, files = o.files;
    const row = (tag, props, label, value, use) => h(tag, { class: 'od-row', ...props }, h('span', {}, label, use ? h('small', { text: use }) : null), value ? h('i', { text: value }) : null);
    const file = (kind, label, use) => (files?.[kind] ? row('a', { href: downloadHref(client.base, kind, o.downloads?.[kind]), download: files[kind].fileName, rel: 'noopener', 'data-qa': kind, onclick: took }, label, fileSize(files[kind].size), use) : null);
    const code = o.accessCode ? row('button', { type: 'button', 'data-qa': 'code', onclick: (e) => el.copier.copy(o.accessCode, W.open.code, { node: e.currentTarget.querySelector('i'), copied: W.open.copied }) }, W.open.code, o.accessCode, W.open.codeUse) : null;
    const help = el.help = row('a', { href: mailto(), 'data-qa': 'help' }, helpLabel(o), '', W.mail);   // 오른쪽 아래에는 몽글이 앉아 있어 주소를 왼쪽에 둔다
    const whose = name ? fill(W.open.name, { 이름: name }) : W.open.namePlain;
    const own = h('div', { class: 'od-own', style: `--fs:${ownSize(whose).toFixed(2)}` }, h('h3', { text: whose }), h('p', { text: fill(W.open.until, { 날짜: dateText(o.updatesUntil).replaceAll(' ', '\u00a0') }) }));
    el.pages.replaceChildren(h('div', { class: 'od-at od-left' }, own.cloneNode(true)), h('div', { class: 'od-at od-right' }, own,
      h('div', { class: 'od-rows' }, file('pdf', W.open.pdf, W.open.pdfUse), file('kit', W.open.kit, W.open.kitUse), code, help), files ? null : h('p', { class: 'od-later', text: W.open.filesLater })));
    el.pages.firstChild.setAttribute('aria-hidden', 'true');
  }

  /* ---------- 그리기 ---------- */
  const lineView = (view) => !faces[view];
  function shown() {
    if (s.view !== 'write') return;
    const sale = onSale().map((p) => p.productId), mine = leftNow(), lefts = layers(sale.map(leftOf), mine);
    el.what.replaceChildren(...layers(sale.map((id) => W.plans[id][1]), W.plans[s.plan][1]));
    const card = s.method === 'card';
    el.go.textContent = s.busy ? W.write.busy : fill(card ? W.write.goCard : W.write.go, { 금액: won(priceOf(s.plan)) });
    el.promise.replaceChildren(...[card ? W.write.onceCard : W.write.once, W.write.id, W.write.refund].map((text) => h('span', { text })), ...(mine ? [h('span', { class: 'od-each' }, lefts)] : []));
    el.keep.replaceChildren(...(mine ? [] : lefts));   // 그 줄이 없는 구성에서는 맨 아래에 그만큼을 비워 둔다
    ready();
  }
  const ready = () => { const ok = s.view !== 'write' || !missing(s); dialog.toggleAttribute('data-ok', ok); if (s.view === 'write') el.go?.classList.toggle('on', ok); };
  function paintSide() { el.side.replaceChildren(...(sides[s.view] || sides.line)(s.view).flat().filter(Boolean)); s.drawn = shape(); shown(); size(); }
  function paint(view) {
    for (const part of [el.side, el.scene]) part.removeAttribute('inert');
    clearFeedback();
    el.restoreEdit = null;
    s.view = view; dialog.dataset.view = view; s.edit = null; note(); if (landed === job) s.busy = false;   // 답이 와서 그린 장면의 단추는 움직임이 끝나기 전에도 눌린다
    // 보이지 않는 장면의 조각은 비운다. 남겨 두면 Tab이 앞에 본 책의 파일로 간다
    el.face.replaceChildren(...(view === 'open' ? [] : lineView(view) ? faces.line(view) : faces[view]())); el.pages.replaceChildren(); if (view === 'open') pages();
    paintSide(); if (s.busy || watchingPayment()) setOrderWait(el.side, view, true);
    if (view === 'sent' && watchingPayment()) lockFields(true);
    ready();
  }
  /** 다시 그려도 초점은 있던 자리에 둔다. */
  function holding(work) {
    const a = doc.activeElement, inside = el.stage.contains(a), same = a?.dataset?.qa ? `[data-qa="${a.dataset.qa}"]` : a?.type === 'radio' ? `[name="${a.name}"][value="${a.value}"]` : 'h2';
    work(); if (inside && !a.isConnected) (el.stage.querySelector(same) || el.side.querySelector('h2'))?.focus({ preventScroll: true });
  }
  /** 주문서의 칸을 정하는 값(파는 구성과 값, 결제 방법). 상품표를 새로 받아 이것이 달라졌을 때만 다시 그린다. */
  const shape = () => JSON.stringify([onSale().map((p) => priceOf(p.productId)), bothWays()]);
  const fresh = () => { if (s.view === 'write' && s.drawn !== shape()) holding(paintSide); else shown(); };
  const hop = (power = 1) => { const f = (x, y) => ({ transform: `scale(${1 + x * power},${1 + y * power})` }); return move(el.mongle.lastChild, [{ transform: 'none' }, f(-0.018, 0.055), f(0.004, 0), f(-0.006, 0.018), { transform: 'none' }], { duration: 560, easing: 'ease-out' }); };
  /** 아래 칸의 높이가 바뀌면 책의 크기도 바뀐다. 한 번에 튀지 않게 앞 크기에서 이어 준다. */
  function steady(work) {
    const book = el.shut.getBoundingClientRect(); work(); const next = el.shut.getBoundingClientRect(), k = book.width / next.width;
    if (wide.matches || !Number.isFinite(k) || Math.abs(book.width - next.width) + Math.abs(book.top - next.top) < 2) return;
    move(el.scene, [{ transformOrigin: '0 0', transform: `translate(${book.left - next.left * k}px,${book.top - next.top * k}px) scale(${k})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 440, easing: 'cubic-bezier(.3,.6,.2,1)' });
  }
  /** 장면을 바꾼다. 앞의 움직임이 끝난 뒤에 이어지고, 그사이 닫았거나 다른 주문을 열었으면 그리지 않는다. next를 주면 차례가 왔을 때와 그리기 직전에 물어보고, 이미 그 장면이면 적던 칸을 그대로 둔다. */
  function to(view, { quick = false, next = null } = {}) {
    if (quick || !dialog.open) { paint(view); return Promise.resolve(); }
    // 앞 주문의 띠지가 사라지는 동안에도 창 닫기는 남겨 둔다. 새 장면은 그리는 즉시 쓸 수 있다.
    if (!next && view !== s.view) {
      for (const part of [el.side, el.scene]) part.setAttribute('inert', '');
      setOrderWait(el.side, s.view, true);
    }
    const mine = turn, gone = () => mine !== turn, there = () => { if (next) view = next(); return next && view === s.view; };
    moving = moving.catch(() => {}).then(async () => {
      if (gone()) return;
      if (there()) { fresh(); return; }
      if (view === 'open') { await unfold(gone); return; }
      if (s.view === 'open') { await move(el.stage, [{ opacity: 1 }, { opacity: 0 }], { duration: 180 }); if (gone()) return; paint(view); await move(el.stage, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); return; }
      hop();
      await move(el.band, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(26%)', opacity: 0 }], { duration: 200, easing: 'ease-in' }); if (gone()) return;
      const why = next && s.view === 'closed' ? el.note.textContent : '';   // 결제를 멈추고 돌아온 까닭은 주문서로 바뀌어도 남긴다
      if (there()) fresh(); else steady(() => { paint(view); note(why); });
      await move(el.band, [{ transform: 'translateX(-22%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    return moving;
  }
  /** 띠지가 내려가고 표지가 넘어가 책이 펼쳐진다. */
  async function unfold(gone) {
    hop();
    await move(el.band, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(34%)', opacity: 0 }], { duration: 340, easing: 'ease-in' }); if (gone()) return;
    dialog.dataset.turning = '1'; steady(() => paint('open'));
    const u = el.cover.offsetWidth / (wide.matches ? 528 : 762), ease = 'cubic-bezier(.45,.05,.3,1)';
    move(el.open.lastChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: 120, fill: 'backwards' });
    move(el.cover, [{ transform: 'none' }, { transform: `translateX(${(wide.matches ? 283 : 13) * u}px)` }], { duration: 1050, easing: ease });
    await move(el.leaf, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(-178deg)' }], { duration: 1050, easing: ease });
    delete dialog.dataset.turning; if (gone()) return;
    await Promise.all([move(el.pages, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }), move(el.side, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 })]); if (gone()) return;
  }
  const focusHead = () => el.side.querySelector('h2')?.focus({ preventScroll: true });
  /** 주문서면 적을 칸으로 간다. 휴대폰에서는 글자판이 갑자기 올라오지 않게 제목으로 간다. */
  const aim = () => { if (s.view === 'write' && !touch.matches) (s.name ? el.mail : el.name).focus({ preventScroll: true }); else focusHead(); };

  /* ---------- 하는 일 ---------- */
  /** 답을 기다리는 동안에는 적는 칸과 고르는 칸을 잠근다. 그사이 고친 글이 늦게 온 답에 덮이지 않고, 주문한 구성과 화면이 고른 구성이 어긋나지 않는다. */
  function lockFields(on) {
    for (const n of el.stage.querySelectorAll('input:not(.od-manual)')) { if (n.type === 'radio') n.disabled = on; else n.readOnly = on; }
    if (s.view === 'sent') {
      const edit = el.face.querySelector('[data-qa="edit"]');
      if (edit) { markWaiting(edit, on); edit.textContent = on ? W.load.band : W.sent.edit; }
    }
  }
  const busy = (on, pressed) => {
    s.busy = on;
    if (on && s.view === 'late') setOrderWait(el.side, s.view, true, pressed);
    if (!on && !watchingPayment() && !el.side.hasAttribute('inert')) setOrderWait(el.side, s.view, false);
    lockFields(on || (s.view === 'sent' && watchingPayment()));
  };
  const uncertain = error => error?.kind === 'network' ||
    (error?.kind === 'server' && !(error.status >= 400 && error.status < 500));
  function trackSave(request) {
    if (request.action === 'save' && s.edit?.changed && uncertain(request.error)) {
      // 번호를 함께 보냈다면 이름이 같아도 번호까지 저장됐는지는 알 수 없다.
      s.edit.awaiting = { nameOnly: request.nameOnly };
    }
  }
  /** 일 하나를 시키고 답을 그린다. 그사이 창을 닫았거나 다른 주문으로 옮겼으면 그 주문의 줄만 고쳐 적고 화면은 건드리지 않는다. */
  async function act(button, work, nameOnly = '') {
    if (s.busy || watchingPayment() || el.side.hasAttribute('inert') || button?.isConnected === false) return null;
    const transfer = s.view === 'pay' || s.view === 'late' || s.view === 'sent';
    // 같은 주문서를 다시 제출하면 진행 중인 주문이 돌아올 수도 있다.
    const outstanding = s.view === 'write' ? [...payments] : [];
    let pending;
    el.copier.clear();
    const mine = (job += 1), here = turn; busy(true, button); note(); button?.setAttribute('aria-busy', 'true');
    try {
      const result = work();
      if (transfer) {
        pending = { orderId: s.order.orderId, token: s.token, action: s.view === 'sent' ? 'save' : button?.dataset?.qa, nameOnly, draft: s.edit };
        failures.forget(pending.orderId, pending.token);
        pending.done = Promise.resolve(result).catch(error => {
          pending.error = error;
          if (!failures.denied(pending.orderId, pending.token, error, payments)) failures.keep(pending);
          return null;
        });
        payments.add(pending);
      }
      const order = await result;
      if (here !== turn) { if (order?.orderId) remember(order); return null; }
      if (order?.orderId) {
        landed = mine;
        await applyReturned(order, pendingForOrder(outstanding, order.orderId, s.token), here);
      }
      return order;
    } catch (error) {
      if (here !== turn) return null;
      landed = mine;
      if (pending && uncertain(error)) {
        // 전송 뒤 응답만 끊겼을 수 있다. 저장을 반복하기 전에 현재 주문을 한 번 읽는다.
        let latest;
        try { latest = await readOrder(pending.orderId, pending.token); }
        catch (readError) {
          if (here === turn) await offlineAfterTransfer(pending, { error: readError }, here);
          return null;
        }
        if (here !== turn) return null;
        await apply(latest);
        if (here !== turn) return null;
        if (returnedChangeVisible(pending, latest)) return latest;
        if (!returnsTo(pending, s.view)) return null;
        trackSave(pending);
      }
      if (error.code === 'INVALID_EMAIL' && s.view === 'write') complain('email');
      else if (error.status === 402) await declined();
      else reportFailure(error, button);
      return null;
    } finally {
      if (pending) payments.delete(pending);
      if (job === mine) { busy(false); el.check?.removeAttribute('aria-busy'); }
      button?.removeAttribute('aria-busy');
      if (dialog.open) { if (pending && !s.busy && s.view === 'sent' && s.edit?.changed) paintSave(); fresh(); wait(); }
    }
  }
  /** 모자라거나 틀린 칸으로 데려간다. */
  function complain(need) {
    el.err.textContent = need === 'name' ? W.write.needName : W.write.needEmail; (need === 'name' ? el.name : el.mail).focus();
    move(el.band, [{ transform: 'none' }, { transform: 'translateX(-1.4%)' }, { transform: 'translateX(1%)' }, { transform: 'none' }], { duration: 260 });
  }
  /** 적은 내용이 방금 받은 상품표와 어긋나면 멈춘다. 책값만 바뀌어도 돌려받는 금액이 달라지므로 그 글까지 견준다. 상품표를 못 받았으면 그대로 넣고 서버의 답을 따른다. */
  function recheck({ productId, method }, price, back) {
    const plan = s.catalog?.plans.find((p) => p.productId === productId); if (!s.catalog) return;
    if (!plan || !(method === 'card' ? s.catalog.live : s.catalog.bank)) throw new StoreError('changed');
    if (plan.price !== price || leftOf(productId) !== back) throw new StoreError('repriced');
  }
  async function order() {
    if (s.busy || s.view !== 'write' || el.side.hasAttribute('inert')) return;
    const need = missing(s);
    if (need) { complain(need); return; }
    const price = priceOf(s.plan), back = leftNow(), fields = { productId: s.plan, method: s.method, name: cleanName(s.name), email: s.email.trim() }, from = s.from, here = turn;
    el.go.textContent = W.write.busy;
    await act(el.go, async () => {
      // 주문서를 열어 둔 사이에 값이 바뀌었거나 주문을 닫았을 수 있어, 넣기 직전에 상품표를 다시 본다
      await Promise.race([loadCatalog(true), pause(4000)]); if (here !== turn) return null;
      if (!able()) { await to('closed'); return null; }
      recheck(fields, price, back);
      const ask = requestIdFor(local, fields);
      // 공개후보.mjs가 주문을 받은 뒤 이 한 곳에만 유입 측정을 잇는다.
      const { made, priorOrders } = await submitOrder(savedOrders(local), async () => {
        const made = await client.create(orderBody(fields, ask));
  void snsCapture1219.order(made.order);
        return made;
      });
      const got = made.order, orderId = got?.orderId || '', token = made.receiptToken;
      if (!ORDER_ID.test(orderId)) throw new StoreError('server');
      // 그 순간 계좌를 걷어 예약으로만 받은 주문이다. 보낼 계좌가 없으니 판매 쪽에도 알리고, 카드도 안 되면 크몽으로 잇는다
      if (viewOf(got) === 'reserved') {
        forgetRequest(local, ask); s.catalog = { plans: [], ...s.catalog, bank: false }; catalogAt = 0; heed();
        if (able()) throw new StoreError('changed');
        if (here === turn) await to('closed'); return null;
      }
      if (viewOf(got) !== 'open' && got.amount !== price) { forgetRequest(local, ask); loadCatalog(true); throw new StoreError('repriced'); }
      tieRequest(local, ask, orderId);
      const name = got.name || fields.name; keepOrder(local, { orderId, token, productId: got.productId, view: viewOf(got), name, from }, { promote: here === turn, priorOrders });
      if (here !== turn) return null;
      s.token = token; s.name = name;
      if (got.payment?.mode !== 'pg_live') return got;
      let paid = heldConfirm(local, orderId);   // 돈은 이미 나갔고 확인만 밀린 주문이면 결제창을 다시 열지 않는다
      if (!paid) {
        hold(); s.paying = orderId; modal(false);
        try { paid = await openPayment(got, { email: fields.email, page: win.location.href, price }); }
        catch (error) { s.paying = ''; dropOrder(local, orderId); throw error; }   // 돈이 나가지 않았으니 다음에는 주문서부터 나온다
        finally { if (here === turn) modal(true); }
        if (!paid) return null;   // 결제 쪽으로 넘어가는 중이다
        s.paying = ''; keepConfirm(local, orderId, paid);
      }
      // 결제가 끝났다. 확인할 값을 남겼으니 장면을 옮긴 뒤에 묻는다. 여기서 끊겨도 결제창을 다시 열지 않는다
      if (here === turn) { s.order = got; mark(orderId); await to('card'); el.check?.setAttribute('aria-busy', 'true'); }
      return confirmCard(orderId, paid, token);
    });
  }
  async function confirmCard(orderId, body, token = s.token) {
    let order = null;
    try { order = await client.confirm(orderId, { ...body, receiptToken: token }); }
    catch (error) { if (error.status === 402) { dropConfirm(local, orderId); dropOrder(local, orderId); } throw error; }   // 거절된 승인은 다시 물어도 같다
    dropConfirm(local, orderId);
    // 확인한 답에는 파일과 환불 기한이 없어 한 번 더 읽는다. 못 읽으면 확인한 답으로 연다
    const whole = await readOrder(orderId, token).catch(() => null);
    return whole?.status === order.status ? whole : order;
  }
  function checkCard() { const body = heldConfirm(local, s.order.orderId); return body ? confirmCard(s.order.orderId, body) : readOrder(s.order.orderId, s.token); }
  /** 카드 승인이 거절됐다. 적던 주문서로 돌려보내 다른 카드나 계좌로 다시 하게 한다. 내용이 같으면 서버에는 같은 주문으로 남는다. */
  async function declined() { await blank(); note(W.error.cardFail); }
  const tell = (button) => act(button, () => client.sent(s.order.orderId, s.token));
  /** 띠지를 고치는 동안에는 큰 단추가 「저장」이 된다. */
  function paintSave() {
    if (s.view !== 'sent') return;
    el.save.textContent = s.edit?.changed ? W.sent.save : el.rest[0];
    el.save.dataset.qa = s.edit?.changed ? 'save' : el.rest[1];
    markWaiting(el.save, Boolean(s.edit?.changed && saveBusy()));
  }
  async function saveSent() {
    if (s.view !== 'sent' || saveBusy()) return;
    const receipt = receiptOf(s.edit.receipt), payerName = cleanName(s.edit.name);
    if (!payerName) { el.err.textContent = W.write.needName; el.face.querySelector('.od-name').focus(); return; }
    if (receipt === false) { el.err.textContent = W.sent.badReceipt; return; }
    const saved = await act(el.save, () => client.sent(s.order.orderId, s.token, { payerName, ...(receipt || {}) }), receipt ? '' : payerName);
    if (!saved || s.view !== 'sent') return;
    holding(() => paint('sent')); say(W.sent.saved);
    const savedButton = el.save;
    savedButton.textContent = W.sent.saved;
    setTimeout(() => {
      if (el.save === savedButton && !s.busy && !s.edit?.changed) paintSave();
    }, 1800);
  }
  function copyAccount(node) {
    if (!s.order?.payment?.account) return;
    return el.copier.copy(s.order.payment.account, W.pay.copy, { node, copied: W.pay.copied, done: () => {
      hop(0.5);
      if (el.sent && s.view === 'pay') { el.copy.classList.remove('on'); el.sent.classList.add('on'); }
    } });
  }
  function keepAddress() {
    if (!s.order) return;
    return el.copier.copy(orderLink(win.location.href, s.order.orderId, s.token), W.link.copy, { share: touch.matches });
  }
  /** 주문 화면을 닫고 판매 쪽의 맛보기로 간다. 구매 단추를 다시 누르면 이 주문으로 돌아온다. */
  function peek(node) {
    const show = () => setTimeout(() => node.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }), 60);
    // 뒤로 가기로 닫히면 브라우저가 보던 자리를 되돌리므로 그 뒤에 옮긴다
    if (s.pushed) win.addEventListener('popstate', show, { once: true }); else show();
    leave();
  }

  /* ---------- 주문 불러오기와 기다리기 ---------- */
  /** 지금 화면이 아닌 주문의 답은 이 브라우저의 줄에만 적는다. */
  function remember(order) { const row = savedOrders(local).find((r) => r.orderId === order.orderId); if (row) keepOrder(local, { ...row, view: viewOf(order) }, { promote: false }); }
  /** 이 탭에서 적던 것. 새로고침하거나 결제창에 다녀와도 남는다. */
  const hold = () => keepForm(session, { name: s.name, email: s.email, plan: s.plan, from: s.from, method: s.method, chose: s.chose });
  /** 적던 이름이 먼저다. 앞 주문을 이어 보고 와도 그 주문의 이름으로 바뀌지 않는다. */
  function recall() { const form = heldForm(session) || {}; s.name = form.name || s.name; s.email ||= form.email || ''; if (!s.chose && form.chose) { s.chose = true; s.method = form.method; } }
  /** 고른 구성과 결제 방법을 지금 파는 것에 맞춘다. 누른 구성을 잠깐 팔지 않으면 다른 것을 골라 두되 누른 것을 적어 둔다. 그것을 다시 팔거나, 주문을 받지 않아 크몽으로 이을 때는 누른 것으로 돌아간다. */
  function fit() {
    if (!s.catalog) return;
    const { plans, bank, live } = s.catalog, sold = (id) => plans.some((p) => p.productId === id), taking = able();
    if (s.meant && (!taking || sold(s.meant))) pick(s.meant);
    if (!taking) return;
    if (!sold(s.plan)) { s.meant ||= s.plan; s.plan = plans[0].productId; }
    if (!bank) s.method = 'card'; else if (!live) s.method = 'bank_transfer'; else if (!s.chose) s.method = 'card';   // 카드가 되면 바로 열리는 카드를 먼저 골라 둔다
  }
  /** 이 쪽의 주소에 # 뒤만 바꿔 단다. 예전 영수증 주소의 번호와 열쇠는 물음표 뒤에서도 걷는다. */
  function place(hash) { const q = new URLSearchParams(win.location.search); q.delete('orderId'); q.delete('token'); const rest = q.toString(); return `${win.location.pathname}${rest ? `?${rest}` : ''}${hash}`; }
  /** 처음 누른 단추와 주문서를 적는 중인지를 방문 기록에 함께 적는다. 새로고침해도 적던 주문서나 보던 주문이 그대로 나오고, 누른 구성으로 갈 길도 남는다. */
  const address = (hash) => win.history.replaceState({ ...win.history.state, from: s.from, writing: hash.startsWith('#buy=') }, '', place(hash));
  const mark = (orderId, token = s.token) => address(tokenOf(kept, orderId) || !token ? `#order=${orderId}` : `#order=${orderId}&token=${token}`);   // 열쇠는 저장소가 모두 막힌 창에서만 주소에 둔다
  /** 빈 주문서로 간다. 받을 길이 없는 동안이면 크몽의 같은 책으로 잇는다. */
  async function blank({ quick = false } = {}) {
    clearFeedback();
    const here = (turn += 1); s.order = null; s.token = ''; recall(); fit(); address(`#buy=${s.plan}`);
    await to(able() ? 'write' : 'closed', { quick }); if (here !== turn) return;
    if (doc.activeElement?.tagName !== 'INPUT') aim();   // 띠지가 자리 잡는 사이에 먼저 누르신 칸이 있으면 그대로 둔다
    loadCatalog(!able());
  }
  /** 주문에서 화면에 보이는 값. 내려받기 표는 물을 때마다 새로 나와서 뺀다. */
  const seen = (o) => JSON.stringify([o.orderId, o.productId, o.name, o.payment, o.files, o.accessCode, o.readUrl, o.webbookUrl, o.linkedToAccount, o.updatesUntil, o.receiptType]);
  async function apply(order, { quick = false, promote = true } = {}) {
    const here = turn, before = s.order ? seen(s.order) : '', previous = s.order, view = viewOf(order); s.order = order; s.name = order.name || s.name;
    // 15초마다 보는 주문이, 방금 새로 받은 주문보다 앞에 오지 않게 한다.
    keepOrder(local, { orderId: order.orderId, token: s.token, productId: order.productId, view, name: s.name },
      { promote: promote && previous?.orderId !== order.orderId });
    mark(order.orderId);
    const failed = failures.get(order.orderId, s.token);
    if (failed && (!returnsTo(failed, view) || returnedChangeVisible(failed, order))) failures.forget(order.orderId, s.token);
    if (known(order.productId)) pick(order.productId);
    if (view === 'open' || view === 'refunded') { forgetRequest(local, order.orderId); if (heldConfirm(local, order.orderId)) dropConfirm(local, order.orderId); }   // 끝난 주문이다. 같은 내용을 다시 적으면 새 주문이 된다
    // 전송 직후 조회에는 옛 값이, 그 다음 조회에는 새 값이 보일 수 있다.
    // 고객이 더 고치면 편집 기록이 바뀌므로 그때에는 칸과 안내를 모두 지킨다.
    const requestedName = s.edit?.awaiting?.nameOnly;
    if (view === 'sent' && previous?.orderId === order.orderId && requestedName &&
        order.payment.payerName === requestedName) { s.edit = null; note(); }
    if (view !== s.view) el.copier.clear();
    if (view !== s.view || quick) {
      await to(view, { quick });
      // 누른 단추가 초점을 받지 않는 기기도 있다. 새 장면에서 이미 복사하거나 자리를 고른 손님은 그대로 둔다.
      if (here === turn && view === s.view && !el.copier.touched) {
        finishOrderScene(el.stage, el.side.querySelector('h2'), view, quick, say);
      }
    } else if (seen(order) !== before) { if (!s.edit?.changed) holding(() => steady(() => paint(view))); }   // 이름을 고치는 중이면 다 고친 뒤에 그린다
    else {
      // 메일 발송과 환불 안내가 늦게 도착해도 같은 주문에서 선택한 칸과 문의 링크의 초점을 지킨다.
      if (view === 'open' && ['mailedTo', 'refundBy', 'helpRefund', 'helpBack'].some((key) => previous?.[key] !== order[key])) {
        const onMail = el.bookTerms.contains(doc.activeElement);
        el.bookTerms.replaceChildren(...bookTerms());
        if (onMail) (el.bookTerms.querySelector('a') || el.side.querySelector('h2'))?.focus({ preventScroll: true });
        if (previous?.helpBack !== order.helpBack) el.help.querySelector('span').replaceChildren(helpLabel(order), h('small', { text: W.mail }));
        size();
      }
      if (order.downloads) for (const kind of ['pdf', 'kit']) el.pages.querySelector(`[data-qa="${kind}"]`)?.setAttribute('href', downloadHref(client.base, kind, order.downloads[kind]));
    }
    if (here === turn) wait();
  }
  function wait() {
    clearTimeout(timer);
    if (!dialog?.open || !s.order || !(waits(s.view) || s.order.sending || s.order.refundBy || s.order.helpRefund)) return;
    timer = setTimeout(look, s.polls++ < SLOW_AFTER ? (s.order.sending ? POLL / 3 : POLL) : POLL_SLOW);
  }
  /** 책이 열린 뒤에도 돌려받으실 돈이 남아 있으면 보고 계신 동안 주문을 다시 본다. 읽거나 받거나 그 값을 돌려받으시면 안내가 저절로 바뀐다. 받기를 누르면 곧바로 보기 시작하고, 받는 중(sending)이면 그만두실 수도 있어 더 자주 본다. */
  function took() { s.polls = 0; clearTimeout(timer); timer = setTimeout(look, 2000); }
  async function look() {
    clearTimeout(timer);
    if (!dialog?.open || !s.order || doc.hidden || s.busy || watchingPayment() || el.side.hasAttribute('inert')) { wait(); return; }
    const here = turn, mine = (job += 1), late = () => here !== turn || mine !== job, card = s.view === 'card';   // 결제는 끝났는데 확인만 못 했으면 묻는 김에 확인도 다시 한다
    try {
      const order = await (card ? checkCard() : readOrder(s.order.orderId, s.token));
      if (late()) remember(order);
      else await applyReturned(order, null, here);
    }
    catch (error) { if (late()) return; if (card && error.status === 402) await declined(); else wait(); }
  }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden && dialog?.open && s.order && (waits(s.view) || s.view === 'open')) look(); });
  async function applyReturned(order, pending, here, options) {
    if (pending && returnsTo(pending, viewOf(order))) watching = here;
    await apply(order, options);
    if (pending && watching === here && here === turn) void afterPayment(pending, here);
    else if (!pending && here === turn) restoreTransfer(failures.get(order.orderId, s.token), order);
  }
  function restoreTransfer(pending, order) {
    if (pending?.denied || !pending?.error || !recheckReturnedOrder(pending, order, s) || returnedChangeVisible(pending, order)) return;
    if (pending.action === 'save' && pending.draft) {
      el.restoreEdit?.(pending.draft);
      trackSave(pending);
    }
    reportFailure(pending.error, el.side.querySelector(`[data-qa="${pending.action}"]`));
  }
  async function offlineAfterTransfer(pending, update, here) {
    clearTimeout(timer);
    const confirmed = update.result && viewOf(update.result) === 'sent';
    s.failed = (confirmed ? W.sent.head.join(' ') + '. ' : '') + words(update.error);
    s.wanted = [pending.orderId, pending.token]; s.order = null;
    await to('offline');
    if (here === turn) focusHead();
  }
  // 먼저 열어 둔 주문 조회가 입금 알림보다 늦게 돌아와도 현재 장면에서 한 번만 갱신한다.
  async function afterPayment(pending, here) {
    const current = order => here === turn && dialog.open && recheckReturnedOrder(pending, order, s);
    try {
      const update = await readAfterTransfer(pending, current, (id, key) => readOrder(id, key));
      if (!update || !current(update.order || pending)) return;
      if (update.order) {
        await apply(update.order);
        if (here === turn) restoreTransfer(pending, update.order);
        return;
      }
      await offlineAfterTransfer(pending, update, here);
    } finally {
      if (watching === here) watching = -1;
      if (here === turn && !s.busy && !el.side.hasAttribute('inert')) {
        setOrderWait(el.side, s.view, false);
        if (s.view === 'sent') { lockFields(false); if (s.edit?.changed) paintSave(); }
      }
    }
  }
  /** buying은 판매 쪽의 단추로 들어왔다는 뜻이다. 결제창을 열었다가 그만둔 카드 주문이면 적던 주문서를 보인다. */
  async function resume(orderId, token, { quick = false, buying = false, reconnecting = false } = {}) {
    el.copier.clear();
    const here = (turn += 1), rows = savedOrders(local), row = rows.find((r) => r.orderId === orderId), key = token || row?.token || '';
    const focusReload = () => { if (!reconnecting || !el.stage.contains(doc.activeElement)) focusHead(); };
    const pending = pendingForOrder(payments, orderId, key);
    s.token = key; s.name = row?.name || ''; s.order = null; s.polls = 0;
    await to(key ? 'load' : 'lost', { quick }); if (here !== turn) return;
    focusReload(); if (!key) return;
    try {
      const order = await readOrder(orderId, key);
      if (here !== turn) { remember(order); return; }
      if (buying && viewOf(order) === 'card' && !heldConfirm(local, orderId)) { if (known(order.productId)) pick(order.productId); await blank({ quick }); return; }
      s.name ||= order.payment?.payerName || '';
      const promote = promoteAfterRead(rows, savedOrders(local), reconnecting);
      await applyReturned(order, pending, here, { quick: viewOf(order) === 'open', promote });
    } catch (error) {
      if (here !== turn) return;
      if (error.status === 403 || error.status === 404) {
        const own = tokenOf(local, orderId);   // 열쇠가 틀린 주소로 들어왔어도 이 브라우저에 맞는 열쇠가 있으면 그것으로 연다
        if (own && own !== key) { await resume(orderId, own, { quick, buying, reconnecting }); return; }
        failures.forget(orderId, key);
        dropOrder(local, orderId); await to('lost'); if (here === turn) focusReload(); return;
      }
      s.failed = words(error); s.wanted = [orderId, token]; await to('offline', { quick }); if (here === turn) focusReload();
    }
  }
  const retry = () => resume(...s.wanted, { reconnecting: true });
  win.addEventListener('online', () => { if (dialog?.open && s.view === 'offline') retry(); });
  /** 판매 쪽에도 우리가 주문을 받는지 알린다. 사는 순서와 결제, 환불을 묻는 답이 그에 맞춰 바뀐다(src/ko/page.mjs의 STORE). */
  const tellStore = () => root.dispatchEvent(new win.CustomEvent('synk-book-store', { detail: { open: able() } }));
  /** 주문서와 크몽 안내 가운데 지금 상품표에 맞는 장면. 다른 장면이거나 주문을 넣는 중이면 그대로 둔다. */
  const proper = () => (s.busy || !['write', 'closed'].includes(s.view) ? s.view : able() ? 'write' : 'closed');
  /** 상품표가 달라지면 고른 것, 판매 쪽의 글, 열려 있는 장면을 함께 맞춘다. 장면이 넘어가는 사이에 답이 또 와도 마지막 상품표를 따른다. */
  async function heed() {
    fit(); tellStore(); if (!dialog?.open || s.busy) return;
    const here = turn, was = s.view; await to('', { next: proper });
    if (here === turn && s.view !== was && !el.stage.contains(doc.activeElement)) aim();
  }
  async function loadCatalog(force = false) {
    if (!force && s.catalog && Date.now() - catalogAt < 300000) return;
    const mine = (asked += 1); let got = null;
    try { got = await client.catalog(); } catch { return; }   // 값은 아는 대로 보이고, 주문을 넣기 직전에 다시 받는다
    if (mine < heard) return;
    heard = mine; s.catalog = { ...got, live: got.live && firm }; catalogAt = Date.now();   // 아무것도 남길 수 없는 창은 결제 쪽에서 돌아와 책을 열 수 없다. 이 화면 안에서 끝나는 계좌로만 받는다
    await heed();
  }

  /* ---------- 열고 닫기 ---------- */
  function show() {
    if (!dialog) build();
    if (dialog.open) return;
    s.flat = false; s.back = doc.activeElement; raise(true);
    doc.documentElement.classList.add('od-lock'); size();
  }
  function hide() {
    clearFeedback();
    turn += 1; job += 1; s.busy = false; clearTimeout(timer); doc.documentElement.classList.remove('od-lock');
    if (dialog?.open) {
      for (const a of dialog.getAnimations?.({ subtree: true }) || []) { try { a.finish(); } catch { /* 끝이 없는 움직임 */ } }
      delete dialog.dataset.turning; dialog.style.animation = '';
      dialog.close(); if (!dialog.showModal) s.back?.focus?.({ preventScroll: true });   // 진짜 dialog는 스스로 돌려놓는다
    }
    s.pushed = false;
  }
  function leave() {
    if (!doc.documentElement.classList.contains('od-lock')) return;
    if (s.pushed) { hide(); win.history.back(); return; }
    hide(); win.history.replaceState(null, '', place(''));
  }
  /** 누른 단추로 하던 주문이 있으면 잇고, 없으면 빈 주문서를 연다. 돈을 보냈다고 알린 주문은 어느 단추로 들어와도 먼저 보인다. */
  async function begin(productId) {
    const rows = savedOrders(local).filter((r) => r.view !== 'refunded'), told = rows.filter((r) => r.view === 'sent'), mine = (r) => pressed(r, productId), row = told.find(mine) || told[0] || rows.find(mine);
    s.from = productId; pick(productId); show();
    if (row) await resume(row.orderId, row.token, { quick: true, buying: true }); else await blank({ quick: true });
  }
  /** 판매 쪽 단추가 부른다. 뒤로 가기로 닫히게 주소를 한 칸 쌓는다. */
  function open(productId = PLANS[0].productId) {
    if (!known(productId)) return;
    if (!s.pushed) { win.history.pushState({ od: 1 }, '', place(`#buy=${productId}`)); s.pushed = true; }
    return begin(productId);
  }
  async function follow() {
    const link = readLink(win.location);
    if (!link || (link.legacy && root.querySelector('#checkout.sheet'))) { if (dialog?.open) hide(); return; }
    const { from = '', writing = false } = win.history.state || {};
    if (link.productId) {
      if (dialog?.open && s.view === 'write') return;
      if (!writing) { await begin(link.productId); return; }
      pick(link.productId); s.from = from; show(); await blank({ quick: true }); return;   // 적던 주문서를 새로고침했다
    }
    // 열쇠는 읽자마자 주소에서 걷는다. 이 브라우저에 이미 있는 주문이면 적어 둔 열쇠를 덮지 않는다
    if (link.token && !tokenOf(local, link.orderId)) keepOrder(local, { orderId: link.orderId, token: link.token });
    s.from = from; mark(link.orderId, link.token);
    if (dialog?.open && s.order?.orderId === link.orderId) return;
    show(); await resume(link.orderId, link.token, { quick: true });
  }
  async function returned(back) {
    const form = heldForm(session) || {};
    win.history.replaceState(null, '', win.location.pathname + `#order=${back.orderId}`);
    s.token = tokenOf(local, back.orderId); s.name = form.name || ''; s.email = form.email || ''; s.from = form.from || ''; if (known(form.plan)) pick(form.plan); s.method = 'card'; turn += 1; show();
    if (back.stopped) { dropOrder(local, back.orderId); await blank({ quick: true }); note(W.error.cardStop); return; }
    keepConfirm(local, back.orderId, back.body); s.order = { orderId: back.orderId, productId: s.plan }; paint('card'); focusHead();
    await act(el.check, checkCard);
  }

  root.addEventListener('click', (e) => { const b = e.target.closest?.('[data-buy]'); if (!b || e.defaultPrevented || e.metaKey || e.ctrlKey) return; e.preventDefault(); open(b.dataset.buy); });
  win.addEventListener('popstate', follow); win.addEventListener('hashchange', follow);
  /* 결제 쪽으로 넘어갔다가 뒤로 오면 브라우저가 이 쪽을 떠날 때 모습 그대로 되살린다. 멈춘 단추를 풀고 지금 상태를 다시 본다 */
  win.addEventListener('pagehide', clearFeedback);
  win.addEventListener('pageshow', (e) => {
    if (!e.persisted || !dialog?.open) return;
    // 진행 중인 주문 접수도 같은 화면이 되살아났다면 응답을 기다린다.
    // 결제 회사에서 돌아온 경우는 아래에서 별도로 처리한다.
    if (watchingPayment() || (s.busy && (ownPending() || (s.view === 'write' && !s.paying)))) {
      modal(true); fresh(); wait(); return;
    }
    if (s.paying) { dropOrder(local, s.paying); s.paying = ''; }
    job += 1; busy(false); for (const n of el.side.querySelectorAll('[aria-busy]')) n.removeAttribute('aria-busy'); modal(true); fresh(); if (s.view === 'sent' && s.edit?.changed) paintSave(); if (s.order) look();
  });
  /* 사는 자리나 묻는 것이 가까워지면 그림과 값을 미리 받는다. 주문서의 「환불 기준」은 묻는 것으로 곧장 온다 */
  const warm = () => { warmed.disconnect(); loadCatalog(); for (const n of ['room', 'band', 'mongle', 'cover']) new win.Image().src = asset(`${n}_${wide.matches ? 'w' : 'm'}.webp`); };
  const warmed = win.IntersectionObserver ? new win.IntersectionObserver((all) => { if (all.some((x) => x.isIntersecting)) warm(); }, { rootMargin: '700px' }) : { observe() {}, disconnect() {} };
  root.querySelectorAll('[data-buy],#faq').forEach((b) => warmed.observe(b));

  mounted = { open, close: leave };
  const back = readReturn(win.location.search);
  if (back) returned(back); else follow();
  return mounted;
}
