const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const [width,height] of [[1440,900],[390,844]]){
   const page=await browser.newPage({viewport:{width,height}})
   const errors=[]
   page.on('pageerror',error=>errors.push(error.message))
   await page.goto('http://127.0.0.1:3025/')
   await page.locator('#services').scrollIntoViewIfNeeded()
   const firstCard=page.locator('.orbitCard[href="#ppf"]')
   const initialPosition=await firstCard.evaluate(card=>card.getBoundingClientRect().x)
   await page.getByRole('button',{name:'Next service'}).click()
   await page.waitForFunction(initial=>Math.abs(document.querySelector('.orbitCard[href="#ppf"]').getBoundingClientRect().x-initial)>10,initialPosition)
   await page.locator('.orbitCard[href="#ceramic"]').evaluate(link=>link.click())
   await page.waitForURL('**/#ceramic')
   const stories=page.locator('.story')
   for(let i=0;i<await stories.count();i++){
    const story=stories.nth(i)
    const id=await story.getAttribute('id')
    const lastFrame=299
    async function go(progress){
     const expected=await story.evaluate((el,{progress,lastFrame})=>{
      const distance=el.offsetHeight-el.firstElementChild.offsetHeight
      const top=Math.round(el.offsetTop+progress*distance)
      scrollTo({top,behavior:'instant'})
      return Math.round(Math.min(1,(top-el.offsetTop)/distance/.9)*lastFrame)
     },{progress,lastFrame})
     await page.waitForFunction(({id,expected})=>
      document.querySelector('#'+id+' .serviceSequence').dataset.frame===String(expected),
      {id,expected},{timeout:6500})
     return expected
    }
    const first=await go(.15)
    await go(.19)
    await go(.86)
    const stopped=await story.locator('canvas').getAttribute('data-frame')
    await page.waitForTimeout(220)
    if(await story.locator('canvas').getAttribute('data-frame')!==stopped)
     throw Error(id+' kept playing after scrolling stopped')
    if(await go(.15)!==first)throw Error(id+' returned to the wrong frame')
    const held=await go(.92)
    if(held!==299||await go(.98)!==held)throw Error(id+' final frame did not hold before next service')
    if(id==='tint'){
     for(const [phase,progress] of [['film',.085],['applicator',.39],['rear',.594],['finish',.997]]){
      await go(progress)
      const vehicleVisible=await story.locator('canvas').evaluate(canvas=>{
       const data=canvas.getContext('2d').getImageData(0,Math.round(canvas.height*.58),canvas.width,1).data
       let span=0
       for(let x=0;x<canvas.width;x++)if(data[x*4+3]>220)span++
       return span>canvas.width*.55
      })
      if(!vehicleVisible)throw Error('Whole vehicle missing at '+phase)
      if(width===1440)await page.screenshot({path:'qa-output/test-tint-wide-'+phase+'.jpg'})
     }
    }
   }
   if(errors.length)throw Error(errors.join('\n'))
   console.log(width+'px: all seven sequences passed slow scroll, fast jump, pause and reverse')
   await page.close()
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
