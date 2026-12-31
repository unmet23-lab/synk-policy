// The ten moves, written once. The keys light up from them, and whoever plays
// along gets the whole pose, not just an arm that goes up. b counts beats.
const PI=Math.PI,up=Math.max
export const swing=b=>Math.tanh(2.2*Math.sin((b+.25)*PI))/.976
export const hit=b=>Math.pow(.5+.5*Math.cos(b*PI*2),2.2)
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
// [lean, crouch, left / right upper arm, forearm, thigh, shin, nod, hop, shrug, turn]
// Arms: 0 hangs, .5 points out, 1 points up. A forearm below 0 folds in to the hip.
const figure=({lean=0,squat=.06,l=.15,r=.15,lf=l+.11,rf=r+.11,sl=0,sr=0,nod=0,hop=0,shrug=0,turn=0})=>[
  lean,squat,l,r,lf,rf,.12+squat*.42+sl,.12+squat*.42+sr,.10+squat*.28+sl*.9,.10+squat*.28+sr*.9,nod,hop,shrug,turn]
const HIP={l:.37,lf:-.27},hip=side=>side?{r:HIP.l,rf:HIP.lf}:HIP
// Letters for the keys: A and D arms, < > lean, v crouch, ^ jump.
export const moves=[
  {pose:b=>{const s=swing(b);return {lean:.50*s,squat:.07+.17*hit(b),l:.90+.17*s,r:.90-.17*s,lf:.97+.20*s,rf:.97-.20*s,nod:.34*s,sl:.05*up(0,s),sr:.05*up(0,-s)}},
    keys:n=>'AD'+(n%2?'<':'>')},
  {pose:b=>{const s=swing(b);return {lean:.95*s,squat:.10+.12*hit(b),...hip(0),...hip(1),nod:.28*s,sl:.07*up(0,s),sr:.07*up(0,-s)}},keys:n=>n%2?'<':'>'},
  {pose:b=>{const s=swing(b),q=.5+.5*s;return {lean:-.42*s,squat:.06+.18*hit(b),r:.14+.83*q,l:.97-.83*q,nod:-.24*s,sl:.05*up(0,-s),sr:.05*up(0,s)}},keys:n=>n%2?'A':'D'},
  {pose:b=>{const s=swing(b);return {squat:.60+.28*hit(b),l:.40,r:.40,lf:.74+.22*s,rf:.74-.22*s,lean:.16*s,nod:.14*s,sl:.03,sr:.03}},keys:()=>'v'},
  {pose:b=>{const h=hit(b);return {l:.40+.10*h,lf:.50,...hip(1),lean:-.50-.22*h,nod:-.75,squat:.06+.15*h,sr:.07}},keys:()=>'A<'},
  {pose:b=>{const h=hit(b);return {r:.40+.10*h,rf:.50,...hip(0),lean:.50+.22*h,nod:.75,squat:.06+.15*h,sl:.07}},keys:()=>'D>'},
  {pose:b=>{const h=hit(b),s=swing(b/2);return {shrug:h,l:.14+.05*h,r:.14+.05*h,lf:.30,rf:.30,squat:.05+.05*(1-h),nod:.16*s,lean:.08*s}},keys:(n,f)=>f<.55?'AD':''},
  {pose:b=>{const u=b-Math.floor(b);return {l:1.02,r:1.02,lf:1.15,rf:1.15,squat:.05+.46*hit(b),hop:.19*Math.sin(PI*Math.min(1,up(0,(u-.16)/.68)))}},keys:(n,f)=>f<.5?'^':''},
  {pose:b=>{const w=Math.tanh(2.2*Math.sin((b+.5)*PI/2))/.976;return {lean:.98*w,l:.50+.20*w,r:.50-.20*w,lf:.50+.23*w,rf:.50-.23*w,sl:.21*up(0,w),sr:.21*up(0,-w),nod:.22*w,squat:.10}},
    keys:(n,f)=>Math.floor((n+f+.25)/2)%2?'<':'>'},
  // Whatever you like: a turn, a flourish and a last pose to hold.
  {free:true,pose:b=>b<4?{turn:ease(b/3.5),l:.52,r:.52,lf:.60,rf:.60,squat:.10+.12*hit(b),sl:.05,sr:.05}:
    b<6.75?{...swing(b)>0?{r:.90,l:.34,lf:.60}:{l:.90,r:.34,rf:.60},lean:-.55*swing(b),squat:.10+.25*hit(b),nod:-.3*swing(b)}:
    {l:.97,lf:1.0,...hip(1),lean:-.40,squat:.11,nod:-.35,sr:.13},keys:(n,f)=>n<1?'^':n<4?'AD':n<7?n%2?'A':'D':'A'}
]
export const model=(k,b)=>figure(moves[k].pose(b))
// Waiting, he already moves to the music.
export const idle=b=>{const s=swing(b/2);return figure({squat:.05+.10*hit(b),lean:.10*s,l:.13,r:.13,lf:.25,rf:.25,nod:.12*s,shrug:.12*hit(b)})}
// Ten in one line open their arms like a fan.
export const fan=(i,b)=>{const u=ease(b/1.5),a=.13+(.12+.088*i-.13)*u;return figure({l:a,r:a,lf:a+.02,rf:a+.02,squat:.05+.03*i*(1-u)*.3})}
export const LENGTH=10 // beats in a move
export function keysAt(k,b){const c=((b+.25)%LENGTH+LENGTH)%LENGTH,n=Math.floor(c);return moves[k].keys(n,c-n)}
const CODE={A:'KeyA',D:'KeyD','<':'ArrowLeft','>':'ArrowRight',v:'ArrowDown','^':'Space'}
export const codes=(k,b)=>[...keysAt(k,b)].map(c=>CODE[c])

const near=(a,b)=>1-ease((Math.abs(a-b)-.20)/.24)
/** What a player on keys or thumbs meant: the parts that fit this move, a little early or late, become the move. Thumbs already hold the hands where they belong, so they are compared with the pose itself. */
export function meant(raw,k,b,thumbs=false){
  const full=model(k,((b%LENGTH)+LENGTH)%LENGTH),free=moves[k].free,out=raw.slice(0,12);while(out.length<14)out.push(0)
  let l=0,r=0,lean=0,low=0,jump=0
  for(const d of [-.4,-.2,0,.2,.4]){
    if(thumbs){
      const m=model(k,Math.max(0,((b%LENGTH)+LENGTH)%LENGTH+d))
      l=up(l,near(raw[2],m[2]));r=up(r,near(raw[3],m[3]));lean=up(lean,near(raw[0]*.5,m[0]*.5));low=up(low,near(raw[1]*.6,m[1]*.6));jump=1
      continue
    }
    const q=keysAt(k,b+d),has=c=>q.includes(c)?1:0
    l=up(l,near(raw[2],has('A')?.944:.18));r=up(r,near(raw[3],has('D')?.944:.18))
    lean=up(lean,near(raw[0]*.6,(has('>')-has('<'))*.6));low=up(low,near(raw[1],has('v')?.86:.05));jump=up(jump,has('^')?near(raw[11]*3,.6):near(raw[11]*3,0))
  }
  if(free)l=r=lean=low=jump=1
  const take=(i,w)=>{out[i]+=(full[i]-out[i])*w},fit=l*r*lean*low*jump
  for(const i of [2,4])take(i,l)
  for(const i of [3,5])take(i,r)
  for(const i of [0,6,7,8,9,10])take(i,lean)
  take(1,low);take(11,jump);take(12,l*r);take(13,free?1:0)
  return {figure:out,fit}
}
export const doing=raw=>Math.abs(raw[0])>.28||raw[1]>.3||raw[2]>.36||raw[3]>.36||(raw[11]||0)>.04
