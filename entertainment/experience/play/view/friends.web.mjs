// SYNK's six friends. Blender bakes the approved models from the sides that
// are seen (art/friends.py), and a card that faces the lens carries the
// picture. Hops, squash and turns are made here, so they stay smooth.
import {T,v3,flat} from './common.web.mjs'
import {clamp,approach} from '../logic/base.web.mjs'

export async function sheet(name){
  const map=await new T.TextureLoader().loadAsync(new URL('../assets/'+name,import.meta.url).href)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

// Where things are in the two sheets, in pixels. fx and fy mark the point the
// friend stands on, unit is one metre. art/friends_pack.py lays them out.
const ROW=['mongle','yuzu','bito','solio','moru','noya']
const spin=k=>({x:k%6*256,y:Math.floor(k/6)*256,w:256,h:256,fx:128,fy:219.9,unit:206.7})
export const onRaft=(who,k)=>({x:k*192,y:ROW.indexOf(who)*192,w:192,h:192,fx:96,fy:156,unit:108.6})
export const aboard=(who,k)=>({x:k*128,y:1152+ROW.indexOf(who)*128,w:128,h:128,fx:64,fy:107.5,unit:79.7})
export const emptyRaft={x:1024,y:1152,w:192,h:192,fx:96,fy:156,unit:108.6}
// The front half turn is baked every 5 degrees, the way round the back every 14.
function side(angle){
  const a=((angle+180)%360+360)%360-180
  return Math.abs(a)<=47?Math.round((clamp(a,-40,40)+40)/5):17+clamp(Math.round(((a<0?a+360:a)-54)/14),0,18)
}

const gaze=v3(),right=v3(),up=v3(),roll=new T.Quaternion(),forward=v3(0,0,1)
export class Card {
  // near lifts the card toward the lens, past whatever it stands among.
  constructor(parent,map,near=.02){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(18),3))
    geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(12),2))
    geo.setIndex([2,1,0,2,3,1,4,3,2,4,5,3])
    this.map=map;this.lie={value:0};this.near={value:near};this.gap=near
    this.material=flat(0xffffff,{map,transparent:true,depthWrite:false,alphaTest:.01})
    // What the picture shows below the feet lies on the ground in front of
    // them. Its depth is read there, so no hem sinks into a floor or a sea.
    this.material.onBeforeCompile=s=>{
      s.uniforms.uNear=this.near;s.uniforms.uLie=this.lie
      s.vertexShader='uniform float uNear,uLie;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        {vec4 p=projectionMatrix*vec4(mvPosition.xy,mvPosition.z+uNear+max(0.,-position.y)*length(modelMatrix[1].xyz)*uLie,1.);
        gl_Position.z=p.z/p.w*gl_Position.w;}`)
    }
    this.node=new T.Mesh(geo,this.material);this.node.frustumCulled=false
    parent.add(this.node)
  }
  show(cell,flip=false){
    if(this.cell===cell&&this.flip===flip)return
    this.cell=cell;this.flip=flip
    const {x,y,w,h,fx,fy,unit}=cell,{width,height}=this.map.image
    const {position,uv}=this.node.geometry.attributes
    const xs=flip?[fx-w,fx]:[-fx,w-fx],us=flip?[x+w,x]:[x,x+w]
    for(const [row,at] of [0,fy,h].entries())for(const i of [0,1]){
      position.setXYZ(row*2+i,xs[i]/unit,(fy-at)/unit,0)
      uv.setXY(row*2+i,us[i]/width,1-(y+at)/height)
    }
    position.needsUpdate=uv.needsUpdate=true
  }
  // turn rolls the card about a point pivot metres above the feet.
  place(camera,x,y,z,size,{tall=1,turn=0,pivot=0}={}){
    const n=this.node
    if(camera.isOrthographicCamera)camera.getWorldDirection(gaze)
    else gaze.set(x,y,z).sub(camera.position)
    this.lie.value=Math.min(9,Math.hypot(gaze.x,gaze.z)/Math.max(.05,-gaze.y))
    // Tilted, one of its sides dips lower than the feet.
    this.near.value=this.gap+Math.abs(Math.sin(turn))*size*.9*this.lie.value
    n.quaternion.copy(camera.quaternion).multiply(roll.setFromAxisAngle(forward,turn))
    n.position.set(x,y,z)
    if(pivot&&turn){
      right.set(1,0,0).applyQuaternion(camera.quaternion);up.set(0,1,0).applyQuaternion(camera.quaternion)
      n.position.addScaledVector(right,Math.sin(turn)*pivot).addScaledVector(up,(1-Math.cos(turn))*pivot)
    }
    n.scale.set(size/Math.sqrt(tall),size*tall,size)
  }
}

// Mongle is wool over air: he lands flat, springs up tall and settles.
export class Mongle {
  constructor(parent,map,near){
    this.card=new Card(parent,map,near)
    this.cells=Array.from({length:36},(_,k)=>spin(k))
    this.reset()
  }
  reset(){this.face=this.squash=this.speed=this.fall=0;this.floor=true}
  // look: where he wants to face in radians, + is the right of the screen.
  // eager: he hops on the spot. hop: where in a hop he is. over: a somersault, 0 to 1. spin: whole turns.
  render(camera,{x,y,z,size,dt,t,vx=0,vy=0,floor=true,look=0,eager=0,hop=0,over=0,spin=0,lean=0,still=false}){
    if(floor&&!this.floor)this.speed-=clamp(-this.fall*.62,0,8.5)
    if(!floor)this.fall=vy
    this.floor=!!floor
    this.face=approach(this.face,look,11,dt)
    const run=floor?Math.min(1,Math.abs(vx)/3.4):0
    const step=Math.abs(Math.sin(hop)),high=Math.max(run*.075,eager*.17)*(still?.3:1)*step
    const goal=floor?(run||eager?(step-.6)*.13:.022*Math.sin(t*2.2)):clamp(vy*.021,-.1,.17)
    for(let left=Math.min(dt,.1);left>0;left-=.008){
      const h=Math.min(left,.008)
      this.speed+=((goal-this.squash)*250-this.speed*13.5)*h;this.squash+=this.speed*h
    }
    const tall=1+clamp(this.squash,-.36,.3)
    this.card.show(this.cells[side((this.face+spin*Math.PI*2)*180/Math.PI)])
    this.card.place(camera,x,y+high*size,z,size,{tall,turn:lean-over*Math.PI*2,pivot:over?size*.47:0})
  }
}
