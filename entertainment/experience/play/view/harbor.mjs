import {T,rigid,v3,shape,group,mat,flat,box,cylinder,sphere,line,glow,batch,light,Spray} from './common.mjs'
import {Waterfront,boat} from './waterfront.mjs'
import {random,mix,clamp,ease,approach} from '../logic/base.mjs'
import {blast,sites,WARN} from '../logic/harbor.mjs'

function tentacle(scene,material,plates,ember,side,num){
  const rings=42,n=10,verts=[],faces=[]
  for(let i=0;i<=rings;i++)for(let k=0;k<n;k++){
    verts.push(0,0,0)
    if(i===rings)continue
    const a=i*n+k,b=i*n+(k+1)%n
    faces.push(a,b,b+n,b+n,a+n,a)
  }
  const geometry=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(verts,3)
  geometry.setAttribute('position',pos);geometry.setIndex(faces)
  const skin=shape(scene,geometry,material)
  skin.frustumCulled=false
  const talons=batch(scene,new T.ConeGeometry(1,1,5),plates,13,()=>{})
  const pads=batch(scene,new T.OctahedronGeometry(1),ember,13,()=>{})
  talons.frustumCulled=pads.frustumCulled=false
  const axis=v3(0,0,1),up=v3(0,1,0),unit=new T.Object3D(),normal=v3(),delta=v3()
  const curve=new T.CatmullRomCurve3(Array.from({length:6},()=>v3()))
  return (t,h,swipe,tx,home)=>{
    const k=side,r=num,f=t*.84+r*1.5+k
    const bend=1.05*Math.sin(f),outer=r===2
    const span=6.5+r*2.11,high=1.5+r*1.69+.86*Math.sin(f*1.3)
    const p=curve.points
    p[0].set(h.x+k*1.01,h.y-1.1,h.z+.42)
    p[1].set(h.x+k*2.7,1.22,-5-r)
    p[2].set(h.x+k*(4.29+r*.87),.61+1.09*Math.cos(f),-3-r*2.1)
    p[3].set(h.x+k*(span-.35),high*.63,-2.48-r*1.4)
    p[4].set(h.x+k*(span+.58+bend),high+1.71,-2.3+r)
    p[5].set(h.x+k*(span-1.46+1.23*Math.sin(f)),high+1.27+.44*Math.sin(f*2),-.46+r*.57)
    if(!r&&swipe>0){
      p[2].lerp(v3(h.x+k*4.03,3.1,-3.82),swipe)
      p[3].lerp(v3((tx+h.x)*.5+k*3,6.34,-2),swipe)
      p[4].lerp(v3(tx+k*1.48,4.98,1.16),swipe)
      p[5].lerp(v3(tx,.05,3.5),swipe)
    }
    const path=curve.getPoints(rings)
    for(let j=0;j<=rings;j++){
      const a=j/rings,q=path[j],w=(.074+Math.pow(1-a,.66))*1.08*(.94+.042*Math.sin(a*71))
      delta.subVectors(path[Math.min(j+1,rings)],path[Math.max(0,j-1)]).normalize()
      normal.crossVectors(axis,delta).normalize()
      const b=v3().crossVectors(delta,normal).normalize()
      for(let i=0;i<n;i++){
        const angle=2*Math.PI*i/n,m=Math.cos(angle)*w,l=Math.sin(angle)*w
        pos.setXYZ(j*n+i,q.x+m*normal.x+l*b.x,q.y+m*normal.y+l*b.y,q.z+m*normal.z+l*b.z)
      }
      if(j>=4&&(j-4)%3===0){
        const i=(j-4)/3
        unit.position.copy(q).addScaledVector(normal,-side*w*1.03)
        unit.scale.set(w*.34,w*1.2,w*.47)
        unit.quaternion.setFromUnitVectors(up,normal.clone().multiplyScalar(-side).addScaledVector(delta,.65).normalize())
        unit.updateMatrix();talons.setMatrixAt(i,unit.matrix)
        unit.position.copy(q).addScaledVector(b,w*.979)
        unit.scale.set(w*.146,w*.233,w*.12);unit.updateMatrix();pads.setMatrixAt(i,unit.matrix)
      }
    }
    talons.instanceMatrix.needsUpdate=pads.instanceMatrix.needsUpdate=pos.needsUpdate=true
    geometry.computeVertexNormals()
  }
}
function leviathan(view){
  const g=group(view.scene)
  const armor=mat(0x182633,.33,.59,{side:T.DoubleSide}),edge=mat(0x384854,.37,.68)
  const hot=mat(0xff4805,.3,.45,{emissive:0xff3908,emissiveIntensity:1.23})
  const black=mat(0x0b1017,.65,.41)
  const ivory=mat(0xe4bd94,.47,.41),eye=flat(0xfff7bb)
  const tentacles=[]
  sphere(g,armor,0,.22,-.42,2.53,3.03,2.04,44)
  const head=sphere(g,edge,0,1,-.83,2.33,2.91,1.85,30);head.rotation.x=-.31
  for(let i=-6;i<=6;i++){
    const a=i*.241
    const spike=cylinder(g,armor,Math.sin(a)*2.12,2.23+Math.cos(a)*.93,-.3,.036,.413,1.93+Math.cos(i*2)*.51,6)
    spike.rotation.z=-a*.73;spike.rotation.x=-.61
    const scale=sphere(g,armor,Math.sin(a)*1.89,1.24+.42*Math.cos(i*.53),.22+Math.cos(a)*1.42,.39,1.49,.264,12)
    scale.rotation.z=-a*.45;scale.rotation.x=-.39
  }
  for(const s of [-1,1]){
    const socket=sphere(g,black,1.19*s,.22,1.42,1.068,.49,.423);socket.rotation.z=s*.38
    const iris=sphere(g,hot,1.22*s,.175,1.729,.761,.242,.24);iris.rotation.z=s*.43
    sphere(g,eye,1.15*s,.135,1.93,.194,.18,.096)
    const brow=sphere(g,edge,s*1.31,.721,1.64,1.426,.347,.393,14)
    brow.rotation.z=.437*s
    glow(g,view.glowMap,0xff3905,v3(1.14*s,.12,2.046),2.45,.83)
    for(let i=0;i<4;i++){
      const plate=sphere(g,edge,s*(1.92-i*.19),.34-i*.41,.74+i*.085,.47,.84,.63,12)
      plate.rotation.z=-.49*s
      const fang=cylinder(g,i%3===1?edge:ivory,s*(1.78-i*.382),-1.84-.12*i,1.316,.29,.018,1.92-i*.19,7)
      fang.rotation.z=-s*.19
    }
    for(let i=0;i<3;i++)tentacles.push(tentacle(view.scene,armor,edge,hot,s,i))
  }
  for(let j=-3;j<=3;j++){
    const gait=sphere(g,armor,j*.337,-1.15,1.75,.296,.991,.325,10)
    gait.rotation.z=j*.23
    sphere(g,hot,j*.31,-.99,2.064,.041,.31,.037)
  }
  return {head:rigid(g),arms:tentacles,hot}
}
function breaker(scene){
  // A curved front, advancing crest and foam share the same hit-plane z as the boat.
  const uniforms={time:{value:0},energy:{value:0}}
  const surface=shape(scene,new T.PlaneGeometry(19.6,1,144,18),new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform float energy,time;
      varying vec2 vUv;
      varying float cap;
      void main(){
        vUv=uv;
        float q=uv.y,x=position.x;
        float a=x*2.7+time*3.;
        float height=1.4+.134*sin(a)+.077*sin(4.*a-time*6.)+.057*cos(x*17.);
        vec3 p=vec3(x,q*height*energy,.48*sin(q*3.12)-1.34*pow(1.-q,3.)+.09*sin(a*.64));
        cap=sin(a*5.41)*sin(a*2.27+q*4.)*.049;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float cap;
      uniform float time,energy;
      void main(){
        float q=vUv.y;
        float froth=sin(vUv.x*412.+q*4.+sin(time*15.+vUv.x*74.))*.021;
        vec3 c=mix(vec3(.016,.107,.44),vec3(.036,.81,1.),q+.15*sin(31.*q+cap*4.+time*4.));
        c+=vec3(.8,.97,1.)*smoothstep(.81,.92,q+cap+froth);
        gl_FragColor=vec4(c,(.62+.37*q)*min(1.,3.*energy));
      }`}))
  surface.frustumCulled=false
  surface.renderOrder=2
  return (v,t)=>{
    surface.visible=v>=0&&v<=1.34
    if(!surface.visible)return
    uniforms.time.value=t
    uniforms.energy.value=ease(v*3.9)*(1-ease((v-1.02)/.31))
    surface.position.set(0,.05,3.53+(v-1)*7.06)
  }
}

export class Harbor extends Waterfront{
  async init(){
    this.startWater(1)
    const r=random(914),scene=this.scene
    this.beast=leviathan(this)
    this.light=new T.PointLight(0xff5511,54,16);scene.add(this.light)
    this.spray=new Spray(scene,554)
    this.fire=new Spray(scene,410,0xff751b)
    this.last=null;this.punch=0;this.tx=0
    const metal=mat(0x403d45,.65,.52),slate=mat(0x27384a),emit=flat(0xffb849),beacon=flat(0xfff3bf)
    this.piers=sites.map((x,i)=>{
      const g=group(scene,x,0,-.78),h=(i%3===0?2:1.66)+r()*.8
      box(g,slate,0,.21,0,2.016,.49,2.08)
      box(g,metal,0,h*.52,0,1.65,h,1.61)
      for(let j=0;j<4;j++){
        box(g,j%3===0?emit:slate,0,.66+j*.291,.815,1.42,.103,.086)
      }
      box(g,slate,0,h,0,1.94,.23,1.87)
      for(const s of [-1,1])cylinder(g,metal,.61*s,h+.362,0,.082,.17,.73,12)
      const lamp=sphere(g,beacon,0,h+.183,0,.141)
      glow(g,this.glowMap,0xff922d,v3(0,h+.28,.13),1.45,.81)
      return rigid(g)
    })
    this.rider=boat(scene,mat(0xed4f19),mat(0xffebbe),mat(0x143138,.16,.8))
    this.rider.scale.setScalar(.74)
    this.rider.rotation.y=Math.PI
    this.wave=breaker(scene)
    this.range=[]
    for(let j=0;j<2;j++){
      const m=flat(0xf81e0f,{transparent:true,opacity:.5,depthWrite:false})
      const p=group(scene,0,.082,3.53)
      box(p,m,0,0,-1.15,2,.044,5.14)
      const edges=flat(0xff8a69)
      const danger=box(p,edges,0,.059,0,2,.077,.178)
      const arrows=group(p)
      for(const s of [-1,1]){
        box(p,edges,s,.041,-1.15,.041,.093,5.14)
        for(const q of [-1,1])box(arrows,edges,s*.15,.069,q*1.19-.57,.39,.047,.153).rotation.y=s*.69
      }
      this.range.push({p,m,danger,arrows,edges})
    }
    this.aim=group(scene)
    for(const s of [-1,1]){
      box(this.aim,beacon,s*.96,0,0,.062,.74,.06)
      box(this.aim,beacon,0,s*.52,0,.57,.05,.05)
    }
    const orb=shape(this.aim,new T.OctahedronGeometry(.126),emit)
    this.buoy=group(scene)
    cylinder(this.buoy,mat(0xf85722),0,.21,0,.231,.373,.41)
    cylinder(this.buoy,beacon,0,.46,0,.18,.227,.13)
    shape(this.buoy,new T.OctahedronGeometry(.241),flat(0xafffea),0,.921,0)
    this.buoyHalo=shape(this.buoy,new T.TorusGeometry(.534,.065,6,28),flat(0x31ffc9),0,.1,0)
    this.buoyHalo.rotation.x=Math.PI/2
    glow(this.buoy,this.glowMap,0x58ffce,v3(0,.92,0),1.86,.9)
    this.mark=glow(scene,this.glowMap,0xff4c08,v3(),5.65,.87)
    this.atmosphere=batch(scene,new T.OctahedronGeometry(.026,0),emit,310,o=>{
      o.position.set((r()-.5)*36,r()*15-1,(r()-.5)*21)
      o.scale.set(r(),1+r()*1.38,r())
    })
  }
  render(g,{t,dt,aspect,home,reduced}){
    this.frame(t,aspect)
    const mobile=aspect<1,raid=home||g.stage==='raid'||g.stage==='empty'||g.stage==='switch'
    const hero=home&&!mobile?3.42:0
    const aim=home?Math.sin(t*.91)*4.73:g.aim
    const hit=raid?g.tape.at(-1):g.impacts.at(-1)
    if(hit&&hit!==this.last){
      this.last=hit;this.punch=1;this.tx=hit.x
      this.u.uImpact.value.set(hit.x,3.6,0)
      if(hit.kind==='wave'&&raid)this.waveAt=t
      for(const [x] of blast(hit)){
        this.spray.burst(x,0,3.4,126,7.6)
        this.fire.burst(x,.83,-.76,95,6.4)
      }
    }
    if(raid&&g.tape.length===0){this.last=null;this.waveAt=undefined}
    const surf=raid?this.waveAt===undefined?-1:(t-this.waveAt)*1.52:
      !g.hull?-1:g.impacts.at(-1)?.kind==='wave'&&g.age-g.impacts.at(-1).time<.37?
        1+(g.age-g.impacts.at(-1).time)/WARN:
        g.incoming?.kind==='wave'?1-g.countdown/WARN:-1
    this.wave(home?-1:surf,t)
    const idle=home?.16+.11*Math.sin(t*.73):0
    this.punch=Math.max(0,this.punch-dt*1.97)
    this.u.uImpact.value.z+=dt
    this.u.uSun.value=-.317
    this.u.uGlare.value=this.punch**2
    const next=raid||!g.hull?null:g.incoming,progress=next?clamp(1-g.countdown/WARN):0
    const h=this.beast.head
    h.position.set(hero+(raid?aim:g.replayAim)*.32,4.88+.31*Math.sin(t*1.67)-this.punch*1.31,-7.1)
    h.rotation.set(.045*Math.sin(t)+this.punch*.24,.14*Math.sin(.625*t),.055*Math.sin(t*.81))
    this.beast.hot.emissiveIntensity=1.31+progress*1.69+.22*Math.sin(t*3)
    const destinations=hit?.kind==='fork'?blast(hit).map(p=>p[0]):[this.tx,this.tx]
    this.beast.arms.forEach((fn,i)=>fn(t,h.position,this.punch>0?ease(clamp(this.punch*1.37)):idle,destinations[i<3?0:1],home))
    this.light.position.set(h.position.x,3.4,-1.67)
    this.light.intensity=45+progress*144+this.punch*213
    this.mark.position.set(this.tx,.65,3.5)
    this.mark.material.opacity=.94*this.punch
    this.spray.step(dt);this.fire.step(dt)
    this.piers.forEach((q,j)=>{
      const target=g.buildings.has(j)?1:0
      q.rotation.z=approach(q.rotation.z,target*(j%2?.69:-.47),5.1,dt)
      q.position.y=approach(q.position.y,target*-3.19,4.13,dt)
      q.visible=raid||!g.buildings.has(j)
    })
    this.aim.visible=raid&&!home;this.aim.position.set(aim,2.19,.58)
    this.aim.scale.setScalar(g.cooldown>0?.69:1)
    const zones=raid?g.nextKind==='fork'?blast({kind:'fork',x:aim}):[[aim,1.16]]:next?blast(next):[]
    this.range.forEach(({p,m,danger,arrows,edges},i)=>{
      p.visible=!!zones[i]&&!home&&(raid||progress>0)
      if(!p.visible)return
      const [x,r]=zones[i]
      const blue=next?.kind==='wave'
      p.position.x=x;p.scale.x=r
      p.position.z=raid?1.87:3.53
      m.color.set(blue?0x18b4f7:0xf81321)
      edges.color.set(blue?0x8ffaff:raid?0xffb685:0xffb5a5)
      arrows.visible=!raid&&!blue
      m.opacity=raid?.32:blue?.21:.63+.26*progress
      danger.position.z=raid?0:3.68*(progress-1)
      danger.visible=!blue
      arrows.position.z=-.25+Math.sin(t*8)*.29
    })
    this.buoyHalo.scale.setScalar(.98+.17*Math.cos(t*7))
    this.buoy.visible=!raid&&g.hull>0&&g.buoy!==null;this.buoy.position.set(g.buoy||0,.05+.073*Math.sin(4*t),3.49)
    this.rider.visible=!raid;this.rider.position.set(g.x,g.y+.09+.07*Math.sin(t*4),3.53)
    this.rider.rotation.z=g.speed*.022+g.sank*2.27
    this.rider.rotation.x=.09*Math.sin(t*3.54)
    this.u.uPlayer.value.copy(this.rider.position);if(raid)this.u.uPlayer.value.y=80
    this.atmosphere.rotation.z=.21*Math.sin(t*.46);this.atmosphere.position.y=Math.sin(t*.94)
    const shake=reduced?0:g.shake**2*.156
    const wide=home?17.2:raid?21.2:17.4
    const z=home?(mobile?23:18.41):Math.max(22.5,(wide+1.2)/(.814*aspect)+3.68)
    const offset=raid?0:3.42
    this.placeCamera(shake*Math.sin(t*57),home?3.32:6.67+offset+shake*Math.sin(t*94),z,0,home&&mobile?-.31:3.11,-2)
  }
}
