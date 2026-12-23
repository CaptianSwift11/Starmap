import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,renameSync,symlinkSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {makeVault,openVault,writeVault,vaultNote,vaultExport} from '../vault.mjs'
import {reconcile} from '../public/merge.js'
import {publicMap} from '../public/model.js'
const temp=()=>mkdtempSync(join(tmpdir(),'starmap-vault-test-'))
const read=p=>readFileSync(p,'utf8')
const sample=()=>{
 const data=JSON.parse(read(new URL('../example.json',import.meta.url)))
 data.locations=[{id:'earth',name:'Earth',kind:'Planet',parent:'s4'},{id:'luna',name:'Luna',kind:'Moon',parent:'earth'},{id:'site',name:'Far Side',kind:'Surface',parent:'luna'}]
 data.people[0].at='site'
 return data
}
function setup(){
 const id=randomUUID(),home=temp(),c=makeVault(home,id,sample()),folder=c.vault.folder
 return {id,folder,load:()=>openVault(folder,id),file:key=>join(folder,c.vault.paths[key])}
}
test('nested locations, location links, prose, unrelated fields and backup round trip',()=>{
 const {id,folder,load,file}=setup()
 const p=file('p0')
 assert.match(file('site'),/Locations\/Unassigned Sector\/Sol System\/Planet\/Earth\/Moon\/Luna\/Surface\/Far Side/)
 assert(read(p).includes('[[Locations/Unassigned Sector/Sol System/Planet/Earth/Moon/Luna/Surface/Far Side/Far Side]]'))
 writeFileSync(p,read(p).replace('starmap-hp: 32','starmap-hp: 17\ntags: [test, GM]\n# keep this').replace(/starmap-location:.*/, 'starmap-location: "[[Ships/Sunward]]"')+'My prose\n')
 const state=load(),data=state.record.data
 assert.equal(data.people[0].at,'ship')
 assert.equal(data.people[0].hp,17)
 data.people[0].hp=21
 writeVault(folder,id,data,state)
 assert.match(read(p),/starmap-hp: 21/)
 assert(read(p).includes('# keep this')&&read(p).endsWith('My prose\n'))
 const backup=vaultExport(load(),data)
 const copy=makeVault(temp(),randomUUID(),data,backup)
 assert.deepEqual(copy.data,data)
 assert.equal(read(join(copy.vault.folder,copy.vault.paths.p0)),read(p))
 assert(!JSON.stringify(publicMap(copy.data)).includes('Far Side'))
})
test('changed body prevents a stale write, invalid parent and duplicate name rejected',()=>{
 const {load,file}=setup()
 const state=load(),text=read(file('p0'))
 writeFileSync(file('p0'),text+'other writer')
 assert.throws(()=>vaultNote(state,'p0',{text:'replace',revision:vaultNote(state,'p0').revision}),/changed/)
 writeFileSync(file('p0'),text.replace(/starmap-location:.*/,'starmap-location: "[[Does not exist]]"'))
 assert.throws(load,/Unknown/)
 writeFileSync(file('p0'),text)
 writeFileSync(file('s0'),read(file('s0')).replace('Arden','Sol'))
 assert.throws(load,/already in use/)
})
test('structured data remains outside the notes, moves resolve by ID, symlinks are refused',()=>{
 const {load,file,folder}=setup()
 assert.deepEqual(Object.keys(JSON.parse(read(join(folder,'Starmap/Index.json'))).records.find(r=>r.id==='p0')),['id','path','kind'])
 renameSync(file('p1'),join(folder,'Moved.md'))
 assert.equal(load().record.vault.paths.p1,'Moved.md')
 symlinkSync(file('p0'),file('p1'))
 assert.throws(load,/regular file/)
})
test('existing vault gets an isolated copy and its original notes survive',()=>{
 const vault=temp()
 mkdirSync(join(vault,'.obsidian'))
 writeFileSync(join(vault,'Old.md'),'original')
 const c=makeVault(temp(),randomUUID(),sample(),{},vault)
 assert.equal(read(join(vault,'Old.md')),'original')
 assert(c.vault.folder.startsWith(vault+'/Starmap - '))
 assert.equal(c.data.people[0].at,'site')
})
test('independent field changes merge and same-field conflicts require a choice',()=>{
 const b=sample(),local=structuredClone(b),disk=structuredClone(b)
 local.people[0].hp=19;disk.people[0].role='Scientist'
 const result=reconcile(b,local,disk)
 assert.equal(result.differences.length,0)
 assert.equal(result.merged.people[0].role,'Scientist')
 assert.equal(result.merged.people[0].hp,19)
 disk.people[0].hp=15
 assert.equal(reconcile(b,local,disk).differences.length,1)
 assert.equal(reconcile(b,local,disk,{0:'local'}).merged.people[0].hp,19)
})
