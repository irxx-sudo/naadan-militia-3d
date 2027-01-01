// One bounded measurement in an isolated staging room. No recurring probes.
import { Client } from 'colyseus.js'
import assert from 'node:assert/strict'
const target=process.env.SERVER || 'ws://127.0.0.1:2567'
const start=performance.now()
const room=await new Client(target).create('private',{name:'Staging probe', max:2})
try {
  console.log('Private room connect ms', Math.round(performance.now()-start))
  room.onMessage('lobby',()=>{})
  const samples=[]
  room.onMessage('pong',t=>samples.push(Math.round(performance.now()-t)))
  for(let i=0;i<8;i++){
    room.send('ping',performance.now())
    await new Promise(r=>setTimeout(r,450))
  }
  await new Promise(r=>setTimeout(r,1200))
  console.log('Ping ms', samples)
  assert.equal(samples.length,8)
} finally { await room.leave() }
