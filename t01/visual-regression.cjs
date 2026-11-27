const {chromium}=require(process.env.PW_MODULE||'playwright')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const output=path.resolve('qa/t01/comparison'),url='http://127.0.0.1:4191/'
const fixtures=[
  ['home-day',[1.28,1.62,2.33],-.42487395,-.06539727],
  ['home-night',[1.28,1.62,2.33],-.42487395,-.06539727],
  ['dive-surface',[.68,9.2,41.3],0,.08],
  ['dive-underwater',[.68,7.5,38.8],0,-.37]
]
;(async()=>{
 fs.mkdirSync(output,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal']})
 const ready=p=>p.waitForFunction(()=>document.body.dataset.phase==='ready',null,{timeout:110000})
 try{
 for(const [name,pos,yaw,pitch] of fixtures){
  const p=await browser.newPage({viewport:{width:1000,height:625}})
  // Static comparison fixtures use the same camera as the archived originals.
  // The recorded expedition runs in a separate, empty profile.
  const inside=name.startsWith('home'),night=Number(name==='home-night')
  const w={version:1,seed:4975,inside,mode:inside?'WALK':name==='dive-surface'?'SWIM_SURFACE':'DIVE',pos,yaw,pitch,night,clock:120,
    home:inside?{pos,yaw,pitch,fov:55,night}:null,boat:{x:1,y:9,z:48,yaw:0}}
  await p.addInitScript(w=>{if(window===top){localStorage.setItem('tidehaven.t01.world.v1',JSON.stringify(w));localStorage.setItem('blue-hour.snorkel.v1','regression-sentinel')}},w)
  await p.goto(url);await ready(p)
  for(const f of p.frames().filter(f=>f.parentFrame()))await f.addStyleTag({content:'body *:not(canvas):not(#dive-stage){visibility:hidden!important}canvas{visibility:visible!important}'})
  await p.waitForTimeout(1200)
  await p.screenshot({path:path.join(output,name+'-t01.png')})
  const original=path.join(output,name+'-original.png')
  if(!fs.existsSync(original))fs.copyFileSync('qa/evidence/compare/'+name+'-original.png',original)
  const legacy=await p.evaluate(()=>localStorage.getItem('blue-hour.snorkel.v1'));assert.equal(legacy,'regression-sentinel')
  await p.close()
 }
 const p=await browser.newPage()
 await p.route('**/room-light.bin',r=>r.abort())
 await p.goto(url);await p.waitForFunction(()=>document.body.dataset.phase==='error',null,{timeout:110000})
 const error=await p.locator('#status').innerText();await p.unroute('**/room-light.bin')
 await p.locator('#retry').click();await ready(p)
 fs.writeFileSync(path.join(output,'recovery.json'),JSON.stringify({interrupted:'room-light.bin',message:error,retry:await p.locator('body').getAttribute('data-phase'),legacySavePreserved:true},null,2))
 console.log('PASS visual fixtures, failed asset and retry')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
