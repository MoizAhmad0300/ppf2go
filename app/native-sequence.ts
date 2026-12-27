import {createServiceSequence,warmService as warmDemo} from './installation'

export const configuredRoot=process.env.NEXT_PUBLIC_PPF2GO_MEDIA_ORIGIN
const acceptFixture=process.env.NEXT_PUBLIC_PPF2GO_MEDIA_TEST==='1'
type Chunk={file:string;first:number;offsets:number[]}
type Rendition={width:number;height:number;codec:string;mp4:string;chunks:Chunk[]}
type Entry={folder:string;poster:string;renditions:Rendition[]}
type Manifest={version:string;fixture:boolean;fps:number;frames:number;services:Record<string,Entry>}

let manifestRequest:Promise<Manifest>|undefined
function loadManifest(){
 if(!manifestRequest){
  const root=new URL(configuredRoot!.replace(/\/?$/,'/'),location.origin)
  manifestRequest=fetch(new URL('manifest.json',root),{cache:'no-cache'}).then(async response=>{
   if(!response.ok)throw Error('Media manifest is unavailable')
   const data=await response.json() as Manifest
   if(data.fixture&&!acceptFixture)throw Error('Technical media is disabled')
   return data
  }).catch(error=>{manifestRequest=undefined;throw error})
 }
 return manifestRequest
}

export function warmNativeService(id:string){
 if(configuredRoot)void loadManifest().catch(()=>{})
 else warmDemo(id)
}

export function createNativeSequence(
 canvas:HTMLCanvasElement,id:string,onReady:()=>void,onPoster:(src:string)=>void,onUnavailable:()=>void
){
 if(!configuredRoot)return createServiceSequence(canvas,id,onReady)
 const context=canvas.getContext('2d')
 let active=false
 let epoch=0
 let worker:Worker|undefined
 let fallback:HTMLVideoElement|undefined
 let manifest:Manifest|undefined
 let rendition:Rendition|undefined
 let base:URL|undefined
 let target=-1
 let sent=-1
 let displayed=-1
 let fallbackFrame=-1

 function show(frame:CanvasImageSource,index:number){
  if(!active||!context)return
  context.drawImage(frame,0,0,canvas.width,canvas.height)
  displayed=index
  canvas.dataset.frame=String(Math.round(index/(manifest!.frames-1)*299))
  onReady()
 }

 function seekFallback(){
  if(!fallback||fallback.readyState===0||fallback.seeking||target<0||fallbackFrame===target)return
  const time=(target+.1)/manifest!.fps
  fallbackFrame=target
  if(Math.abs(fallback.currentTime-time)<.003&&fallback.readyState>=2)show(fallback,target)
  else fallback.currentTime=time
 }

 function useFallback(){
  if(!active||fallback||!rendition||!base)return
  worker?.terminate()
  worker=undefined
  const video=document.createElement('video')
  fallback=video
  canvas.dataset.engine='native-video'
  video.crossOrigin='anonymous'
  video.muted=true
  video.playsInline=true
  video.preload='auto'
  video.onloadedmetadata=seekFallback
  video.onseeked=()=>{
   if(fallback!==video)return
   show(video,fallbackFrame)
   seekFallback()
  }
  video.onerror=onUnavailable
  video.src=new URL(rendition.mp4,base).href
 }

 async function begin(generation:number){
  try{
   const data=await loadManifest()
   const entry=data.services[id]
   if(!entry?.renditions.length)throw Error('Service has no production media')
   const root=new URL(configuredRoot!.replace(/\/?$/,'/'),location.origin)
   const versionRoot=new URL(data.version+'/',root)
   const bounds=canvas.getBoundingClientRect()
   const pixelWidth=bounds.width*devicePixelRatio
   const variants=[...entry.renditions].sort((a,b)=>a.width-b.width)
   const intended=variants.find(item=>item.width>=pixelWidth)||variants.at(-1)!
   const capabilities=navigator.mediaCapabilities
   let selected=intended
   // Keep one rendition for the full visit. Prefer a supported decode at the
   // measured display density and use the next lower rendition if required.
   if(capabilities&&!data.fixture){
    const candidates=variants.filter(item=>item.width<=intended.width).reverse()
    for(const candidate of candidates){
     const info=await capabilities.decodingInfo({
      type:'file',video:{contentType:'video/mp4; codecs="'+candidate.codec+'"',
       width:candidate.width,height:candidate.height,framerate:data.fps,bitrate:12000000}
     }).catch(()=>null)
     if(info?.supported&&(!info.smooth&&candidate!==candidates.at(-1)))continue
     if(info?.supported){selected=candidate;break}
    }
   }
   if(!active||epoch!==generation)return
   manifest=data
   rendition=selected
   base=new URL(entry.folder+'/',versionRoot)
   onPoster(new URL(entry.poster,versionRoot).href)
   const pixelHeight=bounds.height*devicePixelRatio
   const aspect=selected.width/selected.height
   canvas.width=Math.max(1,Math.min(selected.width,Math.round(Math.min(pixelWidth,pixelHeight*aspect))))
   canvas.height=Math.max(1,Math.round(canvas.width/aspect))
   delete canvas.dataset.frame
   canvas.dataset.rendition=String(selected.height)
   if(!('VideoDecoder' in window)){useFallback();return}
   worker=new Worker('/native-scroll-worker.js')
   canvas.dataset.engine='webcodecs'
   worker.onerror=useFallback
   worker.onmessage=({data:message})=>{
    if(!active||epoch!==generation){message.frame?.close();return}
    if(message.type==='error'){useFallback();return}
    const videoFrame=message.frame as VideoFrame
    try{
     if(Math.abs(message.index-target)<=3||displayed<0)show(videoFrame,message.index)
    }finally{videoFrame.close()}
   }
   worker.postMessage({
    type:'init',fps:data.fps,base:base.href,chunks:selected.chunks,
    config:{codec:selected.codec,codedWidth:selected.width,codedHeight:selected.height,optimizeForLatency:true}
   })
   onReady()
  }catch{
   if(active&&epoch===generation)onUnavailable()
  }
 }

 return {
  preload(){
   if(active)return
   active=true
   void begin(++epoch)
  },
  release(){
   active=false
   epoch++
   worker?.terminate()
   worker=undefined
   if(fallback){
    fallback.onloadedmetadata=null
    fallback.onseeked=null
    fallback.onerror=null
    fallback.removeAttribute('src')
    fallback.load()
    fallback=undefined
   }
   manifest=undefined
   fallbackFrame=target=sent=displayed=-1
  },
  draw(progress:number){
   if(!manifest)return false
   target=Math.round(Math.min(1,Math.max(0,progress/.9))*(manifest.frames-1))
   if(worker&&target!==sent){
    worker.postMessage({type:'seek',index:target})
    sent=target
   }else if(fallback)seekFallback()
   return displayed/(manifest.frames-1)>=.72
  }
 }
}
