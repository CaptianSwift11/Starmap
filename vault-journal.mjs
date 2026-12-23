// Keep checklists in actual Markdown so Obsidian's checkboxes remain usable.
// The generated links and the editable task list are separate from free prose.
import {missionState, missionStates, reservedSection, setMissionState} from './public/journal.js'

const derived=/^<!-- Starmap 3 start -->[\s\S]*?<!-- Starmap 3 end -->\r?\n?/
const tasks=/^<!-- Starmap tasks start -->\r?\n([\s\S]*?)^<!-- Starmap tasks end -->[ \t]*\r?\n?/m
const marker=/<!-- Starmap tasks (?:start|end) -->/
export function editableText(body,kind){
 const plain=body.replace(derived,'')
 return kind==='missions'||kind==='sessions'?plain.replace(tasks,''):plain
}
export function replaceText(row,text){
 const header=row?.body.match(derived)?.[0]||''
 const checklist=['missions','sessions'].includes(row?.kind)?row.body.match(tasks)?.[0]||'':''
 if(['missions','sessions'].includes(row?.kind)&&reservedSection.test(text))throw Error('Leave Starmap section markers outside the editable prose in '+row.path)
 return (row?.head||'')+header+checklist+text
}
export function writeChecklist(kind,value,body){
 const items=kind==='sessions'?value.prep:value.objectives
 if(!items)return body
 const title=kind==='sessions'?'Preparation':'Objectives'
 const section=['<!-- Starmap tasks start -->','### '+title,'',
  ...items.map(row=>'- ['+(row.done?'x':' ')+'] '+row.text),
  '','<!-- Starmap tasks end -->',''].join('\n')
 const rest=kind==='sessions'?value.notes:body.replace(tasks,'')
 if(marker.test(rest))throw Error('Check the Starmap task markers in '+value.name)
 return section+rest
}
export function readChecklist(row,value,prior){
 const {kind,path,body}=row
 if(kind==='missions'&&value.status!==undefined&&!missionStates.includes(value.status))throw Error('Check starmap-status in '+path)
 // An old sharing flag cannot publish a secret mission as a side effect
 // of activating it from Obsidian. Share deliberately after activation.
 if(kind==='missions'&&(value.status==='Inactive'||prior?.status==='Inactive')){
  if(value.share)value.share=false
  if(value.shareObjectives)value.shareObjectives=false
 }
 const match=body.match(tasks)
 if(!match){
  if(kind==='sessions'||prior?.tasks||marker.test(body)||value.progress===undefined)
   throw Error('Restore the Starmap task section in '+path)
  if(value.status!==undefined&&prior&&prior.status!==value.status)setMissionState(value,value.status)
  else if(value.status!==undefined)value.status=missionState(value)
  return
 }
 if(marker.test(body.replace(tasks,'')))throw Error('Duplicate task section in '+path)
 const list=[]
 for(const line of match[1].split(/\r?\n/)){
  if(!line.trim()||/^###\s+(?:Preparation|Objectives)\s*$/.test(line))continue
  const item=line.match(/^\s*[-*+] \[([ xX])\]\s+(.+?)\s*$/)
  if(!item)throw Error('Use Markdown checkboxes inside the task section of '+path+'. Keep prose below it.')
  list.push({text:item[2],done:item[1]!==' '})
 }
 if(kind==='sessions'){
  value.prep=list
  value.notes=editableText(body,kind)
 }else{
  delete value.progress
  value.objectives=list
  // A deliberate status edit in Properties takes priority over the last
  // stored checkbox state. Otherwise the checkboxes drive completion.
  if(value.status!==undefined&&prior&&prior.status!==value.status)setMissionState(value,value.status)
  else if(value.status!==undefined)value.status=missionState(value)
 }
}
