/* 언제 여는가. 시각은 모두 그날 0시부터 센 분이고, 자정을 넘기면 1440보다 크다.
   짜기, 바꾸기, 찾아 넣기, 시각 다시 세기가 모두 이 파일 하나로 문이 열렸는지를 본다 */
import { weekday, plus, holiday } from './calendar.mjs';

const DAY = 1440, SOON = 14;

/* 그날 걸리는 철의 시간표. 해를 넘기는 철(11-01~02-28)도 있고, 윤날은 2월의 마지막 날로 본다 */
function seasonOf(p, date) {
  const day = date.slice(5) === '02-29' ? '02-28' : date.slice(5);
  return p.season?.find(s => s.from <= s.to ? day >= s.from && day <= s.to : day >= s.from || day <= s.to);
}
const hoursOn = (table, date) => (table.days ? table.days[weekday(date)] : table.every) || [];

/* 갈 수 없는 까닭. 전시가 끝난 뒤(until), 임시 휴무, 그날만의 시각, 명절 당일, 철, 요일의 차례로 본다. 철 내내 닫는 곳은 임시 휴무와 같다.
   그날만의 시각(special)은 월요일에 쉬는 고궁이 공휴일인 월요일에는 여는 것처럼, 규칙이 아니라 날짜로만 적을 수 있는 것이다 */
function resting(p, date) {
  if (p.until && date > p.until) return 'over';
  if (p.shut?.includes(date)) return 'shut';
  if (p.special?.[date]) return null;
  const feast = holiday(date);
  if (feast?.day && ['closed', 'day'].includes(p.holiday?.[feast.kind])) return 'holiday';
  const season = seasonOf(p, date);
  if (!season && p.always) return null;
  if (hoursOn(season || p, date).length) return null;
  /* 스케이트장처럼 철에만 여는 곳은 철이 오기 전이면 쉬는 날이 아니라 아직이다 */
  if (!season && p.season && !p.every?.length && !p.days?.some(Boolean)) return 'yet';
  return season && !season.every && !season.days?.some(Boolean) ? 'shut' : 'weekday';
}

/* 그날 하루의 구간만. 마지막 입장이 따로 없으면 셋째 칸을 비워 둔다.
   공휴일 시각(feast)은 쉬는 요일이 아닐 때만 쓴다. 쉬는 요일이 공휴일이면 닫는 집이 많아, 여는 것을 확인한 날만 그날만의 시각으로 적는다 */
function own(p, date) {
  if (resting(p, date)) return [];
  if (p.special?.[date]) return p.special[date];
  if (p.feast && holiday(date)) return p.feast;
  const season = seasonOf(p, date);
  return !season && p.always ? [[0, DAY]] : hoursOn(season || p, date);
}

/* 그날 들어갈 수 있는 구간 [[여는 분, 닫는 분, 마지막 입장이나 주문]].
   어젯밤에 열어 오늘 새벽에 닫는 끝자락을 앞에 붙이고, 밤새 여는 곳은 내일 아침까지 한 구간으로 잇는다.
   그래서 늘 열린 곳은 [0, 2880]이 된다 */
export function openings(p, date) {
  const list = [];
  for (const [from, to, last = to] of own(p, plus(date, -1))) {
    if (to > DAY && last >= DAY) list.push([Math.max(0, from - DAY), to - DAY, last - DAY]);
  }
  for (const [from, to, last] of own(p, date)) {
    const back = list.at(-1);
    if (back && from <= back[1] && back[2] === back[1]) {
      back[1] = Math.max(back[1], to);
      back[2] = last ?? back[1];
    } else {
      list.push([from, to, last ?? to]);
    }
  }
  const night = list.at(-1);
  if (night && night[1] >= DAY && night[2] === night[1]) {
    const [from, to, last = to] = own(p, plus(date, 1))[0] || [Infinity];
    if (from + DAY <= night[1] && to + DAY > night[1]) {
      night[1] = to + DAY;
      night[2] = last + DAY;
    }
  }
  return list;
}

/* 쉬지 않으면 null. why는 weekday(쉬는 요일), holiday(명절), shut(임시 휴무), yet(철이 오기 전), over(전시나 철이 끝남).
   next는 보름 안에 다시 여는 첫 날이고, 그 안에 열지 않으면 null이다 */
export function rest(p, date) {
  const why = resting(p, date);
  if (!why) return null;
  for (let i = 1; i <= SOON; i += 1) if (!resting(p, plus(date, i))) return { why, next: plus(date, i) };
  return { why, next: null };
}

/* 명절인데 여는지 모르는 곳. 늘 열린 바깥은 명절에도 그대로고, 쉬는 것이 분명하거나 그날의 시각을 아는 날은 모르는 것이 아니다.
   앞뒤 연휴에는 밥집과 카페만 그렇게 본다. 당일만 쉰다고 했거나(day) 연휴 가운데 쉬는 날을 알린 집은 나머지 날에 여는 것으로 본다 */
export function unsure(p, date) {
  const feast = holiday(date);
  if (!feast || feast.kind === 'red' || p.always && !p.inside || p.special?.[date] || resting(p, date)) return false;
  const said = p.holiday?.[feast.kind];
  if (feast.day) return said !== 'open';
  const near = d => d.slice(0, 7) === date.slice(0, 7) && holiday(d)?.kind === feast.kind && !holiday(d).day;
  return (p.kind === 'eat' || p.kind === 'cafe') && said !== 'open' && said !== 'day' && !p.shut?.some(near);
}

/* 줄 서는 집에서 끼니때에 기다리는 분. 주말과 공휴일에는 더 길다 */
export const waits = (p, date) => p.queue?.wait[[0, 6].includes(weekday(date)) || holiday(date) ? 1 : 0] || 0;
/* 그 가운데 하루에 넣어 두는 분. 앱으로 미리 줄을 서 두거나 예약해 둘 수 있는 곳은 가는 동안 차례가 가까워지니 스무 분까지만 잡는다 */
const AHEAD = 20;
export const ahead = p => !!(p.queue?.app || p.queue?.book);
export const queued = (p, date) => Math.min(waits(p, date), ahead(p) ? AHEAD : Infinity);
/* 그날 그곳에 드는 시간. 기다리는 시간까지다 */
export const dwell = (p, date) => p.stay + queued(p, date);
/* 다른 곳으로 바꿔 넣은 자리에서 머무실 만큼. 권할 때도 이만큼 머무는 것으로 맞춰 본다 */
export const visit = (p, date) => Math.max(30, Math.round(p.stay * 1.1 / 5) * 5) + queued(p, date);

/* 여는 동안 아무 때나 드는 곳이 아니라 정한 때에 시작하는 날인가. 고궁의 해설 관람, 공연, 유람선이 그렇다. 구간마다 시작하는 때가 마지막 입장이다 */
export const timed = list => list.length > 0 && list.every(([from, , last]) => last === from);

/* at에 문 앞에 닿아 stay만큼 머물 수 있는가. 한 구간 안에서 들어가고 나와야 하고, 아직 안 열었으면 wait분까지 기다린다 */
export function fits(p, date, at, stay, wait = 0) {
  for (const [from, until, last] of openings(p, date)) {
    const start = Math.max(at, from);
    if (start - at <= wait && start <= last && start + stay <= until) return { at: start, wait: start - at, until, last };
  }
  return null;
}
