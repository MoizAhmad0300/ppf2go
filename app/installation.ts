// Must match scripts/studio/studio-frames.cjs and studio-playback.cjs.
export const sequenceFrameCount=408
export const playbackEnd=.9
const finishStart=216
// Share of the scroll given to the work phase. It stays at its 300-frame
// value, so the finished-car turn plays its extra frames in the same distance.
const workShare=216/299
const quickFrames=Math.floor((sequenceFrameCount-1)/4)+1+((sequenceFrameCount-1)%4?1:0)
const quickSheets=Math.ceil(quickFrames/20)
const workBatch=12
const finishBatch=6
const workSheets=finishStart/workBatch
const totalSheets=workSheets+(sequenceFrameCount-finishStart)/finishBatch
// Native size of each frame in the playback sheets.
export const frameWidth=608
export const frameHeight=416

type Sheet={image:HTMLImageElement;ready:boolean;listeners:Set<()=>void>}
const decoded=new Map<string,Sheet>()

function sheetUrl(id:string,index:number,quick=false){
 return '/studio/playback-v4/'+id+(quick?'-quick-':'-')+String(index+1).padStart(2,'0')+'.webp'
}

function loadSheet(id:string,index:number,priority:'high'|'low',onReady?:()=>void,quick=false){
 if(index<0||index>=(quick?quickSheets:totalSheets))return
 const url=sheetUrl(id,index,quick)
 let sheet=decoded.get(url)
 if(sheet){
  if(priority==='high')sheet.image.fetchPriority='high'
  if(onReady&&!sheet.ready)sheet.listeners.add(onReady)
  decoded.delete(url)
  decoded.set(url,sheet)
  return sheet
 }
 const image=new Image()
 image.decoding='async'
 image.fetchPriority=priority
 const entry:Sheet={image,ready:false,listeners:new Set(onReady?[onReady]:[])}
 decoded.set(url,entry)
 image.src=url
 image.decode().then(()=>{
  entry.ready=true
  for(const listener of entry.listeners)listener()
  entry.listeners.clear()
 }).catch(()=>{
  if(decoded.get(url)===entry)decoded.delete(url)
  entry.listeners.clear()
 })
 // Larger sheets use about twice the memory, so keep fewer decoded.
 while(decoded.size>7){
  const oldest=decoded.keys().next().value!
  decoded.delete(oldest)
 }
 return entry
}

export function warmService(id:string){
 loadSheet(id,0,'low')
 loadSheet(id,0,'low',undefined,true)
}

export function createServiceSequence(canvas:HTMLCanvasElement,id:string,onReady:()=>void){
 const context=canvas.getContext('2d')
 let requested=-1
 let displayed=-1
 let lastBatch=-1
 let direction=1
 let changedAt=0
 let fast=false
 let settled=0
 let resizer:ResizeObserver|undefined

 // Match the drawing buffer to the displayed size in device pixels, so the
 // browser does not stretch a small bitmap. Above twice the source size a
 // larger buffer only costs memory.
 function fit(){
  const {width}=canvas.getBoundingClientRect()
  const pixels=Math.round(Math.min(width*devicePixelRatio,frameWidth*2))
  if(pixels<1||canvas.width===pixels)return
  canvas.width=pixels
  canvas.height=Math.round(pixels*frameHeight/frameWidth)
  displayed=-1
  onReady()
 }

 function paint(sheet:Sheet,frame:number,cell:number,columns=3){
  if(!context||displayed===frame)return
  context.imageSmoothingEnabled=true
  context.imageSmoothingQuality='high'
  context.clearRect(0,0,canvas.width,canvas.height)
  context.drawImage(sheet.image,cell%columns*frameWidth,Math.floor(cell/columns)*frameHeight,
   frameWidth,frameHeight,0,0,canvas.width,canvas.height)
  displayed=frame
  canvas.dataset.frame=String(frame)
 }

 return {
  preload(){
   warmService(id)
   if(!resizer&&'ResizeObserver' in window){
    resizer=new ResizeObserver(fit)
    resizer.observe(canvas)
   }
   fit()
  },
  release(){
   resizer?.disconnect()
   resizer=undefined
   clearTimeout(settled)
   requested=-1
   fast=false
   lastBatch=-1
   for(const sheet of decoded.values())sheet.listeners.delete(onReady)
  },
  draw(progress:number){
   const played=Math.min(1,Math.max(0,progress/playbackEnd))
   const frame=Math.round(played<workShare?played/workShare*finishStart:
    finishStart+(played-workShare)/(1-workShare)*(sequenceFrameCount-1-finishStart))
   const finishing=frame>=finishStart
   const phaseFrame=finishing?frame-finishStart:frame
   const size=finishing?finishBatch:workBatch
   const batch=(finishing?workSheets:0)+Math.floor(phaseFrame/size)
   if(frame!==requested){
    const now=performance.now()
    const speed=Math.abs(frame-requested)/Math.max(12,now-changedAt)
    direction=frame>=requested?1:-1
    fast=requested>=0&&speed>.085
    changedAt=now
    requested=frame
    clearTimeout(settled)
    if(fast)settled=window.setTimeout(()=>{fast=false;onReady()},130)
   }
   const sheet=fast?decoded.get(sheetUrl(id,batch)):loadSheet(id,batch,'high',onReady)
   if(sheet?.ready){
    paint(sheet,frame,phaseFrame%size)
   }else if(fast){
    // Fast scrolling already skips frames. Use a set of full-resolution
    // samples without requesting every intermediate batch.
    const sample=Math.round(frame/4)
    const quickBatch=Math.floor(sample/20)
    const quick=loadSheet(id,quickBatch,'high',onReady,true)
    loadSheet(id,quickBatch+direction,'low',undefined,true)
    if(quick?.ready)paint(quick,Math.min(sequenceFrameCount-1,sample*4),sample%20,5)
   }
   if(!fast&&batch!==lastBatch){
    lastBatch=batch
    loadSheet(id,batch+direction,'low')
   }
   return displayed>=finishStart
  }
 }
}
