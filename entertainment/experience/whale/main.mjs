// 고래의 심장. 헤드셋은 진짜 방 위에, 휴대폰은 카메라 위에 같은 바다를 연다. 카메라 영상은 이 기기 밖으로 나가지 않는다.
import * as T from './three.module.js'
import {words} from './words.mjs'
import {Sound} from './sound.mjs'

const $=id=>document.getElementById(id),go=$('go'),line=$('line');$('name').textContent=words.title
let renderer=null
try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:true,powerPreference:'high-performance'});renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.setClearColor(0,0)}catch(e){console.warn(e)}
const touch=matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0
const xr=await navigator.xr?.isSessionSupported?.('immersive-ar').catch(()=>false)
const quest=/OculusBrowser|Quest|VisionOS|Pico|VR/i.test(navigator.userAgent)
// 안드로이드 휴대폰도 WebXR을 열지만, 벽과 가구를 함께 읽지 못해 카메라 길로 보낸다.
const mode=!renderer?'none':xr&&(quest||!touch)?'headset':touch&&navigator.mediaDevices?.getUserMedia?'phone':'none'
line.textContent=mode==='headset'?words.headset:mode==='phone'?words.phone:words.elsewhere
let next=new Sound(),busy=false,fails=0,rested=-1,pressed=0
// 미리 받아 두어야 누른 그 순간에 권한을 물을 수 있다. 받다가 끊기면 다음에 누를 때 새로 받는다.
const fetchIt=()=>{const p=import(`./view/${mode}.mjs${fails?'?'+fails:''}`);p.catch(()=>{});return p}
let part=mode==='none'?null:fetchIt()
const back=(text)=>{busy=false;rested=performance.now();renderer.setAnimationLoop(null);renderer.xr.enabled=false;renderer.setRenderTarget(null);renderer.clear();go.classList.remove('in','aim');if(text)line.textContent=text}
addEventListener('pointerdown',()=>{pressed=performance.now();if(!busy&&mode!=='none')try{next.ready()}catch{/* 소리를 못 여는 기기 */}},true)
go.addEventListener('click',async e=>{
  if(busy||mode==='none'||e.detail&&pressed<rested)return   // 끝나는 순간의 누름이 새 시작이 되지 않게 한다
  if(fails>2){location.reload();return}
  busy=true;go.classList.add('in');const sound=next;next=new Sound()
  let kit;try{kit=await part.catch(()=>{fails++;return part=fetchIt()})}catch(e){console.warn(e);sound.stop();back(words.failed);return}
  try{
    const now=await kit[mode]({renderer,sound,go,line,video:$('cam'),onEnd:()=>back(words[mode])})
    if(now)window.whale=now
  }catch(e){console.warn(e);sound.stop();back(e?.name==='NotAllowedError'?mode==='phone'?words.camera:words.space:e?.name==='TiltDenied'?words.tilt:words.failed)}
})
window.mode=mode;window.ready=true
