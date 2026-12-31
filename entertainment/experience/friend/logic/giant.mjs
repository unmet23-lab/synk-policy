// 헤드셋판의 계산: 거인의 두 마디 팔, 손님의 팔을 따라 드는 정도, 이야기의 차례. 그리기와 소리는 모른다.
import {add,sub,mul,dot,len,unit,mix,clamp} from './body.mjs'
// 모형 단위. SIZE를 곱하면 미터가 된다. 어깨와 위팔은 art/moru.py가 찍은 값이고, 아래팔은 손님을 얼굴에서 5m 떼려고 1.32배 늘렸다
export const SIZE=14,UPPER=.385,LOWER=.52,STRETCH=1.32,SHOULDER={R:[-.405,.885,.09],L:[.405,.885,.09]},NECK=[0,.93,.02]
// 어깨에서 손목 자리까지 두 마디로 접는다. 팔꿈치는 pole 쪽으로 나간다
export function reach(from,to,pole,L1=UPPER,L2=LOWER){
  const d=sub(to,from),l=Math.min(Math.max(len(d),Math.abs(L1-L2)+.02),(L1+L2)*.985),n=unit(d),p=unit(sub(pole,mul(n,dot(pole,n)))),a=(L1*L1-L2*L2+l*l)/(2*l),h=Math.sqrt(Math.max(0,L1*L1-a*a))
  return {elbow:add(add(from,n,a),p,h),hand:add(from,n,l)}
}
// 두 눈의 자리(고개에서)와 반지름. 눈마다 제 자리에서 손님을 겨눈다. 한 방향을 함께 쓰면 코앞의 손님을 볼 때 눈동자가 바깥으로 벌어진다
export const EYES={L:[.150,.050,.372],R:[-.150,.050,.372],r:.122}
export function aim(eye,look){const d=unit(sub(look,eye));return unit([d[0],d[1],Math.max(.62,d[2])])}
// 수줍은 곁눈질: 한참 마주 보다가 슬쩍 옆을 보고, 천천히 돌아온다. t는 가만히 마주 본 초, 값은 옆을 본 정도(왼쪽은 음수)
export const SHY=8.6
export function glance(t){const n=Math.floor(t/SHY),q=t-n*SHY,k=soft((q-5.4)/.4)*(1-soft((q-7.3)/1.));return (n%2?1:-1)*k}
// 팔을 드는 손님에게서는 눈을 떼지 않는다. 모루의 팔은 늦게 따라오니 손님의 손(up)을 바로 본다
export const raising=(up,arms)=>Math.max(up.L??0,up.R??0,arms.L.v,arms.R.v)>.2
// 손님이 얼굴을 보고 있나. 골짜기를 구경한 시간은 마주 본 시간으로 치지 않는다
export const facing=(eye,face,toward)=>dot(unit(sub(face,eye)),toward)>.77
// 손님의 손이 얼마나 올라갔나. 0은 내린 팔, 1은 머리 위. 키가 달라도 같게 눈높이로 잰다
export const lifted=(hand,eye)=>hand?clamp((hand[1]-eye[1]*.52)/(eye[1]*.62)):0
// 옆 기기의 거울에 선 친구의 팔이 올라간 정도. 옆으로 늘어뜨리면 0, 머리 위로 뻗으면 1
export function raised(arm,up){if(!arm||arm.vis<.35)return 0;const d=unit(sub(arm.wr,arm.sh));return clamp((Math.asin(clamp(dot(d,up),-1,1))+.95)/2.25)}
// 거인의 몸은 무거워 늦게 따라온다. 빠르기도 한도가 있다
export class Heavy{
  constructor(v=0,{pull=2.2,brake=2.6,top=.55}={}){Object.assign(this,{v,pull,brake,top,s:0})}
  step(to,dt){for(let n=Math.max(1,Math.ceil(dt/.02)),h=dt/n;n--;){this.s=clamp(this.s+((to-this.v)*this.pull-this.s*this.brake)*h,-this.top,this.top);this.v+=this.s*h}return this.v}
}
const soft=k=>{k=clamp(k);return k*k*k*(k*(k*6-15)+10)}
// 이야기: 구름 속에서 깨어나 → 친구가 눈을 뜨고 → 구름 바다가 발밑으로 내려앉고 → 팔을 따라 들고 → 정자로 데려간다.
// 손님이 가만히 있는데 손님을 옮기지 않는다. 움직이는 것은 구름이고, 자리는 구름이 눈을 덮은 사이에만 바뀐다
export const TIME={dark:2.4,wake:4.6,rise:11,hold:1.6,carry:9}
export class Tale{
  constructor(){this.reset()}
  // 헤드셋을 벗었다 다시 쓰면 다음 손님이다. 처음부터 시작한다
  reset(){Object.assign(this,{state:'dark',t:0,high:0,hold:0,top:false,moved:false,fresh:true,arms:{L:new Heavy(),R:new Heavy()},events:[]})}
  say(n){this.events.push(n)}
  take(){const e=this.events;this.events=[];return e}
  go(state){this.state=state;this.t=0;this.say(state)}
  // up: 손님의 두 손이 올라간 정도 {L,R}. 손을 못 읽은 장은 null이고, 내린 것으로 치지 않는다. lead: 거인의 팔을 움직이는 사람. 옆 기기에 친구가 서 있으면 그 친구다
  update(up,dt,lead=up){
    this.t+=dt;const s=this.state
    // 한 번 옮겨 준 뒤에는 팔을 내렸다 다시 들어야 또 옮긴다. 가는 동안 내려도 된다
    if([up.L,up.R].some(v=>v!=null&&v<.55))this.fresh=true
    if(s==='dark'&&this.t>TIME.dark)this.go('wake')
    else if(s==='wake'&&this.t>TIME.wake)this.go('rise')
    else if(s==='rise'){this.high=soft(this.t/TIME.rise);if(this.t>TIME.rise)this.go('play')}
    else if(s==='play'||s==='roof'){
      // 두 팔을 다 들고 잠깐 버티면 친구가 알아듣고 데려간다. 머리 위에서는 다시 손바닥으로
      this.hold=this.fresh&&up.L>.72&&up.R>.72?this.hold+dt:Math.max(0,this.hold-dt*2);if(this.hold>TIME.hold){this.hold=0;this.fresh=false;this.go('carry')}
    }else if(s==='carry'){
      if(this.t>4.4&&!this.moved){this.moved=true;this.top=!this.top}
      if(this.t>TIME.carry){this.moved=false;this.go(this.top?'roof':'play')}
    }
    const on=s==='dark'||s==='wake'||s==='rise'?0:1;for(const k of ['L','R']){const was=this.arms[k].v>.8;this.arms[k].step((lead[k]??0)*on,dt);if(!was&&this.arms[k].v>.8)this.say('top'+k)}
  }
  // 정자로 가는 동안 구름이 눈앞을 덮는 정도. 덮인 사이에만 자리를 옮겨 멀미가 없다
  get veil(){const {state:s,t}=this;return s==='dark'?1:s==='wake'?1-soft(t/3.2):s==='carry'?soft((t-1.2)/2.2)*(1-soft((t-5.4)/2.6)):0}
  get aboard(){return this.top}
  // 눈꺼풀. 0은 감음, 1은 뜸
  get lids(){return this.state==='dark'?0:this.state==='wake'?soft((this.t-1.4)/2):1}
}
