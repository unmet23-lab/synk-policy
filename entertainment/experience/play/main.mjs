import * as entry from './routes.mjs'
import {T} from './view/common.mjs'
import {works,lessons,ui,playHelp,boatKeys} from './words.mjs'
import {el,write,touch,button,notice,update,controls,message,sheet,faces,helpTable} from './hud.mjs'
import {startRest,tide} from './tide.mjs'
import {Sound} from './sound.mjs'
import {Talk} from './talk.mjs'
import {Input} from './input.mjs'
import {Connection} from './connection.mjs'
import {movie} from './movie.mjs'
import {clock,clamp} from './logic/base.mjs'
import {Dive} from './logic/dive.mjs'
import {Ensemble} from './logic/ensemble.mjs'
import {Duet} from './logic/duet.mjs'
import {Climb} from './logic/climb.mjs'
import {Harbor} from './logic/harbor.mjs'
import {River} from './logic/river.mjs'

// A cached copy of routes.mjs can precede the web collection.
const {web,routes,collectionHashes=['','#works']}=entry
const gallery=web&&entry.galleryFor?.(document.referrer,location.origin)
const catalog=[
  [Dive,async()=>new (await import('./view/ocean.mjs')).Ocean()],
  [Ensemble,async()=>new (await import('./view/stage.mjs')).Stage()],
  [Climb,async()=>new (await import('./view/climb.mjs')).Climb()],
  [Harbor,async()=>new (await import('./view/harbor.mjs')).Harbor()],
  [River,async()=>new (await import('./view/river.mjs')).River()]
]
const canvas=el('scene'),panel=el('panel'),sound=new Sound(),talk=new Talk(sound)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const playing=()=>phase==='live'&&!panel.open&&!!world
const input=new Input(canvas,el('pads'),playing,()=>{if(sound.enabled)sound.unlock()})
const camera=new Connection(input,cameraChanged)
let phase='home',world,game,id,index,revision=0,tick,renderer,running=true,
  muted=false,previous=0,displayTime=0,sceneTime=0,capture=null,filmURL='' ,
  camWasOn=false,drawOnce=false,performanceRatio=1,slow=0,fast=0
let duet=null,usedMotion=false,repeatBody=false,waitingForBody=false,readyTimer=0
let rendererError=false
// A legacy whale bookmark also works on phones that cannot create a WebGL context.
function routeToCalm(){
  if(!web||works[fromHash()].id!=='ocean')return false
  location.replace(routes.ocean)
  return true
}
// The collection and Calm do not need a 3D stage behind the artwork.
function prepareScene(){
  if(renderer||!running)return
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    renderer.debug.onShaderError=(_,program,vert,frag)=>{
      rendererError=true
      console.error('장면 셰이더',_.getShaderInfoLog(vert),_.getShaderInfoLog(frag))
    }
    resize();previous=performance.now();requestAnimationFrame(animate)
  }catch{showError(ui.unsupported)}
}
function showError(text){
  stopWaiting()
  camera.opened=false;camera.stop()
  sound.silence()
  if(panel.open)panel.close()
  el('waiting').hidden=true
  el('home').hidden=true;el('live').hidden=true
  el('failure').hidden=false
  el('failure').replaceChildren(text,document.createElement('br'),button(ui.reload,()=>location.reload(),'primary'))
  if(web)el('failure').append(button(ui.catalog,listWorks))
  running=false
}
function resize(){
  if(!renderer||capture||innerWidth<=0||innerHeight<=0)return
  const maxPixels=innerWidth<700?1050000:2390000
  const ratio=Math.min(devicePixelRatio,1.8,Math.sqrt(maxPixels/(innerWidth*innerHeight)))*performanceRatio
  renderer.setPixelRatio(ratio)
  renderer.setSize(innerWidth,innerHeight,false)
  drawOnce=true
}
window.addEventListener('resize',resize)
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  // No WebGL is needed in the collection. Only reload when a game is chosen.
  if(web&&index===undefined&&panel.open){running=false;return}
  if(playing())pause()
  showError(ui.contextLost)
})
function setSound(on){
  const audible=sound.toggle(on)
  const name=audible?ui.mute:ui.unmute
  el('speaker').setAttribute('d',audible?'M16 8q4 4 0 8m3-11q7 7 0 14':'m16 10 5 5m0-5-5 5')
  el('sound').setAttribute('aria-label',name);el('sound').title=name
  if(on&&!audible)notice(ui.soundError)
}
function gesture(){
  if(!muted&&!sound.enabled)setSound(true)
  if(sound.enabled)sound.unlock()
}
el('sound').onclick=()=>{
  muted=sound.enabled
  setSound(!sound.enabled)
  if(phase==='home'&&sound.enabled)previewSound()
  el('sound').blur()
}
async function previewSound(){
  const target=id
  const file={ocean:'song',stage:'beat',climb:'spring',river:'slosh',harbor:'break'}[target]
  sound.load(file)
  await sound.loads.get(file)
  if(target===id&&phase==='home'&&!panel.open)sound.effect(file,.33)
}
el('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{notice(ui.fullError)}
}
if(!document.fullscreenEnabled)el('full').hidden=true
function endCapture(){
  if(!capture)return
  capture.abort();capture=null
  el('app').classList.remove('filming')
  resize();previous=performance.now()
  sound.pause(false)
}
function resetMovie(){
  endCapture()
  if(filmURL)URL.revokeObjectURL(filmURL)
  filmURL=''
}
function changePhase(next){
  stopWaiting()
  phase=next;document.body.dataset.phase=next
  el('home').hidden=next!=='home';el('live').hidden=next==='home'
  if(panel.open)panel.close()
  el('brand').setAttribute('aria-label',next==='home'&&!web?ui.first:ui.catalog)
  drawOnce=true;previous=performance.now()
}
function clear(){
  resetMovie()
  el('app').classList.remove('breathing')
  duet=null
  camera.opened=false
  sound.setScene('')
  input.reset();controls('',null,false)
  el('app').removeAttribute('data-step')
  if(el('panel').open)el('panel').close()
}
async function choose(next,{store=true}={}){
  prepareScene()
  if(!renderer||!running)return
  const token=++revision
  clear();changePhase('home')
  index=(next+catalog.length)%catalog.length
  const item=works[index];id=item.id
  camera.work(id)
  const calm=web&&id==='ocean'
  if(calm&&camera.source)camera.stop()
  el('camera').hidden=calm
  // Keep the last game as Back's destination while previewing the external Calm room.
  if(store&&!calm)history.replaceState(null,'','#'+id)
  el('app').dataset.work=id
  document.title=item.name+' | SYNK EXPERIENCE'
  write(document.querySelector('h1'),item.name)
  write(el('subtitle'),item.note);write(el('label'),item.label)
  el('play').firstChild.nodeValue=item.action;el('play').disabled=!calm
  // The photo is already a link to Calm. The moving preview can arrive later.
  el('app').classList.toggle('sea-poster',calm)
  canvas.setAttribute('aria-label',item.name+ui.canvasSuffix)
  Array.from(el('rail').children).forEach((b,i)=>b.setAttribute('aria-current',String(i===index)))
  const prior=world
  world=null;game=null
  prior?.destroy()
  sceneTime=0;drawOnce=true
  el('waiting').hidden=calm
  let view
  try{
    const [Logic,make]=catalog[index]
    view=await make()
    await view.init()
    if(token!==revision){view.destroy();return}
    game=new Logic();world=view
    render(0)
    el('app').classList.remove('sea-poster')
    el('waiting').hidden=true;el('play').disabled=false
  }catch(e){
    view?.destroy()
    if(token!==revision)return
    world=null;game=null
    if(calm)return
    console.error(e);showError(ui.loadError)
  }
}
// Preserve each tap target when a cover is delayed, offline or interrupted.
function coverPhoto(i){
  const slot=document.createElement('span')
  slot.className='work-still'
  slot.setAttribute('aria-hidden','true')
  slot.dataset.number=String(i+1).padStart(2,'0')
  const photo=new Image()
  const url='assets/'+works[i].id+'.webp'
  photo.alt=''
  photo.addEventListener('load',()=>slot.replaceWith(photo),{once:true})
  photo.addEventListener('error',()=>{
    setTimeout(()=>{if(slot.isConnected)photo.src=url},450)
  },{once:true})
  photo.src=url
  return slot
}
for(const [i,item] of works.entries()){
  const b=button('',()=>{
    if(web&&item.id==='ocean')return location.assign(routes.ocean)
    if(i===index&&game)startLesson()
    else choose(i)
  },'cover')
  b.setAttribute('aria-label',item.name)
  const label=document.createElement('span'),number=document.createElement('small')
  number.textContent='0'+(i+1);label.append(number,item.short);b.append(coverPhoto(i),label)
  el('rail').append(b)
}
function home(){
  if(camera.source)camera.stop()
  choose(index)
}
el('brand').onclick=()=>{
  if(phase!=='home')return pause(true)
  if(!web)return choose(0)
  listWorks()
}
function listWorks(){
  if(!web)return home()
  if(camera.source)camera.stop()
  if(gallery){
    sound.silence()
    return location.assign(gallery)
  }
  if(!running)return location.hash==='#works'?location.reload():location.replace('#works')
  // A menu opened from a shared game has the same Back behavior as the first menu.
  if(history.state?.synkFromMenu)return history.back()
  history.pushState({synkFromGame:true},'','#works')
  openRoute()
}
function openWorks(){
  const select=i=>{
    if(works[i].id==='ocean')return location.assign(routes.ocean)
    panel.close()
    history.pushState({synkFromMenu:true},'','#'+works[i].id)
    openRoute()
  }
  const dismiss=()=>{
    if(gallery)return location.replace(gallery)
    if(history.state?.synkFromGame)return history.back()
    panel.close()
    history.replaceState(null,'','#'+works[fromHash()].id)
    openRoute()
  }
  sheet(ui.catalog,'',works.map((item,i)=>[item.name,()=>select(i)]),{tag:'SYNK EXPERIENCE',dismiss})
  el('heading').focus({preventScroll:true})
  for(const [i,b] of [...el('choices').children].entries()){
    b.className='work-pick'
    b.prepend(coverPhoto(i))
  }
}
el('pause').onclick=()=>pause()
el('play').onclick=()=>startLesson()
function startLesson(){
  if(phase!=='home')return
  if(web&&id==='ocean')return location.assign(routes.ocean)
  if(!world)return
  gesture()
  if(id==='ocean')return begin()
  talk.load(id)
  const lesson=lessons[id]
  const withBody=camera.tracking
  sheet(lesson.title,lesson.intro+' '+(withBody?lesson.motion:touch()?lesson.touch:''),[
    [id==='stage'?ui.dance:ui.start,()=>begin()],
    [withBody?ui.motionSettings:ui.motion,()=>startCamera(true)]
  ],{tag:works[index].name,extra:touch()&&(!withBody||id!=='climb')?null:helpTable(lesson.keys),dismiss:()=>panel.close()})
}
// A player stepping back from the PC cannot confirm a second dialog.
// Let them read the motion cues, then start without another trip to the PC.
function startCamera(fromLesson=false){
  if(!world||phase!=='home')return
  gesture()
  const cancel=()=>{
    stopWaiting();camera.stop();panel.close()
    if(fromLesson)startLesson()
  }
  openCamera(()=>{
    if(!camera.tracking)return startLesson()
    if(camera.state!=='ready')return begin()
    const go=()=>{
      if(!camera.tracking||document.hidden)return cancel()
      begin()
    }
    sheet(ui.autoStart,lessons[id].motion,[[id==='stage'?ui.dance:ui.start,go]],
      {tag:works[index].name,dismiss:cancel})
    readyTimer=setTimeout(go,2400)
  },cancel)
}
function begin(replay=false){
  if(!world)return
  gesture();resetMovie()
  el('app').classList.remove('breathing')
  if(!replay)game=new catalog[index][0]()
  duet=id==='climb'?new Duet():null
  if(replay&&!game.defend())return
  input.reset(id)
  camWasOn=camera.tracking
  usedMotion=id==='stage'&&camWasOn;repeatBody=camWasOn
  if(!camWasOn&&camera.source)camera.stop()
  sound.setScene(id);talk.reset();talk.load(id);changePhase('live')
  canvas.focus({preventScroll:true})
  controls(id,game,camWasOn)
  tick=clock(step)
  refresh()
  if(camWasOn&&camera.state!=='ready')lostSignal()
}
function pause(leave=false,reason=''){
  if(phase!=='live'||camera.opened||!world)return
  if(duet?.frame){finishReplay();return}
  if(capture){resetMovie();actions();notice(ui.cancelled)}
  tick(0,true);sound.pause(true);input.reset(id)
  const active=camera.state==='ready'
  const list=leave?[[ui.exit,listWorks],[ui.resume,resume]]:[
    [ui.resume,resume],[active?ui.motionSettings:ui.motion,()=>openCamera(resume)],
    [ui.restart,()=>repeat(false,pause)],[ui.catalog,listWorks]
  ]
  const lesson=playHelp(id,game)
  sheet(leave?ui.leave:reason||ui.paused,leave?ui.willLose:lesson.intro+' '+(active?lesson.motion:touch()?lesson.touch:''),list,
    {tag:works[index].name,dismiss:resume,extra:leave||touch()||!lesson.keys?null:helpTable(lesson.keys)})
}
function stopWaiting(){
  clearTimeout(readyTimer);readyTimer=0;waitingForBody=false
}
function resume(){
  stopWaiting()
  if(camWasOn&&camera.state!=='ready')return lostSignal()
  gesture();input.reset(id);panel.close();sound.pause(false)
  canvas.focus({preventScroll:true});previous=performance.now()
}
function openCamera(back,cancel){
  stopWaiting()
  if(phase==='live'){tick(0,true);if(capture)resetMovie();sound.pause(true)}
  const finish=()=>{
    camWasOn=camera.tracking
    if(phase==='live'){
      repeatBody=camWasOn
      if(camWasOn&&id==='stage')usedMotion=true
    }
    input.reset(phase==='live'?id:'')
    panel.close()
    if(phase==='live'){controls(id,game,camWasOn);actions()}
    back()
  }
  camera.open(finish,finish,cancel&&(()=>{camWasOn=false;panel.close();cancel()}))
}
function lostSignal(){
  if(phase!=='live'||!camWasOn)return
  stopWaiting();waitingForBody=true
  tick(0,true);sound.pause(true);input.reset(id)
  if(capture){resetMovie();actions();sound.pause(true)}
  const [title,description,action]=signalText()
  sheet(title,description,[
    [action,()=>openCamera(resume,()=>{camWasOn=true;lostSignal()})],
    [ui.manual,()=>{camera.stop();camWasOn=repeatBody=false;controls(id,game,false);actions();resume()}],
    [ui.catalog,listWorks]
  ],{tag:works[index].name})
}
function signalText(){
  if(camera.prompt)return [ui.lost,camera.prompt,ui.realign]
  return camera.tracking?[ui.lost,ui.lostInfo,ui.realign]:[ui.disconnected,ui.reconnectInfo,ui.reconnect]
}
function cameraChanged(state){
  if(waitingForBody){
    clearTimeout(readyTimer)
    if(state==='ready'){
      // Calibration is the countdown for a player walking into view.
      if(game.t===0&&!document.hidden&&phase==='live'&&panel.open)return resume()
      // Mid-game returns need an extra beat to take in the scene.
      write(el('heading'),ui.found);write(el('detail'),ui.continuing)
      readyTimer=setTimeout(()=>{
        if(waitingForBody&&phase==='live'&&panel.open&&!document.hidden&&camera.state==='ready')resume()
      },1600)
    }else{
      const [title,description,action]=signalText()
      write(el('heading'),title);write(el('detail'),description)
      write(el('choices').firstElementChild,action)
    }
    return
  }
  if(!camera.opened&&phase==='live'&&camWasOn&&state!=='ready'&&!panel.open)lostSignal()
  if(!camera.opened&&phase==='home'&&state==='blocked')notice(ui.disconnected)
}
el('camera').onclick=()=>phase==='home'?startCamera():openCamera(resume)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(playing()&&!capture)pause(false,ui.welcomeBack)
    if(camera.source){camera.stop();if(camera.opened)camera.update()}
    if(waitingForBody)cameraChanged('idle')
    sound.silence()
  }
  previous=performance.now()
})
window.addEventListener('pagehide',()=>{resetMovie();camera.stop();sound.silence()})
window.addEventListener('pageshow',e=>{
  if(e.persisted&&web&&id==='ocean'&&works[fromHash()].id!=='ocean')choose(fromHash(),{store:false})
})
window.addEventListener('hashchange',()=>{
  if(camera.source)camera.stop()
  if(!routeToCalm())openRoute()
})
window.addEventListener('keydown',e=>{
  // Escape may already have resumed play in the dialog before it bubbles here.
  if(e.defaultPrevented||panel.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  if(phase==='home'){
    if(['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();choose(index+(e.code==='ArrowLeft'?-1:1))}
    if(['Space','Enter'].includes(e.code)&&!e.target.closest('button,a')){e.preventDefault();startLesson()}
  }else if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause()}
})
let down
canvas.addEventListener('pointerdown',e=>{
  if(phase==='home'){down=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
})
canvas.addEventListener('pointerup',e=>{
  if(phase!=='home'||!down)return
  const dx=e.clientX-down[0],dy=e.clientY-down[1]
  down=null
  if(Math.abs(dx)>56&&Math.abs(dx)>Math.abs(dy))choose(index+(dx<0?1:-1))
  else if(Math.hypot(dx,dy)<18)startLesson()
})
canvas.addEventListener('pointercancel',()=>{down=null})

function actions(){
  const list=el('actions');list.replaceChildren()
  const action=(text,fn)=>list.append(button(text,()=>{fn();if(!panel.open)canvas.focus({preventScroll:true})},'text-action'))
  if(id==='ocean'&&game.stage==='sky'){
    el('app').classList.toggle('breathing',!!game.rest)
    if(game.rest){
      action(ui.endBreath,()=>{game.rest=null;actions()})
      return
    }
    action(ui.breathe,()=>{gesture();startRest(game);actions()})
    action(ui.diveAgain,()=>repeat(false,resume))
    const calm=document.createElement('a')
    calm.href='https://synk.im/calm/?room=water';calm.target='_blank';calm.rel='noopener noreferrer'
    calm.textContent=ui.waterRoom
    calm.className='text-action';list.append(calm)
    action(ui.catalog,listWorks)
  }
  if(capture){
    action(ui.encode(0),()=>{resetMovie();if(duet?.frame)finishReplay();else actions()})
    return
  }
  if(id!=='stage'||game.stage!=='show')return
  action(ui.formation,()=>{game.formation=(game.formation+1)%3;actions()})
  action(game.canon?ui.allDance:ui.canon,()=>{game.canon=!game.canon;actions()})
  action(ui.retake,pickDancer)
  if(filmURL){
    const a=document.createElement('a');a.className='text-action';a.href=filmURL
    a.textContent=filmScene===stageVersion()?ui.saveMovie:ui.priorMovie
    a.download=ui.filename+filmType;list.append(a)
    action(ui.remake,record)
  }else if(window.VideoEncoder)action(ui.makeMovie,record)
  action(ui.catalog,listWorks)
}
let filmType,filmScene
const stageVersion=()=>game.formation+':'+game.canon
async function record(){
  if(!playing()||capture)return
  resetMovie();gesture()
  const handle=capture=new AbortController()
  let reelStatus='',stall
  const armTimeout=()=>{
    clearTimeout(stall)
    stall=setTimeout(()=>{
      if(capture!==handle)return
      if(document.hidden){armTimeout();return}
      endCapture()
      if(duet)finishReplay(ui.reelError)
      else{actions();notice(ui.encodeError)}
    },25000)
  }
  handle.signal.addEventListener('abort',()=>clearTimeout(stall),{once:true})
  armTimeout()
  sound.pause(true);tick(0,true)
  el('app').classList.add('filming')
  actions()
  try{
    const {blob,type}=await movie({
      renderer,world,game,duet,sound,reduced:reduced.matches,
      portrait:innerWidth<innerHeight,signal:handle.signal,
      progress:percent=>{
        if(capture===handle){armTimeout();write(el('actions').firstElementChild,ui.encode(percent))}
      }
    })
    if(capture!==handle)return
    filmType=type;filmURL=URL.createObjectURL(blob);filmScene=duet?null:stageVersion()
    if(duet)reelStatus=ui.ready
    else notice(ui.ready)
  }catch(e){
    if(capture===handle){
      console.warn(e)
      if(duet)reelStatus=ui.reelError
      else notice(ui.encodeError)
    }
  }finally{
    clearTimeout(stall)
    if(capture===handle){endCapture();if(duet)finishReplay(reelStatus);else actions()}
  }
}
function pickDancer(){
  const list=document.createElement('div');list.className='parts'
  for(let i=0;i<10;i++)list.append(button(String(i+1),()=>{
    const retake=()=>{
      resetMovie();game.redo(i);controls(id,game,camWasOn);resume();refresh()
    }
    if(usedMotion&&!camera.tracking)openCamera(retake,pickDancer)
    else retake()
  }))
  sound.pause(true)
  sheet(ui.chooseDancer,ui.keepNine,[[ui.toStage,resume]],{extra:list,tag:ui.stageName,dismiss:resume})
}
function watchDuet(){
  if(!duet?.play())return
  changePhase('live');input.reset();controls('',null,false)
  gesture();sound.setScene('climb')
  el('app').dataset.step='replay'
  const end=button(ui.endReplay,finishReplay,'text-action')
  el('actions').append(end);canvas.focus({preventScroll:true})
  write(el('meters'),ui.highlight)
  tick(0,true)
}
function finishReplay(status){
  if(!duet||phase!=='live'||el('app').dataset.step!=='replay')return
  if(capture)resetMovie()
  duet.frame=null
  controls('',null,false)
  el('app').dataset.step='win'
  result(typeof status==='string'?status:'')
}
function downloadDuet(){
  if(!filmURL)return
  const a=document.createElement('a')
  a.href=filmURL;a.download=ui.reelFile+filmType
  document.body.append(a);a.click();a.remove()
}
function challenge(g){
  camera.stop()
  sheet(ui.challenge,g.tape.length+ui.challengeInfo,[
    [ui.sail,()=>begin(true)],[ui.sailMotion,()=>openCamera(()=>begin(true),()=>challenge(g))],[ui.back,result]
  ],{tag:ui.record+g.best.toLocaleString('ko-KR')+ui.points,extra:touch()?null:helpTable(boatKeys),dismiss:result})
}
function passBoat(){
  camera.stop()
  sheet(ui.next,ui.nextInfo,[
    [ui.sail,()=>begin(true)],[ui.sailMotion,()=>openCamera(()=>begin(true),passBoat)],[ui.newRaid,()=>begin()]
  ],{tag:ui.secondPlayer,extra:touch()?null:helpTable(boatKeys),dismiss:result})
}
function repeat(replay=false,back=result){
  if(!repeatBody||camera.tracking)return begin(replay)
  const prior=camWasOn
  openCamera(()=>begin(replay),()=>{camWasOn=prior;back()})
}
function result(reelStatus=''){
  const g=game
  if(id==='harbor'&&g.stage==='switch'){
    sound.silence();sound.cue('reveal')
    changePhase('switch')
    sheet(ui.reveal,g.tape.length+ui.attackInfo,[
      [ui.face,()=>begin(true)],[ui.pass,passBoat],[ui.menu,listWorks]
    ],{tag:ui.secondScene,extra:touch()?null:helpTable(boatKeys)})
    return
  }
  const won=g.stage==='win'
  let title,sub,metrics,buttons,crew
  if(id==='climb'){
    title=ui.lit
    sub=reelStatus||ui.swap
    metrics=[[ui.elapsed,g.finishedAt.toFixed(1)+ui.seconds],[ui.joint,g.best+ui.streak],[ui.catches,g.rescues+ui.times]]
    buttons=[[ui.replay,watchDuet]]
    if(filmURL)buttons.push([ui.saveMovie,downloadDuet])
    else if(window.VideoEncoder)buttons.push([ui.makeReel,()=>{watchDuet();record()}])
    buttons.push([ui.again,()=>repeat()])
  }else if(id==='river'){
    title=won?ui.riverWin:Math.floor(g.z)+ui.flew
    sub=won?ui.riverNext:ui.riverAgain
    metrics=[[ui.score,g.score.toLocaleString('ko-KR')],[ui.chain,g.bestChain+ui.count],[ui.precise,g.perfect+ui.count],[ui.gates,g.gates+' / 8']]
    buttons=[[ui.flyAgain,()=>repeat()]]
  }else if(g.stage==='empty'){
    title=ui.safe
    sub=ui.noHits
    metrics=[[ui.attacks,g.tape.length+ui.times]];buttons=[[ui.raidAgain,()=>repeat()]]
  }else{
    title=won?ui.survived:ui.lostBoat
    sub=won?ui.compare:ui.tryAgain
    metrics=[[ui.score,g.score.toLocaleString('ko-KR')],[ui.bases,g.buildings.size+' / 6'],[ui.saved,g.met.length+' / 6'],[ui.near,g.near+ui.count]]
    if(g.takes>1)metrics.push([ui.best,g.best.toLocaleString('ko-KR')])
    buttons=[[ui.retry,()=>repeat(true)],[ui.pass,()=>challenge(g)],[ui.newAttack,()=>repeat()]]
    crew=faces(g.met,world.crew.sheet)
  }
  changePhase('result');sound.silence();sound.cue('stage',won?'win':'lost')
  if(camera.source)camera.stop()
  const table=document.createElement('div')
  if(crew)table.append(crew)
  table.append(helpTable(metrics))
  sheet(title,sub,[...buttons,[ui.catalog,listWorks]],{tag:works[index].name,extra:table,dismiss:home})
}
function refresh(){
  el('app').dataset.step=game.stage
  if(playing())update(id,game,camWasOn,world)
}
function step(dt){
  if(!playing())return
  if(duet?.frame){
    const old=duet.clip
    const before=duet.time
    if(!duet.step(dt))finishReplay()
    else if((old!==duet.clip||before<old.at)&&duet.time>=duet.clip.at)sound.cue(duet.clip.cue)
    return
  }
  const prev=game.stage,danger=duet&&game.endangered
  game.step(dt,input.sample(dt,game,world))
  if(duet&&!danger&&game.endangered)sound.heartbeat(.9)
  if(id==='ocean'&&tide(game,dt,sound)==='rested')actions()
  duet?.record(game)
  talk[id]?.(game,world)
  for(const {type,value} of game.events){sound.cue(type,value);message(type,value,game)}
  game.events.length=0
  if(prev!==game.stage){
    if(['switch','empty','lost','win'].includes(game.stage)){result();return}
    if(game.stage==='show'||game.stage==='sky'||game.stage==='celebrate'||game.stage==='flight'){
      if(camera.source)camera.stop()
      camWasOn=false
      if(['celebrate','flight'].includes(game.stage))controls('',null,false)
      else controls(id,game,false)
      actions()
    }
    el('app').dataset.step=game.stage
  }
}
function render(dt){
  if(!world)return
  const home=phase==='home'
  const aspect=innerWidth/innerHeight
  const time=home?sceneTime:game.t
  if(playing()||home||drawOnce){
    const frame=duet?.frame
    world.render(frame||game,{t:frame?frame.t:time,dt,aspect,home,replay:frame?duet.clip:null,x:input.x,y:input.y,reduced:reduced.matches})
    renderer.render(world.scene,world.camera)
    if(rendererError)throw Error('shader')
    if(playing()&&!frame)refresh()
    drawOnce=false
  }
}
function animate(now){
  if(!running)return
  requestAnimationFrame(animate)
  const dt=Math.max(0,Math.min(.18,(now-previous)/1000));previous=now
  if(document.hidden||!world||capture||(panel.open&&phase==='home'&&!drawOnce))return
  try{
    if(!panel.open){
      if(phase==='home')sceneTime+=dt
      if(playing()){
        // A slow camera frame must not consume the entire landing window.
        const before=game.t
        const elapsed=id==='river'&&camWasOn&&game.stage==='run'?Math.min(dt,.05):dt
        tick(elapsed*(duet&&!duet.frame?game.pace:1))
        if(id==='climb'&&camWasOn&&!duet?.frame)game.showLift(before)
        if(playing())sound.update(game,duet?.frame)
      }
    }
    render(dt)
    if(panel.open||capture||phase==='result')return
    if(dt>1/37){slow+=dt;fast=0}else{slow=Math.max(0,slow-dt);fast=dt<1/54?fast+dt:0}
    if(slow>1.16&&performanceRatio>.64){
      performanceRatio=Math.max(.64,performanceRatio-.12);slow=0;resize()
    }else if(fast>9&&performanceRatio<.99){
      performanceRatio=Math.min(1,performanceRatio+.08);fast=0;resize()
    }
  }catch(e){console.error(e);camera.stop();sound.silence();showError(ui.interrupted)}
}
function fromHash(){
  const found=works.findIndex(w=>w.id===location.hash.slice(1))
  return found<0?(web?1:0):found
}
function openRoute(){
  // A failed scene leaves its context unusable. A new URL can still open the collection.
  if(!running){if(web)location.reload();return}
  if(web&&collectionHashes.includes(location.hash)){
    if(index!==undefined){
      ++revision
      clear();changePhase('home');world?.destroy()
      world=game=id=index=undefined
      delete el('app').dataset.work
    }
    el('waiting').hidden=true
    el('app').classList.add('sea-poster')
    document.title=ui.catalog+' | SYNK EXPERIENCE'
    return openWorks()
  }
  choose(fromHash(),{store:false})
}
if(!routeToCalm())openRoute()
