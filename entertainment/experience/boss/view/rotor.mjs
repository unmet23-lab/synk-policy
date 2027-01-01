// 도는 날개는 흐린 원으로만 보인다.
import * as THREE from '../three.module.js'
import {shared, out} from './glsl.mjs'
export function rotor() {
  const at = new THREE.Matrix4(), mesh = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5).rotateX(-Math.PI/2).translate(0, 2.05, 0), new THREE.ShaderMaterial({uniforms: {...shared, uAt: {value: at}}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform mat4 uAt;varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*uAt*vec4(position,1.);}`,
    fragmentShader: `uniform float uTime;varying vec2 vU;void main(){float d=length(vU),a=atan(vU.y,vU.x);float b=pow(abs(.5+.5*cos(a*2.-uTime*31.)),14.)+.35*pow(abs(.5+.5*cos(a*2.-uTime*31.+.5)),6.);gl_FragColor=vec4(vec3(.11,.12,.13),smoothstep(1.,.97,d)*smoothstep(.04,.1,d)*(.10+.5*b));${out}}`}))
  mesh.frustumCulled = false; mesh.renderOrder = 7
  return {mesh, at}
}
