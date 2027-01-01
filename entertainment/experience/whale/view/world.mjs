// 이야기를 화면과 소리에 잇는다. 헤드셋, 휴대폰, PC, 영상, 시험이 모두 이것 하나를 쓴다.
// 세계의 좌표는 늘 무대의 좌표다. 원점은 불을 끈 사람이 선 마루, 앞(-z)은 녹아 열릴 벽이다.
import * as T from '../three.module.js'
import {clamp,mix,near,smooth,well} from '../logic/base.mjs'
import {offered} from '../logic/hands.mjs'
import {facing} from '../logic/place.mjs'
import {tidy,wallsOf} from '../logic/room.mjs'
import {PASS,Play} from '../logic/play.mjs'
import {carry} from '../sound.mjs'
import {water,drawNet} from './water.mjs'
import {roomU,setRoom} from './room.mjs'
import {Echo,echoU} from './echo.mjs'
import {makeRipple} from './ripple.mjs'
import {makeWhale} from './whale.mjs'
import {makeMist} from './mist.mjs'
import {makeDrops} from './drops.mjs'
import {breath,dome,mirror,surface} from './stage.mjs'

const V=(x,y,z)=>new T.Vector3(x,y,z),white=[.86,.95,1.],calfC=[.62,.88,1.],blood=[1.,.42,.36]
const shade=hz=>{const k=clamp((Math.log2(hz)-6.6)/2.6);return [mix(.42,.96,k),mix(.70,.97,k),1]} // 낮은 소리는 푸르게, 높은 소리는 희게
/** photo 사진이나 카메라로 세운 방, scanned 헤드셋이 읽은 방. 둘 가운데 하나를 준다.
 *  say(말 이름), keep(가락), buzz(세기, 길이ms, 늦춤ms)는 기기마다 다르게 받는다. */
export async function makeWorld({renderer=null,photo=null,scanned=null,sound=null,say=()=>{},keep=()=>{},buzz=()=>{},memory=null,hands=false,anisotropy=8,fine=false}={}){
  const scene=new T.Scene(),mir={value:0},[calf,mom]=await Promise.all([makeWhale({anisotropy,fine,mir}),makeWhale({grown:true,anisotropy,fine,mir})])
  const play=new Play({memory,hands}),echo=new Echo(),mist=makeMist(),spray=makeMist(),fog=breath(),drops=makeDrops((x,z)=>rip?.drop(x,z,.05,.006)),sky=dome(),wide=surface({photo,wide:true}),top=surface({photo})
  scene.add(calf.root,mom.root,mist.mesh,spray.mesh,fog.mesh,drops.mesh,sky,wide,top);if(photo)scene.add(photo.mesh);if(scanned)scene.add(scanned.group)
  const near_=fine?'full':'mid';calf.root.visible=mom.root.visible=false;calf.detail(near_)
  let place=play.place,box=place.box,ceil=2.4,rip=null,time=11,lit=1,todo=[],songs=[],was=null,wasBig=false,fin=null,finY=0,soak=0,fogTo=0,fogV=0,fogStay=0,flash=0,boom=0,look=V(0,1.5,0),spare=0
  const skin=V(0,0,0),head=V(0,place.eye,0),up=V(0,1,0),fwd=V(0,0,-1),later=(s,f)=>todo.push([time+s,f]),K=()=>place.size/.375
  const throat=()=>calf.spot(2.6,-.3,.6),vent=()=>calf.spot(2.95,1.18,0),tail=()=>calf.spot(11.2,0,0),rim=k=>calf.spot(11.7+.45*Math.abs(k),.1,k*2.7)   // 꼬리지느러미의 가운데와 뒷가장자리
  // 소리를 내는 이마다 난 자리, 높이, 빛의 세기가 다르다
  const voices={
    calf:{at:throat,to:360,slow:1.22,k:1,gap:.27,ring:{speed:4.8,tail:1.9,life:1.15}},
    mom:{at:()=>mom.spot(2.2,-.9,1.6),to:124,slow:1.7,k:3.4,gap:.46,ring:{speed:7.5,tail:3.6,life:1.9},far:true,gain:.15},
    far:{at:()=>V(1.5,1,-place.far-30),to:124,slow:1.9,k:26,gap:.62,ring:{speed:12.5,tail:7,life:4.6},far:true,gain:.52},
    gone:{at:()=>V(-3,1,-place.far-20),to:360,slow:1.6,k:6,gap:.5,ring:{speed:11,tail:4,life:3.4},far:true,gain:.20}}
  const inside=(u,v,front=.8)=>[mix(box[0],box[1],u),mix(box[2],Math.min(box[3],front),v)]      // 방 안의 물낯 한 자리
  const act={
    click(){sound?.click(place.lamp||V(box[0]+.3,1.2,box[2]+.3))},
    night(){sound?.night();was=null;fin=null},
    text(c){say(c.id)},keep(c){keep(c.song)},
    fill(c){sound?.fill(box,play.r,c.sec);buzz(.10,2600,1500)},
    ring(c){
      const clap=c.kind==='clap',color=c.kind==='sing'?shade(c.hz):c.kind==='breath'?[.45,.72,1]:white
      echo.ring(c.at,{power:c.power,color,speed:clap?6.4:5.2,tail:clap?3.0:1.9,life:clap?1.55:1.15})
      rip?.drop(c.at.x,c.at.z-(c.mine?.35:0),.24,clap?.005+.0040*c.power:.0022+.0022*c.power);if(clap){sound?.bloom(c.power/2.6);if(c.mine)buzz(.35,45)}
    },
    drop(c){echo.ring({...c.at,y:play.level+.30},{power:.95,color:[.66,.88,1.],speed:3.6,tail:1.25,life:1.0});rip?.drop(c.at.x,c.at.z,.085,.055);sound?.drop(c.at)},
    puff(c){
      if(c.who==='mom'){
        const v=mom.spot(2.95,1.3,0),close=c.near;sound?.puff(v,close?1.6:1.5,{big:true});buzz(close?.6:.3,close?900:500,120);echo.ring(v,{power:close?4:5,color:[.70,.88,1.],speed:close?5:6,tail:4,life:2})
        if(close){spray.blow(v,V(head.x-v.x,(ceil-.4-v.y)*.5,head.z-v.z),2.9);later(.55,()=>{fogTo=1;fogStay=1.5})}
        else{later(.35,()=>{const p=V(-.7,ceil-.5,.3-place.far);spray.blow(V(p.x,p.y,p.z-1.9),V(.10,-.10,1),2.9);echo.ring(p,{power:2.6,color:[.70,.88,1.],speed:4.6,tail:3.4,life:1.9})});later(1.5,()=>{fogTo=.8})}   // 천장 위로 솟은 숨이 방 안으로 밀려든다
        for(let i=0;i<18;i++)later((close?.7:1.4)+i*.12,()=>{const [x,z]=inside(.12+.76*((i*.618)%1),close?(i*.37)%1:.03+.2*((i*.37)%1));rip?.drop(x,z,.07,.011)});return}
      const v=vent(),d=v.clone().sub(calf.spot(3.4,0,0));d.y=Math.abs(d.y)+.5;if(c.near)d.add(V((head.x-v.x)*.22,0,(head.z-v.z)*.30));mist.blow(v,d,c.soft?.72:1);sound?.puff(v,c.soft?.5:1)
      echo.ring(v,{power:c.soft?.45:1.2,color:[.72,.90,1.],speed:3.4,tail:1.6,life:1.3});if(c.near){later(.22,()=>{fogTo=1});buzz(.3,260,180)}
      for(let i=0;i<9;i++){const a=i*2.4,q=.25+.09*i;later(.9+i*.11,()=>rip?.drop(v.x+Math.cos(a)*q,v.z+Math.sin(a)*q*.8,.05,.010))}
    },
    hum(c){
      const go=()=>{const v=voices[c.who||'calf'],k=c.purr?.42:c.soft||c.thin?.55:c.both?1.5:c.hush?.45:1,n=carry(c.notes,{to:c.purr?v.to*.5:c.soft?330:v.to,slow:v.slow*(c.slow||1)})
        sound?.hum(n,{at:v.at(),gain:(v.gain||.14)*(c.soft?.7:c.thin?.5:c.both?1.35:c.hush?.5:1),far:v.far})
        if(c.hush)for(const w of [.35,1.5])later(w,()=>echo.ring({x:head.x+.2,y:head.y*.95,z:head.z+1.3},{power:1.25,color:shade(n[n.length>>1][1]),speed:4.4,tail:3.4,life:2.1}))      // 속삭임은 등 뒤의 벽까지 감싼다
        if(c.purr)buzz(.22,700,120);songs.push({t:0,n,next:0,k:v.k*k,v})}
      c.wait?later(c.wait,go):go()
    },
    felt(c){const w=c.who==='mom'?mom:calf,p=c.at||w.spot(2.4,.6,1.2);w.u.uTouch.value.set(p.x,p.y,p.z,1);sound?.touch(p);buzz(.25,70);echo.ring(p,{power:.8,color:calfC,speed:2.6,tail:1.2,life:1.0})},
    /** 거대한 몸이 등 뒤에서 와 발밑을 지난다. 몸에서 번지는 푸른 빛이 방을 밑에서 비춘다. */
    beneath(c){
      const path=u=>{const p=facing(place.beneath(clamp((u*c.sec-.5)/(c.sec-1.1)),0),place.side);return V(p.x,p.y+1,p.z)};sound?.beneath(path,c.sec);buzz(.16,1500,300);buzz(.38,2200,1800);buzz(.14,1600,4000)
      for(let t=.9;t<c.sec-.6;t+=.85)later(t,()=>{if(mom.root.visible)echo.ring(mom.spot(4.6,1.5,0),{power:2.6,color:[.26,.58,1.],speed:5.2,tail:4.2,life:2.0})})
      for(let i=0;i<34;i++)later(1.2+i*.15,()=>{const [x,z]=inside((i*.618)%1,1-clamp((1.2+i*.15-1)/4.2));rip?.drop(x,z,.42,.0045)})
    },
    surge(){sound?.surge(V(0,play.level,-place.far));buzz(.22,2600);for(let i=0;i<26;i++)later(i*.045,()=>rip?.drop(mix(box[0],box[1],(i*.618)%1),.16-place.far,.62,.0085))},   // 바깥의 소리가 물을 밀고 들어온다
    push(){const y=ceil*.86,z=.3-place.far;sound?.push(mom.spot(2,0,0),[V(box[0]+.35,y,z),V(box[1]-.4,y,z+.4)]);buzz(.3,3000,600);for(let i=0;i<30;i++)later(i*.15,()=>{const v=mom.spot(.4+((i*.618)%1)*3.4,-.6,1.2);rip?.drop(v.x,v.z+.12,.26,.012)})},   // 머리가 물을 밀며 방으로 들어온다
    heave(c){sound?.heave(mom.spot(3,0,0),c.soft?.4:1);buzz(c.soft?.15:.35,1800)},
    slosh(c){sound?.slosh(calf.spot(4,0,0),c.gain)},
    slap(c){
      const p=tail(),far=c.far;p.y=play.level;soak=1;sound?.slap(p,{i:c.i,last:c.last,far});buzz(far?.18:c.last?.75:.55,far?60:90,far?90:Math.max(0,head.distanceTo(p)*2.9));drops.burst(rim,p,c.last?1.9:1.4)
      echo.ring({x:p.x,y:play.level+.35,z:p.z},{power:far?3.2:c.last?1.8:1.4,color:calfC,speed:5.6,tail:2.2,life:far?1.6:1.2});for(const k of [-.8,-.28,.28,.8]){const q=rim(k);rip?.drop(q.x,q.z,.27,.021)}
    },
    beat(c){ // 심장. 소리가 스피커에서 나오는 때에 빛과 떨림을 맞춘다
      const small=c.who==='calf',at=small?calf.spot(4.4,-.3,.2):mom.spot(4.5,-.35,.4)
      if(small){sound?.flutter(at);buzz(.16,45);buzz(.12,40,170);echo.ring(at,{power:1.5,color:blood,speed:6,tail:1.6,life:.8});return}
      const wait=sound?.heart(c.v,at)||.02,k=[2.5,3.0,3.5,3.9,3.9][c.i]*c.v;echo.ring(at,{power:k,color:blood,speed:11.5,tail:6.2,life:1.75});later(.42,()=>echo.ring(at,{power:k*.5,color:blood,speed:11.5,tail:4,life:1.2}))
      buzz(.45+.5*c.v,140,wait*1000);buzz(.25+.4*c.v,95,wait*1000+420);for(let i=0;i<9;i++)rip?.drop(mix(box[0],box[1],(i+.5)/9),.12-place.far,.5,.004)
    },
    fluke(){sound?.fluke(mom.spot(13,0,0))},slide(){sound?.heave(mom.spot(8,0,0),.45)},
    day(){sound?.day();echo.clear();songs=[];todo=[];mist.mesh.visible=spray.mesh.visible=false;drops.clear();fogTo=fogV=fogStay=0}
  }
  const world={scene,play,calf,mom,echo,head,photo,scanned,get time(){return time},get place(){return place},get box(){return box},get dark(){return 1-lit},
    /** 어미가 발밑을 지날 때 고개를 숙이는 만큼(0~1). 화면으로 보는 쪽에서만 쓴다. */
    get nod(){return play.stage==='pass'?smooth(.9,3.1,play.at)*(1-smooth(PASS-2.3,PASS-.1,play.at)):0},
    hear(e){play.hear(e)},
    /** 이야기를 덮고 불 켜진 방으로 돌아간다. */
    reset(){play.home();play.wet=0;act.day();was=null;fin=null},
    /** 방과 자리를 정한다. 불이 켜져 있는 동안에만 부른다. room은 무대 좌표의 {floor, height} */
    settle(room,next){
      place=next;box=place.box;ceil=room.height;const f=tidy(room.floor),off=w=>w.n[1]*3-Math.abs(w.d-place.far),gate=wallsOf(f).reduce((a,b)=>off(b)>off(a)?b:a)
      setRoom({floor:f,height:room.height},gate);calf.side=mom.side=place.side;calf.size(place.size);play.settle(place);head.set(0,place.eye,0);look.copy(head)
      top.position.set((box[0]+box[1])/2,0,(box[2]+box[3])/2);top.scale.set(box[1]-box[0]+.1,1,box[3]-box[2]+.1)
      const n=gate.n;wide.rotation.y=Math.atan2(n[0],n[1]);wide.scale.set(90,1,55);wide.position.set((gate.a[0]+gate.b[0])/2-n[0]*27.55,0,(gate.a[1]+gate.b[1])/2-n[1]*27.55)
      if(renderer){rip?.dispose();rip=makeRipple(box)}was=null;fin=null
    },
    /** 손끝 하나가 닿은 곳을 알린다. 살갗에 닿았으면 누구의 살갗인지 돌려준다. */
    feel(p,slack=.09){
      const big=mom.root.visible&&play.come>.7&&!play.go_?mom.gap(p):9,small=calf.root.visible&&play.hide<.1?calf.gap(p,skin):9,who=play.level<=0?null:small<slack?'calf':big<slack+.05?'mom':null
      if(big<1.7)play.offer(big,mom.gap(head),[p.x,p.y,p.z])
      if(!photo&&offered(p,head,place.eye,small,slack))play.lure(small,[skin.x*place.side,skin.y,skin.z],[p.x,p.y,p.z])
      if(who){const u=(who==='mom'?mom:calf).u.uTouch.value;u.set(p.x,p.y,p.z,Math.max(u.w,.8));play.hear({type:'touch',who,at:{x:p.x,y:p.y,z:p.z}})}return who
    },
    /** 물속에서 움직이는 손이 물을 젓는다. */
    wade(p,speed,dt){if(play.level<=0||p.y>play.level+.03||speed<.12)return false;const k=clamp((speed-.12)/1.6);spare-=dt;if(spare<=0){spare=.033;rip?.drop(p.x,p.z,.07+.05*k,.004+.013*k)}if(speed>.4)play.hear({type:'stir',at:{x:p.x,y:play.level,z:p.z},dt});return true},
    step(dt,eyes=null){
      if(eyes){head.copy(eyes.head);fwd.copy(eyes.fwd);up.copy(eyes.up)}
      time+=dt;play.step(dt);for(const c of play.take())act[c.type]?.(c)
      for(let i=0;i<todo.length;)if(todo[i][0]<=time){const [,f]=todo.splice(i,1)[0];f()}else i++
      // 고래가 부르는 동안 제 몸에서 고리가 번진다
      let amp=0,deep=0;songs=songs.filter(s=>{s.t+=dt;let v=null;for(const n of s.n)if(n[0]<=s.t)v=n;const end=s.n[s.n.length-1][0];if(v&&s.t<end+.3){if(s.v===voices.calf)amp=Math.max(amp,v[2]*s.k);else deep=Math.max(deep,v[2]);if(s.t>=s.next){s.next=s.t+s.v.gap;echo.ring(s.v.at(),{power:(.35+.95*v[2])*s.k,color:shade(v[1]*.8),...s.v.ring})}}return s.t<end+1})
      flash=near(flash,amp,7,dt);boom=near(boom,deep,deep>boom?3:.9,dt);echo.step(dt);mist.step(dt);spray.step(dt)
      // 방과 물
      lit=near(lit,play.dark?0:1,play.dark?26:14,dt);const dark=lit<.001?1:1-lit,L=play.level,tide=play.fill>0&&L<.5&&play.stage==='hush'?1-smooth(.10,.5,L):0,depth=box[3]-box[2],w=water,e=echoU
      w.uTime.value=time%900+7;w.uLevel.value=L;w.uTide.value.set(.244*tide/depth,box[2]+depth*.387);w.uFilm.value=(1-smooth(0,.07,L))*(1-.41*tide)
      w.uWave.value=.010+.010*boom+.008*play.open+(play.stage==='hush'?.016*smooth(.8,2.2,play.fill)*(1-smooth(3.2,4.3,play.fill)):0)
      e.uDark.value=dark;e.uNight.value=play.open;e.uGlow.value=play.glow*(1+.45*flash+.7*boom+.55*play.voice)+flash*.10+boom*.10;roomU.uWet.value=play.wet;roomU.uDeep.value=play.deep;roomU.uMe.value.set(head.x,head.z)
      if(photo)photo.u.uShove.value=play.come>.15?1.3:0
      if(place.city){e.uCityAt.value.set(...place.city.at);e.uCityC.value.setRGB(...place.city.color)}else{e.uCityAt.value.set(-1.2,2.4,-place.far-2.6);const k=smooth(.1,1,play.open);e.uCityC.value.setRGB(.10*k,.17*k,.31*k)}     // 창이 없는 방에서는 벽이 열려야 달빛이 든다
      const beyond=play.open>0||play.deep>0;if(scanned){scanned.phase(beyond);scanned.group.visible=dark>.001||play.wet>.004}sky.visible=beyond;wide.visible=play.open>0&&L>-.03;top.visible=L>-.03&&dark>.01
      // 새끼
      const q=play.pose,u=calf.u;calf.set(facing({x:q.x,y:q.y-play.hide*1.3,z:q.z,yaw:q.yaw,pitch:q.pitch,roll:q.roll,head:[q.hu,q.hs],tail:[q.tu+play.whip,q.ts]},place.side));calf.root.visible=L>0&&play.hide<.98&&!play.away
      u.uSwim.value=play.swim;u.uFlex.value=play.flex;u.uFold.value=.42;u.uBlink.value=clamp(play.blink,-.2,1);u.uPupil.value=1.7-.5*play.glow;u.uSeen.value=Math.max(.34,play.known);u.uPulse.value=well(u.uPulse.value,play.small*.8,dt);u.uTouch.value.w=near(u.uTouch.value.w,0,1.6,dt)   // 불을 끄면 어둠보다 조금 짙은 덩어리로만 있다
      if(play.gaze){const a=play.gaze.at;look.lerp(V(a.x,a.y,a.z),1-Math.exp(-dt*6))}else look.lerp(head,1-Math.exp(-dt*9));calf.look(look,dt,Math.sin(time*.9)*.02)
      // 어미
      const M=mom.u,below=play.pass>0;mom.root.visible=L>0&&(below||play.mom>0&&play.sink<1)
      if(mom.root.visible){
        const n=play.come,go=play.go_>0&&play.dive<.2?1:0;mom.set(facing(below?place.beneath(play.pass,time):place.mother(play.mom,n,play.go_,time,play.dive,play.sink,smooth(0,1,play.palm)),place.side))
        M.uSwim.value+=dt*(below?1.5:.35+go*.7);M.uFlex.value+=dt*(below?.8:.35);M.uFold.value=below?-.28:.62;M.uBlink.value=clamp(play.momEye);M.uPupil.value=mix(1.5,1.75,n);M.uSeen.value=below?1:smooth(0,.4,play.open);M.uDeep.value=play.deep;M.uPulse.value=well(M.uPulse.value,play.pulse,dt);M.uTouch.value.w=near(M.uTouch.value.w,0,1.6,dt)
        if(!below)mom.look(head,dt,Math.sin(time*.7)*.02);const a=mom.spot(1.2,0,0),b=mom.spot(below?12.6:9.5,0,0);roomU.uMomA.value.copy(a);roomU.uMomB.value.copy(b)
        mom.detail(play.go_>.5||play.mom<.2&&!below?'low':fine&&n>.3?'full':'mid')
      }
      // 방 안의 물은 지금 그 물에 있는 몸이 민다
      const big=mom.root.visible&&!below&&play.come>.02,body=big?mom:calf;if(big!==wasBig){was=null;wasBig=big}
      {const a=body.spot(1.2,0,0),b=body.spot(9.5,0,0);if(was&&body.root.visible&&dt>0){const vx=(a.x-was[0].x+b.x-was[1].x)/dt,vz=(a.z-was[0].z+b.z-was[1].z)/dt,k=big?clamp(Math.hypot(vx,vz)*.5)*.0026:clamp(play.speed*2.2)*.0030,f=Math.min(1,.4/Math.max(Math.hypot(vx,vz),.01));rip?.body(a,b,vx*f,vz*f,big?1.15:.42*K(),Math.min(k,.004))}was=[a,b]}   // 재빨리 잠겨도 물이 판판한 벽으로 서지 않게 미는 빠르기에 위끝을 둔다
      {const p=tail(),d=p.clone().sub(fin||p).divideScalar(dt||1),y=p.y-L;if(!(d.length()*dt<.6))d.set(0,0,0);   // 꼬리가 물을 드나들면 물낯이 흔들리고, 나온 꼬리에서는 물이 흘러내린다
        if(fin&&d.y&&y>0!==finY>0){for(const k of [-.75,0,.75]){const q=rim(k);rip?.drop(q.x,q.z,.17,y>0?.022:-.026)}if(play.aim==='fluke'&&y>0)sound?.pour(p);if(play.aim==='under'&&y<0)sound?.slosh(p,.45)}
        soak=y<0?1:Math.max(0,soak-dt/2.4);if(L>0&&y>.03&&d.y&&calf.root.visible)drops.run(rim,190*soak*soak,d,dt);drops.step(dt,L);fin=p;finY=y}
      fogV=fogTo?Math.min(fogTo,fogV+dt*(fogStay?2.2:7*fogTo**4)):fogStay>0?fogV:Math.max(0,fogV-dt*.42);if(fogV>=fogTo){fogTo=0;fogStay=Math.max(0,fogStay-dt)}fog.mesh.visible=fogV>.005;fog.mesh.position.copy(head);fog.u.uFog.value=fogV
      if(sound?.live){sound.ears(head,fwd,up);sound.sink(smooth(.02,-.06,head.y-L));if(L>0)sound.corners(box,L)}
    },
    /** 큰 그림을 그리기 전에 따로 그려 둘 것들: 물결, 물에 비친 몸. views는 눈마다 {camera, x, y, w, h}이고 자리는 화면의 화소다. */
    before(dt,views){
      if(!renderer)return;if(!net){net=true;drawNet(renderer)}rip?.step(renderer,dt);photo?.sync(views[0].camera)
      const W=Math.max(...views.map(v=>v.x+v.w)),H=Math.max(...views.map(v=>v.y+v.h));mirror.uMirAt.value.set(1/W,1/H)
      if(!(calf.root.visible||mom.root.visible&&play.mom>0)||head.y<play.level){if(shown){shown=false;mirror.tMir.value=blank}return}
      const w=Math.ceil(W/2),h=Math.ceil(H/2);target??=new T.WebGLRenderTarget(w,h,{depthBuffer:true});if(target.width!==w||target.height!==h)target.setSize(w,h)
      const to=renderer.getRenderTarget(),xr=renderer.xr.enabled,ms=[calf,mom].map(m=>m.root.children.map(c=>c.geometry));calf.detail(fine?'mid':'low');mom.detail(fine?'mid':'low');renderer.xr.enabled=false;mir.value=1;target.scissorTest=true;renderer.setClearColor(0,0)
      for(const v of views){target.viewport.set(v.x/2,v.y/2,v.w/2,v.h/2);target.scissor.copy(target.viewport);renderer.setRenderTarget(target);const mask=v.camera.layers.mask;v.camera.layers.set(1);renderer.render(scene,v.camera);v.camera.layers.mask=mask}
      mir.value=0;[calf,mom].forEach((m,i)=>m.root.children.forEach((c,j)=>{c.geometry=ms[i][j]}));renderer.setRenderTarget(to);renderer.xr.enabled=xr;mirror.tMir.value=target.texture;shown=true
    },
    /** 고래와 밤바다의 그림 식을 불 켜진 방에서 조금씩 미리 지어 둔다. 한 장에 한 번씩 부르고, 다 되면 true. */
    warm(){
      if(!renderer||warm==='done')return true;if(warm==='wait')return false
      const cam=new T.PerspectiveCamera(90,1,.05,90);cam.position.set(0,1.4,0);cam.layers.enableAll();cam.updateMatrixWorld()
      if(warm==='draw'){ // 한 번은 아주 작게 그려 봐야 첫 장이 멎지 않는다
        const small=new T.WebGLRenderTarget(4,4),xr=renderer.xr.enabled,to=renderer.getRenderTarget(),seen=[];scene.traverse(m=>{seen.push([m,m.visible]);m.visible=true})
        renderer.xr.enabled=false;renderer.setRenderTarget(small);photo?.sync(cam);renderer.render(scene,cam);renderer.setRenderTarget(to);renderer.xr.enabled=xr;for(const [m,v] of seen)m.visible=v;small.dispose();warm='done';return true}
      warm??=[...new Set(calf.textures)];const t=warm.shift();if(t){renderer.initTexture(t);return false}
      warm='wait';renderer.compileAsync(scene,cam).catch(()=>{}).then(()=>{warm='draw'});return false
    },
    /** 화면의 한 점이 가리키는 물낯의 자리 */
    pick(camera,nx,ny){const p=V(nx,ny,.5).unproject(camera).sub(camera.position).normalize(),y=Math.max(play.level,0),t=p.y>-.02?1:(camera.position.y-y)/-p.y;return {x:clamp(camera.position.x+p.x*t,box[0],box[1]),y,z:clamp(camera.position.z+p.z*t,box[2],box[3])}},
    /** 화면의 한 점에서 뻗은 줄이 고래의 살갗에 닿는 자리 */
    reach(camera,nx,ny){const o=camera.position,d=V(nx,ny,.5).unproject(camera).sub(o).normalize(),p=V(0,0,0);for(let t=.35;t<5;t+=.05){p.copy(o).addScaledVector(d,t);const who=calf.root.visible&&play.hide<.1&&calf.gap(p)<.02||mom.root.visible&&play.come>.7&&mom.gap(p)<.03;if(who)return p.clone()}return null},
    dispose(){const kept=new Set(Object.values(water).map(u=>u.value));rip?.dispose();target?.dispose();mirror.tMir.value=blank;scene.traverse(m=>{const l=m.material;if(!l)return;if(!m.userData.g)m.geometry.dispose();for(const u of Object.values(l.uniforms||{}))if(u.value?.isTexture&&!kept.has(u.value)&&!calf.textures.includes(u.value)&&u.value!==blank)u.value.dispose();l.dispose()})}}
  let warm=null,net=false,target=null,shown=false;const blank=mirror.tMir.value;return world
}
