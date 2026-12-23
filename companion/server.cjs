'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),https=require('node:https')
const {randomBytes,createHash,X509Certificate}=require('node:crypto')
const {execFileSync}=require('node:child_process')
const secret=()=>randomBytes(24).toString('hex')
const hash=x=>createHash('sha256').update(x).digest('hex')
const read=p=>fs.readFileSync(p,'utf8')
const privateIP=/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/
function addresses(){
 return Object.values(os.networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&privateIP.test(i.address)).map(i=>i.address)
}
function tls(dir,ip){
 if(process.env.STARMAP_CERT && process.env.STARMAP_KEY)
  return {cert:read(process.env.STARMAP_CERT),key:read(process.env.STARMAP_KEY)}
 const folder=path.join(dir,'tls-'+ip)
 if(!fs.existsSync(folder)){
  const tmp=fs.mkdtempSync(path.join(dir,'setup-'))
  const run=(...args)=>execFileSync('openssl',args,{cwd:tmp,stdio:'pipe'})
  try{
   run('req','-x509','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes','-keyout','issuer.key','-out','Starmap.crt','-days','365','-subj','/CN=Starmap Local '+ip,'-addext','basicConstraints=critical,CA:TRUE,pathlen:0','-addext','keyUsage=critical,keyCertSign')
   run('req','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes','-keyout','server.key','-out','request','-subj','/CN='+ip)
   fs.writeFileSync(path.join(tmp,'ext'),'subjectAltName=IP:'+ip+'\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\n')
   run('x509','-req','-in','request','-CA','Starmap.crt','-CAkey','issuer.key','-CAcreateserial','-days','360','-extfile','ext','-out','server.crt')
   fs.unlinkSync(path.join(tmp,'issuer.key'))
   fs.renameSync(tmp,folder)
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 }
 return {cert:read(path.join(folder,'server.crt')),key:read(path.join(folder,'server.key')),root:read(path.join(folder,'Starmap.crt'))}
}
function validate(s){
 if(!s||typeof s!=='object'||Array.isArray(s)||typeof s.name!=='string'||!s.name.trim()||s.name.length>80||JSON.stringify(s).length>80000)throw Error('Invalid sheet')
 if(s.portrait!==undefined&&(typeof s.portrait!=='string'||s.portrait.length>32000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s.portrait)))throw Error('Invalid portrait')
 for(const v of Object.values(s))if(typeof v!=='string'&&!Number.isFinite(v))throw Error('Invalid field')
 for(const k of ['level','hp','max','ac'])if(!Number.isInteger(s[k])||s[k]<0||s[k]>99999)throw Error('Invalid statistic')
 if(!s.level||s.level>20||!s.max||s.hp>s.max)throw Error('Check level and HP')
}
function qr(url){
 try{
 const QR=require('/usr/share/nodejs/qrcode-terminal/vendor/QRCode'),q=new QR(0,1)
 q.addData(url);q.make()
 let d=''
 for(let y=0;y<q.moduleCount;y++)for(let x=0;x<q.moduleCount;x++)if(q.isDark(y,x))d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z'
 const n=q.moduleCount+8
 return 'data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'+d+'"/></svg>').toString('base64')
 }catch{return ''}
}
module.exports=function create({dir=path.join(os.homedir(),'.local/share/starmap-companion'),ips=addresses,port=8744,ships}={}){
 const locationKey=secret()
 let locations=new Map(),updated=0
 const shopFile=path.join(dir,'shop.json')
 let restricted=fs.existsSync(shopFile)?JSON.parse(read(shopFile)):[]
 const invites=new Map(),seen=new Map()
 let server,url='',root='',busy=false
 const files=()=>fs.existsSync(dir)?fs.readdirSync(dir).filter(n=>/^[a-f0-9]{32}\.json$/.test(n)):[]
 const file=id=>path.join(dir,id+'.json')
 function load(id){
  if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||!fs.existsSync(file(id)))throw Error('Unknown player')
  return JSON.parse(read(file(id)))
 }
 function save(row){
  const tmp=file(row.id)+'.'+secret()
  fs.writeFileSync(tmp,JSON.stringify(row,null,2),{flag:'wx',mode:0o600,flush:true})
  fs.renameSync(tmp,file(row.id))
 }
 // The sheet and the gear reports are committed in one atomic file replacement.
 function commit(row,msg,actor){
  if(msg.rev!==row.rev)return {conflict:true,rev:row.rev,sheet:row.sheet}
  validate(msg.sheet)
  const events=msg.events||[]
  if(!Array.isArray(events)||events.length>200)throw Error('Invalid event batch')
  const now=Date.now()
  row.activity??=[]
  for(const event of events){
   if(!event||typeof event.key!=='string'||!/^[a-f0-9]{32}$/.test(event.key)||!['issued','custom','undo'].includes(event.kind)||
    typeof event.item!=='string'||!event.item.trim()||event.item.length>70||!Number.isInteger(event.qty)||event.qty<1||event.qty>999)throw Error('Invalid equipment report')
   if(row.activity.some(n=>n.key===event.key))continue
   row.activity.unshift({key:event.key,item:event.item,qty:event.qty,kind:event.kind,actor,time:now,
    character:msg.sheet.name,player:String(msg.sheet.player||'').slice(0,160),rev:row.rev+1})
  }
  row.activity.length=Math.min(row.activity.length,200)
  if(row.sheet)row.history=[{rev:row.rev,sheet:row.sheet,time:row.time},...row.history.slice(0,19)]
  row.sheet=msg.sheet;row.rev++;row.time=now;save(row)
  return {rev:row.rev,sheet:row.sheet,restricted,reported:true}
 }
 function prune(){
  for(const [code,t] of invites)if(t.until<=Date.now())invites.delete(code)
 }
 function invalidate(id){
  for(const [code,t] of invites)if(t.id===id||t.pending?.id===id)invites.delete(code)
 }
 function summary(row){
  const s=row.sheet
  return {id:row.id,name:s?.name||'Unfinished character',level:s?.level,job:String(s?.class||'').slice(0,60),rev:row.rev}
 }
 function pair(msg){
  prune()
  const ticket=invites.get(msg.code)
  if(!ticket)return {error:'Invite expired or already used. Ask the GM for another link.'}
  if(msg.action==='roster'){
   if(ticket.id)return {direct:true,choices:[summary(load(ticket.id))]}
   const choices=files().map(n=>load(n.slice(0,-5))).filter(r=>r.sheet&&r.auth&&!r.hidden&&!r.npc).map(summary)
   return {choices:choices.sort((a,b)=>a.name.localeCompare(b.name))}
  }
  let id=ticket.id
  if(ticket.pending){
   const p=ticket.pending
   if(msg.proof!==p.proof)return {error:'This invite already has a request in progress.'}
   if(msg.action==='cancelPair'){delete ticket.pending;return {cancelled:true}}
   if(p.denied){invites.delete(msg.code);return {error:'The GM declined this request. Ask for another invite.'}}
   if(!p.approved)return {waiting:true,pin:p.pin}
   id=p.id
  }else if(msg.action==='cancelPair')return {cancelled:true}
  else if(!id&&msg.choice!=='new'){
   if(!msg.choice||typeof msg.proof!=='string'||!/^[a-f0-9]{32}$/.test(msg.proof))return {error:'Select a character or choose a new one. Refresh the page if necessary.'}
   const row=load(msg.choice)
   if(row.hidden||row.npc||!row.sheet||!row.auth)return {error:'That character is unavailable. Ask the GM for a replacement link.'}
   if(typeof msg.currentKey==='string'&&hash(msg.currentKey)===row.auth)id=row.id
   else{
    const pin=String(require('node:crypto').randomInt(100000,1000000))
    ticket.pending={id:row.id,proof:msg.proof,requestId:secret(),pin}
    return {waiting:true,pin}
   }
  }
  const row=id?load(id):{id:randomBytes(16).toString('hex'),rev:0,sheet:null,history:[]}
  const key=secret()
  row.auth=hash(key);save(row);invites.delete(msg.code)
  if(id)invalidate(id)
  seen.set(row.id,Date.now())
  return {restricted,id:row.id,key,rev:row.rev,sheet:row.sheet}
 }
 function player(msg){
  const result=playerData(msg)
  if(ships&&'sheet' in result)result.shipLink=true
  if('sheet' in result)result.party=files().map(n=>load(n.slice(0,-5))).filter(r=>r.sheet&&!r.hidden&&r.id!==(result.id||msg.id)).map(({npc,sheet:s})=>({
   npc:!!npc,name:s.name,job:String(s.class||'').slice(0,60),level:s.level,hp:s.hp,max:s.max,ac:s.ac,portrait:s.portrait
  }))
  return result
 }
 function playerData(msg){
  if(['roster','claim','cancelPair'].includes(msg.action))return pair(msg)
  const row=load(msg.id)
  if(typeof msg.key!=='string'||hash(msg.key)!==row.auth)return {error:'Pair again with the GM'}
  seen.set(row.id,Date.now())
  if(['readShips','shipImage','editShip'].includes(msg.action)){
   if(!ships||!row.sheet||row.hidden||row.npc)return {ships:[]}
   return ships(row.id,msg)
  }
  if(msg.action==='save')return commit(row,msg,'Player')
  return {restricted,rev:row.rev,sheet:row.sheet}
 }
 async function handle(req,res){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-Content-Type-Options','nosniff')
  function send(status,mime,body){res.writeHead(status,{'Content-Type':mime});res.end(body)}
  try{
   if('https://'+req.headers.host!==url)throw Error()
   if(req.method==='GET'&&req.url==='/')return send(200,'text/html; charset=utf-8',read(path.join(__dirname,'../Starmap Player Companion.html')))
   if(ships&&req.method==='GET'&&['/ship-panel.js','/ship-link.js','/ship.css'].includes(req.url))
    return send(200,req.url.endsWith('.css')?'text/css':'text/javascript',read(path.join(__dirname,'../public',req.url.slice(1))))
   if(req.method==='GET'&&req.url==='/sw.js')return send(200,'text/javascript',read(path.join(__dirname,'sw.js')))
   if(req.url!=='/sync'||req.headers.origin!==url||req.method!=='POST'||req.headers['content-type']!=='application/json')throw Error()
   let data='';req.setEncoding('utf8')
   for await(const chunk of req){data+=chunk;if(data.length>128000)throw Error()}
   if(!url||'https://'+req.headers.host!==url)throw Error()
   send(200,'application/json',JSON.stringify(player(JSON.parse(data))))
  }catch{send(400,'application/json',JSON.stringify({error:'Request refused. Check pairing and sheet values.'}))}
 }
 async function admin({action,ip,id,hidden,rev,sheet,events,through,positions}){
  prune()
  const trash=path.join(dir,'trash')
  if(action==='positions'){
   if(id!==locationKey||!Array.isArray(positions)||positions.length>500||!positions.every(x=>Array.isArray(x)&&typeof x[0]==='string'&&/^[a-f0-9]{32}$/.test(x[0])&&typeof x[1]==='string'&&x[1].length<=240))throw Error('Refresh the atlas roster')
   locations=new Map(positions);updated=Date.now();return {ok:true}
  }
  if(action==='npc'){
   if(typeof id!=='string'||!id.trim()||id.length>80)throw Error('Enter a name up to 80 characters')
   fs.mkdirSync(dir,{recursive:true,mode:0o700})
   save({id:randomBytes(16).toString('hex'),npc:true,hidden:true,auth:'',rev:1,time:Date.now(),history:[],sheet:{
    name:id.trim(),class:'',ancestry:'',heritage:'',background:'',player:'',hp:1,max:1,level:1,ac:10,conditions:'',
    STR:0,DEX:0,CON:0,INT:0,WIS:0,CHA:0,Fortitude:0,Reflex:0,Will:0,Perception:0,Speed:25,'Class DC':0,
    'Skills & lore':'',Languages:'','Feats & abilities':'','Spells & resources':'',credits:0,Equipment:'',Notes:''
   }})
  }
  if(action==='hide'||action==='show'||action==='delete'){
   const row=load(id)
   if(action==='delete'){
    fs.mkdirSync(trash,{recursive:true,mode:0o700})
    fs.renameSync(file(id),path.join(trash,id+'.json'));seen.delete(id)
   }else{row.hidden=action==='hide';save(row)}
   if(action!=='show')invalidate(id)
  }
  if(action==='restore'){
   if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||fs.existsSync(file(id)))throw Error('Cannot restore')
   const source=path.join(trash,id+'.json'),row=JSON.parse(read(source))
   save({...row,id,auth:'',hidden:true});fs.unlinkSync(source)
  }
  if(action==='approvePair'||action==='denyPair'){
   const request=Array.from(invites.values()).find(t=>t.pending?.requestId===id)?.pending
   if(!request||request.approved||request.denied)throw Error('This pairing request is no longer active.')
   if(action==='approvePair')request.approved=true
   else request.denied=true
  }
  if(action==='character'||action==='edit'){
   const row=load(id)
   if(!row.sheet)throw Error('No saved character yet.')
   if(action==='edit')return commit(row,{rev,sheet,events},'GM')
   return {rev:row.rev,sheet:row.sheet}
  }
  if(action==='markRead'){
   for(const n of files()){
    const row=load(n.slice(0,-5)),limit=through?.[row.id]
    if(Number.isInteger(limit)&&limit>0&&limit<=row.rev&&limit>(row.readThrough||0)){
     row.readThrough=limit;save(row)
    }
   }
  }
  if(busy)throw Error('Starting LAN')
  if(action==='shop'){
   if(!Array.isArray(hidden)||hidden.length>60||hidden.some(x=>typeof x!=='string'||x.length>70))throw Error('Invalid shop selection')
   fs.mkdirSync(dir,{recursive:true,mode:0o700})
   const tmp=shopFile+'.'+secret()
   fs.writeFileSync(tmp,JSON.stringify(hidden),{mode:0o600,flag:'wx'})
   fs.renameSync(tmp,shopFile);restricted=hidden
  }
  if(action==='start'&&!server){
   if(!ips().includes(ip))throw Error('Choose your LAN address')
   fs.mkdirSync(dir,{recursive:true,mode:0o700})
   const creds=tls(dir,ip),cert=new X509Certificate(creds.cert)
   if(!cert.checkIP(ip)||Date.parse(cert.validTo)<Date.now())throw Error('Check certificate address and expiry')
   const s=https.createServer({key:creds.key,cert:creds.cert,minVersion:'TLSv1.2',requestTimeout:10000},handle)
   busy=true
   try{await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(port,ip,resolve)})}finally{busy=false}
   server=s;url='https://'+ip+':'+s.address().port;root=creds.root||''
  }
  if(action==='stop'&&server){
   url='';root='';invites.clear();seen.clear();server.close();server.closeAllConnections();server=null
  }
  if(action==='invite'){
   if(!url)throw Error('Start LAN first')
   if(id){if(load(id).npc)throw Error('NPCs are GM controlled');invalidate(id)}
   const code=secret(),link=url+'/#'+code
   invites.set(code,{id,until:Date.now()+600000})
   return {link,qr:qr(link)}
  }
  if(action==='revoke'){
   const row=load(id);row.auth='';save(row);seen.delete(id)
   invalidate(id)
  }
  const activity=[]
  const rows=files().map(n=>{
   const {id,sheet,rev,time,auth,hidden=false,npc=false,activity:log=[],readThrough=0}=load(n.slice(0,-5))
   for(const entry of log)activity.push({...entry,id,unread:entry.rev>readThrough})
   return {id,sheet,rev,time,hidden,npc,place:Date.now()-updated<30000?locations.get(id):undefined,revoked:!auth,online:!!server&&Date.now()-seen.get(id)<12000}})
  const requests=[]
  for(const {pending:p} of invites.values())if(p&&!p.approved&&!p.denied)requests.push({...summary(load(p.id)),requestId:p.requestId,pin:p.pin})
  const deleted=fs.existsSync(trash)?fs.readdirSync(trash).filter(n=>/^[a-f0-9]{32}\.json$/.test(n)).map(n=>summary(JSON.parse(read(path.join(trash,n))))):[]
  return {locationKey,deleted,requests,activity:activity.sort((a,b)=>b.time-a.time),restricted,url,dir,ips:ips(),rows,...(action==='cert'&&root?{root,fingerprint:new X509Certificate(root).fingerprint256}:{})}
 }
 return admin
}
