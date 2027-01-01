// 이야기의 흐름. 시계가 아니라 손님의 손과 머리가 끌고 간다. 화면도 소리도 모르는 셈만 있어 시험으로 끝까지 돌려 볼 수 있다.
// 휴대폰은 걸어 들어갈 수 없으니 품 대신 가슴이다: sleep → gaze → rest(가슴에 얹은 동안) → night → dawn → over
// 단계: sleep(자고 있다) → open(꼬리를 들어 품을 내준다) → wrap(감싼다) → gaze(천천히 눈을 맞춘다) → night(숨소리만 남는다) → dawn(빛이 돌아온다) → over
import {clamp,mix,near,random,smooth} from './base.mjs'
export const SLOW=9.2,WAKE=4.8              // 숨 한 번의 길이(초). 처음과 가장 느려졌을 때
const IN=.42                                 // 들숨의 몫. 날숨이 길다
export const lung=p=>{p=((p%1)+1)%1;return p<IN?smooth(0,IN,p):1-smooth(IN,1,p)}
export class Story{
  constructor({seed=3,pace=1,lap=true}={}){
    Object.assign(this,{stage:'sleep',st:0,t:0,phase:.45,period:WAKE,calm:0,dark:0,wantDark:0,lift:0,wrap:0,lid:0,purr:.3,heart:0,strokes:0,run:0,slow:0,touch:0,lean:0,sway:0,here:1,print:0,veil:0,breath:0,sigh:0,room:0,cover:0,events:[]})
    this.pace=pace;this.lap=lap;this.rested=0;this.g=random(seed);this.ear=[{at:2.2,k:0},{at:5.5,k:0}];this.ears=[0,0];this.nod=0;this.flick=3;this.beatAt=0;this.seen=0;this.shy=0;this.follow=0;this.idle=0
  }
  say(name,v){this.events.push({name,v})}
  go(stage){this.stage=stage;this.st=0;this.say(stage)}
  leave(){this.here=0;this.print=1;this.veil=1;this.go('dawn')}
  /** gap: 머리에서 털까지(미터), hands: [{on, move(이번 칸에 털 위로 움직인 미터), speed}], still: 머리가 가만한가, rush: 머리의 빠르기, out: 날숨의 세기(가슴에 얹은 휴대폰이 내려가는 동안), chest: 휴대폰이 가슴에 얹힌 정도 */
  step(dt,{gap=3,hands=[],rush=0,out=0,chest=0}={}){
    this.events.length=0;if(this.stage==='over')return this
    this.t+=dt;this.st+=dt
    const on=hands.some(h=>h.on),move=hands.reduce((s,h)=>s+(h.on?h.move:0),0),speed=hands.reduce((s,h)=>Math.max(s,h.on?h.speed:0),0),early=this.stage==='sleep'||this.stage==='open'||this.stage==='wrap'
    this.touch=near(this.touch,on?1:0,on?9:2.5,dt);this.lean=near(this.lean,gap<.30&&rush<.5?1:0,1.6,dt)
    if(on&&!this.seen){this.seen=1;this.say('touch');this.ear[0].at=this.t+.15}
    // 쓰다듬기 한 번: 털 위를 서른다섯 센티미터쯤 지난 손
    this.run+=move;if(!on)this.run=Math.max(0,this.run-dt*.12)
    this.slow=near(this.slow,on&&move>0?clamp(1.25-speed/.75):this.slow,1.2,dt)
    if(this.run>.36){this.run=0;this.strokes++;const v=.055+.05*this.slow;this.calm=clamp(this.calm+v*this.pace);this.say('stroke',this.strokes)}
    // 쓰다듬지 않아도, 다가가지 않고 어디에서 바라보기만 해도 천천히 흐른다
    if(early){this.idle=rush<.25?this.idle+dt:0;this.calm=clamp(this.calm+dt*this.pace*(this.lean*.012+(this.idle>4?this.lap?.006:.012:0)+(on?.004:0)))}
    // 숨. 손이 느려지면 고양이의 숨도 느려진다. 한 번에 한 할까지만 바꿔 손님이 따라올 수 있게 한다
    const was=this.phase%1,k=out>.25&&was>IN&&was<.98?-.10:out>.25&&was>IN*.7&&was<=IN?.25:0   // 손님이 숨을 내쉬는 동안은 고양이도 조금 더 길게 내쉰다
    this.phase+=dt/this.period*(1+k);const now=this.phase%1
    if(now<was){const want=mix(WAKE,SLOW,clamp(this.calm*.85+this.slow*.15*Math.min(1,this.strokes)));this.period=clamp(want,this.period*.91,this.period*1.1);this.say('in',this.period*IN)}
    if(was<IN&&now>=IN)this.say('out',this.period*(1-IN))
    this.breath=lung(this.phase);this.sigh=lung(this.phase-.075)
    // 골골. 다가갈수록 커지고, 날숨에 조금 더 굵다
    const rest=this.stage==='rest';if(rest&&chest>=1)this.rested+=dt
    const close=1-smooth(.15,2.4,gap),deep=.82+.18*(1-this.breath);this.purr=near(this.purr,(this.stage==='night'?mix(.75,.0,smooth(1,8,this.st)):this.stage==='dawn'?0:rest?mix(.55,1,chest):mix(.16,.78,close)+.22*this.touch)*deep,2,dt)
    // 귀와 고개
    if(this.t>this.flick&&this.stage!=='night'){this.flick=this.t+5+7*this.g();this.ear[this.g()<.5?0:1].at=this.t}
    this.ear.forEach((e,i)=>{const x=this.t-e.at;this.ears[i]=x>0&&x<.55?Math.sin(x/.55*Math.PI*3)*Math.exp(-x*5)*.30*(i?1:-1):0})
    this.nod=near(this.nod,this.stage==='gaze'?1:this.stage==='wrap'?.35:on?.18:0,.8,dt)
    this.sway=near(this.sway,(this.stage==='open'?.22:this.stage==='sleep'?.10:.05)*Math.sin(this.t*.9)*Math.max(0,Math.sin(this.t*.23)),2,dt)
    // 심장은 머리를 기댔을 때만 들린다
    this.heart=near(this.heart,this.lean*(this.stage==='dawn'?0:1),1.5,dt)
    if(this.lean>.4&&this.stage!=='dawn'){this.beatAt-=dt;if(this.beatAt<=0){this.beatAt=mix(1.12,1.42,this.calm);this.say('beat',this.heart)}}
    // 단계
    const s=this.stage
    if(s==='sleep'&&this.calm>(this.lap?.24:.42))this.go(this.lap?'open':'gaze')
    if(!this.lap&&this.seen&&chest>=1&&(s==='sleep'||s==='gaze'&&this.st<14)){this.lid=0;this.go('rest')}
    if(this.lap&&s!=='sleep'&&this.lift<1&&s!=='night'&&s!=='dawn')this.lift=Math.min(1,this.lift+dt/6.5)
    if(s==='open'){this.stay=(this.stay||0)+(rush<.35?gap<1.3?dt:dt*.4:0);  // 앉지 않고 서서 보아도, 한 걸음 물러나도 이야기는 이어진다
      if(this.lift>=1&&(this.lean>.55&&this.st>8||this.stay>14))this.go('wrap')}
    if(s==='wrap'){this.wrap=Math.min(1,this.wrap+dt/8);this.calm=clamp(this.calm+dt*.012);if(this.wrap>=1&&this.st>13)this.go('gaze')}
    if(s==='gaze'){ // 고양이가 천천히 눈을 떴다가 천천히 감는다. 고양이에게는 믿는다는 인사다
      this.lid=.92*smooth(1.2,4.2,this.st)*(1-.38*smooth(5.6,6.5,this.st)+.38*smooth(6.9,8,this.st))*(1-smooth(9,12.2,this.st));this.calm=clamp(this.calm+dt*.02);if(this.st>15)this.go(this.lap?'night':'rest')}
    if(s==='rest'){ // 가슴에 얹은 동안 골골이 몸으로 건너간다. 들어 올리면 방의 빛이 돌아온다
      this.calm=clamp(this.calm+dt*.03);this.veil=this.rested>5?1:Math.max(near(this.veil,0,1.5,dt),smooth(.2,1,chest));if(this.rested>75||this.rested<=5&&this.st>45+this.rested*20)this.go('night');else if(this.rested>5&&chest<.4)this.leave()}
    if(s==='night'){this.calm=1;this.veil=Math.max(this.rested>5?1:0,chest,smooth(18,24,this.st));if(this.st>24.6&&(this.lap?this.cover>.97||this.st>60:chest<.4||this.st>100)||this.rested>5&&chest<.4)this.leave()}
    if(s==='dawn'){this.veil=1-smooth(.4,4,this.st);this.print=1-smooth(4,12.5,this.st)      // 누웠던 자리의 온기는 방의 빛이 다 돌아오기 전에 식는다
     ;if(this.st>20)this.go('over')}
    // 방의 불. 쓰다듬을 때마다 한 칸씩 내려간다
    this.wantDark=this.stage==='over'?0:s==='dawn'?1-smooth(1.5,14,this.st):s==='night'||s==='rest'?1:s==='gaze'?.86:Math.min(.80,this.calm*.86);this.dark=near(this.dark,this.wantDark,s==='dawn'?3:.8,dt)
    // 갑자기 크게 움직이면 발밑이 보이게 불을 돌려준다
    this.shy=near(this.shy,rush>1.1?1:0,rush>1.1?6:.35,dt);this.room=this.dark*(1-.75*this.shy);this.cover=this.veil*(1-this.shy)
    return this
  }
}
