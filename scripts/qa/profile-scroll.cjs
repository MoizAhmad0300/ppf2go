const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 page.on('pageerror',error=>console.log(error.message))
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
 await page.goto('http://127.0.0.1:3025/',{waitUntil:'networkidle'})
 const metrics=await page.evaluate(async()=>{
  const end=document.querySelector('#ppf').offsetTop+document.querySelector('#ppf').offsetHeight-innerHeight
  const gaps=[]
  const heroGaps=[],serviceGaps=[]
  let last=performance.now()
  const start=last
  await new Promise(resolve=>requestAnimationFrame(function step(now){
   gaps.push(now-last)
   last=now
   const t=Math.min(1,(now-start)/8500)
   const top=end*t
   ;(top<document.querySelector('#ppf').offsetTop?heroGaps:serviceGaps).push(gaps.at(-1))
   scrollTo({top,behavior:'instant'})
   if(t<1)requestAnimationFrame(step)
   else resolve()
  }))
  console.log(heroGaps.length,serviceGaps.length)
  gaps.sort((a,b)=>a-b)
  return {frames:gaps.length,p95:gaps[Math.floor(gaps.length*.95)],over33ms:gaps.filter(gap=>gap>33.4).length,max:gaps.at(-1)}
 })
 console.log(metrics)
 }finally{await browser.close()}
})()
