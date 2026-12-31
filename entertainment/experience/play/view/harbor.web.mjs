// "I was the final boss." Noya sleeps behind the harbour like a hill, wakes at
// the first touch and does as he is told for eighteen seconds. Then the lens
// comes down to the water, and it is us he is looking at.
import {T,World} from './common.web.mjs'
import {mix,approach,clamp,ease} from '../logic/base.web.mjs'
import {blast,sites,WARN} from '../logic/harbor.web.mjs'
import {sheet} from './friends.web.mjs'
import {picture,backdrop,fog,layer,quad,Flock,small} from './layers.web.mjs'
import {night,quay,House,beams,wall,Water,LINE} from './quay.web.mjs'
import {Crew} from './crew.web.mjs'
import {Noya,CHIN} from './noya.web.mjs'
import {cells} from './quay-cells.web.mjs'
import {cells as spray} from './spray-cells.web.mjs'

const TOWN=[['tower',1.55],['ice',2.32],['shed',2.36],['market',2.46],['box',2.12],['crane',2.42]]
// How each part is framed, on a wide screen and on a tall one. w: how much the
// lens sees across, at: how far down the ground of the quay lies, chin and size:
// Noya, row: the water the boat sails on, boat and big: how large it and the
// friends are.
const SHOTS={
  home:[{w:21.72,at:.60,chin:.95,size:13,row:-3.2,boat:1.9,big:1.1},{w:15.8,at:.585,chin:.75,size:20.5,row:-5,boat:2.3,big:1.35}],
  raid:[{w:21.72,at:.775,chin:3.55,size:13,row:-3.2,boat:1.9,big:1.1},{w:15.8,at:.69,chin:5.5,size:20.5,row:-5,boat:2.3,big:1.35}],
  switch:[{w:25.2,at:.40,chin:.18,size:13,row:-3.15,boat:1.55,big:.9},{w:15.8,at:.40,chin:.42,size:20.5,row:-4.7,boat:1.7,big:1}],
  sent:[{w:25.2,at:.625,chin:3.2,size:13,row:-3.15,boat:1.55,big:.9},{w:15.8,at:.53,chin:5.4,size:20.5,row:-4.7,boat:1.7,big:1}],
  boat:[{w:23.4,at:.565,chin:2.05,size:13,row:-4.05,boat:2.25,big:1.22},{w:15.8,at:.505,chin:3.1,size:20.5,row:-6.5,boat:2.7,big:1.62}],
  win:[{w:24.4,at:.41,chin:1.0,size:13,row:-2.15,boat:1.75,big:1.0},{w:17.4,at:.36,chin:.75,size:16.4,row:-2.75,boat:2.15,big:1.2}],
  lost:[{w:23.4,at:.50,chin:2.05,size:13,row:-4.05,boat:2.25,big:1.22},{w:15.8,at:.46,chin:3.1,size:20.5,row:-6.5,boat:2.7,big:1.62}]
}
// On the last page a card with the score lies over the water. Whatever is above
// it is left to Noya, from the tips of his ears, and to the whole of the boat.
const free=()=>{const n=globalThis.document?.getElementById?.('score'),h=globalThis.innerHeight;return n?.offsetParent&&h>0?(n.offsetTop+.12*n.offsetHeight)/h:0}
// On a phone held sideways the card stands on the left, so he and the boat move over.
const beside=()=>{const n=globalThis.document?.getElementById?.('score'),w=globalThis.innerWidth;return !!n?.offsetParent&&w>0&&n.offsetLeft+n.offsetWidth<.5*w}
const EARS=.49,KEEL=.223
function fit(shot,room,aspect,tall,least=1){
  const s={...shot},gap=room-mix(.055,.034,tall),stretch=Math.max(1,mix(aspect/1.6,1,tall)),keel=KEEL*s.boat
  // Wide, the lens steps back until all of it is in the picture. On a phone there
  // is no room beside him, so he comes down a little himself.
  const wide=clamp((EARS*13+s.chin-s.row+keel+.4)/gap*aspect/stretch,s.w*least,33)
  s.w=mix(wide,s.w,tall);const h=s.w*stretch/aspect
  s.row=mix(s.row,-clamp(1.9+(gap*h-10.5)*.15,1.9,2.9),tall)
  s.size=mix(s.size,clamp((gap*h-s.chin+s.row-keel-.7)/EARS,9,s.size),tall)
  s.at=gap-(keel-s.row)/h
  return s
}
const PACE={home:3,raid:6.4,sent:8,switch:2.3,boat:3.4,win:1.5,lost:3}
const FALL=.10,REST=.20,RISE=.34,BLOW=.40
// How high a paw is held, t seconds after the blow was asked for.
const paw=t=>t<0?1:t<FALL?1-(t/FALL)**1.7:t<FALL+REST?0:ease((t-FALL-REST)/RISE)
const inside=(zones,x,more=.13)=>zones.some(([p,r])=>Math.abs(p-x)<r+more)

export class Harbor extends World {
  async init(){
    const scene=this.scene,u=this.u,phone=small()
    this.camera=new T.OrthographicCamera(-10,10,9,-3,.1,110)
    const [bay,waves,town,ground,mist,foam,giant,crew]=await Promise.all([picture(phone?'bay-s.webp':'bay.webp'),picture('bay-waves.webp',{wrap:true}),picture(phone?'quay-s.webp':'quay.webp'),picture('quay-wall.webp',{wrap:true}),picture('mist.webp',{wrap:true}),picture(phone?'spray-s.webp':'spray.webp'),picture(phone?'noya-s.webp':'noya.webp'),sheet('crew.webp')])
    waves.wrapT=T.RepeatWrapping
    this.maps=[bay,waves,town,ground,mist,foam,giant,crew]
    Object.assign(u,{uMoon:{value:new T.Vector2(0,8)},uVeil:{value:0},uGrade:{value:new T.Vector3(1,1,1)}})
    this.sky=backdrop(scene,u,bay,night)
    const shared={uTime:u.uTime,uNoise:u.uNoise},haze=(more)=>fog(scene,shared,mist,{tone:[.44,.55,.64],deep:[.085,.165,.235],...more})
    this.far=haze({row:1,order:1,low:-1.9,high:2.5,floor:-2,span:30,alpha:.62,speed:.10})
    this.noya=new Noya(scene,shared,giant,{back:2,front:24})
    this.mid=haze({row:0,order:9,low:-.6,high:2.9,span:22,alpha:.55,speed:-.16})
    this.behind=new Flock(scene,foam,spray,phone?26:40,10)
    this.ground=quay(scene,shared,ground,12,sites)
    this.town=TOWN.map(([key,wide],i)=>new House(scene,shared,town,cells,key,14,sites[i],wide))
    this.beam=beams(scene,shared,18)
    this.surge=[wall(scene,shared,foam,spray.wall,20),wall(scene,shared,foam,spray.wall,25)]
    this.dust=new Flock(scene,foam,spray,phone?70:120,26)
    this.crew=new Crew(scene,shared,crew,town,foam,36)
    this.roll=wall(scene,shared,foam,spray.wall,34)
    this.water=new Water(scene,shared,28,{sky:this,fine:!phone,hidden:[],waves})
    this.splash=new Flock(scene,foam,spray,phone?60:100,44)
    this.low=haze({row:0,order:30,low:LINE-.5,high:LINE+.9,span:19,alpha:.30,speed:.3})
    this.veil=quad(scene,layer({uTime:u.uTime,uNoise:u.uNoise,uVeil:{value:0}},'uniform float uVeil;void main(){gl_FragColor=vec4(vec3(.010,.022,.036)*uVeil,uVeil);}'),46,[-60,-60,120,120])
    this.face=new Noya(scene,shared,giant,{back:47,front:50})
    for(const n of [this.face.tail,this.face.body,this.face.lids,...this.face.paws])n.node.visible=false
    this.face.head.both('peek')
    this.water.hidden=[this.water.node,this.dust.node,this.splash.node,this.low,this.roll,this.veil,this.face.node,...this.crew.nodes]
    this.shot={...SHOTS.home[0]};this.first=true
    this.reset()
  }
  reset(){
    this.down=sites.map(()=>-1);this.aimed=sites.map(()=>0);this.last=null;this.since=9;this.spent=null
    this.jolt=0;this.wet=0;this.knock=9;this.hand=1;this.smoke=0;this.pools=[[0,0],[0,0]]
    this.behind?.clear();this.dust?.clear();this.splash?.clear()
  }
  // Dust, planks and stone where a paw came down on the quay.
  crumble(x,size,heavy=true){
    const r=Math.random,s=()=>r()*2-1,night=[.50,.56,.64]
    this.dust.add({cell:'dust',x,y:.62*size,vy:.5*size,size:1.5*size,grow:2.4*size,life:1.05,rise:.05,alpha:.92,color:night})
    this.dust.add({cell:'burst',x,y:1.05*size,vy:1.4*size,size:2.2*size,grow:3.2*size,life:.62,rise:.03,alpha:.9,color:[.62,.66,.72]})
    for(let i=0;i<(heavy?7:3);i++)this.dust.add({cell:'ball',x:x+s()*1.1*size,y:.35+r()*.6,vx:s()*2.6,vy:.5+r()*1.1,size:(.8+r()*.9)*size,grow:.9,turn:r()*6,spin:s()*.5,life:1.0+r()*.9,rise:.08,drag:1.7,alpha:.62,color:night})
    for(let i=0;i<(heavy?13:5);i++)this.dust.add({cell:'bit'+(1+Math.floor(r()*4)),x:x+s()*.9*size,y:.4+r()*.8,vx:s()*6.4,vy:3.4+r()*5.6,size:.12+r()*.24,turn:r()*6,spin:s()*11,life:1.0+r()*.5,rise:.01,fall:15,alpha:1,color:[.46,.48,.52]})
  }
  // A column of water where a paw struck the harbour.
  strike(x,row,size){
    const r=Math.random,s=()=>r()*2-1,c=[.80,.92,1.02],up=(cell,high,more)=>this.splash.add({cell,x,y:row+high*.42,size:high*.72,grow:high*.85,vy:high*.36,life:.74,rise:.045,alpha:.96,color:c,...more})
    up('jet',3.3*size,{life:.86});up('fanL',2.0*size,{x:x-1.05*size,vx:-1.2*size});up('fanR',2.0*size,{x:x+1.05*size,vx:1.2*size})
    for(let i=0;i<6;i++)this.splash.add({cell:'mist',x:x+s()*1.5*size,y:row+.3+r()*1.2*size,vx:s()*1.6,vy:.6+r()*1.6,size:(1.4+r()*1.6)*size,grow:1.2,turn:r()*6,life:.7+r()*.7,rise:.16,drag:1.2,alpha:.20,color:c})
    this.water.hit(x,row-.05,1.75*size)
  }
  // Both paws press the harbour down and it comes over the quay.
  flood(x,size){
    const r=Math.random,s=()=>r()*2-1,c=[.72,.84,.93],add=(cell,o)=>this.dust.add({cell,x,y:1.2*size,size:3*size,grow:3*size,life:.8,rise:.05,alpha:.94,color:c,...o})
    add('jet',{x:x+s()*.6,y:1.7*size,vy:2.4*size,size:3.1*size,grow:2*size,life:.8,alpha:.8})
    add('fanL',{x:x-3.2*size,y:1.75*size,vx:-2.6,vy:1.6*size});add('fanR',{x:x+3.2*size,y:1.75*size,vx:2.6,vy:1.6*size})
    for(let i=0;i<3;i++)add('wall',{x:x+(i-1)*2.7*size,y:.9*size,vy:2.2*size,size:(2.3+r()*.7)*size,grow:1.6*size,life:.62+r()*.2,alpha:.8})
    for(let i=0;i<6;i++)add('mist',{x:x+s()*3.4*size,y:.6+r()*2.2*size,vx:s()*1.5,vy:.6+r()*1.2,size:(1.6+r()*1.6)*size,grow:1.1,turn:r()*6,life:1.1+r()*.9,rise:.18,drag:1.1,alpha:.20})
  }
  render(g,{t,dt,aspect,home,reduced}){
    this.frame(t,aspect)
    const u=this.u,cam=this.camera,tall=clamp((1.22-aspect)/.66),still=!!reduced,cut=this.first||dt===0
    if(this.game!==g||g.stage==='raid'&&!g.tape.length&&(this.last||this.down.some(v=>v>=0))){this.game=g;this.reset()}
    const stage=home?'home':g.stage==='empty'?'raid':g.stage,raid=stage==='raid'||stage==='home',rest=g.rest||0
    this.age=this.was===stage?(this.age||0)+dt:0
    if(this.was!==stage){this.before=this.was;this.was=stage}
    const near=(a,b,k)=>cut?b:approach(a,b,k,dt)

    // A friend's attack: he wakes and gets up, both paws come down once, the harbour
    // is gone, and only then the lens sinks to the water.
    const sent=stage==='switch'&&this.before==='home',blow=sent?this.age-BLOW:-1

    // The lens
    const act=sent&&blow<FALL+.10?'sent':stage,[a,b]=SHOTS[act],pace=stage==='win'&&this.age<1.1?0:PACE[act],aside=(stage==='win'||stage==='lost'||stage==='switch'&&!sent)&&beside(),room=aside?1:stage==='win'||stage==='lost'?free()||mix(.60,.45,tall):1
    let to={};for(const key in a)to[key]=mix(a[key],b[key],tall)
    if(stage==='win'||aside)to=fit(to,room,aspect,tall,aside?.66:1)
    if(cut||pace)for(const key in to)this.shot[key]=near(this.shot[key],to[key],pace)
    const s=this.shot,w=s.w*Math.max(1,mix(aspect/1.6,1,tall)),h=w/aspect
    this.jolt=Math.max(0,this.jolt-dt*3.4)
    const shake=still?0:this.jolt**2*.17,aim=home?0:raid?g.aim:stage==='boat'?g.replayAim:0
    this.pan=near(this.pan||0,aside?-.2*w:still||home?0:raid?aim*.045:stage==='boat'?g.x*mix(.05,.02,tall):0,4)
    const cx=this.pan+shake*Math.sin(t*61),cy=s.at*h-h/2+shake*Math.sin(t*97)
    cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2;cam.position.set(cx,cy,26);cam.updateProjectionMatrix();cam.updateMatrixWorld()
    const top=cy+h/2,bottom=cy-h/2

    // The sky. The moon stands behind the place where he sleeps.
    const plate=mix(Math.max(16.6,h*1.22),30,tall),sea=mix(1.15,1.5,tall)
    u.uPlate.value.set(plate*1.7778,plate);u.uAnchor.value.set(.4095,.66+sea/plate)
    u.uView.value.set(w,h);u.uLook.value.set(cx*.35,cy+(cy-1.4)*-.12)
    u.uMoon.value.set(0,sea+.40*plate)

    // What he does: whom he looks at and where his paws are.
    if(raid&&!home&&g.tape[g.tape.length-1]!==this.last){this.last=g.tape[g.tape.length-1];this.since=0}
    else this.since+=dt
    const hit=this.last,next=stage==='boat'&&g.hull?g.incoming:null,past=stage==='boat'?g.impacts[g.impacts.length-1]:null
    const c=next?g.countdown:9,ago=past?g.age-past.time:9,k=next?clamp(1-c/WARN):0
    let look=aim,paws=[null,null],power=0,wide=0,shut=0,zones=[]
    const hold=(xs,up,more,lift=()=>0)=>{
      // Two places are shared out between two paws, one goes to the nearer.
      if(xs.length>1){const o=[...xs].sort((p,q)=>p-q);paws=o.map(x=>({x,up,high:lift(x),...more}))}
      else{if(Math.abs(xs[0])>.3)this.hand=xs[0]<0?0:1;paws[this.hand]={x:xs[0],up,high:lift(xs[0]),...more}}
    }
    if(raid&&!home){
      const fresh=hit&&this.since<FALL+REST+RISE*.7,kind=fresh?hit.kind:g.nextKind,ready=clamp((this.age-.18)*3.4)
      const xs=kind==='wave'?[hit.x-1.9,hit.x+1.9]:blast({kind,x:fresh?hit.x:aim}).map(p=>p[0])
      zones=blast({kind:g.nextKind,x:aim});power=ready*(this.since<FALL+REST?.0:1)
      // In front of him a waiting paw stays below his eyes.
      const lift=x=>-.125*(1-ease((Math.abs(x)/s.size-.33)/.13))
      if(ready>0||fresh)hold(xs,fresh?paw(this.since):1-.04-.04*Math.sin(t*2.6),{y:0,quick:fresh},lift)
      look=fresh&&kind!=='fork'?hit.x:aim;shut=this.since<.42?.5*ease(this.since/.06)*(1-ease((this.since-.34)/.08)):0
      wide=this.before==='home'&&this.age<.75?1:0
      if(stage==='raid'&&g.stage==='empty'){paws=[null,null];power=0;shut=.7}
    }else if(stage==='switch'){
      look=0;wide=this.age>(sent?1.15:.35)?1:0
      if(sent&&blow<FALL+REST)hold([-3.8,3.8],paw(blow),{y:0,quick:blow>0})
    }
    else if(stage==='boat'){
      const wave=next?.kind==='wave',land=s.row+.34*s.boat
      if(past&&past.kind!=='wave'&&ago<REST+RISE*.8&&!(wave&&c<WARN-.12))hold(blast(past).map(p=>p[0]),paw(ago+FALL),{y:land,over:true,quick:true,front:32})
      else if(wave&&c<WARN&&c>.42){const v=WARN-c-.20;hold([next.x-2.1,next.x+2.1],paw(v),{y:0})}
      else if(next&&!wave&&c<.66)hold(blast(next).map(p=>p[0]),c<FALL?1-((FALL-c)/FALL)**1.7:1,{y:land,over:true,front:32})
      look=next&&!wave?mix(aim,next.x,ease(k*3)):aim
      zones=next&&!wave?blast(next):[];power=next&&!wave?ease(k*2.4)*(c<FALL?c/FALL:1):0
      wide=next?.kind==='fork'&&c<.7?.8:0
    }else if(stage==='win'){look=g.x*.4;shut=ease((this.age-.25)/1.1)}
    const asleep=home?1:stage==='win'?ease((this.age-1.5)/1.0):(stage==='raid'||sent)&&this.before==='home'?1-ease(this.age/.30):0
    const cry=stage==='lost'?ease(this.age/.75):0
    this.noya.s.uLight.value.set(.74,.86,1.0);this.noya.s.uMoonlight.value.set(.30,.45,.60);this.noya.s.uAir.value.set(.075,.150,.215,.16)
    const floor=s.chin-CHIN*s.size;this.noya.s.uFoot.value.set((-.55-floor)/s.size,(1.9-floor)/s.size,.90,0)
    this.noya.render({chin:s.chin,size:s.size,look,paws,t,dt,asleep,wide,shut,still,snap:cut,swish:home||stage==='win'?.5:1})
    const tail=this.noya.tail;tail.node.scale.setScalar(mix(.86,.58,tall));tail.node.position.set(mix(.52,.25,tall),mix(.02,home?-.10:-.04,asleep)*mix(1,.4,tall)+.16*tall,0)

    // Blows land. In the raid the town pays, on the water it is our turn.
    if(raid&&!home&&hit&&this.since>=FALL&&this.spent!==hit){
      this.spent=hit;this.jolt=1
      if(hit.kind==='wave'){this.wash={x:hit.x,age:0};this.wet=1;this.flood(hit.x,mix(1,1.2,tall))}
      else for(const [x] of blast(hit))this.crumble(x,mix(1,1.15,tall))
    }
    if(stage==='boat'&&next?.kind==='wave'&&c<WARN-.20-FALL&&this.swept!==next.time){this.swept=next.time;this.wash={x:next.x,age:0};this.wet=.8;this.jolt=.6;this.flood(next.x,mix(.9,1.1,tall))}
    if(past&&past!==this.fell){
      this.fell=past;this.jolt=past.kind==='wave'?.45:.85
      if(past.kind!=='wave')for(const [x,r] of blast(past))this.strike(x,s.row,r/2.15*mix(1.05,1.25,tall))
    }
    if(!past)this.fell=null
    if(sent&&blow>=FALL&&blow-dt<FALL){this.jolt=1;for(const x of [-3.8,3.8])this.crumble(x,mix(1.25,1.4,tall))}
    for(const i of g.buildings)if(this.down[i]===-1)this.down[i]=raid&&!home&&hit?Math.min(0,-.001-Math.max(0,FALL-this.since)):sent&&blow<0&&!cut?-(FALL-blow+.035*Math.abs(Math.abs(sites[i])-3.8)):9
    for(const [i,house] of this.town.entries()){
      const gone=g.buildings.has(i)
      if(!gone)this.down[i]=-1
      else if(this.down[i]<0){this.down[i]=Math.min(this.down[i]+dt,0);if(this.down[i]>=-.0011&&(sent||this.since>=FALL)){this.down[i]=0;if(sent)this.crumble(sites[i],.7,false)}else if(this.down[i]===0)this.down[i]=-.001}
      else this.down[i]+=dt
      const age=gone&&this.down[i]>=0?this.down[i]:-1,lit=raid&&!home&&power>.1&&inside(zones,sites[i])?1:0
      this.aimed[i]=near(this.aimed[i],lit*(gone?.45:1),lit?16:9)
      const flick=gone?.55+.45*Math.sin(t*(7+i)+i*3)*Math.sin(t*2.3+i):.93+.07*Math.sin(t*1.7+i*2)
      house.render(age<0?0:age<.09?age/.09*.5:.5+.5*clamp((age-.09)/.36),this.aimed[i],flick)
      this.ground.u.uLamps.value[i]=gone?.35*flick:.95
    }

    // The light of his eyes
    const spot=zones[0]?.[0]??aim,ground=raid?mix(1.1,1.3,tall):s.row
    const [e0,e1]=this.noya.eyes,reach=raid?.95:(zones[0]?.[1]??2)*.72
    this.beam.u.uFrom.value.set(...e0,...e1);this.power=near(this.power||0,power,11)
    if(zones.length>1)this.beam.u.uTo.value.set(...[...zones].sort((p,q)=>p[0]-q[0]).flatMap(([x])=>[x,ground]))
    else this.beam.u.uTo.value.set(spot-.22,ground,spot+.22,ground)
    this.beam.u.uWide.value.set(.10*s.size/13,reach);this.beam.u.uPower.value=this.power*.40
    this.beam.visible=!raid&&this.power>.004
    this.beam.renderOrder=raid?18:31
    this.ground.u.uPool.value.set(spot,1.3,raid?this.power*.85:0,0)
    this.wet=Math.max(0,this.wet-dt*.42);this.ground.u.uWet.value=clamp(this.wet*1.5)
    const pools=this.water.u.uPool.value
    for(const [i,p] of pools.entries()){
      const z=stage==='boat'?zones[i]:null
      if(z)p.set(z[0],z[1],mix(.34,1,ease(k*1.15)),ease((k-.25)/.6))
      else p.z=near(p.z,0,stage==='boat'&&ago<.3?15:8)
    }

    // The raid's wave comes over the quay and runs off it again.
    const wash=this.wash
    if(wash){wash.age+=dt;if(wash.age>1.5||stage!=='boat'&&!raid)this.wash=null}
    for(const [i,node] of this.surge.entries()){
      node.visible=!!this.wash
      if(!this.wash)continue
      const v=wash.age-i*.05,up=ease(v/.13)*(1-ease((v-.34)/.80)),high=(i?3.3:5.0)*mix(1,1.15,tall)
      node.position.set(0,i?-.35:-.1,0);node.scale.set(1,Math.max(.01,high*up),1)
      node.u.uShape.value.set(i?.27:.21,wash.x,4.1+wash.age*2.2,1);node.u.uAlpha.value=clamp(up*3);node.u.uSpill.value=1;node.u.uLight.value.setScalar(i?.96:.78)
    }
    // The same wave on its way to the boat
    const wave=stage==='boat'&&g.hull?(next?.kind==='wave'?1-c/.86:past?.kind==='wave'&&ago<.55?1+ago/.86:-1):-1
    this.roll.visible=wave>0
    if(wave>0){
      const base=mix(LINE+.05,s.row-.10*s.boat,wave**1.5),high=mix(.55,1.05*s.boat,Math.min(1.35,wave**1.2))*ease(wave*4)
      this.roll.position.set(0,base-.12*high,0);this.roll.scale.set(1,high,1);this.roll.renderOrder=wave>1?43:34
      this.roll.u.uShape.value.set(mix(.42,.23,Math.min(1,wave)),0,9,0);this.roll.u.uAlpha.value=1-ease((wave-1.12)/.45);this.roll.u.uSpill.value=1
    }
    const swell=wave>0&&wave<1.4?.55*s.boat*Math.exp(-(((wave-.93)*3.4)**2)):0

    // The boat and everybody on it
    const at=stage==='boat'||stage==='lost'||stage==='win'||stage==='switch'
    let bx=stage==='switch'?0:g.x,speed=stage==='boat'?g.speed:0,side=false
    if(stage==='win'){
      // He sails home past the sleeping giant, from one side of the picture to the other.
      const go=Math.max(0,this.age-1.4),wrap=w+2.6*s.boat
      side=this.age>1.72;bx=side?((g.x*.4-.6+go*1.05*ease(go/2)+wrap/2)%wrap)-wrap/2:mix(g.x,g.x*.4-.6,ease(this.age/1.4))
      speed=side?1.6:this.age>1.25?5:0
    }
    const bob=still?0:.055*Math.sin(t*2.1)+.03*Math.sin(t*3.7),lift=stage==='boat'||stage==='lost'?Math.max(0,g.y)*mix(1,1.15,tall):0
    // Struck, it is pressed down and rocks until it has settled.
    if(stage==='boat'&&g.hull<this.hull)this.knock=0
    this.hull=g.hull;this.knock+=dt
    const rock=stage==='boat'?Math.exp(-this.knock*2.7):0,sank=stage==='boat'||stage==='lost'?ease((g.sank||0)/.95):0
    const by=s.row+bob+swell*.5+lift-sank*.50*s.boat-(still?.12:.40)*s.boat*rock*Math.cos(this.knock*8.5)**2*clamp(this.knock*14)
    const turn=(still?0:.022*Math.sin(t*1.6))-speed*(side?0:.011)-sank*(.58+(still?0:.05*Math.sin(t*1.3)))+(still?0:rock*.36*Math.sin(this.knock*10.5))+(lift>0?clamp(-(by-(this.by??by))/Math.max(dt,.001)*.012,-.14,.14):0)
    this.by=by
    this.crew.render(cam,g,{t,dt,row:s.row,size:s.boat,big:s.big,x:bx,y:by,turn,speed,sea:s.row+swell*.5+bob*.4-.045*s.boat,sank,side,on:at,swell:swell*.4,calm:stage==='win',light:[.76,.86,1.0]})
    this.water.u.uBoat.value.set(bx,s.row+.02,speed,at&&g.sank<.3?clamp(1-lift*.8):0)

    // Water
    const depth=Math.max(.2,LINE-bottom),flat=mix(stage==='raid'?4:1.55,1.18,tall)
    this.water.frame(cx,w*1.04,Math.max(3,Math.min(depth*flat,mix(9,12,tall))*1.1+1.2),cx*.35,(cy-1.4)*-.12)
    this.water.u.uRow.value=s.row;this.water.u.uFlat.value=flat;this.water.u.uFar.value=mix(5,11,tall)
    this.water.u.uMoon.value.set(this.pan*.65,mix(.72,.9,tall)*(stage==='raid'?.8:1),.40*plate,sea)
    this.water.step(dt)

    // Smoke hangs over the ruins for the rest of the night.
    this.smoke-=dt
    if(this.smoke<0&&dt>0){
      this.smoke=mix(.34,.55,tall);const ruins=[...g.buildings].filter(i=>this.down[i]>.5)
      if(ruins.length&&!home){const x=sites[ruins[Math.floor(Math.random()*ruins.length)]];this.behind.add({cell:'smoke',x:x+Math.random()-.5,y:1.2,vx:.15,vy:.5+Math.random()*.35,size:1.3+Math.random(),grow:.5,turn:Math.random()*.6-.3,spin:.06,life:4.2,rise:.25,alpha:stage==='win'?.12:.26,color:[.27,.34,.42]})}
    }
    this.behind.step(dt,cam,t);this.dust.step(dt,cam,t);this.splash.step(dt,cam,t)

    // He bends down and has a look at whoever is left.
    this.veil.material.uniforms.uVeil.value=cry*.5;this.veil.visible=cry>.01
    this.face.node.visible=cry>.01;this.noya.head.node.visible=cry<=.01;if(cry>.01)this.noya.lids.node.visible=false
    if(cry>.01){
      const f=this.face,size=mix(s.size,mix(h*1.62,w*1.72,tall),cry),eye=.854,to=Math.max(cy+h*mix(.155,.18,tall),top-(room-.035)*h+.175*size),from=s.chin+(eye-CHIN)*s.size
      f.s.uBreath.value=still?0:.004*Math.sin(t*1.5);f.s.uLight.value.set(1,1,1.03);f.s.uFoot.value.set(-9,-8,0,0)
      f.node.scale.setScalar(size);f.node.position.set(cx+(still?0:.10*Math.sin(t*.7)),mix(from,to,cry)-eye*size,0)
      f.head.u.uPivot.value.set(0,.735);f.head.both('peek',{turn:still?0:.03*Math.sin(t*.9),from:[-.02,.735]});f.head.u.uAlpha.value=1;f.head.u.uMix.value=0
    }
    this.first=false
  }
  destroy(){super.destroy();this.water?.destroy();for(const m of this.maps??[])m.dispose()}
}
