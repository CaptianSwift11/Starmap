import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {makeVault,openVault,vaultExport} from '../vault.mjs'
import {plan,applyFlight,burnState,currentSystem,gravity,pathFor,retarget,routes,shipState} from '../public/flight.js'
import {populateGates} from '../public/endpoints.js'
import {progress,preview,validate,publicMap} from '../public/model.js'
import {separation} from '../public/measure.js'
function sample(){
 const c=JSON.parse(readFileSync(new URL('../example.json',import.meta.url)))
 populateGates(c);c.events=[];c.now=23789
 c.ship={name:'Example',from:'s0',to:'s0',start:0,end:0}
 return c
}
const close=(v,w,eps=1e-9)=>assert.ok(separation(v,w)<eps,JSON.stringify({v,w}))
function rendezvous(c,f){
 for(const leg of f.legs.filter(l=>l.burns)){
  const end=burnState(leg,leg.end),target=pathFor(c,leg.to).state(leg.end)
  close(end.p,target.p)
  close(end.v,target.v)
 }
}
test('circles replace stationary gates at the existing bearing and radius',()=>{
 const c=sample(),port=c.locations.find(l=>l.kind==='Gate')
 assert.equal(port.orbit.fixed,false)
 port.orbit.fixed=true
 const before=pathFor(c,port.id).at(c.now)
 assert.ok(populateGates(c))
 const path=pathFor(c,port.id)
 close(before,path.at(c.now));assert.equal(port.orbit.e,0)
 assert.ok(separation(before,path.at(c.now+1440))>.0001)
 assert.equal(populateGates(c),false)
})
test('local transfer uses automatic braking, timeline interruption and new ETA',()=>{
 const c=sample(),f=plan(c,'vale',[],'tarn',.35)
 applyFlight(c.ship,f);validate(c)
 const leg=f.legs[0],trip=leg.end-leg.start
 assert.ok(trip>0&&leg.burns[1].braking)
 assert.equal(progress(c),0)
 assert.equal(preview(c,trip+10).end,leg.end)
 c.now+=Math.round(.25*trip)
 const before=shipState(c,c.ship),faster=retarget(c,c.ship,1)
 applyFlight(c.ship,faster);validate(c)
 assert.ok(c.ship.end<leg.end)
 const after=shipState(c,c.ship)
 close(before.p,after.p);close(before.v,after.v)
 rendezvous(c,faster)
 c.now=c.ship.end
 const dock=shipState(c,c.ship)
 assert.equal(dock.at,'tarn')
 assert.equal(progress(c),1)
 close(dock.v,pathFor(c,'tarn').state(c.now).v)
})
test('reduced G near turnover and on final approach preserves braking and prevents jumps',()=>{
 for(const fraction of [.44,.7,.98]){
  const c=sample(),s=c.ship
  applyFlight(s,plan(c,'vale',[],'tarn',.6))
  c.now+=Math.floor((s.end-s.start)*fraction)
  const before=shipState(c,s),end=s.end
  applyFlight(s,retarget(c,s,.001))
  const after=shipState(c,s)
  close(before.p,after.p);close(before.v,after.v)
  assert.ok(after.g>.001&&after.braking)
  if(before.braking)assert.equal(s.end,end)
  rendezvous(c,s.flight);validate(c)
 }
})
test('multi-jump course honors lanes, waits and changes to remaining burns',()=>{
 const c=sample(),s=c.ship
 for(const g of c.gates)g.wait=55
 const path=routes(c,'s0').paths.get('s4')
 assert.equal(path.length,2)
 const destination=c.locations.find(l=>l.parent==='s4'&&l.id!==path.at(-1).exit)
 const f=plan(c,'vale',path,destination.id,.4)
 applyFlight(s,f);validate(c);rendezvous(c,f)
 assert.equal(f.legs.length,5)
 const first=f.legs[0]
 c.now+=120
 applyFlight(s,retarget(c,s,.2));validate(c)
 assert.ok(s.flight.legs[0].end>first.end)
 const wait=s.flight.legs[1]
 c.now=wait.start+10
 assert.equal(shipState(c,s).at,wait.to)
 assert.equal(currentSystem(s,c.now),'s0')
 applyFlight(s,retarget(c,s,.8));validate(c)
 assert.equal(s.flight.legs[1].end,wait.end)
 c.now=wait.end
 assert.equal(currentSystem(s,c.now),path[0].next)
 close(shipState(c,s).p,pathFor(c,wait.exit).at(c.now))
 rendezvous(c,s.flight)
 assert.equal(preview(c,s.end-c.now+1).end,s.end)
 const active=c.gates.find(g=>g.id===path.at(-1).gate)
 active.open=false
 assert.ok(!routes(c,active.source).graph.get(active.source)?.some(h=>h.gate===active.id))
 assert.throws(()=>retarget(c,s,0))
})
test('fleet and party burns persist across vault save and exported backup',()=>{
 const c=sample(),id=randomUUID(),home=mkdtempSync(join(tmpdir(),'voyage-'))
 c.fleet=[{name:'Probe',id:'probe'}]
 applyFlight(c.ship,plan(c,'vale',[],'mote',.1))
 applyFlight(c.fleet[0],plan(c,'s0',[],'tarn',.3))
 c.now+=20
 applyFlight(c.fleet[0],retarget(c,c.fleet[0],.5))
 validate(c)
 const vault=makeVault(home,id,c).vault
 const state=openVault(vault.folder,id)
 assert.deepEqual(state.record.data,c)
 const backup=vaultExport(state,c)
 const restored=makeVault(home,randomUUID(),backup.data,backup)
 assert.deepEqual(restored.data,c)
 assert.ok(!JSON.stringify(publicMap(c)).includes('burns'))
 assert.throws(()=>{c.locations.find(l=>l.id==='tarn').orbit.a+=1;validate(c)},/orbits/)
})
test('one AU rest-to-rest flight duration matches analytic constant thrust',()=>{
 const c=sample()
 for(const [id,a] of [['vale',1],['tarn',2]]){
  Object.assign(c.locations.find(l=>l.id===id).orbit,{a,phase:0,fixed:true,e:0,tilt:0,node:0,peri:0})
 }
 const f=plan(c,'vale',[],'tarn',1)
 assert.equal(f.legs[0].end-c.now,Math.ceil(2*Math.sqrt(1/gravity)))
 rendezvous(c,f)
})
test('a low G change finds a later rendezvous with a fast local satellite',()=>{
 for(const g of [.01,.3,3]){
  const c=sample();c.now=0
  applyFlight(c.ship,plan(c,'vale',[],'relay',g))
  c.now=Math.floor(c.ship.end*.05)
  const state=shipState(c,c.ship)
  applyFlight(c.ship,retarget(c,c.ship,.001))
  close(state.v,shipState(c,c.ship).v);validate(c)
  rendezvous(c,c.ship.flight)
 }
})

import {stopTrip} from '../public/flight.js'
import {epoch,timeline} from '../public/model.js'
test('End Trip preserves momentum through a save, another launch and undo',()=>{
 const c=sample(),s=c.ship
 applyFlight(s,plan(c,'vale',[],'tarn',.3))
 c.now+=500
 const before=shipState(c,s)
 stopTrip(c,s)
 const saved=JSON.parse(JSON.stringify(c))
 validate(saved)
 const after=shipState(saved,saved.ship)
 close(before.p,after.p);close(before.v,after.v)
 c.now+=120
 const coast=shipState(c,s)
 assert.ok(separation(before.p,coast.p)>0)
 applyFlight(s,plan(c,s.to,[],'vale',.2,s.rest))
 close(shipState(c,s).v,coast.v)
 stopTrip(c,s,true)
 close(shipState(c,s).p,coast.p)
 validate(c)
})
test('ending a gate wait stays at the outgoing gate until undone',()=>{
 const c=sample(),s=c.ship
 c.gates.forEach(g=>g.wait=90)
 const path=routes(c,'s0').paths.get('s4')
 applyFlight(s,plan(c,'vale',path,path.at(-1).exit,.3))
 c.now=s.flight.legs[1].start+30
 stopTrip(c,s)
 assert.equal(s.rest.at,path[0].to)
 assert.equal(timeline(c).length,0)
 stopTrip(c,s,true)
 assert.equal(s.rest.at,'vale')
 validate(c)
})
test('annual stops skip invalid leap dates and resume past the interruption',()=>{
 const c=sample()
 const leap=y=>(Date.UTC(y,1,29)-epoch)/60000
 c.events=[{time:leap(2344),annual:true,interrupt:true}]
 c.now=leap(2344)-1
 assert.equal(preview(c,300).end,c.now+1)
 c.now++
 assert.equal(preview(c,300).end,c.now+300)
 assert.equal(timeline(c,2345).length,0)
 assert.equal(preview(c,5*366*1440).end,leap(2348))
})

import {setClock,assignTrip,reberth,finishTrip} from '../public/history.js'
test('ship rendezvous, nested berths, hidden carriers and time travel',()=>{
 let c=sample()
 const shuttle={...c.ship,id:'shuttle',name:'Tender',hidden:false}
 const pod={...c.ship,id:'pod',name:'Pod',hidden:false}
 c.fleet=[pod,shuttle]
 c.ship.hidden=true
 const home=c.now
 const hop=routes(c,'s0').graph.get('s0')[0]
 reberth(c,c.ship,'s0',hop.to)
 reberth(c,pod,'s0','shuttle')
 assignTrip(c,shuttle,plan(c,'s0',[],'ship',.4))
 validate(c)
 c=setClock(c,shuttle.end)
 const position=()=>shipState(c,c.ship).p
 close(shipState(c,c.fleet[0]).p,position())
 assert.equal(publicMap(c).ships.length,0)
 c.ship.hidden=false
 assert.equal(publicMap(c).ships.length,3)
 const cycle=structuredClone(c)
 reberth(cycle,cycle.ship,'s0','pod')
 assert.throws(()=>validate(cycle),/itself/)
 const trip=plan(c,hop.to,[hop],hop.exit,.5)
 assignTrip(c,c.ship,trip)
 c=setClock(c,c.ship.end+1)
 validate(c)
 assert.equal(currentSystem(c.fleet[0],c.now,c),hop.next)
 close(shipState(c,c.fleet[0]).p,position())
 const id=randomUUID(),saved=makeVault(mkdtempSync(join(tmpdir(),'carrier-')),id,c)
 const state=openVault(saved.vault.folder,id)
 assert.equal(state.record.data.fleet[0].rest.at,'shuttle')
 assert.match(state.rows.find(r=>r.id==='ship').body,/Berthed ships/)
 c=setClock(c,home)
 assert.equal(currentSystem(c.fleet[0],home,c),'s0')
 finishTrip(c,c.fleet[1],true)
 validate(c)
})
