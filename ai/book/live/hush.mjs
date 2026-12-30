// 이 쪽에는 AI 도구의 이름을 적지 않는다. 걸러야 할 이름을 여기에 글로 둘 수도 없어, 지을 때 지문으로 바꿔 싣고 새로 받은 제목의 토막과 대 본다
const flat = s => s.replace(/\s+/g, '').toLowerCase()
/** 띄어쓰기와 대소문자를 지운 글의 지문(FNV-1a) */
export const print = s => { let h = 0x811c9dc5; for (const c of flat(s)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h.toString(36) }
/** 지문으로 실은 이름이 든 글인가 */
export function named(text, prints) {
  const s = flat(text)
  for (let i = 0; i < s.length; i++) for (let n = 2; n < 13; n++) if (prints.includes(print(s.slice(i, i + n)))) return true
  return false
}
