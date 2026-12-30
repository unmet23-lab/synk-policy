// 휴대폰. 같은 견적 화면의 고치기 전과 뒤를 겹쳐 두고, 손잡이를 밀면 고친 화면이 왼쪽부터 드러난다. 두 화면 모두 눌리는 진짜 화면이다
import { $, $$ } from './dom.mjs?v=3f1069e868'
import { lever } from './lever.mjs?v=5f62d04038'

const INNER = 300                                              // 안쪽 화면의 너비. 휴대폰 사진에 맞춰 줄여 보인다
export function phone({ scene, live, stage }) {
  const T = live.made, sec = scene.node, screen = $('[data-screen]', sec), rows = $$('[data-flaws] li', sec), ends = $$('.ends span', sec)
  const fit = () => { screen.style.setProperty('--z', screen.clientWidth / INNER) }
  new ResizeObserver(fit).observe(screen); fit()
  let fixed = 0, wipe = null, frames = []
  function show(v) {
    screen.style.setProperty('--v', v); screen.style.setProperty('--edge', v > .01 && v < .99 ? 1 : 0); screen.toggleAttribute('data-now', v >= .5)
    wipe?.style.setProperty('--v', v); frames.forEach((f, i) => { f.tabIndex = i === +(v >= .5) ? 0 : -1 })
  }
  function move(v) {
    pull.node.classList.remove('call'); show(v)
    let n = 0; rows.forEach((r, i) => { const on = v > (i + .6) / (rows.length + .4); r.toggleAttribute('data-on', on); n += on })
    ends[0].toggleAttribute('data-on', v < .5); ends[1].toggleAttribute('data-on', v >= .5)
    if (n > fixed) stage()?.pop(.35); fixed = n
  }
  const pull = lever({ label: T.lever, flat: true, stay: true, say: v => (v < .5 ? T.from : T.to), onmove: move })
  $('[data-lever]', sec).append(pull.node); move(0); pull.node.classList.add('call')
  // 두 화면은 이 장면이 가까워지면 심는다. 첫 화면이 뜨는 동안에는 돌지 않는다
  new IntersectionObserver((seen, io) => {
    if (!seen.some(e => e.isIntersecting)) return
    io.disconnect(); screen.innerHTML = $('noscript', screen).textContent; wipe = $('.wipe', screen); frames = $$('iframe', screen); show(pull.v)
  }, { rootMargin: '150% 0px' }).observe(sec)
  return { enter() {} }
}
