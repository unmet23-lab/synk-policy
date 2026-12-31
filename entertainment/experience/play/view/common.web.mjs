import * as T from '../three.module.js'
import {random,clamp} from '../logic/base.web.mjs'
export {T}
export const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const col=hex=>new T.Color(hex)
export const mat=(color,roughness=.54,metalness=.06,more={})=>new T.MeshStandardMaterial({color,roughness,metalness,...more})
export const flat=(color,more={})=>new T.MeshBasicMaterial({color,...more})
export function group(parent,x=0,y=0,z=0){
  const node=new T.Group()
  node.position.set(x,y,z);parent.add(node);return node
}
export function shape(parent,geo,m,x=0,y=0,z=0){
  const node=new T.Mesh(geo,m);node.position.set(x,y,z);parent.add(node);return node
}
export function box(parent,m,x,y,z,w,h,d){
  return shape(parent,new T.BoxGeometry(w,h,d),m,x,y,z)
}
export function sphere(parent,m,x,y,z,rx,ry=rx,rz=rx,n=20){
  const node=shape(parent,new T.SphereGeometry(1,n,Math.max(n/2|0,8)),m,x,y,z)
  node.scale.set(rx,ry,rz);return node
}
export function cylinder(parent,m,x,y,z,r1,r2,h,n=20){
  return shape(parent,new T.CylinderGeometry(r1,r2,h,n),m,x,y,z)
}
const up=v3(0,1,0),axis=v3()
export function align(object,a,b){
  axis.subVectors(b,a)
  object.position.copy(a).lerp(b,.5)
  object.scale.y=axis.length()
  if(object.scale.y>.0001)object.quaternion.setFromUnitVectors(up,axis.normalize())
  return object
}
export function line(parent,points,color,width=.02,closed=false){
  const curve=new T.CatmullRomCurve3(points,closed)
  return shape(parent,new T.TubeGeometry(curve,Math.max(8,points.length*3),width,6,closed),color.isMaterial?color:flat(color))
}
export function light(scene,color,intensity,x,y,z){
  const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);return l
}
export function studio(scene){
  const map=new T.TextureLoader().load(new URL('../assets/studio.webp',import.meta.url).href)
  map.colorSpace=T.SRGBColorSpace;map.mapping=T.EquirectangularReflectionMapping
  scene.environment=map;scene.environmentIntensity=1.36
  scene.add(new T.HemisphereLight(0xc1dfff,0x66556e,1.1))
  light(scene,0xfff4dc,2.15,-5,7,4);light(scene,0x9fcfff,3,3,5,-7)
}
export function batch(parent,geo,m,count,setup){
  const result=new T.InstancedMesh(geo,m,count)
  const unit=new T.Object3D()
  for(let i=0;i<count;i++){
    unit.position.set(0,0,0);unit.scale.set(1,1,1);unit.rotation.set(0,0,0)
    const c=setup(unit,i)
    unit.updateMatrix();result.setMatrixAt(i,unit.matrix)
    if(c!==undefined)result.setColorAt(i,col(c))
  }
  parent.add(result);return result
}
// Bake only the fixed pieces of one rigid part. Keep its parent transform,
// moving joints and transparent objects independent for animation and sorting.
export function rigid(root,moving=[]){
  const byMaterial=new Map()
  function visit(parent,base){
    for(const n of parent.children){
      if(moving.includes(n))continue
      n.updateMatrix()
      const local=base.clone().multiply(n.matrix)
      if(n.isGroup){visit(n,local);continue}
      if(!n.isMesh||n.isInstancedMesh||n.material.transparent)continue
      const parts=byMaterial.get(n.material)??[]
      parts.push([n,local]);byMaterial.set(n.material,parts)
    }
  }
  visit(root,new T.Matrix4())
  for(const [m,parts] of byMaterial){
    if(parts.length<2)continue
    const vertices=[],normals=[],uv=[],indices=[]
    for(const [n,local] of parts){
      const geo=n.geometry.clone().applyMatrix4(local)
      const {position,normal,uv:tex}=geo.attributes,offset=vertices.length/3
      for(const v of position.array)vertices.push(v)
      for(const v of normal.array)normals.push(v)
      for(const v of tex.array)uv.push(v)
      if(geo.index)for(const i of geo.index.array)indices.push(offset+i)
      else for(let i=0;i<position.count;i++)indices.push(offset+i)
      n.removeFromParent()
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geom.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geom.setIndex(indices);shape(root,geom,m)
  }
  return root
}
export function grain(){
  const r=random(117),sz=256,data=new Uint8Array(sz*sz*4)
  for(let i=0;i<data.length;i++)data[i]=r()*256
  const texture=new T.DataTexture(data,sz,sz,T.RGBAFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipMapLinearFilter
  texture.generateMipmaps=true;texture.needsUpdate=true
  return texture
}
export const noiseGLSL=`
uniform sampler2D uNoise;
float noise(vec2 p){vec2 i=floor(p);vec2 a=fract(p);a=a*a*(3.-2.*a);return texture2D(uNoise,(i+a+.5)/256.).r;}
float fb(vec2 p){mat2 rot=mat2(1.73,1.06,-1.06,1.73);float a=noise(p)*.55;p=rot*p;a+=noise(p)*.27;p=rot*p;a+=noise(p)*.13;return a+.05*noise(rot*p);}
float dust(){return (fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/210.;}
`
export function sky(scene,uniforms,fragmentShader){
  const s=shape(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:'varying vec2 vUv;uniform float uTime;uniform float uAspect;'+noiseGLSL+fragmentShader}))
  s.renderOrder=-999;s.frustumCulled=false;return s
}
export function radial(){
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d'),f=g.createRadialGradient(64,64,0,64,64,64)
  f.addColorStop(0,'#fff');f.addColorStop(.16,'#ffffff88');f.addColorStop(.48,'#ffffff2e');f.addColorStop(1,'#ffffff00')
  g.fillStyle=f;g.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
export function glow(parent,map,color,pos,size,opacity=1){
  const s=new T.Sprite(new T.SpriteMaterial({map,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  s.position.copy(pos);s.scale.setScalar(size);parent.add(s);return s
}
export function shadow(parent,map,x,y,z,rx,rz){
  const p=shape(parent,new T.PlaneGeometry(rx,rz),flat(0x090718,{map,opacity:.82,transparent:true,depthWrite:false}),x,y,z)
  p.rotation.x=-Math.PI/2;return p
}
export class World {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(45,1,.045,600)
  glowMap=radial()
  u={uTime:{value:0},uAspect:{value:1},uNoise:{value:grain()}}
  constructor(){this.camera.position.z=10}
  frame(t,aspect){this.u.uTime.value=t;this.u.uAspect.value=aspect
    if(this.camera.aspect!==aspect){this.camera.aspect=aspect;this.camera.updateProjectionMatrix()}}
  project(x,y,z=0){return v3(x,y,z).project(this.camera)}
  destroy(){
    const all=new Set([this.glowMap,this.u.uNoise.value,this.scene.environment])
    this.scene.traverse(n=>{
      if(n.isInstancedMesh)all.add(n)
      if(n.geometry)all.add(n.geometry)
      if(n.material)for(const m of [n.material].flat()){
        all.add(m);all.add(m.map);all.add(m.alphaMap)
      }
    })
    for(const o of all)o?.dispose()
    this.scene.clear()
  }
}
export class Spray {
  constructor(parent,amount=320,color=0xe4ffff){
    this.a=Array.from({length:amount},()=>({p:v3(0,-500,0),v:v3(),life:-1}))
    this.g=new T.BufferGeometry()
    this.pos=new T.BufferAttribute(new Float32Array(amount*3),3)
    this.g.setAttribute('position',this.pos)
    this.c=new T.Points(this.g,new T.PointsMaterial({size:.072,color,transparent:true,opacity:.82,depthWrite:false}))
    this.c.frustumCulled=false;this.index=0;parent.add(this.c)
  }
  burst(x,y,z,count=40,speed=5,drift=0){
    for(let i=0;i<count;i++){
      const a=this.a[this.index++%this.a.length],theta=Math.random()*6.28,rad=Math.random()*speed
      a.p.set(x,y,z);a.v.set(Math.sin(theta)*rad,Math.random()*speed*1.4+.4,Math.cos(theta)*rad+drift)
      a.life=.26+Math.random()*.64
    }
  }
  step(dt){
    this.a.forEach(({p,v,life},i)=>{
      if(life>0){v.y-=dt*17;p.addScaledVector(v,dt);this.a[i].life-=dt}
      else p.y=-500
      this.pos.setXYZ(i,p.x,p.y,p.z)
    })
    this.pos.needsUpdate=true
  }
}
