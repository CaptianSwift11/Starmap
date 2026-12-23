import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,writeFileSync,renameSync,rmSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {makeVault,openVault,writeVault,vaultNote,vaultExport} from '../vault.mjs'
import {activeMissions,missionState,setMissionState,toggleObjective,progressOf,nextSession} from '../public/journal.js'
import {validate,publicMap,timeline,preview,blank,stamp} from '../public/model.js'
import {setClock,move} from '../public/history.js'
import {edits,chooseEdits,continueDraft,describeEdits,reconcile} from '../public/merge.js'
import {timelineFile} from '../vault-links.mjs'
const read=p=>readFileSync(p,'utf8')
const check=(text,done=false)=>({text,done})
const sample=()=>JSON.parse(read(new URL('../example.json',import.meta.url)))
function campaign(){
 const c=sample()
 c.missions.push({id:'job',name:'The missing tug',status:'Active',goal:'GM goal',detail:'Private briefing',deadline:25,interrupt:true,
  objectives:[check('Send the code',true),check('Take the black box')],links:['p0','s0','ship','e0'],share:false,shareObjectives:false,playerBrief:'Bring her home',reward:'Secret payment',consequences:'A hidden cost'})
 c.sessions=[{id:'first',name:'The auction',time:10,status:'Planned',ended:null,links:['job','p0'],prep:[check('Prepare the map'),check('Brief Kit',true)],notes:'# GM notes\n\nKeep the cargo secret.\n',summary:'Hidden log'}]
 return validate(c)
}
function setup(t,c=campaign()){
 const root=mkdtempSync(join(tmpdir(),'starmap-journal-test-'))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 const id=randomUUID(),record=makeVault(root,id,c),folder=record.vault.folder
 const load=()=>openVault(folder,id)
 const save=state=>writeVault(folder,id,state.record.data,state)
 return {root,folder,load,save,file:key=>join(folder,record.vault.paths[key])}
}

test('the original four-step tracker completes, reopens, and keeps progress on unsuccessful outcomes',()=>{
 const c=sample(),m=c.missions[0]
 m.progress=4
 assert.equal(missionState(m),'Completed')
 assert.ok(!activeMissions(c).includes(m))
 setMissionState(m,'Active')
 assert.deepEqual(progressOf(m),{done:3,total:4})
 for(const st of ['Failed','Abandoned']){
  setMissionState(m,st)
  assert.equal(missionState(m),st)
  assert.equal(m.progress,3)
  assert.ok(!activeMissions(c).includes(m))
 }
 setMissionState(m,'Completed')
 assert.equal(m.progress,4)
})
test('the 3.3 mission field order is stable for existing private draft revisions',t=>{
 const {load,folder}=setup(t,sample())
 const file=join(folder,'Starmap','Index.json')
 const old=JSON.parse(read(file))
 delete old.journal
 writeFileSync(file,JSON.stringify(old))
 const m=load().record.data.missions[0]
 assert.deepEqual(Object.keys(m),['id','name','goal','progress','detail'])
 assert.equal(JSON.stringify(m),JSON.stringify(sample().missions[0]))
})
test('objectives drive counts, outcomes and deadlines without changing unrelated events',()=>{
 const c=campaign(),m=c.missions.at(-1)
 assert.equal(activeMissions(c)[0],m)
 assert.equal(preview(c,60).end,25)
 assert.equal(preview(c,60).remaining,35)
 assert.equal(preview(c,60).events.at(-1).ref,'job')
 m.interrupt=false
 assert.equal(preview(c,40).end,40)
 m.interrupt=true
 toggleObjective(m,1)
 assert.equal(m.status,'Completed')
 assert.equal(timeline(c).some(e=>e.deadline),false)
 assert.equal(preview(c,40).end,40)
 toggleObjective(m,0)
 assert.equal(m.status,'Active')
 setMissionState(m,'Failed');toggleObjective(m,0)
 assert.equal(missionState(m),'Failed')
 setMissionState(m,'Active')
 assert.deepEqual(progressOf(m),{done:1,total:2})
 setMissionState(m,'Completed')
 assert.deepEqual(progressOf(m),{done:2,total:2})
 assert.throws(()=>toggleObjective(m,4),/changed/)
})
test('sessions are ordered, have a single in-progress slot, and add nonblocking start and end entries',()=>{
 const c=campaign(),s=c.sessions[0]
 c.sessions.push({...structuredClone(s),id:'two',time:60,name:'Next'})
 assert.equal(nextSession(c),s)
 c.sessions[1].status='In progress'
 assert.equal(nextSession(c),c.sessions[1])
 s.status='In progress'
 assert.throws(()=>validate(c),/current session/)
 s.status='Finished';s.ended=9
 assert.throws(()=>validate(c),/finish/)
 s.ended=18;validate(c)
 assert.deepEqual(timeline(c).filter(e=>e.session).map(e=>[e.ref,e.time,e.interrupt]),[['first',10,false],['first',18,false],['two',60,false]])
 assert.equal(preview(c,22).end,22)
})
test('a private mission and session never enter the player projection, sharing is field-specific',()=>{
 const c=campaign(),m=c.missions.at(-1)
 assert.deepEqual(publicMap(c).missions,[])
 m.share=true
 const [r]=publicMap(c).missions
 assert.deepEqual(r,{name:m.name,brief:m.playerBrief,done:1,total:2,status:'Active',deadline:25})
 const text=JSON.stringify(publicMap(c))
 for(const secret of [m.detail,m.goal,m.reward,m.consequences,m.objectives[0].text,c.sessions[0].name,c.sessions[0].summary,'Keep the cargo secret'])assert.ok(!text.includes(secret))
 m.shareObjectives=true;m.objectives[0].other='private'
 assert.deepEqual(publicMap(c).missions[0].objectives,[check('Send the code',true),check('Take the black box')])
 m.share=false
 assert.deepEqual(publicMap(c).missions,[])
})
test('public events recognize visible sectors and gates and require every linked object to be public',()=>{
 const c=blank('Far Reach')
 c.systems=['West','East'].map((name,x)=>({id:'st'+x,name,x,y:0,type:'G',hidden:false}))
 c.edges=[['st0','st1']]
 c.gates=[{id:'lane',name:'Tug lane',source:'st0',target:'st1',open:true,direction:'both',wait:10,hidden:false}]
 c.sectors=[{id:'zone',name:'Crown',color:'#ffa071',hidden:false,points:[[0,0],[1,0],[1,1]]}]
 c.events=[['zone'],['lane'],['lane','zone']].map((links,i)=>({id:'evt'+i,name:'Maintenance '+i,time:i,hidden:false,interrupt:false,detail:'private',links}))
 const view=()=>publicMap(c).events.map(e=>e.time)
 validate(c)
 assert.deepEqual(view(),[0,1,2])
 c.gates[0].hidden=true;assert.deepEqual(view(),[0])
 c.gates[0].hidden=false;c.systems[0].hidden=true;assert.deepEqual(view(),[0])
 c.systems[0].hidden=false;c.sectors[0].visible=false;assert.deepEqual(view(),[1])
 c.sectors[0].visible=true;c.sectors[0].hidden=true;assert.deepEqual(view(),[1])
 c.gates[0].sourcePort='portal';c.locations=[{id:'portal',name:'Port',kind:'Gate',hidden:true,parent:'st0'}]
 assert.deepEqual(view(),[])
})
test('reject broken links, malformed journal records, and reserved markup without blocking old campaigns',()=>{
 for(const edit of [
  c=>c.sessions[0].links.push('absent'),
  c=>c.missions.at(-1).links.push('first'),
  c=>c.sessions[0].prep[0].text='two\nlines',
  c=>c.sessions[0].notes='<!-- Starmap tasks end -->',
  c=>c.missions.at(-1).objectives=[],
  c=>c.missions.at(-1).share='yes',
  c=>c.missions.at(-1).deadline=1.5,
  c=>c.sessions[0].id='m0'
 ]){
  const c=campaign()
  edit(c)
  assert.throws(()=>validate(c))
 }
 validate(blank('Empty'));validate(sample())
})

test('partial push rebases just the selected character, preserves old moves and drops trial stops',()=>{
 const base=campaign(),p=base.people[0],other=base.people[1]
 move(p,'s0',-10);move(p,'s3',180)
 const prior=setClock({...base,people:base.people.map(r=>({...r}))},0)
 const local=setClock(structuredClone(prior),100)
 move(local.people[0],'s1',55);move(local.people[0],'s2',100)
 move(local.people[1],'s3',100)
 local.sessions[0].summary='Trial recap'
 const list=edits(prior,local),i=list.findIndex(e=>e.relocation===p.id)
 assert.ok(i>=0)
 const selected=new Set([i])
 const published=chooseEdits(prior,list,selected)
 assert.equal(published.now,0)
 assert.deepEqual(published.people[0].moves.map(m=>[m.time,m.at]),[[-10,'s0'],[0,'s2'],[180,'s3']])
 assert.equal(published.people[0].at,'s2')
 assert.equal(setClock(published,100).people[0].at,'s2')
 assert.equal(setClock(published,180).people[0].at,'s3')
 assert.equal(published.people[1].at,other.at)
 assert.equal(published.sessions[0].summary,'Hidden log')
 const draft=continueDraft(local,published,list,selected)
 assert.equal(draft.sessions[0].summary,'Trial recap')
 assert.equal(draft.now,100)
 assert.equal(edits(published,draft).some(e=>e.relocation===p.id),false)
 assert.deepEqual(local.people[0].moves.map(m=>m.time),[-10,55,100,180])
 const dated=chooseEdits(prior,list,selected,{keepDates:true})
 assert.equal(dated.people[0].at,'s0')
 assert.equal(setClock(dated,60).people[0].at,'s1')
 assert.equal(setClock(dated,100).people[0].at,'s2')
 const full=chooseEdits(prior,list,new Set(list.keys()))
 assert.deepEqual(full,local)
})
test('time review also covers newly created people, crew and a rewind',()=>{
 const base=campaign(),local=setClock(structuredClone(base),90)
 const person={id:'helper',name:'Pilot',role:'Pilot',job:'Exile',at:'',hp:5,max:6}
 move(person,'ship',90,true)
 local.people.push(person)
 const changes=edits(base,local),at=changes.findIndex(e=>e.relocation==='helper')
 assert.ok(at>=0)
 const result=chooseEdits(base,changes,new Set([at]))
 assert.equal(result.people.at(-1).crew,true)
 assert.equal(result.people.at(-1).moves[0].time,0)
 validate(result)
 const earlier=setClock(structuredClone(base),-10)
 move(earlier.people[0],'s0',-10)
 const items=edits(base,earlier)
 const chosen=chooseEdits(base,items,new Set(items.flatMap((e,i)=>e.relocation?[i]:[])))
 assert.equal(chosen.people[0].moves[0].time,0)
})
test('sync review gives named positions, campaign dates, links and objective checks',()=>{
 const c=campaign(),show=describeEdits([c],stamp)
 assert.equal(show({at:'ship',crew:true},'Position'),'Sunward · Crew')
 assert.equal(show({at:'s0'},'Position'),'Arden')
 assert.equal(show(0,'now'),stamp(0))
 assert.equal(show(['p0','ship'],'links'),'Mara Voss, Sunward')
 assert.equal(show([['s0','s1']],'edges'),'Arden ↔ Leto')
 assert.match(show(c.missions.at(-1).objectives,'objectives'),/✓ Send the code/)
 assert.ok(!show(c.missions.at(-1),'record').includes('p0'))
})
test('mission progress, dates and player permissions merge as coherent selections',()=>{
 const base=campaign(),local=structuredClone(base),disk=structuredClone(base)
 toggleObjective(local.missions.at(-1),1)
 local.sessions[0].notes='Notes from the table.'
 disk.missions.at(-1).deadline=60;disk.sessions[0].prep[0].done=true
 const {merged,differences}=reconcile(base,local,disk)
 assert.equal(differences.length,0)
 assert.equal(merged.missions.at(-1).status,'Completed')
 assert.equal(merged.missions.at(-1).deadline,60)
 assert.equal(merged.sessions[0].prep[0].done,true)
 assert.equal(merged.sessions[0].notes,'Notes from the table.')
 disk.missions.at(-1).objectives[0].text='New instructions'
 const changed=reconcile(base,local,disk)
 assert.match(changed.differences[0].label,/Objectives/)
 assert.equal(missionState(changed.merged.missions.at(-1)),'Active')
 assert.equal(missionState(reconcile(base,local,disk,{0:'local'}).merged.missions.at(-1)),'Completed')
 local.missions.at(-1).share=true;local.missions.at(-1).shareObjectives=true;local.missions.at(-1).playerBrief='Shared text'
 const list=edits(base,local)
 const publish=chooseEdits(base,list,new Set(list.flatMap((entry,i)=>entry.field==='Player log'?[i]:[])))
 assert.equal(publicMap(publish).missions[0].objectives[1].done,false)
 assert.equal(publicMap(publish).missions[0].brief,'Shared text')
})

test('Obsidian properties, task lists, reciprocal links, calendar and original mission prose stay editable',t=>{
 const {folder,load,save,file}=setup(t)
 const mp=file('job'),sp=file('first'),legacy=file('m0')
 assert.match(mp,/Missions\/The missing tug\.md$/)
 assert.ok(sp.endsWith("/Sessions/The auction/The auction main note.md"))
 assert.match(read(mp),/starmap-deadline: .*2342-03-17T12:25/)
 assert.match(read(sp),/starmap-links:\n\s+- "\[\[Missions\/The missing tug\]\]"/)
 assert.match(read(file('p0')),/\[\[Missions\/The missing tug\|The missing tug\]\]/)
 assert.ok(read(mp).includes("[[Sessions/The auction/The auction main note|The auction]]"))
 const agenda=join(folder,timelineFile)
 assert.match(read(agenda),/Deadline · The missing tug/)
 assert.match(read(agenda),/Session · The auction/)
 assert.doesNotMatch(read(legacy),/Starmap tasks start/)
 writeFileSync(legacy,read(legacy).replace('starmap-progress: 1','starmap-progress: 4')+'\nLegacy prose.\n')
 writeFileSync(mp,read(mp).replace('starmap-share: false','starmap-share: true').replace('starmap-player-brief: Bring her home','starmap-player-brief: Rescue first').replace('- [ ] Take','- [X] Take')+'\n## Manual section\n\nUse [[Arden]].\n')
 writeFileSync(sp,read(sp).replace('starmap-summary: Hidden log','starmap-summary: Journal recap').replace('- [ ] Prepare','- [x] Prepare').replace('[[Missions/The missing tug]]','[[The missing tug|Contact]]')+'The next clue.\n')
 let state=load(),c=state.record.data
 assert.equal(missionState(c.missions[0]),'Completed')
 assert.equal(c.missions.at(-1).status,'Completed')
 assert.equal(publicMap(c).missions[0].brief,'Rescue first')
 assert.equal(c.sessions[0].prep[0].done,true)
 assert.equal(c.sessions[0].summary,'Journal recap')
 assert.ok(c.sessions[0].links.includes('job'))
 assert.match(c.sessions[0].notes,/The next clue\./)
 assert.equal(state.record.vault.refresh,true)
 save(state)
 assert.equal(load().record.vault.refresh,false)
 assert.match(read(mp),/starmap-status: Completed/)
 assert.doesNotMatch(read(agenda),/Deadline · The missing tug/)
 assert.match(read(legacy),/Legacy prose\./)
 assert.match(read(mp),/Use \[\[Arden\]\]\./)
 writeFileSync(mp,read(mp).replace('starmap-status: Completed','starmap-status: Active'))
 state=load()
 assert.equal(state.record.data.missions.at(-1).objectives[1].done,false)
 save(state)
 assert.match(read(mp),/- \[ \] Take the black box/)
})
test('backup and paused prose edits preserve both journal and legacy notes, notes do not duplicate task blocks',t=>{
 const {load,save,root,file}=setup(t)
 const note=vaultNote(load(),'job')
 assert.doesNotMatch(note.text,/Starmap tasks|Starmap 3/)
 vaultNote(load(),'job',{text:'New prose.\n',revision:note.revision})
 let state=load()
 const c=state.record.data
 c.markdown={job:{path:note.path,text:'Revised prose.\n',original:'New prose.\n'},session:{path:'Session notes.md',text:'General notebook.\n',original:''}}
 toggleObjective(c.missions.at(-1),1)
 c.sessions[0].notes+='\n[[Arden]]\n'
 const backup=vaultExport(state,c)
 const copy=makeVault(root,randomUUID(),backup.data,backup)
 assert.equal(copy.data.sessions[0].notes,c.sessions[0].notes)
 assert.equal(copy.data.missions.at(-1).status,'Completed')
 assert.match(read(join(copy.vault.folder,copy.vault.paths.job)),/Revised prose\./)
 assert.match(read(join(copy.vault.folder,'Session notes.md')),/General notebook/)
 save(state);save(load())
 const text=read(file('job'))
 assert.equal(text.match(/<!-- Starmap tasks start -->/g).length,1)
 assert.equal(text.match(/<!-- Starmap 3 start -->/g).length,1)
 assert.equal(vaultNote(load(),'job').text,'Revised prose.\n')
 assert.match(text,/- \[x\] Take the black box/)
})
test('damaged checklist sections or unknown status never replace valid notes',t=>{
 const {load,file}=setup(t)
 const f=file('job'),original=read(f)
 for(const edit of [
  original.replace('<!-- Starmap tasks end -->',''),
  original.replace('- [ ] Take','Manual text\n- [ ] Take'),
  original.replace('starmap-status: Active','starmap-status: Invalid'),
  original.replace('starmap-deadline: 2342-03-17T12:25','starmap-deadline: 2342-02-30T12:25'),
  original+'\n<!-- Starmap tasks start -->\n'
 ]){
  assert.notEqual(edit,original)
  writeFileSync(f,edit)
  assert.throws(load)
  assert.equal(read(f),edit)
 }
 writeFileSync(f,original)
 assert.equal(load().record.data.missions.at(-1).status,'Active')
})

test('reviews bring a late checklist edit into view and resolve Companion references',()=>{
 const c=campaign(),key='f'.repeat(32)
 c.people[0].partyId=key
 const display=describeEdits([c],stamp)
 const old={status:'Active',objectives:Array.from({length:24},(_,i)=>check('Check bay '+i))}
 const next=structuredClone(old)
 next.objectives[20].done=true
 const rendered=display(next,'Objectives',220,old)
 assert.match(rendered,/1 \/ 24 · ✓ Check bay 20/)
 assert.doesNotMatch(rendered,/Check bay 0/)
 assert.equal(display(key,'partyId'),'Mara Voss')
 assert.equal(display([key],'members'),'Mara Voss')
 assert.doesNotMatch(display([key,'q'.repeat(32)],'editors'),/[fq]{32}/)
 assert.match(display({name:'Pilot',person:'p0'},'posts'),/Mara Voss/)
})

test('inactive missions stay off the clock, player map, and active list until activation',t=>{
 const c=campaign(),m=c.missions.at(-1)
 m.share=m.shareObjectives=true
 setMissionState(m,'Inactive')
 assert.equal(missionState(m),'Inactive')
 assert.equal(m.share,false)
 toggleObjective(m,1)
 assert.equal(missionState(m),'Inactive')
 assert.equal(activeMissions(c).includes(m),false)
 assert.equal(preview(c,40).end,40)
 m.share=true
 assert.deepEqual(publicMap(c).missions,[])
 const {folder,load}=setup(t,c)
 assert.doesNotMatch(read(join(folder,timelineFile)),/The missing tug/)
 assert.equal(missionState(load().record.data.missions.at(-1)),'Inactive')
 setMissionState(m,'Active')
 assert.equal(missionState(m),'Active')
 assert.equal(m.share,false)
 assert.equal(preview(c,40).end,25)
})
test('per-session notebooks keep page order, links and prose through external edits, renaming and restore',t=>{
 const c=campaign(),main=c.sessions[0]
 main.name='Session 1'
 c.sessionNotes=[{id:'notesA',name:'Note A',session:main.id,text:'## Threats\n\n[[Arden]]\n'},{id:'notesB',name:'Note B',session:main.id,text:'Spoilers stay here.'}]
 const {root,folder,load,save,file}=setup(t,c)
 const mainFile=file('first'),a=file('notesA'),b=file('notesB')
 assert.ok(mainFile.endsWith('/Sessions/Session 1/Session 1 main note.md'))
 assert.ok(a.endsWith('/Sessions/Session 1/Note A.md'))
 assert.ok(read(mainFile).includes('[[Sessions/Session 1/Note A|Note A]]'))
 assert.ok(read(a).includes('[[Sessions/Session 1/Session 1 main note]]'))
 assert.equal(load().record.vault.refresh,false)
 assert.deepEqual(load().record.data.sessionNotes,c.sessionNotes)
 assert.ok(!JSON.stringify(publicMap(c)).includes('Spoilers stay here'))
 writeFileSync(a,read(a).replace('## Threats','## Obstacles'))
 writeFileSync(b,read(b).replace('starmap-name: Note B','starmap-name: Debrief\ncustom: leave me alone'))
 writeFileSync(join(folder,'Sessions','Session 1','Note C.md'),'Fresh prose.\n')
 let state=load()
 assert.equal(state.record.data.sessionNotes.length,3)
 assert.match(state.record.data.sessionNotes[0].text,/Obstacles/)
 assert.equal(state.record.data.sessionNotes[2].text,'Fresh prose.\n')
 assert.equal(state.record.vault.refresh,true)
 save(state)
 state=load()
 assert.equal(state.record.vault.refresh,false)
 assert.ok(state.record.vault.paths.notesB.endsWith('Debrief.md'))
 assert.match(read(join(folder,state.record.vault.paths.notesB)),/custom: leave me alone/)
 state.record.data.sessions[0].name='First contact'
 save(state)
 state=load()
 assert.deepEqual(state.record.data.sessionNotes.map(n=>n.name),['Note A','Debrief','Note C'])
 for(const id of ['first',...state.record.data.sessionNotes.map(p=>p.id)]){
  assert.ok(state.record.vault.paths[id].startsWith('Sessions/First contact/'))
  assert.ok(!read(join(folder,state.record.vault.paths[id])).includes('Sessions/Session 1/'))
 }
 assert.match(read(join(folder,state.record.vault.paths.notesB)),/custom: leave me alone/)
 const backup=vaultExport(state,state.record.data)
 const copy=makeVault(root,randomUUID(),backup.data,backup)
 assert.deepEqual(copy.data.sessionNotes,state.record.data.sessionNotes)
 assert.equal(copy.data.sessions[0].notes,main.notes)
 assert.equal(copy.vault.refresh,false)
})
test('a flat 3.4 main note moves once, keeps its ID, comments and prose, and handles a stale save',t=>{
 const {folder,file,load,save}=setup(t),index=join(folder,'Starmap','Index.json')
 const flat='Sessions/The auction.md',original=file('first'),prior=join(folder,flat)
 const raw=read(original).replace('starmap-name:','custom-key: 15\n# GM annotation\nstarmap-name:')
 renameSync(original,prior);rmdirSync(join(folder,'Sessions','The auction'));writeFileSync(prior,raw)
 const old=JSON.parse(read(index))
 old.records.find(o=>o.id==='first').path=flat
 delete old.journal.first.name
 writeFileSync(index,JSON.stringify(old))
 const state=load()
 assert.equal(state.record.vault.journalRefresh,true)
 writeFileSync(prior,raw+'\nA last-minute addition.\n')
 assert.throws(()=>save(state),/changed during save/)
 assert.equal(existsSync(original),false)
 const latest=load(),moved=save(latest)
 assert.deepEqual(moved.data,latest.record.data)
 assert.equal(moved.revision,latest.record.revision)
 assert.equal(existsSync(prior),false)
 assert.match(read(original),/custom-key: 15\n# GM annotation/)
 assert.match(read(original),/A last-minute addition/)
 assert.equal(load().record.vault.refresh,false)
 const stable=read(index)
 save(load())
 assert.equal(read(index),stable)
})
test('duplicate notebook and page titles, including a main filename, never overwrite another file',t=>{
 const c=campaign()
 c.sessions.push({...structuredClone(c.sessions[0]),id:'second',notes:'The other session'})
 c.sessionNotes=['The auction main note','Note A','Note A'].map((name,i)=>({name,id:'page'+i,session:'first',text:'Text '+i}))
 const {file,load,save,folder}=setup(t,c)
 assert.equal(new Set(['first','second','page0','page1','page2'].map(file)).size,5)
 assert.match(read(file('first')),/Keep the cargo secret/)
 assert.match(read(file('second')),/The other session/)
 const privateFile=join(folder,'Sessions','The auction','Agenda.md')
 writeFileSync(privateFile,'---\ntags: [unfinished\n')
 const state=load()
 state.record.data.sessionNotes[1].name='Agenda'
 const saved=save(state)
 assert.equal(read(privateFile),'---\ntags: [unfinished\n')
 assert.match(saved.vault.paths.page1,/Agenda 2.md$/)
 assert.equal(saved.data.sessionNotes[1].text,'Text 1')
})
test('Obsidian can rename and reuse a page filename, then detach a new note without rewriting it',t=>{
 const {folder,load,save}=setup(t)
 const page=join(folder,'Sessions','The auction','Communications.md')
 const original='---\ntags:\n  - gm\n---\nInitial log.\n'
 writeFileSync(page,original)
 const first=save(load()).data.sessionNotes[0]
 const moved=page.replace('Communications.md','Station log.md')
 renameSync(page,moved);writeFileSync(page,'A fresh file.\n')
 const state=load()
 assert.equal(state.record.data.sessionNotes[0].id,first.id)
 assert.equal(state.record.data.sessionNotes[0].name,'Station log')
 assert.equal(state.record.data.sessionNotes[1].name,'Communications')
 assert.notEqual(state.record.data.sessionNotes[1].id,first.id)
 state.record.data.sessionNotes.pop()
 const saved=save(state)
 assert.equal(saved.data.sessionNotes.length,1)
 assert.equal(load().record.vault.refresh,false)
 assert.equal(read(page),'A fresh file.\n')
 assert.match(read(moved),/- gm/)
 assert.match(read(moved),/starmap-name: Station log/)
})
test('selective push and conflict review distinguish equally named notes, and exports use the unsaved title',t=>{
 const c=campaign()
 c.sessions.push({...structuredClone(c.sessions[0]),id:'second',name:'Next session'})
 c.sessionNotes=c.sessions.map((s,i)=>({name:'Private',id:'page'+i,session:s.id,text:'Original'}))
 const {root,load}=setup(t,c)
 const local=structuredClone(c),disk=structuredClone(c)
 local.sessionNotes[0].text='First edit'
 local.sessionNotes[1].text='Second edit'
 disk.sessionNotes[1].text='Obsidian version'
 const changes=edits(c,local)
 assert.deepEqual(changes.map(r=>r.label),['The auction / Private · text','Next session / Private · text'])
 assert.deepEqual(chooseEdits(c,changes,new Set([1])).sessionNotes.map(r=>r.text),['Original','Second edit'])
 const {differences,merged}=reconcile(c,local,disk)
 assert.equal(differences[0].label,'Next session / Private · text')
 assert.deepEqual(merged.sessionNotes.map(r=>r.text),['First edit','Obsidian version'])
 local.sessions[0].name='New title'
 const backup=vaultExport(load(),local)
 const copy=makeVault(root,randomUUID(),backup.data,backup)
 assert.equal(copy.vault.paths.first,'Sessions/New title/New title main note.md')
 assert.equal(copy.vault.paths.page0,'Sessions/New title/Private.md')
 assert.deepEqual(copy.data.sessionNotes,local.sessionNotes)
})
test('negative intervals replay positions without reverse alarms and rearm forward interruptions',()=>{
 const c=campaign()
 move(c.people[0],'s0',18)
 const later=setClock(c,30)
 assert.equal(later.people[0].at,'s0')
 const back=preview(later,-40)
 assert.deepEqual(back,{end:-10,remaining:0,events:[]})
 const earlier=setClock(later,back.end)
 assert.equal(earlier.people[0].at,c.people[0].origin)
 assert.deepEqual(earlier.sessions,c.sessions)
 assert.equal(preview(earlier,40).end,25)
 assert.equal(setClock(earlier,30).people[0].at,'s0')
 for(const delta of [0,-.25,NaN,-1e9-1,Infinity])assert.throws(()=>preview(c,delta),/interval/)
})
