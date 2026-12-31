// 손으로 쥐는 해. 앞에 선 활을 따라 움직이고, 지고 나면 달빛으로 식는다. 자리는 방 미터.
import * as THREE from '../three.module.js'
import {noise} from './glsl.mjs'
import {beadAt} from '../logic/day.mjs'
export class Sun {
  constructor() {
    this.group = new THREE.Group(); const u = this.u = {uTime: {value: 0}, uHeat: {value: 1}, uOn: {value: 0}, uHeld: {value: 0}, uCall: {value: 0}}
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.034, 40, 28), new THREE.ShaderMaterial({uniforms: u, vertexShader: 'varying vec3 vN,vV,vO;void main(){vO=position/.034;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: `precision highp float;uniform float uTime,uHeat,uOn;varying vec3 vN,vV,vO;${noise}float f3(vec3 p){return noise(p.xy*3.1+uTime*.10)*.5+noise(p.yz*4.7-uTime*.07)*.3+noise(p.zx*9.+uTime*.05)*.2;}
void main(){float f=max(0.,dot(normalize(vN),normalize(vV))),g=f3(vO*1.6);vec3 hot=mix(vec3(1.,.42,.08),vec3(1.,.93,.72),pow(f,.55)*.75+g*.42);vec3 cool=mix(vec3(.60,.66,.78),vec3(.95,.96,1.),f)*(.72+.42*g);vec3 c=mix(cool,hot*1.12,uHeat);c=mix(c*1.25,c,smoothstep(0.,.35,f));gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./1.35)),1.);}`}))
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, vertexShader: 'varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy*.62*length(modelMatrix[0].xyz),0.,0.));}',
      fragmentShader: 'precision highp float;uniform float uHeat,uOn,uHeld,uCall,uTime;varying vec2 vUv;void main(){float r=length(vUv);float g=exp(-r*7.5)*.75+exp(-r*r*46.)*.5;g*=smoothstep(1.,.6,r)*(1.+.35*uHeld+.30*uCall*sin(uTime*3.2));vec3 c=mix(vec3(.42,.52,.75)*.42,vec3(1.,.58,.22),uHeat)*g*uOn*.62;gl_FragColor=vec4(c,max(c.r,c.b)*.55);}'})); this.halo.renderOrder = 6
    // 해가 지나온 길: 가는 실 한 줄. 손이 가까울 때와 스스로 움직일 때만 떠오른다
    const pts = []; for (let i = 0; i <= 120; i++) { const p = beadAt(Math.PI*(24+147*i/120)/180); pts.push(new THREE.Vector3(...p)) }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .0011, 5); this.line = new THREE.Mesh(tube, new THREE.ShaderMaterial({uniforms: {uAt: {value: 0}, uSee: {value: 0}, uHeat: u.uHeat}, transparent: true, depthWrite: false, vertexShader: 'varying float vT;void main(){vT=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'precision highp float;uniform float uAt,uSee,uHeat;varying float vT;void main(){float d=vT-uAt;float a=(d<0.?.75*exp(d*2.2):.34*exp(-d*5.))*uSee*smoothstep(0.,.04,vT)*smoothstep(1.,.96,vT);gl_FragColor=vec4(mix(vec3(.75,.82,1.),vec3(1.,.80,.50),uHeat),a);}'})); this.line.renderOrder = 5
    this.group.add(this.line, this.ball, this.halo); this.p = new THREE.Vector3()
  }
  set(angle, heat, on, held, dt, time) { const [x, y, z] = beadAt(angle), u = this.u; this.p.set(x, y, z); this.place(this.p); u.uHeat.value = heat; u.uOn.value = on; u.uHeld.value += (held-u.uHeld.value)*Math.min(1, dt*9); u.uTime.value = time; this.line.material.uniforms.uAt.value = (angle*180/Math.PI-24)/147; const s = on*(1+.16*u.uHeld.value); this.ball.scale.setScalar(Math.max(.0001, s)) }
  place(p) { this.ball.position.copy(p); this.halo.position.copy(p) }
}
