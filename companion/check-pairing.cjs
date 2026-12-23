const {JSDOM}=require('jsdom'),assert=require('node:assert/strict')
module.exports=async function({admin,html,sync}){
 const list=()=>admin({action:'list'})
 const invite=async()=> (await admin({action:'invite'})).link
 const roster=await list(),nova=roster.rows.find(x=>x.sheet?.name==='Nova')
 const count=roster.rows.length,link=await invite(),code=link.split('#')[1]
 const available=await sync({action:'roster',code})
 assert.equal(available.choices.length,1)
 assert(!JSON.stringify(available).includes('GM change'))
 assert((await sync({action:'claim',code})).error)
 const launch=async(link,storage)=>{
  const w=new JSDOM(html,{url:link,runScripts:'dangerously',beforeParse(w){
   w.setInterval=()=>{};w.setTimeout=()=>{};w.confirm=()=>true
   if(storage)w.localStorage.setItem('starmap.companion.1',storage)
   w.fetch=async(_,opts)=>({json:async()=>sync(JSON.parse(opts.body))})
  }}).window
  await new Promise(r=>setTimeout(r,100))
  return w
 }
 const el=(w,id)=>w.document.getElementById(id)
 let w=await launch(link)
 assert.equal(el(w,'pairChoice').value,'')
 assert(el(w,'join').disabled)
 const choose=async(w,id)=>{
  const picker=el(w,'pairChoice');picker.value=id;picker.onchange()
  assert(!el(w,'join').disabled);await el(w,'join').onclick()
 }
 await choose(w,nova.id)
 assert(!el(w,'pairCode').hidden)
 const wait=(await list()).requests[0]
 assert.equal(wait.pin,el(w,'pairCode').textContent)
 assert.equal((await list()).rows.length,count)
 assert.equal(el(w,'name').value,'')
 assert((await sync({action:'claim',code,choice:'new'})).error)
 const gm=new JSDOM(require('fs').readFileSync(__dirname+'/gm.html','utf8'),{url:'http://127.0.0.1:8743/companion#test',runScripts:'dangerously',beforeParse(w){
  w.setInterval=()=>{}
  w.fetch=async(_,opts)=>({json:async()=>admin(JSON.parse(opts.body))})
 }}).window
 await new Promise(r=>setImmediate(r))
 assert(el(gm,'pendingList').textContent.includes(wait.pin))
 el(gm,'pendingList').querySelector('button').click()
 await new Promise(r=>setImmediate(r))
 assert(el(gm,'requests').hidden)
 gm.close()
 assert((await sync({action:'claim',code,choice:nova.id,proof:'wrong'})).error)
 await w.claimChoice()
 assert.equal(el(w,'name').value,'Nova')
 assert.equal(el(w,'Notes').value,'GM change')
 assert.equal((await list()).rows.length,count)
 assert.deepEqual((await list()).activity,roster.activity)
 const storage=w.localStorage.getItem('starmap.companion.1')
 const previous=JSON.parse(storage)
 assert.equal(previous.id,nova.id)
 w.close()
 w=await launch(await invite(),storage)
 assert.equal(el(w,'pairChoice').value,nova.id)
 await el(w,'join').onclick()
 assert(el(w,'pair').hidden)
 assert((await sync({action:'read',id:nova.id,key:previous.key})).error)
 w.close()
 w=await launch(await invite())
 await choose(w,nova.id)
 await el(w,'cancel').onclick()
 assert.equal((await list()).requests.length,0)
 await choose(w,nova.id)
 await admin({action:'denyPair',id:(await list()).requests[0].requestId})
 await w.claimChoice()
 assert(el(w,'pairMessage').textContent.includes('declined'))
 assert.equal((await list()).rows.length,count)
 w.close()
 w=await launch(await invite(),storage)
 await choose(w,'new')
 assert.equal(el(w,'name').value,'')
 assert.equal(el(w,'builder').hidden,false)
 assert.equal((await list()).rows.length,count+1)
 assert.equal((await admin({action:'character',id:nova.id})).sheet.name,'Nova')
 w.close()
 console.log('Roster privacy, matched approval, denial, cancellation, no duplicates, existing device, new blank character and history preservation passed')
}
