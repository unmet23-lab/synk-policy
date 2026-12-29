if(!Object.hasOwn)Object.defineProperty(Object,"hasOwn",{value:function(o,p){if(o==null)throw new TypeError("Cannot convert undefined or null to object");return Object.prototype.hasOwnProperty.call(Object(o),p)},writable:true,enumerable:false,configurable:true});if(!Array.prototype.at)Object.defineProperty(Array.prototype,"at",{value:function(n){if(this==null)throw new TypeError("Cannot convert undefined or null to object");var o=Object(this),l=o.length>>>0,k=Math.trunc(+n)||0;if(k<0)k+=l;return k<0||k>=l?undefined:o[k]},writable:true,enumerable:false,configurable:true});if(!String.prototype.at)Object.defineProperty(String.prototype,"at",{value:function(n){if(this==null)throw new TypeError("Cannot convert undefined or null to object");var s=String(this),l=s.length,k=Math.trunc(+n)||0;if(k<0)k+=l;return k<0||k>=l?undefined:s.charAt(k)},writable:true,enumerable:false,configurable:true});if(typeof Int8Array==="function"){var __tp=Object.getPrototypeOf(Int8Array.prototype);if(__tp&&!__tp.at)Object.defineProperty(__tp,"at",{value:function(n){var l=this.length>>>0,k=Math.trunc(+n)||0;if(k<0)k+=l;return k<0||k>=l?undefined:this[k]},writable:true,enumerable:false,configurable:true});}if(!Array.prototype.findLast)Object.defineProperty(Array.prototype,"findLast",{value:function(fn,t){if(this==null)throw new TypeError("Cannot convert undefined or null to object");if(typeof fn!=="function")throw new TypeError("predicate must be a function");var o=Object(this),k=(o.length>>>0)-1;for(;k>=0;k--){var v=o[k];if(fn.call(t,v,k,o))return v}return undefined},writable:true,enumerable:false,configurable:true});if(!Array.prototype.findLastIndex)Object.defineProperty(Array.prototype,"findLastIndex",{value:function(fn,t){if(this==null)throw new TypeError("Cannot convert undefined or null to object");if(typeof fn!=="function")throw new TypeError("predicate must be a function");var o=Object(this),k=(o.length>>>0)-1;for(;k>=0;k--)if(fn.call(t,o[k],k,o))return k;return -1},writable:true,enumerable:false,configurable:true});if(typeof Crypto==="function"&&Crypto.prototype&&!Crypto.prototype.randomUUID)Object.defineProperty(Crypto.prototype,"randomUUID",{value:function(){var b=new Uint8Array(16);this.getRandomValues(b);b[6]=b[6]&15|64;b[8]=b[8]&63|128;var h="";for(var i=0;i<16;i++)h+=(i===4||i===6||i===8||i===10?"-":"")+b[i].toString(16).padStart(2,"0");return h},writable:true,enumerable:false,configurable:true});if(typeof structuredClone!=="function")Object.defineProperty(globalThis,"structuredClone",{value:function __sc(v,s){if(v===null||v===undefined)return v;var t=typeof v;if(t==="boolean"||t==="number"||t==="bigint"||t==="string")return v;if(t==="symbol"||t==="function")throw new DOMException("Cannot clone value","DataCloneError");var g=Object.prototype.toString.call(v);if(g==="[object Date]")return new Date(Date.prototype.getTime.call(v));if(g==="[object RegExp]")return new RegExp(v.source,v.flags);if(g==="[object ArrayBuffer]")return ArrayBuffer.prototype.slice.call(v,0);if(ArrayBuffer.isView(v)){var ab=ArrayBuffer.prototype.slice.call(v.buffer,v.byteOffset,v.byteOffset+v.byteLength);return g==="[object DataView]"?new DataView(ab):new(({Int8Array:Int8Array,Uint8Array:Uint8Array,Uint8ClampedArray:Uint8ClampedArray,Int16Array:Int16Array,Uint16Array:Uint16Array,Int32Array:Int32Array,Uint32Array:Uint32Array,Float32Array:Float32Array,Float64Array:Float64Array}[g.slice(8,-1)]||v.constructor))(ab);}if(g==="[object Boolean]")return new Boolean(Boolean.prototype.valueOf.call(v));if(g==="[object Number]")return new Number(Number.prototype.valueOf.call(v));if(g==="[object String]")return new String(String.prototype.valueOf.call(v));var m=s||new Map();if(m.has(v))return m.get(v);if(Array.isArray(v)){if(Object.getOwnPropertySymbols(v).length)throw new DOMException("Cannot clone symbol property","DataCloneError");var a=new Array(v.length);m.set(v,a);var ak=Object.keys(v);for(var i=0;i<ak.length;i++){var x=ak[i];if(x==="__proto__")Object.defineProperty(a,x,{value:__sc(v[x],m),writable:true,enumerable:true,configurable:true});else a[x]=__sc(v[x],m);}return a;}if(g==="[object Map]"){var c=new Map();m.set(v,c);Map.prototype.forEach.call(v,function(w,k){c.set(__sc(k,m),__sc(w,m));});return c;}if(g==="[object Set]"){var d=new Set();m.set(v,d);Set.prototype.forEach.call(v,function(w){d.add(__sc(w,m));});return d;}var p=Object.getPrototypeOf(v);if(p!==null&&(g!=="[object Object]"||Object.getPrototypeOf(p)!==null))throw new DOMException("Cannot clone object","DataCloneError");if(Object.getOwnPropertySymbols(v).length)throw new DOMException("Cannot clone symbol property","DataCloneError");var o=p===null?Object.create(null):{};m.set(v,o);var ks=Object.keys(v);for(var j=0;j<ks.length;j++){var k=ks[j];if(k==="__proto__")Object.defineProperty(o,k,{value:__sc(v[k],m),writable:true,enumerable:true,configurable:true});else o[k]=__sc(v[k],m);}return o;},writable:true,enumerable:false,configurable:true});(function __synkDialogPolyfill(){if(typeof document==="undefined"||typeof document.createElement!=="function")return;var probe=document.createElement("dialog");if(typeof probe.showModal==="function"&&typeof probe.close==="function")return;var proto=Object.getPrototypeOf(probe)||(typeof HTMLElement!=="undefined"?HTMLElement.prototype:null);if(!proto||Object.getPrototypeOf(proto)===null)return;var isDlg=function(el){return Boolean(el&&el.nodeType===1&&el.tagName==="DIALOG");};var topModal=function(){var list=document.querySelectorAll("dialog[data-synk-modal][open]"),best=null,bs=-1;for(var i=0;i<list.length;i++){var d=list[i],s=d.__synkSeq||0;if(s>=bs){bs=s;best=d;}}return best;};if(!("open" in probe))Object.defineProperty(proto,"open",{configurable:true,get:function(){return isDlg(this)?this.hasAttribute("open"):false;},set:function(v){if(!isDlg(this))return;if(v)this.setAttribute("open","");else{this.removeAttribute("open");this.removeAttribute("data-synk-modal");}}});if(!("returnValue" in probe)){var rv=new WeakMap();Object.defineProperty(proto,"returnValue",{configurable:true,get:function(){return rv.has(this)?rv.get(this):"";},set:function(v){rv.set(this,String(v));}});}if(typeof proto.show!=="function")Object.defineProperty(proto,"show",{configurable:true,writable:true,value:function(){if(!isDlg(this)||this.hasAttribute("open"))return;this.setAttribute("open","");}});var focusIn=function(dlg){var f=dlg.querySelector("[autofocus]:not([disabled])")||dlg.querySelector("button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[href],[tabindex]:not([tabindex=\"-1\"])");if(f&&typeof f.focus==="function")try{f.focus();}catch(e){}};if(typeof proto.showModal!=="function")Object.defineProperty(proto,"showModal",{configurable:true,writable:true,value:function(){if(!isDlg(this))return;if(this.hasAttribute("open"))throw new DOMException("Dialog is already open","InvalidStateError");this.__synkPrevFocus=document.activeElement;var depth=Math.min(4,(document.querySelectorAll("dialog[data-synk-modal][open]").length||0)+1);document.__synkModalSeq=(document.__synkModalSeq||0)+1;this.__synkSeq=document.__synkModalSeq;this.setAttribute("data-synk-modal",String(depth));this.setAttribute("open","");focusIn(this);}});if(typeof proto.close!=="function")Object.defineProperty(proto,"close",{configurable:true,writable:true,value:function(ret){if(!isDlg(this)||!this.hasAttribute("open"))return;if(ret!==undefined)this.returnValue=String(ret);this.removeAttribute("open");this.removeAttribute("data-synk-modal");var prev=this.__synkPrevFocus;this.__synkPrevFocus=null;this.dispatchEvent(new Event("close"));if(prev&&prev.isConnected&&typeof prev.focus==="function")try{prev.focus();}catch(e){}}});if(!document.__synkDialogWired&&typeof document.addEventListener==="function"){document.__synkDialogWired=true;var root=typeof window!=="undefined"&&typeof window.addEventListener==="function"?window:document;var lastSub=null;var block=function(e){if(e.isTrusted===false)return;var top=topModal();if(!top)return;var t=e.target;if(t&&((typeof top.contains==="function"&&top.contains(t))||(t.tagName==="A"&&typeof t.hasAttribute==="function"&&t.hasAttribute("download"))))return;e.preventDefault();if(typeof e.stopPropagation==="function")e.stopPropagation();if(typeof e.stopImmediatePropagation==="function")e.stopImmediatePropagation();if(e.type==="click"&&typeof MouseEvent==="function")top.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,clientX:e.clientX||0,clientY:e.clientY||0}));};root.addEventListener("pointerdown",block,true);root.addEventListener("mousedown",block,true);root.addEventListener("mouseup",block,true);root.addEventListener("click",block,true);root.addEventListener("dblclick",block,true);root.addEventListener("focusin",function(e){var top=topModal();if(!top)return;var t=e.target;if(t&&t!==document&&t!==root&&typeof top.contains==="function"&&!top.contains(t))focusIn(top);},true);document.addEventListener("click",function(e){var t=e.target;var b=t&&typeof t.closest==="function"?t.closest("button,input[type=submit],input[type=image]"):null;if(b&&!b.disabled&&(b.tagName!=="BUTTON"||!b.hasAttribute("type")||String(b.getAttribute("type")).toLowerCase()==="submit"))lastSub=b;},true);root.addEventListener("keydown",function(e){if(e.key!=="Escape")return;var top=topModal();if(!top)return;e.preventDefault();var ev=new Event("cancel",{cancelable:true});if(top.dispatchEvent(ev)&&top.hasAttribute("open"))top.close();},true);document.addEventListener("submit",function(e){var form=e.target;if(!form||typeof form.getAttribute!=="function"||String(form.getAttribute("method")||"").toLowerCase()!=="dialog")return;var dlg=typeof form.closest==="function"?form.closest("dialog[open]"):null;if(!dlg)return;e.preventDefault();var sub=e.submitter||(lastSub&&(lastSub.form===form||(typeof form.contains==="function"&&form.contains(lastSub)))?lastSub:null);if(!sub){var ae=document.activeElement;if(ae&&!ae.disabled&&(ae.form===form||(typeof form.contains==="function"&&form.contains(ae)))&&(ae.tagName==="BUTTON"||(ae.tagName==="INPUT"&&/^(?:submit|image)$/i.test(ae.type||""))))sub=ae;}lastSub=null;var val=sub?(typeof sub.getAttribute==="function"&&sub.hasAttribute("value")?sub.getAttribute("value"):sub.value||""):"";dlg.close(val);});}})();
// The shared play collection's ledger: items, wallet, equipment and the mini-game reward. Every SYNK
// LAB mini-game loads this through play-common/collection.js; racing adds its missions and race reward
// on top (garage.js). It holds no learning data and no racing course data.
// WORLD uses these same rules in the authenticated synk-play server transaction.
// Standalone guest play keeps a separate browser collection until explicit import.
export const GARAGE_KEY = 'SYNK_PLAY_COLLECTION_V1';
import {PLAY_GAMES,PLAY_ACHIEVEMENTS,GAME_SHOP_ITEMS} from './play-catalog.js';
import {BEGINNER_ITEMS,BEGINNER_DEFAULTS,BEGINNER_GAMES} from './beginner-catalog.js';
export {PLAY_GAMES,PLAY_ACHIEVEMENTS,GAME_SHOP_ITEMS,BEGINNER_ITEMS};
export const VEHICLES = [
  {id:'coast',kind:'coast',name:'코스트 GT',price:0,description:'첫 바다 여행을 함께하는 스포츠카',color:'#8dc9bc'},
  {id:'open',kind:'open',name:'브리즈 로드스터',price:120,description:'열린 지붕으로 바람을 만나는 로드스터',color:'#e4b79a'},
  {id:'rally',kind:'rally',name:'트레일 랠리',price:220,description:'넓은 펜더와 보조등을 갖춘 랠리카',color:'#aebaca'},
  {id:'finale',kind:'open',name:'마스터 로드스터',price:null,unlockOnly:true,description:'여섯 번째 챕터 결승의 특별 에디션',color:'#d6c6a2'}
];
export const PAINTS = [
  {id:'mint',name:'민트',price:0,color:'#8dc9bc'},
  {id:'coral',name:'코랄',price:35,color:'#d78678'},
  {id:'pearl',name:'진주빛',price:35,color:'#e9e5d9'},
  {id:'midnight',name:'미드나이트',price:50,color:'#333e5c'},
  {id:'aurora',name:'오로라',price:null,unlockOnly:true,color:'#6cced2'},
  {id:'sunset',name:'노을',price:null,unlockOnly:true,color:'#d88b72'}
];
export const WHEELS = [
  {id:'silver',name:'실버',price:0,color:'#c9ced3'},
  {id:'graphite',name:'그래파이트',price:45,color:'#4c515a'},
  {id:'gold',name:'샴페인 골드',price:70,color:'#c9ac72'},
  {id:'blossom',name:'벚꽃',price:null,unlockOnly:true,color:'#efd9cb'}
];
export const TRAILS = [
  {id:'lime',name:'라임 부스터',price:0,color:'#d4ff8a'},
  {id:'ocean',name:'바다 부스터',price:45,color:'#66cae7'},
  {id:'sunset',name:'노을 부스터',price:70,color:'#efa577'},
  {id:'starlight',name:'별빛 부스터',price:null,unlockOnly:true,color:'#ced2ff'}
];
const badge = {id:'badge-coast',kind:'badge',value:'coast',name:'코스트 챔피언',price:null,unlockOnly:true,color:'#d1e6da',description:'네 번째 챕터 결승 기념 배지'};
// Talk Rally's racket face and ball (2026-10-07). Felt colours from the SYNK palette; the free ones keep the
// game's original look. `label` is the short colour name shown under a swatch where the row already says what it is.
export const RACKETS = [
  {id:'coral',name:'코랄 라켓',label:'코랄',price:0,color:'#d63c2a'},
  {id:'butter',name:'버터 라켓',label:'버터',price:40,color:'#f5c445'},
  {id:'blush',name:'연분홍 라켓',label:'연분홍',price:40,color:'#fbd3c6'},
  {id:'lapis',name:'라피스 라켓',label:'라피스',price:50,color:'#3d6bc9'}
];
export const BALLS = [
  {id:'cream',name:'크림 공',label:'크림',price:0,color:'#fff1c9'},
  {id:'butter',name:'버터 공',label:'버터',price:35,color:'#f5c445'},
  {id:'blush',name:'연분홍 공',label:'연분홍',price:35,color:'#fbd3c6'},
  {id:'lapis',name:'라피스 공',label:'라피스',price:45,color:'#3d6bc9'}
];
const catalogue = (kind,items) => items.map(item=>({...item,id:`${kind}-${item.id}`,kind,value:item.id}));
export const SHOP_ITEMS = [
  ...catalogue('vehicle',VEHICLES),...catalogue('paint',PAINTS),
  ...catalogue('wheels',WHEELS).map(item=>item.value==='blossom'?{...item,id:'wheel-blossom'}:item),
  ...catalogue('trail',TRAILS),badge,
  ...catalogue('racket',RACKETS),...catalogue('ball',BALLS),...GAME_SHOP_ITEMS,...BEGINNER_ITEMS
];
export const FINALE_REWARDS = Object.freeze({1:'paint-aurora',2:'wheel-blossom',3:'trail-starlight',4:'badge-coast',5:'paint-sunset',6:'vehicle-finale'});
const BY_ID = Object.fromEntries(SHOP_ITEMS.map(item=>[item.id,item]));
const itemById = id => typeof id==='string'&&Object.prototype.hasOwnProperty.call(BY_ID,id)?BY_ID[id]:null;
const FREE_ITEMS = SHOP_ITEMS.filter(item=>item.price===0).map(item=>item.id);
// A wallet saved before a kind existed simply gets that kind's free default (normalizeGarage restores field by field).
export const DEFAULT_EQUIPMENT = Object.freeze({vehicle:'coast',paint:'mint',wheels:'silver',trail:'lime',badge:null,racket:'coral',ball:'cream',...BEGINNER_DEFAULTS});
export const REWARDS = Object.freeze({finish:15,correct:2,firstClear:10,correction:5,mission:15,dailyRaceLimit:10,miniGameAccuracy:10});
// Mini-games that share this wallet. Each pays only after its own complete-round condition.
export const MINI_GAMES = Object.freeze(['rhythm','runner','blank-slice','entry-check','story-classroom','talk-rally','order-rush','word-magic','spaceship-coop']);
export const integer = (value,fallback=0,max=1_000_000_000) => typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(max,Math.floor(value))):fallback;
export const object = value => value&&typeof value==='object'&&!Array.isArray(value)?value:{};
export const safeKey = key => typeof key==='string'&&key.length>0&&key.length<=180&&!['__proto__','prototype','constructor'].includes(key);
const boolRecord = value => Object.fromEntries(Object.entries(object(value)).filter(([key,flag])=>safeKey(key)&&flag===true));
const knownItem = (kind,value) => SHOP_ITEMS.find(item=>item.kind===kind&&item.value===value);
export const validTime = now => typeof now==='number'&&Number.isFinite(now)?now:Date.now();
export const seoulDate = (now=Date.now()) => new Date(validTime(now)+9*60*60*1000).toISOString().slice(0,10);

export const emptyGarage = () => ({
  version:1,coins:0,totalEarned:0,owned:[...FREE_ITEMS],equipped:{...DEFAULT_EQUIPMENT},
  wish:'open',rewardedRounds:{},firstClears:{},corrections:{},dailyRaceCounts:{},missions:{},
  gameEquipment:Object.fromEntries(PLAY_GAMES.map(g=>[g.id,{style:'default',title:null}])),
  gameStats:Object.fromEntries(PLAY_GAMES.map(g=>[g.id,{rounds:0,correct:0,total:0,perfectRounds:0,bestCombo:0}])),achievements:{},gameWishes:{},beginnerWishes:{}
});

// Racing's daily missions are stored in the same record. Without racing's courses a mini-game cannot
// rebuild them, so it keeps each well-formed one as stored; racing's own load rebuilds and checks them.
const text=(value,max)=>typeof value==='string'&&value.length<=max?value:'';
export function keepMission(day,m) {
  return {id:text(m.id,240),date:day,kind:m.kind,target:m.target,collection:m.collection==='words'?'words':'campaign',
    title:text(m.title,120),description:text(m.description,400),reward:integer(m.reward,0,1000),
    completed:m.completed===true,completedAt:integer(m.completedAt,0,Number.MAX_SAFE_INTEGER)};
}

export function normalizeGarage(saved,mission=keepMission) {
  const result=emptyGarage();
  if(!saved||typeof saved!=='object')return result;
  // Restore each field separately: a broken cosmetic must not erase valid coins.
  result.coins=integer(saved.coins);result.totalEarned=Math.max(result.coins,integer(saved.totalEarned));
  result.owned=[...new Set([...FREE_ITEMS,...(Array.isArray(saved.owned)?saved.owned:[]).filter(id=>itemById(id))])];
  const equipment=object(saved.equipped);
  for(const kind of Object.keys(DEFAULT_EQUIPMENT)){
    const item=knownItem(kind,equipment[kind]);
    if(item&&result.owned.includes(item.id))result.equipped[kind]=item.value;
  }
  for(const game of PLAY_GAMES){
    const equipped=object(object(saved.gameEquipment)[game.id]);
    for(const slot of ['style','title']){const item=GAME_SHOP_ITEMS.find(i=>i.game===game.id&&i.slot===slot&&i.value===equipped[slot]);if(item&&result.owned.includes(item.id))result.gameEquipment[game.id][slot]=item.value;}
    const stats=object(object(saved.gameStats)[game.id]),target=result.gameStats[game.id];
    for(const key of Object.keys(target))target[key]=integer(stats[key],0,key==='bestCombo'?10000:1e9);
    target.correct=Math.min(target.correct,target.total);target.perfectRounds=Math.min(target.perfectRounds,target.rounds);
    const wish=itemById(object(saved.gameWishes)[game.id]);if(wish?.game===game.id&&wish.slot&&!wish.unlockOnly&&!result.owned.includes(wish.id))result.gameWishes[game.id]=wish.id;
  }
  for(const game of BEGINNER_GAMES){const wish=BEGINNER_ITEMS.find(i=>i.id===object(saved.beginnerWishes)[game]&&i.game===game&&i.price>0);if(wish)result.beginnerWishes[game]=wish.id;}
  for(const badge of PLAY_ACHIEVEMENTS)if(object(saved.achievements)[badge.id]===true&&result.owned.includes(badge.rewardId))result.achievements[badge.id]=true;
  result.wish=VEHICLES.some(v=>v.id===saved.wish&&!v.unlockOnly)?saved.wish:saved.wish===null?null:'open';
  result.firstClears=boolRecord(saved.firstClears);result.corrections=boolRecord(saved.corrections);
  result.rewardedRounds=Object.fromEntries(Object.entries(object(saved.rewardedRounds)).filter(([key])=>safeKey(key)).map(([key,r])=>[key,{
    date:/^\d{4}-\d{2}-\d{2}$/.test(r?.date)?r.date:'',coins:integer(r?.coins)
  }]));
  result.dailyRaceCounts=Object.fromEntries(Object.entries(object(saved.dailyRaceCounts)).filter(([day])=>/^\d{4}-\d{2}-\d{2}$/.test(day)).map(([day,count])=>[day,integer(count,0,1_000_000)]));
  for(const [day,m] of Object.entries(object(saved.missions))){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!m||typeof m!=='object'||!['correction','first-clear'].includes(m.kind)||!safeKey(m.target))continue;
    const kept=mission(day,m);
    if(kept)result.missions[day]=kept;
  }
  return result;
}

export function loadGarage(storage,mission) {
  try{return normalizeGarage(JSON.parse(storage.getItem(GARAGE_KEY)),mission);}catch{return emptyGarage();}
}

export function saveGarage(state,storage,mission) {
  try{storage.setItem(GARAGE_KEY,JSON.stringify(normalizeGarage(state,mission)));return true;}catch{return false;}
}

export function buyItem(state,itemId) {
  const next=normalizeGarage(state),item=itemById(itemId);
  if(!item)return {state:next,ok:false,reason:'unknown'};
  if(next.owned.includes(itemId))return {state:next,ok:false,reason:'owned'};
  if(item.unlockOnly||item.price===null)return {state:next,ok:false,reason:'unlock-only'};
  if(next.coins<item.price)return {state:next,ok:false,reason:'insufficient'};
  next.coins-=item.price;next.owned.push(itemId);
  if(item.kind==='vehicle'&&next.wish===item.value)next.wish=null;
  return {state:next,ok:true,reason:null};
}

export function equipItem(state,itemId) {
  const next=normalizeGarage(state),item=itemById(itemId);
  if(!item)return {state:next,ok:false,reason:'unknown'};
  if(!next.owned.includes(itemId))return {state:next,ok:false,reason:'unowned'};
  if(item.ownershipOnly)return {state:next,ok:false,reason:'use-in-game'};
  if(item.slot&&next.gameEquipment[item.game])next.gameEquipment[item.game][item.slot]=item.value;
  else next.equipped[item.kind]=item.value;
  return {state:next,ok:true,reason:null};
}

export function setWish(state,vehicleId) {
  const next=normalizeGarage(state),vehicle=VEHICLES.find(item=>item.id===vehicleId&&!item.unlockOnly);
  if(vehicleId===null)next.wish=null;
  else if(vehicle)next.wish=next.owned.includes(`vehicle-${vehicleId}`)?null:vehicleId;
  return next;
}

// Other mini-games call this only after their own complete-round condition.
// Sharing one ledger prevents switching games to bypass the daily replay limit. The answer bonus
// follows accuracy, not round length, so a perfect round pays the same in every game (15 + 10).
export function awardMiniGame(state,{game,total,correct,completed=false,automatic=false,now=Date.now(),roundId,metrics}={}) {
  const next=normalizeGarage(state),date=seoulDate(now),breakdown=[];
  const noReward=reason=>({state:next,coins:0,breakdown,reason});
  if(automatic)return noReward('automatic');
  if(completed!==true||!Number.isInteger(total)||total<1||total>10000||!Number.isInteger(correct)||correct<0||correct>total)return noReward('unfinished');
  if(!MINI_GAMES.includes(game)||!safeKey(roundId))return noReward('invalid-round');
  if(Object.prototype.hasOwnProperty.call(next.rewardedRounds,roundId))return noReward('duplicate-round');
  const count=next.dailyRaceCounts[date]||0,open=count<REWARDS.dailyRaceLimit;
  if(open){
    breakdown.push({id:'finish',label:'미니게임 완주',coins:REWARDS.finish});
    const bonus=Math.round(REWARDS.miniGameAccuracy*correct/total);
    if(bonus>0)breakdown.push({id:'correct',label:'정답 보상',coins:bonus});
  }
  next.dailyRaceCounts[date]=count+1;
  const coins=breakdown.reduce((sum,line)=>sum+line.coins,0);
  next.coins=Math.min(1_000_000_000,next.coins+coins);next.totalEarned=Math.min(1_000_000_000,next.totalEarned+coins);
  next.rewardedRounds[roundId]={date,coins};
  const newAchievements=recordGameMilestones(next,{game,total,correct,metrics});
  return {state:next,coins,breakdown,newAchievements,reason:open?null:'daily-limit'};
}

// Goals are chosen by the player, never assigned. Keep a purchased goal so the
// game can celebrate it and offer its actual use; a later goal replaces it.
export function setBeginnerGoal(state,game,itemId){
  const next=normalizeGarage(state);
  if(!BEGINNER_GAMES.includes(game))return {state:next,ok:false,reason:'unknown-game'};
  if(itemId===null){delete next.beginnerWishes[game];return {state:next,ok:true,reason:null};}
  const item=BEGINNER_ITEMS.find(i=>i.id===itemId&&i.game===game&&i.price>0);
  if(!item)return {state:next,ok:false,reason:'invalid-item'};
  next.beginnerWishes[game]=item.id;return {state:next,ok:true,reason:null};
}
export function beginnerProgress(state,game,now=Date.now()){
  const next=normalizeGarage(state),available=BEGINNER_GAMES.includes(game);
  const items=available?BEGINNER_ITEMS.filter(i=>i.game===game).map(i=>({...i,owned:next.owned.includes(i.id),equipped:!i.ownershipOnly&&next.equipped[i.kind]===i.value})):[];
  const goal=items.find(i=>i.id===next.beginnerWishes[game])||null;
  return {game,available,coins:next.coins,items,goal,remaining:goal&&!goal.owned?Math.max(0,goal.price-next.coins):0,affordable:!!goal&&!goal.owned&&next.coins>=goal.price,owned:!!goal?.owned,practiceClaimed:Object.prototype.hasOwnProperty.call(next.rewardedRounds,`beginner-practice:${game}:${seoulDate(now)}`)};
}
// Optional word play rewards listening and varied, successful scene changes,
// not language accuracy. Receipts come from this local game's audio/action flow;
// they are not server-verified assessment or a tamper-proof currency.
export function awardBeginnerPractice(state,{game,completed=false,preview=false,actions,now=Date.now()}={}){
  const next=normalizeGarage(state),date=seoulDate(now),breakdown=[];
  const no=reason=>({state:next,coins:0,breakdown,reason});
  if(game!=='word-magic')return no('invalid-round');
  if(preview===true)return no('automatic');
  if(completed!==true||!Array.isArray(actions)||actions.length>64)return no('unfinished');
  const spells=new Set(['grow','shrink','open','close','up','down']);
  const usable=actions.filter(a=>a&&spells.has(a.spell)&&safeKey(a.objectId)&&a.heard===true&&a.changed===true);
  if(new Set(usable.map(a=>`${a.spell}:${a.objectId}`)).size<3||new Set(usable.map(a=>a.spell)).size<2||new Set(usable.map(a=>a.objectId)).size<2)return no('unfinished');
  const id=`beginner-practice:${game}:${date}`;
  if(Object.prototype.hasOwnProperty.call(next.rewardedRounds,id))return no('duplicate-round');
  const count=next.dailyRaceCounts[date]||0;
  if(count>=REWARDS.dailyRaceLimit)return no('daily-limit');
  const coins=5;next.coins=Math.min(1e9,next.coins+coins);next.totalEarned=Math.min(1e9,next.totalEarned+coins);
  next.dailyRaceCounts[date]=count+1;next.rewardedRounds[id]={date,coins};breakdown.push({id:'word-play',label:'배운 말로 실험',coins});
  return {state:next,coins,breakdown,reason:null};
}

export function recordGameMilestones(state,{game,total,correct,metrics}={}){
  if(!Object.prototype.hasOwnProperty.call(state.gameStats,game))return [];
  const stats=state.gameStats[game],add=(key,n)=>{stats[key]=Math.min(1e9,stats[key]+n);};
  add('rounds',1);add('total',total);add('correct',correct);if(correct===total)add('perfectRounds',1);
  const combo=object(metrics).bestCombo;if(Number.isInteger(combo)&&combo>=0&&combo<=10000)stats.bestCombo=Math.max(stats.bestCombo,combo);
  const unlocked=[];for(const a of PLAY_ACHIEVEMENTS.filter(a=>a.game===game))if(stats[a.metric]>=a.target&&!state.achievements[a.id]){state.achievements[a.id]=true;if(!state.owned.includes(a.rewardId))state.owned.push(a.rewardId);unlocked.push({...a,current:a.target,unlocked:true});}
  return unlocked;
}
export function setGameGoal(state,game,itemId){
  const next=normalizeGarage(state);if(!PLAY_GAMES.some(g=>g.id===game))return {state:next,ok:false,reason:'unknown-game'};
  if(itemId===null){delete next.gameWishes[game];return {state:next,ok:true,reason:null};}
  const item=itemById(itemId);if(!item||item.game!==game||!item.slot||item.unlockOnly)return {state:next,ok:false,reason:'invalid-item'};
  if(next.owned.includes(itemId))return {state:next,ok:false,reason:'owned'};next.gameWishes[game]=itemId;return {state:next,ok:true,reason:null};
}
export function gameProgress(state,game){
  const next=normalizeGarage(state);if(!PLAY_GAMES.some(g=>g.id===game))return {game,available:false,coins:next.coins,stats:null,equipment:null,items:[],achievements:[],wish:null,nextAchievement:null};
  const stats={...next.gameStats[game]},equipment={...next.gameEquipment[game]},items=GAME_SHOP_ITEMS.filter(i=>i.game===game).map(i=>({...i,owned:next.owned.includes(i.id),equipped:next.owned.includes(i.id)&&equipment[i.slot]===i.value})),achievements=PLAY_ACHIEVEMENTS.filter(a=>a.game===game).map(a=>({...a,current:Math.min(a.target,stats[a.metric]),unlocked:next.achievements[a.id]===true}));
  return {game,available:true,coins:next.coins,stats,equipment,items,achievements,wish:items.find(i=>i.id===next.gameWishes[game])||null,nextAchievement:achievements.find(a=>!a.unlocked)||null};
}
