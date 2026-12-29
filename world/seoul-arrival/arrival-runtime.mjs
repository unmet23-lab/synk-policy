// 서울행 공유 기반 — 부모 통로, 그림과 소리 자산, 화면 전환, 실행 세대, 상태.
import {THEATER,ARENA} from './data.mjs?v=ee79671ab377';
const HOST=(()=>{try{if(window.parent!==window&&window.parent.location.origin===location.origin)return window.parent.SYNKSeoulHost||null;}catch{}return null;})();
const A=name=>new URL(`./assets/img/${name}.webp`,import.meta.url).href;
// 첫 화면 필름(리벳)에서 넷이 다 보이는 장. 첫 화면과 같은 파일이다
const FILM_FOUR=new URL('../brand-opening/assets/world-title-rivet-still.webp',import.meta.url).href;
const IMG={note1:A('note1'),mirror:A('mirror'),desk_idol:A('desk-idol'),desk_actor:A('desk-actor'),note:A('note0'),mom:A('mom'),airport:A('airport'),immigration:A('immigration'),room:A('room'),roomLit:A('room-lit'),drama:A('drama'),bag_idol:A('bag-idol'),bag_actor:A('bag-actor'),plane:A('plane'),train:A('train'),gate:A('gate'),booth:A('booth'),idol:A('idol'),actor:A('actor'),idolGoal:A('debut-stage'),actorGoal:A('premiere'),theaterBase:A(THEATER.base),theaterSeats:A(THEATER.atlas),arenaBase:A(ARENA.base),arenaSeats:A(ARENA.atlas),tmoney:A('tmoney'),bus:A('bus')};
const AUD=Object.fromEntries(['amb_airport','amb_cabin','amb_campus','amb_canteen','amb_clock','amb_dawn','amb_hall','amb_room','amb_train','bgm_anthem','bgm_campus','bgm_journey','pix_impact_bass_1','pix_notification','pix_riser','pix_sparkle','pix_whoosh_cinematic','pix_whoosh_short','sfx_applause','sfx_crowd','sfx_imo','sfx_print','sfx_stamp','sfx_walk','sfx_zip'].map(name=>[name,new URL(`./assets/snd/${name}.mp3`,import.meta.url).href]));
/* 곡 안 박 시각(초) */
const ANTHEM_DROP=[3.05,48.16,102.51];
const $=s=>document.querySelector(s);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||HOST?.reduced?.()===true;
// 기다림은 「읽는 시간」이라 동작 줄이기에서도 줄이지 않는다(줄이는 것은 움직임뿐 —
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* 그림 받기: 차례가 오기 전에 미리 받아 풀어 두고, 컷을 바꿀 때 아직이면 3초까지만 기다린다(그 뒤에는 글과 소리를 먼저 잇는다). */
const pics=new Map();
function pre(name){const src=IMG[name];if(!src)return Promise.resolve(null);if(!pics.has(src))pics.set(src,new Promise(res=>{const i=new Image();i.decoding='async';i.onload=()=>{const d=i.decode?i.decode().catch(()=>{}):Promise.resolve();d.then(()=>res(i));};i.onerror=()=>res(null);i.src=src;}));return pics.get(src);}
const warm=names=>names.forEach(n=>pre(n));
// 화면에 박힌 그림은 차례가 올 때 받는다(타이틀이 떠 있는 동안 받을 양을 줄인다)
const fillLazy=(attr='data-src')=>document.querySelectorAll(`img[${attr}]`).forEach(i=>{i.src=i.getAttribute(attr);i.removeAttribute(attr);});
const WARM={first:['room','roomLit','drama','mirror'],story:d=>['desk_'+d,'bag_'+d,'mom','airport','note','plane','immigration','train','tmoney','bus','gate','booth'],road:d=>[d+'Goal',d==='actor'?'theaterBase':'arenaBase',d==='actor'?'theaterSeats':'arenaSeats','note1']};
const ready=name=>Promise.race([pre(name),new Promise(r=>setTimeout(r,3000))]);
/* 양옆 흐린 판(넓은 화면): 지금 그림을 칸 밖에도 깐다 */
const ambientImg=document.getElementById('ambientImg');
function ambient(src){if(!ambientImg||!src)return;ambientImg.parentNode.classList.remove('dim');if(ambientImg.dataset.src===src)return;ambientImg.dataset.src=src;ambientImg.src=src;}
// 시작 화면부터 밤의 내 방까지는 양옆을 검게 비운다. 거울 장면(cut)이 양옆을 다시 켠다
const ambientOff=()=>ambientImg?.parentNode.classList.add('dim');
/* 저장: 부모 통로로 넘기고 기다리지 않는다(저장이 늦어도 이야기는 간다) */
function save(patch){if(state.replayOf)return;try{Promise.resolve(HOST?.save?.(patch)).catch(()=>{});}catch{}}
let RUN=0;const SKIP=new Error('skip');
const getRun=()=>RUN,bumpRun=()=>++RUN;
const guard=r=>{if(r!==RUN)throw SKIP;};
const state={dream:'idol',lights:0,best:{},scenes:[],replayOf:null,prologue:false,seenHint:false,name:null,nameEn:null,sign:null,from:null,call:null,look:null,dreamPicked:false,momSeen:false,momAnswer:null,issuedAt:null,held:null};
// held: 저장된 서울행 기록 한 벌(readArrival 꼴). 진도 기록 모듈에 그대로 넘긴다. 이번 판의 꿈과 장면은 state에 따로 있고, 저장하면 held도 맞춰 둔다.
const held=()=>state.held||{};
function show(id){if(id==='s-path')ambient(IMG[state.dream+'Goal']);else if(id==='s-gate')ambient(IMG.booth);document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id===id));$('#skipBtn').hidden=!(id==='s-cut'&&!state.prologue);if($('#skipAsk').classList.contains('on'))$('#skipStay').click();}
/* ══ 꿈 고르기 ══ */
// story = 이야기 안에서 고를 때의 한 줄, line = 꿈을 바꿀 때(이야기 밖)의 설명
// line · scenes · 배우 goal과 goalSub는 그룹 합류 설계 3-8(docs/WORLD_그룹합류_설계_20261207.md). 꿈 장면 일곱은 두 꿈이 여섯을 같이 쓰고 마지막 무대 인사만 다르다.
// 아이돌 goal(데뷔 무대)은 꿈이 가 닿을 끝이라 그대로 두고, 시즌 1의 축제 무대는 그 꿈의 첫 무대다.
const DREAM={
  idol:{ko:'아이돌',title:'무대에 서는 꿈',chip:'아이돌의 꿈',goalEn:'목표',goal:'데뷔 무대',goalSub:'객석이 전부 내 불빛으로 차는 날',
    story:'언젠가 그 무대에 서는 날까지, 여기서부터 시작해요.',
    line:'한국 생활과 드라마 촬영은 그대로예요. 바꾼 꿈은 다음 꿈 장면부터 보여요. 5화 최종 심사에 아이돌로 붙으면 팀 방에 다섯 번째 멤버로 들어가 내 멤버 색을 고르고, 「내 길」에 그룹 활동 일정이 붙고, 축제 무대 뒤 객석 응원봉이 내 색으로 켜져요. 붙은 뒤로는 바꿀 수 없어요.',
    scenes:['신인 공개 오디션','2차 오디션','최종 심사','위원장 저녁 자리','일정이 바뀐 날','방송국 인터뷰','축제 첫 무대 인사'],
    desk:['오디션도, 연습실도, 무대 인사도','전부 한국어로 해야 했어요.'],bag:'연습화랑 이어폰은, 맨 위에.'},
  actor:{ko:'배우',title:'주연으로 서는 꿈',chip:'배우의 꿈',goalEn:'목표',goal:'첫 주연 드라마 상영',goalSub:'엔딩 크레딧 맨 위에 내 이름이 오르는 날',
    story:'언젠가 주연으로 서는 날까지, 여기서부터 시작해요.',
    line:'한국 생활과 드라마 촬영은 그대로예요. 바꾼 꿈은 다음 꿈 장면부터 보여요. 5화 최종 심사에 배우로 붙으면 출연진 방에 주연으로 들어가고, 「내 길」에 촬영 일정이 붙고, 1화 상영 무대 인사 뒤 엔딩 크레딧 맨 위에 내 이름이 올라요. 멤버 색은 고르지 않아요. 붙은 뒤로는 바꿀 수 없어요.',
    scenes:['신인 공개 오디션','2차 오디션','최종 심사','위원장 저녁 자리','일정이 바뀐 날','방송국 인터뷰','1화 상영 무대 인사'],
    desk:['오디션도, 대본 리딩도, 무대 인사도','전부 한국어로 해야 했어요.'],bag:'밑줄 친 대본은, 맨 위에.'}
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hooks={};
export {HOST,A,FILM_FOUR,IMG,AUD,ANTHEM_DROP,$,esc,reduce,sleep,pre,warm,fillLazy,WARM,ready,ambient,ambientOff,state,held,save,DREAM,show,RUN,SKIP,getRun,bumpRun,guard,hooks};
