// One minute in this room: the camera picture goes in, ten of the same person come out.
import {Eye} from './eye.mjs'
import {Stage} from './stage.mjs'
import {Take} from './take.mjs'
import {BPM,seconds,PHRASE,STARTS,HUSH,DROP,UNISON,POSE,GONE,swing,recording,round,birth,stand,slide,lineup,forming,between} from './plan.mjs'

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ease=t=>t*t*(3-2*t),ramp=(x,a,b)=>ease(clamp((x-a)/(b-a),0,1))
// Bigger memories for screens that show people bigger. A copy dances as smoothly as the
// camera saw the person: thirty pictures a second, a few less where memory is short.
export const tiers={small:{w:224,h:448,fps:24},large:{w:320,h:640,fps:30}}
// This many beats of somebody make a dance. In the last part, a picture further away than
// this from the beat that is wanted says nothing about it any more.
const ENOUGH=1.2,NEAR=1.5
// Whoever the camera cuts off at the bottom sits closest to it, in front of all the others.
// Their feet are somewhere far below the picture and say nothing about that.
export const FRONT=99

// How far a dance leans out of its place in picture `f`, in body heights. On a narrow
// screen ten people have less room to sway in.
function lean(f,wide){
  const b=f.base||f,torn=f.torn||0,most=Math.min(.42/wide,.15/b.tall),tall=f.tall/b.tall,some=clamp(tall,.86,1.16),feet=clamp((f.y-b.y)/b.tall,-.12,.12)
  // Feet and hips below the picture are a guess that never rests. There the eyes tell how low somebody went,
  // or nine people would bob up and down around a person who holds still. And whatever height the guess gives,
  // the picture stays as large as it is, or their faces would swell while mine does not.
  const grow=some+(tall-some)*torn,eyes=torn?(b.eye-b.y)/b.tall+clamp((f.eye-b.eye)/b.tall,-.12,.12)+(f.y-f.eye)*grow/f.tall:feet
  return {side:clamp((f.x-b.x)/b.tall,-most,most),step:feet+(eyes-feet)*torn,grow}
}
// Somebody at `to` dances what was danced in picture `f`. Walking across the room is left out.
export function follow(f,to,wide){const l=lean(f,wide);return {x:to.x+l.side*to.tall,y:to.y+l.step*to.tall,tall:to.tall*l.grow}}
// The place from which `f` is exactly where it was filmed.
function place(f,wide){const l=lean(f,wide),tall=f.tall/l.grow;return {x:f.x-l.side*tall,y:f.y-l.step*tall,tall}}

export class Show extends Eye {
  constructor(gpu,w,h,tier='small'){
    super(gpu,w,h);this.tier=tiers[tier];this.stage=new Stage(gpu,this.matte)
    this.copies=[];this.dark=0;this.done=0;this.near=false
  }
  take(beats){return new Take(this.gpu,{...this.tier,long:seconds(beats)})}
  // Remembers and releases copies. `beat` is when the picture was danced.
  step(beat){
    const b=this.body
    while(this.done<STARTS.length&&beat>=birth(this.done)){
      const k=this.done++,take=this.now?.take;this.now=null
      if(take?.seen(PHRASE)>=ENOUGH)this.add(take,STARTS[k],birth(k))
      this.fill(k+1,birth(k))
    }
    // Whoever comes back only for the last part dances it with nine others all the same.
    if(!this.copies.length&&this.done===STARTS.length&&this.reel?.seen(beat)>=ENOUGH){this.add(this.reel,this.reel.list[0].beat,beat,this.reel.list[0].beat);this.fill(STARTS.length,beat)}
    if(!this.formed&&beat>=UNISON-2.2&&this.slow&&this.copies.length){
      this.formed=true;const c={...this.slow,whole:!this.near};lineup(c,this.copies.map(c=>c.to),this.floor,this.wide).forEach((s,i)=>{this.copies[i].form=s})
    }
    this.bound=beat>=UNISON-2.2
    if(this.fresh&&!b.half&&recording(beat)){
      const k=round(beat);this.now??={take:this.take(PHRASE)};this.now.take.offer(this.matte.cut,b,beat-STARTS[k],seconds(beat))
    }
    if(this.fresh&&(!b.half||!this.reel?.list.length)&&beat>=HUSH-1&&beat<POSE+.3)(this.reel??=this.take(POSE-HUSH+2)).offer(this.matte.cut,b,beat,seconds(beat))
    this.fresh=false
  }
  // What copy `c` dances by itself, and what it dances in the last part: what the person did,
  // or its own dance again as long as there was nobody to follow.
  own(c,beat){return c.take.at(c.zero+swing(Math.min(POSE,beat)-c.start))}
  led(c,beat){return this.reel?.at(Math.min(POSE,beat),NEAR)||this.own(c,beat)}
  // Behind a desk the feet stay out of sight the whole time. Then fog comes in with the lamps. Every picture keeps the fog
  // it was danced in: whoever steps back later leaves copies behind that end at the waist.
  // near: too close for the feet. A low table in front of them, seen one moment and not the next, makes nobody step forward.
  see(video,detect){const b=super.see(video,detect);if(b){this.low=this.low===undefined?b.torn:this.low+(b.torn-this.low)*.04;b.near=this.near=this.low>(this.near?.45:.6);b.fog=this.fog}return b}
  get fog(){return ramp(this.low??0,.55,.95)}
  // One more: whoever is remembered in `take`, dancing since `start`, seen from `born` on.
  add(take,start,born,zero=0){
    const end=take.list[take.list.length-1],from=place(end,this.wide);this.place({take,start,zero,from},born)
  }
  // Out of sight for a whole dance: then somebody who is already here becomes two.
  fill(n,born){while(this.copies.length&&this.copies.length<n){const c=this.copies[(n-1)*2%this.copies.length];this.place({...c,from:c.to},born)}}
  place(c,born){
    const to=stand({...c.from,whole:!this.near},this.copies.map(c=>c.to),this.floor,this.wide,this.slow)
    this.copies.push({...c,to,born,part:this.copies.length+1})
  }
  // Where in the mirror somebody is: 0 is its left edge, 1 the right.
  across(x){const [left,,width]=this.stage.win;return (1-x-left)/width}
  // The camera steps back as the room fills, and never steps forward again. Until the person
  // stands where they should, the picture simply fills the screen.
  aim(dt,size){
    const need=[1,1,0,0],add=(s,air,arm=.3)=>{const half=arm*s.tall/this.wide;need[0]=Math.min(need[0],1-s.x-half);need[2]=Math.max(need[2],1-s.x+half);need[1]=Math.min(need[1],s.y-s.tall*(1.02+air));need[3]=Math.max(need[3],s.y+s.tall*.05)}
    if(this.home)add(this.home,.12,this.roam&&this.body?.whole!==false?.5:0);this.copies.forEach(c=>add(c.form||c.to,.06));if(need[0]>need[2])return
    const want=this.stage.view(need.map(v=>clamp(v,0,1)),size),now=this.stage.win
    if(this.copies.length&&now&&Math.abs(now[2]/now[3]-want[2]/want[3])<.01&&want[2]<now[2]){const w=now[2],h=now[3],hold=(a,s,v)=>s>=1?a:clamp(v,0,1-s);want.splice(0,4,hold(now[0],w,want[0]+(want[2]-w)/2),now[1],w,h)}
    this.stage.move(want,dt)
  }
  paint(beat,time,to=null){
    const on=beat>=0,people=[],hush=beat>=HUSH&&beat<DROP,b=this.body,end=beat>=POSE
    const burst=end?Math.exp(-(beat-POSE)*2.1):0,pulse=on&&!end?Math.exp(-(beat%1)*3.2)*.16:0,drop=beat>=DROP?Math.exp(-(beat-DROP)*1.4)*.9:0
    this.dark=on?ramp(beat,-.02,.25)*(1-(this.was??0))+(this.was??0):this.was=(this.was??0)+((this.calm??0)-(this.was??0))*.06;this.stage.base=hush?.03:.16+burst*.95+(beat>=GONE?.5*ramp(beat,GONE,GONE+3):0)
    const mist=on?ramp(beat,0,4)*(1-ramp(beat,GONE+1,GONE+4)):0,haze=f=>mist*(f.fog??0)
    this.copies.forEach((c,i)=>{
      const s0=beat<HUSH?slide(c.from,c.to,beat,c.born):between(c.to,c.form,forming(beat)),wait=(i+1)*.5*(1-ramp(beat,UNISON,UNISON+2))
      const f=beat<HUSH?this.own(c,beat):this.led(c,beat-wait);let at=follow(f,s0,this.wide),key=1+pulse+burst*.7,fade=1,flash=.8*Math.exp(-(beat-c.born)*2.6)
      if(beat>=HUSH){
        const order=this.copies.length-1-i,go=ramp(beat,POSE+.6+order*.5,POSE+1.15+order*.5),s=this.stop
        if(go>0){if(s)at={x:at.x+(s.x-at.x)*go,y:at.y+(s.y-at.y)*go,tall:at.tall+(s.tall-at.tall)*go};fade=1-ramp(go,.7,1);flash=go*.35}
        flash+=drop*.5
      }
      if(hush)key=.02
      if(fade>.01)people.push({frame:f,...at,key,fade,flash,haze:haze(f),lamp:s0,part:c.part,deep:s0.y+i*1e-4})
    })
    // The last pose stands still. Everybody goes back into it, or into whoever is there by then.
    const f=end&&this.reel?.at(POSE,NEAR*2);if(f||end&&b)this.stop={x:(f||b).x,y:(f||b).y,tall:(f||b).tall}
    if(f){
      people.push({frame:f,...this.stop,key:1+burst*.7+.5*ramp(beat,POSE+.6,GONE),flash:0,haze:haze(f),lamp:this.stop,deep:f.near?FRONT:f.y})
    }else if(b){
      const fresh=on&&beat<.8?Math.exp(-beat*3)*.9:0
      people.push({live:true,frame:b,x:b.x,y:b.y,tall:b.tall,key:hush?.02:1.08+pulse,flash:fresh+drop*.5,haze:haze(b),lamp:this.home,deep:b.near?FRONT:this.home.y})
    }
    people.sort((p,q)=>p.deep-q.deep);this.people=people
    this.stage.horizon=clamp(this.floor.far,.1,.7);this.stage.draw({dark:this.dark,time,people,to})
  }
  // Every drawing rule is built the first time it draws. A tiny round that nobody
  // sees gets that over with before the camera is on.
  static async warm(gpu){
    const s=new Show(gpu,64,64);Take.programs(gpu);await gpu.ready();const m=s.matte,box=[.3,.1,.4,.8],b={x:.5,y:.9,eye:.16,chin:.22,tall:.8,top:.1,whole:true,box,base:{x:.5,y:.9,tall:.8}},t=new Take(gpu,{w:32,h:64,long:.1,fps:10})
    for(let i=0;i<2;i++){m.outline(m.seg.now.id,[[.4,.9,.45,.9]],[.03]);m.run([.5,.9,.8,1],[0,0,1,1]);t.keep(m.cut,b,i)}
    const p={x:.5,y:.9,tall:.8,haze:1,frame:t.at(0)};s.stage.sign.write(['1']);s.stage.sign.light=1
    s.stage.draw({dark:1,people:[p,{...p,frame:b,live:true}]});s.free()
  }
}
