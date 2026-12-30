// 손잡이. 0(맨 아래나 왼쪽)부터 1(맨 위나 오른쪽)까지. flat이면 옆으로 민다. stay면 놓은 자리에 머문다
const TOP = .118, LOW = .884, RUN = LOW - TOP                 // 쥐는 것이 다니는 길(판 길이의 몫)
// 눕힌 판은 양 끝(CAP)을 두고 가운데만 늘인다. 홈은 바깥 끝에서 EDGE만큼 들어온 데서 시작한다. CAP은 page.css의 .lever.flat 테두리 폭과 같다
const CAP = 44, EDGE = 33
export function lever({ label, flat = false, stay = false, value = 0, say, onmove, ondone }) {
  const box = document.createElement('div'), grip = document.createElement('i'); box.className = `lever${flat ? ' flat' : ''}`; grip.className = 'grip'; box.append(grip)
  for (const [k, v] of Object.entries({ tabindex: 0, role: 'slider', 'aria-orientation': flat ? 'horizontal' : 'vertical', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 })) box.setAttribute(k, v)
  let v = value, hold = null, off = false
  const draw = () => { grip.style.top = flat ? `calc((100% + ${2 * (CAP - EDGE)}px) * ${1 - v} - ${CAP - EDGE}px)` : `${(LOW - RUN * v) * 100}%`; box.setAttribute('aria-valuenow', Math.round(v * 100)); if (say) box.setAttribute('aria-valuetext', say(v)) }
  function put(n, soft) { v = Math.max(0, Math.min(1, n)); box.classList.toggle('soft', !!soft); draw(); onmove?.(v, !!soft) }
  const end = n => { put(n, true); ondone?.(n) }
  const spot = e => { const r = box.getBoundingClientRect(); return flat ? (e.clientX - r.left - EDGE) / (r.width - 2 * EDGE) : (r.top + r.height * LOW - e.clientY) / (r.height * RUN) }
  box.addEventListener('pointerdown', e => { if (off || e.button) return; hold = { v, far: 0, to: spot(e), from: v }; box.setPointerCapture(e.pointerId); box.classList.add('held', 'touch'); e.preventDefault(); box.focus({ preventScroll: true }) })
  box.addEventListener('pointermove', e => { if (!hold) return; const d = spot(e) - hold.to; hold.far = Math.max(hold.far, Math.abs(d)); put(hold.v + d); if (!stay && ((v > .97 && hold.from < .5) || (v < .03 && hold.from > .5))) up() })
  function up() {
    if (!hold) return; const h = hold; hold = null; box.classList.remove('held')
    if (stay) return h.far < .03 ? end(Math.max(0, Math.min(1, h.to))) : ondone?.(v)
    end(h.far < .03 ? (h.from < .5 ? 1 : 0) : h.from < .5 ? +(v > .4) : +(v > .6))
  }
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', () => { if (hold) { const h = hold; hold = null; box.classList.remove('held'); stay || put(h.from, true) } })
  box.addEventListener('keydown', e => {
    if (off) return; box.classList.remove('touch')
    const step = { ArrowUp: .2, ArrowRight: .2, ArrowDown: -.2, ArrowLeft: -.2 }[e.key], jump = { Home: 0, End: 1, Enter: +(v < .5), ' ': +(v < .5) }[e.key]
    if (step === undefined && jump === undefined) return
    e.preventDefault(); const n = jump ?? Math.max(0, Math.min(1, Math.round((v + step) * 10) / 10)); if (n === 0 || n === 1 || stay) end(n); else put(n, true)
  })
  draw()
  return { node: box, put, get v() { return v }, set off(x) { off = x } }
}
