// 손가락과 마우스. 톡 두드리면 손뼉, 고래 위를 문지르면 쓰다듬기, 물 위를 저으면 물결, 마이크가 없을 때 가만히 누르고 있으면 노래다.
// 손가락마다 따로 센다. 한 손가락으로 쓰다듬으면서 다른 손가락으로 두드려도 둘 다 알아듣는다.
import {clamp} from '../logic/base.mjs'

const STILL=12                       // 누른 데서 이만큼(화소) 벗어나기 전까지는 가만히 있는 것으로 본다
export function finger({world,sound,camera,deaf}){
  const play=world.play,all=new Map(),at=(x,y)=>[x/innerWidth*2-1,1-y/innerHeight*2];let knock=-9e3
  const skin=p=>/^(lamp|wait)$/.test(play.stage)?null:world.reach(camera,...p)
  return {
    /** 방금 화면을 두드렸는가. 유리를 치는 소리가 마이크에 손뼉으로 들려도 손가락 쪽 하나만 센다. */
    get tapped(){return performance.now()-knock<350},
    down(e){const t=knock=performance.now(),x=e.clientX,y=e.clientY,p=at(x,y);all.set(e.pointerId,{x,y,t,p,on:{x,y,t,h:p[1],far:0,notes:[]}})},      // on은 누른 자리와 때, 그 뒤로 벗어난 거리다
    /** 움직이는 손끝. 고래에 닿으면 쓰다듬고, 아니면 물을 젓는다. 닿은 것이 있으면 true. */
    move(e){
      const t=performance.now(),x=e.clientX,y=e.clientY,p=at(x,y),l=all.get(e.pointerId)||{x,y,t:t-16},d=Math.hypot(x-l.x,y-l.y),dt=clamp((t-l.t)/1000,.004,.1),on=l.on;all.set(e.pointerId,{x,y,t,p,on})
      if(on){on.far=Math.max(on.far,Math.hypot(x-on.x,y-on.y));if(on.notes.length)return true}
      if(d<.5)return false;const q=skin(p);if(q){world.feel(q);return true}
      const w=world.pick(camera,...p);return world.wade({x:w.x,y:play.level-.02,z:w.z},Math.min(1.6,d/innerHeight/dt*.6),dt)},
    up(e){
      const t=knock=performance.now(),f=all.get(e.pointerId),on=f?.on;all.delete(e.pointerId);if(!on)return;const long=(t-on.t)/1000,to=world.pick(camera,...f.p)
      if(on.notes.length>3)world.hear({type:'voice',long:long-.35,notes:on.notes,at:to});else if(on.far<STILL&&long<.5)world.hear({type:'clap',power:.8,at:to,seen:true})},
    cancel(e){all.delete(e.pointerId)},
    /** 한 장마다. 누르고 있는 동안의 일이다. 노래는 한 번에 한 손가락만 부른다. */
    step(){
      const now=performance.now(),held=[...all.values()].filter(f=>f.on),long=f=>(now-f.on.t)/1000,sings=held.find(f=>f.on.notes.length)||deaf()&&held.find(f=>f.on.far<STILL&&long(f)>.35)
      for(const f of held){
        if(f===sings){const hz=clamp(230*2**((f.p[1]-f.on.h)*1.3+.07*Math.sin(long(f)*2.4)),110,620);f.on.notes.push([long(f)-.35,hz,.7]);sound.hand(hz);world.hear({type:'sing',hz,amp:.55,at:world.pick(camera,...f.p)})}
        else if(long(f)>.2){const q=skin(f.p);if(q)world.feel(q)}}}
  }
}
