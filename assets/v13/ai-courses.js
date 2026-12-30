// synk.im /ai/ 출강 과정과 커리큘럼. 과정 데이터는 라이브 /ai/ 정본을 그대로 옮겼다.
// 대상 단추로 과정을 거르고, 과정을 고르면 상세 판을 바꾸고, 고른 과정을 #ask 문의 메일에 잇는다.
(() => {
const C = [
{"id":"talk","no":"01","cat":"AI 특강","aud":["company","public"],"title":"비개발자를 위한 실전 AI 업무 활용","worry":"AI를 써 봤지만 실제 업무에 못 쓰고 있을 때","who":"기업과 기관의 전 직원","time":"2시간","cap":"30명 이내","out":["업무 메일, 회의록, 자료 요약 중 바로 쓸 글 1건","내용만 바꿔 AI에게 바로 시키는 요청 문장 양식"],"steps":[[15,"강사가 실제 사무 업무를 AI로 처리하는 과정 보기"],[20,"같은 일을 여러 AI에 시켜 보고 도구별 강점 비교하기"],[45,"보안 수칙 확인 뒤 메일, 회의록 등 내 일 1건 다듬기"],[20,"결과물에서 틀린 숫자와 거짓 정보 직접 걸러내기"],[20,"내 일에 바로 써 볼 과제를 정리하고 궁금한 점 묻기"]],"prep":"무료 AI 계정 1개, 노트북이나 스마트폰. 31명 이상은 강사 시연 중심으로 진행합니다."},
{"id":"report","no":"02","cat":"문서 실습","aud":["company","public"],"title":"AI 문서와 보고서","worry":"보고서와 공문 초안을 쓰는 데 매번 시간을 뺏길 때","who":"매주 보고서와 공문, 업무 메일을 쓰는 사무직과 공무원","time":"2~4시간","cap":"20명 이내","out":["우리 조직 양식에 맞춘 1페이지 보고서 초안","문서 종류별로 바로 꺼내 AI에게 시키는 문장 양식","숫자와 사실이 원본과 맞는지 확인하는 문서 점검표"],"steps":[[15,"다듬기 전후 보고서를 보며 문장과 구성 비교하기"],[25,"메모와 회의록을 AI에 넣어 보고서 목차와 뼈대 잡기"],[35,"우리 조직의 양식과 문체에 맞춰 보고서 초안 완성하기"],[25,"원본 자료와 맞춰 보며 숫자, 날짜, 고유명사 확인하기"],[20,"완성한 보고서를 공유용 메일과 짧은 요약본으로 바꾸기"]],"prep":"무료 AI 계정 1개와 빈 보고서 양식. 내부 자료 대신 강사가 준비한 예제로 안전하게 실습합니다."},
{"id":"automation","no":"03","cat":"자동화 워크숍","aud":["company","shop"],"title":"AI 업무 자동화 입문","worry":"매주 되풀이되는 단순 업무를 AI에게 맡기고 싶을 때","who":"반복 업무가 많은 실무자와 팀장, 1인 창업가, 소상공인","time":"4시간","cap":"12명 이내","out":["매주 반복하는 업무를 AI에게 시키는 전용 문장","정해진 일정에 맞춰 돌아가는 업무 자동화 설계안","문제가 생기면 작업을 멈추는 기준과 담당자 점검 안내서"],"steps":[[35,"사례를 본 뒤 주간 정리, 답장 등 반복 업무 1건 고르기"],[45,"고른 일을 AI에게 먼저 시켜 보고 결과물 양식 고정하기"],[45,"문제가 생길 때 작업을 멈추는 기준과 금지 규칙 세우기"],[35,"정해진 일정에 맞춰 실행되거나 알림이 오게 연결하기"],[45,"틀린 자료를 넣어 제때 멈추는지 시험하고 점검 안내서 쓰기"],[15,"완성한 자동화 흐름을 함께 보고 내 업무 적용 계획 세우기"]],"prep":"무료 AI 계정 1개와 매주 반복하는 일 목록. 기본적인 AI 사용 경험이 있는 분께 권합니다."},
{"id":"maker","no":"04","cat":"바이브코딩","aud":["company","shop"],"title":"코딩 없이 내 도구 만들기","worry":"개발자 없이 내 일에 바로 쓸 맞춤 도구가 필요할 때","who":"코딩 경험이 없는 직장인, 기획자, 1인 창업가, 소상공인","time":"4시간","cap":"12명 이내","out":["공유 링크나 파일로 인터넷 창에서 여는 웹 도구 1종","오류를 잡고 기능을 더할 때 AI에게 시키는 문장 안내서","새 도구를 혼자 만들 때 AI에게 시키는 설계 문장"],"steps":[[20,"짧게 시켰을 때와 기능을 자세히 적었을 때의 결과 비교하기"],[35,"도구에 넣을 핵심 기능과 잘 작동하는지 확인할 목록 적기"],[25,"설치 없이 인터넷 창에서 AI에 시켜 첫 작동 버전 만들기"],[60,"실행 오류를 잡고 쓰기 편하게 다듬기를 3회 반복하기"],[10,"공유 링크를 만들고 인터넷 창에서 여는 파일로 저장하기"],[50,"참여자끼리 서로 써 보며 막히는 부분 바로 고치기"],[20,"AI에 시킬 설계 문장을 정리하고 다른 업무 응용법 익히기"]],"prep":"노트북과 무료 AI 계정 1개. 로그인, 결제 연동 없이 한 화면에서 쓰는 도구를 만듭니다."},
{"id":"video","no":"05","cat":"영상 워크숍","aud":["shop"],"title":"AI 브랜드 광고 영상 제작","worry":"AI 영상이 어색해 실제 홍보에 쓰기 망설여질 때","who":"만 18세 이상 소상공인, 1인 마케터, 예비 창업가, 입문자","time":"4시간","cap":"6~8명","out":["4컷으로 이어지는 15초 세로형 브랜드 광고 영상 1편","영상을 올리기 전에 확인하는 완성도 점검표"],"steps":[[null,"브랜드 특징을 담아 15초 세로 광고 4컷 장면 짜기"],[null,"웹 이미지 도구로 색감과 분위기를 맞춘 장면 4컷 만들기"],[null,"웹 영상 도구로 각 장면에 자연스러운 움직임 넣기"],[null,"4컷을 이어 붙이고 자막을 넣어 15초 세로 광고 완성하기"],[null,"함께 보며 가장 어색한 한 컷을 다시 만들어 보완하기"]],"prep":"무료 웹 이미지, 영상 도구 계정과 홍보할 제품 자료를 준비합니다. AI 가상인물 표기와 저작권 원칙을 지킵니다."},
{"id":"promo","no":"06","cat":"소상공인 실습","aud":["shop","public"],"title":"소상공인 AI 마케팅 콘텐츠 제작","worry":"매장 홍보글과 고객 리뷰 답장을 혼자 쓰기 벅찰 때","who":"소상공인, 1인 사업자, 지자체와 소상공인 지원기관","time":"2시간","cap":"20명 이내","out":["포털에 올리는 우리 매장과 브랜드 소개글","바로 쓰는 SNS 홍보 게시글 3편","실제 제품 사진을 살려 만든 홍보 이미지 1장","상황별 리뷰 답글 문구와 AI에게 시키는 문장 모음"],"steps":[[20,"우리 매장 강점을 한 문장으로 적고 기존 소개글 점검하기"],[10,"AI 사용 표기 기준과 고객 개인정보 보호 원칙 확인하기"],[25,"포털 매장 소개글을 쓰고 자연스러운 말투로 다듬기"],[15,"완성한 소개글을 바탕으로 SNS 홍보글 3편 쓰기"],[20,"제품 사진을 보정하고 실물보다 과장되지 않았는지 점검하기"],[12,"칭찬 리뷰와 아쉬운 리뷰에 맞춘 답글 양식 만들기"],[8,"AI에 시킬 전용 문장을 저장하고 다음 주 게시 일정 정하기"]],"prep":"스마트폰과 제품 사진 5장, 대표 메뉴와 가격표를 준비합니다. 지자체와 소상공인 지원기관 교육으로도 운영합니다."},
];
const F = ['단일 특별강의', '실무 집중 워크숍', '하루 마스터 과정', '기관 맞춤 및 4주 과정'];
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const MAIL = 'hello@synk.im';
// note: 60초 진단에서 이어받은 조건 한 줄(개인정보 없음). 비어 있으면 예전과 1바이트도 다르지 않다
function mailHref(sel, note) {
  const base = '대상:\r\n희망 시간:\r\n예상 인원:\r\n일정:\r\n';
  const subject = sel ? 'AI 출강 문의: ' + sel.label : 'AI 출강 문의';
  const plain = sel ? '선택한 ' + sel.kind + ': ' + sel.label + '\r\n\r\n' + base : base;
  const body = note ? plain + '\r\n' + note : plain;
  return 'mailto:' + MAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}
const askHref = (kind, label) => '?askKind=' + encodeURIComponent(kind) + '&askLabel=' + encodeURIComponent(label) + '#ask';
function stageHTML(c) {
  const hasMin = c.steps.some((s) => s[0] != null);
  return '<p class="cur-meta"><span class="cur-no">' + esc(c.no) + '</span><span>' + esc(c.cat) + '</span></p>'
    + '<h3 id="curStageTitle">' + esc(c.title) + '</h3>'
    + '<p class="cur-worry">' + esc(c.worry) + '</p>'
    + '<dl class="cur-spec">'
    + '<div><dt>교육 대상</dt><dd>' + esc(c.who) + '</dd></div>'
    + '<div><dt>소요 시간</dt><dd>' + esc(c.time) + '</dd></div>'
    + '<div><dt>권장 정원</dt><dd>' + esc(c.cap) + '</dd></div>'
    + '</dl>'
    + '<div class="cur-out"><h4>실습 결과물</h4><ul>' + c.out.map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul></div>'
    + '<details class="cur-more"><summary>수업 진행 순서와 준비사항</summary>'
    + '<ol class="cur-steps' + (hasMin ? '' : ' no-min') + '">'
    + c.steps.map((s) => '<li><span>' + esc(s[1]) + '</span>' + (s[0] != null ? '<span class="cur-min">' + s[0] + '분</span>' : '') + '</li>').join('')
    + '</ol>'
    + '<p class="cur-prep"><b>준비사항</b><span>' + esc(c.prep) + '</span></p>'
    + '</details>'
    + '<a class="cur-go" href="' + esc(askHref('과정', c.title)) + '" data-ask-kind="과정" data-ask-label="' + esc(c.title) + '">이 과정으로 문의하기 <span aria-hidden="true">→</span></a>';
}
if (typeof document === 'undefined') { if (typeof module !== 'undefined') module.exports = { C, F, stageHTML, mailHref, askHref }; return; }

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 출강 문의(#ask): 고른 과정을 표시 바와 메일 제목, 본문에 잇는다
const ctx = $('#mailCtx'), ctxTxt = $('#mailCtxText'), mbtn = $('#mailBtn'), askEl = $('#ask');
const validAsk = (k, l) => (k === '출강 과정' && F.includes(l)) || (k === '과정' && C.some((c) => c.title === l));
let askSel = null, diagNote = '';
const setCtx = (sel) => {
  askSel = sel;
  if (mbtn) mbtn.href = mailHref(sel, diagNote);
  if (!ctx || !ctxTxt) return;
  if (sel) { ctxTxt.textContent = '선택한 ' + sel.kind + ': ' + sel.label; ctx.hidden = false; }
  else { ctxTxt.textContent = ''; ctx.hidden = true; }
};
const syncFromUrl = () => {
  const p = new URLSearchParams(location.search);
  setCtx(validAsk(p.get('askKind'), p.get('askLabel')) ? { kind: p.get('askKind'), label: p.get('askLabel') } : null);
};
syncFromUrl();
addEventListener('popstate', syncFromUrl);
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('[data-ask-label]');
  if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (!validAsk(a.dataset.askKind, a.dataset.askLabel)) return;
  e.preventDefault();
  setCtx({ kind: a.dataset.askKind, label: a.dataset.askLabel });
  const next = a.getAttribute('href');
  if (next && location.search + location.hash !== next) { try { history.pushState(null, '', next); } catch { /* 주소만 못 바꾼다 */ } }
  if (askEl) { askEl.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); askEl.focus({ preventScroll: true }); }
});
const clr = $('#mailCtxClear');
if (clr) clr.addEventListener('click', () => {
  setCtx(null);
  if (location.search) { try { history.pushState(null, '', location.pathname + '#ask'); } catch { /* 그대로 둔다 */ } }
  if (mbtn) mbtn.focus({ preventScroll: true }); else if (askEl) askEl.focus({ preventScroll: true });
});

// 60초 진단 이어받기(diag-handoff.js)가 부르는 훅: 탭과 과정 고르기, 문의 메일 끝의 진단 조건 한 줄, 과정 문의로 바로 가기
const cur = { selectCourse: null };
window.__synkAi = {
  selectCourse(tabId, courseId) { if (cur.selectCourse) cur.selectCourse(tabId, courseId); },
  setDiagNote(text) {
    diagNote = typeof text === 'string' ? text : '';
    if (mbtn) mbtn.href = mailHref(askSel, diagNote);
  },
  askCourse(title) {
    if (!validAsk('과정', title)) return;
    setCtx({ kind: '과정', label: title });
    if (askEl) { askEl.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); askEl.focus({ preventScroll: true }); }
  },
};

// 커리큘럼(#curriculum): 대상 단추로 거르고, 과정을 고르면 상세 판이 바뀐다
const sec = $('#curriculum');
if (!sec) return;
const tabs = $$('[role=tab]', sec), rows = $$('.cur-row', sec), stage = $('#curStage', sec), panel = $('#curPanel', sec);
if (!tabs.length || !rows.length || !stage) return;
let sel = (rows.find((r) => r.getAttribute('aria-current') === 'true') || rows[0]).dataset.id;
const show = (id) => {
  const c = C.find((x) => x.id === id);
  if (!c) return;
  sel = id;
  rows.forEach((r) => {
    if (r.dataset.id === id) r.setAttribute('aria-current', 'true');
    else r.removeAttribute('aria-current');
  });
  stage.innerHTML = stageHTML(c);
};
const pick = (b, focus) => {
  const aud = b.dataset.aud;
  tabs.forEach((t) => { const on = t === b; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
  if (panel) panel.setAttribute('aria-labelledby', b.id);
  rows.forEach((r) => { const c = C.find((x) => x.id === r.dataset.id); r.parentNode.hidden = !!aud && !c.aud.includes(aud); });
  const vis = rows.filter((r) => !r.parentNode.hidden);
  if (vis.length && !vis.some((r) => r.dataset.id === sel)) show(vis[0].dataset.id);
  if (focus) b.focus();
};
tabs.forEach((b, i) => {
  b.addEventListener('click', () => pick(b));
  b.addEventListener('keydown', (e) => {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); pick(tabs[e.key === 'Home' ? 0 : tabs.length - 1], true); return; }
    if (k) { e.preventDefault(); pick(tabs[(i + k + tabs.length) % tabs.length], true); }
  });
});
cur.selectCourse = (tabId, courseId) => {
  const b = tabs.find((t) => t.id === tabId);
  if (b) pick(b);
  const row = rows.find((r) => r.dataset.id === courseId);
  if (row && !row.parentNode.hidden) show(courseId);
};
rows.forEach((r) => r.addEventListener('click', () => {
  show(r.dataset.id);
  if (innerWidth <= 860) stage.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
}));
})();

// 강사진 줄: 누르면 그 자리에서 포트폴리오가 펼쳐진다. 한 번에 한 사람만 열린다.
// 위쪽 칸이 접히거나 펼쳐져도 누른 줄이 화면에서 튀지 않게 그 줄의 화면 위치를 그대로 지킨다.
(() => {
  if (typeof document === 'undefined') return;
  const items = [...document.querySelectorAll('.ip-item')];
  if (!items.length) return;
  const set = (target) => items.forEach((it) => {
    const open = it === target;
    it.classList.toggle('is-open', open);
    it.querySelector('.ip-row').setAttribute('aria-expanded', String(open));
    const panel = it.querySelector('.ip-panel');
    panel.hidden = !open;
    if (!open) panel.querySelectorAll('video').forEach((v) => v.pause());
  });
  const keep = (row, change) => {
    const before = row.getBoundingClientRect().top;
    change();
    const after = row.getBoundingClientRect().top;
    if (Math.abs(after - before) > 1) window.scrollBy(0, after - before);
  };
  items.forEach((it) => {
    const row = it.querySelector('.ip-row');
    row.addEventListener('click', () => keep(row, () => set(it.classList.contains('is-open') ? null : it)));
  });
  // 세로 영상은 재생하는 동안 위아래가 잘리지 않게 다 보인다
  document.querySelectorAll('.ip-fig video').forEach((v) => v.addEventListener('play', () => v.classList.add('is-playing')));
  // 주소의 #ip-… 로 들어오거나 주소가 바뀌면 그 강사를 펼친다
  const fromHash = () => {
    const it = items.find((x) => '#' + x.id === location.hash);
    if (it && !it.classList.contains('is-open')) keep(it.querySelector('.ip-row'), () => set(it));
  };
  fromHash();
  window.addEventListener('hashchange', fromHash);
})();
