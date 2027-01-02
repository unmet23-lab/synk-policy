// The camera beside the rider. x runs the way we ride, y is up, z comes toward the
// camera, all in metres, and the rider stands at x = 0.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const TALL=1.7
// tall: tangent of half the picture's height. mid: how far down the picture the horizon lies.
export function lens({eye,yaw=0,tall=.52,aspect=16/9,mid=.5}){
  const s=Math.sin(yaw),c=Math.cos(yaw);return {eye,yaw,mid,aspect,right:[c,0,s],ahead:[s,0,-c],tan1:[tall*aspect,tall]}
}
// Stands where somebody 1.7 m tall, feet at `foot`, fills `size` of the picture's height
// with the feet at (`ax`, `ay`) of it.
export function follow({foot,size=.5,ax=.5,ay=.83,yaw=0,tall=.52,aspect=16/9,mid=.5}){
  const d=TALL/(2*size*tall),v=lens({eye:[0,0,0],yaw,tall,aspect,mid}),x=(2*ax-1)*v.tan1[0]*d,y=(mid-ay)*2*tall*d
  v.eye=[foot[0]-v.right[0]*x-v.ahead[0]*d,foot[1]-y,foot[2]-v.right[2]*x-v.ahead[2]*d];v.away=d;return v
}
// Where a point of the world is in the picture: across, down (0 to 1) and how far away.
export function spot(v,p){
  const q=[p[0]-v.eye[0],p[1]-v.eye[1],p[2]-v.eye[2]],d=dot(q,v.ahead)
  return [.5+dot(q,v.right)/d/v.tan1[0]/2,v.mid-q[1]/d/v.tan1[1]/2,d]
}
export const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=t=>t*t*(3-2*t),ramp=(x,a,b)=>ease(clamp((x-a)/(b-a)))
// The last one in a list, or the last that will do. iPhones older than iOS 15.4 have neither `at` nor `findLast`.
export const last=(list,ok=()=>true)=>{for(let i=list.length-1;i>=0;i--)if(ok(list[i]))return list[i]}
