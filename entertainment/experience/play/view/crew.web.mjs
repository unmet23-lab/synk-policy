// The friends adrift in the harbour, and the small boat that fetches them. A
// raft drifts in and somebody calls, the rescued one hops onto the deck, those
// already there move up, and everybody rides along to the end.
import {T} from './common.web.mjs'
import {Card,onRaft,aboard,emptyRaft} from './friends.web.mjs'
import {Still} from './layers.web.mjs'
import {cells} from './quay-cells.web.mjs'
import {cells as spray} from './spray-cells.web.mjs'
import {mix,ease,clamp,approach} from '../logic/base.web.mjs'

const HOP=.46,FLOAT=.085
// The boat from behind, in a turn and from the side: which picture, how much of
// its height the near rail takes, and where they stand on deck: the middle, the
// room each one takes, the front row, the row behind and how the deck slopes.
// Measured in boat heights from the waterline in the middle.
const VIEWS={
  back:{cell:cells.boat,rail:.335,mid:0,gap:.275,near:.255,far:.44},
  turn:{cell:cells.turn,rail:.315,mid:.035,gap:.25,near:.250,far:.42,fall:-.10},
  side:{cell:cells.side,rail:.395,mid:-.46,gap:.325,near:.325,far:.385,one:true}
}
// Three in front, and two behind who look out between them. From the side all
// of them stand along the rail.
const ROW=[0,3,2,4,1]
const spot=({mid,gap,near,far,fall=0,one},i,n)=>{
  const line=ROW.filter(k=>k<n&&(one||k<3)),x=!one&&i>2?i*2-7:(line.indexOf(i)-(line.length-1)/2)*2
  return [mid+x*gap/2,(i>2?far:near)+x*gap/2*fall]
}
// Whatever swims is cut off where the water is, however it leans and sinks.
function afloat(s){
  const m=s.node.material;s.u.uSea={value:-99}
  m.vertexShader='varying vec2 vP;varying float vY;void main(){vP=position.xy;vec4 w=modelMatrix*vec4(position,1.);vY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}'
  m.fragmentShader=m.fragmentShader.replace('void main(){','varying float vY;uniform float uSea;void main(){').replace('c.rgb*=uLight;','c.a*=smoothstep(uSea-.05,uSea+.06,vY);c.rgb=mix(c.rgb*uLight,vec3(.03,.09,.13),.55*smoothstep(uSea+.34,uSea,vY));')
  return s
}
export class Boat {
  constructor(parent,shared,map,foam,order){
    const still=(o,ay=FLOAT)=>new Still(parent,shared,map,cells.boat,o,{high:1,ay})
    this.mirror=still(order-1);this.hull=afloat(still(order));this.rail=afloat(still(order+3,0))
    this.wash=new Still(parent,shared,foam,spray.haze,order+4,{high:1,ay:.42});this.wash.u.uLight.value.set(1.05,1.18,1.26)
    this.nodes=[this.mirror,this.hull,this.rail,this.wash].map(s=>s.node)
    this.view='back';this.flip=false;this.seat=ROW.map(()=>[0,.25]);this.show(false)
  }
  show(on){for(const n of this.nodes)n.visible=on}
  // sea: how high the water stands around it, sank: how much of it is lost.
  render({x,y,size,turn,speed,side,light,lift,sea,sank=0,crew,dt,t}){
    const fast=Math.abs(speed),view=side?'side':fast>(this.view==='turn'?2.6:4.4)?'turn':'back'
    this.view=view
    if(view==='side')this.flip=false
    else if(fast>.8)this.flip=speed>0
    const {cell,rail}=VIEWS[view],[u,v,w,h,aspect]=cell,flip=this.flip&&view==='turn'
    for(const s of [this.hull,this.mirror]){s.u.uCell.value.set(u,v,w,h);s.aspect=aspect;s.flip=flip;s.high=size}
    this.rail.u.uCell.value.set(u,v+h*(1-rail),w,h*rail);this.rail.aspect=aspect/rail;this.rail.flip=flip;this.rail.high=size*rail
    for(const s of [this.hull,this.rail])s.u.uLight.value.set(...light)
    // The rail is cut from the same picture and turns about the same point.
    this.hull.place(x,y,{turn});this.rail.place(x,y,{turn,py:FLOAT/rail})
    const wet=clamp(1-lift*.55)*clamp(1-sank*1.6)
    this.mirror.u.uAlpha.value=.34*wet;this.mirror.u.uLight.value.set(light[0]*.34,light[1]*.44,light[2]*.56);this.mirror.u.uSway.value=.05
    this.mirror.place(x,y-lift*1.9+.02*size,{turn:-turn,squash:-.62})
    this.hull.u.uSea.value=this.rail.u.uSea.value=sea
    this.wash.u.uAlpha.value=approach(this.wash.u.uAlpha.value,lift<.2?.42+Math.min(.4,fast*.05):0,lift<.2?6:22,dt)
    this.wash.high=size*(side?.42:.36);this.wash.place(x-speed*.03*size,sea+.045*size,{size:(side?2.0:1.15)*(1+.05*Math.sin(t*3.1)),squash:.8})
    for(const [i,s] of this.seat.entries()){
      if(i>=crew)continue
      const [sx,sy]=spot(VIEWS[view],i,crew),tx=flip?-sx:sx
      s[0]=approach(s[0],tx,dt?14:0,dt);s[1]=approach(s[1],sy,dt?14:0,dt)
      if(!dt){s[0]=tx;s[1]=sy}
    }
    const c=Math.cos(turn),q=Math.sin(turn)
    this.places=this.seat.map(([sx,sy])=>[x+(sx*c-sy*q)*size,y+(sx*q+sy*c)*size])
  }
}
export class Crew {
  constructor(scene,shared,map,quay,foam,order){
    this.sheet=map.image
    const card=(o)=>{const c=new Card(scene,map);c.node.renderOrder=o;c.material.depthTest=false;return c}
    this.lamp=new Still(scene,shared,quay,cells.glow,order-5,{high:1,ay:.5});this.lamp.u.uAdd.value=1
    this.pool=new Still(scene,shared,quay,cells.glow,order-6,{high:1,ay:.5});this.pool.u.uAdd.value=1
    this.wake=card(order-4);this.raft=card(order-3)
    this.boat=new Boat(scene,shared,quay,foam,order)
    this.cards=[order+1,order+1.2,order+2,order+.5,order+.7].map(card)
    this.nodes=[this.lamp,this.pool].map(s=>s.node).concat(this.wake.node,this.raft.node,this.cards.map(c=>c.node),this.boat.nodes)
    this.tint=new T.Color();this.reset()
  }
  reset(){this.now=this.left=this.hail=this.guest=null;this.riders=[];this.bob=0;this.lastY=null}
  // row: the height of the water he sails on. size: of the boat, big: of the friends.
  render(camera,g,{t,dt,row,size,big,x,y,turn,speed,sea=row,sank=0,side=false,light=[.78,.88,1.02],swell=0,on=true,calm=false}){
    if(this.round!==g.takes||this.game!==g){this.round=g.takes;this.game=g;this.reset()}
    const live=on&&(g.stage==='boat'||g.stage==='win'||g.stage==='lost')
    this.boat.show(on)
    // Whoever is on the list and not on the deck is just coming over.
    if(!g.hull)for(const r of this.riders)r.gone||=1e-6
    else for(const who of g.met.slice(this.riders.length))this.riders.push({who,age:this.now?.who===who||live&&g.t-g.guest?.at<HOP?0:HOP+1,gone:0,x:this.now?.who===who?this.now.x:g.x,turn:this.riders.length*3})
    // One raft at a time: it drifts in, waits for the blow and drifts off again.
    const next=live&&g.stage==='boat'&&g.hull?g.adrift:null
    if(this.now&&(this.now.who!==next||this.turn!==g.impacts.length)){
      this.left={who:g.met.includes(this.now.who)?null:this.now.who,flip:this.now.who==='bito',x:this.now.x,age:0};this.now=null
    }
    this.turn=g.impacts.length
    if(next&&!this.now)this.now={who:next,x:g.buoy,age:0}
    const float=y=>y+.05*Math.sin(t*2.3)+swell,back=row+.30*size,far=row+1.05*size
    this.tint.setRGB(...light);for(const c of [this.raft,this.wake,...this.cards])c.material.color.copy(this.tint)
    this.hail=null
    const n=this.now
    this.raft.node.visible=this.lamp.node.visible=this.pool.node.visible=!!n
    if(n){
      n.age+=dt
      const come=ease(n.age/.5),py=float(mix(far,back,come)),flip=n.who==='bito',s=big*mix(.62,1,come)
      this.raft.show(onRaft(n.who,Math.floor(t*8)%8))
      this.raft.material.opacity=clamp(n.age*5)
      this.raft.place(camera,n.x,py,0,s,{turn:.045*Math.sin(t*1.8)})
      const lit=.74+.26*Math.sin(t*5.2)
      this.lamp.u.uLight.value.set(.62,1,.78);this.lamp.u.uAlpha.value=come*(.50+.24*lit);this.lamp.high=s*(1.0+.2*lit);this.lamp.place(n.x+(flip?.62:-.62)*s,py+1.19*s)
      this.pool.u.uLight.value.set(.30,.72,.52);this.pool.u.uAlpha.value=come*(.34+.16*lit);this.pool.high=s*4.4;this.pool.place(n.x,py-.12*s,{squash:.36})
      this.hail={who:n.who,x:n.x,y:py+s*1.36,z:0}
    }
    const w=this.left
    this.wake.node.visible=!!w&&live
    if(w){
      w.age+=dt
      const away=clamp(w.age/1.15)
      if(w.who)this.wake.show(onRaft(w.who,Math.floor(t*8)%8))
      else this.wake.show(emptyRaft,w.flip)
      this.wake.material.opacity=1-ease((away-.3)/.7)
      this.wake.place(camera,w.x,float(mix(back,far,away*away)),0,big*mix(1,.66,away*away),{turn:w.who?.045*Math.sin(t*1.8):.16*Math.sin(w.age*9)*(1-away)})
      if(away>=1)this.left=null
    }
    const lift=Math.max(0,y-row)
    if(on)this.boat.render({x,y,size,turn,speed,side,light,lift,sea,sank,crew:this.riders.length,dt,t})
    // Passengers lift off their feet for a moment when the boat drops.
    const vy=dt>0?(y-(this.lastY??y))/dt:0
    this.lastY=y;this.bob=approach(this.bob,clamp(-vy*.05,0,.36),16,dt)
    this.guest=null
    let top=-99
    for(const c of this.cards)c.node.visible=false
    for(const [i,r] of this.riders.entries()){
      r.age+=dt
      if(r.gone)r.gone+=dt/.95
      if(!live||r.gone>=1)continue
      const card=this.cards[i],scale=big*.80,u=clamp(r.age/HOP),jump=Math.sin(u*Math.PI)
      const land=r.age>HOP?Math.exp(-(r.age-HOP)*7)*Math.cos((r.age-HOP)*21):0,p=this.boat.places[i]
      let px=mix(r.x,p[0],u),py=mix(back+.3,p[1],u)+jump*1.5+(u<1||calm?0:this.bob+.035*Math.abs(Math.sin(t*3.3+r.turn)))
      if(r.gone){
        // Everybody leaves in a direction of his own and comes down in the water.
        px+=[-2.4,2.4,g.x<0?4:-4,-3.5,3.3][i]*r.gone;py+=[2.7,2.7,3.7,4.4,3.3][i]*Math.sin(r.gone*Math.PI)-.5*size*r.gone**2
      }
      card.node.visible=true
      card.show(aboard(r.who,Math.floor(t*8+r.turn)%8))
      card.material.opacity=1-ease((r.gone-.84)/.16)
      card.place(camera,px,py,0,mix(big,scale,u),{tall:1+.13*jump-.2*land,turn:turn*(u<1?u:1)*.9+(r.gone?.5*r.gone:0)})
      if(r.gone)continue
      const crown=py+mix(big,scale,u)*1.18
      if(u===1)top=Math.max(top,crown)
      // The newest one is talking already on the way over.
      if(r.who===(g.guest?.who??r.who))this.guest={who:r.who,x:px,z:0,y:crown}
    }
    // The words go over everybody's head, whoever says them.
    if(this.guest)this.guest.y=Math.max(this.guest.y,top)
  }
}
