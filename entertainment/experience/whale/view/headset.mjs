// 헤드셋 본편. 진짜 방을 읽고, 손과 몸을 보고, 진행 값대로 무대를 움직인다.
import * as T from '../three.module.js'
import {clamp,near,smooth} from '../logic/base.mjs'
import {insetOf,insideOf,roomFrom,tidy} from '../logic/room.mjs'
import {Story,times} from '../logic/story.mjs'
import {drawNet,water} from './water.mjs'
import {handHoles,makeStage} from './stage.mjs'
import {scannedRoom} from './room.mjs'

const rods=[['wrist','thumb-metacarpal',.02],['thumb-metacarpal','thumb-phalanx-proximal',.017],['thumb-phalanx-proximal','thumb-phalanx-distal',.013],['thumb-phalanx-distal','thumb-tip',.011]]
for(const f of ['index','middle','ring','pinky'])rods.push(['wrist',f+'-finger-metacarpal',.02],[f+'-finger-metacarpal',f+'-finger-phalanx-proximal',.016],[f+'-finger-phalanx-proximal',f+'-finger-phalanx-intermediate',.012],[f+'-finger-phalanx-intermediate',f+'-finger-phalanx-distal',.0105],[f+'-finger-phalanx-distal',f+'-finger-tip',.0095])
const shellNames=/^(floor|ceiling|wall|invisible wall|door|window|opening|global mesh|wall art|inner wall.*)$/i

/** 기기가 준 평면과 물건을 세계 좌표의 방으로 바꾼다. */
export function readRoom(frame,ref,head,gaze){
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
    const w=[],keep=[];for(let i=0;i<q.vertices.length;i+=3){v.set(q.vertices[i],q.vertices[i+1],q.vertices[i+2]).applyMatrix4(m);w.push(v.x,v.y-base,v.z)}
    const deep=i=>w[i*3+1]>.05&&w[i*3+1]<room.height-.15&&inner(w[i*3],w[i*3+2])>.14
    for(let i=0;i<q.indices.length;i+=3){const [a,b,c]=[q.indices[i],q.indices[i+1],q.indices[i+2]];if(deep(a)&&deep(b)&&deep(c))keep.push(a,b,c)}
    if(keep.length)things.push({matrix:new T.Matrix4(),position:w,index:keep})
  }
  const boxes=things.map(t=>{const b=new T.Box3();for(let i=0;i<t.position.length;i+=3)b.expandByPoint(v.fromArray(t.position,i).applyMatrix4(t.matrix));return b.expandByScalar(.06)})
  const known=p=>{const x=p.points.reduce((s,q)=>s+q[0],0)/p.points.length,z=p.points.reduce((s,q)=>s+q[1],0)/p.points.length;return boxes.some(b=>b.containsPoint(v.set(x,p.y-base,z)))}
  if(!whole||!things.length)for(const p of planes)if(p.orientation==='horizontal'&&!/^(floor|ceiling)$/.test(p.label)&&p.y-base>.2&&p.points.length>2&&!known(p)){ // 윗면만 있는 가구는 마루까지 내린다
    const pos=[],idx=[],n=p.points.length;for(const y of [p.y-base,.0])for(const [x,z] of p.points)pos.push(x,y,z)
    for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,j,i+n,j,j+n,i+n);if(i>1)idx.push(0,i-1,i)}
    things.push({matrix:new T.Matrix4(),position:pos,index:idx})
  }
  return {...room,things,count:planes.length,missing:late+(frame.detectedPlanes?.size??planes.length)-planes.length}
}
export async function headset({renderer,sound,onEnd}){
  const xr=navigator.xr
  // 눌린 그 순간에 열어야 한다. 무대는 물이 차기 전까지 뒤에서 온다.
  const session=await xr.requestSession('immersive-ar',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','plane-detection','mesh-detection']})
  sound.start()
  let over=false,stage=null;const done=()=>{if(over)return;over=true;sound.stop();stage?.dispose();onEnd?.()};session.addEventListener('end',done)
  try{
  renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');renderer.setClearColor(0,0)
  await renderer.xr.setSession(session);renderer.xr.setFoveation?.(.7)
  try{const r=session.supportedFrameRates;if(r?.length)await session.updateTargetFrameRate([...r].includes(72)?72:Math.max(...r))}catch{/* 기기가 정한 빠르기로 둔다 */}
  const scanned=scannedRoom(),made=await makeStage({scanned,anisotropy:4}),hands=handHoles()
  if(over){made.dispose();return}
  stage=made;stage.scene.add(hands.group)
  const cam=new T.PerspectiveCamera(70,1,.05,90),story=new Story(),head=new T.Vector3(0,1.5,0),was=new T.Vector3(),fwd=new T.Vector3(0,0,-1),up=new T.Vector3(0,1,0)
  const q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),tip=new T.Vector3(),hit=new T.Vector3(),pt=new T.Vector3(),mat=new T.Matrix4()
  let last=0,again=0,room=null,found=false,set=false,speed=0,anchor=[0,0],handWas=new Map(),asked=false,eyes=[],stamp=0,settle=times.film-1,box=[-2,2,-2,2]
  const slow={sum:0,n:0,scale:1}
  // 기기가 말하는 바닥과 스캔한 바닥이 다르면 스캔한 쪽을 0으로 삼는다. 물높이는 늘 진짜 마루에서 잰다.
  const raw=renderer.xr.getReferenceSpace();let floorY=0
  const place=(frame)=>{
    let ref=renderer.xr.getReferenceSpace()
    const l=Math.hypot(fwd.x,fwd.z)||1,gaze=[fwd.x/l,fwd.z/l]
    // 스캔한 방 밖에 서 있으면 지금 선 자리에 기본 방을 세운다
    const read=()=>{const at=[head.x,head.z],r=readRoom(frame,ref,at,gaze);return insideOf(tidy(r.floor),...at)?r:{...r,...roomFrom({head:at,gaze}),things:r.things}}
    room=read()
    if(Math.abs(room.base||0)>.008&&!room.moved){floorY+=room.base;const shift=room.base;renderer.xr.setReferenceSpace(raw.getOffsetReferenceSpace(new XRRigidTransform({x:0,y:floorY,z:0})));head.y-=shift;ref=renderer.xr.getReferenceSpace();room=read()}
    scanned.build(room);anchor=[head.x,head.z];stage.setRoom(room,{at:anchor,gaze})
    if(room.seen&&!found){found=true;settle=Math.max(settle,story.t+3)}
    const xs=room.floor.map(p=>p[0]),zs=room.floor.map(p=>p[1]);box=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]
    story.ceiling=clamp(room.height,2,5);set=true
  }
  const under=y=>pt.set(head.x-fwd.x*.8,y,head.z-fwd.z*.8)
  const buzz=(strength,ms)=>{for(const s of session.inputSources){const g=s.gamepad,h=g?.hapticActuators?.[0]||g?.vibrationActuator;try{if(h?.pulse)h.pulse(clamp(strength),ms);else h?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:clamp(strength),weakMagnitude:0})}catch{/* 떨림이 없는 기기 */}}}
  renderer.xr.getReferenceSpace()?.addEventListener?.('reset',()=>{set=false})
  renderer.setAnimationLoop((now,frame)=>{
    if(!frame||over)return
    const ref=renderer.xr.getReferenceSpace(),pose=frame.getViewerPose(ref);if(!pose)return
    const dt=last?Math.min((now-last)/1000,.05):1/72;last=now
    mat.fromArray(pose.transform.matrix);was.copy(head);mat.decompose(head,q,a)
    fwd.set(0,0,-1).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q)
    speed=near(speed,head.distanceTo(was)/dt,4,dt)
    // 방이 읽힐 때까지 기다리되, 물이 비치기 전에는 정한다
    const count=(frame.detectedPlanes?.size||0)+(frame.detectedMeshes?.size||0)
    // 방을 이제 막 스캔하고 돌아온 손님은 물이 무릎에 오기 전까지 진짜 방으로 바꿔 준다
    if(!set||(count!==stamp||room?.missing>0&&now>again)&&story.t<(found?settle:times.knee)){stamp=count;again=now+300;   // 자리를 아직 못 읽은 평면이나 가구가 있으면 다시 본다
      place(frame)}
    if(!asked&&!count&&story.t>1.5&&session.initiateRoomCapture){asked=true;session.initiateRoomCapture().catch(()=>{})}
    if(story.t<times.knee&&story.stage!=='sea'&&speed<.4)story.eye=near(story.eye,clamp(head.y,.6,2.1),story.t<times.film?6:.5,dt)
    // 벽이 어두워질 때 보고 있는 쪽으로 고래가 온다
    if(story.t<times.shade){anchor[0]=near(anchor[0],head.x,3,dt);anchor[1]=near(anchor[1],head.z,3,dt)}
    // 손
    let reach=0,touch=false,quiet=true;hands.begin()
    for(const s of session.inputSources){
      let joint=null
      if(s.hand&&frame.getJointPose){
        const get=n=>{const sp=s.hand.get(n),p=sp&&frame.getJointPose(sp,ref);return p&&p.transform.position}
        const w=get('wrist'),i=get('index-finger-tip')
        if(w&&i){joint=tip.set(i.x,i.y,i.z)
          for(const [m,n,r] of rods){const u=get(m),v=get(n);if(u&&v)hands.rod(a.set(u.x,u.y,u.z),b.set(v.x,v.y,v.z),r)}
          const e=get('middle-finger-metacarpal')||i;a.set(w.x,w.y,w.z);b.set(w.x-(e.x-w.x),w.y-(e.y-w.y),w.z-(e.z-w.z)).sub(a).setLength(.2).add(a);hands.rod(a,b,.034)}
      }else{const sp=s.gripSpace||s.targetRaySpace,p=sp&&frame.getPose(sp,ref);if(p){mat.fromArray(p.transform.matrix);joint=tip.set(0,0,-.06).applyMatrix4(mat)
        hands.rod(a.set(0,0,.05).applyMatrix4(mat),b.set(0,.0,-.05).applyMatrix4(mat),.032)}}
      if(!joint)continue
      const old=handWas.get(s.handedness);if(old){if(old.distanceTo(joint)/dt>.35)quiet=false;old.copy(joint)}else handWas.set(s.handedness,joint.clone())
      const out=Math.hypot(joint.x-head.x,joint.z-head.z);if(joint.y>head.y-.75)reach=Math.max(reach,smooth(.30,.50,out))
      if(story.come>.6&&!story.gone&&stage.skinGap(joint)<.09){touch=true;stage.touch(hit.copy(joint))}
    }
    hands.end()
    const seen=!session.visibilityState||session.visibilityState==='visible'   // 기기 창이 덮은 동안은 이야기도 쉰다
    const state=story.step(seen?dt:0,{head:head.y,hand:reach,calm:speed<.12&&quiet,touch})
    // 사람이 다가서면 고래가 그만큼 물러난다
    if(state.come>0&&state.gone<.05){const n=stage.face,far=(head.x-anchor[0])*-n[0]+(head.z-anchor[1])*-n[1];if(far>.5){const k=(far-.5)*Math.min(1,dt*6);anchor[0]-=n[0]*k;anchor[1]-=n[1]*k}}
    head.y=clamp(head.y,.3,2.6)
    stage.update(state,{dt,head,time:story.t})
    for(const e of story.events){
      const n=e.name||e
      if(n==='call')sound.call(under(-.4))
      else if(n==='peek')stage.peek()
      else if(n==='under'||n==='air')sound.cross(n==='under',a.set(head.x,head.y,head.z))
      else if(n==='shade'){const l=Math.hypot(fwd.x,fwd.z)||1;anchor=[head.x,head.z];stage.aim({at:anchor,gaze:[fwd.x/l,fwd.z/l]});sound.play('song',a.set(stage.gate.a[0]-stage.gate.n[0]*5,1,stage.gate.a[1]-stage.gate.n[1]*5),{gain:.8,rate:.62,ref:3})}
      else if(n==='meet'||n==='leave')sound.play('song',a.copy(whaleAt(stage)),{gain:.7,rate:.8,offset:n==='leave'?5:0,ref:2.5})
      else if(n==='roof')sound.light()
      else if(n==='touch'){sound.touch(hit);buzz(.25,60)}
      else if(n==='beat'){const wait=sound.heart(e.v,b.set(anchor[0]-stage.face[0]*.8,0,anchor[1]-stage.face[1]*.8))*1000
        setTimeout(()=>buzz(.35+.65*e.v,130),wait);setTimeout(()=>buzz(.2+.4*e.v,95),wait+420)}
      else if(n==='end')setTimeout(()=>!over&&session.end().catch(()=>{}),14500)
    }
    sound.frame(state,{head,forward:fwd,up,box,whale:null})
    // 느려지면 그리는 넓이를 줄여 빠르기를 지킨다
    slow.sum+=dt;if(++slow.n===72){const hz=72/slow.sum;slow.scale=clamp(slow.scale+(hz<66?-.1:hz>70.5?.03:0),.55,1);slow.sum=slow.n=0;api.hz=hz}
    if(slow.scale<.995)for(const v of pose.views)try{v.requestViewportScale?.(slow.scale)}catch{/* 못 줄이는 기기 */}
    stage.warm(renderer);drawNet(renderer);renderer.render(stage.scene,cam)
  })
  const api={session,story,stage,get room(){return room},hz:0,scale:slow};water.uLens.value=0
  return api
  }catch(e){if(over)return;over=true;sound.stop();session.end().catch(()=>{});throw e}
}
const spot=new T.Vector3()
function whaleAt(stage){return stage.whale.root.localToWorld(spot.set(1,.2,0))}
