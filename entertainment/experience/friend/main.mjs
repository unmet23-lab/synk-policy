import {Eye,prepare,hire} from './camera.mjs'
import {Body,bare,J,clamp,mix,unit,add,dot,project,shownFrom} from './logic/body.mjs'
import {Climb} from './logic/climb.mjs'
import {Seats,facingHands,union} from './logic/pair.mjs'
import {Flick} from './logic/flick.mjs'
import {Flow,Load,SHARP,meet,between} from './logic/flow.mjs'
import {upward} from './logic/tilt.mjs'
import {Stage} from './view/stage.mjs'
import {U} from './view/kit.mjs'
import {mountain} from './view/mountain.mjs'
import {clouds} from './view/cloud.mjs'
import {mongle} from './view/mongle.mjs'
import * as sound from './sound.mjs'
import {words} from './words.mjs'
import {raised} from './logic/giant.mjs'

const q=new URLSearchParams(location.search),local=['127.0.0.1','localhost'].includes(location.hostname),feed=local&&q.has('feed')?'feed.mp4':null
const $=id=>document.getElementById(id),root=document.documentElement,FOCAL=.76
const say=(t='')=>{if($('line').textContent!==t)$('line').textContent=t}
const small=matchMedia('(pointer:coarse)').matches,front=q.has('mirror')||!small
// 거울(PC와 TV)에는 둘이 나란히 선다. 휴대폰은 한 사람만 읽어 가볍게 돈다
const SEATS=small?1:2
// 헤드셋에는 방을 찍어 줄 카메라가 없다. 대신 산이 된 친구의 손바닥 위로 들어간다(vr.mjs)
const agent=navigator.userAgent;let worn=/OculusBrowser|Quest|Pico|Wolvic|VIVE/i.test(agent)&&!q.has('mirror');const android=/Android/.test(agent)&&!worn
// 그림을 그릴 수 없는 기기에서도 말은 나와야 한다
const raise=()=>{try{return new Stage($('view'),{small,people:SEATS,keep:q.has('film')})}catch(e){console.error(e);return null}}
export const eye=new Eye(),stage=raise(),people=Array.from({length:SEATS},()=>({body:new Body(),b:null,last:null,grow:0,calm:0,lost:0})),body=people[0].body
const seats=new Seats(SEATS),flick=new Flick()
export let climb=new Climb('R');let world,lens,up=[0,1,0],cut=0,walk=0,stuck=0
// 몽글이 올라타 있는 사람과 그 옆 사람
const host=()=>people[climb.who]??people[0],guest=()=>people[1-climb.who]
// 못 받은 모형만 다음에 다시 받는다. 아직 오고 있는 것은 그대로 기다린다
const made={},load=async()=>{const got={};if(!stage)throw Error('그림을 그릴 수 없는 기기');await Promise.all([['m',mountain],['c',clouds],['g',mongle],...SEATS>1?[['n',mountain]]:[]].map(async([k,f])=>{const p=made[k]??=f(stage.scene);p.catch(()=>{if(made[k]===p)made[k]=null});got[k]=await p}));got.ms=[got.m,got.n];return world=got}
let ready=worn?null:load();ready?.catch(()=>{})
// 몸 읽는 모델은 크다. 첫 화면을 보는 동안 미리 받아 두고, 못 받았으면 누를 때 다시 받는다
if(stage&&!worn)(SEATS>1&&!feed?hire(SEATS).then(w=>w??prepare(SEATS)):prepare(SEATS)).catch(()=>{})
// 거울: 일꾼이 다 읽은 한 장으로 몸과 빛을 잡아 흐름에 넣는다. 화면은 show가 앞뒤 두 장 사이에서 그린다
const flow=new Flow(),strain=new Load();let shape=null,shown=null,heard=[],ahead=-1e9
const ratio=()=>{const w=eye.video.videoWidth,h=eye.video.videoHeight,aspect=w/h;return {aspect,focal:lens??FOCAL*Math.max(1,aspect)}}
// 앞서 읽은 장에서 몸의 마디가 화면에서 가장 많이 옮겨 간 거리(화면 너비가 1)
let where=[]
const stir=sat=>{const was=where;where=sat.map(f=>f?.lm);let m=0;where.forEach((l,i)=>{if(!l!==!was[i])m=1;else if(l)for(const j of [J.nose,J.shL,J.shR,J.elL,J.elR,J.wrL,J.wrR,J.hipL,J.hipR,J.knL,J.knR])if((l[j].visibility??1)>.5)m=Math.max(m,Math.hypot(l[j].x-was[i][j].x,l[j].y-was[i][j].y))});return m}
eye.heard=(r,now)=>{
  const {aspect,focal}=ratio(),sat=seats.sort(r.all,aspect,r.at),list=people.map((o,i)=>o.body.update(sat[i]?.lm,sat[i]?.wl,sat[i]?.mask,aspect,focal,r.at,up)),mask=union(sat.map((f,i)=>list[i]&&f.mask))??null
  // 가만히 있으면 앞 모양을 조금 섞어 테두리의 떨림을 누르고, 움직이면 새 모양을 그대로 쓴다. 섞으면 움직이는 몸의 테두리가 뒤처진다
  const k=.72+.28*clamp((stir(sat)-.004)/.008)
  if(mask){const n=mask.w*mask.h,old=shape?.length===n?shape:(shape=new Float32Array(mask.data));mask.bits=new Uint8Array(n);for(let i=0;i<n;i++){old[i]+=(mask.data[i]-old[i])*k;mask.bits[i]=old[i]*255}}else shape=null
  if(r.px)stage.setLight(r.px.data,r.px.w,r.px.h,mask)
  flow.add(r.at,now,{list,mask,raw:list.map((b,i)=>b&&bare(b,sat[i].lm))})
  heard.push({at:r.at,list})
}
// 지금 보일 장면을 고르고, 그 장면의 자세를 앞뒤로 읽은 둘 사이에서 찾는다. 새 장이면 true
function show(now){
  if(eye.sick&&now-eye.sick>1000)eye.fire('몸을 읽지 못하고 있음')
  eye.film(now);flow.pace(now);const f=eye.reel.show(flow.due(now)??now);if(!f||f===shown)return false
  shown=f;const {aspect,focal}=ratio(),s=flow.at(f.at),list=s?meet(s.a.list,s.b.list,s.k):people.map(()=>null),last=flow.reads.at(-1);if(last&&f.at>last.at+1)ahead=now
  // 읽은 데를 앞질러 흘린 장면에서만 부드럽게 뒤따른다. 앞뒤를 다 읽은 장면은 그 장면의 자세를 그대로 쓴다
  const soft=now-ahead<250?1-Math.exp((before-now)/90):1;people.forEach((o,i)=>{o.b=soft<1&&o.b&&list[i]?between(o.b,list[i],soft):list[i]})
  stage.setCamera(f.pic,aspect,focal);const from=s&&(s.k<1?s.a:s.b).mask;stage.setMasks(from,from&&s.b.mask,s?.k??1,!s||s.b.list.every((b,i)=>!b===!s.a.list[i]));const mid=s&&s.k>0&&s.k<1;stand(aspect,focal,mid?s.a.raw:null,mid?s.b.raw:null)
  // 튕김도 화면의 때에 맞춘다. 팔이 올라간 장면이 보일 때, 그때 읽은 몸으로 길을 정한다
  while(heard.length&&heard[0].at<=f.at+1){const {at,list}=heard.shift(),b=list[climb.who]??null;if(flick.update(b,at,climb.side,climb.state,climb.who)&&climb.state!=='sleep'&&(climb.state==='arm'||climb.t>.5))tap(b)}
  return true
}
function stand(aspect,focal,from,to){
  const here=people.filter(o=>o.b);if(!here.length)return
  for(const o of here)o.last=o.b;stage.setBodies(people.map(o=>o.b),from,to);const D=here.reduce((s,o)=>s+o.b.D/here.length,0),w=Math.min(2.2,Math.max(1,D*aspect/focal/2.4));U.wide.value=look.w?U.wide.value+(w-U.wide.value)*.06:w;look.w=1
}
// 카메라 한 장을 읽어 몸과 빛을 새로 잡는다
export function look(now,source=eye.video,force=false){
  const w=source.videoWidth??source.width,h=source.videoHeight??source.height,aspect=w/h,focal=lens??FOCAL*Math.max(1,aspect)
  const r=eye.read(now,force,source);if(!r)return false
  const sat=SEATS>1?seats.sort(r.all,aspect,now):[r]
  people.forEach((o,i)=>{const f=sat[i];o.b=o.body.update(f?.lm,f?.wl,f?.mask,aspect,focal,now,up)})
  const here=people.filter(o=>o.b),mask=SEATS>1?union(sat.map((f,i)=>people[i].b&&f.mask)):r.mask
  stage.setCamera(source===eye.video?eye.shot:source,aspect,focal);stage.setMask(here.length?mask:null)
  // 카메라는 켜진 직후 어둡다가 밝아진다. 그동안은 빛을 자주 읽는다
  if(look.n++%8===0||look.n<6||look.n<50&&look.n%2)stage.setLight(eye.pixels(),eye.small.width,eye.small.height,mask)
  stand(aspect,focal)
  // 거울 앞에서는 팔을 튕기는 것이 누르는 것이다
  if(front){const o=host();if(flick.update(o.b,now,climb.side,climb.state,climb.who)&&climb.state!=='sleep'&&(climb.state==='arm'||climb.t>.5))tap()}
  return true
}
look.n=0
// 놀이와 그림을 dt만큼 앞으로
export function move(now,dt){
  U.time.value=now/1000
  for(const o of people){
    if(o.b){o.lost=0;o.calm+=dt}else{o.lost+=dt;if(o.lost>.6)o.calm=0}
    o.grow=clamp(o.grow+(o.calm>.9?dt/3.4:o.lost>.3?-dt/1.2:0));if(!o.b&&o.grow<=0)o.last=null
  }
  // 몽글을 태운 사람이 가 버리면 남은 사람에게서 다시 깨어난다
  if(!host().b&&host().lost>1.4&&guest()?.b){const trips=climb.trips;const l=path(guest().b);climb=new Climb(l.L<l.R-.15?'L':'R',1-climb.who);climb.trips=trips;if(host().grow>.72)climb.wake()}
  const top=Math.max(...people.map(o=>o.grow));U.grow.value=top*top*(3-2*top)
  if(!world)return
  const me=host(),b=me.b
  if(me.grow>.72&&climb.state==='sleep'&&climb.t>1.1)climb.wake()
  if(b){
    // 몽글이 보이지 않는 동안에는 팔 위의 시간이 흐르지 않는다
    const low=path(b),away=climb.state==='arm'&&low[climb.side]>.8;cut=away?cut+dt:0
    // 느린 기기에서는 한 장 사이가 길다. 잘게 나눠 셈해 어디서나 같은 빠르기로 걷고 뛴다
    const go=(seen()||climb.state==='sleep')&&!away?dt:0,n=Math.max(1,Math.ceil(go/.034));for(let i=0;i<n&&host()===me;i++)climb.update(b,go/n,low,beside())
  }
  // 산은 사람마다 하나씩 자라고, 먼 봉우리와 구름은 둘의 가운데에 한 벌만 깐다. 나간 사람의 산은 마지막 자리에서 줄어든다
  const shown=people.map((o,i)=>({o,m:world.ms[i],b:o.b??o.last})).filter(x=>x.b&&(x.o.b||x.o.grow>0)),blobs=[],mist=[]
  for(const [i,o] of people.entries())if(!shown.some(x=>x.o===o))world.ms[i].hide()
  if(shown.length){
    const sum=shown.reduce((s,x)=>s+x.o.grow+1e-4,0),down=b=>add(b.hips,b.up,b.floor-dot(b.hips,b.up)),foot=shown.reduce((s,x)=>add(s,down(x.b),(x.o.grow+1e-4)/sum),[0,0,0]),feet=shown.length>1?shown.map(x=>down(x.b)):[]
    const main=shown.reduce((a,x)=>x.o.grow>a.o.grow?x:a)
    for(const x of shown){
      const part=x.m.update(x.b,x.o.grow,now,x===main?foot:null,feet);if(!x.o.b)continue;blobs.push(...part)
      for(const s of ['L','R']){const f=x.m.fall[s].foot;if(f&&x.b.arms[s].vis>.35&&x.o.grow>.6)for(let i=0;i<4;i++){const k=(now*.0005+i*.25)%1;mist.push({p:add(f,[Math.sin(i*9+now*.0004)*.03,.02+k*.07,.01]),s:.07+.10*k,o:.55*Math.sin(Math.PI*k)*(x.o.grow-.6)*2.5,k:i})}}
    }
    if(b&&climb.state==='lost')for(let i=0;i<5;i++)mist.push({p:add(climb.p,[(i-2)*.05,climb.t*.16,.02]),s:.16+climb.t*.12,o:Math.max(0,.8-climb.t),k:i})
    world.c.update({foot,up:main.b.up},U.grow.value,now,stage.lit,mist)
  }else world.c.update(null,0)
  if(b){
    const m=world.ms[climb.who];world.g.update(climb,b,me.grow,dt,now,m.floor)
    if(climb.p&&me.grow>.6)blobs.unshift({p:climb.state==='head'?m.floor:climb.p,r:.040})
    for(const e of climb.take()){sound.play(e.name,e.p);if(e.name==='land'||e.name==='across'||e.name==='caught'||e.name==='bridge')world.g.kick(-5.5);if(e.name==='hop'||e.name==='leap')world.g.kick(4)}
    const p=Math.floor(world.g.state.walk/Math.PI);if(p!==walk){walk=p;sound.step(climb.p,1)}
    tell(b,now)
    sound.ambient(b,me.grow,{L:m.fall.L.foot,R:m.fall.R.foot},now)
  }else{world.g.update(climb,null,0,dt,now);sound.ambient(null,0,{},now)}
  stage.blobs(blobs)
}
// 함께 여는 판(server.mjs --함께)에서만: 거울에 선 친구의 두 팔이 올라간 정도, 숫자 둘을 헤드셋으로 보낸다. 영상은 보내지 않는다
const send=local&&q.has('together');let told=0
function tell(b,now){if(!send||now-told<66)return;told=now;fetch('friend',{method:'POST',body:JSON.stringify({L:+raised(b.arms.L,b.up).toFixed(3),R:+raised(b.arms.R,b.up).toFixed(3)})}).catch(()=>{})}
// 옆 사람. 산이 다 자라야 건너간다
function beside(){const me=host(),o=guest();return me.b&&o?.b&&o.grow>=.6?{b:o.b,who:1-climb.who,...facingHands(me.b,o.b)}:null}
const seen=()=>host().grow>=.6
// 팔이 화면에 보이는 데부터 길이다. 좁은 방에서는 손끝이 화면 밖으로 잘린다
function path(b){const see=p=>{const [x,y]=project(p,b.aspect,b.focal);return Math.abs(x-.5)<stage.crop.x/2-.02&&Math.abs(y-.5)<stage.crop.y/2-.01};return {L:shownFrom(b.arms.L,see),R:shownFrom(b.arms.R,see)}}
const tap=(b=host().b)=>{if(b&&seen())climb.tap(b)}
export const paint=()=>stage.draw()
function talk(dt){
  const {b,lost}=host()
  if(!b){say(lost>1.4?words.find:'');return}
  if(!seen()){say();return}
  // 몸은 다 보이는데 팔이 잘려 몽글이 갈 길이 없다
  if(cut>1.2){say(words.wide);return}
  const wait=climb.hang||climb.state==='head'&&!climb.open(b);stuck=wait?stuck+dt:0
  if(climb.hang&&stuck>.5)say(words.raise);else if(climb.state==='head'&&!climb.open(b)&&stuck>.8)say(words.other)
  else if(climb.state==='summit'&&climb.t>.8&&beside()?.from===climb.side)say(words.touch)
  else if(climb.trips===0&&((climb.state==='shoulder'||climb.state==='head')&&climb.t>.8||climb.wet(b)))say(!front?words.tap:climb.state==='head'?words.other:words.flick);else say()
}
let before=0,run=0,drew=false
// 멈추면 카메라를 끄고 첫 화면으로 돌아간다. 다시 누르면 처음부터 연다
function stop(line){run++;eye.close();look.n=0;flow.reset();strain.reset();stage?.sharpen(1);shape=shown=null;where=[];heard=[];ahead=-1e9;seats.reset();flick.reset();for(const o of people){Object.assign(o,{b:null,last:null,grow:0,calm:0,lost:0});o.body.reset()}climb=new Climb('R');begin.on=false;root.classList.remove('on','opening');sound.ambient(null,0,{},0);say(line)}
eye.onend=()=>{if(root.classList.contains('on'))stop(words.start)}
function play(){
  const id=++run;let bad=0,sharp=1;before=performance.now()
  const tick=now=>{
    if(id!==run)return
    // 방금 그린 한 장이 얼마나 걸렸는지로 이 기기에 맞는 해상도를 찾는다. 바꾸면 그림판이 비므로 그리기 직전에만 바꾼다
    if(drew&&eye.far&&!document.hidden)sharp=SHARP[strain.add(now,now-before)];drew=false
    const dt=Math.min(.15,(now-before)/1000||.016)
    // 새 장을 끝까지 그려야 나은 것이다. 한두 장은 건너뛰고, 1초쯤 이어지면 멈춘다
    try{const got=eye.far?show(now):eye.ready&&look(now)
      // 느린 그래픽에서는 카메라의 새 장이 걸릴 때만 그려, 남는 힘을 몸 읽기에 준다
      if(eye.far&&!got&&flow.late>45&&now-before<60)return requestAnimationFrame(tick)
      before=now;drew=true;if(eye.far)stage.sharpen(sharp);move(now,dt);talk(dt);paint();if(got)bad=0}
    catch(e){if(!bad){bad=now||1;console.error(e)}else if(now-bad>1000)return stop(words.broken)}
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
function lean(e){if(e.beta===null)return;const u=upward(e.beta,e.gamma,screen.orientation?.angle??window.orientation??0,eye.front);up=unit(mix(up,u,.25))}
// 헤드셋을 쓴 손님의 문. 세계를 먼저 다 지어 두고, 누르면 바로 들어간다
let palm=null,within=false,coming=false,asking=null
async function find(){
  // 안드로이드 휴대폰과 태블릿도 종이 안경용 가상현실이 된다고 답한다. 머리에 쓰는 것이라고 스스로 밝힌 기기만 들인다
  if(android&&!worn){if(!(await navigator.userAgentData?.getHighEntropyValues?.(['formFactors']).catch(()=>null))?.formFactors?.includes('XR'))return false;worn=true}
  return navigator.xr.isSessionSupported('immersive-vr').catch(()=>false)
}
async function door(){
  if(q.has('mirror')||feed||!navigator.xr)return worn&&say(words.broken)
  if(begin.on||coming)return
  coming=true;const found=await (asking=find());asking=null
  if(!found||begin.on){coming=false;return worn&&say(words.broken)}
  // 세계를 짓는 몇 초 동안 첫 그림이 숨을 쉰다
  say();root.classList.add('opening');const {world}=await import('./vr.mjs'),c=document.createElement('canvas');await document.fonts?.load('800 92px SUIT',words.arms).catch(()=>{})
  palm=await world(c,{hint:words.arms,together:q.has('together')});coming=false;root.classList.remove('opening');$('note').textContent='';say(words.wear)
}
const knock=()=>door().catch(e=>{console.error(e);coming=false;root.classList.remove('opening');say(worn||!stage?words.broken:words.start)})
async function wear(){
  begin.on=within=true;say();root.classList.add('opening')
  const out=()=>{begin.on=within=false;root.classList.remove('opening');say(words.wear)}
  try{await palm.enter(out)}catch(e){
    // PC에 헤드셋이 꽂혀만 있으면 들어갈 수 없다. 그때는 거울을 연다
    console.error(e);out();if(worn||e?.name==='NotAllowedError')return;palm=null;$('note').textContent=words.privacy;begin()}
}
async function begin(){
  if(palm)return wear()
  // 무엇을 쓰고 왔는지 아직 묻는 중이면 답을 듣고 나서 연다
  if(asking){await asking;if(begin.on)return}
  // 세계를 짓는 동안에는 기다린다. 헤드셋에서 카메라를 달라고 하지 않는다. 못 받았던 것은 누르면 다시 받는다
  if(coming)return
  if(worn)return knock()
  if(!stage)return
  // 카메라가 켜지기까지 몇 초가 걸려도 누른 것은 바로 안다: 글이 걷히고 그림이 숨을 쉬고 낮은 소리가 난다
  begin.on=true;say();root.classList.add('opening');sound.start();sound.hello()
  try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission)await DeviceOrientationEvent.requestPermission()}catch{}
  addEventListener('deviceorientation',lean)
  try{await eye.open({feed,front,people:SEATS});await (ready=(ready??load()).catch(load))}
  catch(e){console.error(e);ready?.catch(()=>{});return stop(e?.name==='NotAllowedError'||e?.name==='NotFoundError'?words.blocked:words.broken)}
  if(!feed&&!eye.stream?.active)return stop(words.start)
  root.classList.toggle('mirror',!!eye.front);sound.mirror(eye.front);root.classList.remove('opening');root.classList.add('on');play()
}
// 아이폰은 손을 뗀 뒤(click)에만 소리와 기울기를 허락한다. 놀이 중의 뛰기는 대는 순간에 받는다
// 이름표를 누르면 안쪽 스위치의 누름이 한 번 더 따라온다. 그것으로는 열지 않는다
addEventListener('click',e=>{if(!begin.on){if(e.target.tagName!=='INPUT')begin()}else if(!within)sound.start()})
// 첫 화면도 손이 닿는 순간 대답한다. 여는 일은 손을 뗀 뒤에 한다
addEventListener('pointerdown',()=>{if(root.classList.contains('on'))tap();else if(stage&&!begin.on&&(palm||!worn)){say();root.classList.add('opening')}})
addEventListener('pointercancel',()=>{if(!begin.on&&!root.classList.contains('on')){root.classList.remove('opening');say(palm?words.wear:words.start)}})
addEventListener('keydown',e=>{if(e.repeat||(e.key!==' '&&e.key!=='Enter'))return;e.preventDefault();if(root.classList.contains('on'))tap();else if(!begin.on)begin()})
addEventListener('resize',()=>stage?.resize())
document.addEventListener('visibilitychange',()=>{if(!document.hidden){before=performance.now();drew=false;eye.video.play?.().catch(()=>{})}})
$('note').textContent=worn?'':words.privacy;say(worn?'':stage?words.start:words.broken);knock();if(feed&&!q.has('film'))begin()
export {ready}
export const state=()=>({b:host().b,grow:host().grow,climb,people,lit:stage?.lit})
export const force=o=>{for(const p of people)for(const k of ['grow','calm'])if(k in o)p[k]=o[k];if('climb' in o)climb=o.climb;if('lens' in o)lens=o.lens;if('up' in o)up=o.up}
if(local)window.friend={flow,get palm(){return palm},eye,stage,body,people,look,move,paint,get ready(){return ready},state,force,Climb}
