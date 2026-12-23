import {checkShips} from './ship.js'
import {journalEvents,sharedMissions,validateJournal} from './journal.js'
import {atMinute,itineraries,historyEvents,fleet,shipKey} from './history.js'
import {validateFlight,checkRest,currentSystem} from './flight.js'
import {orbitalKinds,checkOrbit} from './orbits.js'
import {checkAtlas,pair} from './cartography.js'
// Elapsed minutes from 17 March 2342 at noon, independent of host time zone.
export const epoch=Date.UTC(2342,2,17,12)
export const iso=t=>new Date(epoch+t*60000).toISOString().slice(0,16)
export const stamp=t=>new Date(epoch+t*60000).toLocaleString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export function duration(t){
 return [t>=1440?Math.floor(t/1440)+'d':'',t>=60?Math.floor(t/60)%24+'h':'',t%60+'m'].filter(Boolean).join(' ')
}
export function blank(name){
 return {version:3,name,now:0,systems:[],edges:[],people:[],ship:null,missions:[],events:[]}
}
export function occurrence(event,year){
 if(!event.annual)return event
 const d=new Date(epoch+event.time*60000),month=d.getUTCMonth()
 if(year<d.getUTCFullYear())return null
 d.setUTCFullYear(year)
 if(d.getUTCMonth()!==month)return null
 return {...event,time:(d.getTime()-epoch)/60000}
}
export function timeline(c,year=null,after=c.now){
 const rows=[],s=c.ship
 for(const event of c.events){
  if(!event.annual){rows.push(event);continue}
  if(year!==null){
   const e=occurrence(event,year)
   if(e)rows.push(e)
   continue
  }
  let y=new Date(epoch+Math.max(after,event.time)*60000).getUTCFullYear()
  for(let n=0;n<9;n++,y++){
   const e=occurrence(event,y)
   if(e&&e.time>=after){rows.push(e);break}
  }
 }
 rows.push(...historyEvents(c),...journalEvents(c))
 return rows.sort((a,b)=>a.time-b.time)
}
export function preview(c,delta){
 const until=c.now+delta
 if(!Number.isSafeInteger(delta)||!delta||Math.abs(until)>1e9)throw Error('Enter a nonzero interval in whole minutes within the campaign calendar.')
 // Rewinding repositions the clock cursor. Only forward travel fires events.
 if(delta<0)return {end:until,remaining:0,events:[]}
 const due=timeline(c,null,c.now+1).filter(e=>e.time>c.now&&e.time<=until)
 const end=due.find(e=>e.interrupt)?.time??until
 return {end,remaining:until-end,events:due.filter(e=>e.time<=end)}
}
export function progress(c,s=c.ship){
 return s&&(s.to!==s.from||s.flight)&&s.end>s.start?Math.max(0,Math.min(1,(c.now-s.start)/(s.end-s.start))):1
}
export const locationKinds=[...orbitalKinds,'Surface','District','Site']
export function validate(c){
 function check(ok,msg='Invalid v3 campaign data'){if(!ok)throw Error(msg)}
 const str=(x,n=120)=>typeof x==='string'&&x.length<=n
 const int=(x,min=0,max=1e9)=>Number.isSafeInteger(x)&&x>=min&&x<=max
 check(c?.version===3&&str(c.name)&&c.name.trim()&&int(c.now,-1e9))
 if(c.markdown){
  for(const [key,draft] of Object.entries(c.markdown)){
   check(/^[a-zA-Z0-9-]{1,64}$/.test(key)&&str(draft?.original,500000)&&str(draft?.text,500000)&&str(draft?.path,1024),'Check the working copy of '+key)
  }
 }
 const places=c.locations??[]
 check(Array.isArray(places)&&places.length<=100000)
 const ids=new Set(['ship','arrival','session']),stars=new Set(),names=new Set()
 for(const a of [c.groups??[],c.messages??[],c.fleet??[],c.sectors??[],c.gates??[],c.systems,c.people,c.events,c.missions,c.sessions??[],c.sessionNotes??[],c.edges])check(Array.isArray(a)&&a.length<=5000)
 for(const o of [...(c.groups||[]),...(c.messages||[]),...(c.fleet||[]),...(c.sectors||[]),...(c.gates||[]),...c.systems,...places,...c.people,...c.events,...c.missions,...(c.sessions||[]),...(c.sessionNotes||[])]){
  check(str(o.id,64)&&/^[a-zA-Z0-9-]+$/.test(o.id)&&!ids.has(o.id)&&o.id!=="prototype"&&!Object.hasOwn(Object.prototype,o.id)&&str(o.name)&&o.name.trim(),'Every record needs a name and unique ID.')
  ids.add(o.id)
 }
 for(const s of c.systems){
  const name=s.name.trim().toLowerCase()
  check(!names.has(name),'System name already in use.')
  names.add(name);stars.add(s.id)
  check([s.x,s.y].every(x=>Number.isFinite(x)&&Math.abs(x)<=1e5)&&typeof s.hidden==='boolean'&&str(s.type)&&/^[OBAFGKM]$/.test(s.type),'Invalid star coordinates or class.')
 }
 const tree=new Map(places.map(o=>[o.id,o.parent])),byId=new Map(places.map(o=>[o.id,o]))
 for(const o of places){
  check(locationKinds.includes(o.kind),'Unknown location kind for '+o.name)
  if(o.population!=null)check(Number.isSafeInteger(o.population)&&o.population>=0,'Check population for '+o.name)
  if(o.radiusKm!=null)check(Number.isFinite(o.radiusKm)&&o.radiusKm>=0,'Check radius for '+o.name)
  if(o.rings!=null)check(typeof o.rings==='boolean','Check rings for '+o.name)
  if(o.orbit){
   checkOrbit(o.orbit)
   if(o.kind==='Asteroid belt')check(Number.isFinite(o.orbit.width)&&o.orbit.width>0&&o.orbit.width<2*o.orbit.a&&!o.orbit.fixed,'Belt width must be positive and less than twice the orbital radius.')
   else check(o.orbit.width==null,'Only belts have width.')
   const host=byId.get(o.parent)
   check(host?.kind!=='Asteroid belt'&&orbitalKinds.includes(o.kind)&&(!host||host.orbit&&(host.orbit.mass>0||o.orbit.fixed||o.orbit.days>0)),'Choose a mapped parent. A massless parent needs a manual period or fixed position.')
  }
  let k=o.parent,depth=0
  while(tree.has(k)){check(++depth<12,'Check for cyclic or deeply nested locations.');k=tree.get(k)}
  check(stars.has(k),'A location needs a valid host. Check '+o.name)
 }
 const pairs=new Set()
 for(const e of c.edges){
  check(Array.isArray(e)&&e.length===2&&e[0]!==e[1]&&e.every(id=>stars.has(id)),'A gate needs two different systems.')
  const key=[...e].sort().join('/')
  check(!pairs.has(key),'Those systems are already linked.');pairs.add(key)
 }
 checkAtlas(c,ids,stars,pairs,check)
 const used=new Set()
 for(const gate of c.gates||[])for(const side of ['source','target']){
  const key=gate[side+'Port']
  if(!key)continue
  const marker=byId.get(key)
  let root=marker?.parent
  while(tree.has(root))root=tree.get(root)
  check(marker?.kind==='Gate'&&marker.orbit&&root===gate[side]&&!used.has(key),'A gate endpoint must be a unique mapped Gate in its own system.')
  used.add(key)
 }
 for(const s of [...(c.ship?[c.ship]:[]),...(c.fleet||[])]){
  if(s.via&&s.end>c.now)check(c.gates?.some(g=>g.id===s.via&&[g.source,g.target].includes(s.from)&&[g.source,g.target].includes(s.to)),'Keep the gate used by a ship in transit.')
  check(str(s.name)&&s.name.trim()&&stars.has(s.from)&&stars.has(s.to)&&int(s.start,-1e9,1e9)&&int(s.end,s.start),'Check ship name and route.')
  if(s.rest){
   check(!s.flight&&s.from===s.to&&(!s.rest.p||s.end<=c.now),'A resting ship cannot also have an active trip.')
   checkRest(c,s.rest,s.to,check)
  }
  if(s.flight)validateFlight(s.cut==null?c:{...c,now:s.end},s,check)
  else if(s.to!==s.from)check(s.end>s.start&&(c.now>=s.end||pairs.has([s.from,s.to].sort().join('/'))),'Keep the gate link used by the current itinerary.')
 }
 for(const p of c.people)check(str(p.role)&&str(p.job)&&int(p.max,1)&&int(p.hp,0,p.max)&&(p.at===''||tree.has(p.at)||stars.has(p.at)||p.at==='ship'&&c.ship||c.fleet?.some(v=>v.id===p.at)),'Check character location and HP.')
 for(const e of c.events)check((e.annual===undefined||typeof e.annual==='boolean')&&(e.category===undefined||['Event','Birthday','Holiday','Reminder'].includes(e.category))&&int(e.time,-1e9)&&str(e.detail,20000)&&typeof e.interrupt==='boolean','Check the event date and description.')
 validateJournal(c,check)
 const groups=new Set((c.groups||[]).map(o=>o.id))
 const ships=new Set(fleet(c).map(shipKey))
 // A carrier may change berths later. Check each point where a docking edge appears.
 for(const ship of fleet(c)){
  if(ship.pinColor!=null)check(/^#[0-9a-f]{6}$/i.test(ship.pinColor),'Invalid ship pin color.')
  currentSystem(ship,c.now,c)
  for(const v of itineraries(ship)){
   if(ships.has(v.rest?.at||v.flight?.destination))currentSystem(atMinute(ship,v.end),v.end,c)
  }
 }
 if(c.flagship)check(ships.has(c.flagship),'Choose an existing party vessel.')
 checkShips(c,check)
 const validLocation=id=>!id||ships.has(id)||tree.has(id)||stars.has(id)
 for(const o of [...places,...c.people,...fleet(c),...c.systems,...c.events]){
  if(o.group)check(groups.has(o.group),'Missing organization for '+o.name)
  if(o.hidden!=null)check(typeof o.hidden==='boolean','Check visibility for '+o.name)
 }
 for(const p of c.people){
  if(p.characterType!=null)check(['PC','NPC'].includes(p.characterType),'Character type must be PC or NPC.')
  if(p.crew!=null)check(typeof p.crew==='boolean','Use true or false for crew.')
  check(!p.crew||ships.has(p.at),'Assign crew to a ship.')
  check(validLocation(p.origin)&&(p.moves||[]).every((m,i)=>int(m.time,-1e9)&&validLocation(m.at)&&(!m.crew||ships.has(m.at))&&(!i||p.moves[i-1].time<m.time)),'Keep locations used by movement history for '+p.name)
 }
 for(const s of fleet(c)){
  check(s.g==null||Number.isFinite(s.g)&&s.g>=.001&&s.g<=10,'Check ship acceleration.')
  if(s.undoTrip?.rest)checkRest(c,s.undoTrip.rest,s.undoTrip.system,check)
  for(const v of [...s.past||[],...s.future||[]]){
   check(stars.has(v.from)&&stars.has(v.to)&&int(v.start,-1e9)&&int(v.end,v.start),'Invalid trip history for '+s.name)
   if(v.rest)checkRest({...c,now:Math.max(c.now,v.start)},v.rest,v.to,check)
   if(v.flight)validateFlight(v.cut==null?c:{...c,now:v.end},v,check)
  }
 }
 for(const e of c.events)check(!e.links||Array.isArray(e.links)&&e.links.every(k=>ids.has(k)&&(k!=='ship'||c.ship)),'Keep objects linked to '+e.name)
 for(const m of c.messages||[])check(int(m.sent,-1e9)&&int(m.time,m.sent)&&str(m.detail,20000)&&ids.has(m.from)&&ids.has(m.to),'Check message dates and participants.')
 return c
}
// No GM records, identifiers, notes or other fields are serialized to the table.
export function publicMap(c){
 const visible=c.systems.filter(s=>!s.hidden),index=new Map(visible.map((s,i)=>[s.id,i]))
 const ports=new Set(),allowedPorts=new Set(),byId=new Map((c.locations||[]).map(l=>[l.id,l]))
 const gatePairs=new Set(),allowedPairs=new Set()
 const open=(c.gates||[]).filter(g=>{
  const key=pair(g.source,g.target)
  gatePairs.add(key)
  ports.add(g.sourcePort);ports.add(g.targetPort)
  if(g.hidden||!index.has(g.source)||!index.has(g.target))return false
  const markers=[g.sourcePort,g.targetPort].filter(Boolean)
  if(markers.some(k=>byId.get(k)?.hidden))return false
  allowedPairs.add(key)
  for(const k of markers)allowedPorts.add(k)
  return true
 })
 const locations=[],places=new Map()
 for(let level=0;level<12;level++){
  let added=false
  for(const loc of c.locations||[]){
   if(loc.hidden!==false||places.has(loc.id)||ports.has(loc.id)&&!allowedPorts.has(loc.id))continue
   const parent=places.get(loc.parent)
   const system=index.get(loc.parent)??parent?.system
   if(system===undefined)continue
   const row={system,parent:parent?.key??-1,kind:loc.kind,name:loc.name}
   places.set(loc.id,{system,key:locations.length});locations.push(row);added=true
  }
  if(!added)break
 }
 const ships=[]
 let candidates=fleet(c)
 while(candidates.length){
 const waiting=[]
 for(const ship of candidates){
  if(ship.hidden!==false)continue
  const system=index.get(currentSystem(ship,c.now,c))
  if(system==null)continue
  const at=ship.rest?.at||ship.flight?.destination
  if(at&&ship.end<=c.now&&!places.has(at)&&!index.has(at)){waiting.push(ship);continue}
  places.set(shipKey(ship),{system})
  ships.push({system,name:ship.name})
 }
 if(waiting.length===candidates.length)break
 candidates=waiting
 }
 const people=[],shown=new Set()
 for(const p of c.people){
  if(p.hidden!==false)continue
  const system=index.get(p.at)??places.get(p.at)?.system
  if(system!=null){people.push({system,name:p.name});shown.add(p.id)}
 }
 // Only count lanes and sectors which survived the player visibility rules.
 // Their IDs are used here, never sent to the player.
 const sectors=(c.sectors||[]).filter(z=>z.hidden===false&&z.visible!==false)
 for(const record of [...sectors,...open])shown.add(record.id)
 const events=c.events.filter(e=>e.hidden===false&&(e.links||[]).every(k=>index.has(k)||places.has(k)||shown.has(k))).map(e=>({name:e.name,time:e.time,annual:!!e.annual})).sort((a,b)=>a.time-b.time)
 return {now:c.now,systems:visible.map(({name,type,x,y})=>({name,type,x,y})),locations,ships,people,events,missions:sharedMissions(c),
  schematic:visible.map(s=>Number.isFinite(s.u)&&Number.isFinite(s.v)?[s.u,s.v]:null),
  sectors:sectors.map(({name,color,points})=>({name,color,points})),
  edges:c.edges.filter(e=>e.every(id=>index.has(id))&&(!gatePairs.has(pair(...e))||allowedPairs.has(pair(...e)))).map(e=>e.map(id=>index.get(id))),
  gates:open.map(g=>({source:index.get(g.source),target:index.get(g.target),open:g.open,direction:g.direction,wait:g.wait}))}
}
