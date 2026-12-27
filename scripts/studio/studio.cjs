const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas')
const rigs=require('./studio-paths.cjs')
const fs=require('fs'),{spawn}=require('child_process'),{once}=require('events')
const encoder=require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe')
const ease=x=>(1-Math.cos(Math.PI*Math.max(0,Math.min(1,x))))/2
function position(path,t){
 const i=path.findIndex((p,n)=>n&&p[0]>=t)
 const a=path[i-1],b=path[i]
 const f=ease((t-a[0])/(b[0]-a[0]))
 return a.slice(1).map((v,k)=>v+(b[k+1]-v)*f)
}
const rnd=(x)=>Math.sin(x*927.13)*.5+.5
async function render(id){
 const rig=rigs[id],{anchor:[ax,ay],path,width}=rig
 const uv=id==='uv',ppf=id==='ppf',vinyl=id==='vinyl',glass=id==='tint',polish=id==='correction',brush=id==='detailing',coat=id==='ceramic'
 const file=k=>'art/studio/'+k+'.png'
 const photo=await loadImage(file(glass?'glass':id))
 const plate=await loadImage(file((glass?'glass':id)+'-plate'))
 const source=uv?await loadImage(file('glass')):photo
 const w=photo.width,h=photo.height
 const arm=createCanvas(1600,1100),a=arm.getContext('2d')
 a.translate(340,300)
 a.save();a.clip(new Path2D((uv?rigs.tint:rig).matte));a.drawImage(source,0,0);a.restore()
 // Continue the fabric past the camera edge. The blade remains rigid while
 // the wrist arcs along the curved panel.
 if(coat||brush||glass||uv){
  const [lo,hi]=coat?[1,90]:brush?[65,445]:[315,409]
  a.save()
  a.clip(new Path2D(coat?'M826 0H1200V-110L826 94Z':brush?'M825 60H1200V449H825Z':'M757 314L1180 405V529L757 409Z'))
  a.drawImage(source,source.width-10,lo,10,hi-lo,source.width-3,lo,414,hi-lo+122)
  a.restore()
  if(coat)a.drawImage(source,779,0,49,4,765,-162,112,163)
 }else if(!ppf){if(vinyl)a.drawImage(source,0,379,5,81,-260,378,260,82)
  else a.drawImage(source,0,0,5,83,-260,0,260,83)
  if(vinyl)a.drawImage(source,0,h-4,165,4,0,h,165,160)
  if(polish){a.drawImage(source,0,0,129,3,0,-193,129,193);a.drawImage(source,251,0,79,3,251,-193,79,193)}
 }
 const layer=createCanvas(w,h),b=layer.getContext('2d')
 const wet=createCanvas(w,h),d=wet.getContext('2d')
 const region=new Path2D(rig.region)
 d.clip(region)
 if(ppf){
  d.globalAlpha=.46;d.drawImage(photo,0,0);d.globalAlpha=1
  d.globalCompositeOperation='destination-out'
  d.lineWidth=12;d.stroke(new Path2D(rig.matte));d.fill(new Path2D(rig.matte))
  d.globalCompositeOperation='source-over'
 }else if(uv){
  d.globalAlpha=.36;d.drawImage(photo,0,0);d.globalAlpha=1
 }else if(coat||polish){
  d.fillStyle=polish?'#c5999d24':'#edf5ff18';d.fillRect(0,0,w,h)
 }
 if(!vinyl&&!uv){
  let seed=91
  const r=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let j=0;j<2900;j++){
   const x=120+r()*510,y=93+r()*365
   d.beginPath();d.arc(x,y,polish?28:brush?.8:r()*1.45,0,polish?.61:5)
   d.strokeStyle=polish?'#ebd0d524':coat?'#ecefff22':'#d2e3ec93'
   d.lineWidth=polish?.34:.64;d.stroke()
  }
 }
 const dest='public/studio/'+id
 const frames=24*(ppf?10:8)
 const proc=spawn(encoder,['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s','1152x648','-framerate','24','-i','-','-threads','4','-c:v','libx264','-preset','veryfast','-crf','18','-g','6','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart',dest+'.mp4'],{stdio:['pipe','inherit','inherit']})
 const done=once(proc,'close'),canvas=createCanvas(1152,648),g=canvas.getContext('2d')
 const base=createCanvas(w,h),bg=base.getContext('2d')
 bg.drawImage(plate,0,0,w,h)
 if(ppf){
  bg.save();bg.clip(new Path2D(rig.shoulder));bg.drawImage(photo,0,0);bg.restore()
 }
 if(uv){
  bg.save();bg.clip(new Path2D("M186 151 L490 62 L563 302 L212 384 Z"));bg.globalAlpha=.62;bg.drawImage(photo,0,0);bg.restore()
  bg.save()
  bg.clip(new Path2D('M483 64 Q518 -2 560 29 L633 71 L828 89 V200 L620 117 L559 97 L517 83 L495 89Z'))
  bg.drawImage(photo,0,0);bg.restore()
 }
 // Build the untreated surface separately so the installer and tool keep
 // their original colour. Clear it along the actual contact path.
 const before=createCanvas(w,h),pre=before.getContext('2d')
 pre.drawImage(wet,0,0)
 pre.globalCompositeOperation='destination-over'
 const grade={
  ppf:'contrast(65%) saturate(68%) brightness(82%)',
  ceramic:'contrast(72%) brightness(86%) saturate(75%)',
  vinyl:'saturate(8%) brightness(90%)',
  detailing:'contrast(70%) sepia(35%)',
  correction:'saturate(53%) contrast(60%)',
  tint:'brightness(145%) contrast(74%)',
  uv:'contrast(76%) sepia(24%) brightness(123%)'
 }
 if(uv||glass||brush)pre.clip(region)
 pre.filter=grade[id]
 pre.drawImage(base,0,0)
 for(let i=0;i<frames;i++){
  const t=i/(frames-1),q=t*Math.PI
  let [x,y,angle]=position(path,t)
  if(polish){x+=Math.sin(130*q)*1.3;y+=Math.cos(130*q)*1.4}
  if(brush){x+=Math.sin(39*q)*4;angle+=Math.cos(37*q)*1.4}
  const orbit=Math.sin(q),zoom=(glass||uv?1.48:ppf?1.045:polish?1.29:uv?1.18:1.105)+(ppf?.06:.15)*orbit
  const k=Math.max(1152/w,648/h)*zoom
  const fx=glass||uv?Math.max(576/k+7,Math.min(390,x+35)):ppf?w-576/k-7:Math.max(576/k+7,Math.min(w-576/k-7,w*.5+(x-w*.5)*.27+Math.sin(2*q)*10))
  const fy=glass||uv?Math.min(235,Math.max(190,y-32)):Math.max(324/k+8,Math.min(h-324/k-8,h*.5+(y-h*.5)*.23))
  g.setTransform(k,0,0,k,576-fx*k,324-fy*k)
  g.translate(fx,fy);g.rotate(.019*Math.sin(q*2));g.translate(-fx,-fy)
  g.drawImage(base,0,0)
  b.clearRect(0,0,w,h);b.drawImage(before,0,0)
  b.save();b.lineCap='round';b.lineJoin='round';b.globalCompositeOperation='destination-out'
  b.beginPath()
  for(let n=0;n<=i;n++){const [px,py]=position(path,n/(frames-1));b.lineTo(px,py)}
  b.strokeStyle='#000';b.lineWidth=width;b.filter='blur(7px)';b.stroke()
  b.restore()
  g.globalAlpha=1-ease((t-.44)/.55);g.drawImage(layer,0,0);g.globalAlpha=1
  if(coat||polish||glass||ppf){
   g.save();g.clip(region)
   g.translate(x,y+5);g.scale(1,-.53);g.rotate(angle*Math.PI/180)
   g.globalAlpha=coat?.18:.07
   g.drawImage(arm,-340-ax,-300-ay);g.restore()
  }
  g.save()
  g.translate(x,y);g.rotate(angle*Math.PI/180)
  const scale=1+(y-ay)*.00045
  g.scale(scale,scale)
  const shade=g.createRadialGradient(0,4,1,0,4,width*.76)
  shade.addColorStop(0,'#000c');shade.addColorStop(1,'#0000')
  g.fillStyle=shade;g.fillRect(-width,-width,2*width,2*width)
  if(ppf){
   // Pin elbow under sleeve and pivot at glove cuff.
   const theta=angle*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta)
   const dx=((634-x)*c+(210-y)*s)/scale-117
   const dy=((210-y)*c-(634-x)*s)/scale+11
   const length=Math.hypot(dx,dy)
   g.save();g.translate(117,-11);g.rotate(Math.atan2(dy,dx))
   g.clip(new Path2D(`M-8 -19 L0 -20 Q${length*.5} -22 ${length+5} -30 V32 Q${length*.5} 29 0 19 L-8 17 Z`))
   g.drawImage(photo,523,178,65,29,-10,-31,length+17,65)
   const skin=g.createLinearGradient(0,-20,0,25)
   skin.addColorStop(0,'#ffdebd44');skin.addColorStop(.5,'#42221100');skin.addColorStop(1,'#210c0399')
   g.fillStyle=skin;g.fillRect(-10,-31,length+18,65);g.restore()
  }
  g.drawImage(arm,-340-ax,-300-ay)
  g.restore()
  if(ppf){
   g.save();g.clip(new Path2D(rig.shoulder));g.drawImage(photo,0,0);g.restore()
  }
  if(i===0)fs.writeFileSync(dest+'.jpg',canvas.toBuffer('image/jpeg',94))
  if(!proc.stdin.write(Buffer.from(canvas.data())))await once(proc.stdin,'drain')
 }
 proc.stdin.end()
 if((await done)[0])throw Error(id)
 console.log(id,'ready')
}
fs.mkdirSync('public/studio',{recursive:true})
;(async()=>{for(const id of process.argv.length>2?process.argv.slice(2):Object.keys(rigs))await render(id)})()



