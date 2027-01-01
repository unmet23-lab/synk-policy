// 거울을 매끄럽게: 몸은 띄엄띄엄 읽고 화면은 카메라 속도로 흐르게 한다. 화면 도구 없이 계산만 한다.
// 카메라의 장면을 아주 잠깐 늦춰, 앞뒤로 읽은 두 자세 사이에 놓고 그린다. 앞일을 짐작하지 않으므로 얹은 것이 몸에서 밀리지 않는다.
import {unit,clamp} from './body.mjs'
const SOLE=new Set(['up','spine','right','face','headUp','n'])
// 두 몸의 사이. 길이가 1이어야 하는 방향은 다시 1로 맞춘다
export function between(a,b,k,name=''){
  if(typeof a==='number'&&typeof b==='number')return a+(b-a)*k
  if(Array.isArray(a)&&Array.isArray(b)){const v=b.map((x,i)=>between(a[i],x,k));return SOLE.has(name)?unit(v):v}
  if(a&&b&&typeof b==='object'){const o={};for(const n in b)o[n]=between(a[n],b[n],k,n);return o}
  return b
}
// 자리마다의 두 사람을 잇는다. 한쪽에만 있으면 읽은 그 장면까지만 있는 것이다
export const meet=(a,b,k)=>b.map((q,i)=>k>=1?q:k<=0?a[i]:a[i]&&q?between(a[i],q,k):a[i]??null)

// 한가한 기기는 0.1~0.35초면 된다. 꽉 찬 기기에서는 얹은 것이 몸에서 떨어져 보이는 것보다 거울이 조금 더 늦는 편이 나아 0.76초까지 늦춘다
export const LEAST=50,MOST=760
export class Flow{
  constructor(){this.reset()}
  reset(){this.reads=[];this.n=0;this.late=0;this.gap=0;this.wait=90;this.slack=0;this.when=null;this.seen=-1}
  // at: 카메라에 찍힌 때, now: 다 읽은 때
  add(at,now,data){
    const last=this.reads.at(-1);if(last&&at<=last.at)return
    const late=Math.min(1500,now-at),gap=last?Math.min(1500,at-last.at):0,k=Math.max(.12,1/++this.n)
    // 켜고 처음 읽는 몇 장은 유난히 느리다. 처음에는 빨리 배워 그 느림을 오래 끌지 않는다
    this.late+=(late-this.late)*k;if(gap)this.gap+=(gap-this.gap)*Math.max(.12,1/(this.n-1))
    // 화면에 보일 장면의 앞 자세는 남기고 그보다 오래된 것만 버린다. 읽기가 갑자기 빨라져도 앞 자세를 잃지 않는다
    this.reads.push({at,data});while(this.reads.length>2&&(this.reads[1].at<=this.seen||this.reads.length>40))this.reads.shift()
  }
  // 다음 읽기가 도착할 때까지만 늦춘다. 천천히 바꿔 화면의 빠르기가 출렁이지 않는다
  pace(now){const dt=this.when===null?0:Math.min(.2,(now-this.when)/1000);this.when=now;const need=this.late+this.gap+8,want=clamp(need,LEAST,MOST);
    // 그래도 모자라면 거울을 세우는 대신 모자란 만큼만 장면을 먼저 흘린다. 이때만 얹은 것이 조금 뒤따른다
    this.slack+=clamp(Math.max(0,need*1.1-MOST-40)-this.slack,-500*dt,500*dt);
    this.wait+=clamp(want-this.wait,-60*dt,120*dt);return this.wait}
  // 지금 보일 장면의 때. 꽉 찬 기기가 아니면 읽은 데까지만 간다
  due(now){const last=this.reads.at(-1);return last?Math.min(now-this.wait,last.at+this.slack):null}
  // 그 장면을 앞뒤로 감싼 두 읽기와 그 사이의 자리(0~1)
  at(t){
    this.seen=t;const r=this.reads;if(!r.length)return null
    let i=r.length-1;while(i>0&&r[i-1].at>=t)i--
    const b=r[i],a=r[i-1]??b;return {a:a.data,b:b.data,k:a===b?1:clamp((t-a.at)/(b.at-a.at))}
  }
}
// 카메라의 장면을 잠깐 담아 두는 고리. 자리를 돌려 쓰므로 새 그림판을 만들지 않는다
export class Reel{
  constructor(n,make){this.free=Array.from({length:n},make);this.list=[]}
  reset(){this.free.push(...this.list.map(f=>f.pic));this.list=[];this.held=null}
  // 새 장을 담을 자리. 모자라면 가장 촘촘한 데서 한 장을 솎는다. 걸린 장과 곧 보일 장이 남아 거울이 멈추지 않는다
  take(at){
    let pic=this.free.pop()
    if(!pic){const l=this.list;let i=l.length-1,least=Infinity;for(let k=1;k<l.length-1;k++){const d=l[k+1].at-l[k-1].at;if(d<least){least=d;i=k}}pic=l.splice(i,1)[0].pic}
    const f={at,pic};this.list.push(f);return f
  }
  // t에 보일 장: t를 넘지 않는 가장 새 것. 지나간 장은 자리를 돌려준다
  show(t){let i=-1;while(i+1<this.list.length&&this.list[i+1].at<=t+1)i++;if(i<0)return this.held??null;for(const f of this.list.splice(0,i))this.free.push(f.pic);return this.held=this.list[0]}
}
// 그리기가 버거운 기기에서 해상도를 낮출지 정한다. gap은 한 장을 그린 뒤 다음 차례가 오기까지 걸린 시간이다.
// 낮춰도 빨라지지 않으면 그래픽 탓이 아니므로 되돌리고 한동안 그대로 둔다
export const SHARP=[1,.75,.55]
export class Load{
  constructor(){this.reset()}
  reset(){this.level=0;this.from=null;this.trial=null;this.rest=0;this.since=0;this.hold=12000;this.sum=this.n=0}
  add(now,gap){
    if(this.from===null)this.from=now+3000
    if(now<this.from)return this.level
    this.sum+=Math.min(gap,200);this.n++
    if(now-this.from<1500||this.n<8)return this.level
    const mean=this.sum/this.n,set=l=>{this.level=l;this.since=now;this.from=now+300};this.sum=this.n=0;this.from=now
    if(this.trial!==null){const was=this.trial;this.trial=null;if(mean>was*.88){set(this.level-1);this.rest=now+30000}}
    else if(mean>30&&this.level<SHARP.length-1&&now>=this.rest){if(now-this.since<8000&&this.up)this.hold=Math.min(120000,this.hold*2);this.up=false;this.trial=mean;set(this.level+1)}
    else if(mean<19&&this.level&&now-this.since>this.hold){this.up=true;set(this.level-1)}
    return this.level
  }
}
