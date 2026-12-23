// Translate the 2.x catalogue and System Studio interchange into native v3
// records. Legacy positions are AU, degrees and hours since midnight.
// v3 sees minutes since noon. Keep fractional burn epochs when possible.
import {blank,validate} from './model.js'
import {spectral} from './stellar.js'
import {pathFor,applyFlight} from './flight.js'
import {navigation,setClock} from './history.js'
import {pair} from './cartography.js'
import {gateTraffic,trafficIndex} from './traffic.js'

const minutes=h=>Math.round(h*60)-720
const angle=a=>((a%360)+360)%360
const vec=(v,f=1)=>[v.x/f,v.y/f,0]
const solarRadii={Earth:6371,Venus:6052,Mercury:2440,Mars:3390,Jupiter:69911,Saturn:58232,Uranus:25362,Neptune:24622,Pluto:1188,Luna:1737}
const known=new Set(['ship','arrival','session','prototype',...Object.getOwnPropertyNames(Object.prototype)])
export function idMap(items){
 const ids=new Map(),used=new Set(known)
 for(const o of items){
  if(typeof o.id!=='string'||!o.id||ids.has(o.id))throw Error('Missing or duplicate legacy ID '+o.id)
  let base=o.id.replace(/[^A-Za-z0-9-]+/g,'-').slice(0,52)||'record'
  let id=base,n=1
  while(used.has(id))id=base+'-'+(++n)
  ids.set(o.id,id);used.add(id)
 }
 return ids
}
const selected=(row,keys)=>Object.fromEntries(keys.filter(k=>row[k]!=null).map(k=>[k,row[k]]))
export function starRecord(s){
 return {x:s.x,y:s.y,type:spectral(s),mass:s.m,population:s.population??null,
  settlement:s.kind==='colony'?'Colony':s.kind==='outpost'?'Outpost':s.unsuitable?'Barren':'Unexplored',
  habitable:s.unsuitable?'None':s.kind==='colony'?'Possible':'Unknown',
  ...selected(s,['survey','staffed','blank','u','v'])}
}
export function orbitRecord(b,host){
 if(!b.r)return {}
 const mass=b.parent?host.m/332946:host.m
 const days=b.fixed?0:b.period||(mass>0?365.25*Math.sqrt(b.r**3/mass):0)
 const phase=angle((b.a||0)+(b.fixed||!days?0:(b.retro?-1:1)*180/days))
 return {orbit:{a:b.r,e:b.ecc||0,peri:b.ecc?angle(b.peri||0):0,tilt:0,node:0,phase,days:b.period||0,...(!b.period&&!b.fixed?{legacyKepler:true}:{}),
  mass:b.m??0,retro:!!b.retro,fixed:!!b.fixed,...(b.type==='Belt'?{width:b.width||.2*b.r}:{})}}
}
export function bodyRecord(b,lookup,id){
 const kind=b.type==='Belt'?'Asteroid belt':b.r?b.type:'Surface'
 const extra=selected(b,['description','formation','envelope','surfaceKind','seasonKey','planetProfile','radius','density','gravity','generated','population','radiusKm','flux','temp','class','radiusEarth'])
 if(b.sys==='Sol'&&!extra.radiusKm&&Object.hasOwn(solarRadii,b.id))extra.radiusKm=solarRadii[b.id]
 if(extra.planetProfile?.surface?.pins){
  extra.planetProfile=structuredClone(extra.planetProfile)
  const a=extra.planetProfile.surface
  a.pins=Object.fromEntries(Object.entries(a.pins).filter(([key])=>lookup(key)).map(([k,v])=>[id(k),v]))
 }
 return {parent:id(b.parent||b.sys),kind,...orbitRecord(b,lookup(b.parent||b.sys)),...extra}
}
export function convertChart(input){
 if(input?.version!==1||!['systems','bodies','edges','ships','sectors'].every(k=>Array.isArray(input[k])))throw Error('Select a Starmap 2.x GM chart.')
 const p=structuredClone(input),c=blank(p.name||'Imported campaign'),warnings=[]
 c.now=minutes(p.time)
 const zones=[...p.sectors,...(p.overlays||[])]
 const items=[...p.systems,...p.bodies,...p.ships,...zones,...p.edges,...p.characters||[],...p.events||[],...p.signals||[]]
 const lookup=new Map(items.map(o=>[o.id,o])),ids=idMap(items)
 // Leave extension fields available for recovery without interpreting them
 // as chart commands, trusted paths, identifiers or player-visible data.
 const extras=new Map()
 const commonKeys='id name note group gm '.split(' ')
 function audit(list,category,keys){
  const supported=new Set([...commonKeys,...keys.split(' ')]),unknown=new Set()
  for(const o of list||[]){
   const entries=Object.entries(o).filter(([k])=>!supported.has(k))
   if(entries.length){
    extras.set(o,Object.fromEntries(entries))
    for(const [k] of entries)unknown.add(k)
   }
  }
  if(unknown.size)warnings.push(category+' · extra fields retained as data only · '+[...unknown].join(', '))
 }
 audit(p.systems,'Systems','x y u v sector spectral m kind unsuitable population staffed blank survey')
 audit(p.bodies,'Bodies','parent type sys r a m fixed ecc peri retro width period description formation envelope surfaceKind seasonKey planetProfile radius density gravity generated population radiusKm flux temp class radiusEarth drift')
 audit(p.ships,'Ships','g owner cargo home legs trips')
 audit(zones,'Sectors','pts color overlay visible previousOutline')
 audit(p.characters,'People','role job hp max at crew moves origin partyId')
 audit(p.edges,'Gates','a b wait manual enabled direction')
 audit(p.events,'Events','place time category annual detail links')
 audit(p.signals,'Signals','place sent time links detail method')
 for(const b of p.bodies)for(const k of Object.keys(b.planetProfile?.surface?.pins||{})){
  if(!lookup.has(k))warnings.push(b.name+' · omitted unresolved surface pin '+k)
 }
 function id(k){
  if(!k)return ''
  if(!ids.has(k))throw Error('Missing legacy reference · '+k)
  return ids.get(k)
 }
 const groups=new Map()
 c.groups=[]
 function common(o){
  const out={id:id(o.id),name:o.name,legacyId:o.id,hidden:!!o.gm,noteEnabled:!!o.note}
  if(o.note)out.legacyNote=o.note
  if(extras.has(o))out.legacyExtras=extras.get(o)
  if(o.group){
   if(!groups.has(o.group)){
    let key='org-'+(groups.size+1)
    while(lookup.has(key)||[...ids.values(),...groups.values()].includes(key))key+='-g'
    groups.set(o.group,key)
    c.groups.push({id:key,name:o.group,legacyNote:o.group})
   }
   out.group=groups.get(o.group)
  }
  return out
 }
 c.systems=p.systems.map(s=>({...common(s),...starRecord(s),...(s.sector?{legacySector:id(s.sector)}:{})}))
 c.locations=p.bodies.filter(b=>!b.drift).map(b=>({...common(b),...bodyRecord(b,k=>lookup.get(k),id)}))
 c.sectors=zones.map(o=>({...common(o),points:o.pts.map(v=>[v.x,v.y]),color:o.color,overlay:!!o.overlay,visible:o.visible!==false,
  ...(o.previousOutline?{previousOutline:o.previousOutline.map(v=>[v.x,v.y])}:{})}))
 c.layers=p.layers||{}
 c.gates=p.edges.map(e=>{
  const a=lookup.get(e.a),b=lookup.get(e.b)
  if(!a||!b)throw Error('Missing endpoint for '+e.id)
  const from=lookup.get(a.sys),to=lookup.get(b.sys)
  return {...common(e),name:e.name||(from.name+' ↔ '+to.name).slice(0,120),source:id(a.sys),target:id(b.sys),sourcePort:id(e.a),targetPort:id(e.b),
   open:e.enabled!==false,auto:!e.manual,wait:Math.round((e.wait||0)*60),direction:e.direction==='ab'?'forward':e.direction==='ba'?'reverse':'both'}
 })
 c.edges=[...new Map(c.gates.map(g=>[pair(g.source,g.target),[g.source,g.target]])).values()]
 const traffic=trafficIndex(c)
 for(const g of c.gates)g.wait=gateTraffic(c,g,g.direction==='reverse'?g.target:g.source,'normal',undefined,traffic).minutes
 const vessels=new Set(p.ships.map(s=>s.id))
 c.people=(p.characters||[]).map(o=>{
  const crew=vessels.has(o.at)&&o.crew!==false
  const person={...common(o),role:o.role||'NPC',job:o.job||'',hp:o.hp??1,max:o.max??1,at:id(o.at),crew}
  if(o.partyId)person.partyId=o.partyId
  if(o.moves?.length){
   person.origin=id(o.origin)
   person.originCrew=!!(crew&&o.at===o.origin)
   const steps=new Map()
   for(const m of o.moves){
    const time=minutes(m.time)
    steps.set(time,{at:id(m.at),time,crew:vessels.has(m.at)&&(m.crew??(crew&&m.at===o.at))})
   }
   person.moves=[...steps.values()].sort((a,b)=>a.time-b.time)
   if(steps.size<o.moves.length)warnings.push(o.name+' · multiple moves in one campaign minute were combined.')
  }
  return person
 })
 c.events=(p.events||[]).map(e=>({...common(e),detail:e.detail||'',category:e.category||'Event',annual:!!e.annual,interrupt:true,time:minutes(e.time),links:(e.links||[e.place]).filter(Boolean).map(id)}))
 c.messages=(p.signals||[]).map(m=>({...common(m),time:minutes(m.time),sent:minutes(m.sent),detail:m.detail||'',from:id(m.links[0]),to:id(m.links[1]),method:m.method==='light'?'direct':m.method||'legacy'}))
 function resting(key){
  const b=lookup.get(key)
  if(!b)throw Error('Missing ship berth '+key)
  return b.drift?{p:vec(b.drift.p),v:vec(b.drift.v,60),since:minutes(b.drift.h)}:{at:id(key)}
 }
 c.fleet=p.ships.map(o=>{
  const from=id(lookup.get(o.home)?.sys||o.home)
  const s={...common(o),hidden:o.gm!==false,...selected(o,['owner','cargo']),from,to:from,start:-1e9,end:-1e9,g:o.g||.3,rest:resting(o.home),past:[]}
  if(!o.legs?.length)return s
  const starts=[...new Set([0,...o.trips||[],o.legs.length])].sort((a,b)=>a-b)
  if(starts.some(k=>!Number.isSafeInteger(k)||k<0||k>o.legs.length))throw Error('Invalid trip marker for '+o.name)
  const retired=new Set()
  for(let j=1;j<starts.length;j++){
   const old=o.legs.slice(starts[j-1],starts[j])
   const legs=old.map(l=>{
    const a=lookup.get(l.a),b=lookup.get(l.b)
    if(!a||!b)throw Error(o.name+' · unresolved travel endpoint '+(!a?l.a:l.b))
    const system=id(a.sys),start=minutes(l.start),end=minutes(l.end)
    if(!['gate','stay','flight'].includes(l.kind))throw Error(o.name+' · unsupported travel stage '+l.kind)
    if(l.kind==='gate'&&!lookup.has(l.edge)&&end<=c.now){
     retired.add(l.edge)
     return {system,start,end,gate:'retired-'+String(l.edge).replace(/[^a-zA-Z0-9-]/g,'-'),to:id(l.a),exit:id(l.b),next:id(b.sys),wait:end-start}
    }
    if(l.kind==='gate')return {system,start,end,gate:id(l.edge),to:id(l.a),exit:id(l.b),next:id(b.sys),wait:end-start}
    if(l.kind==='stay')return {system,start,end,hold:true,to:id(l.a),wait:end-start}
    const from=a.drift?system:id(l.a),to=id(l.destination||l.b)
    const burns=(l.burns||[]).map(b=>({start:b.start*60-720,p:vec(b.p),v:vec(b.v,60),a:vec(b.a,3600),braking:!!b.braking}))
    if(!burns.length||burns[0].start>start+1){
     const p=a.drift?vec(a.drift.p):pathFor(c,from).at(start)
     const arrival=minutes(l.originalEnd??l.arrival??l.end)
     const target=pathFor(c,to).at(arrival),t=Math.max(1,arrival-start)
     const acc=target.map((v,i)=>4*(v-p[i])/(t*t))
     const initial=[{start,p,v:[0,0,0],a:acc,braking:false},{start:start+t/2,p:p.map((v,i)=>(v+target[i])/2),v:acc.map(v=>v*t/2),a:acc.map(v=>-v||0),braking:true}]
     burns.unshift(...initial.filter(b=>b.start<(burns[0]?.start??Infinity)))
    }
    if(burns.length===1&&burns[0].start>start)burns.unshift({...burns[0],start})
    if(burns.length===1)burns.push({...burns[0],start:end})
    burns[0].start=start
    return {from,to,start,end,burns,system,imported:true}
   })
   const last=old.at(-1),end=legs.at(-1)
   const flight={origin:legs[0].from||legs[0].to,destination:end.exit||end.to,g:old.find(l=>l.kind==='flight')?.g||s.g,legs,departure:resting(old[0].a)}
   s.past.push(navigation(s));applyFlight(s,flight)
   if(last.destination||lookup.get(last.b)?.drift){
    const prev={...navigation(s),cut:s.end}
    s.past.push(prev);delete s.flight
    Object.assign(s,{from:s.to,start:s.end,rest:resting(last.b),undoTrip:{system:prev.from,rest:flight.departure}})
   }
  }
  if(retired.size)warnings.push(o.name+' · retained '+retired.size+' retired gates in completed travel history.')
  warnings.push(o.name+' · imported travel times rounded to campaign minutes')
  return s
 })
 const data=validate(setClock(c,c.now))
 return {data,warnings}
}
