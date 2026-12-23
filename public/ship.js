// Ship records live on the same vessels as their itineraries. No second crew,
// docking graph or clock. Old vessels need no migration or invented statistics.
import {fleet,shipKey,catalogue} from './history.js'
import {currentSystem,speed,shipState} from './flight.js'

export const shipFields=['registry','shipClass','builder','lengthM','dryKg','capacityKg','bunks','bays','hull','hullMax','shield','shieldMax']
export const shipSections={condition:'Hull & shields',components:'Components',supplies:'Supplies',manifest:'Cargo & equipment',maintenance:'Maintenance',crew:'Crew & hangar',media:'Images'}
export const writableSections=['condition','components','supplies','manifest','maintenance']
export const supplyKinds=['Fuel','Ammunition','Consumable','Other']
export const itemKinds=['Cargo','Equipment','Spare part','Other']
export const mediaLimit=1800000
const shipName=id=>typeof id==='string'&&id.trim().length>0&&id.length<=120
const ref=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(id)
const sheet=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)
const num=(n,min=0,max=1e9)=>Number.isFinite(n)&&n>=min&&n<=max
const whole=(n,min=0,max)=>Number.isInteger(n)&&num(n,min,max)
const time=t=>whole(t,-1e9)
const list=(a,fn,n=5000)=>Array.isArray(a)&&a.length<=n&&new Set(a).size===a.length&&a.every(fn)
const text=(v,len=120)=>typeof v==='string'&&v.length<=len
const flag=v=>typeof v==='boolean'
const qty=n=>num(n)&&Math.abs(n*1000-Math.round(n*1000))<.0001
export const massFor=manifest=>Math.round((manifest||[]).reduce((sum,r)=>sum+r.qty*r.kg,0)*1000)/1000
export const occupants=(c,s)=>c.people.filter(p=>p.at===shipKey(s))
export const inBay=(c,s)=>fleet(c).filter(v=>v.end<=c.now&&(v.rest?.at||v.flight?.destination)===shipKey(s))
export const health=r=>r.hp===0?'Destroyed':r.offline?'Offline':r.hp<r.max?'Damaged':'Online'

export function checkShips(c,check){
 const people=new Set(c.people.map(p=>p.id))
 let size=0
 const linked=c.people.map(p=>p.partyId).filter(Boolean)
 check(list(linked,sheet),'Each Companion sheet can be linked to just one campaign character.')
 for(const s of fleet(c)){
  for(const k of ['registry','shipClass','builder'])check(s[k]==null||text(s[k]),'Check vessel specifications for '+s.name)
  for(const k of ['lengthM','dryKg','capacityKg'])check(s[k]==null||num(s[k],0,1e12),'Use nonnegative dimensions and capacities for '+s.name)
  for(const k of ['bunks','bays'])check(s[k]==null||whole(s[k]),'Enter whole numbers of bunks and hangar bays.')
  for(const k of ['hull','shield']){
   const max=s[k+'Max']
   check(max==null&&s[k]==null||whole(max,1)&&whole(s[k],0,max),'Enter both current and maximum '+k+' points. Current points cannot exceed maximum.')
  }
  function rows(key,test,max=500){
   const values=s[key]===undefined?[]:s[key]
   check(Array.isArray(values)&&values.length<=max&&new Set(values.map(r=>r?.id)).size===values.length&&values.every(r=>
    r&&ref(r.id)&&shipName(r.name)&&flag(r.secret)&&test(r)),s.name+' · Check '+key+' entries, names and limits.')
  }
  rows('components',r=>text(r.where)&&whole(r.max,1)&&whole(r.hp,0,r.max)&&flag(r.offline))
  rows('manifest',r=>text(r.where)&&itemKinds.includes(r.category)&&whole(r.qty,0,1e6)&&qty(r.kg)&&r.kg<=1e6,2000)
  rows('supplies',r=>supplyKinds.includes(r.category)&&shipName(r.unit)&&qty(r.max)&&r.max>0&&qty(r.qty)&&r.qty<=r.max&&qty(r.low)&&r.low<=r.max)
  rows('posts',r=>text(r.duty,500)&&(!r.person||people.has(r.person)))
  rows('maintenance',r=>time(r.due)&&whole(r.interval,0,365000)&&flag(r.interrupt)&&
   (r.done==null||time(r.done))&&(r.last==null||time(r.last))&&text(r.detail,500))
  rows('shipMedia',r=>['Portrait','Deck plan'].includes(r.kind)&&text(r.image,mediaLimit)&&
   /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(r.image),10)
  check((s.shipMedia||[]).filter(r=>r.kind==='Portrait').length<=1,'Each ship can have one portrait.')
  for(const r of s.shipMedia||[])size+=r.image.length
  const a=s.shipAccess
  if(a!=null)check(['crew','aboard','party','selected'].includes(a.scope)&&
   ['crew','readers','selected'].includes(a.editScope)&&list(a.members,sheet)&&list(a.editors,sheet)&&
   list(a.read,k=>typeof k==='string'&&Object.hasOwn(shipSections,k))&&
   list(a.write,k=>writableSections.includes(k)&&a.read.includes(k)),'Check Player Companion access for '+s.name)
  check(s.shipLog===undefined||Array.isArray(s.shipLog)&&s.shipLog.length<=120&&s.shipLog.every(r=>r&&time(r.time)&&shipName(r.actor)&&text(r.detail,600)),'Check ship activity history.')
 }
 check(size<=12000000,'Ship images exceed 12 MB in the campaign. Remove an image or use a smaller copy.')
}

// Access is tied to the paired sheet, never to a display name or a client-
// supplied role. Only explicit dashboard grants can expose a private vessel.
export function shipPermission(s,p){
 const a=s.shipAccess
 if(!a||!p||!sheet(p.partyId))return null
 const onBoard=p.at===shipKey(s),crew=onBoard&&!!p.crew
 if(!({party:true,crew,aboard:onBoard,selected:a.members.includes(p.partyId)})[a.scope])return null
 const edits={crew,readers:true,selected:a.editors.includes(p.partyId)}[a.editScope]
 return {read:a.read,write:edits?a.write:[]}
}
export function logShip(c,s,detail,actor='GM'){
 s.shipLog=[{time:c.now,actor,detail},...s.shipLog||[]].slice(0,120)
}

// Used for both GM shortcuts and validated Companion actions. Update only
// the allowed scalar of an existing row. Never merge a submitted object.
export function adjustShip(c,s,section,key,value,actor='GM'){
 let change
 if(section==='condition'){
  if(!['hull','shield'].includes(key)||!whole(s[key+'Max'],1)||!whole(value,0,s[key+'Max']))throw Error('Check current points against the maximum.')
  change=(key==='hull'?'Hull':'Shields')+' · '+s[key]+' → '+value
  s[key]=value
 }else{
  if(!['components','manifest','supplies','maintenance'].includes(section))throw Error('Unknown ship control.')
  const r=s[section]?.find(row=>row.id===key)
  if(!r)throw Error('This item is no longer aboard.')
  if(section==='maintenance'){
   if(value!==true||r.done!=null)throw Error('This job has already been completed.')
   if(r.interval){
    const next=c.now+r.interval*1440
    if(!time(next))throw Error('Next service is outside the campaign clock.')
    r.last=c.now;r.due=next
   }else r.done=c.now
   change='Serviced · '+r.name
  }else{
   const part=section==='components',k=part?'hp':'qty'
   if(section==='manifest'?!whole(value,0,1e6):part?!whole(value,0,r.max):!qty(value)||value>r.max)throw Error('Check quantity and limits.')
   const unit=part?' HP':section==='supplies'?' '+r.unit:''
   change=r.name+' · '+r[k]+' → '+value+unit
   r[k]=value
  }
 }
 logShip(c,s,change,actor)
}

function visibility(c,records,key){
 // A public surface site inside a private system or a public gate marker
 // on a classified route is still a private destination.
 let o=records.get(key),depth=0
 if(!o)return false
 while(o){
  if(o.hidden!==false||++depth>32)return false
  if(o.kind==='Gate'&&c.gates?.some(g=>(g.hidden||records.get(g.source)?.hidden||records.get(g.target)?.hidden)&&(g.sourcePort===o.id||g.targetPort===o.id)))return false
  const parent=o.parent||(o.end<=c.now&&(o.rest?.at||o.flight?.destination))
  if(!parent)break
  o=records.get(parent)
  if(!o)return false
 }
 return true
}
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!=null).map(k=>[k,o[k]]))
const fields={
 components:['where','max','hp','offline'],
 supplies:['category','unit','qty','max','low'],
 manifest:['category','where','kg','qty'],
 maintenance:['due','done','last','interval','interrupt','detail'],
 shipMedia:['kind']
}

// One presentation model for GM, exact player preview and authenticated LAN.
// Never spread a campaign record into a response. Portraits and plans travel
// separately on the LAN and are never copied into character saves.
export function shipView(c,s,viewer=null,records=catalogue(c)){
 const gm=!viewer
 const access=gm?{read:Object.keys(shipSections),write:writableSections}:shipPermission(s,viewer)
 if(!access)return null
 const has=k=>access.read.includes(k)
 const show=r=>gm||!r.secret
 const system=currentSystem(s,c.now,c),travel=s.end>c.now
 const dest=s.rest?.at||s.flight?.destination||(travel?s.to:null)
 const place=id=>id&&(gm||visibility(c,records,id))?records.get(id)?.name:undefined
 const moving=shipState(c,s)
 const view={
  name:s.name,...pick(s,['shipClass','builder','registry','lengthM','dryKg','capacityKg','bays','bunks']),
  read:access.read,write:access.write,now:c.now,
  nav:{system:place(system),target:place(dest),status:travel?'In flight':s.rest?.p?'Coasting':dest?'Berthed':'In system',
   ...(travel?{end:s.end,start:s.start}:{}),...(moving?{speed:+speed(moving.v).toFixed(3)}:{})}
 }
 if(gm)Object.assign(view,{key:shipKey(s),owner:s.owner,cargo:s.cargo,hidden:!!s.hidden,shared:!!s.shipAccess,log:s.shipLog||[]})
 if(has('condition'))Object.assign(view,pick(s,['hull','hullMax','shield','shieldMax']))
 for(const [k,props] of Object.entries(fields)){
  if(!has(k==='shipMedia'?'media':k))continue
  view[k]=(s[k]||[]).filter(show).map(r=>pick(r,['id','name',...props,...gm?['secret']:[]]))
 }
 if(has('crew')){
  const visible=p=>gm||p.hidden===false||p===viewer
  view.people=occupants(c,s).filter(visible).map(p=>({name:p.name,crew:!!p.crew,self:p===viewer,...gm?{id:p.id,linked:!!p.partyId,hidden:!!p.hidden}:{}}))
  view.posts=(s.posts||[]).filter(show).map(r=>{
   const p=records.get(r.person),here=p?.at===shipKey(s)&&p.crew
   return {name:r.name,duty:r.duty,assigned:here&&visible(p)?p.name:undefined,self:here&&viewer===p,
    ...gm?{id:r.id,secret:r.secret,away:p&&!here?p.name:undefined}:{}}
  })
  view.docked=inBay(c,s).filter(v=>gm||v.hidden===false).map(v=>({name:v.name,...gm?{id:shipKey(v),hidden:!!v.hidden}:{}}))
 }
 return view
}
