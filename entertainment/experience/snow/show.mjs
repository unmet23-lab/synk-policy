// The ride as it happens: the camera picture goes in, the body steers.
import {Eye} from './ten/eye.mjs'
import {Take} from './ten/take.mjs'
import {Scene} from './scene.mjs'
import {Moves} from './moves.mjs'
import {Ride} from './ride.mjs'
import {HOME,seconds,beats} from './course.mjs'
import {last,clamp} from './view.mjs'
export const tiers={small:{w:224,h:448,fps:24,points:.75e6},large:{w:288,h:576,fps:30,points:1.5e6}}
// The parts of the ride that the film shows again, in beats. The first one begins before the push.
export const KEEP=[[-1.4,8.2],[31.8,40.2],[79.6,88.2]]
const still=bend=>({beat:-1,s:0,y:0,turn:0,ox:0,air:null,over:0,jump:null,power:0,slope:0,bend,wings:0,lean:0,snowed:0,time:0,flown:0})

export class Show extends Eye {
  constructor(gpu,w,h,tier,art){
    // The shadow of my room stays in my room: on the snow I throw one of my own.
    super(gpu,w,h);this.matte.shadow=0;this.tier=tiers[tier];this.scene=new Scene(gpu,art,w,h);this.scene.points=this.tier.points;this.moves=new Moves();this.ride=new Ride();this.log=[];this.pushes=[];this.takes=[];this.state=still(0)
  }
  take(k){const [a,b]=KEEP[k],{w,h,fps}=this.tier;return this.takes[k]??=new Take(this.gpu,{w,h,fps,long:seconds(b-a)})}
  // A new camera picture. t: when its light was real, in seconds. beat: the same moment in the song, below zero before the ride.
  look(picture,detect,t,beat=-1){
    const b=this.see(picture,detect);this.moves.see(b,t,this.wide);if(!b)return null
    if(beat>=0){const p=this.moves.pop(t);if(p&&p!==this.heard){this.heard=p;const at=beat-beats(t-p.t);this.ride.push(at,p.deep);this.pushes.push({beat:at,deep:p.deep})}}
    // Whoever gets up from the desk after all has feet before long, and comes down onto the board.
    if(beat>4.5&&beat<HOME-3&&this.scene.desk){this.feet=this.moves.mode==='whole'?this.feet??beat:undefined;if(beat-this.feet>.8)this.scene.risen??=beat}
    const k=beat<0?0:KEEP.findIndex(([a,c])=>beat>=a&&beat<=c)
    if(k>=0)this.take(k).offer(this.matte.cut,b,beat,t,{t,joints:b.joints,home:{...this.home},mood:this.scene.me.mood.now})
    return b
  }
  // Where I stand is where the ride begins. Without feet in sight a cloud takes me along.
  settle(){this.scene.desk=!!this.body&&this.moves.mode==='desk';this.scene.risen=this.feet=undefined}
  // The push has come: everything kept so far lies before beat zero.
  begin(t){this.settle();this.held=this.anchor={...(this.slow||this.home)};this.heard=last(this.moves.pops);this.scene.room.keep(this.matte);this.takes[0]?.list.forEach(f=>{f.beat=beats(f.t-t)});this.log.forEach(l=>{l.beat=beats(l.t-t)});this.started=true}
  // asked: whether I have been asked to bend my knees. Until then my legs may be out of sight and only
  // guessed at, and no snow comes up through the floor.
  paint({beat=-1,t=0,dt=.016,words=null,light=0,to=null,asked=true}){
    // Whoever walks out of the camera's picture is not kept in this one either.
    const riding=beat>=0&&beat<HOME,gap=clamp(t-(this.then??t),0,9),on=this.body?1:0;this.then=t;if(on)this.seen=this.body;this.here=on+((this.here??on)-on)*Math.exp(-gap*9)
    let news=[];if(riding){this.state=this.ride.step(beat,this.moves.now);news=this.ride.told()}else this.state={...still(asked?this.moves.now.bend:0),flown:this.ride.flown}
    const hands=riding&&this.body?[15,16].map(i=>{const b=this.seen,k=1.55/(b.base||b).tall;return [-(b.joints[i].x-b.x)*this.wide*k,(b.y-b.joints[i].y)*k]}):null
    if(beat<HOME){this.log.push({t,beat,state:this.state,moves:{...this.moves.now},hands});if(!this.started&&this.log.length>400)this.log.splice(0,200)}
    this.news=news;this.scene.step(beat,dt,this.state,news,hands)
    const home=this.anchor=beat>=0&&beat<HOME&&this.anchor?this.anchor:this.slow||this.home;this.where=this.scene.draw(to,{b:beat,s:this.state,time:t,who:{cut:this.matte.cut,body:this.here>.03?this.seen:null,wide:this.wide},here:this.here,home:home||{x:.5,y:.95,tall:.8},words,light,picture:this.matte.cam})
  }
  free(){this.scene.free();super.free()}
  // Every drawing rule is built the first time it draws. A tiny ride that nobody sees gets
  // that over with before the camera is on.
  static async warm(gpu,art){
    const s=new Show(gpu,64,64,'small',art);Take.programs(gpu);await gpu.ready();const m=s.matte,p=Array.from({length:33},(_,i)=>({x:.5+(i%2?.04:-.04),y:.15+i*.024,visibility:1})),body={x:.5,y:.93,tall:.8,top:.1,torn:0,whole:true,raised:0,box:[.3,.1,.4,.85],joints:p,base:{x:.5,y:.93,tall:.8}}
    for(let i=0;i<2;i++){m.outline(m.seg.now.id,[[.4,.9,.45,.9]],[.03]);m.run([.5,.9,.8,1],[0,0,1,1])}
    s.scene.room.keep(m);const t=new Take(gpu,{w:32,h:64,long:.1,fps:10});t.keep(m.cut,body,0,{joints:p});const was=[gpu.canvas.width,gpu.canvas.height];gpu.resize(160,90);s.scene.points=1e4
    for(const [b,who] of [[-1,{cut:m.cut,body,wide:1}],[.6,{cut:m.cut,body,wide:1}],[9,{frame:t.list[0],wide:1}],[23.6,{cut:m.cut,body,wide:1}]]){const state=b<0?still(.9):s.ride.step(b,s.moves.now);s.scene.step(b,.3,state,[{kind:'down',hard:1}],null);s.scene.sign.light=1;s.scene.draw(null,{b,s:state,time:0,who,home:body,words:['1'],light:1,picture:m.cam})}
    gpu.resize(...was);s.free()
  }
}
