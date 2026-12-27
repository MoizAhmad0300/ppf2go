let setup
let wanted=-1
let working=false
let frames=new Map()
let activeChunk
let currentDecoder
const pending=new Map()

function getBytes(chunk){
 const key=chunk.file
 let download=pending.get(key)
 if(!download){
  download=fetch(new URL(key,setup.base),{signal:setup.abort.signal}).then(response=>{
   if(!response.ok)throw Error('Video chunk could not be loaded')
   return response.arrayBuffer()
  }).catch(error=>{pending.delete(key);throw error})
  pending.set(key,download)
 }
 while(pending.size>4)pending.delete(pending.keys().next().value)
 return download
}

function present(index){
 const frame=frames.get(index)
 if(!frame)return false
 const copy=frame.clone()
 postMessage({type:'frame',index,frame:copy},[copy])
 return true
}

function discardFrames(){
 frames.forEach(frame=>frame.close())
 frames.clear()
 activeChunk=undefined
}

async function pump(){
 if(!setup||working||wanted<0)return
 working=true
 try{
  while(setup&&wanted>=0){
   const index=wanted
   if(present(index))break
   const chunk=setup.chunks.find(part=>part.first<=index&&index<part.first+part.offsets.length-1)
   if(!chunk)throw Error('No media chunk for requested frame')
   if(activeChunk===chunk)throw Error('Decoded segment did not contain the requested frame')
   const bytes=await getBytes(chunk)
   if(!setup)break
   if(wanted<chunk.first||wanted>=chunk.first+chunk.offsets.length-1)continue
   discardFrames()
   const decoder=new VideoDecoder({
    output(frame){
     const frameIndex=Math.round(frame.timestamp*setup.fps/1e6)
     frames.set(frameIndex,frame)
    },
    error(error){postMessage({type:'error',message:error.message})}
   })
   currentDecoder=decoder
   decoder.configure(setup.config)
   const adjacent=setup.chunks.indexOf(chunk)
   for(const neighbor of [setup.chunks[adjacent+1],setup.chunks[adjacent-1]]){
    if(neighbor)getBytes(neighbor).catch(()=>{})
   }
   for(let offset=0;offset<chunk.offsets.length-1;offset++){
    const timestamp=Math.round((chunk.first+offset)*1e6/setup.fps)
    decoder.decode(new EncodedVideoChunk({
     type:offset===0?'key':'delta',timestamp,
     data:new Uint8Array(bytes,chunk.offsets[offset],chunk.offsets[offset+1]-chunk.offsets[offset])
    }))
   }
   await decoder.flush()
   decoder.close()
   currentDecoder=undefined
   activeChunk=chunk
   if(present(wanted))break
  }
 }catch(error){
  if(currentDecoder&&currentDecoder.state!=='closed')currentDecoder.close()
  currentDecoder=undefined
  discardFrames()
  postMessage({type:'error',message:String(error)})
 }finally{working=false}
}

self.onmessage=async({data})=>{
 if(data.type==='init'){
  try{
   const support=await VideoDecoder.isConfigSupported(data.config)
   if(!support.supported)throw Error('WebCodecs AVC configuration is unavailable')
   setup={...data,abort:new AbortController()}
   await pump()
  }catch(error){postMessage({type:'error',message:String(error)})}
 }else if(data.type==='seek'){
  wanted=data.index
  if(!working)void pump()
 }
}

