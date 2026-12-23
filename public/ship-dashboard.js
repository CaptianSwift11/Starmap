import {$,modal,dialog,aside} from './ui.js'
import {shipFields,shipPermission,shipView,shipSections,writableSections,itemKinds,supplyKinds,mediaLimit,adjustShip,logShip,inBay} from './ship.js'
import {shipPanel,shipAdjustment,stepButtons,imageViewer} from './ship-panel.js'
import {aboard,shipKey,fleet,reberth} from './history.js'
import {currentSystem} from './flight.js'
import {iso,epoch,stamp} from './model.js'
import {dateGrid} from './calendar.js'
import {searchSelect} from './management.js'

const options=list=>list.map(x=>[x,x])
const audience=[['off','Private · GM only'],['crew','Linked crew aboard'],['aboard','All linked people aboard'],['party','All linked players'],['selected','Selected players']]
const editGroups=[['crew','Crew aboard'],['readers','Everyone with access'],['selected','Selected players']]
const label={components:'component',supplies:'supply',posts:'duty station',manifest:'item',maintenance:'task',shipMedia:'image'}

async function imageFile(file,kind){
 if(!file.size||file.size>24000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP under 24 MB.')
 const img=new Image(),url=URL.createObjectURL(file)
 try{
  img.src=url
  await img.decode()
  const canvas=document.createElement('canvas')
  let scale=Math.min(1,(kind==='Portrait'?1400:3200)/Math.max(img.naturalWidth,img.naturalHeight))
  for(let i=0;i<6;i++){
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='#181916';ctx.fillRect(0,0,canvas.width,canvas.height)
   ctx.drawImage(img,0,0,canvas.width,canvas.height)
   const data=canvas.toDataURL('image/jpeg',.9)
   if(data.startsWith('data:image/jpeg;base64,')&&data.length<=mediaLimit)return data
   scale*=.76
  }
  throw Error('Choose a smaller image.')
 }finally{URL.revokeObjectURL(url)}
}

export function shipDashboard({get,tab,form,btn,check,select,input,esc,change,notify,uuid,api,place}){
 let key='',page='overview',viewer='',room=''
 function reset(){key=viewer=room='';page='overview'}
 const section=(title,action,body)=>'<div class="shBox"><div class="shTitle"><strong>'+title+'</strong>'+action+'</div>'+body+'</div>'
 function sharing(c,s){
  const a=s.shipAccess
  const audienceName=audience.find(([key])=>key===a?.scope)?.[1]||'GM only'
  const viewers=c.people.filter(p=>shipPermission(s,p))
  const status=a?'<p>Shared with '+esc(audienceName.toLowerCase())+'. '+(s.hidden?'This ship stays hidden on the player atlas.':'Atlas visibility is managed separately.')+'</p>':'<p>Only the GM can see this dashboard. Map visibility and dashboard access are independent.</p>'
  const links='<div class="shEnd">'+btn('partyLinks','Party links')+btn('manageCrew:'+key,'Manage crew')+btn('companion','Player Companion')+'</div>'
  const explain='<div class="shCopy">Pair the player’s device in Player Companion, link their sheet to a campaign character, then choose who can view and edit this ship. Save the campaign to publish. Pausing sync locks player edits.</div>'
  return section('Companion access',btn('deckAccess','Edit permissions'),status+links+explain)+
   section('Access by character',a?btn('deckPrivate','Stop sharing'):'',
    (viewers.map(p=>{
     const access=shipPermission(s,p)
     return '<div class="shRow"><div><b>'+esc(p.name)+'</b><small>'+esc(access.write.length?'Edit · '+access.write.map(k=>shipSections[k]).join(', '):'Read only')+'</small></div>'+
     btn('deckPreview:'+p.id,'Preview')+'</div>'
    }).join('')||'<div class="shEmpty">No linked character has access.</div>')+
    (viewers.length?'<div class="shCopy">Previews use this working copy. Only active, visible player sheets can connect. Hidden sheets, GM-controlled NPC sheets and revoked devices cannot open a ship.</div>':''))
 }
 function draw(){
  const {c,id}=get(),s=aboard(c,key)
  if(!s||id!==room){reset();return false}
  let p=viewer&&c.people.find(p=>p.id===viewer)
  if(!shipPermission(s,p)){p=null;viewer=''}
  const v=shipView(c,s,p||null)
  const images=new Map((s.shipMedia||[]).filter(r=>!p||!r.secret).map(r=>[r.id,r.image]))
  const head='<div class="shTools"><div class="shEnd">'+btn('fleet','‹ Fleet')+
   '<small>'+(p?'Companion preview':s.shipAccess?'Companion shared':'Private dashboard')+'</small></div>'+
   (!p?'<div class="shEnd">'+(setupOptions(s).length?btn('deckSetup','Quick setup'):'')+btn('deckTab:access','Permissions')+'</div>':'')+'</div>'
  tab('fleet','Ship dashboard',head+shipPanel(v,{tab:page,preview:p?.name,images,sharing:page==='access'&&!p?sharing(c,s):''}))
  return true
 }
 function go(name){
  page=name
  aside.hidden=true
  draw()
  $('workspaceTab').scrollTop=0
 }
 const optional=(title,k,v)=>input(title,k,v,'text','maxlength="120"')
 const number=(title,k,v,step=1,required=true,max=1e9,min=0)=>input(title,k,v,'number','min="'+min+'" max="'+max+'" step="'+step+'"'+(required?' required':''))
 const grid=html=>'<div class="shFormGrid">'+html+'</div>'
 const area=(title,k,value)=>'<label>'+title+'<textarea class="shCompact" name="'+k+'" maxlength="500">'+esc(value)+'</textarea></label>'
 function edit(fn){
  change(n=>{
   const s=aboard(n,key)
   if(!s||get().id!==room)throw Error('Reopen the ship dashboard.')
   fn(s,n)
  })
 }
 function specs(s){
  form('Ship specifications',optional('Ship class','shipClass',s.shipClass)+grid(optional('Registry','registry',s.registry)+optional('Builder','builder',s.builder)+
    number('Length · m','lengthM',s.lengthM,'any',false,1e12)+number('Dry mass · kg','dryKg',s.dryKg,'any',false,1e12)+
    number('Hull points','hull',s.hull,1,false)+number('Maximum hull','hullMax',s.hullMax,1,false,1e9,1)+
    number('Shield points','shield',s.shield,1,false)+number('Maximum shields','shieldMax',s.shieldMax,1,false,1e9,1)+
    number('Bunks','bunks',s.bunks,1,false)+number('Hangar bays','bays',s.bays,1,false))+
    number('Manifest capacity · kg','capacityKg',s.capacityKg,'any',false,1e12)+
    '<small>Leave unknown specifications empty. Enter a maximum alone to start at full strength. Occupancy and cargo limits give warnings.</small>','Apply specifications',v=>{
   edit((ship,c)=>{
    for(const k of shipFields){
     if(v[k]==='')delete ship[k]
     else ship[k]=['shipClass','registry','builder'].includes(k)?v[k].trim():+v[k]
    }
    for(const k of ['hull','shield'])if(ship[k+'Max']!=null)ship[k]??=ship[k+'Max']
    logShip(c,ship,'Updated specifications')
   })
  })
 }
 function setupOptions(s){
  return [
   ['ratings','Hull 100 · shields 50 · 8 bunks · 2 bays · 5,000 kg cargo',['hull','shield','bunks','bays','capacityKg'].some(key=>s[key]==null)],
   ['components','Drive, reactor, sensors, life support and communications · 20 HP each',!s.components?.length],
   ['posts','Open stations for captain, pilot, engineer, gunner and medical officer',!s.posts?.length],
   ['supplies','Fuel, ammunition and rations with low-stock warnings',!s.supplies?.length]
  ].filter(([, ,ok])=>ok)
 }
 function setup(s){
  const available=setupOptions(s)
  form('Quick setup','<p>Optional starting values for a small crewed ship. Existing ratings, lists and crew stay in place.</p>'+
   available.map(([k,title])=>check(title,k,true)).join('')+'<small>All values can be changed. Stock is tracked manually.</small>','Add starting values',v=>{
    edit((ship,c)=>{
     if(!Object.keys(v).length)throw Error('Choose at least one group.')
     const row=name=>({name,id:uuid(),secret:false})
     if(v.ratings)for(const [k,value] of Object.entries({hull:100,hullMax:100,shield:50,shieldMax:50,bunks:8,bays:2,capacityKg:5000}))ship[k]??=value
     if(v.components)ship.components=['Main drive','Reactor','Sensors','Life support','Communications'].map(name=>({...row(name),where:'',hp:20,max:20,offline:false}))
     if(v.posts)ship.posts=[['Captain','Coordinate the crew'],['Pilot','Navigate and maneuver'],['Engineer','Manage power and repairs'],['Gunner','Manage weapons and ammunition'],['Medical officer','Treat the crew']].map(([name,duty])=>({...row(name),duty,person:''}))
     if(v.supplies)ship.supplies=[['Propellant','Fuel','%',100],['Magazine','Ammunition','rounds',60],['Rations','Consumable','meals',120]].map(([name,category,unit,max])=>({...row(name),category,unit,max,qty:max,low:max*.2}))
     logShip(c,ship,'Applied quick setup')
    })
   })
 }
 function dock(c,s){
  const berthed=inBay(c,s)
  const candidates=fleet(c).filter(v=>s!==v&&!berthed.includes(v)&&v.end<=c.now&&!v.future?.length)
  if(!candidates.length)return notify('No other ships are available. Ships with active or scheduled trips must finish first.')
  const star=currentSystem(s,c.now,c)
  form('Berth a ship',select('Ship','carrierGuest',candidates.map(r=>[shipKey(r),r.name+' · '+place(currentSystem(r,c.now,c))]),'')+
   '<p>Move the selected vessel immediately into '+esc(s.name)+' in '+esc(place(star))+'. Its crew and passengers move with it.</p>'+
   (s.bays!=null&&berthed.length>=s.bays?'<p class="error">The hangar is full. Continuing will exceed capacity.</p>':''),'Berth ship',v=>{
    edit((ship,n)=>{
     const guest=aboard(n,v.carrierGuest)
     reberth(n,guest,star,key)
     logShip(n,ship,'Berthed · '+guest.name)
    })
   })
  searchSelect(modal.querySelector('[name=carrierGuest]'))
 }
 function entry(c,s,k,id){
  const r=s[k]?.find(o=>o.id===id)||{}
  if(!Object.hasOwn(label,k))throw Error('Unknown ship list.')
  let fields=input('Name','name',r.name)
  if(k==='components')fields+=optional('Compartment','where',r.where)+grid(number('Current HP','hp',r.hp??10)+number('Maximum HP','max',r.max??10,1,true,1e9,1))+check('Manually offline','offline',r.offline)
  if(k==='manifest')fields+=select('Category','category',options(itemKinds),r.category)+optional('Storage location','where',r.where)+
   grid(number('Quantity','qty',r.qty??1,1,true,1e6)+number('Unit mass · kg','kg',r.kg??1,.001,true,1e6))
  if(k==='supplies')fields+=select('Category','category',options(supplyKinds),r.category)+input('Unit','unit',r.unit??'units')+
   grid(number('On hand','qty',r.qty??100,.001)+number('Capacity','max',r.max??100,.001,true,1e9,.001))+number('Low-stock warning at','low',r.low??20,.001)
  if(k==='posts'){
   const crew=c.people.filter(p=>p.crew&&p.at===key||p.id===r.person)
   fields+=select('Assigned crew','person',[['-','Vacant'],...crew.map(p=>[p.id,p.name+' · '+(p.at===key&&p.crew?p.job||p.role:'Away')])],r.person||'-')+
    area('Responsibilities','duty',r.duty)+'<small>Use Manage crew to bring someone aboard. Assignments are off duty while the crew member is away.</small>'
  }
  if(k==='maintenance')fields+=input('Service due · campaign time','date',iso(r.due??Math.min(1e9,c.now+1440)),'datetime-local','required')+
   '<button class="btn" id="servicePick" type="button">Campaign calendar</button><div id="serviceCalendar" hidden></div>'+
   number('Repeat after completion · days (0 for once)','interval',r.interval??0,1,true,365000)+
   area('Work instructions','detail',r.detail)+check('Stop the clock when due','interrupt',r.interrupt??true)+(r.done!=null?check('Reopen this task','reopen',false):'')
  if(k==='shipMedia')fields+=select('Type','kind',options(['Portrait','Deck plan']),r.kind||(s.shipMedia?.some(o=>o.kind==='Portrait')?'Deck plan':'Portrait'))+
   '<label>Image · JPEG, PNG or WebP<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" '+(!id?'required':'')+'></label>'+
   '<small>A resized JPEG copy is stored in the campaign. Up to ten images per ship. A portrait appears in the dashboard header.</small>'
  fields+=check('GM only · keep off shared dashboards','secret',r.secret??(k==='shipMedia'))+(id?btn('deckRemove:'+k+':'+id,'Remove '+label[k]):'')
  form((id?'Edit ':'Add ')+label[k],fields,id?'Save changes':'Add '+label[k],async v=>{
   const row={id:id||uuid(),name:v.name.trim(),secret:!!v.secret}
   if(!row.name)throw Error('Enter a name.')
   if(k==='components')Object.assign(row,{where:v.where.trim(),hp:+v.hp,max:+v.max,offline:!!v.offline})
   if(k==='manifest')Object.assign(row,{where:v.where.trim(),category:v.category,qty:+v.qty,kg:+v.kg})
   if(k==='supplies')Object.assign(row,{category:v.category,qty:+v.qty,max:+v.max,unit:v.unit.trim(),low:+v.low})
   if(k==='posts')Object.assign(row,{duty:v.duty.trim(),person:v.person==='-'?'':v.person})
   if(k==='maintenance'){
    Object.assign(row,{due:(Date.parse(v.date+'Z')-epoch)/60000,detail:v.detail.trim(),interval:+v.interval,interrupt:!!v.interrupt})
    if(r.done!=null&&!v.reopen)row.done=r.done
    if(r.last!=null)row.last=r.last
   }
   if(k==='shipMedia'){
    const host=modal.querySelector('form')
    row.kind=v.kind
    row.image=v.photo?.size?await imageFile(v.photo,v.kind):r.image
    if(!host.isConnected||!modal.open)return
   }
   edit((ship,n)=>{
    if(id)ship[k][ship[k].findIndex(o=>o.id===id)]=row
    else (ship[k]??=[]).push(row)
    logShip(n,ship,(id?'Updated ':'Added ')+label[k]+' · '+row.name)
   })
  })
  if(k==='posts')searchSelect(modal.querySelector('[name=person]'))
  if(k==='maintenance'){
   const f=modal.querySelector('form').elements
   $('servicePick').onclick=()=>{
    const box=$('serviceCalendar')
    box.hidden=!box.hidden
    if(!box.hidden)dateGrid(box,f.date,c)
   }
   f.date.onfocus=()=>{if(!f.date.value)f.date.value=iso(c.now)}
  }
 }

 async function permissions(c,s){
  const a=s.shipAccess||{scope:'off',editScope:'crew',read:['condition','components','supplies','manifest','maintenance','crew'],write:[],members:[],editors:[]}
  const {members}=await api('partyRoster')
  if(get().c!==c||!aboard(c,key)||aboard(c,key)!==s)return
  const people=c.people.filter(p=>p.partyId).map(p=>[p,members.find(m=>m.id===p.partyId)])
  const list=(id,name,prior)=>'<div class="shMembers" id="'+id+'">'+(people.map(([p,m])=>
    check(esc(p.name+' · '+(!m?'No paired sheet':m.npc?'GM character':m.hidden?'Hidden sheet':m.revoked?'Revoked':m.name+' · '+p.partyId.slice(-5))),name+p.partyId,prior.includes(p.partyId))).join('')||'<p>Link a character under Party → Party links first.</p>')+'</div>'
  const sections=Object.entries(shipSections).map(([k,label])=>
   '<div class="shFlag">'+check(label,'read-'+k,a.read.includes(k))+(writableSections.includes(k)?check('Can edit','write-'+k,a.write.includes(k)):'')+'</div>').join('')
  form('Player permissions',select('Who can view this ship?','scope',audience,a.scope)+
   '<div id="shPermissions">'+list('shReaders','r',a.members)+
   '<small>Sharing includes this ship’s name, specifications, campaign time and visible navigation details.'+(s.hidden?' This ship is GM-only on the atlas. Granting access reveals it here.':'')+'</small>'+
   sections+select('Who can edit the checked items?','editScope',editGroups,a.editScope)+list('shEditors','w',a.editors)+
   '<p>Only viewers can edit. Changes save directly to the campaign and are recorded in the ship log. Players can change current points and counts or complete a job. They cannot add or remove items, move ships or change permissions.</p>'+
   '<small>GM-only entries, private people and private docked vessels stay hidden. Players can see their own station. Check the preview before saving the campaign.</small></div>',
   'Apply permissions',v=>{
   if(v.scope==='off')return stopSharing()
   const picked=prefix=>people.filter(([p])=>v[prefix+p.partyId]).map(([p])=>p.partyId)
   const access={scope:v.scope,editScope:v.editScope,read:Object.keys(shipSections).filter(k=>v['read-'+k]),write:writableSections.filter(k=>v['read-'+k]&&v['write-'+k]),members:picked('r'),editors:picked('w')}
   if(v.scope==='selected'&&!access.members.length)throw Error('Select at least one reader or keep this ship private.')
   if(access.write.length&&v.editScope==='selected'&&!access.editors.length)throw Error('Select an editor or uncheck Can edit.')
   edit((ship,n)=>{ship.shipAccess=access;logShip(n,ship,'Updated Companion permissions')})
   notify('Save the campaign to publish permissions')
  })
  const f=modal.querySelector('form').elements
  function update(){
   $('shPermissions').hidden=f.scope.value==='off'
   $('shReaders').hidden=f.scope.value!=='selected'
   $('shEditors').hidden=f.editScope.value!=='selected'
   for(const k of writableSections){
    const w=f['write-'+k];w.disabled=!f['read-'+k].checked
    if(w.disabled)w.checked=false
   }
  }
  modal.querySelector('form').onchange=update
  update()
 }
 function stopSharing(){
  edit((s,c)=>{delete s.shipAccess;logShip(c,s,'Disabled Companion sharing')})
  notify('Save the campaign to stop sharing')
 }
 function command(a,k,t){
  const {c,id}=get()
  if(a==='deckOpen'){
   room=id;key=k;viewer='';go(t||'overview');return
  }
  const s=aboard(c,key)
  if(!s||room!==id)return notify('Open a ship first.')
  if(a==='deckTab')return go(k)
  if(a==='deckPreviewEnd'){viewer='';return go('access')}
  if(a==='deckImage'){
   const r=s.shipMedia?.find(o=>o.id===k)
   if(!r||viewer&&r.secret)return
   dialog(esc(r.name),'<div class="shZoom"></div><small>Click the image to toggle full size.</small>')
   imageViewer(modal.querySelector('.shZoom'),r.image,r.name);return
  }
  if(viewer)return notify('Preview only · exit preview to edit this ship')
  if(a==='deckSpecs')return specs(s)
  if(a==='deckSetup')return setup(s)
  if(a==='deckDock')return dock(c,s)
  if(a==='deckAccess')return permissions(c,s)
  if(a==='deckPreview'){viewer=k;return go('overview')}
  if(a==='deckPrivate'&&confirm('Remove all Companion access to '+s.name+' when this campaign is saved?'))return stopSharing()
  if(a==='deckEdit')return entry(c,s,k,t)
  if(a==='deckRemove'){
   const r=s[k]?.find(o=>o.id===t)
   if(r&&confirm('Remove '+r.name+' from '+s.name+'?'))edit((ship,n)=>{
    ship[k]=ship[k].filter(o=>o.id!==t);logShip(n,ship,'Removed '+label[k]+' · '+r.name)
   })
   return
  }
  if(a==='deckValue'){
   const opt=shipAdjustment(shipView(c,s),k,t)
   form(esc(opt.title),opt.fields,opt.action,v=>edit((ship,n)=>adjustShip(n,ship,k,t,k==='maintenance'?true:+v.value)))
   stepButtons(modal.querySelector('form'));return
  }
  if(a==='deckLog')return dialog('Ship log','<small>Latest 120 changes, newest first. Times follow the campaign clock.</small>'+
   (s.shipLog||[]).map(r=>'<p><span class="shLog">'+esc(stamp(r.time))+' · '+esc(r.actor)+'</span><br>'+esc(r.detail)+'</p>').join(''))
 }
 return {command,draw,reset}
}
