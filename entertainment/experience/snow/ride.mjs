// The rider: on the snow, in the air, under the branches. Goes only by the beat and by
// what the body did, so a ride can be shown again exactly as it was.
import {JUMPS,GATES,GONE,HOME,ground,where,seconds,beats} from './course.mjs'
import {clamp,ease,mix,ramp} from './view.mjs'
// How early and how late a push still counts for a lip, in beats. An early one counts for less.
const EARLY=1.5,LATE=.7,early=gap=>1-ramp(gap,.6,EARLY)*.4
export class Ride {
  constructor(){this.beat=0;this.air=null;this.flown=0;this.top=0;this.next=0;this.gate=0;this.hits=0;this.ox=0;this.lean=0;this.wings=0;this.bend=0;this.snowed=0;this.news=[];this.pushed=null;this.sink=0;this.last=null}
  // A push of the knees. Its beat is when the body did it. We hear of it a little later, and by
  // then the rider may have left a lip or be back on the snow. What a push does depends only on
  // where the rider was when it was made, so that the ride is the same however late we hear.
  push(beat,deep){
    this.pass(beat);this.pushed={beat,deep};const a=this.air,was=this.last
    if(was&&beat<was.from+was.long)return
    // Somewhat before a lip there is room for a small hop only. Closer to it the push is meant for the lip.
    if(!a){const room=this.room(beat);if(beat>1.2&&beat<HOME-1&&room>=EARLY){const full=mix(.9,1.7,deep),long=Math.min(full,room-.35);this.leave({long,high:mix(.45,1.25,deep)*(long/full)**2},beat,.4+deep*.3);if(this.beat>beat)this.air.old={at:this.beat}}}
    // Of two pushes before the lip the last one counts, also when we hear of it in the air.
    else if(a.jump&&beat-a.from<LATE&&a.from-beat<EARLY&&(!a.good||beat<=a.from&&beat>a.by))this.good(a,deep*early(a.from-beat),Math.max(beat,a.from,this.beat),beat)
  }
  // Beats from here to the next lip.
  room(beat){return Math.min(...JUMPS.map(j=>j.at>beat?j.at-beat:Infinity))}
  leave(how,beat,power,jump=null){
    const s0=where(beat),s1=where(beat+how.long);this.air={from:beat,long:how.long,high:how.high,y0:ground(s0),y1:ground(s1),power,jump,turns:0};this.news.push({kind:'up',power,jump})
  }
  // The same flight, but better from `now` on: it bends upward without a jolt. by: the beat of the push that did it.
  good(a,deep,now,by){
    const j=a.jump,power=clamp(.5+deep*.5),was={long:a.long,high:a.high,y1:a.y1,old:a.old},first=!a.good;a.good=true;a.by=by;a.power=power;a.long=mix(...j.long,power);a.high=mix(...j.high,power);a.y1=ground(where(a.from+a.long));a.turns=j.flip&&power>.72?1:0
    if(now>a.from)a.old={...was,at:now};if(first)this.news.push({kind:'good',power,jump:j})
  }
  // Whatever happens by itself up to `beat`, in the order of time: the lips, where everybody
  // flies, and the landings.
  pass(beat){
    for(;;){
      const a=this.air,j=JUMPS[this.next],down=a?a.from+a.long:Infinity,lip=j?j.at:Infinity;if(Math.min(down,lip)>beat)return
      if(down<=lip){this.flown+=seconds(a.long);this.news.push({kind:'down',power:a.power,jump:a.jump,hard:clamp(a.high/7)});this.last=a;this.air=null;continue}
      this.next++;this.leave({long:j.long[0],high:j.high[0]},lip,.25,j);const p=this.pushed;if(p&&p.beat<lip&&lip-p.beat<EARLY)this.good(this.air,p.deep*early(lip-p.beat),lip,p.beat)
    }
  }
  height(a,beat){
    const t=clamp((beat-a.from)/a.long),y=mix(a.y0,a.y1,t)+a.high*(1-Math.abs(2*t-1)**(a.jump?.kind==='gap'?3:2)),was=a.old;if(!was)return y
    return mix(was.long?this.height({...a,...was},beat):ground(where(beat)),y,ease(clamp((beat-was.at)/.55)))
  }
  step(beat,m={bend:0,wings:0,lean:0}){
    const dt=clamp(beat-this.beat,0,1);this.beat=beat;const soft=(k,v,r)=>{this[k]+=(v-this[k])*(1-Math.exp(-dt*r))}
    soft('bend',m.bend,14);soft('wings',m.wings,5);soft('lean',m.lean,5)
    this.pass(beat);const s=where(beat),a=this.air;let y=ground(s),turn=0
    if(a){
      const t=(beat-a.from)/a.long,glide=a.jump?.kind==='glide',roll=Math.max(.14,a.old?(a.old.at-a.from)/a.long:0);y=this.height(a,beat)
      // Arms wide hold us up. Without them we dip into the clouds and bob along.
      if(glide)y+=ramp(t,.08,.3)*(1-ramp(t,.72,.95))*(mix(-3.2,1.4,this.wings)+Math.sin(beat*1.3)*.35)
      this.top=Math.max(this.top,y-mix(a.y0,a.y1,t));turn=a.turns?-Math.PI*2*ease(clamp((t-roll)/(.76-roll))):0
      turn+=glide?-this.lean*.30*ramp(t,.05,.2)*(1-ramp(t,.85,1)):-this.lean*.14
    }
    // Under a branch: low enough, or a load of snow. Whoever jumps there meets it all the more.
    const g=GATES[this.gate]
    if(g&&beat>=g.at){this.gate++;const low=this.bend>.38;this.news.push({kind:low?'under':'hit',gate:g});if(!low){this.hits++;this.snowed=1}}
    if(this.snowed&&this.air?.jump)this.snowed=Math.max(0,this.snowed-dt*1.4)
    soft('ox',this.air?0:this.lean*.75,2.4)
    // In the air the board keeps the angle it left the snow with.
    if(!this.air)this.steep=clamp((ground(s+.2)-ground(s-1.2))/1.4,-.5,.5);const slope=this.steep||0,flat=this.air?0:1;this.sink+=(flat-this.sink)*(1-Math.exp(-dt*9))
    return this.state={beat,s,y,turn,ox:this.ox,air:this.air?clamp((beat-this.air.from)/this.air.long):null,over:Math.max(0,y-ground(s)),jump:this.air?.jump||null,power:this.air?.power||0,slope:slope*this.sink,bend:this.bend,wings:this.wings,lean:this.lean,snowed:this.snowed,time:this.air?seconds(beat-this.air.from):0,flown:this.flown}
  }
  // Everything that happened since the last time somebody asked.
  told(){const n=this.news;this.news=[];return n}
}
