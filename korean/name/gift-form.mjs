export const GIFT_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSc4Z1BdhPxMi0bWP7enSganI4xCIsTcCxRJ8EpxiWRxyVfsIg/formResponse';

export const GIFT_FORM_FIELDS = Object.freeze({
  email: 'emailAddress',
  type: 'entry.1425474537',
  body: 'entry.1372278933',
  consent: 'entry.1000387687',
  fvv: 'fvv',
  pageHistory: 'pageHistory',
});

export const GIFT_FORM_TYPE_VALUE = 'LAB · 한국어 교육';
export const GIFT_FORM_CONSENT_VALUE = '위 안내를 읽고, 문의 답변을 위한 개인정보 수집·이용에 동의합니다.';
export const GIFT_FORM_CURRENCIES = Object.freeze(['MNT', 'KRW', 'USD']);
export const GIFT_FORM_MARKER = '[Hangul name gift quote]';
export const GIFT_FORM_INTRO_MN = 'Төлбөртэй хангыль нэрийн постер ба дагаж бичих хуудас бүхий хоёр хуудас PDF-ийн үнэгүй үнийн санал хүсэж байгаа бөгөөд үндсэн хэсэгт нэр, холбоо барих мэдээллээ бичээгүй болно.';

export const ERROR_EMAIL_MN = 'Имэйл хаягаа дахин шалгана уу.';
const ERROR_BUDGET_MN = 'Төсвөө 1 ба түүнээс дээш бүхэл тоогоор оруулна уу.';
const ERROR_QUANTITY_MN = 'Энэ талбарт 1-ээс 50 хүртэлх бүхэл тоо оруулна уу, эсвэл хараахан шийдээгүй бол хоосон орхино уу.';
const ERROR_BULK_MN = '50-иас олон хүн бол hello@synk.im имэйлээр зөвхөн хүний тоог бичиж лавлана уу.';
const ERROR_DATE_MN = 'Хүлээн авах өдрөө өнөөдөр болон түүнээс хойших өдрүүдээс сонгоно уу.';
const ERROR_CONSENT_MN = 'Үнийн саналын хүсэлт илгээхийн тулд хувийн мэдээлэл цуглуулж ашиглахыг зөвшөөрнө үү.';

function isCalendarDateISO(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    Number.isFinite(check.getTime()) &&
    check.getUTCFullYear() === year &&
    check.getUTCMonth() + 1 === month &&
    check.getUTCDate() === day
  );
}

export function localTodayISO(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeBudget(raw) {
  if (typeof raw === 'number') {
    if (!Number.isSafeInteger(raw)) {
      return '';
    }
    const text = String(raw);
    return /^[1-9]\d*$/.test(text) ? text : '';
  }
  if (typeof raw !== 'string') {
    return '';
  }
  // 쉼표를 소수점으로 쓰는 분의 12,40을 1,240으로 보내지 않는다.
  const value = raw.trim();
  if (/^[1-9]\d*$/.test(value)) return value;
  if (!/^[1-9]\d{0,2}([, \u00a0\u202f])\d{3}(?:\1\d{3})*$/.test(value)) return '';
  return value.replace(/[, \u00a0\u202f]/g, '');
}

export function formatBudgetPreview(raw, currency) {
  const digits = normalizeBudget(raw);
  const code = typeof currency === 'string' ? currency.trim() : '';
  if (!digits || !GIFT_FORM_CURRENCIES.includes(code)) {
    return '';
  }
  const first = digits.length % 3 || 3;
  const grouped = digits.slice(0, first) + digits.slice(first).replace(/\d{3}/g, ',$&');
  return `${grouped} ${code}`;
}

export function isValidEmail(raw) {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  const match = /^([a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})$/i.exec(trimmed);
  if (!match || trimmed.length > 254) {
    return false;
  }
  return !/^\.|\.$|\.\./.test(match[1]);
}

export function isValidDate(raw, todayISO = localTodayISO()) {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (!isCalendarDateISO(trimmed) || !isCalendarDateISO(todayISO)) {
    return false;
  }
  return trimmed >= todayISO;
}

// 선택한 인원수만 받는다. 비어 있던 예전 요청은 그대로 두고, 견적 계산 범위를 벗어나면 수량을 잘라 보내지 않는다.
function readQuantity(value = '') {
  const text = typeof value === 'string' ? value.trim() : null;
  if (text === '' || (text && /^(?:[1-9]|[1-4][0-9]|50)$/.test(text))) {
    return { value: text, error: '' };
  }
  // 큰 수의 표기는 안내에만 쓴다. 요청 수량으로 임의 변환하지 않는다.
  const amount = text && text.replace(/\s*хүн$/iu, '');
  const digits = amount && normalizeBudget(amount.replace(/\s*\+$/, ''));
  const bulk = digits && (Number(digits) > 50 || (digits === '50' && amount.endsWith('+')));
  return { value: '', error: bulk ? ERROR_BULK_MN : ERROR_QUANTITY_MN };
}

export function validateGiftQuote(input = {}, todayISO = localTodayISO()) {
  const rawEmail = typeof input?.email === 'string' ? input.email.trim() : '';
  const quantity = readQuantity(input?.quantity);
  const normalizedBudget = normalizeBudget(input?.budget);
  const rawCurrency = typeof input?.currency === 'string' ? input.currency.trim() : '';
  const validCurrency = GIFT_FORM_CURRENCIES.includes(rawCurrency);
  const rawDate = typeof input?.date === 'string' ? input.date.trim() : '';
  const validEmail = isValidEmail(rawEmail);
  const validBudget = Boolean(normalizedBudget) && validCurrency;
  const validDate = isValidDate(rawDate, todayISO);
  const validConsent = input?.consent === true;

  const errors = {
    email: validEmail ? '' : ERROR_EMAIL_MN,
    quantity: quantity.error,
    budget: validBudget ? '' : ERROR_BUDGET_MN,
    date: validDate ? '' : ERROR_DATE_MN,
    consent: validConsent ? '' : ERROR_CONSENT_MN,
  };

  return {
    ok: validEmail && !quantity.error && validBudget && validDate && validConsent,
    errors,
    normalized: {
      email: validEmail ? rawEmail : '',
      quantity: quantity.value,
      budget: validBudget ? normalizedBudget : '',
      currency: validCurrency ? rawCurrency : '',
      date: validDate ? rawDate : '',
    },
  };
}

export function buildGiftQuoteBody({ quantity, budget, currency, date, version } = {}) {
  const count = readQuantity(quantity);
  if (count.error) throw new Error('수량을 확인해 주세요.');
  const normalizedBudget = normalizeBudget(budget);
  const code = typeof currency === 'string' ? currency.trim() : '';
  const trimmedDate = typeof date === 'string' ? date.trim() : '';
  if (version !== undefined && (typeof version !== 'string' || !/^[0-9a-f]{24}\.[1-9]\d{0,8}$/.test(version))) {
    throw new Error('견적 번호가 올바르지 않습니다.');
  }

  if (!normalizedBudget) {
    throw new Error('유효한 예산이 필요합니다.');
  }
  if (!GIFT_FORM_CURRENCIES.includes(code)) {
    throw new Error('지원하지 않는 통화입니다.');
  }
  if (!isCalendarDateISO(trimmedDate)) {
    throw new Error('유효한 날짜가 필요합니다.');
  }

  return [
    GIFT_FORM_MARKER,
    GIFT_FORM_INTRO_MN,
    ...(count.value ? [`Quantity: ${count.value}`] : []),
    `Budget (with currency): ${normalizedBudget} ${code}`,
    `Purchase timing: ${trimmedDate}`,
    // 정정 번호도 화면이 채운 출처 정보다. 별도 줄이면 서버가 고객이 직접 적은 영어로 읽는다.
    'Sent from: /korean/name/ in-page' + (version ? ' (Quote version: ' + version + ')' : ''),
  ].join('\n');
}

export function buildGiftQuoteParams({ email, quantity, budget, currency, date, version } = {}) {
  if (!isValidEmail(email)) {
    throw new Error('유효한 이메일이 필요합니다.');
  }
  const body = buildGiftQuoteBody({ quantity, budget, currency, date, version });
  const params = new URLSearchParams();
  params.set(GIFT_FORM_FIELDS.email, email.trim());
  params.set(GIFT_FORM_FIELDS.type, GIFT_FORM_TYPE_VALUE);
  params.set(GIFT_FORM_FIELDS.body, body);
  params.set(GIFT_FORM_FIELDS.consent, GIFT_FORM_CONSENT_VALUE);
  params.set(GIFT_FORM_FIELDS.fvv, '1');
  params.set(GIFT_FORM_FIELDS.pageHistory, '0');
  return params;
}
