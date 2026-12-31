// The Han River, looking west on a clear late afternoon. Photographs stand at their
// real distances, the bridges were lit in Blender (art/hangang_bridge.py) and the
// water mirrors all of it. Everything reads and writes display colours.
import {T,noiseGLSL} from './common.web.mjs'
import {random,clamp} from '../logic/base.web.mjs'
import {cells} from './hangang-cells.web.mjs'

// The photograph of the sky: where its waterline and its sun are, and how much of
// the world its width covers (tangent units, one step ahead of the eye).
const WIDE=2.1,HIGH=WIDE*9/16,WATERLINE=.7694,SUN=[.4545,.5994]
export const sunward=new T.Vector3((SUN[0]-.5)*WIDE,(WATERLINE-SUN[1])*HIGH,-1).normalize()
export const river=map=>({
  uSky:{value:map},uPlate:{value:new T.Vector4(.5,WATERLINE,WIDE,HIGH)},uSun:{value:sunward.clone()},
  uGrade:{value:new T.Vector3(1,1,1)},uReach:{value:760}
})
export const airGLSL=`
uniform sampler2D uSky;uniform vec4 uPlate;uniform vec3 uSun,uGrade;uniform float uReach;
vec2 skyAt(vec3 d){
  vec2 q=uPlate.xy+vec2(d.x,-d.y)/max(-d.z,.04)/uPlate.zw;
  return vec2(1.-abs(1.-mod(q.x,2.)),clamp(q.y,.002,.998));
}
// The colour that distance fades to: the sky just over the city, at that bearing.
vec3 air(vec3 d){return textureLod(uSky,skyAt(vec3(d.x,-d.z*.085,d.z)),5.).rgb;}
vec3 far(vec3 c,vec3 to,float k){float l=length(to);return mix(c,air(to/l),1.-exp(-l*k/uReach));}
`
const world='varying vec3 vW;'

// ── Sky, and the city from above once he has flown through the clouds
export function heavens(parent,shared,above){
  const u={...shared,uAbove:{value:above},uUp:{value:0},uOn:{value:0},uDim:{value:0},uTop:{value:new T.Vector4(.4636,.341,2.3,2.3*9/16)}}
  const m=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:`varying vec3 vRay;void main(){
      vRay=transpose(mat3(viewMatrix))*vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
      gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`varying vec3 vRay;uniform sampler2D uAbove;uniform float uUp,uOn,uDim,uTime;uniform vec4 uTop;`+noiseGLSL+airGLSL+`
    void main(){
      vec3 d=normalize(vRay);
      vec3 c=texture2D(uSky,skyAt(d)).rgb;
      if(uUp>0.){
        // One photograph of the ground, flown over: what lies nearer moves faster.
        vec2 s=vec2(d.x,-d.y)/max(-d.z,.05);
        if(s.y>0.)s/=1.+uOn*s.y;
        vec2 q=uTop.xy+s/uTop.zw;
        float x=1.-abs(1.-mod(q.x,2.));
        vec3 a=texture2D(uAbove,vec2(x,clamp(q.y,.003,.997))).rgb;
        // The sun keeps moving on the river, and the river keeps moving under it.
        float lit=smoothstep(.02,.10,s.y)*smoothstep(.10,.34,a.r-a.b*.72)*smoothstep(.34,.06,abs(q.x-.4636+s.y*.02));
        a*=1.+lit*(.62*noise(q*vec2(620.,900.)+vec2(uTime*1.1,uTime*2.3))+.5*noise(q*vec2(1500.,1900.)-uTime*2.1)-.52);
        // The score is written over the water, so the light there steps back for it.
        a*=1.-uDim*smoothstep(.10,.42,s.y)*(.45+.55*lit);
        c=mix(c,mix(a,textureLod(uAbove,vec2(x,.03),6.).rgb*mix(.86,1.,smoothstep(-.25,.05,q.y)),smoothstep(.09,.0,q.y)),uUp);
      }
      gl_FragColor=vec4(c*uGrade+dust(),1.);
    }`})
  const node=new T.Mesh(new T.PlaneGeometry(2,2),m)
  node.renderOrder=-999;node.frustumCulled=false;node.u=u;parent.add(node);return node
}

// ── Photographs standing in the landscape. One draw, back to front.
export class Cards {
  constructor(parent,shared,map,count,order,near=false){
    const g=this.geo=new T.BufferGeometry(),n=count*4,index=[]
    this.max=count;this.n=0
    this.pos=new T.BufferAttribute(new Float32Array(n*3),3);this.uv=new T.BufferAttribute(new Float32Array(n*2),2)
    this.more=new T.BufferAttribute(new Float32Array(n*4),4);this.tint=new T.BufferAttribute(new Float32Array(n*3),3)
    for(const [k,v] of Object.entries({position:this.pos,uv:this.uv,more:this.more,tint:this.tint})){v.setUsage(T.DynamicDrawUsage);g.setAttribute(k,v)}
    for(let i=0;i<count;i++)index.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3)
    g.setIndex(index)
    this.u={...shared,uSheet:{value:map}}
    this.node=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.u,transparent:true,depthTest:!near,depthWrite:false,premultipliedAlpha:true,side:T.DoubleSide,
      vertexShader:world+`attribute vec4 more;attribute vec3 tint;uniform float uTime;varying vec2 vUv;varying vec4 vMore;varying vec3 vTint;
      void main(){vUv=uv;vMore=more;vTint=tint;vW=position;
        vW.x+=more.x*(sin(uTime*1.25+position.z*.31+position.x)+.5*sin(uTime*2.7+position.x*3.));
        gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader:world+'varying vec2 vUv;varying vec4 vMore;varying vec3 vTint;uniform sampler2D uSheet;'+noiseGLSL+airGLSL+`
      void main(){
        ${near?'':'if(vW.y<0.)discard;'}
        vec4 c=texture2D(uSheet,vUv,-.35);
        float a=c.a*vMore.z;
        if(a<.012)discard;
        vec3 o=far(c.rgb*vTint,vW-cameraPosition,vMore.y);
        // What stands in the water is wet and dark at its foot.
        o*=mix(1.,.42,vMore.w*smoothstep(.34,.0,vW.y));
        gl_FragColor=vec4((o*uGrade+dust())*a,a);
      }`}))
    this.node.renderOrder=order;this.node.frustumCulled=false;parent.add(this.node)
  }
  begin(){this.n=0}
  // x, y: the middle of its foot. h: how tall it stands.
  put(cell,x,y,z,h,{wide=1,flip=false,haze=1,sway=0,alpha=1,foot=0,tint=ONE,lean=0}={}){
    if(this.n>=this.max||alpha<=.004)return
    const c=cells[cell],w=h*c[4]*wide*.5,i=this.n++*4,e=.0006
    const l=c[0]+e,r=c[0]+c[2]-e,t=c[1]+e,b=c[1]+c[3]-e
    for(let j=0;j<4;j++){
      const up=j>1,right=j&1,n=i+j
      this.pos.setXYZ(n,x+(right?w:-w)+(up?lean*h:0),y+(up?h:0),z)
      this.uv.setXY(n,(right?1:0)^(flip?1:0)?r:l,up?t:b)
      this.more.setXYZW(n,up?sway*h:0,haze,alpha,foot)
      this.tint.setXYZ(n,tint[0],tint[1],tint[2])
    }
  }
  end(){
    this.geo.setDrawRange(0,this.n*6)
    this.pos.needsUpdate=this.uv.needsUpdate=this.more.needsUpdate=this.tint.needsUpdate=true
  }
}
const ONE=[1,1,1],STRAW=[.98,1.02,.80]

// ── Both banks: a stone embankment, a park with old trees, rows of flats, and
// Namsan and Yeouido behind them where they really are when you head west.
const LONG=640,NEAR=13
export class Shore {
  constructor(parent,shared,map,wall,phone){
    this.wide=phone?25:36
    const r=random(811),W=this.wide,items=this.items=[]
    const add=(s,z,x,y,cell,h,more={})=>items.push({x:s*x,y,z0:z,z:0,cell,h,more:{flip:r()<.5,...more}})
    for(const s of [-1,1]){
      for(let z=0;z<LONG;z+=78+r()*16){
        const i=Math.floor(r()*4)
        add(s,z,W+74+r()*26,2.4,['aptB','aptA','aptD','aptC'][i],[44,29,34,31][i]*(.92+r()*.2),{haze:1.05})
      }
      for(let z=30;z<LONG;z+=104+r()*22)add(s,z,W+168+r()*50,2.4,r()<.6?'aptB':'aptD',56+r()*16,{haze:1.25})
      for(let z=4;z<LONG;z+=12.5+r()*9){
        const k=r(),far=r()<.34,x=W+(far?17+r()*16:6.4+r()*4.2)
        if(k<.30)add(s,z,x,2.7,'willow',10+r()*3.4,{sway:.006})
        else if(k<.62)add(s,z,x,2.7,'zelkova',8.6+r()*3.2,{sway:.0022})
        else if(k<.80)for(let j=0;j<3;j++)add(s,z+j*4.6,x+r()*1.5,2.7,'poplar',13+r()*4,{sway:.004})
        else add(s,z,x-1.5,2.6,'bush',2.6+r()*1.4)
      }
      for(let z=9;z<LONG;z+=15+r()*22){
        add(s,z,W-.6-r()*1.4,-.05,'reed',2.2+r()*1.1,{sway:.016,foot:.6,tint:STRAW})
        if(r()<.45)add(s,z+2.4,W+3.6,1.9,'plume',2.6+r()*1.1,{sway:.02,tint:STRAW})
      }
      // Small islands of reed drift by close to him.
      for(let z=s<0?52:98;z<LONG;z+=104+r()*46){
        const x=phone?14.6:16.4+r()*3
        add(s,z,x+3.1,-.04,'bush',2.1,{foot:.7});add(s,z+1.4,x,-.05,'reed',2.7+r()*.7,{sway:.018,foot:.7,tint:STRAW});add(s,z+2.6,x+2.4,-.05,'reed',2.3+r()*.5,{sway:.018,foot:.7,tint:STRAW})
      }
    }
    this.fixed=phone?[
      {x:292,y:1,at:1120,cell:'namsan',h:158,more:{haze:.42}},{x:-262,y:0,at:2060,cell:'yeouido',h:122,more:{haze:.36,flip:true}}
    ]:[
      {x:418,y:1,at:1160,cell:'namsan',h:206,more:{haze:.42}},{x:-392,y:0,at:2080,cell:'yeouido',h:158,more:{haze:.36,flip:true}}
    ]
    for(const f of this.fixed)items.push(f)
    this.cards=new Cards(parent,shared,map,items.length+4,20)
    this.stone=this.embank(parent,shared,wall)
  }
  embank(parent,shared,wall){
    const W=this.wide,pos=[],uv=[],index=[],kind=[],z0=14,rows=[0,6,12,20,32,50,80,130,220,380,660]
    const strip=(s,a,b,va,vb,k)=>{
      const n=pos.length/3
      for(const d of rows)for(const [x,y,v] of [[...a,va],[...b,vb]]){pos.push(s*x,y,z0-d);uv.push((z0-d)/20.2,v);kind.push(k)}
      for(let i=0;i<rows.length-1;i++){const j=n+i*2;index.push(j,j+1,j+2,j+2,j+1,j+3)}
    }
    for(const s of [-1,1]){strip(s,[W+3.2,2.62],[W+420,3.1],0,1,1);strip(s,[W,-.03],[W+3.6,3.36],1,0,0)}
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('kind',new T.Float32BufferAttribute(kind,1));g.setIndex(index)
    const u={...shared,uWall:{value:wall}}
    const node=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:true,premultipliedAlpha:true,side:T.DoubleSide,
      vertexShader:world+'attribute float kind;varying vec2 vUv;varying float vK;void main(){vUv=uv;vK=kind;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:world+'varying vec2 vUv;varying float vK;uniform sampler2D uWall;uniform float uFlow;'+noiseGLSL+airGLSL+`
      void main(){
        vec4 c;
        if(vK>.5){
          vec2 p=vec2(vW.x,vW.z-uFlow);
          float a=fb(p*.13),b=fb(p*.9);
          float lay=smoothstep(.44,.64,fb(vec2(p.x*.21,p.y*.030)+3.)+.10*(b-.5));
          c=vec4(mix(vec3(.215,.265,.115),vec3(.58,.56,.23),a*.45+b*.30+.28*lay),1.);
          c.rgb*=mix(vec3(.60,.72,.86),vec3(1.10,1.04,.92),lay)*(.90+.2*noise(p*vec2(6.,2.)));
          float path=smoothstep(1.5,1.1,abs(abs(vW.x)-${(this.wide+13).toFixed(1)}-1.6*sin(p.y*.05)));
          c.rgb=mix(c.rgb,mix(vec3(.38,.39,.42),vec3(.70,.65,.56),lay),path);
        }else{
          c=texture2D(uWall,vec2(vUv.x-uFlow/20.2,vUv.y));
          c.rgb*=mix(.45,1.,smoothstep(1.,.86,vUv.y));
        }
        if(c.a<.02)discard;
        gl_FragColor=vec4((far(c.rgb,vW-cameraPosition,1.)*uGrade+dust())*c.a,c.a);
      }`}))
    node.renderOrder=19;node.frustumCulled=false;parent.add(node);return node
  }
  get nodes(){return [this.cards.node,this.stone]}
  render(z){
    for(const it of this.items)it.z=it.at?z-it.at:NEAR-LONG+(((it.z0+z)%LONG)+LONG)%LONG
    this.items.sort((a,b)=>a.z-b.z)
    this.cards.begin()
    for(const it of this.items){
      if(it.z>NEAR-1)continue
      const fade=it.at?clamp(-it.z/140-1):clamp((it.z-NEAR+LONG)/70)
      this.cards.put(it.cell,it.x,it.y,it.z,it.h,{...it.more,alpha:fade})
    }
    this.cards.end()
  }
}

// ── Bridges
export async function bridgeKit(){
  const res=await fetch(new URL('../assets/bridge.bin',import.meta.url).href)
  if(!res.ok)throw Error('bridge '+res.status)
  const b=await res.arrayBuffer(),n=new DataView(b).getUint32(0,true)
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),kit={}
  for(const [name,{at,points,index}] of Object.entries(head)){
    const o=4+n+at,short=new Int16Array(b,o,points*8),bytes=new Uint8Array(b,o,points*16),sign=new Int8Array(b,o,points*16)
    const pos=new Float32Array(points*3),light=new Uint8Array(points*4),side=new Int8Array(points*4)
    for(let i=0;i<points;i++){
      for(let k=0;k<3;k++){pos[i*3+k]=short[i*8+k]/200;light[i*4+k]=bytes[i*16+8+k];side[i*4+k]=sign[i*16+12+k]}
      light[i*4+3]=bytes[i*16+6]*60
    }
    const g=kit[name]=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('light',new T.BufferAttribute(light,4,true));g.setAttribute('side',new T.BufferAttribute(side,4,true))
    const all=new Uint16Array(b.slice(o+points*16,o+points*16+index*2)),big=[]
    g.setIndex(new T.BufferAttribute(all,1))
    // Far away the small parts are thinner than a pixel, so there only the big ones are drawn.
    for(let i=0;i<index;i+=3){
      const [p,q,r]=[all[i]*3,all[i+1]*3,all[i+2]*3],e=[0,1,2].map(k=>pos[q+k]-pos[p+k]),f=[0,1,2].map(k=>pos[r+k]-pos[p+k])
      if(Math.hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0])>.4)big.push(all[i],all[i+1],all[i+2])
    }
    const h=kit[name+'Far']=new T.BufferGeometry();for(const k in g.attributes)h.setAttribute(k,g.attributes[k]);h.setIndex(big)
  }
  return kit
}
// From east to west: Yeongdong, Seongsu, Dongho, Hannam, Banpo, Dongjak, Hangang, Wonhyo.
const BUILD=[['girder',[.96,1.0,1.04]],['decktruss',[1,1,1]],['truss',[1,1.02,1.03]],['girder',[1.2,1.08,.98]],['slim',[1.08,1.08,1.05]],['arch',[.70,.86,1.12]],['arch',[1.04,1.06,1.0]],['haunch',[1,1,1]]]
export const SPAN=14
export class Bridge {
  constructor(parent,shared,kit,b,phone){
    this.b=b
    const [name,paint]=BUILD[b.i],half=b.span+.55,reach=this.reach=phone?6:12,node=this.node=new T.Group(),spans=[],piers=[],m=new T.Matrix4()
    spans.push(m.clone().makeScale(half*2/SPAN,1,1).setPosition(b.x,0,0))
    // From the middle outwards, so that only as many are drawn as the lens can see.
    for(let k=0;k<=reach;k++)for(const s of [-1,1]){
      piers.push(m.clone().makeTranslation(b.x+s*(half+k*SPAN),0,0))
      if(k<reach)spans.push(m.clone().makeTranslation(b.x+s*(half+(k+.5)*SPAN),0,0))
    }
    const gate={value:new T.Vector3(b.x,half,0)},u={...shared,uPaint:{value:new T.Vector3(...paint)},uGate:gate};this.gate=gate.value
    const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
      vertexShader:world+`attribute vec4 light,side;varying vec4 vL;varying vec3 vN,vQ;
      void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vL=light;vN=side.xyz;vQ=vec3(w.x,position.yz);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader:world+'varying vec4 vL;varying vec3 vN,vQ;uniform vec3 uPaint,uGate;uniform float uTime,uCheap;'+noiseGLSL+airGLSL+`
      void main(){
        if(vW.y<0.)discard;
        float kind=vL.a*255./60.;vec3 n=normalize(vN),a=abs(n),c=vL.rgb;
        vec2 q=a.y>.7?vQ.xz:a.x>.7?vQ.zy:vQ.xy;
        vec3 to=vW-cameraPosition;float d=length(to),near=smoothstep(130.,30.,d);
        if(kind<.5)c=pow(c,vec3(.70))*vec3(.97,1.,1.05);else if(kind<1.5)c*=uPaint;
        if(near>.01&&uCheap<.5){
          if(kind<.5){
            // Weathered concrete: broad stains, rain running down, the joints of the forms, the wet foot.
            float broad=fb(q*.31+3.),run=noise(vec2(q.x*1.9,q.y*.16))*.7+noise(vec2(q.x*4.7,q.y*.3))*.3,grain=noise(q*7.3)*.6+noise(q*17.)*.4;
            c*=mix(vec3(1.),vec3(.80+.42*broad)*mix(vec3(1.),vec3(.84,.83,.80)+.34*run,a.y<.5?1.:.3)*(.90+.2*grain),near);
            if(a.y<.5){float j=abs(fract(vQ.y/2.35+.2)-.5)*2.35;c*=1.-.20*near*smoothstep(.05,.0,j);}
            c=mix(c,c*vec3(.46,.52,.44),smoothstep(1.9,.35,vQ.y+.5*broad)*.80);
          }else if(kind<1.5){
            float n1=noise(q*3.);c*=.92+.16*n1;
            c=mix(c,c*vec3(.86,.66,.50),near*smoothstep(.60,.80,noise(q*vec2(1.1,.5))*.7+n1*.3)*.6);
          }
          // Light comes back up off the water and plays under the deck, in torn bands.
          vec2 e=a.y>.5?vec2(vW.x*.30,vW.z*1.5):vec2((vW.x+vW.z)*.22,vQ.y*2.1);
          float net=smoothstep(.56,.86,noise(e+vec2(uTime*.5,uTime*.9))*.62+noise(e*2.3-vec2(uTime*.6,-uTime*.7)+9.)*.42);
          c+=vec3(.62,.44,.20)*net*max(0.,-n.y)*near;
          c+=vec3(.46,.33,.16)*net*(1.-a.y)*smoothstep(6.,.6,vQ.y)*.42*near;
        }else if(kind<.5)c=mix(c,c*vec3(.46,.52,.44),smoothstep(1.6,.5,vQ.y)*.8);
        // The sun comes through one opening only: its two piers and the deck over it are lit.
        if(uGate.z>.002){
        float off=vW.x-uGate.x,rim=abs(off)-uGate.y,into=max(0.,-sign(off)*n.x);
        float lit=smoothstep(1.7,.2,abs(rim))*step(vQ.y,12.6)*(.44*smoothstep(.9,-1.1,rim)+.90*into)*(1.-.35*a.y)*(.72+.28*noise(vQ.xy*vec2(.8,.25)))+max(-n.y,0.)*smoothstep(0.,2.5,-rim)*.34;
        c=mix(c,mix(vec3(1.,.63,.27),vec3(1.,.86,.60),lit)*(.60+.55*dot(vL.rgb,vec3(.5))),clamp(lit*uGate.z,0.,.86));
        }
        c=mix(far(c,to,1.),air(to/d),smoothstep(430.,650.,d));
        gl_FragColor=vec4(c*uGrade+dust(),1.);
      }`})
    for(const [part,list] of [[kit[name],spans],[kit[name+'P'],piers]]){
      const mesh=new T.InstancedMesh(part,mat,list.length)
      list.forEach((q,i)=>mesh.setMatrixAt(i,q));mesh.frustumCulled=false;mesh.renderOrder=2;node.add(mesh)
    }
    ;[this.spans,this.piers]=node.children
    this.full=[kit[name],kit[name+'P']];this.thin=[kit[name+'Far'],kit[name+'PFar']]
    // The low sun stands in the one opening that is his.
    const g=new T.PlaneGeometry(half*2-1.5,12.3);g.translate(b.x,5.9,-6.5)
    this.shine=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...shared,uGate:{value:new T.Vector3(b.x,half-.7,0)}},transparent:true,depthWrite:false,premultipliedAlpha:true,side:T.DoubleSide,
      vertexShader:world+'varying vec3 vP;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:world+'varying vec3 vP;uniform vec3 uGate;uniform float uTime;'+noiseGLSL+airGLSL+`
      void main(){
        float x=(vP.x-uGate.x)/uGate.y,y=vP.y/12.;
        float edge=smoothstep(1.,.55,abs(x)),beam=.62+.38*noise(vec2(vP.x*.9+vP.y*.35,uTime*.24));
        float a=uGate.z*edge*(exp(-max(y,0.)*2.1)*.95+.20)*beam*smoothstep(1.03,.86,y);
        gl_FragColor=vec4(vec3(1.,.80,.50)*a,a*.38);
      }`}))
    this.shine.renderOrder=30;node.add(this.shine);parent.add(node)
  }
  render(z,on,camera){
    const at=z-this.b.z,node=this.node,far=Math.max(4,camera.position.z-at+6)
    node.position.z=at;node.visible=at<camera.position.z+6&&at>-660
    const seen=Math.min(this.reach,Math.ceil((far*Math.tan(camera.fov*.00873)*camera.aspect+Math.abs(camera.position.x-this.b.x))/SPAN+.3))
    this.spans.count=1+seen*2;this.piers.count=2+seen*2
    ;[this.spans,this.piers].forEach((n,i)=>{at>-210?n.layers.enable(1):n.layers.disable(1);n.geometry=(at>-180?this.full:this.thin)[i]})
    const d=-at;this.gate.z=on*clamp((d+4)/8)*clamp((420-d)/120);this.shine.visible=d>6&&d<300
    this.shine.material.uniforms.uGate.value.z=on*clamp((d-6)/26)*clamp((300-d)/130)*.70
  }
}

// ── Water
// Waves come from a wind spectrum, so they have every size at once, and the texture
// also keeps how rough each spot is after the distance has blurred it.
function waves(n=256){
  const r=random(4093),gauss=()=>Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.2832*r()),size=24,dk=2*Math.PI/size,L=.62
  const amp=[new Float32Array(n*n),new Float32Array(n*n)],fields=[]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const kx=(i<n/2?i:i-n)*dk,kz=(j<n/2?j:j-n)*dk,k=Math.hypot(kx,kz)
    if(!k)continue
    const along=kz/k,p=Math.exp(-1/(k*L)**2)/k**4*(along*along*.86+.14)*(along>0?1:.35)*Math.exp(-((k*.028)**2)),a=Math.sqrt(p)
    amp[0][j*n+i]=a*gauss();amp[1][j*n+i]=a*gauss()
  }
  for(const f of [()=>[0,1],(kx)=>[kx,0],(kx,kz)=>[kz,0]]){
    const re=new Float32Array(n*n),im=new Float32Array(n*n)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const kx=(i<n/2?i:i-n)*dk,kz=(j<n/2?j:j-n)*dk,[a,b]=f(kx,kz),o=j*n+i
      // height as it is, slopes turned a quarter
      re[o]=b*amp[0][o]-a*amp[1][o];im[o]=b*amp[1][o]+a*amp[0][o]
    }
    fft2(re,im,n);fields.push(re)
  }
  const [h,sx,sz]=fields,rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length),ks=1/Math.sqrt((rms(sx)**2+rms(sz)**2)/2),kh=1/rms(h)
  const data=new Uint8Array(n*n*4),put=v=>Math.round(clamp(v)*255)
  for(let i=0;i<n*n;i++){const x=sx[i]*ks,z=sz[i]*ks;data[i*4]=put(x/8+.5);data[i*4+1]=put(z/8+.5);data[i*4+2]=put(h[i]*kh/8+.5);data[i*4+3]=put((x*x+z*z)/16)}
  const t=new T.DataTexture(data,n,n,T.RGBAFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}
function fft2(re,im,n){
  const a=new Float32Array(n),b=new Float32Array(n),bits=Math.log2(n),rev=new Uint16Array(n),c=new Float32Array(n/2),s=new Float32Array(n/2)
  for(let i=0;i<n;i++)for(let k=0;k<bits;k++)rev[i]|=(i>>k&1)<<(bits-1-k)
  for(let i=0;i<n/2;i++){c[i]=Math.cos(2*Math.PI*i/n);s[i]=Math.sin(2*Math.PI*i/n)}
  const run=(at,step)=>{
    for(let i=0;i<n;i++){a[i]=re[at+rev[i]*step];b[i]=im[at+rev[i]*step]}
    for(let w=2;w<=n;w*=2)for(let i=0;i<n;i+=w)for(let j=0;j<w/2;j++){
      const q=j*n/w,p=i+j,o=p+w/2,x=a[o]*c[q]-b[o]*s[q],y=a[o]*s[q]+b[o]*c[q]
      a[o]=a[p]-x;b[o]=b[p]-y;a[p]+=x;b[p]+=y
    }
    for(let i=0;i<n;i++){re[at+i*step]=a[i];im[at+i*step]=b[i]}
  }
  for(let j=0;j<n;j++)run(j*n,1)
  for(let i=0;i<n;i++)run(i,n)
}
// The same eye again, under the surface, looking up at what the water shows.
export class Mirror {
  constructor(layer,w,h,{linear=null,cheap=null}={}){
    this.linear=linear;this.cheap=cheap;this.cam=new T.PerspectiveCamera();this.cam.matrixAutoUpdate=false;this.cam.layers.set(layer);this.view=new T.Matrix4()
    this.rt=new T.WebGLRenderTarget(w,h,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter})
  }
  draw(renderer,scene,camera){
    const c=this.cam
    c.matrix.copy(camera.matrixWorld).premultiply(DOWN).multiply(BACK);c.projectionMatrix.copy(camera.projectionMatrix);c.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    c.near=camera.near;c.far=camera.far;c.updateMatrixWorld(true)
    this.view.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();renderer.getClearColor(clear)
    if(this.linear)this.linear.value=1;if(this.cheap)this.cheap.value=1
    renderer.setClearColor(0,0);renderer.setRenderTarget(this.rt);renderer.render(scene,c)
    if(this.linear)this.linear.value=0;if(this.cheap)this.cheap.value=0
    renderer.setRenderTarget(old);renderer.setClearColor(clear,alpha)
  }
  destroy(){this.rt.dispose()}
}
const DOWN=new T.Matrix4().makeScale(1,-1,1),BACK=new T.Matrix4().makeScale(-1,1,1),clear=new T.Color()

export class Water {
  constructor(parent,shared,back,self){
    this.wave=waves()
    const u=this.u={...shared,uWave:{value:this.wave},uBack:{value:back.rt.texture},uSelf:{value:self.rt.texture},uMirror:{value:back.view},uMirrorSelf:{value:self.view},
      uDrift:{value:new T.Vector4()},uDeck:{value:[0,1].map(()=>new T.Vector4(-999,0,5,0))},uHit:{value:[0,1,2,3].map(()=>new T.Vector4(0,0,99,0))},
      uMe:{value:new T.Vector4(0,9,0,0)},uReady:{value:0},uWake:{value:0},uChop:{value:1}}
    // Rows get longer with the distance, so nothing far away loses precision.
    const pos=[],index=[];let d=-18
    for(let i=0;i<30;i++){const w=60+Math.max(0,d)*2.6;pos.push(-w,0,-d,w,0,-d);if(i)index.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1);d+=6*1.27**i}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index)
    this.node=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,depthTest:false,depthWrite:false,
      vertexShader:world+'void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:world+`uniform sampler2D uWave,uBack,uSelf;uniform mat4 uMirror,uMirrorSelf;uniform vec4 uDrift,uDeck[2],uHit[4],uMe;uniform float uTime,uFlow,uReady,uWake,uChop;`+noiseGLSL+airGLSL+`
      vec2 on(mat4 m,vec3 d,out float ok){
        vec4 q=m*vec4(d,0.);vec2 v=q.xy/max(q.w,1e-4)*.5+.5;
        vec2 e=smoothstep(vec2(0.),vec2(.03),v)*smoothstep(vec2(0.),vec2(.03),1.-v);ok=q.w>0.?e.x*e.y:0.;return v;
      }
      // How much of the sun a bridge keeps from this spot.
      float shade(vec4 k,vec3 w){
        float run=w.z-k.x;if(run<0.||k.w<=0.)return 0.;
        float h=run*uSun.y/-uSun.z,x=w.x-run*uSun.x/uSun.z,soft=.12+run*.007;
        float deck=smoothstep(11.7-soft,11.9+soft,h)*(1.-smoothstep(14.4-soft,14.7+soft,h));
        float e=abs(x-k.y)-k.z;if(e>0.)e=mod(e+7.,14.)-7.;
        float pier=(1.-smoothstep(.95-soft,.95+soft,abs(e)))*(1.-smoothstep(11.2,12.,h));
        return max(deck,pier)*k.w;
      }
      // Foam: a white patch at first, then threads that the current draws out and tears.
      float lace(vec2 p,float full){
        vec2 w=vec2(noise(p*.9+3.),noise(p*.9+17.))*1.5;
        float a=1.-abs(2.*noise(p*vec2(2.7,1.05)+w)-1.),b=1.-abs(2.*noise(p*vec2(6.1,2.3)-w.yx)-1.);
        return smoothstep(.90-full*.62,1.02-full*.20,a*.58+b*.46)*(.55+.55*noise(p*15.));
      }
      float glint(vec3 V,vec3 l,vec2 s,float v){
        vec3 h=normalize(V+l);vec2 t=-h.xz/h.y-s;
        return exp(-dot(t,t)/(2.*v))/(6.2832*v);
      }
      void main(){
        vec3 V=cameraPosition-vW;float d=length(V);V/=d;
        vec2 p=vec2(vW.x,vW.z-uFlow);
        float gust=.62+.86*(noise(p*.017+uTime*.02)*.68+noise(p*.043-uTime*.03)*.32);
        vec4 a=texture2D(uWave,p/24.+uDrift.xy),b=texture2D(uWave,mat2(.86,.51,-.51,.86)*p/6.1+uDrift.zw),c=texture2D(uWave,p/79.-uDrift.yx*.4);
        vec2 sa=(a.xy-.5)*8.,sb=mat2(.86,-.51,.51,.86)*((b.xy-.5)*8.),sc=(c.xy-.5)*8.;
        float A=.074*gust*uChop,B=.052*gust*uChop,C=.030*uChop;
        vec2 s=sa*A+sb*B+sc*C;
        float lost=max(0.,a.w*16.-dot(sa,sa))*A*A+max(0.,b.w*16.-dot(sb,sb))*B*B+max(0.,c.w*16.-dot(sc,sc))*C*C;
        float crest=(a.z-.5)*5.+(b.z-.5)*2.6;
        // Close by the wind also draws ripples no longer than a finger.
        vec4 f1=texture2D(uWave,p/2.7+uDrift.wz*2.,-1.),f2=texture2D(uWave,p/4.9-uDrift.zx,-1.);
        float close=smoothstep(26.,4.,d),fine=f1.z+f2.z;
        s+=((f1.xy-.5)*8.*.034+(f2.yx-.5)*8.*.026)*gust*uChop*close;
        // Where he has just been. Never a clean ring: the wind has it in pieces at once.
        float foam=0.;
        for(int i=0;i<4;i++){
          vec4 h=uHit[i];if(h.z>3.)continue;
          vec2 q=p-h.xy;q.y*=.62;float r=length(q);if(r>5.+h.z*8.)continue;
          float tear=fb(p*.9+h.xy)*1.5+.35;
          float e=r-h.z*3.6*tear,band=.42+h.z*.7;
          s+=q/(r+.3)*e/band*exp(-e*e/(band*band))*.55*h.w*exp(-h.z*1.5);
          float spot=exp(-r*r/(.9+h.z*4.5)*tear)*h.w,left=exp(-h.z*2.4);
          foam+=spot*lace(p,spot*left)*(.25+.75*left)*smoothstep(3.,1.8,h.z);
        }
        // The stone draws a thin torn line behind it while it skims.
        vec2 m=vec2(vW.x-uMe.x,vW.z-uMe.z);
        if(uWake>.01&&abs(m.x)<4.&&m.y>-.2){
          float along=max(m.y,0.),open=.20+along*.17,line=abs(abs(m.x)-open*(.8+.5*noise(p*.8)));
          float trail=uWake*exp(-along*.24)*(exp(-line*line*22.)+.55*exp(-m.x*m.x/(open*open)*2.));
          foam+=trail*lace(p,trail*.8);s.x+=trail*sign(m.x)*.2;
        }

        vec3 N=normalize(vec3(-s.x,1.,-s.y));
        float rough=sqrt(.5*lost+.00012+.00002*d);
        float cosv=max(dot(N,V),0.);
        float F=.02+.98*pow(1.-cosv,5.*exp(-2.2*rough))/(1.+20.*pow(rough,1.5));
        vec3 R=reflect(-V,N);R.y=abs(R.y)+rough*1.15;R=normalize(R);
        vec3 sky=textureLod(uSky,skyAt(R),1.+14.*rough).rgb;
        vec3 flatR=vec3(-V.x,V.y,-V.z);float ok;
        vec2 uv=on(uMirror,normalize(mix(flatR,R,mix(.30,.62,smoothstep(8.,60.,d)))),ok);
        vec4 thing=textureLod(uBack,uv,.6+9.*rough)*ok;
        vec3 seen=sky*(1.-thing.a)+thing.rgb;

        // Looking down into it: green-blue and dark, lighter where the sun comes through a crest.
        vec3 body=mix(vec3(.055,.125,.175),vec3(.125,.265,.315),clamp(.42+crest*.16,0.,1.));
        body+=vec3(.05,.085,.06)*clamp(crest*.5,0.,1.)*pow(max(0.,dot(-V.xz,uSun.xz)),3.);
        vec3 col=mix(body,seen,clamp(F*1.05+.05,0.,1.));
        col*=1.-.30*thing.a*(1.-F);

        // The sun on the waves.
        float hide=max(shade(uDeck[0],vW),shade(uDeck[1],vW));
        float v2=.5*lost+.00030+.0000012*d;
        float gl=glint(V,uSun,s,v2)*.15*(1.-hide)*mix(smoothstep(.86,1.34,fine),1.,smoothstep(12.,130.,d)*.72);
        // Light that falls through his opening leads up to it.
        float lane=0.;
        for(int i=0;i<2;i++){
          float run=vW.z-uDeck[i].x;
          if(run>1.&&uDeck[i].w>0.){
            vec3 l=normalize(vec3(uDeck[i].y,3.4,uDeck[i].x-10.)-vW);
            lane+=glint(V,l,s,v2*1.6+.0022)*.075*uDeck[i].w*smoothstep(170.,50.,run)*smoothstep(1.,7.,run)*mix(smoothstep(.80,1.28,fine),1.,smoothstep(16.,90.,d)*.6);
          }
        }
        lane=1.-exp(-lane);col=mix(col,mix(vec3(.94,.60,.27),vec3(1.,.90,.66),lane),lane*.88);
        float g=1.-exp(-gl);
        col=mix(col,mix(vec3(.98,.70,.40),vec3(1.,.97,.89),smoothstep(.2,.95,g)),g);

        // Himself, coming up to meet him. The nearer he is, the calmer the picture.
        float mine;vec2 at=on(uMirrorSelf,normalize(mix(flatR,R,mix(.05,.26,clamp(uMe.y*.34,0.,1.)))),mine);
        vec4 me=textureLod(uSelf,at,.4+clamp(uMe.y,0.,3.)*.55)*mine;
        float keep=.80*(1.-foam*.6);
        vec3 him=pow(max(me.rgb/max(me.a,.02),0.),vec3(.4545));
        col=mix(col,him*vec3(.70,.78,.84)+col*.10,me.a*keep);

        // The stone keeps the sky off the water below it, so the eye knows how high he is.
        {vec2 o=m*vec2(1.,.72);float up=max(uMe.y,0.);col*=1.-.42*exp(-dot(o,o)*1.15/(1.+up*.55))*exp(-up*.20);}

        // When it is time the waves under his feet catch gold, the way they catch the sun.
        if(uReady>.003){
          vec2 o=m*vec2(1.,.60);float r=length(o)*(.86+.34*noise(p*.9+uTime*.5));
          float facet=smoothstep(-.55,1.45,(s.y*.9+abs(s.x)*.35)/(A+B)+(fine-1.)*1.3);
          float core=exp(-r*r*.62),wide=exp(-r*r*.17);
          float heat=uReady*(core*(.34+.80*facet)+wide*facet*facet*.86);
          // Deep amber where it only just catches, nearly white on the edge of a wave.
          vec3 gold=mix(mix(vec3(.80,.40,.09),vec3(1.,.73,.27),smoothstep(.16,.52,heat)),vec3(1.,.95,.76),smoothstep(.55,1.02,heat));
          col=mix(col,gold,smoothstep(.02,.50,heat)*.96);
        }
        if(foam>.004)col=mix(col,vec3(.93,.95,.955),clamp(foam,0.,1.)*.88);
        col=far(col,-V*d,.55);
        gl_FragColor=vec4(col*uGrade+dust(),1.);
      }`}))
    this.node.renderOrder=-500;this.node.frustumCulled=false;parent.add(this.node);this.next=0
  }
  hit(x,flow,power=1){const h=this.u.uHit.value[this.next++%4];h.set(x,-flow,0,power)}
  clear(){for(const h of this.u.uHit.value)h.z=99}
  step(t,dt){
    for(const h of this.u.uHit.value)h.z+=dt
    this.u.uDrift.value.set((t*.006)%1,(t*.030)%1,(t*.017)%1,(t*-.052)%1)
  }
  destroy(){this.wave.dispose()}
}
