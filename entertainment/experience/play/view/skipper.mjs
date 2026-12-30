import {T,v3,shape,group,mat,flat,box,sphere,cylinder,align} from './common.mjs'
import {clamp,ease} from '../logic/base.mjs'

// The boot soles stay on the stone. The ankles absorb the landing and the
// knees widen into a crouch before the shoulders do a full rotation.
export function skipper(parent){
  const rig=group(parent)
  const vest=mat(0xf96620,.56,.14,{emissive:0x531705})
  const snow=mat(0xf2f2ea,.62,.09)
  const suit=mat(0x172c43,.54,.24)
  const tape=flat(0xffefba)
  const dark=mat(0x091927,.34,.64)
  const lens=mat(0x214857,.11,.79)
  const jacket=group(rig),helmet=group(jacket,0,.693,-.054)
  sphere(jacket,suit,0,.204,0,.225,.341,.154)
  sphere(jacket,vest,0,.306,0,.27,.273,.18)
  cylinder(jacket,suit,0,.137,0,.204,.198,.061,24).scale.z=.79
  sphere(jacket,vest,0,.271,.113,.208,.194,.083)
  box(jacket,suit,0,.262,.185,.235,.245,.043)
  box(jacket,tape,0,.25,.212,.151,.043,.012)
  for(const s of [-1,1]){
    box(jacket,snow,s*.16,.293,.15,.024,.248,.057).rotation.z=-s*.109
    sphere(jacket,tape,s*.202,.424,.078,.053,.025,.04)
  }
  cylinder(jacket,dark,0,.511,0,.128,.174,.09)
  sphere(helmet,snow,0,.038,0,.23,.237,.249)
  sphere(helmet,dark,0,.009,-.078,.239,.154,.205)
  sphere(helmet,lens,0,.02,-.133,.226,.125,.17)
  sphere(helmet,vest,0,.059,.023,.072,.225,.244)
  box(helmet,tape,0,.001,.248,.21,.042,.018)
  for(const s of [-1,1]){
    sphere(helmet,vest,s*.232,.003,0,.045,.073,.064)
    sphere(helmet,suit,s*.264,.003,0,.018,.043,.044)
  }
  const legs=[],arms=[]
  const part=(fabric,r1,r2)=>cylinder(rig,fabric,0,0,0,r1,r2,1,14)
  for(const s of [-1,1]){
    const boot=group(rig,s*.282,.252,-s*.115)
    sphere(boot,suit,0,.056,-.055,.114,.092,.179)
    sphere(boot,tape,0,.015,-.054,.114,.034,.177)
    sphere(boot,vest,0,.103,.01,.117,.055,.1)
    boot.rotation.y=-s*.306
    legs.push({s,a:part(suit,.101,.12),k:sphere(rig,vest,0,0,0,.112),b:part(snow,.098,.084),boot})
    arms.push({s,a:part(snow,.077,.09),k:sphere(rig,suit,0,0,0,.078),b:part(vest,.072,.064),
      glove:sphere(rig,dark,0,0,0,.084,.09,.104)})
  }
  // Double-sided ripstop pennant streams away from the neck.
  const cloth=new T.PlaneGeometry(1,1,1,16)
  const ribbon=shape(jacket,cloth,flat(0xff5624,{side:T.DoubleSide}))
  ribbon.frustumCulled=false
  return (t,lean,down,stretch,turn)=>{
    const spring=1-ease(down),hip=.792+.284*spring
    jacket.position.set(lean*.134,hip,.065+down*.101)
    jacket.rotation.set(-.26-down*.48+.15*stretch,-.23*lean,-.42*lean)
    helmet.rotation.set(.23+down*.16,-.75*lean+turn,-.16*lean)
    for(const {s,a,k,b,boot} of legs){
      const from=v3(.14*s+lean*.135,hip,.077+down*.108)
      const to=boot.position.clone().add(v3(0,.122,0))
      const middle=from.clone().lerp(to,.5)
      const bend=Math.sqrt(Math.max(.008,.366**2-from.distanceToSquared(to)*.25))
      middle.add(v3(.54*s*bend,0,-.84*bend))
      align(a,from,middle);align(b,middle,to);k.position.copy(middle)
    }
    for(const {s,a,k,b,glove} of arms){
      const start=v3(.218*s,.374,0).applyEuler(jacket.rotation).add(jacket.position)
      const pitch=.28*stretch+.15*spring-.47*down-.32*lean*s
      const middle=start.clone().add(v3(s*.305*Math.cos(pitch),.304*Math.sin(pitch),.085+.042*down))
      const end=middle.clone().add(v3(s*(.264-.124*down),.19*stretch-.12*lean*s,.174*down+.079*Math.sin(t*4.12+s)))
      align(a,start,middle);align(b,middle,end);k.position.copy(middle);glove.position.copy(end)
    }
    const pos=cloth.attributes.position
    for(let i=0;i<pos.count;i++){
      const f=Math.floor(i/2)/16
      pos.setXYZ(i,(i%2-.5)*.088+f*(.098*Math.sin(9*t-5*f)-lean*.45+.33),
        .52+.121*f*Math.cos(11*t-7*f)+.22*f,.066+f*.98)
    }
    pos.needsUpdate=true
    rig.rotation.z=.019*Math.sin(5*t)
  }
}
