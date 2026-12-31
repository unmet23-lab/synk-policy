'use strict';
const get=s=>document.querySelector(s);
function markChoice(id){
  for(const key of ['#ok','#edit'])get(key).setAttribute('aria-pressed',String(key===id));
}
function fail(text){
  get('article').hidden=true;
  markChoice(null);
  get('#status').textContent=text;
}
window.addEventListener('hashchange',()=>location.reload());
async function show(){
  const encoded=location.hash.slice(1);
  if(!/^[a-zA-Z0-9_-]{1,3000}$/.test(encoded))throw Error();
  const bytes=Uint8Array.from(atob(encoded.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const o=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(o.pro!==undefined&&o.pro!==0&&o.pro!==1)throw Error();
  const footer=get('#plg-foot');
  if(footer)footer.hidden=o.pro===1;
  if(!/^[a-f0-9]{16}$/.test(o.id)||![o.amount,o.count,o.version,o.price,o.expires].every(n=>Number.isSafeInteger(n)&&n>0)||
    !Number.isInteger(o.rate)||o.rate<0||o.rate>100||o.count>999||o.amount>1e12||o.amount!==Math.round(o.price*o.count*(100+o.rate)/100)||
    !/^\d{4}-\d\d-\d\d$/.test(o.date)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(o.time)||
    typeof o.item!=='string'||!o.item.trim()||o.item.length>48||typeof o.terms!=='string'||o.terms.length>180||
    typeof o.image!=='string'||o.image.length>240||!Number.isFinite(new Date(o.expires).getTime()))throw Error();
  const pendingNote=get('#status').textContent;
  let closed=false, timer;
  const check=()=>{
    if(closed)return false;
    const changed=location.hash.slice(1)!==encoded;
    if(!changed&&Date.now()<o.expires)return true;
    closed=true;
    clearTimeout(timer);
    get('section').hidden=true;
    get('textarea').value='';
    get('#copy').disabled=true;
    fail(changed?pendingNote:'회신 기한이 지나 최신 견적이 필요합니다. 견적을 받은 대화에서 가게에 직접 요청해 주세요.');
    return false;
  };
  window.addEventListener('hashchange',check);
  if(!check())return;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(encoded));
  if(!check())return;
  const mark=Array.from(new Uint8Array(digest).slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
  get('#item').textContent=o.item;
  get('#identity').textContent=o.id+' / '+o.version+'판';
  get('#status').textContent=new Date(o.expires).toLocaleString('ko-KR')+'까지 회신해 주세요.';
  // PC와 가게 개통 모두 여러 품목이나 대량 주문을 수량 1, 단가 합계, 급행료 0으로 묶는다.
  // 가게 개통은 한 줄짜리 묶음도 있다. 첫 품목의 수량과 단가가 있고 제목도 맞을 때만 구별한다.
  const firstLine=o.terms.split('\n',1)[0].match(/^(.+) [1-9]\d*개 [1-9]\d{0,2}(?:,\d{3})*원$/);
  const lead=firstLine?.[1].slice(0,28).trim();
  const packed=o.count===1&&o.rate===0&&(
    o.item==='주문 한 묶음 (아래 상세 조건 확인)'||/ [1-9]\d{0,2}(?:,\d{3})+개$/.test(o.item)||
    (lead&&(o.item===lead||o.item.replace(/ 외 [1-9]\d*건$/,'')===lead)));
  const rows=[['수령',o.date+' '+o.time]];
  if(!packed)rows.push(['수량',o.count+'개'],['개당 금액',o.price.toLocaleString('ko-KR')+'원'],['급행료',o.rate+'%']);
  rows.push(['총 금액',o.amount.toLocaleString('ko-KR')+'원']);
  for(const [key,value] of rows){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=key;dd.textContent=value;get('dl').append(dt,dd);
  }
  get('#terms').textContent=o.terms;
  // 먼저 열린 화면에는 새 소제목이 없을 수 있다.
  const details=get('#details');
  if(details)details.hidden=!packed||!o.terms;
  if(o.image){
    const u=new URL(o.image);
    if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search)throw Error();
    const link=get('#image');link.href=u.href;link.textContent='외부 시안 열기 ('+u.hostname+')';link.hidden=false;
  }
  let copyAttempt=0;
  function select(change){
    if(!check())return;
    markChoice(change?'#edit':'#ok');
    get('section').hidden=false;get('label').hidden=!change;
    function update(){
      if(!check())return;
      copyAttempt++;
      const value=get('input').value.trim();
      get('#copied').textContent='';
      get('#copy').disabled=change&&!value;
      get('textarea').value=change&&!value?'':'솔리오 '+(change?'수정 요청':'조건 확인')+' '+o.id+' '+o.version+'판\n'+mark+(change?'\n내 요청  '+value:'');
    }
    get('input').oninput=update;update();if(change)get('input').focus();
    get('section').scrollIntoView({block:'nearest'});
  }
  get('#ok').onclick=()=>select(false);
  get('#edit').onclick=()=>select(true);
  get('#copy').onclick=async()=>{
    const text=get('textarea').value;
    if(!check()||!text||get('#copy').disabled)return;
    // 답을 바꿨다가 같은 답으로 돌아와도 앞선 복사가 초점과 안내를 가져가지 않는다.
    const attempt=++copyAttempt;
    const current=()=>check()&&attempt===copyAttempt&&text===get('textarea').value;
    const note=get('#copied');
    note.textContent='';
    let limit;
    try{
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise((_,reject)=>{limit=setTimeout(reject,2000);}),
      ]);
      if(!current())return;
      note.textContent='복사했습니다. 원래 대화에 붙여 넣어 보내세요.';
    }catch{
      if(!current())return;
      get('textarea').select();note.textContent='위 내용을 직접 복사하세요.';
    }finally{clearTimeout(limit);}
    note.scrollIntoView({block:'nearest'});
  };
  function refresh(){
    clearTimeout(timer);
    if(check())timer=setTimeout(refresh,Math.min(30000,Math.max(1,o.expires-Date.now())));
  }
  if(!check())return;
  markChoice(null);
  get('article').hidden=false;
  window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',refresh);
  refresh();
}
show().catch(()=>fail('견적을 읽을 수 없습니다. 받은 링크 전체를 다시 열어 주세요. 안 되면 견적을 받은 대화에서 가게에 알려 주세요.'));
