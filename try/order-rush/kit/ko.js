// 배우는 말 — 브라우저가 쪽을 번역해도 한국어 그대로 남긴다(원본: experiences/play-common/kit/, 게임마다 kit/ 사본).
// 2026-12-29 영어로 쓰는 안드로이드 크롬이 쪽을 번역하자 주문 폭주의 「차」가 car로, 말 랠리의 「괜찮아요」가 are you okay로 바뀌었다.
// - 배우는 말만 있는 자리(문제, 보기, 손님의 말)는 화면 글에 translate="no"를 적는다.
// - 안내와 섞인 짧은 줄은 낱말만 묶어 넣는다: n.replaceChildren('정답은 ', ko('‘물’')). 둘레의 안내는 번역된다.
// - 「왜?」 풀이와 하는 방법은 통째로 번역되게 둔다. 낱말만 빼면 앞뒤가 토막 나서 더 읽기 어렵다(같은 번역기로 견줬다).
export function ko(text) {
  const n = document.createElement('span');
  n.setAttribute('translate', 'no');
  n.textContent = text;
  return n;
}
/** 낱말이 시작하는 자리. 「들은 낱말은 말이에요」의 말처럼 앞에 한글이 붙은 자리는 다른 낱말의 속이라 지나치고, 그런 자리뿐이면 그것을 쓴다. */
function startOf(text, word, at) {
  let i = text.indexOf(word, at);
  while (i > 0 && /[가-힣]/.test(word[0]) && /[가-힣]/.test(text[i - 1])) i = text.indexOf(word, i + 1);
  return i < 0 ? text.indexOf(word, at) : i;
}
/** 안내 한 줄에서 배우는 말(words)만 묶은 조각들: n.replaceChildren(...koIn('정답은 ‘물’이에요.', '‘물’')). 앞에서부터 차례로 찾고, 없는 말은 건너뛴다.
 *  뒤에 붙은 조사와 서술어도 함께 묶는다. 「이에요」만 남으면 are you로 번역된다. */
export function koIn(text, ...words) {
  const parts = [];
  let at = 0;
  for (const word of words) {
    const i = word ? startOf(text, word, at) : -1;
    if (i < 0) continue;
    if (i > at) parts.push(text.slice(at, i));
    at = i + word.length;
    while (/[가-힣]/.test(text[at] || '')) at += 1;
    parts.push(ko(text.slice(i, at)));
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}
/** 복습 까닭 줄이 부르는 배우는 말. 한국어 줄은 「-아서」, 영어 줄은 ‘-아서’, 몽골어 줄은 «-아서»로 적는다.
 *  한국어 줄의 ‘…’와 “…”는 단추나 곡 이름이 많아, ~나 -로 시작하는 문형 이름만 고른다.
 *  무엇을 연습하는지 알리는 능력 이름은 안내라 번역되게 둔다: 「듣고 세부 정보 찾기」처럼 하는 일로 끝나는 이름, 그리고 엔진이 능력을 말하는 두 줄(「이유」 3번 이어서 혼자 맞혔어요). */
const NAMED = /「(?![^」]* (?:듣|읽|찾|이해하|대답하)기」)[^」]*」(?! (?:\d+번 이어서 혼자|조금 쉬운 것부터))|[‘“][~-][^’”]*[’”]/g;
export const named = (text) => text.match(/[가-힣]/.test(text.replace(/[‘«][^’»]*[’»]/g, '')) ? NAMED : /[‘«][^’»]*[가-힣][^’»]*[’»]/g) || [];
/** 복습 까닭 한 줄을 칸에 넣는다. 이름으로 부르는 말만 묶는다. ‘네’처럼 단추 이름과 가려지지 않는 말은 놀이가 words로 알려 준다.
 *  조각이 여럿이면 한 겹으로 싼다. WORLD의 까닭 줄처럼 flex인 칸에서는 조각마다 자리가 갈라져 줄이 늘어난다. */
export function putReason(node, text, ...words) {
  const parts = koIn(text, ...named(text), ...words), line = parts.length > 1 ? document.createElement('span') : null;
  line?.replaceChildren(...parts);
  node.replaceChildren(...(line ? [line] : parts));
}
/** 있었던 일을 전하는 글에서 인물이 직접 한 말(“…”)만 묶은 조각들. */
export const quoted = (text) => koIn(text, ...(text.match(/“[^”]*”/g) || []));
