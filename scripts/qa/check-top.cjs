const {chromium}=require('playwright')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
for(const [width,height] of [[1440,900],[390,844]]){
const p=await b.newPage({viewport:{width,height}})
p.setDefaultTimeout(4000)
await p.goto('http://127.0.0.1:3025/')
await p.waitForTimeout(600)
await p.evaluate(()=>scrollTo(0,innerHeight*.16))
await p.waitForTimeout(500)
await p.screenshot({path:'qa-output/test-polo'+width+'.jpg'})
console.log(width,await p.evaluate(()=>document.querySelector('video').duration))
await p.evaluate(()=>document.querySelector('#builder').scrollIntoView())
await p.click('.toTop')
await p.waitForTimeout(1800)
console.log('top',await p.evaluate(()=>scrollY))
}
}finally{await b.close()}
})()
