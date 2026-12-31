// 헤드셋이 없는 화면에서 진짜 방 노릇을 하는 거실. 해를 옮기면 방도 함께 저문다. 굽는 법은 bake/room.py에 있다.
import * as THREE from '../three.module.js'
import {load} from './city.mjs'
const W = 120*Math.PI/180, LOW = -Math.PI/2, HIGH = 40*Math.PI/180
export async function loadRoom(max = 4096, base = 'assets/') { const [day, night] = await Promise.all([load(base+'room-day.avif', true, max), load(base+'room-night.avif', true, max)]); return new Backdrop(day, night) }
export class Backdrop {
  constructor(day, night) {
    const u = this.u = {uDay: {value: day}, uDark: {value: night}, uNight: {value: 0}, uDusk: {value: 0}, uSee: {value: 1}}
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(20, 64, 40), new THREE.ShaderMaterial({uniforms: u, side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `precision highp float;uniform sampler2D uDay,uDark;uniform float uNight,uDusk,uSee;varying vec3 vD;vec3 open(vec3 c){return pow(c,vec3(2.4))*4.;}
void main(){vec3 d=normalize(vD);vec2 uv=vec2(atan(d.x,-d.z)/${(2*W).toFixed(6)}+.5,(asin(d.y)-(${LOW.toFixed(6)}))/${(HIGH-LOW).toFixed(6)});if(d.z>0.&&abs(d.x)<.02)uv.x=1.;vec3 a=open(textureLod(uDay,uv,0.).rgb),b=open(textureLod(uDark,uv,0.).rgb);
vec3 c=a*mix(vec3(.66),vec3(.62,.36,.22),uDusk)*pow(1.-uNight,1.6)+b*(.10+.95*uNight)*smoothstep(0.,.35,uNight);c*=uSee;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}`})); this.mesh.position.set(0, 1.62, .02); this.mesh.renderOrder = -100; this.mesh.frustumCulled = false
  }
  show(on, play) { this.mesh.visible = on; if (!on || !play.L) return; this.u.uNight.value = play.L.night; this.u.uDusk.value = play.L.evening ? Math.min(1, play.L.dusk*1.1) : 0 }
}
