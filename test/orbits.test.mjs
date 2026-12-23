import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {makeVault,openVault,vaultExport} from '../vault.mjs'
import {validate,publicMap} from '../public/model.js'
import {projectedOrbit,project,spin,identity} from '../public/projection.js'
import {solar,period,position,scene} from '../public/orbits.js'
const sample=()=>JSON.parse(readFileSync(new URL('../example.json',import.meta.url)))
const base={a:1,mass:1,days:0,phase:0,node:0,peri:0,tilt:0,e:0,fixed:false}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
test('period, apsides, inclination, manual period and fixed offsets',()=>{
 near(Math.round(period(base,solar)),365)
 const orbit={...base,e:.75,days:10}
 near(position(orbit,0,solar)[0],.25)
 near(position(orbit,7200,solar)[0],-1.75)
 near(position({...base,days:4,tilt:90},1440,solar)[2],1)
 near(position({...base,days:4,tilt:180},1440,solar)[1],-1)
 const fixed={...base,fixed:true,phase:51}
 assert.deepEqual(position(fixed,0,solar),position(fixed,1e7,solar))
})
test('nested offsets, validation and player privacy',()=>{
 const c=sample(),rows=scene(c,c.systems[0]),moon=rows.find(b=>b.id==='mote')
 assert.equal(moon.host.id,'vale')
 const offset=position(moon.orbit,c.now,moon.host.mass)
 offset.forEach((v,i)=>near(moon.xyz[i]-moon.host.xyz[i],v))
 assert.ok(!JSON.stringify(publicMap(c)).includes('Vale Relay'))
 const parent=c.locations.find(l=>l.id==='vale')
 parent.orbit.e=1
 assert.throws(()=>validate(c),/orbital/)
 delete parent.orbit
 assert.throws(()=>validate(c),/parent/)
})
test('vault and exported backup preserve full orbital elements',()=>{
 const c=sample(),id=randomUUID(),home=mkdtempSync(join(tmpdir(),'orbits-'))
 const record=makeVault(home,id,c),state=openVault(record.vault.folder,id)
 assert.deepEqual(state.record.data.locations,c.locations)
 const backup=vaultExport(state,c)
 const copy=makeVault(home,randomUUID(),backup.data,backup)
 assert.deepEqual(copy.data.locations,c.locations)
})

test('projected paths coincide with the Kepler positions even edge-on and at high eccentricity',()=>{
 for(const frame of [identity(),spin(identity(),-.81,.91),spin(identity(),0,Math.PI/2)])
  for(const e of [0,.2,.86,.999])for(const tilt of [0,23,90,175])for(const node of [0,319]){
   const o={...base,e,a:3.2,tilt,node,peri:111}
   const {cx,cy,major,minor,angle,rx,ry}=projectedOrbit(o,frame,120,72,48)
   const co=Math.cos(angle),si=Math.sin(angle)
   for(let i=0;i<32;i++){
    const [x,y]=project(frame,position(o,0,solar,i*Math.PI/16))
    const dx=120+48*x-cx,dy=72-48*y-cy,u=dx*co+dy*si,v=-dx*si+dy*co
    assert.ok(Math.abs(dx)<=rx+1e-8&&Math.abs(dy)<=ry+1e-8)
    if(minor>1e-5)near((u/major)**2+(v/minor)**2,1)
    else{near(v,0);assert.ok(Math.abs(u)<=major+1e-8)}
   }
  }
})
