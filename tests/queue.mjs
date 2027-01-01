import { chromium } from 'playwright-core'
import { openGame } from './open.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const action=(page,a)=>page.locator('[data-act="'+a+'"]').first().click()
const pages=[]
try{
 for(let i=0;i<2;i++){
   const p=await browser.newPage({viewport:{width:960,height:540}})
   p.on('dialog',d=>d.accept())
   p.setDefaultTimeout(18000)
   await openGame(p,false)
   await action(p,'skipWelcome')
   pages.push(p)
 }
 const [a,b]=pages
 await action(a,'rooms')
 await action(a,'create')
 await action(a,'search')
 await action(a,'cancelSearch')
 await action(a,'search')
 await a.waitForSelector('[data-act=cancelSearch]')
 await action(b,'quick')
 for(const p of pages)await p.waitForSelector('#hud:visible')
 assert.equal(await a.evaluate(()=>check().room.code),await b.evaluate(()=>check().room.code))
 assert.equal(await b.evaluate(()=>check().s.players.length),2)
 console.log('Production browser host opt-in, cancel, search again, quick match challenger and automatic start passed')
}finally{await browser.close()}
