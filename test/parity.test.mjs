import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,renameSync,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {legacyFixture} from '../checks/legacy-fixture.mjs'
import {convertChart} from '../public/legacy.js'
import {inside,stats} from '../public/cartography.js'
import {visibleMoon} from '../public/system.js'
import {iso,validate,publicMap,preview,timeline} from '../public/model.js'
import {move,assignTrip,finishTrip,setClock,itineraries,reviseThrust} from '../public/history.js'
import {edits,chooseEdits,reconcile} from '../public/merge.js'
import {range,separation} from '../public/measure.js'
import {scene} from '../public/orbits.js'
import {populateGates} from '../public/endpoints.js'
import {gateTraffic} from '../public/traffic.js'
import {autoPlan,routes,shipState,applyFlight,retarget,currentSystem} from '../public/flight.js'
import {transmission} from '../public/messages.js'
import {playerHTML} from '../public/player.js'
import {workshopData,integrate} from '../public/workshop.js'
import {makeVault,openVault,writeVault,vaultExport,linkableNotes} from '../vault.mjs'
import {gateFile,timelineFile} from '../vault-links.mjs'
import {offlineStudio} from '../studio.mjs'

const read=p=>readFileSync(p,'utf8')

const temp=()=>mkdtempSync(join(tmpdir(),'starmap-parity-'))
const sample=()=>{
 const c=JSON.parse(read(new URL('../example.json',import.meta.url)))
 populateGates(c);c.events=[];c.now=4200
 c.ship={name:'Compass',from:'s0',to:'s0',rest:{at:'vale'},start:0,end:0,g:.45}
 return c
}
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const samePosition=(p,q)=>near(separation(p,q),0)
test('2.x import retains time, orbits, crew, surface sites, overlays and parallel gates',()=>{
 const p=legacyFixture({large:true}),{data:c,warnings}=convertChart(p)
 assert.deepEqual(warnings,[])
 assert.equal(iso(c.now),'2342-03-17T00:00')
 assert.deepEqual([c.systems.length,c.locations.length,c.gates.length,c.edges.length,c.sectors.length,c.fleet.length,c.people.length],[1024,2044,761,760,2,2,12])
 const connected=new Set(c.edges.flat())
 assert.equal(connected.size,400)
 const stars=c.systems.filter(s=>connected.has(s.id))
 assert.deepEqual(['Colony','Outpost','Barren'].map(type=>stars.filter(s=>s.settlement===type).length),[299,100,1])
 const lanes=(a,b)=>c.gates.filter(g=>[g.source,g.target].includes(a)&&[g.source,g.target].includes(b))
 assert.equal(lanes('Sol','Node1').length,2)
 assert.equal(lanes('Sol','Node2').length,0)
 assert.ok(lanes('Node1','Node2').length)
 assert.ok(inside(c.sectors.find(s=>s.overlay).points,c.systems.find(s=>s.id==='TestLab')))
 assert.equal(c.people.filter(p=>p.crew).length,6)
 assert.equal(c.people.filter(p=>p.crew&&p.at==='TestCourier').length,4)
 const site=c.locations.find(o=>o.surfaceKind==='Observatory')
 assert.equal(site.kind,'Surface')
 assert.equal(c.locations.find(o=>o.id===site.parent).name,'Luna')
 const sol=c.systems.find(s=>s.name==='Sol'),rows=scene(c,sol)
 assert.equal(rows.filter(b=>b.kind==='Planet').length,8)
 assert.equal(new Set(rows.filter(b=>b.kind==='Moon').map(o=>o.id)).size,513)
 for(const [star,count] of [['Jupiter',8],['Saturn',14]]){
  const list=rows.filter(b=>b.kind==='Moon'&&b.parent===star)
  assert.equal(list.filter(b=>visibleMoon(b)).length,count)
  const minor=list.find(b=>!visibleMoon(b))
  assert.ok(visibleMoon(minor,minor.id))
 }
 for(const hours of [0,12,90,5845.125]){
  const earth=scene({...c,now:hours*60-720},sol).find(l=>l.id==='Earth')
  const source=p.bodies.find(b=>b.id==='Earth')
  const phase=(source.a+360*hours/24/(source.period||365.25*Math.sqrt(source.r**3/sol.mass)))*Math.PI/180
  samePosition(earth.xyz,[source.r*Math.cos(phase),source.r*Math.sin(phase),0])
 }
 assert.throws(()=>{p.bodies[0].id='Sol';convertChart(p)},/duplicate/i)
})
test('portable and live views prune hidden descendants, private ports, links and data',()=>{
 const c=sample()
 const planet=c.locations.find(b=>b.id==='vale'),sat=c.locations.find(b=>b.id==='mote')
 planet.hidden=true;planet.name='Confidential'
 sat.hidden=false;sat.name='Secret descendant'
 c.ship.hidden=false;c.ship.name='Secret docked vessel'
 const p=c.people[0];p.hidden=false;p.name='Secret crew'
 c.events=[{id:'evt',name:'Secret agenda',links:[p.id],time:9000,annual:false,hidden:false,interrupt:true,detail:'Private'}]
 c.groups=[{id:'private-org',name:'Private corp'}]
 const g=c.gates[0]
 g.hidden=true
 const port=c.locations.find(l=>l.id===g.sourcePort)
 port.hidden=false;port.name='Secret gate'
 const html=playerHTML(publicMap(validate(c)))
 for(const word of ['Secret','Confidential','Private corp','private-org','partyId','planetProfile'])assert.ok(!html.includes(word))
 planet.hidden=false
 const published=publicMap(c)
 assert.ok(published.people.some(o=>o.name===p.name))
 assert.equal(published.events.length,1)
 assert.ok(!JSON.stringify(published).includes('Private'))
 c.systems[0].name='</script><div>'
 assert.ok(!playerHTML(publicMap(c)).includes('</script><div>'))
 const atlas=JSON.stringify(publicMap(convertChart(legacyFixture()).data))
 assert.doesNotMatch(atlas,/TestLab|Relic survey|TestCourier|Reserve team/i)
 assert.doesNotMatch(offlineStudio(),/TestLab|TestCourier|Crew member 0|The Lantern Route/)
})
test('geometric path extrema include nested families, intersections, inclinations and stationary sites',()=>{
 const c=sample(),star=c.systems[0],rows=scene(c,star),body=id=>rows.find(o=>o.id===id)
 const planet=body('vale'),moon=body('mote'),outer=body('tarn'),other=body('hush')
 for(const [o,a] of [[planet,1],[moon,.02],[outer,3],[other,.03]])Object.assign(o.orbit,{e:0,a,tilt:0,node:0,peri:0,phase:0,fixed:false})
 const [min,max]=range(moon,other)
 near(min,1.95);near(max,4.05)
 assert.deepEqual(range(moon,moon),[0,0])
 Object.assign(planet.orbit,{e:.4,peri:31})
 Object.assign(outer.orbit,{a:1,e:.6,peri:184})
 assert.equal(range(outer,planet)[0],0)
 Object.assign(outer.orbit,{a:2,e:0,tilt:70,peri:17})
 Object.assign(planet.orbit,{e:0,tilt:47,node:119})
 const inclined=range(planet,outer)
 near(inclined[0],1);near(inclined[1],3)
 const composite=range(moon,other)
 assert.ok(composite[0]<=1&&composite[1]>=3)
 planet.orbit.fixed=outer.orbit.fixed=true
 const [lo,hi]=range(outer,planet);near(lo,hi)
 assert.equal(range({},{host:{}}),null)
})
test('clock replay preserves passenger manifests, multiple trips, past burns, dwell and a deferred launch',()=>{
 let c=sample()
 const when=c.now
 c.people[1].at='vale'
 move(c.people[1],'ship',when,true)
 const first=autoPlan(c,'vale',['mote','tarn'],.38,{dwell:200})
 assignTrip(c,c.ship,first)
 const wait=first.legs.find(l=>l.hold)
 assert.equal(wait.wait,200)
 c=setClock(c,wait.start+25)
 assert.equal(shipState(c,c.ship).at,'mote')
 const dock=c.ship.end
 c=setClock(c,dock+500)
 move(c.people[1],'tarn',c.now)
 const next=autoPlan(c,'tarn',['vale'],.2,{delay:60})
 assignTrip(c,c.ship,next)
 const t=next.legs[0].start
 assert.equal(shipState(c,c.ship).at,'tarn')
 assert.equal(c.ship.future.length,1)
 c=setClock(c,t+1);validate(c)
 const before=shipState(c,c.ship)
 applyFlight(c.ship,retarget(c,c.ship,.7))
 assert.equal(c.ship.g,.45)
 samePosition(shipState(c,c.ship).p,before.p)
 const eta=c.ship.end
 c=setClock(c,when-1);validate(c)
 assert.notEqual(c.people[1].at,'ship')
 assert.equal(preview(c,eta-when+1000).end,dock)
 c=setClock(c,dock)
 assert.equal(c.people[1].crew,true)
 assert.equal(preview(c,eta-dock+1).end,eta)
 c=setClock(c,eta)
 assert.equal(c.people[1].at,'tarn')
 assert.equal(shipState(c,c.ship).at,'vale')
 finishTrip(c,c.ship,true)
 assert.equal(shipState(c,c.ship).at,'tarn')
 assert.equal(c.ship.end,dock)
 assert.equal(itineraries(c.ship).filter(s=>s.flight).length,1)
 validate(c)
})
test('stopping during a burn or a hold, coasting and undoing leave the right rest frame',()=>{
 for(const phase of ['accelerate','brake','hold']){
  let c=sample()
  const f=autoPlan(c,'vale',['mote','tarn'],.3,{dwell:600})
  assignTrip(c,c.ship,f)
  const stop=phase==='hold'?f.legs[1].start+50:phase==='brake'?f.legs[0].end-2:f.legs[0].start+2
  c=setClock(c,stop)
  const {p,v}=shipState(c,c.ship)
  finishTrip(c,c.ship)
  const state=shipState(c,c.ship)
  samePosition(state.p,p);samePosition(state.v,v)
  validate(c)
  c=setClock(c,stop-1);validate(c)
  assert.ok(c.ship.flight)
  c=setClock(c,stop+3);validate(c)
  if(phase==='hold')assert.equal(shipState(c,c.ship).at,'mote')
  else{
   assert.ok(shipState(c,c.ship).coasting)
   const original=structuredClone(c.ship.rest)
   assignTrip(c,c.ship,autoPlan(c,'s0',['tarn'],.5,{rest:c.ship.rest}))
   finishTrip(c,c.ship,true)
   assert.deepEqual(c.ship.rest,original)
  }
  finishTrip(c,c.ship,true)
  assert.equal(shipState(c,c.ship).at,'vale')
  validate(c)
 }
})
test('relay routing ignores ship traffic, respects direction and only stops once for concurrent arrivals',()=>{
 const c=sample(),gate=c.gates[0]
 c.gates.forEach(g=>g.open=g===gate)
 gate.direction='forward';gate.wait=48000
 const direct=transmission(c,gate.source,gate.target,'direct')
 const msg=transmission(c,gate.source,gate.target,'relay')
 assert.ok(msg.minutes<gate.wait&&msg.minutes<direct.minutes)
 assert.throws(()=>transmission(c,gate.target,gate.source,'relay'),/directional relay/)
 assert.ok(transmission(c,'vale','tarn','direct').minutes>0)
 const recipient=c.people[0];recipient.at=''
 assert.throws(()=>transmission(c,'ship',recipient.id,'relay'),/placed/)
 c.messages=[{...msg,detail:'Arrive together',id:'msg'}]
 c.events=[{id:'evt',name:'Concurrent',time:msg.time,detail:'Reminder',interrupt:true}]
 validate(c)
 const result=preview(c,1000)
 assert.equal(result.end,msg.time)
 assert.equal(result.events.filter(e=>e.interrupt).length,2)
 assert.equal(preview(setClock(c,result.end),10).end,result.end+10)
 assert.ok(timeline(c).some(e=>e.name.startsWith('Sent')))
})
test('sector manifests switch with the ship exactly at gate crossing',()=>{
 const c=sample(),g=c.gates[0],star=c.systems.find(s=>s.id===g.source)
 const z={points:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[a+star.x,b+star.y])}
 assignTrip(c,c.ship,autoPlan(c,'vale',[g.target],.4))
 const jump=c.ship.flight.legs.find(l=>l.gate)
 const before=setClock(c,jump.end-1),after=setClock(c,jump.end)
 assert.equal(currentSystem(before.ship,before.now),g.source)
 assert.equal(currentSystem(after.ship,after.now),g.target)
 assert.ok(stats(before,z).people.some(p=>p.id==='p0'))
 assert.ok(!stats(after,z).people.some(p=>p.id==='p0'))
})
test('partial push can rewind time independently of edits, replay the same trip and retain remaining work',()=>{
 let c=sample()
 const f=autoPlan(c,'vale',['tarn'],.4,{delay:10})
 assignTrip(c,c.ship,f)
 const local=setClock(structuredClone(c),f.legs.at(-1).end+10)
 local.name='Renamed'
 local.people[1].job='Surveyor'
 const list=edits(c,local)
 assert.equal(list.length,3)
 const next=chooseEdits(c,list,new Set(list.flatMap(({label},i)=>label==='Campaign name'?[i]:[])))
 assert.equal(next.name,'Renamed');assert.equal(next.now,c.now)
 assert.equal(next.people[1].job,c.people[1].job)
 assert.equal(next.ship.future.length,1)
 assert.equal(shipState(next,next.ship).at,'vale')
 assert.equal(edits(next,local).length,2)
 const incoming=structuredClone(c);incoming.people[1].job='Specialist'
 const {differences}=reconcile(c,local,incoming)
 assert.equal(differences.length,1)
 assert.equal(reconcile(c,local,incoming,{0:'local'}).merged.people[1].job,'Surveyor')
 validate(next)
})
test('working copies preserve links after moves, custom relinking, unassignment, discovery and opt-out',()=>{
 const c=sample(),id=randomUUID()
 c.groups=[{id:'survey',name:'Astronomy'}]
 Object.assign(c.people[0],{at:'ship',crew:true,group:'survey'})
 const campaign=makeVault(temp(),id,c)
 const {folder,paths}=campaign.vault
 const file=key=>join(folder,paths[key]),load=()=>openVault(folder,id)
 const raw=read(file('p0'))
 writeFileSync(file('p0'),raw.replace(/starmap-location:.*/,"starmap-location: ''")+'A personal account.\n')
 let state=load(),person=state.record.data.people[0]
 assert.equal(person.at,'')
 assert.equal(person.crew,false)
 assert.equal(person.moves.at(-1).time,c.now)
 assert.equal(setClock(state.record.data,c.now-1).people[0].at,'ship')
 renameSync(file('vale'),join(folder,'The Vale.md'))
 state=load()
 assert.equal(state.record.vault.paths.vale,'The Vale.md')
 assert.equal(state.record.data.locations.find(b=>b.id==='mote').parent,'vale')
 writeFileSync(join(folder,'New member.md'),"---\ntype: pc\nlocation: '[[The Vale]]'\naffiliation: '[[Astronomy]]'\n---\nA new arrival.\n")
 state=load()
 const pc=state.record.data.people.at(-1)
 assert.equal(pc.role,'PC');assert.equal(pc.at,'vale');assert.equal(pc.group,'survey')
 const data=state.record.data
 data.people[0].notePath='Records/First officer.md'
 const fresh=writeVault(folder,id,data,state)
 assert.match(read(file('p0')),/A personal account/)
 const title=join(folder,fresh.vault.paths.p0)
 assert.match(read(title),/A personal account/)
 renameSync(title,join(folder,'Moved again.md'))
 state=load()
 assert.equal(state.record.data.people[0].notePath,'Moved again.md')
 state.record.data.people[0].noteEnabled=false
 const unlinked=writeVault(folder,id,state.record.data,state)
 assert.ok(!unlinked.vault.paths.p0&&existsSync(join(folder,'Moved again.md')))
 state=load()
 state.record.data.people[0].noteEnabled=true
 state.record.data.people[0].linkExisting=true
 writeVault(folder,id,state.record.data,state)
 assert.equal(load().record.vault.paths.p0,'Moved again.md')
})
test('deferred records, editable gate directory, reciprocal events, Chronos and custom prose survive backup',()=>{
 const c=sample(),id=randomUUID(),home=temp()
 const planet=c.locations.find(b=>b.id==='vale')
 planet.planetProfile={seed:'Kite',version:'2.16.0',mean:285.15,sections:[['Life',{'Soil':'72%'}]],surface:{seed:'Sea',plates:14,years:75,pins:{outpost:[1,.5]}}}
 c.locations.push({id:'outpost',kind:'Surface',parent:'vale',name:'Summit'})
 c.systems.find(s=>s.id==='s0').noteEnabled=false
 c.events=[{id:'launch',name:'Launch day',time:c.now+30,annual:true,interrupt:true,detail:'Muster',links:['vale','outpost','ship']}]
 const {vault}=makeVault(home,id,c)
 const {folder,paths}=vault
 assert.ok(!paths.s0)
 const network=join(folder,gateFile),agenda=join(folder,timelineFile)
 const world=read(join(folder,paths.vale))
 assert.match(world,/72%/);assert.match(world,/12.0 °C/);assert.match(world,/Campaign events/)
 assert.match(read(join(folder,paths.outpost)),/28.6479° N/)
 assert.match(read(agenda),/\x60\x60\x60chronos/)
 const row='| new | s0 | s1 | ba | open | auto | yes |'
 writeFileSync(network,read(network).replace('\n\n## Systems','\n'+row+'\n\n## Systems')+'Network custom prose.\n')
 let state=openVault(folder,id),extra=state.record.data.gates.at(-1)
 assert.equal(extra.direction,'reverse');assert.equal(extra.auto,true);assert.equal(extra.hidden,true)
 assert.ok(extra.wait>0&&extra.sourcePort&&extra.targetPort)
 assert.equal(state.record.data.gates.length,c.gates.length+1)
 writeVault(folder,id,state.record.data,state)
 assert.match(read(network),/Network custom prose/)
 writeFileSync(network,read(network).replace('| '+extra.id+' | s0 | s1 | ba | open |','| '+extra.id+' | s0 | s1 | ba | unlink |'))
 state=openVault(folder,id)
 assert.equal(state.record.data.gates.length,c.gates.length)
 assert.ok(state.record.data.locations.some(l=>l.id===extra.targetPort))
 const backup=vaultExport(state,state.record.data)
 const restored=makeVault(home,randomUUID(),backup.data,backup)
 assert.deepEqual(restored.data,state.record.data)
})
test('System Studio import remaps children and surface pins while keeping existing 3D orbits intact',()=>{
 const c=sample()
 const star=c.systems[0],vale=c.locations.find(l=>l.id==='vale')
 vale.orbit.tilt=25
 const original=workshopData(c,star),payload=structuredClone({system:original.systems[0],bodies:original.bodies})
 const body=payload.bodies.find(b=>b.id==='vale')
 body.planetProfile={mean:293.15,surface:{pins:{spot:[.5,1]}}}
 payload.bodies.push({sys:star.id,id:'spot',parent:'vale',name:'Port',type:'Station',surfaceKind:'Port',r:0})
 integrate(c,payload,{existing:star.id,original,uuid:randomUUID})
 assert.equal(vale.orbit.tilt,25)
 const pinId=Object.keys(vale.planetProfile.surface.pins)[0]
 assert.notEqual(pinId,'spot')
 assert.equal(c.locations.find(l=>l.id===pinId).parent,'vale')
 const fresh=integrate(c,payload,{name:'New system',x:1,y:1,hidden:true,notes:true,uuid:randomUUID})
 const bodies=c.locations.filter(b=>b.parent===fresh)
 assert.ok(bodies.length&&bodies.every(b=>b.noteEnabled&&b.hidden))
 const world=bodies.find(b=>b.planetProfile)
 assert.ok(c.locations.some(b=>b.parent===world.id&&b.id===Object.keys(world.planetProfile.surface.pins)[0]))
 validate(c)
})
test('paused Markdown edits export privately, publish selectively and detect concurrent prose',()=>{
 const c=sample(),root=temp(),id=randomUUID(),record=makeVault(root,id,c)
 const {folder,paths}=record.vault
 const p=join(folder,paths.p0),session=join(folder,'Session notes.md')
 let state=openVault(folder,id)
 const draft=structuredClone(c)
 draft.markdown={session:{original:'',text:'Private notes',path:'Session notes.md'},p0:{original:'',text:'Private character notes',path:paths.p0}}
 const backup=vaultExport(state,draft)
 const restored=makeVault(root,randomUUID(),backup.data,backup)
 assert.ok(read(join(restored.vault.folder,restored.vault.paths.p0)).endsWith('Private character notes'))
 assert.equal(read(join(restored.vault.folder,'Session notes.md')),'Private notes')
 assert.equal(read(session),'')
 assert.ok(!read(p).includes('Private'))
 const list=edits(c,draft)
 const only=chooseEdits(c,list,new Set([list.findIndex(x=>x.noteKey==='session')]))
 writeVault(folder,id,only,state)
 assert.equal(read(session),'Private notes');assert.ok(!read(p).includes('Private'))
 writeFileSync(p,read(p)+'Someone else typed here')
 state=openVault(folder,id)
 assert.throws(()=>writeVault(folder,id,draft,state),/Conflicting prose/)
 assert.ok(read(p).endsWith('Someone else typed here'))
})
test('changed burns can propagate across multiple bookings without losing layovers or changing fleet defaults',()=>{
 let c=sample()
 const first=autoPlan(c,'vale',['tarn'],.45)
 assignTrip(c,c.ship,first)
 const delay=c.ship.end-c.now+45,second=autoPlan(c,'tarn',['mote'],.35,{delay})
 assignTrip(c,c.ship,second)
 const third=autoPlan(c,'mote',['vale'],.25,{delay:second.legs.at(-1).end-c.now+233})
 assignTrip(c,c.ship,third)
 assert.equal(c.ship.future.length,2)
 c=setClock(c,c.now+1)
 const before=shipState(c,c.ship)
 assert.throws(()=>reviseThrust(c,c.ship,.003,false),/overlap/)
 const independent=reviseThrust(c,c.ship,.75,false)
 assert.deepEqual(independent.future,c.ship.future)
 c.ship=reviseThrust(c,c.ship,.6)
 assert.equal(c.ship.g,.45)
 const [a,b]=c.ship.future
 assert.equal(a.start-c.ship.end,45)
 assert.equal(b.start-a.end,233)
 assert.equal(b.flight.g,.6)
 samePosition(shipState(c,c.ship).v,before.v)
 validate(c)
 c=setClock(c,b.end)
 assert.equal(shipState(c,c.ship).at,'vale')
 finishTrip(c,c.ship,true)
 assert.equal(shipState(c,c.ship).at,'mote')
 finishTrip(c,c.ship,true)
 assert.equal(shipState(c,c.ship).at,'tarn')
})
test('convoy itineraries separate cleanly after launch',()=>{
 let c=sample()
 c.fleet=[{...structuredClone(c.ship),id:'sun',name:'Sun'}]
 const f=autoPlan(c,'vale',['tarn'],.3,{delay:300})
 for(const s of [c.ship,c.fleet[0]])assignTrip(c,s,f)
 c=setClock(c,c.now+302)
 samePosition(shipState(c,c.ship).p,shipState(c,c.fleet[0]).p)
 c.ship=reviseThrust(c,c.ship,.2)
 assert.equal(c.fleet[0].flight.g,.3)
 assert.ok(c.ship.end>c.fleet[0].end)
 validate(c)
})
test('2.x historical ship transfers, an ended burn, linked events, signals and movement replay at absolute dates',()=>{
 const source=legacyFixture(),p=source.characters[0],ship=source.ships[0]
 const drift={name:'Free coast',id:'old:free',type:'Drift',sys:'Sol',parent:'',drift:{p:{x:1,y:2},v:{x:.1,y:.2},h:120}}
 source.bodies.push(drift)
 ship.home='Earth'
 ship.trips=[0,1]
 ship.legs=[{kind:'flight',start:12,end:90,a:'Earth',b:'Mars',g:.5},{kind:'flight',start:100,end:120,a:'Mars',b:drift.id,arrival:150,destination:'Venus',g:.75}]
 source.time=130
 p.at=ship.id;p.crew=true;p.origin='Luna';p.moves=[{time:11,at:ship.id}]
 p.partyId='a'.repeat(32)
 source.events=[{id:'test-event',name:'Founding',time:150,annual:true,detail:'A holiday',category:'Holiday',links:[ship.id,'Mars'],note:'References/Founding'}]
 source.signals=[{id:'test-signal',name:'Broadcast',time:149,sent:121,links:['Mars',p.id],detail:'Transmission'}]
 source.systems[0].customField='Retained'
 const {data:c,warnings}=convertChart(source)
 assert.equal(c.systems[0].legacyExtras.customField,'Retained')
 assert.ok(warnings.some(s=>s.includes('customField')))
 assert.equal(c.people[0].partyId,p.partyId)
 assert.equal(c.fleet[0].start,120*60-720)
 samePosition(shipState(c,c.fleet[0]).p,[2,4,0])
 const before=setClock(c,-720)
 assert.equal(before.people[0].at,'Luna')
 assert.equal(shipState(before,before.fleet[0]).at,'Earth')
 const burning=validate(setClock(c,60*60-720))
 assert.equal(burning.people[0].at,c.fleet[0].id)
 assert.equal(burning.fleet[0].flight.g,.5)
 const after=validate(setClock(burning,130*60-720))
 samePosition(shipState(after,after.fleet[0]).p,[2,4,0])
 assert.equal(preview(after,3000).end,149*60-720)
 assert.equal(after.events[0].links[0],c.fleet[0].id)
 const copy=makeVault(temp(),randomUUID(),c)
 assert.deepEqual(copy.data,c)
})
test('an existing note keeps its prose and a surface pin can be edited or removed in Obsidian',()=>{
 const c=sample(),id=randomUUID(),v=makeVault(temp(),id,c)
 const {folder}=v.vault
 const destination=join(folder,'Notebook.md')
 writeFileSync(destination,'---\naliases: [The Office]\n---\nMy campaign text\n')
 const state=openVault(folder,id)
 assert.deepEqual(linkableNotes(state),['Notebook.md'])
 const planet=c.locations.find(b=>b.id==='vale')
 planet.planetProfile={mean:280,surface:{seed:'Maps',plates:9,years:122,pins:{port:[1,0]}}}
 c.locations.push({id:'port',parent:'vale',kind:'Surface',surfaceKind:'Port',name:'Port',notePath:'Notebook.md',linkExisting:true})
 writeVault(folder,id,c,state)
 assert.match(read(destination),/My campaign text/)
 assert.match(read(destination),/The Office/)
 assert.ok(!linkableNotes(openVault(folder,id)).includes('Notebook.md'))
 const getPin=()=>openVault(folder,id).record.data.locations.find(l=>l.id==='vale').planetProfile.surface.pins.port
 writeFileSync(destination,read(destination).replace(/^starmap-longitude:.*/m,'starmap-longitude: 45').replace(/^starmap-latitude:.*/m,'starmap-latitude: -35'))
 near(getPin()[0],Math.PI/4)
 near(getPin()[1],-35*Math.PI/180)
 writeFileSync(destination,read(destination).replace(/^starmap-(longitude|latitude):.*/gm,'starmap-$1: null'))
 assert.equal(getPin(),undefined)
})
test('unpaired private terminals stay hidden, can be used again, and occupied ones are protected',()=>{
 const c=sample()
 const lane=c.gates.find(g=>g.sourcePort.startsWith('port-'))
 lane.hidden=true
 const port=c.locations.find(l=>l.id===lane.sourcePort)
 Object.assign(port,{name:'Classified route',hidden:false})
 const d=structuredClone(c)
 d.gates=d.gates.filter(g=>g.id!==lane.id)
 d.edges=d.edges.filter(e=>!e.includes(lane.source)||!e.includes(lane.target))
 const selected=new Set([lane.targetPort])
 d.people[0].origin=port.id
 populateGates(d,c,selected)
 validate(d)
 assert.ok(d.locations.find(l=>l.id===lane.targetPort))
 assert.equal(d.locations.find(l=>l.id===port.id).hidden,true)
 assert.doesNotMatch(JSON.stringify(publicMap(d)),/Classified route/)
 d.edges.push([lane.source,lane.target]);d.gates.push(lane)
 populateGates(d);validate(d)
})
test('editing a separate gate note and directory together merges independent fields and rejects collisions',()=>{
 const data=sample(),id=randomUUID()
 const g=data.gates[0]
 Object.assign(g,{direction:'both',open:true,hidden:false,wait:120,auto:false,noteEnabled:true})
 const {vault}=makeVault(temp(),id,data)
 const network=join(vault.folder,gateFile),note=join(vault.folder,vault.paths[g.id])
 const row='| '+[g.id,g.source,g.target,'both','open','2','no'].join(' | ')+' |'
 assert.ok(read(network).includes(row))
 writeFileSync(note,read(note).replace('starmap-delay-minutes: 120','starmap-delay-minutes: 30'))
 writeFileSync(network,read(network).replace(row,row.replace('open','closed')))
 const state=openVault(vault.folder,id)
 assert.equal(state.record.data.gates[0].wait,30)
 assert.equal(state.record.data.gates[0].open,false)
 writeFileSync(network,read(network).replace(row.replace('open','closed'),row.replace(' 2 ',' 4 ')))
 assert.throws(()=>openVault(vault.folder,id),/conflicting gate edits/)
})
test('2.x import preserves custom directories, old gate edits, templates and surrounding body text',async()=>{
 const {migration}=await import('../migration.mjs')
 const source=temp(),base=legacyFixture(),lane=base.edges[0]
 mkdirSync(join(source,'Starmap'));mkdirSync(join(source,'Templates'))
 writeFileSync(join(source,'Starmap/Starmap.json'),JSON.stringify(base))
 writeFileSync(join(source,'Templates/Example.md'),'---\ntype: NPC\n---\nExample template')
 writeFileSync(join(source,timelineFile),'---\naliases: [Agenda]\n---\nRemember\n<!-- Starmap generated -->Old<!-- /Starmap -->\nCustom prose')
 writeFileSync(join(source,gateFile),'<!-- Starmap generated -->\n<!-- Starmap lanes -->\n| ID | A | B | Direction | State | Hours | GM |\n| --- | --- | --- | --- | --- | --- | --- |\n| '+lane.id+' | A | B | ba | closed | 7 | yes |\n<!-- /Starmap lanes -->\n<!-- /Starmap -->\nExtra')
 const backup=migration({source}),g=backup.data.gates[0],copy=makeVault(temp(),randomUUID(),backup.data,backup)
 assert.deepEqual([g.open,g.direction,g.wait,g.hidden],[false,'reverse',420,true])
 assert.deepEqual(copy.data,backup.data)
 const file=read(join(copy.vault.folder,timelineFile))
 assert.match(file,/^---\naliases: \[Agenda\]/);assert.match(file,/Remember\nCustom prose/);assert.doesNotMatch(file,/Old<!--/)
 assert.ok(read(join(copy.vault.folder,gateFile)).endsWith('Extra'))
 assert.ok(existsSync(join(copy.vault.folder,'Lore/Templates/Example.md')))
})

test('sync compares the same instant, keeps travel together and rewinds an ended trip atomically',()=>{
 const base=sample(),p=base.people[0]
 move(p,'s0',base.now+30)
 // Make a valid chart saved before the recorded movement.
 Object.assign(base,setClock(base,base.now))
 const later=setClock(structuredClone(base),base.now+40),remote=structuredClone(base)
 move(remote.people[0],'mote',base.now)
 later.people[0].job='Trader'
 const {differences,merged}=reconcile(base,later,remote)
 assert.deepEqual(differences,[])
 assert.equal(merged.people[0].at,'s0')
 assert.equal(setClock(merged,base.now).people[0].at,'mote')
 assert.equal(merged.people[0].job,'Trader')
 validate(merged)
 const trip=sample()
 assignTrip(trip,trip.ship,autoPlan(trip,'vale',['tarn'],.4))
 const when=trip.now+6
 const a=setClock(structuredClone(trip),when)
 finishTrip(a,a.ship)
 const b=setClock(a,when-2)
 assert.equal(b.ship.cut,when)
 const list=edits(trip,b)
 assert.deepEqual(list.map(e=>e.label),['Campaign clock','Compass · Itinerary'])
 const partial=chooseEdits(trip,list,new Set([1]))
 assert.equal(partial.ship.cut,when)
 assert.ok(shipState(setClock(partial,when),setClock(partial,when).ship).coasting)
 validate(partial)
 const c=structuredClone(trip)
 Object.assign(c.ship,reviseThrust(c,c.ship,.6))
 const review=reconcile(trip,b,c)
 assert.deepEqual(review.differences.map(e=>e.label),['Compass · Itinerary'])
 const chosen=reconcile(trip,b,c,{0:'local'}).merged
 assert.equal(chosen.ship.cut,when)
 assert.equal(chosen.ship.future.length,1)
 assert.equal(review.merged.ship.cut,undefined)
 validate(chosen);validate(review.merged)
})

test('a survey can stay private in the index while the linked planet retains its prose, relationships and properties',()=>{
 const c=sample(),id=randomUUID(),world=c.locations.find(b=>b.id==='vale')
 world.planetProfile={seed:'Test seed',kind:'Rock',version:1,mean:293.15,publish:false}
 const campaign=makeVault(temp(),id,c)
 const {folder,paths}=campaign.vault,path=join(folder,paths.vale)
 writeFileSync(path,read(path)+'Referee journal.\n')
 const flip=value=>{
  const state=openVault(folder,id)
  state.record.data.locations.find(b=>b.id==='vale').planetProfile.publish=value
  writeVault(folder,id,state.record.data,state)
 }
 assert.doesNotMatch(read(path),/Planet survey/)
 flip(true)
 assert.match(read(path),/### Planet survey/)
 assert.match(read(path),/20.0 °C · 68.0 °F/)
 flip(false)
 assert.doesNotMatch(read(path),/Planet survey/)
 assert.match(read(path),/Referee journal/)
 assert.match(read(path),/Moons and satellites/)
 const saved=openVault(folder,id).record.data.locations.find(b=>b.id==='vale')
 assert.deepEqual(saved.planetProfile,world.planetProfile)
})

test('a long grid route retains lane queues, braking and replay after a G change',()=>{
 const {data:c}=convertChart(legacyFixture({large:true}))
 const vessel=c.fleet.find(v=>v.id==='TestCourier')
 const {paths,graph}=routes(c,vessel.from,'inspection')
 assert.equal(paths.size,400)
 const lanes=new Map(c.gates.map(g=>[g.id,g]))
 for(const list of graph.values())for(const hop of list){
  const g=lanes.get(hop.gate)
  assert.equal(hop.wait,gateTraffic(c,g,hop.system,'inspection').minutes)
 }
 const [to,path]=[...paths].sort(([,a],[,b])=>b.length-a.length)[0]
 assert.equal(path.length,38)
 const travel=autoPlan(c,vessel.rest.at,[to],.4,{profile:'inspection',preference:'few'})
 assert.equal(travel.legs.filter(l=>l.gate).length,path.length)
 const origin=vessel.rest.at
 assignTrip(c,vessel,travel)
 validate(c)
 const burn=travel.legs.find(l=>l.burns)
 const mid=setClock(c,Math.floor((burn.start+burn.end)/2))
 const ship=mid.fleet.find(v=>v.id===vessel.id)
 const revised=reviseThrust(mid,ship,.16)
 const before=shipState(mid,ship),after=shipState(mid,revised)
 samePosition(before.p,after.p);samePosition(before.v,after.v)
 const chart={...mid,fleet:mid.fleet.map(s=>s===ship?revised:s)}
 validate(chart)
 const arrival=validate(setClock(chart,revised.end))
 const end=arrival.fleet.find(v=>v.id===vessel.id)
 assert.equal(currentSystem(end,arrival.now),to)
 assert.equal(shipState(arrival,end).at,travel.destination)
 const back=validate(setClock(arrival,c.now-1))
 assert.equal(shipState(back,back.fleet.find(v=>v.id==='TestCourier')).at,origin)
})
