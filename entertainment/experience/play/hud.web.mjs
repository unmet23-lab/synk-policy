import {works,coaching,hudText,says,names,ui} from './words.web.mjs'
import {clamp} from './logic/base.web.mjs'
import {needs,giant,giantKeys} from './cues.web.mjs'
import {showPanel} from './panel.web.mjs'
import {model} from './logic/steps.web.mjs'
import {Hands} from './touch.web.mjs'
export const el=id=>document.getElementById(id)
export const touch=()=>matchMedia('(pointer:coarse)').matches||innerWidth<=750
export function write(node,text){if(node.textContent!==text)node.textContent=text}
export function button(text,action,cls='secondary'){
  const b=document.createElement('button');b.className=cls;b.textContent=text;b.type='button'
  b.addEventListener('click',action);return b
}
const pop=node=>node.animate?.([{transform:'scale(.78)',opacity:.3},{transform:'none',opacity:1}],{duration:230,easing:'cubic-bezier(.2,1.5,.4,1)'})
let delay,flashTimer,unlockPanel
export function notice(text){
  clearTimeout(delay);write(el('notice'),text)
  delay=setTimeout(()=>write(el('notice'),''),3100)
}
export function flash(text,ms=785){
  clearTimeout(flashTimer);write(el('flash'),text)
  el('flash').hidden=!text
  if(text)flashTimer=setTimeout(()=>el('flash').hidden=true,ms)
}
export function message(type,value,g,camera=false){
  if(type==='skip'&&!g.spin&&(!value||g.jumps<9))flash(value?[,hudText.good,hudText.perfect][value]:g.early?hudText.closer:camera?hudText.rise:hudText.missed,420)
  if(type==='gate')flash(hudText.gate(value),760)
  if(type==='burst')flash(g.chain+hudText.chain,650)
  if(type==='crash')flash(hudText.crash,420)
  if(type==='rescue')flash(hudText.rescue(value),640)
  if(type==='crew')flash(hudText.crew,1700)
  if(type==='dodge'&&g.hull)flash(hudText.dodge,344)
}

// Line drawings for the buttons a thumb uses.
const drawing={
  ArrowLeft:'M19 12H5m6-6-6 6 6 6',ArrowRight:'M5 12h14m-6-6 6 6-6 6',Space:'M12 17V4M6 10l6-6 6 6M6 21h12',KeyW:'M2 15c4-9 9-9 10-2-3-1-4 1-3 3 4 3 9 2 13-1M2 20h20',
  left:'M8 21v-4a4.5 4.5 0 0 1 9 0v4M8.4 15.6 4 7M16.6 15.6l4 3M9.4 8.4a3.1 3.1 0 1 0 6.2 0 3.1 3.1 0 1 0-6.2 0',
  right:'M7 21v-4a4.5 4.5 0 0 1 9 0v4M15.6 15.6 20 7M7.4 15.6l-4 3M8.4 8.4a3.1 3.1 0 1 0 6.2 0 3.1 3.1 0 1 0-6.2 0',
  both:'M7.5 21v-4a4.5 4.5 0 0 1 9 0v4M7.9 15.6 3.6 7M16.1 15.6 20.4 7M8.9 8.4a3.1 3.1 0 1 0 6.2 0 3.1 3.1 0 1 0-6.2 0',
  bow:'M5 21v-5a6 6 0 0 1 6-6h2M12.6 13.4a3.3 3.3 0 1 0 6.6 0 3.3 3.3 0 1 0-6.6 0M9 16v5'
}
// His red mitten, for the thumb that holds that hand.
const mitten='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.3 21.2h6.6a1.3 1.3 0 0 0 1.3-1.3v-3.2c1.7-1.1 3.7-2.9 4.2-4.4.4-1.2-.2-2.3-1.3-2.5-1-.2-1.8.5-2.9 1.9V7.6c0-3-1.9-4.9-4.6-4.9S7 4.6 7 7.6v12.3a1.3 1.3 0 0 0 1.3 1.3Z"/></svg>'
const side={ArrowLeft:hudText.toLeft,ArrowRight:hudText.toRight}
const picture=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${drawing[name]}"/></svg>`
function pad(code,text,icon=''){
  const b=document.createElement('button')
  b.className='pad';b.type='button';b.dataset.key=code;b.tabIndex=-1
  if(icon){
    b.innerHTML=picture(icon)
    if(!side[code]){const name=document.createElement('span');name.textContent=text;b.append(name)}
  }else b.textContent=text
  b.setAttribute('aria-label',side[code]||text)
  return b
}
const group=(face,...items)=>{
  const box=document.createElement('div');box.className='keys'
  if(face){const i=document.createElement('img');i.src='assets/face-'+face+'.webp';i.alt=names[face];box.append(i)}
  box.append(...items);return box
}
let buttons=[],shown=''
export function controls(id,g,camera){
  flash('')
  const meters=el('meters'),hud=el('stageHud'),box=el('pads'),phone=touch()
  meters.replaceChildren?.();write(meters,'');meters.className=''
  hud.replaceChildren();hud.removeAttribute('style');hud.className='';hud.hidden=false
  el('say').hidden=true;shown=''
  el('actions').replaceChildren();box.replaceChildren()
  const arrows=()=>[pad('ArrowLeft','←',phone?'ArrowLeft':''),pad('ArrowRight','→',phone?'ArrowRight':'')]
  const jump=text=>pad('Space',phone?text:hudText.space,phone?'Space':'')
  let groups=[]
  if(id==='stage'){
    if(g.stage!=='show'){
      for(let i=0;i<10;i++)hud.append(document.createElement('i'))
      // Two places for two thumbs, or the keys. They light up on the beat.
      if(!camera&&phone)for(let i=0;i<2;i++){const b=document.createElement('b');b.className='thumb';const spot=document.createElement('i');spot.innerHTML=mitten;b.append(spot);box.append(b)}
      else if(!camera)groups=[group('',pad('KeyA','A'),pad('KeyD','D')),group('',...arrows(),pad('ArrowDown','↓')),group('',jump(hudText.jump))]
    }
  }else if(id==='climb'){
    hud.className='bubble';hud.hidden=true
    for(let i=0;i<6;i++){const f=document.createElement('i');f.className='fruit';meters.append(f)}
    if(phone)groups=[group('',...arrows()),group('',...(camera?[]:[pad('Giant',hudText.giant.left,'left')]),jump(hudText.jump))]
    else groups=[...(camera?[]:[group('moru',pad('KeyA','A'),pad('KeyS','S'),pad('KeyD','D'))]),group('mongle',...arrows(),jump(hudText.jump))]
  }else if(id==='harbor'){
    if(g.stage==='boat'){
      // One bubble for the friend who calls, one for the friend who came aboard.
      for(let i=0;i<2;i++){
        const b=document.createElement('p')
        b.className='bubble';b.hidden=true;hud.append(b)
      }
      meters.className='aboard'
      groups=[group('',...arrows()),group('',jump(hudText.hurdle))]
    }else if(phone)groups=[group(''),group('',pad('KeyW',hudText.wave,'KeyW'))]
    else groups=[group('',...arrows()),group('',jump(hudText.strike)),group('',pad('KeyW','W'))]
  }
  buttons=groups.flatMap(box=>[...box.children].filter(b=>b.dataset?.key))
  box.append(...groups)
}
// Light the one key that matters, and press the drawn key with the real one.
function light(id,g,down){
  const want=needs(id,g),act=id==='climb'?giant(g):''
  for(const b of buttons){
    const {key}=b.dataset
    if(key==='Giant'){
      if(b.act!==act){
        b.act=act;b.innerHTML=picture(act)
        const name=document.createElement('span');name.textContent=hudText.giant[act];b.append(name)
        b.setAttribute('aria-label',hudText.giant[act])
      }
      b.classList.toggle('need',giantKeys[act].some(k=>want.includes(k)))
    }else b.classList.toggle('need',want.includes(key))
    b.classList.toggle('pressed',!!down?.(key))
  }
}
// A bubble never leaves the screen, and its tail stays on whoever speaks. Whoever
// flies up to the top edge would be under it, so there it slides to his side.
function bubble(node,text,at,world){
  if(!node)return
  node.hidden=!text
  if(!text)return
  const p=world.project(at.x,at.y,at.z),x=(.5+p.x*.5)*innerWidth
  if(node.textContent!==text||node.wide!==innerWidth){
    if(node.textContent!==text)pop(node)
    write(node,text);node.wide=innerWidth;node.half=node.offsetWidth/2
  }
  const half=node.half,up=50-p.y*50,aside=clamp((18-up)/4)
  const left=clamp(x+(x>innerWidth/2?-1:1)*aside*(half+innerHeight*.075),half+9,innerWidth-half-9)
  node.style.left=left.toFixed(1)+'px'
  node.style.top=clamp(up,14,78).toFixed(2)+'%'
  node.style.setProperty('--told',(1-aside).toFixed(2))
  node.style.setProperty('--tail',clamp(x-left,20-half,half-20).toFixed(1)+'px')
}
// The title of the first screen, spoken where the friend stands.
export function speak(node,at,world){
  if(!at){
    node.half=0
    for(const prop of ['left','top','--tail'])node.style.removeProperty(prop)
    return
  }
  const p=world.project(at.x,at.y,at.z),x=(.5+p.x*.5)*innerWidth
  if(node.wide!==innerWidth||!node.half){node.wide=innerWidth;node.half=node.offsetWidth/2}
  const left=clamp(x,node.half+12,innerWidth-node.half-12)
  node.style.left=left.toFixed(1)+'px';node.style.top=(50-p.y*50).toFixed(2)+'%'
  node.style.setProperty('--tail',clamp(x-left,28-node.half,node.half-28).toFixed(1)+'px')
}
export function update(id,g,hasCamera,world,down){
  let [text,,ratio]=coaching(id,g,hasCamera,touch())
  if(id==='stage'){
    // On a wide screen Bito says it himself. On a tall one his words stay at the
    // foot, clear of the dance, until the show begins and the buttons go there.
    const {line}=g,words=!line?'':line.startsWith('move')?says.stage.moves[line.slice(4)]:says.stage[line]
    const at=innerWidth>innerHeight||g.stage==='show'?world.teacher?.talking:null
    bubble(el('say'),at?words:'',at,world)
    if(words&&g.stage!=='show')text=!at?words:g.stage==='record'?'':text
  }
  const timer=el('timer')
  // At a distance the water under the feet is small. Keep the same beat
  // visible even after the first three skips, without changing the scoring.
  const landing=id==='river'&&hasCamera&&g.stage==='run'
  if(landing)ratio=1-g.toWater/1.2
  timer.classList.toggle('gold',landing&&g.ready)
  if(el('coach').textContent!==text){write(el('coach'),text);el('coach').className=text===hudText.now?'now':''}
  timer.hidden=!Number.isFinite(ratio)
  if(!timer.hidden)timer.firstElementChild.style.transform='scaleX('+clamp(ratio).toFixed(3)+')'
  light(id,g,down)
  const hud=el('stageHud')
  let output=''
  if(id==='stage'){
    if(g.stage==='count'){
      const n=Math.min(4,Math.ceil(g.timeLeft*2)),box=el('flash')
      if(n>0){if(box.textContent!==String(n))pop(box);write(box,String(n));box.hidden=false}
    }else if(g.stage==='record')el('flash').hidden=true
    for(let j=0;j<hud.children.length;j++){
      const bar=hud.children[j],now=j===g.slot
      bar.className=now?'now':g.takes[j]?'done':''
      bar.style.setProperty('--done',now&&g.stage==='record'?(1-g.timeLeft/5).toFixed(3):0)
    }
    thumbs(g)
  }else if(id==='climb'){
    const got=fruits(g),row=el('meters').children
    if(hud.className==='')hud.className='bubble'
    for(let j=0;j<row.length;j++)row[j].classList.toggle('on',j<got)
    bubble(hud,says.climb[g.line]||'',{x:g.x,y:g.y+(world.tall??1.2),z:.3},world)
    hud.classList.toggle('go',g.endangered||g.window)
    return
  }else if(id==='harbor'){
    if(g.stage==='raid')output=String(Math.max(0,Math.ceil(18-g.age)))
    else if(g.stage==='boat'){
      crew(g,world.crew.sheet)
      const {hail,guest}=world.crew,[kind,who]=g.line.split('-')
      bubble(hud.children[0],hail&&kind==='call'?says.harbor.call[who]:'',hail,world)
      bubble(hud.children[1],guest&&kind==='thanks'?says.harbor.thanks[who]:'',guest,world)
      hud.hidden=false;return
    }
  }else if(id==='river'){
    output=Math.floor(g.z).toLocaleString('ko-KR')+' m'
  }
  write(el('meters'),output)
  hud.hidden=id==='river'
}
// Everybody who can be fetched, lit up once aboard, over a bar for every blow
// the boat still takes.
function crew(g,sheet){
  if(!sheet)return
  const name=hudText.lives+g.hull+hudText.saved+g.met.length
  let box=el('meters').firstElementChild
  if(!box){
    const hull=document.createElement('p');hull.append(...Array.from({length:4},()=>document.createElement('i')))
    box=document.createElement('div');box.setAttribute('role','img');box.append(faces(g.met,sheet),hull);el('meters').append(box)
  }
  if(box.ariaLabel===name)return
  box.setAttribute('aria-label',name)
  const [row,hull]=box.children
  Object.keys(names).forEach((who,i)=>{
    const face=row.children[i],lit=g.met.includes(who)
    if(lit&&face.className==='away')pop(face)
    face.className=lit?'':'away'
  });[...hull.children].forEach((bar,i)=>{bar.className=i<g.hull?'':'gone'})
}
// Where the thumbs go to hold his hands the way Bito holds his. The yellow spot
// runs a little ahead, so whoever follows it is on the beat.
function thumbs(g){
  const box=el('pads').children
  if(box[0]?.className!=='thumb')return
  const f=g.stage==='record'?model(g.shown,Math.max(0,g.step8-(g.shown>g.slot?10:0)+.34)):null
  for(let i=0;i<2;i++){
    const [x,y]=Hands.rest(i),at=f?Hands.at(i,f):[x,y],b=box[i]
    b.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
    b.firstElementChild.style.transform=`translate(${(at[0]-x).toFixed(1)}px,${(at[1]-y).toFixed(1)}px)`
    b.firstElementChild.className=f&&g.fit>.6?'on':''
  }
}
// Two fruits in every round: the one on the way and the one at the end of it.
export const fruits=g=>g.stage==='celebrate'||g.stage==='win'?6:Math.min(6,g.round*2+Number(g.key))
// A picked fruit flies up to its place in the row.
export function pick(at,world,n){
  const slot=el('meters').children[n-1],p=world.project(at[0],at[1],0)
  if(!slot?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const to=slot.getBoundingClientRect(),f=document.createElement('i')
  f.className='flying';el('live').append(f)
  const x=(.5+p.x*.5)*innerWidth,y=(.5-p.y*.5)*innerHeight,tx=to.left+to.width/2,ty=to.top+to.height/2
  const step=(x,y,s)=>`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s})`
  f.animate([{transform:step(x,y,1.1)},{transform:step(x+(tx-x)*.25,y-46,1.36),offset:.3,easing:'cubic-bezier(.5,0,.8,.6)'},{transform:step(tx,ty,to.width/44)}],{duration:620,easing:'ease-out'}).onfinish=()=>{
    f.remove();slot.animate([{transform:'scale(1.7)'},{transform:'none'}],{duration:320,easing:'cubic-bezier(.2,1.7,.4,1)'})
  }
}
// Everyone rescued in this run, cut from the last rows of the sheet the scene
// already holds. Whoever is still out at sea stays dim, so there is someone to
// go back for.
export function faces(met,sheet){
  const row=document.createElement('div')
  row.className='faces'
  Object.keys(names).forEach((who,i)=>{
    const face=document.createElement('canvas')
    face.width=face.height=128
    face.getContext('2d').drawImage(sheet,0,1152+i*128,128,128,0,0,128,128)
    if(!met.includes(who))face.className='away'
    row.append(face)
  })
  row.setAttribute('role','img')
  row.setAttribute('aria-label',met.map(who=>names[who]).join(', ')||ui.nobody)
  return row
}
// The end of a work: its best picture goes on, one number, and what to do next.
export function ending({score,unit='',words=false,remark='',extra=null,choices=[]}){
  const big=el('score'),small=document.createElement('small')
  big.replaceChildren(score,...(unit?[small]:[]));small.textContent=unit
  big.classList.toggle('words',words)
  write(el('remark'),remark);el('remark').hidden=!remark
  el('extras').replaceChildren(...(extra?[extra]:[]))
  el('after').replaceChildren(...choices.map(([text,fn],i)=>button(text,fn,i?'secondary':'primary')))
  el('end').hidden=false
  // A last tap in the game must not choose for them.
  const list=[...el('after').children]
  for(const b of list)b.disabled=true
  clearTimeout(unlockPanel);unlockPanel=setTimeout(()=>{for(const b of list)b.disabled=false},520)
}
export function sheet(title,description,options,{tag='',extra=null,dismiss,look='',calm=false}={}){
  const node=el('panel')
  // `calm`: nothing has to be pressed here, so no button calls for it.
  if(node.dataset)node.dataset.look=look
  write(el('eyebrow'),tag);write(el('heading'),title);write(el('detail'),description)
  el('choices').replaceChildren(...options.map(([text,fn],i)=>button(text,fn,i||calm?'secondary':'primary')))
  el('extra').replaceChildren(...(extra?[extra]:[]))
  // Paused: one play sign over the frozen scene. A touch anywhere goes on.
  if(look==='pause'){
    const go=el('choices').firstElementChild
    go.setAttribute('aria-label',go.textContent)
    go.innerHTML='<svg viewBox="0 0 24 24"><path d="M7 4.8v14.4L19 12Z"/></svg>'
  }
  node.onclick=look==='pause'?e=>{if(!e.target.closest('button'))dismiss()}:null
  el('close').hidden=!dismiss;el('close').onclick=dismiss||null
  // Stop native repeated Escapes from dismissing a mandatory handoff.
  node.onkeydown=e=>{
    if(e.key==='Escape'){
      e.preventDefault()
      if(!e.repeat)dismiss?.()
    }else if(e.code==='Space'&&e.target===el('heading'))e.preventDefault()
  }
  node.oncancel=e=>{e.preventDefault();dismiss?.()}
  showPanel(node)
  // A Space press intended for the last jump must not confirm the next
  // dialog. Focus the heading on automatic transitions, then Tab to act.
  const heading=el('heading')
  heading.tabIndex=-1
  const target=dismiss?el('choices').firstElementChild:heading
  target?.focus({preventScroll:true})
  node.scrollTop=0
}
export function helpTable(rows){
  const list=document.createElement('dl')
  for(const [k,v] of rows){
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=k;dd.textContent=v;list.append(dt,dd)
  }
  return list
}
export {works}
