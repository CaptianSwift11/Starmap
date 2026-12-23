import {epoch,iso,stamp,timeline} from './model.js'
import {$,dialog} from './ui.js'

export function calendar(c,{schedule,jump,open,run}){
 let chosen=c.now,cursor=new Date(epoch+chosen*60000)
 const date=()=>new Date(epoch+chosen*60000)
 dialog('Campaign calendar','<div id="month"></div>')
 const panel=$('month')
 const nextEntry=timeline(c,null,c.now+1).find(e=>e.time>c.now&&e.time<=1e9)
 function draw(){
  const y=cursor.getUTCFullYear(),m=cursor.getUTCMonth()
  const start=(Date.UTC(y,m,1)-epoch)/60000
  const end=(Date.UTC(y,m+1,1)-epoch)/60000
  const rows=timeline(c,y).filter(e=>e.time>=start&&e.time<end)
  const caption=cursor.toLocaleString('en',{month:'long',year:'numeric',timeZone:'UTC'})
  if(!panel.children.length)panel.innerHTML='<div class="spread monthHead"><button title="Previous year">«</button><button title="Previous month">‹</button><b></b><button title="Next month">›</button><button title="Next year">»</button></div><div class="days"></div><div class="spread calendarTime"><button id="today">Today</button><input aria-label="Selected date and time" type="datetime-local" id="chosen"><button class="btn" id="jump">Go to</button></div><div id="clockSteps" role="group" aria-label="Adjust campaign time"></div><div class="actions"><button class="btn" id="newDate">+ Event or holiday</button><button class="btn" id="playDate">▶ Run clock</button></div><h3>This month</h3><div class="agenda"></div>'
  panel.querySelector('b').textContent=caption
  panel.querySelectorAll('.monthHead button').forEach((el,i)=>el.onclick=()=>{
   const next=new Date(Date.UTC(y,m+[-12,-1,1,12][i],1))
   if(next.getTime()<epoch-1e9*60000-31*86400000||next.getTime()>epoch+1e9*60000)return
   cursor=next
   chosen=Math.min(1e9,Math.max(-1e9,(next.getTime()-epoch)/60000+date().getUTCHours()*60+date().getUTCMinutes()))
   draw()
  })
  const grid=panel.querySelector('.days')
  grid.innerHTML='Su Mo Tu We Th Fr Sa'.split(' ').map(d=>'<small>'+d+'</small>').join('')+
   '<span></span>'.repeat(new Date(Date.UTC(y,m,1)).getUTCDay())
  for(let day=start;day<end;day+=1440){
   const el=document.createElement('button'),events=rows.filter(e=>e.time>=day&&e.time<day+1440)
   el.textContent=1+(day-start)/1440
   el.disabled=day+1440<=-1e9||day>1e9
   el.title=events.map(e=>e.name).join(' · ')
   el.classList.toggle('marked',!!events.length)
   el.classList.toggle('current',day<=c.now&&c.now<day+1440)
   el.classList.toggle('chosen',day<=chosen&&chosen<day+1440)
   el.onclick=()=>{chosen=Math.min(1e9,Math.max(-1e9,day+date().getUTCHours()*60+date().getUTCMinutes()));draw()}
   grid.append(el)
  }
  const choose=t=>{chosen=t;cursor=date();draw()}
  $('today').onclick=()=>choose(c.now)
  $('today').title=stamp(c.now)
  const field=$('chosen')
  field.min=iso(-1e9);field.max=iso(1e9);if(document.activeElement!==field)field.value=iso(chosen)
  field.oninput=()=>{
   const time=(Date.parse(field.value+'Z')-epoch)/60000
   if(Number.isSafeInteger(time)&&time>=-1e9&&time<=1e9){
    chosen=time;cursor=date()
    // Keep the native field focused during keyboard entry.
    draw()
   }
  }
  field.onchange=()=>{field.value=iso(chosen)}
  // Relative steps always start at campaign time, even when browsing another month.
  const steps=$('clockSteps')
  if(!steps.children.length){
   const step=(label,title,target)=>{
    const btn=document.createElement('button')
    btn.type='button';btn.className='btn';btn.textContent=label;btn.title=title;btn.setAttribute('aria-label',title)
    if(target==null||Math.abs(target)>1e9)btn.disabled=true
    else btn.onclick=()=>jump(target)
    steps.append(btn)
   }
   step('−1d','Go back one day',c.now-1440)
   step('−1h','Go back one hour',c.now-60)
   step('+1h','Advance one hour',c.now+60)
   step('+1d','Advance one day',c.now+1440)
   step('Next',nextEntry?'Next entry · '+stamp(nextEntry.time)+' · '+nextEntry.name:'No upcoming entries',nextEntry?.time)
   const more=document.createElement('button')
   more.className='btn';more.type='button';more.textContent='More…';more.dataset.do='time'
   more.title='Custom interval and time controls'
   steps.append(more)
  }
  $('newDate').onclick=()=>schedule(chosen)
  $('playDate').onclick=run
  $('jump').onclick=()=>jump(chosen)
  const agenda=panel.querySelector('.agenda')
  agenda.replaceChildren()
  if(!rows.length)agenda.textContent='No events this month.'
  for(const e of rows){
   const item=document.createElement('div'),when=document.createElement('button'),btn=document.createElement('button')
   when.textContent=stamp(e.time);when.title='Select this date and time'
   when.onclick=()=>{choose(e.time);field.focus()}
   btn.textContent=(e.category&&e.category!=='Event'?e.category+' · ':'')+e.name+(e.annual?' ↻':'')
   btn.onclick=()=>open(e)
   item.append(when,btn);agenda.append(item)
  }
 }
 draw()
}

export function dateGrid(panel,field,c){
 const selected=field.value?Date.parse(field.value+'Z'):epoch+c.now*60000
 const date=new Date(Number.isFinite(selected)?selected:epoch+c.now*60000)
 panel.classList.add('datePicker')
 const draw=()=>{
  const y=date.getUTCFullYear(),m=date.getUTCMonth()
  panel.innerHTML='<div class="spread monthHead"><button type="button">«</button><button type="button">‹</button><b></b><button type="button">›</button><button type="button">»</button></div><div class="days"></div>'
  panel.querySelector('b').textContent=date.toLocaleString('en',{year:'numeric',month:'long',timeZone:'UTC'})
  panel.querySelectorAll('.monthHead button').forEach((el,i)=>{
   el.setAttribute('aria-label',['Previous year','Previous month','Next month','Next year'][i])
   el.onclick=()=>{
    const target=new Date(Date.UTC(y,m+[-12,-1,1,12][i],1))
    if(target.getTime()<epoch-1e9*60000-31*86400000||target.getTime()>epoch+1e9*60000)return
    date.setUTCDate(1);date.setUTCMonth(m+[-12,-1,1,12][i]);draw()
   }
  })
  const grid=panel.querySelector('.days')
  grid.innerHTML='Su Mo Tu We Th Fr Sa'.split(' ').map(d=>'<small>'+d+'</small>').join('')+'<span></span>'.repeat(new Date(Date.UTC(y,m,1)).getUTCDay())
  const events=timeline(c,y)
  for(let i=1;i<=new Date(Date.UTC(y,m+1,0)).getUTCDate();i++){
   const el=document.createElement('button'),day=(Date.UTC(y,m,i)-epoch)/60000
   el.type='button';el.textContent=i
   el.classList.toggle('current',day<=c.now&&c.now<day+1440)
   const onDay=events.filter(e=>e.time>=day&&e.time<day+1440)
   el.classList.toggle('chosen',selected>=epoch+day*60000&&selected<epoch+(day+1440)*60000)
   el.disabled=day+1440<=-1e9||day>1e9
   el.title=onDay.map(e=>e.name).join(' · ')
   el.classList.toggle('marked',!!onDay.length)
   el.onclick=()=>{
    field.value=iso(Math.max(-1e9,Math.min(1e9,day+date.getUTCHours()*60+date.getUTCMinutes())))
    panel.hidden=true;field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}))
   }
   grid.append(el)
  }
 }
 draw()
}
