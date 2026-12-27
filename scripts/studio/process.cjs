const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs'),{spawn}=require('node:child_process'),{once}=require('node:events')
const ffmpeg=require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe')
const shots={
 ppf:[0,[[240,143],[407,127],[569,193],[380,212]],'#a5dbff50','#318dff13',3,62],
 ceramic:[1,[[296,147],[449,135],[568,182],[406,195]],'#ecf4ff24','#ff404010',3,55],
 vinyl:[0,[[265,197],[400,203],[400,287],[262,283]],'#bbbbdd12','#004cffe8',3,51],
 detailing:[2,[[212,119],[414,112],[520,157],[361,172]],'#effaffc9','#ffffff00',3,69],
 correction:[3,[[251,150],[405,144],[544,190],[386,197]],'#e7e3d63c','#00000000',3,101],
 tint:[0,[[189,81],[223,85],[255,128],[174,138]],'#c6e9ff40','#020e1baa',2,33],
 uv:[0,[[101,64],[143,64],[128,113],[81,101]],'#cdf4ff68','#7cbff215',2,23]
}
const W=1080,H=650,fps=24
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x))
const mix=(a,b,p)=>a+(b-a)*p
async function render(id,tools){
 const [type,points,wet,clean,rows,size]=shots[id]
 const car=await loadImage('art/real/'+id+'.jpg')
 const tool=tools[type],c=createCanvas(W,H),g=c.getContext('2d')
 const folder='public/process/'+id
 const proc=spawn(ffmpeg,['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-framerate','24','-i','-','-threads','4','-c:v','libx264','-crf','18','-preset','veryfast','-g','6','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart',folder+'.mp4'],{stdio:['pipe','inherit','inherit']})
 const done=once(proc,'close')
 const at=(u,v)=>[0,1].map(k=>mix(mix(points[0][k],points[1][k],u),mix(points[3][k],points[2][k],u),v))
 const [cx,cy]=at(.5,.5)
 const maxZoom=Math.min(3.65,420/(Math.max(...points.map(a=>a[0]))-Math.min(...points.map(a=>a[0]))))
 const zoom=id==='ppf'||id==='ceramic'||id==='correction'||id==='detailing'?1.93:maxZoom
 const path=p=>{
  let n=Math.min(rows-.0001,rows*p),row=Math.floor(n),f=n-row
  const v=ease(f/.78)
  const u=(row+.5+(row<rows-1?ease((f-.78)/.22):0))/rows
  return at(u,.045+.91*(row%2?1-v:v))
 }
 const overlay=createCanvas(1200,800),b=overlay.getContext('2d');b.scale(2,2)
 function clip(ctx){
  ctx.beginPath();points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();ctx.clip()
 }
 b.save();clip(b);b.fillStyle=wet;b.fillRect(0,0,600,400)
 let seed=12
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let k=0;k<1300;k++){
  const [x,y]=at(rand(),rand()),r=rand()*(type===2?3:1.1)+.125
  b.beginPath();b.arc(x,y,type===3?10:r,0,type===3?.7:Math.PI*2)
  b.strokeStyle=type===3?'#fff5':'#ffffff92';b.lineWidth=.17;b.stroke()
  if(type===2){b.fillStyle='#ffffff89';b.fill()}
 }
 b.restore()
 const layer=createCanvas(1200,800),l=layer.getContext('2d')
 const count=(id==='ppf'?12:9)*fps
 for(let frame=0;frame<count;frame++){
  const time=frame/(count-1),p=clamp((time-.12)/.77)
  const [x,y]=path(p)
  const amount=ease(time/.22)*(1-ease((time-.81)/.19))
  const scale=1.80*mix(1,zoom,amount)
  const focusX=mix(300,cx*.77+x*.23,amount),focusY=mix(200,cy*.78+y*.22,amount)
  g.setTransform(scale,0,0,scale,W/2-scale*focusX,H/2-scale*focusY)
  g.fillStyle='#060910';g.fillRect(-500,-500,1600,1400)
  g.drawImage(car,0,0,600,400)
  if(!frame)fs.writeFileSync(folder+'.jpg',c.toBuffer('image/jpeg',93))
  l.clearRect(0,0,1200,800);l.drawImage(overlay,0,0)
  l.save();l.scale(2,2);clip(l)
  const stroke=()=>{
   l.lineWidth=size*(type===3?.59:type===1?1.12:1.03);l.lineCap='round';l.lineJoin='round'
   l.beginPath()
   for(let k=0;k<=Math.ceil(180*p);k++)l.lineTo(...path(Math.min(p,k/180)))
   l.stroke()
  }
  l.globalCompositeOperation='destination-out';l.strokeStyle='#000';stroke()
  l.globalCompositeOperation='source-over';l.strokeStyle=clean;stroke();l.restore()
  g.drawImage(layer,0,0,600,400)
  const opacity=ease((time-.025)/.092)*(1-ease((time-.888)/.084))
  if(opacity>0){
   g.save();g.globalAlpha=opacity
   const lift=(1-opacity)*size*.45
   g.translate(x,y-lift)
   const theta=Math.atan2(points[1][1]-points[0][1],points[1][0]-points[0][0])
   g.rotate(theta+.045*Math.sin(p*24))
   const h=size*tool.height/tool.width
   g.fillStyle='#0007';g.beginPath();g.ellipse(0,1,size*(type===3?.27:.46),size*.088,0,0,Math.PI*2);g.fill()
   const dx=type===3?-.28:-.5,dy=[-.975,-.79,-.58,-.84][type]
   g.shadowColor='#0008';g.shadowBlur=7;g.shadowOffsetY=4
   g.drawImage(tool,dx*size,dy*h,size,h)
   g.restore()
  }
  if(!proc.stdin.write(Buffer.from(c.data())))await once(proc.stdin,'drain')
 }
 proc.stdin.end();if((await done)[0])throw Error(id)
 console.log('ready',id)
}
;(async()=>{
 fs.mkdirSync('public/process',{recursive:true})
 const assets=await loadImage('art/real/tools.png')
 const tools=[[10,130,610,350],[640,70,600,493],[12,643,602,600],[637,641,615,591]].map(([x,y,w,h])=>{
  const c=createCanvas(w,h);c.getContext('2d').drawImage(assets,x,y,w,h,0,0,w,h);return c
 })
 for(const id of process.argv.length>2?process.argv.slice(2):Object.keys(shots))await render(id,tools)
})()
