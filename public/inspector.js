// Keep navigation and readouts visible. Editing actions are scoped to the current record.
const editors=new Set(['editLocation','unmap','reposition','orb','body','location','system','move','gate','pickgate','configure','sector','border','editGate','parallel','port','renameShip','vessel','person','event','mission','sessionEdit','remove'])
function box(name){
 const node=document.createElement('div')
 node.className=name
 return node
}
export function layoutInspector(root=document){
 const block=root.querySelector('.block')
 const title=block.querySelector('h2'),symbol=block.querySelector('.symbol')
 if(symbol)title.prepend(symbol)
 const tools=box('editActions'),facts=box('facts'),nav=box('quickActions')
 for(const node of [...block.children]){
  const action=node.dataset.do?.split(':')[0]
  if(node.matches('.kv'))facts.append(node)
  else if(node.matches('button.btn')&&editors.has(action))tools.append(node)
  else if(node.matches('.btn')&&!['note','port'].includes(action))nav.append(node)
 }
 if(tools.children.length){
  const edit=document.createElement('details')
  edit.className='editMenu'
  const summary=document.createElement('summary')
  summary.textContent='Edit & manage'
  edit.append(summary,tools);title.after(edit)
 }
 if(facts.children.length)title.after(facts)
 if(nav.children.length)title.after(nav)
 // Each uninterrupted run of records can reflow without changing its reading order.
 for(const parent of [block,...block.querySelectorAll('details:not(.editMenu)')]){
  let rows
  for(const item of [...parent.children]){
   if(!item.matches('.obj,.linkRow')){rows=null;continue}
   if(!rows){rows=box('recordGrid');item.before(rows)}
   rows.append(item)
  }
 }
}
