const fs=require('node:fs')
// Frames keep the native 608x416 render size of showcase-wide. Downscaling
// them made the scroll sequence blur on larger and high-density screens.
const sharp=require('sharp')
const source='public/studio/showcase-wide'
const target='public/studio/playback-v4'
const width=608
const height=416
// Must match studio-frames.cjs and app/installation.ts.
const totalFrames=408
const finishStart=216
const ids=process.argv.slice(2)
fs.mkdirSync(target,{recursive:true})

async function build(id){
 let nextIndex=0
 let pending=[]
 const quick=[]
 for(let inputIndex=1;inputIndex<=totalFrames/6;inputIndex++){
  const name=id+'-'+String(inputIndex).padStart(2,'0')+'.webp'
  const {data,info}=await sharp(source+'/'+name).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const cells=await Promise.all(Array.from({length:6},(_,cell)=>
   sharp(data,{raw:{width:info.width,height:info.height,channels:4}})
    .extract({left:cell%3*608,top:Math.floor(cell/3)*416,width:608,height:416})
    .png().toBuffer()
  ))
  pending.push(...cells)
  for(let cell=0;cell<6;cell++){
   const frame=(inputIndex-1)*6+cell
   if(frame%4===0||frame===totalFrames-1)quick.push(cells[cell])
  }
  const size=inputIndex<=finishStart/6?12:6
  if(pending.length<size)continue
  const layers=pending.map((input,index)=>({
   input,left:index%3*width,top:Math.floor(index/3)*height
  }))
  nextIndex+=1
  await sharp({create:{width:width*3,height:height*(size/3),channels:4,background:'#0000'}})
   .composite(layers).webp({quality:90,effort:5}).toFile(target+'/'+id+'-'+String(nextIndex).padStart(2,'0')+'.webp')
  pending=[]
 }
 await writeQuick(id,quick)
 console.log(id+' '+nextIndex+' sharp playback groups')
}
async function writeQuick(id,frames){
 for(let start=0;start<frames.length;start+=20){
  const cells=frames.slice(start,start+20)
  const groups=cells.map((input,index)=>({input,left:index%5*width,top:Math.floor(index/5)*height}))
  await sharp({create:{width:width*5,height:height*Math.ceil(cells.length/5),channels:4,background:'#0000'}})
   .composite(groups).webp({quality:86,effort:5})
   .toFile(target+'/'+id+'-quick-'+String(start/20+1).padStart(2,'0')+'.webp')
 }
}
;(async()=>{for(const id of ids.length?ids:['ppf','ceramic','vinyl','detailing','correction','tint','uv'])await build(id)})()
 .catch(error=>{console.error(error);process.exitCode=1})
