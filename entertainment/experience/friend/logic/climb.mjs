// 놀이 규칙. 친구의 팔이 길이고, 톡 누르면 뛴다. 그리기와 소리는 모른다.
import {add,sub,mul,dot,len,unit,mix,clamp,onArm} from './body.mjs'
export const RULE={
  size:.112,          // 몽글 키(m)
  pace:.30,           // 평평한 팔에서 걷는 빠르기(m/s)
  steep:.62,          // 이보다 가파르면(사인값) 미끄러진다. 약 38도
  shy:1.1,            // 물에 닿으면 물러나 이만큼 망설인다(s)
  hop:1.05,g:4.2,     // 제자리 뛰기의 첫 빠르기와 중력. 작은 몸이라 실제보다 천천히 떨어진다
  stream:[.40,.47],   // 소매의 폭포가 흐르는 자리
  leap:.78,           // 정자와 어깨, 건너편 팔까지 날아가는 시간(s)
  reach:.13,          // 손바닥이 받아 주는 거리
  land:.60,           // 정자에서 건너가 내려앉는 팔의 자리
  touch:.34,hand:.42  // 옆 사람의 손끝이 이만큼 가까우면 건너간다(m), 건너가는 시간(s)
}
const other={L:'R',R:'L'}
// 보는 사람 쪽, 그리고 정자 마루에서 몽글이 서는 자리
const near=(p,up)=>unit(add(mul(p,-1),up,dot(p,up)))
export const deck=b=>add(add(b.crown,unit(add(b.headUp,b.up,.35)),.039),near(b.crown,b.up),.045)
export class Climb{
  constructor(side='R',who=0){this.side=side;this.who=who;this.events=[];this.trips=0;this.sleep()}
  say(name,p){this.events.push({name,p:p??this.p})}
  take(){const e=this.events;this.events=[];return e}
  sleep(){Object.assign(this,{state:'sleep',u:0,t:0,h:0,vh:0,v:0,air:false,dir:1,shy:0})}
  wake(){if(this.state==='sleep'){this.state='arm';this.t=0;this.fresh=true;this.say('wake')}}
  // 가는 쪽으로 팔이 얼마나 오르막인가(-1~1)
  // 손목의 꺾임 하나로 갈리지 않게 앞쪽 한 뼘을 함께 본다
  slope(b,u=this.u){const a=b.arms[this.side],x=clamp(u-.04),y=clamp(u+.36*this.dir+(this.dir<0?0:.02));const p=onArm(a,Math.min(x,y)).c,q=onArm(a,Math.max(x,y)).c;return dot(unit(sub(q,p)),b.up)*this.dir}
  // 길이 열렸나: 다음에 누르면 뛸 수 있나
  open(b){
    if(this.state==='shoulder')return true
    // 손이 화면 밖으로 잘렸으면 팔꿈치까지만 보고 가린다
    if(this.state==='head'){const a=b.arms[other[this.side]],lift=p=>dot(sub(p,b.at[this.side==='R'?11:12]),b.up);return a.vis>.4?lift(a.tip)>-.16:a.elbow>.4&&lift(onArm(a,.6).c)>-.08}
    return false
  }
  // 폭포 앞이고, 지금 빠르기로 뛰면 물 너머에 내려앉는 자리
  wet(b){
    if(this.state!=='arm'||this.air||this.dry||this.v<=0&&!(this.shy>0)||this.slope(b)>=RULE.steep)return false
    const [w0,w1]=RULE.stream,far=Math.max(this.v,this.kick(b))*1.7*2*RULE.hop/RULE.g/b.arms[this.side].length*.85
    return this.dir>0?this.u<w0&&this.u+far>w0:this.u>w1&&this.u-far<w1
  }
  // 서 있다가 뛰어도 앞으로 나가는 힘. 오르막이 가파르면 줄어든다
  kick(b){return RULE.pace*(1-.45*clamp(this.slope(b)/RULE.steep))}
  tap(b){
    if(!b)return false
    if(this.state==='sleep'){this.wake();return true}
    if(this.state==='arm'&&!this.air){this.vh=RULE.hop;this.air=true;this.shy=0;if(this.slope(b)<RULE.steep)this.v=Math.max(this.v,this.kick(b));this.say('hop');return true}
    if(this.state==='shoulder'){this.fly(this.p,()=>null,'head');return true}
    if(this.state==='head'){
      if(!this.open(b)){this.say('ask');return false}
      const s=other[this.side];this.fly(this.p,null,'cross');this.aim=mul(onArm(b.arms[s],Math.min(.92,Math.max(RULE.land,(this.low?.[s]??0)+.1))).p,1);return true
    }
    return false
  }
  fly(from,_,to){Object.assign(this,{state:'leap',from:mul(from,1),to,t:0,air:true});this.say('leap')}
  cross(next){Object.assign(this,{state:'bridge',from:mul(this.p,1),aim:next.b.arms[next.to].tip,t:0,air:true});this.say('leap')}
  drop(v){Object.assign(this,{state:'fall',vel:v,t:0,air:true});this.say('fall')}
  // 옆 사람의 손끝이 닿을 만큼 가까이 있나
  near(next){return !!next&&next.gap<RULE.touch&&next.from===this.side&&next.b.arms[next.to].vis>.35&&this.low[this.side]<.05}
  // low: 팔마다 화면에 보이기 시작하는 자리(0 손끝). 화면 밖의 팔은 길이 아니다
  // next: 나란히 선 옆 사람 {b,who,from,to,gap}. from은 지금 사람의 손, to는 옆 사람의 손
  update(b,dt,low={L:0,R:0},next=null){
    this.t+=dt
    if(!b)return
    this.low=low;const up=b.up,[w0,w1]=RULE.stream,start=s=>low[s]>w0-.12?Math.max(low[s],w1+.03):low[s]
    if(this.state==='sleep'&&low[this.side]>low[other[this.side]]+.15)this.side=other[this.side]
    let from=start(this.side);this.dry=from>w0||b.arms[this.side].vis<=.35
    if(this.state==='sleep'||this.state==='arm'){
      // 화면 밖으로 잘린 자리에 있으면 보이는 데까지 올라온다. 자고 있거나 갓 돌아왔으면 거기서 시작한다
      if(this.u<from)this.u=this.state==='sleep'||this.fresh?from:Math.min(from,this.u+1.6*dt)
      this.fresh=false
      const a=b.arms[this.side],s=this.slope(b),L=a.length
      if(this.state==='arm'){
        this.shy=Math.max(0,(this.shy??0)-dt)
        const k=s/RULE.steep,want=this.shy>0&&k<=1?(this.shy>RULE.shy-.22?-.42:0):k>1?-RULE.pace*2.6*Math.min(1.4,k*k-.55):RULE.pace*(1-.8*Math.max(0,k))*(1+.35*Math.max(0,-k))
        const grip=this.air?.5:8;this.v+=(want-this.v)*Math.min(1,dt*grip)
        const was=this.u;this.u=clamp(this.u+this.dir*this.v*(this.air?1.7:1)*dt/L,Math.min(from,this.u))
        this.slide=this.v<-.03&&!this.air
        // 폭포에 뛰지 않고 들어서면 물에 밀려 내려간다
        const into=this.dir>0?w0:w1
        if(!this.air&&!this.dry&&this.v>0&&(was-into)*(this.u-into)<=0&&was!==this.u){this.v=-.42;this.u=into-this.dir*.02;this.shy=RULE.shy;this.say('splash')}
        if(this.air){this.vh-=RULE.g*dt;this.h+=this.vh*dt;if(this.h<=0){this.h=0;this.air=false;this.say('land')}}
        this.hang=this.u<=from+.004&&this.dir>0&&s>RULE.steep
      }
      const q=onArm(a,this.u);this.p=add(q.p,q.n,this.h);this.n=q.n;this.way=mul(q.dir,this.dir)
      if(this.state==='arm'&&!this.air){
        // 팔이 거의 다 화면 밖이면 보이지 않는 데서 저 혼자 도착한 것으로 치지 않는다
        const shown=low[this.side]<=.8
        if(this.dir>0&&this.u>=.985&&shown){this.state='shoulder';this.t=0;this.say('shoulder')}
        if(this.dir<0&&this.u<=from+.015&&this.near(next))this.cross(next)
        else if(this.dir<0&&this.u<=from+.015&&shown){this.state='summit';this.t=0;this.trips++;this.say('summit')}
      }
    }else if(this.state==='shoulder'){
      const q=onArm(b.arms[this.side],.985);this.p=q.p;this.n=mix(q.n,up,.6);this.way=mul(b.right,this.side==='R'?1:-1)
    }else if(this.state==='head'){
      this.p=deck(b);this.n=b.headUp;this.way=mul(b.right,this.side==='R'?1:-1)
      const o=this.open(b);if(o&&!this.was)this.say('open');this.was=o
    }else if(this.state==='bridge'){
      // 손끝에서 손끝으로 폴짝. 그사이 손이 멀어지면 떨어진다
      const k=Math.min(1,this.t/RULE.hand),seen=next?.b.arms[next.to].vis>.35,end=next?next.b.arms[next.to].tip:this.aim;this.aim=end;this.blind=seen?0:(this.blind??0)+dt
      this.p=add(mix(this.from,end,k),up,.09*4*k*(1-k));this.n=up;this.way=unit(sub(end,this.from))
      if(k>=1){
        // 한두 장 못 읽은 것은 봐준다. 손을 정말 감췄으면 받을 데가 없다
        if(next&&this.blind<.12&&next.gap<RULE.touch*1.5){this.who=next.who;this.side=next.to;Object.assign(this,{state:'arm',dir:1,u:0,h:0,vh:0,v:RULE.pace*.5,air:false,t:0,fresh:true});this.n=next.b.arms[next.to].line[0].n;this.say('bridge')}
        else this.drop(mul(sub(end,this.from),.5))
      }
    }else if(this.state==='leap'){
      const k=Math.min(1,this.t/RULE.leap),s=other[this.side]
      // 정자 앞으로 돌아 처마 아래로 드나든다. 곧장 뛰면 지붕을 뚫는다
      const head=this.to==='head',end=head?deck(b):this.aim,rise=dot(sub(end,this.from),up),turn=add(add(mix(this.from,end,head?.35:.5),up,head?rise*.65+.04:.30),near(end,up),head?.24:.20)
      this.p=mix(mix(this.from,turn,k),mix(turn,end,k),k);this.n=up;this.way=unit(sub(end,this.from))
      if(k>=1){
        if(this.to==='head'){Object.assign(this,{state:'head',t:0,air:false,was:false});this.say('head')}
        else{
          // 내려앉을 때 팔이 그 자리에 있어야 한다. 팔이 조금 움직였으면 가장 가까운 자리에 붙는다
          const a=b.arms[s];let best=9,u=RULE.land
          for(let i=0;i<=20;i++){const q=onArm(a,.3+.65*i/20),d=len(sub(q.p,this.p));if(d<best){best=d;u=.3+.65*i/20}}
          if(best<RULE.reach&&a.elbow>.4){this.side=s;Object.assign(this,{state:'arm',dir:-1,u,h:0,vh:0,v:RULE.pace*.4,air:false,t:0});this.say('across')}
          else this.drop(mul(sub(end,this.from),.5/RULE.leap))
        }
      }
    }else if(this.state==='fall'){
      this.vel=add(this.vel,up,-RULE.g*.62*dt);this.p=add(this.p,this.vel,dt);this.n=up
      for(const s of ['L','R']){
        const a=b.arms[s]
        if(a.vis>.4&&len(sub(a.palm,this.p))<RULE.reach){this.side=s;Object.assign(this,{state:'arm',dir:1,u:0,h:0,vh:0,v:0,air:false,t:0,fresh:true});this.p=a.tip;this.say('caught');return}
      }
      if(dot(this.p,up)<b.floor+.12){this.state='lost';this.t=0;this.say('cloud')}
    }else if(this.state==='lost'){
      if(this.t>1.3){const s=this.side;this.sleep();this.side=s;this.p=onArm(b.arms[s],from).p;this.n=up;this.wake();this.fresh=true}
    }else if(this.state==='summit'){
      const q=onArm(b.arms[this.side],from+.01);this.p=q.p;this.n=mix(q.n,up,.7);this.way=mul(b.face,1)
      // 기다리는 동안 옆 사람이 손끝을 대면 건너간다
      if(this.t>.5&&this.near(next))this.cross(next)
      else if(this.t>4.5)Object.assign(this,{state:'arm',dir:1,u:from+.01,t:0,v:0})
    }
  }
}
