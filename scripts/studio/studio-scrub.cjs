const fs=require('node:fs')
const sharp=require('sharp')
const sources=process.argv.slice(2)
const ids=sources.length?sources:['ppf','ceramic','vinyl','detailing','correction','tint','uv']
const base='public/studio'
const output=base+'/scrub'
fs.mkdirSync(output,{recursive:true})

async function build(id){
 const overview=[]
 for(let batch=0;batch<10;batch++){
  const detail=[]
  for(let group=0;group<5;group++){
   const index=batch*5+group+1
   const file=base+'/showcase-wide/'+id+'-'+String(index).padStart(2,'0')+'.webp'
   const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
   const cells=await Promise.all(Array.from({length:6},async(_,cell)=>{
    const resized=await sharp(data,{raw:{width:info.width,height:info.height,channels:4}})
     .extract({left:cell%3*608,top:Math.floor(cell/3)*416,width:608,height:416})
     .resize(240,164).png().toBuffer()
    return resized
   }))
   for(let cell=0;cell<6;cell++){
    const frame=batch*30+group*6+cell
    detail.push(cells[cell])
    if(frame%5===0||frame===299)overview.push(await sharp(cells[cell]).resize(152,104).png().toBuffer())
   }
  }
  await atlas(detail,240,164,6,output+'/'+id+'-'+String(batch+1).padStart(2,'0')+'.webp',80)
 }
 await atlas(overview,152,104,10,output+'/'+id+'-overview.webp',76)
 console.log(id+' motion assets ready')
}

async function atlas(frames,width,height,columns,file,quality){
 const layers=frames.map((input,i)=>({input,left:i%columns*width,top:Math.floor(i/columns)*height}))
 await sharp({create:{width:columns*width,height:Math.ceil(frames.length/columns)*height,channels:4,background:'#0000'}})
  .composite(layers).webp({quality,effort:3}).toFile(file)
}
;(async()=>{for(const id of ids)await build(id)})().catch(error=>{console.error(error);process.exitCode=1})

