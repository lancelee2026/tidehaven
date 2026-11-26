import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve,dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PW_MODULE||'playwright')
const base=process.env.QA_ROOT||'http://127.0.0.1:4174/'
const out=resolve(dirname(fileURLToPath(import.meta.url)),'evidence/compare')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal']})
try {
 for(const [scene,weather] of [['home','day'],['home','night'],['dive','surface'],['dive','underwater']]){
  for(const variant of ['original','adapter']){
   const page=await browser.newPage({viewport:{width:1000,height:625}})
   await page.addInitScript(({scene,weather})=>{
    // Fix simulation time for a like-for-like comparison of the rendered canvas.
    const path=decodeURI(location.pathname)
    if(!path.match(/\/(?:home|dive|dist|reef-canyon-compact)\/index\.html$/))return
    const isHome=path.includes('/home/')||path.endsWith('/dist/index.html')
    if (scene==='dive' && isHome) return
    if (isHome) history.replaceState(null,'','?weather='+weather)
    let seed=4975
    Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    if(scene==='dive'){
     const profile={version:3,task:'mixed',score:0,tasks:0,totals:{crab:0,scallop:0},catches:{mixed:[],trail:[],single:[]},
       position:weather==='underwater'?{pos:[.68,7.5,38.8],yaw:0,pitch:-.37}:{pos:[.68,9.2,41.3],yaw:0,pitch:.08}}
     for(const key of ['tidehaven.t00.snorkel.v1','blue-hour.snorkel.v1'])localStorage.setItem(key,JSON.stringify(profile))
    }
    const native=requestAnimationFrame.bind(window)
    window.requestAnimationFrame=callback=>native(()=>{
      const n=scene==='home'?window.cabin?.frames:Number(document.body?.dataset.frame)
      if(n>=10){window.comparisonReady=true;return}
      // Hold a fixed step between successful scene draws.
      callback((Number.isFinite(n)?n:0)*50+1000)
    })
   },{scene,weather})
   const path=variant==='adapter'?'build/':scene==='home'?'work/reproduction/北岬守望屋/dist/':'work/reproduction/reef/dist/visual-lab/reef-canyon-compact/'
   await page.goto(new URL(path+'index.html',base).href)
   if(variant==='adapter'){
     await page.waitForFunction(()=>document.body.dataset.phase==='ready',null,{timeout:90000})
     if(scene==='dive'){
       await page.locator('#travel').click()
       await page.waitForFunction(()=>document.body.dataset.scene==='dive' && document.body.dataset.phase==='ready',null,{timeout:90000})
     }
     await page.addStyleTag({content:'#travel{visibility:hidden}'})
   }
   const active=variant==='adapter'?page.frames().find(f=>f.parentFrame()):page.mainFrame()
   await active.waitForFunction(()=>window.comparisonReady,null,{timeout:60000,polling:80})
   await active.addStyleTag({content:'body *:not(canvas):not(#dive-stage){visibility:hidden!important}canvas{visibility:visible!important}'})
   await page.screenshot({path:resolve(out,scene+'-'+weather+'-'+variant+'.png')})
   const pose=await active.evaluate(scene=>scene==='home'?{position:cabin.position,angles:cabin.rotation,frame:cabin.frames}:{
     position:document.body.dataset.position,yaw:document.body.dataset.yaw,frame:document.body.dataset.frame,waterOffset:document.body.dataset.waterOffset},scene)
   if(scene==='dive' && weather==='underwater')assert(+pose.waterOffset<-.52)
   await writeFile(resolve(out,scene+'-'+weather+'-'+variant+'.json'),JSON.stringify(pose,null,2))
   console.log(scene,weather,variant,pose.frame)
   await page.close()
  }
 }
}finally{await browser.close()}
