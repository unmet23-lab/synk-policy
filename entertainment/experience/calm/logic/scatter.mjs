// 겉면에 털의 뿌리를 뿌린다. 받는 파일을 늘리지 않으려고 켤 때마다 같은 씨앗으로 다시 뿌린다.
import {random} from './base.mjs'
import {nearEye} from '../view/fur.mjs'
export const CLUMPS=44
const s8=v=>Math.max(-127,Math.min(127,Math.round(v*127))),u8=v=>Math.max(0,Math.min(255,Math.round(v*255)))
/** 세모를 자리와 방향이 비슷한 것끼리 묶는다. 뒤를 본 묶음과 화면 밖의 묶음은 통째로 그리지 않는다 */
export function clumps(d,count=CLUMPS){
  const F=d.index.length/3,at=new Float32Array(F*6),area=new Float32Array(F),A=[0,0,0],B=[0,0,0]
  for(let f=0;f<F;f++){
    const [i,j,k]=[d.index[f*3]*3,d.index[f*3+1]*3,d.index[f*3+2]*3],P=d.position
    for(let a=0;a<3;a++){A[a]=P[j+a]-P[i+a];B[a]=P[k+a]-P[i+a];at[f*6+a]=(P[i+a]+P[j+a]+P[k+a])/3}
    const n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]],l=Math.hypot(...n)||1;area[f]=l/2;for(let a=0;a<3;a++)at[f*6+3+a]=n[a]/l*.23
  }
  const mid=new Float32Array(count*6),own=new Uint16Array(F),sum=new Float32Array(count*7),far=new Float32Array(F).fill(9)
  // 서로 먼 세모에서 시작한다
  let pick=0;for(let c=0;c<count;c++){mid.set(at.subarray(pick*6,pick*6+6),c*6);let best=0;for(let f=0;f<F;f++){let q=0;for(let a=0;a<6;a++)q+=(at[f*6+a]-mid[c*6+a])**2;if(q<far[f])far[f]=q;if(far[f]>best){best=far[f];pick=f}}}
  for(let turn=0;turn<7;turn++){
    sum.fill(0)
    for(let f=0;f<F;f++){let b=9,w=0;for(let c=0;c<count;c++){let q=0;for(let a=0;a<6&&q<b;a++)q+=(at[f*6+a]-mid[c*6+a])**2;if(q<b){b=q;w=c}}own[f]=w;for(let a=0;a<6;a++)sum[w*7+a]+=at[f*6+a]*area[f];sum[w*7+6]+=area[f]}
    for(let c=0;c<count;c++)if(sum[c*7+6])for(let a=0;a<6;a++)mid[c*6+a]=sum[c*7+a]/sum[c*7+6]
  }
  return {own,area,count}
}
/** 몸의 가닥. 묶음마다 앞에서부터 몇 개만 그려도 고르게 성겨지도록 순서를 섞어 둔다 */
export function scatter(d,meta,total,seed=7){
  const {own,area,count}=clumps(d),g=random(seed),lists=Array.from({length:count},()=>[]),sums=new Float64Array(count),F=own.length
  const dense=f=>{const i=d.index[f*3]*4;return area[f]*(1+.9*d.shade[i+2]/255)*(d.normal[i+1]<-100&&d.position[d.index[f*3]*3+1]<.02?.15:1)}   // 얼굴과 귀는 가늘고 촘촘하게
  let all=0;for(let f=0;f<F;f++){const a=dense(f);all+=a;sums[own[f]]+=a;lists[own[f]].push(f)}
  return lists.map((list,c)=>{
    const n=Math.round(total*sums[c]/all),run=new Float64Array(list.length);let s=0;list.forEach((f,i)=>{s+=dense(f);run[i]=s})
    const o={count:n,root:new Float32Array(n*3),normal:new Int8Array(n*4),flow:new Int8Array(n*4),part:new Uint8Array(n*4),shade:new Uint8Array(n*4),uv:new Uint16Array(n*2)},lo=[9,9,9],hi=[-9,-9,-9],mean=[0,0,0]
    // 모든 가닥에서 같은 세 꼭짓점과 무게, 보간 결과의 자리를 돌려 쓴다.
    const p=[0,0,0],N=[0,0,0],L=[0,0,0]
    let i0,i1,i2,u,v,w
    const mixed=(A,k,j)=>A[i0*k+j]*w+A[i1*k+j]*u+A[i2*k+j]*v
    for(let q=0;q<n;q++){
      const r=g()*s;let a=0,b=run.length-1;while(a<b){const m=a+b>>1;if(run[m]<r)a=m+1;else b=m}
      const f=list[a]*3;i0=d.index[f];i1=d.index[f+1];i2=d.index[f+2];u=g();v=g();if(u+v>1){u=1-u;v=1-v}w=1-u-v
      for(let j=0;j<3;j++){
        p[j]=mixed(d.position,3,j);N[j]=mixed(d.normal,4,j);L[j]=mixed(d.flow,4,j)
        o.root[q*3+j]=p[j];lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])
      }
      const ln=Math.hypot(...N)||1,ll=Math.hypot(...L)||1
      for(let j=0;j<3;j++){o.normal[q*4+j]=s8(N[j]/ln);o.flow[q*4+j]=s8(L[j]/ll);mean[j]+=N[j]/ln/n}
      o.normal[q*4+3]=s8(g()*2-1);o.flow[q*4+3]=s8(g()*2-1)
      for(let j=0;j<4;j++)o.part[q*4+j]=mixed(d.part,4,j)
      for(let j=0;j<3;j++)o.shade[q*4+j]=mixed(d.shade,4,j)
      o.shade[q*4+3]=nearEye(p,meta)?255:0
      for(let j=0;j<2;j++)o.uv[q*2+j]=mixed(d.uv,2,j)
    }
    const l=Math.hypot(...mean)||1;let cone=1;for(let q=0;q<n;q++)cone=Math.min(cone,(o.normal[q*4]*mean[0]+o.normal[q*4+1]*mean[1]+o.normal[q*4+2]*mean[2])/127/l)
    const mid=lo.map((v,i)=>(v+hi[i])/2);return {...o,mid,far:Math.hypot(...hi.map((v,i)=>(v-lo[i])/2)),face:mean.map(v=>v/l),cone:Math.acos(Math.max(-1,cone))}
  }).filter(o=>o.count)
}
/** 꼬리의 가닥. 자리는 화면에서 마디를 따라 셈하므로 길이와 둘레의 각만 적는다 */
export function scatterTail(total,white=.6,parts=10,seed=11){      // white: 흰 털이 시작하는 자리. 흰 털은 빛을 받아 한 올씩 도드라지므로 두 배 반 촘촘하게 심는다
  const g=random(seed),cut=Math.round(parts*white),each=k=>k<cut?1:2.5,all=cut+(parts-cut)*2.5
  return Array.from({length:parts},(_,k)=>{const n=Math.round(total*each(k)/all),a=new Float32Array(n*4);for(let i=0;i<n;i++){const u=g();a[i*4]=(k+(k===parts-1&&g()<.38?.52+.44*u:u))/parts;a[i*4+1]=g()*Math.PI*2;a[i*4+2]=g()*2-1;a[i*4+3]=g()*2-1}return {count:n,along:a,from:k/parts,to:(k+1)/parts}})
}
/** 그림판의 칸마다 살갗의 자리를 적는다. 가장자리 밖으로 조금 번지게 해 이은 자리가 비지 않는다 */
export function places(d,size=256,grow=3){
  const o=new Float32Array(size*size*4)
  for(let f=0;f<d.index.length;f+=3){
    const I=[d.index[f],d.index[f+1],d.index[f+2]],x=I.map(i=>d.uv[i*2]/65535*size-.5),y=I.map(i=>d.uv[i*2+1]/65535*size-.5),D=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(!D)continue
    for(let v=Math.max(0,Math.floor(Math.min(...y)));v<=Math.min(size-1,Math.ceil(Math.max(...y)));v++)for(let u=Math.max(0,Math.floor(Math.min(...x)));u<=Math.min(size-1,Math.ceil(Math.max(...x)));u++){
      const b=((u-x[0])*(y[2]-y[0])-(x[2]-x[0])*(v-y[0]))/D,c=((x[1]-x[0])*(v-y[0])-(u-x[0])*(y[1]-y[0]))/D,a=1-b-c;if(a<-.5||b<-.5||c<-.5)continue
      const k=(v*size+u)*4,inside=a>=0&&b>=0&&c>=0;if(o[k+3]&&!inside)continue
      for(let j=0;j<3;j++)o[k+j]=d.position[I[0]*3+j]*a+d.position[I[1]*3+j]*b+d.position[I[2]*3+j]*c;o[k+3]=1
    }
  }
  for(let g=0;g<grow;g++){const was=o.slice();for(let v=1;v<size-1;v++)for(let u=1;u<size-1;u++){const k=(v*size+u)*4;if(was[k+3])continue;let n=0;for(const q of [-4,4,-size*4,size*4])if(was[k+q+3]){n++;for(let j=0;j<3;j++)o[k+j]+=was[k+q+j]}if(n){for(let j=0;j<3;j++)o[k+j]/=n;o[k+3]=1}}}
  return o
}
