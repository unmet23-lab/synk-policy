// SYNK Calm. 헤드셋은 진짜 방바닥에, 휴대폰은 카메라에 비친 바닥에 고양이를 눕힌다. 둘 다 아니면 같은 이야기가 화면에서 저절로 흐른다.
// 카메라 영상과 방의 모양, 손과 머리의 움직임은 이 기기 밖으로 나가지 않고 남기지도 않는다.
import * as T from './three.module.js'
import {ko,words} from './words.mjs'
import {Sound} from './sound.mjs'
const $=id=>document.getElementById(id),go=$('go'),line=$('line'),q=new URLSearchParams(location.search)
let renderer=null;try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:true,powerPreference:'high-performance'});renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.setClearColor(0,0);renderer.info.autoReset=true}catch(e){console.warn(e)}
const touch=matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0,xr=await navigator.xr?.isSessionSupported?.('immersive-ar').catch(()=>false),worn=/OculusBrowser|Quest|VisionOS|Pico|VR/i.test(navigator.userAgent)
// 안드로이드 휴대폰도 WebXR을 열지만 가슴에 얹으면 세션이 끊긴다. 휴대폰은 모두 카메라 길로 간다
if(words!==ko)document.documentElement.lang='en'
const mode=!renderer?'none':xr&&(worn||!touch)?'headset':touch&&navigator.mediaDevices?.getUserMedia&&q.get('see')!=='1'?'phone':'screen'
window.mode=mode;line.textContent=words[mode]||'';const say=t=>{line.textContent=t}
let sound=new Sound(),busy=false,app=null
if(mode==='screen'){
  // 보는 화면은 기다리지 않고 바로 흐르고, 누르면 소리가 붙는다
  const run=async()=>{const {screen}=await import('./view/screen.mjs');app=window.calm=await screen({renderer,sound,kind:touch?'phone':'screen',onEnd:()=>setTimeout(()=>{app.stop();run().catch(again)},2600)});app.run()}
  const again=e=>{console.warn(e);app?.stop();go.hidden=false;go.classList.remove('in');say(words.failed);addEventListener('pointerdown',()=>location.reload(),{once:true})}
  const wake=()=>{sound.start().then(()=>{removeEventListener('pointerdown',wake,true);removeEventListener('keydown',wake)}).catch(e=>console.warn(e))};addEventListener('pointerdown',wake,true);addEventListener('keydown',wake)
  go.hidden=true;document.addEventListener('visibilitychange',()=>sound.hold(document.hidden));await run().catch(again)
}else if(renderer){
  let part=import(`./view/${mode}.mjs`);part.catch(()=>{});import('./view/cat.mjs').then(m=>m.warm()).catch(()=>{})
  const tune=()=>{const mine=sound;if(mode==='phone')requestAnimationFrame(()=>setTimeout(()=>{if(mine===sound)mine.ready()}))};tune()       // 그사이 눌렀으면 그 소리는 이미 열렸다
  const back=text=>{busy=false;app=null;renderer.setAnimationLoop(null);renderer.xr.enabled=false;renderer.setRenderTarget(null);renderer.setClearColor(0,0);renderer.clear();go.classList.remove('in','aim');say(text||words[mode]);tune()}
  go.addEventListener('click',async()=>{
    if(busy)return;busy=true;go.classList.add('in');const now=sound;sound=new Sound()
    try{const kit=await part.catch(()=>part=import(`./view/${mode}.mjs?${performance.now()|0}`));app=window.calm=await kit[mode]({renderer,sound:now,go,say,video:$('cam'),onEnd:()=>back(),opts:{depth:q.get('depth')!=='0'}})}
    catch(e){console.warn(e);now.stop();back(e?.name==='NotAllowedError'?mode==='phone'?words.camera:words.space:e?.name==='TiltDenied'?words.tilt:words.failed)}
  })
}
if(!renderer)go.addEventListener('click',()=>location.reload())
window.ready=true
