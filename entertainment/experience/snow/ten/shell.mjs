// What every mirror of ours shares: the door with its moving picture, the camera, the body
// finder, the clock of the pictures and the film to take home. `act` is the experience.
import {Gpu} from './gl.mjs'
import {Scout} from './scout.mjs'
import * as tape from './tape.mjs'

const el=id=>document.getElementById(id),here=path=>new URL(path,document.baseURI).href
// Milliseconds of the chip for one picture that are worth saving.
const BUSY=10
export const touch=matchMedia('(pointer:coarse)').matches,portrait=()=>innerHeight>innerWidth

// act: page, trouble   every word on the door and after it
//      file            what the film is called on the guest's disk
//      band            an Ear: wake, fetch, opened, running, stop, shut
//      load()          whatever else has to come down before the mirror opens
//      warm(gpu)       draws once, unseen, so that nothing is built while a guest waits
//      lost()          the graphics chip was taken away, and with it all that was brought there
//      make(gpu,w,h,size) one round, for a camera picture of this size
//      see(m,picture,detect,age) one camera picture. `age`: how long ago its light was real
//      paint(m,{t,dt}) draws the screen. Gives back true when the round is over
//      eases           whether `paint` minds m.ease: how much of the finest picture this chip can do
//      film(m)         {draw(t,dt), music, long} of the film to keep
export function mirror(act){
  const {page,trouble,band}=act,body=document.body,reel=el('film');let screen=el('mirror')
  const text={title:page.title,safe:page.safe,again:page.again,leave:page.leave}
  for(const id in text)el(id).textContent=text[id]
  const label=(id,words)=>{el(id).querySelector('span').textContent=words}
  label('open',page.open);label('save',page.save)
  band.fetch(here('./assets/')).catch(()=>{})
  // It is silent, and it goes on from where it was.
  let behind
  const teaser=()=>{
    const name='./assets/'+(portrait()?'teaser-tall':'teaser')
    if(behind!==name){reel.src=name+'.mp4';reel.poster=name+'.webp';reel.muted=true;behind=name}
    reel.play().catch(()=>{});reel.classList.add('on')
  }
  teaser()
  // The last picture of the round stays in the mirror until the film is there to be seen.
  const still=Object.assign(document.createElement('canvas'),{id:'still'});still.setAttribute('aria-hidden','true');screen.after(still)
  const stay=()=>{still.width=screen.width;still.height=screen.height;still.getContext('2d').drawImage(screen,0,0);still.classList.add('on')}

  let task,scout,gpu,outline,stamp=0,stream,video,scale=1,awake,take=0,made,maker
  // The picture on the screen changes only when the next one is ready to be seen.
  let lit=false,shown=false
  const m={at:'door',since:0,show:null,ease:1,go,leave,portrait,touch,get band(){return band}}
  function go(where){m.at=where;m.since=performance.now();body.dataset.at=where;el('leave').hidden=!['find','ready','play'].includes(where);el('end').hidden=where!=='end'}
  const idle=()=>{el('open').classList.remove('busy');label('open',page.open);el('again').textContent=page.again}
  // What to do now stands where the lines about the experience were, one sentence a line.
  const say=words=>{el('about').replaceChildren(...(words?words.match(/[^.!?]+[.!?]?/g):page.about).map(t=>Object.assign(document.createElement('span'),{textContent:t.trim()})))}
  say('')

  // The network and the graphics context are made once, while the guest is still
  // reading the title, and kept for the next round. The body is looked for in a worker, so
  // that the picture never waits for it. Where that cannot be, it is done here on the page.
  let readying
  const network=()=>readying??=(async()=>{
    const waking=scout||Scout.wake(document.baseURI,touch&&here('./assets/teaser-tall.webp'))
    try{await act.load?.();gpu??=new Gpu(screen);await act.warm(gpu);band.make()}catch(e){Promise.resolve(waking).then(s=>{scout=s});throw e}
    scout=await waking;if(!scout&&!task){
      const {FilesetResolver,PoseLandmarker}=await import(here('./vision.mjs')),wasm=await FilesetResolver.forVisionTasks(here('./wasm'))
      task=await PoseLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:here('./pose.task'),delegate:'GPU'},canvas:screen,runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minTrackingConfidence:.5,outputSegmentationMasks:true})
      // One blank picture wakes the chip.
      const blank=document.createElement('canvas');blank.width=blank.height=256;blank.getContext('2d').fillRect(0,0,256,256)
      task.detectForVideo(blank,stamp=Math.max(stamp+1,performance.now()),()=>{})
    }
    body.dataset.warm=scout?'beside':'here'
  })().catch(e=>{readying=null;throw e})
  // The chip can be taken away from a page: a laptop wakes up, a phone needs the room. All that
  // was on it is gone then, and the canvas is of no use any more. The next round gets a new one.
  function lost(){
    const next=screen.cloneNode();screen.replaceWith(next);screen=next
    scout?.worker.terminate();gpu=outline=readying=scout=task=null;drawn=[];asking=false;act.lost?.()
    if(maker||!['door','end'].includes(m.at))leave()
  }
  document.addEventListener('webglcontextlost',e=>{if(e.target===screen)lost()},true)
  function close(){
    stream?.getTracks().forEach(t=>t.stop());stream=null
    if(video){video.srcObject=null;video.remove();video=null}
    awake?.release?.().catch(()=>{});awake=null
  }
  function free(){m.show?.free();m.show=null}
  // Whatever goes on ends here: the camera, the song, the film in the making and every
  // memory of the guest. What was asked for and comes later finds that its turn is over.
  function stop(){maker?.abort();maker=null;band.stop();close();free();scout?.over();return ++take}
  // Back to the door, with a word about why, if there is one.
  function leave(why=''){stop();idle();go('door');teaser();say(why)}
  // The camera is ours from the moment it is allowed, so whatever ends this turn shuts it too.
  async function camera(turn){
    if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(Error(),{name:'NotFoundError'})
    const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:touch?960:720},frameRate:{ideal:30,max:30}}})
    if(turn===take)stream=s;else s.getTracks().forEach(t=>t.stop())
  }
  // From the door, or from the last picture straight into the next round.
  async function open(){
    if(m.at==='opening')return
    const again=m.at==='end',turn=stop();m.at='opening';say('')
    if(again){reel.pause();reel.classList.remove('on');el('save').hidden=true;el('again').textContent=page.waking}
    else{el('open').classList.add('busy');label('open',page.waking);teaser()}
    try{
      band.wake();await Promise.all([camera(turn),network(),band.opened()]);await band.running(()=>turn!==take);if(turn!==take)return
      const s=stream;video=document.createElement('video');video.muted=true;video.playsInline=true;video.className='source'
      Object.assign(video.style,{position:'fixed',width:'2px',height:'2px',opacity:0,pointerEvents:'none'});body.append(video);video.srcObject=s
      s.getVideoTracks()[0].addEventListener('ended',()=>{if(stream===s)leave()})
      await video.play();if(turn!==take)return
      navigator.wakeLock?.request('screen').then(l=>{if(stream===s)awake=l;else l.release().catch(()=>{})},()=>{})
      scale=m.ease=1;taken=0;lit=shown=false;m.at='find';m.since=performance.now();act.open?.(m);watch(turn);requestAnimationFrame(paint)
      setTimeout(()=>{if(turn===take&&!lit)leave(trouble.busy)},9000)
    }catch(e){
      if(turn!==take)return
      const why={NotAllowedError:'denied',SecurityError:'denied',NotFoundError:'missing',OverconstrainedError:'missing',NotReadableError:'busy',AbortError:'busy'}[e.name]||(e.message==='sound'?'sound':e.message==='webgl2'?'old':navigator.onLine===false||/fetch|load|import/i.test(e.message)?'net':'old')
      // Inside a chat or a photo app the camera often stays shut. One of them can hand us over.
      const inside=/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\//i.exec(navigator.userAgent)?.[0]
      console.error(e);leave(trouble[inside&&why!=='net'?'inside':why])
      if(/kakaotalk/i.test(inside)&&why!=='net')location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(location.href)
    }
  }

  // taken: when the light of the newest camera picture was real, until somebody has looked at it.
  let seen=-1,taken=0
  function watch(turn){
    const next=(now,meta)=>{
      if(turn!==take||!stream)return
      // The next one is asked for first. If something goes wrong with this one, the mirror goes on.
      again();if(video.readyState>=2&&video.currentTime!==seen){seen=video.currentTime;const t=performance.now();taken=meta?.captureTime?Math.max(t-300,meta.captureTime):t-70;pump()}
    },again=()=>video?.requestVideoFrameCallback?video.requestVideoFrameCallback(next):requestAnimationFrame(next)
    again()
  }
  function pump(){if(!taken||asking||!stream)return;const age=(performance.now()-taken)/1000;taken=0;look(age)}
  // The camera goes on while we look. One picture is held still, so that the outline and
  // the colours come from the same moment. Where a held picture forgets that the phone is
  // upright, the moving one is read as before.
  let holds=typeof VideoFrame==='function'
  function hold(){
    if(!holds)return null
    try{const f=new VideoFrame(video);if(f.displayWidth===video.videoWidth&&f.displayHeight===video.videoHeight&&!f.rotation&&!f.flip)return f;f.close()}catch{}
    holds=false;return null
  }
  let asking=false
  function look(age){
    if(scout)return ask(age,take).catch(e=>{console.error(e);scout?.worker.terminate();scout=readying=null;if(stream)leave(e.message==='lost'?'':trouble.old)}).finally(()=>{asking=false;pump()})
    const still=hold();try{see(still||video,age)}catch(e){if(!still)throw e;holds=false}finally{still?.close()}
  }
  // The round that belongs to a camera picture of this size, or nothing if it had to end.
  function round(){
    const w=video.videoWidth,h=video.videoHeight;if(!w)return null
    if(m.show&&(m.show.matte.w!==w||m.show.matte.h!==h)){if(m.at==='play'){leave();return null}free()}
    return m.show??=act.make(gpu,w,h,touch?'small':'large')
  }
  function see(picture,age){
    if(!round())return
    act.see(m,picture,(v,done)=>task.detectForVideo(v,stamp=Math.max(stamp+1,performance.now()),done),age);shown=true
  }
  // The picture is kept on the graphics chip, a copy goes to the worker, and only when the
  // body has been found do both appear together.
  async function ask(age,turn){
    asking=true;const since=performance.now()-age*1000,picture=hold()||await createImageBitmap(video)
    if(turn!==take||!round()){picture.close();return}
    const show=m.show;show.keep(picture);const {body:found,mask}=await scout.look(picture,turn)
    if(turn!==take||m.show!==show||!stream){mask?.close?.();return}
    if(mask){
      const plain=!!mask.data
      if(outline?.w!==mask.width||outline.h!==mask.height||outline.plain!==plain){if(outline)gpu.drop(outline);outline=Object.assign(gpu.texture(mask.width,mask.height,{own:true,format:plain?'R8':'RGBA8'}),{plain})}
      gpu.upload(outline,mask.data||mask);mask.close?.()
    }
    act.see(m,null,(_,done)=>done(mask?{landmarks:[found],segmentationMasks:[{getAsWebGLTexture:()=>outline.id}]}:{landmarks:[]}),(performance.now()-since)/1000);shown=true
  }
  let before=0,pace=16,drawn=[]
  function paint(now){
    if(!['find','ready','play'].includes(m.at)||!stream)return
    requestAnimationFrame(paint)
    // Sixty pictures a second are plenty for a camera that gives thirty.
    if(!shown||!m.show||now-before<14)return
    // Pictures may overlap on their way through the chip. On a busy computer each of them waits for its turn
    // most of the time, and to begin the next one only after that would show a third of them.
    // More than a few would queue up and make the mirror late.
    const {gl}=gpu;while(drawn.length&&gl.getSyncParameter(drawn[0],gl.SYNC_STATUS)===gl.SIGNALED)gl.deleteSync(drawn.shift())
    if(drawn.length>=(gpu.clock.ms>BUSY?2:3)){if(now-before<250)return;gl.deleteSync(drawn.shift())}
    const wide=Math.round(innerWidth*Math.min(devicePixelRatio,2)*scale),high=Math.round(innerHeight*Math.min(devicePixelRatio,2)*scale),fit=Math.min(1,Math.sqrt(2.3e6/(wide*high)))
    gpu.resize(Math.round(wide*fit),Math.round(high*fit))
    // Slower than the camera for a while: draw fewer points, keep the time.
    // What rushes past gets by with fewer points sooner than we ourselves do.
    // Where the chip is quick with us and only busy with other programs, that would blur the mirror for nothing.
    const gap=now-before;before=now;if(gap<400){pace=pace*.97+gap*.03;if(pace>38&&gpu.clock.ms>BUSY){if(act.eases&&m.ease>.36)m.ease*=.75;else if(scale>.65)scale-=.1;pace=24}}
    gpu.clock.begin();const over=act.paint(m,{t:now/1000,dt:Math.min(.1,gap/1000)});gpu.clock.end();drawn.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0));gl.flush()
    if(!lit){lit=true;go(m.at);still.classList.remove('on');setTimeout(()=>{idle();if(m.at!=='door'&&m.at!=='end'){reel.classList.remove('on');reel.pause()}},900)}
    if(over)finish()
  }
  async function finish(){
    stay();close();band.stop();idle();go('end');say('')
    el('save').hidden=false;el('save').setAttribute('aria-disabled','true');label('save',page.saving);el('save').style.setProperty('--done',0)
    const {signal}=maker=new AbortController(),over=()=>{if(signal.aborted)throw Error('over')}
    try{
      const upright=portrait(),how=await act.film(m,{mark:el('brand').querySelector('img'),portrait:upright});over()
      const r=await tape.make({gpu,band,portrait:upright,signal,progress:v=>el('save').style.setProperty('--done',v.toFixed(3)),live:()=>still.classList.remove('on'),...how});over()
      if(made)URL.revokeObjectURL(made.url);made={...r,url:URL.createObjectURL(r.blob)};behind=''
      reel.poster='';reel.src=made.url;reel.muted=false;reel.play().catch(()=>{reel.muted=true;reel.play().catch(()=>{})});reel.classList.add('on')
      label('save',page.save);el('save').setAttribute('aria-disabled','false')
    }catch(e){if(!signal.aborted){console.error(e);el('save').hidden=true}}
    if(!signal.aborted){maker=null;free()}
  }
  async function save(){
    if(!made||el('save').getAttribute('aria-disabled')==='true')return
    const file=new File([made.blob],act.file+'.'+made.type,{type:made.blob.type})
    if(touch&&navigator.canShare?.({files:[file]}))try{await navigator.share({files:[file],title:page.title});return}catch(e){if(e.name==='AbortError')return}
    const a=document.createElement('a');a.href=made.url;a.download=file.name;body.append(a);a.click();a.remove();label('save',page.saved);setTimeout(()=>label('save',page.save),2200)
  }
  el('open').onclick=el('again').onclick=()=>open();el('leave').onclick=()=>leave();el('save').onclick=save
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)return;if(['find','ready','play','opening'].includes(m.at))leave();if(touch&&!maker)band.shut()})
  addEventListener('keydown',e=>{if(e.key==='Escape'&&['find','ready','play'].includes(m.at))leave()})
  // The title comes first. A breath later the mirror gets itself ready behind it.
  setTimeout(()=>network().catch(()=>{}),450)
  return m
}
export const prepare=()=>tape.prepare(portrait()).catch(()=>{})
