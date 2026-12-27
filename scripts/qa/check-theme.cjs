const {chromium}=require('playwright')
const sharp=require('sharp')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:width<500?844:900}})
   const errors=[]
   page.on('pageerror',error=>errors.push(error.message))
   await page.goto('http://127.0.0.1:3025/#tint')
   const toggle=page.getByRole('button',{name:'Light mode'})
   await toggle.click()
   await page.waitForFunction(()=>document.documentElement.dataset.theme==='light')
   await page.reload()
   await page.waitForFunction(()=>document.querySelector('.themeToggle')?.getAttribute('aria-pressed')==='true')
   if(await page.locator('html').evaluate(el=>getComputedStyle(el).backgroundColor)!=='rgb(255, 255, 255)')throw Error('Light background is not white')
   if(await page.locator('header').evaluate(el=>el.scrollWidth>innerWidth))throw Error('Header overflows on mobile')
   if(width!==320){
    for(const id of ['home','services','tint']){
     await page.locator('#'+id).evaluate((el,offset)=>scrollTo({top:el.offsetTop+offset,behavior:'instant'}),id==='tint'?670:0)
     await page.waitForTimeout(300)
     await sharp(await page.screenshot()).resize(Math.min(width,720)).toFile('qa-output/test-light-'+id+'-'+width+'.jpg')
    }
   }
   await toggle.click()
   await page.reload()
   await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark')
   if(errors.length)throw Error(errors.join('\n'))
   console.log(width+'px: light/dark toggle, reload persistence and header layout passed')
   await page.close()
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
