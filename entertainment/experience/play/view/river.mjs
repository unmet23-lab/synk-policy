import {T,rigid,v3,group,box,sphere,cylinder,line,shape,mat,flat,glow,batch,align,light,shadow,Spray} from './common.mjs'
import {Waterfront,boat} from './waterfront.mjs'
import {skipper} from './skipper.mjs'
import {bridges,vessels,ferry,FINISH} from '../logic/river.mjs'
import {clamp,ease,approach,mix,random} from '../logic/base.mjs'

function bridge(scene,b,colors){
  const p=group(scene,0,0,-b.z)
  const {rock,steel,rail,light,cyan}=colors
  const H=12.68
  for(let side of [-1,1]){
    const x=b.x+side*(b.span+.55)
    box(p,rock,x,H*.45,0,1.29,H*1.08,2.48)
    box(p,steel,x,H*.87,0,1.925,H*.18,2.98)
    box(p,rail,x,H,0,2.18,.61,3.61)
    const arch=[v3(b.x,11.86,1.04),v3(b.x+side*b.span*.63,11.6,1.04),v3(x,9.22,1.04)]
    line(p,arch,light,.066)
    box(p,cyan,x-side*.49,5.26,1.31,.137,9.63,.12)
    box(p,rail,x,2.18,1.336,1.36,.65,.18)
    box(p,light,x,.844,1.431,1.42,.18,.16)
    for(const offset of [11,22]){
      const px=x+side*offset
      box(p,rock,px,H*.5,0,1.42,H,2.81)
      box(p,rail,px,H*.92,0,2.09,H*.166,2.95)
    }
    if(b.i%2===0){
      const tower=x+side*6
      box(p,rock,tower,H+5,0,.652,11.8,.71)
      line(p,[v3(b.x,14.3,0),v3(tower-side*6,15.29,0),v3(tower,23.6,0),v3(tower+side*7,16.27,0),v3(tower+side*13,14.31,0)],steel,.108)
    }
  }
  box(p,steel,0,H,0,90,1.15,3.64)
  box(p,rail,0,H+.539,0,90,.19,3.95)
  box(p,light,0,H+.58,1.988,90,.038,.011)
  batch(p,new T.BoxGeometry(1,1,1),rail,65,(o,i)=>{
    o.position.set((i-32)*1.35,H+.89,1.76);o.scale.set(.081,.69,.083)
  })
  box(p,steel,0,H+1.242,1.76,90,.064,.085)
  batch(p,new T.SphereGeometry(.084,6,4),light,54,(o,i)=>{o.position.set((i-27)*1.29,H-.39,1.91)})
  // The paired chevrons show which span carries the bonus.
  for(const s of [-1,1]){
    const x=b.x+s*(b.span-1)
    for(const a of [-1,1])box(p,cyan,x,2.56+a*.43,1.59,.218,1.35,.22).rotation.z=-s*a*.74
  }
  return rigid(p)
}
function seoul(scene){
  const p=group(scene,0,0,-131),obsidian=mat(0x25273a),pearl=mat(0xb3aeb1)
  const red=flat(0xff7250),warm=flat(0xffdd98)
  cylinder(p,pearl,0,16.17,0,.284,.677,17.11)
  cylinder(p,obsidian,0,24.49,0,1.38,.92,1.64)
  cylinder(p,pearl,0,25.84,0,.894,1.51,1.11)
  cylinder(p,red,0,30.08,0,.087,.21,10)
  for(let j=0;j<3;j++)cylinder(p,warm,0,24.37+.398*j,0,1.48,1.48,.108)
  for(let j=0;j<5;j++)cylinder(p,pearl,0,26.39+j*1.7,0,.25,.28,.832)
  sphere(p,red,0,35.22,0,.229)
  const r=random(33)
  batch(p,new T.IcosahedronGeometry(1,2),mat(0x3e414e),23,(o,i)=>{
    const x=(i-11)*4.3
    o.position.set(x,-3,-6+r()*5)
    o.scale.set(13,13+5.12*Math.cos(x*.146)+r()*2.2,12)
  })
  return rigid(p)
}
function arcJets(scene){
  const p=group(scene),N=6500
  const geo=new T.BufferGeometry()
  const color=[],points=[],r=random(39)
  for(let j=0;j<N;j++){
    color.push(...new T.Color().setHSL(.53+.392*(j%13)/13,.72,.69).toArray())
    points.push(r(),r(),r())
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const m=new T.ShaderMaterial({
    uniforms:{time:{value:0}},depthWrite:false,transparent:true,vertexColors:true,
    blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 tint;uniform float time;
      void main(){
        float a=fract(position.y+time*.771);
        float i=floor(position.x*27.);
        float side=position.z>.5?1.:-1.;
        float x=side*(19.-a*(15.+3.*sin(time+i*.41))+sin(position.z*42.)*.44*a);
        float y=.48+4.*a*(1.-a)*(6.6+1.53*sin(time+i*.46)+position.z*1.1);
        vec4 e=modelViewMatrix*vec4(x,y,-i*1.78,1.);
        gl_Position=projectionMatrix*e;gl_PointSize=clamp(130./(-e.z),1.,8.);
        tint=color;
      }`,
    fragmentShader:'varying vec3 tint;void main(){gl_FragColor=vec4(tint,(1.-smoothstep(.13,.48,length(gl_PointCoord-.5)))*.77);}'})
  const mesh=new T.Points(geo,m);mesh.frustumCulled=false;p.add(mesh);return p
}
export class River extends Waterfront {
  async init(){
    this.startWater(0)
    const scene=this.scene,r=random(42)
    this.tower=seoul(scene)
    const steel=mat(0x414555),rail=mat(0xad402b),rock=mat(0x88726a),lamp=flat(0xffc777),cyan=flat(0xb1fcff)
    this.bridges=bridges.map(b=>bridge(scene,b,{steel,rail,rock,light:lamp,cyan}))
    this.ships=vessels.map(()=>boat(scene,mat(0x233556),mat(0xe1dbcb),mat(0x243a46)))
    this.jet=[arcJets(scene),arcJets(scene),arcJets(scene)]
    for(const s of [-1,1]){
      box(scene,steel,s*18.91,.15,-73,6.1,1.22,186)
      box(scene,lamp,s*15.886,.68,-73,.122,.069,186)
      const p=group(scene,s*16.71,0,0)
      batch(p,new T.CylinderGeometry(1,1,1,6),rock,24,(o,i)=>{o.position.set(0,2.36,-7*i);o.scale.set(.051,3.44,.051)})
      batch(p,new T.SphereGeometry(.145,6,5),lamp,24,(o,i)=>o.position.set(0,4.15,-7*i)&&0xffb054)
      batch(p,new T.IcosahedronGeometry(1,1),mat(0x1b3744),85,(o,i)=>{
        o.position.set(s*1.49,1,-i*1.9);o.scale.set(1.26,.61+r()*1.73,1.53)
      })
      ;(this.banks??=[]).push(p)
    }
    this.rig=group(scene)
    this.spin=group(this.rig)
    this.base=group(this.spin,0,-.88,0)
    this.stone=group(this.base)
    this.pilot=skipper(this.base)
    const colors=[0xff9a3d,0x83fff7]
    this.flares=colors.map((c,i)=>{
      const f=group(scene)
      const mesh=shape(f,new T.PlaneGeometry(.055,5.7),flat(c,{transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}))
      mesh.rotation.x=-Math.PI/2
      return f
    })
    const geo=new T.IcosahedronGeometry(1,4)
    const positions=geo.attributes.position
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
      const s=.89+.04*Math.sin(x*3+y*4+z*7)+.023*Math.cos(z*5.5+x*11)
      positions.setXYZ(i,x*s*.84,y*s*.268,z*s*.63)
    }
    geo.computeVertexNormals()
    shape(this.stone,geo,mat(0x192736,.264,.23))
    const stripe=[]
    for(let j=0;j<42;j++){
      const a=2*Math.PI*j/42,x=Math.cos(a),z=Math.sin(a)
      const s=.894+.04*Math.sin(x*3+z*7)+.023*Math.cos(z*5.5+x*11)
      stripe.push(v3(x*s*.84,.009*Math.sin(a*5),z*s*.63))
    }
    line(this.stone,stripe,mat(0xffdcc7,.34,.13),.031,true)
    this.trail=new Spray(scene,330)
    this.spark=glow(scene,this.glowMap,0x83eeff,v3(),3.18,.48)
    this.pad=shadow(scene,this.glowMap,0,.06,0,2.98,2.4)
    this.pace=group(scene)
    for(const s of [-1,1]){
      box(this.pace,cyan,s*.88,.045,.33,.113,.061,1.16).rotation.y=s*.46
      box(this.pace,lamp,s*1.15,.045,-.25,.12,.052,.44).rotation.y=s*.46
    }
    this.prev=-1;this.hop=0;this.cx=0
  }
  render(g,{t,dt,aspect,home,reduced}){
    this.frame(t,aspect)
    const mobile=aspect<1
    const flight=g.stage==='flight'?g.age:g.stage==='win'?4.18:0
    const soaring=ease(flight/2.63)
    const z=home?33+(t*1.36)%29:g.z+flight*21.2,night=home?.21:ease((g.z-305)/915)
    const x=home?(mobile?.18:2.21)+.18*Math.sin(t*.822):g.x*(1-soaring)
    const step=Math.max(0,Math.sin(t*2.86))
    const y=home?.24+.76*step:flight?mix(g.finishHeight,27+.54*Math.sin(3*t),soaring)+.21:g.y+.21
    if(this.run!==g){
      this.run=g;this.prev=-1;this.hop=home?0:y;this.cx=0
      this.u.uImpact.value.set(0,0,12)
      for(const particle of this.trail.a)particle.life=-1
    }
    this.u.uSun.value=home?.109:-.113
    this.flow(z)
    this.banks.forEach(p=>p.position.z=z%7)
    this.u.uNight.value=night
    this.u.uPlayer.value.set(x,y,0)
    this.scene.fog.color.copy(new T.Color(0xdf9a83).lerp(new T.Color(0x18265b),night))
    this.key.color.copy(new T.Color(0xffcb89).lerp(new T.Color(0x88c7ff),night))
    this.key.intensity=3.09+g.boost
    this.bridges.forEach((q,i)=>{q.position.z=z-bridges[i].z;q.visible=q.position.z> -156&&q.position.z<10})
    this.ships.forEach((q,i)=>{
      q.position.z=z-vessels[i].z;q.visible=q.position.z> -127&&q.position.z<9
      q.position.x=ferry(i,g.t);q.rotation.y=Math.cos(g.t*.46+i*1.95)>0?-1.55:1.55;q.position.y=.06*Math.sin(t*2+i)
    })
    this.jet.forEach((q,i)=>{
      q.position.z=z-[516,886,1358][i];q.visible=q.position.z> -130&&q.position.z<58
      q.children[0].material.uniforms.time.value=t
    })
    this.tower.position.x=home?7.39:11*Math.sin(z*.005)
    if(this.prev!==g.jumps){
      if(this.prev>=0){
        this.trail.burst(x,0,0,g.hit>0?102:33,5.72,6)
        this.u.uImpact.value.set(x,0,0)
      }
      this.prev=g.jumps
    }
    this.u.uImpact.value.z+=dt
    this.u.uImpact.value.y+=dt*g.speed*.42
    this.pad.position.x=x;this.spark.position.set(x,y-.13,-.42)
    this.spark.material.opacity=(home?.2:.084)+g.splash*.36+g.boost*.19
    this.pace.position.x=x;this.pace.scale.setScalar(.94+clamp(g.toWater)*.74);this.pace.visible=!home&&g.vy<0
    const lean=home?.32*Math.sin(t*1.17):clamp(g.velocity/15.4,-1,1)
    const size=home?(mobile?.97:1.21):mobile?1.13:.93
    const airTime=g.air>0?clamp(1-g.toWater/g.air):0
    const u=g.spin&&!home&&!flight&&!reduced?ease((airTime-.12)/.76):0
    this.rig.position.set(x,y+.88*size,0)
    this.rig.rotation.y=home?2.52+.21*Math.sin(t*1.39):-.28*lean+soaring*2.84
    this.rig.scale.setScalar(size)
    this.spin.rotation.set(-Math.PI*2*u,.16*Math.sin(t*2.3),-.23*lean+.044*Math.sin(t*2.46))
    this.stone.rotation.set(.023*Math.sin(t*2.3),t*3.15,-.022*Math.cos(t*1.76))
    this.pilot(t,lean,home?1-step:flight?0:clamp(1-g.y*.61),flight?1:clamp(g.y*.32),home?-.37:0)
    this.flares.forEach((f,i)=>{
      f.visible=!!(flight||g.boost)&&!reduced
      f.position.set(x+(i-.5)*1.09,y,2.91);f.rotation.y=lean*-.31
      f.rotation.x=flight?soaring*.12:g.vy*.014
    })
    if((home||y<.5||g.boost>0)&&dt>0)this.trail.burst(x,0,0,4,2.63,7)
    this.trail.step(dt)
    this.hop=approach(this.hop,home?0:y,10,dt)
    this.cx=approach(this.cx,home?0:g.x*(mobile?.95:.72),6.7,dt)
    const shake=reduced?0:g.shake*.14*Math.cos(t*57)
    const d=home?(mobile?8.27:6.35):mobile?12.19:9.14
    this.camera.fov=home?49:55+(reduced?0:g.boost*1.71);this.camera.updateProjectionMatrix()
    const high=mix(3.27+this.hop*.635,y+3.64,soaring)
    const target=high-(d+15)*(.201+.076*soaring)
    const heroY=home?(mobile?-1.11:2.52):mix(target,y+1.45,soaring)
    this.placeCamera(this.cx+shake+soaring*3.8,home?2.14:high,d,this.cx,heroY,-15*(1-soaring))
    this.camera.rotateZ(reduced?0:g.velocity*-.0029)
  }
}
