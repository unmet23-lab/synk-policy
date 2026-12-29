// 서울행 정문 신입생 맞이 부스 — 이름 손글씨, 나라와 부르는 말, 내 모습과 내 사진, 학생증 인쇄.
import {LOOK_FACES as LOOK_FACES_DATA} from './data.mjs?v=ee79671ab377';
import {LANG,L,sub} from './strings.mjs?v=86d905e43acb';
import {hangulName,calledName} from './name-hangul.mjs?v=b9dbaae5016f';
import {createNameTrace,nameSyllables,signSvg} from './name-trace.mjs?v=93b2675165e7';
import {부스고정,부스부르는말} from '../drama/s1/진도기록.mjs';
import {HOST,A,IMG,$,esc,reduce,sleep,warm,fillLazy,WARM,state,held,save,DREAM,show,guard,hooks} from './arrival-runtime.mjs?v=17c7c0a8c250';
import {SND} from './arrival-sound.mjs?v=9643499f9836';
const typeInto=(...a)=>hooks.typeInto(...a);
/* ══ 정문: 국제학부 신입생 맞이 부스의 선배 둘이 이야기 안에서 이름 · 나라 · 부르는 말을 묻는다 ══
 * 동아리가 학생증을 만들지는 않으니, 명단 · 학생증을 다루는 「신입생 맞이 도우미」로 둔다. */
const WHO={officer:{n:'입국심사관',r:''},seoha:{n:'서하',r:'국제학부 2학년 · 신입생 도우미',ft:'translate(5%,2%) scale(1.07)'},jiho:{n:'지호',r:'국제학부 3학년 · 학생회',ft:'translate(-5%,3%) scale(1.07)'}};
const COUNTRY=['몽골','베트남','우즈베키스탄','중국','일본','미국'];
const HELLO={'몽골':'와, 몽골! 여기 봄은 몽골보다 따뜻하죠?','베트남':'베트남! 따뜻한 나라에서 왔네요. 여기 아침은 좀 춥죠?','우즈베키스탄':'우즈베키스탄! 멀리서 왔네요. 비행기 오래 탔죠?','중국':'와, 중국! 가까워서 금방 왔죠?','일본':'와, 일본! 한국은 처음이에요?','미국':'미국! 정말 멀리서 왔네요. 시차 괜찮아요?'};
const hasBatchim=w=>{const c=w.charCodeAt(w.length-1)-0xAC00;return c>=0&&c<11172&&c%28!==0;};
// 한글 이름으로 받는 것: 한글(띄어쓰기 허용) 10자까지, 「몰라요 · 없어요」 같은 대답 꼴만 이름으로 보지 않는다
const okHangulName=v=>/^[가-힣]+( [가-힣]+)*$/.test(v)&&v.replace(/ /g,'').length>=1&&v.length<=10&&!/(아요|어요|해요|네요|니다|는다|았다|었다|몰라요|모르겠|아니요)$/.test(v)&&!/^(네|예|응|아니)$/.test(v);
let vnWait=null;
$('#vn').addEventListener('click',e=>{e.stopPropagation();const t=$('#vnText');if(t._finish&&!t._done){t._finish();return;}if(vnWait)vnWait();});
$('#app').addEventListener('click',e=>{if(!$('#vn').classList.contains('on')||e.composedPath?.().some(el=>el?.matches?.('.vn,.panel,button,input,form,.hud,.trace'))||e.target.closest?.('.vn,.panel,button,input,form,.hud,.trace'))return;const t=$('#vnText');if(t._finish&&!t._done){t._finish();return;}if(vnWait)vnWait();});
function plate(name,role,cls=''){$('#vn').className='vn on '+cls;$('#vnName').innerHTML=`<b>${esc(L(name))}</b>${role?`<span>${esc(L(role))}</span>`:''}`;}
// 단추 안 작은 번역(학생이 하는 말은 한국어 그대로 둔다)
const optSub=ko=>{const v=sub(ko);return v?`<small>${esc(v)}</small>`:'';};
function vnSub(text){const s=$('#vnSub'),v=text?sub(text):'';s.textContent=v;s.hidden=!v;}
/* 부스 그림 판: 그림 비율 그대로 화면을 덮는다(탁자 앞 안내문이 그림과 같이 움직이게) */
function gstageFit(){const app=$('#app').getBoundingClientRect(),vw=app.width,vh=app.height,ar=941/1672;let w,h;
  if(vw/vh>ar){w=vw;h=vw/ar;}else{h=vh;w=vh*ar;}Object.assign($('#gstage').style,{width:w+'px',height:h+'px',left:(vw-w)/2+'px',top:(vh-h)/2+'px'});}
addEventListener('resize',()=>{gstageFit();});
async function say(r,who,text){
  guard(r);const W=WHO[who],g=$('#s-gate');
  if(W.ft){g.style.setProperty('--ft',W.ft);g.classList.add('focus');}
  plate(W.n,W.r);const t=$('#vnText');t._done=false;vnSub(text);
  await typeInto(t,text,{cps:23,who});t._done=true;guard(r);
  $('#vn').classList.add('wait');
  await new Promise(res=>{vnWait=()=>{vnWait=null;res();};});guard(r);
  $('#vn').classList.remove('wait');SND.felt('page');
}
async function me(r,text){guard(r);$('#s-gate').classList.remove('focus');plate('나','','mine');const t=$('#vnText');t.textContent=text;t._done=true;vnSub(text);SND.felt('select');await sleep(1100);guard(r);}
// 고르기 판은 늘 대화창(이름표 포함) 바로 위에 뜨고, 그동안 그림을 올려 두 선배 얼굴이 판 위에 남게 한다
function panel(html){const p=$('#panel');p.innerHTML=html;const app=$('#app').getBoundingClientRect(),v=$('#vn').getBoundingClientRect();
  p.style.bottom=Math.max(150,app.bottom-v.top+40)+'px';document.querySelector('.screen.on')?.classList.add('ask');requestAnimationFrame(()=>p.classList.add('on'));return p;}
function closePanel(){const p=$('#panel');p.classList.remove('on');document.querySelectorAll('.screen.ask').forEach(x=>x.classList.remove('ask'));setTimeout(()=>{if(!p.classList.contains('on'))p.innerHTML='';},300);}
function pick(p,sel,map){return new Promise(res=>{p.querySelectorAll(sel).forEach(b=>b.onclick=e=>{e.stopPropagation();SND.felt('select');closePanel();res(map(b));});});}
function chooseCountry(){
  const main=COUNTRY.map(x=>({html:x+optSub(x),v:x})),extra=[{html:L('다른 나라'),v:'?'},{html:L('나중에 말할래요'),cls:'quiet',v:null}],all=[...main,...extra];
  const p=panel(`<div class="opts2">${main.map((x,i)=>`<button type="button" class="opt" data-i="${i}">${x.html}</button>`).join('')}</div>`+extra.map((x,j)=>`<button type="button" class="opt ${x.cls||''}" data-i="${main.length+j}">${x.html}</button>`).join(''));
  return pick(p,'[data-i]',b=>all[+b.dataset.i]);
}
function pad({title,label,ph,later=true}){return new Promise(res=>{
  const p=panel(`<div class="sheetpad"><span class="lab">${L('새솔대 국제학부 · 신입생 맞이')}</span><h3>${L(title)}</h3><label>${L(label)}</label><form><input autocomplete="off" maxlength="40" placeholder="${L(ph)}" aria-label="${L(label)}"><button class="ok" type="submit">${L('확인')}</button></form>${later?`<button type="button" class="later" data-later="1">${L(typeof later==='string'?later:'나중에 말할래요')}</button>`:''}</div>`);
  const done=v=>{SND.felt('select');closePanel();res(v);};
  p.querySelector('form').onsubmit=e=>{e.preventDefault();const v=p.querySelector('input').value.trim();if(v)done(v);};
  const l=p.querySelector('[data-later]');if(l)l.onclick=e=>{e.stopPropagation();done(null);};});}
/* ══ 부스 · 한글 이름 후보와 이름 손글씨(설계 이름손글씨.md) ══ */
const nameTrace=createNameTrace({$,L,SND,reduce,sleep});
// 후보 판: 지호가 명단에 소리 나는 대로 적어 준 이름 — 「좋아요」 · 「다르게 쓸래요」(한글 타자) · 「한글 이름은 나중에」
function offerName(ko){
  const p=panel(`<div class="sheetpad"><span class="lab">${L('새솔대 국제학부 · 신입생 맞이')}</span><h3>${L('신입생 명단')}</h3><label>${L('한글 이름')}</label><p class="ko-cand">${esc(ko)}</p><p class="ko-note">${L('소리 나는 대로 적었어요')}</p><div class="ko-row"><button type="button" class="ok" data-a="ok">${L('좋아요')}</button><button type="button" class="ko-other" data-a="other">${L('다르게 쓸래요')}</button></div><button type="button" class="later" data-a="later">${L('한글 이름은 나중에')}</button></div>`);
  return pick(p,'[data-a]',b=>b.dataset.a);
}
// 이름 손글씨: 쓰는 동안 말풍선을 내리고(390 폭에서 칸과 겹치지 않게), 다 쓰면 학생증 글씨로 남긴다. 넘어가면 서명 없이 지금 학생증 그대로
async function writeName(r,ko,knows,raw){
  const called=calledName(ko,raw),{word,syl}=nameSyllables(ko,called);
  if(!syl.length)return;
  await say(r,'seoha','학생증에 들어갈 이름, 한글로 직접 써 볼래요?');
  if(word!==ko)await say(r,'seoha',`이름이 길어서, 오늘은 ${word}만 써 봐요.`);
  await say(r,'seoha',knows?'여기 칸에 써 주면 돼요.':'제가 흐리게 써 둘게요. 위에 따라 써 봐요.');
  $('#ntDate').textContent=ymd(Date.now()).dots;
  $('#vn').classList.remove('on');$('#s-gate').classList.remove('focus');$('#s-gate').classList.add('writing');
  const res=await nameTrace.run(ko,{knows,called}).finally(()=>$('#s-gate').classList.remove('writing'));guard(r);
  if(res.sign){state.sign=res.sign;save({sign:res.sign});if(res.score==null||res.score>=92)await say(r,'seoha','글씨 예쁘다! 학생증에 이대로 넣을게요.');else await say(r,'seoha','좋아요! 학생증에 이대로 넣을게요.');}
  else await say(r,'seoha','괜찮아요. 쓰는 건 다음에 같이 해 봐요.');
}
async function gate(r){
  state.prologue=true;$('#skipBtn').hidden=true;hooks.cancelTraceGa?.();nameTrace.cancel();warm(WARM.road(state.dream));fillLazy();
  // 정문 그림 위에서 옆쪽 누군가가 부른다 → 고개를 돌리면 부스
  const g=$('#s-gate'),bg0=$('#gateBg'),gst=$('#gstage');
  g.classList.remove('focus','ask');$('#vn').className='vn';$('#vnText').textContent='';
  gstageFit();bg0.getAnimations().forEach(a=>a.cancel());bg0.style.opacity='1';gst.style.opacity='0';
  const cutImg=document.querySelector('#s-cut .cut-img.on img');bg0.style.transform=cutImg&&$('#s-cut').classList.contains('on')?getComputedStyle(cutImg).transform:'none';
  for(const id of ['s-cut','s-gate'])$('#'+id).style.transition='none';
  show('s-gate');void g.offsetWidth;for(const id of ['s-cut','s-gate'])$('#'+id).style.transition='';
  await sleep(200);guard(r);
  plate('누군가','','off');const t=$('#vnText');t._done=false;await typeInto(t,'저기요! 혹시 신입생이에요?',{cps:23,who:'seoha'});t._done=true;guard(r);
  await sleep(800);guard(r);
  SND.sfx('pix_whoosh_short',.7);$('#vn').classList.remove('on');
  if(!reduce){
    const t0=bg0.style.transform&&bg0.style.transform!=='none'?bg0.style.transform:'scale(1)';
    // 부스 판(gstage)은 화면보다 넓게 깔리므로 둘 다 화면 폭만큼 민다 — 제 폭만큼 밀면 두 장 사이에 틈이 벌어진다
    const whip={duration:560,easing:'cubic-bezier(.7,0,.25,1)'},W=$('#app').clientWidth;
    bg0.animate([{transform:t0},{transform:`translateX(${-W}px) ${t0}`}],{...whip,fill:'forwards'});
    gst.style.opacity='1';
    await gst.animate([{transform:`translateX(${W}px)`},{transform:'none'}],whip).finished.catch(()=>{});
  }else{bg0.style.opacity='0';gst.style.opacity='1';}
  guard(r);
  await say(r,'seoha','역시! 캐리어 보고 딱 알았어요.');
  await say(r,'seoha','반가워요! 저는 국제학부 2학년 서하예요. 오늘 신입생 도우미예요.');
  await say(r,'jiho','안녕하세요, 학생회 지호예요.');
  await say(r,'jiho','여기 신입생 명단에 이름 좀 적어 줄래요?');
  state.name=null;state.nameEn=null;state.sign=null;state.from=null;state.call=null;
  const raw=await pad({title:'신입생 명단',label:'이름 (영어나 내 나라 글자로)',ph:'예: Bolor'});guard(r);
  if(raw){
    await me(r,raw);
    // 한글 이름(설계 이름손글씨.md 3절): 한글로 적었으면 그대로(아는 학생), 아니면 후보(사전 · 규칙)를 보여 고르게, 후보가 없으면 지금처럼 묻는다
    const hn=hangulName(raw);let ko=null,knows=false;
    const askKo=async()=>{const v=await pad({title:'신입생 명단',label:'한글 이름',ph:'한글로 써 보기',later:'아직 모르겠어요'});guard(r);if(v&&okHangulName(v)){await me(r,v);return v;}return null;};
    if(hn?.via==='hangul'&&okHangulName(hn.ko)){ko=hn.ko;knows=true;}
    else if(hn&&okHangulName(hn.ko)){
      await say(r,'jiho',`${raw}… 한글로는 이렇게 쓰면 돼요.`);
      const a=await offerName(hn.ko);guard(r);
      if(a==='ok')ko=hn.ko;
      else if(a==='other'){const v=await askKo();if(v){ko=v;knows=true;}else ko=hn.ko;}   // 「아직 모르겠어요」면 후보로 돌아간다(설계 검토 F1-4)
    }else{await say(r,'jiho',`${raw}… 한글로는 어떻게 써요?`);const v=await askKo();if(v){ko=v;knows=true;}}
    state.name=ko||raw;state.nameEn=raw;save({name:state.name,nameEn:raw,sign:null});
    if(!ko){await say(r,'seoha',`${raw} 씨! 반가워요. 한글로 쓰는 건 다음에 같이 해 봐요.`);}
    else{
      await say(r,'seoha',`${ko} 씨! 반가워요.`);
      await writeName(r,ko,knows,raw);
      const b=hasBatchim(ko);
      const p=panel(`<div class="learn"><span class="mono">${L('이렇게 말해 봐요')}</span><b>제 이름은 ${esc(ko)}<em>${b?'이에요':'예요'}</em>.</b><p>${esc(L(b?'받침있음':'받침없음',{ch:ko.slice(-1)}))}<br>${L('소리 내어 말해 보세요.')}</p><button type="button" class="opt" data-n>${L('말해 봤어요')}</button></div>`);
      await pick(p,'[data-n]',()=>{SND.felt('ok');});guard(r);
      await me(r,`제 이름은 ${ko}${b?'이에요':'예요'}.`);
      await say(r,'jiho','오, 발음 좋은데요?');
    }
  }else{await me(r,'이름은 나중에 말해도 돼요?');await say(r,'seoha','그럼요! 나중에 알려 줘요.');}
  // 나라는 지호가 묻는다 — 서하 혼자 말을 거는 모양이 연애 게임처럼 읽히지 않게
  await say(r,'jiho',`${state.name?state.name+' 씨는':'그럼'} 어디서 왔어요?`);
  const c=await chooseCountry();guard(r);
  let from=c.v;
  if(from==='?'){from=await pad({title:'신입생 명단',label:'나라',ph:'나라 이름',later:true});guard(r);}
  if(from){state.from=from;save({from});await me(r,`${from}에서 왔어요.`);await say(r,'seoha',`${HELLO[from]||`${from}! 멀리서 왔네요.`} 나중에 ${from} 이야기 많이 들려줘요.`);}
  else{await me(r,'나중에 말해도 돼요?');await say(r,'jiho','네, 괜찮아요.');}
  await callPart(r);
  await say(r,'seoha','네! 저도 잘 부탁해요.');
  await lookPart(r);
}
// 부르는 말 부스(장면 차례는 그대로, 시험이 이 마디만 따로 돌리게 나눴다. __seoulQA.callPart)
async function callPart(r){
  await say(r,'seoha','앞으로 자주 볼 텐데, 저는 뭐라고 부를래요?');
  // 2화 지원서를 낸 학생은 그때 낸 말로 부른다(그룹 합류 설계 3-2). 고르기 없이 낸 말 하나만 보이고 저장하지 않는다.
  const fixed=부스고정(held());
  const p2=fixed?panel(`<div class="memo"><span class="mono">${L('한국어 메모')}</span><p>${L('부르는 말 고정',{call:fixed})}</p></div><div class="opts3 one"><button type="button" class="opt" data-k="${fixed}">${fixed}</button></div>`)
    :panel(`<div class="memo"><span class="mono">${L('한국어 메모')}</span><p>${L('부르는 말 메모')}</p></div><div class="opts3">`+['누나|남자가','언니|여자가','선배|누구나'].map(x=>{const [a,b]=x.split('|');return `<button type="button" class="opt" data-k="${a}">${a}<small>${L(b)}</small></button>`;}).join('')+'</div>');
  const k=await pick(p2,'[data-k]',b=>b.dataset.k);guard(r);
  state.call=k;
  // 새로 여는 판은 학생증이 나올 때 앞 기록을 비우고 쓰므로(seoul-entry reset), 같은 말이어도 늘 저장한다. 모듈은 지원서를 낸 기록만 거절한다.
  if(!fixed&&부스부르는말(held(),k).ok){save({call:k});state.held={...held(),call:k};}
  await me(r,`서하 ${k}! 잘 부탁해요.`);
}
async function lookPart(r){
  void askPhoto();   // 레일을 열기 전에 내 사진 칸을 알아 둔다(초대받은 학생만 켜진다)
  await say(r,'jiho','자, 학생증은 여기서 바로 뽑아 줄게요. 사진만 하나 찍으면 돼요.');
  await say(r,'seoha','학생증에 들어갈 사진이니까 제일 멋지게 찍어 봐요!');
  const lk=await pickLook();guard(r);state.look=lk;saveLook(lk);
  if(lk?.mine&&!PHOTO.url){
    // 내 사진이 아직 현상 중이면 찍는 시늉 없이 학생증을 먼저 뽑는다 — 사진 칸은 「사진 현상 중」이고, 사진이 나오면 학생이 한 장을 골라야 들어간다.
    // 찍을 때처럼 레일 · 단추는 걷고 인화지만 남긴 채 지호 선배가 말한다. 고르기 판은 revealCard가 닫는다.
    $('#look').classList.add('shoot');
    await say(r,'jiho','사진이 나오면 한 장 골라서 학생증에 넣으면 돼요.');
    $('#vn').classList.remove('on');
    await revealCard(r,null);
  }else if(lk){
    await shootLook(r);
    await say(r,'seoha','오, 잘 나왔다!');
    $('#vn').classList.remove('on');
    await revealCard(r,lookRects.vf());
  }else{
    await me(r,'사진은 나중에 찍어도 돼요?');
    await say(r,'jiho','네, 괜찮아요. 사진은 나중에 넣어도 돼요.');
    $('#vn').classList.remove('on');
    await revealCard(r,null);
  }
}

/* ══ 내 모습 고르기 ══
 * 얼굴 조각을 태블릿 카메라 화면에서 고르고 셔터로 정한다. 시작부터 골라 둔 얼굴은 없다(기본값이 곧 「이 앱의 주인공」으로 읽힌 시험 결과).
 * 순서만 앞서 말한 나라 · 부르는 말(누나 · 언니)에 맞춘다. 얼굴 재기는 얼굴재기.py.
 * 「내 사진으로」(설계 5절 「사진」 · 11-23 유호님 「여기에 내 얼굴로 등록하는것도 있어야지」): 제2의 나 사진 시범에 초대받은 로그인 학생에게만 레일 맨 앞 칸이 생긴다.
 * 동의 · 올리기 · 「이게 나?」 고르기 · 지우기는 부모의 제2의 나 판(HOST.openPhoto)이 그대로 맡고, 이 틀은 기준 사진을 학생증에 쓴다.
 * 기록에는 photo:'me' 표시만 남긴다. 사진 주소는 5분짜리 서명 주소라 쓸 때마다 부모에게 새로 받는다(HOST.photo). */
const ME={id:'me',mine:true,src:'',w:1152,h:1536,fx:.5,fy:.36,fw:.34};   // 기준 사진 지시문: 세로 3:4 · 가슴 위 · 얼굴 폭 약 1/3 · 살짝 비낌
let PHOTO={on:false},photoJob=null,photoAt=0,photoPoll=0,pickMe=null;
const photoBusy=()=>PHOTO.on&&(PHOTO.state==='developing'||PHOTO.state==='uploading');
const SAFE_URL=/^https:\/\/[^\s'"()<>\\]+$/;
function askPhoto(maxAge=60000){
  if(!HOST?.photo)return Promise.resolve(PHOTO);
  if(photoJob&&Date.now()-photoAt<maxAge)return photoJob;
  photoAt=Date.now();
  const job=photoJob=Promise.resolve().then(()=>HOST.photo()).then(v=>{if(job===photoJob)setPhoto(v);return PHOTO;},()=>PHOTO);
  return job;
}
// 부모 답: {on:false}(초대 안 됨 · 손님) · {on,state,url}(url = 학생이 고른 기준 사진) · null(답을 못 받음 — 보이던 사진을 그대로 두고 다시 묻기만 잇는다).
function setPhoto(v){
  if(v==null){schedulePhoto();return;}
  const url=v.on&&typeof v.url==='string'&&SAFE_URL.test(v.url)?v.url:null;
  const next=v.on?{on:true,state:String(v.state||'none'),url}:{on:false,state:null,url:null};
  // 주소가 바뀌어도(새 5분 서명 주소 · 다른 기준 사진) 다시 그린다 — 칸 · 머리가 만료된 주소로 남지 않게. 학생증은 새 그림이 풀린 뒤 바꾼다(putPhoto)
  const changed=next.on!==PHOTO.on||next.state!==PHOTO.state||next.url!==PHOTO.url;
  PHOTO=next;ME.src=url||'';
  if(url){const im=new Image();im.decoding='async';im.onload=()=>{if(im.naturalWidth&&ME.src===url){ME.w=im.naturalWidth;ME.h=im.naturalHeight;}};im.src=url;}
  if(changed){pickMe?.();if(state.look?.mine){if($('#s-card').classList.contains('on'))putPhoto();hooks.paintBadge?.();}}
  schedulePhoto();
}
// 현상 중이면 1분마다 다시 묻는다(학생증을 들고 있거나 고르는 중일 때만). 사진이 오면 학생증이 저절로 바뀐다.
// 답이 올 때 · 고르기 판을 열 때 · 내 사진을 고를 때 다시 건다 — 미리 받은 답이 고르기 판보다 먼저 와도 빠지지 않게.
function schedulePhoto(){
  clearTimeout(photoPoll);photoPoll=0;
  if(photoBusy()&&(state.look?.mine||pickMe))photoPoll=setTimeout(()=>{if(document.visibilityState==='visible')askPhoto(0);else schedulePhoto();},60000);
}
const photoWaiting=()=>!!photoPoll;
function saveLook(lk){save(lk?.mine?{look:null,photo:'me'}:{look:lk?lk.id:null,photo:null});schedulePhoto();}
// 레일 맨 앞 칸. 사진이 있으면 얼굴, 현상 중이면 인화지, 아직이면 사람 표시와 「내 사진으로」. 얼굴 원과 다른 알약 꼴이라 「만드는 칸」으로 읽힌다.
// 새 사진이 나와 고를 차례(choose)면 「사진 나왔어요」이고 누르면 제2의 나 판에서 고른다(앞서 고른 사진이 있으면 그 얼굴을 둔 채).
const ME_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="8.5" r="3.6" fill="currentColor"/><path d="M3.8 20c.6-3.9 3.5-6 7.2-6 1.4 0 2.6.3 3.7.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M18.5 14.5v6M15.5 17.5h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function meTile(){
  if(!PHOTO.on)return '';
  const ready=!!PHOTO.url,dev=!ready&&photoBusy(),label=PHOTO.state==='choose'?'사진 나왔어요':ready?'내 사진':dev?'사진 현상 중':'내 사진으로';
  return `<button class="lk-me${dev?' dev':''}" type="button" data-me aria-pressed="false"><span class="lk-me-face">${ready?faceTile(ME,60,60,.62):dev?'':ME_ICON}</span><span class="lk-me-label">${esc(L(label))}</span></button>`;
}
const LOOK_FACES=LOOK_FACES_DATA;
const LOOKS=[
  {id:'mn_m',c:'몽골',g:'m',src:A('look-mn-m')},{id:'mn_f',c:'몽골',g:'f',src:A('look-mn-f')},
  {id:'vn_m',c:'베트남',g:'m',src:A('look-vn-m')},{id:'vn_f',c:'베트남',g:'f',src:A('look-vn-f')},
  {id:'uz_m',c:'우즈베키스탄',g:'m',src:A('look-uz-m')},{id:'uz_f',c:'우즈베키스탄',g:'f',src:A('look-uz-f')},
  {id:'us_m',c:'미국',g:'m',src:A('look-us-m')},{id:'us_f',c:'미국',g:'f',src:A('look-us-f')},
  {id:'cn_m',c:'중국',g:'m',src:A('look-cn-m')},{id:'cn_f',c:'중국',g:'f',src:A('look-cn-f')},
  {id:'jp_m',c:'일본',g:'m',src:A('look-jp-m')},{id:'jp_f',c:'일본',g:'f',src:A('look-jp-f')}
].map(x=>Object.assign(x,LOOK_FACES[x.id]));
const warmLooks=()=>LOOKS.forEach(l=>{const i=new Image();i.decoding='async';i.src=l.src;});
const lookById=id=>LOOKS.find(l=>l.id===id)||null;
const lookOf=a=>a?.photo==='me'?ME:a?.look?lookById(a.look):null;
function lookOrder(){
  const g=state.call==='누나'?'m':state.call==='언니'?'f':null;
  return LOOKS.map(x=>[x,(x.c===state.from?2:0)+(g&&x.g===g?1:0)+Math.random()*.5]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
}
// 사진을 칸에 덮을 때(cover)와 얼굴을 칸에 맞춰 자를 때의 그림 자리
const lookRects={
  cover(l,w,h){const s=Math.max(w/l.w,h/l.h),iw=l.w*s,ih=l.h*s;return {left:(w-iw)/2,top:(h-ih)*.3,width:iw,height:ih};},
  crop(l,w,h,share){const iw=Math.max(w*share/l.fw,w),ih=iw*l.h/l.w;
    const left=Math.min(0,Math.max(w-iw,w/2-l.fx*iw)),top=Math.min(0,Math.max(h-ih,h*.46-l.fy*ih));return {left,top,width:iw,height:ih};},
  vf(){const b=$('#lkVf').getBoundingClientRect(),a=$('#app').getBoundingClientRect();return {left:b.left-a.left,top:b.top-a.top,width:b.width,height:b.height};}
};
const px=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v+'px']));
function faceTile(l,w,h,share){const r=lookRects.crop(l,w,h,share);return `<i style="left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background-image:url('${l.src}');background-size:100% 100%"></i>`;}
let lookFit=null;
addEventListener('resize',()=>{lookFit?.();});
const lkWhyClose=()=>{const w=$('#lkWhy');if(!w.classList.contains('on'))return;w.classList.remove('on');$('#lkQ').setAttribute('aria-expanded','false');setTimeout(()=>{if(!w.classList.contains('on'))w.hidden=true;},260);};
$('#lkQ').onclick=e=>{e.stopPropagation();const w=$('#lkWhy'),q=$('#lkQ');if(w.classList.contains('on')){lkWhyClose();return;}
  const a=$('#look').getBoundingClientRect(),b=$('#lkRail').getBoundingClientRect();w.style.bottom=Math.round(a.bottom-b.top+10)+'px';w.hidden=false;void w.offsetWidth;w.classList.add('on');q.setAttribute('aria-expanded','true');};
$('#look').addEventListener('pointerdown',e=>{if(!e.target.closest('#lkWhy,#lkQ'))lkWhyClose();});
function pickLook({change=false}={}){return new Promise(res=>{
  const box=$('#look'),vf=$('#lkVf'),rail=$('#lkRail'),shoot=$('#lkShoot'),hint=$('#lkHint'),af=$('#lkAf'),order=lookOrder();
  let cur=-1,opening=false;   // cur: 레일 번호, 또는 'me'(내 사진)
  warmLooks();
  $('#lkBlank').style.backgroundImage=`url(${IMG.gate})`;
  $('#lkLater').textContent=change?L('그대로 둘래요'):L('나중에 찍을래요');
  $('#vn').classList.remove('on');box.classList.remove('shoot');vf.classList.remove('has');vf.querySelectorAll('img,.lk-dev').forEach(x=>x.remove());af.classList.remove('go');shoot.disabled=true;hint.textContent=L('마음이 바뀌면 나중에 다시 고를 수 있어요');
  rail.innerHTML=meTile()+order.map((l,i)=>`<button class="lk-th" type="button" data-i="${i}" aria-label="${L('모습 번호',{n:i+1})}" aria-pressed="false">${faceTile(l,60,60,.62)}</button>`).join('');
  const press=sel=>rail.querySelectorAll('.lk-th,.lk-me').forEach(t=>t.setAttribute('aria-pressed',t===sel?'true':'false'));
  function place(l,im){const b=vf.getBoundingClientRect(),r=lookRects.cover(l,b.width,b.height);Object.assign(im.style,px(r));
    const side=l.fw*r.width*1.3;Object.assign(af.style,px({left:r.left+l.fx*r.width-side/2,top:r.top+l.fy*r.height-side*.56,width:side,height:side*1.16}));}
  const curLook=()=>cur==='me'?(PHOTO.url?ME:null):order[cur]||null;
  lookFit=()=>{const im=vf.querySelector('img:last-of-type'),l=curLook();if(l&&im)place(l,im);};
  function showFace(src,after){vf.querySelector('.lk-dev')?.remove();const old=[...vf.querySelectorAll('img')],im=new Image();im.alt='';im.src=src;vf.insertBefore(im,af);after(im);
    requestAnimationFrame(()=>requestAnimationFrame(()=>im.classList.add('in')));setTimeout(()=>old.forEach(x=>x.remove()),460);
    vf.classList.add('has');shoot.disabled=false;af.classList.remove('go');void af.offsetWidth;af.classList.add('go');}
  function go(i){
    if(i===cur)return;cur=i;const l=order[i];
    showFace(l.src,im=>place(l,im));hint.textContent=L('마음에 들면 셔터를 눌러요');setTimeout(()=>{if(cur===i)SND.felt('focus');},300);
    const t=rail.querySelector(`[data-i="${i}"]`);press(t);t.scrollIntoView({inline:'center',block:'nearest',behavior:reduce?'auto':'smooth'});
  }
  // 내 사진 칸: 사진이 있으면 그 얼굴을, 현상 중이면 인화지를 칸에 띄우고 셔터로 정한다. 아직이거나 새 사진을 고를 차례면 제2의 나 판을 연다.
  // 판은 학생이 칸을 누를 때만 연다 — 상태가 바뀌어 칸을 다시 그릴 때는 띄우기(showMine)만 한다.
  function clearMine(){if(cur!=='me')return;cur=-1;vf.querySelectorAll('img,.lk-dev').forEach(x=>x.remove());vf.classList.remove('has');af.classList.remove('go');shoot.disabled=true;press(null);hint.textContent=L('마음이 바뀌면 나중에 다시 고를 수 있어요');}
  function showMine(){
    const t=rail.querySelector('[data-me]');if(!t)return false;
    if(PHOTO.url){
      if(!(cur==='me'&&vf.querySelector('img'))){cur='me';
        showFace(ME.src,im=>{place(ME,im);im.addEventListener('load',()=>{if(cur==='me'&&im.isConnected)place(ME,im);},{once:true});});
        hint.textContent=L('마음에 들면 셔터를 눌러요');setTimeout(()=>{if(cur==='me')SND.felt('focus');},300);}
    }else if(photoBusy()){
      if(!(cur==='me'&&vf.querySelector('.lk-dev'))){cur='me';
        vf.querySelectorAll('img,.lk-dev').forEach(x=>x.remove());
        const d=document.createElement('div');d.className='lk-dev';d.innerHTML=`<i class="lk-dev-print" aria-hidden="true"></i><b>${esc(L('사진 현상 중'))}</b><span>${esc(L('사진이 나오면 한 장을 골라 학생증에 넣어요'))}</span>`;
        vf.insertBefore(d,af);vf.classList.add('has');af.classList.remove('go');shoot.disabled=false;hint.textContent=L('마음에 들면 셔터를 눌러요');}
    }else return false;
    press(t);t.scrollIntoView({inline:'center',block:'nearest',behavior:reduce?'auto':'smooth'});return true;
  }
  function goMe(){if(PHOTO.state==='choose'||!showMine())void openMine();}
  async function openMine(){
    if(opening||!HOST?.openPhoto)return;opening=true;SND.felt('tap');
    let v=null;try{v=await HOST.openPhoto();}catch{}
    opening=false;if(pickMe!==repaintMe)return;
    photoAt=Date.now();photoJob=Promise.resolve().then(()=>PHOTO);setPhoto(v);
    showMine();
  }
  // 사진 상태가 바뀌면(판을 닫고 돌아옴 · 현상이 끝남) 맨 앞 칸만 다시 그린다. 다른 칸의 번호와 스크롤은 그대로 둔다.
  function repaintMe(){
    const old=rail.querySelector('[data-me]'),html=meTile();
    if(!html){old?.remove();clearMine();return;}
    const box2=document.createElement('div');box2.innerHTML=html;const tile=box2.firstElementChild;
    if(old)old.replaceWith(tile);else{const sl=rail.scrollLeft;rail.prepend(tile);if(sl>0)rail.scrollLeft=sl+tile.offsetWidth+10;}
    if(cur==='me')press(tile);   // 새 칸에도 고른 표시를 바로 둔다(그림 바꾸기만 뒤로 미룬다)
    if(cur==='me'){
      // 같은 사진의 새 주소면 새 그림이 풀린 뒤 칸을 바꾼다(빈 칸이 번쩍이지 않게)
      const shown=vf.querySelector('img:last-of-type');
      if(PHOTO.url&&shown?.complete&&shown.naturalWidth>0&&shown.src!==ME.src){const src=ME.src,im=new Image();im.src=src;im.decode().then(()=>{if(pickMe===repaintMe&&cur==='me'&&PHOTO.url===src){cur=-1;showMine();}},()=>{});}
      else{cur=-1;if(!showMine()){cur='me';clearMine();}}
    }
  }
  pickMe=repaintMe;schedulePhoto();void askPhoto(240000);
  rail.onclick=e=>{if(e.target.closest('[data-me]')){goMe();return;}const t=e.target.closest('.lk-th');if(!t)return;go(+t.dataset.i);};
  // 칸 위에서 좌우로 넘기기
  let x0=null;
  vf.onpointerdown=e=>{if(e.target.closest('button'))return;x0=e.clientX;};
  vf.onpointerup=e=>{if(x0==null)return;const d=e.clientX-x0;x0=null;if(Math.abs(d)<36)return;SND.felt('tap');const n=typeof cur==='number'?cur:-1;go(n<0?0:(n+(d<0?1:-1)+order.length)%order.length);};
  vf.onpointercancel=()=>{x0=null;};
  let lookRelang=null;
  const done=v=>{lkWhyClose();lookFit=null;pickMe=null;if(relangLook===lookRelang)relangLook=null;shoot.onclick=$('#lkLater').onclick=rail.onclick=vf.onpointerdown=vf.onpointerup=null;res(v);};
  lookRelang=()=>{
    $('#lkLater').textContent=change?L('그대로 둘래요'):L('나중에 찍을래요');
    hint.textContent=L(cur===-1?'마음이 바뀌면 나중에 다시 고를 수 있어요':'마음에 들면 셔터를 눌러요');
    rail.querySelectorAll('.lk-th').forEach(b=>b.setAttribute('aria-label',L('모습 번호',{n:+b.dataset.i+1})));
    const meLbl=rail.querySelector('[data-me] .lk-me-label');
    if(meLbl){const ready=!!PHOTO.url,dev=!ready&&photoBusy();meLbl.textContent=L(PHOTO.state==='choose'?'사진 나왔어요':ready?'내 사진':dev?'사진 현상 중':'내 사진으로');}
    const devBox=vf.querySelector('.lk-dev');
    if(devBox)devBox.innerHTML=`<i class="lk-dev-print" aria-hidden="true"></i><b>${esc(L('사진 현상 중'))}</b><span>${esc(L('사진이 나오면 한 장을 골라 학생증에 넣어요'))}</span>`;
  };
  relangLook=lookRelang;
  shoot.onclick=()=>{if(opening)return;const l=cur==='me'?ME:typeof cur==='number'&&cur>=0?order[cur]:null;if(l)done(l);};
  $('#lkLater').onclick=()=>{box.classList.remove('on');done(null);};
  rail.scrollLeft=0;box.classList.add('on');SND.sfx('pix_whoosh_short',.4);
});}
async function shootLook(r){
  const box=$('#look'),t=$('#vnText');box.classList.add('shoot');
  plate(WHO.jiho.n,WHO.jiho.r);t._done=false;await typeInto(t,'자, 여기 보세요.',{cps:23,who:'jiho'});t._done=true;guard(r);
  await sleep(460);guard(r);
  t.textContent='';vnSub('하나, 둘, 셋!');for(const w of ['하나,',' 둘,',' 셋!']){t.append(w);SND.felt('tick');await sleep(620);guard(r);}
  SND.felt('shutter');const f=$('#lkFlash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');$('#lkAf').classList.remove('go');
  await sleep(760);guard(r);
}
/* ══ 학생증 발급: 인쇄(11-03 유호님 「A 인쇄로」) ══
 * 찍은 사진이 부스 프린터 윗틈으로 들어가고, 학생증이 두 번 끊겨 반쯤 나오면 내가 당겨 꺼낸다 → 내 쪽으로 들린다.
 * 움직임 값은 11-03 모션 조사에서 가져왔다: 옮겨 가는 움직임은 M3 Expressive 스프링(강성 · 감쇠비), 기울기는 손가락 자리 기준 최대 14도 ·
 * 놓으면 0.5초 안에 제자리, 저절로 도는 반짝임은 두지 않고 손에 쥔 뒤 손가락(안드로이드는 기울기 센서도)에 답할 때만 빛과 은박이 움직인다. */
const LIN=!!(window.CSS&&CSS.supports&&CSS.supports('animation-timing-function','linear(0, 1)'));
// 스프링(강성 k · 감쇠비 z)을 WAAPI · transition에 넣는 linear() 곡선과 길이로 바꾼다. at(v)는 처음 v에 닿는 시각(ms)
function spring(k,z,fallback='cubic-bezier(.3,1.25,.4,1)'){
  const c=2*z*Math.sqrt(k),dt=1/240;let x=0,v=0,t=0;const pts=[0],ts=[0];
  for(let i=1;i<2400;i++){v+=(-k*(x-1)-c*v)*dt;x+=v*dt;t=i*dt;if(i%4===0){pts.push(x);ts.push(t);}if(t>.12&&Math.abs(1-x)<.0015&&Math.abs(v)<.02)break;}
  pts.push(1);ts.push(t);
  return {duration:Math.round(t*1000),easing:LIN?`linear(${pts.map(p=>+p.toFixed(4)).join(', ')})`:fallback,at:val=>{const i=pts.findIndex(p=>p>=val);return Math.round((i<0?t:ts[i])*1000);}};
}
// 앱 전체의 옮겨 가는 움직임은 이 세 스프링만 쓴다(M3 fast · default · slow). 색 · 투명도는 튕기지 않는다
const SP={fast:spring(800,.6),def:spring(380,.8),slow:spring(200,.8)};
for(const [k,s] of Object.entries(SP))document.documentElement.style.setProperty('--sp-'+k,s.easing);

/* 카드의 빛 · 기울기. 한 프레임 그리기에 transform과 변수 몇 개만 바꾸고, 목표에 닿아 가만하면 그리기도 쉰다 */
const CardFX=(()=>{
  let raf=0,last=0,quiet=0,hold=null,hover=null,gyro=null,g0=null,pullFn=null,bound=false,live=false;
  const T={rx:0,ry:0,vx:0,vy:0,tx:0,ty:0};   // 기울기(도)
  const el={};
  const cl=(v,a)=>Math.max(-a,Math.min(a,v));
  function grab(){for(const k of ['cardRig','cardTilt','idcard','s-card'])el[k]=document.getElementById(k);}
  function paint(){
    const {rx,ry}=T,s=el.idcard.style,m=Math.min(1,(Math.abs(rx)+Math.abs(ry))/16);
    el.cardTilt.style.transform=`rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    s.setProperty('--gx',(50+ry*2.8).toFixed(1)+'%');s.setProperty('--gy',(50-rx*2.8).toFixed(1)+'%');s.setProperty('--go',(.08+m*.92).toFixed(3));s.setProperty('--hr',(ry*9-rx*6).toFixed(1));s.setProperty('--sh',(50+ry*4-rx*2).toFixed(1));s.setProperty('--ga',(Math.atan2(ry,rx)*180/Math.PI).toFixed(1));s.setProperty('--gs',Math.min(.24,m*.28).toFixed(3));
    el.cardRig.style.setProperty('--sx',(-ry*1.2).toFixed(1)+'px');el.cardRig.style.setProperty('--sy',(rx*.9).toFixed(1)+'px');
  }
  function step(t){
    const dt=Math.min(.033,Math.max(.001,(t-last)/1000));last=t;
    const src=live?(hold||hover):null;   // 손에 쥐기 전(당기는 중 · 틈에 걸린 동안)에는 기울이지 않는다
    if(src){const b=el.cardRig.getBoundingClientRect(),nx=cl((src.x-(b.left+b.width/2))/(b.width/2),1),ny=cl((src.y-(b.top+b.height/2))/(b.height/2),1);T.ty=nx*14;T.tx=-ny*14;}
    else if(gyro){T.ty=gyro.x;T.tx=gyro.y;}else{T.tx=0;T.ty=0;}
    T.vx+=(180*(T.tx-T.rx)-19*T.vx)*dt;T.vy+=(180*(T.ty-T.ry)-19*T.vy)*dt;T.rx+=T.vx*dt;T.ry+=T.vy*dt;
    paint();
    const still=!src&&Math.abs(T.tx-T.rx)+Math.abs(T.ty-T.ry)<.05&&Math.abs(T.vx)+Math.abs(T.vy)<.1;
    quiet=still?quiet+dt:0;
    if(quiet>.4){raf=0;return;}
    raf=requestAnimationFrame(step);
  }
  function wake(){if(reduce||raf)return;last=performance.now();quiet=0;raf=requestAnimationFrame(step);}
  function bind(){
    const s=el['s-card'];
    s.addEventListener('pointerdown',e=>{
      if(reduce||e.target.closest('button'))return;
      const onCard=!!e.target.closest('.card-rig');   // 기울어진 카드는 바깥 틀이 먼저 잡힐 때가 있어 카드 자리 전체로 본다
      if(pullFn?!onCard:!live)return;
      hold={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,id:e.pointerId,pull:!!pullFn};
      try{s.setPointerCapture(e.pointerId);}catch{}wake();
    });
    s.addEventListener('pointermove',e=>{
      if(hold&&e.pointerId===hold.id){hold.x=e.clientX;hold.y=e.clientY;if(hold.pull&&pullFn)pullFn.move(hold.y-hold.y0);return;}
      if(e.pointerType!=='mouse'||reduce||!live)return;
      const b=el.cardRig.getBoundingClientRect();
      if(e.clientX>b.left-24&&e.clientX<b.right+24&&e.clientY>b.top-24&&e.clientY<b.bottom+24){hover={x:e.clientX,y:e.clientY};wake();}else if(hover){hover=null;wake();}
    });
    const up=e=>{if(!hold||e.pointerId!==hold.id)return;const h=hold;hold=null;
      // 꾹 눌렀다 떼도 꺼낸다
      if(h.pull&&pullFn&&pullFn.end(e.clientY-h.y0,Math.hypot(e.clientX-h.x0,e.clientY-h.y0)<10))pullFn=null;
      wake();};
    s.addEventListener('pointerup',up);s.addEventListener('pointercancel',up);
    s.addEventListener('pointerleave',()=>{if(hover){hover=null;wake();}});
    // 카드 안의 단추(학생증의 「사진 나왔어요」)는 Enter · Space가 제 누름으로 가게 둔다
    el.cardRig.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;if(e.target!==el.cardRig&&e.target.closest?.('button'))return;e.preventDefault();if(pullFn&&pullFn.end(999,true))pullFn=null;});
    // 기울기 센서: 허락 창 없이 오는 기기(안드로이드)에서만 쓴다 — iOS의 권한 창을 첫 화면에 띄우지 않는다
    if(!reduce&&'DeviceOrientationEvent' in window&&typeof DeviceOrientationEvent.requestPermission!=='function')
      addEventListener('deviceorientation',e=>{if(e.beta==null||e.gamma==null||!live||!s.classList.contains('on'))return;if(!g0)g0={b:e.beta,g:e.gamma};
        const g={x:cl((e.gamma-g0.g)*.7,14),y:cl(-(e.beta-g0.b)*.7,14)};
        if(!gyro||Math.abs(g.x-gyro.x)+Math.abs(g.y-gyro.y)>.3){gyro=g;wake();}});
  }
  return {
    setup(){grab();if(!bound){bind();bound=true;}hold=hover=null;gyro=null;g0=null;pullFn=null;live=false;
      Object.assign(T,{rx:0,ry:0,vx:0,vy:0,tx:0,ty:0});el.cardTilt.style.transform='';paint();},
    kick(vx,vy){T.vx+=vx;T.vy+=vy;wake();},
    onPull(f){pullFn=f;},
    live(on){live=on;if(on)wake();},
    stop(){if(raf)cancelAnimationFrame(raf);raf=0;hold=hover=null;gyro=null;pullFn=null;live=false;}
  };
})();

/* ══ 학생증 ══ */
// 학생 기기 시각의 날짜: 학번(연도-월일)과 발급일 · 명부 날짜에 쓴다
const ymd=t=>{const x=new Date(t),p=n=>String(n).padStart(2,'0');return {y:x.getFullYear(),m:p(x.getMonth()+1),d:p(x.getDate()),dots:`${x.getFullYear()}. ${x.getMonth()+1}. ${x.getDate()}.`};};
function fillCard(){
  const D=DREAM[state.dream],ko=state.name||'신입생';
  // 사진 칸: 찍은 사진(나중에 찍기를 고르면 실루엣)
  $('#idPhoto').innerHTML='<svg viewBox="0 0 92 120" aria-hidden="true"><circle cx="46" cy="46" r="19" fill="rgba(255,255,255,.8)"/><path d="M10 120c3-24 18-38 36-38s33 14 36 38z" fill="rgba(255,255,255,.8)"/></svg>';
  $('#idName').innerHTML=`<span class="nm-ko">${esc(ko)}</span><small><span class="nm-en">${!state.name?'New student':state.nameEn&&state.nameEn!==ko?esc(state.nameEn):'&nbsp;'}</span></small>`;   // 빈 영어 줄도 한 줄 자리를 남겨 이름 글씨가 앉을 곳이 있게
  const day=ymd(state.issuedAt||Date.now());$('#idNo').textContent=`${day.y}-${day.m}${day.d}`;$('#idIssue').textContent=`발급 ${day.dots}`;
  $('#idDept').innerHTML='<span class="dp-t">국제학부 1학년'+(state.from?` · <b>${esc(state.from)}</b>`:'')+'</span>';   // 이름 글씨 자리(placeSign)가 학과 줄을 재므로 그보다 먼저 쓴다(다시 검수 FA1)
  // 부스에서 손으로 쓴 이름 글씨(있을 때만). 쓴 이름이 지금 이름과 다르면 그리지 않는다
  const sg=state.sign&&state.name&&(state.sign.w===state.name||state.name.split(' ').includes(state.sign.w))?signSvg(state.sign,{width:.075,tight:true}):'';
  $('#idSign').innerHTML=sg;$('#idSign').hidden=!sg;
  $('#idDream').textContent='꿈 · '+D.ko;
  $('#cardLine').textContent=LANG==='ko'?`${state.name?state.name+' 씨의':'이제'} 한국 생활이 시작돼요. 이 길 끝에 ${D.goal}${hasBatchim(D.goal)?'이':'가'} 있어요.`:L('학생증 한 줄',{goal:L(D.goal)});
  fitCard();
}
let relangLook=null,cardAskKeys=null;
function fitCard(){
  const card=$('#idcard'),nm=$('#idName'),subEl=nm?.querySelector('small'),en=nm?.querySelector('.nm-en'),info=card?.querySelector('.id-info'),foot=card?.querySelector('.id-foot'),issue=$('#idIssue'),school=card?.querySelector('.id-school');
  if(!card||!nm||!info||!foot){placeSign();return;}
  for(const el of [card,nm,subEl,info,foot,issue,school])el?.removeAttribute('style');
  if(!card.clientHeight||!card.clientWidth){placeSign();return;}
  const ok=()=>{
    if(card.scrollHeight>card.clientHeight||card.scrollWidth>card.clientWidth||info.scrollWidth>info.clientWidth+1)return false;
    if(issue&&issue.offsetTop+issue.offsetHeight+2>foot.offsetTop)return false;
    if(foot.offsetTop+foot.offsetHeight+8>card.clientHeight)return false;
    const cr=card.getBoundingClientRect();
    if(Math.abs(cr.height-card.clientHeight)<1){
      const ir=issue?.getBoundingClientRect(),fr=foot.getBoundingClientRect();
      if((ir&&ir.bottom+2>fr.top)||fr.bottom+8>cr.bottom)return false;
    }
    return true;
  };
  if(ok()){placeSign();return;}
  const blankEn=en&&!en.textContent.trim();
  if(blankEn&&$('#idSign').hidden&&subEl){Object.assign(subEl.style,{marginTop:'0',lineHeight:'0',fontSize:'0'});if(ok()){placeSign();return;}}
  for(let sz=22;sz>=12;sz-=1){
    Object.assign(nm.style,{fontSize:sz+'px',lineHeight:'1.08'});
    if(subEl&&!(blankEn&&$('#idSign').hidden))Object.assign(subEl.style,{fontSize:Math.max(9.5,Math.min(11,sz*.52)).toFixed(1)+'px',marginTop:sz<18?'2px':'3px',lineHeight:'1.15',letterSpacing:sz<18?'.02em':'.05em'});
    if(sz<=17){Object.assign(info.style,{marginTop:'8px',gap:'2px',fontSize:'12px'});if(issue)issue.style.fontSize='11.5px';}
    if(sz<=14){card.style.padding='12px 16px';if(school)school.style.paddingBottom='6px';Object.assign(info.style,{marginTop:'6px',gap:'1px',fontSize:'11px'});if(issue)issue.style.fontSize='10.5px';}
    if(ok())break;
  }
  placeSign();
}
function relangCard(){
  if($('#look')?.classList.contains('on'))relangLook?.();
  const devBox=$('#look .lk-dev');
  if(devBox)devBox.innerHTML=`<i class="lk-dev-print" aria-hidden="true"></i><b>${esc(L('사진 현상 중'))}</b><span>${esc(L('사진이 나오면 한 장을 골라 학생증에 넣어요'))}</span>`;
  if(cardAskKeys&&$('#cardHint')?.classList.contains('on')){$('#cardHint').textContent=L(cardAskKeys[0]);$('#cardRig')?.setAttribute('aria-label',L(cardAskKeys[1]));}
  if(!$('#s-card')?.classList.contains('on'))return;
  const D=DREAM[state.dream];
  $('#cardHead span').textContent=L($('#s-card').classList.contains('view')?'내 학생증':'학생증이 나왔어요');
  $('#cardLine').textContent=LANG==='ko'?`${state.name?state.name+' 씨의':'이제'} 한국 생활이 시작돼요. 이 길 끝에 ${D.goal}${hasBatchim(D.goal)?'이':'가'} 있어요.`:L('학생증 한 줄',{goal:L(D.goal)});
  if(state.look?.mine&&!PHOTO.url)putPhoto();
}
function refreshCard(){
  if(!$('#s-card')?.classList.contains('on'))return;
  fillCard();putPhoto();relangCard();
}
// 이름 글씨 자리: 인쇄된 한글 이름이 끝난 오른쪽(빈자리가 모자라면 영어 이름 줄 오른쪽). 배치 크기(offset)로 재서 카드가 흔들리는 중에도 같다.
// 둘 다 자리가 없으면(아주 긴 이름) 그리지 않는다 — 글씨는 기록에 남아 있다
function placeSign(tries=0){
  const sg=$('#idSign'),card=$('#idcard'),ko=$('#idName .nm-ko'),en=$('#idName .nm-en');
  if(sg.hidden||!ko)return;
  if(!card.offsetWidth||!ko.offsetWidth){if(tries<60)requestAnimationFrame(()=>placeSign(tries+1));return;}
  const W=card.offsetWidth,edge=W-16,box=(el,h)=>({left:el.offsetLeft+el.offsetWidth+10,top:el.offsetTop+(el.offsetHeight-h)/2,h});
  const hKo=Math.min(32,ko.offsetHeight*1.05),lines=Math.round(ko.offsetHeight/(parseFloat(getComputedStyle(ko).lineHeight)||ko.offsetHeight));
  // 자리 차례: ① 인쇄 이름 오른쪽(한 줄일 때) ② 영어 이름 오른쪽 ③ 학과 줄 오른쪽 ④ 빈 영어 줄 맨 왼쪽(작게).
  // 한글로 이름을 친 학생은 영어 이름 줄이 비어 있어(빈칸 하나로 자리만 남김) 긴 이름이어도 ③ · ④에 앉는다 — 숨기지 않는다(화면 검수 F4)
  const blank=en&&!en.textContent.trim(),dp=$('#idDept .dp-t');
  const seats=[()=>lines<=1?box(ko,hKo):null,()=>en&&en.offsetWidth&&!blank?{...box(en,15),top:box(en,15).top+1}:null,()=>dp&&dp.offsetWidth?box(dp,16):null,()=>blank&&en.offsetWidth?{left:en.offsetLeft,top:en.offsetTop+2,h:10}:null];
  let at=null;for(const seat of seats){const b=seat();if(b&&edge-b.left>=(b.h>=30?64:56)){at=b;break;}}
  if(!at){sg.style.visibility='hidden';return;}
  Object.assign(sg.style,{visibility:'',left:at.left+'px',right:'16px',top:at.top+'px',height:at.h+'px'});
}
addEventListener('resize',()=>{if($('#s-card').classList.contains('on'))fitCard();});
document.fonts?.ready?.then(()=>{if($('#s-card')?.classList.contains('on'))fitCard();});
document.fonts?.addEventListener?.('loadingdone',()=>{if($('#s-card')?.classList.contains('on'))fitCard();});
// 사진은 카드의 배치 크기로 자른다(움직이는 중의 화면 크기가 아니라)
// 내 사진은 고른 기준 사진이 생기기 전에는 「사진 현상 중」이고, 사진이 나오면 「사진 나왔어요 · 눌러서 고르기」 단추가 된다(누르면 제2의 나 판에서 한 장을 고른다).
// 지웠거나 시범 밖이면 빈 사진 칸이다.
let photoSeq=0;
function putPhoto(){
  const seq=++photoSeq;
  if(!state.look)return;const p=$('#idPhoto'),l=state.look;
  if(l.mine&&!PHOTO.url){
    if(PHOTO.on&&PHOTO.state==='choose')p.innerHTML=`<button type="button" class="id-dev is-ready" data-pick-photo><span>${esc(L('사진 나왔어요'))}<small>${esc(L('눌러서 고르기'))}</small></span></button>`;
    else if(photoBusy())p.innerHTML=`<div class="id-dev"><span>${esc(L('사진 현상 중'))}</span></div>`;
    else p.replaceChildren();
    return;
  }
  const src=l.mine?PHOTO.url:l.src;if(!src)return;
  const latest=()=>seq===photoSeq&&state.look===l&&(l.mine?PHOTO.url:l.src)===src;
  const im=new Image();im.alt='';im.src=src;
  const fit=()=>Object.assign(im.style,px(lookRects.crop(l,p.clientWidth,p.clientHeight,.6)));
  // 내 사진을 새 주소로 다시 붙일 때는 새 그림이 풀린 뒤 바꾼다(그 사이 칸이 비어 깜빡이지 않게). 처음 붙일 때는 바로 넣고, 그림 크기를 알면 다시 맞춘다.
  const shown=l.mine?p.querySelector('img'):null;
  if(shown?.complete&&shown.naturalWidth>0)im.decode().then(()=>{if(latest()){fit();p.replaceChildren(im);}},()=>{});
  else{fit();p.replaceChildren(im);if(l.mine)im.addEventListener('load',()=>{if(im.isConnected&&latest())fit();},{once:true});}
}
// 학생증의 「사진 나왔어요」 단추: 제2의 나 판을 서울행 틀 위에 열고, 고르고 돌아오면 바로 학생증 · 내 길 머리에 붙인다.
let cardPicking=false;
$('#idPhoto').addEventListener('click',async e=>{
  if(!e.target.closest('[data-pick-photo]')||cardPicking||!HOST?.openPhoto)return;
  cardPicking=true;SND.felt('tap');
  let v=null;try{v=await HOST.openPhoto();}catch{}
  cardPicking=false;photoAt=Date.now();photoJob=Promise.resolve().then(()=>PHOTO);setPhoto(v);
});
function cardEnd(){$('#cardHead').classList.add('on');setTimeout(()=>$('#cardFoot').classList.add('on'),reduce?0:240);}
/* 학생증 다시 보기 · 모습 다시 고르기: 내 길의 내 사진을 누르면 온다 */
function openCardView(){const rig=$('#cardRig');for(const x of [$('#cardSwing'),$('#printer')])x.getAnimations().forEach(a=>a.cancel());$('#cardSwing').style.transform='';$('#cardBox').classList.remove('feeding');$('#printer').classList.remove('busy','on');cardAskDone();if(!state.issuedAt){state.issuedAt=Date.now();save({issuedAt:state.issuedAt});}fillCard();CardFX.setup();rig.classList.add('down');show('s-card');fitCard();putPhoto();$('#s-card').classList.add('view');$('#cardHead span').textContent=L('내 학생증');cardEnd();CardFX.live(true);SND.felt('open');
  // 내 사진은 주소가 5분이면 만료되므로 학생증을 열 때 새 주소로 다시 붙인다(현상이 끝났으면 사진이 이때 들어간다).
  if(state.look?.mine)void askPhoto(0);}
$('#reLook').onclick=async()=>{const lk=await pickLook({change:true});$('#look').classList.remove('on');if(!lk)return;state.look=lk;saveLook(lk);SND.felt('shutter');putPhoto();hooks.buildRoad?.();};
// 카드에 손을 대야 이어지는 순간: 안내 한 줄과 키보드 초점(Enter · 스페이스)
function cardAsk(text,label){cardAskKeys=[text,label];const h=$('#cardHint'),rig=$('#cardRig');h.textContent=L(text);h.classList.add('on');rig.tabIndex=0;rig.setAttribute('role','button');rig.setAttribute('aria-label',L(label));}
function cardAskDone(){cardAskKeys=null;const rig=$('#cardRig');$('#cardHint').classList.remove('on');rig.removeAttribute('tabindex');rig.removeAttribute('role');rig.removeAttribute('aria-label');}

async function revealCard(r,from){
  // 학생증은 처음 받은 날을 발급일로 남긴다(11-23 유호님 「오늘 등록했다면 26년11월23일이고 내일등록하면 26년11월24일」)
  if(!state.issuedAt)state.issuedAt=Date.now();
  save({stage:'card',issuedAt:state.issuedAt});$('#cardHead span').textContent=L('학생증이 나왔어요');
  const rig=$('#cardRig'),box=$('#cardBox'),sw=$('#cardSwing'),pr=$('#printer');
  for(const id of ['cardHead','cardFoot'])$('#'+id).classList.remove('on');cardAskDone();
  rig.classList.remove('down');pr.classList.remove('busy','on');box.classList.remove('feeding');
  for(const x of [sw,pr])x.getAnimations().forEach(a=>a.cancel());
  sw.style.transform='';
  fillCard();CardFX.setup();
  if(reduce){$('#look').classList.remove('on');putPhoto();show('s-card');fitCard();rig.classList.add('down');cardEnd();SND.felt('reward');return;}
  const H=rig.offsetHeight,slit=Math.round(-.14*H),hide=slit-H-4;
  rig.style.setProperty('--slit',slit+'px');box.classList.add('feeding');pr.classList.add('on');
  sw.animate([{transform:`translateY(${hide}px)`}],{fill:'forwards'});
  putPhoto();show('s-card');fitCard();
  if(from&&state.look){flyToSlit(from,slit-39);await sleep(1000);}else{$('#look').classList.remove('on');await sleep(560);}
  guard(r);pr.classList.add('busy');
  let y=hide;
  const go=async(to,ms=300)=>{await sw.animate([{transform:`translateY(${y}px)`},{transform:`translateY(${to}px)`}],{duration:ms,easing:'cubic-bezier(.25,.75,.3,1)',fill:'forwards'}).finished;y=to;};
  for(const f of [.36,.72]){SND.felt('feed');await go(hide+(slit-hide)*f);guard(r);await sleep(150);guard(r);}
  // 반쯤 나오면 멈춘다: 내가 아래로 당기거나 눌러 꺼낸다(보고만 있는 연출로 끝나지 않게)
  pr.classList.remove('busy');cardAsk('카드를 아래로 당겨 꺼내세요','학생증 꺼내기');
  const base=y;
  await new Promise(res=>CardFX.onPull({
    move(dy){const v=Math.max(0,Math.min(slit-base,dy*.75));sw.getAnimations().forEach(a=>a.cancel());sw.style.transform=`translateY(${base+v}px)`;y=base+v;},
    end(dy,tap){if(tap||dy>26){res();return true;}
      const at=y;sw.getAnimations().forEach(a=>a.cancel());sw.style.transform='';y=base;sw.animate([{transform:`translateY(${at}px)`},{transform:`translateY(${base}px)`}],{...SP.def,fill:'forwards'});return false;}
  }));guard(r);
  cardAskDone();sw.getAnimations().forEach(a=>a.cancel());sw.style.transform='';
  SND.felt('page');await go(slit,170);guard(r);
  // 틈에서 빠지면 집어 들어 내 쪽으로 가져온다 · 프린터는 뒤로 물러난다
  box.classList.remove('feeding');SND.felt('eject');
  pr.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-18px) scale(.97)'}],{duration:480,delay:80,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
  sw.animate([{transform:`translateY(${slit}px)`,easing:'cubic-bezier(.3,.6,.4,1)'},{transform:`translateY(${Math.round(slit*.35)}px) scale(1.06) rotate(-1.2deg)`,offset:.38,easing:SP.def.easing},{transform:'none'}],{duration:760,fill:'forwards'});
  setTimeout(()=>rig.classList.add('down'),260);
  await sleep(420);guard(r);
  CardFX.live(true);CardFX.kick(-40,110);SND.felt('reward');SND.sfx('pix_sparkle',.45);
  await sleep(150);guard(r);pr.classList.remove('on');cardEnd();   // 제목은 프린터가 다 물러난 뒤에
}
// 카메라 칸의 사진이 작아지며 프린터 윗틈 위에 섰다가 틈 안으로 미끄러져 들어간다(틈 높이에서 잘라 들어가 보이게)
function flyToSlit(from,yIn){
  const l=state.look,a=$('#app').getBoundingClientRect(),b=$('#cardRig').getBoundingClientRect(),sy=b.top-a.top+yIn,cx=b.left-a.left+b.width/2;
  const s=b.width*.36/from.width,w=from.width*s,h=from.height*s,tx=cx-w/2-from.left,ty=sy-h-from.top;
  $('#look').classList.remove('on');
  const fly=document.createElement('div');fly.className='lk-fly';Object.assign(fly.style,px(from),{transformOrigin:'0 0'});
  const pic=new Image();pic.alt='';pic.src=l.src;Object.assign(pic.style,px(l.view||lookRects.cover(l,from.width,from.height)));fly.append(pic);$('#app').append(fly);
  const anim=fly.animate([
    {transform:'translate(0,0) scale(1)',borderRadius:'22px',clipPath:'inset(0 0 0 0)',easing:'cubic-bezier(.4,0,.2,1)'},
    {transform:`translate(${tx}px,${ty}px) scale(${s})`,borderRadius:`${(10/s).toFixed(1)}px`,clipPath:'inset(0 0 0 0)',offset:.62,easing:'cubic-bezier(.55,0,.85,.55)'},
    {transform:`translate(${tx}px,${ty+h}px) scale(${s})`,borderRadius:`${(10/s).toFixed(1)}px`,clipPath:'inset(0 0 100% 0)'}
  ],{duration:900,fill:'forwards'});
  setTimeout(()=>SND.sfx('pix_whoosh_short',.35),420);
  const end=()=>fly.remove();anim.finished.then(end,end);
}

$('#toPath').onclick=()=>{const viewing=$('#s-card').classList.contains('view');CardFX.stop();if(state.replayOf){const a=state.replayOf;state.replayOf=null;hooks.loadState?.(a);}SND.sfx('pix_whoosh_short',.5);hooks.buildRoad?.();show('s-path');const r=$('#road');r.scrollTop=hooks.roadRest?.(r)??0;if(viewing){$('#s-card').classList.remove('view');hooks.momMaybe?.();}};
export {WHO,COUNTRY,HELLO,optSub,plate,vnSub,gstageFit,say,me,panel,closePanel,pick,chooseCountry,pad,offerName,nameTrace,writeName,gate,callPart,lookPart,ME,PHOTO,photoAt,askPhoto,setPhoto,schedulePhoto,photoWaiting,saveLook,meTile,LOOKS,warmLooks,lookOf,lookOrder,lookRects,faceTile,pickLook,shootLook,LIN,spring,SP,fillCard,fitCard,relangCard,refreshCard,placeSign,putPhoto,cardEnd,openCardView,cardAsk,cardAskDone,revealCard,flyToSlit};
