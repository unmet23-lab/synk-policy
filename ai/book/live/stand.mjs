// 거치대. 손잡이를 밀면 이름과 번호가 가려지고, 답이 온 뒤 되밀면 제 이름으로 돌아온다. 적은 글은 저장하지도 보내지도 않는다
import { $, $$, el, copy } from './dom.mjs?v=3f1069e868'
import { lever } from './lever.mjs?v=5f62d04038'
import { cut, tail, word } from './mask.mjs?v=02c2bac1f5'

/** 띠를 덮거나 걷는다. 덮인 말은 글자를 비우고 그림(::before)으로만 자리를 지켜, 골라 복사하거나 페이지에서 찾거나 소리로 들어도 원래 말이 나오지 않는다 */
function veil(b, on) {
  if (b.hasAttribute('data-on') === on) return
  const [was, tag] = b.children
  b.toggleAttribute('data-on', on); b.dataset.tag ||= `[${tag.textContent.replace(' ', '_')}]`
  if (on) { was.dataset.v = was.textContent; was.textContent = ''; was.setAttribute('aria-hidden', 'true'); tag.removeAttribute('aria-hidden') }
  else { was.textContent = was.dataset.v; was.removeAttribute('data-v'); was.removeAttribute('aria-hidden'); tag.setAttribute('aria-hidden', 'true') }
}
const plain = n => [...n.childNodes].map(c => (c.nodeType === 3 ? c.data : c.nodeName === 'BR' ? '\n' : c.hidden ? '' : plain(c) + (/^(?:P|DIV)$/.test(c.nodeName) ? '\n' : ''))).join('')

export function stand({ scene, live, stage }) {
  const T = live.hide, sec = scene.node, paper = $('[data-paper]', sec), letter = $('[data-letter]', sec), ans = $('[data-ans]', sec), box = $('[data-mine-text]', sec), said = $('.tool [data-said]', sec), ends = $$('.ends span', sec), mine = $('[data-mine]', sec), take = $('[data-copy-mine]', sec), sample = [...letter.childNodes]
  // more는 손으로 눌러 더 가린 말, open은 손으로 푼 말이다
  let free = false, used = false, parts = [], more = [], open = [], text = ''
  const bars = () => $$('.bar', letter)
  const bar = x => el('span.bar', null, el('span', null, x.v), el('em', { 'aria-hidden': 'true' }, x.tag.slice(1, -1).replace('_', ' ')))

  /** 적은 글을 종이에 옮긴다. 가릴 말은 띠로, 나머지는 눌러서 더 가릴 수 있게 낱말로 나눈다 */
  function draw(on) {
    parts = cut(text, more, open)
    letter.replaceChildren(...parts.flatMap((x, i) => {
      if (x.tag) { const b = bar(x); veil(b, on); return b }
      if (x.off) return el('span.w', { 'data-v': x.t }, x.t)
      // 가린 말에 붙은 토씨는 따로 누를 말이 아니다: 「[이름 1]에게」의 「에게」
      return x.t.match(/\s+|[^\s:：]+[:：]*|[:：]+/g).map((w, k) => (!/[가-힣A-Za-z0-9]/.test(w) || !k && i && tail.test(w) ? w : el('span.w', null, w)))
    }))
  }
  function move(v) {
    used = true; pull.node.classList.remove('call')
    if (free && v > .02 && letter.hidden) {
      // 글을 고쳤으면 푼 말은 잊는다. 새로 적은 글의 이름이 가려지지 않은 채 나가지 않게
      if (box.value !== text) { text = box.value; open = [] }
      draw(false); letter.hidden = false; box.hidden = true
    }
    const list = bars(), n = list.length
    list.forEach((b, i) => veil(b, v > (i + .55) / (n + .3)))
    const back = $$('.bar', ans); if (!free) back.forEach((b, i) => veil(b, v > (i + .55) / (back.length + .3)))
    ends[0].toggleAttribute('data-on', v < .5); ends[1].toggleAttribute('data-on', v >= .5)
  }
  const press = (n, on) => { for (const [k, x] of [['role', 'button'], ['tabindex', 0], ['aria-label', n.dataset.tag ? T.loose.replace('{표시}', n.lastElementChild.textContent) : T.cover.replace('{말}', n.dataset.v || word(n.textContent))]]) on ? n.setAttribute(k, x) : n.removeAttribute(k) }
  /** 안내 글과 복사 단추를 맞춘다. 끝까지 가렸을 때만 종이의 말을 누를 수 있다 */
  function tell(v) {
    const full = v === 1, some = parts.some(p => p.tag)
    paper.classList.toggle('tap', full); take.hidden = !full || !some; said.textContent = !full ? T.safe : some ? T.check : T.none
    // 키보드로는 가린 말과 첫 낱말에 탭으로 닿고, 거기서 좌우 키로 다른 낱말에 간다. 낱말마다 탭이 멈추면 복사 단추까지 너무 멀다
    const first = $('.w', letter)
    for (const n of $$('.bar,.w', letter)) press(n, full && (n === first || n.matches('.bar,[data-v]')))
  }
  function done(v) {
    // 거의 다 밀면 끝까지 붙는다. 마지막 몇 곳이 덜 가려진 채 복사 단추가 나오지 않게
    if (v > .9 && v < 1) { pull.put(1, true); v = 1 }
    if (free) { tell(v); if (v < .02) { letter.hidden = true; box.hidden = false } }
    else if (v === 1 && !ans.classList.contains('in')) { ans.classList.add('in'); stage()?.pop(.8) }
  }
  const pull = lever({ label: T.lever, flat: true, stay: true, say: v => (v < .5 ? T.from : T.to), onmove: move, ondone: done })
  $('[data-lever]', sec).append(pull.node)
  // 처음에는 답을 숨겨 두고, 가리는 일이 끝나면 답이 돌아온다
  move(0); used = false; pull.node.classList.add('call')

  // 끝까지 가린 뒤에는 덜 가려진 말을 누르면 가려지고, 검은 칸을 누르면 풀린다. 글을 고르는 중이거나 같은 말을 곧바로 이어 누른 것은 받지 않는다
  let hit = '', when = 0
  // 사파리 계열은 작은 글자를 손가락으로 누르면 위아래 줄의 다른 말을 누른 것으로 알려 주기도 한다. 손이 처음 닿은 말을 적어 두고 그 말로 본다
  let touched = null
  letter.addEventListener('pointerdown', e => { touched = e.target.closest('.bar,.w') })
  letter.addEventListener('click', e => {
    const aim = e.target.closest('.bar,.w'), n = aim && e.detail && touched?.isConnected ? touched : aim; if (!n || !paper.classList.contains('tap') || !getSelection().isCollapsed) return
    const shut = n.matches('.bar'), v = shut ? n.firstElementChild.dataset.v : n.dataset.v || word(n.textContent)
    if (v === hit && e.timeStamp - when < 400) return
    hit = v; when = e.timeStamp
    if (shut) { more = more.filter(x => x !== v); if (cut(text, more, open).some(p => p.tag && p.v === v)) open.push(v) } else if (open.includes(v)) open = open.filter(x => x !== v); else more.push(v)
    const roll = letter.parentElement, top = roll.scrollTop
    draw(true); tell(1); roll.scrollTop = top
    const same = $$('.bar,.w', letter).filter(x => (x.dataset.tag ? x.firstElementChild.dataset.v : x.dataset.v || word(x.textContent)) === v)
    same.forEach(x => x.classList.add('now')); if (!e.detail && same[0]) { press(same[0], true); same[0].focus({ preventScroll: true }) }
  })
  letter.addEventListener('keydown', e => {
    const n = e.target, step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!n.matches('.bar,.w')) return
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); n.click() }
    const all = $$('.bar,.w', letter), to = step && all[all.indexOf(n) + step]; if (!to) return
    e.preventDefault(); if (n.matches('.w:not([data-v])')) press(n, false); press(to, true); to.focus()
  })

  // 종이의 글을 손으로 골라 복사하거나 끌어다 놓아도 가린 말은 표시로 나간다
  const lift = e => {
    const s = getSelection(), to = e.clipboardData || e.dataTransfer
    if (!to || s.isCollapsed || e.target.closest?.('textarea,input') || !$$('.bar[data-on]', paper).some(b => s.containsNode(b, true))) return
    const r = s.getRangeAt(0), f = r.cloneContents(); for (const b of $$('.bar[data-on]', f)) b.replaceWith(b.dataset.tag)
    to.clearData(); to.setData('text/plain', paper.contains(r.commonAncestorContainer) ? plain(f).replace(/\n{3,}/g, '\n\n').trim() : String(s)); if (e.type === 'copy') e.preventDefault()
  }
  document.addEventListener('copy', lift); paper.addEventListener('dragstart', lift)

  mine.addEventListener('click', () => {
    free = !free; pull.put(0, true); more = []; open = []; text = ''; paper.classList.remove('tap'); paper.classList.toggle('free', free); ans.hidden = free; take.hidden = true; mine.textContent = free ? T.sample : T.mine; said.textContent = T.safe
    $('.who', paper).hidden = free
    if (free) { letter.hidden = true; box.hidden = false; box.value = ''; box.focus({ preventScroll: true }) } else { box.hidden = true; letter.hidden = false; letter.replaceChildren(...sample); move(0) }
  })
  take.addEventListener('click', async () => {
    const now = parts, ok = await copy(now.map(p => p.tag || p.t).join(''), letter, live.board.hand, () => parts === now && paper.classList.contains('tap'))
    if (ok === null) return
    said.textContent = ok ? live.board.copied : live.board.fail; if (ok) stage()?.pop(.9)
  })
  return { enter() {}, get used() { return used } }
}
