import {works,playNames,coaching,hudText,says,names,ui} from './words.mjs'
import {clamp} from './logic/base.mjs'
import {FINISH} from './logic/river.mjs'
import {showPanel} from './panel.mjs'
export const el=id=>document.getElementById(id)
export const touch=()=>matchMedia('(pointer:coarse)').matches||innerWidth<=750
export function write(node,text){if(node.textContent!==text)node.textContent=text}
export function button(text,action,cls='secondary'){
  const b=document.createElement('button');b.className=cls;b.textContent=text;b.type='button'
  b.addEventListener('click',action);return b
}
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
export function message(type,value,g){
  if(type==='skip'&&!g.spin)flash([hudText.closer,hudText.good,hudText.perfect][value],355)
  if(type==='gate')flash(hudText.gate,430)
  if(type==='burst')flash(g.chain+hudText.chain,650)
  if(type==='pop')flash(hudText.tickle,590)
  if(type==='launch')flash(g.streak>=2?hudText.together+g.streak+hudText.streak:hudText.launch,640)
  if(type==='save')flash(hudText.catch)
  if(type==='fall')flash(hudText.tryJump)
  if(type==='key')flash(hudText.key,550)
  if(type==='star')flash(hudText.star,610)
  if(type==='stage'&&playNames[g.round]&&['relay','summit'].includes(value))flash(playNames[g.round],945)
  if(type==='crash')flash(hudText.crash,420)
  if(type==='rescue')flash(hudText.rescue(value),640)
  if(type==='crew')flash(hudText.crew,1700)
  if(type==='dodge'&&g.hull)flash(hudText.dodge,344)
}
export function controls(id,g,camera){
  flash('')
  write(el('meters'),'')
  const hud=el('stageHud')
  hud.replaceChildren();hud.removeAttribute('style');hud.className='';hud.hidden=false
  el('say').hidden=true
  el('actions').replaceChildren();el('pads').replaceChildren()
  let keys=[]
  if(id==='stage'){
    if(g.stage!=='show'){
      for(let i=0;i<10;i++)el('stageHud').append(document.createElement('i'))
    }
  }else if(id==='climb'){
    if(!camera)keys=[[hudText.left,'KeyA'],[hudText.bow,'KeyS'],[hudText.right,'KeyD']]
    keys.push(['←','ArrowLeft'],['→','ArrowRight'],[hudText.jump,'Space'])
  }else if(id==='harbor'){
    if(g.stage==='boat'){
      // One bubble for the friend who calls, one for the friend who came aboard.
      for(let i=0;i<2;i++){
        const b=document.createElement('p')
        b.className='bubble';b.hidden=true;hud.append(b)
      }
      keys=[['←','ArrowLeft'],['→','ArrowRight'],[hudText.hurdle,'Space']]
    }else keys=[[hudText.wave,'KeyW']]
  }
  for(const [text,key] of keys){
    const b=button(text,()=>{},'pad')
    b.dataset.key=key;b.tabIndex=-1;el('pads').append(b)
  }
}
// A bubble never leaves the screen, and its tail stays on whoever speaks.
function bubble(node,text,at,world){
  if(!node)return
  node.hidden=!text
  if(!text)return
  const p=world.project(at.x,at.y,at.z),x=(.5+p.x*.5)*innerWidth
  if(node.textContent!==text||node.wide!==innerWidth){write(node,text);node.wide=innerWidth;node.half=node.offsetWidth/2}
  const half=node.half,left=clamp(x,half+9,innerWidth-half-9)
  node.style.left=left+'px'
  node.style.top=clamp(50-p.y*50,16,76)+'%'
  node.style.setProperty('--tail',clamp(x-left,16-half,half-16)+'px')
}
export function update(id,g,hasCamera,world){
  let [text,note,ratio]=coaching(id,g,hasCamera,touch())
  if(id==='stage'){
    // On a wide screen Bito says it himself. On a tall one his words stay at the
    // foot, clear of the dance, until the show begins and the buttons go there.
    const {line}=g,words=!line?'':line.startsWith('move')?says.stage.moves[line.slice(4)]:says.stage[line]
    const at=innerWidth>innerHeight||g.stage==='show'?world.teacher?.talking:null
    bubble(el('say'),at?words:'',at,world)
    if(words&&g.stage!=='show')text=!at?words:g.stage==='record'?'':text
  }
  const timer=el('timer')
  write(el('coach'),text);write(el('explain'),note)
  timer.hidden=!Number.isFinite(ratio)
  if(!timer.hidden)timer.firstElementChild.style.transform='scaleX('+clamp(ratio)+')'
  const hud=el('stageHud')
  let output=''
  if(id==='stage'){
    if(g.stage==='count'){
      output=hudText.count+Math.min(4,Math.ceil(g.timeLeft*2))
      const n=Math.min(4,Math.ceil(g.timeLeft*2))
      if(n>0){write(el('flash'),String(n));el('flash').hidden=false}
    }else if(g.stage==='record'){
      el('flash').hidden=true
      output=hudText.beat(g.slot+1,Math.min(10,Math.floor((5-g.timeLeft)*2+1e-5)+1))
    }else output=g.count+hudText.stage
    for(let j=0;j<hud.children.length;j++)hud.children[j].className=j===g.slot?'now':g.takes[j]?'done':''
  }else if(id==='climb'){
    output=(g.round+1)+' / 3     '+playNames[g.round]
    bubble(hud,g.y>7.7?'':says.climb[g.line]||'',{x:g.x,y:g.y+(world.tall??1.2),z:.3},world)
    hud.classList.toggle('go',g.endangered||g.window||!!g.boost)
  }else if(id==='harbor'){
    if(g.stage==='raid')output=hudText.base+g.buildings.size+hudText.attacks+g.tape.length+hudText.times+Math.max(0,Math.ceil(18-g.age))+hudText.seconds
    else if(g.stage==='boat'){
      output=hudText.lives+g.hull+hudText.saved+g.met.length+'     '+g.impacts.length+' / '+g.tape.length
      const {hail,guest}=world.crew,[kind,who]=g.line.split('-')
      bubble(hud.children[0],hail&&kind==='call'?says.harbor.call[who]:'',hail,world)
      bubble(hud.children[1],guest&&kind==='thanks'?says.harbor.thanks[who]:'',guest,world)
    }
  }else if(id==='river'){
    output=Math.floor(g.z)+' m  /  '+FINISH+' m       '+g.chain+hudText.chainLives+g.energy
    const delta=world.project(g.x,g.y+.2,0)
    const water=world.project(g.x,.01,0)
    hud.style.left=clamp(50+delta.x*50,4,96)+'%'
    const top=clamp(50-water.y*50,9,innerHeight<725?74:79)
    hud.style.top=top+'%'
    hud.style.setProperty('--dist',(Math.max(0,top*.01+delta.y*.5-.5)*innerHeight).toFixed(1)+'px')
    hud.classList.toggle('hit',g.ready)
    hud.hidden=g.vy>0||g.stage==='flight'
  }
  write(el('meters'),output)
  if(id!=='river'&&id!=='climb')hud.hidden=false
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
export function sheet(title,description,options,{tag='',extra=null,dismiss}={}){
  const node=el('panel')
  write(el('eyebrow'),tag);write(el('heading'),title);write(el('detail'),description)
  el('choices').replaceChildren(...options.map(([text,fn],i)=>button(text,fn,i?'secondary':'primary')))
  el('extra').replaceChildren(...(extra?[extra]:[]))
  el('close').hidden=!dismiss;el('close').onclick=dismiss||null
  // Stop native repeated Escapes from dismissing a mandatory handoff.
  node.onkeydown=e=>{
    if(e.key==='Escape'){
      e.preventDefault()
      if(!e.repeat)dismiss?.()
    }else if(e.code==='Space'&&e.target===el('heading'))e.preventDefault()
  }
  node.oncancel=e=>{e.preventDefault();dismiss?.()}
  // A last tap on the water or pier can arrive just after the score
  // covers it. Disarm only the first automatic sheet, not its submenus.
  const arrival=['switch','result'].includes(document.body.dataset.phase)
  clearTimeout(unlockPanel);el('close').disabled=false
  if(arrival&&!node.open){
    const buttons=[...el('choices').children,el('close')]
    for(const b of buttons)b.disabled=true
    unlockPanel=setTimeout(()=>{for(const b of buttons)b.disabled=false},520)
  }
  showPanel(node)
  // A Space press intended for the last jump must not confirm the next
  // dialog. Focus the heading on automatic transitions, then Tab to act.
  const passive=arrival||!dismiss
  const heading=el('heading')
  heading.tabIndex=-1
  const target=passive?heading:el('choices').firstElementChild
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
