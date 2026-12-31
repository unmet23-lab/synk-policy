// Photographs and baked pictures, stacked in depth. These materials read and
// write display colours, so what was photographed is what is seen. Nothing here
// uses the depth buffer: every layer is told its order.
import {T,noiseGLSL} from './common.web.mjs'

export async function picture(name,{wrap=false}={}){
  const map=await new T.TextureLoader().loadAsync(new URL('../assets/'+name,import.meta.url).href)
  map.colorSpace=T.NoColorSpace;map.flipY=false;map.anisotropy=4
  if(wrap)map.wrapS=T.RepeatWrapping
  return map
}
// A phone has fewer pixels to fill and less memory to hold them.
export const small=()=>Math.min(innerWidth,innerHeight)<700

export const layer=(uniforms,fragmentShader,more={})=>new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:false,depthWrite:false,premultipliedAlpha:true,side:T.DoubleSide,
  vertexShader:'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vP;uniform float uTime;'+noiseGLSL+fragmentShader,...more})

export function quad(parent,material,order,box=[-.5,-.5,1,1]){
  const [x,y,w,h]=box,geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([x,y,0,x+w,y,0,x,y+h,0,x+w,y+h,0],3))
  geo.setIndex([0,1,2,2,1,3])
  const node=new T.Mesh(geo,material)
  node.renderOrder=order;node.frustumCulled=false;parent.add(node);return node
}

// The far view fills the lens. It is one photograph, moved less than the stage.
// uView is what the camera sees and uLook where it looks, both in stage units.
export function backdrop(parent,u,map,extra){
  const m=layer(u,`
uniform sampler2D uFar;uniform vec2 uView,uLook,uPlate,uAnchor;
vec2 seen(){return (vUv-.5)*uView+uLook;}
vec3 far(vec2 p){
  vec2 q=vec2(uAnchor.x+p.x/uPlate.x,uAnchor.y-p.y/uPlate.y);
  return texture2D(uFar,clamp(q,vec2(.003),vec2(.997))).rgb;
}`+extra,{transparent:false})
  m.vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}'
  m.fragmentShader=m.fragmentShader.replace('varying vec2 vP;','varying vec2 vUv;')
  Object.assign(u,{uFar:{value:map},uView:{value:new T.Vector2(20,12)},uLook:{value:new T.Vector2()},
    uPlate:{value:new T.Vector2(24,13.5)},uAnchor:{value:new T.Vector2(.5,.5)}})
  const node=new T.Mesh(new T.PlaneGeometry(2,2),m)
  node.renderOrder=-999;node.frustumCulled=false;parent.add(node);return node
}

// A band of real fog, repeated sideways. Row 0 is thin wisps, row 1 thick billows
// that stay solid below. uBand is its foot and its top in stage units. uPart is a
// place where something pushes the fog aside: x, y, how wide, how much.
export function fog(parent,shared,map,{row,order,low,high,span,alpha=1,tone=[.97,.975,.97],deep=[.66,.755,.81],speed=.2,wide=70,floor=-30}){
  const u={...shared,uMist:{value:map},uBand:{value:new T.Vector4(low,high,span,row)},uAlpha:{value:alpha},uPart:{value:new T.Vector4(0,0,1,0)},
    uShift:{value:0},uTone:{value:new T.Vector3(...tone)},uDeep:{value:new T.Vector3(...deep)},uSpeed:{value:speed},uLit:{value:new T.Vector3(1,1,1)}}
  const m=layer(u,`
uniform sampler2D uMist;uniform vec4 uBand,uPart;uniform float uAlpha,uShift,uSpeed;uniform vec3 uTone,uDeep,uLit;
float band(float x,float y,float s){
  return texture2D(uMist,vec2(x/(uBand.z*s),.5*uBand.w+.5*(1.-clamp(y,.012,.988)))).r;
}
void main(){
  float y=(vP.y-uBand.x)/(uBand.y-uBand.x),x=vP.x+uShift+uTime*uSpeed;
  float heave=.05*sin(vP.x*.23+uTime*.21);
  float a=band(x,y+heave,1.),b=band(x+uTime*uSpeed*.7+9.3,y*1.18-heave-.06,.74),d,lit;
  if(uBand.w>.5){
    d=1.-(1.-a*.82)*(1.-b*.72);
    d=mix(d,1.,smoothstep(.16,-.12,y));
    // Below its own crest the cloud keeps rolling toward us, larger and larger.
    float down=max(0.,-y),fold=band(x*(1./(1.+down*.5))+4.,.30+.42*fract(down*.55),1.35+down*.4);
    lit=smoothstep(.02,.80,mix(a*.72+b*.34+.16*clamp(y,0.,1.),.24+.62*fold,smoothstep(.12,-.35,y)));
  }else{d=a*.7+b*.55;lit=clamp(.45+d*.7,0.,1.);}
  d*=step(y,1.1);
  vec2 q=(vP.xy-uPart.xy)/vec2(uPart.z,uPart.z*.62);
  d*=1.-uPart.w*smoothstep(1.,.35,length(q));
  float k=clamp(d*uAlpha,0.,1.);
  gl_FragColor=vec4((mix(uDeep,uTone,lit)*uLit+dust())*k,k);
}`)
  const top=high+(high-low)*.12,thick=row>.5,node=quad(parent,m,order,[-wide/2,thick?floor:low,wide,top-(thick?floor:low)])
  node.u=u;return node
}

// One picture out of a sheet. at: where its anchor sits, high: its height on the stage.
export class Still {
  constructor(parent,shared,map,cell,order,{high,ax=.5,ay=0,flip=false}={}){
    this.u={...shared,uMap:{value:map},uCell:{value:new T.Vector4(...cell)},uAlpha:{value:1},uBlur:{value:0},
      uLight:{value:new T.Vector3(1,1,1)},uHaze:{value:new T.Vector4(.86,.9,.91,0)},uFoot:{value:new T.Vector2(-99,-98)},uFade:{value:0},
      uSway:{value:0},uAdd:{value:0}}
    const m=layer(this.u,`
uniform sampler2D uMap;uniform vec4 uCell,uHaze;uniform float uAlpha,uBlur,uSway,uAdd,uFade;uniform vec3 uLight;uniform vec2 uFoot;
void main(){
  vec2 q=vP;
  q.x+=uSway*q.y*q.y*(sin(uTime*1.1+q.y*2.+uCell.x*9.)+.6*sin(uTime*2.3+q.x*4.));
  vec2 e=step(vec2(0.),q)*step(q,vec2(1.));
  vec4 c=texture2D(uMap,vec2(uCell.x+clamp(q.x,0.,1.)*uCell.z,uCell.y+(1.-clamp(q.y,0.,1.))*uCell.w),uBlur);
  c.a*=e.x*e.y*uAlpha*mix(1.,smoothstep(uFoot.x,mix(uFoot.x,uFoot.y,.7),q.y),uFade);
  c.rgb*=uLight;
  c.rgb=mix(c.rgb,uHaze.rgb,max(uHaze.a,smoothstep(uFoot.y,uFoot.x,q.y)));
  gl_FragColor=vec4((c.rgb+dust())*c.a,c.a*(1.-uAdd));
}`)
    this.aspect=cell[4];this.ax=ax;this.ay=ay
    this.node=quad(parent,m,order,[0,0,1,1]);this.high=high;this.flip=flip
    this.place(0,0)
  }
  place(x,y,{z=0,turn=0,size=1,squash=1,px=this.ax,py=this.ay}={}){
    const h=this.high*size,w=h*this.aspect*(this.flip?-1:1),n=this.node
    n.scale.set(w/squash,h*squash,1);n.rotation.z=turn
    const s=Math.sin(turn),c=Math.cos(turn),ox=-px*w/squash,oy=-py*h*squash
    n.position.set(x+ox*c-oy*s,y+ox*s+oy*c,z)
    return this
  }
}

// Seeds, leaves, sparks, spray and dust: many small pictures in one draw.
// add 0 is a solid picture, add 1 pure light.
export class Flock {
  constructor(parent,map,cells,count,order,{depth=false}={}){
    this.cells=cells;this.a=Array.from({length:count},()=>({life:0,age:1}));this.next=0
    const g=this.geo=new T.BufferGeometry(),n=count*4,index=[]
    this.pos=new T.BufferAttribute(new Float32Array(n*3),3);this.uv=new T.BufferAttribute(new Float32Array(n*2),2)
    this.tint=new T.BufferAttribute(new Float32Array(n*4),4);this.glow=new T.BufferAttribute(new Float32Array(n),1)
    for(const [k,v] of Object.entries({position:this.pos,uv:this.uv,tint:this.tint,glow:this.glow}))g.setAttribute(k,v)
    for(let i=0;i<count;i++)index.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3)
    g.setIndex(index)
    this.node=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uMap:{value:map}},transparent:true,depthTest:depth,depthWrite:false,premultipliedAlpha:true,side:T.DoubleSide,
      vertexShader:'attribute vec4 tint;attribute float glow;varying vec4 vTint;varying float vGlow;varying vec2 vUv;void main(){vUv=uv;vTint=tint;vGlow=glow;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec4 vTint;varying float vGlow;varying vec2 vUv;uniform sampler2D uMap;void main(){vec4 c=texture2D(uMap,vUv);float a=c.a*vTint.a;gl_FragColor=vec4(c.rgb*vTint.rgb*a,a*(1.-vGlow));}'}))
    this.node.renderOrder=order;this.node.frustumCulled=false;parent.add(this.node)
    this.right=new T.Vector3();this.up=new T.Vector3()
  }
  add(p){
    const a=this.a[this.next++%this.a.length]
    Object.assign(a,{x:0,y:0,z:0,vx:0,vy:0,vz:0,size:.2,grow:0,turn:0,spin:0,cell:'glow',life:1,age:0,fall:0,drag:0,color:[1,1,1],alpha:1,glow:0,rise:.12,wander:0,phase:Math.random()*9},p)
    return a
  }
  clear(){for(const a of this.a)a.life=0}
  step(dt,camera,t=0){
    this.right.set(1,0,0).applyQuaternion(camera.quaternion);this.up.set(0,1,0).applyQuaternion(camera.quaternion)
    const {right:r,up:u,pos,uv,tint,glow}=this
    this.a.forEach((a,i)=>{
      const live=a.age<a.life
      if(live){
        a.age+=dt;const k=Math.exp(-a.drag*dt)
        a.vx*=k;a.vz*=k;a.vy=a.vy*k-a.fall*dt
        a.x+=(a.vx+a.wander*Math.sin(t*.9+a.phase))*dt;a.y+=(a.vy+a.wander*.6*Math.cos(t*1.3+a.phase*2))*dt;a.z+=a.vz*dt
        a.turn+=a.spin*dt;a.size+=a.grow*dt
      }
      const c=this.cells[a.cell]??this.cells.glow,q=live?a.age/a.life:1
      const alpha=live?a.alpha*Math.min(1,q/a.rise)*Math.min(1,(1-q)*2.4):0
      const h=alpha>0?a.size*.5:0,w=h*c[4],s=Math.sin(a.turn||0),o=Math.cos(a.turn||0)
      for(let j=0;j<4;j++){
        const dx=(j&1?w:-w),dy=(j&2?h:-h),x=dx*o-dy*s,y=dx*s+dy*o,n=i*4+j
        pos.setXYZ(n,(a.x||0)+r.x*x+u.x*y,(a.y||0)+r.y*x+u.y*y,(a.z||0)+r.z*x+u.z*y)
        uv.setXY(n,c[0]+(j&1?c[2]:0),c[1]+(j&2?0:c[3]))
        tint.setXYZW(n,...(a.color??[1,1,1]),alpha);glow.setX(n,a.glow||0)
      }
    })
    pos.needsUpdate=uv.needsUpdate=tint.needsUpdate=glow.needsUpdate=true
  }
}
