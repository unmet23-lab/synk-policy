// The friends adrift in the harbour. A raft drifts in and somebody calls, the
// rescued one hops onto the boat, and the latest three ride along.
import {T,v3,shape,flat,glow} from './common.mjs'
import {Card,onRaft,aboard,emptyRaft} from './friends.mjs'
import {mix,ease,clamp,approach} from '../logic/base.mjs'

const BOAT=3.53,BACK=2.5,HOP=.46
// The cabin roof first, left and right, then the bow. All in the boat's own space.
const seats=[[-.37,1.03,.26],[.37,1.03,.26],[0,.55,-1.5]]
export class Crew {
  constructor(scene,map,glowMap){
    this.pool=shape(scene,new T.PlaneGeometry(1,1),flat(0x1fe0a0,{map:glowMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    this.pool.rotation.x=-Math.PI/2
    this.lamp=glow(scene,glowMap,0x58ffce,v3(),1.6,.95)
    this.raft=new Card(scene,map);this.wake=new Card(scene,map)
    this.cards=Array.from({length:5},()=>new Card(scene,map,.06))
    this.at=v3();this.sheet=map.image;this.reset()
  }
  reset(){this.turn=0;this.count=0;this.now=this.left=this.hail=this.guest=null;this.riders=[];this.bob=0}
  render(camera,g,{t,dt,boat,big,wave}){
    if(this.round!==g.takes){this.round=g.takes;this.reset()}
    const live=g.stage==='boat'||g.stage==='win'||g.stage==='lost',size=big?2.05:1.36
    // Whatever stands behind the boat's line is moved out a little, so that
    // on screen it is exactly as far to the side as the boat has to go.
    const side=(x,z)=>x*(camera.position.z-z)/(camera.position.z-BOAT)
    if(this.now&&this.turn<g.impacts.length){
      const {who,x}=this.now,saved=g.aboard[g.aboard.length-1]===who
      this.left={who:saved?null:who,flip:who==='bito',x,age:0}
      if(saved){
        const seat=this.count++%seats.length
        for(const r of this.riders)if(r.seat===seat&&!r.gone)r.gone=1e-6
        this.riders.push({who,seat,age:0,gone:0,x,turn:this.count*3})
      }
      this.now=null
    }
    this.turn=g.impacts.length
    if(live&&!this.now&&g.adrift&&g.hull)this.now={who:g.adrift,x:g.buoy,age:0}
    if(!g.adrift||!g.hull)this.now=null
    // A swell lifts the rafts a little before it reaches the boat.
    const swell=wave>0&&wave<1.3?1.05*Math.exp(-(((wave-1)*7.06+BOAT-BACK)**2)*.62):0
    const float=.05+.05*Math.sin(t*2.3)+swell
    this.hail=null
    const n=this.now
    this.raft.node.visible=this.lamp.visible=this.pool.visible=live&&!!n
    if(n&&live){
      n.age+=dt
      const come=ease(n.age/.42),z=mix(BACK-2.6,BACK,come),x=side(n.x,z),flip=n.who==='bito'
      this.raft.show(onRaft(n.who,Math.floor(t*8)%8))
      this.raft.material.opacity=clamp(n.age*5)
      this.raft.place(camera,x,float,z,size,{turn:.045*Math.sin(t*1.8)})
      const lit=.72+.28*Math.sin(t*6.5)
      this.lamp.position.set(x+(flip?.62:-.62)*size,float+1.19*size,z+.05);this.lamp.scale.setScalar(size*(1.7+.5*lit))
      this.lamp.material.opacity=come*(.72+.28*lit)
      this.pool.position.set(x,.075+swell,z+.1);this.pool.scale.set(size*5.4,size*3.1,1)
      this.pool.material.opacity=come*(.7+.3*lit)
      this.hail={who:n.who,x,y:float+size*1.36,z}
    }
    const w=this.left
    this.wake.node.visible=live&&!!w
    if(w){
      w.age+=dt
      const away=clamp(w.age/1.15),z=BACK-3.4*away**2
      if(w.who)this.wake.show(onRaft(w.who,Math.floor(t*8)%8))
      else this.wake.show(emptyRaft,w.flip)
      this.wake.material.opacity=1-ease((away-.35)/.65)
      this.wake.place(camera,side(w.x,z),float,z,size,{turn:w.who?.045*Math.sin(t*1.8):.16*Math.sin(w.age*9)*(1-away)})
      if(away>=1)this.left=null
    }
    // Passengers lift off their seats for a moment when the boat drops.
    const vy=dt>0?(boat.position.y-(this.lastY??boat.position.y))/dt:0
    this.lastY=boat.position.y;this.bob=approach(this.bob,clamp(-vy*.045,0,.34),16,dt)
    boat.updateMatrixWorld()
    if(!g.hull)for(const r of this.riders)r.gone||=1e-6
    this.riders=this.riders.filter(r=>r.gone<1)
    this.guest=null
    let top=0
    this.cards.forEach((card,i)=>{
      const r=this.riders[i]
      card.node.visible=live&&!!r
      if(!card.node.visible)return
      r.age+=dt
      if(r.gone)r.gone+=dt/.62
      const p=boat.localToWorld(this.at.set(...seats[r.seat])),scale=(r.seat<2?.76:.84)*(big?1.5:1)
      const u=clamp(r.age/HOP),jump=Math.sin(u*Math.PI)
      const land=r.age>HOP?Math.exp(-(r.age-HOP)*7)*Math.cos((r.age-HOP)*21):0
      let x=mix(side(r.x,BACK),p.x,u),y=mix(.3,p.y,u)+jump*1.5+this.bob*(u<1?0:1),z=mix(BACK,p.z,u)
      if(r.gone){
        const out=r.seat===1||r.seat===2&&g.x<0?-1:1
        x+=out*2.7*r.gone;y+=(g.hull?1.9:3.4)*Math.sin(r.gone*Math.PI*.8);z-=r.gone
      }
      card.show(aboard(r.who,Math.floor(t*8+r.turn)%8))
      card.material.opacity=1-ease((r.gone-.55)/.45)
      card.place(camera,x,y,z,mix(size,scale,u),{tall:1+.13*jump-.2*land,turn:boat.rotation.z*(u<1?u:1)*.9+(r.gone?-.5*r.gone:0)})
      if(r.gone)return
      const crown=y+mix(size,scale,u)*1.18
      if(u===1)top=Math.max(top,crown)
      // The newest one is talking already on the way over.
      if(r===this.riders[this.riders.length-1])this.guest={who:r.who,x,z,y:crown}
    })
    // The words go over everybody's head, whoever says them.
    if(this.guest)this.guest.y=Math.max(this.guest.y,top)
  }
}
