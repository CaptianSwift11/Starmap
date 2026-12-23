import {pinnedShip} from './history.js'
import {currentSystem,shipState,speed} from './flight.js'
import {borders} from './borders.js'
import {inside,pair} from './cartography.js'
import {milkyWay} from './sky.js'
import {progress} from './model.js'
const $=id=>document.getElementById(id)
export const color={O:'#bed3ff',B:'#c5dafe',A:'#ccdef6',F:'#fff6de',G:'#ffdf94',K:'#ffac6c',M:'#ef8862'}
// Positions are screen coordinates. A carrier and a tender have different
// berth IDs even when they occupy the same point on the chart.
export function shipMarkerSlots(g,height){
 const placed=[]
 return (name,x,y,offset)=>{
  const half=Math.max(13,g.measureText(name).width/2+5)
  if(y<0||y>height)return y-offset
  let sy=y-offset
  const slots=[]
  for(let i=0;i<=placed.length+1;i++)slots.push(y-offset-i*38)
  for(let i=0;i<=placed.length+1;i++)slots.push(y+40+i*38)
  for(const candidate of slots){
   if(candidate<30||candidate>height-12)continue
   if(!placed.some(p=>Math.abs(p.x-x)<half+p.half&&Math.abs(p.y-candidate)<37)){
    sy=candidate;break
   }
  }
  placed.push({x,y:sy,half})
  return sy
 }
}
export const markerTint=(ship,fallback)=>/^#[0-9a-f]{6}$/i.test(ship.pinColor)?ship.pinColor:fallback
export function makeAtlas(inspect,player=false,onLayer,enter){
let moving=null,net=false,model,selection,ox=0,oy=0,placement
const aside=document.querySelector('aside')
const W=1600,H=1000,sky=document.createElement('canvas'),cv=$('map'),g=cv.getContext('2d')
sky.width=W;sky.height=H
const border=borders(cv,draw),physical=()=>{if(net){net=false;fit()}}
const flags={
 'Sector borders':'sectors','Territory overlays':'overlays','Gate connections':'gates','Outposts':'outposts',
 'Unconnected stars':'outer','System names':'names','Fleet':'ships','Characters':'people','Habitable zone in systems':'habitable',
 'Coordinate grid':'grid','Galaxy background':'galaxy'
}
const layer={}
$('layers').innerHTML=Object.keys(flags).map(k=>'<label><input type="checkbox" checked value="'+k+'">'+k+'</label>').join('')+
 '<small>● Settlement　◇ Outpost　+ Uninhabited</small><div id="regions"></div>'
function syncLayers(){
 for(const input of $('layers').querySelectorAll('input[value]')){
  const key=flags[input.value]
  if(key)input.checked=layer[input.value]=model.layers?.[key]??(key!=='habitable')
 }
 if(!$('layers').hidden){
  const panel=$('regions')
  panel.replaceChildren()
  for(const zone of model.sectors||[])if(zone.overlay){
   const row=document.createElement('label'),input=document.createElement('input')
   input.type='checkbox';input.checked=zone.visible!==false;input.dataset.region=zone.id
   row.append(input,zone.name)
   const inspect=document.createElement('button')
   inspect.className='btn';inspect.dataset.do='see:'+zone.id;inspect.textContent='Inspect'
   panel.append(row,inspect)
  }
 }
}
$('layers').onchange=e=>{
 const {value,checked,dataset}=e.target
 if(dataset.region)return onLayer?.('overlay',checked,dataset.region)
 layer[value]=checked
 if(onLayer)onLayer(flags[value],checked)
 else draw()
}
let opening=false,mapScale=0,z=1,px=0,py=0,hits=[],drag=null
milkyWay(sky.getContext('2d'),W,H)
// Keep the same fixed sky in a composited background. A pan or zoom
// should update only the transparent foreground, never resample the sky.
sky.toBlob(blob=>{
 const url=blob?URL.createObjectURL(blob):sky.toDataURL()
 document.documentElement.style.setProperty('--galaxy','url("'+url+'")')
 sky.width=sky.height=1
},'image/png')

const world=(x,y)=>[((x-cv.clientWidth/2-px)/(mapScale*z)+ox),(-(y-cv.clientHeight/2-py-12)/(mapScale*z)+oy)].map(v=>+v.toFixed(3))
function zoneAt(x,y){
 if(net||!layer['Sector borders']&&!layer['Territory overlays'])return
 const [a,b]=world(x,y)
 return model.sectors?.filter(s=>s.visible!==false&&layer[s.overlay?'Territory overlays':'Sector borders']&&inside(s.points,{x:a,y:b})).at(-1)
}
function frame(points){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
 for(const [x,y] of points){
  left=Math.min(left,x);right=Math.max(right,x)
  top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 ox=points.length?(left+right)/2:0
 oy=points.length?(top+bottom)/2:0
 const min=points.length>1 ? .1 : 22
 mapScale=Math.max(.000001,Math.min(Math.max(80,cv.clientWidth-120)/Math.max(min,right-left),Math.max(80,cv.clientHeight-190)/Math.max(min,bottom-top)))
 px=py=0;z=1
}
function draw(){
if(!model||$('atlas').hidden)return
const systems=model.systems,stars=systems.map(s=>s.name),idx=new Map(systems.map((s,i)=>[s.id,i]))
const edges=player?model.edges:model.edges.map(e=>e.map(id=>idx.get(id)))
const connected=new Set(edges.flat())
const visible=i=>i===selection||((!net&&layer['Unconnected stars']||connected.has(i)||!net&&['Core world','Colony','Outpost'].includes(systems[i].settlement))&&(layer.Outposts||systems[i].settlement!=='Outpost'))
const point=i=>{if(moving?.index===i)return moving.preview;const {x,y,u,v}=systems[i]
 if(!net)return [x,y]
 if(Number.isFinite(u)&&Number.isFinite(v))return [u,v]
 return model.schematic?.[i]||[Math.round(x/4)*4+x*.15+(Math.round(y/5)%2?1:0),Math.round(y/5)*5+y*.15]}
const w=cv.clientWidth,h=cv.clientHeight,r=Math.min(devicePixelRatio,2)
if(!w||!h)return
if(cv.width!==Math.round(w*r)||cv.height!==Math.round(h*r)){cv.width=w*r;cv.height=h*r}
g.setTransform(r,0,0,r,0,0)
if(!mapScale)frame([...systems.flatMap((_,i)=>visible(i)?[point(i)]:[]),...(net?[]:(model.sectors||[]).flatMap(zone=>zone.points))])
if(opening){
 opening=false
 if(!net&&systems.length>200&&connected.size>2){
  // Start on the inhabited network. Fit still includes the entire survey.
  const focus=typeof selection==='number'?systems[selection]:systems[[...connected][0]]
  const points=[...connected].map(i=>systems[i])
  const span=Math.max(...points.map(s=>Math.abs(s.x-focus.x)*2))
  const rise=Math.max(...points.map(s=>Math.abs(s.y-focus.y)*2))
  z=Math.max(1,Math.min(50,(w-60)/(span||1)/mapScale,(h-120)/(rise||1)/mapScale))
  px=(ox-focus.x)*mapScale*z;py=(focus.y-oy)*mapScale*z
 }
}
const pt=([x,y])=>[w/2+px+(x-ox)*mapScale*z,h/2+py-(y-oy)*mapScale*z+12],P=i=>pt(point(i))
cv.classList.toggle('withSky',!!layer['Galaxy background'])
g.clearRect(0,0,w,h)
function stroke(path,c,d=[],width=1){g.beginPath();for(let [x,y] of path)g.lineTo(x,y);g.strokeStyle=c;g.lineWidth=width;g.setLineDash(d);g.stroke();g.setLineDash([])}
if(layer['Coordinate grid']){let step=82*z;for(let x=(w/2+px)%step;x<w;x+=step)stroke([[x,0],[x,h]],'#ffffff0d');for(let y=(h/2+py)%step;y<h;y+=step)stroke([[0,y],[w,y]],'#ffffff0d')}
if(!net&&(border.active||layer['Sector borders']||layer['Territory overlays']))border.draw(g,(model.sectors||[]).filter(v=>v.visible!==false&&layer[v.overlay?'Territory overlays':'Sector borders']),pt,world,selection)
const gateRules=new Map()
for(const rule of model.gates||[]){
 const key=pair(rule.source,rule.target)
 if(!gateRules.has(key))gateRules.set(key,[])
 gateRules.get(key).push(rule)
}
if(layer['Gate connections'])for(const [i,j] of edges){
 if(!visible(i)||!visible(j))continue
 const a=P(i),b=P(j),source=player?i:systems[i].id,target=player?j:systems[j].id
 if(Math.max(a[0],b[0])< -30||Math.min(a[0],b[0])>w+30||Math.max(a[1],b[1])< -30||Math.min(a[1],b[1])>h+30)continue
 const rules=gateRules.get(pair(source,target))||[null]
 const rule=rules.find(r=>r?.id===selection)||rules.find(r=>r?.open&&!r.hidden)||rules.find(r=>r?.open)||rules[0]
 const hot=!aside.hidden&&([i,j].includes(selection)||rule?.id!=null&&rule.id===selection)
 const col=rule&&!rule.open?'#d57e68':hot?'#ffbc83':net?'#d8d4c69c':'#d9ceac70'
 stroke([a,b],col,rule?.hidden?[2,5]:rule&&!rule.open?[6,6]:[],hot?1.75:net?1.35:Math.min(1,.25+mapScale*z*.05))
 if(rule&&(rules.length===1||!rule.open)&&(!rule.open||rule.direction!=='both')){
  g.save();g.translate((a[0]+b[0])/2,(a[1]+b[1])/2)
  g.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])+((rule.source===source)===(rule.direction==='forward')?0:Math.PI))
  if(rule.open)stroke([[-5,-5],[3,0],[-5,5]],'#ffbd86',[],2)
  else{stroke([[-4,-4],[4,4]],col,[],2);stroke([[4,-4],[-4,4]],col,[],2)}
  g.restore()
 }
}
if(!stars.length&&!model.sectors?.length&&!border.active){g.fillStyle='#dedcd5';g.font='16px Arial';g.textAlign='center';g.fillText(player?'No public systems':'Use + System to place your first star',w/2,h/2)}
hits=[];const boxes=[]
function textAt(name,x,y,c,bold=false,labelId=stars.indexOf(name)){
g.font=(bold?'bold ':'')+(stars.length>80&&!bold&&mapScale*z<20?'11':'13')+'px Arial';g.textAlign='center';let width=g.measureText(name).width+7
if(!bold&&boxes.some(([u,v,l])=>Math.abs(y-v)<16&&Math.abs(x-u)<(width+l)/2))return
boxes.push([x,y,width]);hits.push([x,y-5,labelId,true]);g.strokeStyle='#0b0c0bef';g.lineWidth=4;g.strokeText(name,x,y);g.fillStyle=c;g.fillText(name,x,y)
}
function disc(x,y,a,c){g.beginPath();g.arc(x,y,a,0,Math.PI*2);g.fillStyle=c;g.fill()}
const slot=shipMarkerSlots(g,h),shipPoints=new Map()
if(layer.Fleet||layer.Characters)for(const ship of [...(model.ship?[model.ship]:[]),...(model.fleet||[])]){
 const id=ship===model.ship?'ship':ship.id
 if(!pinnedShip(model,ship))continue
 const tint=markerTint(ship,'#ff9455')
 const current=(ship.flight||ship.rest)&&currentSystem(ship,model.now,model)
 const [ax,ay]=P(idx.get(current||ship.from)),[bx,by]=P(idx.get(current||ship.to)),t=current?1:progress(model,ship)
 const sx=ax+t*(bx-ax),y=ay+t*(by-ay)
 g.font='bold 13px Arial'
 // Keep a docked vessel just clear of the star. Only the selected star
 // has a targeting reticle that requires a little more clearance.
 const sy=slot(ship.name,sx,y,t===1?(!aside.hidden&&selection===idx.get(current||ship.to)?30:18):0)
 shipPoints.set(id,[sx,sy])
 if(!layer.Fleet&&selection!==id)continue
 if(t<1)stroke([[ax,ay],[bx,by]],'#ff9559',[5,4],2)
g.save();g.translate(sx,sy);g.rotate(Math.atan2(by-ay,bx-ax));g.fillStyle=tint;g.beginPath();g.moveTo(10,0);g.lineTo(-8,7);g.lineTo(-5,0);g.lineTo(-8,-7);g.closePath();g.fill();g.restore()
textAt(ship.name,sx,sy-13,tint,true,id);hits.push([sx,sy,id])
}
if(!player&&layer.Characters){
 const parents=new Map((model.locations||[]).map(b=>[b.id,b.parent]))
 const used=new Map()
 for(const p of model.people||[]){
  if(!p.at||!(p.characterType==='PC'||p.role==='PC'||p.partyId||p.id===selection))continue
  let k=p.at
  while(parents.has(k))k=parents.get(k)
  let origin=shipPoints.get(k)
  if(!origin&&idx.has(k))origin=P(idx.get(k))
  if(!origin)continue
  const offset=used.get(k)||0;used.set(k,offset+1)
  // Crew sit beside the hull, below its name. Characters at a star keep
  // their small vertical offset so the system label remains clear.
  const aboard=shipPoints.has(k)
  const x=origin[0]+18+offset*16,y=origin[1]-(aboard?0:8)
  g.fillStyle='#c4d796';disc(x,y-4,3,'#c4d796');g.fillRect(x-4,y,8,6)
  hits.push([x,y,p.id])
  if(p.id===selection||z>4){
   let nameX=x
   if(aboard){
    const label=boxes.find(([u,v])=>u===origin[0]&&v===origin[1]-13)
    if(label){
     g.font=(p.id===selection?'bold ':'')+'13px Arial'
     nameX=Math.max(x,label[0]+label[2]/2+8+g.measureText(p.name).width/2)
     if(nameX+g.measureText(p.name).width/2>w)nameX=label[0]-label[2]/2-8-g.measureText(p.name).width/2
    }
   }
   textAt(p.name,nameX,y-12,'#d9eeae',p.id===selection,p.id)
  }
 }
}
const density=mapScale*z,compact=stars.length>80,names=[]
const code=i=>/^[A-Z]\d*-\d+$/i.test(stars[i])
for(let i of stars.map((_,i)=>i).sort((i,j)=>(j===selection)-(i===selection)||code(i)-code(j)||(systems[j].population||0)-(systems[i].population||0))){
if(!visible(i))continue
let [x,y]=P(i),c=color[systems[i].type],a=4.5,sel=i===selection&&!aside.hidden
hits.push([x,y,i])
if(x< -100||x>w+100||y< -50||y>h+50)continue
const star=systems[i]
if(!sel&&star.settlement==='Outpost'){
 g.lineWidth=1.3;g.strokeStyle=c;const v=Math.min(5,1.5+density*.15)
 g.beginPath();g.moveTo(x,y-v);g.lineTo(x+v,y);g.lineTo(x,y+v);g.lineTo(x-v,y);g.closePath();g.stroke()
}else if(!sel&&['Unexplored','Barren'].includes(star.settlement)){
 const v=Math.min(3.5,.5+density*.12)
 stroke([[x-v,y],[x+v,y]],c+'a0',[],1.15);stroke([[x,y-v],[x,y+v]],c+'a0',[],1.15)
}else if(compact&&!sel){
 a= Math.min(4,1.05+density*.145)
 disc(x,y,a*2,c+'25');disc(x,y,a,c)
}else{
let gradient=g.createRadialGradient(x,y,0,x,y,a*4.7)
gradient.addColorStop(0,c+'8a');gradient.addColorStop(.35,c+'27');gradient.addColorStop(1,c+'00');disc(x,y,a*4.7,gradient);disc(x,y,a,c);disc(x,y,a*.54,'#fff7df')
}
if(sel){g.strokeStyle='#ff995a';g.lineWidth=1.5;g.beginPath();g.arc(x,y,15,0,Math.PI*2);g.stroke();for(let m of [-1,1]){stroke([[x+13*m,y],[x+21*m,y]],'#ff9556');stroke([[x,y+13*m],[x,y+21*m]],'#ff9556')}}
if(sel||layer['System names']&&(!compact||density>(connected.has(i)?24:38)||!code(i)&&density>5))names.push([(systems[i].hidden?"GM · ":"")+stars[i],x,y+(sel?34:16),sel?'#ffae75':'#eeeae0',sel,i])
}
for(const label of names)textAt(...label)
cv.ruler?.paint(g,(xyz,id)=>net&&idx.has(id)?P(idx.get(id)):pt(xyz))
if(border.active)border.draw(g,[],pt,world,selection,true)
let unit=2**Math.round(Math.log2(95/(mapScale*z)))
$('scale').innerHTML=net?'GATE SCHEMATIC':'<span><i style="width:'+mapScale*unit*z+'px"></i>'+unit+' LY</span>'
for(let k of ['physical','network'])$(k).classList.toggle('active',net===(k==='network'))
}
function fit(){mapScale=0;z=1;px=py=0;draw()}
function zoom(f,x=0,y=0){let nz=Math.max(.65,Math.min(500,z*f));px=x+(px-x)*nz/z;py=y+(py-y)*nz/z;z=nz;draw()
 if(enter&&f>1&&!placement&&!border.active&&!cv.ruler&&mapScale*z>75&&z>2){
  const h=hit({offsetX:x+cv.clientWidth/2,offsetY:y+cv.clientHeight/2+12})
  if(h?.[0]<38&&typeof h[1]==='number')enter(model.systems[h[1]].id)
 }
}
function returnTo(x,y){
 net=false;draw()
 const close=Math.max(1,Math.min(500,22/mapScale))
 z=Math.max(close,z*.88)
 px=(ox-x)*mapScale*z;py=(y-oy)*mapScale*z;draw()
}
function center(i){let v=hits.find(a=>a[2]===i&&!a[3]);if(v){px+=cv.clientWidth/2-v[0];py+=cv.clientHeight/2-v[1];draw();return true}}
cv.onwheel=e=>{e.preventDefault();if(moving)return;zoom(Math.exp(-e.deltaY*.001),e.offsetX-cv.clientWidth/2,e.offsetY-cv.clientHeight/2-12)}
const hit=e=>{
 let best=Infinity,key
 for(const [x,y,id] of hits){
  const d=(x-e.offsetX)**2+(y-e.offsetY)**2
  if(d<best){best=d;key=id}
 }
 if(key!=null)return [Math.sqrt(best),key]
}
function hover(e){
 const h=hit(e),k=h?.[0]<15?h[1]:null
 const ship=k==='ship'?model.ship:model.fleet?.find(o=>o.id===k)
 const s=ship&&!player?shipState(model,ship):null
 cv.title=ship?ship.name+(s?' · '+speed(s.v).toFixed(2)+' km/s':''):typeof k==='number'?model.systems[k].name:model.people?.find(o=>o.id===k)?.name||''
 cv.style.cursor=placement?.star!=null?'grab':placement?'crosshair':k!=null?'pointer':'grab'
}
cv.onpointerdown=e=>{
 cv.setPointerCapture(e.pointerId)
 if(border.down(e.offsetX,e.offsetY))return
 $('layers').hidden=true
 if(placement?.star!=null){
  const i=placement.star
  if(hits.some(([x,y,id])=>id===i&&Math.hypot(x-e.offsetX,y-e.offsetY)<20)){
   const {x,y}=model.systems[i]
   moving={index:i,preview:[x,y],x,y,u:e.clientX,v:e.clientY}
   cv.style.cursor='grabbing';return
  }
 }
 drag=[e.clientX,e.clientY,px,py]
}
function dragPoint(e){
 const d=moving
 return [d.x+(e.clientX-d.u)/(mapScale*z),d.y-(e.clientY-d.v)/(mapScale*z)].map(v=>+v.toFixed(3))
}
cv.onpointermove=e=>{
 if(border.move(e.offsetX,e.offsetY))return
 if(moving){moving.preview=dragPoint(e);draw();return}
 if(!drag)return hover(e)
 px=drag[2]+e.clientX-drag[0];py=drag[3]+e.clientY-drag[1];draw()
}
cv.onpointerup=e=>{
 if(moving){
  const drop=placement,point=dragPoint(e),moved=Math.hypot(e.clientX-moving.u,e.clientY-moving.v)>=3
  moving=null;cv.style.cursor='grab'
  if(moved){place(null);drop(...point)}
  draw();return
 }
 if(placement?.star!=null){drag=null;return}
 if(border.active){border.up();return}
 const click=drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5
 drag=null
 if(!click)return
 const h=hit(e),zone=zoneAt(e.offsetX,e.offsetY)
 if(cv.ruler){
  const star=hits.filter(([, ,id])=>typeof id==='number').map(([x,y,k])=>[Math.hypot(e.offsetX-x,e.offsetY-y),0,k]).filter(([d])=>d<16).sort((a,b)=>a[0]-b[0])[0]
  if(net&&!star)return cv.ruler.select(null,null)
  return cv.ruler.select(star?model.systems[star[2]].id:null,[(e.offsetX-cv.clientWidth/2-px)/(mapScale*z)+ox,-(e.offsetY-cv.clientHeight/2-py-12)/(mapScale*z)+oy,0])
 }
 if(placement){
  const f=placement
  if(f.pick&&(!h||h[0]>=19||typeof h[1]!=='number'))return
  place(null)
  const coords=f.measuring?[(e.offsetX-cv.clientWidth/2-px)/(mapScale*z)+ox,-(e.offsetY-cv.clientHeight/2-py-12)/(mapScale*z)+oy]:world(e.offsetX,e.offsetY)
  f(...coords,h&&h[0]<19?h[1]:undefined)
 }else if(h&&h[0]<19)inspect(h[1])
 else if(zone&&!player)inspect(zone.id)
}
cv.ondblclick=e=>{
 if(cv.ruler||border.active||placement)return
 const h=hit(e)
 if(enter&&h?.[0]<18&&typeof h[1]==='number')return enter(model.systems[h[1]].id)
 const zone=zoneAt(e.offsetX,e.offsetY)
 if(zone){frame(zone.points);draw()}
}
cv.onpointercancel=()=>{drag=null;moving=null;border.up();draw()}
new ResizeObserver(draw).observe(cv)
function size(w){document.documentElement.style.setProperty('--width',Math.max(265,Math.min(w,innerWidth*.48))+'px')}
let handle=$('handle')
function place(fn,text='Click to place · Cancel ×',pick=false){if(moving){moving=null;draw()}if(fn)fn.pick=pick;placement=fn;$('placement').textContent=text;cv.style.cursor=fn?'crosshair':'grab';$('placement').hidden=!fn}
if(handle){
handle.onpointerdown=e=>handle.setPointerCapture(e.pointerId)
handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))size(innerWidth-e.clientX)}
handle.ondblclick=()=>size(340)
handle.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key))size(aside.offsetWidth+(e.key==='ArrowLeft'?24:-24))}
}
return {draw,fit,center,returnTo,place,physical,border,get network(){return net},get moving(){return placement?.star!=null||placement?.measuring},
 moveStar(index,done){
  physical();draw()
  const star=hits.find(h=>h[2]===index&&!h[3])
  if(star&&(star[0]<26||star[1]<90||star[0]>cv.clientWidth-26||star[1]>cv.clientHeight-40))center(index)
  done.star=index
  place(done,'Drag '+model.systems[index].name+' · Cancel ×');cv.style.cursor='grab'
 },
 editBorder(points,done){physical();layer['Sector borders']=true;$('layers').querySelector('input').checked=true;border.edit(points,done)},
 update(data,id){const changed=model?.layers!==data.layers||!model;model=data;selection=id;if(changed||!$('layers').hidden)syncLayers();draw()},mode(v){if(net!==v){net=v;fit()}},action(a){
 if(a==='physical'||a==='network'){place(null);net=a==='network';fit();if(typeof selection==='number'&&model.systems[selection])center(selection)}
 if(a==='plus'||a==='minus')zoom(a==='plus'?1.35:1/1.35)
 if(a==='opening'){opening=true;fit()}
 if(a==='fit')fit()
 if(a==='layers'){$('layers').hidden=!$('layers').hidden;syncLayers()}
}}
}
