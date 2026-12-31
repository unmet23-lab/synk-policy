import {T,World} from './common.web.mjs'
import {mix,approach,clamp,ease} from '../logic/base.web.mjs'
import {heightAt,dock,PALM,REACH,PIER} from '../logic/climb.web.mjs'
import {Mongle,sheet} from './friends.web.mjs'
import {picture,backdrop,fog,Still,Flock,small} from './layers.web.mjs'
import {Moru} from './moru.web.mjs'
import {cells} from './valley-cells.web.mjs'

// The photograph: a granite valley at sunrise. Above its top edge the sky
// goes on, so a tall phone never meets the end of the picture.
const valley=`
uniform vec2 uSun;uniform vec3 uGlow,uGrade;uniform float uRays,uHeat;
void main(){
  vec2 p=seen();
  vec3 c=far(p)*uGrade;
  float over=clamp((p.y-uPlate.y*uAnchor.y)/10.,0.,1.);
  c=mix(c,vec3(.36,.60,.73),over*(2.-over)*.85);
  vec2 d=p-uSun;float r=length(d),a=atan(d.y,d.x);
  float rays=noise(vec2(a*7.+3.,uTime*.05))*noise(vec2(a*13.-uTime*.07,4.));
  // The sun warms the air it shines through. Light is mixed in, never piled up to white.
  float heat=uHeat*(.70*exp(-r*r*.085)+.34*exp(-r*.24)+uRays*rays*exp(-r*.13)*smoothstep(.4,3.4,r));
  c=mix(c,uGlow,clamp(heat,0.,.94));
  gl_FragColor=vec4(c+dust(),1.);
}`
// Morning goes on while they climb: pale at first, gold by the last fruit.
const hours=[
  {glow:[1,.957,.862],heat:[.86],grade:[1,1,1],light:[1,1,1],lit:[1,1,1],sunny:.7},
  {glow:[1,.925,.775],heat:[.98],grade:[1.025,.995,.95],light:[1.025,1,.965],lit:[1.01,.995,.97],sunny:1},
  {glow:[1,.865,.640],heat:[1.12],grade:[1.07,.965,.87],light:[1.05,.985,.905],lit:[1.03,.975,.915],sunny:1.35}
]
const LOWEST=1.12
const KEYS=[[1.44,3.83],[0,8.15],[0,9]],STARS=[[8.53,8.17],[-8.53,8.17],[0,8.17]]

export class Climb extends World {
  async init(){
    const scene=this.scene,u=this.u,phone=small()
    this.camera=new T.OrthographicCamera(-10,10,9,-3,.1,110)
    const [far,sheetMap,cloud,giant,mongle]=await Promise.all([picture('valley-far.webp'),picture(phone?'valley-s.webp':'valley.webp'),picture('mist.webp',{wrap:true}),picture(phone?'moru-s.webp':'moru.webp'),sheet('mongle.webp')])
    this.maps=[far,sheetMap,cloud,giant,mongle]
    Object.assign(u,{uSun:{value:new T.Vector2(0,4.9)},uGlow:{value:new T.Vector3()},uGrade:{value:new T.Vector3(1,1,1)},uRays:{value:.4},uHeat:{value:1}})
    backdrop(scene,u,far,valley)
    u.uAnchor.value.set(.5,.62)
    const shared={uTime:u.uTime,uNoise:u.uNoise}
    this.behind=fog(scene,shared,cloud,{row:0,order:2,low:1.4,high:5.4,span:26,alpha:.66,speed:.16,tone:[.975,.98,.965],deep:[.80,.86,.88]})
    this.low=fog(scene,shared,cloud,{row:1,order:3,low:-1.6,high:3.1,floor:-3.2,span:30,alpha:.9,speed:.1,tone:[.955,.965,.96],deep:[.73,.80,.835]})
    this.giant=new Moru(scene,shared,giant,10)
    this.rocks=[-1,1].map(s=>new Still(scene,shared,sheetMap,s<0?cells.rockL:cells.rockR,15,s<0?{high:7.9,ax:.98,ay:1-.1995}:{high:7.9,ax:.0162,ay:1-.2235}))
    for(const rock of this.rocks){rock.u.uHaze.value.set(.80,.855,.88,0);rock.u.uFade.value=1}
    this.front=fog(scene,shared,cloud,{row:1,order:20,low:-1.55,high:1.25,floor:-9.5,span:21,alpha:1,speed:-.24})
    const still=(cell,order,more)=>new Still(scene,shared,sheetMap,cells[cell],order,more)
    this.shade=still('glow',23,{high:.62,ay:.5});this.shade.u.uLight.value.set(.13,.10,.22)
    this.cushion=still('puff',24,{high:1.5,ay:.62})
    this.halo=[0,1].map(()=>{const s=still('glow',24,{high:2.9,ay:.5});s.u.uLight.value.set(1,.90,.68);return s})
    this.fruit=[still('gift',25,{high:1.55,ay:.155}),still('fruit',25,{high:.62,ay:.5})]
    this.mark=still('mark',26,{high:.36,ay:0})
    this.player=new Mongle(scene,mongle,.8);this.player.card.node.renderOrder=30
    this.player.card.material.depthTest=false
    this.air=new Flock(scene,sheetMap,cells,phone?70:130,32)
    this.near=fog(scene,shared,cloud,{row:1,order:40,low:-6.4,high:-1.1,floor:-16,span:18,alpha:.97,speed:.4,tone:[.985,.985,.975],deep:[.62,.725,.79]})
    this.last=fog(scene,shared,cloud,{row:1,order:41,low:-12.5,high:-5.6,span:15,alpha:.97,speed:.6,tone:[.99,.99,.98],deep:[.58,.70,.78]})
    this.pine=still('pine',45,{high:5.6,ax:0,ay:.5});this.grass=still('grass',45,{high:5.2,ax:1,ay:0})
    this.pine.u.uBlur.value=1.1;this.grass.u.uBlur.value=.9;this.pine.u.uLight.value.set(.80,.82,.84);this.grass.u.uLight.value.set(.92,.86,.80);this.grass.u.uSway.value=.018;this.pine.u.uSway.value=.006
    this.hour=0;this.pan=0;this.center=3.7;this.zoom=1;this.span=21.72;this.left=1.42;this.drift=0;this.lift=0;this.got=[0,0,0,0,0,0]
    for(let i=0;i<(phone?12:22);i++)this.seed(true)
  }
  // Dandelion seeds ride the morning air across the valley.
  seed(any){
    const r=Math.random,s=.46+r()*.5
    this.air.add({cell:'seed',x:(any?r()*34-17:-17-r()*3)+(this.pan||0),y:r()*13-1,z:0,vx:.35+r()*.5,vy:.02+r()*.1,size:s,turn:r()*.8-.4,spin:(r()-.5)*.3,life:16+r()*16,rise:.08,wander:.34,alpha:.95,color:[1.24,1.22,1.16],glow:.22})
  }
  burst(x,y,n,{speed=3.4,cell='glow',size=.3,color=[1,.90,.66],glow=.3,fall=3,life=.8,up=1.6}={}){
    for(let i=0;i<n;i++){
      const a=Math.random()*6.283,v=speed*(.3+Math.random()*.7)
      this.air.add({cell,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v+up,size:size*(.5+Math.random()),turn:a,spin:(Math.random()-.5)*7,life:life*(.6+Math.random()*.8),rise:.02,fall,drag:1.6,color,glow})
    }
  }
  puff(x,y,n,spread=1.4,size=1){
    for(let i=0;i<n;i++){
      const s=Math.random()*2-1
      this.air.add({cell:'puff',x:x+s*spread*.5,y:y+Math.random()*.2,vx:s*spread*1.7,vy:.25+Math.random()*.5,size:size*(.5+Math.random()*.6),grow:.7,life:.9+Math.random()*.7,rise:.1,drag:1.7,alpha:.8})
    }
  }
  render(g,{t,dt,aspect,home,reduced,replay,pull}){
    this.frame(t,aspect)
    const u=this.u,cam=this.camera,phone=aspect<1.1,loop=t*(reduced?.32:1)
    const finale=g.stage==='celebrate'?g.age:g.stage==='win'?2.7+(g.rest??0):0
    const rise=ease(finale/2.5),up=2.7*rise
    // When the result comes he makes room for it, and the rocks stay behind below the clouds.
    const settle=g.rest>0?ease(g.rest/1.3):0,sink=finale?ease((finale-.5)/2.3)*7:0
    // Before the game he idles with one hand out, and the first pull lifts it.
    const show=home?Object.assign(Object.create(g),{left:clamp(.10+.035*Math.sin(loop*1.7)+(pull?.left||0)*.9),right:clamp(.06+.03*Math.sin(loop*1.3+1)+(pull?.right||0)*.9)}):g
    const x=home?-PALM+.12:g.x,y=home?heightAt(show,x):g.y+up
    const cut=!!replay&&this.previousCut!==replay
    this.previousCut=replay
    if(cut)this.air.clear()

    // The whole stage on a wide screen. On a tall one the lens stays with the rider.
    const width=clamp(10*Math.pow(aspect/.462,.94),10,Math.max(21.72,13.86*aspect)),w=phone?width:Math.max(21.72,13.86*aspect),h=w/aspect
    const follow=!reduced&&!finale&&(replay||g.endangered)
    const ahead=g.floor&&!g.endangered?clamp((g.waiting?.6:g.handSide||0)*1.1,-1.3,1.3):0
    const edge=Math.max(0,11.1-w/2)
    const drift=home?(phone?-3.1:0):finale?(phone?0:-4.1*settle):phone?clamp(x*.94+ahead,-edge,edge):follow?x*(replay?.83:.45):x*.035
    // On a short phone the result needs the lower half, so they stand a little further off.
    const short=phone?clamp((800-innerHeight)/400):0
    const zoom=home||reduced?1:finale?1+rise*(phone?.12:.34)-settle*(phone?short*.62:.21):replay?(phone?1.12:1.74):g.endangered?(phone?1.06:1.18):g.boost?1.03:1
    const center=home?(phone?3.7:3.7):finale&&!reduced?mix(3.7,phone?6.9:7.6,rise)-settle*(phone?3.15:.7):follow?y+(replay?1.09:phone?.9:2.2):phone?3.9+Math.max(0,y-6.4)*.5:clamp(3.7+(y-4)*.35,3.7,5.3)
    this.pan=cut?drift:approach(this.pan,drift,phone?5.5:follow?9:3,dt)
    this.zoom=cut?zoom:approach(this.zoom,zoom,6,dt)
    this.center=cut?center:approach(this.center,center,follow?9:5,dt)
    if(dt===0){this.pan=drift;this.center=center;this.zoom=zoom}
    cam.left=-w*.5;cam.right=w*.5;cam.top=h*.5;cam.bottom=-h*.5
    cam.position.set(this.pan,this.center+4,26);cam.lookAt(this.pan,this.center,0);cam.zoom=this.zoom;cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const vw=w/this.zoom,vh=h/this.zoom

    // Light
    const hour=clamp(g.round+(g.key?.4:0)+(finale?1:0),0,2);this.hour=cut||dt===0?hour:approach(this.hour,hour,.8,dt)
    const a=hours[Math.min(1,Math.floor(this.hour))],b=hours[Math.min(1,Math.floor(this.hour))+1],k=this.hour-Math.min(1,Math.floor(this.hour))
    const tone=(key,out)=>out.set(...a[key].map((v,i)=>mix(v,b[key][i],k)))
    tone('glow',u.uGlow.value);u.uHeat.value=mix(a.heat[0],b.heat[0],k)*(1+rise*.22);tone('grade',u.uGrade.value);tone('light',this.giant.s.uLight.value)
    u.uRays.value=.30+rise*.8;tone('lit',this.behind.u.uLit.value);for(const f of [this.low,this.front,this.near,this.last])f.u.uLit.value.copy(this.behind.u.uLit.value)
    const deep=phone?.32:.42
    u.uView.value.set(vw,vh);// The higher he rises, the lower the mountains stand.
    u.uLook.value.set(this.pan*deep,3.7+(this.center-3.7)*.5+(phone?.8*rise:1.1*rise+2.3*settle))
    const ph=phone?Math.max(9.4,w*1.5/1.7778):Math.max(h*1.05,w*1.09/1.7778);u.uPlate.value.set(ph*1.7778,ph)
    u.uAnchor.value.set(.5,phone?.452+4.9/ph:.5+3.7/ph)
    // The sun stands on the ridge in the photograph, wherever that is now.
    const sunY=(u.uAnchor.value.y-.452)*ph;u.uSun.value.set(0,sunY)
    const sun=[this.pan-u.uLook.value.x,sunY+this.center-u.uLook.value.y]

    // Layers slide by their distance.
    const slide=(node,d)=>{node.position.x=this.pan;node.u.uShift.value=this.pan*d}
    slide(this.behind,.55);slide(this.low,.7);slide(this.front,1);slide(this.near,1.35);slide(this.last,1.7)
    this.near.position.y=(this.center-3.7)*-.25-(phone?0:.2)+settle*(phone?3.1:1.5);this.last.position.y=(this.center-3.7)*-.5;this.last.visible=phone
    this.front.u.uPart.value.set(0,-.28,2.05,home?0:g.bow)
    this.front.position.y=-up*.5+settle*(phone?3:2.5);this.low.position.y=0
    const cornerX=this.pan-vw/2,cornerY=this.center+vh/2
    // The branch in front draws back when something waits behind it.
    this.aside=cut||dt===0?+(g.round>0):approach(this.aside??0,g.round>0||finale?1:0,1.6,dt)
    this.pine.node.visible=this.grass.node.visible=!replay&&this.aside<.98
    this.pine.high=phone?3.3:4.5;this.grass.high=phone?0.01:5.4
    this.pine.place(cornerX-.5-Math.max(0,this.pan+6)*.12-this.aside*(phone?6:10),cornerY-(phone?4.5:3.5)+this.aside*1.4-(this.center-3.7)*.3,{turn:.05+.012*Math.sin(loop*.8)})
    this.grass.place(this.pan+vw/2+.9+Math.max(0,6-this.pan)*.12+(finale?rise*5:0),this.center-vh/2-1.5)

    // Moru
    const wave=finale?.06*Math.sin(finale*5.2):0
    this.giant.node.position.y=up
    this.giant.render({left:finale?clamp(show.left+wave):show.left,right:finale?clamp(show.right-wave):show.right,bow:home?0:g.bow,look:[x,y-up+.6],t:loop,dt,shake:g.giggle>0&&!home?Math.min(1,g.giggle*1.6):0,
      wide:!home&&(g.endangered||g.window||!!g.boost),shut:!home&&g.giggle>.12,still:reduced,sun:[sun[0],sun[1]-up],sunny:mix(a.sunny,b.sunny,k)})
    const mist=this.giant.s.uFoot.value;mist.set(-1.4-up,.5-up*.7)

    // The low rock comes up out of the fog when he has to cross back.
    const goal=home?1.42:dock(g,-1),before=this.left
    this.left=cut||dt===0||Math.abs(goal-this.left)>7||goal<this.left?goal:approach(this.left,goal,2.1,dt)
    const rumble=reduced?0:clamp((this.left-before)/Math.max(dt,.001)*.012)
    if(rumble>.02&&Math.random()<.5)this.puff(-9.1+Math.random()*2-1,.35,1,1.5,1.7)
    this.rocks[0].place(-PIER+.04+rumble*Math.sin(t*71),this.left-.03-sink)
    this.rocks[1].place(PIER-.04,7.35-.03-sink)
    for(const [i,top] of [this.left-sink,7.35-sink].entries()){
      this.rocks[i].node.visible=sink<6.9
      const rock=this.rocks[i],foot=y=>(y-(top-.03))/7.9+rock.ay
      const low=Math.max(-.9,top-7.9*rock.ay+.05);rock.u.uFoot.value.set(foot(low),foot(low+2.1));rock.u.uLight.value.copy(this.giant.s.uLight.value).multiplyScalar(1.03)
    }

    // The place he waits at, a pool of light and one small sign.
    const n=home||finale||replay?0:g.handSide,spot=g.waiting?0:n
    const there=g.waiting?g.bow>.7:Math.abs(x-n*PALM)<1.5
    const glow=!home&&!finale&&!replay&&(!!n||g.waiting)
    const pool=glow?(g.window?1:g.ready?.80:.52)+.14*Math.sin(loop*5):0
    for(const [part,want,px,py] of [[this.giant.arms[0],spot<0?pool:0,PALM,LOWEST+4.03*g.left],[this.giant.arms[1],spot>0?pool:0,PALM,LOWEST+4.03*g.right],[this.giant.body,spot===0?pool:0,0,mix(7.1,3.4,g.bow)]]){
      const v=part.u.uSpot.value;v.set(px,py-.25,approach(v.z,want,9,dt))
    }
    const pointing=glow&&!g.endangered&&!there&&!g.boost
    // No hand to walk to yet: the sign sits over the fruit he has to pick.
    const keyAt=KEYS[g.round],starAt=STARS[g.round],picking=!home&&!finale&&!replay&&!glow&&!g.key&&!!g.floor&&!g.endangered
    this.mark.u.uAlpha.value=approach(this.mark.u.uAlpha.value,pointing||picking?1:0,14,dt)
    const [mx,my]=picking?[keyAt[0],keyAt[1]+1.02]:[spot*PALM,g.waiting?7.5-3.5*g.bow:heightAt(g,(n||1)*PALM)+.72]
    this.mark.place(mx,my+.13*Math.abs(Math.sin(loop*4)),{size:phone?1.35:1})

    // Fruit
    const bob=(p,i)=>[p[0]+.05*Math.sin(loop*1.4+i),p[1]+.09*Math.sin(loop*2.1+i*2)]
    const keyOn=!home&&!g.key&&!finale,starOn=!home&&!finale&&(g.round!==2||g.key&&g.floor!=='crown')
    for(const [i,on,at] of [[0,keyOn,keyAt],[1,starOn,starAt]]){
      const [fx,fy]=bob(at,i*2+1),f=this.fruit[i]
      f.node.visible=this.halo[i].node.visible=on
      f.place(fx,fy,{turn:(reduced?.4:1)*(i?.10:.16)*Math.sin(loop*1.6+i),py:i?1.15:.72,size:phone?1.12:1})
      this.halo[i].u.uAlpha.value=.50+.14*Math.sin(loop*3+i);this.halo[i].place(fx,fy+.02)
    }
    if(home){this.fruit[0].node.visible=this.halo[0].node.visible=true;const [fx,fy]=bob([1.9,phone?8.6:8.4],1);this.fruit[0].place(fx,fy,{turn:.16*Math.sin(loop*1.6),py:.72});this.halo[0].place(fx,fy)}

    // Mongle
    if(cut)this.player.reset()
    const size=phone?1.5:1.3,hop=finale&&g.stage!=='win'?rise*.5*Math.abs(Math.sin(finale*5)):0,top=y+hop
    const vy=home?0:finale?rise*2.3*Math.cos(finale*5)*Math.sign(Math.sin(finale*5)):g.vy
    this.player.render(cam,{x,y:top-.02,z:.32,size,dt,t:loop,vx:home||finale?0:g.vx,vy,still:reduced,
      floor:home?true:finale?Math.abs(Math.sin(finale*5))<.12:g.floor,
      look:home?.62+.2*Math.sin(loop*.9):finale?0:g.waiting?.12*Math.sin(loop*2):Math.abs(g.vx)>.4?clamp(g.vx*.16,-.7,.7):n*.42,
      eager:home?(pull?.left>.02?0:1):!finale&&g.eager?1:0,hop:home?loop*6:g.hop,
      over:g.giggle>0&&!home?ease((1-g.giggle)*1.31):0,spin:finale?rise:0,
      lean:home?.05*Math.sin(loop*2.3):finale?0:-g.vx*.02-(g.slipping&&!reduced?g.wobble*.42:0)})
    this.player.card.material.color.copy(tint.setRGB(...this.giant.s.uLight.value.toArray()))
    this.tall=size+.12;this.top=top;this.hand=show.left
    this.speaker={x,y:top+size+.18,z:.3};this.handle=home?{x:-PALM+.1,y:heightAt(show,-PALM)-(phone?1.75:1.95)}:null
    const ground=(Math.abs(x)<=REACH?heightAt(show,x):dock(g,x<0?-1:1))+(finale?up:0),gap=clamp(1-(top-ground)/3.4)
    this.shade.node.visible=(Math.abs(x)<=REACH||Math.abs(x)>=PIER)&&!finale
    this.shade.u.uAlpha.value=.62*gap;this.shade.place(x,ground+.04,{squash:.42,size:(phone?2.5:2.1)*(1.25-.35*gap)})

    // Two raised arms gather the fog under a falling friend, and it bounces.
    const s=g.t-g.savedAt,lift=Math.min(g.left,g.right),rebound=s>=0&&s<.84
    const soft=home||finale||g.floor==='crown'?0:rebound?1-ease(s/.84):!g.saved&&lift>.32?ease((lift-.32)*3.6)*(g.endangered?.95:.34):0
    this.cushion.u.uAlpha.value=approach(this.cushion.u.uAlpha.value,soft,20,dt)
    const cx=rebound?g.catchX:g.endangered?x:0,cy=rebound?g.catchY-.3:g.endangered?Math.min(y-.35,.5):-.1
    this.cushion.place(cx,cy,{size:1.5+(rebound?.5*Math.sin(Math.min(1,s/.4)*Math.PI):0),squash:rebound?.7+.4*ease(s/.3):1})

    if(dt>0){
      if(rebound&&s<.2)this.puff(g.catchX,g.catchY-.2,2,2.6,1.1)
      const got=[g.key,g.sparks]
      if(!home&&!replay&&this.had&&(got[0]&&!this.had[0]||got[1]>this.had[1])){
        const p=got[1]>this.had[1]?STARS[Math.min(2,got[1]-1)]:keyAt
        this.burst(p[0],p[1],18);this.burst(p[0],p[1],7,{cell:'seed',size:.6,color:[1.5,1.48,1.38],glow:.4,fall:-.2,life:2.4,speed:2.2,up:.5})
      }
      this.had=got
      if(g.boost&&!home&&Math.random()<.6)this.air.add({cell:'glow',x:x+(Math.random()-.5)*.5,y:y+.2+Math.random()*.5,vy:-.4,size:.5+Math.random()*.34,life:.7,color:[1,.93,.74],glow:.25,alpha:.8})
      if(g.giggle>.93&&!home)this.burst(x,y+.4,3,{cell:'leaf',size:.34,color:[1,.9,.8],glow:0,fall:2.4,life:1.6})
      if(finale&&finale<2.4&&Math.random()<.7)this.burst(Math.random()*6-3,6.6+up,1,{cell:Math.random()<.3?'leaf':'seed',size:.46,color:[1,.97,.9],glow:0,fall:.5,life:3.2,speed:3.2,up:3.2})
      this.drift+=dt
      if(this.drift>(phone?1.6:.9)){this.drift=0;this.seed()}
    }
    this.air.step(dt,cam,loop)
  }
  // Where the fruit was that he has just picked.
  gift(type,g,round){return type==='key'?KEYS[g.round]:STARS[round]}
  // What a finger is on, and how high his hand would be if it went there.
  touch(nx,ny){
    const c=this.camera,x=this.pan+nx*c.right/c.zoom,y=this.center+ny*c.top/c.zoom*1.012,a=Math.abs(x)
    if(a>8.4||y<-1.4||y>9.6)return null
    return {part:a<2.35&&y>1?'head':x<0?'left':'right',hand:(y+.35-LOWEST)/4.03}
  }
  destroy(){super.destroy();for(const m of this.maps??[])m.dispose()}
}
const tint=new T.Color()
