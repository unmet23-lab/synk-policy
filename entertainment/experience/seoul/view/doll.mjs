// 남산에 선 손톱만 한 사람. 손님이 고개를 돌리고 손을 들면 똑같이 따라 한다.
import * as THREE from '../three.module.js'
import {rig, BONES} from '../logic/body.mjs'
import {ROW, HAND} from '../logic/track.mjs'
const SHAPE = {head: [.105, .02, .085], chest: [.145, .26, -.02], hips: [.135, .10, .02], armL: [.045, .26, -.14], foreL: [.04, .24, -.13], armR: [.045, .26, -.14], foreR: [.04, .24, -.13], thighL: [.066, .36, -.2], shinL: [.052, .36, -.2], thighR: [.066, .36, -.2], shinR: [.052, .36, -.2]} // 굵기, 길이, 가운데가 내려온 만큼
export class Doll {
  constructor(tall = .021) {
    this.scale = tall/1.7; this.group = new THREE.Group(); this.on = 0; const mat = this.mat = new THREE.ShaderMaterial({uniforms: {uGlow: {value: 0}}, vertexShader: 'varying vec3 vN,vV;void main(){vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'precision highp float;uniform float uGlow;varying vec3 vN,vV;void main(){float f=max(0.,dot(normalize(vN),normalize(vV)));vec3 c=mix(vec3(1.,.70,.34),vec3(1.,.97,.90),f)*(.55+.45*f)*(.9+.25*uGlow);gl_FragColor=vec4(pow(c,vec3(1./1.6)),1.);}'})
    this.parts = BONES.map(n => { const [r, l, down] = SHAPE[n], g = new THREE.CapsuleGeometry(r, l, 5, 12); g.translate(0, down, 0); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.group.add(m); return m }); this.row = new Float32Array(ROW)
  }
  frame(body, on, dt, at) {
    this.on += (on-this.on)*Math.min(1, dt*4); this.group.visible = this.on > .02; if (!this.group.visible || !body) return; const r = this.row; r.set(body.head, 1); [0, 1].forEach(k => { r[8+k*HAND] = body.hands[k] ? 1 : 0; if (body.hands[k]) r.set(body.hands[k], 9+k*HAND) })
    if (body.touch) { r[2] = 1.6; r[8] = r[8+HAND] = 0 } const size = Math.min(1.2, Math.max(.6, r[2]/1.6)), pose = rig(r, size); this.parts.forEach((m, i) => { const p = pose[i]; m.position.set(p[0]-r[1], p[1], p[2]-r[3]); m.quaternion.set(p[3], p[4], p[5], p[6]); m.scale.setScalar(size) }); this.group.position.set(...at); this.group.scale.setScalar(this.scale*this.on)
  }
}
