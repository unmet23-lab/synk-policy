import { BAR, LOOP, highlights } from './logic/ensemble.web.mjs'
import { STEP } from './logic/base.web.mjs'
import { again } from './logic/river.web.mjs'

// The movie has its own clock. Rendering a frame slowly cannot change a beat.
// Only the rendered 3D scene and game sounds enter the file. No camera or microphone.
const FPS=30
const bitrate=6_500_000
const yieldFrame=()=>new Promise(next=>requestAnimationFrame(next))

// A crossing is told from its end: the last bridges, the leap and the city.
const TAIL=2.6
function crossing(run){
  const start=Math.max(0,run.t+TAIL-15),film=again(run),g=film.g
  let now=start
  const wind=()=>{while(g.t+g.rest<now-1e-6)if(['run','flight'].includes(g.stage))film.step();else g.rest+=STEP}
  g.rest=0;wind();g.events.length=0
  return {g,start,seconds:run.t+TAIL-start,next(){now+=1/FPS;wind()}}
}
// The game's own sounds, each put into the file at the moment it fell.
async function crossingSound(sound,run){
  const film=crossing(run),end=film.seconds,ctx=new OfflineAudioContext(2,Math.round(48000*end),48000)
  await Promise.all(['dusk','tide','skim','slosh','spring','bell','break'].map(key=>sound.loads.get(key)))
  const out=ctx.createGain(),desk=Object.assign(Object.create(Object.getPrototypeOf(sound)),{ctx,master:out,buffers:sound.buffers,nodes:new Set(),enabled:true,paused:false,id:'river'})
  out.gain.setValueAtTime(.9,end-.9);out.gain.linearRampToValueAtTime(0,end);out.connect(ctx.destination)
  const tune=desk.effect('dusk',.38,1,0,true,film.start),water=desk.effect('tide',.36,1.18,0,true)
  for(let i=1;i<end*FPS;i++){
    film.next();desk.when=i/FPS
    for(const {type,value} of film.g.events){
      desk.cue(type,value)
      if(type==='stage'&&value==='flight'){tune?.gain.gain.setTargetAtTime(.56,desk.when,.3);water?.gain.gain.setTargetAtTime(.05,desk.when,.5)}
    }
    film.g.events.length=0
  }
  return ctx.startRendering()
}

async function soundtrack(sound,seconds,reel,run){
  if(!sound.enabled)return null
  if(run)return crossingSound(sound,run)
  const ctx=new OfflineAudioContext(2,Math.round(48000*seconds),48000)
  if(reel){
    await Promise.all(['spring','bell','silk'].map(key=>sound.loads.get(key)))
    if(sound.buffers.has('silk')){
      const tune=ctx.createBufferSource(),bed=ctx.createGain()
      tune.buffer=sound.buffers.get('silk')
      bed.gain.value=.48
      bed.gain.setValueAtTime(.48,Math.max(0,seconds-.8))
      bed.gain.linearRampToValueAtTime(0,seconds)
      tune.connect(bed);bed.connect(ctx.destination);tune.start(0)
    }
    const play=(name,t,gain,rate)=>{
      const buffer=sound.buffers.get(name)
      if(!buffer)return
      const node=ctx.createBufferSource(),level=ctx.createGain()
      node.buffer=buffer;node.playbackRate.value=rate;level.gain.value=gain
      node.connect(level);level.connect(ctx.destination);node.start(t)
    }
    for(const {type,at} of reel.cues){
      play('spring',at,.53,type==='pop'?.55:type==='summit'?.58:.71)
      if(type!=='pop')play('bell',at+.035,.47,type==='save'?1.69:type==='summit'?1.23:1.08+at*.039)
    }
    return ctx.startRendering()
  }
  await sound.loads.get('beat')
  const beat=sound.buffers.get('beat')
  if(!beat)throw Error('stage music unavailable')
  const track=ctx.createBufferSource(),volume=ctx.createGain()
  track.buffer=beat;track.loop=true
  track.loopEnd=Math.min(24,beat.duration)
  track.connect(volume);volume.connect(ctx.destination)
  volume.gain.value=.56
  volume.gain.setValueAtTime(.56,seconds-.24)
  volume.gain.linearRampToValueAtTime(0,seconds)
  track.start(0,BAR)
  // The people in the hall: there all along, loud at the start and at the last pose.
  await sound.loads.get('crowd')
  const people=sound.buffers.get('crowd')
  if(people){
    const play=(at,from,long,gain,loop)=>{
      const node=ctx.createBufferSource(),level=ctx.createGain();node.buffer=people;level.gain.value=gain
      if(loop){node.loop=true;node.loopStart=.1;node.loopEnd=8.1}
      node.connect(level);level.connect(ctx.destination);level.gain.setValueAtTime(gain,Math.max(0,seconds-.24));level.gain.linearRampToValueAtTime(0,seconds)
      loop?node.start(at,from):node.start(at,from,long)
    }
    play(0,.1,0,.17,true);play(0,8.8,5,.42);play(seconds-LOOP+3.32,8.8,5,.6)
  }
  return ctx.startRendering()
}

const frame=portrait=>portrait?[720,1280]:[1280,720]
async function settings(lib,width,height,music){
  const pairs=[['avc','aac'],['vp9','opus'],['vp8','opus']]
  for(const [video,audio] of pairs){
    if(music&&!await lib.canEncodeAudio(audio,{numberOfChannels:2,sampleRate:48000,bitrate:160000}))continue
    if(await lib.canEncodeVideo(video,{width,height,bitrate}))return {video,audio}
  }
  return null
}

// A browser takes a second or two to say what it can write. It is asked while the
// result is still being read, so a film starts the moment somebody wants one.
const asked=new Map()
export function prepare(portrait,music){
  const key=portrait+' '+music
  if(!asked.has(key))asked.set(key,import('./mediabunny.mjs').then(async lib=>({lib,codecs:await settings(lib,...frame(portrait),music)}))
    .catch(e=>{asked.delete(key);throw e}))
  return asked.get(key)
}

export async function movie({renderer,world,game,duet,sound,reduced,portrait,signal,progress}){
  const reel=duet?.timeline(FPS),run=game.log&&crossing(game)
  if(duet&&!reel)throw Error('No recorded duet')
  const frames=reel?.frames.length??Math.round((run?run.seconds:LOOP*3)*FPS),seconds=frames/FPS
  const [width,height]=frame(portrait)
  const canvas=renderer.domElement
  const [{lib,codecs},music]=await Promise.all([prepare(portrait,sound.enabled),soundtrack(sound,seconds,reel,run&&game)])
  signal.throwIfAborted()
  if(!codecs)throw Error('No supported encoder')
  const mp4=codecs.video==='avc'
  const output=new lib.Output({
    format:mp4?new lib.Mp4OutputFormat():new lib.WebMOutputFormat(),
    target:new lib.BufferTarget()
  })
  renderer.setPixelRatio(1)
  renderer.setSize(width,height,false)
  const video=new lib.CanvasSource(canvas,{codec:codecs.video,bitrate,keyFrameInterval:2})
  output.addVideoTrack(video,{frameRate:FPS})
  const audio=music?new lib.AudioBufferSource({codec:codecs.audio,bitrate:160000}):null
  if(audio)output.addAudioTrack(audio)
  const take=run?run.g:Object.assign(Object.create(Object.getPrototypeOf(game)),game)
  if(!duet&&!run)Object.assign(take,{acts:highlights,origin:BAR,opens:0,swap:null,choosing:false,ended:-1})
  const aspect=width/height
  try{
    await output.start()
    signal.throwIfAborted()
    if(audio){await audio.add(music);audio.close()}
    let last=performance.now()
    for(let i=0;i<frames;i++){
      signal.throwIfAborted()
      const recorded=reel?.frames[i]
      const pose=recorded?.frame??take
      if(run){if(i)run.next()}
      else if(!recorded)take.t=BAR+i/FPS
      world.render(pose,{t:pose.t+(run?take.rest:0),dt:i||recorded?1/FPS:run?0:2,aspect,home:false,reduced,replay:recorded?.clip,film:true})
      renderer.render(world.scene,world.camera)
      await video.add(i/FPS,1/FPS)
      if(performance.now()-last>36){
        progress(Math.floor((i+1)*100/frames))
        await yieldFrame()
        last=performance.now()
      }
    }
    video.close()
    await output.finalize()
    signal.throwIfAborted()
    return {blob:new Blob([output.target.buffer],{type:mp4?'video/mp4':'video/webm'}),type:mp4?'mp4':'webm'}
  }catch(e){
    if(output.state!=='finalized')await output.cancel().catch(()=>{})
    throw e
  }
}
