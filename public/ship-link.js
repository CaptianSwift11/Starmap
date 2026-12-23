import {shipPanel,shipAdjustment,stepButtons,imageViewer} from './ship-panel.js'

// Paired clients keep ship views in memory only. Closing the deck, changing
// sheets or losing the connection invalidates pending requests and images.
export function playerShips({request,get}){
 const el=id=>document.getElementById(id)
 const body=el('linkedShip'),pick=el('whichShip'),info=el('shipNotice'),reload=el('refreshShip')
 const modal=document.createElement('dialog')
 modal.className='shPopup'
 modal.onclose=()=>{if(!modal.open)modal.replaceChildren()}
 document.body.append(modal)
 const css=document.createElement('link')
 css.rel='stylesheet';css.href='/ship.css';document.head.append(css)
 const photos=new Map()
 let generation=0,active=null,version='',busy=false,views=[],v=null,tab='overview',paused=false
 function valid(n){return n===generation&&active&&active.key===get().key&&active.id===get().id}
 const call=data=>request({...data,id:active.id,key:active.key})
 function clear(){
  if(modal.open)modal.close()
  modal.replaceChildren()
  views=[];v=null;version='';pick.replaceChildren();pick.hidden=true;body.replaceChildren();photos.clear()
 }
 function stop(){
  generation++;busy=false;active=null;clear();info.textContent='';reload.disabled=false
 }
 function label(message){info.textContent=message}
 async function image(row,n=generation){
  const identity=v.ref
  const cached=photos.get(row.version)
  if(cached)return cached
  const r=await call({action:'shipImage',ref:v.ref,item:row.id,version:row.version})
  if(!valid(n)||v?.ref!==identity||!v.shipMedia?.some(o=>o.version===row.version))return
  if(!r.image)throw Error(r.error||'Image unavailable.')
  photos.set(row.version,r.image)
  return r.image
 }
 function draw(){
  if(!v){
   body.replaceChildren()
   label('No ships shared yet. Your GM can link this character in Party and grant access from Fleet.')
   return
  }
  const media=v.shipMedia||[]
  const images=new Map(media.map(r=>[r.id,photos.get(r.version)]))
  body.innerHTML=shipPanel(v,{tab,paused,images})
  const pending=media.filter(r=>!images.get(r.id)&&(tab==='images'||r.kind==='Portrait'))
  if(pending.length)loadImages(pending,generation,v,tab)
 }
 async function loadImages(rows,n,view,page){
  try{
   for(const row of rows){
    if(!valid(n)||view!==v||page!==tab)return
    await image(row,n)
   }
   if(valid(n)&&view===v&&page===tab&&rows.every(r=>photos.has(r.version)))draw()
  }catch{if(valid(n))label('Could not load images. Refresh to try again.')}
 }
 async function refresh(message='',manual=false){
  if(!active||busy)return
  const n=generation
  busy=reload.disabled=true
  try{
   const r=await call({action:'readShips',version:manual?'':version})
   if(!valid(n))return
   if(r.error||!r.unchanged&&!Array.isArray(r.ships))throw Error(r.error||'No ship connection.')
   if(!r.unchanged){
    const before=v
    paused=!!r.paused;views=r.ships;version=r.version||''
    pick.replaceChildren(...views.map(s=>new Option([s.name,s.registry].filter(Boolean).join(' · '),s.ref)))
    pick.hidden=views.length<2
    v=views.find(s=>s.ref===before?.ref)||views[0]
    if(v)pick.value=v.ref
    const allowed=new Set(views.flatMap(o=>o.shipMedia?.map(row=>row.version)||[]))
    for(const key of photos.keys())if(!allowed.has(key))photos.delete(key)
    if(before?.ref!==v?.ref)tab='overview'
    if(modal.open&&(before?.revision!==v?.revision||before?.ref!==v?.ref)){
     modal.close();modal.replaceChildren();message='Ship changed. Review the latest values before editing.'
    }
    if(!v)modal.replaceChildren()
    draw()
   }
   if(v)label(message||(paused?'The GM paused sync. This is the last saved ship.':v.write.length?'Connected · Changes are saved to the shared ship.':'Connected · Read only.'))
  }catch(e){
   if(valid(n)){clear();label('Ship link interrupted. Check your connection and refresh.')}
  }finally{
   if(valid(n))busy=reload.disabled=false
  }
 }
 function open(){
  stop()
  const {id,key}=get()
  if(!id||!key)return
  active={id,key};tab='overview';label('Checking ship access…');refresh()
 }
 function popup(title,zoom=false){
  modal.classList.toggle('shZoom',zoom)
  modal.innerHTML='<div class="shTools"><strong></strong><button type="button" class="shBtn">Close</button></div>'
  modal.querySelector('strong').textContent=title
  modal.querySelector('button').onclick=()=>modal.close()
  modal.showModal()
 }
 async function adjust(section,item){
  const view=v,n=generation
  const {title,fields,action}=shipAdjustment(view,section,item)
  popup(title)
  const form=document.createElement('form')
  form.innerHTML=fields+'<small>Saving changes the shared ship for everyone.</small><button class="shBtn shHot">'+action+'</button><small role="alert"></small>'
  modal.append(form)
  stepButtons(form)
  form.onsubmit=async e=>{
   e.preventDefault()
   if(!valid(n)||!modal.open||!form.isConnected)return
   if(busy){form.querySelector('[role=alert]').textContent='Updating ship. Try again in a moment.';return}
   const save=form.querySelector('.shHot')
   busy=reload.disabled=save.disabled=true
   let message
   try{
    const r=await call({action:'editShip',section,item,ref:view.ref,revision:view.revision,value:section==='maintenance'?true:+form.elements.value.value})
    message=r.saved?'Saved · '+title:r.error||'Ship unavailable. Refresh to check access.'
   }catch{message='Connection lost. Check the ship before repeating this change.'}
   if(!valid(n))return
   busy=reload.disabled=save.disabled=false
   modal.close();modal.replaceChildren()
   await refresh(message,true)
  }
 }
 body.onclick=async e=>{
  const b=e.target.closest('[data-do]')
  if(!b||!v)return
  const [a,k,t]=b.dataset.do.split(':'),n=generation
  try{
   if(a==='deckTab'){tab=k;draw()}
   if(a==='deckValue')await adjust(k,t)
   if(a==='deckImage'){
    const row=v.shipMedia.find(r=>r.id===k),src=await image(row)
    if(!valid(n)||!src||!v?.shipMedia?.some(r=>r.version===row.version))return
    popup(row.name,true);imageViewer(modal,src,row.name)
   }
  }catch{if(valid(n))label('Ship controls unavailable. Refresh and try again.')}
 }
 pick.onchange=()=>{v=views.find(r=>r.ref===pick.value);tab='overview';draw();refresh()}
 reload.onclick=()=>refresh('',true)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 setInterval(()=>{if(active&&!document.hidden)refresh()},8000)
 return {open,stop,matches:()=>!active||valid(generation)}
}
