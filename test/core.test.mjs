import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHost} from '../server.mjs'
import {migration} from '../migration.mjs'
import {partyShipKey} from '../public/history.js'
import {validate,preview,progress,publicMap} from '../public/model.js'
const example=()=>JSON.parse(readFileSync(new URL('../example.json',import.meta.url)))
test('migrations require an explicit source and fleets use the chosen party ship',()=>{
 assert.throws(()=>migration({}),/Choose a 2.x vault/)
 const c=example()
 assert.equal(partyShipKey(c),'ship')
 c.fleet=[{id:'test-vessel',name:c.ship.name}]
 c.ship=null
 assert.equal(partyShipKey(c),undefined)
 c.flagship='test-vessel'
 assert.equal(partyShipKey(c),c.flagship)
})
test('the demonstration chart contains no private campaign records or vault links',()=>{
 const c=validate(example())
 assert.equal(c.name,'The Lantern Route')
 assert.ok(c.systems.every(s=>!s.hidden))
 assert.doesNotMatch(JSON.stringify(c),/"(?:hidden|gm|secret)":true|"(?:vault|folder|partyId|shipAccess|markdown|sessionNotes|sessions|legacyNote)":/)
})
test('preview, simultaneous interrupts and resume',()=>{
 const c=example()
 c.events.push({...c.events[1],id:'additional'})
 const plan=preview(c,240)
 assert.equal(c.now,0)
 assert.equal(plan.end,105)
 assert.equal(plan.events.length,3)
 c.now=plan.end
 assert.equal(preview(c,plan.remaining).end,210)
 c.now=210
 assert.equal(progress(c),1)
 assert.equal(preview(c,30).end,240)
})
test('the player payload contains only allowlisted fields and visible endpoints',()=>{
 const c=example()
 c.systems.find(s=>s.id==='s24').hidden=true
 const p=publicMap(c)
 assert.equal(p.systems.length,c.systems.length-1)
 assert(p.edges.every(([a,b])=>p.systems[a]&&p.systems[b]))
 assert(!JSON.stringify(p).includes('Rigil'))
 assert(!JSON.stringify(p).includes(c.people[0].name))
 assert.deepEqual(Object.keys(p.systems[0]),['name','type','x','y'])
})
test('invalid graphs are rejected',()=>{
 const c=example()
 c.edges.push(['s1','missing'])
 assert.throws(()=>validate(c))
})
test('host rejects stale saves, supports Markdown edits and portable restores',async t=>{
 const root=mkdtempSync(join(tmpdir(),'starmap-check-'))
 const {server,token}=createHost(root)
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 t.after(()=>{server.close();server.closeAllConnections()})
 const base='http://127.0.0.1:'+server.address().port
 const api=async(action,args={},authorization=token)=>{
  const r=await fetch(base+'/api',{method:'POST',headers:{authorization},body:JSON.stringify({action,...args})})
  const value=await r.json()
  if(!r.ok)throw Error(value.error||'Denied')
  return value
 }
 await assert.rejects(api('list',{},''))
 const c=await api('example'),id=c.id
 c.data.now=100
 await api('save',c)
 await assert.rejects(api('save',c),/changed/)
 const key='session',note=await api('note',{id,key})
 writeFileSync(join(root,id,'Session notes.md'),'Edited by GM')
 await assert.rejects(api('writeNote',{...note,id,key,text:'Overwrite'}),/changed/)
 const backup=await api('export',c)
 const copy=await api('import',{backup})
 assert.notEqual(copy.id,id)
 assert.equal((await api('note',{id:copy.id,key})).text,'Edited by GM')
 assert.equal(copy.data.now,100)
 const {code}=await api('share',{id})
 const table=()=>fetch(base+'/table',{headers:{authorization:code}})
 assert.deepEqual(await (await table()).json(),publicMap(c.data))
 await api('stop',{id})
 assert.equal((await table()).status,403)
})
test('a legacy chart stays intact when copied to a new vault and the folder can be reopened',async t=>{
 const root=mkdtempSync(join(tmpdir(),'starmap-legacy-'))
 const {server,token}=createHost(root)
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 t.after(()=>{server.close();server.closeAllConnections()})
 const api=async(action,args={})=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api',{method:'POST',headers:{authorization:token},body:JSON.stringify({action,...args})})
  const result=await r.json()
  assert(r.ok,result.error)
  return result
 }
 const old=await api('example'),id=old.id
 const original=join(root,id,'Campaign.json'),before=readFileSync(original)
 writeFileSync(join(root,id,'System-s4.md'),'Legacy prose')
 const backup=await api('export',old)
 const copy=await api('import',{vault:true,backup})
 assert.notEqual(copy.id,id)
 assert.equal((await api('note',{id:copy.id,key:'s4'})).text,'Legacy prose')
 assert.deepEqual(readFileSync(original),before)
 assert.equal((await api('attach',{external:copy.vault.folder})).id,copy.id)
 const file=join(copy.vault.folder,copy.vault.paths.s4)
 writeFileSync(file,readFileSync(file,'utf8').replace('starmap-name: Sol','starmap-name: Solaris'))
 assert.equal((await api('check',copy)).data.systems[4].name,'Solaris')
 await assert.rejects(api('save',copy),/Vault changed/)
})
