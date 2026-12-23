import {$,icon} from './ui.js'
import {dateGrid} from './calendar.js'
import {sessionStates,missionState,reservedSection} from './journal.js'

// A session is a single workspace. Titles, Markdown and tasks use ordinary
// browser fields, so typing never needs to replace the document.
export function sessionUI({get,change,typeField,btn,esc,uuid,notify,open,openLink,find,readNotes,links,initLinks,
 dateLabel,calendarField,minute,gauge,badgeClass,sub,redraw,reveal}){
 let view={}
 function select(id,page=''){view={id,page}}
 const reset=()=>select('')
 const current=()=>find('sessions',view.id)
 const page=()=>find('sessionNotes',view.page)
 const query=sel=>$('jrDetail')?.querySelector(sel)
 const action=(op,label,cls='jrText')=>'<button type="button" data-jr="'+op+'" class="'+cls+'">'+label+'</button>'
 const keyFor=(scope,stem)=>{
  const used=new Set(scope.map(o=>o.name.toLowerCase()))
  let i=scope.length+1
  while(used.has(stem.toLowerCase()+' '+i))i++
  return stem+' '+i
 }
 function focus(sel,select=false){
  const field=query(sel)
  if(!field)return
  field.focus({preventScroll:true})
  if(select)field.select()
  field.scrollIntoView({block:'nearest'})
 }
 function capture(){
  const el=document.activeElement,id=$('jrSession')?.dataset.key
  if(!id||!$('jrDetail').contains(el)||!el.matches('textarea,input,select')||!el.name)return
  const name=el.name,start=el.selectionStart,end=el.selectionEnd,top=el.scrollTop
  const oldPage=view.page
  return ()=>{
   if(view.id!==id||view.page!==oldPage)return
   const next=query('[name="'+name+'"]')
   if(!next)return
   next.focus({preventScroll:true})
   if(start!=null)next.setSelectionRange(start,end)
   next.scrollTop=top
  }
 }
 function field(key,value,title,max,placeholder,cls=''){
  return '<div class="jrStretch '+cls+'" data-value="'+esc(value)+'"><textarea rows="1" class="jrFieldText" data-bind="'+key+'" aria-label="'+title+'" name="'+key+'" maxlength="'+max+'" placeholder="'+placeholder+'">\n'+esc(value)+'</textarea></div>'
 }
 function prep(s){
  const n={done:s.prep.filter(t=>t.done).length,total:s.prep.length}
  const rows=s.prep.map(({text,done},i)=>
   '<div class="jrPrepRow" data-index="'+i+'"><button class="jrTask" data-do="prepTask:'+s.id+':'+i+'" role="checkbox" aria-label="Mark task '+(i+1)+' complete" aria-checked="'+done+'"><span>'+(done?'✓':'')+'</span></button>'+
   field('prep'+i,text,'Task '+(i+1),500,'Task')+
   '<div class="jrPrepTools"><button data-jr="up" aria-label="Move task up" '+(!i?'disabled':'')+'>↑</button><button data-jr="down" aria-label="Move task down" '+(i+1===n.total?'disabled':'')+'>↓</button><button data-jr="remove" aria-label="Remove task">×</button></div></div>'
  ).join('')
  return sub('Session prep<span>'+n.done+' / '+n.total+'</span>',(n.total?gauge(n):'')+rows+
   '<form id="jrAddTask"><input name="task" placeholder="Add a prep task…" aria-label="New prep task" value="'+esc(view.draft)+'" maxlength="500" required><button class="jrAdd">'+icon('plus')+'Add</button></form>')
 }
 function notes(s,pages){
  const p=page(),text=p?p.text:s.notes
  const tabs=[{id:'',name:'Main note'},...pages].map(o=>
   '<button data-jr="page" data-key="'+o.id+'" aria-pressed="'+(view.page===o.id)+'">'+esc(o.name)+'</button>'
  ).join('')
  const tools=action('mode',view.writing?'Read':'Edit')+action('expand',view.expanded?'Back to session':'Expand')
  const heading=p?'<div class="jrPageTitle">'+field('pageName',p.name,'Note title',120,'Note title','jrNoteName')+action('detach','Detach')+'</div>':''
  const content=view.writing?'<textarea id="jrMarkdown" name="notes" data-bind="notes" maxlength="500000" placeholder="Write GM notes in Markdown…" aria-label="GM notes · Markdown">\n'+esc(text)+'</textarea>':
   (text?readNotes(text):action('mode',icon('note')+'Write your first line…','jrAdd'))
  return '<div class="jrSection jrNotebook"><div class="jrTitle">'+(view.expanded?esc(s.name):'Session notes')+'<div class="jrNoteTools">'+tools+'</div></div>'+
   '<div class="jrTabs" role="group" aria-label="Session notes">'+tabs+action('add',icon('plus')+'Add note','jrAdd')+'</div>'+heading+content+'</div>'
 }
 function footer(s){
  const {vault}=get()
  return '<div class="jrActions">'+btn('see:'+s.id,'Inspector','panel')+openLink(vault?.paths?.[view.page||s.id])+'</div>'
 }
 function body(s){
  if(view.id!==s.id)select(s.id)
  const pages=(get().c.sessionNotes||[]).filter(p=>p.session===s.id)
  if(view.page&&!pages.some(p=>p.id===view.page))view.page=''
  const tools=(s.status==='Planned'?btn('beginSession:'+s.id,'Start session'):s.status==='In progress'?btn('sessionEdit:'+s.id+':finish','Wrap up'):btn('sessionEdit:'+s.id+':next','Plan next session'))+
   btn('sessionWrite:'+s.id,'Write notes','note')
  const states=sessionStates.map(label=>'<option '+(s.status===label?'selected':'')+'>'+label+'</option>').join('')
  const dates=esc(dateLabel(s.time))+(s.ended!=null?' – '+esc(dateLabel(s.ended)):'')
  return '<div id="jrSession" data-key="'+s.id+'" class="jrHeader"><div class="jrLine">'+
   '<select name="status" aria-label="Session status" class="jrBadge '+badgeClass(s.status)+'">'+states+'</select>'+
   '<button data-jr="dates" aria-label="Edit campaign dates" aria-expanded="false" class="jrDue">'+icon('clock')+'<span>'+dates+'</span> ▾</button></div>'+
   '<form id="jrDates" hidden>'+calendarField('Campaign start','date',s.time,true)+(s.status==='Finished'?calendarField('Campaign end','ended',s.ended):'')+
   '<div class="jrActions"><button class="btn">Set dates</button>'+action('dates','Cancel')+'</div></form>'+
   field('name',s.name,'Session title',120,'Session title','jrSessionName')+
   '<div class="jrActions">'+tools+'</div></div>'+sub('Session summary',field('summary',s.summary,'Session summary',20000,'Add a summary…','jrSummary'))+
   prep(s)+links(s,'sessions')+notes(s,pages)+footer(s)
 }
 function editSession(update){
  const id=view.id
  change(n=>update(n.sessions.find(r=>r.id===id),n))
 }
 function status(status,start=false){
  const s=current()
  const noEnd=status==='Finished'&&s.time>get().c.now
  reveal(s.id)
  editSession((item,c)=>{
   item.status=status
   if(start)item.time=c.now
   item.ended=status==='Finished'&&!noEnd?c.now:null
  })
  if(noEnd){
   notify('The clock is before this session. Choose an end date when ready.')
   dates('ended')
  }
 }
 function write(){
  if(!view.writing){view.writing=true;redraw()}
  focus('#jrMarkdown')
 }
 function command(a,id,mode){
  if(a==='sessionPage'){
   const p=find('sessionNotes',id)
   select(p.session,p.id);open('sessions',p.session)
   query('.jrNotebook').scrollIntoView({block:'start'});return
  }
  if(!id||mode==='next'){
   const {c}=get(),last=mode==='next'?find('sessions',id):null
   const links=(last?.links||[]).filter(k=>{
    const m=find('missions',k)
    return m&&missionState(m)==='Active'
   })
   const prep=structuredClone(last?.prep.filter(t=>!t.done)||[])
   id=uuid()
   const s={id,name:keyFor(c.sessions||[],'Session'),time:c.now,status:'Planned',ended:null,prep,links,summary:'',notes:''}
   change(n=>(n.sessions??=[]).push(s))
   select(id);view.writing=true
   open('sessions',id);focus('[name=name]',true);return
  }
  if(view.id!==id||get().activeTab!=='sessions'){
   select(id);open('sessions',id)
  }
  if(a==='sessionWrite')return write()
  if(a==='beginSession')return status('In progress',true)
  if(mode==='finish'){
   status('Finished')
   if($('jrDates').hidden)focus('[name=summary]')
   return
  }
  view.expanded=false;redraw();focus('[name=name]',true)
 }
 function dates(key='date'){
  const form=$('jrDates')
  form.hidden=!form.hidden
  query('.jrDue').setAttribute('aria-expanded',String(!form.hidden))
  if(form.hidden){form.reset();return}
  showMonth(form.querySelector('[data-calendar="'+key+'"]'),true)
 }
 function showMonth(button,force=false){
  const box=button.nextElementSibling,field=$('jrDates').elements[button.dataset.calendar]
  for(const cal of $('jrDates').querySelectorAll('.jrCal'))if(cal!==box)cal.hidden=true
  box.hidden=!force&&!box.hidden
  if(!box.hidden)dateGrid(box,field,get().c)
 }
 function bind(field){
  const key=field.dataset.bind,task=key.startsWith('prep'),name=key==='name'||key==='pageName'
  const prop=task?'text':name?'name':key==='notes'&&view.page?'text':key
  const kind=key==='pageName'||key==='notes'&&view.page?'sessionNotes':'sessions'
  const id=kind==='sessions'?view.id:view.page,i=task?Number(key.slice(4)):null
  const stored=()=>task?find('sessions',id)?.prep[i]?.text:find(kind,id)?.[prop]
  const single=task||name
  const restore=()=>{
   if(!field.isConnected||stored()==null)return
   field.value=stored()
   if(key!=='notes')field.parentElement.dataset.value=field.value
  }
  if(single){
   field.onkeydown=e=>{
    if(e.key!=='Enter'||e.isComposing)return
    e.preventDefault()
    if(key==='pageName'&&view.writing)return focus('#jrMarkdown')
    if(key==='name')return focus('[name=summary]')
    field.blur()
   }
   field.onblur=restore
  }
  field.oninput=()=>{
   if(single&&/[\r\n]/.test(field.value))field.value=field.value.replace(/[\r\n]+/g,' ')
   const text=single?field.value.trim():field.value
   if((task||prop==='notes')&&reservedSection.test(text)){
    restore();notify('Leave Starmap section markers outside the editable text.');return
   }
   if(key!=='notes')field.parentElement.dataset.value=field.value
   if(single&&!text||text===stored())return
   const patch=task?{prep:current().prep.map((t,j)=>i===j?{...t,text}:t)}:{[prop]:text}
   typeField(field,kind,id,patch)
   if(key==='name')document.querySelector('#jrMenu [aria-pressed=true] b').textContent=text
   if(key==='pageName')query('.jrTabs [aria-pressed=true]').textContent=text
  }
 }
 function handle(button){
  const {jr:op,key}=button.dataset
  const s=current()
  if(op==='dates')return dates()
  if(op==='link'){
   const box=$('jrLinks')
   box.hidden=!box.hidden
   if(!box.hidden){
    box.replaceChildren()
    initLinks(new Set(s.links),true,id=>{
     try{editSession(o=>(o.links??=[]).push(id));query('[data-jr=link]').click()}catch(e){notify(e.message)}
    }).focus()
   }
   return
  }
  if(op==='unlink')return editSession(o=>o.links=o.links.filter(id=>id!==key))
  if(['up','down','remove'].includes(op)){
   const i=+button.closest('.jrPrepRow').dataset.index,j=op==='up'?i-1:i+1
   editSession(({prep})=>{
    if(op==='remove')prep.splice(i,1)
    else [prep[i],prep[j]]=[prep[j],prep[i]]
   })
   if(op!=='remove')focus('[name=prep'+j+']')
   return
  }
  if(op==='add'){
   const pages=(get().c.sessionNotes||[]).filter(p=>p.session===s.id)
   const p={id:uuid(),name:keyFor(pages,'Note'),session:s.id,text:''}
   view.page=p.id;view.writing=true
   reveal(s.id)
   change(n=>(n.sessionNotes??=[]).push(p))
   focus('[name=pageName]',true);return
  }
  if(op==='detach'){
   const p=page()
   if(!confirm('Remove “'+p.name+'” from this session? You can undo this. Saved Markdown files stay on disk.'))return
   view.page='';view.writing=false
   change(n=>n.sessionNotes=n.sessionNotes.filter(o=>o.id!==p.id));return
  }
  if(op==='page'){
   if(key===view.page)return
   view.page=key;view.writing=false
  }
  if(op==='mode'){
   if(!view.writing)return write()
   view.writing=false
  }
  if(op==='expand')view.expanded=!view.expanded
  redraw()
  query('.jrNotebook')?.scrollIntoView({block:'start'})
 }
 function mount(s){
  const detail=$('jrDetail'),form=$('jrDates')
  for(const field of detail.querySelectorAll('[data-bind]'))bind(field)
  query('select[name=status]').onchange=e=>{
   try{status(e.target.value)}catch(err){e.target.value=s.status;notify(err.message)}
  }
  for(const b of form.querySelectorAll('[data-calendar]'))b.onclick=()=>showMonth(b)
  form.onsubmit=e=>{
   e.preventDefault()
   try{
    const start=minute(form.elements.date.value),end=minute(form.elements.ended?.value)
    editSession(o=>{o.time=start;o.ended=end})
   }catch(err){notify(err.message)}
  }
  const task=$('jrAddTask').elements.task
  task.oninput=()=>view.draft=task.value
  $('jrAddTask').onsubmit=e=>{
   e.preventDefault()
   const text=task.value.trim()
   if(!text||reservedSection.test(text))return notify('Enter a short task without Starmap section markers.')
   if(current().prep.length>=250)return notify('This session already has 250 tasks.')
   view.draft=''
   editSession(o=>o.prep.push({text,done:false}))
   focus('[name=task]')
  }
  detail.onclick=e=>{
   const button=e.target.closest('[data-jr]')
   if(button)try{handle(button)}catch(err){notify(err.message)}
  }
 }
 return {reset,select,command,capture,body,footer,mount,expanded:()=>!!view.expanded}
}
