import {period,solar,starMass} from './orbits.js'
import {pair} from './cartography.js'

// Stable IDs keep vault merges and repeated opens of old charts consistent.
function hash(text){
 let h=2166136261
 for(const ch of text)h=Math.imul(h^ch.codePointAt(0),16777619)
 return (h>>>0).toString(36)
}
// A retained terminal should not disclose its former, private destination.
export function secureDetachedPorts(c,prior){
 const used=new Set((c.gates||[]).flatMap(g=>[g.sourcePort,g.targetPort]))
 const secret=new Set(c.systems.filter(s=>s.hidden).map(s=>s.id))
 const ports=new Map((c.locations||[]).map(l=>[l.id,l]))
 for(const g of prior||[]){
  if(!g.hidden&&!secret.has(g.source)&&!secret.has(g.target))continue
  for(const key of [g.sourcePort,g.targetPort]){
   if(key&&!used.has(key)&&ports.has(key))ports.get(key).hidden=true
  }
 }
}
export function populateGates(c,previous,retain=new Set()){
 let added=false
 const bodies=new Map((c.locations||[]).map(b=>[b.id,b]))
 for(const l of bodies.values()){
  const o=l.orbit
  if(l.kind!=='Gate'||!o?.fixed)continue
  const star=c.systems.find(s=>s.id===l.parent)
  const m=star?starMass(star)*solar:bodies.get(l.parent)?.orbit?.mass||0
  o.fixed=false;o.e=0
  if(!m&&!o.days)o.days=365.2569
  o.phase=((o.phase-360*((c.now/1440/period(o,m))%1))%360+360)%360
  added=true
 }
 if(!c.edges.length&&!previous?.gates?.length)return added
 c.gates??=[];c.locations??=[]
 const ids=new Set([c.systems,c.gates,c.locations,c.sectors,c.fleet,c.people,c.events,c.missions,c.sessions,c.sessionNotes,c.messages,c.groups].flatMap(rows=>(rows||[]).map(r=>r.id)))
 const unique=base=>{
  let key=base,i=1
  while(ids.has(key))key=base+'-'+i++
  ids.add(key);return key
 }
 const stars=new Map(c.systems.map(s=>[s.id,s]))
 const known=new Set(c.gates.map(g=>pair(g.source,g.target)))
 for(const [a,b] of c.edges){
  const key=pair(a,b)
  if(known.has(key))continue
  c.gates.push({id:unique('link-'+hash(key)),source:a,target:b,open:true,hidden:false,wait:0,direction:'both',
   name:(stars.get(a).name+' ↔ '+stars.get(b).name).slice(0,120)})
  known.add(key);added=true
 }
 const occupied=new Map()
 function remember(parent,phase){
  if(!occupied.has(parent))occupied.set(parent,[])
  occupied.get(parent).push(phase)
 }
 for(const l of c.locations)if(l.kind==='Gate'&&l.orbit)remember(l.parent,l.orbit.phase)
 const used=new Set()
 for(const g of c.gates)for(const side of ['source','target']){
  const field=side+'Port',host=g[side],other=g[side==='source'?'target':'source']
  if(!g[field]){
   const from=stars.get(host),to=stars.get(other)
   if(!from||!to)continue
   const bearing=(Math.atan2(from.y-to.y,to.x-from.x)*180/Math.PI+360)%360
   let phase=bearing
   const taken=occupied.get(host)||[]
   for(let j=1;j<42&&taken.some(p=>Math.abs((p-phase+540)%360-180)<13);j++)
    phase=(bearing+Math.ceil(j/2)*(j%2?16:-16)+360)%360
   remember(host,phase)
   const id=unique('port-'+hash(g.id+'-'+side))
   g[field]=id
   c.locations.push({id,name:('Gate → '+to.name).slice(0,120),parent:host,kind:'Gate',hidden:false,
    orbit:{fixed:false,a:4.2+Math.floor(taken.length/20)*1.5,e:0,node:0,tilt:0,peri:0,phase,mass:0,days:0}})
   added=true
  }
  used.add(g[field])
 }
 // Retire only automatic markers. Preserve manually created locations and occupied ports.
 if(previous){
  secureDetachedPorts(c,previous.gates)
  const retired=new Set((previous.gates||[]).flatMap(g=>[g.sourcePort,g.targetPort]).filter(id=>id?.startsWith('port-')&&!used.has(id)))
  if(!retired.size)return added
  for(const k of retain)retired.delete(k)
  for(const l of c.locations){
   retired.delete(l.parent)
   if(l.noteEnabled||l.notePath||l.group)retired.delete(l.id)
  }
  for(const p of c.people){
   retired.delete(p.at);retired.delete(p.origin)
   for(const m of p.moves||[])retired.delete(m.at)
  }
  for(const e of [...c.events,...c.missions||[],...c.sessions||[]])for(const k of e.links||[])retired.delete(k)
  for(const m of c.messages||[]){retired.delete(m.from);retired.delete(m.to)}
  for(const s of [c.ship,...(c.fleet||[])])if(s){
   for(const trip of [...s.past||[],s,...s.future||[]]){
    retired.delete(trip.flight?.origin);retired.delete(trip.flight?.destination);retired.delete(trip.rest?.at)
    for(const l of trip.flight?.legs||[]){retired.delete(l.from);retired.delete(l.to);retired.delete(l.exit)}
   }
  }
  if(retired.size)c.locations=c.locations.filter(l=>!retired.has(l.id))
 }
 return added
}
