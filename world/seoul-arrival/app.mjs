// 서울행 — WORLD 새 학생 첫 실행(설계 experiences/seoul-arrival/설계.md). 15판 시안을 옮긴 화면이다.
// 앱의 전체 화면 틀(같은 출처 iframe) 안에서 돌고, 저장 · 1화 열기 · 나가기는 부모 창의 SYNKSeoulHost로만 한다.
// 움직임 · 소리 값은 시안에서 재서 정한 값이라 함부로 바꾸지 않는다.
import {LANG,L,sub,setLang} from './strings.mjs?v=86d905e43acb';
import {HOST,IMG,$,reduce,warm,WARM,ambient,ambientOff,state,show,SKIP,bumpRun,hooks} from './arrival-runtime.mjs?v=17c7c0a8c250';
import {SND,syncSndBtn} from './arrival-sound.mjs?v=9643499f9836';
import {nameTrace,callPart,lookPart,PHOTO,askPhoto,photoWaiting,lookOf,relangCard,refreshCard} from './arrival-gate.mjs?v=407bce634bd9';
import {typeInto,begin,traceGa,relangDream} from './arrival-prologue.mjs?v=c176565aa832';
import {dreamLocked,resetRoadNow,syncRoadDoor,paintRoadName,paintBadge,buildRoad,ep2Refresh,roadRest,roadBack,relangRoad,episodeDone} from './arrival-road.mjs?v=b8c67b99cfac';
import {litCount,seatFans,crowdScene,cineLoad,paintFans,relang,momMaybe,momOptionSubs,momNote} from './arrival-fans.mjs?v=b18cda121f54';
Object.assign(hooks,{typeInto,cancelTraceGa:()=>traceGa.cancel?.(),paintBadge,buildRoad,roadRest,roadBack,dreamLocked,syncRoadDoor,refreshCard,relangFans:relang,litCount,paintFans,cineLoad,crowdScene,seatFans,momMaybe,loadState});
/* ══ 시작: 부모가 정한 자리에서 연다 ══ */
function applyStatic(){
  document.documentElement.lang=LANG;
  syncSndBtn();
  document.querySelectorAll('[data-l]').forEach(el=>{el.textContent=L(el.dataset.l||el.textContent.trim());});
  document.querySelectorAll('[data-l-aria]').forEach(el=>{el.setAttribute('aria-label',L(el.dataset.lAria));});
  document.querySelectorAll('[data-l-html]').forEach(el=>{el.innerHTML=L(el.dataset.lHtml);});
  momOptionSubs();
  $('#bigSub').textContent=sub('안녕, 서울.');$('#bigSub').hidden=!$('#bigSub').textContent;
  paintRoadName();
}
function loadState(a){
  if(!a)return;
  state.held=a;
  Object.assign(state,{dream:a.dream||state.dream,name:a.name??null,nameEn:a.nameEn??null,sign:a.sign??null,from:a.from??null,call:a.call??null,look:lookOf(a),lights:a.lights||0,best:a.best||{},scenes:a.scenes||[],momSeen:!!a.momAt,momAnswer:a.momAnswer||null,issuedAt:a.issuedAt||null,dreamPicked:!!a.dream});
  document.body.dataset.dream=state.dream;
  if(state.look?.mine)void askPhoto(0);   // 내 사진 학생은 바로 새 주소를 받아 내 길 머리 · 학생증에 붙인다
}
if(location.hash!=='#road')warm(WARM.first);
const insets=()=>{const s=HOST?.insets?.();if(!s)return;for(const [k,v] of Object.entries(s))document.documentElement.style.setProperty('--'+k,v+'px');};
// 앱 밖에서 바로 연 판: 화면들을 지우지 않고 가린다 — 크기 바뀜 처리기(거울 · 정문 · 객석)가 지운 요소를 찾다 오류를 내지 않게(11-06 배포 점검)
function outside(){const app=document.getElementById('app'),box=document.createElement('div');box.className='outside';box.innerHTML=`<p>${L('SYNK LEVEL에서 열어 주세요')}</p><a class="go-btn" href="../?seoul=1" target="_top">${L('SYNK LEVEL 열기')}</a>`;for(const el of [...app.children])el.style.display='none';app.append(box);}
applyStatic();
SND.ensure();
let roadWake=null;
window.__seoulFrame=Object.freeze({
  // 타이틀을 누른 바로 그 순간(동기). 곡과 번쩍임을 부모의 누름 안에서 시작한다
  begin(){begin();},
  setLang(code){setLang(code);applyStatic();relang();relangRoad();relangCard();relangDream();},
  unlock(){SND.unlock();},
  // 1화 끝 띠를 누른 순간에도 소리를 깨운다
  wake(){SND.unlock();},
  // 생활 기록의 상태가 바뀌었다: 내 길의 2화 칸만 다시 묻고 그린다
  refresh(){ep2Refresh();},
  start({at='title',handoff=false,arrival=null,held:kept=null,replay=false,part=null}={}){
    roadWake?.();roadWake=null;
    resetRoadNow();
    // 새로 여는 판(arrival 없음)은 앞 기록의 진도만 held로 받는다. 지원서를 냈으면 부스가, 5화에 붙었으면 꿈 바꾸기가 그 기록대로 잠긴다.
    if(!arrival&&kept)state.held=kept;
    loadState(arrival);insets();if(replay)state.replayOf=arrival;paintRoadName();
    if(at==='road'){state.prologue=true;warm(WARM.road(state.dream));buildRoad();$('#s-title').classList.remove('on');show('s-path');const r=$('#road');r.scrollTop=roadRest(r);ambient(IMG[state.dream+'Goal']);if(SND.ctx?.state==='running'){SND.play('bgm_campus',{vol:.45,fade:1.5});SND.play('amb_campus',{vol:.6,fade:1.5,bus:'amb'});}else{const off=()=>{document.removeEventListener('pointerdown',go);document.removeEventListener('keydown',onKey);roadWake=null;};const go=()=>{off();SND.unlock();if($('#s-path').classList.contains('on')){SND.play('bgm_campus',{vol:.45,fade:1.5});SND.play('amb_campus',{vol:.6,fade:1.5,bus:'amb'});}};const onKey=e=>{if(e.key==='Enter'||e.key===' ')go();};roadWake=off;document.addEventListener('pointerdown',go);document.addEventListener('keydown',onKey);}if(part==='mom'&&episodeDone())setTimeout(()=>momNote({force:true}),reduce?50:250);else momMaybe();return;}
    warm(WARM.first);ambientOff();
    document.body.classList.toggle('handoff',handoff);
    $('#titleSkip').hidden=!state.dreamPicked;
  },
});
window.__seoulQA={state,show,get SND(){return SND;},traceGa,nameTrace,buildRoad,crowdScene,momNote,
  // 내 사진 시험(qa/내사진.mjs): 사진 상태를 바로 다시 묻고, 정문의 얼굴 고르기 마디만 따로 돌린다
  photo:()=>askPhoto(0).then(()=>({...PHOTO})),
  // 부르는 말 부스만 따로 돌린다(진도 잠금 시험): 고른 말을 돌려준다
  callPart:()=>{const r=bumpRun();show('s-gate');$('#vn').classList.add('on');return callPart(r).then(()=>state.call,e=>{if(e!==SKIP)throw e;return null;});},photoWaiting,lookPart:()=>{const r=bumpRun();show('s-gate');$('#vn').classList.add('on');return lookPart(r).then(()=>true,e=>{if(e!==SKIP)throw e;return false;});}};
if(!HOST){
  if(['127.0.0.1','localhost'].includes(location.hostname)&&new URLSearchParams(location.search).has('qa')){window.__seoulFrame.start({at:new URLSearchParams(location.search).get('qa')==='road'?'road':'title'});}
  else outside();
}else{HOST.ready?.(window.__seoulFrame);}
