// Shared presentation only. Runs in the GM workspace and on the paired
// Companion origin, which receives the filtered model from /sync.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const num=n=>n.toLocaleString('en-US',{maximumFractionDigits:3})
const mass=list=>Math.round(list.reduce((n,r)=>n+r.qty*r.kg,0)*1000)/1000
const date=t=>new Date(Date.UTC(2342,2,17,12)+60000*t).toLocaleString('en-GB',{timeZone:'UTC',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const button=(action,label,style='')=>'<button type="button" class="shBtn '+style+'" data-do="'+esc(action)+'">'+esc(label)+'</button>'
const empty=label=>'<div class="shEmpty">'+label+'</div>'
const line=(name,detail,end='',flag='')=>'<div class="shRow '+flag+'"><div><b>'+esc(name)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div><div class="shEnd">'+end+'</div></div>'
const box=(name,actions,body,cls='')=>'<div class="shBox '+cls+'"><div class="shTitle"><strong>'+esc(name)+'</strong><div class="shEnd">'+actions+'</div></div>'+body+'</div>'
const tag=(name,kind='')=>'<span class="shTag '+kind+'">'+esc(name)+'</span>'
const join=(...parts)=>parts.filter(Boolean).join(' · ')
const state=r=>r.hp===0?'Destroyed':r.offline?'Offline':r.hp<r.max?'Damaged':'Online'
const gauge=(v,m,warning=false)=>'<div class="shGauge'+(warning?' shWarning':'')+'"><i style="width:'+Math.min(100,m?v/m*100:0)+'%"></i></div>'
const reading=(v,m,unit='')=>v==null?'—':num(v)+(m!=null?' / '+num(m):'')+(unit?' '+unit:'')
function metric(label,n,max,target,unit='',warn=false){
 const text=reading(n,max,unit)
 return '<'+(target?'button type="button" data-do="'+esc(target)+'"':'div')+' class="shMetric'+(warn?' shWarning':'')+'"><span>'+esc(label)+'</span><b>'+esc(text)+'</b>'+gauge(n,max,warn)+'</'+(target?'button':'div')+'>'
}
// A simple technical elevation for vessels without a portrait. Not to scale.
const elevation=`<svg class="shElevation" viewBox="0 0 440 158" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <g fill="none" stroke="#c5a887" stroke-width=".6" opacity=".6"><path d="M9 80H430M64 23V142M377 23V142" stroke-dasharray="5 6"/><path d="M64 138h313m-308-4-5 4 5 4m303-8 5 4-5 4"/><circle cx="112" cy="80" r="54"/><circle cx="112" cy="80" r="60" stroke-dasharray="2 6"/></g>
 <g stroke="#221f19" stroke-width="1.7" stroke-linejoin="round">
  <path fill="#8f8c77" d="M108 61h224v37H108z"/><path fill="#2b2b26" d="M128 70h209v19H128z"/>
  <path fill="#5a5749" d="m53 62 23 5V57h17v46H76V93l-23 5zM95 44h36l12 21v30l-12 20H95z"/>
  <path fill="#d9ceb3" d="M83 44h29v72H83zM113 37h13v85h-13zM69 33h38v22H69zM69 105h38v22H69z"/>
  <path fill="#514e41" d="m48 31 22 5v16l-22 5zm0 72 22 5v16l-22 5z"/>
  <path stroke="#ffa560" stroke-width="4" d="M48 34v20m0 52v20M53 66v28"/>
  <path fill="#cabda0" d="M158 51h33v57h-33zM195 51h33v57h-33zM232 51h33v57h-33z"/>
  <path fill="#906041" d="M158 85h33v23h-33zM195 85h33v23h-33zM232 85h33v23h-33z"/>
  <path fill="#85816f" d="m267 65 32-17v64l-32-17zM321 43h23v14h-23zM308 98h44l-30 16h-14z"/>
  <path fill="#dfd4bd" d="M287 56h58l32 19v11l-32 15h-58z"/><path fill="#8b8777" d="M287 85h88l-30 16h-58z"/>
  <path fill="#473a2b" d="M325 61h19l17 11h-36zM302 56h7v45h-7z"/><path fill="#e98947" d="M285 49h11v57h-11zM112 43h13v7h-13zM112 109h13v7h-13z"/>
  <path stroke="#a9a492" d="M326 43V21m6 22V33m45 47h35M322 114v11m-6-11v6"/>
  <path stroke="#ffad64" stroke-width="3" d="M330 67h5m5 0h5m-19-47v3M396 80h3"/>
  <path stroke="#ffecd3" d="M367 73h-3m-43-13h-8m-150-4h18m18 0h18m20 0h18M86 48h14m-14 61h14"/>
 </g></svg>`

export function shipPanel(v,{tab='overview',preview='',paused=false,images=new Map(),sharing=''}={}){
 const gm=!!v.key
 const can=section=>v.write.includes(section)&&!paused
 const show=k=>v.read.includes(k)
 const gmButton=(a,t,cls)=>gm?button(a,t,cls):''
 const edit=(k,r)=>gmButton('deckEdit:'+k+':'+r.id,'Edit','shQuiet')
 const add=(k,label)=>gmButton('deckEdit:'+k,'+ '+label)
 const privateText=r=>r.secret?'GM only':''
 const change=(k,id,label)=>can(k)?button('deckValue:'+k+':'+id,label):'<b>'+esc(label)+'</b>'
 const docked=v.docked||[],people=v.people||[],crew=people.filter(p=>p.crew)
 const jobs=(v.maintenance||[]).slice().sort((a,b)=>Number(a.done!=null)-Number(b.done!=null)||a.due-b.due)
 const media=v.shipMedia||[],portrait=media.find(r=>r.kind==='Portrait')
 const nav=v.nav
 const tabs=[['overview','Overview'],...(show('components')||show('condition')?[['systems','Systems']]:[]),
  ...(show('manifest')||show('supplies')?[['stores','Stores']]:[]),...(show('crew')?[['crew','Crew & hangar']]:[]),
  ...(show('maintenance')?[['service','Service']]:[]),...(show('media')?[['images','Images']]:[]),...(gm?[['access','Sharing']]:[])]
 if(!tabs.some(([k])=>k===tab))tab='overview'
 const img=portrait&&images.get(portrait.id)
 const position=join(nav.system,nav.status,nav.target&&(nav.end!=null?'To ':'At ')+nav.target)
 const hero='<div class="shHead"><div class="shIdentity"><div class="shKicker">'+esc(join(v.registry||'Vessel',v.shipClass))+'</div><strong>'+esc(v.name)+'</strong>'+
  '<div class="shPosition">'+esc(position)+'</div>'+
  '<div class="shEnd">'+(gm?gmButton('see:'+v.key,'Inspect')+gmButton('locate:'+v.key,'Locate in atlas')+gmButton('deckSpecs','Specifications','shHot'):
   tag(paused?'Sync paused':v.write.length?'Crew controls':'Read only',paused?'warn':'ok'))+'</div></div>'+
  (img?'<button type="button" class="shPortrait" data-do="deckImage:'+esc(portrait.id)+'"><img alt="'+esc(portrait.name)+'" src="'+esc(img)+'"></button>':elevation)+'</div>'
 const navBar=tabs.map(([k,label])=>'<button type="button" data-do="deckTab:'+k+'" aria-pressed="'+(k===tab)+'">'+label+'</button>').join('')
 const actionFor=k=>v[k]!=null&&can('condition')?'deckValue:condition:'+k:gm?'deckSpecs':''
 const load=mass(v.manifest||[])
 const stats='<div class="shStats">'+(show('condition')?
  metric('Hull',v.hull,v.hullMax,actionFor('hull'),'',v.hullMax&&v.hull<=v.hullMax*.25)+metric('Shields',v.shield,v.shieldMax,actionFor('shield'),'',v.shield===0):'')+
  (show('manifest')?metric('Manifest',load,v.capacityKg,'deckTab:stores','kg',load>v.capacityKg):'')+
  (show('crew')?metric(gm?'Aboard':'Listed aboard',people.length,v.bunks,'deckTab:crew','',people.length>v.bunks)+metric('Hangar',docked.length,v.bays,'deckTab:crew','',docked.length>v.bays):'')+'</div>'
 const alerts=[]
 const warning=(tab,msg)=>alerts.push(button('deckTab:'+tab,msg+' ›','shAlert'))
 if(v.hullMax&&v.hull<v.hullMax)warning('systems',v.hull?'Hull damage':'Hull breached')
 if(v.shield===0)warning('systems','Shields depleted')
 for(const r of v.components||[])if(state(r)!=='Online')warning('systems',r.name+' · '+state(r))
 for(const r of v.supplies||[])if(r.qty<=r.low)warning('stores',r.name+' · '+(r.qty?'Running low':'Empty'))
 if(load>v.capacityKg)warning('stores','Over cargo limit')
 if(people.length>v.bunks)warning('crew','Over bunk capacity')
 if(docked.length>v.bays)warning('crew','Hangar over capacity')
 for(const r of jobs)if(r.done==null&&r.due<=v.now)warning('service',r.name+' · Service due')
 const metrics=stats+(alerts.length?'<div class="shAlerts">'+alerts.join('')+'</div>':'')
 const supplies=(full=true)=>(v.supplies||[]).map(r=>line(r.name,join(r.category,full?'Low at '+num(r.low)+' '+r.unit:'',privateText(r)),
  (r.qty<=r.low?tag('Low','warn'):'')+(full?change('supplies',r.id,reading(r.qty,r.max,r.unit)):esc(reading(r.qty,r.max,r.unit)))+
  (full?edit('supplies',r):''))+gauge(r.qty,r.max,r.qty<=r.low)).join('')
 const duty=(full=true)=>(v.posts||[]).map(r=>line(r.name,join(r.duty,privateText(r)),
  tag(r.assigned?(r.self?'You · ':'')+r.assigned:r.away?r.away+' · Away':gm?'Vacant':'Unlisted',r.assigned?'ok':'')+(full?edit('posts',r):''))).join('')
 const tasks=(list,full)=>list.map(r=>line(r.name,join(r.done!=null?'Completed '+date(r.done):'Due '+date(r.due),r.interval?'Every '+r.interval+'d':'',r.last!=null?'Last '+date(r.last):'',r.interrupt&&r.done==null?'Stops clock':'',privateText(r),full?r.detail:''),
  (r.done!=null?tag('Done','ok'):r.due<=v.now?tag('Due','warn'):'')+(full&&r.done==null&&can('maintenance')?button('deckValue:maintenance:'+r.id,'Complete'):'')+(full?edit('maintenance',r):''))).join('')
 let content=''
 if(tab==='overview'){
  const route=line('Campaign time','',esc(date(v.now)))+(nav.speed!=null?line('Speed','System frame',num(nav.speed)+' km/s'):'')+
   (nav.end!=null?line('Arrival','',esc(date(nav.end)))+gauge(v.now-nav.start,nav.end-nav.start):'')
  const dims=[['Class',v.shipClass],['Registry',v.registry],['Builder',v.builder],['Owner',v.owner],['Length',v.lengthM!=null&&num(v.lengthM)+' m'],['Dry mass',v.dryKg!=null&&num(v.dryKg)+' kg']].filter(([,n])=>n)
  const overview=box('Navigation',gmButton('see:'+v.key,'Trip controls','shQuiet'),route)+
   (show('supplies')?box('Supplies',button('deckTab:stores','Stores ›','shQuiet'),supplies(false)||empty('No supplies recorded.')):'')+
   (show('maintenance')?box('Next service',button('deckTab:service','Service ›','shQuiet'),tasks(jobs.filter(r=>r.done==null).slice(0,3),false)||empty('No outstanding work.')):'')
  const specs=(dims.length||gm?box('Ship particulars',gmButton('deckSpecs','Edit','shQuiet'),dims.map(([k,n])=>line(k,'',esc(n))).join('')||empty('Set the class, dimensions and limits in Specifications.')):'')+
   (show('crew')?box('Duty stations',button('deckTab:crew','Crew ›','shQuiet'),duty(false)||line('Crew',crew.length+' crew · '+(people.length-crew.length)+' passengers','')):'')+
   (gm?box('Player Companion',gmButton('deckTab:access','Manage ›','shQuiet'),line(v.shared?'Sharing enabled':'Private','',tag(v.shared?'Shared':'GM only',v.shared?'ok':''))):'')
  content=metrics+'<div class="shCols"><div>'+overview+'</div><div>'+specs+'</div></div>'+
   (gm&&v.log?.length?box('Recent activity',button('deckLog','Full log','shQuiet'),v.log.slice(0,4).map(r=>line(r.detail,r.actor,esc(date(r.time)))).join('')):'')
 }
 if(tab==='systems'){
  content=(show('condition')?box('Integrity',gmButton('deckSpecs','Specifications'),['hull','shield'].filter(k=>v[k]!=null).map(k=>
   line(k==='hull'?'Hull':'Shields','',change('condition',k,reading(v[k],v[k+'Max'],'HP')))+gauge(v[k],v[k+'Max'],v[k]===0)).join('')||empty('No integrity ratings recorded.')):'')+
   (show('components')?box('Components',add('components','Component'),v.components.map(r=>line(r.name,join(r.where,privateText(r)),tag(state(r),state(r)==='Online'?'ok':'warn')+change('components',r.id,reading(r.hp,r.max,'HP'))+edit('components',r))+gauge(r.hp,r.max,r.hp<r.max||r.offline)).join('')||empty('No components recorded.')):'')
 }
 if(tab==='stores'){
  content=(show('supplies')?box('Fuel, ammunition & consumables',add('supplies','Supply'),supplies()||empty('No supplies recorded.')):'')+
   (show('manifest')?box('Cargo & equipment',add('manifest','Item'),line('Payload',gm?'Manifest items only':'Listed items only',esc(reading(load,v.capacityKg,'kg')))+gauge(load,v.capacityKg,load>v.capacityKg)+
    (v.manifest.map(r=>line(r.name,join(r.category,r.where,num(r.kg)+' kg each',privateText(r)),
     '<span>'+num(mass([r]))+' kg</span>'+change('manifest',r.id,'× '+num(r.qty))+edit('manifest',r))).join('')||empty('No items recorded.'))):'')+
   (gm?box('Cargo notes · GM only',gmButton('vessel:'+v.key,'Edit ship'),'<div class="shCopy">'+esc(v.cargo||'No cargo notes.')+'</div>'):'')
 }
 if(tab==='crew'){
  content=box('Duty stations',add('posts','Station'),duty()||empty('No stations assigned.'))+
   '<div class="shCols">'+box('Aboard · '+reading(people.length,v.bunks),gmButton('manageCrew:'+v.key,'Manage crew'),
    people.map(r=>line(r.name,join(r.crew?'Crew':'Passenger',r.self?'You':'',r.linked?'Linked':'',r.hidden?'GM only':''),gmButton('see:'+r.id,'Inspect','shQuiet'))).join('')||empty('No one listed aboard.'))+
   box('Hangar · '+reading(docked.length,v.bays),gmButton('deckDock','+ Berth ship'),
    docked.map(r=>line(r.name,r.hidden?'GM only':'Berthed',gmButton('deckOpen:'+r.id,'Dashboard','shQuiet')+gmButton('berth:'+r.id,'Move','shQuiet'))).join('')||empty('No berthed vessels listed.'))+'</div>'
 }
 if(tab==='service'){
  const next=jobs.filter(r=>r.done==null),done=jobs.filter(r=>r.done!=null)
  content=box('Maintenance',add('maintenance','Task'),tasks(next,true)||empty('No outstanding work.'))+(done.length?box('Completed','',tasks(done,true)):'')
 }
 if(tab==='images'){
  content=box('Portrait & deck plans',gmButton('deckEdit:shipMedia','+ Image'),'<div class="shImages">'+(media.map(r=>{
   const src=images.get(r.id)
   return '<div><button type="button" data-do="deckImage:'+esc(r.id)+'">'+(src?'<img src="'+esc(src)+'" alt="'+esc(r.name)+'">':'Open image')+'</button>'+line(r.name,join(r.kind,privateText(r)),edit('shipMedia',r))+'</div>'
  }).join('')||empty('No images available.'))+'</div>')
 }
 if(tab==='access'&&gm)content=sharing
 return '<div class="shipPanel">'+(preview?'<div class="shPreview">Viewing as '+esc(preview)+' · Preview only'+button('deckPreviewEnd','Exit preview')+'</div>':'')+hero+
 '<div class="shTabs" role="group" aria-label="Ship sections">'+navBar+'</div><div class="shBody">'+content+'</div></div>'
}

// Simple absolute edits are safe to retry only after checking a fresh view.
// A service action advances its next due date on the GM's campaign clock.
export function shipAdjustment(v,section,key){
 if(!v.write.includes(section))throw Error('This control is read only.')
 const r=section==='condition'?{name:key==='hull'?'Hull':'Shields',hp:v[key],max:v[key+'Max']}:v[section]?.find(r=>r.id===key)
 if(!r)throw Error('Refresh the ship and try again.')
 if(section==='maintenance')return {title:r.name,action:'Complete task',fields:'<p>Record service at '+esc(date(v.now))+'?'+(r.interval?' The next service will be due in '+r.interval+' days.':'')+'</p>'}
 const hp=section==='components'||section==='condition',max=r.max??1000000
 const current=hp?r.hp:r.qty
 const fields='<small>Current · '+esc(reading(current,r.max,hp?'HP':r.unit))+'</small>'+
  '<label>'+(hp?'New points':'New quantity')+'<input name="value" type="number" min="0" max="'+max+'" step="'+(section==='supplies'?.001:1)+'" required value="'+current+'"></label>'+
  '<div class="shSet">'+[-10,-1,1,10].map(n=>'<button type="button" class="shBtn" data-step="'+n+'">'+(n>0?'+':'')+n+'</button>').join('')+(r.max!=null?'<button type="button" class="shBtn" data-step="full">Full</button>':'')+'</div>'
 return {title:r.name,fields,action:'Apply change'}
}
export function stepButtons(form){
 const input=form.elements.value
 for(const b of form.querySelectorAll('[data-step]'))b.onclick=()=>{
  const n=b.dataset.step==='full'?+input.max:+input.value+Number(b.dataset.step)
  input.value=+Math.min(+input.max,Math.max(0,n)).toFixed(3)
 }
}
export function imageViewer(target,image,label){
 const box=document.createElement('div'),img=document.createElement('img')
 box.className='shViewer'
 img.alt=label;img.src=image;img.title='Toggle full size';img.tabIndex=0
 img.onclick=()=>img.classList.toggle('expanded')
 img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();img.click()}}
 box.append(img);target.append(box)
}
