// Copies the logo, reveal clip and catalogue from BRAND ASSETS into public/brand.
// BRAND ASSETS stays on the owner's machine; the copies in public/brand are in
// git, so a build without that folder (e.g. on Vercel) uses them as they are.
const fs=require("node:fs")
const needed=['logo.png','reveal.mp4','catalogue.pdf']
if(!fs.existsSync('BRAND ASSETS')){
 const missing=needed.filter(f=>!fs.existsSync('public/brand/'+f))
 if(missing.length)throw Error('Missing brand files in public/brand: '+missing.join(', '))
 return
}
fs.mkdirSync("public/brand",{recursive:true})
for(const [ext,out] of [['png','logo.png'],['mp4','reveal.mp4']]){
 const file=fs.readdirSync('BRAND ASSETS').find(f=>/logo/i.test(f) && f.toLowerCase().endsWith('.'+ext))
 if(!file)throw Error('Missing brand asset: '+ext)
 fs.copyFileSync('BRAND ASSETS/'+file,'public/brand/'+out)
}
fs.copyFileSync('BRAND ASSETS/PPF2GO-CATALOUGE.pdf','public/brand/catalogue.pdf')
