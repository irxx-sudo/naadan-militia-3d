import {test} from 'node:test'
import assert from 'node:assert/strict'
import {probeDevice, normalizePreset, presetList} from '../client/graphics'

test('Simulated capable Apple and desktop, Android, software WebGL, preset migration',()=>{
  assert.deepEqual(presetList,['Recommended','Battery Saver','Low','Balanced','High','Ultra'])
  assert.equal(normalizePreset('Auto'),'Recommended')
  for (const preset of presetList) assert.equal(normalizePreset(preset),preset)
  class Context {
    MAX_TEXTURE_SIZE=1
    renderer='GPU'
    getParameter(key:number){return key===1?8192:this.renderer}
    getExtension(){return null}
  }
  Object.assign(globalThis,{innerWidth:844,innerHeight:390,window:{devicePixelRatio:2},matchMedia:()=>({matches:false}),WebGL2RenderingContext:Context})
  const gl=new Context()
  for (const [platform,ua,n] of [['iPhone','iPhone',5],['MacIntel','iPad',5],['MacIntel','Macintosh',0],['Win32','Windows',0],['Linux','Android',5]]) {
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{platform,userAgent:ua,maxTouchPoints:n,hardwareConcurrency:8,deviceMemory:8}})
    assert.equal(probeDevice(gl as any).firstLaunchPreset,ua==='Android'?'Recommended':'High')
    gl.renderer='SwiftShader'
    assert.equal(probeDevice(gl as any).firstLaunchPreset,'Recommended')
    gl.renderer='GPU'
  }
})
