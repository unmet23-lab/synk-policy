// 어느 말로 열고 무엇을 앞에 세울지. 화면을 모르는 셈이라 시험(hub.test.mjs)이 그대로 부른다.
import { WORDS } from './words.mjs?v=1';

/** 말 이름을 이 화면이 아는 셋 가운데 하나로. mn, MN, mn-MN이 모두 몽골어다 */
const known = (l) => { const [tag] = String(l ?? '').toLowerCase().split(/[-_]/); return Object.keys(WORDS).includes(tag) ? tag : null; };
/** 화면의 말. 주소에 적힌 말, 다른 SYNK 앱에서 고르신 말, 기기의 말, 영어 차례로 고른다. asked는 주소에 적혀 온 말이고, 놀이의 주소에도 이어 붙인다.
 *  회원 상자의 표에 놀이 고르기의 말 자리가 없어 lang()은 비어 온다. 그때는 회원 카드에 적힌 말을 본다(빈칸 베기의 web/copy.mjs와 같다) */
export function tongue({ location, navigator }, box) {
  const asked = known(new URLSearchParams(location.search).get('lang')), picked = box?.lang?.() ?? box?.card?.('en')?.find((x) => x.axis === 'lang')?.value;
  return { asked, lang: [asked, picked, ...(navigator.languages ?? []), navigator.language].map(known).find(Boolean) ?? 'en' };
}
// 놀이마다 무엇이 느는지. 노래와 길과 사건은 LEVEL 안에서 열려 LEVEL이 적으니, 하시던 놀이로는 제 주소가 있는 둘만 안다
const GROWS = { slice: 'reading', kitchen: 'listening', song: 'listening', road: 'listening', case: 'reading' }, APP = { slice: 'slice', kitchen: 'kitchen' };
/** 회원 상자(play-common/me)에게 먼저 권할 차례를 묻는다. 모의시험과 LEVEL에서 아쉬우셨던 영역의 놀이나 하시던 놀이가 앞에 선다. 새것을 즐겨 하시는 분께는 하시던 놀이가 뒤로 간다. 바뀔 것이 없거나 함께 쓰기를 켜지 않으셨으면 null.
 *  차례를 바꾸면 까닭과 「원래대로」가 늘 함께 선다. 하시던 놀이를 뒤로 보내기만 했으면 차례에는 까닭이 없으니 「권할 놀이」 자리의 까닭을 댄다. 「원래대로」는 어느 까닭이 섰든 차례를 물린다. 까닭 하나만 물리면 다음에 여실 때 다른 까닭으로 또 바뀌어 있다 */
export function first(box, ids) {
  const seat = box?.seat?.('권할 놀이'), fresh = seat?.value === '새것', items = ids.map((id) => { const last = APP[id] ? { last: [APP[id]] } : {}; return { id, for: { weak: [GROWS[id]], ...(fresh ? {} : last) }, not: fresh ? last : {} }; });
  const order = box?.order?.('먼저 권할 놀이', items); return order?.used ? { ids: order.items.map((x) => x.id), line: (opt) => box.line?.({ ...order, why: (l) => order.why(l) || seat?.why(l) }, opt) ?? null } : null;
}
