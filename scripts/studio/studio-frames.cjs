const {createCanvas,loadImage}=require('@napi-rs/canvas')
const {execFileSync,spawn}=require('node:child_process')
const {once}=require('node:events')
const {prepareTool,drawWork}=require('./showcase-process.cjs')
const fs=require('node:fs')
const path=require('node:path')
const encoder=require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe')
const width=608
const height=416
const finishStart=216
// 408 frames: the work phase keeps its 216 frames and the finished-car turn
// gets 192 instead of 84, so the spin plays with more than twice the frames.
const totalFrames=408
const fps=totalFrames/30
// The turn was timed in 84 beats. Beats are now fractional.
const turnBeats=84
const output='public/studio/showcase-wide'
const videoFolder='public/studio/showcase-wide-video'
const ids=['ppf','ceramic','vinyl','detailing','correction','tint','uv']
const smooth=x=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p)}
const ffmpeg=(args,options={})=>execFileSync(encoder,['-hide_banner','-loglevel','error','-y',...args],options)

async function render(id,temp){
 const car=await loadImage('public/turn/'+id+'.webp')
 const wrap=id==='vinyl'?prepareWrap(car):null
 const assets={base:wrap?wrap.black:car,finish:wrap?wrap.burgundy:car,tool:await prepareTool(id)}
 const canvas=createCanvas(width,height)
 const g=canvas.getContext('2d')
 const wet=id==='ppf'||id==='ceramic'
 const movie=path.join(temp,id+'.mov')
 const writer=spawn(encoder,['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba',
  '-s',width+'x'+height,'-r',String(fps),'-i','pipe:0','-c:v','qtrle','-pix_fmt','argb',movie],
  {stdio:['pipe','ignore','inherit']})
 const completed=once(writer,'close')
 const carLayer=createCanvas(width,height)
 const paint=carLayer.getContext('2d')

 for(let frame=0;frame<totalFrames;frame++){
  g.clearRect(0,0,width,height)
  g.save()
  drawPlatform(g)
  if(frame<finishStart){
   drawWork(g,id,assets,frame)
  }else{
   const beat=(frame-finishStart)*turnBeats/(totalFrames-finishStart)
   const startAngle=id==='tint'||id==='uv'?6:id==='vinyl'?4:2
   // A steady turn, then a clean final hold. There are only 16 photographed
   // angles, so frames between two angles cross-fade from one to the next.
   const turn=startAngle+Math.min(16,beat/4)
   const angle=Math.floor(turn)
   // A short blend: two photographed angles shown together read as a double
   // image, so each angle holds and only the hand-over is mixed.
   const blend=smooth((turn-angle-.35)/.3)
   const scale=.89+.065*smooth(beat/66)
   paint.clearRect(0,0,width,height)
   drawCar(paint,assets.finish,angle,scale,1-blend)
   if(blend>0){
    paint.globalCompositeOperation='lighter'
    drawCar(paint,assets.finish,angle+1,scale,blend)
    paint.globalCompositeOperation='source-over'
   }
   paint.save()
   paint.globalCompositeOperation='source-atop'
   if(wet&&beat<17)drawBeads(paint,beat)
   if(id!=='detailing'&&beat>67)drawShine(paint,beat-55)
   paint.restore()
   g.drawImage(carLayer,0,0)
  }
  g.restore()
  if(frame===0)fs.writeFileSync(output+'/'+id+'-poster.webp',canvas.toBuffer('image/webp',85))
  if(!writer.stdin.write(Buffer.from(canvas.data())))await once(writer.stdin,'drain')
 }
 writer.stdin.end()
 if((await completed)[0])throw Error('Video encoding failed for '+id)
 ffmpeg(['-i',movie,'-vf','fps='+fps+',tpad=stop_mode=clone:stop_duration=1,trim=end_frame='+totalFrames+',format=rgba,tile=3x2:color=black@0','-an','-c:v','libwebp',
  '-quality','95','-threads','2',output+'/'+id+'-%02d.webp'])
 ffmpeg(['-i',movie,'-vf','fps='+fps+',tpad=stop_mode=clone:stop_duration=1,trim=end_frame='+totalFrames,'-frames:v',String(totalFrames),'-an','-c:v','libx264','-threads','3','-crf','20','-pix_fmt','yuv420p',
  '-movflags','+faststart',videoFolder+'/'+id+'.mp4'])
 fs.unlinkSync(movie)
 console.log(id+': 30 seconds, '+totalFrames+' frames')
}

function drawCar(g,sheet,angle,scale,opacity=1){
 const phase=angle%16
 const view=phase>8?16-phase:phase
 g.save()
 g.globalAlpha=opacity
 g.translate(width/2,330)
 g.scale(phase>8?-scale:scale,scale)
 g.drawImage(sheet,view%3*560,Math.floor(view/3)*320,560,320,-280,-310,560,320)
 g.restore()
}

function recolor(rgba,mode){
 for(let i=0;i<rgba.length;i+=4){
  if(rgba[i+3]===0)continue
  const red=rgba[i],green=rgba[i+1],blue=rgba[i+2]
  const weight=smooth((Math.min(blue-red,(blue-green)*1.7)-9)/28)
  if(weight===0)continue
  const light=.25*red+.48*green+.27*blue
  const target=mode==='black'?[light*.72,light*.76,light*.81]:
   [light*1.29+17,light*.54,light*.72+4]
  for(let channel=0;channel<3;channel++)rgba[i+channel]+=(target[channel]-rgba[i+channel])*weight
 }
}

function prepareWrap(car){
 const recolored=mode=>{
  const canvas=createCanvas(car.width,car.height)
  const context=canvas.getContext('2d')
  context.drawImage(car,0,0)
  const image=context.getImageData(0,0,canvas.width,canvas.height)
  recolor(image.data,mode)
  context.putImageData(image,0,0)
  return canvas
 }
 return {black:recolored('black'),burgundy:recolored('burgundy')}
}

function drawPlatform(g){
 g.save()
 g.translate(width/2,321)
 g.scale(1,.155)
 const glow=g.createRadialGradient(0,0,60,0,0,301)
 glow.addColorStop(0,'#020712')
 glow.addColorStop(.86,'#10284b')
 glow.addColorStop(.94,'#103362')
 glow.addColorStop(.97,'#459eff')
 glow.addColorStop(1,'#419aff00')
 g.fillStyle=glow
 g.beginPath();g.arc(0,0,301,0,2*Math.PI);g.fill()
 g.restore()
}

function drawBeads(g,beat){
 let seed=93
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 g.globalAlpha=.7*(1-smooth((beat-7)/10))
 for(let i=0;i<200;i++){
  const x=100+random()*410
  const y=115+random()*137+beat*.6
  const radius=.5+random()**3*2
  g.fillStyle='#d0ecff'
  g.beginPath();g.ellipse(x,y,radius,radius*.65,0,0,Math.PI*2);g.fill()
 }
 g.globalAlpha=1
}

function drawShine(g,beat){
 const x=-140+890*smooth((beat-13)/18)
 const highlight=g.createLinearGradient(x-90,126,x+90,200)
 highlight.addColorStop(0,'#d0edff00')
 highlight.addColorStop(.5,'#d0edff52')
 highlight.addColorStop(1,'#d0edff00')
 g.fillStyle=highlight
 g.fillRect(0,0,width,height)
}

;(async()=>{
 fs.mkdirSync(output,{recursive:true})
 fs.mkdirSync(videoFolder,{recursive:true})
 const temp=fs.mkdtempSync(path.resolve('studio-render-'))
 try{
  for(const id of ids)await render(id,temp)
 }finally{
  for(const file of fs.readdirSync(temp))fs.unlinkSync(path.join(temp,file))
  fs.rmdirSync(temp)
 }
})().catch(error=>{console.error(error);process.exitCode=1})
