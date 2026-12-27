const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const root=path.resolve('out')
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'}
http.createServer((req,res)=>{
 let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname))
 if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(404).end();return}
 if(fs.statSync(file,{throwIfNoEntry:false})?.isDirectory())file=path.join(file,'index.html')
 const stat=fs.statSync(file,{throwIfNoEntry:false})
 if(!stat?.isFile()){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':stat.size})
 fs.createReadStream(file).pipe(res)
}).listen(3025,'127.0.0.1')
