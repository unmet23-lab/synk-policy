// 차례가 스스로 자란다. 새 이야기가 실리면 이 쪽을 다시 올리지 않아도 책 서버의 공개 요약을 받아 수와 날짜, 새 제목을 맞춘다
//   요약에는 원고가 없다: { version, stories, updatedOn, added }. 못 받거나 이 쪽보다 적게 알고 있으면 지은 때의 차례를 그대로 둔다
import { $, $$, el } from './dom.mjs?v=3f1069e868'
import { named } from './hush.mjs?v=f4916f9b18'

export const SUMMARY = 'https://workspace.synk.im/api/store/books/living'
const flat = s => s.replace(/\s+/g, '')

/** 받은 요약에서 이 쪽이 모르는 것만 고른다: { stories, day: [월, 일], fresh: [제목] }. 더 실린 것이 없거나 없는 날짜(2월 30일)면 null이다. hush는 제목에 있으면 싣지 않을 낱말의 지문이다 */
export function grown(x, known, hush = []) {
  const day = /^\d{4}-(\d{2})-(\d{2})$/.exec(x?.updatedOn || '')
  if (x?.version !== 1 || !day || new Date(`${day[0]}T00:00Z`).toJSON()?.slice(0, 10) !== day[0] || !Number.isInteger(x.stories) || x.stories <= known.length || x.stories > 400) return null
  const have = new Set(known.map(flat)), fresh = (Array.isArray(x.added) ? x.added : []).filter(t => typeof t === 'string' && t.trim() && t.length <= 120 && !have.has(flat(t)) && have.add(flat(t)) && !named(t, hush))
  return { stories: x.stories, day: [Number(day[1]), Number(day[2])], fresh: fresh.slice(0, Math.min(4, x.stories - known.length)) }
}

/** 위쪽이 늘어도 보던 자리를 지킨다. 옛 사파리는 이것을 못 하고 새 사파리도 가끔 놓쳐, 값과 단추가 손끝에서 밀린다. 화면이 움직이는 중이면 멈춘 뒤에 바꾼다 */
async function held(sec, change) {
  for (let y = -1, n = 0; n < 2; y = scrollY) { n = y === scrollY ? n + 1 : 0; await new Promise(r => setTimeout(r, 90)) }
  const root = document.documentElement.style, line = $$('h2,h3,[data-title]', sec); for (let n = sec; (n = n.nextElementSibling);) line.push(n)
  root.overflowAnchor = 'none' // 브라우저와 두 번 옮기지 않게 잠깐 우리만 옮긴다
  const eye = line.find(n => n.getBoundingClientRect().bottom > 80), y = eye?.getBoundingClientRect().top
  change()
  const gap = eye ? eye.getBoundingClientRect().top - y : 0; if (gap) scrollBy({ top: gap, behavior: 'instant' })
  requestAnimationFrame(() => requestAnimationFrame(() => { root.overflowAnchor = '' }))
}

/** 이야기 수를 적은 자리(차례, 사는 자리, 묻는 것)가 가까워지면 한 번만 받는다 */
export function alive({ live, sec }) {
  const T = live.toc, line = $('[data-grown]', sec)
  const grow = (got, known) => {
    line.textContent = T.grown.replace('{날짜}', T.day.replace('{월}', got.day[0]).replace('{일}', got.day[1])); line.hidden = false
    const more = got.stories - known.length
    $$('[data-stories]').forEach(n => { n.textContent = got.stories })
    $$('[data-left]').forEach(n => { n.textContent = Math.max(0, n.textContent - more) })
    // 요약은 어느 장의 이야기인지 알려 주지 않아, 장마다 남은 수는 걷고 모두 더한 수만 둔다
    $$('[data-count]', sec).forEach(n => { n.textContent = '' })
    if (got.fresh.length) $('.t-now', sec).prepend(el('section.fresh', null, el('h3', null, T.fresh), el('ul', null, got.fresh.map(x => el('li', null, el('b', null, x))))))
  }
  const eye = new IntersectionObserver(async all => {
    if (!all.some(e => e.isIntersecting)) return
    eye.disconnect()
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 5000)
    let got = null
    const known = $$('.t-now [data-title]', sec).map(n => n.dataset.title)
    try {
      const r = await fetch(SUMMARY, { signal: stop.signal, credentials: 'omit' })
      if (r.ok) got = grown(await r.json(), known, T.hush)
    } catch { /* 지은 때의 차례 그대로 */ } finally { clearTimeout(t) }
    if (got) held(sec, () => grow(got, known))
  }, { rootMargin: '900px 0px' })
  for (const n of new Set([sec, ...$$('[data-stories]').map(x => x.closest('section'))])) eye.observe(n)
}
