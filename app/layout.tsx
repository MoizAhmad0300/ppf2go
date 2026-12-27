import '@fontsource/anton/latin.css'
import '@fontsource-variable/inter/index.css'
import './style.css'
import './theme.css'
import Header from './header'
export const metadata={icons:{icon:'/brand/logo.png'},title:"PPF2GO | Doorstep Paint Protection & Detailing",description:"Explore paint protection film, ceramic coating, detailing and tinting at your doorstep. Build a coverage package and request a quote."}
const restoreTheme="try{document.documentElement.dataset.theme=localStorage.getItem('ppf-theme')==='light'?'light':'dark'}catch{}"
// On a fresh visit to the top of the home page the logo starts in the centre
// of the screen (see garage.tsx); set before first paint so nothing flickers.
const startIntro="if(location.pathname==='/'&&!location.hash&&scrollY<40&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('introActive')"
export default function Layout({children}:{children:React.ReactNode}) {
 return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:restoreTheme+';'+startIntro}}/></head><body><Header/>{children}<footer className="flex justify-between"><video controls muted playsInline preload="none" poster="/brand/logo.png" src="/brand/reveal.mp4" aria-label="PPF2GO logo reveal"/><a href="/credits.html">Credits</a><a href="/#home">Back to top ↑</a></footer></body></html>
}
