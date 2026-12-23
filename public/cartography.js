import {currentSystem} from './flight.js'
// Physical coordinates are measured in light-years. Borders belong to this
// coordinate space, never to the gate schematic or pixel coordinates.
export const palette={Amber:'#efa254',Sage:'#acc68c',Ochre:'#e0c46d',Clay:'#df836a',Ivory:'#dfd8bd',Rose:'#ce879a'}
export const settlements=['Unknown','Unexplored','Barren','Outpost','Colony','Core world']
export const habitability=['Unknown','None','Possible','Confirmed']
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
export const sign=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
function on(a,b,p){
 return Math.abs(sign(a,b,p))<1e-9&&(p[0]-a[0])*(p[0]-b[0])<=0&&(p[1]-a[1])*(p[1]-b[1])<=0
}
export function inside(points,{x,y}){
 let hit=false
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[j],b=points[i]
  if(on(a,b,[x,y]))return true
  if((a[1]>y)!==(b[1]>y)&&x<a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))hit=!hit
 }
 return hit
}
export function area(points){
 return Math.abs(points.reduce((sum,p,i)=>sum+sign([0,0],p,points[(i+1)%points.length]),0))/2
}
export function checkPolygon(points){
 const n=points?.length
 if(!Array.isArray(points)||n<3||n>512||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e5)))throw Error('Use 3 to 512 valid border points.')
 for(let i=0;i<n;i++){
  const a=points[i],b=points[(i+1)%n],prior=points[(i+n-1)%n]
  if(on(prior,a,b)||on(a,b,prior))throw Error('Border points must not repeat or double back.')
  for(let j=i+2;j<n;j++){
   if(!i&&j===n-1)continue
   const c=points[j],d=points[(j+1)%n]
   if(on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||sign(a,b,c)*sign(a,b,d)<0&&sign(c,d,a)*sign(c,d,b)<0)throw Error('Border edges cannot cross. Move a point or undo.')
  }
 }
 if(area(points)<1e-6)throw Error('Draw a border with a nonzero area.')
}
export function stats(c,zone){
 const within=s=>s&&inside(zone.points,s)
 const systems=c.systems.filter(within),ids=new Set(systems.map(s=>s.id))
 const parents=new Map((c.locations||[]).map(l=>[l.id,l.parent]))
 const stars=new Map(c.systems.map(s=>[s.id,s]))
 const counts=new Map()
 for(const g of c.gates||[]){const k=pair(g.source,g.target);counts.set(k,1+(counts.get(k)||0))}
 const locations=(c.locations||[]).filter(l=>{
  let p=l.parent
  while(!ids.has(p)){
   p=parents.get(p)
   if(!p)return false
  }
  return true
 })
 for(const l of locations)ids.add(l.id)
 const ships=[]
 for(const ship of [...(c.ship?[c.ship]:[]),...(c.fleet||[])]){
  const current=(ship.flight||ship.rest)&&currentSystem(ship,c.now,c)
  const a=stars.get(current||ship.from),b=stars.get(current||ship.to)
  const t=c.now>=ship.end?1:(c.now-ship.start)/(ship.end-ship.start)
  if(within({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)})){ids.add(ship===c.ship?'ship':ship.id);ships.push(ship)}
 }
 return {systems,locations,people:c.people.filter(p=>ids.has(p.at)),ships,
  population:systems.reduce((total,s)=>total+(s.population||0),0),unknown:systems.filter(s=>s.population==null).length,
  links:c.edges.filter(([a,b])=>ids.has(a)||ids.has(b)).reduce((n,e)=>n+(counts.get(pair(...e))||1),0)}
}
export function pair(a,b){return [a,b].sort().join('/')}
export function gateFor(c,a,b){return c.gates?.find(r=>pair(a,b)===pair(r.source,r.target))}
export function permits(r,from){
 return !r||r.open&&(r.direction==='both'||(r.direction==='forward')===(r.source===from))
}
export function checkAtlas(c,ids,stars,pairs,check){
 const names=new Set()
 for(const s of c.systems){
  check(s.mass==null||Number.isFinite(s.mass)&&s.mass>=.075&&s.mass<=150,'Stellar mass must be 0.075–150 solar masses.')
  check(s.population==null||Number.isSafeInteger(s.population)&&s.population>=0,'Use a non-negative whole population.')
  check(s.settlement==null||settlements.includes(s.settlement),'Unknown settlement type.')
  check(s.habitable==null||habitability.includes(s.habitable),'Unknown habitability status.')
  check(s.authority==null||typeof s.authority==='string'&&s.authority.length<=120,'Check the system authority.')
 }
 for(const zone of c.sectors||[]){
  check(/^#[0-9a-f]{6}$/i.test(zone.color)&&typeof zone.hidden==='boolean','Check sector color and visibility.')
  const name=zone.name.trim().toLowerCase()
  check(!names.has(name),'Sector name already in use.');names.add(name)
  checkPolygon(zone.points)
 }

 for(const g of c.gates||[]){
  const key=pair(g.source,g.target)
  check(stars.has(g.source)&&stars.has(g.target)&&pairs.has(key),'Missing gate connection.')
  check(['both','forward','reverse'].includes(g.direction)&&typeof g.open==='boolean'&&typeof g.hidden==='boolean'&&Number.isSafeInteger(g.wait)&&g.wait>=0&&g.wait<=525600,'Check gate direction, status or delay.')
 }
}
