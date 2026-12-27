import Garage from './garage'
import Hero from './hero'
import ServiceOrbit from './service-orbit'
import Builder from './builder'
import {questions} from './data'
import {Plus} from 'lucide-react'
export default function Home(){
 return <main>
 <Garage/><ServiceOrbit/><Hero/>
 <Builder/>
 <section id="process" className="block">
 <div className="label"><i/>How it works</div><h2>From quote to <em>driveway.</em></h2>
 <div className="grid md:grid-cols-3 gap-9">{[['Build your package','Pick a service, tell us what you drive and share your area for a tailored quote.'],['We come to you','Once we confirm the location and time, our team prepares your vehicle in a sheltered space.'],['Enjoy the finish','Inspect the result with your installer and get care instructions for your chosen finish.']].map(([h,p],i)=><article key={h}><em>0{i+1} /</em><h3>{h}</h3><p>{p}</p></article>)}</div>
 </section>
 <section id="faq" className="block"><div className="label"><i/>FAQs</div><h2>Good to <em>know.</em></h2>
 {questions.map(([q,a])=><details key={q}><summary>{q}<Plus/></summary><p>{a}</p></details>)}
 </section></main>
}
