import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {makeVault,openVault} from '../vault.mjs'
import {publicMap,validate} from '../public/model.js'
import {stats,permits,inside,checkPolygon} from '../public/cartography.js'

function chart(){
 const c=JSON.parse(readFileSync(new URL('../example.json',import.meta.url)))
 Object.assign(c.systems.find(s=>s.id==='s4'),{mass:1,population:12345,authority:'Assembly',habitable:'Confirmed',settlement:'Core world'})
 c.locations=[]
 c.sectors=[{id:'zone',name:'Horizon',points:[[32,30],[70,30],[70,55],[32,55]],hidden:true,color:'#efa254'}]
 c.gates=[{id:'custom',name:'Transit',source:'s4',target:'s5',direction:'reverse',wait:10,open:true,hidden:true}]
 validate(c)
 return c
}
test('borders include edges and update ship and settlement totals',()=>{
 const c=chart(),z=c.sectors[0]
 assert.ok(inside(z.points,{x:32,y:35}))
 assert.equal(stats(c,z).population,12345)
 assert.equal(stats(c,z).ships.length,1)
 z.points=[[0,0],[1,0],[1,1]]
 assert.equal(stats(c,z).ships.length,0)
 assert.equal(stats(c,z).population,0)
 assert.throws(()=>checkPolygon([[0,0],[5,5],[0,5],[5,0]]),/cross/)
})
test('gate direction, closure and player visibility are independent',()=>{
 const c=chart(),g=c.gates[0],p=publicMap(c)
 assert.equal(p.sectors.length+p.gates.length,0)
 const ids=p.systems.map(s=>s.name)
 assert.ok(!p.edges.some(e=>e.includes(ids.indexOf('Sol'))&&e.includes(ids.indexOf('Cairn'))))
 assert.ok(!permits(g,'s4')&&permits(g,'s5'))
 g.open=g.hidden=false
 assert.ok(!permits(g,'s5'))
 assert.equal(publicMap(c).gates[0].open,false)
 c.gates=[];c.edges=c.edges.filter(e=>!(e.includes('s4')&&e.includes('s5')))
 assert.throws(()=>validate(c),/itinerary/)
 c.now=c.ship.end
 validate(c)
})
test('Atlas notes and geometry round trip and accept changes in Obsidian',()=>{
 const id=randomUUID(),data=chart(),{vault}=makeVault(mkdtempSync(join(tmpdir(),'atlas-')),id,data)
 const load=()=>openVault(vault.folder,id).record.data
 assert.deepEqual(load(),data)
 const path=join(vault.folder,vault.paths.custom)
 const note=readFileSync(path,'utf8')
 assert.match(note,/\[\[Locations\/Horizon Sector\/Sol System\/Sol\]\]/)
 writeFileSync(path,note.replace('starmap-delay-minutes: 10','starmap-delay-minutes: 55'))
 assert.equal(load().gates[0].wait,55)
})
