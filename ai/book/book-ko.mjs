// 1호 책 판매 쪽 한국어 판의 들머리. 불이 켜지는 어두운 장면 다섯과 읽는 자리, 머리줄을 잇는다. 주문은 src/checkout/이 맡는다
//   이 파일이 오지 않아도 모든 글은 불이 켜진 채로 읽힌다(page.css의 scripting 조건, page.mjs의 PLAIN).
import { $, $$, copy, clamp, glide, still, tabs, wide } from './live/dom.mjs?v=3f1069e868'
import { stage as makeStage } from './live/stage.mjs?v=343cff7497'
import { spread } from './live/spread.mjs?v=2da61d6d83'
import { board } from './live/board.mjs?v=02546d9a5b'
import { stand } from './live/stand.mjs?v=a27c6dc610'
import { phone } from './live/phone.mjs?v=b83443a0c5'
import { alive } from './live/alive.mjs?v=418bcecaa6'

document.documentElement.dataset.live = '1'
const live = JSON.parse($('#live').textContent)
// 지난 주의 글은 스크립트가 왔을 때만 접는다. 오지 않으면 네 편이 모두 읽힌다
$$('.issue[data-past]').forEach(n => { n.hidden = true; n.removeAttribute('data-past') })

/* ---------- 장면 ---------- */
// level은 불의 밝기(0~1)다. 사진과 글자색은 --light가, 그림판은 level이 읽는다
const scenes = $$('.sc').map(node => {
  const s = { node, name: node.dataset.scene, photo: $('.photo', node), shot: $('.photo', node).dataset.shot, wide: () => wide.matches, level: 0, seen: 0, stop: () => {} }
  s.set = v => { s.level = v; node.style.setProperty('--light', v.toFixed(3)) }
  s.to = (v, ms = 0) => { s.stop(); if (ms) s.stop = glide(s.level, v, ms, s.set); else s.set(v) }
  return s
})
const at = Object.fromEntries(scenes.map(s => [s.name, s]))
let theater = null
const stage = () => theater
const parts = {}
const open = { board: name => { $('#board').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }); parts.board.open(name) } }
parts.book = spread({ scene: at.book, live, stage, open })
parts.board = board({ scene: at.board, live, stage })
parts.hide = stand({ scene: at.hide, live, stage })
parts.made = phone({ scene: at.made, live, stage })

// 반쯤 보이면 불이 켜지고, 거의 벗어나면 꺼진다. 그림판 하나를 지금 가장 크게 보이는 장면으로 옮긴다
const lamps = ['board', 'hide', 'made'].map(n => at[n])
function look() {
  const vh = innerHeight; let best = null
  for (const s of scenes) {
    const r = s.photo.getBoundingClientRect(), seen = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)); s.seen = seen
    if (seen > 40 && (!best || seen > best.seen)) best = s
    if (!lamps.includes(s)) continue
    const part = seen / Math.min(r.height, vh)
    if (!s.on && part > .5) { s.on = true; s.to(1, 800); parts[s.name].enter() } else if (s.on && part < .06) { s.on = false; s.to(0, 0) }
  }
  // 사는 자리는 내려오는 만큼 아침이 된다
  const top = at.buy.node.getBoundingClientRect().top; at.buy.set(still.matches ? 1 : clamp((vh * .82 - top) / (vh * .62)))
  if (theater) best ? theater.show(best) : theater.hide()
  tone()
}
if (still.matches) for (const s of lamps) { s.on = true; s.set(1); parts[s.name].enter() }
else if (!navigator.connection?.saveData) theater = makeStage()

/* ---------- 머리줄 ---------- */
const top = $('[data-top]'), blocks = [...$$('main>*'), $('.foot')], here = $$('.here a').map(a => [a, $(a.hash)])
function tone() {
  const y = top.offsetHeight * .6, b = blocks.find(n => { const r = n.getBoundingClientRect(); return r.top <= y && r.bottom > y })
  const dark = b && (b.matches('.foot') || (b.matches('.sc') && (b !== at.buy.node || at.buy.level < .5)))
  top.dataset.tone = dark || !b ? 'dark' : 'light'
}
let asked = 0
const ask = () => { asked ||= requestAnimationFrame(() => { asked = 0; look() }) }
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); addEventListener('load', ask); look()

/* ---------- 차례와 크게 보기 ---------- */
alive({ live, sec: $('#toc') })
const index = $('#index'), leafs = $('#leafs')
// 사파리는 눌러도 단추에 초점을 주지 않아, 먼저 주어야 창을 닫을 때 그 자리로 돌아온다
// iOS 15.3까지의 사파리에는 창을 여닫는 일이 없어 open만 붙였다 뗀다
const show = (box, by) => { by.focus({ preventScroll: true }); if (box.showModal) box.showModal(); else box.setAttribute('open', '') }
const shut = box => { if (box.close) box.close(); else box.removeAttribute('open') }
$('[data-index]').addEventListener('click', e => show(index, e.currentTarget))
index.addEventListener('click', e => { if (e.target.closest('nav a')) shut(index) })
$$('[data-leaf]').forEach(b => b.addEventListener('click', () => { const i = $('img', leafs); i.src = b.dataset.leaf; i.alt = b.getAttribute('aria-label'); show(leafs, b); leafs.scrollTop = 0 }))
leafs.addEventListener('click', e => { if (e.target === leafs) shut(leafs) })
$$('dialog [data-close]').forEach(b => b.addEventListener('click', () => shut(b.closest('dialog'))))
// 주문 화면을 뒤로 가기로 닫으면 누른 단추로 초점을 돌려준다. 주소의 #buy로 돌아가면서 브라우저가 초점을 지울 때가 있다
let bought = null
addEventListener('click', e => { bought = e.target.closest?.('[data-buy]') || bought }, true)
addEventListener('popstate', () => setTimeout(() => { if (bought && document.activeElement === document.body && !$('dialog[open]')) bought.focus({ preventScroll: true }) }, 80))
// 차례에서 고른 이야기는 첫 장면의 책에서 펼쳐진다
const story = id => { $('#book').scrollIntoView({ behavior: 'auto' }); parts.book.read(id) }
$$('[data-open]').forEach(a => a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); story(a.dataset.open) }))
// 「내게 맞는 이야기」는 첫 장면의 책에서 물음 셋을 연다
$$('[data-match]').forEach(a => a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); $('#book').scrollIntoView({ behavior: 'auto' }); parts.book.ask() }))

/* ---------- 매주 업데이트한 기록 ---------- */
// 고친 곳이 여섯을 넘으면 나머지를 펼친다. 편 뒤에는 새로 나온 첫 줄에 초점을 옮긴다
$$('.unfold[data-rest]').forEach(b => b.addEventListener('click', () => {
  const box = $('#' + b.getAttribute('aria-controls')), first = $('li', box)
  box.classList.add('open'); b.hidden = true; first.tabIndex = -1; first.focus({ preventScroll: true })
}))
const issues = $$('.issue')
const dates = $('[data-dates]')
tabs($$('[role=tab]', dates), i => { issues.forEach((n, k) => { n.hidden = k !== i }); fold() })
// 휴대폰에서 긴 글은 접어 두고 누르면 끝까지 편다
function fold() {
  for (const c of $$('.issue:not([hidden]) [data-clip]:not([data-seen])')) {
    if (wide.matches || c.scrollHeight < 330) continue
    c.dataset.seen = '1'; c.classList.add('shut')
    const b = document.createElement('button'); b.type = 'button'; b.className = 'unfold'; b.textContent = live.more; c.after(b)
    b.addEventListener('click', () => { c.classList.remove('shut'); b.remove(); c.tabIndex = -1; c.focus({ preventScroll: true }) })
    c.addEventListener('focusin', () => { if (b.isConnected) { c.classList.remove('shut'); b.remove() } })
  }
}
fold()
$$('[data-copy]').forEach(b => {
  const pre = $('[data-prompt]', b.parentElement), label = b.textContent; let t = 0
  b.addEventListener('click', async () => {
    clearTimeout(t); const ok = await copy($$('span', pre).map(s => s.textContent).join(''), pre, live.board.hand, () => pre.getClientRects().length > 0)
    if (ok === null) return
    b.textContent = ok ? b.dataset.done : b.dataset.fail; t = setTimeout(() => { b.textContent = label }, ok ? 2600 : 9000)
  })
})
// 오늘 시작하면 언제까지 업데이트되는지 적는다. 회사 서버와 같은 셈이다(입금이 확인되어 책이 열린 때부터 52 × 7일, 한국 날짜)
const today = $('[data-today]')
if (today) {
  const d = Object.fromEntries(new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(Date.now() + Number(today.dataset.days) * 864e5).map(x => [x.type, x.value]))
  today.textContent = today.dataset.today.replace('{날짜}', `${d.year}년\u00a0${d.month}월\u00a0${d.day}일`); today.hidden = false
}
// 때가 지나면 걷는 안내
$$('[data-until]').forEach(n => { if (Date.now() >= Date.parse(n.dataset.until)) n.remove() })

/* ---------- 주소로 바로 열기 ---------- */
// #t0-1은 그 이야기를, #refund는 그 답을 펼친다(주문 화면의 「환불 기준」이 새 창으로 여는 주소). #buy 같은 자리는 글꼴이 들어와 높이가 바뀐 뒤 다시 맞춘다. 그사이 손댔으면 그대로 둔다
let touched = false
for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => { touched = true }, { once: true, passive: true })
const jump = () => {
  const n = document.getElementById(location.hash.slice(1)); if (!n) return
  if (/^t\d-\d$/.test(n.id)) return story(n.id.slice(1))
  if (n.matches('details')) n.open = true
  n.scrollIntoView()
}
if (location.hash.length > 1) { jump(); document.fonts?.ready.then(() => { if (!touched) jump() }) }
addEventListener('hashchange', () => { if (/^#(?:t\d-\d|refund)$/.test(location.hash)) jump() })
