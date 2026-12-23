// History and its current cursor move as a unit. Do not mix partial
// trajectories, manifests or note paths from two different versions.
import {families,setClock,navigationKeys,move,individual,catalogue} from './history.js'
const itinerary=['Itinerary',...navigationKeys,'past','future']
const position=['Position','at','crew','origin','originCrew','moves']
const note=['Note','notePath','linkExisting','noteEnabled']
function units(kind){
 if(kind==='ship'||kind==='fleet')return [itinerary,note,['Hull','hull','hullMax'],['Shields','shield','shieldMax']]
 if(kind==='people')return [position,note]
 if(kind==='missions')return [['Objectives','objectives','progress','status'],['Player log','share','shareObjectives','playerBrief'],['Deadline','deadline','interrupt'],note]
 if(kind==='sessions')return [['Session dates','time','ended','status'],note]
 return [note]
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function recordName(kind,row,charts){
 if(kind!=='sessionNotes')return row.name
 const parent=charts.map(c=>c.sessions?.find(s=>s.id===row.session)).find(Boolean)
 return (parent?.name||'Session')+' / '+row.name
}
const shipLists={components:'Systems',supplies:'Supplies',manifest:'Cargo',posts:'Crew stations',maintenance:'Service',shipMedia:'Images'}
// Activity is prepended and capped. An active crew and the GM can each append
// to their own copy before it has picked up the other person's changes.
function activity(base=[],local=[],disk=[]){
 const added=rows=>{
  if(!base.length)return rows
  const start=rows.findIndex((r,i)=>equal(r,base[0])&&equal(rows.slice(i),base.slice(0,rows.length-i)))
  if(start<0&&rows.length<120)return null
  return start<0?rows:rows.slice(0,start)
 }
 const l=added(local),d=added(disk)
 return l&&d?[...l,...d,...base].slice(0,120):null
}
export function reconcile(base,local,disk,choices={}){
 const differences=[]
 function pick(label,b,l,d){
  if(equal(b,d)||equal(l,d))return l
  if(equal(b,l))return d
  const index=differences.push({label,local:l,disk:d})-1
  return choices[index]==='local'?l:d
 }
 function record(kind,b,l,d){
  const title=recordName(kind,l||d||b,[local,disk,base])
  if(!b||!l||!d)return pick(title,b,l,d)
  const row={},keys=new Set([...Object.keys(b),...Object.keys(l),...Object.keys(d)])
  for(const [label,...fields] of units(kind)){
   if(!fields.some(k=>keys.has(k)))continue
   const group=o=>Object.fromEntries(fields.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]))
   Object.assign(row,pick(title+' · '+label,group(b),group(l),group(d)))
   for(const k of fields)keys.delete(k)
  }
  for(const k of keys){
   const values=[b[k],l[k],d[k]],vessel=kind==='ship'||kind==='fleet'
   if(vessel&&Object.hasOwn(shipLists,k)&&!equal(b[k],d[k])&&!equal(l[k],d[k])&&!equal(b[k],l[k])){
    // Keep each item's count, capacity and privacy together. A removal that
    // races an update requires a decision for that one item only.
    const maps=values.map(items=>new Map((items||[]).map(item=>[item.id,item])))
    const ids=new Set(maps.flatMap(m=>Array.from(m.keys())))
    row[k]=Array.from(ids,id=>{
     const entries=maps.map(m=>m.get(id))
     return pick(title+' · '+shipLists[k]+' · '+entries.find(Boolean).name,...entries)
    }).filter(Boolean)
   }else if(vessel&&k==='shipLog'&&!equal(l[k],d[k])){
    row[k]=activity(...values)??pick(title+' · Activity',...values)
   }else row[k]=pick(title+' · '+k,...values)
  }
  return row
 }
 const merged={version:3,...(local.markdown?{markdown:structuredClone(local.markdown)}:{})}
 for(const k of ['now','name','edges','layers','flagship'])merged[k]=pick(k,base[k],local[k],disk[k])
 // Compare at a single instant, independent of the chosen clock outcome.
 // A recorded move or crossing might already have happened in only one view.
 const charts=[base,local,disk].map(c=>c.now===local.now?c:setClock(c,local.now))
 merged.ship=charts.some(c=>c.ship)?record('ship',...charts.map(c=>c.ship)):null
 for(const k of families){
  const maps=charts.map(c=>new Map((c[k]||[]).map(r=>[r.id,r])))
  merged[k]=[...new Set(maps.flatMap(m=>[...m.keys()]))].map(id=>record(k,...maps.map(m=>m.get(id)))).filter(Boolean)
 }
 return {merged:setClock(merged,merged.now),differences}
}

// The clock is independently selectable. Derive current occupants and
// vessel state again after choosing a time, so discarding a test advance
// cannot leave anyone at a destination in the future.
export function edits(base,local){
 const changes=[]
 const add=(label,b,l,apply,meta)=>{if(!equal(b,l))changes.push({label,before:b,after:l,apply,...meta})}
 for(const [key,title] of [['now','Campaign clock'],['name','Campaign name'],['edges','Gate connections'],['layers','Layers'],['flagship','Party vessel']])
  add(title,base[key],local[key],n=>n[key]=local[key],{field:key})
 const pending=Object.entries(local.markdown||{})
 for(const [key,draft] of pending){
  const label=key==='session'?'Session notes':draft.path||key
  changes.push({label:'Markdown · '+label,before:draft.original,after:draft.text,noteKey:key,
   apply:n=>{(n.markdown??={})[key]=structuredClone(draft)}})
 }
 const projected=base.now===local.now?base:setClock(base,local.now)
 for(const kind of [...families,'ship']){
  const rows=c=>kind==='ship'?(c.ship?[c.ship]:[]):c[kind]||[]
  const map=c=>new Map(rows(c).map(o=>[o.id,o]))
  const a=map(projected),b=map(local)
  for(const id of new Set([...a.keys(),...b.keys()])){
   const old=a.get(id),next=b.get(id)
   const label=recordName(kind,next||old,[local,base])
   const relocation=kind==='people'&&next&&base.now!==local.now&&
    (!old?next.moves?.length:!equal(old.moves,next.moves)||old.at!==next.at||!!old.crew!==!!next.crew)?id:null
   if(!old||!next){
    add((old?'Remove ':'Add ')+label,old,next,n=>{
     if(kind==='ship')n.ship=next?structuredClone(next):null
     else if(old)n[kind]=n[kind].filter(o=>o.id!==id)
     else (n[kind]??=[]).push(structuredClone(next))
    },{field:'record',relocation})
    continue
   }
   if(equal(old,next))continue
   const keys=new Set([...Object.keys(old),...Object.keys(next)])
   function update(title,fields){
    const values=o=>fields.length===1?o[fields[0]]:Object.fromEntries(fields.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]))
    add(label+' · '+title,values(old),values(next),n=>{
     const row=rows(n).find(o=>o.id===id)
     for(const k of fields)if(next[k]===undefined)delete row[k];else row[k]=structuredClone(next[k])
    },{field:title,relocation:title==='Position'?relocation:null})
   }
   for(const [title,...fields] of units(kind)){
    if(fields.some(k=>keys.has(k))){
     update(title,fields)
     fields.forEach(k=>keys.delete(k))
    }
   }
   for(const key of keys)update(key,[key])
  }
 }
 return changes
}
// A deliberately discarded test advance must not leave behind a timed move.
// Only rebase newly edited positions. Other history, including earlier bookings,
// is replayed exactly as recorded. The GM can opt to keep the original dates.
export function chooseEdits(base,changes,selected,{keepDates=false}={}){
 const c=structuredClone(base)
 for(const [i,entry] of changes.entries())if(selected.has(i))entry.apply(c)
 if(!keepDates&&c.now===base.now){
  const original=new Map(base.people.map(p=>[p.id,p]))
  for(const i of selected){
   const key=changes[i].relocation
   if(!key)continue
   const p=c.people.find(o=>o.id===key),{at,crew}=p
   const old=original.get(key)||{at:p.origin||'',crew:!!p.originCrew}
   copyPosition(p,old)
   move(p,at,c.now,!!crew)
  }
 }
 return setClock(c,c.now)
}
function copyPosition(person,source){
 for(const key of position.slice(1)){
  if(source[key]===undefined)delete person[key]
  else person[key]=structuredClone(source[key])
 }
}
// If the unchecked clock remains in a private draft, don't put the discarded
// move back in that draft when it is pushed a second time.
export function continueDraft(local,published,changes,selected){
 const draft={...local}
 const moved=new Set([...selected].map(i=>changes[i].relocation).filter(Boolean))
 if(moved.size){
  const people=new Map(published.people.map(p=>[p.id,p]))
  draft.people=local.people.map(p=>{
   if(!moved.has(p.id))return p
   const next={...p}
   copyPosition(next,individual(people.get(p.id),local.now))
   return next
  })
 }
 if(local.markdown){
  draft.markdown={...local.markdown}
  for(const i of selected)if(changes[i].noteKey)delete draft.markdown[changes[i].noteKey]
  if(!Object.keys(draft.markdown).length)delete draft.markdown
 }
 return draft
}

// Human-readable values for both outgoing review and incoming conflicts.
export function describeEdits(charts,stamp){
 const names=new Map(charts.flatMap(c=>[...catalogue(c)].map(([k,v])=>[k,v.name])))
 const sheets=new Map(charts.flatMap(c=>c.people.filter(p=>p.partyId).map(p=>[p.partyId,p.name])))
 const place=k=>names.get(k)||'Unassigned'
 const sheet=k=>sheets.get(k)||'Unlinked character'
 const ref=new Set(['at','origin','crewShip','from','to','group','parent','session','source','target','sourcePort','targetPort','flagship','via','person','destination'])
 const when=new Set(['now','time','deadline','due','end','ended','start','sent','finished'])
 function describe(value,key='',depth=0,other){
  if(value==null||value==='')return '—'
  if(key==='image')return 'Image'
  if(key==='partyId')return sheet(value)
  if(ref.has(key)&&typeof value==='string')return place(value)
  if(typeof value==='number'&&when.has(key))return stamp(value)
  if(typeof value==='boolean')return value?'Yes':'No'
  if(Array.isArray(value)){
   if(key==='members'||key==='editors')return value.map(sheet).join(', ')||'None'
   if(key==='links')return value.map(place).join(', ')||'None'
   if(key==='edges')return value.slice(0,5).map(pair=>pair.map(place).join(' ↔ ')).join(', ')+(value.length>5?' …':'')||'None'
   if(key==='objectives'||key==='prep'){
    const changed=value.filter((r,i)=>!equal(r,other?.[i]))
    const rows=changed.slice(0,5).map(r=>describe(r)).join(' · ')
    return value.filter(r=>r.done).length+' / '+value.length+(rows?' · '+rows:'')+(changed.length>5?' …':'')
   }
   if(Array.isArray(other)&&Object.hasOwn(shipLists,key)){
    const previous=new Map(other.map(r=>[r.id,r]))
    const rows=value.filter(r=>!equal(r,previous.get(r.id)))
    return value.length+' total'+(rows.length?' · '+rows.slice(0,5).map(r=>describe(r)).join(' · '):'')+(rows.length>5?' …':'')
   }
   return value.slice(0,5).map(v=>describe(v,'',depth+1)).join(' · ')+(value.length>5?' …':'')||'None'
  }
  if(typeof value==='object'){
   if(key==='Position')return place(value.at)+(value.crew?' · Crew':'')
   if(key==='Itinerary')return [place(value.from)+' → '+place(value.to),value.rest?.at?place(value.rest.at):stamp(value.end)].join(' · ')
   if(key==='Objectives')return [value.status,value.objectives?describe(value.objectives,'objectives',1,other?.objectives):value.progress+' / 4'].filter(Boolean).join(' · ')
   if(key==='Player log')return value.share?'Shared · '+(value.shareObjectives?'Show objectives':'Progress only')+(value.playerBrief?' · '+value.playerBrief:''):'GM only'
   if(value.text!=null&&value.done!=null)return (value.done?'✓ ':'○ ')+value.text
   if(value.name)return [value.name,value.at?place(value.at):'',value.person?place(value.person):'',
    value.qty!=null?value.qty+(value.max!=null?' / '+value.max:'')+' '+(value.unit||''):'',
    value.hp!=null?value.hp+(value.max!=null?' / '+value.max:'')+' HP':'',value.status,
    Number.isFinite(value.due)?stamp(value.due):'',value.offline?'Offline':'',value.secret?'Private':'',
    value.share?'Player log enabled':'',value.where,value.duty].filter(Boolean).join(' · ')
   if(depth>2)return '…'
   return Object.entries(value).filter(([k])=>!['id','image','partyId'].includes(k)).slice(0,8).map(([k,v])=>k+' '+describe(v,k,depth+1)).join(' · ')||'—'
  }
  return String(value)
 }
 return (v,key,limit=220,other)=>{
  const s=describe(v,key,0,other)
  return s.length>limit?s.slice(0,limit-1)+'…':s
 }
}
