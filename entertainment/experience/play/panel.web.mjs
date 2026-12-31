// Keep native dialogs where available. Older phones see the same controls
// inside an overlay. Never patch HTMLElement or the other rooms in Calm.
export function showPanel(node){
  if(node.open)return
  if(typeof node.showModal==='function'&&typeof node.close==='function')return node.showModal()
  const doc=node.ownerDocument,prior=doc.activeElement,shade=doc.createElement('div')
  Object.assign(shade.style,{position:'fixed',inset:'0',zIndex:'10000',display:'flex',
    background:'rgba(0,0,0,.62)',pointerEvents:'auto',touchAction:'pan-y'})
  Object.assign(node.style,{display:'block',position:'relative',inset:'auto',margin:'auto',
    maxHeight:'calc(100% - 32px)',overflowY:'auto',touchAction:'pan-y'})
  // The shade lives inside the scene. Outside taps must not reach its
  // start gesture or take focus away from the open dialog.
  shade.addEventListener('pointerdown',e=>{
    if(e.target===shade){e.preventDefault();e.stopPropagation()}
  })
  node.before(shade)
  shade.append(node)
  node.setAttribute('role','dialog')
  node.setAttribute('aria-modal','true')
  node.setAttribute('open','')
  node.open=true;node.hidden=false;node.tabIndex=-1
  const targets=()=>Array.from(node.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled)'))
    .filter(b=>b.getClientRects().length)
  const focus=part=>{
    (part||node).focus({preventScroll:true})
    // Keep the page in place but reveal even the last choice in landscape.
    part?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  const guard=e=>{if(!node.contains(e.target))focus(targets()[0])}
  const key=e=>{
    if(e.defaultPrevented)return
    if(e.key==='Escape'){e.preventDefault();node.oncancel?.(e)}
    if(e.key!=='Tab')return
    e.preventDefault()
    const items=targets(),i=items.indexOf(doc.activeElement)
    const next=i<0?(e.shiftKey?items.length-1:0):(i+(e.shiftKey?-1:1)+items.length)%items.length
    focus(items[next])
  }
  node.close=()=>{
    if(!node.open)return
    node.open=false;node.hidden=true
    node.removeAttribute('open')
    node.style.display='none'
    node.removeEventListener('keydown',key)
    doc.removeEventListener('focusin',guard,true)
    shade.replaceWith(node)
    prior?.focus?.({preventScroll:true})
  }
  node.addEventListener('keydown',key)
  doc.addEventListener('focusin',guard,true)
  focus(targets()[0])
}
