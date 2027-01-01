// 고래의 심장. 헤드셋은 진짜 방 위에, 휴대폰은 카메라 위에, PC는 거실 사진 위에 같은 고래를 부른다.
// 카메라 영상과 마이크 소리는 이 기기 밖으로 나가지 않고 남지도 않는다.
import * as T from './three.module.js'
import {words} from './words.mjs'
import {Sound} from './sound.mjs'
import {write} from './view/line.mjs'

const $=id=>document.getElementById(id),go=$('go'),line=$('line'),view=$('view'),q=new URLSearchParams(location.search);$('name').textContent=words.title
const touch=matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0
const quest=/OculusBrowser|Quest|VisionOS|Pico|VR/i.test(navigator.userAgent)
// 안드로이드 휴대폰도 WebXR을 열지만, 벽과 가구를 함께 읽지 못해 카메라 길로 보낸다. 그 답을 기다리지도 않는다
const xr=(quest||!touch)&&await navigator.xr?.isSessionSupported?.('immersive-ar').catch(()=>false)
const mode=xr?'headset':touch&&navigator.mediaDevices?.getUserMedia?'phone':'desk'
let fails=0;const kit=()=>{const p=import(`./view/${mode}.mjs${fails?'?'+fails:''}`);p.catch(()=>{});return p}
let part=kit()
if(mode==='desk'){ // 누를 것 없이 바로 거실이 열린다. 받는 동안에는 제목이 떠 있다
  const able=()=>{try{return !!document.createElement('canvas').getContext('webgl2')}catch{return false}}
  const sound=new Sound(),open=async()=>{      // 다시 받을 때도 한 번 연 소리 장치를 그대로 쓴다
    go.onclick=null;const slowly=setTimeout(()=>write(line,words.wait),1500)
    try{window.whale=await (await part).desk({canvas:$('view'),sound,fresh:q.has('new')});clearTimeout(slowly);go.classList.add('in');go.tabIndex=-1;go.blur()}
    catch(e){console.warn(e);clearTimeout(slowly);const can=able();write(line,can?words.failed:words.elsewhere);if(can)go.onclick=()=>{if(++fails>2){location.reload();return}line.replaceChildren();$('view').replaceWith($('view').cloneNode());part=kit();open()}}
  };await open()
}else{
  let renderer=null;try{renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:true,powerPreference:'high-performance'});renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.setClearColor(0,0)}catch(e){console.warn(e)}
  let next=new Sound(),busy=false,rested=-1,pressed=0,slowly=0
  // 소리 장치를 처음 여는 동안에는 화면이 멈춘다. 언제나 장치를 먼저 열고 나서 누르라고 말해, 그 말을 보고 누른 손길에 바로 대답한다
  const ready=()=>{if(!busy&&renderer)try{next.ready()}catch{/* 소리를 못 여는 기기 */}},invite=text=>{ready();write(line,text)}
  invite(renderer?words.open:words.elsewhere)
  const back=text=>{clearTimeout(slowly);busy=false;renderer.setAnimationLoop(null);renderer.xr.enabled=false;renderer.setRenderTarget(null);renderer.clear();go.classList.remove('in','aim');invite(text||words.open);rested=performance.now()}
  addEventListener('pointerdown',e=>{pressed=Math.min(e.timeStamp||1/0,performance.now());ready()},true)      // 화면이 멈춘 사이에 누른 것은 늦게 전해진다. 누른 그때로 적는다
  go.addEventListener('click',async e=>{
    if(busy||!renderer||e.detail&&pressed<rested)return   // 안내가 다시 뜨기 전에 누른 것이 새 시작이 되지 않게 한다
    if(fails>2){location.reload();return}
    busy=true;go.classList.add('in');const sound=next;next=new Sound()
    // 소리와 휴대폰의 움직임은 누른 그 순간에만 열어 준다. 아직 받는 것이 있어도 먼저 묻는다
    let tilt;if(mode==='phone'){sound.start();tilt=globalThis.DeviceOrientationEvent?.requestPermission?.().catch(()=>'denied')}
    slowly=setTimeout(()=>{write(line,words.wait);go.classList.replace('in','aim')},1200)      // 카메라를 허락하고 고래를 받는 동안 말없이 까만 화면으로 두지 않는다
    let made;try{made=await part.catch(()=>{fails++;return part=kit()})}catch(e){console.warn(e);sound.stop();back(words.failed);return}
    try{
      const now=await made[mode]({renderer,sound,tilt,video:$('cam'),say:$('say'),fresh:q.has('new'),onEnd:back});if(now){window.whale=now;clearTimeout(slowly);go.classList.add('in')}
    }catch(e){sound.stop();if(e?.name==='OnceMore'){back(words.again);return}console.warn(e);back(e?.name==='NotAllowedError'?mode==='phone'?words.camera:words.space:e?.name==='TiltDenied'?words.tilt:words.failed)}
  })
}
window.mode=mode;window.ready=true
