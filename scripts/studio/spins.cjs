const sharp=require('sharp')
const fs=require('fs')
fs.mkdirSync('public/turn',{recursive:true})
async function build(name){
 const src='art/spin/'+name
 const {data,info:{width:w,height:h}}=await sharp(src).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const layers=[]
 for(let i=0;i<9;i++){
  const col=i%3,row=Math.floor(i/3)
  let left=w,right=0,top=h,bottom=0
  for(let y=Math.round(row*h/3);y<Math.round((row+1)*h/3);y++)
   for(let x=Math.round(col*w/3);x<Math.round((col+1)*w/3);x++){
    if(data[(y*w+x)*4+3]<120)continue
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,y);bottom=Math.max(bottom,y)
   }
  const width=right-left+1,height=bottom-top+1
  const input=await sharp(src).extract({left,top,width,height}).webp({quality:92}).toBuffer()
  layers.push({input,left:col*560+Math.round((560-width)/2),top:row*320+310-height})
 }
 await sharp({create:{width:1680,height:960,channels:4,background:'#0000'}}).composite(layers).webp({quality:91}).toFile('public/turn/'+name.replace('.png','.webp'))
}
;(async()=>{for(const name of fs.readdirSync('art/spin'))await build(name)})()
