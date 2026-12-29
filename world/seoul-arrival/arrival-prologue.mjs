// 서울행 첫 장면과 여정 — 휴대폰 필름, 내 방 프롤로그, 거울 앞 꿈 고르기, ‘가’ 따라 쓰기, 입국심사, 서울의 첫 아침.
import {L,sub} from './strings.mjs?v=86d905e43acb';
import {꿈바꾸기,꿈바꾸기닫힘,꿈잠김글} from '../drama/s1/진도기록.mjs';
import {FILM_FOUR,IMG,ANTHEM_DROP,$,reduce,sleep,warm,fillLazy,WARM,ready,ambient,ambientOff,state,held as heldRaw,save,DREAM,show,RUN,SKIP,bumpRun,guard,hooks} from './arrival-runtime.mjs?v=17c7c0a8c250';
import {SND} from './arrival-sound.mjs?v=9643499f9836';
import {optSub,say,me,panel,closePanel,pick,gate,warmLooks} from './arrival-gate.mjs?v=407bce634bd9';
const held=()=>{hooks.syncRoadDoor?.();return heldRaw();};
/* ══ 글자 한 자씩(WORLD 이야기 화면과 같은 규칙: 쉼표 +140ms · 마침표 +230ms · 말줄임 +320ms, 투명도만) ══ */
function typeInto(el,text,{cps=23,who=null,marks=[]}={}){
  return new Promise(res=>{
    el.innerHTML='';const chars=Array.from(text),spans=[];
    let html='';chars.forEach((ch,i)=>{html+=`<span class="c">${ch==='<'?'&lt;':ch}</span>`;});el.innerHTML=html;spans.push(...el.querySelectorAll('.c'));
    const blip=SND.voice(who||'narr',text),base=1000/cps;let k=0,timer=0,done=false;
    const finish=()=>{if(done)return;done=true;clearTimeout(timer);spans.forEach(s=>s.classList.add('on'));
      // 형광펜: 다 나타난 뒤 표시할 낱말을 감싼다
      if(marks.length){let h=el.textContent;for(const m of marks)h=h.replace(m,`<mark class="fresh">${m}</mark>`);el.innerHTML=h;requestAnimationFrame(()=>requestAnimationFrame(()=>el.querySelectorAll('mark').forEach(x=>x.classList.remove('fresh'))));}
      res();};
    el._finish=finish;
    if(reduce){finish();return;}
    const step=()=>{if(done)return;if(k>=spans.length){finish();return;}spans[k].classList.add('on');blip(k);const ch=chars[k];k++;
      const w=ch===' '?base*.55:ch===','?base+140:'.!?'.includes(ch)?base+230:ch==='…'?base+320:base;timer=setTimeout(step,w);};
    step();
  });
}
/* ══ 컷씬 ══ */
let tapWait=null;
function waitTap(ms){return new Promise(res=>{let t=0;const go=()=>{clearTimeout(t);tapWait=null;res();};tapWait=go;if(ms!=null)t=setTimeout(go,ms);});}
$('#s-cut').addEventListener('click',e=>{if(e.target.closest('button'))return;const n=$('#narr'),p=$('#paText');
  if(n._finish&&!n._done){n._finish();return;}if(p._finish&&!p._done){p._finish();return;}if(tapWait)tapWait();});
let layer=0;
const CUT_POS={mirror:'50% 70%'};
function setCut(name,{kb='in',instant=false,hard=false}={}){
  const next=layer?$('#cutA'):$('#cutB'),prev=layer?$('#cutB'):$('#cutA');layer^=1;
  ambient(IMG[name]);const img=next.querySelector('img');img.src=IMG[name];img.getAnimations().forEach(a=>a.cancel());img.style.transform='';img.style.objectPosition=CUT_POS[name]||'';
  if(!reduce&&kb!=='still'){const K={in:['scale(1.0)','scale(1.07) translate(0,-1%)'],out:['scale(1.08)','scale(1.0)'],left:['scale(1.08) translate(1.5%,0)','scale(1.08) translate(-1.5%,0)'],up:['scale(1.06) translate(0,1.5%)','scale(1.06) translate(0,-1.5%)']}[kb];
    img.animate([{transform:K[0]},{transform:K[1]}],{duration:11000,easing:'ease-out',fill:'forwards'});}
  if(instant){next.style.transition='none';if(hard)prev.style.transition='none';next.classList.add('on');prev.classList.remove('on');void next.offsetWidth;next.style.transition='';prev.style.transition='';}
  else{next.classList.add('on');setTimeout(()=>prev.classList.remove('on'),900);}
  return img;
}
// 그림이 풀린 뒤에 컷을 바꾼다
async function cut(name,opt){await ready(name);return setCut(name,opt);}
async function veil(on,{white=false,ms=450}={}){const v=$('#veil');v.classList.toggle('white',white);v.style.transitionDuration=ms+'ms';v.classList.toggle('on',on);await sleep(ms);}
// 이야기 글은 한국어, 그 아래 작은 줄이 화면 언어(한국어 화면이면 없다)
function narrSub(text){const s=$('#narrSub'),v=sub(text);s.classList.remove('out');s.textContent=v;s.hidden=!v;}
async function narrate(r,text,{hold=null,marks=[]}={}){
  guard(r);const n=$('#narr');n.classList.remove('out');n._done=false;narrSub(text);
  await typeInto(n,text,{cps:15,marks});n._done=true;guard(r);
  $('#tapHint').classList.toggle('on',!state.seenHint);
  await waitTap(hold??(1300+text.length*42));guard(r);
  state.seenHint=true;$('#tapHint').classList.remove('on');
  n.classList.add('out');$('#narrSub').classList.add('out');await sleep(380);guard(r);
}
/* ══ 휴대폰 속 필름 ══
 * 첫 화면에서 돌던 리벳의 첫 공개 필름이 누른 뒤에도 화면 가득 이어지고, 카메라가 물러나면 그 필름이 내 방 휴대폰 속이었음이 드러난다
 * (12-16 유호님 「우리 아이돌 뮤비 준비되어있는거로 … 전부 다 재구성」). 새로 만든 장면은 없다.
 * 앞 세 컷은 한 사람씩이고 남산타워가 보이는 다리에 넷이 서는 컷이 2.9초라, 2.65초에 물러나기 시작하는 카메라와 맞는다.
 * 주소는 첫 화면이 이미 받은 것을 그대로 쓴다(세로는 두 필름을 이은 한 편, 가로는 리벳 한 편. 둘 다 리벳이 맨 앞이다). 첫 화면 없이 시작했거나 그 주소가 안 열리면 리벳 한 편을 받는다.
 * 밑에 깐 사진이 필름의 첫 장이라 영상이 늦게 와도 사진이 움직이기 시작한 것처럼 이어진다. 움직임 줄이기, 데이터 절약, 영상이 안 열릴 때는 넷이 다 보이는 사진이 선다. */
const film=(()=>{
  const CDN='https://cdn.synk.im/site/v1/world-title/',st=$('#roomStage'),box=st.querySelector('.screen-in'),v=$('#roomFilm'),seek=$('#roomSeek'),net=navigator.connection,calm=reduce||net?.saveData===true;
  // 필름의 컷(1.04초, 2.04초, 2.92초)이 곡의 박(0.47초)에 앉게 아주 조금 빠르게 돌린다
  const RATE=1.04;
  // 방이 드러난 뒤 휴대폰이 되돌려 보는 대목: 남산타워가 보이는 다리에 넷이 서고 함께 달리는 두 컷, 곡의 네 박이다. 해설 「몇 번을 돌려 봤는지 몰라요」가 그대로 눈에 보인다
  const AGAIN=[2.93,4.87];
  // [필름 시각, 손과 이불에 닿는 빛]: 장마다 잰 필름의 밝기다. 컷이 바뀌면 방의 빛도 함께 바뀐다(리벳은 7.92초까지, 그 뒤는 이은 한 편의 녹틴)
  const RIVET_END=7.92,LIGHT=[[0,.83],[2.5,.76],[2.92,1],[4.21,.88],[5,.68],[5.6,.36],[6.17,.95],[6.67,.56],[7.12,.65],[7.92,.37],[9.25,.2],[10.6,.3],[11.6,.55]];
  let live=false,spare=false,next=0,replay=false;
  // 영상은 첫 화면과 같은 규칙으로 고른다: 크게 늘려야 하는 화면은 1080 판, 느린 망은 720 판. 이름에 확장자를 붙여 적지 않는 까닭도 첫 화면과 같다(공개판 빌드)
  const rivet=()=>CDN+($('#app').clientHeight*(devicePixelRatio||1)>1600&&!/(?:^|-)(?:2g|3g)$/.test(net?.effectiveType||'')?'88cadf1fe5370d3b/world-title-rivet-1080':'767c84171ff14645/world-title-rivet')+'.mp4';
  const fromTitle=()=>{try{return window.parent!==window&&window.parent.document.querySelector('.synk-opening [data-team="rivet"] video')?.currentSrc||'';}catch{return '';}};
  const four=()=>{const i=new Image();i.onload=()=>{$('#roomStill').src=FILM_FOUR;};i.src=FILM_FOUR;};
  const light=()=>{let n=LIGHT[0][1];for(const [at,lv] of LIGHT)if(v.currentTime>=at)n=lv;st.style.setProperty('--lit',n);seek.style.transform=`scaleX(${Math.min(1,v.currentTime/RIVET_END).toFixed(4)})`;};
  const each=!!v.requestVideoFrameCallback,ask=f=>each?v.requestVideoFrameCallback(f):requestAnimationFrame(f),drop=n=>each?v.cancelVideoFrameCallback(n):cancelAnimationFrame(n);
  const follow=()=>{if(!live)return;if(replay&&!v.seeking&&v.currentTime>=AGAIN[1])v.currentTime=AGAIN[0];light();drop(next);next=ask(follow);};
  const open=src=>{v.src=src;Promise.resolve(v.play()).catch(e=>{if(live&&e?.name==='NotAllowedError')fail();});};
  const release=()=>{live=false;box.classList.remove('rolling');v.pause();v.removeAttribute('src');v.load();};
  function fail(){release();four();}
  // 곡과 필름은 따로 열려 조금씩 어긋난다. 컷이 가장 가까운 박에 앉도록 0.6초 동안 빠르기를 바꿔 맞춘다(어긋남은 늘 반 박 안이다)
  function sync(el){
    if(!live||!el||el.paused||v.paused)return;
    const late=(el.currentTime-ANTHEM_DROP[0]+.04)*RATE-v.currentTime,beat=.47*RATE,off=late-Math.round(late/beat)*beat;if(Math.abs(off)<.03)return;
    v.playbackRate=RATE+off/.6;setTimeout(()=>{if(live)v.playbackRate=RATE;},600);
  }
  function start(el){
    st.classList.remove('gone');light();if(calm)return;
    live=true;spare=false;replay=false;v.loop=true;v.muted=true;v.defaultPlaybackRate=v.playbackRate=RATE;
    v.addEventListener('playing',()=>{if(!live)return;box.classList.add('rolling');follow();setTimeout(()=>sync(el),200);},{once:true});
    open(fromTitle()||rivet());
  }
  // 드라마 장면이 다 덮었거나 이야기를 건너뛰면 영상을 놓아준다
  function stop(){st.classList.add('gone');if(live)release();}
  // 카메라가 물러나기 시작하면 부른다. 그 대목의 끝에 닿을 때마다 앞으로 되돌린다
  const again=()=>{replay=true;};
  v.addEventListener('error',()=>{if(!live||!v.getAttribute('src'))return;if(spare){fail();return;}spare=true;box.classList.remove('rolling');open(rivet());v.addEventListener('playing',()=>{if(live){box.classList.add('rolling');follow();}},{once:true});});
  document.addEventListener('visibilitychange',()=>{if(live&&!document.hidden&&v.paused)Promise.resolve(v.play()).catch(()=>{});});
  if(calm){four();$('#titleImg').src=FILM_FOUR;}
  return {start,stop,again,get live(){return live;}};
})();
const roomOff=()=>{$('#roomStage').classList.remove('on','full');$('#s-cut').classList.remove('film');film.stop();};

/* 0 → 1: 누르면 곡이 터지면서 필름이 화면 가득 이어지고, 그 화면이 내 방 휴대폰 속이었음이 드러난다 */
async function begin(){
  const t=$('#s-title');if(t.classList.contains('go'))return;t.classList.add('go');
  SND.unlock();SND.warmAll();warm(WARM.first);const el=SND.play('bgm_anthem',{at:ANTHEM_DROP[0]-.04,vol:.95,fade:.05});
  const r=bumpRun(),st=$('#roomStage'),f=stageFit();
  st.classList.remove('drama','dark');st.classList.add('on','full');$('#s-cut').classList.add('film');$('#cutA').classList.remove('on');$('#cutB').classList.remove('on');
  st.style.transform=f.full;ambientOff();film.start(el);
  // 입구에서 필름으로는 전환 없이 바로 자른다 — 번쩍임도 번짐도 없이 곡의 첫 박에 첫 컷이 온다
  for(const id of ['s-title','s-cut'])$('#'+id).style.transition='none';
  show('s-cut');$('#skipBtn').hidden=true;void st.offsetWidth;
  for(const id of ['s-title','s-cut'])$('#'+id).style.transition='';
  if(!reduce)st.animate([{transform:f.full},{transform:f.zoom}],{duration:2650,easing:'cubic-bezier(.3,0,.2,1)',fill:'forwards'});
  await sleep(2650);if(r!==RUN)return;
  try{await prologue(r);}catch(e){if(e!==SKIP)throw e;}
}
$('#s-title').addEventListener('click',begin);
// 키보드 · 스위치 입력으로도 시작한다(안의 「정문부터」 단추는 제 일을 한다)
$('#s-title').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target===e.currentTarget){e.preventDefault();begin();}});
/* 방 판 자리: 그림(941×1672)을 화면에 덮어 깔고, 휴대폰 화면 사각형이 화면을 꼭 채우는 배율 · 이동을 잰다 */
const RS={l:.3337,t:.2919,w:.3358,h:.3732,ar:941/1672,snug:1.004,over:1.06};
function stageFit(){
  const app=$('#app').getBoundingClientRect(),vw=app.width,vh=app.height;let w,h;
  if(vw/vh>RS.ar){w=vw;h=vw/RS.ar;}else{h=vh;w=vh*RS.ar;}
  const st=$('#roomStage'),L=(vw-w)/2,T=(vh-h)/2;Object.assign(st.style,{width:w+'px',height:h+'px',left:L+'px',top:T+'px'});
  const ox=w*(RS.l+RS.w/2),oy=h*(RS.t+RS.h/2);st.style.transformOrigin=`${ox}px ${oy}px`;
  // 휴대폰 화면 사각형이 화면을 덮는 배율(fit). full은 꼭 맞게(세로 화면에서는 첫 화면 필름과 같은 크기), zoom은 조금 더 들어간 자리로 둥근 모서리까지 화면 밖이다
  const rw=w*RS.w,rh=h*RS.h,fit=Math.max(vh/rh,vw/rw),to=`translate(${vw/2-(L+ox)}px,${vh/2-(T+oy)}px)`;
  return {full:`${to} scale(${fit*RS.snug})`,zoom:`${to} scale(${fit*RS.over})`};
}
async function prologue(r){
  const st=$('#roomStage'),f=stageFit();
  st.style.transform=reduce?'none':f.zoom;st.classList.remove('full');$('#s-cut').classList.remove('film');film.again();
  // 카메라가 휴대폰에서 멀어지는 동안 곡도 휴대폰 스피커 소리로 바뀐다
  SND.muffle('bgm_anthem',true,2.2);SND.level('bgm_anthem',.55,2.2);SND.play('amb_room',{vol:.8,fade:2.4,bus:'amb'});
  if(!reduce){
    await st.animate([{transform:f.zoom},{transform:'translate(0,0) scale(1)'}],{duration:2300,easing:'cubic-bezier(.65,0,.2,1)',fill:'forwards'}).finished.catch(()=>{});
  }
  guard(r);$('#skipBtn').hidden=false;
  if(!reduce)st.animate([{transform:'translate(0,0) scale(1)'},{transform:'translate(0,0) scale(1.05)'}],{duration:14000,easing:'ease-out',fill:'forwards'});
  await sleep(500);
  await narrate(r,'몇 번을 돌려 봤는지 몰라요.');
  // 둘째 줄과 함께 휴대폰 화면이 뮤직비디오에서 드라마 한 장면(한강 · 우산)으로 — 배우 갈래의 씨앗
  st.classList.add('drama');setTimeout(()=>{if(st.classList.contains('drama'))film.stop();},1500);
  await narrate(r,'이 뮤직비디오도, 드라마 속 그 장면도.');
  await narrate(r,'언젠가 꼭, 저 도시에 가 보고 싶었어요.');
  // 휴대폰을 끄고 — 다들 잠든 밤, 거울 앞
  film.stop();st.classList.add('dark');SND.felt('tap');SND.stop('bgm_anthem',1.4);SND.play('amb_room',{vol:.55,fade:2,bus:'amb'});
  // 다들 잠든 방 — 벽시계 초침이 아주 작게 시작해 9초에 걸쳐 들어온다
  SND.play('amb_clock',{vol:.4,fade:9,bus:'amb'});
  await sleep(reduce?300:1100);guard(r);
  await veil(true,{ms:700});guard(r);
  roomOff();await cut('mirror',{kb:'still',instant:true});guard(r);
  await sleep(300);await veil(false,{ms:1100});guard(r);
  await mirrorPart(r);
  await journey(r);
}
function confetti(color){
  if(reduce)return;const c=$('#confetti'),x=c.getContext('2d');const d=devicePixelRatio;c.width=c.offsetWidth*d;c.height=c.offsetHeight*d;
  const P=Array.from({length:120},()=>({x:c.width/2,y:c.height*.42,vx:(Math.random()-.5)*14*d,vy:(-Math.random()*13-4)*d,s:(Math.random()*5+3)*d,r:Math.random()*6,vr:(Math.random()-.5)*.4,c:Math.random()<.5?color:Math.random()<.5?'#fff':'#E9EEF5'}));
  let n=0;(function f(){x.clearRect(0,0,c.width,c.height);for(const p of P){p.vy+=.32*d;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.globalAlpha=Math.max(0,1-n/150);x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);x.restore();}if(++n<150)requestAnimationFrame(f);else x.clearRect(0,0,c.width,c.height);})();
}
document.querySelectorAll('.dream').forEach(btn=>btn.addEventListener('click',()=>{
  const s=$('#s-dream');if(s.classList.contains('picked'))return;
  const k=btn.dataset.dream,D=DREAM[k];if(state.prologue&&state.prevDream==null)state.prevDream=state.dream;state.dream=k;document.body.dataset.dream=k;
  btn.classList.add('chosen');s.dataset.pick=k;s.classList.add('picked');
  const fl=$('#flash');fl.classList.remove('go');void fl.offsetWidth;fl.classList.add('go');
  confetti(getComputedStyle(document.body).getPropertyValue('--dream'));
  // 꿈을 고르는 순간 휴대폰 속 소리가 방을 채운다
  SND.felt('reward');SND.sfx('pix_sparkle',.6);
  if(!state.prologue){const r=RUN;SND.muffle('bgm_anthem',false,.5);SND.level('bgm_anthem',.9,.4);setTimeout(()=>{if(r===RUN)SND.level('bgm_anthem',.5,2.4);},2600);}
  $('#sheetEn').textContent=L(D.ko);$('#sheetTitle').textContent=L(D.title);
  // 이야기 안에서는 이야기 한 줄만, 꿈 바꾸기에서는 무엇이 바뀌는지와 꿈 장면
  $('#sheetLine').innerHTML=state.prologue?L(D.line).replace(/「[^」]+」\S*|«[^»]+»\S*/g,m=>`<span class="nw">${m}</span>`):L(D.story);
  $('#sheetChips').innerHTML=state.prologue?[...D.scenes.slice(0,3),D.goal].map(t=>`<span>${L(t)}</span>`).join(''):'';
  $('#goPath').textContent=state.prologue?L('이 꿈으로 바꾸기'):L('이 꿈을 안고 출발');
  setTimeout(()=>{$('#sheet').classList.add('on');SND.felt('open');},reduce?0:650);
}));
function unpick(){const s=$('#s-dream');$('#sheet').classList.remove('on');s.classList.remove('picked');document.querySelectorAll('.dream').forEach(b=>b.classList.remove('chosen'));}
function relangDream(){
  const D=DREAM[state.dream];if(!D)return;
  if($('#s-dream')?.classList.contains('picked')){
    $('#sheetEn').textContent=L(D.ko);$('#sheetTitle').textContent=L(D.title);
    $('#sheetLine').innerHTML=state.prologue?L(D.line).replace(/「[^」]+」\S*|«[^»]+»\S*/g,m=>`<span class="nw">${m}</span>`):L(D.story);
    $('#sheetChips').innerHTML=state.prologue?[...D.scenes.slice(0,3),D.goal].map(t=>`<span>${L(t)}</span>`).join(''):'';
    $('#goPath').textContent=state.prologue?L('이 꿈으로 바꾸기'):L('이 꿈을 안고 출발');
  }
  if($('#mirror')?.classList.contains('lit')||$('#mrSheet')?.classList.contains('on')){$('#mrEn').textContent=L(D.ko);$('#mrTitle').textContent=L(D.title);$('#mrLine').textContent=L(D.story);}
}
$('#rePick').onclick=()=>{unpick();if(!state.prologue){SND.level('bgm_anthem',.55,.8);SND.muffle('bgm_anthem',true,.8);}};
let leaving=false;
$('#goPath').onclick=async()=>{
  if(leaving)return;leaving=true;setTimeout(()=>{leaving=false;},1500);
  if(state.prologue){
    // 5화 최종 심사 합격(door) 뒤에는 모듈이 꿈 바꾸기를 거절한다. 그때는 저장하지 않고 확정된 문이나 앞 꿈으로 돌린다(문은 내 길에서 이미 막혀 있다)
    const w=꿈바꾸기(held(),state.dream);
    if(!w.ok){state.dream=held().door??state.prevDream??state.dream;document.body.dataset.dream=state.dream;state.prevDream=null;$('#s-dream').classList.remove('change');unpick();hooks.roadBack();hooks.dreamLocked();return;}
    state.held={...held(),dream:state.dream};state.prevDream=null;save({dream:state.dream});warm(WARM.road(state.dream));$('#s-dream').classList.remove('change');hooks.roadBack();setTimeout(unpick,600);hooks.momMaybe();return;}
  const r=bumpRun();try{await journey(r);}catch(e){if(e!==SKIP)throw e;}
};
$('#closeDream').onclick=e=>{e.stopPropagation();const lockedDoor=held().door;if(lockedDoor||state.prevDream!=null){state.dream=lockedDoor??state.prevDream;document.body.dataset.dream=state.dream;state.prevDream=null;}$('#s-dream').classList.remove('change');unpick();hooks.roadBack();if(lockedDoor)hooks.dreamLocked();else hooks.momMaybe();};

/* ══ 거울 앞: 꿈이 생기는 순간(결정 11-03) ══
 * 「어떤 꿈이었나요?」라고 묻는 대신, 다들 잠든 밤 거울 앞 서랍장 위에 몰래 꺼내 보던 물건 둘 중 하나를 누른다:
 * 연습화와 이어폰 = 아이돌, 밑줄 친 대본 = 배우. 고른 물건은 가방 맨 위에 다시 나온다. 색종이 대신 그 물건에만 불빛이 남는다.
 * 고르기 칸 자리는 거울 그림(941×1672)에서 잰 비율이고, 컷 그림과 같은 cover · 위치(가로 50% · 세로 70%) 계산으로 화면에 놓는다. */
const MIRROR={"idol":{"x":0.277,"y":0.679,"w":0.38,"h":0.17},"actor":{"x":0.728,"y":0.697,"w":0.44,"h":0.16}};
const MIRROR_LINE={idol:'거울 앞이, 내 첫 연습실이었어요.',actor:'거울 앞이, 내 첫 촬영장이었어요.'};
function mirrorFit(){
  const s=$('#s-cut').getBoundingClientRect(),iw=941,ih=1672,k=Math.max(s.width/iw,s.height/ih),ox=(s.width-iw*k)/2,oy=(s.height-ih*k)*.7;
  for(const b of document.querySelectorAll('.mr-pick')){const m=MIRROR[b.dataset.dream];
    Object.assign(b.style,{left:ox+(m.x-m.w/2)*iw*k+'px',top:oy+(m.y-m.h/2)*ih*k+'px',width:m.w*iw*k+'px',height:m.h*ih*k+'px'});}
  const c=document.querySelector('.mr-pick.chosen');
  if(c){const m=MIRROR[c.dataset.dream],box=$('#mirror');box.style.setProperty('--mx',ox+m.x*iw*k+'px');box.style.setProperty('--my',oy+m.y*ih*k+'px');box.style.setProperty('--mr',Math.max(m.w*iw*k,m.h*ih*k)*.62+'px');}
}
// 시트가 올라오면 고른 물건이 시트에 가리지 않게 그림과 불빛을 함께 올린다(위로 넘치지는 않게)
function mirrorLift(on){
  const sc=$('#s-cut'),c=document.querySelector('.mr-pick.chosen');
  if(!on||!c){sc.classList.remove('mr-up');return;}
  // 올리기 전 좌표(mirrorFit이 넣은 top · height)로 잰다 — 화면에 보이는 자리는 이미 올라가 있어 다시 재면 번갈아 뒤집힌다
  const s=sc.getBoundingClientRect(),y0=parseFloat(c.style.top),y1=y0+parseFloat(c.style.height),top=s.height-$('#mrSheet').offsetHeight+40;
  const up=Math.min(Math.max(0,y1-top),Math.max(0,y0-12));
  sc.style.setProperty('--mrUp',up+'px');sc.classList.add('mr-up');
}
addEventListener('resize',()=>{if($('#mirror').classList.contains('on')){mirrorFit();if($('#s-cut').classList.contains('mr-up'))mirrorLift(true);}});
async function mirrorPart(r,{intro=true}={}){
  const box=$('#mirror'),hint=$('#mrHint'),sheet=$('#mrSheet'),picks=[...document.querySelectorAll('.mr-pick')];
  box.classList.remove('lit','done');picks.forEach(b=>b.classList.remove('chosen'));sheet.classList.remove('on');mirrorLift(false);
  if(intro){await sleep(500);guard(r);await narrate(r,'다들 잠든 밤이면,',{hold:1000});await narrate(r,'몰래 꺼내 보는 게 있었어요.',{hold:1000});}
  mirrorFit();hint.dataset.l='마음이 가는 쪽을 눌러 보세요';hint.textContent=L(hint.dataset.l);box.classList.add('on');hint.classList.add('on');$('#skipBtn').hidden=true;
  for(;;){
    const k=await new Promise(res=>picks.forEach(b=>b.onclick=e=>{e.stopPropagation();res(b.dataset.dream);}));guard(r);
    hint.dataset.l=꿈바꾸기닫힘(held())&&k!==held().door?꿈잠김글:'마음이 가는 쪽을 눌러 보세요';
    // 5화 최종 심사에 붙은 기록으로 이야기를 다시 보면 붙은 문의 물건만 집을 수 있다(내 길의 꿈 바꾸기와 같은 잠금, 같은 안내)
    if(꿈바꾸기닫힘(held())&&k!==held().door){hint.textContent=L(꿈잠김글);continue;}
    picks.forEach(b=>b.onclick=null);
    const D=DREAM[k],b=picks.find(x=>x.dataset.dream===k);state.dream=k;document.body.dataset.dream=k;
    b.classList.add('chosen');mirrorFit();box.classList.add('lit');hint.classList.remove('on');SND.felt('heart');
    $('#mrEn').textContent=L(D.ko);$('#mrTitle').textContent=L(D.title);$('#mrLine').textContent=L(D.story);
    await sleep(reduce?0:700);guard(r);sheet.classList.add('on');box.classList.add('ask');mirrorLift(true);SND.felt('open');$('#mrGo').focus({preventScroll:true});
    const go=await new Promise(res=>{$('#mrGo').onclick=e=>{e.stopPropagation();res(true);};$('#mrBack').onclick=e=>{e.stopPropagation();res(false);};});guard(r);
    sheet.classList.remove('on');box.classList.remove('ask');mirrorLift(false);
    if(go){state.dreamPicked=true;save({stage:'dream',dream:state.dream});warm(WARM.story(state.dream));fillLazy();warmLooks();break;}
    box.classList.remove('lit');b.classList.remove('chosen');hint.classList.add('on');b.focus({preventScroll:true});
  }
  box.classList.add('done');SND.felt('select');
  await narrate(r,MIRROR_LINE[state.dream],{hold:1400});
  box.classList.remove('on','lit','done');
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#mrSheet').classList.contains('on')){e.preventDefault();$('#mrBack').click();}});

/* 13판 서울의 첫 아침(11-04 유호님 「활기찬 곡으로 바뀌는데 너무 빨리 지나가 아쉽다 — 5~10초라도 이 노래와 설렘을 느끼게」):
 * 「안녕, 서울.」 드롭 뒤 테마 곡의 마디에 맞춰 2마디째 서울역 개찰구 → 5마디째 학교 가는 버스 → 8마디째(마디 묶음 끝) 정문으로 끊어 간다.
 * 개찰구에서는 드라마에서 듣던 교통카드 「삑」, 버스 창밖 간판에서는 책상에서 처음 써 본 「가」를 알아본다.
 * 누를 자리(리더기 · 간판의 「가」)는 눌러도 되고, 안 누르면 그 마디에 저절로 — 박자는 곡의 재생 시각으로 맞추고, 곡이 멈춰 있으면 시계로 간다. */
const BAR=.47*4;
// r(RUN)이 바뀌면(건너뛰기) 기다림도 바로 끝낸다 — 그 마디까지 rAF가 돌지 않게
function atBar(el,t0,n,r){const target=ANTHEM_DROP[1]+n*BAR,wall=t0+n*BAR*1000;
  return new Promise(res=>{(function f(){const now=performance.now(),live=el&&!el.paused&&el.readyState>=3&&el.currentTime>ANTHEM_DROP[1]-3;
    if((r!=null&&r!==RUN)||(live?el.currentTime>=target-.03:now>=wall)||now>=wall+1500)return res();requestAnimationFrame(f);})();});}
function chip(title,when){const p=$('#place'),s=sub(title);p.innerHTML=`<b>${title}</b><span>${s?s+' · ':''}${L(when)}</span>`;p.classList.add('on');}
// 누를 자리: 그림(941×1672) 안의 비율 — 컷 그림과 같은 cover 계산으로 화면에 놓는다
const SPOTS={tmoney:{x:.340,y:.524,w:.37,h:.154,kind:'reader',label:'교통카드 찍기'},bus:{x:.4835,y:.4193,w:.15,h:.085,kind:'glyph',label:'간판의 ‘가’ 누르기'}};
function spotOn(name){
  const S=SPOTS[name],sp=$('#spot'),b=$('#s-cut').getBoundingClientRect(),k=Math.max(b.width/941,b.height/1672),dx=(b.width-941*k)/2,dy=(b.height-1672*k)/2;
  Object.assign(sp.style,{left:dx+S.x*941*k+'px',top:dy+S.y*1672*k+'px',width:S.w*941*k+'px',height:S.h*1672*k+'px'});
  sp.className='spot '+S.kind;sp.setAttribute('aria-label',L(S.label));sp.hidden=false;void sp.offsetWidth;sp.classList.add('on');
  return new Promise(res=>{sp.onclick=e=>{e.stopPropagation();sp.onclick=null;res(true);};});
}
function spotOff(){const sp=$('#spot');sp.onclick=null;sp.classList.remove('on','hit');setTimeout(()=>{if(!sp.classList.contains('on'))sp.hidden=true;},260);}
// 마디를 타는 속마음 한 줄 — 기다리지 않는다(앞 줄이 아직 나오는 중이면 끝까지 보여 주고 바꾼다)
function beatLine(text){const n=$('#narr');if(n._finish&&!n._done)n._finish();n.classList.remove('out');n._done=false;narrSub(text);return typeInto(n,text,{cps:18}).then(()=>{n._done=true;});}
async function seoulMorning(r,el,t0){
  const sp=$('#spot'),n=$('#narr');
  // 서울역 개찰구: 교통카드 「삑」 — 누르면 바로, 안 누르면 3마디 첫 박에(고리를 알아보고 누를 틈 1.9초 —
  SND.stop('amb_train',.6);setCut('tmoney',{kb:'still',instant:true,hard:true});chip('서울역','오전 8시 12분');
  let tap=spotOn('tmoney');
  await Promise.race([tap,atBar(el,t0,3,r)]);guard(r);
  sp.classList.add('hit');SND.felt('beep');
  await sleep(380);guard(r);beatLine('드라마에서만 듣던 그 소리.');
  await atBar(el,t0,5,r);guard(r);
  // 학교 가는 버스: 창밖 간판에서 아는 글자 — 책상에서 처음 써 본 「가」.
  // 「어? 저 글자, 나 아는데.」가 다 나온 뒤에 「가」 고리를 켠다(먼저 누르면 그 줄을 읽을 틈이 없었다 —
  spotOff();n.classList.add('out');$('#narrSub').classList.add('out');
  setCut('bus',{kb:'still',instant:true,hard:true});chip('학교 가는 버스','오전 8시 40분');
  await sleep(250);guard(r);await beatLine('어? 저 글자, 나 아는데.');guard(r);
  await sleep(350);guard(r);tap=spotOn('bus');
  await Promise.race([tap,atBar(el,t0,6.5,r)]);guard(r);
  sp.classList.add('hit');SND.felt('reward');
  await sleep(300);guard(r);beatLine('‘가’. 밤마다 쓰던 바로 그 글자.');
  await atBar(el,t0,8,r);guard(r);
  spotOff();n.classList.add('out');$('#narrSub').classList.add('out');$('#place').classList.remove('on');
}
/* 2: 유학 준비 · 한국어 → 합격 → 짐 → 기내 방송 → 한강의 「안녕」 → 정문 */
async function journey(r){
  const D=DREAM[state.dream];roomOff();
  SND.stop('bgm_anthem',1.6);SND.stop('amb_room',1.6);SND.stop('amb_clock',1.6);SND.sfx('pix_whoosh_cinematic',.4);
  await veil(true,{ms:700});guard(r);setTimeout(unpick,300);
  $('#narr').innerHTML='';$('#narrSub').hidden=true;await cut('desk_'+state.dream,{kb:'in',instant:true});guard(r);show('s-cut');
  SND.play('bgm_journey',{at:0,vol:.8,fade:1.2});SND.play('amb_dawn',{vol:.7,fade:2,bus:'amb'});
  await sleep(500);await veil(false,{ms:1100});guard(r);
  await narrate(r,D.desk[0]);
  await narrate(r,D.desk[1]);
  await narrate(r,'한국에서 오디션을 보려면, 먼저 한국에 가야 했어요.');
  await narrate(r,'그래서 유학을 준비했어요.');
  await narrate(r,'엄마한테는, 공부하러 간다고만 했어요.');
  await narrate(r,'한국어는 매일 밤, 한 줄씩.');
  await traceGa(r);
  await narrate(r,'가, 나, 다… 그렇게 밤마다.',{hold:1500});
  await sleep(400);guard(r);
  banner('mail');SND.sfx('pix_notification',.7);
  await sleep(1600);guard(r);
  await narrate(r,'그리고 봄을 앞둔 어느 새벽.',{hold:1700});
  await narrate(r,'합격이었어요.',{hold:2200});
  $('#banner').classList.remove('on');
  // 짐
  SND.stop('amb_dawn',1.5);await cut('bag_'+state.dream,{kb:'out'});guard(r);await sleep(900);guard(r);
  await narrate(r,'짐은 가방 하나.');
  await narrate(r,D.bag,{hold:1200});
  SND.sfx('sfx_zip',.8);await sleep(1500);guard(r);
  // 떠나기 전날 밤 — 엄마가 앞주머니에
  await cut('mom',{kb:'in'});guard(r);SND.play('amb_room',{vol:.45,fade:1.5,bus:'amb'});SND.level('bgm_journey',.6,2);await sleep(1000);guard(r);
  await narrate(r,'떠나기 전날 밤, 엄마가 가방 앞주머니에 뭔가를 넣었어요.');
  await narrate(r,'모른 척했어요.',{hold:1900});
  // 출국장 — 돌아보지 않았다, 그리고 메시지
  SND.stop('amb_room',1.2);await cut('airport',{kb:'out'});guard(r);SND.play('amb_airport',{vol:.75,fade:1.5,bus:'amb'});SND.level('bgm_journey',.75,2);await sleep(1000);guard(r);
  await narrate(r,'공항에서는 뒤돌아보지 않았어요. 돌아보면 못 갈 것 같아서.');
  SND.felt('buzz');await sleep(350);guard(r);banner('mom');await sleep(1700);guard(r);
  await narrate(r,'엄마 목소리였어요. “앞주머니 열어 봐.”',{hold:1800});
  $('#banner').classList.remove('on');
  await narrate(r,'쪽지 한 장.',{hold:900});
  await narrate(r,'엄마가 번역기를 보며 한 글자씩 따라 그린 한글이었어요.',{hold:1500});
  SND.felt('page');$('#note').classList.add('on');$('#tapHint').classList.add('on');narrSub('도착하면 전화해. 밥 잘 먹어. 사랑해.');$('#narr').innerHTML='';
  // 엄마의 쪽지는 가장 감정적인 장면이라 읽을 만큼 둔다(누르면 넘어감 —
  await waitTap(9000);guard(r);$('#tapHint').classList.remove('on');$('#note').classList.remove('on');$('#narrSub').hidden=true;await sleep(400);guard(r);
  SND.stop('amb_airport',1.2);
  // 하늘
  SND.sfx('pix_whoosh_cinematic',.45);await veil(true,{ms:600});guard(r);
  await cut('plane',{kb:'up',instant:true});guard(r);SND.play('amb_cabin',{vol:.85,fade:1.2,bus:'amb'});SND.level('bgm_journey',.6,1.5);
  await veil(false,{ms:900});guard(r);await sleep(700);guard(r);
  SND.felt('chime');await sleep(1300);guard(r);
  $('#pa').classList.add('on');const p=$('#paText');p._done=false;
  $('#paSub').textContent=sub('손님 여러분, 우리 비행기는 잠시 후 인천국제공항에 도착하겠습니다.');$('#paSub').hidden=!$('#paSub').textContent;
  await typeInto(p,'손님 여러분, 우리 비행기는 잠시 후 인천국제공항에 도착하겠습니다.',{cps:17,marks:['도착']});p._done=true;guard(r);
  await sleep(900);guard(r);
  await narrate(r,'엄마 쪽지에 있던 그 말, ‘도착’.',{hold:1800,marks:['도착']});
  await narrate(r,'자막 없이 처음 알아들은 한국어였어요.',{hold:2600});
  $('#pa').classList.remove('on');
  // 입국심사 — 처음으로 한국어로 말이 통한다
  await veil(true,{ms:600});guard(r);SND.stop('amb_cabin',.6);
  await cut('immigration',{kb:'in',instant:true});guard(r);SND.play('amb_hall',{vol:.7,fade:1,bus:'amb'});SND.level('bgm_journey',.4,1.5);
  await veil(false,{ms:900});guard(r);await sleep(500);guard(r);
  await immigration(r);
  $('#vn').className='vn';SND.level('bgm_journey',.85,2);
  await narrate(r,'처음으로, 한국어로 말이 통했어요.',{hold:2200});
  SND.stop('amb_hall',1.6);
  // 서울 — 휴대폰 속 그 강가가 창밖에. 상승음 정점(2.2초)이 하얀 번쩍임에 오게
  SND.sfx('pix_riser',.4);await sleep(1500);guard(r);
  await veil(true,{white:true,ms:700});guard(r);
  await cut('train',{kb:'left',instant:true});guard(r);SND.play('amb_train',{vol:.75,fade:.8,bus:'amb'});
  await veil(false,{white:true,ms:1300});guard(r);
  await narrate(r,'화면 속 그 강가가,',{hold:900});
  await narrate(r,'창밖에 있었어요.',{hold:600});
  // 드롭 2.1초 전부터 테마를 다시 틀어 「안녕, 서울.」을 드롭에 앉힌다(t0 = 드롭의 시계 시각 — 곡이 멈춰 있으면 마디를 이걸로 센다)
  SND.stop('bgm_journey',2.2);const pre=2.1,el=SND.play('bgm_anthem',{at:ANTHEM_DROP[1]-pre,vol:.9,fade:.8}),t0=performance.now()+pre*1000;SND.muffle('bgm_anthem',false,.05);
  // 「안녕,」은 0.2초, 「서울.」은 0.28초에 앉는다 — 0.3초 먼저 띄워 둘째 낱말 · 빛 · 베이스 한 방이 드롭에 함께 오게
  await sleep(pre*1000-360);guard(r);const bt=$('#bigTitle');bt.classList.remove('lit');bt.classList.add('on');
  if(reduce)bt.classList.add('lit');else setTimeout(()=>{if(bt.classList.contains('on'))bt.classList.add('lit');},300);
  await sleep(300);guard(r);SND.sfx('pix_impact_bass_1',.5);SND.sfx('sfx_crowd',.25);
  // 13판: 드롭 뒤 두 마디는 「안녕, 서울.」, 이어서 서울의 첫 아침(개찰구 · 버스)을 곡의 마디에 맞춰
  await atBar(el,t0,2,r);guard(r);bt.classList.remove('on','lit');
  await seoulMorning(r,el,t0);
  // 정문 — 곡은 그대로 이어지다 「그런데…」에서 뚝 끊긴다(설렘에서 현실로 한 박)
  await cut('gate',{kb:'in',instant:true,hard:true});guard(r);SND.sfx('sfx_walk',.6);chip('새솔대학교 정문','기숙사 들어가는 날 · 오전 9시');
  await sleep(1500);guard(r);
  await narrate(r,'오늘부터, 여기가 내 학교.',{hold:1600});
  $('#place').classList.remove('on');
  SND.stop('bgm_anthem',.3);SND.play('amb_campus',{vol:.6,fade:.8,bus:'amb'});
  await narrate(r,'그런데… 기숙사가 어느 쪽이지?',{hold:1300});
  SND.play('bgm_campus',{at:0,vol:.5,fade:2.5});SND.play('amb_campus',{vol:.8,fade:1.5,bus:'amb'});
  await gate(r);
}
/* 엄마의 쪽지: 한글을 막 배운 사람의 글씨처럼 글자마다 조금씩 기울고 크기 · 높이가 들쭉날쭉(새 글꼴 없이) */
(()=>{const p=$('#noteText');if(!p)return;let seed=7;const rnd=()=>{seed=(seed*9301+49297)%233280;return seed/233280;};
  p.innerHTML=p.textContent.split('\n').map(line=>Array.from(line).map(ch=>ch===' '?' ':`<i style="transform:translateY(${(rnd()*4-2).toFixed(1)}px) rotate(${(rnd()*8-4).toFixed(1)}deg);font-size:${(19+rnd()*3).toFixed(1)}px;margin-right:${(rnd()*2).toFixed(1)}px">${ch}</i>`).join('')).join('<br>');})();
/* 알림 카드 두 가지 */
function banner(kind){
  const B={mail:{icon:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>',cls:'',app:L('메일'),title:'새솔대학교 입학처',body:'[합격] 2027학년도 봄학기 국제학부 입학을 축하합니다.'},
    mom:{icon:'<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 4C7 4 3 7.2 3 11.2c0 2.3 1.3 4.3 3.4 5.6L5.6 20l3.9-2.1c.8.2 1.6.3 2.5.3 5 0 9-3.2 9-7S17 4 12 4z"/></svg>',cls:'msg',app:L('메시지'),title:L('엄마'),body:L('음성 메시지 · 0:06')}}[kind];
  const i=$('#bnIcon');i.className=B.cls;i.innerHTML=B.icon;$('#bnApp').textContent=B.app;$('#bnTitle').textContent=B.title;$('#bnBody').textContent=B.body;$('#bnSub').textContent=kind==='mail'&&sub(B.body)?sub(B.title)+' · '+sub(B.body):'';$('#bnSub').hidden=!$('#bnSub').textContent;
  $('#banner').classList.add('on');
}
/* 책상: 「가」 따라 쓰기 — ㄱ · ㅏ를 각각 얼마나 덮었는지와 글자 밖으로 얼마나 나갔는지로 본다.
 * 8판까지는 획 길이가 칸의 1.1배만 넘으면 끝나, ㄱ 한 획을 길게 그어도 다음 장면으로 넘어갔다(11-03 유호님 「다 쓰지도 않았는데 넘어가져」).
 * 이제 둘 다 덮고 펜(손가락 · 펜슬)을 뗀 뒤 0.7초 동안 새 획이 없을 때 끝난다. 안내 글자를 같은 캔버스 글꼴로 그려 표본과 자리가 꼭 맞는다.
 * 13판(11-04 유호님 「처음 본 사람은 그림 그리듯 할 텐데 — 쓰는 순서 · 방향을 깔끔하게」 · 「손이라는 말은 빼 줘 — 펜슬 쓰는 사람도 있다」):
 * 글자 표본에서 획마다 가운데 선을 찾아, 칸이 열리면 붉은 펜이 1 · 2 · 3 순서로 한 번 써 보이고, 그다음엔 지금 쓸 획만 점선 길 · 번호 · 움직이는 펜촉으로 짚는다.
 * 순서를 어겨도 막지 않는다 — 쓴 획은 쓴 것으로 치고 안내는 아직 안 쓴 가장 앞 획으로 옮긴다(엄격한 관문은 스트레스). 거꾸로 그은 획은 한 번 알려만 준다.
 * 펜으로 쓰는 동안(마지막 펜 닿음에서 2.5초 안)은 손바닥 · 손가락 닿음을 잉크로 치지 않는다 — 펜슬을 쥔 손이 칸에 닿아도 헛선이 안 생기고, 펜을 내려놓으면 손가락으로도 쓴다. */
const SO_TIP=['ㄱ — 오른쪽으로 긋고, 꺾어 내려요','ㅣ — 위에서 아래로','짧은 선 — 왼쪽에서 오른쪽으로'];
const SO_REV=['ㄱ은 왼쪽 위에서 시작해요','ㅣ는 위에서 아래로 써요','짧은 선은 왼쪽에서 오른쪽으로 써요'];
function traceGa(r){return new Promise(async res=>{
  const box=$('#trace'),pad=$('#tracePad'),cv=$('#traceInk'),x=cv.getContext('2d'),gc=$('#traceGuide'),hint=$('#traceHint'),so=$('#traceOrder'),HINT=L('번호 순서대로 ‘가’를 써 보세요');
  box.classList.remove('done');hint.textContent=HINT;
  const d=devicePixelRatio||1;let last=null,lastT=0,done=false,W=0,lw=10,timer=0,glyph=[],split=0,stubX=0,strokes=[],cur=null,pid=null,ptype='',penT=-1e9;
  let SP=[],soLen=[],soCur=0,soFoc=-1,soDone=[false,false,false],soRaf=0,demoRun=0,demoing=true,demoStarted=false,revT=0;const revShown=[false,false,false];
  const FONT=w=>`500 ${Math.round(w*.64)}px ${getComputedStyle(document.body).fontFamily}`;
  try{await document.fonts.load(FONT(300),'가');}catch{}
  function redraw(){x.setTransform(d,0,0,d,0,0);x.lineCap='round';x.lineJoin='round';x.lineWidth=lw;x.strokeStyle='#1d2333';x.clearRect(0,0,W,W);
    for(const s of strokes){x.beginPath();s.forEach(([u,v],i)=>i?x.lineTo(u*W,v*W):x.moveTo(u*W,v*W));if(s.length===1)x.lineTo(s[0][0]*W+.1,s[0][1]*W);x.stroke();}}
  function fit(){
    W=pad.offsetWidth;lw=Math.max(9,W*.05);   // 배치 크기로 잰다 — 칸이 커지며 나타나는 동안(scale .96)의 화면 크기로 재면 글자 표본과 그림이 어긋난다
    for(const c of [cv,gc]){c.width=Math.round(W*d);c.height=Math.round(W*d);}
    const g=gc.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,W);g.font=FONT(W);g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle='#1d2333';
    const m=g.measureText('가');g.fillText('가',W/2,W/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
    // 표본: 글자 안의 점(3px 간격, 화면 px 좌표)
    const a=g.getImageData(0,0,gc.width,gc.height).data,st=Math.max(1,Math.round(3*d));glyph=[];
    for(let yy=0;yy<gc.height;yy+=st)for(let xx=0;xx<gc.width;xx+=st)if(a[(yy*gc.width+xx)*4+3]>140)glyph.push([xx/d,yy/d]);
    // ㄱ · ㅏ 가르기: 글자 가운데쯤에서 가장 넓은 빈 세로 띠
    const xs=glyph.map(p=>p[0]),x0=Math.min(...xs),x1=Math.max(...xs),n=Math.ceil(x1-x0)+1,cols=new Array(n).fill(0);for(const v of xs)cols[Math.round(v-x0)]++;
    let best=-1,bl=0;for(let i=Math.round(n*.35);i<Math.round(n*.85);i++){if(!cols[i]){let j=i;while(j<n&&!cols[j])j++;if(j-i>bl){bl=j-i;best=i+(j-i)/2;}i=j;}}
    split=x0+(best>0?best:n*.6);
    // ㅏ의 짧은 가로선: 오른쪽에서 가장 촘촘한 세로줄(ㅣ)보다 오른쪽 — 「기」(ㄱ+ㅣ)가 「가」로 통과하지 않게 따로 본다
    {const rc={};for(const [gx] of glyph)if(gx>=split){const k=Math.round(gx);rc[k]=(rc[k]||0)+1;}const vx=+Object.entries(rc).sort((a,b)=>b[1]-a[1])[0][0];stubX=vx+lw*.9;}
    SP=lines();soBuild();redraw();if(demoing&&demoStarted)soDemo();
  }
  // 획의 가운데 선(칸 px): 표본 점을 줄 · 칸으로 묶어 굵은 띠의 가운데를 잇는다 — 글꼴이 바뀌어도 글자 위에 꼭 맞는다
  function lines(){
    const L=glyph.filter(p=>p[0]<split),Rt=glyph.filter(p=>p[0]>=split);
    const bin=(a,key)=>{const m=new Map();for(const p of a){const k=Math.round(p[key]/3);let o=m.get(k);if(!o)m.set(k,o=[]);o.push(p[1-key]);}return m;};
    // ㄱ 가로: 위쪽 35% 안에서 점이 가장 많은 줄들(가장 많은 줄의 60% 이상)
    const lr=bin(L,1),lk=[...lr.keys()],k0=Math.min(...lk),k1=Math.max(...lk);
    const top=[...lr].filter(([k])=>k<=k0+(k1-k0)*.35),mx=Math.max(...top.map(([,v])=>v.length)),bar=top.filter(([,v])=>v.length>=mx*.6);
    const ty=bar.reduce((s,[k])=>s+k*3,0)/bar.length,barB=Math.max(...bar.map(([k])=>k)),bx0=Math.min(...bar.flatMap(([,v])=>v));
    // ㄱ 내림: 가로 아래 줄마다 띠의 가운데(두 줄씩 묶고 앞뒤를 고르게)
    const raw=[];for(let k=barB+1;k<=k1;k++){const v=[...(lr.get(k)||[]),...(lr.get(k+1)||[])];if(v.length)raw.push([(Math.min(...v)+Math.max(...v))/2,k*3+1.5]);}
    const desc=raw.map((p,i)=>{const q=raw.slice(Math.max(0,i-2),i+3);return [q.reduce((s,a)=>s+a[0],0)/q.length,p[1]];}).filter((_,i,a)=>i%2===0||i===a.length-1);
    const cx=desc.length?desc[0][0]:bx0+lw;
    const s1=[[bx0+lw*.45,ty],[cx,ty],...desc.slice(1)];const e1=s1[s1.length-1];e1[1]-=lw*.35;
    // ㅣ: 오른쪽에서 점이 가장 많은 칸들의 가운데
    const rc=bin(Rt,0),mc=Math.max(...[...rc.values()].map(v=>v.length)),vcol=[...rc].filter(([,v])=>v.length>=mc*.6);
    const vx=vcol.reduce((s,[k])=>s+k*3,0)/vcol.length,vy=vcol.flatMap(([,v])=>v),vy0=Math.min(...vy),vy1=Math.max(...vy);
    // 짧은 가로선: ㅣ 오른쪽에서 점이 가장 많은 줄들
    const sr=bin(Rt.filter(p=>p[0]>vx+lw*.75),1),ms=Math.max(...[...sr.values()].map(v=>v.length)),srow=[...sr].filter(([,v])=>v.length>=ms*.6);
    const sy=srow.reduce((s,[k])=>s+k*3,0)/srow.length,sx1=Math.max(...srow.flatMap(([,v])=>v));
    return [s1,[[vx,vy0+lw*.45],[vx,vy1-lw*.45]],[[vx+lw*.3,sy],[sx1-lw*.4,sy]]];
  }
  const NS='http://www.w3.org/2000/svg',dstr=pts=>pts.map(([a,b],i)=>(i?'L':'M')+a.toFixed(1)+' '+b.toFixed(1)).join('');
  function arrowD(pts){const [ex,ey]=pts[pts.length-1];let j=pts.length-2;while(j>0&&Math.hypot(ex-pts[j][0],ey-pts[j][1])<8)j--;const [px,py]=pts[Math.max(0,j)],t=Math.atan2(ey-py,ex-px),a=7;
    const tx=ex+Math.cos(t)*3,ty=ey+Math.sin(t)*3;return `M${(tx-a*Math.cos(t-.55)).toFixed(1)} ${(ty-a*Math.sin(t-.55)).toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}L${(tx-a*Math.cos(t+.55)).toFixed(1)} ${(ty-a*Math.sin(t+.55)).toFixed(1)}`;}
  // 번호: 획이 시작하는 곳 바로 바깥(ㄱ은 왼쪽, ㅣ는 위, 짧은 선은 오른쪽 위) — 획을 가리지 않게(짧은 선은 ㅣ에서 더 떼어 —
  const badgeAt=(i,[sx,sy])=>{const o=[[-15,0],[0,-16],[24,-22]][i],cl=v=>Math.min(W-11,Math.max(11,v));return [cl(sx+o[0]),cl(sy+o[1])];};
  function soBuild(){
    so.setAttribute('viewBox',`0 0 ${W} ${W}`);so.innerHTML='';
    SP.forEach(pts=>{const g=document.createElementNS(NS,'g');g.setAttribute('class','so-s');
      g.innerHTML=`<path class="so-route" d="${dstr(pts)}"/><path class="so-run" d="${dstr(pts)}" style="stroke-width:${(lw*.42).toFixed(1)}px"/><path class="so-arrow" d="${arrowD(pts)}"/>`;so.appendChild(g);});
    const nib=document.createElementNS(NS,'circle');nib.setAttribute('class','so-nib');nib.setAttribute('r','5.5');so.appendChild(nib);
    SP.forEach((pts,i)=>{const [bx,by]=badgeAt(i,pts[0]),o=document.createElementNS(NS,'g');o.setAttribute('transform',`translate(${bx.toFixed(1)} ${by.toFixed(1)})`);
      o.innerHTML=`<g class="so-badge"><circle r="9.5"/><text y=".6">${i+1}</text></g>`;so.appendChild(o);});
    soLen=[...so.querySelectorAll('.so-run')].map(p=>p.getTotalLength());
    if(!demoing)soShow(true);
  }
  // 지금 쓸 획: 점선 길 + 끝 화살 + 처음부터 끝까지 가는 펜촉(1.1초 쓰고 0.65초 쉼). 동작 줄이기면 펜촉 없이 길 · 화살만
  function soLoop(i){
    cancelAnimationFrame(soRaf);soFoc=i;const nib=so.querySelector('.so-nib');if(!nib)return;
    so.querySelectorAll('.so-run').forEach(p=>{p.style.opacity=0;});nib.style.opacity=0;
    if(reduce||done||demoing||i<0)return;
    const run=so.querySelectorAll('.so-run')[i],L=soLen[i],T=1100,P=650,t0=performance.now();run.style.strokeDasharray=`${L} ${L}`;
    (function f(t){if(done||demoing||soFoc!==i)return;const k=(t-t0)%(T+P),u=Math.min(1,k/T),e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2,pt=run.getPointAtLength(e*L),fade=k>T?1-(k-T)/P:1;
      nib.setAttribute('cx',pt.x.toFixed(1));nib.setAttribute('cy',pt.y.toFixed(1));nib.style.opacity=fade;run.style.strokeDashoffset=(L*(1-e)).toFixed(1);run.style.opacity=(.75*fade).toFixed(3);
      soRaf=requestAnimationFrame(f);})(t0);
  }
  function soShow(quiet,focus){
    soCur=soDone.indexOf(false);const f=focus??soCur;
    so.querySelectorAll('.so-s').forEach((g,i)=>g.classList.toggle('cur',i===f));
    so.querySelectorAll('.so-badge').forEach((b,i)=>{b.classList.add('show');b.classList.toggle('cur',i===soCur);b.classList.toggle('done',soDone[i]);});
    if(!quiet&&soCur>=0)tip(soCur);
    soLoop(f);
  }
  const tip=(i,t)=>{hint.innerHTML=`<b class="so-n">${i+1}</b>${L(t||SO_TIP[i])}`;};
  // 처음 한 번(과 「획순 보기」): 붉은 펜이 1 · 2 · 3을 차례로 써 보인다. 쓰기 시작하면 바로 멈춘다
  async function soDemo(){
    const my=++demoRun;demoing=true;demoStarted=true;cancelAnimationFrame(soRaf);clearTimeout(revT);
    const runs=[...so.querySelectorAll('.so-run')],badges=[...so.querySelectorAll('.so-badge')],nib=so.querySelector('.so-nib');nib.style.opacity=0;
    so.querySelectorAll('.so-s').forEach(g=>g.classList.remove('cur'));badges.forEach(b=>b.classList.remove('show','cur','done'));
    runs.forEach((p,i)=>{p.getAnimations().forEach(a=>a.cancel());p.style.strokeDasharray=`${soLen[i]} ${soLen[i]}`;p.style.strokeDashoffset=soLen[i];p.style.opacity=.9;});
    hint.textContent=L('이 순서로 써요');
    await sleep(reduce?0:260);
    for(let i=0;i<3;i++){
      if(my!==demoRun)return;
      badges[i].classList.add('show','cur');
      if(reduce){runs[i].style.strokeDashoffset=0;continue;}
      const an=runs[i].animate([{strokeDashoffset:soLen[i]},{strokeDashoffset:0}],{duration:520,easing:'cubic-bezier(.45,0,.25,1)',fill:'forwards'});
      for(let k=0;k<5;k++)setTimeout(()=>{if(my===demoRun)SND.felt('pencil');},k*95);
      try{await an.finished;}catch{return;}
      if(my!==demoRun)return;badges[i].classList.remove('cur');await sleep(150);
    }
    await sleep(reduce?900:420);if(my!==demoRun)return;
    if(!reduce){const fades=runs.map(p=>p.animate([{opacity:.9},{opacity:0}],{duration:320,fill:'forwards'}));try{await Promise.all(fades.map(a=>a.finished));}catch{return;}}
    if(my!==demoRun)return;soStop(true);
  }
  function soStop(fromDemo){if(!demoing&&!fromDemo)return;demoRun++;demoing=false;so.querySelectorAll('.so-run').forEach(p=>{p.getAnimations().forEach(a=>a.cancel());p.style.opacity=0;});soShow(false);}
  fit();box.classList.add('on');setTimeout(()=>{if(!done&&!strokes.length)soDemo();},420);
  // 덮음: 글자 점마다 잉크가 lw*1.25 안에 있나(ㄱ을 곧게 꺾어 쓰거나 조금 작게 써도 덮이게) · 벗어남: 잉크 점이 글자에서 lw*1.6 밖인가
  function score(){
    const pts=[];for(const s of strokes)for(const [u,v] of s)pts.push([u*W,v*W]);
    if(!pts.length)return {all:0,L:0,R:0,S:0,V:0,in:1,inkL:0,inkR:0};
    const R2=(lw*1.25)**2,O2=(lw*1.6)**2;let cl=0,cr=0,cs=0,cvv=0,nl=0,nr=0,ns=0,nv=0,inn=0;
    for(const [gx,gy] of glyph){const left=gx<split,stub=gx>stubX,vert=!left&&!stub;if(left)nl++;else nr++;if(stub)ns++;if(vert)nv++;
      for(const [u,v] of pts){const dx=u-gx,dy=v-gy;if(dx*dx+dy*dy<=R2){if(left)cl++;else cr++;if(stub)cs++;if(vert)cvv++;break;}}}
    for(const [u,v] of pts)for(const [gx,gy] of glyph){const dx=u-gx,dy=v-gy;if(dx*dx+dy*dy<=O2){inn++;break;}}
    const inkR=pts.filter(q=>q[0]>=split).length/pts.length;
    return {all:(cl+cr)/(glyph.length||1),L:cl/(nl||1),R:cr/(nr||1),S:cs/(ns||1),V:cvv/(nv||1),in:inn/pts.length,inkL:1-inkR,inkR};
  }
  // 방금 그은 획이 어느 획을 따라갔고, 거꾸로였는지(시작점이 그 획의 끝 쪽)
  function which(s){
    const near=(p,pts)=>{let b=1e9;for(let i=1;i<pts.length;i++){const [ax,ay]=pts[i-1],[bx,by]=pts[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((p[0]-ax)*dx+(p[1]-ay)*dy)/(dx*dx+dy*dy||1)));b=Math.min(b,Math.hypot(p[0]-ax-t*dx,p[1]-ay-t*dy));}return b;};
    const pts=s.map(([u,v])=>[u*W,v*W]);if(pts.length<4)return {k:-1};
    const fr=SP.map(P=>pts.filter(p=>near(p,P)<lw*1.6).length/pts.length),k=fr.indexOf(Math.max(...fr));if(fr[k]<.6)return {k:-1};
    const P=SP[k],a=pts[0],z=pts[pts.length-1],D=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    return {k,rev:D(a,P[P.length-1])+D(z,P[0])<D(a,P[0])+D(z,P[P.length-1])};
  }
  const pos=e=>{const b=cv.getBoundingClientRect(),k=W/(b.width||W);return {x:(e.clientX-b.left)*k,y:(e.clientY-b.top)*k};};
  const finish=ok=>{if(done)return;done=true;clearTimeout(timer);clearTimeout(revT);demoRun++;demoing=false;cancelAnimationFrame(soRaf);cleanup();if(ok){box.classList.add('done');hint.textContent=L('잘 썼어요!');SND.felt('ok');}setTimeout(()=>{box.classList.remove('on');setTimeout(()=>{strokes=[];x.clearRect(0,0,W,W);box.classList.remove('done');hint.textContent=HINT;so.innerHTML='';},500);res();},ok?1300:200);};
  // 한 번에 한 획만 — 펜이 닿은 뒤로는 손바닥 · 손가락은 잉크가 아니고, 손가락으로 긋던 중 펜이 닿으면 그 손가락 획을 지우고 펜으로 잇는다
  const down=e=>{
    if(e.pointerType==='pen')penT=performance.now();else if(e.pointerType==='touch'&&performance.now()-penT<2500)return;
    if(last){if(e.pointerType==='pen'&&ptype!=='pen'){strokes.pop();redraw();last=null;pid=null;}else return;}
    e.preventDefault();clearTimeout(timer);clearTimeout(revT);if(demoing)soStop();else if(soFoc!==soCur)soShow(true);
    pid=e.pointerId;ptype=e.pointerType;last=pos(e);cur=[[last.x/W,last.y/W]];strokes.push(cur);try{cv.setPointerCapture(e.pointerId);}catch{}
    x.beginPath();x.moveTo(last.x,last.y);x.lineTo(last.x+.1,last.y);x.stroke();};
  const move=e=>{if(!last||e.pointerId!==pid)return;if(ptype==='pen')penT=performance.now();if(e.pointerType==='mouse'&&!e.buttons){up();return;}const p=pos(e),dist=Math.hypot(p.x-last.x,p.y-last.y);if(dist<1.5)return;
    x.beginPath();x.moveTo(last.x,last.y);x.lineTo(p.x,p.y);x.stroke();
    for(let k=1,n=Math.ceil(dist/3);k<=n;k++)cur.push([(last.x+(p.x-last.x)*k/n)/W,(last.y+(p.y-last.y)*k/n)/W]);   // 3px마다 잉크 점
    last=p;const now=performance.now();if(now-lastT>45){SND.felt('pencil');lastT=now;}};
  // 안내: 다 쓰면 끝, 글자 밖이면 「흐린 글자 위로」, 거꾸로 그은 획은 한 번만 알려 주고, 그 밖에는 아직 안 쓴 가장 앞 획을 짚는다
  const up=e=>{if(!last||(e&&e.pointerId!=null&&e.pointerId!==pid))return;if(ptype==='pen')penT=performance.now();last=null;pid=null;const s=score(),w=which(strokes[strokes.length-1]||[]);traceGa.last=s;
    soDone=[soDone[0]||s.L>=.5,soDone[1]||s.V>=.55,soDone[2]||s.S>=.45];soShow(true);
    // 안쪽(글자 근처 잉크) .6: 바르게 쓴 글씨는 .86 위, 칸 전체 지그재그는 .5 안팎
    if(s.L>=.5&&s.R>=.55&&s.S>=.45&&s.all>=.58&&s.in>=.6){hint.textContent=L('좋아요, 다 썼어요!');timer=setTimeout(()=>finish(true),700);}
    else if(s.in<.6)hint.textContent=L('흐린 글자 위를 따라 써 보세요');
    else if(w.k>=0&&w.rev&&!revShown[w.k]){revShown[w.k]=true;soShow(true,w.k);tip(w.k,SO_REV[w.k]);clearTimeout(revT);const n0=strokes.length;revT=setTimeout(()=>{if(!done&&!last&&strokes.length===n0)soShow(false);},1800);}
    else if(soCur>=0)tip(soCur);
    else hint.textContent=L('흐린 글자를 따라 조금만 더 써 보세요');};
  const clear=e=>{e.stopPropagation();clearTimeout(timer);clearTimeout(revT);if(demoing)soStop(true);strokes=[];last=null;pid=null;x.clearRect(0,0,W,W);soDone=[false,false,false];revShown.fill(false);soShow();SND.felt('page');};
  const again=e=>{e.stopPropagation();soDemo();};
  const skip=e=>{e.stopPropagation();finish(false);};
  const cancel=e=>{if(e.pointerId===pid){last=null;pid=null;}};
  const cleanup=()=>{cv.removeEventListener('pointerdown',down);cv.removeEventListener('pointermove',move);removeEventListener('pointerup',up);cv.removeEventListener('pointercancel',cancel);removeEventListener('resize',fit);$('#traceSkip').removeEventListener('click',skip);$('#traceClear').removeEventListener('click',clear);$('#traceOrderBtn').removeEventListener('click',again);};
  cv.addEventListener('pointerdown',down);cv.addEventListener('pointermove',move);addEventListener('pointerup',up);cv.addEventListener('pointercancel',cancel);addEventListener('resize',fit);$('#traceSkip').addEventListener('click',skip);$('#traceClear').addEventListener('click',clear);$('#traceOrderBtn').addEventListener('click',again);
  traceGa.cancel=()=>finish(false);
  // 시험용: 획의 가운데 선(화면 px) — 시험 스크립트가 실제로 쓰듯 세 획을 긋는다 · 안내 상태
  traceGa.paths=()=>{const b=cv.getBoundingClientRect(),k=b.width/W;return SP.map(P=>P.map(([u,v])=>[b.left+u*k,b.top+v*k]));};
  traceGa.order=()=>({cur:soCur,focus:soFoc,done:soDone.slice(),demo:demoing,hint:hint.textContent});
});}
/* 입국심사: 여권 → 「한국에 왜 왔어요?」(틀리면 한 번 더) → 「어느 학교예요?」 → 도장 */
async function immigration(r){
  await say(r,'officer','안녕하세요. 여권 주시겠어요?');
  await pick(panel(`<button type="button" class="opt" data-n>${L('여권 건네기')}</button>`),'[data-n]',()=>{});guard(r);
  SND.felt('page');await sleep(500);guard(r);
  await say(r,'officer','한국에 무슨 일로 오셨어요?');
  let tries=0;
  for(;;){
    const opts=[['공부하러 왔어요.','study'],['여행하러 왔어요.','trip'],['일하러 왔어요.','work']];
    const v=await pick(panel(opts.map(([a,k])=>`<button type="button" class="opt" data-k="${k}">${a}${optSub(a)}</button>`).join('')),'[data-k]',b=>b.dataset.k);guard(r);
    await me(r,opts.find(o=>o[1]===v)[0]);
    if(v==='study')break;
    tries++;
    if(tries<2){await say(r,'officer','음… 학생 비자인데요?');continue;}
    await say(r,'officer','학생 비자네요. 공부하러 오신 거죠?');await me(r,'…네, 공부하러 왔어요.');break;
  }
  await say(r,'officer','학교는 어디예요?');
  await pick(panel(`<button type="button" class="opt" data-n>새솔대학교예요.${optSub('새솔대학교예요.')}</button>`),'[data-n]',()=>{});guard(r);
  await me(r,'새솔대학교예요.');
  await say(r,'officer','네, 됐습니다. 가셔도 돼요.');
  $('#vn').classList.remove('on');const st=$('#stamp');st.classList.remove('hit');st.classList.add('on');await sleep(450);guard(r);
  void st.offsetWidth;st.classList.add('hit');SND.felt('stamp');SND.sfx('sfx_stamp',.6);setTimeout(()=>SND.felt('ok'),260);
  await sleep(1700);guard(r);st.classList.remove('on','hit');await sleep(300);guard(r);
}
/* 두 번째 실행부터: 입구에서 이야기를 건너뛰고 정문으로 */
$('#titleSkip').onclick=async e=>{
  e.stopPropagation();const t=$('#s-title');if(t.classList.contains('go'))return;t.classList.add('go');
  SND.unlock();SND.warmAll();warm(WARM.story(state.dream));fillLazy();warmLooks();
  state.dreamPicked=true;document.body.dataset.dream=state.dream;
  const r=bumpRun();SND.play('bgm_campus',{at:0,vol:.5,fade:1});SND.play('amb_campus',{vol:.8,fade:1,bus:'amb'});
  try{await gate(r);}catch(err){if(err!==SKIP)throw err;}
};
// 처음 보는 학생이 이야기 중에 건너뛰기를 누르면 한 번 묻는다(11-24 유호님 「skip 눌렀을때 … 확인문구를 한번 띄워줬으면」).
// 학생증을 받은 적 있는 학생과, 한 번 답한 뒤에는 묻지 않는다. 묻는 동안 이야기는 그대로 흐른다.
let skipAsked=false;
function askSkip(){return new Promise(res=>{const w=$('#skipAsk'),stay=$('#skipStay'),go=$('#skipGo');w.hidden=false;void w.offsetWidth;w.classList.add('on');
  const done=v=>{w.classList.remove('on');stay.onclick=go.onclick=w.onclick=null;document.removeEventListener('keydown',key,true);setTimeout(()=>{if(!w.classList.contains('on'))w.hidden=true;},450);const b=$('#skipBtn');if(!v&&!b.hidden)b.focus({preventScroll:true});res(v);};
  stay.onclick=e=>{e.stopPropagation();done(false);};go.onclick=e=>{e.stopPropagation();done(true);};
  w.onclick=e=>{e.stopPropagation();if(!e.target.closest('.sheet'))done(false);};
  // 키보드: Esc는 「계속 볼게요」, Tab은 두 단추 사이에서만 돈다(A2)
  function key(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(false);}else if(e.key==='Tab'){e.preventDefault();(document.activeElement===stay?go:stay).focus({preventScroll:true});}}
  document.addEventListener('keydown',key,true);
  stay.focus({preventScroll:true});});}
$('#skipBtn').onclick=async e=>{
  e.stopPropagation();
  if(!skipAsked&&!state.issuedAt&&!state.replayOf){skipAsked=true;if(!await askSkip()||$('#skipBtn').hidden)return;}   // 묻는 동안 이야기가 다음 화면으로 넘어갔으면 건너뛰지 않는다(A1)
  const r=bumpRun();
  ['amb_dawn','amb_cabin','amb_train','amb_airport','amb_hall','amb_clock'].forEach(n=>SND.stop(n,.4));
  ['banner','pa','place','bigTitle','trace','note','stamp','mrSheet','mrHint'].forEach(id=>$('#'+id).classList.remove('on'));spotOff();$('#mirror').classList.remove('on','lit','done','ask');$('#s-cut').classList.remove('mr-up');$('#vn').className='vn';closePanel();$('#narr').innerHTML='';$('#narrSub').hidden=true;$('#tapHint').classList.remove('on');
  if(!$('#s-dream').classList.contains('picked')&&$('#s-dream').classList.contains('on'))return;
  if(!state.dreamPicked){SND.stop('bgm_journey',.4);SND.stop('bgm_anthem',.6);SND.play('amb_room',{vol:.55,fade:.6,bus:'amb'});SND.play('amb_clock',{vol:.4,fade:4,bus:'amb'});await veil(true,{ms:200});if(r!==RUN)return;roomOff();await cut('mirror',{kb:'still',instant:true});if(r!==RUN)return;show('s-cut');
    try{await veil(false,{ms:400});guard(r);await mirrorPart(r,{intro:false});await journey(r);}catch(err){if(err!==SKIP)throw err;}return;}
  SND.stop('amb_room',.4);SND.stop('amb_clock',.4);roomOff();SND.stop('bgm_anthem',.4);SND.stop('bgm_journey',.4);SND.play('bgm_campus',{at:0,vol:.5,fade:1});SND.play('amb_campus',{vol:.8,fade:1,bus:'amb'});
  try{await gate(r);}catch(err){if(err!==SKIP)throw err;}
};
document.querySelectorAll('.dream').forEach(b=>b.addEventListener('click',()=>{state.dreamPicked=true;}));
export {typeInto,waitTap,setCut,cut,veil,narrSub,narrate,film,roomOff,begin,RS,stageFit,prologue,confetti,unpick,relangDream,MIRROR,MIRROR_LINE,mirrorFit,mirrorLift,mirrorPart,BAR,atBar,chip,SPOTS,spotOn,spotOff,beatLine,seoulMorning,journey,banner,SO_TIP,SO_REV,traceGa,immigration,askSkip};
