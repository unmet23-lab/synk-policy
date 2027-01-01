// 거인의 등 뒤에서 번지는 창빛. 진짜 방에 창이 어디 있든 윤곽이 서게 거인 뒤에 둔다.
import * as THREE from '../three.module.js'
import {shared, out} from './glsl.mjs'
export function halo() {
  const uniforms = {...shared, uAt: {value: new THREE.Vector3()}, uWide: {value: 330}, uGain: {value: 1}}
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({uniforms, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, // 방의 모서리에 잘리지 않고 안개처럼 번진다
    vertexShader: `uniform vec3 uAt,uEye;uniform float uWide;varying vec2 vU;void main(){vec3 f=normalize(vec3(uEye.x-uAt.x,0.,uEye.z-uAt.z)),r=vec3(f.z,0.,-f.x);vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(uAt+(r*position.x+vec3(0,1,0)*position.y)*uWide,1.);}`,
    fragmentShader: `uniform float uGain,uFlash,uTime;varying vec2 vU;float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){float d=length(vU*vec2(1.,.92));float a=pow(max(0.,1.-d*1.5),2.2)*.86+pow(max(0.,1.-d),2.6)*.30;vec3 c=vec3(.20,.245,.30)*a*uGain*(1.+uFlash*2.4)+(hash(gl_FragCoord.xy)-.5)*.0012*step(.001,a);gl_FragColor=vec4(max(vec3(0),c),0.);${out}}`}))
  mesh.frustumCulled = false; mesh.renderOrder = -10
  return {mesh, uniforms, place(giant, boat) { const d = giant.clone().sub(boat).setY(0).normalize(); uniforms.uAt.value.copy(giant).addScaledVector(d, 46).setY(84) }}
}
// 등불이 나를 똑바로 볼 때 눈에 번지는 빛
export function glare() {
  const uniforms = {...shared, uGain: {value: 1}, uWide: {value: 9}}
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `uniform vec3 uLampAt,uLampTo,uEye;uniform float uWide;varying vec2 vU;varying float vA;void main(){vec3 f=normalize(uEye-uLampAt),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);vA=smoothstep(.90,.998,dot(f,uLampTo));vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(uLampAt+(r*position.x+u*position.y)*uWide*(.4+.6*vA),1.);}`,
    fragmentShader: `uniform float uGain,uLamp;varying vec2 vU;varying float vA;void main(){float d=length(vU);float s=pow(max(0.,1.-abs(vU.x)),3.)*exp(-abs(vU.y)*70.)*.55;float a=(exp(-d*d*260.)*2.5+pow(max(0.,1.-d),4.)*.32+s)*(.12+vA)*min(1.4,uLamp)*uGain;gl_FragColor=vec4(vec3(1.,.96,.88)*a,0.);${out}}`}))
  mesh.frustumCulled = false; mesh.renderOrder = 11
  return {mesh, uniforms}
}
