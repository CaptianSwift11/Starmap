const $=id=>document.getElementById(id),aside=document.querySelector('aside'),modal=$('dialog')
const icons={
book:'M12 6v15M3 4h5q4 0 4 3 0-3 4-3h5v15h-5q-4 0-4 2 0-2-4-2H3z',home:'M3 3h7v7H3z M14 3h7v11h-7z M3 14h7v7H3z M14 18h7v3h-7z',
atlas:'M9 3l6 3 6-3v15l-6 3-6-3-6 3V6z M9 3v15m6-12v15',
clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
people:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4q7 3 0 7m2 4q4 1 4 6',
ship:'M12 2l9 19-9-5-9 5z M12 10v6',target:'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l9-9m-4 0h4v4',
search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6',next:'M9 5l7 7-7 7',
focus:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M12 2v5m0 10v5M2 12h5m10 0h5',
note:'M4 3h16v14l-4 4H4z M8 8h8M8 12h6m2 9v-5h4',fast:'M2 5l10 7-10 7z M12 5l10 7-10 7z',
layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
panel:'M3 4h18v16H3z M14 4v16',plus:'M4 12h16M12 4v16',minus:'M4 12h16',close:'M5 5l14 14M19 5L5 19',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3v.1',flag:'M5 22V3c5-5 9 5 15 0v10c-6 5-10-5-15 0'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
$('nav').innerHTML=[['home','Dashboard'],['atlas','Atlas'],['people','Party','party'],['ship','Fleet','fleet'],['clock','Timeline','events'],['flag','Missions','missions'],['book','Sessions','sessions'],['note','Notes','notes'],['target','Generator','studio'],['layers','Campaigns','library'],['help','Help','about']].map(([i,n,a])=>(i==='target'?'<hr>':'')+'<button '+(i==='help'?'class="desktop" style="margin-top:auto"':'')+' data-do="'+(a||i)+'">@'+i+' '+n+'</button>').join('')
$('nav').insertAdjacentHTML('beforeend','<button class="moreNav" data-do="more">@layers More</button>')
for(let el of document.querySelectorAll('button,h3,.tag,#search'))el.innerHTML=el.innerHTML.replace(/@(\w+)/g,(_,k)=>icon(k))
function portrait(i){
i=i%4;const [bg,skin,hair]=colors[i]
return '<div class="portrait"><svg viewBox="0 0 44 48"><rect width="44" height="48" fill="'+bg+'"/><circle cx="22" cy="22" r="19" fill="#ffffff18"/><path fill="'+hair+'" d="'+['M8 35Q3 5 20 5Q38 3 36 36Z','M9 21Q5 4 22 4T34 22Z','M8 25Q3 3 25 4Q41 4 34 26Z','M7 26Q-1 9 10 7Q18 -3 27 4Q45 3 36 27Z'][i]+'"/><path fill="'+skin+'" d="M17 27v9H12L22 44L32 36H27V27Z M11 15L20 9L33 15L31 26L25 33H20L13 28Z"/><path fill="#301b1744" d="M22 11L33 15L31 26L25 33H22L21 27L25 26Z"/><path fill="'+hair+'" d="'+['M9 23L10 10L22 7L31 10L16 15Z','M11 21L18 28L26 29L32 21L29 31L25 34H19L13 28Z','M10 11L27 6L33 14L30 19L26 13L10 20Z','M10 10L27 7L34 19L25 13L10 18Z'][i]+'"/><path stroke="#33231b" d="M14 20h5m6 0h5M20 28h5"/><path fill="#252523" d="M0 48L3 40L16 34L22 40L28 34L41 40L44 48Z"/><path stroke="#e5d5bb" d="M9 37l8 10m18-10l-8 10"/><path stroke="#f89c56" d="M31 44h6"/></svg></div>'}
const colors=[["#997354","#e2ae87","#4e3224"],["#697362","#925436","#241d1b"],["#716655","#ecb989","#262320"],["#966251","#965638","#261f1c"]]
function dialog(title,html){
 modal.innerHTML='<div class="spread"><h2>'+title+'</h2><button title="Close" data-do="dismiss">'+icon('close')+'</button></div>'+html
 // Give editors a page of their own. One-step choices and confirmations stay compact.
 const form=modal.querySelector('form')
 const editor=!!modal.querySelector('#month,.timeTools,.jrEdit,.jrResolve,.changeList,form textarea,form [name=name],form.course')||form?.querySelectorAll('input,select').length>=4
 modal.classList.toggle('editPage',editor)
 if(editor&&form&&form.querySelectorAll(':scope > label').length>=4)form.classList.add('editorGrid')
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
export {$,aside,modal,icon,portrait,dialog}
