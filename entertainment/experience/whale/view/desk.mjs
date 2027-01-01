// PC에서 보는 쪽. 거실 사진 한 장에 같은 이야기를 얹는다.
// 손대지 않으면 손뼉과 노래까지 저절로 흘러가고, 한 번 누르면 소리와 마이크를 켜고 처음부터 내가 논다.
import * as T from '../three.module.js'
import {words} from '../words.mjs'
import {write} from './line.mjs'
import {Guest} from '../logic/play.mjs'
import {Fit} from '../logic/fit.mjs'
import {Ear,openMic} from '../logic/ear.mjs'
import {recall,remember} from './memory.mjs'
import {finger} from './finger.mjs'
import {livingRoom} from './photo.mjs'
import {ahead} from './whale.mjs'
import {makeWorld} from './world.mjs'

/** 내장 그래픽은 경계를 다듬는 데 그리는 시간의 절반을 쓴다. 그 힘을 또렷한 화면에 준다. */
let weak;const small=()=>weak??=(()=>{try{const g=document.createElement('canvas').getContext('webgl2'),i=g.getExtension('WEBGL_debug_renderer_info'),n=String(g.getParameter(i?i.UNMASKED_RENDERER_WEBGL:g.RENDERER));g.getExtension('WEBGL_lose_context')?.loseContext();return /Intel|Mali|Adreno|Radeon\(TM\) Graphics/i.test(n)}catch{return false}})()
export async function desk({canvas,sound,fresh=false}){
  const $=id=>document.getElementById(id),line=$('say'),tag=$('lamp'),dot=$('mic'),body=document.body,ear=new Ear()
  const top=small()?1680:2560,full=()=>Math.min(small()?1:devicePixelRatio||1,top/innerWidth),fit=new Fit(full()),size=()=>[Math.max(320,Math.round(innerWidth*fit.scale)),Math.max(320,Math.round(innerHeight*fit.scale))]
  const r=new T.WebGLRenderer({canvas,antialias:!small(),powerPreference:'high-performance'});r.getContext().getExtension('OES_texture_float_linear');r.outputColorSpace=T.LinearSRGBColorSpace;r.setPixelRatio(1);r.setClearColor(0,0)
  let mic=null,night=0,guest=null,to=0,shown='',idle=0,last=performance.now(),was='lamp';const deaf=()=>!mic||mic.deaf
  const put=t=>{if(shown===t)return;shown=t;clearTimeout(to);line.classList.remove('on');if(t)to=setTimeout(()=>{write(line,t);line.classList.add('on')},line.textContent&&line.textContent!==t?450:60)}
  const say=id=>{if(guest){put(words.join);return}put(!id?'':words.touch[id]||deaf()&&(words.tap[id]||words.press[id])||words.say[id]||'')}
  ahead(8)      // 거실과 나란히 받는다
  const home=await livingRoom(new URL('../room/',import.meta.url),r);try{sound.ready()}catch{/* 소리를 못 여는 기기 */}      // 소리 장치를 처음 여는 동안에는 화면이 멈춘다. 제목만 떠 있을 때 열어 두어, 거실이 보이자마자 눌러도 바로 불이 꺼진다
  const world=await makeWorld({renderer:r,photo:home.photo,sound,say,keep:remember,memory:fresh?null:recall(),hands:true,anisotropy:8,fine:!small()}),play=world.play,camera=home.camera,tip=finger({world,sound,camera,deaf})
  const lay=()=>{const [w,h]=size();r.setSize(w,h,false);home.fit(w/h);const p=new T.Vector3(home.place.lamp.x,home.place.lamp.y,home.place.lamp.z).project(camera);tag.style.transform=`translate(${Math.max(14,(p.x*.5+.5)*innerWidth+innerWidth*.032)}px,${(-p.y*.5+.5)*innerHeight-innerHeight*.045}px)`}
  world.settle(home.room,home.place);lay();tag.textContent=words.lamp;body.classList.add('desk','day')
  addEventListener('resize',()=>{fit.reset(full());lay()})
  const dark=()=>{tag.classList.remove('on');body.classList.remove('day');put('')}
  /** 손님 없이 흐른다. 소리도 마이크도 켜지 않고, 기억도 남기지 않는다. */
  const alone=()=>{guest=new Guest(play);play.show=true;sound.rest();play.off();dark();setTimeout(()=>{if(guest){play.begin();put(words.join)}},550)}
  async function start(){
    if(guest){guest=null;world.reset()}
    if(play.stage!=='lamp')return
    play.show=false;play.off();dark();body.style.cursor='none';const ready=sound.start(),mine=++night,wait=ms=>new Promise(f=>setTimeout(f,ms))
    // 마이크를 여쭙는 창에 답이 없으면 그냥 시작하고, 나중에 허락하면 그때부터 듣는다
    await Promise.race([openMic(sound.ctx).then(m=>{if(mine!==night||play.stage==='lamp'){m.stop();return}mic=m;dot.classList.add('on')}).catch(e=>console.info('마이크 없이 논다',e.name)),wait(9000)])
    await Promise.race([sound.loaded||ready,wait(2500)]);play.begin()
  }
  addEventListener('pointerdown',e=>{idle=0;if(play.stage==='lamp'||guest)start();else tip.down(e)})
  addEventListener('pointermove',e=>{if(guest||play.stage==='lamp')return;idle=0;tip.move(e)})      // 고래 위를 지나면 쓰다듬고, 물 위를 저으면 물결이 따라온다
  addEventListener('pointerup',e=>tip.up(e));addEventListener('pointercancel',e=>tip.cancel(e))
  addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||!/^(Space|Enter|NumpadEnter)$/.test(e.code))return;if(play.stage==='lamp'||guest)start();else if(e.code==='Space')world.hear({type:'clap',power:.8,seen:true})})      // 초점을 옮기는 키로는 시작하지 않는다
  document.addEventListener('visibilitychange',()=>{if(sound.ctx)document.hidden?sound.ctx.suspend():sound.ctx.resume()})
  navigator.permissions?.query({name:'microphone'}).then(p=>{if(p.state==='denied'&&play.stage==='lamp')put(words.deaf)}).catch(()=>{})   // 마이크를 막아 둔 창에서는 어디서 열면 되는지 먼저 알린다
  const invite=ms=>setTimeout(()=>{if(play.stage==='lamp')tag.classList.add('on')},ms),api={world,sound,ear,start,alone,fit,get mic(){return mic},get guest(){return guest},hz:0}
  function frame(now){
    const dt=Math.min(.15,(now-last)/1000);last=now;api.hz+=((dt?1/dt:0)-api.hz)*.05
    tip.step();if(mic&&!document.hidden)for(const e of ear.hear(mic.read(dt),mic.rate,now/1000,dt,sound.own()))if(e.type!=='clap'||!tip.tapped)world.hear(e)
    if(guest)for(const e of guest.step(dt))world.hear(e)
    for(let s=dt;s>1e-4;s-=.05)world.step(Math.min(.05,s))                              // 그림이 더뎌도 고래의 시간은 제때 흐른다
    if(play.stage!==was){was=play.stage;if(was==='lamp'){const seen=!!guest;guest=null;idle=seen?-3:-34;body.classList.add('day');night++;mic?.stop();mic=null;dot.classList.remove('on');body.style.cursor='';if(seen)put('');invite(seen?1200:5200);if(!seen)setTimeout(()=>{if(play.stage==='lamp')put(words.headset)},9000)}}   // 불이 켜지면 귀도 닫는다. 그 뒤에 허락한 마이크도 열지 않는다
    if(play.stage==='lamp'&&!document.hidden&&world.ready&&(idle+=dt)>6)alone()
    home.look(world.nod*.56);const [w,h]=[r.domElement.width,r.domElement.height];world.ready||=world.warm();world.before(Math.min(.05,dt),[{camera,x:0,y:0,w,h}]);r.render(world.scene,camera)
    if(dt>0&&fit.tick(dt,innerWidth))lay();requestAnimationFrame(frame)
  }
  requestAnimationFrame(t=>{last=t;frame(t);canvas.classList.add('on');invite(1300)});return api
}
