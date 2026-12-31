// 첫 장면의 책. 손잡이를 밀면 불이 켜지며 예전 방법이 적힌 쪽이 지금 방법으로 넘어간다. 세 가지를 고르면 맞는 이야기 셋이 펼쳐지고, 고른 이야기를 쪽마다 넘겨 읽는다
//   넓은 화면은 두 쪽(say 왼쪽, do 오른쪽)을 펼쳐 놓고, 좁은 화면은 한 쪽(say)과 그 아래 만지는 자리(panel)를 쓴다
//   자리는 사진의 점 단위다. page.css의 책의 쪽, 넘어가는 종이와 같은 값이다
import { $, $$, el, icon, still, wide } from './dom.mjs?v=3f1069e868'
import { lever } from './lever.mjs?v=5f62d04038'
import { next, three } from './pick.mjs?v=1312f21226'

const W = { right: [998, 126, 467, 682], left: [2, -2, 460, 686], doll: 436, room: 210, ms: 900, front: 'leaf_w_front', back: 'leaf_w_back', mask: 'book_w_mask', wide: 1586 }
const M = { right: [33, 133, 749, 905], left: [0, 0, 749, 900], doll: 734, room: 156, ms: 640, front: 'leaf_m_front', back: 'leaf_m_front', mask: 'book_m_mask', wide: 880 }
const px = n => `calc(${n}*var(--s))`
const place = (node, [x, y, w, h]) => Object.assign(node.style, { left: px(x), top: px(y), width: px(w), height: px(h) })

export function spread({ scene, live, stage, open }) {
  const T = live.book, Q = live.ask, sec = scene.node, world = $('.world', sec), over = $('.over', sec), panel = $('.panel', sec), photo = $('.photo', sec), title = $('.title', sec)
  const cur = { say: title, do: $('.do', sec) }, S = () => (wide.matches ? W : M)
  let at = { name: 'title', n: 0 }, ans = {}, keys = [], chosen = [], story = null, pages = [], lit = false, finish = null, was = wide.matches, wait = 0, calm = 0

  /* ---------- 쪽 하나 ---------- */
  const ctl = (label, go, prev) => el(`button.${prev ? 'prev' : 'next'}`, { type: 'button', onclick: go }, prev ? [icon(), el('span', null, label)] : [el('span', null, label), icon()])
  // 재려면 쪽이 화면에 있어야 해서 보이지 않게 먼저 붙인다
  function ready(pg) {
    pg.classList.add('probe'); world.append(pg)
    const box = pg.classList.contains('fix') ? $('.txt', pg) : pg
    for (let k = 1; ; k -= .04) { aside(pg); if (k < .7 || box.scrollHeight <= box.clientHeight + 1) break; pg.style.fontSize = `calc(var(--u)/var(--tz,1)*${(k - .04).toFixed(2)})` }
    return pg
  }
  /** 몽글이 선 높이까지 내려온 줄은 오른쪽을 비운다 */
  function aside(pg) {
    if (wide.matches && pg.classList.contains('say')) return
    const s = photo.clientWidth / S().wide, line = pg.getBoundingClientRect().top + S().doll * s
    for (const b of $$('.picks>*,.three>*', pg)) { b.style.paddingRight = ''; if (b.getBoundingClientRect().bottom > line + 6) b.style.paddingRight = `${S().room * s}px` }
  }
  const page = (side, cls, ...kids) => ready(el(`div.pg.${side}${cls}`, null, kids))
  const head = (tag, text, cls = '') => el(`${tag}${cls}`, { tabindex: -1, 'data-focus': true }, text)

  /* ---------- 실제로 고친 곳 ---------- */
  // 쪽에 적혀 온 것을 그대로 쓴다(page.mjs의 book)
  const fixes = $$('.fixes>.fix', panel).map(n => n.innerHTML), nextFix = () => (at.n + 1) % fixes.length
  /** wait는 불을 켜기 전의 쪽이다. 예전 방법만 적혀 있고 지금 방법의 자리는 비어 있다(page.css) */
  function fix(n, wait) {
    const pg = sheet('do', [], !wait && fixes.length > 1 && ctl(T.next_fix, () => go({ name: 'title', n: nextFix() }, 1)), `.fix${wait ? '.wait' : ''}`), txt = $('.txt', pg)
    txt.insertAdjacentHTML('beforeend', fixes[n]); const h = $('h2', txt), b = $('.now b', txt); h.tabIndex = -1; h.dataset.focus = ''
    // 줄의 길이를 고르게 맞춘다. 몽글이 선 높이까지 내려오면 몽글을 비켜 흐르게 둔다
    b.className = 'even'; ready(pg)
    if (b.getBoundingClientRect().bottom > pg.getBoundingClientRect().top + (W.doll - 8) * photo.clientWidth / W.wide) { b.className = ''; pg.style.fontSize = ''; ready(pg) }
    return pg
  }

  /* ---------- 물음 ---------- */
  function ask(i, side) {
    const key = i ? keys[i - 1] : 'first', q = Q[key]
    return page(side, '.ask', el('p.step', null, `${i + 1} / 3`), head('h2', q.q), el('div.picks', null, Object.entries(q.a).map(([v, t]) => el('button', { type: 'button', 'data-on': ans[key] === v, onclick: e => answer(i, key, v, e.currentTarget) }, t))),
      !i && side === 'do' && el('div.ctl', null, ctl(T.prev, () => go({ name: 'title', n: 0 }, -1), true)))
  }
  function answer(i, key, v, b) {
    if (b.parentElement.dataset.done) return
    b.parentElement.dataset.done = '1'; $$('[data-on]', b.parentElement).forEach(x => x.removeAttribute('data-on')); b.setAttribute('data-on', '')
    if (!i) { ans = { first: v }; keys = next(ans) } else ans[key] = v
    if (i < 2) return setTimeout(() => go({ name: 'ask', i: i + 1 }, 1), 170)
    chosen = three(ans); setTimeout(() => go({ name: 'three' }, 1), 170)
  }
  const heard = i => { const key = i > 1 ? keys[i - 2] : 'first'; return { said: Q[key].a[ans[key]], back: Q[key].back[ans[key]] } }

  /* ---------- 이야기 ---------- */
  function read(id) {
    const a = document.getElementById(`t${id}`), part = (n, tag, cls) => ({ tag, cls, html: n.innerHTML.trim() })
    story = { id, go: a.dataset.go, quote: $('blockquote', a).innerHTML, blocks: [part($('.when', a), 'p', 'when'), part($('h3', a), 'h2', ''), ...$$('.scene,.why', a).map(n => part(n, 'p', ''))] }
    cutPages()
  }
  const make = (b, html) => { const n = el(b.tag, b.tag === 'h2' ? { tabindex: -1, 'data-focus': true } : null); if (b.cls) n.className = b.cls; n.innerHTML = html; return n }
  const sheet = (side, kids, foot, cls = '') => el(`div.pg.${side}${cls}`, null, el('div.txt', null, el('i.gap'), el('i.bump'), kids), foot && el('div.ctl', null, foot))
  /** 이야기를 쪽마다 들어가는 만큼 나눈다. 제목은 나누지 않고, 글은 낱말 사이에서만 나눈다 */
  function cutPages() {
    const out = [], rest = story.blocks.map(b => ({ ...b, words: b.html.split(/\s+/) }))
    while (rest.length && out.length < 12) {
      const side = wide.matches && out.length % 2 ? 'do' : 'say', pg = sheet(side, [], wide.matches && el('button', { type: 'button' }, T.next)), txt = $('.txt', pg), got = []
      pg.classList.add('probe'); world.append(pg)
      const fits = () => txt.scrollHeight <= txt.clientHeight + 1
      while (rest.length) {
        const b = rest[0], n = make(b, b.words.join(' ')); txt.append(n)
        if (fits()) { got.push(n); rest.shift(); continue }
        if (b.tag === 'h2') { n.remove(); break }
        let lo = 0, hi = b.words.length - 1
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; n.innerHTML = b.words.slice(0, mid).join(' '); if (fits()) lo = mid; else hi = mid - 1 }
        // 한두 줄만 남거나 넘어가지 않게 한다
        if (b.words.length - lo < 5) lo = b.words.length - 6
        n.innerHTML = b.words.slice(0, Math.max(1, lo)).join(' ')
        // 마지막 줄에 한 낱말만 서면 그 낱말도 다음 쪽으로 넘긴다
        const tall = n.offsetHeight
        if (lo > 6) { n.innerHTML = b.words.slice(0, lo - 1).join(' '); if (n.offsetHeight < tall) lo--; else n.innerHTML = b.words.slice(0, lo).join(' ') }
        if (lo < 5 || (got.length && n.offsetHeight < parseFloat(getComputedStyle(n).lineHeight) * 1.6)) { n.remove(); break }
        n.classList.add('cut'); got.push(n); b.words = b.words.slice(lo); break
      }
      pg.remove(); if (!got.length) break
      out.push(got)
    }
    pages = out
  }
  const quote = (first = true) => { const q = el('blockquote', first ? { tabindex: -1, 'data-focus': true } : null); q.innerHTML = story.quote; return q }
  const full = pg => { const t = $('.txt', pg); return t.scrollHeight > t.clientHeight + 1 }
  const copyOf = list => list.map(n => n.cloneNode(true))
  const backTo = () => (chosen.length ? { label: T.back_three, go: () => go({ name: 'three' }, -1) } : { label: T.start, go: () => go({ name: 'ask', i: 0 }, -1) })
  const run = dark => el(`button.btn${dark ? '.dark' : ''}`, { type: 'button', onclick: () => open.board(story.go) }, T.end)
  /** 넓은 화면에서 넘기는 횟수와 좁은 화면에서 넘기는 쪽 수 */
  const last = () => (wide.matches ? Math.floor(pages.length / 2) : pages.length)

  /* ---------- 지금 보일 것 ---------- */
  function view() {
    const w = wide.matches, { name, i = 0, p = 0 } = at
    if (name === 'title') return { say: title, do: w && fix(at.n, !lit), panel: startPanel }
    if (w && name === 'ask' && !i) return { say: title, do: ask(0, 'do') }
    if (name === 'ask') {
      if (!w) return { say: ask(i, 'say'), panel: () => [i ? el('p', null, heard(i).back) : el('p', null, T.start_line), el('button.txtb', { type: 'button', onclick: () => go(i ? { name, i: i - 1 } : { name: 'title', n: 0 }, -1) }, T.prev)] }
      const h = heard(i)
      return { say: page('say', '.heard', el('p.step', null, h.said), el('p.reply', null, h.back), el('div.ctl', null, ctl(T.prev, () => go({ name, i: i - 1 }, -1), true))), do: ask(i, 'do') }
    }
    if (name === 'three') {
      const list = el('div.three', { role: 'group', 'aria-label': T.three }, chosen.map(x => el('button', { type: 'button', onclick: () => { read(x.id); go({ name: 'read', p: 0 }, 1) } }, el('small', null, live.why[x.area]), el('b', null, document.getElementById(`t${x.id}`).dataset.gain))))
      const again = () => { ans = {}; chosen = []; go({ name: 'ask', i: 0 }, -1) }
      if (!w) return { say: page('say', '', list), panel: () => [head('p', T.three, '.pull-l'), el('p', null, T.three_line), el('button.txtb', { type: 'button', onclick: again }, T.again)] }
      return { say: page('say', '.heard', head('h2', T.three), el('p.rest', null, T.three_line), el('div.ctl', null, ctl(T.again, again, true))), do: page('do', '', list) }
    }
    // 읽기
    const b = backTo(), prev = () => go({ name, p: p - 1 }, -1), forth = () => go({ name, p: p + 1 }, 1), end = p >= last()
    if (!w) {
      if (end) return { say: ready(sheet('say', [quote(), el('p.rest', null, T.end_line)])), panel: () => [run(), el('button.txtb', { type: 'button', onclick: b.go }, b.label)] }
      return { say: ready(sheet('say', copyOf(pages[p]))), panel: () => [el('div.two', null, el('button.btn.line', { type: 'button', onclick: p ? prev : b.go }, T.prev), el('button.btn', { type: 'button', onclick: forth }, T.next)), el('p.hint', null, `${p + 1} / ${pages.length + 1}`)] }
    }
    const left = pages[p * 2], right = pages[p * 2 + 1], foot = () => (p ? ctl(T.prev, prev, true) : ctl(b.label, b.go, true))
    const close = q => ready(sheet('do', [q, el('p.rest', { tabindex: -1 }, T.end_line), run(true), el('button.again', { type: 'button', onclick: b.go }, b.label)]))
    const v = { say: ready(left ? sheet('say', copyOf(left), foot()) : sheet('say', [quote()], foot(), '.last')), do: right ? ready(sheet('do', copyOf(right), ctl(T.next, forth))) : close(left && quote()) }
    // 낮은 창에서는 인용문 아래로 단추까지 몽글 위에 서지 못한다. 그때는 인용문을 글이 끝난 왼쪽 쪽에 두고, 거기도 좁으면 뺀다
    if (left && !right && full(v.do)) {
      v.do.remove(); v.do = close()
      const both = ready(sheet('say', [...copyOf(left), quote(false)], foot())); if (full(both)) both.remove(); else { v.say.remove(); v.say = both }
    }
    return v
  }

  /* ---------- 만지는 자리(좁은 화면) ---------- */
  function startPanel() {
    // 고친 곳을 모두 한 칸에 겹쳐 두어 다음 것을 보아도 아래가 밀리지 않는다. 예전 방법은 그대로 있고, 손잡이가 있던 자리에 지금 방법이 나온다(page.css)
    const all = fixes.map(html => { const d = el('div.fix'); d.innerHTML = html; return d }), show = n => all.forEach((d, k) => d.toggleAttribute('data-on', k === n)); show(at.n)
    if (!lit) all[at.n].append(el('div.before', null, el('p.pull-l', null, `${T.pull_side[0]} `, el('b', null, T.pull_side[1])), el('div.rail', null, side.node)))
    const more = all.length > 1 && el('button.btn.line', { type: 'button', onclick: () => { at.n = nextFix(); show(at.n) } }, T.next_fix)
    return [el('div.fixes', { 'aria-live': 'polite' }, all), el('div.two', null, more, el('button.btn', { type: 'button', 'data-focus': true, onclick: () => go({ name: 'ask', i: 0 }, 1) }, T.start))]
  }

  /* ---------- 넘기기 ---------- */
  function put(side, pg) {
    if (!pg || cur[side] === pg) return
    pg.classList.remove('probe')
    if (pg === title) { title.hidden = false; cur.say.remove() } else if (cur[side] === title) { title.hidden = true; title.after(pg) } else cur[side].replaceWith(pg)
    cur[side] = pg
    if (side === 'do') pg.inert = !lit
  }
  const ghost = pg => { const c = pg.cloneNode(true); c.hidden = false; c.classList.remove('probe'); c.inert = true; c.setAttribute('aria-hidden', 'true'); [c, ...$$('[id]', c)].forEach(n => n.removeAttribute('id')); return c }
  /** quiet는 저절로 넘어갈 때다. 초점을 옮기지 않고 누름도 막지 않는다 */
  function go(to, dir, quiet) {
    finish?.()
    // 읽던 쪽을 잇달아 넘기는 것은 받는다
    if (dir && !quiet && !(at.name === 'read' && to.name === 'read' && to.p < last())) calm = performance.now() + 400
    const before = { ...cur }; at = to
    const v = view(), focus = () => { const f = $('[data-focus]', wide.matches && v.do && (at.name === 'ask' || at.name === 'title') ? cur.do : cur.say) || $('[data-focus]', panel) || $('.txt', cur.say); if (f && !f.hasAttribute('tabindex')) f.tabIndex = -1; f?.focus({ preventScroll: true }) }
    if (v.panel) panel.replaceChildren(...v.panel())
    const all = () => { put('say', v.say); put('do', v.do); $$('.probe', world).forEach(n => n.remove()); if (dir && !quiet) focus() }
    if (!dir || still.matches) return all()
    stage()?.pop(.55 * dir)

    const g = S(), w = wide.matches, sides = [el('div.f'), el('div.b')], leaf = el('div.leaf', null, sides), dark = [el('i.sh'), el('i.sh')], casts = [el('div.cast'), el('div.cast.l')]
    place(leaf, g.right); place(casts[0], g.right); place(casts[1], [533, 124, 460, 686])
    sides[0].style.backgroundImage = `url("${live.shots[g.front]}")`; sides[1].style.backgroundImage = `url("${live.shots[g.back]}")`
    over.style.maskImage = over.style.webkitMaskImage = `url("${live.shots[g.mask]}")`
    // 종이의 앞면은 오른쪽 쪽, 뒷면은 왼쪽 쪽이다. 뒤로 넘길 때는 같은 종이가 거꾸로 돌아온다
    const front = dir > 0 ? (w ? before.do : before.say) : (w ? v.do : v.say), rear = w && (dir > 0 ? v.say : before.say)
    const f = ghost(front); place(f, w ? [0, 0, 467, 682] : g.left); sides[0].append(f, dark[0])
    if (rear) { const r = ghost(rear); place(r, g.left); sides[1].append(r) }
    sides[1].append(dark[1]); over.replaceChildren(...(w ? casts : casts.slice(0, 1)), leaf)
    if (w) put(dir > 0 ? 'do' : 'say', dir > 0 ? v.do : v.say); else if (dir > 0) put('say', v.say)

    const how = { duration: g.ms, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both', direction: dir > 0 ? 'normal' : 'reverse' }
    const move = leaf.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], how)
    dark[0].animate([{ opacity: 0 }, { opacity: .75, offset: .5 }, { opacity: .75 }], how); dark[1].animate([{ opacity: .7 }, { opacity: .7, offset: .5 }, { opacity: 0 }], how)
    casts[0].animate([{ opacity: 0 }, { opacity: .8, offset: .12 }, { opacity: 0, offset: .6 }, { opacity: 0 }], how); casts[1].animate([{ opacity: 0 }, { opacity: 0, offset: .42 }, { opacity: .8, offset: .8 }, { opacity: 0 }], how)
    finish = () => { finish = null; move.onfinish = null; all(); over.replaceChildren() }
    move.onfinish = () => finish?.()
  }

  /* ---------- 불 ---------- */
  const pull = (words, flat) => lever({ label: words.join(' '), flat, onmove: (v, soft) => { clearTimeout(wait); scene.to(v, soft ? 900 : 0) }, ondone: v => { if (v === 1) on(true); else idle() } })
  const up = pull(T.pull_up, false), side = pull(T.pull_side, true)
  // 손으로 켰을 때만 잠깐 누름을 받지 않는다. 저절로 켜졌거나 처음부터 켜진 화면의 첫 누름은 보고 누른 것이다
  function on(hand, turn = hand) {
    if (lit) return
    lit = true; clearTimeout(wait); off(); if (hand) calm = performance.now() + 400
    const key = [up, side].some(l => l.node === document.activeElement && !l.node.classList.contains('touch'))
    sec.classList.add('lit'); cur.do.inert = false; stage()?.blink()
    // 넓은 화면에서는 예전 방법이 적힌 쪽이 넘어가고 지금 방법이 적힌 쪽이 나온다. 저절로 켜질 때는 불이 다 밝아진 뒤에 넘긴다
    if (at.name === 'title' && wide.matches && turn) setTimeout(() => { if (at.name === 'title') go({ ...at }, 1, !key) }, hand ? 40 : 640)
    else { stage()?.pop(1); if (wide.matches) go(at, 0); if (key) $('[data-focus]', wide.matches ? cur.do : panel)?.focus({ preventScroll: true }) }
    for (const n of [S().front, S().back, S().mask]) new Image().src = live.shots[n]
  }
  // 6초쯤 손대지 않으면 스스로 켜진다. 내려가기 시작하거나 키보드로 움직이면 바로 켠다
  const auto = () => { if (!lit) { const v = wide.matches ? up : side; if (!v.node.classList.contains('held')) { v.put(1, true); on(false, true) } } }
  const idle = () => { clearTimeout(wait); wait = setTimeout(auto, 6000) }
  const early = e => { if (e.type === 'scroll' ? scrollY > 40 : ![up.node, side.node].includes(e.target)) auto() }
  const off = () => { removeEventListener('scroll', early); removeEventListener('keydown', early) }

  $('[data-lever]', sec).append(up.node); [up, side].forEach(l => l.node.classList.add('call'))
  go(at, 0)
  if (still.matches || location.hash.length > 1 || scrollY > 40) { scene.to(1, 0); on() } else { addEventListener('scroll', early, { passive: true }); addEventListener('keydown', early); idle() }

  // 두 번 누르는 버릇이 있는 손끝이, 막 바뀐 자리의 답이나 단추를 보지 못한 채 고르지 않게 한다
  sec.addEventListener('click', e => { if (performance.now() < calm && e.target.closest('.pg,.panel')) { e.preventDefault(); e.stopPropagation() } }, true)

  /* ---------- 옆으로 밀어 넘기기, 화살표 키, 창 크기 ---------- */
  const flip = d => { if (at.name === 'read' && (d > 0 ? at.p < last() : at.p > 0)) { go({ ...at, p: at.p + d }, d); return true } return false }
  let touch = null
  photo.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true })
  photo.addEventListener('touchend', e => { if (!touch || (window.visualViewport?.scale || 1) > 1.05) return; const x = e.changedTouches[0].clientX - touch[0], y = e.changedTouches[0].clientY - touch[1]; if (Math.abs(x) > 48 && Math.abs(y) < 44) flip(x < 0 ? 1 : -1) }, { passive: true })
  sec.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && !e.target.closest('.lever') && flip(d)) e.preventDefault() })
  let size = photo.clientWidth, later = 0
  const again = () => {
    if (photo.clientWidth === size && was === wide.matches) return
    size = photo.clientWidth; finish?.()
    const far = pages.length ? (at.p || 0) / Math.max(1, was ? Math.floor(pages.length / 2) : pages.length) : 0; was = wide.matches
    if (at.name === 'read') { cutPages(); at.p = Math.round(far * last()) }
    go(at, 0)
  }
  new ResizeObserver(() => { clearTimeout(later); later = setTimeout(again, 120) }).observe(photo)
  document.fonts?.ready.then(() => { size = 0; again() })

  const now = () => { if (!lit) { scene.to(1, 0); on() } }
  return {
    read(id) { now(); read(id); go({ name: 'read', p: 0 }, 1) },
    /** 차례에서 「내게 맞는 이야기」를 고르면 물음 셋이 처음부터 열린다 */
    ask() { now(); ans = {}; chosen = []; go({ name: 'ask', i: 0 }, 1) },
    get lit() { return lit },
  }
}
