// 콘크리트의 알갱이, 빗물이 흘러내린 자국, 오래된 얼룩. 건물과 갑판이 이 한 장을 여러 크기로 겹쳐 쓴다.
import * as THREE from '../three.module.js'
function cloud(n, fx, fy, octaves, seed) { // 네 변이 이어 붙는 구름무늬. 평균 .5로 고른다
  const o = new Float32Array(n*n); let s = seed, amp = 1; const rnd = () => (s = s*16807%2147483647)/2147483647
  for (let k = 0; k < octaves; k++, amp *= .56) {
    const w = fx << k, h = fy << k, g = Float32Array.from({length: w*h}, rnd), X = Float32Array.from({length: n}, (_, x) => x/n*w), I = X.map(Math.floor), F = X.map((v, i) => { const f = v-I[i]; return f*f*(3-2*f) })
    for (let y = 0; y < n; y++) { const v = y/n*h, j = Math.floor(v), f = v-j, e = f*f*(3-2*f), a = j*w, b = (j+1)%h*w; for (let x = 0; x < n; x++) { const i = I[x], l = (i+1)%w, t = F[x], p = g[a+i]+(g[a+l]-g[a+i])*t, q = g[b+i]+(g[b+l]-g[b+i])*t; o[y*n+x] += (p+(q-p)*e)*amp } }
  }
  let m = 0, d = 0; for (const v of o) m += v; m /= n*n; for (const v of o) d += (v-m)**2; d = Math.sqrt(d/n/n); return o.map(v => .5+(v-m)/d*.19)
}
let made = null
export function grit(n = 512) { // 빨강과 초록은 알갱이의 기울기, 파랑은 위에서 아래로 흐른 자국, 투명은 얼룩
  if (made) return made
  const a = cloud(n, 28, 28, 4, 3), b = cloud(n, 52, 3, 4, 5), c = cloud(n, 5, 5, 6, 7), d = new Uint8Array(n*n*4), put = v => Math.max(0, Math.min(255, v*255))
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y*n+x; d[i*4] = put(.5+(a[y*n+(x+n-1)%n]-a[y*n+(x+1)%n])*1.6); d[i*4+1] = put(.5+(a[(y+n-1)%n*n+x]-a[(y+1)%n*n+x])*1.6); d[i*4+2] = put(b[i]); d[i*4+3] = put(c[i]) }
  made = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); Object.assign(made, {wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true}); return made
}
