// Run a real GM and paired Companion against a temporary campaign. Both hosts
// use random loopback ports. No user profiles, campaign directories or LAN.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const assert=require('node:assert/strict')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-ship-browser-'))
async function main(){
 const {createHost}=await import('../server.mjs')
 const {openVault}=await import('../vault.mjs')
 const {server,token}=createHost(root,{partyNetwork:{ips:()=>['127.0.0.1'],port:0}})
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 const url='http://127.0.0.1:'+server.address().port,errors=[]
 let browser,gm,player,id,code
 const shot=async(p,label)=>{if(p&&process.env.STARMAP_SHOTS)await p.screenshot({path:path.join(process.env.STARMAP_SHOTS,'ship-'+label+'.png')})}
 const api=async(route,data)=>{
  const res=await fetch(url+route,{method:'POST',headers:{Origin:url,Authorization:token,'Content-Type':'application/json','X-Starmap':code||''},body:JSON.stringify(data)})
  const r=await res.json();assert.equal(res.status,200,r.error);return r
 }
 const cmd=(action,more)=>api('/party',{action,...more})
 const disk=()=>openVault(path.join(root,id),id).record
 const click=(key,p=gm)=>p.locator('[data-do="'+key+'"]:visible').first().click()
 const fill=(name,v)=>gm.fill('dialog[open] [name="'+name+'"]',String(v))
 const submit=async()=>{
  await gm.click('dialog[open] form .primary')
  await gm.waitForSelector('dialog[open]',{state:'hidden'})
 }
 const save=async()=>{await click('save');await gm.waitForSelector('#save:disabled')}
 const refresh=async()=>{await player.click('#refreshShip');await player.waitForSelector('#refreshShip:enabled')}
 async function page(viewport){
  const p=await browser.newPage({viewport,ignoreHTTPSErrors:true})
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,350))});p.setDefaultTimeout(11000)
  p.on('dialog',d=>d.accept())
  return p
 }
 try{
  browser=await chromium.launch({headless:true,...process.env.STARMAP_CHROMIUM?{executablePath:process.env.STARMAP_CHROMIUM}:{}})
  gm=await page({width:1450,height:1024});await gm.goto(url+'/#'+token)
  await click('example');await gm.waitForSelector('#crew .person')
  id=await gm.evaluate(()=>localStorage.lastCampaign);code=(await api('/api',{action:'partyKey',id})).code
  await click('deckOpen:ship');await click('deckSetup');await submit()
  await click('deckSpecs');await fill('registry','KD-074');await fill('shipClass','Light freighter');await fill('lengthM',86);await fill('dryKg',24500);await submit()
  await click('deckTab:systems');await click('deckValue:condition:hull');await gm.click('dialog [data-step="-10"]');await submit()
  await click('deckTab:stores');await click('deckEdit:manifest');await fill('name','Survey probes');await fill('qty',6);await fill('kg',120);await fill('where','Bay 01');await submit()
  await click('deckEdit:manifest');await fill('name','Private consignment');await gm.check('[name=secret]');await submit()
  await click('deckTab:crew');await click('manageCrew:ship');await gm.fill('#crewQuery input','Mara');await gm.press('#crewQuery input','Enter')
  if(!await gm.locator('#assigned [data-member=p0]').count())await gm.click('#foundCrew [data-member=p0]')
  await submit();if(await gm.locator('aside:visible').count())await click('hide')
  await gm.locator('.shipPanel .shRow').filter({hasText:'Pilot'}).getByText('Edit').click()
  await gm.selectOption('[name=person]','p0');await submit()
  await click('deckTab:service');await click('deckEdit:maintenance');await fill('name','Inspect coolant loop');await fill('interval',7);await submit()
  await click('deckTab:overview');await shot(gm,'overview')
  await click('deckTab:images');await click('deckEdit:shipMedia');await fill('name','Ship portrait')
  await gm.setInputFiles('input[name=photo]',path.join(__dirname,'../public/hero.jpg'));await gm.uncheck('[name=secret]');await submit()
  await gm.waitForSelector('.shPortrait img');await gm.click('.shPortrait');await gm.click('.shViewer img');await gm.waitForSelector('.shViewer img.expanded');await click('dismiss')
  await save();assert.equal(disk().data.ship.hull,90);assert.equal(disk().data.ship.posts.find(r=>r.name==='Pilot').person,'p0')
  console.log('Passed GM specifications, condition, supplies, cargo, crew, service, portrait and vault save')
  await cmd('start',{ip:'127.0.0.1'})
  const invite=await cmd('invite')
  player=await page({width:390,height:844});await player.goto(invite.link)
  await player.waitForSelector('#join:enabled');await player.click('#join');await player.click('#cancelBuild')
  await player.fill('#name','Mara Voss');await player.waitForFunction(()=>document.querySelector('#sync').textContent.includes('revision 1'))
  await player.click('#shipTab');await player.waitForSelector('text=No ships shared yet',{state:'visible'})
  await gm.bringToFront();await click('party');await click('partyLinks');await gm.selectOption('[name=member0]','p0');await submit()
  await click('fleet');await click('deckOpen:ship');await click('deckTab:access');await click('deckAccess');await gm.selectOption('[name=scope]','crew')
  for(const k of ['write-condition','write-supplies','write-maintenance','read-media'])await gm.check('[name='+k+']')
  await submit();await click('deckPreview:p0');await click('deckTab:stores')
  assert.doesNotMatch(await gm.innerText('.shipPanel'),/Private consignment/)
  await click('deckPreviewEnd');await save();await shot(gm,'sharing')
  await player.bringToFront();await refresh();await player.waitForSelector('#linkedShip .shPortrait img')
  await shot(player,'phone');await click('deckTab:stores',player);await shot(player,'stores')
  assert.doesNotMatch(await player.innerText('#linkedShip'),/Private consignment/)
  assert.equal(await player.locator('[data-do^="deckValue:manifest"]').count(),0)
  assert.equal(await player.locator('[data-do^="deckEdit"]').count(),0)
  assert.ok(await player.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await player.locator('#linkedShip [data-do^="deckValue:supplies"]').first().click();await player.click('dialog [data-step="-10"]');await player.click('dialog .shHot')
  await player.waitForFunction(()=>document.querySelector('#shipNotice').textContent.includes('Saved'))
  assert.equal(disk().data.ship.supplies[0].qty,90)
  await click('deckTab:service',player);await player.getByText('Complete',{exact:true}).click();await player.click('dialog .shHot')
  await player.waitForFunction(()=>document.querySelector('#shipNotice').textContent.includes('Saved · Inspect'))
  assert.equal(disk().data.ship.maintenance[0].due,10080)
  await click('deckTab:overview',player);await click('deckValue:condition:hull',player);await player.fill('.shPopup input','73');await player.click('dialog .shHot')
  await player.waitForFunction(()=>document.querySelector('#shipNotice').textContent.includes('Saved · Hull'))
  assert.equal(disk().data.ship.hull,73)
  assert.doesNotMatch(await player.evaluate(()=>localStorage.getItem('starmap.companion.1')),/Main drive|Survey probes|Sunward|Private consignment/)
  await player.click('#characterTab');await player.waitForSelector('#sheet:visible');await player.click('#shipTab')
  await gm.bringToFront();await click('deckTab:overview');await gm.locator('.shStats').getByText('73 / 100',{exact:true}).waitFor()
  assert.equal(disk().data.ship.shipLog[0].actor,'Mara Voss')
  await gm.waitForSelector('#msg:visible',{state:'hidden'});await shot(gm,'shared');console.log('Passed real paired mobile edits, private rows, player preview, read-only controls and GM refresh')
  await click('events');await gm.locator('.timeRow').filter({hasText:'Inspect coolant loop'}).locator('[data-do="deckOpen:ship:service"]').click()
  await gm.locator('.shipPanel').getByText('Inspect coolant loop',{exact:true}).waitFor()
  await click('deckTab:stores')
  await gm.locator('.shRow').filter({hasText:'Magazine'}).locator('[data-do^="deckValue:supplies"]').click()
  await fill('value',45);await submit()
  await player.bringToFront();await click('deckTab:stores',player)
  await player.locator('#linkedShip [data-do^="deckValue:supplies"]').first().click();await player.fill('.shPopup input','79');await player.click('dialog .shHot')
  await player.waitForFunction(()=>document.querySelector('#shipNotice').textContent.includes('Saved · Propellant'))
  await gm.bringToFront();await click('save');await gm.getByText('No overlapping fields.',{exact:true}).waitFor();await submit();await save()
  const combined=disk().data.ship
  assert.deepEqual(combined.supplies.map(r=>r.qty),[79,45,120]);assert.deepEqual(combined.shipLog.slice(0,2).map(r=>r.actor),['GM','Mara Voss'])
  console.log('Passed direct maintenance links and concurrent supply changes from both screens')
  await click('pauseSync');await gm.waitForSelector('[data-do=reviewSync]');if(await gm.locator('#dialog[open]').count())await click('dismiss')
  await player.bringToFront();await refresh();await player.waitForSelector('text=Sync paused',{state:'visible'})
  assert.equal(await player.locator('[data-do^="deckValue:"]').count(),0)
  await player.click('.shPortrait');await player.waitForSelector('.shPopup img')
  await cmd('hide',{id:disk().data.people[0].partyId});await player.click('.shPopup button');await refresh();await player.waitForSelector('#linkedShip .shipPanel',{state:'detached'})
  assert.equal(await player.locator('.shPopup img,#linkedShip img').count(),0)
  await cmd('revoke',{id:disk().data.people[0].partyId});await player.waitForSelector('#pairedTabs',{state:'hidden'});await player.waitForSelector('#sheet:visible')
  assert.deepEqual(errors,[])
  console.log('Passed paused sync, hidden sheets and revoked device access')
 }catch(e){
  if(gm){console.error('GM dialog',await gm.locator('#dialog[open]').allInnerTexts().catch(()=>[]));await shot(gm,'error-gm')}
  if(player){console.error('Player',await player.locator('#shipNotice,#sync,.shPopup[open]').allInnerTexts().catch(()=>[]));await shot(player,'error-phone')}
  throw e
 }finally{
  await browser?.close();if(code)await cmd('stop').catch(()=>{});server.close();server.closeAllConnections()
  fs.rmSync(root,{recursive:true,force:true})
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
