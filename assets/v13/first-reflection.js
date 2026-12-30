(function () {
  'use strict';
  var DAY = 86400000, KEY = 'synk_ref_1_', seq = 0;
  var KO = {
    solio: ['사업계획서 한 장에 여섯 부서 일이 준비된 순간', '견적과 세금 일정까지 한 화면에서 살핀 순간', '그 뒤 사업 준비나 문의 정리에 직접 써 봄', '써 볼 일이 있었지만 직접 쓰지는 않음', '그사이 실제로 써 볼 일이 없었음'],
    artist: ['리벳과 녹틴 8명 중 끌리는 멤버를 고른 순간', '이어지는 2화를 여러 멤버 시점으로 읽은 순간', '체험 뒤 좋아진 멤버의 다른 콘텐츠를 찾아봄', '기회가 있었지만 멤버 콘텐츠를 찾아보진 않음', '그사이 멤버 콘텐츠를 더 찾아볼 기회가 없었음'],
    gift: ['몽골 이름이 한글로 적힌 걸 보고 기뻤던 순간', '나란, 나랑 두 표기를 골라 따라 써 본 순간', '체험 뒤 그 이름을 한글로 써 보거나 선물함', '이름을 쓰거나 선물할 일이 있었지만 하진 않음', '그사이 이름을 써 보거나 선물할 기회가 없었음'],
    hotel: ['미니바 확인표에서 오류를 직접 찾아낸 순간', '역할극으로 난방 교대 인수인계를 판단한 순간', '그 뒤 실제 근무 때 비슷한 상황에 응용해 봄', '근무 때 비슷한 상황이 있었지만 응용하진 않음', '그사이 근무 중 응용할 비슷한 상황이 없었음'],
    general: ['핵심 안내 문장이 상황에 맞게 정리된 순간', '필요한 기준을 직접 골라 비교해 본 순간', '그 뒤 일상이나 업무에 써 봤거나 다시 찾음', '써 볼 기회가 있었지만 쓰지 않음', '그사이 실제로 써 볼 상황이 없었음']
  };
  var EN = {
    solio: ['A 1-page business plan preparing 6 departments\' work', 'Checking quotes and tax dates on one screen', 'Used it for business setup or organizing inquiries', 'Had a chance to use it, but did not use it myself', 'Had no chance to actually use it since then'],
    artist: ['Picking a favorite from 8 RIVET and NOCTIN members', 'Reading a 2-part story from several member viewpoints', 'Looked up other content from a member I came to like', 'Had a chance, but did not look up member content', 'Had no chance yet to look up other member content'],
    gift: ['Feeling joy at seeing a Mongolian name in Hangul', 'Picking from two spellings (Naran, Narang) to write', 'Wrote that name in Hangul or gave it as a gift later', 'Had a chance to write or gift the name, but did not', 'Had no chance yet to write or gift that name'],
    hotel: ['Finding an error on the minibar checklist myself', 'Roleplaying a shift handover decision on heating', 'Applied it to a similar situation during real work', 'Had a similar situation at work, but did not apply it', 'Had no similar situation at work to apply it yet'],
    general: ['Seeing key guidance organized to fit the situation', 'Picking the criteria I need myself and comparing', 'Used or revisited it in real work or daily life', 'Had a chance to use it, but did not', 'Had no chance to actually use it since visiting']
  };
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function btn(label, onClick, cls) {
    var b = el('button', cls || 'sf-btn', label);
    b.type = 'button'; b.addEventListener('click', onClick); return b;
  }
  function add(p, list) { list.forEach(function (c) { p.appendChild(c); }); }
  function setDis(b, dis, fb) { if (dis && document.activeElement === b && fb) fb.focus(); b.disabled = dis; }
  window.synkReflection = function (kind) {
    var en = String((document.documentElement && document.documentElement.lang) || '').startsWith('en'), dict = en ? EN : KO;
    var k = String(kind || '').toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'general', t = dict[k] || dict.general;
    var sKey = KEY + k, saved = null, noStore = false, st = { w: '', m: '', u: '' }, idPfx = 'sf-rf-' + (++seq) + '-';
    try {
      var raw = window.localStorage.getItem(sKey), p = raw ? JSON.parse(raw) : null, age0 = p ? Date.now() - p.d : -1;
      if (p && typeof p.d === 'number' && isFinite(p.d) && /^[ABN]$/.test(p.m) && age0 >= 0 && age0 < 30 * DAY) { saved = p; st.m = p.m; }
      else if (raw !== null) window.localStorage.removeItem(sKey);
    } catch (e) { noStore = true; }
    var details = el('details', 'sf-panel'), summary = el('summary'), notice = el('p', 'sf-result'), copyHost = el('div');
    var intro = el('p', 'sf-note');
    intro.textContent = en ? 'Make a one-line review of how the preview was by pressing buttons. Nothing is sent automatically, so copy and send it to your SYNK contact only if you want.' : '체험이 어땠는지 단추로 골라 한 줄 후기를 만듭니다. 어디로도 저절로 가지 않으니 원하는 분만 복사해 SYNK 담당자에게 보냅니다.';
    notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite'); copyHost.setAttribute('aria-live', 'polite');
    add(details, [summary, intro, notice]);
    function group(key, title) {
      var h = el('h3', 'sf-sub', title), row = el('div', 'sf-row');
      h.id = idPfx + key; row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', h.id);
      add(details, [h, row]); return row;
    }
    function pick(f, v) { st[f] = st[f] === v ? '' : v; copyHost.textContent = ''; sync(); }
    function mkOpts(row, f, list) {
      return list.map(function (o) {
        var b = btn(o[0] + ': ' + o[1], function () { pick(f, o[0]); }, 'sf-btn sf-alt');
        row.appendChild(b); return [o[0], o[1], b];
      });
    }
    var wRow = group('w', en ? '1. When are you making this review?' : '1. 후기를 만드는 시점');
    var todayBtn = btn(en ? 'Today (right after preview)' : '오늘 (체험 직후)', function () { pick('w', 'today'); }, 'sf-btn sf-alt');
    var d7Btn = btn(en ? 'After 7 days (after using it)' : '7일 뒤 (써 본 뒤)', function () { pick('w', 'd7'); }, 'sf-btn sf-alt');
    add(wRow, [todayBtn, d7Btn]);
    var mBtns = mkOpts(group('m', en ? '2. Which moment was most enjoyable?' : '2. 가장 즐거웠던 순간'), 'm', [
      ['A', t[0]], ['B', t[1]], ['N', en ? 'No moment was particularly enjoyable' : '특별히 즐거운 순간은 없었음']
    ]);
    var saveNote = el('p', 'sf-note', en
      ? 'If you save, only your chosen answer and today\'s date stay in this browser for 30 days, with no name or contact info. Come back after 7 days to continue answering.'
      : '저장하면 이름이나 연락처 없이 고른 답과 오늘 날짜만 이 브라우저에 30일간 남습니다. 7일 뒤 다시 오면 이어서 답할 수 있습니다.');
    var saveRow = el('div', 'sf-row');
    var saveBtn = btn('', function () {
      if (st.w !== 'today' || !st.m) return;
      try { var pendingNote = { d: Date.now(), m: st.m }; window.localStorage.setItem(sKey, JSON.stringify(pendingNote)); saved = pendingNote; noStore = false; } catch (e) { noStore = true; }
      copyHost.textContent = ''; sync();
    }, 'sf-btn sf-alt');
    saveBtn.textContent = en ? 'Agree & save on this device (30 days)' : '이 기기에 저장 (30일)';
    var delBtn = btn(en ? 'Clear saved note' : '저장한 내용 지우기', function () {
      try { window.localStorage.removeItem(sKey); } catch (e) {}
      saved = null; copyHost.textContent = ''; sync();
    }, 'sf-btn sf-alt');
    add(saveRow, [saveBtn, delBtn]); add(details, [saveNote, saveRow]);
    var uBtns = mkOpts(group('u', en ? '3. Did you really use it after 7 days?' : '3. 7일 뒤 실제로 써 봤는지'), 'u', [
      ['Y', t[2]], ['N', t[3]], ['X', t[4]], ['U', en ? 'Not sure yet (just tried the preview)' : '방금 체험해 아직 모름']
    ]);
    var res = el('div', 'sf-result'), resCode = el('p'), resMean = el('p', 'sf-note'), actRow = el('div', 'sf-row');
    res.setAttribute('aria-live', 'polite'); add(res, [resCode, resMean]);
    var copyBtn = btn(en ? 'Copy one-line review' : '한 줄 후기 복사', function () {
      if (!st.m || !st.u) return;
      var code = 'SYNK1|' + k + '|' + st.m + '|' + st.u;
      copyHost.textContent = '';
      if (window.SynkFirst && typeof window.SynkFirst.copy === 'function') window.SynkFirst.copy(code, copyHost);
      else {
        var c = el('code', '', code), sel = window.getSelection && window.getSelection();
        add(copyHost, [el('p', 'sf-note', en ? 'Select and copy this line directly:' : '아래 한 줄을 직접 선택해 복사하면 됩니다.'), c]);
        if (sel && document.createRange) { var r = document.createRange(); r.selectNodeContents(c); sel.removeAllRanges(); sel.addRange(r); }
      }
    });
    actRow.appendChild(copyBtn); add(details, [res, actRow, copyHost]);
    function sync() {
      var age = saved ? Date.now() - saved.d : -1;
      if (saved && age >= 30 * DAY) { try { window.localStorage.removeItem(sKey); } catch (e) {} saved = null; age = -1; }
      var lock7 = !!(saved && age < 7 * DAY), ready7 = !!(saved && age >= 7 * DAY), mTxt = '', uTxt = '';
      summary.textContent = en ? (ready7 ? 'One-line review: continue after 7 days' : 'Make a one-line review (optional)') : (ready7 ? '한 줄 후기: 7일 뒤 이어서 만들기' : '한 줄 후기 만들기 (선택)');
      setDis(d7Btn, lock7, todayBtn);
      if (lock7 && st.w === 'd7') st.w = '';
      todayBtn.setAttribute('aria-pressed', st.w === 'today' ? 'true' : 'false');
      d7Btn.setAttribute('aria-pressed', (!lock7 && st.w === 'd7') ? 'true' : 'false');
      mBtns.forEach(function (x) { if (st.m === x[0]) mTxt = x[1]; x[2].setAttribute('aria-pressed', st.m === x[0] ? 'true' : 'false'); });
      uBtns.forEach(function (x) {
        var dis = !st.w || (st.w === 'today' && x[0] !== 'U');
        if (dis && st.u === x[0]) st.u = '';
        if (!dis && st.u === x[0]) uTxt = x[1];
        setDis(x[2], dis, todayBtn);
        x[2].setAttribute('aria-pressed', (!dis && st.u === x[0]) ? 'true' : 'false');
      });
      setDis(saveBtn, noStore || st.w !== 'today' || !st.m, todayBtn);
      setDis(delBtn, !saved, todayBtn);
      notice.hidden = !noStore && !saved;
      notice.textContent = noStore ? (en ? 'You cannot save in this browser. You can still make a review right away without saving.' : '이 브라우저에서는 저장할 수 없습니다. 저장하지 않아도 바로 후기를 만들 수 있습니다.')
        : ready7 ? (en ? '7 days have passed since you saved. Check your saved answer (' + saved.m + ') and press "After 7 days (after using it)" to answer. After 30 days, it is deleted the next time you visit.' : '저장 후 7일이 지났습니다. 저장한 답(' + saved.m + ')을 보고 「7일 뒤 (써 본 뒤)」를 눌러 답합니다. 30일이 지난 뒤 다시 오면 지워집니다.')
        : lock7 ? (en ? 'Your chosen answer (' + saved.m + ') stays in this browser for 30 days. Come back after 7 days to answer whether you used it.' : '고른 답(' + saved.m + ')이 이 브라우저에 30일간 남습니다. 7일 뒤 다시 오면 그동안 써 봤는지 답할 수 있습니다.') : '';
      var ok = !!(st.m && st.u);
      resCode.textContent = '';
      if (ok) {
        resCode.textContent = (en ? 'Preview: ' : '미리보기: ') + 'SYNK1|' + k + '|' + st.m + '|' + st.u;
      } else {
        resCode.textContent = en ? 'Preview: pick all options to complete your one-line review: ' + 'SYNK1|' + k + '|…' : '미리보기: 모두 고르면 SYNK1|' + k + '|… 한 줄 후기가 완성됩니다.';
      }
      resMean.textContent = ok ? (en ? 'Review meaning | Enjoyable moment ' + st.m + ': ' + mTxt + ' | After that ' + st.u + ': ' + uTxt + (st.w === 'd7' && !saved ? ' (chosen directly without saving)' : '') : '후기 뜻 | 즐거웠던 순간 ' + st.m + ': ' + mTxt + ' | 그 뒤 ' + st.u + ': ' + uTxt + (st.w === 'd7' && !saved ? ' (저장 없이 직접 고름)' : '')) : (en ? 'Review meaning | A/B: enjoyable moment, N: none | Y: used it, N: had a chance but did not, X: no chance, U: not sure yet' : '후기 뜻 | A/B: 즐거웠던 순간, N: 없었음 | Y: 써 봄, N: 안 써 봄, X: 기회 없었음, U: 아직 모름');
      setDis(copyBtn, !ok, todayBtn);
    }
    sync(); return details;
  };
})();
