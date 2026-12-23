// Direction-specific estimates from the 2.16 campaign traffic model.
// Rebuild once per route search, so lane closures, new populations and
// direction changes are visible immediately, even on an unsaved draft.
export function trafficIndex(c){
 const counts=new Map()
 function count(a,b){
  const key=a+'/'+b
  counts.set(key,(counts.get(key)||0)+1)
 }
 for(const g of c.gates||[]){
  if(!g.open)continue
  if(g.direction!=='reverse')count(g.source,g.target)
  if(g.direction!=='forward')count(g.target,g.source)
 }
 return {counts,stars:new Map(c.systems.map(s=>[s.id,s]))}
}
export function gateTraffic(c,gate,from,profile='normal',lanes,index){
 if(!gate.auto)return {minutes:gate.wait,manual:true}
 const to=from===gate.source?gate.target:gate.source
 const a=index?index.stars.get(from):c.systems.find(s=>s.id===from)
 const b=index?index.stars.get(to):c.systems.find(s=>s.id===to)
 const local=a.population??1e6
 const staffed=a.staffed==='station'||(a.staffed!=='satellite'&&local>=1e6)
 const weekly=Math.max(1,Math.round(2*(Math.min(local,b.population??1e6)/180000)**.74))
 lanes??=index?index.counts.get(from+'/'+to)||0:c.gates.filter(g=>g.open&&(g.source===from&&g.target===to&&g.direction!=='reverse'||g.target===from&&g.source===to&&g.direction!=='forward')).length
 const checks=staffed?22:7
 let queue=Math.round((staffed?Math.min(960,15*Math.log2(1+weekly/10)**1.65):Math.min(30,weekly/3))/Math.max(1,lanes))
 if(profile==='peak'||profile==='inspection')queue=Math.round(queue*2.25)
 const inspection=profile==='inspection'&&staffed?1200:0
 return {minutes:checks+1+queue+inspection,checks,weekly,queue,inspection,staffed,lanes}
}
