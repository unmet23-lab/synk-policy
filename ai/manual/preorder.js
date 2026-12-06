(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SynkManualPreorder = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function validEmail(s) {
    const v = String(s || '').trim();
    const m = /^([a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})$/i.exec(v);
    if (!m || v.length > 254) return false;
    return !/^\.|\.$|\.\./.test(m[1]);
  }

    function fromKey(search) {
    const raw = String(new URLSearchParams(search || '').get('from') || '').trim().toLowerCase();
    return /^[a-z0-9][a-z0-9-]{0,39}$/.test(raw) ? raw : 'direct';
  }

    function buildBody(cfg, from) {
    return [cfg.marker, cfg.consentLine, `들어온 곳: ${from || 'direct'} · 화면 언어 한국어`].join('\n');
  }
  function buildPayload(cfg, email, from) {
    const f = cfg.form;
    const p = new URLSearchParams();
    p.set(f.email, String(email || '').trim());
    p.set(f.type, f.typeValue);
    p.set(f.body, buildBody(cfg, from));
    p.set(f.consent, f.consentValue);
    p.set('fvv', '1');
    p.set('pageHistory', '0');
    return p;
  }
  const fill = (t, vars) => String(t).replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m));

  function mount(doc, win) {
    const conf = doc.getElementById('pre-config');
    const form = doc.getElementById('pre-form');
    if (!conf || !form) return;
    let cfg;
    try { cfg = JSON.parse(conf.textContent); } catch (e) { return; }
    const T = cfg.T;
    const email = form.querySelector('#pre-email');
    const consent = form.querySelector('#pre-consent');
    const err = form.querySelector('#pre-err');
    const send = form.querySelector('#pre-send');
    const done = doc.getElementById('pre-done');
    const from = fromKey(win.location.search);
    form.hidden = false;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (send.disabled) return;
      err.textContent = '';
      email.removeAttribute('aria-invalid');
      consent.removeAttribute('aria-invalid');
      if (!validEmail(email.value) || !email.checkValidity()) { err.textContent = T.errEmail; email.setAttribute('aria-invalid', 'true'); email.focus(); return; }
      if (!consent.checked) { err.textContent = T.errConsent; consent.setAttribute('aria-invalid', 'true'); consent.focus(); return; }
      // 보낸 주소를 누른 순간에 고정한다. 보내는 동안 칸을 잠그고, 완료 문구도 이 주소로 쓴다(응답 뒤 칸을 다시 읽지 않는다)
      const submittedEmail = email.value.trim();
      send.disabled = true; send.textContent = T.sending; send.setAttribute('aria-busy', 'true');
      email.readOnly = true; consent.disabled = true;
      try {
        await win.fetch(cfg.form.action, { method: 'POST', mode: 'no-cors', body: buildPayload(cfg, submittedEmail, from) });
        done.textContent = fill(T.done, { email: submittedEmail });
        done.hidden = false;
        form.hidden = true;
        done.focus();
      } catch (x) {
        err.textContent = T.errSend; send.disabled = false; send.textContent = T.send; send.removeAttribute('aria-busy');
        email.readOnly = false; consent.disabled = false;
      }
    });
  }

  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mount(document, window));
    else mount(document, window);
  }
  return { validEmail, fromKey, buildBody, buildPayload, fill, mount };
});
