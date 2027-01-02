// 헤드셋이 없는 화면. 같은 체험이 손님 하나의 눈으로 처음부터 끝까지 흐른다. 고양이 위에서 끌면 그 손으로 쓰다듬는다.
import * as T from '../three.module.js'
import {along,clamp,mix,near,smooth} from '../logic/base.mjs'
import {Pilot} from '../logic/pilot.mjs'
import {Play} from '../play.mjs'
import {makeCat,SIZE} from './cat.mjs'
import {makeRoom} from './room.mjs'
import {makeHand} from './hand.mjs'
const HOME=[.30,0,-4.15]               // 사진 속 거실에서 고양이가 누운 자리
// 화면 전용. 거실의 실제 화소 비율과 털 굵기를 맞추고 XR이나 빗질용 렌더 타깃은 건드리지 않는다.
function display(gpu){
  let active
  // 가로와 세로를 한 번에 맞춘다. 같은 캔버스로 다시 시작하면 직전의 작은 버퍼가 남기도 한다.
  function fit(w,h){
    const gl=gpu.getContext?.()
    if(!gl?.drawingBufferStorage||gl.drawingBufferFormat!==gl.RGBA8||w<=0||h<=0)return false
    if(gl.drawingBufferWidth!==w||gl.drawingBufferHeight!==h)gl.drawingBufferStorage(gl.RGBA8,w,h)
    return gl.drawingBufferWidth===w&&gl.drawingBufferHeight===h
  }
  return {
    setPixelRatio(r){active=r},
    setSize(w,h){gpu.setDrawingBufferSize(w,h,active);fit(Math.floor(w*active),Math.floor(h*active));active=undefined},
    getPixelRatio(){return active??gpu.getPixelRatio()},
    render(scene,cam){gpu.render(scene,cam)},
    adapt(r){
      if(r===this.getPixelRatio())return
      if(fit(Math.floor(innerWidth*r),Math.floor(innerHeight*r))){
        const base=gpu.getPixelRatio()
        gpu.setViewport(0,0,innerWidth*r/base,innerHeight*r/base);active=r
      }else{gpu.setPixelRatio(r);active=undefined}
    }
  }
}
async function prepare(gpu,scene,cam,cat){
  // 첫 손길의 손과 소매까지 미리 올리되 이야기와 털의 상태는 진행하지 않는다.
  await Promise.all([gpu.compileAsync(scene,cam),gpu.compileAsync(cat.stage,cat.flat)])
  const target=new T.WebGLRenderTarget(1,1),was=gpu.getRenderTarget()
  try{
    gpu.setRenderTarget(target)
    for(const t of cat.tufts)t.mesh.geometry.instanceCount=0
    gpu.render(scene,cam)
  }finally{
    for(const t of cat.tufts)t.mesh.geometry.instanceCount=t.count
    gpu.setRenderTarget(was);target.dispose()
  }
}
export async function screen({renderer:gpu,sound,kind='screen',onEnd,opts={}}){
  const renderer=display(gpu),ready=makeCat(kind)
  const [cat,room,hand]=await Promise.all([ready,makeRoom(),ready.then(c=>makeHand({
    ...Object.fromEntries(['uKeyDir','uKey','uSky','uGround','uLamp'].map(k=>[k,c.u[k]])),uLampW:{value:new T.Vector3(-3.79,1.42,-1.05)}
  }))])
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,1,.04,40);room.group.position.set(-HOME[0],0,-HOME[2]);scene.add(room.group,cat.group,hand.group)
  cat.bakeGrain?.(gpu)
  await prepare(gpu,scene,cam,cat).catch(e=>console.warn(e))
  const pilot=new Pilot(),play=new Play({cat,sound,renderer:gpu,kind:'screen'}),look=new T.Vector3(),dirn=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Quaternion();if(opts.grey){cat.u.uGrey.value=1}
  let bend=0,toward=[0,0,-1],goal=null,show=0,palm=[.45,.75,2.6],normal=[0,1,0],ahead=[-.3,-.1,-1],t=0,scale=1;const drag={on:false,x:0,y:0,at:null,hit:null},slow={sum:0,n:0}
  let hair=1;const size=()=>{const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2)*scale);renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?66:mix(48,54,clamp((1.9-w/h)));cam.updateProjectionMatrix();pilot.tall=clamp((1.25-w/h)/.6)};size()
  const off=new AbortController(),on=(n,f)=>addEventListener(n,f,{signal:off.signal});on('resize',size)
  // 복구된 문맥에서 옛 무늬를 지우면 이미 사라진 그래픽 자원을 두 번 해제한다.
  gpu.domElement?.addEventListener('webglcontextlost',()=>{cat.grain?.dispose();cat.grain=null},{signal:off.signal})
  gpu.domElement?.addEventListener('webglcontextrestored',()=>{size();cat.bakeGrain?.(gpu)},{signal:off.signal})
  const ray=()=>dirn.set(drag.x/innerWidth*2-1,1-drag.y/innerHeight*2,.5).unproject(cam).sub(cam.position).normalize()
  on('pointerdown',e=>{drag.x=e.clientX;drag.y=e.clientY;drag.on=!!play.hit(cam.position,ray())});on('pointermove',e=>{drag.x=e.clientX;drag.y=e.clientY});on('pointerup',()=>drag.on=false);on('pointercancel',()=>drag.on=false)
  const api={play,pilot,cat,room,cam,scene,story:play.story,
    frame(dt){
      t+=dt;const s=play.story;pilot.step(dt,s);
      // 손이 닿을 만큼 몸을 기울인다. 멀리서 누르면 걸어가듯 다가간다
      const to=drag.on?goal:show>.01?palm:null;let over=0;if(to){const r=to.map((v,i)=>v-pilot.head[i]),l=Math.hypot(...r)||1;toward=toward.map((v,i)=>near(v,r[i]/l,6,dt));over=Math.max(0,l-.82)*(drag.on?1:show)}
      bend+=clamp(near(bend,over,3,dt)-bend,-1.1*dt,1.3*dt);pilot.head=pilot.head.map((v,i)=>v+toward[i]*bend);cam.position.fromArray(pilot.head);look.fromArray(pilot.look.map((v,i)=>drag.on?v:mix(v,palm[i],.38*show)));cam.lookAt(look);if(pilot.in>.01&&s.stage!=='dawn')cam.rotateZ(-.16*smooth(0,1,pilot.in));cam.updateMatrixWorld()
      // 손을 털 위에 얹는다: 길의 점을 살갗까지 밀어내고 손등을 바깥으로 돌린다
      const h=pilot.hand;let aim=null,lift=1,dir=null
      if(drag.on){const m=play.hit(cam.position,ray());if(m){aim=m.at;normal=m.normal;lift=0;dir=drag.at?m.at.map((v,i)=>v-drag.at[i]):null;drag.at=m.at}}else drag.at=null
      if(!aim&&h.show&&h.want){let p=[...h.want];for(let i=0;i<3;i++){const g=cat.shape.gap(p),n=cat.shape.normal(p);p=p.map((v,k)=>v-n[k]*(g-.004));normal=n}aim=p;lift=h.lift;dir=h.dir}
      const spot=drag.on&&aim?cat.group.localToWorld(look.fromArray(aim.map((v,i)=>v+normal[i]*.006))).toArray():null;if(spot)goal=spot;else if(!drag.on)goal=null
      const near1=aim&&(!spot||Math.hypot(...spot.map((v,i)=>v-cam.position.getComponent(i)))<1.02);show=near(show,near1?1:0,near1?5:2.6,dt)      // 팔이 닿지 않는 곳에는 손을 그리지 않는다
      const rest=new T.Vector3(.26,-.42,-.42).applyMatrix4(cam.matrixWorld).toArray()
      if(aim){const skin=cat.u.uAir.value.x*.02,to=cat.group.localToWorld(look.fromArray(aim.map((v,i)=>v+normal[i]*(.016+lift*.05)+(i===1?skin*smooth(.1,.4,v):0)))).toArray();const k=smooth(0,1,show);palm=to.map((v,i)=>mix(rest[i],v,k))}else palm=palm.map((v,i)=>near(v,rest[i],3.2,dt))
      // 손가락은 어깨에서 손으로 뻗은 쪽과 쓰다듬는 쪽의 사이를 향한다
      const shoulder=new T.Vector3(.20,-.24,.04).applyMatrix4(cam.matrixWorld).toArray(),arm=palm.map((v,i)=>v-shoulder[i]),al=Math.hypot(...arm)||1,want=arm.map((v,i)=>v/al+(dir?dir[i]*(drag.on?0:.35):0));ahead=ahead.map((v,i)=>near(v,want[i],6,dt))
      const elbow=shoulder.map((v,i)=>mix(v,palm[i],.12)-(i===1?.22:0));const n2=show>.5?normal:[0,1,0];api.n=(api.n||n2).map((v,i)=>near(v,n2[i],7,dt));hand.set(palm,api.n,ahead,elbow,-.02+.16*(1-show),[.10,.02,.03,.06,.10]);hand.group.visible=show>.02
      const on=spot||aim&&lift<.25&&show>.8,j=hand.joints,tip=[j[14*7]*.5+j[9*7]*.5,j[14*7+1]*.5+j[9*7+1]*.5,j[14*7+2]*.5+j[9*7+2]*.5]
      const pix=cam.fov*Math.PI/180/(innerHeight*renderer.getPixelRatio());play.frame(dt,{eye:cam.position,hands:on?[{id:'r',palm:spot||palm,tip:spot?null:tip}]:[],pix,time:t})
      room.set(s.dark,s.cover,cam.position);cam.getWorldDirection(dirn);sound?.place?.({chest:[0,.45,-.1],nose:[-.55,.35,.95],head:cam.position.toArray(),forward:dirn.toArray(),up:[0,1,0]})
      renderer.render(scene,cam);if(s.stage==='over'&&!api.done){api.done=true;onEnd?.()}
    },
    run(){let last=0,was=0,top=1,grew=0,cut=false;gpu.setAnimationLoop(now=>{
      // 그린 직후에 크기를 바꾸면 그 장면이 지워진다.
      renderer.adapt(Math.min(devicePixelRatio||1,2)*scale)
      const real=last?(now-last)/1000:1/60;last=now;api.frame(Math.min(real,.05));const alone=real>.2&&was<.1;was=real;if(alone)return;slow.sum+=real;       // 다른 탭에 다녀오거나 한 번 멈칫한 것은 느린 컴퓨터가 아니다
      if(++slow.n===(hair===1&&!api.hz||cut?12:45)){const hz=slow.n/slow.sum;slow.sum=slow.n=0;api.hz=hz;// 느린 컴퓨터에서는 가닥부터 덜고, 그래도 모자라면 화면을 줄인다
      const h=clamp(hz<45?hair*clamp(hz/58,.35,.9):hz>58.5&&hair<1?hair*1.04:hair,.10,1),k=hz<38&&cut?clamp(scale*clamp(Math.sqrt(hz/52),.6,.92),.55,1):hz>58.5&&hair===1?Math.min(top,scale*1.08):scale;if(k>scale)grew=scale;else if(k<scale&&grew){top=grew;grew=0}cut=h<hair||hair<=.11;if(h!==hair){hair=h;cat.thin(h)}scale=k}})},
    size,stop(){off.abort();gpu.setAnimationLoop(null);cat.dispose();scene.traverse(o=>{for(const m of [o.material].flat()){if(!m)continue;for(const v of [...Object.values(m),...Object.values(m.uniforms||{}).map(u=>u?.value)])if(v?.isTexture)v.dispose();m.dispose()}o.geometry?.dispose()})}
  };return api
}
