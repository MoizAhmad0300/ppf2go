const {chromium}=require('playwright')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
await page.goto('http://127.0.0.1:3025/')
await page.waitForTimeout(900)
for(const width of [1366,390]){
await page.setViewportSize({width,height:width===390?844:768})
for(const [i,p] of [[0,.04],[0,.59],[0,1],[2,.09],[5,.18],[6,.88]]){
 await page.evaluate(([i,p])=>{let e=document.querySelectorAll('.story')[i];scrollTo(0,e.offsetTop+p*(e.offsetHeight-innerHeight))},[i,p])
 await page.waitForTimeout(550)
 await require('sharp')(await page.screenshot()).resize(Math.min(width,660)).toFile('qa-output/test-q'+width+'-'+i+'-'+p+'.jpg')
}}
}finally{await browser.close()}
})()
