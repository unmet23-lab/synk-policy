// 서울행 객석과 내 팬 — 실사 객석, 커튼콜, 내 팬 한마디 화면, 1화 끝 엄마 손글씨 쪽지.
import {THEATER,ARENA} from './data.mjs?v=ee79671ab377';
import {LANG,L,sub} from './strings.mjs?v=86d905e43acb';
import {FANS,curtainSay,bestSay,faceCount} from './fans.mjs?v=d063ef568f16';
import {fanLine} from './fan-lines.mjs?v=7e2033d69eb3';
import {IMG,ANTHEM_DROP,$,esc,reduce,sleep,ambient,state,save,DREAM,show,SKIP,bumpRun,guard} from './arrival-runtime.mjs?v=17c7c0a8c250';
import {SND} from './arrival-sound.mjs?v=9643499f9836';
import {ROAD,SHOOT_TITLE,EP,EP2,EP3,EP4,EP5,EP6,EP7,EP8,LATER,ep2Cell,ep2Opens,ep3Cell,laterCell,laterOf,buildRoad,roadRest,episodeDone,playScene} from './arrival-road.mjs?v=6b95a9ded565';
let crowdRun=0;
// 이번 회까지 켜진 자리: 사람은 말한 줄 수만큼, 친구는 테이크 2 · 새 상황을 한 판에 한 마리(지어내지 않는다).
// 2화는 1화 사람들 다음 자리부터 이어 앉는다. 친구는 셋뿐이라 2화의 한 번 더가 셋째 친구이고, 마지막 두 줄은 사람 한 자리다.
// 3화는 남은 친구 자리가 없어 말한 줄, 한 번 더, 처음 보는 말이 모두 사람 자리다(장 261217-LIFE-seoul-drama-ep3-play). 4화부터도 3화 다음 자리부터 같은 꼴로 앉는다.
const NO_FANS=Object.freeze({n:0,t2:false,tr:false});
const litPeople=all=>(all[EP]||NO_FANS).n+(all[EP2]||NO_FANS).n+(all[EP2]?.tr?1:0)+[EP3,...LATER.map(e=>e.ep)].reduce((sum,ep)=>{const c=all[ep]||NO_FANS;return sum+c.n+(c.t2?1:0)+(c.tr?1:0);},0);
const litSeats=(H,all)=>{const a=all[EP]||NO_FANS,b=all[EP2]||NO_FANS,F=H.data.friendSeats;return [...H.data.people.slice(0,litPeople(all)),...(a.t2?[F[0]]:[]),...(a.tr?[F[1]]:[]),...(b.t2?[F[2]]:[])];};
const litCount=(all=state.best)=>Object.values(all).reduce((s,b)=>s+b.n+(b.t2?1:0)+(b.tr?1:0),0);
// 객석과 내 팬 화면의 다음 무대. 2화를 학생에게 열기 전에는 지금 글 그대로고, 2화를 마치면 길의 차례로 그다음 오디션이다.
function nextStage(){
  const cell=ep2Cell();if(!cell)return {scene:0,when:L('2화 다음')};
  // 3화가 열린 학생은 첫 오디션을 이미 지났다(2화를 다시 하는 중이거나 2화 객석을 보지 못하고 닫았어도 길과 같은 말을 한다)
  if(!state.best[EP2]&&cell.state!=='done'&&!ep2Opens(ep3Cell()))return {scene:0,when:L('2화에서')};
  // 4화의 2차 오디션(셋째 장면)을 지났거나 5화가 열렸으면 최종 심사, 5화의 최종 심사(둘째 장면)를 지났으면 촬영하는 날이다(장 261219-LIFE-seoul-drama-ep4-5-play).
  // 6화의 촬영하는 날(일곱째 장면까지)을 지났거나 7화가 열렸으면 7화의 저녁 자리, 그 자리를 지났으면 바뀐 일정, 그것도 지났으면 8화의 인터뷰, 무대 인사다(장 261220-LIFE-seoul-drama-ep6-8-play). 무대 인사까지 지나면 다음 무대가 없어 null이다.
  // 이 기기에서 그 화의 객석을 봤으면 지난 것이다. 촬영하는 날은 꿈 장면 표에 없어 7로 부른다(dotArt와 같다)
  const past=(ep,scene)=>{const c=laterCell(laterOf(ep));return !!state.best[ep]||c?.state==='done'||c?.again===true||(c?.state==='continue'&&c.scene>scene);};
  const dream=n=>ROAD.findIndex(r=>r.dream===n);
  if(past(EP8,7))return null;
  const at=past(EP8,4)?dream(6):past(EP7,2)?dream(5):past(EP7,1)?dream(4):past(EP6,7)||ep2Opens(laterCell(laterOf(EP7)))?dream(3):past(EP5,2)||ep2Opens(laterCell(laterOf(EP6)))?ROAD.findIndex(r=>r.shoot):past(EP4,3)||ep2Opens(laterCell(laterOf(EP5)))?ROAD.findIndex(r=>r.dream===2):ROAD.findIndex(r=>r.dream===1),before=ROAD.slice(0,at).filter(r=>r.t).pop();
  return {scene:ROAD[at].shoot?7:ROAD[at].dream,when:L('{n}화 다음',{n:before.t.match(/^(\d+)화/)[1]})};
}
const stageName=stage=>stage.scene===7?SHOOT_TITLE:DREAM[state.dream].scenes[stage.scene];
// 그 화에서 말한 줄을 내 팬에 더해 적는다(줄지 않는다)
function seatFans({n=0,t2=false,tr=false}={},ep=EP){
  const was=state.best[ep]||NO_FANS,next={n:Math.max(was.n,Math.max(0,Math.min(HALLS[state.dream].data.people.length,n))),t2:was.t2||!!t2,tr:was.tr||!!tr};
  state.best={...state.best,[ep]:next};state.lights=litCount();save({best:state.best,lights:state.lights});return next;
}
async function crowdScene({n=0,t2=false,tr=false}={},ep=EP){
  const D=DREAM[state.dream],run=++crowdRun,H=HALLS[state.dream],second=ep===EP2,third=ep===EP3||!!laterOf(ep),later=second||third,before=state.best,prev=before[ep]||null,first=!prev&&!later;
  const was=prev||NO_FANS,next=seatFans({n,t2,tr},ep);
  const stage=nextStage();$('#s-crowd .next').hidden=!stage;if(stage){$('#nextWhat').textContent=L('{x}까지',{x:L(stageName(stage))});$('#nextLeft').textContent=stage.when;}
  $('#goalLine').textContent=L('목표까지 늘어나요',{goal:L(D.goal)});
  $('#crowdWhy').textContent=state.dream==='actor'?L('말한 줄마다 내 팬이 한 사람씩 자리에 앉아요.'):L('말한 줄마다 내 팬의 불빛이 하나씩 켜져요.');
  const plus=$('#plus'),count=$('#crowdCount'),foot=$('#crowdFoot'),lab=$('#crowdLab');
  plus.classList.remove('on');plus.textContent='';foot.classList.remove('on');ccReset();show('s-crowd');
  SND.play('bgm_anthem',{at:ANTHEM_DROP[0]-1.2,vol:.4,fade:1.2});SND.muffle('bgm_anthem',false,3,{from:true});
  ambient(IMG[state.dream==='actor'?'theaterBase':'arenaBase']);
  const P=H.data.people,F=H.data.friendSeats,come=P.slice(litPeople(before),litPeople(state.best)),end=laterOf(ep)?`${laterOf(ep).n}화 끝`:{[EP2]:'2화 끝',[EP3]:'3화 끝'}[ep]||'1화 끝';
  // 첫 판은 세 박자(장면에서 말한 줄 → 테이크 2 → 처음 보는 말). 다시 할 때는 늘어난 만큼 한 번에 — 못 건너뛰는 반복 연출을 만들지 않는다. 2화와 3화는 한 번에 앉는다.
  const beats=(first
    ?[{lab:'1화 · 식당 장면 끝',seats:come},{lab:'1화 · 한 번 더',seats:next.t2?[F[0]]:[]},{lab:'1화 · 처음 보는 말',seats:next.tr?[F[1]]:[]}]
    :[{lab:end,seats:[...come,...(!third&&next.t2&&!was.t2?[F[second?2:0]]:[]),...(!later&&next.tr&&!was.tr?[F[1]]:[])]}]).filter(b=>b.seats.length);
  const total=litCount();
  if(!beats.length){
    lab.textContent=L(end);count.textContent=total?L('팬 {n}명',{n:total}):L('오늘은 들어 본 날이에요');
    drawCinema(litSeats(H,state.best),[]);foot.classList.add('on');return;
  }
  let shown=litSeats(H,before),said=litCount(before),opening=true;
  for(const b of beats){
    if(run!==crowdRun)return;
    said+=b.seats.length;lab.textContent=L(b.lab);plus.textContent='+'+b.seats.length;void plus.offsetWidth;count.textContent=L('팬 {n}명',{n:said});
    // 열 자리까지는 한 사람씩 0.65초, 그보다 많으면 모두 6.5초 안에 앉게 간격을 줄인다
    const gap=Math.min(650,Math.round(6500/b.seats.length));
    plus.classList.remove('on');drawCinema(shown,b.seats,!opening,gap);opening=false;shown=[...shown,...b.seats];
    const hasFriend=b.seats.some(s=>F.includes(s));
    await sleep(reduce?300:900+b.seats.length*gap+(hasFriend?1500:500));
  }
  if(run!==crowdRun)return;
  foot.classList.add('on');
  if(later)return;   // 커튼콜의 문장은 1화의 것이다(fans.mjs). 2화부터는 자리만 앉는다
  // 커튼콜(팬설계.md 12-1 · 12-2): 이번 판 값으로, 문장이 있는 팬만 말한다
  const says=curtainSay({was:prev,run:{n:Math.min(H.data.people.length,Math.max(0,n)),t2:!!t2,tr:!!tr},next}).filter(x=>fanLine('ko',x.why));
  if(says.length)curtain(says,run);
}
$('#s-crowd').addEventListener('click',e=>{if(e.target.closest('button'))return;if(CC.on){ccNext();return;}$('#crowdFoot').classList.add('on');});
function drawCrowd(before,gain,keep,gap=650){
  if(!keep)crowdStop();
  // 그린 객석 뒤의 바닥. 배우는 시사회 사진을 깐다. 아이돌은 파일을 쓰지 않고 빈 공연장의 옅은 빛만 CSS로 둔다(객석 그림을 못 받은 판이라 같은 파일에 또 기대면 함께 빈다)
  const floor=$('#crowdStage');if(state.dream==='idol')floor.removeAttribute('src');else floor.src=IMG.actorGoal;
  const c=$('#crowd'),x=c.getContext('2d'),d=devicePixelRatio;c.width=c.offsetWidth*d;c.height=c.offsetHeight*d;
  const W=c.width,H=c.height,col=getComputedStyle(document.body).getPropertyValue('--dream').trim();
  const seats=[],rows=10;
  for(let r=0;r<rows;r++){const k=r/(rows-1),y=H*(.56+.4*Math.pow(k,1.3)),sz=(6+k*30)*d,n=Math.round(W/(sz*1.15));
    for(let i=0;i<n;i++)seats.push({x:(i+.5+(r%2?.45:0))*W/n+(Math.random()-.5)*sz*.7,y:y+(Math.random()-.5)*sz*.5,s:sz,row:r,lit:0,tgt:0,ph:Math.random()*6.28});}
  const pri=r=>r<=5?5-r:20+r,order=seats.slice().sort((a,b)=>(pri(a.row)-pri(b.row))||Math.abs(a.x-W/2)-Math.abs(b.x-W/2));
  before=Math.min(before,Math.max(0,seats.length-gain));
  order.slice(0,before).forEach(s=>s.lit=s.tgt=1);
  const fresh=order.slice(before,before+gain);
  function frame(t){
    x.clearRect(0,0,W,H);
    const fl=x.createLinearGradient(0,H*.5,0,H);fl.addColorStop(0,'rgba(0,0,0,0)');fl.addColorStop(.25,hexA(col,.10));fl.addColorStop(1,hexA(col,.04));x.fillStyle=fl;x.fillRect(0,H*.5,W,H*.5);
    for(const s of seats){
      s.lit+=(s.tgt-s.lit)*.1;
      const hx=s.x+s.s*.32+(s.lit>.5&&!reduce?Math.sin(t/520+s.ph)*s.s*.18:0),hy=s.y-s.s*1.5;
      if(s.lit>.03){
        x.strokeStyle=`rgba(220,226,240,${.5*s.lit})`;x.lineWidth=Math.max(1,s.s*.09);x.beginPath();x.moveTo(s.x+s.s*.32,s.y+s.s*.2);x.lineTo(hx,hy+s.s*.35);x.stroke();
        const R=s.s*2.6,gl=x.createRadialGradient(hx,hy,0,hx,hy,R);
        gl.addColorStop(0,`rgba(255,255,255,${s.lit})`);gl.addColorStop(.16,hexA(col,.9*s.lit));gl.addColorStop(.5,hexA(col,.2*s.lit));gl.addColorStop(1,hexA(col,0));
        x.fillStyle=gl;x.beginPath();x.arc(hx,hy,R,0,7);x.fill();
        x.fillStyle=`rgba(255,255,255,${s.lit})`;x.beginPath();x.ellipse(hx,hy,s.s*.24,s.s*.34,0,0,7);x.fill();
      }
      const px=s.x,py=s.y;
      x.fillStyle='#010207';x.beginPath();x.arc(px,py+s.s*.2,s.s*.5,0,7);x.fill();
      x.beginPath();x.ellipse(px,py+s.s*1.15,s.s*1.0,s.s*.62,0,0,7);x.fill();
      x.strokeStyle=hexA(col,s.row>=rows-2?.16:0);x.lineWidth=Math.max(1,s.s*.06);
      x.beginPath();x.arc(px,py+s.s*.2,s.s*.5,Math.PI*1.15,Math.PI*1.85);x.stroke();
      x.beginPath();x.ellipse(px,py+s.s*1.15,s.s*1.0,s.s*.62,0,Math.PI*1.1,Math.PI*1.3);x.stroke();
      x.beginPath();x.ellipse(px,py+s.s*1.15,s.s*1.0,s.s*.62,0,Math.PI*1.7,Math.PI*1.9);x.stroke();
    }
    window.__crowd=requestAnimationFrame(frame);
  }
  cancelAnimationFrame(window.__crowd);window.__crowd=requestAnimationFrame(frame);
  fresh.forEach((s,i)=>crowdLater(()=>{s.tgt=1;$('#plus').classList.add('on');SND.felt('ok');if(i===0)SND.sfx('sfx_crowd',.3);},reduce?0:900+i*gap));
}
/* 객석 보상 공통: 늦게 오는 타이머를 모아 두었다가 화면을 떠날 때 함께 끊는다 — 안 그러면 숨은 화면에서 박수 · 진동이 난다 */
let crowdTimers=[];
// 좁고 짧은 폰에서 글이 길어지면(320 몽골어) 안내 글이 관객 얼굴에 얹힌다. 글이 끝나는 곳까지 사진을 내린다. 겹치지 않으면 그대로 둔다. 가로로 돌린 폰(480px 이하)은 내려도 비킬 자리가 없어 그대로 둔다
function cineRoom(){
  const s=$('#s-crowd'),c=$('#cinema'),S=HALLS[state.dream].data;s.style.removeProperty('--cine-top');s.style.removeProperty('--cine-melt');
  const W=c.clientWidth,H=c.clientHeight;if(!H||s.clientHeight<=480)return;
  const k=Math.max(W/S.w,H/S.h),heads=c.offsetTop+H-S.h*k+Math.min(...S.seats.map(p=>p[1]))*k;
  const copy=s.querySelector('.crowd-copy'),over=Math.min(copy.offsetTop+copy.offsetHeight-heads,s.clientHeight*.12);
  if(over>=8){s.style.setProperty('--cine-top',Math.round(over)+'px');s.style.setProperty('--cine-melt','48px');}
}
function crowdLater(fn,ms){crowdTimers.push(setTimeout(fn,ms));}
function crowdStop(){crowdTimers.forEach(clearTimeout);crowdTimers=[];cancelAnimationFrame(window.__crowd);}
// 돌리거나 크기가 바뀌면 캔버스를 다시 잰다(새로 켜지는 움직임 없이 지금 수만큼)
addEventListener('resize',()=>{const fans=$('#s-fans').classList.contains('on');if(!fans&&!$('#s-crowd').classList.contains('on'))return;clearTimeout(window.__crowdRs);
  window.__crowdRs=setTimeout(()=>{if(fans){fansSpot(fansAt);return;}cineRoom();if(document.body.classList.contains('no-cine'))drawCrowd(state.lights,0,true);if(CC.on&&CC.i>=0)ccSpot(CC.says[CC.i].fan);},150);});

/* 1화 끝 보상: 실사 객석(12판 배우 상영관 · 14판 아이돌 콘서트 — 11-03 유호님 「관객석이 너무 AI 같다 — 디자인 사이트 참고해서 제대로」, 11-04 「아이돌도 바꿔 줘」).
 * 배우: 무대에서 본 시사회 상영관(스크린 빛만 닿는 객석 — Sugimoto 「Theaters」, 화면 쪽에서 본 관객 — Eyerman의 LIFE 사진). 말한 줄마다 빈 좌석에 한 사람씩 앉는다.
 * 아이돌: 무대에서 본 어두운 콘서트장. 말한 줄마다 팬 한 사람의 응원봉이 켜지고 그 불빛에 얼굴이 드러난다.
 * 꺼진 판 위에, 같은 자리를 채워 다시 구운 그림에서 오려 둔 조각을 차례대로 제자리에 그린다(앞줄 가운데부터, 앞사람이 뒷사람을 가리면 앞사람 먼저).
 * 다 차면 먼 줄까지 함께 찬다.
 * 세 친구(노야 · 몽글 · 유주, 11-04 유호님 「사람 사이에 껴서」. 퇴역한 둘의 자리는 12-17에 노야와 유주가 이었다): 첫 보상은 사람만, 두 번째 · 세 번째 보상에 한 마리씩 사람 크기로 끼고, 처음 앉을 때 속마음 한 줄 — 나중 화에서 되부를 씨앗이다.
 * 캔버스는 그림 해상도 그대로 두고 CSS object-fit으로 맞춘다 — 돌리거나 크기가 바뀌어도 다시 그릴 필요가 없다. */
// 사람 자리와 친구 자리를 나눈다. 객석에 앉는 차례는 crowdScene이 정한다(친구는 박자에 묶는다 — 결정 11-04).
function seatOrder(S){const items=S.seats.concat([S.rest]),friendSeats=S.friends.map(i=>items[i]);return {...S,people:items.filter(x=>!friendSeats.includes(x)),friendSeats};}
const HALLS={
  actor:{data:seatOrder(THEATER),base:'theaterBase',seats:'theaterSeats',sit:true,sfx:['sfx_applause',.4]},
  idol:{data:seatOrder(ARENA),base:'arenaBase',seats:'arenaSeats',sit:false,sfx:['sfx_crowd',.3]}
};
const FRIEND_LINES=['…잠깐, 쟤 누구지?','…또 있네?','…쟤들, 내 팬인가?'];
/* 맨 앞 가운데는 채우지 않는다(자리 자료에 없다). 8화에 내가 엄마의 휴대폰 자리로 고르고, 8화 뒤 「엄마는 밥 먹었어?」 다음에 켜진다. 그때까지 아무도 말로 안 꺼낸다(시즌 1 이야기 지도 규칙 6) */
const cinePics={};
// 그림이 안 풀리면 null로 끝난다(거부를 남기지 않는다) — 다음 장면에서 다시 풀어 본다
function cineLoad(k=state.dream){
  const H=HALLS[k];
  if(!cinePics[k])cinePics[k]=Promise.all([IMG[H.base],IMG[H.seats]].map(src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src;})))
    .catch(()=>{cinePics[k]=null;return null;});
  return cinePics[k];
}
function drawCinema(seated,freshSeats,keep,gap=650){
  if(!keep)crowdStop();$('#crowdStage').removeAttribute('src');document.body.classList.remove('no-cine');cineRoom();   // 부르는 쪽이 글을 다 넣은 뒤다
  const H=HALLS[state.dream],S=H.data,cv=$('#cinema'),x=cv.getContext('2d'),aside=$('#crowdAside'),gain=freshSeats.length;
  if(cv.width!==S.w||cv.height!==S.h){cv.width=S.w;cv.height=S.h;}
  const sat=seated.map(s=>({s,t0:-1e9})),fresh=freshSeats;
  // 이번 보상에 처음 앉는 친구가 있으면 발판과 함께 속마음 한 줄
  const fr=S.friendSeats.some(s=>fresh.includes(s))?Math.min(S.friendSeats.filter(s=>seated.includes(s)&&!fresh.includes(s)).length,FRIEND_LINES.length-1):-1;aside.textContent=fr>=0?FRIEND_LINES[fr]:'';$('#crowdAsideSub').textContent=fr>=0?sub(FRIEND_LINES[fr]):'';aside.hidden=fr<0;
  // 화면에 들어올 때마다 천천히 다가가는 움직임을 처음부터(동작 줄이기면 CSS가 끈다)
  if(!keep){cv.style.animation='none';void cv.offsetWidth;cv.style.animation='';}
  let pics=null;
  // 앉는 사람은 1.1초에 걸쳐 나타나며 몸높이의 4%만큼 내려앉고, 응원봉은 켜지는 순간 잠깐 더 밝다.
  // 먼 줄부터 가까운 줄로 그린다(조각의 아래 끝 기준) — 다른 판에서 온 친구도 앞사람이 덮게
  function paint(t){
    const [base,at]=pics;x.globalAlpha=1;x.drawImage(base,0,0);let moving=false;
    for(const p of sat.slice().sort((a,b)=>a.s[1]+a.s[3]-b.s[1]-b.s[3])){
      const k=reduce?1:Math.min(1,Math.max(0,(t-p.t0)/1100)),e=1-Math.pow(1-k,3);if(k<1)moving=true;
      const [X,Y,w,h,ax,ay]=p.s;x.globalAlpha=e;x.drawImage(at,ax,ay,w,h,X,H.sit?Y-(1-e)*h*.04:Y,w,h);
      if(!H.sit&&k<.45){x.globalCompositeOperation='lighter';x.globalAlpha=(.45-k)*1.6;x.drawImage(at,ax,ay,w,h,X,Y,w,h);x.globalCompositeOperation='source-over';}
    }
    x.globalAlpha=1;
    // 비워 둔 자리에만 옅은 빛(그린 티가 안 나게 넓고 약하게)
    if(S.hole){const [hx,hy,hr]=S.hole,g=x.createRadialGradient(hx,hy,0,hx,hy,hr);g.addColorStop(0,'rgba(255,240,214,.16)');g.addColorStop(.5,'rgba(255,240,214,.05)');g.addColorStop(1,'rgba(255,240,214,0)');x.globalCompositeOperation='screen';x.fillStyle=g;x.fillRect(hx-hr,hy-hr,hr*2,hr*2);x.globalCompositeOperation='source-over';}
    return moving;
  }
  function frame(t){if(pics&&paint(t))window.__crowd=requestAnimationFrame(frame);}
  function kick(){cancelAnimationFrame(window.__crowd);window.__crowd=requestAnimationFrame(frame);}
  const dream=state.dream;
  cineLoad(dream).then(v=>{
    if(!$('#s-crowd').classList.contains('on')||state.dream!==dream)return;
    // 그림을 끝내 못 풀면 그린 응원봉 객석으로 대신한다(검은 화면에 「+2」만 남지 않게)
    if(!v){crowdStop();aside.hidden=true;$('#crowdAsideSub').textContent='';document.body.classList.add('no-cine');drawCrowd(seated.length,gain,false,gap);return;}
    // 그림이 늦게 풀려 이미 앉았어야 할 사람은 지금부터 앉힌다(늦은 만큼 연출이 사라지지 않게 —
    const now=performance.now();sat.forEach(p=>{if(p.t0>0&&p.t0<now)p.t0=now;});
    pics=v;kick();
  });
  for(let i=0;i<gain;i++)crowdLater(()=>{if(fresh[i]){sat.push({s:fresh[i],t0:performance.now()});kick();}$('#plus').classList.add('on');SND.felt('ok');if(i===0)SND.sfx(H.sfx[0],H.sfx[1]);},reduce?0:900+i*gap);
}
function hexA(h,a){const n=parseInt(h.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;}
$('#backPath').onclick=()=>{crowdRun++;crowdStop();ccReset();SND.stop('bgm_anthem',1);SND.play('bgm_campus',{vol:.45,fade:1.5});SND.play('amb_campus',{vol:.6,fade:1.5,bus:'amb'});SND.felt('page');buildRoad();show('s-path');const r=$('#road');r.scrollTop=roadRest(r);momMaybe();};
/* ══ 내 팬(팬설계.md 12절, 밤 7판) ══
 * 말하는 팬은 켜진 사람 자리에서만(fans.mjs), 문장은 Vellum이 지은 생성 파일(fan-lines.mjs)에서. 대사는 한국어 그대로 두고, 화면 언어가 한국어가
 * 아니면 아래 작은 줄에 그 언어의 같은 문장을 둔다(결정 10-19 「한 자리에는 한 언어」). 새 타이머는 모두 crowdLater로 걸고 crowdRun으로 멈춘다. */
// 객석 그림이 object-fit: cover로 놓인 상자에서 얼굴 네모의 가운데와 크기(상자의 offsetParent 기준 px)
function coverPoint(el,S,[fx,fy,fs],posY){const W=el.clientWidth,H=el.clientHeight,k=Math.max(W/S.w,H/S.h),dx=(W-S.w*k)/2,dy=(H-S.h*k)*posY;return {x:el.offsetLeft+dx+(fx+fs/2)*k,y:el.offsetTop+dy+(fy+fs/2)*k,r:fs*k};}
// 팬 얼굴: 바탕 그림 위에 그 사람의 자리 조각만 얹어 얼굴 네모를 자른다(테 없는 모서리 둥근 네모 — 설계 7절)
function paintFace(cv,dream,i,px){
  const H=HALLS[dream],f=FANS[dream][i],seat=H.data.people[i];if(!f||!seat)return;
  const d=Math.min(3,devicePixelRatio||1);cv.width=cv.height=Math.round(px*d);
  cineLoad(dream).then(v=>{if(!v)return;const [base,at]=v,[fx,fy,fs]=f.face,[X,Y,w,h,ax,ay]=seat,x=cv.getContext('2d'),k=cv.width/fs;
    x.clearRect(0,0,cv.width,cv.height);x.drawImage(base,fx,fy,fs,fs,0,0,cv.width,cv.height);
    const ix=Math.max(fx,X),iy=Math.max(fy,Y),ix2=Math.min(fx+fs,X+w),iy2=Math.min(fy+fs,Y+h);
    if(ix2>ix&&iy2>iy)x.drawImage(at,ax+ix-X,ay+iy-Y,ix2-ix,iy2-iy,(ix-fx)*k,(iy-fy)*k,(ix2-ix)*k,(iy2-iy)*k);
  });
}
// 내 길 머리의 「내 팬」: 켜진 사람 자리의 얼굴(최대 셋)과 팬 수. 얼굴이 없으면 지금 아이콘과 숫자만
function paintFans(){
  const box=$('#fanFaces'),k=faceCount({n:litPeople(state.best)}),dream=state.dream;
  box.replaceChildren(...Array.from({length:k},(_,i)=>{const c=document.createElement('canvas');c.className='ff';paintFace(c,dream,i,24);return c;}));
  box.hidden=!k;$('#fansBtn').setAttribute('aria-label',L('내 팬 {n}명 보기',{n:litCount()}));
}
// 팬 한마디 한 줄: 이름 · 역할, 한국어 대사(낱말마다 흐림에서 또렷하게 — 글은 한 번에 넣어 한 번만 읽힌다), 화면 언어의 뜻
function sayLine(who,say,mean,s,dream,quiet){
  const f=FANS[dream][s.fan],ko=fanLine('ko',s.why)||'';
  who.innerHTML=`<b>${esc(f.name)}</b> · ${esc(L(f.role))}`;
  say.innerHTML=ko.split(' ').map(w=>`<span class="w">${esc(w)}</span>`).join(' ');
  const m=LANG==='ko'?'':fanLine(LANG,s.why)||'';mean.textContent=m;mean.hidden=!m;
  if(!reduce&&!quiet)[...say.children].forEach((w,i)=>w.animate([{opacity:0,filter:'blur(8px)',transform:'translateY(8px)'},{opacity:1,filter:'blur(0)',transform:'none'}],{duration:420,delay:80+i*70,easing:'cubic-bezier(.23,1,.32,1)',fill:'both'}));
}
// 커튼콜: 표지(2초) → 팬 한 명씩. 누르면 다음 팬, 마지막 뒤에는 처음부터. 저절로 넘김은 5.2초, 동작 줄이기에서는 누를 때만
const CC={on:false,says:[],i:-1,run:0,tick:0};
function ccReset(){CC.on=false;CC.says=[];CC.i=-1;$('#cc').hidden=true;$('#ccCard').classList.remove('on');$('#ccDim').classList.remove('on');$('#s-crowd').classList.remove('cc-on','cc-zoom');$('#ccHint').hidden=true;}
function curtain(says,run){
  Object.assign(CC,{on:true,says,i:-1,run});
  $('#ccProg').innerHTML=says.map(()=>'<i><b></b></i>').join('');
  $('#ccWho').innerHTML='';$('#ccSay').innerHTML='';$('#ccMean').hidden=true;
  ccCopy();$('#cc').hidden=false;$('#s-crowd').classList.add('cc-on');$('#ccCard').classList.add('on');
  $('#ccHint').textContent=L('화면을 누르면 다음 팬');$('#ccHint').hidden=false;
  // 표지가 다 덮은 뒤(0.6초 페이드) 배우 판의 틀을 팬 쪽으로 바꾼다 — 바뀌는 순간이 보이지 않게
  crowdLater(()=>{if(run===crowdRun&&CC.on)$('#s-crowd').classList.add('cc-zoom');},reduce?0:650);
  crowdLater(()=>{if(run===crowdRun&&CC.on&&CC.i<0)ccGo(0);},2000);
}
function ccCopy(){
  $('#ccCardT').textContent=L('팬 {n}명이 봤어요',{n:litCount()});
  $('#ccCardS').textContent=CC.says.length>1?L('그중 {k}명이 한마디씩 남겼어요',{k:CC.says.length}):L('그중 한 명이 한마디 남겼어요');
}
function ccSpot(i){
  const dim=$('#ccDim'),cv=$('#cinema');
  if(document.body.classList.contains('no-cine')||!cv.clientWidth){dim.classList.remove('on');return;}
  const p=coverPoint(cv,HALLS[state.dream].data,FANS[state.dream][i].face,1);
  dim.style.setProperty('--sx',p.x+'px');dim.style.setProperty('--sy',p.y+'px');dim.style.setProperty('--sr',Math.max(60,p.r)+'px');dim.classList.add('on');
}
function ccGo(i,quiet){
  if(!CC.on||CC.run!==crowdRun||!CC.says[i])return;
  CC.i=i;CC.tick++;$('#ccCard').classList.remove('on');$('#s-crowd').classList.add('cc-zoom');
  const s=CC.says[i],last=i===CC.says.length-1;
  ccSpot(s.fan);sayLine($('#ccWho'),$('#ccSay'),$('#ccMean'),s,state.dream,quiet);
  [...$('#ccProg').children].forEach((el,k)=>{const b=el.firstChild;b.getAnimations().forEach(a=>a.cancel());b.style.transform=k<i||(k===i&&(reduce||last))?'scaleX(1)':'scaleX(0)';
    if(k===i&&!reduce&&!last)b.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:5200,easing:'linear',fill:'forwards'});});
  const hint=$('#ccHint'),solo=CC.says.length<2;hint.textContent=L(last?'화면을 누르면 처음부터':'화면을 누르면 다음 팬');
  // 팬이 한 명이면 안내 단추가 사라진다. 자판 초점이 그 단추에 있었으면 「내 길로」로 넘긴다
  if(solo&&document.activeElement===hint)$('#backPath').focus({preventScroll:true});hint.hidden=solo;
  if(!quiet)SND.sfx('pix_notification',.15);
  const run=CC.run,tick=CC.tick;if(!reduce&&!last)crowdLater(()=>{if(run===crowdRun&&CC.on&&CC.tick===tick)ccGo(i+1);},5200);
}
// 내 팬 화면: best 값으로. 켜진 사람 자리를 객석 그림에 그리고, 고른 팬에 빛을 둔다
let fanPick=0,fansAt=null;
function paintHall(cv,seated){
  const S=HALLS[state.dream].data,dream=state.dream;if(cv.width!==S.w||cv.height!==S.h){cv.width=S.w;cv.height=S.h;}
  return cineLoad(dream).then(v=>{if(!v||state.dream!==dream)return false;const [base,at]=v,x=cv.getContext('2d');x.drawImage(base,0,0);
    for(const p of seated.slice().sort((a,b)=>a[1]+a[3]-b[1]-b[3])){const [X,Y,w,h,ax,ay]=p;x.drawImage(at,ax,ay,w,h,X,Y,w,h);}return true;});
}
function fansSpot(i){
  const dim=$('#fansDim'),cv=$('#fansHall');if(i==null||!cv.clientWidth){dim.classList.remove('on');return;}
  const posY=parseFloat(getComputedStyle(cv).getPropertyValue('--py'))||.62;
  const p=coverPoint(cv,HALLS[state.dream].data,FANS[state.dream][i].face,posY);
  dim.style.setProperty('--sx',p.x+'px');dim.style.setProperty('--sy',p.y+'px');dim.style.setProperty('--sr',Math.max(60,p.r)+'px');dim.classList.add('on');
}
function renderFans(quiet=true){
  // 팬의 말은 한 화의 기록으로 짓는다(fans.mjs). 1화에서 말한 줄이 없으면 2화, 그다음 3화부터의 기록으로 말한다
  const dream=state.dream,b=[EP,EP2,EP3,...LATER.map(e=>e.ep)].map(ep=>state.best[ep]).find(x=>x?.n>0)||NO_FANS,lit=litCount(),says=bestSay(b).filter(x=>fanLine('ko',x.why)),stage=nextStage();
  {const r=$('#fansReplay'),k=episodeDone()?'1화 다시 하기':'1화 시작';r.dataset.l=k;r.textContent=L(k);}
  $('#fansT').textContent=L('팬 {n}명',{n:lit});$('.fans-goal').hidden=!stage;if(stage)$('#goalT').textContent=L('{x}까지',{x:L(stageName(stage))});   // 8화 무대 인사까지 지나면 다음 무대가 없다
  // 2화를 열었으면 「2화가 열리면」을 맞는 글로 바꾼다. 첫 오디션을 지난 뒤의 무대에는 팬 수를 정해 두지 않았으니 막대를 걷는다
  // 3화가 열렸으면 「3화가 열리면」 대신 3화에서 더 온다고 하고, 3화를 마쳤으면 4화를 기다린다(장 261217-LIFE-seoul-drama-ep3-play).
  // 이 기기에서 3화 객석을 본 적이 있으면(3화를 마친 것이다) 다시 하는 중이거나 기록을 불러오는 중이어도 4화를 기다린다
  // 4화부터도 같은 꼴이다: 마치지 않은 가장 앞 화가 열렸으면 그 화에서 더 오고, 아니면 그 화가 열리기를 기다린다. 표의 끝 화까지 마쳤으면 그다음 화를 기다린다
  if(stage&&ep2Cell()){const note=$('.fans-goal .gnote'),next=[[EP3,ep3Cell,'3화에서 더 와요.','3화가 열리면 더 와요.'],...LATER.map(e=>[e.ep,()=>laterCell(e),`${e.n}화에서 더 와요.`,`${e.n}화가 열리면 더 와요.`])].find(([ep,read])=>!state.best[ep]&&read()?.state!=='done');
    const ko=!stage.scene?'2화에서 더 와요.':!next?`${LATER[LATER.length-1].n+1}화가 열리면 더 와요.`:next[1]()&&next[1]().state!=='locked'?next[2]:next[3];note.dataset.l=ko;note.textContent=L(ko);$('.fans-goal').classList.toggle('next',stage.scene>0);}
  $('#goalN').textContent=Math.min(10,lit);
  $('#goalBar').innerHTML=Array.from({length:10},(_,k)=>`<i class="${k<lit?'on':''}"></i>`).join('');
  $('#fansPick').hidden=!says.length;$('#fansLine').hidden=!says.length;$('#fansNone').hidden=!!says.length;
  if(fanPick>=says.length)fanPick=0;
  $('#fansPick').innerHTML=says.map((x,i)=>`<button type="button" class="pk" data-i="${i}" aria-pressed="${i===fanPick}">${esc(FANS[dream][x.fan].name)}</button>`).join('');
  $('#fansPick').querySelectorAll('.pk').forEach(btn=>{btn.onclick=()=>{const kb=document.activeElement===btn;fanPick=+btn.dataset.i;renderFans(false);SND.felt('tap');if(kb)$('#fansPick').querySelector(`.pk[data-i="${fanPick}"]`)?.focus({preventScroll:true});};});
  if(says.length)sayLine($('#fWho'),$('#fSay'),$('#fMean'),says[fanPick],dream,quiet);
  fansAt=says.length?says[fanPick].fan:null;
  paintHall($('#fansHall'),litSeats(HALLS[dream],state.best)).then(()=>fansSpot(fansAt));
}
function openFans(){crowdRun++;crowdStop();ccReset();fanPick=0;renderFans();show('s-fans');$('#fansScroll').scrollTop=0;SND.felt('page');$('#fansBack').focus({preventScroll:true});}
function closeFans(){show('s-path');SND.felt('page');$('#fansBtn').focus({preventScroll:true});momMaybe();}
$('#fansBtn').onclick=openFans;
// 커튼콜 안내 줄은 단추다 — 키보드로도 다음 팬(화면 누름과 같다)
$('#ccHint').onclick=()=>{if(CC.on)ccNext();};
// 다음 팬(마지막 뒤에는 처음부터). 말하는 팬이 한 명이면 그 팬이 나온 뒤에는 넘기지 않는다
function ccNext(){if(CC.i>=0&&CC.says.length<2)return;ccGo(CC.i<0?0:(CC.i+1)%CC.says.length);}
$('#fansBack').onclick=closeFans;
$('#fansReplay').onclick=()=>{show('s-path');playScene();};
// 화면 언어가 바뀌면 커튼콜 자막과 내 팬 화면을 지금 언어로 다시 그린다(설계 검토 11번)
function relang(){
  if(CC.on){ccCopy();if(CC.i>=0){const s=CC.says[CC.i];sayLine($('#ccWho'),$('#ccSay'),$('#ccMean'),s,state.dream,true);}$('#ccHint').textContent=L(CC.i===CC.says.length-1?'화면을 누르면 처음부터':'화면을 누르면 다음 팬');}
  if($('#s-fans').classList.contains('on'))renderFans();
  if($('#fansBtn'))$('#fansBtn').setAttribute('aria-label',L('내 팬 {n}명 보기',{n:litCount()}));
}

/* 1화 끝 쪽지(시즌 1 이야기 지도 1절 · 5절): 엄마가 손글씨를 찍어 보낸다. 고쳐 줘도 되고 「맞아」 해도 되고 안 해도 이야기는 간다. 어느 쪽에도 정답 표시 · 칭찬을 달지 않고, 엄마 글에 펜을 대지 않는다(고친 글자는 다음 쪽지에서 맞게 온다).
 * 쪽지 아래 작은 번역은 실제 앱의 화면 언어 몫(결정 11-03) — 이 시안은 화면이 한국어라 뺐다. */
function momMaybe(){if(episodeDone()&&!state.momSeen)setTimeout(momNote,reduce?200:800);}
const MOM_FIX='있어. ㅅ 두 개!',MOM_OK='맞아.';
function momOptionSubs(){for(const [id,ko] of [['#momFixSub',MOM_FIX],['#momOkSub',MOM_OK]]){const v=sub(ko),el=$(id);el.textContent=v;el.hidden=!v;}}
// force: 학교에서 「엄마 쪽지가 왔어요」를 눌러 온 학생 — 「나중에」로 미뤄 momSeen이어도 쪽지를 다시 연다.
async function momNote({force=false}={}){
  if((!force&&state.momSeen)||!$('#s-path').classList.contains('on'))return;
  state.momSeen=true;const r=bumpRun(),box=$('#mom'),ph=$('#momPhoto');
  momOptionSubs();ph.src=IMG.note1;$('#momList').innerHTML='';$('#momSub').textContent=sub('공부 잘 돼? 친구 잇어? 엄마도 한국말 해 볼래. 맞아?');$('#momSub').hidden=!$('#momSub').textContent;for(const id of ['#momActs','#momLater','#momBye'])$(id).hidden=true;
  box.hidden=false;$('#s-path').inert=true;void box.offsetWidth;box.classList.add('on');$('#momCard').focus({preventScroll:true});
  SND.sfx('pix_notification',.7);SND.level('bgm_campus',.2,.6);
  try{
    await sleep(reduce?0:1500);guard(r);
    $('#momActs').hidden=false;$('#momLater').hidden=false;
  }catch(e){if(e!==SKIP)throw e;}
}
async function momAnswer(fix){
  if($('#momActs').hidden)return;
  const r=bumpRun();state.momAnswer=fix?'fix':'ok';save({momAnswer:state.momAnswer,momAt:Date.now()});$('#momActs').hidden=true;$('#momLater').hidden=true;$('#momCard').focus({preventScroll:true});
  const b=document.createElement('div'),said=fix?MOM_FIX:MOM_OK,meaning=sub(said);b.className='mom-b';b.textContent=said;if(meaning){const s=document.createElement('small');s.textContent=meaning;b.append(s);}$('#momList').append(b);SND.felt('tap');
  try{
    await sleep(reduce?0:800);guard(r);
    const k=document.createElement('span');k.className='mom-read';k.dataset.l='읽음';k.textContent=L('읽음');$('#momList').append(k);
    await sleep(reduce?0:700);guard(r);
    $('#momBye').hidden=false;$('#momBye').focus({preventScroll:true});
  }catch(e){if(e!==SKIP)throw e;}
}
function momClose(){bumpRun();const box=$('#mom');box.classList.remove('on');$('#s-path').inert=false;SND.level('bgm_campus',.45,.8);SND.felt('page');setTimeout(()=>{box.hidden=true;($('#startEp2')||$('#startEp'))?.focus({preventScroll:true});},reduce?0:360);}
$('#momFix').onclick=()=>momAnswer(true);
$('#momOk').onclick=()=>momAnswer(false);
$('#momLater').onclick=()=>{state.momAnswer='later';save({momAnswer:'later',momAt:Date.now()});momClose();};
$('#momBye').onclick=momClose;
export {NO_FANS,litPeople,litSeats,litCount,nextStage,stageName,seatFans,crowdScene,drawCrowd,cineRoom,crowdLater,crowdStop,seatOrder,HALLS,FRIEND_LINES,cineLoad,drawCinema,hexA,coverPoint,paintFace,paintFans,sayLine,CC,ccReset,curtain,ccCopy,ccSpot,ccGo,ccNext,paintHall,fansSpot,renderFans,openFans,closeFans,relang,momMaybe,MOM_FIX,MOM_OK,momOptionSubs,momNote,momAnswer,momClose};
