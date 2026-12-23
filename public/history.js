// Ship itineraries use AU and integer campaign minutes. A ship's top-level
// navigation fields describe the clock cursor. Past and future are ordered
// snapshots, each holding just an itinerary, never nested copies of a ship.
import {applyFlight,stopTrip,retarget,rebook} from './flight.js'

export const fleet=c=>[...(c.ship?[c.ship]:[]),...(c.fleet||[])]
export const shipKey=s=>s.id||'ship'
export const aboard=(c,key)=>fleet(c).find(s=>shipKey(s)===key)
export const partyShipKey=c=>c.flagship||(c.ship?'ship':undefined)
export const pinnedShip=(c,s)=>s.pinned||shipKey(s)===partyShipKey(c)
export const allRecords=c=>[...c.systems,...(c.locations||[]),...fleet(c),...c.people,...(c.groups||[]),...(c.sectors||[]),...(c.gates||[]),...c.events,...c.missions,...(c.sessions||[]),...(c.sessionNotes||[])]
export const catalogue=c=>new Map(allRecords(c).map(r=>[shipKey(r),r]))
export const families=['systems','locations','people','groups','fleet','sectors','gates','events','messages','missions','sessions','sessionNotes']
export const navigationKeys=['from','to','start','end','via','flight','rest','undoTrip','cut','scheduled']
export const navigation=s=>Object.fromEntries(navigationKeys.filter(k=>s[k]!==undefined).map(k=>[k,s[k]]))
export function reberth(c,s,system,at){
 if(s.end>c.now||s.future?.length)throw Error('End or undo active and scheduled trips before changing berth.')
 const prev=navigation(s)
 if(!s.past?.length&&!s.flight&&!s.rest?.p&&s.from===s.to)prev.start=prev.end=-1e9
 ;(s.past??=[]).push(prev)
 adopt(s,{from:system,to:system,start:c.now,end:c.now,rest:{at}})
}
function adopt(s,value){
 for(const k of navigationKeys)delete s[k]
 Object.assign(s,navigation(value))
}
export function itineraries(s){
 return [...(s.past||[]),navigation(s),...(s.future||[])]
}
function beforeFirst(s){
 const at=s.flight?.origin
 return {from:s.from,to:s.from,start:-1e9,end:-1e9,...(at?{rest:s.flight.departure||{at}}:{})}
}
export function atMinute(s,time){
 const earlier=s.start>time&&(s.flight||s.from!==s.to||s.past?.length||s.rest?.p)
 if(!earlier&&!(s.future?.[0]?.start<=time))return s
 const all=itineraries(s)
 if(all[0].start>time)all.unshift(beforeFirst(all[0]))
 const i=all.findLastIndex(v=>v.start<=time)
 const next={...s,past:all.slice(0,i),future:all.slice(i+1)}
 adopt(next,all[i])
 return next
}
export function individual(p,time){
 if(!p.moves?.length)return p
 const move=p.moves.findLast(m=>m.time<=time)
 const at=move?.at??p.origin??'',crew=move?.crew??p.originCrew??false
 return p.at===at&&p.crew===crew?p:{...p,at,crew}
}
export function move(p,at,time,crew=false){
 const current=individual(p,time)
 if(current.at===at&&!!current.crew===!!crew)return
 p.origin??=p.at
 p.originCrew??=!!p.crew
 p.moves=(p.moves||[]).filter(m=>m.time!==time)
 p.moves.push({time,at,crew:!!crew})
 p.moves.sort((a,b)=>a.time-b.time)
 p.at=at;p.crew=!!crew
}
export function setClock(c,time){
 const copy={...c,now:time,ship:c.ship?atMinute(c.ship,time):null,people:c.people.map(p=>individual(p,time))}
 if(c.fleet)copy.fleet=c.fleet.map(s=>atMinute(s,time))
 return copy
}
export function assignTrip(c,s,flight){
 const next={}
 applyFlight(next,structuredClone(flight))
 const booked=s.future?.at(-1)||s
 if(booked.end>next.start)throw Error(s.name+' is still travelling at departure.')
 const berth=booked.flight?.destination||booked.rest?.at
 if(berth&&berth!==flight.origin)throw Error(s.name+' is at a different berth.')
 if(next.start>c.now){
  if(!s.future?.length&&!s.flight&&!s.rest&&s.from===s.to)s.rest={at:flight.origin}
  ;(s.future??=[]).push(navigation(next))
  return
 }
 if(s.flight||s.rest||s.from!==s.to){
  s.past??=[]
  s.past.push(navigation(s))
 }
 adopt(s,next)
}
export function reviseThrust(c,s,g,propagate=true){
 const next={...s}
 if(s.cut!=null)throw Error('This flight ended early. Undo the ended trip before rewriting its history.')
 const active=s.flight&&s.end>c.now
 if(active)applyFlight(next,retarget(c,s,g))
 const queue=s.future||[]
 if(!active&&!queue.length)throw Error('No upcoming burns.')
 if(!queue.length)return next
 if(!propagate&&active){
  if(next.end>queue[0].start)throw Error('Arrival would overlap the next departure. Include the later trips or increase thrust.')
  return next
 }
 let prior=next.end,original=s.end
 next.future=queue.map((old,i)=>{
  if(!old.flight||old.cut!=null)throw Error('A later recorded stop must be undone before recalculating these burns.')
  const start=prior+old.start-original
  const entry={}
  applyFlight(entry,rebook(c,old.flight,start,propagate||!i?g:old.flight.g))
  prior=entry.end;original=old.end
  return navigation(entry)
 })
 return next
}
export function finishTrip(c,s,undo=false){
 if(undo){
  if(s.future?.length){
   const last=s.future.pop()
   if(last.undoTrip&&s.future.at(-1)?.cut!=null)s.future.pop()
   else if(last.undoTrip&&s.cut!=null){
    if(s.past?.length)adopt(s,s.past.pop())
    else{delete s.cut;stopTrip(c,s,true)}
   }
   return
  }
  if(s.undoTrip&&s.past?.at(-1)?.cut!=null)s.past.pop()
  if(s.past?.length){
   adopt(s,s.past.pop())
   return
  }
  stopTrip(c,s,true)
  return
 }
 delete s.future
 const saved=navigation(s)
 stopTrip(c,s)
 saved.cut=c.now
 s.past??=[]
 s.past.push(saved)
}
export function historyEvents(c){
 const rows=[],names=catalogue(c)
 for(const s of fleet(c)){
  const key=shipKey(s)
  for(const m of s.maintenance||[])if(m.done==null)rows.push({
   id:key,ref:key,name:'Service · '+m.name,detail:s.name,time:m.due,interrupt:m.interrupt,maintenance:true
  })
  for(const v of itineraries(s)){
   if(!v.flight&&v.from===v.to)continue
   const id=key==='ship'?'arrival':'arrival:'+key
   if(v.cut!=null)rows.push({id,ref:key,name:'Trip ended · '+s.name,detail:names.get(v.from)?.name||'',time:v.cut,interrupt:false})
   if(v.flight&&v.start!==v.cut)rows.push({id,ref:key,name:'Departure · '+s.name,detail:names.get(v.flight.origin)?.name||'',time:v.start,interrupt:false,milestone:true})
   if(v.cut==null)rows.push({id,name:'Arrival at '+(names.get(v.to)?.name||'destination'),detail:s.name,time:v.end,interrupt:true,ref:key})
   if(v.flight){
    for(const leg of v.flight.legs){
     if(leg.end>=v.end||leg.end>=(v.cut??Infinity))continue
     const action=leg.gate?'Gate transit':leg.hold?'Departure':'Reached'
     rows.push({id,ref:key,name:action+' · '+(names.get(leg.exit||leg.to)?.name||s.name),detail:s.name,time:leg.end,interrupt:false,milestone:true})
    }
   }
  }
 }
 for(const p of c.people)for(const m of p.moves||[]){
  rows.push({id:p.id,name:p.name+' → '+(names.get(m.at)?.name||'Unplaced'),detail:m.crew?'Crew assignment':'Movement',time:m.time,interrupt:false,ref:p.id})
 }
 for(const msg of c.messages||[]){
  const id=msg.id
  rows.push({id,name:'Sent · '+msg.name,detail:msg.detail,time:msg.sent,interrupt:false,ref:id},
    {id,name:'Delivered · '+msg.name,detail:msg.detail,time:msg.time,interrupt:true,ref:id})
 }
 return rows
}
