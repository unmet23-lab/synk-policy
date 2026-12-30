import {T,rigid,World,v3,shape,box,cylinder,sphere,group,studio,sky,mat,flat,batch,glow,shadow,line,light,align,Spray} from './common.mjs'
import {random,mix,approach,clamp,ease} from '../logic/base.mjs'
import {heightAt,dock,SHOULDER,PALM,REACH} from '../logic/climb.mjs'

const clouds=`
uniform float uDusk;
float mountains(float x,float level,float k){
  float f=fb(vec2(x*6.+k,1.73*k));
  float h=level+f*.38;
  return smoothstep(-.001,.001,h-vUv.y);
}
void main(){
  float t=uTime*.012;
  vec2 p=vec2((vUv.x-.5)*uAspect,vUv.y);
  float sun=length(vec2(p.x+.378,p.y-.739));
  float haze=fb(p*vec2(3.,6.)+vec2(t,0.));
  float alt=smoothstep(.12,1.,p.y);
  vec3 c=mix(vec3(1.,.88,.679),vec3(.236,.61,.737),alt);
  c=mix(c,mix(vec3(1.,.585,.36),vec3(.146,.19,.36),alt),uDusk);
  c+=vec3(1.,.743,.473)*(.54*exp(-sun*5.)+1.-smoothstep(.068,.070,sun));
  c+=vec3(.86,.821,.704)*smoothstep(.43,.82,fb(vec2(p.x*2.7+t*1.8,p.y*12.+haze)))*.39;
  for(int j=0;j<4;j++){
    float i=float(j);
    float m=mountains(p.x,.45-.086*i,31.4+i*19.);
    c=mix(c,mix(vec3(.354,.561,.624),vec3(.212,.231,.309),uDusk),m*(.38+.086*i));
    float w=fb(vec2(p.x*4.8+t,p.y*14.6)+vec2(i*3.,haze));
    c=mix(c,vec3(1.,.962,.873)-vec3(.06,.22,.29)*uDusk,m*smoothstep(.21,.86,w-.17+.82*(.54-p.y)));
  }
  c=mix(c,vec3(.81,.877,.859),smoothstep(.15,.49,.47-p.y)*.81);
  gl_FragColor=vec4(c+dust(),1.);
}`

// The sun sets behind the summit as paper lanterns rise from both hands.
function lanterns(scene,r,glowMap){
  const flame=mat(0xffdb76,.42,0,{emissive:0xff8725,emissiveIntensity:1.65})
  const shell=mat(0xe35e21,.68,0,{emissive:0xff5818,emissiveIntensity:.88})
  const rim=flat(0x75210e)
  const cloud=group(scene)
  const lamps=[]
  for(let i=0;i<36;i++){
    const a=group(cloud),s=i%2?1:-1
    const radius=.12+r()*.084
    cylinder(a,i%3?flame:shell,0,0,0,radius*.86,radius,radius*1.68,8)
    for(const j of [-1,1])cylinder(a,rim,0,j*radius*.84,0,radius*.66,radius*.66,.029,8)
    glow(a,glowMap,i%3?0xffb748:0xff5818,v3(),radius*9).material.opacity=.52
    lamps.push({a,s,x:1.65+r()*7.6,y:-2+r()*5,z:-1.9-r()*9,b:r()*4.7,v:r()*.9+1.98})
  }
  cloud.visible=false
  return time=>{
    cloud.visible=time>0
    if(!cloud.visible)return
    for(const {a,s,x,y,z,b,v} of lamps){
      a.position.set(s*x+.3*Math.sin(time+b),y+time*v,z)
      a.rotation.z=.18*Math.sin(time*2+b)
      a.scale.setScalar(ease(time*1.6))
    }
  }
}

// A ribbon between the palms bends down to the point where the giant
// catches the rider. Its recoil and the hero's bounce share one clock.
function rescueSilk(scene){
  const n=48,geo=new T.BufferGeometry(),map=[]
  const positions=new T.BufferAttribute(new Float32Array((n+1)*6),3)
  geo.setAttribute('position',positions)
  for(let i=0;i<2*n;i+=2)map.push(i,i+1,i+2,i+2,i+1,i+3)
  geo.setIndex(map)
  const band=shape(scene,geo,flat(0xffe38b,{side:T.DoubleSide,transparent:true,depthWrite:false}))
  band.frustumCulled=false
  return (g,x,y,reduced)=>{
    const u=g.t-g.savedAt,lift=Math.min(g.left,g.right),rebound=u<.84
    band.visible=g.stage!=='celebrate'&&g.stage!=='win'&&g.floor!=='crown'&&(rebound||(!g.saved&&lift>.32))
    if(!band.visible)return
    const release=ease(u/.84)
    const strength=rebound?1-release:ease((lift-.32)*3.6)
    const hx=rebound?g.catchX:g.endangered?x:0
    const hy=rebound?g.catchY+(reduced?0:1.32*Math.sin(Math.PI*release)):g.endangered?y-.11:-.42
    band.material.opacity=strength*(rebound?.96:.73)
    for(let i=0;i<=n;i++){
      const direction=i>n/2?1:-1,k=Math.abs(2*i/n-1)
      const dx=mix(hx,direction*PALM,k)
      const dy=mix(hy,heightAt(g,direction*PALM)+.11,k*k)
      const width=(.041+.047*(1-k)+.065*(rebound?strength:0))
      positions.setXYZ(2*i,dx,dy-width,.21)
      positions.setXYZ(2*i+1,dx,dy+width,.21)
    }
    positions.needsUpdate=true
  }
}

function performer(parent,world,rng){
  const body=group(parent)
  const geo=new T.SphereGeometry(1,60,44)
  const a=geo.attributes.position
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),s=a.getY(i),z=a.getZ(i),angle=Math.atan2(z,x)
    const r=s<0?(.34-.06*s+.015*Math.sin(angle*9))/Math.max(.09,Math.hypot(x,z)):.34
    const f=s<-.925?Math.sqrt(clamp(1-((s+.925)/.075)**2)):1
    const y=s<0?.435+.39*s+.029*Math.sin(9*angle)*s**4:.435+s*.389
    a.setXYZ(i,x*r*f,y,z*r*f)
  }
  geo.computeVertexNormals()
  const red=mat(0xfa553b,.98,0,{emissive:0x621507})
  shape(body,geo,red)
  const pupil=mat(0x0d0c0c,.3,.12)
  for(const i of [-1,1])sphere(body,pupil,i*.13,.543,.291,.045,.048,.048)
  const wool=new T.BufferGeometry(),points=[]
  for(let i=0;i<3500;i++){
    const angle=rng()*Math.PI*2,s=rng()*1.9-.9,r=(s<0?.34-.06*s+.015*Math.sin(angle*9):.34*Math.sqrt(1-s*s))+.012*rng()
    points.push(Math.cos(angle)*r,s<0?.435+.39*s+.029*Math.sin(9*angle)*s**4:.435+s*.389,Math.sin(angle)*r)
  }
  wool.setAttribute('position',new T.Float32BufferAttribute(points,3))
  body.add(new T.Points(wool,new T.PointsMaterial({color:0xffab87,size:.006,transparent:true,opacity:.32})))
  const stitch=new T.CylinderGeometry(.005,.005,.047,4)
  batch(body,stitch,flat(0xffdcac),42,(o,k)=>{
    const b=k*Math.PI*2/42,r=.396+.015*Math.sin(9*b)
    o.position.set(Math.cos(b)*r,.119+.02*Math.sin(b*9),Math.sin(b)*r)
    o.rotation.order='YXZ';o.rotation.y=-b;o.rotation.x=Math.PI/2-.39*Math.cos(9*b)
  })
  return body
}

function pine(parent,x,y,z,sz,rng,red){
  const p=group(parent,x,y,z);p.scale.setScalar(sz)
  const bark=mat(0x523e32)
  const limb=(a,b,r)=>align(cylinder(p,bark,0,0,0,r*.59,r,1,7),v3(...a),v3(...b))
  limb([0,0,0],[.14,.8,0],.105)
  limb([.14,.8,0],[-.14,1.18,0],.066)
  limb([-.14,1.18,0],[.084,1.56,0],.05)
  limb([.08,.62,0],[-.62,.98,.1],.055)
  limb([-.11,1.16,0],[.59,1.29,0],.05)
  const colors=red?[0xd44622,0xfc7941,0xb13422]:[0x164942,0x426555,0x244037]
  batch(p,new T.IcosahedronGeometry(1,1),mat(0xffffff),114,(o,i)=>{
    const k=i%3,r=.16+rng()*.23
    o.position.set([-.65,.57,.01][k]+(rng()-.5)*.87,[1,1.34,1.65][k]+rng()*.19,(rng()-.5)*.73)
    o.scale.set(r,.42*r,.94*r);o.rotation.z=(rng()-.5)*.5
    return colors[Math.floor(rng()*3)]
  })
  rigid(p)
}
function roof(parent,y,w,m){
  const p=group(parent,0,y,0)
  const geo=new T.BoxGeometry(w,.115,w*.72,18,1,10),attr=geo.attributes.position
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),z=attr.getZ(i)
    attr.setY(i,attr.getY(i)+.078*w*(Math.abs(x)/(.5*w))**2+.212*w*clamp(1-Math.abs(z)/(.36*w))**1.55)
  }
  geo.computeVertexNormals();shape(p,geo,m)
  box(p,m,0,w*.213,0,w*1.026,.109,.11)
  return p
}
function pagoda(parent,y,ink,timber,brass){
  const p=group(parent,0,y,0)
  for(const x of [-.82,.82])for(const z of [-.45,.45])cylinder(p,timber,x,.462,z,.066,.085,.94,10)
  box(p,timber,0,.91,0,2.06,.16,1.34)
  roof(p,1.01,2.78,ink)
  for(const x of [-1.19,1.19])cylinder(p,brass,x,.94,.8,.05,.084,.21,10)
  return p
}
function stone(parent,x,y,z,r,h,m){
  const node=cylinder(parent,m,x,y,z,r,r*.82,h,10)
  node.rotation.y=Math.PI/10;return node
}
function pennant(parent,x,y,z,ink,gold,rng){
  const p=group(parent,x,y,z)
  cylinder(p,ink,0,1,0,.024,.04,2.05,8)
  sphere(p,gold,0,2.08,0,.084)
  const f=shape(p,new T.PlaneGeometry(1.1,.48,10,2),mat(0xe13c1b,.8,0,{side:T.DoubleSide}),.54,1.72,0)
  f.userData.phase=rng()*3;return f
}
function hand(parent,s,marble,accent,metal){
  const h=group(parent)
  h.scale.x=s
  sphere(h,marble,0,-.366,-.07,.736,.345,.766)
  for(let i=0;i<4;i++){
    const f=group(h,.32-i*.035,-.244,-.54+.34*i)
    f.rotation.z=.156
    const w=1.13-i*.064
    cylinder(f,marble,w*.325,-.044,0,.17,.184,.491,10).rotation.z=Math.PI/2
    sphere(f,marble,w*.74,.052,0,.367,.158,.164)
    cylinder(f,metal,w*.54,.005,0,.17,.17,.059,12).rotation.z=Math.PI/2
  }
  const thumb=sphere(h,marble,-.074,-.177,-.66,.231,.231,.55)
  thumb.rotation.x=.43
  cylinder(h,metal,-.45,-.315,0,.597,.481,.46,16).rotation.z=Math.PI*.5
  box(h,accent,.105,.018,.31,1.54,.052,.121)
  return rigid(h)
}
export class Climb extends World {
  async init(){
    const scene=this.scene,r=random(5482)
    this.camera=new T.OrthographicCamera(-10,10,9,-3,.1,110)
    this.u.uDusk={value:0};sky(scene,this.u,clouds)
    this.dusk=0;this.center=3.7;this.zoom=1
    studio(scene);scene.environmentIntensity=.6
    scene.fog=new T.Fog(0xc7dfdf,27,85)
    light(scene,0xffddae,2,-14,9,-2)
    this.spray=new Spray(scene,210,0xffce54)
    const marble=mat(0xaac7bb,.72),shade=mat(0x50706a,.8),brass=mat(0xdbaa52,.34,.76)
    const dark=mat(0x24474a,.46,.27),ink=mat(0x142b39,.66,.31),wood=mat(0x912e1a),trim=mat(0xffb728,.28,.22,{emissive:0xdb6107})
    this.flags=[];this.banks=[];this.arms=[]
    // The other player's body is the island itself, from cuff to shoulder to crown.
    const g=group(scene,0,0,-1.1)
    stone(g,0,-13,0,1.86,32.33,marble)
    stone(g,0,.12,0,1.87,.96,ink)
    for(let i=0;i<22;i++){
      const a=2*i*Math.PI/22
      cylinder(g,i%3===0?brass:shade,1.73*Math.sin(a),-1.64,1.73*Math.cos(a),.1,.057,4.18,7)
    }
    for(const sign of [-1,1]){
      const path=Array.from({length:12},(_,i)=>v3(sign*(.17+i*.145),1.94-.56*Math.sin(i*.254)-.032*i,1.99-.063*i))
      line(g,path,brass,.043)
      for(let i=1;i<11;i+=2)sphere(g,brass,path[i].x,path[i].y,path[i].z,.077)
    }
    const medallion=cylinder(g,brass,0,1.74,2.06,.371,.412,.096,8);medallion.rotation.x=Math.PI/2
    const heart=cylinder(g,dark,0,1.745,2.123,.324,.324,.096,8);heart.rotation.x=Math.PI/2
    shape(g,new T.OctahedronGeometry(.212),trim,0,1.74,2.24)
    for(let i=0;i<4;i++)stone(g,0,2.51-.52*i,0,1.98-i*.042,.407,i%2?shade:dark)
    stone(g,0,2.98,0,2.013,.19,brass)
    stone(g,0,3.18,0,1.92,.294,marble)
    rigid(g)
    this.head=group(g)
    this.eyes=[]
    const face=group(this.head,0,3.53,-.24)
    stone(face,0,.12,0,1.04,.76,dark)
    stone(face,0,1.36,0,1.291,2.11,marble)
    for(let i=0;i<3;i++)stone(face,0,2.14+i*.111,0,1.36+i*.052,.103,i===1?brass:dark)
    for(const s of [-1,1]){
      const eye=box(face,ink,s*.514,1.31,1.151,.57,.119,.085)
      eye.rotation.z=.124*s;this.eyes.push(eye)
      box(face,brass,s*.536,1.468,1.118,.666,.055,.115).rotation.z=.124*s
      cylinder(face,brass,1.184*s,1.18,.08,.28,.243,1.122,10)
      stone(face,s*1.39,1.44,0,.221,.624,shade)
      stone(face,s*1.39,1.049,0,.199,.18,brass)
    }
    this.crown=pagoda(this.head,5.48,ink,wood,brass)
    box(this.head,marble,0,7.065,0,2.64,.19,1.76)
    rigid(this.head,this.eyes)
    this.bridge=group(scene,0,3.36,.58)
    for(let i=-5;i<=5;i++)box(this.bridge,i%2?wood:brass,i*.267,0,0,.234,.121,.78)
    rigid(this.bridge)
    this.bridge.visible=false
    this.target=group(scene)
    const lit=flat(0xffcf5c,{transparent:true,opacity:.9,depthWrite:false})
    const outline=flat(0xb24b12,{transparent:true,opacity:.88,depthWrite:false})
    for(const s of [-1,1]){
      box(this.target,outline,s*.16,-.014,0,.52,.18,.052).rotation.z=-s*.59
      box(this.target,lit,s*.16,0,.04,.48,.104,.06).rotation.z=-s*.59
    }
    this.focusRing=shape(scene,new T.TorusGeometry(.74,.04,5,40),lit)
    this.focusRing.rotation.x=Math.PI*.5
    this.spark=glow(scene,this.glowMap,0xffc23d,v3(),3.5)
    for(const s of [-1,1]){
      const bank=group(scene,8.78*s,0,0)
      this.banks.push(bank)
      batch(bank,new T.CylinderGeometry(.46,.28,1,6),mat(0xffffff),43,(a,i)=>{
        a.position.set((r()-.5)*2.07,-16.47+r()*.467,-r()*2+.53)
        a.scale.set(.69+r(),32,.65+r());return [0x51656a,0x394750,0x61716a,0x5c5e59][i%4]
      })
      box(bank,dark,0,-.36,-.29,2.57,.44,2.5)
      box(bank,brass,0,-.218,-.29,2.565,.084,2.59)
      box(bank,marble,0,-.106,-.29,2.51,.212,2.54)
      pine(bank,.67*s,0,-1.06,1.12,r,s===1)
      this.flags.push(pennant(bank,-.67*s,0,-.58,ink,brass,r))
      const a=group(scene),ribs=[]
      const b=group(scene)
      for(const [base,length] of [[a,2.32],[b,1.76]]){
        for(let i=0;i<7;i++){
          const plate=box(base,i===0||i===6?brass:i%2?marble:shade,0,0,0,.64,.138,1.04)
          plate.position.y=(i+.5)/7
        }
        box(base,dark,0,.5,0,.36,1,.94)
        box(base,trim,.31*s,.5,.39,.062,.94,.108)
        rigid(base)
      }
      const elbow=sphere(scene,shade,0,0,0,.497,.478,.604)
      const bolt=cylinder(scene,brass,0,0,0,.212,.212,.1,12);bolt.rotation.x=Math.PI/2
      sphere(scene,marble,s*1.659,2.83,-.218,.72,.686,.796)
      this.arms.push({s,a,b,elbow,bolt,hand:hand(scene,s,marble,trim,brass)})
    }
    // Repeated silhouettes against atmospheric fog give depth without moving the play plane.
    for(let j=0;j<3;j++){
      const rock=mat([0x92b1b3,0x739c9e,0x659094][j],.95)
      batch(scene,new T.CylinderGeometry(1,.73,1,6),rock,160,(o,k)=>{
        const x=(r()-.5)*41,top=-9.7+1.37*j+Math.sin(x*.63+j)*1.12+Math.cos(x*1.21)*.46+r()*.76+2.5*Math.min(1,Math.abs(x*.12))
        o.position.set(x,top-16,-48+13*j-r()*7);o.scale.set(.56+r()*1.2,32,.65+r())
      })
    }
    this.pickups=[]
    for(let i=0;i<2;i++){
      const p=group(scene)
      shape(p,new T.OctahedronGeometry(i?.398:.32),trim)
      const gem=glow(p,this.glowMap,0xffcb37,v3(),2.23)
      this.pickups.push(p)
    }
    this.leaves=batch(scene,new T.OctahedronGeometry(1,0),mat(0xffffff),168,(o,i)=>{
      o.position.set((r()-.5)*28,r()*14-2,(r()-.79)*16)
      o.scale.set(.048,.018,.073);o.rotation.set(r()*5,r()*4,r()*5)
      return [0xff8c35,0xe8af44,0xc13b19,0xffd66a][i%4]
    })
    this.lamps=lanterns(scene,r,this.glowMap)
    this.player=performer(scene,this,r)
    this.base=shadow(scene,this.glowMap,0,0,0,1.42,.51)
    this.light=glow(scene,this.glowMap,0xffd14f,v3(),2)
    this.net=rescueSilk(scene)
  }
  render(g,{t,dt,aspect,home,reduced,replay}){
    this.frame(t,aspect)
    const mobile=aspect<1.1,loop=t*(reduced?.32:1)
    const finale=g.stage==='celebrate'?g.age:g.stage==='win'?2.7:0
    const rise=ease(finale/1.66)
    this.lamps(finale)
    if(finale>0&&dt>0&&finale<1.45){
      const sign=Math.sin(finale*24)>0?1:-1
      this.spray.burst(sign*1.31,7.16,.45,4,4.84)
    }
    const preview=home?Object.assign(Object.create(g),{left:.47+.45*Math.cos(loop*1.46),right:.55+.44*Math.sin(loop*1.46)}):g
    const x=home?5.6:g.x,y=home?heightAt(preview,5.6)+.14+Math.max(0,Math.sin(loop*1.46-.43))**4*2.57:g.y
    const w=Math.max(21.72,(mobile?0:13.86)*aspect),h=w/aspect
    const cam=this.camera
    const cut=!!replay&&this.previousCut!==replay
    this.previousCut=replay
    const follow=!reduced&&!finale&&(replay||g.endangered)
    const drift=follow?x*(replay?.83:.45):0
    const zoom=home||reduced?1:finale?1+rise*(mobile?1.9:.76):replay?(mobile?2.45:1.74):g.endangered?1.18:g.boost?1.048:1
    const center=home?(mobile?-1.43:2.62):finale&&!reduced?5.94:follow?y+(replay?1.09:2.2):mobile?3.95:clamp(3.63+(y-4)*.35,3.62,5.21)
    this.pan=cut?drift:approach(this.pan||0,drift,9,dt)
    this.zoom=cut?zoom:approach(this.zoom,zoom,6,dt)
    this.center=cut?center:approach(this.center,center,follow?9:6,dt)
    if(cut){
      this.u.uDusk.value=g.round*.47
      for(const particle of this.spray.a)particle.life=-1
    }
    if(home&&mobile)this.center=-1.43
    cam.left=-w*.5;cam.right=w*.5;cam.top=h*.5;cam.bottom=-h*.5
    cam.position.set(reduced?0:this.pan+rise*4.85,this.center+4-(reduced?0:rise*4.6),26)
    cam.lookAt(this.pan,this.center,0);cam.zoom=this.zoom;cam.updateProjectionMatrix()
    this.u.uDusk.value=approach(this.u.uDusk.value,g.round*.47+g.combo*.09+rise*.19,1,dt)
    const bow=home?0:g.bow
    this.head.position.y=-3.83*bow
    this.head.rotation.z=-.043*g.wobble+(reduced?0:.086*g.giggle*Math.sin(loop*31))
    this.bridge.visible=bow>.03
    this.bridge.scale.x=clamp(bow*1.2,.01,1)
    this.eyes.forEach((eye,i)=>{
      eye.rotation.z=(i?-1:1)*(rise*.31-.124)
      eye.scale.y=g.endangered||g.giggle>0?3.85:g.boost?2.16:Math.sin(loop*1.71)>.991?.11:1
      eye.position.x=(i?.514:-.514)+.056*clamp(x/4,-1,1)
    })
    const n=g.handSide
    this.target.visible=!home&&!finale&&!replay&&!g.endangered&&(g.waiting||!!n&&!g.boost)
    const marker=g.waiting?0:n
    this.target.position.set(marker*PALM,(g.waiting?7.55-3.56*bow:n?heightAt(g,n*PALM)+1:g.y+1.16)+.115*Math.sin(loop*6),.95)
    this.target.rotation.z=g.waiting?Math.PI:0
    this.target.scale.setScalar(mobile?1.58:1.06)
    this.focusRing.visible=this.spark.visible=!!n&&!home
    this.focusRing.position.set(n*PALM,heightAt(g,n*PALM)+.12,0)
    this.focusRing.scale.setScalar(1+.14*Math.sin(loop*6))
    this.spark.position.copy(this.focusRing.position)
    this.spark.material.opacity=g.window?.95:g.ready?.58:.34
    this.focusRing.material.color.setHex(g.window?0xffffff:g.ready?0xffed80:0xffc333)
    this.arms.forEach(({s,a,b,elbow,bolt,hand},i)=>{
      const py=heightAt(preview,s*PALM),wy=heightAt(preview,s*3.8)
      const e=v3(s*3.8,wy-.36,-.08)
      const base=v3(s*SHOULDER,2.99,-.087)
      align(a,base,e);a.position.copy(base)
      align(b,e,v3(s*PALM,py-.34,-.04));b.position.copy(e)
      elbow.position.copy(e);bolt.position.copy(e);bolt.position.z=.427
      hand.position.set(s*5.23,py,-.029)
      this.banks[i].position.y=home?(s<0?1.42:7.35):dock(g,s)
      const flag=this.flags[i],verts=flag.geometry.attributes.position
      for(let j=0;j<verts.count;j++){
        const v=verts.getX(j)+.55
        verts.setZ(j,v*Math.sin(8*v-loop*4+flag.userData.phase)*.166)
      }
      verts.needsUpdate=true
    })
    this.player.position.set(x,y+rise*.47*Math.abs(Math.sin(finale*5)),.32)
    this.player.rotation.y=home?-.27:finale?rise*Math.PI*2:clamp(g.vx*.12,-.55,.55)
    this.player.rotation.z=home?.11*Math.sin(loop*4):g.giggle>0?Math.PI*2*ease((1-g.giggle)*1.31):-g.vx*.027+g.vy*.016
    const bounce=clamp(g.vy*.022,-.14,.17)
    if(g.slipping&&!reduced)this.player.rotation.z-=g.wobble*.42
    this.player.scale.setScalar(mobile?1.32:1.055)
    this.player.scale.y*=1+bounce+.03*Math.sin(loop*6)
    this.base.position.set(x,(Math.abs(x)<REACH?heightAt(preview,x):dock(g,x<0?-1:1))+.048,.32)
    this.base.visible=Math.abs(x)<REACH||Math.abs(x)>7.56
    this.light.position.copy(this.player.position);this.light.position.y+=.43;this.light.position.z-=.47
    this.light.material.opacity=g.boost?.96:.31
    this.pickups[0].position.set(g.round===0?1.44:0,[3.83,8.15,9][g.round]+.14*Math.cos(loop*3),1)
    this.pickups[0].visible=!g.key
    this.pickups[1].position.set([8.53,-8.53,0][g.round],8.17+.13*Math.cos(loop*3),.27)
    this.pickups[1].visible=g.round!==2||g.key&&g.floor!=='crown'
    this.pickups.forEach(q=>{q.rotation.y=loop*2})
    this.leaves.position.set(Math.sin(loop*.26)*3,Math.cos(loop*.6)*1.39,0)
    this.leaves.rotation.x=Math.sin(loop*.56)*.18
    this.net(g,x,y,reduced)
    if(g.t-g.savedAt<.29&&dt>0)this.spray.burst(g.catchX,g.catchY,.51,4,5.62)
    if(g.giggle>.91||g.flare>.7)this.spray.burst(x,y+.51,.72,5,4.6)
    if(g.boost&&dt>0)this.spray.burst(x,y,.5,2,1.83)
    this.spray.step(dt)
  }
}
