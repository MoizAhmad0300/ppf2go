const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas')

const toolShapes={
 tint:['glass',760,'M439 226 L550 208 Q555 208 558 216 L571 245 Q596 240 620 249 Q644 260 663 279 L634 336 Q606 337 580 326 L539 313 L519 306 L482 307 Z',504,225,.22],
 ppf:['ppf',440,'M203 94 L226 82 Q238 72 250 79 L272 89 L282 99 L274 111 L251 108 L229 109 L217 119Z',210,105,.88],
 vinyl:['vinyl',440,'M113 158 Q136 120 160 111 L204 108 L214 97 L273 118 Q278 121 271 138 L253 178 Q252 185 243 182 L194 165 Q158 181 130 185Z',262,139,.36],
 ceramic:['ceramic',440,'M240 97 L264 90 Q276 56 301 50 Q339 44 372 49 L376 78 Q353 95 319 106 L317 112 L259 126 L241 119Z',278,119,.37],
 detailing:['detailing',440,'M200 165 Q221 145 261 130 L292 111 Q267 84 307 54 L340 37 L374 73 Q354 93 355 115 L353 181 L325 192 Q309 173 296 145 L270 155 Q241 191 214 198Z',223,176,.35],
 correction:['correction',440,'M108 31 Q120 20 142 23 L149 8 Q172 0 185 14 L192 29 L188 42 Q210 48 213 63 Q214 78 184 92 L152 101 Q136 99 138 85 L132 66 L113 65 Z',177,89,.57]
}

const tintFront=[
 ['M136 132 Q173 103 214 85 Q270 76 346 80 L308 139 Q223 143 136 132Z',[201,114],[291,115],[-26,-87]],
 ['M339 132 Q355 91 390 86 L410 140 L373 145 L359 128Z',[362,114],[394,124],[18,-99]],
 ['M402 85 Q442 88 459 107 L471 129 Q449 137 424 139Z',[419,107],[450,121],[87,-72]],
 ['M267 102 Q343 78 403 103 L461 137 Q387 142 305 134Z',[306,114],[415,123],[52,-77]]
]
const uvFront=[
 ['M162 112 Q202 78 233 62 Q295 55 352 55 L310 117Z',[212,100],[306,94],[-26,-82]],
 ['M324 112 Q347 69 382 58 L388 94 L368 102Z',[350,90],[374,89],[7,-75]],
 ['M393 58 Q447 63 475 81 L486 102 Q459 113 423 115 L403 110Z',[418,87],[464,97],[76,-64]],
 ['M286 72 Q365 60 425 65 Q459 77 485 115 L324 111Z',[330,87],[447,99],[49,-62]]
]

const surfaces={
 // Full outer body, front to back: bonnet, bumper, fender, mirror, door,
 // rear quarter and roof.
 ppf:[
  ['M62 153 Q139 130 243 132 L301 146 Q261 168 220 183 Q132 183 49 181Z',[102,164],[240,154],[-36,-74]],
  ['M36 202 L160 199 L169 239 L143 247 L35 245Z',[57,224],[130,217],[-49,41]],
  ['M238 174 Q285 149 332 143 L346 156 L359 179 Q312 168 283 205 L258 223 L248 202Z',[277,189],[326,168],[52,-58]],
  ['M386 124 Q404 121 419 126 L418 141 L385 142Z',[390,133],[414,134],[30,-40]],
  ['M362 147 Q410 140 452 136 L457 250 L372 261 Q362 230 360 200Z',[378,205],[444,195],[40,-60]],
  ['M452 136 Q490 132 522 131 L537 164 L531 186 Q500 176 482 190 Q466 210 462 250 L457 250Z',[468,170],[520,160],[60,-50]],
  ['M238 94 Q290 80 380 80 Q420 82 442 92 Q392 88 330 89 Q282 90 238 94Z',[262,91],[418,88],[0,-60]]
 ],
 vinyl:[
  ['M8 202 Q71 181 182 176 L181 219 L176 285 H147 Q163 236 119 219 Q80 203 46 239 L17 245Z',[36,210],[155,200],[-61,-56]],
  ['M181 186 L383 181 Q385 221 374 281 L176 284Z',[215,224],[354,208],[-1,-65]],
  ['M384 179 L541 174 L547 231 L515 235 Q466 196 409 231 L389 278 L368 282Z',[410,205],[520,198],[57,-55]]
 ],
 ceramic:[
  ['M54 163 Q119 140 174 147 Q262 153 343 145 L288 179 L146 190 L66 185Z',[109,165],[272,163],[0,0]],
  ['M347 163 L463 146 L478 221 L341 251Z',[366,193],[447,198],[0,0]]
 ],
 correction:[
  ['M59 148 Q170 133 227 133 Q305 136 363 151 L293 166 L150 158Z',[104,147],[286,150],[0,0]],
  ['M337 177 Q404 154 492 147 L486 183 L362 237 L352 209Z',[370,198],[455,177],[0,0]]
 ],
 detailing:[
  ['M43 148 L139 125 L278 131 L282 152 L247 175 L87 187 L47 178Z',[75,156],[231,148],[0,0]],
  ['M345 159 Q416 136 488 125 L491 215 L347 258Z',[376,196],[463,174],[0,0]]
 ]
}

const fittedFilm=['tint','uv','ppf','vinyl']
const ease=progress=>{const t=Math.max(0,Math.min(1,progress));return t*t*(3-2*t)}

async function prepareTool(id){
 const [file,width,path,anchorX,anchorY,scale]=toolShapes[id==='uv'?'tint':id]
 const image=await loadImage('art/studio/'+file+'.png')
 const height=Math.round(image.height/image.width*width)
 const canvas=createCanvas(width,height)
 const g=canvas.getContext('2d')
 g.clip(new Path2D(path))
 g.drawImage(image,0,0,width,height)
 return {canvas,anchorX,anchorY,scale}
}

function drawWork(g,id,assets,frame){
 const glass=id==='tint'||id==='uv'
 const rear=glass&&frame>=150
 const angle=id==='vinyl'?4:rear?Math.min(6,2+Math.floor((frame-150)/4)):2
 const scale=.89
 g.save()
 g.translate(304-280*scale,330-310*scale)
 g.scale(scale,scale)
 drawView(g,assets.base,angle)
 const panels=glass?(id==='tint'?tintFront:uvFront):surfaces[id]
 if(glass&&rear&&angle!==6){g.restore();return}

 const work=rear?[[panels[3],168,212]]:panels.slice(0,glass?3:panels.length).map((panel,index,list)=>{
  const first=glass?17:23
  const span=(glass?129:185)/list.length
  return [panel,first+index*span,first+(index+1)*span]
 })

 for(const [[outline,start,end,offset],from,to] of work){
  const progress=(frame-from)/(to-from)
  const path=new Path2D(outline)
  const film=fittedFilm.includes(id)
  const attach=film?ease(progress/.54):1
  const swipe=ease((progress-(film?.54:.18))/(film?.38:.74))

  // Clean glass is lighter before tint. Paint and trim retain their original
  // texture under the remaining haze while the applicator clears a path.
  g.save()
  g.clip(path)
  if(id==='vinyl'){
   if(attach>=1)drawView(g,assets.finish,angle)
  }else{
   const tint=id==='tint'
   const remaining=1-swipe
   g.fillStyle=tint?'#adc0d861':glass?'#adc0d820':'#b7c4ca38'
   if(!film&&progress>0){
    const edge=start[0]+(end[0]-start[0])*swipe-10
    g.fillRect(edge,0,560-edge,320)
   }else if(remaining>0){
    g.globalAlpha=remaining
    g.fillRect(0,0,560,320)
    g.globalAlpha=1
   }
   if(tint&&attach>0){
    g.fillStyle='#030908'
    g.globalAlpha=.24*attach+.12*swipe
    g.fillRect(0,0,560,320)
   }
  }
  g.restore()

  if(film&&progress>0&&attach<1){
   drawFilm(g,path,assets,angle,id,start,offset,attach)
  }
  if(film&&attach===1&&swipe<1&&progress>0){
   g.save()
   g.globalAlpha=(1-swipe)*.7
   g.strokeStyle='#b7d6ed'
   g.lineWidth=1.1
   g.stroke(path)
   g.restore()
  }
  if(progress>(film?.49:.12)&&progress<.995){
   const contact=film?.54:.18
   const entry=1-ease((progress-(contact-.06))/.10)
   const exit=ease((progress-.9)/.09)
   drawTool(g,assets.tool,start,end,swipe,entry,exit)
  }
 }
 g.restore()
}

function drawView(g,sheet,angle){
 g.drawImage(sheet,angle%3*560,Math.floor(angle/3)*320,560,320,0,0,560,320)
}

function drawFilm(g,path,assets,angle,id,anchor,offset,attach){
 g.save()
 g.translate(offset[0]*(1-attach),offset[1]*(1-attach))
 g.translate(...anchor)
 g.rotate(-.10*(1-attach))
 g.translate(-anchor[0],-anchor[1])
 g.globalAlpha=ease(attach*6)
 g.save()
 g.clip(path)
 if(id==='vinyl'){
  drawView(g,assets.finish,angle)
 }else{
  const reflection=g.createLinearGradient(anchor[0]-38,anchor[1]-36,anchor[0]+38,anchor[1]+22)
  reflection.addColorStop(0,id==='tint'?'#263548de':'#c1e6ff70')
  reflection.addColorStop(.42,id==='tint'?'#101520ec':'#6ca0c72e')
  reflection.addColorStop(.56,'#c6e7f6a8')
  reflection.addColorStop(.65,id==='tint'?'#202e3be0':'#376a9340')
  reflection.addColorStop(1,id==='tint'?'#11151bd7':'#a2c4d95f')
  g.fillStyle=reflection
  g.fillRect(0,0,560,320)
 }
 g.restore()
 g.strokeStyle=id==='vinyl'?'#ec9cb5':'#a8c8e0'
 g.lineWidth=1.35
 g.stroke(path)
 g.restore()
}

function drawTool(g,tool,start,end,swipe,entry,exit){
 const x=start[0]+(end[0]-start[0])*swipe
 const y=start[1]+(end[1]-start[1])*swipe
 const angle=Math.atan2(end[1]-start[1],end[0]-start[0])
 g.save()
 g.globalAlpha=(1-entry)*(1-exit)
 g.translate(x+exit*12-entry*14,y-entry*17-exit*12)
 g.fillStyle='#0006'
 g.beginPath();g.ellipse(1,3,13,4,angle,0,Math.PI*2);g.fill()
 g.rotate(angle*.8)
 g.scale(tool.scale,tool.scale)
 g.drawImage(tool.canvas,-tool.anchorX,-tool.anchorY)
 g.restore()
}

module.exports={prepareTool,drawWork}
