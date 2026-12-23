import {bodyRecord,starRecord} from './legacy.js'
import {starMass,period,scene} from './orbits.js'
import {inside} from './cartography.js'
import {fleet,itineraries} from './history.js'

export const worldKinds=['Planet','Dwarf planet','Moon','Gas giant','Asteroid']
const fields=['description','formation','radiusKm','planetProfile','envelope','seasonKey','surfaceKind']
export function workshopData(c,s){
 const protectedIds=new Set()
 for(const ship of fleet(c))for(const v of itineraries(ship)){
  protectedIds.add(v.rest?.at)
  for(const leg of v.flight?.legs||[])for(const key of ['from','to','exit'])protectedIds.add(leg[key])
 }
 for(const p of c.people){protectedIds.add(p.at);protectedIds.add(p.origin);for(const m of p.moves||[])protectedIds.add(m.at)}
 for(const g of c.gates||[]){protectedIds.add(g.sourcePort);protectedIds.add(g.targetPort)}
 for(const e of [...c.events,...c.missions||[],...c.sessions||[]])for(const id of e.links||[])protectedIds.add(id)
 for(const m of c.messages||[]){protectedIds.add(m.from);protectedIds.add(m.to)}
 const applies=c.sectors?.some(z=>z.overlay&&/\brelics?\b/i.test(z.name)&&inside(z.points,s))
 const active=scene(c,s),all=new Set(active.map(o=>o.id))
 const bodies=[]
 for(const b of active.slice(1)){
  const o=b.orbit,days=period(o,b.host.mass)
  const type=b.kind==='Asteroid belt'?'Belt':b.kind==='Gas giant'?'Planet':b.kind
  bodies.push({id:b.id,name:b.name,sys:s.id,parent:b.parent===s.id?'':b.parent,type,group:b.group,
   r:o.a,m:o.mass,a:o.phase-(o.retro?-1:1)*180/days,period:o.fixed?0:days,retro:!!o.retro,ecc:o.e,peri:o.peri,fixed:o.fixed,
   note:b.noteEnabled===false?'':b.id,gm:!!b.hidden,
   ...Object.fromEntries(fields.filter(k=>b[k]!=null).map(k=>[k,b[k]]))})
 }
 for(const b of c.locations)if(!b.orbit&&all.has(b.parent)&&b.parent!==s.id){
  bodies.push({type:'Station',surfaceKind:b.surfaceKind||b.kind,name:b.name,id:b.id,parent:b.parent,sys:s.id,gm:!!b.hidden,note:b.noteEnabled===false?'':b.id,r:0,a:0,m:0,period:0})
 }
 return {systems:[{id:s.id,name:s.name,x:s.x,y:s.y,m:starMass(s),spectral:s.type,population:s.population||0,
  kind:s.settlement==='Colony'?'colony':s.settlement==='Outpost'?'outpost':'outer',unsuitable:s.habitable==='None',
  survey:s.survey,blank:!!s.blank,gm:!!s.hidden,note:s.noteEnabled===false?'':s.id}],
  bodies,protected:[...protectedIds].filter(id=>all.has(id)),time:(c.now+720)/60,overlays:applies?[{id:'relics',applies:true}]:[]}
}
export function integrate(c,payload,{existing,original,notes=false,hidden=false,x,y,name,uuid=()=>crypto.randomUUID()}){
 const {system,bodies}=payload
 c.locations??=[]
 if(!system||!Array.isArray(bodies)||!bodies.length&&!system.survey)throw Error('Finish generating a system first.')
 const previous=new Map(original?.bodies.map(b=>[b.id,b])||[])
 const kept=new Set(bodies.map(b=>b.id))
 const star=existing?c.systems.find(s=>s.id===existing):null
 if(existing&&(!star||system.id!==star.id))throw Error('The system changed while the survey was open.')
 const sid=star?.id||uuid()
 const lookup=new Map([[system.id,system]])
 const ids=new Map([[system.id,sid]])
 for(const b of bodies){
  if(!b.id||lookup.has(b.id)||b.sys!==system.id)throw Error('Invalid survey hierarchy.')
  lookup.set(b.id,b);ids.set(b.id,previous.has(b.id)?b.id:uuid())
 }
 const key=id=>ids.get(id)
 if(star){
  if(JSON.stringify(original.systems[0].survey)!==JSON.stringify(system.survey)||system.m!==original.systems[0].m||system.population!==original.systems[0].population){
   const {type,mass,population,settlement,habitable,survey}=starRecord(system)
   Object.assign(star,{type,mass,population,settlement,habitable,survey,blank:false})
  }
  if(system.note)star.noteEnabled=true
  const protectedIds=new Set(original.protected)
  c.locations=c.locations.filter(b=>{
   if(!previous.has(b.id)||kept.has(b.id))return true
   if(protectedIds.has(b.id)||b.noteEnabled!==false||b.planetProfile||b.group||b.hidden||!['Planet','Moon','Gas giant'].includes(b.kind))throw Error('Keep the linked body '+b.name+'.')
   return false
  })
 }else{
  c.systems.push({id:sid,name:name||system.name,...starRecord(system),x,y,u:x,v:y,hidden,noteEnabled:!!system.note||notes})
 }
 const current=new Map(c.locations.map(b=>[b.id,b]))
 for(const b of bodies){
  const id=key(b.id),o=current.get(id)
  const record=bodyRecord(b,id=>lookup.get(id),key)
  if(notes&&record.planetProfile)record.planetProfile={...record.planetProfile,publish:true}
  if(o){
   // The 2D studio cannot alter an existing 3D orbit or its parent.
   if(record.planetProfile)o.planetProfile=record.planetProfile
   if(b.note)o.noteEnabled=true
   if(b.description)o.description=b.description
   continue
  }
  const label=name&&name!==system.name&&b.name.startsWith(system.name+' ')?name+b.name.slice(system.name.length):b.name
  c.locations.push({id,name:label,hidden:!!b.gm||hidden,noteEnabled:notes||!!b.note,...record,...(b.envelope?{envelope:true}:{})})
 }
 return sid
}
export function openWorkshop({mode,key,original,file,done,close,notify}){
 const host=document.createElement('section')
 host.id='workshop'
 host.innerHTML='<div class="spread"><div><b>STARMAP</b> / Survey workspace <span id="surveyStatus"></span></div><div class="actions"><button class="btn" id="exitSurvey">Cancel</button><button class="primary" id="applySurvey" disabled>'+(original?'Apply to campaign':'Choose map position')+'</button></div></div><iframe title="Survey workspace" sandbox="allow-scripts allow-forms allow-modals allow-downloads" src="/survey.html"></iframe>'
 const frame=host.querySelector('iframe')
 const status=host.querySelector('#surveyStatus'),apply=host.querySelector('#applySurvey')
 const post=(op,data={})=>frame.contentWindow.postMessage({studio:3,op,...data},'*')
 const finish=()=>{window.removeEventListener('message',receive);host.remove();close()}
 function receive(e){
  if(e.source!==frame.contentWindow||e.data?.studio!==3)return
  const {op,system,bodies,message,changed}=e.data
  try{
   if(op==='loaded'){
    if(file)post('import',{payload:file})
    else post('start',{payload:original,mode,key})
   }
   if(op==='editing')apply.disabled=true
   if(op==='ready'){
    apply.disabled=!changed
    status.textContent=changed?' · Changes ready to apply':''
   }
   if(op==='cancel')finish()
   if(op==='error')throw Error(message)
   if(op==='commit'||op==='imported'){
    done({system,bodies});finish()
   }
  }catch(error){
   if(file){finish();notify(error.message)}
   else status.textContent=error.message
  }
 }
 window.addEventListener('message',receive)
 host.querySelector('#exitSurvey').onclick=()=>{if(apply.disabled||confirm('Discard this survey workspace?'))finish()}
 apply.onclick=()=>post('commit')
 document.body.append(host)
}
