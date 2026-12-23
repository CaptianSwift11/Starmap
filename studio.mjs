import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const load=name=>fs.readFileSync(new URL('./public/'+name,import.meta.url),'utf8')
export function offlineStudio(){
 return load('survey.html').replace(/<script src="(survey-(?:engine|shell)\.js)"><\/script>/g,(_,name)=>'<script>'+load(name).replace(/<\/script>/gi,'<\\/script>')+'</script>')
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1])){
 const html=offlineStudio()
 if(html.includes('<script src=')||!html.includes('function generator('))throw Error('Incomplete offline build.')
 const output=new URL('./Starmap System Studio.html',import.meta.url)
 fs.writeFileSync(output,html)
 console.log('Built '+fileURLToPath(output))
}
