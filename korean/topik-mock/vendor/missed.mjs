// 원본: experiences/play-common/slips/missed.mjs (build.mjs가 그대로 옮긴다. 여기서 고치지 않는다)
// TOPIK 모의시험에서 틀린 듣기와 읽기 문제를 SYNK LEVEL이 다음 날부터 다시 묻게 잇는 목록. 두 앱이 같은 주소에 살아 이 기기의 저장 칸 하나를 함께 본다.
// 적는 것은 문제의 이름과 그때 고른 번호, 맞힌 횟수와 날짜뿐이다. 문제의 글과 소리는 적지 않고 LEVEL이 물을 때 모의시험의 시험지에서 받는다. 기기 밖으로 보내지 않는다.
//   give      모의시험이 틀린 문제들 [{ id, mine }]을 적는다. 또 틀린 문제는 처음부터 다시 센다. 답: 적혔는지
//   back      그 문제들을 지운다. 「묻지 않기」를 누르셨으면 모의시험이 남은 것을 모두 지운다. 하던 되살리기에 들어 있던 것은 LEVEL이 자리를 맞춰 뺀다
//   answered  LEVEL이 첫 답을 적는다. 맞으면 하나 오르고 틀리면 처음부터다. 하루에 두 번 오르지는 않는다. ok가 null이면 소리를 듣지 못해 글로 푼 것이라 물은 날만 적는다. 답: 적혀 있는 맞힌 횟수
//   seen      LEVEL이 왔다고 알렸다
// 칸의 이름이 synk.level.로 시작해 LEVEL의 「처음부터 다시」가 함께 지운다. 모의시험의 build.mjs가 이 파일을 그대로 옮겨 실으니 여기서는 다른 파일을 부르지 않는다.
export const MISSED = 'synk.level.exam';
/** 이만큼 맞히면 되찾은 것으로 치고 그만 묻는다 */
export const ENOUGH = 2;
const MOST = 120, NAME = /^tii-m\d\d-[lr]\d\d$/, DAY = /^\d{4}-\d\d-\d\d$/; // TOPIK II 한 회의 듣기와 읽기는 백 문제다
/** 목록에 담을 수 있는 이름인가: TOPIK II 모의시험의 듣기(l)와 읽기(r) */
export const named = (id) => typeof id === 'string' && NAME.test(id);
/** 이 기기의 날짜로 오늘 */
export const dayOf = (now = new Date()) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;

/** 적혀 있는 것들. 깨진 글과 꼴이 어긋난 것은 없는 것으로 치고, 칸을 읽지 못했으면 null이다. 없는 줄 알고 적으면 다른 창에서 적은 것이 지워진다 */
export const read = (storage) => {
  let text; try { text = storage.getItem(MISSED); } catch { return null; }
  try { const all = JSON.parse(text); return Array.isArray(all) ? all.filter((x) => named(x?.id) && whole(x.mine, 3) && whole(x.n, ENOUGH) && DAY.test(x.on)) : []; } catch { return []; }
};
/** 넘치면 되찾은 것 가운데 오래된 것부터, 그다음은 오래된 것부터 내보낸다. 답: 적은 대로 남았는지 */
function write(storage, all) {
  const out = [...all].sort((a, b) => Number(b.n >= ENOUGH) - Number(a.n >= ENOUGH) || (a.on < b.on ? -1 : a.on > b.on ? 1 : 0)).slice(0, Math.max(0, all.length - MOST)), kept = all.filter((x) => !out.includes(x)), text = kept.length ? JSON.stringify(kept) : null;
  try { if (text) storage.setItem(MISSED, text); else storage.removeItem(MISSED); return storage.getItem(MISSED) === text; } catch { return false; }
}

export function give(storage, cards, on = dayOf()) {
  const all = read(storage), fresh = cards.filter((x) => named(x?.id) && whole(x.mine, 3)).map(({ id, mine }) => ({ id, mine, n: 0, on, fresh: true })); if (all === null || !fresh.length) return false;
  return write(storage, [...all.filter((x) => !fresh.some((y) => y.id === x.id)), ...fresh]);
}
export function back(storage, ids) { const all = read(storage); return all !== null && write(storage, all.filter((x) => !ids.includes(x.id))); }
export function answered(storage, id, ok, on = dayOf()) {
  const all = read(storage), was = all?.find((x) => x.id === id); if (!was) return null;
  const n = ok === false ? 0 : ok && was.on < on ? Math.min(ENOUGH, was.n + 1) : was.n; return write(storage, all.map((x) => (x === was ? { id, mine: was.mine, n, on: was.on > on ? was.on : on } : x))) ? n : was.n;
}
export function seen(storage) { const all = read(storage); return Boolean(all?.some((x) => x.fresh)) && write(storage, all.map(({ fresh: _, ...x }) => x)); }
