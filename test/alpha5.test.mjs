import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {spin,identity,project,placeAt,onPlane,sketchOrbit} from '../public/projection.js'
import {position,solar} from '../public/orbits.js'
import {validate,publicMap,preview} from '../public/model.js'
import {stats} from '../public/cartography.js'
import {makeVault,openVault,vaultExport} from '../vault.mjs'
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const orbit={a:1,mass:1,phase:0,tilt:31,node:52,peri:87,e:.58,days:0,fixed:false}
test('drag tracks the screen across the poles and after full rotations',()=>{
 for(const tilt of [0,.6,Math.PI/2,Math.PI,4,7]){
  const f=spin(identity(),.1,tilt)
  const [x,y,z]=project(spin(f,.2,0),f[2])
  near(x,Math.sin(.2));near(y,0);near(z,Math.cos(.2))
  near(project(spin(f,0,-.2),f[2])[1],-Math.sin(.2))
 }
})
test('click round trips to the correct pixel at current campaign time',()=>{
 for(const fixed of [true,false])for(const time of [0,3781440]){
  const frame=spin(identity(),.42,-.71),o={...orbit,fixed}
  const xy=onPlane(frame,o,.9,-.73)
  const element=placeAt(o,xy,time,solar)
  const [x,y]=project(frame,position(element,time,solar))
  near(x,.9);near(y,-.73)
 }
})
test('sketch fixes both apsides and sets current bearing',()=>{
 const o=sketchOrbit({...orbit,node:0,tilt:0},{radius:.4,angle:Math.PI/2},1.6,[3,0],80000,solar)
 near(o.a*(1-o.e),.4);near(o.a*(1+o.e),1.6);near(o.peri,90)
 const [x,y]=position(o,80000,solar)
 near(y,0);assert.ok(x>0)
})
function campaign(){
 const c=JSON.parse(readFileSync(new URL('../example.json',import.meta.url)))
 c.locations.push({id:'port',kind:'Gate',parent:'s4',name:'Western gate',orbit:{...orbit,fixed:true,e:0}},
 {id:'belt',kind:'Asteroid belt',parent:'s5',name:'Dust',orbit:{...orbit,width:.3}})
 c.gates=Array.from({length:4},(_,i)=>({id:'lane'+i,name:'Lane '+i,source:'s4',target:'s5',direction:'both',open:true,wait:7,hidden:i!==1}))
 c.gates[0].sourcePort='port'
 c.fleet=[{id:'freighter',name:'Skyfire',from:'s4',to:'s5',via:'lane1',start:0,end:37}]
 c.people[0].at='freighter'
 return c
}
test('parallel lanes, gate locations, crew and fleet survive backup and remain private',()=>{
 const c=campaign(),id=randomUUID(),home=mkdtempSync(join(tmpdir(),'alpha5-'))
 const created=makeVault(home,id,c),state=openVault(created.vault.folder,id)
 const backup=vaultExport(state,c),copy=makeVault(home,randomUUID(),backup.data,backup)
 assert.deepEqual(copy.data,c)
 const table=publicMap(c)
 assert.equal(table.gates.length,1)
 assert.ok(table.edges.some(e=>e.includes(table.gates[0].source)&&e.includes(table.gates[0].target)))
 assert.ok(!JSON.stringify(table).includes('Skyfire'))
 assert.equal(preview(c,60).end,37)
 const sector=stats(c,{points:[[32,30],[70,30],[70,55],[32,55]]})
 assert.equal(sector.ships.length,2);assert.ok(sector.people.includes(c.people[0]))
 c.gates.splice(1,1);assert.throws(()=>validate(c),/in transit/)
 c.now=40;validate(c)
 c.gates[1].sourcePort='port';assert.throws(()=>validate(c),/unique mapped Gate/)
})
