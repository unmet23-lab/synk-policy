// One dancer becomes ten. The practice room while the moves are learned, the
// arena when all ten are there. Between the two the lights go out.
import {T,World,v3} from './common.web.mjs'
import {dance,BAR,LOOP} from '../logic/ensemble.web.mjs'
import {hit as pulse} from '../logic/steps.web.mjs'
import {clamp,mix,ease,approach} from '../logic/base.web.mjs'
import {Teacher} from './teacher.web.mjs'
import {Hall,ROOM,glass} from './hall.web.mjs'
import {loadMe,People,cloth} from './me.web.mjs'
const PI=Math.PI,LEAD=1.3,ASIDE=-.30 // on a phone the dancer leaves room for Bito

// Where the i-th of ten stands: a wedge, two rows with everyone in a gap, a
// turning circle, one behind the other. A phone is narrow, so it stacks them.
function spot(form,i,tall,time){
  if(form===1){
    if(tall){const r=i<3?0:i<7?1:2,k=i-[0,3,7][r];return [(k-[1,1.5,1][r])*.98,1.3-r*1.55]}
    return i<4?[(i-1.5)*1.50,1.15]:[(i-6.5)*1.50,-.95]
  }
  if(form===2){const a=i/10*PI*2+time*.42;return tall?[1.45*Math.sin(a),2.5*Math.cos(a)-1.1]:[3.0*Math.sin(a),2.15*Math.cos(a)-1.0]}
  if(form===3)return [0,1.75-i*.62]
  const s=i%2?1:-1,b=i>>1;return tall?[s*(.36+b*.44),1.35-b*1.0]:[s*(.54+b*1.02),1.35-b*.92]
}
// Behind whoever is dancing, in pairs, up to the mirror.
function behind(j,tall){const s=j%2?1:-1,b=Math.ceil(j/2);return [s*b*(tall?.50:1.02)+(tall?ASIDE:0),LEAD-b*(tall?.96:1.0)]}
// [camera height, distance, where it looks]
const shots={home:[[.86,6.2,1.42],[2.15,8.5,1.02]],room:[[.98,5.70,1.12],[1.25,7.7,.48]],
  0:[[.80,6.35,1.46],[2.05,8.3,.98]],1:[[1.55,6.7,1.14],[2.9,8.9,.62]],2:[[3.1,7.6,.72],[4.2,9.2,.30]],3:[[1.42,6.5,1.02],[1.45,7.2,1.16]],end:[[.72,6.9,1.62],[1.75,8.7,1.10]]}
const colours=[[1,.30,.20],[.34,.70,1],[1,.84,.58],[1,.95,.92]]

export class Stage extends World {
  async init(){
    this.hall=new Hall()
    const [art]=await Promise.all([loadMe(),this.hall.init(this.scene)])
    const me=this.me=new People(art,10),h=this.hall
    this.skins={
      room:cloth({...me.u,...h.glass('room')},{glass:glass.room}),
      arena:cloth({...me.u,...h.glass('arena')},{glass:glass.arena}),
      mirror:cloth({...me.u,...h.glass('room'),uMirror:{value:new T.Vector4(ROOM.half,ROOM.top-.02,ROOM.wall,.03)},uEye:h.eye},{glass:glass.room,mirror:true})
    }
    this.body=me.mesh(this.scene,this.skins.room);this.body.layers.enable(1)
    // Behind them the long mirror shows their backs.
    this.glassed=new T.Group();this.glassed.scale.z=-1;this.glassed.position.z=ROOM.wall*2;this.scene.add(this.glassed)
    me.mesh(this.glassed,this.skins.mirror,false)
    this.people=Array.from({length:10},()=>({x:0,z:0,on:false,walk:0,pace:0}))
    this.paper=new Paper(this.scene)
    // The stage still works if the teacher cannot make it.
    const teacher=new Teacher()
    this.teacher=await teacher.init(this.scene).then(()=>teacher,()=>null)
    this.teacher?.root.traverse(o=>o.layers.enable(1))
  }
  get speaker(){return this.teacher?.talking}
  // The lights go out, the place changes in the dark, and they come up on the beat.
  power(place,dt,snap){
    const h=this.hall,move=()=>{h.set(place);this.body.material=this.skins[place];this.glassed.visible=place==='room';for(const p of this.people)p.on=false;this.shot=null}
    if(!h.on||snap&&h.on!==place){move();this.since=9;return 1}
    if(this.want!==place){this.want=place;this.since=0}
    this.since+=dt
    if(h.on!==place){if(this.since<.18)return 1-this.since/.18;move();this.since=0;return 0}
    return this.since<.26?0:Math.min(1,(this.since-.26)/.10)*(1+.9*Math.exp(-(this.since-.36)*5)*Number(place==='arena'&&this.since<2))
  }
  render(g,{t,dt,aspect,home,reduced,film}){
    const time=home?t*(reduced?.4:1):g.t,beat=time*2,show=home||g.stage==='show',tall=aspect<.94,h=this.hall,me=this.me
    this.frame(time,aspect);this.aspect=aspect
    if(film&&dt>1)this.paper.clear()
    const power=this.power(show?'arena':'room',dt,film||home&&!this.ready);this.ready=true
    const arena=h.on==='arena',act=arena?home?{form:0,at:0}:g.stage==='show'?g.scene():{form:0,at:0}:null,form=act?.form??0
    const kick=reduced?.3:pulse(beat)
    h.tint.value.lerp(v3(...home?colours[Math.floor(beat/16)%2]:colours[act?.end?0:form]),1-Math.exp(-4*dt))
    this.flash=Math.max(0,(this.flash||0)-dt*3.2)
    h.light({hit:kick,power,flash:this.flash})
    me.u.uShade.value.set(...arena?[.09,.11,.19]:[.42,.38,.38]);me.u.uRim.value.set(...arena?[.80,.88,1]:[1,.97,.92]);me.u.uSheen.value=(arena?.50+.40*kick:.18)*power
    const shot=this.film(aspect,tall,arena?home?'home':act.end?'end':form:'room',{time,dt,reduced,kick:arena?kick:0,at:act?.at||0,form,key:film?'reel':'shot'})
    me.begin();for(const p of h.pools)p.set(0,0,0)
    for(let i=0;i<10;i++){
      const p=this.people[i],mine=!arena&&i===g.slot&&g.stage!=='show',j=mine?0:i+1-Number(i>g.slot)
      const f=home?this.greet(time,i,reduced):g.read(i,Math.ceil(j/2))
      if(!f||!arena&&g.stage==='show'&&!home){if(!f)p.on=false;continue}
      const [x,z]=arena?spot(form,i,tall,reduced?0:time):mine?[tall?ASIDE:0,LEAD]:behind(j,tall)
      if(!p.on){
        // Whoever has just been danced steps out of the one who danced him.
        p.on=true;if(arena||mine||!dt){p.x=x;p.z=z}else{p.x=tall?ASIDE:0;p.z=LEAD;this.flash=1}
      }
      const k=1-Math.exp(-(arena?4.2:3.4)*dt),dx=(x-p.x)*k,dz=(z-p.z)*k;p.x+=dx;p.z+=dz
      const pace=dt>0&&dt<1?Math.hypot(dx,dz)/dt:0;p.pace=mix(p.pace,Math.min(1,pace/1.3),1-Math.exp(-12*dt));p.walk+=dt*11
      let pose=f
      if(p.pace>.06){const s=Math.sin(p.walk+i),w=p.pace;pose=[...f];pose[6]+=.10*w*Math.max(0,s);pose[8]-=.05*w*Math.max(0,s);pose[7]+=.10*w*Math.max(0,-s);pose[9]-=.05*w*Math.max(0,-s);pose[1]+=.05*w}
      // At the count he stands with his back to us, his name on it, and turns round.
      let turn=0;if(mine&&g.stage==='count'&&!g.retake)turn=PI*(1-ease((g.t-.75)/.6))
      me.add(pose,{x:p.x,z:p.z,face:turn-p.x*(arena?.045:.03)+f[0]*.10,light:g.choosing&&arena?i===g.aim?1.22:g.aim<0?.92:.42:mine||arena?1:.90,nodding:.05*kick})
      if(arena)h.pools[i].set(p.x,p.z,(form===3?.45:.95)*(.8+.3*kick)*power*(g.choosing?i===g.aim?1.7:.55:1))
    }
    me.end()
    this.teacher?.render(g,{t:time,dt,home,portrait:tall,film,arena,dist:shot.d,wide:Math.tan(this.camera.fov*PI/360)*aspect,x:this.camera.position.x})
    if(this.teacher&&power<.4)this.teacher.talking=null // nobody speaks in the dark
    const last=`${film?'film':g.bows}-${act?.n}`
    if(act?.end&&!home&&act.at>3.32&&last!==this.thrown){this.thrown=last;this.paper.burst(tall)}
    this.paper.step(dt,h.tint.value,power)
    h.frame(this.camera,{t:time,beat,aspect,noise:this.u.uNoise.value})
  }
  // Who stands under a finger.
  at(x,y){
    let best=-1,near=.30
    this.people.forEach((p,i)=>{if(!p.on)return;const q=this.project(p.x,1.02,p.z),d=Math.hypot((q.x-x)*this.aspect,(q.y-y)*.62);if(d<near){near=d;best=i}})
    return best
  }
  // On the first screen all ten dance, and now and then a turn runs down the line.
  greet(time,i,reduced){
    const f=[...dance(time-.14*(i>>1),(i>>1)*.35),0,0],u=((time*.5-(i>>1)*.10)%5+5)%5
    f[13]=reduced||u>.62?0:ease(u/.62)*(i%2?1:-1);return f
  }
  // A movie has its own camera, so the stage is found as it was left.
  film(aspect,tall,name,{time,dt,reduced,kick,at,form,key}){
    const c=this.camera,[y,d,look]=shots[name][tall?1:0],fresh=!this[key],s=this[key]??={y,d,look,x:0}
    const k=fresh?1:1-Math.exp(-2.6*dt),drift=reduced||form===3?0:Math.sin(time*.37)*(tall?.14:.34),push=name==='room'||name==='home'?0:at/LOOP
    s.y=mix(s.y,y,k);s.d=mix(s.d,d-push*(name==='end'?-.5:.45),k);s.look=mix(s.look,look,k);s.x=mix(s.x,drift,k)
    c.fov=2*Math.atan(Math.tan(PI/8)*(aspect>1.777?1.777/aspect:1)*(tall?1:.955))*180/PI
    c.position.set(s.x,s.y,s.d);c.lookAt(s.x*.25,s.look,ROOM.wall)
    c.zoom=1+(reduced?0:.012*kick);c.updateProjectionMatrix()
    return s
  }
  destroy(){this.hall.destroy();this.me.dispose();for(const m of Object.values(this.skins))m.dispose();super.destroy()}
}

// Paper thrown from both sides on the last pose. It turns as it falls.
class Paper {
  constructor(parent,n=innerWidth<700?240:420){
    this.a=Array.from({length:n},()=>({life:0}));this.o=new T.Object3D();this.c=new T.Color()
    this.node=new T.InstancedMesh(new T.PlaneGeometry(.058,.098),new T.MeshBasicMaterial({side:T.DoubleSide}),n);this.node.frustumCulled=false;this.node.count=0;parent.add(this.node)
    this.node.setColorAt(0,this.c)
  }
  clear(){for(const p of this.a)p.life=0}
  burst(tall){
    this.a.forEach((p,i)=>{const s=i%2?1:-1,w=tall?1.9:4.6;Object.assign(p,{x:s*w,y:.2,z:-1.5+Math.random()*3,vx:-s*(.6+Math.random()*(tall?2.8:6.5)),vy:7.5+Math.random()*7.5,vz:(Math.random()-.4)*2.4,
      a:Math.random()*6,b:Math.random()*6,va:4+Math.random()*7,vb:(Math.random()-.5)*6,life:5+Math.random()*2.4,red:Math.random()<.34})})
  }
  step(dt,tint,power){
    let n=0;const {o,c}=this,k=Math.min(dt,.05)
    for(const p of this.a){
      if(p.life<=0)continue
      p.life-=k;p.vy-=9*k;const drag=p.vy<0?7.5:1.3;p.vx*=Math.exp(-1.25*k);p.vy*=Math.exp(-drag*k);p.vz*=Math.exp(-1.2*k)
      p.x+=(p.vx+Math.sin(p.a*.5+p.b)*.7)*k;p.y+=p.vy*k;p.z+=p.vz*k;p.a+=p.va*k;p.b+=p.vb*k
      if(p.y<.01){p.y=.012;p.va=p.vb=p.vx=p.vz=0;p.a=PI/2}
      o.position.set(p.x,p.y,p.z);o.rotation.set(p.a,p.b,0);const e=Math.min(1,p.life*1.6);o.scale.setScalar(e);o.updateMatrix();this.node.setMatrixAt(n,o.matrix)
      const l=(.34+.66*Math.abs(Math.cos(p.a)))*power;p.red?c.setRGB(tint.x*l,tint.y*l*.8,tint.z*l*.8):c.setRGB(.92*l,.95*l,l);this.node.setColorAt(n++,c)
    }
    this.node.count=n;this.node.visible=n>0;this.node.instanceMatrix.needsUpdate=true;this.node.instanceColor.needsUpdate=true
  }
}
