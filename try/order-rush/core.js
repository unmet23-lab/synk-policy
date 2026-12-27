const additional={"version":"order-rush-transfer-20261028","items":[{"id":"n01","role":"practice","text":"뜨거운 것은 못 마셔요. 차가운 커피 한 잔, 차가운 차 한 잔 주세요. 얼음은 넣어도 괜찮아요.","skill":"못 · 허용","skillCode":"negation","family":"order-rush.temperature-restriction.v1","cups":[{"base":"coffee","milk":false,"temp":"cold"},{"base":"tea","milk":false,"temp":"cold"}],"review":{"status":"passed"}},{"id":"n02","role":"practice","text":"따뜻한 커피 두 잔을 주문했는데요. 한 잔은 취소하고, 그 대신 따뜻한 차 한 잔을 주세요.","skill":"취소 · 대체","skillCode":"negation","family":"order-rush.partial-cancellation.v1","cups":[{"base":"coffee","milk":false,"temp":"hot","ice":false},{"base":"tea","milk":false,"temp":"hot","ice":false}],"review":{"status":"passed"}},{"id":"n03","role":"practice","text":"따뜻한 커피와 따뜻한 차를 한 잔씩 주세요. 커피에는 설탕을 넣고, 차에는 넣지 마세요.","skill":"대상에 따라 다른 금지","skillCode":"negation","family":"order-rush.scoped-sugar-prohibition.v1","cups":[{"base":"coffee","milk":false,"temp":"hot","ice":false,"sugar":true},{"base":"tea","milk":false,"temp":"hot","ice":false,"sugar":false}],"review":{"status":"passed"}},{"id":"n04","role":"delayed","text":"커피 두 잔 주세요. 하나는 아이스로요. 다른 하나는 아이스가 아니라 따뜻한 라테로 주세요.","skill":"아니라 · 정정","skillCode":"negation","family":"order-rush.self-corrected-second-cup.v1","cups":[{"base":"coffee","milk":false,"temp":"cold","ice":true},{"base":"coffee","milk":true,"temp":"hot","ice":false}],"review":{"status":"passed"}},{"id":"n05","role":"delayed","text":"친구는 커피를 안 마셔요. 저는 우유 없는 따뜻한 커피를 마실게요. 친구에게는 따뜻한 차 한 잔을 주세요.","skill":"사람에 따라 다른 제외","skillCode":"negation","family":"order-rush.person-specific-exclusion.v1","cups":[{"base":"coffee","milk":false,"temp":"hot","ice":false},{"base":"tea","milk":false,"temp":"hot","ice":false}],"review":{"status":"passed"}},{"id":"n06","text":"지금 따뜻한 음료가 마시고 싶어요. 커피 한 잔 주세요.","skill":"원하는 음료 찾기","skillCode":"detail","difficulty":1,"family":"order-rush.warm-drink-preference.v1","cups":[{"base":"coffee","milk":false,"temp":"hot","ice":false}],"role":"delayed","review":{"status":"passed"}},{"id":"n07","text":"차 한 잔요. 차갑게 해 주세요. 얼음도 넣어 주세요.","skill":"나누어 말한 세부 요청","skillCode":"detail","difficulty":1,"family":"order-rush.incremental-iced-tea.v1","cups":[{"base":"tea","milk":false,"temp":"cold","ice":true}],"role":"delayed","review":{"status":"passed"}},{"id":"n08","text":"따뜻한 커피를 마실게요. 우유도 설탕도 넣지 마세요.","skill":"두 재료 함께 금지","skillCode":"negation","difficulty":2,"family":"order-rush.coordinated-exclusions.v1","cups":[{"base":"coffee","milk":false,"temp":"hot","ice":false,"sugar":false}],"role":"delayed","review":{"status":"passed"}},{"id":"n09","text":"차가운 라테 한 잔 주세요. 얼음은 하나도 넣으면 안 돼요.","skill":"금지 조건","skillCode":"negation","difficulty":2,"family":"order-rush.no-ice-prohibition.v1","cups":[{"base":"coffee","milk":true,"temp":"cold","ice":false}],"role":"delayed","review":{"status":"passed"}},{"id":"n10","text":"따뜻한 라테 한 잔과 따뜻한 커피 한 잔 주세요. 우유가 든 라테에만 설탕을 넣어 주세요.","skill":"재료에 따라 적용","skillCode":"condition","difficulty":3,"family":"order-rush.milk-dependent-sugar.v1","cups":[{"base":"coffee","milk":true,"temp":"hot","ice":false,"sugar":true},{"base":"coffee","milk":false,"temp":"hot","ice":false,"sugar":false}],"role":"delayed","review":{"status":"passed"}},{"id":"n11","text":"커피와 차를 한 잔씩 주세요. 두 잔 중 차만 따뜻하게 하고, 커피는 얼음을 넣어서 주세요.","skill":"두 잔 중 하나에만 적용","skillCode":"condition","difficulty":3,"family":"order-rush.only-tea-warm.v1","cups":[{"base":"coffee","milk":false,"temp":"cold","ice":true},{"base":"tea","milk":false,"temp":"hot","ice":false}],"role":"delayed","review":{"status":"passed"}}]};
const additionalAudio={"version":1,"clips":{"n01":{"file":"audio/n01.wav","status":"ready","seconds":10.660907029478459,"sha256":"5c0e51072f9a56305ec4b6a5dd0d4bea6b96a0d4ea8d9423f601a55d148349ac"},"n02":{"file":"audio/n02.wav","status":"ready","seconds":9.943673469387756,"sha256":"61309038fc2fa3e2e011544d0af6a5da67c450e1bc64a8f9c4d5e853192c6cd9"},"n03":{"file":"audio/n03.wav","status":"ready","seconds":10.059591836734693,"sha256":"1dea092110623a65c769d7e3ad913e273c096e17429497ed102720475e41dec4"},"n04":{"file":"audio/n04.wav","status":"ready","seconds":9.584489795918367,"sha256":"66c715212f8e28b0f6019036e641bf7f3af140f70ddad8b32a7711ce933ecf38"},"n05":{"file":"audio/n05.wav","status":"ready","seconds":11.1978231292517,"sha256":"795dad57f6144338a68634331bae22f5bc85c5c02d68046c8012a337ad33b1c9"},"n06":{"file":"audio/n06.wav","status":"ready","seconds":6.196145124716553,"sha256":"eec6f01aee38bd653d0c0fb65d95f8b1422b1540ee07d57762b4509a88b550e1"},"n07":{"file":"audio/n07.wav","status":"ready","seconds":6.580544217687075,"sha256":"5740217161ad6f82ec5617f9a7013c280da6b9e039fb8dd310ef6237ddce4c71"},"n08":{"file":"audio/n08.wav","status":"ready","seconds":6.3736961451247165,"sha256":"e276c2df75a6e5aedd27ed3cb6c3f93b3d97aaea78ccd4036f17582f324b60bc"},"n09":{"file":"audio/n09.wav","status":"ready","seconds":6.144489795918368,"sha256":"d64ab7343a86ec90a5c499d1ab5e5184cda259178d9cf413006d2319af9c5384"},"n10":{"file":"audio/n10.wav","status":"ready","seconds":9.461451247165533,"sha256":"7f4682be3645bf21f2e26a460fd48fcb0c45b747dd7f59620f6c40a782983289"},"n11":{"file":"audio/n11.wav","status":"ready","seconds":9.433650793650793,"sha256":"6d62bedae5f69a14d8f78d9625d32f22fe3d302ccccff090e30babda4ccc4022"}}};
export const ADDITIONAL_ORDERS=Object.freeze(additional.items);
export const BASE_ORDERS=[
 {id:'o01',text:'따뜻한 커피 한 잔 주세요.',skill:'온도 · 수량',cups:[{base:'coffee',milk:false,temp:'hot',ice:false}]},
 {id:'o02',text:'아이스커피 한 잔 주세요.',skill:'음료 · 온도',cups:[{base:'coffee',milk:false,temp:'cold',ice:true}]},
 {id:'o03',text:'따뜻한 차 한 잔 주세요. 설탕은 빼 주세요.',skill:'부정 · 제외',cups:[{base:'tea',milk:false,temp:'hot',ice:false,sugar:false}]},
 {id:'o04',text:'아이스라테 한 잔 주세요.',skill:'음료 조합',cups:[{base:'coffee',milk:true,temp:'cold',ice:true}]},
 {id:'o05',text:'따뜻한 커피 한 잔 주세요. 설탕도 넣어 주세요.',skill:'추가 요청',cups:[{base:'coffee',milk:false,temp:'hot',ice:false,sugar:true}]},
 {id:'o06',text:'아이스커피 두 잔 주세요. 한 잔은 얼음 빼 주세요.',skill:'수량 · 서로 다른 조건',cups:[{base:'coffee',milk:false,temp:'cold',ice:true},{base:'coffee',milk:false,temp:'cold',ice:false}]},
 {id:'o07',text:'따뜻한 라테 한 잔 주세요. 설탕 없이요.',skill:'부정 표현',cups:[{base:'coffee',milk:true,temp:'hot',ice:false,sugar:false}]},
 {id:'o08',text:'차가운 차 두 잔 주세요. 둘 다 설탕은 빼 주세요.',skill:'둘 다 · 조건',cups:[{base:'tea',milk:false,temp:'cold',sugar:false},{base:'tea',milk:false,temp:'cold',sugar:false}]},
 {id:'o09',text:'커피 대신 따뜻한 차 한 잔 주세요.',skill:'대신 · 변경',cups:[{base:'tea',milk:false,temp:'hot',ice:false}]},
 {id:'o10',text:'라테 한 잔하고 커피 한 잔 주세요. 둘 다 아이스로요.',skill:'음료 구별 · 둘 다',cups:[{base:'coffee',milk:true,temp:'cold',ice:true},{base:'coffee',milk:false,temp:'cold',ice:true}]},
 {id:'o11',text:'차 한 잔 주세요. 얼음은 넣어 주세요. 설탕은 넣지 마세요.',skill:'추가 · 금지',cups:[{base:'tea',milk:false,temp:'cold',ice:true,sugar:false}]},
 {id:'o12',text:'커피 두 잔 주세요. 하나는 따뜻하게, 다른 하나는 차갑게요.',skill:'하나 · 다른 하나',cups:[{base:'coffee',milk:false,temp:'hot',ice:false},{base:'coffee',milk:false,temp:'cold'}]}
];
const ready=order=>order.review?.status==='passed'&&additionalAudio.clips[order.id]?.status==='ready';
export const ORDERS=[...BASE_ORDERS,...ADDITIONAL_ORDERS.filter(order=>order.role==='practice'&&ready(order))];
export const DELAYED_ORDERS=ADDITIONAL_ORDERS.filter(order=>order.role==='delayed'&&ready(order));
export const REVIEW=[
 {id:'r01',text:'아이스라테 대신 아이스커피 한 잔 주세요.',skill:'새 문장 · 대신',cups:[{base:'coffee',milk:false,temp:'cold',ice:true}]},
 {id:'r02',text:'따뜻한 차 두 잔 주세요. 한 잔만 설탕을 넣어 주세요.',skill:'새 문장 · 한 잔만',cups:[{base:'tea',milk:false,temp:'hot',ice:false,sugar:true},{base:'tea',milk:false,temp:'hot',ice:false,sugar:false}]},
 {id:'r03',text:'아이스라테 두 잔 주세요. 둘 다 얼음 없이요.',skill:'새 문장 · 둘 다',cups:[{base:'coffee',milk:true,temp:'cold',ice:false},{base:'coffee',milk:true,temp:'cold',ice:false}]}
];
export const makeCup=()=>({base:null,milk:false,temp:'hot',ice:false,sugar:false});
export function editCup(cup,action){
 const c={...cup};
 if(action==='coffee'||action==='tea'){c.base=c.base===action?null:action;if(action==='tea'||!c.base)c.milk=false;}
 if(action==='milk')c.milk=!c.milk;
 if(action==='ice'){c.ice=!c.ice;if(c.ice)c.temp='cold';}
 if(action==='sugar')c.sugar=!c.sugar;
 if(action==='cold'){c.temp=c.temp==='cold'?'hot':'cold';if(c.temp==='hot')c.ice=false;}
 return c;
}
export function describeCup(c){if(!c.base)return '빈 컵';return `${c.temp==='hot'?'따뜻한':'차가운'} ${c.base==='tea'?(c.milk?'우유를 넣은 차':'차'):c.milk?'라테':'커피'} · ${c.ice?'얼음 있음':'얼음 없음'} · ${c.sugar?'설탕 있음':'설탕 없음'}`;}
const match=(c,e)=>Object.entries(e).every(([k,v])=>c[k]===v);
export function judgeOrder(order,cups){
 if(cups.length!==order.cups.length)return {correct:false,feedback:`저는 ${order.cups.length===1?'한':'두'} 잔 주문했어요. 컵 수를 확인해 주세요.`,kind:'quantity'};
 const targets=order.cups;
 if(targets.every((e,i)=>match(cups[i],e))||(cups.length===2&&targets.every((e,i)=>match(cups[1-i],e))))return {correct:true,feedback:'네, 이거 맞아요. 고맙습니다!',kind:'correct'};
 const closest=targets.map(e=>({e,c:cups.reduce((a,b)=>Object.keys(e).filter(k=>a[k]!==e[k]).length<=Object.keys(e).filter(k=>b[k]!==e[k]).length?a:b)})).find(({e,c})=>!match(c,e))||{e:targets[0],c:cups[0]};
 const {e,c}=closest;
 if(c.base!==e.base)return {correct:false,feedback:e.base==='tea'?(c.base==='coffee'?'커피 말고 차를 주문했어요.':'저는 차를 주문했어요.'):'저는 커피를 주문했어요.',kind:'drink'};
 if(c.milk!==e.milk)return {correct:false,feedback:e.milk?'라테에는 우유가 들어가요.':'우유는 빼 주세요.',kind:'milk'};
 if(c.temp!==e.temp)return {correct:false,feedback:e.temp==='hot'?'따뜻하게 해 주세요.':'차갑게 해 주세요.',kind:'temperature'};
 if('ice'in e&&c.ice!==e.ice)return {correct:false,feedback:e.ice?'얼음을 넣어 주세요.':'얼음은 빼 주세요.',kind:'ice'};
 if('sugar'in e&&c.sugar!==e.sugar)return {correct:false,feedback:e.sugar?'설탕도 넣어 주세요.':'설탕은 빼 주세요.',kind:'sugar'};
 return {correct:false,feedback:'두 잔이 주문과 조금 달라요. 주문을 다시 들어 보세요.',kind:'combination'};
}
// Default rush settings. Atlas may tune patience, spawn interval and queue size per person (learning.js FLOW_RUSH).
export const DEFAULT_TUNING=Object.freeze({patience:42,spawnEvery:10,queueMax:3,duration:90});
const tuned=(base,values={})=>{const t={...base};for(const [k,min,max] of [['patience',20,90],['spawnEvery',4,30],['queueMax',1,5]])if(Number.isFinite(values[k]))t[k]=Math.min(max,Math.max(min,values[k]));return t;};
export class CafeSession{
 constructor(mode='practice',seed=1234,{deck=null,selectOrder=null,orderLimit=null,tuning=null}={}){this.tuning=tuned(DEFAULT_TUNING,tuning||{});this.mode=mode;this.time=0;this.queue=[];this.records=[];this.score=0;this.combo=0;this.best=0;this.serial=0;this.nextSpawn=8;this.done=false;this.deck=deck|| (mode==='practice'?ORDERS.slice(0,8):[...ORDERS]);this.selectOrder=selectOrder;this.orderLimit=orderLimit??this.deck.length;this.selectedOrderIds=new Set();let s=seed;this.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};this.spawn();}
 tune(values){this.tuning=tuned(this.tuning,values);return {...this.tuning};}
 spawn(){if(this.queue.length>=this.tuning.queueMax||this.done)return;
  if(this.mode==='practice'&&this.serial>=this.orderLimit){this.done=true;return;}
  let order;
  if(this.selectOrder){
   let candidates=this.deck.filter(item=>!this.selectedOrderIds.has(item.id));
   if(!candidates.length&&this.mode==='rush'){this.selectedOrderIds.clear();candidates=this.deck.filter(item=>!this.queue.some(t=>t.order.id===item.id));}
   if(candidates.length){const selected=this.selectOrder(candidates);order=candidates.find(item=>item.id===selected?.id)||candidates[0];this.selectedOrderIds.add(order.id);}
  }else order=this.mode==='practice'?this.deck[this.serial]:this.deck[Math.floor(this.random()*this.deck.length)];
  if(!order){this.done=true;return;}this.queue.push({uid:++this.serial,order,born:this.time,patience:this.tuning.patience,help:false,attempts:0,first:null});}
 step(dt){if(this.done)return;this.time+=Math.max(0,dt);if(this.mode==='rush'){for(const ticket of [...this.queue])if(this.time-ticket.born>=ticket.patience){this.records.push({...ticket,outcome:'missed'});this.queue=this.queue.filter(t=>t!==ticket);this.combo=0;}if(this.time>=this.tuning.duration){this.finish();return;}if(this.time>=this.nextSpawn){this.nextSpawn=this.time+this.tuning.spawnEvery;this.spawn();}}}
 submit(uid,cups){const ticket=this.queue.find(t=>t.uid===uid);if(!ticket||this.done)return null;const result=judgeOrder(ticket.order,cups);ticket.attempts++;if(ticket.first===null)ticket.first=result.correct;if(result.correct){this.combo++;this.best=Math.max(this.best,this.combo);this.score+=100+Math.min(60,this.combo*10);this.records.push({...ticket,outcome:'served'});this.queue=this.queue.filter(t=>t!==ticket);if(this.mode==='practice')this.spawn();}else this.combo=0;return result;}
 finish(){if(this.done)return;for(const t of this.queue)this.records.push({...t,outcome:'unanswered'});this.queue=[];this.done=true;}
 stats(){const answered=this.records.filter(r=>r.first!==null);return {served:this.records.filter(r=>r.outcome==='served').length,answered:answered.length,firstCorrect:answered.filter(r=>r.first).length,help:answered.filter(r=>r.help).length,unanswered:this.records.filter(r=>r.first===null).length};}
}
