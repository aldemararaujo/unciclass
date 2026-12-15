import {json,error,token} from "./rooms.mjs";
export const MAX_PAGES=20, MAX_PAGE_BYTES=220000, MAX_DECK_BYTES=4000000, MAX_DECKS=3, DECK_TTL=24*3600000;
export const LIBRARY_ID="pdf-library-v1";
const idPattern=/^[a-f0-9]{64}$/;
const imageKey=(id,index)=>"page:"+id+":"+index;
const publicDeck=({id,title,pages,expiresAt,bytes})=>({id,title,pages,expiresAt,bytes});
export async function purgeLibrary(storage,now=Date.now(),force=false){
  const library=await storage.get("library")||[];
  const alive=[];
  for(const deck of library){
    if(deck.expiresAt<=now){for(let i=0;i<deck.pages;i++)await storage.delete(imageKey(deck.id,i));}
    else alive.push(deck);
  }
  if(alive.length!==library.length){await storage.put("library",alive);force=true;}
  if(force){if(alive.length)await storage.setAlarm(Math.min(...alive.map(d=>d.expiresAt)));else await storage.deleteAlarm();}
  return alive;
}
function decodePage(value){
  if(typeof value!=="string"||value.length>Math.ceil(MAX_PAGE_BYTES/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error("Imagem inválida.");
  const bytes=Uint8Array.from(atob(value),x=>x.charCodeAt(0));
  if(bytes.length<4||bytes.length>MAX_PAGE_BYTES||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error("Página JPEG inválida ou muito grande.");
  return bytes;
}
export async function libraryAction(storage,request,path,parsedBody){
  const library=await purgeLibrary(storage);
  if(path==="list"&&request.method==="GET")return json({decks:library.map(publicDeck)});
  if(path==="import"&&request.method==="POST"){
    if(library.length>=MAX_DECKS)return error("Biblioteca cheia. Aguarde a expiração de uma apresentação.",409);
    let body,pages,bytes;
    try{
      body=parsedBody;
      if(typeof body.title!=="string"||!body.title.trim()||body.title.trim().length>100||!Array.isArray(body.pages)||!body.pages.length||body.pages.length>MAX_PAGES)throw Error();
      pages=body.pages.map(decodePage);bytes=pages.reduce((sum,p)=>sum+p.length,0);if(bytes>MAX_DECK_BYTES)throw Error();
    }catch{return error("Apresentação inválida: até 20 páginas JPEG e 4 MB no total.");}
    const deck={id:token(),title:body.title.trim(),pages:pages.length,bytes,expiresAt:Date.now()+DECK_TTL};
    try{
      for(let i=0;i<pages.length;i++)await storage.put(imageKey(deck.id,i),pages[i]);
      await storage.setAlarm(Math.min(deck.expiresAt,...library.map(d=>d.expiresAt)));
      await storage.put("library",[...library,deck]);
    }catch(e){for(let i=0;i<pages.length;i++)await storage.delete(imageKey(deck.id,i));throw e;}
    return json({deck:publicDeck(deck)},201);
  }
  const match=path.match(/^([a-f0-9]{64})(?:\/page\/(\d{1,2}))?$/);
  if(!match||request.method!=="GET")return error("Rota inválida.",404);
  const deck=library.find(d=>d.id===match[1]&&idPattern.test(d.id));
  if(!deck)return error("Apresentação expirada ou inexistente.",404);
  if(match[2]===undefined)return json({deck:publicDeck(deck)});
  const index=Number(match[2]);if(index>=deck.pages)return error("Página inexistente.",404);
  const page=await storage.get(imageKey(deck.id,index));if(!page)return error("Página indisponível.",404);
  return new Response(page,{headers:{"Content-Type":"image/jpeg","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox","Referrer-Policy":"no-referrer"}});
}
