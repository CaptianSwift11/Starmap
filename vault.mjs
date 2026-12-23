import {shipFields} from './public/ship.js'
import {inside} from './public/cartography.js'
// Vault-backed campaigns. Frontmatter owns descriptive fields. The index owns
// record membership/order, the simulation clock, edges and the vessel itinerary.
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID, createHash} from 'node:crypto'
import YAML from './vendor/yaml.cjs'
import {blank, validate, epoch, iso} from './public/model.js'

import {noteLinks,gateFile,timelineFile,applyDirectory,gateRow} from './vault-links.mjs'
import {move,individual} from './public/history.js'
import {editableText,readChecklist,writeChecklist,replaceText} from './vault-journal.mjs'

const indexName='Starmap/Index.json', session='Session notes.md'
const hash=t=>createHash('sha256').update(t).digest('hex')
// Detect changes to fields that feed generated callouts, backlinks and
// timeline entries. Free prose does not require rebuilding those sections.
const journalVersion=o=>hash(JSON.stringify([o.name,o.goal,o.detail,o.status,o.progress,
 o.objectives?.map(r=>[r.text,r.done]),o.deadline,o.reward,o.consequences,o.share,
 o.time,o.ended,o.summary,o.links,...(o.session?[o.session]:[])]))
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const exists=p=>fs.lstatSync(p,{throwIfNoEntry:false})
const safeName=s=>s.replace(/[\\/:*?"<>|#^\[\]\x00-\x1f]/g,'-').replace(/^\.+|[. ]+$/g,'').trim().slice(0,56)||'Untitled'
const kinds={
 systems:['Systems','type','x','y','hidden','mass','population','authority','habitable','settlement'],
 groups:['Groups'],
 sectors:['Sectors','color','hidden'],
 gates:['Gates','source','target','sourcePort','targetPort','direction','wait','open','hidden'],
 locations:['Locations','kind','parent'],
 people:['Characters','role','job','hp','max','at'],
 events:['Events','time','interrupt','detail','category','annual'],
 // Preserve the 3.3 field order so a paused draft recognizes its base revision.
 missions:['Missions','goal','progress','detail'],
 sessions:['Sessions','time','status','summary'],
 sessionNotes:['Sessions','session'],
 fleet:['Ships','from','to'],
 ship:['Ships']
}
const extraFields={
 missions:['status','deadline','interrupt','reward','consequences','share','playerBrief','shareObjectives'],
 sessions:['ended'],
 systems:['group','staffed'],people:['group','hidden','crew','characterType'],events:['group','hidden'],groups:['description'],
 locations:['hidden','group','population','surfaceKind','radiusKm','description','formation','rings'],ship:['group','owner','cargo','g','hidden',...shipFields],fleet:['group','owner','cargo','g','hidden',...shipFields],gates:['auto']
}
const links=new Set(['at','parent','source','target','from','to','sourcePort','targetPort','group','session'])
const linkBase=root=>exists(path.join(path.dirname(root),'.obsidian'))?.isDirectory()?path.basename(root)+'/':''
const fields={characterType:'character-type',surfaceKind:'site-type',radiusKm:'radius-km',sourcePort:'source-port',targetPort:'target-port',mass:'mass-solar',wait:'delay-minutes',type:'star',hidden:'gm-only',x:'x-ly',y:'y-ly',max:'max-hp',at:'location',time:'date',job:'class'}
for(const k of [...shipFields,'playerBrief','shareObjectives'])fields[k]=k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())
const dates=new Set(['time','deadline','ended'])
const prop=k=>'starmap-'+(fields[k]||k)
function file(root,rel,create=false){
 const parts=rel.split('/')
 let at=root
 for(const [i,part] of parts.entries()){
  check(part&&!part.startsWith('.')&&!part.includes('\\')&&!part.includes('\0'),'Invalid vault path.')
  at=path.join(at,part)
  let st=exists(at)
  if(i<parts.length-1){
   if(!st&&create){fs.mkdirSync(at,{mode:0o700});st=exists(at)}
   check(!st||st.isDirectory(),'Unexpected folder or symbolic link at '+part)
  }else check(!st||st.isFile(),'Not a regular file at '+rel)
 }
 return at
}
function read(root,rel){
 const p=file(root,rel)
 return exists(p)?fs.readFileSync(p,'utf8'):null
}
function atomic(root,rel,text){
 const target=file(root,rel,true),tmp=target+'.'+randomUUID()+'.tmp'
 fs.writeFileSync(tmp,text,{mode:0o600,flag:'wx'})
 fs.renameSync(tmp,target)
}
function commit(root,changes,verify){
 // Stage all old contents before changing any record. Leave a private
 // recovery file on interruption. Never replay an arbitrary vault journal.
 const log='Starmap/Pending.json'
 check(read(root,log)===null,'Interrupted save. Inspect Starmap/Pending.json before continuing.')
 const list=changes.filter(c=>c.before!==c.after)
 if(!list.length)return verify?.()
 for(const row of list)check(read(root,row.path)===row.before,'File changed during save. Reload '+row.path)
 fs.writeFileSync(file(root,log,true),JSON.stringify(list),{flag:'wx',mode:0o600})
 let done=0,verified
 try{
  for(const row of list){
   check(read(root,row.path)===row.before,'External edit during save. Check '+row.path)
   if(row.after===null)fs.unlinkSync(file(root,row.path))
   else atomic(root,row.path,row.after)
   done++
  }
  verified=verify?.()
 }catch(error){
  for(const row of list.slice(0,done).reverse()){
   check(read(root,row.path)===row.after,'Conflict during rollback. Check Starmap/Pending.json.')
   if(row.before===null)fs.unlinkSync(file(root,row.path))
   else atomic(root,row.path,row.before)
  }
  fs.unlinkSync(file(root,log))
  throw error
 }
 fs.unlinkSync(file(root,log))
 return verified
}
// Reuse parsed YAML across idle checks. The key includes the header, so
// changing a file in another editor invalidates the entry immediately.
const cache=new Map()
function parse(raw,rel){
 const match=/^---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(raw)
 check(match&&match.index===0,'Missing frontmatter in '+rel)
 const doc=cache.get(match[0])??YAML.parseDocument(match[1],{schema:'core',prettyErrors:false})
 check(!doc.errors.length&&YAML.isMap(doc.contents),'Invalid properties in '+rel+'. '+(doc.errors[0]?.message||'Expected a mapping.'))
 if(cache.size>=15000)cache.delete(cache.keys().next().value)
 if(match[0].length<=8192)cache.set(match[0],doc)
 return {doc,body:raw.slice(match[0].length),head:match[0]}
}
function entries(data){
 return Object.keys(kinds).flatMap(kind=>kind==='ship'?(data.ship?[{kind,id:'ship',value:data.ship}]:[]):(data[kind]||[]).map(value=>({kind,id:value.id,value})))
}
function resolver(rows){
 const paths=new Map(),ids=new Map(),names=new Map()
 const add=(map,name,id)=>{
  if(!name)return
  const key=name.toLowerCase()
  map.set(key,map.has(key)&&map.get(key)!==id?null:id)
 }
 for(const r of rows){

  ids.set(r.id,r.id)
  for(const location of [r.path,r.oldPath].filter(Boolean)){
   const stem=location.slice(0,-3)
   add(paths,stem,r.id);add(paths,path.basename(stem),r.id)
  }
  add(names,String(r.doc?.get('starmap-name')||r.value?.name||''),r.id)
 }
 return (target,source)=>{
  if(!target)return ''
  check(typeof target==='string','Invalid link in '+source)
  if(ids.has(target))return target
  const name=target.replace(/^\[\[|\]\]$/g,'').split('|')[0].replace(/\.md$/i,'').toLowerCase()
  const short=name.slice(name.indexOf('/')+1)
  const key=paths.has(name)?paths.get(name):paths.has(short)?paths.get(short):names.get(name)
  check(key,'Unknown or ambiguous link in '+source+' · '+target)
  return key
 }
}
// Offer unclaimed Markdown in this campaign only. Ignore vault settings,
// symlinks, detached notes, templates and the files maintained by Starmap.
export function linkableNotes(state){
 const active=new Set(state.rows.map(r=>r.path)),result=[]
 function scan(dir){
  for(const entry of fs.readdirSync(path.join(state.root,dir),{withFileTypes:true})){
   if(entry.name.startsWith('.')||entry.isSymbolicLink())continue
   const rel=dir+entry.name
   if(entry.isDirectory()){if(!['Starmap','Templates','Lore/Templates','Lore/Meridian'].includes(rel))scan(rel+'/');continue}
   if(!entry.isFile()||!rel.endsWith('.md')||active.has(rel)||rel===session)continue
   if(!/^starmap-(id|record):/m.test(read(state.root,rel)))result.push(rel)
  }
 }
 scan('')
 return result.sort((a,b)=>a.localeCompare(b))
}
function discoveredPeople(root,known){
 const out=[]
 function visit(folder){
  for(const de of fs.readdirSync(path.join(root,folder),{withFileTypes:true})){
   if(de.name.startsWith('.')||de.isSymbolicLink())continue
   const rel=folder+de.name
   if(de.isDirectory()){if(!['Starmap','Templates','Lore/Templates','Lore/Meridian'].includes(rel))visit(rel+'/');continue}
   if(!de.isFile()||known.has(rel)||!rel.endsWith('.md')||rel===session)continue
   const raw=read(root,rel)
   if(!raw.startsWith('---')||!/^type:\s*["']?(?:npc|pc)["']?\s*$/im.test(raw))continue
   const info=parse(raw,rel)
   if(info.doc.has('starmap-record')||!['pc','npc'].includes(String(info.doc.get('type')).toLowerCase()))continue
   const id='new-'+hash(rel).slice(0,20)
   out.push({id,kind:'people',path:rel,raw,...info,fresh:true})
  }
 }
 visit('')
 return out
}
// A Markdown file created in an existing session folder becomes a private
// supporting note. Never claim files from a flat or shared parent folder.
function sessionPages(root,rows,ignored){
 const known=new Set([...rows.map(r=>r.path),...ignored]),ids=new Set(rows.map(r=>r.id)),out=[]
 const folders=new Map()
 for(const row of rows){
  if(row.kind!=='sessions'||!row.path||!/^Sessions\/[^/]+\/[^/]+\.md$/.test(row.path))continue
  const folder=path.dirname(row.path)
  folders.set(folder,folders.has(folder)?null:row.id)
 }
 for(const [folder,session] of folders){
  if(!session)continue
  for(const entry of fs.readdirSync(path.join(root,folder),{withFileTypes:true})){
   if(!entry.isFile()||entry.name.startsWith('.')||!entry.name.endsWith('.md'))continue
   const rel=folder+'/'+entry.name
   if(known.has(rel))continue
   const raw=read(root,rel)
   if(raw==null||raw.length>600000)continue
   let info={doc:new YAML.Document(),head:'',body:raw}
   if(/^---\r?\n/.test(raw)){
    // Leave unclaimed files with unfinished Properties alone while their
    // author is editing them. Indexed records are still checked strictly.
    try{info=parse(raw,rel)}catch{continue}
   }
   if(info.doc.has('starmap-id')||info.doc.has('starmap-record')||info.body.length>500000)continue
   // The path provides a stable identity before the first save. A renamed
   // page keeps its old ID, leaving its former filename available again.
   let id='page-'+hash(rel).slice(0,24)
   for(let n=2;ids.has(id);n++)id='page-'+hash(rel+'\0'+n).slice(0,24)
   ids.add(id)
   const name=String(info.doc.get('starmap-name')||path.basename(rel,'.md')).slice(0,120)
   out.push({id,kind:'sessionNotes',path:rel,raw,...info,fresh:true,page:{id,name,session,text:info.body}})
  }
 }
 return out
}
function discovered(root){
 const found=new Map()
 function visit(folder){
  for(const de of fs.readdirSync(path.join(root,folder),{withFileTypes:true})){
   if(de.name.startsWith('.')||de.isSymbolicLink())continue
   const rel=folder+de.name
   if(de.isDirectory()){if(rel!=='Starmap')visit(rel+'/');continue}
   if(!de.isFile()||!rel.endsWith('.md')||rel===session)continue
   const text=read(root,rel)
   if(!text.startsWith('---')||!text.includes('starmap-id:'))continue
   const id=parse(text,rel).doc.get('starmap-id')
   if(!id)continue
   check(!found.has(id),'Duplicate Starmap ID in '+rel)
   found.set(id,rel)
  }
 }
 visit('')
 return found
}
export function openVault(root,id){return loadVault(root,id)}
function loadVault(root,id,verifying=false){
 check(verifying||read(root,'Starmap/Pending.json')===null,'Interrupted save. Inspect the recovery file Starmap/Pending.json.')
 const indexText=read(root,indexName)
 const index=JSON.parse(indexText)
 check(index?.format===1&&index.id===id,'Incorrect or missing Starmap index.')
 const lore=index.lore||[]
 for(const rel of lore)check(typeof rel==='string'&&rel.startsWith('Lore/')&&rel.endsWith('.md'),'Invalid supporting note.')
 const data={...blank(index.name),now:index.now,edges:index.edges,locations:[]}
 for(const key of ['flagship','layers','messages','groups','fleet','sectors','gates','sessions','sessionNotes'])if(Object.hasOwn(index,key))data[key]=index[key]
 let moved,journalRefresh=false
 const rows=index.records.map(({kind,id,path:rel})=>{
  if(!rel&&Object.hasOwn(index.inline||{},id)){
   check(Object.hasOwn(kinds,kind),'Unknown inline record kind.')
   return {kind,id,value:index.inline[id]}
  }
  check(Object.hasOwn(kinds,kind)&&rel.endsWith('.md'),'Invalid note index.')
  const originalPath=rel
  let raw=read(root,rel)
  if(raw===null||kind==='sessionNotes'&&!raw.includes('starmap-id:')){
   moved??=discovered(root)
   rel=moved.get(id)
   check(rel,'Missing note '+id+'. Restore it or move it back inside the campaign folder.')
   raw=read(root,rel)
  }
  if((kind==='sessions'||kind==='sessionNotes')&&originalPath!==rel)journalRefresh=true
  const info=parse(raw,rel)
  check(info.doc.get('starmap-id')===id&&info.doc.get('starmap-record')===kind,'ID or record type changed in '+rel)
  return {kind,id,path:rel,oldPath:originalPath,originalName:index.journal?.[id]?.name,raw,...info}
 })
 rows.push(...discoveredPeople(root,new Set(rows.map(r=>r.path))))
 const ignored=new Set(index.ignoredSessionPages||[])
 rows.push(...sessionPages(root,rows,ignored))
 const locate=resolver(rows)
 function append(kind,value){
  if(kind==='ship')data.ship=value
  else (data[kind]??=[]).push(value)
 }
 for(const row of rows){
  const {kind,id,doc}=row
  if(!doc){append(kind,row.value);continue}
  if(row.page){append(kind,row.page);journalRefresh=true;continue}
  if(row.fresh){
   const get=k=>doc.get('starmap-'+k)??doc.get(k)
   const at=locate(get('vessel')||get('location'),row.path)
   const value={id,at,role:String(get('type')).toUpperCase(),job:get('class')||get('occupation')||'',hp:get('hp')??1,max:get('max-hp')??get('hp')??1,
    name:get('name')||path.basename(row.path,'.md'),hidden:get('gm-only')!==false,crew:!!get('crew')}
   if(get('affiliation'))value.group=locate(get('affiliation'),row.path)
   append(kind,value);continue
  }
  const value=kind==='ship'?{...index.trip}:kind==='fleet'?{id,...index.vessels?.[id]}:{id}
  Object.assign(value,index.metadata?.[id]||{})
  if(row.oldPath&&row.path!==row.oldPath&&value.notePath)value.notePath=row.path
  for(const k of ['name',...kinds[kind].slice(1),...extraFields[kind]||[]]){
   let v=doc.get(prop(k))
   if(v===undefined&&doc.has(prop(k)))v=null
   if(v===undefined&&k==='surfaceKind')v=doc.get('starmap-surfaceKind')
   if(extraFields[kind]?.includes(k)&&v===undefined)continue
   if(kind==='missions'&&k==='progress'&&v===undefined)continue
   if(kind==='events'&&['annual','category'].includes(k)&&v===undefined)continue
   if(kind==='gates'&&k.endsWith('Port')&&v===undefined)continue
   if(kind==='systems'&&['mass','population','authority','habitable','settlement'].includes(k)&&v===undefined)continue
   if(links.has(k))v=locate(v,row.path)
   if(dates.has(k)&&v!==null){
    check(typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(:00)?$/.test(v),'Use YYYY-MM-DDTHH:mm in '+row.path)
    v=(Date.parse(v.slice(0,16)+'Z')-epoch)/60000
    check(Number.isFinite(v)&&iso(v)===doc.get(prop(k)).slice(0,16),'Invalid date in '+row.path)
   }
   check(v!==undefined,'Missing '+prop(k)+' in '+row.path)
   value[k]=v
  }
  if(kind==='locations'){
   if(Object.hasOwn(index.orbits||{},id))value.orbit=index.orbits[id]
   // Keep the published relationship editable even if a bulk rename
   // changes the spelling of a link to the same stable parent.
   const relation=!value.orbit?'surface-of':value.orbit.fixed?'fixed-to':'orbits'
   const base=index.parents?.[id]
   const ref=doc.get('starmap-'+relation)
   if(base&&ref&&ref!==base.label){
    const alt=locate(ref,row.path)
    check(alt===base.parent||value.parent===base.parent||value.parent===alt,'Conflicting parent fields in '+row.path)
    if(alt!==base.parent)value.parent=alt
   }
  }
  if(kind==='sectors')value.points=index.borders?.[id]
  if(kind==='people'){
   const before=index.occupants?.[id]||individual(value,data.now)
   if(value.at!==before.at&&!rows.some(r=>(r.kind==='ship'||r.kind==='fleet')&&r.id===value.at))value.crew=false
   if(before.at!==value.at||!!before.crew!==!!value.crew){
    const {at,crew}=value
    Object.assign(value,{at:before.at,crew:!!before.crew})
    move(value,at,data.now,crew)
   }
  }
  if(kind==='missions'||kind==='sessions')readChecklist(row,value,index.journal?.[id])
  if(kind==='sessionNotes'){
   value.text=row.body
   // A rename in the Obsidian file tree is also a title edit unless
   // starmap-name was explicitly changed at the same time.
   if(row.originalName===value.name&&path.basename(row.oldPath)!==path.basename(row.path)){
    value.name=path.basename(row.path,'.md').slice(0,120)
    row.originalName=value.name
   }
  }
  if(kind==='sessions'&&/^Sessions\/[^/]+\.md$/.test(row.path)&&!value.notePath)journalRefresh=true
  if(['events','sessions','missions'].includes(kind)&&doc.has('starmap-links')){
   const entries=doc.get('starmap-links')?.toJSON?.()??doc.get('starmap-links')??[]
   check(Array.isArray(entries),'Use a list of linked records in '+row.path)
   value.links=[...new Set(entries.map(k=>locate(k,row.path)))]
  }
  const journal=index.journal?.[id]
  if(journal?.version&&journal.version!==journalVersion(value))journalRefresh=true
  append(kind,value)
 }
 const sites=new Map(data.locations.map(b=>[b.id,b]))
 for(const {kind,id,doc,path:rel} of rows){
  if(kind!=='locations'||!doc)continue
  const site=sites.get(id)
  if(site.orbit)continue
  const parent=sites.get(site.parent),previous=sites.get(index.parents?.[id]?.parent)
  const surface=parent?.planetProfile?.surface
  const lon=doc.get('starmap-longitude'),lat=doc.get('starmap-latitude')
  if(previous&&previous!==parent&&previous.planetProfile?.surface?.pins)delete previous.planetProfile.surface.pins[id]
  if(!doc.has('starmap-longitude')&&!doc.has('starmap-latitude'))continue
  if(lat==null&&lon==null){if(surface?.pins)delete surface.pins[id];continue}
  check(surface,'Create a surface atlas before pinning '+rel)
  check(Number.isFinite(lon)&&Math.abs(lon)<=180&&Number.isFinite(lat)&&Math.abs(lat)<=90,'Use latitude −90 to 90 and longitude −180 to 180 in '+rel)
  const pin=surface.pins?.[id],rad=Math.PI/180
  if(!pin||Math.abs(pin[0]-lon*rad)>1e-11||Math.abs(pin[1]-lat*rad)>1e-11)(surface.pins??={})[id]=[lon*rad,lat*rad]
 }
 data.edges=index.edges.map(e=>{
  if(Array.isArray(e))return e
  const rule=data.gates?.find(x=>x.id===e.gate)
  check(rule,'Missing gate record.')
  return [rule.source,rule.target]
 })
 const generated={[gateFile]:read(root,gateFile),[timelineFile]:read(root,timelineFile)}
 const edited=generated[gateFile]&&index.directory&&hash(generated[gateFile])!==index.directory
 if(edited)applyDirectory(data,generated[gateFile],index.gateRows)
 validate(data)
 const revision=hash(JSON.stringify(data))
 return {root,indexText,lore,generated,rows,ignored,record:{id,data,revision,vault:{folder:root,refresh:journalRefresh||!!edited||!!moved||rows.some(r=>r.fresh),journalRefresh,paths:Object.fromEntries(rows.filter(r=>r.path).map(r=>[r.id,r.path]))}}}
}
export function sectorFolder(data,star){
 const zones=(data.sectors||[]).filter(z=>!z.overlay)
 const zone=zones.find(z=>z.id===star.legacySector)||zones.find(z=>inside(z.points,star))
 const name=zone?safeName(zone.name):'Unassigned'
 return 'Locations/'+name+(/\bsector\b/i.test(name)?'':' Sector')
}
export const systemFolder=name=>/\bsystem$/i.test(name)?name:name+' System'
function paths(root,data,previous,backup){
 const rows=entries(data),reserved=new Set(previous.filter(r=>r.path).map(r=>r.path.toLowerCase()))
 const oldById=new Map(previous.map(r=>[r.id,r])),byId=new Map(rows.map(r=>[r.id,r]))
 let existingIds
 const directories=new Set(previous.filter(r=>r.kind==='sessions'&&r.path).map(r=>path.dirname(r.path).toLowerCase()))
 function notebookPath(row,old){
  let prior=old?.path||backup?.[row.id]?.path
  if(!prior&&previous.length){
   existingIds??=discovered(root)
   prior=existingIds.get(row.id)
   if(prior){
    const raw=read(root,prior)
    check(parse(raw,prior).doc.get('starmap-record')===row.kind,'Check the previous session note.')
    row.existing=raw
   }
  }
  if(prior&&!old){
   check(typeof prior==='string'&&prior.endsWith('.md')&&prior!==session&&!prior.startsWith('Starmap/'),'Invalid notebook path.')
   check(!reserved.has(prior.toLowerCase())&&(row.existing!=null||read(root,prior)===null),'Duplicate notebook path.')
  }
  const original=backup?.[row.id]?.raw
  const archivedName=!old&&original?.startsWith('---')?parse(original,prior).doc.get('starmap-name'):null
  const name=safeName(row.value.name),previousName=old?.originalName||old?.doc?.get('starmap-name')||archivedName
  const renamed=previousName&&previousName!==row.value.name
  const suffix=i=>i===1?'':' '+i
  const reserve=rel=>{reserved.add(rel.toLowerCase());return rel}
  if(row.kind==='sessions'){
   // The former flat Sessions/Title.md layout migrates on the next save.
   // Retain a manually filed note and the identity of an existing folder.
   const flat=prior&&/^Sessions\/[^/]+\.md$/.test(prior)
   if(prior&&!flat&&(!renamed||!/^Sessions\/[^/]+\/[^/]+\.md$/.test(prior)))return reserve(prior)
   for(let i=1;;i++){
    const leaf=name+suffix(i),dir='Sessions/'+leaf
    if(prior&&dir===path.dirname(prior))return reserve(prior)
    if(directories.has(dir.toLowerCase())||exists(path.join(root,dir)))continue
    const rel=dir+'/'+leaf+' main note.md'
    file(root,rel)
    directories.add(dir.toLowerCase())
    return reserve(rel)
   }
  }
  const parent=byId.get(row.value.session)
  check(parent?.kind==='sessions'&&parent.value.noteEnabled!==false,'Save a main session note first.')
  const folder=path.dirname(assign(parent))
  const sameFolder=prior&&path.dirname(prior)===folder
  if(sameFolder&&!renamed)return reserve(prior)
  const stem=prior&&!renamed?path.basename(prior,'.md'):name
  for(let i=1;;i++){
   const rel=folder+'/'+stem+suffix(i)+'.md'
   if(prior===rel||!reserved.has(rel.toLowerCase())&&read(root,rel)===null)return reserve(rel)
  }
 }
 function assign(row){
  if(row.path)return row.path
  const old=oldById.get(row.id)
  if((row.kind==='sessions'||row.kind==='sessionNotes')&&!row.value.notePath)return row.path=notebookPath(row,old)
  if(old?.path&&!row.value.notePath)return row.path=old.path
  if(row.value.notePath){
   const rel=row.value.notePath
   check(typeof rel==='string'&&rel.endsWith('.md')&&!rel.startsWith('Starmap/')&&rel!==session,'Choose a Markdown path within this campaign.')
   if(old?.path===rel)return row.path=rel
   check(!reserved.has(rel.toLowerCase()),'That note is already linked.')
   const raw=read(root,rel)
   if(raw!=null){
    const owner=/^starmap-id:/m.test(raw)&&parse(raw,rel).doc.get('starmap-id')
    check(!owner||owner===row.id,'Note already belongs to another record.')
    check(owner===row.id||row.value.linkExisting===true,'A note already exists at that path. Select link existing to keep its prose.')
    row.existing=raw
   }
   reserved.add(rel.toLowerCase());return row.path=rel
  }
  if(previous.length&&row.value.noteEnabled!==false){
   existingIds??=discovered(root)
   const rel=existingIds.get(row.id)
   if(rel){
    const raw=read(root,rel)
    check(!reserved.has(rel.toLowerCase())&&parse(raw,rel).doc.get('starmap-record')===row.kind,'Check previous link for '+row.value.name)
    row.existing=raw;reserved.add(rel.toLowerCase())
    return row.path=rel
   }
  }
  const original=backup?.[row.id]?.path
  if(original){
   check(typeof original==='string'&&original.endsWith('.md')&&original!==session&&!original.startsWith('Starmap/'),'Invalid backup path.')
   file(root,original)
   check(!reserved.has(original.toLowerCase())&&read(root,original)===null,'Duplicate backup path')
   reserved.add(original.toLowerCase());return row.path=original
  }
  let folder=row.kind==='systems'?sectorFolder(data,row.value):kinds[row.kind][0]
  const name=safeName(row.value.legacyNote?.split('/').at(-1)||row.value.name)
  if(row.kind==='locations'){
   const parent=byId.get(row.value.parent)
   folder=path.dirname(assign(parent))+'/'+row.value.kind
  }
  for(let n=1;;n++){
   const label=name+(n===1?'':' '+n)
   const rel=folder+'/'+(row.kind==='systems'?systemFolder(safeName(row.value.name))+'/':row.kind==='locations'?label+'/':'')+label+'.md'
   if(reserved.has(rel.toLowerCase())||read(root,rel)!==null)continue
   reserved.add(rel.toLowerCase());return row.path=rel
  }
 }
 for(const row of rows)if(row.value.noteEnabled!==false)assign(row)
 for(const row of rows)if(row.value.noteEnabled===false)delete row.path
 return rows
}
export function writeVault(root,id,data,previous=null,backup={}){
 validate(data)
 const rows=paths(root,data,previous?.rows||[],backup.files)
 const queued=new Map(Object.entries(data.markdown||{}))
 for(const [key,draft] of queued){
  check(previous&&typeof draft?.text==='string'&&draft.text.length<=500000,'Invalid pending Markdown edit.')
  const current=vaultNote(previous,key)
  check(current.text===draft.original||current.text===draft.text,'Conflicting prose in '+current.path+'. Reopen the note to review and save your preferred text.')
  if(key!=='session')check(rows.some(r=>r.id===key&&r.path===current.path),'Keep the original note linked while publishing edits to '+current.path)
 }
 const changes=[],movedNotes=[],metadata={},inline={},parents={},journal={},oldById=new Map(previous?.rows.map(r=>[r.id,r]))
 const byId=new Map(rows.map(r=>[r.id,r])),prefix=linkBase(root)
 const managed=noteLinks(data,rows,prefix)
 for(const row of rows){
  if(!row.path){inline[row.id]=row.value;continue}
  const old=oldById.get(row.id)
  const notebook=row.kind==='sessions'||row.kind==='sessionNotes'
  if(old?.path&&old.path!==row.path&&notebook&&!row.value.notePath){
   // Remove the old tracked copy only after writing the destination, its
   // backlinks and the new index. The transaction can roll back either side.
   check(old.kind===row.kind&&row.existing==null&&old.doc?.get('starmap-id')===row.id,'Check the original notebook link.')
   movedNotes.push({path:old.path,before:old.raw,after:null})
  }else if(old?.path&&old.path!==row.path){
   // Keep the previous file and its prose. Release its live identity so
   // a later move of the new note has exactly one ID match.
   const doc=old.doc.clone()
   doc.set('starmap-previous-id',row.id)
   doc.delete('starmap-id');doc.set('starmap-record','detached')
   changes.push({path:old.path,before:old.raw,after:'---\n'+doc.toString({lineWidth:0})+'---\n'+old.body})
  }
  const restored=backup.files?.[row.id]?.raw
  const fresh=row.existing??restored
  const note=old?.doc&&(old.path===row.path||fresh==null)?old:fresh!=null?(fresh.startsWith('---')?parse(fresh,row.path):{doc:new YAML.Document(),body:fresh}):{doc:new YAML.Document(),body:backup.notes?.[row.id]||old?.body||''}
  const doc=note.doc.clone()
  check(typeof note.body==='string','Invalid note text.')
  const props={'starmap-id':row.id,'starmap-record':row.kind}
  const keys=['name',...kinds[row.kind].slice(1),...extraFields[row.kind]||[]]
  const ignore=new Set(['id','points','orbit',...keys])
  let changed=false
  const log=row.kind==='missions'||notebook
  if(log){
   for(const key of ['links','objectives','prep','notes'])ignore.add(key)
   if(row.kind==='sessionNotes')ignore.add('text')
   journal[row.id]={status:row.value.status,tasks:!!(row.value.objectives||row.value.prep),version:journalVersion(row.value),...(notebook?{name:row.value.name}:{})}
   if(!row.value.links&&doc.has('starmap-links')){doc.delete('starmap-links');changed=true}
  }
  const meta=Object.fromEntries(Object.entries(row.value).filter(([key])=>!ignore.has(key)))
  if(Object.keys(meta).length)metadata[row.id]=meta
  for(const k of keys){
   let v=row.value[k]
   if(v===undefined){
    if(doc.has(prop(k))){doc.delete(prop(k));changed=true}
    continue
   }
   if(dates.has(k)&&v!=null)v=iso(v)
   if(links.has(k)){
    const target=byId.get(v)
    v=target?.path?'[['+prefix+target.path.slice(0,-3)+']]':v||''
   }
   props[prop(k)]=v
  }
  const content=queued.get(row.id)?.text??note.body
  const body=row.kind==='sessionNotes'?row.value.text:managed.decorate(row,props,log?writeChecklist(row.kind,row.value,content):content)
  if(row.kind==='locations'){
   const label=props['starmap-orbits']||props['starmap-fixed-to']||props['starmap-surface-of']
   parents[row.id]={parent:row.value.parent,label}
  }
  for(const [k,v] of Object.entries(props)){
   const prior=doc.get(k)
   if(prior===v||v===null&&prior===undefined&&doc.has(k)||Array.isArray(v)&&JSON.stringify(prior?.toJSON?.())===JSON.stringify(v))continue
   doc.set(k,v);changed=true
  }
  const raw=(changed?'---\n'+doc.toString({lineWidth:0})+'---\n':note.head)+body
  changes.push({path:row.path,before:(old?.path===row.path?old.raw:row.existing)??null,after:raw})
 }
 const generated=previous?.generated||backup.generated||{}
 const network=managed.directory(generated[gateFile]),agenda=managed.schedule(generated[timelineFile])
 for(const [path,after] of [[gateFile,network],[timelineFile,agenda]]){
  changes.push({path,before:previous?.generated?.[path]??null,after})
 }
 const linked=new Set(rows.map(o=>o.path))
 const lore=(previous?.lore||Object.keys(backup.lore||{})).filter(rel=>!linked.has(rel))
 if(!previous)for(const rel of lore){
  const raw=backup.lore[rel]
  check(rel.startsWith('Lore/')&&rel.endsWith('.md')&&typeof raw==='string'&&!rows.some(r=>r.path===rel),'Invalid supporting note.')
  changes.push({path:rel,before:null,after:raw})
 }
 const index={format:1,id,lore,parents,metadata,inline,journal,occupants:Object.fromEntries(data.people.map(p=>[p.id,{at:p.at,crew:p.crew}])),directory:hash(network),gateRows:(data.gates||[]).map(gateRow),flagship:data.flagship,layers:data.layers,messages:data.messages,
  ...Object.fromEntries(['groups','fleet','gates','sectors','sessions','sessionNotes'].filter(k=>data[k]).map(k=>[k,[]])),name:data.name,now:data.now,edges:data.edges.map(([a,b])=>{
  const g=data.gates?.find(g=>g.source===a&&g.target===b||g.source===b&&g.target===a)
  return g?{gate:g.id}:[a,b]
 }),vessels:Object.fromEntries((data.fleet||[]).map(({id,start,end,via,flight,rest,undoTrip})=>[id,{start,end,via,flight,rest,undoTrip}])),orbits:Object.fromEntries((data.locations||[]).filter(l=>l.orbit).map(l=>[l.id,l.orbit])),borders:Object.fromEntries((data.sectors||[]).map(z=>[z.id,z.points])),trip:data.ship?{rest:data.ship.rest,undoTrip:data.ship.undoTrip,flight:data.ship.flight,from:data.ship.from,to:data.ship.to,via:data.ship.via,start:data.ship.start,end:data.ship.end}:null,records:rows.map(({id,path,kind})=>({id,path,kind}))}
 // Detaching a newly discovered, unclaimed file before its first save must
 // leave the author's Markdown untouched and out of future scans.
 const ignored=new Set(previous?.ignored)
 for(const row of previous?.rows||[])if(row.page&&!byId.has(row.id))ignored.add(row.path)
 for(const rel of ignored)if(linked.has(rel)||!/^Sessions\/[^/]+\/[^/]+\.md$/.test(rel)||read(root,rel)==null)ignored.delete(rel)
 if(ignored.size)index.ignoredSessionPages=[...ignored]
 if(queued.has('session')){
  const {text}=queued.get('session'),before=read(root,session)
  check(before===queued.get('session').original||before===text,'Session notes changed during save.')
  changes.push({path:session,before,after:text})
 }
 if(!previous)check(typeof (backup.notes?.session??'')==='string','Invalid session notes.')
 if(!previous)changes.push({path:session,before:null,after:backup.notes?.session||''})
 changes.push({path:indexName,before:previous?.indexText??null,after:JSON.stringify(index,null,2)})
 const saved=commit(root,[...changes,...movedNotes],()=>loadVault(root,id,true).record)
 for(const item of movedNotes){
  const dir=path.dirname(item.path)
  if(/^Sessions\/[^/]+$/.test(dir)){
   // Only an empty, previously managed directory can be removed.
   try{fs.rmdirSync(path.join(root,dir))}catch{}
  }
 }
 return saved
}
export function vaultNote(state,key,draft){
 const row=state.rows.find(r=>r.id===key)
 check(key==='session'||row?.path,'Save the record before opening its note.')
 const rel=row?.path||session
 const raw=row?.raw??read(state.root,rel)
 check(raw!==null,'Restore the missing session note.')
 const revision=hash(raw)
 const body=row?.body??raw
 const text=row?editableText(body,row.kind):body
 if(!draft)return {revision,text,path:rel}
 check(revision===draft.revision,'Note changed outside Starmap. Copy your draft and reopen it.')
 check(typeof draft.text==='string'&&draft.text.length<=500000,'Check note size.')
 const after=replaceText(row,draft.text)
 commit(state.root,[{path:rel,before:raw,after}])
 return {revision:hash(after),text:draft.text,path:rel}
}
export function vaultExport(state,data){
 const active=new Set(entries(data).map(r=>r.id))
 const {markdown={},...chart}=data
 const files={}
 for(const row of state.rows){
  if(!row.path||!active.has(row.id))continue
  const {id,path,raw}=row
  const draft=markdown[id]
  if(draft){
   files[id]={path,raw:replaceText(row,draft.text)}
  }else files[id]={path,raw}
 }
 return {format:'starmap-3',storage:'vault',data:chart,notes:{session:markdown.session?.text??vaultNote(state,'session').text},
  lore:Object.fromEntries(state.lore.map(rel=>[rel,read(state.root,rel)]).filter(([,raw])=>raw!=null)),generated:state.generated,files}
}
export function makeVault(root,id,data,backup,external){
 const container=path.join(root,id)
 let folder=container
 if(external){
  check(typeof external==='string'&&path.isAbsolute(external),'Use the full path to an existing Obsidian vault.')
  const vault=fs.realpathSync(external)
  check(exists(path.join(vault,'.obsidian'))?.isDirectory(),'Select a vault root containing .obsidian.')
  folder=path.join(vault,'Starmap - '+safeName(data.name)+' '+id.slice(0,8))
 }
 fs.mkdirSync(folder,{mode:0o700})
 const record=writeVault(folder,id,data,null,backup)
 if(external){
  fs.mkdirSync(container,{mode:0o700})
  atomic(container,'Link.json',JSON.stringify({folder}))
 }
 return record
}
