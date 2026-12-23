import {openVault,writeVault,makeVault,vaultNote,vaultExport,linkableNotes} from './vault.mjs'
import {parties,shipCommands} from './party.mjs'
import {offlineStudio} from './studio.mjs'
import {migration} from './migration.mjs'
import http from 'node:http'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash,randomUUID} from 'node:crypto'
import {promisify} from 'node:util'
import {execFile,spawn} from 'node:child_process'
import {validate,blank,publicMap} from './public/model.js'

const base=path.dirname(fileURLToPath(import.meta.url))
const assets=new Set(fs.readdirSync(path.join(base,'public')))
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.jpg':'image/jpeg'}
const digest=s=>createHash('sha256').update(s).digest('hex')
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
function atomic(file,text){
 const stage=file+'.'+randomUUID()
 fs.writeFileSync(stage,text,{mode:0o600,flag:'wx'})
 fs.renameSync(stage,file)
}
function noteFile(key){
 check(typeof key==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(key),'Invalid note key')
 return key==='session'?'Session notes.md':'System-'+key+'.md'
}
export function createHost(root,{partyNetwork}={}){
 fs.mkdirSync(root,{recursive:true,mode:0o700})
 const token=randomUUID(),shares=new Map(),instance=randomUUID()
 function directory(id){
  check(validId(id),'Unknown campaign')
  const dir=path.join(root,id)
  check(fs.lstatSync(dir).isDirectory(),'Invalid campaign folder')
  return dir
 }
 function read(file){
  check(fs.lstatSync(file).isFile(),'Expected a regular file')
  return fs.readFileSync(file,'utf8')
 }
 function vaultFolder(id){
  const dir=directory(id),link=path.join(dir,'Link.json')
  if(fs.existsSync(link)){
   const {folder}=JSON.parse(read(link))
   check(fs.lstatSync(folder).isDirectory(),'Linked vault folder unavailable.')
   return folder
  }
  return fs.existsSync(path.join(dir,'Campaign.json'))?null:dir
 }
 function get(id){
  const folder=vaultFolder(id)
  if(folder)return openVault(folder,id).record
  const text=read(path.join(directory(id),'Campaign.json'))
  return {id,revision:digest(text),data:validate(JSON.parse(text))}
 }
 function note(id,key){
  const file=path.join(directory(id),noteFile(key))
  const text=fs.existsSync(file)?read(file):''
  return {text,revision:digest(text)}
 }
 function create(data,notes={}){
  validate(data)
  const id=randomUUID(),dir=path.join(root,'.new-'+id)
  fs.mkdirSync(dir,{mode:0o700})
  atomic(path.join(dir,'Campaign.json'),JSON.stringify(data,null,2))
  for(const key of ['session',...data.systems.map(s=>s.id)]){
   if(Object.hasOwn(notes,key)){
    check(typeof notes[key]==='string','Invalid note')
    atomic(path.join(dir,noteFile(key)),notes[key])
   }
  }
  fs.renameSync(dir,path.join(root,id))
  return get(id)
 }
 function api({action,id,name,data,revision,key,text,backup,vault,external,source,draft,mode}){
  if(action==='migrate'){
   const chart=migration({source,backup,name})
   const c=chart.data
   if(mode==='preview')return {name:c.name,warnings:chart.warnings,systems:c.systems.length,locations:c.locations.length,
    people:c.people.length,ships:c.fleet.length,gates:c.gates.length,linked:Object.keys(chart.files).length,lore:Object.keys(chart.lore).length,now:c.now}
   return makeVault(root,randomUUID(),c,chart,external)
  }
  if(action==='draft'){
   const dir=directory(id),file=path.join(dir,'.working.json')
   if(draft===undefined)return fs.existsSync(file)?JSON.parse(read(file)):{}
   check(['live','paused','manual'].includes(draft.mode),'Invalid synchronization preference.')
   if(draft.data){validate(draft.data);validate(draft.base)}
   atomic(file,JSON.stringify(draft))
   return {saved:true}
  }
  if(action==='attach'){
   check(typeof external==='string'&&path.isAbsolute(external),'Enter the full folder path.')
   const folder=fs.realpathSync(external)
   const index=JSON.parse(read(path.join(folder,'Starmap/Index.json')))
   check(validId(index.id),'Not a Starmap 3 campaign folder.')
   const current=path.join(root,index.id)
   if(fs.existsSync(current)){
    check(fs.realpathSync(vaultFolder(index.id)||current)===folder,'A different copy of this campaign is already open. Import a JSON export for a separate copy.')
    return get(index.id)
   }
   const state=openVault(folder,index.id)
   fs.mkdirSync(current,{mode:0o700})
   atomic(path.join(current,'Link.json'),JSON.stringify({folder}))
   return state.record
  }
  if(action==='list')return fs.readdirSync(root).filter(validId).map(id=>{
   try{
    const c=get(id)
    const index=c.vault?path.join(c.vault.folder,'Starmap/Index.json'):path.join(directory(id),'Campaign.json')
    return {id,name:c.data.name,vault:!!c.vault,modified:fs.statSync(index).mtimeMs}
   }
   catch{return {id,name:'Unreadable campaign · '+id.slice(0,8),modified:0}}
  }).sort((a,b)=>b.modified-a.modified)
  if(vault&&(action==='create'||action==='example')){
   const chart=action==='create'?blank(name):JSON.parse(read(path.join(base,'example.json')))
   return makeVault(root,randomUUID(),chart,{},external)
  }
  if(action==='create')return create(blank(name))
  if(action==='example')return create(JSON.parse(read(path.join(base,'example.json'))))
  if(action==='import'){
   check(backup?.format==='starmap-3'&&backup.notes,'Choose a Starmap 3 export.')
   if(backup.storage==='vault'||vault)return makeVault(root,randomUUID(),{...backup.data,name:name||backup.data.name},backup,external)
   return create({...backup.data,name:name||backup.data.name},backup.notes)
  }
  const folder=vaultFolder(id),state=folder?openVault(folder,id):null
  const c=state?.record||get(id)
  if(action==='check')return revision===c.revision?{same:true,vault:c.vault}:c
  if(action==='open'){
   const draft=path.join(directory(id),'.working.json')
   if(folder&&fs.existsSync(draft))c.draft=JSON.parse(read(draft))
   return c
  }
  if(state){
   if(action==='linkable')return linkableNotes(state)
   if(action==='save'){
    check(c.revision===revision,'Vault changed. Review the incoming edits before saving.')
    return writeVault(folder,id,data,state)
   }
   if(action==='note'||action==='writeNote')return vaultNote(state,key,action==='note'?null:{text,revision})
   if(action==='export')return vaultExport(state,validate(data))
  }
  if(action==='save'){
   check(c.revision===revision,'The campaign changed on disk. Reopen it or export your working copy first.')
   atomic(path.join(directory(id),'Campaign.json'),JSON.stringify(validate(data),null,2))
   return get(id)
  }
  if(action==='export'){
   validate(data)
   const notes=Object.fromEntries(['session',...data.systems.map(s=>s.id)].map(k=>[k,note(id,k).text]))
   return {format:'starmap-3',data,notes}
  }
  if(action==='note'||action==='writeNote'){
   check(key==='session'||c.data.systems.some(s=>s.id===key),'Save the new system before editing its note.')
   const previous=note(id,key)
   if(action==='note')return previous
   check(previous.revision===revision,'Note changed outside Starmap. Copy your draft before reopening.')
   check(typeof text==='string'&&text.length<=500000,'Invalid or oversized note.')
   atomic(path.join(directory(id),noteFile(key)),text)
   return note(id,key)
  }
  if(action==='share'){const code=randomUUID();shares.set(code,id);return {code}}
  if(action==='stop'){for(const [code,value] of shares)if(value===id)shares.delete(code);return {}}
  throw Error('Unknown operation')
 }
 const party=parties(root,directory,shipCommands(get,api),partyNetwork)
 const server=http.createServer(async(req,res)=>{
  let scriptNonce=''
  const send=(status,body,type='application/json')=>{
   res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; "+(scriptNonce?"script-src 'nonce-"+scriptNonce+"'; ":"")+"style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self' data: blob:; worker-src 'self' blob:; frame-ancestors "+(req.url==='/survey.html'?"'self'":"'none'")})
   res.end(type==='application/json'?JSON.stringify(body):body)
  }
  try{
   const host='127.0.0.1:'+server.address().port
   if(req.headers.host!==host)return send(403,{})
   if(req.method==='GET'&&req.url==='/instance')return send(200,{instance})
   if(req.method==='GET'&&req.url==='/studio-download'){
    res.setHeader('Content-Disposition','attachment; filename="Starmap System Studio.html"')
    return send(200,offlineStudio(),'text/html')
   }
   const asset=req.url==='/'?'index.html':req.url.slice(1)
   if(req.method==='GET'&&assets.has(asset))return send(200,fs.readFileSync(path.join(base,'public',asset)),mime[path.extname(asset)])
   if(req.url==='/table'&&req.method==='GET'){
    const id=shares.get(req.headers.authorization)
    return id?send(200,publicMap(get(id).data)):send(403,{})
   }
   if(req.method==='GET'&&(req.url==='/companion'||req.url==='/editor')){
    scriptNonce=randomUUID()
    const page=read(path.join(base,req.url==='/editor'?'Starmap Player Companion.html':'companion/gm.html'))
    return send(200,page.replaceAll('<script>','<script nonce="'+scriptNonce+'">'),'text/html')
   }
   if(req.url==='/party'&&req.method==='POST'&&req.headers.origin==='http://'+host){
    let data=''
    req.setEncoding('utf8')
    for await(const chunk of req){data+=chunk;check(data.length<=160000,'Command too large.')}
    return send(200,await party.command(req.headers['x-starmap'],JSON.parse(data)))
   }
   if(req.url!=='/api'||req.method!=='POST'||req.headers.authorization!==token||req.headers.origin&&req.headers.origin!=='http://'+host)return send(403,{})
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;check(body.length<=64000000,'Request too large.')}
   const request=JSON.parse(body)
   if(['partyKey','partyPositions','partyRoster','partyLegacy'].includes(request.action))return send(200,await party.request(request))
   if(request.action==='pickFolder'){
    const [exe,args]=process.platform==='darwin'?['osascript',['-e','POSIX path of (choose folder)']]:
     process.platform==='win32'?['powershell.exe',['-NoProfile','-STA','-Command','Add-Type -AssemblyName System.Windows.Forms; $f=New-Object System.Windows.Forms.FolderBrowserDialog; if ($f.ShowDialog() -eq "OK") { $f.SelectedPath }']]:
     ['zenity',['--file-selection','--directory','--title=Choose Starmap or Obsidian folder']]
    try{
     const {stdout}=await promisify(execFile)(exe,args)
     return send(200,{folder:stdout.trimEnd()})
    }catch(e){
     if(e.code===1&&!e.stderr?.includes('cannot open display'))return send(200,{})
     throw Error('Folder picker unavailable on this computer. Enter a path manually.')
    }
   }
   if(request.action==='shutdown'){
    await party.close()
    shares.clear()
    res.setHeader('Connection','close')
    res.once('finish',()=>{server.close();server.closeIdleConnections?.()})
    return send(200,{stopped:true})
   }
   send(200,api(request))
  }catch(e){send(400,{error:e.message})}
 })
 server.on('close',()=>party.close().catch(()=>{}))
 return {server,token,instance}
}
// A private per-user session file lets a second launcher reopen this build.
// Probe only the public instance ID. Never send the GM key to an unknown listener.
function verified(record){
 return new Promise(resolve=>{
  if(!Number.isInteger(record?.port)||record.port<1||record.port>65535||!validId(record.instance)||!validId(record.token))return resolve(false)
  const req=http.get({host:'127.0.0.1',port:record.port,path:'/instance',agent:false},res=>{
   let body=''
   res.on('error',()=>resolve(false))
   res.on('data',chunk=>{body+=chunk;if(body.length>512)req.destroy()})
   res.on('end',()=>resolve(res.statusCode===200&&body===JSON.stringify({instance:record.instance})))
  })
  const timeout=setTimeout(()=>{req.destroy();resolve(false)},1200)
  req.on('close',()=>clearTimeout(timeout))
  req.on('error',()=>resolve(false))
 })
}
async function launch(){
 const root=path.resolve(process.env.STARMAP_HOME||path.join(base,'Campaigns'))
 const port=Number(process.env.PORT||8745)
 const dir=path.join(os.homedir(),'.cache','starmap-3')
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const code=['server.mjs','vault.mjs','vault-links.mjs','vault-journal.mjs','migration.mjs','studio.mjs','party.mjs','companion/server.cjs','companion/gm.html','companion/sw.js','Starmap Player Companion.html','example.json',...Array.from(assets).sort().map(f=>'public/'+f)].map(f=>digest(fs.readFileSync(path.join(base,f))))
 const state=path.join(dir,digest(JSON.stringify([base,root,port,code]))+'.json')
 function show(record,reused){
  const url='http://127.0.0.1:'+record.port+'/#'+record.token+(process.argv.includes('--party')?'/party':'')
  console.log((reused?'Starmap is already running. Reopening the same server.':'Private GM link · Ctrl+C to stop')+'\n'+url)
  if(process.argv.includes('--open'))spawn('xdg-open',[url],{stdio:'ignore'}).on('error',()=>console.log('Open the printed address in your browser.'))
 }
 async function reopen(){
  let record
  try{record=JSON.parse(fs.readFileSync(state,'utf8'))}catch{return false}
  if(!await verified(record))return false
  show(record,true)
  return true
 }
 if(port&&await reopen())return
 const {server,token,instance}=createHost(root)
 let retried=false
 server.on('error',async e=>{
  if(e.code==='EADDRINUSE'&&!retried){
   retried=true
   if(await reopen())return
   console.log('Port '+port+' is busy. Opening on a free local port. Use only one GM tab to edit a campaign.')
   server.listen(0,'127.0.0.1')
  }else{console.error(e.message);process.exitCode=1}
 })
 server.once('listening',()=>{
  const record={instance,token,port:server.address().port}
  if(port)atomic(state,JSON.stringify(record))
  show(record,false)
 })
 server.listen(port,'127.0.0.1')
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 launch().catch(e=>{console.error(e.message);process.exitCode=1})
}
