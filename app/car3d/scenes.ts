import type {CarStage,CarModelId,PathName,Look,Effect} from './car-stage'

// One scene per service. Each scene reads the scroll position (0 to 1) and
// sets the car's pose, the paint and glass effects and the tools for that
// moment, so scrolling back and forth replays it exactly.
//
// Shared rhythm: the copy moves aside and the car comes to the centre nose
// first. Each step works on the side that faces the camera, then the
// turntable turns a quarter to the next side. At the end the car steps back
// to its opening view and the copy returns with the result.

export type SceneFrame={focus:number,step:number,finished:boolean}
export type Scene={
 id:string,model:CarModelId,paint:string,stripes?:boolean,effects?:Effect[],
 vehicle:string,action:string,result:string,steps:string[],
 apply(stage:CarStage,progress:number):SceneFrame,
}

export const smooth=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
const START=-.7,FRONT=.9 // turntable angles: opening view, nose to camera
const sidePaths:PathName[]=['front','right','rear','left','roof']
const glassPaths:PathName[]=['windshield','glassRight','rearGlass','glassLeft']

// faces: which side each step works on (0 nose, 1 right, 2 tail, 3 left,
// 4 roof with the nose round again). The steps share .12 to .77 of the
// scroll; in each, the work takes the first 70% and the turn the rest.
function timeline(progress:number,faces:number[]){
 const n=faces.length
 const enter=smooth(progress/.12),leave=smooth((progress-.84)/.13)
 const t=Math.min(n,Math.max(0,(progress-.12)/.65*n))
 const i=Math.min(n-1,Math.floor(t)),u=t>=n?1:t-i
 const angle=(face:number)=>FRONT+face*Math.PI/2
 const w=Math.min(1,u/.7)
 let turn=START+(angle(faces[0])-START)*enter
 if(progress>=.12){
  const from=angle(faces[i]),to=i<n-1?angle(faces[i+1]):from
  turn=from+(to-from)*smooth((u-.7)/.3)
 }
 const last=angle(faces[n-1])
 if(leave>0)turn=last+(START+Math.ceil((last-START)/(Math.PI*2)-.5)*Math.PI*2-last)*leave
 const lift=faces[i]===4?smooth((t-(n-1)+.4)/.5)*(1-smooth((progress-.8)/.06)):0
 return {focus:enter*(1-leave),turn,lift,i,w,t,n,
  working:progress>=.12&&t<n&&u<.7,done:t>=n,face:faces[i]}
}
type Timeline=ReturnType<typeof timeline>

function orbitPose(stage:CarStage,tl:Timeline,progress:number){
 const wide=stage.aspect>1
 // Far enough that the car fits the width on narrow screens; closer while
 // the work goes on, so the car grows, then it steps back.
 const fit=2.45/(Math.tan(15*Math.PI/180)*stage.aspect)
 stage.setPose({turn:tl.turn,distance:Math.max(9.6,fit)*(1-(wide?.18:.02)*tl.focus),
  height:1.3+.35*progress+2.4*tl.lift,offset:wide?.13*(1-tl.focus):0,inside:undefined})
}
// A tool fades in at the start of its stroke and lifts away at the end.
const lift=(s:number)=>.12*(1-smooth(s/.12))+.12*smooth((s-.9)/.1)
const frame=(tl:Timeline,progress:number):SceneFrame=>({focus:tl.focus,
 step:progress<.13||progress>.86?-1:Math.min(tl.n,Math.floor(tl.t)),finished:progress>.8})

// Film fitted in pieces (PPF, vinyl, tint, UV): slip solution, the piece
// flies onto the panel, then the squeegee pushes the water out.
function fitPieces(stage:CarStage,tl:Timeline,progress:number,path:PathName,heat=false){
 if(!tl.working)return
 if(tl.w<.38){
  const s=.15+tl.w*1.6
  const placed=stage.placeTool('sprayBottle',path,s,{lift:.02,scale:.6})
  if(placed)stage.sprays.mist.update(placed.nozzle,placed.sample.position,progress*60,{spread:.22})
 }
 if(tl.w>.52){
  const s=(tl.w-.52)/.48
  stage.placeTool('squeegee',path,s,{lift:lift(s)})
 }
 if(heat&&tl.w>.78){
  // Heat sets the vinyl into recesses and along the edges.
  const s=Math.min(1,.82+(tl.w-.78)*.8)
  const placed=stage.placeTool('heatGun',path,s,{lift:.03})
  if(placed)stage.sprays.heat.update(placed.nozzle,placed.sample.position,progress*80,{spread:.06})
 }
}

const ppf:Scene={id:'ppf',model:'porsche-911-gt3',paint:'#08090b',stripes:true,
 vehicle:'Black sports coupe',
 action:'Slip solution first, then cut film goes on side by side as the car turns: the bonnet and bumper, the right side, the rear, the left side and finally the roof. A squeegee pushes the water out of each piece.',
 result:'Clear film protects the black paint while keeping its deep gloss.',
 steps:['Bonnet and front bumper','Right side','Rear','Left side','Roof','Full body sealed'],
 apply(stage,progress){
  const tl=timeline(progress,[0,1,2,3,4])
  orbitPose(stage,tl,progress)
  stage.hideTools()
  stage.setLook({film:tl.done?5:progress<.12?0:tl.i+Math.min(1,tl.w/.6)})
  fitPieces(stage,tl,progress,sidePaths[tl.face])
  return frame(tl,progress)
 }}

const ceramic:Scene={id:'ceramic',effects:['rain'],model:'ford-mustang-gt500',paint:'#0d3b8c',
 vehicle:'Deep blue muscle coupe',
 action:'A suede applicator spreads the coating in overlapping passes, one panel at a time. Fresh coating flashes as it levels, then cures to a glassy finish.',
 result:'Water beads on the coated paint and rolls off the surface.',
 steps:['Bonnet and front bumper','Right side','Rear','Left side','Roof','Water test'],
 apply(stage,progress){
  const tl=timeline(progress,[0,1,2,3,4])
  orbitPose(stage,tl,progress)
  stage.hideTools()
  const rain=smooth((progress-.76)/.06)
  stage.setLook({workMode:'coat',work:tl.done?5:progress<.12?0:tl.i+(tl.working?tl.w*.999:.999),reveal:.12+tl.w*2.6,rain})
  if(tl.working)stage.placeTool('applicator',sidePaths[tl.face],tl.w,{lift:lift(tl.w)})
  if(progress>.72&&progress<.86){
   // A rinse from above: the water gathers into beads.
   const top=stage.sample('roof',.5)
   const from=top.position.clone();from.y+=1.6
   stage.sprays.rain.update(from,top.position,progress*90,{spread:2.6,gravity:.2})
  }
  return frame(tl,progress)
 }}

const vinyl:Scene={id:'vinyl',model:'porsche-911-gt3',paint:'#e9ebee',
 vehicle:'White sports coupe',
 action:'Burgundy vinyl goes on panel by panel. A felt squeegee lays each piece down and a heat gun sets it into the recesses and along the edges.',
 result:'Burgundy vinyl follows every contour of the body.',
 steps:['Bonnet and front bumper','Right side','Rear','Left side','Roof','Full colour change'],
 apply(stage,progress){
  const tl=timeline(progress,[0,1,2,3,4])
  orbitPose(stage,tl,progress)
  stage.hideTools()
  stage.setLook({film:tl.done?5:progress<.12?0:tl.i+Math.min(1,tl.w/.55),wrap:'#5a0f1c',filmColor:'#7a1426',filmOpacity:.9})
  fitPieces(stage,tl,progress,sidePaths[tl.face],true)
  return frame(tl,progress)
 }}

const detailing:Scene={id:'detailing',effects:['dirt','rain','dust'],model:'toyota-supra',paint:'#e9ebee',
 vehicle:'White sports coupe',
 action:'Snow foam loosens the road grime and a pressure rinse carries it away. The paint is dried by hand, then the cabin is vacuumed and the dashboard cleaned.',
 result:'Clean paint outside, fresh seats and a dust-free dashboard inside.',
 steps:['Snow foam','Pressure rinse','Hand dry','Interior vacuum','Dashboard and trim','Clean inside and out'],
 apply(stage,progress){
  const tl=timeline(progress,[0,1,2,2,2])
  orbitPose(stage,tl,progress)
  stage.hideTools()
  const {i,w}=tl,H=stage.size.y,F=stage.front
  const step=progress<.12?-1:tl.done?5:i
  const look:Partial<Look>={
   dirt:1,foam:step<0?0:step===0?w:1,
   rinse:step<1?-1:step===1?w:1,
   // Rinse water stays on the paint as drops until the towel dries it.
   rain:step===1?smooth(w*2-.6)*.8:step===2?.8*(1-w):0,
   dust:1,dustDone:step<3?-1:step===3?w*.999:step===4?1+w*.999:2,
   reveal:.1+w*1.1,
  }
  if(tl.working){
   if(i===0){
    const placed=stage.placeTool('foamCannon','front',.5)
    const target=stage.sample(sidePaths[[0,1,3][Math.floor(w*2.99)]],w*3%1).position
    if(placed)stage.sprays.foam.update(placed.nozzle,target,progress*25,{spread:.5,gravity:.05})
   }
   if(i===1){
    const placed=stage.placeTool('washer','right',w,{lift:.05})
    if(placed)stage.sprays.water.update(placed.nozzle,placed.sample.position,progress*90,{spread:.18})
   }
   if(i===2)stage.placeTool('microfiber','rear',w,{lift:lift(w)})
   // In the cabin the tools are shown nearer life size.
   if(i===3)stage.placeTool('vacuum','seats',w,{lift:.01,scale:.4})
   if(i===4){
    if(w<.4){
     const placed=stage.placeTool('sprayBottle','dash',.2+w,{lift:.02,scale:.18})
     if(placed)stage.sprays.mist.update(placed.nozzle,placed.sample.position,progress*60,{spread:.12})
    }
    stage.placeTool(w<.55?'brush':'microfiber','dash',w,{lift:.005,scale:.28})
   }
  }
  stage.setLook(look)
  // Into the cabin for the last two steps: first from the windshield
  // looking back down at the seats, then from between the seats looking
  // forward at the dashboard.
  const inside=smooth((tl.t-2.72)/.28)*(1-smooth((progress-.79)/.05))
  if(inside>0){
   const q=smooth((tl.t-3.82)/.3)
   const mix=(a:number[],b:number[])=>a.map((v,k)=>v+(b[k]-v)*q) as [number,number,number]
   const from=mix([0,H*.8,F*.16],[0,H*.78,-F*.42])
   const to=mix([0,H*.25,-F*.45],[0,H*.55,F*.9])
   stage.setPose({inside:{from,to,mix:inside}})
  }
  return frame(tl,progress)
 }}

const correction:Scene={id:'correction',effects:['swirl'],model:'chevrolet-silverado',paint:'#0a0b0d',
 vehicle:'Black pickup',
 action:'Under the studio lights, fine swirl marks show in the clear coat. A dual-action polisher works each panel until the reflections are clean.',
 result:'With the swirl marks gone, the black paint reflects clean lines.',
 steps:['Bonnet and front bumper','Right side','Rear','Left side','Roof','Swirl-free finish'],
 apply(stage,progress){
  const tl=timeline(progress,[0,1,2,3,4])
  orbitPose(stage,tl,progress)
  stage.hideTools()
  stage.setLook({swirl:1,workMode:'polish',work:tl.done?5:progress<.12?0:tl.i+(tl.working?tl.w*.999:.999),reveal:.15+tl.w*2.5})
  if(tl.working)stage.placeTool('polisher',sidePaths[tl.face],tl.w,{lift:lift(tl.w)*.6,spin:progress*900})
  return frame(tl,progress)
 }}

const tint:Scene={id:'tint',effects:['glass'],model:'toyota-supra',paint:'#e9ebee',
 vehicle:'White sports coupe',
 action:'Each window is sprayed with slip solution, the cut film is laid on and a squeegee presses it flat: windshield, right windows, rear window and left windows.',
 result:'The darker glass gives the cabin privacy and keeps it cooler.',
 steps:['Windshield','Right windows','Rear window','Left windows','Privacy and heat control'],
 apply(stage,progress){
  const tl=timeline(progress,[0,1,2,3])
  orbitPose(stage,tl,progress)
  stage.hideTools()
  stage.setLook({glass:tl.done?4:progress<.12?0:tl.i+Math.min(1,tl.w/.55),glassTint:.85,glassColor:'#07090c',filmColor:'#1b222b',filmOpacity:.45})
  fitPieces(stage,tl,progress,glassPaths[tl.face])
  return frame(tl,progress)
 }}

const uv:Scene={id:'uv',effects:['glass'],model:'porsche-911-gt3',paint:'#b9bec5',
 vehicle:'Silver sports coupe',
 action:'Clear UV film goes on each window in turn. It keeps the glass looking factory clear while it filters the ultraviolet light.',
 result:'UV light is filtered and the view through the glass stays clear.',
 steps:['Windshield','Right windows','Rear window','Left windows','UV filtered, view clear'],
 apply(stage,progress){
  const tl=timeline(progress,[0,1,2,3])
  orbitPose(stage,tl,progress)
  stage.hideTools()
  stage.setLook({glass:tl.done?4:progress<.12?0:tl.i+Math.min(1,tl.w/.55),glassTint:.16,glassColor:'#9fb6ff',glassSheen:1,filmColor:'#b8a6ff',filmOpacity:.32})
  fitPieces(stage,tl,progress,glassPaths[tl.face])
  if(progress>.72&&progress<.86){
   // Ultraviolet light from above stops at the filmed glass.
   const glass=stage.sample('windshield',.5)
   const from=glass.position.clone();from.x+=1.2;from.y+=2.4;from.z+=stage.front*1.4
   stage.sprays.uv.update(from,glass.position,progress*60,{spread:1.2})
  }
  return frame(tl,progress)
 }}

export const scenes:Record<string,Scene>={ppf,ceramic,vinyl,detailing,correction,tint,uv}
