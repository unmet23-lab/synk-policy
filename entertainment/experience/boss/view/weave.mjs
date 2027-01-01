// 가까이에서만 보이는 결. 거인의 옷에서는 뜨개코 하나가 어른 키만 하고, 손등에서는 살갗의 잔금이 밭고랑만 하다.
import * as THREE from '../three.module.js'
const wrap = (v, n) => ((v%n)+n)%n
function slope(H, n, k) { const o = new Float32Array(n*n*2); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { o[(y*n+x)*2] = (H[y*n+wrap(x-1, n)]-H[y*n+wrap(x+1, n)])*k; o[(y*n+x)*2+1] = (H[wrap(y-1, n)*n+x]-H[wrap(y+1, n)*n+x])*k } return o }
let made = null
export function weave(n = 256) { // 빨강과 초록은 뜨개코, 파랑과 투명은 살갗
  if (made) return made
  const knit = new Float32Array(n*n), skin = new Float32Array(n*n), W = 8, R = 10, C = 13, hash = (a, b) => { const v = Math.sin(a*127.1+b*311.7)*43758.5453; return v-Math.floor(v) }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x/n*W, v = y/n*R, fu = u-Math.floor(u); let h = 0
    for (let r = -1; r <= 1; r++) for (const s of [-1, 1]) { // V 꼴로 벌어진 두 가닥이 줄마다 위의 코를 덮는다
      const t = Math.min(1.25, Math.max(-.15, v-Math.floor(v)-r)), cx = .5+s*(.09+.27*t), d = Math.hypot((fu-cx)*.93, (v-Math.floor(v)-r-t)*.8)/.2; if (d < 1) h = Math.max(h, Math.sqrt(1-d*d)*(.72+.28*Math.sin(Math.max(0, Math.min(1, t))*Math.PI))+.1*Math.sin((t*5+(fu-cx)*9)*3.1)*(1-d))
    }
    knit[y*n+x] = h*.42+.58*Math.sqrt(Math.max(0, 1-((Math.abs(fu-.5)-.25)/.27)**2)) // 멀리서는 점이 아니라 세로로 흐르는 골로 읽힌다
    const px = x/n*C, py = y/n*C; let a = 9, b = 9
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = Math.floor(px)+i, cy = Math.floor(py)+j, k = wrap(cx, C), l = wrap(cy, C), d = Math.hypot(cx+.15+.7*hash(k, l)-px, cy+.15+.7*hash(l+31, k)-py); if (d < a) { b = a; a = d } else if (d < b) b = d }
    skin[y*n+x] = Math.min(1, (b-a)*3.2)
  }
  const A = slope(knit, n, 1.5), B = slope(skin, n, 1.3), d = new Uint8Array(n*n*4); for (let i = 0; i < n*n; i++) { const q = [A[i*2], A[i*2+1], B[i*2], B[i*2+1]]; for (let k = 0; k < 4; k++) d[i*4+k] = Math.max(0, Math.min(255, 127.5+q[k]*127.5)) }
  made = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); Object.assign(made, {wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true}); return made
}
