// 귀. 마이크로 들은 것에서 손뼉처럼 튀는 소리와 목소리의 가락을 가려낸다.
// 소리는 셈하는 동안만 쓰고 담아 두거나 밖으로 보내지 않는다.
const leap=v=>v>1.85&&v<2.15?2:v>.465&&v<.54?.5:1      // 한 옥타브쯤 튀었는가
const mid=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]||0}
/** 휘파람의 높이. 700Hz 위는 추리지 않고 짧게 본다. */
function whistle(x,rate){
  const n=Math.min(x.length,1024),s=x.length-n,lo=Math.floor(rate/2500),hi=Math.ceil(rate/700),v=new Float32Array(hi+2);let mean=0;for(let i=0;i<n;i++)mean+=x[s+i];mean/=n
  for(let k=lo-1;k<=hi+1;k++){let a=0,b=0;for(let i=s;i+k<s+n;i++){const p=x[i]-mean,q=x[i+k]-mean;a+=p*q;b+=p*p+q*q}v[k]=b?2*a/b:0}
  let k=0;for(let i=lo;i<=hi;i++)if(v[i]>v[i-1]&&v[i]>=v[i+1]&&v[i]>.88&&v[i]>(v[k]||0)*1.04)k=i
  if(!k)return null;const d=v[k-1]-2*v[k]+v[k+1],o=d?.5*(v[k-1]-v[k+1])/d:0;return {hz:rate/(k+o),clear:v[k]}
}
/** 목소리의 높이. 모음의 울림에 속지 않게 낮은 쪽만 남겨 견주고, 부르던 높이(near)가 있으면 그 가까이를 먼저 믿는다. free는 부르던 높이를 모른다면 믿었을 값이다. */
function tone(x,rate,near=0){
  const D=4,w=Math.round(rate/1050),n=Math.floor((Math.min(x.length,2200)-w)/D),r=rate/D,y=new Float32Array(n),s=x.length-n*D-w;let run=0,mean=0
  for(let i=0;i<w;i++)run+=x[s+i]
  for(let i=0,k=s;i<n;i++){y[i]=run/w;mean+=y[i];for(let q=0;q<D;q++,k++)run+=x[k+w]-x[k]}
  mean/=n;for(let i=0;i<n;i++)y[i]-=mean
  const lo=Math.floor(r/760),hi=Math.min(Math.floor(r/72),n-60),v=new Float32Array(hi+2)
  for(let k=lo-1;k<=hi+1;k++){let a=0,b=0;for(let i=0;i+k<n;i++){a+=y[i]*y[i+k];b+=y[i]*y[i]+y[i+k]*y[i+k]}v[k]=b?2*a/b:0}
  let top=0;for(let k=lo;k<=hi;k++)if(v[k]>v[k-1]&&v[k]>=v[k+1]&&v[k]>top)top=v[k]
  if(top<.3)return {hz:0,clear:top}
  const at=k=>{const d=v[k-1]-2*v[k]+v[k+1],o=d?.5*(v[k-1]-v[k+1])/d:0;return {hz:r/(k+o),clear:v[k]}},peak=k=>v[k]>v[k-1]&&v[k]>=v[k+1]
  if(near){let b=0,far=.36;for(let k=lo;k<=hi;k++)if(peak(k)&&v[k]>top*.78){const d=Math.abs(Math.log2(r/k/near));if(d<far){far=d;b=k}}if(b){let f=lo;while(f<b&&!(peak(f)&&v[f]>top*.94))f++;return {...at(b),free:at(f).hz}}}
  for(let k=lo;k<=hi;k++)if(peak(k)&&v[k]>top*.88)return at(k)
  return {hz:0,clear:top}
}
/** 가락의 높이(Hz)와 또렷함(0~1). 휘파람과 목소리 가운데 더 또렷한 쪽을 믿는다. */
export function pitchOf(x,rate,near=0){const high=whistle(x,rate),low=tone(x,rate,near);return high&&!(low.hz&&low.hz<620&&(low.clear>high.clear+.02||near&&near<560&&low.clear>.6))?high:low}
export class Ear{
  /** 우리 소리는 스피커를 거치고 방을 돌아 조금 늦게 온다. 방금까지 낸 소리 가운데 가장 큰 것과 견준다. */
  mine(t,own){if(!this.learn)return own;const b=this.back,was=b.reduce((m,v)=>Math.max(m,v[1]),0);if(own>was*1.15)this.rose=t;b.push([t,own,0]);while(b.length>1&&t-b[0][0]>.36)b.shift();return b.reduce((m,v)=>Math.max(m,v[1]),0)}
  /** learn이면 우리 스피커의 소리가 마이크로 얼마나 새는지 스스로 익힌다. 기기가 메아리를 지워 주지 않을 때 쓴다. */
  constructor({learn=false}={}){this.leak=.5;this.learn=learn;this.back=[];this.rose=-9;this.floor=.003;this.slow=0;this.last=-9;this.line=null;this.level=0;this.air=0;this.pop=null}
  /** 지난번 뒤로 들어온 소리를 듣고 일어난 일을 돌려준다. own은 우리가 내고 있는 소리의 크기다. */
  hear(x,rate,t,dt,own=0){
    const out=[],B=Math.round(rate*.005),n=Math.max(1,Math.min(Math.floor(x.length/B)-1,Math.round(dt*rate/B))),from=x.length-n*B
    let loud=0;own=this.mine(t,own)
    for(let k=0;k<n;k++){let e=0,h=0;const s=from+k*B;for(let i=s;i<s+B;i++){const a=x[i],d=a-x[i-1];e+=a*a;h+=d*d}
      const r=Math.sqrt(e/B),sharp=Math.sqrt(h/(e+1e-12));loud=Math.max(loud,r)
      // 갑자기 튀는 소리: 손뼉, 톡톡, 딱
      if(this.pop&&t-this.pop.t<.04)this.pop.r=Math.max(this.pop.r,r)
      if(r>Math.max(.016,this.floor*6,own*this.leak)&&r>this.slow*4.2&&sharp>.16&&t-this.last>.15){this.last=t;this.pop={t,r};out.push({type:'clap',power:Math.min(1,Math.max(.25,Math.log10(r/.016)/1.25))})}
      this.slow+=(r-this.slow)*(r>this.slow?.16:.10)
      this.floor+=(r-this.floor)*(r<this.floor?.02:.00035);this.floor=Math.max(this.floor,.0006)
    }
    this.level=loud;if(this.learn&&own>.012){this.back[this.back.length-1][2]=loud;const k=Math.max(...this.back.map(b=>b[2]))/own*1.5,down=k<this.leak;if(!down||t-this.rose>.36)this.leak=Math.min(1.6,Math.max(.08,this.leak+(k-this.leak)*(down?.03:.004)))}   // 막 커진 소리는 아직 마이크에 오지 않았으니 그때는 줄이지 않는다
    // 목소리: 높이가 또렷하게 이어지는 소리
    const gate=Math.max(.0045,this.floor*2.6,own*this.leak*1.2);let p={hz:0,clear:0};const amp=Math.min(1,loud/.12),L=this.line;if(loud>gate)p=pitchOf(x,rate,L?L.notes[L.notes.length-1][1]:0)
    if(p.hz&&p.clear>(L?.6:.72)&&t-this.last>.10){
      if(!L)this.line={t0:t,seen:t,notes:[[0,p.hz,amp]],hot:1}
      else{const was=L.notes[L.notes.length-1][1],k=leap((p.free||p.hz)/was);let hz=p.hz/leap(p.hz/was)      // 부르던 옥타브로 접는다
        // 한 옥타브 튄 값은 잘못 들은 때가 많다. 그 높이가 이어지면 정말 뛴 것이니, 뛰기 시작한 때부터 고쳐 적는다
        if(k===1)L.leap=null;else{if(L.leap?.k!==k)L.leap={k,at:t-L.t0,sec:0};if((L.leap.sec+=Math.min(dt,.05))>.13){for(const n of L.notes)if(n[0]>=L.leap.at)n[1]*=k;hz*=k;L.leap=null}}
        L.notes.push([t-L.t0,hz,amp]);L.seen=t;L.hot++}
      // 터지는 첫소리 바로 뒤에 목소리가 이어지면 손뼉이 아니라 말이다. 빛은 이미 번졌으니 손뼉 세기에서만 뺀다
      if(this.pop&&this.line.hot>=2){const late=t-this.pop.t;if(late<.42&&loud>this.pop.r*.5){out.push({type:'spoken'});this.pop=null}else if(late>=.42)this.pop=null}
      if(this.line.hot>=3)out.push({type:'sing',hz:this.line.notes[this.line.notes.length-1][1],amp})
    }else if(L&&t-L.seen>.30){
      this.line=null;const long=L.seen-L.t0;if(long>.16&&L.hot>=4)out.push({type:'voice',notes:tidyLine(L.notes),long})
    }
    if(this.line&&t-this.line.t0>7){const l=this.line;this.line=null;out.push({type:'voice',notes:tidyLine(l.notes),long:t-l.t0})}
    // 숨: 높이 없이 이어지는 바람
    this.air=!p.hz&&loud>gate*1.3&&t-this.last>.3?this.air+dt:0;if(this.air>.28){this.air=.05;out.push({type:'breath',amp})}
    return out
  }
}
/** 튄 값을 걷고 고르게 추린 가락. [시각, 높이, 크기] */
function tidyLine(notes){
  const a=notes.map((n,i)=>[n[0],mid(notes.slice(Math.max(0,i-2),i+3).map(q=>q[1])),n[2]]),out=[];let at=-1
  for(const n of a)if(n[0]-at>=.045||n===a[a.length-1]){out.push(n);at=n[0]}
  return out
}
/** 마이크를 열고, 한 장마다 불러 들을 수 있게 한다. raw면 기기의 메아리 지우기를 끈다. 켜 두면 헤드셋과 휴대폰이 통화할 때처럼 소리를 납작하게 바꾼다.
 *  이미 연 흐름(stream)이 있으면 그것을 듣는다. deaf는 막힌 마이크가 아무 소리도 주지 않은 지 오래됐다는 뜻이다. */
export async function openMic(ctx,{raw=false,stream=null}={}){
  const off=()=>stream?.getAudioTracks().forEach(t=>t.stop());if(!ctx){off();throw Error('소리를 못 여는 기기')}      // 듣지 못하면 마이크도 닫는다
  stream??=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!raw,noiseSuppression:false,autoGainControl:false}})
  let node,src;try{node=ctx.createAnalyser();node.fftSize=4096;node.smoothingTimeConstant=0;src=ctx.createMediaStreamSource(stream);src.connect(node)}catch(e){off();throw e}
  const x=new Float32Array(node.fftSize);let mute=0
  return {read(dt=0){node.getFloatTimeDomainData(x);let k=0;for(let i=0;i<x.length;i+=64)k+=Math.abs(x[i]);mute=k>0?0:mute+dt;return x},rate:ctx.sampleRate,get deaf(){return mute>1.5},stop(){off();src.disconnect()}}
}
