// 해 그림자. 자리마다 「이 높이 아래는 그늘」이라는 높이를 한 장에 적는다. 두 배씩 멀리 견주므로 열한 번이면 산 그림자가 도시 끝까지 간다.
import * as THREE from '../three.module.js'
export class Shade {
  constructor(shared, w = 2048, h = 1600) {
    this.size = [w, h]; const make = () => new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter})
    this.a = make(); this.b = make(); this.done = make(); this.shared = shared; this.step = -1; this.dir = new THREE.Vector3(); this.want = null; shared.uShade.value = this.done.texture
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene()
    this.mat = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {uFrom: {value: null}, uHigh: shared.uHigh, uGo: {value: new THREE.Vector2()}, uDrop: {value: 0}, uFirst: {value: 1}}, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `precision highp float;uniform sampler2D uFrom,uHigh;uniform vec2 uGo;uniform float uDrop,uFirst;varying vec2 vUv;
float at(vec2 u){if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return -1.;return uFirst>.5?texture2D(uHigh,u).r:texture2D(uFrom,u).r;}
void main(){float a=at(vUv+uGo)-uDrop;gl_FragColor=vec4(uFirst>.5?a:max(at(vUv),a),0.,0.,1.);}`})
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat))
  }
  // 느린 기기에서는 한 장을 작게 쓴다. 셈하던 것은 새 크기로 처음부터 다시 한다
  resize(w, h) { if (this.size[0] === w) return; this.size = [w, h]; for (const t of [this.a, this.b]) t.setSize(w, h); this.wide = true; this.step = -1; this.dir.set(0, 0, 0) }
  // 해가 조금이라도 움직였으면 새로 셈한다. most는 한 칸에 몇 번까지 견줄지
  update(renderer, dir, most = 99) {
    if (this.step < 0) { if (this.dir.distanceTo(dir) < .0012) return; this.dir.copy(dir); this.step = 0 }
    const was = renderer.getRenderTarget(), xr = renderer.xr.enabled; renderer.xr.enabled = false
    const [w, h] = this.size, flat = Math.max(.02, Math.hypot(this.dir.x, this.dir.z)), dx = this.dir.x/flat, dz = this.dir.z/flat, km = this.shared.uMap.value.z/w, tan = Math.max(.012, this.dir.y)/flat, last = 10, u = this.mat.uniforms
    while (this.step <= last && most-- > 0) {
      const far = this.step === 0 ? 1.1 : 2**(this.step-1); u.uFirst.value = this.step === 0 ? 1 : 0; u.uFrom.value = this.a.texture; u.uGo.value.set(dx*far/w, -dz*far/h); u.uDrop.value = far*km*tan
      if (this.step === last && this.wide) { this.done.setSize(w, h); this.wide = false } const to = this.step === last ? this.done : this.b; renderer.setRenderTarget(to); renderer.render(this.scene, this.cam); if (to === this.b) [this.a, this.b] = [this.b, this.a]; this.step++
    }
    if (this.step > last) this.step = -1
    renderer.setRenderTarget(was); renderer.xr.enabled = xr
  }
}
