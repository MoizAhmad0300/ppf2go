const fs=require('node:fs')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const ffmpeg=process.env.PPF_FFMPEG||require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe')
const ids=['ppf','ceramic','vinyl','detailing','correction','tint','uv']
const variants=[
 {width:3840,height:2160,level:'5.1',codec:'avc1.640033',crf:17},
 {width:2560,height:1440,level:'5.0',codec:'avc1.640032',crf:18},
 {width:1920,height:1080,level:'4.1',codec:'avc1.640029',crf:18}
]
const fps=30
const groupSize=8
const [command,input='media-masters',destination='media-package']=process.argv.slice(2)
const fixture=command==='fixture'

function run(args){
 const result=spawnSync(ffmpeg,['-nostdin','-hide_banner','-y',...args],{encoding:'utf8',maxBuffer:24*1024*1024})
 if(result.status!==0)throw Error(result.stderr||String(result.error))
 return result.stderr
}

function validateMasters(){
 const found={}
 const failures=[]
 for(const id of ids){
  const file=['mov','mp4','mkv'].map(ext=>path.resolve(input,id+'.'+ext)).find(candidate=>fs.existsSync(candidate))
  if(!file){failures.push(id+': missing 4K master');continue}
  const output=run(['-i',file,'-map','0:v:0','-frames:v','1','-f','null','-'])
  const stream=output.split(/\r?\n/).find(line=>/Stream #0:\d.*Video:/.test(line))||''
  const size=stream.match(/\b(\d{3,5})x(\d{3,5})\b/)
  const rate=stream.match(/([\d.]+) fps/)
  const duration=output.match(/Duration: (\d+):(\d+):([\d.]+)/)
  const seconds=duration?Number(duration[1])*3600+Number(duration[2])*60+Number(duration[3]):0
  if(!size||Number(size[1])<3840||Number(size[2])<2160||seconds<29.95){
   failures.push(id+': '+(size?size[0]:'unknown dimensions')+', '+(rate?rate[0]:'unknown FPS')+', '+seconds+'s')
  }else found[id]=file
 }
 if(failures.length)throw Error('Require native landscape 3840×2160 or higher, approximately 30 seconds or longer.\n'+failures.join('\n'))
 return found
}

function segmentOffsets(bytes){
 const spans=[]
 let key=false
 for(let i=0;i+4<bytes.length;i++){
  if(bytes[i]!==0||bytes[i+1]!==0)continue
  const prefix=bytes[i+2]===1?3:bytes[i+2]===0&&bytes[i+3]===1?4:0
  if(!prefix)continue
  const type=bytes[i+prefix]&31
  if(type===9)spans.push(spans.length?i:0)
  if(type===5&&spans.length===1)key=true
  i+=prefix
 }
 if(!key||spans.length===0||spans.length>groupSize)throw Error('Segment must start with an IDR and contain at most '+groupSize+' frames')
 return [...spans,bytes.length]
}

function encode(source,folder,variant,length){
 const target=path.join(folder,String(variant.height))
 fs.mkdirSync(target,{recursive:true})
 const fallback=path.join(target,'play.mp4')
 run(['-loglevel','error','-i',source,'-map','0:v:0','-t',String(length),'-vf',
  'fps=30,tpad=stop_mode=clone:stop_duration=0.2,scale='+variant.width+':'+variant.height+':force_original_aspect_ratio=decrease:flags=lanczos,pad='+variant.width+':'+variant.height+':(ow-iw)/2:(oh-ih)/2,setsar=1',
  '-an','-c:v','libx264','-preset','fast','-threads','4','-crf',String(variant.crf),
  '-profile:v','high','-level:v',variant.level,'-pix_fmt','yuv420p','-g',String(groupSize),
  '-sc_threshold','0','-bf','0','-x264-params','aud=1:open-gop=0','-movflags','+faststart',fallback])
 run(['-loglevel','error','-i',fallback,'-map','0:v:0','-c','copy','-bsf:v','h264_mp4toannexb',
  '-f','segment','-segment_time',String(groupSize/fps),'-segment_time_delta','0.01666',
  '-reset_timestamps','1','-segment_format','h264',path.join(target,'%03d.h264')])
 let frames=0
 const chunks=fs.readdirSync(target).filter(file=>file.endsWith('.h264')).sort().map(file=>{
  const offsets=segmentOffsets(fs.readFileSync(path.join(target,file)))
  const chunk={file:variant.height+'/'+file,first:frames,offsets}
  frames+=offsets.length-1
  return chunk
 })
 if(frames!==length*fps)throw Error('Expected '+length*fps+' frames, got '+frames)
 return {width:variant.width,height:variant.height,codec:variant.codec,mp4:variant.height+'/play.mp4',chunks}
}

function main(){
 if(!['check','prepare','fixture'].includes(command))throw Error('Use check, prepare or fixture.')
 const masters=fixture?null:validateMasters()
 if(command==='check'){console.log('Seven masters meet the format checks. Source provenance still requires review.');return}
 const root=path.resolve(destination)
 const length=fixture?2:30
 const key=fixture?'technical-fixture':createHash('sha256').update('ppf-media-v1').update(
  ids.map(id=>{const stat=fs.statSync(masters[id]);return id+':'+stat.size+':'+stat.mtimeMs}).join('|')).digest('hex').slice(0,16)
 const versionDir=path.join(root,key)
 fs.mkdirSync(versionDir,{recursive:true})
 const source=fixture?path.join(root,'technical-source.mp4'):null
 if(fixture)run(['-loglevel','error','-f','lavfi','-i','testsrc2=size=3840x2160:rate=30','-t',String(length),
  '-c:v','libx264','-preset','ultrafast','-threads','4',source])
 const manifest={version:key,fixture,fps,frames:length*fps,services:{}}
 for(const id of fixture?['ppf']:ids){
  const folder=path.join(versionDir,id)
  const renditions=(fixture?variants.slice(0,1):variants).map(variant=>encode(source||masters[id],folder,variant,length))
  run(['-loglevel','error','-i',source||masters[id],'-frames:v','1','-vf','scale=1440:-2:flags=lanczos',path.join(folder,'poster.webp')])
  manifest.services[id]={folder:id,poster:id+'/poster.webp',renditions}
  console.log(id+' packaged')
 }
 if(fixture)for(const id of ids)manifest.services[id]=manifest.services.ppf
 fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n')
 console.log('Package ready at '+root)
}

try{main()}catch(error){console.error(error.message);process.exitCode=1}
