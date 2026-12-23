import {playerView} from './player.js'
import {milkyWay} from './sky.js'
const render=playerView(document.getElementById('screen'),milkyWay)
let last=''
async function poll(){
 try{
  const r=await fetch('/table',{headers:{authorization:location.hash.slice(1)}})
  if(!r.ok)throw Error()
  const text=await r.text()
  if(text!==last){render(JSON.parse(text));last=text}
 }catch{last='';render(null)}
 setTimeout(poll,3500)
}
poll()
