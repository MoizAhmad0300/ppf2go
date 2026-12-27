const {createServer}=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const {chromium,devices}=require('playwright')
const media=path.resolve('media-test')
const appOrigin='http://127.0.0.1:3026'
const mediaOrigin='http://127.0.0.1:3027'
const ids=['ppf','ceramic','vinyl','detailing','correction','tint','uv']

async function main(){
 if(!fs.existsSync(path.join(media,'manifest.json')))throw Error('Generate the technical fixture with scripts/media/media-4k.cjs fixture unused media-test')
 const server=createServer((req,res)=>{
  const file=path.resolve(media,'.'+new URL(req.url,mediaOrigin).pathname)
  if(!file.startsWith(media+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return}
  const stat=fs.statSync(file)
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start=range?Number(range[1]):0
  const end=range&&range[2]?Math.min(stat.size-1,Number(range[2])):stat.size-1
  const types={'.json':'application/json','.mp4':'video/mp4','.webp':'image/webp'}
  const headers={
   'Access-Control-Allow-Origin':appOrigin,
   'Content-Type':types[path.extname(file)]||'application/octet-stream',
   'Cache-Control':file.endsWith('manifest.json')?'no-cache':'public, max-age=31536000, immutable',
   'Content-Length':end-start+1,
   'Accept-Ranges':'bytes'
  }
  if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size
  res.writeHead(range?206:200,headers)
  fs.createReadStream(file,{start,end}).pipe(res)
 })
 await new Promise((resolve,reject)=>server.once('error',reject).listen(3027,'127.0.0.1',resolve))
 const webRoot=path.resolve('out-native-test')
 const website=createServer((req,res)=>{
  let file=path.resolve(webRoot,'.'+new URL(req.url,appOrigin).pathname)
  if(file!==webRoot&&!file.startsWith(webRoot+path.sep)){res.writeHead(404).end();return}
  if(fs.statSync(file,{throwIfNoEntry:false})?.isDirectory())file=path.join(file,'index.html')
  const stat=fs.statSync(file,{throwIfNoEntry:false})
  if(!stat?.isFile()){res.writeHead(404).end();return}
  const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'}
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':stat.size})
  fs.createReadStream(file).pipe(res)
 })
 await new Promise((resolve,reject)=>website.once('error',reject).listen(3026,'127.0.0.1',resolve))
 let browser
 try{
  browser=await chromium.launch({channel:'chrome'})
  for(const [name,options] of [
   ['laptop',{viewport:{width:1440,height:900},deviceScaleFactor:2}],
   ['mobile viewport',{...devices['iPhone 13']}]
  ]){
   const page=await browser.newPage(options)
   page.on('pageerror',error=>console.log('Browser error:',error.message))
   await page.goto(appOrigin)
   for(const id of ids){
    for(const progress of [.16,.2,.24,.2,.92,.98]){
     const target=await page.locator('#'+id).evaluate((el,p)=>{
      const distance=el.offsetHeight-el.firstElementChild.offsetHeight
      const y=Math.round(el.offsetTop+distance*p)
      scrollTo({top:y,behavior:'instant'})
      const frame=Math.round(Math.min(1,(y-el.offsetTop)/distance/.9)*59)
      return Math.round(frame/59*299)
     },progress)
     await page.waitForFunction(({id,target})=>
      document.querySelector('#'+id+' canvas').dataset.frame===String(target),
      {id,target},{timeout:10000})
    }
    const canvas=page.locator('#'+id+' canvas')
    const data=await canvas.evaluate(el=>({
     engine:el.dataset.engine,rendition:el.dataset.rendition,
     frame:el.dataset.frame,visible:el.getContext('2d').getImageData(0,0,1,1).data[3]
    }))
    if(data.rendition!=='2160'||data.frame!=='299'||!data.visible)throw Error(name+' '+id+' did not paint its 4K fixture')
    console.log(name,id,data.engine,'forward, reverse and hold passed')
   }
   await page.close()
  }
 }finally{
  if(browser)await browser.close()
  website.closeAllConnections()
  website.close()
  server.closeAllConnections()
  server.close()
 }
}
main().catch(error=>{console.error(error);process.exitCode=1})
