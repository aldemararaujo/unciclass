import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import worker from "../src/worker.mjs";
const root=resolve(import.meta.dirname,"../public");
const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".pdf":"application/pdf"};
const assets={async fetch(request){
  const path=resolve(root,"."+decodeURIComponent(new URL(request.url).pathname==="/"?"/index.html":new URL(request.url).pathname));
  if(!path.startsWith(root+sep)||!types[extname(path)])return new Response("Not found",{status:404});
  try{return new Response(await readFile(path),{headers:{"Content-Type":types[extname(path)]}});}catch{return new Response("Not found",{status:404});}
}};
const port=Number(process.env.PORT||8787);
createServer(async(req,res)=>{
  try{const response=await worker.fetch(new Request(`http://127.0.0.1:${port}${req.url}`,{method:req.method}),{ASSETS:assets});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}
  catch{res.writeHead(500);res.end("Erro interno");}
}).listen(port,"127.0.0.1",()=>console.log(`UnciClass: http://127.0.0.1:${port}`));
