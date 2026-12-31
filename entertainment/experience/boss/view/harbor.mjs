// 쪼개 둔 항구 전체를 한 번에 그린다. 조각의 자리와 회전은 작은 그림 한 장에 담아 꼭짓점이 읽어 간다.
// 같은 것을 물 아래로 뒤집어 한 번 더 그리면 두 눈에 깊이가 맞는 반사가 된다.
import * as THREE from '../three.module.js'
import {shared, lit, out} from './glsl.mjs'
import {ground} from '../logic/port.mjs'
const WIDE = 768
export function pieces(ruin, art) {
  const n = ruin.n, high = Math.max(1, Math.ceil(n*3/WIDE)), data = new Float32Array(WIDE*high*4)
  for (let i = 0; i < n; i++) data.set(ruin.pack.center.subarray(i*3, i*3+3), (i*3+2)*4)
  const tex = new THREE.DataTexture(data, WIDE, high, THREE.RGBAFormat, THREE.FloatType)
  const geo = new THREE.BufferGeometry()
  const mixed = new THREE.InterleavedBuffer(art.position, 4) // 자리 셋과 잘린 면 표시 하나
  geo.setAttribute('position', new THREE.InterleavedBufferAttribute(mixed, 3, 0, true)); geo.setAttribute('cut', new THREE.InterleavedBufferAttribute(mixed, 1, 3, true))
  geo.setAttribute('normal', new THREE.BufferAttribute(art.normal, 4, true))
  geo.setAttribute('uv', new THREE.BufferAttribute(art.uv, 2, true))
  geo.setAttribute('piece', new THREE.BufferAttribute(art.piece, 1))
  geo.setIndex(new THREE.BufferAttribute(art.index, 1))
  // 물에 비치는 것은 물가 8m 안의 웬만한 덩어리뿐이라 그것만 뒤집어 그린다
  const wet = Uint8Array.from({length: n}, (_, i) => {
    const c = ruin.pack.center, h = ruin.pack.half, x = c[i*3], z = c[i*3+2]; if (Math.max(h[i*3], h[i*3+1], h[i*3+2]) < 1.4) return 0
    for (const r of [0, 8]) for (let a = 0; a < 8; a++) if (ground(x+Math.cos(a*.785)*r, z+Math.sin(a*.785)*r) < 0) return 1
    return 0
  }), near = []; for (let i = 0; i < art.index.length; i += 3) if (wet[art.piece[art.index[i]]]) near.push(art.index[i], art.index[i+1], art.index[i+2])
  const shore = new THREE.BufferGeometry(); shore.index = new THREE.BufferAttribute(new Uint32Array(near), 1); for (const k in geo.attributes) shore.attributes[k] = geo.attributes[k]
  const sunk = {value: 0}
  const make = mirror => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {...shared, tPose: {value: tex}, tMap: {value: art.map || null}, tGlow: {value: art.glow || null}, uMirror: {value: mirror}, uSink: sunk},
      side: mirror ? THREE.BackSide : THREE.FrontSide,
      vertexShader: `uniform sampler2D tPose; uniform float uMirror,uTime,uSink; attribute float piece,cut;
varying vec3 vP,vN,vRest; varying float vCut; varying vec2 vUv; varying float vOn;
vec3 turn(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
void main(){int i=int(piece+.5)*3;ivec2 a=ivec2(i%${WIDE},i/${WIDE});
 vec4 p=texelFetch(tPose,a,0),q=texelFetch(tPose,a+ivec2(1,0),0);vec3 c=texelFetch(tPose,a+ivec2(2,0),0).xyz;
 vRest=position.xyz*180.;vCut=cut*32767.;vP=p.xyz+turn(q,vRest-c);vN=turn(q,normal);vUv=uv;vOn=p.w;vP.y-=uSink;
 if(uMirror>.5){vP.y=-vP.y;vN.y=-vN.y;vP.x+=sin(uTime*1.7+vP.y*.55+vP.z*.13)*.22*min(1.,-vP.y*.08);}
 gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
      fragmentShader: `${lit}
uniform float uMirror,uSink; varying vec3 vP,vN,vRest; varying vec2 vUv; varying float vOn,vCut; uniform sampler2D tMap,tGlow;
void main(){
 if(uMirror>.5&&vP.y>.05)discard;
 if(uMirror<.5&&(vP.y<-7.||(uSink>.01&&vP.y<-.2)))discard;
 vec3 n=normalize(vN),base,baked=vec3(0);
 if(vCut>1.5){base=vec3(.16,.13,.115)*(.5+.8*noise(vRest.xy*1.7+vRest.z));}
 else if(vCut>.5){ // 건물이 갈라진 자리: 층판과 기둥, 그 사이의 어두운 방
  float h=mod(vRest.y-2.6,3.4),r=noise(vRest.xz*1.3+vRest.y),slab=step(h,.42+r*.25),col=step(mod(vRest.x+vRest.z+r*.3,6.3),.5);
  float room=noise(floor(vRest.xz*.3)+floor((vRest.y-2.6)/3.4)*7.);base=mix(vec3(.012)+vec3(.05,.04,.03)*room*smoothstep(3.4,.4,h),vec3(.30,.285,.265)*(.55+.7*r),max(slab,col));}
 else{base=texture2D(tMap,vUv).rgb;base*=base;if(vUv.y>.988)base*=mix(3.,1.,smoothstep(.04,.2,max(base.r,max(base.g,base.b))));baked=texture2D(tGlow,vUv).rgb;baked*=baked*3.2;}
 float ao=1.;
 float on=vOn*uPower;vec3 fill=base*max(1.-vOn,step(.988,vUv.y)*step(vCut,.5)*.8)*(uFog>0.?vec3(.06,.07,.085):vec3(.42,.38,.34));
 fill+=(base+.006)*vOn*(1.-smoothstep(0.,.03,max(baked.r,baked.b)))*(uFog>0.?.05:.3)*(.55+.45*n.y); // 짐이 치워져 드러난 자리는 새까맣게 비지 않는다
 vec3 c=base*(uSky*ao*(.55+.45*n.y)+lamps(vP,n,.15)*(.4+.6*ao))+baked*on+fill;
 float wet=pow(1.-max(0.,dot(n,normalize(uEye-vP))),4.);c+=uSky*wet*.35*ao;
 c=finish(c,vP);if(uMirror>.5)c*=.62;
 gl_FragColor=vec4(c,1.);${out}}`
    })
    const mesh = new THREE.Mesh(mirror ? shore : geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false
    return mesh
  }
  const under = make(1), whole = make(0), top = new THREE.Group(); under.renderOrder = 1
  // 시내, 왼쪽 부두, 오른쪽 부두. 고개를 돌려 보이지 않는 쪽은 통째로 그리지 않는다
  const side = Uint8Array.from({length: n}, (_, i) => { const c = ruin.pack.center; return c[i*3+2] < -98 ? 0 : c[i*3] < 0 ? 1 : 2 }), part = [[], [], []]
  for (let i = 0; i < art.index.length; i += 3) part[side[art.piece[art.index[i]]]].push(art.index[i], art.index[i+1], art.index[i+2])
  part.forEach((list, k) => {
    const g = new THREE.BufferGeometry(); for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1))
    g.boundingSphere = new THREE.Sphere(...[[new THREE.Vector3(0, 25, -128), 135], [new THREE.Vector3(-70, 20, 0), 150], [new THREE.Vector3(70, 20, 0), 150]][k]); const m = new THREE.Mesh(g, whole.material); m.renderOrder = 3; top.add(m)
  })
  function sync(f = 1) {
    if (!ruin.draw(f)) return
    for (let i = 0; i < n; i++) { const p = i*8, k = i*12; for (let j = 0; j < 8; j++) data[k+j] = ruin.view[p+j] }
    tex.needsUpdate = true
  }
  sync()
  return {top, under, city: top.children[0], sync, geo, sink(v) { sunk.value = v; under.visible = v < 1 }}
}
