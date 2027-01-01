// 손님의 몸과 고양이와 소리를 잇는다. 헤드셋이든 휴대폰이든 흉내 낸 손님이든 머리와 손의 자리만 다르고 나머지는 같다.
import * as T from './three.module.js'
import {clamp,mix,near} from './logic/base.mjs'
import {Story} from './logic/story.mjs'
import {light} from './view/light.mjs'
import {SIZE} from './view/cat.mjs'
const REACH=.027                      // 손바닥 가운데가 살갗에서 이만큼이면 털에 닿은 것이다(모형 단위)
export const NOOK=[.02,.47]           // 머리와 허벅지 사이, 꼬리가 내주는 자리
const v=new T.Vector3(),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export class Play{
  constructor({cat,sound=null,renderer,kind='screen',pace=1,lap=true,buzz=null,story=new Story({pace,lap})}){
    Object.assign(this,{cat,sound,renderer,kind,buzz,story,was:new Map(),eyeWas:null,rush:0,seat:[...NOOK],load:new Map(),contacts:[],face:[0,0],free:1});cat.tail.around(this.seat);this.size=cat.size
  }
  /** eye: 머리(세계 좌표 Vector3), hands: [{id, palm:[x,y,z], tip:[x,y,z]|null}], pix: 화소 하나의 각, close: 걸어갈 수 없는 휴대폰에서 대신 쓰는 거리(미터) */
  frame(dt,{eye,hands=[],out=0,chest=0,close=null,pix=.0008,time=0}){
    const c=this.cat,s=this.story;if(!(dt>0)){this.was.clear();this.eyeWas=null;this.contacts=[];return s}   // 기기의 창이 위에 떠 있는 동안은 멈춘다
    c.group.updateMatrixWorld(true);if(!this.eyeWas)this.eyeWas=eye.clone()
    const e=c.toModel(eye,v).toArray(),step=eye.distanceTo(this.eyeWas);this.eyeWas.copy(eye);this.rush=near(this.rush,Math.min(3,step/Math.max(dt,.001)),7,dt)
    const list=[],strokes=[],presses=[],seen=new Set();this.contacts=[]
    if(s.here)for(const h of hands){
      let felt=null       // 손바닥이 떠 있어도 손끝으로 쓸면 쓰다듬는 것이다. 한 손은 한 번만 센다
      for(const [name,at,wide] of [['palm',h.palm,.044],['tip',h.tip,.026]]){
        if(!at)continue;const id=h.id+name;seen.add(id);const p=c.toModel(v.fromArray(at)).toArray(),gap=c.shape.gap(p),was=this.was.get(id),on=gap<(name==='palm'?REACH:.019)
        if(!on){this.was.delete(id);continue}
        const n=c.shape.normal(p),skin=p.map((x,i)=>x-n[i]*gap),d=was?sub(skin,was):[0,0,0],jump=Math.hypot(...d),move=jump<.25?jump*this.size:0,speed=move/Math.max(dt,.001)
        const to=c.shape.rest(skin),from=was&&jump<.25?c.shape.rest(was):to,torn=Math.hypot(...sub(to,from))>jump*1.6+.02;      // 돌아본 머리와 목의 이음매를 넘을 때는 잇지 않고 그 자리만 눕힌다
        strokes.push({from:torn?to:from,to,wide,weight:was&&jump<.25&&!torn?name==='palm'?.8:.5:.6});this.was.set(id,skin)
        if(!felt){const k=near(this.load.get(id)||0,1,8,dt),flat=name==='palm';this.load.set(id,k);presses.push({at:skin,normal:n,depth:(flat?clamp(REACH-gap,.004,.055):clamp(.019-gap,.003,.014))*k,wide:flat?.075:.035});felt={on:true,move,speed};this.contacts.push({id:h.id,at:skin,normal:n,speed,gap})}
        else if(move>felt.move){felt.move=move;felt.speed=speed}       // 손바닥은 얹은 채 손끝만 움직여도 쓰다듬는 것이다
      }
      list.push(felt||{on:false,move:0,speed:0})
    }
    for(const id of [...this.was.keys()])if(!seen.has(id))this.was.delete(id)      // 사라졌다 돌아온 손은 새로 댄 손이다
    for(const id of [...this.load.keys()])if(!seen.has(id)||!this.was.has(id)){const k=near(this.load.get(id),0,6,dt);if(k<.02)this.load.delete(id);else this.load.set(id,k)}
    const gap=c.shape.gap(e,false),far=close??Math.max(0,gap)*this.size
    s.step(dt,{gap:s.here?far:3,hands:list,rush:this.rush,out,chest});if(s.lean>.05&&gap<.09){const n=c.shape.normal(e),k=s.lean;presses.unshift({at:e.map((x,i)=>x-n[i]*gap),normal:n,depth:.030*k,wide:.13})}
    // 꼬리는 손님이 앉은 자리를 따라 돈다
    if(s.wrap<.04){const want=s.stage==='wrap'||s.lean>.3?[clamp(e[0],-.20,.16),clamp(e[2],.42,Math.max(.42,Math.min(.66,c.tail.front-.40)))]:NOOK;const d=Math.hypot(want[0]-this.seat[0],want[1]-this.seat[1]);if(d>.004){this.seat=this.seat.map((x,i)=>near(x,want[i],2.5,dt));c.tail.around(this.seat)}}
    const at=c.meta.head.at,look=Math.atan2(e[0]-at[0],e[2]-at[2]-.03)-.241,pitch=Math.atan2(e[1]-at[1]-.055,Math.hypot(e[0]-at[0],e[2]-at[2]))-.17      // 머리에서 손님까지의 방향에서 이미 향한 만큼을 뺀다
    // 고개는 손님을 천천히 따라 돈다. 머리 바로 뒤에서는 왼쪽과 오른쪽이 갈리므로 보던 쪽에 머문다
    const yaw=Math.abs(look)<2.3?clamp(look,-.45,.90):this.yaw??.90;this.yaw=yaw;this.face=this.face.map((x,i)=>near(x,i?yaw:clamp(-pitch*.8,-.22,.14),3,dt))
    const bow=k=>[this.face[0]*k+.012*s.sigh,this.face[1]*k,-.11*k];let free=1
    if(s.nod>0){ // 얼굴을 기댄 손님이 있으면 닿기 전까지만 들고 돌린다
      let edge=0;for(let i=0;i<=8;i++){c.turn(bow(s.nod*i/8),s.nod*i/8,s.sigh);const g=c.shape.gap(e,false);if(!i)edge=Math.min(.022,g);else if(g<edge){free=(i-1)/8;break}}}
    this.free=near(this.free,free,free<this.free?10:2,dt);const nod=s.nod*this.free
    c.pose({breath:s.breath,sigh:s.sigh,time:time||s.t,lift:s.lift,wrap:s.wrap,sway:s.sway,rise:nod,nod:bow(nod),ears:s.ears,lid:s.lid,look:v.fromArray(e)})
    c.press(presses);if(s.here)c.comb(this.renderer,strokes,dt);const puff=s.phase%1>.42?Math.sin((s.phase%1-.42)/.58*Math.PI):0;c.u.uGust.value.set(-.255,.15,.37,puff*.34)      // 날숨마다 콧김이 코앞의 꼬리털을 흔든다
    light(c.u,this.kind==='screen'?'screen':'real',s.dark,s.cover)
    c.group.visible=s.here>0||s.print>0;for(const m of [c.skin,c.tube])m.visible=s.here>0;c.u.uFur.value=c.u.uGrey.value?0:s.here;c.floor.material.uniforms.uHere.value=s.here;c.floor.material.uniforms.uWarm.value=s.here||s.lap===false?0:s.print*(this.kind==='screen'?1:.6)
    c.sort(eye,pix)
    if(this.sound){const stroke=this.contacts.reduce((m,k)=>Math.max(m,Math.min(1,k.speed/.8)),0);this.sound.frame(s,{stroke,gap:far,dt});for(const ev of s.events)this.sound.event(ev,s)}
    this.buzz?.(s,this.contacts,dt);this.gap=far;return s
  }
  /** 화면을 짚은 자리의 털. 광선이 겉면과 만나는 점을 모형 좌표로 준다 */
  hit(from,dir,most=6){const c=this.cat,a=c.toModel(v.copy(from)).toArray(),b=c.toModel(v.copy(from).add(dir)).toArray(),d=sub(b,a),l=Math.hypot(...d);let t=.02;for(let i=0;i<70;i++){const p=a.map((x,k)=>x+d[k]/l*t),g=c.shape.gap(p);if(g<.003)return {at:p,normal:c.shape.normal(p),far:t*this.size};t+=Math.max(.003,g*.85);if(t*this.size>most)break}return null}
  toWorld(p){return this.cat.group.localToWorld(v.fromArray(p)).toArray()}
}
