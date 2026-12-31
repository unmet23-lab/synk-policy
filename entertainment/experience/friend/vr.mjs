// 헤드셋판: 몽글만 해져 산만 한 친구의 손바닥 위에 선다. 내가 팔을 들면 산이 팔을 든다.
import {T} from './view/kit.mjs'
import {giant,fur,layered,SKY} from './view/giant.mjs'
import {valley,meadow} from './view/valley.mjs'
import {raising,Tale,lifted,SIZE} from './logic/giant.mjs'
import {clamp} from './logic/body.mjs'
import {Air} from './giant-sound.mjs'
export const supported=async()=>{try{return !!(await navigator.xr?.isSessionSupported('immersive-vr'))}catch{return false}}
const HAND=[.02,.69,.84],PALM=.150*SIZE,SEA=[17,5.2]
export async function world(canvas,{light=true,hint='',together=false}={}){
  const r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});r.xr.enabled=true;r.xr.setReferenceSpaceType('local-floor');r.setClearColor(0x000000)
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(80,1,.05,900),rig=new T.Group();rig.add(cam);scene.add(rig)
  const [land,friend]=await Promise.all([valley(scene),giant(scene,{shells:light?10:16})]),tale=new Tale(),air=new Air()
  // 친구의 어깨에는 소나무가, 머리 위에는 사람만 한 정자가 있다
  // 정자는 기둥 사이로 앞이 트이게 돌려 앉힌다. FLOOR는 손님이 서는 마루 윗면(모형 단위)
  const ahead=new T.Vector3(),grove=[]/* 어깨 위의 소나무. 정자에서 내려다볼 때만 보인다 */,TURN=Math.PI/6,FLOOR=new T.Vector3(0,.180,-.10).applyAxisAngle(new T.Vector3(0,1,0),-TURN),roof=land.hut;roof.rotation.y=TURN;roof.scale.setScalar(6.4);roof.position.set(0,.462*SIZE,-.02*SIZE);roof.position.divideScalar(SIZE);roof.scale.divideScalar(SIZE);friend.head.add(roof)
  for(const [x,y,z,i,s,a] of [[-.36,1.00,-.10,0,6.2,.4],[.38,1.00,-.08,1,5.6,2.4],[-.24,1.06,-.24,1,3.8,4.],[.26,1.06,-.26,0,4.2,1.2]]){const k=land.rock('ledge',1.5/SIZE),t=land.pine(i,s/SIZE);k.position.set(x,y-.02,z);k.rotation.y=a;t.position.set(x,y,z);t.rotation.y=a;grove.push(k,t);friend.root.add(k,t)}
  const palm=new T.Group();scene.add(palm);const grass=meadow(palm,light?4200:7000)
  // 내 두 손은 몽글의 산호빛 털손이다
  const mitt=fur({shells:16,length:.0024,scale:9,tint:[1.42,.60,.47]}),ball=new T.SphereGeometry(.052,32,24).scale(1,.82,1.3),thumb=new T.SphereGeometry(.024,20,16).scale(1,1,1.5)
  // 손에 쥔 컨트롤러도 맨손도 손목 자리를 따라간다
  const hands=[0,1].map(i=>{const g=r.xr.getControllerGrip(i),t=layered(thumb,mitt);t.rotation.y=i?.6:-.6;g.addEventListener('connected',e=>{const s=e.data.handedness==='left'?1:-1;t.position.set(s*.046,.004,-.030);t.rotation.y=-s*.6});g.add(layered(ball,mitt),t);g.visible=false;g.addEventListener('connected',e=>{g.userData.src=e.data});g.addEventListener('disconnected',()=>{g.userData.src=null});rig.add(g);return g})
  const eye=new T.Vector3(),p=new T.Vector3();let seat=null,trips=0,time=0,was=[null,null],buzz=[0,0,0],rush=0
  const pulse=(i,k,ms)=>{const g=hands[i]?.userData.src?.gamepad;try{(g?.hapticActuators?.[0]??g?.vibrationActuator)?.pulse?.(k,ms)}catch{}}
  // 손님의 손: 왼손과 오른손을 가려 준다. 거울처럼 내 왼손이 친구의(내 왼쪽에 보이는) 오른팔을 든다
  function seats(){const o={L:null,R:null};for(const g of hands)if(g.userData.src&&g.visible){const s=g.userData.src.handedness;o[s==='left'?'R':'L']=[g.position.x,g.position.y,g.position.z]}return o}
  // 옆 PC의 거울에 선 친구의 두 팔. 0.7초 넘게 소식이 없으면 거인은 다시 손님을 따라 한다
  let news=null,heard=-1e9,line=null
  const friendly=()=>news&&performance.now()-heard<700?news:null
  const listen=()=>{if(!together||line)return;line=new EventSource('friend');line.onmessage=e=>{try{const m=JSON.parse(e.data);if(Number.isFinite(m.L)&&Number.isFinite(m.R)){news={L:clamp(m.L),R:clamp(m.R)};heard=performance.now()}}catch{}}}
  // 오래 머뭇거리면 구름 앞에 한 줄이 떠오른다
  const sign=hint?letters(hint):null;let asked=0;if(sign){sign.position.set(0,1.08,-2.1);rig.add(sign)}
  function step(dt,{head,hold}={}){
    dt=Math.min(.1,dt);time+=dt;SKY.time.value=time
    const at=head??[cam.position.x,cam.position.y,cam.position.z],h=hold??seats(),up={L:h.L&&lifted(h.L,at),R:h.R&&lifted(h.R,at)};tale.update(up,dt,friendly()??up)
    // 손님을 받친 팔은 가만히 받치고, 다른 팔은 손님을 따라 든다. 머리 위에서는 두 팔이 다 자유롭다
    const arms=tale.arms
    const lift=(s,v)=>{const m=s==='L'?1:-1,a=-.95+v*2.25;return [m*(.405+.70*Math.cos(a)*.98),.885+.74*Math.sin(a),.16+.16*Math.cos(a)]}
    const carry=tale.aboard?0:1,to={L:carry?HAND:lift('L',arms.L.v),R:lift('R',arms.R.v)}
    SKY.sea.value=SEA[0]+(SEA[1]-SEA[0])*tale.high;cam.getWorldPosition(eye);const tips=friend.update({hands:to,look:eye,lids:tale.lids,time,dt,still:tale.aboard,toward:cam.getWorldDirection(ahead),busy:raising(up,arms)||tale.state==='carry',sway:carry?arms.L.v-arms.R.v*.5:0})
    p.set(...tips.L.hand).applyMatrix4(friend.root.matrixWorld);seat??=palm.position.set(p.x,p.y+PALM,p.z).clone();palm.visible=!tale.aboard;for(const o of grove)o.visible=tale.aboard
    if(tale.aboard){friend.head.updateMatrixWorld(true);p.copy(FLOOR).applyMatrix4(roof.matrixWorld);rig.position.copy(p);rig.rotation.y=0}else{rig.position.copy(seat);rig.rotation.y=0}
    rig.updateMatrixWorld(true);SKY.veil.value=tale.veil;SKY.thick.value=.15*(1-tale.high)**2
    if(sign){asked=tale.state==='play'&&!tale.aboard&&!trips&&!tale.hold?asked+dt:0;sign.material.opacity+=((asked>7?1:0)-sign.material.opacity)*Math.min(1,dt*3);sign.visible=sign.material.opacity>.01}
    // 털을 쓸면 손에 결이 닿는다
    hands.forEach((g,i)=>{if(!g.visible||!g.userData.src){grass.hand[i].set(0,-9,0,0);return}const q=g.position;grass.hand[i].set(q.x,q.y,q.z,0);const v=was[i]?Math.hypot(q.x-was[i][0],q.y-was[i][1],q.z-was[i][2])/Math.max(dt,.005):0;was[i]=[q.x,q.y,q.z];if(palm.visible&&q.y<.62&&v>.15&&time>buzz[i]){buzz[i]=time+.045;pulse(i,clamp(.10+v*.16,0,.5),22);air.brush(clamp(v*.4),i?1:-1)}})
    const speed=Math.max(Math.abs(arms.L.s),Math.abs(arms.R.s));rush+=(speed-rush)*Math.min(1,dt*4)
    for(const e of tale.take()){air.cue(e);if(e==='roof')trips++;if(e==='rise'||e==='carry')for(const i of [0,1])pulse(i,.55,420);if(e.startsWith('top'))pulse(e==='topL'?1:0,.7,90)}
    // 산이 움직이는 동안 손에도 낮은 떨림이 온다
    if(rush>.10&&time>buzz[2]){buzz[2]=time+.1;for(const i of [0,1])pulse(i,clamp(rush*.5,0,.35),90)}
    friend.head.getWorldPosition(p);air.update(cam,p,{rush,veil:tale.veil,state:tale.state,time,dt})
  }
  // 다음 손님은 아무것도 물려받지 않는다: 이야기, 떠 있던 안내, 앞사람의 손 자리와 떨림
  function fresh(){tale.reset();trips=asked=rush=0;was=[null,null];buzz=[0,0,0];if(sign){sign.material.opacity=0;sign.visible=false}}
  let last=0
  return {r,scene,cam,rig,tale,friend,land,palm,hands,air,step,
    async enter(onend){
      const s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']})
      s.addEventListener('end',()=>{r.setAnimationLoop(null);air.stop();line?.close();line=null;onend?.()});r.xr.setFoveation(1);await r.xr.setSession(s);air.start();listen();fresh();last=0
      // 1초마다 재서 늦으면 털의 겹을 줄인다. 헤드셋은 한 장을 놓치면 바로 어지럽다
      const rate=s.frameRate||72;let n=0,from=0,fine=1
      r.setAnimationLoop(t=>{const dt=last?(t-last)/1000:.014;last=t;step(dt);r.render(scene,cam)
        if(!from||dt>.3){from=t;n=0}else if(++n>=rate){if((t-from)/n>1150/rate&&fine>.65)friend.detail(fine*=.8);from=t;n=0}});return s
    }}
}
// 세계 안에 뜨는 한 줄. 글꼴은 화면과 같다
function letters(text){
  const c=document.createElement('canvas'),k=c.getContext('2d'),font='800 92px SUIT,sans-serif';k.font=font;c.width=Math.ceil(k.measureText(text).width)+80;c.height=150
  k.font=font;k.letterSpacing='-3px';k.textAlign='center';k.textBaseline='middle';k.fillStyle='#16141c';k.shadowColor='rgba(255,255,255,.9)';k.shadowBlur=22;k.fillText(text,c.width/2,78);k.shadowBlur=0;k.fillText(text,c.width/2,78)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(c.width/c.height*.24,.24),new T.MeshBasicMaterial({map:t,transparent:true,opacity:0,depthTest:false,depthWrite:false}));m.renderOrder=20;m.visible=false;return m
}
