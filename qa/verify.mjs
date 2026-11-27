import assert from 'node:assert/strict'
import { mkdir, writeFile, rename } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW_MODULE || 'playwright')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = resolve(root, 'qa/evidence')
const base = process.env.TIDEHAVEN_URL || 'http://127.0.0.1:4174/build/'
const mode = process.argv[2] || 'tour'
assert(['tour','bag','cycles'].includes(mode))
await mkdir(out,{recursive:true})
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
  headless:true, args:['--use-angle=metal','--autoplay-policy=no-user-gesture-required']
})
const notes = {mode, browser:browser.version(), viewport:{width:1440,height:900}, samples:[], errors:[], warnings:[], httpFailures:[], external:[]}
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms))
const write = (name,data)=>writeFile(resolve(out,name),JSON.stringify(data,null,2)+'\n')
const oldKey = 'blue-hour.snorkel.v1', newKey = 'tidehaven.t00.snorkel.v1'
const sentinel = '{"sentinel":"existing profile must survive"}'
try {
 const ctx = await browser.newContext({viewport:notes.viewport, ...(mode==='tour'?{recordVideo:{dir:out,size:notes.viewport}}:{})})
 const page = await ctx.newPage()
 const cdp = await ctx.newCDPSession(page)
 await cdp.send('Performance.enable')
 let injectingFailure=false
 page.on('pageerror', e=>notes.errors.push(String(e)))
 page.on('response', r=>{if(r.status()>=400&&!injectingFailure)notes.httpFailures.push([r.status(),r.url()])})
 const requests = new Set()
 page.on('request', r=>{const u=r.url();if(/^https?:/.test(u)){requests.add(u);if(new URL(u).origin!==new URL(base).origin)notes.external.push(u)}})
 page.on('console', m=>{if(['error','warning'].includes(m.type())&&notes.warnings.length<25) notes.warnings.push(m.text().slice(0,180))})
 const frame = () => page.frames().find(f=>/\/(home|dive)\/index.html/.test(f.url()))
 const ready = async scene => {
   await page.waitForFunction(s=>document.body.dataset.scene===s && document.body.dataset.phase==='ready',scene,{timeout:100000})
   const f=frame()
   assert(f)
   const sample = await f.evaluate(scene=>{
     const canvas=document.querySelector('canvas'), gl=canvas.getContext('webgl2')||canvas.getContext('webgl'), ext=gl.getExtension('WEBGL_debug_renderer_info')
     const result={scene,frames:scene==='home'?cabin.frames:+document.body.dataset.frame, gl:gl.getParameter(gl.VERSION),
       gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null, cssPixels:[innerWidth,innerHeight],buffer:[canvas.width,canvas.height],
       calls:scene==='home'?cabin.stats().calls:+document.body.dataset.calls}
     if(scene==='dive')Object.assign(result,{position:document.body.dataset.position,tiles:+document.body.dataset.oceanTiles,schoolFish:+document.body.dataset.schoolFish,waterOffset:+document.body.dataset.waterOffset})
     return result
   }, scene)
   assert(sample.frames>0 && sample.calls>0)
   assert.equal(await page.locator('iframe').count(),1)
   return sample
 }
 const go = async scene => {
   const start=Date.now()
   await page.locator('#travel').click()
   const sample=await ready(scene)
   sample.switchMs=Date.now()-start
   return sample
 }
 const shot = name=>page.screenshot({path:resolve(out,name+'.jpg'),type:'jpeg',quality:93})
 const firstStart=Date.now()
 await page.goto(base)
 const first=await ready('home')
 first.loadMs=Date.now()-firstStart
 notes.samples.push(first)
 assert(![...requests].some(u=>u.includes('/dive/')))
 await page.evaluate(([k,v])=>localStorage.setItem(k,v),[oldKey,sentinel])
 if(mode==='tour'){
   await sleep(1300)
   await shot('01-storm')
   await frame().locator('#fair').click()
   await frame().waitForFunction(()=>cabin.weatherValue<.01)
   await sleep(400)
   await shot('02-sun')
   await frame().locator('canvas').focus()
   await page.keyboard.down('KeyA');await sleep(380);await page.keyboard.up('KeyA')
   const homeAnchor=await frame().evaluate(()=>({p:cabin.position,r:cabin.rotation.slice(0,3)}))
   await sleep(450)
   notes.samples.push(await go('dive'))
   await sleep(850)
   await shot('03-waterline')
   const f=frame()
   await f.locator('canvas').click({position:{x:720,y:450}})
   await page.keyboard.down('q');await page.keyboard.down('w');await sleep(5500);await page.keyboard.up('q');await page.keyboard.up('w')
   await sleep(850)
   const saved=await f.evaluate(()=>({...document.body.dataset}))
   assert(+saved.waterOffset < -.52, 'Real input should dive below water')
   notes.underwater = {position:saved.position,waterOffset:saved.waterOffset, frames:saved.frame,schoolFish:saved.schoolFish,sound:await f.locator('#sound').getAttribute('data-state')}
   await shot('04-reef')
   notes.samples.push(await go('home'))
   const restored=await frame().evaluate(()=>({p:cabin.position,r:cabin.rotation.slice(0,3),weather:cabin.weatherValue}))
   assert.equal(restored.weather,0)
   assert.deepEqual(restored.p,homeAnchor.p)
   assert(restored.r.every((n,i)=>Math.abs(n-homeAnchor.r[i])<1e-5))
   const profile = await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),newKey)
   assert(profile?.position?.pos?.length===3)
   notes.returned = {homeAnchor,restored,diveSavePosition:profile.position}
   await frame().locator('#storm').click()
   await frame().waitForFunction(()=>cabin.weatherValue>.98)
   await sleep(800)
 }else if(mode==='bag'){
   // Start one slot from full, then capture the final animal through the original dive controls.
   await page.evaluate(key=>{
     const bag=['c2','c3','c5','s1','s2','s3','s4','s5','s6']
     const depleted=Object.fromEntries(bag.map(id=>[id,Date.now()+600000]))
     localStorage.setItem(key,JSON.stringify({version:3,task:'mixed',assigned:true,guideSeen:false,
       catches:{mixed:[],trail:[],single:[]},totals:{crab:3,scallop:6},score:210,tasks:0,bag,depleted,divePoints:120}))
   },newKey)
   // Keep a test-only handle to the real audio context to observe its state after the iframe is removed.
   await ctx.addInitScript(()=>{
     if (!location.pathname.includes('/dive/')) return
     const Native=window.AudioContext
     window.AudioContext=class extends Native {
       constructor(...args){super(...args);parent.testReefAudio=this}
     }
   })
   await go('dive')
   await frame().locator('#swim-guide').click()
   const profile=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),newKey)
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).bag.length===10,newKey,{timeout:20000})
   const filled=await profile()
   assert.equal(await frame().locator('#bag-rise-hint').isVisible(),true)
   await page.waitForFunction(()=>window.testReefAudio?.state==='running')
   await go('home')
   notes.audioAfterExit=await page.evaluate(()=>window.testReefAudio.state)
   assert.equal(notes.audioAfterExit,'closed')
   await go('dive')
   assert.equal(await frame().locator('#bag-count').textContent(),'口袋 10/10')
   assert.deepEqual((await profile()).bag,filled.bag)
   await frame().locator('canvas').focus()
   await page.keyboard.down('e')
   try{await frame().locator('#dive-summary').waitFor({timeout:15000})}finally{await page.keyboard.up('e')}
   const surfaced=await profile()
   assert.equal(surfaced.bag.length,0)
   assert.equal(surfaced.score,filled.score)
   assert.deepEqual(surfaced.catches,filled.catches)
   notes.bag={initialSize:9,filled:filled.bag.length,restored:10,afterSurface:surfaced.bag.length,
     earnedScore:filled.score-210,scoreAfterCatch:filled.score,scoreAfterSurface:surfaced.score,
     summary:await frame().locator('#dive-summary').textContent()}
   await shot('05-surface')
 }else if(mode==='cycles'){
   const frameCounts = async (f,scene) => f.evaluate(async scene => {
     const value = () => scene==='home' ? cabin.frames : +document.body.dataset.frame
     const begin=performance.now(), frames=value()
     await new Promise(r=>setTimeout(r,850))
     return {frames:value()-frames,ms:Math.round(performance.now()-begin)}
   },scene)
   for(let i=1;i<=10;i++){
     for(const scene of ['dive','home']){
       const sample=await go(scene)
       sample.cycle=i
       sample.frameSample=await frameCounts(frame(),scene)
       assert(sample.frameSample.frames>0)
       const m = (await cdp.send('Performance.getMetrics')).metrics
       for(const k of ['JSHeapUsedSize','Documents','Nodes','Frames'])sample[k]=m.find(e=>e.name===k)?.value
       await cdp.send('HeapProfiler.collectGarbage')
       const after=(await cdp.send('Performance.getMetrics')).metrics
       sample.postGCHeapBytes=after.find(m=>m.name==='JSHeapUsedSize').value
       sample.postGCDOM=await cdp.send('Memory.getDOMCounters')
       notes.samples.push(sample)
     }
     await write('cycles-in-progress.json',notes)
     console.log('Completed round trip '+i)
   }
   // An interrupted script request must allow retry and returning to the last working scene.
   for(const recovery of ['return','retry']){
     injectingFailure=true
     await page.route('**/dive/reef.js',r=>r.abort())
     await page.locator('#travel').click()
     await page.waitForFunction(()=>document.body.dataset.phase==='error',null,{timeout:14000})
     await page.unroute('**/dive/reef.js')
     await page.locator('#'+recovery).click()
     await ready(recovery==='return'?'home':'dive')
     injectingFailure=false
   }
   // Cancel pending loading, including repeated returns before the new frame draws.
   await go('home')
   await page.route('**/dive/reef.js',async r=>{await sleep(1500);await r.continue().catch(()=>{})})
   await page.locator('#travel').click()
   await page.locator('#return').click()
   await ready('home')
   await page.unroute('**/dive/reef.js')
   notes.recovery=['cancel pending scene','missing script → previous scene','missing script → retry']
 }
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),oldKey),sentinel)
 assert.deepEqual(notes.errors,[])
 assert.deepEqual(notes.external,[])
 assert.deepEqual(notes.httpFailures.filter(r=>!r[1].endsWith('/favicon.ico')),[])
 notes.legacyUntouched=true
 const video=page.video()
 await ctx.close()
 if(video)await rename(await video.path(),resolve(out,'round-trip.webm'))
 notes.pass=true
 await write(mode+'.json',notes)
 console.log('Passed '+mode)
}catch(e){notes.failure=String(e.stack||e);await write(mode+'-failure.json',notes);throw e}
finally{await browser.close()}
