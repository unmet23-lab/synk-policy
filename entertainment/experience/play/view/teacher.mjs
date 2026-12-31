// Bito teaches the stage. He shows every move one beat before the player has to
// dance it, looks over to see how it is going, and leaves when the ten perform.
import {v3,shadow,group} from './common.mjs'
import {loadBito,bito} from '../bito.mjs'
import {clamp,ease,mix} from '../logic/base.mjs'
import {BAR,LOOP} from '../logic/ensemble.mjs'

const PI=Math.PI
const swing=b=>Math.tanh(2.2*Math.sin(b*PI))/.976,hit=b=>Math.pow(.5+.5*Math.cos(b*PI*2),2.2)
// b counts beats. edge leans, tuck bends the knees, an arm hangs at 0, points
// out at 1 and up at 2. The first arm is the one on the right of the screen.
// Past 1.6 a hand hides behind the big helmet, so he raises it slanting and leans away.
const moves=[
  b=>({edge:1.35*swing(b),arms:[1.5-.38*swing(b),1.5+.38*swing(b)],tuck:.2*hit(b),eye:'joy'}),
  b=>({edge:1.75*swing(b),arms:[.75,.75],tuck:.16*hit(b)}),
  b=>{const up=((Math.floor(b)%2)+2)%2;return {arms:up?[.2,1.66]:[1.66,.2],edge:up?.95:-.95,tuck:.2*hit(b)}},
  b=>({tuck:.62+.36*hit(b),arms:[.8,.8],fore:[1+.5*swing(b),1-.5*swing(b)],edge:.35*swing(b),nod:.14*hit(b),eye:'focus'}),
  b=>({arms:[.3,1.14+.12*hit(b)],edge:-.95,look:-.7,tuck:.12*hit(b)}),
  b=>({arms:[1.14+.12*hit(b),.3],edge:.95,look:.7,tuck:.12*hit(b),eye:b>3&&b<6?'wink':'ready'}),
  b=>({arms:[.4+.34*hit(b),.4+.34*hit(b)],cock:.1*swing(b),tuck:.1*hit(b+.5),eye:'focus'}),
  b=>({arms:[1.6,1.6],tuck:.62*hit(b),hop:.17*(1-hit(b)),eye:'joy'}),
  b=>({arms:[1.16,1.16],edge:1.75*Math.sin(b*PI/2),tuck:.24}),
  b=>b<4?{arms:[1.2,1.2],spin:ease(b/3.6),tuck:.18*hit(b),eye:'joy'}:
    b<6.6?{arms:Math.floor(b)%2?[1.6,.4]:[.4,1.6],edge:Math.floor(b)%2?-.9:.9,tuck:.3*hit(b*2),eye:'joy'}:
      {arms:[1.62,1.02],edge:-1.15,cock:.12,tuck:.12,eye:'spark'}
]
export class Teacher {
  async init(scene,glowMap){
    await loadBito(new URL('../assets/bito.bin',import.meta.url).href)
    // The second one hangs upside down below the floor, as the dancers' reflections do.
    this.root=group(scene);this.pair=[bito({sky:.22}),bito({sky:.1})]
    for(const b of this.pair){b.deck.visible=false;this.root.add(b.all)}
    this.pair[1].all.scale.y=-.67
    this.base=shadow(this.root,glowMap,0,.009,0,1.75,1.05)
    this.head=v3();this.away=0
  }
  // dist: how far the camera stands. wide: half of what it sees a metre away.
  render(g,{t,dt,home,portrait,film,dist,wide}){
    // The movie is only about the player's ten. He steps out of the picture and
    // is found just as he was when it is done or called off.
    if(film){this.root.visible=false;return}
    const show=g.stage==='show'&&!home,lead=g.stage==='record'&&!home,since=lead?g.next-LOOP:0
    this.away=home?0:show?Math.max(this.away,ease((g.age-2.3)/.7)):Math.max(0,this.away-dt/.62)
    const out=this.away,size=portrait?.77:.98
    this.root.visible=out<1
    if(!this.root.visible){this.talking=null;return}
    const hopping=out>0&&out<1?Math.abs(Math.sin(out*PI*3))*.42:0
    // Leaning with an arm out he reaches almost his own height to the side, and
    // all of it has to be seen, or nobody can follow him.
    const z=portrait?3.2:home?2.2:1.95,edge=(dist-z)*wide-size*(.88+.34*wide)-.07
    this.root.position.set(Math.min(portrait?1.4:home?2.86:2.74,edge)+out*(portrait?2.2:4.4),0,z)
    this.root.scale.setScalar(size)
    let b,p
    if(home){b=t*2;p=moves[[0,2,7,8][Math.floor(b/8)%4]](b%8)}
    else if(lead){b=(g.t-since)*2-(g.shown>g.slot?10:0)+1;p=moves[g.shown](b)}
    else if(show){b=g.t*2;p=g.age<2.3?{arms:[1.6,1.6],tuck:.4*hit(b),hop:.17*(1-hit(b)),eye:'joy'}:{arms:[1.3,1.3],face:PI/2,look:.6,eye:'wink'}}
    // Counting in: a wave hello, then hands on the beat.
    else{b=(g.t-(g.next-BAR))*2;p=b<2.2?{arms:[1.62,.35],wave:1,edge:-.6,cock:.08,eye:'joy'}:{arms:[.8,.8],fore:[1.1,1.1],tuck:.34*hit(b),nod:.1*hit(b),eye:'ready'}}
    // Twice in a move he looks across at the player.
    const glance=lead&&b>4.6&&b<6.4&&g.shown!==4&&g.shown!==5&&g.shown!==9
    const pose={idle:true,edge:0,tuck:0,face:portrait?-.12:-.2,nod:0,cock:0,eye:'ready',...p}
    pose.look=glance?-1.15:p.look??(portrait?-.05:-.1)
    if(glance){pose.nod=.12*hit(b);pose.eye='joy'}
    for(const it of this.pair){
      it.all.rotation.y=(p.spin||0)*PI*2
      it.all.position.y=((p.hop||0)+hopping)*(it===this.pair[1]?-.67:1)
      it.pose(pose,Math.min(dt,.05),t*1000)
    }
    this.base.material.opacity=.82-Math.min(.5,(p.hop||0)+hopping)
    this.root.updateMatrixWorld()
    // His words follow his head, but not every beat of it.
    const top=this.pair[0].top();top.y+=.1*size
    this.head.lerp(top,this.talking?1-Math.exp(-5*dt):1)
    this.talking=out>.05?null:this.head
  }
}
