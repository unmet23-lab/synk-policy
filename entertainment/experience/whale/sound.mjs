// 소리는 늘 난 자리에서 난다. 물방울, 물보라, 고래의 숨과 심장, 그리고 내 가락을 이어받은 고래의 목소리.
import {clamp,mix,random} from './logic/base.mjs'
const heartHz=[48,36]   // 쿵 하고 내려가는 높이. 35Hz에서 50Hz 사이다.
const lub=.42           // 첫 쿵과 둘째 쿵 사이
const mid=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]||300}
/** 내 가락을 고래의 높이로 옮긴다. 옥타브로만 옮겨 같은 노래로 들리게 한다. */
export function carry(notes,{to=350,slow=1.22}={}){
  const m=mid(notes.map(n=>n[1])),k=2**Math.round(Math.log2(to/m));return notes.map(([t,hz,a])=>[t*slow,clamp(hz*k,45,1400),a])
}
export class Sound{
  constructor(base=new URL('./assets/',import.meta.url)){this.base=base;this.buf={};this.live=false;this.r=random(8);this.meter=null;this.loaded=null}
  /** 울림과 소리를 미리 지어 둔다. 여기까지는 아무 소리도 나지 않고, 그래야 첫 손길에 화면이 멈칫하지 않는다. */
  ready(){if(this.ctx)return;const ctx=new (globalThis.AudioContext||globalThis.webkitAudioContext)({latencyHint:'interactive'});try{this.open(ctx)}catch(e){this.ctx=null;ctx.close?.();throw e}}
  /** 첫 몸짓 안에서 불러야 소리가 난다. 소리를 못 여는 기기에서도 고래는 온다. */
  start(){try{this.ready();this.live=true;return Promise.resolve(this.ctx.resume?.())}catch(e){console.warn(e);this.live=false;return this.loaded=Promise.resolve()}}
  /** 저절로 흐르는 시연에서는 새 소리를 내지 않는다. 다시 start를 부르면 켜진다. */
  rest(){this.live=false}
  open(ctx){
    this.ctx=ctx
    const g=this.g=(v,to)=>{const n=ctx.createGain();n.gain.value=v;if(to)n.connect(to);return n}
    const f=this.f=(type,hz,to,q=.7)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=hz;n.Q.value=q;n.connect(to);return n}
    this.lim=ctx.createDynamicsCompressor();this.lim.threshold.value=-8;this.lim.ratio.value=7;this.lim.attack.value=.003;this.lim.release.value=.2
    const soft=ctx.createWaveShaper(),cv=new Float32Array(2049);for(let i=0;i<2049;i++){const x=(i/1024-1)*2,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.7?a:.7+.28*Math.tanh((a-.7)/.28))}soft.curve=cv;const half=g(.5,soft);this.lim.connect(half);soft.connect(ctx.destination)   // 아무리 커도 찢어지지 않는다
    this.out=g(.95,this.lim);this.meter=ctx.createAnalyser();this.meter.fftSize=1024;this.lim.connect(this.meter);this.mx=new Float32Array(1024)
    this.ear=f('lowpass',20000,this.out,.5);this.self=g(1,this.out);this.air=g(1,this.ear)
    const near=ctx.createConvolver(),far=ctx.createConvolver();near.connect(g(.42,this.out));this.room=g(1,near);far.connect(g(.85,this.out));this.hallIn=g(1,far)   // 물이 찬 거실의 울림과 바다의 울림
    this.deep=g(1,this.ear);this.deep.connect(this.room)
    const blank=sec=>ctx.createBuffer(1,sec*ctx.sampleRate,ctx.sampleRate);this.noise=blank(6);this.white=blank(3)
    const hiss=this.white.getChannelData(0);for(let i=0;i<hiss.length;i++)hiss[i]=this.r()-.5      // 불을 끄는 딸깍 소리는 나머지를 짓는 사이에도 난다. 금방 채우는 이것만 먼저 지어 둔다
    this.shore=[[-1,-1],[1,-1],[1,1],[-1,1]].map(k=>({k,pan:this.pan(this.air,1.4),gain:null}))
    this.loaded=Promise.all([this.knead(ctx,near,far),...['tide','slosh','song','tone'].map(n=>this.load(n))]).catch(e=>console.warn(e))
  }
  /** 울림과 낮은 잡음은 조금씩 나눠 짓는다. 한꺼번에 지으면 그사이에 누른 손길에 화면이 늦게 대답한다. 먼저 쓰일 것부터 짓는다. */
  async knead(ctx,near,far){
    let from=0,slice=6;const rest=async(full=slice)=>{const t=performance.now();if(t-from<full)return;await new Promise(f=>setTimeout(f));from=performance.now();if(from-t>200)slice=60}   // 기기가 바빠 차례가 늦게 돌아오면 한 번에 더 많이 짓는다
    const hall=async(node,...shape)=>{const b=ctx.createBuffer(2,shape[0]*ctx.sampleRate,ctx.sampleRate);await this.space(b,...shape,rest);await rest(0);node.buffer=b}
    await rest(0);await hall(near,1.5,3.4,.55);await this.brown(this.noise,rest);await hall(far,5.2,1.05,.22)
  }
  async space(b,sec,decay,bright,rest){const rate=b.sampleRate;for(let k=0;k<2;k++){const d=b.getChannelData(k);let y=0;for(let i=0;i<d.length;i++){if(!(i&4095))await rest();const t=i/rate;y+=((this.r()*2-1)-y)*mix(bright,bright*.12,clamp(t/sec*1.6));d[i]=y*Math.exp(-t*decay)*(1-Math.exp(-t*90))}}}
  async load(n){try{const r=await fetch(new URL(n+'.mp3',this.base));this.buf[n]=await this.ctx.decodeAudioData(await r.arrayBuffer());if(n==='tide')this.shore.forEach((s,i)=>{s.gain=this.ctx.createGain();s.gain.gain.value=0;s.gain.connect(s.pan);const b=this.loop(this.buf.tide,s.gain,i*2.7);b.playbackRate.value=.9+.07*i})}catch{/* 소리 하나가 빠져도 체험은 이어진다 */}}
  async brown(b,rest){const d=b.getChannelData(0);let y=0;for(let i=0;i<d.length;i++){if(!(i&4095))await rest();y=(y+.02*(this.r()*2-1))/1.02;d[i]=y*3.5}const n=Math.floor(.2*b.sampleRate);for(let i=0;i<n;i++){const a=i/n;d[i]=d[i]*a+d[d.length-n+i]*(1-a)}}
  loop(buf,to,at=0){const s=this.ctx.createBufferSource();s.buffer=buf;s.loop=true;s.loopEnd=buf===this.noise?buf.duration-.2:0;s.connect(to);s.start(0,at%buf.duration);return s}
  pan(to,ref=1){const p=this.ctx.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=ref;p.rolloffFactor=.8;p.connect(to);return p}
  put(p,v){const t=this.ctx.currentTime;if(p.positionX){p.positionX.setTargetAtTime(v.x,t,.03);p.positionY.setTargetAtTime(v.y,t,.03);p.positionZ.setTargetAtTime(v.z,t,.03)}else p.setPosition(v.x,v.y,v.z)}
  play(name,at,{gain=.6,rate=1,to=this.deep,low=0,offset=0,length=0,rise=.05,ref=1.5}={}){
    const buf=this.buf[name];if(!this.live||!buf)return
    const c=this.ctx,s=c.createBufferSource(),g=c.createGain(),p=this.pan(to,ref),t=c.currentTime,l=length||(buf.duration-offset)/rate
    s.buffer=buf;s.playbackRate.value=rate;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+rise);g.gain.setValueAtTime(gain,t+Math.max(rise,l*.6));g.gain.linearRampToValueAtTime(0,t+l)
    let n=s;if(low){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=low;s.connect(f);n=f}
    n.connect(g);g.connect(p);this.put(p,at);s.start(t,offset,l*rate);s.onended=()=>{g.disconnect();p.disconnect()};return p
  }
  tone({from,to=from,at,gain=.3,sec=1,rise=.05,bus=this.self,delay=0,type='sine'}){
    if(!this.live)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+.02+delay
    o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+sec);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+rise);g.gain.exponentialRampToValueAtTime(.0001,t+sec)
    o.connect(g);if(at){const p=this.pan(bus,1.5);this.put(p,at);g.connect(p);o.onended=()=>p.disconnect()}else g.connect(bus)
    o.start(t);o.stop(t+sec+.02)
  }
  own(){if(!this.meter)return 0;this.meter.getFloatTimeDomainData(this.mx);let e=0;for(const v of this.mx)e+=v*v;return Math.sqrt(e/this.mx.length)}
  hiss({at,from,to,sec,gain,rise=.03,q=.7,bus=this.air,delay=0,hold=.15,send=.5}){ // 바람과 물보라
    if(!this.live)return;const c=this.ctx,t=c.currentTime+.01+delay,s=c.createBufferSource(),b=c.createBiquadFilter(),a=c.createGain();s.buffer=this.white;s.loop=true
    b.type='bandpass';b.Q.value=q;b.frequency.setValueAtTime(from,t);b.frequency.exponentialRampToValueAtTime(to,t+sec)
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+rise);a.gain.setValueAtTime(gain,t+rise+hold*sec*.4);a.gain.exponentialRampToValueAtTime(.0001,t+sec);s.connect(b);b.connect(a)
    let p=null;if(at){p=this.pan(bus,1.5);this.put(p,at);a.connect(p);p.connect(this.g(send,this.room))}else{a.connect(bus);a.connect(this.g(send,this.room))}
    s.start(t,this.r()*2);s.stop(t+sec+.05);s.onended=()=>{a.disconnect();p?.disconnect()}
  }
  ping({at,from,to,sec,gain,rise=.004,delay=0,send=.8}){ // 방의 울림을 얹은 물방울 소리
    if(!this.live)return;const c=this.ctx,t=c.currentTime+.01+delay,o=c.createOscillator(),a=c.createGain(),p=this.pan(this.air,1.6);this.put(p,at);p.connect(this.g(send,this.room))
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+sec);a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+rise);a.gain.exponentialRampToValueAtTime(.0001,t+sec);o.connect(a);a.connect(p);o.start(t);o.stop(t+sec+.02);o.onended=()=>p.disconnect()
  }
  click(at){for(const [d,hz,g] of [[0,2600,.62],[.018,1500,.42],[.075,2100,.26]])this.hiss({at,from:hz,to:hz*.55,sec:.030,gain:g,rise:.0015,q:1.6,delay:d,hold:0})}
  night(){ // 어둠 속에서 물이 벽에 닿아 찰랑인다
    if(!this.live)return
    const t=this.ctx.currentTime;if(!this.bed){this.bed=this.g(0,this.self);const h=this.loop(this.noise,this.f('lowpass',170,this.bed));h.playbackRate.value=.6}this.bed.gain.setTargetAtTime(.13,t,1.6)
    for(const s of this.shore)s.gain?.gain.setTargetAtTime(.36,t,1.2)
  }
  day(){if(!this.live)return;const t=this.ctx.currentTime;this.bed?.gain.setTargetAtTime(0,t,.16);for(const s of this.shore)s.gain?.gain.setTargetAtTime(0,t,.16);this.wide?.gain.setTargetAtTime(0,t,.24)} // 불이 켜지면 바다 소리가 벽 뒤로 물러나듯 조용해진다
  /** 물이 차오른다. 낮게 밀려들다가 차오를수록 울림이 높아지고, 다 차면 찰랑인다. */
  fill(box,r=Math.random,sec=3.4){
    for(const [x,z] of [[box[0]+.8,box[2]+.6],[box[1]-.8,box[2]+1.2],[(box[0]+box[1])/2,box[2]*.2]]){const at={x,y:.2,z};this.hiss({at,from:150,to:470,sec:sec+.7,gain:1.35,rise:.8,q:.95,hold:1.3,send:.9});this.hiss({at,from:480,to:1350,sec:sec+.4,gain:.26,rise:1.2,q:.8,hold:1.1,send:.8})}
    this.tone({from:46,to:64,gain:.40,sec:sec+.5,rise:1.1})
    for(let i=0;i<24;i++){const u=i/24,hz=210+190*u+150*r();this.ping({at:{x:box[0]+(box[1]-box[0])*r(),y:.3,z:box[2]*(1-.9*r())},from:hz,to:hz*1.75,sec:.07+.05*r(),gain:.05+.09*r(),delay:.35+u*(sec-.5)+.1*r()})}
    for(const [x,d] of [[box[0]+.5,sec-.5],[box[1]-.5,sec+.1]])this.hiss({at:{x,y:.9,z:box[2]*.5},from:900,to:420,sec:1.2,gain:.24,rise:.25,q:.7,hold:.3,delay:d,send:1})
  }
  /** 벽이 열리며 바깥 바다의 소리가 밀려든다. */
  surge(at){
    if(!this.live)return;const t=this.ctx.currentTime;this.tone({from:44,to:31,gain:.62,sec:4.2,rise:.9})
    if(!this.wide){this.wide=this.g(0,this.air);const p=this.pan(this.wide,5);this.put(p,at);const b=this.f('lowpass',1300,p);if(this.buf.tide)this.loop(this.buf.tide,b).playbackRate.value=.52;this.loop(this.noise,this.f('lowpass',240,this.g(.9,p))).playbackRate.value=.5}
    this.wide.gain.setTargetAtTime(.34,t+.1,1.1);this.hiss({at,from:150,to:620,sec:5.4,gain:1.5,rise:2.2,q:.55,hold:.7,send:1.2});this.hiss({at,from:700,to:1900,sec:4.8,gain:.26,rise:2.4,q:.5,hold:.6,send:1})   // 벽이 젖어 무너지며 트인 공기와 파도가 밀려든다
  }
  /** 먼바다에서 거대한 꼬리가 서고, 물이 폭포처럼 흘러내린다. */
  fluke(at){this.hiss({at,from:900,to:420,sec:4.6,gain:2.6,rise:.9,q:.4,hold:.6,send:1.6});this.hiss({at,from:2400,to:1200,sec:4.0,gain:.9,rise:1.1,q:.5,hold:.5,send:1.2});this.tone({from:44,to:33,gain:.40,sec:4.2,rise:1.4})}
  /** 거대한 몸이 떠오르고, 등에서 물이 쏟아져 내린다. */
  heave(at,k=1){
    this.tone({from:52,to:36,at,gain:.9*k,sec:3.4,rise:1.0,bus:this.deep});this.play('slosh',at,{gain:k,rate:.36,low:1100,to:this.deep,rise:.5,ref:6,length:4.4})
    this.hiss({at,from:380,to:1500,sec:5.2,gain:.95*k,rise:1.8,q:.35,hold:.6,send:1});this.hiss({at,from:2400,to:1100,sec:4.6,gain:.36*k,rise:1.2,q:.5,hold:.5,delay:1.6})
  }
  /** 큰 몸이 벽을 밀 때 집이 낮게 운다. 걸렸다 미끄러지는 나무의 결을 두 울림통에 통과시킨다. */
  creak(at,{gain=.5,sec=2.2,low=390,delay=0}={}){
    if(!this.live)return;const c=this.ctx,t=c.currentTime+.01+delay,o=c.createOscillator(),a=c.createGain(),p=this.pan(this.air,4);this.put(p,at);p.connect(this.g(.7,this.room));o.type='sawtooth'
    o.frequency.setValueAtTime(11,t);for(let i=1;i<=9;i++)o.frequency.linearRampToValueAtTime(12+26*Math.sin(Math.PI*i/9)*(.6+.8*this.r()),t+sec*i/9)
    for(const [hz,q,g] of [[low,9,1],[low*2.13,13,.5],[low*3.4,15,.18]]){const b=c.createBiquadFilter(),k=c.createGain();b.type='bandpass';b.frequency.value=hz;b.Q.value=q;b.frequency.linearRampToValueAtTime(hz*.88,t+sec);k.gain.value=g;o.connect(b);b.connect(k);k.connect(a)}
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+sec*.35);a.gain.setValueAtTime(gain,t+sec*.6);a.gain.exponentialRampToValueAtTime(.0001,t+sec);a.connect(p);o.start(t);o.stop(t+sec+.05);o.onended=()=>{a.disconnect();p.disconnect()}
  }
  /** 머리가 물을 밀며 거실로 들어온다. */
  push(at,corners=[]){this.heave(at,1.1);this.tone({from:58,to:41,at,gain:1.1,sec:6,rise:2.4,bus:this.deep});this.tone({from:104,to:78,at,gain:.55,sec:5.6,rise:2.6,bus:this.deep,type:'triangle'});this.play('slosh',at,{gain:1,rate:.44,low:1500,to:this.deep,rise:.6,ref:4,length:4.6});for(const [i,c] of corners.entries())this.creak(c,i?{gain:2.6,sec:2.0,low:520,delay:3.4}:{gain:3.0,sec:2.6,delay:.8})}
  corners(box,y){this.shore?.forEach(s=>this.put(s.pan,{x:s.k[0]<0?box[0]:box[1],y,z:s.k[1]<0?box[2]:box[3]}))}
  drop(at){this.ping({at,from:430,to:1180,sec:.075,gain:.30});this.ping({at,from:820,to:1650,sec:.05,gain:.12,delay:.085});this.hiss({at,from:5200,to:2600,sec:.05,gain:.05,rise:.002,q:.8})}
  bloom(p=1){this.hiss({from:1500,to:260,sec:1.5,gain:.030*p,rise:.10,q:.6,hold:.2,send:1.4})}                   // 소리가 빛으로 번져 가는 기척
  slosh(at,gain=.6){this.play('slosh',at,{gain,rate:.62,low:2600,to:this.deep,rise:.12,ref:1.6,length:2.6})}
  /** 들어 올린 꼬리에서 물이 흘러내린다. */
  pour(at){
    this.hiss({at,from:3400,to:1900,sec:2.3,gain:.62,rise:.16,q:.45,hold:.35,send:.6});this.hiss({at,from:1300,to:800,sec:1.8,gain:.36,rise:.12,q:.6,hold:.3})
    for(let i=0;i<9;i++)this.ping({at:{x:at.x+(this.r()-.5)*1.3,y:at.y,z:at.z+(this.r()-.5)*.8},from:600+this.r()*700,to:1300+this.r()*900,sec:.045,gain:.09+.08*this.r(),delay:.35+i*.19+this.r()*.12})
  }
  /** 꼬리가 물낯을 때린다. 짝 하고 터지고, 물이 갈라지고, 튄 물이 다시 내려앉는다. */
  slap(at,{i=0,last=false,far=false}={}){
    const m=(far?2.3:1)*(last?1.18:i%2?.86:1),v=(last?.84:[1,1.13,.94,1.07,.9][i%5])*(.97+.06*this.r()),s=far?1.8:1,delay=0
    this.hiss({at,from:4300*v,to:1300*v,sec:.24,gain:1.15*m,rise:.002,q:.35,hold:.05,send:s});this.hiss({at,from:1500*v,to:360*v,sec:.70,gain:1.45*m,rise:.004,q:.5,hold:.10,send:.9*s});this.hiss({at,from:300*v,to:95*v,sec:.55,gain:3.0*m,rise:.004,q:.7,hold:.12,send:.8*s})
    this.hiss({at,from:3100*v,to:1100*v,sec:last?2.1:1.4,gain:.40*m,rise:.14,q:.45,delay:.09,hold:.26,send:.7*s});this.tone({from:104*v,to:36,at,gain:1.05*m,sec:.52,rise:.004,bus:this.deep})
    for(let i=0;i<8;i++)this.ping({at:{x:at.x+(this.r()-.5)*1.8,y:at.y,z:at.z+(this.r()-.5)*1.4},from:560+this.r()*800,to:1200+this.r()*1100,sec:.045,gain:.06+.08*this.r(),delay:delay+.34+this.r()*.62})
  }
  /** 고래가 숨을 뿜는다. 푸우 하고 터지고, 짧게 들이쉰다. */
  puff(at,k=1,{big=false}={}){
    if(big){ // 어미의 숨은 낮고 길다
      this.hiss({at,from:430,to:150,sec:2.9,gain:5.6,rise:.13,q:.55,hold:.7,send:1.5});this.hiss({at,from:205,to:120,sec:2.6,gain:3.4,rise:.10,q:1.5,hold:.8,send:1.2});this.hiss({at,from:1500,to:560,sec:2.2,gain:.85,rise:.16,q:.5,hold:.5,send:1});this.tone({from:66,to:34,at,gain:1.1,sec:1.1,rise:.05,bus:this.deep})
      this.hiss({at,from:210,to:560,sec:1.4,gain:.5,rise:.5,q:1.1,hold:.4,delay:3.1,send:1});return}
    this.hiss({at,from:820,to:300,sec:1.15*mix(.8,1,k),gain:.70*k,rise:.05,q:.5,hold:.55,send:.9});this.hiss({at,from:380,to:210,sec:1.0,gain:.42*k,rise:.04,q:1.4,hold:.6,send:.8});this.hiss({at,from:2300,to:950,sec:.75,gain:.11*k,rise:.04,q:.5,hold:.4})
    this.tone({from:118,to:62,at,gain:.42*k,sec:.34,rise:.012,bus:this.deep})
    this.hiss({at,from:360,to:980,sec:.55,gain:.15*k,rise:.22,q:1.3,hold:.3,delay:1.55})
    for(let i=0;i<7*k;i++)this.ping({at:{x:at.x+(this.r()-.5)*1.4,y:.7,z:at.z+(this.r()-.5)*1.2},from:700+this.r()*600,to:1500+this.r()*900,sec:.045,gain:.035+.04*this.r(),delay:.75+this.r()*1.1})
  }
  /** 심장 한 번. 울린 뒤 스피커에서 나올 때까지의 틈(초)을 돌려주어 떨림을 맞춘다. */
  heart(strength,at){
    if(!this.live)return 0
    for(const [d,k] of [[0,1],[lub,.66]]){
      this.tone({from:heartHz[0],to:heartHz[1],gain:1.05*strength*k,sec:.62,rise:.028,delay:d})
      this.tone({from:heartHz[0]*2,to:heartHz[1]*2,at,gain:.34*strength*k,sec:.34,rise:.02,delay:d,bus:this.deep}) // 작은 스피커에서도 들리는 배음
      this.hiss({at,from:190,to:90,sec:.30,gain:.55*strength*k,rise:.012,q:.9,hold:.1,delay:d,send:1.1})}
    return .02+(this.ctx.outputLatency||this.ctx.baseLatency||0)
  }
  /** 새끼의 심장은 작고 빠르다. */
  flutter(at){for(const [d,k] of [[0,1],[.17,.6]]){this.tone({from:92,to:70,at,gain:.34*k,sec:.17,rise:.012,delay:d,bus:this.deep});this.hiss({at,from:260,to:140,sec:.12,gain:.16*k,rise:.008,q:1,hold:.1,delay:d})}}
  /** 손바닥이 살갗에 닿는다. */
  touch(at){this.play('slosh',at,{gain:.30,rate:.45,low:420,to:this.deep,length:1.4,rise:.16,ref:.6});this.tone({from:120,to:88,at,gain:.10,sec:.5,rise:.06,bus:this.deep})}
  /** 거대한 것이 등 뒤에서 와서 발밑을 지나 벽 너머로 빠져나간다. path(0~1)는 그때의 자리다. */
  beneath(path,sec){
    if(!this.live)return;const c=this.ctx,t=c.currentTime+.02,p=this.pan(this.air,5),g=c.createGain(),n=c.createBufferSource(),l=c.createBiquadFilter(),o=c.createOscillator(),og=c.createGain()
    n.buffer=this.noise;n.loop=true;n.loopEnd=this.noise.duration-.2;n.playbackRate.value=.42;l.type='lowpass';l.frequency.setValueAtTime(90,t);l.frequency.linearRampToValueAtTime(330,t+sec*.45);l.frequency.linearRampToValueAtTime(110,t+sec)
    o.frequency.setValueAtTime(29,t);o.frequency.linearRampToValueAtTime(43,t+sec*.46);o.frequency.linearRampToValueAtTime(30,t+sec);og.gain.value=.62;o.connect(og);og.connect(g);n.connect(l);l.connect(g)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(1.9,t+sec*.42);g.gain.setValueAtTime(1.9,t+sec*.56);g.gain.exponentialRampToValueAtTime(.0001,t+sec);g.connect(p);p.connect(this.g(.9,this.hallIn))
    for(let i=0;i<=24;i++){const a=path(i/24),at=t+sec*i/24;if(p.positionX){p.positionX.linearRampToValueAtTime(a.x,at);p.positionY.linearRampToValueAtTime(a.y,at);p.positionZ.linearRampToValueAtTime(a.z,at)}else if(i===12)p.setPosition(a.x,a.y,a.z)}
    n.start(t);o.start(t);n.stop(t+sec+.1);o.stop(t+sec+.1);o.onended=()=>{g.disconnect();p.disconnect()}
    const m=path(.46);this.tone({from:98,to:61,at:m,gain:.62,sec:3.0,rise:.9,delay:sec*.34,bus:this.deep,type:'triangle'});this.play('slosh',m,{gain:.8,rate:.30,low:700,to:this.deep,rise:1.0,ref:5,length:sec*.7})
  }
  /** 마이크 없이 놀 때 내 목소리를 대신하는 가락. 부르는 동안 장마다 부르고, 멈추면 스러진다. */
  hand(hz,gain=.07){
    if(!this.live)return;const c=this.ctx,t=c.currentTime;let f=this.voice_
    if(!f){const g=c.createGain(),l=c.createBiquadFilter(),o=c.createOscillator(),h=c.createOscillator(),k=c.createGain();g.gain.value=0;l.type='lowpass';l.frequency.value=900;o.type='triangle';h.type='sine';k.gain.value=.35;o.connect(l);h.connect(k);k.connect(l);l.connect(g);g.connect(this.self);g.connect(this.hallIn);o.start();h.start();f=this.voice_={g,o,h}}
    f.o.frequency.setTargetAtTime(hz,t,.035);f.h.frequency.setTargetAtTime(hz*2,t,.035);f.g.gain.cancelScheduledValues(t);f.g.gain.setTargetAtTime(gain,t,.05);f.g.gain.setTargetAtTime(0,t+.10,.10)
  }
  /** 가락을 고래의 목소리로 부른다. notes: [초, 높이, 크기]. 끝나는 시각(초)을 돌려준다. */
  hum(notes,{at,gain=.14,far=false}={}){
    const c=this.ctx,buf=this.buf.tone;if(!this.live||!buf||!notes.length)return 0
    const t0=c.currentTime+.03,end=notes[notes.length-1][0],tail=far?2.6:.55,o=c.createBufferSource(),low=c.createBufferSource(),a=c.createGain(),body=c.createBiquadFilter(),p=this.pan(far?this.out:this.deep,far?6:2)
    for(const s of [o,low]){s.buffer=buf;s.loop=true;s.loopStart=.05;s.loopEnd=buf.duration-.05}
    const drive=c.createWaveShaper(),k=far?1.6:2.6,curve=new Float32Array(1025);for(let i=0;i<1025;i++){const x=i/512-1;curve[i]=Math.tanh(x*k+.22*x*x*k)/Math.tanh(k*1.2)}drive.curve=curve
    body.type='lowpass';body.frequency.value=far?1050:1700;body.Q.value=.6
    const lo=this.g(far?.55:.26);o.connect(drive);low.connect(lo);lo.connect(drive);drive.connect(body);body.connect(a);a.connect(p);this.put(p,at);p.connect(this.g(far?1.5:.34,this.hallIn))
    const wob=c.createOscillator(),wd=c.createGain();wob.frequency.value=far?2.1:4.6;wd.gain.setValueAtTime(0,t0);wd.gain.linearRampToValueAtTime(far?.004:.012*notes[0][1]/400,t0+.7);wob.connect(wd);wd.connect(o.playbackRate);wob.start(t0);wob.stop(t0+end+tail+.1)
    const rate=hz=>hz/400;o.playbackRate.setValueAtTime(rate(notes[0][1])*.93,t0);low.playbackRate.setValueAtTime(rate(notes[0][1])*.465,t0);a.gain.setValueAtTime(.0001,t0)
    let last=0,e=0;for(const [t,hz,amp] of notes){const at_=t0+t+.05;e=at_+.04;o.playbackRate.linearRampToValueAtTime(rate(hz),at_);low.playbackRate.linearRampToValueAtTime(rate(hz)*.5,at_);if(t-last>.07||t===0||t===end){last=t;a.gain.linearRampToValueAtTime(gain*mix(.45,1,clamp(amp*1.6)),at_+.03)}}
    const hz=notes[notes.length-1][1];o.playbackRate.linearRampToValueAtTime(rate(hz)*.86,e+tail);low.playbackRate.linearRampToValueAtTime(rate(hz)*.43,e+tail);a.gain.setTargetAtTime(.0001,e,tail*.30)      // 스러짐은 마지막 크기보다 반드시 뒤에 온다. 같은 때면 덮여서 뚝 끊긴다
    const off=c.currentTime;for(const s of [o,low]){s.start(t0,off%1);s.stop(e+tail*1.6)}o.onended=()=>{a.disconnect();p.disconnect()}
    if(!far)this.hiss({at,from:notes[0][1]*3,to:hz*2.4,sec:Math.max(.3,end+.3),gain:.022,rise:.12,q:2.2,hold:1.2}) // 목소리에 섞인 숨
    return end+tail
  }
  ears(head,f,u){if(!this.live)return;const t=this.ctx.currentTime,L=this.ctx.listener,set=(p,v)=>p.setTargetAtTime(v,t,.02);if(L.positionX){set(L.positionX,head.x);set(L.positionY,head.y);set(L.positionZ,head.z);set(L.forwardX,f.x);set(L.forwardY,f.y);set(L.forwardZ,f.z);set(L.upX,u.x);set(L.upY,u.y);set(L.upZ,u.z)}else{L.setPosition(head.x,head.y,head.z);L.setOrientation(f.x,f.y,f.z,u.x,u.y,u.z)}}
  /** 머리가 물에 잠기면 물 밖의 소리가 먹먹해진다. */
  sink(under){if(!this.live||Math.abs(under-(this.under||0))<.01)return;this.under=under;const t=this.ctx.currentTime;this.ear.frequency.setTargetAtTime(20000*Math.pow(420/20000,under),t,.05)}
  stop(){this.live=false;try{this.ctx?.close()}catch{/* 이미 닫혔다 */}this.ctx=null}
}
