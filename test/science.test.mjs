import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {referenceEngine} from '../checks/science-engine.mjs'
import {blank,validate} from '../public/model.js'
import {integrate} from '../public/workshop.js'
import {offlineStudio} from '../studio.mjs'
const engine=referenceEngine(readFileSync(new URL('../public/survey-engine.js',import.meta.url),'utf8'))
const earth={age:4.5,metal:0,m:1,mass:1,radius:6371,distance:1,e:0,year:365.25,kind:'rock',snow:2.7,formation:'Rocky',earth:true}
const roll=(options={},overrides={})=>engine.planetModel({...earth,...overrides},'test',options)
test('player HTML stays current, systems round trip without trusting private fields or caller IDs',()=>{
 assert.equal(readFileSync(new URL('../Starmap System Studio.html',import.meta.url),'utf8'),offlineStudio())
 const patterns=new Set(),orbits=new Set(),counts=new Set()
 for(let n=0;n<150;n++){
  const {model,file}=engine.make(n)
  patterns.add(model.config.pattern)
  if(n%5===0)assert.deepEqual(engine.make(n).model,model)
  const sol=engine.make(n,{style:'sol'},'G',1).model.bodies.filter(b=>b.kind==='Planet')
  counts.add(sol.length);orbits.add(sol.map(b=>b.a).join(' '))
  const locked=engine.make(n,{style:'migrated',reserve:true,circular:true}).model
  assert.ok(locked.bodies.every(b=>!b.ecc&&(b.mass<30||!engine.touchesBand(b,locked.band))))
  file.system.note='Old path';file.system.gm=true;file.system.draft='Old content'
  const read=engine.readSystem215(file),again=engine.readSystem215(file)
  assert.notEqual(again.system.id,read.system.id)
  assert.ok(!read.system.note&&!read.system.gm&&!read.system.draft)
  const c=blank('Survey '+n)
  integrate(c,read,{x:1,y:2,notes:true,uuid:randomUUID})
  validate(c)
  assert.equal(c.locations.length,file.bodies.length)
  assert.equal(c.locations.filter(l=>l.kind==='Gate').length,n%3)
  assert.equal(c.edges.length,0)
  assert.ok(c.systems[0].noteEnabled&&c.locations.every(o=>o.noteEnabled))
  if(file.bodies.length){
   file.bodies[0].parent=file.bodies[0].id
   assert.throws(()=>engine.readSystem215(file))
   file.bodies[0].parent='';file.bodies[0].name='<b>Planet</b>'
   assert.throws(()=>engine.readSystem215(file))
  }
 }
 assert.ok(patterns.size>=7&&counts.size>=3&&orbits.size>140)
})
test('planet climate, gases, shielding, world types, temperatures and independent life overrides',()=>{
 const reference=roll()
 assert.ok(reference.mean>285&&reference.mean<290)
 assert.ok(roll({co2:1000}).mean>reference.mean)
 assert.ok(roll({pressure:0}).mean<reference.mean)
 assert.ok(roll({albedo:.6}).mean<reference.mean)
 assert.ok(roll({field:0}).radiation>reference.radiation)
 assert.equal(roll({tilt:0}).lo,roll({tilt:0}).hi)
 assert.equal(roll({},{distance:2}).flux,.25)
 assert.throws(()=>roll({co2:900000,ch4:200000}))
 for(const kind of ['gas','mini','iceGiant','rock','ice']){
  const world={earth:false,distance:6,mass:2,radius:8000,e:.13,year:4000,kind}
  const base=roll({},world)
  for(const life of ['none','any','microbial','multi','complex','rich']){
   const x=roll({life},world)
   if(life==='any')assert.notEqual(x.ecology.stage,'none')
   else assert.equal(x.ecology.stage,life)
   assert.equal(x.mean,base.mean);assert.deepEqual(x.gases,base.gases)
   assert.equal(x.ecology.soil==null,x.giant)
   assert.equal(x.ecology.compatibility==null,life==='none')
   assert.match(x.sections[1][1]['Seasonal range estimate'],/°F/)
  }
 }
})
test('biospheres show all food outcomes, independent soil outliers and rare Earth-like compatibility',t=>{
 const cfg={age:4.5,earth:false,giant:false,liquid:true,mean:289,lo:270,hi:304,radiation:.015,water:900,pressure:1,oxygen:true,metal:1,active:true}
 let n=0,low=0,rare=0,unusual=0
 const stages=new Set(),foods=new Set()
 for(let i=0;i<25000;i++){
  const r=engine.biosphere(key=>engine.surveyRng('planet/'+key+'/'+i),cfg)
  stages.add(r.stage)
  if(r.stage==='none')continue
  foods.add(r.food)
  n++
  if(r.compatibility<35)low++
  if(r.food==='Earth-Like')rare++
  if(r.compatibility<10&&r.soil>90)unusual++
 }
 t.diagnostic(n+' living samples, '+(low*100/n).toFixed(2)+'% below 35%, '+(rare*100/n).toFixed(2)+'% Earth-Like, '+unusual+' low-compatibility high-soil outliers')
 assert.ok(low/n>.65&&low/n<.8&&rare>0&&rare/n<.01&&unusual>0)
 assert.equal(stages.size,5);assert.equal(foods.size,8)
})
test('frozen ocean basins, drainage, hot and cold deserts, seasonal forecasts and the surface ruler',()=>{
 const settings={seed:'meridian',years:90,plates:14}
 const input=(meanC,water=2700)=>engine.surfaceInputs(roll({meanC,water}),earth)
 const raster=(temp,water)=>engine.surfaceRaster(input(temp,water),settings,256)
 const w=raster(15),c=raster(-5),f=raster(-65),d=raster(15,0)
 assert.deepEqual(w.height,c.height);assert.deepEqual(c.height,f.height)
 assert.ok(c.openSea>0&&c.frozenSea>0&&f.frozenSea>.69&&!f.openSea)
 assert.ok(w.river.some(Boolean)&&!d.river.some(Boolean)&&!f.river.some(Boolean))
 assert.ok(d.biome.includes(17)&&d.biome.includes(7))
 const run=(h,lat=0,extra={})=>engine.forecast213({...input(15),...extra},w,16512,0,lat,h,'test')
 const forecast=run(0)
 assert.equal(forecast.rows.length,7)
 assert.deepEqual(forecast.rows.slice(1),run(24).rows.slice(0,-1))
 assert.equal(run(365.25*6,1.5).sun,'Polar day');assert.equal(run(365.25*6,-1.5).sun,'Polar night')
 assert.ok(run(0,0,{pressure:0}).rows.every(x=>!x.wind&&x.condition==='Airless'))
 const a=engine.surfaceArc214([0,0],[Math.PI,0]),b=engine.surfaceArc214([Math.PI,0],[Math.PI,Math.PI/2])
 assert.equal(a.angle+b.angle,Math.PI*1.5)
 assert.ok(a.at(.5).every(Number.isFinite))
})
test('regional climate preserves the polar gradient, heat storage and reversed seasons at extreme tilt',t=>{
 const s={tilt:23.44,year:365.25,mean:288,water:2700,cover:.71,pressure:1,radius:6371,gravity:1,active:true,mobile:true,green:true,rotation:24,albedo:.3,flux:1}
 const raster=opts=>engine.surfaceRaster({...s,...opts},{seed:'Meridian',years:90,plates:14},192)
 const gradient=base=>{
  const avg=j=>base.temperature.slice(j*192,(j+1)*192).reduce((a,b)=>a+b,0)/192
  return (avg(48)-(avg(1)+avg(94))/2)*1.8
 }
 const normal=gradient(raster()),dense=gradient(raster({pressure:8})),high=gradient(raster({tilt:80}))
 t.diagnostic('Equator minus polar mean in °F · '+[normal,dense,high].map(v=>v.toFixed(1)).join(', '))
 assert.ok(normal>35&&normal>dense&&high<0)
 assert.ok(raster({cover:1}).season[500]<raster({cover:0,water:0}).season[500])
 const ellipse={...s,ecc:.4,orbitStart:.125,seasonStart:.24,tilt:0},base=raster(ellipse)
 for(let i=0;i<24;i++){
  const star=engine.solar214(ellipse,i*s.year)
  const sample=engine.seasonRaster214(base,ellipse,star)
  assert.ok(Math.abs(engine.orbitalPhase216(ellipse,star.phase,true)-star.timePhase)<1e-7)
  assert.ok(Math.abs(sample.temperature[500]-base.temperature[500]-engine.climateAt216(base,500,star.timePhase))<.001)
 }
})

test('water inventories and regional thaw on cold planets obey pressure and manual overrides',()=>{
 const c={...earth,earth:false,waterModel:1}
 const options={meanC:-5,water:2700,pressure:1,tilt:23,albedo:.3}
 const wet=roll(options,c)
 assert.ok(wet.cover>0&&wet.cover<wet.basinCover)
 assert.match(wet.sections[2][1]['Water state'],/Regional/)
 for(const change of [{water:0},{pressure:0},{meanC:-60},{meanC:140}]){
  assert.equal(roll({...options,...change},c).cover,0)
 }
 assert.equal(roll(options,{...c,waterModel:0}).cover,0)
 const hot=roll({...options,meanC:95},c)
 const input=engine.surfaceInputs(hot,c)
 const map=engine.surfaceRaster(input,{seed:'water',years:90,plates:14},128)
 for(const view of [map,engine.seasonRaster214(map,input,engine.solar214(input,0))]){
  assert.ok(view.evaporated>0)
  assert.ok(Math.abs(view.openSea+view.frozenSea+view.evaporated-view.cover)<.00001)
 }
})

test('new and original climate seeds survive player system imports',()=>{
 const {file}=engine.make(9,{style:'sol'},'G',1,'colony')
 const b=file.bodies.find(o=>o.type==='Planet'&&!o.envelope&&o.r>.95&&o.r<1.68)
 assert.ok(b)
 const c=engine.planetContext(b)
 assert.ok(c.colony)
 for(const version of [0,1]){
  b.planetProfile={seed:'sea',options:{},...(version?{waterModel:version}:{})}
  const expected=engine.planetModel({...c,waterModel:version},'sea')
  const imported=engine.readSystem215(file).bodies.find(o=>o.name===b.name).planetProfile
  assert.equal(imported.waterModel,version)
  assert.equal(imported.mean,expected.mean)
  assert.equal(imported.surfaceInputs.water,expected.water)
 }
})

test('seeded habitable-zone water distributions remain near campaign targets',t=>{
 for(const [mode,goal] of [['field',.35],['colony',.65]]){
  let total=0,visible=0,regional=0
  for(let i=0;i<500;i++){
   const {file}=engine.make(i,{style:'auto'},'',0,mode)
   const zone=engine.climateBand(file.system.m)
   for(const b of file.bodies){
    if(b.type!=='Planet'||b.envelope||b.r<zone.inner||b.r>zone.outer)continue
    const p=engine.planetModel(engine.planetContext(b),i+'-'+b.name)
    total++
    if(p.cover>=.01)visible++
    if(p.cover>0&&p.mean<273.15)regional++
   }
  }
  t.diagnostic(mode+' · '+visible+' of '+total+' with open water over at least 1% of the surface')
  assert.ok(total>100&&regional>0&&Math.abs(visible/total-goal)<.075)
 }
})
