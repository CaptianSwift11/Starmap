// Make fresh archives in a private temporary folder, without traversing
// campaign directories. Use only explicit paths, even inside source folders.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {offlineStudio} from '../studio.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const output=fs.mkdtempSync(path.join(os.tmpdir(),'starmap-release-'))
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const {version}=JSON.parse(read('package.json'))
assert.match(version,/^\d+\.\d+\.\d+$/)
const demo=JSON.parse(read('example.json'))
assert.equal(demo.name,'The Lantern Route','Use the public demonstration chart')
assert.equal(demo.version,3)
assert.ok(demo.systems.every(s=>!s.hidden))
const players=['Player quick start.md','Starmap System Studio.html','Starmap Player Companion.html']
const files=(dir,items)=>items.trim().split(/\s+/).map(v=>dir+'/'+v)
const gm=[...players,'Start Starmap 3.sh','Install Player Link.sh','README.md','Feature parity.md','Player Companion guide.md',
 'package.json','server.mjs','vault.mjs','vault-links.mjs','vault-journal.mjs','migration.mjs','party.mjs','studio.mjs','example.json',
 ...files('public',`app.js atlas.js borders.js calendar.js cartography.js endpoints.js flight.js hero.jpg history.js index.html inspector.js journal.js journal-ui.js session-ui.js journal.css
  legacy.js management.js measure.js merge.js messages.js model.js orbits.js party-client.js player.js projection.js ruler.js ship.js ship-dashboard.js ship-link.js ship-panel.js ship.css sky.js
  stellar.js style.css survey-engine.js survey-shell.js survey.html system.js table.html table.js traffic.js ui.js workshop.js`),
 ...files('vendor','yaml.cjs yaml-LICENSE.txt'),
 ...files('companion','check-gm.cjs check-pairing.cjs gm.html server.cjs suite.cjs sw.js'),
 ...files('checks','browser.cjs journal.cjs ships.cjs firefox.mjs science-engine.mjs legacy-fixture.mjs package.mjs'),
 ...files('test',`alpha5.test.mjs alpha6.test.mjs atlas.test.mjs core.test.mjs flight.test.mjs journal.test.mjs launcher.test.mjs orbits.test.mjs
  parity.test.mjs science.test.mjs ships.test.mjs vault.test.mjs`)]
assert.equal(read(players[1]),offlineStudio(),'Rebuild with node studio.mjs')
for(const dir of ['public','vendor','test','checks','companion']){
 assert.ok(fs.lstatSync(path.join(root,dir)).isDirectory())
 const items=fs.readdirSync(path.join(root,dir)).map(x=>dir+'/'+x)
 assert.deepEqual(items.sort(),gm.filter(p=>p.startsWith(dir+'/')).sort(),'Review release manifest for '+dir)
}
for(const file of gm){
 const p=path.join(root,file)
 assert.ok(fs.lstatSync(p).isFile()&&!path.relative(fs.realpathSync(root),fs.realpathSync(p)).startsWith('..'),file)
}
for(const file of players){
 const content=read(file)
 assert.ok(content.includes(version),'Missing version · '+file)
 for(const name of [demo.name,demo.ship.name,...demo.people.map(p=>p.name)]){
  assert.ok(!content.includes(name),'Campaign data in '+file)
 }
 assert.doesNotMatch(content,/\/home\/[^/]+\/Documents|starmap-id:|Link\.json|\.working\.json/)
}
function bundle(label,source,prefix,entries){
 const zip=path.join(output,label+' '+version+'.zip')
 const list=entries.map(f=>prefix+f)
 // A new file avoids carrying old entries forward from another build.
 assert.ok(!fs.existsSync(zip))
 execFileSync('zip',['-q','-X','-9',zip,...list],{cwd:source})
 fs.chmodSync(zip,0o600)
 execFileSync('unzip',['-tq',zip])
 const actual=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n')
 assert.deepEqual(actual.sort(),list.sort())
 console.log(path.basename(zip),actual.length,'verified files')
 return createHash('sha256').update(fs.readFileSync(zip)).digest('hex')+'  '+path.basename(zip)+'\n'
}
const base=path.resolve(root)
const lines=bundle('Starmap Public',path.dirname(base),path.basename(base)+'/',gm)+bundle('Starmap Players',base,'',players)
fs.writeFileSync(path.join(output,'SHA256SUMS'),lines,{flag:'wx',mode:0o600})
console.log(output)
