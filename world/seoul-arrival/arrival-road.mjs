// 서울행 내 길 — 이야기 차례, 오디션 카드, 1화~8화 열기와 진도 칸, 내 4급 연결.
import {LANG,L} from './strings.mjs?v=86d905e43acb';
import {clubCall,clubWanted} from './club-call.mjs?v=c09e74c44baa';
import {내길이름,꿈바꾸기닫힘,꿈잠김글} from '../drama/s1/진도기록.mjs';
import {HOST,IMG,$,esc,reduce,sleep,fillLazy,ambient,state,held as heldRaw,save,DREAM,show,hooks} from './arrival-runtime.mjs?v=17c7c0a8c250';
import {SND} from './arrival-sound.mjs?v=9643499f9836';
import {PHOTO,photoAt,askPhoto,faceTile,openCardView} from './arrival-gate.mjs?v=407bce634bd9';
import {unpick} from './arrival-prologue.mjs?v=c176565aa832';
const litCount=(...a)=>hooks.litCount(...a);
const paintFans=(...a)=>hooks.paintFans(...a);
const cineLoad=(...a)=>hooks.cineLoad(...a);
const crowdScene=(...a)=>hooks.crowdScene(...a);
const seatFans=(...a)=>hooks.seatFans(...a);
const momMaybe=(...a)=>hooks.momMaybe(...a);
// 5화 최종 심사에 붙은 뒤(door)에는 꿈 바꾸기가 닫힌다. 누르면 고르는 화면 대신 「시즌 2에서 다시 고를 수 있어요」를 보인다(그룹 합류 설계 3-8).
function dreamLocked(){const n=$('#dreamLock');if(!n)return;n.textContent=L(꿈잠김글);n.hidden=false;requestAnimationFrame(()=>n.classList.add('on'));}
$('#changeDream').onclick=()=>{if(꿈바꾸기닫힘(held())){dreamLocked();return;}fillLazy('data-dream-src');unpick();$('#s-dream').classList.add('change');show('s-dream');};
$('#meBadge').onclick=()=>openCardView();

/* ══ 내 길 ══ */
const ROAD=[
  {t:'1화 · 개강 첫날',b:'학생 식당에서 길 묻기',goal:'위치 묻기'},
  {t:'2화 · 동아리 박람회',b:'동갑 친구와 말 놓기',goal:'반말로 바꾸기'},
  {dream:0,goal:'자기소개 하기',exam:1},
  {t:'3화 · 첫 당번',b:'동아리 카페에서 주문 받기',goal:'부탁하기',town:true},
  {t:'4화 · 아픈 날',b:'시험 전날, 병원에 가기',goal:'아픈 곳 말하기'},
  {dream:1,goal:'일정 맞추기',exam:2},
  {dream:2,goal:'의견 말하기'},
  {t:'5화 · 봄 축제',b:'고향 음식 부스 열고, 입구에서 표 확인하기',goal:'내 나라 설명하기'},
  {t:'6화 · 여름 MT',b:'소나기, 자전거, 숙소 앞 평상',goal:'제안하고 거절하기'},
  {shoot:true,goal:'경험 말하고 되묻기',exam:3},
  {t:'7화 · 가을',b:'사유서를 처음 쓰기',goal:'사정 설명하기'},
  {dream:3,goal:'격식 자리에서 나를 소개하기'},
  {dream:4,goal:'일정 변경 보고하기'},
  {t:'8화 · 가을 축제',b:'국제처에서 내 입으로 말하기',goal:'격식 있게 설득하기'},
  {dream:5,goal:'질문에 답하기'},
  {dream:6,goal:'무대 인사 3분',exam:4}
];
/* 꿈 장면과 오디션의 작은 사진: 장면마다 다른 자리를 보인다([너비 %, 자리, 다른 사진이면 그 이름]). 마지막은 촬영하는 날이다.
 * 아이돌은 데뷔 무대 사진과 꿈 바꾸기 사진에서, 배우는 촬영장 사진에서 고른다. 잠겨서 어두워진 64픽셀에서도 무엇인지 보이는 자리만 쓰고, 동그란 칸은 점만 가득한 자리를 피한다 */
const DOT_CROP={
  idol:{from:'idolGoal',at:[[376,'82% 33%'],[200,'89% 99%'],[376,'76% 22%'],[235,'7% 53%','idol'],[495,'49% 71%','idol'],[905,'79% 36%'],[200,'86% 64%','idol'],[362,'81% 31%','idol']]},
  actor:{from:'actor',at:[[190,'50% 55%'],[280,'30% 42%'],[240,'72% 60%'],[320,'50% 30%'],[220,'20% 70%'],[300,'78% 38%'],[170,'50% 50%'],[260,'40% 40%']]}
};
const dotArt=r=>{const {from,at}=DOT_CROP[state.dream],[size,spot,pic=from]=at[r.shoot?7:r.dream];return `background-image:url(${IMG[pic]});background-size:${size}%;background-position:${spot}`;};
/* 내 길에는 급 이름과 급 잠금을 두지 않는다(승급 오디션 설계 머리 12-13 줄, 내 4급 장 만들 것 6). 오디션은 이야기 장면으로 남는다.
 * 「지금 여기」와 잠김은 배열 위치가 아니라 칸의 차례로 정한다: 첫 화 칸(1화)이 지금 칸이고, 그 뒤 칸은 오디션까지 모두 잠긴다.
 * 3번째 오디션은 6화 뒤 촬영하는 날이고 두 꿈이 같은 한 판이다(그룹 합류 설계 3-4). */
function roadMarks(road){
  const here=road.findIndex(r=>typeof r?.t==='string'&&r.t.startsWith('1화 '));
  return road.map((r,i)=>({now:i===here,lock:here<0||i>here}));
}
const SHOOT_TITLE='촬영하는 날';
// 「내 길」의 이름도 모듈이 정한다: 합격 전 내 길, 5화 합격 뒤 아이돌 문 그룹 활동 일정, 배우 문 촬영 일정, ⑦ 합격 뒤 내 일정(그룹 합류 설계 3-7).
const ROAD_NAMES={'내 길':['내 길','내 길 보기','내 길로'],'그룹 활동 일정':['그룹 활동 일정','그룹 활동 일정 보기','그룹 활동 일정으로'],'촬영 일정':['촬영 일정','촬영 일정 보기','촬영 일정으로'],'내 일정':['내 일정','내 일정 보기','내 일정으로']};
// 2화부터 7화를 열고 돌아온 판은 부모 창의 지금 기록으로 본다(같은 판에서 5화를 합격했으면 앞 기록에는 문이 없다). 부모 창이 모르면 앞 기록의 이름 그대로다.
let roadNow=false;
function resetRoadNow(){roadNow=false;}
function syncRoadDoor(){
  if(state.replayOf)return false;
  let now=null;try{now=HOST?.roadName?.()||null;}catch{}
  const pinned=now==='그룹 활동 일정'?'idol':now==='촬영 일정'?'actor':null;
  const door=pinned||(now==='내 일정'?(state.held?.door||state.dream||'idol'):null);
  if(!door)return false;
  roadNow=true;
  const targetDream=pinned||state.held?.door||door;
  const dreamChanged=(targetDream==='idol'||targetDream==='actor')&&state.dream!==targetDream;
  if(state.held?.door!==door||(dreamChanged&&state.held?.dream!==targetDream))state.held={...(state.held||{}),door,dream:targetDream};
  if(dreamChanged){state.dream=targetDream;document.body.dataset.dream=targetDream;}
  return dreamChanged;
}
const held=()=>{syncRoadDoor();return heldRaw();};
function roadNames(){let n='내 길';try{n=내길이름(held());}catch{}if(roadNow&&n!=='내 일정')try{const now=HOST?.roadName?.();if(now!=='내 길'&&Object.prototype.hasOwnProperty.call(ROAD_NAMES,now))n=now;}catch{}return ROAD_NAMES[n]||ROAD_NAMES['내 길'];}
function paintRoadName(){
  const dreamChanged=syncRoadDoor();
  const [name,see,back]=roadNames().map(k=>L(k));
  $('#s-path')?.setAttribute('aria-label',name);
  if($('#toPath'))$('#toPath').textContent=see;
  for(const id of ['#backPath','#momBye'])if($(id))$(id).textContent=back;
  $('#fansBack')?.setAttribute('aria-label',back);
  const lock=$('#dreamLock');if(lock&&!lock.hidden)lock.textContent=L(꿈잠김글);   // 잠김 안내가 떠 있을 때 화면 언어를 바꿔도 따라간다
  if(dreamChanged){
    if($('#road')?.querySelector('.steps'))relangRoad();
    if($('#s-path')?.classList.contains('on'))ambient(IMG[state.dream+'Goal']);
    hooks.refreshCard?.();
    hooks.relangFans?.();
  }
}
const LOCK_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
function examCard(r,D,locked){
  const title=r.shoot?L(SHOOT_TITLE):L(D.scenes[r.dream]);
  const soon=r.exam===1&&r.soon!=='';   // 2화가 아직 없어 첫 오디션도 곧 열린다 — 잠긴 채로 보인다. 2화를 열면 paintEp2가 글을 갈아 준다(빈 글이면 줄을 뺀다)
  return `<div class="exam${locked?' locked':''}"><div class="ex-card"><span class="ph" style="${dotArt(r)}"></span><span class="ex-txt"><small>${L('오디션')}</small><b>${title}</b><em>${L(r.goal)}</em>${soon?`<span class="town">${L(r.soon||'곧 열려요')}</span>`:''}</span></div></div>`;
}
// 내 길 머리의 내 사진. 내 사진이 아직 없으면(현상 중 · 지움) 이름 첫 글자로 둔다.
function paintBadge(){
  const b=$('#meBadge'),face=state.look&&(!state.look.mine||PHOTO.url)?state.look:null;
  b.classList.toggle('face',!!face);
  b.innerHTML=face?faceTile(face,44,44,.66):state.name&&/[가-힣]/.test(state.name[0])?`<span style="font-size:19px;font-weight:680;color:#fff">${esc(state.name[0])}</span>`:`<svg viewBox="0 0 24 24"><use href="#${state.dream==='actor'?'seat':'stick'}"/></svg>`;
}
// 길의 한 칸. side는 글이 놓이는 쪽(짝수면 오른쪽), tail은 칸 글 끝에 붙는 줄이다.
function roadNode(r,D,{now,lock},side,tail='',extra=''){
  const cls=['node',side%2?'l':'r'];
  if(r.dream!=null)cls.push('dn');if(now)cls.push('now');if(lock)cls.push('locked');if(extra)cls.push(extra);
  const title=r.dream!=null?L('꿈 장면'):L(r.t),body=r.dream!=null?L(D.scenes[r.dream]):L(r.b);
  const dot=r.dream!=null?`<span class="dot" style="${dotArt(r)}"></span>`:`<span class="dot">${now?L('지금'):L('{n}화',{n:(r.t.match(/^(\d+)화/)||[])[1]})}</span>`;
  return `<div class="${cls.join(' ')}"><span class="txt"><small>${now?`<span class="nw here">${L('지금 여기')}</span>`:''}<span class="nw">${title}</span></small><b>${body}</b><span class="tags"><em>${L(r.goal)}</em>${tail}</span></span>${dot}</div>`;
}
const townLine=ko=>`<span class="town">${L(ko)}</span>`,doneTag=ko=>`<span class="done-tag">${L(ko)}</span>`;
// 싱크타운을 처음 듣는 학생도 무엇이 열리는지 알게 이름 밑에 한 줄 풀어 준다(12-17 맹검 390이 「싱크타운이 열려요」를 이해 못 함으로 짚었다)
const townOpen=()=>`${townLine('싱크타운이 열려요')}<span class="town-sub">${L('걸으며 말하는 마을')}</span>`;
// 맨 아래 단추 묶음. 2화를 열 수 있는 학생의 큰 단추는 2화이고, 학교로 가기와 1화 다시 하기는 그 아래 작은 단추다(장 261215-LIFE-seoul-drama-ep2-play).
// 3화를 시작하거나 이어 할 수 있으면 지금 할 화인 3화가 큰 단추다(장 261217-LIFE-seoul-drama-ep3-play). 2화를 다시 하던 판은 2화 칸의 단추로 잇는다.
// 4화부터도 같다: 시작하거나 이어 할 수 있는 가장 뒤의 화가 큰 단추다(장 261219-LIFE-seoul-drama-ep4-5-play). later는 LATER 차례의 칸 값들이다.
function roadStart(cell=null,cell3=null,later=[]){
  const home=()=>L(HOST?.school?.()?'학교로 가기':HOST?.front?.()?'오늘 마무리하기':'우리 동네로'),again=`<button class="back-btn" id="startEp" type="button">${L('1화 다시 하기')}</button>`;
  for(const [c,id,ep,go,scene] of [...LATER.map((e,k)=>[later[k],`startEp${e.n}`,`${e.n}화`,`${e.n}화 시작`,c=>laterScene(e,c)]).reverse(),[cell3,'startEp3','3화','3화 시작',ep3Scene]])if(c?.state==='start'||c?.state==='continue'){
    const at=c.state==='continue'?scene(c):'';
    return `<button class="go-btn" id="${id}" type="button">${L(at?'이어 하기':go)}</button>${at?`<p>${L(ep)} · ${L(at)}</p>`:''}<button class="back-btn" id="goHome" type="button">${home()}</button>${again}`;
  }
  if(cell?.state==='start'||cell?.state==='continue'){
    const at=cell.state==='continue'?ep2Scene(cell):'';
    return `<button class="go-btn" id="startEp2" type="button">${L(at?'이어 하기':'2화 시작')}</button>${at?`<p>${L('2화')} · ${L(at)}</p>`:''}<button class="back-btn" id="goHome" type="button">${home()}</button>${again}`;
  }
  return episodeDone()||ep2Opens(cell)?`<button class="go-btn" id="goHome" type="button">${home()}</button>${again}`:`<button class="go-btn" id="startEp" type="button">${L('1화 시작')}</button><p>${L('한 장면 5분 남짓 · 상대가 먼저 말을 걸어요')}</p>${HOST?.front?.()&&clubWanted()?'':`<button class="back-btn" id="goHome" type="button">${L(HOST?.front?.()?'오늘은 여기까지':'우리 동네 먼저 둘러보기')}</button>`}`;
}
let startShown='';
function buildRoad(){
  buildRoad._club?.dispose?.();buildRoad._club=null;
  paintRoadName();const D=DREAM[state.dream];
  const lockNote=$('#dreamLock');if(lockNote){lockNote.hidden=true;lockNote.classList.remove('on');}
  $('#lightNum').textContent=litCount();$('#lightIcon').setAttribute('href',state.dream==='actor'?'#seat':'#stick');paintFans();
  $('#dreamChip').textContent=L(D.chip);$('#whoName').textContent=state.name||L('유학생');
  paintBadge();
  // 내 사진 주소는 5분이면 만료된다 — 4분 넘게 지났으면(1화를 하고 돌아옴 등) 새 주소를 받아 머리를 다시 그린다
  if(state.look?.mine&&HOST?.photo&&Date.now()-photoAt>240000)void askPhoto(0);
  let side=0;const rows=[],marks=roadMarks(ROAD);
  ROAD.forEach((r,i)=>{
    const {now,lock}=marks[i];
    if(r.exam){rows.push(examCard(r,D,lock));return;}
    const soon=r.t&&r.t.startsWith('2화');
    rows.push(roadNode(r,D,{now,lock},side++,`${soon?townLine('곧 열려요'):''}${r.town?townOpen():''}${now&&episodeDone()?doneTag('1화 끝'):''}`));
  });
  // 1화가 맨 위이고 데뷔 무대가 길 끝이다(유호님 12-22 「위에서 아래로」). 단추 묶음은 바닥에 떠 있다(style.css .start)
  $('#road').innerHTML=`<div class="steps">${rows.join('')}</div><div class="goal"><img src="${IMG[state.dream+'Goal']}" alt=""><div class="goal-copy"><i>${L(D.goalEn)}</i><b>${L(D.goal)}</b><span>${L(D.goalSub)}</span><span class="lock">${LOCK_SVG}${L('8화를 마치면 열려요')}</span>${keep4Line()}</div></div>`
    +`<div class="start">${startShown=roadStart()}</div>`;
  const k4=$('#keep4Line');if(k4)k4.onclick=openKeep4;
  $('#startEp').onclick=playScene;const goHome=$('#goHome');if(goHome)goHome.onclick=leave;else if(!buildRoad._quietClub)buildRoad._club=clubCall({lang:LANG,felt:k=>SND.felt(k),calm:()=>reduce,leave});   // 동아리장 알림(club-call.mjs, 11-24)
  $('#road').classList.toggle('calm',!!state.ringShown);state.ringShown=true;
  paintEp2();
}
/* ══ 내 길의 2화 칸(장 261215-LIFE-seoul-drama-ep2-play 「누가 언제 2화를 여나」) ══
 * 열림 표의 답은 부모 창의 HOST.ep2.cell() 하나만 쓰고 틀은 따로 셈하지 않는다(synk-world-app/season1-host.mjs). 값은 {state, scene, reason}이다.
 * 스위치가 닫혀 있거나 통로가 없으면 null이고, 그때 내 길과 객석은 위에서 그린 1화까지의 모양 그대로다. */
const EP2='s1e02',EP2_LOADING=Object.freeze({state:'wait',scene:null,reason:'불러오는중'});
const EP2_SCENES=['밥 먹었어요?','동아리 박람회','1차 오디션','잘못 보낸 톡','한 번 더'];
// ep2Shown: 지금 그려 둔 값, ep2Busy: 학생이 「다시 불러오기」를 눌러 기다리는 중
let ep2Shown=null,ep2Busy=false;
const ep2Cell=()=>{try{return HOST?.ep2?.cell?.()||null;}catch{return null;}};
const ep2Now=()=>ep2Busy?{...EP2_LOADING,busy:true}:ep2Cell();
const ep2Opens=c=>['start','continue','done'].includes(c?.state);
// 기다리는 동안 그린 단추와, 기다림이 끝났는데 기록이 아직 불러오는 중인 줄은 값이 같아도 다르게 그렸으므로 busy까지 견준다
const ep2Same=(a,b)=>a?.state===b?.state&&a?.scene===b?.scene&&a?.reason===b?.reason&&!!a?.busy===!!b?.busy;
const ep2Scene=c=>EP2_SCENES[c.scene-1]||EP2_SCENES[0];
// 칸 아래의 줄(note)과 단추(go). 단추가 없는 값은 누를 것이 없는 때다.
function ep2Words(c){
  if(c.state==='start')return {go:'2화 시작'};
  if(c.state==='continue')return {go:'이어 하기',at:ep2Scene(c)};
  if(c.state==='done')return {done:'2화 끝',go:'다시 하기'};
  if(c.state==='saved')return {go:'저장된 내 길에서 이어 보기'};
  if(c.state==='login')return {go:'로그인하면 2화가 이어져요'};
  if(c.state==='locked')return {note:'1화를 마치면 열려요'};
  if(c.reason==='고를것있음')return {go:'이어 갈 기록을 골라 주세요'};
  if(c.reason==='읽지못함')return {note:'내 진도를 불러오지 못했어요',go:'다시 불러오기'};
  return ep2Busy?{go:'내 진도를 불러오고 있어요'}:{note:'내 진도를 불러오고 있어요'};
}
/* ══ 내 길의 3화 칸(장 261217-LIFE-seoul-drama-ep3-play 「누가 언제 3화를 여나」) ══
 * 답은 부모 창의 HOST.ep3.cell() 하나만 쓴다. 3화 스위치가 닫혀 있거나 3화를 모르는 옛 다리면 null이고, 그때 3화 칸은 2화 때 모양(곧 열려요, 싱크타운이 열려요) 그대로다.
 * 기록은 하나라 「다시 불러오기」를 기다리는 동안(ep2Busy)은 두 칸이 함께 기다린다. 저장하지 않는 판, 고를 것, 읽지 못함은 2화 칸과 같은 글과 단추다. */
const EP3='s1e03';
const EP3_SCENES=['첫 당번','사장님 나오셨습니다','냉장고 포스트잇','빈 연습실','한 번 더'];
let ep3Shown=null;
const ep3Cell=()=>{try{return HOST?.ep3?.cell?.()||null;}catch{return null;}};
const ep3Now=()=>{const c=ep3Cell();return c&&ep2Busy?{...EP2_LOADING,busy:true}:c;};
const ep3Scene=c=>EP3_SCENES[c.scene-1]||EP3_SCENES[0];
// 손님의 3화 칸은 지금처럼 「곧 열려요」이고(2화부터 로그인이 필요하다), 2화를 마치지 않은 계정은 「2화를 마치면 열려요」다. 둘 다 누를 것이 없다.
function ep3Words(c){
  if(c.state==='locked')return {note:c.reason==='손님'?'곧 열려요':'2화를 마치면 열려요'};
  if(c.state==='start')return {go:'3화 시작'};
  if(c.state==='continue')return {go:'이어 하기',at:ep3Scene(c)};
  if(c.state==='done')return {done:'3화 끝',go:'다시 하기'};
  return ep2Words(c);
}
/* ══ 내 길의 4화부터의 칸(장 261219-LIFE-seoul-drama-ep4-5-play, 장 261220-LIFE-seoul-drama-ep6-8-play 「누가 언제 여나」) ══
 * 3화 칸과 같다. 답은 HOST.ep4.cell(), HOST.ep5.cell() …이고, 그 화의 스위치가 닫혔거나 그 화를 모르는 옛 다리면 null이라 그 칸은 지금 모양 그대로다.
 * 앞 화를 마치지 않은 계정의 4화 칸은 「3화를 마치면 열려요」다. 5화부터의 칸은 앞 화가 열렸을 때만 「{앞 화}를 마치면 열려요」이고, 그 전에는 손님처럼 「곧 열려요」다.
 * 화를 더 열 때는 이 표에 한 줄을 더하고 strings.mjs에 그 화의 글을 넣는다. 장면 이름은 그 화 강의 자료의 장면 이름과 같은 글이다(seoul-ep45-road.test.mjs가 대조한다). */
const EP4='s1e04',EP5='s1e05',EP6='s1e06',EP7='s1e07',EP8='s1e08';
const EP4_SCENES=['열','병원','2차 오디션','밤 연습실과 3시 14분','만두와 명단','한 번 더'];
const EP5_SCENES=['노래방','최종 심사','두 「연기」','고향 음식 부스','공연장 입구','국제처 전화','그날 밤의 방','한 번 더'];
const EP6_SCENES=['첫 연습','답장은 「ㅇㅇ」','바다, 그리고 카페 문','그날 밤의 방','촬영 전','옥상, 첫 빈 줄','옥상, 진짜 이유','한 번 더'];
const EP7_SCENES=['아침 전화와 저녁 자리','바뀐 일정','한 번만 더','세 번 빠지면','연습실 문 앞, 그리고 사유서','바보야','문 닫은 식당','한 번 더'];
const EP8_SCENES=['국제처','철거 유예','발표','출연자 입구와 인터뷰','한 번에','맨 앞 가운데 자리','무대 인사, 통역 없이','같이 먹자','한 번 더'];
// title과 what은 장면 카드의 제목과 밑글(처음이면 길 칸의 글)이다
const LATER=[
  {ep:EP4,n:4,scenes:EP4_SCENES,title:'아픈 날',what:'시험 전날, 병원에 가기'},
  {ep:EP5,n:5,scenes:EP5_SCENES,title:'봄 축제',what:'고향 음식 부스 열고, 입구에서 표 확인하기'},
  {ep:EP6,n:6,scenes:EP6_SCENES,title:'여름 MT',what:'소나기, 자전거, 숙소 앞 평상'},
  {ep:EP7,n:7,scenes:EP7_SCENES,title:'가을',what:'사유서를 처음 쓰기'},
  {ep:EP8,n:8,scenes:EP8_SCENES,title:'가을 축제',what:'국제처에서 내 입으로 말하기'},
];
let laterShown=LATER.map(()=>null);   // 지금 그려 둔 값(표의 차례)
const laterOf=ep=>LATER.find(e=>e.ep===ep)??null;
const laterCell=e=>{try{return HOST?.[`ep${e.n}`]?.cell?.()||null;}catch{return null;}};
const laterNow=e=>{const c=laterCell(e);return c&&ep2Busy?{...EP2_LOADING,busy:true}:c;};
const laterScene=(e,c)=>e.scenes[c.scene-1]||e.scenes[0];
// before: 앞 화의 칸 값(4화는 보지 않는다)
function laterWords(e,c,before=null){
  if(c.state==='locked')return {note:c.reason!=='손님'&&(e.n===4||ep2Opens(before))?`${e.n-1}화를 마치면 열려요`:'곧 열려요'};
  if(c.state==='start')return {go:`${e.n}화 시작`};
  if(c.state==='continue')return {go:'이어 하기',at:laterScene(e,c)};
  if(c.state==='done')return {done:`${e.n}화 끝`,go:'다시 하기'};
  return ep2Words(c);
}
// 칸 끝의 줄(끝 표시, 알림 줄, 칸의 단추). 단추는 「내 길」 말이 줄 끝에서 갈라지지 않게 묶는다.
function stepTail(w,id){
  return `${w.done?doneTag(w.done):''}${w.note?townLine(w.note):''}${w.go?`<button class="ep2-go" id="${id}" type="button"${ep2Busy?' aria-disabled="true"':''}>${L(w.go).replace(/내 길\S*/,'<span class="nw">$&</span>')}${w.at?`<small>${L(w.at)}</small>`:''}</button>`:''}`;
}
// 그려 둔 길 위에 2화부터의 화 때문에 달라지는 칸만 갈아 끼운다: 1화, 2화, 첫 오디션, 3화, 4화부터의 칸과 맨 아래 단추 묶음.
function paintEp2(){
  const cell=ep2Now(),steps=$('#road .steps');ep2Shown=cell;if(!cell||!steps)return;
  const cell3=ep3Now();ep3Shown=cell3;
  const later=laterShown=LATER.map(laterNow),says=LATER.map((e,k)=>later[k]&&laterWords(e,later[k],later[k-1])),spotOf=n=>ROAD.findIndex(r=>r.t?.startsWith(`${n}화 `));
  const top=later.reduce((last,c,k)=>ep2Opens(c)?k:last,-1),exam2=ROAD.findIndex(r=>r.exam===2),final=ROAD.findIndex(r=>r.dream===2),shoot=ROAD.findIndex(r=>r.shoot),dinner=ROAD.findIndex(r=>r.dream===3),moved=ROAD.findIndex(r=>r.dream===4),interview=ROAD.findIndex(r=>r.dream===5),greeting=ROAD.findIndex(r=>r.dream===6);   // top: 열린 가장 뒤의 화(표의 자리, 없으면 -1)
  const openFrom=n=>LATER.some((e,k)=>e.n>=n&&ep2Opens(later[k])),been=(n,scene)=>{const k=LATER.findIndex(e=>e.n===n),c=later[k];return !!state.best[LATER[k].ep]||c?.state==='done'||c?.again===true||(c?.state==='continue'&&c.scene>scene);};
  const D=DREAM[state.dream],open=ep2Opens(cell),open3=ep2Opens(cell3),marks=roadMarks(ROAD),say=ep2Words(cell),say3=cell3&&ep3Words(cell3),spots=[...steps.children];
  const first=ROAD.findIndex(r=>r.t?.startsWith('1화 ')),two=ROAD.findIndex(r=>r.t?.startsWith('2화 ')),three=ROAD.findIndex(r=>r.t?.startsWith('3화 ')),exam=ROAD.findIndex(r=>r.exam===1);
  if(open){marks[first]={now:false,lock:false};marks[two]={now:true,lock:false};}else if(say.go)marks[two]={now:false,lock:false};
  // 3화를 시작하거나 이어 하거나 마쳤으면 지금 칸은 3화다. 2화 칸은 「2화 끝」과 「다시 하기」를 그대로 둔다
  if(open3){marks[first]={now:false,lock:false};marks[two]={now:false,lock:false};marks[three]={now:true,lock:false};}else if(say3?.go)marks[three]={now:false,lock:false};
  // 4화부터도 같다. 지금 칸은 시작하거나 이어 하거나 마친 가장 뒤의 화 하나이고, 그 앞 칸은 잠기지 않는다
  if(top>=0)for(const i of [first,two,three])marks[i]={now:false,lock:false};
  LATER.forEach((e,k)=>{if(k<=top)marks[spotOf(e.n)]={now:k===top,lock:false};else if(says[k]?.go)marks[spotOf(e.n)]={now:false,lock:false};});
  const side=i=>ROAD.slice(0,i).filter(r=>!r.exam).length,put=(i,html)=>{spots[i].outerHTML=html;};
  put(first,roadNode(ROAD[first],D,marks[first],side(first),open||episodeDone()?doneTag('1화 끝'):''));
  put(two,roadNode(ROAD[two],D,marks[two],side(two),stepTail(say,'ep2Go'),'ep2'));
  // 첫 오디션은 2화의 셋째 장면이다. 이번 판에서 거기를 지났거나 3화가 열렸으면 만나자는 말을 거둔다.
  const met=cell.state==='done'||(cell.state==='continue'&&cell.scene>3)||open3||top>=0;
  put(exam,examCard({...ROAD[exam],soon:met?'':'2화에서 만나요'},D,!met));
  // 3화가 열리면 3화 칸의 「싱크타운이 열려요」를 내리고 화의 상태만 보인다. 3화를 마쳤으면 4화 칸이 「곧 열려요」다
  put(three,roadNode(ROAD[three],D,marks[three],side(three),say3?stepTail(say3,'ep3Go'):townLine('곧 열려요')+(ROAD[three].town?townOpen():''),say3?'ep3':''));
  // 다시 그릴 때 지난 답의 「곧 열려요」가 남지 않게 4화부터의 칸도 늘 갈아 끼운다(앞 화를 마치지 않았으면 처음 그린 모양과 같다)
  // 그 화의 다리가 있으면 그 칸은 화의 상태를 보인다. 앞 화를 마쳤는데 그 화의 다리가 없으면 「곧 열려요」다(표의 다음 화 칸도 같다)
  LATER.forEach((e,k)=>{const i=spotOf(e.n),before=k?later[k-1]:cell3;put(i,roadNode(ROAD[i],D,marks[i],side(i),says[k]?stepTail(says[k],`ep${e.n}Go`):before?.state==='done'?townLine('곧 열려요'):'',says[k]?`ep${e.n}`:''));});
  {const i=spotOf(LATER[LATER.length-1].n+1);if(i>=0)put(i,roadNode(ROAD[i],D,marks[i],side(i),later[later.length-1]?.state==='done'?townLine('곧 열려요'):''));}
  // 2차 오디션은 4화의 셋째 장면이다. 이번 판에서 거기를 지났거나 5화가 열렸으면 그 칸도 잠기지 않는다. 최종 심사 칸은 5화가 열리면 지금 칸 앞이라 잠기지 않는다
  // 촬영하는 날은 6화의 뒤 부분(다섯째 장면부터)이다. 거기에 들어섰거나 7화가 열렸으면 잠기지 않는다
  put(exam2,examCard(ROAD[exam2],D,!(been(4,3)||openFrom(5))));
  put(final,roadNode(ROAD[final],D,{now:false,lock:!openFrom(5)},side(final)));
  put(shoot,examCard(ROAD[shoot],D,!(been(6,4)||openFrom(7))));
  // 7화의 꿈 장면 둘은 첫째 장면(저녁 자리)과 둘째 장면(바뀐 일정)이다. 그 장면을 지났거나 8화가 열렸으면 잠기지 않는다
  put(dinner,roadNode(ROAD[dinner],D,{now:false,lock:!(been(7,1)||openFrom(8))},side(dinner)));
  put(moved,roadNode(ROAD[moved],D,{now:false,lock:!(been(7,2)||openFrom(8))},side(moved)));
  // 8화의 꿈 장면 둘은 넷째 장면(인터뷰)과 일곱째 장면(무대 인사)이다
  put(interview,roadNode(ROAD[interview],D,{now:false,lock:!been(8,4)},side(interview)));
  put(greeting,examCard(ROAD[greeting],D,!been(8,7)));
  const go=$('#ep2Go');if(go){go.onclick=()=>void ep2Press();$('#road .ep2 .dot').onclick=()=>go.click();}
  const go3=$('#ep3Go');if(go3){go3.onclick=()=>void ep2Press(EP3);$('#road .ep3 .dot').onclick=()=>go3.click();}
  for(const e of LATER){const goN=$(`#ep${e.n}Go`);if(goN){goN.onclick=()=>void ep2Press(e.ep);$(`#road .ep${e.n} .dot`).onclick=()=>goN.click();}}
  // 맨 아래 묶음은 글이 달라질 때만 바꾼다(동아리장 알림이 1화 단추에 걸려 있다 — club-call.mjs)
  const html=roadStart(cell,cell3,later);if(html===startShown)return;
  $('#road .start').innerHTML=startShown=html;
  const go2=$('#startEp2'),start3=$('#startEp3'),home=$('#goHome');if(go2)go2.onclick=()=>void ep2Press();if(start3)start3.onclick=()=>void ep2Press(EP3);
  for(const e of LATER){const start=$(`#startEp${e.n}`);if(start)start.onclick=()=>void ep2Press(e.ep);}if(home)home.onclick=leave;$('#startEp').onclick=playScene;
}
// 부모 창이 「기록의 상태가 바뀌었다」고 알렸다(__seoulFrame.refresh): 값이 달라졌을 때만 2화 칸을 다시 그리고, 보던 자리와 자판 초점은 그대로 둔다.
function ep2Refresh(){
  paintRoadName();
  const road=$('#road');if(!road.querySelector('.steps')||ep2Same(ep2Shown,ep2Now())&&ep2Same(ep3Shown,ep3Now())&&LATER.every((e,k)=>ep2Same(laterShown[k],laterNow(e))))return;
  const held=road.contains(document.activeElement)?document.activeElement.id:'',still=!roadLeft;
  // 멈춘 자리 그대로면 다시 고른 자리로 옮기고, 움직였으면 맨 위에 보이던 칸이 그 자리에 남게 한다(위 칸의 높이가 달라져도)
  const parts=()=>[...road.querySelectorAll('.steps>*,.goal')],edge=road.getBoundingClientRect().top+16,seen=parts().findIndex(e=>e.getBoundingClientRect().bottom>edge),was=parts()[seen]?.getBoundingClientRect().top;
  paintEp2();if(still)road.scrollTop=roadRest(road);else if(seen>=0)road.scrollTop+=parts()[seen].getBoundingClientRect().top-was;
  // 사라진 단추의 초점은 같은 화의 남은 단추로 먼저 넘긴다
  const n=(/^(?:ep|startEp)(\d)/.exec(held)||[])[1]||'2',near=[`#ep${n}Go`,`#startEp${n}`,...[2,3,...LATER.map(e=>e.n)].flatMap(k=>[`#ep${k}Go`,`#startEp${k}`])];
  if(held&&!road.contains(document.activeElement))['#'+held,...near,'#goHome','#startEp'].map(id=>$(id)).find(Boolean)?.focus({preventScroll:true});
}
// 누르는 순간 칸 값을 다시 묻는다. 그사이 기록이 달라졌으면 움직이지 않고 지금 답을 보인다(여는 세 값끼리는 그대로 연다). ep가 3화나 그 뒤면 그 화 칸의 일이다.
async function ep2Press(ep=EP2){
  if(ep2Busy||playing||leaving2)return;
  const e=laterOf(ep),[bridge,read,shown,play]=e?[HOST?.[`ep${e.n}`],()=>laterCell(e),laterShown[LATER.indexOf(e)],cell=>playLater(ep,cell)]:ep===EP3?[HOST?.ep3,ep3Cell,ep3Shown,playEp3]:[HOST?.ep2,ep2Cell,ep2Shown,playEp2];
  const cell=read(),kind=c=>ep2Opens(c)?'open':`${c?.state}/${c?.reason}`;
  if(!cell||kind(cell)!==kind(shown)){ep2Refresh();return;}
  if(cell.reason==='불러오는중'){ep2Refresh();return;}   // 기록을 불러오는 중에는 누를 것이 없다(남은 단추를 눌러도 다시 불러오지 않는다)
  if(ep2Opens(cell))return play(cell);
  // 저장된 내 길: 부모 창이 이 틀을 닫고 저장된 기록으로 새 틀을 연다. 「학교로 가기」와 달리 서울행을 마친 것으로 적지 않는다.
  if(cell.state==='saved'){let gone=false;try{gone=bridge.saved()===true;}catch{}if(gone){leaving2=true;SND.stopAll(.5);}return;}
  if(cell.state==='login'){try{bridge.login();}catch{}return;}
  if(cell.reason==='고를것있음'){let shown=false;try{shown=bridge.choose()===true;}catch{}if(shown)return;}
  // 읽지 못했거나, 다른 창에서 이미 골라 고를 것이 없다: 다시 불러온 뒤 그 답을 보인다
  ep2Busy=true;ep2Refresh();
  try{await bridge.recheck();}catch{}
  ep2Busy=false;ep2Refresh();
}
function leave(){if(leaving2)return;leaving2=true;SND.stopAll(.5);save({stage:'left'});HOST?.leave?.();}
// 목표 칸 아래 「내 4급」 줄(내 4급 장 만들 것 6, 체계 설계 5-5). 셸 다리가 keep4를 줄 때만 보인다 — 다리가 없는 창이나 학교를 열 수 없는 계정이면 숨는다.
// 「학교로 가기」(leave)와 달리 서울행을 마친 것으로 적지 않는다(stage:'left'를 쓰지 않는다). 학교를 여는 일은 다리가 한다.
function keep4Line(){return typeof HOST?.keep4==='function'?`<button class="keep4-line" id="keep4Line" type="button"><span>${L('내 4급')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`:'';}
function openKeep4(){if(leaving2)return;const open=HOST?.keep4;if(typeof open!=='function')return;leaving2=true;let ok=false;try{ok=open()!==false;}catch{}if(ok)SND.stopAll(.5);else leaving2=false;}
let leaving2=false;
// 길이 멈출 자리. 1화가 맨 위이고, 지금 할 화의 칸이 떠 있는 단추 묶음(.start) 위로 다 보이는 자리다.
// 맨 위에서 보이면 맨 위, 아니면 바로 앞 칸을 위에 두고, 그래도 다 보이지 않으면 그 칸을 위에 둔다.
// 늘 칸의 머리에 맞춰 서서 위 가장자리 흐림(style.css .road의 16px)에 글 줄이 반쯤 걸리지 않는다(칸 사이는 26px).
let restAt=NaN,restSize='',roadLeft=true;   // 멈출 자리, 그 자리를 고른 때의 길 크기, 학생이 그 자리를 떠났나(아직 멈춘 적이 없을 때도 떠난 것으로 본다)
const roadSize=r=>`${r.scrollHeight}/${r.clientHeight}`;
function roadRest(r){restAt=restSpot(r);restSize=roadSize(r);roadLeft=false;return restAt;}
// 떠 있는 단추 묶음이 길 바닥을 가리는 높이. 가로로 돌린 폰에서는 큰 단추만 떠 있다(style.css .start)
function roadFloat(r){const box=r.querySelector('.start');if(!box||box.offsetHeight)return box?.offsetHeight??0;const go=box.querySelector('.go-btn');return go?go.offsetHeight+16:0;}
function restSpot(r){
  const spots=[...r.querySelectorAll('.steps>*')],max=Math.max(0,r.scrollHeight-r.clientHeight);if(!spots.length||!max)return 0;
  // 로그인, 기록 고르기, 다시 불러오기, 저장된 내 길은 그 칸의 단추로만 할 수 있다(단추 묶음에 없다). 그때는 그 칸이 보일 칸이다
  const own=[ep2Shown,ep3Shown,...laterShown].findIndex(c=>['login','saved','wait'].includes(c?.state)),has=name=>spots.findIndex(e=>e.classList.contains(name));
  const goal=Math.max(0,own>=0?has(`ep${own+2}`):has('now')),o=r.getBoundingClientRect().top-r.scrollTop;
  const at=i=>i?Math.floor(spots[i].getBoundingClientRect().top-o-20):0,room=r.clientHeight-roadFloat(r),end=spots[goal].getBoundingClientRect().bottom-o;
  let i=[0,goal-1].find(k=>k>=0&&end<=at(k)+room)??goal;
  while(i>0&&at(i)>max)i--;   // 길 끝에 닿아 더 내려갈 수 없으면 그 위에서 칸의 머리에 맞는 자리다
  return at(i);
}
// 꿈 바꾸기에서 돌아오면 길을 새로 그린다. 멈출 자리는 늘 다시 고르고,
// 멈춘 자리에 있었으면 그 자리로, 움직였으면 보던 자리로 돌아간다.
function roadBack(){const r=$('#road'),top=r.scrollTop,left=roadLeft;buildRoad();show('s-path');roadRest(r);r.scrollTop=left?top:restAt;roadLeft=left;}
function relangRoad(){
  const r=$('#road');if(!r?.querySelector('.steps'))return;
  const top=r.scrollTop,left=roadLeft,lockOn=!!($('#dreamLock')&&!$('#dreamLock').hidden);
  const active=document.activeElement,focusId=active&&active!==document.body?active.id:'';
  const inRoad=!!(focusId&&r.contains?.(active)&&active.getBoundingClientRect);
  const parts=()=>r.querySelectorAll?[...r.querySelectorAll('.steps>*,.goal')]:[];
  const rTop=r.getBoundingClientRect?.().top??0;
  const anchorWas=inRoad?active.getBoundingClientRect().top:null;
  const seen=!inRoad&&left?parts().findIndex(e=>e.getBoundingClientRect().bottom>rTop+16):-1;
  const seenWas=seen>=0?parts()[seen].getBoundingClientRect().top:null;
  const quiet=!!($('#s-path')&&!$('#s-path').classList.contains('on'));
  try{buildRoad._quietClub=quiet;buildRoad();}finally{buildRoad._quietClub=false;}
  if(lockOn)dreamLocked();
  roadRest(r);
  if(!left){r.scrollTop=restAt;roadLeft=false;}
  else{
    r.scrollTop=top;
    const nextFocus=focusId?$('#'+focusId):null;
    if(inRoad&&nextFocus&&r.contains?.(nextFocus)&&nextFocus.getBoundingClientRect){
      r.scrollTop+=nextFocus.getBoundingClientRect().top-anchorWas;
      const rb=r.getBoundingClientRect(),fb=nextFocus.getBoundingClientRect(),minTop=rb.top+20,safeBottom=rb.bottom-Math.max(20,roadFloat(r)-16);
      if(fb.bottom>safeBottom)r.scrollTop+=fb.bottom-safeBottom;
      else if(fb.top<minTop)r.scrollTop-=minTop-fb.top;
    }else if(seen>=0&&parts()[seen])r.scrollTop+=parts()[seen].getBoundingClientRect().top-seenWas;
    roadLeft=true;
  }
  if(focusId)$('#'+focusId)?.focus({preventScroll:true});
}
// 멈춘 뒤에 창 크기나 방향이 바뀌거나 글꼴이 늦게 들어와 줄 높이가 달라지면 멈출 자리를 다시 고른다. 학생이 움직인 뒤에는 그대로 둔다.
// 길 크기가 멈출 자리를 고른 때와 다르면 판정하지 않는다. 길이 짧아지면 자리가 저절로 당겨지고, 길어진 뒤에는 옛 자리 곁을 지나는 것만으로 멈춘 것이 되기 때문이다.
function roadAgain(){const r=$('#road');if(!roadLeft)r.scrollTop=roadRest(r);}
$('#road').addEventListener('scroll',()=>{const r=$('#road');if(roadSize(r)===restSize)roadLeft=Math.abs(r.scrollTop-restAt)>=2;},{passive:true});
if(typeof ResizeObserver==='function')new ResizeObserver(roadAgain).observe($('#road'));
document.fonts?.addEventListener?.('loadingdone',roadAgain);
/* ══ 장면 → 객석 ══
 * 실제 1화는 시범판 틀 하나(식당 장면 → 테이크 2 → 새 상황 → 오늘 기록)다. 시범판을 끊을 수 없으니 카드 → 틀 → 회 끝 객석 한 번으로 잇고,
 * 객석은 세 박자로 켠다(장면에서 말한 줄 · 테이크 2 · 새 상황). 불빛은 실제로 말한 줄만 센다. 설계 6절. */
let playing=false;
const EP='s1e01';
// 장면 기록은 {id,at}로 쓰지만, 학교 다리(world-school-entry.mjs sceneId)처럼 문자열 id도 1화 끝으로 센다 — 학교의 엄마 쪽지 단추와 판정이 어긋나지 않게.
const episodeDone=()=>state.scenes.some(s=>(typeof s==='string'?s:s?.id)===EP+'.wrap');
const SCENE_TEXT='학생 식당에서 선배에게<br>도서관 가는 길을 물어요';
// 장면 카드의 머리 글 셋과 밑글. data-l · data-l-html도 함께 바꿔 화면 언어를 바꿔도 같은 화로 남는다.
function sceneHead(no,ep,title,what=null){const s=$('#s-scene');s.querySelector('.ep').textContent=no;for(const [q,ko] of [['.lab',ep],['b',title]]){const el=s.querySelector(q);el.dataset.l=ko;el.textContent=L(ko);}if(what!=null){const w=$('#sceneWhat');w.dataset.lHtml=what;w.innerHTML=L(what);}}
function playScene(){
  if(playing)return;playing=true;cineLoad();
  Promise.resolve(HOST?.prepareEpisode?.()??{status:'ok'}).then(async got=>{
    if(got?.status!=='ok'){playing=false;return;}   // 로그인 판이 떠 있다. 돌아오면 내 길에서 다시 누른다
    SND.stop('bgm_campus',1.2);SND.stop('amb_campus',1.2);
    /* 첫 판만 카드 밑으로 식당 소리와 이모의 빠른 말 한 줄이 지나간다 — 자막도 해설도 없다(시즌 1 이야기 지도 규칙 2). 소리는 움직임이 아니라 동작 줄이기에서도 같은 시간을 준다. */
    const imo=!state.scenes.length,sc=$('#s-scene');
    sceneHead('01','1화','개강 첫날',SCENE_TEXT);sc.style.setProperty('--fill',imo?'4.6s':'1.9s');SND.sfx('pix_impact_bass_1',.45);show('s-scene');
    if(imo){SND.play('amb_canteen',{vol:.95,fade:.5,bus:'amb'});setTimeout(()=>SND.sfx('sfx_imo',.7),900);setTimeout(()=>SND.stop('amb_canteen',.7),4400);}
    await sleep(imo?5000:(reduce?600:2300));
    SND.stopAll(.3);
    let out=null;try{out=await HOST.openEpisode({onScene:s=>noteScene(s)});}catch{out=null;}
    playing=false;
    if(out?.status==='wrap')crowdScene(out.lines||{});else backToRoad();
  },()=>{playing=false;});
}
// 2화(로그인한 계정만): 장면과 저장은 재생기와 부모 창이 맡고, 여기서는 장면 카드를 보인 뒤 열고 끝나면 객석을 잇는다. 장면 이름을 이 기록(scenes)에 더하지 않는다.
async function playEp2(cell){
  if(playing)return;playing=true;cineLoad();
  SND.stop('bgm_campus',1.2);SND.stop('amb_campus',1.2);
  // 둘째 장면의 이름은 이 화의 제목과 같아서, 그때는 「이어 하기」만 둔다
  sceneHead('02','2화','동아리 박람회',cell.state!=='continue'?'동갑 친구와 말 놓기':cell.scene===2?'이어 하기':ep2Scene(cell));
  $('#s-scene').style.setProperty('--fill','1.9s');SND.sfx('pix_impact_bass_1',.45);show('s-scene');
  await sleep(reduce?600:2300);
  SND.stopAll(.3);
  let out=null;try{out=await HOST.openEpisode({ep:EP2});}catch{out=null;}
  playing=false;roadNow=true;paintRoadName();
  if(out?.status==='wrap')crowdScene(out.lines||{},EP2);else backToRoad();
}
// 3화(장 261217-LIFE-seoul-drama-ep3-play): 2화와 같다. 첫 장면의 이름이 이 화의 제목과 같아서, 그때는 「이어 하기」만 둔다.
async function playEp3(cell){
  if(playing)return;playing=true;cineLoad();
  SND.stop('bgm_campus',1.2);SND.stop('amb_campus',1.2);
  sceneHead('03','3화','첫 당번',cell.state!=='continue'?'동아리 카페에서 주문 받기':cell.scene===1?'이어 하기':ep3Scene(cell));
  $('#s-scene').style.setProperty('--fill','1.9s');SND.sfx('pix_impact_bass_1',.45);show('s-scene');
  await sleep(reduce?600:2300);
  SND.stopAll(.3);
  let out=null;try{out=await HOST.openEpisode({ep:EP3});}catch{out=null;}
  playing=false;roadNow=true;paintRoadName();
  if(out?.status==='wrap')crowdScene(out.lines||{},EP3);else backToRoad();
}
// 4화부터(장 261219-LIFE-seoul-drama-ep4-5-play): 3화와 같다. 장면 카드의 밑글은 처음이면 길 칸의 글, 이어 하면 멈춘 장면 이름이다.
async function playLater(ep,cell){
  if(playing)return;playing=true;cineLoad();
  const e=laterOf(ep);
  SND.stop('bgm_campus',1.2);SND.stop('amb_campus',1.2);
  sceneHead(`0${e.n}`,`${e.n}화`,e.title,cell.state!=='continue'?e.what:laterScene(e,cell));
  $('#s-scene').style.setProperty('--fill','1.9s');SND.sfx('pix_impact_bass_1',.45);show('s-scene');
  await sleep(reduce?600:2300);
  SND.stopAll(.3);
  let out=null;try{out=await HOST.openEpisode({ep});}catch{out=null;}
  playing=false;
  if(ep!==EP8){roadNow=true;paintRoadName();}   // 재생기 끝 단추가 부른 이름과 객석의 돌아가기 단추, 내 길의 이름이 같게
  // 8화는 화 안에 내 객석과 보상이 있다. 1화의 객석을 다시 부르지 않고 말한 줄만 내 팬에 더한 뒤 내 길로 돌아간다
  if(out?.status!=='wrap')return backToRoad();
  if(ep!==EP8)return void crowdScene(out.lines||{},ep);
  // 8화를 마치면 내 길의 이름이 「내 일정」이 된다(진도 기록 내길이름). 틀을 열 때 실은 앞 기록(held)에는 8화 마침이 없어, 이 판 안에서만 맞춰 둔다(저장하지 않는다. 계정의 마침은 재생기와 부모 창이 적는다)
  const h=held();state.held={...h,epDone:{...(h.epDone&&typeof h.epDone==='object'?h.epDone:{}),[EP8]:h.epDone?.[EP8]??Date.now()}};
  seatFans(out.lines||{},ep);backToRoad();
}
// 장면 기록은 1화 장면 id(s1e01.로 시작)만 받는다 — 2화~8화와 승급 오디션은 진도 기록(drama/s1/진도기록.mjs)에 적고, 여기에 줄을 더해 1화 마침을 밀어내지 않는다(그룹 합류 설계 4절).
function noteScene(s){if(typeof s?.id!=='string'||!s.id.startsWith(EP+'.')||state.scenes.some(x=>x.id===s.id&&s.id!==EP+'.wrap'))return;state.scenes=[...state.scenes,{id:s.id,at:Date.now(),...(s.lines!=null?{lines:s.lines}:{})}].slice(-200);save({scenes:state.scenes});}
function backToRoad(){SND.play('bgm_campus',{vol:.45,fade:1.5});SND.play('amb_campus',{vol:.6,fade:1.5,bus:'amb'});buildRoad();show('s-path');const r=$('#road');r.scrollTop=roadRest(r);momMaybe();}
export {dreamLocked,ROAD,DOT_CROP,dotArt,roadMarks,SHOOT_TITLE,ROAD_NAMES,resetRoadNow,syncRoadDoor,roadNames,paintRoadName,LOCK_SVG,examCard,paintBadge,roadNode,roadStart,buildRoad,EP,EP2,EP3,EP4,EP5,EP6,EP7,EP8,LATER,ep2Cell,ep3Cell,laterOf,laterCell,ep2Opens,ep2Words,ep3Words,laterWords,stepTail,paintEp2,ep2Refresh,ep2Press,leave,keep4Line,openKeep4,roadRest,roadFloat,restSpot,roadSize,roadBack,relangRoad,roadAgain,episodeDone,SCENE_TEXT,sceneHead,playScene,playEp2,playEp3,playLater,noteScene,backToRoad};
