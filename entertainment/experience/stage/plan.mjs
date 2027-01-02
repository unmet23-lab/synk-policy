// The minute, counted in beats of the song, and where everybody stands.
export const BPM=121.98,TEN=10,PHRASE=4
// Three slow rounds, so everybody understands. Then somebody new every two seconds.
export const STARTS=[0,8,16,20,24,28,32,36,40],LEARN=16
export const HUSH=47,DROP=48,UNISON=DROP+16,POSE=DROP+28,GONE=POSE+6
export const seconds=beat=>beat*60/BPM,beats=s=>s*BPM/60
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ease=t=>t*t*(3-2*t)

// Each copy dances its four beats forward, then backward. At the very moment it
// parts from the person, both are in the same pose, so nothing ever jumps.
// t: beats since that dance began.
export function swing(t){const loop=PHRASE*2;t=((t%loop)+loop)%loop;return t<PHRASE?t:loop-t}
// Which dance is being remembered, or was remembered last.
export function round(beat){let k=-1;while(k+1<STARTS.length&&STARTS[k+1]<=beat)k++;return k}
export function recording(beat){const k=round(beat);return k>=0&&beat<STARTS[k]+PHRASE}
export const birth=k=>STARTS[k]+PHRASE
// How many copies are out at this beat.
export const out=beat=>STARTS.filter((_,k)=>beat>=birth(k)).length

// So close that the camera sees no floor, I fill the mirror, and there is nothing to step back on. The others
// stand behind me then, like a choir on its steps: as large as lets ten faces fit, every row a little higher than
// the one in front of it, and the first one so low that the edge of the picture ends it, as it ends me.
// From the soles to the eyes, in body heights. Then five places on a face, seen from between its eyes.
export const EYES=1.035
const FACE=[[-.035,-.03],[.035,-.03],[0,.005],[-.035,.035],[.035,.035]]
// As many places have to be seen for nine to find one each. Nobody gets smaller than half the picture for that,
// or than half of me where I am small myself.
const MANY=11,LEAST=.5
// Whether the hair, the neck or the shoulders of `o` are in front of a place in the picture.
const covers=(o,x,y,wide)=>{const u=Math.abs(x-o.x)*wide/o.tall/(o.room||1),v=(y-o.y)/o.tall+EYES;return (u/.073)**2+((v+.01)/.078)**2<1||v>0&&u<(v>.115?.155:.05)}
const part=(list,hit)=>list.filter(hit).length/list.length
// How much of the face of `a` can be seen behind those in front of it: 0 to 1.
export const shown=(a,front,wide)=>part(FACE,([u,v])=>!front.some(o=>covers(o,a.x+u*a.tall/wide,a.y+(v-EYES)*a.tall,wide)))
// Every place on the steps of the choir. cut: how much of a body the camera sees below the eyes. I hide some of the
// places. The closer I am, and the less room I leave above me, the smaller the others are, until enough can be seen.
// On a phone right before my face there are never enough. Then it is the size that shows most of them.
function steps(me,wide){
  const eye0=me.y-EYES*me.tall,cut=(1-eye0)/me.tall;let best={eye0,cut,top:me.tall,places:[],free:-1}
  for(let top=me.tall;best.free<MANY&&top>LEAST*Math.min(1,me.tall);top*=.97){
    const low=Math.max(eye0,1-cut*top),rise=.1*top,rows=clamp(Math.floor(low/rise+1e-6),1,8),side=.075*top/wide,n=Math.max(2,Math.floor((1-2*side)*wide/(.3*top))),places=[]
    for(let row=0;row<rows;row++)for(let i=row%2/2;i<=n;i++){const tall=top*(1-.05*row),eye=low-row*rise;places.push({x:side+i*(1-2*side)/n,y:eye+EYES*tall,tall,eye})}
    const free=places.length<MANY?-1:places.filter(a=>shown(a,[me],wide)===1).length;if(free>best.free)best={eye0,cut,top,places,free}
  }
  return best
}
// The best free step for somebody who danced at `from`. ends: what it costs to show where the camera cut a body off.
function step(me,from,taken,wide,ends,{eye0,cut,top,places}=steps(me,wide)){
  let best=null
  for(const {eye,...a} of places){
    const {tall}=a;if(taken.some(t=>Math.abs(t.x-a.x)<1e-6&&Math.abs(t.y-a.y)<1e-6))continue
    const front=[me,...taken.filter(t=>t.y>=a.y-1e-6)],end=eye+cut*tall,bare=end>.97?0:part([-.1,0,.1],u=>!front.some(o=>covers(o,a.x+u*tall/wide,end,wide)))
    let cost=(Math.abs(a.x-from.x)*wide*.5+Math.abs(eye-eye0))/top+bare*ends+(1-shown(a,front,wide))*3
    // And whom it would hide in turn.
    for(const t of taken)if(t.y<a.y-1e-6){const f=[me,...taken.filter(o=>o!==t&&o.y>=t.y)];cost+=(shown(t,f,wide)-shown(t,[...f,a],wide))*3}
    if(!best||cost<best.cost-1e-9)best={cost,at:a}
  }
  return best?.at||{x:from.x,y:eye0+EYES*top,tall:top}
}
// Where the feet go when somebody of this height steps back until they are only `tall` high.
const back=(body,tall,floor)=>body.y+floor.foot(tall)-floor.foot(body.tall)
// A copy stays where it was danced, unless somebody is already there. Then it takes the
// nearest open floor: beside the others, or a row further back where it shows between them.
// me: where the person usually is.
export function stand(body,taken,floor,wide,me=body){
  if(!body.whole)return step({...me,room:1.25},body,taken,wide,.25)
  const gap=t=>t*(.33+.08*clamp(wide-1,0,1))/wide,edge=.03
  const crowd=(x,tall)=>taken.reduce((sum,o)=>{
    const off=Math.abs(o.x-x)/gap((o.tall+tall)/2),row=Math.abs(o.tall-tall)/Math.min(o.tall,tall)
    return sum+(row<.1?(off<.95?2+8*(1-off/.95)+(off<.2?30:0):0):off<.5?1.1*(1-off/.5):0)
  },0)
  let best={cost:crowd(body.x,body.tall),x:body.x,tall:body.tall}
  for(let row=0;row<4;row++){
    const tall=body.tall*(1-.14*row),g=gap(tall)
    for(let i=-32;i<=32;i++){
      const x=body.x+i*.25*g;if(x<edge+g*.5||x>1-edge-g*.5)continue
      const cost=Math.abs(x-body.x)*wide/body.tall+row*.42+crowd(x,tall);if(cost<best.cost-1e-6)best={cost,x,tall}
    }
  }
  return {x:best.x,y:back(body,best.tall,floor),tall:best.tall}
}
// All ten in one picture, around the person who moves: ten places side by side, every
// second one a step back, so that each face shows between two shoulders. A narrow screen
// only moves the places closer. Everybody takes the one nearest to where they already are.
export function lineup(center,places,floor,wide){
  if(!center.whole){const free=[],all=steps(center,wide);while(free.length<places.length)free.push(step(center,center,free,wide,1,all));return share(places,free,wide)}
  const n=places.length+1,T=center.tall,u=Math.min(.2*T/wide,.88/n),mid=(n-1)/2;let me=0,best=Infinity
  for(let i=0;i<n;i++){const over=Math.max(0,.06-(center.x-i*u))+Math.max(0,center.x+(n-1-i)*u-.94),cost=over*20+Math.abs(i-mid)*.01;if(cost<best-1e-9){best=cost;me=i}}
  const free=[];for(let i=0;i<n;i++){const d=Math.abs(i-me);if(!d)continue
    const tall=T*(d%2?.75-.008*d:.9-.008*d);free.push({x:clamp(center.x+(i-me)*u,.02,.98),tall,y:back(center,tall,floor)})}
  return share(places,free,wide)
}
function share(places,free,wide){
  const pairs=[],out=[],used=new Set()
  places.forEach((p,i)=>free.forEach((s,j)=>pairs.push([Math.abs(p.x-s.x)*wide+Math.abs(p.tall-s.tall)*1.5,i,j])))
  for(const [,i,j] of pairs.sort((a,b)=>a[0]-b[0]))if(!out[i]&&!used.has(j)){out[i]=free[j];used.add(j)}
  return out
}
// They change places on the way into the last part, dancing.
export const forming=beat=>ease(clamp((beat-UNISON+2)/3.4,0,1))
export const between=(a,b,t)=>b&&t>0?{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,tall:a.tall+(b.tall-a.tall)*t}:a
// Where a copy is while it steps aside.
export function slide(from,to,beat,born){
  const t=ease(clamp((beat-born)/1.5,0,1)),mix=(a,b)=>a+(b-a)*t
  return {x:mix(from.x,to.x),y:mix(from.y,to.y),tall:mix(from.tall,to.tall)}
}
