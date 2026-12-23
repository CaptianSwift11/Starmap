import {aboard,atMinute} from './history.js'
import {gateTraffic,trafficIndex} from './traffic.js'
import {AU,position,solar,starMass} from './orbits.js'

// AU and minutes in the local stellar frame. The clock stops on integer minutes.
export const gravity=9.80665*60**2/(AU*1000)
export const speed=v=>Math.hypot(...v)*AU/60
const add=(p,v,t=1)=>p.map((n,i)=>n+v[i]*t)
const norm=v=>Math.hypot(...v)
const zero=()=>[0,0,0]
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0)
export function navigationIndex(c){
 return {locations:new Map((c.locations||[]).map(l=>[l.id,l])),stars:new Map(c.systems.map(s=>[s.id,s]))}
}
export function pathFor(c,key,index,depthShip=0){
 const ship=aboard(c,key)
 if(ship){
  if(depthShip>32)throw Error('Circular ship berth.')
  const systemAt=t=>currentSystem(atMinute(ship,t),t,c)
  const state=t=>{
   const frame={...c,now:t}
   return shipState(frame,atMinute(ship,t),depthShip+1)||pathFor(frame,systemAt(t)).state(t)
  }
  return {star:systemAt(c.now),systemAt,at:t=>state(t).p,state}
 }
 const chain=[];let depth=0
 while(key){
  if(++depth>12)throw Error('Invalid location ancestry.')
  const body=index?index.locations.get(key):c.locations?.find(l=>l.id===key)
  if(!body)break
  if(!body.orbit&&['Surface','District','Site'].includes(body.kind)&&!chain.length){key=body.parent;continue}
  if(!body.orbit||body.orbit.width||chain.length>=12)throw Error('Choose a mapped body or gate.')
  chain.unshift(body.orbit);key=body.parent
 }
 const star=index?index.stars.get(key):c.systems.find(s=>s.id===key)
 if(!star)throw Error('Missing system for navigation.')
 const mass=starMass(star)*solar
 if(!chain.length)chain.push({a:1,e:0,tilt:0,phase:0,peri:0,node:0,mass:0,days:0,fixed:false})
 function at(t){
  let p=zero(),m=mass
  for(const o of chain){p=add(p,position(o,t,m));m=o.mass}
  return p
 }
 return {star:key,at,state(t){
  const h=.001
  return {p:at(t),v:add(at(t+h),at(t-h),-1).map(v=>v/(2*h))}
 }}
}
export function burnState(leg,time){
 const b=leg.burns.findLast(b=>b.start<=time)||leg.burns[0]
 const t=Math.max(0,Math.min(leg.end,time)-b.start)
 return {p:add(add(b.p,b.v,t),b.a,t*t/2),v:add(b.v,b.a,t),g:norm(b.a)/gravity,braking:b.braking}
}
function solve(state,goal,start,request,prior){
 const {p,v}=state
 const left=prior?prior.end-start:0
 // A final braking burn is already an exact rendezvous. Lowering the setting
 // cannot safely shorten it. Keep the outstanding velocity change intact.
 if(left&&state.braking&&request<=state.g+1e-8)return prior
 function candidate(t,override=false){
  const end=goal.state(start+t),delta=add(end.p,p,-1)
  let best
  for(let i=1;i<40;i++){
   const t1=t*i/40,t2=t-t1
   // Integrate two linear velocity ramps and solve for their shared velocity.
   const peak=delta.map((d,j)=>(2*d-v[j]*t1-end.v[j]*t2)/t)
   const a=peak.map((n,j)=>(n-v[j])/t1),b=peak.map((n,j)=>(end.v[j]-n)/t2)
   const g1=norm(a)/gravity,g2=norm(b)/gravity
   const braking=dot(a,add(peak,end.v,-1))<=0
   if(override&&g1>request&&!braking)continue
   const demand=Math.max(g1,g2)
   if(!best||demand<best.demand)best={demand,t,t1,peak,a,b,braking}
  }
  return best
 }
 const initial=goal.state(start)
 const distance=norm(add(initial.p,p,-1)),relative=norm(add(v,initial.v,-1))
 const limit=left&&relative>1e-14?Math.min(1e8,Math.max(left,Math.ceil(2*distance/relative))):1e8
 let hi=Math.min(limit,Math.max(1,Math.ceil(Math.sqrt(distance/(request*gravity))))),lo=0
 let best=candidate(hi)
 while(best.demand>request&&hi<limit){
  lo=hi;hi=Math.min(limit,Math.ceil(hi*1.2));best=candidate(hi)
 }
 if(best.demand<=request){
  while(hi-lo>1){
   const mid=Math.floor((hi+lo)/2),trial=candidate(mid)
   if(trial.demand<=request){hi=mid;best=trial}else lo=mid
  }
 }else{
  if(!left)throw Error('This journey exceeds the campaign clock. Try a higher acceleration.')
  best=null
  for(let i=0;i<=48;i++){
   const trial=candidate(Math.round(left+(limit-left)*i/48),true)
   if(trial&&(!best||trial.demand<best.demand))best=trial
  }
  // A fast satellite can move across our approach before the next possible
  // rendezvous. Search later windows without overriding G for steering.
  if(!best){
   let later=limit
   for(let i=0;i<160&&later<1e8;i++){
    later=Math.min(1e8,Math.ceil(later*1.1))
    const trial=candidate(later)
    if(trial.demand<=request){best=trial;break}
   }
  }
  if(!best)throw Error('That change would require extra thrust for steering. Try a higher acceleration.')
 }
 const {t,t1,peak,a,b,braking}=best
 const burns=(prior?.burns||[]).filter(b=>b.start<start)
 burns.push({start,p,v,a,braking},{start:start+t1,p:add(p,add(v,peak),t1/2),v:peak,a:b,braking:true})
 return {start:prior?.start??start,end:start+t,burns}
}
export function activeLeg(ship,now){
 return ship.flight?.legs.find(l=>now>=l.start&&now<l.end)
}
export function currentSystem(ship,now,c,depth=0){
 if(depth>32)throw Error('A ship cannot berth inside itself or its own passengers.')
 const berth=ship.rest?.at||(now>=ship.end&&ship.flight?.destination)
 const carrier=c&&berth&&aboard(c,berth)
 if(carrier)return currentSystem(atMinute(carrier,now),now,c,depth+1)
 return activeLeg(ship,now)?.system??(ship.end<=now?ship.to:ship.from)
}
export function shipState(c,ship,depth=0){
 const leg=activeLeg(ship,c.now)
 if(leg?.burns)return {...burnState(leg,c.now),leg}
 const drift=ship.rest
 if(drift?.p)return {p:add(drift.p,drift.v,c.now-drift.since),v:drift.v,coasting:true,g:0}
 const at=leg?.to||ship.flight?.destination||drift?.at
 if(!at)return null
 return {...pathFor(c,at,null,depth).state(c.now),leg,g:0,braking:false,at}
}
export function routes(c,origin,profile='normal'){
 const graph=new Map(),traffic=trafficIndex(c)
 for(const gate of c.gates||[]){
  if(!gate.open||!gate.sourcePort||!gate.targetPort)continue
  for(const reverse of [false,true]){
   if(gate.direction!=='both'&&gate.direction!==(reverse?'reverse':'forward'))continue
   const [a,b]=reverse?['target','source']:['source','target']
   const hop={system:gate[a],next:gate[b],to:gate[a+'Port'],exit:gate[b+'Port'],gate:gate.id,wait:gateTraffic(c,gate,gate[a],profile,undefined,traffic).minutes}
   if(!graph.has(hop.system))graph.set(hop.system,[])
   graph.get(hop.system).push(hop)
  }
 }
 const paths=new Map([[origin,[]]])
 for(const [key,path] of paths)for(const hop of graph.get(key)||[]){
  if(!paths.has(hop.next))paths.set(hop.next,[...path,hop])
 }
 return {paths,graph}
}
function checkG(g){
 if(!Number.isFinite(g)||g<.001||g>10)throw Error('Choose between 0.001 and 10 G.')
}
function append(c,legs,step,from,start,g,initial){
 const {system,to}=step
 if(from!==to){
  const target=pathFor(c,to),source=pathFor(c,from)
  if(source.star!==system||target.star!==system)throw Error('Route crosses systems without a gate.')
  const result=solve(initial||source.state(start),target,start,g)
  if(target.systemAt&&target.systemAt(result.end)!==system)throw Error('The target ship changes systems before arrival. Choose another departure time.')
  legs.push({system,from,to,...result});start=result.end
 }
 if(step.gate){
  legs.push({...step,start,end:start+step.wait})
  return {from:step.exit,start:start+step.wait}
 }
 return {from:to,start}
}
export function plan(c,origin,path,destination,g,rest){
 checkG(g)
 const legs=[]
 const initial=rest?.p?shipState(c,{rest}):null
 let from=origin,start=c.now
 for(const hop of path)({from,start}=append(c,legs,hop,from,start,g,legs.length?null:initial))
 const system=pathFor(c,destination).star
 if(destination!==from)append(c,legs,{system,to:destination},from,start,g,legs.length?null:initial)
 if(!legs.length)throw Error('Choose a different destination.')
 return {origin,destination,g,legs,...(rest?{departure:rest}:{})}
}
export function retarget(c,ship,g){
 checkG(g)
 const flight=ship.flight,legs=[]
 let time=c.now
 for(const old of flight.legs){
  if(old.end<=c.now){legs.push(old);continue}
  if(old.start<=c.now){
   if(old.gate||old.hold)legs.push(old)
   else legs.push({...old,...solve(burnState(old,c.now),pathFor(c,old.to),c.now,g,old)})
  }else if(old.gate||old.hold)legs.push({...old,start:time,end:time+old.wait})
  else append(c,legs,old,old.from,time,g)
  time=legs.at(-1).end
 }
 return {...flight,g,legs}
}
// Recompute a booked route at a different epoch without swapping the
// selected lanes, losing dwell times, or substituting today's ephemeris.
export function rebook(c,f,start,g){
 checkG(g)
 const legs=[]
 for(const leg of f.legs){
  if(leg.gate||leg.hold){
   legs.push({...leg,start,end:start+leg.wait})
  }else{
   const initial=!legs.length&&f.departure?.p?shipState({...c,now:start},{rest:f.departure}):null
   append(c,legs,leg,leg.from,start,g,initial)
  }
  start=legs.at(-1).end
 }
 return {...f,g,legs}
}
export function applyFlight(ship,flight){
 const last=flight.legs.at(-1)
 Object.assign(ship,{from:flight.legs[0].system,to:last.next||last.system,start:flight.legs[0].start,end:last.end,flight})
 delete ship.via;delete ship.rest;delete ship.undoTrip
}
export function validateFlight(c,s,check){
 const f=s.flight
 checkG(f.g)
 check(Array.isArray(f.legs)&&f.legs.length>0&&f.legs.length<=10000,'Invalid itinerary.')
 let time=s.start,system=s.from,body=f.origin
 const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
 for(const l of f.legs){
  check(l.system===system&&l.start===time&&Number.isSafeInteger(l.end)&&l.end>=time,'Invalid flight timing.')
  if(l.hold){
   check(l.to===body&&l.end-l.start===l.wait,'Invalid stop duration.')
  }else if(l.gate){
   const g=c.gates?.find(g=>g.id===l.gate)
   if(l.end>c.now||l.start>c.now)check(g&&l.wait===l.end-l.start&&[g.sourcePort,g.targetPort].includes(l.to)&&[g.sourcePort,g.targetPort].includes(l.exit),'Keep the gate and its endpoints until transit is complete.')
   check(l.to===body,'Missing gate approach.')
   system=l.next;body=l.exit
  }else{
   check(l.from===body&&Array.isArray(l.burns)&&l.burns.length>=2&&l.burns[0].start===time&&l.burns.every(b=>vec(b.p)&&vec(b.v)&&vec(b.a)&&Number.isFinite(b.start)),'Invalid flight burns.')
   if(l.end>c.now&&!l.imported){
    const goal=pathFor(c,l.to),target=goal.state(l.end),finish=burnState(l,l.end)
    check((goal.systemAt?.(l.end)??goal.star)===system&&norm(add(finish.p,target.p,-1))<1e-6&&norm(add(finish.v,target.v,-1))<1e-7,'Keep destination orbits unchanged during flight.')
   }
   body=l.to
  }
  time=l.end
 }
 check(f.destination===body&&system===s.to&&time===s.end&&(aboard(c,body)||pathFor(c,body).star===system),'Check the final docking location.')
}

// Ending a powered leg releases the ship into inertial motion. A gate hold
// instead remains attached to the entry marker until another departure.
export function stopTrip(c,s,undo=false){
 const f=s.flight
 const origin=f?{system:s.from,rest:f.departure||{at:f.origin}}:s.undoTrip
 if(!origin&&s.from===s.to)throw Error('No trip to undo.')
 let system,rest
 if(undo){
  system=origin?.system??s.from
  rest=origin?.rest
  delete s.undoTrip
 }else{
  const leg=activeLeg(s,c.now)
  if(!leg)throw Error('There is no active flight to end.')
  system=leg.system
  const {p,v,at}=shipState(c,s)
  rest=at?{at}:{p,v,since:c.now}
  s.undoTrip=origin
 }
 delete s.flight;delete s.via;delete s.rest
 if(rest)s.rest=rest
 Object.assign(s,{from:system,to:system,start:c.now,end:c.now})
}
export function checkRest(c,rest,system,check){
 if(rest.at){
  check(aboard(c,rest.at)||pathFor(c,rest.at).star===system,'Keep the ship’s berth in its system.')
 }else{
  check(Number.isSafeInteger(rest.since)&&rest.since<=c.now&&[rest.p,rest.v].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)),'Invalid coasting position or velocity.')
 }
}

// Arrival-time search is done over gate endpoints, not just system names.
// Each endpoint can have a different crossing direction, wait and approach.
export function autoPlan(c,origin,stops,g,{delay=0,dwell=0,preference='fast',profile='normal',rest}={}){
 checkG(g)
 if(!stops.length||!Number.isSafeInteger(delay)||!Number.isSafeInteger(dwell)||delay<0||dwell<0)throw Error('Choose stops and non-negative whole minutes.')
 const legs=[],index=navigationIndex(c),{graph}=routes(c,'',profile)
 const pathCache=new Map()
 function at(id){
  if(!pathCache.has(id))pathCache.set(id,pathFor(c,id,index))
  return pathCache.get(id)
 }
 let start=c.now+delay,from=origin
 for(const [i,dest] of stops.entries()){
  const star=at(dest).star,arrivalOnly=index.stars.has(dest)
  if(from===dest||arrivalOnly&&star===at(from).star)throw Error('Choose a different stop, or a destination within the current system.')
  const initial=!legs.length&&rest?.p?shipState({...c,now:start},{rest}):null
  const seen=new Set(),best=new Map()
  const earlier=(a,b)=>!b||(preference==='few'&&a.count!==b.count?a.count<b.count:a.time<b.time)
  const offer=(id,value)=>{if(!seen.has(id)&&earlier(value,best.get(id)))best.set(id,value)}
  offer(from,{time:start,count:0,hops:[]})
  let path,end
  while(best.size){
   let key,cur
   for(const [id,value] of best)if(earlier(value,cur)){key=id;cur=value}
   best.delete(key);seen.add(key)
   const sys=at(key).star
   if(key===dest||arrivalOnly&&sys===star){path=cur.hops;end=key;break}
   const p=key===from&&initial?initial.p:at(key).at(cur.time)
   function estimate(id){
    if(key===id)return 0
    let dt=0
    for(let j=0;j<4;j++)dt=2*Math.sqrt(norm(add(at(id).at(cur.time+dt),p,-1))/(g*gravity))
    return Math.ceil(dt)
   }
   if(sys===star)offer(dest,{...cur,time:cur.time+estimate(dest)})
   for(const hop of graph.get(sys)||[]){
    if(seen.has(hop.exit))continue
    offer(hop.exit,{time:cur.time+estimate(hop.to)+hop.wait,count:cur.count+1,hops:[...cur.hops,hop]})
   }
  }
  if(!path)throw Error('No open route to the selected stop.')
  const trip=plan({...c,now:start},from,path,end,g,legs.length?null:rest)
  legs.push(...trip.legs)
  start=legs.at(-1).end;from=end
  if(i<stops.length-1&&dwell){
   legs.push({system:star,hold:true,to:from,start,end:start+dwell,wait:dwell})
   start+=dwell
  }
 }
 if(start>1e9)throw Error('Trip exceeds the campaign date range.')
 return {origin,destination:from,g,legs,profile,preference,...(rest?{departure:rest}:{})}
}
