// What I hear up here: one song cut to the ride, and the place itself. The wind, the
// snow under the board and everything that goes past are made on the spot, and each of
// them sounds from where it is.
import {Ear} from './ten/ear.mjs'
import {seconds,beats,when,HOME} from './course.mjs'
import {clamp,mix,ramp} from './view.mjs'
export const LEAD=.25,LOOP=21.8131,STRIKE=.05
export const sounds=['song','calm','shot']
// The shutter closes in the silence above the crater.
export const SHOT=83

// The place, in any audio context: on the air or for the film.
export class Place {
  constructor(c,out){
    this.c=c;this.out=out;const n=c.sampleRate*3,white=this.white=c.createBuffer(1,n,c.sampleRate),pink=this.pink=c.createBuffer(2,n,c.sampleRate)
    let seed=5;const r=()=>((seed=(seed*16807)%2147483647)/2147483647)*2-1
    const w=white.getChannelData(0);for(let i=0;i<n;i++)w[i]=r()
    for(let ch=0;ch<2;ch++){const d=pink.getChannelData(ch);let a=0,b=0,e=0;for(let i=0;i<n;i++){const x=r();a=.99765*a+x*.0990460;b=.96300*b+x*.2965164;e=.57000*e+x*1.0526913;d[i]=(a+b+e+x*.1848)*.16}
      // The end runs into the beginning, so nobody hears where it turns around.
      const m=c.sampleRate>>2,head=d.slice(0,m);for(let i=0;i<m;i++){const k=i/m;d[i]=head[i]*Math.sqrt(k)+d[n-m+i]*Math.sqrt(1-k)}}
    this.turn=(n-(c.sampleRate>>2))/c.sampleRate
  }
  loop(buffer,type,freq,q,pan=0){
    const {c}=this,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),p=c.createStereoPanner?.();s.buffer=buffer;s.loop=true;s.loopEnd=buffer===this.pink?this.turn:buffer.duration;f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0
    s.connect(f);f.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(this.out)}else g.connect(this.out);s.start();return {s,f,g}
  }
  // Wind from where we are going, snow under our feet.
  begin(){this.wind=this.loop(this.pink,'bandpass',420,.55,.28);this.high=this.loop(this.pink,'bandpass',1500,1.6,.45);this.snow=this.loop(this.white,'bandpass',3100,.5,-.12);this.deep=this.loop(this.pink,'lowpass',170,.4,0);return this}
  // t: when, in seconds of this context. s: what the ride says. v: metres a second.
  feel(t,s,v,ride=1){
    const air=s.air!==null,go=clamp(v/18),set=(p,x,k=.06)=>p.setTargetAtTime(x,t,k),gust=.86+.14*Math.sin(t*1.9)*Math.sin(t*.83+1)
    set(this.wind.g.gain,ride*(go**1.5*.17+(air?.20:0))*gust);set(this.wind.f.frequency,300+go*300+(air?180:0)+s.wings*160)
    set(this.high.g.gain,ride*(go**2*.018+(air?.055+s.wings*.04:0))*gust);set(this.high.f.frequency,1200+go*500+(air?500:0))
    const scrape=ride*(air?0:go*(.020+Math.abs(s.lean)*.06+s.bend*.022));set(this.snow.g.gain,scrape*(.8+.2*Math.sin(t*31)*Math.sin(t*17)),.03);set(this.snow.f.frequency,2700+Math.abs(s.lean)*1500)
    set(this.deep.g.gain,ride*(air?0:go*.20),.04)
  }
  // A short breath of noise. from, to: where its colour goes. pan: from where to where.
  puff(t,{long=.3,from=600,to=600,q=.8,level=.2,rise=.3,pan=[0,0],kind='bandpass',dry=false}){
    const {c}=this;t=Math.max(t,c.currentTime);const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),p=c.createStereoPanner?.()
    s.buffer=dry?this.white:this.pink;f.type=kind;f.Q.value=q;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,to),t+long)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+long*rise);g.gain.setTargetAtTime(0,t+long*rise,long*(1-rise)/3)
    s.connect(f);f.connect(g);if(p){p.pan.setValueAtTime(pan[0],t);p.pan.linearRampToValueAtTime(pan[1],t+long);g.connect(p);p.connect(this.out)}else g.connect(this.out)
    s.start(t,(t*7.31)%2);s.stop(t+long*2.2)
  }
  // Something heavy meets the snow.
  thump(t,{level=.5,from=105,to=40,long=.24,pan=0}){
    const {c}=this;t=Math.max(t,c.currentTime);const o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner?.();o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+long*.7)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.006);g.gain.exponentialRampToValueAtTime(.0008,t+long);o.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(this.out)}else g.connect(this.out);o.start(t);o.stop(t+long+.05)
  }
  // Packed snow gives way under the feet: many small breaks, closer and closer together.
  crunch(t,much=1){for(let i=0,at=t;i<9+much*7;i++){at+=.030*(1-i*.035)+((i*7919)%13)*.0011;this.puff(at,{long:.030,from:1500+i*70,to:900+i*60,q:1.4,level:.10+.10*much*Math.sin(Math.PI*(i+1)/18),rise:.08,dry:true,pan:[-.15,-.1]})}}
  // The wall lets go, falls and lands in the snow.
  wall(t){
    this.puff(t,{long:.5,from:240,to:90,q:.7,level:.38,rise:.12,pan:[0,.1]});this.puff(t+.25,{long:.95,from:240,to:900,q:.5,level:.24,rise:.8,pan:[.1,.2]})
    this.thump(t+1.05,{level:.62,from:80,to:30,long:.55});this.puff(t+1.05,{long:.85,from:1900,to:420,q:.4,level:.42,rise:.03,pan:[-.1,.3]});this.puff(t+1.12,{long:1.4,from:5200,to:2600,q:.5,level:.085,rise:.1,dry:true,pan:[-.4,.4]})
  }
  // One piece of news from the ride.
  news(t,n){
    const p=n.power??.4
    if(n.kind==='up'||n.kind==='good'){this.puff(t,{long:.34,from:420,to:1700,q:.8,level:.10+p*.20,rise:.45,pan:[-.2,.1]});if(n.kind==='good')this.thump(t,{level:.24,from:150,to:70,long:.13,pan:-.15})}
    if(n.kind==='down'){const h=n.hard??.4;this.thump(t,{level:.34+h*.5,from:118,to:38,long:.22+h*.14,pan:-.15});this.puff(t,{long:.36+h*.5,from:1500,to:320,q:.4,level:.24+h*.28,rise:.03,pan:[-.15,-.45]});this.puff(t+.03,{long:.7+h*.6,from:5400,to:2800,q:.5,level:.05+h*.05,rise:.08,dry:true,pan:[.1,-.6]})}
    if(n.kind==='under')this.puff(t-.06,{long:.40,from:300,to:210,q:.6,level:.42,rise:.45,pan:[.8,-.8]})
    if(n.kind==='hit'){this.thump(t,{level:.42,from:170,to:62,long:.18});this.puff(t,{long:.5,from:900,to:260,q:.4,level:.5,rise:.02});this.puff(t+.05,{long:1,from:4200,to:2200,q:.5,level:.08,rise:.1,dry:true,pan:[-.2,-.5]})}
  }
  // A tree, a rock: it comes from the right, where we are going, and is gone on the left.
  pass(t,{near=.5,size=.5}){const long=mix(.62,.30,near);this.puff(t-long*.5,{long,from:mix(520,260,size),to:mix(330,150,size),q:.7,level:mix(.06,.30,near)*mix(.7,1.2,size),rise:.5,pan:[.95,-.95]})}
}

export class Sound extends Ear {
  constructor(){super(sounds);this.nodes=[]}
  get beat(){return beats(this.heard)}
  // The quiet opening of the song goes round and round until somebody pushes off.
  open(things=[]){
    const c=this.ctx;this.stop(.05)
    // Everything that stands close to the way will be heard, one thing at a time.
    let last=-9;this.passing=[];for(const t of things){const near=clamp((13+t.z)/9);if(near<=0||t.gate||t.kind==='hall')continue;const b=when(t.s);if(b<2.2||b>HOME-1||seconds(b-last)<.30)continue;last=b;this.passing.push({b,near,size:clamp(t.tall/20)})}
    this.hush=c.createGain();this.hush.gain.setValueAtTime(0,c.currentTime);this.hush.gain.linearRampToValueAtTime(.62,c.currentTime+1.4);this.hush.connect(this.out)
    const n=this.calm=c.createBufferSource();n.buffer=this.buffers.get('calm')||null;n.loop=true;n.loopStart=LEAD;n.loopEnd=LEAD+LOOP;n.connect(this.hush);if(n.buffer)n.start(c.currentTime+.02,LEAD)
    this.room=c.createGain();this.room.gain.value=1;this.room.connect(this.out);this.place=new Place(c,this.room).begin();this.was=0;this.i=0
  }
  start(after=.03){
    const c=this.ctx,t=this.origin=c.currentTime+after
    this.hush?.gain.cancelScheduledValues(c.currentTime);this.hush?.gain.setTargetAtTime(0,c.currentTime,.05)
    const n=this.song=c.createBufferSource(),f=this.veil=c.createBiquadFilter(),g=this.level=c.createGain();n.buffer=this.buffers.get('song')||null;f.type='lowpass';f.frequency.value=20000;f.Q.value=.3;g.gain.value=1;n.connect(f);f.connect(g);g.connect(this.out);if(n.buffer)n.start(t,LEAD)
    const s=c.createBufferSource(),k=c.createGain();s.buffer=this.buffers.get('shot')||null;k.gain.value=.9;s.connect(k);k.connect(this.out);if(s.buffer)s.start(t+seconds(SHOT)-STRIKE);this.shot={node:s,gain:k}
    this.place.wall(t);this.i=0;return t
  }
  // Goes along with every picture. In the air the song is far below us; the landing
  // brings it back.
  follow(beat,s,v,news=[]){
    const {place}=this,t=this.ctx.currentTime;if(!place)return
    if(beat<0){if(s.bend>this.was+.10){place.crunch(t+.01,clamp(s.bend));this.was=s.bend}else if(s.bend<this.was-.12)this.was=s.bend;place.feel(t,{...s,air:null},0,0);return}
    const ride=1-ramp(beat,HOME-.6,HOME+.8);place.feel(t,s,v,ride);for(const n of news)place.news(t+.005,n)
    while(this.i<this.passing.length&&this.passing[this.i].b<beat+.9){const p=this.passing[this.i++];if(p.b>beat+.1)place.pass(this.origin+seconds(p.b),p)}
    const up=s.air!==null&&s.jump&&s.jump.kind!=='glide'&&beat<76?ramp(s.air,0,.10)*(1-ramp(s.air,.86,.97)):0
    this.veil.frequency.setTargetAtTime(20000*(520/20000)**up,t,.05);this.level.gain.setTargetAtTime(1-.22*up,t,.05)
  }
  stop(fade=.3){
    const c=this.ctx;if(!c)return;const t=c.currentTime,quiet=g=>{try{g.cancelScheduledValues(t);g.setTargetAtTime(0,t,fade/3)}catch{}},end=n=>{try{n.stop(t+fade*1.7)}catch{}}
    if(this.hush){quiet(this.hush.gain);end(this.calm);this.hush=null}
    if(this.song){quiet(this.level.gain);end(this.song);this.song=null}
    if(this.shot){quiet(this.shot.gain.gain);end(this.shot.node);this.shot=null}
    if(this.place){quiet(this.room.gain);for(const l of [this.place.wind,this.place.high,this.place.snow,this.place.deep])end(l.s);this.place=null}
    this.origin=null
  }
}
