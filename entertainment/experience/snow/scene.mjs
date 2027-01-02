// One picture of the ride: the mountain, my room standing in it, me on the board and all
// the snow between. The film is drawn by the very same hands.
import {Land,bend} from './land.mjs'
import {Me} from './me.mjs'
import {Room} from './room.mjs'
import {Powder} from './powder.mjs'
import {Sign} from './ten/sign.mjs'
import {looks,blend} from './look.mjs'
import {PARTS,START,HOME,where,ground,rows,things,clouds,wisps,white,pace,seconds,JUMPS} from './course.mjs'
import {follow,spot,mix,clamp,ease,ramp,last} from './view.mjs'

export function lightAt(b){
  const i=PARTS.indexOf(last(PARTS,p=>b>=p.at));if(i<1||b>=HOME)return looks.moak
  const p=PARTS[i];return blend(looks[PARTS[i-1].look],looks[p.look],ramp(b,p.at-.2,p.at+(p.look==='crater'?2.4:.2)))
}
// beat, how much of the height I fill, where my feet are (across, down), which way we look, where the horizon is.
const WIDE=[[4,.50,.31,.84,40,.50],[19.5,.50,.31,.84,40,.50],[21.6,.38,.37,.64,34,.58],[25.2,.42,.34,.74,38,.54],[27.4,.50,.31,.84,40,.50],[31.4,.50,.32,.84,40,.50],[34,.36,.43,.64,30,.43],[37,.31,.49,.62,24,.40],[41,.35,.45,.66,32,.43],[44.6,.48,.32,.82,40,.50],[46.5,.53,.31,.86,42,.50],[55,.52,.31,.85,42,.50],[64,.50,.31,.84,40,.50],[71,.50,.31,.84,40,.50],[75.4,.60,.36,.88,33,.50],[77.6,.40,.45,.74,17,.60],[80.2,.40,.50,.76,9,.63],[83,.52,.50,.86,9,.60],[84.6,.50,.40,.82,26,.52],[88,.50,.33,.84,38,.50],[92,.52,.33,.85,40,.50]]
const TALL=[[4,.42,.40,.80,48,.47],[19.5,.42,.40,.80,48,.47],[21.6,.33,.46,.64,42,.55],[25.2,.36,.43,.72,46,.51],[27.4,.42,.40,.80,48,.47],[31.4,.42,.40,.80,48,.47],[34,.31,.48,.64,38,.42],[37,.27,.50,.62,30,.39],[41,.30,.48,.66,38,.42],[44.6,.40,.41,.78,48,.47],[46.5,.44,.40,.81,50,.47],[55,.43,.40,.80,50,.47],[64,.42,.40,.80,48,.47],[71,.42,.40,.80,48,.47],[75.4,.50,.43,.84,40,.47],[77.6,.34,.49,.72,20,.55],[80.2,.34,.50,.74,10,.57],[83,.44,.50,.82,10,.55],[84.6,.42,.45,.78,34,.48],[88,.42,.41,.80,46,.47],[92,.44,.41,.80,48,.47]]
function key(list,b){if(b<=list[0][0])return list[0].slice(1);for(let i=1;i<list.length;i++)if(b<=list[i][0]){const a=list[i-1],c=list[i],t=ease((b-a[0])/(c[0]-a[0]));return a.slice(1).map((v,j)=>mix(v,c[j+1],t))}return last(list).slice(1)}
const riding=b=>b>=0&&b<HOME
// Who sits behind a desk rides a cloud. So high above the snow is the line where the camera's picture of me ends.
const HOVER=.5

export class Scene {
  constructor(gpu,art,w,h,make=null){
    this.gpu=gpu;this.art=art;this.land=make?.land||new Land(gpu,art);this.me=make?.me||new Me(gpu,art);this.room=make?.room||new Room(gpu,w,h);this.sign=make?.sign||new Sign(gpu,.55)
    if(!make){this.land.shape(rows());this.things=things(art.at.cut);this.clouds=clouds(art.at.air);this.wisps=wisps(art.at.air)}else{this.things=make.things;this.clouds=make.clouds;this.wisps=make.wisps}
    this.reset()
  }
  reset(){this.off=[0,0];this.tip=1.8;this.powder=new Powder(this.art.at.air);this.cy=ground(START);this.was=null;this.spread=0;this.soak=0;this.fell=false;this.land.marks.fill(0)}
  // How the mirror sees the room: which part of the picture the screen shows, and the camera for it.
  frame(home,wide,aspect){
    const w=Math.min(1,aspect/wide),h=Math.min(1,wide/aspect),x=clamp(1-home.x-w/2,0,1-w),y=clamp(home.y+home.tall*.08-h,0,1-h),win=[x,y,w,h],tan=aspect<1?.63:.52
    const size=home.tall/1.55*1.7/h,ax=(1-home.x-x)/w,ay=(home.y-y)/h,mid=mix(ay-size*(1.12/1.7),.52,this.sat);return {win,size,ax,ay,mid,tan}
  }
  // How much of me sits behind a desk: all of me, until I get up and have feet. risen: the beat of that.
  sit(b){this.sat=this.desk?this.risen===undefined?1:1-ramp(b,this.risen,this.risen+2.4):0}
  // How much of me rides a cloud: all the way behind a desk, little by little for whoever comes too close.
  get near(){return Math.max(this.sat,ease(clamp(this.soak||0)))}
  closer(tall){return 1+(tall?1:2)*this.near}
  // e: how high above my feet the picture of me ends, for those who have no feet in it.
  camera(b,s,aspect,room,e=0){
    const tall=aspect<1,k=key(tall?TALL:WIDE,b),up=s.jump?.kind==='table'||!s.jump&&s.air!==null?clamp(s.over/7):0
    k[0]*=1-.22*up;k[2]-=.17*up;k[1]+=.06*up;k[4]-=.05*up
    // From the waist up I am smaller, so the camera comes closer, and looks at the cloud instead of the feet.
    const near=this.near;k[0]*=this.closer(tall);k[2]-=.08*near
    // However much of me the camera sees, all of it fits in up to the hair.
    if(riding(b))k[0]=Math.min(k[0],(k[2]-.07)*1.7/Math.max(.3,this.tip))
    // I may rise in the picture, but never out of it.
    if(riding(b)&&s.air!==null)this.cy=Math.max(this.cy,s.y-Math.max(.1,(k[2]-.06)/k[0]*1.7-this.tip))
    const go=riding(b)?ramp(b,.25,4.2):0,q=[room.size,room.ax,room.ay-e*room.size/1.7,0,room.mid].map((v,i)=>i?mix(v,k[i],go):v*(k[0]/v)**go)
    return follow({foot:[0,this.cy+mix(HOVER*near,mix(e,HOVER,go),this.sat),0],size:q[0],ax:q[1],ay:q[2],yaw:q[3]*Math.PI/180,tall:room.tan,aspect,mid:q[4]})
  }
  // s: what the ride says. news: what has just happened. hands: where my open hands are.
  step(b,dt,s,news=[],hands=null){
    this.sit(b);const p=this.powder,ride=riding(b),at=ride?s.s:START,ox=s.ox*(this.sway??1),v=ride?pace(b):0,rate=1-Math.exp(-dt*(s.air===null?16:9))
    const y=ride?s.y:ground(START);if(this.was===null||Math.abs(at-this.was)>8){this.cy=y;this.was=at;this.land.marks.fill(0);this.land.mark(at,at,0)}
    // High up the camera falls and rises along with me, so that I never leave the picture.
    if(ride&&s.air!==null&&s.jump&&s.jump.kind!=='table')this.cy+=(y-(this.ly??y))*.85*ramp(s.air,.12,.4)
    this.ly=ride?y:null;this.cy+=(y-this.cy)*rate+(ride?0:(y-this.cy)*.5)
    // Going up I rise in the picture. Coming down it keeps up with me, or my feet would leave it.
    if(ride)this.cy=Math.min(this.cy,y+.3)
    this.deep=ride?Math.max(0,...JUMPS.map(j=>j.kind==='table'?0:ramp(b,j.at-.2,j.at+1.4)*(1-ramp(b,j.at+j.long[0]-1.2,j.at+j.long[0]+.4)))):0
    if(ride&&at>this.was){if(this.sat<.5)this.land.mark(this.was+.5,at+.5,s.air===null?.9:0);this.was=at}
    const want=ride?9:b>=HOME?3.4*(1-ramp(b,HOME+.4,HOME+4.6)):s.bend*1.5;this.spread+=(want-this.spread)*(1-Math.exp(-dt*(ride?1.1:want>this.spread?7:1.6)))
    if(b<0){this.fell=false;if(s.bend>.25&&p.rnd()<dt*s.bend*16)p.add('snow3',{s:START+(p.rnd()*2-1)*.8,y:ground(START)+.05,z:(p.rnd()-.3)*.8,vs:(p.rnd()*2-1)*1.4,vy:.7,size:.28,grow:2.4,life:.9,thick:.4,front:p.rnd()<.4})}
    if(ride&&!this.fell){this.fell=1;const y0=ground(START),w=this.side??1
      // It shoots up on both sides of me and stays low in front, so that my face is never hidden.
      for(const side of [-1,1]){p.burst({s:START+side*1.7*w,y:y0-.1,z:.1,vs:side*1.6*w+1,power:1.15,n:10,wide:1.3*w,high:2.5,front:1});p.burst({s:START+side*.9*w,y:y0-.1,z:.35,vs:side*2.4*w+1,power:.7,n:4,wide:.7*w,high:1.2,front:1})}
      p.burst({s:START,y:y0,z:-.6,vs:3,power:1.1,n:8,wide:2.6,high:2.7,front:0})}
    if(this.fell===1&&b>1.5){this.fell=2;for(let i=0;i<16;i++)p.burst({s:START+(i-8)*.55,y:ground(START)-.2,z:-2-(i%4)*.8,power:.95,n:2,wide:1.8,high:3.2,front:0})}
    if(ride){
      if(this.sat>.5){if(b>.8&&p.rnd()<dt*26)p.thread(at+ox-.9+p.rnd()*1.1,y+HOVER-.35+p.rnd()*.35,.1-p.rnd()*.3,v)}
      else if(s.air===null&&b>.4)p.tail(dt,{s:at+ox,y,v,lean:s.lean,deep:s.bend*.6+(b>90?2.4*ramp(b,90,91.4):0)})
      if(s.jump?.kind==='glide'&&s.wings>.45&&hands)for(const [x,h] of hands)if(p.rnd()<dt*34)p.thread(at+ox+x+this.off[0],y+h+this.off[1],0,v)
    }
    for(const n of news){
      if(n.kind==='up')p.burst({s:at,y,vs:v*.55,power:.5+n.power*.4,n:9,wide:1.1,high:1.5,front:.35})
      if(n.kind==='down')p.burst({s:at+.2,y,vs:v*.72,power:.55+n.hard*.75,n:Math.round(12+n.hard*16),wide:1.9,high:2.2,front:.42})
      if(n.kind==='hit')p.burst({s:at+.3,y:y+1.55,vs:v*.62,power:1.05,n:26,wide:1.2,high:.5,front:.6})
      if(n.kind==='under')p.burst({s:at,y:y+1.7,z:-.6,vs:v*.2,power:.45,n:7,wide:1.2,high:.3,front:.1})
    }
    p.flakes(ride?22:Math.round(26*clamp(Math.max(this.spread/1.3,b>=HOME?1-ramp(b,HOME+3,HOME+5.5):0))),at,this.cy+1,v,dt,4.2);p.step(dt)
  }
  // to: null for the screen. who: {cut, body, wide} as the camera sees me now, or {frame, wide} as I was.
  // here: how much of me is there at all. Whoever walks out of the camera's picture fades from this one.
  // veil: how much white hides one mountain from the next, if not what the beat says.
  draw(to,{b,s,time,who,home,words=null,light=0,picture,here=1,veil=white(b)}){
    this.sit(b);const {gpu,land,me,sat}=this,W=to?to.w:gpu.canvas.width,H=to?to.h:gpu.canvas.height,aspect=W/H,ride=riding(b),room=this.frame(home,who.wide,aspect),at=ride?s.s:START,e=sat?Math.max(0,(home.y-1)*1.55/home.tall):0,view=this.camera(b,s,aspect,room,e),look=lightAt(b)
    // How far to both sides the screen sees, against the 1.7 metres of a wide one.
    if(!ride)this.side=Math.min(1,.43*aspect/room.size)
    // An upright screen is narrow, and so is one that is close to me: leaning carries me less far there.
    this.sway=clamp((aspect-.3)/1.2,.22,1)/this.closer(aspect<1)
    const fallen=ride?clamp(b/1.55)**2.4:0,snow=this.spread,world=ride||snow>.02,inside=!ride||b<5
    const small=Math.min(1,Math.sqrt((this.points||1.3e6)/(W*H)));land.size(Math.round(W*small),Math.round(H*small))
    if(world){
      const far=(x,z)=>x>-9+z*.14&&x<175-z*.4,rows=[],puffs=this.powder.rows(at,false)
      for(const t of this.things){const x=t.s-at;if(!far(x,t.z))continue;const z=t.z-bend(x);rows.push([spot(view,[x,t.y,z])[2],[x,t.y,z,t.tall,...t.part,t.wide,t.shade,t.air,1]])}
      for(const c of this.clouds){const x=c.s-at;if(b<c.from||b>c.to||x<-60+c.z*.2||x>330)continue;puffs.push([x,c.y,c.z-bend(x)*.6,c.tall,...c.part,c.wide,c.shade,.42,c.thick*ramp(b,c.from,c.from+1.2)*(1-ramp(b,c.to-1,c.to))])}
      const run=1-(this.deep||0);if(ride&&run>.02)for(const c of this.wisps){const x=((c.x-at*.5)%420+420)%420-110;puffs.push([x,this.cy+c.y,c.z,c.tall,...c.part,c.wide,1,.5,.62*run*ramp(x,-110,-60)*(1-ramp(x,260,310))])}
      rows.sort((a,b)=>b[0]-a[0]);const near=puffs.map(p=>[spot(view,p)[2],p]).filter(p=>p[0]>.9).sort((a,b)=>b[0]-a[0]).map(([d,p])=>{if(d<9&&p[3]>3)p[11]*=clamp((d-2)/7);return p})
      const v=ride?pace(b)/50:0;land.draw({view,look,from:at,time:time%997,cards:rows.filter(r=>r[0]>.7).map(r=>r[1]),puffs:near,drift:[-v,0,0],mist:this.cy-mix(30,9.5,this.deep||0)});land.show(to);land.front(to,{view,look},[],this.powder.drifting(at,false))
    }
    if(inside){
      const y0=ground(START),it=who.frame||who.body,soles=it&&sat<.5?[[29,31],[30,32]].flatMap(l=>l.flatMap(i=>[it.joints[i].x,it.joints[i].y])):null;
      this.room.draw(to,{view,soles,press:(ride?1-ramp(b,0,.3):1)*here,wide:who.wide,tall:it?.tall,view0:follow({foot:[0,0,0],size:room.size,ax:room.ax,ay:room.ay,yaw:0,tall:room.tan,aspect,mid:room.mid}),win:room.win,picture:ride?this.room.empty:picture,fallen,snow,dim:ride?1-ramp(b,0,1.6):clamp(snow/1.4),gone:[at-START,-y0,0],time})
    }
    // One mountain never turns into the next before our eyes, whether anybody stands there or not.
    const blow=()=>land.cloud(to,b>=HOME?looks.moak:b>90?blend(look,looks.moak,ramp(b,90.6,91.8)):look,veil,time)
    if(!who.body&&!who.frame){this.sign.write(words||[' '],aspect<1);this.sign.light+=((words?light:0)-this.sign.light)*.3;this.sign.draw(to,aspect,aspect<1,1,false);blow();return {view,head:1,room}}
    // My place on the snow. In the room my feet are where they really are.
    who.frame?me.recall(who.frame,who.wide):me.take(who.cut,who.body,who.wide)
    const body=who.frame||who.body,loose=ride?Math.max(sat,1-ramp(b,0,1.4)):1;me.tall*=(home.tall/me.tall)**sat
    const k=1.55/me.tall,off=[(home.x-body.x)*who.wide*k*loose,(home.y-body.y)*k*loose],y=ride?s.y:ground(START),foot=[(ride?s.ox*this.sway:0)+off[0],y+off[1]+(ride?sat*(HOVER-e)*ramp(b,.25,4.2):0),0]
    // Whoever comes too close on the way is carried on by a cloud, low above the snow.
    this.sunk=body.torn>(this.sunk?.3:.7);this.soak+=((ride&&this.sunk?1:0)-this.soak)*.12;const end=Math.max(0,(body.y-1)*k);if(ride)foot[1]-=Math.max(0,end-HOVER)*ease(this.soak)*(1-sat)
    // And wherever I lean or slide, my face stays in the picture.
    if(ride){const n=body.joints[0],[x,,d]=spot(view,[foot[0]-(n.x-body.x)*who.wide*k,foot[1]+(body.y-n.y)*k,0]),across=2*d*view.tan1[0],side=.17/across;foot[0]+=(clamp(x,side,1-side)-x)*across}
    this.off=[foot[0]-(ride?s.ox*this.sway:0),foot[1]-y];this.tip+=(this.off[1]+(body.y-body.top)*k+.05-HOVER*this.near*(ride?1:0)-this.tip)*.2
    const P=spot(view,foot),Q=spot(view,[foot[0]+.6,foot[1]+s.slope*.6,-bend(.6)]),flat=s.air===null?1:0,tilt=ride?Math.tan(Math.atan2(P[1]-Q[1],(Q[0]-P[0])*aspect))*.92*Math.max(flat,.25)*(1-sat):0
    const size=1/(2*P[2]*view.tan1[1]),head=!ride?(body.top-room.win[1])/room.win[3]:this.near>.5?spot(view,[foot[0],foot[1]+(body.y-body.top)*k,0])[1]:P[1]-size*(1.62-s.bend*.45),born=ride?ramp(b,.02,.3):0,lit=ride?ramp(b,.05,1.7):0
    // On bright snow a dark floor would be a stain. There the letters' own shade is enough.
    this.sign.dusk=ride?1-ramp(b,0,1.5)*.75:1;if(words){this.sign.write(words,aspect<1);this.sign.light+=(light-this.sign.light)*.3}else this.sign.light*=.7
    this.sign.draw(to,aspect,aspect<1,head,false)
    // Where I end: at the lower edge of the camera's picture, if my feet are not in it.
    const over=s.over||0,pivot=mix(.92,end+.2,this.near)
    // Whoever gets up from the desk grows into the boots first, and only then does the cloud let go of them.
    const cloud=Math.max(clamp(sat*6),this.soak),much=Math.max(ride?clamp(sat*6):sat*clamp(snow/1.2),this.soak)*here,turn=s.turn||0,boat=much>.01?this.boat(foot,end,much,turn,time,foot[1]+end-(ride?ground(s.s):y)):null;if(boat)land.front(to,{view,look,turn},boat.behind)
    me.draw({view,rider:{at:foot,floor:ride?ground(s.s):y,turn:s.turn||0,pivot,tilt,ground:[s.slope,-.1]},look,world:land.world,to,time,shadow:(look.dark??.6)*lit*(1-ramp(over,.2,6))*(1-cloud)*here,fade:here,lit,fill:1,dim:ride?1:clamp(snow/1.4),booted:born>.02&&cloud<.6?1:0,cut:ride&&cloud>=.6?end+.02:0,soft:mix(.13,.03+.06*ramp(b,0,2),sat),screen:[W,H]})
    const front=this.powder.rows(at,true);if(boat)front.push(...boat.front);if(ride)front.push(...this.sleeves(body,who.wide,k,foot,pivot,lit*.97*here,turn,time));if(s.snowed*here>.02)front.push(...this.hat(body,who.wide,k,foot,s.snowed*here))
    const nearer=list=>list.map(p=>[spot(view,p)[2],p]).filter(p=>p[0]>.35).sort((a,b)=>b[0]-a[0]).map(p=>p[1]);land.front(to,{view,look,turn,keep:this.keep(body,who.wide,k,foot)},nearer(front),nearer(this.powder.drifting(at,true)))
    this.sign.draw(to,aspect,aspect<1,head,true)
    blow();return {view,head,room}
  }
  // Where the camera no longer sees me I end in a small cloud, and it carries me. It turns
  // over with me in the air. low: how high it floats above the snow.
  boat([x,y],end,much,turn,time,low=9){
    const names=['cloud1','cloud3','cloud0','cloud4','cloud2','cloud5'],c=Math.cos(turn),s=Math.sin(turn),mid=y+end+.2,air=this.art.at.air
    // On both sides the high end of the cloud points away from me.
    const puff=(i,dx,dy,z,wide,light=1.1)=>{const p=air[names[i%6]],w=wide*(1+Math.sin(time*1.3+i*2.1)*.03),tall=w/3.2,left=dx<0,a=dx+Math.sin(time*.9+i)*.025,h=dy-.2+Math.sin(time*1.6+i*1.9)*.018;return [x+a*c-h*s,mid+a*s+h*c-tall/2,z,tall,left?p[0]+p[2]:p[0],p[1],left?-p[2]:p[2],p[3],3.2,light,.12,much*.97]}
    const behind=[puff(0,-.62,.06,-.30,1.15),puff(1,.64,.04,-.28,1.2),puff(2,.02,-.04,-.32,1.4)],q=air.cloud4,shade=much*.5*(1-ramp(low,.5,2.6))
    if(shade>.02)behind.unshift([x-.1,y+end-low-.10,.05,.20,...q.slice(0,4),11,.40,.12,shade])
    return {behind,front:[puff(3,.04,-.46,.10,1.25,.76),puff(5,-.38,-.34,.12,1.35,.85),puff(0,.44,-.36,.12,1.4,.85),puff(1,.02,-.15,.14,1.5,.95),puff(2,-.60,-.09,.15,1.1,1.02),puff(4,.64,-.10,.15,1.15,1.02),puff(0,-.25,.02,.17,1.0,1.10),puff(3,.27,.01,.18,1.05,1.10),puff(5,-.79,.03,.16,.75,1.08),puff(1,.81,.02,.16,.8,1.08)]}
  }
  // An arm that reaches out of the camera's picture reaches into a small cloud.
  sleeves(body,wide,k,[x,y],pivot,much,turn,time){
    const out=[],c=Math.cos(turn),s=Math.sin(turn),air=this.art.at.air,rim=[['x',.022,-1],['x',.978,1],['y',.022,-1]]
    for(const [n,chain] of [[0,[11,13,15,19]],[1,[12,14,16,20]]])for(const [axis,edge,way] of rim){
      const p=chain.map(i=>body.joints[i]),i=p.findIndex(q=>(q[axis]-edge)*way>0);if(i<1)continue
      const a=p[i-1],b=p[i],t=(edge-a[axis])/(b[axis]-a[axis]||1e-6),over=clamp(Math.max(...p.map(q=>(q[axis]-edge)*way))/.05)*much
      const dx=-(a.x+(b.x-a.x)*t-body.x)*wide*k,dy=(body.y-a.y-(b.y-a.y)*t)*k-pivot
      for(const [name,ox,oy,w,z,light] of [['cloud3',0,-.05,.62,.10,.92],['cloud5',-.10,.0,.46,.13,1.05],['cloud0',.11,.02,.50,.14,1.12]]){
        const q=air[name],tall=w/2.5,u=dx+ox+Math.sin(time*1.1+n*2+ox*9)*.02,h=dy+oy+Math.sin(time*1.5+n+ox*7)*.015;out.push([x+u*c-h*s,y+pivot+u*s+h*c-tall/2,z,tall,...q.slice(0,4),2.5,light,.12,over])}
      break
    }
    return out
  }
  // My face and my chest, as [middle, half the width, lowest, highest]. Snow in front of me parts there.
  keep(body,wide,k,[x,y]){const at=(...n)=>[x-(n.reduce((s,i)=>s+body.joints[i].x,0)/n.length-body.x)*wide*k,y+(body.y-n.reduce((s,i)=>s+body.joints[i].y,0)/n.length)*k],n=at(0),h=at(23,24);return [(n[0]+h[0])/2,.24+Math.abs(n[0]-h[0])/2,h[1]-.12,n[1]+.24]}
  // What a branch leaves on my head when I forget to duck.
  hat(body,wide,k,foot,much){
    const n=body.joints[0],x=foot[0]-(n.x-body.x)*wide*k,y=foot[1]+(body.y-n.y)*k,p=this.art.at.air.snow2,q=this.art.at.air.snow4
    return [[-.07,.13,.30],[.08,.12,.28],[0,.19,.27]].map(([a,h,size],i)=>[x+a,y+h-size*.30,.06,size,...(i?p:q).slice(0,4),(i?p:q)[4],1.12,.1,Math.min(1,much*1.3)])
  }
  free(){this.land.free()}
}
