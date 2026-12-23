import {climateBand} from './stellar.js'
import {pathFor,currentSystem,speed,shipState,burnState} from './flight.js'
import {spin,project as transform,identity,plane,projectedOrbit,referencePlane,placeAt,onPlane,sketchOrbit} from './projection.js'
import {AU,scene,position,rad} from './orbits.js'
import {pinnedShip} from './history.js'
import {color,shipMarkerSlots,markerTint} from './atlas.js'

const major=new Set('Metis Adrastea Amalthea Thebe Io Europa Ganymede Callisto Mimas Enceladus Tethys Dione Rhea Titan Iapetus Hyperion Janus Epimetheus Atlas Prometheus Pandora Pan'.split(' '))
export function visibleMoon(l,id){
 return l.id===id||l.kind!=='Moon'||!l.legacyId||!['Jupiter','Saturn'].includes(l.parent)||major.has(l.name)
}
// Clip before submitting a dashed trajectory. At moon scale the off-screen
// portion can exceed the canvas backend's coordinate range by orders of magnitude.
function segment(g,[x,y],[u,v],w,h){
 let a=0,b=1
 const dx=u-x,dy=v-y
 for(const [p,q] of [[-dx,x+2],[dx,w+2-x],[-dy,y+2],[dy,h+2-y]]){
  if(!p){if(q<0)return;continue}
  if(p<0)a=Math.max(a,q/p)
  else b=Math.min(b,q/p)
  if(a>b)return
 }
 g.moveTo(x+a*dx,y+a*dy);g.lineTo(x+b*dx,y+b*dy)
}
export function systemView(inspect,leave){
 let hz=false,allMoons=false,model,following,people=[]
 const el=document.getElementById('systemView'),cv=el.querySelector('canvas'),g=cv.getContext('2d')
 let unproject,picking,root,ships=[],rows=[],focus,selected,scale=0,dx=0,dy=0,frame=identity(),grid=true,three=false,placement,clock,belts=[],drag,hits=[],labels=true
 const button=k=>el.querySelector('[data-do="'+k+'"]')
 const view=v=>transform(frame,v)
 const hint=el.querySelector('#placeBody')
 function cancel(){
  if(!placement&&!picking)return
  picking=null;placement=null;hint.hidden=true;cv.style.cursor='grab';draw()
 }
 function place(parent,o,done,sketch=false,dragId){
  if(Math.abs(transform(frame,plane(o)[2])[2])<.25){frame=plane(o);three=true}
  placement={parent,o,done,sketch,dragId};hint.hidden=false;cv.style.cursor=dragId?'grab':'crosshair'
  if(parent!==focus||Math.abs(dx)>cv.clientWidth*.4||Math.abs(dy)>cv.clientHeight*.4)fit(parent)
  else draw()
  if(dragId&&!hits.some(([x,y,id])=>id===dragId&&x>20&&y>90&&x<cv.clientWidth-20&&y<cv.clientHeight-30))fit(parent)
 }
 function choose(e,commit){
  const q=placement
  if(!q)return
  const xy=onPlane(frame,q.o,(e.offsetX-q.x)/scale,(q.y-e.offsetY)/scale)
  if(!xy||Math.hypot(...xy)<1e-10)return
  if(q.sketch){
   const radius=Math.hypot(...xy)
   if(!q.near){
    q.preview=placeAt({...q.o,e:0},xy,clock,q.mass)
    if(commit)q.near={radius,angle:Math.atan2(xy[1],xy[0])}
    return draw()
   }
   if(!q.far&&commit){
    if(radius<=q.near.radius||radius>q.near.radius*199){
     hint.querySelector('span').textContent='Choose a larger radius · Maximum eccentricity 0.99'
     return
    }
    q.far=radius
    q.preview=sketchOrbit(q.o,q.near,radius,xy,clock,q.mass)
    return draw()
   }
   q.preview=sketchOrbit(q.o,q.near,q.far||Math.max(q.near.radius,radius),xy,clock,q.mass)
  }else q.preview=placeAt(q.o,xy,clock,q.mass)
  if(commit){
   try{q.done(q.preview);cancel()}catch(err){hint.querySelector('span').textContent=err.message}
  }else draw()
 }
 function fit(id=root){
  focus=id;dx=dy=0;scale=0;draw()
 }
 function draw(){
  if(!root||el.hidden)return
  const w=cv.clientWidth,h=cv.clientHeight,r=Math.min(2,devicePixelRatio||1)
  if(!w||!h)return
  const center=rows.find(b=>b.id===focus)||rows[0]
  const kids=rows.filter(b=>b.host===center)
  if(!scale){
   let extent=Math.max(0,...kids.map(b=>(b.orbit.a+(b.orbit.width||0)/2)*(1+b.orbit.e)))
   if(placement)extent=Math.max(extent,placement.o.a*1.25)
   if(center.ship)extent=Math.max(.002,...rows.filter(b=>!b.ship).map(b=>Math.hypot(...b.xyz.map((q,i)=>q-center.xyz[i]))))
   if(!extent)extent=center.orbit?Math.min(center.orbit.a*.035,.01):2
   scale=Math.max(45,Math.min(w-100,h-185)*.46)/extent
  }
  const origin=view(center.xyz)
  const project=v=>{
   const [x,y,z]=view(v)
   return [w/2+dx+(x-origin[0])*scale,h/2+dy+12-(y-origin[1])*scale,z]
  }
  unproject=(x,y)=>{
   const [u,v]=project([0,0,0])
   const xy=onPlane(frame,{node:0,tilt:0},(x-u)/scale,(v-y)/scale)
   return xy?[...xy,0]:null
  }
  if(cv.width!==Math.round(w*r)||cv.height!==Math.round(h*r)){cv.width=w*r;cv.height=h*r}
  g.setTransform(r,0,0,r,0,0)
  g.clearRect(0,0,w,h)
  if(hz&&scale<1e6){
   const band=climateBand(rows[0].mass/332946)
   const path=new Path2D()
   for(const radius of [band.inner,band.outer]){
    for(let i=0;i<256;i++){
     const phase=i*2*Math.PI/256,[x,y]=project([radius*Math.cos(phase),radius*Math.sin(phase),0])
     if(!i)path.moveTo(x,y);else path.lineTo(x,y)
    }
    path.closePath()
   }
   g.fillStyle='#9ec77324';g.strokeStyle='#a7c98a82';g.lineWidth=1;g.fill(path,'evenodd');g.stroke(path)
   button('hz').title='Habitable zone · '+band.inner.toPrecision(3)+'–'+band.outer.toPrecision(3)+' AU'
  }
  if(three&&grid)referencePlane(g,project,frame,scale,w,h,center.xyz)
  const points=rows.filter(b=>!b.ship).map(b=>({b,p:project(b.xyz)})).sort((a,b)=>a.p[2]-b.p[2])
  hits=[];belts=[]
  if(placement){
   const q=placement,host=rows.find(b=>b.id===q.parent)
   if(!host)return cancel()
   ;[q.x,q.y]=project(host.xyz);q.mass=host.mass
   const o=q.preview||q.o,offset=position(o,clock,host.mass)
   const instruction=q.dragId?'Drag the highlighted body':!q.sketch?'Click to place':!q.near?'1/3 · Click nearest point':!q.far?'2/3 · Set farthest distance':'3/3 · Click a bearing'
   hint.querySelector('span').textContent=instruction+' · '+(o.a<.01?(o.a*AU).toFixed(0)+' km':+o.a.toPrecision(5)+' AU')
   if(q.near){
    g.save();g.font='12px system-ui';g.textAlign='center'
    for(const E of [0,Math.PI]){
     const delta=position(o,clock,host.mass,E)
     const [x,y]=project(host.xyz.map((v,i)=>v+delta[i]))
     g.fillStyle=E?'#ffb975':'#bcd7a4';g.beginPath();g.arc(x,y,4,0,7);g.fill()
     g.fillText(E?'Far':'Near',x,y-10)
    }
    g.restore()
   }
   const xyz=host.xyz.map((x,j)=>x+offset[j])
   if(!q.dragId||q.preview)points.push({p:project(xyz),b:{host,orbit:o,kind:o.width?'Asteroid belt':'Preview',id:null,name:'Place here',xyz},preview:true})
  }
  for(const {b,preview} of points){
   const o=b.orbit
   if(!o||o.fixed||o.a*scale<8)continue
   const [x,y]=project(b.host.xyz),extent=(o.a+(o.width||0)/2)*(1+o.e)*scale
   if(x+extent<0||x-extent>w||y+extent<0||y-extent>h)continue
   if(!o.width){
    const {cx,cy,major,minor,angle,rx,ry}=projectedOrbit(o,frame,x,y,scale)
    if(cx+rx< -2||cx-rx>w+2||cy+ry< -2||cy-ry>h+2)continue
    g.beginPath()
    if(minor<.001){
     const u=major*Math.cos(angle),v=major*Math.sin(angle)
     g.moveTo(cx-u,cy-v);g.lineTo(cx+u,cy+v)
    }else if(major<16000)g.ellipse(cx,cy,major,minor,angle,0,2*Math.PI)
    else{
     // Bound the chord error, rejecting invisible arcs before subdivision.
     const u=Math.cos(angle),v=Math.sin(angle)
     function point(t){
      const a=major*Math.cos(t),b=minor*Math.sin(t)
      return [cx+u*a-v*b,cy+v*a+u*b]
     }
     function arc(t,d){
      const [x,y]=point(t),r=major*d+2
      if(x+r<0||x-r>w||y+r<0||y-r>h)return
      if(major*d*d<.5){g.moveTo(...point(t-d));g.lineTo(...point(t+d));return}
      arc(t-d/2,d/2);arc(t+d/2,d/2)
     }
     arc(Math.PI,Math.PI)
    }
    g.strokeStyle=preview||b.id===selected?'#f4ad6f':'#d8d2bb55';g.lineWidth=1;g.stroke()
    continue
   }
   const n=Math.min(1024,Math.max(96,Math.ceil(Math.sqrt(extent)*10)))
   if(b.kind==='Asteroid belt'){
    if(extent>1e6)continue
    const path=new Path2D(),inner=[]
    for(const side of [-1,1]){
     const a=Math.max(0,o.a+side*o.width/2),edge={...o,a}
     for(let i=0;i<=n;i++){
      const off=position(edge,0,b.host.mass,i*2*Math.PI/n)
      const [u,v]=project(b.host.xyz.map((q,j)=>q+off[j]))
      if(side<0)inner.push([u,v])
      else if(!preview&&o.width*scale>3){
       const [ix,iy]=inner[i]
       g.fillStyle='#ffe2ad82'
       for(let j=0;j<5;j++){
        const f=((i*173+j*71+i*i*33)%257)/257
        const r=(i+j)%7===0?1.5:.85
        g.fillRect(ix+(u-ix)*f,iy+(v-iy)*f,r,r)
       }
      }
      if(!i)path.moveTo(u,v);else path.lineTo(u,v)
     }
     path.closePath()
    }
    g.fillStyle=preview||b.id===selected?'#ebaa5d40':'#d9b88522';g.fill(path,'evenodd')
    g.strokeStyle='#d0bc9080';g.stroke(path);belts.push({path,id:b.id})
    continue
   }
  }
  const drawn=[],text=[],discs=[]
  // Keep the host visible until its satellites resolve at this scale.
  for(const {b,p:[x,y,z]} of points){
   if(b.kind==='Asteroid belt')continue
   const hot=b.id===selected||b.kind==='Preview'
   if(x< -20||x>w+20||y< -20||y>h+20)continue
   let size=!b.host?11:({'Gas giant':8,'Companion star':9,Planet:6,Moon:3.5}[b.kind]||4)
   if(b.host&&b.id!==focus&&!hot){
    const [hx,hy]=project(b.host.xyz)
    size=Math.min(size,Math.hypot(x-hx,y-hy)-(b.host.host?8:12))
    if(size<1.7)continue
   }
   if(!hot&&b.host){
    for(const disc of discs)size=Math.min(size,Math.hypot(disc.x-x,disc.y-y)-disc.size-1)
    if(size<1.7)continue
   }
   if(b.host)discs.push({x,y,size})
   const tint=!b.host?color[b.type]:({Jupiter:'#d6a677',Saturn:'#e9cf97',Earth:'#64a8c9',Mars:'#d37d52',Neptune:'#6995cd',Uranus:'#7fc0c9'}[b.id])||({'Gas giant':'#e3b489',Planet:'#abc39d','Companion star':'#ffe9ae',Station:'#ffe7b7',Gate:'#ffae65'}[b.kind]||'#d6d1c4')
   g.save();g.translate(x,y)
   if(!b.host||b.kind==='Companion star'){g.shadowColor=tint;g.shadowBlur=25}
   if(['Station','Gate','Habitat'].includes(b.kind)){
    g.rotate(Math.PI/4);g.strokeStyle=tint;g.strokeRect(-4,-4,8,8);g.rotate(-Math.PI/4)
   }else{
    if(b.rings??b.id==='Saturn'){
     g.strokeStyle='#d2bf94';g.lineWidth=2;g.beginPath();g.ellipse(0,0,size*1.95,size*.61,-.35,0,Math.PI*2);g.stroke()
    }
    const paint=g.createRadialGradient(-size*.4,-size*.4,0,0,0,size)
    paint.addColorStop(0,'#fffbe9');paint.addColorStop(.6,tint);paint.addColorStop(1,b.host?'#393732':tint)
    g.fillStyle=paint;g.beginPath();g.arc(0,0,size,0,7);g.fill()
   }
   if(b.rings??b.id==='Saturn'){
    g.strokeStyle='#e7d5ad';g.lineWidth=1.6;g.beginPath();g.ellipse(0,0,size*1.95,size*.61,-.35,0,Math.PI);g.stroke()
   }
   if(hot){g.beginPath();g.arc(0,0,size+5,0,7);g.strokeStyle='#ffac62';g.stroke()}
   g.restore();hits.push([x,y,b.id])
   if(labels||hot)text.push({x,y:y+size+18,name:b.name,hot})
  }
  g.textAlign='center';g.font='13px system-ui';g.lineWidth=3;g.strokeStyle='#090a09'
  for(const t of text.sort((a,b)=>Number(b.hot)-Number(a.hot))){
   const half=g.measureText(t.name).width/2+5
   if(drawn.some(d=>Math.abs(t.x-d.x)<half+d.half&&Math.abs(t.y-d.y)<17))continue
   drawn.push({...t,half});g.fillStyle=t.hot?'#ffbf84':'#eeeadd'
   g.strokeText(t.name,t.x,t.y);g.fillText(t.name,t.x,t.y)
  }
  const slot=shipMarkerSlots(g,h)
  for(const ship of ships){
   const {leg,p}=ship.state
   const [x,y]=project(p)
   if(leg?.burns){
    g.beginPath()
    let previous
    for(let i=0;i<=80;i++){
     const pos=burnState(leg,clock+(leg.end-clock)*i/80).p
     const point=project(pos)
     if(previous)segment(g,previous,point,w,h)
     previous=point
    }
    g.strokeStyle='#ffad6cea';g.lineWidth=1.4;g.setLineDash([5,4]);g.stroke();g.setLineDash([])
   }
   if(x< -120||x>w+120||y< -40||y>h+60+ships.length*32)continue
   const sy=slot(ship.name,x,y,leg?.burns||ship.state.coasting?0:25)
   g.save();g.translate(x,sy);g.fillStyle=pinnedShip(model,ship)?markerTint(ship,'#ffb273'):'#ffb273';g.strokeStyle='#13120f';g.lineWidth=2
   g.beginPath();g.moveTo(0,-9);g.lineTo(-7,7);g.lineTo(0,4);g.lineTo(7,7);g.closePath();g.stroke();g.fill()
   if(labels||selected===ship.id){g.strokeText(ship.name,0,-14);g.fillText(ship.name,0,-14)}
   g.restore();hits.unshift([x,sy,ship.id])
  }
  const offsets=new Map()
  for(const p of people){
   const anchor=hits.find(v=>v[2]===p.host)
   if(!anchor)continue
   const n=offsets.get(p.host)||0;offsets.set(p.host,n+1)
   const x=anchor[0]+17+16*n,y=anchor[1]-6
   g.fillStyle='#cadc99';g.beginPath();g.arc(x,y-4,3,0,7);g.fill();g.fillRect(x-4,y,8,6)
   hits.push([x,y,p.id])
  }
  cv.ruler?.paint(g,project)
  const unit=10**Math.floor(Math.log10(120/scale)),len=[5,2,1].map(x=>x*unit).find(v=>v*scale<=120)||unit
  g.fillStyle='#e1ddc9';g.fillRect(22,h-28,len*scale,1);g.textAlign='left'
  g.fillText(len<.01?(len*AU).toLocaleString(undefined,{maximumSignificantDigits:3})+' km':+len.toPrecision(3)+' AU',22,h-36)
  button('plane').hidden=!three;button('plane').setAttribute('aria-pressed',grid)
  const title=el.querySelector('strong'),status=el.querySelector('output')
  if(title.textContent!==rows[0].name)title.textContent=rows[0].name
  const msg=placement?'Drag to pan · Scroll to zoom · Esc to cancel':rows.length===1?'No mapped bodies · Add a body to begin':three?'Tilt '+Math.round(Math.acos(Math.max(-1,Math.min(1,frame[2][2])))/rad)+'° · Drag to rotate · Shift + drag to pan':'Drag to pan · Scroll to zoom · Double-click to focus'
  if(status.textContent!==msg)status.textContent=msg
  button('flat').classList.toggle('active',!three);button('tilt').classList.toggle('active',three)
 }
 function zoom(f,x=0,y=0){
  const span=Math.max(1,...rows.filter(b=>b.host===rows[0]).map(b=>b.orbit.a*(1+b.orbit.e)))
  if(f<1&&!placement&&!cv.ruler&&scale*f*span<Math.max(38,Math.min(cv.clientWidth,cv.clientHeight)*.145)){
   following=null;return leave(root)
  }
  f=Math.min(1e9/scale,Math.max(.00001/scale,f));dx=x+(dx-x)*f;dy=y+(dy-y)*f;scale*=f;draw()
 }
 cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.offsetX-cv.clientWidth/2,e.offsetY-cv.clientHeight/2-12)}
 cv.onpointerdown=e=>{
  cv.setPointerCapture(e.pointerId)
  const moving=placement?.dragId&&hits.some(([x,y,id])=>id===placement.dragId&&Math.hypot(x-e.offsetX,y-e.offsetY)<18)
  drag={moving,x:e.clientX,y:e.clientY,dx,dy,frame,rotate:three&&!placement&&!e.shiftKey}}
 cv.onpointermove=e=>{
  if(!drag){
   const key=hit(e),ship=ships.find(s=>s.id===key)
   cv.title=ship?ship.name+' · '+speed(ship.state.v).toFixed(2)+' km/s':people.find(p=>p.id===key)?.name||rows.find(r=>r.id===key)?.name||''
   if(!placement)cv.style.cursor=key?'pointer':cv.ruler?'crosshair':'grab'
   return placement?.dragId?undefined:choose(e,false)
  }
  if(drag.moving)return choose(e,false)
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  if(drag.rotate)frame=spin(drag.frame,x*.008,-y*.008)
  else{dx=drag.dx+x;dy=drag.dy+y}
  draw()
 }
 const hit=e=>hits.map(([x,y,id])=>[Math.hypot(x-e.offsetX,y-e.offsetY),id]).filter(a=>a[0]<15).sort((a,b)=>a[0]-b[0])[0]?.[1]
 cv.onpointerup=e=>{
  const id=hit(e)??belts.find(b=>g.isPointInPath(b.path,e.offsetX*cv.width/cv.clientWidth,e.offsetY*cv.height/cv.clientHeight,'evenodd'))?.id
  if(placement){
   if(drag&&(placement.dragId?drag.moving&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>3:Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5))choose(e,true)
   drag=null;return
  }
  if(cv.ruler&&drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
   drag=null;cv.ruler.select(id,unproject(e.offsetX,e.offsetY));return
  }
  if(drag&&(id||picking)&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
   if(picking){
    const body=!picking.free&&id&&rows.some(b=>b.id===id&&!b.ship&&!b.orbit?.width)
    const value=body?id:unproject(e.offsetX,e.offsetY)
    if(value&&value!==picking.first){
     const done=picking.done;cancel();done(value)
    }else hint.querySelector('span').textContent=value?'Pick a different location':'Plane is edge-on · Rotate the view'
   }else inspect(id)
  }
  drag=null
 }
 cv.onpointercancel=()=>drag=null
 cv.ondblclick=e=>{if(cv.ruler||placement)return;const id=hit(e);if(id)fit(id)}
 new ResizeObserver(draw).observe(cv)
 function update(c,id){
  if(!root)return
  model=c
  cv.classList.toggle('withSky',c.layers?.galaxy!==false)
  hz=c.layers?.habitable??false;allMoons=c.layers?.minorMoons??false
  grid=c.layers?.plane??true;labels=c.layers?.bodyNames??true
  for(const [k,v] of Object.entries({hz,minor:allMoons,plane:grid,labels})){
   button(k).classList.toggle('active',v)
   button(k).setAttribute('aria-pressed',String(v))
  }
  if(following){
   const ship=following==='ship'?c.ship:c.fleet?.find(s=>s.id===following)
   if(!ship||!ship.flight&&!ship.rest)following=null
   else{
    const destination=currentSystem(ship,c.now,c)
    if(root!==destination){root=destination;scale=0;dx=dy=0}
    focus=following
   }
  }
  const star=c.systems.find(s=>s.id===root)
  if(!star)return close()
  clock=c.now;rows=scene(c,star,l=>allMoons||visibleMoon(l,id)||l.id===focus||l.id===placement?.parent);selected=id
  people=c.people.filter(p=>p.at&&(p.role==='PC'||p.characterType==='PC'||p.partyId||p.id===id)).map(p=>{
   let host=p.at
   for(let i=0;i<12;i++){
    const loc=c.locations.find(l=>l.id===host)
    if(!loc||loc.orbit)break
    host=loc.parent
   }
   return {...p,host}
  })
  const all=[...(c.ship?[{...c.ship,id:'ship'}]:[]),...(c.fleet||[])]
  const ids=new Set(all.map(s=>s.id)),carriers=new Map()
  for(const s of all){
   const at=s.rest?.at||(s.end<=c.now&&s.flight?.destination)
   if(ids.has(at))carriers.set(s.id,at)
  }
  const hosts=new Set(carriers.values())
  ships=all.filter(s=>(s.flight||s.rest||hosts.has(s.id))&&currentSystem(s,c.now,c)===root)
   .map(s=>({...s,state:shipState(c,s)||pathFor(c,root).state(clock)}))
  for(const ship of ships)rows.push({id:ship.id,xyz:ship.state.p,ship:true})
  // Retain every ship's coordinates for following and measuring. Only
  // suppress the marker and redirect its occupant icons to the carrier.
  const folded=new Set(ships.filter(s=>carriers.has(s.id)&&!pinnedShip(c,s)).map(s=>s.id))
  ships=ships.filter(s=>!folded.has(s.id))
  for(const p of people)while(folded.has(p.host))p.host=carriers.get(p.host)
  if(!rows.some(b=>b.id===focus))fit()
  else draw()
 }
 function close(){following=null;root=null;cancel();el.hidden=true;document.getElementById('atlas').hidden=false}
 function locate(id,follow){
  fit(id)
  following=follow?id:null
  if(!follow){
   const body=rows.find(o=>o.id===id)
   if(!body)return
   const [x,y]=view(body.xyz)
   focus=root;dx=-x*scale;dy=y*scale;draw()
  }
 }
 return {draw,place,cancel,locate,get following(){return following},get picking(){return !!picking},
  pick(first,done,free){
   picking={first,done,free};hint.hidden=false;cv.style.cursor='crosshair'
   hint.querySelector('span').textContent=free?'Click any point on the orbital plane':first?'Pick destination or empty space':'Pick starting body or empty space'
  },get placing(){return !!placement},focus:fit,get root(){return root},close,update,
  open(c,key,id){
   following=null
   if(root!==key){frame=identity();three=false;scale=0;focus=key}
   root=key;el.hidden=false;document.getElementById('atlas').hidden=true
   update(c,id);if(id!==root)fit(id)
  },
  action(a){
   if(a==='flat'){frame=identity();three=false}
   if(a==='tilt'&&!three){frame=spin(identity(),0,.91);three=true}
   if(a==='fit')following=null
   if(a==='fit')return fit()
   if(a==='plus'||a==='minus')return zoom(a==='plus'?1.6:1/1.6)
   draw()
  }}
}
