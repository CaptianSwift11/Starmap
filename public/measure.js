import {AU,position} from './orbits.js'

export function lightTime(au){
 let ticks=Math.round(au*AU/299792.458*100)
 const parts=[]
 for(const [unit,seconds] of [['yr',31557600],['d',86400],['h',3600],['min',60]]){
  const count=Math.floor(ticks/(100*seconds))
  if(count)parts.push(count+' '+unit)
  ticks%=100*seconds
 }
 if(ticks||!parts.length)parts.push(!ticks&&au>0?'<0.01 s':ticks/100+' s')
 return parts.join(' ')
}
export const separation=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
// Every orbit is a translated ellipse in 3D. Strip the common ancestors so
// their motion cancels, then optimize independent eccentric anomalies. This
// is a geometric envelope, not a prediction of a particular conjunction.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const tau=2*Math.PI
function branches(a,b){
 const path=o=>{
  const rows=[]
  for(;o;o=o.host)rows.push(o)
  return rows
 }
 const left=path(a),right=path(b)
 if(left.at(-1)!==right.at(-1))return null
 while(left.length&&left.at(-1)===right.at(-1)){left.pop();right.pop()}
 return [left,right]
}
export function range(a,b){
 if(a===b)return [0,0]
 const paths=branches(a,b)
 if(!paths)return null
 const bodies=paths.flat()
 if(bodies.length===1){
  const o=bodies[0].orbit
  return [o.a*(1-(o.fixed?0:o.e)),o.a*(1+(o.fixed?0:o.e))]
 }
 const center=[0,0,0],curves=[]
 for(const [k,path] of paths.entries())for(const {orbit:o,host} of path){
  const sign=k?-1:1
  if(o.fixed){
   const p=position(o,0,host.mass)
   for(let i=0;i<3;i++)center[i]+=sign*p[i]
   continue
  }
  const u=position(o,0,host.mass,0).map(v=>v*sign/(1-o.e))
  const v=position(o,0,host.mass,Math.PI/2).map((v,i)=>sign*v+o.e*u[i])
  for(let i=0;i<3;i++)center[i]-=o.e*u[i]
  curves.push({u,v,size:o.a})
 }
 if(!curves.length)return [Math.hypot(...center),Math.hypot(...center)]
 // Coplanar circles have an exact annular envelope, including nested moons.
 const radius=curves.reduce((s,q)=>s+q.size,0)
 if(bodies.every(b=>!b.orbit.fixed&&!b.orbit.e&&!b.orbit.tilt)){
  return [Math.max(0,2*Math.max(...curves.map(q=>q.size))-radius),radius]
 }
 const n=curves.length
 function evalPath(angles,derivatives=false){
  const d=center.slice(),p=[],t=[]
  for(let j=0;j<n;j++){
   const {u,v}=curves[j],x=Math.cos(angles[j]),y=Math.sin(angles[j])
   if(derivatives){p.push([]);t.push([])}
   for(let i=0;i<3;i++){
    const term=u[i]*x+v[i]*y
    d[i]+=term
    if(derivatives){p[j].push(term);t[j].push(v[i]*x-u[i]*y)}
   }
  }
  return {r:dot(d,d),d,p,t}
 }
 // Start in several basins. Refine with a damped Newton step. A sample
 // grid alone misses intersections and underestimates tangential maxima.
 function refine(a,sign){
  let {r,d,p,t}=evalPath(a,true)
  for(let round=0;round<38;round++){
   const matrix=t.map((u,i)=>t.map((v,j)=>sign*(dot(u,v)-(i===j?dot(d,p[i]):0))))
   const rhs=t.map(u=>-sign*dot(d,u))
   const scale=curves.map(({size})=>size*(size+Math.sqrt(r)))
   let better=false
   for(let lambda=1e-12;lambda<1e6;lambda*=10){
    const step=positiveSolve(matrix,rhs,scale,lambda)
    if(!step)continue
    const norm=Math.max(...step.map(Math.abs))
    if(norm<2e-13)return r
    const test=a.map((x,i)=>x+step[i]/Math.max(1,norm))
    const e=evalPath(test,true)
    if((r-e.r)*sign>0){
     a=test;({r,d,p,t}=e);better=true;break
    }
   }
   if(!better)break
  }
  return r
 }
 const samples=[]
 const add=a=>samples.push({a,r:evalPath(a).r})
 if(n<=2){
  for(let i=0;i<36;i++)for(let j=0;j<(n===1?1:36);j++)add(n===1?[tau*i/36]:[tau*i/36,tau*j/36])
 }else{
  // A deterministic sequence keeps measurements stable across frames.
  for(let k=0;k<1200;k++)add(curves.map((_,j)=>tau*(k*Math.sqrt([2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79][j])%1)))
 }
 samples.sort((a,b)=>a.r-b.r)
 const seeds=n<=2?10:24
 const low=Math.sqrt(Math.min(...samples.slice(0,seeds).map(q=>refine(q.a,1))))
 const high=Math.sqrt(Math.max(...samples.slice(-seeds).map(q=>refine(q.a,-1))))
 return [low<1e-11*radius?0:low,high]
}
// Positive-definite factorization of the small local curvature matrix.
function positiveSolve(matrix,rhs,scale,damping){
 const L=matrix.map(a=>a.slice()),x=rhs.slice(),n=L.length
 for(let i=0;i<n;i++){
  L[i][i]+=damping*scale[i]
  for(let j=0;j<=i;j++){
   for(let k=0;k<j;k++)L[i][j]-=L[i][k]*L[j][k]
   if(i===j){
    if(!(L[i][j]>0))return null
    L[i][j]=Math.sqrt(L[i][j])
   }else L[i][j]/=L[j][j]
  }
  for(let j=0;j<i;j++)x[i]-=L[i][j]*x[j]
  x[i]/=L[i][i]
 }
 for(let i=n-1;i>=0;i--){
  for(let j=i+1;j<n;j++)x[i]-=L[j][i]*x[j]
  x[i]/=L[i][i]
 }
 return x
}
