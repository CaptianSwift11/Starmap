// Distances in AU, time in campaign minutes, masses in Earth masses.
export const AU=149597870.7,solar=332946
export const orbitalKinds=['Planet','Moon','Station','Asteroid','Asteroid belt','Dwarf planet','Gas giant','Habitat','Companion star','Gate']
export const starMass=s=>s.mass??({O:30,B:7,A:2,F:1.3,G:1,K:.75,M:.3}[s.type])
export const rad=Math.PI/180
export function period(o,parentMass){
 if(o.fixed)return Infinity
 if(o.days)return o.days
 // Retain the exact 2.16 automatic year convention for imported bodies.
 if(o.legacyKepler)return 365.25*Math.sqrt(o.a**3*solar/parentMass)
 return 365.2569*Math.sqrt(o.a**3*solar/(parentMass+o.mass))
}
export function checkOrbit(o){
 const valid=(key,min,max)=>Number.isFinite(o[key])&&o[key]>=min&&o[key]<=max
 if(typeof o.fixed!=='boolean'||!valid('a',1e-10,1e5)||!valid('e',0,.9999)||!valid('tilt',0,180)||
 !['node','peri','phase'].every(k=>valid(k,0,360))||!valid('mass',0,5e7)||!valid('days',0,1e10))
  throw Error('Check orbital distance, mass, angles, period and eccentricity.')
}
export function rotate([x,y,z],az,tilt){
 const u=x*Math.cos(az)-y*Math.sin(az),v=x*Math.sin(az)+y*Math.cos(az)
 return [u,v*Math.cos(tilt)-z*Math.sin(tilt),v*Math.sin(tilt)+z*Math.cos(tilt)]
}
export function position(o,time,mass,anomaly){
 const e=o.fixed?0:o.e
 let E=anomaly
 if(E==null){
  const M=o.phase*rad+(o.retro?-1:1)*(time/1440/period(o,mass)%1)*2*Math.PI
  // Monotonic Kepler equation, stable even for highly eccentric orbits.
  let lo=M-e,hi=M+e
  for(let i=0;i<42&&lo<hi;i++){
   const mid=(lo+hi)/2
   if(mid-e*Math.sin(mid)<M)lo=mid
   else hi=mid
  }
  E=(lo+hi)/2
 }
 const point=[o.a*(Math.cos(E)-e),o.a*Math.sqrt(1-e*e)*Math.sin(E),0]
 return rotate(rotate(point,o.peri*rad,o.tilt*rad),o.node*rad,0)
}
export function scene(c,star,include=()=>true){
 const root={...star,xyz:[0,0,0],mass:starMass(star)*solar},rows=[root],children=new Map()
 for(const l of c.locations||[]){
  if(!l.orbit||!include(l))continue
  if(!children.has(l.parent))children.set(l.parent,[])
  children.get(l.parent).push(l)
 }
 for(const host of rows)for(const l of children.get(host.id)||[]){
  const delta=position(l.orbit,c.now,host.mass)
  rows.push({...l,host,mass:l.orbit.mass,xyz:host.xyz.map((v,i)=>v+delta[i])})
 }
 return rows
}
