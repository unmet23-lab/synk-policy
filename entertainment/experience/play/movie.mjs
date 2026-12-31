import { BAR, LOOP } from './logic/ensemble.mjs'

// The movie has its own clock. Rendering a frame slowly cannot change a beat.
// Only the rendered 3D scene and game sounds enter the file. No camera or microphone.
const FPS=30
const bitrate=6_500_000
const yieldFrame=()=>new Promise(next=>requestAnimationFrame(next))

async function soundtrack(sound,seconds,reel){
  if(!sound.enabled)return null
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
  return ctx.startRendering()
}

async function settings(lib,width,height,music){
  const pairs=[['avc','aac'],['vp9','opus'],['vp8','opus']]
  for(const [video,audio] of pairs){
    if(music&&!await lib.canEncodeAudio(audio,{numberOfChannels:2,sampleRate:48000,bitrate:160000}))continue
    if(await lib.canEncodeVideo(video,{width,height,bitrate}))return {video,audio}
  }
  return null
}

export async function movie({renderer,world,game,duet,sound,reduced,portrait,signal,progress}){
  const reel=duet?.timeline(FPS)
  if(duet&&!reel)throw Error('No recorded duet')
  const frames=reel?.frames.length??LOOP*3*FPS,seconds=frames/FPS
  const width=portrait?720:1280,height=portrait?1280:720
  const canvas=renderer.domElement
  const [lib,music]=await Promise.all([import('./mediabunny.mjs'),soundtrack(sound,seconds,reel)])
  const codecs=await settings(lib,width,height,music)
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
  const take=Object.assign(Object.create(Object.getPrototypeOf(game)),game)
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
      if(!recorded)take.t=BAR+i/FPS
      world.render(pose,{t:pose.t,dt:i||recorded?1/FPS:2,aspect,home:false,reduced,replay:recorded?.clip,film:true})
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
