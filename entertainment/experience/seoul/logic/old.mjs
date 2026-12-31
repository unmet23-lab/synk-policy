// 구형 사파리(iOS 15.0~15.3)에 없는 함수들을 첫 모듈에서 먼저 채운다.
const give = (T, name, value) => { if (T?.prototype && !T.prototype[name]) Object.defineProperty(T.prototype, name, {value, writable: true, configurable: true}) }
const Typed = Object.getPrototypeOf(Int8Array)
const at = function at(n) { const i = Math.trunc(n) || 0; return this[i < 0 ? this.length+i : i] }
for (const T of [Array, String, Typed]) give(T, 'at', at)
const findLastIndex = function findLastIndex(fn, self) { for (let i = this.length-1; i >= 0; i--) if (fn.call(self, this[i], i, this)) return i; return -1 }
const findLast = function findLast(fn, self) { const i = findLastIndex.call(this, fn, self); return i < 0 ? undefined : this[i] }
for (const T of [Array, Typed]) { give(T, 'findLastIndex', findLastIndex); give(T, 'findLast', findLast) }
if (!Object.hasOwn) Object.defineProperty(Object, 'hasOwn', {value: (o, k) => Object.prototype.hasOwnProperty.call(Object(o), k), writable: true, configurable: true})
if (typeof AbortSignal === 'function' && typeof AbortSignal.timeout !== 'function') {
  Object.defineProperty(AbortSignal, 'timeout', {
    value: function timeout(ms) {
      const c = new AbortController()
      const Err = typeof DOMException === 'function' ? DOMException : Error
      setTimeout(() => c.abort(new Err('The operation timed out.', 'TimeoutError')), ms)
      return c.signal
    },
    writable: true,
    configurable: true,
  })
}
export const roundRectPath = function roundRect(x, y, w, h, radii = 0) {
  if (w < 0) { x += w; w = -w }
  if (h < 0) { y += h; h = -h }
  const list = Array.isArray(radii) ? radii : [radii]
  const raw = list.map(v => Math.max(0, Number(typeof v === 'object' && v ? v.x ?? v.r ?? 0 : v) || 0))
  const [tl, tr, br, bl] = raw.length === 1 ? [raw[0], raw[0], raw[0], raw[0]]
    : raw.length === 2 ? [raw[0], raw[1], raw[0], raw[1]]
    : raw.length === 3 ? [raw[0], raw[1], raw[2], raw[1]]
    : [raw[0] || 0, raw[1] || 0, raw[2] || 0, raw[3] || 0]
  const scale = Math.min(1, w/((tl+tr) || 1), h/((tr+br) || 1), w/((br+bl) || 1), h/((bl+tl) || 1))
  const r0 = tl*scale, r1 = tr*scale, r2 = br*scale, r3 = bl*scale
  this.moveTo(x+r0, y)
  this.arcTo(x+w, y, x+w, y+h, r1)
  this.arcTo(x+w, y+h, x, y+h, r2)
  this.arcTo(x, y+h, x, y, r3)
  this.arcTo(x, y, x+w, y, r0)
  this.closePath()
}
if (typeof CanvasRenderingContext2D === 'function') give(CanvasRenderingContext2D, 'roundRect', roundRectPath)
if (typeof Path2D === 'function') give(Path2D, 'roundRect', roundRectPath)
