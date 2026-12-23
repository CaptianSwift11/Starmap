import {AU} from './orbits.js'
import {pathFor,shipState,currentSystem,navigationIndex} from './flight.js'
import {separation} from './measure.js'
import {catalogue,aboard} from './history.js'

const minutePerAU=AU/299792.458/60
export function endpoint(c,key){
 const person=c.people.find(p=>p.id===key)
 if(person)key=person.at
 if(!key)throw Error('Choose a placed person or location.')
 const ship=aboard(c,key)
 if(ship)return {system:currentSystem(ship,c.now,c),p:shipState(c,ship)?.p||[0,0,0]}
 if(c.systems.some(s=>s.id===key))return {system:key,p:[0,0,0]}
 const path=pathFor(c,key)
 return {system:path.star,p:path.at(c.now)}
}
export function transmission(c,from,to,method){
 if(!from||!to||from===to)throw Error('Choose a different sender and recipient.')
 const a=endpoint(c,from),b=endpoint(c,to),names=catalogue(c)
 const describe=(minutes,hops=[])=>{
  const time=c.now+Math.ceil(minutes)
  if(!Number.isFinite(time)||time>1e9)throw Error('Reception exceeds the campaign date range.')
  return {name:(names.get(from).name+' → '+names.get(to).name).slice(0,120),sent:c.now,time,from,to,method,minutes,hops}
 }
 if(a.system===b.system)return describe(separation(a.p,b.p)*minutePerAU)
 if(method==='direct'){
  const u=names.get(a.system),v=names.get(b.system)
  return describe(Math.hypot(u.x-v.x,u.y-v.y)*365.25*1440)
 }
 const graph=new Map(),index=navigationIndex(c)
 for(const g of c.gates||[]){
  if(!g.open)continue
  for(const reverse of [false,true]){
   if(g.direction===(reverse?'forward':'reverse'))continue
   const [src,dst]=reverse?['target','source']:['source','target']
   if(!graph.has(g[src]))graph.set(g[src],[])
   graph.get(g[src]).push({gate:g.id,target:g[dst],out:g[src+'Port'],entry:g[dst+'Port']})
  }
 }
 const queue=new Map([[a.system,{lag:Math.hypot(...a.p)*minutePerAU,hops:[]}]]),seen=new Set()
 while(queue.size){
  let sys,current
  for(const [id,value] of queue)if(!current||value.lag<current.lag){sys=id;current=value}
  queue.delete(sys);seen.add(sys)
  if(sys===b.system)return describe(current.lag+Math.hypot(...b.p)*minutePerAU,current.hops)
  for(const {gate,target,out,entry} of graph.get(sys)||[]){
   if(seen.has(target)||!out||!entry)continue
   const delay=id=>Math.hypot(...pathFor(c,id,index).at(c.now+current.lag))*minutePerAU
   const lag=current.lag+delay(out)+delay(entry)
   if(lag<(queue.get(target)?.lag??Infinity))queue.set(target,{lag,hops:[...current.hops,gate]})
  }
 }
 throw Error('No open directional relay. Try direct transmission.')
}
