const sharp=require('sharp'),fs=require('fs'),{spawn}=require('child_process')
async function render(){
 const sources=fs.readdirSync('art').filter(f=>f.endsWith('.png')).sort()
 await sharp('art/'+sources[1]).webp({quality:93}).toFile('public/car.webp')
 for(const [i,n] of ['film','water','buff','tint'].entries())
 await sharp('art/'+sources[0]).extract({left:768*(i%2)+4,top:512*Math.floor(i/2)+4,width:760,height:504}).webp({quality:90}).toFile('public/'+n+'.webp')
 const enc=spawn(require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'),['-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','-','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-g','4','-bf','0','-movflags','+faststart','public/drive.mp4'],{stdio:['pipe','inherit','inherit']})
 const smooth=t=>t*t*(3-2*t)
 for(let i=0;i<=144;i++){
 const t=smooth(Math.min(i/104,1)),lift=165*(1-t),shift=80*(1-t)
 const strips=[]
 for(let j=0;j<88;j++){
 function surface(v){
 let y=338+158*v, curl=Math.max(0,(v-t)/(1.001-t))
 let z=lift*Math.pow(curl,1.6),left=755-167*v+shift*curl,right=1100-196*v+shift*curl
 return [left,y-z,right,y-z-6*Math.sin(v*Math.PI)-curl*18, curl]
 }
 let [x,y,r,s,c]=surface(j/88),[a,b,d,e]=surface((j+1)/88)
 let shine=Math.pow(Math.max(0,Math.cos(c*8+t*4)),12)
 strips.push(`<path d="M${x} ${y} Q${(x+r)/2} ${s+7} ${r} ${s} L${d} ${e} Q${(a+d)/2} ${e+7} ${a} ${b}Z" fill="rgb(${Math.round(40+210*shine)},${Math.round(142+104*shine)},255)" stroke="#abdeff" stroke-width=".4" opacity="${.24+.42*shine}"/>`)
 if(j===87) strips.push(`<path d="M${a} ${b} Q${(a+d)/2} ${e+7} ${d} ${e}" fill="none" stroke="white" stroke-width="2"/>`)
 }
 const svg=Buffer.from(`<svg width="1672" height="941" xmlns="http://www.w3.org/2000/svg"><g opacity="${Math.min(1,i/18,(144-i)/32)}">${strips.join('')}</g></svg>`)
 let frame=await sharp('public/car.webp').composite([{input:svg}]).jpeg({quality:96}).toBuffer()
 const w=Math.round(1672-580*Math.sin(i/144*Math.PI)**2), h=Math.floor(w*9/16)
 frame=await sharp(frame).extract({left:Math.floor((1672-w)*.37),top:Math.floor((941-h)*.45),width:w,height:h}).resize(1440,810).jpeg({quality:95}).toBuffer()
 if(!enc.stdin.write(frame))await require('events').once(enc.stdin,'drain')
 }
 enc.stdin.end()
}
render()
