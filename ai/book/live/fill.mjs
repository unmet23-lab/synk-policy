// 지시문의 빈자리를 내 말로 채우고, 내 기준 한 줄을 맨 앞에 붙인다
// 앞말에 받침이 있는지 보고 토씨를 고른다. 한글로 끝나지 않으면 적힌 대로 둔다
const JOSA = { 을: '를', 이: '가', 은: '는', 과: '와' }
const tail = w => { const c = w.trim().charCodeAt(w.trim().length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 > 0 : null }
/** [{ t }, { own }] 토막. own은 내 말이 들어간 자리다 */
export function parts(text, own) {
  let last = ''
  return text.split(/(\{[가-힣]+\})/).filter(Boolean).map(x => {
    if (own[x]) { last = own[x]; return { own: last } }
    const has = last && tail(last); last = ''
    return { t: has === false ? x.replace(/^[을이은과](?=[\s,.])/, c => JOSA[c]) : x }
  })
}
/** 지시문을 문장으로 나눈다. 번호가 붙은 줄은 그대로 한 줄이다 */
export const cutLines = t => t.split('\n').flatMap(l => (/^\d+\. /.test(l) ? [l] : l.split('. ').map((x, i, a) => (i < a.length - 1 ? `${x}.` : x)))).filter(Boolean)
export const fill = (text, own) => parts(text, own).map(x => x.own ?? x.t).join('')
export const lead = (rule, text) => (rule.trim() ? `[내 기준]\n${rule.trim()}\n\n${text}` : text)
