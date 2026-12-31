// 헤드셋 본편. 진짜 방의 바닥에서 고양이가 자고 있고, 진짜 손으로 쓰다듬는다.
import * as T from '../three.module.js'
import {clamp,near,smooth} from '../logic/base.mjs'
import {ROUND,choose,edge,hull,inside,tops} from '../logic/place.mjs'
import {Play} from '../play.mjs'
import {makeCat} from './cat.mjs'
import {makeVeil} from './veil.mjs'
const tips=['index-finger','middle-finger','ring-finger','pinky-finger'],rods=[['wrist','thumb-metacarpal',.021],['thumb-metacarpal','thumb-phalanx-proximal',.018],['thumb-phalanx-proximal','thumb-phalanx-distal',.0135],['thumb-phalanx-distal','thumb-tip',.0115]]
for(const f of tips)rods.push(['wrist',f+'-metacarpal',.021],[f+'-metacarpal',f+'-phalanx-proximal',.017],[f+'-phalanx-proximal',f+'-phalanx-intermediate',.0125],[f+'-phalanx-intermediate',f+'-phalanx-distal',.011],[f+'-phalanx-distal',f+'-tip',.0098])
const hidden=m=>{m.colorWrite=false;return m},shell=/^(floor|ceiling|wall|invisible wall|door|window|opening|global mesh|wall art|inner wall.*)$/i
/** 손과 팔뚝이 털 앞에 보이게 깊이만 그리는 마디들 */
function handHoles(){
  const max=72,g=new T.CapsuleGeometry(1,1,3,8),mesh=new T.InstancedMesh(g,hidden(new T.ShaderMaterial({vertexShader:`attribute vec4 a4,b4;void main(){vec3 d=b4.xyz-a4.xyz;float l=length(d);vec3 y=d/max(l,1e-5),x=normalize(abs(y.y)<.9?cross(y,vec3(0,1,0)):cross(y,vec3(1,0,0))),z=cross(x,y);vec3 q=position;float h=clamp(q.y,-.5,.5),r=a4.w;vec3 p=mix(a4.xyz,b4.xyz,h+.5)+(x*q.x+y*(q.y-h)+z*q.z)*r;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:'void main(){gl_FragColor=vec4(0.);}'})),max)
  const a=new T.InstancedBufferAttribute(new Float32Array(max*4),4),b=new T.InstancedBufferAttribute(new Float32Array(max*4),4);g.setAttribute('a4',a);g.setAttribute('b4',b);mesh.frustumCulled=false;mesh.renderOrder=-40;let n=0
  return {mesh,begin(){n=0},rod(p,q,r){if(n>=max)return;a.setXYZW(n,p.x,p.y,p.z,r);b.setXYZW(n,q.x,q.y,q.z,r);n++},end(){mesh.count=n;a.needsUpdate=b.needsUpdate=true}}
}
/** 기기가 알려 준 평면과 물건: 바닥 둘레, 가구의 둘레, 가리는 데 쓸 세모 */
export function readRoom(frame,ref,at=[0,0]){
  const m=new T.Matrix4(),v=new T.Vector3(),pos=[],idx=[],floors=[],things=[];let missing=0
  const add=(pts,tri)=>{const b=pos.length/3;for(const p of pts)pos.push(p.x,p.y,p.z);for(const i of tri)idx.push(b+i)}
  // 손님이 서 있는 바닥부터 정하고, 나머지는 그 높이에서 잰다
  const planes=[],here=f=>inside(f.poly,at)?1:0
  for(const p of frame.detectedPlanes||[]){
    const pose=frame.getPose(p.planeSpace,ref);if(!pose){missing++;continue}m.fromArray(pose.transform.matrix);const pts=[...p.polygon].map(q=>new T.Vector3(q.x,q.y,q.z).applyMatrix4(m)),y=pts.reduce((s,q)=>s+q.y,0)/pts.length,flat=p.orientation==='horizontal'||pts.every(q=>Math.abs(q.y-y)<.05),label=(p.semanticLabel||'').toLowerCase()
    if(label==='floor'||!label&&flat&&Math.abs(y)<.2)floors.push({y,poly:pts.map(q=>[q.x,q.z])});else if(pts.length>2)planes.push({p,pts,y,flat,label})
  }
  floors.sort((a,b)=>here(b)-here(a)||area(b.poly)-area(a.poly));const base=floors[0]&&Math.abs(floors[0].y)<.4?floors[0].y:0
  for(const {p,pts,y,flat,label} of planes){
    if(label==='ceiling'||flat&&y>base+1.9)continue
    add(pts,T.ShapeUtils.triangulateShape([...p.polygon].map(q=>new T.Vector2(q.x,q.z)),[]).flat())
    if(!flat&&/^(inner )?wall/.test(label)){let far=[pts[0],pts[1]],l=0;for(const a of pts)for(const b of pts){const d=Math.hypot(a.x-b.x,a.z-b.z);if(d>l){l=d;far=[a,b]}}if(l>.2){const [a,b]=far,nx=(b.z-a.z)/l*.02,nz=(a.x-b.x)/l*.02;things.push([[a.x-nx,a.z-nz],[b.x-nx,b.z-nz],[b.x+nx,b.z+nz],[a.x+nx,a.z+nz]])}}      // 바닥 한가운데 선 칸막이도 비켜 눕는다
    if(flat&&y>base+.15&&y<base+1.5){things.push(hull(pts.map(q=>[q.x,q.z])));const b=pos.length/3,n=pts.length;for(const q of pts)pos.push(q.x,q.y,q.z);for(const q of pts)pos.push(q.x,base,q.z);for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(b+i,b+j,b+n+i,b+j,b+n+j,b+n+i)}}
  }
  for(const q of frame.detectedMeshes||[]){
    const label=(q.semanticLabel||'').toLowerCase(),pose=frame.getPose(q.meshSpace,ref);if(!pose){missing++;continue}m.fromArray(pose.transform.matrix);const pts=[];for(let i=0;i<q.vertices.length;i+=3)pts.push(new T.Vector3(q.vertices[i],q.vertices[i+1],q.vertices[i+2]).applyMatrix4(m))
    if(label&&label!=='global mesh'&&shell.test(label))continue;const whole=!label||label==='global mesh',tri=[]
    for(let i=0;i<q.indices.length;i+=3){const [a,b,c]=[q.indices[i],q.indices[i+1],q.indices[i+2]];if(!whole||Math.max(pts[a].y,pts[b].y,pts[c].y)>base+.06)tri.push(a,b,c)}   // 바닥까지 담긴 그물은 바닥을 뺀다. 발밑의 털이 가려지면 안 된다
    add(pts,tri);if(whole)things.push(...tops(pts.map(p=>[p.x,p.y-base,p.z]),q.indices));else{const low=pts.filter(p=>p.y<base+1.4);if(low.length>2)things.push(hull(low.map(p=>[p.x,p.z])))}
  }
  return {floor:floors[0]?.poly||null,base,floors,things,position:new Float32Array(pos),index:idx,missing}
}
const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2)
/** 기기가 순간마다 재는 깊이. 진짜 물건이 앞에 오면 털을 가린다. 값이 거칠어 7센티미터 뒤로 물려 둔다 */
function liveDepth(renderer,session){
  let mesh=null;const u={depthColor:{value:null},uEyes:{value:[new T.Vector4(0,0,1,1),new T.Vector4(1,0,1,1)]},uNear:{value:.1},uOn:{value:0}}
  return {get mesh(){return mesh},sync(views){
    const d=renderer.xr.hasDepthSensing?.()?renderer.xr.getDepthSensingMesh?.():null;if(!d)return
    renderer.xr.getCamera().cameras.slice(0,2).forEach((c,i)=>u.uEyes.value[i].copy(c.viewport));
    // 기기는 순간마다 다른 그림을 내줄 수 있는데 three(r180)는 첫 그림만 쥐고, 배열 그림은 묶지도 않는다. 그래서 여기서 받아 묶는다
    let info=null;try{info=renderer.xr.getBinding().getDepthInformation(views[0])}catch{/* 이번 순간에는 재지 못했다 */}
    const tex=d.material.uniforms.depthColor.value;u.uOn.value=info?.texture&&info.isValid!==false?1:0;if(info?.texture){tex.sourceTexture=info.texture;renderer.properties.get(tex).__webglTexture=info.texture;u.uNear.value=info.depthNear||.1}
    if(mesh===d)return;mesh=d;u.depthColor=d.material.uniforms.depthColor;d.frustumCulled=false        // three가 맨 먼저 스스로 그린다. 장면에 또 넣지 않는다
    d.material=hidden(new T.ShaderMaterial({uniforms:u,depthTest:true,depthFunc:T.AlwaysDepth,vertexShader:'varying vec2 vP;void main(){vP=vec2(projectionMatrix[2][2],projectionMatrix[3][2]);gl_Position=vec4(position,1.);}',fragmentShader:`precision highp sampler2DArray;uniform sampler2DArray depthColor;uniform vec4 uEyes[2];uniform float uNear,uOn;varying vec2 vP;void main(){
 float right=step(uEyes[1].x,gl_FragCoord.x);vec4 e=right>.5?uEyes[1]:uEyes[0];float d=texture(depthColor,vec3((gl_FragCoord.xy-e.xy)/e.zw,right)).r;
 // 재지 못한 칸은 0이다. 그런 칸과 끝없이 먼 칸은 아무것도 가리지 않는다
 float z=uNear/max(1e-5,1.-d)+.07;gl_FragDepth=uOn<.5||d<=0.||d>=.9999?1.:clamp(.5+.5*(vP.y-vP.x*z)/z,0.,1.);gl_FragColor=vec4(0.);}`}))
  }}
}
export async function headset({renderer,sound,onEnd,opts={}}){
  const session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','plane-detection','mesh-detection',...(opts.depth?['depth-sensing']:[])],...(opts.depth?{depthSensing:{usagePreference:['gpu-optimized'],dataFormatPreference:['float32','luminance-alpha']}}:{})})
  sound?.start();let over=false,cat=null;const done=()=>{if(over)return;over=true;renderer.setAnimationLoop(null);sound?.stop();cat?.dispose();onEnd?.()};session.addEventListener('end',done)
  try{
    renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');renderer.setClearColor(0,0);await renderer.xr.setSession(session);renderer.xr.setFoveation?.(.6)
    try{const r=session.supportedFrameRates;if(r?.length)await session.updateTargetFrameRate([...r].includes(72)?72:Math.max(...r))}catch{/* 기기가 정한 빠르기로 둔다 */}
    cat=await makeCat('headset');if(over){cat.dispose();return}
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(80,1,.05,60),veil=makeVeil(),hands=handHoles(),cover=new T.Mesh(new T.BufferGeometry(),hidden(new T.MeshBasicMaterial({side:T.DoubleSide}))),live=liveDepth(renderer,session);cover.renderOrder=-50;cover.frustumCulled=false;cover.visible=false;cat.group.visible=false;scene.add(veil.mesh,cover,hands.mesh,cat.group)
    const pads=new Map(),buzz=(s,contacts,dt)=>{ // 골골이 손으로 건너온다. 소리의 지금 굵기를 그대로 떨림으로 낸다
      for(const src of session.inputSources){const h=src.gamepad?.hapticActuators?.[0]||src.gamepad?.vibrationActuator;if(!h)continue;const k=src.handedness,p=pads.get(k)||{wait:0,on:0};p.on=near(p.on,contacts.some(c=>c.id===k)?1:s.lean*.35,9,dt);p.wait-=dt;pads.set(k,p)
        if(p.on>.04&&p.wait<=0){p.wait=.036;const v=clamp((sound?.on?sound.now(.02):.4+.4*Math.sin(s.t*151))*p.on*s.purr*1.15);if(v>.03)try{if(h.pulse)h.pulse(v,44);else h.playEffect?.('dual-rumble',{duration:44,strongMagnitude:v,weakMagnitude:v*.5})}catch{/* 떨림이 없는 기기 */}}}}
    const play=new Play({cat,sound,renderer,kind:'real',pace:.62,buzz}),head=new T.Vector3(0,1.5,0),fwd=new T.Vector3(0,0,-1),up=new T.Vector3(0,1,0),q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),mat=new T.Matrix4(),w=new T.Vector3()
    let last=0,wait=0,stamp='',placed=false,guess=false,asked=false,since=0,again=0;const slow={sum:0,n:0,scale:1}
    renderer.xr.getReferenceSpace()?.addEventListener?.('reset',e=>{stamp='';moved=e.transform?.matrix||true})
    // 기기의 가운데를 다시 맞추면 좌표가 통째로 바뀐다. 누운 자리를 진짜 방의 평면에 묶어 두었다가 그만큼 옮긴다
    let moved=null,tied=null;const tie=(frame,ref)=>{tied=null;for(const p of frame.detectedPlanes||[]){const at=frame.getPose(p.planeSpace,ref);if(at){tied={space:p.planeSpace,rel:new T.Matrix4().fromArray(at.transform.matrix).invert().multiply(cat.group.matrixWorld)};break}}}
    const follow=(frame,ref,how)=>{const at=tied&&frame.getPose(tied.space,ref),to=new T.Matrix4();if(at)to.fromArray(at.transform.matrix).multiply(tied.rel);else if(how!==true)to.fromArray(how).invert().multiply(cat.group.matrixWorld);else return false
      const p=new T.Vector3().setFromMatrixPosition(to),z=new T.Vector3(0,0,1).transformDirection(to);cat.group.position.copy(p);cat.group.rotation.y=Math.atan2(z.x,z.z);cat.group.updateMatrixWorld(true);api.spot={...api.spot,at:[p.x,p.z],yaw:cat.group.rotation.y};return true}
    const lie=r=>{const p=choose({floor:r.floor,things:r.things,head:[head.x,head.z],gaze:[fwd.x,fwd.z]});cat.group.position.set(p.at[0],r.base||0,p.at[1]);cat.group.rotation.y=p.yaw;cat.group.scale.setScalar(p.scale);cat.size=play.size=p.scale;cat.tail.front=p.front;cat.tail.around(play.seat);cat.group.updateMatrixWorld(true);placed=true;guess=!r.floor;api.spot=p}
    // 방을 모른 채 눕혔거나, 뒤늦게 알려 준 가구 위에 누워 있으면 손대기 전에 옮긴다
    const wrong=r=>guess&&r.floor||r.floor&&(!inside(r.floor,api.spot.at)||edge(r.floor,api.spot.at)<api.spot.scale*ROUND*.7)||r.things.some(t=>t.length>2&&(inside(t,api.spot.at)||edge(t,api.spot.at)<api.spot.scale*ROUND*.7))
    const api={live,session,play,cat,scene,cam,story:play.story,hz:0,scale:slow,room:null}
    renderer.setAnimationLoop((now,frame)=>{
      if(!frame||over)return;const ref=renderer.xr.getReferenceSpace(),pose=frame.getViewerPose(ref);if(!pose)return
      const dt=last?Math.min((now-last)/1000,.05):1/72;last=now;since+=dt;mat.fromArray(pose.transform.matrix);mat.decompose(head,q,a);fwd.set(0,0,-1).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q)
      if(moved&&placed){if(!follow(frame,ref,moved)){api.room=readRoom(frame,ref,[head.x,head.z]);lie(api.room)}}moved=null
      const count=(frame.detectedPlanes?.size||0)+(frame.detectedMeshes?.size||0)*100;let fresh=0;for(const p of frame.detectedPlanes||[])fresh=Math.max(fresh,p.lastChangedTime||0);for(const p of frame.detectedMeshes||[])fresh=Math.max(fresh,p.lastChangedTime||0)
      const mark=count+' '+fresh;if(mark!==stamp||api.room?.missing&&now>again){again=now+400;stamp=mark;const r=api.room=readRoom(frame,ref,[head.x,head.z]);cover.geometry.dispose();cover.geometry=new T.BufferGeometry();if(r.index.length){cover.geometry.setAttribute('position',new T.BufferAttribute(r.position,3));cover.geometry.setIndex(r.index)}cover.visible=r.index.length>0;if((r.floor||r.things.length)&&!play.story.seen&&(r.floor&&since<4||!placed||wrong(r)))lie(r);tied=null}
      if(!placed&&(since>1.6||api.room?.floor))lie(api.room||{things:[]})
      if(placed&&!tied&&count)tie(frame,ref)
      if(!asked&&!count&&since>1&&session.initiateRoomCapture){asked=true;session.initiateRoomCapture().catch(()=>{})}
      hands.begin();const list=[]
      for(const s of session.inputSources){
        if(s.hand&&frame.getJointPose){
          const get=n=>{const sp=s.hand.get(n),p=sp&&frame.getJointPose(sp,ref);return p&&p.transform},w0=get('wrist'),mid=get('middle-finger-metacarpal'),pr=get('middle-finger-phalanx-proximal'),t=get('middle-finger-phalanx-distal');if(!w0||!mid||!pr)continue
          for(const [m,n,r] of rods){const x=get(m),y=get(n);if(x&&y)hands.rod(a.copy(x.position),b.copy(y.position),r)}
          a.copy(w0.position);b.copy(a).multiplyScalar(2).sub(w.copy(mid.position)).sub(a).setLength(.22).add(a);hands.rod(a,b,.037)
          const c=a.copy(mid.position).lerp(b.copy(pr.position),.6),o=mid.orientation;q.set(o.x,o.y,o.z,o.w);c.add(b.set(0,-.012,0).applyQuaternion(q));list.push({id:s.handedness,palm:c.toArray(),tip:t?[t.position.x,t.position.y,t.position.z]:null})
        }else{const sp=s.gripSpace||s.targetRaySpace,p=sp&&frame.getPose(sp,ref);if(!p)continue;mat.fromArray(p.transform.matrix);list.push({id:s.handedness,palm:a.set(0,-.02,-.03).applyMatrix4(mat).toArray(),tip:null});hands.rod(a.set(0,0,.06).applyMatrix4(mat),b.set(0,0,-.05).applyMatrix4(mat),.034)}
      }
      hands.end();const shown=!session.visibilityState||session.visibilityState==='visible',p0=pose.views[0].projectionMatrix,vp=renderer.xr.getBaseLayer?.(),h=vp?.framebufferHeight||vp?.textureHeight||1760
      if(placed){const s=play.frame(shown?dt:0,{eye:head,hands:list,pix:2/p0[5]/h});veil.set(s.room,s.cover,cat.group.position)
        const world=(x,y,z)=>cat.group.localToWorld(w.set(x,y,z)).toArray();sound?.place({chest:world(.05,.20,-.02),nose:world(-.24,.14,.40),head:head.toArray(),forward:fwd.toArray(),up:up.toArray()})
        if(s.stage==='over'&&!api.closing){api.closing=true;session.end().catch(()=>{})}}
      live.sync(pose.views)
      slow.sum+=dt;if(++slow.n===72){const hz=72/slow.sum;slow.sum=slow.n=0;api.hz=hz;slow.scale=clamp(slow.scale+(hz<50?-.2:hz<66?-.1:hz>70.5?.03:0),.35,1);cat.thin(slow.scale)}
      // 털부터 덜고, 그래도 느리면 그때 화면을 줄인다
      if(slow.scale<.6)for(const v of pose.views)try{v.requestViewportScale?.(clamp(.7+(slow.scale-.35)*1.2,.7,1))}catch{/* 못 줄이는 기기 */}
      renderer.render(scene,cam)
    })
    return api
  }catch(e){if(!over){over=true;sound?.stop();session.end().catch(()=>{});cat?.dispose()}throw e}
}
