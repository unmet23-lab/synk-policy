(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SynkManualPersonal = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const API = 'https://workspace.synk.im/api/store/reader/';
  const DAY_MS = 86400000;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const VERSION = /^\d{1,3}(\.\d{1,3}){1,2}$/;
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const str = v => typeof v === 'string' && v.trim().length > 0;

  function looksPersonal(compact) {
    return /^SYNK[0-9A-Z]{8}$/.test(String(compact || ''));
  }

  function kstDay(iso) {
    const t = typeof iso === 'number' ? iso : Date.parse(iso);
    return Number.isFinite(t) ? new Date(t + 9 * 3600000).toISOString().slice(0, 10) : '';
  }
  function daysLeft(updatesUntil, now) {
    const a = kstDay(updatesUntil), b = kstDay(now === undefined ? Date.now() : now);
    return a && b ? Math.round((Date.parse(a) - Date.parse(b)) / DAY_MS) : 0;
  }
  function isActive(grant, now) {
    return !!grant && Date.parse(grant.updatesUntil) > (now === undefined ? Date.now() : now);
  }
  function weeksFor(weeks, grant, now) {
    const list = Array.isArray(weeks) ? weeks : [];
    if (!grant || isActive(grant, now)) return list.slice();
    const end = kstDay(grant.updatesUntil);
    return list.filter(w => w.published <= end);
  }

  const fileOf = f => (isObj(f) && Number.isInteger(f.size) && f.size > 0 ? { size: f.size } : null);
  function cleanGrant(v) {
    if (!isObj(v) || (v.lang !== 'ko' && v.lang !== 'en') || !str(v.session) || v.session.length > 400) return null;
    if (!Number.isFinite(Date.parse(v.updatesUntil))) return null;
    let current = null;
    if (isObj(v.current) && VERSION.test(v.current.version) && DAY.test(v.current.releasedOn)) {
      const files = isObj(v.current.files) ? v.current.files : {};
      current = { version: v.current.version, releasedOn: v.current.releasedOn, files: { pdf: fileOf(files.pdf), kit: fileOf(files.kit) } };
    }
    const releases = (Array.isArray(v.releases) ? v.releases : [])
      .filter(r => isObj(r) && VERSION.test(r.version) && DAY.test(r.releasedOn) && Array.isArray(r.changes))
      .slice(0, 30)
      .map(r => ({ version: r.version, releasedOn: r.releasedOn, changes: r.changes.filter(str).slice(0, 12) }));
    return { lang: v.lang, updatesUntil: v.updatesUntil, session: v.session, current, releases };
  }
  function readGrant(raw) {
    try { const v = JSON.parse(raw || 'null'); return isObj(v) && v.v === 1 ? cleanGrant(v.g) : null; } catch (e) { return null; }
  }
  const grantJSON = (grant, day) => JSON.stringify({ v: 1, g: grant, at: day });

  async function ask(what, body, opts) {
    const o = opts || {};
    const fetcher = o.fetcher || globalThis.fetch;
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), o.timeoutMs || 12000);
    try {
      const r = await fetcher((o.base || API) + what, {
        method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: stop.signal,
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      });
      let data = null;
      try { data = await r.json(); } catch (e) { data = null; }
      return { ok: r.ok && isObj(data), status: r.status, code: isObj(data) ? String((isObj(data.error) ? data.error.code : data.code || data.error) || '') : '', body: data };
    } catch (e) {
      return { ok: false, status: 0, code: '', body: null };
    } finally { clearTimeout(timer); }
  }

  async function open(input, opts) {
    const r = await ask('open', input.session ? { session: input.session } : { code: input.code }, opts);
    if (r.ok) { const grant = cleanGrant(r.body); return grant ? { grant } : { why: 'server' }; }
    if (r.status === 410 && r.code === 'READER_CODE_REVOKED') return { why: 'revoked' };
    if (r.status === 429) return { why: 'busy' };
    if (r.status === 404 && r.code === 'READER_CODE_INVALID') return { why: 'invalid' };
    if (r.status === 401 && r.code === 'READER_SESSION_INVALID') return { why: 'session' };
    return { why: 'server' };
  }
  async function link(session, kind, opts) {
    const r = await ask('download', { session, kind }, opts);
    if (r.ok) {
      let u = null;
      try { u = new URL(r.body.url); } catch (e) { u = null; }
      const base = new URL((opts && opts.base) || API);
      return u && u.origin === base.origin ? { url: u.href } : { why: 'server' };
    }
    if (r.status === 410 && r.code === 'READER_CODE_REVOKED') return { why: 'revoked' };
    if (r.status === 429) return { why: 'busy' };
    if (r.status === 404 && r.code === 'RELEASE_NOT_READY') return { why: 'notReady' };
    if (r.status === 401 && r.code === 'READER_SESSION_INVALID') return { why: 'session' };
    return { why: 'server' };
  }

  return { API, looksPersonal, kstDay, daysLeft, isActive, weeksFor, cleanGrant, readGrant, grantJSON, ask, open, link };
});
