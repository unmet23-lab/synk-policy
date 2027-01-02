// Nineteen seconds to keep. Nothing was filmed: my outline was remembered in three places
// of the ride, and the ride is ridden once more, by the same hands and to the same song.
import {HOME,PARTS,seconds,beats,pace} from './course.mjs'
import {Ride} from './ride.mjs'
import {Scene} from './scene.mjs'
import {Place,LEAD,SHOT,STRIKE} from './sound.mjs'
import {signs,sky,page} from './words.mjs'
import {ramp,last} from './view.mjs'

// [from, to] in beats of the ride. The last piece rides on into the title.
export const CUTS=[[-1,8],[32,40],[80,88]],END=2.35
const LONG=CUTS.reduce((n,[a,b])=>n+b-a,0)
export const long=seconds(LONG)+END
// Which beat of the ride is seen at beat `x` of the film.
export function place(x){let at=0;for(const [i,[a,b]] of CUTS.entries()){if(x<at+b-a||i===CUTS.length-1)return {cut:i,beat:a+x-at};at+=b-a}}

// The ride once more, from what the body did.
export class Again {
  constructor(show){this.show=show;this.ride=new Ride();this.beat=-2.5;this.i=0;this.state=null}
  moves(beat){const l=this.show.log;while(this.i<l.length-1&&l[this.i+1].beat<=beat)this.i++;return l[this.i]}
  // Goes on to `beat` in small steps and tells of each.
  to(beat,each,step=1/30){
    const db=beats(step);let left=Math.max(1,Math.round((beat-this.beat)/db));const by=(beat-this.beat)/left
    while(left--){
      const was=this.beat;this.beat+=by;const l=this.moves(this.beat)||{};let news=[]
      for(const p of this.show.pushes)if(p.beat>was&&p.beat<=this.beat)this.ride.push(p.beat,p.deep)
      if(this.beat>=0&&this.beat<HOME){this.state=this.ride.step(this.beat,l.moves);news=this.ride.told()}
      else this.state={...l.state,air:null,over:0,flown:this.ride.flown}
      each?.(this.beat,seconds(by),this.state,news,l.hands,left)
    }
  }
}
async function sound(show,band){
  const c=new OfflineAudioContext(2,Math.round(48000*long),48000),out=c.createGain(),guard=c.createDynamicsCompressor()
  guard.threshold.value=-5;guard.ratio.value=12;guard.attack.value=.002;guard.release.value=.12;out.gain.value=.9;out.connect(guard);guard.connect(c.destination)
  const play=(name,at,from,to,level=1,soft=.012)=>{const b=band.buffers.get(name);if(!b)return;const n=c.createBufferSource(),g=c.createGain();n.buffer=b;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+soft);g.gain.setValueAtTime(level,Math.max(at+soft,to-.02));g.gain.linearRampToValueAtTime(0,to+.03);n.connect(g);g.connect(out);n.start(at,from);n.stop(to+.1)}
  play('calm',0,LEAD+6,seconds(1),.5,.2);let x=0
  for(const [a,b] of CUTS){const from=Math.max(0,a),at=seconds(x+from-a);play('song',at,LEAD+seconds(from),seconds(x+b-a),1,.004);if(a<=SHOT&&SHOT<b)play('shot',seconds(x+SHOT-a)-STRIKE,0,long,.9,.001);x+=b-a}
  play('song',seconds(LONG),LEAD+seconds(HOME),long,1,.004)
  // The place itself, from the same ride.
  const here=new Place(c,out).begin(),again=new Again(show);here.crunch(.12,.9);x=0
  for(const [a,b] of CUTS){
    const final=a===last(CUTS)[0],end=final?b+beats(END)-.2:b
    again.to(a-.01);again.to(end,(beat,dt,s,news)=>{const t=seconds(x+beat-a);if(t<0)return;here.feel(t,s,pace(beat),(beat>=0?1:0)*(final?1-ramp(beat,b,end):1));for(const n of news)here.news(t,n)})
    if(a<0)here.wall(seconds(-a));x+=b-a
  }
  return c.startRendering()
}
export async function film({show,band,mark}){
  const {gpu,scene:live}=show,scene=new Scene(gpu,live.art,0,0,live);scene.points=2.1e6;scene.desk=live.desk;scene.risen=live.risen;let again,before=-1
  const draw=(t,dt)=>{
    if(!again||t<before){again=new Again(show);scene.reset()}
    before=t;const x=beats(t),{cut,beat}=place(x),take=show.takes[cut]
    again.to(beat,(b,d,s,news,hands,left)=>{if(b>beat-2.6)scene.step(b,d,s,news,hands)})
    const frame=take?.at(Math.min(beat,CUTS[cut][1]))||last(show.takes.find(Boolean)?.list||[]),title=x>=LONG;let words=null,light=.94
    if(title){words=[page.title];light=.94*ramp(x,LONG,LONG+.5);scene.sign.mark(mark,.86*ramp(x,LONG+.5,LONG+1.2))}
    else if(beat>=1.7&&beat<5.6)words=signs.moak
    else if(beat>=33&&beat<36.4)words=signs.jiri
    else if(beat>=84.6)words=sky(again.state.flown)
    if(!frame)return
    scene.draw(null,{b:beat,s:again.state,time:t+40,who:{frame,wide:show.wide},home:show.held,words,light,picture:scene.room.empty,veil:cut===CUTS.length-1?0:undefined})
  }
  return {long,music:await sound(show,band),draw}
}
