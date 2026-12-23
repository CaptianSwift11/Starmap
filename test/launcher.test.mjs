import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

test('busy port, duplicate launch and stale launcher state',{timeout:15000},async t=>{
 const blocker=http.createServer((req,res)=>res.end('busy'))
 blocker.listen(0,'127.0.0.1')
 await once(blocker,'listening')
 t.after(()=>blocker.close())
 const home=mkdtempSync(join(tmpdir(),'starmap-launch-'))
 const env={...process.env,HOME:home,PORT:String(blocker.address().port),STARMAP_HOME:join(home,'campaigns')}
 function start(){
  const child=spawn(process.execPath,[fileURLToPath(new URL('../server.mjs',import.meta.url))],{env})
  t.after(()=>{if(child.exitCode===null&&!child.killed)child.kill()})
  return new Promise((resolve,reject)=>{
   let output=''
   child.stderr.pipe(process.stderr,{end:false})
   child.on('error',reject)
   child.stdout.on('data',chunk=>{
    output+=chunk
    const match=output.match(/http:\/\/127\.0\.0\.1:(\d+)\/#([a-f0-9-]{36})/)
    if(match)resolve({child,port:Number(match[1]),token:match[2],reused:output.includes('Reopening')})
   })
   child.on('exit',()=>reject(Error('No launch URL')))
  })
 }
 const first=await start()
 assert.notEqual(first.port,blocker.address().port)
 const second=await start()
 assert(second.reused&&first.port===second.port&&first.token===second.token)
 first.child.kill()
 await once(first.child,'exit')
 blocker.close()
 await once(blocker,'close')
 const third=await start()
 assert(!third.reused&&third.port===Number(env.PORT))
})
