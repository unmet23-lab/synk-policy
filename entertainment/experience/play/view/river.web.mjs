import {T,World,v3,light,noiseGLSL} from './common.web.mjs'
import {picture,Flock,small} from './layers.web.mjs'
import {river,heavens,Cards,Shore,Bridge,bridgeKit,Mirror,Water,sunward} from './hangang.web.mjs'
import {cells as spray} from './spray-cells.web.mjs'
import {Rider} from './skipper.web.mjs'
import {loadMe} from './me.web.mjs'
import {bridges,vessels,ferry,heading,metronome,FINISH} from '../logic/river.web.mjs'
import {clamp,ease,approach,mix} from '../logic/base.web.mjs'

// Boats that only pass by: where on the river, which side of it, how tall they stand.
const PASSING=[{at:86,x:25,kind:'yacht',h:7.6},{at:470,x:-21,kind:'liner',h:8.6},{at:690,x:24,kind:'yacht',h:8.4},{at:1010,x:-25,kind:'yacht',h:7.2},{at:1290,x:20,kind:'liner',h:8.6}]
const WIDTH={swan:5.1,taxi:5.7,tug:5.2}
// Nobody goes through concrete: beside a pier he, and the lens after him on the same
// side, is eased past it. The rules have judged where he really was by then.
const piers=bridges.flatMap(b=>[-1,1].map(s=>({x:b.x+s*(b.span+.55),z:b.z})))
function beside(x,z,wide,sides,reach){
  piers.forEach((p,i)=>{
    const near=1-ease((Math.abs(z-p.z)-reach)/8)
    if(near>0)x+=sides[i]*Math.max(0,wide-sides[i]*(x-p.x))*near
  })
  return x
}

// The cloud he flies up through. It closes in from the edges and opens again around
// the sun; while it fills the lens, the river below becomes the river from above.
function clouds(parent,shared,map,order){
  const u={...shared,uCloud:{value:map},uIn:{value:0},uOut:{value:0},uRush:{value:0},uAt:{value:new T.Vector2()}}
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,premultipliedAlpha:true,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 vUv;uniform sampler2D uCloud;uniform vec2 uAt;uniform vec3 uGrade;uniform float uAspect,uIn,uOut,uRush;'+noiseGLSL+`
    vec3 look(vec2 p,float f){vec2 q=vec2(.60,.37)+vec2(p.x*.5625,-p.y)/mix(1.35,4.4,f*f);return texture2D(uCloud,1.-abs(1.-mod(q,2.))).rgb;}
    void main(){
      vec2 p=(vUv-.5)*vec2(uAspect,1.)-uAt;
      float f=fract(uRush),g=fract(uRush+.5);
      vec3 c=mix(look(p,g),look(p,f),.5-.5*cos(6.2832*f));
      float l=dot(c,vec3(.333)),e=length(p)*.74+(l-.62)*.9+.22*fb(p*2.1+uRush)-.08;
      float a=mix(smoothstep(1.2-1.6*uIn,1.65-1.6*uIn,e),1.,smoothstep(.80,1.,uIn));
      a*=mix(1.,smoothstep(1.7*uOut-.40,1.7*uOut+.10,e),smoothstep(0.,.12,uOut));
      c+=vec3(.10,.07,.03)*exp(-dot(p,p)*3.);
      gl_FragColor=vec4((c*uGrade+dust())*a,a);
    }`})
  const node=new T.Mesh(new T.PlaneGeometry(2,2),m);node.renderOrder=order;node.frustumCulled=false;node.u=u;parent.add(node);return node
}

// Going again from wherever the last run left him: how long the haze takes to close
// over that place, and to open over the first one. He only touches the water later.
const SHUT=.24,PART=.46
export class River extends World {
  async init(){
    const scene=this.scene,u=this.u,phone=this.phone=small()
    this.camera.near=.2;this.camera.far=5200
    const [art,sky,above,sheet,wall,cloud,drops,grain,kit]=await Promise.all([loadMe(),picture('hangang-sky.webp'),picture('hangang-air.webp'),picture(phone?'hangang-s.webp':'hangang.webp'),picture('hangang-bank.webp',{wrap:true}),picture('hangang-cloud.webp'),picture(phone?'spray-s.webp':'spray.webp'),picture('hangang-stone.webp'),bridgeKit()])
    this.art=art;this.grain=grain;this.maps=[sky,above,sheet,wall,cloud,drops,grain,art.normals,art.looks];wall.anisotropy=12
    Object.assign(u,river(sky),{uFlow:{value:0}})
    const shared=this.shared={uTime:u.uTime,uNoise:u.uNoise,uAspect:u.uAspect,uSky:u.uSky,uPlate:u.uPlate,uSun:u.uSun,uGrade:u.uGrade,uReach:u.uReach,uFlow:u.uFlow,uLinear:{value:0},uCheap:{value:0}}
    this.sky=heavens(scene,shared,above)
    this.back=new Mirror(1,phone?384:832,phone?640:520,{cheap:shared.uCheap});this.self=new Mirror(2,phone?512:768,phone?768:512,{linear:shared.uLinear})
    this.water=new Water(scene,shared,this.back,this.self)
    this.shore=new Shore(scene,shared,sheet,wall,phone)
    this.bridges=bridges.map(b=>new Bridge(scene,shared,kit,b,phone));this.kit=kit
    this.fleet=new Cards(scene,shared,sheet,26,24)
    this.near=new Cards(scene,shared,sheet,8,60,true)
    // What the water shows: everything on layer one.
    for(const n of [...this.shore.nodes,this.fleet.node])n.layers.enable(1)

    // The lamp above him is the sky, the bright edge is the sun in front of him.
    scene.add(new T.HemisphereLight(0xcfe2ff,0x5d6f7c,2.3))
    light(scene,0xffd9a0,5.2,sunward.x*20,sunward.y*20+3,sunward.z*20);light(scene,0xdfeaff,1.1,-2,5,7)
    scene.traverse(n=>{if(n.isLight)n.layers.enable(2)})
    this.rider=new Rider(scene,shared,art,grain);this.rider.node.traverse(n=>n.layers.enable(2))
    this.ghost=null
    this.drops=new Flock(scene,drops,spray,phone?90:150,40,{depth:true})
    this.cloud=clouds(scene,shared,cloud,900)
    this.sky.onBeforeRender=(renderer,_,camera)=>{
      if(this.busy||camera!==this.camera||!this.water.node.visible)return
      this.busy=true;this.back.draw(renderer,scene,camera);this.self.draw(renderer,scene,camera);this.busy=false
    }
    this.open=1;this.hop=0;this.cx=0;this.dodge=0;this.lens=0;this.sides=piers.map(()=>1);this.over=0;this.dip=0;this.drift=0;this.prev=-1;this.push=0;this.lean=0;this.crouch=0
  }
  // Water thrown up where the stone meets the river. It opens to both sides and
  // stays behind, so that he is always seen leaving it.
  splash(x,rank,speed){
    const f=this.drops,big=rank===2?1.30:rank?1:.62,tone=[1.02,1.0,.97],run=speed*.62,any=n=>(Math.random()-.5)*n
    for(const s of [-1,1]){
      f.add({cell:s<0?'fanL':'fanR',x:x+s*.86*big,y:.46*big,z:-.25,vx:s*1.9*big,vy:2.0*big,vz:run,size:1.35*big,grow:3.6,life:.30+.08*big,fall:8,rise:.02,alpha:.95,color:tone})
      if(rank===2)f.add({cell:s<0?'fanL':'fanR',x:x+s*.62,y:.8,z:-.55,vx:s*1.2,vy:3.6,vz:run*.8,size:1.5,grow:2.6,life:.34,fall:9,rise:.02,alpha:.7,color:tone,turn:-s*.42})
    }
    f.add({cell:'wall',x,y:.30*big,z:-.45,vy:1.2*big,vz:run*.95,size:.95*big,grow:2.4,life:.36,fall:5,rise:.02,alpha:.72,color:tone})
    for(let i=0;i<(rank===2?3:2);i++)f.add({cell:'mist',x:x+any(1.8),y:.35+Math.random()*.4,z:.2+Math.random(),vx:any(2.4),vy:.9+Math.random()*.8,vz:run*.85,size:1.0*big,grow:2.6,life:.70,fall:1.6,rise:.05,alpha:.22,color:tone,turn:Math.random()*6})
  }
  boats(g,z,t){
    const f=this.fleet;f.begin()
    const list=[...vessels.map(b=>({b,at:z-b.z})),...PASSING.map(p=>({p,at:z-p.at}))].filter(v=>v.at<15&&v.at>-900).sort((a,b)=>a.at-b.at)
    for(const {b,p,at} of list){
      const alpha=clamp((900+at)/160)*clamp((this.camera.position.z-at-1.2)/4),bob=.05*Math.sin(t*1.3+at*.01+(b?.i??9)*2)
      if(p){
        const side=Math.sign(p.x),x=this.phone?side*(Math.abs(p.x)-5.4):p.x
        if(p.kind==='yacht')f.put('yacht',x+.4*Math.sin(t*.2),bob-.06,at,p.h,{alpha,flip:side<0,foot:.35,lean:.012*Math.sin(t*.7)})
        else f.put('shipS',x,bob*.6-.1,at,p.h,{alpha,flip:side>0,foot:.3})
        continue
      }
      const x=ferry(b.i,g.t),way=heading(b.i,g.t),turn=clamp(Math.abs(way)*3.2)
      if(b.kind==='ship'){
        f.put('shipF',x,bob*.6-.1,at,5.6,{alpha:alpha*(1-turn),foot:.3})
        f.put('shipS',x,bob*.6-.1,at,5.6,{alpha:alpha*turn,flip:way>0,foot:.3})
      }else{
        const w=WIDTH[b.kind],a={swan:3.2632,taxi:3.1373,tug:2.1908}[b.kind]
        f.put(b.kind,x,bob-.05,at,w/a,{alpha,flip:way>0,wide:mix(.42,1,turn),foot:.45,lean:.014*Math.sin(t*1.7+b.i)})
      }
    }
    f.end()
  }
  render(g,o){
    const old=this.run
    if(old&&old!==g&&!this.pass&&!o.home&&o.dt>0&&g.t<.2&&this.where>4)this.pass={old,age:0}
    if(o.home)this.pass=null
    const p=this.pass
    if(!p)return this.draw(g,o)
    p.age+=o.dt
    // He leaps from there up into the haze and comes out of it over the first water.
    if(p.age<SHUT)return this.draw(p.old,o,{shut:ease(p.age/SHUT),part:0,age:p.age,leap:p.age*13})
    if(p.age>=SHUT+PART)this.pass=null
    this.draw(g,o,this.pass&&{shut:1,part:(p.age-SHUT)/PART,age:p.age,leap:0})
  }
  draw(g,{t,dt,aspect,home,reduced},haze=null){
    this.frame(t,aspect)
    const u=this.u,cam=this.camera,phone=aspect<1,cut=dt===0
    const flew=g.stage==='flight'||(g.stage==='win'&&g.bestChain>=3)
    const air=g.stage==='flight'?g.age:flew?Math.max(4.18,2.4)+(g.rest??0):0,over=g.stage==='win'||g.stage==='lost'?g.rest??0:0
    if(this.run!==g){
      const first=this.run===undefined
      this.run=g;this.prev=home?-1:0;this.water.clear();this.drops.clear();this.up=0
      if(!first&&!home&&dt>0&&g.t<.4){this.splash(g.x,2,20);this.water.hit(g.x,0,1.3)}
      if(home||first)this.open=home?1:0
      this.hop=haze?g.y:0;this.cx=home?0:g.x;this.push=0;this.dip=0;if(haze)this.open=0
    }
    // The run is over and he is not flying: the stone ploughs on, settles and floats.
    const ended=(g.stage==='win'||g.stage==='lost')&&!flew
    this.open=cut?+home:approach(this.open,home?1:ended?.82*ease((over-.5)/1.4):0,home?3:ended?6:2.6,dt)
    const open=ease(this.open),soar=ease(air/2.1),z=home?0:g.z+Math.min(air,1.6)*30+(ended?g.speed*(1-Math.exp(-1.7*over))/1.7:0)
    this.drift+=dt*.45
    const flow=z+this.drift;this.where=z
    u.uFlow.value=flow
    // The afternoon turns to gold on the way.
    const late=ease(z/FINISH);u.uGrade.value.set(1+.045*late,1-.012*late,1-.085*late)

    // Him
    const bob=.035*Math.sin(t*1.5)+.02*Math.sin(t*2.3+1),size=phone?1.12:1
    const settle=ease((over-.45)/.8),fell=g.stage==='win'?Math.max(0,g.y-15*over*over):g.y*(1-ease(over/.3))
    const y=.02+(home?.09+bob:flew?mix(g.finishHeight,58+.35*Math.sin(t*1.1),soar):ended?fell+(.12+bob)*settle:g.y)+this.over-this.dip*(.30+.09*(5-g.energy))
    this.dip=Math.max(0,this.dip-dt*4.2)
    // Past a pier, and up over the roof of a boat he has run into.
    piers.forEach((p,i)=>{if(cut||z<p.z)this.sides[i]=g.x<p.x?-1:1})
    const free=home||air?0:beside(g.x,z,2.35,this.sides,5.4)-g.x
    this.dodge=cut?free:approach(this.dodge,free,24,dt)
    let climb=0
    if(!home&&!air)for(const b of vessels){
      const at=Math.abs(z-b.z);if(at<11&&Math.abs(g.x-ferry(b.i,g.t))<b.half+.5)climb=Math.max(climb,(1-ease((at-1.5)/9))*Math.max(0,b.high+.35-g.y))
    }
    this.over=cut?climb:approach(this.over,climb,20,dt)
    const x=home?0:(g.x+this.dodge)*(1-soar)
    this.lean=approach(this.lean,home||ended?.10*Math.sin(t*.8):clamp(g.velocity/15.4+Math.sin(t*23)*g.shake*.8,-1.2,1.2)*(1-soar),9+14*g.shake,dt)
    const toWater=g.toWater,air01=g.air>0?clamp(1-toWater/g.air):0
    const want=home?.18+.08*Math.sin(t*1.5):air?.15:g.stage==='run'?clamp(1-g.y*.75)*.95+.12+(g.spin?.6*Math.sin(Math.PI*clamp((air01-.1)/.8)):0):.3
    this.crouch=cut?want:approach(this.crouch,want,14,dt)
    const spin=g.spin&&!home&&!air&&!reduced&&g.stage==='run'?ease((air01-.12)/.76):0
    const win=air>2.2?ease((air-2.2)/.8):g.stage==='win'?ease(over/.6):0
    const rise=home||air?0:clamp(g.vy/14,-1,1)
    this.rider.render({x,y:y+(haze?.leap??0),z:0,lean:this.lean,crouch:this.crouch,rise,spin,fall:g.stage==='lost'?ease(over/.7):0,win,size,t,calm:open,look:home?.30*Math.sin(t*.43):0})
    const past=g.past&&!home&&!air?g.rival:null
    // Last time's run, as thin as a memory.
    if(past&&!this.ghost)this.ghost=new Rider(this.scene,this.shared,this.art,this.grain,{ghost:true})
    if(this.ghost){
      const gz=past?z-past.z:99;this.ghost.node.visible=!!past&&gz<4&&gz>-140
      if(this.ghost.node.visible)this.ghost.render({x:past.x,y:past.y+.02,z:gz,crouch:clamp(1-past.y*.7),size,t:t+1.7})
    }

    // Camera. Low over the water, wider the faster he goes, never rolling.
    const fast=home?0:clamp((g.speed-26)/20),boost=reduced?0:clamp(g.boost/1.2)
    const goal=home?0:ended?x:g.x*(phone?.96:.74)
    this.hop=cut?(home?0:g.y):approach(this.hop,home||ended?0:g.y,ended?5:9,dt)
    this.cx=cut?goal:approach(this.cx,goal,ended?3.2:phone?13:6.7,dt)
    this.push=Math.max(0,this.push-dt*2.8)
    const run={fov:phone?64:54,d:phone?9.2:7.5,h:2.36,pitch:phone?.150:.150},first={fov:phone?56:49,d:phone?5.5:4.6,h:phone?1.42:1.36,pitch:phone?.160:.142}
    const m=k=>mix(run[k],first[k],open)
    const fov=m('fov')+(reduced?0:fast*5+boost*4)+soar*(phone?2:8)
    const lift=this.hop*mix(phone?.60:.62,phone?.80:.84,ease((this.hop-2.6)/4)),d=m('d')-this.push*.55+soar*(phone?.6:-.6)
    const base=m('h')+lift*(1-open),height=flew?y+mix(base-g.finishHeight,1.9,soar):base,pitch=mix(m('pitch')+Math.min(.045,lift*.014),phone?.20:.215,soar)
    const shake=reduced?0:g.shake*.10,aside=home||air?0:(beside(this.cx,z-d,2.15,this.sides,12)-this.cx)*(ended?1-ease(over/1.2):1)
    this.lens=cut?aside:approach(this.lens,aside,22,dt)
    cam.fov=fov;cam.updateProjectionMatrix()
    cam.position.set((this.cx+this.lens)*(1-soar)+shake*Math.sin(t*61),height+shake*Math.cos(t*53),d)
    cam.lookAt(cam.position.x,cam.position.y-pitch*100,d-100);cam.updateMatrixWorld()

    // Up through the clouds, and out above the city.
    if(air>1.25)this.up=1;if(!air)this.up=0
    const above=this.up>0,C=this.cloud.u,shut=haze?haze.shut:ease((air-.20)/.95),apart=haze?haze.part:clamp((air-1.30)/1.25)
    this.sky.u.uUp.value=this.up;this.sky.u.uOn.value=above?.24+.40*(1-Math.exp(-(air-1.25)*.20)):0
    this.sky.u.uDim.value=flew?.45*ease(over/1.4):0
    this.cloud.visible=(!!haze||air>.2)&&apart<1;C.uIn.value=shut;C.uOut.value=apart*apart*(1.6-.6*apart);C.uRush.value=haze?.62+haze.age*.55:.08+air*.42
    if(this.cloud.visible){const q=v3(sunward.x,sunward.y*.4,sunward.z).multiplyScalar(900).add(cam.position).project(cam);C.uAt.value.set(q.x*.5*aspect,q.y*.5)}
    // Shreds of it rush down past him on the way up, and drift by once he is out.
    this.puff=(this.puff??0)-dt
    if(air&&dt>0&&this.puff<0){
      const up=air<1.5,s=Math.random()<.5?-1:1;this.puff=up?.07:.55
      if(up)this.drops.add({cell:Math.random()<.5?'mist':'wisp',x:x+s*(1.4+Math.random()*4),y:y+6+Math.random()*4,z:-2-Math.random()*7,vy:-26,size:3.5+Math.random()*3,grow:1,life:.7,alpha:.42,rise:.2,turn:Math.random()*6})
      else this.drops.add({cell:'haze',x:x+s*(7+Math.random()*9),y:y-3-Math.random()*3.5,z:-34,vz:13,size:4+Math.random()*3,grow:.4,life:3.1,alpha:.30,rise:.3})
    }
    for(const n of [...this.shore.nodes,this.fleet.node,this.water.node,this.near.node])n.visible=!above

    // The river and what stands along it
    if(!above){this.shore.render(z);this.boats(g,z,t)}
    const ahead=[]
    for(const b of this.bridges){b.render(z,home?.85:1,cam);if(above)b.node.visible=false;if(b.b.z-z>-2&&ahead.length<2)ahead.push(b.b)}
    const W=this.water.u;[0,1].forEach(i=>{const b=ahead[i];W.uDeck.value[i].set(b?z-b.z:-9999,b?.x??0,(b?.span??5)+.55,b&&!above?1:0)})
    this.water.step(t,dt)
    W.uMe.value.set(x,y,.1,0)
    W.uWake.value=home?.10:g.stage==='run'||ended?clamp(1-y*2.6)*(ended?Math.max(.10,.95-over*.7):.95):0
    // Gold comes as he does. A press in time keeps it burning until he lands; one that
    // came too early puts it out.
    const kept=g.stamp>=0&&g.t-g.stamp+toWater<metronome
    const due=!home&&g.stage==='run'&&g.vy<=0?kept?1.25:g.stamp>=0?0:g.contact!==null?1:ease((.36-toWater)/.24):0
    W.uReady.value=approach(W.uReady.value,due,due>W.uReady.value?30:16,dt)

    // Reeds at the water's edge where he starts
    this.near.begin()
    if(z<9){
      const q=phone?.72:1
      this.near.put('plume',-2.55*q-.1,-.25,z+1.9,1.75,{sway:.02,haze:0,tint:[.62,.60,.58]})
      this.near.put('reed',2.75*q,-.42,z+2.15,1.12,{sway:.018,haze:0,tint:[.55,.56,.55]})
      this.near.put('reed',-3.3*q,-.40,z+2.4,1.05,{sway:.018,haze:0,flip:true,tint:[.46,.48,.48]})
    }
    this.near.end()

    // Every touch of the water
    if(this.prev!==g.jumps&&!home){
      if(this.prev>=0&&g.jumps>0&&dt>0){this.splash(g.x,g.hit,g.speed);this.water.hit(g.x,flow,.75+.35*g.hit);this.push=g.hit===2?1:.3;if(!g.hit)this.dip=1}
      this.prev=g.jumps
    }
    if(ended&&dt>0&&this.settled!==g&&y<.3){this.settled=g;this.splash(x,2,g.speed*Math.exp(-1.7*over));this.water.hit(x,flow,1.2)}
    if(dt>0&&!home&&g.stage==='run'&&y<.35&&Math.random()<.8)this.drops.add({cell:'haze',x:x+(Math.random()-.5)*.5,y:.12,z:.8,vz:g.speed*.6,vy:.8,size:.32,grow:1.5,life:.35,alpha:.5,rise:.05})
    this.drops.step(dt,cam,t)
    this.speaker=null;this.handle=null
  }
  destroy(){
    super.destroy()
    for(const m of this.maps??[])m.dispose()
    for(const g of Object.values(this.kit??{}))g.dispose()
    this.back?.destroy();this.self?.destroy();this.water?.destroy();this.rider?.dispose();this.ghost?.dispose()
  }
}
