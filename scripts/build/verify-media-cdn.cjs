const ids=['ppf','ceramic','vinyl','detailing','correction','tint','uv']
async function verify(){
 if(process.env.NEXT_PUBLIC_PPF2GO_MEDIA_TEST==='1')throw Error('Technical fixtures cannot go live')
 const root=new URL((process.env.NEXT_PUBLIC_PPF2GO_MEDIA_ORIGIN||'').replace(/\/?$/,'/'))
 const site=new URL(process.env.PPF2GO_SITE_ORIGIN||'')
 if(root.protocol!=='https:'||site.protocol!=='https:')throw Error('Production media and site origins must use HTTPS')
 const headers={Origin:site.origin}
 const response=await fetch(new URL('manifest.json',root),{headers,signal:AbortSignal.timeout(12000)})
 if(!response.ok)throw Error('Could not reach the production CDN manifest')
 const manifest=await response.json()
 if(manifest.fixture||manifest.fps!==30||manifest.frames!==900||!/^\w[\w-]*$/.test(manifest.version))throw Error('Production requires a full non-fixture media package')
 assertCors(response,site.origin)
 for(const id of ids){
  const entry=manifest.services[id]
  const heights=entry?.renditions.map(variant=>variant.height)
  if(!entry||![1080,1440,2160].every(height=>heights.includes(height)))throw Error(id+': missing the 1080p, 1440p or native-size 4K rendition')
  for(const rendition of entry.renditions){
   const first=rendition.chunks[0]
   const last=rendition.chunks.at(-1)
   if(!first||!last||last.first+last.offsets.length-1!==900)throw Error(id+': incomplete frame index')
   for(const chunk of [first,last]){
    const asset=new URL(manifest.version+'/'+entry.folder+'/'+chunk.file,root)
    const result=await fetch(asset,{headers,signal:AbortSignal.timeout(12000)})
    if(!result.ok||!result.body)throw Error('Missing media '+asset.href)
    assertCors(result,site.origin)
    const cacheControl=result.headers.get('cache-control')||''
    if(!/\bimmutable\b/i.test(cacheControl))throw Error('Immutable cache policy missing on '+asset.href)
    const edge=result.headers.get('cf-cache-status')||result.headers.get('x-cache')||''
    if(/hit/i.test(edge))await result.body.cancel()
    else{
     await result.arrayBuffer()
     const repeat=await fetch(asset,{headers,signal:AbortSignal.timeout(12000)})
     const status=repeat.headers.get('cf-cache-status')||repeat.headers.get('x-cache')||''
     if(!repeat.ok)throw Error('Repeat CDN request failed for '+asset.href)
     await repeat.body?.cancel()
     if(!/hit/i.test(status))throw Error('Could not verify a CDN cache hit on '+asset.href)
    }
   }
  }
  console.log(id+' CDN manifest, first/last segments, cache and CORS verified')
 }
}

function assertCors(response,site){
 if(new URL(response.url).origin===site)return
 const origin=response.headers.get('access-control-allow-origin')
 if(origin!=='*'&&origin!==site)throw Error('CORS does not allow '+site+' on '+response.url)
}

verify().catch(error=>{console.error(error.message+'\nProduction requires NEXT_PUBLIC_PPF2GO_MEDIA_ORIGIN and PPF2GO_SITE_ORIGIN.');process.exitCode=1})
