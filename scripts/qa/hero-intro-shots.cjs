// Screenshots of the opening sequence at points through #home.
// node scripts/qa/hero-intro-shots.cjs [width] [height] [url]
const {chromium}=require('playwright')
const [width=1440,height=900]=process.argv.slice(2,4).map(Number),url=process.argv[4]||'http://localhost:3040/'
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']})
const p=await b.newPage({viewport:{width,height}});
if(process.env.THEME==='light')await p.addInitScript(()=>localStorage.setItem('ppf-theme','light'))
const errors=[];p.on('pageerror',e=>errors.push(e.message))
await p.goto(url);await p.waitForSelector('.heroCar canvas',{timeout:60000});await p.waitForTimeout(+(process.env.WAIT||9000))
const pts=(process.argv[5]||'0,.1,.2,.3,.42,.52,.7,.86').split(',').map(Number),files=[]
for(const t of pts){await p.evaluate(t=>{const e=document.getElementById('home');scrollTo(0,t*(e.offsetHeight-innerHeight))},t);await p.waitForTimeout(1800)
 const f=`qa-output/intro-${width}-${t}.png`;await p.screenshot({path:f});files.push(f)}
const s=require('sharp'),w=width>800?560:195,h=Math.round(w*height/width)
s.cache(false);s.concurrency(1)
const tiles=[];for(const f of files)tiles.push(await s(require('fs').readFileSync(f)).resize(w,h).jpeg().toBuffer())
await s({create:{width:w*4,height:h*2,channels:3,background:'#000'}}).composite(tiles.map((x,i)=>({input:x,left:i%4*w,top:Math.floor(i/4)*h}))).jpeg({quality:82}).toFile(`qa-output/intro-${width}${process.env.THEME==='light'?'-light':''}.jpg`)
if(!process.env.KEEP)files.forEach(f=>require('fs').unlinkSync(f))
console.log('errors',errors);await b.close()})()
