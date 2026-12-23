// Optional local Firefox smoke test. Add a same-origin driver to an in-memory
// copy of index.html on a disposable server. No existing profile or vault is opened.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {legacyFixture} from './legacy-fixture.mjs'
import {createHost} from '../server.mjs'
const home=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-firefox-'))
const {server,token}=createHost(path.join(home,'Campaigns'))
const source=path.join(home,'import')
fs.mkdirSync(path.join(source,'Starmap'),{recursive:true})
fs.writeFileSync(path.join(source,'Starmap','Starmap.json'),JSON.stringify(legacyFixture()))
async function check(source){
 const errors=[]
 window.addEventListener('error',e=>errors.push(e.message))
 window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
 let workspace
 window.addEventListener('message',e=>{if(e.data?.studio===3)workspace=e.data.op})
 const report=value=>fetch('/test-result',{method:'POST',body:JSON.stringify(value)})
 const $=s=>document.querySelector(s)
 const wait=async(predicate,label)=>{
  const start=performance.now()
  while(!predicate()){
   if(performance.now()-start>17000)throw Error('Timed out waiting for '+label+' · '+($('.error')?.innerText||''))
   await new Promise(ok=>setTimeout(ok,50))
  }
 }
 const click=async s=>{
  const found=()=>[...document.querySelectorAll(s)].find(b=>!b.disabled&&b.getClientRects().length)
  await wait(found,s)
  found().click()
 }
 const act=k=>click('[data-do="'+k+'"]')
 const fill=(s,x)=>{const f=$(s);f.value=x;f.dispatchEvent(new Event('input',{bubbles:true}))}
 const find=async name=>{
  await act('search');fill('#query',name);await click('#results button')
 }
 try{
  await act('migrate')
  fill('dialog [name=source]',source)
  await click('dialog form .primary')
  await wait(()=>document.querySelector('dialog [name=name]')?.value==='Grid test','2.x preview')
  await click('dialog form .primary')
  await wait(()=>$('#campaign')?.textContent.includes('Grid test'),'imported chart')
  await act('fleet');await click('.fleetLine [data-do^="deckOpen:"]')
  await act('deckSetup');await click('dialog form .primary');await act('deckTab:systems')
  await wait(()=>$('.shipPanel')?.textContent.includes('Main drive'),'ship components')
  await act('deckTab:crew');await wait(()=>$('.shipPanel')?.textContent.includes('Pilot'),'duty stations')
  await act('deckTab:access');await act('deckAccess');await act('dismiss')
  await act('missions');await act('mission')
  fill('dialog [name=name]','Collect the signal')
  fill('dialog [name=goal]','Prepare the antenna')
  fill('#jrTasks input[type=text]','Point at the relay')
  await click('[data-calendar=deadline]')
  if(!$('.jrCal').textContent.includes('2342'))throw Error('Wrong deadline month')
  await click('.jrCal .current')
  await click('dialog form .primary')
  await wait(()=>$('#jrDetail')?.textContent.includes('Point at the relay'),'new objective')
  await click('#jrDetail .jrTask')
  if(!$('#jrDetail').textContent.includes('Completed'))throw Error('Mission did not complete')
  await act('sessions');await act('sessionEdit')
  if($('dialog[open]'))throw Error('Session opened in a dialog')
  fill('#jrDetail [name=name]','At the relay')
  fill('#jrDetail [name=notes]','Bring spare parts.')
  await click('#jrDetail [data-jr=mode]')
  await wait(()=>$('.jrRead')?.textContent.includes('Bring spare parts.'),'new session')
  await click('#jrDetail [data-jr=dates]')
  if(getComputedStyle($('#jrDates .days')).gridTemplateColumns.split(' ').length!==7)throw Error('Bad session calendar grid')
  await click('#jrDates .days .current')
  await click('#jrDates .btn:not([type=button])')
  await click('#jrDetail [data-jr=add]')
  fill('#jrDetail [name=pageName]','Relay inventory')
  fill('#jrDetail [name=notes]','Seven batteries')
  await click('#jrDetail [data-jr=mode]')
  if(!$('.jrRead').textContent.includes('Seven batteries'))throw Error('Session page not saved')
  await click('#jrDetail [data-do^="beginSession:"]')
  if($('#jrDetail [name=status]').value!=='In progress')throw Error('Session did not start')
  await act('atlas');await find('Sol');await act('enter:Sol')
  const cv=$('#systemView canvas')
  await wait(()=>cv.clientWidth&&cv.width,'system canvas')
  await act('tilt')
  const redraws=[]
  for(const name of ['Jupiter','Saturn']){
   await find(name)
   await act('enter:'+name)
   const rect=cv.getBoundingClientRect()
   for(let i=0;i<16;i++){
    const then=performance.now()
    cv.dispatchEvent(new WheelEvent('wheel',{deltaY:i%2?35:-35,clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2,cancelable:true}))
    redraws.push(performance.now()-then)
   }
  }
  // Very large ellipse and grid coordinates used to flood the canvas.
  const rect=cv.getBoundingClientRect()
  for(let i=0;i<24;i++){
   cv.dispatchEvent(new WheelEvent('wheel',{deltaY:-450,clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2+12,cancelable:true}))
   const ctx=cv.getContext('2d'),colors=ctx.getImageData(0,0,cv.width,1).data
   let orange=0
   for(let x=0;x<colors.length;x+=4)if(colors[x]>180&&colors[x+2]<150&&colors[x+3]>100)orange++
   if(orange>cv.width*.75)throw Error('Saturn zoom flooded the canvas')
  }
  await act('fit')
  await act('measure')
  for(const name of ['Earth','Mars']){
   fill('#measureQuery',name)
   await click('.ruler .matches button')
  }
  if(!$('.ruler').textContent.includes('Light travel'))throw Error('Missing measurement')
  await click('.ruler [aria-label="Close measurement"]')
  await act('calendar');await click('#newDate')
  fill('[name=date]','');await click('#pickEventDate')
  if(!$('#eventCalendar').textContent.includes('2342'))throw Error('Wrong calendar')
  await click('#nowEvent');fill('[name=name]','Navigation briefing')
  await click('dialog form .primary');await act('save')
  await wait(()=>$('#save').disabled,'event commit')
  await act('library');await act('previewPlayer')
  await wait(()=>$('.pv select')?.options.length>0,'player chart')
  const names=[...$('.pv select').options].map(o=>o.textContent)
  if(names.includes('TestLab'))throw Error('Private star appeared')
  await click('.pv .network')
  await click('.pv .bar button:last-child')
  await act('studio');await act('generate')
  await wait(()=>workspace==='editing','sandbox workspace')
  await click('#exitSurvey')
  if(errors.length)throw Error(errors[0])
  const version=navigator.userAgent.match(/Firefox\/[.0-9]+/)?.[0]
  await report({pass:true,version,viewport:[innerWidth,innerHeight],medianWheelMs:redraws.sort((a,b)=>a-b)[16]})
 }catch(e){await report({error:e.message,errors})}
}
const [serve]=server.listeners('request')
server.removeListener('request',serve)
const page=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
let end
const result=new Promise(ok=>end=ok)
server.on('request',async(req,res)=>{
 if(req.url==='/test-driver.js'){
  res.setHeader('Content-Type','text/javascript')
  return res.end('('+check.toString()+')('+JSON.stringify(source)+')')
 }
 if(req.url==='/test-result'){
  let body=''
  for await(const part of req)body+=part
  res.end('done')
  end(JSON.parse(body))
  return
 }
 if(req.url==='/'){
  const write=res.end.bind(res)
  res.end=(s,...args)=>write(String(s)===page?page.replace('</html>','<script type="module" src="/test-driver.js"></script></html>'):s,...args)
 }
 return serve(req,res)
})
const profile=path.join(home,'profile')
fs.mkdirSync(profile)
const prefs={'browser.shell.checkDefaultBrowser':false,'browser.startup.page':0,'browser.startup.homepage':'about:blank',
 'browser.aboutwelcome.enabled':false,'toolkit.telemetry.enabled':false,'datareporting.healthreport.uploadEnabled':false,
 'browser.newtabpage.enabled':false,'browser.newtabpage.activity-stream.feeds.telemetry':false}
fs.writeFileSync(path.join(profile,'user.js'),Object.entries(prefs).map(([k,v])=>'user_pref('+JSON.stringify(k)+', '+JSON.stringify(v)+');').join('\n'))
server.listen(0,'127.0.0.1')
await once(server,'listening')
const child=spawn(process.env.STARMAP_FIREFOX||'firefox',['--headless','--no-remote','--profile',profile,'--width','1920','--height','1080','http://127.0.0.1:'+server.address().port+'/#'+token],{stdio:'ignore',env:{...process.env,HOME:home}})
const timer=setTimeout(()=>end({error:'Firefox test timed out'}),75000)
child.once('error',e=>end({error:e.message}))
child.once('exit',status=>end({error:'Firefox exited '+status}))
try{
 const report=await result
 if(!report.pass)throw Error(JSON.stringify(report))
 console.log('Passed Firefox chart import, ship dashboard, missions, sessions, 3D zoom, ruler, event, calendar, save, preview and Studio',report)
}finally{
 clearTimeout(timer)
 if(child.pid&&child.exitCode==null)child.kill('SIGTERM')
 server.closeAllConnections();server.close()
}
