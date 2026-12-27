const {chromium}=require('playwright')
// Smoke test for the exported site served by `npm run preview` on port 3025.
// Set NEXT_PUBLIC_WHATSAPP when building to also check the WhatsApp link.
const whatsapp=(process.env.NEXT_PUBLIC_WHATSAPP||'').replace(/\D/g,'')
const failures=[]
const check=(ok,message)=>{console.log((ok?'ok   ':'FAIL ')+message);if(!ok)failures.push(message)}
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
for(const [width,height] of [[1440,900],[390,844]]){
const p=await b.newPage({viewport:{width,height}})
p.setDefaultTimeout(5500)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.goto('http://127.0.0.1:3025/')
await p.waitForTimeout(1300)
await p.screenshot({path:'qa-output/test-'+width+'.jpg',quality:85})
const scrollWidth=await p.evaluate(()=>document.body.scrollWidth)
check(scrollWidth<=width,width+'px: no horizontal overflow ('+scrollWidth+')')
check(await p.locator('.story').count()===7,width+'px: seven service sections')
await p.getByText("Full body",{exact:true}).click()
await p.fill('[name=car]','Test 2026')
await p.fill('[name=area]','Demo')
await p.getByText("Preview request").click()
check(await p.getByText('Vehicle: Test 2026').isVisible(),width+'px: quote preview shows the request')
const links=await p.locator('a[href*="wa.me"]').count()
if(whatsapp){
 const href=await p.locator('a[href*="wa.me"]').getAttribute('href')
 check(href.startsWith('https://wa.me/'+whatsapp+'?text='),width+'px: WhatsApp link uses the configured number')
}else check(links===0,width+'px: no WhatsApp link without a number')
check(errors.length===0,width+'px: no page errors '+errors.join(' | '))
// Close it, so its 3D work does not slow the next size down.
await p.close()
}
}finally{await b.close()}
if(failures.length){console.log(failures.length+' check(s) failed');process.exit(1)}
console.log('All smoke checks passed')
})()
