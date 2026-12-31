// 소리는 늘 난 자리에서 난다. 물 밖의 소리는 물에 잠기면 먹먹해지고, 내 숨과 심장만 가깝다.
import {clamp,mix,random,smooth} from './logic/base.mjs'
export const heartHz=[48,36]   // 쿵 하고 내려가는 높이. 35Hz에서 50Hz 사이다.
export const lub=.42           // 첫 쿵과 둘째 쿵 사이
export class Sound {
  constructor(base=new URL('./assets/',import.meta.url)){this.base=base;this.buf={};this.under=0;this.live=false;this.r=random(8)}
  /** 손가락이 닿을 때 미리 만들어 두면 떼는 순간 바로 소리가 난다. */
  ready(){this.spare??=new (globalThis.AudioContext||globalThis.webkitAudioContext)({latencyHint:'interactive'})}
  /** 첫 몸짓 안에서 불러야 소리가 난다. */
  start(){try{this.ready();this.open(this.spare)}catch(e){console.warn(e);this.live=false}} // 소리를 못 여는 기기에서도 바다는 열린다
  open(ctx){
    if(this.ctx)return this.ctx.resume?.()
    this.ctx=ctx;ctx.resume?.()
    const g=(v,to)=>{const n=ctx.createGain();n.gain.value=v;if(to)n.connect(to);return n}
    const f=(type,hz,to,q=.7)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=hz;n.Q.value=q;n.connect(to);return n}
    this.lim=ctx.createDynamicsCompressor();this.lim.threshold.value=-9;this.lim.ratio.value=8;this.lim.attack.value=.004;this.lim.release.value=.22;this.lim.connect(ctx.destination)
    this.out=g(.9,this.lim);this.self=g(1,this.out)
    this.ear=f('lowpass',20000,this.out,.5);this.air=g(1,this.ear)      // 물 밖
    this.sea=g(0,this.out)                                                // 물속
    // 누르자마자 물방울 둘. 바다의 울림은 셈이 길어 그다음에 짓는다.
    this.live=true;for(const d of [0,.16])this.tone({from:620+d*900,to:1500+d*1200,gain:.16,sec:.14,rise:.006,bus:this.air,delay:d})
    this.live=false;setTimeout(()=>{if(this.ctx===ctx)this.build(g,f)},400)
  }
  build(g,f){
    const ctx=this.ctx
    const rev=ctx.createConvolver();rev.buffer=this.hall(3.6);const wet=g(.55,this.sea);rev.connect(wet);this.deep=g(1,this.sea);this.deep.connect(rev)
    this.noise=this.brown(6);this.white=this.brown(3,0)
    // 물속의 바닥음
    const hum=this.loop(this.noise,f('lowpass',150,g(.5,this.sea)));hum.playbackRate.value=.7
    // 물낯: 마루 네 귀퉁이에서 찰랑인다
    this.shore=[[-1,-1],[1,-1],[1,1],[-1,1]].map(k=>({k,pan:this.pan(this.air,1.2),gain:null}))
    this.live=true
    for(const n of ['tide','slosh','song'])this.load(n)
  }
  async load(n){try{const r=await fetch(new URL(n+'.mp3',this.base));this.buf[n]=await this.ctx.decodeAudioData(await r.arrayBuffer());if(n==='tide')this.shore.forEach((s,i)=>{s.gain=this.ctx.createGain();s.gain.gain.value=0;s.gain.connect(s.pan);const b=this.loop(this.buf.tide,s.gain,i*2.7);b.playbackRate.value=.9+.07*i})}catch{/* 소리 하나가 빠져도 체험은 이어진다 */}}
  hall(sec){const c=this.ctx,b=c.createBuffer(2,sec*c.sampleRate,c.sampleRate);for(let k=0;k<2;k++){const d=b.getChannelData(k);let y=0;for(let i=0;i<d.length;i++){const t=i/c.sampleRate;y+=((this.r()*2-1)-y)*mix(.35,.03,clamp(t/1.4));d[i]=y*Math.exp(-t*1.7)*(1-Math.exp(-t*30))}}return b}
  brown(sec,k=.02){const c=this.ctx,b=c.createBuffer(1,sec*c.sampleRate,c.sampleRate),d=b.getChannelData(0);let y=0;for(let i=0;i<d.length;i++){const w=this.r()*2-1;if(k){y=(y+k*w)/(1+k);d[i]=y*3.5}else d[i]=w*.5}const n=Math.floor(.2*c.sampleRate);for(let i=0;i<n;i++){const a=i/n;d[i]=d[i]*a+d[d.length-n+i]*(1-a)}return b}
  loop(buf,to,at=0){const s=this.ctx.createBufferSource();s.buffer=buf;s.loop=true;s.loopEnd=buf===this.noise||buf===this.white?buf.duration-.2:0;s.connect(to);s.start(0,at%buf.duration);return s}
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
  /** 등 뒤 아래에서 한 번. 무엇인지는 아직 모른다. */
  call(at){this.tone({from:58,to:39,at,gain:.75,sec:3.4,rise:.5,bus:this.air});this.play('song',at,{gain:.55,rate:.42,low:240,to:this.air,length:4.2,rise:.8})}
  /** 심장 한 번. 울린 뒤 스피커에서 나올 때까지의 틈(초)을 돌려주어 떨림을 맞춘다. */
  heart(strength,floor){
    if(!this.live)return 0
    for(const [d,k] of [[0,1],[lub,.66]]){
      this.tone({from:heartHz[0],to:heartHz[1],gain:.95*strength*k,sec:.62,rise:.028,delay:d})
      this.tone({from:heartHz[0]*2,to:heartHz[1]*2,at:floor,gain:.16*strength*k,sec:.30,rise:.02,delay:d,bus:this.deep}) // 작은 스피커에서도 들리는 배음
    }
    return .02+(this.ctx.outputLatency||this.ctx.baseLatency||0)
  }
  breath(){ // 들이쉬고 내쉰다. 내 머리 안에서 난다.
    if(!this.live)return;const c=this.ctx,t=c.currentTime
    for(const [d,sec,hz,g] of [[0,1.9,1050,.10],[2.35,2.7,560,.15]]){
      const s=c.createBufferSource(),f=c.createBiquadFilter(),l=c.createBiquadFilter(),a=c.createGain();s.buffer=this.white;s.loop=true;f.type='bandpass';f.Q.value=.8;f.frequency.setValueAtTime(hz*.75,t+d);f.frequency.linearRampToValueAtTime(hz*(d?.62:1.2),t+d+sec);l.type='lowpass';l.frequency.value=1500
      a.gain.setValueAtTime(0,t+d);a.gain.linearRampToValueAtTime(g,t+d+sec*(d?.22:.6));a.gain.linearRampToValueAtTime(0,t+d+sec);s.connect(f);f.connect(l);l.connect(a);a.connect(this.self);s.start(t+d,this.r()*2);s.stop(t+d+sec+.05)}
  }
  light(){for(const [i,hz] of [220,329.6,493.9,659.3].entries())this.tone({from:hz,to:hz*1.002,gain:.030/(1+i*.3),sec:13,rise:4.5,delay:i*.7,bus:this.deep})}
  touch(at){this.play('slosh',at,{gain:.35,rate:.45,low:420,length:1.6,rise:.2,ref:.5})}
  cross(down,at){this.play('slosh',at,{gain:down?.7:.55,rate:down?.7:.95,to:down?this.deep:this.air,rise:.02})}
  drip(at){this.tone({from:760+this.r()*500,to:1500+this.r()*700,at,gain:.05,sec:.10,rise:.006,bus:this.air})}
  frame(state,{head,forward,up,box,whale}){
    if(!this.live)return
    const c=this.ctx,t=c.currentTime,L=c.listener,set=(p,v)=>p.setTargetAtTime(v,t,.02)
    if(L.positionX){set(L.positionX,head.x);set(L.positionY,head.y);set(L.positionZ,head.z);set(L.forwardX,forward.x);set(L.forwardY,forward.y);set(L.forwardZ,forward.z);set(L.upX,up.x);set(L.upY,up.y);set(L.upZ,up.z)}
    else{L.setPosition(head.x,head.y,head.z);L.setOrientation(forward.x,forward.y,forward.z,up.x,up.y,up.z)}
    // 귀가 잠기는 순간에 한 번에 먹먹해진다
    const under=smooth(-.03,.05,state.level-head.y+.06);this.under=under
    this.ear.frequency.setTargetAtTime(20000*Math.pow(340/20000,under),t,.05);this.air.gain.setTargetAtTime(mix(1,.5,under),t,.05);this.sea.gain.setTargetAtTime(mix(.10*smooth(.1,1,state.level),1,under),t,.09)
    const flow=smooth(-.02,.06,state.level)*(state.stage==='drain'?1.5:1)*(state.stage==='rest'?.3:1)
    for(const s of this.shore)if(s.gain){s.gain.gain.setTargetAtTime(.34*flow,t,.4);this.put(s.pan,{x:s.k[0]<0?box[0]:box[1],y:Math.max(state.level,0),z:s.k[1]<0?box[2]:box[3]})}
    if(under>.6&&t>(this.nextBreath??0)){this.breath();this.nextBreath=t+6.4}
    if(state.stage==='rest'&&t>(this.nextDrip??0)){this.nextDrip=t+.5+this.r()*1.5;this.drip({x:mix(box[0],box[1],this.r()),y:.05,z:mix(box[2],box[3],this.r())})}
  }
  stop(){this.live=false;try{(this.ctx||this.spare)?.close()}catch{/* 이미 닫혔다 */}this.ctx=this.spare=null}
}
