"use client"
import {useState,useEffect} from 'react'
import {services,panels} from './data'
import {ArrowUpRight,Check} from 'lucide-react'
// wa.me needs the full international number as digits only, e.g. 923001234567.
const whatsapp=(process.env.NEXT_PUBLIC_WHATSAPP||'').replace(/\D/g,'')
const presets=['Front end','Full body','Custom','Other services']
const initial={mode:0,parts:panels.slice(0,5),finish:'Gloss',extras:[] as string[]}
function toggle(arr:string[],name:string){return arr.includes(name)?arr.filter(x=>x!==name):[...arr,name]}
export default function Builder(){
 const [plan,set]=useState(initial),[ready,init]=useState(false),[message,write]=useState(''),[copied,copy]=useState(false)
 const {mode,parts,finish,extras}=plan
 useEffect(()=>{
 const service=services.find(s=>s.id===new URLSearchParams(location.search).get('service'))
 if(service){set(service.id==='ppf'?initial:{...initial,mode:3,parts:[],extras:[service.title]});history.replaceState(null,'','/#builder')}
 else try{const saved=JSON.parse(localStorage.getItem('ppf-v1')||'null');if(saved&&Array.isArray(saved.parts)&&Array.isArray(saved.extras))set(saved)}catch{}
 init(true)
 },[])
 useEffect(()=>{if(ready)try{localStorage.setItem('ppf-v1',JSON.stringify(plan))}catch{};write('')},[ready,plan])
 function part(name:string){set({...plan,mode:2,parts:toggle(parts,name)})}
 const valid=mode===3?extras.length>0:parts.length>0
 return <section className="block builder" id="builder">
 <div className="label"><i/>Coverage configurator</div><h2>Build your <em>package.</em></h2>
 <div className="grid lg:grid-cols-2 gap-9 items-center">
 <div><h3>Choose panels</h3><div className="options">{panels.map(p=><button key={p} aria-pressed={parts.includes(p)} onClick={()=>part(p)}>{p}</button>)}</div><p>{parts.length} of {panels.length} panel groups selected</p></div><div><h3>PPF coverage</h3><div className="options">{presets.map((s,i)=><button key={s} aria-pressed={mode===i} onClick={()=>set({...plan,mode:i,parts:[panels.slice(0,5),panels,mode===2?parts:[],[]][i]})}>{s}</button>)}</div>

 {mode!==3&&<><h3>Film finish</h3><div className="options">{['Gloss','Satin','Colour'].map(f=><button key={f} aria-pressed={finish===f} onClick={()=>set({...plan,finish:f})}>{f}</button>)}</div></>}
 <h3>{mode===3?'Choose services':'Optional services'}</h3><div className="options">{services.slice(1).map(s=><button key={s.id} aria-pressed={extras.includes(s.title)} onClick={()=>set({...plan,extras:toggle(extras,s.title)})}>{s.title}</button>)}</div>
 </div></div>
 <form id="quote" onChange={()=>write('')} onSubmit={e=>{
 e.preventDefault();const data=new FormData(e.currentTarget)
 copy(false);write(['Hi PPF2GO, please quote for doorstep service.', 'Vehicle: '+data.get('car'),'Area: '+data.get('area'),mode!==3?'PPF: '+presets[mode]+' / '+finish+' — '+parts.join(', '):'',extras.length?'Services: '+extras.join(', '):''].filter(Boolean).join('\n'))
 }}>
 <h3>Get a quote</h3>
 <p>{valid?[mode!==3?presets[mode]+' PPF · '+finish:'',...extras].filter(Boolean).join(' + '):'Choose at least one '+(mode===3?'service':'panel')+' above.'}</p>
 <div className="grid md:grid-cols-3 gap-3 mt-5">
 <input required pattern=".*\S.*" name="car" aria-label="Vehicle" placeholder="Make, model, year & colour"/>
 <input required pattern=".*\S.*" name="area" aria-label="Area" placeholder="City & neighbourhood"/>
 <button disabled={!valid} className="btn">Preview request <ArrowUpRight size={18}/></button></div>
 {message&&<div className="mt-6"><p className="whitespace-pre-line">{message}</p><div className="flex flex-wrap gap-5 mt-5">
 {whatsapp&&<a className="btn" target="_blank" rel="noopener" href={'https://wa.me/'+whatsapp+'?text='+encodeURIComponent(message)}>Share on WhatsApp <ArrowUpRight size={18}/></a>}
 <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(message);copy(true)}catch{window.prompt('Copy request',message)}}}>{copied?'Copied ✓':'Copy request'}</button></div>
 <p>{whatsapp?'Review and send in WhatsApp.':'Copy the request and send it to us.'} No booking has been made.</p></div>}
 </form></section>
}



