// 고래를 만나는 3분. 시간과 몸짓만 받아 물높이, 벽, 고래, 심장을 정한다. 화면과 소리는 이 값만 따른다.
import {clamp,ease,mix,near,smooth,track} from './base.mjs'

export const beat=8            // 심장은 여덟 박자에 한 번 뛴다
export const times={call:4,film:8,knee:44,cross:62,full:76,shade:80,open:84,come:85,meet:110,stay:33,hold:26,roof:11,leave:17,drain:17,rest:8}
const dry=-.03

/** 물이 차오르는 높이. 발목, 무릎, 눈높이를 정한 때에 지난다. */
export function risingAt(t,eye,ceiling){
  return track([[times.film,dry],[times.film+8,.012],[times.film+18,.10],[times.knee,.48],[times.cross-5,eye-.13],[times.cross,eye],[times.cross+4,eye+.13],[times.full,Math.max(ceiling,eye+.3)+.35]])(t)
}
/** 물이 빠지는 높이. 0에서 1까지. */
export function drainingAt(k,eye,ceiling){
  const top=Math.max(ceiling,eye+.3)+.35
  return track([[0,top],[.34,eye+.1],[.42,eye-.1],[.82,.06],[1,dry]])(k)
}
export const reelTime=9
/** 홈페이지에서 도는 되풀이. 끝과 처음의 값이 같다. */
export function reelAt(at,eye=1.5,ceiling=2.4){
  const t=((at%reelTime)+reelTime)%reelTime,top=ceiling+.35
  const level=track([[1.0,dry],[1.35,.05],[2.35,eye],[3.0,top],[6.3,top],[7.15,eye],[7.95,.02],[8.15,dry]])(t)
  return {t,stage:'reel',level,wave:.026*smooth(.8,1.5,t)*(1-smooth(7.7,8.2,t)),
    shade:smooth(2.0,2.7,t)*(1-smooth(3.0,4.2,t)*.8)*(1-smooth(7.0,7.9,t)),open:smooth(2.45,3.5,t)*(1-smooth(7.2,7.9,t)),roof:smooth(4.4,5.6,t)*(1-smooth(6.2,6.9,t)),
    come:ease(clamp((t-1.6)/4.1)),gone:smooth(6.0,8.0,t)*.16,sink:1.5*smooth(5.9,7.3,t)**1.3,drift:clamp(t-4.4,0,2)*.05,
    blink:pulse(t,5.35,.36,.10,.42),beat:Math.max(heart(t-4.7),0),wet:smooth(6.8,7.5,t)*(1-smooth(8.1,8.95,t)),wetLeft:1-smooth(8.05,8.95,t),fish:smooth(1.3,2.6,t),over:false}
}
/** 감았다 뜨기: 감는 데, 머무는 데, 뜨는 데 걸리는 시간 */
export function pulse(t,at,down,hold,up){
  const a=t-at
  if(a<=0||a>=down+hold+up)return 0
  return a<down?smooth(0,down,a):a<down+hold?1:1-smooth(0,up,a-down-hold)
}
/** 심장 한 번. 쿵, 그리고 조금 작은 쿵. */
export function heart(a){return a<0?0:Math.exp(-a*5.2)*(1-Math.exp(-a*60))+(a>.42?.62*Math.exp(-(a-.42)*4.6)*(1-Math.exp(-(a-.42)*60)):0)}

export class Story {
  constructor({eye=1.5,ceiling=2.4}={}){
    this.eye=clamp(eye,.7,2.1);this.ceiling=clamp(ceiling,2,5)
    this.t=0;this.stage='room';this.age=0;this.come=0;this.gone=0;this.drift=0;this.speed=0
    this.still=0;this.blinkAt=-99;this.beatAt=-99;this.nextBeat=Infinity;this.held=0;this.touched=false
    this.level=dry;this.roof=0;this.open=0;this.under=false;this.events=[]
  }
  go(stage){this.stage=stage;this.age=0;this.events.push(stage)}
  say(name,v){this.events.push(v===undefined?name:{name,v})}
  /** head: 지금 눈높이, hand: 뻗은 손이 있는가(0~1), calm: 몸이 멈춰 있는가, touch: 손이 살갗에 닿았는가 */
  step(dt,{hand=0,calm=false,touch=false,head=this.eye}={}){
    this.events=[];dt=clamp(dt,0,.1);this.t+=dt;this.age+=dt
    const t=this.t,passed=at=>t>=at&&t-dt<at
    if(['room','rise','sea'].includes(this.stage)){
      this.level=risingAt(t,this.eye,this.ceiling)
      if(passed(times.call))this.say('call')
      if(passed(times.film))this.go('rise')
      if(passed(times.film+15))this.say('peek')
      if(passed(times.full))this.go('sea')
      this.open=smooth(times.open,times.open+9,t)
      if(passed(times.shade))this.say('shade')
      if(t>=times.come){this.go('come');this.nextBeat=t+5}
    }
    const met=this.stage==='meet'||this.stage==='roof'
    if(this.stage==='come'||met){
      this.open=smooth(times.open,times.open+9,t)
      // 손을 뻗으면 그 자리에 멈춘다.
      const want=1-.97*smooth(.25,.8,hand)*smooth(.42,.6,this.come)   // 멀리 있을 때는 손을 들고 있어도 온다
      this.speed=near(this.speed,want,hand>.3?1.6:.7,dt)
      if(this.stage==='come'){
        this.come=clamp(this.come+dt*this.speed/(times.meet-times.come))
        if(this.come>=1)this.go('meet')
        // 손을 들고만 있어도 끝은 온다.
        if(this.age>times.meet-times.come+times.hold){this.come=clamp(this.come+dt*.06)}
      }else this.drift=Math.min(.2,this.drift+dt*this.speed*.007)   // 눈이 좁은 화면 밖으로 흘러가지 않게 천천히
      if(hand>.5&&met)this.held+=dt
      this.still=calm?this.still+dt:Math.max(0,this.still-dt*3)
      if(this.come>.72&&this.still>3.2&&t-this.blinkAt>11){this.blinkAt=t;this.still=0;this.say('blink')}
      if(this.stage==='meet'&&this.age>times.stay+Math.min(times.hold,this.held*.7))this.go('roof')
      if(this.stage==='roof'){
        this.roof=smooth(0,times.roof*.8,this.age)
        if(this.age>times.roof+5)this.go('leave')
      }
    }
    if(this.stage==='leave'){
      this.gone=ease(this.age/times.leave)
      if(this.age>times.leave*.72)this.roof=near(this.roof,0,.5,dt)
      if(this.age>=times.leave){this.nextBeat=Infinity;this.go('drain')}
    }
    if(this.stage==='drain'){
      this.level=drainingAt(clamp(this.age/times.drain),this.eye,this.ceiling)
      this.open=1-smooth(.30,.62,this.age/times.drain);this.roof=near(this.roof,0,1,dt)
      if(this.age>=times.drain)this.go('rest')
    }
    if(this.stage==='rest'&&this.age>=times.rest)this.go('end')
    if(t>=this.nextBeat){this.beatAt=t;this.nextBeat+=beat;this.say('beat',this.strength())}
    const under=this.level>head+(this.under?-.015:.0)      // 앉거나 일어서도 진짜 눈높이에서 잠긴다
    if(under!==this.under){this.under=under;this.say(under?'under':'air')}
    if(touch&&!this.touched)this.say('touch')
    this.touched=touch
    return this.state()
  }
  strength(){return clamp(.35+.65*this.come-.5*this.gone)}
  state(){
    const t=this.t,a=this.age,s=this.stage,draining=s==='drain'||s==='rest'||s==='end'
    return {t,stage:s,level:this.level,pace:this.speed,wave:.03*smooth(.0,.35,this.level),
      shade:smooth(times.shade,times.open+3,t)*(1-.75*smooth(.25,.8,this.come))*(draining?smooth(0,.6,this.open):1),open:this.open,roof:this.roof,
      come:ease(this.come),gone:this.gone,sink:0,drift:this.drift,blink:pulse(t,this.blinkAt,1.5,.45,1.9),beat:heart(t-this.beatAt)*this.strength(),
      wet:draining?1:0,wetLeft:s==='rest'?1-.35*smooth(0,times.rest,a):s==='end'?mix(.65,0,smooth(0,14,a)):1,
      fish:s==='room'?0:s==='rest'||s==='end'?0:1,over:s==='end'}
  }
}
