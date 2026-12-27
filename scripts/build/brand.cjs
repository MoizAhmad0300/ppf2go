const fs=require("node:fs")
fs.mkdirSync("public/brand",{recursive:true})
for(const [ext,out] of [['png','logo.png'],['mp4','reveal.mp4']]){
 const file=fs.readdirSync('BRAND ASSETS').find(f=>/logo/i.test(f) && f.toLowerCase().endsWith('.'+ext))
 if(!file)throw Error('Missing brand asset: '+ext)
 fs.copyFileSync('BRAND ASSETS/'+file,'public/brand/'+out)
}
fs.copyFileSync('BRAND ASSETS/PPF2GO-CATALOUGE.pdf','public/brand/catalogue.pdf')

