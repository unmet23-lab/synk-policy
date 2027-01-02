// Snow in the air: what the board throws up, what a landing blows away, what falls off
// a branch, and the flakes that drift between us. All of it is photographed powder.
import {clamp,mix} from './view.mjs'
const names=['snow0','snow1','snow2','snow3','snow4','snow5','snow7']
// The same numbers every time, so that the film snows as the ride did.
function dice(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
export class Powder {
  constructor(spots,most=150){this.spots=Object.fromEntries(names.map(n=>[n,spots[n]]));this.most=most;this.bits=[];this.rnd=dice(7);this.flow=0;this.drift=[]}
  add(kind,p){
    const s=this.spots[kind],turn=p.turn??this.rnd()<.5,part=turn?[s[0]+s[2],s[1],-s[2],s[3]]:s.slice(0,4)
    if(this.bits.length>=this.most)this.bits.shift()
    this.bits.push({age:0,life:1,vs:0,vy:0,vz:0,grow:1,thick:.8,fall:2.2,drag:1.6,shade:1,front:false,...p,part,wide:s[4]})
  }
  // A burst around a spot: out to both sides and up.
  burst({s,y,z=0,vs=0,power=1,n=18,wide=1.6,high=2.6,front=.4}){
    const r=this.rnd
    for(let i=0;i<n;i++){
      const side=r()*2-1,k=.5+r()*.8
      this.add(['snow0','snow4','snow2','snow3','snow0'][i%5],{s:s+side*wide*.5,y:y+r()*.25,z:z+(r()-.5)*.8,vs:vs+side*wide*2.4*power*k,vy:high*power*k*1.3,vz:(r()-.35)*1.6,size:mix(.35,.9,r())*mix(.7,1.2,power),grow:mix(1.3,2.4,r()),life:mix(.55,1.25,r())*mix(.8,1.2,power),thick:mix(.5,.95,r()),front:r()<front})
    }
  }
  // While the board is on the snow it throws a tail of powder.
  tail(dt,{s,y,v,lean=0,deep=0}){
    this.flow+=dt*clamp(v/9)*(26+Math.abs(lean)*38+deep*22);const r=this.rnd
    while(this.flow>1){
      this.flow--;const edge=Math.abs(lean),k=r()
      this.add(k<.4?'snow1':k<.7?'snow3':k<.86?'snow5':'snow0',{turn:true,s:s-mix(.25,.75,r()),y:y+.02+r()*.06,z:mix(-.18,.22,r()),vs:v*mix(.30,.62,r()),vy:mix(.5,1.9,r())*(1+edge*1.1),vz:mix(-.5,.6,r()),size:mix(.16,.42,r())*(1+edge*.9+deep*.5),grow:mix(1.9,3.4,r()),life:mix(.32,.72,r()),thick:mix(.45,.85,r())*clamp(v/8),front:r()<.32})
    }
  }
  // Threads of cloud from open hands.
  thread(s,y,z,v){const r=this.rnd;this.add(r()<.5?'snow3':'snow5',{turn:true,s,y,z,vs:v*.72,vy:.1,size:.10,grow:2.8,life:.55,thick:.30,fall:.1,drag:.6})}
  // A few flakes keep us company, some near the camera and some behind. They also come along when
  // the mountain is over and my place leaps back into the room.
  flakes(n,s,y,v,dt,wide){
    const r=this.rnd;while(this.drift.length<n){const z=mix(-4,1.5,r());this.drift.push({s:s+(r()*2-1)*wide,y:y+r()*3.4-1.2,z,sway:r()*6,size:mix(.8,1.9,r())*(z>.35?.55:1),turn:r()<.5,thick:mix(.35,.8,r())})}this.drift.length=Math.min(this.drift.length,n)
    for(const d of this.drift){d.y-=dt*(.42+d.size*.12);d.s+=dt*(v*.18+Math.sin(d.sway+=dt)*.25);const off=Math.abs(d.s-s);if(off>wide+1){d.s=off>wide*3+3?s+(r()*2-1)*wide:d.s+Math.sign(s-d.s)*(wide*2+2);d.y=y+r()*3.6-1}if(d.y<y-1.8)d.y+=4.2;if(d.y>y+3.2)d.y-=4.2}
  }
  step(dt){
    for(const b of this.bits){b.age+=dt;const k=Math.exp(-b.drag*dt);b.vs*=k;b.vz*=k;b.vy=b.vy*k-b.fall*dt;b.s+=b.vs*dt;b.y+=b.vy*dt;b.z+=b.vz*dt}
    this.bits=this.bits.filter(b=>b.age<b.life)
  }
  // Rows for the graphics chip, seen from `from`. front: between me and the camera.
  rows(from,front){
    const out=[];for(const b of this.bits){if(b.front!==front)continue;const t=b.age/b.life,h=b.size*mix(1,b.grow,1-(1-t)**2),a=b.thick*Math.min(1,b.age*22)*(1-t)**1.25;out.push([b.s-from,b.y-h*.42,b.z,h,...b.part,b.wide,b.shade,.6,a])}
    return out
  }
  // The flakes between us. The lower third of their picture holds one big lump, and the same
  // lump again and again would give the picture away.
  drifting(from,front){const [x,y,w,h,wide]=this.spots.snow7,up=.66;return this.drift.filter(d=>(d.z>.35)===front).map(d=>[d.s-from,d.y,d.z,d.size*up,d.turn?x+w:x,y,d.turn?-w:w,h*up,wide/up,1.25,.3,d.thick*.8])}
}
