// 다른 서비스에서 알려 주신 것으로 업무실을 맞춰 열고, 여기서 고르신 것을 함께 쓰는 상자에 적는다.
// 가게 정보는 「이 기기에 저장」을 켜신 분의 것만 적는다. 손님과 주문, 매출은 이 기기에만 둔다고 약속한 것이라 어디에도 적지 않는다.
import { sheetFrom, sameShop } from '../sheet/shop-sheet.mjs?v=3575d90a8';
import { deskTerms, loadSheet, space, wiped } from '../sheet/store.mjs?v=f0901fb7c';

// 계정의 구판 가게 카드는 하나뿐이다. 보관처가 여럿이면 어느 쪽인지 짐작해서 읽거나 적지 않는다.
const initial = space();
const single = () => {
  if (typeof window === 'undefined') return true;
  const here = space();
  return here && here.desk === initial?.desk && !here.isolated;
};
export const me = single() ? [globalThis.SynkMe?.start('office')].find(box => box?.hello) : undefined;

// 업무실의 여섯 업종과, 상자에 적을 때의 말. 「기타」는 무엇인지 모르는 것이라 적지 않는다
const SAID = { 음식점: '음식점과 카페', 꽃집: '꽃집과 예약 공방', 소매: '소매점', 서비스: '서비스업', 제조: '제조업' };
const KINDS = [
  ['음식점', /음식|식당|카페|커피|도시락|베이커리|제과|빵|케이크|디저트|분식|치킨|주점|술집|반찬|떡|찻집|요리|밥(?!솥|상)|피자|국수|냉면|라면|우동|파스타|고기|고깃|갈비|곱창|족발|횟집|초밥|해물|꽃게|탕집|찌개|포차|버거|만두|뷔페|중국집|중식|한식|일식|양식집/g],
  ['꽃집', /꽃|플라워|화원/g],
  ['제조', /제조|공장/g],
  ['서비스', /서비스|미용|헤어|네일|피부|수선|세탁|학원|교습|필라테스|요가|헬스|병원|의원|수리|청소|사진관|스튜디오|숙박|펜션/g],
  ['소매', /소매|편의점|마트|슈퍼|옷|의류|(요가|운동|수영|작업|한|교)복|잡화|문구|서점|책방|정육|과일|안경/g]
];
// 무엇을 다루는지 알 수 없을 때만 보는 말. 「떡 납품」은 떡집이고, 「케이크 공방」은 꽃집이 아니다. 「가게」만으로는 업종을 알 수 없다
const LOOSE = [['꽃집', /공방|원데이/], ['제조', /납품|가공/], ['소매', /판매/]];
/** 손님이 적으신 「가게가 하는 일」을 업무실의 업종으로 읽는다. 우리말은 뒤에 오는 말이 그 가게라 「학원 앞 문구점」은 문구점이다. 모르는 말이면 빈 글이라 여쭙는 자리가 그대로 남는다 */
export function industryOf(type) {
  const words = String(type || ''), ends = KINDS.map(([kind, re]) => [kind, Math.max(-1, ...[...words.matchAll(re)].map((m) => m.index + m[0].length))]);
  const [kind, end] = ends.reduce((a, b) => (b[1] > a[1] ? b : a));
  return end > 0 ? kind : LOOSE.find(([, re]) => re.test(words))?.[0] || '';
}

const seat = () => {
  if (!single()) return null;
  const from = me?.seat('가게 이야기');
  if (!from) return null;
  const record = loadSheet(), local = record?.sheet;
  if (local ? !sameShop(local, from.value) : wiped()) return null;
  if (record?.removed?.length) return {...from,value:Object.fromEntries(Object.entries(from.value).filter(([id]) => !record.removed.includes(id)))};
  return from;
};
let mine = {}; // 이 업무실에서 상자에 적은 가게의 줄. 상자는 앱마다 마지막에 적은 한 장을 갖고 있어서 늘 통째로 다시 적는다
/** 상자에 적을 「가게가 하는 일」. 같은 업종을 더 자세히 적어 두셨으면(미용실) 그 말을 그대로 쓴다 */
const kindOf = (industry) => { const had = seat()?.value.type; return !SAID[industry] ? {} : { type: industryOf(had) === industry ? had : SAID[industry] }; };

/** 첫 화면의 다섯 물음 가운데 이미 알려 주신 것 → { industry, busy } */
export function knownAnswers() {
  const industry = industryOf(seat()?.value.type), busy = me?.seat('바쁜 일')?.value;
  return { ...(industry && { industry }), ...(busy && { busy }) };
}
/** 첫 화면에서 고르셨다 */
export function tellAnswer(key, value) {
  if (!single()) return;
  if (key === 'busy') me?.pick('chore', value ? [value] : null);
  if (key !== 'industry') return;
  if (!SAID[value]) { // 「기타」나 빈칸으로 바꾸셨으면, 여기서 고르셨던 업종만 거둔다
    if (!mine.type) return;
    const { type: _, ...rest } = mine; mine = rest;
    me?.pick('shop', Object.keys(rest).length ? rest : { type: '' });
    return;
  }
  if (industryOf(seat()?.value.type) !== value) { mine = { ...mine, ...kindOf(value) }; me?.pick('shop', mine); }
  me?.tell({ job: 'shop' }, false, true);
}
/** 가게 비서에 업종이 비어 있으면 첫 화면의 진단에서 고르신 업종(picked)을 쓴다 */
const cardOf = (profile, picked) => ({ ...sheetFrom('desk', { ...profile, rules: deskTerms(profile) }), ...kindOf(profile?.industry || picked) });
/** 열 때 이 기기에 이미 저장되어 있던 가게 정보. 고치신 것이 없으면 새로 말씀하신 것으로 적지 않는다 */
export function heldShop(profile, picked) { mine = cardOf(profile, picked); }
/** 이 기기에 저장된 가게 정보. 늘 지금 저장하신 칸만으로 한 장을 새로 적는다. 앞서 적은 장에 얹으면 지우신 칸이 되살아난다.
 *  다른 서비스에서 알려 주신 그대로 채워진 줄은 여기서 하신 말씀이 아니라 적지 않는다 */
export function tellShop(profile, picked) {
  if (!single()) return;
  const card = cardOf(profile, picked), told = seat()?.value ?? {};
  const lines = Object.fromEntries(Object.entries(card).filter(([k, v]) => k in mine || told[k] !== v));
  const none = !Object.keys(lines).length;
  if (!none && card.name) lines.name = card.name;
  if (JSON.stringify(lines) === JSON.stringify(mine)) return;
  mine = lines;
  me?.pick('shop', none ? null : lines); if (!none) me?.tell({ job: 'shop' }, false, true);
}
/** 저장한 것을 지우셨다. 상자에서도 업무실에서 온 것을 거둔다 */
export function forget() { mine = {}; if (single()) me?.forget(); }

/** 적으신 가게 정보의 빈 칸만 다른 서비스에서 알려 주신 것으로 채운다 → { profile, filled: [채운 칸], seat }. read는 한 장을 업무실의 칸으로 옮기는 함수(start.js) */
export function fillProfile(profile, read) {
  const from = seat(), own = sheetFrom('desk', { ...profile, rules: deskTerms(profile) });
  if (!from || (Object.keys(own).some(k => k !== 'tone') && !sameShop(own, from.value))) return { profile, filled: [], seat: null };
  const told = { ...read(from.value), industry: industryOf(from.value.type) };
  const filled = Object.keys(told).filter((k) => told[k] && !String(profile[k] || '').trim());
  return { profile: { ...profile, ...Object.fromEntries(filled.map((k) => [k, told[k]])) }, filled, seat: from };
}
