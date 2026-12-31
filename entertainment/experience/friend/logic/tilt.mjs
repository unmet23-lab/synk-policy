// 기기의 기울기 → 카메라 좌표에서 본 위쪽. 뒤 카메라 기준, 앞 카메라는 좌우와 앞뒤가 뒤집힌다
export function upward(beta,gamma,angle=0,front=false){
  const b=beta*Math.PI/180,g=gamma*Math.PI/180;let u=[-Math.cos(b)*Math.sin(g),Math.sin(b),Math.cos(b)*Math.cos(g)]
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);u=[u[0]*c-u[1]*s,u[0]*s+u[1]*c,u[2]]
  return front?[-u[0],u[1],-u[2]]:u
}
