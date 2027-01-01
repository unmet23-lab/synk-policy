// 헤드셋 본편. 진짜 방을 읽어 고래의 자리를 맞추고, 내 손과 목소리를 알아듣는다. 그림과 소리는 world.mjs가 맡는다.
import * as T from '../three.module.js'
import {words} from '../words.mjs'
import {clamp,mix} from '../logic/base.mjs'
import {insetOf,insideOf,roomFrom,stand,tidy} from '../logic/room.mjs'
import {Ear,openMic} from '../logic/ear.mjs'
import {Hands} from '../logic/hands.mjs'
import {fitter} from '../logic/fitter.mjs'
import {recall,remember} from './memory.mjs'
import {caption,hands as holes} from './stage.mjs'
import {scannedRoom} from './room.mjs'
import {ahead} from './whale.mjs'
import {makeWorld} from './world.mjs'

const rods=[['wrist','thumb-metacarpal',.02],['thumb-metacarpal','thumb-phalanx-proximal',.017],['thumb-phalanx-proximal','thumb-phalanx-distal',.013],['thumb-phalanx-distal','thumb-tip',.011]]
for(const f of ['index','middle','ring','pinky'])rods.push(['wrist',f+'-finger-metacarpal',.02],[f+'-finger-metacarpal',f+'-finger-phalanx-proximal',.016],[f+'-finger-phalanx-proximal',f+'-finger-phalanx-intermediate',.012],[f+'-finger-phalanx-intermediate',f+'-finger-phalanx-distal',.0105],[f+'-finger-phalanx-distal',f+'-finger-tip',.0095])
const shellNames=/^(floor|ceiling|wall|invisible wall|door|window|opening|global mesh|wall art|inner wall.*)$/i

/** 기기가 준 평면과 물건을 방으로 바꾼다. 좌표는 ref의 좌표고, 높이는 방의 마루에서 잰다. */
function readRoom(frame,ref,head,gaze){
  const planes=[],things=[],m=new T.Matrix4(),v=new T.Vector3()
  for(const p of frame.detectedPlanes||[]){
    const pose=frame.getPose(p.planeSpace,ref);if(!pose)continue
    m.fromArray(pose.transform.matrix);let y=0,top=-9;const pts=[]
    for(const q of p.polygon){v.set(q.x,q.y,q.z).applyMatrix4(m);pts.push([v.x,v.z]);y+=v.y/p.polygon.length;top=Math.max(top,v.y)}
    let label=(p.semanticLabel||'').toLowerCase()
    if(!label)label=p.orientation==='vertical'?'wall':Math.abs(y)<.25?'floor':y>1.9?'ceiling':'other'
    planes.push({label,points:pts,y,top,orientation:p.orientation})
  }
  const room=roomFrom({planes,head,gaze}),base=room.base||0
  const shape=tidy(room.floor),inner=(x,z)=>insetOf(shape,x,z)
  // 물건마다 오는 것은 상자뿐이라, 방 전체의 겉모양 스캔이 있으면 그쪽을 쓴다. 물금이 진짜 소파를 따라 돈다.
  const scans=[...(frame.detectedMeshes||[])],whole=scans.some(q=>/^(global mesh)?$/i.test(q.semanticLabel||''))
  let late=0   // 아직 자리를 못 읽은 가구
  for(const q of scans){
    if(whole&&!/^(global mesh)?$/i.test(q.semanticLabel||''))continue
    const label=(q.semanticLabel||'').toLowerCase(),all=label==='global mesh'||!label;if(!all&&shellNames.test(label))continue
    const pose=frame.getPose(q.meshSpace,ref);if(!pose){late++;continue}
    m.fromArray(pose.transform.matrix)
    if(!all){things.push({matrix:m.clone().premultiply(new T.Matrix4().makeTranslation(0,-base,0)),position:Array.from(q.vertices),index:Array.from(q.indices)});continue}
    // 방 전체를 한 덩어리로 줄 때는 벽과 마루에서 떨어진 면만 가구로 본다.
    const w=[],keep=[],solid=[];for(let i=0;i<q.vertices.length;i+=3){v.set(q.vertices[i],q.vertices[i+1],q.vertices[i+2]).applyMatrix4(m);w.push(v.x,v.y-base,v.z)}
    const deep=i=>w[i*3+1]>.05&&w[i*3+1]<room.height-.15&&inner(w[i*3],w[i*3+2])>.14
    for(let i=0;i<q.indices.length;i+=3){const [a,b,c]=[q.indices[i],q.indices[i+1],q.indices[i+2]];const n=deep(a)+deep(b)+deep(c);if(n)keep.push(a,b,c);if(n===3)solid.push(a,b,c)}
    if(solid.length)things.push({matrix:new T.Matrix4(),position:w,index:keep,solid,cut:true})
  }
  const boxes=things.map(t=>{const b=new T.Box3();for(let i=0;i<t.position.length;i+=3)b.expandByPoint(v.fromArray(t.position,i).applyMatrix4(t.matrix));return b.expandByScalar(.06)})
  const known=p=>{const x=p.points.reduce((s,q)=>s+q[0],0)/p.points.length,z=p.points.reduce((s,q)=>s+q[1],0)/p.points.length;return boxes.some(b=>b.containsPoint(v.set(x,p.y-base,z)))}
  if(!whole||!things.length)for(const p of planes)if(p.orientation==='horizontal'&&!/^(floor|ceiling)$/.test(p.label)&&p.y-base>.2&&p.points.length>2&&!known(p)){ // 윗면만 있는 가구는 마루까지 내린다
    const pos=[],idx=[],n=p.points.length;for(const y of [p.y-base,.0])for(const [x,z] of p.points)pos.push(x,y,z)
    for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,j,i+n,j,j+n,i+n);if(i>1)idx.push(0,i-1,i)}
    things.push({matrix:new T.Matrix4(),position:pos,index:idx})
  }
  return {...room,base,things,count:planes.length,missing:late+(frame.detectedPlanes?.size??planes.length)-planes.length}
}
/** 물 위로 솟은 가구가 선 자리. 고래가 책장이나 냉장고에 몸을 겹치지 않게 한다. [x, z, 반지름] */
function tallOf(things,low=.95,high=1.9){
  const cell=.4,sum=new Map(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3()
  for(const t of things){const list=t.solid||t.index,at=i=>list?list[i]:i,n=list?list.length:t.position.length/3
    for(let i=0;i<n;i+=3){[a,b,c].forEach((v,k)=>v.fromArray(t.position,at(i+k)*3).applyMatrix4(t.matrix));if(Math.max(a.y,b.y,c.y)<low)continue
      const area=p.subVectors(b,a).cross(c.clone().sub(a)).length()/2,m=Math.min(20,Math.ceil(Math.sqrt(area)/.18));
      for(let u=0;u<m;u++)for(let w=0;w<m-u;w++){const s=(u+.33)/m,k=(w+.33)/m,x=a.x+(b.x-a.x)*s+(c.x-a.x)*k,y=a.y+(b.y-a.y)*s+(c.y-a.y)*k,z=a.z+(b.z-a.z)*s+(c.z-a.z)*k;if(y<low||y>high)continue
        const id=Math.floor(x/cell)+','+Math.floor(z/cell),e=sum.get(id)||[0,0,0];e[0]+=x;e[1]+=z;e[2]++;sum.set(id,e);e.area=(e.area||0)+area*2/(m*(m+1))}}}
  return [...sum.values()].filter(e=>e.area>.03).sort((x,y)=>y.area-x.area).slice(0,28).map(e=>[e[0]/e[2],e[1]/e[2],.24])
}
ahead(4)
let asked=false
export async function headset({renderer,sound,fresh=false,onEnd}){
  // 방 안에서는 마이크를 여쭙는 창이 뜨지 않으니 들어가기 전에 먼저 여쭌다. 답하는 사이 누른 힘이 다하면 한 번 더 누르게 한다
  const media=navigator.mediaDevices?.getUserMedia,state=media?await (navigator.permissions?.query({name:'microphone'}).then(p=>p.state,()=>'prompt')??'prompt'):'denied';let ear_=state==='granted'
  if(state==='prompt'&&!asked){asked=true;const give=navigator.mediaDevices.getUserMedia({audio:true}).then(s=>{s.getTracks().forEach(t=>t.stop());return true}).catch(()=>false);ear_=await Promise.race([give,new Promise(f=>setTimeout(f,15000,false))]);if(navigator.userActivation&&!navigator.userActivation.isActive)throw Object.assign(Error('한 번 더'),{name:'OnceMore'})}
  const session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','plane-detection','mesh-detection']})
  sound.start()
  let over=false,world=null,mic=null;const fit=fitter(),release=()=>{over=true;mic?.stop();mic=null;fit.stop();sound.stop();world?.dispose()},done=()=>{if(over)return;release();onEnd?.()};session.addEventListener('end',done)
  try{
  renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');renderer.setClearColor(0,0)
  await renderer.xr.setSession(session);renderer.xr.setFoveation?.(.7)
  try{const r=session.supportedFrameRates;if(r?.length)await session.updateTargetFrameRate([...r].includes(72)?72:Math.max(...r))}catch{/* 기기가 정한 빠르기로 둔다 */}
  if(ear_)openMic(sound.ctx,{raw:true}).then(m=>{if(over)m.stop();else mic=m}).catch(e=>console.info('마이크 없이 논다',e.name))
  // 떨림은 소리와 함께 온다. wait는 소리가 스피커에서 나올 때까지의 틈(ms)이다
  const shake=(strength,ms)=>{if(!over)for(const s of session.inputSources){const g=s.gamepad,h=g?.hapticActuators?.[0]||g?.vibrationActuator;try{if(h?.pulse)h.pulse(clamp(strength),ms);else h?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:clamp(strength),weakMagnitude:0})}catch{/* 떨림이 없는 기기 */}}}
  const buzz=(strength,ms,wait=0)=>wait>8?setTimeout(()=>shake(strength,ms),wait):shake(strength,ms)
  const scanned=scannedRoom(),text=caption(),real=holes(),hear_=()=>!!mic&&!mic.deaf
  // 컨트롤러를 쥔 손으로는 손뼉을 칠 수 없다. 그때는 방아쇠로 하는 말을 보인다
  const grip=()=>{const s=[...session.inputSources];return s.some(i=>i.gripSpace&&!i.hand)&&!s.some(i=>i.hand)},say=id=>{const g=grip();text.say(!id?'':g&&words.pad[id]||!hear_()&&(g&&words.grip[id]||words.hand[id])||words.say[id]||'')}
  const made=await makeWorld({renderer,scanned,sound,say,keep:remember,buzz,memory:fresh?null:recall(),hands:true,anisotropy:4})
  if(over){made.dispose();return}
  world=made;world.scene.add(real.group,text.mesh);const play=world.play,hand=new Hands(),ear=new Ear({learn:true})
  const cam=new T.PerspectiveCamera(70,1,.05,90),head=new T.Vector3(0,1.5,0),fwd=new T.Vector3(0,0,-1),up=new T.Vector3(0,1,0),q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),mat=new T.Matrix4(),eyes=[],slow={sum:0,n:0,scale:1},hold=new Map()
  const raw=renderer.xr.getReferenceSpace(),offset=new T.Matrix4()
  let last=0,again=0,stamp=-1,room=null,tall=[],seat=null,next=null,busy=false,turned=0,idle=0,nights=0,was='lamp',scan=false,moved=false
  /** 정해진 자리를 무대로 삼는다. 이 장을 다 그린 뒤에 바꾸면 다음 장부터 새 좌표로 온다. */
  const sit=({room,at,yaw,place,floor})=>{
    const h=Math.sin(yaw/2),w=Math.cos(yaw/2);offset.compose(a.set(at[0],room.base,at[1]),q.set(0,h,0,w),b.set(1,1,1))
    renderer.xr.setReferenceSpace(raw.getOffsetReferenceSpace(new XRRigidTransform({x:at[0],y:room.base,z:at[1]},{x:0,y:h,z:0,w})))
    scanned.group.matrixAutoUpdate=false;scanned.group.matrix.compose(a.set(at[0],0,at[1]),q,b).invert();scanned.group.matrixWorldNeedsUpdate=true;world.settle({floor,height:room.height},place)
  }
  // 사람이 기기의 기준을 다시 잡아도 바다는 제자리에 남는다
  const reread=()=>{room=seat=next=null;moved=false}
  raw.addEventListener?.('reset',e=>{if(!e.transform||!seat){reread();return}offset.premultiply(mat.fromArray(e.transform.inverse.matrix)).decompose(a,q,b);renderer.xr.setReferenceSpace(raw.getOffsetReferenceSpace(new XRRigidTransform({x:a.x,y:a.y,z:a.z},{x:q.x,y:q.y,z:q.z,w:q.w})));if(/^(lamp|wait)$/.test(play.stage))reread();else moved=true})
  /** 불이 켜져 있는 동안 방을 읽고, 선 자리와 보는 벽이 바뀌면 고래의 자리를 다시 맞춘다. */
  const survey=(frame,now,dt)=>{
    const p=frame.getViewerPose(raw)?.transform;if(!p)return;const o=p.orientation;b.set(0,0,-1).applyQuaternion(q.set(o.x,o.y,o.z,o.w));const l=Math.hypot(b.x,b.z)||1,at=[p.position.x,p.position.z],gaze=[b.x/l,b.z/l],count=(frame.detectedPlanes?.size||0)+(frame.detectedMeshes?.size||0)
    if(!room||count!==stamp||room.missing>0&&now>again||!room.seen&&(Math.hypot(at[0]-room.at[0],at[1]-room.at[1])>.4||gaze[0]*room.gaze[0]+gaze[1]*room.gaze[1]<.8)){ // 자리를 아직 못 읽은 평면이나 가구가 있으면 다시 본다
      stamp=count;again=now+300;const r=readRoom(frame,raw,at,gaze);room=insideOf(tidy(r.floor),...at)?r:{...r,...roomFrom({head:at,gaze}),things:r.things}   // 스캔한 방 밖에 서 있으면 지금 선 자리에 기본 방을 세운다
      room.at=at;room.gaze=gaze;scanned.build(room);tall=tallOf(room.things)}
    const s=stand(room.floor,at,gaze),far=!seat||seat.room!==room||Math.hypot(at[0]-seat.at[0],at[1]-seat.at[1])>.35;turned=seat&&s.gate.n[0]*seat.gate.n[0]+s.gate.n[1]*seat.gate.n[1]<.92?turned+dt:0
    if((far||turned>(play.stage==='wait'?0:.6))&&!busy){busy=true;const mine={...s,room};fit.ask({floor:s.floor,height:room.height,eye:clamp(p.position.y-room.base,1.0,1.95),far:s.far,tall:tall.map(([x,z,r])=>[...s.to([x,z]),r])}).then(place=>{busy=false;if(mine.room===room&&!over){seat=mine;next={...mine,place}}})}
  }
  /** 첫 손뼉이 불을 끈다. 시작 단추는 없다. */
  const dim=()=>{if(play.stage!=='lamp'||!world.ready)return;play.off();nights++;hold.clear()}
  const clap=(power,at,{other=false,seen=true}={})=>{idle=0;if(play.stage==='lamp')dim();else world.hear({type:'clap',power,at,other,seen})}
  const mouth=()=>({x:head.x+fwd.x*.35,y:head.y-.18+fwd.y*.35,z:head.z+fwd.z*.35}),behind=()=>{const [x0,x1,z0,z1]=world.box,l=Math.hypot(fwd.x,fwd.z)||1;return {x:clamp(head.x-fwd.x/l*1.6,x0+.3,x1-.3),y:1.15,z:clamp(head.z-fwd.z/l*1.6,z0+.3,z1-.3)}}
  session.addEventListener('inputsourceschange',()=>{if(play.line)say(play.line)})       // 손과 컨트롤러를 바꿔 쥐면 떠 있던 말도 바뀐다
  // 손가락을 집거나 방아쇠를 짧게 당기면 손뼉이고, 마이크가 없을 때 길게 잡고 있으면 손의 높이로 부르는 노래다
  session.addEventListener('selectstart',e=>{idle=0;hold.set(e.inputSource.handedness,{t:last/1000,notes:[]})})
  session.addEventListener('selectend',e=>{const h=hold.get(e.inputSource.handedness);hold.delete(e.inputSource.handedness);if(!h)return;const long=last/1000-h.t;if(h.notes.length>3)world.hear({type:'voice',long:long-.35,notes:h.notes,at:h.at});else if(long<.8||play.stage==='lamp')clap(.75,h.at||mouth())})   // 노래가 되지 않은 누름은 조금 길어도 손뼉이다
  renderer.setAnimationLoop((now,frame)=>{
    if(!frame||over)return
    const ref=renderer.xr.getReferenceSpace(),pose=frame.getViewerPose(ref);if(!pose)return
    const seen=!session.visibilityState||session.visibilityState==='visible',real_=last?Math.min((now-last)/1000,.1):1/72,dt=seen?real_:0,t=now/1000;last=now   // 기기 창이 덮은 동안은 이야기도 쉰다
    mat.fromArray(pose.transform.matrix).decompose(head,q,a);fwd.set(0,0,-1).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q);head.y=clamp(head.y,.3,2.6)
    // 손: 진짜 손이 어둠을 뚫고 보이고, 물을 젓고, 살갗을 쓰다듬는다
    const palms={left:null,right:null};real.begin()
    for(const s of session.inputSources){
      let palm=null,tip=null
      if(s.hand&&frame.getJointPose){
        const get=n=>{const sp=s.hand.get(n),p=sp&&frame.getJointPose(sp,ref);return p&&p.transform.position},w=get('wrist'),i=get('index-finger-tip'),k=get('middle-finger-phalanx-proximal')||i
        if(w&&i){tip=[i.x,i.y,i.z];palm=[mix(w.x,k.x,.6),mix(w.y,k.y,.6),mix(w.z,k.z,.6)]
          for(const [m,n,r] of rods){const u=get(m),v=get(n);if(u&&v)real.rod(a.set(u.x,u.y,u.z),b.set(v.x,v.y,v.z),r)}
          const e=get('middle-finger-metacarpal')||i;a.set(w.x,w.y,w.z);b.set(w.x-(e.x-w.x),w.y-(e.y-w.y),w.z-(e.z-w.z)).sub(a).setLength(.2).add(a);real.rod(a,b,.034)}
      }else{const sp=s.gripSpace||s.targetRaySpace,p=sp&&frame.getPose(sp,ref);if(p){mat.fromArray(p.transform.matrix);a.set(0,0,-.06).applyMatrix4(mat);tip=palm=[a.x,a.y,a.z];real.rod(a.set(0,0,.05).applyMatrix4(mat),b.set(0,.0,-.05).applyMatrix4(mat),.032)}}
      if(!palm)continue;if(s.handedness in palms)palms[s.handedness]=palm
      for(const [id,p] of tip===palm?[['p',palm]]:[['p',palm],['t',tip]]){const v=hand.speed(s.handedness+id,p,dt),at=a.set(...p);if(world.wade(at,v,dt*.5)|(world.feel(at)?1:0))idle=0}
      const h=hold.get(s.handedness);if(h){h.at={x:tip[0],y:tip[1],z:tip[2]};const long=t-h.t;if(long>.35&&!hear_()&&play.stage!=='lamp'){const hz=clamp(230*2**((tip[1]-head.y+.38)*1.9),110,620);h.notes.push([long-.35,hz,.7]);sound.hand(hz);world.hear({type:'sing',hz,amp:.55,at:h.at})}}
    }
    real.end()
    const hit=hand.step(t,dt,palms.left,palms.right);if(hit&&seen)clap(hit.power,{x:hit.at[0],y:hit.at[1],z:hit.at[2]})
    if(mic&&seen){
      for(const e of ear.hear(mic.read(dt),mic.rate,t,dt,sound.own())){
        if(e.type==='clap'){const who=hand.whose(t);if(who)clap(e.power,who==='other'?behind():mouth(),{other:who==='other',seen:false})}
        else if(play.stage!=='lamp'){if(e.type!=='breath')idle=0;world.hear({at:mouth(),...e})}}}
    // 방에 들어와 아무것도 하지 않으면 불이 저절로 꺼진다
    if(play.stage==='lamp'){idle+=dt;if(!nights){if(idle>1.6&&world.ready)play.say('off');if(idle>22)dim()}else if(idle>50)session.end().catch(()=>{})}
    if(play.stage!==was){was=play.stage;idle=0;if(was==='lamp'&&moved)reread()}      // 이야기 도중에 기준이 바뀌었으면 불이 켜졌을 때 방을 새로 읽는다
    world.step(dt,{head,fwd,up});text.step(dt,head,fwd)
    // 느려지면 그리는 넓이를 줄여 빠르기를 지킨다
    slow.sum+=real_;if(++slow.n===72){const hz=72/slow.sum;slow.scale=clamp(slow.scale+(hz<66?-.1:hz>70.5?.03:0),.55,1);slow.sum=slow.n=0;api.hz=hz}
    if(slow.scale<.995)for(const v of pose.views)try{v.requestViewportScale?.(slow.scale)}catch{/* 못 줄이는 기기 */}
    const list=renderer.xr.getCamera().cameras.map((e,i)=>{const c=eyes[i]??=Object.assign(new T.PerspectiveCamera(),{matrixAutoUpdate:false});c.matrix.copy(e.matrix);c.updateMatrixWorld(true);c.projectionMatrix.copy(e.projectionMatrix);c.projectionMatrixInverse.copy(e.projectionMatrixInverse);return {camera:c,x:e.viewport.x,y:e.viewport.y,w:e.viewport.z,h:e.viewport.w}})
    world.ready||=world.warm();if(list.length)world.before(Math.min(dt,.05),list);renderer.render(world.scene,cam)
    // 불이 켜져 있거나 막 꺼진 사이에만 자리를 옮긴다
    if(play.stage==='lamp'||play.stage==='wait'){
      survey(frame,now,dt);if(next){sit(next);next=null}
      else if(play.stage==='wait'&&play.at>.65&&seat&&(!busy&&seat.room===room&&!turned||play.at>3.2))play.begin()
      if(!scan&&!stamp&&idle>1.5&&session.initiateRoomCapture){scan=true;session.initiateRoomCapture().catch(()=>{})}
    }
  })
  const api={session,world,hand,ear,dim,clap,get room(){return room},get seat(){return seat},get mic(){return mic},hz:0,scale:slow};return api
  }catch(e){if(over)return;release();session.end().catch(()=>{});throw e}
}
