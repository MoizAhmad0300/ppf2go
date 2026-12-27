"use client"
import {useRef,useEffect,useState} from "react"
import {preload} from "react-dom"
import {ArrowDown,ArrowUpRight,Volume2,VolumeX} from "lucide-react"
import type {Showroom} from "./car3d/showroom"
import "./garage.css"

const smooth=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
// The opening, driven by scroll through #home (0 to 1):
//  0   to .3   the logo starts in the centre and rises slowly into the header
//  .26 to .36  the showroom, its lineup and the headline come in
//  .36 to .58  the black coupe pulls out of the row and spins round
//  .58 to .9   the cars drive one after another up the ramp into the tunnel,
//              the brand name opening like a pair of doors as they pass
// The motion itself lives in car3d/showroom.ts.
const INTRO=.3
const drive=(p:number)=>clamp((p-.58)/.3)

export default function Garage(){
 const container=useRef<HTMLElement>(null)
 const background=useRef<HTMLCanvasElement>(null)
 const logo=useRef<HTMLImageElement>(null)
 const carMount=useRef<HTMLDivElement>(null)
 // Start the first car and its decoder downloading with the page.
 preload('/models/ford-mustang-gt500.glb',{as:'fetch',crossOrigin:'anonymous'})
 preload('/draco/draco_wasm_wrapper.js',{as:'fetch',crossOrigin:'anonymous'})
 preload('/draco/draco_decoder.wasm',{as:'fetch',crossOrigin:'anonymous'})
 const [fallback,setFallback]=useState(false)
 const [ready,setReady]=useState(false)
 const [soundOn,setSoundOn]=useState(false)
 const soundSwitch=useRef<(on:boolean)=>void>(()=>{})
 useEffect(()=>{
  const root=container.current!,stage=root.firstElementChild as HTMLElement
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)')
  const html=document.documentElement
  const canvas=background.current!
  const context=canvas.getContext('2d')
  let frame=0,pointer=0
  let sheet:HTMLImageElement|undefined
  let layout=''
  function loadBackground(){
   const next=stage.clientWidth<stage.clientHeight?'tall':'wide'
   if(next===layout)return
   layout=next
   const image=new Image()
   image.src='/hero-'+next+'.webp'
   image.decode().then(()=>{
    if(layout!==next)return
    canvas.width=image.naturalWidth/5
    canvas.height=image.naturalHeight/4
    sheet=image
    resize()
   }).catch(()=>{})
  }
  function draw(progress:number){
   if(!sheet||!context)return
   const {width,height}=canvas
   const position=progress*19
   const index=Math.floor(position)
   const mix=position-index
   context.clearRect(0,0,width,height)
   context.globalAlpha=1-mix
   context.drawImage(sheet,index%5*width,Math.floor(index/5)*height,width,height,0,0,width,height)
   if(mix>0){
    const next=index+1
    context.globalCompositeOperation='lighter'
    context.globalAlpha=mix
    context.drawImage(sheet,next%5*width,Math.floor(next/5)*height,width,height,0,0,width,height)
    context.globalCompositeOperation='source-over'
   }
   context.globalAlpha=1
  }

  // The 3D showroom, built while the hero is near the screen and released after.
  let room:Showroom|null=null,loading=false,disposed=false,roomReady=false,failures=0
  const phone=innerWidth<=760
  const isLight=()=>html.dataset.theme==='light'
  function loadRoom(){
   if(room||loading||failures>2)return
   loading=true
   import('./car3d/showroom').then(({createShowroom})=>{
    loading=false
    if(disposed||!near)return
    try{
     room=createShowroom(carMount.current!,{lite:innerWidth<=760,light:isLight(),
      onReady:()=>{roomReady=true;setReady(true);lastProgress=-1;schedule()},
      onStatus:text=>{
       if(/ran out/.test(text)){failures++;releaseRoom()}
       else if(/could not/.test(text))setFallback(true)
      }})
    }catch{setFallback(true)}
   }).catch(()=>{loading=false;setFallback(true)})
  }
  // The still picture shows again until a new showroom is ready.
  function releaseRoom(){room?.dispose();room=null;roomReady=false;if(!disposed)setReady(false)}
  function placeCars(p:number){
   if(!room||!roomReady)return
   const engine=room.update(p)
   sound?.update(engine.rpm,engine.slip,moving)
   stage.style.setProperty('--carOpacity',(1-smooth((p-.86)/.05)).toFixed(3))
  }
  const themeWatch=new MutationObserver(()=>{room?.setTheme(isLight());lastProgress=-1;schedule()})
  themeWatch.observe(html,{attributes:true,attributeFilter:['data-theme']})

  // The flying logo travels from the centre of the screen to the header
  // logo's place, then hands over to it.
  const flying=logo.current!
  let introDone=true
  function placeLogo(intro:number){
   const done=intro>=1
   if(done!==introDone){introDone=done;html.classList.toggle('introActive',!done)}
   html.style.setProperty('--intro',intro.toFixed(3))
   if(done){flying.style.visibility='hidden';return}
   const slot=document.querySelector<HTMLElement>('header .logo')?.getBoundingClientRect()
   if(!slot||!slot.width)return
   const e=intro*intro*(3-2*intro)
   const start=Math.min(innerWidth*.4,420),startX=innerWidth/2,startY=innerHeight*.44
   const width=start+(slot.width-start)*e
   // A gentle arc: the logo rises a little ahead of moving sideways.
   const x=startX+(slot.left+slot.width/2-startX)*e
   const y=startY+(slot.top+slot.height/2-startY)*e
   flying.style.visibility='visible'
   flying.style.width=start+'px'
   flying.style.transform=`translate(${x-start/2}px,${y}px) translateY(-50%) scale(${width/start})`
  }

  // Engine and tyre sound, only once the reader turns it on.
  let sound:import('./car3d/car-sound').CarSound|null=null,moving=false
  soundSwitch.current=async on=>{
   if(!sound){const {createCarSound}=await import('./car3d/car-sound');sound=createCarSound()}
   sound.setOn(on)
   lastProgress=-1;schedule()
  }

  // The scene eases toward the scroll position instead of jumping to it, so
  // wheel steps and flicks play as one smooth, unhurried movement.
  let shown=-1,lastTime=0,lastProgress=-1,lastPointer=Number.NaN,near=true
  function paint(time:number){
   frame=0
   const {top,bottom}=root.getBoundingClientRect()
   if(bottom<=0||top>=innerHeight){placeLogo(1);shown=-1;return}
   const goal=reduce.matches?1:Math.min(1,Math.max(0,-top/Math.max(1,root.offsetHeight-stage.offsetHeight)))
   const elapsed=lastTime?Math.min(100,time-lastTime):16.7
   lastTime=time
   if(shown<0||reduce.matches||Math.abs(goal-shown)>.35)shown=goal
   else shown+=(goal-shown)*(1-Math.pow(.9,elapsed/16.7))
   if(Math.abs(goal-shown)<.0004)shown=goal
   moving=shown!==goal
   if(moving)schedule();else{lastTime=0;sound?.update(.12,0,false)}
   const p=shown
   if(p===lastProgress&&pointer===lastPointer)return
   lastProgress=p
   lastPointer=pointer
   const intro=reduce.matches?1:Math.min(1,p/INTRO)
   const reveal=reduce.matches?1:smooth((p-.26)/.1)
   const tunnel=reduce.matches?0:drive(p)
   placeLogo(intro)
   stage.style.setProperty('--intro',intro.toFixed(3))
   stage.style.setProperty('--reveal',reveal.toFixed(3))
   stage.style.setProperty('--tunnel',tunnel.toFixed(4))
   stage.style.setProperty('--look',String(pointer))
   draw(Math.min(1,.15+tunnel*.85))
   placeCars(p)
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
  function resize(){loadBackground();lastProgress=-1;schedule()}
  function aim(e:PointerEvent){if(e.pointerType==='mouse'&&!reduce.matches){pointer=e.clientX/innerWidth-.5;schedule()}}
  const watcher=new IntersectionObserver(([entry])=>{
   near=entry.isIntersecting
   // Computers keep the showroom for the visit. Phones free its memory once
   // the hero is off screen, so the service views do not run out.
   if(near){loadRoom();schedule()}else if(phone)releaseRoom()
  },{rootMargin:phone?'5% 0px':'50% 0px'})
  watcher.observe(root)
  resize()
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('resize',resize)
  stage.addEventListener('pointermove',aim)
  return ()=>{
   disposed=true;layout='';releaseRoom();watcher.disconnect();themeWatch.disconnect();sound?.dispose()
   html.classList.remove('introActive');cancelAnimationFrame(frame)
   window.removeEventListener('scroll',schedule);window.removeEventListener('resize',resize);stage.removeEventListener('pointermove',aim)
  }
 },[])
 return <section id="home" ref={container} aria-label="PPF2GO showroom">
  <div className="garage">
   <canvas ref={background} className="tunnelBg" aria-hidden="true"/>
   <div className="speedLines" aria-hidden="true"/>
   <div className="tunnelGlow" aria-hidden="true"/>
   <div ref={carMount} className="heroCar" role="img" aria-label="PPF2GO showroom: five cars stand before the brand name; a black coupe drifts round and leads them up the ramp into the tunnel"/>
   {/* A still of the showroom while the 3D one loads, and in its place if it cannot run. */}
   {(['','-light'] as const).map(theme=>
    <picture key={theme} className={'showroomStill'+(theme?' forLight':' forDark')+(ready&&!fallback?' hidden':'')} aria-hidden="true">
     <source media="(max-width:760px)" srcSet={'/showroom-tall'+theme+'.webp'}/>
     <img src={'/showroom-wide'+theme+'.webp'} alt=""/>
    </picture>)}
   <div className="garageInfo">
    <div><div className="label"><i/>Black muscle coupe</div><h2>Paint protection <em>film.</em></h2></div>
    <a href="#ppf" className="btn">See the installation <ArrowUpRight size={18}/></a>
   </div>
   <div className="introVeil" aria-hidden="true"/>
   <img ref={logo} className="introLogo" src="/brand/logo-mark.png" alt="" aria-hidden="true" fetchPriority="high"/>
   <button type="button" className="soundToggle" aria-pressed={soundOn} onClick={()=>{const next=!soundOn;setSoundOn(next);soundSwitch.current(next)}}>
    {soundOn?<Volume2 size={16}/>:<VolumeX size={16}/>}<span>{soundOn?'Sound on':'Sound off'}</span>
   </button>
   <a href="#services" className="enter"><ArrowDown size={16}/> Scroll to explore</a>
  </div>
 </section>
}
