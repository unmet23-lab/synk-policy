import * as entry from './routes.web.mjs'
import {T} from './view/common.web.mjs'
import {works,lessons,ui} from './words.web.mjs'
import {el,write,touch,button,notice,update,controls,message,sheet,faces,ending,speak,pick} from './hud.web.mjs'
import {startRest,tide} from './tide.web.mjs'
import {Sound} from './sound.web.mjs'
import {Talk} from './talk.web.mjs'
import {Input} from './input.web.mjs'
import {Grab,Hands} from './touch.web.mjs'
import {best,keepRun,lastRun} from './memory.web.mjs'
import {Connection} from './connection.web.mjs'
import {movie,prepare} from './movie.web.mjs'
import {clock,clamp,approach} from './logic/base.web.mjs'
import {Dive} from './logic/dive.web.mjs'
import {Ensemble} from './logic/ensemble.web.mjs'
import {Duet} from './logic/duet.web.mjs'
import {Climb} from './logic/climb.web.mjs'
import {Harbor} from './logic/harbor.web.mjs'
import {River} from './logic/river.web.mjs'

// A cached copy of routes.mjs can precede the web collection.
const {web,routes,collectionHashes=['','#works']}=entry
const outside=web&&entry.galleryFor?.(document.referrer,location.origin)
// An address without a fragment leads out of this player.
const away=id=>web&&routes[id]?.includes('#')===false
// The next page may take a while on a phone. The line under the title steps aside at the touch,
// and a word about the wait takes its place after a second. One touch is enough. Another one
// asks again after four seconds, because Safari does not tell when the visitor stopped the first.
let bound='',since=0,sending=false
async function leave(id){
  if(bound&&performance.now()-since<4000)return
  bound=id;since=performance.now()
  el('app').classList.add('leaving')
  write(el('waiting'),ui.opening);el('waiting').hidden=false
  // The whale swims on into Calm as it is. The boss's page begins in the dark,
  // and nothing behind the dark can be touched.
  if(id!=='ocean'){
    el('app').classList.add('dark');el('app').inert=true
    await new Promise(go=>setTimeout(go,reduced.matches?0:450))
    if(bound!==id)return
  }
  sending=true;location.assign(routes[id]);sending=false
}
document.addEventListener('pointerup',()=>{if(bound)leave(bound)})
function stay(){bound='';el('app').inert=false;el('app').classList.remove('leaving','dark')}
// Stopped on the way, or Back to a page the browser kept: everything is where it was.
function returned(){
  stay();el('waiting').hidden=!id||!!world||away(id)
  el('gallery').className='';el('gallery').querySelector('.chosen')?.classList.remove('chosen')
}
window.navigation?.addEventListener('navigateerror',()=>{
  if(sending||!el('app').classList.contains('leaving'))return
  returned()
  // Behind an old bookmark there is no scene yet, so the list opens.
  if(!id&&el('gallery').hidden){history.replaceState(history.state,'','#works');openRoute()}
})
const catalog=[
  [Dive,async()=>new (await import('./view/ocean.web.mjs')).Ocean()],
  [Ensemble,async()=>new (await import('./view/stage.web.mjs')).Stage()],
  [Climb,async()=>new (await import('./view/climb.web.mjs')).Climb()],
  [Harbor,async()=>new (await import('./view/harbor.web.mjs')).Harbor()],
  [River,async()=>new (await import('./view/river.web.mjs')).River()]
]
const canvas=el('scene'),panel=el('panel'),sound=new Sound(),talk=new Talk(sound)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const playing=()=>phase==='live'&&!panel.open&&!!world
const input=new Input(canvas,el('pads'),playing,()=>{if(sound.enabled)sound.unlock()})
input.onOceanPose=pose=>{
  if(id==='ocean'&&camWasOn&&playing()&&!document.hidden)game.observe(pose)
}
const camera=new Connection(input,cameraChanged)
// His arms can be pulled by hand, also on the first screen. That pull starts the game.
const grab=new Grab(canvas,()=>id==='climb'&&!!world&&!panel.open&&(playing()||phase==='home'),()=>world)
// Ten dancers: thumbs or keys are his hands, and later a touch leads the ten.
const hands=new Hands(canvas,()=>id==='stage'&&playing()&&game.stage!=='show')
const tall=()=>innerHeight>innerWidth
const poster=name=>'assets/'+name+(tall()?'-tall':'')+'.webp'
const pull={left:0,right:0}
let phase='home',world,game,id,index,revision=0,tick,renderer,running=true,
  muted=false,previous=0,displayTime=0,sceneTime=0,capture=null,filmURL='' ,
  camWasOn=false,drawOnce=false,performanceRatio=1,slow=0,fast=0
let duet=null,usedMotion=false,repeatBody=false,boarding=null
let rendererError=false,veilTimer=0,early=false,foe=null
// Old bookmarks of the whale and the boss also work on phones that cannot create a WebGL context.
function reroute(){
  const work=works[fromHash()].id
  if(!away(work))return false
  el('app').classList.add('leaving')
  location.replace(routes[work])
  return true
}
// The collection and Calm do not need a 3D stage behind the artwork.
function prepareScene(){
  if(renderer||!running)return
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.debug.onShaderError=(_,program,vert,frag)=>{
      rendererError=true
      console.error('장면 셰이더',_.getShaderInfoLog(vert),_.getShaderInfoLog(frag))
    }
    resize();previous=performance.now();requestAnimationFrame(animate)
  }catch{showError(ui.unsupported)}
}
function showError(text){
  // Invalidate a delayed scene, its pending tap and any film callback.
  // Nothing behind the recovery buttons may request the camera or start a round.
  running=false;early=false;++revision
  changePhase('error')
  camera.opened=false;camera.stop()
  resetMovie();sound.silence()
  closeWorks()
  canvas.inert=true;document.querySelector('header').hidden=true
  el('waiting').hidden=true;el('home').hidden=true
  el('failure').hidden=false
  el('failure').replaceChildren(text,document.createElement('br'),button(ui.reload,()=>location.reload(),'primary'))
  if(web)el('failure').append(button(ui.catalog,listWorks))
  el('veil').classList.remove('on')
  el('failure').querySelector('button').focus({preventScroll:true})
}
function resize(){
  if(!running||!renderer||capture||innerWidth<=0||innerHeight<=0)return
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
  if(web&&index===undefined&&!el('gallery').hidden){running=false;return}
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
  filmURL='';filmBlob=null
}
function changePhase(next){
  phase=next;document.body.dataset.phase=next
  boarding=null
  el('home').inert=next!=='home';el('live').hidden=next!=='live'
  if(next!=='result'&&next!=='switch')el('end').hidden=true
  if(next!=='live')el('meters').replaceChildren()
  if(panel.open)panel.close()
  el('brand').setAttribute('aria-label',ui.catalog)
  drawOnce=true;previous=performance.now()
}
// Between two scenes stands the picture of the next one, never a blank or a cut.
async function cover(name){
  const node=el('veil'),url=poster(name),photo=new Image()
  photo.src=url
  await Promise.race([photo.decode().catch(()=>{}),new Promise(go=>setTimeout(go,420))])
  return ()=>{clearTimeout(veilTimer);node.style.backgroundImage=`url("${url}")`;node.classList.add('on')}
}
const uncover=()=>{clearTimeout(veilTimer);veilTimer=setTimeout(()=>el('veil').classList.remove('on'),60)}
function clear(){
  resetMovie()
  el('app').classList.remove('breathing')
  duet=null
  camera.opened=false
  if(camera.source)camera.stop()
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
  const calm=web&&id==='ocean',gone=away(id)
  el('camera').hidden=gone;stay()
  // Keep the last game as Back's destination while previewing one that opens elsewhere.
  if(store&&!gone)history.replaceState(history.state,'','#'+id)
  document.title=item.name+' | SYNK EXPERIENCE'
  Array.from(el('rail').children).forEach(b=>b.setAttribute('aria-current',String(b.dataset.at===String(index))))
  const prior=world,still=el('app').classList.contains('boss-poster')
  world=null;game=null;grab.reset();pull.left=pull.right=0
  el('hint').hidden=true;el('play').disabled=early=false;write(el('waiting'),ui.opening)
  el('hero').style.opacity=0
  const show=await cover(id)
  if(token!==revision){prior?.destroy();return}
  if(prior||still||!el('app').dataset.work)show()
  if(prior||still)await new Promise(go=>setTimeout(go,290))
  prior?.destroy()
  if(token!==revision)return
  el('app').dataset.work=id
  // A friend's attack may have come along in the address: #harbor~letters~go
  const sent=id==='harbor'&&location.hash.split('~')[1]
  foe=sent?catalog[index][0].from(sent):null
  if(foe)foe.sent=true
  else if(sent)notice(ui.dareLost)
  // Climb positions the whole title over Mongle. Stage positions just
  // Bito's speech. Neither offset belongs to the next scene.
  speak(el('hero'),null);speak(el('todo'),null)
  write(el('title'),item.name);write(el('todo'),foe?ui.dared:gone&&item.away||item.todo);el('todo').className=id==='stage'?'bubble':''
  // The photo is already a link to Calm. The moving preview can arrive later.
  el('app').classList.toggle('sea-poster',calm)
  el('app').classList.toggle('boss-poster',gone&&!calm)
  canvas.setAttribute('aria-label',item.name+ui.canvasSuffix)
  sceneTime=0;drawOnce=true
  el('waiting').hidden=gone&&!bound
  if(gone)el('hero').style.opacity=''
  // The boss has no scene here. His picture stands until his own page opens.
  if(gone&&!calm)return uncover()
  let view
  try{
    const [Logic,make]=catalog[index]
    view=await make()
    await view.init()
    if(token!==revision){view.destroy();return}
    game=new Logic();world=view
    render(0)
    el('app').classList.remove('sea-poster')
    el('waiting').hidden=!bound
    el('hero').style.opacity='';el('hint').hidden=false
    uncover()
    if(early)setTimeout(()=>{
      if(token===revision&&early&&!document.hidden&&!panel.open)early()
    },360)
  }catch(e){
    view?.destroy()
    if(token!==revision)return
    world=null;game=null
    if(calm){uncover();return}
    console.error(e);showError(ui.loadError)
  }
}
// Preserve each tap target when a cover is delayed, offline or interrupted.
function coverPhoto(i,url='assets/'+works[i].id+'-s.webp'){
  const slot=document.createElement('span')
  slot.className='work-still'
  slot.setAttribute('aria-hidden','true')
  slot.dataset.number=String(i+1).padStart(2,'0')
  const photo=new Image()
  photo.alt='';photo.draggable=false
  photo.addEventListener('load',()=>slot.replaceWith(photo),{once:true})
  photo.addEventListener('error',()=>{
    setTimeout(()=>{if(slot.isConnected)photo.src=url},450)
  },{once:true})
  photo.src=url
  return slot
}
for(const [i,item] of works.entries()){
  const b=button('',()=>{
    if(away(item.id))return leave(item.id)
    if(i===index&&game)start()
    else choose(i)
  },'cover')
  b.dataset.at=i;b.setAttribute('aria-label',item.name)
  const label=document.createElement('span')
  label.textContent=item.name;b.append(coverPhoto(i),label)
  el('rail').append(b)
}
function home(){
  if(camera.source)camera.stop()
  choose(index)
}
el('brand').onclick=()=>{
  if(!el('gallery').hidden){if(outside)location.assign(outside);return}
  if(phase==='live')return pause()
  listWorks()
}
function listWorks(){
  if(camera.source)camera.stop()
  if(outside){
    sound.silence()
    return location.assign(outside)
  }
  if(!running)return location.hash==='#works'?location.reload():location.replace('#works')
  // A menu opened from a shared game has the same Back behavior as the first menu.
  if(history.state?.synkFromMenu)return history.back()
  history.pushState({synkFromGame:true},'','#works')
  openRoute()
}
// Five scenes share the screen. The one that is pointed at grows, and the one
// that is chosen opens until it is the screen. Then its live scene fades in.
function openWorks(){
  const box=el('gallery')
  const token=++revision
  stay()
  el('home').hidden=true
  canvas.inert=true
  el('brand').disabled=!outside
  box.replaceChildren(...works.map((item,i)=>{
    const b=button('',()=>enter(i,b),'strip'),name=document.createElement('b')
    name.textContent=item.name;b.setAttribute('aria-label',item.name)
    b.style.setProperty('--at',item.at||'50%')
    b.append(coverPhoto(i,poster(item.id)),name)
    return b
  }))
  box.className='';box.hidden=false
  el('app').classList.add('picking')
  let going=false
  async function enter(i,strip){
    if(going)return
    const out=away(works[i].id)
    going=true
    // A page of its own brings its own sound.
    if(!out)gesture()
    box.classList.add('going');strip.classList.add('chosen')
    await new Promise(go=>setTimeout(go,reduced.matches?0:640))
    if(token!==revision||box.hidden||!strip.isConnected)return
    if(out){going=false;return leave(works[i].id)}
    history.pushState({synkFromMenu:true},'','#'+works[i].id)
    openRoute()
  }
  box.onkeydown=e=>{
    const list=[...box.children],at=list.indexOf(document.activeElement),by={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key]
    if(by){e.preventDefault();list[(at+by+list.length)%list.length].focus()}
    if(e.key==='Escape'){
      e.preventDefault()
      if(outside)return location.replace(outside)
      if(history.state?.synkFromGame)return history.back()
    }
  }
}
function closeWorks(){
  if(el('gallery').hidden)return
  el('home').hidden=!running
  canvas.inert=false
  el('brand').disabled=false
  el('app').classList.remove('picking');el('gallery').hidden=true
}
el('pause').onclick=pause
el('play').onclick=()=>start()
// No menu before the game. The first touch on the thing itself is the first move.
function start(){
  if(phase!=='home'||panel.open||bound)return
  if(away(id))return leave(id)
  gesture()
  // A touch that came before the scene still counts: it starts the moment it can.
  if(!world){early=start;write(el('waiting'),ui.soon);return}
  early=false
  talk.load(id);enter()
}
// With a friend's attack in hand there is nothing to break first.
function enter(){
  if(!foe)return begin()
  game=foe;foe=null;result()
}
// The mirror starts the game by itself. Nobody walks back to the PC to confirm.
function startCamera(){
  if(phase!=='home'||panel.open||bound)return
  gesture()
  if(!world){early=startCamera;write(el('waiting'),ui.soon);return}
  early=false;talk.load(id)
  // A deliberate choice of touch or keys also starts play. Closing cancels.
  openCamera(enter,()=>camera.stop())
}
function begin(replay=false){
  if(!world)return
  gesture();resetMovie()
  el('app').classList.remove('breathing')
  if(!replay){
    game=new catalog[index][0]()
    // The best run so far flies along, a few meters away.
    if(id==='river')game.past=lastRun('river')
  }
  game.rest=0;hands.reset()
  duet=id==='climb'?new Duet():null
  if(replay&&!game.defend())return
  input.reset(id)
  camWasOn=camera.tracking
  // He already stands on the palm. Whoever pulled the arm has just thrown him.
  if(game.board&&phase==='home'){
    game.board(world.hand,!camWasOn)
    if(!camWasOn&&!grab.busy)input.armMemory[0]=.34
  }else grab.reset()
  usedMotion=id==='stage'&&camWasOn;repeatBody=camWasOn
  if(!camWasOn&&camera.source)camera.stop()
  sound.setScene(id);talk.reset();talk.load(id);changePhase('live')
  canvas.focus({preventScroll:true})
  controls(id,game,camWasOn)
  tick=clock(step)
  refresh()
  if(camWasOn&&camera.state!=='ready')lostSignal()
}
function pause(){
  if(phase!=='live'||camera.opened||!world)return
  if(duet?.frame){finishReplay();return}
  if(capture&&id==='river'){resetMovie();result();return}
  if(capture){resetMovie();actions();notice(ui.cancelled)}
  camera.awake(false);tick(0,true);sound.pause(true);input.reset(id);grab.reset()
  sheet(ui.paused,'',[
    [ui.resume,resume],[ui.restart,()=>repeat(false,pause)],
    [camera.state==='ready'?ui.motionSettings:ui.motion,()=>openCamera(resume)],[ui.catalog,listWorks]
  ],{look:'pause',dismiss:resume})
}
function resume(){
  if(camWasOn&&camera.state!=='ready')return lostSignal()
  gesture();input.reset(id);panel.close();sound.pause(false);camera.awake(camWasOn)
  canvas.focus({preventScroll:true});previous=performance.now()
}
function openCamera(back,cancel){
  if(phase==='live'){tick(0,true);if(capture){resetMovie();actions()}sound.pause(true)}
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
  camera.open(id,finish,finish,()=>{
    if(cancel)camWasOn=false
    panel.close();(cancel||pause)()
  })
}
// Out of the picture: time stops, the mirror says which way to step and the
// game goes on once the whole body is back.
function lostSignal(){
  if(phase==='live'&&camWasOn)openCamera(resume)
}
function cameraChanged(state){
  if(camera.opened)return
  if(phase==='live'&&camWasOn&&state!=='ready'&&!panel.open)lostSignal()
  if(phase==='switch'&&boarding&&state!=='ready'&&!panel.open)board()
  if(phase==='home'&&state==='blocked')notice(ui.disconnected)
}
el('camera').onclick=()=>{
  if(phase==='home')startCamera()
  else if(playing())openCamera(resume)
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(playing()&&!capture)pause()
    if(phase==='switch'&&boarding)holdBoat()
    if(camera.source){camera.stop();if(camera.opened)camera.update()}
    sound.silence()
  }
  previous=performance.now()
})
window.addEventListener('pagehide',()=>{resetMovie();camera.stop();sound.silence()})
window.addEventListener('pageshow',e=>{
  if(!e.persisted||!web)return
  returned()
  if(collectionHashes.includes(location.hash))return openRoute()
  if(away(id)&&!away(works[fromHash()].id))choose(fromHash(),{store:false})
})
window.addEventListener('hashchange',()=>{
  if(camera.source)camera.stop()
  if(!reroute())openRoute()
})
window.addEventListener('keydown',e=>{
  // Escape may already have resumed play in the dialog before it bubbles here.
  if(e.defaultPrevented||bound||panel.open||!el('gallery').hidden||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  if(phase==='home'){
    if(['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();choose(index+(e.code==='ArrowLeft'?-1:1))}
    if((['Space','Enter'].includes(e.code)||id==='climb'&&e.code==='KeyA')&&!e.target.closest('button,a')){e.preventDefault();start()}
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
  else if(Math.hypot(dx,dy)<18&&(!world?.touch||world.touch(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)))start()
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
    action(ui.encode(0),()=>{resetMovie();if(duet?.frame)finishReplay();else if(id==='river')result();else actions()})
    return
  }
  if(id!=='stage'||game.stage!=='show')return
  if(game.choosing)return action(ui.toStage,()=>{game.choose(false);actions()})
  // A finished film is what he wants next, so it comes first and lit.
  if(filmURL){action(ui.saveMovie,()=>saveMovie(ui.filename));list.lastElementChild?.classList.add('need')}
  action(ui.retake,pickDancer)
  if(!filmURL&&window.VideoEncoder&&readyFilm())action(ui.makeMovie,record)
  action(ui.catalog,listWorks)
}
let filmType,filmBlob
// Whoever reaches the end may want the film, so the browser is asked beforehand.
const readyFilm=()=>{setTimeout(()=>prepare(innerWidth<innerHeight,sound.enabled).catch(()=>{}),900);return true}
async function record(){
  if(!playing()||capture)return
  resetMovie();gesture()
  const handle=capture=new AbortController()
  let said='',stall
  // Where the film was asked for is where it is handed over.
  const wrap=text=>{if(duet)finishReplay(text);else if(id==='river')result(text);else{actions();if(text)notice(text)}}
  const failed=duet?ui.reelError:ui.encodeError
  const armTimeout=()=>{
    clearTimeout(stall)
    stall=setTimeout(()=>{
      if(capture!==handle)return
      if(document.hidden){armTimeout();return}
      endCapture();wrap(failed)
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
    filmType=type;filmBlob=blob;filmURL=URL.createObjectURL(blob)
    said=ui.ready
  }catch(e){
    if(capture===handle){console.warn(e);said=failed}
  }finally{
    clearTimeout(stall)
    if(capture===handle){endCapture();wrap(said)}
  }
}
// The ten line up, each in his own move. Touch the one to dance again.
function pickDancer(){game.choose();actions()}
function retake(i){
  const go=()=>{resetMovie();game.redo(i);hands.reset();controls(id,game,camWasOn);actions();resume();refresh()}
  if(usedMotion&&!camera.tracking)openCamera(go,resume)
  else go()
}
const leading=()=>id==='stage'&&playing()&&game.stage==='show'&&!capture
const person=e=>world.at?.(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)??-1
canvas.addEventListener('pointerdown',e=>{
  if(!leading())return
  if(!game.choosing)return game.reform()
  const i=person(e)
  if(i>=0)retake(i)
})
canvas.addEventListener('pointermove',e=>{if(leading()&&game.choosing&&e.pointerType==='mouse')game.aim=person(e)})
// The same with keys: space changes places, or arrows and space pick one of the ten.
function lead(){
  const hit=k=>Number(input.taps.has(k))
  if(!game.choosing){if(hit('Space'))game.reform();return}
  const d=hit('ArrowRight')-hit('ArrowLeft')
  if(d)game.aim=game.aim<0?(d>0?0:9):(game.aim+d+10)%10
  if(hit('Space')&&game.aim>=0)retake(game.aim)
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
// The end of a crossing goes into a film straight from the result.
function filmRun(){
  changePhase('live');input.reset();controls('',null,false)
  el('app').dataset.step='replay';record()
}
function finishReplay(status){
  if(!duet||phase!=='live'||el('app').dataset.step!=='replay')return
  if(capture)resetMovie()
  duet.frame=null
  controls('',null,false)
  el('app').dataset.step='win'
  result(typeof status==='string'?status:'')
}
// On a phone the share sheet is where a film is kept or sent on. Elsewhere it is a download.
async function saveMovie(name){
  if(!filmURL)return
  const file=new File([filmBlob],name+filmType,{type:filmBlob.type})
  if(touch()&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a')
  a.href=filmURL;a.download=file.name
  document.body.append(a);a.click();a.remove()
}
function repeat(replay=false,back=result){
  if(!repeatBody||camera.tracking)return begin(replay)
  const prior=camWasOn
  openCamera(()=>begin(replay),()=>{camWasOn=prior;back()})
}
const next=()=>{
  const i=(index+1)%works.length
  if(away(works[i].id))return leave(works[i].id)
  history.replaceState(history.state,'','#'+works[i].id)
  choose(i)
}
// A lost camera must never silently hand the boat over to touch controls.
function holdBoat(){
  boarding.elapsed=0
  write(boarding.count,'');write(el('remark'),ui.disconnected)
}
function board(){
  if(!boarding||camera.state==='ready')return begin(true)
  holdBoat()
  openCamera(()=>{
    if(!camWasOn)return begin(true)
    // The player is still standing back. Count down again from five.
    write(el('remark'),ui.revealInfo)
  },()=>camera.stop())
}
function result(status=''){
  const g=game,comma=n=>Math.round(n).toLocaleString('ko-KR')
  if(id==='harbor'&&g.stage==='switch'){
    sound.silence();sound.cue('reveal')
    changePhase('switch')
    ending({score:g.sent?ui.revealSent:ui.reveal,words:true,remark:ui.revealInfo,choices:[[ui.face,board]]})
    // A player standing back at the camera can board without touching the phone.
    if(camWasOn&&camera.tracking){
      const count=document.createElement('span')
      count.className='boarding';count.setAttribute('aria-hidden','true')
      el('after').firstElementChild.append(count)
      boarding={count,elapsed:0}
    }
    return
  }
  const won=g.stage==='win'
  let show
  if(id==='climb'){
    const time=g.finishedAt,{before,wins}=g.counted??=best('climb',+time.toFixed(1),true)
    show={score:time.toFixed(1),unit:ui.seconds,
      remark:status||(before===null?ui.climbFirst:wins?ui.climbBest(before):ui.climbAgain(before)),
      choices:[[ui.climbMore,()=>repeat()],[ui.replay,watchDuet]]}
    if(filmURL)show.choices.unshift([ui.saveMovie,()=>saveMovie(ui.reelFile)])
    else if(window.VideoEncoder&&readyFilm())show.choices.push([ui.makeReel,()=>{watchDuet();record()}])
  }else if(id==='river'){
    const fresh=!g.counted,{before,wins}=g.counted??=best('river',Math.round(g.score))
    if(fresh&&wins)keepRun('river',g.track)
    show={score:won?comma(g.score):Math.floor(g.z).toLocaleString('ko-KR'),unit:won?ui.points:'m',
      remark:status||(won?(before!==null&&!wins?ui.bestScore(before):ui.riverWin):repeatBody?ui.riverMotion:ui.riverAgain),
      choices:[[ui.flyAgain,()=>repeat()]]}
    if(filmURL)show.choices.unshift([ui.saveMovie,()=>saveMovie(ui.runFile)])
    else if(won&&window.VideoEncoder&&readyFilm())show.choices.push([ui.makeMovie,filmRun])
  }else if(g.stage==='empty'){
    show={score:ui.safe,words:true,remark:ui.noHits,choices:[[ui.raidAgain,()=>repeat()]]}
  }else{
    const old=g.takes>1?g.best:0
    show={score:won?comma(g.score):g.sent?ui.lostSent:ui.lostBoat,unit:won?ui.points:'',words:!won,
      remark:won?(old>g.score?ui.bestScore(old):g.sent?ui.survivedSent:ui.survived):ui.tryAgain,extra:faces(g.met,world.crew.sheet),
      choices:[[ui.retry,()=>repeat(true)],[ui.newAttack,()=>repeat()]]}
    if(g.sent&&won)show.choices.reverse()
  }
  show.choices.push([ui.nextWork,next])
  changePhase('result');sound.silence();sound.cue('stage',won?'win':'lost')
  if(camera.source)camera.stop()
  ending(show)
}
// A short knock in the hand that did it, on phones that can.
const knock={launch:18,key:10,star:22,save:16,summit:30,take:12,reform:10,break:26,crash:60,rescue:14,crew:22,burst:20,skip:9,fall:40}
const holding=code=>input.held.has(code)||[...input.pads.values()].includes(code)
function refresh(){
  el('app').dataset.step=game.stage
  if(playing())update(id,game,camWasOn,world,holding)
}
function step(dt){
  if(!playing())return
  if(id==='ocean'&&camWasOn&&!input.camera){
    // The sea keeps moving while the gesture and breathing clocks wait.
    game.drift=(game.drift||0)+dt
    return
  }
  if(duet?.frame){
    const old=duet.clip
    const before=duet.time
    if(!duet.step(dt))finishReplay()
    else if((old!==duet.clip||before<old.at)&&duet.time>=duet.clip.at)sound.cue(duet.clip.cue)
    return
  }
  const prev=game.stage,danger=duet&&game.endangered
  // Read before the tap that made it is cleared.
  const dancing=id==='stage'&&!input.camera&&game.stage!=='show'?hands.figure(k=>Number(holding(k)||input.taps.has(k)),dt):null
  if(leading())lead()
  const c=input.sample(dt,game,world)
  if(dancing){c.figure=dancing;c.keys=true;c.thumbs=hands.held.size>0}
  if(id==='climb'&&!camWasOn)grab.apply(c,game,c.giant,dt)
  game.step(dt,c)
  if(duet&&!danger&&game.endangered)sound.heartbeat(.9)
  if(id==='ocean'&&tide(game,dt,sound)==='rested')actions()
  duet?.record(game)
  talk[id]?.(game,world)
  for(const {type,value} of game.events){
    sound.cue(type,value);message(type,value,game,camWasOn)
    if(knock[type]&&!camWasOn&&touch()&&!reduced.matches)navigator.vibrate?.(knock[type])
    if(world.gift&&(type==='key'||type==='star'))pick(world.gift(type,game,value),world,type==='key'?game.round*2+1:value*2+2)
  }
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
  const home=phase==='home',after=phase==='result'||phase==='switch'
  const aspect=innerWidth/innerHeight
  // The last picture goes on behind the result.
  if(after)game.rest=(game.rest||0)+dt
  const time=home?sceneTime:game.t+(after?game.rest:0)+(game.drift||0)
  if(playing()||home||after||drawOnce){
    const frame=duet?.frame
    world.render(frame||game,{t:frame?frame.t:time,dt,aspect,home,replay:frame?duet.clip:null,x:input.x,y:input.y,reduced:reduced.matches,pull})
    renderer.render(world.scene,world.camera)
    if(rendererError)throw Error('shader')
    if(home)firstScreen()
    if(playing()&&!frame)refresh()
    drawOnce=false
  }
}
// The title stands with the friend who says it, the hint where the first pull goes.
function firstScreen(){
  if(world.speaker)speak(id==='stage'?el('todo'):el('title').parentElement,world.speaker,world)
  const hint=el('hint'),at=world.handle
  hint.hidden=!at||grab.busy||panel.open
  if(hint.hidden)return
  if(hint.dataset.for!==id){
    hint.dataset.for=id
    hint.innerHTML='<svg viewBox="0 0 24 24"><path d="m5 14 7-7 7 7"/></svg>'
    const how=document.createElement('span')
    how.className=touch()?'':'pad';how.textContent=touch()?works[index].pull||'':'A';hint.append(how)
  }
  const p=world.project(at.x,at.y,at.z||0)
  hint.style.left=(50+p.x*50).toFixed(2)+'%';hint.style.top=(50-p.y*50).toFixed(2)+'%'
}
// Pull his arm up far enough and the friend on it flies.
function firstPull(dt){
  for(const side of ['left','right']){
    const h=[...grab.held.values()].find(h=>h.part===side)
    pull[side]=approach(pull[side],h?(h.moved?clamp(h.hand):.14):0,15,dt)
  }
  if(pull.left>.45&&grab.busy)start()
}
function animate(now){
  if(!running)return
  requestAnimationFrame(animate)
  const dt=Math.max(0,Math.min(.18,(now-previous)/1000));previous=now
  if(document.hidden||!world||capture||(panel.open&&phase==='home'&&!drawOnce))return
  try{
    if(!panel.open){
      if(phase==='home'){sceneTime+=dt;if(id==='climb')firstPull(dt)}
      if(phase==='switch'&&boarding){
        const ready=camera.state==='ready'
        boarding.elapsed=ready?boarding.elapsed+dt:0
        write(boarding.count,ready?String(Math.ceil(5-boarding.elapsed)):'')
        if(boarding.elapsed>=5){begin(true);return}
      }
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
    if(panel.open||capture)return
    if(dt>1/37){slow+=dt;fast=0}else{slow=Math.max(0,slow-dt);fast=dt<1/54?fast+dt:0}
    if(slow>1.16&&performanceRatio>.64){
      performanceRatio=Math.max(.64,performanceRatio-.12);slow=0;resize()
    }else if(fast>9&&performanceRatio<.99){
      performanceRatio=Math.min(1,performanceRatio+.08);fast=0;resize()
    }
  }catch(e){console.error(e);camera.stop();sound.silence();showError(ui.interrupted)}
}
function fromHash(){
  const found=works.findIndex(w=>w.id===location.hash.slice(1).split('~')[0])
  return found<0?(web?1:0):found
}
function openRoute(){
  // A failed scene leaves its context unusable. A new URL can still open the collection.
  if(!running){if(web)location.reload();return}
  if(web?collectionHashes.includes(location.hash):location.hash==='#works'){
    if(index!==undefined){
      ++revision
      clear();changePhase('home');world?.destroy()
      world=game=id=index=undefined
      delete el('app').dataset.work
    }
    el('waiting').hidden=true;el('veil').classList.remove('on')
    document.title=ui.catalog+' | SYNK EXPERIENCE'
    return openWorks()
  }
  const opening=choose(fromHash(),{store:false}),token=revision
  opening.finally(()=>{if(token===revision)closeWorks()})
}
if(!reroute())openRoute()
