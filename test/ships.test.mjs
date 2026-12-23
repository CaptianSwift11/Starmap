import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {validate,publicMap,preview,timeline} from '../public/model.js'
import {setClock,move,aboard} from '../public/history.js'
import {adjustShip,shipPermission,shipView,massFor,health,inBay,shipSections,writableSections} from '../public/ship.js'
import {shipPanel} from '../public/ship-panel.js'
import {reconcile,chooseEdits,edits} from '../public/merge.js'
import {makeVault,openVault,writeVault,vaultExport} from '../vault.mjs'
import {shipCommands} from '../party.mjs'

const temp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'starmap-ship-test-'))
const read=f=>fs.readFileSync(f,'utf8')
const sheet='a'.repeat(32),other='b'.repeat(32)
function fixture(){
 const c=JSON.parse(read(new URL('../example.json',import.meta.url)))
 Object.assign(c.people[0],{partyId:sheet,hidden:true,crew:true})
 Object.assign(c.people[1],{partyId:other,hidden:false,crew:false})
 Object.assign(c.people[2],{name:'Classified agent',hidden:true,crew:true})
 c.systems.find(o=>o.id==='s5').hidden=true
 c.fleet=[{id:'skiff',name:'Tender',from:'s4',to:'s4',start:-5,end:-5,rest:{at:'ship'},hidden:false},
  {id:'private',name:'Classified tender',from:'s4',to:'s4',start:0,end:0,rest:{at:'ship'},hidden:true}]
 Object.assign(c.ship,{hidden:true,hull:130,hullMax:150,shield:0,shieldMax:60,registry:'D-425',shipClass:'Free trader',owner:'Classified owner',cargo:'Classified brief',capacityKg:200,dryKg:24000,bays:1,bunks:6,
  components:[{id:'drive',secret:false,name:'Main drive',where:'Engineering',hp:10,max:15,offline:false}],
  manifest:[{id:'parts',name:'Drill heads',secret:false,category:'Spare part',where:'Hold 2',qty:4,kg:12.5},{id:'hidden',secret:true,name:'Classified package',category:'Cargo',where:'Hold 4',qty:6,kg:15}],
  supplies:[{id:'fuel',secret:false,name:'Hydrogen',unit:'kg',qty:71.25,low:20,max:100,category:'Fuel'}],
  posts:[{id:'helm',name:'Pilot',person:'p0',secret:false,duty:'Fly the ship'},{id:'radio',name:'Comms',person:'p2',secret:false,duty:'Monitor signals'}],
  shipMedia:[{id:'front',name:'Side',kind:'Portrait',image:'data:image/jpeg;base64,YWJjZA==',secret:false},{id:'plan',name:'Classified blueprint',kind:'Deck plan',image:'data:image/jpeg;base64,Zm9v',secret:true}],
  maintenance:[{id:'gyro',name:'Gyro check',secret:false,due:55,interval:3,interrupt:true,detail:'Check seals'},{id:'filter',name:'Install new filter',secret:false,due:40,interval:0,interrupt:false,detail:'Check pressure'}],
  shipAccess:{scope:'aboard',editScope:'crew',members:[],editors:[],read:Object.keys(shipSections),write:[...writableSections]}})
 return validate(c)
}

test('Ship views honor private entries and locations, including absent visibility flags',()=>{
 const c=fixture(),s=c.ship,v=shipView(c,s,c.people[0])
 assert.equal(v.people.length,2)
 assert.deepEqual(v.docked.map(o=>o.name),['Tender'])
 assert.equal(v.posts[0].assigned,c.people[0].name)
 assert.equal(v.posts[1].assigned,undefined)
 assert.equal(v.nav.system,'Sol');assert.equal(v.nav.target,undefined)
 assert.equal(massFor(v.manifest),50);assert.equal(massFor(s.manifest),140)
 assert.doesNotMatch(JSON.stringify(v),/Classified|base64|partyId|s4|Cairn|p0|shipAccess/)
 assert.equal(inBay(c,s).length,2)
 assert.equal(health(s.components[0]),'Damaged')
 assert.doesNotMatch(JSON.stringify(publicMap(c)),/Classified|Gyro check|Hydrogen|Drill heads|D-425|Sunward/)
 assert.ok(shipPanel(v,{tab:'systems'}).includes('Main drive'))
 assert.doesNotMatch(shipPanel(v,{tab:'stores'}),/Classified|deckEdit/)
 const html=shipPanel({...v,name:'<img onerror="bad">'})
 assert.ok(!html.includes('<img onerror='))
})

test('Boarding, leaving, crew status, explicit reader and editor lists follow linked sheets',()=>{
 const c=fixture(),s=c.ship,p=c.people[0],b=c.people[1]
 assert.deepEqual(shipPermission(s,b).write,[])
 s.shipAccess.scope='crew'; assert.equal(shipPermission(s,b),null)
 assert.equal(shipPermission(s,c.people[2]),null)
 move(p,'s4',5,false);assert.equal(shipPermission(s,p),null)
 const before=setClock(c,4);assert.ok(shipPermission(before.ship,before.people[0]))
 assert.equal(shipView(c,s).posts[0].away,p.name)
 Object.assign(s.shipAccess,{scope:'selected',members:[sheet],editScope:'selected',editors:[other]})
 assert.deepEqual(shipPermission(s,p).write,[]);assert.equal(shipPermission(s,b),null)
 s.shipAccess.editors.push(sheet);assert.deepEqual(shipPermission(s,p).write,writableSections)
 delete s.shipAccess;assert.equal(shipPermission(s,p),null)
})

test('Current values are bounded, recurring service stops time, one-off maintenance leaves the timeline',()=>{
 const c=fixture(),s=c.ship
 for(const [k,id,v] of [['condition','hull',151],['condition','shield',-1],['condition','hullMax',1],['components','drive',1.25],['maintenance','filter',false],['manifest','parts',1.5],['supplies','fuel',101],['supplies','fuel',1.2345],['supplies','fuel','42'],['shipAccess','scope',0]])assert.throws(()=>adjustShip(c,s,k,id,v))
 assert.equal(preview(c,100).end,55)
 adjustShip(c,s,'maintenance','filter',true)
 assert.equal(s.maintenance[1].done,0);assert.throws(()=>adjustShip(c,s,'maintenance','filter',true))
 c.now=55
 adjustShip(c,s,'maintenance','gyro',true)
 assert.equal(s.maintenance[0].due,55+3*1440)
 assert.equal(timeline(c).filter(r=>r.maintenance).length,1)
 adjustShip(c,s,'components','drive',0);assert.equal(health(s.components[0]),'Destroyed')
 adjustShip(c,s,'supplies','fuel',.001);adjustShip(c,s,'manifest','parts',0)
 assert.equal(massFor(s.manifest),90)
 assert.equal(s.shipLog.length,5)
 validate(c)
})

test('Invalid permissions, duplicate IDs, bad image kinds and absent assignees are rejected',()=>{
 for(const fn of [s=>s.hullMax=10,s=>s.shipAccess.read=[],s=>s.shipAccess.scope='world',s=>s.shipAccess.write.push('media'),s=>s.shipMedia[0].image='data:image/svg+xml,anything',s=>s.posts[0].person='gone',s=>s.supplies[0].low=400,s=>s.manifest[1].id='parts',s=>delete s.components[0].secret,s=>s.bays=2.3,s=>s.maintenance[0].interval=-1]){
  const c=fixture();fn(c.ship);assert.throws(()=>validate(c))
 }
 const c=fixture();c.people[1].partyId=sheet;assert.throws(()=>validate(c))
})

test('Saved-state commands re-check audience, stale revisions, pause and item privacy, including image downloads',()=>{
 let c=fixture(),paused=false,saves=0
 const call=shipCommands(()=>({data:structuredClone(c),revision:'disk',vault:true}),req=>{
  if(req.action==='draft')return {mode:paused?'paused':'manual'}
  assert.equal(req.action,'save');assert.equal(req.revision,'disk');saves++;c=validate(req.data)
 })
 const get=(player=sheet,msg={})=>call('campaign',player,{action:'readShips',...msg})
 const {version,ships:[v]}=get()
 assert.equal(get(sheet,{version}).unchanged,true)
 assert.equal(get('c'.repeat(32)).ships.length,0)
 assert.equal(get(other).ships[0].write.length,0)
 assert.equal(get(sheet,{action:'shipImage',ref:v.ref,item:'front',version:v.shipMedia[0].version}).image,c.ship.shipMedia[0].image)
 assert.ok(get(sheet,{action:'shipImage',ref:v.ref,item:'plan'}).error)
 const edit={action:'editShip',ref:v.ref,revision:v.revision,section:'condition',item:'hull',value:72}
 assert.ok(get(other,edit).error)
 assert.ok(get(sheet,{...edit,section:'manifest',item:'hidden'}).error)
 assert.ok(get(sheet,{...edit,section:'shipAccess',item:'scope'}).error)
 assert.ok(get(sheet,{...edit,ref:'elsewhere'}).error)
 assert.ok(get(sheet,{...edit,value:'70'}).error)
 paused=true;assert.deepEqual(get().ships[0].write,[]);assert.ok(get(sheet,edit).error);paused=false
 assert.equal(saves,0)
 assert.ok(get(sheet,edit).saved);assert.equal(c.ship.hull,72);assert.equal(c.ship.shipLog[0].actor,c.people[0].name)
 assert.ok(get(sheet,edit).conflict);assert.equal(saves,1)
 delete c.ship.shipAccess;assert.equal(get().ships.length,0)
 assert.ok(!get(sheet,edit).saved)
 assert.ok(!get(sheet,{action:'shipImage',ref:v.ref,item:'front',version:v.shipMedia[0].version}).image)
 assert.equal(saves,1)
})

test('Dashboard ratings round-trip via Obsidian, prose survives, all ship records survive backup and restore',()=>{
 const c=fixture(),id=randomUUID(),home=temp(),record=makeVault(home,id,c),folder=record.vault.folder
 const file=path.join(folder,record.vault.paths.ship)
 const text=read(file)
 assert.match(text,/starmap-hull: 130/);assert.match(text,/starmap-ship-class: Free trader/)
 assert.match(text,/Duty stations/);assert.match(text,/Gyro check/);assert.match(text,/Drill heads/)
 assert.doesNotMatch(text,/base64|shipAccess/)
 fs.writeFileSync(file,text.replace('starmap-hull: 130','starmap-hull: 121')+'Personal log\n')
 const state=openVault(folder,id),n=state.record.data
 assert.equal(n.ship.hull,121)
 adjustShip(n,n.ship,'condition','shield',28)
 Object.assign(aboard(n,'skiff'),{hull:20,hullMax:20,registry:'02',capacityKg:50})
 writeVault(folder,id,n,state)
 assert.ok(read(file).endsWith('Personal log\n'));assert.match(read(file),/starmap-shield: 28/)
 const current=openVault(folder,id),backup=vaultExport(current,current.record.data)
 const restored=makeVault(temp(),randomUUID(),backup.data,backup)
 assert.deepEqual(restored.data,n)
 assert.equal(read(path.join(restored.vault.folder,restored.vault.paths.ship)),read(file))
})

test('Selective sync keeps current and maximum together. Other GM and crew changes merge independently',()=>{
 const saved=fixture(),local=structuredClone(saved),remote=structuredClone(saved)
 local.ship.hull=200;local.ship.hullMax=300;local.now=10
 const items=edits(saved,local),i=items.findIndex(o=>/Hull/.test(o.label))
 const chosen=validate(chooseEdits(saved,items,new Set([i])))
 assert.equal(chosen.now,0);assert.equal(chosen.ship.hull,200);assert.equal(chosen.ship.hullMax,300)
 remote.ship.supplies[0].qty=6
 const result=reconcile(saved,local,remote);assert.equal(result.differences.length,0)
 assert.equal(result.merged.ship.supplies[0].qty,6);assert.equal(result.merged.ship.hull,200)
 remote.ship.hull=10;assert.equal(reconcile(saved,local,remote).differences.length,1)
})

test('Concurrent edits on separate supplies retain both activities. Conflicts are limited to the same item',()=>{
 const saved=fixture()
 saved.ship.supplies.push({...saved.ship.supplies[0],id:'ammo',name:'Magazine',unit:'rounds',qty:60})
 adjustShip(saved,saved.ship,'condition','shield',40)
 const local=structuredClone(saved),disk=structuredClone(saved)
 adjustShip(local,local.ship,'supplies','ammo',42)
 adjustShip(disk,disk.ship,'supplies','fuel',30,'Pilot')
 const {merged,differences}=reconcile(saved,local,disk)
 assert.deepEqual(differences,[])
 assert.deepEqual(merged.ship.supplies.map(r=>r.qty),[30,42])
 assert.deepEqual(merged.ship.shipLog.map(r=>r.actor),['GM','Pilot','GM'])
 validate(merged)
 local.ship.supplies[0].qty=25
 const conflict=reconcile(saved,local,disk)
 assert.deepEqual(conflict.differences.map(r=>r.label),[saved.ship.name+' · Supplies · Hydrogen'])
 assert.deepEqual(conflict.merged.ship.supplies.map(r=>r.qty),[30,42])
 assert.deepEqual(reconcile(saved,local,disk,{0:'local'}).merged.ship.supplies.map(r=>r.qty),[25,42])
 local.ship.supplies.shift()
 assert.equal(reconcile(saved,local,disk).differences.length,1)
 assert.deepEqual(reconcile(saved,local,disk,{0:'local'}).merged.ship.supplies.map(r=>r.qty),[42])
})
