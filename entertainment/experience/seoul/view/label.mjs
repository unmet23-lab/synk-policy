// 곳의 이름과 닿는 시각. 고른 곳 위에만 작게 서고 늘 손님 쪽을 본다.
import * as THREE from '../three.module.js'
const roundBox = (c, x, y, w, h, r) => { const k = Math.min(r, w/2, h/2); c.beginPath(); c.moveTo(x+k, y); c.arcTo(x+w, y, x+w, y+h, k); c.arcTo(x+w, y+h, x, y+h, k); c.arcTo(x, y+h, x, y, k); c.arcTo(x, y, x+w, y, k); c.closePath() }
export class Label {
  constructor(wide = .34) { this.canvas = globalThis.document ? Object.assign(document.createElement('canvas'), {width: 1024, height: 256}) : null; this.tex = this.canvas ? new THREE.CanvasTexture(this.canvas) : new THREE.Texture(); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide/4), new THREE.MeshBasicMaterial({map: this.tex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false})); this.mesh.renderOrder = 12; this.on = 0; this.key = '' }
  write(name, time, dark = false) {
    const key = name+time; if (key === this.key || !this.canvas) return; this.key = key; const c = this.canvas.getContext('2d'), W = 1024, H = 256; c.clearRect(0, 0, W, H); c.textBaseline = 'middle'
    const wide = (t, size, w = 600) => { c.font = `${w} ${size}px SUIT, sans-serif`; return c.measureText(t).width }, b = time ? wide(time, 60, 400) : 0, room = W-140-(b ? 30+b : 0); let lines = [name], size = 82; const most = () => Math.max(...lines.map(t => wide(t, size)))
    while (most() > room && size > 54) size -= 4
    if (most() > room) { const at = [...name.matchAll(/ /g)].map(m => m.index).sort((p, q) => Math.abs(p-name.length/2)-Math.abs(q-name.length/2))[0]; if (at) lines = [name.slice(0, at), name.slice(at+1)]; size = 58; while (most() > room && size > 16) size -= 2 }
    const a = most(), x = (W-a-(b ? 30+b : 0))/2, tall = lines.length > 1 ? 172 : 140; c.fillStyle = 'rgba(12,12,13,.80)'; roundBox(c, x-46, 128-tall/2, W-2*x+92, tall, 22); c.fill(); c.fillStyle = '#fff'; c.font = `600 ${size}px SUIT, sans-serif`; lines.forEach((t, i) => c.fillText(t, x, 131+(i-(lines.length-1)/2)*size*1.18))
    if (time) { c.fillStyle = '#ffcf87'; c.font = '400 60px SUIT, sans-serif'; c.fillText(time, x+a+30, 132) } this.tex.needsUpdate = true
  }
  frame(dt, want, eye, scale = 1) { this.on += (want-this.on)*Math.min(1, dt*9); this.mesh.material.opacity = this.on; this.mesh.visible = this.on > .01; if (this.mesh.visible) { const p = this.mesh.getWorldPosition(this.tmp ??= new THREE.Vector3()); this.mesh.lookAt(eye.x, eye.y, eye.z); this.mesh.scale.setScalar((.72+.28*this.on)*Math.max(.8, p.distanceTo(eye)*.86)*(this.big || 1)/scale) } }
}
export const clock = t => clock_(Math.round(t))
const clock_ = m => `${String(Math.floor(m/60)%24).padStart(2, '0')}:${String(Math.round(m)%60).padStart(2, '0')}`
