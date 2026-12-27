const sharp=require('sharp'),{spawn}=require('node:child_process'),{once}=require('node:events')
const ffmpeg=require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe')
const W=828,H=460,fps=24
const shots={
 ppf:[0,1,'wipe',2,3,'shelby'],
 ceramic:[4,12,'water','end0'],
 vinyl:[13,17,'end1'],
 detailing:[14,18,'end2'],
 correction:[16,15,'end3'],
 tint:[10,'tint','end4'],
 uv:['end5',19,'end5']
}
const outline='M44 308L46 257Q57 237 102 222Q133 191 168 192L284 181L397 126Q451 103 580 133L771 197L790 229L797 280L788 303L716 313C730 176 558 176 569 317L282 318C289 170 120 177 136 321Z M302 186Q405 121 444 124Q510 112 635 168L631 177Z M715 207L775 201L782 217L738 221Z M86 242L149 193L137 220Z'
const windowPath='M344 188Q414 116 472 127Q535 124 633 167L631 174Z'
async function mask(path){
 return sharp(Buffer.from('<svg width="828" height="460" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="'+path+'"/></svg>')).ensureAlpha().extractChannel(3).raw().toBuffer()
}
async function photo(id){
 if(id==='shelby')return sharp('public/shelby.webp').resize(828,460,{fit:'contain',background:'#0c1524'}).flatten({background:'#0c1524'}).raw().toBuffer()
 if(String(id).startsWith('end')){
 const i=Number(id[3])
 const img=await sharp('art/scenes/finished.png').extract({left:4+557*(i%3),top:5+470*Math.floor(i/3),width:548,height:460}).png().toBuffer()
 return sharp(img).resize(W,H,{fit:'contain',background:'#060a10'}).removeAlpha().raw().toBuffer()
 }
 if(typeof id==='number'&&id>=12)return sharp('art/scenes/'+(id<16?'work':'more')+'.png').extract({left:4+836*(id%2),top:5+470*(Math.floor(id/2)%2),width:W,height:H}).removeAlpha().raw().toBuffer()
 if(['protect','colour','glass'].includes(id))id=11
 if(id==='swirls'||id==='shine')id='car'
 return (typeof id==='number'?sharp('art/scenes/'+Math.floor(id/4)+'.png').extract({left:4+836*(id%2),top:5+470*(Math.floor(id/2)%2),width:W,height:H}):sharp('public/'+id+'.webp').resize(W,H)).removeAlpha().raw().toBuffer()
}
const clamp=n=>Math.max(0,Math.min(1,n))
async function render(name,body,glass){
 const out='public/clips/'+name
 const encoder=spawn(ffmpeg,['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',W+'x'+H,'-framerate','24','-i','-','-vf','scale=832:468,setsar=1','-threads','3','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-g','8','-bf','0','-movflags','+faststart',out+'.mp4'],{stdio:['pipe','inherit','inherit']})
 const done=once(encoder,'close')
 const duration=name==='ppf'?72:name==='ceramic'?72:80
 let last
 for(const [index,id] of shots[name].entries()){
  const wipe=id==='wipe'?await require('./installer.cjs').applicator():null; const source=typeof id==='number'&&id<4?await require('./installer.cjs').uniform(id):await photo(wipe?'water':id)
  if(!index)await sharp(source,{raw:{width:W,height:H,channels:3}}).webp({quality:93}).toFile(out+'.webp')
  const panel=['protect','colour','glass'].includes(id)
  const mask=id==='glass'?glass:body
  for(let f=0;f<duration;f++){
   const frame=Buffer.allocUnsafe(source.length),t=f/(duration-1),p=t*t*(3-2*t)
   const zoom=panel?1:1+.14*(index%2?1-t:t)
   const inv=1/zoom,dx=W*(1-inv)*(id==='car'||id==='shine'?.74:.54),dy=H*(1-inv)*.52
   const mix=last?clamp(f/7):1
   for(let y=0;y<H;y++){
    const sy=y*inv+dy,iy=Math.floor(sy),v=sy-iy
    const edge=(panel?900:1200)*p-(panel?30:176)+.26*(220-y)+.0006*(y-230)**2
    for(let x=0;x<W;x++){
     const sx=x*inv+dx,ix=Math.floor(sx),u=sx-ix,k=(iy*W+ix)*3,j=(y*W+x)*3
     const dist=x-edge
     let a=0,r=0,g=0,b=0
     if(panel&&mask[j/3]>100){
      const glow=clamp(1-Math.abs(dist)/16)**3
      a=clamp(-dist/7)*(id==='protect'?.43*(1-clamp((p-.88)/.12)):id==='colour'?.77:.6)
      const light=(source[k]+15)/115
      r=10*light;g=(id==='glass'?17:78)*light;b=(id==='glass'?32:238)*light
      r+=glow*130;g+=glow*190;b+=glow*230
     }
     const shine=panel?0:clamp(1-Math.abs(dist)/90)**3*(id===5||id==='shine'?52:21)
     for(let c=0;c<3;c++){
      const h=k+c,l=Math.min(h+W*3,source.length-1),right=ix===W-1?0:3
      let value=panel?source[h]:(source[h]*(1-u)+source[h+right]*u)*(1-v)+(source[l]*(1-u)+source[l+right]*u)*v
      value=value*(1-a)+(c===0?r:c===1?g:b)*a+shine
      frame[j+c]=Math.min(255,mix===1?value:value*mix+last[j+c]*(1-mix))
     }
    }
   }
   if(wipe)wipe(frame,p); if(f===duration-1)last=frame
   if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
  }
 }
 encoder.stdin.end()
 if((await done)[0])throw Error(name)
 console.log(name,'ready')
}
;(async()=>{const body=await mask(outline),glass=await mask(windowPath);for(const name of (process.argv[2]?[process.argv[2]]:Object.keys(shots)))await render(name,body,glass)})()



