import { convert } from './engine.mjs';
import { createPractice, makeCard } from './ink.mjs';
import {
  GIFT_FORM_URL,
  ERROR_EMAIL_MN,
  localTodayISO,
  formatBudgetPreview,
  validateGiftQuote,
  buildGiftQuoteParams,
} from './gift-form.mjs?v=51b3b1379e10';

function markSave() {
  import('./core-action.mjs?v=bc7b661d612e').then(module => module.sendCoreAction('name_hangul_card_save')).catch(() => {});}
function markReserve() {
  import('./core-action.mjs?v=bc7b661d612e').then(module => module.sendCoreAction('name_hangul_to_reserve')).catch(() => {});}
function markGift() {
  import('./core-action.mjs?v=bc7b661d612e').then(module => module.sendCoreAction('name_hangul_gift_quote')).catch(() => {});}
function markGiftSent() {
  import('./core-action.mjs?v=bc7b661d612e').then(module => module.sendCoreAction('name_hangul_gift_sent')).catch(() => {});}
function markShare() {
  import('./core-action.mjs?v=bc7b661d612e').then(module => module.sendCoreAction('name_hangul_card_share')).catch(() => {});}

const TEXT_CHOOSE_ACTION = 'Энэ бичиглэлийг сонгоё';
const TEXT_REJECT_DEFAULT = 'Энэ нэрийг энд хөрвүүлэх боломжгүй байна.';
const TEXT_REJECT_FULL_NAME = 'Зөвхөн өөрийн нэрээ нэг үгээр бичнэ үү.';
const TEXT_SAVE_ERROR = 'Карт үүсгэж чадсангүй. Дахин оролдоно уу.';
const TEXT_CARD_ALT = 'Хангыл үсгээр бичсэн нэрийн карт';
const DOWNLOAD_FILENAME = 'hangul-name-card.png';
const SHARE_URL = 'https://synk.im/korean/name/?from=name-card';
const TEXT_SHARE_BODY =
  'Хангыль үсгээр бичсэн нэрийн карт. Та ч бас өөрийн нэрээр карт үүсгэж үзээрэй.';
const TEXT_SHARE_COPIED = 'Холбоосыг хууллаа.';
const TEXT_GIFT_SUBMIT = 'Үнийн саналын хүсэлт илгээх';
const TEXT_GIFT_SENDING = 'Илгээж байна…';
const TEXT_GIFT_SEND_ERROR =
  'Илгээж чадсангүй. Интернэт холболтоо шалгаад дахин дарна уу. Болохгүй бол hello@synk.im хаяг руу имэйл бичнэ үү.';

// SYNK 앱들이 함께 쓰는 상자(play-common/me). 고르신 이름은 이 기기에만 적힌다. 상자를 못 받았으면 지금처럼 빈칸으로 연다.
const me = globalThis.SynkMe?.start('name');
const nameInput = document.getElementById('name');
const errorEl = document.getElementById('error');
const choicesEl = document.getElementById('choices');
const practiceEl = document.getElementById('practice');
const chosenEl = document.getElementById('chosen');
const demoEl = document.getElementById('demo');
const traceEl = document.getElementById('trace');
const replayBtn = document.getElementById('replay');
const clearBtn = document.getElementById('clear');
const finishEl = document.getElementById('finish');
const saveBtn = document.getElementById('save');
const resultEl = document.getElementById('result');
const cardImg = document.getElementById('card');
const shareBtn = document.getElementById('share');
const shareStatusEl = document.getElementById('share-status');
const shareManualEl = document.getElementById('share-manual');
const shareUrlEl = document.getElementById('share-url');
const reserveLink = document.getElementById('reserve');
const giftQuoteLink = document.getElementById('gift-quote');
const giftPanel = document.getElementById('gift-panel');
const giftForm = document.getElementById('gift-form');
const giftEmailInput = document.getElementById('gift-email');
const giftEmailErrorEl = document.getElementById('gift-email-error');
const giftQuantityInput = document.getElementById('gift-quantity');
const giftQuantityErrorEl = document.getElementById('gift-quantity-error');
const giftBudgetInput = document.getElementById('gift-budget');
const giftCurrencySelect = document.getElementById('gift-currency');
const giftBudgetPreviewEl = document.getElementById('gift-budget-preview');
const giftBudgetErrorEl = document.getElementById('gift-budget-error');
const giftDateInput = document.getElementById('gift-date');
const giftDateErrorEl = document.getElementById('gift-date-error');
const giftConsentInput = document.getElementById('gift-consent');
const giftConsentErrorEl = document.getElementById('gift-consent-error');
const giftSubmitErrorEl = document.getElementById('gift-submit-error');
const giftSubmitBtn = document.getElementById('gift-submit');
const giftSentEl = document.getElementById('gift-sent');
const giftSentEmailEl = document.getElementById('gift-sent-email');
const giftEditAgainBtn = document.getElementById('gift-edit-again');

let pen = null;
let selectedWord = '';
let saveVersion = 0;
let isSaving = false;
let shareFile = null;
let shareVersion = 0;
let isSharing = false;
let giftSent = false;
let giftPanelHeightTimer = 0;
let giftInteracted = false;
let isGiftSubmitting = false;
let lastSubmittedQuote = null;
const quoteAttempts = new Map();

// 수량을 고쳐 보내면 앞 수와 더하지 않도록 이 견적에만 임시 번호를 붙인다.
// 전송이 끊겨도 이미 접수됐을 수 있어 재시도는 다음 판으로 보낸다. 기기에는 저장하지 않는다.
function nextQuoteVersion(quote) {
  const email = quote.email.toLowerCase();
  // 다른 답장 주소를 거쳐 돌아와도 원래 주소에서 낸 신청만 정정한다.
  let quoteAttempt = quoteAttempts.get(email);
  if (!quoteAttempt) {
    if (!quote.quantity) return undefined;
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    quoteAttempt = { id, n: 0 };
    quoteAttempts.set(email, quoteAttempt);
  }
  return quoteAttempt.id + '.' + ++quoteAttempt.n;
}
let isPointerFocusing = false;
let pendingFocusControl = null;
let pointerFocusTimer = 0;

function scrollToSection(target) {
  if (!target || typeof target.scrollIntoView !== 'function') {
    return;
  }
  target.scrollIntoView({
    behavior: 'instant',
    block: 'start',
  });
}

function setError(message) {
  const text = message ? String(message) : '';
  let saveErrorEl = document.getElementById('save-error');

  if (!text) {
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
    if (saveErrorEl) {
      saveErrorEl.textContent = '';
      saveErrorEl.hidden = true;
    }
    return;
  }

  if (text === TEXT_SAVE_ERROR) {
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
    if (!saveErrorEl) {
      const finishHead =
        (saveBtn && typeof saveBtn.closest === 'function' && saveBtn.closest('.finish-head')) ||
        document.querySelector('.finish-head');
      if (!finishHead || !finishHead.parentNode) {
        if (errorEl) {
          errorEl.textContent = text;
          errorEl.hidden = false;
        }
        return;
      }
      saveErrorEl = document.createElement('p');
      saveErrorEl.id = 'save-error';
      saveErrorEl.className = 'error-msg';
      saveErrorEl.setAttribute('role', 'alert');
      finishHead.parentNode.insertBefore(saveErrorEl, finishHead.nextSibling);
    }
    saveErrorEl.textContent = text;
    saveErrorEl.hidden = false;

    const viewportHeight =
      (window.visualViewport && window.visualViewport.height) ||
      window.innerHeight ||
      document.documentElement.clientHeight ||
      0;
    const viewportWidth =
      (window.visualViewport && window.visualViewport.width) ||
      window.innerWidth ||
      document.documentElement.clientWidth ||
      0;
    const offsetTop = (window.visualViewport && window.visualViewport.offsetTop) || 0;
    const offsetLeft = (window.visualViewport && window.visualViewport.offsetLeft) || 0;
    const rect = saveErrorEl.getBoundingClientRect();
    const isOutOfView =
      viewportHeight > 0 &&
      (rect.top < offsetTop ||
        rect.bottom > offsetTop + viewportHeight ||
        (viewportWidth > 0 && (rect.left < offsetLeft || rect.right > offsetLeft + viewportWidth)));

    if (isOutOfView && typeof saveErrorEl.scrollIntoView === 'function') {
      try {
        saveErrorEl.scrollIntoView({ behavior: 'instant', block: 'nearest' });
      } catch (_) {
        saveErrorEl.scrollIntoView(false);
      }
    }
    return;
  }

  if (saveErrorEl) {
    saveErrorEl.textContent = '';
    saveErrorEl.hidden = true;
  }
  if (errorEl) {
    errorEl.textContent = text;
    errorEl.hidden = false;
  }
}

function renderSyllables(container, word) {
  container.replaceChildren();
  const chars = Array.from(word);
  if (chars.length <= 8) {
    container.appendChild(document.createTextNode(word));
    return;
  }
  const half = Math.ceil(chars.length / 2);
  container.appendChild(document.createTextNode(chars.slice(0, half).join('')));
  container.appendChild(document.createElement('br'));
  container.appendChild(document.createTextNode(chars.slice(half).join('')));
}

function invalidatePendingSave() {
  saveVersion += 1;
  isSaving = false;
  if (saveBtn) {
    saveBtn.disabled = false;
  }
}

function dataUrlToPngFile(dataUrl, filename) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) return null;
  try {
    // 접근 자체가 차단된 기능이 있어도 완성한 카드와 작성 중인 견적을 유지한다.
    if (typeof atob !== 'function' || typeof File !== 'function') return null;
    const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], filename, { type: 'image/png' });
  } catch {
    return null;
  }
}

function setShareStatus(message) {
  const text = message ? String(message) : '';
  if (!shareStatusEl) {
    return;
  }
  shareStatusEl.textContent = text;
  shareStatusEl.hidden = !text;
}

function setShareManualVisible(visible) {
  if (!shareManualEl) {
    return;
  }
  shareManualEl.hidden = !visible;
}

function resetShareState() {
  shareVersion += 1;
  isSharing = false;
  shareFile = null;
  if (shareBtn) {
    shareBtn.disabled = false;
  }
  setShareStatus('');
  setShareManualVisible(false);
}

function showShareDone(message = '') {
  markShare();
  setShareManualVisible(false);
  setShareStatus(message);
}

function hideResult() {
  resetShareState();
  if (resultEl) {
    resultEl.hidden = true;
  }
  if (cardImg) {
    cardImg.removeAttribute('src');
  }
}

function destroyPractice() {
  if (pen) {
    const activePen = pen;
    pen = null;
    activePen.destroy();
  }
}

function clearChoiceStates() {
  if (!choicesEl) {
    return;
  }
  const buttons = choicesEl.querySelectorAll('button.choice');
  for (const button of buttons) {
    button.classList.remove('selected');
    button.setAttribute('aria-pressed', 'false');
  }
}

function resetPracticeAndResult() {
  invalidatePendingSave();
  destroyPractice();
  selectedWord = '';
  hideResult();
  if (chosenEl) {
    chosenEl.replaceChildren();
  }
  if (practiceEl) {
    practiceEl.hidden = true;
  }
  if (finishEl) {
    finishEl.hidden = true;
  }
}

function triggerDownload(pngUrl) {
  if (!document.body) {
    return;
  }
  let anchor;
  try {
    anchor = document.createElement('a');
    anchor.href = pngUrl;
    anchor.download = DOWNLOAD_FILENAME;
    anchor.rel = 'noopener';
    anchor.hidden = true;
    document.body.appendChild(anchor);
    anchor.click();
  } catch {
    // 자동으로 내려받지 못해도 완성한 카드는 화면에서 길게 눌러 저장할 수 있다.
  } finally {
    try {
      anchor?.remove();
    } catch {
      try { anchor?.parentNode?.removeChild(anchor); } catch { /* 그림은 그대로 둔다. */ }
    }
  }
}

function showCard(png) {
  markSave();
  resetShareState();
  shareFile = dataUrlToPngFile(png, DOWNLOAD_FILENAME);
  if (cardImg) {
    if (!cardImg.getAttribute('alt')) {
      cardImg.alt = TEXT_CARD_ALT;
    }
    cardImg.src = png;
  }
  if (resultEl) {
    resultEl.hidden = false;
  }
  triggerDownload(png);
  scrollToSection(resultEl);
}

function canShare(data) {
  try { return navigator.canShare(data); } catch { return undefined; }
}

function sharePayload(file) {
  if (!file || typeof navigator === 'undefined') return null;
  try {
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return null;
  } catch {
    return null;
  }
  const picture = { files: [file] };
  const guide = { text: TEXT_SHARE_BODY, url: SHARE_URL };
  const withLink = { ...picture, ...guide };
  const acceptsFile = canShare(picture);
  // files를 무시하는 기기는 안내만 넣어도 true라서 함께 보낼 수 있다고 단정할 수 없다.
  if (canShare(withLink)) {
    if (acceptsFile) return withLink;
    // 일부 앱은 파일 목록을 생략할 때 오류를 내므로 빈 목록으로 확인한다.
    const acceptsGuide = canShare(guide) ?? canShare({ ...guide, files: [] });
    if (acceptsGuide === false) return withLink;
  }
  return acceptsFile ? picture : null;
}

async function handleShareClick() {
  if (isSharing || !resultEl || resultEl.hidden) return;

  const requestId = ++shareVersion;
  isSharing = true;
  if (shareBtn) shareBtn.disabled = true;
  setShareStatus('');
  setShareManualVisible(false);

  try {
    const content = sharePayload(shareFile);
    if (content) {
      try {
        await navigator.share(content);
        if (requestId === shareVersion) showShareDone('');
        return;
      } catch (error) {
        if (requestId !== shareVersion || error?.name === 'AbortError') return;
      }
    }

    try {
      // 일부 앱 안에서는 클립보드 권한을 확인하는 순간에도 예외가 난다.
      const clipboard = navigator.clipboard;
      if (typeof clipboard?.writeText === 'function') {
        await clipboard.writeText(SHARE_URL);
        if (requestId === shareVersion) showShareDone(TEXT_SHARE_COPIED);
        return;
      }
    } catch {
      // 아래에서 주소를 직접 복사할 수 있게 한다.
    }
    if (requestId !== shareVersion) return;
    if (shareUrlEl) shareUrlEl.textContent = SHARE_URL;
    setShareManualVisible(true);
  } finally {
    if (requestId === shareVersion) {
      isSharing = false;
      if (shareBtn) shareBtn.disabled = false;
    }
  }
}

function labelForGiftControl(control) {
  if (!control) {
    return null;
  }
  if (control === giftCurrencySelect && giftBudgetInput) {
    return document.querySelector('label[for="gift-budget"]');
  }
  if (control.id) {
    return document.querySelector(`label[for="${control.id}"]`);
  }
  return null;
}

function ensureGiftControlVisible(control, extraEl = null) {
  if (!control || typeof control.getBoundingClientRect !== 'function') {
    return;
  }
  if (
    !extraEl &&
    (control === giftBudgetInput || control === giftCurrencySelect) &&
    giftBudgetPreviewEl &&
    giftBudgetPreviewEl.textContent.trim()
  ) {
    extraEl = giftBudgetPreviewEl;
  }
  if (typeof control.scrollIntoView === 'function') {
    try {
      control.scrollIntoView({ behavior: 'instant', block: 'nearest' });
    } catch (_) {
      control.scrollIntoView(false);
    }
  }
  if (!extraEl && control === giftQuantityInput) {
    extraEl = giftQuantityErrorEl && !giftQuantityErrorEl.hidden
      ? giftQuantityErrorEl : document.getElementById('gift-quantity-hint');
  }
  const label = labelForGiftControl(control);
  const controlRect = control.getBoundingClientRect();
  const labelRect = label ? label.getBoundingClientRect() : controlRect;
  const extraVisible =
    extraEl &&
    !extraEl.hidden &&
    (extraEl !== giftBudgetPreviewEl || Boolean(giftBudgetPreviewEl.textContent.trim()));
  const extraRect =
    extraVisible && typeof extraEl.getBoundingClientRect === 'function'
      ? extraEl.getBoundingClientRect()
      : controlRect;
  const top = Math.min(controlRect.top, labelRect.top);
  const bottom = Math.max(controlRect.bottom, labelRect.bottom, extraRect.bottom);
  const vvHeight =
    window.visualViewport && window.visualViewport.height > 0 ? window.visualViewport.height : 0;
  const winHeight = window.innerHeight || document.documentElement.clientHeight || 0;
  const viewportHeight =
    vvHeight > 0 && winHeight > 0 ? Math.min(vvHeight, winHeight) : vvHeight || winHeight;
  const offsetTop = (window.visualViewport && window.visualViewport.offsetTop) || 0;
  if (viewportHeight <= 0) {
    return;
  }
  const minTop = offsetTop + 8;
  const maxBottom = offsetTop + viewportHeight - 8;
  if (top < minTop) {
    window.scrollBy(0, top - minTop);
  } else if (bottom > maxBottom) {
    const maxShift = Math.max(0, top - minTop);
    const shift = Math.min(bottom - maxBottom, maxShift);
    if (shift > 0) {
      window.scrollBy(0, shift);
    }
  }
}

function focusGiftTarget(target, extraEl = null) {
  if (!target || typeof target.focus !== 'function') {
    return;
  }
  if (pointerFocusTimer) {
    clearTimeout(pointerFocusTimer);
    pointerFocusTimer = 0;
  }
  isPointerFocusing = false;
  pendingFocusControl = null;
  try {
    target.focus({ preventScroll: true });
  } catch (_) {
    target.focus();
  }
  ensureGiftControlVisible(target, extraEl);
}

function setGiftFieldError(el, message, invalidControl = null) {
  const text = message ? String(message) : '';
  if (el) {
    const email = 'hello@synk.im';
    const at = text.indexOf(email);
    if (at < 0) {
      el.textContent = text;
    } else {
      // 메일 주소만 연다. 입력한 이름, 필기, 연락처와 견적 조건은 붙이지 않는다.
      const contact = document.createElement('a');
      contact.className = 'gift-contact';
      contact.href = 'mailto:' + email;
      contact.textContent = email;
      el.replaceChildren(text.slice(0, at), contact, text.slice(at + email.length));
    }
    el.hidden = !text;
  }
  if (invalidControl) {
    if (text) {
      invalidControl.setAttribute('aria-invalid', 'true');
    } else {
      invalidControl.removeAttribute('aria-invalid');
    }
  }
}

function updateGiftBudgetPreview() {
  if (!giftBudgetPreviewEl) {
    return;
  }
  const budget = giftBudgetInput ? giftBudgetInput.value : '';
  const currency = giftCurrencySelect ? giftCurrencySelect.value : 'MNT';
  giftBudgetPreviewEl.textContent = formatBudgetPreview(budget, currency);
}

function setGiftFormDisabled(disabled) {
  const controls = [
    giftEmailInput,
    giftQuantityInput,
    giftBudgetInput,
    giftCurrencySelect,
    giftDateInput,
    giftConsentInput,
    giftSubmitBtn,
  ];
  for (const control of controls) {
    if (control) {
      control.disabled = disabled;
    }
  }
  if (giftSubmitBtn) {
    giftSubmitBtn.textContent = disabled ? TEXT_GIFT_SENDING : TEXT_GIFT_SUBMIT;
  }
}

function resetGiftFormFields() {
  if (giftEmailInput) {
    giftEmailInput.value = '';
  }
  if (giftQuantityInput) giftQuantityInput.value = '';
  if (giftBudgetInput) {
    giftBudgetInput.value = '';
  }
  if (giftCurrencySelect) {
    giftCurrencySelect.value = 'MNT';
  }
  if (giftDateInput) {
    giftDateInput.value = '';
    giftDateInput.min = localTodayISO();
  }
  if (giftConsentInput) {
    giftConsentInput.checked = false;
  }
  updateGiftBudgetPreview();
  setGiftFieldError(giftEmailErrorEl, '', giftEmailInput);
  setGiftFieldError(giftQuantityErrorEl, '', giftQuantityInput);
  setGiftFieldError(giftBudgetErrorEl, '', giftBudgetInput);
  setGiftFieldError(giftDateErrorEl, '', giftDateInput);
  setGiftFieldError(giftConsentErrorEl, '', giftConsentInput);
  setGiftFieldError(giftSubmitErrorEl, '');
}

function holdGiftPanelHeight() {
  if (!giftPanel || giftPanel.hidden || typeof giftPanel.getBoundingClientRect !== 'function') {
    return;
  }
  const height = giftPanel.getBoundingClientRect().height;
  if (!(height > 0)) {
    return;
  }
  giftPanel.style.minHeight =
    Math.max(parseFloat(giftPanel.style.minHeight) || 0, Math.ceil(height)) + 'px';
  if (giftPanelHeightTimer) {
    clearTimeout(giftPanelHeightTimer);
  }
  // 폼 높이를 풀 때 버튼 위치도 바뀐다. 누르는 도중에 움직이지 않도록 함께 푼다.
  if (giftSent && giftEditAgainBtn) {
    giftEditAgainBtn.disabled = true;
  }
  giftPanelHeightTimer = setTimeout(() => {
    giftPanelHeightTimer = 0;
    if (giftPanel) {
      giftPanel.style.minHeight = '';
    }
    if (giftEditAgainBtn) {
      giftEditAgainBtn.disabled = false;
    }
  }, 450);
}

function showGiftSent() {
  markGiftSent();
  renderGiftSent();
}

function renderGiftSent() {
  giftSent = true;
  holdGiftPanelHeight();
  if (giftForm) {
    giftForm.hidden = true;
  }
  if (giftSentEmailEl) {
    giftSentEmailEl.textContent = lastSubmittedQuote.email;
  }
  if (giftSentEl) {
    giftSentEl.hidden = false;
    if (resultEl && !resultEl.hidden) {
      focusGiftTarget(giftSentEl);
    }
  }
}

function openGift(event) {
  markGift();
  if (
    !giftPanel ||
    !giftForm ||
    !giftEmailInput ||
    !giftBudgetInput ||
    !giftCurrencySelect ||
    !giftDateInput ||
    !giftConsentInput ||
    !giftSubmitBtn
  ) {
    return;
  }
  if (event) {
    event.preventDefault();
  }
  giftDateInput.min = localTodayISO();
  if (giftPanel.hidden) {
    giftPanel.hidden = false;
    if (giftQuoteLink) {
      giftQuoteLink.setAttribute('aria-expanded', 'true');
    }
  }
  if (giftSent) {
    focusGiftTarget(giftSentEl);
  } else {
    focusGiftTarget(giftEmailInput);
  }
}

async function handleGiftSubmit(event) {
  if (event) {
    event.preventDefault();
  }
  if (isGiftSubmitting || giftSent) {
    return;
  }

  giftInteracted = true;
  holdGiftPanelHeight();
  setGiftFieldError(giftSubmitErrorEl, '');
  const todayISO = localTodayISO();
  if (giftDateInput) {
    giftDateInput.min = todayISO;
  }
  if (giftEmailInput && typeof giftEmailInput.value === 'string') {
    const trimmedEmail = giftEmailInput.value.trim();
    if (trimmedEmail !== giftEmailInput.value) {
      giftEmailInput.value = trimmedEmail;
    }
  }

  const check = validateGiftQuote(
    {
      email: giftEmailInput ? giftEmailInput.value : '',
      quantity: giftQuantityInput?.value ?? '',
      budget: giftBudgetInput ? giftBudgetInput.value : '',
      currency: giftCurrencySelect ? giftCurrencySelect.value : 'MNT',
      date: giftDateInput ? giftDateInput.value : '',
      consent: Boolean(giftConsentInput && giftConsentInput.checked),
    },
    todayISO,
  );
  const browserEmailInvalid =
    Boolean(giftEmailInput) &&
    typeof giftEmailInput.checkValidity === 'function' &&
    !giftEmailInput.checkValidity();
  const emailError = check.errors.email || (browserEmailInvalid ? ERROR_EMAIL_MN : '');

  setGiftFieldError(giftEmailErrorEl, emailError, giftEmailInput);
  setGiftFieldError(giftQuantityErrorEl, check.errors.quantity, giftQuantityInput);
  setGiftFieldError(giftBudgetErrorEl, check.errors.budget, giftBudgetInput);
  setGiftFieldError(giftDateErrorEl, check.errors.date, giftDateInput);
  setGiftFieldError(giftConsentErrorEl, check.errors.consent, giftConsentInput);

  if (!check.ok || emailError) {
    if (emailError) {
      focusGiftTarget(giftEmailInput, giftEmailErrorEl);
    } else if (check.errors.quantity) {
      focusGiftTarget(giftQuantityInput, giftQuantityErrorEl);
    } else if (check.errors.budget) {
      focusGiftTarget(giftBudgetInput, giftBudgetErrorEl);
    } else if (check.errors.date) {
      focusGiftTarget(giftDateInput, giftDateErrorEl);
    } else if (check.errors.consent) {
      focusGiftTarget(giftConsentInput, giftConsentErrorEl);
    }
    return;
  }

  // 다시 적기에서 직전 접수와 같은 내용이면 전송과 완료 집계를 반복하지 않는다.
  const quote = check.normalized;
  if (lastSubmittedQuote &&
      lastSubmittedQuote.email.toLowerCase() === quote.email.toLowerCase() &&
      lastSubmittedQuote.quantity === quote.quantity &&
      lastSubmittedQuote.budget === quote.budget &&
      lastSubmittedQuote.currency === quote.currency &&
      lastSubmittedQuote.date === quote.date) {
    renderGiftSent();
    return;
  }
  const params = buildGiftQuoteParams({ ...quote, version: nextQuoteVersion(quote) });
  // 직전 전송이 끊긴 채로 처음 적은 내용으로 돌아와도 다시 보낼 수 있어야 한다.
  lastSubmittedQuote = null;

  isGiftSubmitting = true;
  setGiftFormDisabled(true);

  let timer;
  try {
    const stop = new AbortController();
    timer = setTimeout(() => stop.abort(), 20000);
    // no-cors 응답은 정상과 거절을 구분할 수 없다. 전송 뒤에도 접수 확인 방법을 함께 보인다.
    await fetch(GIFT_FORM_URL, {
      method: 'POST',
      mode: 'no-cors',
      signal: stop.signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: params.toString(),
    });
  } catch {
    setGiftFieldError(giftSubmitErrorEl, TEXT_GIFT_SEND_ERROR);
    ensureGiftControlVisible(giftSubmitErrorEl);
    return;
  } finally {
    clearTimeout(timer);
    isGiftSubmitting = false;
    setGiftFormDisabled(false);
  }
  lastSubmittedQuote = quote;
  showGiftSent();
}

function handleGiftEditAgain() {
  if (isGiftSubmitting || !giftSent || giftEditAgainBtn?.disabled) {
    return;
  }
  giftSent = false;
  if (giftSentEl) {
    giftSentEl.hidden = true;
  }
  if (giftForm) {
    giftForm.hidden = false;
  }
  setGiftFieldError(giftSubmitErrorEl, '');
  updateGiftBudgetPreview();
  focusGiftTarget(giftEmailInput);
}

function openReserve() {
  markReserve();
}

function selectCandidate(word, activeButton) {
  const normalizedCandidate = typeof word === 'string' ? word.trim() : '';
  if (selectedWord && (word === selectedWord || normalizedCandidate === selectedWord) && pen) {
    scrollToSection(practiceEl);
    return;
  }
  invalidatePendingSave();
  destroyPractice();
  hideResult();
  clearChoiceStates();
  setError('');

  selectedWord = word;
  const raw = nameInput.value.trim(); me?.pick('name', { ko: word, ...(raw.length <= 20 && { raw }) }); // 상자는 스무 자까지만 적는다. 넘으면 잘린 이름 대신 한글 이름만 남긴다
  activeButton.classList.add('selected');
  activeButton.setAttribute('aria-pressed', 'true');

  if (chosenEl) {
    renderSyllables(chosenEl, word);
  }
  if (practiceEl) {
    practiceEl.hidden = false;
  }
  if (finishEl) {
    finishEl.hidden = false;
  }

  pen = createPractice({
    word,
    demo: demoEl,
    trace: traceEl,
  });

  scrollToSection(practiceEl);
}

function buildChoiceButton(word) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'choice';
  button.setAttribute('aria-pressed', 'false');

  const koSpan = document.createElement('span');
  koSpan.className = 'ko';
  renderSyllables(koSpan, word);

  const actionSpan = document.createElement('span');
  actionSpan.className = 'action';
  actionSpan.textContent = TEXT_CHOOSE_ACTION;

  button.append(koSpan, actionSpan);
  button.addEventListener('click', () => {
    selectCandidate(word, button);
  });
  return button;
}

function extractCandidates(verdict) {
  const list =
    Array.isArray(verdict?.후보) && verdict.후보.length > 0
      ? verdict.후보
      : typeof verdict?.한글 === 'string' && verdict.한글.length > 0
        ? [verdict.한글]
        : [];
  return list.filter((item) => typeof item === 'string' && item.length > 0).slice(0, 2);
}

function handleNameInput() {
  resetPracticeAndResult();
  if (choicesEl) {
    choicesEl.replaceChildren();
  }

  const raw = nameInput ? nameInput.value : '';
  const verdict = convert(raw);

  if (!verdict || verdict.허용 !== true || raw.trim().length === 0) {
    const reason = typeof verdict?.사유 === 'string' ? verdict.사유 : '';
    const message = reason.includes('전체 이름')
      ? TEXT_REJECT_FULL_NAME
      : TEXT_REJECT_DEFAULT;
    setError(message);
    return;
  }

  const candidates = extractCandidates(verdict);
  if (candidates.length === 0) {
    setError(TEXT_REJECT_DEFAULT);
    return;
  }

  setError('');
  if (choicesEl) {
    for (const candidate of candidates) {
      choicesEl.appendChild(buildChoiceButton(candidate));
    }
  }
}

function handleInkActivity() {
  if (!pen) {
    return;
  }
  invalidatePendingSave();
  hideResult();
  setError('');
}

async function handleSaveClick() {
  if (!pen || !selectedWord || isSaving) {
    return;
  }

  const requestId = ++saveVersion;
  const word = selectedWord;
  const original = nameInput ? nameInput.value.trim() : '';

  isSaving = true;
  if (saveBtn) {
    saveBtn.disabled = true;
  }
  setError('');
  hideResult();

  try {
    const png = await makeCard({
      word,
      original,
      ink: pen.ink(),
    });

    if (requestId !== saveVersion) {
      return;
    }

    isSaving = false;
    if (saveBtn) {
      saveBtn.disabled = false;
    }

    if (typeof png !== 'string' || !png.startsWith('data:image/png')) {
      setError(TEXT_SAVE_ERROR);
      return;
    }

    showCard(png);
  } catch {
    if (requestId !== saveVersion) {
      return;
    }
    isSaving = false;
    if (saveBtn) {
      saveBtn.disabled = false;
    }
    hideResult();
    setError(TEXT_SAVE_ERROR);
  }
}

resetPracticeAndResult();
if (choicesEl) {
  choicesEl.replaceChildren();
}
setError('');
if (!giftInteracted) {
  resetGiftFormFields();
}
window.addEventListener('pageshow', (event) => {
  if (!event.persisted && !giftInteracted) {
    resetGiftFormFields();
  }
});

// 적으셨던 이름이 있으면 칸에 넣어 둔다. 다른 SYNK 앱에서 온 이름이면 까닭과 되돌리기를 칸 아래에 둔다.
function fillKnownName() {
  const known = nameInput.value ? null : me?.seat('이름 칸');
  if (!known || extractCandidates(convert(known.value)).length === 0) return;
  nameInput.value = known.value;
  if (known.from.length === 0) return;
  const line = document.createElement('p');
  line.className = 'because';
  const why = document.createElement('span');
  why.textContent = known.why('mn');
  const undo = document.createElement('button');
  undo.type = 'button';
  undo.textContent = me.words('mn').undo;
  undo.addEventListener('click', () => {
    known.undo();
    line.remove();
    nameInput.value = '';
    resetPracticeAndResult();
    choicesEl?.replaceChildren();
    setError('');
    nameInput.focus();
  });
  line.append(why, undo);
  nameInput.after(line);
  nameInput.addEventListener('input', () => line.remove(), { once: true });
}

if (nameInput) {
  fillKnownName();
  nameInput.addEventListener('input', handleNameInput);
  // 이름을 지우고 마치셨으면 다음에 다시 채우지 않는다.
  nameInput.addEventListener('change', () => { if (!nameInput.value.trim()) me?.pick('name', null); });
  if (nameInput.value.length > 0) {
    handleNameInput();
  }
}

if (traceEl) {
  traceEl.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') {
      if (event.button !== 0) return;
    } else if (event.pointerType === 'touch') {
      if (event.isPrimary === false) return;
    } else if (
      (typeof event.button === 'number' && event.button !== 0) ||
      (event.pointerType === 'pen' && event.isPrimary === false)
    ) {
      return;
    }
    handleInkActivity();
  });
}

if (replayBtn) {
  replayBtn.addEventListener('click', () => {
    if (pen) {
      pen.replay();
    }
  });
}

if (clearBtn) {
  clearBtn.addEventListener('click', () => {
    if (!pen) {
      return;
    }
    handleInkActivity();
    pen.clear();
  });
}

if (saveBtn) {
  saveBtn.addEventListener('click', () => {
    void handleSaveClick();
  });
}

if (shareBtn) {
  shareBtn.addEventListener('click', () => {
    void handleShareClick();
  });
}

if (giftQuoteLink) {
  giftQuoteLink.addEventListener('click', openGift);
}

if (giftForm) {
  giftForm.addEventListener('submit', (event) => {
    void handleGiftSubmit(event);
  });
}

if (giftEditAgainBtn) {
  giftEditAgainBtn.addEventListener('click', handleGiftEditAgain);
}

giftQuantityInput?.addEventListener('input', () => {
  giftInteracted = true;
  setGiftFieldError(giftQuantityErrorEl, '', giftQuantityInput);
  setGiftFieldError(giftSubmitErrorEl, '');
});

if (giftBudgetInput) {
  giftBudgetInput.addEventListener('input', () => {
    giftInteracted = true;
    updateGiftBudgetPreview();
    if (
      document.activeElement === giftBudgetInput ||
      document.activeElement === giftCurrencySelect
    ) {
      ensureGiftControlVisible(giftBudgetInput, giftBudgetPreviewEl);
    }
    if (giftBudgetErrorEl && !giftBudgetErrorEl.hidden) {
      setGiftFieldError(giftBudgetErrorEl, '', giftBudgetInput);
    }
    if (giftSubmitErrorEl && !giftSubmitErrorEl.hidden) {
      setGiftFieldError(giftSubmitErrorEl, '');
    }
  });
}

if (giftCurrencySelect) {
  giftCurrencySelect.addEventListener('change', () => {
    giftInteracted = true;
    updateGiftBudgetPreview();
    if (
      document.activeElement === giftBudgetInput ||
      document.activeElement === giftCurrencySelect
    ) {
      ensureGiftControlVisible(giftBudgetInput, giftBudgetPreviewEl);
    }
    if (giftBudgetErrorEl && !giftBudgetErrorEl.hidden) {
      setGiftFieldError(giftBudgetErrorEl, '', giftBudgetInput);
    }
    if (giftSubmitErrorEl && !giftSubmitErrorEl.hidden) {
      setGiftFieldError(giftSubmitErrorEl, '');
    }
  });
}

if (giftEmailInput) {
  giftEmailInput.addEventListener('input', () => {
    giftInteracted = true;
    if (giftEmailErrorEl && !giftEmailErrorEl.hidden) {
      setGiftFieldError(giftEmailErrorEl, '', giftEmailInput);
    }
    if (giftSubmitErrorEl && !giftSubmitErrorEl.hidden) {
      setGiftFieldError(giftSubmitErrorEl, '');
    }
  });
}

if (giftDateInput) {
  const syncGiftDateMin = () => {
    giftDateInput.min = localTodayISO();
  };
  syncGiftDateMin();
  giftDateInput.addEventListener('pointerdown', syncGiftDateMin);
  giftDateInput.addEventListener('mousedown', syncGiftDateMin);
  giftDateInput.addEventListener('focus', syncGiftDateMin);
  const clearDateError = () => {
    giftInteracted = true;
    if (giftDateErrorEl && !giftDateErrorEl.hidden) {
      setGiftFieldError(giftDateErrorEl, '', giftDateInput);
    }
    if (giftSubmitErrorEl && !giftSubmitErrorEl.hidden) {
      setGiftFieldError(giftSubmitErrorEl, '');
    }
  };
  giftDateInput.addEventListener('input', clearDateError);
  giftDateInput.addEventListener('change', clearDateError);
}

if (giftConsentInput) {
  giftConsentInput.addEventListener('change', () => {
    giftInteracted = true;
    if (giftConsentErrorEl && !giftConsentErrorEl.hidden && giftConsentInput.checked) {
      setGiftFieldError(giftConsentErrorEl, '', giftConsentInput);
    }
    if (giftSubmitErrorEl && !giftSubmitErrorEl.hidden) {
      setGiftFieldError(giftSubmitErrorEl, '');
    }
  });
}

const giftFocusableControls = [
  giftEmailInput,
  giftQuantityInput,
  giftBudgetInput,
  giftCurrencySelect,
  giftDateInput,
  giftConsentInput,
].filter(Boolean);

function isGiftControlPointerTarget(node) {
  if (!node || typeof node.closest !== 'function') {
    return false;
  }
  if (giftFocusableControls.some((control) => control === node || control.contains(node))) {
    return true;
  }
  const label = node.closest('label');
  return Boolean(
    label &&
      giftFocusableControls.some(
        (control) => label.htmlFor === control.id || label.contains(control),
      ),
  );
}

function beginPointerFocus(event) {
  if (!isGiftControlPointerTarget(event.target)) {
    return;
  }
  if (pointerFocusTimer) {
    clearTimeout(pointerFocusTimer);
    pointerFocusTimer = 0;
  }
  isPointerFocusing = true;
}

function endPointerFocus() {
  if (!isPointerFocusing && !pendingFocusControl) {
    return;
  }
  if (pointerFocusTimer) {
    clearTimeout(pointerFocusTimer);
  }
  pointerFocusTimer = setTimeout(() => {
    pointerFocusTimer = 0;
    isPointerFocusing = false;
    const control = pendingFocusControl;
    pendingFocusControl = null;
    if (control && document.activeElement === control) {
      ensureGiftControlVisible(control);
    }
  }, 0);
}

if (giftForm) {
  giftForm.addEventListener('pointerdown', beginPointerFocus);
  giftForm.addEventListener('mousedown', beginPointerFocus);
}
window.addEventListener('pointerup', endPointerFocus, true);
window.addEventListener('pointercancel', endPointerFocus, true);
window.addEventListener('mouseup', endPointerFocus, true);
window.addEventListener(
  'keydown',
  (event) => {
    if (event.key === 'Tab') {
      if (pointerFocusTimer) {
        clearTimeout(pointerFocusTimer);
        pointerFocusTimer = 0;
      }
      isPointerFocusing = false;
      pendingFocusControl = null;
    }
  },
  true,
);

for (const control of giftFocusableControls) {
  control.addEventListener('focus', () => {
    if (isPointerFocusing) {
      pendingFocusControl = control;
      return;
    }
    ensureGiftControlVisible(control);
  });
}

function syncActiveGiftControlVisible() {
  const active = document.activeElement;
  if (active && giftFocusableControls.includes(active)) {
    ensureGiftControlVisible(active);
  }
}

window.addEventListener('resize', syncActiveGiftControlVisible);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncActiveGiftControlVisible);
}

if (reserveLink) {
  reserveLink.addEventListener('click', openReserve);
}
