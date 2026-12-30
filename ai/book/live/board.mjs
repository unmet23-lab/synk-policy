// 스위치 판. 스위치를 켜면 그 일에 맞는 지시문이 적힌 종이가 나오고, 맡길 일과 내 기준 한 줄을 채워 그대로 복사한다
//   스위치의 name은 책 앱의 이름이라 이야기와 잇는 열쇠로만 쓰고, 화면에는 뜻이 보이는 이름(names)을 적는다
import { $, $$, el, copy } from './dom.mjs?v=3f1069e868'
import { cutLines, fill, lead, parts } from './fill.mjs?v=900bd5152f'

export function board({ scene, live, stage }) {
  const T = live.board, sec = scene.node, keys = $$('.toggle', sec), slip = $('[data-slip]', sec), out = $('[data-out]', sec), job = $('[data-job]', sec), rule = $('[data-rule]', sec), said = $('[data-said]', slip), seg = $('.seg', slip), button = $('[data-copy-slip]', sec)
  let on = -1, used = false, wait = 0, goal = 0, opened = false
  const own = () => ({ '{일}': job.value.trim() || T.job_empty, '{폴더}': T.folder })
  const whole = () => lead(rule.value, fill(T.list[on].prompt, own()))
  const mark = (line, mine) => parts(line, mine).map(x => (x.own === mine['{일}'] ? el('b', null, x.own) : x.own ?? x.t))

  function draw() {
    const s = T.list[on], w = own(), name = T.names[s.name]
    $('[data-name]', slip).textContent = name; $('[data-when]', slip).textContent = s.when; out.setAttribute('aria-label', name); slip.classList.toggle('off', !s.prompt); said.textContent = ''
    if (!s.prompt) return out.replaceChildren(el('p.o1', null, T.locked), el('a', { href: '#buy' }, live.buy))
    const lines = cutLines(s.prompt)
    // 휴대폰에서는 앞 두 문장만 보이고, 누르면 끝까지 편다. 복사는 늘 전문이다
    const rest = el(`div.rest${opened ? '.open' : ''}`, null, lines.slice(2).map(l => el('p.o2', null, ...mark(l, w)))), more = !opened && el('button.unfold', { type: 'button', onclick: () => { opened = true; rest.classList.add('open'); more.remove() } }, live.more)
    out.replaceChildren(el('p.o1', null, ...mark(lines.slice(0, 2).join(' '), w)), rest, ...(more ? [more] : [])); out.scrollTop = 0
  }
  function set(i, quiet) {
    clearTimeout(wait); keys.forEach((k, n) => k.setAttribute('aria-pressed', String(n === i)))
    if (!quiet) stage()?.pop(.5)
    if (i < 0) { on = -1; slip.classList.remove('in'); return }
    // 다른 스위치로 옮기면 종이가 들어갔다가 새 글로 다시 나온다
    const swap = on >= 0 && slip.classList.contains('in'); on = i; slip.classList.remove('in')
    wait = setTimeout(() => { draw(); slip.classList.add('in') }, swap ? 260 : 60)
  }
  keys.forEach((k, i) => k.addEventListener('click', () => { used = true; set(on === i ? -1 : i) }))
  // 보기를 고르면 맡길 일 칸에 적히고, 칸에 직접 적으면 같은 말의 보기만 켜져 있다
  seg.addEventListener('change', e => { job.value = e.target.value; draw() })
  job.addEventListener('input', () => { $$('input', seg).forEach(r => { r.checked = r.value === job.value.trim() }); draw() })
  rule.addEventListener('input', () => { said.textContent = '' })
  for (const n of [job, rule]) n.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); n.blur() } })
  button.addEventListener('click', async () => {
    const now = whole(), ok = await copy(now, out, T.hand, () => on >= 0 && whole() === now)
    if (ok === null) return
    said.textContent = ok ? T.copied : T.fail; if (ok) stage()?.pop(.9)
  })

  // 이야기에서 넘어온 뒤 손님이 먼저 손대면 초점을 빼앗지 않는다
  for (const e of ['pointerdown', 'keydown']) sec.addEventListener(e, () => clearTimeout(goal))

  return {
    /** 처음 보이면 첫 스위치가 한 번 저절로 켜져 무엇이 나오는지 보인다 */
    enter() { if (!used && on < 0) { used = true; wait = setTimeout(() => set(0), 620) } },
    /** 읽던 이야기에 맞는 스위치를 켠다 */
    open(name) {
      const i = T.list.findIndex(s => s.name === name); used = true; if (i < 0) return
      clearTimeout(wait); clearTimeout(goal); on = -1; slip.classList.remove('in')
      wait = setTimeout(() => set(i), 700); goal = setTimeout(() => keys[i].focus({ preventScroll: true }), 1500)
    },
  }
}
