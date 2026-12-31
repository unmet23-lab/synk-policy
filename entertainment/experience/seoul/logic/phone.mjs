// 휴대폰의 카메라와 기울기를 방의 좌표로 바꾸고, 손가락 하나를 손으로 읽는 셈.
import {mul} from './body.mjs'
const RAD = Math.PI/180, LONG = 66 // 뒤 카메라 영상의 긴 쪽 화각. 기기마다 조금씩 다르다
export const HELD = 1.4, SMALL = .42 // 서서 든 높이(m), 휴대폰에서 보는 도시의 크기
// 카메라 영상이 화면을 꽉 채울 때 보이는 만큼의 세로 화각(도)
export function fovOf(vw, vh, w, h) { const s = Math.max(w/vw, h/vh); return 2*Math.atan(Math.tan(LONG*RAD/2)*vh/Math.max(vw, vh)*h/(vh*s))/RAD }
// 기기의 기울기(도)를 카메라 방향으로. y가 위, 카메라는 -z를 본다
export function turnOf(alpha, beta, gamma, screen = 0) { const h = k => [Math.sin(k*RAD/2), Math.cos(k*RAD/2)], [bs, bc] = h(beta), [as, ac] = h(alpha), [gs, gc] = h(-gamma), [ss, sc] = h(-screen), r = Math.SQRT1_2; return mul(mul(mul(mul([0, as, 0, ac], [bs, 0, 0, bc]), [0, 0, gs, gc]), [-r, 0, 0, r]), [0, 0, ss, sc]) }
// 짚은 바닥에 도시의 가운데가 오게 놓는다. model: 도시 가운데가 놓이는 방 좌표
export function spotOf(from, dir, floor, model, scale = SMALL) {
  const fall = from[1]-floor, flat = Math.hypot(dir[0], dir[2]) || 1e-6, far = Math.min(3.4, Math.max(1.15, dir[1] < -.05 ? fall*flat/-dir[1] : 2.2)), g = [dir[0]/flat, dir[2]/flat], yaw = Math.atan2(-g[0], -g[1]); return put([from[0]+g[0]*far, floor, from[2]+g[1]*far], yaw, model, scale)
}
export function put(p, yaw, model, scale = SMALL) { const c = Math.cos(yaw), s = Math.sin(yaw), x = model[0]*scale, z = model[2]*scale; return {x: p[0]-(x*c+z*s), y: p[1], z: p[2]-(-x*s+z*c), yaw, scale} }
// 손가락 하나. 해 위에 대면 곧바로 쥐고, 동네에 대면 이름이 뜨고, 떼면 고른다. 남산의 하늘에서는 대고 있는 동안 해를 쥔다. 기울기를 모르는 기기에서는 해에 댄 손만 해를 옮기고, 다른 데를 끌면 둘러본다
export class Finger {
  constructor() { this.id = null; this.on = false; this.left = 0; this.grab = false; this.new = false; this.pan = false; this.x = this.y = this.ox = this.oy = 0 }
  down(id, x, y) { if (this.on) return; Object.assign(this, {id, on: true, new: true, grab: false, pan: false, sure: false, left: 0, x, y, ox: x, oy: y}) }
  move(id, x, y) { if (id === this.id && this.on) { this.x = x; this.y = y } }
  up(id, tap = true) { if (id !== this.id || !this.on) return; this.on = false; this.left = tap ? 1 : 0; this.id = null }
  get live() { return this.on || this.left > 0 }
  // 몸 좌표가 도시의 좌표로 바뀐 뒤에 부른다
  press(state, from, dir, bead, tower) {
    if (this.new) { this.new = false; this.grab = !!bead && (state === 'stand' ? close(from, dir, bead, .2) : state === 'day' && close(from, dir, bead, .075) && !(tower && off(from, dir, tower) < off(from, dir, bead))) } let v = 0
    if (state === 'stand' || this.grab) v = this.on && (this.grab || !this.pan) ? 1 : 0; else if (!this.on && this.left > 0) v = 1
    if (!this.on) { this.left = 0; if (v) this.spent = true } return v
  }
}
// 가리키는 선에서 그 자리가 벗어난 각
export const off = (from, dir, p) => { const d = p.map((v, i) => v-from[i]), l = Math.hypot(...d) || 1; return Math.acos(Math.min(1, Math.max(-1, (d[0]*dir[0]+d[1]*dir[1]+d[2]*dir[2])/l))) }, close = (from, dir, p, wide) => off(from, dir, p) < wide
