/* 고를 수 있는 것의 열쇠와 말, 빈 답지. 셈하는 모듈이 함께 본다 */
import { AREAS } from './places.mjs';

export const DO = { walk: '궁과 산책길', art: '전시', market: '시장', river: '강과 공원', shop: '가게 구경', view: '전망', play: '공연과 놀이' };
export const FOOD = { k: '한식', j: '일식', w: '양식', c: '중식', a: '아시아', cafe: '카페' };
export const SUB = {
  k: { 'k-table': '밥상', 'k-soup': '국물', 'k-bbq': '고기', 'k-noodle': '면' },
  j: { 'j-sushi': '초밥', 'j-ramen': '라멘', 'j-tonkatsu': '돈카츠', 'j-noodle': '우동과 메밀', 'j-table': '가정식' },
  w: { 'w-pasta': '파스타', 'w-pizza': '피자', 'w-steak': '스테이크', 'w-burger': '버거' },
  c: { 'c-dimsum': '딤섬과 만두', 'c-noodle': '면', 'c-meat': '고기 요리' },
  a: { 'a-noodle': '쌀국수', 'a-thai': '태국 요리', 'a-curry': '커리' },
  cafe: { 'cf-coffee': '커피', 'cf-bread': '빵', 'cf-cake': '케이크', 'cf-tea': '차' },
};
/* 고르신 만큼. 하나만 고르시면 1, 여럿이면 저마다 0.6이고, 한 번 더 누르신 것은 「더 많이」라 1.5다 */
export const MORE = 1.5;
export const weigh = (n, many) => n === 2 ? MORE : many ? .6 : 1;
/* 자료에 적힌 글자. 그 곳이 어떤 분들과 가기 좋은지다 */
export const MARK = { one: '혼', two: '둘', friends: '친', kid: '아' };
export const WHO = { one: '혼자', two: '둘이', friends: '친구들과', parents: '부모님과', kid: '아이와' };
/* 부모님과 가기 좋은 곳은 자료에 따로 적혀 있지 않아, 언덕을 오르지 않고 시끄럽지 않으며 서둘러 먹고 일어서지 않는 곳으로 가린다.
   향이 센 커리와 태국 요리, 계단으로만 오르내리는 집도 뺀다.
   시장과 공연은 북적여도 함께 가기 좋다 */
export const SOFT = .4;
const HASTY = new Set(['j-ramen', 'w-burger', 'w-pizza', 'a-curry', 'a-thai']);
/* 왕릉의 숲길과 데크길은 언덕이라도 완만하다 */
const EASY = ['왕릉', '데크길'], steep = p => p.sub === 'hill' && !p.words.some(w => EASY.includes(w)) || p.words.includes('계곡');
const gentle = p => p.kind === 'market' || p.sub === 'show' || p.quiet >= SOFT && p.kind !== 'play' && !p.stairs && !steep(p) && !HASTY.has(p.sub);
/* 물음에서 「조용함」과 「북적임」의 보기로 드는 곳. 하루의 까닭도, 그런 곳을 넣었는지도 같은 잣대로 본다 */
export const still = p => p.quiet >= .65, lively = p => p.quiet <= .35;
export const goes = (p, who) => who === 'parents' ? gentle(p) : p.who.includes(MARK[who]);
export const AVOID = {
  pork: '돼지고기', beef: '소고기', seafood: '해산물', spicy: '매운 것', nuts: '견과', milk: '우유', egg: '달걀', alcohol: '술', veg: '고기와 해산물 모두',
};
export const AREA = Object.fromEntries(Object.entries(AREAS).map(([k, a]) => [k, a.name]));

/* 음식의 갈래. 먹는 곳이 아니면 null */
export const cuisine = p => p.kind === 'cafe' ? 'cafe' : p.kind === 'eat' ? p.sub[0] : null;
/* 집마다 다른 음식을 파는 시장. 못 드시는 것이 있으면 뒤로 물리고, 넣더라도 확인하시라고 말한다 */
export const stalls = p => p.kind === 'market' && !p.also && p.words.includes('시장');
export const chosen = o => Object.keys(o || {}).filter(k => o[k]);
export const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0];

/* hide는 늘 피하시는 갈래, none은 이 하루에서만 빼신 갈래다 */
export const blank = (date, from = 600, to = 1260) => ({
  date, from, to, area: {}, do: {}, food: {}, sub: {}, mood: null, who: null, must: [], skip: [],
  avoid: {}, hide: {}, none: {}, been: [], rain: false, seen: [],
});
/* 옛 하루나 링크로 온 답지에 빠진 칸이나 이제 없는 낱말이 있어도 셈이 멈추지 않게 한다. 껐다는 뜻의 0은 지운다 */
const SUBS = Object.assign({}, ...Object.values(SUB));
const known = (o, table) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => v && k in table));
export const sheet = t => ({
  ...blank(t.date, t.from, t.to), ...t, area: known(t.area, AREA), do: known(t.do, DO), food: known(t.food, FOOD), sub: known(t.sub, SUBS),
  mood: Number.isFinite(t.mood) ? Math.min(1, Math.max(0, t.mood)) : null,
});
