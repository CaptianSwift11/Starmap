import {shipDashboard} from './ship-dashboard.js'
import {journalUI} from './journal-ui.js'
import {partyClient} from './party-client.js'
import {showPreview,playerHTML} from './player.js'
import {publicMap} from './model.js'
import {workshopData,integrate,worldKinds,openWorkshop} from './workshop.js'
import {management,enhance,searchSelect,lookup} from './management.js'
import {partyShipKey,reberth,fleet,aboard,move,shipKey,catalogue,assignTrip,finishTrip,reviseThrust,setClock} from './history.js'
import {gateTraffic} from './traffic.js'
import {calendar,dateGrid} from './calendar.js'
import {autoPlan,plan,routes,currentSystem,shipState,speed,gravity} from './flight.js'
import {startRuler} from './ruler.js'
import {layoutInspector} from './inspector.js'
import {populateGates} from './endpoints.js'
import {systemView} from './system.js'
import {AU,starMass,solar,orbitalKinds,scene,period} from './orbits.js'
import {palette,settlements,habitability,inside,stats,area,pair,permits,gateFor,distance} from './cartography.js'
import {edits,chooseEdits,reconcile,describeEdits,continueDraft} from './merge.js'
import {locationKinds} from './model.js'
import {$,aside,modal,icon,portrait,dialog} from './ui.js'
import {makeAtlas,color} from './atlas.js'
import {validate,preview,stamp,iso,epoch,timeline,duration,progress} from './model.js'
const openPlayerLink=location.hash.endsWith('/party')
const token=location.hash.slice(1).split('/')[0]||sessionStorage.getItem('gm')
if(token){sessionStorage.setItem('gm',token);history.replaceState(null,'','/')}
function toggleLayer(flag,value,id){
 change(n=>{
  if(flag==='overlay')n.sectors.find(z=>z.id===id).visible=value
  else (n.layers??={})[flag]=value
 })
}
const map=makeAtlas(i=>inspect(typeof i==='number'?c.systems[i].id:i),false,toggleLayer,key=>act("enter:"+key))
const viewer=systemView(inspect,key=>{
 const star=sys(key)
 show(true)
 if(star)map.returnTo(star.x,star.y)
})
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const uuid=()=>crypto.randomUUID()
const btn=(a,t,i)=>'<button type="button" class="btn" data-do="'+esc(a)+'">'+(i?icon(i):'')+esc(t)+'</button>'
const kv=(k,v)=>'<div class="kv">'+esc(k)+'<b>'+esc(v)+'</b></div>'
const row=(action,name,detail='',mark='')=>'<button class="obj" data-do="'+esc(action)+'">'+mark+'<span><b>'+esc(name)+'</b><small>'+esc(detail)+'</small></span>'+icon('next')+'</button>'
const input=(label,k,v='',type='text',opt='required maxlength="120"')=>'<label>'+label+'<input type="'+type+'" name="'+k+'" value="'+esc(v)+'" '+opt+'></label>'
const check=(label,k,v)=>'<label><input type="checkbox" name="'+k+'" '+(v?'checked':'')+'>'+label+'</label>'
const select=(label,k,list,v)=>'<label>'+label+'<select required name="'+k+'">'+list.map(([id,name])=>'<option value="'+esc(id)+'" '+(id===v?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'
const empty=t=>'<div class="empty">'+t+'</div>'
let undo=[],redo=[],saved
let c,id,revision,pendingPorts=false,dirty=false,atlas=false,selected=null,busy=false,noteDraft=false
const sys=k=>c.systems.find(s=>s.id===k)
const locationBy=k=>c.locations?.find(o=>o.id===k)
const vessel=k=>k==='ship'?c.ship:c.fleet?.find(v=>v.id===k)
const featured=()=>vessel(partyShipKey(c))
let lastSources,placeNames
function place(k){
 const sources=[c.systems,c.locations,c.ship,c.fleet,c.people,c.groups]
 if(!lastSources||sources.some((rows,i)=>rows!==lastSources[i])){
  lastSources=sources
  placeNames=new Map([...c.systems,...c.locations||[],...fleet(c),...c.people,...c.groups||[]].map(o=>[shipKey(o),o.name]))
 }
 return placeNames.get(k)||'Unassigned'
}
const mark=s=>'<i class="star" style="color:'+color[s.type]+'"></i>'
const starRow=s=>row('see:'+s.id,s.name,s.type+' star'+(s.hidden?' · GM only':''),mark(s))
const destinations=k=>c.edges.filter(e=>e.includes(k)).map(e=>sys(e.find(x=>x!==k)))
const message=document.createElement('div')
message.id='msg';message.hidden=true;document.body.append(message)
let timer
function notify(t){
 message.hidden=false;message.textContent=t;clearTimeout(timer)
 timer=setTimeout(()=>message.hidden=true,4500)
}
function fail(e){
 if(!modal.open)return notify(e.message)
 let out=modal.querySelector('.error')
 if(!out){out=document.createElement('p');out.className='error';modal.append(out)}
 out.textContent=e.message
}
async function api(action,args={}){
 const r=await fetch('/api',{method:'POST',headers:{authorization:token,'content-type':'application/json'},body:JSON.stringify({action,id,revision,...args})})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'Restart the launcher and use its private GM link.')
 return result
}
const party=partyClient({get:()=>({id,c,published:syncMode==='paused'?(incoming?.data||saved):c}),api,esc,btn,select,form,change,uuid,notify})
const manage=management({data:()=>c,esc,row,btn,check,input,select,kv,place,form,change,inspect,uuid,notify,fail,act,openLink,getVault:()=>vault})
const deck=shipDashboard({get:()=>({c,id}),tab,form,btn,check,select,input,esc,change,notify,uuid,api,place})
const journal=journalUI({get:()=>({c,vault,activeTab}),change,typeField,tab,form,manage,btn,kv,row,esc,input,check,select,uuid,openLink,inspect,notify})
function form(title,fields,submit,fn,page=false){
 const host=page?$('workspaceTab'):modal
 const display=page?(title,html)=>tab('notes',title,html):dialog
 display(title,'<form>'+fields+'<button class="primary">'+submit+'</button></form>')
 const el=host.querySelector('form')
 enhance(el)
 const noteChoice=el.querySelector('.noteChoice')
 if(vault&&noteChoice)noteChoice.ontoggle=async()=>{
  if(!noteChoice.open||noteChoice.dataset.loaded)return
  noteChoice.dataset.loaded='true'
  const box=document.createElement('div')
  box.className='noteSearch'
  noteChoice.append(box)
  try{
   const available=await api('linkable')
   if(!el.isConnected)return
   if(available.length){
    lookup(box,available.map(path=>[path,path]),rel=>{
     el.elements.notePath.value=rel
     el.elements.linkExisting.checked=el.elements.noteEnabled.checked=true
    },'Find an unlinked note in this campaign…')
   }else box.textContent='No unlinked Markdown files in this campaign folder.'
  }catch(error){box.textContent=error.message}
 }
 el.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  busy=true
  try{
   let values=Object.fromEntries(new FormData(el))
   await fn(values,e.submitter)
   if(!page&&el.isConnected)modal.close()
  }catch(e){fail(e)}finally{busy=false}
 }
}
function historyStep(source,dest){
 if(!source.length)return
 dest.push(c)
 c=source.pop();dirty=c!==saved
 aside.hidden=true;$('reopen').hidden=false;selected=null;map.place(null);render();onEdit()
}
function change(fn,retain){
 pauseClock()
 const next=structuredClone(c)
 fn(next);populateGates(next,c,retain);validate(next);undo.push(c);if(undo.length>60)undo.shift();redo=[];c=next;dirty=true;render();onEdit()
}
// Inline notebook fields have already been checked at the point of entry.
// Copy only the row being typed into. Preserve a single undo step per edit
// and the immutable snapshots used by drafts and in-flight saves.
const typed=new WeakMap()
function typeField(field,kind,key,patch){
 const rows=c[kind].slice(),i=rows.findIndex(o=>o.id===key)
 if(i<0)return
 pauseClock()
 if(typed.get(field)!==c){
  undo.push(c);if(undo.length>60)undo.shift()
  field.addEventListener('blur',()=>typed.delete(field),{once:true})
 }
 rows[i]={...rows[i],...patch}
 c={...c,[kind]:rows};typed.set(field,c)
 redo=[];dirty=true;status();onEdit()
 if(kind==='sessions'&&patch.name){
  journal.dashboard(c);$('events').innerHTML=schedule()
 }
}
let vault=null,incoming=null,syncError='',polling=false
let surveyActive=false
let syncMode='manual',draftTimer,liveTimer,draftChain=Promise.resolve(),draftError='',draftCurrent=null
function writeDraft(){
 clearTimeout(draftTimer);draftTimer=null
 if(!vault||!id)return Promise.resolve()
 const was=id,next=c
 const draft=syncMode!=='manual'&&dirty?{mode:syncMode,base:saved,data:next,revision}:{mode:syncMode}
 draftChain=draftChain.catch(()=>{}).then(()=>api('draft',{id:was,draft})).then(()=>{
  if(was===id){draftCurrent=next;draftError='';vaultStatus()}
 }).catch(error=>{
  if(was===id){draftError=error.message;vaultStatus();notify('Working copy failed · '+error.message)}
  throw error
 })
 return draftChain
}
function onEdit(){
 if(!vault||syncMode==='manual')return
 if(!draftTimer||!ticking){
  clearTimeout(draftTimer)
  draftTimer=setTimeout(()=>{draftTimer=null;writeDraft().catch(()=>{})},ticking?2000:350)
 }
 if(syncMode==='live'){
  clearTimeout(liveTimer)
  liveTimer=setTimeout(publishIdle,2200)
 }
}
async function publishIdle(){
 if(syncMode!=='live'||!vault||!dirty&&!vault.journalRefresh||incoming||syncError||draftError)return
 if(ticking||busy||document.hidden||modal.open||viewer.placing||map.moving||map.border.active||ruler()||surveyActive){
  liveTimer=setTimeout(publishIdle,1800);return
 }
 try{await save(true)}catch(error){syncError=error.message;vaultStatus()}
}
async function syncSettings(mode){
 if(mode==='live'){
  await checkVault(true)
  if(syncError)return vaultPanel()
  if(dirty||incoming)return pushReview(true)
 }
 if(mode==='manual'&&c.markdown){notify('Review pending note changes before switching to manual sync.');return pushReview()}
 if(mode==='manual'&&dirty&&syncMode!=='manual'&&!confirm('Manual sync stops saving your private draft. The working edits will remain in this tab until you save or close it. Continue?'))return vaultPanel()
 syncMode=mode;await writeDraft();status();if(mode==='live'&&vault?.journalRefresh)onEdit()
 if(activeTab==='notes')await note('session');vaultPanel()
}
function pushReview(resume=false){
 if(incoming)return review()
 const list=edits(saved,c)
 const display=describeEdits([saved,c],stamp),clock=list.findIndex(e=>e.field==='now')
 const boxes=list.map(({label,before,after,field},i)=>{
  return '<label class="editRow"><input type="checkbox" name="item'+i+'" checked><span>'+esc(label)+'<small>'+esc(display(before,field,220,after))+' → '+esc(display(after,field,220,before))+'</small></span></label>'
 }).join('')
 const moves=list.flatMap((entry,i)=>entry.relocation?[i]:[])
 const timing=moves.length?'<div id="reviewTiming" hidden>'+select('Apply selected character moves','timing',[
  ['now','At the saved time · '+stamp(saved.now)],['original','Keep their recorded dates']
 ],'now')+'<small id="moveHint"></small></div>':''
 form('Review outgoing changes','<p>Push selected edits to Obsidian. Unchecked edits stay in this working copy unless you discard them. Keep related records together.</p>'+
 '<div class="actions"><button class="btn" type="button" id="allEdits">Select all</button><button class="btn" type="button" id="noEdits">Select none</button></div><div class="changeList">'+(boxes||'Refresh derived notes and indexes.')+'</div>'+
  timing+check('Discard unchecked edits and restore saved values','discard',false)+check('Resume live sync','resume',resume||syncMode==='live'),'Push selected',async v=>{
  const selected=new Set(list.flatMap((_,i)=>v['item'+i]?[i]:[]))
  const keep=!v.discard&&selected.size!==list.length
  if(keep&&v.resume)throw Error('Push or discard the remaining changes before resuming live sync.')
  const next=chooseEdits(saved,list,selected,{keepDates:v.timing==='original'})
  validate(next)
  const record=await api('save',{data:next})
  if(id!==record.id)return
  syncMode=v.resume?'live':'paused'
  acceptDisk(record,keep?continueDraft(c,record.data,list,selected):record.data)
  await writeDraft();party.publish()
  notify(keep?'Selected edits saved · others kept locally':'Review complete')
 })
 const editor=modal.querySelector('form')
 function explain(){
  if(!moves.length)return
  $('reviewTiming').hidden=editor.elements['item'+clock].checked||!moves.some(i=>editor.elements['item'+i].checked)
  $('moveHint').textContent=editor.elements.timing.value==='original'?'Later moves stay scheduled. Characters move when the clock reaches each recorded time.':'Only the final selected placement is applied at the saved time. Trial stops are omitted. Existing movement history is kept.'
 }
 editor.onchange=explain
 for(const name of ['allEdits','noEdits'])$(name).onclick=()=>{
  editor.querySelectorAll('.changeList input').forEach(box=>box.checked=name==='allEdits');explain()
 }
}
async function migrationPreview(backup,source=''){
 const args={backup,source,mode:'preview'}
 const result=await api('migrate',args)
 form('Import a 2.x campaign',input('Campaign name','name',result.name)+
 kv('Campaign date',stamp(result.now))+kv('Star systems',result.systems)+kv('Locations',result.locations)+kv('Gate lanes',result.gates)+kv('Ships',result.ships)+kv('Characters',result.people)+
 kv('Existing linked notes',result.linked)+kv('Supporting notes',result.lore)+
 result.warnings.map(w=>'<p>'+esc(w)+'</p>').join('')+folderField()+
 '<small>A separate copy will be created. Original files stay in place. Keep a full copy of the source vault for attachments, templates and plugins.</small>','Import as new campaign',async v=>{
  switchTo(await api('migrate',{...args,mode:'create',name:v.name,external:v.external.trim()}))
 })
}
function vaultStatus(){
 const sync=$('syncAction')
 sync.hidden=!vault
 sync.dataset.do=syncMode==='paused'?'reviewSync':'pauseSync'
 sync.textContent=syncMode==='paused'?'Review & push':'Pause sync'
 $('vault').textContent=!vault?'Set up vault':syncError||draftError?'Vault issue':incoming?'Review edits':syncMode==='manual'?'Obsidian · Manual':syncMode==='live'?'Live sync':dirty?'Paused · pending':'Sync paused'
 $('vault').title=syncError||draftError||vault?.folder||'Create a vault-backed copy'
}
function acceptDisk(remote,working=remote.data){
 if(remote.id!==id)return
 pendingPorts=populateGates(working)
 validate(working)
 undo=[];redo=[];saved=remote.data;revision=remote.revision;c=working
 vault=remote.vault;incoming=null;syncError='';dirty=working!==saved
 if(selected&&!(selected==='arrival'&&c.ship)&&!catalogue(c).has(selected)&&!c.messages?.some(m=>m.id===selected)){
  selected=null;aside.hidden=true;$('reopen').hidden=false
 }
 render()
}
async function checkVault(force=false){
 if(surveyActive||!force&&syncMode==='paused'||ticking||ruler()||map.moving||viewer.placing||map.border.active||!id||!vault&&!fleet(saved).some(s=>s.shipAccess)||polling||busy||(!force&&(document.hidden||modal.open)))return
 const was=id,rev=revision
 polling=true
 try{
  const disk=await api('check')
  if(surveyActive||ticking||id!==was||revision!==rev||busy||modal.open||map.moving||viewer.placing||map.border.active)return
  syncError=''
  if(disk.same){
   const changed=disk.vault?.refresh!==vault?.refresh
   vault=disk.vault
   if(changed){
    status()
    if(activeTab==='sessions'||activeTab==='missions')journal.saved(activeTab)
    if(vault?.journalRefresh&&syncMode==='live'&&!force)onEdit()
   }
  }
  incoming=disk.same?null:disk
  if(incoming&&!dirty){
   acceptDisk(incoming)
   if(vault?.journalRefresh&&syncMode==='live')onEdit()
   notify('Campaign updated · chart history reset')
  }
 }catch(e){if(id===was)syncError=e.message}
 finally{polling=false;vaultStatus()}
}
const pollingTimer=setInterval(()=>checkVault(),5000)
function review(){
 const remote=incoming
 if(!remote)return
 const {differences}=reconcile(saved,c,remote.data)
 const describe=describeEdits([saved,remote.data,c],stamp)
 const summary=(v,label,other)=>v===undefined?'Removed':describe(v,label.split(' · ').at(-1),1200,other)
 form(vault?'Review vault changes':'Review campaign changes','<p>Independent edits merge automatically. Choose which version of each overlapping field to keep. Apply updates the working chart and resets undo history. Save to publish.</p>'+
 differences.map(({label,local,disk},i)=>select(esc(label),String(i),[['','Choose a version'],['disk',(vault?'Vault':'Saved')+' · '+summary(disk,label,local)],['local','Working · '+summary(local,label,disk)]],'')).join('')+
 (differences.length?'':empty('No overlapping fields.')),'Apply to working chart',choices=>{
   const {merged}=reconcile(saved,c,remote.data,choices)
   acceptDisk(remote,merged);onEdit()
 })
}
function openLink(rel){
  if(!vault||!rel)return ''
  const href='obsidian://open?path='+encodeURIComponent(vault.folder+'/'+rel)
  return '<a class="btn" href="'+href+'">Open in Obsidian ↗</a>'
 }
function vaultPanel(){
 if(!vault)return setupVault()
 dialog('Obsidian vault','<p>Campaign folder</p><input id="folder" readonly value="'+esc(vault.folder)+'"><small>Open this folder as a vault in Obsidian, or use its existing parent vault. Edit starmap-name and other properties. Leave starmap-id and starmap-record unchanged.</small>'+
 (syncError||draftError?'<p class="error">'+esc(syncError||draftError)+'</p>':'')+
 '<p>Manual mode imports note edits when idle. Live also publishes chart edits. Paused keeps chart edits and Markdown in a private working copy until you review and push them.</p><div class="actions">'+btn('syncMode:live','Live sync')+btn('syncMode:paused','Pause')+btn('syncMode:manual','Manual')+'</div><div class="actions">'+btn('push','Review & push')+openLink('Starmap/Gate network.md')+'</div>'+
 '<div class="actions">'+btn('sync','Check now')+(incoming?btn('review','Review edits'):'')+btn('vaultCopy','Copy to vault')+'</div>')
 $('folder').onclick=()=>$('folder').select()
}
function folderField(){
 return btn('browse:external','Choose folder…')+input('Existing Obsidian vault path (optional)','external','','text','placeholder="/full/path/to/vault"')+'<small>Leave blank for a standalone vault folder under Campaigns. An existing vault gets a new, isolated campaign subfolder. Existing notes stay in place.</small>'
}
function setupVault(){
 form('Create vault-backed copy',input('Campaign name','name',c.name)+folderField()+'<p>Copies the working chart and saved notes. The original stays available in Campaigns.</p>','Create copy',async v=>{
  const backup=await api('export',{data:c})
  switchTo(await api('import',{...v,external:v.external.trim(),vault:true,backup}))
  vaultPanel()
 })
}
function hostStar(k){
 while(locationBy(k))k=locationBy(k).parent
 return sys(k)
}
function enter(k){
 const star=hostStar(k)
 if(!star)return
 if(!atlas)show(true)
 viewer.open(c,star.id,k)
 inspect(k)
 if(innerWidth<=730){aside.hidden=true;$('reopen').hidden=false}
}
const massOf=k=>sys(k)?starMass(sys(k))*solar:locationBy(k)?.orbit?.mass||0
const displayNumber=n=>Number(n.toPrecision(6)).toLocaleString('en-US',{maximumSignificantDigits:6})
function orbitInfo(l){
 const o=l.orbit
 if(!o)return orbitalKinds.includes(l.kind)&&(sys(l.parent)||locationBy(l.parent)?.orbit)?btn('orb:'+l.id,'Place in system'):''
 if(o.width)return kv('Inner semimajor axis',displayNumber(o.a-o.width/2)+' AU')+kv('Outer semimajor axis',displayNumber(o.a+o.width/2)+' AU')+btn('reposition:'+l.id,'Resize on map')+btn('enter:'+l.parent,'Frame parent')
 return kv(o.fixed?'Fixed distance':'Semimajor axis',o.a>=.01?displayNumber(o.a)+' AU':displayNumber(o.a*AU)+' km')+
 kv('Mass',displayNumber(o.mass)+' M⊕')+(o.fixed?'':kv('Period',displayNumber(period(o,massOf(l.parent)))+' d')+kv('Eccentricity',o.e)+kv('Inclination',o.tilt+'°'))+
 btn('enter:'+l.id,'Focus on body','focus')+btn('reposition:'+l.id,'Drag to move')+btn('body:'+l.id,'Add satellite','plus')+btn('unmap:'+l.id,'Remove from orbit map')
}
function startPlacement(item,commit,sketch=false,dragId){
 const star=hostStar(item.parent)
 if(viewer.root!==star.id)enter(star.id)
 if(innerWidth<=1040)aside.hidden=true
 viewer.place(item.parent,item.orbit,orbit=>commit({...item,orbit}),sketch,dragId)
}
function bodyEditor(parent,key,endpoint){
 const l=locationBy(key),o=l?.orbit,moon=!sys(parent),star=hostStar(parent)
 const hosts=scene(c,star).filter(h=>{if(h.kind==='Asteroid belt')return false;for(let p=h;p;p=p.host)if(p.id===key)return false;return true})
 const num=(text,k,val,min=0,max=360)=>input(text,k,val,'number','step="any" required min="'+min+'" max="'+max+'"')
 const unit=moon?'km':'AU'
 const axis=o?o.a*(moon?AU:1):moon?384400:1
 const read=v=>({a:+v.axis/(v.unit==='km'?AU:1),e:v.mode==='ellipse'?+v.e:0,fixed:v.mode==='fixed',mass:+v.mass,days:v.mode==='fixed'?0:+v.days,tilt:+v.tilt,node:+v.node,peri:v.mode==='ellipse'?+v.peri:0,phase:+v.phase})
 form(l?'Edit body':'Add body · '+esc(star.name),
 input('Name','name',l?.name??endpoint?.name)+'<div class="orbital">'+
 select('Body type','kind',(endpoint?['Gate']:orbitalKinds).map(k=>[k,k]),endpoint?'Gate':l?.kind||(moon?'Moon':'Planet'))+
 select('Parent','parent',hosts.map(h=>[h.id,h.name]),parent)+
 select('Motion','mode',[['circle','Circular'],['ellipse','Elliptical'],['fixed','Stationary']],o?.fixed?'fixed':o?.e?'ellipse':'circle')+
 num('Mass · Earth masses','mass',o?.mass??(endpoint?0:moon ? .0123 : 1),0,5e7)+
 num('Distance · semimajor axis','axis',axis,1e-10,1.5e13)+select('Distance unit','unit',[['AU','AU'],['km','km']],unit)+
 num('Eccentricity','e',o?.e||0,0,.9999)+num('Periapsis argument · °','peri',o?.peri||0)+
 num('Inclination · °','tilt',o?.tilt||0,0,180)+num('Ascending node · °','node',o?.node||0)+
 num('Phase at day 0 · °','phase',o?.phase??(hosts.length*137%360))+num('Period · d (0 = auto)','days',o?.days||0,0,1e10)+
 num('Belt width · selected unit','width',(o?.width||axis/(moon?AU:1)*.2)*(moon?AU:1),1e-10,1.5e13)+
 '</div>'+input('Radius · km','radiusKm',l?.radiusKm??'','number','min="0" step="any"')+input('Population','population',l?.population??'','number','min="0" step="1"')+input('Classification','description',l?.description,'text','maxlength="240"')+check('Rings','rings',l?.rings??l?.id==='Saturn')+check('Retrograde','retro',o?.retro)+manage.groupField(l)+check('GM only','hidden',l?.hidden)+manage.noteFields(l)+'<output id="orbitSummary"></output><small>Phase is mean anomaly at campaign epoch. Inclination uses the system plane. Stationary positions follow their parent.</small>',
 o?'Apply body':'Place on map',(v,submitter)=>{
  const item={...l,...manage.assignment(v),id:key||uuid(),name:v.name.trim(),parent:v.parent,kind:v.kind,orbit:{...read(v),retro:!!v.retro,...(o?.legacyKepler&&!+v.days?{legacyKepler:true}:{})},population:v.population===''?null:+v.population,description:v.description.trim(),rings:!!v.rings,radiusKm:v.radiusKm===''?null:+v.radiusKm}
  if(!item.name)throw Error('Enter a name.')
  if(!massOf(v.parent)&&!item.orbit.fixed&&!item.orbit.days)throw Error('Enter a manual period for a massless parent.')
  if(v.kind==='Asteroid belt'){
   item.orbit.width=+v.width/(v.unit==='km'?AU:1)
   item.orbit.mass=0
  }
  function commit(body){
   change(n=>{
    if(key)n.locations[n.locations.findIndex(x=>x.id===key)]=body
    else n.locations.push(body)
    if(endpoint)n.gates.find(g=>g.id===endpoint.id)[endpoint.field]=body.id
   })
   if(viewer.root!==star.id)enter(star.id)
   inspect(body.id)
   if(!viewer.placing)viewer.focus(v.parent)
  }
  if(submitter?.dataset.sketch)return startPlacement(item,commit,true)
  const manual=o?!!submitter?.dataset.alternate:!submitter?.dataset.alternate
  if(manual)return startPlacement(item,commit)
  commit(item)
 })
 const f=modal.querySelector('form')
 f.insertAdjacentHTML('beforeend','<button class="btn" data-alternate="yes">'+(o?'Reposition on map':'Use numeric position')+'</button>')
 f.insertAdjacentHTML('beforeend','<button class="btn" data-sketch="yes">Draw ellipse · 3 clicks</button>')
 let prior=unit
 f.oninput=()=>{
  const els=f.elements
  if(els.unit.value!==prior){
   prior=els.unit.value
   els.width.value=+(els.width.value*(prior==='km'?AU:1/AU)).toPrecision(14)
   els.axis.value=+(els.axis.value*(prior==='km'?AU:1/AU)).toPrecision(14)
  }
  f.querySelector('[data-sketch]').hidden=els.mode.value!=='ellipse'
  const belt=els.kind.value==='Asteroid belt'
  els.width.disabled=els.width.parentElement.hidden=!belt
  const noFixed=belt||els.kind.value==='Gate'
  els.mode.querySelector('[value=fixed]').disabled=noFixed
  if(noFixed&&els.mode.value==='fixed')els.mode.value='circle'
  const v=Object.fromEntries(new FormData(f));for(const k of ['e','peri','days'])v[k]=els[k].value;const orb=read(v)
  for(const name of ['e','peri','days']){
   const hide=name==='days'?orb.fixed:v.mode!=='ellipse'
   els[name].parentElement.hidden=hide;els[name].disabled=hide
  }
  const m=massOf(v.parent)
  $('orbitSummary').textContent=orb.fixed?'Fixed relative to '+place(v.parent):
   (!m&&!orb.days?'Set a manual period for a massless parent.':displayNumber(period(orb,m))+' d · '+(orb.days?'Manual period':sys(v.parent)&&sys(v.parent).mass==null?'Estimated stellar mass':'Calculated period'))+
   (v.mode==='ellipse'?' · '+displayNumber(+v.axis*(1-orb.e))+' – '+displayNumber(+v.axis*(1+orb.e))+' '+v.unit:'')
 }
 f.oninput()
}
function locationEditor(parent,key){
 const original=locationBy(key)
 form((key?'Edit location · ':'Add location · ')+esc(place(parent)),input('Name','name',original?.name)+select('Type','kind',locationKinds.map(t=>[t,t]),original?.kind||(sys(parent)?'Planet':'Surface'))+input('Site type','surfaceKind',original?.surfaceKind,'text','placeholder="City, mine, port…" maxlength="100"')+input('Population','population',original?.population??'','number','min="0"')+manage.groupField(original)+check('GM only','hidden',original?.hidden)+manage.noteFields(original),'Apply',v=>{
  const item={...original,...manage.assignment(v),id:key||uuid(),name:v.name.trim(),parent,kind:v.kind,surfaceKind:v.surfaceKind,population:v.population===''?null:+v.population}
  change(n=>{if(key)n.locations[c.locations.indexOf(original)]=item;else n.locations.push(item)});inspect(item.id)
 })
}

function switchTo(record){
 clearTimeout(draftTimer);clearTimeout(liveTimer);draftTimer=null;draftCurrent=null;draftError=''
 syncMode=record.draft?.mode||'manual'
 vault=record.vault;incoming=null;syncError=""
 undo=[];redo=[];saved=c=record.data;c.locations??=[];pendingPorts=populateGates(c);id=record.id;revision=record.revision;dirty=false
 if(record.draft?.data){
  const draft=record.draft
  if(draft.revision!==record.revision){
   // Compare to the version the edits were originally based on, even across restarts.
   incoming=record;saved=draft.base;revision=draft.revision;syncMode='paused'
  }
  c=validate(draft.data);dirty=true;draftCurrent=c
  notify('Restored private working copy')
 }
 deck.reset();journal.reset();selected=null;localStorage.setItem('lastCampaign',id);show(false);map.mode(false);render();map.action('opening')
 if(dirty||syncMode==='live'&&vault?.journalRefresh)onEdit()
}
let saving=false
async function save(automatic=false){
 pauseClock()
 if(map.border.active)return notify('Apply the border or cancel it first.')
 if((!dirty&&!pendingPorts&&!vault?.refresh)||busy||saving)return
 const campaign=id
 saving=true
 try{
  if(vault||fleet(saved).some(s=>s.shipAccess)){
   await checkVault(true)
   if(id!==campaign||automatic&&syncMode!=='live')return
   if(incoming)return review()
   if(syncError)return vault?vaultPanel():notify(syncError)
  }
  if(syncMode==='paused')return pushReview()
  const before=c,record=await api('save',{data:c})
  if(record.id!==id)return
  vault=record.vault;revision=record.revision;saved=before;pendingPorts=false;dirty=c!==before
  // Saving changes paths and badges. Replacing the editor here would drop
  // the selection, native undo history and the reader's scroll position.
  status()
  if(activeTab==='sessions'||activeTab==='missions')journal.saved(activeTab)
  if(!aside.hidden&&selected)inspect(selected,true)
  if(syncMode!=='manual')await writeDraft()
  if(!dirty&&!automatic)notify('Campaign saved')
 }finally{
  saving=false
  if(id===campaign&&dirty&&syncMode==='live'&&!incoming&&!syncError&&!draftError&&c!==saved)onEdit()
 }
}
async function library(){
 const list=await api('list')
 dialog('Campaigns','<div class="actions">'+btn('new','New campaign','plus')+btn('example','Sample campaign')+btn('migrate','Import 2.x vault')+btn('import','Import')+btn('attach','Open v3 folder')+btn('shutdown','Shut down server')+'</div><input hidden id="file" type="file" accept=".json"><p>Local campaigns · '+list.length+'</p>'+
 list.map(r=>row('open:'+r.id,r.name,(id===r.id?'Current · ':'')+(r.vault?'Vault · ':'')+new Date(r.modified).toLocaleString())).join('')+
 (c?'<hr><p>'+esc(c.name)+(dirty?' · Unsaved changes':'')+'</p><div class="actions">'+btn('vault',vault?'Vault settings':'Create vault copy')+btn('rename','Rename')+btn('copy','Save as')+btn('export','Export JSON')+btn('previewPlayer','Preview player view')+btn('playerExport','Export player HTML')+btn('share','Live player map')+btn('stop','Stop sharing')+'</div><small>Exports include your working chart and Markdown notes, including paused edits. The table sees public systems from the last save on this computer.</small>':'<p>Start with a blank chart or explore the sample campaign, The Lantern Route.</p>'))
 $('file').onchange=async e=>{
  try{const backup=JSON.parse(await e.target.files[0].text());if(backup?.version===1)return await migrationPreview(backup);switchTo(await api('import',{backup}));modal.close()}catch(e){fail(e)}
 }
}
function openChart(){return !dirty||syncMode!=='manual'&&draftCurrent===c||confirm('Leave this campaign and discard unsaved chart edits?')}
function status(){
 vaultStatus()
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 $('status').textContent=dirty?'● UNSAVED CHANGES':pendingPorts?'GATES READY TO SAVE':vault?.journalRefresh?'SAVE TO REFRESH JOURNAL LINKS':'● SAVED LOCALLY'
 $('campaign').textContent=c.name+'  ▾'
 $('save').disabled=!(dirty||pendingPorts||vault?.refresh);$('save').textContent=dirty||pendingPorts||vault?.refresh?syncMode==='paused'?'Review':'Save •':'Saved'
}
async function note(key){
 let original=await api('note',{key})
 const pending=c.markdown?.[key],paused=syncMode==='paused'
 const text=pending?.text??original.text
 const conflict=pending&&pending.original!==original.text&&pending.text!==original.text
 const review=conflict?'<details open><summary>Obsidian text changed · compare before saving</summary><pre class="otherText">'+esc(original.text)+'</pre></details>':''
 const how=paused?'Markdown · Stays in this working copy until you push it.':'Markdown · Saves separately from the chart.'
 const session=key==='session'
 form(session?'General notes':'Record notes',(session?'<div class="actions">'+btn('sessions','Session journal','book')+'</div>':'')+review+'<textarea name="text" maxlength="500000" aria-label="Markdown note"></textarea><small>'+how+'</small>'+(original.path?'<small>'+esc(original.path)+'</small>'+openLink(original.path):''),'Save '+(paused?'to working copy':'note'),async ({text})=>{
  if(syncMode==='paused'){
   change(n=>{
    if(text!==original.text)(n.markdown??={})[key]={original:original.text,text,path:original.path}
    else if(n.markdown){
     delete n.markdown[key]
     if(!Object.keys(n.markdown).length)delete n.markdown
    }
   })
   noteDraft=false;await writeDraft();notify('Working copy updated')
  }else{
   original=await api('writeNote',{key,text,revision:original.revision});noteDraft=false;notify('Markdown saved')
  }
 },session)
 const memo=(session?$('workspaceTab'):modal).querySelector('textarea')
 memo.value=text;memo.oninput=()=>noteDraft=true
}
const characterType=p=>p.characterType||(p.role==='NPC'?'NPC':'PC')
function crew(people=c.people){
 return people.map((p,i)=>'<button class="person" data-do="see:'+p.id+'">'+portrait(i)+'<span><b>'+esc(p.name)+'</b><small>'+esc([characterType(p),p.crew?'Crew':p.role!==characterType(p)?p.role:'',place(p.at)].filter(Boolean).join(' · '))+'</small></span><span class="class">'+esc(p.job)+'</span><span class="hp">'+p.hp+' / '+p.max+' HP<i style="--p:'+p.hp/p.max*100+'%;--c:'+(p.hp/p.max<.6?'var(--hot)':'var(--green)')+'"></i></span><span class="chev">'+icon('next')+'</span></button>').join('')
}
let activeTab=''
function tab(key,title,content){
 const panel=$('workspaceTab')
 if(activeTab!==key){
  show(false);activeTab=key;panel.hidden=false;$('dashboard').hidden=true
  panel.scrollTop=0
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.do===key))
 }
 const target=ticking?document.createElement('div'):panel
 target.innerHTML='<div class="tabContent"><h2>'+title+'</h2>'+content+'</div>'
 if(ticking)patchPanel(panel,target)
}
function partyPanel(){
 const prior=$('partyQuery')?.value||''
 tab('party','Party & people','<div class="actions">'+btn('person','Add character','plus')+btn('groups','Groups & holdings')+btn('companion','Player Companion')+btn('partyLinks','Party links')+'</div>'+
 '<input type="search" id="partyQuery" aria-label="Search party" placeholder="Name, role, location or organization…"><div id="partyRoster"></div>')
 const filter=$('partyQuery');filter.value=prior
 filter.oninput=()=>{
  const q=filter.value.toLowerCase().trim()
  const roster=c.people.filter(p=>[p.name,p.job,p.role,place(p.at),manage.group(p.group)?.name].join(' ').toLowerCase().includes(q))
  $('partyRoster').innerHTML=['PC','NPC'].map(k=>{
   const list=roster.filter(p=>characterType(p)===k)
   return list.length?'<details open><summary>'+(k==='PC'?'Player characters':'Non-player characters')+' · '+list.length+'</summary>'+crew(list)+'</details>':''
  }).join('')||empty('No matching characters')
 }
 filter.oninput()
}
function chooseVessel(){
 const list=fleet(c)
 if(!list.length)return fleetEditor('ship')
 const current=featured()
 form('Party vessel',select('Show on the dashboard','flagship',list.map(s=>[shipKey(s),s.name+' · '+place(currentSystem(s,c.now,c))]),current?shipKey(current):shipKey(list[0]))+'<small>Changing the display leaves berths, crew assignments and existing trips in place.</small>','Use vessel',v=>{
  change(n=>{n.flagship=v.flagship})
 })
 searchSelect(modal.querySelector('[name="flagship"]'))
}
const eventAction=e=>e.maintenance?'deckOpen:'+e.ref+':service':e.deadline?'missions:'+e.ref:e.session?'sessions:'+e.ref:'see:'+(e.ref||e.id)
function schedule(all=false){
 const events=timeline(c,null,c.now+1)
 if(all)return events.map(e=>'<div class="timeRow">'+btn('jump:'+e.time,stamp(e.time))+row(eventAction(e),e.name,e.detail)+'</div>').join('')||empty('No events scheduled.')
 return events.filter(e=>all||e.time>c.now).slice(0,all?Infinity:4).map(e=>'<button class="event '+(e.interrupt&&e.time>c.now?'stop':'')+'" data-do="'+eventAction(e)+'"><time>'+iso(e.time).slice(11)+'</time><i></i><span><b>'+esc(e.name)+'</b><small>'+(e.time<=c.now?'Past · ':'')+stamp(e.time).split(',')[0]+' · '+esc(e.detail)+'</small></span></button>').join('')||empty('No events scheduled.')
}
function timelinePanel(){
 tab('events','Timeline',btn('calendar','Campaign calendar','clock')+btn('event','Schedule event','plus')+btn('message','Send message')+schedule(true))
}
function render(){
 if(!ticking&&activeTab==='party')partyPanel()
 if(activeTab==='fleet'&&!deck.draw())fleetPanel()
 if(activeTab==='events')timelinePanel()
 if(!ticking&&(activeTab==='missions'||activeTab==='sessions'))journal.draw(activeTab)
 viewer.update(c,selected)
 document.body.classList.add('ready')
 status()
 $('date').textContent=stamp(c.now)
 $('day').textContent='Day '+Math.floor((c.now+720)/1440)+' / '+c.name
 const trip=ticking?document.createElement('div'):$('trip')
 const s=featured(),t=progress(c,s),key=s?shipKey(s):'ship'
 $('shipName').textContent=s?s.name:'Party vessel'
 $('shipstatus').textContent=s?t<1?'In transit · '+duration(s.end-c.now)+' to arrival':'Docked · '+place(s.to):'Choose a home system to begin.'
 const locate=document.querySelector('.hero button')
 locate.hidden=!s;locate.dataset.do='locate:'+key
 $('deckHome').hidden=!s;$('deckHome').dataset.do='deckOpen:'+key
 trip.innerHTML=s?'<div class="spread"><b>'+esc(place(s.from))+'</b><b>'+esc(place(s.to))+'</b></div><div class="line"><span style="width:'+t*100+'%">'+icon('ship')+'</span></div><div class="spread"><span>'+Math.round(t*100)+'% complete</span><span>'+(t<1?'ETA '+stamp(s.end):'Docked')+'</span></div>':c.systems.length?(c.fleet?.length?btn('chooseVessel','Choose party vessel','ship'):'')+btn('ship','Create ship','plus'):btn('atlas','Open atlas','atlas')
 if(s?.rest){
  $('shipstatus').textContent=(s.rest.p?'Coasting in ':'Berthed at ')+place(s.rest.at||s.to)+' · '+displayNumber(speed(shipState(c,s).v))+' km/s'
  trip.innerHTML=btn('see:'+key,'Inspect vessel')+(s.future?.length?'':btn('route:'+key,'Schedule trip'))
 }
 if(s?.flight){
  $('shipstatus').textContent=(t<1?'In flight to ':'Docked at ')+place(s.flight.destination)+' · '+displayNumber(speed(shipState(c,s).v))+' km/s'
  trip.insertAdjacentHTML('beforeend',btn('see:'+key,'Inspect vessel')+(t<1?btn('thrust:'+key,'Adjust Gs'):''))
 }
 if(ticking)patchPanel($('trip'),trip)
 const core=c.people.filter(p=>characterType(p)==='PC'||p.partyId||s&&p.at===key)
 const shown=(core.length?core:c.people).slice(0,10)
 $('members').textContent=c.people.length
 $('crew').innerHTML=(crew(shown)||empty(btn('person','Add character','plus')))+(shown.length<c.people.length?'<div class="morePeople">'+btn('party','Browse all '+c.people.length+' characters','people')+'</div>':'')
 $('events').innerHTML=schedule()
 if(ticking)journal.clock(c.now)
 else journal.dashboard(c)
 if(!aside.hidden&&selected)inspect(selected)
 else map.update(c,null)
}
function show(on){
 activeTab='';$('workspaceTab').hidden=true;$('workspaceTab').replaceChildren()
 if(viewer.root){selected=viewer.root;viewer.close()}
 atlas=on;$('dashboard').hidden=on;$('atlas').hidden=!on;aside.hidden=true;$('reopen').hidden=false
 map.place(null)
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.do===(on?'atlas':'home')))
 if(on&&innerWidth>1040&&c.systems.length)inspect(sys(selected)?selected:c.systems[0].id)
 else map.update(c,null)
}
const sector=k=>c.sectors?.find(s=>s.id===k)
const gate=k=>c.gates?.find(s=>s.id===k)
const optionsFor=a=>a.map(t=>[t,t])
const group=(label,items)=>'<details><summary>'+esc(label)+' · '+items.length+'</summary>'+items.join('')+'</details>'
function sectorList(){
 dialog('Sectors',btn('draw','Draw sector','plus')+(c.sectors||[]).map(z=>row('see:'+z.id,z.name,(z.hidden?'GM only · ':'')+z.points.length+' points','<i class="star" style="color:'+z.color+'"></i>')).join(''))
}
function sectorForm(zone,points){
 form(zone?'Edit sector':'New sector',input('Name','name',zone?.name)+select('Border color','color',Object.entries(zone&&!Object.values(palette).includes(zone.color)?{...palette,'Keep original':zone.color}:palette).map(([name,value])=>[value,name]),zone?.color||palette.Amber)+check('Independent territory overlay','overlay',zone?.overlay)+check('Show on map','visible',zone?.visible!==false)+check('GM only','hidden',zone?.hidden),'Apply sector',v=>{
  const item={...zone,overlay:!!v.overlay,visible:!!v.visible,id:zone?.id||uuid(),name:v.name.trim(),hidden:!!v.hidden,color:v.color,points}
  change(n=>{
   n.sectors??=[]
   if(zone)n.sectors[n.sectors.findIndex(z=>z.id===item.id)]=item
   else n.sectors.push(item)
  })
  inspect(item.id)
 })
}
function beginBorder(zone){
 if(!atlas)show(true)
 if(innerWidth<=1040)act('hide')
 map.editBorder(zone?.points||[],points=>{
  if(!zone)return sectorForm(null,points)
  try{change(n=>{const z=n.sectors.find(z=>z.id===zone.id);z.previousOutline=z.points;z.points=points});inspect(zone.id)}
  catch(e){fail(e)}
 })
}
function sectorBody(z){
 const info=stats(c,z)
 return kv('Visibility',z.hidden?'GM only':'Public')+kv('Area',area(z.points).toLocaleString(undefined,{maximumFractionDigits:2})+' ly²')+
 kv('Known population',info.population.toLocaleString())+(info.unknown?kv('Unreported systems',info.unknown):'')+kv('Gate links',info.links)+
 btn('sector:'+z.id,'Edit sector')+(z.previousOutline?btn('swapOutline:'+z.id,'Swap with previous outline'):'')+btn('border:'+z.id,'Border · edit points')+
 group('Systems',info.systems.map(starRow))+group('Ships',info.ships.map(s=>row('see:'+(s.id||'ship'),s.name,s.id?'Fleet':'Party vessel')))+
 group('Characters',info.people.map(p=>row('see:'+p.id,p.name,place(p.at))))+
 group('Locations',info.locations.map(l=>row('see:'+l.id,l.name,l.kind)))+
 '<small>Membership follows the physical border. Double-click inside the sector to fit it.</small>'
}
function systemProperties(o){
 return '<hr><div class="flex">'+input('Stellar mass · M☉','mass',o.mass??'','number','min="0.075" max="150" step="any" placeholder="Unknown"')+
 input('Residents','population',o.population??'','number','min="0" step="1" placeholder="Unknown"')+'</div>'+
 select('Settlement','settlement',optionsFor(settlements),o.settlement||'Unknown')+
 select('Habitable planets','habitable',optionsFor(habitability),o.habitable||'Unknown')+
 input('Local authority','authority',o.authority,'text','maxlength="120"')
}
function systemInfo(s){
 const zones=(c.sectors||[]).filter(z=>inside(z.points,s))
 return kv('Mass',s.mass==null?'Unknown':s.mass+' M☉')+kv('Settlement',s.settlement||'Unknown')+
 kv('Population',s.population?.toLocaleString()??'Unknown')+kv('Habitable planets',s.habitable||'Unknown')+
 kv('Authority',s.authority||'Unassigned')+zones.map(z=>row('see:'+z.id,z.name,'Sector')).join('')+
 btn('move:'+s.id,'Drag to move','focus')
}
function defaultGate(a,b){
 return {id:uuid(),name:(place(a)+' ↔ '+place(b)).slice(0,120),source:a,target:b,open:true,direction:'both',wait:0,auto:true,hidden:false}
}
function gateSummary(g,from){
 const arrow=!g.open?'Closed':g.direction==='both'?'Two-way':permits(g,from)?'Outbound':'Inbound'
 const wait=gateTraffic(c,g,from).minutes
 return arrow+(wait?' · '+duration(wait)+' delay':'')+(g.hidden?' · GM only':'')
}
function linkRow(s,t){
 const all=connections(s.id,t.id)
 return all.map(g=>'<div class="linkRow">'+row('see:'+t.id,t.name,distance(s,t).toFixed(2)+' ly · '+gateSummary(g,s.id),mark(t))+
 btn('see:'+g.id,all.length>1?g.name:'Gate')+'</div>').join('')
}
const connections=(a,b)=>(c.gates||[]).filter(g=>pair(g.source,g.target)===pair(a,b))
function gateEditor(a,b,key){
 const rule=key==='new'?null:key?gate(key):gateFor(c,a,b),old=rule||defaultGate(a,b)
 const ports=side=>select(side==='source'?'Physical endpoint A':'Physical endpoint B',side+'Port',
  [['none','Automatic position'],...scene(c,sys(old[side])).filter(l=>l.kind==='Gate').map(l=>[l.id,l.name])],old[side+'Port']||'none')
 const from=place(old.source),to=place(old.target)
 form(rule?'Edit gate':'Configure gate',input('Gate name','name',old.name.slice(0,120))+
 select('Travel direction','direction',[['both','Both directions'],['forward',from+' → '+to],['reverse',to+' → '+from]],old.direction)+
 check('Automatic traffic delay','auto',old.auto)+input('Manual delay · minutes','wait',old.wait,'number','min="0" max="525600" required')+
 ports('source')+ports('target')+check('Open for travel','open',old.open)+check('GM only','hidden',old.hidden)+
 '<small>Changes affect future departures. Trips in progress keep their arrival time.</small>','Apply gate',v=>{
  const item={...old,auto:!!v.auto,name:v.name.trim(),sourcePort:v.sourcePort==='none'?'':v.sourcePort,targetPort:v.targetPort==='none'?'':v.targetPort,open:!!v.open,hidden:!!v.hidden,direction:v.direction,wait:+v.wait}
  change(n=>{
   n.gates??=[]
   if(rule)n.gates[n.gates.findIndex(g=>g.id===item.id)]=item
   else n.gates.push(item)
   if(!n.edges.some(e=>pair(...e)===pair(a,b)))n.edges.push([a,b])
  })
  inspect(item.id)
 })
}
function gateBody(g){
 const port=(side,tag)=>g[side+'Port']?btn('enter:'+g[side+'Port'],tag+' · '+place(g[side+'Port'])):btn('port:'+g.id+':'+side,'Place '+tag+' · '+place(g[side]))
 return port('source','A')+port('target','B')+row('see:'+g.source,place(g.source),'Endpoint A')+row('see:'+g.target,place(g.target),'Endpoint B')+
 kv('Travel from A',gateSummary(g,g.source))+kv('Delay',g.auto?'Automatic · '+gateTraffic(c,g,g.source).minutes+' / '+gateTraffic(c,g,g.target).minutes+' min':g.wait+' min')+kv('Separation',distance(sys(g.source),sys(g.target)).toFixed(2)+' ly')+
 btn('editGate:'+g.id,'Edit gate')+btn('parallel:'+g.id,'Add parallel gate','plus')
}
function pickGate(k){
 if(!atlas)show(true)
 if(innerWidth<=1040)act('hide')
 map.place((x,y,i)=>{
  const to=c.systems[i]
  if(!to||to.id===k)return notify('Choose a different system.')
  gateEditor(k,to.id)
 },'Pick the other star · Cancel ×',true)
}
function moveSystem(k){
 if(!atlas)show(true)
 if(innerWidth<=1040)act('hide')
 map.moveStar(c.systems.indexOf(sys(k)),(x,y)=>{
  try{change(n=>Object.assign(n.systems.find(s=>s.id===k),{x,y}));inspect(k)}catch(e){fail(e)}
 })
}

// Keep live controls mounted while the clock updates the values around them.
function patchPanel(host,next){
 const old=[...host.childNodes],nodes=[...next.childNodes]
 for(let i=0;i<Math.max(nodes.length,old.length);i++){
  const a=old[i],b=nodes[i]
  if(!a)host.append(b)
  else if(!b)a.remove()
  else if(a.isEqualNode(b))continue
  else if(a.nodeName!==b.nodeName||a.dataset?.do!==b.dataset?.do)a.replaceWith(b)
  else if(a.nodeType===3)a.nodeValue=b.nodeValue
  else{
   for(const {name,value} of b.attributes)if(a.getAttribute(name)!==value)a.setAttribute(name,value)
   patchPanel(a,b)
  }
 }
}
function inspect(k,preserve=false){
 viewer.update(c,k)
 const s=sys(k),ship=c.ship,p=c.people.find(o=>o.id===k),m=c.missions.find(o=>o.id===k),e=timeline(c).find(o=>o.id===k)
 let html='',title=''
 const org=manage.group(k),msg=c.messages?.find(o=>o.id===k),session=c.sessions?.find(o=>o.id===k)
 if(org){title=org.name;html=manage.groupBody(k)}
 else if(msg){title=msg.name;html=manage.messageBody(msg)}
 else if(sector(k)){title=sector(k).name;html=sectorBody(sector(k))}
 else if(gate(k)){title=gate(k).name;html=gateBody(gate(k))}
 else if(s){
  const links=destinations(k)
  title=s.name
  html=(viewer.root===k?'':btn('enter:'+k,'Enter system','focus'))+btn('generate:'+k,'System generator')+btn('body:'+k,'Add body','plus')+'<span class="symbol" style="float:right;color:'+color[s.type]+'"></span>'+kv('Star',s.type+' class')+kv('Visibility',s.hidden?'GM only':'Public')+kv('X / Y (ly)',s.x+' / '+s.y)+systemInfo(s)+btn('center','Center on system','focus')+btn('system:'+k,'Edit system')+btn('note:'+k,'Markdown notes','note')+
   '<hr><div class="eyebrow">Gate links · '+links.reduce((count,t)=>count+connections(k,t.id).length,0)+'</div>'+btn('gate:'+k,'Manage gates')+btn('pickgate:'+k,'Pick gate destination')+links.map(t=>linkRow(s,t)).join('')
  for(const v of c.fleet||[])if(currentSystem(v,c.now,c)===k&&!v.rest?.p&&progress(c,v)===1)html+=row('see:'+v.id,v.name,'Docked',icon('ship'))
  if(ship&&currentSystem(ship,c.now,c)===k&&!ship.rest?.p&&progress(c)===1)html+=row('ship',ship.name,'Docked',icon('ship'))
  html+=c.people.filter(p=>p.at===k).map(p=>row('see:'+p.id,p.name,p.role)).join('')
 }else if(locationBy(k)){
  const loc=locationBy(k)
  title=loc.name
  html=kv('Location type',loc.kind)+orbitInfo(loc)+btn((loc.orbit?'orb:':'editLocation:')+k,loc.orbit?'Edit body':'Edit location')+row('see:'+loc.parent,place(loc.parent),'Parent location')
   +c.people.filter(p=>p.at===k).map(p=>row('see:'+p.id,p.name,p.role)).join('')
  if(loc.orbit&&worldKinds.includes(loc.kind)){
   const profile=loc.planetProfile
   html+=btn('planet:'+k,profile?'Review planet survey':'Planet generator')+(profile?btn('surface:'+k,profile.giant?'Atmospheric atlas':'Surface atlas')+kv('Mean temperature',displayNumber(profile.mean-273.15)+' °C / '+displayNumber((profile.mean-273.15)*1.8+32)+' °F')+kv('Biosphere',profile.ecology?.stage||'Unknown'):'')
  }
  for(const g of c.gates||[])if([g.sourcePort,g.targetPort].includes(k)){
   const side=g.sourcePort===k?'source':'target',other=side==='source'?'target':'source'
   html+=row('see:'+g.id,g.name,gateSummary(g,g[side]))+btn('enter:'+(g[other+'Port']||g[other]),'View '+place(g[other]))
  }
 }else if(vessel(k)){
  const ship=vessel(k)
  title=ship.name
  const moving=progress(c,ship)<1
  html=btn('deckOpen:'+k,'Ship dashboard','ship')+(ship.hullMax?kv('Hull',ship.hull+' / '+ship.hullMax):'')+(ship.shieldMax?kv('Shields',ship.shield+' / '+ship.shieldMax):'')+(!moving&&!ship.future?.length?btn('berth:'+k,'Change berth'):'')+flightInfo(ship,k)+((ship.flight||ship.rest)?btn('follow:'+k,viewer.following===k?'Stop following':'Follow'):'')+(moving&&ship.flight?btn('endTrip:'+k,'End trip'):'')+
   (ship.flight||ship.undoTrip||ship.future?.length||ship.from!==ship.to?btn('undoTrip:'+k,'Undo trip'):'')+kv('Location',moving?place(ship.from)+' → '+place(ship.to):place(currentSystem(ship,c.now,c)))+kv('Status',moving?duration(ship.end-c.now)+' left':ship.rest?.p?'Coasting':'Docked')+btn('locate:'+k,'Locate in atlas','focus')+(ship.future?.length?kv('Scheduled departure',stamp(ship.future[0].start))+(!moving&&ship.future[0].flight?btn('thrust:'+k,'Adjust booked Gs'):''):'')+btn(k==='ship'?'route':'route:'+k,moving||ship.future?.length?'Schedule onward trip':'Schedule trip','ship')+btn(k==='ship'?'renameShip':'vessel:'+k,'Edit ship')+(ship.via&&gate(ship.via)?row('see:'+ship.via,gate(ship.via).name,'Transit gate'):'')+btn('fleet','Manage fleet')+(ship===featured()?kv('Dashboard','Party vessel'):'')+btn('manageCrew:'+k,'Manage crew')+manage.travelHistory(ship)+kv('Owner',ship.owner||'Unassigned')+kv('Cargo',ship.cargo||'None')+kv('Default thrust',(ship.g??.3)+' G')+kv('Crew',c.people.filter(p=>p.at===k&&p.crew).length)+'<hr><div class="eyebrow">Aboard</div>'+c.people.filter(p=>p.at===k).map(p=>row('see:'+p.id,p.name,p.crew?'Crew':'Passenger')).join('')+btn('person','Add character','plus')
 }else if(p){
  title=p.name;html=btn('relocate:'+k,'Move character')+(p.partyId?btn('partyLinks','Linked Companion sheet'):'')+kv('Character',p.characterType||p.role)+kv('Role',p.role)+manage.movement(p)+(vessel(p.at)?kv('Aboard as',p.crew?'Crew':'Passenger'):'')+kv('Class',p.job)+kv('Health',p.hp+' / '+p.max)+kv('Location',place(p.at))+btn('person:'+k,'Edit character')+(p.at?btn('see:'+p.at,'Inspect location'):'')
 }else if(m||session){
  title=(m||session).name;html=journal.inspector(m,session)
 }else if(e){
  title=e.name;html=(e.links||[]).map(key=>row('see:'+key,catalogue(c).get(key)?.name,'Linked record')).join('')+kv('Date',stamp(e.time))+kv('Category',(e.category||'Event')+(e.annual?' · Annual':''))+kv('Priority',e.interrupt?'Interrupt':'Notice')+'<p>'+esc(e.detail)+'</p>'+(e.time>c.now?btn('advance:'+(e.time-c.now),'Advance to event','fast'):'')+(k==='arrival'?btn('ship','Inspect vessel'):btn('event:'+k,'Edit event'))
 }else return
 const record=catalogue(c).get(k)
 if(vessel(k)){
  const docked=fleet(c).filter(s=>s.end<=c.now&&(s.rest?.at||s.flight?.destination)===k)
  if(docked.length)html+=group('Berthed ships',docked.map(s=>row('see:'+shipKey(s),s.name,'Docked',icon('ship'))))
 }
 if(record?.group)html+=row('see:'+record.group,manage.group(record.group)?.name,'Organization')
 if(record?.hidden!=null&&!s)html+=kv('Visibility',record.hidden?'GM only':'Public')
 if(s||locationBy(k)){
  const children=c.locations.filter(l=>l.parent===k)
  const listed=l=>row('see:'+l.id,l.name,l.surfaceKind||l.kind)
  html+=group(s?'Orbiting bodies':'Moons and satellites',children.filter(l=>l.orbit).map(listed))+group('Surface locations',children.filter(l=>!l.orbit).map(listed))+btn('location:'+k,'Add location','plus')
  const loc=locationBy(k)
  if(loc?.population!=null)html+=kv('Population',loc.population.toLocaleString())
  if(loc?.radiusKm>0){
   const mass=loc.orbit?.mass,radius=loc.radiusKm/6371
   html+=kv('Radius',displayNumber(loc.radiusKm)+' km')
   if(mass>0)html+=kv('Surface gravity',displayNumber(mass/radius**2)+' g')+kv('Mean density',displayNumber(5.514*mass/radius**3)+' g/cm³')
  }
  if(loc?.description)html+=kv('Classification',loc.description)
  if(loc?.formation)html+=kv('Formation',loc.formation)
  if(loc?.surfaceKind)html+=kv('Site',loc.surfaceKind)
  if(loc?.planetProfile?.ecology){
   const {stage,food,compatibility,soil}=loc.planetProfile.ecology
   html+=kv('Life',stage)+(compatibility!=null?kv('Biocompatibility',compatibility+'%'):'')+(food?kv('Nutrients',food):'')+(soil!=null?kv('Soil for Earth crops',soil+'%'):'')
  }
 }
 if(record&&!c.events.includes(record))html+=group('Related events',c.events.filter(e=>e.links?.includes(k)).map(e=>row('see:'+e.id,e.name,stamp(e.time))))
 if(record)html+=journal.related(k)
 if(vault&&Object.hasOwn(vault.paths,k))html+=openLink(vault.paths[k])
 if(vault&&!s&&!msg&&!session&&k!=='arrival')html+=btn('note:'+k,'Markdown notes','note')
 if(!['arrival','ship'].includes(k))html+=btn('remove:'+k,'Remove record')
 selected=k;aside.hidden=false;$('reopen').hidden=true
 const panel=ticking||preserve?document.createElement('div'):$('inspect')
 panel.innerHTML='<div class="spread head"><span class="eyebrow">Inspector</span><button data-do="hide" title="Close">'+icon('close')+'</button></div><div class="block"><h2>'+esc(title)+'</h2>'+html+'</div>'
 layoutInspector(panel)
 if(ticking||preserve)patchPanel($('inspect'),panel)
 else $('inspect').scrollTop=0;
 map.update(c,s?c.systems.indexOf(s):k)
}
const options=()=>c.systems.map(s=>[s.id,s.name])
function survey(mode,key,file){
 const existing=mode==='system'?key:mode==='planet'||mode==='surface'?hostStar(key).id:null
 const original=existing?workshopData(c,sys(existing)):null
 surveyActive=true
 openWorkshop({mode,key,original,file,notify,close:()=>{surveyActive=false},done:payload=>{
  const {system,bodies}=payload
  if(existing){
   change(n=>integrate(n,payload,{existing,original}))
   inspect(mode==='system'?existing:key)
   notify('Survey applied · Save to publish')
   return
  }
  form(file?'Import player system':'Place generated system',input('System name','name',system.name)+kv('Star',system.spectral+' · '+system.m+' M☉')+kv('Residents',system.population.toLocaleString())+
   kv('Surveyed planets',bodies.filter(b=>b.planetProfile).length)+kv('Unpaired gates',bodies.filter(b=>b.type==='Gate').length)+
   group('Review objects',bodies.map(b=>kv(b.name,b.surfaceKind||b.description||b.type)))+
   check('Create linked Obsidian notes for all objects','notes',!!file)+check('GM only','hidden',false)+
   '<small>Select a position on the physical Atlas. The system and its locations will be added as a single edit.</small>','Choose position',v=>{
    const name=v.name.trim()
    if(!name||c.systems.some(s=>s.name.toLowerCase()===name.toLowerCase()))throw Error('Choose a unique name.')
    show(true);map.mode(false)
    map.place((x,y)=>{
     try{
      let sid
      change(n=>{sid=integrate(n,payload,{notes:!!v.notes,hidden:!!v.hidden,x,y,name})})
      inspect(sid)
      notify(name+' added · Save to publish')
     }catch(error){fail(error)}
    },'Click to place '+name+' · Cancel ×')
   })
 }})
}
function generatorMenu(){
 dialog('Survey tools',btn('generate','System generator','plus')+btn('playerSystem','Import player system')+'<input id="playerSystem" type="file" hidden accept=".json"><p>Select a star to revise it, or select a planet to open its generator and surface atlas.</p><a class="btn" href="/studio-download" download>Download player System Studio</a>')
 $('playerSystem').onchange=async e=>{
  try{
   const file=e.target.files[0]
   if(!file)return
   if(file.size>5000000)throw Error('Choose a System Studio export under 5 MB.')
   const raw=JSON.parse(await file.text())
   modal.close();survey('import',null,raw)
  }catch(error){fail(error)}
 }
}
function edit(kind,key,x=0,y=0,eventDate){
 const list={person:'people',system:'systems',event:'events'}[kind]
 const o=c[list].find(v=>v.id===key)||{id:uuid()}
 const linked=new Set(o.links||[])
 let fields=input('Name','name',o.name)
 if(kind==='system')fields+=select('Spectral class','type',[...'OBAFGKM'].map(t=>[t,t]),o.type||'G')+'<div class="flex">'+input('X · ly','x',o.x??x,'number','required step="any"')+input('Y · ly','y',o.y??y,'number','required step="any"')+'</div>'+systemProperties(o)+select('Departure control','staffed',[['auto','Automatic by population'],['station','Staffed station'],['satellite','Automated satellite']],o.staffed||'auto')
 if(kind==='person')fields+=select('Character type','characterType',[['PC','Player character'],['NPC','Non-player character']],o.characterType||(o.role==='NPC'?'NPC':'PC'))+
  input('Role','role',o.role,'text','maxlength="120"')+input('Class','job',o.job,'text','maxlength="120"')+'<div class="flex">'+input('Current HP','hp',o.hp??10,'number')+input('Maximum','max',o.max??10,'number')+'</div>'+
  select('Location','at',[['-','Unassigned'],...manage.choices(false).map(([k,name,detail])=>[k,name+' · '+detail])],o.at!==undefined?(o.at||'-'):vessel(selected)?selected:featured()?shipKey(featured()):'-')+check('Crew member when aboard','crew',o.crew)
 if(kind==='event')fields+=input('Campaign time','date',iso(o.time??eventDate??c.now+60),'datetime-local','required')+
  '<div class="actions"><button type="button" class="btn" id="pickEventDate">Choose date & time</button><button type="button" class="btn" id="nowEvent">Now</button></div><div id="eventCalendar" hidden></div>'+
  select('Category','category',['Event','Birthday','Holiday','Reminder'].map(n=>[n,n]),o.category||'Event')+check('Repeat annually','annual',o.annual)+
  '<label>Details<textarea name="detail" maxlength="20000">'+esc(o.detail)+'</textarea></label><div id="linkedObjects"></div>'+check('Pause time here','interrupt',o.interrupt??true)
 fields+=manage.groupField(o)+check('GM only','hidden',o.hidden??kind==='event')+manage.noteFields(o,kind!=='system'||!!vault?.paths?.[o.id])
 form((key?'Edit ':'New ')+kind,fields,'Apply',v=>{
  const item={...o,...v,id:o.id,name:v.name.trim()}
  Object.assign(item,manage.assignment(v))
  if(kind==='system')Object.assign(item,{x:+v.x,y:+v.y,mass:v.mass===''?null:+v.mass,population:v.population===''?null:+v.population,authority:v.authority.trim()})
  if(kind==='person'){
   Object.assign(item,{hp:+v.hp,max:+v.max,at:o.at||'',crew:!!o.crew})
   const at=v.at==='-'?'':v.at
   move(item,at,c.now,!!v.crew&&!!vessel(at))
  }
  if(kind==='event'){
   item.links=[...linked];item.annual=!!v.annual;item.time=(Date.parse(v.date+'Z')-epoch)/60000;delete item.date;item.interrupt=!!v.interrupt
  }
  change(n=>{if(key)n[list][c[list].indexOf(o)]=item;else n[list].push(item)})
  inspect(item.id)
 })
 if(kind==='event'){
  manage.tags($('linkedObjects'),linked)
  const f=modal.querySelector('form').elements
  f.category.onchange=()=>f.annual.checked=['Birthday','Holiday'].includes(f.category.value)
  $('nowEvent').onclick=()=>{f.date.value=iso(c.now);$('eventCalendar').hidden=true}
  $('pickEventDate').onclick=()=>{
   const host=$('eventCalendar')
   host.hidden=!host.hidden
   if(!host.hidden)dateGrid(host,f.date,c)
  }
  f.date.addEventListener('focus',()=>{if(!f.date.value)f.date.value=iso(c.now)})
  f.date.addEventListener('pointerdown',()=>{if(!f.date.value)f.date.value=iso(c.now)})
 }
}
function gates(k){
 const linked=destinations(k)
 form('Gate links · '+esc(place(k)),input('Find system','filter','','search','placeholder="Search by name"')+c.systems.filter(s=>s.id!==k).map(s=>check(esc(s.name),'link'+s.id,linked.includes(s))).join('')||empty('Place another system first.'),'Apply links',v=>{
  change(n=>{
   n.edges=n.edges.filter(e=>!e.includes(k)||v['link'+e.find(id=>id!==k)])
   n.gates=(n.gates||[]).filter(g=>n.edges.some(e=>pair(...e)===pair(g.source,g.target)))
   for(const s of c.systems)if(v['link'+s.id]&&!linked.includes(s)){
    n.edges.push([k,s.id]);n.gates.push(defaultGate(k,s.id))
   }
  })
 })
 modal.querySelector('input[type=search]').oninput=e=>{
  for(const box of modal.querySelectorAll('input[type=checkbox]'))box.parentElement.hidden=!box.parentElement.textContent.toLowerCase().includes(e.target.value.toLowerCase())
 }
}
function shipEditor(){return fleetEditor('ship')}
function fleetPanel(){
 deck.reset()
 const list=fleet(c)
 tab('fleet','Fleet','<div class="actions">'+btn('vessel','Add ship','plus')+(list.length?btn('chooseVessel','Choose party vessel'):'')+(!c.ship&&!c.flagship?btn('ship','Create party vessel'):'')+btn('groups','Groups & holdings')+'</div>'+
 list.map(v=>'<div class="fleetLine">'+row('see:'+shipKey(v),v.name,(v===featured()?'Party · ':'')+(v.end>c.now?'To '+place(v.to)+' · '+duration(v.end-c.now):(v.rest?.p?'Coasting · ':'')+place(v.rest?.at||v.flight?.destination||currentSystem(v,c.now,c)))+' · '+(v.g??.3)+' G'+(v.shipAccess?' · Shared':''),icon('ship'))+btn('deckOpen:'+shipKey(v),'Ship dashboard')+'</div>').join(''))
}
function fleetEditor(k){
 if(!c.systems.length)return notify('Add a star system first.')
 const old=vessel(k)
 const fields=input('Ship name','name',old?.name)+(!old?select('Starting system','to',options()):'')+
  (!old||!old.flight&&!old.future?.length&&!old.past?.length&&old.from===old.to&&!old.rest?.p?'<div id="berthPick"></div>':'')+
  input('Default acceleration · G','g',old?.g??.3,'number','required min="0.001" max="10" step="any"')+
  check('Pin to Atlas','pinned',old?.pinned)+input('Atlas marker','pinColor',old?.pinColor||'#ff9455','color','')+
  input('Owner','owner',old?.owner,'text','maxlength="120"')+'<label>Cargo<textarea name="cargo" maxlength="5000">'+esc(old?.cargo)+'</textarea></label>'+
  manage.groupField(old)+check('GM only','hidden',old?.hidden??true)+manage.noteFields(old)
 form(old?'Edit ship':k==='ship'?'Party vessel':'New ship',fields,'Apply',v=>{
  const id=k||uuid()
  change(n=>{
   const ship=old?aboard(n,id):{from:v.to,to:v.to,start:n.now,end:n.now}
   Object.assign(ship,{name:v.name.trim(),owner:v.owner.trim(),cargo:v.cargo,pinned:!!v.pinned,pinColor:v.pinColor,g:+v.g,...manage.assignment(v)})
   if(v.berth){if(v.berth==='-')delete ship.rest;else ship.rest={at:v.berth}}
   if(!old){
    if(k==='ship'){n.ship=ship;delete n.flagship}
    else (n.fleet??=[]).push({id,...ship})
   }
  })
  inspect(id)
 })
 const f=modal.querySelector('form').elements
 function berths(){
  if(!$('berthPick'))return
  const star=f.to?.value||old.to
  $('berthPick').innerHTML=select('Starting berth','berth',[['-','Choose on departure'],...dockable(star,k).map(o=>[o.id,o.name+' · '+o.kind])],old?.rest?.at||'-')
  searchSelect(f.berth)
 }
 if(f.to)f.to.oninput=berths
 berths()
}
function dockable(star,exclude){
 const ids=new Set([star])
 const list=scene(c,sys(star)).slice(1).filter(l=>l.kind!=='Asteroid belt')
 for(const l of list)ids.add(l.id)
 for(let i=0;i<12;i++){
  const sites=c.locations.filter(l=>!l.orbit&&['Surface','District','Site'].includes(l.kind)&&ids.has(l.parent)&&!ids.has(l.id))
  if(!sites.length)break
  for(const site of sites){list.push(site);ids.add(site.id)}
 }
 for(const s of fleet(c))if(shipKey(s)!==exclude&&currentSystem(s,c.now,c)===star)
  list.push({id:shipKey(s),name:s.name,kind:'Ship'})
 return list
}
const gInput=g=>input('Requested acceleration · G','thrust',g,'number','min="0.001" max="10" step="any" required')
const gText=g=>Number(g.toPrecision(4))+' G'
function voyageSummary(f){
 const end=f.legs.at(-1).end
 return kv('Remaining',duration(end-c.now))+kv('Arrival',stamp(end))+
 f.legs.filter(l=>l.end>=c.now).map(l=>{
  const label=l.gate?gate(l.gate)?.name||'Gate':place(l.to)
  const braking=l.burns?.at(-1)
  const g=braking?Math.hypot(...braking.a)/gravity:0
  return '<div class="leg"><b>'+esc(label)+'</b><small>'+esc(place(l.system))+' · '+(l.hold?'Hold · '+duration(l.wait):l.gate?'Gate transit · '+duration(l.wait):(braking.start<=c.now?'Braking now':'Brake at '+stamp(Math.round(braking.start)))+' · '+gText(g)+(g>f.g+1e-6?' · override':''))+'</small><small>'+stamp(l.end)+'</small></div>'
 }).join('')
}
function flightInfo(ship,key){
 const f=ship.flight
 if(ship.rest)return kv(ship.rest.p?'Coasting in':'Berthed at',place(ship.rest.at||ship.to))+kv('System-frame speed',displayNumber(speed(shipState(c,ship).v))+' km/s')+btn('track:'+key,'View in system','focus')
 if(!f)return ship.end>c.now?'<small>Legacy timed trip · Acceleration controls become available on the next departure.</small>':''
 const state=shipState(c,ship),leg=state.leg
 const name=leg?.hold?'Holding':leg?.gate?'Waiting at gate':!leg?'Docked':state.braking?'Braking':'Accelerating'
 const brake=leg?.burns?.find(b=>b.braking&&b.start>c.now)
 const next=leg?Math.ceil(brake?.start??leg.end)-c.now:0
 const override=state.g>f.g+1e-6
 return kv('System',place(currentSystem(ship,c.now,c)))+kv(leg?'Approaching':'Docked at',place(leg?.to||f.destination))+
 kv('System-frame speed',displayNumber(speed(state.v))+' km/s')+
 (leg?kv('Requested',gText(f.g))+kv(name+(override?' · safety override':''),gText(state.g))+btn('thrust:'+key,'Adjust Gs')+btn('advance:'+next,'Advance to '+(brake?'braking':leg.hold?'departure':leg.gate?'gate transit':'arrival')+' · '+duration(next))+'<details><summary>Itinerary</summary>'+voyageSummary(f)+'</details>':'')+
 btn('track:'+key,'View in system','focus')
}
function adjust(key){
 const ship=vessel(key),active=ship?.flight&&ship.end>c.now
 const first=active?ship.flight:ship.future?.[0]?.flight
 if(!first)return
 const count=(ship.future?.length||0)-(active?0:1)
 form('Adjust acceleration · '+esc(ship.name),gInput(first.g)+check('Use as the ship default','remember',false)+
  (count>0?check('Recalculate later bookings with this G setting and keep layover durations','onward',true):'')+
  '<small>Braking can exceed the requested thrust. The preview includes the revised departure and arrival of each affected trip.</small><div id="tripPreview"></div>','Apply acceleration',v=>{
   change(n=>{
    const obj=aboard(n,key),next=reviseThrust(n,obj,+v.thrust,!!v.onward)
    if(v.remember)next.g=+v.thrust
    if(key==='ship')n.ship=next
    else n.fleet[n.fleet.indexOf(obj)]=next
   })
   inspect(key)
  })
 const formEl=modal.querySelector('form'),fields=formEl.elements
 formEl.classList.add('course')
 formEl.oninput=()=>{
  try{
   const next=reviseThrust(c,ship,+fields.thrust.value,!!fields.onward?.checked)
   $('tripPreview').innerHTML=(active?voyageSummary(next.flight):'')+(next.future||[]).map(v=>kv(place(v.flight?.destination||v.to),stamp(v.start)+' → '+stamp(v.end))).join('')
  }catch(e){$('tripPreview').textContent=e.message}
 }
 formEl.oninput()
}
function route(k='ship'){
 const actual=vessel(k),booked=actual.future?.at(-1)
 const ship=booked?{...booked,name:actual.name,g:actual.g}:actual,from=currentSystem(ship,Math.max(c.now,ship.end),c)
 let {paths,graph}=routes(c,from)
 const dock=ship.flight?.destination||ship.rest?.at
 const origins=ship.rest?.p?[[from,'Current coasting position']]:dock?[[dock,place(dock)]]:[[from,'Parking orbit · 1 AU'],...dockable(from,k).filter(o=>o.kind!=="Ship").map(l=>[l.id,l.name])]
 const systems=c.systems.filter(s=>paths.has(s.id)).sort((a,b)=>paths.get(a.id).length-paths.get(b.id).length)
 const via=[]
 form('Plot course · '+esc(ship.name),(booked?'<p>Next available · '+stamp(booked.end)+'</p>':'')+select('Depart from · '+esc(place(from)),'origin',origins)+
 input('Find destination system','filter','','search','placeholder="Search reachable stars"')+
 select('Destination system','system',systems.map(s=>[s.id,s.name+' · '+(s.id===from?'Local':paths.get(s.id).length+' jumps')]))+
 '<div id="lanes"></div><div id="land"></div>'+gInput(ship.g??.3)+
 '<details id="routeOptions"><summary>Stops, traffic & departure</summary>'+
 select('Preference','policy',[['manual','Fewest jumps · choose lanes'],['fast','Earliest estimated arrival'],['few','Fewest jumps · optimize approaches']],'manual')+
 select('Traffic','traffic',[['normal','Routine'],['peak','Busy queues'],['inspection','Busy + inspections at staffed gates']],'normal')+
 '<div class="flex">'+input('Depart after · hours','delay',0,'number','required min="0" max="100000" step="any"')+input('At each stop · hours','dwell',0,'number','required min="0" max="100000" step="any"')+'</div>'+
 '<small>Stops are visited in order before the final destination. Adding a stop selects automatic routing.</small><div id="viaList"></div><div id="viaSearch"></div></details>'+
 '<div id="convoy"></div><div id="tripPreview"></div>',
 'Start trip',v=>{
  const flight=calculate()
  const ids=[k,...eligible(flight).filter(o=>v['invite'+shipKey(o)]).map(shipKey)]
  change(n=>{for(const id of ids)assignTrip(n,aboard(n,id),flight)})
  inspect(k)
 })
 const formEl=modal.querySelector('form'),fields=formEl.elements
 formEl.classList.add('course')
 function eligible(flight){
  if(ship.rest?.p)return []
  return fleet(c).filter(s=>s!==actual&&shipKey(s)!==flight.destination&&!s.future?.length&&!s.rest?.p&&s.end<=flight.legs[0].start&&(s.g??.3)>=flight.g&&
   (s.flight?.destination||s.rest?.at||s.to)===flight.origin)
 }
 function selectedPath(){
  return paths.get(fields.system.value).map((hop,i)=>graph.get(hop.system).find(h=>h.gate===fields['lane'+i].value))
 }
 function calculate(){
  if(!fields.system.value||!fields.destination?.value)throw Error('Choose a mapped destination.')
  const delay=Math.round(+fields.delay.value*60)+Math.max(0,ship.end-c.now),dwell=Math.round(+fields.dwell.value*60)
  const profile=fields.traffic.value,origin=fields.origin.value,g=+fields.thrust.value
  if(fields.policy.value!=='manual'||via.length){
   const dest=fields.destination.value==='arrival'?fields.system.value:fields.destination.value
   return autoPlan(c,origin,[...via,dest],g,{delay,dwell,profile,preference:fields.policy.value==='fast'?'fast':'few',rest:ship.rest})
  }
  const path=selectedPath(),destination=fields.destination.value==='arrival'?path.at(-1).exit:fields.destination.value
  return plan({...c,now:c.now+delay},origin,path,destination,g,ship.rest)
 }
 function refresh(){
  const submit=formEl.querySelector('.primary')
  $('lanes').hidden=!!via.length||fields.policy.value!=='manual'
  try{
   const flight=calculate(),friends=eligible(flight)
   $('tripPreview').innerHTML=kv('Departure',stamp(flight.legs[0].start))+voyageSummary(flight)
   $('convoy').innerHTML=friends.length?'<h3>Travel together</h3>'+friends.map(s=>check(esc(s.name),'invite'+shipKey(s),fields['invite'+shipKey(s)]?.checked)).join(''):''
   submit.disabled=false
  }catch(e){$('tripPreview').textContent=e.message;submit.disabled=true}
 }
 function showLanes(path){
  const previous=[...$('lanes').querySelectorAll('select')].map(s=>s.value)
  $('lanes').innerHTML=path.map((hop,i)=>select(esc(place(hop.system)+' → '+place(hop.next)),'lane'+i,
   graph.get(hop.system).filter(h=>h.next===hop.next).map(h=>[h.gate,gate(h.gate).name+' · '+h.wait+' min']),previous[i])).join('')
 }
 function chooseSystem(keepDestination=false){
  const to=fields.system.value,path=paths.get(to)||[]
  const prior=keepDestination&&fields.destination?.value
  showLanes(path)
  const options=to?dockable(to,k).filter(b=>via.length||b.id!==fields.origin.value).map(b=>[b.id,b.name+' · '+b.kind]):[]
  if(path.length||via.length)options.unshift(['arrival','Stop at arrival gate'])
  $('land').innerHTML=select('Dock at','destination',options,prior)
  searchSelect(fields.destination)
  refresh()
 }
 function stops(){
  $('viaList').innerHTML=via.map((id,i)=>'<div class="spread">'+(i+1)+' · '+esc(place(id))+'<button type="button" class="btn" data-index="'+i+'">Remove</button></div>').join('')
  if(via.length&&fields.policy.value==='manual')fields.policy.value='few'
  fields.policy.querySelector('option[value=manual]').disabled=!!via.length
  chooseSystem(true)
 }
 $('viaList').onclick=e=>{if(e.target.dataset.index!=null){via.splice(+e.target.dataset.index,1);stops()}}
 lookup($('viaSearch'),manage.choices(false).filter(([id])=>!vessel(id)),id=>{via.push(id);stops()},'Add intermediate stop…')
 formEl.oninput=e=>{
  if(e.target===fields.filter){
   const q=fields.filter.value.trim().toLowerCase()
   const list=systems.filter(s=>s.name.toLowerCase().includes(q))
   fields.system.replaceChildren(...list.map(s=>new Option(s.name+' · '+paths.get(s.id).length+' jumps',s.id)))
   chooseSystem()
  }else if(e.target===fields.traffic){
   ;({paths,graph}=routes(c,from,fields.traffic.value))
   showLanes(paths.get(fields.system.value)||[])
   refresh()
  }else if(e.target===fields.system||e.target===fields.origin)chooseSystem()
  else if(e.target.name&&!e.target.name.startsWith('invite'))refresh()
 }
 chooseSystem()
}
let ticking=null
function clockUI(){
 const play=$('runClock')
 play.textContent=ticking?'Ⅱ':'▶'
 play.title=ticking?'Pause clock':'Run clock'
 play.setAttribute('aria-label',play.title)
 play.setAttribute('aria-pressed',String(!!ticking))
}
function pauseClock(){
 if(!ticking)return
 clearInterval(ticking.timer);ticking=null;clockUI();if(dirty)onEdit()
}
let pressing=false
document.addEventListener('pointerdown',()=>pressing=true,true)
for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,()=>pressing=false,true)
function tick(){
 if(pressing)return
 if(!ticking)return
 if(document.hidden||modal.open||busy)return pauseClock()
 const t=performance.now()
 ticking.fraction+=(t-ticking.last)*ticking.rate/1000
 ticking.last=t
 const delta=Math.min(1e9-c.now,Math.floor(ticking.fraction))
 if(!delta)return
 ticking.fraction-=delta
 const step=preview(c,delta)
 if(!ticking.started){
  undo.push(c);if(undo.length>60)undo.shift()
  redo=[];ticking.started=true
 }
 c=setClock(c,step.end);dirty=true;onEdit()
 const details=[...$('inspect').querySelectorAll('details')].map(node=>node.open)
 const scroll=$('inspect').scrollTop
 render()
 $('inspect').querySelectorAll('details').forEach((node,i)=>node.open=!!details[i])
 $('inspect').scrollTop=scroll
 const stop=step.events.filter(e=>e.interrupt)
 if(stop.length){
  pauseClock()
  dialog('Time paused · '+stamp(c.now),stop.map(e=>'<h3>'+esc(e.name)+'</h3><p>'+esc(e.detail)+'</p>').join('')+btn('dismiss','Stay here')+btn('run','Resume clock'))
 }else if(step.events.length)notify(step.events.map(e=>e.name).join(' · '))
 if(c.now>=1e9)pauseClock()
}
function toggleClock(){
 if(ticking)return pauseClock()
 if(c.now>=1e9)return notify('End of supported calendar.')
 ticking={rate:+$('rate').value,last:performance.now(),fraction:0,started:false,timer:setInterval(tick,160)}
 clockUI()
}
$('rate').onchange=()=>{
 if(ticking){tick();if(ticking)ticking.rate=+$('rate').value}
 localStorage.setItem('clockRate',$('rate').value)
}
const storedRate=localStorage.getItem('clockRate')
if([...$('rate').options].some(o=>o.value===storedRate))$('rate').value=storedRate
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseClock()})
function jump(t){
 if(t>c.now)return advance(t-c.now)
 if(t===c.now)return modal.close()
 if(!confirm('Move back to '+stamp(t)+'? Ship and character positions follow the clock. Other edits remain.'))return
 change(n=>Object.assign(n,setClock(n,t)));modal.close()
}
function timeTools(){
 const presets=sign=>[30,60,240,1440].map((n,i)=>btn('advance:'+sign*n,(sign<0?'−':'+')+['30m','1h','4h','1d'][i])).join('')
 form('Campaign time','<div class="timeTools"><div class="timeActions">'+btn('calendar','Campaign calendar','clock')+btn('run','Run clock')+btn('message','Send message')+
  '</div><div class="timeNow"><span class="eyebrow">Current campaign time</span><strong>'+stamp(c.now)+'</strong></div>'+
  '<div class="timeSteps"><span>Advance</span>'+presets(1)+'<span>Rewind</span>'+presets(-1)+'</div>'+
  '<div class="timeCustom">'+input('Custom interval','minutes',120,'number','required step="1"')+
  select('Unit','intervalUnit',[['1','Minutes'],['60','Hours'],['1440','Days'],['10080','Weeks']],'1')+
  '</div><small>Use a negative number to rewind. Ship and character positions follow the clock. Other edits remain.</small></div>','Preview',v=>advance(Number(v.minutes)*Number(v.intervalUnit)))
}
function advance(delta){
 const plan=preview(c,delta)
 if(delta<0)return dialog('Rewind time','<p>'+stamp(c.now)+' → '+stamp(plan.end)+'</p><p>Return ships and characters to their recorded positions. Other edits remain in place. Events can interrupt again when time moves forward.</p>'+btn('confirm:'+delta,'Rewind '+duration(-delta),'clock'))
 dialog(plan.remaining?'Interrupt ahead':'Advance time','<p>'+stamp(c.now)+' → '+stamp(plan.end)+'</p>'+plan.events.map(e=>kv(e.name,e.interrupt?'Interrupt':'Notice')).join('')+(plan.remaining?'<p>'+duration(plan.remaining)+' will remain.</p>':'')+btn('confirm:'+delta,'Advance '+duration(plan.end-c.now),'fast'))
}
function confirmAdvance(delta){
 const plan=preview(c,delta)
 change(n=>Object.assign(n,setClock(n,plan.end)))
 const stop=plan.events.filter(e=>e.interrupt)
 if(stop.length)dialog('Time paused · '+stamp(c.now),stop.map(e=>'<h3>'+esc(e.name)+'</h3><p>'+esc(e.detail)+'</p>').join('')+btn('dismiss','Stay here')+(plan.remaining?btn('advance:'+plan.remaining,'Resume '+duration(plan.remaining)):''))
}
function closeSearch(){
 $('results').hidden=true;$('query').value='';$('query').blur()
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#search')&&!$('results').hidden)closeSearch()})
$('search').onclick=e=>{if(!e.target.closest('#results'))$('query').focus()}
$('query').onfocus=()=>{if(c&&$('results').hidden)search()}
function search(starsOnly=false){
 if(starsOnly)dialog(starsOnly?'Enter system':'Search campaign','<input autocomplete="off" id="starQuery" placeholder="'+(starsOnly?'Find a star system':'Systems, locations, people, ships, events')+'"><div id="starResults"></div>')
 const items=starsOnly?c.systems.map(s=>[s,s.type+' star']):[...(c.sectors||[]).map(o=>[o,'Sector']),...(c.gates||[]).map(o=>[o,'Gate']),...(c.locations||[]).map(o=>[o,o.kind+' · '+place(o.parent)]),...c.systems.map(s=>[s,s.type+' star']),...c.people.map(p=>[p,'Character · '+place(p.at)]),...c.missions.map(m=>[m,'Mission']),...timeline(c).filter(e=>!e.session&&!e.deadline).map(e=>[e,stamp(e.time)])]
 if(!starsOnly)items.push(...(c.groups||[]).map(o=>[o,'Organization']),...(c.fleet||[]).map(s=>[s,'Ship']),...(c.sessions||[]).map(s=>[s,'Session · '+s.status]),...(c.sessionNotes||[]).map(p=>[p,'Session note · '+c.sessions.find(s=>s.id===p.session)?.name]))
 if(!starsOnly&&c.ship)items.unshift([{...c.ship,id:'ship'},'Ship'])
 const query=$(starsOnly?'starQuery':'query'),results=$(starsOnly?'starResults':'results')
 results.hidden=false
 let index=0
 query.oninput=()=>{
  const q=query.value.trim().toLowerCase()
  const rank=([o])=>{
   const name=o.name.toLowerCase()
   return name===q?0:name.startsWith(q)?1:name.includes(q)?2:3
  }
  const matches=items.filter(([o,t])=>(o.name+' '+t).toLowerCase().includes(q))
  matches.sort((a,b)=>rank(a)-rank(b)||Number(!sys(a[0].id))-Number(!sys(b[0].id)))
  index=0;results.innerHTML=matches.slice(0,100).map(([o,t])=>row((starsOnly?'enter:':'see:')+o.id,o.name,t)).join('')||empty('No matches')
 }
 query.onkeydown=e=>{
  const rows=results.querySelectorAll('button')
  if(e.key==='Escape'&&!starsOnly){e.stopPropagation();closeSearch()}
  if(e.key==='Enter'){e.preventDefault();rows[index]?.click()}
  if(rows.length&&['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault()
   index=Math.max(0,Math.min(rows.length-1,index+(e.key==='ArrowDown'?1:-1)))
   rows.forEach((el,i)=>el.classList.toggle('active',index===i));rows[index].scrollIntoView({block:'nearest'})
  }
 }
 query.oninput();query.focus()
}
const ruler=()=>document.querySelector('.measuring canvas')?.ruler
const journalDraft=()=>modal.open&&!!modal.querySelector('form[data-unsaved=true]')
async function act(raw){
 const [a,k,t]=raw.split(':')
 if(!['run','home','atlas','see','hide','show','center','locate','track','follow','hz','minor','flat','tilt','plane','labels','fit','plus','minus','physical','network','layers','primaryStar','enter'].includes(a))pauseClock()
 if(ruler()&&!['plus','minus','tilt','flat','plane','labels','fit'].includes(a)){
  ruler().close()
  if(a==='measure')return
 }
 if(viewer.picking&& !['plus','minus','tilt','flat','plane','labels','fit'].includes(a)){
  viewer.cancel()
  if(a==='cancelBody')return
 }
 if(viewer.placing){
  if(['plus','minus'].includes(a))return viewer.action(a)
  if(a!=='cancelBody'&&!confirm('Cancel placement?'))return
  viewer.cancel()
  if(a==='cancelBody'){if(selected)inspect(selected);return}
 }
 if(map.border.active){if(['plus','minus'].includes(a))return map.action(a);if(a!=='hide'&&!confirm('Discard this unfinished border?'))return;map.border.cancel()}
 if(busy)return
 if(journalDraft()&&!confirm('Discard the unsaved changes in this editor?'))return
 if(a==='browse'){
  const field=modal.querySelector('form').elements[k]
  const {folder}=await api('pickFolder')
  if(folder&&field.isConnected)field.value=folder
  return
 }
 if(noteDraft&&activeTab==='notes'&&!modal.open){
  if(!confirm('Discard unsaved changes to General notes?'))return
  noteDraft=false;await note('session')
 }
 if(noteDraft&&!confirm('Discard unsaved note changes?'))return
 noteDraft=false
 if(a==='dismiss'&&!c)return library()
 if(['new','import','example','open','migrate','attach','copy','shutdown','vaultCopy'].includes(a)&&dirty&&syncMode!=='manual')await writeDraft()
 if(['new','import','example','open','migrate'].includes(a)&&!openChart())return
 if(a==='playerSystem')return $('playerSystem').click()
 if(a==='import')return $('file').click()
 if(modal.open)modal.close()
 if(a!=='layers')$('layers').hidden=true
 if(a!=='build')map.place(null)
 if(a==='more')return dialog('Campaign tools','<div class="actions">'+btn('missions','Missions','flag')+btn('sessions','Sessions','book')+btn('notes','General notes','note')+btn('studio','Generator','target')+btn('vault','Obsidian vault')+btn('library','Campaigns','layers')+btn('time','Advance time','clock')+btn('undo','Undo')+btn('redo','Redo')+btn('about','Help','help')+'</div>')
 if(a==='library')return library()
 if(a==='migrate')return form('Import 2.x vault',btn('browse:source','Choose folder…')+input('Original vault path','source','','text','required')+'<small>Reads the saved Starmap/Starmap.json and existing Markdown. Unsynced edits in a browser must be exported first.</small>','Review import',v=>migrationPreview(null,v.source.trim()))
 if(a==='pauseSync')return syncSettings('paused')
 if(a==='push'||a==='reviewSync'){await checkVault(true);return syncError?vaultPanel():pushReview()}
 if(a==='syncMode')return syncSettings(k)
 if(a==='shutdown'){
  if(dirty&&syncMode==='manual')return dialog('Unsaved campaign', '<p>Save the chart before shutting down. This will also disconnect player displays.</p>'+btn('save','Save campaign')+btn('library','Back'))
  if(!confirm('Stop this Starmap server and disconnect all its tabs? Save any work in other tabs first.'))return
  await api('shutdown')
  clearInterval(pollingTimer);window.onbeforeunload=null;window.onkeydown=null
  document.body.innerHTML='<main style="display:grid;place-items:center;height:100vh"><section><h2>Starmap server stopped</h2><p>You can close this tab. Run the launcher to return.</p></section></main>'
  return
 }
 if(a==='attach'&&openChart())return form('Open a Starmap 3 folder',folderField().replace('Existing Obsidian vault path (optional)','Full path to the campaign folder').split('<small>')[0]+'<small>Choose a folder with Starmap/Index.json. This opens the existing campaign in place.</small>','Open',async v=>switchTo(await api('attach',{external:v.external.trim()})))
 if(a==='open'||a==='example')return switchTo(await api(a,{id:k,vault:true}))
 if(['new','copy','rename'].includes(a))return form(a==='new'?'New campaign':a==='rename'?'Rename campaign':'Save a new copy',input('Campaign name','name',a==='new'?'':c.name+(a==='copy'?' copy':''))+(a==='new'?folderField():''),'Continue',async v=>{
  if(a==='rename')return change(n=>n.name=v.name.trim())
  switchTo(a==='new'?await api('create',{...v,vault:true,external:v.external.trim()}):await api('import',{...v,backup:await api('export',{data:c})}))
 })
 if(!c)return library()
 if(a==='run')return toggleClock()
 if(a==='vault')return vaultPanel()
 if(a==='sync'){await checkVault(true);return incoming?review():vaultPanel()}
 if(a==='review')return review()
 if(a==='vaultCopy')return setupVault()
 if(a==='studio')return generatorMenu()
 if(a==='generate')return survey('system',k)
 if(a==='planet'||a==='surface')return survey(a,k)
 if(a==='chooseStar')return c.systems.length?search(true):dialog('No systems yet','<p>Place the first star on the Atlas, then select Enter system.</p>'+btn('build','Add system','plus'))
 if(a==='enter'){if(k===viewer.root)return viewer.action('fit');return enter(k)}
 if(a==='primaryStar'){viewer.action('fit');return inspect(viewer.root)}
 if(a==='measure'){
  if(innerWidth<=1040){aside.hidden=true;$('reopen').hidden=false}
  return startRuler(c,map,viewer)
 }
 if(a==='addBody')return bodyEditor(viewer.root)
 if(a==='body')return bodyEditor(k)
 if(a==='unmap'){
  if(c.locations.some(l=>l.parent===k&&l.orbit))throw Error('Move or unmap the satellites first.')
  if(!confirm('Remove orbital data for '+place(k)+'? The location, occupants and note will remain.'))return
  change(n=>{delete n.locations.find(l=>l.id===k).orbit})
  return
 }
 if(a==='reposition')return startPlacement(locationBy(k),body=>{
  change(n=>{n.locations.find(l=>l.id===k).orbit=body.orbit});inspect(k)
 },false,locationBy(k).orbit.width?null:k)
 if(a==='orb')return bodyEditor(locationBy(k).parent,k)
 if(viewer.root&&['hz','minor','labels','plane'].includes(a)){
  const key={hz:'habitable',minor:'minorMoons',labels:'bodyNames',plane:'plane'}[a]
  return toggleLayer(key,!(c.layers?.[key]??['labels','plane'].includes(a)))
 }
 if(viewer.root&&['flat','tilt','fit','plus','minus'].includes(a))return viewer.action(a)
 if(viewer.root&&['center','locate','move','pickgate','border','draw'].includes(a)){const was=selected;show(true);if(was)inspect(was)}
 if(a==='location')return locationEditor(k)
 if(a==='editLocation')return locationEditor(locationBy(k).parent,k)
 if(a==='export'){
  const backup=await api('export',{data:c}),link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}))
  link.download=c.name+'.starmap.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);return
 }
 if(a==='previewPlayer'){
  surveyActive=true
  const previous=document.querySelectorAll('body>header,body>nav,body>main,body>aside,body>footer')
  for(const el of previous)el.inert=true
  showPreview(publicMap(c),()=>{surveyActive=false;for(const el of previous)el.inert=false})
  return
 }
 if(a==='playerExport'){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([playerHTML(publicMap(c))],{type:'text/html'}))
  link.download='Starmap Player Atlas.html';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  return
 }
 if(a==='share'){
  const {code}=await api('share')
  const url=location.origin+'/table.html#'+code
  return dialog('Player map','<p>Read-only view on this computer. Use a second screen for the table. Changes appear after saving. Links expire when sharing or the server stops.</p><a class="btn" target="_blank" rel="noopener" href="'+url+'">Open player map ↗</a>')
 }
 if(a==='stop'){await api('stop');return notify('Player map disconnected')}
 if(a==='save')return save()
 if(a==='undo'||a==='redo')return a==='undo'?historyStep(undo,redo):historyStep(redo,undo)
 if(a==='remove'&&gate(k)){
  const g=gate(k)
  return form('Unlink gate',kv('Lane',g.name)+kv('A',place(g.sourcePort))+kv('B',place(g.targetPort))+
   check('Keep both endpoints as unpaired gates','keep',true)+
   '<small>Occupied, manually placed and referenced gates stay in place. Private endpoints remain GM only. Saved Markdown stays on disk.</small>','Unlink',v=>{
    const last=connections(g.source,g.target).length===1
    change(n=>{
     n.gates=n.gates.filter(o=>o.id!==k)
     if(last)n.edges=n.edges.filter(e=>pair(...e)!==pair(g.source,g.target))
    },v.keep?new Set([g.sourcePort,g.targetPort]):undefined)
    selected=null;aside.hidden=true;$('reopen').hidden=false;map.update(c,null)
   })
 }
 if(a==='remove'){
  if(!confirm('Remove this record from the working chart? You can undo before closing. Saved Markdown files stay on disk.'))return
  const deleted=sys(k),leaveSystem=viewer.root===k
  change(n=>{
   if(n.systems.some(s=>s.id===k)){
    if(n.ship&&[n.ship.to,n.ship.from].includes(k)||n.people.some(p=>p.at===k))throw Error('The system is referenced by the ship or a character.')
    n.edges=n.edges.filter(e=>!e.includes(k))
   }
   if(n.gates)n.gates=n.gates.filter(g=>![g.source,g.target,g.id].includes(k))
   for(const key of ['messages','groups','sessions'])if(n[key])n[key]=n[key].filter(x=>x.id!==k)
   if(n.sessionNotes)n.sessionNotes=n.sessionNotes.filter(o=>o.session!==k)
   if(n.flagship===k)delete n.flagship
   for(const s of fleet(n))for(const r of s.posts||[])if(r.person===k)r.person=''
   if(n.fleet)n.fleet=n.fleet.filter(v=>v.id!==k)
   if(n.sectors)n.sectors=n.sectors.filter(z=>z.id!==k)
   for(const list of ['events','systems','people','missions',...(n.locations?['locations']:[])])n[list]=n[list].filter(o=>o.id!==k)
  })
  selected=null;aside.hidden=true;$('reopen').hidden=false;map.update(c,null);if(deleted&&leaveSystem)map.returnTo(deleted.x,deleted.y);return
 }
 if(a==='atlas'&&viewer.root){
  const star=sys(viewer.root);show(true);if(star)map.returnTo(star.x,star.y);return
 }
 if(a==='home'||a==='atlas')return show(a==='atlas')
 if(a==='hide'){aside.hidden=true;$('reopen').hidden=false;map.update(c,null);return}
 if(a==='show')return selected?inspect(selected):search()
 if(a==='center'||a==='locate'){
  if(!atlas)show(true)
  if(a==='locate')inspect(k||'ship')
  if(innerWidth<=1040){aside.hidden=true;$('reopen').hidden=false}
  map.draw()
  if(a==='locate'){
   const ship=vessel(k||'ship')
   if(!map.center(k||'ship'))map.center(c.systems.indexOf(sys(currentSystem(ship,c.now,c))))
  }else map.center(c.systems.indexOf(sys(selected)))
  return
 }
 if(a==='sectors')return sectorList()
 if(a==='swapOutline')return change(n=>{const z=n.sectors.find(z=>z.id===k);[z.previousOutline,z.points]=[z.points,z.previousOutline]})
 if(a==='draw')return beginBorder()
 if(a==='sector')return sectorForm(sector(k),sector(k).points)
 if(a==='border')return beginBorder(sector(k))
 if(a==='move')return moveSystem(k)
 if(a==='port'){
  const g=gate(k)
  return bodyEditor(g[t],null,{name:(g.name+' · '+place(g[t])).slice(0,120),id:k,field:t+'Port'})
 }
 if(a==='editGate'||a==='parallel')return gateEditor(gate(k).source,gate(k).target,a==='parallel'?'new':k)
 if(a==='configure')return gateEditor(k,t)
 if(a==='pickgate')return pickGate(k)
 if(a==='build'){
  if(innerWidth<=1040)act('hide');map.mode(false);map.place((x,y)=>edit('system',null,x,y));return
 }
 if(a==='see'&&c.sessionNotes?.some(o=>o.id===k))return journal.command('sessionPage',k)
 if(a==='see')return inspect(k==='arrival'&&t?t:k)
 if(a==='notes'||a==='note'){
  if(k&&vault&&!vault.paths[k]){
   return form('Link Markdown',manage.noteFields({noteEnabled:true})+'<p>Save the campaign to publish the note. Existing prose stays in place.</p>','Apply',v=>change(n=>{
    const obj=catalogue(n).get(k)
    if(!obj)throw Error('Choose an existing campaign record.')
    Object.assign(obj,{noteEnabled:!!v.noteEnabled,notePath:v.notePath?.trim(),linkExisting:!!v.linkExisting})
   }))
  }
  return note(k||'session')
 }
 if(['companion','partyLinks','partyHost','partyPaste','partyLegacy'].includes(a))return party.command(a)
 if(a==='relocate'){
  const p=c.people.find(v=>v.id===k)
  return form('Move '+esc(p.name),select('New location','at',manage.choices(false).map(([id,name,kind])=>[id,name+' · '+kind]),p.at)+check('Assign as crew if aboard a ship','crew',p.crew),'Move character',v=>{
   change(n=>move(n.people.find(p=>p.id===k),v.at,n.now,!!v.crew&&!!vessel(v.at)))
   inspect(k)
  })
 }
 if(a==='party')return partyPanel()
 if(a==='chooseVessel')return chooseVessel()
 if(a==='groups')return manage.groups()
 if(a==='group')return manage.groupEditor(k)
 if(a==='holdings')return manage.holdings(k)
 if(a==='manageCrew')return manage.manageCrew(k)
 if(a==='message')return manage.compose()
 if(a==='jump')return jump(+k)
 if(a==='ship'||a==='renameShip')return c.ship&&a==='ship'?inspect('ship'):shipEditor()
 if(a.startsWith('deck'))return deck.command(a,k,t)
 if(a==='fleet')return fleetPanel()
 if(a==='vessel')return fleetEditor(k)
 if(a==='berth'){
  const ship=vessel(k),choices=manage.choices(false).filter(([id])=>id!==k)
  return form('Change berth · '+esc(ship.name),select('Move immediately to','at',choices.map(([id,name,hint])=>[id,name+' · '+hint]),ship.rest?.at||ship.flight?.destination||ship.to),'Change berth',v=>{
   const target=vessel(v.at)
   const star=target?currentSystem(target,c.now,c):hostStar(v.at)
   change(n=>reberth(n,aboard(n,k),star.id||star,v.at));inspect(k)
  })
 }
 if(a==='endTrip'||a==='undoTrip'){
  const ship=vessel(k),undoing=a==='undoTrip',leg=ship.flight&&shipState(c,ship).leg
  const origin=ship.undoTrip?.system||ship.from
  const explanation=undoing&&ship.future?.length?'Remove the latest scheduled itinerary?':undoing?'Return to the departure berth or trajectory in '+place(origin)+' at the current campaign time.':leg?.gate?'Stay at the entry gate and cancel all remaining legs.':'Cut thrust and coast from here at the current velocity. All remaining legs will be canceled.'
  if(undoing&&!ship.future?.length){
   const start=ship.undoTrip&&ship.past?.at(-1)?.cut!=null?ship.past.at(-1).start:ship.start
   return form('Undo trip · '+esc(ship.name),'<p>Return to departure in '+esc(place(origin))+'.</p>'+check('Also rewind the campaign clock to '+stamp(start),'rewind',false),'Undo trip',v=>{
    change(n=>{
     if(v.rewind)n.now=start
     finishTrip(n,aboard(n,k),true)
     if(v.rewind)Object.assign(n,setClock(n,start))
    })
    inspect(k)
   })
  }
  if(!confirm(ship.name+' · '+explanation+(!undoing&&ship.future?.length?' This cancels all '+ship.future.length+' onward bookings.':'')))return
  change(n=>finishTrip(n,aboard(n,k),undoing))
  inspect(k);return
 }
 if(a==='thrust')return adjust(k)
 if(a==='track'||a==='follow'){
  if(a==='follow'&&viewer.following===k){viewer.locate(k,false);inspect(k);return}
  const star=currentSystem(vessel(k),c.now,c)
  if(!atlas)show(true)
  viewer.open(c,star,star);viewer.locate(k,a==='follow');inspect(k);return
 }
 if(a==='route')return route(k)
 if(a==='gate')return gates(k)
 if(['mission','missions','sessions','sessionEdit','sessionWrite','resolve','reopenMission','objective','prepTask','beginSession','journalFilter','journalClear','journalPick'].includes(a))return journal.command(a,k,t)
 if(['system','person','event'].includes(a))return edit(a,k)
 if(a==='events')return timelinePanel()
 if(a==='search')return search()
 if(a==='time')return timeTools()
 if(a==='calendar')return calendar(c,{
  schedule:t=>edit('event',null,0,0,t),
  jump,
  open:e=>act(eventAction(e)),run:()=>act('run')
 })
 if(a==='advance')return advance(+k)
 if(a==='confirm')return confirmAdvance(+k)
 if(a==='about')return dialog('Starmap 3.5.0',
  '<p>Press <kbd>/</kbd> to search, <kbd>Space</kbd> to run or pause the clock and <kbd>Esc</kbd> to leave a tool. Use Ctrl+S to save and Ctrl+Z or Ctrl+Shift+Z to undo or redo.</p>'+
  '<details open><summary>Explore the map</summary><p>Drag to pan and scroll to zoom. Select a star and choose Enter system. Drag the Inspector edge to resize it. Choose Measure and pick two points or use the search field on the map.</p><p>Sectors &amp; borders lets you draw a border, drag its corners or click an edge to insert one. Double-click a sector to frame it.</p></details>'+
  '<details><summary>Campaigns and Obsidian</summary><p>Use Campaigns to open a campaign, import a 2.x vault or export a backup. Open the vault control to choose manual saves, live sync or a private draft. Review &amp; push can discard test edits, including the clock.</p></details>'+
  '<details><summary>Missions and sessions</summary><p>Use Missions to set objectives and deadlines. Resolve a mission to record its outcome. Missions are private until you share a player briefing. You choose separately whether players can see objective names.</p><p>Use Sessions to prepare, take notes and wrap up. Plan next session carries forward unfinished prep and active missions. Dates use campaign time. The Notes tab keeps your original notebook.</p></details>'+
  '<details><summary>Generate a world</summary><p>Generator opens the system workspace or imports a player file. Select a mapped planet for Planet generator and its surface atlas. Finish each editor, then Apply to campaign.</p></details>'+
  '<details><summary>Ship management</summary><p>Open Fleet → Ship dashboard. Quick setup fills in missing ratings and empty lists. Add crew, assign duty stations and schedule maintenance. To share a ship, invite players in Player Companion, connect sheets in Party links and open Sharing → Edit permissions on the ship. Preview each character and save to publish.</p></details>'+
  '<details><summary>Player tools</summary><p>Campaigns offers a preview, an offline player map and a live display on this computer. Party → Player Companion manages sheets, invites and location sharing.</p></details>'+
  '<p>Choose Campaigns → Shut down server to stop Starmap.</p>')
 map.action(a)
}
$('tasks').parentElement.insertAdjacentHTML('beforeend',btn('mission','Add','plus'))
function mapMenu(key){
 for(const button of document.querySelectorAll('[data-panel]')){
  const panel=$(button.dataset.panel)
  const show=panel.id===key&&!panel.classList.contains('expanded')
  panel.classList.toggle('expanded',show)
  button.setAttribute('aria-expanded',String(show))
 }
}
document.onclick=e=>{
 if(e.target.closest('#results'))closeSearch()
 const trigger=e.target.closest('[data-panel]')
 if(trigger){$('layers').hidden=true;mapMenu(trigger.dataset.panel);return}
 const b=e.target.closest('[data-do]')
 if(!e.target.closest('.mapMenu')||!['hz','minor','labels','plane'].includes(b?.dataset.do))mapMenu()
 if(b)act(b.dataset.do).catch(e=>{fail(e);if(!c&&!modal.open)library().catch(fail)})
}
modal.oncancel=e=>{
 if(busy||(noteDraft||journalDraft())&&!confirm('Discard unsaved changes?'))e.preventDefault()
 else {noteDraft=false;if(!c){e.preventDefault();library().catch(fail)}}
}
window.onkeydown=e=>{
 if(modal.open||surveyActive||!c)return
 if(e.key==='Escape'&&(!$('layers').hidden||document.querySelector('.mapMenu.expanded'))){
  $('layers').hidden=true;mapMenu();return
 }
 if(ruler()){if(e.key==='Escape')ruler().close();return}
 if(viewer.picking&&e.key==='Escape'){viewer.cancel();return}
 if(viewer.placing){if(e.key==='Escape')act('cancelBody');return}
 if(map.moving&&e.key==='Escape'){map.place(null);return}
 if(map.border.active){map.border.key(e);return}
 if(!e.target.matches('input,textarea,select')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();act(e.shiftKey?'redo':'undo');return}
 if(activeTab==='notes'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
  e.preventDefault();$('workspaceTab').querySelector('form').requestSubmit();return
 }
 if(activeTab==='sessions'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
  e.preventDefault();save().catch(fail);return
 }
 if(e.target.matches('input,textarea,select'))return
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();act('run');return}
 if(e.key==='/'){e.preventDefault();pauseClock();search()}
 if(e.key==='Escape')act('hide')
 if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();save().catch(fail)}
}
window.onbeforeunload=e=>{if(surveyActive||dirty&&draftCurrent!==c||noteDraft||journalDraft()||viewer.placing||map.border.active){e.preventDefault();e.returnValue=true}}
async function start(){
 const list=await api('list')
 const last=localStorage.getItem('lastCampaign')
 if(list.some(row=>row.id===last&&row.modified))switchTo(await api('open',{id:last}))
 else await library()
 if(openPlayerLink&&c)await party.command("companion")
}
start().catch(async e=>{await library().catch(fail);fail(e)})
