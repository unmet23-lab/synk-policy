// 답 셋으로 지금 실린 이야기 가운데 먼저 읽을 셋을 고른다. 셈은 책 앱의 것과 같고, 읽을 차례만 여기에 실은 맛보기로 좁혔다
export const AREAS = ['align', 'work', 'quality', 'verify', 'auto', 'infra']
const pick = (v, t, none) => (v in t ? t[v] : none), cap = n => Math.max(0, Math.min(100, Math.round(n)))
/** 여섯 자리의 점수(0~100)와 단계 */
export function score(a) {
  const s = {
    align: pick(a.repeat, { new: 10, paste: 48, file: 88 }, 8), work: 20, quality: pick(a.done, { trust: 10, look: 48, other: 90 }, 8),
    verify: a.broken ? pick(a.broken, { hand: 28, copy: 48, self: 88 }, 8) : pick(a.done, { trust: 10, look: 38, other: 66 }, 8), auto: pick(a.hands, { one: 12, many: 52, sleep: 88 }, 6), infra: 8 + (a.repeat === 'file' ? 6 : 0),
  }
  const total = cap(AREAS.reduce((n, k) => n + s[k], 0) / 6)
  return { s, total, lv: Math.min(2, total <= 35 ? 1 : 2) }      // 만들어 본 적이 있는지는 묻지 않으니 둘째 단계까지만 본다
}
const FEEL = { quality: 'quality', setup: 'work', choice: 'align', money: 'verify' }, EARLY = { align: 0, quality: 6, work: 4, verify: 8, auto: 24, infra: 28 }
/** 첫 물음에 고른 자리가 이미 말해 주는 것 */
export const FIRST = { align: { block: 'choice', repeat: 'new' }, work: { block: 'setup', broken: 'hand' }, quality: { block: 'quality' }, verify: { block: 'money', done: 'trust' } }
export const READ = { align: ['1-1', '1-3'], work: ['2-1', '2-3', '1-2'], quality: ['0-2'], verify: ['0-1'], auto: ['0-4'] }
/** 다음에 물을 것. 첫 답으로 이미 아는 것은 묻지 않고, 모두 두 가지만 더 묻는다 */
export const next = a => ['repeat', 'done', 'hands'].filter(k => !(k in FIRST[a.first])).slice(0, 2)
/** 먼저 읽을 셋: [{ id, area }]. 답에서 근거가 나온 자리만 쓰고, 첫 물음에 고른 자리를 맨 앞에 둔다 */
export function three(a) {
  const all = { ...FIRST[a.first], ...a }, { s, lv } = score(all), need = k => s[k] + EARLY[k] * (lv <= 2 ? 1 : 0) - (FEEL[all.block] === k ? 14 : 0)
  const seen = new Set([a.first, ...(all.repeat ? ['align'] : []), ...(all.done ? ['quality', 'verify'] : []), ...(all.hands ? ['auto'] : [])])
  const order = [a.first, ...[...seen].filter(k => k !== a.first).sort((x, y) => need(x) - need(y))]
  const out = order.map(k => ({ id: READ[k][s[k] >= 45 && READ[k][1] ? 1 : 0], area: k }))
  for (const id of READ[a.first]) if (out.length < 3 && !out.some(x => x.id === id)) out.push({ id, area: a.first })
  return out.slice(0, 3)
}
