const assert=require('node:assert/strict'),https=require('node:https'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'companion-'))
const ip='127.0.0.1',make=()=>require('./server.cjs')({dir,ips:()=>[ip],port:0})
let admin=make()
async function run(){
 let {url}=await admin({action:'start',ip})
 const {root}=await admin({action:'cert'})
 function hit(route,body,origin=url){
  return new Promise((resolve,reject)=>{
   const req=https.request(url+route,{ca:root,method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json'}},res=>{
    let data='';res.setEncoding('utf8');res.on('data',b=>data+=b);res.on('end',()=>resolve({status:res.statusCode,data}))
   })
   req.on('error',reject);req.end(body&&JSON.stringify(body))
  })
 }
 const sync=async msg=>JSON.parse((await hit('/sync',msg)).data)
 const html=(await hit('/')).data
 assert(html.includes('Player Companion'))
 assert.equal((await hit('/sw.js')).status,200)
 for(const route of ['/read','/party','/save','/companion','/Starmap.json','/../'])assert.equal((await hit(route,{})).status,400)
 const invite=await admin({action:'invite'})
 console.log('QR available',!!invite.qr)
 const claim={action:'claim',choice:'new',code:invite.link.split('#')[1]}
 assert.equal((await hit('/sync',claim,'https://invalid.example')).status,400)
 const a=await sync(claim);assert(a.key);assert((await sync(claim)).error)
 await admin({action:'shop',hidden:['Medpatch']})
 assert.deepEqual((await sync(a)).restricted,['Medpatch'])
 const sheet={name:'Test',hp:8,max:10,ac:15,level:1,inventory:JSON.stringify({items:[{name:'Medkit',qty:1}],ranks:{}})}
 const saved=await sync({...a,action:'save',sheet})
 assert.equal(saved.rev,1)
 assert((await sync({...a,key:'wrong'})).error)
 assert((await sync({...a,action:'save',sheet})).conflict)
 await admin({action:'stop'});admin=make();url=(await admin({action:'start',ip})).url
 assert.deepEqual((await sync(a)).sheet,sheet);assert.deepEqual((await sync(a)).restricted,['Medpatch'])
 const re=await admin({action:'invite',id:a.id})
 const b=await sync({action:'claim',code:re.link.split('#')[1]})
 assert.deepEqual(b.sheet,sheet);assert((await sync(a)).error)
 await admin({action:'revoke',id:b.id});assert((await sync(b)).error)
 console.log('TLS, routing, pairing, save, conflict, restart, recovery and revocation passed')
 if(process.env.DOM_TEST){
 const {JSDOM}=require('jsdom')
 await require('./check-gm.cjs')({admin,html,sync,url,hit})
 await require('./check-pairing.cjs')({admin,html,sync})
 await admin({action:'stop'});admin=make()
 const restored=await admin({action:'list'})
 assert.equal(restored.activity.length,4)
 assert.equal(restored.activity.filter(n=>n.unread).length,3)
 url=(await admin({action:'start',ip})).url
 let online=true,copy
 const inv=await admin({action:'invite'})
 function browser(link,stored){
  const dom=new JSDOM(html,{url:link,runScripts:'dangerously',beforeParse(w){
   if(stored)w.localStorage.setItem('starmap.companion.1',stored)
   w.confirm=()=>true;w.alert=console.error
   w.fetch=async(_,opt)=>{if(!online)throw Error('offline');const r=await sync(JSON.parse(opt.body));return {json:()=>r}}
  }})
  return dom.window
 }
 let w=browser(inv.link)
 const set=(k,v)=>{const i=w.document.getElementById(k);i.value=v;i.dispatchEvent(new w.Event('input',{bubbles:true}))}
 set('name','Test pilot');set('max',16);set('hp',15)
 await w.getRoster();w.document.querySelector('#pairChoice').value='local'
 await w.document.querySelector('#join').onclick()
 await new Promise(r=>setTimeout(r,160))
 const row=async()=>(await admin({action:'list'})).rows.find(r=>r.sheet?.name==='Test pilot')
 assert.equal((await row()).sheet.hp,15)
 online=false;w.document.querySelector('#minus').click();await w.sync()
 copy=w.localStorage.getItem('starmap.companion.1');w.close()
 w=browser(url,copy);assert.equal(w.document.querySelector('#hp').value,'14')
 await new Promise(r=>setTimeout(r,10));online=true;await w.sync()
 assert.equal((await row()).sheet.hp,14)
 const stale=JSON.parse(copy);stale.sheet.hp=4;w.close()
 w=browser(url,JSON.stringify(stale));await new Promise(r=>setTimeout(r,150))
 assert(!w.document.getElementById('conflict').hidden)
 w.document.getElementById('pull').click();assert.equal(w.document.getElementById('hp').value,'14')
 await new Promise(resolve=>setTimeout(resolve,160))
 const gm=await admin({action:'npc',id:'Guide'})
 const npc=gm.rows.find(r=>r.npc),id=npc.id
 assert(npc.hidden)
 await assert.rejects(admin({action:'invite',id}))
 await assert.rejects(admin({action:'positions',id:'wrong',positions:[]}))
 await admin({action:'positions',id:gm.locationKey,positions:[[id,'Secret location']]})
 const portrait='data:image/jpeg;base64,Zm9v'
 await admin({action:'edit',id,rev:npc.rev,sheet:{...npc.sheet,portrait,player:'Private name',conditions:'Private message'}})
 const shown=await admin({action:'show',id})
 assert.equal(shown.rows.find(r=>r.id===id).place,'Secret location')
 await w.sync()
 assert(w.document.querySelector('#team').textContent.includes('Guide'))
 const reader=JSON.parse(copy)
 const publicData=await sync({id:reader.id,key:reader.key})
 assert.deepEqual(publicData.party.find(x=>x.npc),{name:'Guide',npc:true,level:1,job:'',hp:1,max:1,ac:10,portrait})
 assert(!JSON.stringify(publicData.party).includes('Private'))
 await admin({action:'hide',id});await w.sync()
 assert(!w.document.querySelector('#team').textContent.includes('Guide'))
 const pc=reader.id
 await admin({action:'hide',id:pc})
 const code=(await admin({action:'invite'})).link.split('#')[1]
 assert(!(await sync({action:'roster',code})).choices.some(x=>x.id===pc||x.id===id))
 const deleted=await admin({action:'delete',id:pc})
 assert(deleted.deleted.some(x=>x.id===pc))
 assert((await sync({id:pc,key:reader.key})).error)
 const recovered=(await admin({action:'restore',id:pc})).rows.find(x=>x.id===pc)
 assert(recovered.revoked&&recovered.hidden&&recovered.sheet.hp===14)
 assert((await sync({id:pc,key:reader.key})).error)
 console.log('Party visibility, limited fields, locations, NPCs, portrait, deletion and restore passed')
 w.close();console.log('DOM offline edit, restart, automatic backup and conflict resolution passed')
 }
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await admin({action:'stop'});fs.rmSync(dir,{recursive:true,force:true});process.exit(process.exitCode||0)})
