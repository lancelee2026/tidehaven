const {chromium}=require(process.env.PW_MODULE||'playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const out=path.resolve('qa/t01'), title='海下拾光 · 北岬海岸'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:false,args:['--use-angle=metal','--autoplay-policy=no-user-gesture-required','--auto-accept-this-tab-capture','--enable-usermedia-screen-capturing','--auto-select-tab-capture-source-by-title='+title]})
 let p
 try{
 p=await browser.newPage({viewport:{width:1180,height:736},acceptDownloads:true})
 fs.mkdirSync(out,{recursive:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 const start=Date.now();await p.goto('http://127.0.0.1:4191/')
 await p.waitForFunction(()=>document.body.dataset.phase==='ready',null,{timeout:70000})
 const loadMs=Date.now()-start
 const hf=p.frames().find(f=>f.url().includes('/home/')),df=p.frames().find(f=>f.url().includes('/dive/'))
 const read=()=>p.evaluate(()=>{
   const w=tideWorld,s=w.state,h=w.pose(),data=document.querySelector('#ocean').contentDocument.body.dataset
   return {inside:w.inside(),p:w.inside()?h.pos:s.pos,a:w.inside()?h.yaw:s.yaw,v:w.inside()?h.pitch:s.pitch,mode:s.mode,b:{...s.boat},depth:+data.waterOffset,bag:JSON.parse(localStorage.getItem('tidehaven.t01.harvest.v1')||'{}'),frames:+data.frame}
 })
 const hardware=await hf.evaluate(()=>({gpu:cabin.gpu,pixelRatio:devicePixelRatio,browser:navigator.userAgent,viewport:[innerWidth,innerHeight]}))
 await df.evaluate(()=>{
   const samples=window.frameSamples={};let prev=0,last=0
   function tick(ms){const frame=+document.body.dataset.frame||0
     if(frame!==last){const phase=parent.tideWorld.inside()?'home':document.body.dataset.mode
       if(prev&&ms-prev<1000)(samples[phase]??=[]).push(ms-prev)
       prev=ms;last=frame}
     requestAnimationFrame(tick)
   }requestAnimationFrame(tick)
 })
 const log=[],shot=async name=>{await p.screenshot({path:path.join(out,name+'.jpg'),quality:94});log.push({name,...await read()});console.log(name)}
 const wait=ms=>p.waitForTimeout(ms)
 if(!process.env.SKIP_RECORD){
 await p.mouse.click(560,310)
 await p.evaluate(async()=>{
 const capture=await navigator.mediaDevices.getDisplayMedia({preferCurrentTab:true,video:{frameRate:25},audio:true})
 if(!capture.getAudioTracks().length)throw Error('capture has no tab audio')
 const r=new MediaRecorder(capture,{mimeType:'video/webm;codecs=vp9,opus',videoBitsPerSecond:6000000}),parts=[]
 r.ondataavailable=e=>parts.push(e.data);r.onstop=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type:r.mimeType}));a.download='voyage.webm';a.click();capture.getTracks().forEach(t=>t.stop())}
 window.finishRecording=()=>r.stop();r.start(700)
 })
 }
 await wait(1500);await shot('01-window-day')
 const key=async(k,ms)=>{await p.keyboard.down(k);await wait(ms);await p.keyboard.up(k)}
 const aim=async(yaw,pitch)=>{
 for(let i=0;i<14;i++){
 const s=await read(),scale=s.inside?.0031:.0047
 const da=Math.atan2(Math.sin(yaw-s.a),Math.cos(yaw-s.a)),dv=pitch-s.v
 if(Math.abs(da)<.027&&Math.abs(dv)<.032)return
 const dx=Math.max(-390,Math.min(390,da/scale)),dy=Math.max(-204,Math.min(204,-dv/(s.inside?.0031:.0048)))
 await p.mouse.move(555,335);await p.mouse.down();await p.mouse.move(555+dx,335+dy,{steps:6});await p.mouse.up();await wait(60)
 }
 }
 const walk=async(x,z,tol=.24,change=false)=>{
 let s=await read();const orig=s.inside
 for(let n=0;n<65;n++){
 s=await read();if(change&&orig!==s.inside)return
 const dx=x-s.p[0],dz=z-s.p[2],d=Math.hypot(dx,dz)
 if(d<tol)return
 await aim(Math.atan2(dx,-dz),-.11)
 await key('w',Math.max(90,Math.min(900,(d-.06)/(orig?1.4:s.mode==='WALK'?2.55:1.8)*1000)))
 }
 throw Error('walk blocked '+JSON.stringify({x,z,s}))
 }
 await walk(1.8,1.76);await walk(4.68,1.8,.13,true)
 assert(!(await read()).inside)
 for(const [x,z] of [[7.7,68],[8,65]])await walk(x,z,.4)
 await aim(.31,.20);await shot('02-lighthouse')
 await walk(10,56,.4);await walk(12,51,.4)
 await walk(10,55.5,.32);await walk(8,54,.25);await walk(1,50,.35)
 await aim(0,-.23);await shot('03-pier')
 await p.keyboard.press('f');await wait(220);assert.equal((await read()).mode,'BOAT')
 await key('w',2300);await wait(700)
 {const b=(await read()).b;await aim(Math.atan2(11-b.x,b.z-53),.47)};await shot('04-boat')
 await p.keyboard.press('f');await wait(250)
 const cue=df.locator('#catch-cue')
 await key('q',1200)
 for(const [x,z] of [[.1,42.35],[3.45,42.85],[2.45,36.7],[5.5,40],[-4.8,38.2]]){
   const here=await read(),ax=here.p[0]-x,az=here.p[2]-z,len=Math.hypot(ax,az)||1
   await walk(x+ax/len*1.35,z+az/len*1.35,.46)
   await key('q',850)
   for(const offset of [0,.5,-.5,1,-1,2.5]){
     const now=await read();await aim(Math.atan2(x-now.p[0],now.p[2]-z)+offset,-.62)
     await wait(450)
     if(await cue.isVisible()&&await cue.getAttribute('aria-disabled')==='false'){
       await cue.click({force:true,timeout:1200}).catch(()=>{});await wait(520)
     }
     if((await read()).bag.bag?.length)break
   }
   if((await read()).bag.bag?.length)break
   console.log('catch scan',x,z,await df.locator('body').getAttribute('data-capture-target'))
 }
 let s=await read();assert(s.bag.bag?.length,'actual catch missing '+JSON.stringify(s))
 await shot('05-catch')
 await walk(-3.2,36.5,.42);await key('e',2500);s=await read();
 await aim(Math.atan2(8-s.p[0],s.p[2]-46),.30);await shot('06-resurface')
 assert.equal(s.mode,'SWIM_SURFACE');assert(s.bag.bag.length>0)
 await walk(s.b.x,s.b.z,2.25);await key('e',650)
 await p.keyboard.press('f');await wait(300);assert.equal((await read()).mode,'BOAT')
 await p.keyboard.press('r');await wait(320);assert((await read()).bag.cargo.length>0);await shot('07-cargo')
 for(let i=0;i<12&&Math.hypot((await read()).b.x-1,(await read()).b.z-48)>1.9;i++)await key('s',500)
 await p.keyboard.press('f');await wait(200);assert.equal((await read()).mode,'WALK')
 for(const [x,z] of [[8,54],[10,55.5],[8,65],[7.6,68],[5,73.8]])await walk(x,z,.28)
 await walk(4.17,73.8,.1,true);assert((await read()).inside)
 await walk(1.8,1.76);await walk(-1.50,2.15);await aim(.309,.005);await shot('08-home')
 if(!process.env.SKIP_RECORD){
 const dl=p.waitForEvent('download');await p.evaluate(()=>window.finishRecording());await (await dl).saveAs(path.join(out,'voyage.webm'))
 }
 await hf.locator('#storm').click();await wait(2400);await shot('09-storm')
 const performanceRun=await df.evaluate(()=>({jsHeapBytes:performance.memory?.usedJSHeapSize,frameMs:Object.fromEntries(Object.entries(frameSamples).map(([k,v])=>{v.sort((a,b)=>a-b);return [k,{count:v.length,median:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)]}]}))}))
 const before=await read();await wait(1900);await p.reload();await p.waitForFunction(()=>document.body.dataset.phase==='ready',null,{timeout:80000})
 assert.equal(await p.evaluate(()=>tideWorld.state.night),1)
 assert((await read()).bag.cargo.length>0)
 assert(Math.hypot(...(await read()).p.map((v,i)=>v-before.p[i]))<.12);assert.equal((await read()).b.x,before.b.x);assert.equal((await read()).b.z,before.b.z)
 assert.equal(errors.length,0,errors.join('\n'));fs.writeFileSync(path.join(out,'route.json'),JSON.stringify({loadMs,hardware,performanceRun,log,errors},null,2))
 console.log('PASS',errors)
 }catch(e){if(p){await p.screenshot({path:path.join(out,'troubleshoot.jpg')}).catch(()=>{});console.log(await p.evaluate(()=>({state:tideWorld.state,scene:document.querySelector('#ocean').contentDocument.body.dataset.motion})).catch(()=>null))}throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
