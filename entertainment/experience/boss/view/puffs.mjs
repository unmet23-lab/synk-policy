// 물보라, 먼지, 불똥. 모두 한 번에 그리는 작은 판이고 자리는 항구 미터다.
import * as THREE from '../three.module.js'
import {shared, lit, out} from './glsl.mjs'
export function puffs(max = 700) {
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry()
  geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv
  const at = new Float32Array(max*4), look = new Float32Array(max*4), a = new THREE.InstancedBufferAttribute(at, 4), b = new THREE.InstancedBufferAttribute(look, 4)
  geo.setAttribute('at', a); geo.setAttribute('look', b); geo.instanceCount = 0
  // look = 종류(0 물, 1 먼지, 2 불), 짙기, 돌기, 늘어남
  const mat = new THREE.ShaderMaterial({uniforms: shared, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 at,look;varying vec2 vU;varying vec4 vL;varying vec3 vP;varying float vNear;uniform vec3 uEye;
void main(){vec3 f=normalize(uEye-at.xyz),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float c=cos(look.z),s=sin(look.z);vec2 q=position.xy;q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);q.y*=1.+look.w;
 vP=at.xyz+(r*q.x+u*q.y)*at.w;vU=uv*2.-1.;vL=look;vNear=smoothstep(.35,1.6,distance(uEye,at.xyz)/at.w);gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader: `${lit}
varying vec2 vU;varying vec4 vL;varying vec3 vP;varying float vNear;
void main(){float d=length(vU);float n=noise(vU*1.7+vL.z*9.)*.55+noise(vU*4.1+vL.z*5.)*.3+noise(vU*9.+vL.z*3.)*.15;vec3 c;float a;
 if(vL.x>1.5){a=smoothstep(1.,.0,d)*vL.y;c=mix(vec3(1.6,.5,.12),vec3(5.,3.6,2.),smoothstep(.6,0.,d))*a;gl_FragColor=vec4(1.-exp(-c*uExpose),a*.25);}
 else{a=pow(max(0.,1.-d),1.3)*smoothstep(.1,.85,n+.35*(1.-d))*1.35*vL.y*vNear;vec3 l=uSky*(vL.x>.5?1.1:3.2)+lamps(vP,vec3(0,1,0),1.)*(vL.x>.5?.2:.24)+(vL.x>.5?.004:.02)*uPower;
  c=finish(l*(.6+.6*n),vP);a*=exp(-distance(vP,uEye)*uFog*.6);gl_FragColor=vec4(c*a,a);}
 ${out}}`})
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 8
  const list = []
  const add = p => { if (list.length < max) list.push(p) }
  // 자리에서 튀어 오른다. kind 0 물기둥, 1 먼지, 2 불꽃
  function burst(kind, x, y, z, force, n, spread = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random()*6.283, r = Math.random(), up = kind === 1 ? .25+Math.random()*.5 : .5+Math.random()*.9, s = force*(.4+Math.random()*.8)
      add({kind, x: x+Math.cos(a)*r*3*spread, y: y+r, z: z+Math.sin(a)*r*3*spread, vx: Math.cos(a)*s*.55*spread, vy: up*s, vz: Math.sin(a)*s*.55*spread,
        size: (kind === 2 ? .5 : kind ? 3.2 : 1.6)*(1+force*.05)*(.6+Math.random()), grow: kind === 2 ? -.2 : kind ? 2.2 : 1.1, life: 0, max: (kind === 1 ? 3.4 : kind === 2 ? .9 : 1.9)*(.7+Math.random()*.7), spin: a, turn: (Math.random()-.5)*.6})
    }
  }
  function step(dt) {
    let n = 0
    for (let i = list.length-1; i >= 0; i--) {
      const p = list[i]; p.life += dt
      if (p.life > p.max || (p.kind !== 1 && p.y < -.5)) { list[i] = list[list.length-1]; list.pop(); continue }
      const g = p.kind === 1 ? -.3 : 9.8, k = Math.exp(-dt*(p.kind === 1 ? 1.5 : .35))
      p.vy -= g*dt; p.vx *= k; p.vy *= k; p.vz *= k; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; p.size = Math.max(.1, p.size+p.grow*dt); p.spin += p.turn*dt
    }
    for (const p of list) {
      const f = p.life/p.max, o = n*4; n++
      at[o] = p.x; at[o+1] = p.y; at[o+2] = p.z; at[o+3] = p.size
      look[o] = p.kind; look[o+1] = Math.min(1, f*9)*(1-f)*(p.kind === 1 ? .5 : .8); look[o+2] = p.spin; look[o+3] = p.kind ? 0 : Math.min(2, Math.abs(p.vy)*.06)
    }
    geo.instanceCount = n; a.needsUpdate = b.needsUpdate = true
  }
  return {mesh, burst, add, step, clear() { list.length = 0 }}
}
