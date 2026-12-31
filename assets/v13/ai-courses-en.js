// synk.im /en/ai/ lecture formats and curriculum. Mirrors /assets/v13/ai-courses.js with English copy.
(() => {
const C = [
{"id":"talk","no":"01","cat":"AI Lecture","aud":["company","public"],"title":"Practical AI at Work for Non-Developers","worry":"When you have tried AI, but still cannot use it for real work","who":"All staff at companies and institutions","time":"2 hours","cap":"Up to 30 people","out":["One ready-to-use piece of writing: work email, meeting minutes, or document summary","Fill-in instructions for the AI: just change the details"],"steps":[[15,"Watching the instructor handle real office work with AI"],[20,"Testing the same task across AI tools to compare their strengths"],[45,"Checking security rules, then polishing one task of yours, like an email or minutes"],[20,"Filtering out wrong numbers and false information in the results yourself"],[20,"Listing tasks to try right away in your own work and asking questions"]],"prep":"One free AI account and a laptop or smartphone. Groups of 31 or more focus primarily on instructor demonstrations."},
{"id":"report","no":"02","cat":"Document Practice","aud":["company","public"],"title":"AI Documents and Reports","worry":"When drafting reports and official letters takes too long every time","who":"Office staff and public officials who write reports, official letters, and work emails every week","time":"2-4 hours","cap":"Up to 20 people","out":["A 1-page report draft formatted to your organization's template","Templates of instructions for the AI for each document type","A document checklist to check that numbers and facts match the source"],"steps":[[15,"Comparing report phrasing and structure before and after editing"],[25,"Putting notes and meeting minutes into AI to build a report outline and structure"],[35,"Completing a report draft matched to your organization's template and tone"],[25,"Cross-checking numbers, dates, and proper nouns against source materials"],[20,"Converting the finished report into a short summary and an email to share it"]],"prep":"One free AI account and a blank report template. Practice runs safely on instructor-prepared sample materials instead of internal data."},
{"id":"automation","no":"03","cat":"Automation Workshop","aud":["company","shop"],"title":"Intro to AI Work Automation","worry":"When you want to hand off simple tasks that repeat every week to AI","who":"Staff and team leads with heavy repetitive work, solo founders, and small business owners","time":"4 hours","cap":"Up to 12 people","out":["Custom instructions for the AI for a task you repeat weekly","A work automation blueprint designed to run on a schedule","Rules to stop the task on errors and a check guide for the owner"],"steps":[[35,"Reviewing examples, then choosing one recurring task like weekly summaries or replies"],[45,"Running the task manually with AI first, then locking in the output format"],[45,"Setting rules for when to stop if a problem occurs and what not to allow"],[35,"Connecting it to run or send alerts on a set schedule"],[45,"Entering wrong data to test that it stops in time and writing a check guide"],[15,"Sharing finished automation flows and planning how to apply them at work"]],"prep":"One free AI account and a list of tasks you repeat every week. Recommended for participants with basic AI experience."},
{"id":"maker","no":"04","cat":"Vibe Coding","aud":["company","shop"],"title":"Build Your Own Tools Without Coding","worry":"When you need a custom work tool right away, without a developer","who":"Office staff, planners, solo founders, and small business owners with no coding experience","time":"4 hours","cap":"Up to 12 people","out":["One web tool you can open in a web browser from a shared link or file","A guide of instructions for the AI: fix errors, add features","Instructions for the AI to design new tools on your own"],"steps":[[20,"Comparing outputs from brief requests versus detailed feature descriptions"],[35,"Defining your tool's core features and a checklist to verify it works"],[25,"Having AI build a first working version in the browser with nothing to install"],[60,"Three rounds of fixing errors when running the tool and making it easier to use"],[10,"Making a shared link and saving a file to open in a browser"],[50,"Testing each other's tools and fixing sticking points on the spot"],[20,"Organizing design instructions for the AI and how to use them for other work"]],"prep":"A laptop and one free AI account. You build a single-screen tool without login or payment features."},
{"id":"video","no":"05","cat":"Video Workshop","aud":["shop"],"title":"AI Brand Video Ad Production","worry":"When AI videos look too awkward to use in real promotions","who":"Ages 18+: small business owners, solo marketers, aspiring founders, and beginners","time":"4 hours","cap":"6-8 participants","out":["One 15-second vertical brand video ad (4 shots)","Pre-publish video quality checklist"],"steps":[[null,"Plan 4 shots for a 15-second vertical ad showing your brand's key features"],[null,"Create 4 shots matched in color and mood using web image tools"],[null,"Add natural motion to each scene using web video tools"],[null,"Join the 4 shots and add captions to finish your 15-second vertical ad"],[null,"Review together, then remake the single most awkward shot to fix it"]],"prep":"Prepare free web image and video tool accounts plus materials for the product you want to promote. We follow copyright rules and labeling rules for virtual AI presenters."},
{"id":"promo","no":"06","cat":"Small Business Practice","aud":["shop","public"],"title":"Small Business AI Marketing Content","worry":"When writing store promos and replying to customer reviews alone gets overwhelming","who":"Small business owners, solo operators, local governments, and small business support agencies","time":"2 hours","cap":"Up to 20 participants","out":["Your store and brand profile to post on search portals","3 ready-to-post social media promo posts","1 promotional image made from your real product photo","Review replies by situation, plus instructions for the AI"],"steps":[[20,"Write your store's key strength in one sentence and review your current store profile"],[10,"Review rules on labeling AI use and protecting customer privacy"],[25,"Draft your search portal store profile and polish it into a natural tone"],[15,"Write 3 social media promo posts based on your completed profile"],[20,"Edit product photos and check that results do not exaggerate the actual item"],[12,"Create tailored reply templates for positive and critical reviews"],[8,"Save your custom instructions for the AI and set next week's posting schedule"]],"prep":"Bring a smartphone, 5 product photos, and your signature menu and price list. Also offered as a training program for local governments and small business support agencies."},
];
const F = [
  'Single Special Lecture',
  'Hands-On Intensive Workshop',
  'One-Day Master Course',
  'Custom Agency & 4-Week Course'
];
// Renamed on 2026-12-30: inquiry links shared under the old name still open the right course
const RENAMED = new Map([['Custom Institutional & 4-Week Course', F[3]]]);
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
// Keep hyphenated words on one line (iPhone splits them at the hyphen)
const tie = (s) => esc(s).replace(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+/g, '<span class="nw">$&</span>');
const MAIL = 'hello@synk.im';
function mailHref(sel) {
  const base = 'Audience:\r\nPreferred duration:\r\nEstimated group size:\r\nPreferred date:\r\n';
  const subject = sel ? 'AI Lecture Inquiry: ' + sel.label : 'AI Lecture Inquiry';
  const prefix = sel ? (sel.kind === 'format' ? 'Selected format: ' : 'Selected course: ') : '';
  const body = sel ? prefix + sel.label + '\r\n\r\n' + base : base;
  return 'mailto:' + MAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}
const askHref = (kind, label) => '?askKind=' + encodeURIComponent(kind) + '&askLabel=' + encodeURIComponent(label) + '#ask';
const validAsk = (k, l) => (k === 'format' && F.includes(l)) || (k === 'course' && C.some((c) => c.title === l));
// The course an inquiry link points to. Links that carry an old name open under the new one
const askFrom = (search) => {
  const p = new URLSearchParams(search), kind = p.get('askKind'), was = p.get('askLabel'), label = RENAMED.get(was) || was;
  return validAsk(kind, label) ? { kind, label } : null;
};
function stageHTML(c) {
  const hasMin = c.steps.some((s) => s[0] != null);
  return '<p class="cur-meta"><span class="cur-no">' + esc(c.no) + '</span><span>' + esc(c.cat) + '</span></p>'
    + '<h3 id="curStageTitle">' + esc(c.title) + '</h3>'
    + '<p class="cur-worry">' + esc(c.worry) + '</p>'
    + '<dl class="cur-spec">'
    + '<div><dt>Audience</dt><dd>' + esc(c.who) + '</dd></div>'
    + '<div><dt>Duration</dt><dd>' + esc(c.time) + '</dd></div>'
    + '<div><dt>Recommended size</dt><dd>' + esc(c.cap) + '</dd></div>'
    + '</dl>'
    + '<div class="cur-out"><h4>What you make in class</h4><ul>' + c.out.map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul></div>'
    + '<details class="cur-more"><summary>Detailed agenda and preparation</summary>'
    + '<ol class="cur-steps' + (hasMin ? '' : ' no-min') + '">'
    + c.steps.map((s) => '<li><span>' + tie(s[1]) + '</span>' + (s[0] != null ? '<span class="cur-min">' + s[0] + ' min</span>' : '') + '</li>').join('')
    + '</ol>'
    + '<p class="cur-prep"><b>Preparation</b><span>' + tie(c.prep) + '</span></p>'
    + '</details>'
    + '<a class="cur-go" href="' + esc(askHref('course', c.title)) + '" data-ask-kind="course" data-ask-label="' + esc(c.title) + '">Inquire about this course <span aria-hidden="true">→</span></a>';
}
if (typeof document === 'undefined') { if (typeof module !== 'undefined') module.exports = { C, F, stageHTML, mailHref, askHref, askFrom }; return; }

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ctx = $('#mailCtx'), ctxTxt = $('#mailCtxText'), mbtn = $('#mailBtn'), askEl = $('#ask');
const setCtx = (sel) => {
  if (mbtn) mbtn.href = mailHref(sel);
  if (!ctx || !ctxTxt) return;
  if (sel) {
    ctxTxt.textContent = (sel.kind === 'format' ? 'Selected format: ' : 'Selected course: ') + sel.label;
    ctx.hidden = false;
  } else {
    ctxTxt.textContent = '';
    ctx.hidden = true;
  }
};
const syncFromUrl = () => {
  setCtx(askFrom(location.search));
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
  if (next && location.search + location.hash !== next) { try { history.pushState(null, '', next); } catch { /* ignore */ } }
  if (askEl) { askEl.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); askEl.focus({ preventScroll: true }); }
});
const clr = $('#mailCtxClear');
if (clr) clr.addEventListener('click', () => {
  setCtx(null);
  if (location.search) { try { history.pushState(null, '', location.pathname + '#ask'); } catch { /* ignore */ } }
  if (mbtn) mbtn.focus({ preventScroll: true }); else if (askEl) askEl.focus({ preventScroll: true });
});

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
window.__synkAi = {
  selectCourse(tabId, courseId) {
    const b = tabs.find(t => t.id === tabId);
    if (b) pick(b);
    const row = rows.find(r => r.dataset.id === courseId);
    if (row && !row.parentNode.hidden) show(courseId);
  },
};
rows.forEach((r) => r.addEventListener('click', () => {
  show(r.dataset.id);
  if (innerWidth <= 860) stage.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
}));
})();

// 강사 줄: 누르면 그 자리에서 소개가 펼쳐지고 한 번에 한 사람만 열린다(한국어 ai-courses.js와 같다).
// 위쪽 칸이 접히거나 펼쳐져도 누른 줄이 화면에서 튀지 않게 그 줄의 화면 위치를 지킨다.
(() => {
  if (typeof document === 'undefined') return;
  const items = [...document.querySelectorAll('.ip-item')];
  if (!items.length) return;
  const set = (target) => items.forEach((it) => {
    const open = it === target;
    it.classList.toggle('is-open', open);
    it.querySelector('.ip-row').setAttribute('aria-expanded', String(open));
    it.querySelector('.ip-panel').hidden = !open;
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
  // 주소의 #ip-… 로 들어오거나 주소가 바뀌면 그 강사를 펼친다
  const fromHash = () => {
    const it = items.find((x) => '#' + x.id === location.hash);
    if (it && !it.classList.contains('is-open')) keep(it.querySelector('.ip-row'), () => set(it));
  };
  fromHash();
  window.addEventListener('hashchange', fromHash);
})();
