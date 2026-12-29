/* 사장님이 적은 「우리 가게 한 장」을 이 기기에 두고 꺼낸다.
 * synk.im의 다른 화면(사장님 업무실, 60초 견적 진단)도 이 파일로 같은 한 장을 읽는다. 열쇠와 꼴을 바꾸면 그 화면들도 함께 고친다.
 * 이 기기에만 둔다. 어디로도 보내지 않는다. */
import { assignmentOf, cleanSheet, countLines, differentShop, exerciseSheet, sheetFrom, SHOP_KEY, SHOP_KINDS, shopSpace } from './shop-sheet.mjs?v=f9c4be6f1';

export const KEY = SHOP_KEY;
/* 저장을 막아 둔 브라우저에서는 저장소를 부르기만 해도 오류가 난다. 그때는 저장소가 없는 것으로 친다 */
const store = name => { try { return globalThis[name]; } catch { return null; } };

export const space = (box = store('localStorage')) => shopSpace(key => box.getItem(key));
export const current = (expected, box = store('localStorage')) => !!expected && expected.sheet === space(box)?.sheet;
// 실제 한 장은 가게마다 따로 저장한다. 목록에서 고른 이름이나 링크에 붙은 번호로 보관칸을 직접 열지 않는다.
const select = (here, rooms, active, box) => {
  if (!here || !rooms.some(r => r.id === active)) return false;
  try {
    const now = space(box);
    if (now?.sheet !== here.sheet || JSON.stringify(now.rooms) !== JSON.stringify(here.rooms)) return false;
    box.setItem(here.list, JSON.stringify({ v: 1, active, rooms }));
    return true;
  } catch { return false; }
};
export function switchSpace(id, box = store('localStorage'), expected) {
  const old = space(box);
  if (expected !== undefined && (!expected || expected.sheet !== old?.sheet)) return false;
  return select(old, old?.rooms, id, box);
}
/** 이름을 바꿔도 번호는 그대로다. 같은 상호라도 새 지점이나 프로젝트는 빈 장으로 시작한다. */
const freshId = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
// 장부 번호는 이 기기의 한 장과 함께 저장하고, 개인 계정과 지점 번호는 파일로 내보내지 않는다.
const bookId = id => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
export function orderBook(expected, box = store('localStorage'), shown) {
  const here = space(box);
  if (!here || here.kind === 'practice' || expected?.sheet !== here.sheet) return null;
  try {
    const wiped = box.getItem(here.wiped);
    let saved = box.getItem(here.sheet);
    const record = saved === null ? null : JSON.parse(saved);
    if (saved !== null && (record?.v !== 1 || !countLines(cleanSheet(record.sheet)))) return null;
    // 업무실에서 처음 온 글은 한 장에 자동으로 복사하지 않는다. 이때만 번호 한 개를 따로 둔다.
    const deferred = !record && wiped !== '1';
    const deskRaw = deferred ? box.getItem(here.desk) : null;
    const desk = deskRaw === null ? null : fromDesk(box);
    const key = here.sheet + ':wallet';
    let pending = deferred ? box.getItem(key) : null;
    if (shown && (record ? !sameSheet(shown,record.sheet) :
      !deferred || (desk ? !sameSheet(shown,desk) : pending !== null))) return null;
    // 압축하거나 내려받는 사이에 글을 바꾸거나 지웠다면 앞서 열어 둔 파일은 내보내지 않는다.
    const ready = () => {
      try {
        return current(here,box) && box.getItem(here.sheet) === saved && box.getItem(here.wiped) === wiped &&
          (!deferred || (box.getItem(here.desk) === deskRaw && box.getItem(key) === pending));
      } catch { return false; }
    };
    const known = record ? record.bookId : desk && pending;
    const id = bookId(known) ? known : freshId();
    let kept = id === known;
    if ((record || desk) && !kept) {
      if (!ready()) return null;
      try {
        if (record) {
          const next = JSON.stringify({...record,bookId:id});
          box.setItem(here.sheet,next);
          saved = next;
        } else {
          box.setItem(key,id);
          pending = id;
        }
        kept = true;
      } catch { /* 저장이 안 되면 새 파일에만 쓰고 옛 이름으로 찾지 않는다. */ }
    }
    if (!ready()) return null;
    return { id, saved:kept, numbered:here.isolated || !!here.owner, ready };
  } catch { return null; }
}
export function addSpace(kind, title, box = store('localStorage'), seed = null, assigned = null, expected) {
  const old = space(box), label = cleanSheet({ name: title }).name;
  if (expected !== undefined && (!expected || expected.sheet !== old?.sheet)) return null;
  if (!old || !SHOP_KINDS.includes(kind) || !label || [...label].length > 80) return null;
  if (assigned && (kind !== 'shop' || !assignmentOf(assigned))) return null;
  if (kind !== 'practice' && exerciseSheet(seed)) return null;
  if ((old.kind === 'practice' || old.assigned) && (kind === 'branch' || kind === 'project')) return null;
  let id;
  try { id = freshId(); }
  catch { return null; }
  let parent = kind === 'branch' || kind === 'project' ? old : null;
  while (parent && (parent.kind === 'project' || (kind === 'branch' && parent.kind === 'branch'))) parent = old.rooms.find(r => r.id === parent.parent);
  if (old.rooms.some(r => r.id === id || (r.label === label && r.kind === kind && r.parent === (parent?.id || '')))) return null;
  const rooms = [...old.rooms, { id, kind, label, parent: parent?.id || '', ...(assigned ? {assigned} : {}) }];
  // 다른 상호의 글을 한꺼번에 받을 때는 새 보관처에만 먼저 쓴다. 저장이 막히면 원래 선택을 지킨다.
  const key = SHOP_KEY + old.owner + ':' + id;
  if (seed) {
    try {
      if (box.getItem(key) != null) return null;
      box.setItem(key, JSON.stringify({ v: 1, sheet: cleanSheet(seed), at: Date.now() }));
    } catch { return null; }
  }
  if (select(old, rooms, id, box)) return space(box);
  if (seed) { try { box.removeItem(key); } catch {} }
  return null;
}
/** 선택한 업무의 줄만 넘긴다. 지난 발송 기록, 소속, 개인 계정은 넘기지 않는다. */
export const shareLines = (sheet, ids) => Object.fromEntries(Object.entries(cleanSheet(sheet)).filter(([id]) => ids.includes(id)));

// 지점과 프로젝트 메모는 한 장의 16줄, 회원 카드, 견적과 복사하는 글에 넣지 않는다.
export const workFields = here => here?.kind === 'branch' || (here?.assigned?.branch && !here.assigned.project)
  ? {address:'지점 주소',hours:'영업시간',stock:'재고'}
  : here?.kind === 'project' || here?.assigned?.project
    ? {budget:'예산',period:'일정',terms:'이 일에만 적용할 조건',person:'담당자'} : {};
function notesOf(here,notes) {
  return Object.fromEntries(Object.keys(workFields(here)).flatMap(k => {
    const text = typeof notes?.[k] === 'string' ? notes[k].normalize('NFC').trim().slice(0,300) : '';
    return text ? [[k,text]] : [];
  }));
}
export function readWork(box = store('localStorage'), expected = space(box)) {
  try {
    if (!current(expected,box)) return null;
    const data = JSON.parse(box.getItem(expected.sheet + ':details'));
    return data?.v === 1 ? notesOf(expected,data.notes) : null;
  } catch { return null; }
}
export function writeWork(expected,notes,baseline,box = store('localStorage')) {
  if (!current(expected,box) || !Object.keys(workFields(expected)).length) return false;
  try {
    const key = expected.sheet + ':details', was = readWork(box,expected);
    if ((!was && box.getItem(key) != null) || JSON.stringify(was) !== JSON.stringify(baseline)) return false;
    const next = notesOf(expected,notes);
    if (Object.keys(next).length) box.setItem(key,JSON.stringify({v:1,notes:next}));
    else box.removeItem(key);
    return true;
  } catch { return false; }
}

const lineage = here => {
  const chain = [];
  for (let r = here; r; r = here.rooms.find(x => x.id === r.parent)) chain.unshift(r);
  return chain;
};
export function scopeOf(box = store('localStorage')) {
  const here = space(box);
  if (!here || here.kind === 'practice') return null;
  if (here.assigned) return {...here.assigned,role:'staff'};
  const ref = kind => lineage(here).find(r => r.kind === kind)?.ref || '';
  return {company:ref('shop'),branch:ref('branch'),project:ref('project'),role:'owner'};
}
// 사본의 출처와 선택한 줄만 복사한다. 번호를 알아도 원래 장부를 열거나 자동으로 동기화할 수 없다.
export const STAFF = '[SYNK 직원용 한 장]';
export function giveWork(expected,sheet,ids,box = store('localStorage')) {
  const here = space(box), part = shareLines(sheet,ids);
  if (!here || here.sheet !== expected?.sheet || !countLines(part) || here.kind === 'practice' || here.assigned || exerciseSheet(sheet)) return null;
  try {
    const chain = new Set(lineage(here).map(r => r.id));
    const rooms = here.rooms.map(r => !chain.has(r.id) || r.ref ? r : {...r,ref:freshId()});
    if (!select(here,rooms,here.id,box)) return null;
    const {role,...scope} = scopeOf(box);
    if (role !== 'owner' || !assignmentOf(scope) || !current(here,box)) return null;
    return STAFF + '\n' + JSON.stringify({v:1,scope,sheet:part});
  } catch { return null; }
}
export function readHandoff(text) {
  const raw = String(text || '').trim().replace(/\r\n?/g,'\n');
  if (raw.length > 30000 || !raw.startsWith(STAFF+'\n')) return null;
  try {
    const data = JSON.parse(raw.slice(STAFF.length));
    const scope = assignmentOf(data.scope), sheet = cleanSheet(data.sheet);
    if (data.v !== 1 || Object.keys(data).length !== 3 || !scope || !countLines(sheet) || exerciseSheet(sheet) ||
      JSON.stringify(data.sheet) !== JSON.stringify(sheet)) return null;
    return {scope,sheet};
  } catch { return null; }
}
export function takeWork(text,title,box = store('localStorage'),expected) {
  const data = readHandoff(text);
  return data ? addSpace('shop',title,box,data.sheet,data.scope,expected) : null;
}

/** { sheet, at, sent } 또는 null. at은 마지막으로 적은 때(ms), sent는 마지막으로 보낸 때와 그때의 한 장 */
export function loadSheet(box = store('localStorage')) {
  return readAt(box,space(box));
}
function readAt(box,here,source) {
  try {
    const raw = JSON.parse(source === undefined ? box.getItem(here.sheet) : source);
    if (!raw || raw.v !== 1) return null;
    const sheet = cleanSheet(raw.sheet);
    if (!countLines(sheet)) return null;
    const at = Number.isFinite(raw.at) ? raw.at : 0;
    const sent = raw.sent && Number.isFinite(raw.sent.at) ? { at: raw.sent.at, sheet: cleanSheet(raw.sent.sheet) } : null;
    const removed = Array.isArray(raw.removed) ? raw.removed.filter(k => typeof k === 'string' && !sheet[k]).slice(0,16) : [];
    return { sheet, at, sent, ...(removed.length ? {removed} : {}) };
  } catch { return null; }
}

/** 저장하면 true. 저장할 수 없는 브라우저(비공개 창, 꽉 찬 저장소)면 false */
export function saveSheet(input, box = store('localStorage')) {
  return writeAt(input,box,space(box));
}
function writeAt({ sheet, sent = null, at = Date.now(), removed = [] },box,here,replace = false,source) {
  try {
    const previous = box.getItem(here.sheet);
    if (source !== undefined && previous !== source) return false;
    const next = cleanSheet(sheet), before = JSON.parse(previous ?? null);
    // 교체가 실패해도 이전 주문을 그대로 열 수 있게 번호와 한 장을 한 번에 바꾼다.
    const key = here.sheet + ':wallet';
    const pending = previous === null && box.getItem(here.wiped) !== '1' ? box.getItem(key) : null;
    const desk = bookId(pending) ? fromDesk(box) : null;
    const id = before?.v === 1 ? before.bookId : desk && pending;
    const keepBook = !replace && bookId(id) && !differentShop({name:before?.sheet?.name ?? desk?.name},{name:next.name});
    if (replace && before) box.removeItem(key);
    if (pending !== null && box.getItem(here.sheet) !== previous) return false;
    box.setItem(here.sheet,JSON.stringify({v:1,sheet:next,at,...(keepBook ? {bookId:id} : {}),
      ...(removed.length ? {removed} : {}),...(sent ? {sent:{at:sent.at,sheet:cleanSheet(sent.sheet)}} : {})}));
    // 한 장이 저장되기 전까지는 임시 번호를 살려 둔다. 다음부터는 본문의 번호만 읽는다.
    if (pending !== null) { try { if (box.getItem(key) === pending) box.removeItem(key); } catch {} }
    return true;
  } catch { return false; }
}
/** 한 장을 지운다. 글은 남기지 않고 지웠다는 표시만 두어, 다음에 열 때 업무실의 글로 저절로 다시 채우지 않는다 */
export function forgetSheet(box = store('localStorage'),expected = space(box)) {
  return current(expected,box) && eraseAt(box,expected,true);
}
function eraseAt(box,here,alsoNotes,source) {
  const key = here.sheet + ':details';
  const wallet = here.sheet + ':wallet';
  let raw, notes, marked, pending, wrote = false, dropped = false, removedPending = false;
  try {
    raw = box.getItem(here.sheet);
    if (source !== undefined && raw !== source) return false;
    marked = box.getItem(here.wiped);
    if (alsoNotes) notes = box.getItem(key);
    pending = box.getItem(wallet);
    box.setItem(here.wiped, '1');
    wrote = true;
    if (alsoNotes) { box.removeItem(key); dropped = true; }
    box.removeItem(wallet);
    removedPending = true;
    if (box.getItem(here.sheet) !== raw) throw new Error('다른 창에서 바뀐 한 장');
    box.removeItem(here.sheet);
    return true;
  } catch {
    // 삭제하지 못한 한 장에 대해서만, 다른 창이 새로 쓴 값을 건드리지 않고 복구한다.
    try {
      if (wrote && box.getItem(here.sheet) === raw && marked !== '1' && box.getItem(here.wiped) === '1') {
        if (marked == null) box.removeItem(here.wiped);
        else box.setItem(here.wiped,marked);
      }
    } catch {}
    try {
      if (removedPending && pending != null && box.getItem(here.sheet) === raw && box.getItem(wallet) === null) box.setItem(wallet,pending);
    } catch {}
    try {
      if (dropped && notes != null && box.getItem(here.sheet) === raw && box.getItem(key) === null) box.setItem(key,notes);
    } catch {}
    return false;
  }
}
export const wiped = (box = store('localStorage')) => { try { return box.getItem(space(box).wiped) === '1'; } catch { return false; } };
/** 이 브라우저가 글을 남겨 주는가. 저장을 막아 두었으면 false */
export function canKeep(box = store('localStorage')) { try { box.setItem(`${KEY}_try`, '1'); box.removeItem(`${KEY}_try`); return true; } catch { return false; } }

/** 이 화면에서 고친 줄만 저장본에 얹는다. 두 창에서 함께 적어도 서로가 적은 줄을 지우지 않는다.
 *  sheet: 이 화면의 한 장, edits: 고친 줄 { id: 글, 지웠으면 '' }, sent: 이 화면이 아는 마지막 보냄 → { sheet, sent, saved }. 저장하지 못하면 sheet는 이 화면의 글 그대로다 */
export function putSheet({ sheet, edits = {}, sent = null, expected, baseline }, box = store('localStorage')) {
  // 저장과 지우기가 끝날 때까지 처음 읽은 보관처만 쓴다. 검사 직후에도 다른 창에서 전환할 수 있다.
  const here = space(box);
  if (!here) return { sheet, sent, saved: false };
  let source;
  try { source = box.getItem(here.sheet); } catch { return { sheet, sent, saved: false }; }
  const was = readAt(box,here,source);
  // 다른 탭에서 전환한 뒤 지연 저장이나 늦게 온 발송 결과를 새 가게에 붙이지 않는다.
  if ((expected !== undefined && expected?.sheet !== here.sheet) || (was && differentShop(was.sheet, baseline ?? sheet) && (baseline || !edits.name))) {
    return { sheet, sent, saved: false, stale: true };
  }
  let erased;
  try { erased = box.getItem(here.wiped) === '1'; }
  catch { return {sheet,sent,saved:false}; }
  if (!was && erased && baseline && countLines(baseline)) return {sheet,sent,saved:false,stale:true};
  // 편집 화면의 한 장에는 다른 탭이 이미 고치거나 지운 값이 남아 있다.
  // 상호 정정이나 메뉴 추가는 저장본 위에 손댄 줄만 얹는다.
  const merged = cleanSheet({ ...(was?.sheet ?? (erased ? {} : sheet)), ...edits });
  // 같은 칸에서 상호와 상품을 모두 교체한 경우에는 이전의 가격과 발송 이력을
  // 물려받지 않는다. 중간에 두 줄을 비우고 저장했으면 마지막 발송본도 살핀다.
  const compact = value => value?.replace(/\s+/gu, '');
  const newPair = old => ['name', 'goods'].every(k => old?.[k] && merged[k] && compact(old[k]) !== compact(merged[k]));
  const cleared = ['name', 'goods'].every(k => was?.removed?.includes(k) && merged[k]);
  const replaced = was && (edits.name || edits.goods) &&
    (newPair(was.sheet) || cleared || ((!was.sheet.name || !was.sheet.goods) && newPair(was.sent?.sheet)));
  const all = replaced ? cleanSheet({ name: merged.name, goods: merged.goods, ...edits }) : merged;
  // 지운 항목 이름만 둔다. 지운 내용이 다른 화면의 빈칸으로 돌아오지 않게 한다.
  const removed = [...new Set([...(was?.removed || []),...Object.keys(was?.sheet || {}),...Object.keys(edits)])].filter(k => !all[k]);
  const last = replaced ? null : [was?.sent, sent && !differentShop(sent.sheet, all) && sent].filter(Boolean).sort((a, b) => b.at - a.at)[0] ?? null;
  const saved = current(here,box) && (countLines(all) ? writeAt({ sheet: all, sent: last, removed },box,here,replaced,source) : eraseAt(box,here,false,source));
  return { sheet: saved ? all : sheet, sent: last, saved };
}

/* 아직 고르지 않은 글: 다른 화면이 넘겼거나 붙여 넣은 한 장이 이미 적힌 글과 다를 때, 고르기 전에 새로 고쳐도 잃지 않게 이 창에만 맡겨 둔다 */
export function holdSheet(sheet, box = store('sessionStorage'), where = space()) {
  if (!where && typeof window !== 'undefined') return;
  try { if (countLines(sheet)) box.setItem(where?.held ?? 'synk_shop_sheet_in', JSON.stringify(cleanSheet(sheet))); else box.removeItem(where?.held ?? 'synk_shop_sheet_in'); } catch {}
}
export function heldSheet(box = store('sessionStorage'), where = space()) {
  if (!where && typeof window !== 'undefined') return null;
  try { const sheet = cleanSheet(JSON.parse(box.getItem(where?.held ?? 'synk_shop_sheet_in'))); return countLines(sheet) ? sheet : null; } catch { return null; }
}

/** 업무실의 영업시간, 규칙, 위치 세 칸은 한 장의 운영 조건 한 줄로 잇는다. 업무실(desk/start.js)도 이 글로 견주어, 고치지 않은 칸을 다르다고 하지 않는다 */
export const deskTerms = p => [p.hours && `영업시간: ${p.hours}`, p.rules, p.region && `위치: ${p.region}`].filter(Boolean).join('\n');
/** 사장님 업무실의 가게 비서에 저장해 둔 가게 정보를 한 장으로 읽는다. 한 장이 아직 없을 때 다시 묻지 않으려고 쓴다. 없으면 null */
export function fromDesk(box = store('localStorage')) {
  try {
    const p = JSON.parse(box.getItem(space(box).desk)).state.profile;
    const sheet = sheetFrom('desk', { ...p, rules: deskTerms(p) });
    return countLines(sheet) ? sheet : null;
  } catch { return null; }
}

export const sameSheet = (a, b) => JSON.stringify(cleanSheet(a)) === JSON.stringify(cleanSheet(b));

/** 새로 들어온 한 장을 합친다. 빈 줄만 채우고, 이미 다른 글이 있는 줄은 고르게 남긴다 → { sheet, filled: [id], clash: [{ id, mine, theirs }] } */
export function mergeSheet(mine, theirs) {
  const a = cleanSheet(mine), b = cleanSheet(theirs), sheet = { ...a }, filled = [], clash = [];
  // 이름이나 상품이 다르면 그 상품의 가격과 약속까지 모두 별도 보관한다.
  if (differentShop(a,b)) {
    const id = differentShop({name:a.name},b) ? 'name' : 'goods';
    return { sheet: a, filled, clash: [{ id, mine: a[id], theirs: b[id] }], separate: true };
  }
  for (const id of Object.keys(b)) {
    if (!a[id]) { sheet[id] = b[id]; filled.push(id); }
    else if (a[id] !== b[id]) clash.push({ id, mine: a[id], theirs: b[id] });
  }
  return { sheet: cleanSheet(sheet), filled, clash };
}
