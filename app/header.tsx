"use client"
import {useEffect,useState} from 'react'
import {Menu,X,ArrowUpRight,ArrowUp,Sun,Moon} from 'lucide-react'
const links=[['home','Home'],['services','Services'],['builder','Coverage'],['process','How it works'],['faq','FAQs']]
export default function Header(){
 const [light,setLight]=useState(false)
 useEffect(()=>{
  setLight(document.documentElement.dataset.theme==='light')
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/media-cache.js').catch(()=>{})
 },[])
 function toggleTheme(){
  const next=document.documentElement.dataset.theme==='light'?'dark':'light'
  document.documentElement.dataset.theme=next
  setLight(next==='light')
  try{localStorage.setItem('ppf-theme',next)}catch{}
 }
 const [open,toggle]=useState(false),[active,mark]=useState('home'),[dark,shade]=useState(false)
 useEffect(()=>{
 function check(){shade(scrollY>18||location.pathname!='/');mark(links.filter(([id])=>(document.getElementById(id)?.getBoundingClientRect().top??Infinity)<innerHeight*.42).at(-1)?.[0]||'services')}
 let frame=0
 function schedule(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;check()})
 }
 check()
 window.addEventListener('scroll',schedule,{passive:true})
 return ()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule)}
 },[])
 return <><header className={open||dark?'dark':''} onKeyDown={e=>{if(e.key==='Escape')toggle(false)}}>
 <a href="/#home" onClick={()=>toggle(false)} aria-label="PPF2GO home"><img className="logo" src="/brand/logo-mark.png" alt="PPF2GO"/></a>
 <nav className={open?'open':''}>{links.map(([id,title])=><a className={id===active?'active':''} key={id} href={'/#'+id} onClick={()=>toggle(false)}>{title}</a>)}</nav>
 <div className="headerActions">
 <a className="btn" href="/#quote" onClick={()=>toggle(false)}>Get a quote <ArrowUpRight size={18}/></a>
 <button type="button" className="themeToggle" aria-label="Light mode" aria-pressed={light} onClick={toggleTheme}>
  <Sun className="themeSun" size={18} aria-hidden="true"/>
  <Moon className="themeMoon" size={18} aria-hidden="true"/>
 </button>
 <button className="menu" aria-expanded={open} aria-label="Menu" onClick={()=>toggle(!open)}>{open?<X/>:<Menu/>}</button>
 </div>
 </header>
 {dark && !open && <button className="toTop" aria-label="Back to top" title="Back to top" onClick={()=>{
 document.querySelectorAll("video").forEach(v=>v.pause())
 window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})
 if(location.hash)history.replaceState(null,"",location.pathname+location.search)
 }}><ArrowUp size={21}/></button>}</>
}
