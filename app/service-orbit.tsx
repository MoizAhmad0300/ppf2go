"use client"
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight} from 'lucide-react'
import {services} from './data'
import './service-orbit.css'
import {warmNativeService as warmService} from './native-sequence'

const order=['ppf','ceramic','vinyl','detailing','correction','tint','uv']
const cards=order.map(id=>services.find(service=>service.id===id)!)
const turn=2*Math.PI

export default function ServiceOrbit(){
 const section=useRef<HTMLElement>(null)
 const track=useRef<HTMLDivElement>(null)
 const touchStart=useRef<number|null>(null)
 const swipe=useRef(false)
 const gestureFrame=useRef(0)
 const offsetRef=useRef(0)
 const [scrollPosition,setScrollPosition]=useState(0)
 const [offset,setOffset]=useState(0)

 function moveTo(value:number){
  offsetRef.current=value
  setOffset(value)
 }

 useEffect(()=>{
  const root=section.current!
  const stage=root.firstElementChild as HTMLElement
  const target=track.current!
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  let frame=0
  let active=false

  function measure(){
   frame=0
   if(!active||reduced.matches)return
   const distance=Math.max(1,root.offsetHeight-stage.offsetHeight)
   const progress=Math.min(1,Math.max(0,-root.getBoundingClientRect().top/distance))
   setScrollPosition(progress*cards.length)
  }
  function schedule(){
   if(active&&!frame)frame=requestAnimationFrame(measure)
  }
  function horizontalWheel(event:WheelEvent){
   if(Math.abs(event.deltaX)<=Math.abs(event.deltaY))return
   event.preventDefault()
   const scale=event.deltaMode===1?16:event.deltaMode===2?target.clientWidth:1
   cancelAnimationFrame(gestureFrame.current)
   moveTo(offsetRef.current+event.deltaX*scale/190)
  }
  const observer=new IntersectionObserver(([entry])=>{
   active=entry.isIntersecting
   schedule()
  })
  observer.observe(root)
  target.addEventListener('wheel',horizontalWheel,{passive:false})
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('resize',schedule)
  return ()=>{
   observer.disconnect()
   cancelAnimationFrame(frame)
   cancelAnimationFrame(gestureFrame.current)
   target.removeEventListener('wheel',horizontalWheel)
   window.removeEventListener('scroll',schedule)
   window.removeEventListener('resize',schedule)
  }
 },[])

 const position=scrollPosition+offset
 function step(direction:number){
  cancelAnimationFrame(gestureFrame.current)
  const from=offsetRef.current
  const to=Math.round(scrollPosition+from)+direction-scrollPosition
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){moveTo(to);return}
  const start=performance.now()
  function animate(now:number){
   const progress=Math.min(1,(now-start)/340)
   moveTo(from+(to-from)*(1-Math.pow(1-progress,3)))
   if(progress<1)gestureFrame.current=requestAnimationFrame(animate)
  }
  gestureFrame.current=requestAnimationFrame(animate)
 }

 return <section ref={section} id="services" className="serviceOrbit" aria-labelledby="orbit-title">
  <div className="orbitStage">
   <div className="orbitHeading">
    <h2 id="orbit-title">Our <em>services.</em></h2>
    <a href="/brand/catalogue.pdf" target="_blank" rel="noopener">View catalogue <ArrowUpRight size={15}/></a>
   </div>
   <div ref={track} className="orbitTrack" aria-label="Service carousel"
    onKeyDown={event=>{
     if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return
     event.preventDefault()
     step(event.key==='ArrowLeft'?-1:1)
    }}
    onTouchStart={event=>{swipe.current=false;touchStart.current=event.touches[0].clientX}}
    onTouchEnd={event=>{
     if(touchStart.current===null)return
     const movement=event.changedTouches[0].clientX-touchStart.current
     touchStart.current=null
     if(Math.abs(movement)>40){swipe.current=true;step(movement>0?-1:1)}
    }}>
    <div className="orbitRing" aria-hidden="true"/>
    {cards.map((service,index)=>{
     const angle=(index-position)*turn/cards.length
     const depth=(Math.cos(angle)+1)/2
     const style={
      '--orbit-x':Math.sin(angle),
      // Front card sits lower and the back cards higher, inside the track.
      '--orbit-y':depth*40+24+'%',
      '--orbit-scale':.54+.46*depth,
      '--orbit-light':.56+.44*depth,
      zIndex:Math.round(depth*100)
     } as CSSProperties
     return <div className="orbitSlot" key={service.id} style={style}>
      <a className="orbitCard" href={'#'+service.id}
       onPointerEnter={event=>{if(event.pointerType!=='touch')warmService(service.id)}} onFocus={()=>warmService(service.id)}
       onClick={event=>{if(swipe.current){event.preventDefault();swipe.current=false}}}>
       <img src={service.id==='vinyl'?'/studio/wrap-preview.webp':'/studio/'+service.id+'.jpg'} loading="lazy" alt=""/>
       <span>{service.title}<ArrowUpRight size={17} aria-hidden="true"/></span>
      </a>
     </div>
    })}
   </div>
   <div className="orbitControls">
    <button type="button" aria-label="Previous service" onClick={()=>step(-1)}><ArrowLeft size={18}/></button>
    <p>Scroll or swipe to browse</p>
    <button type="button" aria-label="Next service" onClick={()=>step(1)}><ArrowRight size={18}/></button>
   </div>
  </div>
 </section>
}
