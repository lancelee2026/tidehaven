const {chromium}=require(process.env.PW_MODULE||'playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--autoplay-policy=no-user-gesture-required']})
 try{
 const p=await b.newPage({viewport:{width:1100,height:690}})
 p.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,800))});p.on('pageerror',e=>console.log('error',e.message))
 await p.goto('http://127.0.0.1:4191/')
 await p.waitForTimeout(9000)
 console.log(await p.evaluate(()=>[document.body.dataset.phase,document.querySelector('#status').textContent,...[...document.querySelectorAll('iframe')].map(f=>[f.src,f.contentDocument.querySelector('#status')?.textContent,f.contentDocument.body.dataset.failure])]))
 await p.screenshot({path:'qa/t01/initial.jpg'})
 }finally{await b.close()}
})()
