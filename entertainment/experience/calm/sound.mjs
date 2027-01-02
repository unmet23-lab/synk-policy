// 소리. 골골은 진짜 고양이에게서 딴 소리(창고의 purr.mp3)이고, 심장과 털 스치는 소리만 그 자리에서 짓는다.
// 떨림은 골골 소리의 굵기를 적어 둔 표를 지금 울리는 자리에 맞춰 읽는다. 그래서 귀와 손이 어긋나지 않는다.
import {clamp,mix,near} from './logic/base.mjs'
const at=f=>new URL('./assets/'+f,import.meta.url)
let files=null,table=null
const get=f=>fetch(at(f)).then(r=>{if(!r.ok)throw Error(f);return r.arrayBuffer()})
// 누르자마자 들리게 소리를 미리 풀어 둔다. 떨림 표는 늦게 와도 소리를 붙잡지 않는다
const unpack=b=>{const O=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;return O?new O(1,1,44100).decodeAudioData(b.slice(0)).catch(()=>b):b}
const beats=()=>table??=get('purr-beat.bin').then(b=>new Uint8Array(b)).catch(e=>{table=null;throw e})
const bytes=()=>files??=Promise.all(['purr.mp3','breath_in.mp3','breath_out.mp3'].map(f=>get(f).then(unpack))).catch(e=>{files=null;throw e})
export class Sound{
  constructor(){this.ctx=null;this.small=false;this.on=false;this.low=1;bytes().catch(()=>{});beats().catch(()=>{})}
  /** 소리 장치를 여는 데 반 초가 걸리는 기기가 있어, 누르기 전에 잠든 채로 열어 둔다 */
  make(){const A=globalThis.AudioContext||globalThis.webkitAudioContext;return A?new A({latencyHint:'interactive'}):null}
  ready(){if(!this.over&&!this.going)try{this.ctx??=this.make()}catch{/* 누를 때 다시 연다 */}}
  /** 누른 그 순간에 부른다 */
  start(){return this.going??=this.open().catch(e=>{this.going=null;throw e})}       // 여는 중에 또 눌러도 같은 결과를 기다린다
  async open(){
    const c=this.ctx??=this.make();if(!c)return;c.resume?.()
    try{await this.build(c)}catch(e){this.ctx=null;files=null;c.close?.().catch?.(()=>{});throw e}       // 받지 못했으면 다음에 누를 때 처음부터 다시 연다
  }
  async build(c){
    beats().then(b=>{this.beat=b},()=>{});const [p,i,o]=await bytes(),copy=x=>x instanceof ArrayBuffer?c.decodeAudioData(x.slice(0)):x;const [purr,inn,outt]=await Promise.all([copy(p),copy(i),copy(o)]);if(this.over)return
    const g=(v=0,to)=>{const n=c.createGain();n.gain.value=v;if(to)n.connect(to);return n},f=(type,hz,q=.7,to)=>{const n=c.createBiquadFilter();n.type=type;n.frequency.value=hz;n.Q.value=q;if(to)n.connect(to);return n},pan=(ref=.8)=>{const n=c.createPanner();n.panningModel='HRTF';n.distanceModel='inverse';n.refDistance=ref;n.rolloffFactor=1.5;return n}
    this.all=g(.0);const lim=c.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=14;lim.attack.value=.002;this.all.connect(lim);lim.connect(c.destination);this.all.gain.linearRampToValueAtTime(1,c.currentTime+2)
    // 골골: 멀 때는 가슴 쪽 자리에서, 기대면 머리뼈로 들리듯 가운데에서 낮게
    this.chest=pan();this.chest.connect(this.all);this.purrTone=f('lowpass',900,.6,this.chest);this.purrFar=g(0,this.purrTone)
    this.bone=g(0,f('lowpass',this.small?620:240,.8,this.all));   // 휴대폰 스피커는 아주 낮은 소리를 내지 못한다
    this.src=c.createBufferSource();this.src.buffer=purr;this.src.loop=true;const src=this.src;src.connect(this.purrFar);src.connect(this.bone);this.long=purr.duration;this.from=c.currentTime+.01;src.start(this.from)
    // 숨: 큰 짐승의 숨이라 느리게 틀고 높은 데를 덜어 낸다
    this.nose=pan(.7);this.nose.connect(this.all);this.airs={in:inn,out:outt};this.airTone=f('lowpass',1100,.5,this.nose)
    // 털 스치는 소리
    const n=c.createBuffer(1,c.sampleRate*2,c.sampleRate),x=n.getChannelData(0);let l=0;for(let k=0;k<x.length;k++){const w=Math.random()*2-1;l=l*.82+w*.18;x[k]=(w*.35+l)*.6}const hs=c.createBufferSource();hs.buffer=n;hs.loop=true;this.hush=g(0,this.all);this.hushTone=f('bandpass',1500,.55,this.hush);hs.connect(this.hushTone);hs.start();this.hs=hs
    this.heartOut=g(1,f('lowpass',150,.6,this.all));this.on=true
  }
  /** 고양이의 가슴과 코, 손님의 머리 */
  place({chest,nose,head,forward,up}){
    if(!this.on)return;const set=(n,p)=>{if(n.positionX){n.positionX.value=p[0];n.positionY.value=p[1];n.positionZ.value=p[2]}else n.setPosition(...p)};set(this.chest,chest);set(this.nose,nose);const L=this.ctx.listener
    if(L.positionX){const v=(n,x)=>{L[n].value=x};['X','Y','Z'].forEach((a,i)=>{v('position'+a,head[i]);v('forward'+a,forward[i]);v('up'+a,up[i])})}else{L.setPosition(...head);L.setOrientation(...forward,...up)}
  }
  frame(s,{stroke=0,gap=2}){
    this.gap=gap;if(!this.on)return;const t=this.ctx.currentTime,to=(p,v,k=.08)=>p.setTargetAtTime(v,t,k),lean=s.lean
    to(this.purrFar.gain,s.purr*1.55*(1-lean*.45));to(this.purrTone.frequency,mix(520,1500,clamp(1.4-gap))*(1-lean*.55));to(this.bone.gain,s.purr*lean*(this.small?2.2:1.35));to(this.hush.gain,stroke*.055*(1-lean*.4),.05);to(this.hushTone.frequency,900+stroke*1100)
  }
  event({name,v},s){
    if(!this.on)return;const c=this.ctx
    if(name==='in'||name==='out'){const b=this.airs[name],n=c.createBufferSource(),g=c.createGain();n.buffer=b;n.playbackRate.value=clamp(b.duration/v,.38,.8);const loud=(s.stage==='night'?.62:s.stage==='rest'?.40:s.stage==='dawn'?0:.16+.22*clamp(1.3-this.gap))*(name==='in'?.7:1);g.gain.value=0;g.gain.setTargetAtTime(loud,c.currentTime,.25);g.gain.setTargetAtTime(0,c.currentTime+v*.72,v*.12);n.connect(g);g.connect(this.airTone);n.start();n.stop(c.currentTime+v*1.4)}
    if(name==='beat'&&v>.05)for(const [d,k,hz] of [[0,1,58],[.30,.62,72]]){const t=c.currentTime+.02+d,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.52,t+.16);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*k*.72,t+.018);g.gain.exponentialRampToValueAtTime(.0008,t+.26);o.connect(g);g.connect(this.heartOut);o.start(t);o.stop(t+.3)}
  }
  /** 지금 귀에 닿는 골골의 굵기(0~1). 떨림이 이 값을 그대로 따른다. ahead는 떨림이 닿는 데 걸리는 시간 */
  now(ahead=0){if(!this.on)return 0;if(!this.beat)return .5;const late=this.ctx.outputLatency||this.ctx.baseLatency||0,t=this.ctx.currentTime-this.from-late+ahead;return t<0?0:this.beat[Math.floor(t%this.long*200)%this.beat.length]/255}
  /** 휴대폰의 떨림. 앞으로 울릴 골골을 켜고 끄는 길이로 바꾼다. 세기를 못 바꾸는 떨림이라 굵을수록 길게 켠다 */
  pulses(sec=.42,force=1){if(!this.on||!this.beat)return null;const out=[];for(let t=0;t<sec;t+=.04){let v=0;for(let k=0;k<4;k++)v=Math.max(v,this.now(t+k*.01+.03));const on=Math.round(clamp(v*force)*30);out.push(on<6?0:on,on<6?40:40-on)}return out.some((v,i)=>i%2===0&&v)?out:null}
  hold(yes){this.ctx?.[yes?'suspend':'resume']?.().catch?.(()=>{})}
  stop(){this.over=true;if(!this.ctx)return;const c=this.ctx;try{this.all?.gain.setTargetAtTime(0,c.currentTime,.4)}catch{/* 아직 열리지 않은 소리 */}setTimeout(()=>c.close().catch(()=>{}),1800);this.on=false}
}
