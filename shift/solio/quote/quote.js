'use strict';

const get = selector => document.querySelector(selector);
const won = amount => amount.toLocaleString('ko-KR') + '원';
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const label = (text, max) => typeof text === 'string' && text.trim() && text.length <= max && !/[\r\n]/.test(text);

function fail() {
  get('article').hidden = true;
  get('#status').hidden = false;
  get('#status').textContent = '견적 카드를 읽을 수 없습니다. 받은 링크 전체를 다시 열어 주세요.';
}

function validChannel(kind, raw) {
  if (raw === undefined || raw === '') return true;
  if (typeof raw !== 'string' || /[\s\x00-\x1f\x7f]/.test(raw)) return false;
  if (kind === 'sms') return /^sms:\+?\d[0-9-]{5,18}\d$/.test(raw)
    && integer(raw.replace(/\D/g, '').length, 7, 15);
  if (kind === 'mail') {
    return raw.length <= 120 && /^mailto:[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(raw)
      && !/[?#,;]|%(?:0a|0d)/i.test(raw);
  }
  if (raw.length > 160 || !/^https:\/\/(?:pf|open)\.kakao\.com\//.test(raw)) return false;
  const url = new URL(raw);
  return url.protocol === 'https:' && !url.username && !url.password &&
    ['pf.kakao.com', 'open.kakao.com'].includes(url.hostname);
}

function readCard(encoded) {
  if (!/^[A-Za-z0-9_-]{1,12000}$/.test(encoded)) throw Error();
  const bytes = Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const o = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
  if (o.items === undefined) o.items = [];
  if (o.opts === undefined) o.opts = [];
  if (o.terms === undefined) o.terms = '';
  const rows = (list, count, max) => Array.isArray(list) && list.length <= count &&
    list.every(row => row && label(row.n, 40) && integer(row.p, 0, max));
  if (o.v !== 1 || !label(o.shop, 48) || !['items','visit'].includes(o.mode) ||
      !rows(o.items, 12, 1e9) || !rows(o.opts, 6, 1e8) || (o.mode === 'items' && !o.items.length) ||
      typeof o.terms !== 'string' || o.terms.length > 180 || ![undefined, 0, 1].includes(o.pro) ||
      !['kakao','sms','mail'].every(kind => validChannel(kind, o[kind]))) throw Error();
  const dep = o.dep;
  if (dep?.max !== undefined && !integer(dep.max, 1, 1e9)) throw Error();
  if (dep != null && !(dep.kind === 'percent' && integer(dep.value, 1, 100)) &&
      !(dep.kind === 'fixed' && integer(dep.value, 1, 1e9))) throw Error();
  return o;
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function itemRow(item, update) {
  const row = element('div', 'row');
  const name = element('span', '', item.n);
  name.append(element('span', 'price', won(item.p)));
  const controls = element('div', 'quantity');
  const minus = element('button', '', '−');
  const plus = element('button', '', '+');
  const qty = element('input', '');
  qty.inputMode = 'numeric';
  qty.placeholder = '0';
  qty.autocomplete = 'off';
  qty.setAttribute('aria-label', item.n + ' 수량');
  minus.setAttribute('aria-label', item.n + ' −');
  plus.setAttribute('aria-label', item.n + ' +');
  function set(value) {
    const count = Math.min(99, Math.max(0, value));
    qty.value = String(count);
    minus.disabled = count === 0;
    plus.disabled = count === 99;
  }
  minus.onclick = () => { set(Number(qty.value) - 1); update(); };
  plus.onclick = () => { set(Number(qty.value) + 1); update(); };
  qty.oninput = () => {
    const empty = qty.value === '';
    set(/^\d+$/.test(qty.value) ? Number(qty.value) : 0);
    if (empty) qty.value = '';
    update();
  };
  qty.onblur = () => { if (qty.value === '') set(0); };
  qty.onfocus = () => {
    if (qty.value === '0') {
      qty.value = '';
      return;
    }
    qty.select();
    setTimeout(() => { if (document.activeElement === qty) qty.select(); }, 0);
  };
  set(0);
  controls.append(minus, qty, plus);
  row.append(name, controls);
  get('#items').append(row);
  return qty;
}

function optionRow(option, update) {
  const row = element('label', 'row');
  const check = element('input', '');
  check.type = 'checkbox';
  check.autocomplete = 'off';
  check.onchange = update;
  row.append(check, element('span', '', option.n), element('span', 'price', won(option.p)));
  get('#opts').append(row);
  return check;
}

function visitDetails() {
  const date = get('#date').value;
  const time = get('#time').value;
  const people = Number(get('#people').value);
  const day = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(day.getTime()) ||
      day.toISOString().slice(0, 10) !== date || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      !integer(people, 1, 50)) return '';
  return '오실 날 ' + date + '\n오실 시각 ' + time + '\n오실 인원 ' + people + '명';
}

async function withCode(encoded, body) {
  const bytes = new TextEncoder().encode(encoded + '\n' + body);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const code = Array.from(new Uint8Array(hash, 0, 5), b => b.toString(16).padStart(2, '0')).join('');
  return body + '\n확인 코드 ' + code;
}

function show(encoded) {
  const o = readCard(encoded);
  const visit = o.mode === 'visit';
  get('#plg-foot').hidden = o.pro === 1;
  get('#shop').textContent = o.shop;
  get('#terms').textContent = o.terms;
  get('#guide').hidden = !o.terms;
  get('#visit').hidden = !visit;
  get('#items').hidden = !o.items.length;
  get('#opts').hidden = !o.opts.length;
  const quantities = o.items.map(item => itemRow(item, update));
  const checks = o.opts.map(option => optionRow(option, update));
  const result = get('#result');
  const reply = get('#reply');
  const buttons = ['#copy','#send-kakao','#send-sms','#send-mail'].map(get);
  let revision = 0;
  let copyBusy = false;
  let manualKakaoBody = '';

  function selection() {
    let count = 0, total = 0;
    const lines = [];
    o.items.forEach((item, i) => {
      const qty = Number(quantities[i].value);
      if (!qty) return;
      count += qty;
      total += item.p * qty;
      lines.push(item.n + ' × ' + qty + '  ' + won(item.p * qty));
    });
    o.opts.forEach((option, i) => {
      if (!checks[i].checked) return;
      total += option.p;
      lines.push('추가 옵션 ' + option.n + '  ' + won(option.p));
    });
    let deposit = null;
    if (o.dep && !(visit && total === 0 && o.dep.kind === 'percent')) {
      if (o.dep.kind === 'percent') deposit = Math.round(total * o.dep.value / 100);
      else deposit = visit && total === 0 ? o.dep.value : Math.min(total, o.dep.value);
      if (o.dep.max) deposit = Math.min(deposit, o.dep.max);
    }
    return {count, total, deposit, lines};
  }

  function update() {
    revision++;
    manualKakaoBody = '';
    reply.hidden = true;
    reply.value = '';
    result.textContent = '';
    const {total, deposit} = selection();
    get('#total').textContent = won(total);
    get('#deposit-row').hidden = deposit === null;
    get('#deposit').textContent = deposit === null ? '' : won(deposit);
  }

  function notice(text) {
    result.textContent = text;
  }

  function setBusy(busy) {
    copyBusy = busy;
    for (const button of buttons) {
      button.disabled = busy;
      button.setAttribute('aria-busy', String(busy));
    }
  }

  async function send(kind) {
    if (copyBusy) return;
    if (location.hash.slice(1) !== encoded) return fail();
    if (kind === 'kakao' && manualKakaoBody) {
      location.href = o.kakao;
      return;
    }
    const {count, total, deposit, lines} = selection();
    if (!visit && !count) return notice('원하시는 품목을 하나 이상 골라 주세요.');
    const schedule = visit && visitDetails();
    if (visit && !schedule) return notice('오실 날과 시각, 인원(1명~50명)을 확인해 주세요.');
    const memo = get('#memo').value.trim();
    const body = ['[' + o.shop + '] 자동 견적 요청', schedule, ...lines,
      '예상 금액 ' + won(total), deposit !== null && '안내 예약금 ' + won(deposit),
      memo && '요청 사항 ' + memo].filter(Boolean).join('\n');
    const attempt = ++revision;
    const current = () => attempt === revision && location.hash.slice(1) === encoded;
    setBusy(true);
    reply.hidden = true;
    notice('견적서를 복사하고 있습니다.');
    const text = withCode(encoded, body);
    let timer, value;
    try {
      // Safari에서 사용자 동작이 유효할 때 쓰기를 시작하고 해시 계산 뒤 내용을 채운다.
      let writeOp;
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const blob = text.then(value => new Blob([value], {type:'text/plain'}));
        writeOp = navigator.clipboard.write([new ClipboardItem({'text/plain':blob})]);
      } else {
        writeOp = text.then(value => current() && navigator.clipboard.writeText(value));
      }
      await Promise.race([writeOp, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), 2000);
      })]);
      value = await text;
    } catch {
      value = await text;
      if (!current()) return;
      reply.value = value;
      reply.hidden = false;
      reply.select();
      if (kind === 'sms' || kind === 'mail') {
        notice('전송 창에 견적서를 넣었습니다. 내용을 확인한 뒤 보내기를 눌러 주세요.');
        location.href = o[kind] + '?body=' + encodeURIComponent(value);
      } else if (kind === 'kakao') {
        manualKakaoBody = value;
        notice('아래 견적서를 직접 복사한 뒤 카카오톡 보내기를 다시 눌러 주세요.');
      } else {
        notice('자동 복사가 제한되어 있습니다. 아래 견적서를 직접 선택해 복사해 주세요.');
      }
      return;
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
    if (!current()) return;
    if (!kind) return notice('견적서를 복사했습니다. 가게 대화창에 붙여 넣어 보내 주세요.');
    if (kind === 'kakao') {
      notice('견적서를 복사하고 카카오톡 창을 열었습니다. 채팅창에 바로 붙여 넣어 보내 주세요.');
      location.href = o.kakao;
    } else {
      notice('견적서를 복사하고 전송 창을 열었습니다. 내용을 확인한 뒤 보내기를 눌러 주세요.');
      location.href = o[kind] + '?body=' + encodeURIComponent(value);
    }
  }

  for (const id of ['#date','#time','#people','#memo']) get(id).oninput = update;
  get('#copy').onclick = () => send('').catch(fail);
  for (const kind of ['kakao','sms','mail']) {
    const button = get('#send-' + kind);
    button.hidden = !o[kind];
    if (o[kind]) button.onclick = () => send(kind).catch(fail);
  }
  get('#status').hidden = true;
  get('article').hidden = false;
  update();
}

window.addEventListener('hashchange', () => location.reload());
try { show(location.hash.slice(1)); } catch { fail(); }
