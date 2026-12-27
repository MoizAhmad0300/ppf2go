const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const context=await browser.newContext()
  const page=await context.newPage()
  await page.goto('http://127.0.0.1:3025/#ppf')
  await page.waitForFunction(()=>navigator.serviceWorker.controller,{},{timeout:10000})
  const url='/studio/playback-v4/ppf-01.webp'
  await page.evaluate(path=>fetch(path).then(response=>response.arrayBuffer()),url)
  await page.waitForFunction(async path=>{
   const cache=await caches.open('ppf2go-playback-v4')
   return Boolean(await cache.match(path))
  },url)
  await context.setOffline(true)
  const offline=await page.evaluate(async path=>{
   const response=await fetch(path)
   return [response.ok,(await response.arrayBuffer()).byteLength]
  },url)
  if(!offline[0]||offline[1]<1000)throw Error('Could not read the warm media cache offline')
  console.log('Playback cache serves repeat requests with the network offline')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

