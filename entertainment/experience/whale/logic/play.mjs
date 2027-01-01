// 이야기. 화면도 소리도 방의 모양도 모른 채 무엇이 언제 일어나는지만 정한다.
// 불이 꺼진다 → 물방울 → 손뼉 하나에 등이, 또 하나에 눈이, 또 하나에 코앞의 얼굴이 드러난다 → 말과 손길을 주고받는다
// → 함께 엄마를 부른다 → 고요 → 마루가 비치며 거대한 어미가 발밑을 지나간다 → 내 가락이 돌아오며 벽 너머 밤바다에서 어미가 떠오른다
// → 어미가 방으로 머리를 들이밀어 나를 들여다본다 → 숨죽이면 심장이 온 방을 비춘다 → 함께 떠난다
// → 불이 켜지면 아무것도 없다 → 다시 끄면 고래가 내 가락으로 먼저 부른다.
import {clamp,mix,near,random,smooth} from './base.mjs'
import {faceAt} from './body.mjs'
import {clear,dot,far as span,quick} from './hands.mjs'
import {living} from './place.mjs'
const keys=['x','y','z','yaw','pitch','roll','hu','hs','tu','ts'],spot=['x','z','yaw','hs','ts']      // 뒤의 다섯은 서 있는 자리다
export const FILL=4.3                    // 물이 차오르는 시간
const UP=1.95,GAP=.56,WHIP=.60           // 꼬리를 드는 데 걸리는 시간, 꼬리로 칠 수 있는 가장 짧은 사이, 물낯까지 숙이는 각
/** 밀물의 높이. 마루보다 낮은 데서 시작해 안쪽 벽에서 발밑까지 천천히 훑고 들어온 뒤(1.8초) 어깨까지 차오른다. */
const LOW=-.11,SWEEP=1.8,tide=(t,top)=>{if(t<SWEEP)return mix(LOW,.10,t/SWEEP);const u=clamp((t-SWEEP)/(FILL-SWEEP)),s=(.10-LOW)/SWEEP*(FILL-SWEEP)/(top-.10);return mix(.10,top,s*(u-2*u*u+u*u*u)+u*u*(3-2*u))}
/** 짧은 한마디도 고래는 길게 늘여 부른다. */
const drawl=long=>clamp(1.3/Math.max(long,.3),1,2.2)
const unsmooth=y=>.5-Math.sin(Math.asin(1-2*y)/3)      // smooth(0,1,x)가 y인 x
const MOVE=.36                           // 마주 보던 자리에서 가장 멀리 밀리는 길이(m). 배 밑에도 이만큼은 비어 있다
const MOST=12                            // 한 번에 돌려주는 손뼉. 그보다 많으면 박수갈채로 듣는다
/** 이어 친 손뼉만 추린다. 고래가 바쁠 때 드문드문 친 것은 마지막 묶음에만 답한다. */
const burst=c=>{let i=c.length-1;while(i>0&&c[i]-c[i-1]<1.2)i--;return c.slice(i)}
/** 손뼉의 가락을 꼬리가 칠 수 있는 빠르기로 늘린다. 사이의 길고 짧음은 그대로 남는다. */
export function beatOf(claps){const g=claps.slice(1).map((t,i)=>t-claps[i]),k=g.length?Math.max(1,GAP/Math.min(...g)):1,at=[0];for(const d of g.slice(0,MOST-1))at.push(at[at.length-1]+Math.min(1.7,d*k));return at}
/** 떠날 때 되풀이하는 가락. 길게 친 손뼉은 사이를 고르게 줄인다. */
const farewell=at=>{const k=clamp(Math.max(6.6/at[at.length-1],GAP/Math.min(...at.slice(1).map((t,i)=>t-at[i]))));return at.map(t=>t*k||0)}
export const PASS=9.4                    // 어미가 발밑을 지나가는 시간
const HEART=[0,4.0,7.8,11.4,14.8],SMALL=[8.9,10.2,12.4,13.6,15.9,17.0]   // 어미의 심장과, 세 번째부터 따라 뛰는 새끼의 심장
const LONG=75                            // 새끼와 노는 가장 긴 시간
const still=/gone|pass|answer|heart/     // 숨죽이는 대목. 내 소리도 옅게만 번진다
const lasts=notes=>notes[notes.length-1][0]
export class Play{
  /** place 방에 맞춘 자리, memory 지난번에 부른 가락, hands 손이 닿는 기기인가. show를 켜 두면 저절로 흐르는 시연이라 가락을 남기지 않는다. */
  constructor({place=living,seed=4,memory=null,hands=false}={}){this.r=random(seed);this.t=0;this.memory=memory;this.hands=hands;this.show=false;this.place=place;this.home()}
  /** 방이 정해지면 자리를 바꾼다. 불이 켜져 있을 때만 부른다. */
  settle(place){this.place=place;this.snap(this.aim)}
  get poses(){return this.place.poses}
  /** 불이 켜진 방. 아무것도 없다. */
  home(){
    Object.assign(this,{at:0,stage:'lamp',cues:[],dark:0,glow:0,level:-1,known:0,open:0,mom:0,come:0,momEye:1,len:0,nears:0,pose:{...this.poses.sleep},vel:Object.fromEntries(keys.map(k=>[k,0])),aim:'sleep',
      blink:1,lid:1,wink:9,talk:0,slaps:0,duet:0,claps:[],told:{},swim:this.swim||0,flex:this.flex||0,mood:0,busy:0,rest:0,heard:0,wide:0,lob:null,whip:0,asked:false,later:null,beat:null,fill:0,hide:1,away:false,go_:0,dive:0,sink:0,base:0,tone:0,loud:0,lift:0,voice:0,line:'',sung:undefined,song:null,wet:this.wet||0,lastSing:-9,dripAt:0,
      pass:0,deep:0,pulse:0,soon:false,own:false,eared:-9,clapped:-9,sight:false,small:0,first:0,noise:-9,felt:-9,pets:0,stirred:0,gaze:null,hand:{gap:9,face:9,t:-9},cheek:{t:-9},cozy:0,push:[0,0,0],part:null,palm:0,sway:0,ease:0,coming:false,hug:false})
  }
  cue(type,o={}){this.cues.push({type,...o})}
  say(id){if(this.line===id)return;this.line=id;this.cue('text',{id})}
  go(stage){this.stage=stage;this.at=0;this.told={}}
  once(k,t){if(this.at<t||this.told[k])return false;return this.told[k]=true}
  /** 불을 끈다. */
  off(){if(this.stage!=='lamp')return;this.cue('click');this.dark=1;this.wet=0;this.go('wait');this.say('')}
  /** 귀가 열리면 물이 차오른다. */
  begin(){if(this.stage!=='wait')return;this.level=LOW;this.fill=0;this.hide=1;this.away=!!this.memory;this.go('hush');this.cue('night');this.cue('fill',{sec:FILL});if(this.memory)this.snap('sleep')}
  /** 들은 것과 닿은 것. at은 소리가 난 자리, other는 곁에 있는 다른 사람의 손뼉, seen은 귀가 아니라 눈이나 손가락으로 안 손뼉이다. */
  hear(e){
    const s=this.stage;if(s==='lamp'||s==='wait')return
    if(e.type==='touch'){this.touch(e);return}
    if(e.type==='spoken'){this.claps=this.claps.filter(t=>t!==this.eared);return}   // 방금 귀로 들은 것은 손뼉이 아니라 말의 첫소리였다
    if(e.type==='clap'){if(this.t-this.clapped<(e.other||!!e.seen===this.sight?.15:.3))return;this.clapped=this.t;this.sight=!!e.seen}   // 한 번 친 것을 손가락과 귀가 함께 알아도 하나다. 곁에 있는 사람의 것은 이미 가려서 온다
    const p=e.power??e.amp??.5,calm=still.test(s)?.42:1,at=e.at||this.place.mine
    if(e.type==='clap'||e.type==='sing'&&p>.12||e.type==='voice')this.noise=this.t
    if(e.type==='clap'){this.cue('ring',{at,power:(1.7+1.5*p)*calm,mine:!e.other,kind:'clap'});if(e.other)this.gaze={at,t:this.t}}   // 곁에 있는 사람이 치면 고래도 그쪽을 돌아본다
    else if(e.type==='sing'){const k=Math.log2(e.hz);this.base=this.base?this.base+(k-this.base)*.03:k;this.tone=clamp((k-this.base)*1.9,-1,1);this.loud=clamp(p*1.3);this.singing=this.t   // 부르는 동안 고래의 몸이 내 높낮이를 따라 움직인다
      if(this.t-this.lastSing>=.24){this.lastSing=this.t;this.cue('ring',{at,power:(.55+1.0*p)*calm,mine:true,kind:'sing',hz:e.hz})}}
    else if(e.type==='breath')this.cue('ring',{at,power:(.45+.5*p)*calm,mine:true,kind:'breath'})
    else if(e.type==='stir'){this.stirred+=e.dt||.03;this.gaze={at,t:this.t}}
    // 첫 셋은 무슨 소리든, 물을 젓는 손이든 받는다. 한 번 울린 고리가 고래를 지나갈 틈을 두고 다음으로 넘어간다.
    const hit=e.type==='clap'||e.type==='voice'||e.type==='sing'&&this.t-this.heard>=1.1||this.stirred>1.3
    if(s==='hush'&&hit){if(this.fill>=FILL){if(this.memory&&!this.told.recall)this.soon=true;else this.wake()}return}
    if(s==='seen'&&hit&&this.at>1.0){this.rouse();return}
    if(s==='awake'&&hit&&this.at>1.2){this.meetFace();return}
    if(s==='friend'&&this.at<LONG){
      if(e.type==='clap'){this.claps.push(this.t);this.wide=.5;if(!e.seen)this.eared=this.t}
      if(e.type==='sing'&&!this.busy){this.aim='listen';this.listening=this.t}
      if(e.type==='voice'){if(this.busy)this.later=e;else this.answer(e)}   // 부르거나 꼬리를 치는 중에 들은 말은 기억했다가 마저 대답한다
    }
    if(s==='call'&&this.at>5.6&&e.type==='voice'&&e.long>.4){this.own=true;this.send(e.notes)}
    if(s==='meet'&&this.come>.4){if(e.type==='voice'&&!this.busy){const k=drawl(e.long);this.nears++;this.busy=1.1+e.long*1.7*k;this.told.whisper=true;if(!this.own){this.song=e.notes;this.own=true}this.cue('hum',{notes:e.notes,who:'mom',hush:true,wait:.6,slow:k})}}   // 코앞의 어미는 속삭이듯 따라 부른다
    else if(s==='meet'&&e.type==='voice'&&!this.busy){this.song=e.notes;this.own=true;this.duet++;this.busy=1.2+e.long*3.2;this.cue('hum',{notes:e.notes,wait:.35});this.cue('hum',{notes:e.notes,who:'mom',wait:1.1+e.long*.5})}
  }
  /** 손이 살갗에 닿았다. 새끼는 머리를 기대고, 어미는 낮게 울린다. */
  touch({who='calf',at=null}={}){
    const fresh=this.t-this.felt>1.4;this.felt=this.t;this.gaze=null
    if(fresh){this.pets++;this.cue('felt',{who,at})}
    if(who==='calf'&&this.stage==='friend'&&!this.busy&&!this.lob){if(fresh){this.mood=Math.min(1,this.mood+.25);this.cue('hum',{notes:purr,soft:true,purr:true,wait:.25})}if(this.line==='pet')this.say('')}
    if(who==='mom'){if(fresh)this.hug=true;if(this.line==='reach')this.say('')}      // 울리는 것은 하던 노래를 마친 다음이다
  }
  /** 어미에게 내민 손. gap은 손과 살갗 사이, face는 내 눈과 살갗 사이, at은 손끝의 자리다. 몸 가까이 둔 손은 내민 손이 아니다. 여럿이면 가장 가까운 손에 맞춘다. */
  offer(gap,face,at=null){const h=this.hand,now=h.t===this.t;if(face-gap>=.26&&!(now&&h.gap<=gap))this.hand={gap,face,at,was:now?h.was:this.t-h.t<.11?h.at:null,t:this.t}}
  /** 어미는 내민 손을 보고 천천히 마저 다가와 손바닥에서 멎고, 밀면 민 만큼 바로 물러난다. 손을 거두면 조금 있다 제자리로 돌아간다. */
  lean(dt){
    const h=this.hand,live=this.t-h.t<.6&&this.come>.97,{in:a,near:b}=this.place.mom,long=b&&Math.hypot(b.x-a.x,b.z-a.z)||1.2,at=()=>smooth(0,1,this.palm)*long,was=at()      // 손까지 마저 다가올 수 있는 길이와, 그 가운데 지금 다가온 만큼
    let want=live?clamp(h.gap/.45):this.t-h.t>1.8?-.5:0;if(live&&h.face<.55)want=Math.min(want,(h.face-.55)*8)
    this.coming=live&&want>.12&&this.palm<1                       // 손에 닿기 전에 심장 이야기로 넘어가지 않는다
    this.sway=near(this.sway,want*.34,want>0?1.7:5,dt);const p=this.palm+this.sway*dt;this.palm=clamp(p);if(p!==this.palm)this.sway=0
    const deep=live?at()-was-h.gap:0;if(deep>0){this.sway=Math.min(this.sway,0);this.palm=unsmooth(clamp((at()-Math.min(deep,quick(h.at&&h.was?span(h.at,h.was):0,dt)))/long))}
    const step=at()-was;h.gap-=step;h.face-=step;h.was=h.at;      // 손 추적은 잠깐씩 끊긴다. 그동안은 내가 다가간 만큼 손과의 사이를 줄여 셈한다
    this.ease=near(this.ease,this.t-this.felt<.5&&this.palm>.1?.5:0,1.5,dt)
  }
  face(pose){const [x,z]=faceAt(pose,{size:this.place.size});return [x,pose.y,z]}
  /** 새끼에게 내민 손이나 살갗에 닿은 손. gap은 손과 살갗 사이, out은 그 자리의 살갗이 향한 쪽 [x,y,z]이다. 모르면 나를 보고 있다고 본다. at은 손끝의 자리다.
   *  서 있는 데(0)와 다가올 수 있는 끝(1) 사이에서 뺨이 손에 닿을 자리를 셈해 두고, 손마다 살갗이 넘지 말아야 할 면과 앞 장에서 움직인 길이를 적어 둔다. */
  lure(gap,out=null,at=null){
    const [a,b,c]=[this.poses.friend,this.poses.nuzzle,this.pose].map(p=>this.face(p)),l=Math.hypot(c[0],c[2])||1,n=out||[-c[0]/l,0,-c[2]/l]
    const h=this.cheek.t===this.t?this.cheek:this.cheek={to:1/0,hands:[],was:this.t-this.cheek.t<.11?this.cheek.hands:[],now:true,t:this.t};h.hands.push([n,dot(n,c)+gap,at,at?Math.min(...h.was.map(w=>span(at,w[2]))):0])
    const x=b[0]-a[0],z=b[2]-a[2],d=Math.max(.12,Math.hypot(x,z));if((n[0]*x+n[2]*z)/d>.3)h.to=Math.min(h.to,((c[0]-a[0])*x+(c[2]-a[2])*z)/(d*d)+(gap-.01)/d)      // 머리 위나 옆구리, 등에 둔 손에는 얼굴을 내밀어도 닿지 않으니, 어디까지 다가올지 정하지 않는다
  }
  /** 손에 맞춰 서는 중인가. 내민 손이 있으면 듣고 대답하는 동안에도 선 자리는 손이 정하고, 몸짓만 바뀐다. */
  get atHand(){return /^(friend|nuzzle)$/.test(this.aim)||this.t-this.cheek.t<.6&&/^(listen|sing)$/.test(this.aim)}
  /** 지금 자세로 설 자리. 손에 맞춰 서는 동안에는 friend와 nuzzle 사이 어디쯤이다. */
  get seat(){const P=this.poses,g=P[this.aim];if(!this.atHand)return g;const s={...g};for(const k of spot)s[k]=mix(P.friend[k],P.nuzzle[k],this.cozy);return s}
  /** 새끼도 내민 손을 보고 다가온다. 뺨이 손에 닿으면 멎고, 밀면 그만큼 물러난다. 화면으로 쓰다듬을 때는 끝까지 온다. */
  snuggle(dt,held){
    const h=this.cheek,live=this.t-h.t<.6&&this.t-this.clapped>1.2&&this.atHand
    const to=live&&h.to<1/0?clamp(h.to):live||held&&!this.place.glass?this.cozy:held?1:0,v=dt*(live?to>this.cozy?1.5:2.4:held?2.7:.54);this.cozy+=clamp(to-this.cozy,-v,v)
  }
  /** 살갗은 손끝에서 밀려난다. 어느 대목에서든, 어느 쪽에서 밀든 민 쪽으로 비켜서고, 손을 거두면 천천히 제자리로 돌아온다. */
  give(dt){
    const h=this.cheek,p=this.push,[a,s,c]=[this.poses.friend,this.seat,this.pose].map(p=>this.face(p)),gone=c.map((v,i)=>v-s[i]),live=this.t-h.t<.6
    /** v만큼 비켜서는 길을, 마주 보던 자리에서 MOVE까지로 줄인다. done은 벌써 비켜서 있는 만큼이다 */
    const within=(v,done)=>{const l=Math.hypot(...v)||1e-9,u=v.map(x=>x/l),most=MOVE+Math.max(0,dot(u,a)-dot(u,s))-dot(u,done);return [u,clamp(l,0,Math.max(0,most))]}
    const [u,far]=live?within(clear(s,h.hands,.01),[0,0,0]):[p,0],to=u.map(x=>x*far),e=Math.hypot(...to.map((v,i)=>v-p[i])),v=dt*(far>Math.hypot(...p)?1.1:.35),k=e>v?v/e:1;to.forEach((t,i)=>{p[i]+=(t-p[i])*k})
    // 물에 뜬 몸은 늦게 따라온다. 살갗이 손끝을 넘어온 만큼은 기다리지 않고, 손이 움직인 길이만큼은 그 장에 바로 비켜선다. 없던 손이 몸속에서 나타나거나 손의 자리가 튀면 천천히 비켜선다
    if(live&&h.now){const [w,deep]=within(clear(c,h.hands,0),gone),go=Math.min(deep,Math.max(...h.hands.map(k=>quick(k[3],dt))));h.now=false;['x','y','z'].forEach((a,i)=>{this.pose[a]+=w[i]*go})}
  }
  // 어둠 속에서 고래가 드러나는 세 걸음. 손님의 소리로도, 기다리다 지친 고래의 소리로도 넘어간다.
  wake(){this.heard=this.t;this.stirred=0;this.say('');this.away=false;if(this.memory&&this.told.recall){this.snap('close');this.pose.y-=1.15;this.vel.y=.8;this.hide=0;this.known=.9;this.cue('slosh',{gain:.9});this.go('close')}else this.go('seen')}
  rouse(){this.heard=this.t;this.stirred=0;if(this.aim==='sleep')this.snap('awake');this.say('');this.go('awake')}
  meetFace(){this.heard=this.t;this.stirred=0;this.say('');this.snap('close');this.go('close')}
  /** 캄캄한 사이에 이미 다른 자리에 가 있다. */
  snap(name){for(const k of keys){this.pose[k]=this.poses[name][k];this.vel[k]=0}this.aim=name;this.blink=this.lid=this.poses[name].blink}
  answer(e){const k=this.slow=drawl(e.long);this.talk++;this.song=e.notes;this.own=true;this.busy=.35+e.long*1.25*k+.7;this.sung=.40;this.aim='sing';this.mood=Math.min(1,this.mood+.34);this.say('')}
  /** 가락대로 꼬리로 물을 친다. */
  tail(at,o={}){this.beat=at;this.lob={n:at.length,at,i:0,t:0,...o};this.aim='lob';this.cue('slosh',{gain:.6});this.busy=UP+at[at.length-1]+2.5;this.mood=Math.min(1,this.mood+.2);this.slaps++}
  /** 손뼉 친 가락 그대로 꼬리로 물을 친다. 꼬리를 들었다 내리치고, 다 치면 돌아보며 묻는다. */
  lobtail(dt){
    const l=this.lob,end=UP+l.at[l.n-1];let w=0;l.t+=dt
    for(let i=0;i<l.n;i++){const u=l.t-UP-l.at[i];w=Math.max(w,u<0?clamp(1+u/.24)**2.2:(1-clamp(u/.42))**2)}   // 내리칠 때는 점점 빠르게, 들 때는 천천히
    this.whip=-WHIP*w;while(l.i<l.n&&l.t>=UP+l.at[l.i])this.cue('slap',{i:l.i++,last:l.i===l.n,far:!!l.bye})
    if(l.bye){if(l.t>end+1.0){this.lob=null;this.whip=0;this.aim='gone'}return}
    if(!l.back&&l.t>end+.6){l.back=true;this.aim='friend';this.cue('slosh',{gain:.5})}
    if(l.t>end+1.9){this.lob=null;this.whip=0;this.wide=.4;this.asked=true;this.cue('hum',{notes:chirp,soft:true})}   // 「응?」 하고 묻고, 또 치는지 잠깐 기다린다
  }
  /** 내 가락을 아기 고래가 이어받아 벽 너머로 함께 부른다. */
  send(notes){this.song=notes;this.say('');this.cue('hum',{notes,both:true});this.len=lasts(notes)*1.22+1.1;this.go('gone')}
  step(dt){
    this.t+=dt;this.at+=dt;const s=this.stage,top=this.place.level
    if(s!=='lamp'&&s!=='wait'){if(this.fill<FILL){this.fill=Math.min(FILL,this.fill+dt);this.level=tide(this.fill,top);this.glow=.55*smooth(0,1.2,this.fill)*(1-smooth(2.6,FILL,this.fill))}else if(!this.away)this.hide=near(this.hide,0,1.15,dt)}   // 물이 다 차면 그 밑에서 무언가 천천히 떠오른다
    const on=this.t-(this.singing??-9)<.22;this.lift=near(this.lift,on?this.tone:0,on?5:1.6,dt);this.voice=near(this.voice,on?this.loud:0,on?7:1.8,dt);this.stirred=Math.max(0,this.stirred-dt*.25)
    this.pulse=near(this.pulse,0,1.9,dt);this.small=near(this.small,0,3.2,dt);if(this.gaze&&this.t-this.gaze.t>1.8)this.gaze=null
    if(s==='lamp'){this.wet=near(this.wet,0,.10,dt);if(this.after&&this.once('say',1.5))this.say('memory')}
    if(s==='hush'){
      if(this.memory){ // 지난번 그 가락으로 고래가 먼저 부른다
        if(this.once('call',FILL+.5)){this.cue('hum',{notes:this.memory,who:'gone'});this.told.recall=true}   // 두 번째 밤에는 벽 너머 먼 데서 내 가락이 먼저 들려온다
        if(this.once('call2',FILL+9))this.cue('hum',{notes:this.memory,who:'gone'});if(this.once('w3',FILL+5.5))this.say('back')
        this.known=near(this.known,.35,.6,dt);if(this.at>FILL+(this.soon?2.4:19))this.wake()     // 인사보다 먼저 들린 손뼉은 인사 뒤에 받는다
      }else{
        if(this.once('a',FILL+.5))this.drip(0);if(this.once('b',FILL+2.5))this.drip(1)
        if(this.once('w1',FILL+1.0))this.say('light');if(this.once('w2',FILL+4.0))this.say('clap')
        if(this.at>FILL+7&&this.at-this.dripAt>5.2){this.dripAt=this.at;this.drip(this.r()<.5?2:0)}
        if(this.once('snore',FILL+19.5))this.cue('puff',{soft:true});if(this.at>FILL+20)this.wake()      // 아무 소리가 없으면 자던 고래가 숨을 뿜어 제 등을 드러낸다
      }
    }
    if(s==='seen'){
      this.known=near(this.known,.55,1.2,dt)
      if(this.once('breathe',1.1))this.cue('puff',{soft:true})
      if(this.once('move',1.8)){this.aim='awake';this.blink=1;this.cue('slosh',{gain:.45})}
      if(this.once('w',3.2))this.say('again')
      if(this.at<9)this.dripAt=this.at;else if(this.at-this.dripAt>6){this.dripAt=this.at;this.drip(2)}
      if(this.at>15)this.rouse()
    }
    if(s==='awake'){
      this.known=near(this.known,.8,1.2,dt)
      if(this.once('huh',.75))this.cue('hum',{notes:chirp,soft:true})
      if(this.once('move',1.7)){this.aim='dive';this.cue('slosh',{gain:.7})}
      if(this.once('move2',2.7)){this.aim='close';this.cue('slosh',{gain:.8})}
      if(this.once('w',4.0))this.say('once')
      if(this.once('peek',9))this.drip(2);if(this.at>14)this.meetFace()
    }
    if(s==='close'){
      this.known=near(this.known,1,2,dt)
      if(this.once('blow',1.35))this.cue('puff',{near:true})
      if(this.once('hello',3.2)){this.cue('hum',{notes:hello});this.wide=0}
      this.glow=near(this.glow,.62*smooth(2.4,4.8,this.at),3,dt)
      if(this.once('back',4.0))this.aim='friend'
      if(this.at>5.4){this.go('friend');this.say('talk')}
    }
    if(s==='friend')this.friend(dt)
    if(s==='call'){
      this.glow=near(this.glow,.42,.7,dt)
      if(this.once('turn',.8)){this.aim='away';this.cue('slosh',{gain:.6})}
      if(this.once('alone',2.6)){this.cue('hum',{notes:plea,thin:true});this.say('mom')}   // 혼자 불러 본다. 작아서 벽을 넘지 못한다
      if(this.once('w',5.8)){this.say('call');this.wide=.4}
      if(this.at>24)this.send(this.song||hello)                            // 오래 말이 없으면 아까 배운 가락으로 부른다
    }
    if(s==='gone'){
      this.glow=near(this.glow,this.at<this.len?.62:0,this.at<this.len?2.5:1.5,dt)
      if(this.once('turn',this.len*.7))this.aim='still'
      if(this.at>this.len+2.4)this.go('pass')
    }
    if(s==='pass'){ // 벽을 보고 기다리는데, 대답은 발밑에서 온다
      if(this.once('rumble',0))this.cue('beneath',{sec:PASS})
      this.pass=clamp((this.at-.5)/(PASS-1.1));this.deep=smooth(.25,1.9,this.at)*(1-smooth(PASS-1.5,PASS-.1,this.at));this.glow=near(this.glow,.16,.8,dt)
      if(this.at>PASS){this.pass=this.deep=0;this.go('answer')}
    }
    if(s==='answer'){
      if(this.once('far',0))this.cue('hum',{notes:this.song,who:'far'})
      this.open=smooth(1.3,5.6,this.at);this.mom=smooth(4.2,9.6,this.at)
      this.glow=near(this.glow,.34*smooth(2.6,6,this.at),1.5,dt)
      if(this.once('surge',2.7))this.cue('surge')
      if(this.once('heave',5.2))this.cue('heave')
      if(this.once('blow',9.0))this.cue('puff',{who:'mom'})
      this.momEye=1-smooth(10.0,11.0,this.at)
      if(this.once('sing',11.3)){this.cue('hum',{notes:this.song,who:'mom'});this.aim='join'}
      if(this.at>12.8)this.go('meet')
    }
    if(s==='meet'){
      if(this.once('len',0))this.len=lasts(this.song)
      const t1=this.len*2.35+2.9,t2=t1+6.2                                 // 둘이 다 부르고 나면 어미가 다가온다
      this.open=this.mom=1;this.come=smooth(t1,t2,this.at);this.glow=near(this.glow,.46-.12*this.come,.6,dt);if(this.busy)this.busy=Math.max(0,this.busy-dt)
      this.lean(dt);this.momEye=Math.max(this.ease,smooth(t2+.9,t2+1.5,this.at)*(1-smooth(t2+1.75,t2+2.7,this.at)))   // 나를 보고 천천히 한 번 눈을 감았다 뜨고, 손이 닿아 있는 동안은 지그시 감는다
      if(this.once('hi',Math.max(.2,this.len*1.25-.6))){this.cue('hum',{notes:this.song});this.aim='join'}
      if(this.once('turn',t1-3.4))this.aim='turn'
      if(this.once('hump',t1-2.0))this.aim='hump'
      if(this.once('fluke',t1-1.0)){this.aim='fluke';this.cue('slosh',{gain:.5})}
      if(this.once('under',t1+.55)){this.aim='under';this.cue('slosh',{gain:.8})}
      if(this.once('push',t1+1.0))this.cue('push')
      if(this.hands&&this.once('reach',t2+3.0)&&this.t-this.felt>4&&this.t-this.hand.t>1)this.say('reach')      // 벌써 내민 손에는 말하지 않는다
      if(this.once('whisper',t2+(this.hands?9.0:5.2))){this.cue('hum',{notes:this.song,who:'mom',hush:true});this.busy=this.len*1.7+.6}   // 말이 없으면 먼저 나직이 부른다
      if(this.hug&&!this.busy&&this.come>.7){this.hug=false;if(this.t-this.felt<1){this.busy=2.6;this.told.whisper=true;this.cue('hum',{notes:purr,who:'mom',hush:true,wait:.3,slow:1.3})}}   // 손이 닿으면 온몸으로 낮게 울린다
      if(!this.busy&&!this.coming&&this.at>t2+(this.hands?11.5:7.2)||this.at>t2+32)this.go('heart')
    }
    if(s==='heart'){ // 숨죽이면 심장 소리가 들리고, 한 번 뛸 때마다 온 방과 바다가 밝아진다
      this.open=this.mom=this.come=1;this.lean(dt);this.glow=near(this.glow,.07+.5*this.pulse,this.pulse>.2?5:1.1,dt);this.momEye=near(this.momEye,this.first?.42*(1-this.pulse):.1,1.2,dt)
      if(this.once('still',.3))this.say('still')
      if(!this.first){if(this.at>2.8&&this.t-this.noise>2.1||this.at>9)this.first=this.at}
      else{
        const n=this.at-this.first;if(this.once('hush',this.first+1.2))this.say('')
        for(const [i,t] of HEART.entries())if(n>=t&&!this.told['b'+i]){this.told['b'+i]=true;const v=[.72,.86,1,1,1][i];this.pulse=v;this.cue('beat',{v,i,who:'mom'})}
        for(const [i,t] of SMALL.entries())if(n>=t&&!this.told['s'+i]){this.told['s'+i]=true;this.small=1;this.cue('beat',{v:.5,i,who:'calf'})}
        if(n>HEART[HEART.length-1]+4.6)this.go('leave')
      }
    }
    if(s==='leave'){
      this.come=1-smooth(.9,4.8,this.at);this.palm=near(this.palm,0,1.1,dt);this.momEye=near(this.momEye,0,2,dt)
      if(this.once('blow',.15))this.cue('puff',{who:'mom',near:true})      // 큰 숨이 천장에 부딪혀 방을 덮고, 걷히면 어미는 벽 너머에 있다
      if(this.once('go',1.5))this.aim='beside'
      if(this.once('bye',3.9))this.cue('hum',{notes:hello})
      if(this.once('off',5.9)){this.aim='off';this.cue('heave',{soft:true})}
      this.go_=smooth(5.6,12.2,this.at);this.dive=smooth(10.8,13.4,this.at);this.sink=smooth(14.0,16.0,this.at);this.glow=near(this.glow,this.at<8?.42:.22,.45,dt)
      if(this.once('last',7.6))this.cue('hum',{notes:this.song,who:'far'})
      if(this.once('up',11.9))this.cue('fluke')                             // 어미가 먼바다에서 거대한 꼬리를 세운다
      const beat=this.part??=farewell(this.beat||[0,.9,1.46])
      if(this.once('wave',13.9)){this.lob={n:beat.length,at:beat,i:0,t:0,bye:true};this.aim='bye'}   // 새끼가 따라 들고, 아까 배운 손뼉의 가락으로 인사한다
      if(this.once('down',14.1))this.cue('slide')
      if(this.lob)this.lobtail(dt);const end=13.9+UP+beat[beat.length-1]
      if(this.once('last2',end+.6))this.cue('hum',{notes:this.song,who:'gone'})
      if(this.at>end+3.1){const song=this.own&&!this.show?this.song:null;this.home();if(song)this.memory=song;this.after=!!this.memory&&!this.show;this.wet=1;this.cue('click');this.cue('day');if(this.after)this.cue('keep',{song:this.memory})}
    }
    // 눈: 가끔 깜박이고, 놀라면 크게 뜬다
    this.wide=near(this.wide,0,1.6,dt);this.wink-=dt;if(this.wink<0)this.wink=2.6+this.r()*3.6
    const P=this.poses,want=P[this.aim].blink,lid=this.wink<.22&&want<.5?1:0
    this.lid=near(this.lid,want-this.wide*.3,want>.5?1.6:5,dt);this.blink=Math.max(this.lid,lid?Math.sin(Math.PI*(1-this.wink/.22)):-1)
    // 몸: 물에 뜬 것처럼 늦게 따라온다
    if(s!=='friend')this.cozy=near(this.cozy,0,2,dt);this.give(dt);const goal=this.seat,w=goal.rate*1.9,[x,y,z]=this.push,off={x,y,z};let sp=0
    for(const k of keys){const to=goal[k]+(off[k]||0),b=k==='y'?Math.sin(this.t*1.05)*.012+.07*this.lift:k==='hs'?Math.sin(this.t*.43)*.05:k==='ts'?Math.sin(this.t*.77)*.10:k==='roll'?Math.sin(this.t*.6)*.02+.09*this.voice*Math.sin(this.t*2.4):k==='pitch'?.17*this.lift:k==='hu'?.16*this.lift:0
      const a=(to+b-this.pose[k])*w*w-2*w*this.vel[k];this.vel[k]+=a*dt;this.pose[k]+=this.vel[k]*dt;if(k==='x'||k==='z')sp+=this.vel[k]**2}
    this.speed=Math.sqrt(sp);this.swim+=dt*(.75+this.speed*3.2+(this.busy?1.1:0));this.flex+=dt*(.55+this.speed*1.4+this.mood*.6)
    return this
  }
  friend(dt){
    this.known=1;this.glow=near(this.glow,.62+.22*this.mood,1.2,dt);if(this.lob)this.lobtail(dt)
    if(this.busy){this.busy-=dt;if(this.sung!==undefined&&(this.sung-=dt)<=0){this.sung=undefined;this.cue('hum',{notes:this.song,slow:this.slow})}
      if(this.busy<=0){this.busy=0;const play=this.talk>=2&&!this.told.roll&&!this.later;this.aim=play?'roll':'friend';this.rest=this.later?.25:play||this.asked?3.2:.4;this.asked=false;if(play){this.told.roll=true;this.cue('puff',{})}}}
    else if(this.rest>0){this.rest-=dt;if(this.rest<=0)this.aim='friend'}
    else if(this.aim==='listen'&&this.t-this.listening>1.2)this.aim='friend'
    const idle=()=>!this.busy&&!(this.rest>0),held=this.t-this.felt<.4
    if(held&&!this.busy&&!/listen|roll/.test(this.aim))this.aim='nuzzle';else if(this.aim==='nuzzle'&&this.t-this.felt>1.0)this.aim='friend'      // 손을 떼면 잠깐 더 기대 있다가 돌아간다
    this.snuggle(dt,held)
    if(this.later&&idle()){const e=this.later;this.later=null;this.answer(e)}
    // 손뼉은 센 만큼 꼬리로 물을 쳐서 돌려준다
    if(this.claps.length&&this.t-this.claps[this.claps.length-1]>.95&&this.t-this.lastSing>.45&&!this.busy){const at=beatOf(burst(this.claps).slice(-MOST));this.claps=[];this.tail(at)}
    if(!this.told.w&&this.talk===0&&this.at>9){this.told.w=true;this.say('long')}
    if(this.hands&&!this.told.p&&this.talk>=1&&!this.pets&&idle()){this.told.p=true;this.say('pet')}
    if(!this.told.c&&this.talk>=2&&!this.slaps&&idle()&&(!this.hands||this.pets||this.at>24)){this.told.c=true;this.say('claps')}
    // 말도 손뼉도 없으면 새끼가 먼저 부르고, 꼬리로 먼저 장난을 건다
    if(this.talk===0&&!this.slaps&&idle()&&this.at>18&&!this.told.self){this.told.self=true;this.say('');this.song=hello;this.busy=3.2;this.aim='sing';this.cue('hum',{notes:hello,wait:.3})}
    if(this.talk===0&&!this.slaps&&idle()&&this.told.self&&this.at>25)this.tail([0,.9,1.46])
    // 충분히 친해지면 벽 너머를 돌아본다. 곁에서 말소리가 끊이지 않거나 손이 줄곧 닿아 있어도 언젠가는 넘어간다
    const long=this.at>LONG;if(long){this.later=null;this.claps=[]}
    const met=this.talk>=2&&(this.slaps>0||this.at>32)||this.talk>0&&this.at>46||this.told.self&&this.slaps>0&&this.at>38||long
    if(met&&idle()&&(!held&&!this.claps.length&&!this.later&&(long||this.t-this.lastSing>1.6)||this.at>LONG+20)){this.say('');this.go('call')}
  }
  drip(i){const d=this.place.drops[i];this.cue('drop',{at:{x:d[0]+(this.r()-.5)*.25,y:Math.max(this.level,0),z:d[1]+(this.r()-.5)*.2}})}
  take(){const c=this.cues;this.cues=[];return c}
}
// 고래가 먼저 내는 소리 넷: 「응?」 하고 묻는 소리, 「안녕」 하는 소리, 혼자 엄마를 부르는 소리, 만져 주면 목 안에서 울리는 소리. [초, 높이, 크기]
const chirp=[[0,230,.3],[.08,250,.7],[.18,300,.8],[.30,390,.7],[.38,430,.25]]
const hello=[[0,240,.2],[.15,250,.8],[.45,262,.9],[.75,250,.8],[.95,300,.8],[1.2,372,.9],[1.6,392,.8],[2.0,370,.5],[2.3,330,.15]]
const plea=[[0,300,.2],[.2,340,.6],[.6,372,.7],[1.0,352,.6],[1.5,300,.4],[1.8,280,.1]]
const purr=[[0,196,.2],[.2,208,.6],[.6,214,.7],[1.0,203,.5],[1.4,188,.15]]
/** 사람 대신 노는 손님. 헤드셋 없이 이야기가 저절로 흐를 때, 영상을 뜰 때, 시험할 때 쓴다. */
const tune=[[0,220,.5],[.32,262,.7],[.80,330,.8],[1.25,294,.7],[1.65,262,.5],[1.9,247,.2]],low=tune.map(([t,h,a])=>[t*.8,h*.75,a*.6])
export class Guest{
  constructor(play){this.p=play;this.next=0;this.did={};this.song=null}
  step(dt){
    const p=this.p,out=[],s=p.stage,did=k=>this.did[k]?false:this.did[k]=true
    if(s!==this.was){this.was=s;this.did={}}
    if(this.song){const q=this.song;q.t+=dt;const end=lasts(q.n);if(q.t<=end){let i=0;while(i<q.n.length-2&&q.n[i+1][0]<q.t)i++;const [a,b]=[q.n[i],q.n[i+1]],u=clamp((q.t-a[0])/(b[0]-a[0]));out.push({type:'sing',hz:mix(a[1],b[1],u),amp:mix(a[2],b[2],u)})}else{out.push({type:'voice',long:end,notes:q.n});this.song=null}return out}
    const sing=n=>{this.song={n,t:0}},clap=(power=.8)=>out.push({type:'clap',power})
    if(s==='hush'&&p.at>FILL+(p.memory?6.4:5.4)&&did('a'))p.memory?sing(tune):clap()
    if(s==='seen'&&p.at>4.3&&did('a'))clap();if(s==='awake'&&p.at>5.0&&did('a'))clap()
    if(s==='friend'&&!p.busy&&!(p.rest>0)){if(p.at>1.6&&did('a'))sing(tune);else if(p.talk===1&&p.at>8.5&&did('b'))sing(low);else if(p.hands&&p.line==='pet'&&did('p'))this.pet=2.6;else if(p.talk>=2&&p.told.c&&did('c'))this.next=p.t+1.3
      if(this.next&&p.t>=this.next){clap();this.left=(this.left??3)-1;this.next=this.left>0?p.t+(this.left===2?.62:.40):0;if(!this.next)this.left=undefined}}
    if(s==='meet'&&p.line==='reach'&&did('r'))this.pet=2.4
    if(this.pet>0&&(this.pet-=dt)<1.4)out.push({type:'touch',who:s==='meet'?'mom':'calf'})      // 잠깐 망설이다 손을 뻗는다
    if(s==='call'&&p.at>7.4&&did('a'))sing(tune)
    return out
  }
}
