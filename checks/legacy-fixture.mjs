// Synthetic 2.x input for migration, navigation, rendering and privacy tests.
// The square grid gives the tests a known shortest path without a saved game.
// The orbits below are test values, not an astronomical reference catalogue.
export function legacyFixture({large=false}={}){
 const width=large?20:5,connected=width**2,total=large?1024:connected+3
 const systems=[],bodies=[],edges=[]
 for(let i=0;i<total;i++){
  const gm=i===connected-1
  const id=i===0?'Sol':gm?'TestLab':'Node'+i
  const kind=gm||i>=connected?'outer':i%4===1?'outpost':'colony'
  systems.push({id,name:id,m:1,x:i%width*6,y:Math.floor(i/width)*6,kind,gm,
   population:kind==='colony'?2000000:kind==='outpost'?5000:0,
   unsuitable:kind==='outer',sector:i<connected?'grid':'',note:i===0?'Sol':''})
 }
 const rect=(lo,hi)=>[{x:lo,y:lo},{x:hi,y:lo},{x:hi,y:hi},{x:lo,y:hi}]
 const last=(width-1)*6
 const sectors=[{id:'grid',name:'Test grid',pts:rect(-3,last+3),color:'#ada589'}]
 const overlays=[{id:'overlay',name:'Relic survey',pts:rect(last-2,last+2),color:'#d39c7e',gm:true,overlay:true}]
 for(const [i,[id,r,m]] of [
  ['Mercury',.39,.055],['Venus',.72,.815],['Earth',1,1],['Mars',1.52,.107],
  ['Jupiter',5.2,318],['Saturn',9.55,95],['Uranus',19.2,14.5],['Neptune',30,17]
 ].entries())bodies.push({id,name:id,sys:'Sol',type:'Planet',r,m,a:i*41,note:id})
 bodies.push({id:'Luna',name:'Luna',sys:'Sol',parent:'Earth',type:'Moon',r:.00257,m:.012,a:60})
 bodies.push({id:'TestSite',name:'Test site',sys:'Sol',parent:'Luna',type:'Station',r:0,surfaceKind:'Observatory'})
 for(const [parent,moons] of [
  ['Jupiter','Metis Adrastea Amalthea Thebe Io Europa Ganymede Callisto'],
  ['Saturn','Mimas Enceladus Tethys Dione Rhea Titan Iapetus Hyperion Janus Epimetheus Atlas Prometheus Pandora Pan']
 ]){
  const major=moons.split(' ')
  for(let j=0;j<(large?256:24);j++){
   const id=major[j]||parent+'-minor-'+j
   bodies.push({id,name:id,type:'Moon',sys:'Sol',parent,r:.0008+.00033*j,m:.0002,a:(j*37)%360})
  }
 }
 function link(from,to){
  const i=edges.length,gm=systems[from].gm||systems[to].gm
  const [a,b]=[from,to].map((index,k)=>{
   const id='port'+i+'-'+k
   bodies.push({id,name:'Port '+i+'-'+k,type:'Gate',sys:systems[index].id,
    r:1.3+(i%9)*.19,m:0,a:(i*53+180*k)%360,gm})
   return id
  })
  edges.push({id:'lane'+i,a,b,gm})
 }
 for(let i=0;i<connected;i++){
  if(i%width)link(i-1,i)
  if(i>=width)link(i-width,i)
 }
 link(0,1)
 const ships=[{id:'TestCourier',name:'TestCourier',home:'Earth',g:.4,gm:true,note:'TestCourier'},
  {id:'TestFerry',name:'TestFerry',home:'Mars',g:.3,gm:true}]
 const characters=Array.from({length:12},(_,i)=>({
  id:'staff'+i,name:'Crew member '+(i+1),role:i===0?'PC':'NPC',gm:true,
  at:i<4?'TestCourier':i<6?'TestFerry':'Earth',crew:i<6,group:i<6?'Flight team':'Reserve team'
 }))
 return {version:1,name:'Grid test',time:0,systems,bodies,sectors,overlays,edges,ships,characters}
}
