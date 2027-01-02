// 곳의 이름과 닿는 시각. 고른 곳 위에만 작게 선다. 헤드셋에서는 그 자리에 서서 손님 쪽을 보고, 화면으로 볼 때는 화면에 반듯하게 붙는다.
import * as THREE from '../three.module.js'
const roundBox = (c, x, y, w, h, r) => { const k = Math.min(r, w/2, h/2); c.beginPath(); c.moveTo(x+k, y); c.arcTo(x+w, y, x+w, y+h, k); c.arcTo(x+w, y+h, x, y+h, k); c.arcTo(x, y+h, x, y, k); c.arcTo(x, y, x+w, y, k); c.closePath() }
export class Label {
  constructor(wide = .34) { this.canvas = globalThis.document ? Object.assign(document.createElement('canvas'), {width: 1024, height: 256}) : null; this.tex = this.canvas ? new THREE.CanvasTexture(this.canvas) : new THREE.Texture(); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide/4), new THREE.MeshBasicMaterial({map: this.tex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false})); this.mesh.renderOrder = 12; this.on = 0; this.key = ''; this.wide = 1; this.hush = 0; this.box = null }
  write(name, time, dark = false) {
    const key = name+time; if (key === this.key || !this.canvas) return; this.key = key; const c = this.canvas.getContext('2d'), W = 1024, H = 256; c.clearRect(0, 0, W, H); c.textBaseline = 'middle'
    const wide = (t, size, w = 600) => { c.font = `${w} ${size}px SUIT, sans-serif`; return c.measureText(t).width }, b = time ? wide(time, 60, 400) : 0, room = W-140-(b ? 30+b : 0); let lines = [name], size = 82; const most = () => Math.max(...lines.map(t => wide(t, size)))
    while (most() > room && size > 54) size -= 4
    if (most() > room) { const at = [...name.matchAll(/ /g)].map(m => m.index).sort((p, q) => Math.abs(p-name.length/2)-Math.abs(q-name.length/2))[0]; if (at) lines = [name.slice(0, at), name.slice(at+1)]; size = 58; while (most() > room && size > 16) size -= 2 }
    const a = most(), x = (W-a-(b ? 30+b : 0))/2, tall = lines.length > 1 ? 172 : 140; this.wide = (W-2*x+92)/W; c.fillStyle = 'rgba(12,12,13,.80)'; roundBox(c, x-46, 128-tall/2, W-2*x+92, tall, 22); c.fill(); c.fillStyle = '#fff'; c.font = `600 ${size}px SUIT, sans-serif`; lines.forEach((t, i) => c.fillText(t, x, 131+(i-(lines.length-1)/2)*size*1.18))
    if (time) { c.fillStyle = '#ffcf87'; c.font = '400 60px SUIT, sans-serif'; c.fillText(time, x+a+30, 132) } this.tex.needsUpdate = true
  }
  // 화면에서 반듯하게 세운다. 끝에 걸리면 안쪽으로 비켜서고, 가리키는 곳이 화면을 벗어나면 옅어진다
  flat(lens, scale) {
    const m = this.mesh, v = m.getWorldPosition(this.tmp ??= new THREE.Vector3()).applyMatrix4(lens.matrixWorldInverse), d = -v.z, e = lens.projectionMatrix.elements; if (d < .05) { m.visible = false; return }
    const {width, height} = m.geometry.parameters, s = Math.min((.72+.28*this.on)*d*.86*(this.big || 1), (.97/e[0]-.02)*d*2/(width*this.wide)), half = [width*this.wide/2*s, height*.34*s], at = [v.x, v.y].map((p, i) => (e[i*5]*p-e[8+i]*d)/d), off = Math.max(0, ...at.map(a => Math.abs(a)-1)), k = Math.min(1, off/.22)
    const to = at.map((a, i) => { const most = Math.max(0, 1-(half[i]/d+.02)*e[i*5]); return (Math.min(most, Math.max(-most, a))+e[8+i])*d/e[i*5] }); m.material.opacity *= 1-k*k*(3-2*k); m.visible = m.material.opacity > .01
    m.position.copy(m.parent.worldToLocal(v.set(to[0], to[1], -d).applyMatrix4(lens.matrixWorld))); m.quaternion.copy(m.parent.getWorldQuaternion(this.turn ??= new THREE.Quaternion()).invert()).multiply(lens.getWorldQuaternion(this.turn)); m.scale.setScalar(s/scale); this.box = k < .5 ? [to[0]/d*e[0]-e[8], to[1]/d*e[5]-e[9], half[0]/d*e[0], half[1]/d*e[5]] : null
  }
  frame(dt, want, eye, scale = 1, lens = null) { this.on += (want-this.on)*Math.min(1, dt*9); this.hush += ((lens && this.under ? 1 : 0)-this.hush)*Math.min(1, dt*9); this.mesh.material.opacity = this.on*(1-this.hush); this.mesh.material.depthTest = !lens; this.box = null; this.mesh.visible = this.on > .01; if (this.mesh.visible && lens) this.flat(lens, scale); else if (this.mesh.visible) { const p = this.mesh.getWorldPosition(this.tmp ??= new THREE.Vector3()); this.mesh.lookAt(eye.x, eye.y, eye.z); this.mesh.scale.setScalar((.72+.28*this.on)*Math.max(.8, p.distanceTo(eye)*.86)*(this.big || 1)/scale) } }
}
// 화면 안으로 비켜선 이름표끼리 겹치면 먼저 선 것이 물러난다. list는 새것부터 적는다
export function part(list) { const up = list.filter(l => l.want && l.box); for (const l of list) { const a = l.box, n = up.indexOf(l); l.under = !!a && (n < 0 ? up : up.slice(0, n)).some(({box: b}) => Math.abs(a[0]-b[0]) < a[2]+b[2]+.01 && Math.abs(a[1]-b[1]) < a[3]+b[3]+.01) } }
export const clock = t => clock_(Math.round(t))
const clock_ = m => `${String(Math.floor(m/60)%24).padStart(2, '0')}:${String(Math.round(m)%60).padStart(2, '0')}`
