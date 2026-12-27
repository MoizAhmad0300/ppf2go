"use client"
import {useEffect,useRef,useState} from 'react'
import {carModels,finishes,createCarStage,type CarStage,type CarModelId,type Finish} from '../../car3d/car-stage'
import './car-lab.css'

const paints=[
 ['Black','#08090b'],['Gunmetal','#3a3f46'],['Pearl white','#e9ebee'],['Burgundy','#5a0f1c'],['Blue','#0d3b8c']
] as const

export default function CarLab(){
 const section=useRef<HTMLElement>(null)
 const holder=useRef<HTMLDivElement>(null)
 const stage=useRef<CarStage|null>(null)
 const [model,setModel]=useState<CarModelId>(carModels[0].id)
 const [status,setStatus]=useState('Loading the 3D model…')
 const [paint,setPaint]=useState<string>(paints[0][1])
 const [finish,setFinish]=useState<Finish>('Gloss')
 const [stripes,setStripes]=useState(true)
 const [film,setFilm]=useState(false)

 useEffect(()=>{
  const root=section.current!
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const car=createCarStage(holder.current!,{onStatus:setStatus,onReady:()=>schedule()})
  stage.current=car

  // Scroll sets a target angle; the turntable eases toward it each frame.
  let goal=0,angle=0,frame=0,visible=true
  function measure(){
   const distance=Math.max(1,root.offsetHeight-innerHeight)
   goal=Math.min(1,Math.max(0,-root.getBoundingClientRect().top/distance))
   if(reduced)angle=goal
   schedule()
  }
  function draw(){
   const wide=car.aspect>1
   car.setPose({
    turn:-.7+angle*Math.PI*2,
    // A slow dolly in and a slight rise as the car turns.
    distance:(wide?9.2:11.5)*(1-.1*Math.sin(angle*Math.PI)),
    height:1.25+.35*angle,
    // On wide screens the copy sits on the left, so frame the car right of centre.
    offset:wide?.13:0,
   })
   car.render()
  }
  function tick(){
   frame=0
   if(!visible)return
   const step=angle+(goal-angle)*.12
   angle=Math.abs(goal-step)<.0002?goal:step
   draw()
   if(angle!==goal)schedule()
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(tick)}
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)measure()})
  observer.observe(root)
  addEventListener('scroll',measure,{passive:true})
  addEventListener('resize',schedule)
  measure()
  return ()=>{
   cancelAnimationFrame(frame)
   removeEventListener('scroll',measure)
   removeEventListener('resize',schedule)
   observer.disconnect()
   car.dispose()
   stage.current=null
  }
 },[])

 useEffect(()=>{stage.current?.load(carModels.find(entry=>entry.id===model)!)},[model])

 useEffect(()=>{
  const car=stage.current
  if(!car)return
  car.setPaint(paint);car.setFinish(finish);car.setStripes(stripes)
  // The film preview shows the door piece half way in.
  car.setFilm(film?2.5:-1)
  car.render()
 },[paint,finish,stripes,film])

 const credit=carModels.find(item=>item.id===model)!
 return <section ref={section} className="carLab" aria-label="3D car turntable test">
  <div className="carLabStage">
   <div ref={holder} className="carLabCanvas" role="img" aria-label="Rotating 3D car on a turntable"/>
   <div className="carLabCopy">
    <div className="label"><i/>3D test</div>
    <h1>Turntable <em>preview.</em></h1>
    <p>Scroll to turn the car. Maker badges and number plates are hidden.</p>
    <h3>Car</h3>
    <div className="options">{carModels.map(entry=>
     <button key={entry.id} type="button" aria-pressed={model===entry.id} onClick={()=>setModel(entry.id)}>{entry.name}</button>)}</div>
    <h3>Paint</h3>
    <div className="carLabSwatches">{paints.map(([name,color])=>
     <button key={name} type="button" aria-label={name} title={name} aria-pressed={paint===color}
      style={{background:color}} onClick={()=>setPaint(color)}/>)}</div>
    <h3>Stripes</h3>
    <div className="options">
     <button type="button" aria-pressed={stripes} onClick={()=>setStripes(true)}>Blue twin</button>
     <button type="button" aria-pressed={!stripes} onClick={()=>setStripes(false)}>None</button>
    </div>
    <h3>Film finish</h3>
    <div className="options">{(Object.keys(finishes) as Finish[]).map(name=>
     <button key={name} type="button" aria-pressed={finish===name} onClick={()=>setFinish(name)}>{name}</button>)}
     <button type="button" aria-pressed={film} onClick={()=>setFilm(!film)}>Film edge</button></div>
    {status&&<p role="status">{status}</p>}
    <p className="carLabCredit">3D model: <a href={credit.source} target="_blank" rel="noreferrer">{credit.credit}</a>, CC BY 4.0</p>
   </div>
   <p className="carLabHint">Scroll to turn ↓</p>
  </div>
 </section>
}
