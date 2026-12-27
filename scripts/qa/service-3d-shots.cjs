const {chromium}=require('playwright')
const id=process.argv[2],pts=(process.argv[3]||'.1,.2,.32,.45,.58,.7,.78,.95').split(',').map(Number)
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']})
const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'||/WebGL|shader/i.test(m.text()))errs.push(m.text().slice(0,400))})
await p.goto('http://localhost:3040/#'+id);await p.waitForSelector('#'+id+' .car3dCanvas canvas',{timeout:60000})
await p.waitForFunction(id=>!document.querySelector('#'+id+' .sequenceStatus'),id,{timeout:120000})
const files=[]
for(const t of pts){await p.evaluate(([id,t])=>{const e=document.getElementById(id);scrollTo(0,e.offsetTop+t*(e.offsetHeight-e.firstElementChild.offsetHeight))},[id,t]);await p.waitForTimeout(1600)
 const f=`qa-output/${id}-${t}.jpg`;await p.screenshot({path:f,quality:78,clip:{x:150,y:60,width:1140,height:700}});files.push(f)}
console.log('errors',errs.slice(0,8))
const s=require('sharp');const t=await Promise.all(files.map(f=>s(f).resize(570,350).toBuffer()))
await s({create:{width:2280,height:700,channels:3,background:'#000'}}).composite(t.map((x,i)=>({input:x,left:i%4*570,top:Math.floor(i/4)*350}))).jpeg({quality:82}).toFile(`qa-output/${id}-grid.jpg`)
for(const f of files)require('fs').unlinkSync(f)
await b.close()})()
