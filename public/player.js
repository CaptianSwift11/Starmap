import {milkyWay} from './sky.js'
// This function is also serialized into the offline player edition. All
// dynamic text uses textContent. No app state, credentials or vault URLs.
export function playerView(host,sky,preview=false){
 host.innerHTML=`<style>
 .pv{position:fixed;inset:0;display:grid;grid-template-rows:auto 1fr auto;background:#100f0d;color:#f1eee7;font:14px system-ui,sans-serif;z-index:220}
 .pv .bar{display:flex;align-items:center;gap:9px;padding:12px 18px;flex-wrap:wrap;background:#1a1b18}
 .pv b{color:#ffb479;letter-spacing:.12em;font:600 13px monospace}
 .pv button,.pv input,.pv select{font:inherit;color:inherit;display:inline-block;max-width:225px;width:auto;height:36px;padding:7px 11px;background:#23241f;border:1px solid #4b4942;border-radius:5px}
 .pv button{cursor:pointer}.pv button:hover,.pv button.on{background:#56361b;border-color:#bf7745}
 .pv *{box-sizing:border-box}
 .pv .layerPanel{position:absolute;right:16px;bottom:61px;padding:12px;background:#1c1d19ee;box-shadow:0 4px 24px #0009;border-radius:6px;border:1px solid #565447}
 .pv .layerPanel label{display:flex;align-items:center;gap:8px;padding:6px 9px;cursor:pointer}
 .pv .layerPanel input{height:16px;width:16px;accent-color:#ffac6d}
 .pv button.destination{margin:6px 6px 0 0;font-size:13px}
 .pv .destinations{display:flex;flex-wrap:wrap;margin-bottom:8px}
 .pv .summary .directory{display:grid;grid-template-columns:repeat(auto-fill,minmax(245px,1fr));align-items:start;gap:4px 18px}
 .pv .summary .directory>details{margin-left:0}
 .pv summary{cursor:pointer}
 .pv .date{color:#d2ccba;font:12px monospace;margin-right:auto}
 .pv .view{width:100%;height:100%;min-height:0;position:relative;overflow:hidden}
 .pv canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
 .pv .summary{overflow:auto;max-height:32vh;padding:12px 18px;line-height:1.65;background:#191a17;overflow-wrap:anywhere;min-width:0}
 .pv .publicJob{padding:5px 0 9px;margin:0;white-space:pre-wrap}.pv .publicJob+.publicJob{border-top:1px solid #393935;padding-top:10px}
 .pv .publicJob small{display:block;color:#c6c2b5;margin:0}.pv .publicJob .done{color:#aec69a}
 .pv details{margin-left:15px}.pv summary{color:#ffbc82;cursor:pointer}
 .pv .tools{position:absolute;bottom:16px;right:16px;display:flex;gap:6px}
 @media(max-width:660px){.pv .bar{padding:8px}.pv input,.pv select{width:40vw}.pv .date{font-size:10px}}
 </style><div class="pv"><div class="bar"><b>STARMAP / PLAYER</b><span class="date"></span><button class="physical on">Physical</button><button class="network">Gate network</button><input type="search" placeholder="Find a star…" aria-label="Find a star"><select aria-label="Matching systems"></select><button class="agenda" data-player-panel="agenda">Events</button><button class="missionLog" data-player-panel="missions">Missions</button></div>
 <div class="view"><canvas aria-label="Public interstellar atlas"></canvas><div class="layerPanel" hidden></div><div class="tools"><button class="layers" aria-expanded="false">Layers</button><button class="minus">−</button><button class="plus">+</button><button class="fit">Fit</button></div></div><div class="summary">Select a star</div></div>`
 const get=s=>host.querySelector('.pv '+s)
 const wrap=get('.view'),cv=get('canvas'),g=cv.getContext('2d'),summary=get('.summary'),query=get('input'),results=get('select')
 const bg=document.createElement('canvas');bg.width=1500;bg.height=940
 sky(bg.getContext('2d'),bg.width,bg.height)
 let data={systems:[],edges:[],sectors:[]},net=false,chosen=-1,lock=false,dx=0,dy=0,z=1,x0=0,y0=0,scale=1,pts=[],drag=null
 const layers={'Galaxy background':true,'Grid':false,'Sectors':true,'Gate connections':true,'System names':true,'Fleet & people':true}
 for(const title of Object.keys(layers)){
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='checkbox';input.checked=layers[title]
  input.onchange=()=>{layers[title]=input.checked;draw()}
  label.append(input,title);get('.layerPanel').append(label)
 }
 get('.layers').onclick=()=>{
  const panel=get('.layerPanel')
  panel.hidden=!panel.hidden
  get('.layers').setAttribute('aria-expanded',String(!panel.hidden))
 }
 const stamp=t=>new Date(Date.UTC(2342,2,17,12)+t*60000).toISOString().slice(0,16).replace('T',' ')
 const point=(s,i)=>net?data.schematic[i]||[Math.round(s.x/4)*4+s.x*.15,Math.round(s.y/5)*5+s.y*.15]:[s.x,s.y]
 const coords=([x,y])=>[wrap.clientWidth/2+dx+(x-x0)*scale*z,wrap.clientHeight/2+dy-(y-y0)*scale*z]
 function draw(){
  const w=wrap.clientWidth,h=wrap.clientHeight,r=Math.min(devicePixelRatio||1,2)
  if(!w||!h)return
  if(cv.width!==Math.round(w*r)||cv.height!==Math.round(h*r)){cv.width=w*r;cv.height=h*r}
  g.setTransform(r,0,0,r,0,0);g.fillStyle='#0e0e0c';g.fillRect(0,0,w,h)
  g.lineWidth=1
  const cover=Math.max(w/bg.width,h/bg.height)
  if(layers['Galaxy background'])g.drawImage(bg,(w-bg.width*cover)/2,(h-bg.height*cover)/2,bg.width*cover,bg.height*cover)
  pts=data.systems.map((s,i)=>coords(point(s,i)))
  if(layers.Grid){
   const cell=2**Math.round(Math.log2(86/(scale*z)))*scale*z,[x,y]=coords([0,0])
   g.beginPath()
   for(let i=x%cell;i<w;i+=cell){g.moveTo(i,0);g.lineTo(i,h)}
   for(let j=y%cell;j<h;j+=cell){g.moveTo(0,j);g.lineTo(w,j)}
   g.strokeStyle='#ffffff13';g.stroke()
  }
  if(!net&&layers.Sectors)for(const s of data.sectors){
   g.beginPath();for(const p of s.points)g.lineTo(...coords(p))
   g.closePath();g.strokeStyle=s.color+'88';g.fillStyle=s.color+'18';g.fill();g.stroke()
  }
  const neighbors=new Set(),mapped=new Set(),crew=new Set([...(data.ships||[]),...(data.people||[])].map(o=>o.system))
  const degree=new Map()
  for(const [a,b] of data.edges){
   mapped.add(a);mapped.add(b)
   degree.set(a,(degree.get(a)||0)+1);degree.set(b,(degree.get(b)||0)+1)
   if(a===chosen)neighbors.add(b)
   if(b===chosen)neighbors.add(a)
   if(!layers['Gate connections'])continue
   const active=a===chosen||b===chosen
   g.beginPath();g.moveTo(...pts[a]);g.lineTo(...pts[b]);g.lineWidth=active?2:1
   g.strokeStyle=active?'#ffac65':net?'#eeebdc90':'#e5dfc958';g.stroke()
  }
  g.textAlign='center';g.font='13px system-ui';g.lineWidth=1
  const boxes=[],labels=[],big=data.systems.length>200
  for(let i=0;i<pts.length;i++){
   const [x,y]=pts[i],s=data.systems[i],sel=i===chosen
   if(x< -40||x>w+40||y< -40||y>h+40||net&&!mapped.has(i)&&!sel)continue
   const color={M:'#ef8862',G:'#ffdf94',K:'#ffac6c',O:'#bad6ff',B:'#d2e1ff',A:'#eeeeff',F:'#fff7da'}[s.type]
   const radius=sel?6:big?(mapped.has(i)?Math.min(4,1.4+z*.48):Math.min(3,.8+z*.36)):4
   g.fillStyle=color;g.beginPath();g.arc(x,y,radius,0,7);g.fill()
   if(sel||neighbors.has(i)||crew.has(i)&&layers['Fleet & people']){
    g.beginPath();g.arc(x,y,sel?11:radius+3,0,7)
    g.strokeStyle=crew.has(i)&&layers['Fleet & people']?'#ccdb94':sel?'#ffb674':'#ffab6c90';g.stroke()
   }
   if(sel||layers['System names']&&(!big||neighbors.has(i)||z>=9||z>=4&&mapped.has(i)||degree.get(i)>=(z<2?4:3)))
    labels.push({i,x,y:y+(sel?27:19),priority:sel?10000:neighbors.has(i)?1000:degree.get(i)||0})
  }
  for(const {i,x,y} of labels.sort((a,b)=>b.priority-a.priority)){
   const name=data.systems[i].name,l=g.measureText(name).width+15
   if(boxes.some(([u,v,q])=>Math.abs(x-u)<(l+q)/2&&Math.abs(y-v)<22))continue
   boxes.push([x,y,l]);g.lineWidth=5;g.lineJoin='round';g.strokeStyle='#0d0c0be8';g.strokeText(name,x,y)
   g.fillStyle=i===chosen?'#ffc07a':'#f0eadb';g.fillText(name,x,y)
  }
 }
 function fit(recenter=false){
  const pos=data.systems.map(point),network=new Set(data.edges.flat()),visible=net&&network.size?pos.filter((p,i)=>network.has(i)):pos
  if(!pos.length){x0=y0=dx=dy=0;scale=z=1;return draw()}
  const xs=visible.map(p=>p[0]),ys=visible.map(p=>p[1])
  const lo=Math.min(...xs),hi=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys)
  x0=(lo+hi)/2;y0=(bottom+top)/2;z=1;dx=dy=0
  scale=Math.max(.001,Math.min((wrap.clientWidth-80)/Math.max(2,hi-lo),(wrap.clientHeight-80)/Math.max(2,top-bottom)))
  if(recenter&&lock&&pos[chosen]){[x0,y0]=pos[chosen];z=pos.length>200?4:2}
  draw()
 }
 let panel='star'
 function read(){
  const s=data.systems[chosen]
  summary.replaceChildren()
  for(const button of host.querySelectorAll('.pv [data-player-panel]')){
   const selected=button.dataset.playerPanel===panel
   button.classList.toggle('on',selected)
   button.setAttribute('aria-pressed',String(selected))
  }
  if(panel==='agenda'){
   if(!data.events?.length)summary.textContent='No public events'
   for(const e of data.events||[])line(summary,stamp(e.time)+' · '+e.name+(e.annual?' · annual':''))
   return
  }
  if(panel==='missions'){
   if(!data.missions?.length)summary.textContent='No missions shared.'
   const ordered=(data.missions||[]).slice().sort((a,b)=>Number(b.status==='Active')-Number(a.status==='Active')||(a.deadline??Infinity)-(b.deadline??Infinity))
   for(const m of ordered){
    const entry=line(summary,'','details')
    entry.className='publicJob';entry.dataset.key=m.name
    line(entry,m.name+' · '+m.status+' · '+m.done+' / '+m.total,'summary')
    if(m.deadline!=null)line(entry,'Deadline · '+stamp(m.deadline),'small')
    if(m.brief)line(entry,m.brief)
    for(const item of m.objectives||[])line(entry,(item.done?'✓ ':'○ ')+item.text).classList.toggle('done',item.done)
    if(m.status==='Active')entry.open=true
   }
   return
  }
  if(!s){summary.textContent='Drag to pan · Scroll to zoom · Select a star';return}
  function line(parent,txt,tag='div'){
   const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el
  }
  line(summary,s.name+' · '+s.type+' star','b')
  const links=data.gates.filter(g=>g.source===chosen||g.target===chosen)
  const lanes=new Map()
  function lane(destination,direction){
   const label=direction+data.systems[destination].name
   lanes.set(label,{destination,count:1+(lanes.get(label)?.count||0)})
  }
  for(const g of links){
   const out=g.source===chosen
   lane(out?g.target:g.source,!g.open?'Closed · ':g.direction==='both'?'↔ ':out===(g.direction==='forward')?'→ ':'← ')
  }
  for(const e of data.edges)if(e.includes(chosen)&&!links.some(g=>e.includes(g.source)&&e.includes(g.target)))lane(e.find(i=>i!==chosen),'↔ ')
  const bar=line(summary,lanes.size?'':'No mapped gates')
  bar.className='destinations'
  for(const [label,{destination,count}] of lanes){
   const b=line(bar,label+(count>1?' × '+count:''),'button')
   b.className='destination'
   b.onclick=()=>{query.value='';fill();choose(destination)}
  }
  for(const key of ['ships','people']){
   const group=data[key].filter(o=>o.system===chosen)
   if(group.length)line(summary,group.map(o=>o.name).join(' · '))
  }
  const children=new Map()
  data.locations.forEach((l,i)=>{if(l.system===chosen){if(!children.has(l.parent))children.set(l.parent,[]);children.get(l.parent).push([l,i])}})
  function tree(el,key){
   for(const [l,i] of children.get(key)||[]){
    const label=l.name+' · '+l.kind
    if(!children.has(i))line(el,label)
    else{const box=line(el,'','details');line(box,label+' ('+children.get(i).length+')','summary');tree(box,i)}
   }
  }
  const directory=line(summary,'');directory.className='directory';tree(directory,-1)
 }
 function choose(i,focus=true){
  if(!data.systems[i])return
  panel='star'
  chosen=i;lock=true;results.value=i
  if(focus){[x0,y0]=point(data.systems[i],i);dx=dy=0;z=Math.max(data.systems.length>200?4:2,z)}
  read();draw()
 }
 function fill(){
  const q=query.value.trim().toLowerCase()
  results.replaceChildren(new Option('Select a star',''))
  const group=document.createDocumentFragment()
  data.systems.map((s,i)=>[s,i]).filter(([s])=>s.name.toLowerCase().includes(q)).sort(([a],[b])=>Number(b.name.toLowerCase()===q)-Number(a.name.toLowerCase()===q)||a.name.localeCompare(b.name)).forEach(([s,i])=>group.append(new Option(s.name,i)))
  results.append(group)
  results.value=chosen<0?'':String(chosen)
 }
 query.oninput=fill
 query.onkeydown=e=>{if(e.key==='Enter'&&results.options[1])choose(+results.options[1].value)}
 results.onchange=()=>{if(results.value!=='')choose(+results.value)}
 function zoom(f,x=0,y=0){
  const nz=Math.max(.6,Math.min(500,z*f))
  dx=x+(dx-x)*nz/z;dy=y+(dy-y)*nz/z;z=nz;draw()
 }
 cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.offsetX-cv.clientWidth/2,e.offsetY-cv.clientHeight/2)}
 cv.onpointerdown=e=>{drag=[e.clientX,e.clientY,dx,dy];cv.setPointerCapture(e.pointerId)}
 cv.onpointermove=e=>{
  if(!drag)return
  dx=drag[2]+e.clientX-drag[0];dy=drag[3]+e.clientY-drag[1];draw()
 }
 cv.onpointercancel=()=>drag=null
 cv.onpointerup=e=>{
  if(!drag)return
  if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){
   let min=16,k
   const network=net?new Set(data.edges.flat()):null
   pts.forEach(([x,y],i)=>{if(network&&!network.has(i)&&i!==chosen)return;const d=Math.hypot(x-e.offsetX,y-e.offsetY);if(d<min){min=d;k=i}})
   choose(k,false)
  }else lock=false
  drag=null
 }
 for(const button of ['physical','network'])get('.'+button).onclick=()=>{
  net=button==='network';get('.network').classList.toggle('on',net);get('.physical').classList.toggle('on',!net)
  fit(true)
 }
 get('.plus').onclick=()=>zoom(1.4);get('.minus').onclick=()=>zoom(1/1.4);get('.fit').onclick=()=>{lock=false;fit()}
 for(const button of host.querySelectorAll('.pv [data-player-panel]'))button.onclick=()=>{
  panel=panel===button.dataset.playerPanel?'star':button.dataset.playerPanel
  read();summary.scrollTop=0
 }
 const resize=new ResizeObserver(draw);resize.observe(wrap)
 if(preview){
  const b=document.createElement('button');b.textContent='Return to GM';b.onclick=()=>{resize.disconnect();host.remove();preview()};get('.bar').append(b)
 }
 return value=>{
  const first=!data.systems.length,name=data.systems[chosen]?.name
  data=value||{systems:[],edges:[],gates:[],sectors:[],schematic:[]}
  if(!value)panel='star'
  chosen=name?data.systems.findIndex(s=>s.name===name):-1
  const states=new Map([...summary.querySelectorAll('details')].map(o=>[o.dataset.key||o.firstChild.textContent,o.open])),scroll=summary.scrollTop
  fill();read()
  for(const o of summary.querySelectorAll('details')){
   const key=o.dataset.key||o.firstChild.textContent
   if(states.has(key))o.open=states.get(key)
  }
  summary.scrollTop=scroll
  if(lock&&chosen>=0)[x0,y0]=point(data.systems[chosen],chosen)
  get('.date').textContent=value?stamp(data.now):'Offline'
  if(!value)summary.textContent='Sharing stopped or server unavailable'
  if(first||!value)fit();else draw()
 }
}
export function showPreview(data,onClose){
 const host=document.createElement('div')
 document.body.append(host)
 playerView(host,milkyWay,onClose)(data)
}
export function playerHTML(data){
 const safe=JSON.stringify(data).replaceAll('<','\\u003c')
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Starmap · Player atlas</title><body><script>('+playerView+')(document.body,'+milkyWay+')('+safe+')</script></body></html>'
}
