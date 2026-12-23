import createParty from './companion/server.cjs'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fleet,shipKey,catalogue} from './public/history.js'
import {shipPermission,shipView,adjustShip} from './public/ship.js'
import {randomUUID,createHash} from 'node:crypto'

// Each campaign gets its own store, outside every Markdown campaign and all
// exports. A separate capability opens the party admin and cannot edit maps.
export function parties(root,directory,shipCommand,network={}){
 const hosts=new Map(),keys=new Map()
 function folder(id){
  directory(id)
  const parent=path.join(root,'.parties')
  if(!fs.existsSync(parent))fs.mkdirSync(parent,{mode:0o700})
  if(!fs.lstatSync(parent).isDirectory())throw Error('Invalid party directory.')
  const dir=path.join(parent,id)
  if(fs.existsSync(dir)&&!fs.lstatSync(dir).isDirectory())throw Error('Invalid party directory.')
  return dir
 }
 function host(id){
  if(!hosts.has(id))hosts.set(id,createParty({...network,dir:folder(id),ships:shipCommand&&((player,msg)=>shipCommand(id,player,msg))}))
  return hosts.get(id)
 }
 async function status(id){
  const r=await host(id)({action:'status'})
  return {locationKey:r.locationKey,members:r.rows.filter(x=>x.sheet).map(x=>({
   id:x.id,name:x.sheet.name,npc:!!x.npc,hidden:!!x.hidden,revoked:!!x.revoked,job:x.sheet.class,hp:x.sheet.hp,max:x.sheet.max,level:x.sheet.level,ac:x.sheet.ac
  })),unread:r.activity.length,online:!!r.url}
 }
 async function request({action,id,key,positions}){
  if(action==='partyKey'){
   const code=randomUUID()
   keys.set(code,host(id));return {code}
  }
  if(action==='partyLegacy'){
   const dir=folder(id)
   const src=path.join(os.homedir(),'.local/share/starmap-companion')
   if(!fs.existsSync(src))throw Error('No original Companion store found.')
   const old=fs.readdirSync(src,{withFileTypes:true}).filter(e=>e.isFile()&&/^[a-f0-9]{32}\.json$/.test(e.name))
   if(!old.length)throw Error('No original characters found.')
   fs.mkdirSync(dir,{recursive:true,mode:0o700})
   let count=0
   for(const entry of old){
    const file=path.join(dir,entry.name)
    if(fs.existsSync(file)||fs.existsSync(path.join(dir,'trash',entry.name)))continue
    const row=JSON.parse(fs.readFileSync(path.join(src,entry.name),'utf8'))
    if(row.id+'.json'!==entry.name||!row.sheet)continue
    fs.writeFileSync(file,JSON.stringify({...row,auth:'',hidden:true}),{flag:'wx',mode:0o600});count++
   }
   return {count}
  }
  if(action==='partyPositions')return host(id)({action:'positions',id:key,positions})
  return status(id)
 }
 async function command(key,data){
  if(!keys.has(key))throw Error('Reopen the party dashboard from the GM map.')
  return keys.get(key)(data)
 }
 async function close(){
  keys.clear()
  await Promise.all([...hosts.values()].map(call=>call({action:'stop'})))
 }
 return {command,request,close}
}

// Ship commands run only after Companion device authentication. Authorize from
// the latest *saved* campaign on every request, including image fetches. This
// path never returns a campaign, a vault failure message, or a working draft.
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
export function shipCommands(get,api){
 return (id,player,msg)=>{
  try{
   const record=get(id),c=record.data
   const person=c.people.find(p=>p.partyId===player)
   if(!person)return {ships:[]}
   const allowed=fleet(c).filter(s=>shipPermission(s,person))
   if(!allowed.length)return {ships:[]}
   const paused=!!record.vault&&api({action:'draft',id}).mode==='paused'
   const key=s=>digest([id,shipKey(s)])
   const records=catalogue(c)
   function project(s){
    const v=shipView(c,s,person,records)
    v.ref=key(s)
    if(paused)v.write=[]
    for(const row of v.shipMedia||[])row.version=digest(s.shipMedia.find(r=>r.id===row.id).image)
    // A running clock by itself should not invalidate an inventory adjustment.
    const {nav,now,...editable}=v
    v.revision=digest(editable)
    return v
   }
   if(msg.action==='readShips'){
    const result={paused,ships:allowed.map(project)}
    const version=digest(result)
    return version===msg.version?{unchanged:true}:{...result,version}
   }
   const s=allowed.find(v=>key(v)===msg.ref)
   if(!s)return {error:'This ship is no longer shared.'}
   const v=project(s)
   if(msg.action==='shipImage'){
    if(!v.shipMedia?.some(r=>r.id===msg.item&&r.version===msg.version))return {error:'Image unavailable. Refresh the ship.'}
    return {image:s.shipMedia.find(r=>r.id===msg.item).image}
   }
   if(msg.action!=='editShip'||!v.write.includes(msg.section))return {error:paused?'The GM paused sync. Ship changes are locked.':'Only the GM can change this.'}
   if(msg.revision!==v.revision)return {error:'Ship updated by someone else. Check the new values and try again.',conflict:true}
   if(msg.section!=='condition'&&!v[msg.section]?.some(r=>r.id===msg.item))return {error:'Item unavailable.'}
   try{adjustShip(c,s,msg.section,msg.item,msg.value,person.name)}
   catch(e){return {error:e.message}}
   api({action:'save',id,data:c,revision:record.revision})
   return {saved:true}
  }catch{return {error:'Ship unavailable. Ask the GM to check the campaign and refresh.'}}
 }
}
