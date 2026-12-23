// The sandboxed GM workspace receives just one system. All edits stay here
// until the GM explicitly applies them. The player download needs no server.
const embedded=window.parent!==window,reserved=new Set(),originals=new Set()
const send=(op,body={})=>window.parent.postMessage({studio:3,op,...body},'*')
if(!embedded){
 refresh215()
 generator({x:0,y:0})
}else{
 document.body.classList.add('embedded')
 window.addEventListener('message',async e=>{
  if(e.source!==window.parent||e.data?.studio!==3)return
  const {op,payload,mode,key}=e.data
  try{
   if(op==='import'){
    const {system,bodies}=readSystem215(payload)
    send('imported',{system,bodies})
   }
   if(op==='start'){
    if(payload){
     P={...emptyStudio(),...payload}
     for(const b of P.bodies)originals.add(b.id)
     for(const k of P.protected||[])reserved.add(k)
    }
    refresh215()
    const star=P.systems[0]
    if(!star||mode==='system')generator({x:0,y:0},star)
    else{
     openMap()
     selected=key;refresh215()
     if(mode==='planet')planetLab(by(key))
     if(mode==='surface')savedGlobe(by(key))
    }
   }
   if(op==='commit'){
    if(document.querySelector('dialog[open]')||!$('studio').hidden||!P.systems[0])throw Error('Finish or cancel the open editor before applying.')
    send('commit',{system:P.systems[0],bodies:P.bodies})
   }
  }catch(error){send('error',{message:error.message})}
 })
 send('loaded')
}
// Keep a conventional select for browsing, and provide a keyboard picker
// beside it. Both route endpoints and surface pins change via the same events.
function searchSelect(select){
 if(!select)return
 const label=select.parentElement
 const query=select.id+'Query'
 const existing=$(query)
 if(existing){existing.value='';existing.setCustomValidity('');existing.nextElementSibling.hidden=true;return}
 const box=document.createElement('div'),input=document.createElement('input'),list=document.createElement('div')
 box.className='searchChoice';list.className='surveyMatches';list.hidden=true
 label.before(box)
 box.append(label,input,list)
 const prompt=select.id==='glSite'?'Find a surface location…':select.id==='genFrom'?'Find departure…':'Find destination…'
 input.type='search';input.id=query;input.placeholder=prompt;input.setAttribute('aria-label',prompt);input.autocomplete='off'
 let index=0
 const clear=()=>{input.value='';input.setCustomValidity('');list.hidden=true}
 select.addEventListener('change',clear)
 input.oninput=e=>{
  e.stopPropagation()
  const q=input.value.trim().toLowerCase()
  if(!q)return clear()
  list.hidden=false;list.replaceChildren();index=0
  input.setCustomValidity('Choose a result or clear this search.')
  const matches=[...select.options].filter(o=>o.text.toLowerCase().includes(q))
  if(!matches.length)list.textContent='No matching locations'
  for(const match of matches.slice(0,40)){
   const btn=document.createElement('button')
   btn.type='button';btn.textContent=match.text
   btn.onclick=()=>{
    clear();select.value=match.value
    for(const event of ['input','change'])select.dispatchEvent(new Event(event,{bubbles:true}))
   }
   list.append(btn)
  }
  list.firstElementChild?.classList.add('on')
 }
 input.onkeydown=e=>{
  if(!['Enter','Escape','ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  if(e.key==='Escape')return clear()
  if(list.hidden)return
  if(e.key==='Enter')return list.children[index]?.click()
  index=Math.max(0,Math.min(list.children.length-1,index+(e.key==='ArrowDown'?1:-1)))
  for(const [i,btn] of [...list.children].entries())btn.classList.toggle('on',i===index)
  list.children[index]?.scrollIntoView({block:'nearest'})
 }
}
