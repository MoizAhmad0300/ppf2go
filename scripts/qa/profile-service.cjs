const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 for(const rate of [1,4]){
  const page=await browser.newPage({viewport:{width:rate===1?1440:390,height:rate===1?900:844}})
  const client=await page.context().newCDPSession(page)
  await client.send('Emulation.setCPUThrottlingRate',{rate})
  const paths=[]
  page.on('request',r=>{if(/\/studio\/(playback-v4|showcase-wide|scrub)\//.test(r.url()))paths.push(r.url())})
  await page.goto('http://127.0.0.1:3025/#tint')
  const result=await page.evaluate(async()=>{
   const section=document.getElementById('tint')
   const distance=section.offsetHeight-section.firstElementChild.offsetHeight
   const start=section.offsetTop
   const gaps=[]
   let previous
   await new Promise(resolve=>requestAnimationFrame(function tick(timestamp){
    if(previous===undefined){previous=timestamp;tick.start=timestamp}
    else gaps.push(timestamp-previous)
    previous=timestamp
    const p=Math.min((timestamp-tick.start)/4800,1)
    scrollTo({top:start+distance*(p<.5?p*1.92:(1-p)*1.92),behavior:'instant'})
    if(p===1)resolve()
    else requestAnimationFrame(tick)
   }))
   gaps.sort((a,b)=>a-b)
   return {frames:gaps.length,p95:gaps[Math.floor(gaps.length*.95)],over33ms:gaps.filter(g=>g>33.4).length,peak:gaps.at(-1)}
  })
  console.log(rate+'x CPU',result,'asset requests',paths.length,'sharp group requests',paths.filter(p=>p.includes('playback-v4')).length)
  await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
