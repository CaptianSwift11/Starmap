import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {makeVault,openVault} from '../vault.mjs'
import {populateGates} from '../public/endpoints.js'
import {publicMap,validate} from '../public/model.js'
import {scene} from '../public/orbits.js'
import {lightTime,range,separation} from '../public/measure.js'
const sample=()=>JSON.parse(readFileSync(new URL('../example.json',import.meta.url)))
test('automatic endpoint generation is stable and preserves hand-placed gates',()=>{
 const c=sample(),copy=sample()
 assert.ok(populateGates(c));validate(c)
 populateGates(copy);assert.deepEqual(c,copy)
 assert.equal(c.gates.length,c.edges.length)
 const g=c.gates[0]
 const p=c.locations.find(l=>l.id===g.sourcePort)
 p.orbit.a=19
 assert.equal(populateGates(c),false);assert.equal(p.orbit.a,19)
 const extra={...g,id:'extra',sourcePort:'',targetPort:'',hidden:true}
 c.gates.push(extra);populateGates(c);validate(c)
 assert.notEqual(extra.sourcePort,g.sourcePort)
 assert.notEqual(c.locations.find(l=>l.id===extra.sourcePort).orbit.phase,p.orbit.phase)
 assert.ok(!JSON.stringify(publicMap(c)).includes(extra.sourcePort))
 const id=randomUUID(),temp=mkdtempSync(join(tmpdir(),'gate-check-'))
 const vault=makeVault(temp,id,c).vault
 const restored=openVault(vault.folder,id).record.data
 assert.deepEqual(restored,c)
 assert.equal(populateGates(restored),false)
})
test('unlinking removes empty automatic markers but preserves occupants',()=>{
 const c=sample();populateGates(c)
 const d=structuredClone(c),g=d.gates.shift()
 d.edges.shift();d.people[0].at=g.targetPort
 populateGates(d,c);validate(d)
 assert.ok(d.locations.some(l=>l.id===g.targetPort))
 assert.ok(!d.locations.some(l=>l.id===g.sourcePort))
})
test('measurements use 3D positions, apsides and readable signal delay',()=>{
 assert.equal(separation([0,0,0],[3,4,12]),13)
 assert.equal(lightTime(1),'8 min 19 s')
 const c=sample(),rows=scene(c,c.systems[0]),planet=rows.find(b=>b.id==='vale'),moon=rows.find(b=>b.id==='mote')
 assert.deepEqual(range(planet,moon),[moon.orbit.a*.97,moon.orbit.a*1.03])
 const [min,max]=range(planet,rows.find(b=>b.id==='tarn'))
 assert.ok(max>min&&min>0)
})
