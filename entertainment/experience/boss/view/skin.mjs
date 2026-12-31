// 뼈로 움직이는 몸과 손. 방에서 잰 뼈 자리를 항구 미터로 옮겨 그대로 그리므로 1.7m 사람도 100m 거인도 같은 물건이다.
import * as THREE from '../three.module.js'
import {shared, lit, out} from './glsl.mjs'
export async function unpack(url) {
  const raw = await (await fetch(url)).arrayBuffer(), n = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n)).trim())
  const kinds = {Float32Array, Uint32Array, Int32Array, Uint16Array, Int16Array, Uint8Array, Int8Array}, got = {}; let at = 4+n
  for (const [name, kind, len] of head) { got[name] = new kinds[kind](raw, at, len); at += Math.ceil(len*kinds[kind].BYTES_PER_ELEMENT/4)*4 }
  return got
}
export function skin(data, count, {look = 'body', side = THREE.FrontSide} = {}) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(data.position, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(data.normal, 3, data.normal instanceof Int8Array))
  geo.setAttribute('uv', new THREE.BufferAttribute(data.uv, 2, data.uv instanceof Uint16Array)); geo.setAttribute('joints', new THREE.BufferAttribute(data.joints, 4)); geo.setAttribute('weight', new THREE.BufferAttribute(data.weight, 4, data.weight instanceof Uint8Array))
  geo.setIndex(new THREE.BufferAttribute(data.index, 1))
  const bones = Array.from({length: count}, () => new THREE.Matrix4()), eyes = {value: 0}, warm = {value: 0}, own = {uEyes: eyes, uBack: {value: 1}, uWarm: warm, uNear: {value: 0}, uSize: {value: 1}}
  // vUv.x = 빛이 덜 드는 곳, vUv.y = 물건(0 옷, .25 머리카락과 신발, .5 살갗, .75 끈, 1 헤드셋)
  const cloth = `float m=vUv.y,ao=vUv.x;vec3 r0=vRest;float weave=noise(r0.xy*vec2(260.,190.)+r0.z*170.),fold=noise(r0.xy*vec2(38.,14.)+r0.z*21.);
   bool visor=m>.9;vec3 base=m>.6?vec3(.02):m>.4?vec3(.30,.19,.14):m>.2?vec3(.018,.016,.015)*(.5+noise(r0.xz*vec2(420.,60.)+r0.y*40.)):vec3(.062,.066,.072)*(.72+.35*weave+.3*fold);
   if(!visor)n=normalize(n+(vec3(noise(r0.yz*150.),noise(r0.zx*150.),noise(r0.xy*150.))-.5)*.22);`
  const looks = {
    // 비에 젖은 산 같은 나. 등 뒤의 창빛이 윤곽만 긋고, 눈은 헤드셋 유리 너머에서 켜진다
    body: `${cloth}float rim=pow(1.-abs(dot(n,v)),2.6);vec3 r=reflect(-v,n);
     c=base*ao*(uSky*(.55+.45*n.y)*2.4+lamps(vP,n,.12)*1.15)+vec3(.20,.245,.30)*rim*(.12+.55*max(0.,n.z*.8+.3))*ao*uBack+vec3(.5,.6,.75)*uFlash*rim*.5;
     c+=uSky*pow(max(0.,r.y),5.)*.35*ao+lamps(vP,r,0.)*.03*ao;
     if(visor){float f=.05+.95*pow(1.-abs(dot(n,v)),4.);c=vec3(.0015)+uSky*f*(1.2+max(0.,r.y))+vec3(.20,.245,.30)*f*.35;
      vec3 d=normalize(uLampAt-vP);c+=vec3(1.,.96,.88)*uLamp*(pow(max(0.,dot(r,d)),900.)*7.+pow(max(0.,dot(r,d)),60.)*.16);
      if(r0.z<-.12)for(int k=0;k<2;k++){vec2 e=r0.xy-vec2(k==0?-.033:.033,1.637);float u=e.x/.0195,hh=uEyes*.0098*max(0.,1.-u*u);
       float open=smoothstep(-.0009,.0009,hh*.46-e.y)*smoothstep(-.0009,.0009,e.y+hh*.74)*step(abs(u),1.);vec2 g=e-vec2(sin(uTime*.37)*.0012,-.0016);float q=length(g);
       vec3 ball=vec3(.50,.47,.43)*(1.-.45*u*u)*(1.-.5*smoothstep(-.2,1.,e.y/max(hh*.46,.0002)));ball=mix(ball,vec3(.11,.065,.035)*(.6+.6*noise(vec2(atan(g.y,g.x)*9.,q*300.))),smoothstep(.0079,.0070,q));
       ball=mix(ball,vec3(.004),smoothstep(.0034,.0028,q))+vec3(1.3)*smoothstep(.0015,.0007,length(g-vec2(.0026,.0012)));
       c+=uEyes*(ball*open*.40+vec3(.55,.53,.50)*exp(-length(e*vec2(1.,1.7))*75.)*.07);}}`,
    skin: `vec3 base=vec3(.50,.31,.225)*(.86+.28*noise(vRest.xz*900.));c=base*(uSky*2.4*(.6+.4*n.y)+lamps(vP,n,.35)*1.1+vec3(.42,.40,.37)*uWarm*(.35+.65*max(0.,dot(n,normalize(vec3(-.35,.85,.4))))));c+=vec3(.05)*uWarm*pow(1.-max(0.,dot(n,v)),3.);`,
    hand: `vec3 base=vec3(.085,.058,.046)*(.8+.4*noise(vRest.xz*700.));float rim=pow(1.-abs(dot(n,v)),2.6);c=base*(uSky*(.55+.45*n.y)*2.6+lamps(vP,n,.12)*1.4)+vec3(.20,.245,.30)*rim*(.14+.5*max(0.,n.z*.8+.3))*uBack+uSky*pow(max(0.,reflect(-v,n).y),5.)*.3;`,
    glove: `vec3 base=vec3(.055,.058,.063)*(.7+.6*noise(vRest.xz*520.));vec3 r=reflect(-v,n);c=base*(uSky*4.5*(.5+.5*n.y)+lamps(vP,n,.2)*1.4)+uSky*pow(max(0.,r.y),3.)*.7+lamps(vP,r,0.)*.05+vec3(.03)*uPower*.4;`,
    tiny: `${cloth}c=base*ao*(uSky*4.+lamps(vP,n,.4)*1.6+vec3(.5,.42,.32)*(.4+.6*max(0.,n.y+.2)))+(visor?vec3(.05)*pow(max(0.,reflect(-v,n).y),2.):vec3(0));`,
    // 진짜 손이 보이게 항구보다 먼저 자리를 비우고, 그 위에 항구의 불빛만 얹는다
    ghost: `c=vec3(.9,.7,.55)*lamps(vP,n,.1);c=1.-exp(-c*uExpose);gl_FragColor=vec4(c,.3);${out}return;`
  }
  const mat = new THREE.ShaderMaterial({uniforms: {...shared, ...own, uBone: {value: bones}}, side, blending: look === 'ghost' ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    vertexShader: `uniform mat4 uBone[${count}];attribute vec4 joints,weight;varying vec3 vP,vN,vRest;varying vec2 vUv;
void main(){vRest=position;vec4 p=vec4(position,1.);mat4 m=uBone[int(joints.x)]*weight.x+uBone[int(joints.y)]*weight.y+uBone[int(joints.z)]*weight.z+uBone[int(joints.w)]*weight.w;
vP=(m*p).xyz;vN=mat3(m)*normal;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader: `${lit}
uniform float uEyes,uWarm,uBack,uNear;varying vec3 vP,vN,vRest;varying vec2 vUv;
void main(){if(uNear>0.&&distance(vP,uEye)<uNear)discard; // 눈앞에 바짝 붙은 소매는 앞을 가리지 않는다
 vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),v=normalize(uEye-vP),c;
${looks[look]}c=finish(c,vP);gl_FragColor=vec4(c,1.);${out}}`})
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; if (look === 'ghost') mesh.renderOrder = -7
  const q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), bind = new THREE.Matrix4()
  // poses: 25×7 배열 하나이거나 뼈마다 7개짜리 배열의 목록. to: 방 → 항구
  function set(poses, to) {
    for (let i = 0; i < count; i++) {
      const a = Array.isArray(poses) ? poses[i] : poses, o = Array.isArray(poses) ? 0 : i*7
      p.set(a[o], a[o+1], a[o+2]); q.set(a[o+3], a[o+4], a[o+5], a[o+6]); s.setScalar(own.uSize.value)
      bones[i].compose(p, q, s).multiply(bind.fromArray(data.bind, i*16)).premultiply(to)
    }
  }
  return {mesh, set, uniforms: mat.uniforms}
}
// 온몸에서 두 팔뚝의 소매만 떼어 낸다
export function sleeves(d, only = [4, 6]) {
  const of = v => { let k = 0; for (let j = 1; j < 4; j++) if (d.weight[v*4+j] > d.weight[v*4+k]) k = j; return d.joints[v*4+k] }, index = []
  for (let i = 0; i < d.index.length; i += 3) if ([0, 1, 2].every(k => only.includes(of(d.index[i+k])))) index.push(d.index[i], d.index[i+1], d.index[i+2])
  return {...d, index: new Uint32Array(index)}
}
export const oneHand = (pack, side) => Object.fromEntries(['position', 'normal', 'uv', 'joints', 'weight', 'index', 'bind'].map(k => [k, pack[side+'.'+k]]))
