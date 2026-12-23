import {AU,scene} from './orbits.js'
import {lightTime,range,separation} from './measure.js'
import {currentSystem,shipState} from './flight.js'

const fmt=n=>n.toLocaleString('en-US',{maximumSignificantDigits:6})
export function startRuler(c,map,viewer){
 const local=!!viewer.root

 const cv=document.querySelector(local?'#systemView canvas':'#map')
 const host=cv.parentElement
 const bodies=local?scene(c,c.systems.find(o=>o.id===viewer.root)).filter(b=>!b.orbit?.width):
  c.systems.map(s=>({...s,xyz:[s.x,s.y,0]}))
 if(local)for(const ship of [...(c.ship?[{...c.ship,id:'ship'}]:[]),...(c.fleet||[])]){
  if((ship.flight||ship.rest)&&currentSystem(ship,c.now,c)===viewer.root)bodies.push({id:ship.id,name:ship.name,xyz:shipState(c,ship).p,kind:'Ship'})
 }
 const panel=document.createElement('div')
 panel.className='panel ruler'
 panel.innerHTML='<div class="matches" hidden></div><div class="spread"><strong></strong><button type="button" title="Close measurement" aria-label="Close measurement">×</button></div><div class="readings"></div><input type="search" id="measureQuery" autocomplete="off" placeholder="Search '+(local?'system':'Atlas')+'…"><div class="rulerActions"><button>Back</button><button>Clear</button></div>'
 host.append(panel);host.classList.add('measuring')
 const [exit,back,reset]=panel.querySelectorAll('button')
 const input=panel.querySelector('input'),matches=panel.querySelector('.matches'),result=panel.querySelector('.readings')
 const points=[]
 if(!local&&map.network){
  const switcher=document.createElement('button')
  switcher.textContent='Physical view for free points'
  switcher.onclick=()=>{map.physical();switcher.remove();refresh()}
  panel.append(switcher)
 }
 let cursor
 const draw=()=>local?viewer.draw():map.draw()
 function refresh(){
  input.value='';matches.hidden=true;cursor=null
  panel.querySelector('strong').textContent=['Pick first point','Pick second point','Separation'][points.length]
  back.parentElement.hidden=!points.length
  input.hidden=points.length===2
  result.replaceChildren()
  const [a,b]=points
  if(a)result.textContent=a.name
  if(b){
   const d=separation(a.xyz,b.xyz),limits=local&&a.id&&b.id?range(a,b):null
   result.textContent+=' → '+b.name
   const reading=document.createElement('b')
   reading.textContent=local?fmt(d*AU)+' km · '+fmt(d)+' AU':fmt(d)+' ly'+(map.network?' · physical':'')
   const delay=document.createElement('div')
   delay.textContent='Light travel · '+lightTime(local?d:d*31557600*299792.458/AU)
   result.append(reading,delay)
   if(limits){
    const span=document.createElement('small')
    span.title='Geometric extrema for independent orbital phases. Actual encounters depend on date.'
    span.textContent='Path range ≈ '+fmt(limits[0]*AU)+' – '+fmt(limits[1]*AU)+' km'
    result.append(span)
   }
  }
  draw()
 }
 function choose(body){
  if(points.length===2)points.length=0
  points.push(body);input.blur();refresh()
 }
 input.oninput=()=>{
  const q=input.value.toLowerCase().trim()
  matches.replaceChildren();matches.hidden=!q
  if(!q)return
  const list=bodies.filter(o=>o.name.toLowerCase().includes(q)).sort((a,b)=>Number(b.name.toLowerCase()===q)-Number(a.name.toLowerCase()===q))
  for(const o of list.slice(0,14)){
   const item=document.createElement('button')
   item.textContent=o.name+' · '+(o.kind||'Star')+(o.host?' / '+o.host.name:'')
   item.onclick=()=>choose(o);matches.append(item)
  }
  if(!list.length)matches.textContent='No matches'
 }
 input.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();matches.querySelector('button')?.click()}
 }
 back.onclick=()=>{points.pop();refresh()}
 reset.onclick=()=>{points.length=0;refresh()}
 const move=e=>{
  if(points.length===1&&!e.buttons){cursor=[e.offsetX,e.offsetY];draw()}
 }
 cv.addEventListener('pointermove',move)
 function close(){
  cv.removeEventListener('pointermove',move)
  delete cv.ruler;host.classList.remove('measuring');panel.remove();draw()
 }
 exit.onclick=close
 cv.ruler={
  close,
  select(id,xyz){
   const body=bodies.find(b=>b.id===id)
   if(body)return choose(body)
   if(!xyz){panel.querySelector('strong').textContent=local?'Rotate away from edge-on':'Pick a mapped system';return}
   choose({xyz,name:'('+xyz.slice(0,2).map(x=>+x.toPrecision(4)).join(', ')+') '+(local?'AU':'ly')})
  },
  paint(g,project){
   if(!points.length)return
   const [a,b]=points.map(p=>project(p.xyz,p.id)),end=b||cursor
   g.save();g.strokeStyle='#ffba79';g.lineWidth=1.5
   if(end){g.setLineDash([6,4]);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(end[0],end[1]);g.stroke()}
   g.setLineDash([])
   for(const p of [a,b])if(p){
    g.beginPath();g.arc(p[0],p[1],9,0,2*Math.PI);g.stroke()
    g.fillStyle='#ffe5bc';g.beginPath();g.arc(p[0],p[1],2,0,2*Math.PI);g.fill()
   }
   g.restore()
  }
 }
 refresh()
}
