import {$,modal,aside,icon} from './ui.js'
import {missionState,missionStates,setMissionState,toggleObjective,progressOf,activeMissions,nextSession,sessionStates} from './journal.js'
import {catalogue} from './history.js'
import {stamp,iso,epoch} from './model.js'
import {dateGrid} from './calendar.js'
import {sessionUI} from './session-ui.js'

const minute=value=>{
 if(!value)return null
 const t=(Date.parse(value+'Z')-epoch)/60000
 if(!Number.isInteger(t)||Math.abs(t)>1e9||iso(t)!==value.slice(0,16))throw Error('Choose a valid campaign date and time.')
 return t
}
const taskCount=list=>({done:list.filter(i=>i.done).length,total:list.length})
const linkedTo=(items,id)=>(items||[]).filter(r=>r.links?.includes(id))
const options=labels=>labels.map(label=>[label,label])
const badgeClass=state=>['Active','In progress'].includes(state)?'live':state==='Failed'?'late':state==='Completed'?'success':''
const dateLabel=t=>stamp(t).replace(',',' ·')
const encodeLink=(kind,id)=>kind+':'+id

export function journalUI({get,change,typeField,tab,form,manage,btn,kv,row,esc,input,check,select,uuid,openLink,inspect,notify}){
 const state={}
 const textarea=(label,key,value='',max=20000,cls='')=>'<label>'+label+'<textarea class="'+cls+'" name="'+key+'" maxlength="'+max+'">\n'+esc(value)+'</textarea></label>'
 const heading=title=>'<div class="jrTitle">'+title+'</div>'
 const sub=(title,body)=>body?'<div class="jrSection">'+heading(title)+body+'</div>':''
 const brief=(txt,cls='')=>txt?'<div class="jrProse '+cls+'">'+esc(txt)+'</div>':''
 const badge=text=>'<span class="jrBadge '+badgeClass(text)+'">'+esc(text)+'</span>'
 const counter=({done,total})=>done+' / '+total
 const gauge=({done,total})=>'<progress class="jrGauge" aria-label="Progress" value="'+done+'" max="'+Math.max(1,total)+'"></progress>'
 const status=(kind,o)=>kind==='missions'?missionState(o):o.status
 const cap=kind=>kind==='missions'?'Missions':'Sessions'
 const find=(kind,id)=>get().c[kind]?.find(o=>o.id===id)
 function deadline(m){
  if(m.deadline==null)return ''
  const active=missionState(m)==='Active'
  const late=active&&m.deadline<=get().c.now
  return '<span class="jrDue '+(late?'late':'')+'"'+(active?' data-deadline="'+m.deadline+'"':'')+'>'+icon('clock')+esc(dateLabel(m.deadline))+'</span>'
 }
 // The clock only affects deadline badges. Keep search focus, checkbox
 // targets, scroll positions and long notes intact between clock ticks.
 function clock(now){
  for(const label of document.querySelectorAll('[data-deadline]')){
   label.classList.toggle('late',Number(label.dataset.deadline)<=now)
  }
 }
 const notebook=sessionUI({get,change,typeField:(...args)=>{state.sessions.editing=true;typeField(...args)},btn,esc,uuid,notify,open,openLink,find,readNotes,links,initLinks,
  dateLabel,calendarField,minute,gauge,badgeClass,sub,redraw:()=>draw('sessions'),
  reveal:key=>Object.assign(state.sessions,{id:key,filter:'All',query:''})})
 function reset(){
  notebook.reset()
  for(const kind of ['missions','sessions'])state[kind]={filter:'All',query:'',id:''}
 }
 reset()
 function links(o,kind){
  const {c}=get(),records=catalogue(c)
  const keys=new Set([...(o.links||[]),...linkedTo(c.sessions,o.id).map(r=>r.id),...linkedTo(c.events,o.id).map(r=>r.id)])
  const labels=new Map()
  for(const [k,label] of [['systems','System'],['groups','Organization'],['people','Character'],['gates','Gate'],['sectors','Sector'],['events','Event'],['missions','Mission'],['sessions','Session'],['fleet','Ship']])
   for(const r of c[k]||[])labels.set(r.id,label)
  const chips=Array.from(keys,id=>{
   const r=records.get(id)
   if(!r)return ''
   const type=labels.get(id)||r.kind||'Ship'
   const to=type==='Mission'?'missions':type==='Session'?'sessions':'see'
   const chip='<button class="jrChip" data-do="'+esc(encodeLink(to,id))+'"><span>'+esc(type)+'</span>'+esc(r.name)+icon('next')+'</button>'
   return kind==='sessions'&&o.links?.includes(id)?'<div class="jrLinked">'+chip+'<button data-jr="unlink" data-key="'+id+'" aria-label="Unlink '+esc(r.name)+'">×</button></div>':chip
  }).join('')
  if(kind==='sessions')return sub('Connections','<div class="jrChips">'+chips+'<button data-jr="link" class="jrAdd">'+icon('plus')+'Link record</button></div><div id="jrLinks" hidden></div>')
  return chips?sub('Connections','<div class="jrChips">'+chips+'</div>'):''
 }
 function checklist(o){
  const n=progressOf(o)
  if(!o.objectives)return sub('Progress<span>'+counter(n)+'</span>',gauge(n)+'<small>Original four-step mission. Edit to name individual objectives.</small>')
  return sub('Objectives<span>'+counter(n)+'</span>',gauge(n)+o.objectives.map(({text,done},i)=>
   '<button class="jrTask" data-do="objective:'+o.id+':'+i+'" role="checkbox" aria-checked="'+done+'"><span>'+(done?'✓':'')+'</span>'+esc(text)+'</button>'
  ).join(''))
 }
 function shortcuts(o,kind){
  const {vault}=get()
  return '<div class="jrActions">'+btn('see:'+o.id,'Inspector','panel')+(vault?.paths[o.id]?openLink(vault.paths[o.id]):'')+
   (kind==='missions'&&vault?.paths[o.id]?btn('note:'+o.id,'Markdown notes','note'):'')+'</div>'
 }
 function missionBody(m){
  const st=missionState(m)
  const shared=m.share&&st!=='Inactive'
  const audience=shared?'<span class="jrAudience">'+icon('people')+'Player log</span>':'<span class="jrAudience">GM only</span>'
  const tools=btn('mission:'+m.id,'Edit mission')+
   (st==='Active'?btn('resolve:'+m.id,'Resolve…'):btn('reopenMission:'+m.id,st==='Inactive'?'Activate mission':'Reopen'))
  return '<div class="jrHeader"><div class="jrLine">'+badge(st)+audience+deadline(m)+'</div><h3>'+esc(m.name)+'</h3>'+brief(m.goal,'jrGoal')+
   '<div class="jrActions">'+tools+'</div></div>'+checklist(m)+links(m,'missions')+
   sub('GM briefing',brief(m.detail))+
   sub('Reward',brief(m.reward))+sub('Consequences',brief(m.consequences))+
   (shared?sub('Player log',brief(m.playerBrief)+'<small>Sharing the title, status, progress and deadline'+(m.shareObjectives&&m.objectives?' with named objectives.':'.')+'</small>'):'')+
   shortcuts(m,'missions')
 }
 // A small reading view for the table. Leave unknown links, code and other
 // Markdown as literal text, and always write the unmodified source back.
 function readNotes(text){
  if(!text)return '<small>No session notes yet.</small>'
  const {c,vault}=get(),index=new Map()
  const root=vault?.folder?.split(/[\\/]/).at(-1)
  const normalize=name=>name.trim().replace(/\.md$/i,'').toLowerCase()
  const add=(name,id)=>{
   const key=normalize(name)
   if(key)index.set(key,index.has(key)&&index.get(key)!==id?null:id)
  }
  if(text.includes('[['))for(const [id,o] of catalogue(c)){
   add(o.name,id)
   const path=vault?.paths?.[id]
   if(path){add(path,id);add(path.split('/').at(-1),id);if(root)add(root+'/'+path,id)}
  }
  const link=(raw,body)=>{
   if(raw.startsWith('!'))return esc(raw)
   const [path,alias]=body.split('|'),key=normalize(path.split('#')[0])
   const id=index.get(key)
   if(!id)return esc(raw)
   return '<button class="jrInline" data-do="see:'+esc(id)+'">'+esc(alias||path.split('/').at(-1))+'</button>'
  }
  const inline=line=>{
   let start=0,out=''
   for(const m of line.matchAll(/!?\[\[([^\[\]\n]+)\]\]|\*\*([^*\n]+)\*\*|\x60([^\x60\n]+)\x60/g)){
    out+=esc(line.slice(start,m.index))
    if(m[1])out+=link(m[0],m[1])
    else if(m[2])out+='<strong>'+esc(m[2])+'</strong>'
    else out+='<code>'+esc(m[3])+'</code>'
    start=m.index+m[0].length
   }
   return out+esc(line.slice(start))
  }
  let fenced=false
  const html=text.split(/\r?\n/).map(line=>{
   if(/^\s*(?:\x60{3}|~~~)/.test(line)){fenced=!fenced;return esc(line)}
   if(fenced)return esc(line)
   const heading=line.match(/^#{1,6}\s+(.+)$/)
   if(heading)return '<strong class="jrSubhead">'+inline(heading[1])+'</strong>'
   return inline(line.replace(/^(\s*)[-*+] /,'$1• '))
  }).join('\n')
  return '<div class="jrProse jrRead">'+html+'</div>'
 }
 function sort(kind,rows){
  const rank=kind==='missions'?missionStates:['In progress','Planned','Finished']
  return rows.slice().sort((a,b)=>{
   const diff=rank.indexOf(status(kind,a))-rank.indexOf(status(kind,b))
   if(diff)return diff
   if(kind==='missions')return (a.deadline??Infinity)-(b.deadline??Infinity)||a.name.localeCompare(b.name)
   return a.status==='Finished'?b.time-a.time:a.time-b.time
  })
 }
 function listEntry(kind,o,picked){
  const mission=kind==='missions',n=mission?progressOf(o):taskCount(o.prep)
  return '<button class="jrRow" aria-pressed="'+picked+'" data-do="journalPick:'+kind+':'+o.id+'"><div class="jrLine">'+badge(status(kind,o))+
    (mission&&o.share&&missionState(o)!=='Inactive'?icon('people'):'')+'<span class="jrCount">'+(n.total?counter(n)+(mission?'':' prep'):'')+'</span></div><b>'+esc(o.name)+'</b>'+
    (mission?(o.goal?'<small>'+esc(o.goal)+'</small>':'')+deadline(o):'<small>'+esc(dateLabel(o.time))+'</small>')+'</button>'
 }
 function list(kind,searching=false){
  const {c}=get(),s=state[kind],names=catalogue(c),all=c[kind]||[],mission=kind==='missions'
  const q=s.query.toLowerCase().trim()
  const backlinks=new Map()
  if(q)for(const item of [...c.events,...c.sessions||[]])for(const id of item.links||[]){
   if(!backlinks.has(id))backlinks.set(id,[])
   backlinks.get(id).push(item.name)
  }
  const pages=new Map(),hits=new Map()
  if(!mission&&q)for(const p of c.sessionNotes||[]){
   if(!pages.has(p.session))pages.set(p.session,[])
   pages.get(p.session).push(p)
  }
  const matches=text=>q.split(/\s+/).every(w=>text.includes(w))
  const rows=sort(kind,all.filter(o=>{
   if(s.filter!=='All'&&s.filter!==status(kind,o))return false
   if(!q)return true
   const text=[o.name,o.goal,o.detail,o.summary,o.notes,o.reward,o.consequences,o.playerBrief,...(o.prep||o.objectives||[]).map(r=>r.text),...(o.links||[]).map(k=>names.get(k)?.name),...backlinks.get(o.id)||[]].join(' ').toLowerCase()
   if(matches(text))return true
   const page=pages.get(o.id)?.find(p=>matches(text+' '+(p.name+' '+p.text).toLowerCase()))
   if(page)hits.set(o.id,page.id)
   return !!page
  }))
  // Renaming or editing a search match must not send the GM to another
  // session just because its old title or wording no longer matches.
  if(!mission&&s.editing&&q&&!searching&&!rows.some(r=>r.id===s.id)){
   s.editing=false
   $('jrSearch').value=s.query=''
   return list(kind)
  }
  s.editing=false
  const o=rows.find(r=>r.id===s.id)||rows[0]
  if(o)s.id=o.id
  const menu=$('jrMenu'),scroll=menu.scrollTop
  menu.innerHTML=rows.map(r=>listEntry(kind,r,r===o)).join('')
  menu.scrollTop=scroll
  $('jrLayout').classList.toggle('jrBlank',!o)
  if(o&&!mission&&searching)notebook.select(o.id,hits.get(o.id))
  $('jrDetail').innerHTML=o?(mission?missionBody(o):notebook.body(o)):'<div class="jrEmpty">'+icon(mission?'flag':'book')+'<h3>'+
   (all.length?'No matches':mission?'Plan the first mission':'Prepare the first session')+'</h3><p>'+
   (all.length?'Try another name or status.':mission?'Set objectives, connect the people involved and decide what players can see.':'Bring your prep list, mission links and notes together for game night.')+'</p>'+
   (all.length?btn('journalClear:'+kind,'Clear filters'):btn(mission?'mission':'sessionEdit',mission?'New mission':'New session','plus'))+'</div>'
  $('jrLayout').classList.toggle('jrFocus',!!o&&!mission&&notebook.expanded())
  if(o&&!mission)notebook.mount(o)
 }
 function draw(kind){
  const {c}=get(),s=state[kind],all=c[kind]||[],mission=kind==='missions'
  const states=mission?missionStates:sessionStates
  const filter=['All',...states].map(label=>{
   const n=label==='All'?all.length:all.filter(r=>status(kind,r)===label).length
   return '<button data-do="journalFilter:'+kind+':'+label+'" aria-pressed="'+(label===s.filter)+'">'+label+' <span>'+n+'</span></button>'
  }).join('')
  const search=mission?'Search missions, objectives or links…':'Search sessions, notes or links…'
  const panel=$('workspaceTab'),old=$('jrMenu')?.scrollTop||0,top=panel.scrollTop
  const restore=!mission&&get().activeTab===kind&&notebook.capture()
  tab(kind,cap(kind),'<div class="journal"><div class="jrToolbar"><input type="search" id="jrSearch" aria-label="'+search+'" placeholder="'+search+'" value="'+esc(s.query)+'">'+
    (!mission?btn('notes','General notes','note'):'')+btn(mission?'mission':'sessionEdit',mission?'New mission':'New session','plus')+
    '</div><div class="jrFilters">'+filter+'</div><div class="jrLayout" id="jrLayout"><div class="jrMenu" id="jrMenu"></div><article id="jrDetail"></article></div></div>')
  $('jrSearch').oninput=e=>{s.query=e.target.value;list(kind,true)}
  list(kind);$('jrMenu').scrollTop=old
  if(restore)restore()
  if($('jrMenu'))panel.scrollTop=top
 }
 function open(kind,id){
  const stateFor=state[kind]
  if(id)Object.assign(stateFor,{id,query:'',filter:'All'})
  aside.hidden=true
  draw(kind)
  $('workspaceTab').scrollTop=0
  if(id)document.querySelector('#jrMenu [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
 function dashboard(c){
  const active=activeMissions(c),s=nextSession(c)
  $('tasks').textContent=active.length
  $('missions').innerHTML=active.slice(0,5).map(m=>'<button class="mission" data-do="see:'+m.id+'">'+icon('flag')+'<span><b>'+esc(m.name)+'</b><small>'+esc(m.goal)+'</small>'+deadline(m)+'</span><em>'+counter(progressOf(m))+'</em></button>').join('')||'<small class="jrNone">No active missions.</small>'
  const n=s&&taskCount(s.prep),writing=s?.status==='In progress',shortcut=$('sessionShortcut')
  shortcut.dataset.do=writing?'sessionWrite:'+s.id:'notes'
  shortcut.innerHTML=icon('note')+(writing?'Session notes':'General notes')
  $('nextSession').innerHTML='<h3>'+icon('book')+(s?.status==='In progress'?'Current session':'Next session')+'<button data-do="sessions">Sessions '+icon('next')+'</button></h3>'+
   (s?'<button class="jrNext" data-do="sessions:'+s.id+'"><span><b>'+esc(s.name)+'</b><small>'+esc(dateLabel(s.time))+'</small></span>'+(n.total?'<span>'+counter(n)+' prep</span>':'')+icon('next')+'</button>':'<button class="jrNone" data-do="sessionEdit">'+icon('plus')+'Plan a session</button>')
 }
 function related(key){
  const {c}=get()
  const missions=linkedTo(c.missions,key),sessions=linkedTo(c.sessions,key)
  const rows=(kind,items)=>items.length?'<details><summary>'+cap(kind)+' · '+items.length+'</summary>'+items.map(o=>row(kind+':'+o.id,o.name,status(kind,o))).join('')+'</details>':''
  return rows('missions',missions)+rows('sessions',sessions)
 }
 function inspector(m,s){
  if(m)return btn('missions:'+m.id,'Open mission','flag')+kv('Status',missionState(m))+kv('Objectives',counter(progressOf(m)))+brief(m.goal)+deadline(m)+
   brief(m.detail)+btn('mission:'+m.id,'Edit mission')+(missionState(m)==='Active'?btn('resolve:'+m.id,'Resolve mission'):btn('reopenMission:'+m.id,missionState(m)==='Inactive'?'Activate mission':'Reopen mission'))
  return btn('sessions:'+s.id,'Open session','book')+kv('Status',s.status)+kv('Campaign time',stamp(s.time))+kv('Prepared',counter(taskCount(s.prep)))+
   brief(s.summary)+btn('sessionEdit:'+s.id,'Edit session')
 }
 function linkedFields(){
  return '<div class="jrField">'+heading('Connections')+'<div id="linkedObjects"></div><small>Link people, organizations, ships, places, gates or events.</small></div>'
 }
 function initLinks(selected,sessions=false,onPick){
  const {c}=get()
  const extra=[...(sessions?c.missions.map(m=>[m.id,m.name,'Mission · '+missionState(m)]):[]),
   ...c.events.map(e=>[e.id,e.name,'Event · '+stamp(e.time)]),
   ...(c.locations||[]).filter(l=>l.kind==='Asteroid belt').map(l=>[l.id,l.name,l.kind])]
  return manage.tags($(sessions?'jrLinks':'linkedObjects'),selected,extra,onPick)
 }
 function calendarField(label,key,value,required=false){
  return '<div class="jrDate">'+input(label,key,value!=null?iso(value):'','datetime-local',required?'required':'')+
   '<button type="button" class="btn" data-calendar="'+key+'" aria-label="Choose '+label.toLowerCase()+'">'+icon('clock')+'</button><div class="jrCal" hidden></div></div>'
 }
 function editSetup(){
  const editor=modal.querySelector('form')
  const flag=()=>editor.dataset.unsaved='true'
  editor.addEventListener('input',flag)
  editor.addEventListener('click',e=>{
   if(e.target.closest('[data-tag],.matchesBox button,[data-task-op],.days button'))flag()
  })
  editor.onkeydown=e=>{
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();editor.requestSubmit()}
  }
  for(const b of editor.querySelectorAll('[data-calendar]'))b.onclick=()=>{
   const box=b.nextElementSibling,f=editor.elements[b.dataset.calendar]
   box.hidden=!box.hidden
   if(!box.hidden)dateGrid(box,f,get().c)
  }
  return editor
 }
 function taskFields(old){
  return '<div class="jrField">'+heading('Objectives')+'<div class="jrInputList" id="jrTasks"></div>'+
   '<button class="btn" type="button" data-task-op="add">'+icon('plus')+'Add objective</button>'+
   (old?'<small>Keep this list empty to retain the original progress counter.</small>':'')+'</div>'
 }
 function taskEditor(items,placeholder,update){
  const box=$('jrTasks')
  function append(item={},focus=false){
   const el=document.createElement('div')
   const op=(key,label,symbol)=>'<button type="button" data-task-op="'+key+'" title="'+label+'" aria-label="'+label+'">'+symbol+'</button>'
   el.innerHTML='<input type="checkbox" aria-label="Done" '+(item.done?'checked':'')+'><input type="text" maxlength="500" aria-label="'+placeholder+'" value="'+esc(item.text||'')+'" placeholder="'+placeholder+'">'+op('up','Move up','↑')+op('down','Move down','↓')+op('remove','Remove','×')
   box.append(el)
   if(focus)el.children[1].focus()
  }
  for(const r of items)append(r)
  if(!items.length)append()
  const fields=()=>Array.from(box.children,r=>({text:r.children[1].value.trim(),done:r.children[0].checked})).filter(o=>o.text)
  const refresh=()=>update?.(fields())
  box.oninput=refresh
  box.parentElement.addEventListener('click',e=>{
   const b=e.target.closest('[data-task-op]')
   if(!b)return
   const el=b.parentElement
   switch(b.dataset.taskOp){
    case 'add':append({},true);break
    case 'up':if(el.previousElementSibling)box.insertBefore(el,el.previousElementSibling);break
    case 'down':if(el.nextElementSibling)box.insertBefore(el.nextElementSibling,el);break
    case 'remove':el.remove();break
   }
   refresh()
  })
  box.onkeydown=e=>{
   if(e.key==='Enter'&&e.target.type==='text'){
    e.preventDefault()
    if(e.target.value.trim())append({},true)
   }
  }
  return fields
 }
 function saveItem(kind,item,original){
  change(n=>{
   const rows=n[kind]??=[]
   if(!original)rows.push(item)
   else{
    const i=rows.findIndex(r=>r.id===item.id)
    if(i===-1)throw Error('This record is no longer available.')
    rows[i]=item
   }
  })
  if(!original||get().activeTab===kind)open(kind,item.id)
  else inspect(item.id)
 }
 function missionEditor(id){
  const m=find('missions',id)
  const selected=new Set(m?.links||[]),legacy=!!m&&!m.objectives
  const initial=m?missionState(m):'Active'
  const fields='<div class="jrEdit"><div>'+
   input('Mission name','name',m?.name)+input('Goal','goal',m?.goal,'text','required maxlength="500"')+
   '<div class="jrPair">'+select('Status','status',options(missionStates),initial)+(legacy?input('Original progress · out of 4','progress',m.progress,'number','min="0" max="4" required'):'')+'</div>'+
   taskFields(legacy)+(!legacy?'<small>Checking every objective completes an active mission. A blank list uses the goal as a single objective.</small>':'')+
   textarea('GM briefing','detail',m?.detail)+'</div><div>'+
   calendarField('Deadline','deadline',m?.deadline)+check('Pause the clock at the deadline','interrupt',m?.interrupt!==false)+linkedFields()+
   textarea('Reward','reward',m?.reward,20000,'jrShort')+textarea('Consequences','consequences',m?.consequences,20000,'jrShort')+
   '<div class="jrField">'+heading('Player atlas')+'<small id="jrInactive">Inactive missions are private. Their deadlines stay off the timeline until activation.</small>'+check('Share in the player mission log','share',m?.share)+
   '<div id="jrPublic"><small>Players see the title, status, deadline, progress and the briefing below. Links and GM fields stay private.</small>'+
   textarea('Player briefing','playerBrief',m?.playerBrief)+check('Also show objective names and checks','shareObjectives',m?.shareObjectives)+'</div></div>'+
   '</div></div>'
  let read
  form(m?'Edit mission':'New mission',fields,'Apply mission',v=>{
   const objectives=read(),goal=v.goal.trim()
   if(!goal||!v.name.trim())throw Error('Enter the mission name and goal.')
   const item={...m,id:m?.id||uuid(),name:v.name.trim(),goal,detail:v.detail,status:v.status,
    deadline:minute(v.deadline),interrupt:!!v.interrupt,links:[...selected],reward:v.reward,consequences:v.consequences,
    share:!!v.share,playerBrief:v.playerBrief,shareObjectives:!!v.shareObjectives&&!!v.share}
   if(legacy&&!objectives.length)item.progress=+v.progress
   else{
    delete item.progress
    item.objectives=objectives.length?objectives:[{text:goal,done:false}]
   }
   if(v.status!==initial)setMissionState(item,v.status)
   else item.status=missionState(item)
   saveItem('missions',item,m)
  })
  const editor=editSetup(),f=editor.elements
  const visibility=()=>{
   const inactive=f.status.value==='Inactive'
   $('jrInactive').hidden=!inactive
   f.share.disabled=inactive
   if(inactive)f.share.checked=false
   $('jrPublic').hidden=!f.share.checked
  }
  f.share.onchange=visibility;visibility()
  initLinks(selected)
  const sync=items=>{
   if(legacy)f.progress.disabled=!!items.length
   if(['Inactive','Failed','Abandoned'].includes(f.status.value))return
   const done=items.length?items.every(o=>o.done):legacy&&+f.progress.value===4
   f.status.value=done?'Completed':'Active'
  }
  read=taskEditor(m?.objectives||[],'Objective',sync)
  if(legacy)f.progress.oninput=()=>sync(read())
  f.status.onchange=()=>{
   visibility()
   const rows=[...$('jrTasks').children].filter(r=>r.children[1].value.trim())
   if(f.status.value==='Completed'){
    for(const row of rows)row.children[0].checked=true
    if(legacy&&!rows.length)f.progress.value=4
   }else if(f.status.value==='Active'){
    if(rows.length&&rows.every(r=>r.children[0].checked))rows.at(-1).children[0].checked=false
    if(legacy&&!rows.length&&+f.progress.value===4)f.progress.value=3
   }
  }
 }
 function resolve(id){
  const m=find('missions',id)
  form('Resolve mission','<p>'+esc(m.name)+'</p>'+select('Outcome','outcome',options(['Completed','Failed','Abandoned']),'Completed')+
   '<small>Completing checks every objective. Failed and abandoned missions keep the current progress. All outcomes move the mission out of Active.</small>'+
   '<div class="jrResolve">'+textarea('Reward','reward',m.reward)+textarea('Consequences','consequences',m.consequences)+'</div>','Record outcome',v=>{
   change(n=>{
    const item=n.missions.find(o=>o.id===id)
    setMissionState(item,v.outcome);item.reward=v.reward;item.consequences=v.consequences
   })
   notify(v.outcome+' · '+m.name)
  })
  editSetup()
 }
 function command(a,k,t){
  if(a==='missions'||a==='sessions')return open(a,k)
  if(a==='mission')return missionEditor(k)
  if(a==='resolve')return resolve(k)
  if(['sessionEdit','sessionWrite','sessionPage','beginSession'].includes(a))return notebook.command(a,k,t)
  if(a==='journalPick'){
   state[k].id=t;aside.hidden=true;list(k,!!state[k].query)
   if($('jrLayout').clientWidth<705)$('jrDetail').scrollIntoView({block:'start'})
   else $('workspaceTab').scrollTop=0
   return
  }
  if(a==='journalFilter'||a==='journalClear'){
   if(t)state[k].filter=t
   else Object.assign(state[k],{query:'',filter:'All'})
   aside.hidden=true;draw(k);return
  }
  if(a==='objective'||a==='reopenMission'){
   const prior=missionState(find('missions',k))
   if(a==='reopenMission'&&get().activeTab==='missions'&&state.missions.filter!=='All')
    Object.assign(state.missions,{filter:'Active',id:k})
   change(n=>{
    const m=n.missions.find(o=>o.id===k)
    if(a==='objective')toggleObjective(m,+t)
    else setMissionState(m,'Active')
   })
   const item=find('missions',k)
   if(prior!==missionState(item))notify(missionState(item)+' · '+item.name)
   if(a==='objective')document.querySelector('[data-do="objective:'+k+':'+t+'"]')?.focus({preventScroll:true})
   return
  }
  if(a==='prepTask'){
   change(n=>{
    const task=n.sessions.find(o=>o.id===k).prep[+t]
    task.done=!task.done
   })
   document.querySelector('[data-do="prepTask:'+k+':'+t+'"]')?.focus({preventScroll:true})
   return
  }
 }
 function saved(kind){
  const o=find(kind,state[kind].id),actions=document.querySelector('#jrDetail>.jrActions')
  if(!actions||!o)return
  const html=kind==='sessions'?notebook.footer(o):shortcuts(o,kind)
  if(actions.outerHTML!==html)actions.outerHTML=html
 }
 return {draw,saved,reset,clock,dashboard,inspector,related,command}
}
