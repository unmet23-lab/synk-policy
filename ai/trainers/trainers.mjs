const FORM_BASE = 'https://docs.google.com/forms/d/e/1FAIpQLSc4Z1BdhPxMi0bWP7enSganI4xCIsTcCxRJ8EpxiWRxyVfsIg/viewform';
const FORM_GROUP_ENC = 'SHIFT+%C2%B7+%ED%95%99%EA%B5%90%C2%B7%EA%B8%B0%EC%97%85%C2%B7%EA%B8%B0%EA%B4%80+AI+%EA%B0%95%EC%9D%98';

const TRACK_VALUES = Object.freeze({
  core: '실전 교안 트랙 (1,190,000원)',
  certified: '인정 강사 트랙 (1,690,000원)',
  consult: '상담 후 결정',
});

function codeOfTrack(value) {
  if (value === TRACK_VALUES.core) return 'core';
  if (value === TRACK_VALUES.consult) return 'consult';
  return 'certified';
}

function byId(id) {
  return document.getElementById(id);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// WebKit(iOS)에서 숫자 쉼표 뒤 줄바꿈과 여는 괄호 줄 끝 고립을 막는다(textContent는 그대로 유지).
function protectInline(text) {
  return escapeHtml(text).replace(
    /[(\u300c][^\s()\u300c\u300d]+(?:\)|\u300d)?|\d{1,3}(?:,\d{3})+(?:원|개|크레딧|시간|명|회|건)?(?:\)|\u300d)?/g,
    (m) => '<span class="nw">' + m + '</span>'
  );
}

function scrollIfHidden(checkEl, scrollTarget) {
  if (!checkEl) return;
  const r = checkEl.getBoundingClientRect();
  const topLimit = 12;
  const bottomLimit = window.innerHeight - (window.innerWidth <= 560 ? 78 : 16);
  if (r.top < topLimit || r.bottom > bottomLimit) {
    const target = scrollTarget || checkEl;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
}

function focusSafely(el) {
  if (!el || typeof el.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch (e) {
    el.focus();
  }
}

// 1. 사전 대기 및 상담 경로(안내 모듈 로드와 무관하게 즉시 작동)
let chosenTrack = TRACK_VALUES.certified;
let userPickedTrack = false;
const pickButtons = Array.prototype.slice.call(document.querySelectorAll('.track-pick button'));
const mailApply = byId('mailApply');
const formApply = byId('formApply');

function syncApplyLinks() {
  const subject = '[SYNK SHIFT 강사 양성 1기 대기 및 상담] ' + chosenTrack;
  const bodyLines = [
    '희망 트랙: ' + chosenTrack,
    '현재 하시는 일과 AI 또는 강의 경험: ',
    '궁금한 점: ',
    '',
    '(안내) 신청만으로 결제되지 않습니다. 제3자 개인정보나 민감 자료는 적지 마십시오.',
  ].join('\r\n');

  if (mailApply) {
    mailApply.href = 'mailto:hello@synk.im?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(bodyLines);
  }
  if (formApply) {
    const memo = '[강사1기 사전 신청]\n과정: SYNK SHIFT 4주 강사 양성\n희망 트랙: ' + chosenTrack + '\n현재 일과 AI 또는 강의 경험:\n궁금한 점:';
    formApply.href = FORM_BASE + '?usp=pp_url&entry.1425474537=' + FORM_GROUP_ENC + '&entry.1372278933=' + encodeURIComponent(memo);
  }
}

function syncTrackQuery(value, forceHash) {
  if (!window.history || typeof window.history.replaceState !== 'function') return;
  try {
    const u = new URL(window.location.href);
    u.searchParams.set('track', codeOfTrack(value));
    if (forceHash) u.hash = forceHash;
    window.history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch (e) {
    // 주소 갱신이 제한된 환경에서는 무시
  }
}

function selectTrack(value, fromUser, updateUrl, forceHash) {
  chosenTrack = value;
  if (fromUser) userPickedTrack = true;
  for (let i = 0; i < pickButtons.length; i++) {
    pickButtons[i].setAttribute('aria-pressed', String(pickButtons[i].dataset.pick === value));
  }
  syncApplyLinks();
  if (updateUrl) syncTrackQuery(value, forceHash);
}

function syncTrackFromUrl() {
  try {
    const param = new URLSearchParams(window.location.search).get('track');
    if (param && Object.prototype.hasOwnProperty.call(TRACK_VALUES, param)) {
      selectTrack(TRACK_VALUES[param], true, false);
      return;
    }
  } catch (e) {
    // 기본값 사용
  }
  selectTrack(TRACK_VALUES.certified, false, false);
}
syncTrackFromUrl();
window.addEventListener('popstate', syncTrackFromUrl);
window.addEventListener('hashchange', syncTrackFromUrl);

for (let i = 0; i < pickButtons.length; i++) {
  pickButtons[i].addEventListener('click', (e) => {
    selectTrack(e.currentTarget.dataset.pick, true, true);
  });
}

// 확인된 클립보드 복사 (재시도 시작 즉시 이전 완료 안내 제거, 실제 성공 시에만 완료 표시)
const copyMail = byId('copyMail');
const mailAddress = byId('mailAddress');
const copyStatus = byId('copyStatus');
let copySeq = 0;

if (copyMail && mailAddress && copyStatus) {
  copyMail.addEventListener('click', () => {
    const seq = ++copySeq;
    const text = mailAddress.value;
    copyStatus.textContent = '주소를 복사하는 중입니다.';

    const fallbackSelect = () => {
      if (seq !== copySeq) return;
      const r = mailAddress.getBoundingClientRect();
      if (r.top >= 0 && r.bottom <= window.innerHeight) { mailAddress.focus(); mailAddress.select(); }
      copyStatus.textContent = '주소를 선택해 두었습니다. 직접 복사해 주십시오.';
    };

    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      fallbackSelect();
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      fallbackSelect();
    }, 2000);

    navigator.clipboard.writeText(text).then(() => {
      if (settled || seq !== copySeq) return;
      settled = true;
      clearTimeout(timer);
      copyStatus.textContent = 'hello@synk.im 주소를 복사했습니다.';
    }, () => {
      if (settled || seq !== copySeq) return;
      settled = true;
      clearTimeout(timer);
      fallbackSelect();
    });
  });
}

// 신청 트랙 링크 클릭(일반 클릭은 현재 창에서 부드럽게 이동, 보조키/새 탭은 ?track= 주소로 새 문서 열기)
document.addEventListener('click', (e) => {
  const pickLink = e.target.closest('[data-select-track]');
  if (!pickLink) return;
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  selectTrack(pickLink.dataset.selectTrack, true, true, '#ask');
  const ask = byId('ask');
  if (ask) {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ask.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    focusSafely(document.querySelector('.track-pick button[aria-pressed="true"]') || mailApply);
  }
});

// 2. 인터랙션 콘텐츠 모듈 동적 로드 (실패해도 정적 정가, 패키지, 신청 경로 유지)
import('./copy.mjs').then((mod) => {
  const C = mod.TRAINER_COPY;
  hydrateInteractive(C);
}).catch(() => {
  const foot = byId('docFoot');
  if (foot) foot.textContent = '일부 상세 탭을 불러오지 못했습니다. 새로고침해 확인하거나 아래 신청 경로를 이용해 주십시오.';
  const fb = byId('audFb');
  if (fb) {
    const bEl = fb.querySelector('b');
    const pEl = fb.querySelector('p');
    if (bEl) bEl.textContent = '시강 점검 자료를 불러오지 못했습니다';
    if (pEl) pEl.textContent = '새로고침해 다시 확인하시거나 아래 사전 대기 및 상담 신청 경로를 이용해 주십시오.';
  }
});

function hydrateInteractive(C) {
  // 2-1. 995,800원 시작 꾸러미 및 수업 상자 4종 실물 해부대
  const boxNav = byId('boxNav');
  const mobBar = byId('mobBar');
  let boxIndex = 0;

  if (boxNav && mobBar) {
    boxNav.innerHTML = C.teachingBox.map((b, i) => (
      '<button type="button" role="tab" data-box-i="' + i + '" aria-selected="' + (i === 0 ? 'true' : 'false') + '">' +
        '<span class="no">' + escapeHtml(b.no) + '</span>' +
        '<span class="nm">' + protectInline(b.name) + '</span>' +
        '<span class="sh">' + protectInline(b.short) + '</span>' +
      '</button>'
    )).join('');

    mobBar.innerHTML = C.teachingBox.map((b, i) => (
      '<button type="button" data-box-i="' + i + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' +
        escapeHtml(b.mobLabel) +
      '</button>'
    )).join('') + '<a class="go-cta" href="#ask">신청</a>';
  }

  function renderBox(i, userTriggered) {
    boxIndex = ((i % C.teachingBox.length) + C.teachingBox.length) % C.teachingBox.length;
    const b = C.teachingBox[boxIndex];
    const buttons = document.querySelectorAll('[data-box-i]');
    for (let j = 0; j < buttons.length; j++) {
      const attr = buttons[j].getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed';
      buttons[j].setAttribute(attr, String(Number(buttons[j].dataset.boxI) === boxIndex));
    }
    const kicker = byId('docKicker');
    const file = byId('docFile');
    const img = byId('docImg');
    const title = byId('docTitle');
    const desc = byId('docDesc');
    const sheet = byId('docSheet');
    const foot = byId('docFoot');
    if (kicker) kicker.textContent = '전원 지급 및 수업 상자 ' + b.no + ' / 04';
    if (file) file.innerHTML = protectInline(b.fileLabel);
    if (img) {
      img.src = b.img;
      img.alt = b.alt;
    }
    if (title) title.innerHTML = protectInline(b.previewTitle);
    if (desc) desc.innerHTML = protectInline(b.desc);
    if (sheet) {
      sheet.innerHTML = b.rows.map((r) => (
        '<div class="doc-row"><span class="t">' + protectInline(r.t) + '</span><span class="k">' + protectInline(r.k) + '</span><span class="v">' + protectInline(r.v) + '</span></div>'
      )).join('');
    }
    if (foot) foot.innerHTML = protectInline(b.foot);
    if (userTriggered) {
      scrollIfHidden(title, byId('docStage'));
    }
  }

  renderBox(0, false);

  const nextDoc = byId('nextDoc');
  if (nextDoc) {
    nextDoc.addEventListener('click', () => renderBox(boxIndex + 1, true));
  }

  // 2-2. 995,800원 영수증, 3단계 지급, 증거, 4주 커리큘럼, 트랙, 경계 렌더
  const receiptRows = byId('receiptRows');
  if (receiptRows) {
    receiptRows.innerHTML = C.benefitReceipt.items.map((it) => (
      '<div class="rc-row">' +
        '<span class="rc-no">' + escapeHtml(it.no) + '</span>' +
        '<h3>' + protectInline(it.title) + '</h3>' +
        '<span class="rc-price">' + protectInline(it.price) + '</span>' +
        '<p>' + protectInline(it.detail) + '</p>' +
      '</div>'
    )).join('');
  }

  const dripRows = byId('dripRows');
  if (dripRows) {
    dripRows.innerHTML = C.benefitReceipt.schedule.map((s) => (
      '<div class="drip-row"><span class="st">' + escapeHtml(s.stage) + '</span><span class="wh">' + protectInline(s.when) + '</span><span class="it">' + protectInline(s.items) + '</span></div>'
    )).join('');
  }

  const rcNotices = byId('rcNotices');
  if (rcNotices) {
    rcNotices.innerHTML = C.benefitReceipt.notices.map((n) => '<p>' + protectInline(n) + '</p>').join('');
  }

  const evAwards = byId('evAwards');
  if (evAwards) {
    evAwards.innerHTML = C.evidence.instructor.awards.map((a) => '<li>' + protectInline(a) + '</li>').join('');
  }

  const weekList = byId('weekList');
  if (weekList) {
    weekList.innerHTML = C.weeks.map((w) => (
      '<div class="ed-week"><span class="w">' + escapeHtml(w.w) + '</span><div><h3>' + protectInline(w.title) + '</h3><p>' + protectInline(w.desc) + '</p></div></div>'
    )).join('');
  }

  const trackList = byId('trackList');
  if (trackList) {
    trackList.innerHTML = C.tracks.map((t, i) => (
      '<article class="ed-track ' + (i === 1 ? 'hi' : '') + '">' +
        '<div>' +
          '<div class="tp"><h3>' + escapeHtml(t.name) + '</h3><span style="font-size:13px;font-weight:700">' + escapeHtml(t.seats) + '</span></div>' +
          '<p class="pr mono">' + protectInline(t.price) + '</p>' +
          '<p class="qt">' + protectInline(t.quota) + '</p>' +
          '<p class="for">' + protectInline(t.forWho) + '</p>' +
          '<ul>' + t.includes.map((x) => '<li>' + protectInline(x) + '</li>').join('') + '</ul>' +
          '<p class="val-note">' + protectInline(t.valueNote) + '</p>' +
        '</div>' +
        '<a class="s-cta ' + (i === 1 ? 'solid-dark' : 'yellow') + '" href="?track=' + escapeHtml(t.id) + '#ask" data-select-track="' + escapeHtml(t.pickValue) + '">' + escapeHtml(t.name) + ' 대기 신청</a>' +
      '</article>'
    )).join('');
  }

  const boundList = byId('boundList');
  if (boundList) {
    boundList.innerHTML = C.boundaries.map((b) => (
      '<div class="ed-bound"><h3>' + protectInline(b.title) + '</h3><p>' + protectInline(b.desc) + '</p></div>'
    )).join('');
  }

  const fitList = byId('fitList');
  if (fitList) {
    fitList.innerHTML = C.fitFor.map((x) => '<li>' + protectInline(x) + '</li>').join('');
  }
  const notForList = byId('notForList');
  if (notForList) {
    notForList.innerHTML = C.notFor.map((x) => '<li>' + protectInline(x) + '</li>').join('');
  }

  // 2-3. 15초 시강 점검 (세 장면 모두 답해야 채점, 필수 통과 항목 검증, 초점과 스크롤 유지)
  let audStep = 0;
  let audAnswers = [null, null, null];
  const audTabs = byId('audTabs');
  const audBody = byId('audBody');
  const audResult = byId('audResult');
  const audNext = byId('audNext');

  function firstUnanswered(afterIdx) {
    const n = C.auditionCases.length;
    for (let k = afterIdx + 1; k < n; k++) {
      if (!audAnswers[k]) return k;
    }
    for (let k = 0; k <= afterIdx && k < n; k++) {
      if (!audAnswers[k]) return k;
    }
    return -1;
  }

  function renderAudTabs() {
    if (!audTabs) return;
    const doneView = audResult && !audResult.hidden;
    audTabs.innerHTML = C.auditionCases.map((c, i) => (
      '<button type="button" class="aud-tab ' + (audAnswers[i] ? 'done' : '') + '" data-aud-step="' + i + '" aria-current="' + (!doneView && i === audStep ? 'true' : 'false') + '">' +
        escapeHtml(c.time) + ' / 0' + (i + 1) +
      '</button>'
    )).join('');
  }

  function renderAudStep(i, opts) {
    const options = opts || {};
    audStep = i;
    if (audResult) audResult.hidden = true;
    if (audBody) audBody.hidden = false;
    const item = C.auditionCases[audStep];
    const tm = byId('audTime');
    const rl = byId('audRule');
    const sc = byId('audScene');
    const pr = byId('audPrompt');
    const chBox = byId('audChoices');
    const fb = byId('audFb');
    if (tm) tm.textContent = '시강 ' + item.time;
    if (rl) rl.innerHTML = protectInline(item.rule);
    if (sc) sc.innerHTML = protectInline(item.scene);
    if (pr) pr.innerHTML = protectInline(item.prompt);

    const picked = audAnswers[audStep];
    if (chBox) {
      chBox.innerHTML = item.choices.map((ch, ci) => {
        const cls = picked === ch.id ? (ch.score === 2 ? 'picked-pass' : 'picked-warn') : '';
        return '<button type="button" class="choice-btn ' + cls + '" data-aud-ch="' + escapeHtml(ch.id) + '">' +
          '<span class="ch-k">선택 ' + (ci === 0 ? 'A' : 'B') + '</span>' +
          '<span class="ch-t">' + protectInline(ch.text) + '</span>' +
        '</button>';
      }).join('');
    }

    if (fb) {
      const bEl = fb.querySelector('b');
      const pEl = fb.querySelector('p');
      if (picked) {
        let chosen = null;
        for (let j = 0; j < item.choices.length; j++) {
          if (item.choices[j].id === picked) chosen = item.choices[j];
        }
        if (bEl && chosen) bEl.innerHTML = protectInline(chosen.verdict);
        if (pEl && chosen) pEl.innerHTML = protectInline(chosen.feedback);
        if (audNext) {
          const missing = firstUnanswered(audStep);
          audNext.hidden = false;
          if (missing === -1) {
            audNext.textContent = '내 시강 점수 확인하기';
          } else if (missing > audStep) {
            audNext.textContent = '다음 장면 보기';
          } else {
            audNext.textContent = '남은 장면 0' + (missing + 1) + ' 보기';
          }
        }
      } else {
        if (bEl) bEl.textContent = '평소 가르치는 방식에 가까운 선택지를 눌러 보십시오';
        if (pEl) pEl.textContent = '세 장면 모두 답하면 내 강사 준비도 점수와 추천 트랙이 바로 나옵니다.';
        if (audNext) audNext.hidden = true;
      }
    }
    renderAudTabs();

    if (options.ensureVisible) {
      scrollIfHidden(sc, audTabs || byId('audition'));
    }
    if (options.focusTarget === 'choice') {
      const targetBtn = options.choiceId
        ? document.querySelector('#audChoices [data-aud-ch="' + options.choiceId + '"]')
        : document.querySelector('#audChoices .choice-btn');
      focusSafely(targetBtn);
    } else if (options.focusTarget === 'tab') {
      focusSafely(document.querySelector('#audTabs [data-aud-step="' + audStep + '"]'));
    }
  }

  function showAudResult() {
    const missing = firstUnanswered(-1);
    if (missing !== -1) {
      renderAudStep(missing, { focusTarget: 'choice', ensureVisible: true });
      return;
    }

    let total = 0;
    for (let i = 0; i < C.auditionCases.length; i++) {
      const item = C.auditionCases[i];
      for (let j = 0; j < item.choices.length; j++) {
        if (item.choices[j].id === audAnswers[i]) total += item.choices[j].score;
      }
    }
    const passedMandatoryEvidence = audAnswers[1] === 'b';
    const qualifyCertified = passedMandatoryEvidence && total === 6;

    if (audBody) audBody.hidden = true;
    if (audResult) audResult.hidden = false;
    const numEl = byId('scoreNum');
    const titleEl = byId('scoreTitle');
    const descEl = byId('scoreDesc');
    const ctaEl = byId('scoreCta');
    if (numEl) numEl.innerHTML = String(total) + '<small>/ 6점</small>';

    const recommended = qualifyCertified ? TRACK_VALUES.certified : TRACK_VALUES.core;
    if (qualifyCertified) {
      if (titleEl) titleEl.textContent = '세 장면 점검이 끝났습니다. 인정 강사 트랙을 권합니다.';
      if (descEl) descEl.innerHTML = protectInline('근거 대조와 수강생 직접 실행 기준을 이미 잘 짚으셨습니다. 인정 강사 트랙(169만 원, 정가 995,800원 상당 전자책과 솔리오 패키지 전원 지급)에서 양유호 대표 1대1 첨삭을 거쳐 공식 심사에 바로 도전해 보십시오.');
    } else if (!passedMandatoryEvidence && total >= 4) {
      if (titleEl) titleEl.textContent = '세 장면 점검이 끝났습니다. 실전 교안 트랙부터 권합니다.';
      if (descEl) descEl.innerHTML = protectInline('직접 실행 감각은 좋지만 필수 통과 항목인 근거 오류 정지(장면 02)에서 강사가 대신 해결해 주셨습니다. 실전 교안 트랙(119만 원, 정가 995,800원 상당 전자책과 솔리오 패키지 전원 지급)에서 원문 대조 복구 교수법부터 다져 보십시오. 공식 심사 응시 자격은 인정 강사 트랙(169만 원)에 포함되어 있습니다.');
    } else {
      if (titleEl) titleEl.textContent = '세 장면 점검이 끝났습니다. 실전 교안 트랙부터 권합니다.';
      if (descEl) descEl.innerHTML = protectInline('현장에서 수강생 대신 눌러 주거나 근거 대조를 넘기는 습관만 바로잡아도 강의 수준이 확 달라집니다. 실전 교안 트랙(119만 원, 정가 995,800원 상당 전자책과 솔리오 패키지 전원 지급)에서 수업 상자 1호와 복구 교수법부터 다져 보십시오.');
    }
    if (ctaEl) {
      ctaEl.setAttribute('data-select-track', recommended);
      ctaEl.href = '?track=' + codeOfTrack(recommended) + '#ask';
    }
    if (!userPickedTrack) {
      selectTrack(recommended, false, false);
    }
    renderAudTabs();
    scrollIfHidden(numEl, audResult);
    focusSafely(ctaEl);
  }

  if (audNext) {
    audNext.addEventListener('click', () => {
      const missing = firstUnanswered(audStep);
      if (missing !== -1) {
        renderAudStep(missing, { focusTarget: 'choice', ensureVisible: true });
      } else {
        showAudResult();
      }
    });
  }
  const audRetry = byId('audRetry');
  if (audRetry) {
    audRetry.addEventListener('click', () => {
      audAnswers = [null, null, null];
      renderAudStep(0, { focusTarget: 'choice', ensureVisible: true });
    });
  }
  renderAudStep(0, { focusTarget: null, ensureVisible: false });
  const hashEl = window.location.hash ? byId(window.location.hash.slice(1)) : null;
  if (hashEl) {
    const de = document.documentElement;
    de.style.scrollBehavior = 'auto'; hashEl.scrollIntoView({ block: 'start' }); de.style.scrollBehavior = '';
  }

  document.addEventListener('keydown', (e) => {
    const tab = e.target.closest && e.target.closest('[data-box-i]');
    if (!tab) return;
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const nextIdx = (Number(tab.dataset.boxI) + d + C.teachingBox.length) % C.teachingBox.length;
    focusSafely(tab.parentElement && tab.parentElement.querySelector('[data-box-i="' + nextIdx + '"]'));
  });

  // 인터랙션 영역 클릭 위임
  document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-box-i]');
    if (tab) {
      renderBox(Number(tab.dataset.boxI), true);
      return;
    }
    const audCh = e.target.closest('[data-aud-ch]');
    if (audCh) {
      const chosenId = audCh.dataset.audCh;
      audAnswers[audStep] = chosenId;
      renderAudStep(audStep, { focusTarget: 'choice', choiceId: chosenId, ensureVisible: false });
      return;
    }
    const audStepBtn = e.target.closest('[data-aud-step]');
    if (audStepBtn) {
      renderAudStep(Number(audStepBtn.dataset.audStep), { focusTarget: 'tab', ensureVisible: false });
    }
  });
}
