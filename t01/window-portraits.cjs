const {chromium}=require(process.env.PW_MODULE||'playwright')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal']})
 try{
 const page=await browser.newPage({viewport:{width:1920,height:1200}})
 await page.goto('http://127.0.0.1:4191/')
 await page.waitForFunction(()=>document.body.dataset.phase==='ready',null,{timeout:80000})
 const home=page.frames().find(f=>f.url().includes('/home/'))
 await page.mouse.click(900,575)
 await page.keyboard.press('h');await page.waitForTimeout(3200)
 await page.screenshot({path:path.resolve('qa/t01/北岬窗前-晴天.jpg'),quality:96})
 await page.keyboard.press('v')
 await home.waitForFunction(()=>cabin.weatherValue>.998)
 await page.waitForTimeout(1400)
 await page.screenshot({path:path.resolve('qa/t01/北岬窗前-暴雨夜.jpg'),quality:96})
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
