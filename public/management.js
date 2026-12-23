import {currentSystem} from './flight.js'
import {fleet,shipKey,move,catalogue,aboard,itineraries} from './history.js'
import {transmission} from './messages.js'
import {lightTime} from './measure.js'
import {AU} from './orbits.js'
import {stamp,iso,epoch} from './model.js'
import {$,dialog,modal,icon} from './ui.js'

const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export function lookup(container,choices,choose,placeholder='Search…'){
 const field=document.createElement('input'),list=document.createElement('div')
 field.type='search';field.autocomplete='off';field.placeholder=placeholder;field.setAttribute('aria-label',placeholder)
 list.className='matchesBox';list.hidden=true
 container.append(field,list)
 const cache=choices.map(([id,name,hint])=>({id,name,hint,text:fold(name+' '+(hint||''))}))
 let index=0
 const highlight=()=>{
  for(const [i,button] of [...list.children].entries())button.classList.toggle('highlight',i===index)
  list.children[index]?.scrollIntoView({block:'nearest'})
 }
 field.oninput=()=>{
  const q=fold(field.value.trim())
  index=0
  list.hidden=!q;list.replaceChildren()
  if(!q)return
  const matches=cache.filter(o=>q.split(/\s+/).every(w=>o.text.includes(w))).sort((a,b)=>Number(b.text.startsWith(q))-Number(a.text.startsWith(q))||a.text.localeCompare(b.text))
  if(!matches.length)list.textContent='No matching records'
  for(const {id,name,hint} of matches.slice(0,50)){
   const button=document.createElement('button')
   button.type='button';button.textContent=name
   if(hint){const small=document.createElement('small');small.textContent=hint;button.append(small)}
   button.onclick=()=>{field.value='';list.hidden=true;choose(id)}
   list.append(button)
  }
  list.firstElementChild?.classList.add('highlight')
 }
 field.onkeydown=e=>{
  if(list.hidden)return
  if(e.key==='Escape'){e.preventDefault();field.value='';list.hidden=true}
  if(e.key==='Enter'){e.preventDefault();list.children[index]?.click()}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault()
   index=Math.max(0,Math.min(list.children.length-1,index+(e.key==='ArrowDown'?1:-1)))
   highlight()
  }
 }
 return field
}
export function searchSelect(select){
 if(!select||select.dataset.picker||!select.options.length)return
 select.dataset.picker='yes'
 const box=document.createElement('div')
 box.className='pickField'
 select.before(box)
 const label=select.parentElement.firstChild.textContent.trim()
 const input=lookup(box,[...select.options].map(o=>[o.value,o.text]),id=>{
  select.value=id
  select.dispatchEvent(new Event('input',{bubbles:true}))
  select.dispatchEvent(new Event('change',{bubbles:true}))
 },'Search '+label.toLowerCase()+'…')
 input.addEventListener('input',e=>e.stopPropagation())
 input.addEventListener('input',()=>input.setCustomValidity(input.value?'Select a search result or clear this field.':''))
 input.addEventListener('keydown',e=>{if(['Escape','Enter'].includes(e.key)&&!input.value)input.setCustomValidity('')})
 select.addEventListener('input',()=>{input.value='';input.setCustomValidity('');box.lastChild.hidden=true})
}
export function enhance(form){
 for(const select of form.querySelectorAll('select'))if(/^(to|at|parent|origin|destination|sourcePort|targetPort|group|berth|sector|object)$/.test(select.name))searchSelect(select)
}
export function management({data,esc,row,btn,check,input,select,kv,place,form,change,inspect,uuid,notify,fail,act,openLink,getVault}){
 const group=id=>data().groups?.find(g=>g.id===id)
 function choices(people=true){
  const c=data()
  return [...c.systems.map(s=>[s.id,s.name,s.type+' star']),...fleet(c).map(s=>[shipKey(s),s.name,'Ship · '+place(currentSystem(s,c.now,c))]),
   ...(c.locations||[]).filter(l=>l.kind!=='Asteroid belt').map(l=>[l.id,l.name,l.kind+' · '+place(l.parent)]),
   ...(people?c.people.map(p=>[p.id,p.name,p.role+' · '+place(p.at)]):[])]
 }
 const groupField=o=>select('Organization','group',[['-','Unaffiliated'],...(data().groups||[]).map(g=>[g.id,g.name])],o?.group||'-')
 const noteFields=(o,def=true)=>'<details class="noteChoice"><summary>Obsidian note</summary>'+check('Create or update linked note','noteEnabled',o?.noteEnabled??def)+input('Note path · blank for automatic','notePath',o?.notePath||'','text','placeholder="Folder/Name.md" maxlength="320"')+check('Link an existing file at this path','linkExisting',o?.linkExisting)+'</details>'
 const assignment=v=>({group:v.group==='-'?'':v.group||'',hidden:!!v.hidden,noteEnabled:!!v.noteEnabled,notePath:v.notePath?.trim()||'',linkExisting:!!v.linkExisting})
 function groupEditor(k){
  const prev=group(k)
  form(prev?'Edit organization':'New organization',input('Name','name',prev?.name)+input('Description','description',prev?.description,'text','maxlength="1000"')+noteFields(prev),'Save organization',v=>{
   const id=k||uuid()
   if((data().groups||[]).some(g=>g.id!==id&&fold(g.name)===fold(v.name.trim())))throw Error('Organization already exists.')
   const obj={...prev,id,name:v.name.trim(),description:v.description,...assignment(v),hidden:true}
   change(n=>{n.groups??=[];if(prev)Object.assign(n.groups.find(o=>o.id===id),obj);else n.groups.push(obj)})
   inspect(id)
  })
 }
 function groups(){
  const c=data(),records=[...fleet(c),...c.people,...c.systems,...c.locations]
  dialog('Groups & holdings',btn('group','New organization','plus')+(c.groups||[]).map(g=>row('see:'+g.id,g.name,records.filter(o=>o.group===g.id).length+' assignments')).join(''))
 }
 function groupBody(k){
  const c=data(),g=group(k)
  const section=(label,list)=>{
   const rows=list.filter(o=>o.group===k)
   return '<details open><summary>'+label+' · '+rows.length+'</summary>'+rows.map(o=>row('see:'+shipKey(o),o.name,o.kind||o.role||place(o.to)||'')).join('')+'</details>'
  }
  return '<p>'+esc(g.description)+'</p>'+btn('group:'+k,'Edit organization')+btn('holdings:'+k,'Manage assignments')+
   section('People',c.people)+section('Ships',fleet(c))+section('Holdings',[...c.systems,...c.locations])
 }
 function holdings(k){
  const c=data(),all=choices().concat(c.locations.filter(l=>l.kind==='Asteroid belt').map(o=>[o.id,o.name,o.kind])),records=catalogue(c)
  const selected=new Set(all.filter(([id])=>records.get(id)?.group===k).map(([id])=>id))
  form('Assignments · '+esc(group(k).name),'<small>Adding a record moves it from its previous organization.</small><div id="memberPick"></div><div id="memberRows"></div>','Apply',()=>{
   change(n=>{
    for(const [id,o] of catalogue(n))if(selected.has(id))o.group=k;else if(o.group===k)o.group=''
   })
   inspect(k)
  })
  function draw(){
   $('memberRows').innerHTML=[...selected].map(id=>'<div class="spread">'+esc(records.get(id).name)+'<button class="btn" type="button" data-out="'+id+'">Remove</button></div>').join('')
   $('memberRows').onclick=e=>{if(e.target.dataset.out){selected.delete(e.target.dataset.out);draw()}}
  }
  lookup($('memberPick'),all,id=>{selected.add(id);draw()},'Search people, ships or locations…')
  draw()
 }
 function manageCrew(k){
  const c=data(),s=aboard(c,k)
  const current=new Set(c.people.filter(p=>p.at===k&&p.crew).map(p=>p.id))
  form('Crew · '+esc(s.name),'<div id="crewQuery"></div><div id="foundCrew"></div><h3>Assigned crew</h3><div id="assigned"></div><small>Adding someone boards them now. Removing a crew member leaves them aboard as a passenger.</small>','Save crew',()=>{
   change(n=>{for(const p of n.people){
    if(current.has(p.id))move(p,k,n.now,true)
    else if(p.at===k&&p.crew)move(p,k,n.now,false)
   }})
   inspect(k)
  })
  let result
  const member=(p,remove=false)=>'<div class="spread"><span>'+esc(p.name)+'<small>'+esc(p.job||p.role)+' · '+esc(place(p.at))+'</small></span><button type="button" class="btn" data-member="'+p.id+'">'+(remove?'Remove':'Add')+'</button></div>'
  function draw(){
   const matches=c.people.filter(p=>!current.has(p.id)&&(p.id===result||result&&p.group===result))
   $('foundCrew').innerHTML=(group(result)?'<div class="spread">'+esc(group(result).name)+'<button type="button" class="btn" id="addAll">Add all ('+matches.length+')</button></div>':'')+matches.map(p=>member(p)).join('')
   $('assigned').innerHTML=c.people.filter(p=>current.has(p.id)).map(p=>member(p,true)).join('')||'<small>No crew assigned</small>'
   if($('addAll'))$('addAll').onclick=()=>{matches.forEach(p=>current.add(p.id));draw()}
  }
  for(const key of ['foundCrew','assigned'])$(key).onclick=e=>{
   const id=e.target.dataset.member
   if(!id)return
   if(current.has(id))current.delete(id);else current.add(id)
   draw()
  }
  lookup($('crewQuery'),[...c.people.map(p=>[p.id,p.name,p.job||p.role]),...(c.groups||[]).map(o=>[o.id,o.name,'Organization'])],id=>{result=id;draw()},'Search people or groups…')
  draw()
 }
 function tags(el,selected,extra=[],onPick){
  const c=data(),names=catalogue(c)
  const list=document.createElement('div')
  function draw(){
   list.innerHTML=[...selected].map(k=>'<button type="button" class="btn" data-tag="'+k+'">'+esc(names.get(k)?.name)+' ×</button>').join('')
   list.onclick=e=>{selected.delete(e.target.dataset.tag);draw()}
  }
  const options=[...extra,...choices(),...(c.groups||[]).map(o=>[o.id,o.name,'Organization']),...(c.sectors||[]).map(o=>[o.id,o.name,'Sector']),...(c.gates||[]).map(o=>[o.id,o.name,'Lane'])]
  const field=lookup(el,onPick?options.filter(([id])=>!selected.has(id)):options,onPick|| (id=>{selected.add(id);draw()}),'Search linked objects or people…')
  if(!onPick){el.append(list);draw()}
  return field
 }
 function compose(){
  const c=data(),picked={}
  form('Send message','<div class="messagePick"><label>From</label><div id="fromSignal"></div><label>To</label><div id="toSignal"></div></div>'+
  select('Transmission','method',[['relay','Gate relays'],['direct','Direct light speed']],'relay')+
  '<label>Message<textarea name="message" maxlength="20000" required></textarea></label>'+check('GM only','hidden',true)+'<div id="signalEta"></div>','Send',v=>{
   if(!v.message.trim())throw Error('Enter a message.')
   const m={id:uuid(),...transmission(c,picked.from,picked.to,v.method),detail:v.message.trim(),hidden:!!v.hidden}
   change(n=>(n.messages??=[]).push(m));inspect(m.id)
  })
  const f=modal.querySelector('form')
  function refresh(){
   try{
    const m=transmission(c,picked.from,picked.to,f.elements.method.value)
    $('signalEta').innerHTML=kv('Travel time',lightTime(m.minutes*60*299792.458/AU))+kv('Gate transits',m.hops.length)+kv('Reception',stamp(m.time))+'<small>Delivery is rounded up to the next campaign minute.</small>'
   }catch(e){$('signalEta').textContent=e.message}
  }
  f.elements.method.onchange=refresh
  for(const key of ['from','to']){
   const box=$(key+'Signal'),label=document.createElement('b')
   box.append(label)
   const field=lookup(box,choices(),id=>{picked[key]=id;label.textContent=catalogue(c).get(id).name;refresh()},'Search '+(key==='from'?'sender':'recipient')+'…')
   field.addEventListener('input',()=>{delete picked[key];label.textContent='';refresh()})
  }
 }
 function messageBody(msg){
  const c=data(),names=catalogue(c)
  return kv('Sent',stamp(msg.sent))+kv(msg.time>c.now?'Due':'Delivered',stamp(msg.time))+kv('Method',msg.method==='relay'?'Gate relay':msg.method==='direct'?'Direct':'Imported')+
   '<p class="messageText">'+esc(msg.detail)+'</p>'+[msg.from,msg.to].map((k,i)=>row('see:'+k,names.get(k)?.name,i?'Recipient':'Sender')).join('')+
   (msg.hops||[]).map(k=>row('see:'+k,names.get(k)?.name||'Retired gate','Relay')).join('')+(msg.time>c.now?btn('advance:'+(msg.time-c.now),'Advance to delivery'):'')
 }
 function travelHistory(s){
  const entries=itineraries(s).filter(v=>v.flight||v.from!==v.to)
  if(!entries.length)return ''
  return '<details><summary>Travel history · '+entries.length+'</summary>'+entries.map(v=>row('jump:'+v.start,stamp(v.start),place(v.flight?.origin||v.from)+' → '+(v.cut!=null?'Ended early':place(v.flight?.destination||v.to))+' · '+stamp(v.cut??v.end))).join('')+'</details>'
 }
 function movement(p){
  return p.moves?.length?'<details><summary>Movement history · '+p.moves.length+'</summary>'+p.moves.map(m=>row('jump:'+m.time,stamp(m.time),place(m.at)+(m.crew?' · Crew':''))).join('')+'</details>':''
 }
 return {group,groups,groupBody,groupEditor,groupField,noteFields,assignment,holdings,manageCrew,tags,compose,messageBody,travelHistory,movement,choices}
}
