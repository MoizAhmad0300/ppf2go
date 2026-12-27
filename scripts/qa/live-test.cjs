const {chromium}=require('playwright')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
await page.goto('http://127.0.0.1:3025/')
await page.waitForTimeout(900)
for(const [i,p] of [[0,0],[0,.48],[0,.88],[5,.45],[1,.35]]){
 await page.evaluate(([i,p])=>{let e=document.querySelectorAll('.story')[i];scrollTo(0,e.offsetTop+p*(e.offsetHeight-innerHeight))},[i,p])
 await page.waitForTimeout(800)
 await require('sharp')(await page.screenshot()).resize(720).toFile('qa-output/test-live'+i+'-'+p+'.jpg')
}
}finally{await browser.close()}
})()
