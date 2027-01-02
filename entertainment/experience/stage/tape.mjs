// Pictures and a song become one film file, on this device and nowhere else.
export const FPS=30
const bitrate=7_000_000
export const size=portrait=>portrait?[720,1280]:[1280,720]
let asked
const kinds=[['avc','aac'],['vp9','opus'],['vp8','opus']]
// The encoder in the graphics card of a busy computer now and then takes a picture that is not finished yet, and it
// stays in the film with large black squares. The one in software never does, and it is done in half the time.
// A phone has its own, and no other.
export function prepare(portrait){
  const [width,height]=size(portrait),ways=navigator.userAgentData?.mobile===false?['prefer-software','no-preference']:['no-preference']
  return asked??=import(new URL('./mediabunny.mjs',document.baseURI).href).then(async lib=>{
    for(const [video,audio] of kinds)if(await lib.canEncodeAudio(audio,{numberOfChannels:2,sampleRate:48000,bitrate:160000}))for(const hardwareAcceleration of ways)
      if(await lib.canEncodeVideo(video,{width,height,bitrate,hardwareAcceleration}))return {lib,video,audio,hardwareAcceleration}
    throw Error('encoder')
  }).catch(e=>{asked=null;throw e})
}
// draw(t,dt): paints the picture of second `t` on the screen, `dt` after the one before.
// music: the whole song of the film. band: whose loudspeaker plays when it has to be shown.
// live(): from now on the film is played on the screen.
export async function make(how){
  const kit=await prepare(how.portrait).catch(()=>null);still(how.signal)
  return kit?bake(how,kit):record(how)
}
// Somebody else may need the screen by now. Then nothing more is drawn on it.
const still=signal=>{if(signal?.aborted)throw Error('over')}
// Where the quick way is missing, the film is shown once, out loud, and kept as it plays.
async function record({gpu,draw,long,music,band,portrait,signal,progress,live}){
  const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(t=>window.MediaRecorder?.isTypeSupported(t)),canvas=gpu.canvas,c=band.ctx
  if(!type||!canvas.captureStream)throw Error('encoder')
  gpu.resize(...size(portrait));draw(0,0);live?.()
  const node=c.createBufferSource(),ear=c.createMediaStreamDestination(),stream=canvas.captureStream(FPS),parts=[];node.buffer=music;node.connect(ear);node.connect(band.out);stream.addTrack(ear.stream.getAudioTracks()[0])
  const tape=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:bitrate}),done=new Promise((yes,no)=>{tape.onstop=yes;tape.onerror=e=>no(e.error||Error('recorder'))})
  tape.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
  try{
    tape.start();const from=c.currentTime+.06;node.start(from);let last=0
    await new Promise((yes,no)=>{const step=()=>{
      if(signal?.aborted)return no(Error('over'));const t=c.currentTime-from;if(t>=long)return yes()
      if(t-last>=.9/FPS){draw(t,t-last);last=t;progress?.(t/long)}
      requestAnimationFrame(step)
    };step()})
    tape.stop();await done;return {blob:new Blob(parts,{type:type.split(';')[0]}),type:type.includes('mp4')?'mp4':'webm'}
  }finally{try{node.stop()}catch{}if(tape.state!=='inactive')tape.stop();stream.getTracks().forEach(t=>t.stop())}
}
async function bake({gpu,draw,long,music,portrait,signal,progress},{lib,video,audio,hardwareAcceleration}){
  const mp4=video==='avc',canvas=gpu.canvas
  const file=new lib.Output({format:mp4?new lib.Mp4OutputFormat():new lib.WebMOutputFormat(),target:new lib.BufferTarget()})
  gpu.resize(...size(portrait))
  const picture=new lib.CanvasSource(canvas,{codec:video,bitrate,keyFrameInterval:2,hardwareAcceleration}),track=new lib.AudioBufferSource({codec:audio,bitrate:160000})
  file.addVideoTrack(picture,{frameRate:FPS});file.addAudioTrack(track)
  const n=Math.round(long*FPS)
  try{
    await file.start();await track.add(music);track.close();let last=performance.now()
    for(let i=0;i<n;i++){
      still(signal);const t=i/FPS;draw(t,i?1/FPS:0);await picture.add(t,1/FPS)
      if(performance.now()-last>40){progress?.((i+1)/n);await new Promise(r=>setTimeout(r));last=performance.now()}
    }
    picture.close();await file.finalize();still(signal)
    return {blob:new Blob([file.target.buffer],{type:mp4?'video/mp4':'video/webm'}),type:mp4?'mp4':'webm'}
  }catch(e){if(file.state!=='finalized')await file.cancel().catch(()=>{});throw e}
}
