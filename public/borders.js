import {checkPolygon} from './cartography.js'

// All changes stay in a scratch polygon until the GM applies them.
export function borders(canvas,redraw){
 let draft=null,coords,screen,dragging,hover,selected=-1,source
 const controls=document.getElementById('borderTools')
 const edit=(points,done)=>{
  draft=points.map(p=>p.slice());source=done;selected=-1;hover=null
  controls.hidden=false
  controls.innerHTML='<span id="borderHint"></span><button id="dropPoint">Remove point</button><button id="applyBorder" class="primary">Apply</button><button id="cancelBorder">Cancel</button>'
  controls.querySelector('#dropPoint').onclick=remove
  controls.querySelector('#applyBorder').onclick=finish
  controls.querySelector('#cancelBorder').onclick=cancel
  update()
 }
 function update(msg){
  controls.querySelector('#borderHint').textContent=msg||draft.length+' pts · '+(draft.length<3?'Click to draw':'Drag points · Click edge to insert')
  controls.querySelector('#dropPoint').disabled=!draft.length
  controls.querySelector('#applyBorder').disabled=draft.length<3
  redraw()
 }
 function cancel(){
  if(!draft)return
  draft=null;hover=null;dragging=null;selected=-1;controls.hidden=true;redraw()
 }
 function finish(){
  if(!draft)return
  try{checkPolygon(draft)}catch(e){return update(e.message)}
  const pts=draft,done=source;cancel();done(pts)
 }
 function remove(){
  if(!draft?.length)return
  draft.splice(selected<0?draft.length-1:selected,1);selected=-1;update()
 }
 function nearest(x,y){
  const path=draft.map(screen)
  const i=path.findIndex(([a,b])=>Math.hypot(x-a,y-b)<10)
  if(i!==-1)return {i}
  if(path.length>=3)for(let j=0;j<path.length;j++){
   const [a,b]=path[j],[c,d]=path[(j+1)%path.length]
   const dx=c-a,dy=d-b,r=((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)
   if(r>0&&r<1&&Math.hypot(x-a-r*dx,y-b-r*dy)<10)return {insert:j+1}
  }
  return {}
 }
 function down(x,y){
  if(!draft)return false
  const {i,insert}=nearest(x,y)
  if(i!==undefined){selected=i;dragging=i}
  else{
   selected=insert??draft.length
   draft.splice(selected,0,coords(x,y));dragging=selected
  }
  update();return true
 }
 function move(x,y){
  if(!draft)return false
  hover=coords(x,y)
  if(dragging!=null)draft[dragging]=hover
  canvas.style.cursor=dragging!=null?'grabbing':'crosshair';redraw();return true
 }
 function draw(g,zones,project,world,active,overlay=false){
  screen=project;coords=world
  function trace(list){
   g.beginPath();list.forEach(p=>g.lineTo(...project(p)));g.closePath()
  }
  g.save()
  for(const zone of zones){
   const hot=zone.id!=null&&zone.id===active
   trace(zone.points)
   g.fillStyle=zone.color+(hot?'2e':'14');g.fill()
   g.lineWidth=hot?2.3:1.3;g.strokeStyle=zone.color+(hot?'ff':'bc')
   g.setLineDash(zone.hidden?[3,5]:[10,4]);g.stroke()
   const points=zone.points.map(project)
   const x=points.map(p=>p[0]),y=points.map(p=>p[1])
   const mid=(Math.max(...x)+Math.min(...x))/2,top=Math.min(...y)+18
   g.textAlign='center';g.font='bold 12px monospace'
   const title=(zone.hidden?'GM / ':'')+zone.name.toUpperCase()
   if(!hot&&(Math.max(...y)-Math.min(...y)<68||Math.max(...x)-Math.min(...x)<g.measureText(title).width+24))continue
   g.lineWidth=3;g.strokeStyle='#121311';g.setLineDash([]);g.strokeText(title,mid,top)
   g.fillStyle=zone.color;g.fillText(title,mid,top)
  }
  if(overlay&&draft){
   g.setLineDash([]);trace(draft);g.strokeStyle='#ff995a';g.lineWidth=2;g.stroke()
   g.fillStyle='#ff995a17';g.fill()
   if(hover&&draft.length&&dragging==null){
    g.beginPath();g.moveTo(...project(draft.at(-1)));g.lineTo(...project(hover));g.setLineDash([4,4]);g.stroke();g.setLineDash([])
   }
   draft.forEach((p,i)=>{
    g.beginPath();g.arc(...project(p),i===selected?7:5,0,2*Math.PI)
    g.fillStyle=i===selected?'#ff995a':'#131411';g.fill();g.stroke()
   })
  }
  g.restore()
 }
 return {edit,cancel,draw,down,move,up(){dragging=null},get active(){return !!draft},key(e){
  if(!draft)return false
  if(e.key==='Escape')cancel()
  else if(e.key==='Enter')finish()
  else if(['Delete','Backspace'].includes(e.key))remove()
  else return false
  e.preventDefault();return true
 }}
}
