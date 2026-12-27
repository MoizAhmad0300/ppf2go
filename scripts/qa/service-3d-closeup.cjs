// Full-size screenshots of one 3D service chapter at chosen scroll points.
// node scripts/qa/service-3d-closeup.cjs <id> <p1,p2,...>
const {chromium}=require('playwright')
const id=process.argv[2],pts=process.argv[3].split(',').map(Number)
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']})
const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message))
await p.goto('http://localhost:3040/#'+id);await p.waitForSelector('#'+id+' .car3dCanvas canvas',{timeout:60000})
await p.waitForFunction(id=>!document.querySelector('#'+id+' .sequenceStatus'),id,{timeout:120000})
for(const t of pts){await p.evaluate(([id,t])=>{const e=document.getElementById(id);scrollTo(0,e.offsetTop+t*(e.offsetHeight-e.firstElementChild.offsetHeight))},[id,t]);await p.waitForTimeout(1600)
 await p.screenshot({path:`qa-output/${id}-at-${t}.jpg`,quality:80,clip:{x:220,y:90,width:1000,height:620}})}
console.log('errors',errs);await b.close()})()
