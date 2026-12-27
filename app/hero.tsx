"use client"
import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,ArrowDown} from 'lucide-react'
import './stories.css'
import {services} from './data'
import type {CarStage} from './car3d/car-stage'
import {scenes} from './car3d/scenes'

// Every service chapter is a 3D scene (see car3d/scenes.ts): the copy moves
// aside, the car comes to the centre and the work is done side by side with
// the installer's tools as the turntable turns.
const chapters=[
 ['ppf','PPF'],['ceramic','Ceramic'],['vinyl','Wraps'],['detailing','Detailing'],
 ['correction','Correction'],['tint','Glass tint'],['uv','UV tint'],
] as const
function Story({index}:{index:number}){
 const [id,tab]=chapters[index]
 const scene=scenes[id]
 const service=services.find(s=>s.id===id)!
 const section=useRef<HTMLElement>(null)
 const [finished,setFinished]=useState(false)
 const [unavailable,setUnavailable]=useState(false)
 const carMount=useRef<HTMLDivElement>(null)
 const [carReady,setCarReady]=useState(false)
 const [step,setStep]=useState(-1)
 useEffect(()=>{
  const el=section.current!
  const stage=el.firstElementChild as HTMLElement
  const progressBar=el.querySelector<HTMLElement>('.strip [aria-current]')!
  // The car is built when the chapter comes near and released once it has
  // left, so no more than two 3D views run at once.
  let car:CarStage|null=null,loading=0,disposed=false,lastStep=-2,failures=0
  const sequence={
   preload(){
    // After a lost context, try again on a later visit, a few times at most.
    if(car||loading||failures>2)return
    setUnavailable(false)
    const ticket=loading=Math.random()
    import('./car3d/car-stage').then(({createCarStage,carModels})=>{
     if(disposed||loading!==ticket)return
     loading=0
     try{
      car=createCarStage(carMount.current!,{mirror:innerWidth>760,lite:innerWidth<=760,effects:scene.effects,onReady:()=>{setCarReady(true);lastProgress=-1;schedule()},
       onStatus:text=>{
        if(!/could not|ran out/.test(text))return
        failures++;setUnavailable(true)
        if(/ran out/.test(text))sequence.release()
       }})
     }catch{setUnavailable(true);return}
     car.setPaint(scene.paint);car.setStripes(!!scene.stripes)
     car.load(carModels.find(model=>model.id===scene.model)!)
    }).catch(()=>setUnavailable(true))
   },
   release(){
    loading=0
    if(!car)return
    car.dispose();car=null
    setCarReady(false)
   },
   draw(progress:number){
    if(!car)return false
    const result=scene.apply(car,progress)
    el.style.setProperty('--focus',result.focus.toFixed(3))
    car.render()
    if(result.step!==lastStep){lastStep=result.step;setStep(result.step)}
    return result.finished
   },
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let frame=0,near=false,lastProgress=-1,finished=false
  // The sequence eases toward the scroll position instead of jumping to it,
  // so wheel steps and touch flicks play as continuous motion.
  let shown=-1,lastTime=0
  function update(time:number){
   frame=0
   if(!near)return
   const {top,bottom}=el.getBoundingClientRect()
   if(bottom<=0||top>=innerHeight){shown=-1;return}
   const goal=Math.max(0,Math.min(1,-top/Math.max(1,el.offsetHeight-stage.offsetHeight)))
   const elapsed=lastTime?Math.min(100,time-lastTime):16.7
   lastTime=time
   // Snap on first view, on jumps from links and when motion is reduced.
   if(shown<0||reduced.matches||Math.abs(goal-shown)>.25)shown=goal
   else shown+=(goal-shown)*(1-Math.pow(.82,elapsed/16.7))
   if(Math.abs(goal-shown)<.0005)shown=goal
   const progress=shown
   if(shown!==goal)schedule()
   else lastTime=0
   const showingResult=sequence.draw(progress)
   if(progress!==lastProgress){
    lastProgress=progress
    progressBar.style.setProperty('--played',String(Math.max(.04,progress)))
   }
   if(showingResult!==finished){
    finished=showingResult
    setFinished(finished)
   }
  }
  function schedule(){if(near&&!frame)frame=requestAnimationFrame(update)}
  const watcher=new IntersectionObserver(([entry])=>{
   near=entry.isIntersecting
   if(!near){sequence.release();return}
   sequence.preload()
   schedule()
  // Phones build only the chapter on screen, so one 3D view runs at a time.
  },{rootMargin:innerWidth<=760?'5% 0px':'75% 0px'})
  watcher.observe(el)
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('resize',schedule)
  return ()=>{
   disposed=true
   near=false
   watcher.disconnect()
   sequence.release()
   cancelAnimationFrame(frame)
   window.removeEventListener('scroll',schedule)
   window.removeEventListener('resize',schedule)
  }
 },[id])
 const work=scene.steps.length-1
 return <section ref={section} id={id} className="story story3d" aria-label={service.title}>
  <div className="stage">
   <div className="storyCopy">
    <div className="label"><i/>{scene.vehicle}</div>
    <h2>{service.title}</h2>
    <p>{finished?scene.result:scene.action}</p>
    <a className="more" href={'/services/'+id+'/'}>Explore {tab}<ArrowUpRight size={15}/></a>
   </div>
   <div className="car3d">
    <div ref={carMount} className="car3dCanvas" role="img" aria-label={scene.vehicle+' · '+(finished?scene.result:scene.action)}/>
    {!carReady&&!unavailable&&<span className="sequenceStatus" role="status">Loading the 3D car…</span>}
    {unavailable&&<img className="car3dPoster" src={'/studio/showcase-wide/'+id+'-poster.webp'} alt=""/>}
    {step>=0&&<div className="filmStep" aria-live="polite"><small>{step<work?`${tab} ${step+1}/${work}`:tab}</small>{scene.steps[step]}</div>}
   </div>
   <div className="storyFoot">
    <div className="shot"><ArrowDown size={14}/> Scroll to explore<a href={'#'+(chapters[index+1]?.[0]||'services')}>{index===6?'All services':'Next service'} <ArrowDown size={14}/></a></div>
    <div className="strip" aria-label="Jump to a service">{chapters.map(([key,label],n)=><a key={key} href={'#'+key} aria-current={n===index?'step':undefined}><small>0{n+1}</small>{label}</a>)}</div>
   </div>
  </div>
 </section>
}
export default function Hero(){
 return <><h1 className="sr-only">PPF2GO doorstep car care</h1>{chapters.map(([id],index)=><Story key={id} index={index}/>)}</>
}
