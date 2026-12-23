// Rules shared by the GM client, saved campaign, Obsidian and player projection.
// A legacy mission has one progress counter. A new one has named objectives.
export const missionStates=['Active','Inactive','Completed','Failed','Abandoned']
export const sessionStates=['Planned','In progress','Finished']
export const progressOf=m=>m.objectives
 ?{done:m.objectives.filter(o=>o.done).length,total:m.objectives.length}
 :{done:m.progress,total:4}
export function missionState(m){
 if(m.status==='Inactive'||m.status==='Failed'||m.status==='Abandoned')return m.status
 const {done,total}=progressOf(m)
 return total&&done===total?'Completed':'Active'
}
export function setMissionState(m,state){
 if(state==='Inactive'||m.status==='Inactive'){
  m.share=false
  m.shareObjectives=false
 }
 if(state==='Completed'){
  if(m.objectives)for(const o of m.objectives)o.done=true
  else m.progress=4
 }else if(state==='Active'){
  const {done,total}=progressOf(m)
  if(total&&done===total){
   if(m.objectives)m.objectives.at(-1).done=false
   else m.progress=3
  }
 }
 m.status=state
 return m
}
export function toggleObjective(m,i){
 const item=m.objectives?.[i]
 if(!item)throw Error('This objective has changed. Reopen the mission.')
 item.done=!item.done
 m.status=missionState(m)
}
export function activeMissions(c){
 return (c.missions||[]).filter(m=>missionState(m)==='Active').sort((a,b)=>(a.deadline??Infinity)-(b.deadline??Infinity))
}
export function nextSession(c){
 const sessions=c.sessions||[]
 return sessions.find(s=>s.status==='In progress')||sessions.filter(s=>s.status==='Planned').sort((a,b)=>a.time-b.time)[0]
}
export function journalEvents(c){
 const rows=[]
 for(const m of activeMissions(c))if(m.deadline!=null)rows.push({
  id:m.id,ref:m.id,time:m.deadline,name:'Deadline · '+m.name,detail:m.goal,interrupt:m.interrupt!==false,deadline:true
 })
 for(const s of c.sessions||[]){
  rows.push({id:s.id,ref:s.id,time:s.time,name:'Session · '+s.name,detail:s.status,interrupt:false,session:true})
  if(s.status==='Finished'&&s.ended!=null&&s.ended!==s.time)rows.push({id:s.id,ref:s.id,time:s.ended,name:'Session ended · '+s.name,detail:s.status,interrupt:false,session:true})
 }
 return rows
}
// Only fields explicitly approved for the player log. Linked records, GM notes,
// rewards, consequences and all sessions stay in the private campaign.
export function sharedMissions(c){
 return (c.missions||[]).filter(m=>m.share===true&&missionState(m)!=='Inactive').map(m=>({
  name:m.name,status:missionState(m),...progressOf(m),brief:m.playerBrief||'',
  ...(m.deadline!=null?{deadline:m.deadline}:{}),
  ...(m.shareObjectives===true&&m.objectives?{objectives:m.objectives.map(({text,done})=>({text,done}))}:{})
 }))
}
export const reservedSection=/<!--\s*Starmap (?:3|tasks) (?:start|end)\s*-->/
export function validateJournal(c,check){
 const text=(s,max=20000)=>typeof s==='string'&&s.length<=max
 const instant=t=>Number.isSafeInteger(t)&&Math.abs(t)<=1e9
 const checklist=a=>Array.isArray(a)&&a.length<=250&&a.every(r=>r&&text(r.text,500)&&r.text.trim()&&!/[\r\n]/.test(r.text)&&!reservedSection.test(r.text)&&typeof r.done==='boolean')
 const targets=new Set([c.systems,c.locations,c.groups,c.people,c.fleet,c.events,c.sectors,c.gates].flatMap(rows=>(rows||[]).map(r=>r.id)))
 if(c.ship)targets.add('ship')
 function links(o){
  if(o.links==null)return
  check(Array.isArray(o.links)&&o.links.length<=500&&new Set(o.links).size===o.links.length&&o.links.every(k=>targets.has(k)),'A link in “'+o.name+'” is missing. Remove the link before removing the record.')
 }
 for(const m of c.missions){
  check(text(m.goal,500)&&text(m.detail,20000),'Check the mission objective and briefing.')
  check(m.objectives===undefined?Number.isInteger(m.progress)&&m.progress>=0&&m.progress<=4:
   checklist(m.objectives)&&m.objectives.length>0,'Give each mission at least one objective. Use one line per objective.')
  check(m.status===undefined||missionStates.includes(m.status),'Unknown mission status for '+m.name)
  check(m.deadline==null||instant(m.deadline),'Check the deadline for '+m.name)
  for(const k of ['reward','consequences','playerBrief'])check(m[k]===undefined||text(m[k]),'Check '+k+' on '+m.name)
  for(const k of ['share','shareObjectives','interrupt'])check(m[k]===undefined||typeof m[k]==='boolean','Check '+k+' on '+m.name)
  links(m)
 }
 for(const m of c.missions)targets.add(m.id)
 let current=0
 for(const s of c.sessions||[]){
  check(sessionStates.includes(s.status)&&instant(s.time),'Check the status and campaign date for '+s.name)
  check(s.ended==null||s.status==='Finished'&&instant(s.ended)&&s.ended>=s.time,'A session must finish at or after its start.')
  check(checklist(s.prep)&&text(s.notes,500000)&&text(s.summary),'Check the preparation list, notes and summary for '+s.name)
  check(!reservedSection.test(s.notes),'Leave Starmap section markers outside session notes.')
  if(s.status==='In progress')current++
  links(s)
 }
 check(current<=1,'Finish the current session before starting another.')
 const sessions=new Set((c.sessions||[]).map(s=>s.id))
 for(const note of c.sessionNotes||[]){
  check(sessions.has(note.session),'Keep the session that owns “'+note.name+'”.')
  check(text(note.text,500000),'Check the length of “'+note.name+'”.')
 }
}
