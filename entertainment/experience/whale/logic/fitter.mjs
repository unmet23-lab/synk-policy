// 고래의 자리를 방에 맞추는 셈은 길면 반 초가 걸린다. 보이는 것이 멎지 않게 곁에서 따로 센다.
import {fit,lively} from './place.mjs'
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=e=>{const {mother,beneath,...p}=fit(e.data.q);self.postMessage({id:e.data.id,p})}
export function fitter(){
  let w=null,n=0;const wait=new Map(),fall=()=>{w?.terminate?.();w=null;for(const [q,f] of wait.values())f(fit(q));wait.clear()}
  try{w=new Worker(new URL('./fitter.mjs',import.meta.url),{type:'module'});w.onmessage=e=>{wait.get(e.data.id)?.[1](lively(e.data.p));wait.delete(e.data.id)};w.onerror=fall}catch{/* 곁에서 셀 수 없는 기기 */}
  return {ask:q=>new Promise(f=>{if(!w)return f(fit(q));const id=++n;wait.set(id,[q,f]);w.postMessage({id,q})}),stop(){w?.terminate();w=null;wait.clear()}}
}
