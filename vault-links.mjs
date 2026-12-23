// Derived note sections are explicitly bounded. Preserve all other prose.
import {catalogue,fleet,shipKey} from './public/history.js'
import {massFor,health} from './public/ship.js'
import {currentSystem} from './public/flight.js'
import {timeline,iso} from './public/model.js'
import {missionState,progressOf} from './public/journal.js'
import {pair} from './public/cartography.js'
import {climateBand} from './public/stellar.js'
import {gateTraffic} from './public/traffic.js'
import {populateGates,secureDetachedPorts} from './public/endpoints.js'
import {createHash} from 'node:crypto'

export const gateFile='Starmap/Gate network.md',timelineFile='Starmap/Timeline.md'
const clean=s=>String(s??'').replace(/[\r\n<>|]/g,' ').trim()
function block(text,section){
 const match=/<!-- Starmap 3 start -->[\s\S]*?<!-- Starmap 3 end -->\r?\n?/g
 const rest=text.replace(match,'')
 const header=rest.match(/^---\r?\n[\s\S]*?\n---[ \t]*\r?\n/)?.[0]||''
 return header+(section?'<!-- Starmap 3 start -->\n'+section+'\n<!-- Starmap 3 end -->\n':'')+rest.slice(header.length)
}
export const gateRow=g=>[g.id,g.source,g.target,g.direction==='forward'?'ab':g.direction==='reverse'?'ba':'both',g.open?'open':'closed',g.auto?'auto':String(g.wait/60),g.hidden?'yes':'no']
export function noteLinks(c,rows,prefix){
 const objects=catalogue(c),byId=new Map(rows.map(r=>[r.id,r]))
 const name=k=>clean(objects.get(k)?.name||k)
 function link(k,alias=false){
  const path=byId.get(k)?.path
  if(!path)return name(k)
  return '[['+prefix+path.slice(0,-3)+(alias?'|'+name(k):'')+']]'
 }
 const links=arr=>arr.map(o=>link(shipKey(o)))
 const children=new Map(),members=new Map(),people=new Map(),adjacent=new Map()
 const related={events:new Map(),missions:new Map(),sessions:new Map()}
 const pages=new Map()
 function add(map,k,v){if(!map.has(k))map.set(k,[]);map.get(k).push(v)}
 for(const [kind,refs] of Object.entries(related))for(const item of c[kind]||[])for(const key of item.links||[])add(refs,key,item.id)
 for(const page of c.sessionNotes||[])add(pages,page.session,page.id)
 for(const l of c.locations||[])add(children,l.parent,l)
 for(const o of objects.values())if(o.group)add(members,o.group,o)
 for(const p of c.people)if(p.at)add(people,p.at,p)
 for(const [a,b] of c.edges){add(adjacent,a,b);add(adjacent,b,a)}
 const ships=new Map(fleet(c).map(s=>[shipKey(s),s]))
 function root(k){
  if(ships.has(k))return currentSystem(ships.get(k),c.now,c)
  for(let i=0;i<12&&objects.get(k)?.parent;i++)k=objects.get(k).parent
  return k
 }
 function decorate(row,props,text){
  const {kind,id,value:v}=row,parts=[]
  const list=(title,keys)=>{
   if(keys.length)parts.push('> [!info]- '+title+' ('+keys.length+')\n'+keys.map(k=>'> - '+link(k,true)).join('\n'))
  }
  if(kind==='systems'){
   const gates=adjacent.get(id)||[]
   props['starmap-gates']=gates.map(k=>link(k))
   list('Gate destinations',gates)
   if(v.survey){
    const q=v.survey
    const band=climateBand(v.mass||q.mass||1)
    const number=n=>Number.isFinite(n)?String(+n.toPrecision(5)):'Unknown'
    const rows=(children.get(id)||[]).filter(o=>o.orbit&&o.kind!=='Gate').sort((a,b)=>a.orbit.a-b.orbit.a)
    parts.push(['### System survey','',clean(q.pattern||q.settings?.style)+' · Seed '+clean(q.seed)+' · '+clean(q.version),'',
     '- **Star** · '+clean(v.type)+' · '+number(v.mass)+' M☉ · '+band.temp+' K',
     '- **Age and metallicity** · '+number(q.age)+' Gyr · '+number(q.metal)+' dex',
     '- **Habitable zone** · '+number(band.inner)+'–'+number(band.outer)+' AU'+(band.approx?' (estimate)':''),
     '- **Ice line** · '+number(q.snow)+' AU',
     '- **Disk solids** · '+number(q.solids)+' M⊕ · **Gas lifetime** · '+number(q.gas)+' Myr','',
     ...rows.map(o=>'- '+link(o.id,true)+' · '+clean(o.description||o.kind)+' · '+number(o.orbit.a)+' AU · '+number(o.orbit.mass)+' M⊕')
    ].join('\n'))

   }
  }
  if(kind==='systems'||kind==='locations'){
   const kids=children.get(id)||[],sats=kids.filter(l=>l.orbit),sites=kids.filter(l=>!l.orbit)
   props['starmap-satellites']=links(sats)
   props['starmap-surface-locations']=links(sites)
   list(kind==='systems'?'Orbiting bodies':'Moons and satellites',sats.map(o=>o.id))
   list('Surface locations',sites.map(o=>o.id))
   if(v.parent){
    const key=!v.orbit?'surface-of':v.orbit.fixed?'fixed-to':'orbits'
    for(const relation of ['orbits','fixed-to','surface-of'])props['starmap-'+relation]=relation===key?link(v.parent):''
   }
   if(v.planetProfile&&v.planetProfile.publish!==false){
    const p=v.planetProfile
    const lines=['### Planet survey','',clean(p.kind)+' · Seed '+clean(p.seed)+' · '+clean(p.version)]
    if(Number.isFinite(p.mean))lines.push('',(p.giant?'One-bar temperature':'Mean temperature')+' · '+(p.mean-273.15).toFixed(1)+' °C · '+((p.mean-273.15)*1.8+32).toFixed(1)+' °F')
    for(const [title,values] of p.sections||[]){
     lines.push('','> [!info]- '+clean(title),...Object.entries(values).map(([k,x])=>'> - **'+clean(k)+'** · '+clean(x)))
    }
    if(p.surface){
     const {seed,plates,years,palette}=p.surface
     lines.push('','**Surface atlas** · Seed '+clean(seed)+(p.giant?'':' · '+plates+' plates · '+years+' Myr')+(palette?' · '+clean(palette):''))
    }
    parts.push(lines.join('\n'))
   }
   const pin=objects.get(v.parent)?.planetProfile?.surface?.pins?.[id]
   if(kind==='locations'&&!v.orbit){
    props['starmap-longitude']=pin?+(pin[0]*180/Math.PI).toFixed(10):null
    props['starmap-latitude']=pin?+(pin[1]*180/Math.PI).toFixed(10):null
   }
   if(pin){
    const coordinate=(r,letters)=>Math.abs(r*180/Math.PI).toFixed(4)+'° '+letters[r>=0?0:1]
    parts.push('Coordinates · '+coordinate(pin[1],'NS')+' · '+coordinate(pin[0],'EW'))
   }
  }
  if(kind==='groups'){
   const roster=members.get(id)||[]
   list('Members',roster.filter(o=>c.people.includes(o)).map(o=>o.id))
   list('Ships',roster.filter(o=>ships.has(shipKey(o))).map(shipKey))
   list('Holdings',roster.filter(o=>o.parent||o.type).map(o=>o.id))
   if(!parts.length)parts.push('No assigned members or holdings.')
  }
  if(kind==='people'||ships.has(id)){
   const k=root(kind==='people'?v.at:id)
   props['starmap-current-system']=k?link(k):''
   if(ships.has(id)){
    const occupants=people.get(id)||[]
    list('Berthed ships',[...ships].filter(([,s])=>s.end<=c.now&&(s.rest?.at||s.flight?.destination)===id).map(([key])=>key))
    list('Crew',occupants.filter(p=>p.crew).map(p=>p.id))
    list('Passengers',occupants.filter(p=>!p.crew).map(p=>p.id))
    const group=(title,items)=>{if(items.length)parts.push('> [!info]- '+title+' ('+items.length+')\n'+items.map(s=>'> - '+s).join('\n'))}
    const status=[]
    if(v.hullMax)status.push('Hull '+v.hull+' / '+v.hullMax)
    if(v.shieldMax)status.push('Shields '+v.shield+' / '+v.shieldMax)
    if(v.capacityKg!=null||v.manifest?.length)status.push('Manifest '+massFor(v.manifest)+(v.capacityKg!=null?' / '+v.capacityKg:'')+' kg')
    if(v.bunks!=null)status.push('Bunks '+occupants.length+' / '+v.bunks)
    if(status.length)parts.push(status.join(' · '))
    group('Duty stations',(v.posts||[]).map(r=>[clean(r.name),r.person?link(r.person,true)+(occupants.some(p=>p.id===r.person&&p.crew)?'':' (off duty)'):'Open',clean(r.duty)].filter(Boolean).join(' · ')))
    group('Components',(v.components||[]).map(r=>[clean(r.name),health(r),r.hp+' / '+r.max+' HP',clean(r.where)].filter(Boolean).join(' · ')))
    group('Supplies',(v.supplies||[]).map(r=>[r.category,clean(r.name),r.qty+' / '+r.max+' '+clean(r.unit),r.qty<=r.low?'Low':''].filter(Boolean).join(' · ')))
    group('Cargo and equipment',(v.manifest||[]).map(r=>[r.category,r.qty+' × '+clean(r.name),massFor([r])+' kg',clean(r.where)].filter(Boolean).join(' · ')))
    group('Maintenance',(v.maintenance||[]).map(r=>[clean(r.name),(r.done!=null?'Completed ':'Due ')+iso(r.done??r.due).replace('T',' '),r.interval?'Every '+r.interval+' days':'',clean(r.detail)].filter(Boolean).join(' · ')))
    group('Recent ship activity',(v.shipLog||[]).slice(0,10).map(r=>iso(r.time).replace('T',' ')+' · '+clean(r.actor)+' · '+clean(r.detail)))
    const at=v.rest?.at||v.flight?.destination
    if(at)parts.push((v.end>c.now?'Destination':'Berth')+' · '+link(at,true))
   }
  }
  list('Campaign events',related.events.get(id)||[])
  list('Missions',related.missions.get(id)||[])
  list('Sessions',related.sessions.get(id)||[])
  if(kind==='sessions')list('Session notes',pages.get(id)||[])
  if(['missions','sessions','events'].includes(kind)){
   if(v.links)props['starmap-links']=v.links.map(k=>byId.get(k)?.path?link(k):k)
   if(kind==='missions'){
    const {done,total}=progressOf(v)
    parts.push('**'+missionState(v)+'** · '+done+' / '+total+' · '+(v.share&&missionState(v)!=='Inactive'?'Player log enabled':'GM only'))
    if(v.goal)parts.push('**Goal** · '+clean(v.goal))
    if(v.deadline!=null)parts.push('[['+prefix+'Starmap/Timeline|Deadline]]'+' · '+iso(v.deadline).replace('T',' '))
    if(v.reward)parts.push('**Reward** · '+clean(v.reward))
    if(v.consequences)parts.push('**Consequences** · '+clean(v.consequences))
   }else{
    parts.push('[['+prefix+'Starmap/Timeline|Campaign timeline]] · '+iso(v.time).replace('T',' ')+(v.annual?' · Annual':'')+(kind==='sessions'?' · '+v.status:''))
    if(v.summary)parts.push('**Recap** · '+clean(v.summary))
   }
   if(v.detail)parts.push(clean(v.detail))
   list('Linked records',v.links||[])
  }
  return block(text,parts.join('\n\n'))
 }
 function directory(old){
  const lines=(c.gates||[]).map(gateRow)
  const text=['# Gate network','', 'Edit the table and save the note. Use new for a new connection, unlink to detach the endpoints, and auto for estimated traffic. Direction is both, ab or ba.','',
  '| ID | A | B | Direction | Status | Hours | GM |','| --- | --- | --- | --- | --- | --- | --- |',...lines.map(a=>'| '+a.join(' | ')+' |'),'','## Systems','',
  ...[...adjacent].map(([id,d])=>'- '+link(id,true)+' → '+d.map(k=>link(k,true)).join(', '))].join('\n')
  return block(old||'',text)
 }
 function schedule(old){
  const dates=timeline(c,null,-1e9).map(e=>'- ['+iso(e.time).replace('T',' ')+'] '+clean(e.name).replace(/`/g,'')+(e.annual?' (annual)':''))
  return block(old||'',['# Campaign timeline','','```chronos',...dates,'```','',...c.events.map(e=>'- '+link(e.id,true)),
   ...c.missions.filter(m=>m.deadline!=null&&missionState(m)!=='Inactive').map(m=>'- '+link(m.id,true)+' · '+missionState(m)),...(c.sessions||[]).map(s=>'- '+link(s.id,true)+' · '+s.status)].join('\n'))
 }
 return {decorate,directory,schedule}
}
export function applyDirectory(data,text,baseline=[]){
 const original=new Map(baseline.map(r=>[r[0],r]))
 const lines=text?.split(/\r?\n/)||[]
 const start=lines.findIndex(l=>l.startsWith('| ID | A | B |'))
 if(start<0)return
 const existing=new Map((data.gates||[]).map(g=>[g.id,g]))
 const seen=new Set(),unlinked=new Set()
 function system(value){
  const match=data.systems.find(s=>s.id===value)||data.systems.find(s=>s.name.toLowerCase()===value.toLowerCase())
  if(!match)throw Error('Unknown gate system '+value)
  return match
 }
 for(let i=start+2;i<lines.length&&lines[i].startsWith('|');i++){
  const fields=lines[i].split('|').slice(1,-1).map(s=>s.trim())
  let [id,a,b,direction,status,wait,gm]=fields
  const src=system(a),dest=system(b),g=existing.get(id)
  if(fields.length!==7||src===dest||!['both','ab','ba'].includes(direction)||!['open','closed','unlink'].includes(status)||!['yes','no'].includes(gm)||!(wait==='auto'||wait&&Number.isFinite(+wait)&&+wait>=0)||seen.has(id))throw Error('Check Gate network.md row '+(i+1))
  if(id==='new'){
   id='lane-'+createHash('sha256').update(lines[i]+i).digest('hex').slice(0,20)
   if(existing.has(id))throw Error('Duplicate gate row.')
  }else if(!g||g.source!==src.id||g.target!==dest.id)throw Error('Keep existing gate IDs and endpoints. Use new for another lane.')
  seen.add(id)
  const before=original.get(id)
  if(g&&before){
   // A note and the table can describe the same gate. Keep independent
   // edits, and never silently override a new value in either source.
   const current=gateRow(g)
   for(let k=3;k<7;k++){
    if(current[k]===before[k])continue
    if(status==='unlink'||fields[k]!==before[k]&&fields[k]!==current[k])throw Error('Resolve conflicting gate edits for '+id+' in its note and Gate network.md.')
    fields[k]=current[k]
   }
   if(fields.slice(3).every((value,i)=>value===current[i+3]))continue
   ;[,,,direction,status,wait,gm]=fields
  }
  if(status==='unlink'){
   if(!g)throw Error('Choose an existing connection to unlink.')
   unlinked.add(id);continue
  }
  const gate=g||{id,source:src.id,target:dest.id,noteEnabled:false,name:(src.name+' ↔ '+dest.name).slice(0,120)}
  if(!g)(data.gates??=[]).push(gate)
  Object.assign(gate,{open:status==='open',hidden:gm==='yes',direction:direction==='ab'?'forward':direction==='ba'?'reverse':'both'})
  if(wait==='auto'){gate.auto=true;gate.wait=gateTraffic(data,gate,gate.direction==='reverse'?gate.target:gate.source).minutes}
  else {gate.wait=Math.round(+wait*60);if(gate.auto)gate.auto=false}
 }
 const remove=new Set([...unlinked].map(k=>existing.get(k)).filter(Boolean).map(g=>pair(g.source,g.target)))
 data.gates=(data.gates||[]).filter(g=>!unlinked.has(g.id))
 const edges=new Map(data.edges.filter(e=>!remove.has(pair(...e))).map(e=>[pair(...e),e]))
 for(const g of data.gates)edges.set(pair(g.source,g.target),[g.source,g.target])
 data.edges=[...edges.values()]
 secureDetachedPorts(data,existing.values())
 populateGates(data)
}
