const {chromium}=require(process.env.PW_MODULE||'playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const url='http://127.0.0.1:4191/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal']})
 const output={}
 const ready=p=>p.waitForFunction(()=>document.body.dataset.phase==='ready',null,{timeout:90000})
 // Isolated fixtures exercise specific edges, separately from the unbroken recorded route.
 async function fixture(mode,x,y,z,yaw){
  const world={version:1,seed:4975,inside:false,mode,pos:[x,y,z],yaw,pitch:0,night:0,clock:120,home:null,boat:{x:1,y:9,z:40.8,yaw:.4}}
  const p=await browser.newPage()
  await p.addInitScript(w=>{
    if(top===window&&!sessionStorage.getItem('fixture')){
      localStorage.setItem('tidehaven.t01.world.v1',JSON.stringify(w));sessionStorage.setItem('fixture','initialized')
    }
  },world)
  await p.goto(url);await ready(p);return p
 }
 async function press(p,k,ms){await p.keyboard.down(k);await p.waitForTimeout(ms);await p.keyboard.up(k);await p.waitForTimeout(210)}
 const state=p=>p.evaluate(()=>JSON.parse(JSON.stringify(tideWorld.state)))
 try{
 const wall=await fixture('WALK',5.1,16.62,71.5,-Math.PI*.5)
 await press(wall,'w',920);await wall.keyboard.press('f')
 const blocked=await state(wall);assert(!blocked.inside&&blocked.mode==='WALK'&&blocked.pos[0]>=4.49&&blocked.pos[0]<4.8)
 output.eastWall=blocked.pos;await wall.close()
 const tower=await fixture('WALK',13,13.65,50.72,0)
 await press(tower,'w',950);const outside=await state(tower)
 assert(Math.hypot(outside.pos[0]-13,outside.pos[2]-48)>=2.03)
 output.towerWall=outside.pos;await tower.close()
 const boat=await fixture('BOAT',1,10.4,40.8,.4)
 await press(boat,'d',420);await press(boat,'w',610);await boat.keyboard.press('v')
 await boat.waitForTimeout(1800);const before=await state(boat);await boat.reload();await ready(boat);const after=await state(boat)
 assert.equal(after.mode,'BOAT');assert.equal(after.night,1)
 const drift=Math.hypot(after.boat.x-before.boat.x,after.boat.z-before.boat.z)
 assert(drift<.15);assert(Math.abs(after.boat.yaw-before.boat.yaw)<.02)
 output.boatReload={driftMetres:drift,heading:after.boat.yaw,night:after.night};await boat.close()
 fs.writeFileSync('qa/t01/boundaries.json',JSON.stringify(output,null,2));console.log('PASS wall, tower and sailing restore')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
