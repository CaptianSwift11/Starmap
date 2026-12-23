import fs from 'node:fs'
import path from 'node:path'
import {gateFile,timelineFile,applyDirectory,gateRow} from './vault-links.mjs'
import {convertChart} from './public/legacy.js'
import {allRecords} from './public/history.js'
import YAML from './vendor/yaml.cjs'

const base=s=>s.replace(/^\[\[|\]\]$/g,'').split('|')[0].replace(/\.md$/i,'').toLowerCase()
function readNotes(root){
 const files=new Map(),ids=new Map(),generated={},reference={}
 let total=0
 function walk(dir){
  for(const ent of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
   if(ent.isSymbolicLink()||ent.name.startsWith('.'))continue
   const rel=dir+ent.name
   if(ent.isDirectory()){
    walk(rel+'/')
    continue
   }
   if(!ent.isFile()||!rel.endsWith('.md'))continue
   const name=path.join(root,rel)
   total+=fs.statSync(name).size
   if(total>50000000)throw Error('Choose a campaign folder with less than 50 MB of Markdown.')
   const raw=fs.readFileSync(name,'utf8')
   if([gateFile,timelineFile].includes(rel)){
    // Only replace the 2.x managed section. Keep YAML and any surrounding text.
    generated[rel]=raw.replace(/<!-- Starmap generated -->[\s\S]*?<!-- \/Starmap -->\r?\n?/g,'')
    if(rel===gateFile)reference.network=raw
    continue
   }
   if(/^(Templates|Meridian)\//.test(rel)){
    reference[rel]=raw
    continue
   }
   const head=/^---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(raw)
   const doc=head?.index===0?YAML.parseDocument(head[1].replace(/^meridian-/gm,'starmap-'),{schema:'core'}):null
   const record={rel,raw,doc,body:doc?raw.slice(head[0].length):raw}
   files.set(base(rel),record)
   const key=doc?.get('starmap-id')
   if(key){
    if(ids.has(key))throw Error('Duplicate legacy ID in '+rel+' and '+ids.get(key).rel)
    ids.set(key,record)
   }
  }
 }
 walk('')
 function lookup(id,target){
  const key=base(target||'')
  if(ids.has(id))return ids.get(id)
  if(files.has(key))return files.get(key)
  const options=[...files].filter(([k])=>k.endsWith('/'+key))
  if(options.length>1)throw Error('Ambiguous legacy note name '+target)
  return options[0]?.[1]
 }
 const {network,...support}=reference
 return {lookup,files,generated,network,support}
}
function readOldLanes(data,text){
 if(!text?.includes('<!-- Starmap lanes -->'))return
 const content=text.match(/<!-- Starmap lanes -->([\s\S]*?)<!-- \/Starmap lanes -->/)?.[1]
 if(!content)throw Error('Incomplete 2.x gate directory.')
 const byLegacyId=new Map(data.gates.map(g=>[g.legacyId,g]))
 const baseline=data.gates.map(gateRow)
 const lines=content.trim().split(/\r?\n/)
 if(!lines[0]?.includes('ID')||!lines[1]?.includes('---'))throw Error('Check the 2.x gate directory headings.')
 const rows=lines.slice(2).filter(l=>l.trim()).map(line=>{
  const fields=line.trim().replace(/^\||\|$/g,'').split('|').map(v=>v.trim())
  if(fields[0]!=='new'){
   const g=byLegacyId.get(fields[0])
   if(!g)throw Error('Unmatched 2.x gate '+fields[0]+' in Gate network.md.')
   // 2.x showed editable names in the table. Physical endpoints still use IDs.
   fields.splice(0,3,g.id,g.source,g.target)
  }
  return '| '+fields.join(' | ')+' |'
 })
 applyDirectory(data,['| ID | A | B | Direction | Status | Hours | GM |',lines[1],...rows].join('\n'),baseline)
}
function converted(note){
 const {doc}=note
 const body=note.body.replace(/<!-- Starmap (satellites|event|planet|survey|roster) -->[\s\S]*?<!-- \/Starmap \1 -->\r?\n?/g,'')
 if(!doc)return body
 if(doc.errors.length)throw Error('Check the Markdown properties in '+note.rel)
 const keys=doc.contents.items.map(o=>o.key.value)
 const migrated=/^starmap-(?:id|type|name|sys|parent|crew|home|g|m|r|a|period|retro|ecc|peri|fixed|x|y|u|v|color|blank|kind|sector|counterpart|current-system|gates|unsuitable|title|time|annual|category|staffed|spectral)$/
 for(const k of keys)if(migrated.test(k)||['location','vessel','affiliation','population','gm-only'].includes(k))doc.delete(k)
 return doc.contents.items.length?'---\n'+doc.toString({lineWidth:0})+'---\n'+body:body
}
export function migration({source,backup,name}){
 let notes,raw=backup
 if(source){
  if(!path.isAbsolute(source))throw Error('Choose the full path to the original Obsidian vault.')
  const root=fs.realpathSync(source)
  const file=path.join(root,'Starmap','Starmap.json')
  if(!fs.lstatSync(path.join(root,'Starmap')).isDirectory()||!fs.lstatSync(file).isFile())throw Error('Select a vault containing Starmap/Starmap.json.')
  raw=JSON.parse(fs.readFileSync(file,'utf8'))
  notes=readNotes(root)
 }else if(!raw)throw Error('Choose a 2.x vault or import a campaign JSON file.')
 const chart=structuredClone(raw),warnings=[]
 if(name?.trim())chart.name=name.trim()
 if(notes){
  const items=[...chart.systems,...chart.bodies,...chart.ships,...chart.characters||[],...chart.sectors,...chart.events||[]]
  const refs=new Map()
  for(const o of items){
   for(const k of [o.id,o.name,o.note])if(k)refs.set(base(k),o.id)
  }
  for(const o of items){
   const file=notes.lookup(o.id,o.note)
   const doc=file?.doc
   if(!doc||doc.has('starmap-id')&&doc.get('starmap-id')!==o.id)continue
   if(doc.errors.length)throw Error('Invalid properties in '+file.rel)
   o.note=file.rel.slice(0,-3)
   for(const key of ['name','period','a','m','r','parent','x','y','u','v','ecc','peri','retro','fixed','kind','unsuitable','blank','crew','g','home','staffed','color','spectral']){
    const v=doc.get('starmap-'+key)
    if(v!=null&&typeof v!=='object')o[key]=v
   }
   if(doc.has('gm-only'))o.gm=doc.get('gm-only')
   if(doc.has('population'))o.population=doc.get('population')
   if(doc.has('affiliation'))o.group=String(doc.get('affiliation')||'').replace(/^\[\[|\]\]$/g,'').split('|')[0].split('/').pop()
   if(chart.characters?.includes(o)&&/^(pc|npc)$/i.test(doc.get('type')))o.role=doc.get('type').toUpperCase()
   if(chart.characters?.includes(o)&&(doc.has('vessel')||doc.has('location'))){
    const target=link=>link?refs.get(base(link))||refs.get(base(link).split('/').pop()):''
    const loc=target(doc.get('location')),vessel=target(doc.get('vessel'))
    const current=o.moves?.filter(m=>m.time<=chart.time).at(-1)?.at??o.at
    const at=doc.get('starmap-id')===o.id&&doc.has('location')&&loc!==current?loc:vessel||loc
    if(at===undefined)warnings.push(file.rel+' · unresolved location, retained saved chart position.')
    else if(at!==current){
     if(o.moves?.length){
      o.moves=o.moves.filter(m=>m.time!==chart.time)
      o.moves.push({at,time:chart.time,crew:!!o.crew});o.moves.sort((a,b)=>a.time-b.time)
     }
     o.at=at
    }
   }
   if(chart.events?.includes(o)){
    const date=doc.get('starmap-time')
    if(date&&Number.isFinite(Date.parse(date+'Z')))o.time=(Date.parse(date+'Z')-Date.UTC(2342,2,17))/3600000
    o.category=doc.get('starmap-category')||o.category
    o.name=doc.get('starmap-title')||o.name
    o.annual=doc.get('starmap-annual')??o.annual
   }
  }
 }
 const result=convertChart(chart),files={},lore={},used=new Set()
 if(notes){
  readOldLanes(result.data,notes.network)
  for(const [rel,raw] of Object.entries(notes.support))lore['Lore/'+rel]=raw
  for(const o of allRecords(result.data)){
   if(!o.legacyNote)continue
   const file=notes.lookup(o.legacyId,o.legacyNote)
   if(!file){warnings.push('No matching note for '+o.legacyNote+' · a new one will be created.');continue}
   if(used.has(file.rel)||file.doc?.has('starmap-id')&&file.doc.get('starmap-id')!==o.legacyId){warnings.push(o.name+' shared '+file.rel+' · creating a separate note.');continue}
   used.add(file.rel)
   const raw=converted(file)
   files[o.id]={raw}
  }
  for(const {rel,raw} of notes.files.values()){
   if(!used.has(rel))lore['Lore/'+rel]=raw
  }
 }
 return {format:'starmap-3',storage:'vault',data:result.data,files,lore,generated:notes?.generated||{},notes:{},warnings:[...warnings,...result.warnings]}
}
