// 잔물결 한 장. 바람이 물에 남기는 물결의 세기(필립스 분포)를 뒤집어 풀어 사방으로 이어 붙는 결을 만든다. 넷을 겹쳐 흘리면 되풀이가 보이지 않는다.
import * as THREE from '../three.module.js'
function flip(re, im, n) { // 줄 하나의 푸리에 역변환
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = 2*Math.PI/len, half = len >> 1
    for (let k = 0; k < half; k++) { const c = Math.cos(a*k), s = Math.sin(a*k); for (let i = k; i < n; i += len) { const j = i+half, x = re[j]*c-im[j]*s, y = re[j]*s+im[j]*c; re[j] = re[i]-x; im[j] = im[i]-y; re[i] += x; im[i] += y } }
  }
}
let made = null
export function ripple(n = 256) { // 빨강과 초록은 기울기, 파랑은 높이
  if (made) return made
  let seed = 11; const rnd = () => (seed = seed*16807%2147483647)/2147483647, bell = () => Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.2832*rnd())
  const re = new Float32Array(n*n), im = new Float32Array(n*n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const kx = x < n/2 ? x : x-n, ky = y < n/2 ? y : y-n, k = Math.hypot(kx, ky); if (k < 1.5 || k > n*.32) continue
    const way = (kx*.86+ky*.5)/k, p = Math.exp(-1/(k*.11)**2)/k**2*(.34+.66*way*way)*Math.exp(-((k/n*4.2)**2)); re[y*n+x] = bell()*p; im[y*n+x] = bell()*p
  }
  const r = new Float32Array(n), q = new Float32Array(n)
  for (let y = 0; y < n; y++) { r.set(re.subarray(y*n, y*n+n)); q.set(im.subarray(y*n, y*n+n)); flip(r, q, n); re.set(r, y*n); im.set(q, y*n) }
  for (let x = 0; x < n; x++) { for (let y = 0; y < n; y++) { r[y] = re[y*n+x]; q[y] = im[y*n+x] } flip(r, q, n); for (let y = 0; y < n; y++) re[y*n+x] = r[y] }
  const sx = new Float32Array(n*n), sy = new Float32Array(n*n); let rms = 0, high = 0
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y*n+x; sx[i] = re[y*n+(x+1)%n]-re[y*n+(x+n-1)%n]; sy[i] = re[(y+1)%n*n+x]-re[(y+n-1)%n*n+x]; rms += sx[i]**2+sy[i]**2; high += re[i]**2 }
  rms = Math.sqrt(rms/n/n/2); high = Math.sqrt(high/n/n); const d = new Uint8Array(n*n*4), put = v => Math.max(0, Math.min(255, 127.5+v*127.5))
  for (let i = 0; i < n*n; i++) { d[i*4] = put(sx[i]/rms*.27); d[i*4+1] = put(sy[i]/rms*.27); d[i*4+2] = put(re[i]/high*.3); d[i*4+3] = 255 }
  made = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); Object.assign(made, {wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true}); return made
}
