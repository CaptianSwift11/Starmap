import {currentSystem} from './flight.js'
import {aboard,catalogue} from './history.js'
import {modal,dialog} from './ui.js'
import {searchSelect} from './management.js'

export function partyClient({get,api,esc,btn,select,form,change,uuid,notify}){
 let roster,active,last
 const publishedRooms=new Set()
 async function open(){
  const tab=window.open('about:blank','_blank')
  if(tab)tab.opener=null
  try{
   const {code}=await api('partyKey')
   const url='/companion#'+code
   if(tab)tab.location.replace(url)
   else dialog('Player Companion','<a class="btn" href="'+url+'" target="_blank" rel="noopener">Open party dashboard</a>')
  }catch(error){tab?.close();throw error}
 }
 function label(p,c,names){
  const place=key=>names.get(key)?.name||'Unassigned'
  const ship=aboard(c,p.at)
  if(ship)return ship.name+' · '+place(currentSystem(ship,c.now,c))
  if(!p.at)return 'Unplaced'
  const area=[]
  let key=p.at
  while(key&&area.length<12){
   area.push(place(key));key=c.locations.find(l=>l.id===key)?.parent
  }
  return area.join(' · ')
 }
 async function publish(){
  const {published:c,id}=get()
  if(!c||!publishedRooms.has(id)&&!c.people.some(p=>p.partyId))return
  try{
   if(active!==id||!roster){
    roster=await api('partyRoster')
    active=id
   }
   if(get().id!==id||get().published!==c)return
   const names=catalogue(c)
   const positions=c.people.filter(p=>p.partyId).map(p=>[p.partyId,label(p,c,names).slice(0,240)])
   await api('partyPositions',{key:roster.locationKey,positions})
   if(positions.length)publishedRooms.add(id);else publishedRooms.delete(id)
   last=''
  }catch(err){
   roster=null
   if(last!==err.message)notify('Party link · '+err.message)
   last=err.message
  }
 }
 async function panel(){
  const data=await api('partyRoster')
  dialog('Player Companion','<p>'+esc(get().c.name)+' · '+data.members.length+' sheets · '+(data.online?'LAN active':'LAN off')+' · '+data.unread+' gear reports</p>'+
   '<div class="actions">'+btn('partyHost','Open GM dashboard')+btn('partyLinks','Party links')+'</div>'+
   '<p>Use Fleet → Ship dashboard → Sharing to grant ship access after linking a player.</p>'+btn('fleet','Open fleet','ship')+
   '<p>Host a table, invite players, manage sheets and set shop availability in the dashboard. Link characters here to publish their Atlas locations.</p>'+
   '<details><summary>Existing party</summary><p>Copy saved 2.x characters into this campaign as private, disconnected backups. Existing sheets remain unchanged.</p>'+btn('partyLegacy','Copy original characters')+btn('partyPaste','Paste atlas roster')+'</details>')
 }
 async function links(pasted){
  const {c,id}=get(),data=await api('partyRoster')
  if(id!==get().id)return
  if(pasted&&pasted.locationKey!==data.locationKey)throw Error('Use a fresh roster from this campaign’s party dashboard.')
  const members=pasted?pasted.members.map(r=>data.members.find(m=>m.id===r.id)).filter(Boolean):data.members
  const options=[['-','Unlinked'],['+','Create GM-only character'],...c.people.map(p=>[p.id,p.name+' · '+p.role])]
  const missing=c.people.filter(p=>p.partyId&&!members.some(m=>m.id===p.partyId))
  form('Party links',(members.length?'':'<p>Open the GM dashboard and create or invite a character first.</p>')+
   members.map((m,i)=>select(esc(m.name)+' · '+m.id.slice(0,6)+' · '+(m.npc?'NPC':'PC'),'member'+i,options,c.people.find(p=>p.partyId===m.id)?.id||'-')).join('')+
   missing.map(p=>'<label><input type="checkbox" name="unlink'+p.id+'"> Unlink unavailable sheet · '+esc(p.name)+'</label>').join('')+
   '<small>Unlinking keeps both records. Link one map character per sheet. HP and class are copied when creating a new map record.</small>','Save links',v=>{
    change(n=>{
     for(const p of n.people)if(members.some(m=>m.id===p.partyId)||v['unlink'+p.id])delete p.partyId
     for(const [i,m] of members.entries()){
      const key=v['member'+i];if(key==='-')continue
      const type=m.npc?'NPC':'PC'
      let person=n.people.find(p=>p.id===key)
      if(key==='+'){
       person={id:uuid(),name:m.name,at:'',hidden:true,job:m.job||'',role:type,characterType:type,hp:m.hp??1,max:m.max||1}
       n.people.push(person)
      }
      if(!person||person.partyId)throw Error('Choose each character once.')
      person.partyId=m.id
     }
    })
    roster=data;active=id
    publish()
   })
  for(const field of modal.querySelectorAll('select'))searchSelect(field)
 }
 async function command(a){
  if(a==='companion')return panel()
  if(a==='partyHost')return open()
  if(a==='partyLinks')return links()
  if(a==='partyPaste')return form('Paste private roster','<textarea name="roster" required></textarea>','Review links',v=>links(JSON.parse(v.roster)))
  if(a==='partyLegacy'&&confirm('Copy existing backups into this party? Each imported player must reconnect with a replacement invite.')){
   const {count}=await api('partyLegacy')
   notify(count+' sheets copied')
   return panel()
  }
 }
 setInterval(publish,10000)
 return {command,publish}
}
