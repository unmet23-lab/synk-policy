// 헤드셋 없이 보는 화면에서 손님 노릇을 하는 몸. 걸어가 앉아 쓰다듬고, 품에 들어가 기댄다. 좌표는 고양이를 가운데 둔 미터(앞이 +z)다.
import {along,clamp,mix,near,smooth} from './base.mjs'
const norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
// 쓰다듬는 길: 모형 좌표의 시작과 끝. 살갗까지 밀어 붙이는 것은 play가 한다
export const PATHS=[
  {from:[-.10,.50,.26],to:[.20,.55,.12],sec:3.0},{from:[-.12,.48,.27],to:[.26,.53,.10],sec:3.3},
  {from:[-.05,.40,.30],to:[.38,.40,.20],sec:3.6},{from:[-.20,.46,.26],to:[-.02,.44,.24],sec:3.4},
  {from:[-.13,.40,.30],to:[.00,.38,.26],sec:4.2},{from:[-.16,.33,.36],to:[-.03,.36,.30],sec:4.8},
]
export class Pilot{
  constructor({start=[-.30,1.30,4.10],seat=[.56,.80,.84],face=[.30,.84,1.50]}={}){this.start=start;this.face=face;this.seat=seat;this.head=[...start];this.look=[-.3,1.15,.2];this.hand={on:false,at:[.3,.9,3],want:null};this.n=0;this.wait=0;this.k=0;this.t=0;this.walk=0;this.down=0;this.in=0;this.back=0;this.tall=0}      // tall: 세로로 긴 화면이면 1. 좁은 폭에 두 눈이 다 들도록 더 물러난다
  step(dt,story){
    this.t+=dt;const s=story.stage,t=this.t
    // 들어서서 잠깐 바라보고, 걸어와 앞에 앉는다
    this.walk=smooth(2.6,8.4,t);this.down=smooth(7.6,10.8,t);this.in=near(this.in,s==='open'&&story.lift>.8||s==='wrap'||s==='gaze'||s==='night'?1:s==='dawn'?.0:0,.62,dt)
    this.back=near(this.back,s==='gaze'&&story.st<12.6?1:0,.9,dt)      // 고양이가 돌아보면 몸을 조금 물려 얼굴을 마주하고, 눈을 감으면 다시 품에 기대 심장을 듣는다
    const stand=[mix(mix(this.start[0],-.10,this.walk),.34,this.down),mix(mix(this.start[1],1.5,smooth(.3,2.4,t)),1.16,this.down)+Math.abs(Math.sin(t*4.1))*.018*this.walk*(1-this.walk)*4,mix(mix(this.start[2],2.15,this.walk),1.62,this.down)],bob=Math.sin(t*1.3)*.006
    this.head=stand.map((v,i)=>mix(v,mix(this.seat[i],mix(this.face[i],[.10,.90,2.35][i],this.tall),smooth(0,1,this.back)),smooth(0,1,this.in))+(i===1?bob+story.breath*.012*this.in:0))
    let look=[mix(mix(-.30,-.05,this.walk),.10,this.down),mix(1.15,.60,smooth(1.2,5,t)),.25]
    if(s==='open'&&this.in<.3)look=[-.75,.35,1.0]                                         // 꼬리가 들리는 것을 본다
    if(s==='open'&&this.in>=.3||s==='wrap'){const u=s==='wrap'?story.st:0;look=u<1.2?[-.45,.62,.70]:u<10?along([[-1.1,.35,1.25],[-.75,.15,1.95],[.30,.16,1.95],[.62,.30,1.62],[.25,.40,1.2]],clamp((u-1.2)/7.6)):[-.50,.60,.76]}
    if(s==='gaze')look=[mix(-.42,-.50,this.tall),.70,.55]
    if(s==='night')look=[-.40,.60,.70]
    if(s==='dawn'){const u=smooth(3,8,story.st);look=[mix(-.3,.1,u),mix(.62,.0,u),mix(.55,.2,u)]}
    this.look=this.look.map((v,i)=>near(v,look[i],s==='wrap'?1.5:1.2,dt))
    // 손
    const h=this.hand,busy=s==='sleep'||s==='open'&&(story.lift<.12||this.in>.85)||s==='wrap'&&story.st>10.5||s==='gaze'&&story.st>12.2||s==='night'&&story.st<9
    h.on=false
    if(t>11.2&&busy){
      if(!this.path){this.wait-=dt;if(this.wait<=0){this.path=PATHS[this.n++%PATHS.length];if(this.in>.5)this.path=PATHS[4+this.n%2];this.k=0}}
      if(this.path){const p=this.path;this.k+=dt;const u=clamp((this.k-.7)/p.sec),e=smooth(0,1,u);h.on=this.k>.55&&u<1;h.want=p.from.map((v,i)=>mix(v,p.to[i],e));h.dir=norm(p.to.map((v,i)=>v-p.from[i]));h.lift=this.k<.7?1-smooth(0,.62,this.k):smooth(0,.5,this.k-.7-p.sec);if(this.k>.7+p.sec+.55){this.path=null;this.wait=.35+(this.n%3)*.25}}
      h.show=1
    }else{this.path=null;h.show=0}
    return this
  }
}
