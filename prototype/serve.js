// Serves only index.html, on this computer only.
const http=require("http"),fs=require("fs"),path=require("path");
http.createServer((q,r)=>{if(q.url.split("?")[0]!=="/"){r.writeHead(404);return r.end()}
r.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"});fs.createReadStream(path.join(__dirname,"index.html")).pipe(r)}).listen(4173,"127.0.0.1",()=>console.log("http://localhost:4173"));
