import {rotate,period,rad} from './orbits.js'
export const identity=()=>[[1,0,0],[0,1,0],[0,0,1]]
export const dot=(v,w)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2]
export const project=(frame,v)=>frame.map(row=>dot(row,v))
// Compose rotations on the camera side so drag axes never follow the star.
export function spin(frame,x,y){
 const angle=Math.hypot(x,y)
 if(!angle)return frame
 const u=x/angle,v=y/angle,c=Math.cos(angle),s=Math.sin(angle),d=1-c
 const delta=[[1-u*u*d,-u*v*d,u*s],[-u*v*d,1-v*v*d,v*s],[-u*s,-v*s,c]]
 return delta.map(row=>frame[0].map((_,j)=>row.reduce((t,k,i)=>t+k*frame[i][j],0)))
}
export const plane=o=>identity().map(v=>rotate(rotate(v,0,o.tilt*rad),o.node*rad,0))
// An orthographic projection takes a Kepler ellipse to another ellipse.
// Resolve its axes from the two projected basis vectors, in screen pixels.
// Use the determinant for the short axis to stay stable almost edge-on.
export function projectedOrbit(o,frame,x,y,scale){
 const [p,q]=plane(o)
 const a=o.a*scale,b=a*Math.sqrt(1-o.e**2),co=Math.cos(o.peri*rad),si=Math.sin(o.peri*rad)
 const px=dot(frame[0],p),py=-dot(frame[1],p),qx=dot(frame[0],q),qy=-dot(frame[1],q)
 const ux=a*(co*px+si*qx),uy=a*(co*py+si*qy),vx=b*(-si*px+co*qx),vy=b*(-si*py+co*qy)
 const xx=ux**2+vx**2,yy=uy**2+vy**2,xy=ux*uy+vx*vy
 const major=Math.sqrt((xx+yy+Math.hypot(xx-yy,2*xy))/2)
 const minor=major?Math.abs(ux*vy-uy*vx)/major:0
 return {cx:x-o.e*ux,cy:y-o.e*uy,major,minor,angle:.5*Math.atan2(2*xy,xx-yy),rx:Math.sqrt(xx),ry:Math.sqrt(yy)}
}
export function onPlane(frame,o,x,y){
 const [u,v]=plane(o),[a,b]=project(frame,u),[c,d]=project(frame,v),det=a*d-b*c
 if(Math.abs(det)<.06)return null
 return [(d*x-c*y)/det,(a*y-b*x)/det]
}
// Invert the true anomaly at the campaign clock, preserving the ellipse shape.
export function placeAt(o,[x,y],time,mass){
 const f=Math.atan2(y,x)-o.peri*rad,e=o.fixed?0:o.e
 const a=Math.hypot(x,y)*(1+e*Math.cos(f))/(1-e*e)
 const E=Math.atan2(Math.sqrt(1-e*e)*Math.sin(f),e+Math.cos(f))
 const M=E-e*Math.sin(E)
 const cycles=(o.retro?-1:1)*time/1440/period({...o,a},mass)
 return {...o,a,phase:((M/rad-360*(cycles%1))%360+360)%360}
}
// Draw the system's XY plane in world coordinates. Its axes stay fixed to the star.
export function referencePlane(g,project,frame,scale,w,h,center){
 const [x,y]=project([0,0,0])
 const base=10**Math.floor(Math.log10(90/scale))
 const step=([1,2,5,10].find(n=>n*base*scale>=52)||10)*base
 const [cx,cy]=center.map(v=>Math.round(v/step)*step)
 const n=Math.min(50,Math.ceil(Math.hypot(w,h)/(step*scale))+2),reach=step*n
 g.save()
 g.lineWidth=1
 function line(a,b,axis){
  const [u,v]=project(a),[p,q]=project(b)
  g.strokeStyle=axis?'#dbc59429':'#dccdb810'
  g.beginPath();g.moveTo(u,v);g.lineTo(p,q);g.stroke()
 }
 if(Math.abs(frame[2][2])>.018){
  for(let i=-n;i<=n;i++){
   const u=cx+i*step,v=cy+i*step
   line([u,cy-reach,0],[u,cy+reach,0],Math.abs(u)<step*.001)
   line([cx-reach,v,0],[cx+reach,v,0],Math.abs(v)<step*.001)
  }
 }else line([cx-reach*frame[0][0],cy-reach*frame[0][1],0],[cx+reach*frame[0][0],cy+reach*frame[0][1],0],true)
 const nx=frame[0][2],ny=-frame[1][2],z=frame[2][2]
 const length=Math.min(220,h*.32,w*.28)
 const tx=x+nx*length,ty=y+ny*length
 g.strokeStyle=g.fillStyle='#ffb36c';g.lineWidth=1.8
 if(z<0)g.setLineDash([5,4])
 g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty);g.stroke();g.setLineDash([])
 if(Math.hypot(nx,ny)*length>21){
  g.save();g.translate(tx,ty);g.rotate(Math.atan2(ny,nx))
  g.beginPath();g.moveTo(4,0);g.lineTo(-8,-4);g.lineTo(-8,4);g.fill();g.restore()
 }
 g.font='600 11px monospace';g.textAlign='center';g.lineWidth=4;g.strokeStyle='#13120e'
 const label='STELLAR NORTH'+(Math.abs(z)>.98?(z>0?' ⊙':' ⊗'):'')
 const ly=ty+(ny>.1?20:-18)-(Math.abs(z)>.98?15:0)
 g.strokeText(label,tx,ly);g.fillText(label,tx,ly);g.restore()
}
// The first point fixes periapsis, the second supplies the opposite radius.
// The last bearing sets the body's true anomaly on the resulting ellipse.
export function sketchOrbit(o,near,far,xy,time,mass){
 const a=(near.radius+far)/2,e=(far-near.radius)/(far+near.radius)
 const angle=Math.atan2(xy[1],xy[0])
 const radius=a*(1-e*e)/(1+e*Math.cos(angle-near.angle))
 return placeAt({...o,a,e,peri:(near.angle/rad+360)%360},
   [radius*Math.cos(angle),radius*Math.sin(angle)],time,mass)
}
