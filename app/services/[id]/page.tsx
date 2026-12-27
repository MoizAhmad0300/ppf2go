import {services} from '../../data'
import {ArrowUpRight} from 'lucide-react'
export const generateStaticParams=()=>services.map(({id})=>({id}))
export default async function Service({params}:{params:Promise<{id:string}>}){
 const {id}=await params,s=services.find(item=>item.id===id)!
 return <main className="detail block grid lg:grid-cols-2 gap-12 items-center"><div>
 <a className="label" href="/#services">← All services</a><h1>{s.title}</h1><p>{s.body}</p><h3>What to consider</h3><p>{s.care}</p>
 <a className="btn" href={'/?service='+id+'#builder'}>Select this service <ArrowUpRight size={18}/></a></div>
 <img src={'/studio/'+s.id+'.jpg'} alt={s.title}/></main>
}


