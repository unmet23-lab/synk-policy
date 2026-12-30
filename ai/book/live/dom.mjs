// 살아 있는 화면들이 함께 쓰는 작은 것들
export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const still = matchMedia('(prefers-reduced-motion:reduce)')
/** 넓은 화면의 조건. page.css, page.mjs의 WIDE와 같아야 한다 */
export const wide = matchMedia('(min-width:1000px) and (min-aspect-ratio:11/10)')
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))

// 따옴표나 괄호, 점 뒤에서 줄이 갈라질 수 있는 낱말은 한 덩이로 묶는다(page.mjs의 keepWords와 같은 까닭)
const SPLITS = /[([{‘“「『"']\S|[)\]}’”」』"'%][가-힣.,!?]|[.,!?…][)\]}’”」』"']|\.[A-Za-z0-9]|[A-Za-z0-9]-[A-Za-z0-9]/
function words(text) {
  if (!text.split(/\s+/).some(w => SPLITS.test(w))) return document.createTextNode(text)
  const out = document.createDocumentFragment()
  for (const w of text.split(/(\s+)/)) {
    if (!SPLITS.test(w) || w.length > 16) { out.append(w); continue }
    const k = document.createElement('keep-word'); k.textContent = w; out.append(k)
  }
  return out
}
/** el('p.lead', { id: 'a', onclick: f }, '글', 다른 요소) */
export function el(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.'), n = document.createElement(tag)
  if (cls.length) n.className = cls.join(' ')
  for (const [k, v] of Object.entries(props || {})) {
    if (typeof v === 'function') n.addEventListener(k.slice(2), v)
    else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : v)
  }
  n.append(...kids.flat().filter(x => x || x === 0).map(x => (typeof x === 'string' ? words(x) : x)))
  return n
}
export function icon() { const b = document.createElement('i'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5"/></svg>'; return b.firstChild }

/** 처음 값에서 끝 값까지 부드럽게 옮긴다. 돌려준 함수를 부르면 그 자리에서 멈춘다 */
export function glide(from, to, ms, step) {
  if (!ms || still.matches || from === to) { step(to); return () => {} }
  let id = 0, t0 = 0
  const run = t => { t0 ||= t; const k = clamp((t - t0) / ms), e = 1 - (1 - k) ** 3; step(from + (to - from) * e); id = k < 1 ? requestAnimationFrame(run) : 0 }
  id = requestAnimationFrame(run)
  return () => { if (id) cancelAnimationFrame(id); id = 0 }
}

/** 줄지어 있는 고르기 단추: 누르기, 좌우와 위아래 키, 처음과 끝 키 */
export function tabs(list, pick) {
  const go = i => { list.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1 }); pick(i) }
  list.forEach((b, i) => {
    b.addEventListener('click', () => go(i))
    b.addEventListener('keydown', e => {
      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key]
      if (to === undefined) return
      e.preventDefault(); const n = (to + list.length) % list.length; go(n); list[n].focus()
    })
  })
  return go
}

/** 글을 복사한다. 2초 안에 답이 없거나 막힌 브라우저에서는 그 글만 든 칸을 from 자리에 모두 골라 놓아 직접 복사하게 하고 false를 준다. name은 그 칸의 이름이다.
 *  기다리는 사이에 글이 바뀌었으면(same이 거짓) 앞 글을 내밀지 않고 null을 준다 */
export async function copy(text, from, name, same = () => true) {
  let timer, late = false
  try {
    const ask = navigator.clipboard?.writeText?.(text)
    if (ask && await Promise.race([ask.then(() => true), new Promise(r => { timer = setTimeout(() => { late = true; r(false) }, 2000) })])) return same() || null
  } catch { /* 아래에서 다른 길로 복사한다 */ } finally { clearTimeout(timer) }
  if (!same()) return null
  if (late) { byHand(text, from, name); return false }
  const box = el('textarea', { 'aria-hidden': 'true', tabindex: -1, readonly: true, style: 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px' }), was = document.activeElement
  box.value = text; document.body.append(box); box.select(); box.setSelectionRange(0, text.length)
  let ok = false; try { ok = document.execCommand('copy') === true } catch { /* 직접 고르게 한다 */ }
  box.remove(); was?.focus?.({ preventScroll: true }); if (!ok) byHand(text, from, name)
  return ok
}
// 화면의 글을 고르면 단추 글과 가려 둔 이름까지 함께 골라진다. 다른 데를 누르면 이 칸을 걷고 화면의 글로 돌아간다
function byHand(text, from, name) {
  if (!from) return
  from.parentElement.querySelector('.by-hand')?.remove(); from.classList.remove('swapped')
  const box = el('textarea.by-hand', { readonly: true, 'aria-label': name }), tall = Math.min(from.offsetHeight, from.parentElement.clientHeight, innerHeight * .6)
  box.value = text; box.style.height = `${Math.max(96, tall)}px`; from.classList.add('swapped'); from.after(box)
  box.focus({ preventScroll: true }); box.setSelectionRange(0, text.length); box.scrollTop = 0
  // 누른 단추가 글보다 아래에 있으면 고른 글이 머리줄 위로 벗어나 있다
  const at = box.getBoundingClientRect(); if (at.top < 72 || at.bottom > innerHeight) box.scrollIntoView({ behavior: 'instant' })
  // 다른 앱에 다녀오는 동안에는 그대로 둔다
  box.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== box) { box.remove(); from.classList.remove('swapped') } }))
}
