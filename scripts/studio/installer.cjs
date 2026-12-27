const sharp=require('sharp')
const width=828,height=460
// Back centre, print width and shoulder angle for each camera angle.
const placements=[[650,130,138,1],[682,287,204,-12],[653,171,143,-17],[727,195,150,0]]
async function uniform(i){
 const [cx,cy,w,angle]=placements[i]
 const base=await sharp('art/scenes/mustang.png').extract({left:4+836*(i%2),top:5+470*Math.floor(i/2),width,height}).removeAlpha().raw().toBuffer()
 const logo=await sharp('public/brand/logo.png').extract({left:165,top:116,width:1604,height:606}).removeAlpha().resize(w).raw().toBuffer()
 const h=Math.round(logo.length/(3*w)),theta=angle*Math.PI/180
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=Math.round((x-cx)*Math.cos(theta)+(y-cy)*Math.sin(theta)+w/2)
  const v=Math.round((y-cy)*Math.cos(theta)-(x-cx)*Math.sin(theta)+h/2+Math.sin(u/w*6)*w*.009)
  if(u<0||u>=w||v<0||v>=h)continue
  const j=(u+v*w)*3,k=(y*width+x)*3
  const opacity=1-logo[j]/255,blue=(logo[j+2]-logo[j])/255
  const light=Math.min(1,.79+base[k]/160)
  for(let c=0;c<3;c++)base[k+c]=Math.min(255,base[k+c]*(1-opacity)+light*(245*opacity-[223,122,0][c]*blue))
 }
 return base
}
async function applicator(){
 const hand=await sharp('art/scenes/installer1.png').resize(960,320).ensureAlpha().raw().toBuffer()
 const wet=await sharp('public/water.webp').resize(width,height).removeAlpha().raw().toBuffer()
 const paint=await sharp(wet,{raw:{width,height,channels:3}}).blur(22).raw().toBuffer()
 return (frame,p)=>{
  const edge=Math.round(680-660*p),top=Math.round(65+10*Math.sin(p*Math.PI))
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const k=(x+width*y)*3,dx=x-edge,dy=y-top
   const j=(dx+122+960*dy)*4
   const a=dx>=-122&&dy>=0&&dy<320?hand[j+3]/255:0
   const band=Math.min(1,Math.max(0,(127-Math.abs(dy-160))/9))
   const wipe=dx>=0?band:0
   const rim=dx<0&&dx>-12?band*60*Math.sin(-dx*.26):0
   const shadow=dx>-8&&Math.abs(dy-167)<129?.66:1
   for(let c=0;c<3;c++){
    const value=(wet[k+c]*(1-wipe)+paint[k+c]*.78*wipe+rim)*shadow
    frame[k+c]=Math.min(255,(1-a)*value+(a?hand[j+c]*a:0))
   }
  }
 }
}
module.exports={uniform,applicator}


