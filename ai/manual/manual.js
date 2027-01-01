(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const C = node ? require('./copy.js') : root.SynkManualCopy;
  const api = factory(C, node ? require('./personal.js') : root.SynkManualPersonal);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SynkManual = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, P) {
  'use strict';


  const LIGHTS = ['keep', 'watch', 'change'];
  const PLACEHOLDER = /\b(TODO|TBD|FIXME|lorem)\b|예시 ?글|자리 ?글|여기에 ?(적|쓰)/i;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const ID = /^[a-z][a-z0-9-]*$/;
  const KEY = /^[a-z][a-z0-9]*$/;
  const TOKEN = /\{\w+\}/;
  const LAB_MAX = 120;
  const SAVED_MAX = 6;
  const RULE_FILES = ['CLAUDE.md', '01_brand/brand_voice.md', '02_rules/anti_patterns.md', '02_rules/workflow_rules.md'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const langOf = lang => lang || C.LANG || 'ko';
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const own = (o, k) => o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
  const ownGet = (o, k) => (own(o, k) ? o[k] : undefined);

  function normalizeCode(s) {
    return String(s || '').normalize('NFKC').toUpperCase().replace(/[^0-9A-Z]/g, '');
  }

  function codeProblem(s, R) {
    const v = normalizeCode(s);
    const r = R || C.READER;
    const bad = [...v].find(ch => ch !== 'L' && !r.alphabet.includes(ch));
    if (bad) return { kind: 'char', ch: bad };
    if (v.length !== r.length) return { kind: 'length', n: v.length };
    return null;
  }

  function hex(buf) {
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async function hashCode(code, R, subtle) {
    const r = R || C.READER;
    const s = subtle || (globalThis.crypto && globalThis.crypto.subtle);
    if (!s) throw new Error('no-crypto');
    return hex(await s.digest('SHA-256', new TextEncoder().encode(r.salt + normalizeCode(code))));
  }

  async function checkCode(code, R, subtle) {
    const r = R || C.READER;
    if (codeProblem(code, r)) return null;
    const h = await hashCode(code, r, subtle);
    return r.hashes.includes(h) ? h : null;
  }

  function isDay(day) {
    if (typeof day !== 'string' || !DAY.test(day)) return false;
    const d = new Date(day + 'T00:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
  }
  const isMonday = day => isDay(day) && new Date(day + 'T00:00:00Z').getUTCDay() === 1;

  const str = v => typeof v === 'string' && v.trim().length > 0;

  const CHANNEL_STATUS = ['approved', 'pending', 'preorder', 'planned', 'rejected'];
  const httpsUrl = v => {
    if (typeof v !== 'string' || !/^https:\/\/[^\s]+$/.test(v)) return false;
    try { const u = new URL(v); return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password; } catch (e) { return false; }
  };
  function validateChannels(data) {
    const errors = [];
    const add = (where, msg) => errors.push(`${where}: ${msg}`);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return ['channels: 객체가 아니다'];
    if (data.version !== 1) add('version', `1이어야 한다(지금 ${JSON.stringify(data.version)})`);
    if (!str(data.bookId)) add('bookId', '비었다');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.updatedAt || ''))) add('updatedAt', 'YYYY-MM-DD가 아니다');
    if (typeof data.webbookBuyLinksOpen !== 'boolean') add('webbookBuyLinksOpen', 'true · false여야 한다');
    if (!Array.isArray(data.channels)) { add('channels', '배열이 아니다'); return errors; }
    const seen = new Set();
    data.channels.forEach((c, i) => {
      const at = `channels[${i}]`;
      if (!c || typeof c !== 'object') { add(at, '객체가 아니다'); return; }
      const where = str(c.id) ? `${at}(${c.id})` : at;
      if (!str(c.id) || !/^[a-z0-9-]+$/.test(c.id)) add(where, 'id는 영문 소문자 · 숫자 · 하이픈');
      else if (seen.has(c.id)) add(where, 'id가 겹친다');
      else seen.add(c.id);
      if (!CHANNEL_STATUS.includes(c.status)) add(where, `status는 ${CHANNEL_STATUS.join(' · ')} 중 하나(지금 ${JSON.stringify(c.status)})`);
      if (!str(c.label)) add(where, 'label이 비었다');
      if (!str(c.lang)) add(where, 'lang이 비었다');
      if (typeof c.externalMarket !== 'boolean') add(where, 'externalMarket은 true · false');
      if (c.status === 'approved' && !httpsUrl(c.url)) add(where, `approved인데 https:// 주소가 없다(지금 ${JSON.stringify(c.url)})`);
      else if (c.url !== null && c.url !== undefined && !httpsUrl(c.url)) add(where, `url은 https:// 주소나 null(지금 ${JSON.stringify(c.url)})`);
    });
    return errors;
  }
  function approvedChannels(data, lang, { externalOnly = false } = {}) {
    if (!data || !Array.isArray(data.channels)) return [];
    return data.channels.filter(c => c && c.status === 'approved' && httpsUrl(c.url) && (!lang || c.lang === lang) && (!externalOnly || c.externalMarket === true));
  }

  function validatePatchnotes(data) {
    const errors = [];
    const add = (where, msg) => errors.push(`${where}: ${msg}`);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return ['맨 위가 객체가 아니에요'];
    if (data.version !== 1) add('version', '1이어야 해요');
    if (data.season !== null) {
      const s = data.season;
      if (!s || typeof s !== 'object') add('season', 'null이거나 { name, start, promised }여야 해요');
      else {
        if (!str(s.name)) add('season.name', '비었어요');
        if (!isMonday(s.start)) add('season.start', '월요일 날짜(YYYY-MM-DD)여야 해요');
        if (!Number.isInteger(s.promised) || s.promised < 1) add('season.promised', '1 이상의 정수여야 해요');
      }
    }
    if (!Array.isArray(data.weeks) || !data.weeks.length) { add('weeks', '한 주 이상 있어야 해요'); return errors; }
    const seen = new Set();
    let prev = null;
    data.weeks.forEach((w, i) => {
      const at = `weeks[${i}]${w && w.week ? ` (${w.week})` : ''}`;
      if (!w || typeof w !== 'object') { add(at, '객체가 아니에요'); return; }
      if (!isMonday(w.week)) add(at + '.week', '그 주 월요일 날짜(YYYY-MM-DD)여야 해요');
      if (seen.has(w.week)) add(at + '.week', '겹쳐요');
      seen.add(w.week);
      if (prev && w.week >= prev) add(at + '.week', '새 주가 맨 앞이어야 해요(날짜가 내려가는 순서)');
      prev = w.week;
      if (!isDay(w.published)) add(at + '.published', '올린 날짜(YYYY-MM-DD)여야 해요');
      else if (w.published < w.week) add(at + '.published', '그 주 월요일보다 앞이에요');
      if (w.revised !== undefined) {
        if (!w.revised || !isDay(w.revised.date) || !str(w.revised.note)) add(at + '.revised', '{ date, note }여야 해요');
        else if (w.revised.date < w.published) add(at + '.revised.date', '올린 날보다 앞이에요');
      }
      const v = w.verdict || {};
      if (!LIGHTS.includes(v.light)) add(at + '.verdict.light', 'keep · watch · change 가운데 하나여야 해요');
      for (const k of ['headline', 'body']) if (!str(v[k])) add(`${at}.verdict.${k}`, '비었어요');
      const wa = w.waste || {};
      for (const k of ['name', 'why', 'instead']) if (!str(wa[k])) add(`${at}.waste.${k}`, '비었어요');
      const r = w.recipe || {};
      for (const k of ['title', 'when', 'prompt']) if (!str(r[k])) add(`${at}.recipe.${k}`, '비었어요');
      if (!Array.isArray(w.summary) || w.summary.length !== 3 || !w.summary.every(str)) add(at + '.summary', '세 줄이어야 해요');
      const allowed = new Set(['week', 'published', 'revised', 'verdict', 'waste', 'recipe', 'summary']);
      for (const k of Object.keys(w)) if (!allowed.has(k)) add(at + '.' + k, '모르는 칸이에요');
      if (PLACEHOLDER.test(JSON.stringify(w))) add(at, '자리 글(TODO · 예시 글 따위)이 남았어요');
    });
    return errors;
  }

  const PAIR = ['job', 'was', 'now', 'why'];
  const SCOPE = ['stories', 'pages', 'files', 'prompts'];
  const VERSION = /^\d{1,3}(\.\d{1,3}){1,2}$/;
  const tidy = s => s.replace(/\s+/g, ' ').trim();
  function validateReviews(data, need = SCOPE, weeks = null) {
    const errors = [];
    const add = (where, msg) => errors.push(`${where}: ${msg}`);
    if (!isObj(data)) return ['맨 위가 객체가 아니에요'];
    const keys = (obj, where, allowed) => { for (const k of Object.keys(obj)) if (!allowed.includes(k)) add(`${where}.${k}`, '모르는 칸이에요'); };
    const pair = (x, at) => {
      if (!isObj(x)) { add(at, '{ job, was, now, why }여야 해요'); return; }
      for (const k of PAIR) if (!str(x[k])) add(`${at}.${k}`, '비었어요');
      if (str(x.was) && str(x.now) && tidy(x.was) === tidy(x.now)) add(at, '예전 방법과 지금 방법이 같아요');
    };
    if (data.version !== 1) add('version', '1이어야 해요');
    keys(data, 'reviews.json', ['version', 'reviews', 'weekly']);
    if (!Array.isArray(data.reviews)) { add('reviews', '목록이어야 해요'); return errors; }
    const seen = new Set(), editions = new Map();
    let prev = null;
    data.reviews.forEach((r, i) => {
      const at = `reviews[${i}]${r && r.on ? ` (${r.on})` : ''}`;
      if (!isObj(r)) { add(at, '객체가 아니에요'); return; }
      keys(r, at, ['on', 'week', 'scope', 'pdf', 'checked', 'fixes']);
      if (!isMonday(r.week)) add(at + '.week', '그 주 월요일 날짜(YYYY-MM-DD)여야 해요');
      if (seen.has(r.week)) add(at + '.week', '한 주에 기록은 하나예요');
      seen.add(r.week);
      if (weeks && !weeks.includes(r.week)) add(at + '.week', `그 주(${r.week})의 글이 패치노트에 없어 보일 자리가 없어요`);
      const days = (Date.parse(r.on) - Date.parse(r.week)) / 864e5;
      if (!isDay(r.on) || !(days >= 0 && days < 7)) add(at + '.on', '그 주 안의 확인한 날(YYYY-MM-DD)이어야 해요');
      if (prev && !(r.on < prev)) add(at + '.on', '새 기록이 맨 앞이어야 해요');
      prev = r.on;
      if (!isObj(r.scope) || !Object.keys(r.scope).length) add(at + '.scope', '무엇을 확인했는지 적어요');
      else { keys(r.scope, at + '.scope', SCOPE); for (const [k, n] of Object.entries(r.scope)) if (!Number.isInteger(n) || n < 1) add(`${at}.scope.${k}`, '1 이상의 정수여야 해요'); for (const k of need) if (!(k in r.scope)) add(`${at}.scope.${k}`, '책 전체를 확인한 날의 기록에는 꼭 있어야 해요'); }
      if (r.pdf !== undefined && !(isObj(r.pdf) && Object.keys(r.pdf).sort().join() === 'pages,version' && typeof r.pdf.version === 'string' && VERSION.test(r.pdf.version) && Number.isInteger(r.pdf.pages) && r.pdf.pages > 0)) add(at + '.pdf', '{ version: 판 번호, pages: 고친 쪽의 수 }여야 해요');
      else if (r.pdf && isObj(r.scope) && r.scope.pages < r.pdf.pages) add(at + '.pdf.pages', '고친 쪽이 PDF의 쪽수보다 많아요');
      if (isObj(r.pdf) && str(r.pdf.version)) { if (editions.has(r.pdf.version)) add(at + '.pdf.version', `이미 ${editions.get(r.pdf.version)}에 낸 판이에요. 새 판의 번호를 적어요`); else editions.set(r.pdf.version, r.on); }
      if (r.pdf !== undefined && Array.isArray(r.fixes) && !r.fixes.length) add(at + '.pdf', '고칠 곳이 없던 주에는 새 판을 적지 않아요. 지난 기록을 옮겨 왔다면 pdf를 지워요');
      if (r.checked !== undefined && (!Number.isInteger(r.checked) || r.checked < 1)) add(at + '.checked', '견줘 본 사실의 수(1 이상의 정수)여야 해요');
      if (!Array.isArray(r.fixes)) { add(at + '.fixes', '목록이어야 해요(고칠 곳이 없던 주는 빈 목록)'); return; }
      const ids = new Set();
      r.fixes.forEach((x, j) => {
        const f = `${at}.fixes[${j}]${x && x.id ? ` (${x.id})` : ''}`;
        pair(x, f);
        if (!isObj(x)) return;
        keys(x, f, ['id', 'where', 'sources', ...PAIR, 'show']);
        if (!str(x.id) || !ID.test(x.id) || ids.has(x.id)) add(f + '.id', '겹치지 않는 영소문자 · 숫자 · 하이픈이어야 해요');
        ids.add(x.id);
        if (!str(x.where)) add(f + '.where', '고친 자리를 적어요');
        if (!Array.isArray(x.sources) || !x.sources.length || !x.sources.every(httpsUrl)) add(f + '.sources', '견준 안내의 https:// 주소를 하나 이상 적어요');
        if (x.show !== undefined) { pair(x.show, f + '.show'); if (isObj(x.show)) keys(x.show, f + '.show', PAIR); }
      });
    });
    if (data.weekly !== undefined) {
      if (!isObj(data.weekly)) add('weekly', '{ 월요일: 짝 }이어야 해요');
      else for (const [w, x] of Object.entries(data.weekly)) { if (!isMonday(w)) add(`weekly.${w}`, '월요일 날짜(YYYY-MM-DD)여야 해요'); else if (weeks && !weeks.includes(w)) add(`weekly.${w}`, '그 주의 글이 패치노트에 없어 보일 자리가 없어요'); pair(x, `weekly.${w}`); if (!isObj(x)) continue; keys(x, `weekly.${w}`, [...PAIR, 'did', 'show']); if (x.did !== undefined && !str(x.did)) add(`weekly.${w}.did`, '무엇을 바꿨는지 한 줄로 적어요'); if (x.show !== undefined) { pair(x.show, `weekly.${w}.show`); if (isObj(x.show)) keys(x.show, `weekly.${w}.show`, PAIR); } }
    }
    if (PLACEHOLDER.test(JSON.stringify(data))) add('reviews', '자리 글(TODO · 예시 글 따위)이 남았어요');
    return errors;
  }

  function validateBook(data) {
    const errors = [];
    const add = (where, msg) => errors.push(`${where}: ${msg}`);
    if (!isObj(data)) return ['맨 위가 객체가 아니에요'];
    const keys = (obj, where, allowed) => { for (const k of Object.keys(obj)) if (!allowed.includes(k)) add(`${where}.${k}`, '모르는 칸이에요'); };
    const need = (obj, where, ks) => { for (const k of ks) if (!str(obj[k])) add(`${where}.${k}`, '비었어요'); };
    const list = (v, where, min, max) => {
      if (!Array.isArray(v)) { add(where, '목록이어야 해요'); return []; }
      if (v.length < min || v.length > max) add(where, min === max ? `${min}개여야 해요(지금 ${v.length}개)` : `${min}~${max}개여야 해요(지금 ${v.length}개)`);
      const objs = v.filter(isObj);
      if (objs.length !== v.length) add(where, '객체가 아닌 항목이 있어요');
      return objs;
    };
    const idOk = (id, where, seen) => {
      if (!str(id) || !ID.test(id)) { add(`${where}.id`, '영소문자 · 숫자 · 하이픈이어야 해요(맨 앞은 영소문자)'); return; }
      if (seen.has(id)) add(`${where}.id`, `겹쳐요(${id})`);
      seen.add(id);
    };
    const plain = (obj, k, where) => { if (str(obj[k]) && /[[\]\r\n]/.test(obj[k])) add(`${where}.${k}`, '[ ] 괄호와 줄바꿈 없이 써요'); };

    if (data.version !== 2) add('version', '2여야 해요');
    keys(data, 'book', ['version', 'groups', 'switches', 'checklists', 'kit', 'lab']);

    const groupIds = new Set();
    const groups = list(data.groups, 'groups', 1, 6);
    groups.forEach((g, i) => { const at = `groups[${i}]`; idOk(g.id, at, groupIds); need(g, at, ['name', 'from']); keys(g, at, ['id', 'name', 'from']); });
    const swIds = new Set();
    const usedGroups = new Set();
    list(data.switches, 'switches', 12, 12).forEach((s, i) => {
      const at = `switches[${i}]`;
      idOk(s.id, at, swIds);
      need(s, at, ['group', 'name', 'when', 'ready', 'prompt', 'guard']);
      keys(s, at, ['id', 'group', 'name', 'when', 'ready', 'prompt', 'guard']);
      if (str(s.group) && !groupIds.has(s.group)) add(`${at}.group`, `없는 묶음이에요(${s.group})`);
      usedGroups.add(s.group);
    });
    for (const g of groups) if (str(g.id) && !usedGroups.has(g.id)) add(`groups(${g.id})`, '요청문이 하나도 없어요');

    const ckIds = new Set(), itemIds = new Set();
    list(data.checklists, 'checklists', 4, 4).forEach((c, i) => {
      const at = `checklists[${i}]`;
      idOk(c.id, at, ckIds);
      need(c, at, ['name', 'from']);
      keys(c, at, ['id', 'name', 'from', 'items']);
      list(c.items, `${at}.items`, 4, 5).forEach((it, j) => { const a2 = `${at}.items[${j}]`; idOk(it.id, a2, itemIds); need(it, a2, ['text']); keys(it, a2, ['id', 'text']); });
    });

    const kit = isObj(data.kit) ? data.kit : {};
    if (!isObj(data.kit)) add('kit', '객체여야 해요');
    keys(kit, 'kit', ['howto', 'files']);
    if (!Array.isArray(kit.howto) || kit.howto.length < 1 || kit.howto.length > 5 || !kit.howto.every(str)) add('kit.howto', '한~다섯 줄이어야 해요');
    const names = new Set();
    list(kit.files, 'kit.files', 11, 11).forEach((f, i) => {
      const at = `kit.files[${i}]`;
      need(f, at, ['name', 'role']); keys(f, at, ['name', 'role']);
      if (str(f.name)) { const n = f.name.normalize('NFC'); if (names.has(n)) add(`${at}.name`, `겹쳐요(${n})`); names.add(n); }
    });

    const lab = isObj(data.lab) ? data.lab : {};
    if (!isObj(data.lab)) add('lab', '객체여야 해요');
    keys(lab, 'lab', ['frame', 'roles', 'rules', 'tasks']);
    const F = isObj(lab.frame) ? lab.frame : {};
    if (!isObj(lab.frame)) add('lab.frame', '객체여야 해요');
    need(F, 'lab.frame', ['situation', 'empty', 'make', 'rules', 'kit', 'close']);
    keys(F, 'lab.frame', ['situation', 'empty', 'make', 'rules', 'kit', 'close']);
    for (const k of ['situation', 'empty', 'make', 'rules']) plain(F, k, 'lab.frame');
    const roleIds = new Set();
    const roles = list(lab.roles, 'lab.roles', 4, 4);
    roles.forEach((r, i) => { const at = `lab.roles[${i}]`; idOk(r.id, at, roleIds); need(r, at, ['name']); keys(r, at, ['id', 'name']); });
    const ruleIds = new Set();
    list(lab.rules, 'lab.rules', 1, 40).forEach((r, i) => {
      const at = `lab.rules[${i}]`;
      idOk(r.id, at, ruleIds);
      need(r, at, ['file', 'text']); keys(r, at, ['id', 'file', 'text']);
      if (str(r.file) && !RULE_FILES.includes(r.file)) add(`${at}.file`, `${RULE_FILES.join(' 또는 ')}여야 해요`);
    });
    const taskIds = new Set(), perRole = new Map();
    list(lab.tasks, 'lab.tasks', 1, 40).forEach((t, i) => {
      const at = `lab.tasks[${i}]${str(t.id) ? ` (${t.id})` : ''}`;
      idOk(t.id, at, taskIds);
      need(t, at, ['role', 'name', 'gain', 'ask']);
      keys(t, at, ['id', 'role', 'name', 'gain', 'fields', 'ask', 'make', 'rules', 'steps']);
      if (str(t.role)) {
        if (!roleIds.has(t.role)) add(`${at}.role`, `없는 직무예요(${t.role})`);
        perRole.set(t.role, (perRole.get(t.role) || 0) + 1);
      }
      const fkeys = new Set();
      list(t.fields, `${at}.fields`, 1, 4).forEach((f, j) => {
        const a2 = `${at}.fields[${j}]`;
        need(f, a2, ['key', 'label', 'hint']); keys(f, a2, ['key', 'label', 'hint']);
        if (str(f.key)) {
          if (!KEY.test(f.key)) add(`${a2}.key`, '영소문자와 숫자여야 해요(맨 앞은 영소문자)');
          if (fkeys.has(f.key)) add(`${a2}.key`, `겹쳐요(${f.key})`);
          fkeys.add(f.key);
        }
        plain(f, 'label', a2);
      });
      const make = Array.isArray(t.make) ? t.make : [];
      if (make.length < 2 || make.length > 5 || !make.every(str)) add(`${at}.make`, '둘~다섯 줄이어야 해요');
      if ([t.ask, ...make].some(x => typeof x === 'string' && TOKEN.test(x))) add(at, '{열쇠}는 쓰지 않아요. 칸 값은 요청문의 [내 상황] 줄로 들어가요');
      const rs = Array.isArray(t.rules) ? t.rules : [];
      if (rs.length < 1 || rs.length > 6) add(`${at}.rules`, '한~여섯 개여야 해요');
      if (new Set(rs).size !== rs.length) add(`${at}.rules`, '겹쳐요');
      for (const r of rs) if (!ruleIds.has(r)) add(`${at}.rules`, `없는 규칙이에요(${r})`);
      list(t.steps, `${at}.steps`, 3, 6).forEach((st, j) => {
        const a2 = `${at}.steps[${j}]`;
        need(st, a2, ['text']); keys(st, a2, ['text', 'see', 'check']);
        if (own(st, 'see') && own(st, 'check')) add(a2, 'see와 check를 함께 두지 않아요');
        if (own(st, 'see') && !swIds.has(st.see)) add(`${a2}.see`, `없는 요청문이에요(${st.see})`);
        if (own(st, 'check') && !ckIds.has(st.check)) add(`${a2}.check`, `없는 점검표예요(${st.check})`);
      });
    });
    for (const r of roles) if (str(r.id) && perRole.get(r.id) !== 4) add(`lab.roles(${r.id})`, `일이 넷이어야 해요(지금 ${perRole.get(r.id) || 0})`);
    if (PLACEHOLDER.test(JSON.stringify(data))) add('book', '자리 글(TODO · 예시 글 따위)이 남았어요');
    return errors;
  }

  function validateKit(book, files) {
    if (!Array.isArray(files)) return ['킷 파일 목록이 아니에요'];
    const errors = [];
    const byName = new Map(files.map(f => [String(f.name).normalize('NFC'), f]));
    const want = ((book && book.kit && book.kit.files) || []).map(f => String(f.name).normalize('NFC'));
    const miss = want.filter(n => !byName.has(n));
    const extra = [...byName.keys()].filter(n => !want.includes(n));
    if (miss.length) errors.push(`ZIP에 없는 파일: ${miss.join(', ')}`);
    if (extra.length) errors.push(`book.json에 없는 파일: ${extra.join(', ')}`);
    const tops = new Set(files.map(f => { const parts = String(f.path || '').split('/'); return parts.length > 1 && parts.every(Boolean) ? parts[0] : ''; }));
    if (tops.size !== 1 || tops.has('')) errors.push(`파일이 한 폴더 안에 있어야 해요: ${[...tops].map(d => d || '(맨 위)').join(' | ')}`);
    for (const f of files) if (/\r/.test(f.text)) errors.push(`${f.name}: 줄끝이 LF여야 해요(CR이 있어요)`);
    const bare = x => String(x).replace(/[*`]/g, '').replace(/[“”]/g, '"').replace(/’/g, "'");
    for (const r of (book && book.lab && book.lab.rules) || []) {
      const f = byName.get(r.file);
      if (!f) errors.push(`규칙 ${r.id}: 킷에 ${r.file}이 없어요`);
      else if (!bare(f.text).includes(bare(r.text))) errors.push(`규칙 ${r.id}: ${r.file}에 같은 글이 없어요 — ${r.text}`);
    }
    const ckName = byName.has('CHECKLIST.md') ? 'CHECKLIST.md' : '점검표.md';
    const ck = byName.get(ckName);
    for (const c of (book && book.checklists) || []) for (const it of c.items || []) {
      if (!ck || !bare(ck.text).includes(bare(it.text))) errors.push(`점검표 ${it.id}: ${ckName}에 같은 글이 없어요 — ${it.text}`);
    }
    return errors;
  }

  function jsonForScript(value) {
    const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
    return JSON.stringify(value).replace(/</g, '\\u003c').split(LS).join('\\u2028').split(PS).join('\\u2029');
  }

  function pickWeeks(fetched, fallbackWeek) {
    const ok = fetched && Array.isArray(fetched.weeks) && fetched.weeks.length && validatePatchnotes(fetched).length === 0;
    if (!ok) return { weeks: fallbackWeek ? [fallbackWeek] : [], season: null, stale: true };
    const weeks = fetched.weeks.slice();
    if (fallbackWeek && fallbackWeek.week > weeks[0].week) weeks.unshift(fallbackWeek);
    return { weeks, season: fetched.season, stale: false };
  }

  function fill(t, vars) {
    return String(t).replace(/\{(\w+)\}/g, (m, k) => (own(vars, k) ? String(vars[k]) : m));
  }

  function countLabel(weeks, season, T) {
    const t = T || C.T;
    if (!season) return fill(t.countAll, { n: weeks.length });
    const latest = weeks[0] && weeks[0].week;
    if (!latest || latest < season.start) return fill(t.countPreseason, { name: season.name });
    const k = weeks.filter(w => w.week >= season.start).length;
    return fill(t.countSeason, { name: season.name, promised: season.promised, k });
  }

  function fmtDate(day, lang) {
    const m = DAY.exec(day || '') && day.split('-');
    if (!m) return '';
    return langOf(lang) === 'en' ? `${MONTHS[Number(m[1]) - 1]} ${Number(m[2])}` : `${Number(m[1])}월 ${Number(m[2])}일`;
  }
  function dateParts(day, lang) {
    const m = DAY.exec(day || '') && day.split('-');
    if (!m) return ['', ''];
    return langOf(lang) === 'en' ? [MONTHS[Number(m[1]) - 1].slice(0, 3), String(Number(m[2]))] : [`${Number(m[1])}월`, `${Number(m[2])}일`];
  }

  function weekTitle(day, T, lang) {
    const t = T || C.T;
    const m = DAY.exec(day || '') && day.split('-');
    return m ? fill(t.weekTitle, { m: langOf(lang) === 'en' ? MONTHS[Number(m[1]) - 1] : Number(m[1]), n: Math.ceil(Number(m[2]) / 7) }) : '';
  }
  function stamp(day, lang) {
    const m = DAY.exec(day || '') && day.split('-');
    if (!m) return '';
    return langOf(lang) === 'en' ? dateParts(day, 'en').join(' ') : `${Number(m[1])}.${Number(m[2])}`;
  }

  const fold = s => String(s || '').normalize('NFC').toLowerCase();
  function weekText(w) {
    return [w.verdict.headline, w.verdict.body, w.waste.name, w.waste.why, w.waste.instead, w.recipe.title, w.recipe.when, w.recipe.prompt, ...(w.summary || []), w.revised ? w.revised.note : ''].join('\n');
  }
  function reviewText(r) {
    return r ? r.fixes.map(x => [x.job, x.was, x.now, x.why, x.where].join('\n')).join('\n') : '';
  }
  const reviewFor = (reviews, week) => (reviews || []).find(r => r.week === week) || null;
  function filterWeeks(weeks, q, reviews) {
    const words = fold(q).split(/\s+/).filter(Boolean);
    if (!words.length) return weeks.slice();
    return weeks.filter(w => { const t = fold(`${weekText(w)}\n${reviewText(reviewFor(reviews, w.week))}`); return words.every(x => t.includes(x)); });
  }
  function splitHits(text, q) {
    const s = String(text || '');
    const words = fold(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [{ text: s, hit: false }];
    const f = fold(s);
    const marks = new Array(s.length).fill(false);
    if (f.length !== s.length) return [{ text: s, hit: false }];
    for (const w of words) { let i = f.indexOf(w); while (i !== -1) { for (let j = i; j < i + w.length; j++) marks[j] = true; i = f.indexOf(w, i + w.length); } }
    const out = [];
    for (let i = 0; i < s.length; i++) {
      const last = out[out.length - 1];
      if (last && last.hit === marks[i]) last.text += s[i];
      else out.push({ text: s[i], hit: marks[i] });
    }
    return out;
  }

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

  function buildBody(from) {
    return [C.FORM.marker, C.FORM.consentLine, `들어온 곳: ${from || 'direct'} · 화면 언어 한국어`].join('\n');
  }
  function buildPayload(email, from) {
    const p = new URLSearchParams();
    p.set(C.FORM.email, String(email || '').trim());
    p.set(C.FORM.type, C.FORM.typeValue);
    p.set(C.FORM.body, buildBody(from));
    p.set(C.FORM.consent, C.FORM.consentValue);
    p.set('fvv', '1');
    p.set('pageHistory', '0');
    return p;
  }

  function readChecks(raw, items) {
    const ids = new Set(items.map(i => i.id));
    try { const v = JSON.parse(raw || '[]'); return new Set(Array.isArray(v) ? v.filter(x => ids.has(x)) : []); } catch (e) { return new Set(); }
  }


  function cleanValue(v) {
    const s = String(v === null || v === undefined ? '' : v).replace(/[\u0000-\u0008\u000e-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, LAB_MAX).join('').trim();
  }
  function clipRaw(v) {
    return typeof v === 'string' ? Array.from(v).slice(0, LAB_MAX).join('') : '';
  }

  function stepsSig(task) {
    if (task && typeof task.sig === 'string') return task.sig;
    const s = ((task && task.steps) || []).map(x => [x.text, x.see || '', x.check || ''].join('\u0001')).join('\u0002');
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, '0');
  }

  function localDay(d) {
    const x = d || new Date();
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }

  function labTask(book, id) {
    return ((book && book.lab && book.lab.tasks) || []).find(t => t.id === id) || null;
  }

  function buildLab(book, taskId, values, about) {
    const lab = book && book.lab;
    const t = labTask(book, taskId);
    if (!lab || !t) return '';
    const F = lab.frame;
    const out = [t.ask, '', `[${F.situation}]`];
    for (const f of t.fields) {
      const x = cleanValue(own(values, f.key) ? values[f.key] : '');
      out.push(`- ${f.label}: ${x || `[${F.empty}]`}`);
    }
    for (const line of about || []) out.push(`- ${line}`);
    out.push('', `[${F.make}]`, ...t.make.map((m, i) => `${i + 1}. ${m}`));
    out.push('', `[${F.rules}]`, `- ${F.kit}`);
    for (const id of t.rules) { const r = lab.rules.find(x => x.id === id); if (r) out.push(`- ${r.text}`); }
    out.push('', F.close);
    return out.join('\n');
  }

  function readLab(raw, book) {
    const lab = book && book.lab;
    const tasks = new Map(((lab && lab.tasks) || []).map(t => [t.id, t]));
    let v = null;
    try { v = JSON.parse(raw || 'null'); } catch (e) { v = null; }
    if (!isObj(v)) v = {};
    const vals = (t, src) => {
      const o = {};
      if (!t || !isObj(src)) return o;
      for (const f of t.fields) if (own(src, f.key) && typeof src[f.key] === 'string') { const s = clipRaw(src[f.key]); if (s.trim()) o[f.key] = s; }
      return o;
    };
    const drafts = {};
    if (isObj(v.drafts)) for (const id of Object.keys(v.drafts)) { const d = vals(tasks.get(id), v.drafts[id]); if (Object.keys(d).length) drafts[id] = d; }
    const done = {};
    if (isObj(v.done)) for (const id of Object.keys(v.done)) { const d = cleanDone(tasks.get(id), v.done[id]); if (d) done[id] = d; }
    const saved = [];
    if (Array.isArray(v.saved)) for (const e of v.saved) {
      if (saved.length >= SAVED_MAX) break;
      if (!isObj(e) || !tasks.has(e.task) || typeof e.at !== 'string' || !DAY.test(e.at)) continue;
      const t = tasks.get(e.task);
      const x = { task: e.task, values: vals(t, e.values), at: e.at };
      const d = cleanDone(t, e.done);
      if (d) x.done = d;
      saved.push(x);
    }
    const cur = isObj(v.cur) ? v.cur : {};
    const roles = ((lab && lab.roles) || []).map(r => r.id);
    let task = tasks.has(cur.task) ? cur.task : null;
    const role = task ? tasks.get(task).role : roles.includes(cur.role) ? cur.role : roles[0] || null;
    if (!task) { const first = [...tasks.values()].find(t => t.role === role); task = first ? first.id : null; }
    return { role, task, drafts, done, saved };
  }
  function labJSON(s) {
    return JSON.stringify({ v: 1, cur: { role: s.role, task: s.task }, drafts: s.drafts, done: s.done, saved: s.saved });
  }
  function sameValues(a, b) {
    const ka = Object.keys(a || {}).sort(), kb = Object.keys(b || {}).sort();
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]);
  }
  function saveLab(saved, entry) {
    const list = Array.isArray(saved) ? saved : [];
    const rest = list.filter(e => !(e.task === entry.task && sameValues(e.values, entry.values)));
    const head = { task: entry.task, values: Object.assign({}, entry.values), at: entry.at };
    if (entry.done) head.done = { sig: entry.done.sig, steps: entry.done.steps.slice() };
    const all = [head].concat(rest);
    return { saved: all.slice(0, SAVED_MAX), dropped: Math.max(0, all.length - SAVED_MAX), merged: rest.length !== list.length };
  }

  function cleanDone(task, d) {
    if (!task || !isObj(d) || d.sig !== stepsSig(task) || !Array.isArray(d.steps)) return null;
    const steps = [...new Set(d.steps.filter(i => Number.isInteger(i) && i >= 0 && i < task.steps.length))].sort((a, b) => a - b);
    return steps.length ? { sig: d.sig, steps } : null;
  }
  function labValues(task, draft) {
    const out = {};
    if (!task) return out;
    for (const f of task.fields) { const x = cleanValue(ownGet(draft, f.key)); if (x) out[f.key] = x; }
    return out;
  }
  function sameSteps(a, b) {
    const x = (a && a.steps) || [], y = (b && b.steps) || [];
    return x.length === y.length && x.every((v, i) => v === y[i]);
  }
  function labUnsaved(book, s, taskId, entry) {
    const t = labTask(book, taskId);
    if (!t || !s) return false;
    const values = labValues(t, ownGet(s.drafts, taskId));
    const done = ownGet(s.done, taskId) || null;
    if (!Object.keys(values).length && !done) return false;
    const same = x => !!x && x.task === taskId && sameValues(x.values, values) && sameSteps(x.done, done);
    return !same(entry) && !(Array.isArray(s.saved) ? s.saved : []).some(same);
  }
  function syncSavedDone(book, s, taskId) {
    const list = Array.isArray(s.saved) ? s.saved : [];
    const t = labTask(book, taskId);
    if (!t) return list;
    const values = labValues(t, ownGet(s.drafts, taskId));
    const done = ownGet(s.done, taskId);
    return list.map(x => {
      if (x.task !== taskId || !sameValues(x.values, values)) return x;
      const y = { task: x.task, values: x.values, at: x.at };
      if (done) y.done = { sig: done.sig, steps: done.steps.slice() };
      return y;
    });
  }

  function savedText(task, values) {
    if (!task) return '';
    return task.fields.map(f => ownGet(values, f.key)).filter(v => typeof v === 'string' && v).join(', ');
  }
  function kitOrder(bookFiles, files) {
    const names = (Array.isArray(bookFiles) ? bookFiles : []).map(f => String(f && f.name).normalize('NFC'));
    const rank = f => { const i = names.indexOf(String(f && f.name).normalize('NFC')); return i < 0 ? names.length : i; };
    return (Array.isArray(files) ? files : []).map((f, i) => ({ f, i, r: rank(f) })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.f);
  }

  function codeFromHash(hash) {
    const m = /(?:^#|&)k=([^&]*)/.exec(String(hash || ''));
    if (!m) return null;
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }

  function parseRoute(hash) {
    const m = /^#(?:(week|latest|lab|archive|kit|switches|check|mail)|sw-([a-z][a-z0-9-]*)|check-([a-z][a-z0-9-]*))$/.exec(String(hash || ''));
    if (!m) return null;
    return m[1] ? { section: m[1] } : m[2] ? { section: 'switches', sw: m[2] } : { section: 'check', list: m[3] };
  }

  function fmtBytes(n) {
    if (!(n > 0)) return '';
    return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))}KB` : `${(n / 1024 / 1024).toFixed(1)}MB`;
  }

  function promptParts(text) {
    return String(text == null ? '' : text).split('\n').map(line => ({ text: line, head: /^\[[^[\]\n]+\]$/.test(line) }));
  }

  const api = {
    normalizeCode, codeProblem, hashCode, checkCode, isMonday, validatePatchnotes, validateReviews, reviewFor, validateBook, validateKit, jsonForScript, pickWeeks, fill, countLabel,
    fmtDate, dateParts, weekTitle, stamp, filterWeeks, splitHits, validEmail, fromKey, buildBody, buildPayload, readChecks, codeFromHash, parseRoute, fmtBytes,
    cleanValue, clipRaw, stepsSig, localDay, labTask, buildLab, readLab, labJSON, saveLab, sameValues, LAB_MAX, SAVED_MAX, promptParts,
    cleanDone, labValues, labUnsaved, syncSavedDone, savedText, kitOrder, validateChannels, approvedChannels, httpsUrl, CHANNEL_STATUS,
  };
  if (typeof document === 'undefined') return api;


  const T = C.T;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return el;
  }

  const store = (() => {
    try { const k = '__synk_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { return null; }
  })();
  const getStored = k => { if (!store) return null; try { return store.getItem(k); } catch (e) { return null; } };
  const readJSON = id => { const el = document.getElementById(id); if (!el) return null; try { return JSON.parse(el.textContent); } catch (e) { return null; } };
  const RAW = readJSON('book-data') || {};
  const B = {
    groups: RAW.groups || [], switches: RAW.switches || [], checklists: RAW.checklists || [],
    kit: RAW.kit || { howto: [], files: [] }, lab: RAW.lab && RAW.lab.tasks && RAW.lab.tasks.length ? RAW.lab : null,
  };
  const FALLBACK = readJSON('pn-fallback');
  const REVIEWS = (readJSON('review-data') || {}).reviews || [];
  const ASSETS = readJSON('asset-info') || {};

  async function copyText(text) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* 다음 길 */ }
    const ta = h('textarea', { 'aria-hidden': 'true', tabindex: '-1', readonly: true, class: 'mn-offscreen' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  function selectAll(el) {
    const r = document.createRange(); r.selectNodeContents(el);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  function copyButton(getText, target, label) {
    const b = h('button', { type: 'button', class: 'mn-copy', 'aria-label': label ? `${label} ${T.copy}` : T.copy },
      h('span', { class: 'mn-copy-ic', 'aria-hidden': 'true' }), h('span', { class: 'mn-copy-t', text: T.copy }));
    let timer = 0;
    b.addEventListener('click', async () => {
      const ok = await copyText(getText());
      const t = $('.mn-copy-t', b);
      clearTimeout(timer);
      if (ok) { b.dataset.state = 'done'; t.textContent = T.copied; }
      else { b.dataset.state = 'fail'; t.textContent = T.copyFail; if (target) selectAll(target); }
      live(ok ? T.copied : T.copyFail);
      timer = setTimeout(() => { b.dataset.state = ''; t.textContent = T.copy; }, ok ? 1600 : 3200);
    });
    return b;
  }
  function live(msg) { const el = $('#mn-live'); if (el) { el.textContent = ''; setTimeout(() => { el.textContent = msg; }, 30); } }

  const lightLabel = light => (C.LIGHTS[light] || {}).label || '';
  const lightClass = (base, light) => base + (light === 'change' ? ' is-change' : '');
  function fillPrompt(pre, text) {
    const parts = promptParts(text);
    const kids = [];
    parts.forEach((p, i) => {
      if (p.head) kids.push(h('span', { class: 'mn-ph', text: p.text }));
      else if (p.text) kids.push(document.createTextNode(p.text));
      if (i < parts.length - 1) kids.push(document.createTextNode('\n'));
    });
    pre.replaceChildren(...kids);
  }
  function promptBox(text, label) {
    const pre = h('pre', { class: 'mn-prompt', tabindex: '0' });
    fillPrompt(pre, text);
    return h('div', { class: 'mn-promptbox' }, pre, h('div', { class: 'mn-promptbar' }, copyButton(() => text, pre, label)));
  }

  const SLIDES = 3;
  const isEnded = state => !!state.grant && !P.isActive(state.grant);
  const recipeName = state => (isEnded(state) ? T.endedRecipe : T.recipe);
  function nameWeek(state) {
    for (const el of [$('#week-title'), ...$$('a[href="#week"]')]) {
      if (!el) continue;
      if (!el.dataset.base) el.dataset.base = el.textContent;
      el.textContent = isEnded(state) ? T.endedWeekNav : el.dataset.base;
    }
  }
  function renderSlides(state) {
    const root = $('#slides');
    const w = state.weeks[0];
    const i = Math.max(0, Math.min(SLIDES, state.slide || 0));
    state.slide = i;
    if (!w) { root.replaceChildren(h('div', {}, h('p', { class: 's-t', text: T.empty }))); return; }
    const title = text => h('p', { class: text.length > (C.LANG === 'en' ? 44 : 28) ? 's-t is-long' : 's-t', text });
    const k = (left, right, leftClass) => h('p', { class: 's-k' }, h('span', { class: leftClass || null, text: left }), h('span', { class: 'mono', text: right }));
    const pos = `${i} / ${SLIDES}`;
    let slide;
    if (i === 0) {
      const row = (n, label, text, cls) => h('li', {}, h('button', { type: 'button', 'data-to': n }, h('b', { class: cls || null, text: label }), h('span', { text })));
      slide = h('div', { class: 's-cover' },
        k(T.screenTag, stamp(w.revised ? w.revised.date : w.published)),
        h('p', { class: 's-t', text: weekTitle(w.week) }),
        h('ol', { class: 's-l' },
          row(1, lightLabel(w.verdict.light), w.verdict.headline, w.verdict.light === 'change' ? 'is-change' : ''),
          row(2, T.waste, w.waste.name),
          row(3, recipeName(state), w.recipe.title)));
    } else if (i === 1) {
      slide = h('div', {}, k(lightLabel(w.verdict.light), pos, w.verdict.light === 'change' ? 'is-change' : ''), title(w.verdict.headline), h('p', { class: 's-d', text: w.verdict.body }));
    } else if (i === 2) {
      slide = h('div', {}, k(T.waste, pos), title(w.waste.name), h('p', { class: 's-d', text: `${T.wasteInstead} · ${w.waste.instead}` }));
    } else {
      slide = h('div', {}, k(recipeName(state), pos), title(w.recipe.title), h('p', { class: 's-d', text: `${T.recipeWhen} · ${w.recipe.when}` }));
    }
    root.replaceChildren(slide);
    $('#slide-pos').textContent = i === 0 ? T.slideAll : pos;
    const [prev, next] = $$('#slide-ctl button');
    prev.disabled = i === 0; next.disabled = i === SLIDES;
  }
  function goSlide(state, i) { state.slide = Math.max(0, Math.min(SLIDES, i)); renderSlides(state); }

  const FIRST_FIXES = 6;
  const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  function fixItem(x, q) {
    return h('li', { class: 'mn-fix' }, hitsInto(h('h4'), x.job, q),
      h('div', {},
        h('dl', { class: 'mn-dl' }, h('dt', { text: T.reviewWas }), hitsInto(h('dd'), x.was, q), h('dt', { class: 'is-now', text: T.reviewNow }), hitsInto(h('dd', { class: 'is-now' }), x.now, q)),
        hitsInto(h('p', { class: 'mn-fix-why' }), x.why, q),
        h('p', { class: 'mn-fix-from' },
          h('span', {}, h('span', { class: 'mn-fix-k', text: T.reviewWhere }), hitsInto(h('span'), x.where, q)),
          h('span', {}, h('span', { class: 'mn-fix-k', text: T.reviewSources }), x.sources.flatMap((u, i) => [i ? ', ' : null, h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: hostOf(u) })])))));
  }
  function fixList(r, q) {
    if (!r.fixes.length) return [];
    const cut = q ? r.fixes.length : FIRST_FIXES, rest = r.fixes.slice(cut), id = `fixes-${r.on}`;
    const list = h('ol', { class: 'mn-fixes' }, r.fixes.slice(0, cut).map(x => fixItem(x, q)));
    if (!rest.length) return [list];
    const panel = h('div', { class: 'mn-fold', id }, h('ol', { class: 'mn-fixes' }, rest.map(x => fixItem(x, q))));
    const more = h('button', { type: 'button', class: 'mn-textbtn mn-fixmore', 'aria-expanded': 'false', 'aria-controls': id, text: fill(T.reviewMore, { n: rest.length }) });
    more.addEventListener('click', () => {
      const open = !panel.classList.contains('is-open'), tall = panel.offsetHeight;
      panel.classList.toggle('is-open', open);
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? T.reviewLess : fill(T.reviewMore, { n: rest.length });
      follow(panel, open ? 0 : tall);
    });
    return [list, panel, more];
  }
  let folding = 0;
  function follow(panel, tall) {
    const mine = ++folding, end = performance.now() + 600, root = document.documentElement;
    let moved = 0;
    root.style.overflowAnchor = tall ? 'none' : '';
    const step = () => {
      if (mine !== folding || !tall) return;
      const y = scrollY;
      if (panel.isConnected) scrollBy(0, panel.offsetHeight - tall - moved);
      moved += scrollY - y;
      if (panel.isConnected && performance.now() < end) requestAnimationFrame(step); else root.style.overflowAnchor = '';
    };
    step();
  }
  const reviewHead = r => (r.fixes.length ? fill(r.fixes.length === 1 ? T.reviewTitleOne : T.reviewTitle, { n: r.fixes.length }) : T.reviewNone);
  function getable(state, version) {
    if (state.grant) return state.grant.lang === C.LANG && Boolean(state.grant.current && state.grant.current.files.pdf) && state.grant.current.version === version;
    const last = (state.reviews || []).find(r => r.pdf);
    return Boolean(last) && last.pdf.version === version;
  }
  const reviewScope = (r, state) => fill(T.reviewScope, r.scope) + (r.pdf ? ' ' + fill(getable(state, r.pdf.version) ? T.reviewPdf : T.reviewPdfPast, r.pdf) : '');
  function reviewBox(r, state) {
    return h('div', { class: 'mn-wk mn-grid mn-review' },
      h('div', {}, h('p', { class: 'mn-lbl', text: T.reviewTab }), h('p', { class: 'mn-meta' }, h('span', { class: 'num', text: fmtDate(r.on) }))),
      h('div', {}, h('h3', { text: reviewHead(r) }), h('p', { class: 'mn-verdict-b', text: reviewScope(r, state) }), fixList(r, '')));
  }

  function renderWeek(state) {
    const root = $('#week-body');
    root.replaceChildren();
    nameWeek(state);
    const w = state.weeks[0];
    if (state.note) root.append(h('p', { class: 'mn-note mn-opennote', role: 'status', text: state.note }));
    if (isEnded(state)) root.append(endedBox(state.grant));
    if (!w) { root.append(h('p', { class: 'mn-note', text: T.empty })); return; }
    const meta = h('p', { class: 'mn-meta' },
      h('span', { class: 'num', text: fill(T.updated, { date: fmtDate(w.revised ? w.revised.date : w.published) }) }),
      h('span', { class: 'num', text: countLabel(state.weeks, state.season) }));
    const verdict = h('div', { class: 'mn-wk mn-grid' },
      h('div', {}, h('p', { class: lightClass('mn-lbl', w.verdict.light), text: lightLabel(w.verdict.light) }), meta),
      h('div', {}, h('h3', { class: 'mn-verdict-h', text: w.verdict.headline }), h('p', { class: 'mn-verdict-b', text: w.verdict.body }),
        w.revised ? h('p', { class: 'mn-revised' }, h('span', { class: 'num', text: fill(T.revised, { date: fmtDate(w.revised.date) }) }), w.revised.note) : null));
    const waste = h('div', { class: 'mn-wk mn-grid mn-waste' },
      h('p', { class: 'mn-lbl', text: T.waste }),
      h('div', {}, h('h3', { text: w.waste.name }),
        h('dl', { class: 'mn-dl' }, h('dt', { text: T.wasteWhy }), h('dd', { text: w.waste.why }), h('dt', { text: T.wasteInstead }), h('dd', { text: w.waste.instead }))));
    const recipe = h('div', { class: 'mn-wk mn-grid mn-recipe' },
      h('p', { class: 'mn-lbl', text: recipeName(state) }),
      h('div', {}, h('h3', { text: w.recipe.title }),
        h('p', { class: 'mn-when' }, h('span', { class: 'mn-when-k', text: T.recipeWhen }), w.recipe.when),
        promptBox(w.recipe.prompt, w.recipe.title)));
    const review = reviewFor(state.reviews, w.week);
    if (review) root.append(reviewBox(review, state));
    root.append(verdict, waste, recipe);
    if (state.stale) root.prepend(h('p', { class: 'mn-note mn-stale', role: 'status', text: T.stale }));
  }

  const endDay = g => {
    const day = P.kstDay(g.updatesUntil), year = day.slice(0, 4), text = fmtDate(day);
    return year === P.kstDay(Date.now()).slice(0, 4) ? text : C.LANG === 'en' ? `${text}, ${year}` : `${year}년 ${text}`;
  };
  function endedBox(g) {
    return h('div', { class: 'mn-ended', role: 'note' },
      h('h3', { text: fill(T.endedTitle, { end: endDay(g) }) }), h('p', { text: T.endedBody }), h('p', { text: T.endedRenew }));
  }
  const inApp = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
  const whyText = (why, wrong = T.codeWrong) => (why === 'invalid' ? wrong : why === 'busy' ? T.codeTooMany : why === 'revoked' ? T.revoked : T.codeServer);

  function renderLatest(state) {
    const root = $('#latest-body');
    if (!root) return;
    const sub = $('#latest .mn-sub');
    if (sub.dataset.base === undefined) sub.dataset.base = sub.textContent;
    sub.textContent = state.grant && !P.isActive(state.grant) ? T.endedSub : sub.dataset.base;
    const own = state.grant && state.grant.lang === C.LANG && state.grant.current && state.grant.current.files.kit;
    $('#kit-same').hidden = !(own && own.size === ASSETS.zipBytes);
    root.replaceChildren(...(state.grant ? grantView(state, state.grant) : sharedView(state)));
  }
  function grantView(state, g) {
    const left = P.daysLeft(g.updatesUntil);
    const ended = !P.isActive(g);
    const msg = h('p', { class: 'mn-getmsg', role: 'status' });
    const get = (kind, label) => {
      const f = g.current && g.current.files[kind];
      if (!f) return null;
      const t = h('span', { class: 'mn-get-t', text: label });
      const b = h('button', { type: 'button', class: 'mn-get', 'data-kind': kind }, t, h('span', { class: 'mn-get-n num', text: fmtBytes(f.size) }));
      b.addEventListener('click', async () => {
        if (b.disabled) return;
        b.disabled = true; t.textContent = T.getting; msg.textContent = '';
        const r = await P.link(g.session, kind);
        b.disabled = false; t.textContent = label;
        if (r.why === 'revoked') { dropGrant(); return; }
        if (r.why === 'session') { askAgain(state); $('#personal').focus(); return; }
        msg.textContent = r.url ? T.started : r.why === 'notReady' ? T.notReady : r.why === 'busy' ? T.codeTooMany : T.getFail;
        msg.dataset.state = r.url ? '' : 'fail';
        if (r.url) { const a = h('a', { href: r.url, rel: 'noreferrer', hidden: true }); document.body.append(a); a.click(); a.remove(); }
      });
      return b;
    };
    const forget = h('button', { type: 'button', class: 'mn-textbtn mn-forget', text: T.forget });
    let armed = 0;
    forget.addEventListener('click', () => {
      if (!armed) {
        forget.textContent = T.forgetConfirm; forget.dataset.armed = '1'; live(T.forgetConfirm);
        armed = setTimeout(() => { armed = 0; forget.textContent = T.forget; delete forget.dataset.armed; }, 5000);
        return;
      }
      clearTimeout(armed);
      forgetAll(); leave('forgotten');
    });
    const releases = g.releases.filter(r => r.changes.length);
    return [
      h('p', { class: 'mn-period num', text: ended ? fill(T.endedTitle, { end: endDay(g) }) : left > 1 ? fill(T.period, { end: endDay(g), n: left }) : left === 1 ? fill(T.periodOne, { end: endDay(g) }) : T.periodLast }),
      state.again ? h('div', { class: 'mn-renew is-again' }, h('p', { class: 'mn-lead', role: 'status', text: T.personalAgain }), ...personalForm(state)) : null,
      state.offline ? h('p', { class: 'mn-hint mn-offline', text: T.offline }) : null,
      g.current
        ? h('div', { class: 'mn-edition' },
          h('h3', { text: fill(T.edition, { v: g.current.version, date: fmtDate(g.current.releasedOn) }) }),
          h('div', { class: 'mn-getrow' }, get('pdf', T.getPdf), get('kit', T.getKit)), msg,
          inApp ? h('p', { class: 'mn-hint', text: T.inapp }) : null)
        : h('p', { class: 'mn-note', text: T.notReady }),
      releases.length ? h('div', { class: 'mn-changes' }, h('h3', { class: 'mn-labk', text: T.changesTitle }),
        h('ol', {}, releases.map(r => h('li', {}, h('p', { class: 'mn-changes-v num', text: fill(T.changesEdition, { v: r.version, date: fmtDate(r.releasedOn) }) }),
          h('ul', {}, r.changes.map(c => h('li', { text: c }))))))) : null,
      ended && !state.again ? h('div', { class: 'mn-renew' }, h('p', { class: 'mn-lead', text: T.renewLead }), ...personalForm(state)) : null,
      h('p', { class: 'mn-latestfoot' }, forget),
    ].filter(Boolean);
  }
  function personalForm(state) {
    const err = h('p', { class: 'mn-err', id: 'personal-err', role: 'alert', text: state.revoked ? T.revoked : '' });
    const input = h('input', { id: 'personal', type: 'text', inputmode: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '40', placeholder: 'SYNK-XXXX-XXXX', 'aria-describedby': 'personal-err' });
    const btn = h('button', { type: 'submit', class: 'arr', text: T.personalGo });
    const form = h('form', { class: 'mn-code', novalidate: true },
      h('label', { for: 'personal', class: 'mn-plabel', text: T.personalLabel }), h('div', { class: 'mn-coderow' }, input, btn));
    input.addEventListener('input', () => { err.textContent = ''; });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (btn.disabled) return;
      const v = normalizeCode(input.value);
      const p = codeProblem(v);
      if (p) { err.textContent = p.kind === 'char' ? fill(T.codeBadChar, { ch: p.ch }) : fill(T.codeShort, { n: p.n }); input.focus(); return; }
      if (!P.looksPersonal(v)) { err.textContent = (await checkCode(v).catch(() => null)) ? T.personalSameAsBook : T.personalWrong; input.focus(); return; }
      btn.disabled = true; btn.textContent = T.opening; btn.classList.remove('arr');
      const r = await P.open({ code: v });
      btn.disabled = false; btn.textContent = T.personalGo; btn.classList.add('arr');
      if (!r.grant) { err.textContent = whyText(r.why, T.personalWrong); input.focus(); return; }
      if (state.grant && !state.again && !P.isActive(r.grant)) { err.textContent = T.personalEnded; input.focus(); return; }
      const kept = rememberGrant(r.grant);
      if (kept && moveLang(r.grant)) return;
      state.revoked = false; state.note = kept ? '' : T.noStore;
      setGrant(r.grant);
      const el = $('#latest-title'); el.tabIndex = -1; el.focus({ preventScroll: true });
    });
    return [form, err];
  }
  function sharedView(state) {
    return [h('p', { class: 'mn-lead', text: T.sharedLead }), ...personalForm(state), h('p', { class: 'mn-hint', text: T.personalHelp })];
  }

  let page = null;
  const savedGrant = () => P.readGrant(getStored(C.STORE.personal));
  function rememberGrant(g) {
    if (!store) return false;
    try { store.setItem(C.STORE.personal, P.grantJSON(g, localDay())); return true; } catch (e) { return false; }
  }
  function forgetAll() { if (store) for (const k of [C.STORE.personal, C.STORE.reader]) try { store.removeItem(k); } catch (e) { /* 다음 열쇠로 */ } }
  function leave(why) {
    try { sessionStorage.setItem('synk.ai-manual.note', why); } catch (e) { /* 안내 없이 돌아간다 */ }
    location.replace(location.pathname + location.search);
  }
  function takeNote() {
    try { const v = sessionStorage.getItem('synk.ai-manual.note'); sessionStorage.removeItem('synk.ai-manual.note'); return v === 'revoked' ? T.revoked : v === 'forgotten' ? T.forgotten : ''; } catch (e) { return ''; }
  }
  function dropGrant() {
    if (store) try { store.removeItem(C.STORE.personal); } catch (e) { /* 아래에서 화면만 바꾼다 */ }
    if (!savedHash()) { leave('revoked'); return; }
    page.state.revoked = true;
    setGrant(null);
  }
  function askAgain(state) { state.again = true; state.offline = false; renderLatest(state); }
  function setGrant(g) {
    if (!page) return;
    page.state.grant = g; page.state.offline = false; page.state.again = false;
    page.repaint();
  }
  function moveLang(g) {
    if (g.lang === langOf()) return false;
    location.replace(g.lang === 'en' ? 'en/' : '../?lang=ko');
    return true;
  }
  async function refreshGrant() {
    const before = page.state.grant;
    const r = await P.open({ session: before.session });
    if (page.state.grant !== before) return;
    if (r.why === 'revoked') { dropGrant(); return; }
    if (r.why === 'session') { askAgain(page.state); return; }
    if (!r.grant) { page.state.offline = true; renderLatest(page.state); return; }
    rememberGrant(r.grant);
    const same = JSON.stringify(r.grant) === JSON.stringify(before) && P.isActive(r.grant) === page.active;
    if (!same) setGrant(r.grant);
  }

  function hitsInto(el, text, q) {
    const whole = s => s.replace(/\/(?=[가-힣])/g, '/\u2060');
    for (const part of splitHits(text, q)) el.append(part.hit ? h('b', { text: part.text }) : document.createTextNode(whole(part.text)));
    return el;
  }
  function weekDetail(w, q) {
    const box = h('div', { class: 'mn-detail' });
    box.append(hitsInto(h('p', { class: 'mn-detail-b' }), w.verdict.body, q));
    const r = reviewFor(page.state.reviews, w.week);
    if (r) box.append(h('div', { class: 'mn-sub-wk mn-review' }, h('p', { class: 'mn-lbl', text: T.reviewTab }), h('h4', { text: reviewHead(r) }), h('p', { class: 'mn-when', text: reviewScope(r, page.state) }), fixList(r, q)));
    if (w.revised) box.append(h('p', { class: 'mn-revised' }, h('span', { class: 'num', text: fill(T.revised, { date: fmtDate(w.revised.date) }) }), hitsInto(h('span'), w.revised.note, q)));
    box.append(
      h('div', { class: 'mn-sub-wk mn-waste' }, h('p', { class: 'mn-lbl', text: T.waste }), hitsInto(h('h4'), w.waste.name, q),
        h('dl', { class: 'mn-dl' }, h('dt', { text: T.wasteWhy }), hitsInto(h('dd'), w.waste.why, q), h('dt', { text: T.wasteInstead }), hitsInto(h('dd'), w.waste.instead, q))),
      h('div', { class: 'mn-sub-wk mn-recipe' }, h('p', { class: 'mn-lbl', text: T.recipe }), hitsInto(h('h4'), w.recipe.title, q),
        h('p', { class: 'mn-when' }, h('span', { class: 'mn-when-k', text: T.recipeWhen }), hitsInto(h('span'), w.recipe.when, q)),
        promptBox(w.recipe.prompt, w.recipe.title)));
    return box;
  }
  function renderArchive(state) {
    const list = $('#archive-list');
    const q = $('#archive-q').value;
    const past = state.weeks.slice(1);
    const shown = filterWeeks(past, q, state.reviews);
    $('#archive-count').textContent = fill(T.weeksCount, { n: shown.length });
    list.replaceChildren();
    if (state.grant && !P.isActive(state.grant)) list.append(h('li', { class: 'mn-note mn-endedline', text: fill(T.endedWeeks, { end: endDay(state.grant) }) }));
    if (!past.length) { list.append(h('li', { class: 'mn-note', text: T.empty })); return; }
    if (!shown.length) { list.append(h('li', { class: 'mn-note', text: T.noMatch })); return; }
    for (const w of shown) {
      const [mo, da] = dateParts(w.week);
      const id = `wk-${w.week}`;
      const open = state.open.has(w.week);
      const btn = h('button', { type: 'button', class: 'mn-row-btn', 'aria-expanded': String(open), 'aria-controls': id },
        h('span', { class: lightClass('mn-row-light', w.verdict.light), text: lightLabel(w.verdict.light) }),
        hitsInto(h('span', { class: 'mn-row-h' }), w.verdict.headline, q),
        h('span', { class: 'mn-row-tog', 'aria-hidden': 'true' }));
      btn.addEventListener('click', () => { if (state.open.has(w.week)) state.open.delete(w.week); else state.open.add(w.week); renderArchive(state); $(`[aria-controls="${id}"]`).focus(); });
      const li = h('li', { class: 'mn-row' + (open ? ' is-open' : '') },
        h('time', { class: 'mn-row-date num', datetime: w.week }, h('span', { text: mo }), h('span', { text: da })),
        h('div', { class: 'mn-row-main' }, btn, open ? Object.assign(weekDetail(w, q), { id }) : h('div', { id, hidden: true })));
      list.append(li);
    }
  }

  function jellyTabs(bar, tabs, onPick) {
    const jelly = h('span', { class: 'jelly', 'aria-hidden': 'true' });
    bar.prepend(jelly);
    bar.classList.add('on');
    let at = null;
    const place = (b, move) => {
      const to = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight };
      if (!to.w) return;
      if (move && at && !still && jelly.animate && (at.x !== to.x || at.y !== to.y || at.w !== to.w)) {
        const r = to.x > at.x || (to.x === at.x && to.y > at.y), L = (a, c, t) => a + (c - a) * t;
        const l = r ? L(at.x, to.x, 0.22) : L(at.x, to.x, 0.78), rr = r ? L(at.x + at.w, to.x + to.w, 0.78) : L(at.x + at.w, to.x + to.w, 0.22);
        const ym = L(at.y, to.y, 0.5), hm = L(at.h, to.h, 0.5);
        jelly.animate([
          { transform: `translate(${at.x}px,${at.y}px) scaleY(1)`, width: at.w + 'px', height: at.h + 'px' },
          { transform: `translate(${l}px,${ym}px) scaleY(.88)`, width: Math.max(rr - l, 1) + 'px', height: hm + 'px', offset: 0.45 },
          { transform: `translate(${to.x}px,${to.y}px) scaleY(1.05)`, width: to.w + 'px', height: to.h + 'px', offset: 0.78 },
          { transform: `translate(${to.x}px,${to.y}px) scaleY(1)`, width: to.w + 'px', height: to.h + 'px' }], { duration: 480, easing: 'cubic-bezier(.3,.7,.25,1)' });
      }
      jelly.style.transform = `translate(${to.x}px,${to.y}px)`; jelly.style.width = to.w + 'px'; jelly.style.height = to.h + 'px'; at = to;
    };
    const pick = (b, focus, quiet) => {
      tabs.forEach(t => { const on = t === b; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      place(b, true); onPick(b);
      if (focus) b.focus({ preventScroll: !!quiet });
      if (!quiet) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still ? 'auto' : 'smooth' });
    };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', e => {
        if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); pick(tabs[e.key === 'Home' ? 0 : tabs.length - 1], true); return; }
        const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (k) { e.preventDefault(); pick(tabs[(i + k + tabs.length) % tabs.length], true); }
      });
    });
    const edge = () => { bar.classList.toggle('more-l', bar.scrollLeft > 2); bar.classList.toggle('more-r', bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 2); };
    const again = () => { const cur = tabs.find(t => t.getAttribute('aria-selected') === 'true'); if (cur) place(cur, false); edge(); };
    bar.addEventListener('scroll', edge, { passive: true });
    requestAnimationFrame(again);
    addEventListener('resize', again);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    return { pick };
  }

  async function renderKit() {
    const root = $('#kit-body');
    const zip = $('#kit-zip');
    if (ASSETS.zipBytes) $('#kit-size').textContent = fmtBytes(ASSETS.zipBytes);
    zip.setAttribute('href', ASSETS.zip || C.KIT.file);
    zip.setAttribute('download', C.KIT.downloadName);
    $('#kit-howto').replaceChildren(...(B.kit.howto || []).map(line => h('li', { text: line })));
    root.replaceChildren(h('p', { class: 'mn-note', role: 'status', text: T.kitLoading }));
    let kit = null;
    try {
      const r = await fetch(ASSETS.kit || 'data/kit.json', { cache: 'no-cache' });
      if (r.ok) kit = await r.json();
    } catch (e) { kit = null; }
    if (!kit || !Array.isArray(kit.files) || !kit.files.length) { root.replaceChildren(h('p', { class: 'mn-note', role: 'status', text: T.kitFail })); return; }
    const files = kitOrder(B.kit.files, kit.files);
    const roleOf = name => ((B.kit.files || []).find(f => String(f.name).normalize('NFC') === String(name).normalize('NFC')) || {}).role || '';
    const bar = h('div', { class: 'tour-tabs mn-tabs', role: 'tablist', 'aria-label': T.kitTabs });
    const tabs = files.map((f, i) => h('button', { type: 'button', role: 'tab', id: `kt-${i}`, 'aria-selected': String(i === 0), 'aria-controls': 'kit-panel', tabindex: i === 0 ? '0' : '-1', class: 'num' }, f.name));
    bar.append(...tabs);
    const role = h('p', { class: 'mn-filerole', id: 'kit-role' });
    const pre = h('pre', { class: 'mn-file', tabindex: '0' });
    const panel = h('div', { id: 'kit-panel', role: 'tabpanel', 'aria-labelledby': 'kt-0', 'aria-describedby': 'kit-role', class: 'mn-filepanel' }, role, pre);
    let cur = files[0];
    const show = b => { const i = tabs.indexOf(b); cur = files[i]; pre.textContent = cur.text; role.textContent = roleOf(cur.name); panel.setAttribute('aria-labelledby', b.id); };
    const head = h('div', { class: 'mn-filehead' }, bar, copyButton(() => cur.text, pre, null));
    root.replaceChildren(h('div', { class: 'mn-filebox' }, head, panel));
    show(tabs[0]);
    jellyTabs(bar, tabs, show);
  }

  function renderSwitches() {
    const root = $('#switches-body');
    root.replaceChildren();
    for (const g of B.groups) {
      const items = B.switches.filter(s => s.group === g.id);
      if (!items.length) continue;
      root.append(h('h3', { class: 'mn-group' }, h('span', { text: g.name }), h('span', { class: 'mn-from', text: g.from })));
      root.append(h('ul', { class: 'mn-switches' }, ...items.map(s => h('li', { class: 'mn-switch', id: `sw-${s.id}` },
        h('h4', { tabindex: '-1', text: s.name }),
        h('p', { class: 'mn-when' }, h('span', { class: 'mn-when-k', text: T.switchWhen }), s.when),
        h('p', { class: 'mn-when' }, h('span', { class: 'mn-when-k', text: T.switchReady }), s.ready),
        promptBox(s.prompt, s.name),
        h('p', { class: 'mn-when mn-guard' }, h('span', { class: 'mn-when-k', text: T.switchGuard }), s.guard)))));
    }
  }

  function renderChecklist() {
    const lists = B.checklists;
    const root = $('#check-body');
    if (!lists.length) { root.replaceChildren(); return null; }
    const all = lists.flatMap(c => c.items);
    let done = readChecks(getStored(C.STORE.checklist), all);
    let broken = false;
    const change = fn => {
      if (store && !broken) done = readChecks(getStored(C.STORE.checklist), all);
      fn(done);
      if (store) try { store.setItem(C.STORE.checklist, JSON.stringify([...done])); broken = false; } catch (e) { if (!broken) live(T.labSaveFail); broken = true; }
      paint();
    };
    const bar = h('div', { class: 'tour-tabs mn-tabs mn-tabs2', role: 'tablist', 'aria-label': T.checkTabs });
    const tabs = lists.map((c, i) => h('button', { type: 'button', role: 'tab', id: `cl-${c.id}`, 'aria-selected': String(i === 0), 'aria-controls': 'check-panel', tabindex: i === 0 ? '0' : '-1' }, c.name));
    bar.append(...tabs);
    const from = h('p', { class: 'mn-cap mn-checkfrom' });
    const list = h('ul', { class: 'mn-checks' });
    const status = h('p', { class: 'mn-remain', role: 'status' });
    const reset = h('button', { type: 'button', class: 'mn-textbtn', text: T.reset });
    const panel = h('div', { id: 'check-panel', role: 'tabpanel', 'aria-labelledby': tabs[0].id }, from, list, h('div', { class: 'mn-checkfoot' }, status, reset));
    let cur = lists[0];
    const paint = () => {
      const n = cur.items.filter(it => !done.has(it.id)).length;
      status.replaceChildren(n ? h('span', { class: 'num', text: fill(T.remaining, { n }) }) : h('span', { text: fill(T.allDone, { name: cur.name }) }));
      $$('li', list).forEach(li => { const on = done.has(li.dataset.id); li.classList.toggle('is-done', on); const b = $('input', li); if (b) b.checked = on; });
    };
    const show = b => {
      cur = lists[tabs.indexOf(b)];
      panel.setAttribute('aria-labelledby', b.id);
      from.textContent = cur.from;
      list.replaceChildren(...cur.items.map(it => {
        const id = `ck-${it.id}`;
        const box = h('input', { type: 'checkbox', id });
        box.checked = done.has(it.id);
        box.addEventListener('change', () => change(d => { if (box.checked) d.add(it.id); else d.delete(it.id); }));
        return h('li', { 'data-id': it.id }, box, h('label', { for: id, text: it.text }));
      }));
      paint();
    };
    reset.addEventListener('click', () => { change(d => { for (const it of cur.items) d.delete(it.id); }); const f = $('input', list); if (f) f.focus(); });
    addEventListener('storage', e => {
      if (!store || broken || e.storageArea !== store || (e.key !== C.STORE.checklist && e.key !== null)) return;
      done = readChecks(getStored(C.STORE.checklist), all);
      paint();
    });
    root.replaceChildren(bar, panel);
    show(tabs[0]);
    const jt = jellyTabs(bar, tabs, show);
    return { pick: (id, focus) => { const b = tabs.find(t => t.id === `cl-${id}`); if (b) jt.pick(b, focus, true); return !!b; } };
  }

  function renderLab(go) {
    const lab = B.lab;
    const root = $('#lab-body');
    if (!lab || !root) return;
    const KEY = C.STORE.lab;
    const read = () => readLab(getStored(KEY), B);
    let st = read();
    const box = window.SynkMe ? window.SynkMe.start('manual') : null, me = box && box.hello ? box : null; // 앞 판의 me.js가 브라우저에 남아 있으면(공개 뒤 10분) 못 받은 것으로 치고 연다
    const LANG = C.LANG === 'en' ? 'en' : 'ko';
    let first = getStored(KEY) === null;
    const NEED = {
      'shop-detail': ['ad'], 'shop-review': ['reply'], 'shop-sns': ['ad', 'growth'], 'shop-notice': ['reply'],
      'plan-compare': ['data', 'growth'], 'plan-minutes': ['meeting'], 'plan-ad': ['ad'], 'plan-weekly': ['papers'],
      'office-sheet': ['data'], 'office-notice': ['papers', 'mail'], 'office-reply': ['reply', 'mail'], 'office-summary': ['papers'],
    };
    const AIM = { 'dev-landing': ['mvp'], 'dev-feature': ['mvp'], 'dev-ship': ['quality'] };
    const tasksOf = role => {
      const items = lab.tasks.filter(t => t.role === role).map(t => ({ id: t.id, task: t, for: { chore: NEED[t.id] || [], goal: AIM[t.id] || [] } }));
      const o = me ? me.order('먼저 보일 실습', items) : null;
      return { tasks: (o ? o.items : items).map(x => x.task), line: o && o.used ? me.line(o, { lang: LANG, done: () => refit() }) : null };
    };
    const story = () => (me ? me.seat('가게 이야기') : null);
    const EMPTY = `${KEY}.empty`, emptied = new Set((() => { try { return JSON.parse(store.getItem(EMPTY)) || []; } catch (e) { return []; } })());
    const keepEmpty = () => { try { if (emptied.size) store.setItem(EMPTY, JSON.stringify([...emptied])); else store.removeItem(EMPTY); } catch (e) { /* 저장이 막혔으면 이 화면에서만 안다 */ } };
    const valuesOf = t => {
      const own1 = ownGet(st.drafts, t.id) || {}, shop = t.role === 'shop' && story();
      if (!shop) return own1;
      const from = { shop: shop.value.name, tone: shop.value.tone, buyer: shop.value.who }, out = {};
      for (const f of t.fields) if (from[f.key] && !emptied.has(`${t.id}.${f.key}`)) out[f.key] = clipRaw(from[f.key]);
      return Object.assign(out, own1);
    };
    const aboutOf = t => {
      const told = story(), own1 = ownGet(st.drafts, t.id) || {};
      if (LANG !== 'ko' || t.role !== 'shop' || !told || (own1.shop && own1.shop !== told.value.name)) return [];
      const b = me.brief('실습 부탁');
      return b ? b.lines.filter(x => /^(가게가 하는 일|한 줄 소개|파는 것|값|운영 조건): /.test(x)).map(x => x.replace(/\n/g, ' ')) : [];
    };
    const filled = t => Object.assign({}, st, { drafts: Object.assign({}, st.drafts, { [t.id]: valuesOf(t) }) });
    const suggest = () => {
      if (!first || !me) return;
      const s = me.seat('직무'), role = s && lab.roles.some(r => r.id === s.value) ? s.value : lab.roles[0].id;
      st.role = role; st.task = tasksOf(role).tasks[0].id;
    };
    const used = () => { if (me) me.did({ act: 'save', topic: st.task }); };
    suggest();
    const msg = h('p', { class: 'mn-labmsg', hidden: true });
    const delMsg = h('li', { class: 'mn-labmsg mn-labdelmsg', hidden: true, tabindex: '-1' });
    const say = (text, bad, at = msg) => { at.textContent = text; at.hidden = false; if (bad) at.dataset.state = 'fail'; else delete at.dataset.state; };
    const hush = () => { for (const p of [msg, delMsg]) if (!p.hidden) { p.hidden = true; p.textContent = ''; delete p.dataset.state; } };
    let broken = false;
    const warn = h('p', { class: 'mn-labwarn', text: T.labNoStore, hidden: !!store });
    const foot = h('p', { class: 'mn-cap', text: store ? T.labLocal : T.labNoStore });
    const setBroken = b => {
      if (b === broken) return;
      broken = b; warn.hidden = !b; foot.textContent = b ? T.labNoStore : T.labLocal;
      if (b) live(T.labNoStore);
    };
    const write = () => { if (!store) return false; try { store.setItem(KEY, labJSON(st)); setBroken(false); return true; } catch (e) { setBroken(true); return false; } };
    const adopt = () => { if (!store || broken) return; const f = read(); st.drafts = f.drafts; st.done = f.done; st.saved = f.saved; };
    const commit = change => { adopt(); change(); hush(); return !store || write(); };
    let arm = null;
    const disarm = () => {
      if (!arm) return;
      clearTimeout(arm.timer);
      arm.btn.textContent = arm.text; arm.btn.setAttribute('aria-label', arm.label); delete arm.btn.dataset.armed;
      arm = null;
    };
    const ask = (btn, confirm, note) => {
      disarm();
      arm = { btn, text: btn.textContent, label: btn.getAttribute('aria-label'), timer: setTimeout(disarm, 5000) };
      btn.textContent = confirm; btn.dataset.armed = '1';
      btn.setAttribute('aria-label', `${arm.label}, ${confirm}`);
      live(note);
    };
    const asking = btn => !!arm && arm.btn === btn;
    const taskOf = id => labTask(B, id);
    const roleName = id => (lab.roles.find(r => r.id === id) || {}).name || '';

    const bar = h('div', { class: 'tour-tabs mn-tabs mn-tabs2', role: 'tablist', 'aria-label': T.labRole });
    const rtabs = lab.roles.map(r => h('button', { type: 'button', role: 'tab', id: `lr-${r.id}`, 'aria-selected': String(r.id === st.role), 'aria-controls': 'lab-panel', tabindex: r.id === st.role ? '0' : '-1' }, r.name));
    bar.append(...rtabs);
    const tabFor = role => rtabs.find(b => b.id === `lr-${role}`);

    const meTop = h('div', { class: 'mn-me' }), meTask = h('div', { class: 'mn-me' }), meField = h('div', { class: 'mn-me' }), meFoot = h('div', { class: 'mn-me' });
    const putLine = (box, line) => box.replaceChildren(...(line ? [line] : []));
    const taskList = h('div', { class: 'mn-labtasks' });
    const fieldList = h('div', { class: 'mn-labfields' });
    const pre = h('pre', { class: 'mn-prompt mn-labprompt', id: 'lab-prompt', tabindex: '0', 'aria-labelledby': 'lab-prompt-k' });
    const saveBtn = h('button', { type: 'button', class: 'mn-textbtn mn-labsave', text: T.labSave });
    const stepList = h('ul', { class: 'mn-checks mn-labsteps', 'aria-labelledby': 'lab-steps-k' });
    const stepStatus = h('p', { class: 'mn-remain', role: 'status' });
    const savedList = h('ul', { class: 'mn-labsaved', 'aria-labelledby': 'lab-saved-k' });
    const fullNote = h('p', { class: 'mn-cap mn-labfull', text: T.labFull, hidden: true });
    const wipe = h('button', { type: 'button', class: 'mn-textbtn mn-labwipe', text: T.labWipe });
    const panel = h('div', { id: 'lab-panel', role: 'tabpanel', 'aria-labelledby': `lr-${st.role}`, class: 'mn-labpanel' },
      h('fieldset', { class: 'mn-labset' }, h('legend', { class: 'mn-labk', text: T.labTask }), meTask, taskList),
      h('fieldset', { class: 'mn-labset' }, h('legend', { class: 'mn-labk', text: lab.frame.situation }), meField, fieldList,
        h('p', { class: 'mn-cap mn-labnote', text: fill(T.labFieldsNote, { empty: lab.frame.empty }) }), warn),
      h('div', { class: 'mn-labblock' }, h('h3', { class: 'mn-labk', id: 'lab-prompt-k', text: T.labPrompt }),
        h('div', { class: 'mn-promptbox' }, pre, h('div', { class: 'mn-promptbar' }, copyButton(() => { used(); return pre.textContent; }, pre, T.labPrompt), saveBtn), msg)),
      h('div', { class: 'mn-labblock' }, h('h3', { class: 'mn-labk', id: 'lab-steps-k', text: T.labSteps }), stepList, h('div', { class: 'mn-checkfoot' }, stepStatus)),
      h('div', { class: 'mn-labblock' }, h('h3', { class: 'mn-labk', id: 'lab-saved-k', text: T.labSavedTitle }), savedList, fullNote,
        h('div', { class: 'mn-labfoot' }, foot, wipe), meFoot));
    root.replaceChildren(meTop, bar, panel);

    const link = (href, text) => h('a', { class: 'mn-steplink arr', href, text, onclick: e => { e.preventDefault(); go(href, true); } });
    const paintTasks = () => {
      const list = tasksOf(st.role);
      putLine(meTask, list.line);
      taskList.replaceChildren(...list.tasks.map(t => {
        const id = `lt-${t.id}`;
        const r = h('input', { type: 'radio', name: 'lab-task', id, value: t.id });
        r.checked = t.id === st.task;
        r.addEventListener('change', () => { if (r.checked) { first = false; commit(() => { st.task = t.id; }); paintTask(); } });
        return h('div', { class: 'mn-labtask' }, r, h('label', { for: id }, h('b', { text: t.name }), h('span', { text: t.gain })));
      }));
    };
    const paintPrompt = () => { const t = taskOf(st.task); fillPrompt(pre, buildLab(B, st.task, valuesOf(t), aboutOf(t))); };
    const paintFields = () => {
      const t = taskOf(st.task);
      const d = valuesOf(t);
      const from = t.role === 'shop' ? story() : null;
      putLine(meField, from && (aboutOf(t).length || t.fields.some(f => ownGet(d, f.key) && !ownGet(ownGet(st.drafts, t.id) || {}, f.key))) ? me.line(from, { lang: LANG, done: () => refit() }) : null);
      fieldList.replaceChildren(...t.fields.map(f => {
        const id = `lf-${f.key}`;
        const inp = h('input', { type: 'text', id, maxlength: String(LAB_MAX * 2), autocomplete: 'off', enterkeyhint: 'next', placeholder: fill(T.labHint, { hint: f.hint }) });
        inp.value = ownGet(d, f.key) || '';
        inp.addEventListener('input', e => {
          const v = clipRaw(inp.value);
          if (v !== inp.value && !e.isComposing) inp.value = v;
          first = false;
          if (v.trim()) emptied.delete(`${t.id}.${f.key}`); else emptied.add(`${t.id}.${f.key}`);
          keepEmpty();
          commit(() => {
            const cur = ownGet(st.drafts, t.id) || (st.drafts[t.id] = {});
            if (v.trim()) cur[f.key] = v; else delete cur[f.key];
            if (!Object.keys(cur).length) delete st.drafts[t.id];
          });
          syncFields(inp); paintPrompt();
        });
        inp.addEventListener('compositionend', () => { if (clipRaw(inp.value) !== inp.value) inp.dispatchEvent(new Event('input')); });
        return h('div', { class: 'mn-labfield' }, h('label', { for: id, text: f.label }), inp);
      }));
    };
    const syncFields = skip => {
      const d = valuesOf(taskOf(st.task));
      for (const inp of $$('input', fieldList)) {
        if (inp === skip) continue;
        const v = ownGet(d, inp.id.slice(3)) || '';
        if (inp.value !== v) inp.value = v;
      }
    };
    const paintRemain = () => {
      const t = taskOf(st.task);
      const n = t.steps.length - ((ownGet(st.done, t.id) || {}).steps || []).length;
      stepStatus.replaceChildren(n ? h('span', { class: 'num', text: fill(T.remaining, { n }) }) : h('span', { text: T.labAllDone }));
    };
    const paintSteps = () => {
      const t = taskOf(st.task);
      const on = new Set((ownGet(st.done, t.id) || {}).steps || []);
      stepList.replaceChildren(...t.steps.map((s, i) => {
        const id = `ls-${i}`;
        const box = h('input', { type: 'checkbox', id });
        box.checked = on.has(i);
        const li = h('li', { class: on.has(i) ? 'is-done' : null }, box, h('div', { class: 'mn-labstep' }, h('label', { for: id, text: s.text }),
          s.see ? link(`#sw-${s.see}`, fill(T.labSeeSwitch, { name: (B.switches.find(x => x.id === s.see) || {}).name || '' })) : null,
          s.check ? link(`#check-${s.check}`, fill(T.labSeeCheck, { name: (B.checklists.find(x => x.id === s.check) || {}).name || '' })) : null));
        box.addEventListener('change', () => {
          commit(() => {
            const cur = new Set((ownGet(st.done, t.id) || {}).steps || []);
            if (box.checked) cur.add(i); else cur.delete(i);
            if (cur.size) st.done[t.id] = { sig: stepsSig(t), steps: [...cur].sort((a, b) => a - b) }; else delete st.done[t.id];
            st.saved = syncSavedDone(B, filled(t), t.id);
          });
          syncSteps();
        });
        return li;
      }));
      paintRemain();
    };
    const syncSteps = () => {
      const on = new Set((ownGet(st.done, st.task) || {}).steps || []);
      $$('input', stepList).forEach((x, i) => { x.checked = on.has(i); x.closest('li').classList.toggle('is-done', on.has(i)); });
      paintRemain();
    };
    const paintSaved = () => {
      disarm();
      fullNote.hidden = st.saved.length < SAVED_MAX;
      if (!st.saved.length) { savedList.replaceChildren(h('li', { class: 'mn-note', text: T.labEmptySaved })); return; }
      savedList.replaceChildren(...st.saved.map((e, i) => {
        const t = taskOf(e.task);
        const vals = savedText(t, e.values);
        const name = vals ? `${t.name}, ${vals}` : t.name;
        const load = h('button', { type: 'button', class: 'mn-textbtn', 'data-load': String(i), 'aria-label': `${name} ${T.labLoad}`, text: T.labLoad });
        const del = h('button', { type: 'button', class: 'mn-textbtn', 'data-del': String(i), 'aria-label': `${name} ${T.labDelete}`, text: T.labDelete });
        load.addEventListener('click', () => loadSaved(e, load));
        del.addEventListener('click', () => deleteSaved(e, i, del));
        return h('li', { class: 'mn-labsavedrow' },
          h('div', { class: 'mn-labsavedmain' }, h('b', { text: t.name }), vals ? h('span', { class: 'mn-labsavedval', text: vals }) : null),
          h('time', { class: 'mn-labsavedat num', datetime: e.at, text: fmtDate(e.at) }),
          h('div', { class: 'mn-labsavedact' }, load, del));
      }));
    };
    const paintTask = () => { paintFields(); paintPrompt(); paintSteps(); };
    const paintMe = () => {
      if (!me) return;
      putLine(meTop, me.hello({ slots: first ? ['직무'] : [], lang: LANG, done: () => refit() }));
      putLine(meFoot, me.foot({ lang: LANG, done: () => refit() }));
    };
    const paintAll = () => { paintMe(); paintTasks(); paintTask(); paintSaved(); };

    const jt = jellyTabs(bar, rtabs, b => {
      const role = b.id.slice(3);
      const changed = role !== st.role;
      if (changed) { first = false; if (me) me.tell({ job: role }); commit(() => { st.role = role; st.task = (tasksOf(role).tasks[0] || {}).id; }); }
      panel.setAttribute('aria-labelledby', b.id);
      paintAll();
      if (changed) live(fill(T.labRolePicked, { role: roleName(role), task: taskOf(st.task).name }));
    });
    const loadSaved = (e, btn) => {
      const t = taskOf(e.task);
      adopt();
      const x = st.saved.find(y => y.task === e.task && sameValues(y.values, e.values)) || e;
      if (!asking(btn) && labUnsaved(B, ownGet(st.drafts, t.id) || ownGet(st.done, t.id) ? filled(t) : st, t.id, x)) { ask(btn, T.labLoadConfirm, fill(T.labLoadAsk, { name: t.name })); return; }
      disarm();
      commit(() => {
        st.role = t.role; st.task = t.id;
        if (Object.keys(x.values).length) st.drafts[t.id] = Object.assign({}, x.values); else delete st.drafts[t.id];
        if (x.done) st.done[t.id] = { sig: x.done.sig, steps: x.done.steps.slice() }; else delete st.done[t.id];
      });
      jt.pick(tabFor(t.role), false, true);
      pre.focus();
      live(fill(T.labLoaded, { name: t.name }));
    };
    const deleteSaved = (e, i, btn) => {
      if (!asking(btn)) { ask(btn, T.labDeleteConfirm, T.labDeleteAsk); return; }
      disarm();
      const ok = commit(() => { st.saved = st.saved.filter(x => !(x.task === e.task && sameValues(x.values, e.values))); });
      paintSaved();
      if (!ok) { say(T.labDeleteFail, true, delMsg); savedList.insertBefore(delMsg, savedList.children[i] || null); }
      live(ok ? T.labDeleted : T.labDeleteFail);
      const next = $$('button[data-load]', savedList);
      (next[Math.min(i, next.length - 1)] || (ok ? saveBtn : delMsg)).focus();
      if (!ok) delMsg.scrollIntoView({ block: 'nearest' });
    };
    saveBtn.addEventListener('click', () => {
      const t = taskOf(st.task);
      disarm();
      let r = null;
      const ok = commit(() => {
        r = saveLab(st.saved, { task: t.id, values: labValues(t, valuesOf(t)), at: localDay(), done: ownGet(st.done, t.id) || null });
        st.saved = r.saved;
      });
      used();
      paintSaved();
      const text = !store || !ok ? T.labNoStore : r.dropped ? T.labSavedDropped : T.labSaved;
      say(text, !store || !ok);
      live(text);
    });
    let armed = 0;
    wipe.addEventListener('click', () => {
      if (!armed) {
        wipe.textContent = T.labWipeConfirm; wipe.dataset.armed = '1';
        armed = setTimeout(() => { armed = 0; wipe.textContent = T.labWipe; delete wipe.dataset.armed; }, 5000);
        live(T.labWipeConfirm);
        return;
      }
      clearTimeout(armed); armed = 0; wipe.textContent = T.labWipe; delete wipe.dataset.armed;
      disarm(); hush();
      if (store) try { store.removeItem(KEY); } catch (e) { /* 아래에서 빈 상태로 그린다 */ }
      st = readLab(null, B);
      if (me) me.forget();
      first = true; emptied.clear(); keepEmpty(); suggest();
      jt.pick(tabFor(st.role), false, true);
      live(T.labWiped);
    });
    addEventListener('storage', e => {
      if (!store || e.storageArea !== store || (e.key !== KEY && e.key !== null)) return;
      const wiped = e.key === null || e.newValue === null;
      if (broken && !wiped) return;
      if (wiped) hush();
      if (broken) { const f = readLab(null, B); st.drafts = f.drafts; st.done = f.done; st.saved = f.saved; }
      else adopt();
      syncFields(null); paintPrompt(); syncSteps(); paintSaved();
    });
    function refit() { suggest(); jt.pick(tabFor(st.role), false, true); }
    paintAll();
    if (me) {
      me.ready().then(ok => { if (ok) refit(); });
      me.invite({ lang: LANG, slots: { '직무': v => first && v !== st.role, '가게 이야기': () => st.role === 'shop' && !Object.keys(ownGet(st.drafts, st.task) || {}).length }, done: () => refit() });
    }
  }

  function renderMail() {
    const root = $('#mail-body');
    if (!root) return;
    if (!C.MAIL.open) { root.replaceChildren(h('p', { class: 'mn-note', text: T.mailOff })); return; }
    const from = fromKey(location.search);
    const err = h('p', { class: 'mn-err', id: 'mail-err', role: 'alert' });
    const email = h('input', { id: 'mail-email', type: 'email', inputmode: 'email', autocomplete: 'email', maxlength: '254', placeholder: T.emailPlaceholder, required: true, 'aria-describedby': 'mail-err' });
    const consent = h('input', { id: 'mail-consent', type: 'checkbox', required: true });
    const send = h('button', { type: 'submit', class: 'go arr', text: T.send });
    const form = h('form', { class: 'mn-mail', novalidate: true },
      h('p', { class: 'mn-lead', text: T.mailLead }),
      h('label', { for: 'mail-email', class: 'mn-label', text: T.email }), email,
      h('p', { class: 'mn-privacy' }, T.mailPrivacy, ' ', h('a', { href: '/privacy/#ai-manual-weekly', target: '_blank', rel: 'noopener', text: T.privacyLink })),
      h('label', { class: 'mn-consent' }, consent, h('span', { text: T.consent })),
      err, send);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.textContent = '';
      if (!validEmail(email.value) || !email.checkValidity()) { err.textContent = T.errEmail; email.focus(); return; }
      if (!consent.checked) { err.textContent = T.errConsent; consent.focus(); return; }
      send.disabled = true; send.textContent = T.sending;
      try {
        await fetch(C.FORM.action, { method: 'POST', mode: 'no-cors', body: buildPayload(email.value, from) });
        root.replaceChildren(h('p', { class: 'mn-done', role: 'status', text: fill(T.done, { email: email.value.trim() }) }));
      } catch (x) {
        err.textContent = T.errSend; send.disabled = false; send.textContent = T.send;
      }
    });
    root.replaceChildren(form);
  }

  function savedHash() {
    if (!store) return null;
    try { const v = JSON.parse(store.getItem(C.STORE.reader) || 'null'); return v && C.READER.hashes.includes(v.h) ? v.h : null; } catch (e) { return null; }
  }
  function remember(hash) {
    if (!store) return false;
    try { store.setItem(C.STORE.reader, JSON.stringify({ h: hash, at: localDay() })); return true; } catch (e) { return false; }
  }

  let unlocked = false;
  async function unlock(opts) {
    if (unlocked) return;
    unlocked = true;
    const gate = $('#gate');
    const book = $('#book');
    const slides = $('#slides');
    document.body.classList.add('is-open');
    book.hidden = false;
    $$('[data-locked]').forEach(el => { el.hidden = true; });
    settle();
    const hall = $('.mn-m > img');
    if (hall && hall.dataset.openAlt) hall.alt = hall.dataset.openAlt;
    const inStage = !!gate.closest('.mn-stage');
    if (!inStage && opts && opts.focus) scrollTo(0, 0);
    const shown = new Promise(done => {
      const showSlides = () => { gate.hidden = true; slides.hidden = false; $('#slide-ctl').hidden = false; done(); };
      if (still || !inStage || !(opts && opts.focus)) showSlides();
      else { gate.classList.add('is-leaving'); setTimeout(showSlides, 240); }
    });
    const state = { weeks: [], all: [], season: null, stale: true, open: new Set(), slide: 0, grant: (opts && opts.grant) || null, note: (opts && opts.note) || '', offline: false, again: false, revoked: false };
    const fallbackWeek = FALLBACK && FALLBACK.week ? FALLBACK : null;
    let fetched = null;
    try {
      const r = await fetch(ASSETS.patch || 'data/patchnotes.json', { cache: 'no-cache' });
      if (r.ok) fetched = await r.json();
    } catch (e) { fetched = null; }
    const picked = pickWeeks(fetched, fallbackWeek);
    Object.assign(state, picked, { all: picked.weeks });
    page = { state, active: false, repaint: () => {
      page.active = P.isActive(state.grant);
      state.weeks = P.weeksFor(state.all, state.grant);
      state.reviews = P.weeksFor(REVIEWS.map(r => ({ ...r, published: r.on })), state.grant);
      renderSlides(state); renderWeek(state); renderArchive(state); renderLatest(state);
    } };
    page.repaint();
    $('#slide-ctl').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) goSlide(state, state.slide + Number(b.dataset.go)); });
    slides.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b) goSlide(state, Number(b.dataset.to)); });
    addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      const a = document.activeElement;
      if (a && a !== document.body && !a.closest('.mn-top')) return;
      if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
      goSlide(state, state.slide + (e.key === 'ArrowRight' ? 1 : -1));
    });
    $('#archive-q').addEventListener('input', () => renderArchive(state));
    renderSwitches();
    const checks = renderChecklist();
    renderMail();
    const kitReady = renderKit();

    let moves = 0;
    let gliding = null;
    const landed = () => { gliding = null; };
    for (const type of ['scrollend', 'wheel', 'touchstart']) addEventListener(type, landed, { passive: true });
    let hands = 0;
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, () => { hands++; }, { passive: true });
    kitReady.then(() => { if (gliding) gliding.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    const go = (hash, user) => {
      if (user) moves++;
      const r = parseRoute(hash);
      if (!r) return false;
      let target = $('#' + r.section), focusEl = target && $('h2', target);
      if (r.sw) { target = document.getElementById(`sw-${r.sw}`); focusEl = target && $('h4', target); }
      if (r.list) { if (!checks || !checks.pick(r.list, false)) return false; focusEl = $(`#cl-${r.list}`); }
      if (!target) return false;
      target.scrollIntoView({ block: 'start', behavior: user && !still ? 'smooth' : 'auto' });
      if (user && !still) { gliding = target; setTimeout(() => { if (gliding === target) landed(); }, 1200); }
      if (focusEl) { if (focusEl.tagName === 'H2') focusEl.tabIndex = -1; focusEl.focus({ preventScroll: true }); }
      if (user && location.hash !== hash) history.pushState(null, '', hash);
      return { target, focusEl };
    };
    const keep = async ({ target, focusEl }) => {
      const y = scrollY, n = moves, hand = hands;
      const painted = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      await painted();
      if (moves === n && focusEl && document.activeElement === document.body) focusEl.focus({ preventScroll: true });
      await Promise.all([shown, document.readyState === 'complete' || new Promise(r => addEventListener('load', r, { once: true }))]);
      if (document.fonts) await document.fonts.ready;
      await painted();
      const near = hands === hand && Math.abs(target.getBoundingClientRect().top) < 160;
      if (moves === n && (near || Math.abs(scrollY - y) < 2)) target.scrollIntoView({ block: 'start', behavior: 'auto' });
    };
    renderLab(go);
    addEventListener('hashchange', () => { moves++; go(location.hash, false); });
    const hash = location.hash;
    const route = parseRoute(hash);
    const before = moves;
    if (route && ['switches', 'check', 'mail'].includes(route.section)) await kitReady;
    if (moves === before) {
      const at = route && go(hash, false);
      if (at) keep(at);
      else if (opts && opts.focus) setTimeout(() => slides.focus({ preventScroll: true }), still ? 0 : 250);
    }
    watchToc();
    if (state.grant && opts && opts.refresh) refreshGrant();
  }

  function gateMessage(msg) {
    const el = $('#code-err'), where = $('.mn-where');
    el.textContent = msg;
    if (where) where.hidden = msg === T.codeWrong;
    if (msg) el.scrollIntoView({ block: 'nearest' });
  }
  async function tryCode(raw, fromLink) {
    const btn = $('#code-go');
    const p = codeProblem(raw);
    if (p) {
      if (!fromLink) gateMessage(p.kind === 'char' ? fill(T.codeBadChar, { ch: p.ch }) : fill(T.codeShort, { n: p.n }));
      return false;
    }
    btn.disabled = true; btn.textContent = T.opening; btn.classList.remove('arr');
    const ready = () => { btn.disabled = false; btn.textContent = T.open; btn.classList.add('arr'); };
    if (P.looksPersonal(normalizeCode(raw))) {
      const r = await P.open({ code: normalizeCode(raw) });
      ready();
      if (!r.grant) { gateMessage(whyText(r.why)); return false; }
      const kept = rememberGrant(r.grant);
      gateMessage('');
      if (kept && moveLang(r.grant)) return true;
      await unlock({ focus: true, grant: r.grant, note: kept ? '' : T.noStore });
      return true;
    }
    let hash = null;
    try { hash = await checkCode(raw); } catch (e) { gateMessage(T.noCrypto); ready(); return false; }
    ready();
    if (!hash) { if (!fromLink) gateMessage(T.codeWrong); return false; }
    const kept = remember(hash);
    gateMessage('');
    const grant = savedGrant();
    await unlock({ focus: true, note: kept ? '' : T.noStore, grant, refresh: !!grant });
    return true;
  }

  let tocWatched = false;
  function watchToc() {
    if (tocWatched || !('IntersectionObserver' in window)) return;
    tocWatched = true;
    const links = $$('.mn-toc a');
    const io = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) links.forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id));
    }, { rootMargin: '-30% 0px -60% 0px' });
    $$('#book > section').forEach(s => io.observe(s));
  }

  function init() {
    const form = $('#gate-form');
    form.addEventListener('submit', e => { e.preventDefault(); tryCode($('#code').value, false); });
    $('#code').addEventListener('input', () => gateMessage(''));
    if (inApp) $('#inapp').hidden = false;
    const linkCode = codeFromHash(location.hash);
    addEventListener('hashchange', () => { if (codeFromHash(location.hash) !== null) location.reload(); });
    if (linkCode !== null) {
      history.replaceState(null, '', location.pathname + location.search);
      $('#code').value = linkCode;
      tryCode(linkCode, false).then(ok => { if (!ok && !openSaved($('#code-err').textContent)) settle(); });
      return;
    }
    if (!openSaved('')) { gateMessage(takeNote()); settle(); }
  }
  function openSaved(note) {
    const grant = savedGrant();
    if (!grant && !savedHash()) return false;
    unlock({ focus: false, note, grant, refresh: !!grant });
    return true;
  }
  function settle() { document.documentElement.classList.remove('is-opening'); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  return api;
});
