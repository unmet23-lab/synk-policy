// 바닥의 길이 떠올라 접힌 종이 한 장. 짠 하루와 휴대폰에서 이어 볼 QR이 있다.
import * as THREE from '../three.module.js'
import {qr} from '../logic/qr.mjs'
import {clock} from './label.mjs'
export class Card {
  constructor(words) {
    this.words = words; this.canvas = globalThis.document ? Object.assign(document.createElement('canvas'), {width: 1024, height: 1480}) : null; this.tex = this.canvas ? new THREE.CanvasTexture(this.canvas) : new THREE.Texture(); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8
    const g = new THREE.PlaneGeometry(.30, .30*1480/1024, 24, 1), u = this.u = {uMap: {value: this.tex}, uFold: {value: 1}, uOn: {value: 0}}; this.group = new THREE.Group(); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: u, side: THREE.DoubleSide, vertexShader: 'uniform float uFold;varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec3 p=position;float a=uFold*3.0,x=p.x+.15;float r=.30/max(.02,a);float t=x/r;p.x=a<.03?x-.15:r*sin(t)-.15*(1.-uFold);p.z=a<.03?p.x*p.x*.35:r*(1.-cos(t));vec3 n=normalize(vec3(-sin(t)*step(.03,a),0.,1.));vN=normalMatrix*n;vec4 q=modelViewMatrix*vec4(p,1.);vV=-q.xyz;gl_Position=projectionMatrix*q;}',
      fragmentShader: 'precision highp float;uniform sampler2D uMap;uniform float uOn;varying vec2 vUv;varying vec3 vN,vV;void main(){if(uOn<.01)discard;vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);vec3 c=gl_FrontFacing?texture2D(uMap,vUv).rgb:vec3(.93,.915,.89);float l=.70+.30*max(0.,dot(n,normalize(vec3(-.3,.7,.65))));gl_FragColor=vec4(c*l,1.);}'})); this.mesh.frustumCulled = false; this.group.add(this.mesh); this.group.visible = false
  }
  write(plan, name) {
    if (!this.canvas) return; const c = this.canvas.getContext('2d'), W = 1024, H = 1480, link = plan.link, M = qr(link); c.fillStyle = '#f4f1ec'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { c.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '120,104,84'},${Math.random()*.07})`; c.fillRect(Math.random()*W, Math.random()*H, 1+Math.random()*9, 1) }
    c.fillStyle = '#121212'; c.textBaseline = 'alphabetic'; c.font = '600 60px SUIT, sans-serif'; c.fillText(this.words.day(plan.date), 84, 148); c.fillStyle = '#121212'; c.fillRect(84, 190, W-168, 2); const n = plan.stops.length, step = Math.min(120, 640/n); let y = 190+step*.86
    plan.stops.forEach((s, i) => { c.fillStyle = '#c17a1c'; c.beginPath(); c.arc(98, y-15, 9, 0, 7); c.fill(); if (i < n-1) c.fillRect(96.5, y-15, 3, step); c.fillStyle = '#6b6259'; c.font = '400 40px SUIT, sans-serif'; c.fillText(clock(s.arrive), 140, y); c.fillStyle = '#121212'; let z = 48; do c.font = `600 ${z}px SUIT, sans-serif`; while (c.measureText(name(s.place)).width > W-290-90 && z-- > 26); c.fillText(name(s.place), 278, y); y += step })
    const size = 470, m = size/M.length, x0 = (W-size)/2, y0 = H-size-190; c.fillStyle = '#121212'; M.forEach((r, j) => r.forEach((v, i) => { if (v) c.fillRect(Math.floor(x0+i*m), Math.floor(y0+j*m), Math.ceil(m), Math.ceil(m)) })); c.font = '400 38px SUIT, sans-serif'; c.fillStyle = '#4a443d'; c.textAlign = 'center'; c.fillText(this.words.take, W/2, H-96); c.textAlign = 'left'; this.tex.needsUpdate = true; this.link = link
  }
  // f 0 바닥의 길, 1 눈앞의 종이
  frame(f, time) { this.group.visible = f > .01; const e = f*f*(3-2*f); this.u.uOn.value = f > .02 ? 1 : 0; this.u.uFold.value = 1-Math.min(1, Math.max(0, (f-.35)/.65)); this.group.position.set(0, .10+1.08*e+Math.sin(time*.9)*.004, -1.0+.40*e); this.group.rotation.set(-.30*e, (1-e)*2.6+Math.sin(time*.6)*.02, 0); this.group.scale.setScalar(.35+.65*e) }
}
